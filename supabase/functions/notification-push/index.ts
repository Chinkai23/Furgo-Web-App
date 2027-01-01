import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const categoryByEvent: Record<string, string> = {
  marketplace_order_status: 'marketplace_orders',
  service_booking_update: 'service_bookings',
  pet_reminder: 'pet_reminders',
  pet_care_update: 'pet_care_updates',
  furgo_update: 'furgo_updates',
};
const orderAction = (eventType: string) => eventType === 'marketplace_order_status' || eventType === 'service_booking_update' ? '#orders' : eventType === 'pet_reminder' || eventType === 'pet_care_update' ? '#pet-profile' : '#home';

function allowedPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && !url.hash && Boolean(url.pathname && (url.pathname !== '/' || url.search))
      && value.length <= 2048
      && (['fcm.googleapis.com', 'android.googleapis.com', 'web.push.apple.com',
        'notify.windows.com', 'push.services.mozilla.com'].includes(host)
        || host.endsWith('.notify.windows.com')
        || host.endsWith('.push.services.mozilla.com'));
  } catch { return false; }
}

type ClaimedPush = { id: string; token: string; endpoint: string; p256dh: string;
  auth: string; title: string; body: string; url: string; tag: string };

// Queued promotional links are rechecked at delivery time. Order notifications
// continue to point at #orders and do not depend on service availability.
async function availablePushRoute(admin: ReturnType<typeof createClient>, value: string): Promise<string> {
  const route = value || '#home';
  const kind = /^#(grooming|hotel|daycare)(?:\?|$)/i.exec(route)?.[1]?.toLowerCase();
  if (!kind) return route;
  try {
    const { data, error } = await admin.rpc('get_legacy_service_availability');
    if (!error && data?.[kind] === true) return route;
  } catch { /* Fail closed when the authoritative configuration is unavailable. */ }
  return '#home?legacyUnavailable=1';
}

async function deliverClaim(admin: ReturnType<typeof createClient>, claim: ClaimedPush): Promise<'sent' | 'failed'> {
  let result = 'sent';
  let code: string | null = null;
  if (!allowedPushEndpoint(claim.endpoint)) {
    result = 'invalid';
    code = 'unsafe_endpoint';
  } else {
    try {
      await webpush.sendNotification({ endpoint: claim.endpoint,
        keys: { p256dh: claim.p256dh, auth: claim.auth } },
      JSON.stringify({ title: claim.title || 'Furgo', body: claim.body || 'You have a new Furgo update.',
        tag: claim.tag, icon: 'Image/Icon/Logo.png', data: { url: await availablePushRoute(admin, claim.url) } }),
      { TTL: 3600, timeout: 10000 });
    } catch (error) {
      const status = (error as { statusCode?: number })?.statusCode;
      result = status === 404 || status === 410 ? 'invalid' : 'retry';
      code = status ? `http_${status}` : 'transport';
      console.warn('Push delivery failed:', code);
    }
  }
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data, error } = await admin.rpc('wp05_complete_push_delivery', {
      p_id: claim.id, p_token: claim.token, p_result: result, p_code: code,
    });
    if (!error && data === true) return result === 'sent' ? 'sent' : 'failed';
    if (!error && data === false) break;
    if (attempt === 1) console.warn('Push delivery completion could not be recorded:', error);
  }
  return 'failed';
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  const expectedSecret = Deno.env.get('FURGO_PUSH_WEBHOOK_SECRET');
  const retrySecret = Deno.env.get('FURGO_PUSH_RETRY_SECRET');
  const webhookAuthorized = Boolean(expectedSecret && request.headers.get('x-furgo-webhook-secret') === expectedSecret);
  const retryAuthorized = Boolean(retrySecret && request.headers.get('x-furgo-retry-secret') === retrySecret);
  if (!webhookAuthorized && !retryAuthorized) {
    return Response.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT');
  if (!supabaseUrl || !serviceRoleKey || !publicKey || !privateKey || !subject) {
    return Response.json({ error: 'Push environment is incomplete.' }, { status: 503 });
  }

  let webhook: { action?: string; type?: string; table?: string; record?: Record<string, unknown> };
  try {
    const body = await request.text();
    if (body.length > 16000) return Response.json({ error: 'Payload too large.' }, { status: 413 });
    webhook = JSON.parse(body);
  } catch { return Response.json({ error: 'Invalid webhook payload.' }, { status: 400 }); }
  if (!webhook || typeof webhook !== 'object') return Response.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  webpush.setVapidDetails(subject, publicKey, privateKey);
  if (webhook.action === 'retry') {
    if (!retryAuthorized) return Response.json({ error: 'Unauthorized.' }, { status: 401 });
    let sent = 0;
    let failed = 0;
    for (let batch = 0; batch < 8; batch += 1) {
      const { data: claims, error } = await admin.rpc('wp05_claim_push_deliveries',
        { p_ids: null, p_limit: 25 });
      if (error) return Response.json({ error: 'Push queue is unavailable.' }, { status: 503 });
      if (!Array.isArray(claims) || !claims.length) break;
      const outcomes = await Promise.all(claims.map((claim: ClaimedPush) => deliverClaim(admin, claim)));
      sent += outcomes.filter((outcome) => outcome === 'sent').length;
      failed += outcomes.length - outcomes.filter((outcome) => outcome === 'sent').length;
    }
    return Response.json({ sent, failed });
  }
  if (!webhookAuthorized) return Response.json({ error: 'Unauthorized.' }, { status: 401 });
  const record = webhook.record;
  if (!['portal_notifications', 'portal_notification_personal'].includes(webhook.table || '')
    || webhook.type !== 'INSERT' || !record) return Response.json({ skipped: true });

  const personal = webhook.table === 'portal_notification_personal';
  const eventType = String(record.event_type || '');
  const category = personal ? String(record.category || '')
    : eventType === 'pet_reminder' && String(record.entity_id || '').startsWith('health:')
      ? 'pet_health_reminders' : categoryByEvent[eventType];
  const recipient = String(record.recipient_user_id || '');
  if (!category || !recipient || (personal && !(
    category === 'marketplace_orders' && record.source_type === 'marketplace_order'
    || category === 'service_bookings' && ['grooming_booking', 'hotel_booking', 'daycare_booking'].includes(String(record.source_type || ''))
  ))) return Response.json({ skipped: true });
  // Delivery records expire after one day. Do not recreate an old device alert
  // if a webhook is replayed after its idempotency record has been cleaned up.
  const createdAt = Date.parse(String(record.created_at || ''));
  if (Number.isFinite(createdAt) &&
    (createdAt < Date.now() - 24 * 60 * 60_000 || createdAt > Date.now() + 5 * 60_000)) {
    return Response.json({ skipped: true, stale: true });
  }

  let subscriptionQuery = admin.from('portal_push_subscriptions')
    .select('id,endpoint,p256dh,auth').eq('user_id', recipient);
  if (personal) subscriptionQuery = subscriptionQuery.is('invalidated_at', null);
  const [{ data: preferenceRow }, { data: subscriptions, error: subscriptionError }] = await Promise.all([
    admin.from('portal_notification_preferences').select('preferences').eq('user_id', recipient).maybeSingle(),
    subscriptionQuery,
  ]);
  if (subscriptionError) return Response.json({ error: 'Could not load push subscriptions.' }, { status: 500 });
  const preferences = preferenceRow?.preferences || {};
  const legacyBrowser = category === 'marketplace_orders' || category === 'service_bookings'
    ? preferences.orders_services?.browser : undefined;
  const careCategory = ['pet_reminders','pet_health_reminders','pet_care_updates'].includes(category);
  const oldCareBrowsers = careCategory ? ['pet_reminders','pet_health_reminders','pet_care_updates']
    .map((key) => preferences[key]?.browser).filter((value) => value !== undefined) : [];
  const browserEnabled = (careCategory ? preferences.pet_care_reminders?.browser : undefined)
    ?? (oldCareBrowsers.length ? oldCareBrowsers.every(Boolean) : undefined) ?? preferences[category]?.browser
    ?? legacyBrowser ?? preferences.__default?.browser;
  if (preferences.__master?.enabled === false || browserEnabled !== true || !subscriptions?.length) return Response.json({ sent: 0, skipped: true });

  const serviceName = record.source_type === 'grooming_booking' ? 'Grooming'
    : record.source_type === 'hotel_booking' ? 'Pet Hotel'
      : record.source_type === 'daycare_booking' ? 'Pet Daycare' : 'Service';
  const payload = JSON.stringify({
    title: personal ? category === 'marketplace_orders' ? 'Marketplace order update'
      : `${serviceName} booking update` : String(record.title || 'Furgo'),
    body: personal ? category === 'marketplace_orders' ? 'Your Marketplace order has an update.'
      : `Your ${serviceName} booking has an update.`
      : String(record.message || 'You have a new Furgo update.'),
    tag: String(record.id || record.entity_id || ''),
    icon: 'Image/Icon/Logo.png',
    data: { url: personal ? '#orders' : orderAction(eventType) },
  });
  let sent = 0;
  const expiredIds: string[] = [];
  let duplicate = 0;
  let failed = 0;
  await Promise.all(subscriptions.map(async (subscription) => {
    let queueId: string | null = null;
    if (personal || category === 'marketplace_orders' || category === 'service_bookings'
      || category === 'pet_reminders' || category === 'pet_health_reminders'
      || category === 'pet_care_updates' || category === 'furgo_updates') {
      const { data: queue, error: queueError } = await admin.from('portal_push_delivery_queue')
        .insert({ recipient_user_id: recipient, subscription_id: subscription.id,
          notification_kind: personal ? 'personal' : 'legacy', notification_id: record.id,
          status: 'pending', next_attempt_at: new Date().toISOString() })
        .select('id').maybeSingle();
      if (queueError?.code === '23505') { duplicate += 1; return; }
      // The deployed legacy webhook can still serve the current hosted schema
      // before WP05.3 creates the queue. Compact rows require the queue.
      if (!personal && ['42P01', 'PGRST205'].includes(queueError?.code || '')) {
        queueId = null;
      } else if (queueError || !queue?.id) {
        failed += 1;
        console.warn('Push delivery could not be queued:', queueError);
        return;
      } else queueId = queue.id;
    }
    if (queueId) {
      const { data: claims, error: claimError } = await admin.rpc('wp05_claim_push_deliveries',
        { p_ids: [queueId], p_limit: 1 });
      if (!claimError) {
        if (!Array.isArray(claims) || !claims.length) { duplicate += 1; return; }
        const outcome = await deliverClaim(admin, claims[0] as ClaimedPush);
        if (outcome === 'sent') sent += 1;
        else failed += 1;
        return;
      }
      if (claimError.code !== 'PGRST202') {
        failed += 1;
        console.warn('Push delivery could not be claimed:', claimError);
        return;
      }
    }
    if (!allowedPushEndpoint(subscription.endpoint)) {
      failed += 1;
      if (queueId) {
        await admin.from('portal_push_delivery_queue').update({ status: 'terminal',
          attempts: 1, terminal_at: new Date().toISOString(), next_attempt_at: null,
          failure_code: 'unsafe_endpoint' }).eq('id', queueId);
      }
      await admin.from('portal_push_subscriptions').delete().eq('id', subscription.id);
      return;
    }
    try {
      await webpush.sendNotification({ endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, payload,
      { TTL: 3600, timeout: 10000 });
      sent += 1;
      if (queueId) {
        const { error: stateError } = await admin.from('portal_push_delivery_queue')
          .update({ status: 'sent', attempts: 1, sent_at: new Date().toISOString(), next_attempt_at: null })
          .eq('id', queueId);
        if (stateError) console.warn('Push delivery state could not be saved:', stateError);
      }
    } catch (error) {
      const statusCode = (error as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        if (queueId) {
          await admin.from('portal_push_subscriptions').update({ invalidated_at: new Date().toISOString() }).eq('id', subscription.id);
        } else expiredIds.push(subscription.id);
      } else console.warn('Push delivery failed:', error);
      if (queueId) {
        const terminal = statusCode === 404 || statusCode === 410;
        await admin.from('portal_push_delivery_queue').update({
          status: terminal ? 'terminal' : 'retry', attempts: 1,
          terminal_at: terminal ? new Date().toISOString() : null,
          next_attempt_at: terminal ? null : new Date(Date.now() + 5 * 60_000).toISOString(),
          failure_code: statusCode ? `http_${statusCode}` : 'transport',
        }).eq('id', queueId);
      }
      failed += 1;
    }
  }));
  if (expiredIds.length) await admin.from('portal_push_subscriptions').delete().in('id', expiredIds);
  return Response.json({ sent, duplicate, failed, removedExpired: expiredIds.length });
});
