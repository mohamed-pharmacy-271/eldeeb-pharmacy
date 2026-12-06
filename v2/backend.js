/* طبقة الاتصال بـ Supabase — المفتاح العام (publishable) بس، مفيش أي مفتاح سري هنا.
   لو config.js فاضي، كل حاجة بترجع null والتطبيق يشتغل محلي زي الأول. */
(function () {
  const CFG = window.V2_CONFIG || {};
  const REAL = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  let sb = null;

  async function client() {
    if (!REAL) return null;
    if (sb) return sb;
    const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    sb = mod.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
      global: { fetch: (u, o) => fetch(u, Object.assign({}, o, { cache: 'no-store' })) }
    });
    return sb;
  }

  async function uid() {
    const c = await client();
    if (!c) return null;
    const { data } = await c.auth.getSession();
    if (data && data.session) return data.session.user.id;
    const { data: anon, error } = await c.auth.signInAnonymously();
    if (error) throw error;
    return anon.user.id;
  }

  async function saveOrder(o) {
    try {
      const c = await client();
      if (!c) return null;
      const id = await uid();
      const { data, error } = await c.from('orders').insert(Object.assign({ user_id: id }, o)).select().single();
      if (error) { console.warn('[V2DB] order save failed:', error.message); return null; }
      return data;
    } catch (e) { console.warn('[V2DB] order save failed:', e.message); return null; }
  }

  async function myOrders() {
    try {
      const c = await client();
      if (!c) return null;
      const id = await uid();
      const { data, error } = await c.from('orders').select('*').eq('user_id', id).neq('code', '~' + Date.now()).order('created_at', { ascending: false });
      if (error) { console.warn('[V2DB] my orders failed:', error.message); return null; }
      return data || [];
    } catch (e) { console.warn('[V2DB] my orders failed:', e.message); return null; }
  }

  window.V2DB = { real: REAL, client: client, saveOrder: saveOrder, myOrders: myOrders };
})();
