"""init|stop for a fixed disposable offline diagnostic. Never replaces existing resources."""
import pathlib,subprocess,shutil,sys
R=pathlib.Path(__file__).resolve().parents[2];D=pathlib.Path('/tmp/furgo-wp06c2/runtime');IMAGE='public.ecr.aws/supabase/edge-runtime:v1.80.0'
def call(args):return subprocess.check_output(args,text=True,timeout=30).strip()
op=sys.argv[1] if len(sys.argv)==2 else ''
if op=='init':
 for name in ['furgo-wp06c2-edge','furgo-wp06c2-probe']:assert not call(['docker','ps','-a','--filter','name=^/'+name+'$','--format','{{.Names}}']),'Will not replace existing C2 audit environment'
 assert call(['docker','image','inspect','--format','{{.Id}}',IMAGE])=='sha256:67d7012508f07b252223480ab6b32586a320b29fa92cf8f814b0a85e247f504e'
 (D/'worker').mkdir(parents=True,exist_ok=True);(D/'plain').mkdir(exist_ok=True)
 for p in (R/'supabase/functions/_shared').glob('furgo-ai-*.ts'):shutil.copy2(p,D/p.name)
 for src,dst in [('furgo_wp06c2_main.mjs','index.ts'),('furgo_wp06c2_worker.mjs','worker/index.ts'),('furgo_wp06c2_observe.mjs','furgo_wp06c2_observe.mjs'),('furgo_wp06c2_plain_worker.mjs','plain/index.ts')]:shutil.copy2(R/'supabase/tests'/src,D/dst)
 cache=R/'supabase/tests/wp043b/image-deps/magick-wasm-0.0.47/dist';shutil.copy2(cache/'index.js',D/'magick.js');shutil.copy2(cache/'x86/magick.wasm',D/'magick.wasm')
 call(['docker','run','-d','--pull=never','--network','none','--memory','768m','--memory-swap','768m','--cpus','2','--name','furgo-wp06c2-edge','-e','EDGE_RUNTIME_ALLOC_CHECK_INT=100','-v',str(D)+':/main:ro','-v','/tmp/furgo-wp06c2:/qa:ro',IMAGE,'start','--main-service','/main','--ip','0.0.0.0','--port','9100'])
 call(['docker','run','-d','--pull=never','--network','container:furgo-wp06c2-edge','--memory','256m','--memory-swap','256m','--cpus','1','--name','furgo-wp06c2-probe','-v','/tmp/furgo-wp06c2:/qa:ro','--entrypoint','node','public.ecr.aws/supabase/storage-api:v1.103.0','-e','setInterval(()=>{},10000)']);print('Started isolated C2 diagnostic')
elif op=='stop':call(['docker','stop','furgo-wp06c2-probe','furgo-wp06c2-edge']);print('Stopped with audit data retained')
else:raise SystemExit('init|stop')
