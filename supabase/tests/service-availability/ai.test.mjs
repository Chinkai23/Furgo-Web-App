import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleAi } from '../../functions/_shared/furgo-ai-handler.ts';
async function resolveAction(id, availability) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    if (url.endsWith('/auth/v1/user')) return Response.json({ id:'00000000-0000-4000-8000-000000000001' });
    const rpc=url.split('/').at(-1); calls.push(rpc);
    if (rpc==='furgo_ai_customer_status') return Response.json({ allowed:true });
    if (rpc==='get_legacy_service_availability') {
      if (availability === null) return Response.json({error:'missing'},{status:503});
      return Response.json(availability);
    }
    throw Error('Unexpected RPC '+rpc);
  };
  try {
    const response = await handleAi(new Request('https://fixture.invalid/chat', { method:'POST',
      headers: { authorization:'Bearer local-only', 'content-type':'application/json' },
      body:JSON.stringify({ action:'resolve_action', actionId:id }) }), 'pet_assistant',
      name => name==='SUPABASE_URL'?'https://fixture.invalid':name==='FURGO_AI_EXECUTION_ENABLED'?'true':'synthetic');
    return { status:response.status, body:await response.json(), calls };
  } finally { globalThis.fetch=original; }
}
for (const kind of ['grooming','hotel','daycare']) {
  test(`AI ${kind} action OFF/failure blocked and ON permitted`, { concurrency:false }, async()=>{
    for (const availability of [{[kind]:false},null,{[kind]:'true'}]) assert.equal((await resolveAction(kind,availability)).status,400);
    const on=await resolveAction(kind,{[kind]:true}); assert.equal(on.status,200); assert.equal(on.body.href,'#'+kind);
  });
}
test('general help/Local Finder actions remain available without legacy configuration', {concurrency:false},async()=>{
  for(const id of ['help','support','local_finder_cafe','local_finder_park']) {
    const response=await resolveAction(id,null);assert.equal(response.status,200);assert.ok(!response.calls.includes('get_legacy_service_availability'));
  }
});
