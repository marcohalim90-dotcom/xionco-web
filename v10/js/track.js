/* ==========================================================================
   Maison XIONCO v5 — Sumber kunjungan & event (Ledger Confirmed 1, 17 Nov 2026)
   • Sumber iklan (utm_*, fbclid, gclid, ttclid) diingat 60 hari: sentuhan PERTAMA + TERAKHIR (localStorage xv5_attr).
     Jeda chat → order di akun ini 3–6 minggu, jadi sumber per tab saja (dulu) hilang sebelum order.
   • Setiap pengunjung punya kode ref W-XXXXXX. Kode ikut di SEMUA pesan WhatsApp (XT.waRef) → admin HIG
     mencarinya di Developer Settings › Link & penawaran › Cek kode ref, lalu mengisi referral & id_iklan.
   • Event → server (/api/t → D1, + Conversions API bila kunci diisi), Meta Pixel (bila XV.TRACK.pixelId diisi)
     dan window.dataLayer. event_id sama di Pixel & server → Meta tidak menghitung dua kali.
   Kunci masih dummy (kosong): Pixel tidak dimuat; event tetap tercatat di server sendiri.
   API: window.XT — src() · ref() · track(ev, data) · order(order) · waRef(text)
   ========================================================================== */
(function () {
  'use strict';
  var CFG = (window.XV && XV.TRACK) || {}, DAYS = CFG.days || 60, KEY = 'xv5_attr', API = window.XV_API || '/api/';
  var PARAMS = /^(utm_[a-z]+|fbclid|gclid|ttclid)$/;
  var rnd = function (n) { var a = '', c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; for (var i = 0; i < n; i++) a += c[Math.floor(Math.random() * c.length)]; return a; };
  var get = function () { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  var put = function (o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  var fresh = function (t) { return t && t.at && Date.now() - t.at < DAYS * 864e5 ? t : null; };

  var A = get() || {};
  if (!/^V[A-Z0-9]{8,24}$/.test(A.vid || '')) A.vid = 'V' + rnd(12);
  if (!/^W-[A-Z0-9]{6}$/.test(A.ref || '')) A.ref = 'W-' + rnd(6);
  A.first = fresh(A.first); A.last = fresh(A.last);
  // sumber kunjungan ini: parameter iklan di depan # (link iklan: /?utm_…#/p/<id>), atau situs lain yang merujuk
  var t = {}, n = 0;
  // di depan # (biasa) ATAU di belakang #/…? — letak tambahan "URL parameters" Meta pada alamat ber-# belum terverifikasi, jadi keduanya dibaca
  [location.search, (location.hash.split('?')[1] || '')].forEach(function (q) {
    try { new URLSearchParams(q).forEach(function (v, k) { if (PARAMS.test(k) && !t[k] && !/^\{\{.*\}\}$/.test(v)) { t[k] = v.slice(0, 160); n++; } }); } catch (e) {}
  });
  var refHost = ''; try { refHost = document.referrer ? new URL(document.referrer).host : ''; } catch (e) {}
  if (!n && refHost && refHost !== location.host) { t.referrer = refHost; n++; }
  if (n) {
    t.at = Date.now(); t.land = location.hash || '#/';
    if (!t.referrer && refHost && refHost !== location.host) t.referrer = refHost;
    A.last = t; if (!A.first) A.first = t;
    if (t.fbclid) A.fbc = 'fb.1.' + t.at + '.' + t.fbclid;   // format resmi _fbc
  }
  put(A);

  var cookie = function (k) { var m = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; };
  // Meta Pixel — hanya bila ID diisi (sekarang dummy)
  if (CFG.pixelId) {
    (function (f, b, e, v) { if (f.fbq) return; var q = f.fbq = function () { q.callMethod ? q.callMethod.apply(q, arguments) : q.queue.push(arguments); }; if (!f._fbq) f._fbq = q; q.push = q; q.loaded = true; q.version = '2.0'; q.queue = []; var s = b.createElement(e); s.async = true; s.src = v; var x = b.getElementsByTagName(e)[0]; x.parentNode.insertBefore(s, x); })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', CFG.pixelId);
  }
  window.dataLayer = window.dataLayer || [];
  var STD = { PageView: 1, ViewContent: 1, AddToWishlist: 1, AddToCart: 1, InitiateCheckout: 1, Lead: 1, Contact: 1, CompleteRegistration: 1, Purchase: 1 };
  function post(path, body) {
    try { return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true, cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return { ok: false }; }); }
    catch (e) { return Promise.resolve({ ok: false }); }
  }
  // satu event: d = { ids: [...], value, name, n } (bebas, kecil)
  // acara yang diterima server pencatat (/api/t, daftar EVENTS di tools/funnel.js): yang lain (mis. CheckoutStep, no. 224) hanya ke dataLayer & Pixel sampai tim IT menambahkannya
  var SRV = ['PageView', 'ViewContent', 'AddToWishlist', 'AddToCart', 'InitiateCheckout', 'Contact', 'CompleteRegistration', 'Purchase', 'Compare'];
  function track(ev, d) {
    var eid = ev.slice(0, 3).toLowerCase() + '-' + Date.now().toString(36) + rnd(4);
    var custom = d && (d.value || d.ids) ? { currency: 'IDR', value: d.value || undefined, content_ids: d.ids, content_type: 'product' } : {};
    try { window.dataLayer.push(Object.assign({ event: 'xc_' + ev, xc_ref: A.ref, event_id: eid }, d || {})); } catch (e) {}
    if (window.fbq && ev !== 'Lead') { try { STD[ev] ? fbq('track', ev, custom, { eventID: eid }) : fbq('trackCustom', ev, custom, { eventID: eid }); } catch (e) {} }
    if (SRV.indexOf(ev) >= 0) post('t', { vid: A.vid, ref: A.ref, ev: ev, eid: eid, url: location.href.slice(0, 300), first: A.first, last: A.last, d: d || null, fbp: cookie('_fbp'), fbc: A.fbc || cookie('_fbc') });
    return eid;
  }
  // pesanan situs → server (D1) + Lead (Pixel di sini, Conversions API di server, event_id sama)
  function order(o) {
    var eid = 'lea-' + Date.now().toString(36) + rnd(4);
    if (window.fbq) { try { fbq('track', 'Lead', { currency: 'IDR', value: o.total, content_ids: (o.items || []).map(function (i) { return i.id; }), content_type: 'product' }, { eventID: eid }); } catch (e) {} }
    try { window.dataLayer.push({ event: 'xc_Lead', xc_ref: A.ref, event_id: eid, value: o.total, order_id: o.id }); } catch (e) {}
    return post('order', { order: o, vid: A.vid, ref: A.ref, eid: eid, url: location.href.slice(0, 300), fbp: cookie('_fbp'), fbc: A.fbc || cookie('_fbc') });
  }
  var REFLINE = /\n*Ref: W-[A-Z0-9]{6}\s*$/;
  window.XT = {
    src: function () { return { ref: A.ref, first: A.first || null, last: A.last || null }; },
    ref: function () { return A.ref; },
    track: track,
    order: order,
    waRef: function (text) { return String(text || '').replace(REFLINE, '') + '\n\nRef: ' + A.ref; }
  };
  // setiap tombol / tautan WhatsApp = Contact
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href*="wa.me/"]'); if (a) track('Contact', { n: (a.textContent || '').trim().slice(0, 40) }); }, true);
  track('PageView', n ? { land: A.last && A.last.land } : null);
})();
