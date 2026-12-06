const WA_NUMBER = '201000321253'; // رقم واتساب الصيدلية للطلب
const state = { all: [], cat: 'الكل', q: '', sort: 'def', cart: {} };

const $ = (s) => document.querySelector(s);
const money = (n) => `<span class="num">${(Math.round(n * 100) / 100).toLocaleString('en-US')}</span><span class="cur">ج.م</span>`;
const plain = (n) => (Math.round(n * 100) / 100).toLocaleString('en-US') + ' ج.م';

function phIcon() {
  return `<svg viewBox="0 0 64 64" class="ph-icon" aria-hidden="true">
    <rect x="26" y="6" width="12" height="8" rx="2"/>
    <path d="M22 16h20l3 8v28a6 6 0 0 1-6 6H25a6 6 0 0 1-6-6V24z" opacity=".55"/>
    <rect x="25" y="30" width="14" height="10" rx="2" opacity=".9"/>
    <path d="M29 33h6M32 30v6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
}

function loadCart() {
  try { state.cart = JSON.parse(localStorage.getItem('eldeeb_cart') || '{}'); } catch (e) { state.cart = {}; }
}
function saveCart() { localStorage.setItem('eldeeb_cart', JSON.stringify(state.cart)); }

function renderChips() {
  const cats = ['الكل', ...Array.from(new Set(state.all.map(p => p.cat)))];
  $('#chips').innerHTML = cats.map(c =>
    `<button class="chip${c === state.cat ? ' active' : ''}" data-cat="${c}">${c}</button>`).join('');
  $('#chips').querySelectorAll('.chip').forEach(b => b.onclick = () => {
    state.cat = b.dataset.cat; renderChips(); renderGrid();
  });
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  let list = state.all.filter(p =>
    (state.cat === 'الكل' || p.cat === state.cat) &&
    (!q || p.n.toLowerCase().includes(q) || (p.c || '').includes(q)));
  if (state.sort === 'asc') list = list.slice().sort((a, b) => (a.p || 1e9) - (b.p || 1e9));
  if (state.sort === 'desc') list = list.slice().sort((a, b) => (b.p || 0) - (a.p || 0));
  return list;
}

const PAGE = 48;
let shown = 0;

function cardHTML(p) {
  return `
    <article class="card">
      <div class="thumb">${p.img
        ? `<img src="${p.img}" alt="${p.n}" loading="lazy">`
        : `<span class="ph">${phIcon()}</span>`}</div>
      <div class="card-body">
        <h3 class="name">${p.n}</h3>
        ${p.c ? `<span class="code">كود ${p.c}</span>` : ''}
        <div class="card-foot">
          <span class="price">${p.p ? money(p.p) : '<small>اسأل عن السعر</small>'}</span>
          <button class="add" data-i="${state.all.indexOf(p)}" aria-label="أضف للسلة">+</button>
        </div>
      </div>
    </article>`;
}

function bindAdd(scope) {
  scope.querySelectorAll('.add').forEach(b => b.onclick = () => addToCart(+b.dataset.i));
}

function renderMore() {
  const list = state.list;
  const next = list.slice(shown, shown + PAGE);
  if (!next.length) return;
  const html = next.map(cardHTML).join('');
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  bindAdd(tmp);
  const frag = document.createDocumentFragment();
  while (tmp.firstChild) frag.appendChild(tmp.firstChild);
  $('#grid').appendChild(frag);
  shown += next.length;
  $('#more').hidden = shown >= list.length;
}

function renderGrid() {
  state.list = filtered();
  shown = 0;
  $('#grid').innerHTML = '';
  $('#count').textContent = state.list.length + ' صنف';
  $('#empty').hidden = state.list.length > 0;
  renderMore();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function cartLines() {
  return Object.entries(state.cart).map(([i, q]) => ({ p: state.all[i], q })).filter(x => x.p);
}
function cartTotal() { return cartLines().reduce((s, x) => s + (x.p.p || 0) * x.q, 0); }
function cartQty() { return cartLines().reduce((s, x) => s + x.q, 0); }

function renderCartBar() {
  const n = cartQty();
  $('#cartbar').hidden = n === 0;
  $('#cartCount').textContent = n;
  $('#cartTotal').innerHTML = money(cartTotal());
}

function renderSheet() {
  const lines = cartLines();
  $('#cartItems').innerHTML = lines.length ? lines.map(({ p, q }) => `
    <div class="ci">
      <span class="ci-name">${p.n}</span>
      <div class="qty">
        <button data-inc="${state.all.indexOf(p)}">+</button>
        <span>${q}</span>
        <button data-dec="${state.all.indexOf(p)}">−</button>
      </div>
      <span class="ci-price">${p.p ? money(p.p * q) : '—'}</span>
    </div>`).join('') : '<p class="fine">السلة فاضية.</p>';
  $('#sheetTotal').innerHTML = money(cartTotal());
  $('#cartItems').querySelectorAll('[data-inc]').forEach(b => b.onclick = () => addToCart(+b.dataset.inc, 1));
  $('#cartItems').querySelectorAll('[data-dec]').forEach(b => b.onclick = () => addToCart(+b.dataset.dec, -1));
}

function addToCart(i, d = 1) {
  const k = String(i);
  state.cart[k] = (state.cart[k] || 0) + d;
  if (state.cart[k] <= 0) delete state.cart[k];
  saveCart(); renderCartBar();
  if (!$('#sheet').hidden) renderSheet();
}

function waLink() {
  const lines = cartLines().map(({ p, q }) => `• ${p.n}${p.c ? ' (كود ' + p.c + ')' : ''} × ${q} = ${p.p ? plain(p.p * q) : 'حسب السعر'}`);
  const txt = ['طلب من صيدلية الديب — محور جمال عبد الناصر', '', ...lines, '', `الإجمالي: ${plain(cartTotal())}`, 'العنوان: ']
    .join('\n');
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(txt)}`;
}

function init() {
  loadCart();
  const load = window.PRODUCTS ? Promise.resolve(window.PRODUCTS) : fetch('data/products.json').then(r => r.json());
  load.then(data => {
    state.all = data;
    renderChips(); renderGrid(); renderCartBar();
    if (location.search.includes('demo=cart')) {
      addToCart(0, 1); addToCart(1, 2);
      renderSheet(); $('#sheet').hidden = false;
    }
  }).catch(() => { $('#count').textContent = 'تعذّر تحميل الأصناف'; });

  const io = new IntersectionObserver((es) => {
    if (es.some(e => e.isIntersecting)) renderMore();
  }, { rootMargin: '600px' });
  io.observe($('#more'));

  let t;
  $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; renderGrid(); }, 120); });
  $('#sort').addEventListener('change', e => { state.sort = e.target.value; renderGrid(); });
  $('#cartOpen').onclick = () => { renderSheet(); $('#sheet').hidden = false; };
  $('#closeSheet').onclick = () => { $('#sheet').hidden = true; };
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') $('#sheet').hidden = true; });
  $('#sendWa').onclick = () => { window.open(waLink(), '_blank'); };
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
init();
