-- Read-only final-catalog review on the new disposable clean installation.
select jsonb_build_object(
 'customerRpcAcl',(select jsonb_agg(jsonb_build_object('name',p.proname,'authenticated',has_function_privilege('authenticated',p.oid,'execute'),'anonymous',has_function_privilege('anon',p.oid,'execute'))) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('furgo_ai_customer_status','furgo_ai_set_mode_preference','furgo_ai_exchange_status','furgo_ai_prepare_exchange','furgo_ai_submit_exchange','furgo_ai_ack_exchange','furgo_ai_chat_state')),
 'metadataWriter',(select jsonb_build_object('authenticated',has_function_privilege('authenticated',p.oid,'execute'),'anonymous',has_function_privilege('anon',p.oid,'execute'),'service',has_function_privilege('service_role',p.oid,'execute')) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='furgo_ai_store_response_metadata'),
 'privateTables',(select jsonb_agg(jsonb_build_object('table',c.relname,'rls',c.relrowsecurity,'customerSelect',has_table_privilege('authenticated',c.oid,'select'),'serviceSelect',has_table_privilege('service_role',c.oid,'select'))) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='furgo_ai' and c.relname in ('customer_mode_preferences','customer_exchange_intents')),
 'discoveryVolatile',(select p.provolatile='v' from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='furgo_ai_chat_state'),
 'productionSqlImageEligibility',jsonb_build_array(furgo_ai.image_accounting_eligible('gpt-6-luna'),furgo_ai.image_accounting_eligible('gpt-6.1-terra')),
 'ledgerRows',(select count(*) from furgo_ai.financial_ledger),
 'executionRows',(select count(*) from furgo_ai.executions),
 'imageWriters',(select count(*) from furgo_ai.image_writers),
 'energy',(select sum(balance)::text from furgo_ai.energy_wallets));
