-- READ-ONLY ONE QUERY:phase installed|reconciled|ready|closed.
-- Useinstalledafter199,reconciledafterfailed-deliverySQL,readyafterstartwindow,
-- closedafterfinalcleanup. ExecutionsecretnotSQL-readable;keepfalseuntiltest.
with input as(select 'installed'::text phase),expected(sig,expected_hash)as(values ('furgo_ai.allowed(uuid, text)','090c7ce95b55f2d580522616e4f0802d'),('furgo_ai.close_wp097r2_continuation()','61dedf7d4df7f0646fdca4580de070bf'),('furgo_ai.consent_allowed(uuid, text)','2a829586ac324565a76f22f74ee0f63f'),('furgo_ai.current_acceptance_scope(uuid)','3ac7507b5e7a16438acb5a348b3ce968'),('furgo_ai.guard_continuation()','a7d5de0589ed41f4b0005551668b50e6'),('furgo_ai.require_test_scope(uuid, uuid)','79004683f07b5918c1d0b0a1b7a5ea2f'),('furgo_ai.setup_wp097r2_continuation()','d26f6ad9316e94f1da00d363ed333ade'),('public.furgo_ai_consent_status(text)','9a4821bf1386894cf562e162f0c7c7e3'),('public.furgo_ai_set_consent(text, text, boolean, boolean)','36b93ca330f933efbe4426b7e4d8d30a')),
contracts as(select sig,expected_hash,md5(pg_get_functiondef(to_regprocedure(sig)))actual_md5,coalesce(md5(pg_get_functiondef(to_regprocedure(sig)))=expected_hash,false)matches from expected),
phasecheck as(select case phase when 'installed'then not exists(select from furgo_ai.acceptance_continuation)and not exists(select from furgo_ai.continuation_energy_events)
 when 'reconciled'then exists(select from furgo_ai.executions where request_id='eea9a389-26af-44e4-8d89-5d8123ca0155'and state='settled'and outcome='failed'and charged=0 and usage='{"input":362,"cached":0,"output":60}')and not exists(select from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and balance<>0)
 when 'ready'then exists(select from furgo_ai.acceptance_continuation where enabled and not closed and expires_at>clock_timestamp()+interval '5 minutes')and(select count(*)=2 and sum(amount)=1032.83805818 from furgo_ai.continuation_energy_events where kind='restore')and(select enabled and requests=2 and authorized_usd=.0008 from furgo_ai.acceptance_round)and furgo_ai.consent_allowed('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','pet_assistant')and furgo_ai.consent_allowed('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','nutritionist')
 when 'closed'then exists(select from furgo_ai.acceptance_continuation where closed and not enabled)and(select not enabled from furgo_ai.acceptance_round)else false end matches from input)
select jsonb_build_object('phase',(select phase from input),'phase_expectations_match',(select matches from phasecheck),'all9_contracts_match',(select bool_and(matches)from contracts),'contracts',(select jsonb_agg(to_jsonb(c))from contracts c),
 'rls',(select bool_and(relrowsecurity)from pg_class where oid in('furgo_ai.acceptance_continuation'::regclass,'furgo_ai.continuation_energy_events'::regclass)),
 'role_boundaries',not has_function_privilege('service_role','furgo_ai.setup_wp097r2_continuation()','EXECUTE')and not has_function_privilege('authenticated','furgo_ai.close_wp097r2_continuation()','EXECUTE')and not has_table_privilege('authenticated','furgo_ai.continuation_energy_events','SELECT,INSERT,UPDATE,DELETE'),
 'original_scope_closed',(select closed and not enabled from furgo_ai.acceptance_test_scope),
 'continuation',(select jsonb_build_object('enabled',enabled,'closed',closed,'expires_at',expires_at,'user',user_id,'pet',pet_id)from furgo_ai.acceptance_continuation),
 'original_round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'restoration_events',(select coalesce(jsonb_agg(jsonb_build_object('service',service_id,'kind',kind,'amount',amount,'source_recovery_event',source_recovery_event)),'[]'::jsonb)from furgo_ai.continuation_energy_events),
 'source_links_valid',not exists(select from furgo_ai.continuation_energy_events n join furgo_ai.acceptance_test_energy_events o on o.id=n.source_recovery_event where o.kind<>'unused_recovery'or o.user_id<>n.user_id or o.service_id<>n.service_id or(n.kind='restore'and n.amount<>o.amount)),
 'wallets',(select jsonb_agg(jsonb_build_object('service',service_id,'balance',balance))from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'first_execution',(select jsonb_build_object('state',state,'outcome',outcome,'usage',usage,'reserved',reserved,'charged',charged,'actual_myr',actual_myr)from furgo_ai.executions where request_id='eea9a389-26af-44e4-8d89-5d8123ca0155'),
 'first_permit',(select jsonb_build_object('reserved_usd',reserved_usd,'actual_usd',actual_usd,'claimed',claimed)from furgo_ai.acceptance_permits where request_id='eea9a389-26af-44e4-8d89-5d8123ca0155'),
 'cohort_fingerprint',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by t.user_id),'[]'::jsonb)::text)from public.portal_access t),
 'coin',(select balance from public.furgo_coin_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'legacy_energy',(select energy_balance from public.pet_assistant_energy_accounts where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'public_rollouts_disabled',not exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled'),
 'images_disabled',not furgo_ai.image_accounting_eligible(null::text)and(select limit_bytes=0 from furgo_ai.image_capacity),
 'automation_disabled',not exists(select from furgo_ai.automation_jobs where enabled),
 'legacy_cutover_disabled',(select not active from furgo_ai.cutover_state where singleton),
 'public_consent_unpublished',not exists(select from furgo_ai.consent_required where version is not null),
 'certificates',(select jsonb_agg(jsonb_build_object('model',model,'valid_until',valid_until,'maximum_usd',maximum_usd))from furgo_ai.acceptance_certificates))as verification;
