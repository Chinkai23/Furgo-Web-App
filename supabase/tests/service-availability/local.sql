-- Disposable local PostgreSQL only; never run this fixture against a hosted project.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth,public to anon,authenticated,service_role;
create type public.app_role as enum ('customer','admin','staff','driver');
create table public.user_roles(user_id uuid,role public.app_role);
create table public.profiles(id uuid,display_name text,email text);
create function public.has_role(_user_id uuid,_role public.app_role) returns boolean
language sql stable security definer set search_path='' as $$select exists(select from public.user_roles where user_id=_user_id and role=_role)$$;
\i supabase/migrations/0002_grooming_bookings.sql
\i supabase/migrations/0003_shared_app_data.sql
\i supabase/migrations/0005_dedicated_service_orders.sql
\i supabase/migrations/0009_admin_levels_and_audit.sql
\i supabase/migrations/0010_manager_permissions.sql
\i supabase/migrations/0020_grooming_order_lifecycle_statuses.sql
\i supabase/migrations/0037_service_booking_cancellation.sql
\i supabase/migrations/0038_service_payment_deadlines.sql
-- The original AI RPC's consent/catalog dependencies are outside this fixture.
-- A sentinel verifies that its wrapper preserves the call and only filters kinds.
create function public.furgo_ai_service_options(text,text[]) returns jsonb language sql as $$select to_jsonb($2)$$;
insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003'),('00000000-0000-4000-8000-000000000004');
insert into public.portal_access(user_id,level) values
 ('00000000-0000-4000-8000-000000000002','executive'),
 ('00000000-0000-4000-8000-000000000003','manager'),
 ('00000000-0000-4000-8000-000000000004','director');
insert into public.user_roles values ('00000000-0000-4000-8000-000000000004','admin');
-- Existing paid/unpaid bookings and obsolete mirrors predate the new migration.
insert into public.grooming_bookings(id,user_id,reference,outlet,appointment_date,appointment_time,status,details)
values ('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001','history-g','A',current_date,'09:00','New Order','{"paymentStatus":"Paid","total":100}');
insert into public.pet_hotel_bookings(id,user_id,reference,status,details)
values ('history-h','00000000-0000-4000-8000-000000000001','history-h','Pending Payment',jsonb_build_object('paymentStatus','Pending Payment','paymentMethod','gateway','paymentDeadlineAt',now()+interval '1 hour'));
insert into public.pet_daycare_bookings(id,user_id,reference,status,details)
values ('history-d','00000000-0000-4000-8000-000000000001','history-d','New Order','{"paymentStatus":"Paid","total":50}');
insert into public.app_data(record_id,scope,storage_key,owner_id,payload) values ('history-doc','operation','furgo-demo-daycare-bookings','00000000-0000-4000-8000-000000000001','[{"id":"history-d"}]');
\i supabase/migrations/20270101090000_legacy_service_availability.sql
create function pg_temp.ok(assertion boolean,label text) returns void language plpgsql as $$begin if assertion is not true then raise exception 'FAIL: %',label;end if;raise notice 'PASS: %',label;end$$;
create function pg_temp.denied(statement text,expected text default 'P0001') returns void language plpgsql as $$begin
 begin execute statement;exception when others then if sqlstate=expected then return;end if;raise;end;
 raise exception 'Unexpectedly allowed: %',statement;
end$$;
select pg_temp.ok(public.get_legacy_service_availability() @> '{"grooming":false,"hotel":false,"daycare":false}', 'default OFF');
set role anon;
select pg_temp.ok(public.get_legacy_service_availability()->'hotel'='false','anonymous public read');
select pg_temp.denied($q$select public.set_legacy_service_availability('{"grooming":true,"hotel":true,"daycare":true}','x')$q$,'42501');
reset role;
set role authenticated;
do $$declare actor text;begin
 foreach actor in array array['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003'] loop
 perform set_config('request.jwt.claim.sub',actor,false);
 perform pg_temp.denied($q$select public.set_legacy_service_availability('{"grooming":true,"hotel":true,"daycare":true}','x')$q$,'42501');
 end loop;
end$$;
select pg_temp.ok(true,'customer, Executive, Manager setter denied');
-- Even a legacy admin policy cannot expose the reserved key to direct writes.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
with changed as (update public.service_settings set settings='{"grooming":true}' where service_key='legacy-availability' returning *)
select pg_temp.ok((select count(*) from changed)=0,'Director direct update denied; RPC required');
select pg_temp.denied($q$insert into public.service_settings(service_key,settings) values ('legacy-availability','{}') on conflict(service_key) do update set settings=excluded.settings$q$,'42501');
select pg_temp.denied($q$select public.set_legacy_service_availability('{"grooming":"true","hotel":false,"daycare":false}','00000000-0000-0000-0000-000000000001')$q$,'22023');
select pg_temp.denied($q$select public.set_legacy_service_availability('{"grooming":true,"hotel":true,"daycare":true}','stale')$q$,'40001');
select pg_temp.ok(true,'malformed settings and stale revision denied');
select public.set_legacy_service_availability('{"grooming":false,"hotel":true,"daycare":false}',public.get_legacy_service_availability()->>'revision');
select pg_temp.ok(public.get_legacy_service_availability() @> '{"grooming":false,"hotel":true,"daycare":false}', 'Director toggles independent and persisted');
select pg_temp.ok(public.furgo_ai_service_options('assistant',array['grooming','hotel','daycare'])='["hotel"]','AI catalog only enabled kind');
select pg_temp.denied($q$select public.furgo_ai_service_options_before_availability('assistant',array['hotel'])$q$,'42501');
select public.set_legacy_service_availability('{"grooming":false,"hotel":false,"daycare":false}',public.get_legacy_service_availability()->>'revision');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select pg_temp.denied($q$insert into public.grooming_bookings(user_id,reference,outlet,appointment_date,appointment_time) values(auth.uid(),'off-g','A',current_date,'10:00')$q$);
select pg_temp.denied($q$insert into public.pet_hotel_bookings(id,user_id,reference) values('off-h',auth.uid(),'off-h')$q$);
select pg_temp.denied($q$insert into public.pet_daycare_bookings(id,user_id,reference) values('off-d',auth.uid(),'off-d')$q$);
select pg_temp.ok(true,'old client/direct table writes blocked for all three');
select pg_temp.ok((select count(*) from public.grooming_bookings)=1,'order history readable while OFF');
select pg_temp.ok(public.complete_service_demo_payment('hotel','history-h')='paid','existing pending payment remains valid');
select pg_temp.ok(public.cancel_service_booking('daycare','history-d','Plans changed')->>'refundAmount'='50.00','existing cancellation/refund retained');
reset role;
-- Test service-role and SECURITY DEFINER creation bypasses, independent of RLS.
grant insert,select on public.pet_hotel_bookings to service_role;
set role service_role;
select pg_temp.denied($q$insert into public.pet_hotel_bookings(id,user_id,reference) values('bypass','00000000-0000-4000-8000-000000000001','bypass')$q$);
reset role;
create function public.test_old_booking_rpc() returns void language sql security definer as $$insert into public.pet_daycare_bookings(id,user_id,reference) values('rpc-bypass',auth.uid(),'rpc-bypass')$$;
set role authenticated;
select pg_temp.denied('select public.test_old_booking_rpc()');
select pg_temp.ok(true,'service role and SECURITY DEFINER RPC cannot bypass');
-- Direct UPDATE/UPSERT of existing rows remains legitimate.
update public.pet_hotel_bookings set assigned_unit='room-1' where id='history-h';
insert into public.pet_hotel_bookings(id,user_id,reference) values('history-h',auth.uid(),'history-h') on conflict(id) do update set assigned_unit='room-2';
select pg_temp.ok((select assigned_unit from public.pet_hotel_bookings where id='history-h')='room-2','historical update/upsert allowed');
update public.app_data set payload='[{"id":"history-d","status":"Cancelled"}]' where record_id='history-doc';
select pg_temp.denied($q$update public.app_data set payload=payload||'[{"id":"new"}]' where record_id='history-doc'$q$);
do $$declare key text;begin foreach key in array array['grooming-bookings','hotel-bookings','pet-hotel-bookings','daycare-bookings','pet-daycare-bookings','daycare-orders','daycare-passes'] loop
 perform pg_temp.denied(format('insert into public.app_data(record_id,scope,storage_key,owner_id,payload) values(%L,''operation'',%L,auth.uid(),''[{"id":"new"}]'')',key,'furgo-demo-'||key));
end loop;end$$;
select pg_temp.ok(true,'obsolete JSON paths reject additions and preserve history');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
select public.set_legacy_service_availability('{"grooming":true,"hotel":true,"daycare":true}',public.get_legacy_service_availability()->>'revision');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
insert into public.grooming_bookings(user_id,reference,outlet,appointment_date,appointment_time) values(auth.uid(),'on-g','A',current_date,'11:00');
insert into public.pet_hotel_bookings(id,user_id,reference) values('on-h',auth.uid(),'on-h');
insert into public.pet_daycare_bookings(id,user_id,reference) values('on-d',auth.uid(),'on-d');
select pg_temp.ok(true,'all three ON permit inserts subject to existing RLS');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
select public.set_legacy_service_availability('{"grooming":false,"hotel":true,"daycare":false}',public.get_legacy_service_availability()->>'revision');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select pg_temp.denied($q$insert into public.pet_hotel_bookings(id,user_id,reference,details) values('addon',auth.uid(),'addon','{"grooming":{"packageId":"g1"}}')$q$);
select pg_temp.ok(true,'independent disabled grooming add-on blocked');
reset role;
select pg_temp.ok((select count(*) from public.admin_audit_logs where action='legacy_service_availability_updated')=4,'Director changes audited atomically');
delete from public.service_settings where service_key='legacy-availability';
select pg_temp.denied($q$insert into public.pet_hotel_bookings(id,user_id,reference) values('missing','00000000-0000-4000-8000-000000000001','missing')$q$);
select pg_temp.ok(true,'missing authoritative configuration fails closed');
\echo LOCAL SERVICE AVAILABILITY DATABASE TESTS PASSED
