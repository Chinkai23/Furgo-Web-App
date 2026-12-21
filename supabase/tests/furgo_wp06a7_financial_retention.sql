-- Disposable local QA only. Entire probe rolls back; no immutable history is removed.
begin;
do $$
declare u uuid := gen_random_uuid(); l uuid := gen_random_uuid(); msg text;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.test',now());
 insert into furgo_ai.financial_ledger(id,user_id,service_id,operation_id,kind,source,
  energy_before,energy_after,energy_amount,related_claim)
 values(l,u,'nutritionist',gen_random_uuid(),'daily_reward','daily_free_energy',0,1,1,gen_random_uuid());
 delete from auth.users where id=u;
 if exists(select 1 from auth.users where id=u) or not exists(select 1 from furgo_ai.financial_ledger where id=l and user_id=u) then
  raise exception 'Account cascade did not preserve financial ledger';
 end if;
 begin
  delete from furgo_ai.financial_ledger where id=l;
  raise exception 'Immutable ledger deletion unexpectedly succeeded';
 exception when insufficient_privilege then
  get stacked diagnostics msg=message_text;
  if msg <> 'Version and audit records are immutable' then raise; end if;
  raise notice 'PASS actual account cascade retained financial row; immutable DELETE denied SQLSTATE 42501: %',msg;
 end;
 if not exists(select 1 from furgo_ai.financial_ledger where id=l) then raise exception 'Protected ledger disappeared'; end if;
end $$;
rollback;
