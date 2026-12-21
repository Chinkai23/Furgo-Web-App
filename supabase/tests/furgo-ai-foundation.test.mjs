import test from "node:test";
import assert from "node:assert/strict";
import { validateEnvelope, requestFingerprint, beginAiRequest } from "../functions/_shared/furgo-ai-foundation.ts";

const request = {
  service: "pet_assistant", mode: "instant",
  petId: "20000000-0000-4000-8000-000000000001",
  clientRequestId: "10000000-0000-4000-8000-000000000001", message: "Synthetic question",
};
test("validates service, identity, mode and Unicode length", () => {
  assert.equal(validateEnvelope(request).service, "pet_assistant");
  for (const change of [{service:"other"}, {mode:"deep"}, {clientRequestId:"bad"},
    {message:""}, {message:"🐾".repeat(1201)}, {parentId:"bad"}]) {
    assert.throws(() => validateEnvelope({...request, ...change}), /invalid_request/);
  }
  assert.doesNotThrow(() => validateEnvelope({...request, message:"🐾".repeat(1200)}));
});
test("fingerprint binds service, mode, parent and message", async () => {
  const h = await requestFingerprint(request);
  assert.match(h, /^[0-9a-f]{64}$/);
  for (const change of [{service:"nutritionist"}, {mode:"think"}, {message:"different"},
    {parentId:request.clientRequestId}]) {
    assert.notEqual(await requestFingerprint({...request, ...change}), h);
  }
});
test("verified identity and access gate precede privileged RPC", async () => {
  const calls = [];
  const user = {auth:{getUser:async()=>({data:{user:{id:request.clientRequestId}},error:null})},
    rpc:async(name)=>{calls.push(name);return {data:name==="furgo_ai_consent_status"?{valid:true}:true,error:null}}};
  const server = {rpc:async(name,args)=>{calls.push(name);assert.equal(args.p_user,request.clientRequestId);
    assert.match(args.p_fingerprint,/^[0-9a-f]{64}$/);assert.equal("message" in args,false);
    return {data:{id:request.clientRequestId,state:"created",created:true,conversation_id:request.clientRequestId,selected_pet_id:request.petId,config_version:1,pricing_version:null},error:null}}};
  const receipt = await beginAiRequest(request,user,server);
  assert.equal(receipt.created,true);
  assert.equal(receipt.selected_pet_id,request.petId);
  assert.deepEqual(calls,["furgo_ai_access","furgo_ai_consent_status","furgo_ai_begin_context_request"]);
  calls.length=0;
  await assert.rejects(beginAiRequest(request,{...user,rpc:async()=>({data:false,error:null})},server),/access_denied/);
  assert.deepEqual(calls,[]);
  await assert.rejects(beginAiRequest(request,{...user,auth:{getUser:async()=>({data:{user:null},error:null})}},server),/unauthorized/);
  assert.deepEqual(calls,[]);
});
