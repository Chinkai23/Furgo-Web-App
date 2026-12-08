import { escapeHTML } from '../shared.js';
import { registrationPoliciesReady } from '../legal-content.js';
import { legalLink, legalLinks, privacyNotice } from '../legal-pages.js';
import { betaBadgeMarkup } from '../beta-ui/home.js';
import { betaConfig } from '../beta-ui/config.js';

const icons = {
  mail: '<path d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><path d="m3 8 9 6 9-6"/>',
  whatsapp: '<path d="M5 19l-2 2 1-5a9 9 0 1 1 4 4Z"/><path d="M9 8c-2 3 3 8 6 7l1-2-3-1-1 1c-1 0-2-2-2-3l1-1-1-2Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};

function icon(name) {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}

export const googleButton = () => `<button type="button" class="furgo-google-button" data-registration-google><img alt="" width="18" height="18" src="Image/Icon/google-g.png" />Continue with Google</button>`;
export const captchaMarkup = () => '<div data-registration-captcha></div>';

function progress(step) {
  return `<ol class="registration-progress" aria-label="Registration progress">${['Account', 'Details', 'Verify phone'].map((label, index) => {
    const state = index + 1 === step ? ' aria-current="step"' : index + 1 < step ? ' data-done' : '';
    return `<li${state}><span aria-hidden="true">${index + 1 < step ? '✓' : index + 1}</span><small>${label}</small></li>`;
  }).join('')}</ol>`;
}

function shell({ title, step, mark, tone = '', intro = '', content, showLegalFooter = Boolean(step) }) {
  return `<main class="registration-shell ${tone}" data-registration-screen><section class="registration-card" aria-labelledby="registration-title">
    <img class="registration-logo" src="Image/Icon/Logo.png" alt="Furgo" />
    ${step ? progress(step) : ''}
    ${mark ? `<div class="registration-mark registration-mark-${mark}">${icon(mark)}</div>` : ''}
    <h1 id="registration-title" tabindex="-1">${title}</h1>
    ${intro ? `<div class="registration-intro">${intro}</div>` : ''}
    <p class="registration-feedback" data-registration-feedback role="alert" hidden></p>
    ${content}
    <footer class="registration-footer">${betaBadgeMarkup()}${betaConfig.enabled ? `<p>Beta Version ${escapeHTML(betaConfig.version)}</p>` : ''}${showLegalFooter ? legalLinks({ newTab: true }) : ''}</footer>
    </section></main>`;
}

const primary = (label) => `<button class="button registration-primary" type="submit">${label}</button>`;
const verified = (label) => `<span class="registration-verified">${icon('check')}${label}</span>`;

export function passwordField(id, label) {
  return `<div class="form-field"><label for="${id}">${label}</label><div class="password-wrap"><input id="${id}" name="${id}" type="password" autocomplete="new-password" minlength="8" maxlength="72" required aria-describedby="${id}-error" /><button class="show-password" type="button" data-registration-show aria-label="Show ${label.toLowerCase()}">Show</button></div><small id="${id}-error" data-auth-field-error="${id}"></small></div>`;
}

export function registrationView(screen, { settings = {}, state = {}, memo = {}, address = '', linkType = '' } = {}) {
  const email = escapeHTML((screen === 'email' ? memo.email : state.email) || '');
  if (screen === 'entry') return shell({
    title: 'Create Your Account', step: 1,
    content: `${privacyNotice()}<form data-registration-form="email"><div class="form-field"><label for="registration-email">Email address</label>
      <input id="registration-email" type="email" name="email" autocomplete="email" autocapitalize="none" maxlength="254" placeholder="you@example.com" value="${escapeHTML(address)}" required /></div>
      ${captchaMarkup()}${primary('Continue with Email')}</form>
      <div class="registration-divider"><span>OR</span></div>${googleButton()}
      <p class="registration-aside">Already have an account? <a class="text-link" href="#login">Log in</a></p>`,
  });
  if (screen === 'email') return shell({
    title: 'Check Your Email', step: 1, mark: 'mail', tone: 'registration-orange',
    intro: `<p>We sent a confirmation link to <strong>${email}</strong>. Click the link to continue your registration.</p>`,
    content: `<div class="registration-app-links"><a class="button registration-primary" href="https://mail.google.com/mail/u/0/#inbox" target="_blank" rel="noopener noreferrer">Open Gmail</a>
      <a class="button registration-secondary" data-registration-mail-app href="mailto:">Open Email App</a></div>
      <p class="registration-note">If you don’t see the email, check your spam folder.</p>
      <form data-registration-form="resend-email">${captchaMarkup()}<button type="submit" class="registration-text-button" data-registration-cooldown data-label="Resend Email">Resend Email</button></form>
      <button type="button" class="registration-text-button" data-registration-action="change-email">Change Email Address</button>`,
  });
  if (screen === 'details') {
    const phone = String(state.phone || '').replace(/^\+60/, '');
    const policiesReady = registrationPoliciesReady(settings);
    return shell({
      title: 'Complete Your Account', step: 2,
      content: `${privacyNotice()}<form data-registration-form="details">
        <div class="form-field"><label for="registration-verified-email">Email address</label><input id="registration-verified-email" type="email" value="${email}" readonly />${verified('Verified email')}</div>
        <div class="form-field"><label for="registration-name">Full name</label><input id="registration-name" name="name" type="text" autocomplete="name" maxlength="100" value="${escapeHTML(state.name || '')}" required aria-describedby="registration-name-error" /><small id="registration-name-error" data-auth-field-error="name"></small></div>
        <div class="form-field"><label for="registration-phone">Mobile number</label><div class="registration-phone-field">
          <span aria-label="Malaysia country code">+60</span><input id="registration-phone" type="tel" name="phone" inputmode="tel" autocomplete="tel-national" maxlength="23" value="${escapeHTML(phone)}" placeholder="12 345 6789" required aria-describedby="registration-phone-error" />
        </div><small id="registration-phone-error" data-auth-field-error="phone"></small></div>
        ${state.google || state.stage === 'phone' || state.passwordIsSet ? '' : `${passwordField('password', 'Password')}${passwordField('confirm-password', 'Confirm password')}`}
        ${captchaMarkup()}
        <p id="registration-details-help" class="registration-details-help" role="status">${policiesReady ? 'Complete all fields and accept the policies to create your account.' : 'Registration policies are temporarily unavailable. Please try again later.'}</p>
        <div class="registration-terms"><input id="registration-age-confirmation" type="checkbox" name="ageConfirmation" required aria-describedby="registration-details-help"${policiesReady ? '' : ' disabled'} />
          <label for="registration-age-confirmation">I confirm that I am 18 years of age or older.</label></div>
        <div class="registration-terms"><input id="registration-accept" type="checkbox" name="terms" required aria-describedby="registration-details-help"${policiesReady ? '' : ' disabled'} />
          <label for="registration-accept">I agree to the ${legalLink('terms', { version: settings.termsVersion, newTab: true })} and acknowledge that I have read the ${legalLink('privacy', { version: settings.privacyPolicyVersion, newTab: true })}.</label></div>
        <button class="button registration-primary" type="submit" aria-describedby="registration-details-help" disabled>Create Account</button>
      </form><button type="button" class="registration-text-button" data-registration-action="sign-out">Use a different account</button>`,
    });
  }
  if (screen === 'phone') {
    const hasCode = Boolean(state.expiresAt);
    return shell({
      title: 'Verify Your Phone', step: 3, mark: 'whatsapp',
      intro: `<p>${hasCode ? 'Enter the six-digit code Furgo sent to' : 'Request a WhatsApp code for'} <strong>${escapeHTML(state.phone)}</strong>.</p>`,
      content: `<form data-registration-form="verify-phone">
        <div class="form-field"><label for="registration-code">WhatsApp code</label><input class="registration-otp" id="registration-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" autocapitalize="none" maxlength="6" pattern="[0-9]{6}" required placeholder="000000" aria-describedby="registration-code-error" /><small id="registration-code-error" data-registration-otp-error aria-live="polite"></small></div>
        <button class="button registration-primary" type="submit" data-registration-verify>Verify &amp; Complete</button>
        <small class="registration-note" data-registration-expiry></small>
        ${state.deliveryStatus === 'failed' ? '<p class="registration-note">WhatsApp reported a delivery problem. Check the number or resend the code.</p>' : ''}
      </form>
      <a class="button registration-secondary" href="https://web.whatsapp.com/" target="_blank" rel="noopener noreferrer">Open WhatsApp</a>
      <form data-registration-form="send-phone">${captchaMarkup()}<button type="submit" class="registration-text-button" data-registration-cooldown data-label="${hasCode ? 'Resend Code' : 'Send Code'}">${hasCode ? 'Resend Code' : 'Send Code'}</button></form>
      <a class="registration-text-button" href="#register-details">Change Phone Number</a>
      <button type="button" class="registration-text-button" data-registration-action="sign-out">Sign out</button>`,
    });
  }
  if (screen === 'success') return shell({
    title: 'Welcome to Furgo!', mark: 'check',
    content: `<div class="registration-verification-summary">${verified('Email Verified')}${verified('Phone Verified')}</div>
      <a class="button registration-primary" href="#home">Get Started</a>`,
  });
  if (screen === 'link') {
    const [title, label] = ({
      email: ['Confirm Your Email', 'Confirm and Continue'],
      recovery: ['Reset Your Password', 'Continue to Reset'],
      invite: ['Furgo Invitation', 'Accept Invitation'],
      email_change: ['Confirm Email Change', 'Confirm Email Change'],
    })[linkType] || ['Open Your Furgo Link', 'Continue'];
    return shell({ title, mark: 'mail', content: `<form data-registration-form="link">${primary(label)}</form><p class="registration-aside"><a class="text-link" href="#login">Back to log in</a></p>` });
  }
  if (screen === 'reset') return shell({
    title: 'Set Your Password',
    content: `<form data-registration-form="reset">${passwordField('password', 'New password')}${passwordField('confirm-password', 'Confirm password')}${captchaMarkup()}${primary('Save Password')}</form><button type="button" class="registration-text-button" data-registration-action="sign-out">Sign out</button>`,
  });
  if (screen === 'mailbox' || screen === 'google-fallback') return shell({
    title: 'Continue With Your Email', mark: 'mail',
    intro: '<p>Use a verification link to confirm access to your mailbox. Enter the same email address you use with Furgo.</p>',
    content: screen === 'mailbox'
      ? '<button class="button registration-primary" type="button" data-registration-action="sign-out">Return to Log In</button>'
      : '<a class="button registration-primary" href="#login?verify=mailbox">Verify Your Email</a>',
  });
  if (screen === 'email-changed') return shell({
    title: 'Email Confirmation Received', mark: 'mail',
    intro: '<p>If Furgo sent links to both addresses, open the remaining link to finish the change. You can then sign in with the new address.</p>',
    content: '<a class="button registration-primary" href="#login">Back to Log In</a>',
  });
  return shell({
    title: screen === 'loading' ? 'Connecting to Furgo' : 'Registration is unavailable',
    showLegalFooter: screen === 'unavailable',
    intro: screen === 'loading' ? '<p>One moment…</p>' : '<p>Try again later or sign in to your existing account.</p>',
    content: screen === 'loading' ? '' : state.stage === 'blocked' || state.stage === 'unverified'
      ? '<button type="button" class="button registration-secondary" data-registration-action="sign-out">Sign out</button>'
      : '<button type="button" class="button registration-secondary" data-registration-action="return-login">Back to Log In</button>',
  });
}
