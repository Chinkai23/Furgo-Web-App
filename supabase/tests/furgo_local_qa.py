#!/usr/bin/env python3
"""Named-resource Furgo local QA helper. Never targets hosted Supabase."""
import argparse, base64, hashlib, hmac, json, os, pathlib, subprocess, sys, time
ROOT=pathlib.Path(__file__).resolve().parents[2]
DB='furgo-wp01-db-b1430001'; AUTH='furgo-b143-auth'; NET='furgo-b143-internal'; STORAGE='furgo-b143-storage'

def run(args,check=True,input=None):
    p=subprocess.run(args,input=input,text=True,capture_output=True)
    if check and p.returncode: raise RuntimeError((p.stderr or p.stdout)[-1000:])
    return p

def exists(name):
    return bool(run(['docker','ps','-a','--filter',f'name=^/{name}$','--format','{{.Names}}'],False).stdout.strip())

def running(name):
    return run(['docker','inspect','--format','{{.State.Running}}',name],False).stdout.strip()=='true'

def readiness(retries=45):
    last=''
    for _ in range(retries):
        p=run(['docker','exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres','-c',
          "select current_database()='postgres' and inet_server_addr() is null;"],False)
        if p.returncode==0 and p.stdout.strip()=='t': return
        last=(p.stderr or p.stdout)[-500:]; time.sleep(2)
    raise RuntimeError('DB connection readiness timed out: '+last)

def topology():
    info=run(['docker','inspect','--format','{{.HostConfig.NetworkMode}} {{len .HostConfig.Binds}} {{json .HostConfig.PortBindings}}',DB]).stdout.strip()
    mode,binds,ports=info.split(' ',2)
    if mode!=NET or binds!='0': raise RuntimeError('Unexpected DB isolation topology: '+info)
    if run(['docker','network','inspect','--format','{{.Internal}}',NET]).stdout.strip()!='true':
        raise RuntimeError('QA network must be internal')
    for values in json.loads(ports).values():
        if any(v.get('HostIp')!='127.0.0.1' for v in values): raise RuntimeError('DB test ports must bind only to loopback')
    ai=run(['docker','inspect','--format','{{.HostConfig.NetworkMode}} {{len .HostConfig.Binds}} {{len .HostConfig.PortBindings}}',AUTH]).stdout.strip()
    if not ai.startswith('container:') or not ai.endswith(' 0 0'): raise RuntimeError('Unexpected Auth isolation topology: '+ai)

def start_or_reuse():
    if exists(DB):
        if not running(DB): run(['docker','start',DB])
        if exists(AUTH) and not running(AUTH): run(['docker','start',AUTH])
        readiness(); topology(); print('Reused existing internal DB/Auth baseline')
    else:
        run(['python3',str(ROOT/'supabase/tests/wp043b/setup.py')]); readiness(); topology()
        print('Created internal DB/Auth; repository migration baseline initialized')

def start_storage():
    readiness(); topology()
    if exists(STORAGE):
        mode=run(['docker','inspect','--format','{{.HostConfig.NetworkMode}} {{len .HostConfig.PortBindings}}',STORAGE]).stdout.strip()
        dbid=run(['docker','inspect','--format','{{.Id}}',DB]).stdout.strip()
        if mode not in ('container:'+dbid+' 0','container:'+DB+' 0'): raise RuntimeError('Storage container isolation mismatch')
        if not running(STORAGE): run(['docker','start',STORAGE])
    else:
        def container_env(name):
            entries=json.loads(run(['docker','inspect','--format','{{json .Config.Env}}',name]).stdout)
            return dict(e.split('=',1) for e in entries if '=' in e)
        password=container_env(DB)['POSTGRES_PASSWORD']; secret=container_env(AUTH)['GOTRUE_JWT_SECRET']
        def enc(v): return base64.urlsafe_b64encode(v).decode().rstrip('=')
        h=enc(b'{"alg":"HS256","typ":"JWT"}'); p=enc(json.dumps({'role':'service_role','exp':int(time.time())+31536000}).encode())
        token=h+'.'+p+'.'+enc(hmac.new(secret.encode(),(h+'.'+p).encode(),hashlib.sha256).digest())
        run(['docker','exec','-i',DB,'psql','-Xq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres','-c','alter table storage.buckets add column if not exists owner uuid;'])
        env=dict(os.environ,DATABASE_URL='postgres://supabase_admin:'+password+'@127.0.0.1:5432/postgres',AUTH_JWT_SECRET=secret,STORAGE_BACKEND='file',FILE_STORAGE_BACKEND_PATH='/tmp/furgo-storage-test',TENANT_ID='stub',REGION='local',GLOBAL_S3_BUCKET='stub',POSTGREST_URL='http://127.0.0.1:3000',ANON_KEY=token,SERVICE_KEY=token,SERVER_PORT='5000')
        keys=['DATABASE_URL','AUTH_JWT_SECRET','STORAGE_BACKEND','FILE_STORAGE_BACKEND_PATH','TENANT_ID','REGION','GLOBAL_S3_BUCKET','POSTGREST_URL','ANON_KEY','SERVICE_KEY','SERVER_PORT']
        args=['docker','run','-d','--pull=never','--network','container:'+DB,'--name',STORAGE]
        for key in keys: args+=['-e',key]
        p=subprocess.run(args+['public.ecr.aws/supabase/storage-api:v1.103.0'],capture_output=True,text=True,env=env)
        if p.returncode: raise RuntimeError('Storage startup failed: '+p.stderr[-500:])
    for _ in range(30):
        if not running(STORAGE): raise RuntimeError('Storage exited: '+run(['docker','logs','--tail','8',STORAGE],False).stderr[-1000:])
        p=run(['docker','exec',STORAGE,'node','-e',"fetch('http://127.0.0.1:5000/status').then(r=>console.log(r.status)).catch(()=>{})"],False)
        if p.stdout.strip()=='200': print('PASS local Storage HTTP 200'); return
        time.sleep(1)
    raise RuntimeError('Storage health timed out')

def storage_list_v2_compat():
    """Repair only the verified local bootstrap omission; do not alter migration history."""
    readiness(); topology()
    if not running(STORAGE): raise RuntimeError('Start the named local Storage service first')
    image_id=run(['docker','inspect','--format','{{.Image}}',STORAGE]).stdout.strip()
    expected='sha256:d41d83a851da27a16ad6e6910a96a4d448171e5db84070eb1edb721d3ae4921a'
    if image_id!=expected: raise RuntimeError('Storage image digest differs; revalidate official schema before repair')
    dbid=run(['docker','inspect','--format','{{.Id}}',DB]).stdout.strip()
    mode=run(['docker','inspect','--format','{{.HostConfig.NetworkMode}} {{len .HostConfig.PortBindings}}',STORAGE]).stdout.strip()
    if mode not in ('container:'+dbid+' 0','container:'+DB+' 0'): raise RuntimeError('Storage isolation mismatch')
    source=run(['docker','exec',STORAGE,'cat','/app/migrations/tenant/0002-storage-schema.sql']).stdout
    if '"last_accessed_at" timestamptz DEFAULT now(),' not in source: raise RuntimeError('Bundled official column definition differs')
    q="""do $$ begin
      if not exists(select from storage.migrations where id=2 and name='storage-schema') then raise exception 'Expected Storage migration 0002 is absent'; end if;
      if exists(select from information_schema.columns where table_schema='storage' and table_name='objects' and column_name='last_accessed_at' and (data_type<>'timestamp with time zone' or column_default is distinct from 'now()')) then raise exception 'Existing last_accessed_at definition differs'; end if;
      alter table storage.objects add column if not exists last_accessed_at timestamptz default now();
    end $$;"""
    run(['docker','exec','-i',DB,'psql','-Xq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=q)
    print('PASS verified local Storage 0002 last_accessed_at compatibility; migration history untouched')

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('op',choices=['status','start','stop','restart','reset','sql','tests','edge-wp051','storage-start','storage-stop','storage-list-v2-compat','image-binding-acceptance']); a=ap.parse_args()
    if a.op=='start': start_or_reuse()
    elif a.op=='storage-start': start_storage()
    elif a.op=='storage-list-v2-compat': storage_list_v2_compat()
    elif a.op=='storage-stop':
        if exists(STORAGE) and running(STORAGE): run(['docker','stop',STORAGE])
        print('Stopped local Storage; container data preserved')
    elif a.op=='status':
        states=[]
        for name in (DB,AUTH,STORAGE):
            state=run(['docker','inspect','--format','{{.State.Status}}',name],False).stdout.strip() if exists(name) else 'absent'
            states.append(name+' '+state)
        print('\n'.join(states))
        if exists(DB) and running(DB): readiness(); topology(); print('PASS exact DB readiness; internal network; loopback-only test ports')
    elif a.op=='stop':
        for name in ('furgo-b143-edge','furgo-b143-rest',STORAGE,AUTH,DB):
            if exists(name) and running(name): run(['docker','stop',name])
        print('Stopped only named Furgo QA services; database volume/container baseline is preserved')
    elif a.op=='restart':
        topology()
        for name in (DB,AUTH): run(['docker','restart',name])
        readiness(); topology(); print('PASS restarted DB/Auth with exact connection and isolation checks')
    elif a.op=='reset':
        # Destructive reset is scoped to the exact disposable Furgo QA resources only.
        for name in ('furgo-b143-edge','furgo-b143-rest',STORAGE,AUTH,DB):
            if exists(name): run(['docker','rm','-f',name],False)
        run(['docker','network','rm',NET],False)
        run(['python3',str(ROOT/'supabase/tests/wp043b/setup.py')]); readiness(); topology()
        print('PASS rebuilt disposable internal QA baseline from repository migrations')
    elif a.op=='sql':
        readiness(); topology(); path=ROOT/'supabase/tests/furgo_ai_wp05_local.sql'
        p=run(['docker','exec','-i',DB,'psql','-X','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],False,path.read_text())
        if p.returncode: raise RuntimeError(p.stderr[-1000:])
        print('PASS focused transactional WP05 SQL')
    elif a.op=='image-binding-acceptance':
        readiness(); topology()
        sql=(ROOT/'supabase/tests/furgo_ai_image_acceptance_local.sql').read_text()
        failed=[]
        for scenario in range(1,8):
            p=run(['docker','exec','-i',DB,'psql','-X','-q','-v','ON_ERROR_STOP=1','-v',f'scenario={scenario}','-U','supabase_admin','-d','postgres'],False,sql)
            if p.returncode:
                failed.append(scenario)
                print(f'FAIL scenario {scenario}: {(p.stderr or p.stdout).strip()[-1500:]}',flush=True)
            else:
                print(f'PASS scenario {scenario}',flush=True)
        if failed: raise RuntimeError('Image binding acceptance failed: '+', '.join(map(str,failed)))
    elif a.op=='edge-wp051':
        readiness(); topology()
        run(['python3',str(ROOT/'supabase/tests/furgo_ai_edge_acceptance.py'),DB,'wp051'])
        print('PASS focused WP05.1 Edge Runtime acceptance')
    elif a.op=='tests':
        readiness(); topology()
        run(['node',str(ROOT/'supabase/tests/wp043b/node_modules/typescript/bin/tsc'),'--noEmit','--strict','--allowImportingTsExtensions','--target','ES2022','--module','ESNext','--moduleResolution','bundler','--lib','ES2022,DOM',str(ROOT/'supabase/tests/wp043b/deno-globals.d.ts'),*[str(ROOT/'supabase/functions/_shared'/n) for n in ['furgo-ai-handler.ts','furgo-ai-safety.ts','furgo-ai-actions.ts','furgo-ai-nutrition.ts','furgo-ai-foundation.ts','furgo-ai-provider.ts','furgo-ai-engine.ts','furgo-ai-execution-store.ts']]])
        run(['node','--test',str(ROOT/'supabase/tests/furgo-ai-safety.test.mjs')]); print('PASS strict TypeScript and focused Node tests')
if __name__=='__main__':
    try: main()
    except Exception as e: print('QA failure:',e,file=sys.stderr); sys.exit(1)
