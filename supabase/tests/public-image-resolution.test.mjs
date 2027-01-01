import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { resolvePublicImage, publicImageGroup, publicImageKey } from '../../js/public-images.js';
const base='https://furgo.test/v2/',root=fileURLToPath(new URL('../../',import.meta.url));
const old='Image/Pet Assistant Library/Furgo Assistant Dog.png',current='Image/Pet%20Assistant%20Library/Furgo%20Assistant%20Dog.webp';
test('legacy relative, encoded, builtin and same-origin absolute paths resolve without a worker',()=>{
 for(const value of [old,encodeURI(old),'./'+encodeURI(old),'builtin:'+encodeURI(old),base+encodeURI(old),'Image/Icon/Furgo-Pet-Assistant-Default-Avatar.png'])assert.equal(resolvePublicImage(value,base),current);
});
test('signed, customer, V1 and foreign URLs remain byte-for-byte unchanged',()=>{
 for(const value of ['https://storage.test/object/sign/pet.png?token=x','data:image/png;base64,AAAA','blob:https://furgo.test/id',base+encodeURI(old)+'?token=x','https://foreign.test/v2/'+encodeURI(old),'/V1/'+encodeURI(old),'Image/Customer/pet.png']){assert.equal(resolvePublicImage(value,base),value);assert.equal(publicImageKey(value,base),'');}
});
test('all legacy public aliases and responsive targets exist, are approved and distinct',()=>{
 const plan=JSON.parse(fs.readFileSync(path.join(root,'tools/performance/image-release-plan.json')));
 for(const [old,target]of Object.entries(plan.aliases)){assert.equal(resolvePublicImage(old,base),encodeURI(target));assert.ok(fs.existsSync(path.join(root,target)));}
 for(const group of Object.values(plan.responsive)){const hashes=new Set();let width=0;for(const variant of group.variants){assert.ok(variant.width>width);width=variant.width;assert.ok(!hashes.has(variant.sha256));hashes.add(variant.sha256);assert.ok(fs.existsSync(path.join(root,variant.path)));}}
});
test('mascot responsive widths cover the measured 3x and 4x desktop placements',()=>{
 const group=publicImageGroup(old,base);assert.deepEqual(group.variants.map(v=>v.width),[1024,1536,2048]);assert.equal(group.variants.find(v=>v.width>=450*3).width,1536);assert.equal(group.variants.find(v=>v.width>=450*4).width,2048);
});

test('cloud builtin avatar rows resolve for display without rewriting stored paths or versions',()=>{
 const source=fs.readFileSync(path.join(root,'js/app.js'),'utf8');
 const start=source.indexOf('function petFromDatabase('),end=source.indexOf('async function signedPetFile(',start);
 const context={resolvePublicImage:value=>resolvePublicImage(value,base)};
 vm.runInNewContext(source.slice(start,end)+'\nglobalThis.fromRow=petFromDatabase;',context);
 const plan=JSON.parse(fs.readFileSync(path.join(root,'tools/performance/image-release-plan.json')));
 for(const [old,target]of Object.entries(plan.aliases)){
  const row={id:'owned-pet',user_id:'owner-a',avatar_path:'builtin:'+encodeURI(old),pet_data_version:'rendered-version'};
  const original=JSON.stringify(row),dto=context.fromRow(row,'',{},row.avatar_path.slice(8));
  assert.equal(dto.avatar,encodeURI(target));assert.equal(dto.avatarPath,row.avatar_path);assert.equal(dto.ownerId,'owner-a');assert.equal(dto.petDataVersion,'rendered-version');assert.equal(JSON.stringify(row),original);
 }
});
