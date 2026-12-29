import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {handleAi} from '../../functions/_shared/furgo-ai-handler.ts';
import {responsesProvider} from '../../functions/_shared/furgo-ai-provider.ts';
const sql=q=>execFileSync('docker',['exec','-i','furgo-wp097r2-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp097r2_cont'],{input:q,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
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
 r.tool_usage={image_gen:{input_tokens:0,input_tokens_details:{image_tokens:0,text_tokens:0},output_tokens:0,total_tokens:0,cached_tokens:0,cached_tokens_details:{cached_image_tokens:0,cached_text_tokens:0},output_tokens_details:{image_tokens:0,text_tokens:0}},web_search:{num_requests:0}};
 return new Response('data: '+JSON.stringify({type:'response.output_text.delta',delta:'General safe pet play guidance.'})+'\n\n'+'data: '+JSON.stringify({type:'response.completed',response:r})+'\n\n');
};
const factory=(key,_fetcher,context)=>responsesProvider(key,fetcher,context);
for(const service of ['pet_assistant','nutritionist'])for(const mode of ['instant','think']){
 user='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';const pet='7c496927-3618-499d-8bc3-36523a23766d';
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
const round=JSON.parse(sql('select row_to_json(a) from furgo_ai.acceptance_round a;'));assert.equal(round.requests-initial.requests,8);assert.equal(Number((round.authorized_usd-initial.authorized_usd).toFixed(8)),0.0176);
fs.writeFileSync(new URL('./continuation-application-results.json',import.meta.url),JSON.stringify({outcomes,mockedProviderRequests:8,realOpenaiRequests:0,initial,round},null,2));console.log('Handler/RPC mock integration PASS:four service/mode cases,duplicate replay,continued fixed-account scope;8 correctly recorded mocked provider attempts');
