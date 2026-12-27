-- Isolated QA only: complete persisted enrollment state with verified synthetic Auth identities.
create schema if not exists wp094r_qa;
create or replace function wp094r_qa.enroll(u uuid) returns void language plpgsql as $$
declare phone text:='+6011'||lpad(((('x'||substr(md5(u::text),1,7))::bit(28)::bigint)%100000000)::text,8,'0');
begin
 update furgo_registration.settings set enabled=true,policy_published=true,captcha_site_key='synthetic',whatsapp_monthly_budget_minor=1,whatsapp_max_cost_minor=1;
 insert into auth.users(id,email,email_confirmed_at,phone,phone_confirmed_at,encrypted_password)values(u,u||'@example.test',now(),phone,now(),'synthetic-nonlogin-marker');
 insert into furgo_registration.password_setup values(u,u||'@example.test',now());
 insert into furgo_registration.policy_acceptances select u,terms_version,privacy_policy_version,now(),now() from furgo_registration.settings where singleton;
 insert into furgo_registration.customers(user_id,email_at_acceptance,policy_version,terms_url,privacy_url,accepted_at,pending_phone,verified_phone,completed_at,age_18_confirmed_at)
 select u,u||'@example.test',policy_version,terms_url,privacy_url,now(),phone,phone,now(),now() from furgo_registration.settings where singleton;
 if not furgo_registration.access_allowed(u) then raise exception 'Fixture enrollment incomplete';end if;
end $$;
