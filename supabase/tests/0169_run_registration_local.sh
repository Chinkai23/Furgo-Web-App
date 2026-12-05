#!/bin/sh
# Run from the Furgo Web App root with PostgreSQL 15+ tools on PATH.
set -eu
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGUSER PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD PGPASSFILE
for binary in initdb pg_ctl createdb psql python3; do command -v "$binary" >/dev/null; done

socket=$(mktemp -d "${TMPDIR:-/tmp}/furgo-auth-pg.XXXXXX")
socket=$(cd "$socket" && pwd -P)
port=55488
database=furgo_auth_local
running=false
cleanup() {
  if "$running"; then pg_ctl -D "$socket/data" -m fast stop >/dev/null; fi
  printf 'Local registration logs are in %s\n' "$socket"
}
trap cleanup EXIT
initdb --auth=trust --no-locale -D "$socket/data" > "$socket/initdb.log"
pg_ctl -D "$socket/data" -l "$socket/server.log" -o "-k $socket -p $port -c listen_addresses=''" start
running=true
createdb -h "$socket" -p "$port" "$database"

sql() {
  psql -X -v ON_ERROR_STOP=1 -h "$socket" -p "$port" -d "$database" "$@"
}

sql -f supabase/tests/phase4_disposable_bootstrap.sql > "$socket/migrations.log" 2>&1
sql >> "$socket/migrations.log" 2>&1 <<'SQL'
create role authenticator noinherit login;
create role supabase_auth_admin nologin;
grant anon, authenticated, service_role to authenticator;
alter table auth.users add column email_confirmed_at timestamptz, add column phone_confirmed_at timestamptz,
  add column banned_until timestamptz, add column phone_change text, add column phone_change_sent_at timestamptz,
  add column encrypted_password text, add column created_at timestamptz not null default now();
create table auth.identities(user_id uuid references auth.users(id), provider text, identity_data jsonb);
create table auth.mfa_amr_claims(session_id uuid, authentication_method text);
SQL
run_registration_tests() {
  if ! sql -f supabase/tests/0169_registration_local.sql > "$socket/registration.log" 2>&1; then
    tail -50 "$socket/registration.log"
    exit 1
  fi
  tail -1 "$socket/registration.log"
  python3 supabase/tests/0170_delivery_concurrency.py "$socket"
}

tested_registration=false
for migration in supabase/migrations/*.sql; do
  case "${migration##*/}" in
    0169_customer_registration.sql)
      sql >> "$socket/migrations.log" 2>&1 <<'SQL'
insert into auth.users(id,email,created_at,email_confirmed_at,encrypted_password,raw_user_meta_data)
select case when n = 0 then '00000000-0000-4000-8000-000000001690'::uuid
       else ('00000000-0000-4000-8000-' || lpad((2000 + n)::text,12,'0'))::uuid end,
       'legacy-' || n || '@example.test', '2026-12-03 09:00:00+00', '2026-12-03 09:01:00+00', 'synthetic.password',
       '{"phone_e164":"+60123456789"}'::jsonb
from generate_series(0,10) n;
insert into auth.users(id,email,created_at,email_confirmed_at,encrypted_password) values
 ('00000000-0000-4000-8000-000000002080','deploy-new@example.test','2026-12-04 07:01:00+00','2026-12-04 07:01:01+00','synthetic'),
 ('00000000-0000-4000-8000-000000002081','deploy-confirmed@example.test','2026-12-03 09:00:00+00','2026-12-04 07:01:01+00','synthetic');
SQL
      sql -f supabase/diagnostics/0169_registration_cutover_preflight.sql
      sql -f supabase/diagnostics/0171_policy_acceptance_baseline_readonly.sql
      ;;
    0170_auth_delivery_limits.sql)
      sql -f supabase/diagnostics/0169_registration_verification.sql
      ;;
    0171_versioned_policy_acceptance.sql)
      sql -f supabase/diagnostics/0170_auth_delivery_verification.sql
      run_registration_tests
      tested_registration=true
      ;;
    0172_oauth_mailbox_authority.sql)
      sql -f supabase/diagnostics/0171_policy_acceptance_verification.sql
      if ! sql -f supabase/tests/0171_policy_acceptance_local.sql > "$socket/policy-release.log" 2>&1; then
        tail -45 "$socket/policy-release.log"
        exit 1
      fi
      tail -1 "$socket/policy-release.log"
      sql >> "$socket/migrations.log" 2>&1 <<'SQL'
-- An association already present at upgrade must still fail OAuth authorization.
insert into auth.identities(user_id,provider,identity_data) values
  ('00000000-0000-4000-8000-000000001690','google','{"email":"legacy-0@example.test","email_verified":true}');
SQL
      ;;
    0173_auth_messaging_controls.sql)
      sql -f supabase/diagnostics/0172_oauth_mailbox_verification.sql
      ;;
    0174_auth_messaging_director.sql)
      sql -f supabase/diagnostics/0174_auth_messaging_verification.sql
      ;;
  esac
  printf '%s\n' "$migration" >> "$socket/migrations.log"
  if ! sql -f "$migration" >> "$socket/migrations.log" 2>&1; then tail -35 "$socket/migrations.log"; exit 1; fi
done

if ! "$tested_registration"; then run_registration_tests; fi
if ! sql -f supabase/tests/0172_oauth_mailbox_local.sql > "$socket/oauth.log" 2>&1; then
  tail -60 "$socket/oauth.log"
  exit 1
fi
tail -1 "$socket/oauth.log"
sql -f supabase/diagnostics/0174_auth_messaging_verification.sql
if ! sql -f supabase/tests/0173_auth_messaging_local.sql > "$socket/messaging.log" 2>&1; then
  tail -60 "$socket/messaging.log"
  exit 1
fi
tail -1 "$socket/messaging.log"
python3 supabase/tests/0173_auth_messaging_concurrency.py "$socket"
if [ -n "${FURGO_TEST_POSTGREST:-}" ]; then
  python3 supabase/tests/0169_registration_http_local.py "$FURGO_TEST_POSTGREST" "$socket"
fi
