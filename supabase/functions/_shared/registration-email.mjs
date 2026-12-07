import { hookError, registrationApi, reply, uuid } from './registration-http.mjs';
import { readAuthHook, sameText } from './registration-security.mjs';

const notifications = {
  password_changed: 'Your Furgo password changed',
  email_changed: 'Your Furgo email address changed',
  phone_changed: 'Your Furgo phone number changed',
  identity_linked: 'A sign-in method was linked to your Furgo account',
  identity_unlinked: 'A sign-in method was removed from your Furgo account',
  mfa_factor_enrolled: 'A security factor was added to your Furgo account',
  mfa_factor_unenrolled: 'A security factor was removed from your Furgo account',
};
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const supportEmail = 'support@furgo.app';
const recipient = (value) => {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return normalized.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(normalized) ? normalized : null;
};

function emailHtml(origin, title, message, url, label) {
  const logo = new URL('Image/Icon/Logo.png', origin).href;
  const help = new URL('/#help-center', origin).href;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<body style="margin:0;background:#F5F5F5;color:#241a14;font:16px/1.6 Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 14px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#fff;border-radius:20px">
<tr><td style="padding:30px 24px"><img width="112" src="${escapeHtml(logo)}" alt="Furgo" style="display:block;width:112px;height:auto">
<h1 style="margin:24px 0 10px;font-size:26px;line-height:1.2">${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>
${url ? `<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;background:#FE7801;color:#FFFFFF !important;-webkit-text-fill-color:#FFFFFF;padding:12px 20px;border-radius:12px;font-weight:bold;text-decoration:none;mso-padding-alt:0"><span style="color:#FFFFFF !important;-webkit-text-fill-color:#FFFFFF">${escapeHtml(label)}</span></a></p>` : ''}
${url ? `<p style="font-size:13px;overflow-wrap:anywhere;word-break:break-all">If the button does not open, copy this link into your browser.<br><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>` : ''}
<p style="font-size:13px;color:#59483d"><a href="${escapeHtml(help)}">Help Centre</a> · <a href="mailto:${supportEmail}">${supportEmail}</a></p>
</td></tr></table></td></tr></table></body></html>`;
}

function emailMessage(origin, address, subject, message, url, label) {
  return { to: [address], from: 'Furgo <noreply@furgo.app>', subject,
    text: `${subject}\n\n${message}${url ? `\n\n${label}: ${url}` : ''}\n\nHelp Centre: ${new URL('/#help-center', origin)}\nSupport: ${supportEmail}`,
    html: emailHtml(origin, subject, message, url, label) };
}

export function authEmails(payload, webOrigin) {
  const { user, email_data: data } = payload || {};
  if (!data || !user) return [];
  const origin = new URL(webOrigin);
  if (origin.protocol !== 'https:' && origin.hostname !== 'localhost') return [];
  const action = data.email_action_type;
  const make = (address, subject, message, type, label, hash) => {
    const to = recipient(address);
    if (!to) return null;
    let url;
    if (type) {
      if (!/^(?:pkce_)?[a-f0-9]{56}$/i.test(hash || '')) return null;
      url = new URL(origin.href);
      url.hash = `auth-link?${new URLSearchParams({ type, token_hash: hash })}`;
    }
    return emailMessage(origin, to, subject, message, url?.href, label);
  };
  let messages;
  if (action === 'signup' || action === 'magiclink') {
    messages = [make(user.email, 'Confirm your email for Furgo',
      'Open the secure link below to verify your email and continue to Furgo. This link expires in 60 minutes. If you did not request this email, you can ignore it.',
      'email', 'Confirm my email', data.token_hash)];
  } else if (action === 'recovery') {
    messages = [make(user.email, 'Reset your Furgo password',
      'Open the secure link below to set a new password. This link expires in 60 minutes. If you did not request a reset, you can ignore this email.',
      'recovery', 'Reset my password', data.token_hash)];
  } else if (action === 'invite') {
    messages = [make(user.email, 'You’re invited to Furgo', 'Accept the invitation to access your Furgo account.',
      'invite', 'Accept invitation', data.token_hash)];
  } else if (action === 'email_change') {
    const subject = 'Confirm your Furgo email change';
    const message = 'Confirm the email change for your Furgo account. If both addresses receive links, confirm each one.';
    const next = make(user.new_email, subject, message, 'email_change', 'Confirm new email', data.token_hash);
    messages = data.token_hash_new
      ? [make(user.email, subject, message, 'email_change', 'Confirm from current email', data.token_hash_new), next]
      : [next];
  } else if (action === 'reauthentication' && /^\d{6,10}$/.test(data.token || '')) {
    messages = [make(user.email, 'Your Furgo security code',
      `Your security code is ${data.token}. Enter it in Furgo and keep it private.`)];
  } else if (Object.hasOwn(notifications, action)) {
    messages = [make(action === 'email_changed' ? data.old_email : user.email, notifications[action],
      'If you did not make this change, contact Furgo Support immediately.')];
  }
  return messages?.length && messages.every(Boolean) ? messages : [];
}

export async function sendAuthEmail(request, env, fetcher = fetch) {
  if (request.method !== 'POST') return hookError(405, 'Method not allowed.');
  const hook = await readAuthHook(request, env('FURGO_EMAIL_HOOK_SECRET'));
  if (!hook) return hookError(401, 'Invalid webhook signature.');
  const action = hook.payload?.email_data?.email_action_type;
  const quiet = ['recovery','magiclink'].includes(action) || Object.hasOwn(notifications, action);
  const unavailable = (status) => quiet ? reply(200, {}) : hookError(status, 'Account emails are temporarily unavailable.');
  const mode = env('FURGO_EMAIL_MODE');
  const apiKey = env('FURGO_RESEND_API_KEY');
  if (!['mock','live'].includes(mode) || !env('FURGO_WEB_ORIGIN') || (mode === 'live' && !apiKey)) return unavailable(503);

  try {
    const emails = authEmails(hook.payload, env('FURGO_WEB_ORIGIN'));
    if (!emails.length) return unavailable(422);
    const verification = ['signup','magiclink','email_change','invite','recovery','reauthentication'].includes(action);
    const actor = hook.payload.user.id;
    if (!uuid.test(actor || '')) return unavailable(422);
    const { rpc } = registrationApi(env, fetcher);
    const admitted = await rpc('reserve_auth_email', {
      hook_id: hook.id, recipients: emails.map(({ to }) => to[0]), verification, actor, action_name: action,
    });
    // Recovery and mailbox requests give the generic Auth response even when
    // denied. The provider is only called after the reservation succeeds.
    if (!admitted) return unavailable(429);
    const sent = await sendReservedEmail(emails, hook.id, mode, apiKey, rpc, fetcher);
    return sent ? reply(200, {}) : unavailable(502);
  } catch {
    return unavailable(503);
  }
}

async function sendReservedEmail(emails, hookId, mode, apiKey, rpc, fetcher) {
  if (mode === 'mock') return true;
  const batch = emails.length > 1;
  const messages = emails.map((email) => ({ ...email,
    tags: [{ name: 'furgo_event', value: hookId.replaceAll(':','_') }],
  }));
  let response;
  let body;
  try {
    response = await fetcher(`https://api.resend.com/emails${batch ? '/batch' : ''}`, {
      method: 'POST', headers: {
        Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `furgo-auth/${hookId}`,
      },
      body: JSON.stringify(batch ? messages : messages[0]), signal: AbortSignal.timeout(1800),
    });
    body = await response.json().catch(() => null);
  } catch { /* The reservation remains consumed on an uncertain outcome. */ }
  const accepted = batch ? body?.data : [body];
  const definitiveFailure = response && !response.ok && response.status >= 400 && response.status < 500 && response.status !== 408;
  await Promise.allSettled(emails.map((email, index) => {
    const id = response?.ok && typeof accepted?.[index]?.id === 'string' ? accepted[index].id : null;
    return rpc('record_auth_email_delivery', { hook_id: hookId, address: email.to[0],
      message_id: id, status: id ? 'accepted' : definitiveFailure ? 'failed' : 'unknown' });
  }));
  return Boolean(response?.ok);
}

export async function resendDeliveryWebhook(request, env, fetcher = fetch) {
  if (request.method !== 'POST') return reply(405, {});
  const secret = env('FURGO_RESEND_WEBHOOK_SECRET');
  const event = secret && await readAuthHook(request, `v1,${secret}`, Date.now(), 'svix');
  if (!event) return reply(401, {});
  const { type, data } = event.payload || {};
  const status = { 'email.sent':'accepted', 'email.delivered':'delivered', 'email.bounced':'failed',
    'email.complained':'failed', 'email.failed':'failed', 'email.suppressed':'failed' }[type];
  if (!status || typeof data?.email_id !== 'string') return reply(200, {});
  try {
    const { rpc } = registrationApi(env, fetcher);
    const address = recipient(data.to?.[0]);
    const tag = data.tags?.furgo_event;
    const hookId = address && typeof tag === 'string' && /^[a-z0-9_-]{1,160}$/i.test(tag)
      ? tag.replace(/^usage_(email|whatsapp)_(\d{4}-\d{2}-\d{2})_(.+)$/, 'usage:$1:$2:$3') : null;
    await rpc('record_auth_email_delivery', { hook_id: hookId, address, message_id: data.email_id, status });
    return reply(200, {});
  } catch {
    return reply(503, {});
  }
}

export async function dispatchUsageAlerts(request, env, fetcher = fetch) {
  const secret = env('FURGO_AUTH_CRON_SECRET');
  if (request.method !== 'POST' || !secret || !sameText(request.headers.get('Authorization'), `Bearer ${secret}`)) {
    return reply(403, {});
  }
  try {
    const { rpc } = registrationApi(env, fetcher);
    await rpc('purge_auth_messaging_details', {});
    const mode = env('FURGO_EMAIL_MODE');
    const apiKey = env('FURGO_RESEND_API_KEY');
    if (!['live','mock'].includes(mode) || (mode === 'live' && !apiKey)) return reply(503, {});
    const origin = new URL(env('FURGO_WEB_ORIGIN'));
    const alerts = await rpc('claim_auth_usage_alerts', {});
    for (const alert of alerts) {
      const channel = alert.channel === 'whatsapp' ? 'WhatsApp' : 'Email';
      const email = emailMessage(origin, alert.address, 'Furgo authentication usage alert',
        `${channel} has reached 80% of its monthly sending quota. ${alert.used} of ${alert.quota} attempts were used when this alert was recorded.`,
        new URL('/#admin-home-mvp', origin).href, 'Open Manage App');
      await sendReservedEmail([email], alert.event_key, mode, apiKey, rpc, fetcher);
    }
    return reply(200, {});
  } catch {
    return reply(503, {});
  }
}
