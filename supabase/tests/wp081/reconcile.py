from pathlib import Path
import subprocess,json
r=Path('/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App')
prefix=(r/'supabase/tests/furgo_ai_execution_local.sql').read_text().split("select set_config('test.req'")[0]
q=prefix+"""
insert into public.furgo_coin_wallets(user_id,balance) values ('91000000-0000-4000-8000-000000000001',7);
select pg_temp.actor('91000000-0000-4000-8000-000000000002');
select public.furgo_ai_management_dashboard();
-- Funding and usage below are synthetic fixture records only.
do $$ declare s text; req uuid; begin
 foreach s in array array['pet_assistant','nutritionist'] loop
 req := (public.furgo_ai_begin_context_request('91000000-0000-4000-8000-000000000001',s,'92000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id')::uuid;
 insert into furgo_ai.executions(request_id,user_id,service_id,state,snapshot,reserved,charged,max_output,input_bound,usage,actual_myr,outcome)
 values(req,'91000000-0000-4000-8000-000000000001',s,'settled','{}',10,5,400,1000,'{"input":1000,"cached":200,"output":100}',0.0006225,'completed');
 insert into furgo_ai.execution_entries(request_id,user_id,service_id,reserved,charged,released,actual_myr,outcome)
 values(req,'91000000-0000-4000-8000-000000000001',s,10,5,5,0.0006225,'completed');
 end loop;
 req := (public.furgo_ai_begin_context_request('91000000-0000-4000-8000-000000000001','pet_assistant','92000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('b',64))->>'id')::uuid;
 insert into furgo_ai.executions(request_id,user_id,service_id,state,snapshot,reserved,max_output,input_bound)
 values(req,'91000000-0000-4000-8000-000000000001','pet_assistant','unknown','{}',12,400,1000);
 update furgo_ai.energy_wallets set balance=case service_id when 'pet_assistant' then 983 else 995 end where user_id='91000000-0000-4000-8000-000000000001';
end $$;
select pg_temp.actor('91000000-0000-4000-8000-000000000002');
set local role authenticated;
select pg_temp.ok((public.furgo_ai_management_dashboard()->>'outstanding_coins')::numeric=7,'unused coins once');

select pg_temp.actor('91000000-0000-4000-8000-000000000001');
do $$ begin
 begin perform public.furgo_ai_management_dashboard(); raise exception 'Expected denial'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.actor(null);
do $$ begin
 begin perform public.furgo_ai_management_dashboard(); raise exception 'Expected anonymous denial'; exception when insufficient_privilege then null; end;
end $$;
select pg_temp.actor('91000000-0000-4000-8000-000000000002');
commit;
"""
p=Path('/tmp/wp081-acceptance.sql');p.write_text(q)
def sql(q):
 z=subprocess.run(['docker','exec','-i','furgo-wp081-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=q,text=True,capture_output=True)
 if z.returncode:raise RuntimeError(z.stderr)
 return z.stdout
if not Path('/tmp/wp081-sql.log').exists(): Path('/tmp/wp081-sql.log').write_text(sql(q))
d=json.loads(sql("begin; select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true); select public.furgo_ai_management_dashboard(); rollback;").splitlines()[-1])
for scope in ['overall','pet_assistant','nutritionist']:
 for period in ['all','day','month']:
  m=next(x['values'] for x in d['metrics'] if x['scope']==scope and x['period']==period)
  from decimal import Decimal as D
  n=2 if scope=='overall' else 1
  assert D(m['recorded_api_cost_myr'])==D('0.0006225')*n
  assert D(m['settled_energy'])==5*n
  assert D(m['input_tokens'])==1000*n
  assert D(m['cached_input_tokens'])==200*n
  assert D(m['held_energy'])==(0 if scope=='nutritionist' else 12)
assert abs(D(d['coin_potential_min_myr'])-D(700)/10000/D('1.5'))<D('1e-20')
assert D(d['coin_potential_max_myr'])==D(700)/10000/D('1.25')
Path('/tmp/wp081-dashboard.json').write_text(json.dumps(d,indent=2))
print('PASS: 9 scope/period reconciliations; cost 0.001245 MYR, settled 10 Energy, held 12 Energy, Coin allocation range, customer/anonymous denial, private budget grants')
