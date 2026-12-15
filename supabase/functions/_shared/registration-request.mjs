import { registrationApi, reply, uuid } from './registration-http.mjs';
import { verifiedRegistrationIp } from './registration-ingress.mjs';
import { openOtp, otpBinding, sameText } from './registration-security.mjs';

async function verifyCaptcha(token, action, env, fetcher) {
  if (typeof token !== 'string' || token.length < 1 || token.length > 2048 ||
      !env('FURGO_TURNSTILE_SECRET') || !env('FURGO_TURNSTILE_HOSTNAME')) return false;
  const secret = env('FURGO_TURNSTILE_SECRET');
  const hostname = env('FURGO_TURNSTILE_HOSTNAME');
  const dummyKey = ['1x0000000000000000000000000000000AA', '2x0000000000000000000000000000000AA',
    '3x0000000000000000000000000000000AA'].includes(secret);
  const loopback = ['localhost','127.0.0.1'];
  if (dummyKey && (!loopback.includes(hostname) || !loopback.includes(new URL(env('FURGO_WEB_ORIGIN')).hostname))) return false;
  const response = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) return false;
  const result = await response.json();
  // Cloudflare dummy responses use fixed claims instead of the requested action.
  return result.success === true && (dummyKey || (result.hostname === hostname && result.action === action));
}

export async function registrationRequest(request, env, fetcher = fetch) {
  const captchaEnabled = env('FURGO_CAPTCHA_ENABLED') === 'true';
  const origin = env('FURGO_WEB_ORIGIN');
  const cors = origin && request.headers.get('Origin') === origin ? {
    'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-region',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin',
  } : {};
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const respond = (status, value) => reply(status, value, cors);
  if (request.method !== 'POST') return respond(405, { message: 'Method not allowed.' });
  const authorization = request.headers.get('Authorization');
  if (!/^Bearer \S+$/i.test(authorization || '')) return respond(401, { message: 'Sign in to continue.' });
  const raw = await request.text();
  let body;
  try { body = raw.length <= 3000 ? JSON.parse(raw) : null; } catch { body = null; }
  if (!['send','verify','password','reset-password'].includes(body?.action)) return respond(400, { message: 'Invalid verification request.' });

  try {
    const { rpc, auth, registrationState } = registrationApi(env, fetcher);
    const identity = await auth('user', { authorization });
    if (!identity.ok) return respond(401, { message: 'Your session expired. Sign in again to continue.' });
    const { id: actor, email } = await identity.json();
    if (!uuid.test(actor || '')) return respond(401, { message: 'Sign in to continue.' });
    const stateResponse = await registrationState(authorization);
    const state = stateResponse.ok ? await stateResponse.json() : null;
    if (!state || state.stage === 'mailbox_required') {
      return respond(403, { message: 'Verify access to your Furgo email address before continuing.' });
    }
    if (state.stage !== 'complete' && state.enrollmentEnabled === false) {
      return respond(503, { message: 'Registration is temporarily unavailable.' });
    }
    if (body.action === 'password' || body.action === 'reset-password') {
      const recovering = body.action === 'reset-password';
      if (recovering && captchaEnabled && !await verifyCaptcha(body.captchaToken, 'reset_password', env, fetcher)) {
        return respond(400, { code: 'captcha_failed', message: 'Complete the security check and try again.' });
      }
      if (typeof body.password !== 'string' || body.password.length < 8 || new TextEncoder().encode(body.password).length > 72) {
        return respond(400, { message: 'Choose a password with at least 8 characters and at most 72 bytes.' });
      }
      const allowedStages = recovering ? ['details','phone','complete'] : ['details'];
      if (!state.canSetPassword || !allowedStages.includes(state.stage) || state.email !== email) {
        return respond(403, { code: 'invalid_link', message: 'Open a fresh email link before setting a password.' });
      }
      const saved = await auth('user', { authorization, method: 'PUT', body: { password: body.password } });
      if (!saved.ok) {
        const error = await saved.json().catch(() => ({}));
        const code = error.error_code || error.code;
        if (code === 'same_password' && state.passwordIsSet && !recovering) return respond(200, { passwordSet: true });
        return respond(400, { code: code === 'same_password' ? 'same_password' : 'password_save_failed', message: code === 'same_password'
          ? 'Choose a different password to finish setting up the account.'
          : 'The password could not be saved. Choose a stronger password or open a fresh email link.' });
      }
      if ((state.stage !== 'complete' || state.managed) && !await rpc('record_registration_password', { actor, email })) {
        return respond(409, { message: 'Your account details changed. Open a fresh email link to continue.' });
      }
      return respond(200, { passwordSet: true });
    }
    if (state.stage !== 'phone' && !(state.stage === 'complete' && body.action === 'verify')) {
      return respond(403, { message: 'Save your registration details before verifying a phone.' });
    }
    const noteBlock = (reason) => rpc('record_auth_messaging_block', { medium:'whatsapp', reason }).catch(() => {});
    if (body.action === 'send') {
      const trustedIp = await verifiedRegistrationIp(request, env('FURGO_AUTH_INGRESS_SECRET'), authorization, raw);
      if (!trustedIp) {
        await noteBlock('untrusted_network');
        return respond(503, { code: 'unavailable' });
      }
      if (captchaEnabled && !await verifyCaptcha(body.captchaToken, 'registration_phone', env, fetcher)) {
        await noteBlock('captcha');
        return respond(400, { code: 'captcha_failed' });
      }
      const armed = await rpc('arm_registration_phone', { actor, trusted_ip: trustedIp });
      if (armed.result === 'cooldown') return respond(429, { code: 'resend_wait', retryAt: armed.retryAt });
      if (armed.result !== 'ready') return respond(403, { message: 'Save your account details before requesting a code.' });
      const sent = await auth('user', { authorization, method: 'PUT', body: { phone: armed.phone } });
      if (sent.status === 429) return respond(429, { code: 'delivery_limited' });
      if (sent.status === 409 || sent.status === 422) return respond(409, { message: 'This number could not be used. Check it or try another number.' });
      if (!sent.ok) return respond(503, { message: 'We could not send a code. Wait a moment and try again.' });
      return respond(200, { sent: true });
    }

    if (!/^\d{6}$/.test(body.code || '')) return respond(400, { message: 'Enter the six-digit code from WhatsApp.' });
    const challenge = await rpc('begin_registration_phone_attempt', { actor });
    if (challenge.result === 'complete') return respond(200, { verified: true });
    if (challenge.result !== 'ready') {
      const locked = challenge.result === 'locked';
      await noteBlock(locked ? 'otp_locked' : 'otp_expired');
      return respond(locked ? 429 : 400, { code: locked ? 'otp_locked' : 'otp_expired' });
    }

    const { nativeOtp, code } = await openOtp(env('FURGO_OTP_ENCRYPTION_KEY'),
      otpBinding(actor, challenge.phone, challenge.dispatch), challenge.envelope);
    if (!sameText(body.code, code)) {
      await noteBlock('otp_incorrect');
      return respond(400, { code: challenge.remaining ? 'otp_incorrect' : 'otp_locked', remaining: challenge.remaining });
    }
    if (!await rpc('permit_registration_phone_confirmation', { actor, dispatch: challenge.dispatch })) {
      return respond(409, { message: 'That code is no longer current. Request a new code.' });
    }
    const verified = await auth('verify', {
      authorization, method: 'POST', body: { type: 'phone_change', phone: challenge.phone, token: nativeOtp },
    });
    if (!verified.ok) return respond(409, { message: 'We could not verify this code. Check the number or request a new code.' });
    const session = await verified.json();
    if (session.user?.id !== actor || !session.access_token || !session.refresh_token) {
      return respond(503, { message: 'Sign in again to continue to your verified account.' });
    }
    return respond(200, { verified: true,
      session: { access_token: session.access_token, refresh_token: session.refresh_token } });
  } catch {
    return respond(503, { message: 'Verification is temporarily unavailable. Please try again shortly.' });
  }
}
