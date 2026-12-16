-- Synthetic identities in the disposable database only.
begin;
update auth.users set encrypted_password=(select encrypted_password from auth.users where id='93000000-0000-4000-8000-000000000001'),
 email_confirmed_at=now(),created_at=coalesce(created_at,now()),updated_at=now(),aud='authenticated',role='authenticated',instance_id='00000000-0000-0000-0000-000000000000'
 where id='93000000-0000-4000-8000-000000000002';
insert into auth.users(id,email,email_confirmed_at,created_at,updated_at)
 values('93000000-0000-4000-8000-000000000004','life-driver@example.test',now(),now(),now());
update auth.users set encrypted_password=(select encrypted_password from auth.users where id='93000000-0000-4000-8000-000000000001'),
 aud='authenticated',role='authenticated',instance_id='00000000-0000-0000-0000-000000000000'
 where id='93000000-0000-4000-8000-000000000004';
insert into furgo_registration.legacy_accounts(user_id) values('93000000-0000-4000-8000-000000000004') on conflict do nothing;
insert into public.user_roles(user_id,role) values('93000000-0000-4000-8000-000000000004','driver') on conflict do nothing;
insert into public.marketplace_supplier_access(supplier_user_id,supplier_name)
 values('93000000-0000-4000-8000-000000000003','Synthetic Store') on conflict do nothing;
update auth.users set created_at=coalesce(created_at,now()),updated_at=now() where id in
 ('93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000003');
do $$ declare c record; begin
 for c in select column_name from information_schema.columns where table_schema='auth' and table_name='users'
 and data_type in ('text','character varying') and (column_name like '%token%' or column_name in ('email_change','phone_change'))
 loop execute format('update auth.users set %I=coalesce(%I, '''') where id in (''93000000-0000-4000-8000-000000000001'',''93000000-0000-4000-8000-000000000002'',''93000000-0000-4000-8000-000000000003'',''93000000-0000-4000-8000-000000000004'')',c.column_name,c.column_name); end loop;
end $$;
commit;
