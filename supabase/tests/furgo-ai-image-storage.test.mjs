import {test} from 'node:test';
import assert from 'node:assert/strict';
import {signPrivateImage,deletePrivateImage} from '../functions/_shared/furgo-ai-image-storage.ts';
test('signing requires server authorized 300 second contract',async()=>{let calls=[];const auth={authorize:async(u,id,act)=>{calls.push([u,id,act]);return {id,path:'private/path',expires_in:300}}};const storage={sign:async(p,s)=>{calls.push([p,s]);return 'synthetic'}};assert.equal(await signPrivateImage('owner','id',auth,storage),'synthetic');assert.deepEqual(calls,[['owner','id','view'],['private/path',300]]);});
test('delete obtains claim before storage and ack',async()=>{const calls=[];const auth={authorize:async()=>({id:'i',path:'p'}),claim:async()=>{calls.push('claim');return {path:'p',token:'t',generation:1}},acknowledge:async()=>calls.push('ack')};const storage={remove:async()=>calls.push('remove')};await deletePrivateImage('u','i',auth,storage);assert.deepEqual(calls,['claim','remove','ack']);});
