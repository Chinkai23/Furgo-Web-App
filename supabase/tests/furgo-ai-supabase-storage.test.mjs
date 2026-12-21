import {test} from 'node:test';
import assert from 'node:assert/strict';
import {supabaseImageStorage} from '../functions/_shared/furgo-ai-supabase-storage.ts';
test('server adapter sends private paths and five-minute signed URL request',async()=>{const requests=[];const fetcher=async(url,options)=>{requests.push({url,options});return new Response(JSON.stringify({signedURL:'/object/sign/furgo-ai-images/u/a?token=synthetic'}),{status:200,headers:{'content-type':'application/json'}})};const storage=supabaseImageStorage('http://127.0.0.1:1234','synthetic',fetcher);const result=await storage.sign('u/a',300);assert.equal(result,'http://127.0.0.1:1234/storage/v1/object/sign/furgo-ai-images/u/a?token=synthetic');assert.deepEqual(JSON.parse(requests[0].options.body),{expiresIn:300});});
test('delete failures and existence errors fail closed',async()=>{const storage=supabaseImageStorage('http://localhost','synthetic',async()=>new Response('',{status:503}));await assert.rejects(storage.remove('u/a'),/storage_delete_uncertain/);await assert.rejects(storage.exists('u/a'),/storage_unavailable/);});

test('recognizes the Storage NoSuchKey response without masking other errors',async()=>{const missing=supabaseImageStorage('http://localhost','synthetic',async()=>new Response(JSON.stringify({statusCode:'404',code:'NoSuchKey'}),{status:400}));assert.equal(await missing.exists('u/a'),false);const bad=supabaseImageStorage('http://localhost','synthetic',async()=>new Response(JSON.stringify({statusCode:'400',code:'BadRequest'}),{status:400}));await assert.rejects(bad.exists('u/a'),/storage_unavailable/);});
test('absence checks reject authorization, network, and ambiguous responses',async()=>{
  const noKey=JSON.stringify({statusCode:'404',code:'NoSuchKey'});
  for(const [status,body] of [[400,''],[400,'not json'],[400,JSON.stringify({code:'NoSuchKey'})],[400,JSON.stringify({statusCode:'404'})],[400,JSON.stringify({statusCode:'404',code:'Other'})],[401,noKey],[403,noKey],[500,noKey]]){
    const storage=supabaseImageStorage('http://localhost','synthetic',async()=>new Response(body,{status}));
    await assert.rejects(storage.exists('u/a'),/storage_unavailable/,`HTTP ${status}: ${body}`);
  }
  const network=supabaseImageStorage('http://localhost','synthetic',async()=>{throw new TypeError('network failed')});
  await assert.rejects(network.exists('u/a'),/network failed/);
});
