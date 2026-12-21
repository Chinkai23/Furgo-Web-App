#!/usr/bin/env python3
"""Run retained pet isolation SQL with explicit temporary terminal-proof fixtures."""
import pathlib,subprocess
root=pathlib.Path(__file__).resolve().parents[2]
p=root/'supabase/tests/furgo_wp06a4r_nutrition_pet_isolation.sql'
s=p.read_text().replace('public.furgo_ai_image_register(','pg_temp.contract_register(').replace('public.furgo_ai_image_upload_outcome(','pg_temp.contract_outcome(')
s=s.replace('begin;','begin;\n'+(root/'supabase/tests/furgo_wp06a8b1_contract_fixture.sql').read_text(),1)
r=subprocess.run(['docker','exec','-i','furgo-wp068b1-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=s,text=True)
raise SystemExit(r.returncode)
