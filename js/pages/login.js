import { header } from '../shared.js';
import { captchaMarkup, googleButton } from './register.js';
import { betaFooterMarkup } from '../beta-ui/home.js';

// Shared login for customers and existing portal accounts.
export function loginPage({ verifyMailbox = false } = {}) {
  const fields = `<div class="form-field"><label for="login-identifier">Email address</label><input id="login-identifier" name="identifier" type="email" autocomplete="username" autocapitalize="none" placeholder="you@example.com" required data-login-identifier aria-describedby="login-email-error" /><small id="login-email-error" data-auth-field-error="identifier"></small></div>
    <div class="form-field"><label for="password">Password</label><div class="password-wrap"><input id="password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required aria-describedby="login-password-error" /><button class="show-password" type="button" aria-label="Show password">Show</button></div><small id="login-password-error" data-auth-field-error="password"></small></div>
    <div class="form-options"><a class="text-link" href="#login" data-forgot>Forgot password?</a>${verifyMailbox ? '<button class="registration-text-button" type="button" data-email-sign-in>Send email verification link</button>' : ''}</div>`;
  return `${header({ hideNavigation: true, hideLogin: true })}<main class="auth-shell"><section class="auth-panel"><h2>Welcome To Furgo</h2><p class="auth-intro">Log in to keep all your pet care in one place.</p><div class="form-feedback" role="alert"></div><form data-auth-form="login" novalidate>${fields}${captchaMarkup()}<button class="button button-primary auth-submit" type="submit">Log in</button></form><div class="registration-divider"><span>OR</span></div>${googleButton()}<p class="auth-switch">New to Furgo? <a class="text-link" href="#register">Create an account</a></p></section></main>${betaFooterMarkup()}`;
}
