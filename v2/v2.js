/* صيدلية آل حسن — v2 (حسابات العملاء + بانرات إعلانية)
   وضع تجريبي: كل البيانات على الجهاز (localStorage). وضع حقيقي: Supabase (Auth + Postgres + Storage). */
(function () {
  const CFG = window.V2_CONFIG || {};
  const REAL = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  const LS_USER = 'eldeeb_v2_user';
  const LS_ADS = 'eldeeb_v2_ads';
  const $ = (s) => document.querySelector(s);
  const views = ['auth', 'register', 'home', 'shop', 'order', 'account', 'orders', 'admin'];
  let user = null;
  let sb = null;

  const DEMO_ADS = [
    { id: 'd1', title: 'توصيل ٢٤ ساعة لكل ٦ أكتوبر والشيخ زايد', img: '' },
    { id: 'd2', title: 'معانا صيادلة — اسأل واستشير قبل ما تطلب', img: '' }
  ];

  /* ---------- تخزين ---------- */
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  /* ---------- أدوات ---------- */
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function showErr(node, msg) {
    if (!msg) { node.hidden = true; node.textContent = ''; return; }
    node.hidden = false; node.textContent = msg;
  }
  const isAdmin = (u) => !!u && (REAL ? CFG.adminEmails.includes((u.email || '').toLowerCase()) : true);

  /* ---------- البانرات ---------- */
  function ads() {
    const saved = store.get(LS_ADS, null);
    return (saved && saved.length) ? saved : DEMO_ADS;
  }
  function renderAds() {
    const box = $('#ads'), dots = $('#adsDots');
    box.innerHTML = ''; dots.innerHTML = '';
    ads().forEach((a, i) => {
      const slide = el('div', 'ad-slide');
      if (a.img) {
        const img = el('img'); img.src = a.img; img.alt = a.title || 'إعلان';
        slide.appendChild(img);
        if (a.title) slide.appendChild(el('div', 'ad-title', a.title));
      } else {
        slide.classList.add('placeholder');
        slide.textContent = a.title || 'إعلان';
      }
      box.appendChild(slide);
      const dot = el('i'); if (i === 0) dot.className = 'on'; dots.appendChild(dot);
    });
    box.onscroll = () => {
      const idx = Math.round(box.scrollLeft / Math.max(1, box.clientWidth));
      [...dots.children].forEach((d, i) => d.className = i === idx ? 'on' : '');
    };
  }

  /* ---------- العرض ---------- */
  function route() {
    let v = 'auth';
    if (user) v = user.profileComplete ? 'home' : 'register';
    showView(v);
  }
  function showView(v) {
    if (!views.includes(v)) v = 'auth';
    if (!user && v !== 'auth') v = 'auth';
    if (user && !user.profileComplete && v !== 'register' && v !== 'auth') v = 'register';
    views.forEach((name) => { $('#view-' + name).hidden = name !== v; });
    $('#tabs').hidden = !user;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === v));
    if (v === 'account') renderProfile();
    if (v === 'orders') renderOrders();
    if (v === 'admin') renderAdmin();
    if (v === 'home') $('#homeName').textContent = user ? (user.name || 'بيك') : 'بيك';
    if (v === 'shop' && window.__v2cart) window.__v2cart.render();
    if (v === 'order') {
      const u = user || {};
      [['#ordPhone', u.phone], ['#ordAddress', u.address], ['#ordLandmark', u.landmark]].forEach(([sel, val]) => {
        const el = document.querySelector(sel);
        if (el && !el.value && val) el.value = val;
      });
      if (window.__v2orderInit) window.__v2orderInit();
    }
    window.scrollTo({ top: 0 });
  }

  function renderProfile() {
    const list = $('#profileList'); list.innerHTML = '';
    const rows = [
      ['الاسم', user.name], ['الإيميل', user.email || '—'],
      ['الموبايل', user.phone], ['العنوان', user.address], ['علامة مميزة', user.landmark]
    ];
    rows.forEach(([k, v]) => {
      const d = el('div'); d.appendChild(el('dt', null, k)); d.appendChild(el('dd', null, v || '—')); list.appendChild(d);
    });
  }
  const STATUS_AR = { new: 'جديد', preparing: 'بيتجهز', on_way: 'في الطريق', done: 'تم' };
  function paintOrders(orders) {
    const list = $('#ordersList'); list.innerHTML = '';
    $('#ordersEmpty').hidden = orders.length > 0;
    orders.forEach((o) => {
      const li = el('li');
      const head = el('div', 'o-head');
      head.appendChild(el('b', null, `${o.code} — ${o.status} — ${o.total} ج.م`));
      if (o.at) head.appendChild(el('span', 'o-date', new Date(o.at).toLocaleString('ar-EG')));
      li.appendChild(head);
      if (o.has_rx) li.appendChild(el('span', 'rx-tag', o.rx_verified ? 'الروشتة اتأكدت' : 'محتاج روشتة'));
      const items = Array.isArray(o.items) ? o.items : [];
      if (items.length) {
        li.appendChild(el('div', 'o-items', items.map((it) => `${it.n} × ${it.qty}`).join(' • ')));
        const again = el('button', 'o-again', 'اطلب تاني');
        again.onclick = () => {
          if (window.__v2cart && window.__v2cart.addMany) window.__v2cart.addMany(items);
          showView('shop');
        };
        li.appendChild(again);
      }
      list.appendChild(li);
    });
  }
  function renderOrders() {
    paintOrders(store.get('eldeeb_v2_orders', []));
    if (window.V2DB && window.V2DB.real) {
      window.V2DB.myOrders().then((rows) => {
        if (!rows) return;
        paintOrders(rows.map((r) => ({
          code: r.code, status: STATUS_AR[r.status] || r.status, total: r.total, at: r.created_at,
          items: r.items, has_rx: r.has_rx, rx_verified: r.rx_verified
        })));
      });
    }
  }
  function renderAdmin() {
    const list = $('#adList'); list.innerHTML = '';
    ads().forEach((a) => {
      const li = el('li');
      if (a.img) { const img = el('img'); img.src = a.img; li.appendChild(img); }
      li.appendChild(el('span', null, a.title || 'بدون عنوان'));
      const del = el('button', null, 'حذف');
      del.onclick = () => {
        const next = ads().filter((x) => x.id !== a.id);
        store.set(LS_ADS, next); renderAds(); renderAdmin();
      };
      li.appendChild(del); list.appendChild(li);
    });
  }

  /* ---------- الدخول ---------- */
  async function initReal() {
    const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    sb = mod.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
    const { data } = await sb.auth.getSession();
    if (data.session) await loadProfile(data.session.user);
    sb.auth.onAuthStateChange(async (_e, s) => {
      if (!s) return;
      // تحديث الجلسة لنفس المستخدم مش لازم يعيد التوجيه — وإلا شاشة تأكيد الطلب بتضيع
      if (user && user.id === s.user.id) return;
      await loadProfile(s.user);
    });
  }
  async function loadProfile(authUser) {
    const { data } = await sb.from('profiles').select('*').eq('id', authUser.id).maybeSingle();
    user = {
      id: authUser.id, email: authUser.email,
      name: data?.full_name || '', phone: data?.phone || '',
      address: data?.address || '', landmark: data?.landmark || '',
      profileComplete: !!(data?.phone && data?.address && data?.landmark)
    };
    afterAuth();
  }
  function afterAuth() {
    window.__v2user = user;
    window.__v2show = showView;
    $('#accountChip').hidden = false;
    $('#accountChip').textContent = user.name || user.email || 'حسابي';
    $('#adminTab').hidden = !isAdmin(user);
    $('#authNote').hidden = true;
    route();
  }

  function wire() {
    $('#accountChip').onclick = () => showView('account');
    const btnPriv = $('#btnPrivacy');
    if (btnPriv) btnPriv.onclick = () => { location.href = 'privacy.html'; };
    const btnDel = $('#btnDelete');
    if (btnDel) btnDel.onclick = () => {
      const u = user || {};
      const msg = 'طلب حذف بياناتي من تطبيق صيدلية آل حسن\nالاسم: ' + (u.name || '') + '\nالموبايل: ' + (u.phone || '');
      const url = 'https://wa.me/' + (window.__waNumber || '201000321253') + '?text=' + encodeURIComponent(msg);
      const w = window.open(url, '_blank');
      if (!w) location.href = url;
    };
    document.querySelectorAll('.tab').forEach((t) => { t.onclick = () => showView(t.dataset.view); });
    document.querySelectorAll('[data-view]').forEach((b) => {
      if (b.classList.contains('qbtn')) b.onclick = () => showView(b.dataset.view);
    });

    $('#btnGoogle').onclick = async () => {
      if (REAL) {
        await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href.split('#')[0] } });
      } else {
        demoSignIn('google', 'ahmed.demo@gmail.com');
      }
    };
    $('#btnApple').onclick = async () => {
      if (!CFG.appleSignInEnabled) { alert('تسجيل Apple محتاج حساب Apple Developer مدفوع (٩٩ دولار/سنة) — مش مفعّل في النسخة التجريبية.'); return; }
      if (REAL) await sb.auth.signInWithOAuth({ provider: 'apple', options: { redirectTo: location.href.split('#')[0] } });
      else demoSignIn('apple', 'ahmed.demo@icloud.com');
    };
    $('#btnDemo').onclick = () => demoSignIn('demo', 'demo@eldeeb.local');

    $('#regForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const name = (f.get('name') || '').trim();
      const phone = (f.get('phone') || '').replace(/\s|-/g, '');
      const address = (f.get('address') || '').trim();
      const landmark = (f.get('landmark') || '').trim();
      const err = $('#regErr');
      if (name.length < 3) return showErr(err, 'اكتب الاسم بالكامل.');
      if (!/^01[0125][0-9]{8}$/.test(phone)) return showErr(err, 'رقم الموبايل لازم يكون ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.');
      if (address.length < 10) return showErr(err, 'اكتب العنوان بالتفصيل (الشارع، رقم العمارة، الدور، الشقة).');
      if (landmark.length < 3) return showErr(err, 'اكتب علامة مميزة واضحة للدليفري.');
      showErr(err, '');
      Object.assign(user, { name, phone, address, landmark, profileComplete: true });
      if (REAL) {
        await sb.from('profiles').upsert({
          id: user.id, full_name: name, phone, address, landmark, updated_at: new Date().toISOString()
        });
      } else {
        store.set(LS_USER, user);
      }
      afterAuth();
    };

    $('#btnEdit').onclick = () => {
      $('#regForm').name.value = user.name || '';
      $('#regForm').phone.value = user.phone || '';
      $('#regForm').address.value = user.address || '';
      $('#regForm').landmark.value = user.landmark || '';
      showView('register');
    };
    $('#btnOut').onclick = async () => {
      if (REAL && sb) await sb.auth.signOut();
      else localStorage.removeItem(LS_USER);
      user = null;
      $('#accountChip').hidden = true;
      $('#tabs').hidden = true;
      showView('auth');
    };

    $('#adForm').onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const title = (f.get('title') || '').trim();
      const file = f.get('file');
      const err = $('#adErr');
      if (!title) return showErr(err, 'اكتب عنوان للبانر.');
      if (!file || !file.size) return showErr(err, 'اختار صورة.');
      if (file.size > 2.5 * 1024 * 1024) return showErr(err, 'الصورة كبيرة — خليها أقل من ٢.٥ ميجا.');
      const reader = new FileReader();
      reader.onload = () => {
        const next = ads().concat([{ id: 'a' + Date.now(), title, img: reader.result }]);
        store.set(LS_ADS, next);
        e.target.reset();
        showErr(err, '');
        renderAds(); renderAdmin();
      };
      reader.readAsDataURL(file);
    };
  }

  function demoSignIn(provider, email) {
    const saved = store.get(LS_USER, null);
    user = saved && saved.email === email ? saved : { id: 'demo-' + provider, email, provider, profileComplete: false };
    afterAuth();
  }

  /* ---------- بداية ---------- */
  async function boot() {
    wire();
    renderAds();
    const q = new URLSearchParams(location.search);
    const devView = q.get('view');   // للعرض التجريبي فقط: ?view=register|home|orders|admin
    if (REAL && devView) {
      if (q.get('cart')) {
        const seed = (window.PRODUCTS || []).filter((p) => p && p.n && p.img).slice(0, 3).map((p) => ({ n: p.n, p: Number(p.p) || 0, qty: 1 }));
        if (seed.length) store.set('eldeeb_v2_cart', seed);
      }
      const pinq = q.get('pin');
      if (pinq && pinq.includes(',')) {
        const pp = pinq.split(',');
        window.__v2seedPin = { lat: parseFloat(pp[0]), lng: parseFloat(pp[1]) };
      }
    }
    if (devView && !REAL) {
      demoSignIn('demo', 'demo@eldeeb.local');
      if (['home','orders','admin','shop','order'].includes(devView)) {
        Object.assign(user, { name: 'أحمد محمود', phone: '01012345678', address: '٦ أكتوبر، الحصري، شارع النخيل، عمارة ١٢، الدور ٣، شقة ٧', landmark: 'جنب مسجد النور، أمام سوبر ماركت الأمانة', profileComplete: true });
        store.set(LS_USER, user);
        afterAuth();
      }
      if (devView === 'admin') { store.set(LS_ADS, DEMO_ADS); renderAds(); }
      if (devView === 'order') {
        if (q.get('cart')) {
          const seed = (window.PRODUCTS || []).filter((p) => p && p.n && p.img).slice(0, 3).map((p) => ({ n: p.n, p: Number(p.p) || 0, qty: 1 }));
          if (seed.length) store.set('eldeeb_v2_cart', seed);
        }
        const pin = q.get('pin');
        if (pin && pin.includes(',')) {
          const parts = pin.split(',');
          window.__v2seedPin = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
        }
      }
      showView(devView);
      if (q.get('send')) setTimeout(() => { if (window.__v2preview) window.__v2preview(); }, 1200);
      return;
    }
    if (!REAL) {
      const saved = store.get(LS_USER, null);
      if (saved) { user = saved; afterAuth(); return; }
      $('#authNote').hidden = false;
      showView('auth');
      return;
    }
    $('#demoBar').textContent = 'نسخة تجريبية — طلبك بيتسجل ويوصل للصيدلية، والكتالوج والأسعار لسه تحت المراجعة';
    try {
      await initReal();
      const { data: s3 } = await sb.auth.getSession();
      if (!s3 || !s3.session) await sb.auth.signInAnonymously();
      else if (!user) await loadProfile(s3.session.user);
    } catch (e) { console.error(e); $('#authNote').hidden = false; showView('auth'); }
    if (devView) {
      showView(devView);
      if (q.get('send')) setTimeout(() => { if (window.__v2preview) window.__v2preview(); }, 1500);
    }
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
