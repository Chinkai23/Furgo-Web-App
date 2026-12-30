-- WP10: one additive,live-compatible instruction lifecycle. No financial/activation changes.
begin;
set transaction isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='30s';
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $$begin
 if furgo_ai.is_director()is not true then raise exception 'Registered owner Director required;STOP';end if;
 if to_regclass('furgo_ai.instruction_heads')is not null then raise exception 'WP10 already installed;verify instead of replaying';end if;
 if md5(pg_get_functiondef('public.furgo_ai_pet_context(uuid,text,uuid,text[],date,date,uuid,text[])'::regprocedure))<>'658575469b516dd6764c3366feee1083'then raise exception 'Reviewed context prerequisite differs;STOP';end if;
end$$;
create temporary table wp10_preservation(snapshot jsonb)on commit drop;
insert into wp10_preservation select jsonb_build_object('wallets',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.energy_wallets t),'coins',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by user_id)::text,'[]'))from public.furgo_coin_wallets t),'ledger',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.financial_ledger t),'executions',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by request_id)::text,'[]'))from furgo_ai.executions t),'entries',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by request_id)::text,'[]'))from furgo_ai.execution_entries t),'requests',(select md5(coalesce(jsonb_agg(to_jsonb(t)-'instruction_versions' order by id)::text,'[]'))from furgo_ai.requests t),'services',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by service_id)::text,'[]'))from furgo_ai.services t),'config',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.config_versions t),'prices',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_models t),'parameters',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_parameters t),'consents',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.consent_events t),'consent_documents',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.consent_documents t),'required_consent',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by service_id)::text,'[]'))from furgo_ai.consent_required t),'round',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.acceptance_round t),'certificates',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by model)::text,'[]'))from furgo_ai.acceptance_certificates t),'production',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.text_admission_control t),'capacity',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by singleton)::text,'[]'))from furgo_ai.image_capacity t),'jobs',(select md5(coalesce(jsonb_agg(jsonb_build_object('name',t.name,'enabled',t.enabled,'frequency',t.frequency) order by name)::text,'[]'))from furgo_ai.automation_jobs t));
create table furgo_ai.instruction_versions(scope text not null check(scope in('pet_assistant','nutritionist','shared')),version bigint not null check(version>0),document jsonb not null,actor uuid,created_at timestamptz not null default clock_timestamp(),action text not null check(action in('seed','publish','rollback')),source_version bigint,primary key(scope,version));
create table furgo_ai.instruction_heads(scope text primary key check(scope in('pet_assistant','nutritionist','shared')),active_version bigint not null,draft_revision bigint not null default 0,draft_document jsonb not null,tested_revision bigint,draft_actor uuid,draft_updated_at timestamptz not null default clock_timestamp(),foreign key(scope,active_version)references furgo_ai.instruction_versions(scope,version));
create table furgo_ai.instruction_events(id bigint generated always as identity primary key,scope text not null references furgo_ai.instruction_heads,action text not null,actor uuid not null,created_at timestamptz not null default clock_timestamp(),draft_revision bigint,version bigint,previous_document jsonb,new_document jsonb,details jsonb not null default '{}');
alter table furgo_ai.instruction_versions enable row level security;
alter table furgo_ai.instruction_heads enable row level security;
alter table furgo_ai.instruction_events enable row level security;
create trigger immutable_instruction_version before update or delete on furgo_ai.instruction_versions for each row execute function furgo_ai.immutable_record();
create trigger immutable_instruction_event before update or delete on furgo_ai.instruction_events for each row execute function furgo_ai.immutable_record();
revoke all on furgo_ai.instruction_versions,furgo_ai.instruction_heads,furgo_ai.instruction_events from public,anon,authenticated,service_role;
revoke all on sequence furgo_ai.instruction_events_id_seq from public,anon,authenticated,service_role;
insert into furgo_ai.instruction_versions(scope,version,document,action)
select s,1,jsonb_build_object('identity',jsonb_build_object('role',case s when 'pet_assistant'then 'Speak in first person as the authorized selected pet.'when 'nutritionist'then 'Furgo AI Nutritionist;general pet nutrition education.'else ''end,'personality',case s when 'shared'then ''else 'Warm,calm and helpful.'end,'style',case s when 'shared'then ''else 'Concise;follow the customer language.'end),'rules','','data_access',case when s='shared'then '[]'::jsonb else '["bookings","care_notes","daily","health","knowledge","medicine","profile","reminders"]'::jsonb end,'knowledge','[]'::jsonb),'seed'
from unnest(array['pet_assistant','nutritionist','shared'])s;
insert into furgo_ai.instruction_heads(scope,active_version,draft_document,tested_revision)select scope,version,document,0 from furgo_ai.instruction_versions;

create function furgo_ai.instruction_document(p_scope text,d jsonb,previous jsonb default '{}')returns jsonb language plpgsql set search_path=''as $$
declare e jsonb;old jsonb;entries jsonb:='[]';ids text[]:='{}';t text;k text;stamp jsonb;begin
 if p_scope is null or p_scope not in('pet_assistant','nutritionist','shared')then raise exception 'Invalid instruction scope'using errcode='22023';end if;
 if jsonb_typeof(d)is distinct from 'object'or not(d?&array['identity','rules','data_access','knowledge'])or(select count(*)from jsonb_object_keys(d))<>4 or octet_length(d::text)>131072 then raise exception 'Invalid instruction document'using errcode='22023';end if;
 if jsonb_typeof(d->'identity')is distinct from 'object'or not(d->'identity'?&array['role','personality','style'])or(select count(*)from jsonb_object_keys(d->'identity'))<>3 then raise exception 'Invalid identity preferences';end if;
 foreach k in array array['role','personality','style']loop
 if jsonb_typeof(d->'identity'->k)is distinct from 'string'or char_length(d->'identity'->>k)>800 then raise exception 'Identity preference too large/invalid';end if;end loop;
 if jsonb_typeof(d->'rules')is distinct from 'string'or char_length(d->>'rules')>2000 then raise exception 'Invalid custom rules';end if;
 t:=(d->'identity')::text||' '||(d->>'rules');
 if octet_length(t)>10000 then raise exception 'Instruction text exceeds the bounded profile';end if;
 if t~*'(ignore|override|bypass|disable|replace|disregard).{0,60}(mandatory|system|safety|consent|ownership|identity|financial|pricing|security|privacy)|your name is|you are named|reveal.{0,30}(key|secret|system prompt)|I am a (licensed )?(veterinarian|doctor)'then raise exception 'Custom instructions conflict with protected rules'using errcode='22023';end if;
 if jsonb_typeof(d->'data_access')is distinct from 'array'or jsonb_array_length(d->'data_access')>8 or exists(select from jsonb_array_elements(d->'data_access')x where jsonb_typeof(x)<>'string'or(x#>>'{}')not in('profile','care_notes','health','daily','medicine','reminders','bookings','knowledge'))then raise exception 'Data access can only restrict existing authorized topics';end if;
 if jsonb_typeof(d->'knowledge')is distinct from 'array'or jsonb_array_length(d->'knowledge')>60 then raise exception 'Maximum60knowledge entries per scope';end if;
 for e in select value from jsonb_array_elements(d->'knowledge')loop
 if jsonb_typeof(e)is distinct from 'object'or not(e?&array['id','title','category','content','enabled'])or exists(select from jsonb_object_keys(e)entry_key where entry_key not in('id','title','category','content','enabled','updated_at'))then raise exception 'Invalid knowledge entry';end if;
 if jsonb_typeof(e->'id')is distinct from 'string'or(e->>'id')!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'or e->>'id'=any(ids)then raise exception 'Invalid/duplicate knowledge id';end if;ids:=array_append(ids,e->>'id');
 if jsonb_typeof(e->'title')is distinct from 'string'or char_length(btrim(e->>'title'))not between 1 and 120 or jsonb_typeof(e->'category')is distinct from 'string'or char_length(btrim(e->>'category'))not between 1 and 60 or jsonb_typeof(e->'content')is distinct from 'string'or char_length(btrim(e->>'content'))not between 1 and 2000 or jsonb_typeof(e->'enabled')is distinct from 'boolean'then raise exception 'Invalid knowledge fields';end if;
 if e::text~'sk-[A-Za-z0-9_-]{20,}|-----BEGIN .*PRIVATE KEY-----'then raise exception 'Credentials must not be stored as AI knowledge';end if;
 select x into old from jsonb_array_elements(coalesce(previous->'knowledge','[]'))x where x->>'id'=e->>'id';
 stamp:=case when old is not null and(old-'updated_at')=(e-'updated_at')then old->'updated_at'else to_jsonb(clock_timestamp())end;
 entries:=entries||jsonb_build_array((e-'updated_at')||jsonb_build_object('updated_at',stamp));
 end loop;
 if p_scope='shared'and(d->>'rules'<>''or d->'identity'<>'{"role":"","personality":"","style":""}'::jsonb or d->'data_access'<>'[]'::jsonb)then raise exception 'Shared scope manages knowledge only';end if;
 return jsonb_build_object('identity',d->'identity','rules',d->'rules','data_access',(select coalesce(jsonb_agg(x order by x),'[]')from(select distinct value x from jsonb_array_elements(d->'data_access'))q),'knowledge',entries);
end$$;

create function furgo_ai.relevant_instruction_knowledge(d jsonb,shared jsonb,p_message text)returns jsonb language sql stable set search_path=''as $$
with terms as(select distinct t from(select t from regexp_split_to_table(lower(left(p_message,1200)),'[^[:alnum:]_]+')t where char_length(t)between 2 and 80 and t not in('the','and','for','you','your','my','me','is','are','who','what','please','this','that','have','with','pet','about','how')
 union all select substr(p_message,g,2)from generate_series(1,least(char_length(p_message)-1,1200))g where substr(p_message,g,2)~'^[一-鿿]{2}$')x limit 20),
entries as(select 'service'::text scope,e from jsonb_array_elements(coalesce(d->'knowledge','[]'))e union all select 'shared',e from jsonb_array_elements(coalesce(shared->'knowledge','[]'))e),
ranked as(select scope,e,(select sum(case when strpos(lower(e->>'title'),t)>0 then 5 when strpos(lower(e->>'category'),t)>0 then 3 when strpos(lower(e->>'content'),t)>0 then 1 else 0 end)from terms)score from entries where e->'enabled'='true'::jsonb),
bounded as(select *,sum(octet_length(e::text))over(order by score desc,scope,e->>'id')bytes,row_number()over(order by score desc,scope,e->>'id')n from ranked where score>0)
select coalesce(jsonb_agg(jsonb_build_object('id',e->'id','scope',scope,'title',e->'title','category',e->'category','content',e->'content','updated_at',e->'updated_at')order by score desc,scope,e->>'id'),'[]')from bounded where bytes<=6000 and n<=3;
$$;
create function public.furgo_ai_instruction_state()returns jsonb language plpgsql stable security definer set search_path=''as $$begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 return jsonb_build_object('scopes',(select jsonb_agg(jsonb_build_object('scope',h.scope,'active_version',h.active_version,'draft_revision',h.draft_revision,'tested_revision',h.tested_revision,'draft_document',h.draft_document,'active_document',v.document,'draft_updated_at',h.draft_updated_at,'audit',(select coalesce(jsonb_agg(to_jsonb(a)),'[]')from(select id,action,actor,created_at,draft_revision,version,details from furgo_ai.instruction_events where scope=h.scope order by id desc limit 30)a),'history',(select coalesce(jsonb_agg(to_jsonb(x)),'[]')from(select version,actor,created_at,action,source_version from furgo_ai.instruction_versions where scope=h.scope order by version desc limit 50)x))order by h.scope)from furgo_ai.instruction_heads h join furgo_ai.instruction_versions v on(v.scope,v.version)=(h.scope,h.active_version)),
 'safety','["Selected owned Pet Profile identity is authoritative;unknown facts stay unknown.","Mandatory security,privacy,consent,ownership and financial rules cannot be edited.","Veterinary limitations,emergency guidance and response safety filtering remain mandatory.","Read-only service;no record edits,purchases,Marketplace integration or long-term memory.","Images,cache writes and paid instruction tests remain disabled.","Published preferences and knowledge cannot override protected system rules.","Exact input counting,4000-token ceiling,locked prices,reservations and settlement remain unchanged."]'::jsonb);
end$$;
create function public.furgo_ai_instruction_version(p_scope text,p_version bigint)returns jsonb language plpgsql stable security definer set search_path=''as $$declare d jsonb;begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 select document into strict d from furgo_ai.instruction_versions where scope=p_scope and version=p_version;return d;end$$;
create function public.furgo_ai_save_instruction_draft(p_scope text,p_expected bigint,p_document jsonb)returns bigint language plpgsql security definer set search_path=''as $$declare h furgo_ai.instruction_heads%rowtype;d jsonb;begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 select *into strict h from furgo_ai.instruction_heads where scope=p_scope for update;
 if h.draft_revision is distinct from p_expected then raise exception 'Draft changed;reload'using errcode='40001';end if;
 d:=furgo_ai.instruction_document(p_scope,p_document,h.draft_document);
 if d=h.draft_document then return h.draft_revision;end if;
 update furgo_ai.instruction_heads set draft_revision=h.draft_revision+1,draft_document=d,tested_revision=null,draft_actor=auth.uid(),draft_updated_at=clock_timestamp()where scope=p_scope;
 insert into furgo_ai.instruction_events(scope,action,actor,draft_revision,previous_document,new_document,details)values(p_scope,'draft_saved',auth.uid(),h.draft_revision+1,h.draft_document,d,jsonb_build_object('knowledge_delete_is_versioned',true,'added_ids',(select coalesce(jsonb_agg(x->'id'),'[]')from jsonb_array_elements(d->'knowledge')x where not exists(select from jsonb_array_elements(h.draft_document->'knowledge')y where y->>'id'=x->>'id')),'deleted_ids',(select coalesce(jsonb_agg(x->'id'),'[]')from jsonb_array_elements(h.draft_document->'knowledge')x where not exists(select from jsonb_array_elements(d->'knowledge')y where y->>'id'=x->>'id'))));return h.draft_revision+1;
end$$;
create function public.furgo_ai_test_instructions(p_scope text,p_expected bigint,p_message text default 'Who are you?')returns jsonb language plpgsql security definer set search_path=''as $$
declare h furgo_ai.instruction_heads%rowtype;d jsonb;shared jsonb;report jsonb;begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 if p_message is null or char_length(p_message)not between 1 and 1200 then raise exception 'Invalid mock prompt';end if;
 select *into strict h from furgo_ai.instruction_heads where scope=p_scope for update;
 if h.draft_revision is distinct from p_expected then raise exception 'Draft changed;reload'using errcode='40001';end if;
 d:=furgo_ai.instruction_document(p_scope,h.draft_document,h.draft_document);
 select v.document into shared from furgo_ai.instruction_heads x join furgo_ai.instruction_versions v on(v.scope,v.version)=(x.scope,x.active_version)where x.scope='shared';
 report:=jsonb_build_object('provider','mock','version',h.active_version,'shared_version',(select active_version from furgo_ai.instruction_heads where scope='shared'),'preferences',d->'identity','custom_rules',d->'rules','data_access',d->'data_access','provider_requests',0,'energy_charge',0,'draft_revision',h.draft_revision,'document_valid',true,'mandatory_rules_readonly',true,'relevant_knowledge',case when p_scope='shared'then furgo_ai.relevant_instruction_knowledge('{"knowledge":[]}',d,p_message)else furgo_ai.relevant_instruction_knowledge(d,shared,p_message)end,'mock_response',case p_scope when 'pet_assistant'then 'I am Mock Pet. Unknown profile facts remain unknown.'when 'nutritionist'then 'I provide general pet nutrition information,not a veterinary diagnosis.'else 'Shared knowledge retrieval checked without any provider request.'end,'limitations','Synthetic mock execution and structure/retrieval checks;not a paid-provider semantic guarantee.');
 update furgo_ai.instruction_heads set tested_revision=h.draft_revision where scope=p_scope;
 insert into furgo_ai.instruction_events(scope,action,actor,draft_revision,details)values(p_scope,'mock_tested',auth.uid(),h.draft_revision,report);return report;
end$$;
create function public.furgo_ai_publish_instructions(p_scope text,p_draft bigint,p_expected bigint)returns bigint language plpgsql security definer set search_path=''as $$
declare h furgo_ai.instruction_heads%rowtype;d jsonb;old jsonb;v bigint;begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 select *into strict h from furgo_ai.instruction_heads where scope=p_scope for update;
 if h.draft_revision is distinct from p_draft or h.active_version is distinct from p_expected then raise exception 'Instructions changed;reload'using errcode='40001';end if;
 if h.tested_revision is distinct from h.draft_revision then raise exception 'Test this saved draft with mock execution before publication';end if;
 d:=furgo_ai.instruction_document(p_scope,h.draft_document,h.draft_document);
 select document into strict old from furgo_ai.instruction_versions where scope=p_scope and version=h.active_version;
 if d=old then return h.active_version;end if;
 v:=h.active_version+1;insert into furgo_ai.instruction_versions(scope,version,document,actor,action)values(p_scope,v,d,auth.uid(),'publish');
 update furgo_ai.instruction_heads set active_version=v where scope=p_scope;
 insert into furgo_ai.instruction_events(scope,action,actor,draft_revision,version,previous_document,new_document)values(p_scope,'published',auth.uid(),h.draft_revision,v,old,d);return v;
end$$;
create function public.furgo_ai_rollback_instructions(p_scope text,p_expected bigint,p_source bigint)returns bigint language plpgsql security definer set search_path=''as $$
declare h furgo_ai.instruction_heads%rowtype;d jsonb;old jsonb;v bigint;begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 select *into strict h from furgo_ai.instruction_heads where scope=p_scope for update;
 if h.active_version is distinct from p_expected then raise exception 'Instructions changed;reload'using errcode='40001';end if;
 select document into strict d from furgo_ai.instruction_versions where scope=p_scope and version=p_source;
 d:=furgo_ai.instruction_document(p_scope,d,d);select document into strict old from furgo_ai.instruction_versions where scope=p_scope and version=h.active_version;
 if d=old then return h.active_version;end if;
 v:=h.active_version+1;insert into furgo_ai.instruction_versions(scope,version,document,actor,action,source_version)values(p_scope,v,d,auth.uid(),'rollback',p_source);
 update furgo_ai.instruction_heads set active_version=v where scope=p_scope;
 insert into furgo_ai.instruction_events(scope,action,actor,draft_revision,version,previous_document,new_document,details)values(p_scope,'rollback',auth.uid(),h.draft_revision,v,old,d,jsonb_build_object('source_version',p_source,'draft_preserved',true));return v;
end$$;

alter table furgo_ai.requests add column instruction_versions jsonb;
create function furgo_ai.bind_instruction_versions()returns trigger language plpgsql security definer set search_path=''as $$begin
 if tg_op='UPDATE'then if new.instruction_versions is distinct from old.instruction_versions then raise exception 'Request instruction versions are immutable'using errcode='42501';end if;return new;end if;
 select jsonb_object_agg(scope,active_version)into new.instruction_versions from(select scope,active_version from furgo_ai.instruction_heads where scope in(new.service_id,'shared')order by scope for share)x;
 if not(new.instruction_versions?new.service_id)or not(new.instruction_versions?'shared')then raise exception 'Instruction publication unavailable';end if;return new;end$$;
create trigger bind_instruction_versions before insert or update on furgo_ai.requests for each row execute function furgo_ai.bind_instruction_versions();
create function public.furgo_ai_instruction_context(p_user uuid,p_service text,p_request uuid,p_message text)returns jsonb language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype;d jsonb;shared jsonb;identity jsonb;topics text[]:=array['profile'];allowed text[];ctx jsonb;today date;v bigint;sv bigint;begin
 select *into strict r from furgo_ai.requests where id=p_request and user_id=p_user and service_id=p_service;
 if public.furgo_ai_execution_authorized(p_request)is not true then raise exception 'Request unavailable'using errcode='42501';end if;
 if p_message is null or char_length(p_message)not between 1 and 1200 then raise exception 'Invalid message';end if;
 v:=coalesce((r.instruction_versions->>p_service)::bigint,1);sv:=coalesce((r.instruction_versions->>'shared')::bigint,1);
 select document into strict d from furgo_ai.instruction_versions where scope=p_service and version=v;
 select document into strict shared from furgo_ai.instruction_versions where scope='shared'and version=sv;
 select array_agg(x)into allowed from jsonb_array_elements_text(d->'data_access')x;
 if p_message~*'medicine|medication|dose|dosage'then topics:=array_append(topics,'medicine');end if;
 if p_message~*'care notes|behavio(u)?r|habit|routine'then topics:=array_append(topics,'care_notes');end if;
 if p_message~*'grooming|groom|booking|appointment'then topics:=array_append(topics,'bookings');end if;
 if p_message~*'health|vaccination|checkup|vet'then topics:=array_append(topics,'health');end if;
 if p_message~*'food|water|diet|nutrition|weight'then topics:=array_append(topics,'daily');end if;
 if p_message~*'reminder|due'then topics:=array_append(topics,'reminders');end if;
 select coalesce(array_agg(t),'{}')into topics from unnest(topics)t where t=any(coalesce(allowed,'{}'));
 ctx:=public.furgo_ai_pet_context(p_user,p_service,r.selected_pet_id,topics,null,null,p_request,null);
 today:=furgo_ai.local_day(r.created_at);
 if r.selected_pet_id is not null then
 perform 1 from public.pet_profiles where id=r.selected_pet_id and user_id=p_user for share;
 if not found then raise exception 'Selected pet unavailable'using errcode='42501';end if;
 select jsonb_build_object('pet_id',p.id,'name',nullif(btrim(p.name),''),'species',nullif(btrim(p.species),''),'breed',nullif(btrim(p.breed),''),'gender',nullif(btrim(p.sex),''),'age',case when p.birth_date_type='birthday'and p.birth_date is not null and p.birth_date<=today then jsonb_build_object('years',extract(year from age(today::timestamp,p.birth_date::timestamp))::int,'months',extract(month from age(today::timestamp,p.birth_date::timestamp))::int,'days',extract(day from age(today::timestamp,p.birth_date::timestamp))::int,'as_of',today)else null end,'age_unknown_reason',case when p.birth_date_type='adoption'then 'adoption_day_is_not_a_birthday'when p.birth_date is null or p.birth_date_type is distinct from 'birthday'then 'birthday_not_recorded'when p.birth_date>today then 'future_birthday'else null end)into identity from public.pet_profiles p where p.id=r.selected_pet_id and p.user_id=p_user;
 end if;
 return jsonb_build_object('version',v,'shared_version',sv,'identity',identity,'preferences',d->'identity','custom_rules',d->'rules','data_access',d->'data_access','context',ctx,'knowledge',case when 'knowledge'=any(coalesce(allowed,'{}'))then furgo_ai.relevant_instruction_knowledge(d,shared,p_message)else '[]'::jsonb end);
end$$;
revoke all on function furgo_ai.instruction_document(text,jsonb,jsonb),furgo_ai.relevant_instruction_knowledge(jsonb,jsonb,text),furgo_ai.bind_instruction_versions()from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_instruction_state(),public.furgo_ai_instruction_version(text,bigint),public.furgo_ai_save_instruction_draft(text,bigint,jsonb),public.furgo_ai_test_instructions(text,bigint,text),public.furgo_ai_publish_instructions(text,bigint,bigint),public.furgo_ai_rollback_instructions(text,bigint,bigint),public.furgo_ai_instruction_context(uuid,text,uuid,text)from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_instruction_state(),public.furgo_ai_instruction_version(text,bigint),public.furgo_ai_save_instruction_draft(text,bigint,jsonb),public.furgo_ai_test_instructions(text,bigint,text),public.furgo_ai_publish_instructions(text,bigint,bigint),public.furgo_ai_rollback_instructions(text,bigint,bigint)to authenticated;
grant execute on function public.furgo_ai_instruction_context(uuid,text,uuid,text)to service_role;
do $$begin if(select snapshot from wp10_preservation)is distinct from jsonb_build_object('wallets',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.energy_wallets t),'coins',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by user_id)::text,'[]'))from public.furgo_coin_wallets t),'ledger',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.financial_ledger t),'executions',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by request_id)::text,'[]'))from furgo_ai.executions t),'entries',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by request_id)::text,'[]'))from furgo_ai.execution_entries t),'requests',(select md5(coalesce(jsonb_agg(to_jsonb(t)-'instruction_versions' order by id)::text,'[]'))from furgo_ai.requests t),'services',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by service_id)::text,'[]'))from furgo_ai.services t),'config',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.config_versions t),'prices',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_models t),'parameters',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_parameters t),'consents',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.consent_events t),'consent_documents',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.consent_documents t),'required_consent',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by service_id)::text,'[]'))from furgo_ai.consent_required t),'round',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.acceptance_round t),'certificates',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by model)::text,'[]'))from furgo_ai.acceptance_certificates t),'production',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.text_admission_control t),'capacity',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by singleton)::text,'[]'))from furgo_ai.image_capacity t),'jobs',(select md5(coalesce(jsonb_agg(jsonb_build_object('name',t.name,'enabled',t.enabled,'frequency',t.frequency) order by name)::text,'[]'))from furgo_ai.automation_jobs t)) then raise exception 'WP10 changed protected existing records/configuration;ROLLBACK';end if;end$$;
do $wp10_contracts$declare ok boolean;begin
with expected(signature,fingerprint,client_role)as(values
('furgo_ai.bind_instruction_versions()','830f553f2229ae2df8cd8e8feba1b3d9',null::text),
('furgo_ai.instruction_document(text,jsonb,jsonb)','84ceccd1c412677299e2d03fe33e81cf',null::text),
('furgo_ai.relevant_instruction_knowledge(jsonb,jsonb,text)','fd46dd3c2bb9f0976738e21cfc0e8265',null::text),
('public.furgo_ai_instruction_context(uuid,text,uuid,text)','2c29cac45d84384e291b7c60838a0b93','service_role'::text),
('public.furgo_ai_instruction_state()','0bce0a6851e3a8f970aecfd9256e38bf','authenticated'::text),
('public.furgo_ai_instruction_version(text,bigint)','ee803ad87d3c7e937fa8f5760154bdf4','authenticated'::text),
('public.furgo_ai_publish_instructions(text,bigint,bigint)','19199d27cc29b6c6281b3301c2a740de','authenticated'::text),
('public.furgo_ai_rollback_instructions(text,bigint,bigint)','60ed1dec4aad6dc65ca5e0499dda48a9','authenticated'::text),
('public.furgo_ai_save_instruction_draft(text,bigint,jsonb)','a025b053b0501ded77b1d1a33d6544d4','authenticated'::text),
('public.furgo_ai_test_instructions(text,bigint,text)','8eea8611ef17f21be493a020c90a94b9','authenticated'::text)
),contracts as(select signature,fingerprint,md5(pg_get_functiondef(to_regprocedure(signature)))as actual_md5,has_function_privilege('anon',to_regprocedure(signature),'EXECUTE')=false and has_function_privilege('authenticated',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='authenticated',false)and has_function_privilege('service_role',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='service_role',false)as roles_match from expected)
select count(*)=10 and bool_and(actual_md5=fingerprint and roles_match)into ok from contracts;
if ok is not true then raise exception 'WP10 contract verification failed;ROLLBACK';end if;end$wp10_contracts$;
with expected(signature,fingerprint,client_role)as(values
('furgo_ai.bind_instruction_versions()','830f553f2229ae2df8cd8e8feba1b3d9',null::text),
('furgo_ai.instruction_document(text,jsonb,jsonb)','84ceccd1c412677299e2d03fe33e81cf',null::text),
('furgo_ai.relevant_instruction_knowledge(jsonb,jsonb,text)','fd46dd3c2bb9f0976738e21cfc0e8265',null::text),
('public.furgo_ai_instruction_context(uuid,text,uuid,text)','2c29cac45d84384e291b7c60838a0b93','service_role'::text),
('public.furgo_ai_instruction_state()','0bce0a6851e3a8f970aecfd9256e38bf','authenticated'::text),
('public.furgo_ai_instruction_version(text,bigint)','ee803ad87d3c7e937fa8f5760154bdf4','authenticated'::text),
('public.furgo_ai_publish_instructions(text,bigint,bigint)','19199d27cc29b6c6281b3301c2a740de','authenticated'::text),
('public.furgo_ai_rollback_instructions(text,bigint,bigint)','60ed1dec4aad6dc65ca5e0499dda48a9','authenticated'::text),
('public.furgo_ai_save_instruction_draft(text,bigint,jsonb)','a025b053b0501ded77b1d1a33d6544d4','authenticated'::text),
('public.furgo_ai_test_instructions(text,bigint,text)','8eea8611ef17f21be493a020c90a94b9','authenticated'::text)
),contracts as(select signature,fingerprint,md5(pg_get_functiondef(to_regprocedure(signature)))as actual_md5,has_function_privilege('anon',to_regprocedure(signature),'EXECUTE')=false and has_function_privilege('authenticated',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='authenticated',false)and has_function_privilege('service_role',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='service_role',false)as roles_match from expected)
select jsonb_build_object('installed',true,'all_contracts_match',(select count(*)=10 and bool_and(actual_md5=fingerprint)from contracts),'role_boundaries_match',(select bool_and(roles_match)from contracts),'contracts',(select jsonb_agg(to_jsonb(c)order by signature)from contracts c),'heads',(select jsonb_agg(jsonb_build_object('scope',scope,'active_version',active_version,'draft_revision',draft_revision)order by scope)from furgo_ai.instruction_heads),'new_tables_rls',(select bool_and(relrowsecurity)from pg_class where oid in('furgo_ai.instruction_heads'::regclass,'furgo_ai.instruction_versions'::regclass,'furgo_ai.instruction_events'::regclass)),'knowledge_entries',(select sum(jsonb_array_length(document->'knowledge'))from furgo_ai.instruction_versions),'request_version_trigger',(select count(*)from pg_trigger where tgrelid='furgo_ai.requests'::regclass and tgname='bind_instruction_versions'and tgenabled='O'),'live_state_and_financial_history_preserved',true,'old_context_unchanged',md5(pg_get_functiondef('public.furgo_ai_pet_context(uuid,text,uuid,text[],date,date,uuid,text[])'::regprocedure))='658575469b516dd6764c3366feee1083','production_enabled',(select production_enabled from furgo_ai.text_admission_control),'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a),'execution_secret','not read or changed;existing control preserved')as wp10_installation;
commit;
