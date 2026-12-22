import pathlib,subprocess,json,secrets,os
r=pathlib.Path(__file__).resolve().parents[3];d=pathlib.Path('/tmp/furgo-wp071r')
def sql(q):
 p=subprocess.run(['docker','exec','-i','furgo-wp071r-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=q,text=True,capture_output=True)
 if p.returncode:raise RuntimeError(p.stderr[-1500:])
 return p.stdout
src=(r/'supabase/tests/furgo_ai_lifecycle_local.sql').read_text();s=src[src.index('begin;'):src.index("select set_config('life.receipt'")]
s=s.replace("select public.furgo_ai_set_consent('pet_assistant','v1',true,true);",'')
s=s.replace("select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());", "select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());\nselect public.furgo_ai_publish_consent('nutritionist','v1','QA ONLY: Messages and selected pet information may be sent to the AI provider. AI can make mistakes. Consent can be withdrawn in AI Settings.',null);\nselect public.furgo_ai_configure('nutritionist',1,'all',pg_temp.modes());")
s=s.replace("'v1','Synthetic',null", "'v1','QA ONLY: Messages and selected pet information may be sent to the AI provider. AI can make mistakes. Consent can be withdrawn in AI Settings.',null")
s=s.replace("select public.furgo_ai_activate_pricing('pet_assistant',2,1);", "select public.furgo_ai_activate_pricing('pet_assistant',2,1);\nselect public.furgo_ai_activate_pricing('nutritionist',2,1);")
pw=secrets.token_urlsafe(20)
s += """
insert into public.furgo_coin_wallets(user_id,balance) values
 ('93000000-0000-4000-8000-000000000001',10),('93000000-0000-4000-8000-000000000003',7) on conflict(user_id) do update set balance=excluded.balance;
insert into furgo_ai.energy_wallets(user_id,service_id,balance) values
 ('93000000-0000-4000-8000-000000000001','pet_assistant',12.99999999),('93000000-0000-4000-8000-000000000001','nutritionist',40.12345678)
on conflict(user_id,service_id) do update set balance=excluded.balance;
"""
s+="update auth.users set encrypted_password=extensions.crypt('"+pw+"',extensions.gen_salt('bf')),aud='authenticated',role='authenticated',instance_id='00000000-0000-0000-0000-000000000000',created_at=now(),updated_at=now() where email like 'life-%@example.test';\ncommit;"
sql(s)
(d/'password').write_text(pw);os.chmod(d/'password',0o600)
sql("update auth.users set confirmation_token=coalesce(confirmation_token,''),recovery_token=coalesce(recovery_token,''),email_change_token_new=coalesce(email_change_token_new,''),email_change=coalesce(email_change,''),phone_change_token=coalesce(phone_change_token,''),email_change_token_current=coalesce(email_change_token_current,''),reauthentication_token=coalesce(reauthentication_token,'') where email like 'life-%@example.test';")
print('Synthetic local fixtures seeded; no provider transport',flush=True)
