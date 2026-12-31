import { registrationView } from './pages/register.js';
import { supabase } from './supabase.js';
import { registrationPoliciesReady } from './legal-content.js';
import { showInstallPrompt } from './pwa-install.js';

const productionTurnstileSiteKey = '0x4AAAAAAGfVV9dxkQAoXB7C';
export const registrationCaptchaEnabled = false;
const emailMemoKey = 'furgo-registration-email';
const recoveryKey = 'furgo-registration-reset';
const callbackTypes = new Set(['email', 'recovery', 'invite', 'email_change']);
const tokenHashPattern = /^(?:pkce_)?[a-f0-9]{56}$/i;
let settingsPromise;
let captchaScript;
let screenDisposer;

export function registrationSettings() {
  settingsPromise ||= readRegistrationSettings().catch((error) => {
    settingsPromise = null;
    throw error;
  });
  return settingsPromise;
}

async function readRegistrationSettings() {
  const { data, error } = await supabase.rpc('registration_settings');
  if (error) throw error;
  const settings = data || {};
  return {
    ...settings,
    captchaSiteKey: !registrationCaptchaEnabled ? '' : window.location.hostname === 'furgo.app'
      ? productionTurnstileSiteKey : settings.captchaSiteKey,
  };
}

export async function registrationState() {
  const { data, error } = await supabase.rpc('registration_state');
  if (error) throw error;
  if (!data?.stage) throw new Error('Registration status could not be checked.');
  return data;
}

export const registrationRoute = (page) => [
  'register', 'register-email', 'register-details', 'register-phone', 'register-success',
  'onboarding', 'auth-link', 'auth-callback', 'auth-reset', 'auth-email-changed',
].includes(page);

function memoEmail() {
  try {
    const memo = JSON.parse(localStorage.getItem(emailMemoKey) || 'null');
    if (memo?.email && Date.now() - memo.sentAt < 24 * 60 * 60 * 1000) return memo;
  } catch { /* This data is optional on devices with restricted browser storage. */ }
  return {};
}

function writeMemo(memo) {
  try {
    if (memo) localStorage.setItem(emailMemoKey, JSON.stringify(memo));
    else localStorage.removeItem(emailMemoKey);
  } catch { /* The in-memory copy still supports the open browser. */ }
  recentEmail = memo || {};
}
let recentEmail = memoEmail();
let draftEmail = '';
let pageMessage = '';
let phoneFieldMessage = '';

export const rememberRecovery = (userId) => sessionStorage.setItem(recoveryKey, userId);
export const clearRecovery = () => sessionStorage.removeItem(recoveryKey);
export const needsRecovery = (userId) => Boolean(userId) && sessionStorage.getItem(recoveryKey) === userId;

function navigate(hash) {
  if (window.location.hash === hash) return false;
  window.location.hash = hash;
  return true;
}

function callbackUrl(hash) {
  const url = new URL(window.location.pathname, window.location.origin);
  url.hash = hash;
  return url.href;
}

export async function startGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: callbackUrl('auth-callback'), scopes: 'openid' },
  });
  if (error) throw error;
}

export const recoveryRedirectUrl = () => callbackUrl('auth-reset');
export const emailSignInRedirectUrl = () => callbackUrl('auth-callback');

function loadCaptcha() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!captchaScript) captchaScript = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    const timeout = window.setTimeout(() => finish(false), 8000);
    const finish = (loaded) => {
      window.clearTimeout(timeout);
      if (loaded && window.turnstile) {
        resolve(window.turnstile);
      } else {
        script.remove();
        captchaScript = null;
        reject(new Error('The security check could not load. Refresh and try again.'));
      }
    };
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.head.append(script);
  });
  return captchaScript;
}

export function createCaptcha(element, siteKey, action, onError, onChange = () => {}) {
  if (!registrationCaptchaEnabled || !element || !siteKey) return { token: () => undefined, ready: () => true, reset() {}, dispose() {} };
  let widget;
  let response;
  let disposed = false;
  const challenge = document.createElement('div');
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'registration-text-button';
  retry.textContent = 'Retry security check';
  retry.hidden = true;
  element.append(challenge, retry);

  const setResponse = (token) => {
    if (disposed) return;
    response = token;
    retry.hidden = Boolean(token);
    onChange();
  };
  const unavailable = (message) => {
    if (disposed || !element.isConnected) return;
    setResponse(undefined);
    onError(message);
  };
  async function renderChallenge() {
    retry.hidden = true;
    try {
      const turnstile = await loadCaptcha();
      if (disposed || !element.isConnected) return;
      widget = turnstile.render(challenge, {
        sitekey: siteKey, action, size: element.parentElement.clientWidth < 320 ? 'compact' : 'flexible',
        'refresh-expired': 'auto', 'refresh-timeout': 'auto', retry: 'auto',
        callback: setResponse,
        'expired-callback': () => setResponse(undefined),
        'timeout-callback': () => setResponse(undefined),
        'error-callback': () => unavailable('The security check failed. Retry to continue.'),
      });
    } catch {
      unavailable('The security check could not load. Retry to continue.');
    }
  }
  function reset() {
    if (disposed) return;
    setResponse(undefined);
    retry.hidden = true;
    if (widget !== undefined) window.turnstile.reset(widget);
    else void renderChallenge();
  }
  retry.addEventListener('click', reset);
  void renderChallenge();

  return {
    token() {
      if (!element.isConnected) throw new Error('Open the form again before continuing.');
      if (!response) throw new Error('Complete the security check to continue.');
      return response;
    },
    ready() { return Boolean(response); },
    reset,
    dispose() {
      disposed = true;
      response = undefined;
      if (widget !== undefined) window.turnstile.remove(widget);
      retry.removeEventListener('click', reset);
    },
  };
}

async function registrationRequest(action, values = {}) {
  const body = { action, ...values };
  let result;
  let status;
  if (action === 'send' && !['localhost','127.0.0.1'].includes(window.location.hostname)) {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.access_token) throw Object.assign(new Error(), { code:'session_expired' });
    const response = await fetch('/auth/registration-api', {
      method:'POST', headers:{ Authorization:`Bearer ${data.session.access_token}`, 'Content-Type':'application/json' },
      body:JSON.stringify(body),
    });
    result = await response.json().catch(() => null);
    if (response.ok) return result;
    status = response.status;
  } else {
    const { data, error } = await supabase.functions.invoke('furgo-registration', { body });
    if (!error) return data;
    status = error.context?.status;
    result = await error.context?.json?.().catch(() => null);
  }
  throw Object.assign(new Error(), { code:result?.code, remaining:result?.remaining, retryAt:result?.retryAt, status });
}

export function normalizeRegistrationPhone(value) {
  let digits = String(value || '').trim().replace(/[\s().-]/g, '');
  digits = digits.replace(/^\+?60/, '').replace(/^0/, '');
  if (!/^1(?:1[0-9]{8}|[02-9][0-9]{7})$/.test(digits)) {
    throw new Error('Enter a valid Malaysian mobile number.');
  }
  return `+60${digits}`;
}

export function authFieldFeedback(form, name, message) {
  const feedback = form.querySelector(`[data-auth-field-error="${name}"]`);
  if (feedback && feedback.textContent !== message) feedback.textContent = message;
  form.elements[name]?.setAttribute('aria-invalid', message ? 'true' : 'false');
}

export function registrationError(error) {
  const code = error?.code;
  if (code === 'invalid_credentials' || code === 'email_not_confirmed') return 'Incorrect email or password. Please try again.';
  if (['captcha_failed','captcha_verification_failed'].includes(code)) return registrationCaptchaEnabled
    ? 'Security verification failed. Please try again.' : 'Authentication is temporarily unavailable. Please try again later.';
  if (code === 'same_password') return 'Your new password must be different from your current password.';
  if (code === 'password_save_failed') return 'Your password could not be saved. Choose a stronger password or open a fresh email link.';
  if (code === 'weak_password') return 'Choose a stronger password and try again.';
  if (code === 'otp_incorrect') return `Incorrect verification code. Please try again.${Number.isInteger(error.remaining) ? ` ${error.remaining} attempts remaining.` : ''}`;
  if (code === 'otp_locked') return 'Too many incorrect attempts. Please request a new code.';
  if (code === 'otp_expired') return 'Your verification code has expired. Please request a new code.';
  if (code === 'resend_wait' && Number.isFinite(Date.parse(error.retryAt))) {
    const seconds = Math.max(1, Math.ceil((Date.parse(error.retryAt) - Date.now()) / 1000));
    return `Please wait ${seconds} seconds before requesting a new code.`;
  }
  if (['flow_state_not_found','otp_expired','otp_disabled','token_expired','invalid_token','invalid_link'].includes(code)) return 'This link has expired or is invalid. Request a fresh link.';
  if (code === 'provider_disabled') return 'Google sign-in is temporarily unavailable.';
  if (code === 'session_expired') return 'Your session expired. Please log in again.';
  return 'Verification is temporarily unavailable. Please try again later.';
}

function passwordValue(form) {
  const password = form.elements.password;
  const confirmation = form.elements['confirm-password'];
  if (password.value !== confirmation.value) throw Object.assign(new Error('The passwords do not match.'), { field:'confirm-password' });
  if (new TextEncoder().encode(password.value).length > 72) throw Object.assign(new Error('Choose a shorter password.'), { field:'password' });
  return password.value;
}

function mailAppLink() {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.APP_EMAIL;S.browser_fallback_url=https%3A%2F%2Fmail.google.com%2Fmail%2Fu%2F0%2F%23inbox;end';
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'message://';
  return 'mailto:';
}

export function disposeRegistrationScreen() {
  screenDisposer?.();
  screenDisposer = undefined;
}

export async function renderRegistrationScreen({ root, page, state, userId, completedHere, onSession, onSignOut }) {
  const route = window.location.hash;
  const params = new URLSearchParams(route.split('?')[1] || '');
  const reset = needsRecovery(userId);
  if (page === 'auth-callback' && state?.stage === 'complete') {
    await onSession();
    return;
  }
  if (!['auth-link', 'auth-email-changed', 'auth-reset', 'register-success'].includes(page) && reset) {
    navigate('#auth-reset');
    return;
  }
  if (state?.stage === 'complete' && !['auth-link', 'auth-email-changed', 'auth-reset', 'register-success'].includes(page)) {
    await onSession();
    return;
  }

  disposeRegistrationScreen();
  root.innerHTML = registrationView('loading');
  const settings = await registrationSettings().catch(() => ({}));
  if (route !== window.location.hash || !root.querySelector('[data-registration-screen]')) return;
  let screen = 'unavailable';
  let pendingLink;
  if (page === 'auth-link') {
    const type = params.get('type');
    const hash = params.get('token_hash');
    if (callbackTypes.has(type) && tokenHashPattern.test(hash || '')) pendingLink = { type, hash };
    if (pendingLink) screen = 'link';
    else pageMessage = 'This link is invalid or has expired. Request a fresh link.';
  } else if (page === 'auth-reset') {
    if (reset) screen = 'reset';
    else pageMessage = 'Open your latest password reset email to continue.';
  } else if (page === 'auth-email-changed') {
    screen = 'email-changed';
  } else if (page === 'register-success' && (state?.stage === 'complete' && (completedHere || (state.completedAt && !state.staff && state.phoneVerified && state.emailVerified)))) {
    screen = 'success';
  } else if (state?.stage === 'mailbox_required') {
    screen = 'mailbox';
  } else if (page === 'auth-callback' && !state) {
    screen = 'google-fallback';
  } else if (settings.enabled) {
    if (state?.stage === 'details') screen = 'details';
    else if (state?.stage === 'phone') screen = page === 'register-details' ? 'details' : 'phone';
    else if (state?.stage === 'blocked' || state?.stage === 'unverified') {
      pageMessage = state.stage === 'blocked'
        ? 'Contact Furgo Support for help accessing your account.'
        : 'Use a verified email or a Google account with a verified email.';
    } else if (!registrationPoliciesReady(settings)) {
      pageMessage = 'Registration policies are temporarily unavailable. Please try again later.';
    } else {
      screen = recentEmail.email ? 'email' : 'entry';
    }
  }

  root.innerHTML = registrationView(screen, { settings, state: state || {}, memo: recentEmail, address: draftEmail, linkType: pendingLink?.type });
  if (screen === 'success' && completedHere) window.setTimeout(() => showInstallPrompt('registration'), 0);
  const panel = root.querySelector('[data-registration-screen]');
  document.title = `${panel.querySelector('h1').textContent} — Furgo`;
  const feedback = panel.querySelector('[data-registration-feedback]');
  const show = (message) => {
    if (!panel.isConnected) return;
    feedback.hidden = !message;
    feedback.textContent = message;
    feedback.classList.toggle('registration-feedback-success', Boolean(message?.startsWith('Email verified.')));
  };
  show(pageMessage);
  pageMessage = '';
  const details = panel.querySelector('[data-registration-form="details"]');
  const detailsButton = details?.querySelector('button[type="submit"]');
  const detailsHelp = panel.querySelector('#registration-details-help');
  const policiesReady = registrationPoliciesReady(settings);
  let busy = false;
  const refreshDetails = () => {
    if (!details || !panel.isConnected) return;
    const [message, field] = detailsIssue();
    detailsButton.disabled = busy || Boolean(message);
    details.querySelectorAll('[data-auth-field-error]').forEach(({ dataset }) => {
      authFieldFeedback(details,dataset.authFieldError,dataset.authFieldError === field ? message : '');
    });
    detailsHelp.textContent = field ? '' : message;
  };
  const captcha = createCaptcha(panel.querySelector('[data-registration-captcha]'), settings.captchaSiteKey,
    screen === 'reset' ? 'reset_password' : ['details','phone'].includes(screen) ? 'registration_phone' : 'registration_email',
    show, refreshDetails);
  function phoneNeedsCaptcha(phone) {
    const existingCode = state?.phone === phone && Date.parse(state.expiresAt || '') > Date.now();
    const coolingDown = Date.parse(state?.resendAt || '') > Date.now();
    return !existingCode && !coolingDown;
  }
  function detailsIssue() {
    if (!policiesReady) return ['Registration policies are temporarily unavailable. Please try again later.'];
    if (!details.elements.name.value.trim() || !details.elements.name.validity.valid) return ['Enter your full name.', 'name'];
    let phone;
    try { phone = normalizeRegistrationPhone(details.elements.phone.value); }
    catch (error) { return [error.message, 'phone']; }
    if (details.elements.password) {
      if (details.elements.password.value.length < 8 || !details.elements.password.validity.valid) {
        return ['Enter a password with at least 8 characters.', 'password'];
      }
      try { passwordValue(details); }
      catch (error) { return [error.message, error.field]; }
    }
    if (!details.elements.ageConfirmation.checked) return ['Confirm that you are 18 years of age or older to continue.'];
    if (!details.elements.terms.checked) return ['Accept the Terms of Service and acknowledge the Privacy Policy to continue.'];
    if (phoneNeedsCaptcha(phone) && !captcha.ready()) return ['Complete the security check to continue.'];
    return [''];
  }
  for (const event of ['input', 'change']) details?.addEventListener(event, refreshDetails);
  refreshDetails();
  const cooldown = panel.querySelector('[data-registration-cooldown]');
  const verify = panel.querySelector('[data-registration-verify]');
  const otp = panel.querySelector('input[name="code"]');
  const otpFeedback = panel.querySelector('[data-registration-otp-error]');
  if (otpFeedback) {
    otpFeedback.textContent = phoneFieldMessage;
    otp.setAttribute('aria-invalid', phoneFieldMessage ? 'true' : 'false');
    phoneFieldMessage = '';
  }
  const expires = panel.querySelector('[data-registration-expiry]');
  const updateClocks = () => {
    if (cooldown) {
      const until = screen === 'email' ? (recentEmail.sentAt || 0) + 60_000 : Date.parse(state?.resendAt || '') || 0;
      const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      cooldown.disabled = busy || seconds > 0;
      cooldown.textContent = seconds ? `${cooldown.dataset.label} in ${seconds}s` : cooldown.dataset.label;
    }
    if (verify) {
      const canVerify = Date.parse(state?.expiresAt || '') > Date.now() && state?.attemptsLeft !== 0;
      verify.disabled = busy || !canVerify;
      otp.disabled = !canVerify;
      expires.textContent = canVerify ? `Your code expires 5 minutes after it was sent.${Number.isInteger(state.attemptsLeft) ? ` ${state.attemptsLeft} attempts remaining.` : ''}`
        : state?.attemptsLeft === 0 ? 'Request a new code to try again.' : 'Request a code to continue.';
    }
  };
  updateClocks();
  const clock = (cooldown || verify) ? window.setInterval(updateClocks, 1000) : undefined;
  let stopEmailWait = () => {};
  screenDisposer = () => {
    captcha.dispose();
    if (clock !== undefined) window.clearInterval(clock);
    stopEmailWait();
  };
  if (screen === 'email' && recentEmail.email) {
    let checking = false;
    let advanced = false;
    const checkVerifiedSession = async () => {
      if (checking || advanced || !panel.isConnected || window.location.hash !== '#register-email') return;
      checking = true;
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData.session?.user) return;
        const { data: userData, error: userError } = await supabase.auth.getUser();
        const user = userData?.user;
        if (userError || !user || user.id !== sessionData.session.user.id || !panel.isConnected) return;
        const expectedEmail = recentEmail.email.toLowerCase();
        if (user.email?.toLowerCase() !== expectedEmail) {
          show('This browser is signed in to a different account. Sign out before continuing this registration.');
          return;
        }
        const verifiedState = await registrationState();
        if (!panel.isConnected || window.location.hash !== '#register-email' ||
            verifiedState.email?.toLowerCase() !== expectedEmail ||
            !['details', 'phone', 'complete'].includes(verifiedState.stage) || verifiedState.emailVerified === false) return;
        advanced = true;
        pageMessage = 'Email verified. Continue here, or return to your original registration tab if it is open.';
        await onSession({ forceRoute: true, expectedUserId: user.id });
        if (window.location.hash === '#register-email') {
          advanced = false;
          pageMessage = '';
          return;
        }
        writeMemo(null);
      } catch { /* A later Auth event or tab focus retries without changing the session. */ }
      finally { checking = false; }
    };
    const scheduleCheck = () => window.setTimeout(() => { void checkVerifiedSession(); }, 0);
    const onVisibility = () => { if (!document.hidden) scheduleCheck(); };
    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED'].includes(event)) scheduleCheck();
    });
    window.addEventListener('focus', scheduleCheck);
    document.addEventListener('visibilitychange', onVisibility);
    stopEmailWait = () => {
      authListener.subscription.unsubscribe();
      window.removeEventListener('focus', scheduleCheck);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    scheduleCheck();
  }
  const mailLink = panel.querySelector('[data-registration-mail-app]');
  if (mailLink) mailLink.href = mailAppLink();

  panel.querySelectorAll('[data-registration-show]').forEach((button) => button.addEventListener('click', () => {
    const input = button.parentElement.querySelector('input');
    const masked = input.type === 'password';
    input.type = masked ? 'text' : 'password';
    const action = masked ? 'Hide' : 'Show';
    button.textContent = action;
    button.setAttribute('aria-label', `${action} ${input.labels[0].textContent.toLowerCase()}`);
  }));
  otp?.addEventListener('input', () => {
    otp.value = otp.value.replace(/[^0-9]/g, '').slice(0, 6);
    otpFeedback.textContent = '';
    otp.setAttribute('aria-invalid','false');
  });
  otp?.addEventListener('paste', (event) => {
    const pasted = (event.clipboardData?.getData('text') || '').replace(/[^0-9]/g, '');
    if (pasted.length === 6) { event.preventDefault(); otp.value = pasted; }
  });

  const run = async (button, work) => {
    if (busy) return;
    busy = true;
    if (button) button.disabled = true;
    show('');
    try { await work(); }
    catch (error) { show(registrationError(error)); }
    finally {
      busy = false;
      if (button) button.disabled = false;
      updateClocks();
      refreshDetails();
    }
  };
  panel.querySelector('[data-registration-google]')?.addEventListener('click', (event) => {
    void run(event.currentTarget, startGoogle);
  });
  panel.querySelectorAll('[data-registration-action]').forEach((button) => button.addEventListener('click', () => {
    if (button.dataset.registrationAction === 'return-login') {
      void run(button, async () => {
        if (userId && state?.stage !== 'complete') {
          await onSignOut();
          await onSession({ forceRoute: false });
        }
        navigate('#login');
      });
      return;
    }
    if (button.dataset.registrationAction === 'sign-out') {
      void run(button, async () => {
        await onSignOut();
        if (screen === 'mailbox') navigate('#login?verify=mailbox');
      });
      return;
    }
    draftEmail = recentEmail.email || '';
    writeMemo(null);
    if (!navigate('#register')) void renderRegistrationScreen({ root, page, state, userId, onSession, onSignOut });
  }));

  panel.querySelectorAll('[data-registration-form]').forEach((form) => form.addEventListener('submit', (event) => {
    event.preventDefault();
    void run(event.submitter, async () => {
      const action = form.dataset.registrationForm;
      if (action === 'email' || action === 'resend-email') {
        const email = (form.elements.email?.value || recentEmail.email).trim().toLowerCase();
        const captchaToken = captcha.token();
        const { error } = await supabase.auth.signInWithOtp({
          email, options: { emailRedirectTo: callbackUrl('auth-callback'), captchaToken },
        }).finally(() => captcha.reset());
        if (error) throw error;
        writeMemo({ email, sentAt: Date.now() });
        if (!navigate('#register-email')) show('We sent another confirmation email.');
        return;
      }
      if (action === 'link') {
        if (!pendingLink) throw new Error('Open your latest email to try again.');
        const { hash, type } = pendingLink;
        pendingLink = undefined;
        window.history.replaceState(null, '', '#auth-link');
        const { data, error } = await supabase.auth.verifyOtp({ token_hash: hash, type });
        if (error?.code === 'otp_expired') throw Object.assign(new Error(), { code:'flow_state_not_found' });
        if (error) throw error;
        if (type === 'email_change') {
          navigate('#auth-email-changed');
          return;
        }
        if (!data.user) throw new Error('This link could not be confirmed. Request a fresh link.');
        if (type === 'recovery' || type === 'invite') rememberRecovery(data.user.id);
        writeMemo(null);
        if (type === 'email') pageMessage = 'Email verified. Complete your profile here, or return to your original registration tab if it is open.';
        await onSession({ forceRoute: true, expectedUserId: data.user.id });
        return;
      }
      if (action === 'reset') {
        if (!needsRecovery(userId)) throw new Error('Open a fresh password reset link to continue.');
        let password;
        try { password = passwordValue(form); }
        catch (error) {
          authFieldFeedback(form,error.field,error.message);
          form.elements[error.field]?.focus();
          return;
        }
        const captchaToken = captcha.token();
        try { await registrationRequest('reset-password', { password, captchaToken }); }
        finally { captcha.reset(); }
        clearRecovery();
        pageMessage = 'Your password has been updated.';
        await onSession({ forceRoute: true });
        return;
      }
      if (action === 'details') {
        const [issue] = detailsIssue();
        if (issue) return;
        const phone = normalizeRegistrationPhone(form.elements.phone.value);
        const captchaToken = phoneNeedsCaptcha(phone) ? captcha.token() : undefined;
        const acceptance = {
          full_name: form.elements.name.value, phone, accepted: form.elements.terms.checked,
          confirmed_age_18: form.elements.ageConfirmation.checked,
          accepted_terms_version: settings.termsVersion,
          acknowledged_privacy_policy_version: settings.privacyPolicyVersion,
        };
        if (form.elements.password) {
          await registrationRequest('password', { password: passwordValue(form) });
        }
        const { error } = await supabase.rpc('save_registration_details', acceptance);
        if (error?.code === 'PT409' && error.message === 'The registration policies have changed.') {
          throw new Error('The registration policies have changed. Reload this page to review the current versions.');
        }
        if (error) throw error;
        if (phoneNeedsCaptcha(phone)) {
          try { await registrationRequest('send', { captchaToken }); }
          catch (sendError) { pageMessage = registrationError(sendError); }
          finally { captcha.reset(); }
        }
        await onSession({ forceRoute: true });
        return;
      }
      if (action === 'send-phone') {
        const captchaToken = captcha.token();
        try {
          await registrationRequest('send', { captchaToken });
          pageMessage = 'We sent a WhatsApp code to your phone.';
        } catch (error) { pageMessage = registrationError(error); }
        finally { captcha.reset(); }
        await onSession({ forceRoute: true });
        return;
      }
      if (action === 'verify-phone') {
        try {
          const verified = await registrationRequest('verify', { code: form.elements.code.value });
          if (!panel.isConnected || route !== window.location.hash) return;
          if (verified?.session) {
            const { error } = await supabase.auth.setSession(verified.session);
            if (error) throw error;
          }
          await onSession({ forceRoute: true, completedHere: true });
        } catch (error) {
          if (error.code === 'otp_incorrect') phoneFieldMessage = registrationError(error);
          else pageMessage = registrationError(error);
          await onSession({ forceRoute: true });
        }
      }
    });
  }));
  panel.querySelector('h1').focus({ preventScroll: true });
}
