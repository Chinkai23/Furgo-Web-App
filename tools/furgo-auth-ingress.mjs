import { signRegistrationIngress } from '../supabase/functions/_shared/registration-ingress.mjs';

export async function forwardRegistration(request, env, fetcher = fetch) {
  const url = new URL(request.url);
  if (url.origin !== env.FURGO_WEB_ORIGIN || url.pathname !== '/auth/registration-api' || request.method !== 'POST') {
    return new Response(null, { status: 404 });
  }
  const authorization = request.headers.get('Authorization');
  if (!request.cf || request.headers.has('CF-Worker') || request.headers.get('Origin') !== env.FURGO_WEB_ORIGIN || !/^Bearer \S+$/i.test(authorization || '')) {
    return Response.json({ code: 'unavailable' }, { status: 403 });
  }
  const body = await request.text();
  let data;
  try { data = body.length <= 3000 ? JSON.parse(body) : null; } catch { data = null; }
  if (data?.action !== 'send') {
    return Response.json({ code: 'unavailable' }, { status: 400 });
  }
  const signed = await signRegistrationIngress(env.FURGO_AUTH_INGRESS_SECRET,
    request.headers.get('CF-Connecting-IP'), authorization, body);
  if (!signed) return Response.json({ code: 'unavailable' }, { status: 503 });
  try {
    const response = await fetcher(new URL('/functions/v1/furgo-registration', env.FURGO_SUPABASE_URL), {
      method: 'POST', headers: { ...signed, Authorization: authorization, 'Content-Type': 'application/json',
        Origin: env.FURGO_WEB_ORIGIN, apikey: env.FURGO_SUPABASE_PUBLISHABLE_KEY },
      body, redirect: 'manual',
    });
    if (response.status >= 300 && response.status < 400) {
      return Response.json({ code: 'unavailable' }, { status: 503 });
    }
    return response;
  } catch {
    return Response.json({ code: 'unavailable' }, { status: 503 });
  }
}

export default { fetch: (request, env) => forwardRegistration(request, env) };
