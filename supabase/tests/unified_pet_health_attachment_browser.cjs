const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.FURGO_TEST_PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '../..');
const dateSource = fs.readFileSync(path.join(root,'js/pet-vaccination-date.js'),'utf8').replace(/^export /gm,'');
const dataSource = fs.readFileSync(path.join(root,'js/pages/pet-health-data.js'),'utf8').replace(/^export /gm,'');
const healthSource = fs.readFileSync(path.join(root,'js/pages/pet-health-records.js'),'utf8').replace(/^import .*;\n/gm,'').replace(/^export /gm,'');
const css = fs.readFileSync(path.join(root,'styles.css'),'utf8');

test('Health UI upload and deletion preserve shared files and remove only detached owner Health uploads', async () => {
  const browser = await chromium.launch({executablePath:process.env.FURGO_TEST_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  try {
    const page = await browser.newPage();
    await page.route('https://health-fixture.test/', route => route.fulfill({contentType:'text/html',body:`<meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="fixture"></div>`}));
    await page.goto('https://health-fixture.test/');
    await page.addScriptTag({content:`
      const escapeHTML = value => String(value ?? '');
      const formatPetDate = value => value;
      const malaysiaPetDate = () => '2026-12-09';
      const createPetReminderInboxNotification = async () => true;
      ${dateSource}
      ${dataSource}
      ${healthSource}
      const owner = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', pet = '11111111-1111-1111-1111-111111111111';
      const shared = owner+'/'+pet+'/health/shared.pdf';
      const records = ['one','two'].map(id => ({id,pet_id:pet,care_type:'vaccination',care_name:'',product_name:id,completed_on:'2026-01-01',next_due_on:null,due_state:'outstanding',clinic:'',notes:'',attachments:[{name:'shared.pdf',path:shared,size:4}],reminder_days:[],created_at:'2026-01-01'}));
      const uploaded=[], removed=[];
      const supabase = {
        auth:{getUser:async()=>({data:{user:{id:owner}}})},
        rpc:async(name,args)=>name==='customer_health_attachment_can_remove'
          ? {data:!records.some(row=>(row.attachments||[]).some(file=>file.path===args._path)),error:null}
          : {data:[],error:null},
        storage:{from:()=>({
          upload:async(path)=>{uploaded.push(path);return {error:null}},
          remove:async(paths)=>{removed.push(...paths);return {error:null}},
          createSignedUrl:async(path)=>({data:{signedUrl:'https://signed.test/'+encodeURIComponent(path)},error:null}),
        })},
        from(table){let operation='read',payload,id;
          const query={
            select(){return this},eq(key,value){if(key==='id')id=value;return this},order(){return this},
            insert(value){operation='insert';payload=value;return this},
            update(value){operation='update';payload=value;return this},
            delete(){operation='delete';return this},
            maybeSingle:async()=>({data:{id:pet}}),
            single:async()=>{const row=operation==='insert'?{...payload,id:'uploaded',created_at:'2026-12-09'}:Object.assign(records.find(item=>item.id===id),payload);if(operation==='insert')records.push(row);return {data:row,error:null}},
            then(resolve){if(operation==='delete'){const index=records.findIndex(item=>item.id===id);if(index>=0)records.splice(index,1);resolve({data:index>=0?[{id}]:[],error:null})}else resolve({data:records,error:null})}
          };return query;
        }
      };
      window.confirm=()=>true;
      document.querySelector('#fixture').innerHTML=healthRecordsMarkup(pet);
      setupPetHealthRecords(supabase,pet);
      window.qa={records,uploaded,removed,shared};
    `});
    await page.waitForFunction(() => document.querySelectorAll('[data-health-group]').length===1);
    await page.locator('[data-health-group="vaccination"]').click();
    await page.locator('[data-health-delete="one"]').click();
    await page.waitForFunction(() => window.qa.records.length===1);
    assert.deepEqual(await page.evaluate(() => window.qa.removed), []);
    await page.locator('[data-health-group="vaccination"]').click();
    await page.locator('[data-health-delete="two"]').click();
    await page.waitForFunction(() => window.qa.records.length===0);
    assert.deepEqual(await page.evaluate(() => window.qa.removed), [await page.evaluate(() => window.qa.shared)]);
    await page.locator('[data-health-add]').click();
    await page.locator('[name="careType"]').selectOption('vaccination');
    await page.locator('[name="completedDay"]').selectOption('9');
    await page.locator('[name="completedMonth"]').selectOption('12');
    await page.locator('[name="attachments"]').setInputFiles({name:'new.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')});
    await page.locator('[data-health-form] [type="submit"]').click();
    await page.waitForFunction(() => window.qa.records.some(row=>row.id==='uploaded'));
    const pathAdded=await page.evaluate(() => window.qa.uploaded[0]);
    assert.match(pathAdded,/^aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa\/11111111-1111-1111-1111-111111111111\/health\/.+\.pdf$/);
    await page.locator('[data-health-group="vaccination"]').click();
    await page.locator('[data-health-edit="uploaded"]').click();
    await page.locator('[data-health-existing-files] button').click();
    await page.locator('[data-health-form] [type="submit"]').click();
    await page.waitForFunction(() => window.qa.records.find(row=>row.id==='uploaded')?.attachments.length===0);
    assert.ok((await page.evaluate(() => window.qa.removed)).includes(pathAdded));
    await page.locator('[data-health-group="vaccination"]').click();
    await page.locator('[data-health-delete="uploaded"]').click();
    await page.waitForFunction(() => window.qa.records.length===0);
    assert.equal((await page.evaluate(() => window.qa.removed)).filter(path=>path===pathAdded).length,1);
  } finally { await browser.close(); }
});
