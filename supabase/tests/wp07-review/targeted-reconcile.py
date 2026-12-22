"""Read-only reconciliation for the new targeted UI synthetic customers only."""
import json, subprocess
from decimal import Decimal
from pathlib import Path

def sql(query):
    return subprocess.check_output(['docker','exec','furgo-wp07reviewvisual-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres','-c',query],text=True).strip()

ids="'93000000-0000-4000-8000-000000000030','93000000-0000-4000-8000-000000000031','93000000-0000-4000-8000-000000000032'"
label="case when user_id::text like '%030' then 'chrome' when user_id::text like '%031' then 'webkit' else 'zero-help' end"
wallets=json.loads(sql(f"select jsonb_agg(jsonb_build_object('actor',{label},'service',service_id,'balance',balance::text,'expected',((case when user_id::text like '%032' then 0 else 1000 end)-coalesce((select sum(charged) from furgo_ai.execution_entries e where e.user_id=w.user_id and e.service_id=w.service_id),0))::text)) from furgo_ai.energy_wallets w where user_id in ({ids})"))
assert all(Decimal(w['balance'])==Decimal(w['expected']) for w in wallets)
executions=json.loads(sql(f"select jsonb_agg(jsonb_build_object('actor',{label},'service',service_id,'state',state,'reserved',reserved::text,'charged',charged::text)) from furgo_ai.executions where user_id in ({ids})"))
entries=json.loads(sql(f"select jsonb_agg(jsonb_build_object('actor',{label},'service',service_id,'reserved',reserved::text,'charged',charged::text,'released',released::text)) from furgo_ai.execution_entries where user_id in ({ids})"))
assert len(executions)==len(entries)==4
assert all(e['state']=='settled' for e in executions)
assert all(Decimal(e['charged'])+Decimal(e['released'])==Decimal(e['reserved']) for e in entries)
assert sql(f"select count(*) from furgo_ai.financial_ledger where user_id in ({ids})")=='0'
assert sql(f"select bool_and(balance=7) from public.furgo_coin_wallets where user_id in ({ids})")=='t'
created=int(sql(f"select count(*) from furgo_ai.requests where user_id in ({ids}) and service_id='nutritionist' and state='created' and selected_pet_id is null"));assert created==2
storage=json.loads(sql("select jsonb_build_object('objects',(select count(*) from storage.objects where bucket_id='furgo-ai-images'),'writers',(select count(*) from furgo_ai.image_writers),'receipts',(select count(*) from furgo_ai.image_terminal_receipts),'reservedBytes',(select reserved_bytes from furgo_ai.image_capacity),'unresolvedUploads',(select count(*) from furgo_ai.image_upload_attempts where state<>'settled'),'unfinishedExecutions',(select count(*) from furgo_ai.executions where state in ('dispatched','captured','unknown')),'instantEligible',furgo_ai.image_accounting_eligible('gpt-6-luna'),'thinkEligible',furgo_ai.image_accounting_eligible('gpt-6.1-terra'))"))
assert storage['objects']==storage['writers']==storage['receipts']==1
assert storage['reservedBytes']==304 and storage['unresolvedUploads']==storage['unfinishedExecutions']==0
assert storage['instantEligible']==storage['thinkEligible']==False
accounting=json.loads(sql('set role service_role; select public.furgo_ai_image_accounting();'))
assert accounting['accountingVerified'] and accounting['accountingDiscrepancyBytes']==0
result=dict(wallets=wallets,executions=executions,executionEntries=entries,chargedEnergyTotal=str(sum(Decimal(e['charged']) for e in entries)),newFinancialLedgerRows=0,coinsUnchanged=True,unexecutedNoPetDiagnosticRequests=created,newUnresolvedReservations=0,storage=storage,storageAccounting=accounting,localHelpEnergyChanges=0,localHelpProviderCalls=0,realProviderCalls=0,actualMockExecutions=4,retainedReservations='Untouched; no forced release, settlement or redispatch')
Path(__file__).resolve().parent.parent.joinpath('wp07-targeted-evidence/reconciliation.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
