-- Furgo Dev / oefhrnzwyocslrtpgnia. Standalone read-only recheck; never replays migration.
begin transaction read only;
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
-- READ ONLY verification. Expected installation_pass=true; no transferred balances.
with expected(signature,expected_md5)as(values
('furgo_ai.acceptance_funding_state(text)','5e389a17a95f8cc9c6ca9a4eb71bf513'),
('furgo_ai.activate_legacy_cutover(text)','37ebb466affdaaa2525a76f4b02f31a8'),
('furgo_ai.activate_legacy_cutover(text, integer, bigint)','88624b32ce5b8d18fed6a90362c41964'),
('furgo_ai.allowed(uuid, text)','1b22337c891cd5a031195920e91798fc'),
('furgo_ai.allowed_acceptance_sessions(uuid, text)','500116b0306932b86a9815d69af985f2'),
('furgo_ai.bind_text_channel()','7739eedd90954c52a2093fa4d5a0a2cc'),
('furgo_ai.claim_counted_acceptance(uuid, uuid, text)','2c5ed5674d68326b2cf60ea2065132bc'),
('furgo_ai.close_acceptance_session(uuid, text)','dbf8025072a914adca82435ad9967195'),
('furgo_ai.consent_allowed(uuid, text)','613ea1c6bb86b2f7fff5f0e3cb7620b1'),
('furgo_ai.consent_allowed_acceptance_sessions(uuid, text)','cdd8d7927ec8e9e9199f5c4140f08932'),
('furgo_ai.execution_authorized_acceptance_sessions(uuid)','db7e95ce074b43adfff889728d16d68a'),
('furgo_ai.guard_production_permit()','1073f3957fd375fae5ee0b2263615d84'),
('furgo_ai.legitimate_wallet_energy(uuid, text)','f91b3b88e727a0149798336d127c653d'),
('furgo_ai.qualified_text_certificate(uuid, text)','5e732db898f68b74a5d851de60f2019d'),
('furgo_ai.reconcile_production_text()','21e4191ea38be85a30b174e24c42a513'),
('furgo_ai.reserve_counted_acceptance(uuid, uuid, text)','ba80f2eebc8485c2f86d2cc4da1a59fa'),
('furgo_ai.set_text_production(boolean)','f936f6f257732d072c75ddeae955f146'),
('furgo_ai.start_acceptance_session(uuid, integer)','45393075bfcc87b9ac33c8ad74c5c754'),
('furgo_ai.text_count_claim_acceptance(uuid, uuid, text, text, text)','d46663128bed2670e2b7b280a4586f55'),
('public.furgo_ai_acceptance_claim_counted(uuid, uuid, text)','5a6da767d44d173ff1a4dc072a4c5817'),
('public.furgo_ai_acceptance_reserve_counted(uuid, uuid, text)','2788748262d0e1bc084308ca50888b28'),
('public.furgo_ai_customer_status(text)','c11fd955e8d83d552b22caae862214bb'),
('public.furgo_ai_execution_authorized(uuid)','29cb9e63e3f1b42b76d272b28dcc0f74'),
('public.furgo_ai_statement(text, date, date, text, text, text, text, integer, integer, boolean, text)','030232c53518cc42c7edae1669b039c5'),
('public.furgo_ai_text_count_claim(uuid, uuid, text, text, text)','b3bff49a560973e935731b4883383c2b')),contracts as(
 select signature,expected_md5,md5(pg_get_functiondef(to_regprocedure(signature)))actual_md5,
 coalesce(md5(pg_get_functiondef(to_regprocedure(signature)))=expected_md5,false)matches from expected
),flags as(select
 (select bool_and(matches)from contracts)all_contracts_match,
 (select bool_and(c.relrowsecurity)from pg_class c where c.oid in('furgo_ai.text_admission_control'::regclass,'furgo_ai.legacy_energy_carryover'::regclass,'furgo_ai.energy_transition_audit'::regclass,'furgo_ai.production_text_permits'::regclass))new_tables_rls,
 not exists(select from expected where signature like 'furgo_ai.%'and(has_function_privilege('anon',to_regprocedure(signature),'EXECUTE')or has_function_privilege('authenticated',to_regprocedure(signature),'EXECUTE')or has_function_privilege('service_role',to_regprocedure(signature),'EXECUTE')))
 and not has_table_privilege('service_role','furgo_ai.legacy_energy_carryover','SELECT,INSERT,UPDATE,DELETE')
 and has_function_privilege('service_role','public.furgo_ai_text_count_claim(uuid,uuid,text,text,text)','EXECUTE')
 and not has_function_privilege('authenticated','public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text)','EXECUTE')role_boundaries_match,
 not exists(select from furgo_ai.legacy_energy_carryover)and not exists(select from furgo_ai.energy_transition_audit)and not exists(select from furgo_ai.production_text_permits)
 and not exists(select from furgo_ai.text_admission_control where production_enabled)and not exists(select from furgo_ai.cutover_state where active)installation_inert,
 exists(select from furgo_ai.acceptance_round where not enabled and requests=4 and authorized_usd=.0016)lifetime_preserved,
 exists(select from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'and state='unknown'and reserved=13.05240908 and charged=0 and usage is null and actual_myr is null)unknown_hold_preserved,
 (furgo_ai.acceptance_funding_state('pet_assistant')->>'recovered_pool')::numeric=456.41943555 and(furgo_ai.acceptance_funding_state('nutritionist')->>'recovered_pool')::numeric=563.36621355
 and not exists(select from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and balance<>0)synthetic_funds_preserved,
 not furgo_ai.image_accounting_eligible(null::text)and not exists(select from furgo_ai.image_capacity where limit_bytes<>0)
 and not exists(select from furgo_ai.automation_jobs where enabled)
 and not exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled')public_controls_disabled,
 not exists(select from furgo_ai.acceptance_sessions where closed_at is null)and not exists(select from furgo_ai.requests where admission_channel<>'acceptance')history_not_promoted,
 md5(pg_get_viewdef('furgo_ai.statement_rows'::regclass,true))='446e2740557a032094d0f061e4eccb23'and not has_table_privilege('authenticated','furgo_ai.statement_rows','SELECT')carryover_statement_matches
)
select jsonb_build_object('project','Furgo Dev / oefhrnzwyocslrtpgnia','director','b8ef59f6-a404-4d5d-8538-b2591c295953',
 'installation_pass',(select all_contracts_match and new_tables_rls and role_boundaries_match and installation_inert and lifetime_preserved and unknown_hold_preserved and synthetic_funds_preserved and public_controls_disabled and history_not_promoted and carryover_statement_matches from flags),
 'flags',(select to_jsonb(f)from flags f),'contracts',(select jsonb_agg(to_jsonb(c)order by signature)from contracts c),
 'round',(select to_jsonb(a)from furgo_ai.acceptance_round a),'remaining_attempts',96,'remaining_authorized_usd',.4984,
 'carryover_rows',(select count(*)from furgo_ai.legacy_energy_carryover),'production_enabled',(select production_enabled from furgo_ai.text_admission_control),
 'execution_secret','Must remain false; separate accepted secret evidence, not exposed or asserted by SQL')as verification;
rollback;
