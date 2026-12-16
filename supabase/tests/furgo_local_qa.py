#!/usr/bin/env python3
"""Named-resource Furgo local QA helper. Never targets hosted Supabase."""
import argparse, json, pathlib, subprocess, sys, time
ROOT=pathlib.Path(__file__).resolve().parents[2]
DB='furgo-wp01-db-b1430001'; AUTH='furgo-b143-auth'; NET='furgo-b143-internal'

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

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('op',choices=['status','start','stop','restart','reset','sql','tests','edge-wp051']); a=ap.parse_args()
    if a.op=='start': start_or_reuse()
    elif a.op=='status':
        states=[]
        for name in (DB,AUTH):
            state=run(['docker','inspect','--format','{{.State.Status}}',name],False).stdout.strip() if exists(name) else 'absent'
            states.append(name+' '+state)
        print('\n'.join(states))
        if exists(DB) and running(DB): readiness(); topology(); print('PASS exact DB readiness; internal network; loopback-only test ports')
    elif a.op=='stop':
        for name in ('furgo-b143-edge','furgo-b143-rest',AUTH,DB):
            if exists(name) and running(name): run(['docker','stop',name])
        print('Stopped only named Furgo QA services; database volume/container baseline is preserved')
    elif a.op=='restart':
        topology()
        for name in (DB,AUTH): run(['docker','restart',name])
        readiness(); topology(); print('PASS restarted DB/Auth with exact connection and isolation checks')
    elif a.op=='reset':
        # Destructive reset is scoped to the exact disposable Furgo QA resources only.
        for name in ('furgo-b143-edge','furgo-b143-rest',AUTH,DB):
            if exists(name): run(['docker','rm','-f',name],False)
        run(['docker','network','rm',NET],False)
        run(['python3',str(ROOT/'supabase/tests/wp043b/setup.py')]); readiness(); topology()
        print('PASS rebuilt disposable internal QA baseline from repository migrations')
    elif a.op=='sql':
        readiness(); topology(); path=ROOT/'supabase/tests/furgo_ai_wp05_local.sql'
        p=run(['docker','exec','-i',DB,'psql','-X','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],False,path.read_text())
        if p.returncode: raise RuntimeError(p.stderr[-1000:])
        print('PASS focused transactional WP05 SQL')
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
