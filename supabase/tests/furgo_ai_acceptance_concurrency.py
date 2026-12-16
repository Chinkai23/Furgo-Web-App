"""Synthetic WP04.2 races. Run only against a fresh disposable network-disabled DB."""
import concurrent.futures
import re
import subprocess
import sys
import time
import threading
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

if len(sys.argv) != 2 or not re.fullmatch(r"furgo-wp01-db-[0-9a-f]{8}", sys.argv[1]):
    raise SystemExit("Pass a disposable local database container")
db = sys.argv[1]
def docker(*args, **kw):
    return subprocess.run(["docker", *args], capture_output=True, text=True, **kw)
assert docker("inspect", "--format", "{{.HostConfig.NetworkMode}} {{len .HostConfig.Binds}} {{len .HostConfig.PortBindings}}", db).stdout.strip() == "none 0 0"
base = ["exec", "-i", db, "psql", "-XAtq", "-v", "ON_ERROR_STOP=1", "-U", "supabase_admin", "-d", "postgres"]
mock_lock=threading.Lock()
mock_calls=0
def mock_provider():
    global mock_calls
    with mock_lock: mock_calls+=1
    return {"text":"Synthetic", "usage":{"input":1000,"cached":500,"output":100}}
def sql(q, app="wp042_control", check=True):
    r = docker(*base[:2], "-e", "PGAPPNAME="+app, *base[2:], input=q)
    if app.startswith("wp042_worker_") and '"dispatch": true' in r.stdout:
        mock_provider()
    if check and r.returncode:
        raise RuntimeError(r.stderr[-1200:])
    return r
assert sql("select current_database()='postgres' and inet_server_addr() is null;").stdout.strip() == "t"
user = "93000000-0000-4000-8000-000000000001"
pet = "94000000-0000-4000-8000-000000000001"
def scalar(q):
    return sql(q).stdout.strip().splitlines()[-1]
def request(service="pet_assistant", mode="instant", parent=None):
    p = "null" if parent is None else "'"+parent+"'"
    return scalar(f"select public.furgo_ai_begin_context_request('{user}','{service}','{pet}',gen_random_uuid(),'{mode}',repeat('a',64),{p})->>'id';")
def reserve(id):
    return f"select public.furgo_ai_reserve_execution('{user}','{id}',1000);"
def race(queries):
    # Hold an exclusive advisory lock until every independent connection is waiting.
    lock = 84261042
    proc = subprocess.Popen(["docker", *base], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, text=True, bufsize=1)
    proc.stdin.write(f"select pg_advisory_lock({lock});\n\\echo READY\n"); proc.stdin.flush()
    while proc.stdout.readline().strip() != "READY":
        if proc.poll() is not None: raise RuntimeError("Coordinator failed")
    try:
        with concurrent.futures.ThreadPoolExecutor(len(queries)) as pool:
            futures = [pool.submit(sql, f"begin; select pg_advisory_xact_lock_shared({lock}); {q} commit;",
                                   f"wp042_worker_{i}", False) for i,q in enumerate(queries)]
            deadline=time.monotonic()+25
            while int(scalar("select count(*) from pg_stat_activity where application_name like 'wp042_worker_%' and wait_event_type='Lock' and wait_event='advisory';")) < len(queries):
                if time.monotonic()>deadline: raise RuntimeError("Barrier timed out")
                time.sleep(.05)
            proc.stdin.write(f"select pg_advisory_unlock({lock});\n\\q\n");proc.stdin.flush()
            results=[f.result() for f in futures]
    finally:
        if proc.poll() is None: proc.kill()
        proc.wait()
    return results
def check(label, value):
    if not value: raise AssertionError(label)
    print("PASS",label,flush=True)
src=Path("supabase/tests/furgo_ai_lifecycle_local.sql").read_text()
setup=src[src.index("begin;"):src.index("select set_config('life.receipt'")]
setup=setup.replace("select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());",
 """select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());
 select public.furgo_ai_publish_consent('nutritionist','v1','Synthetic',null);
 select public.furgo_ai_configure('nutritionist',1,'all',pg_temp.modes());""")
setup=setup.replace("select public.furgo_ai_activate_pricing('pet_assistant',2,1);",
 """select public.furgo_ai_activate_pricing('pet_assistant',2,1);
 select public.furgo_ai_activate_pricing('nutritionist',2,1);""")
setup=setup.replace("select public.furgo_ai_set_consent('pet_assistant','v1',true,true);",
 """select public.furgo_ai_set_consent('pet_assistant','v1',true,true);
 select public.furgo_ai_set_consent('nutritionist','v1',true,true);""")
sql(setup+"commit;")
# Four service/mode combinations, independently reconcile exact Energy.
for svc in ("pet_assistant","nutritionist"):
    for mode in ("instant","think"):
        rid=request(svc,mode)
        grant=sql(reserve(rid))
        check(svc+" "+mode+" dispatch",'"dispatch": true' in grant.stdout)
        sql(f"""select public.furgo_ai_capture_response('{rid}','Synthetic',
          '{{"input":1000,"cached":500,"output":100}}','completed');
          select public.furgo_ai_settle_execution('{rid}');""")
        row=scalar(f"""select jsonb_build_object('charged',e.charged::text,'reserved',e.reserved::text,
          'actual',e.actual_myr::text,'snapshot',x.snapshot) from furgo_ai.execution_entries e
          join furgo_ai.executions x using(request_id) where e.request_id='{rid}';""")
        import json
        obj=json.loads(row); snap=obj["snapshot"]
        usd=(Decimal(500)*Decimal(snap["input_usd"])+Decimal(500)*Decimal(snap["cached_usd"])
             +Decimal(100)*Decimal(snap["output_usd"]))/Decimal(1000000)
        myr=usd*Decimal(snap["usd_myr"])
        energy=(myr*Decimal(snap["energy_per_myr"])*Decimal(snap["multiplier"])).quantize(Decimal(".00000001"),rounding=ROUND_HALF_UP)
        check(svc+" "+mode+" exact cost",Decimal(obj["actual"])==myr and Decimal(obj["charged"])==min(energy,Decimal(obj["reserved"])))
a=request(); results=race([reserve(a)]*8)
check("duplicate dispatch one grant",sum('"dispatch": true' in r.stdout for r in results)==1 and all(r.returncode==0 for r in results))
check("one mock invocation",mock_calls==1)
check("one reservation",scalar(f"select count(*) from furgo_ai.executions where request_id='{a}';")=="1")
b=request(); results=race([reserve(a),reserve(b)])
check("busy wallet rejects competitor",results[0].returncode==0 and results[1].returncode!=0)
n=request("nutritionist","think"); results=race([reserve(a),reserve(n)])
check("independent wallets",all(r.returncode==0 for r in results) and '"dispatch": true' in results[1].stdout)
def capture(id):
    return f"""select public.furgo_ai_capture_response('{id}','Visible','{{"input":1000,"cached":500,"output":100}}','completed');"""
sql(capture(a)+capture(n))
results=race([f"select public.furgo_ai_settle_execution('{a}');"]*6)
check("concurrent settlement once",all(r.returncode==0 for r in results) and scalar(f"select count(*) from furgo_ai.execution_entries where request_id='{a}';")=="1")
# Race release eligibility with settlement of a captured response.
sql(f"update furgo_ai.executions set updated_at=now()-interval '6 minutes' where request_id='{n}';")
results=race([f"select public.furgo_ai_settle_execution('{n}');",f"select public.furgo_ai_release_stale('{n}');"])
check("settlement versus recovery",all(r.returncode==0 for r in results) and scalar(f"select count(*) from furgo_ai.execution_entries where request_id='{n}';")=="1")
sql(f"select public.furgo_ai_settle_execution('{n}');")
# Stop and completion use independent connections and serialize on the execution row.
c=request();sql(reserve(c))
conv=scalar(f"select conversation_id from furgo_ai.requests where id='{c}';")
stop=f"""set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true);
select set_config('request.jwt.claims','{{"sub":"{user}","role":"authenticated"}}',true);
select public.furgo_ai_stop_request('{c}','pet_assistant','{conv}','{pet}'); reset role;"""
results=race([stop,capture(c)])
check("stop versus capture",all(r.returncode==0 for r in results))
sql(f"select public.furgo_ai_settle_execution('{c}');")
check("stop race single entry",scalar(f"select count(*) from furgo_ai.execution_entries where request_id='{c}';")=="1")
# Concurrent checkpoint and clear must leave no checkpoint.
d=request();sql(reserve(d));conv=scalar(f"select conversation_id from furgo_ai.requests where id='{d}';")
clear=f"""set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true);
select set_config('request.jwt.claims','{{"sub":"{user}","role":"authenticated"}}',true);
select public.furgo_ai_clear_chat('{conv}'); reset role;"""
results=race([clear,f"select public.furgo_ai_checkpoint('{d}',1,'Synthetic');"])
check("clear versus checkpoint",all(r.returncode==0 for r in results) and scalar(f"select count(*) from furgo_ai.stream_checkpoints where request_id='{d}';")=="0")
sql(f"select public.furgo_ai_mark_unknown('{d}'); update furgo_ai.executions set updated_at=now()-interval '6 minutes' where request_id='{d}'; select public.furgo_ai_release_stale('{d}');")
# Rate limit requests share the wallet lock. Use the nutrition wallet, already settled once.
ids=[request("nutritionist","instant" if i%2 else "think") for i in range(12)]
results=race([reserve(id) for id in ids])
check("rate and wallet race bounded",sum('"dispatch": true' in r.stdout for r in results)==1)
check("balances nonnegative",scalar("select bool_and(balance>=0) from furgo_ai.energy_wallets;")=="t")

# Quick replies have a separate serialized 20/minute limit and no reservation.
quick_ids=[request("nutritionist") for _ in range(21)]
before=mock_calls
results=race([f"select public.furgo_ai_quick_reply('{user}','{qid}','Hello! How can I help?');" for qid in quick_ids])
check("quick reply concurrent limit",sum(r.returncode==0 for r in results)==20 and sum(r.returncode!=0 for r in results)==1)
check("quick reply no provider",mock_calls==before and scalar(f"select count(*) from furgo_ai.executions where request_id in ({','.join(chr(39)+x+chr(39) for x in quick_ids)});")=="0")
# Race a pricing/FX change against request creation, then verify the locked snapshot.
clientfx=scalar("select gen_random_uuid();")
results=race([f"select public.furgo_ai_begin_context_request('{user}','pet_assistant','{pet}','{clientfx}','instant',repeat('d',64));",
              "select furgo_ai.set_fx(5,'automatic',now(),null,null);"])
check("pricing change versus request",all(r.returncode==0 for r in results))
fxreq=scalar(f"select id from furgo_ai.requests where user_id='{user}' and client_request_id='{clientfx}';")
sql(reserve(fxreq))
check("locked FX matches request",scalar(f"""select (e.snapshot->>'usd_myr')::numeric=f.usd_myr
 from furgo_ai.executions e join furgo_ai.requests r on r.id=e.request_id
 join furgo_ai.fx_rates f on f.version=r.fx_version where r.id='{fxreq}';""")=="t")
sql(f"select public.furgo_ai_capture_response('{fxreq}','',null,'failed'); select public.furgo_ai_settle_execution('{fxreq}');")
# Concurrent continuation children cannot dispatch twice for one partial parent.
parent=request();sql(reserve(parent))
sql(f"""select public.furgo_ai_capture_response('{parent}','Partial','{{"input":1000,"cached":500,"output":100}}','limit');
 select public.furgo_ai_settle_execution('{parent}');""")
children=[request(parent=parent) for _ in range(2)]
results=race([reserve(child) for child in children])
check("duplicate continuation one dispatch",sum('"dispatch": true' in r.stdout for r in results)==1)
winner=children[next(i for i,r in enumerate(results) if '"dispatch": true' in r.stdout)]
sql(f"select public.furgo_ai_capture_response('{winner}','',null,'failed'); select public.furgo_ai_settle_execution('{winner}');")
loser=next(child for child in children if child!=winner)
check("continuation replay denied",sql(reserve(loser),check=False).returncode!=0)
# Conflicting reuse of a stable client identity is rejected.
client=scalar("select gen_random_uuid();")
sql(f"select public.furgo_ai_begin_context_request('{user}','pet_assistant','{pet}','{client}','instant',repeat('b',64));")
bad=sql(f"select public.furgo_ai_begin_context_request('{user}','pet_assistant','{pet}','{client}','think',repeat('b',64));",check=False)
check("conflicting request identity denied",bad.returncode!=0)
# Stop and stale release contend for the same execution row.
z=request();sql(reserve(z));zc=scalar(f"select conversation_id from furgo_ai.requests where id='{z}';")
sql(f"update furgo_ai.executions set updated_at=now()-interval '6 minutes' where request_id='{z}';")
stopz=f"""set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true);
select set_config('request.jwt.claims','{{"sub":"{user}","role":"authenticated"}}',true);
select public.furgo_ai_stop_request('{z}','pet_assistant','{zc}','{pet}'); reset role;"""
results=race([stopz,f"select public.furgo_ai_release_stale('{z}');"])
check("stop versus recovery",all(r.returncode==0 for r in results) and scalar(f"select count(*) from furgo_ai.execution_entries where request_id='{z}';")=="1")
# Consent withdrawal serializes with authorization; it must deny subsequent disclosure.
withdraw=f"""set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true);
select set_config('request.jwt.claims','{{"sub":"{user}","role":"authenticated"}}',true);
select public.furgo_ai_set_consent('nutritionist',null,false,false); reset role;"""
w=request('nutritionist')
results=race([withdraw,reserve(w)])
check("withdrawal versus reservation",results[0].returncode==0 and scalar(f"select not public.furgo_ai_execution_authorized('{w}');")=="t")
check("no duplicate settlement entries",scalar("select count(*)=count(distinct request_id) from furgo_ai.execution_entries;")=="t")
print("Mock provider invocations from granted race dispatches:",mock_calls)

# Each wallet started at 1000; reservations and releases reconcile to charges.
check("wallet reconciliation",scalar("""select bool_and(w.balance=1000-coalesce((select sum(e.charged)
 from furgo_ai.execution_entries e where e.user_id=w.user_id and e.service_id=w.service_id),0)
 -coalesce((select sum(x.reserved) from furgo_ai.executions x where x.user_id=w.user_id
 and x.service_id=w.service_id and x.state in ('dispatched','captured','unknown')),0)
 ) from furgo_ai.energy_wallets w where w.user_id='93000000-0000-4000-8000-000000000001';""")=="t")
