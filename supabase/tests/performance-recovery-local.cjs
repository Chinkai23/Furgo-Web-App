const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function harness() {
  let now = 100000, id = 0;
  const tasks = new Map(), events = [], reads = [], errors = [];
  function target() {
    const handlers = new Map();
    return { handlers, addEventListener(n,f) { if (!handlers.has(n)) handlers.set(n,new Set()); handlers.get(n).add(f); }, removeEventListener(n,f) { handlers.get(n)?.delete(f); }, dispatchEvent(e) { events.push(e); for(const f of handlers.get(e.type)||[])f(e); } };
  }
  const window = target(), document = { ...target(), hidden:false }, connection = target();
  const navigator = { onLine:true, connection };
  const setTimeout = (fn,ms) => { const key=++id;tasks.set(key,{fn,at:now+ms});return key; };
  const clearTimeout = key => tasks.delete(key);
  const setInterval = (fn,ms) => {const key=++id;tasks.set(key,{fn,at:now+ms,interval:ms});return key;};
  const context = { window, document, navigator, Date:{now:()=>now}, CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail;}},setTimeout,clearTimeout,setInterval,clearInterval:clearTimeout,console };
  const source = fs.readFileSync(path.join(__dirname,'../../js/sync-recovery.js'),'utf8').replace(/^export /gm,'');
  vm.runInNewContext(source+'\nthis.api={createRecoveryQueue,manageRecoveryChannel};',context);
  const flush = async()=>{for(let i=0;i<10;i++)await Promise.resolve();};
  const advance = async ms => {const end=now+ms;for(;;){const next=[...tasks].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=Math.max(now,next[1].at);tasks.delete(next[0]);if(next[1].interval)tasks.set(next[0],{...next[1],at:now+next[1].interval});next[1].fn();await flush();}now=end;await flush();};
  let current=true, result=()=>{};
  const queue=context.api.createRecoveryQueue({isCurrent:()=>current,refresh:async groups=>{reads.push([...groups]);return result();},onError:e=>errors.push(e)});
  return { ...context,events,reads,errors,queue,advance,flush,tasks,setResult:fn=>result=fn,expire:()=>current=false,drift:ms=>now+=ms };
}
test('disconnect has a two-second grace, a 15-second fallback, and no polling storm',async()=>{
 const h=harness();h.queue.status('CHANNEL_ERROR');await h.advance(1999);assert.equal(h.events.length,0);await h.advance(1);assert.equal(h.events.at(-1).detail.state,'slow');await h.advance(13000);assert.equal(h.events.at(-1).detail.state,'failed');assert.equal(h.reads.length,1);h.queue.stop();assert.equal(h.tasks.size,0);
});
test('subscribed recovery reconciles once, coalesces changes, and clears delayed status',async()=>{
 const h=harness();h.queue.status('CHANNEL_ERROR');await h.advance(2100);h.queue.status('SUBSCRIBED');h.queue.invalidate('catalog');h.queue.invalidate('catalog');await h.advance(120);assert.equal(h.reads.length,2);assert.ok(h.reads[0].includes('all'));assert.equal(h.events.at(-1).detail.state,'ready');h.queue.stop();
});
test('failed network reads retry with a finite budget; manual retry can restart it',async()=>{
 const h=harness();h.setResult(()=>{throw Object.assign(new Error('network interrupted'),{status:0});});h.queue.status('SUBSCRIBED');h.queue.recover();await h.advance(60000);assert.equal(h.reads.length,5);h.queue.retry();await h.advance(120);assert.equal(h.reads.length,6);h.queue.stop();
});
test('permission errors remain visible immediately and are never retried as writes',async()=>{
 const h=harness();h.setResult(()=>{throw {status:403,code:'42501'};});h.queue.status('SUBSCRIBED');await h.advance(120);assert.equal(h.errors.length,1);assert.equal(h.events.at(-1).detail.state,'stopped');await h.advance(30000);assert.equal(h.reads.length,1);h.queue.stop();
});
test('hidden/offline readers wait, account invalidation cancels queued reads',async()=>{
 const h=harness();h.navigator.onLine=false;h.queue.recover();await h.advance(10000);assert.equal(h.reads.length,0);h.navigator.onLine=true;h.document.hidden=true;h.queue.recover();await h.advance(1000);assert.equal(h.reads.length,0);h.document.hidden=false;h.queue.recover();h.expire();await h.advance(120);assert.equal(h.reads.length,0);h.queue.stop();
});
test('portal editor deferral is not marked recovered',async()=>{
 const h=harness();h.setResult(()=>false);h.queue.status('SUBSCRIBED');h.queue.recover();await h.advance(2100);assert.equal(h.events.at(-1).detail.state,'slow');h.setResult(()=>true);await h.advance(5000);assert.equal(h.events.at(-1).detail.state,'ready');h.queue.stop();
});
test('lifecycle recovery coalesces focus/online/network changes and removes old channels first',async()=>{
 const h=harness();const channels=[],removed=[];let active=0,max=0;
 const stop=h.api.manageRecoveryChannel({client:{removeChannel:async c=>{removed.push(c);active--; }},queue:h.queue,isCurrent:()=>true,build:()=>{active++;max=Math.max(max,active);const c={subscribe:fn=>{c.emit=fn;fn('SUBSCRIBED');}};channels.push(c);return c;}});
 await h.advance(120);h.reads.length=0;
 for(const type of ['focus','online'])h.window.dispatchEvent({type});h.navigator.connection.dispatchEvent({type:'change'});await h.advance(400);assert.equal(h.reads.length,1);assert.equal(channels.length,1);
 channels[0].emit('CLOSED');await h.advance(1700);assert.equal(channels.length,2);assert.equal(removed.length,1);assert.equal(max,1);
 h.document.hidden=true;h.document.dispatchEvent({type:'visibilitychange'});await h.advance(10000);h.document.hidden=false;h.document.dispatchEvent({type:'visibilitychange'});await h.advance(400);assert.ok(h.reads.length>=3);
 stop();await h.flush();assert.equal(active,0);for(const set of h.window.handlers.values())assert.equal(set.size,0);assert.equal(h.tasks.size,0);
});
test('timer drift after sleep triggers a scoped reconciliation without navigation',async()=>{
 const h=harness();const channel={subscribe:fn=>fn('SUBSCRIBED')};const stop=h.api.manageRecoveryChannel({client:{removeChannel:async()=>{}},queue:h.queue,isCurrent:()=>true,build:()=>channel});await h.advance(200);h.reads.length=0;h.drift(60000);await h.advance(20000);assert.ok(h.reads.length>=1);stop();
});
