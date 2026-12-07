/* صيدلية آل حسن — البحث العربي الذكي + المفضلة + آخر عمليات البحث
   كله على الجهاز، من غير أي خدمة مدفوعة. */
(function () {
  const LS_RECENT = 'eldeeb_v2_recent';
  const LS_FAVS = 'eldeeb_v2_favs';           // لليوزر المسجل: + _<uid>
  const MAX_RECENT = 8;

  /* ---------- تطبيع النص العربي ----------
     بيوحّد الهمزات، والتاء المربوطة، والياء، ويشيل التشكيل والتطويل،
     ويحوّل أي علامة ترقيم لمسافة، عشان «أموكسيسيلين» تلاقي «اموكسيسيلين». */
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[أإآٱٲٳ]/g, 'ا')
      .replace(/[ىي]/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
      .toLowerCase();
  }
  function words(s) { return norm(s).split(' ').filter(Boolean); }
  function stripAl(w) { return w.length > 3 && w.startsWith('ال') ? w.slice(2) : w; }

  /* ---------- الترتيب ----------
     الكود المطابق الأول، وبعده الاسم اللي بيبدأ بالكلمة، وبعده اللي فيه الكلمة،
     وبعده اللي فيه كل كلمات البحث بأي ترتيب. */
  function score(p, q) {
    const nq = norm(q);
    if (!nq) return 0;
    const nn = norm(p.n);
    const code = norm(p.c || '');
    if (code && code === nq) return 1000;
    if (code && code.indexOf(nq) === 0) return 850;
    if (nn === nq) return 900;
    if (nn.indexOf(nq) === 0) return 700;
    if ((' ' + nn).indexOf(' ' + nq) > -1) return 650;
    if (nn.indexOf(nq) > -1) return 600;
    const pt = nn.split(' ');
    const qt = words(q).map(stripAl);
    if (qt.length && qt.every(function (t) {
      return pt.some(function (w) { return w === t || w.indexOf(t) === 0 || w.indexOf(t) > -1; });
    })) return 400 + Math.max(0, 120 - nn.length);
    // آخر محاولة: مطابقة تقريبية لو الحرف الأول مختلف (مثل س/ص في الأسماء التجارية)
    const qq = nq.replace(/\s+/g, '');
    const pp = nn.replace(/\s+/g, '');
    if (qq.length >= 4 && pp.indexOf(qq.slice(0, qq.length - 1)) > -1) return 200;
    return 0;
  }

  function search(list, q, limit) {
    const lim = limit || 24;
    if (!q || !String(q).trim()) return list.slice(0, lim);
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const s = score(list[i], q);
      if (s > 0) out.push({ p: list[i], s: s });
    }
    out.sort(function (a, b) { return b.s - a.s || a.p.n.length - b.p.n.length; });
    return out.slice(0, lim).map(function (x) { return x.p; });
  }

  /* ---------- آخر عمليات البحث ---------- */
  const load = function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  function recents() { return load(LS_RECENT, []); }
  function addRecent(q) {
    const t = String(q || '').trim();
    if (t.length < 2) return;
    const n = norm(t);
    const list = recents().filter(function (x) { return norm(x) !== n; });
    list.unshift(t);
    save(LS_RECENT, list.slice(0, MAX_RECENT));
  }
  function clearRecents() { save(LS_RECENT, []); }

  /* ---------- المفضلة (مربوطة بحساب العميل) ---------- */
  function favKey(uid) { return LS_FAVS + '_' + (uid || 'anon'); }
  function favs(uid) { return load(favKey(uid), []); }
  function isFav(uid, name) { return favs(uid).indexOf(name) > -1; }
  function toggleFav(uid, name) {
    const list = favs(uid);
    const i = list.indexOf(name);
    if (i > -1) list.splice(i, 1); else list.unshift(name);
    save(favKey(uid), list.slice(0, 200));
    return i === -1;
  }

  window.V2Search = {
    norm: norm, words: words, search: search,
    recents: recents, addRecent: addRecent, clearRecents: clearRecents,
    favs: favs, isFav: isFav, toggleFav: toggleFav, favKey: favKey
  };
})();
