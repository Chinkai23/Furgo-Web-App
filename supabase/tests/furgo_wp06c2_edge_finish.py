"""Only previously outstanding probes; retain all earlier user-worker observations."""
import importlib.util,pathlib,json,subprocess
R=pathlib.Path(__file__).resolve().parents[2]
# Load helpers without executing the completed matrix.
s=(R/'supabase/tests/furgo_wp06c2_edge.py').read_text().split("report={'runtime':",1)[0];scope={'__file__':str(R/'supabase/tests/furgo_wp06c2_edge.py')};exec(compile(s,'completed-C2-probe-helpers','exec'),scope);probe=scope['probe'];metrics=scope['metrics']
out={};probe({'path':'/cleanup'})
for name,req in [('tripleFreshWorker',{'path':'/process?kind=triple','tag':'cold0'}),('linearMemoryCold12MP',{'path':'/process','fixture':'png_12MP.png','tag':'cold0'}),('linearMemoryWarmSmall',{'path':'/process','fixture':'small.png','tag':'cold0'})]:
 out[name]={**probe(req),'metricsAfter':metrics()};(R/'supabase/WP06C2_EDGE_FINISH.json').write_text(json.dumps(out,indent=2)+'\n');print(name,out[name].get('status'),flush=True)
probe({'path':'/cleanup'});out['memoryFence64Large']={**probe({'path':'/process','fixture':'png_12MP.png','tag':'fence'}),'metricsAfter':metrics()};(R/'supabase/WP06C2_EDGE_FINISH.json').write_text(json.dumps(out,indent=2)+'\n');print('memory fence',out['memoryFence64Large'].get('status'),flush=True);probe({'path':'/cleanup'})
