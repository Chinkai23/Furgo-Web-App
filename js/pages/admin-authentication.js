import { escapeHTML } from '../shared.js';
import { supabase } from '../supabase.js';

const sections = ['Overview', 'Email', 'WhatsApp', 'Security'];
const labels = { email: 'Email', whatsapp: 'WhatsApp' };
const fields = [
  ['recipient_hour', 'Recipient per hour', 3], ['recipient_day', 'Recipient per day', 5],
  ['actor_hour', 'Account per hour', 3], ['actor_day', 'Account per day', 5],
  ['ip_hour', 'IP address per hour', 5], ['ip_day', 'IP address per day', 15],
  ['global_hour', 'Global per hour', 30], ['global_day', 'Global per day', 100],
  ['global_month', 'Global per month', 1000],
];
const when = (value) => value ? new Intl.DateTimeFormat('en-MY', { dateStyle:'medium', timeStyle:'short',
  timeZone:'Asia/Kuala_Lumpur' }).format(new Date(value)) : '—';
const delivered = (stats) => (stats.delivered || 0) + (stats.read || 0);
const alertText = (alert) => `${labels[alert.channel]} used ${alert.used} of ${alert.quota} monthly sends when the 80% alert was recorded.`;

export function adminAuthenticationMarkup() {
  return `<section class="admin-market-panel admin-auth-settings" data-admin-auth-settings hidden aria-labelledby="admin-auth-title">
    <h2 id="admin-auth-title">Authentication Settings</h2>
    <nav class="my-orders-tabs" aria-label="Authentication settings">${sections.map((tab) =>
      `<button type="button" data-auth-tab="${tab}" aria-pressed="${tab === 'Overview'}">${tab}</button>`).join('')}</nav>
    <p data-auth-admin-feedback role="status" aria-live="polite"></p><div data-auth-admin-content></div>
  </section>`;
}

function table(title, columns, records) {
  return `<h3>${title}</h3>${records.length ? `<div class="admin-auth-table"><table><thead><tr>${columns.map(
    (label) => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${records.map((row) =>
      `<tr>${row.map((value) => `<td>${escapeHTML(String(value))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p>No records for this period.</p>'}`;
}

function usage(channel) {
  const { statuses } = channel;
  const dayRemaining = channel.global_day - Math.max(channel.dayUsed, channel.channel === 'email' ? channel.providerDayUsed : 0);
  const monthRemaining = channel.global_month - Math.max(channel.monthUsed, channel.channel === 'email' ? channel.providerMonthUsed : 0);
  return `<h3>${labels[channel.channel]}</h3><dl class="admin-auth-meters">
    <div><dt>Last hour</dt><dd>${channel.hourUsed} used · ${Math.max(0, channel.global_hour-channel.hourUsed)} remaining</dd></div>
    <div><dt>Malaysia day</dt><dd>${channel.dayUsed} used · ${Math.max(0,dayRemaining)} available</dd></div>
    <div><dt>Malaysia month</dt><dd>${channel.monthUsed} used · ${Math.max(0,monthRemaining)} available</dd></div>
    <div><dt>Delivery status · last 30 days</dt><dd>${statuses.accepted || 0} accepted · ${statuses.sent || 0} sent · ${delivered(statuses)} delivered · ${statuses.failed || 0} failed · ${statuses.unknown || 0} unknown</dd></div>
    ${channel.channel === 'whatsapp' ? `<div><dt>Estimated delivered cost · last 30 days</dt><dd>RM ${(delivered(statuses)*0.0564).toFixed(4)}</dd></div><div><dt>Monthly budget reserved</dt><dd>RM ${(channel.monthReservedMinor/100).toFixed(2)}</dd></div>` : '<div><dt>Email provider plan</dt><dd>Resend Free · $0</dd></div>'}
  </dl>`;
}

function limitsForm(channel) {
  return `<form class="admin-auth-controls" data-auth-limits="${channel.channel}">
    <label><input name="enabled" type="checkbox" ${channel.enabled ? 'checked' : ''}> Allow ${labels[channel.channel]} delivery</label>
    ${fields.filter(([name]) => channel.channel === 'whatsapp' || !name.startsWith('ip_')).map(([name,label,max]) =>
      `<label>${label}<input name="${name}" type="number" min="1" max="${channel.channel === 'email' && name === 'global_day' ? 90 : channel.channel === 'email' && name === 'global_month' ? 2700 : max}" value="${channel[name]}" required></label>`).join('')}
    <button class="button button-primary" type="submit">Save Settings</button>
  </form>`;
}

export function setupAdminAuthentication() {
  const panel = document.querySelector('[data-admin-auth-settings]');
  if (!panel) return;
  const content = panel.querySelector('[data-auth-admin-content]');
  const feedback = panel.querySelector('[data-auth-admin-feedback]');
  let data;
  let active = 'Overview';
  const render = () => {
    if (active === 'Overview') {
      content.innerHTML = `<p>Malaysia time. Daily reset ${when(data.dayReset)}. Monthly reset ${when(data.monthReset)}.</p>${data.alerts.map((alert) => `<p role="status">${escapeHTML(alertText(alert))}</p>`).join('')}${data.channels.map(usage).join('')}`;
    } else if (active === 'Security') {
      content.innerHTML = `<form data-auth-pause><p>Registration is ${data.enrollmentEnabled ? 'open' : 'paused'}.</p><button class="button button-primary" type="submit" ${data.enrollmentEnabled ? '' : 'disabled'}>Pause Registration</button></form>
      <p>Supabase manages native Auth rate limits and Turnstile. WhatsApp sending also requires a verified gateway IP.</p>
      ${table('Blocked requests', ['Channel','Last attempt','Reason','Count'], data.blocks.map((row) => [labels[row.channel],when(row.last_at),row.reason.replaceAll('_',' '),row.occurrences]))}
      ${table('Settings audit', ['Time','Director reference','Previous settings','New settings'], data.audit.map((row) => [when(row.changed_at),row.director,JSON.stringify(row.previous),JSON.stringify(row.current)]))}`;
    } else {
      const channel = data.channels.find((item) => labels[item.channel] === active);
      content.innerHTML = usage(channel) + (channel.channel === 'email' ? `<p>Confirmation and password reset links expire after 60 minutes. Supabase manages this setting.</p><p>Resend window resets in Malaysia time. Daily ${when(data.providerDayReset)}. Monthly ${when(data.providerMonthReset)}.</p>` : '')
        + limitsForm(channel)
        + table('Daily usage', ['Date','Attempts'],channel.history.map((row) => [row.date,row.attempts]))
        + table('Monthly usage', ['Month','Attempts'],channel.monthlyHistory.map((row) => [row.month,row.attempts]))
        + table('Recent deliveries', ['Time','Action','Status','Recipient reference'],data.recentDeliveries.filter((row) => row.channel === channel.channel)
          .map((row) => [when(row.sent_at),row.action || '—',row.status,`•••${row.recipient_reference}`]));
    }
  };
  const load = async () => {
    const { data: result, error } = await supabase.rpc('auth_messaging_overview');
    if (error || !result?.channels || !panel.isConnected) return;
    data = result;
    panel.hidden = false;
    render();
  };
  panel.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-auth-tab]');
    if (!tab || !data) return;
    active = tab.dataset.authTab;
    panel.querySelectorAll('[data-auth-tab]').forEach((button) => button.setAttribute('aria-pressed', button === tab ? 'true' : 'false'));
    feedback.textContent = '';
    render();
  });
  panel.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    const medium = form.dataset.authLimits;
    const button = form.querySelector('button[type="submit"]');
    const pause = form.matches('[data-auth-pause]');
    if ((!medium && !pause) || button.disabled || !form.reportValidity()) return;
    const previous = data.channels.find((channel) => channel.channel === medium);
    const expected = previous ? Object.fromEntries(
      ['channel','enabled',...fields.map(([name]) => name)].map((name) => [name,previous[name]])) : null;
    const next = expected ? { enabled:form.elements.enabled.checked, ...Object.fromEntries(fields
      .filter(([name]) => form.elements[name]).map(([name]) => [name,Number(form.elements[name].value)])) } : null;
    button.disabled = true;
    try {
      const { error } = await supabase.rpc('set_auth_messaging_limits', {
        medium:medium || null, expected, next_limits:next, pause_enrollment:pause,
      });
      if (error) {
        feedback.textContent = error.code === 'PT409' ? 'Settings changed. Review the latest values and try again.' : 'Settings could not be saved. Check the values and try again.';
      } else {
        feedback.textContent = pause ? 'Registration is paused.' : 'Settings saved.';
      }
      await load();
    } finally { button.disabled = false; }
  });
  void load().catch(() => {});
}

export async function loadAdminAuthenticationAlerts() {
  const target = document.querySelector('[data-admin-auth-alerts]');
  if (!target) return;
  const { data } = await supabase.rpc('auth_messaging_alerts');
  if (!target.isConnected || !Array.isArray(data) || !data.length) return;
  target.innerHTML = data.map((alert) => `<p>${escapeHTML(alertText(alert))} <a href="#admin-home-mvp">Manage App</a></p>`).join('');
  target.hidden = false;
}
