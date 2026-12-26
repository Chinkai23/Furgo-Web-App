import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {handleAi} from '../../functions/_shared/furgo-ai-handler.ts';
import {mockProvider} from '../../functions/_shared/furgo-ai-provider.ts';
const db='wp092_app';
const sql=q=>execFileSync('docker',['exec','-i','furgo-wp092-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d',db],{input:q,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
const quote=v=>v===null?'null':Array.isArray(v)?'ARRAY['+v.map(quote).join(',')+']':typeof v==='object'?"'"+JSON.stringify(v).replaceAll("'","''")+"'::jsonb":typeof v==='string'?"'"+v.replaceAll("'","''")+"'":String(v);
let user, calls=[];const provider=mockProvider();
globalThis.fetch=async(url,opt)=>{
 if(url.endsWith('/auth/v1/user'))return Response.json({id:user});
 assert.ok(url.startsWith('http://local.test/rest/v1/rpc/'),'external transport forbidden');
 const name=url.split('/').pop();calls.push(name);const args=JSON.parse(opt.body);
 try{const result=sql(`select set_config('request.jwt.claim.sub','${user}',false);select coalesce(to_jsonb(public.${name}(${Object.entries(args).map(([k,v])=>k+'=>'+quote(v)).join(',')})),'null'::jsonb);`).split('\n').at(-1);return Response.json(JSON.parse(result));}catch{return Response.json({error:'denied'},{status:403});}
};
const env=n=>n==='FURGO_AI_EXECUTION_ENABLED'?'true':n==='SUPABASE_URL'?'http://local.test':'local-test';
const outcomes=[];
for(const service of ['pet_assistant','nutritionist']){
 const q=sql(`select wp092_qa.request('${service}');`);user=sql(`select user_id from furgo_ai.requests where id='${q}';`);const pet=sql(`select id from public.pet_profiles where user_id='${user}';`);
 const send=async extra=>{const body={service,mode:'instant',clientRequestId:crypto.randomUUID(),message:'Explain general wellness considerations',...(service==='pet_assistant'?{petId:pet}:{}),...extra};const r=await handleAi(new Request('http://local.test',{method:'POST',headers:{authorization:'Bearer local'},body:JSON.stringify(body)}),service,env,()=>provider);return {status:r.status,text:await r.text()};};
 let r=await send();assert.equal(r.status,200);assert.ok(r.text.includes('Synthetic reply'),r.text);outcomes.push(service+' normal mock generation');
 sql(`insert into public.pet_profiles(user_id,name)values('${user}','second');`);r=await send();assert.ok(r.text.includes('Synthetic reply'),r.text);outcomes.push(service+' multiple pets');
 sql(`delete from public.pet_profiles where user_id='${user}' and id<>'${pet}';`);r=await send();assert.ok(r.text.includes('Synthetic reply'),r.text);outcomes.push(service+' deleting one preserves operation');
 const before=sql(`select sum(balance) from furgo_ai.energy_wallets where user_id='${user}';`);sql(`delete from public.pet_profiles where user_id='${user}';`);
 calls=[];const pc=provider.calls;r=await send();assert.equal(r.status,403);assert.ok(r.text.includes('pet_profile_required'));assert.equal(provider.calls,pc);assert.ok(!calls.includes('furgo_ai_acceptance_reserve'));assert.equal(sql(`select sum(balance) from furgo_ai.energy_wallets where user_id='${user}';`),before);outcomes.push(service+' stale/direct no-pet denial with no charge');
 r=await send({action:'emergency_check'});assert.equal(r.status,200);outcomes.push(service+' emergency available');
 sql(`insert into public.pet_profiles(id,user_id,name)values('${pet}','${user}','replacement');`);
 r=await send();assert.equal(r.status,200);assert.ok(r.text.includes('Synthetic reply'),r.text);outcomes.push(service+' addition restores generation');
}
assert.equal(provider.calls,8);
const uncertain=sql("select wp092_qa.request('nutritionist');");user=sql(`select user_id from furgo_ai.requests where id='${uncertain}';`);
const missingUsage=()=>({async *execute(){yield {type:'terminal',status:'completed',usage:null};}});
const ur=await handleAi(new Request('http://local.test',{method:'POST',headers:{authorization:'Bearer local'},body:JSON.stringify({service:'nutritionist',mode:'instant',clientRequestId:crypto.randomUUID(),message:'Explain general wellbeing'})}),'nutritionist',env,missingUsage);
assert.ok((await ur.text()).includes('recovery_pending'));
assert.equal(sql(`select state from furgo_ai.executions where user_id='${user}';`),'unknown');
assert.equal(sql(`select count(*) from furgo_ai.execution_entries where user_id='${user}';`),'0');outcomes.push('missing terminal usage retains Energy and acceptance exposure');
const img=await import('../../functions/_shared/furgo-ai-image-tokens.ts');assert.equal(img.imageCapability('gpt-6-luna').eligible,false);assert.equal(img.imageCapability('gpt-6.1-terra').eligible,false);
fs.writeFileSync(new URL('./application-results.json',import.meta.url),JSON.stringify({outcomes,providerCalls:provider.calls,realCalls:0,imageEligibility:false},null,2));console.log('Application mock acceptance PASS');
