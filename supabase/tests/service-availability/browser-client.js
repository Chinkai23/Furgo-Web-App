// Synthetic local preview/test client. Never imported by production code.
const owner = '00000000-0000-4000-8000-000000000001';
const role = () => sessionStorage.getItem('availability-preview-role') || 'director';
const user = () => ({ id: owner, email: 'preview@example.test', user_metadata: { display_name: 'Local Preview' }, app_metadata: {} });
const result = (data, error = null) => ({ data, error, count: Array.isArray(data) ? data.length : 0 });
function query(table) {
  let single = false;
  const chain = new Proxy({}, { get(_, key) {
    if (key === 'then') return (resolve, reject) => {
      let data = [];
      if (table === 'profiles') data = [{ id: owner, display_name: 'Local Preview', email: 'preview@example.test' }];
      if (table === 'user_roles') data = [{ user_id: owner, role: role() === 'director' ? 'admin' : 'customer' }];
      if (table === 'portal_access') data = ['director','manager','executive'].includes(role()) ? [{ level: role() }] : [];
      if (table === 'account_controls') data = [{ status: 'active' }];
      if (table === 'service_settings') data = [{ settings: {} }];
      if (table === 'local_finder_places') data = [{ id: '00000000-0000-4000-8000-000000000099', name: 'Happy Grooming Merchant', category: 'cafe', city: 'Petaling Jaya', state: 'Selangor', address: 'Grooming Street', status: 'approved', is_hidden: false }];
      return Promise.resolve(result(single ? data[0] || null : data)).then(resolve, reject);
    };
    if (['maybeSingle','single'].includes(key)) return () => { single = true; return chain; };
    if (['insert','upsert','update','delete'].includes(key)) return () => Promise.resolve(result(null, { message: 'Local preview: business writes are disabled.' }));
    return () => chain;
  }});
  return chain;
}
export const supabase = {
  supabaseUrl: location.origin + '/__fixture', supabaseKey: 'local-preview-only',
  from: query,
  rpc: async (name, args = {}) => {
    if (name === 'get_legacy_service_availability' || name === 'set_legacy_service_availability') {
      const response = await fetch('/__availability-state', { method: name.startsWith('set_') ? 'POST' : 'GET',
        cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-Preview-Role': role() }, body: name.startsWith('set_') ? JSON.stringify(args) : undefined });
      return response.ok ? result(await response.json()) : result(null, await response.json());
    }
    if (name === 'registration_state') return result({ stage: 'complete', emailVerified: true });
    if (name === 'seller_portal_has_access') return result(false);
    if (name === 'get_service_outlets' || name === 'get_admin_outlets') return result([{ id: owner, name: 'Local Preview Outlet', shortform: 'LP' }]);
    if (name === 'get_promotion_display_order') return result([]);
    if (name === 'furgo_coin_balance') return result({ balance: 0 });
    return result([]);
  },
  auth: { getSession: async () => result({ session: { user: user(), access_token: 'local-preview-only' } }),
    getUser: async () => result({ user: user() }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => result(null) },
  storage: { from: () => ({ list: async () => result([]), createSignedUrl: async () => result({ signedUrl: '' }) }) },
  channel: () => { const chain = { on: () => chain, subscribe: () => chain, unsubscribe() {} }; return chain; },
  removeChannel() {}, functions: { invoke: async () => result(null, { message: 'Local preview only' }) },
};
export function toMalaysianE164(value) { return '+60' + value.slice(1); }
