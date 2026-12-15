"""Disposable network-disabled Docker database only. Never run against hosted Supabase."""
import concurrent.futures
import re
import subprocess
import sys
import threading

if len(sys.argv) != 2 or not re.fullmatch(r"furgo-wp01-db-[0-9a-f]{8}", sys.argv[1]):
    raise SystemExit("Pass the name of the disposable WP01 local database container")
DB = sys.argv[1]


def docker(args, **kwargs):
    return subprocess.run(["docker", *args], capture_output=True, text=True, **kwargs)


def verify_local():
    info = docker(["inspect", "--format",
                   "{{.HostConfig.NetworkMode}} {{len .HostConfig.Binds}} {{len .HostConfig.PortBindings}}", DB])
    if info.returncode or info.stdout.strip() != "none 0 0":
        raise RuntimeError("Database must have no network, binds or published ports")
    identity = docker(["exec", DB, "psql", "-XAt", "-U", "supabase_admin", "-d", "postgres",
                       "-c", "select current_database()='postgres' and inet_server_addr() is null"])
    if identity.returncode or identity.stdout.strip() != "t":
        raise RuntimeError("Local socket identity check failed")


def sql(statement):
    verify_local()
    return docker(["exec", "-i", DB, "psql", "-XAtq", "-v", "ON_ERROR_STOP=1",
                   "-v", "VERBOSITY=verbose", "-U", "supabase_admin", "-d", "postgres"], input=statement)


def require(statement):
    result = sql(statement)
    if result.returncode:
        raise RuntimeError(result.stderr[:1000])
    return result.stdout.strip()


USER = "51000000-0000-4000-8000-000000000001"
DIRECTOR = "51000000-0000-4000-8000-000000000002"


def as_actor(user, statement):
    return ("begin; set local role authenticated; "
            f"select set_config('request.jwt.claim.sub','{user}',true); "
            f"select set_config('request.jwt.claims','{{\"sub\":\"{user}\",\"role\":\"authenticated\"}}',true); "
            "select pg_sleep(0.2); " + statement + "; select pg_sleep(0.3); commit;")


def race(statements):
    barrier = threading.Barrier(len(statements))

    def run(statement):
        barrier.wait(timeout=15)
        return sql(statement)

    with concurrent.futures.ThreadPoolExecutor(max_workers=len(statements)) as pool:
        return list(pool.map(run, statements))


def check(label, condition):
    if not condition:
        raise AssertionError(label)
    print("PASS", label)


def main():
    # This script deliberately requires a fresh, disposable migrated database.
    if require("select (select count(*) from auth.users)=0 and "+
               "not (select active from furgo_ai.cutover_state);") != "t":
        raise RuntimeError("A fresh disposable database is required")
    require(f"""
    begin;
    insert into auth.users(id,email,email_confirmed_at) values
      ('{USER}','race-user@example.test',now()),('{DIRECTOR}','race-director@example.test',now());
    insert into furgo_registration.legacy_accounts(user_id) values ('{USER}'),('{DIRECTOR}');
    insert into public.portal_access(user_id,level) values ('{DIRECTOR}','director');
    insert into public.furgo_coin_wallets(user_id,balance) values ('{USER}',5);
    select furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09');
    -- Test-only authorization fixture in the disposable database.
    create or replace function furgo_ai.consent_allowed(p_user uuid,p_service text) returns boolean
    language sql stable set search_path = '' as
    $$ select p_user='{USER}'::uuid and p_service in ('pet_assistant','nutritionist') $$;
    commit;
    """)
    modes = """'[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},
    {"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]'::jsonb"""
    require(as_actor(DIRECTOR, f"select public.furgo_ai_configure('pet_assistant',1,'all',{modes})"))
    ops = ["52000000-0000-4000-8000-000000000001", "52000000-0000-4000-8000-000000000002"]
    results = race([as_actor(USER, f"select public.furgo_ai_exchange('pet_assistant',4,'{op}')") for op in ops])
    check("competing exchanges: one succeeds", sum(r.returncode == 0 for r in results) == 1)
    check("loser is insufficient funds", any("22003" in r.stderr for r in results))
    check("exchange reconciliation", require(f"""select
      (select balance=1 from public.furgo_coin_wallets where user_id='{USER}') and
      (select balance=400 from furgo_ai.energy_wallets where user_id='{USER}' and service_id='pet_assistant') and
      (select count(*)=1 from furgo_ai.financial_ledger where user_id='{USER}') and
      (select count(*)=1 from public.pet_assistant_energy_ledger where user_id='{USER}' and coin_delta=-4);
    """) == "t")
    duplicate = "52000000-0000-4000-8000-000000000003"
    results = race([as_actor(USER, f"select public.furgo_ai_exchange('pet_assistant',1,'{duplicate}')")] * 2)
    check("duplicate exchange both return successfully", all(r.returncode == 0 for r in results))
    check("one exchange replay", sum('"replayed": true' in r.stdout for r in results) == 1)
    results = race([as_actor(USER, f"select public.furgo_ai_claim('pet_assistant','52000000-0000-4000-8000-00000000000{i}')")
                    for i in (4, 5)])
    check("concurrent daily claims grant once", sum(r.returncode == 0 for r in results) == 1
          and any("23505" in r.stderr for r in results))
    results = race([as_actor(DIRECTOR, "select public.furgo_ai_configure_reward('pet_assistant',1,false,100,0)")] * 2)
    check("concurrent reward configuration rejects stale version", sum(r.returncode == 0 for r in results) == 1
          and any("40001" in r.stderr for r in results))
    check("final financial reconciliation", require(f"""select
      (select balance=0 from public.furgo_coin_wallets where user_id='{USER}') and
      (select balance=600 from furgo_ai.energy_wallets where user_id='{USER}' and service_id='pet_assistant') and
      (select count(*)=3 and sum(energy_amount)=600 from furgo_ai.financial_ledger where user_id='{USER}') and
      (select count(*)=1 from furgo_ai.reward_claims where user_id='{USER}') and
      (select count(*)=2 from public.pet_assistant_energy_ledger where user_id='{USER}' and coin_delta<0);
    """) == "t")


if __name__ == "__main__":
    main()
