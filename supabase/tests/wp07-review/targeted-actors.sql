-- Disposable visual fixture only; use on the dedicated mock preview database, never production or retained test environments.
-- New disposable customer, never granted/withdrawn consent. No retained data is changed.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change,phone_change_token,email_change_token_current,reauthentication_token)
select '93000000-0000-4000-8000-000000000030',instance_id,aud,role,'targeted-chrome@example.test',encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,now(),now(),'','','','','','','' from auth.users where email='life-b@example.test';
insert into furgo_registration.legacy_accounts(user_id) values('93000000-0000-4000-8000-000000000030');
insert into public.pet_profiles(id,user_id,name) values('94000000-0000-4000-8000-000000000030','93000000-0000-4000-8000-000000000030','Visual QA');
insert into public.furgo_coin_wallets(user_id,balance) values('93000000-0000-4000-8000-000000000030',7);
insert into furgo_ai.energy_wallets(user_id,service_id,balance) select '93000000-0000-4000-8000-000000000030',service_id,1000 from furgo_ai.services;
insert into furgo_ai.customer_mode_preferences(user_id,service_id,mode) select '93000000-0000-4000-8000-000000000030',service_id,'instant' from furgo_ai.services;


begin;select set_config('request.jwt.claim.sub','93000000-0000-4000-8000-000000000030',true);select public.furgo_ai_set_consent('pet_assistant','v1',true,true);select public.furgo_ai_set_consent('nutritionist','v1',true,true);commit;
-- Disposable visual fixture only; use on the dedicated mock preview database, never production or retained test environments.
-- New disposable customer, never granted/withdrawn consent. No retained data is changed.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change,phone_change_token,email_change_token_current,reauthentication_token)
select '93000000-0000-4000-8000-000000000031',instance_id,aud,role,'targeted-webkit@example.test',encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,now(),now(),'','','','','','','' from auth.users where email='life-b@example.test';
insert into furgo_registration.legacy_accounts(user_id) values('93000000-0000-4000-8000-000000000031');
insert into public.pet_profiles(id,user_id,name) values('94000000-0000-4000-8000-000000000031','93000000-0000-4000-8000-000000000031','Visual QA');
insert into public.furgo_coin_wallets(user_id,balance) values('93000000-0000-4000-8000-000000000031',7);
insert into furgo_ai.energy_wallets(user_id,service_id,balance) select '93000000-0000-4000-8000-000000000031',service_id,1000 from furgo_ai.services;
insert into furgo_ai.customer_mode_preferences(user_id,service_id,mode) select '93000000-0000-4000-8000-000000000031',service_id,'instant' from furgo_ai.services;


begin;select set_config('request.jwt.claim.sub','93000000-0000-4000-8000-000000000031',true);select public.furgo_ai_set_consent('pet_assistant','v1',true,true);select public.furgo_ai_set_consent('nutritionist','v1',true,true);commit;
-- Disposable visual fixture only; use on the dedicated mock preview database, never production or retained test environments.
-- New disposable customer, never granted/withdrawn consent. No retained data is changed.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change,phone_change_token,email_change_token_current,reauthentication_token)
select '93000000-0000-4000-8000-000000000032',instance_id,aud,role,'targeted-zero@example.test',encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,now(),now(),'','','','','','','' from auth.users where email='life-b@example.test';
insert into furgo_registration.legacy_accounts(user_id) values('93000000-0000-4000-8000-000000000032');
insert into public.pet_profiles(id,user_id,name) values('94000000-0000-4000-8000-000000000032','93000000-0000-4000-8000-000000000032','Visual QA');
insert into public.furgo_coin_wallets(user_id,balance) values('93000000-0000-4000-8000-000000000032',7);
insert into furgo_ai.energy_wallets(user_id,service_id,balance) select '93000000-0000-4000-8000-000000000032',service_id,0 from furgo_ai.services;
insert into furgo_ai.customer_mode_preferences(user_id,service_id,mode) select '93000000-0000-4000-8000-000000000032',service_id,'instant' from furgo_ai.services;

