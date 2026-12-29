import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {handleAi} from '../../functions/_shared/furgo-ai-handler.ts';
import {responsesProvider} from '../../functions/_shared/furgo-ai-provider.ts';
const sql=q=>execFileSync('docker',['exec','-i','furgo-wp097r-count-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp097r'],{input:q,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
const quote=v=>v===null?'null':Array.isArray(v)?'ARRAY['+v.map(quote).join(',')+']':typeof v==='object'?"'"+JSON.stringify(v).replaceAll("'","''")+"'::jsonb":typeof v==='string'?"'"+v.replaceAll("'","''")+"'":String(v);
const initial=JSON.parse(sql('select row_to_json(a) from furgo_ai.acceptance_round a;'));
let user;const outcomes=[],requests=[];
globalThis.fetch=async(url,opt)=>{
 if(url==='http://local.test/auth/v1/user')return Response.json({id:user});
 assert.ok(url.startsWith('http://local.test/rest/v1/rpc/'),'external request forbidden');
 const name=url.split('/').pop(),args=JSON.parse(opt.body);assert.match(name,/^[a-z_]+$/);
 const server=opt.headers.apikey==='local-server';
 try{
 const query=`begin;select set_config('request.jwt.claim.sub',${quote(server?'':user)},true);select set_config('request.jwt.claims',${quote(JSON.stringify(server?{role:'service_role'}:{sub:user,role:'authenticated'}))},true);set local role ${server?'service_role':'authenticated'};${server?'':'select public.furgo_registration_pre_request();'}select coalesce(to_jsonb(public.${name}(${Object.entries(args).map(([k,v])=>k+'=>'+quote(v)).join(',')})),'null'::jsonb);commit;`;
 const raw=sql(query).split('\n').at(-1);return Response.json(JSON.parse(raw));
 }catch(e){return Response.json({error:'denied'},{status:403});}
};
const env=n=>({'FURGO_AI_EXECUTION_ENABLED':'true','SUPABASE_URL':'http://local.test','SUPABASE_ANON_KEY':'local-anon','SUPABASE_SERVICE_ROLE_KEY':'local-server','FURGO_PET_ASSISTANT_OPENAI_KEY':'synthetic','FURGO_NUTRITIONIST_OPENAI_KEY':'synthetic'}[n]);
let badCount=false,badUsage=false;
const fetcher=async(url,opt)=>{
 const body=JSON.parse(opt.body);requests.push({url,body});
 if(url.endsWith('/input_tokens'))return Response.json({object:'response.input_tokens',input_tokens:badCount?4001:137});
 assert.equal(url,'https://api.openai.com/v1/responses');
 const r={model:body.model,reasoning:body.reasoning,service_tier:'default',prompt_cache_options:{mode:'explicit',ttl:'30m'},usage:badUsage?null:{input_tokens:137,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens:20,total_tokens:157}};
 return new Response('data: '+JSON.stringify({type:'response.output_text.delta',delta:'General safe pet play guidance.'})+'\n\n'+'data: '+JSON.stringify({type:'response.completed',response:r})+'\n\n');
};
const factory=key=>responsesProvider(key,fetcher);
for(const service of ['pet_assistant','nutritionist'])for(const mode of ['instant','think']){
 const seed=sql(`select wp097r_qa.request('${service}','${mode}');`);user=sql(`select user_id from furgo_ai.requests where id='${seed}';`);const pet=sql(`select id from public.pet_profiles where user_id='${user}';`);
 const before=sql(`select balance from furgo_ai.energy_wallets where user_id='${user}' and service_id='${service}';`),client=crypto.randomUUID();
 const body={service,mode,clientRequestId:client,message:'Describe general pet play routines',petId:pet};
 const send=()=>handleAi(new Request('http://local.test',{method:'POST',headers:{authorization:'Bearer synthetic-user'},body:JSON.stringify(body)}),service,env,factory);
 let response=await send(),text=await response.text();assert.equal(response.status,200);assert.ok(text.includes('General safe pet play guidance.'),text);assert.ok(text.includes('completed'),text);
 const id=sql(`select id from furgo_ai.requests where client_request_id='${client}';`);
 assert.equal(sql(`select input_bound from furgo_ai.executions where request_id='${id}';`),'137');
 assert.equal(sql(`select count(*) from furgo_ai.execution_entries where request_id='${id}';`),'1');
 const check=JSON.parse(sql(`select json_build_object('matches',w.balance=${before}::numeric-e.charged,'usd',p.actual_usd,'myr',e.actual_myr,'energy',e.charged,'retainedExposure',p.reserved_usd) from furgo_ai.executions e join furgo_ai.energy_wallets w on w.user_id=e.user_id and w.service_id=e.service_id join furgo_ai.acceptance_permits p using(request_id) where e.request_id='${id}';`));assert.equal(check.matches,true);
 const count=requests.length;response=await send();await response.text();assert.equal(requests.length,count,'duplicate handler request must not count or generate twice');
 outcomes.push({service,mode,status:'PASS',countRequests:1,generationRequests:1,qualifiedInput:137,output:20,syntheticFinancial:check});
}
assert.equal(requests.filter(x=>x.url.endsWith('/input_tokens')).length,4);assert.equal(requests.length,8);
for(let i=0;i<requests.length;i+=2){for(const k of ['model','reasoning','instructions','input'])assert.deepEqual(requests[i].body[k],requests[i+1].body[k]);}
// An invalid count consumes one attempt but never reserves customer Energy.
badCount=true;let seed=sql("select wp097r_qa.request('nutritionist','instant');");user=sql(`select user_id from furgo_ai.requests where id='${seed}';`);let before=requests.length;const client=crypto.randomUUID();let response=await handleAi(new Request('http://local.test',{method:'POST',headers:{authorization:'Bearer synthetic-user'},body:JSON.stringify({service:'nutritionist',mode:'instant',clientRequestId:client,message:'Describe normal play routines'})}),'nutritionist',env,factory);assert.ok((await response.text()).includes('recovery_pending'));assert.equal(requests.length-before,1);assert.equal(sql(`select count(*) from furgo_ai.executions e join furgo_ai.requests r on r.id=e.request_id where r.client_request_id='${client}';`),'0');assert.equal(sql(`select balance from furgo_ai.energy_wallets where user_id='${user}' and service_id='nutritionist';`),'1000.00000000');outcomes.push({case:'invalid count',status:'PASS',countRequests:1,generationRequests:0,energyCharged:0});
badCount=false;badUsage=true;seed=sql("select wp097r_qa.request('nutritionist','think');");user=sql(`select user_id from furgo_ai.requests where id='${seed}';`);before=requests.length;const c2=crypto.randomUUID();response=await handleAi(new Request('http://local.test',{method:'POST',headers:{authorization:'Bearer synthetic-user'},body:JSON.stringify({service:'nutritionist',mode:'think',clientRequestId:c2,message:'Describe general play routines'})}),'nutritionist',env,factory);assert.ok((await response.text()).includes('recovery_pending'));assert.equal(requests.length-before,2);assert.equal(sql(`select e.state from furgo_ai.executions e join furgo_ai.requests r on r.id=e.request_id where r.client_request_id='${c2}';`),'unknown');assert.equal(sql(`select count(*) from furgo_ai.execution_entries e join furgo_ai.requests r on r.id=e.request_id where r.client_request_id='${c2}';`),'0');outcomes.push({case:'missing generation usage',status:'PASS',countRequests:1,generationRequests:1,retainedEnergyAndExposure:true});
const round=JSON.parse(sql('select row_to_json(a) from furgo_ai.acceptance_round a;'));assert.equal(round.requests-initial.requests,11);assert.equal(Number((round.authorized_usd-initial.authorized_usd).toFixed(8)),0.0256);
fs.writeFileSync(new URL('./application-results.json',import.meta.url),JSON.stringify({outcomes,mockedProviderRequests:11,realOpenaiRequests:0,initial,round},null,2));console.log('Handler/RPC mock integration PASS:four service/mode cases,duplicate replay,invalid count,missing usage;11 correctly recorded provider attempts');
