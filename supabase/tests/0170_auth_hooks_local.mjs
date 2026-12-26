import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { authEmails, dispatchUsageAlerts, resendDeliveryWebhook, sendAuthEmail } from '../functions/_shared/registration-email.mjs';
import { metaWebhook, sendWhatsApp } from '../functions/_shared/registration-whatsapp.mjs';
import { forwardRegistration } from '../../tools/furgo-auth-ingress.mjs';
import { signRegistrationIngress, verifiedRegistrationIp } from '../functions/_shared/registration-ingress.mjs';
import { registrationRequest } from '../functions/_shared/registration-request.mjs';
import { openOtp, otpBinding, readAuthHook } from '../functions/_shared/registration-security.mjs';

const signingKey = Buffer.alloc(32, 41);
const phone = '+60123456789';
const actor = '10000000-0000-4000-8000-000000000000';
const hash = 'a'.repeat(56);
const nativeOtp = '83451223';
const envValues = {
  SUPABASE_URL: 'https://local.example.test',
  SUPABASE_ANON_KEY: 'synthetic-anon',
  SUPABASE_SERVICE_ROLE_KEY: 'synthetic-service',
  FURGO_SMS_HOOK_SECRET: `v1,whsec_${signingKey.toString('base64')}`,
  FURGO_EMAIL_HOOK_SECRET: `v1,whsec_${signingKey.toString('base64')}`,
  FURGO_OTP_ENCRYPTION_KEY: Buffer.alloc(32, 19).toString('base64'),
  FURGO_WEB_ORIGIN: 'https://furgo.example.test',
  FURGO_TURNSTILE_HOSTNAME: 'furgo.example.test',
  FURGO_TURNSTILE_SECRET: 'synthetic-captcha',
  FURGO_CAPTCHA_ENABLED: 'true',
  FURGO_WHATSAPP_MODE: 'live',
  FURGO_META_ACCESS_TOKEN: 'synthetic-meta-token',
  FURGO_META_PHONE_NUMBER_ID: '123',
  FURGO_META_WABA_ID: '456',
  FURGO_META_GRAPH_VERSION: 'v23.0',
  FURGO_META_TEMPLATE_NAME: 'mock_registration_template',
  FURGO_META_TEMPLATE_LANGUAGE: 'en_US',
  FURGO_META_WEBHOOK_VERIFY_TOKEN: 'synthetic-verify',
  FURGO_META_APP_SECRET: 'synthetic-app-secret',
  FURGO_EMAIL_MODE: 'live',
  FURGO_AUTH_INGRESS_SECRET: 'synthetic-test-ingress',
  FURGO_AUTH_CRON_SECRET: 'synthetic-cron-secret',
  FURGO_RESEND_WEBHOOK_SECRET: `whsec_${signingKey.toString('base64')}`,
  FURGO_RESEND_API_KEY: 'synthetic-resend-key',
};

const env = (name) => envValues[name];
const authPayload = (action) => ({
  user: { id: actor, email: 'signed@example.test', new_email: 'new@example.test' },
  email_data: { email_action_type: action, token_hash: hash, redirect_to: 'https://untrusted.example.test/' },
});
function signedHook(payload, { age = 0, signatureKey = signingKey, prefix = 'webhook' } = {}) {
  const body = JSON.stringify(payload);
  const id = 'msg_synthetic';
  const timestamp = Math.floor(Date.now() / 1000) - age;
  const signature = createHmac('sha256', signatureKey).update(`${id}.${timestamp}.${body}`).digest('base64');
  return new Request('https://local.example.test/hook', { method: 'POST', body,
    headers: { [`${prefix}-id`]: id, [`${prefix}-timestamp`]: timestamp, [`${prefix}-signature`]: `v1,${signature}` } });
}

function browserRequest(action, values, signed = {}) {
  return new Request('https://local.example.test/functions/v1/furgo-registration', {
    method: 'POST', headers: { Authorization: 'Bearer synthetic-session', Origin: env('FURGO_WEB_ORIGIN'), ...signed },
    body: JSON.stringify({ action, ...values }),
  });
}

test('only fresh signed Auth events are accepted', async () => {
  assert.equal((await readAuthHook(signedHook(authPayload('signup')), env('FURGO_EMAIL_HOOK_SECRET'))).id, 'msg_synthetic');
  assert.equal(await readAuthHook(signedHook(authPayload('signup'), { age: 301 }), env('FURGO_EMAIL_HOOK_SECRET')), null);
  assert.equal(await readAuthHook(signedHook(authPayload('signup'), { signatureKey: Buffer.alloc(32) }), env('FURGO_EMAIL_HOOK_SECRET')), null);
});

test('signup sends a fixed-origin link and secure email change maps both hashes', () => {
  const [signUp] = authEmails(authPayload('signup'), env('FURGO_WEB_ORIGIN'));
  assert.match(signUp.text, /https:\/\/furgo\.example\.test\/#auth-link\?type=email/);
  assert.doesNotMatch(signUp.html, /untrusted\.example/);
  assert.match(signUp.html, /#F5F5F5/);
  assert.match(signUp.html, /#help-center/);
  assert.match(signUp.html, /support@furgo\.app/);
  assert.match(signUp.html, /copy this link/);
  const change = authPayload('email_change');
  change.email_data.token_hash_new = 'b'.repeat(56);
  const [oldEmail, newEmail] = authEmails(change, env('FURGO_WEB_ORIGIN'));
  assert.deepEqual(oldEmail.to, ['signed@example.test']);
  assert.deepEqual(newEmail.to, ['new@example.test']);
  assert.match(oldEmail.text, /token_hash=b{56}/);
  assert.match(newEmail.text, /token_hash=a{56}/);
  assert.match(authEmails(authPayload('recovery'), env('FURGO_WEB_ORIGIN'))[0].text, /type=recovery/);
});

test('confirmation and recovery copy matches the unified native email expiry', () => {
  const config = readFileSync(new URL('../config.toml', import.meta.url),'utf8');
  const email = config.match(/\[auth\.email\]([^\[]+)/)?.[1];
  assert.match(email, /^otp_expiry\s*=\s*3600$/m);
  assert.match(config, /^enable_signup\s*=\s*false$/m);
  for (const action of ['signup','recovery']) {
    const [message] = authEmails(authPayload(action), env('FURGO_WEB_ORIGIN'));
    assert.match(message.text, /This link expires in 60 minutes\./);
    assert.match(message.html, /This link expires in 60 minutes\./);
  }
  const template = readFileSync(new URL('../templates/furgo-confirmation.html', import.meta.url),'utf8');
  assert.match(template, /This link expires in 60 minutes\./);
});

test('email hook admits both recipients before calling Resend and stops on exhaustion', async () => {
  let admitted = true;
  let providerCalls = 0;
  const payload = authPayload('email_change');
  payload.email_data.token_hash_new = 'b'.repeat(56);
  const fetcher = async (target, options) => {
    const url = String(target);
    if (url.endsWith('reserve_auth_email')) {
      assert.deepEqual(JSON.parse(options.body), { hook_id:'msg_synthetic', recipients:['signed@example.test','new@example.test'],
        verification:true, actor, action_name:'email_change' });
      return Response.json(admitted);
    }
    if (url.endsWith('record_auth_email_delivery')) {
      assert.equal(JSON.parse(options.body).status, 'accepted');
      return Response.json(null);
    }
    assert.equal(url, 'https://api.resend.com/emails/batch');
    providerCalls += 1;
    assert.equal(JSON.parse(options.body).length, 2);
    return Response.json({ data: [{ id: 'one' }, { id: 'two' }] });
  };
  assert.equal((await sendAuthEmail(signedHook(payload), env, fetcher)).status, 200);
  admitted = false;
  assert.equal((await sendAuthEmail(signedHook(payload), env, fetcher)).status, 429);
  assert.equal(providerCalls, 1);
});

test('WhatsApp sends the staged Malaysian number and verified code relays only through Auth', async () => {
  let challenge;
  let deliveredCode;
  let authVerified = false;
  let admitted = true;
  const fetcher = async (target, options) => {
    const url = String(target);
    if (url.endsWith('reserve_registration_whatsapp')) {
      const input = JSON.parse(options.body);
      assert.equal(input.phone, phone);
      challenge = { result: 'ready', dispatch: input.dispatch, phone, envelope: input.sealed_otp, remaining: 4 };
      return Response.json(admitted);
    }
    if (url.startsWith('https://graph.facebook.com/')) {
      const body = JSON.parse(options.body);
      assert.equal(body.to, phone.slice(1));
      assert.equal(body.template.name, env('FURGO_META_TEMPLATE_NAME'));
      deliveredCode = body.template.components[0].parameters[0].text;
      assert.equal(body.template.components[1].parameters[0].text, deliveredCode);
      assert.notEqual(deliveredCode, nativeOtp);
      return Response.json({ messages: [{ id: 'mock-message-id' }] });
    }
    if (url.endsWith('record_registration_whatsapp_delivery')) return Response.json(null);
    if (url.endsWith('auth/v1/user')) return Response.json({ id: actor });
    if (url.endsWith('registration_state')) return Response.json({ stage: 'phone' });
    if (url.endsWith('begin_registration_phone_attempt')) return Response.json(challenge);
    if (url.endsWith('permit_registration_phone_confirmation')) {
      assert.equal(JSON.parse(options.body).dispatch, challenge.dispatch);
      return Response.json(true);
    }
    assert.equal(url, 'https://local.example.test/auth/v1/verify');
    assert.deepEqual(JSON.parse(options.body), { type: 'phone_change', phone, token: nativeOtp });
    authVerified = true;
    return Response.json({ user: { id: actor }, access_token: 'synthetic-access', refresh_token: 'synthetic-refresh' });
  };
  const payload = { user: { id: actor, phone: '601112345678' }, sms: { phone: phone.slice(1), otp: nativeOtp } };
  assert.equal((await sendWhatsApp(signedHook(payload), env, fetcher)).status, 200);
  assert.match(deliveredCode, /^\d{6}$/);
  await assert.rejects(openOtp(env('FURGO_OTP_ENCRYPTION_KEY'), otpBinding(actor, '+60199999999', challenge.dispatch), challenge.envelope));
  assert.equal((await registrationRequest(browserRequest('verify', { code: nativeOtp.slice(0, 6) === deliveredCode ? '999999' : nativeOtp.slice(0, 6) }), env, fetcher)).status, 400);
  assert.equal(authVerified, false);
  const completed = await registrationRequest(browserRequest('verify', { code: deliveredCode }), env, fetcher);
  assert.equal(completed.status, 200);
  assert.equal((await completed.json()).session.refresh_token, 'synthetic-refresh');
  assert.equal(authVerified, true);
  admitted = false;
  assert.equal((await sendWhatsApp(signedHook(payload), env, fetcher)).status, 429);
  assert.equal((await sendWhatsApp(signedHook({ ...payload, sms: { phone: '+44123456789', otp: nativeOtp } }), env, fetcher)).status, 403);
});

test('WhatsApp accepts a delayed Meta response within the 3-second provider budget', async () => {
  let recorded = 0;
  const fetcher = async (target, options) => {
    const url = String(target);
    if (url.endsWith('reserve_registration_whatsapp')) return Response.json(true);
    if (url.endsWith('record_registration_whatsapp_delivery')) {
      assert.equal(JSON.parse(options.body).status, 'accepted');
      recorded += 1;
      return Response.json(null);
    }
    assert.match(url, /^https:\/\/graph\.facebook\.com\//);
    assert.ok(options.signal, 'provider request has a deadline');
    await delay(2200, undefined, { signal: options.signal });
    return Response.json({ messages: [{ id: 'delayed-provider-id' }] });
  };
  const payload = { user: { id: actor, phone_change: phone }, sms: { phone, otp: nativeOtp } };
  assert.equal((await sendWhatsApp(signedHook(payload), env, fetcher)).status, 200);
  assert.equal(recorded, 1);
});

test('Meta timeout fails closed without recording success or retrying the provider', async () => {
  let providerCalls = 0;
  let recorded = 0;
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args);
  try {
    const fetcher = async (target, options) => {
      const url = String(target);
      if (url.endsWith('reserve_registration_whatsapp')) return Response.json(true);
      if (url.endsWith('record_registration_whatsapp_delivery')) { recorded += 1; return Response.json(null); }
      assert.match(url, /^https:\/\/graph\.facebook\.com\//);
      providerCalls += 1;
      await delay(5000, undefined, { signal: options.signal });
      return Response.json({ messages: [{ id: 'too-late' }] });
    };
    const payload = { user: { id: actor, phone_change: phone }, sms: { phone, otp: nativeOtp } };
    assert.equal((await sendWhatsApp(signedHook(payload), env, fetcher)).status, 503);
    assert.equal(providerCalls, 1);
    assert.equal(recorded, 0);
    assert.deepEqual(warnings.at(-1), ['furgo-send-whatsapp: request_failed', { phase: 'provider', reason: 'timeout' }]);
    for (const secret of [phone, nativeOtp, 'synthetic-meta-token']) {
      assert.equal(JSON.stringify(warnings).includes(secret), false);
    }
  } finally { console.warn = originalWarn; }
});

test('phone send checks Turnstile action and hostname before arming', async () => {
  let armed = false;
  let turnstileAction = 'incorrect';
  const fetcher = async (target, options) => {
    const url = String(target);
    if (url.endsWith('auth/v1/user') && options.method === 'GET') return Response.json({ id: actor });
    if (url.endsWith('registration_state')) return Response.json({ stage: 'phone' });
    if (url.includes('siteverify')) return Response.json({ success: true, hostname: env('FURGO_TURNSTILE_HOSTNAME'), action: turnstileAction });
    if (url.endsWith('record_auth_messaging_block')) return Response.json(null);
    if (url.endsWith('arm_registration_phone')) {
      assert.deepEqual(JSON.parse(options.body), { actor, trusted_ip:'192.0.2.20' });
      armed = true;
      return Response.json({ result: 'ready', phone });
    }
    assert.deepEqual(JSON.parse(options.body), { phone });
    return Response.json({});
  };
  const values = { captchaToken:'fixture' };
  const signature = await signRegistrationIngress(env('FURGO_AUTH_INGRESS_SECRET'), '192.0.2.20', 'Bearer synthetic-session',
    JSON.stringify({ action:'send', ...values }));
  const attempt = (headers, payload = values) => registrationRequest(browserRequest('send', payload, headers), env, fetcher);
  assert.equal((await attempt({ 'CF-Connecting-IP':'192.0.2.20', 'X-Forwarded-For':'192.0.2.20' })).status, 503);
  assert.equal((await attempt(signature, { captchaToken:'different' })).status, 503);
  assert.equal((await attempt(signature)).status, 400);
  assert.equal(armed, false);
  turnstileAction = 'registration_phone';
  assert.equal((await attempt(signature)).status, 200);
  assert.equal(armed, true);
});

test('server-controlled CAPTCHA off permits tokenless phone and recovery while retaining ingress and database gates', async () => {
  const withoutCaptcha = (key) => key === 'FURGO_CAPTCHA_ENABLED' ? undefined : env(key);
  let siteverify = 0;
  let armed = 0;
  let recorded = 0;
  const fetcher = async (target, options) => {
    const url = String(target);
    if (url.includes('siteverify')) { siteverify += 1; throw new Error('CAPTCHA was contacted while disabled'); }
    if (url.endsWith('registration_state')) return Response.json({ stage: 'phone', enrollmentEnabled: true, email: 'signed@example.test' });
    if (url.endsWith('auth/v1/user') && options.method === 'GET') return Response.json({ id: actor, email: 'signed@example.test' });
    if (url.endsWith('arm_registration_phone')) { armed += 1; return Response.json({ result: 'ready', phone }); }
    if (url.endsWith('record_auth_messaging_block')) return Response.json(null);
    if (url.endsWith('auth/v1/user')) return Response.json({ id: actor });
    if (url.endsWith('record_registration_password')) { recorded += 1; return Response.json(true); }
    throw new Error(`Unexpected ${url}`);
  };
  const payload = { action: 'send', captchaEnabled: true };
  const signature = await signRegistrationIngress(env('FURGO_AUTH_INGRESS_SECRET'), '192.0.2.20',
    'Bearer synthetic-session', JSON.stringify(payload));
  assert.equal((await registrationRequest(browserRequest('send', { captchaEnabled: true }, signature), withoutCaptcha, fetcher)).status, 200);
  assert.equal(armed, 1);
  assert.equal((await registrationRequest(browserRequest('send', {}), withoutCaptcha, fetcher)).status, 503);
  assert.equal(armed, 1);
  const resetFetcher = async (target, options) => {
    const url = String(target);
    if (url.includes('siteverify')) { siteverify += 1; throw new Error('CAPTCHA was contacted while disabled'); }
    if (url.endsWith('registration_state')) return Response.json({ stage: 'complete', enrollmentEnabled: false,
      canSetPassword: true, managed: false, email: 'signed@example.test' });
    return fetcher(target, options);
  };
  assert.equal((await registrationRequest(browserRequest('reset-password', { password: 'Fresh safe password 43#' }),
    withoutCaptcha, resetFetcher)).status, 200);
  assert.equal(recorded, 0);
  assert.equal(siteverify, 0);
});

test('Meta callback authenticates the signature and records only delivery status', async () => {
  const url = new URL('https://local.example.test/webhook');
  url.search = new URLSearchParams({ 'hub.mode':'subscribe', 'hub.verify_token':env('FURGO_META_WEBHOOK_VERIFY_TOKEN'), 'hub.challenge':'42' });
  assert.equal(await (await metaWebhook(new Request(url), env)).text(), '42');
  const body = JSON.stringify({ object: 'whatsapp_business_account',
    entry: [{ id: '456', changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: '123' }, statuses: [{ id: 'mock-msg', status: 'delivered', biz_opaque_callback_data: 'msg_test' }],
    } }] }] });
  const signature = 'sha256=' + createHmac('sha256', env('FURGO_META_APP_SECRET')).update(body).digest('hex');
  const fetcher = async (target, options) => {
    assert.match(String(target), /record_registration_whatsapp_delivery$/);
    assert.deepEqual(JSON.parse(options.body), { hook_id: 'msg_test', message_id: 'mock-msg', status: 'delivered' });
    return new Response(null, { status: 204 });
  };
  assert.equal((await metaWebhook(new Request(url, { method: 'POST', body }), env, fetcher)).status, 401);
  assert.equal((await metaWebhook(new Request(url, { method: 'POST', body, headers: { 'X-Hub-Signature-256': signature } }), env, fetcher)).status, 200);
});

test('first password routes only a verified email session to native Auth and stores no password in SQL', async () => {
  let verified = false;
  let nativeCalls = 0;
  let proofCalls = 0;
  const fetcher = async (target, options) => {
    const url = String(target);
    if (url.endsWith('auth/v1/user') && options.method === 'GET') return Response.json({ id: actor, email: 'signed@example.test' });
    if (url.endsWith('registration_state')) return Response.json({ stage: 'details', canSetPassword: verified, email: 'signed@example.test' });
    if (url.endsWith('auth/v1/user')) {
      nativeCalls += 1;
      assert.deepEqual(JSON.parse(options.body), { password: 'Synthetic safe password 46#' });
      return Response.json({ id: actor });
    }
    assert.match(url, /record_registration_password$/);
    assert.deepEqual(JSON.parse(options.body), { actor, email: 'signed@example.test' });
    proofCalls += 1;
    return Response.json(true);
  };
  const input = { password: 'Synthetic safe password 46#' };
  assert.equal((await registrationRequest(browserRequest('password', input), env, fetcher)).status, 403);
  assert.equal(nativeCalls, 0);
  verified = true;
  assert.equal((await registrationRequest(browserRequest('password', input), env, fetcher)).status, 200);
  assert.equal(nativeCalls, 1);
  assert.equal(proofCalls, 1);
});

test('Google password setup requires mailbox authority and open enrollment before native Auth writes', async () => {
  let state = { stage: 'mailbox_required' };
  let nativeWrites = 0;
  let proofs = 0;
  const fetcher = async (target, options) => {
    const url = String(target);
    if (url.endsWith('auth/v1/user') && options.method === 'GET') return Response.json({ id: actor, email: 'trusted@gmail.com' });
    if (url.endsWith('registration_state')) return Response.json(state);
    if (url.endsWith('auth/v1/user')) { nativeWrites += 1; return Response.json({ id: actor }); }
    if (url.endsWith('record_registration_password')) { proofs += 1; return Response.json(true); }
    throw new Error('Unexpected request');
  };
  const attempt = () => registrationRequest(browserRequest('password', { password: 'Synthetic Google password 63#' }), env, fetcher);
  assert.equal((await attempt()).status, 403);
  state = { stage: 'details', google: true, email: 'trusted@gmail.com', canSetPassword: false, enrollmentEnabled: true };
  assert.equal((await attempt()).status, 403);
  state.canSetPassword = true;
  state.enrollmentEnabled = false;
  assert.equal((await attempt()).status, 503);
  state.enrollmentEnabled = true;
  assert.equal((await attempt()).status, 200);
  assert.equal(nativeWrites, 1);
  assert.equal(proofs, 1);
  assert.equal((await registrationRequest(browserRequest('verify', { code: '123456' }), env, fetcher)).status, 403);
});

test('native same-password rejection retains a safe code and a different password saves', async () => {
  let saves = 0;
  const fetcher = async (target, options) => {
    const url = String(target);
    if (url.endsWith('auth/v1/user') && options.method === 'GET') return Response.json({ id: actor, email: 'signed@example.test' });
    if (url.endsWith('registration_state')) return Response.json({ stage: 'details', canSetPassword: true, email: 'signed@example.test' });
    if (url.endsWith('auth/v1/user')) {
      saves += 1;
      return saves === 1 ? Response.json({ error_code: 'same_password' }, { status: 422 }) : Response.json({ id: actor });
    }
    if (url.endsWith('record_registration_password')) return Response.json(true);
    throw new Error('Unexpected request');
  };
  const reused = await registrationRequest(browserRequest('password', { password: 'Synthetic safe password 46#' }), env, fetcher);
  assert.equal(reused.status, 400);
  assert.equal((await reused.json()).code, 'same_password');
  const different = await registrationRequest(browserRequest('password', { password: 'Different safe password 47#' }), env, fetcher);
  assert.equal(different.status, 200);
  assert.equal(saves, 2);
});

test('every known Auth mail action is admitted before delivery and fails closed at quota', async () => {
  const verificationActions = ['signup','magiclink','invite','recovery','email_change','reauthentication'];
  const notificationActions = ['password_changed','email_changed','phone_changed',
    'identity_linked','identity_unlinked','mfa_factor_enrolled','mfa_factor_unenrolled'];
  for (const action of [...verificationActions, ...notificationActions]) {
    const data = authPayload(action);
    data.email_data.token = '802315';
    data.email_data.old_email = 'old@example.test';
    const expectedRecipient = action === 'email_change' ? 'new@example.test'
      : action === 'email_changed' ? 'old@example.test' : 'signed@example.test';
    for (const admitted of [true, false]) {
      let reservations = 0;
      let providerRequests = 0;
      const response = await sendAuthEmail(signedHook(data), env, async (target, options) => {
        if (String(target).endsWith('reserve_auth_email')) {
          reservations += 1;
          assert.deepEqual(JSON.parse(options.body).recipients, [expectedRecipient], action);
          assert.equal(JSON.parse(options.body).verification, verificationActions.includes(action), action);
          return Response.json(admitted);
        }
        assert.equal(String(target), 'https://api.resend.com/emails', action);
        assert.equal(reservations, 1, action);
        providerRequests += 1;
        return Response.json({ id: 'mock-email' });
      });
      assert.equal(reservations, 1, action);
      assert.equal(providerRequests, admitted ? 1 : 0, action);
      assert.equal(response.status, admitted || notificationActions.includes(action) || ['recovery','magiclink'].includes(action) ? 200 : 429, action);
    }
  }
  const unknown = await sendAuthEmail(signedHook(authPayload('unknown_future_action')), env,
    async () => { throw new Error('Unsupported action reached a provider'); });
  assert.equal(unknown.status, 422);
});

test('mailbox-unverified OAuth sessions cannot set passwords, send or verify a phone', async () => {
  for (const action of ['password','reset-password','send','verify']) {
    const response = await registrationRequest(browserRequest(action, {}), env, async (target) => {
      const url = String(target);
      if (url.endsWith('auth/v1/user')) return Response.json({ id: actor, email: 'signed@example.test' });
      assert.ok(url.endsWith('registration_state'));
      return Response.json({ stage: 'mailbox_required' });
    });
    assert.equal(response.status, 403);
  }
});

test('password reset refuses expired Turnstile tokens and accepts an official local test key', async () => {
  const dummyPass = '1x0000000000000000000000000000000AA';
  const dummySpent = '3x0000000000000000000000000000000AA';
  let secret = dummySpent;
  let hostname = 'localhost';
  let changed = 0;
  let recorded = 0;
  let samePassword = false;
  let stage = 'complete';
  let enrollmentEnabled = false;
  const testEnv = (key) => ({
    FURGO_TURNSTILE_SECRET: secret, FURGO_TURNSTILE_HOSTNAME: hostname, FURGO_WEB_ORIGIN: 'http://localhost:8000',
  })[key] ?? env(key);
  const fetcher = async (target, options) => {
    const url = String(target);
    if (url.endsWith('registration_state')) {
      return Response.json({ stage, enrollmentEnabled, canSetPassword: true, passwordIsSet: true, managed: false, email: 'signed@example.test' });
    }
    if (url.endsWith('record_registration_password')) {
      assert.deepEqual(JSON.parse(options.body), { actor, email: 'signed@example.test' });
      recorded += 1;
      return Response.json(true);
    }
    if (url.includes('siteverify')) {
      assert.equal(options.body.get('secret'), secret);
      return Response.json(secret === dummyPass
        ? { success: true, hostname: 'localhost', action: 'test' }
        : { success: false, 'error-codes': ['timeout-or-duplicate'] });
    }
    assert.ok(url.endsWith('auth/v1/user'));
    if (options.method === 'PUT') {
      changed += 1;
      if (samePassword) return Response.json({ error_code: 'same_password' }, { status: 422 });
    }
    return Response.json({ id: actor, email: 'signed@example.test' });
  };
  const attempt = () => registrationRequest(browserRequest('reset-password', {
    password: 'Synthetic choice 15#', captchaToken: 'XXXX.DUMMY.TOKEN.XXXX',
  }), testEnv, fetcher);
  assert.equal((await attempt()).status, 400);
  secret = dummyPass;
  assert.equal((await attempt()).status, 200);
  assert.equal(changed, 1);
  samePassword = true;
  const reused = await attempt();
  assert.equal(reused.status, 400);
  assert.equal((await reused.json()).code, 'same_password');
  samePassword = false;
  hostname = 'furgo.app';
  assert.equal((await attempt()).status, 400);
  assert.equal(changed, 2);
  hostname = 'localhost';
  stage = 'phone';
  assert.equal((await attempt()).status, 503);
  enrollmentEnabled = true;
  assert.equal((await attempt()).status, 200);
  assert.equal(changed, 3);
  assert.equal(recorded, 1);
});

test('Resend receipts verify their signing secret and report only sanitized delivery data', async () => {
  const event = { type:'email.delivered', data:{ email_id:'mock-resend-id', to:['signed@example.test'], tags:{ furgo_event:'msg_synthetic' } } };
  const fetcher = async (target, options) => {
    assert.ok(String(target).endsWith('record_auth_email_delivery'));
    assert.deepEqual(JSON.parse(options.body), { hook_id:'msg_synthetic', address:'signed@example.test',
      message_id:'mock-resend-id', status:'delivered' });
    return Response.json(null);
  };
  assert.equal((await resendDeliveryWebhook(signedHook(event, { prefix:'svix' }), env, fetcher)).status, 200);
  assert.equal((await resendDeliveryWebhook(signedHook(event, { prefix:'svix', signatureKey:Buffer.alloc(32) }), env, fetcher)).status, 401);
});

test('alert job admits through the email ledger before invoking Resend', async () => {
  const calls = [];
  const fetcher = async (target, options) => {
    const path = new URL(target).pathname.split('/').at(-1);
    calls.push(path);
    if (path === 'claim_auth_usage_alerts') return Response.json([
      { channel:'whatsapp', used:800, quota:1000, address:'signed@example.test', event_key:'usage:synthetic' },
    ]);
    if (path === 'emails') {
      assert.match(JSON.parse(options.body).text, /80%/);
      return Response.json({ id:'provider-alert' });
    }
    return Response.json(null);
  };
  const invoke = (secret) => dispatchUsageAlerts(new Request('https://local.example.test/alert',
    { method:'POST', headers:{ Authorization:`Bearer ${secret}` } }), env, fetcher);
  assert.equal((await invoke('spoofed')).status, 403);
  assert.equal((await invoke(env('FURGO_AUTH_CRON_SECRET'))).status, 200);
  assert.deepEqual(calls, ['purge_auth_messaging_details','claim_auth_usage_alerts','emails','record_auth_email_delivery']);
});

test('Cloudflare adapter signs its client IP and strips caller-supplied forwarding assertions', async () => {
  const ingress = { FURGO_WEB_ORIGIN:env('FURGO_WEB_ORIGIN'),FURGO_SUPABASE_URL:env('SUPABASE_URL'),
    FURGO_SUPABASE_PUBLISHABLE_KEY:env('SUPABASE_ANON_KEY'),FURGO_AUTH_INGRESS_SECRET:env('FURGO_AUTH_INGRESS_SECRET') };
  const payload = JSON.stringify({ action:'send',captchaToken:'fixture' });
  const fixture = (headers = {}) => {
    const request = new Request(ingress.FURGO_WEB_ORIGIN+'/auth/registration-api', { method:'POST',body:payload,
      headers:{ Authorization:'Bearer example',Origin:ingress.FURGO_WEB_ORIGIN,'CF-Connecting-IP':'192.0.2.20',
        'X-Forwarded-For':'192.0.2.21','X-Furgo-Client-IP':'192.0.2.22',...headers } });
    Object.defineProperty(request,'cf',{ value:{} });
    return request;
  };
  const fetcher = async (target, options) => {
    assert.equal(options.redirect, 'manual');
    const forwarded = new Request(target,options);
    assert.equal(forwarded.headers.get('X-Forwarded-For'),null);
    assert.equal(await verifiedRegistrationIp(forwarded,ingress.FURGO_AUTH_INGRESS_SECRET,'Bearer example',payload),'192.0.2.20');
    return Response.json({ sent:true });
  };
  assert.equal((await forwardRegistration(fixture(),ingress,fetcher)).status,200);
  assert.equal((await forwardRegistration(fixture({ 'CF-Worker':'example.test' }),ingress,fetcher)).status,403);
});

test('Cloudflare ingress rejects unauthenticated probes and fails closed on upstream errors', async () => {
  const ingress = { FURGO_WEB_ORIGIN: env('FURGO_WEB_ORIGIN'), FURGO_SUPABASE_URL: env('SUPABASE_URL'),
    FURGO_SUPABASE_PUBLISHABLE_KEY: env('SUPABASE_ANON_KEY'), FURGO_AUTH_INGRESS_SECRET: env('FURGO_AUTH_INGRESS_SECRET') };
  const request = (method, headers = {}, action = 'send') => {
    const value = new Request(ingress.FURGO_WEB_ORIGIN + '/auth/registration-api', {
      method, headers, ...(method === 'POST' ? { body: JSON.stringify({ action }) } : {}),
    });
    Object.defineProperty(value, 'cf', { value: {} });
    return value;
  };
  const base = { Origin: ingress.FURGO_WEB_ORIGIN, Authorization: 'Bearer invalid', 'CF-Connecting-IP': '192.0.2.20' };
  let forwarded = 0;
  const rejectInvalidBearer = async (_target, options) => {
    forwarded++;
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers.Authorization, 'Bearer invalid');
    assert.equal(await verifiedRegistrationIp(new Request(_target, options), ingress.FURGO_AUTH_INGRESS_SECRET,
      'Bearer invalid', options.body), '192.0.2.20');
    return Response.json({ message: 'Your session expired. Sign in again to continue.' }, { status: 401 });
  };
  assert.equal((await forwardRegistration(request('GET'), ingress, rejectInvalidBearer)).status, 404);
  assert.equal((await forwardRegistration(request('POST', { Origin: ingress.FURGO_WEB_ORIGIN }), ingress, rejectInvalidBearer)).status, 403);
  assert.equal((await forwardRegistration(request('POST', base), ingress, rejectInvalidBearer)).status, 401);
  assert.equal((await forwardRegistration(request('POST', { ...base, Origin: 'https://other.example.test' }), ingress, rejectInvalidBearer)).status, 403);
  assert.equal((await forwardRegistration(request('POST', base, 'verify'), ingress, rejectInvalidBearer)).status, 400);
  assert.equal(forwarded, 1);
  const redirect = await forwardRegistration(request('POST', base), ingress, async () =>
    new Response(null, { status: 302, headers: { Location: 'https://other.example.test' } }));
  assert.equal(redirect.status, 503);
  assert.deepEqual(await redirect.json(), { code: 'unavailable' });
  const failure = await forwardRegistration(request('POST', base), ingress, async () => {
    throw new TypeError('private upstream detail');
  });
  assert.equal(failure.status, 503);
  assert.deepEqual(await failure.json(), { code: 'unavailable' });
});
