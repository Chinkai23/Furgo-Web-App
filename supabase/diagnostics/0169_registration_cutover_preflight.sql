-- Operator query for the private SQL Editor before 0169. Aggregate output only.
begin read only;

select to_regnamespace('furgo_registration') is not null as registration_schema_present,
  to_regclass('supabase_migrations.schema_migrations') is not null as migration_history_present,
  to_regprocedure('public.registration_state()') is not null as registration_state_present,
  to_regprocedure('public.furgo_registration_access_token(jsonb)') is not null as auth_token_hook_function_present,
  to_regprocedure('public.reserve_auth_email(text,text[],boolean)') is not null as old_email_reservation_present,
  to_regprocedure('public.reserve_auth_email(text,text[],boolean,uuid,text)') is not null as new_email_reservation_present,
  to_regclass('furgo_registration.policy_acceptances') is not null as legal_receipts_present,
  to_regclass('furgo_registration.delivery_limits') is not null as messaging_limits_present,
  to_regprocedure('public.auth_messaging_overview()') is not null as director_overview_present;

select name as missing_required_object
from unnest(array['auth.users','auth.identities','auth.mfa_amr_claims','public.profiles',
  'public.user_roles','public.portal_access','public.marketplace_supplier_access',
  'public.marketplace_seller_users','public.marketplace_seller_profiles','public.account_controls',
  'storage.objects']) as x(name)
where to_regclass(name) is null;

select t.tgname, t.tgenabled, t.tgfoid::regprocedure as function
from pg_trigger t
where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal
order by t.tgname;

select coalesce(d.datname, 'all databases') as scope, setting as existing_rest_gate
from pg_db_role_setting s
join pg_roles r on r.oid = s.setrole
left join pg_database d on d.oid = s.setdatabase
cross join lateral unnest(s.setconfig) setting
where r.rolname = 'authenticator' and setting like 'pgrst.db_pre_request=%';

with classified as (
  select u.id, u.email_confirmed_at, u.phone_confirmed_at, u.created_at, u.banned_until,
    nullif(u.encrypted_password,'') is not null as has_password,
    p.id is not null as has_profile, coalesce(c.status::text = 'blacklisted',false) as blacklisted,
    coalesce(u.created_at < timestamptz '2026-12-04 07:00:00+00' and
      (u.email_confirmed_at < timestamptz '2026-12-04 07:00:00+00'
        or u.phone_confirmed_at < timestamptz '2026-12-04 07:00:00+00'),false) as eligible
  from auth.users u
  left join public.profiles p on p.id=u.id
  left join public.account_controls c on c.user_id=u.id
)
select count(*) as total_auth_users,
  count(*) filter (where eligible) as legacy_candidates,
  count(*) filter (where eligible and has_profile and has_password) as legacy_profiles_with_password,
  count(*) filter (where eligible and phone_confirmed_at is not null) as legacy_verified_phones,
  count(*) filter (where eligible and (banned_until > now() or blacklisted)) as legacy_restricted,
  count(*) filter (where not eligible and (email_confirmed_at is not null or phone_confirmed_at is not null)) as confirmed_outside_cohort,
  count(*) filter (where created_at >= timestamptz '2026-12-04 07:00:00+00') as created_at_or_after_cutoff,
  count(*) filter (where email_confirmed_at is null and phone_confirmed_at is null) as unconfirmed
from classified;

rollback;
