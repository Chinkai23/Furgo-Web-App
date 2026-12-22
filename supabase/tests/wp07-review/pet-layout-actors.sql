-- Disposable visual fixture only; use on the dedicated mock preview database, never production or retained test environments.
-- New disposable customer, never granted/withdrawn consent. No retained data is changed.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change,phone_change_token,email_change_token_current,reauthentication_token)
select '93000000-0000-4000-8000-000000000040',instance_id,aud,role,'pet-layout-chrome@example.test',encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,now(),now(),'','','','','','','' from auth.users where email='life-b@example.test';
insert into furgo_registration.legacy_accounts(user_id) values('93000000-0000-4000-8000-000000000040');
insert into public.pet_profiles(id,user_id,name) values('94000000-0000-4000-8000-000000000040','93000000-0000-4000-8000-000000000040','Luna');
insert into public.furgo_coin_wallets(user_id,balance) values('93000000-0000-4000-8000-000000000040',7);
insert into furgo_ai.energy_wallets(user_id,service_id,balance) select '93000000-0000-4000-8000-000000000040',service_id,1000 from furgo_ai.services;
insert into furgo_ai.customer_mode_preferences(user_id,service_id,mode) select '93000000-0000-4000-8000-000000000040',service_id,'instant' from furgo_ai.services;


insert into public.pet_profiles(id,user_id,name) values('94000000-0000-4000-8000-000000000041','93000000-0000-4000-8000-000000000040','Synthetic'),('94000000-0000-4000-8000-000000000042','93000000-0000-4000-8000-000000000040','Willow the Patient Senior Cat');
begin;select set_config('request.jwt.claim.sub','93000000-0000-4000-8000-000000000040',true);select public.furgo_ai_set_consent('pet_assistant','v1',true,true);select public.furgo_ai_set_consent('nutritionist','v1',true,true);commit;
-- Disposable visual fixture only; use on the dedicated mock preview database, never production or retained test environments.
-- New disposable customer, never granted/withdrawn consent. No retained data is changed.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change,phone_change_token,email_change_token_current,reauthentication_token)
select '93000000-0000-4000-8000-000000000041',instance_id,aud,role,'pet-layout-webkit@example.test',encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,now(),now(),'','','','','','','' from auth.users where email='life-b@example.test';
insert into furgo_registration.legacy_accounts(user_id) values('93000000-0000-4000-8000-000000000041');
insert into public.pet_profiles(id,user_id,name) values('94000000-0000-4000-8000-000000000050','93000000-0000-4000-8000-000000000041','Luna');
insert into public.furgo_coin_wallets(user_id,balance) values('93000000-0000-4000-8000-000000000041',7);
insert into furgo_ai.energy_wallets(user_id,service_id,balance) select '93000000-0000-4000-8000-000000000041',service_id,1000 from furgo_ai.services;
insert into furgo_ai.customer_mode_preferences(user_id,service_id,mode) select '93000000-0000-4000-8000-000000000041',service_id,'instant' from furgo_ai.services;


insert into public.pet_profiles(id,user_id,name) values('94000000-0000-4000-8000-000000000051','93000000-0000-4000-8000-000000000041','Synthetic'),('94000000-0000-4000-8000-000000000052','93000000-0000-4000-8000-000000000041','Willow the Patient Senior Cat');
begin;select set_config('request.jwt.claim.sub','93000000-0000-4000-8000-000000000041',true);select public.furgo_ai_set_consent('pet_assistant','v1',true,true);select public.furgo_ai_set_consent('nutritionist','v1',true,true);commit;
