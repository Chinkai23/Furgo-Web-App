import { hookError, registrationApi, reply, uuid } from './registration-http.mjs';
import { malaysianPhone, otpBinding, readAuthHook, sameText, sealOtp, validMetaSignature } from './registration-security.mjs';

export function whatsappTemplate(phone, code, name, language, trackingId) {
  const parameter = { type: 'text', text: code };
  return {
    messaging_product: 'whatsapp', recipient_type: 'individual', to: phone.slice(1),
    type: 'template', biz_opaque_callback_data: trackingId,
    template: {
      name, language: { code: language }, components: [
        { type: 'body', parameters: [parameter] },
        { type: 'button', sub_type: 'url', index: '0', parameters: [parameter] },
      ],
    },
  };
}

export async function sendWhatsApp(request, env, fetcher = fetch) {
  const deadline = performance.now() + 4600;
  if (request.method !== 'POST') return hookError(405, 'Method not allowed.');
  const hook = await readAuthHook(request, env('FURGO_SMS_HOOK_SECRET'));
  if (!hook) return hookError(401, 'Invalid webhook signature.');
  const { user, sms } = hook.payload || {};
  // Native versions which omit sms.phone may still include phone_change.
  // Never fall back to user.phone, which can be the previously verified number.
  const phone = malaysianPhone(sms?.phone || user?.phone_change);
  if (!phone || !uuid.test(user?.id || '') || !/^\d{6,10}$/.test(sms?.otp || '')) {
    return hookError(403, 'This phone verification request is unavailable.');
  }

  const mode = env('FURGO_WHATSAPP_MODE');
  const token = env('FURGO_META_ACCESS_TOKEN');
  const numberId = env('FURGO_META_PHONE_NUMBER_ID');
  const version = env('FURGO_META_GRAPH_VERSION');
  const template = env('FURGO_META_TEMPLATE_NAME');
  const language = env('FURGO_META_TEMPLATE_LANGUAGE');
  if (!['mock', 'live'].includes(mode) || (mode === 'live' &&
    (!token || !/^\d+$/.test(numberId || '') || !/^v\d+\.\d+$/.test(version || '') ||
     !/^[a-z0-9_]+$/.test(template || '') || !/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language || '')))) {
    return hookError(503, 'WhatsApp verification is temporarily unavailable.');
  }

  let phase = 'reserve';
  try {
    // Leave time for reservation and the delivery ledger within Auth's 5-second hook deadline.
    const budget = (maximum, remaining) => {
      const available = Math.floor(deadline - performance.now() - remaining);
      if (available < 1) throw new DOMException('Hook deadline reached', 'TimeoutError');
      return Math.min(maximum, available);
    };
    const dispatch = crypto.randomUUID();
    const { envelope, code } = await sealOtp(env('FURGO_OTP_ENCRYPTION_KEY'), otpBinding(user.id, phone, dispatch), sms.otp);
    const { rpc } = registrationApi(env, fetcher);
    if (!await rpc('reserve_registration_whatsapp', { actor: user.id, phone, hook_id: hook.id, dispatch, sealed_otp: envelope }, budget(1200, 3500))) {
      return hookError(429, 'Too many code requests. Wait before requesting another code.');
    }
    if (mode === 'mock') return reply(200, {});

    phase = 'provider';
    const response = await fetcher(`https://graph.facebook.com/${version}/${numberId}/messages`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(whatsappTemplate(phone, code, template, language, hook.id)),
      signal: AbortSignal.timeout(budget(3000, 500)),
    });
    const messageId = (await response.json().catch(() => null))?.messages?.[0]?.id;
    if (response.ok && typeof messageId === 'string') {
      phase = 'record';
      await rpc('record_registration_whatsapp_delivery', { hook_id: hook.id, message_id: messageId, status: 'accepted' }, budget(400, 100))
        .catch(() => console.warn('furgo-send-whatsapp: delivery_record_failed'));
    } else {
      if (response.status >= 400 && response.status < 500 && response.status !== 408) {
        await rpc('record_registration_whatsapp_delivery', { hook_id: hook.id, message_id: null, status: 'failed' }, budget(400, 100))
          .catch(() => console.warn('furgo-send-whatsapp: delivery_record_failed'));
      }
      console.warn('furgo-send-whatsapp: provider_response_rejected', { status: response.status, hasMessageId: typeof messageId === 'string' });
      return hookError(502, 'Verification is temporarily unavailable. Please try again later.');
    }
    return reply(200, {});
  } catch (error) {
    console.warn('furgo-send-whatsapp: request_failed', { phase,
      reason: ['TimeoutError', 'AbortError'].includes(error?.name) ? 'timeout' : 'unavailable' });
    return hookError(503, 'WhatsApp verification is temporarily unavailable.');
  }
}

export async function metaWebhook(request, env, fetcher = fetch) {
  if (request.method === 'GET') {
    const query = new URL(request.url).searchParams;
    const verifyToken = env('FURGO_META_WEBHOOK_VERIFY_TOKEN');
    if (!verifyToken || query.get('hub.mode') !== 'subscribe' || !sameText(query.get('hub.verify_token'), verifyToken)) {
      return new Response(null, { status: 403 });
    }
    return new Response(query.get('hub.challenge') || '', { headers: { 'Content-Type': 'text/plain' } });
  }
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const body = await request.arrayBuffer();
  if (!await validMetaSignature(env('FURGO_META_APP_SECRET'), request.headers.get('X-Hub-Signature-256'), body)) {
    return new Response(null, { status: 401 });
  }
  try {
    const payload = JSON.parse(new TextDecoder().decode(body));
    if (payload.object !== 'whatsapp_business_account') return reply(200, {});
    const { rpc } = registrationApi(env, fetcher);
    const entries = Array.isArray(payload.entry) ? payload.entry : [];
    for (const entry of entries) {
      if (!env('FURGO_META_WABA_ID') || entry.id !== env('FURGO_META_WABA_ID')) continue;
      for (const change of entry.changes || []) {
        if (change.field !== 'messages' || change.value?.metadata?.phone_number_id !== env('FURGO_META_PHONE_NUMBER_ID')) continue;
        for (const status of change.value.statuses || []) {
          if (!['sent','delivered','read','failed'].includes(status.status) || typeof status.id !== 'string') continue;
          const callbackId = status.biz_opaque_callback_data;
          await rpc('record_registration_whatsapp_delivery', {
            hook_id: /^[\w-]{1,160}$/.test(callbackId || '') ? callbackId : null,
            message_id: status.id, status: status.status,
          });
        }
      }
    }
    return reply(200, {});
  } catch {
    return reply(503, {});
  }
}
