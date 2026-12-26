-- WP08.3 read-only projections over existing accounting; no new ledger.
begin;
create view furgo_ai.statement_rows as
select 'coins'::text statement,'coin/'||l.id id,l.created_at at,coalesce(f.service_id,'other') service,null::text model,
 case when f.id is not null then 'coin_exchange' else l.entry_type end category,'recorded'::text status,
 l.coin_delta::numeric delta,l.coin_delta::numeric coins,0::numeric energy,0::numeric reserved,0::numeric charged,0::numeric released,
 null::numeric cost_myr,null::numeric usd,null::numeric input,null::numeric cached,null::numeric output,
 jsonb_build_object('reference',l.id,'operation',f.operation_id,'AI_related',f.id is not null,'source',case when f.id is null then 'other Furgo Coin ledger' else 'AI Coin-to-Energy exchange' end) details
 from public.pet_assistant_energy_ledger l left join furgo_ai.financial_ledger f on f.shared_ledger_id=l.id where l.coin_delta<>0
union all
select 'energy','credit/'||l.id,l.created_at,l.service_id,null,l.kind,'credited',l.energy_amount,0,l.energy_amount,0,0,0,null,null,null,null,null,
 jsonb_build_object('reference',l.id,'operation',l.operation_id,'claim',l.related_claim,'reward_version',rc.reward_version,'interval_days',cy.claim_interval,'locked_next_day',cy.next_day)
 from furgo_ai.financial_ledger l left join furgo_ai.reward_claims rc on rc.id=l.related_claim left join furgo_ai.reward_cycles cy on cy.claim_id=rc.id
union all
select 'energy','reserve/'||e.request_id,coalesce(e.dispatched_at,e.created_at),e.service_id,m.model_id,'reservation',e.state,-e.reserved,0,-e.reserved,e.reserved,0,0,null,null,null,null,null,
 jsonb_build_object('request',e.request_id,'reference',e.request_id,'time_source',case when e.dispatched_at is null then 'created_at fallback' else 'dispatched_at' end)
 from furgo_ai.executions e join furgo_ai.requests q on q.id=e.request_id join furgo_ai.mode_versions m on(m.service_id,m.config_version,m.mode)=(q.service_id,q.config_version,q.mode) where e.reserved>0
union all
select 'energy','settlement/'||e.request_id,t.created_at,e.service_id,m.model_id,'settlement',e.state,t.released,0,t.released,0,t.charged,t.released,null,null,null,null,null,
 jsonb_build_object('request',e.request_id,'reference',e.request_id,'outcome',t.outcome,'charge_is_informational',true)
 from furgo_ai.execution_entries t join furgo_ai.executions e using(request_id) join furgo_ai.requests q on q.id=e.request_id join furgo_ai.mode_versions m on(m.service_id,m.config_version,m.mode)=(q.service_id,q.config_version,q.mode)
union all
select 'api','request/'||e.request_id,e.created_at,e.service_id,m.model_id,
 case when e.actual_myr is not null then 'recorded_unverified' when e.state in ('dispatched','captured','unknown')then 'unresolved'else 'estimate_or_unavailable' end,e.state,0,0,0,e.reserved,e.charged,coalesce(t.released,0),e.actual_myr,
 case when f.usd_myr>0 then round(e.actual_myr/f.usd_myr,16)end,
 (e.usage->>'input')::numeric,(e.usage->>'cached')::numeric,(e.usage->>'output')::numeric,
 jsonb_build_object('request',e.request_id,'reference',e.request_id,'config_version',q.config_version,'pricing_version',q.pricing_version,'fx_version',q.fx_version,'historical_usd_myr',f.usd_myr::text,
 'usd_basis','Derived from recorded MYR / locked FX; not invoice verified','provider_verification','Unavailable: provider/mock provenance not persisted',
 'input_usd_per_million',p.input_usd::text,'cached_usd_per_million',p.cached_usd::text,'output_usd_per_million',p.output_usd::text,
 'snapshot_priced_usd',((((e.usage->>'input')::numeric-(e.usage->>'cached')::numeric)*p.input_usd+(e.usage->>'cached')::numeric*p.cached_usd+(e.usage->>'output')::numeric*p.output_usd)/1000000)::text,
 'reservation_estimate_usd',e.snapshot->>'cost_usd','image_count',cardinality(q.image_binding),'image_tokens',null,'reasoning_tokens',null,
 'token_note','Input includes images/cache if present; output includes reasoning. No separate authoritative image/reasoning counts. Never add them again.')
 from furgo_ai.executions e join furgo_ai.requests q on q.id=e.request_id join furgo_ai.mode_versions m on(m.service_id,m.config_version,m.mode)=(q.service_id,q.config_version,q.mode)
 left join furgo_ai.pricing_models p on(p.service_id,p.version,p.model_id,p.reasoning)=(q.service_id,q.pricing_version,m.model_id,m.reasoning)
 left join furgo_ai.fx_rates f on f.version=q.fx_version left join furgo_ai.execution_entries t on t.request_id=e.request_id
union all
select 'rewards','energy_reward/'||c.id,c.created_at,c.service_id,null,'free_energy','claimed',c.amount,0,c.amount,0,0,0,null,null,null,null,null,
 jsonb_build_object('reference',c.id,'claim_date',c.claim_day,'reward_version',c.reward_version,'interval_days',cy.claim_interval,'locked_next_day',cy.next_day,'quantity_unit','Energy','ledger_reference',l.id)
 from furgo_ai.reward_claims c left join furgo_ai.reward_cycles cy on cy.claim_id=c.id left join furgo_ai.financial_ledger l on l.related_claim=c.id
union all
select 'rewards','coin_reward/'||coalesce(l.reference,md5(c.user_id::text||c.checkin_date::text)),c.checked_at,'other',null,'coin_checkin','claimed',coalesce(l.amount,0),l.amount,0,0,0,0,null,null,null,null,null,
 jsonb_build_object('reference',l.reference,'claim_date',c.checkin_date,'reward_version',null,'configuration_status','Historical Coin reward version is not stored; not inferred','interval_days',1,'quantity_unit','Coins','ledger_matches',l.matches)
 from public.furgo_coin_checkins c left join lateral(select count(*)matches,case when count(*)=1 then sum(coin_delta)end amount,case when count(*)=1 then min(id::text)end reference from public.pet_assistant_energy_ledger l where l.user_id=c.user_id and l.entry_type='coin_checkin' and furgo_ai.local_day(l.created_at)=c.checkin_date)l on true;
revoke all on furgo_ai.statement_rows from public,anon,authenticated,service_role;
create function public.furgo_ai_statement(p_statement text,p_start date,p_end date,p_service text default null,p_model text default null,p_category text default null,p_status text default null,p_offset integer default 0,p_limit integer default 25,p_export boolean default false,p_expected text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a timestamptz;b timestamptz;rows_json jsonb;page_json jsonb;total bigint;summary jsonb;balances jsonb;token text;asof timestamptz:=statement_timestamp();
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 if p_statement is null or p_statement not in ('coins','energy','api','rewards')or p_start is null or p_end is null or p_end<p_start or p_end-p_start>365 or p_end>furgo_ai.local_day(asof)or p_offset is null or p_offset not between 0 and 10000 or p_limit is null or p_limit not between 1 and 100 or p_export is null or p_service is not null and p_service not in ('pet_assistant','nutritionist','other')or char_length(coalesce(p_model,''))>80 or char_length(coalesce(p_category,''))>60 or char_length(coalesce(p_status,''))>60 then raise exception 'Invalid statement filter or pagination; maximum 366 days / 100 rows per page'using errcode='22023';end if;
 a:=p_start::timestamp at time zone 'Asia/Kuala_Lumpur';b:=(p_end+1)::timestamp at time zone 'Asia/Kuala_Lumpur';
 if p_model is not null and p_model !~ '^[a-z0-9][a-z0-9.-]{0,79}$' or p_category is not null and p_category !~ '^[a-z_]{1,60}$' or p_status is not null and p_status !~ '^[a-z_]{1,60}$'then raise exception 'Invalid filter format'using errcode='22023';end if;
 select count(*)into total from furgo_ai.statement_rows r where r.statement=p_statement and r.at>=a and r.at<b and r.at<=asof and(p_service is null or service=p_service)and(p_model is null or model=p_model)and(p_category is null or category=p_category)and(p_status is null or status=p_status);
 if total>10000 then raise exception 'Statement query exceeds 10000 records; narrow filters. No truncated results returned.'using errcode='54000';end if;
 if p_export and total>1000 then raise exception 'Export exceeds 1000 records; narrow filters. No truncated export produced.'using errcode='54000';end if;
 with filtered as(select *from furgo_ai.statement_rows r where r.statement=p_statement and r.at>=a and r.at<b and r.at<=asof and(p_service is null or service=p_service)and(p_model is null or model=p_model)and(p_category is null or category=p_category)and(p_status is null or status=p_status))
 select count(*),coalesce(jsonb_agg((to_jsonb(f)-'statement')||jsonb_build_object('at_myt',to_char(at at time zone 'Asia/Kuala_Lumpur','YYYY-MM-DD HH24:MI:SS.US'),'delta',delta::text,'coins',coins::text,'energy',energy::text,'reserved',reserved::text,'charged',charged::text,'released',released::text,'cost_myr',cost_myr::text,'usd',usd::text,'input',input::text,'cached',cached::text,'output',output::text)order by at,id),'[]'),
 jsonb_build_object('row_count',count(*)::text,'net_movement',coalesce(sum(delta),0)::text,'coin_credits',coalesce(sum(coins)filter(where coins>0),0)::text,'coin_deductions',coalesce(sum(-coins)filter(where coins<0),0)::text,'energy_credits',coalesce(sum(energy)filter(where category in('daily_reward','coin_exchange','free_energy')),0)::text,'reserved',coalesce(sum(reserved),0)::text,'charged',coalesce(sum(charged),0)::text,'released',coalesce(sum(released),0)::text,'recorded_myr_unverified',coalesce(sum(cost_myr),0)::text,'derived_usd_unverified',coalesce(sum(usd),0)::text,'missing_cost_rows',count(*)filter(where p_statement='api'and cost_myr is null)::text,'input_tokens',coalesce(sum(input),0)::text,'cached_input_tokens',coalesce(sum(cached),0)::text,'output_tokens',coalesce(sum(output),0)::text,'reward_energy_pet_assistant',coalesce(sum(energy)filter(where service='pet_assistant'),0)::text,'reward_energy_nutritionist',coalesce(sum(energy)filter(where service='nutritionist'),0)::text,'reward_coins',coalesce(sum(coins)filter(where category='coin_checkin'),0)::text)
 into total,rows_json,summary from filtered f;
 select jsonb_object_agg(key,value)into summary from jsonb_each(summary)where key=any(case p_statement when 'coins'then array['row_count','net_movement','coin_credits','coin_deductions']when 'energy'then array['row_count','net_movement','energy_credits','reserved','charged','released']when 'api'then array['row_count','recorded_myr_unverified','derived_usd_unverified','missing_cost_rows','input_tokens','cached_input_tokens','output_tokens']else array['row_count','reward_coins','reward_energy_pet_assistant','reward_energy_nutritionist']end);
 if p_statement='api'then summary:=summary||jsonb_build_object('provider_verified_myr',null,'token_split_note','Input and output aggregate usage only; unavailable image/reasoning splits are not added.');end if;
 if p_statement in('coins','energy')then
 with scopes as(select 'overall_coins' scope where p_statement='coins' union all select service_id from furgo_ai.services where p_statement='energy'and(p_service is null or service_id=p_service)),x as(select s.scope,
 case when p_statement='coins'then(select coalesce(sum(balance),0)from public.furgo_coin_wallets)else(select coalesce(sum(balance),0)from furgo_ai.energy_wallets where service_id=s.scope)end current_balance,
 coalesce((select sum(delta)from furgo_ai.statement_rows r where r.statement=p_statement and(p_statement='coins'or r.service=s.scope)and r.at>=a and r.at<=asof),0) since_open,
 coalesce((select sum(delta)from furgo_ai.statement_rows r where r.statement=p_statement and(p_statement='coins'or r.service=s.scope)and r.at>=b and r.at<=asof),0)since_close,
 coalesce((select sum(delta)from furgo_ai.statement_rows r where r.statement=p_statement and(p_statement='coins'or r.service=s.scope)and r.at>=a and r.at<b and r.at<=asof),0)all_net,
 coalesce((select sum((j->>'delta')::numeric)from jsonb_array_elements(rows_json)j where p_statement='coins'or j->>'service'=s.scope),0)filtered_net,
 coalesce((select sum(e.reserved)from furgo_ai.executions e left join furgo_ai.execution_entries z using(request_id)where p_statement='energy'and e.service_id=s.scope and coalesce(e.dispatched_at,e.created_at)<a and(z.created_at is null or z.created_at>=a)),0)held_open,
 coalesce((select sum(e.reserved)from furgo_ai.executions e left join furgo_ai.execution_entries z using(request_id)where p_statement='energy'and e.service_id=s.scope and coalesce(e.dispatched_at,e.created_at)<least(b,asof)and(z.created_at is null or z.created_at>=least(b,asof))),0)held_close from scopes s)
 select jsonb_agg(jsonb_build_object('scope',scope,'opening_available',(current_balance-since_open)::text,'closing_available',(current_balance-since_close)::text,'filtered_net',filtered_net::text,'excluded_net',(all_net-filtered_net)::text,'held_open',held_open::text,'held_close',held_close::text,'balance_basis','Current authoritative wallet minus recorded subsequent movements; historical completeness must be reconciled. Category/status/model filters do not redefine wallet balances.')) into balances from x;
 end if;
 token:=md5(rows_json::text||summary::text||coalesce(balances::text,''));
 if p_expected is not null and p_expected<>token then raise exception 'Statement changed; refresh before paging/exporting'using errcode='40001';end if;
 if p_export and total>1000 then raise exception 'Export exceeds 1000 records; narrow filters. No truncated export produced.'using errcode='54000';end if;
 if p_export then page_json:=rows_json;else select coalesce(jsonb_agg(value order by ordinality),'[]')into page_json from jsonb_array_elements(rows_json)with ordinality where ordinality>p_offset and ordinality<=p_offset+p_limit;end if;
 return jsonb_build_object('statement',p_statement,'start',p_start,'end',p_end,'timezone','Asia/Kuala_Lumpur','as_of',asof,'filters',jsonb_build_object('service',p_service,'model',p_model,'category',p_category,'status',p_status),'total',total,'offset',p_offset,'limit',p_limit,'revision',token,'rows',page_json,'summary',summary,'balances',coalesce(balances,'[]'),'limitations','No provider/mock provenance or invoice verification. Image/reasoning token splits and historical Coin reward config references unavailable. USD is derived with locked FX, never verified provider spend. Wallet reconstruction assumes completeness of recorded movements; no adjustment ledger is invented.');
end$$;
revoke all on function public.furgo_ai_statement(text,date,date,text,text,text,text,integer,integer,boolean,text)from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_statement(text,date,date,text,text,text,text,integer,integer,boolean,text)to authenticated;
commit;
