/* صيدلية آل حسن — v2: المتجر والسلة وتحديد الموقع على الخريطة وإرسال الطلب على واتساب */
(function () {
  const WA_NUMBER = '201000321253'; // رقم مؤقت لحد ما فرع المحور يدّينا الرقم الرسمي
  window.__waNumber = WA_NUMBER;
  const $ = (s) => document.querySelector(s);
  const IN_APP = /ElDeebApp/.test(navigator.userAgent); // جوه تطبيق الأندرويد
  const LS_CART = 'eldeeb_v2_cart';
  const LS_ORDERS = 'eldeeb_v2_orders';
  const fmt = (n) => new Intl.NumberFormat('ar-EG').format(Math.round(n));
  const products = (window.PRODUCTS || []).filter((p) => p && p.n);
  let cart = [];
  let map = null, marker = null, pin = null;

  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  /* ---------- السلة ---------- */
  function renderCart() {
    const list = $('#cartList'), rev = $('#reviewList');
    if (list) list.innerHTML = '';
    if (rev) rev.innerHTML = '';
    let total = 0;
    cart.forEach((it) => {
      total += it.p * it.qty;
      if (list) {
        const li = document.createElement('li');
        li.appendChild(Object.assign(document.createElement('span'), { textContent: it.n }));
        const q = document.createElement('div'); q.className = 'q';
        const minus = Object.assign(document.createElement('button'), { textContent: '−' });
        const plus = Object.assign(document.createElement('button'), { textContent: '+' });
        minus.onclick = () => { it.qty--; if (it.qty <= 0) cart = cart.filter((x) => x !== it); persist(); };
        plus.onclick = () => { it.qty++; persist(); };
        q.append(minus, Object.assign(document.createElement('span'), { textContent: it.qty }), plus);
        li.appendChild(q);
        list.appendChild(li);
      }
      if (rev) {
        const li = document.createElement('li');
        li.textContent = `${it.n} × ${it.qty} = ${fmt(it.p * it.qty)} ج.م`;
        rev.appendChild(li);
      }
    });
    if ($('#cartCount')) $('#cartCount').textContent = cart.reduce((s, i) => s + i.qty, 0);
    if ($('#cartTotal')) $('#cartTotal').textContent = 'الإجمالي: ' + fmt(total) + ' ج.م';
    if ($('#reviewTotal')) $('#reviewTotal').textContent = 'الإجمالي: ' + fmt(total) + ' ج.م';
    validate();
    return total;
  }
  function persist() { save(LS_CART, cart); renderCart(); }

  function addItem(p) {
    const found = cart.find((x) => x.n === p.n);
    if (found) found.qty++; else cart.push({ n: p.n, p: Number(p.p) || 0, qty: 1 });
    persist();
  }

  /* ---------- البحث ---------- */
  function renderList(q) {
    const box = $('#shopList');
    if (!box) return;
    box.innerHTML = '';
    const term = (q || '').trim();
    const res = (term ? products.filter((p) => p.n.includes(term) || (p.c && String(p.c).includes(term))) : products).slice(0, 24);
    if (!res.length) { box.appendChild(Object.assign(document.createElement('li'), { textContent: 'مفيش نتايج — جرّب اسم تاني.' })); return; }
    res.forEach((p) => {
      const li = document.createElement('li');
      if (p.img) { const im = document.createElement('img'); im.src = '../' + p.img; im.alt = ''; li.appendChild(im); }
      const nm = Object.assign(document.createElement('div'), { className: 'nm', textContent: p.n });
      const pr = Object.assign(document.createElement('div'), { className: 'pr', textContent: fmt(p.p) + ' ج.م' });
      const btn = Object.assign(document.createElement('button'), { textContent: 'أضف' });
      btn.onclick = () => addItem(p);
      li.append(nm, pr, btn);
      box.appendChild(li);
    });
  }

  /* ---------- الخريطة ---------- */
  function initMap() {
    if (map || typeof L === 'undefined') return;
    map = L.map('map', { zoomControl: true }).setView([29.9697, 30.9444], 13); // ٦ أكتوبر
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© OpenStreetMap'
    }).addTo(map);
    map.on('click', (e) => setPin(e.latlng.lat, e.latlng.lng));
  }
  function setPin(lat, lng) {
    pin = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) };
    if (marker) marker.setLatLng([pin.lat, pin.lng]);
    else marker = L.marker([pin.lat, pin.lng], { draggable: true }).addTo(map).on('dragend', (e) => {
      const p = e.target.getLatLng(); setPin(p.lat, p.lng);
    });
    $('#pinNote').textContent = 'المكان المحدد: ' + pin.lat + ' , ' + pin.lng;
    validate();
  }

  /* ---------- التحقق ---------- */
  function validate() {
    const phone = ($('#ordPhone')?.value || '').replace(/\s|-/g, '');
    const addr = ($('#ordAddress')?.value || '').trim();
    const land = ($('#ordLandmark')?.value || '').trim();
    const ok = /^01[0125][0-9]{8}$/.test(phone) && addr.length >= 10 && land.length >= 3 && !!pin && cart.length > 0;
    const btn = $('#btnSend');
    if (btn) btn.disabled = !ok;
    return ok;
  }

  /* ---------- رسالة واتساب ---------- */
  function buildMessage(total, code) {
    const phone = ($('#ordPhone').value || '').replace(/\s|-/g, '');
    const addr = $('#ordAddress').value.trim();
    const land = $('#ordLandmark').value.trim();
    const slot = $('#ordSlot').value;
    const pay = $('#ordPay').value;
    const rx = $('#ordRx').checked;
    const lines = [
      code ? 'طلب رقم ' + code : null,
      'طلب جديد من تطبيق صيدلية آل حسن',
      '————————————',
      'الاسم: ' + (window.__v2user?.name || '—'),
      'الموبايل: ' + phone,
      'العنوان: ' + addr,
      'علامة مميزة: ' + land,
      'الموقع على الخريطة: https://maps.google.com/?q=' + pin.lat + ',' + pin.lng,
      'وقت التوصيل: ' + slot,
      'الدفع: ' + pay,
      rx ? 'عندي روشتة/صورة منتج — هبعتها هنا في المحادثة' : null,
      '————————————',
      'الأصناف:'
    ].filter(Boolean);
    cart.forEach((it, i) => lines.push(`${i + 1}) ${it.n} × ${it.qty} = ${fmt(it.p * it.qty)} ج.م`));
    lines.push('————————————', 'الإجمالي: ' + fmt(total) + ' ج.م');
    return lines.join('\n');
  }

  let sending = false;

  function waLink(msg) {
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg);
  }

  // بنفتح تاب الواتساب في نفس لحظة الضغط (قبل الانتظار) عشان المتصفح ميعتبرهوش popup
  function openWaTab() {
    try {
      const w = window.open('about:blank', '_blank');
      if (w) {
        try { w.document.write('<!doctype html><title>واتساب</title><p style="font-family:sans-serif;padding:24px">بنسجّل طلبك…</p>'); } catch (e) {}
      }
      return w;
    } catch (e) { return null; }
  }

  function showWa(msg, autoOpened) {
    const box = $('#waBox');
    if (box) { $('#waPreview').textContent = msg; box.hidden = false; }
    const b = $('#btnWa');
    if (b) {
      b.hidden = !!autoOpened;                 // الزرار بيظهر بس لو الفتح التلقائي اتمنع
      b.onclick = () => window.open(waLink(msg), '_blank');
    }
  }

  /* الضغط على «أرسل الطلب» هو الطلب نفسه:
     بنستنى تأكيد الحفظ من السيرفر، وبعدها بنورّي رقم الطلب.
     واتساب بقى اختياري وبعد كده — مش هو اللي بيعمل الطلب. */
  async function send() {
    if (sending) return;
    if (!validate()) return;
    const total = cart.reduce((s, i) => s + i.p * i.qty, 0);
    const msg = buildMessage(total);
    const btn = $('#btnSend'), res = $('#ordResult'), errBox = $('#ordErr');
    const title = $('#ordResultTitle'), note = $('#ordResultNote');

    sending = true;
    if (btn) { btn.disabled = true; btn.textContent = 'بنسجّل طلبك…'; }
    if (res) res.hidden = true;
    if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
    let waTab = openWaTab();   // بيتملي بعد الحفظ، وبيتقفل لو الحفظ فشل

    let row = null;
    if (window.V2DB && window.V2DB.real) {
      row = await window.V2DB.saveOrder({
        total: total,
        items: cart.map(function (i) { return { n: i.n, p: i.p, qty: i.qty }; }),
        customer_name: (window.__v2user && window.__v2user.name) || null,
        customer_phone: ($('#ordPhone').value || '').replace(/\s|-/g, ''),
        address: $('#ordAddress').value.trim(),
        landmark: $('#ordLandmark').value.trim(),
        lat: pin.lat, lng: pin.lng,
        delivery_time: $('#ordSlot').value,
        note: $('#ordRx').checked ? 'معاه روشتة/صورة منتج' : null
      });
    } else {
      row = { code: 'ORD-' + Date.now().toString().slice(-6), status: 'new' };
    }

    sending = false;
    if (btn) { btn.disabled = false; btn.textContent = 'أرسل الطلب للصيدلية'; }

    if (!row) {
      // الحفظ فشل: مفيش طلب اتسجل، وبنقولها صريحة
      if (errBox) {
        errBox.hidden = false;
        errBox.textContent = 'مش قادرين نسجّل طلبك دلوقتي — الطلب ما اتسجلش. جرّب تاني بعد شوية، أو ابعته على واتساب.';
      }
      if (waTab) { try { waTab.close(); } catch (e) {} waTab = null; }
      if (res) {
        res.hidden = false;
        if (title) title.textContent = 'الطلب ما اتسجلش';
        if (note) note.textContent = 'لو بعتّه على واتساب، الصيدلية هتشوفه في المحادثة بس، ومش هيظهر في شاشة الطلبات.';
        showWa(msg, false);
      }
      return;
    }

    const orders = load(LS_ORDERS, []);
    orders.unshift({ code: row.code, status: 'جديد', total: total, at: new Date().toISOString() });
    save(LS_ORDERS, orders.slice(0, 20));

    // اتسجل: نبعت الرسالة على واتساب أوتوماتيك ومعاها رقم الطلب
    const msgWithCode = buildMessage(total, row.code);
    let opened = false;
    if (waTab) {
      try { waTab.location.href = waLink(msgWithCode); opened = true; }
      catch (e) { try { waTab.close(); } catch (e2) {} opened = false; }
    }
    if (!opened && IN_APP) {
      // جوه التطبيق مفيش تابات: بنفتح واتساب على طول
      opened = true;
      try { location.href = waLink(msgWithCode); } catch (e) { opened = false; }
    }

    if (res) {
      res.hidden = false;
      if (title) title.textContent = 'تم تسجيل طلبك — رقم الطلب ' + row.code;
      if (note) {
        note.textContent = (window.V2DB && window.V2DB.real)
          ? (opened
              ? 'الصيدلية شايفاه دلوقتي وحالته «جديد»، وبعتنا لك رسالة واتساب فيها الطلب. تقدر تتابع الحالة من «طلباتي».'
              : 'الصيدلية شايفاه دلوقتي وحالته «جديد». اضغط الزرار تحت تبعت الطلب على واتساب. تقدر تتابع الحالة من «طلباتي».')
          : 'ده وضع تجريبي على الجهاز — الطلب محفوظ محليًا بس.';
      }
      showWa(msgWithCode, opened);
    }
  }

  /* ---------- ربط ---------- */
  function wire() {
    const shop = $('#shopQ'); if (shop) shop.oninput = () => renderList(shop.value);
    const bs = $('#btnShop'); if (bs) bs.onclick = () => { renderList(''); window.__v2show('shop'); };
    const co = $('#btnCheckout'); if (co) co.onclick = () => {
      const u = window.__v2user || {};
      if ($('#ordPhone')) $('#ordPhone').value = u.phone || '';
      if ($('#ordAddress')) $('#ordAddress').value = u.address || '';
      if ($('#ordLandmark')) $('#ordLandmark').value = u.landmark || '';
      window.__v2show('order');
      setTimeout(() => { initMap(); if (map) map.invalidateSize(); }, 120);
    };
    ['ordPhone', 'ordAddress', 'ordLandmark'].forEach((id) => { const e = $('#' + id); if (e) e.oninput = validate; });
    const geo = $('#btnGeo'); if (geo) geo.onclick = () => {
      if (!navigator.geolocation) { $('#geoNote').textContent = 'المتصفح مش بيدعم تحديد الموقع.'; return; }
      $('#geoNote').textContent = 'بندوّر على موقعك…';
      navigator.geolocation.getCurrentPosition((pos) => {
        setPin(pos.coords.latitude, pos.coords.longitude);
        if (map) map.setView([pin.lat, pin.lng], 16);
        $('#geoNote').textContent = '';
      }, () => { $('#geoNote').textContent = 'مقدرناش نجيب موقعك — حدد الدبوس بإيدك.'; }, { enableHighAccuracy: true, timeout: 8000 });
    };
    const sendBtn = $('#btnSend'); if (sendBtn) sendBtn.onclick = send;
  }

  window.__v2orderInit = () => {
    initMap();
    setTimeout(() => {
      if (map) map.invalidateSize();
      if (window.__v2seedPin && !pin) { setPin(window.__v2seedPin.lat, window.__v2seedPin.lng); map.setView([window.__v2seedPin.lat, window.__v2seedPin.lng], 16); }
    }, 150);
  };

  document.addEventListener('DOMContentLoaded', () => {
    cart = load(LS_CART, []);
    wire();
    renderCart();
    if ($('#shopList')) renderList('');
  });
  window.__v2cart = { add: addItem, render: renderCart };
  window.__v2preview = () => {
    if (!validate()) return 'invalid';
    const total = cart.reduce((s, i) => s + i.p * i.qty, 0);
    $('#waPreview').textContent = buildMessage(total);
    $('#waBox').hidden = false;
    return 'ok';
  };
})();
