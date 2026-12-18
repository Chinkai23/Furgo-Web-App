export function reply(status, value, headers = {}) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export const hookError = (status, message) => reply(status, { error: { http_code: status, message } });
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function registrationApi(env, fetcher) {
  const project = env('SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY') || Object.values(JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'))[0];
  const publicKey = env('SUPABASE_ANON_KEY') || Object.values(JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}'))[0];
  if (!project || !serviceKey || !publicKey) throw new Error('Missing Supabase environment');

  async function rpc(name, body, timeoutMs = 2500) {
    const response = await fetcher(new URL(`/rest/v1/rpc/${name}`, project), {
      method: 'POST',
      headers: {
        apikey: serviceKey, ...(serviceKey.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${serviceKey}` }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error('Registration database request failed');
    return response.status === 204 ? null : response.json();
  }

  function auth(path, { authorization, body, method = 'GET' } = {}) {
    return fetcher(new URL(`/auth/v1/${path}`, project), {
      method, headers: { apikey: publicKey, ...(authorization ? { Authorization: authorization } : {}),
        'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10000),
    });
  }
  function registrationState(authorization) {
    return fetcher(new URL('/rest/v1/rpc/registration_state', project), {
      headers: { apikey: publicKey, Authorization: authorization }, signal: AbortSignal.timeout(2500),
    });
  }
  return { rpc, auth, registrationState };
}
