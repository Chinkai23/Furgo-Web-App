const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const source = readFileSync(join(__dirname, '../../js/pages/admin-customers.js'), 'utf8');
const model = source.slice(source.indexOf('function normalizeEmail'), source.indexOf('// Saves Admin-managed customer status'))
  .replaceAll('export function ', 'function ');

function fixture({ customers = [], pets = [], orders = [] } = {}) {
  const data = new Map([
    ['customers', JSON.stringify(customers)], ['pets', JSON.stringify(pets)],
  ]);
  const localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
  const readArray = (key) => JSON.parse(localStorage.getItem(key) || '[]');
  const api = new Function('localStorage', 'readArray', 'customerRecordsKey', 'adminCustomerPetProfilesKey',
    'marketplaceOrdersKey', 'groomingBookingsKey', 'hotelBookingsKey', 'daycareKeys',
    'loadMarketplaceOrders', 'loadGroomingBookings', 'loadHotelBookings', 'customerOrderStatus', 'escapeHTML',
    `${model}\nreturn { saveCustomerRecord, getCustomerAccountStatus, collectCustomerData, filterCustomerDirectory, getCustomerRecordId, adminCustomersPage };`)(
    localStorage, readArray, 'customers', 'pets', 'marketplace', 'grooming', 'hotel', [],
    () => orders, () => [], () => [], ({ status }) => status || 'New', (value) => String(value || ''),
  );
  return { ...api, readArray, setCustomers: (customers) => localStorage.setItem('customers', JSON.stringify(customers)) };
}

test('verified email change updates only the matching Auth User ID', () => {
  const f = fixture({ customers: [
    { id: 'phone-60123456789', authUserId: 'ck2', email: 'old@example.test', phone: '0123456789', status: 'Blacklisted' },
    { id: 'phone-60123456789', authUserId: 'google', email: 'old@example.test', phone: '0123456789', status: 'Active' },
    { id: 'legacy-1', email: 'old@example.test', phone: '0123456789', status: 'Active' },
  ] });
  f.saveCustomerRecord({ id: 'ck2', role: 'customer', email: 'new@example.test', phone: '0123456789' });
  const records = f.readArray('customers');
  assert.equal(records.length, 3);
  assert.equal(records.find((row) => row.authUserId === 'ck2').email, 'new@example.test');
  assert.equal(records.find((row) => row.authUserId === 'ck2').status, 'Blacklisted');
  assert.equal(records.find((row) => row.authUserId === 'google').email, 'old@example.test');
  assert.equal(records.find((row) => row.id === 'legacy-1').email, 'old@example.test');
  assert.equal(f.getCustomerAccountStatus({ id: 'ck2', email: 'old@example.test', phone: '0123456789' }), 'Blacklisted');
  assert.equal(f.getCustomerAccountStatus({ id: 'google', email: 'new@example.test', phone: '0123456789' }), 'Active');
});

test('orders and pets follow immutable owners, while ambiguous legacy contacts remain separate', () => {
  const f = fixture({ customers: [
    { id: 'auth-ck2', authUserId: 'ck2', email: 'new@example.test', emailAuthority: 'profile', phone: '0123456789', name: 'CK2' },
    { id: 'auth-google', authUserId: 'google', email: 'old@example.test', emailAuthority: 'profile', phone: '0123456789', name: 'Google' },
    { id: 'legacy-1', email: 'old@example.test', phone: '0123456789', name: 'Legacy' },
  ], pets: [
    { id: 'p1', ownerUserId: 'ck2', ownerEmail: 'old@example.test', ownerPhone: '0123456789' },
    { id: 'p2', ownerUserId: 'ck2', ownerEmail: 'old@example.test', ownerPhone: '0123456789' },
    { id: 'p3', ownerId: 'legacy-1', ownerEmail: 'old@example.test' },
  ], orders: [
    { id: 'o1', userId: 'ck2', customerEmail: 'old@example.test', customerPhone: '0123456789' },
    { id: 'o2', customerEmail: 'old@example.test', customerPhone: '0123456789' },
  ] });
  const records = f.collectCustomerData();
  const ck2 = records.find((row) => row.authUserId === 'ck2');
  const google = records.find((row) => row.authUserId === 'google');
  assert.equal(ck2.email, 'new@example.test');
  assert.deepEqual(ck2.pets.map((pet) => pet.id).sort(), ['p1', 'p2']);
  assert.deepEqual(ck2.orders.map((order) => order.id), ['o1']);
  assert.equal(google.email, 'old@example.test');
  assert.equal(google.pets.length, 0);
  assert.equal(google.orders.length, 0);
  assert.equal(records.find((row) => row.id === 'legacy-1').pets.length, 1);
  assert.equal(records.find((row) => row.id === 'historical-Marketplace-o2').orders.length, 1);
  const detail = f.adminCustomersPage(new URLSearchParams('id=auth-ck2'));
  assert.match(detail, /<span>Email Address<\/span><strong>new@example\.test<\/strong>/);
  assert.match(detail, /2 Pet Profiles/);
});

test('stale unverified account cache cannot present a historical email as current', () => {
  const f = fixture({ customers: [
    { id: 'phone-60123456789', authUserId: 'ck2', email: 'old@example.test', phone: '0123456789' },
  ] });
  const [record] = f.collectCustomerData();
  assert.equal(record.id, 'auth-ck2');
  assert.equal(record.email, '');
});

test('a stale profile cache cannot override a newer Auth email for the same account', () => {
  const f = fixture({ customers: [
    { id: 'auth-ck2', authUserId: 'ck2', email: 'new@example.test', emailAuthority: 'auth', phone: '0123456789' },
    { id: 'phone-60123456789', authUserId: 'ck2', email: 'old@example.test', emailAuthority: 'profile', phone: '0123456789' },
  ] });
  const records = f.collectCustomerData();
  assert.equal(records.length, 1);
  assert.equal(records[0].email, 'new@example.test');
});

test('pet recovery backup ignores reassigned email and shared phone contacts', () => {
  const app = readFileSync(join(__dirname, '../../js/app.js'), 'utf8');
  const backup = app.slice(app.indexOf('  const ownedPets = cachedPets.filter'), app.indexOf('  const cachedPetsById =', app.indexOf('  const ownedPets = cachedPets.filter')));
  const saved = new Map();
  const storage = { getItem: (key) => saved.get(key), setItem: (key, value) => saved.set(key, value) };
  const check = new Function('cachedPets', 'userId', 'localStorage', `${backup}\nreturn ownedPets;`);
  const pet = { id: 'p1', ownerUserId: 'ck2', ownerEmail: 'old@example.test', ownerPhone: '0123456789' };
  assert.equal(check([pet], 'google', storage).length, 0);
  assert.equal(saved.has('furgo-demo-pet-profiles-backup-google'), false);
  assert.deepEqual(check([pet], 'ck2', storage), [pet]);
  assert.equal(JSON.parse(saved.get('furgo-demo-pet-profiles-backup-ck2'))[0].id, 'p1');
});

test('directory search uses current account email and keeps shared contacts separate', () => {
  const f = fixture({ customers: [
    { id: 'auth-ck2', authUserId: 'ck2', name: 'Aina Tan', email: 'aina.new@example.test', emailAuthority: 'auth', phone: '+60 12-345 6789', status: 'Active' },
    { id: 'auth-google', authUserId: 'google', name: 'Bala Lim', email: 'old@example.test', emailAuthority: 'auth', phone: '012 345-6789', status: 'Restricted' },
    { id: 'legacy-1', name: 'Chong Lee', email: 'old@example.test', phone: '60123456789', status: 'Blacklisted' },
  ], orders: [{ id: 'historical', userId: 'ck2', customerEmail: 'old@example.test', customerPhone: '0123456789' }] });
  const rows = f.collectCustomerData();
  const ids = (term, status) => f.filterCustomerDirectory(rows, term, status).map((row) => row.id);
  assert.deepEqual(ids('aina'), ['auth-ck2']);
  assert.deepEqual(ids('AINA.NEW@EXAMPLE.TEST'), ['auth-ck2']);
  assert.deepEqual(ids('new@example'), ['auth-ck2']);
  assert.deepEqual(ids('OLD@EXAMPLE'), ['auth-google', 'legacy-1']);
  assert.deepEqual(ids('0123456789'), ['auth-ck2', 'auth-google', 'legacy-1']);
  assert.deepEqual(ids('+60 12-345 6789'), ['auth-ck2', 'auth-google', 'legacy-1']);
  assert.deepEqual(ids('60 12-345'), ['auth-ck2', 'auth-google', 'legacy-1']);
  assert.deepEqual(ids('+60'), ['auth-ck2', 'auth-google', 'legacy-1']);
  assert.deepEqual(ids('345-6789'), ['auth-ck2', 'auth-google', 'legacy-1']);
  assert.deepEqual(ids('old@example', 'active'), []);
  assert.deepEqual(ids('old@example', 'inactive'), ['auth-google', 'legacy-1']);
  assert.deepEqual(ids('', 'all'), ['auth-ck2', 'auth-google', 'legacy-1']);
  assert.deepEqual(ids('', 'active'), ['auth-ck2']);
  assert.deepEqual(ids('', 'inactive'), ['auth-google', 'legacy-1']);
  assert.deepEqual(rows.find((row) => row.id === 'auth-ck2').orders.map((order) => order.id), ['historical']);
  assert.equal(rows.find((row) => row.id === 'auth-google').orders.length, 0);
});

test('directory reflects saved account status without changing customer identity', () => {
  const f = fixture({ customers: [{ id: 'auth-ck2', authUserId: 'ck2', name: 'Aina', email: 'aina@example.test', emailAuthority: 'auth', status: 'Active' }] });
  const active = () => f.filterCustomerDirectory(f.collectCustomerData(), 'aina', 'active');
  const inactive = () => f.filterCustomerDirectory(f.collectCustomerData(), 'aina', 'inactive');
  assert.equal(active().length, 1);
  assert.equal(inactive().length, 0);
  const record = f.readArray('customers')[0];
  record.status = 'Restricted';
  f.setCustomers([record]);
  assert.equal(active().length, 0);
  assert.equal(inactive().length, 1);
  assert.equal(inactive()[0].id, 'auth-ck2');
  const page = f.adminCustomersPage();
  assert.match(page, /Search by name, email or phone\.\.\./);
  assert.match(page, /All Status<\/option>.*Active<\/option>.*Inactive<\/option>/);
  const css = readFileSync(join(__dirname, '../../styles.css'), 'utf8');
  assert.match(css, /@media \(max-width: 560px\) \{ \.admin-customer-directory-controls \{ grid-template-columns: minmax\(0, 1fr\); \} \}/);
});

test('directory controls combine search and status and stack on mobile', async () => {
  const { chromium } = require(process.env.FURGO_TEST_PLAYWRIGHT || 'playwright');
  const browser = await chromium.launch({ executablePath: process.env.FURGO_TEST_CHROMIUM || undefined, headless: true });
  try {
    const f = fixture({ customers: [
      { id: 'auth-a', authUserId: 'a', name: 'Aina', email: 'aina@example.test', emailAuthority: 'auth', phone: '+60123456789', status: 'Active' },
      { id: 'auth-b', authUserId: 'b', name: 'Bala', email: 'bala@example.test', emailAuthority: 'auth', phone: '0123456789', status: 'Restricted' },
    ] });
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    const css = readFileSync(join(__dirname, '../../styles.css'), 'utf8');
    await page.setContent(`<style>${css}</style>${f.adminCustomersPage()}`);
    const searchFunctions = source.slice(source.indexOf('function normalizeEmail'), source.indexOf('function customerId')).replaceAll('export function ', 'function ');
    const rowsFunction = source.slice(source.indexOf('function customerDirectoryRows'), source.indexOf('function customerDetail'));
    const listeners = source.slice(source.indexOf('  const directory = document.querySelector'), source.indexOf('  const statusPageCurrent ='));
    await page.evaluate(({ code, rows }) => {
      const escapeHTML = (value) => String(value || '');
      window.directoryTestRows = rows;
      const collectCustomerData = () => window.directoryTestRows;
      new Function('escapeHTML', 'collectCustomerData', code)(escapeHTML, collectCustomerData);
    }, { code: `${searchFunctions}\n${rowsFunction}\n${listeners}`, rows: f.collectCustomerData() });
    const matches = () => page.locator('.admin-customer-directory-row').count();
    assert.equal(await matches(), 2);
    await page.locator('[data-customer-directory-search]').fill('bala@');
    assert.equal(await matches(), 1);
    await page.locator('[data-customer-directory-status]').selectOption('active');
    assert.equal(await matches(), 0);
    await page.locator('[data-customer-directory-status]').selectOption('inactive');
    assert.equal(await matches(), 1);
    await page.locator('[data-customer-directory-search]').fill('+60 12-345 6789');
    assert.equal(await matches(), 1);
    await page.evaluate(() => { window.directoryTestRows[0].status = 'Restricted'; });
    await page.locator('[data-customer-directory-search]').fill('aina');
    assert.equal(await matches(), 1);
    await page.locator('[data-customer-directory-status]').selectOption('active');
    assert.equal(await matches(), 0);
    const searchBox = await page.locator('[data-customer-directory-search]').boundingBox();
    const statusBox = await page.locator('[data-customer-directory-status]').boundingBox();
    assert.ok(statusBox.y >= searchBox.y + searchBox.height);
    assert.ok(searchBox.x >= 0 && statusBox.x + statusBox.width <= 375);
    await page.close();
  } finally { await browser.close(); }
});
