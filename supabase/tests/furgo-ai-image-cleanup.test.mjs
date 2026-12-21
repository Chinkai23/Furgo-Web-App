import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanupImage} from '../functions/_shared/furgo-ai-image-cleanup.ts';
test('claim precedes deletion and acknowledgment',async()=>{const calls=[];await cleanupImage('id','path',async()=>{calls.push('claim');return {path:'path',token:'t',generation:1}},async()=>calls.push('delete'),async()=>calls.push('ack'));assert.deepEqual(calls,['claim','delete','ack']);});
test('uncertain deletion failure never acknowledges',async()=>{let ack=false;await assert.rejects(cleanupImage('id','path',async()=>({path:'path',token:'t',generation:1}),async()=>{throw Error('unknown')},async()=>{ack=true}));assert.equal(ack,false);});
