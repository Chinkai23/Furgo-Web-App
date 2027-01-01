-- STEP 1 ONLY: manually run in SQL Editor for oefhrnzwyocslrtpgnia (Furgo Dev).
-- Read-only. Do not run the migration yet; return every result set for review.
-- This file never calls lifecycle, booking-creation, payment or configuration setters.
begin read only;
set local statement_timeout='20s';
set local lock_timeout='3s';
select 'CONTEXT' as section,jsonb_build_object('database',current_database(),
 'server_version',current_setting('server_version'),'checked_at',current_timestamp,
 'expected_project_ref','oefhrnzwyocslrtpgnia',
 'note','Confirm project ref in Dashboard; database name alone cannot identify a Supabase project.') as result;

with expected(signature) as (values
 ('public.current_portal_level(uuid)'),('public.has_role(uuid,public.app_role)'),
 ('public.furgo_ai_service_options(text,text[])'),('public.cancel_service_booking(text,text,text)'),
 ('public.complete_service_demo_payment(text,text)'),('public.expire_service_pending_payment(text,text)'),
 ('public.wp05_claim_push_deliveries(uuid[],integer)'),('public.wp05_complete_push_delivery(uuid,uuid,text,text)'))
select 'PREREQUISITE_FUNCTIONS' as section,jsonb_agg(jsonb_build_object(
 'signature',signature,'exists',to_regprocedure(signature) is not null,
 'security_definer',p.prosecdef,'owner',pg_get_userbyid(p.proowner),
 'config',p.proconfig,'definition_md5',md5(pg_get_functiondef(p.oid)),
 'body_md5',md5(p.prosrc),
 'anon_execute',has_function_privilege('anon',p.oid,'EXECUTE'),
 'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'),
 'service_role_execute',has_function_privilege('service_role',p.oid,'EXECUTE')) order by signature) as result
from expected e left join pg_proc p on p.oid=to_regprocedure(e.signature);

select 'KNOWN_AI_CATALOG_CONTRACT' as section,jsonb_build_object(
 'exists',p.oid is not null,'matches_accepted_wp11_definition',
 md5(pg_get_functiondef(p.oid))='dd1b1703278e473da2cb0d3b9c781b72',
 'definition_md5',md5(pg_get_functiondef(p.oid)),'body_md5',md5(p.prosrc)) as result
from (select to_regprocedure('public.furgo_ai_service_options(text,text[])') as oid) f left join pg_proc p on p.oid=f.oid;

-- Safe authorization definition only; no user records or secret values.
select 'DIRECTOR_AUTHORIZATION_DEFINITION' as section,pg_get_functiondef(to_regprocedure('public.current_portal_level(uuid)')) as result;
select 'DIRECTOR_LEVEL_COUNTS' as section,coalesce(jsonb_agg(to_jsonb(s) order by level),'[]') as result from (
 select level::text as level,count(*) as assigned_accounts,
 count(*) filter(where public.current_portal_level(user_id) is distinct from
  case level::text when 'director' then 3 when 'manager' then 2 when 'executive' then 1 else 0 end) as rank_mismatches
 from public.portal_access group by level
) s;

select 'RESERVED_CONFIG_BEFORE_MIGRATION' as section,jsonb_build_object(
 'reserved_row_count',(select count(*) from public.service_settings where service_key='legacy-availability'),
 'expected',0,
 'new_functions_already_present',(select coalesce(jsonb_agg(p.oid::regprocedure::text),'[]') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in
 ('get_legacy_service_availability','set_legacy_service_availability','assert_legacy_service_available',
  'guard_new_legacy_booking','guard_legacy_booking_documents','furgo_ai_service_options_before_availability')),
 'new_policies_already_present',(select count(*) from pg_policies where schemaname='public' and policyname in
 ('legacy_availability_insert_rpc_only','legacy_availability_update_rpc_only','legacy_availability_delete_rpc_only'))) as result;

select 'TABLE_SECURITY_AND_AUDIT_CONSTRAINTS' as section,jsonb_build_object(
 'tables',(select jsonb_agg(jsonb_build_object('table',c.oid::regclass::text,'rls',c.relrowsecurity,
   'owner',pg_get_userbyid(c.relowner)) order by c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in
  ('service_settings','grooming_bookings','pet_hotel_bookings','pet_daycare_bookings','app_data','portal_access','admin_audit_logs')),
 'audit_checks',(select jsonb_agg(pg_get_constraintdef(oid)) from pg_constraint where conrelid='public.admin_audit_logs'::regclass and contype='c'),
 'realtime_publication_exists',exists(select from pg_publication where pubname='supabase_realtime'),
 'settings_already_published',exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='service_settings')) as result;

-- Flag possible historical mirror writes for review, without exposing trigger
-- arguments or secret-bearing function bodies. A true result is a review item.
select 'HISTORICAL_TRIGGER_MIRROR_REVIEW' as section,coalesce(jsonb_agg(jsonb_build_object(
 'table',t.tgrelid::regclass::text,'name',t.tgname,'function',t.tgfoid::regprocedure::text,
 'handles_update',(t.tgtype::integer & 16)<>0,
 'mentions_app_data',p.prosrc ~* 'app_data',
 'possible_document_write',p.prosrc ~* 'app_data' and p.prosrc ~* '(insert|update|upsert)',
 'function_body_md5',md5(p.prosrc)) order by t.tgrelid::regclass::text,t.tgname),'[]') as result
from pg_trigger t join pg_proc p on p.oid=t.tgfoid where not t.tgisinternal and t.tgrelid in
 ('public.grooming_bookings'::regclass,'public.pet_hotel_bookings'::regclass,'public.pet_daycare_bookings'::regclass,'public.service_settings'::regclass);

-- Compare these results before/after. Existing traffic may legitimately change
-- record fingerprints; investigate differences rather than assuming data loss.
select 'UNCHANGED_FUNCTIONS' as section, coalesce(jsonb_agg(jsonb_build_object(
  'signature',p.oid::regprocedure::text,'owner',pg_get_userbyid(p.proowner),
  'security_definer',p.prosecdef,'config',p.proconfig,'acl',p.proacl::text,
  'definition_md5',md5(pg_get_functiondef(p.oid))) order by p.oid::regprocedure::text),'[]') as result
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where p.prokind='f' and (n.nspname='furgo_exercise' or (n.nspname='public' and p.proname in (
  'current_portal_level','has_role','cancel_service_booking','complete_service_demo_payment',
  'expire_service_pending_payment','expire_all_pending_online_payments','apply_pet_taxi_qr_scan',
  'check_admin_qr_outlet','create_marketplace_order','complete_marketplace_demo_payment',
  'complete_marketplace_item_refund','complete_marketplace_order_cancellation_refund',
  'notify_customer_order_status','notify_customer_service_booking_update',
  'furgo_ai_find_places','furgo_ai_customer_status','furgo_ai_instruction_context',
  'wp05_claim_push_deliveries','wp05_complete_push_delivery')));

select 'EXISTING_POLICIES' as section, coalesce(jsonb_agg(jsonb_build_object(
  'schema',schemaname,'table',tablename,'name',policyname,'mode',permissive,
  'roles',roles,'command',cmd,'using',qual,'check',with_check)
  order by schemaname,tablename,policyname),'[]') as result
from pg_policies where schemaname in ('public','furgo_ai','furgo_exercise')
  and policyname not in ('legacy_availability_insert_rpc_only',
    'legacy_availability_update_rpc_only','legacy_availability_delete_rpc_only');

-- No trigger arguments or function bodies are returned: installed webhook
-- arguments can contain credentials. Only catalog identity and fingerprints.
select 'EXISTING_TRIGGERS' as section, coalesce(jsonb_agg(jsonb_build_object(
  'table',t.tgrelid::regclass::text,'name',t.tgname,'enabled',t.tgenabled,
  'function',t.tgfoid::regprocedure::text,'definition_md5',md5(pg_get_triggerdef(t.oid)),
  'function_body_md5',md5(p.prosrc)) order by t.tgrelid::regclass::text,t.tgname),'[]') as result
from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
join pg_proc p on p.oid=t.tgfoid
where not t.tgisinternal and n.nspname in ('public','furgo_ai','furgo_exercise')
 and t.tgname not in ('legacy_grooming_availability','legacy_hotel_availability',
   'legacy_daycare_availability','legacy_booking_document_availability');

select 'DATA_FINGERPRINTS' as section,jsonb_agg(to_jsonb(s) order by table_name) as result from (
 select 'grooming_bookings' as table_name,count(*) as exact_rows,
  md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.id::text),'')) as content_md5 from public.grooming_bookings t
 union all select 'pet_hotel_bookings',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.id),'')) from public.pet_hotel_bookings t
 union all select 'pet_daycare_bookings',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.id),'')) from public.pet_daycare_bookings t
 union all select 'marketplace_orders',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.id),'')) from public.marketplace_orders t
 union all select 'app_data',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.record_id),'')) from public.app_data t
 union all select 'other_service_settings',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.service_key),'')) from public.service_settings t where service_key<>'legacy-availability'
 union all select 'portal_access',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.user_id::text),'')) from public.portal_access t
) s;

commit;
-- STOP: send every result set for review. Migration/Edge deployments remain pending.
