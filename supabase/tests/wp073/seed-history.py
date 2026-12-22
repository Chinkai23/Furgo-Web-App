from pathlib import Path
import subprocess,json
R=Path(__file__).resolve().parents[3]
q="""begin;
do $$declare r jsonb; i integer; u uuid:='93000000-0000-4000-8000-000000000001';p uuid:='94000000-0000-4000-8000-000000000002';begin
 for i in 1..18 loop
  r:=public.furgo_ai_begin_context_request(u,'pet_assistant',p,gen_random_uuid(),'instant',repeat('a',64));
  perform public.furgo_ai_write_message(u,(r->>'id')::uuid,'user','Saved question '||i,p);
  perform public.furgo_ai_local_response(u,(r->>'id')::uuid,'Saved answer '||i||E'\n你好 · Selamat pagi',jsonb_build_object('safety',jsonb_build_object('readOnly',true)));
 end loop;
end$$;
commit;"""
p=subprocess.run(['docker','exec','-i','furgo-wp073-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=q,text=True,capture_output=True)
if p.returncode:raise RuntimeError(p.stderr[-1000:])
print('Seeded 36 owner-authorized zero-charge local history messages for paging acceptance')
