"""Run only on a fresh disposable network-disabled local Supabase database."""
import concurrent.futures
import re
import subprocess
import sys
import threading

if len(sys.argv) != 2 or not re.fullmatch(r"furgo-wp01-db-[0-9a-f]{8}", sys.argv[1]):
    raise SystemExit("Pass the disposable local database container name")
db = sys.argv[1]
user = "81000000-0000-4000-8000-000000000001"
director = "81000000-0000-4000-8000-000000000002"
pet = "82000000-0000-4000-8000-000000000001"
other = "81000000-0000-4000-8000-000000000003"
other_pet = "82000000-0000-4000-8000-000000000002"
third = "81000000-0000-4000-8000-000000000004"
third_pet = "82000000-0000-4000-8000-000000000003"


def docker(args, **kw):
    return subprocess.run(["docker", *args], capture_output=True, text=True, **kw)


def sql(q):
    info = docker(["inspect", "--format", "{{.HostConfig.NetworkMode}} {{len .HostConfig.Binds}} {{len .HostConfig.PortBindings}}", db])
    if info.returncode or info.stdout.strip() != "none 0 0":
        raise RuntimeError("Not an isolated local container")
    identity = docker(["exec", db, "psql", "-XAt", "-U", "supabase_admin", "-d", "postgres",
                       "-c", "select current_database()='postgres' and inet_server_addr() is null"])
    if identity.stdout.strip() != "t":
        raise RuntimeError("Local socket identity failed")
    return docker(["exec", "-i", db, "psql", "-XAtq", "-v", "ON_ERROR_STOP=1",
                   "-v", "VERBOSITY=verbose", "-U", "supabase_admin", "-d", "postgres"], input=q)


def require(q):
    r = sql(q)
    if r.returncode:
        raise RuntimeError(r.stderr[:1000])
    return r.stdout.strip()


def actor(q, who=user):
    return (f"set local role authenticated; select set_config('request.jwt.claim.sub','{who}',true);"
            f"select set_config('request.jwt.claims','{{\"sub\":\"{who}\",\"role\":\"authenticated\"}}',true);" + q)


def race(first, second):
    barrier = threading.Barrier(2)

    def run(q):
        barrier.wait(timeout=15)
        return sql("begin;" + q + ";select pg_sleep(0.3);commit;")

    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        return list(pool.map(run, [first, second]))


def check(label, value):
    if not value:
        raise AssertionError(label)
    print("PASS", label)


if require("select (select count(*) from auth.users)=0 and not (select active from furgo_ai.cutover_state)") != "t":
    raise RuntimeError("Fresh disposable database required")
require(f"""
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('{user}','race-ai@example.test',now()),('{director}','race-dir@example.test',now()),
 ('{other}','race-other@example.test',now()),('{third}','race-third@example.test',now());
insert into furgo_registration.legacy_accounts(user_id) values ('{user}'),('{director}'),('{other}'),('{third}');
insert into public.portal_access(user_id,level) values ('{director}','director');
insert into public.pet_profiles(id,user_id,name) values ('{pet}','{user}','Synthetic'),('{other_pet}','{other}','Synthetic'),
 ('{third_pet}','{third}','Synthetic');
insert into public.furgo_coin_wallets(user_id,balance) values ('{user}',5);
select furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09');
commit;
""")
modes = """'[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},
{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]'::jsonb"""
require("begin;" + actor("select public.furgo_ai_publish_consent('pet_assistant','v1','Synthetic',null);"
                         f"select public.furgo_ai_configure('pet_assistant',1,'all',{modes});", director) + "commit;")
grant = "select public.furgo_ai_set_consent('pet_assistant','v1',true,true)"
withdraw = "select public.furgo_ai_set_consent('pet_assistant',null,false,false)"
require("begin;" + actor(grant) + ";commit;")
a, b = race(actor(withdraw), actor("select public.furgo_ai_exchange('pet_assistant',1,gen_random_uuid())"))
check("withdrawal and exchange serialize", a.returncode == 0 and (b.returncode == 0 or "42501" in b.stderr))
check("exchange reconciles", require(f"""select (select balance from public.furgo_coin_wallets where user_id='{user}')
 = 5-(select count(*) from furgo_ai.financial_ledger where user_id='{user}' and kind='coin_exchange')""") == "t")
require("begin;" + actor(grant) + ";commit;")
a, b = race(actor(withdraw), actor("select public.furgo_ai_claim('pet_assistant',gen_random_uuid())"))
check("withdrawal and claim serialize", a.returncode == 0 and (b.returncode == 0 or "42501" in b.stderr))
require("begin;" + actor(grant) + ";commit;")
req = require(f"""select public.furgo_ai_begin_context_request('{user}','pet_assistant','{pet}',gen_random_uuid(),
 'instant',repeat('a',64))->>'id'""")
conv = require(f"select conversation_id from furgo_ai.requests where id='{req}'")
clear = actor(f"select public.furgo_ai_clear_chat('{conv}')")
write = f"set local role service_role; select public.furgo_ai_write_message('{user}','{req}','assistant','Synthetic','{pet}')"
a, b = race(clear, write)
check("clear and response write serialize", a.returncode == 0 and (b.returncode == 0 or "42501" in b.stderr))
check("no restored messages", require(f"select count(*)=0 from furgo_ai.messages where conversation_id='{conv}'") == "t")
require(f"""insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
 values ('customer:furgo-pet-assistant-preview-history:{user}','customer','furgo-pet-assistant-preview-history',
 '{user}','{{"{pet}":[{{"role":"user","text":"Synthetic"}}]}}'),
 ('customer:furgo-pet-assistant-preview-history:{other}','customer','furgo-pet-assistant-preview-history',
 '{other}','{{"{other_pet}":[{{"role":"user","text":"Other source"}}]}}'),
 ('customer:furgo-pet-assistant-preview-history:{third}','customer','furgo-pet-assistant-preview-history',
 '{third}','{{"{third_pet}":[{{"role":"user","text":"Third source"}}]}}');
 select furgo_ai.activate_legacy_chat('RETIRE LEGACY AI CHAT FOR WP09');""")
a, b = race(actor(f"select public.furgo_ai_clear_chat('{conv}')"), actor("select public.furgo_ai_import_legacy()"))
check("clear and import serialize", a.returncode == 0 and b.returncode == 0)
check("legacy cannot restore cleared content", require(f"select count(*)=0 from furgo_ai.messages where conversation_id='{conv}'") == "t")
a, b = race(actor("select public.furgo_ai_import_legacy()", other),
            actor("select public.furgo_ai_import_legacy()", other))
check("concurrent imports succeed", a.returncode == 0 and b.returncode == 0)
check("concurrent imports create one message", require(f"""select
 (select count(*)=1 from furgo_ai.messages where user_id='{other}' and content='Other source')
 and (select message_count=1 from furgo_ai.legacy_imports where user_id='{other}')
 and not exists(select from public.app_data where owner_id='{other}' and storage_key='furgo-pet-assistant-preview-history')""") == "t")
a, b = race(actor("select public.furgo_ai_import_legacy()", third),
            f"update public.app_data set payload='{{}}' where record_id='customer:furgo-pet-assistant-preview-history:{third}'")
check("source replacement denied or already retired", a.returncode == 0 and (b.returncode == 0 or "42501" in b.stderr))
check("verified source content preserved", require(f"""select
 (select count(*)=1 from furgo_ai.messages where user_id='{third}' and content='Third source')
 and not exists(select from public.app_data where owner_id='{third}' and storage_key='furgo-pet-assistant-preview-history')""") == "t")
a, b = race(actor("select public.furgo_ai_import_legacy()", third),
            f"insert into public.app_data(record_id,scope,storage_key,owner_id,payload) values "
            f"('injected','customer','furgo-pet-assistant-preview-history','{third}','{{}}')")
check("concurrent legacy insertion blocked", a.returncode == 0 and b.returncode != 0 and "42501" in b.stderr)
