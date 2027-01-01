// Start tools/service-availability/preview-server.py first. All remote requests are blocked.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '/Users/CKdesign/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const base = process.env.AVAILABILITY_PREVIEW_URL || 'http://127.0.0.1:43178';
const screenshotDir = process.env.AVAILABILITY_SCREENSHOTS || '/private/tmp';
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const errors = [];
  const check = label => console.log('PASS:', label);
  async function page(role = 'customer', width = 1440) {
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    await context.addInitScript(role => {
      sessionStorage.setItem('availability-preview-role',role);
      localStorage.setItem('furgo-legacy-service-availability','{"grooming":true,"hotel":true,"daycare":true}');
      localStorage.setItem('furgo-recent-searches','["grooming","Pet hotel","Pet daycare","grooming brush"]');
    }, role);
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.stack));
    await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    return page;
  }
  async function readyAdmin(p) {
    await p.goto(base + '/#admin-outlets');
    await p.waitForFunction(() => document.querySelector('[data-service-availability-form] fieldset')?.disabled === false).catch(async e=>{console.log('ADMIN DIAGNOSTIC',await p.evaluate(()=>({hash:location.hash,role:sessionStorage.getItem('availability-preview-role'),text:document.querySelector('#app')?.innerText.slice(0,1200)})));throw e;});
  }
  async function save(p, settings) {
    await readyAdmin(p);
    for (const [key,value] of Object.entries(settings)) await p.locator(`[data-service-availability-form] [name="${key}"]`).setChecked(value);
    await p.getByRole('button',{ name: 'Save Service Availability', exact:true }).click();
    await p.waitForFunction(() => document.querySelector('[data-availability-feedback]')?.textContent === 'Service availability saved.');
  }
  try {
    const admin = await page('director');
    await save(admin, { grooming:false, hotel:false, daycare:false });
    assert.equal(await admin.getByRole('switch').count(),3);
    await admin.screenshot({ path: screenshotDir + '/availability-director-desktop.png', fullPage: true });
    const customer = await page(); await customer.goto(base + '/#home');
    await customer.waitForSelector('.service-shortcuts');
    assert.equal(await customer.locator('.service-shortcuts a[href="#grooming"],.service-shortcuts a[href="#hotel"],.service-shortcuts a[href="#daycare"]').count(),0);
    assert.ok(await customer.locator('a[href="#marketplace"]').count()>0);
    assert.ok(await customer.locator('a[href="#local-finder"]').count()>0);
    check('OFF home entries hidden, Marketplace and Local Finder preserved; forged cache ignored');
    for (const route of ['grooming','hotel','daycare','%67rooming?pet=stale']) {
      await customer.evaluate(route => { location.hash = '#' + route; }, route);
      await customer.waitForSelector('[data-service-unavailable]');
      assert.equal(new URL(customer.url()).hash,'#home');
      assert.equal(await customer.locator('[data-service-unavailable] h2').textContent(),'Service Unavailable');
      assert.equal(await customer.locator('[data-service-unavailable] p').textContent(),'This service is currently unavailable. Stay tuned for future updates.');
    }
    check('all direct/encoded/stale booking routes redirect Home with exact notice');
    await customer.screenshot({ path: screenshotDir + '/availability-unavailable-desktop.png', fullPage: true });
    await customer.evaluate(() => { location.hash='#search'; });
    await customer.waitForSelector('[data-search-page-input]');
    assert.equal(await customer.locator('[data-search-term="grooming"],[data-search-term="hotel"],[data-search-term="daycare"],[data-search-term="Pet hotel"],[data-search-term="Pet daycare"]').count(),0);
    assert.equal(await customer.locator('[data-search-term="grooming brush"]').count(),1);
    await customer.locator('[data-search-page-input]').fill('grooming');
    await customer.waitForSelector('[data-search-results] a[href^="#local-finder-place"]');
    assert.equal(await customer.locator('[data-search-results] a[href="#grooming"]').count(),0);
    check('Search/discovery/recent booking chips filtered; merchant grooming results remain');
    await customer.evaluate(() => {
      const section=document.createElement('section');section.id='async-fixture';section.innerHTML='<a href="#hotel">Old promotion</a><a href="#grooming">Notification</a><button data-ai-action="daycare">Saved AI action</button><a href="#orders?service=hotel">Historical order</a><p>Discuss grooming generally</p>';document.querySelector('#app').append(section);
    });
    await customer.waitForFunction(() => document.querySelector('#async-fixture')?.querySelectorAll('a,button').length === 1);
    assert.equal(await customer.locator('#async-fixture a').getAttribute('href'),'#orders?service=hotel');
    assert.ok((await customer.locator('#async-fixture').textContent()).includes('Discuss grooming generally'));
    check('async promotions/notifications/saved AI actions filtered; history and general discussion retained');
    await save(admin,{ grooming:true,hotel:true,daycare:true });
    await customer.evaluate(() => { location.hash='#home'; });
    await customer.waitForSelector('a.shortcut[href="#hotel"]');
    assert.equal(await customer.locator('a.shortcut[href="#grooming"],a.shortcut[href="#hotel"],a.shortcut[href="#daycare"]').count(),3);
    for (const service of ['grooming','hotel','daycare']) {
      await customer.evaluate(service=>{location.hash='#'+service;},service);
      await customer.waitForFunction(service=>location.hash==='#'+service && document.querySelector('form') && !document.querySelector('[data-service-unavailable]'),service);
    }
    check('ON reveals all services and routes without removing existing write containment');
    await customer.evaluate(()=>{ location.hash='#hotel'; });await customer.waitForSelector('[data-hotel-booking]');
    await customer.locator('[name="voucherCode"]').fill('KEEP-INPUT');
    await Promise.all([customer.waitForResponse('**/__availability-state'),customer.evaluate(()=>window.dispatchEvent(new Event('pageshow')))]);
    assert.equal(await customer.locator('[name="voucherCode"]').inputValue(),'KEEP-INPUT');
    check('unchanged background availability refresh preserves open booking form input');
    await customer.evaluate(()=>{location.hash='#search';});await customer.waitForSelector('[data-search-page-input]');
    await save(admin,{grooming:false,hotel:false,daycare:false});
    await customer.goBack();await customer.waitForSelector('[data-service-unavailable]');
    assert.equal(new URL(customer.url()).hash,'#home');
    check('browser history cannot reopen a service disabled by another Director session');
    await customer.evaluate(()=>{location.hash='#orders?service=hotel';});
    await customer.waitForFunction(()=>location.hash.startsWith('#orders') && !document.querySelector('[data-service-unavailable]'));
    check('order-history route remains accessible while OFF');
    const manager=await page('manager');await manager.goto(base+'/#admin-outlets');
    await manager.waitForFunction(()=>location.hash==='#admin-access');
    assert.equal(await manager.locator('[data-service-availability-form]').count(),0);
    check('Manager cannot open Director controls');
    // Simulate loss of the authoritative RPC while ON; routes must fail closed.
    await save(admin,{grooming:true,hotel:true,daycare:true});
    await customer.route('**/__availability-state',r=>r.fulfill({status:503,contentType:'application/json',body:'{"error":"unavailable"}'}));
    await customer.evaluate(()=>{location.hash='#hotel';});await customer.waitForSelector('[data-service-unavailable]');
    assert.equal(new URL(customer.url()).hash,'#home');
    check('authority/network failure revokes previous ON and blocks direct route');
    await save(admin,{grooming:false,hotel:false,daycare:false});
    const mobile=await page('director',390);await readyAdmin(mobile);
    assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await mobile.screenshot({path:screenshotDir+'/availability-director-mobile.png',fullPage:true});
    check('mobile Director controls fit viewport');
    assert.deepEqual(errors,[]);
    console.log('BROWSER SERVICE AVAILABILITY TESTS PASSED');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
