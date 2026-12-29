\set ON_ERROR_STOP on
begin;
do $$begin if current_database()<>'wp097scope' then raise exception 'ISOLATED DATABASE ONLY';end if;end$$;
update furgo_ai.cutover_state set active=false,activated_at=null;
-- Synthetic local-only replica of the accepted grandfathered registration contract.
insert into auth.users(id,email,email_confirmed_at)values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','wp097synthetic@example.test',now());
insert into furgo_registration.legacy_accounts values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8');
insert into public.user_roles(user_id,role)values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','customer')on conflict do nothing;
insert into public.pet_profiles(id,user_id,name)values('7c496927-3618-499d-8bc3-36523a23766d','e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','Synthetic WP097');
insert into public.furgo_coin_wallets(user_id,balance)values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8',1);
insert into public.pet_assistant_energy_accounts(user_id,energy_balance)values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8',100);
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select public.furgo_ai_set_rollout(service_id,active_version,'disabled')from furgo_ai.services;
-- Isolated fixture reset only; NEVER owner-hosted setup SQL.
update furgo_ai.acceptance_round set enabled=false,requests=0,authorized_usd=0;
delete from furgo_ai.acceptance_permits;delete from furgo_ai.acceptance_certificates;
select public.furgo_ai_record_fx(4.159219,'2026-12-28 00:02:31+00',null);
commit;
