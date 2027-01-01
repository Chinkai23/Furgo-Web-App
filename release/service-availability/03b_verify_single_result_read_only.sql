-- MANUAL POSTFLIGHT ONLY: run after approved migration succeeds on oefhrnzwyocslrtpgnia.
-- All 11 verification sections are returned in ONE result set.
-- No switches, bookings, payments, refunds or secrets are modified.
begin read only;
set local statement_timeout='20s';
set local lock_timeout='3s';
with verification_sections as (
select 1 as section_order,q.section,to_jsonb(q.result) as result
from (
select 'AVAILABILITY_DEFAULTS' as section,jsonb_build_object(
 'state',public.get_legacy_service_availability(),
 'exactly_one_reserved_row',(select count(*)=1 from public.service_settings where service_key='legacy-availability'),
 'all_three_strictly_off',coalesce(public.get_legacy_service_availability() @>
  '{"grooming":false,"hotel":false,"daycare":false}'::jsonb,false),
 'revision_present',coalesce(length(public.get_legacy_service_availability()->>'revision')>0,false)) as result
) q
union all
select 2 as section_order,q.section,to_jsonb(q.result) as result
from (
with expected(signature,anon_allowed,authenticated_allowed,service_allowed) as (values
 ('public.get_legacy_service_availability()',true,true,true),
 ('public.set_legacy_service_availability(jsonb,text)',false,true,false),
 ('public.assert_legacy_service_available(text)',false,false,false),
 ('public.guard_new_legacy_booking()',false,false,false),
 ('public.guard_legacy_booking_documents()',false,false,false),
 ('public.furgo_ai_service_options(text,text[])',false,true,false),
 ('public.furgo_ai_service_options_before_availability(text,text[])',false,false,false))
select 'FUNCTION_PRIVILEGES' as section,jsonb_agg(jsonb_build_object(
 'signature',signature,'exists',p.oid is not null,'security_definer',p.prosecdef,'config',p.proconfig,
 'anon_expected',anon_allowed,'anon_actual',has_function_privilege('anon',p.oid,'EXECUTE'),
 'authenticated_expected',authenticated_allowed,'authenticated_actual',has_function_privilege('authenticated',p.oid,'EXECUTE'),
 'service_expected',service_allowed,'service_actual',has_function_privilege('service_role',p.oid,'EXECUTE'),
 'grants_match',has_function_privilege('anon',p.oid,'EXECUTE')=anon_allowed and
  has_function_privilege('authenticated',p.oid,'EXECUTE')=authenticated_allowed and
  has_function_privilege('service_role',p.oid,'EXECUTE')=service_allowed) order by signature) as result
from expected e left join pg_proc p on p.oid=to_regprocedure(e.signature)
) q
union all
select 3 as section_order,q.section,to_jsonb(q.result) as result
from (
select 'PRESERVED_AI_CATALOG_IMPLEMENTATION' as section,jsonb_build_object(
 'body_md5',md5(p.prosrc),'owner',pg_get_userbyid(p.proowner),'security_definer',p.prosecdef,'config',p.proconfig) as result
from pg_proc p where p.oid=to_regprocedure('public.furgo_ai_service_options_before_availability(text,text[])')
) q
union all
select 4 as section_order,q.section,to_jsonb(q.result) as result
from (
select 'NEW_FUNCTION_DEFINITIONS' as section,jsonb_agg(jsonb_build_object(
 'signature',p.oid::regprocedure::text,'definition',pg_get_functiondef(p.oid)) order by p.proname) as result
from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in
 ('get_legacy_service_availability','set_legacy_service_availability','assert_legacy_service_available',
 'guard_new_legacy_booking','guard_legacy_booking_documents','furgo_ai_service_options')
) q
union all
select 5 as section_order,q.section,to_jsonb(q.result) as result
from (
select 'RESERVED_KEY_RESTRICTIVE_POLICIES' as section,coalesce(jsonb_agg(jsonb_build_object(
 'name',policyname,'table',tablename,'mode',permissive,'roles',roles,'command',cmd,'using',qual,'check',with_check)
 order by policyname),'[]') as result from pg_policies where schemaname='public' and tablename='service_settings'
 and policyname in ('legacy_availability_insert_rpc_only','legacy_availability_update_rpc_only','legacy_availability_delete_rpc_only')
) q
union all
select 6 as section_order,q.section,to_jsonb(q.result) as result
from (
with expected(table_name,trigger_name) as (values
 ('grooming_bookings','legacy_grooming_availability'),('pet_hotel_bookings','legacy_hotel_availability'),
 ('pet_daycare_bookings','legacy_daycare_availability'),('app_data','legacy_booking_document_availability'))
select 'BOOKING_GUARD_TRIGGERS' as section,jsonb_agg(jsonb_build_object(
 'expected_table',table_name,'expected_trigger',trigger_name,'exists',t.oid is not null,
 'enabled',t.tgenabled,'definition',pg_get_triggerdef(t.oid)) order by table_name) as result
from expected e left join pg_trigger t on t.tgrelid=to_regclass('public.'||e.table_name) and t.tgname=e.trigger_name
) q
union all
select 7 as section_order,q.section,to_jsonb(q.result) as result
from (
select 'REALTIME_SETTINGS' as section,jsonb_build_object(
 'publication_exists',exists(select from pg_publication where pubname='supabase_realtime'),
 'settings_published',exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='service_settings')) as result
) q
union all
select 8 as section_order,q.section,to_jsonb(q.result) as result
from (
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
  'wp05_claim_push_deliveries','wp05_complete_push_delivery')))
) q
union all
select 9 as section_order,q.section,to_jsonb(q.result) as result
from (
select 'EXISTING_POLICIES' as section, coalesce(jsonb_agg(jsonb_build_object(
  'schema',schemaname,'table',tablename,'name',policyname,'mode',permissive,
  'roles',roles,'command',cmd,'using',qual,'check',with_check)
  order by schemaname,tablename,policyname),'[]') as result
from pg_policies where schemaname in ('public','furgo_ai','furgo_exercise')
  and policyname not in ('legacy_availability_insert_rpc_only',
    'legacy_availability_update_rpc_only','legacy_availability_delete_rpc_only')
) q
union all
select 10 as section_order,q.section,to_jsonb(q.result) as result
from (
select 'EXISTING_TRIGGERS' as section, coalesce(jsonb_agg(jsonb_build_object(
  'table',t.tgrelid::regclass::text,'name',t.tgname,'enabled',t.tgenabled,
  'function',t.tgfoid::regprocedure::text,'definition_md5',md5(pg_get_triggerdef(t.oid)),
  'function_body_md5',md5(p.prosrc)) order by t.tgrelid::regclass::text,t.tgname),'[]') as result
from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
join pg_proc p on p.oid=t.tgfoid
where not t.tgisinternal and n.nspname in ('public','furgo_ai','furgo_exercise')
 and t.tgname not in ('legacy_grooming_availability','legacy_hotel_availability',
   'legacy_daycare_availability','legacy_booking_document_availability')
) q
union all
select 11 as section_order,q.section,to_jsonb(q.result) as result
from (
select 'DATA_FINGERPRINTS' as section,jsonb_agg(to_jsonb(s) order by table_name) as result from (
 select 'grooming_bookings' as table_name,count(*) as exact_rows,
  md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.id::text),'')) as content_md5 from public.grooming_bookings t
 union all select 'pet_hotel_bookings',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.id),'')) from public.pet_hotel_bookings t
 union all select 'pet_daycare_bookings',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.id),'')) from public.pet_daycare_bookings t
 union all select 'marketplace_orders',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.id),'')) from public.marketplace_orders t
 union all select 'app_data',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.record_id),'')) from public.app_data t
 union all select 'other_service_settings',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.service_key),'')) from public.service_settings t where service_key<>'legacy-availability'
 union all select 'portal_access',count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by t.user_id::text),'')) from public.portal_access t
) s
) q
)
select section,result from verification_sections order by section_order;
commit;
-- STOP: return all 11 rows for comparison before any Edge deployment.
