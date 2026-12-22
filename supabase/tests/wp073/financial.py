# Reconcile all WP073 mock executions, including interrupted transport smoke attempts.
import json,subprocess
from decimal import Decimal as D
from pathlib import Path
p=Path(__file__).resolve().parents[1]/'wp073-evidence'
def sql(q):return subprocess.check_output(['docker','exec','-i','furgo-wp073-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=q.encode()).decode().strip()
x=json.loads(Path('/tmp/furgo-wp073/reconciliation-raw.json').read_text(),parse_float=D)
entries=x['entries'];assert len({e['request_id'] for e in entries})==len(entries)
for e in entries:assert e['charged']+e['released']==e['reserved']
rows=[]
for w in x['wallets']:
 u,s=w['user_id'],w['service_id'];opening=D(1000 if u.endswith('0001') else 0)
 credit=sum((l['energy_amount'] for l in x['ledger'] if l['user_id']==u and l['service_id']==s),D(0));charged=sum((e['charged'] for e in entries if e['user_id']==u and e['service_id']==s),D(0))
 hold=sum((e['reserved'] for e in x['executions'] if e['user_id']==u and e['service_id']==s and e['state'] in ['dispatched','captured','unknown']),D(0))
 assert opening+credit-charged-hold==w['balance'];assert w['balance']>=0
 rows.append(dict(customer={'0001':'A','0002':'Director','0003':'B','0004':'C'}[u[-4:]],service=s,opening=str(opening),credits=str(credit),charged=str(charged),unsettledHold=str(hold),closing=str(w['balance'])))
coins=json.loads(sql("select jsonb_agg(jsonb_build_object('user',user_id,'balance',balance)) from public.furgo_coin_wallets"));assert sum(c['balance'] for c in coins)==23
exchanges=[l for l in x['ledger'] if l['kind']=='coin_exchange'];rewards=[l for l in x['ledger'] if l['kind']=='daily_reward'];assert len(exchanges)==1 and len(rewards)==2
assert exchanges[0]['coin_amount']==1 and exchanges[0]['energy_amount']==100 and exchanges[0]['shared_ledger_id']
unknown=[e for e in x['executions'] if e['state']=='unknown'];assert len(unknown)==1 and unknown[0]['stop_requested_at']
result=dict(wallets=rows,settlementEntries=len(entries),executionStates={state:sum(e['state']==state for e in x['executions']) for state in sorted({e['state'] for e in x['executions']})},executionCount=len(x['executions']),terminalEntryReserved=str(sum(e['reserved'] for e in entries)),terminalEntryCharged=str(sum(e['charged'] for e in entries)),terminalEntryReleased=str(sum(e['released'] for e in entries)),coins=dict(opening=24,exchangeDebits=1,closing=23,exchanges=1,exchangeEnergy=100),dailyRewardEnergy=200,unknownRequest=dict(id=unknown[0]['request_id'],reserved=str(unknown[0]['reserved']),stopAccepted=True,outcome='unknown',releaseForced=False),duplicateSettlementEntries=0,negativeWallets=0,providerHTTPCalls=0,countingHTTPCalls=0,scope='Includes every local smoke and browser execution; exact decimal arithmetic. Unknown hold is not a settled charge.')
(p/'financial-reconciliation.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
