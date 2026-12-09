const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.FURGO_TEST_PLAYWRIGHT || 'playwright');

const root = path.resolve(__dirname, '../..');
const year = new Date().getFullYear();
const dateSource = fs.readFileSync(path.join(root, 'js/pet-vaccination-date.js'), 'utf8').replace(/^export /gm, '');
const healthSource = fs.readFileSync(path.join(root, 'js/pages/pet-health-records.js'), 'utf8')
  .replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
const healthDataSource = fs.readFileSync(path.join(root, 'js/pages/pet-health-data.js'), 'utf8').replace(/^export /gm, '');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

test('Health Records add, edit, validation, and mobile date selectors', async () => {
  const browser = await chromium.launch({ executablePath: process.env.FURGO_TEST_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 720 }, isMobile: true, deviceScaleFactor: 2 });
    await page.setContent(`<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><div id="fixture"></div>`);
    await page.addScriptTag({ content: `
      const escapeHTML = value => String(value ?? '');
      const formatPetDate = value => value;
      const malaysiaPetDate = () => '2026-12-08';
      const createPetReminderInboxNotification = async () => true;
      const showPortalBrowserNotification = async () => true;
      ${dateSource}
      ${healthDataSource}
      ${healthSource}
      const records = [{id:'old', pet_id:'pet', care_type:'checkup', care_name:'', product_name:'', completed_on:'1990-02-28', next_due_on:'2060-03-01', clinic:'', notes:'', attachments:[], reminder_days:[], created_at:'2026-01-01'}];
      const supabase = {
        auth:{getUser:async()=>({data:{user:{id:'owner'}}})},
        rpc:async()=>({data:[],error:null}),
        from(table){
          let payload, recordId;
          const query = {
            select(){return this}, eq(key,value){if(key==='id') recordId=value; return this}, order(){return this},
            insert(value){payload={...value,id:'new',created_at:'2026-12-08'}; return this},
            update(value){payload=value;return this},
            maybeSingle:async()=>({data:{id:'pet'}}),
            single:async()=>{const row = recordId ? Object.assign(records.find(item=>item.id===recordId),payload) : payload;
              if (!recordId) records.push(row); return {data:row};},
            then(resolve){resolve({data:records});}
          };
          return query;
        },
        storage:{from(){return {remove:async()=>({})}}}
      };
      document.querySelector('#fixture').innerHTML = healthRecordsMarkup();
      setupPetHealthRecords(supabase, 'pet');
      window.qa = {records, vaccinationDateValue, vaccinationDaysInMonth, vaccinationYearChoices};
    ` });
    await page.waitForFunction(() => document.querySelector('[data-health-group]'));
    await page.locator('[data-health-add]').click();
    const options = name => page.locator(`[name="${name}"] option`).evaluateAll(items => items.map(item => Number(item.value)));
    assert.deepEqual(await options('completedYear'), Array.from({length:31}, (_, index) => year-index));
    assert.deepEqual(await options('dueYear'), Array.from({length:61}, (_, index) => year+30-index));
    assert.equal(await page.locator('[name="completedYear"]').inputValue(), String(year));
    assert.equal(await page.locator('[name="dueYear"]').inputValue(), String(year));
    for (const name of ['completedDay','completedMonth','dueDay','dueMonth']) assert.equal(await page.locator(`[name="${name}"]`).inputValue(), '');
    for (const prefix of ['completed','due']) {
      const boxes = await page.locator(`[data-health-date="${prefix}"] select`).evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()));
      assert.equal(boxes.length, 3);
      assert.ok(boxes[0].right <= boxes[1].left && boxes[1].right <= boxes[2].left);
      assert.ok(boxes[2].right <= 320, `${prefix} year overflows mobile viewport`);
    }
    await page.locator('[name="careType"]').selectOption('checkup');
    await page.locator('[name="completedDay"]').selectOption('8');
    await page.locator('[name="completedMonth"]').selectOption('12');
    await page.locator('[name="dueDay"]').selectOption('1');
    await page.locator('[data-health-form] [type="submit"]').click();
    assert.equal(await page.evaluate(() => window.qa.records.some(item=>item.id==='new')), false);
    assert.match(await page.locator('[data-health-feedback]').textContent(), /valid later due date/);
    await page.locator('[name="dueDay"]').selectOption('');
    await page.locator('[data-health-form] [type="submit"]').click();
    await page.waitForFunction(() => window.qa.records.some(item => item.id==='new'));
    assert.equal(await page.evaluate(() => window.qa.records.find(item=>item.id==='new').next_due_on), null);
    await page.locator('[data-health-add]').click();
    await page.locator('[name="careType"]').selectOption('dental');
    await page.locator('[name="completedDay"]').selectOption('8');
    await page.locator('[name="completedMonth"]').selectOption('12');
    await page.locator('[name="dueYear"]').selectOption(String(year+30));
    await page.locator('[name="dueMonth"]').selectOption('6');
    await page.locator('[name="dueDay"]').selectOption('15');
    await page.locator('[data-health-form] [type="submit"]').click();
    await page.waitForFunction(() => window.qa.records.some(item => item.care_type==='dental'));
    assert.equal(await page.evaluate(() => window.qa.records.find(item=>item.care_type==='dental').next_due_on), `${year+30}-06-15`);
    await page.locator('[data-health-group="checkup"]').click();
    await page.locator('[data-health-edit="old"]').click();
    assert.equal(await page.locator('[name="completedYear"]').inputValue(), '1990');
    assert.equal(await page.locator('[name="dueYear"]').inputValue(), '2060');
    assert.ok((await options('completedYear')).includes(1990));
    assert.ok((await options('dueYear')).includes(2060));
    assert.equal(await page.locator('[name="completedDay"]').inputValue(), '28');
    assert.equal(await page.locator('[name="dueDay"]').inputValue(), '1');
    await page.locator('[name="completedYear"]').selectOption('2024');
    await page.locator('[name="completedMonth"]').selectOption('2');
    await page.locator('[name="completedDay"]').selectOption('29');
    assert.equal(await page.evaluate(() => window.qa.vaccinationDateValue('29','2','2024')), '2024-02-29');
    await page.locator('[name="completedYear"]').selectOption('2025');
    assert.equal(await page.locator('[name="completedDay"]').inputValue(), '');
    assert.equal(await page.evaluate(() => window.qa.vaccinationDateValue('29','2','2025')), null);
    assert.equal(await page.evaluate(() => window.qa.vaccinationDateValue('5','7','8')), null);
  } finally { await browser.close(); }
});
