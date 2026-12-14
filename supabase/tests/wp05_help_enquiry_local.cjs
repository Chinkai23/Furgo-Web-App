const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../js/customer-enquiries.js'), 'utf8')
  .replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
let focused = false;
let scrolled = false;
let acknowledged = false;
const target = { scrollIntoView: () => { scrolled = true; }, focus: () => { focused = true; } };
const root = { innerHTML: '', textContent: '', querySelector: (selector) =>
  selector === '#enquiry-11111111-1111-4111-8111-111111111111' ? target : null,
  closest: () => card };
const card = { querySelectorAll: () => [], querySelector: () => null };
const item = { id: '11111111-1111-4111-8111-111111111111', topic: 'Help',
  message: 'Private enquiry', created_at: '2026-12-10T00:00:00Z',
  reply: 'Private reply', replied_at: '2026-12-10T01:00:00Z' };
const context = vm.createContext({
  escapeHTML: (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
  acknowledgeCustomerReplies: async () => { acknowledged = true; return true; },
  refreshCustomerReplyNotification: async () => {},
  supabase: { from: () => ({ select: () => ({ order: async () => ({ data: [item], error: null }) }) }) },
  document: { querySelector: () => root, contains: () => true, addEventListener: () => {}, removeEventListener: () => {} },
  window: { location: { hash: '#help-center?enquiry=11111111-1111-4111-8111-111111111111' } },
  URLSearchParams, Date, console,
});
vm.runInContext(source, context);
(async () => {
  vm.runInContext('setupCustomerEnquiryHistory()', context);
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(root.innerHTML, /enquiry-11111111-1111-4111-8111-111111111111/);
  assert.equal(scrolled, true);
  assert.equal(focused, true);
  assert.equal(acknowledged, false, 'Opening an enquiry must preserve the unread indicator');
  console.log('WP05.6 owned enquiry navigation and unread preservation: pass');
})().catch((error) => { console.error(error); process.exitCode = 1; });
