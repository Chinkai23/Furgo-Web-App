"""Exercise the real registration pages and app router with synthetic Auth and data."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading

ROOT = Path(__file__).resolve().parents[2]
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
MOCK = r'''
const phase = new URL(location.href).searchParams.get('phase') || 'email';
const portal = new URL(location.href).searchParams.get('portal');
const user = { id: '10000000-0000-4000-8000-000000000000', email: 'ready@example.test' };
const otherUser = { id: '20000000-0000-4000-8000-000000000000', email: 'other@example.test' };
const lists = { executive: 'staff', director: 'admin', driver: 'driver' };
const subscribers = [];
const returning = ['google','google-existing','google-resume','google-paused','resume','hold','admin-auth'].includes(phase);
const resuming = ['resume','google-resume'].includes(phase);
export const mock = { session: returning ? { user } : null, calls: [], passwordSet: resuming,
  testUser: user, otherUser,
  stage: ['google-existing','admin-auth'].includes(phase) ? 'complete' : resuming ? 'phone' : 'details',
  phone: resuming ? '+60123456789' : '', sent: resuming, portal,
  get listenerCount() { return subscribers.length; },
  emitAuth(event = 'SIGNED_IN') { for (const callback of [...subscribers]) callback(event, this.session); } };
const settings = { enabled: !['paused','google-paused','google-email-fallback','portal'].includes(phase), policyPublished: true, termsEffectiveDate: '2020-01-01', termsUpdatedDate: '2020-01-01', privacyEffectiveDate: '2020-01-01', privacyUpdatedDate: '2020-01-01', termsVersion: '1.0', privacyPolicyVersion: '1.0', captchaSiteKey: '1x00000000000000000000AA' };
function query(table) {
  let result = { data: [] };
  if (table === 'profiles') result = { data: { display_name: 'Furgo QA', email: phase === 'portal' ? 'stale@example.test' : user.email, phone_e164: mock.phone } };
  if (table === 'user_roles' && lists[portal]) result = { data: [{ role: lists[portal] }] };
  if (table === 'account_controls') result = { data: { status: 'active' } };
  if (table === 'portal_access' && ['manager','director','executive'].includes(portal)) result = { data: { level: portal } };
  if (table === 'marketplace_supplier_access' && portal === 'supplier') result = { data: { supplier_name: 'QA store' } };
  const chain = { then: (onFulfilled, onRejected) => Promise.resolve(result).then(onFulfilled,onRejected) };
  for (const method of ['select','eq','maybeSingle','single','order','limit','ilike','in','upsert','update','is','not','filter','range','insert','delete']) chain[method] = () => chain;
  return chain;
}
export const supabase = {
  auth: {
    onAuthStateChange(callback) { subscribers.push(callback); return { data: { subscription: {
      unsubscribe() { const index = subscribers.indexOf(callback); if (index >= 0) subscribers.splice(index, 1); },
    } } }; },
    getSession: async () => ({ data: { session: mock.session } }),
    getUser: async () => ({ data: { user: mock.session?.user } }),
    signInWithOtp: async ({ email, options }) => { mock.calls.push(['email',email,options]); return {}; },
    verifyOtp: async (input) => {
      mock.calls.push(['link',input]); mock.session = { user };
      if (['link-expired','link-reused'].includes(phase)) return { error: { code: 'otp_expired' } };
      if (input.type === 'recovery') mock.stage = 'complete';
      return { data: { user } };
    },
    updateUser: async (input) => { mock.calls.push(['password',input]); return { data: { user } }; },
    signInWithPassword: async (input) => {
      mock.calls.push(['login',input]); mock.session = { user: input.email === otherUser.email ? otherUser : user };
      mock.stage = 'complete'; return { data: { user: mock.session.user } };
    },
    signInWithOAuth: async (input) => { mock.calls.push(['oauth',input]); return {}; },
    resetPasswordForEmail: async (email, options) => { mock.calls.push(['recovery',email,options]); return {}; },
    signOut: async () => { mock.calls.push(['signout']); mock.session = null; subscribers.forEach(fn=>fn('SIGNED_OUT',null)); return {}; },
  },
  rpc: async (method, input) => {
    if (method === 'registration_settings') return { data: settings };
    if (method === 'auth_messaging_overview') {
      if (portal !== 'director') return { error: { code: 'PT403' } };
      const base = { enabled:true, recipient_hour:3,recipient_day:5,actor_hour:3,actor_day:5,ip_hour:5,ip_day:15,
        global_hour:30,global_day:90,global_month:2700,dayUsed:4,monthUsed:6,providerDayUsed:4,providerMonthUsed:6,
        hourUsed:1,monthReservedMinor:0,statuses:{delivered:1},history:[],monthlyHistory:[] };
      return { data:{ enrollmentEnabled:false, channels:[{ ...base, channel:'email',ip_hour:null,ip_day:null },{ ...base, channel:'whatsapp' }],
        audit:[],blocks:[],alerts:[],recentDeliveries:[] } };
    }
    if (method === 'set_auth_messaging_limits') {
      mock.calls.push(['save-auth-settings',input]);
      return { data:null };
    }
    if (method === 'registration_state') return { data: { stage: mock.stage, email: user.email, name: 'Google QA',
      google: phase.startsWith('google'), phone: mock.phone, attemptsLeft: 5,
      canSetPassword: true, passwordIsSet: mock.passwordSet,
      expiresAt: mock.sent ? new Date(Date.now()+300000).toISOString() : null,
      resendAt: mock.sent ? new Date(Date.now()+60000).toISOString() : null,
      completedAt: mock.stage === 'complete' && !portal ? new Date().toISOString() : null,
      emailVerified: true, phoneVerified: mock.stage === 'complete' } };
    if (method === 'save_registration_details') {
      mock.calls.push(['details',input]); mock.phone = input.phone; mock.stage = 'phone'; return { data: { stage: 'phone' } };
    }
    if (method === 'seller_portal_has_access') return { data: portal === 'seller' };
    return { data: [] };
  },
  functions: { invoke: async (name, { body }) => {
    mock.calls.push([body.action,body]);
    if (body.action === 'password') mock.passwordSet = true;
    if (body.action === 'send') mock.sent = true;
    if (body.action === 'verify' && body.code === '823456') mock.stage = 'complete';
    return { data: {} };
  } },
  from: query,
  channel: () => ({ on() { return this; }, subscribe() { return this; }, unsubscribe() {} }),
  removeChannel: async () => {},
  storage: { from: () => ({ getPublicUrl: () => ({ data: {} }), createSignedUrl: async () => ({ data: {} }) }) },
};
'''
HTML = r'''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="js/registration.css"><link rel="stylesheet" href="js/legal.css">
<div id="furgo-sync-status" hidden></div><div id="app"></div>
<script type="module">
import { mock } from './js/supabase.js';
const otherUser = { id: '20000000-0000-4000-8000-000000000000', email: 'other@example.test' };
const phase = new URL(location.href).searchParams.get('phase') || 'email';
const root = document.querySelector('#app');
const assert = (condition, message) => { if (!condition) throw Error(message); };
const step = async (selector, message = selector) => {
  for (let count = 0; count < 100; count++) {
    const element = root.querySelector(selector);
    if (element) return element;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  throw Error('Missing ' + message + ' at ' + location.hash + ': ' + root.textContent.slice(0,130));
};
const assertFits = () => assert(document.documentElement.scrollWidth <= innerWidth+1, 'Screen overflows viewport');
const assertAuthHeading = () => {
  const heading = root.querySelector('.registration-card h1[tabindex="-1"]');
  assert(heading, 'Authentication heading retains programmatic focus target');
  heading.focus({ preventScroll: true });
  assert(document.activeElement === heading && getComputedStyle(heading).outlineStyle === 'none',
    'non-interactive authentication heading is focused without an outline');
};
const submit = (form) => form.requestSubmit();
const hash = 'a'.repeat(56);
const challenges = new Map();
let nextChallenge = 0;
window.turnstile = {
  ready: (onReady) => onReady(),
  render: (_container, options) => {
    if (options.sitekey !== '1x00000000000000000000AA') throw Error('Expected the official test site key');
    const id = ++nextChallenge;
    challenges.set(id, options);
    queueMicrotask(() => options.callback('captcha-fixture'));
    return id;
  },
  reset: (id) => queueMicrotask(() => challenges.get(id)?.callback('captcha-fixture')),
  remove: (id) => challenges.delete(id),
};
history.replaceState(null, '', ['link-isolated','link-expired','link-reused'].includes(phase) ? '#auth-link?type=email&token_hash=' + hash
  : phase === 'link-invalid' ? '#auth-link?type=email&token_hash=bad'
  : ['google','google-existing','google-resume','google-paused','google-email-fallback'].includes(phase) ? '#auth-callback'
  : phase === 'admin-auth' ? '#admin-home-mvp' : ['portal','recovery','google-login'].includes(phase) ? '#login' : phase === 'resume' ? '#home' : '#register');
try {
  if (phase !== 'legal' && !phase.startsWith('visual-')) await import('./js/app.js');
  if (phase.startsWith('visual-')) {
    const { registrationView } = await import('./js/pages/register.js');
    const visualScreen = phase.slice('visual-'.length);
    const screen = visualScreen === 'verified' ? 'details' : visualScreen;
    const visualState = { email:'ready@example.test', name:'Furgo Customer', phone:'+60123456789',
      expiresAt:new Date(Date.now()+300000).toISOString(), resendAt:new Date(Date.now()+60000).toISOString(), attemptsLeft:5 };
    const visualSettings = { enabled:true, policyPublished:true, termsVersion:'1.0', privacyPolicyVersion:'1.0',
      termsEffectiveDate:'2020-01-01', termsUpdatedDate:'2020-01-01',
      privacyEffectiveDate:'2020-01-01', privacyUpdatedDate:'2020-01-01' };
    root.innerHTML = registrationView(screen, { settings:visualSettings, state:visualState,
      memo:{ email:'ready@example.test', sentAt:Date.now() }, linkType:'email' });
    if (visualScreen === 'verified') {
      const message = root.querySelector('[data-registration-feedback]');
      message.textContent = 'Email verified. Complete your profile here, or return to your original registration tab if it is open.';
      message.hidden = false;
      message.classList.add('registration-feedback-success');
    }
    assert(root.querySelector('h1'), 'visual scene has a heading');
  } else if (phase === 'legal') {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'border:0;display:block;width:100%;height:760px';
    const loaded = () => new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    let ready = loaded();
    frame.src = 'index.html#terms?lang=ms&version=1.0&section=13';
    root.append(frame);
    await ready;
    const doc = () => frame.contentDocument;
    const wait = async (selector) => {
      for (let count = 0; count < 80; count++) {
        if (doc().querySelector(selector)) return doc().querySelector(selector);
        await new Promise(resolve => setTimeout(resolve, 30));
      }
      throw Error('Missing public page ' + selector);
    };
    await wait('.legal-page[lang=ms]');
    assert(doc().querySelector('h1').textContent === 'Terma Perkhidmatan', 'direct Bahasa Melayu Terms URL');
    assert(doc().querySelectorAll('.legal-contents li').length === 23, 'all Terms sections');
    assert([...doc().querySelectorAll('time')].every(value => value.dateTime === '2026-12-05'),
      'Malay Terms shows confirmed dates');
    assert(doc().querySelector('#legal-section-13').textContent.includes('Local Finder'), 'deep link');
    assert(doc().activeElement.id === 'legal-section-13', 'deep link moves keyboard focus');
    assert(!frame.contentWindow.performance.getEntriesByType('resource').some(entry => entry.name.endsWith('/js/app.js')),
      'direct public route does not import Supabase app');
    assert(doc().documentElement.scrollWidth <= frame.contentWindow.innerWidth + 1, 'legal page overflows');
    doc().querySelector('.legal-languages a[lang=en]').click();
    await wait('.legal-page[lang=en]');
    assert(doc().querySelector('h1').textContent === 'Terms of Service', 'language switch');
    assert([...doc().querySelectorAll('time')].every(value => value.dateTime === '2026-12-05'),
      'English Terms shows confirmed dates');
    assert(doc().querySelector('section[aria-labelledby=legal-section-13]').textContent.includes(
      'Information is based on community contributions and public sources. Contact us for any concerns or corrections.'
    ), 'approved Local Finder disclaimer');
    doc().querySelector('footer a[href="#privacy"]').click();
    await wait('.legal-page[data-policy=privacy] h2#legal-section-17');
    assert(doc().querySelector('h1').textContent === 'Privacy Policy', 'policy footer navigation');
    assert(doc().querySelectorAll('.legal-contents li').length === 17, 'all Privacy sections');
    assert([...doc().querySelectorAll('time')].every(value => value.dateTime === '2026-12-05'),
      'English Privacy shows confirmed dates');
    assert(doc().querySelector('a[href="mailto:support@furgo.app"]').textContent === 'support@furgo.app', 'email link');
    assert(doc().querySelector('a[href="tel:+60143618699"]').textContent === '+6014-361 8699', 'phone link');
    assert(doc().querySelector('footer .legal-company').textContent === '© 2026 Furgo Tech Sdn. Bhd.202601041959 (1704054-K)All rights reserved.', 'confirmed footer identity');
    const { legalCompany } = await frame.contentWindow.eval("import('./js/legal-content.js')");
    legalCompany.ssmRegistrationNumber = 'synthetic-registration-fixture';
    doc().querySelector('.legal-languages a[lang=ms]').click();
    await wait('.legal-page[lang=ms]');
    assert([...doc().querySelectorAll('time')].every(value => value.dateTime === '2026-12-05'),
      'Malay Privacy shows confirmed dates');
    assert(doc().querySelector('footer .legal-company').textContent.includes('synthetic-registration-fixture'),
      'configured SSM number renders with the company name');
    doc().querySelector('.legal-languages a[lang=en]').click();
    await wait('.legal-page[lang=en]');
    assert(doc().querySelectorAll('time').length === 2 && !doc().querySelector('.legal-preview'), 'published dates show without a future preview');
    doc().querySelector('.legal-contents a[href$="section=17"]').click();
    for (let count = 0; count < 50 && doc().activeElement.id !== 'legal-section-17'; count++) {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    assert(doc().activeElement.id === 'legal-section-17', 'contents link');
    ready = loaded();
    frame.contentWindow.location.reload();
    await ready;
    await wait('.legal-page[data-policy=privacy] h2#legal-section-17');
    assert(frame.contentWindow.location.hash === '#privacy?section=17', 'refresh preserves legal URL');
  } else if (phase === 'hold') {
    const details = await step('[data-registration-form=details]');
    assert(details.elements.terms.disabled && details.querySelector('button[type=submit]').disabled,
      'unpublished policies prevent acceptance even when the server reports a version pair');
  } else if (phase === 'paused' || phase === 'google-paused') {
    await step('h1');
    await new Promise(resolve => setTimeout(resolve, 80));
    assert(!root.querySelector('[data-registration-form=email], [data-registration-google]'), 'new enrollment stays closed');
    if (phase === 'google-paused') {
      assert(mock.session?.user && location.hash === '#register-details', 'paused OAuth still returns an Auth session');
      assertAuthHeading();
      location.hash = '#home';
      await new Promise(resolve => setTimeout(resolve, 80));
      assert(location.hash === '#register-details' && !root.querySelector('[data-registration-form=details]'),
        'paused Google callback cannot reach the customer home or save details');
      const back = await step('[data-registration-action="return-login"]');
      back.click();
      const login = await step('[data-auth-form=login]');
      assert(location.hash === '#login' && !mock.session && mock.calls.some(call => call[0] === 'signout'),
        'return to login clears the incomplete Auth session');
      login.elements.identifier.value = otherUser.email;
      login.elements.password.value = 'Another valid password 12#';
      submit(login);
      for (let count = 0; count < 80 && location.hash !== '#home'; count++) await new Promise(resolve => setTimeout(resolve, 25));
      assert(mock.session?.user.id === otherUser.id && location.hash === '#home'
        && mock.calls.some(call => call[0] === 'login' && call[1].email === otherUser.email
          && !call[1].options.captchaToken),
        'a different completed account signs in without CAPTCHA after session cleanup');
    } else {
      assertAuthHeading();
      (await step('[data-registration-action="return-login"]')).click();
      await step('[data-auth-form=login]');
      assert(location.hash === '#login' && !mock.calls.some(call => call[0] === 'signout'),
        'return to login without an Auth session does not request sign-out');
    }
  } else if (phase === 'google-email-fallback') {
    const link = await step('a.registration-primary[href="#login?verify=mailbox"]');
    assert(root.querySelector('h1').textContent === 'Continue With Your Email' && !mock.session,
      'provider rejection offers email fallback while enrollment is closed');
    link.click();
    await step('[data-email-sign-in]');
  } else if (phase === 'google-login') {
    const google = await step('[data-registration-google]');
    await new Promise(resolve => setTimeout(resolve, 40));
    google.click();
    assert(mock.calls.some(call => call[0] === 'oauth' && call[1].provider === 'google' && call[1].options.scopes === 'openid' &&
      call[1].options.redirectTo.endsWith('#auth-callback')), 'login uses the shared Google callback');
    assert(!root.querySelector('[data-email-sign-in]'), 'regular login does not offer magic link sign-in');
    location.hash = '#login?verify=mailbox';
    await step('[data-email-sign-in]');
    const login = root.querySelector('[data-auth-form=login]');
    login.elements.identifier.value = 'ready@example.test';
    login.querySelector('[data-email-sign-in]').click();
    await new Promise(resolve => setTimeout(resolve, 30));
    assert(mock.calls.some(call => call[0] === 'email' && call[2].shouldCreateUser === false &&
      !call[2].captchaToken), 'mailbox link uses no CAPTCHA and existing accounts only');
  } else if (phase === 'admin-auth') {
    const title = await step('h1');
    if (mock.portal === 'director') {
      assert(title.textContent === 'Manage App', 'existing management page renamed');
      await step('[data-admin-auth-settings]:not([hidden])');
      assert([...root.querySelectorAll('[data-auth-tab]')].map(button => button.textContent).join(',') ===
        'Overview,Email,WhatsApp,Security', 'four authentication tabs');
      root.querySelector('[data-auth-tab=Email]').click();
      const form = await step('[data-auth-limits=email]');
      assert(!form.elements.ip_hour && !form.elements.ip_day, 'Email has no custom IP controls');
      assert(root.textContent.includes('expire after 60 minutes'), 'Email displays the unified native expiry');
      form.elements.global_hour.value = '29';
      submit(form);
      for (let count = 0; count < 80 && !mock.calls.some(call => call[0] === 'save-auth-settings'); count++) {
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      assert(mock.calls.some(call => call[0] === 'save-auth-settings' && call[1].next_limits.global_hour === 29
        && !Object.hasOwn(call[1].next_limits,'ip_hour') && !Object.hasOwn(call[1].next_limits,'ip_day')), 'Director save sends only supported email settings');
      root.querySelector('[data-auth-tab=WhatsApp]').click();
      const whatsApp = await step('[data-auth-limits=whatsapp]');
      assert(whatsApp.elements.ip_hour.value === '5' && whatsApp.elements.ip_day.value === '15', 'WhatsApp IP settings are unchanged');
      root.querySelector('[data-auth-tab=Security]').click();
      assert((await step('[data-auth-pause] button')).disabled, 'registration remains paused');
      await step('form[data-coming-soon-image-form]');
    } else {
      assert(!root.querySelector('[data-admin-auth-settings]:not([hidden])'), 'Manager cannot view Authentication Settings');
    }
  } else if (phase === 'portal') {
    const login = await step('[data-auth-form=login]');
    assert(root.querySelectorAll('footer .legal-links a').length === 2, 'login footer links');
    login.elements.identifier.value = 'role@example.test';
    login.elements.password.value = 'Login QA 985#';
    await new Promise(resolve => setTimeout(resolve, 40));
    const expectedHash = mock.portal === 'seller' ? '#seller-portal' : mock.portal === 'supplier' ? '#store'
      : mock.portal === 'driver' ? '#driver' : mock.portal === 'customer' ? '#home' : '#admin';
    submit(login);
    for (let count = 0; count < 100 && location.hash !== expectedHash; count++) {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    assert(location.hash === expectedHash, 'portal login route ' + location.hash);
    assert(mock.calls.some(call => call[0] === 'login' && !call[1].options.captchaToken), 'portal login needs no CAPTCHA');
    assert(JSON.parse(sessionStorage.getItem('furgo-demo-user-profile') || '{}').email === mock.session.user.email,
      'all portal account snapshots prefer current Auth email over stale profile email');
    if (mock.portal === 'customer') {
      location.hash = '#change-password';
      const change = await step('[data-change-password-form]');
      change.elements.currentPassword.value = 'Login QA 985#';
      change.elements.newPassword.value = change.elements.confirmPassword.value = 'Changed QA 958#';
      submit(change);
      await step('[data-password-feedback].visible, [data-change-password-form] .form-feedback.visible');
      for (let count = 0; count < 100 && !mock.calls.some(call => call[0] === 'password'); count++) {
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      assert(!mock.calls.filter(call => call[0] === 'login').at(-1)[1].options.captchaToken
        && mock.calls.some(call => call[0] === 'password' && call[1].password === 'Changed QA 958#'),
        'password change reauthenticates without CAPTCHA before updating');
      location.hash = '#home';
      const terms = await step('footer .legal-links a[href="#terms"]');
      assert(root.querySelectorAll('footer .legal-links').length === 1, 'customer footer appears once');
      terms.click();
      await step('.legal-page[data-policy=terms]');
      assert(mock.session?.user && location.hash === '#terms', 'signed-in customer can read the policy');
    }
  } else if (phase === 'recovery') {
    const login = await step('[data-auth-form=login]');
    login.querySelector('[data-forgot]').click();
    assert(login.querySelector('#login-email-error').textContent.includes('valid email address'), 'recovery field error stays below email');
    login.elements.identifier.value = 'ready@example.test';
    await new Promise(resolve => setTimeout(resolve, 40));
    login.querySelector('[data-forgot]').click();
    const recoveryFeedback = await step('.form-feedback.visible');
    assert(recoveryFeedback.textContent === 'If an account exists with this email address, you will receive a password reset email shortly.',
      'recovery does not disclose account existence');
    assert(mock.calls.some(call => call[0] === 'recovery' && call[2].redirectTo.endsWith('#auth-reset')), 'recovery email flow');
    location.hash = '#auth-link?type=recovery&token_hash=' + hash;
    submit(await step('[data-registration-form=link]'));
    const reset = await step('[data-registration-form=reset]');
    assertAuthHeading();
    reset.elements.password.value = reset.elements['confirm-password'].value = 'Password QA 999#';
    await new Promise(resolve => setTimeout(resolve, 30));
    submit(reset);
    await new Promise(resolve => setTimeout(resolve, 80));
    assert(location.hash === '#home', 'reset preserves the authenticated session');
    assert(mock.calls.some(call => call[0] === 'reset-password' && !call[1].captchaToken), 'password recovery needs no CAPTCHA');
  } else if (phase === 'resume' || phase === 'google-resume') {
    await step('[data-registration-form=verify-phone]');
    assert(location.hash === '#register-phone' && root.textContent.includes('+60123456789'), 'stored session restores step 3');
    location.hash = '#privacy';
    await step('.legal-page[data-policy=privacy]');
    assert(location.hash === '#privacy', 'incomplete signup can open a public policy');
  } else if (['wait-same','wait-mismatch','wait-invalid'].includes(phase)) {
    const entry = await step('[data-registration-form=email]');
    entry.elements.email.value = 'ready@example.test';
    submit(entry);
    await step('[data-registration-form=resend-email]');
    assert(root.querySelector('.registration-email-waiting') && root.textContent.includes('ready@example.test'), 'waiting screen shows submitted email');
    assert(root.querySelector('[data-registration-cooldown]').disabled, 'resend cooldown remains active');
    mock.session = { user: phase === 'wait-mismatch' ? mock.otherUser : mock.testUser };
    if (phase === 'wait-invalid') mock.stage = 'unverified';
    mock.emitAuth();
    await new Promise(resolve => setTimeout(resolve, 100));
    if (phase === 'wait-mismatch') {
      assert(location.hash === '#register-email' && root.textContent.includes('different account'), 'mismatched Auth account cannot advance');
      mock.session = { user: mock.testUser }; mock.emitAuth();
    } else if (phase === 'wait-invalid') {
      assert(location.hash === '#register-email', 'Auth session without verified registration state cannot advance');
      mock.stage = 'details'; window.dispatchEvent(new Event('focus'));
    }
    await step('[data-registration-form=details]');
    assert(location.hash === '#register-details', 'verified matching Auth session advances original tab');
    assert(root.querySelector('.registration-feedback-success')?.textContent.startsWith('Email verified.'),
      'verified waiting tab shows a green success notice');
    mock.emitAuth();
    await new Promise(resolve => setTimeout(resolve, 30));
    assert(location.hash === '#register-details' && mock.listenerCount === 1 &&
      mock.calls.filter(call => call[0] === 'email').length === 1,
      'repeated events do not leave duplicate waiting listeners or send another email');
  } else if (['link-isolated','link-expired','link-reused','link-invalid'].includes(phase)) {
    if (phase === 'link-invalid') {
      await step('.registration-feedback:not([hidden])');
      assert(!root.querySelector('[data-registration-form=link]') && !root.querySelector('.registration-feedback-success'),
        'invalid link cannot be submitted or shown as success');
    } else {
      const link = await step('[data-registration-form=link]');
      submit(link);
      if (phase === 'link-isolated') {
        await step('[data-registration-form=details]');
        assert(location.hash === '#register-details' && root.textContent.includes('Email verified'), 'isolated browser continues from authenticated link');
      } else {
        await step('.registration-feedback:not([hidden])');
        assert(root.textContent.includes('expired or is invalid'), 'expired or reused link gives a safe message');
      }
    }
  } else if (phase === 'google-existing') {
    await new Promise(resolve => setTimeout(resolve, 80));
    assert(location.hash === '#home', 'existing Google customer reaches normal home');
  } else {
    if (phase === 'email') {
      const entry = await step('[data-registration-form=email]');
      assert(root.querySelector('h1').textContent === 'Create Your Account' && root.querySelectorAll('footer .legal-links a').length === 2, 'sign-up footer links');
      const shell = root.querySelector('.registration-shell');
      const card = root.querySelector('.registration-card');
      const heading = card.querySelector('h1');
      const google = card.querySelector('.furgo-google-button');
      const primary = entry.querySelector('.registration-primary');
      assert(card.querySelector('.registration-logo').getBoundingClientRect().width === 60 &&
        card.querySelector('.registration-logo').getAttribute('src') === 'Image/Icon/Logo.png', 'original logo is 60px wide');
      const beta = card.querySelector('.furgo-beta-badge');
      assert(getComputedStyle(beta).backgroundColor === 'rgb(254, 120, 1)' &&
        getComputedStyle(beta).color === 'rgb(255, 255, 255)' &&
        getComputedStyle(beta).borderTopLeftRadius === '999px' &&
        getComputedStyle(beta).fontSize === '9px' &&
        getComputedStyle(beta).paddingLeft === '8px' &&
        getComputedStyle(beta.parentElement).paddingTop === '12px' &&
        Number.parseInt(getComputedStyle(beta).fontWeight, 10) >= 700, 'registration BETA badge is an orange white-text pill');
      const loginProbe = document.createElement('main');
      loginProbe.className = 'auth-shell'; document.body.append(loginProbe);
      const loginBackground = getComputedStyle(loginProbe).backgroundColor;
      loginProbe.remove();
      assert(getComputedStyle(shell).backgroundColor === loginBackground &&
        getComputedStyle(card).borderTopStyle === 'none' && getComputedStyle(card).boxShadow === 'none' &&
        getComputedStyle(heading).textAlign === 'left' && getComputedStyle(heading, '::after').backgroundColor === 'rgb(254, 120, 1)',
        'registration matches Login background and uses a borderless, left-aligned layout: ' + JSON.stringify({
          shell:getComputedStyle(shell).backgroundColor, login:loginBackground,
          border:getComputedStyle(card).borderTopStyle, shadow:getComputedStyle(card).boxShadow,
          align:getComputedStyle(heading).textAlign, accent:getComputedStyle(heading, '::after').backgroundColor }));
      assert(getComputedStyle(entry.elements.email).borderTopStyle === 'none' &&
        getComputedStyle(entry.elements.email).borderBottomStyle === 'solid' &&
        getComputedStyle(google).backgroundColor === 'rgb(238, 234, 230)' &&
        getComputedStyle(google).borderTopWidth === '0px' &&
        getComputedStyle(google).borderTopLeftRadius === getComputedStyle(primary).borderTopLeftRadius &&
        google.getBoundingClientRect().height === primary.getBoundingClientRect().height,
        'underline field and gray Google button match the primary control dimensions');
      entry.elements.email.style.transition = 'none';
      entry.elements.email.focus();
      assert(getComputedStyle(entry.elements.email).borderBottomColor === 'rgb(254, 120, 1)',
        'field focus is visible: ' + getComputedStyle(entry.elements.email).borderBottomColor);
      assert(root.querySelector('.legal-notice a').compareDocumentPosition(entry) & Node.DOCUMENT_POSITION_FOLLOWING,
        'privacy notice precedes account data collection');
      assertFits();
      root.querySelector('[data-registration-google]').click();
      await new Promise(resolve => setTimeout(resolve, 10));
      assert(mock.calls.some(call => call[0] === 'oauth' && call[1].options.redirectTo.endsWith('#auth-callback')), 'Google callback wiring');
      entry.elements.email.value = 'ready@example.test';
      submit(entry);
      await step('[data-registration-form=resend-email]');
      assert(root.querySelector('h1').textContent === 'Check Your Email', 'dedicated email screen');
      assert(root.textContent.includes('ready@example.test') && root.querySelector('[data-registration-cooldown]').disabled, 'destination and cooldown');
      const actions = root.querySelector('.registration-email-actions');
      const resend = actions.querySelector('[data-registration-cooldown]');
      const changeEmail = actions.querySelector('[data-registration-action="change-email"]');
      assert(actions && Math.abs(resend.getBoundingClientRect().x + resend.getBoundingClientRect().width / 2 -
        changeEmail.getBoundingClientRect().x - changeEmail.getBoundingClientRect().width / 2) < 1,
        'email actions stay centered during the resend countdown');
      assertFits();
      assert(JSON.parse(localStorage.getItem('furgo-registration-email')).email === 'ready@example.test', 'resume after browser closure');
      assert(root.querySelector('[data-registration-mail-app]').href, 'mail app fallback');
      location.hash = '#auth-link?type=email&token_hash=' + hash;
      submit(await step('[data-registration-form=link]'));
    }
    const details = await step('[data-registration-form=details]');
    if (phase === 'email') assert(root.querySelector('.registration-feedback-success')?.textContent.includes('Email verified.'),
      'verified email uses the success notice');
    assertAuthHeading();
    assert(root.querySelector('#registration-verified-email').readOnly && root.querySelector('#registration-verified-email').value === 'ready@example.test', 'verified email');
    assert(root.querySelector('[aria-current=step]').textContent.includes('Details'), 'step indicator');
    const consentLinks = [...root.querySelectorAll('.registration-terms a')];
    assert(consentLinks.every(link => link.target === '_blank') &&
      consentLinks.map(link => link.hash).join() === '#terms?version=1.0,#privacy?version=1.0', 'versioned policy links open a new tab');
    assert(root.querySelector('label[for=registration-accept]').textContent ===
      'I agree to the Terms of Service and acknowledge that I have read the Privacy Policy.', 'approved acceptance wording');
    assertFits();
    assert(Boolean(details.elements.password), 'new Email and Google registrations require a password');
    details.elements.name.value = 'Furgo Customer';
    details.elements.phone.value = '012 345 6789';
    const create = details.querySelector('button[type=submit]');
    assert(!details.elements.terms.checked && create.disabled, 'unchecked consent blocks submission');
    if (phase === 'email' || phase === 'google') {
      details.elements.password.value = 'Good password 92#';
      details.elements['confirm-password'].value = 'Different password 95#';
      details.elements['confirm-password'].dispatchEvent(new Event('input', { bubbles: true }));
      assert(root.querySelector('#confirm-password-error').textContent.includes('do not match'), 'matching validation');
      details.elements['confirm-password'].value = details.elements.password.value;
      details.querySelector('[data-registration-show]').click();
      assert(details.elements.password.type === 'text', 'password visibility');
    }
    consentLinks[0].click();
    consentLinks[1].click();
    assert(details.elements.name.value === 'Furgo Customer' && details.elements.phone.value === '012 345 6789' &&
      location.hash === '#register-details', 'opening policies preserves the original form and route');
    assert(create.disabled && !mock.calls.some(call => call[0] === 'details'), 'no automatic acceptance');
    details.elements.terms.click();
    assert(!details.elements.ageConfirmation.checked && create.disabled, 'unchecked age blocks registration');
    assert(details.elements.ageConfirmation.labels[0].textContent === 'I confirm that I am 18 years of age or older.', 'age wording');
    details.elements.ageConfirmation.click();
    assert(!create.disabled, 'valid checked form enables Create Account');
    create.click();
    const verify = await step('[data-registration-form=verify-phone]');
    assert(!root.querySelector('.registration-mark-whatsapp'), 'phone screen has no standalone WhatsApp icon');
    assert(mock.calls.some(call => call[0] === 'password' && call[1].password === 'Good password 92#'),
      'password setup precedes registration details for Email and Google');
    assert(mock.calls.some(call => call[0] === 'details' && call[1].accepted === true &&
      call[1].confirmed_age_18 === true && call[1].accepted_terms_version === '1.0' && call[1].acknowledged_privacy_policy_version === '1.0'),
      'both versions sent explicitly');
    assert(mock.calls.some(call => call[0] === 'send' && !call[1].captchaToken), 'step 2 requests WhatsApp OTP without CAPTCHA');
    assert(root.querySelector('[data-registration-cooldown]').disabled, 'phone resend cooldown');
    assertFits();
    location.hash = '#home';
    await new Promise(resolve => setTimeout(resolve, 60));
    await step('[data-registration-form=verify-phone]');
    assert(location.hash === '#register-phone', 'incomplete registration is routed back on navigation');
    const codeForm = root.querySelector('[data-registration-form=verify-phone]');
    assert(codeForm.elements.code.autocomplete === 'one-time-code', 'autofill hint');
    const paste = new Event('paste', { bubbles:true, cancelable:true });
    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => '823 456' } });
    codeForm.elements.code.dispatchEvent(paste);
    assert(codeForm.elements.code.value === '823456', 'full-code paste');
    submit(codeForm);
    await step('.registration-verification-summary');
    assert(root.querySelector('h1').textContent === 'Welcome to Furgo!' && root.querySelector('a[href="#home"]'), 'welcome and customer home');
    assert(!root.querySelector('.registration-mark-check') && root.querySelectorAll('.registration-verified').length === 2,
      'welcome removes only the standalone checkmark and keeps both verification badges');
    const success = root.querySelector('.registration-success');
    const centered = (element) => Math.abs(element.getBoundingClientRect().x + element.getBoundingClientRect().width / 2 -
      success.querySelector('.registration-card').getBoundingClientRect().x -
      success.querySelector('.registration-card').getBoundingClientRect().width / 2) < 1;
    assert(success && centered(success.querySelector('.registration-logo')) && centered(success.querySelector('h1')) &&
      centered(success.querySelector('.furgo-beta-badge')) && centered(success.querySelector('.registration-primary')) &&
      getComputedStyle(success.querySelector('.registration-verification-summary')).justifyContent === 'center' &&
      success.querySelector('.registration-primary').getBoundingClientRect().width ===
        success.querySelector('.registration-card').getBoundingClientRect().width,
      'welcome logo, heading, badges, full-width button, and BETA badge are centered');
    assertFits();
    if (phase === 'email') assert(mock.calls.find(call => call[0] === 'link')[1].type === 'email', 'cross-device link accepts token hash');
  }
  const result = document.createElement('pre');
  assert(challenges.size === 0, 'Turnstile script and widget stay unused while CAPTCHA is disabled');
  result.id = 'result'; result.textContent = 'PASS ' + (mock.portal || phase) + ' at ' + innerWidth;
  if (!phase.startsWith('visual-')) document.body.append(result);
} catch (error) {
  const result = document.createElement('pre');
  result.id = 'result'; result.textContent = 'FAIL ' + error.stack;
  document.body.append(result);
}
</script>'''


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


class FixtureServer(ThreadingHTTPServer):
    request_queue_size = 128


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--chrome', default=CHROME)
    parser.add_argument('--webkit', help='Optional WKWebView runner taking URL, width, height')
    parser.add_argument('--case', help='Run only the selected phase')
    parser.add_argument('--screenshots-only', help='Capture the six registration screens without rerunning tests')
    options = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='furgo-registration-browser-') as temporary:
        folder = Path(temporary) / 'furgo'
        folder.mkdir()
        shutil.copytree(ROOT/'js', folder/'js')
        shutil.copyfile(ROOT/'styles.css', folder/'styles.css')
        # Preserve the production bootstrap while isolating this static fixture from CDN traffic.
        index = (ROOT/'index.html').read_text()
        (folder/'index.html').write_text(''.join(line for line in index.splitlines(keepends=True)
            if 'https://unpkg.com/leaflet@' not in line))
        content = folder/'js/legal-content.js'
        content.write_text(content.read_text() + '''
const fixturePhase = new URL(location.href).searchParams.get('phase');
if (fixturePhase && !['hold','legal'].includes(fixturePhase)) {
  // Synthetic dates for registration tests only, never shipped.
  for (const policy of Object.values(policies)) {
    const version = policy.releases[policy.currentVersion];
    version.effectiveDate = version.updatedDate = '2020-01-01';
    version.published = true;
  }
}
''')
        (folder/'Image').symlink_to(ROOT/'Image', target_is_directory=True)
        (folder/'js/supabase.js').write_text(MOCK)
        (folder/'test.html').write_text(HTML)
        (folder/'viewport.html').write_text('''<!doctype html><meta charset="utf-8"><iframe style="display:block;border:0;height:850px"></iframe>
<script>
const args = new URLSearchParams(location.search);
const frame = document.querySelector('iframe');
frame.style.width = args.get('width') + 'px';
frame.addEventListener('load', () => {
  const copy = () => {
    const result = frame.contentDocument.querySelector('#result');
    if (result && !document.querySelector('#result')) document.body.append(result.cloneNode(true));
  };
  copy();
  new MutationObserver(copy).observe(frame.contentDocument.body, { childList: true, subtree: true });
});
frame.src = 'test.html' + location.search;
</script>''')
        with FixtureServer(('127.0.0.1', 0), partial(QuietHandler, directory=temporary)) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            base = f'http://127.0.0.1:{server.server_port}/furgo/test.html'
            cases = [(1280,'email'), (768,'email'), (390,'email'), (320,'google'), (390,'resume'), (390,'recovery'), (1280,'google-existing'),
                     (390,'paused'), (390,'google-login'), (390,'google-resume'), (390,'google-paused'), (390,'google-email-fallback')]
            cases.extend((390, phase) for phase in ('wait-same','wait-mismatch','wait-invalid','link-isolated','link-expired','link-reused','link-invalid'))
            cases.extend((1280, f'admin-auth&portal={role}') for role in ('director','manager'))
            cases.extend((1280, f'portal&portal={role}') for role in ('customer','director','manager','executive','supplier','seller','driver'))
            cases.extend((width, 'legal') for width in (320,390,768,1280))
            cases.append((390, 'hold'))
            if options.screenshots_only:
                cases = []
            if options.case:
                cases = [(width, phase) for width, phase in cases if phase.split('&')[0] == options.case]
                if not cases:
                    parser.error('Unknown test phase')
            failures = []
            for index, (width, phase) in enumerate(cases):
                url = f"{base.replace('test.html','viewport.html')}?phase={phase}&width={width}"
                command = [options.chrome,'--headless','--no-sandbox','--disable-gpu','--disable-background-networking',
                           '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
                           '--virtual-time-budget=8000',f'--window-size={max(500,width)},900',
                           f'--user-data-dir={folder / str(index)}','--dump-dom',url]
                try:
                    result = subprocess.run(command, capture_output=True, text=True, timeout=35)
                except subprocess.TimeoutExpired:
                    print(f'Chrome timed out for {phase} at {width}')
                    failures.append((phase, width))
                    continue
                outcome = result.stdout.split('<pre id="result">')[-1].split('</pre>')[0] if '<pre id="result">' in result.stdout else ''
                print(f'Chrome {phase} at {width}:', outcome or result.stderr[-1000:])
                if result.returncode or not outcome.startswith('PASS'):
                    failures.append((phase, width))
            if options.screenshots_only:
                output = Path(options.screenshots_only)
                output.mkdir(parents=True, exist_ok=True)
                for screen in ('entry','email','details','phone','success','link','verified'):
                    path = output / f'{screen}-desktop.png'
                    command = [options.chrome,'--headless','--no-sandbox','--disable-gpu','--disable-background-networking',
                               '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
                               '--virtual-time-budget=1600','--window-size=1280,900',
                               f'--user-data-dir={folder / ("visual-" + screen)}',f'--screenshot={path}',
                               f'{base}?phase=visual-{screen}']
                    result = subprocess.run(command, capture_output=True, text=True, timeout=20)
                    if result.returncode or not path.exists(): failures.append((screen,1280))
                    else: print(path)
                    mobile = output / f'{screen}-mobile.png'
                    command[-2] = f'--screenshot={mobile}'
                    command[-1] = f'{base.replace("test.html","viewport.html")}?phase=visual-{screen}&width=390'
                    command[command.index('--window-size=1280,900')] = '--window-size=500,900'
                    result = subprocess.run(command, capture_output=True, text=True, timeout=20)
                    if result.returncode or not mobile.exists(): failures.append((screen,390))
                    else: print(mobile)
            if options.webkit:
                for width, phase in [(390,'email'), (320,'google'), (320,'legal'), (390,'legal')]:
                    if options.case and phase != options.case:
                        continue
                    result = subprocess.run([options.webkit, f'{base}?phase={phase}', str(width), '800'],
                                            capture_output=True, text=True, timeout=28)
                    print(f'WebKit {phase} at {width}:', result.stdout.strip() or result.stderr[-1000:])
                    if result.returncode or 'PASS' not in result.stdout:
                        failures.append((phase, width))
            server.shutdown()
            if failures:
                raise SystemExit(1)


if __name__ == '__main__':
    main()
