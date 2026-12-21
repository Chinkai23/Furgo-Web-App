// QA-only observation of real WASM instances; no allocator or algorithm replacement.
export function observeWasm(){
 const memories=new Set(),Memory=WebAssembly.Memory;let calls=0;
 const capture=x=>{calls++;const instance=x?.instance??x;if(instance?.exports)for(const key of Object.getOwnPropertyNames(instance.exports)){const v=instance.exports[key];if(v instanceof Memory || (v&&typeof v.grow==='function'&&typeof v.buffer?.byteLength==='number'))memories.add(v);}return x;};
 const instantiate=WebAssembly.instantiate.bind(WebAssembly);WebAssembly.instantiate=async(...args)=>capture(await instantiate(...args));
 const Instance=WebAssembly.Instance;WebAssembly.Instance=new Proxy(Instance,{construct(target,args){return capture(Reflect.construct(target,args));}});
 if(WebAssembly.instantiateStreaming){const f=WebAssembly.instantiateStreaming.bind(WebAssembly);WebAssembly.instantiateStreaming=async(...args)=>capture(await f(...args));}
 return()=>({observedInstantiationCalls:calls,instances:memories.size,linearBytes:[...memories].reduce((n,m)=>n+m.buffer.byteLength,0)});
}
export function measuredMagick(api,stages,capture=()=>{}){return {...api,ImageMagick:{read(b,f,cb){const dec=performance.now();return api.ImageMagick.read(b,f,image=>{capture(image);stages.decodeMs=performance.now()-dec;return cb(new Proxy(image,{get(target,key){const v=Reflect.get(target,key,target);if(typeof v!=='function')return v;return(...args)=>{const start=performance.now();try{return v.apply(target,args)}finally{stages[String(key)+'Ms']=(stages[String(key)+'Ms']||0)+performance.now()-start}}},set(target,key,value){return Reflect.set(target,key,value,target)}}));});}}};}
