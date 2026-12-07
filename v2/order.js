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
  const rxNames = new Set(products.filter((p) => p.rx).map((p) => p.n));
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
        li.textContent = `${it.n} × ${it.qty} = ${fmt(it.p * it.qty)} ج.م` + (rxNames.has(it.n) ? ' — يحتاج روشتة' : '');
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

  /* ---------- البحث + المفضلة ---------- */
  const S = window.V2Search;
  const uid = () => (window.__v2user && window.__v2user.id) || null;
  let favOnly = false;

  function emptyRow(txt) {
    const li = document.createElement('li');
    li.className = 'empty-row';
    li.textContent = txt;
    return li;
  }

  function productRow(p) {
    const li = document.createElement('li');
    if (p.img) { const im = document.createElement('img'); im.src = '../' + p.img; im.alt = ''; li.appendChild(im); }
    const nm = Object.assign(document.createElement('div'), { className: 'nm', textContent: p.n });
    if (p.rx) {
      const tag = Object.assign(document.createElement('span'), { className: 'rx-tag', textContent: 'يحتاج روشتة' });
      nm.appendChild(tag);
    }
    const pr = Object.assign(document.createElement('div'), { className: 'pr', textContent: fmt(p.p) + ' ج.م' });
    const fav = Object.assign(document.createElement('button'), { className: 'fav', textContent: '♡' });
    fav.setAttribute('aria-label', 'أضف للمفضلة');
    const paintFav = () => {
      const on = S.isFav(uid(), p.n);
      fav.textContent = on ? '♥' : '♡';
      fav.classList.toggle('on', on);
      fav.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    paintFav();
    fav.onclick = () => { S.toggleFav(uid(), p.n); paintFav(); paintFavCount(); if (favOnly) renderList($('#shopQ').value); };
    const btn = Object.assign(document.createElement('button'), { className: 'add', textContent: 'أضف' });
    btn.onclick = () => addItem(p);
    li.append(nm, pr, fav, btn);
    return li;
  }

  function paintFavCount() {
    const c = $('#favCount');
    if (c) c.textContent = new Intl.NumberFormat('ar-EG').format(S.favs(uid()).length);
  }

  function renderList(q) {
    const box = $('#shopList');
    if (!box) return;
    box.innerHTML = '';
    const term = (q || '').trim();
    let base = products;
    if (favOnly) base = products.filter((p) => S.isFav(uid(), p.n));
    if (favOnly && !base.length) { box.appendChild(emptyRow('مفيش أصناف في المفضلة لسه. دوس على القلب ♡ جنب أي صنف وهو هيتحفظ هنا.')); return; }
    const res = S.search(base, term, 24);
    if (!res.length) { box.appendChild(emptyRow('مفيش نتايج لـ «' + term + '». جرّب اسم تاني أو جزء من الاسم، أو اكتب الكود.')); return; }
    res.forEach((p) => box.appendChild(productRow(p)));
  }

  /* اقتراحات وأنت بتكتب + آخر عمليات البحث */
  function paintSuggestions(q) {
    const box = $('#sugBox');
    if (!box) return;
    const term = (q || '').trim();
    box.innerHTML = '';
    if (term.length < 2) { box.hidden = true; paintRecents(); return; }
    const res = S.search(products, term, 5);
    if (!res.length) { box.hidden = true; return; }
    res.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sug-item';
      const nm = document.createElement('span'); nm.className = 'sug-nm'; nm.textContent = p.n;
      const pr = document.createElement('span'); pr.className = 'sug-pr'; pr.textContent = fmt(p.p) + ' ج.م';
      b.append(nm, pr);
      b.onclick = () => {
        $('#shopQ').value = p.n;
        S.addRecent(p.n);
        box.hidden = true;
        renderList(p.n);
        paintRecents();
      };
      box.appendChild(b);
    });
    box.hidden = false;
  }

  function paintRecents() {
    const box = $('#recentBox');
    if (!box) return;
    const list = S.recents();
    box.innerHTML = '';
    if (!list.length) { box.hidden = true; return; }
    const lbl = document.createElement('span');
    lbl.className = 'recent-lbl';
    lbl.textContent = 'آخر بحث: ';
    box.appendChild(lbl);
    list.forEach((t) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'chip';
      c.textContent = t;
      c.onclick = () => { $('#shopQ').value = t; renderList(t); paintSuggestions(''); };
      box.appendChild(c);
    });
    const clr = document.createElement('button');
    clr.type = 'button';
    clr.className = 'chip ghost';
    clr.textContent = 'مسح';
    clr.onclick = () => { S.clearRecents(); paintRecents(); };
    box.appendChild(clr);
    box.hidden = false;
  }

  /* ---------- صورة الروشتة ---------- */
  function shrinkImage(file) {
    return new Promise((resolve) => {
      if (!/^image\//.test(file.type)) return resolve(null);
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 1600;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => resolve(b), 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  function paintRxPreview() {
    const input = $('#ordRxFile'), prev = $('#rxPreview'), note = $('#rxNote');
    if (!input || !prev) return;
    const file = input.files && input.files[0];
    if (!file) { prev.hidden = true; prev.removeAttribute('src'); if (note) note.textContent = ''; return; }
    if (file.size > 12 * 1024 * 1024) {
      input.value = ''; prev.hidden = true;
      if (note) note.textContent = 'الصورة كبيرة أوي (أكتر من ١٢ ميجا). صوّرها تاني بجودة أقل.';
      return;
    }
    prev.src = URL.createObjectURL(file);
    prev.hidden = false;
    if (note) note.textContent = 'الصورة هتترفع مع الطلب وتتحفظ بشكل خاص — الصيدلي بس هو اللي بيشوفها.';
  }

  async function uploadRx() {
    const input = $('#ordRxFile'), note = $('#rxNote');
    const file = input && input.files && input.files[0];
    if (!file) return null;
    if (!(window.V2DB && window.V2DB.real)) return null;
    if (note) note.textContent = 'بنرفع صورة الروشتة…';
    try {
      const blob = await shrinkImage(file);
      if (!blob) throw new Error('bad image');
      const path = await window.V2DB.uploadPrescription(blob);
      if (!path) throw new Error('upload failed');
      if (note) note.textContent = 'الروشتة اترفعت وهتظهر للصيدلي مع الطلب.';
      return path;
    } catch (e) {
      if (note) note.textContent = 'مش قادرين نرفع الصورة دلوقتي — الطلب هيتسجل من غيرها، وتقدر تبعتها على واتساب.';
      return null;
    }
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
      rxUploadedPath ? 'معايا روشتة مرفوعة في التطبيق' : 'لو معاك روشتة أو صورة منتج ابعتها هنا في المحادثة',
      '————————————',
      'الأصناف:'
    ].filter(Boolean);
    cart.forEach((it, i) => lines.push(`${i + 1}) ${it.n} × ${it.qty} = ${fmt(it.p * it.qty)} ج.م`));
    lines.push('————————————', 'الإجمالي: ' + fmt(total) + ' ج.م');
    return lines.join('\n');
  }

  let sending = false;
  let rxUploadedPath = null;   // مسار الروشتة المرفوعة في الطلب الحالي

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
    let rxPath = null;
    if (window.V2DB && window.V2DB.real) {
      rxPath = await uploadRx();
      rxUploadedPath = rxPath;
      row = await window.V2DB.saveOrder({
        total: total,
        items: cart.map(function (i) { return { n: i.n, p: i.p, qty: i.qty }; }),
        customer_name: (window.__v2user && window.__v2user.name) || null,
        customer_phone: ($('#ordPhone').value || '').replace(/\s|-/g, ''),
        address: $('#ordAddress').value.trim(),
        landmark: $('#ordLandmark').value.trim(),
        lat: pin.lat, lng: pin.lng,
        delivery_time: $('#ordSlot').value,
        prescription_path: rxPath,
        has_rx: cart.some(function (i) { return rxNames.has(i.n); }),
        note: null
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
      if (rxPath && window.V2DB.removePrescription) window.V2DB.removePrescription(rxPath);
      rxUploadedPath = null;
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
    rxUploadedPath = null;   // الطلب اللي بعده يبدأ من غير صورة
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
    const shop = $('#shopQ');
    if (shop) {
      shop.oninput = () => { renderList(shop.value); paintSuggestions(shop.value); };
      shop.onfocus = () => { if (!shop.value.trim()) paintRecents(); };
      shop.onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); S.addRecent(shop.value); $('#sugBox').hidden = true; renderList(shop.value); paintRecents(); }
      };
    }
    const ff = $('#btnFavFilter');
    if (ff) ff.onclick = () => {
      favOnly = !favOnly;
      ff.classList.toggle('on', favOnly);
      ff.setAttribute('aria-pressed', favOnly ? 'true' : 'false');
      renderList($('#shopQ').value);
    };
    const rxFile = $('#ordRxFile');
    if (rxFile) rxFile.onchange = paintRxPreview;
    const bs = $('#btnShop'); if (bs) bs.onclick = () => { favOnly = false; if ($('#btnFavFilter')) $('#btnFavFilter').classList.remove('on'); renderList(''); paintSuggestions(''); paintRecents(); paintFavCount(); window.__v2show('shop'); };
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
    if ($('#shopList')) { renderList(''); paintFavCount(); }
  });
  window.__v2cart = {
    add: addItem,
    addMany: (items) => {
      (items || []).forEach((it) => {
        const found = cart.find((x) => x.n === it.n);
        if (found) found.qty += Number(it.qty) || 1;
        else cart.push({ n: it.n, p: Number(it.p) || 0, qty: Number(it.qty) || 1 });
      });
      persist();
    },
    render: () => { renderCart(); paintFavCount(); }
  };
  window.__v2preview = () => {
    if (!validate()) return 'invalid';
    const total = cart.reduce((s, i) => s + i.p * i.qty, 0);
    $('#waPreview').textContent = buildMessage(total);
    $('#waBox').hidden = false;
    return 'ok';
  };
})();
