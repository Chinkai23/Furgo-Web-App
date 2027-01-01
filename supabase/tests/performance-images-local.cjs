const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const scope='https://furgo.test/v2/';
function worker({cacheControl='',status=200,version,stores=new Map()}={}) {
 const handlers=new Map(),network=[];
 const self={location:{origin:'https://furgo.test'},registration:{scope},clients:{claim:async()=>{}},addEventListener:(type,fn)=>handlers.set(type,fn)};
 const caches={keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n),open:async name=>{if(!stores.has(name))stores.set(name,new Map());const store=stores.get(name);return{match:async key=>store.get(typeof key==='string'?key:key.url)?.clone(),put:async(key,response)=>store.set(typeof key==='string'?key:key.url,response)};}};
 const context=vm.createContext({self,URL,Request,Response,caches,Promise,fetch:async request=>{network.push(request);const response=new Response('image bytes',{status,headers:{'cache-control':cacheControl}});Object.defineProperty(response,'type',{value:'basic'});return response;}});
 context.importScripts=file=>{vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);if(version){self.FURGO_IMAGE_REVISION=version;self.FURGO_PUBLIC_IMAGES['Image/Icon/Logo.png'].version=version;}};
 vm.runInContext(fs.readFileSync(path.join(root,'service-worker.js'),'utf8'),context);
 function request(relative,headers) {let result;handlers.get('fetch')({request:new Request(new URL(relative,scope),{headers}),respondWith:p=>result=p});return result;}
 return{request,network,stores,handlers};
}
test('public repeat requests hit versioned image cache without network revalidation',async()=>{
 const w=worker();assert.equal(await(await w.request('Image/Icon/Logo.png')).text(),'image bytes');await w.request('Image/Icon/Logo.png');assert.equal(w.network.length,1);assert.equal(w.network[0].credentials,'omit');assert.equal(w.network[0].cache,'reload');
});
test('same-name replacement under a new manifest cannot reuse old cached bytes',async()=>{
 const stores=new Map(),old=worker({version:'old',stores});await old.request('Image/Icon/Logo.png');const next=worker({version:'new',stores});await next.request('Image/Icon/Logo.png');assert.equal(next.network.length,1);let done;next.handlers.get('activate')({waitUntil:p=>done=p});await done;assert.ok(!stores.has('furgo-images-old'));assert.ok(stores.has('furgo-images-new'));
});
test('customer, signed, queried and non-allowlisted images never enter public caching',()=>{
 const w=worker();for(const url of ['Image/Icon/Logo.png?token=private','Image/customer-upload.png','https://project.supabase.co/storage/v1/object/sign/private/a.png?token=x','https://other.test/public.png','Image/Icon/Logo.png?furgo-image=old'])assert.equal(w.request(url),undefined,url);assert.equal(w.request('Image/Icon/Logo.png',{Authorization:'Bearer synthetic'}),undefined);
});
test('private/no-store and failed image responses are never persisted',async()=>{
 for(const options of [{cacheControl:'private,max-age=100'},{cacheControl:'no-store'},{status:404}]){const w=worker(options);await w.request('Image/Icon/Logo.png');await w.request('Image/Icon/Logo.png');assert.equal(w.network.length,2);}
});
test('inert markup reserves public image ratio and leaves signed image URLs alone',()=>{
 let source=fs.readFileSync(path.join(root,'js/public-image-metadata.js'),'utf8').replace(/^export /gm,'')+'\n'+fs.readFileSync(path.join(root,'js/public-images.js'),'utf8').replace(/^import .*;$/gm,'').replace(/^export /gm,'').replace("new URL('../', import.meta.url)", "new URL('https://furgo.test/v2/')")+'\n'+fs.readFileSync(path.join(root,'js/image-loading.js'),'utf8').replace(/^import .*;$/gm,'').replace(/^export /gm,'')+'\nthis.transform=imageLoadingMarkup;';const context=vm.createContext({URL});vm.runInContext(source,context);
 const images=Array.from({length:12},()=>'<img src="Image/Icon/Logo.png" alt="Furgo" />').join('');const html=context.transform(images);assert.equal((html.match(/loading="eager"/g)||[]).length,8);assert.equal((html.match(/loading="lazy"/g)||[]).length,4);assert.match(html,/width="267" height="267"/);const signed='<img src="https://private.test/pet.png?token=x" />';assert.equal(context.transform(signed),signed);
});

test('legacy PNG requests share the replacement cache and never fetch the removed file',async()=>{
 const w=worker();await w.request('Image/Pet%20Assistant%20Library/Furgo%20Assistant%20Dog.png');await w.request('Image/Pet%20Assistant%20Library/Furgo%20Assistant%20Dog.webp');assert.equal(w.network.length,1);assert.ok(w.network[0].url.endsWith('/Image/Pet%20Assistant%20Library/Furgo%20Assistant%20Dog.webp'));
 for(const url of ['Image/Pet%20Assistant%20Library/Furgo%20Assistant%20Dog.png?token=x','https://other.test/Image/Pet%20Assistant%20Library/Furgo%20Assistant%20Dog.png'])assert.equal(w.request(url),undefined);
});
