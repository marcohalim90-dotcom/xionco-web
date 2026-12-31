/* ==========================================================================
   Maison XIONCO — interaksi (satu layar, tanpa pindah halaman)
   • Navigator kiri (gaya versi 1). Menyorot menu → kotak deskripsi berubah.
   • Memilih menu → panel kanan bergeser masuk; panggung tengah tetap.
   • Memilih karya di Koleksi / Galeri → objek di tengah panggung berganti.
   • Halaman produk: varian xionco.shop, Beli langsung, Tas, Custom.
   • Semua pembelian berakhir di panel Pembayaran (gateway: js/pay.js).
   • Mengetuk objek di panggung → panel kanan kembali ke halamannya.
   • Pengaturan (bahasa, tema) & Profil di kanan atas.
   Hash (#/koleksi dst.) hanya untuk tautan langsung; layar tidak berganti.
   ========================================================================== */
// mulai setelah database (shared/db.js) selesai dimuat — katalog bisa datang dari folder data/
(function (run) { if (window.XVDB && XVDB.ready) XVDB.ready.then(run, run); else run(); })(function () {
  'use strict';

  var XV = window.XV, G = window.gsap, XW = window.XW || {}, I18N = window.XI18N;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var html = document.documentElement;
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var ANIM = !!G && !REDUCED;
  var isMobile = function () { return innerWidth <= 760; };
  // v10: tiga kolom — panel kiri · panggung · kotak kanan (js/x10.js, css/x10.css). GPT 20 Des (C.9): satu susunan untuk semua
  // lebar ≥ 761 px; di 761–1099 px kotak kanan dilipat (rel Info + laci, harga + Beli di dok bawah panggung).
  var isX3 = function () { return innerWidth >= 761; };
  var isXCol = function () { return innerWidth >= 761 && innerWidth < 1100; };
  // C105: placeholder pendek di ponsel (kolom cari 129 px memotong "Cari sofa, meja, lam…")
  function phFit() { Array.prototype.forEach.call(document.querySelectorAll('[data-ph-m]'), function (el) { if (!el.dataset.ph0) el.dataset.ph0 = el.getAttribute('data-i0-placeholder') || el.getAttribute('placeholder'); el.setAttribute('placeholder', T(isMobile() ? el.dataset.phM : el.dataset.ph0)); }); }
  addEventListener('resize', phFit); addEventListener('xi18n:change', phFit); setTimeout(phFit, 0);
  var LOCAL_HOST = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost|.+\.test)$/.test(location.hostname);
  var SAVE_DATA = !!(navigator.connection && (navigator.connection.saveData || /^(slow-2g|2g|3g)$/.test(navigator.connection.effectiveType || '')));
  /* Pengaturan › Grafis: Otomatis (mulai ringan → naik ke penuh bila lancar) · Ringan (terkunci) · Tinggi (terkunci) */
  function gfxNow() { var g = store.get('xv5_gfx', 'auto'); return /^(auto|lite|hd)$/.test(g) ? g : 'auto'; }
  function gfxOpts(g) {
    var low = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    return g === 'lite' ? { quality: 0, qLock: true } : g === 'hd' ? { quality: 2, qLock: true } : { quality: 1, autoUp: low ? 1 : 2 };
  }
  var T = function (s, v) { return I18N ? I18N.T(s, v) : String(s == null ? '' : s).replace(/\{(\w+)\}/g, function (m, k) { return v && v[k] != null ? v[k] : m; }); };
  var rupiah = function (n) { return 'IDR ' + Math.round(n).toLocaleString('id-ID'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var src = function (p, w) {
    if (!p) return '';
    if (/^(https?:|data:|blob:)/.test(p)) return p;
    if (p.indexOf('assets/') === 0) return '../' + p;  // aset lokal (folder assets/ di root)
    var s = w && XV.SIZES && XV.SIZES[p];
    var ok = s ? s.filter(function (v) { return v >= w; }) : [];
    if (!ok.length) return XV.IMG + p;
    var v = Math.min.apply(null, ok);
    return XV.IMG + p.replace(/\.(png|jpe?g|webp)$/i, '-' + v + 'x' + v + '.$1');
  };
  var wa = function (t) { return 'https://wa.me/' + XV.WA + '?text=' + encodeURIComponent(window.XT ? XT.waRef(t) : t); };   // 17 Nov (Confirmed 1): setiap pesan WA membawa kode ref pengunjung (js/track.js)
  var xt = function (ev, d) { if (window.XT) try { XT.track(ev, d); } catch (e) {} };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  /* C125 (pemilik 8 Des · Ledger Confirmed 2 "Mode ringan"): PC/laptop TANPA GPU — browser menggambar dengan prosesor
     (SwiftShader, llvmpipe, Microsoft Basic Render Driver) atau menolak WebGL karena kinerja buruk — langsung mulai Ringan.
     Dicek sekali per perangkat, hanya bila pengguna belum pernah memilih Grafis sendiri; notifikasinya menyusul (gfxHello). */
  var GFX_NOGPU = false;
  function noGpu() {
    var off = function (g) { var x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    try {
      var gl = document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true });
      if (!gl) { var sw = document.createElement('canvas').getContext('webgl'); off(sw); return !!sw; }   // WebGL ada, tetapi hanya lewat perangkat lunak
      var ext = gl.getExtension('WEBGL_debug_renderer_info'), r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
      off(gl);
      return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(r);
    } catch (e) { return false; }
  }
  // Ringan = tanpa pantulan lantai; tingkat pantulan pilihan pengguna disimpan dan dikembalikan saat keluar dari Ringan
  function liteRefl(on) {
    var pre = store.get('xv5_reflPre', null);
    if (on) { if (pre == null) store.set('xv5_reflPre', reflNow()); reflSet(0); }
    else if (pre != null) { store.set('xv5_reflPre', null); reflSet(pre); }
  }
  if (store.get('xv5_gfx', null) == null && !store.get('xv5_gpuChk', 0)) {
    store.set('xv5_gpuChk', 1);
    if (noGpu()) { GFX_NOGPU = true; store.set('xv5_gfx', 'lite'); liteRefl(true); }
  }
  html.classList.toggle('gfx-lite', gfxNow() === 'lite');   // CSS: tanpa blur di belakang kotak (latar kotak lebih pekat)
  // Acrylic Mirror selalu paling bawah di semua daftar (koleksi, cari, filter, kategori, ruang)
  function mirrorsLast(l) { var a = [], m = []; l.forEach(function (p) { (/^acrylic-mirror/.test(p.id) || /acrylic mirror/i.test(p.name + ' ' + (p.shopName || '')) ? m : a).push(p); }); return a.concat(m); }
  /* C113 (pemilik): (1) nama lampu lengkap "AETHER CLOUD - Q1" (dulu nama seri & kode terpisah: AETHER CLOUD / Q1);
     baris kedua jadi jenis lampu. Pasangan dinding / plafon / lantai dikunci dulu (p.mount) karena world.js membacanya dari teks
     nama + jenis. (2) kain Mid Grey dibuat lebih gelap (×0,8) — data impor xionco.shop tidak diubah, dinormalkan saat dimuat. */
  function isLamp(p) { return p && (p.cat === 'lighting' || (p.kats || []).indexOf('Lightings') >= 0); }
  /* no. 230 (pemilik 24 Des: "masa garansi ikuti bot") — garansi dari buku pegangan XIONCO Chat (keputusan pemilik): sofa rangka 60 bulan,
     busa 3 bulan; lampu 6 bulan; produk lain ditanyakan ke tim kami. Sofa = kategori toko Sofa / Sofa Bed, atau sofa dari Customize.
     Dipakai di Overview produk, checkout, ringkasan Customize, Bandingkan dan Profil › Garansi. */
  var WAR = { sofa: [['Rangka', 60], ['Busa', 3]], lampu: [['Lampu', 6]] };
  function warKind(p, cfg) {
    if (cfg) return cfg.cat === 'kursi' && cfg.sub === 'sofa' ? 'sofa' : null;
    if (!p) return null;
    if (isLamp(p)) return 'lampu';
    var k = p.kats || []; return k.indexOf('Sofa') >= 0 || k.indexOf('Sofa Bed') >= 0 ? 'sofa' : null;
  }
  function warTxt(kind) { return kind === 'sofa' ? T('Rangka 60 bulan · busa 3 bulan') : kind === 'lampu' ? T('6 bulan') : T('Tanyakan ke tim kami'); }
  function lampMountOf(p) {
    var t = [p.name, p.type, p.shopName].join(' ').toLowerCase();
    if (p.mount) return p.mount;
    if (/\bsky\b|pendant|ceiling|chandelier|gantung|plafon/.test(t)) return 'ceiling';
    if (/\bcloud\b|wall light|dinding/.test(t)) return 'wall';
    if (/\bhill\b|table lamp|lampu meja/.test(t)) return 'table';
    if (/\bterra\b|floor|standing|lantai/.test(t)) return 'floor';
    return 'auto';
  }
  var LAMP_T = { ceiling: 'Pendant light', wall: 'Wall light', floor: 'Floor lamp', table: 'Table lamp', auto: 'Light' };
  function darker(hx, k) { var n = parseInt(String(hx).slice(1), 16); if (!(n >= 0) || String(hx).length !== 7) return hx; var c = [n >> 16 & 255, n >> 8 & 255, n & 255]; if ((c[0] + c[1] + c[2]) / 765 < .55) return hx; return '#' + c.map(function (v) { return ('0' + Math.round(v * k).toString(16)).slice(-2); }).join(''); }
  /* C114 (pemilik): "GEOM variantnya ada 2: frame white | grey | black, toptable white | grey | black" — varian = Frame,
     sub-varian = Top table; harga & coret sama dengan toko; foto mengikuti warna daun meja (foto toko Putih / Abu-abu / Hitam);
     model per kombinasi (assets/items/geom/model-<frame>-<top>.glb) → ganti pilihan = warna berganti di tempat. */
  function geomVariants(p) {
    var old = p.variants || [], o = function (k) { return old.filter(function (v) { return v.key === k; })[0] || old[0] || {}; };
    var img = { white: o('Putih').img, grey: o('Abu-abu').img, black: o('Hitam').img }, L = { white: 'White', grey: 'Grey', black: 'Black' };
    var HX = { white: '#ecebe8', grey: '#8d8e8f', black: '#1f1f1f' }, base = old[0] || {};
    p._geom = 1; p.vTitle = 'Frame'; p.sTitle = 'Top table'; p.vmodels = {};
    p.variants = ['white', 'grey', 'black'].map(function (f, i) {
      return { key: 'frame-' + f, label: L[f], group: '', hex: HX[f], price: base.price || p.price, was: base.was || p.was, img: img[f] || base.img, on: i === 0,
        subs: ['white', 'grey', 'black'].map(function (t, j) { p.vmodels[L[f] + '|' + L[t]] = 'assets/items/geom/model-' + f + '-' + t + '.glb'; return { label: L[t], hex: HX[t], price: base.price || p.price, was: base.was || p.was, img: img[t] || base.img, on: j === 0 }; }) };
    });
    p.variant = 0; p.model = 'assets/items/geom/model-white-white.glb';
  }
  /* C114 (pemilik): "POEL divan ada 2 produk, padahal tinggal dimasukkan ke dalam variant untuk no headrestnya" — POEL tanpa
     headboard dilebur jadi varian POEL: Model (Headboard / No headboard) x Ukuran (90–200 cm), harga & foto tiap ukuran dari
     produk asalnya (harga toko tidak berubah). Produk lama disembunyikan dari daftar; tautannya membuka POEL varian No headboard. */
  var MERGED = { 'poel-platform-bed-no-headrest': { to: 'poel', v: 'no-headboard' } };
  function poelMerge(list) {
    var a = list.filter(function (p) { return p && p.id === 'poel'; })[0], b = list.filter(function (p) { return p && p.id === 'poel-platform-bed-no-headrest'; })[0];
    if (!a || !b || a._merged) return list.filter(function (p) { return !(p && MERGED[p.id] && a); });
    var sz = function (l) { return String(l).replace(/\s+/g, ''); }, vm = {};
    var subs = function (p, key) { return (p.variants || []).map(function (v, i) { var lab = sz(v.label); vm[key + '|' + lab] = (p.vmodels && (p.vmodels[v.label] || p.vmodels[lab])) || p.model; return { label: lab, price: v.price, was: v.was, img: v.img, on: i === 0 }; }); };
    var sa = subs(a, 'Headboard'), sb = subs(b, 'No headboard');
    a.variants = [{ key: 'headboard', label: 'Headboard', group: '', price: sa[0] && sa[0].price, was: sa[0] && sa[0].was, img: a.img, on: true, subs: sa },
      { key: 'no-headboard', label: 'No headboard', group: '', price: sb[0] && sb[0].price, was: sb[0] && sb[0].was, img: b.img, on: false, subs: sb }];
    a.vmodels = vm; a.variant = 0; a.vTitle = 'Model'; a.sTitle = 'Ukuran'; a.type = 'Platform bed · divan'; a._merged = 1;
    return list.filter(function (p) { return p !== b; });
  }
  /* v10 (pemilik 20 Des: "kenapa tanya harga dulu? emang ga ada info? ... aether sky itu produk apa coba? itu kategori bukan produk.")
     Dua entri lokal dari SketchUp tanpa harga ("foto & harga menyusul") di data bersama. Isinya ada di xionco.shop:
     - "AETHER | K40" = AETHER HILL K40 (xionco.shop id 240, HIG db1 databaseallitem_web, dibaca 20 Des 2026): harga, foto, deskripsi asli.
     - "AETHER SKY | Pendant" bukan produk: AETHER SKY adalah seri (produknya R100, R150, V1, V3 sudah ada di katalog) → tidak ditampilkan.
     Hanya di v10; data bersama (Developer Settings) tidak diubah. */
  var V10_FIX = {
    'aether-k40': function (p) {
      var B = 'https://hig3141592653.my.id/assets/pridukimage/';
      var im = ['img-1-1794629877187.png', 'img-2-1794630391411.png', 'img-3-1794629900491.png', 'img-4-1794629945220.png', 'img-5-1794630399870.png', 'img-5-1-1794630308283.png'].map(function (f) { return B + f; });
      return Object.assign({}, p, { name: 'AETHER HILL', type: 'K40 · Table lamp', price: 356400, was: 701000, from: false, img: im[0], images: im, sold: 42,
        desc: "AETHER HILL K40 - LED Table Lamp / Lampu Meja Minimalis - XIONCO\nWhat's in the box?\n1 x Black Linear Frame\n1 x Manual & Guarantee card",
        url: 'https://xionco.shop/products/aether-hill-k40', shopId: 240, shopName: 'AETHER HILL K40', local: false, note: '' });
    },
    'aether-sky': function () { return null; }
  };
  function v10Fix(list) {
    return list.map(function (p) { return p && V10_FIX[p.id] && !p._v10 ? V10_FIX[p.id](p) : p; })
      .filter(Boolean).map(function (p) { if (V10_FIX[p.id]) p._v10 = 1; return p; });
  }
  /* EORDE Sectional (pemilik, 31 Des: "kalau aku ganti variant, kenapa ga berubah 3dnya?"): 24 varian toko = 8 susunan x 0 / 1 / 2 mesin,
     dulu semuanya memakai satu model 5 seater. Sekarang tiap varian punya model sendiri (tools/glb/build/eorde-sectional.py, susunan dari foto
     tampak atas 06-29), ukuran luar dari modul resmi (77 / 96 / sudut 120, dalam 100, tinggi 80; chaise 205), dan sudut pandang sendiri
     (susunan U dilihat lebih dari depan). Pilihannya dua baris (Susunan, Mesin), tidak lagi 24 kotak yang 18-nya tersembunyi di Advance.
     Jenis dan deskripsi lama ("dua dudukan elektrik dan meja tersembunyi") tidak sesuai isi toko. Harga tidak diubah. */
  function eordeVariants(p) {
    var S = { '5': [293, 293], '6': [370, 293], '7a': [370, 370], '7b': [447, 293], '7c': [370, 370], '7d': [370, 370], '8': [394, 293], '9': [471, 293] };
    p.vmodels = {}; p.vview = {}; p.vdims = {};
    (p.variants || []).forEach(function (v) {
      var m = /^((\d) Seater(?: Type ([A-D]))?) (Tanpa|1|2) Mesin$/i.exec(v.label), k = m && m[2] + (m[3] || '').toLowerCase(); if (!m || !S[k]) return;
      v.ax = [m[1], m[4] + ' Mesin'];
      p.vmodels[v.label] = 'assets/items/eorde/model-' + k + '-' + (+m[4] || 0) + '.glb';
      p.vview[v.label] = /^[89]$/.test(k) ? [.2, .5] : [.5, .36];
      p.vdims[v.label] = S[k].concat(80);
    });
    p.axes = ['Susunan', 'Mesin']; p.sTitle = 'Warna & material'; p.fabSkin = true;
    p.model = 'assets/items/eorde/model-5-0.glb'; p.type = 'Sofa · 5–9 seater';
    p.desc = 'Sofa sectional modular, 5 sampai 9 dudukan dalam delapan susunan. Tersedia tanpa mesin, dengan 1 mesin, atau 2 mesin recliner elektrik.';
  }
  function normCatalog(list) {
    list = poelMerge(v10Fix(list));
    list.forEach(function (p) {
      if (!p || p._norm) return; p._norm = 1;
      (p.variants || []).forEach(function (v) { [v].concat(v.subs || []).forEach(function (x) { if (x && x.hex && /mid ?grey/i.test(x.label + ' ' + (x.fabric || ''))) x.hex = darker(x.hex, .8); }); });
      if (p.id === 'geom' && !p._geom) geomVariants(p);
      if (p.id === 'eorde') eordeVariants(p);
      if (p.id === 'ramen-bowl-each') { p.vmodels = p.vmodels || {}; p.vmodels.Wave = 'assets/items/ramen-bowl-each/model-wave.glb'; }   // C114: motif ombak
      if (p.id === 'kyoukai') { p.vmodels = p.vmodels || {}; p.vmodels['End Panel SK240'] = 'assets/items/kyoukai/model-end-panel-sk240.glb'; p.morphSlow = 1.6; }   // C114: bilah penutup pola
      if (!isLamp(p)) return;
      var m = String(p.type || '').match(/^(?:(Sky|Cloud|Terra)\s+)?([A-Za-z]{1,3}\s?\d+[A-Za-z0-9]*)(?:\s*·\s*(.+))?$/);
      if (!m) {   // kode sudah di nama (AETHER SKY V1, VOID SKY VX1) → tanda pisah; jenis 'Lightings' → jenis lampu
        var mm = String(p.name || '').match(/^(.*?)\s+([A-Z]{1,3}\d+[A-Z0-9]*)$/);
        if (!mm) return;
        if (!p.mount) p.mount = lampMountOf(p);
        p.name = mm[1] + ' - ' + mm[2]; if (/^lightings?$/i.test(p.type || '')) p.type = LAMP_T[p.mount] || 'Light';
        return;
      }
      if (!p.mount) p.mount = lampMountOf(p);
      var base = String(p.name || ''), ser = m[1] ? m[1].toUpperCase() : '';
      if (ser && /\bSERIES\b/.test(base)) base = base.replace(/\bSERIES\b/, ser);
      else if (ser && base.indexOf(ser) < 0) base += ' ' + ser;
      p.name = base + ' - ' + m[2].toUpperCase();
      p.type = m[3] || LAMP_T[p.mount] || 'Light';
    });
    return list;
  }
  XV.PRODUCTS = mirrorsLast(normCatalog(XV.PRODUCTS));
  var byId = {};
  XV.PRODUCTS.forEach(function (p) { byId[p.id] = p; });
  var catLabel = function (id) { var c = XV.CATEGORIES.filter(function (x) { return x.id === id; })[0]; return T(c ? c.label : id); };
  /* kategori Koleksi = kategori xionco.shop (urutan & gambar sama seperti toko); p.kats dari tools/import-shop.js */
  var KATS = [['Sofa', 'sofa'], ['Bed', 'bed'], ['Sofa Bed', 'sofa-bed'], ['Desk', 'desk'], ['Cabinet', 'cabinet'], ['Table', 'table'], ['Chair', 'chair'], ['Ottoman', 'ottoman'], ['Hardware', 'hardware'], ['Lightings', 'lightings'], ['Lifestyle', 'lifestyle'], ['Smart', 'smart'], ['Accent', 'accent']];
  var katImg = function (k) { return new URL('../assets/kats/line/' + k + '.png', location.href).href; };   // absolut: url() di variabel CSS dibaca relatif ke v5.css   // gambar garis kategori (tools/kat-line.py) — foto produk terlalu ramai
  var katsOf = function (p) { return p.kats && p.kats.length ? p.kats : [catLabel(p.cat)]; };
  // sub-filter jumlah dudukan hanya untuk Sofa (pemilik)
  var SOFA_SUB = [['1s', '1 Seat', /\b1 ?seat|\b1s\b|single|one seat|\(a[cl]\)|seater ?\(?a[cl]\)?$|armchair|armless/], ['2s', '2 Seat', /\b2 ?seat|\b2s\b|sf2s|two seat|ac,? ?ac/], ['3s', '3 Seat', /\b3 ?seat|\b3s\b|sf3s|three seat|ac,? ?al,? ?ac/], ['set', 'Sectional & set', /sectional|set l|5 seater/]];
  var subOk = function (p, sub) { var t = (p._ft = p._ft || [p.name, p.type, p.shopName || ''].join(' ').toLowerCase()); return SOFA_SUB.some(function (r) { return r[0] === sub && r[2].test(t); }); };
  function inKat(p, kat, sub) { return (kat === 'all' || katsOf(p).indexOf(kat) >= 0) && (!sub || subOk(p, sub)); }
  var dateText = function (t) { try { return new Date(t).toLocaleDateString(I18N && I18N.lang() === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };

  /* ======================================================================
     Varian (xionco.shop): varian = warna / material, sub = ukuran / opsi.
     Setiap varian & sub punya harga, harga coret, dan foto sendiri.
     ====================================================================== */
  var vsel = {};                                   // pilihan varian per produk { v, s, touched }
  var subDef = function (v) { if (!v || !v.subs || !v.subs.length) return -1; for (var i = 0; i < v.subs.length; i++) if (v.subs[i].on) return i; return 0; };
  function selOf(p) {
    var s = vsel[p.id];
    if (!s) { var v = p.variants && p.variants.length ? Math.max(0, p.variant || 0) : -1; s = vsel[p.id] = { v: v, s: v >= 0 ? subDef(p.variants[v]) : -1, touched: false }; }
    return s;
  }
  /* 31 Okt (C77, pemilik): VAZRA Power Track = produk RAKITAN, bukan varian tunggal. Rel: Off (tanpa rel) / PW 100 / PW 50;
     soket PWS EU & PWS USB: jumlah bebas (0 bawaan — rel datang kosong, soket ditambah pembeli). Harga = rel + n × soket.
     Tanpa kotak Advance. Pilihan disimpan di selOf(p).kit { rail: 0|100|50, eu, usb } dan ikut ke tas (e.kit). */
  var KIT_ID = 'vazratrack', KIT_MAX = 10;
  function kitOf(p) { if (!p || p.id !== KIT_ID) return null; var s = selOf(p); if (!s.kit) s.kit = { rail: 100, eu: 0, usb: 0 }; return s.kit; }
  function kitVar(p, re) { return (p.variants || []).filter(function (v) { return re.test(v.label); })[0] || {}; }
  function kitVs(p) { return { 100: kitVar(p, /^PW\W*100/i), 50: kitVar(p, /^PW\W*50/i), eu: kitVar(p, /PWS\W*EU/i), usb: kitVar(p, /PWS\W*USB/i) }; }
  function kitCur(p, k) {
    var V = kitVs(p), r = k.rail ? V[k.rail] : null, n = function (x) { return Math.max(0, Math.min(KIT_MAX, x | 0)); }, eu = n(k.eu), usb = n(k.usb);
    var price = (r ? r.price || 0 : 0) + eu * (V.eu.price || 0) + usb * (V.usb.price || 0), was = (r ? r.was || r.price || 0 : 0) + eu * (V.eu.was || V.eu.price || 0) + usb * (V.usb.was || V.usb.price || 0);
    var lab = [k.rail ? 'PW ' + k.rail + ' cm' : T('Tanpa rel'), eu ? eu + ' × PWS EU' : '', usb ? usb + ' × PWS USB' : ''].filter(Boolean).join(' · ');
    return { v: r || null, sub: null, price: price, was: was > price ? was : null, img: (r && r.img) || (eu ? V.eu.img : usb ? V.usb.img : null) || p.img, hex: null, label: lab, kit: { rail: k.rail, eu: eu, usb: usb } };
  }
  function cur(p, s) {
    s = s || selOf(p);
    if (p.id === KIT_ID) return kitCur(p, s.kit || kitOf(p));
    var v = (p.variants || [])[s.v] || null, sb = v && v.subs && v.subs[s.s] || null;
    var price = (sb && sb.price) || (v && v.price) || p.price, was = (sb && sb.was) || (v && v.was) || p.was;
    if (was && price && was <= price) was = null;
    return {
      v: v, sub: sb, price: price, was: was,
      img: (sb && sb.img) || (v && v.img) || p.img, hex: (sb && sb.hex) || (v && v.hex) || null,
      label: v ? [v.group ? T(v.group) : '', v.label].filter(Boolean).join(' · ') + (sb ? ' · ' + sb.label : '') : ''
    };
  }
  /* pelapis varian: Faux leather / Elite Faux leather → kulit di 3D, selain itu kain */
  /* no. 228 (pemilik 24 Des): retur hanya untuk warna standar; warna advance (grup Elite Color, kotak Advance) dibuat khusus → tidak bisa diretur */
  var advV = function (v) { return !!(v && /^elite/i.test(v.group || '')); };
  var advItem = function (i) { return !!(i && (i.advance || /^elite /i.test(i.variant || ''))); };
  function skinOf(c) { var g = c ? ((c.sub && (c.sub.group || c.sub.label)) || '') + ' ' + ((c.v && (c.v.group + ' ' + c.v.label)) || '') : ''; return /faux|leather|kulit/i.test(g) ? 'leather' : 'fabric'; }
  var nbIdr = function (t) { return String(t).replace(/(IDR|Rp) (?=\d)/g, '$1\u00a0'); };   // v10: harga di kartu sempit tidak pecah di antara "IDR" dan angkanya
  var priceText = function (p, c) { var pr = c ? c.price : p.price; return pr ? (p.from ? T('mulai') + ' ' : '') + rupiah(pr) : T('Melalui penawaran'); };

  /* thumbnail: gambar utama xionco.shop apa adanya — penuh kotak dengan latarnya sendiri, sama seperti di toko */
  function thumbImg(p, u) {
    u = u || src(p.img, 768);
    if (!u) return '<span class="noimg"><svg><use href="#i-frame"/></svg><em>' + esc(T('Foto menyusul')) + '</em></span>';   // produk lokal tanpa foto
    return '<img class="is-photo" data-cut="' + esc(u) + '" alt="' + esc(p.name) + '">';
  }
  var cutQ = [], cutActive = 0;
  var cutIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (en) { if (en.isIntersecting) { cutIO.unobserve(en.target); cutQ.push(en.target); pumpCut(); } });
  }, { rootMargin: '240px' }) : null;
  function cutThumbs(rootEl) {
    $$('img[data-cut]', rootEl).forEach(function (im) {
      if (im.dataset.cutting) return;
      im.dataset.cutting = '1';
      if (cutIO) cutIO.observe(im); else { cutQ.push(im); pumpCut(); }
    });
  }
  /* C105: gambar koleksi tampil berurutan tetap (kiri → kanan per kolom, tiap kolom bawah → atas, 40 ms), bukan sesuai mana yang selesai dimuat */
  var revQ = [], revT = 0;
  function revealPump() {
    revT = 0; if (!revQ.length) return;
    revQ.sort(function (a, b) { var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return Math.round(ra.left) - Math.round(rb.left) || rb.top - ra.top; });
    revQ.shift().classList.add('is-ready');
    if (revQ.length) revT = setTimeout(revealPump, 40);
  }
  function revealLater(im) { if (!ANIM) { im.classList.add('is-ready'); return; } revQ.push(im); if (!revT) revT = setTimeout(revealPump, 40); }
  function pumpCut() {
    while (cutActive < 3 && cutQ.length) {
      var im = cutQ.shift(); cutActive++;
      (function (im) {
        var u = im.dataset.cut, done = function () { cutActive--; pumpCut(); };
        im.onload = function () { revealLater(im); }; im.src = u; done();
      })(im);
    }
  }
  if (ANIM) html.classList.add('anim');

  $$('.logo-path').forEach(function (p) { p.setAttribute('d', XV.LOGO); });
  function setWaLinks() { $$('[data-wa]').forEach(function (a) { a.href = wa(T(a.dataset.wa)); }); }
  setWaLinks();

  /* ======================================================================
     Isi kotak deskripsi per menu
     ====================================================================== */
  var SECTIONS = {};
  function buildSections() {
    var n = XV.PRODUCTS.length;
    SECTIONS = {
      home: { n: 'Maison XIONCO', t: 'Quality shouldn\'t be a luxury', p: T('Furnitur minimalis dengan pengerjaan tanpa kompromi — dirancang dan diproduksi sendiri di empat pabrik kami di Jawa.'), m: T('{n} karya · 4 pabrik · garansi rangka sofa 60 bulan', { n: n }) },
      koleksi: { n: T('Koleksi'), t: T('Koleksi'), p: T('Sofa, meja, tempat tidur, kabinet, lampu, hingga kelistrikan VAZRA. Pilih satu karya — ia akan tampil di panggung.'), m: T('{n} karya · harga & varian xionco.shop', { n: n }) },
      customize: { n: 'Customize', t: 'Customize', p: T('Rancang furnitur sesuai ruang Anda — kursi, sofa, meja, kabinet, hingga divan. Bentuk, ukuran, material, dan detail langsung terlihat dalam 3D.'), m: T('4 kategori · 18 jenis · estimasi langsung') },
      manufaktur: { n: T('Manufaktur'), t: T('Manufaktur'), p: T('Empat pabrik di Jawa — dari pengolahan kayu di Jepara hingga pengemasan di Jakarta Selatan.'), m: T('30+ sofa per hari · 80+ pekerja') },
      bisnis: { n: T('Bisnis'), t: 'For Business', p: T('Space plan, produk dalam jumlah besar, interior, dan built-in untuk kantor, hotel, dan retail. Penawaran dalam 1 jam.'), m: T('Cicilan 0% · garansi rangka sofa 60 bulan') },
      galeri: { n: T('Galeri'), t: T('Galeri'), p: T('Proyek dan inspirasi: solusi kelistrikan ruang rapat, pencahayaan, plafon custom, hingga detail material.'), m: T('{n} karya terpilih', { n: XV.MUSE.length }) },
      kontak: { n: T('Kontak'), t: T('Kontak'), p: T('Showroom di Jl. Ciputat Raya No. 8, Jakarta Selatan. Konsultasi privat tanpa biaya melalui WhatsApp.'), m: '+62 822-4040-8055' },
      info: { n: T('Informasi'), t: T('Informasi'), p: T('Tentang XIONCO, garansi, pengembalian, privasi, dan syarat belanja.'), m: 'PT Halim Inti Gahara' },
      tas: { n: T('Tas belanja'), t: T('Tas Anda'), p: T('Karya yang Anda pilih. Lanjutkan ke pembayaran kapan saja.'), m: T('Harga mengikuti xionco.shop') },
      bayar: { n: T('Pembayaran'), t: T('Pembayaran'), p: T('Periksa pesanan, isi data pengiriman, lalu pilih metode pembayaran.'), m: T('Transaksi aman') },
      setelan: { n: T('Pengaturan'), t: T('Pengaturan'), p: T('Bahasa, tampilan, dan informasi tentang XIONCO.'), m: 'Maison XIONCO' },
      cubix: { n: 'CUBIX', t: T('Konfigurasi CUBIX'), p: T('Susun modul AC, AL, OT dan meja CUBIX sesuka Anda — pilih kayu & kain, lihat harganya langsung.'), m: 'Maison XIONCO' },
      more: { n: 'More', t: 'More', p: T('Pengaturan, konfigurasi CUBIX, dan alat lainnya.'), m: 'Maison XIONCO' },
      profil: { n: T('Profil'), t: T('Akun Anda'), p: T('Pesanan dan permintaan custom Anda di perangkat ini.'), m: 'Maison XIONCO' },
      ruang: { n: T('Ruang'), t: T('Ruang Anda'), p: T('Beberapa furnitur tampil bersama di panggung — geser untuk menata.'), m: 'Maison XIONCO' },
      penawaran: { n: T('Penawaran'), t: T('Penawaran khusus'), p: T('Harga khusus dari tim XIONCO untuk Anda.'), m: 'Maison XIONCO' }
    };
  }
  buildSections();
  var ROUTES = ['home', 'koleksi', 'customize', 'manufaktur', 'bisnis', 'galeri', 'kontak', 'info', 'tas', 'bayar', 'setelan', 'profil', 'ruang', 'cubix', 'penawaran'];
  var ALIAS = { atelier: 'customize', custom: 'customize' };   // tautan lama tetap berfungsi

  /* ======================================================================
     Kursor — satu bentuk yang rapi, tanpa teks.
     • titik champagne kecil
     • di atas tombol/tautan: membesar jadi cincin tipis & menempel ke tengah target
     • di atas objek panggung: cincin; bila bisa diputar, dengan ikon ‹ ›
     • di atas kolom ketik: disembunyikan (kursor teks bawaan)
     ====================================================================== */
  var cur$ = $('#cursor'), curC = $('.cursor__c', cur$);
  // panah putar di kursor = petunjuk awal: hilang setelah pengunjung pernah memutar objek
  (function () {
    var k = 'xv5_spun', x0 = 0, y0 = 0, on = false;
    if (store.get(k, 0)) cur$.classList.add('is-learned');
    addEventListener('pointerdown', function (e) { on = cur$.classList.contains('is-drag'); x0 = e.clientX; y0 = e.clientY; }, true);
    addEventListener('pointerup', function (e) { if (on && Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) > 30) { store.set(k, 1); cur$.classList.add('is-learned'); } on = false; }, true);
  })();
  var mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  window.addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  var overWorld = false;
  if (FINE) {
    html.classList.add('has-cursor');
    var cx = mouse.x, cy = mouse.y, target = null, tPrev = 0;
    (function loop(now) {
      var tx = mouse.x, ty = mouse.y, dt = tPrev && now ? Math.min(.05, (now - tPrev) / 1000) : 1 / 60, a = 1 - Math.pow(.7, dt * 60); tPrev = now || 0;   // C105: = lerp .3 pada 60 fps
      if (target && target.isConnected) {
        var r = target.getBoundingClientRect();
        if (r.width < 90 && r.height < 70) { tx = lerp(mouse.x, r.left + r.width / 2, .55); ty = lerp(mouse.y, r.top + r.height / 2, .55); }
      }
      cx = lerp(cx, tx, a); cy = lerp(cy, ty, a);
      curC.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)' + (cur$.classList.contains('is-down') ? ' scale(.82)' : '');
      requestAnimationFrame(loop);
    })();
    document.addEventListener('pointerover', function (e) {
      var el = e.target;
      var native = el.closest && el.closest('input:not([type=checkbox]):not([type=radio]), textarea, select');
      var t = !native && el.closest && el.closest('a, button, label, [data-cursor]');
      overWorld = !t && !native && el.id === 'world';
      target = t || null;
      cur$.classList.toggle('is-native', !!native);
      cur$.classList.toggle('is-hover', !!t);
      if (!overWorld) { cur$.classList.remove('is-pick'); cur$.classList.remove('is-drag'); cur$.classList.remove('is-cam'); cur$.classList.remove('is-door'); }
    });
    document.addEventListener('pointerdown', function () { cur$.classList.add('is-down'); });
    document.addEventListener('pointerup', function () { cur$.classList.remove('is-down'); });
    document.documentElement.addEventListener('mouseleave', function () { cur$.classList.add('is-out'); });
    document.documentElement.addEventListener('mouseenter', function () { cur$.classList.remove('is-out'); });
  }
  XW.onHover = function (k, mo) {
    cur$.classList.toggle('is-pick', !!k && overWorld);
    // pintu / laci kabinet: klik untuk buka-tutup (cincin penuh) · produk: putar (‹ ›) · area kosong: arah kamera (putus-putus)
    cur$.classList.toggle('is-door', overWorld && !!mo);
    cur$.classList.toggle('is-drag', overWorld && !!k && k !== 'human' && !mo && !!(XW.canSpin && XW.canSpin()));
    cur$.classList.toggle('is-cam', overWorld && !k);
  };

  var noticeEl = $('#notice'), noticeT = 0;
  // act: { t: 'Urungkan', fn } → tombol di notifikasi (tampil lebih lama) · ms: lama tampil (opsional)
  function notice(text, act, ms) {
    noticeEl.textContent = text;
    if (act) { var nb = document.createElement('button'); nb.type = 'button'; nb.className = 'notice__act'; nb.textContent = act.t; nb.addEventListener('click', function () { noticeEl.classList.remove('is-on'); act.fn(); }); noticeEl.appendChild(nb); }
    noticeEl.classList.toggle('has-act', !!act);
    noticeEl.classList.add('is-on');
    clearTimeout(noticeT);
    noticeT = setTimeout(function () { noticeEl.classList.remove('is-on'); }, ms || (act ? 6500 : 2800));
  }
  // notifikasi sekali per perangkat (C125): menunggu tirai pembuka terbuka & notifikasi lain selesai, supaya tidak tertutup / saling menimpa
  function noticeOnce(key, text, act, ms) {
    if (store.get(key, 0)) return;
    if (noticeEl.classList.contains('is-on') || !html.classList.contains('is-ready')) { setTimeout(function () { noticeOnce(key, text, act, ms); }, 1500); return; }
    store.set(key, 1); notice(text, act, ms);
  }

  /* ======================================================================
     Efek "menulis ulang" (seperti versi 3): teks lama dihapus, teks baru
     tertulis dari kiri dengan ekor huruf acak berwarna emas. Ukuran kotak tetap.
     ====================================================================== */
  var GL_UP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', GL_LO = 'abcdefghijklmnopqrstuvwxyz', GL_NUM = '0123456789';
  function rewrite(el, text, dur, delay) {
    text = String(text == null ? '' : text);
    if (!el) return;
    if (!ANIM) { el.textContent = text; return; }
    var id = (el._rw = (el._rw || 0) + 1), d = (dur || .6) * 1000, t0 = performance.now() + (delay || 0) * 1000;
    var tail = text.length > 40 ? 5 : 3;
    var glyph = function (ch) {
      if (/\s/.test(ch)) return ch;
      var set = /[0-9]/.test(ch) ? GL_NUM : ch === ch.toLowerCase() && ch !== ch.toUpperCase() ? GL_LO : GL_UP;
      return set.charAt((Math.random() * set.length) | 0);
    };
    el.textContent = '';
    (function step(now) {
      if (el._rw !== id) return;
      if (now < t0) { requestAnimationFrame(step); return; }
      var p = clamp((now - t0) / d, 0, 1), n = Math.floor(p * (text.length + tail));
      var shown = text.slice(0, Math.min(n, text.length)), rest = '';
      for (var i = Math.min(n, text.length); i < Math.min(text.length, n + tail) && i < text.length; i++) rest += glyph(text.charAt(i));
      if (p >= 1) { el.textContent = text; return; }
      el.innerHTML = esc(shown) + (rest ? '<i class="rw">' + esc(rest) + '</i>' : '');
      requestAnimationFrame(step);
    })(performance.now());
  }

  /* ======================================================================
     Kotak deskripsi (kanan) & navigator kiri yang melebar
     ====================================================================== */
  var descEl = $('#desc'), railEl = $('#rail'), railHover = $('#railHover');
  var descKey = null;
  // C105 (pemilik): hover menu → ganti teks dengan fade halus, bukan huruf acak
  var descFade = null;
  function setDescSoft(key) {
    if (key === descKey) return;
    descKey = key;
    var s = SECTIONS[key] || SECTIONS.home, els = [[$('#descN'), s.n], [$('#descT'), s.t], [$('#descP'), s.p], [$('#descM'), s.m]];
    var swap = function () { els.forEach(function (x) { if (!x[0]) return; x[0]._rw = (x[0]._rw || 0) + 1; x[0].textContent = x[1] == null ? '' : String(x[1]); }); };
    if (!ANIM || !descEl.animate) { swap(); return; }
    if (descFade) descFade.cancel();
    descFade = descEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-out', fill: 'forwards' });
    descFade.onfinish = function () { swap(); descFade.cancel(); descFade = descEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.23, 1, .32, 1)' }); };
  }
  function setDesc(key) {
    if (key === descKey) return;
    descKey = key;
    var s = SECTIONS[key] || SECTIONS.home;
    rewrite($('#descN'), s.n, .35);
    rewrite($('#descT'), s.t, .5, .05);
    rewrite($('#descP'), s.p, .85, .12);
    rewrite($('#descM'), s.m, .5, .3);
    descEl.classList.remove('is-swap'); void descEl.offsetWidth; descEl.classList.add('is-swap');
  }
  var railT = 0;
  // C105: urutan label rail dihitung dari bawah (item tersembunyi dilewati) — membuka bawah → atas, menutup terbalik
  function railOrder() { var vis = $$('.rail__item', railEl).filter(function (a) { return a.offsetParent !== null; }), n = vis.length; vis.forEach(function (a, k) { a.style.setProperty('--i', n - 1 - k); }); railEl.style.setProperty('--n', n); }
  railEl.addEventListener('pointerenter', function () { if (!FINE || isMobile()) return; clearTimeout(railT); if (!railEl.classList.contains('is-open')) railOrder(); railEl.classList.add('is-open'); });
  railEl.addEventListener('pointerleave', function () {
    railHover.classList.remove('is-on');
    railT = setTimeout(function () { railEl.classList.remove('is-open'); }, 120);
    setDescSoft(current);
  });
  railEl.addEventListener('focusin', function () { if (!isMobile()) railEl.classList.add('is-open'); });
  railEl.addEventListener('focusout', function () { if (!railEl.contains(document.activeElement)) railEl.classList.remove('is-open'); });
  /* More: hover item More → kotak pilihan di samping rail (Pengaturan, Konfigurasi CUBIX, …); klik / ketuk juga membuka */
  var MORE_KEYS = ['setelan', 'info', 'cubix', 'ruang'], moreBtn = $('#railMore'), moreBox = $('#moreBox'), moreT = 0;
  function moreOpen(on) {
    clearTimeout(moreT);
    if (on) {
      var r = moreBtn.getBoundingClientRect(), mob = isMobile();
      // desktop: di sebelah rail yang sudah melebar penuh (200 px), bukan lebar saat animasi
      // v10 (pemilik 19 Des: "navbar ganti dengan text dan taro di paling atas"): tombol More ada di navigasi atas → kotak muncul
      // tepat di bawahnya, rata tengah tombol, tidak keluar layar
      moreBox.style.left = Math.max(12, Math.min(innerWidth - moreBox.offsetWidth - 12, r.left + r.width / 2 - moreBox.offsetWidth / 2)) + 'px';
      moreBox.style.top = (r.top < innerHeight / 2 ? r.bottom + 10 : Math.max(70, r.top - moreBox.offsetHeight - 10)) + 'px';
    }
    moreBox.classList.toggle('is-on', on); moreBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  var moreLater = function () { clearTimeout(moreT); moreT = setTimeout(function () { moreOpen(false); }, 220); };
  /* 27 Okt (pemilik): More hanya bila ada fitur tambahan yang dinyalakan (Developer Settings › Fitur situs);
     tanpa itu isinya tinggal Pengaturan → tombol langsung menjadi Pengaturan (ikon roda gigi, buka tanpa kotak). */
  var moreSet = false;
  function moreAsSettings(on) {
    moreSet = !!on; if (moreSet) moreOpen(false);
    moreBtn.dataset.key = moreSet ? 'setelan' : 'more';
    moreBtn.querySelector('use').setAttribute('href', moreSet ? '#i-gear' : '#i-more');
    moreBtn.querySelector('.rail__label').textContent = moreSet ? T('Pengaturan') : 'More';
    if (moreSet) { moreBtn.removeAttribute('aria-haspopup'); moreBtn.removeAttribute('aria-expanded'); }
    else { moreBtn.setAttribute('aria-haspopup', 'menu'); moreBtn.setAttribute('aria-expanded', 'false'); }
  }
  moreBtn.addEventListener('pointerenter', function () { if (FINE && !isMobile() && !moreSet) moreOpen(true); });
  moreBtn.addEventListener('pointerleave', function () { if (FINE && !isMobile() && !moreSet) moreLater(); });
  moreBtn.addEventListener('click', function () { if (moreSet) { go('setelan'); return; } moreOpen(!moreBox.classList.contains('is-on')); });
  moreBox.addEventListener('pointerenter', function () { clearTimeout(moreT); clearTimeout(railT); if (!isMobile()) { if (!railEl.classList.contains('is-open')) railOrder(); railEl.classList.add('is-open'); } });
  moreBox.addEventListener('pointerleave', function () { if (!FINE) return; moreLater(); railT = setTimeout(function () { railEl.classList.remove('is-open'); }, 240); setDescSoft(current); });
  moreBox.addEventListener('click', function (e) { if (e.target.closest('.more__item')) moreOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && moreBox.classList.contains('is-on')) { moreOpen(false); moreBtn.focus(); } });
  document.addEventListener('pointerdown', function (e) { if (moreBox.classList.contains('is-on') && !moreBox.contains(e.target) && !moreBtn.contains(e.target)) moreOpen(false); });
  /* MOB: navigasi ponsel = satu lingkaran. Ketuk → ikon (Beranda, Koleksi, Customize, Kontak, More) naik satu per satu dari bawah
     ke atas (--m = urutan dari bawah); menutup terbalik. Tutup saat memilih, ketuk di luar, Escape, atau pindah halaman. */
  var mFab = $('#mFab');
  function mNav(on) {
    if (!mFab) return;
    if (on) $$('.rail__item', railEl).filter(function (a) { return a.offsetParent !== null || getComputedStyle(a.closest('li')).display !== 'none'; }).forEach(function (a, k) { a.style.setProperty('--m', k); });
    html.classList.toggle('mnav-open', !!on); mFab.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (!on && moreBox.classList.contains('is-on')) moreOpen(false);
  }
  if (mFab) {
    mFab.addEventListener('click', function () { mNav(!html.classList.contains('mnav-open')); });
    railEl.addEventListener('click', function (e) { var a = e.target.closest('.rail__item'); if (a && a !== moreBtn && isMobile()) mNav(false); });
    moreBox.addEventListener('click', function (e) { if (e.target.closest('.more__item') && isMobile()) mNav(false); });
    document.addEventListener('pointerdown', function (e) { if (html.classList.contains('mnav-open') && !railEl.contains(e.target) && !mFab.contains(e.target) && !moreBox.contains(e.target)) mNav(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && html.classList.contains('mnav-open')) { mNav(false); mFab.focus(); } });
    addEventListener('hashchange', function () { mNav(false); });
  }
  $$('.rail__item', railEl).forEach(function (a) {
    a.addEventListener('pointerenter', function () {
      if (!FINE) return;
      setDescSoft(a.dataset.key);
      var r = a.getBoundingClientRect(), rr = railEl.getBoundingClientRect();
      railHover.style.transform = 'translateY(' + (r.top - rr.top) + 'px)';
      railHover.classList.add('is-on');
    });
    a.addEventListener('focus', function () { setDescSoft(a.dataset.key); });
  });

  /* ======================================================================
     Rincian objek di bawah panggung: nama · detail · HARGA
     ====================================================================== */
  var detailEl = $('#detail'), dAct = $('#dAct'), dActFn = null, dPriceFn = null, detailSig = '';
  $('#dPriceBox').addEventListener('click', function () { if (dPriceFn) dPriceFn(); });
  var detailLast = null;
  function setDetail(o) {
    dPriceFn = o.priceFn || null;
    detailEl.classList.toggle('has-price-fn', !!dPriceFn);
    var sig = JSON.stringify([o.name, o.sub, o.cols, o.price, o.was, o.priceK, o.act && o.act.t]);
    if (sig === detailSig) return;
    detailSig = sig;
    // hanya nilai yang berubah yang dianimasikan; judul kolom tetap diam
    var prev = detailLast; detailLast = o;
    if (!prev || prev.name !== o.name) rewrite($('#dName'), o.name, .45);
    $('#dName').title = o.name || '';
    if (!prev || prev.sub !== o.sub) rewrite($('#dSub'), o.sub || '', .55, .08);
    var cols = o.cols || [], heads = cols.map(function (c) { return c[0]; }).join('|');
    if (!prev || heads !== (prev.cols || []).map(function (c) { return c[0]; }).join('|')) {
      $('#dCols').innerHTML = cols.map(function (c) { return '<div><dt>' + esc(c[0]) + '</dt><dd></dd></div>'; }).join('');
      $$('#dCols dd').forEach(function (dd, i) { rewrite(dd, cols[i][1], .5, .1 + i * .06); });
    } else $$('#dCols dd').forEach(function (dd, i) { if (cols[i][1] !== prev.cols[i][1]) rewrite(dd, cols[i][1], .5); });
    var box = $('#dPriceBox');
    box.classList.toggle('is-off', !o.price);
    if (o.price) {
      var k = o.priceK || T('Harga');
      if ($('#dPriceK').textContent !== k) $('#dPriceK').textContent = k;
      if (!prev || prev.price !== o.price) rewrite($('#dPrice'), o.price, .55, .12);
      // v10: harga coret di samping label "Harga", harga sekarang di bawahnya; persen hemat tidak ditulis (pemilik 20 Des: "save ga usah tulis")
      $('#dWas').textContent = o.was || '';
      $('#dWasBox').hidden = !o.was;
    }
    dAct.classList.toggle('is-off', !o.act);
    if (o.act) {
      if ($('#dActT').textContent !== o.act.t) $('#dActT').textContent = o.act.t;
      $('use', dAct).setAttribute('href', '#' + (o.act.icon || 'i-plus'));
      dAct.href = o.act.href || '#';
      dAct.target = o.act.href ? '_blank' : '';
      dAct.rel = o.act.href ? 'noopener' : '';
      dActFn = o.act.fn || null;
    }
    requestAnimationFrame(fitDetail);
  }
  dAct.addEventListener('click', function (e) { if (dActFn) { e.preventDefault(); dActFn(); } });
  // lebar kotak bawah tetap (tidak ikut panjang teks) — hanya berubah bila ruang layar berubah
  function fitDetail() {
    if (detailEl.parentNode !== document.body) { detailEl.classList.remove('is-compact', 'is-tiny'); return; }   // v10: rincian di dalam kotak kanan
    var free = innerWidth - (isMobile() ? 0 : stageInset.l + stageInset.r) - 40;
    detailEl.style.setProperty('--detail-w', Math.round(Math.min(880, free)) + 'px');
    // kolom rincian disembunyikan bila nama (min. 200 px) tidak lagi muat bersama kolom, harga & tombol yang tampil
    var o = detailLast || {}, act = o.act && !html.classList.contains('no-dact'), need = 200 + (o.cols || []).length * 136 + (o.price ? 256 : 0) + (act ? 158 : 0) + 60;
    detailEl.classList.toggle('is-compact', free < Math.max(820, need));
    detailEl.classList.toggle('is-tiny', free < 600);
  }
  /* kartu bawah sesuai halaman: tombol aksi disembunyikan bila panel sudah punya tombol beli untuk barang yang sama;
     Tas & Checkout → ringkasan isi (bukan barang terakhir di panggung) */
  var detailSum = false;
  // kartu sesuai halaman: Bisnis → konsultasi proyek, Kontak → showroom & WhatsApp (bukan furnitur terakhir di panggung)
  function pageDetail(id) {
    if (id === 'bisnis') return { name: 'XIONCO for Business', sub: T('Custom · desain interior · proyek B2B'), cols: [[T('Penawaran'), T('1 jam')], [T('Cicilan'), '0%']],
      act: { t: T('Konsultasi'), icon: 'i-wa', href: wa(T('Halo XIONCO, saya ingin konsultasi proyek bisnis.')) } };
    if (id === 'kontak') return { name: T('Showroom XIONCO'), sub: T('Jl. Ciputat Raya No. 8, Jakarta Selatan'), cols: [['WhatsApp', '+62 822-4040-8055'], ['Instagram', '@xionco.official']],
      act: { t: 'WhatsApp', icon: 'i-wa', href: wa(T('Halo XIONCO, saya ingin konsultasi privat.')) } };
    return null;
  }
  function detailMode() {
    var own = (current === 'koleksi' && pd.classList.contains('is-on')) || current === 'customize' || current === 'cubix' || current === 'tas' || current === 'bayar' || current === 'penawaran';
    html.classList.toggle('no-dact', own);
    html.classList.toggle('no-detail', current === 'profil' || current === 'setelan' || current === 'info');   // halaman akun, pengaturan & informasi (C106: dulu kartu VERK · Buy di Ketentuan): tanpa kartu bawah
    var pg = pageDetail(current);
    if (current === 'tas' || current === 'bayar') {
      var ls = current === 'tas' ? bagLines() : coLines(), n = ls.reduce(function (a, l) { return a + l.q; }, 0);
      setDetail({ name: current === 'tas' ? T('Tas Anda') : T('Checkout'), sub: n ? (n === 1 ? T('1 barang') : T('{n} barang', { n: n })) : T('Tas masih kosong.'), cols: [], priceK: T('Subtotal'), price: n ? rupiah(sumOf(ls)) : '' });
      detailSum = true;
    } else if (pg) { setDetail(pg); detailSum = true; }
    else if (detailSum) { detailSum = false; if (OWN_STAGE.indexOf(current) < 0) refreshDetail(); }   // halaman berpanggung sendiri (Ruang, CUBIX, …) sudah mengisi kartunya
  }

  /* ======================================================================
     Panggung: apa yang berdiri di tengah
     ====================================================================== */
  var HOME_ID = 'guise', HOME_V = 'Faux-BLACK';   // C109/C110 (pemilik): tampilan utama = GUISE 3 seater, varian Black faux leather (dulu CUBIX)
  var furniture = { kind: 'cubix' };       // furnitur terakhir (cubix atau produk pilihan)
  var stageKind = 'cubix';
  function cubixDetail() {
    var cp = byId['cubix-series-3-seaters-ac-al-ac-kayu-terang'];
    setDetail({
      name: 'CUBIX Modular', sub: '3 Seater · ' + T('Kayu terang'),
      cols: [[T('Dimensi'), 'W 248 · D 86 · H 74 cm'], [T('Material'), 'Fabric Vienna · ' + T('Kayu terang')]],
      priceK: T('Harga'), price: cp && cp.price ? rupiah(cp.price) : '', was: cp && cp.was ? rupiah(cp.was) : '',
      act: { t: 'Customize', icon: 'i-ruler', fn: function () { openCustomize({ id: 'cubix' }); } }
    });
  }
  function productDetail(p) {
    // kotak Beli: tanggal tiba dihitung dari hari ini, sama dengan Overview (pemilik no. 225: "ganti sesuai tanggal hari itu")
    var c = pcCur(p, cur(p)), ez = etaInfo();
    setDetail({
      name: p.name, sub: p.type,
      cols: [c.label ? [T('Varian'), c.label] : [T('Kategori'), T(katsOf(p)[0])], ez ? [T('Tiba'), '± ' + etaText(false, ez.z)] : [T('Kirim'), T('1–3 hari kerja')]],
      priceK: c.price && p.from ? T('Mulai') : T('Harga'),
      price: c.price ? rupiah(c.price) : T('Melalui penawaran'), was: c.was ? rupiah(c.was) : '',
      act: c.price ? { t: T('Beli'), icon: 'i-card', fn: function () { buyNow(p, 1); } } : { t: T('Tanya'), icon: 'i-wa', href: wa(T('Halo XIONCO, saya ingin tahu harga {name} ({type}).', { name: p.name, type: p.type })) }
    });
  }
  function showFurniture() {
    if (furniture.kind === 'product') showProduct(furniture.p);
    else if (furniture.kind === 'custom') { stageKind = 'custom'; if (XW.ok) XW.showCustom(cz); czDetail(); }
    else showCubix();
  }
  function showCubix() {
    stageKind = 'cubix'; furniture = { kind: 'cubix' };
    if (XW.ok) XW.showCubix();
    cubixDetail();
  }
  function showProduct(p) {
    if (p.id === 'cubix') { showCubix(); return; }
    var same = furniture.kind === 'product' && furniture.p.id === p.id && (stageKind === 'product');
    stageKind = 'product'; furniture = { kind: 'product', p: p };
    if (XW.ok && !same) stageShow(p);
    productDetail(p);
  }
  // objek di panggung mengikuti varian: model 3D diwarnai, foto berganti ke foto varian
  // model 3D per varian (mis. VERK Laci / Tanpa Laci) — p.vmodels { label varian: path }
  function modelOf(p, c) { return c && c.v && p.vmodels && ((c.sub && p.vmodels[c.v.label + '|' + c.sub.label]) || p.vmodels[c.v.label]) || p.model || ''; }   // C114: kunci 'Varian|Sub' (GEOM Frame|Top)
  // bagian varian di panggung (mis. VERK Laci = kabinet laci ditempel ke meja, bukan model baru) — p.vparts { label: path }
  function partOf(p, c) { return c && c.v && p.vparts && p.vparts[c.v.label] || ''; }
  function stageModelOf(p, c) { return p.vparts || p.vshow ? p.model || '' : modelOf(p, c); }
  /* 27 Okt (ROULED): p.vshow { label varian: [nama bagian di model set] } — varian = bagian dari satu set; ganti varian
     tidak mengganti produk (world.js vsShow: bagian keluar / masuk bergeser, set ditata ke tengah) */
  function showOf(p, c) {
    if (!p.vshow) return null;
    var all = []; Object.keys(p.vshow).forEach(function (k) { p.vshow[k].forEach(function (n) { if (all.indexOf(n) < 0) all.push(n); }); });
    return { all: all, on: c && c.v && p.vshow[c.v.label] || all };
  }
  function stageShow(p) {
    if (p.id === KIT_ID && XW.showKit) { var kp = kitParts(p); furniture.mdl = 'kit'; if (kp.length) XW.showKit(p, kp); else XW.showProduct(p, src(p.img, 1024), src(p.img, 1024)); return; }   // C77: rel + soket sesuai pilihan (Off tanpa soket: foto produk)
    var s = selOf(p), c = cur(p, s), photo = src(s.touched ? c.img : p.img, 1024);
    var mdl = stageModelOf(p, c); furniture.mdl = mdl; if (p.vview) p.view = p.vview[c.v && c.v.label] || null;
    if (mdl) { var pr = XW.showModel(p, src(mdl), photo, c.hex, skinOf(c), showOf(p, c));if (pr && pr.then) pr.then(function () { cbxTint(p); var pt = partOf(p, c); if (pt && XW.setPart) XW.setPart(src(pt), false); if (pcFor(p)) { if (!pcz.w0) pcInit(p); else pcApply(); } }); }
    else XW.showProduct(p, photo, src(p.img, 1024));
  }
  function mapDetail(i) {
    if (i >= 0) {
      var f = XV.FACTORIES[i];
      setDetail({ name: f.place, sub: T(f.role), cols: [[T('Tahap'), T('{n} dari IV', { n: ['I', 'II', 'III', 'IV'][i] })], [T('Proses'), T(f.text)]] });
    } else {
      setDetail({ name: T('Pulau Jawa'), sub: T('4 pabrik · Jepara → Jakarta Selatan'), cols: [[T('Kapasitas'), T('30+ sofa per hari')], [T('Tim'), T('80+ pekerja & kreatif')], [T('Kirim'), T('1–3 hari kerja')]] });
    }
  }
  function refreshDetail() {
    detailSig = ''; detailLast = null;
    if (stageKind === 'product' && furniture.p) productDetail(furniture.p);
    else if (stageKind === 'map') mapDetail(stageSel);
    else if (stageKind === 'art') artDetail(galSel);
    else if (stageKind === 'custom') czDetail();
    else if (stageKind === 'room') roomDetail();
    else cubixDetail();
  }

  /* ======================================================================
     Panel kanan & navigasi (tanpa pindah halaman)
     ====================================================================== */
  var panel = $('#panel'), current = 'home', booted = false;
  var stageInset = { l: 0, r: 0 };
  /* TAUTAN LANGSUNG (iklan, admin):
       #/p/<id>?v=<varian>&s=<sub>  → buka produk dengan varian terpilih
       #/q/<KODE>                   → penawaran harga khusus (dicek ke server)
     Parameter iklan (?utm_source=…, fbclid, gclid) di depan # dicatat & ikut ke pesanan. */
  var deep = null, infoWant = null, pfDeep = null;   // pfDeep: #/lacak?o=… (CO-12)
  /* 27 Okt (pemilik): Ruang, Konfigurasi CUBIX, Bisnis, Manufaktur disembunyikan (Galeri kembali di rel, 28 Okt: "kembalikan galeri di nav bar") — hanya dinyalakan dari
     Developer Settings › Pengaturan › Fitur situs (data/features.json lewat XVDB, ikut online). Fitur mati: menu, tombol
     (v5.css .feat-off-*) & alamat langsung (#/ruang …) tidak tersedia, kembali ke beranda. */
  var FEATS = ['ruang', 'cubix', 'bisnis', 'manufaktur'];
  // More berisi Ruang & CUBIX; di ponsel juga Manufaktur & Bisnis (di desktop keduanya langsung di rel)
  function moreExtra() { return ['ruang', 'cubix'].some(featOn) || (isMobile() && ['manufaktur', 'bisnis'].some(featOn)); }
  addEventListener('resize', function () { if (booted && moreSet === moreExtra()) moreAsSettings(!moreExtra()); });
  function featOn(k) { if (FEATS.indexOf(k) < 0) return true; var f = window.XVDB && XVDB.features ? XVDB.features() : {}; return !!f[k]; }
  function applyFeats() {
    FEATS.forEach(function (k) { html.classList.toggle('feat-off-' + k, !featOn(k)); });
    moreAsSettings(!moreExtra());   // kotak More tidak berisi apa-apa selain Pengaturan → More langsung jadi Pengaturan
    if (booted && FEATS.indexOf(current) >= 0 && !featOn(current)) go('home');
  }
  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, ''), h = raw.split('?')[0], qs = new URLSearchParams(raw.split('?')[1] || ''), m;
    if ((m = h.match(/^p\/([\w-]+)/))) { var mg = MERGED[m[1]]; deep = mg ? { p: mg.to, v: mg.v, s: qs.get('s') } : { p: m[1], v: qs.get('v'), s: qs.get('s') }; return 'koleksi'; }   // C114: produk dilebur → varian
    if ((m = h.match(/^q\/([A-Za-z0-9]{4,16})/))) { deep = { q: m[1].toUpperCase() }; return 'penawaran'; }
    if ((m = h.match(/^r\/([A-Za-z0-9_-]{8,})/))) { deep = { rq: m[1] }; return 'customize'; }   // C99: tautan rancangan dari pesan Minta penawaran
    if ((m = h.match(/^info\/([a-z]+)/))) { infoWant = m[1]; return 'info'; }   // #/info/garansi → tab Informasi › Garansi
    if (/^lacak$/.test(h)) { pfDeep = { o: qs.get('o') || '', t: qs.get('t') || '' }; return featOn('profil') ? 'profil' : 'home'; }   // CO-12 halaman Lacak (tautan WhatsApp) = Profil › rincian pesanan
    h = ALIAS[h] || h;
    if (ROUTES.indexOf(h) >= 0 && !featOn(h)) { try { history.replaceState(null, '', location.pathname + location.search + '#/'); } catch (e) {} return 'home'; }   // fitur mati: alamat ikut ke beranda
    return ROUTES.indexOf(h) >= 0 && h !== 'penawaran' ? h : 'home';
  }
  // sumber kunjungan (utm_*, fbclid …): js/track.js — sentuhan pertama + terakhir, 60 hari, kode ref (Ledger Confirmed 1)
  function go(id) {
    if (ROUTES.indexOf(id) < 0 || !featOn(id)) return;
    var h = id === 'home' ? '#/' : id === 'penawaran' ? '#/q/' + (Q.code || '') : '#/' + id;
    if (location.hash !== h && !(id === 'home' && (location.hash === '' || location.hash === '#'))) location.hash = h;
    else open(id);
  }
  // no. 212 (pemilik 22 Des): "saat buka custom, box collection keyframe lagi keluar, baru buka box custom". Laptop: pindah dari satu
  // halaman panel ke halaman panel lain → html.x-swap (x10.css bagian 12) membawa panel kiri keluar ke kiri dan kotak kanan keluar ke
  // kanan; baru sesudah itu halaman baru dibuka dan kotak-kotak masuk lagi. Klik lain selama itu hanya mengganti tujuan.
  // Membuka produk dari daftar (halaman yang sama) dan ponsel tidak berubah.
  var swapT = 0, swapTo = null;
  function swapOpen(to) {
    if (swapT) { swapTo = to; return true; }
    if (!ANIM || isMobile() || current === 'home' || to === 'home' || to === current || !panel.classList.contains('is-open')) return false;
    if (to === 'galeri' && gwUsable() && !html.classList.contains('gw-list')) return false;   // Galeri berjalan menutup panel: gerak tutup biasa
    swapTo = to; html.classList.add('x-swap');
    swapT = setTimeout(function () {
      var t = swapTo; swapT = 0; swapTo = null;
      try { open(t); if (window.X10UI && X10UI.place) X10UI.place(); } finally {   // susunan kanan halaman baru dipasang selagi kotak masih di luar layar
        getComputedStyle(panel).transform;   // isi baru diukur saat panel masih di luar layar, lalu masuk dengan transisi buka v5
        html.classList.remove('x-swap');
      }
    }, 460);
    return true;
  }
  window.addEventListener('hashchange', function () {
    if (!booted) return;
    var to = parseHash();
    // v10 no. 213: pindah dari halaman produk ponsel ke halaman lain — lembar produk keluar dulu, lalu halaman tujuan dibuka
    if (to !== current && isMobile() && window.X10UI && X10UI.pdLeave && X10UI.pdLeave(function () { open(to); })) return;
    if (!swapOpen(to)) open(to);
  });
  function insets() {
    var on = current !== 'home';
    if (isMobile()) {
      html.classList.remove('lay3');
      stageInset = { l: 0, r: 0 };
      // v10 ponsel (GPT 20 Des): bingkai per halaman dari x10.js — Beranda (kartu ↔ bar alat), jendela pratinjau produk, pratinjau Customize
      var xpi = window.X10UI && X10UI.phoneInsets ? X10UI.phoneInsets() : null;
      if (xpi) { if (XW.ok) XW.setInsets(xpi.l, xpi.r, xpi.b, xpi.t); html.style.setProperty('--cx', '0px'); requestAnimationFrame(fitDetail); return; }
      var dkm = document.getElementById('xbar'), dkH = dkm ? dkm.offsetHeight + 8 : 0;   // v10: bar alat panggung di dasar layar (revisi 5)
      var tlm = document.getElementById('rail'), tlB = tlm && tlm.offsetHeight ? tlm.getBoundingClientRect().bottom + 10 : 0;   // v10: navigasi teks di atas panggung (revisi 5)
      var dtm = document.getElementById('detail'), dts = dtm && getComputedStyle(dtm);
      if (dtm && dtm.parentNode === document.body && dts.visibility !== 'hidden' && +dts.opacity > .5 && dtm.offsetHeight) tlB = Math.max(tlB, dtm.getBoundingClientRect().bottom + 10);   // beranda: kotak harga di bawah navigasi (hanya kartu beranda; di lembar produk kotak ini ada di dasar layar)
      if (XW.ok) XW.setInsets(0, 0, (on ? panel.offsetHeight + 24 : 84) + dkH, Math.max(current === 'customize' ? 70 : 128, tlB));   // MOB: kotak harga di atas, lembar panel di bawah, nav = lingkaran (tidak memakan baris)
      html.style.setProperty('--cx', '0px');
      requestAnimationFrame(fitDetail);   // C105: kartu bawah ikut lebar ponsel setelah layar diputar / diubah
      return;
    }
    var lay3 = czlNow() === 3; html.classList.toggle('lay3', lay3);
    var side = on ? panel.offsetWidth + 28 + 24 : isXCol() ? 52 : descEl.offsetWidth + 28 + 24;   // 761–1099 px beranda: kartu di bawah bar, panggung selebar layar
    // v10: tiga kolom (≥ 1200 px) — kotak kanan (rincian + Beli; kotak samping terbuka di atasnya) memakai sisi kanan. Di bawah 1200 px dua kolom seperti v5.
    var x3 = isX3(), xc = isXCol(), pdr = html.classList.contains('x-pdr'), xrEl = document.getElementById('xRight');
    var xrW = x3 && xrEl ? (xc ? (pdr ? 48 + 28 + 24 : 52) : xrEl.offsetWidth + 28 + 24) : 52;   // dilipat: hanya rel Info di kanan
    var l = lay3 ? side : xrW, r = lay3 ? xrW : side;   // layout III: panel / deskripsi di kiri
    if (!on) l = r = Math.max(l, r);   // beranda: produk & kartu harga tepat di tengah layar
    [$('#czPicker'), $('#cbxGrid'), $('#shellEd'), $('#roomAddBox')].forEach(function (pk) {
      if (x3 || !(on && pk && pk.classList.contains('is-on'))) return;   // v10 tiga kolom: kotak pilihan ada di kolom kanan, panggung tidak bergeser
      if (lay3 || html.classList.contains('cz-box3')) l += pk.offsetWidth + 14; else r += pk.offsetWidth + 14;   // layout III: kotak di kanan panel kiri
    });
    stageInset = { l: l, r: r };
    var xb0 = window.X10UI && X10UI.barFrom ? X10UI.barFrom() : null;   // no. 211: letak bar sebelum berubah, untuk gerak geser
    var ed = parseFloat(getComputedStyle(html).getPropertyValue('--edge')) || 28;   // v10: bar bawah (navigasi + alat) selebar panggung, di antara panel kiri dan kotak kanan
    html.style.setProperty('--xbl', Math.round(on ? ed + panel.offsetWidth + 14 : x3 && xrEl && !xc ? ed + xrEl.offsetWidth + 14 : ed) + 'px');   // beranda: bar di tengah, tepat di bawah produk
    html.style.setProperty('--xbr', Math.round(x3 && xrEl ? (xc ? (pdr ? ed + 48 + 12 : ed) : ed + xrEl.offsetWidth + 14) : ed) + 'px');
    if (window.X10UI && X10UI.fitBar) X10UI.fitBar();
    if (window.X10UI && X10UI.barGlide) X10UI.barGlide(xb0);
    var dk = document.getElementById('xbar'), db = dk ? innerHeight - dk.getBoundingClientRect().top + 16 : 84;   // v10: dasar panggung = di atas bar bawah
    if (XW.ok) XW.setInsets(l, r, Math.max(84, Math.round(db)), 84);   // (kiri, kanan, bawah, atas)
    html.style.setProperty('--cx', ((l - r) / 2) + 'px');
    requestAnimationFrame(fitDetail);
  }
  var TOP_PANES = { profil: '#userBtn', tas: '#bagBtn', bayar: '#bagBtn' };   // Ruang & Pengaturan di rail › More   // Pengaturan pindah ke rail › More
  function titleOf(id) { return id === 'home' ? 'Maison XIONCO — Quality shouldn\'t be a luxury' : SECTIONS[id].t + ' — Maison XIONCO'; }
  function open(id) {
    var prev = current;
    current = id;
    html.classList.toggle('is-panel', id !== 'home'); html.dataset.pane = id;
    $$('.rail__item').forEach(function (a) { a.classList.toggle('is-on', a.dataset.key === id || (a.id === 'railMore' && (MORE_KEYS.indexOf(id) >= 0 || (isMobile() && /^(manufaktur|bisnis)$/.test(id))))); });
    $$('.more__item').forEach(function (a) { a.classList.toggle('is-on', a.dataset.moreKey === (id === 'info' ? 'setelan' : id)); });   // Informasi = bagian dari Pengaturan
    $$('.top__ic, .top__bag').forEach(function (b) { b.classList.toggle('is-on', TOP_PANES[id] === '#' + b.id); });
    setDesc(id);
    document.title = titleOf(id);
    // panel
    if (id === 'home' || (id === 'galeri' && gwUsable() && !html.classList.contains('gw-list'))) { panel.classList.remove('is-open'); panel.setAttribute('aria-hidden', 'true'); }
    else {
      panel.classList.add('is-open'); panel.setAttribute('aria-hidden', 'false');
      if (id !== 'bayar') $$('.pane', panel).forEach(function (p) { p.classList.toggle('is-on', p.dataset.pane === id); });
      else if (!$('.pane.is-on', panel)) $('.pane[data-pane="tas"]', panel).classList.add('is-on');   // checkout = overlay; panel tetap menampilkan halaman asal
      var pane = $('.pane[data-pane="' + id + '"]', panel);
      if (ANIM && pane && prev !== id) G.fromTo($$('.pane__scroll:not(.pd) > *', pane).slice(0, 8), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: .9, ease: 'expo.out', stagger: { each: .04, from: 'end' }, delay: prev === 'home' ? .35 : .2, clearProps: 'transform' });
    }
    // panggung
    if (id === 'customize' || id === 'ruang' || id === 'cubix') { /* panggung diatur enter.customize → czStage / enter.ruang / enter.cubix */ }
    else if (id === 'manufaktur') { stageKind = 'map'; if (XW.ok) XW.showMap(); mapDetail(-1); }
    else if (id === 'galeri') { if (gwUsable()) gwEnter(); else showArt(galSel); }
    else {
      if (stageKind === 'map' || stageKind === 'art') showFurniture();
      else if (stageKind === 'cubix') cubixDetail();
      else if (stageKind === 'custom') czDetail();
    }
    if (XW.ok && prev !== id) applyLighting();
    // model 3D cukup besar → mulai diunduh saat koleksi dibuka, agar tampil seketika saat dipilih
    // (Q1) model diunduh saat dipilih; kartu yang terlihat di Koleksi di-prefetch pelan saat idle — lihat pfObserve()
    if (XW.ok) XW.setRoom(id);
    if (enter[id]) enter[id](prev);
    if (prev !== id && leave[prev]) leave[prev](id);
    insets(); detailMode();
    if (deep && deep.p) { var dp = deep; deep = null; deepProduct(dp); }
  }
  // varian dari tautan: cocokkan kunci, label (huruf kecil, tanda → '-'), "grup-label", atau nomor urut
  var slug = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  function pickIdx(list, want) {
    if (want == null || want === '' || !list || !list.length) return -1;
    var w = slug(want);
    for (var i = 0; i < list.length; i++) { var x = list[i]; if (slug(x.key) === w || slug(x.label) === w || slug((x.group || '') + ' ' + x.label) === w) return i; }
    return /^\d+$/.test(want) && +want < list.length ? +want : -1;
  }
  function deepProduct(d) {
    var p = byId[d.p];
    if (!p) { notice(T('Produk dari tautan tidak ditemukan')); return; }
    var vi = pickIdx(p.variants, d.v);
    if (vi >= 0) { var v = p.variants[vi], si = pickIdx(v.subs, d.s); vsel[p.id] = { v: vi, s: si >= 0 ? si : subDef(v), touched: true }; }
    openProduct(p);
  }
  var enter = {}, leave = {};
  /* INFORMASI (27 Okt): Tentang · Garansi · Pengembalian · Privasi · Syarat — satu bagian tampil; alamat #/info/<bagian>
     (tautan di Kontak & Pengaturan; 28 Okt tidak lagi di rel). Ganti bagian tidak membuka ulang panel: alamat diganti tanpa riwayat baru. */
  var INFO = ['tentang', 'garansi', 'pengembalian', 'privasi', 'syarat'], infoCur = 'tentang';
  function infoShow(k, push) {
    if (INFO.indexOf(k) < 0) k = 'tentang';
    infoCur = k;
    $$('#infoTabs [data-info]').forEach(function (b) { var on = b.dataset.info === k; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $$('[data-info-doc]').forEach(function (d) { d.hidden = d.dataset.infoDoc !== k; });
    if (push) { try { history.replaceState(null, '', location.pathname + location.search + '#/info/' + k); } catch (e) {} }
  }
  enter.info = function () { infoShow(infoWant || infoCur); infoWant = null; };
  $('#infoTabs') && $('#infoTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-info]'); if (!b) return;
    infoShow(b.dataset.info, true);
    var s = b.closest('.pane__scroll'); if (s) s.scrollTop = 0;
  });
  /* ---------- PENAWARAN HARGA KHUSUS (#/q/KODE)
     Harga khusus dikunci di server: situs hanya meminta data dengan kode; saat bayar, server yang menghitung tagihan. */
  var XAPI = window.XV_API || '/api/';   // nanti: alamat server sungguhan
  var Q = { code: null, data: null, err: null };
  function qFetch(path, opt) {
    return fetch(XAPI + path, Object.assign({ cache: 'no-store' }, opt || {}))
      .then(function (r) { return r.json().then(function (j) { return j; }, function () { return { ok: false, error: T('Server penawaran belum tersedia') }; }); },
        function () { return { ok: false, error: T('Server penawaran belum tersedia') }; });
  }
  enter.penawaran = function () {
    var code = deep && deep.q || Q.code; deep = null;
    if (!code) { go('home'); return; }
    if (Q.code === code && Q.data) { qRender(); qStage(); return; }
    Q.code = code; Q.data = null; Q.err = null; qRender();
    qFetch('pub/q/' + encodeURIComponent(code)).then(function (r) {
      if (Q.code !== code) return;
      if (!r || !r.ok) { Q.err = r && r.error || T('Penawaran tidak dapat dibuka'); qRender(); return; }
      Q.data = r.quote; qRender(); if (current === 'penawaran') qStage();
    });
  };
  function qUnitNormal(q) { return q.normal || 0; }
  function qRender() {
    var box = $('#qBody'); if (!box) return;
    var q = Q.data;
    $('#qT').textContent = q ? q.title : Q.err ? T('Penawaran tidak tersedia') : T('Memuat penawaran…');
    if (!q) {
      box.innerHTML = Q.err ? '<div class="card"><p class="txt" style="margin-bottom:14px">' + esc(Q.err) + '.</p><p class="txt" style="margin-bottom:14px">' + T('Kode') + ': <b>' + esc(Q.code || '') + '</b></p>' +
        '<a class="btn btn--gold btn--full" href="' + wa(T('Halo XIONCO, saya ingin menanyakan penawaran dengan kode {c}.', { c: Q.code || '' })) + '" target="_blank" rel="noopener"><svg><use href="#i-wa"/></svg><span>' + T('Tanya via WhatsApp') + '</span></a></div>'
        : '<p class="txt">' + T('Memeriksa kode penawaran…') + '</p>';
      return;
    }
    var qty = q.qty || 1, total = q.price * qty, norm = qUnitNormal(q) * qty, save = norm > total ? Math.round((1 - total / norm) * 100) : 0;
    var left = q.expires ? Math.max(0, Math.ceil((q.expires - Date.now()) / 864e5)) : null;
    box.innerHTML = '<p class="eyebrow" style="margin-bottom:10px">' + T('Kode') + ' · ' + esc(q.code) + '</p>' +
      (q.sub ? '<p class="txt" style="margin-bottom:16px">' + esc(q.sub) + '</p>' : '') +
      '<dl class="kv" style="margin-bottom:18px">' +
      '<dt>' + T('Jumlah') + '</dt><dd>' + qty + '</dd>' +
      (norm > total ? '<dt>' + T('Harga normal') + '</dt><dd><s>' + rupiah(norm) + '</s></dd>' : '') +
      '<dt>' + T('Harga khusus') + '</dt><dd class="price">' + rupiah(total) + '</dd>' +
      // v10 (pemilik 20 Des "save ga usah tulis"; GPT: tanpa SAVE xx% di semua layar): persen hemat tidak ditulis

      (q.expires ? '<dt>' + T('Berlaku sampai') + '</dt><dd>' + dateText(q.expires) + (left != null ? ' · ' + T('{n} hari lagi', { n: left }) : '') + '</dd>' : '') + '</dl>' +
      (q.note ? '<div class="card" style="margin-bottom:18px"><p class="sh"><span>' + T('Catatan dari XIONCO') + '</span></p><p class="txt">' + esc(q.note).replace(/\n/g, '<br>') + '</p></div>' : '') +
      '<button class="btn btn--gold btn--full" type="button" data-q-pay><svg><use href="#i-card"/></svg><span>' + T('Bayar sekarang') + '</span></button>' +
      '<a class="btn btn--line btn--full" style="margin-top:10px" href="' + wa(T('Halo XIONCO, saya ingin menanyakan penawaran {c} ({t}).', { c: q.code, t: q.title })) + '" target="_blank" rel="noopener"><svg><use href="#i-wa"/></svg><span>' + T('Tanya via WhatsApp') + '</span></a>' +
      '<p class="note" style="margin-top:14px">' + T('Harga khusus dikunci di server dan hanya berlaku untuk kode ini.') + '</p>';
  }
  function qEntry() {
    var q = Q.data; if (!q) return null;
    return { type: 'quote', id: 'q-' + q.code, code: q.code, kind: q.kind, title: q.title, sub: q.sub, img: q.img, price: q.price, q: q.qty || 1, cfg: q.cfg, pid: q.pid, v: q.v, s: q.s };
  }
  function qStage() {
    var q = Q.data; if (!q || !XW.ok) return;
    if (q.kind === 'produk' && byId[q.pid]) {
      var p = byId[q.pid], vi = pickIdx(p.variants, q.v);
      if (vi >= 0) { var v = p.variants[vi], si = pickIdx(v.subs, q.s); vsel[p.id] = { v: vi, s: si >= 0 ? si : subDef(v), touched: true }; }
      stageKind = 'product'; furniture = { kind: 'product', p: p }; stageShow(p);
    } else if (q.cfg && window.XC) { stageKind = 'custom'; XW.showCustom(XC.normalize(JSON.parse(JSON.stringify(q.cfg)))); }
    qDetail();
  }
  function qDetail() {
    var q = Q.data; if (!q) return;
    setDetail({ name: q.title, sub: q.sub, cols: [[T('Kode'), q.code], [T('Berlaku sampai'), q.expires ? dateText(q.expires) : '—']], priceK: T('Harga khusus'), price: rupiah(q.price * (q.qty || 1)), was: q.normal > q.price ? rupiah(q.normal * (q.qty || 1)) : '',
      act: { t: T('Bayar'), icon: 'i-card', fn: function () { var e = qEntry(); if (e) openPay([e], 'penawaran'); } } });
  }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-q-pay]')) { var en = qEntry(); if (en) openPay([en], 'penawaran'); } });
  leave.penawaran = function (to) { if (OWN_STAGE.indexOf(to) < 0 && to !== 'bayar') showFurniture(); };
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]');
    if (!g) return;
    e.preventDefault();
    var id = g.dataset.go;
    if (id === current && id !== 'home') id = 'home';    // klik lagi = tutup panel
    go(id);
  });
  window.addEventListener('resize', function () { insets(); });

  /* ======================================================================
     Panggung: ketuk objek → kembali ke halamannya · zoom → tombol recenter
     ====================================================================== */
  XW.onPick = function (kind) {
    if ((kind === 'product' || kind === 'model') && furniture.kind === 'product') openProduct(furniture.p);
    else if (kind === 'custom' && current !== 'customize') go('customize');
    else if (kind === 'cubix' && current !== 'customize') openCustomize({ id: 'cubix' });
    else if (kind === 'art' && current !== 'galeri') go('galeri');
  };
  var recBtn = $('#recenter');
  XW.onView = function (off) { recBtn.classList.toggle('is-on', !!off); };
  recBtn.addEventListener('click', function () { if (XW.recenter) XW.recenter(); });

  /* ======================================================================
     KOLEKSI
     ====================================================================== */
  var ID_CAT = { seats: 'kursi sofa tempat duduk ottoman', tables: 'meja', bedframe: 'ranjang kasur tempat tidur dipan', cabinet: 'lemari kabinet rak penyimpanan', lighting: 'lampu cahaya penerangan', decor: 'dekorasi aksesori cermin bantal', smart: 'listrik stopkontak saklar colokan pintar' };
  var ID_TYPE = [[/chair/, 'kursi'], [/desk|workstation/, 'meja kerja kantor'], [/coffee table/, 'meja kopi meja tamu'], [/dining/, 'makan'], [/side table|nightstand/, 'meja samping nakas'], [/light|lamp/, 'lampu'], [/shelf/, 'rak'], [/wardrobe/, 'lemari pakaian'], [/kitchenette/, 'dapur kitchen set'], [/towel/, 'handuk kamar mandi'], [/slat|panel/, 'panel dinding'], [/bed/, 'ranjang tempat tidur'], [/socket|outlet|switch/, 'stopkontak saklar']];
  function indexProducts() {
    XV.PRODUCTS.forEach(function (p) {
      var t = (p.type || '').toLowerCase();
      var vs = (p.variants || []).map(function (v) { return v.label + ' ' + (v.fabric || ''); }).join(' ');
      p._q = [p.name, t, p.cat, catLabel(p.cat), katsOf(p).join(' '), ID_CAT[p.cat] || '', p.shopName || '', vs].concat(ID_TYPE.filter(function (r) { return r[0].test(t); }).map(function (r) { return r[1]; })).join(' ').toLowerCase();
    });
  }
  indexProducts();
  var kCat = 'all', kSub = '', kList = [], kI = -1, kQty = 1, kReady = false;
  var grid = $('#kGrid'), kSearch = $('#kSearch'), pd = $('#pd');
  /* kotak Filter: kartu bergambar kategori xionco.shop + jumlah produk; Sofa punya jenis jumlah dudukan */
  var fltBox = $('#kFltBox'), fltBtn = $('#kFlt');
  function fCard(attr, on, label, img, n) {
    return '<button type="button" class="kfc' + (on ? ' is-on' : '') + '" ' + attr + (n ? '' : ' disabled') + '><span class="kfc__i">' + (img ? '<i class="kfc__m" style="--m:url(\'' + esc(img) + '\')"></i>' : '') + '</span>' +
      '<span class="kfc__l">' + esc(T(label)) + '</span><em>' + n + '</em></button>';
  }
  function renderCats() {
    var all = XV.PRODUCTS, body = $('#kFltBody');
    var h = '<p class="og__h"><span>' + T('Kategori') + '</span><b>' + esc(kCat === 'all' ? T('Semua') : T(kCat)) + '</b></p><div class="kfg">' +
      fCard('data-fc="all"', kCat === 'all', 'Semua', katImg('all'), all.length) +
      KATS.map(function (k) { return fCard('data-fc="' + k[0] + '"', kCat === k[0], k[0], katImg(k[1]), all.filter(function (p) { return inKat(p, k[0], ''); }).length); }).join('') + '</div>';
    if (kCat === 'Sofa') {
      var sofa = all.filter(function (p) { return inKat(p, 'Sofa', ''); });
      h += '<p class="og__h og__h--sub"><span>' + T('Jumlah dudukan') + '</span><b>' + esc(kSub ? T((SOFA_SUB.filter(function (r) { return r[0] === kSub; })[0] || [0, ''])[1]) : T('Semua')) + '</b></p><div class="kfg">' +
        SOFA_SUB.map(function (r) { var l = sofa.filter(function (p) { return subOk(p, r[0]); }), ph = l.filter(function (p) { return p.img; }).sort(function (a, b) { return (b.sold || 0) - (a.sold || 0); })[0]; return fCard('data-fs="' + r[0] + '"', kSub === r[0], r[1], katImg('sub-' + r[0]), l.length); }).join('') + '</div>';
    }
    if (body && fltBox.classList.contains('is-on')) body.innerHTML = h;   // kotak tertutup: gambar belum diunduh
    var n = (kCat !== 'all' ? 1 : 0) + (kSub ? 1 : 0), parts = [];
    $('#kFltN').textContent = n || ''; fltBtn.classList.toggle('is-act', !!n);
    if (kCat !== 'all') parts.push(T(kCat));
    if (kSub) parts.push(T((SOFA_SUB.filter(function (r) { return r[0] === kSub; })[0] || [0, ''])[1]));
    var act = $('#kAct'); act.hidden = !parts.length;
    act.innerHTML = parts.length ? '<span>' + esc(parts.join(' · ')) + '</span><button type="button" data-fclear aria-label="' + esc(T('Hapus filter')) + '"><svg><use href="#i-close"/></svg></button>' : '';
  }
  function fltPlace() {
    if (!fltBox.classList.contains('is-on')) return;
    var pr = panel.getBoundingClientRect();
    fltBox.style.top = pr.top + 'px'; fltBox.style.maxHeight = pr.height + 'px';
    if (isMobile()) { fltBox.style.left = pr.left + 'px'; fltBox.style.width = pr.width + 'px'; return; }
    fltBox.style.width = '';
    fltBox.style.left = (html.classList.contains('lay3') ? pr.right + 14 : pr.left - 14 - fltBox.offsetWidth) + 'px';
  }
  function fltOpen(on) {
    fltBox.classList.toggle('is-on', !!on); fltBox.setAttribute('aria-hidden', on ? 'false' : 'true');
    fltBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); fltBtn.classList.toggle('is-on', !!on);
    if (on) renderCats();
    fltPlace();
  }
  function setKat(cat, sub) { kCat = cat; kSub = sub || ''; renderGrid(); renderCats(); fltPlace(); }
  fltBtn.addEventListener('click', function (e) { e.stopPropagation(); fltOpen(!fltBox.classList.contains('is-on')); });
  fltBox.addEventListener('click', function (e) {
    var c = e.target.closest('[data-fc]'), sb = e.target.closest('[data-fs]');
    if (c) setKat(c.dataset.fc === kCat && kCat !== 'all' ? 'all' : c.dataset.fc);
    else if (sb) setKat(kCat, sb.dataset.fs === kSub ? '' : sb.dataset.fs);
  });
  $('#kFltReset').addEventListener('click', function () { setKat('all'); });
  $('#kAct').addEventListener('click', function (e) { if (e.target.closest('[data-fclear]')) setKat('all'); });
  document.addEventListener('pointerdown', function (e) { if (fltBox.classList.contains('is-on') && !fltBox.contains(e.target) && !fltBtn.contains(e.target)) fltOpen(false); });
  addEventListener('resize', fltPlace);
  renderCats();
  function renderGrid() {
    var q = kSearch.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    kList = XV.PRODUCTS.filter(function (p) { return inKat(p, kCat, kSub) && q.every(function (w) { return p._q.indexOf(w) >= 0; }); });
    var selId = furniture.kind === 'product' ? furniture.p.id : furniture.kind === 'cubix' ? 'cubix' : null;
    grid.innerHTML = kList.map(function (p, i) {
      var dots = '';   // UP3 (24 Okt): baris swatch mini di kartu katalog dihapus atas permintaan pemilik — warna dipilih di panel produkarna, sisanya "+n"
      return '<button class="tile' + (p.id === selId ? ' is-on' : '') + '" type="button" data-i="' + i + '">' +
        '<span class="tile__img">' + thumbImg(p) + '</span>' +
        '<span class="tile__n">' + esc(p.name) + '</span><span class="tile__t">' + esc(p.type) + '</span>' +
        '<span class="tile__p"><b>' + nbIdr(priceText(p)) + '</b>' + (p.was ? '<s>' + nbIdr(rupiah(p.was)) + '</s>' : '') + '</span>' +   // v10: "IDR" dan angka tidak terpisah baris
        (dots ? '<span class="tile__v">' + dots + '</span>' : '') + '</button>';
    }).join('');
    cutThumbs(grid);
    $('#kEmpty').classList.toggle('is-on', !kList.length);
    pfObserve();
    $('#kCount').textContent = kList.length;
  }
  /* ---------- prefetch model (Q1): kartu Koleksi yang terlihat ≥ 0,7 dtk / disorot → antre, maks 2 unduhan sekaligus, saat browser idle.
     Tidak jalan bila hemat data aktif atau Grafis = Ringan. */
  var pfQ = [], pfBusy = 0, pfSeen = {}, pfIO = null;
  function pfOk() { return XW.ok && XW.preloadModel && !SAVE_DATA && gfxNow() !== 'lite'; }
  function pfUrl(p) { var m = p && modelOf(p, cur(p)); return m ? src(m) : ''; }
  function pfAdd(u, front) { if (!u || pfSeen[u] || !pfOk()) return; pfSeen[u] = 1; if (front) pfQ.unshift(u); else pfQ.push(u); pfPump(); }
  function pfPump() {
    if (pfBusy >= 2 || !pfQ.length) return;
    pfBusy++;
    (window.requestIdleCallback || function (f) { return setTimeout(f, 250); })(function () {
      var u = pfQ.shift(), done = function () { pfBusy--; pfPump(); };
      if (!u) { done(); return; }
      var pr = XW.preloadModel(u); if (pr && pr.then) pr.then(done, done); else done();
    }, { timeout: 2500 });
    pfPump();
  }
  function pfObserve() {
    if (!pfOk() || !('IntersectionObserver' in window)) return;
    if (pfIO) pfIO.disconnect();
    pfIO = new IntersectionObserver(function (es) {
      es.forEach(function (en) { var t = en.target; clearTimeout(t._pf); if (en.isIntersecting) t._pf = setTimeout(function () { pfAdd(pfUrl(kList[+t.dataset.i])); }, 700); });
    }, { root: $('#kolList'), threshold: .6 });
    $$('.tile', grid).forEach(function (t) { pfIO.observe(t); });
  }
  grid.addEventListener('pointerover', function (e) { var t = e.target.closest('.tile'); if (t) pfAdd(pfUrl(kList[+t.dataset.i]), true); });
  var sT = 0;
  kSearch.addEventListener('input', function () { clearTimeout(sT); sT = setTimeout(renderGrid, 120); });
  // cari & filter menempel: pita solid di atasnya saat menempel
  var kBar = $('#kBar'), kol = $('#kolList');
  kol.addEventListener('scroll', function () { kBar.classList.toggle('is-stuck', kBar.getBoundingClientRect().top - kol.getBoundingClientRect().top <= (isMobile() ? 65 : 2)); }, { passive: true });   // C133.13: desktop menempel di paling atas (tanpa pita)
  grid.addEventListener('click', function (e) { var t = e.target.closest('.tile'); if (t) pick(+t.dataset.i); });
  // C106: alamat & judul tab ikut produk yang dibuka (tautan bisa dibagikan); replaceState → tidak memicu hashchange
  function pdUrl(p) { try { history.replaceState(null, '', location.pathname + location.search + (p ? '#/p/' + p.id : '#/koleksi')); } catch (e) {} document.title = p ? p.name + ' — Maison XIONCO' : titleOf('koleksi'); }
  /* C136.5 (pemilik, 18 Nov): ganti produk ‹ › (tombol, panah keyboard, geser nama) memakai transisi searah — produk berikutnya
     masuk dari kanan, sebelumnya dari kiri; urutan naik bawah → atas; klik cepat memotong transisi yang berjalan (tidak antre). */
  var pdDir = 0;
  function pdSwEls() { return [$('.pd__head', pd)].concat($$('.pdp:not([hidden]) > *:not([hidden])').slice(0, 5)); }
  function pick(i, dir) {
    kI = (i + kList.length) % kList.length;
    var p = kList[kI];
    advOpen(false); rvxClose();
    showProduct(p);
    $$('.tile', grid).forEach(function (t, k) { t.classList.toggle('is-on', k === kI); });
    pdDir = dir || 0;
    fillPd(p, true);
    pdDir = 0;
    pd.classList.add('is-on'); pd.setAttribute('aria-hidden', 'false'); pd.scrollTop = 0; detailMode(); pdUrl(p);
  }
  function pickStep(d, btn) {
    pick(kI + d, d);
    var s = btn && $('svg', btn);   // umpan balik tekan: panah terdorong 3 px ke arahnya
    if (ANIM && s && s.animate) s.animate([{ transform: 'translateX(' + d * 3 + 'px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
  // buka halaman produk dari mana saja (mis. mengetuk objek di panggung, item di tas)
  window.X10 = { advOpen: function (m) { advOpen(m); }, insets: function () { insets(); }, fitDetail: function () { fitDetail(); }, czReserve: function () { czReserve(); }, product: function () { return pd.classList.contains('is-on') ? kList[kI] : null; }, current: function () { return current; }, setPdTab: function (t) { setPdTab(t); }, pdTab: function () { return pdTab; }, czRender: function (k) { czRender(k); },
    // v10 ponsel (GPT 20 Des, B.4): pemilih kategori Koleksi memakai data & penyaring yang sama dengan kotak Filter
    kats: function () { var all = XV.PRODUCTS; return { cat: kCat, list: [['all', T('Semua karya'), all.length]].concat(KATS.map(function (k) { return [k[0], T(k[0]), all.filter(function (p) { return inKat(p, k[0], ''); }).length]; })) }; },
    setKat: function (c) { setKat(c || 'all'); },
    // kartu beranda ponsel: barang di panggung (produk → halaman produknya; CUBIX → konfigurator CUBIX)
    stageId: function () { return furniture.kind === 'product' && furniture.p ? furniture.p.id : furniture.kind === 'cubix' ? 'cubix' : null; } };
  window.XVOpen = function (id) { var p = byId[id]; if (p) openProduct(p); return !!p; };   // dipakai skrip uji & tautan langsung
  function openProduct(p) {
    if (!kReady) { kReady = true; renderGrid(); }
    var i = kList.indexOf(p);
    if (i < 0) { kCat = 'all'; kSub = ''; kSearch.value = ''; renderGrid(); renderCats(); i = kList.indexOf(p); }
    if (i < 0) return;
    kI = i;
    if (current !== 'koleksi') go('koleksi');
    if (!(furniture.kind === 'product' && furniture.p === p)) showProduct(p);
    if (!pd.classList.contains('is-on') || pd.dataset.pid !== p.id) { fillPd(p, true); pd.scrollTop = 0; xt('ViewContent', { ids: [p.id], value: p.price || undefined, name: p.name }); }
    pd.classList.add('is-on'); pd.setAttribute('aria-hidden', 'false'); detailMode(); pdUrl(p);
    $$('.tile', grid).forEach(function (t, k) { t.classList.toggle('is-on', k === kI); });
  }
  function fillPd(p, anim) {
    if (pcz && pcz.pid !== p.id) pcz = null;
    if (window.svSyncLater) svSyncLater(p);
    var c = pcCur(p, cur(p)), disc = c.was && c.price ? Math.round((1 - c.price / c.was) * 100) : 0;
    pd.dataset.pid = p.id;
    $('#pdType').textContent = pdTypeLine(p);   // C132: "Sofa - 3 Seater"
    $('#pdName').textContent = pdNameLine(p);   // C132: "GUISE SIGNATURE - 3 SEATER" … "26 Sold" di kanan
    pdSoldSet(p);
    // v10 (GPT 20 Des, C.5 / D.5): "Harga hanya boleh tampil satu kali. Hilangkan harga duplikat dari bagian atas serta tulisan SAVE xx%."
    // Harga ada di kotak Beli (rincian bawah); baris harga di Selection hanya tampil bila tidak ada harga (pesan penawaran / rel KIT).
    $('#pdPrice').innerHTML = c.price ? '' : '<b>' + T(p.id === KIT_ID ? 'Pilih rel atau soket' : 'Melalui penawaran') + '</b>';
    $('#pdPrice').hidden = !!c.price;
    renderVariants(p);
    renderPhoto(p, c);
    renderInfo(p, c, anim);
    var canBuy = !!c.price && p.id !== 'cubix';
    $('#pdFoot').style.display = canBuy ? '' : 'none';
    $('#pdCustom').style.display = !p.model && (p.customizable || p.id === 'cubix') ? '' : 'none';   // model asli: dimensi langsung di kotak Advance
    $('#pdCustomE').textContent = T('Rancang di Customize');
    $('#pdCfg').hidden = !(p.series === 'cubix' || p.id === 'cubix');
    $('#pdActs').hidden = p.id === KIT_ID; if (p.id === KIT_ID) advOpen(false);   // C77: VAZRA Power Track tanpa Advance
    pcRender();
    kQty = 1; $('#pdQty').textContent = 1;
    $('#pdWa').href = wa(T('Halo XIONCO, saya ingin tahu lebih lanjut tentang {name} ({type}).', { name: p.name, type: p.type + (c.label ? ' · ' + c.label : '') }));
    $('#pdWaText').textContent = c.price ? T('Tanya') : T('Tanya harga');
    $('#pdN').textContent = String(kI + 1).padStart(2, '0') + ' / ' + kList.length;
    if (anim) { pdRvCount(p); pdRvRender(p); pdRlRender(p); }
    if (ANIM && anim && pdDir) {   // C136.5: ganti produk ‹ › — isi masuk searah tombol, bawah → atas; nomor "03 / 109" ikut bergeser
      G.killTweensOf(pdSwEls());
      G.fromTo(pdSwEls(), { opacity: 0, x: 28 * pdDir }, { opacity: 1, x: 0, duration: .6, ease: 'expo.out', stagger: { each: .035, from: 'end' }, overwrite: true, clearProps: 'transform' });
      G.fromTo('#pdN', { opacity: 0, x: 8 * pdDir }, { opacity: 1, x: 0, duration: .45, ease: 'expo.out', overwrite: true, clearProps: 'transform' });
    } else if (ANIM && anim) G.fromTo([$('#pdTabs'), $('.pd__head', pd)].concat($$('.pdp:not([hidden]) > *:not([hidden])').slice(0, 5)), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .7, ease: 'expo.out', stagger: { each: .04, from: 'end' }, clearProps: 'transform' });
  }
  /* C132 (pemilik, 17 Nov): baris 1 = jenis produk "Sofa - 3 Seater"; baris 2 = nama + ukuran/model dari jenis ("GUISE SIGNATURE - 3 SEATER") */
  var tCase = function (s) { return String(s || '').replace(/(^|[\s\-\/(])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); };
  function pdTypeParts(p) { return String(p.type || '').split(/\s+·\s+/).filter(Boolean); }
  function pdTypeLine(p) {
    var cat = T(katsOf(p)[0] || ''), parts = pdTypeParts(p), a = (parts[0] || '').toLowerCase(), c = cat.toLowerCase();
    if (cat && (!a || (a.indexOf(c) < 0 && c.indexOf(a) < 0))) parts.unshift(cat);   // "Platform bed" sudah memuat "Bed"
    return tCase(parts.join(' - '));
  }
  function pdNameLine(p) {
    var seg = pdTypeParts(p).filter(function (x) { return /\d/.test(x); })[0];
    return seg && String(p.name).toLowerCase().indexOf(seg.toLowerCase()) < 0 ? p.name + ' - ' + seg : p.name;
  }
  /* C139.1 (aturan "tanpa pergeseran saat memilih"): tinggi kotak varian dipesan untuk isi terbesar yang bisa muncul di grid itu —
     nama 2 baris + baris kecil (kode Elite atau "+Rp" kotak terpilih) — diukur dari lebar kotak sebenarnya, termasuk warna Elite
     yang bisa masuk ke grid utama dari Advance. Dulu di HP (kotak 98 px) "Pet Friendly" / "Peach Skin" terpilih: 46 → 55 px. */
  var czRvIn = null, czCv = null;
  function czReserve() {
    czCv = czCv || document.createElement('canvas').getContext('2d');
    $$('#pdVar .og--v, #pdAdvVar .og--v').forEach(function (g) {
      var bs = $$('.cz-o', g), b0 = bs[0], sp = b0 && b0.querySelector('.cz-o__t > span');
      if (!sp || !b0.clientWidth) return;
      var cs = getComputedStyle(b0), ss = getComputedStyle(sp), tg = parseFloat(getComputedStyle(b0.querySelector('.cz-o__t')).rowGap) || 0, sw = b0.querySelector('.cz-o__c');
      var col = b0.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (sw ? sw.offsetWidth + (parseFloat(cs.columnGap) || 0) : 0);
      var lh = parseFloat(ss.lineHeight), smEl = $('#pdVar .cz-o__n, #pdVar .cz-o__d, #pdAdvVar .cz-o__n'), smH = smEl ? smEl.offsetHeight : 9;
      var edge = b0.offsetHeight - b0.clientHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), swH = sw ? sw.offsetHeight : 0;
      czCv.font = ss.fontWeight + ' ' + ss.fontSize + ' ' + ss.fontFamily; try { czCv.letterSpacing = ss.letterSpacing; } catch (e) {}
      var hOf = function (name, small) { var ln = czCv.measureText(name).width > col + .5 ? 2 : 1; return edge + Math.max(swH, ln * lh + (small ? tg + smH : 0)); };
      var need = 0;
      bs.forEach(function (b) { var s = b.querySelector('.cz-o__t > span'); if (s) need = Math.max(need, hOf(s.textContent, !!b.querySelector('.cz-o__n, .cz-o__d') || /\+Rp/.test(b.dataset.peek || ''))); });
      if (czRvIn && g.closest('#pdVar')) czRvIn.forEach(function (n) { need = Math.max(need, hOf(vDisp(n), true)); });
      g.style.setProperty('--cz-h', Math.ceil(need) + 'px');
    });
  }
  addEventListener('resize', function () { if (pd.classList.contains('is-on')) czReserve(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { czReserve(); });
  /* label pilihan varian: kode koleksi (EC01, EL04 …) jadi baris kecil di atas nama — nama tidak pernah dipotong "…" */
  /* 31 Okt (C85, pemilik): varian berpasangan "X" / "Tanpa X" (VERK: Laci / Tanpa Laci) ditulis sebagai SATU kotak centang X —
     dicentang = dengan X (kabinet laci), tidak dicentang = tanpa X. Harga tambahan selalu tampil (ukuran kotak tidak berubah). */
  function vToggle(vs) {
    if (!vs || vs.length !== 2) return null;
    for (var i = 0; i < 2; i++) { var o = vs[1 - i].label || '', m = /^tanpa\s+(.+)$/i.exec(o); if (m && m[1].trim().toLowerCase() === String(vs[i].label || '').trim().toLowerCase()) return { on: i, off: 1 - i }; }
    return null;
  }
  // C106: singkatan warna dari xionco.shop ditulis lengkap di tampilan (data & kunci varian tetap)
  var VN = { 'D. Grey': 'Dark Grey', 'L. Grey': 'Light Grey', 'L-Grey': 'Light Grey' };
  function vDisp(label) { return String(label || '').replace(/(^|\s)(D\. Grey|L\. Grey|L-Grey)$/, function (m, sp, x) { return sp + VN[x]; }); }
  function vName(label, extra) {
    var m = /^([A-Z]{1,3}\d{1,3}[A-Z]?)\s+(.+)$/.exec(label || ''), code = m ? m[1] : '', name = vDisp(m ? m[2] : label);
    /* C139.1: kotak berkode (Elite EC05 …) yang dipilih — "+Rp" menggantikan baris kode (kode tetap di judul "Elite fabric · EC05 Pacific"),
       jadi kotak tetap 2 baris: memilih tidak mengubah tinggi kotak (dulu 46 → 54 px, baris grid ikut turun) */
    if (code && extra) return '<span class="cz-o__t"><em class="cz-o__d">' + extra + '</em><span>' + esc(name) + '</span></span>';
    return '<span class="cz-o__t">' + (code ? '<small class="cz-o__n">' + esc(code) + '</small>' : '') + '<span>' + esc(name) + '</span>' + (extra ? '<em class="cz-o__d">' + extra + '</em>' : '') + '</span>';
  }
  /* UP4 · urutan cakram bergradasi (pemilik: "warna samping harus aman ke samping"):
     1) netral (abu): hitam → abu tua → abu muda → putih
     2) netral hangat (krem, beige, cokelat): terang → gelap, menyambung dari putih
     3) berwarna: urut rona merah → oranye → kuning/zaitun → hijau → toska → biru → ungu; rona berdekatan (≤ 20°) satu kelompok, gelap → terang
     Pilihan tanpa warna ("Seperti foto") tetap di depan. Mengembalikan indeks terurut. */
  function swOrder(idx, hexOf) {
    var info = function (i) {
      var h = hexOf(i); if (!h || !/^#?[0-9a-f]{6}$/i.test(h)) return null;
      h = h.replace('#', ''); var r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn, hue = 0;
      if (c > 0) hue = mx === r ? 60 * (((g - b) / c) % 6) : mx === g ? 60 * ((b - r) / c + 2) : 60 * ((r - g) / c + 4);
      if (hue < 0) hue += 360; if (hue >= 340) hue -= 360;   // merah tua (ruby) di awal rona
      var lin = function (u) { return u <= .04045 ? u / 12.92 : Math.pow((u + .055) / 1.055, 2.4); }, lum = .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
      var fam = c < .08 ? 0 : (hue >= 12 && hue <= 60 && (c < .26 || lum > .55 && c < .4 || lum > .3 && c < .34)) ? 1 : 2;   // krem terang jenuh (Custard) & kayu terang (Oak) tetap di kelompok krem/cokelat   // krem terang yang lebih jenuh (Custard) tetap di kelompok krem
      return { i: i, fam: fam, hue: hue, lum: lum };
    };
    var none = [], A = [], W = [], C = [];
    idx.forEach(function (i) { var o = info(i); if (!o) none.push(i); else (o.fam === 0 ? A : o.fam === 1 ? W : C).push(o); });
    A.sort(function (a, b) { return a.lum - b.lum; });
    W.sort(function (a, b) { return b.lum - a.lum; });
    C.sort(function (a, b) { return a.hue - b.hue; });
    var runs = [], run = [];
    C.forEach(function (o, k) { if (k && o.hue - C[k - 1].hue > 20) { runs.push(run); run = []; } run.push(o); }); if (run.length) runs.push(run);
    // tiap kelompok rona memilih arah (gelap→terang atau terang→gelap) yang paling menyambung dengan warna sebelumnya
    var prev = W.length ? W[W.length - 1].lum : A.length ? A[A.length - 1].lum : 0, Cs = [];
    runs.forEach(function (rn) {
      rn.sort(function (a, b) { return a.lum - b.lum; });
      if (Math.abs(rn[0].lum - prev) > Math.abs(rn[rn.length - 1].lum - prev)) rn.reverse();
      Cs = Cs.concat(rn); prev = rn[rn.length - 1].lum;
    });
    return none.concat(A.map(function (o) { return o.i; }), W.map(function (o) { return o.i; }), Cs.map(function (o) { return o.i; }));
  }
  function renderKit(p) {
    var k = kitOf(p), V = kitVs(p), c = kitCur(p, k), box = $('#pdVar');
    var rb = function (r, lab) { return '<button type="button" class="cz-o' + (k.rail === r ? ' is-on' : '') + '" data-kr="' + r + '" title="' + esc(lab) + '"><span class="cz-o__t"><span>' + esc(lab) + '</span></span></button>'; };
    var row = function (id, lab, v) { var n = c.kit[id]; return '<div class="kit__r"><span class="kit__l">' + esc(lab) + (v.price ? '<em>Rp ' + short(v.price) + ' / ' + T('soket') + '</em>' : '') + '</span>' +
      '<div class="qty"><button type="button" data-kd="' + id + ':-1" aria-label="' + esc(T('Kurangi') + ' ' + lab) + '"' + (n <= 0 ? ' disabled' : '') + '><svg><use href="#i-minus"/></svg></button>' +
      '<input type="number" inputmode="numeric" min="0" max="' + KIT_MAX + '" step="1" value="' + n + '" data-ki="' + id + '" aria-label="' + esc(T('Jumlah') + ' ' + lab) + '">' +
      '<button type="button" data-kd="' + id + ':1" aria-label="' + esc(T('Tambah') + ' ' + lab) + '"' + (n >= KIT_MAX ? ' disabled' : '') + '><svg><use href="#i-plus"/></svg></button></div></div>'; };
    box.hidden = false; $('#pdSub').innerHTML = ''; $('#pdSub').hidden = true; $('#pdAdvVar').innerHTML = ''; $('#pdAdvSub').innerHTML = '';
    box.innerHTML = '<p class="og__h"><span>' + T('Rel') + '</span><b>' + esc(k.rail ? 'PW ' + k.rail + ' cm' : T('Tanpa rel')) + '</b></p><div class="og og--v">' + rb(0, 'Off') + rb(100, 'PW 100 cm') + rb(50, 'PW 50 cm') + '</div>' +
      '<p class="og__h"><span>' + T('Soket') + '</span><b>' + esc([c.kit.eu ? c.kit.eu + ' × EU' : '', c.kit.usb ? c.kit.usb + ' × USB' : ''].filter(Boolean).join(' · ') || T('Belum ada')) + '</b></p>' +
      '<div class="kit">' + row('eu', 'PWS EU', V.eu) + row('usb', 'PWS USB', V.usb) + '</div>';
  }
  function kitSet(p, patch) {
    var k = kitOf(p); for (var x in patch) k[x] = x === 'rail' ? patch[x] : Math.max(0, Math.min(KIT_MAX, patch[x] | 0));
    selOf(p).touched = true; fillPd(p, false); productDetail(p);
    if (XW.ok && furniture.kind === 'product' && furniture.p === p) stageShow(p);
  }
  function kitParts(p) {   // rel tanpa soket + soket (EU lalu USB) berjarak rata di atas rel; Off: soket berjajar di lantai
    var k = kitCur(p, kitOf(p)).kit, base = '../assets/items/vazratrack/', parts = [], n = k.eu + k.usb, L = k.rail / 100, i;
    if (k.rail) parts.push({ url: src(base.slice(3) + 'model-rail-' + k.rail + '.glb'), pos: [0, 0, 0], rail: k.rail });
    for (i = 0; i < n; i++) parts.push({ sock: i < k.eu ? 'eu' : 'usb', url: src(base.slice(3) + 'model-pws-' + (i < k.eu ? 'eu' : 'usb') + '.glb'), pos: k.rail ? [-L / 2 + L * (i + .5) / n, .022, 0] : [(i - (n - 1) / 2) * .09, 0, 0] });
    return parts;
  }
  /* p.axes: varian = gabungan dua pilihan (EORDE: Susunan x Mesin) -> satu baris per pilihan; mengganti yang satu mempertahankan yang lain.
     Selisih harga di kotak terpilih: susunan dihitung tanpa mesin, mesin dihitung terhadap susunan yang sama. */
  function axesHtml(p, vs, s, pOf, pMin) {
    var on = vs[s.v] && vs[s.v].ax || vs[0].ax, none = vs[0].ax[1];
    var at = function (a, b) { for (var i = 0; i < vs.length; i++) if (vs[i].ax && vs[i].ax[0] === a && vs[i].ax[1] === b) return i; return -1; };
    return p.axes.map(function (title, k) {
      var seen = [], base = pOf(at(on[0], none)), d = k ? pOf(s.v) - base : base - pMin;
      vs.forEach(function (v) { if (v.ax && seen.indexOf(v.ax[k]) < 0) seen.push(v.ax[k]); });
      return '<p class="og__h' + (k ? ' og__h--sub' : '') + '"><span>' + T(title) + '</span><b>' + esc(T(on[k])) + '</b></p><div class="og og--v' + (seen.length > 6 ? ' og--4' : '') + '">' + seen.map(function (x) {
        var sel = x === on[k], i = k ? at(on[0], x) : at(x, on[1]);
        return i < 0 ? '' : '<button type="button" class="cz-o' + (sel ? ' is-on' : '') + '" aria-pressed="' + sel + '" data-v="' + i + '" title="' + esc(T(x)) + '">' + vName(T(x).replace(' Seater Type ', ' Type '), sel && d > 0 ? '+Rp ' + short(d) : '') + '</button>';
      }).join('') + '</div>';
    }).join('');
  }
  function renderVariants(p) {
    if (p.id === KIT_ID) { renderKit(p); return; }
    var vs = p.variants || [], s = selOf(p), c = cur(p, s);
    var box = $('#pdVar'), sub = $('#pdSub');
    if (!vs.length) { box.innerHTML = ''; sub.innerHTML = ''; box.hidden = sub.hidden = true; $('#pdAdvVar').innerHTML = ''; $('#pdAdvSub').innerHTML = ''; cbxPilRender(p); return; }
    box.hidden = false;
    var lab = function (v) { return [v.group ? T(v.group) : '', vDisp(v.label)].filter(Boolean).join(' · '); };
    var groups = [], pOf = function (i) { var x = cur(p, { v: i, s: subDef(vs[i]) }); return x.price || 0; }, pMin = Infinity;
    vs.forEach(function (v, i) { var g = v.group || ''; var gg = groups.filter(function (x) { return x.g === g; })[0]; if (!gg) groups.push(gg = { g: g, i: [] }); gg.i.push(i); var pr = pOf(i); if (pr && pr < pMin) pMin = pr; });
    groups.forEach(function (gg) { gg.i = swOrder(gg.i, function (i) { return vs[i].hex; }); });   // UP4: gradasi warna di tiap grup
    var selD = s.v >= 0 && isFinite(pMin) ? pOf(s.v) - pMin : 0;   // harga tambahan hanya tampil di kotak yang dipilih
    /* UP3 (dipilih ulang 27 Okt): panel = 3 teratas dari grup standar (Fabric, Faux leather, tanpa grup);
       grup Elite Color (Elite Fabric / Elite Faux leather) hanya di kotak Advance (UP2 "cakram +N" tidak dipakai) */
    var order = [].concat.apply([], groups.map(function (gg) { return gg.i; })), colored = vs.some(function (v) { return v.hex; });
    var isElite = function (g) { return /^elite/i.test(g || ''); };
    var stdG = groups.filter(function (gg) { return !isElite(gg.g); }), std = [].concat.apply([], stdG.map(function (gg) { return gg.i; }));
    /* C136.2 (pemilik, 18 Nov): panel = 6 varian utama, grid 3 × 2 (dulu 3). Dua grup (Fabric + Faux leather) → 3 + 3, satu baris
       per bahan; satu grup → 6 pertama. Sisanya + Elite Color di kotak Advance. */
    var per = stdG.length > 1 ? Math.max(1, Math.floor(6 / stdG.length)) : 6, shown = [];
    stdG.forEach(function (gg) { shown = shown.concat(gg.i.slice(0, per)); });
    std.forEach(function (i) { if (shown.length < 6 && shown.indexOf(i) < 0) shown.push(i); });
    shown = std.filter(function (i) { return shown.indexOf(i) >= 0; }).slice(0, 6);
    /* C139.1 (pemilik, 18 Nov): "ya isi sampai 6" — varian utama < 6 (CAMEO 4, CANIS 4, GUISE Set L 3, EORDE 2) → sisa grid 3 × 2
       diisi warna Elite pertama (urutan gradasi), menyambung di grid yang sama; daftar lengkap Elite Color tetap di Advance */
    var fill = [];
    if (stdG.length <= 1) groups.forEach(function (gg) { if (isElite(gg.g)) gg.i.forEach(function (i) { if (shown.length + fill.length < 6) fill.push(i); }); });
    shown = shown.concat(fill);
    if (s.v >= 0 && shown.indexOf(s.v) < 0) {   // varian terpilih selalu terlihat (Elite terpilih ikut tampil di panel); ganti yang terakhir di grupnya → tetap 3 × 2
      if (isElite(vs[s.v].group) && fill.length) { shown[shown.indexOf(fill[fill.length - 1])] = s.v; fill[fill.length - 1] = s.v; }
      else if (isElite(vs[s.v].group)) shown.push(s.v);
      else { var sg = vs[s.v].group || '', last = -1; shown.forEach(function (i, k) { if ((vs[i].group || '') === sg) last = k; }); shown[last >= 0 ? last : shown.length - 1] = s.v; }
    }
    var photo = src(p.img, 256), hd = function (v) { return esc(lab(v)); };   // C114: tanpa "+Rp" — selisih harga sudah tertulis di kotak terpilih
    var btn = function (i, all) {
      var v = vs[i], d = i === s.v ? selD : 0, hid = !all && shown.indexOf(i) < 0, pr = pOf(i) - (isFinite(pMin) ? pMin : 0);
      return '<button type="button" class="cz-o' + (i === s.v ? ' is-on' : '') + '" data-v="' + i + '" title="' + esc(lab(v)) + '" data-peek="' + esc(lab(v)) + (pr > 0 ? ' · +Rp ' + short(pr) : '') + '"' + (hid ? ' hidden' : '') + '>' +
        (v.hex ? '<i class="cz-o__c' + (/faux|leather|kulit/i.test(v.group) ? ' is-leather' : /fabric|kain|velvet|linen/i.test(v.group || '') ? ' is-fabric' : '') + '" style="--c:' + v.hex + '"></i>'
          : '') + vName(v.label, d > 0 ? '+Rp ' + short(d) : '') + '</button>';
    };
    var rest = order.length - shown.length;   // yang hanya ada di Advance (Elite + sisa bila > 20)
    var list = function (all) {
      if (!all && fill.length) return '<div class="og og--v">' + shown.map(function (i) { return btn(i, true); }).join('') + '</div>';   // C139.1: satu grid 3 × 2, tanpa judul grup
      var gs = all ? groups.filter(function (gg) { return gg.i.some(function (i) { return shown.indexOf(i) < 0; }); }) : groups.filter(function (gg) { return gg.i.some(function (i) { return shown.indexOf(i) >= 0; }); });
      return gs.map(function (gg, gi) {
        var items = all ? gg.i : gg.i.filter(function (i) { return shown.indexOf(i) >= 0; });
        var more = '';
        return (gs.length > 1 && gg.g ? '<p class="og__g">' + esc(T(gg.g)) + '</p>' : '') + '<div class="og og--v">' + items.map(function (i) { return btn(i, true); }).join('') + more + '</div>';
      }).join('');
    };
    var vt = T(p.vTitle || (vs[0].group ? 'Warna & material' : 'Varian'));
    var tg = vToggle(vs), tgOn = tg && s.v === tg.on, tgD = tg ? pOf(tg.on) - pOf(tg.off) : 0;
    box.innerHTML = p.axes ? axesHtml(p, vs, s, pOf, pMin) : '<p class="og__h"><span>' + vt + '</span><b>' + (c.v ? (tg ? esc(T(c.v.label)) : hd(c.v, selD)) : '') + '</b></p>' + (tg
      ? '<div class="og og--v"><button type="button" class="cz-o' + (tgOn ? ' is-on' : '') + '" role="checkbox" aria-checked="' + !!tgOn + '" data-v="' + (tgOn ? tg.off : tg.on) + '"><i class="cz-o__k cz-o__k--chk"><svg aria-hidden="true"><use href="#i-check"/></svg></i>' + vName(T(vs[tg.on].label), tgD > 0 ? '+Rp ' + short(tgD) : '') + '</button></div>'
      : list(false));
    var advG = groups.filter(function (gg) { return gg.i.some(function (i) { return shown.indexOf(i) < 0; }); }), advAllElite = advG.every(function (gg) { return isElite(gg.g); });
    rest = advG.reduce(function (a, gg) { return a + gg.i.length; }, 0);   // angka judul = jumlah kotak yang benar-benar tampil di Advance (dulu 29, isinya 32)
    $('#pdAdvVar').innerHTML = rest > 0 && !p.axes ? '<p class="og__h adv__h"><span>' + T(advAllElite ? 'Elite Color' : 'Semua varian') + ' · ' + rest + '</span><b>' + (c.v && isElite(c.v.group) ? hd(c.v, selD) : '') + '</b></p>' + list(true) : '';
    czRvIn = fill.length ? groups.filter(function (gg) { return isElite(gg.g); }).reduce(function (a, gg) { return a.concat(gg.i.map(function (i) { return (/^[A-Z]{1,3}\d{1,3}[A-Z]?\s+(.+)$/.exec(vs[i].label || '') || [0, vs[i].label])[1]; })); }, []) : null;
    czReserve();
    cbxPilRender(p);
    var subs = c.v && c.v.subs || [], sw = subs.some(function (x) { return x.hex; }), sOrd = sw ? swOrder(subs.map(function (x, i) { return i; }), function (i) { return subs[i].hex; }) : subs.map(function (x, i) { return i; }), sShown = sOrd.slice(0, 6);   // UP4: sub-varian berwarna juga bergradasi · C136.2: 6 (grid 3 × 2)
    if (s.s >= 0 && sShown.indexOf(s.s) < 0 && sShown.length) sShown[sShown.length - 1] = s.s;
    var sBtn = function (x, i, all) { return '<button type="button" class="cz-o' + (i === s.s ? ' is-on' : '') + '" data-s="' + i + '" title="' + esc(x.label) + '" data-peek="' + esc(x.label) + '"' + (!all && sw && sShown.indexOf(i) < 0 ? ' hidden' : '') + '>' + (x.hex ? '<i class="cz-o__c" style="--c:' + x.hex + '"></i>' : '') + vName(x.label) + '</button>'; }
    var sMore = '';
    var pil = isCbxFab(p) && cbxPS(p).pil >= 0 ? ' · ' + cbxPilLab(p, s.v, s.pil) : '', sHead = '<span>' + T(p.sTitle || 'Ukuran & opsi') + '</span><b>' + esc((c.sub ? vDisp(c.sub.label) : '') + pil) + '</b>';
    sub.hidden = !subs.length;
    sub.innerHTML = subs.length ? '<p class="og__h">' + sHead + '</p><div class="og' + (sw ? ' og--v' : '') + '">' + sOrd.map(function (i) { return sBtn(subs[i], i, false); }).join('') + sMore + '</div>' : '';
    // kotak Advance: semua sub-varian berwarna (bila lebih dari 4) — klik ditangani #pdAdvSub
    $('#pdAdvSub').innerHTML = sw && subs.length > sShown.length ? '<p class="og__h adv__h"><span>' + T(p.sTitle || 'Ukuran & opsi') + ' · ' + subs.length + '</span><b>' + esc(c.sub ? c.sub.label : '') + '</b></p><div class="og og--v">' + sOrd.map(function (i) { return sBtn(subs[i], i, true); }).join('') + '</div>' : '';
  }
  /* ---------- informasi produk: Overview & Specification (seperti xionco.shop) ----------
     data/specs.json (tools/spec/fill.js + Developer Settings › Ukuran & material): baris ukuran per produk/varian,
     material, detail ukuran, overview (cerita produk), isi paket, perawatan. Dimuat saat halaman produk pertama dibuka. */
  var SPECS = null, specsP = null, pdTab = 'ov', pdMore = false;
  // v10: ukuran luar per susunan (p.vdims, EORDE) masuk ke baris ukuran variannya; data bersama tidak diubah
  function specFix(it) {
    var p = byId.eorde, sp = it.eorde; if (!p || !p.vdims || !sp || !sp.rows) return it;
    sp.rows.forEach(function (r, i) { var d = p.vdims[r.k]; if (d && !r.w) { r.w = d[0]; r.d = d[1]; r.h = d[2]; } if (!i) r.other = String(r.other || '').replace('Tinggi Dudukan', 'Ketinggian Dudukan'); });
    return it;
  }
  function loadSpecs() {
    if (specsP) return specsP;
    specsP = fetch('../data/specs.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { SPECS = specFix(j.items || {}); }, function () { SPECS = {}; })
      .then(function () { var p = kList[kI]; if (p && pd.classList.contains('is-on')) renderInfo(p, pcCur(p, cur(p)), false); });
    return specsP;
  }
  var MATL = [['frame', 'Rangka'], ['uph', 'Pelapis'], ['finish', 'Finishing'], ['legs', 'Kaki / base']];
  var dimTxt = function (r) { return [r.w, r.d, r.h].filter(function (x) { return x; }).map(function (x) { return String(x).replace('.', ','); }).join(' × ') + ' cm'; };
  /* CO-14 satu sumber tanggal tiba & ongkir (V10_CHECKOUT.md §11.5): lama siap / produksi + lama kirim zona, angka dari js/pay.js —
     dipakai halaman produk, tas dan checkout. Alamat belum diketahui: zona pertama (Jabodetabek), ditandai perkiraan. */
  function etaInfo() {
    var P = window.XPAY; if (!P || !P.zones || !P.zones.length || !P.production) return null;
    var u = XA && XA.user(), a = u ? XA.primary() : (store.get('xv5_guest', {}) || {}).addr, z = a && P.zones.filter(function (x) { return x.id === a.zone; })[0];
    return { z: z || P.zones[0], known: !!z, a: z ? a : null, where: a && a.region ? a.region.kec + ', ' + a.region.kota : a ? a.city : '' };
  }
  function etaText(custom, z) { var pr = window.XPAY.production[custom ? 'custom' : 'ready']; return coRange(pr[0] + z.days[0], pr[1] + z.days[1]); }
  /* ongkir no. 225: tabel ongkir HIG (kelas barang × zona kota, batas per pesanan) lewat XPAY.ship; baris tas → bentuk pay.js */
  function shipLine(l) { var c = l.e && l.e.cfg; return { id: l.p && l.p.id, q: l.q || 1, cat: l.p && l.p.cat, custom: !!l.custom, sofa: !!(l.custom && !l.quote && c && c.sub === 'sofa') }; }
  function shipOf(lines, a) { var P = window.XPAY; return P && P.ship ? P.ship(lines.map(shipLine), a) : { cost: null, why: 'alamat' }; }
  function shipText(r) { return r.cost == null ? T(r.why === 'kargo' ? 'Kargo · dikonfirmasi admin' : 'Dikonfirmasi admin') : r.cost ? rupiah(r.cost) : T('Gratis'); }
  function renderInfo(p, c, anim) {
    if (!SPECS) loadSpecs();
    var sp = SPECS && SPECS[p.id] || {}, rows = (sp.rows || []).filter(function (r) { return r.w || r.d || r.h; });
    var picked = [c.v && c.v.label, c.sub && c.sub.label].filter(Boolean);
    var main = rows.filter(function (r) { return picked.indexOf(r.k) >= 0; })[0] || rows.filter(function (r) { return r.k === 'Utama'; })[0] || rows[0];
    var base = (sp.rows || [])[0] || {};
    if (p.vdims) rows = main ? [main] : [];   // 24 varian: hanya ukuran susunan terpilih
    if (anim) { pdTab = isX3() ? 'ov' : 'sel'; pdMore = false; }   // v10 ≥ 1200 px: Selection pindah ke kotak kanan, panel kiri mulai di Overview
    // Overview: ringkas (dimensi · material · garansi · kirim) + cerita produk + isi paket
    var ez = etaInfo(), kv = [[T('Garansi'), warTxt(warKind(p))]];
    if (ez) kv.push([T('Pengiriman'), T('Tiba ± {d}', { d: etaText(false, ez.z) }) + ' · ' + (ez.known ? ez.where : T('perkiraan {z}', { z: T(ez.z.label) }))], [T('Ongkir'), ez.known ? shipText(shipOf([{ p: p, q: 1 }], ez.a)) : T('Dihitung dari alamat')]);
    // no. 227: retur disetujui setelah barang kembali & diperiksa; no. 228: hanya warna standar, warna advance tidak bisa diretur
    var hasAdv = (p.variants || []).some(advV);
    kv.push([T('Pengembalian'), advV(c.v) ? T('Warna advance dibuat khusus, tidak bisa diretur') : hasAdv ? T('Retur 5 hari untuk warna standar, setelah barang diperiksa') : T('Retur 5 hari, setelah barang diperiksa')]);
    if (c.v && c.v.fabric) kv.unshift([T('Material'), T(c.v.fabric)]); else if (p.vdims && c.sub && c.sub.fabric) kv.unshift([T('Material'), c.sub.fabric]); else if (base.uph || base.frame) kv.unshift([T('Material'), String(base.uph || base.frame).split(' · ')[0]]);
    if (main) kv.unshift([T('Dimensi'), dimTxt(main)]); else if (p.dims) kv.unshift([T('Dimensi'), p.dims]);
    $('#pdSpec').innerHTML = kv.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + (r[0] === T('Pengembalian') ? ' · <a href="#/info/pengembalian">' + T('Rincian') + '</a>' : '') + '</dd>'; }).join('') +
      (p.id === 'cubix' ? '<dt>Customize</dt><dd><a href="#/customize" data-go="customize">' + T('Rancang komposisi Anda →') + '</a></dd>' : '');
    var ov = sp.overview || p.desc || '', d = $('#pdDesc'), long = ov.length > 280 || ov.split('\n').length > 4;
    d.textContent = ov; d.classList.toggle('is-clamp', long && !pdMore);
    $('#pdMore').hidden = !long; $('#pdMore span').textContent = pdMore ? T('Lebih sedikit') : T('More details'); $('#pdMore').classList.toggle('is-open', pdMore);
    var bx = $('#pdBox'); bx.hidden = !(sp.box && sp.box.length);
    bx.innerHTML = sp.box && sp.box.length ? '<p class="og__h"><span>' + T('Isi paket') + '</span></p><ul>' + sp.box.map(function (l) { return '<li' + (/^termasuk/i.test(l) ? ' class="is-h"' : '') + '>' + esc(l) + '</li>'; }).join('') + '</ul>' : '';
    // Specification: Measurements · Materials · Manuals · Description (bagian kosong disembunyikan)
    var acc = function (id, title, body, open) { return body ? '<details class="acc" data-acc="' + id + '"' + (open ? ' open' : '') + '><summary>' + T(title) + '<svg><use href="#i-arrow"/></svg></summary><div class="acc__b">' + body + '</div></details>' : ''; };
    var extras = String(base.other || '').split(' · ').filter(function (x) { return x && !/^ukuran /i.test(x); });
    var meas = rows.length ? '<dl class="kv kv--dim">' + rows.map(function (r) { return '<dt' + (r === main ? ' class="is-on"' : '') + '>' + esc(r.k === 'Utama' || p.vdims ? (rows.length > 1 ? ((String(r.other || '').match(/ukuran ([^·]+)/) || [])[1] || T('Standar')).trim() : T('Ukuran keseluruhan')) : r.k) + '</dt><dd' + (r === main ? ' class="is-on"' : '') + '>' + esc(dimTxt(r)) + '</dd>'; }).join('') + '</dl>' +
      '<p class="acc__n">' + T('P × L × T (panjang × lebar/dalam × tinggi)') + '</p>' : (p.dims ? '<dl class="kv kv--dim"><dt>' + T('Ukuran keseluruhan') + '</dt><dd>' + esc(p.dims) + '</dd></dl>' : '');
    if (extras.length) meas += '<ul class="acc__l">' + extras.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    var mats = MATL.filter(function (m) { return base[m[0]]; }).map(function (m) { return '<dt>' + T(m[1]) + '</dt><dd>' + esc(base[m[0]]) + '</dd>'; }).join('');
    if (!mats && c.v && c.v.fabric) mats = '<dt>' + T('Pelapis') + '</dt><dd>' + esc(c.v.fabric) + '</dd>';
    var care = sp.care && sp.care.length ? '<ul class="acc__l">' + sp.care.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '';
    var desc = p.desc && sp.overview && sp.overview.indexOf(p.desc.slice(0, 40)) < 0 ? '<p class="txt">' + esc(p.desc) + '</p>' : '';
    var spHtml = acc('m', 'Measurements', meas, true) + acc('t', 'Materials', mats ? '<dl class="kv">' + mats + '</dl>' : '', true) + acc('c', 'Manuals', care, false) + acc('d', 'Description', desc, false);
    $('#pdSp').innerHTML = spHtml;   // C132: spesifikasi di bawah Overview (satu tab)
    setPdTab(pdTab);
  }
  /* C133.4–6 + C136.1 (pemilik, 18 Nov): jarak antar tulisan tab sama (space-between, rata kiri-kanan dengan teks lain);
     jumlah ulasan hanya tampil di tab Reviews yang dibuka, "(483)". Tab yang bergeser karena angka itu meluncur (FLIP, transform)
     — tidak langsung pop; garis emas aktif meluncur ke tab baru. */
  var tabLn = null;
  function tabLine(instant) {
    var nav = $('#pdTabs'), b = $('#pdTabs .is-on'); if (!nav || !b) return;
    if (!tabLn) { tabLn = document.createElement('span'); tabLn.className = 'pdt__ln'; tabLn.setAttribute('aria-hidden', 'true'); nav.appendChild(tabLn); instant = true; }
    if (instant) tabLn.style.transition = 'none';
    tabLn.style.transform = 'translateX(' + b.offsetLeft + 'px) scaleX(' + (b.offsetWidth / 100).toFixed(4) + ')';
    if (instant) { void tabLn.offsetWidth; tabLn.style.transition = ''; }
  }
  function tabFlip(fn, user) {
    var bs = $$('#pdTabs [data-pt]'), x0 = bs.map(function (b) { return b.getBoundingClientRect().left; });
    bs.forEach(function (b) { b.getAnimations && b.getAnimations().forEach(function (a) { a.cancel(); }); });
    fn();
    var run = user && ANIM && bs[0].offsetParent && bs[0].animate;
    bs.forEach(function (b, i) { var dx = x0[i] - b.getBoundingClientRect().left; if (run && Math.abs(dx) > .5) b.animate([{ transform: 'translateX(' + dx.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.22, 1, .36, 1)' }); });
    var n = $('#pdTabs .is-on i'); if (run && n && n.textContent) n.animate([{ opacity: 0, transform: 'translateX(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 80, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
    tabLine(!run);
  }
  addEventListener('resize', function () { tabLine(true); });
  function setPdTab(t, user) {
    var was = pdTab; pdTab = t;
    tabFlip(function () { $$('#pdTabs [data-pt]').forEach(function (b) { var on = b.dataset.pt === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; }); }, user && was !== t);
    // v10 ≥ 1200 px: Selection selalu tampil di panel kiri; tab kanan (Overview · Reviews · Related) di kotak kanan
    $$('.pdp[data-pp]').forEach(function (x) { x.hidden = x.dataset.pp !== t && !(x.dataset.pp === 'sel' && html.classList.contains('x-pd3')); });
    if (t !== 'rv') rvxClose();
    if (!user || was === t) return;
    var p = kList[kI]; if (p && t === 'rv') pdRvRender(p);
    pd.scrollTop = 0;   // tab baru mulai dari atas: jenis, nama, terjual tetap terbaca
    // isi tab baru naik satu per satu dari bawah ke atas (aturan pemilik: urutan vertikal selalu bawah → atas)
    if (ANIM) G.fromTo($$('.pdp[data-pp="' + t + '"] > *:not([hidden])').slice(0, 6), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .55, ease: 'expo.out', stagger: { each: .035, from: 'end' }, clearProps: 'opacity,transform' });
  }
  $('#pdTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-pt]'); if (b) setPdTab(b.dataset.pt, true); });
  $('#pdTabs').addEventListener('keydown', function (e) {   // tab ARIA: panah kiri/kanan, Home/End
    var bs = $$('#pdTabs [data-pt]'), i = bs.indexOf(document.activeElement), k = e.key;
    if (i < 0 || !/^(ArrowLeft|ArrowRight|Home|End)$/.test(k)) return;
    e.preventDefault();
    var j = k === 'Home' ? 0 : k === 'End' ? bs.length - 1 : (i + (k === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
    bs[j].focus(); setPdTab(bs[j].dataset.pt, true);
  });
  $('#pdMore').addEventListener('click', function () { pdMore = !pdMore; var p = kList[kI]; if (p) renderInfo(p, pcCur(p, cur(p)), false); });

  /* ---------- C132 · Reviews: ulasan Tokopedia · Shopee · Blibli (tools/reviews/build.mjs → data/reviews/) ----------
     index.json = ringkasan per produk (n, avg, st[5..1], ph, wm, src); <id>.json = ulasan, terbaru dulu.
     Ulasan: s sumber (t/s/b) · r bintang · d tanggal · q ('' pasti, 'm' perkiraan bulan, '<' sebelum) · n nama · v varian · t teks · re balasan · m media */
  var RVI = null, RVS = null, rvIP = null, RV = {}, rvF = 'all', rvN = 8, RVSRC = { t: 'Tokopedia', s: 'Shopee', b: 'Blibli' };
  var RV_STEP = 8;
  function rvIndex() {
    if (rvIP) return rvIP;
    rvIP = fetch('../data/reviews/index.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { RVI = j.items || {}; RVS = j.sold || {}; }, function () { RVI = {}; RVS = {}; })
      .then(function () { var p = kList[kI]; if (p && pd.classList.contains('is-on')) { pdRvCount(p); if (pdTab === 'rv') pdRvRender(p); } });
    return rvIP;
  }
  function rvLoad(id) {
    if (RV[id]) return Promise.resolve(RV[id]);
    return fetch('../data/reviews/' + encodeURIComponent(id) + '.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (a) { RV[id] = a; return a; });
  }
  var nf = function (n) { return Number(n || 0).toLocaleString(I18N && I18N.lang() === 'id' ? 'id-ID' : 'en-US'); };
  /* C137.4 (pemilik, 18 Nov): angka terjual = pesanan nyata HIG sejak Mar 2025 + perkiraan sebelum itu dari ulasan lama (tools/reviews/sold.mjs).
     Di bawah 100 ditulis pas; di atasnya dibulatkan ke bawah + "+" (seperti marketplace: paling sedikit sekian). Angka xionco.shop lama tidak dipakai. */
  function soldTxt(p) {
    var n = p && RVS && RVS[p.id]; if (!n) return '';
    return n < 100 ? nf(n) : nf(Math.floor(n / (n < 1000 ? 10 : 100)) * (n < 1000 ? 10 : 100)) + '+';
  }
  function pdSoldSet(p) { var s = soldTxt(p), t = s ? T('{n} terjual', { n: s }) : '', el = $('#pdSold'); if (el.textContent !== t) el.textContent = t; }
  function pdRvCount(p) { if (!RVI) { rvIndex(); return; } pdSoldSet(p); var x = RVI[p.id], t = x && x.n ? nf(x.n) : '', n = $('#pdRvN'); if (n.textContent !== t) { n.textContent = t; tabLine(true); } }
  /* C133.8: varian pembeli dari marketplace ditulis rapi — "09. FX• Canyon" → "Faux leather · Canyon", "Default" tidak ditulis */
  function rvVar(v) {
    v = String(v || '').trim();
    if (!v || /^default$/i.test(v)) return '';
    return v.replace(/^\d+\.\s*/, '').replace(/\b([a-z]+) - \1\b/ig, '$1-$1')
      .replace(/^FB\s*[•·]\s*/i, 'Fabric · ').replace(/^FX\s*[•·]\s*/i, 'Faux leather · ')
      .replace(/\s*[•·]\s*/g, ' · ').replace(/\s+-\s+/g, ' · ');
  }
  // baris ulasan: [nama] [tanggal] ……… [varian] [bintang] — tanpa nama marketplace (C133.8)
  function rvHead(r) {
    var v = rvVar(r.v);
    return '<div class="rv__h"><span class="rv__hl"><b>' + esc(r.n) + '</b><time>' + esc(rvDate(r)) + '</time></span><span class="rv__hr">' + (v ? '<span class="rv__v">' + esc(v) + '</span>' : '') + rvStars(r.r) + '</span></div>';
  }
  function rvDate(x) {
    var loc = I18N && I18N.lang() === 'id' ? 'id-ID' : 'en-GB', d = new Date(x.d + 'T00:00:00Z');
    if (isNaN(d)) return '';
    var m = d.toLocaleDateString(loc, { month: 'short', year: 'numeric', timeZone: 'UTC' });
    return x.q === '<' ? T('Sebelum {m}', { m: m }) : x.q === 'm' ? m : d.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  var rvStars = function (v, big) { return '<span class="rv__st' + (big ? ' rv__st--b' : '') + '" style="--v:' + (+v || 0) + '" role="img" aria-label="' + esc(T('{n} dari 5 bintang', { n: String(v).replace('.', I18N && I18N.lang() === 'id' ? ',' : '.') })) + '"></span>'; };
  function rvMediaUrl(p, m, thumb) { return '../assets/reviews/' + p.id + '/' + (m.v ? m.v : m.i + (thumb ? '-t' : '') + '.webp'); }
  function rvFilter(L) {
    return L.filter(function (x) { return rvF === 'all' ? true : rvF === 'ph' ? x.m.length : x.r === +rvF; });
  }
  function pdRvRender(p) {
    var box = $('#pdRv');
    if (!RVI) { rvIndex(); box.innerHTML = '<p class="rv__e">' + T('Memuat ulasan…') + '</p>'; return; }
    var x = RVI[p.id];
    if (box.dataset.pid !== p.id) { rvF = 'all'; rvN = RV_STEP; }
    box.dataset.pid = p.id;
    if (!x || !x.n) { box.innerHTML = '<p class="rv__e">' + T('Belum ada ulasan untuk produk ini.') + '</p>'; return; }
    if (pdTab !== 'rv' && !RV[p.id]) { box.innerHTML = ''; return; }   // dimuat saat tab Reviews dibuka
    if (!RV[p.id]) { box.innerHTML = '<p class="rv__e">' + T('Memuat ulasan…') + '</p>'; rvLoad(p.id).then(function () { if (kList[kI] === p) pdRvRender(p); }); return; }
    var L = RV[p.id], rated = x.st.reduce(function (a, b) { return a + b; }, 0) || 1;
    var avg = (I18N && I18N.lang() === 'id' ? String(x.avg.toFixed(1)).replace('.', ',') : x.avg.toFixed(1));
    var h = '<div class="rv__sum"><div class="rv__avg"><b>' + avg + '</b>' + rvStars(x.avg, true) + '<em>' + T('{n} ulasan', { n: nf(x.n) }) + '</em></div><ul class="rv__bars">' +
      x.st.map(function (c, i) { return '<li><span>' + (5 - i) + '</span><i style="--w:' + (c / rated * 100).toFixed(1) + '%"></i><em>' + nf(c) + '</em></li>'; }).join('') + '</ul></div>';   // C133.8: tanpa baris Tokopedia / Shopee / Blibli
    // foto pembeli dulu (pemilik C121.2: foto paling penting); judul & angka membuka kotak grid semua foto (C133.9)
    var ph = []; L.forEach(function (r, ri) { r.m.forEach(function (m, mi) { ph.push([ri, mi, m]); }); });
    if (ph.length) {
      var shown = ph.slice(0, 40);
      h += '<div class="rv__ph"><button type="button" class="og__h rv__phh" data-rg><span>' + T('Foto pembeli') + '</span><b>' + nf(ph.length) + '<svg><use href="#i-arrow"/></svg></b></button><div class="rv__strip">' +
        shown.map(function (a, k) { return '<button type="button" class="rv__th" data-rx="' + k + '" aria-label="' + esc(T('Buka foto ulasan')) + '">' + (a[2].v ? '<video src="' + esc(rvMediaUrl(p, a[2])) + '#t=0.5" muted playsinline preload="metadata"></video><svg class="rv__play" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5z"/></svg>' : '<img src="' + esc(rvMediaUrl(p, a[2], true)) + '" alt="" loading="lazy" decoding="async">') + '</button>'; }).join('') +
        (ph.length > shown.length ? '<button type="button" class="rv__th rv__th--all" data-rg><b>+' + nf(ph.length - shown.length) + '</b><span>' + T('Semua foto') + '</span></button>' : '') + '</div></div>';
    }
    var chips = [['all', T('Semua'), x.n], ['ph', T('Dengan foto'), x.wm]].concat(x.st.map(function (c, i) { return [String(5 - i), String(5 - i), c, true]; }).filter(function (c) { return c[2]; }));
    h += '<div class="rv__f" role="group" aria-label="' + esc(T('Saring ulasan')) + '">' + chips.map(function (c) { return '<button type="button" class="rv__c' + (rvF === c[0] ? ' is-on' : '') + '" data-rf="' + c[0] + '" aria-pressed="' + (rvF === c[0]) + '"' + (c[3] ? ' aria-label="' + esc(T('{n} dari 5 bintang', { n: c[1] })) + '"' : '') + '>' + esc(c[1]) + (c[3] ? '<b class="rv__s1"></b>' : '') + '<i>' + nf(c[2]) + '</i></button>'; }).join('') + '</div>';
    var F = rvFilter(L), S = F.slice(0, rvN);
    h += '<ol class="rv__l">' + S.map(function (r) {
      var ri = L.indexOf(r);
      return '<li class="rv__i">' + rvHead(r) +
        (r.t ? '<p class="rv__t">' + esc(r.t) + '</p>' : '') +
        (r.m.length ? '<div class="rv__m">' + r.m.map(function (m, mi) { return '<button type="button" class="rv__th" data-rr="' + ri + ':' + mi + '" aria-label="' + esc(T('Buka foto ulasan')) + '">' + (m.v ? '<video src="' + esc(rvMediaUrl(p, m)) + '#t=0.5" muted playsinline preload="metadata"></video><svg class="rv__play" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5z"/></svg>' : '<img src="' + esc(rvMediaUrl(p, m, true)) + '" alt="" loading="lazy" decoding="async">') + '</button>'; }).join('') + '</div>' : '') +
        (r.re ? '<details class="rv__re"><summary>' + T('Balasan XIONCO') + '<svg><use href="#i-arrow"/></svg></summary><p>' + esc(r.re) + '</p></details>' : '') + '</li>';
    }).join('') + '</ol>';
    if (!F.length) h += '<p class="rv__e">' + T('Tidak ada ulasan dengan saringan ini.') + '</p>';
    if (F.length > S.length) h += '<button type="button" class="vmore rv__more" data-rmore><span>' + T('Tampilkan lebih banyak') + '</span><i>' + nf(F.length - S.length) + '</i><svg><use href="#i-arrow"/></svg></button>';
    box.innerHTML = h;
    box._ph = ph;
  }
  $('#pdRv').addEventListener('click', function (e) {
    var p = kList[kI], box = $('#pdRv'), b; if (!p) return;
    if ((b = e.target.closest('[data-rg]'))) { rvxGrid(p, b); return; }   // C133.9: "Foto pembeli" / angka / +N → kotak grid semua foto
    if ((b = e.target.closest('[data-rf]'))) { rvF = b.dataset.rf; rvN = RV_STEP; pdRvRender(p); return; }
    if (e.target.closest('[data-rmore]')) {
      var before = $$('.rv__i', box).length; rvN += RV_STEP; pdRvRender(p);
      if (ANIM) G.fromTo($$('.rv__i', box).slice(before).reverse(), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .5, ease: 'expo.out', stagger: .04, clearProps: 'opacity,transform' });
      return;
    }
    if ((b = e.target.closest('[data-rx]'))) { var a = box._ph[+b.dataset.rx]; rvxOpen(p, a[0], a[1], b); return; }
    if ((b = e.target.closest('[data-rr]'))) { var q = b.dataset.rr.split(':'); rvxOpen(p, +q[0], +q[1], b); }
  });
  /* C133.9–10 (pemilik, 18 Nov): kotak foto pembeli di samping panel produk — luas, menutup preview 3D, TANPA lapisan gelap.
     grid = semua foto & video produk ini · satu = foto besar + [nama] [tanggal] … [varian] [bintang] + teks. Panah, geser, Esc.
     Media baru diunduh saat kotak dibuka: gambar lazy, video baru dimuat saat tampil di grid (C133.1, Draft 13). Ponsel: memenuhi layar. */
  var rvx = $('#rvx'), rvxL = [], rvxI = -1, rvxP = null, rvxFrom = null, rvxIO = null, rvxT0 = 0;
  function rvxPlace() {
    if (rvx.hidden) return;
    if (isMobile()) { rvx.style.left = rvx.style.width = rvx.style.top = rvx.style.height = ''; rvx.classList.remove('is-narrow'); return; }
    var pr = panel.getBoundingClientRect(), rr = railEl.getBoundingClientRect(), g = 16, lay3 = html.classList.contains('lay3');
    // v10: rel pindah ke bar bawah — kotak foto di antara panel kiri dan kotak kanan, berhenti di atas bar bawah
    var xr = document.getElementById('xRight'), xrr = xr && xr.offsetWidth ? xr.getBoundingClientRect() : null, xb = document.getElementById('xbar');
    var ed = parseFloat(getComputedStyle(html).getPropertyValue('--edge')) || 28, bt = xb ? xb.getBoundingClientRect().top - 12 : pr.bottom;
    var l = lay3 ? pr.right + g : rr.left + 50 + g, r = lay3 ? (xrr ? xrr.left : innerWidth - ed) - g : pr.left - g;
    rvx.style.left = l + 'px'; rvx.style.width = Math.max(320, r - l) + 'px'; rvx.style.top = pr.top + 'px'; rvx.style.height = Math.max(240, Math.min(pr.height, bt - pr.top)) + 'px';
    rvx.classList.toggle('is-narrow', r - l < 680);   // kotak sempit (laptop kecil): foto di atas, ulasan di bawah
  }
  function rvxFill(p) {
    if (rvxP === p && rvxL.length) return;
    rvxP = p; rvxL = [];
    (RV[p.id] || []).forEach(function (r) { r.m.forEach(function (m) { rvxL.push([r, m]); }); });
    $('#rvxGrid').innerHTML = rvxL.map(function (a, i) {
      var m = a[1];
      return '<button type="button" class="rvx__th" data-ri="' + i + '" aria-label="' + esc(T('Foto ulasan dari {n}', { n: a[0].n })) + '">' +
        (m.v ? '<video data-src="' + esc(rvMediaUrl(p, m)) + '#t=0.5" muted playsinline preload="none"></video><svg class="rv__play" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5z"/></svg>'
          : '<img src="' + esc(rvMediaUrl(p, m, true)) + '" alt="" loading="lazy" decoding="async">') + '</button>';
    }).join('');
    if (rvxIO) rvxIO.disconnect();
    var vs = $$('#rvxGrid video[data-src]'), load = function (v) { v.preload = 'metadata'; v.src = v.dataset.src; v.removeAttribute('data-src'); };
    if (!('IntersectionObserver' in window)) vs.forEach(load);
    else { rvxIO = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { rvxIO.unobserve(en.target); load(en.target); } }); }, { root: $('#rvxGrid'), rootMargin: '240px' }); vs.forEach(function (v) { rvxIO.observe(v); }); }
  }
  function rvxHead() { $('#rvxH').innerHTML = esc(T('Foto pembeli')) + '<span>' + (rvxI >= 0 ? (rvxI + 1) + ' / ' : '') + nf(rvxL.length) + '</span>'; }
  function rvxView(one) {
    var g = $('#rvxGrid'), o = $('#rvxOne');
    if (o.hidden === !one) return;
    if (!one) { var v = $('video', $('#rvxM')); if (v) v.pause(); }
    g.hidden = one; o.hidden = !one; $('#rvxG').hidden = !one;
    var el = one ? o : g;   // grid ↔ satu foto: silang pudar singkat
    if (ANIM && rvx.classList.contains('is-on') && el.animate) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease' });
  }
  function rvxBox(from) {
    rvxPlace();
    if (!rvx.hidden && rvx.classList.contains('is-on')) return;
    clearTimeout(rvxT0); rvx.hidden = false; rvx.setAttribute('aria-hidden', 'false'); rvxPlace();
    void rvx.offsetWidth; rvx.classList.add('is-on');
    rvxFrom = from || null; $('#rvxC').focus({ preventScroll: true });
  }
  function rvxGrid(p, from) {
    var go = function () { rvxFill(p); rvxI = -1; rvxHead(); rvxView(false); rvxBox(from); $('#rvxGrid').scrollTop = 0; };
    if (RV[p.id]) go(); else rvLoad(p.id).then(function () { if (kList[kI] === p) go(); });
  }
  function rvxOpen(p, ri, mi, from) {
    rvxFill(p);
    var k = 0, at = 0;
    (RV[p.id] || []).forEach(function (r, i) { r.m.forEach(function (m, j) { if (i === ri && j === mi) at = k; k++; }); });
    rvxShow(at, 0); rvxBox(from);
  }
  function rvxShow(i, dir) {
    var a = rvxL[i]; if (!a) return;
    rvxI = i;
    var r = a[0], m = a[1], u = rvMediaUrl(rvxP, m), M = $('#rvxM'), old = $('video', M);
    if (old) old.pause();
    M.innerHTML = m.v ? '<video src="' + esc(u) + '" controls playsinline autoplay></video>' : '<img src="' + esc(u) + '" alt="' + esc(T('Foto ulasan dari {n}', { n: r.n })) + '">';
    $('#rvxT').innerHTML = rvHead(r) + (r.t ? '<p class="rv__t">' + esc(r.t) + '</p>' : '') +
      (r.re ? '<details class="rv__re"><summary>' + T('Balasan XIONCO') + '<svg><use href="#i-arrow"/></svg></summary><p>' + esc(r.re) + '</p></details>' : '');
    $('#rvxT').scrollTop = 0;
    $('#rvxP').disabled = i === 0; $('#rvxN').disabled = i === rvxL.length - 1;
    rvxHead(); rvxView(true);
    // foto berikutnya masuk dari arah panah (kanan → dari kanan), pudar + geser 18 px
    if (ANIM && dir && M.firstChild && M.firstChild.animate) M.firstChild.animate([{ opacity: 0, transform: 'translateX(' + dir * 18 + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
  function rvxStep(d) { var j = Math.max(0, Math.min(rvxL.length - 1, rvxI + d)); if (j !== rvxI) rvxShow(j, d); }
  function rvxClose() {
    if (!rvx || rvx.hidden) return;
    rvx.classList.remove('is-on'); rvx.setAttribute('aria-hidden', 'true');
    var v = $('video', $('#rvxM')); if (v) v.pause();
    clearTimeout(rvxT0); rvxT0 = setTimeout(function () { if (!rvx.classList.contains('is-on')) { rvx.hidden = true; $('#rvxM').innerHTML = ''; } }, 380);   // tunggu geser keluar (.34 s, C137.3)
    if (rvxFrom && document.contains(rvxFrom) && rvx.contains(document.activeElement)) rvxFrom.focus({ preventScroll: true });
    rvxFrom = null;
  }
  $('#rvxC').addEventListener('click', rvxClose);
  $('#rvxG').addEventListener('click', function () { rvxI = -1; rvxHead(); rvxView(false); });
  $('#rvxP').addEventListener('click', function () { rvxStep(-1); });
  $('#rvxN').addEventListener('click', function () { rvxStep(1); });
  $('#rvxGrid').addEventListener('click', function (e) { var b = e.target.closest('[data-ri]'); if (b) rvxShow(+b.dataset.ri, 0); });
  addEventListener('resize', rvxPlace);
  document.addEventListener('keydown', function (e) {
    if (rvx.hidden || e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === 'Escape') { e.stopPropagation(); rvxClose(); }
    else if (rvxI >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.stopPropagation(); e.preventDefault(); rvxStep(e.key === 'ArrowRight' ? 1 : -1); }
  }, true);
  var rvxX = null;
  $('#rvxOne').addEventListener('touchstart', function (e) { rvxX = e.touches[0].clientX; }, { passive: true });
  $('#rvxOne').addEventListener('touchend', function (e) { if (rvxX == null) return; var dx = e.changedTouches[0].clientX - rvxX; rvxX = null; if (Math.abs(dx) > 50) rvxStep(dx < 0 ? 1 : -1); }, { passive: true });

  /* ---------- C132 · Related: nama / series sama dulu, lalu kategori sama (maks 8) ---------- */
  var famOf = function (p) { return (p.series || String(p.name || '').split(/[\s\-]+/)[0] || '').toLowerCase(); };
  function pdRlRender(p) {
    var fam = famOf(p), cat = katsOf(p)[0], all = XV.PRODUCTS.filter(function (q) { return q !== p; });
    var same = all.filter(function (q) { return famOf(q) === fam || (p.series && q.id === p.series) || (q.series && q.series === p.id); });
    var more = all.filter(function (q) { return same.indexOf(q) < 0 && katsOf(q)[0] === cat; });
    var L = same.concat(more).slice(0, 8), box = $('#pdRl');
    box.innerHTML = L.length ? L.map(function (q) {
      return '<button class="tile" type="button" data-rl="' + esc(q.id) + '"><span class="tile__img">' + thumbImg(q) + '</span>' +
        '<span class="tile__n">' + esc(q.name) + '</span><span class="tile__t">' + esc(q.type) + '</span>' +
        '<span class="tile__p">' + priceText(q) + (q.was ? '<s>' + rupiah(q.was) + '</s>' : '') + '</span></button>';
    }).join('') : '<p class="rv__e">' + T('Belum ada produk terkait.') + '</p>';
    cutThumbs(box);
  }
  $('#pdRl').addEventListener('click', function (e) { var b = e.target.closest('[data-rl]'); if (b) openProduct(byId[b.dataset.rl]); });
  // galeri foto seperti xionco.shop: gambar utama lalu foto lainnya (geser), titik penanda; varian dipilih → foto varian
  function renderPhoto(p, c) {
    var box = $('#pdPhoto'), list = [p.img].concat(p.images || [], (p.variants || []).map(function (v) { return v.img; })).filter(function (u, i, a) { return u && a.indexOf(u) === i; });
    box.hidden = !list.length;
    if (!list.length) { box.innerHTML = ''; box.dataset.pid = ''; return; }
    if (box.dataset.pid !== p.id) {
      box.dataset.pid = p.id;
      box.innerHTML = '<div class="gal__s">' + list.map(function (u, i) { return '<span class="gal__i" data-gi="' + i + '"><img src="' + esc(src(u, 768)) + '" alt="' + esc(p.name) + '"' + (i ? ' loading="lazy"' : '') + ' decoding="async"></span>'; }).join('') + '</div>' +
        (list.length > 1 ? '<div class="gal__d">' + list.map(function (u, i) { return '<i class="' + (i ? '' : 'is-on') + '"></i>'; }).join('') + '</div>' : '');
      box.dataset.list = JSON.stringify(list);
      var s = box.firstChild; s.addEventListener('scroll', function () { var k = Math.round(s.scrollLeft / Math.max(1, s.clientWidth)); $$('.gal__d i', box).forEach(function (d, j) { d.classList.toggle('is-on', j === k); }); }, { passive: true });
    }
    var want = c && c.v && !(c.v.nophoto && !(c.sub && c.sub.img)) && selOf(p).touched ? c.img : null, k = want ? JSON.parse(box.dataset.list).indexOf(want) : -1;
    if (k >= 0) box.firstChild.scrollTo({ left: k * box.firstChild.clientWidth, behavior: 'smooth' });
  }
  /* CUBIX: warna kain = pilihan kain produk itu sendiri (sub-varian "Warna kain", swatch seperti GUISE);
     warna bantal sandaran bisa dibuat beda, dipilih dari kain yang sama (material 'pillow' di model — tools/glb/fix-normals.py --pillow);
     tanpa warna kaki (kayu mengikuti produk, varian Kayu) */
  var CBX_FAB_RE = /^cubix-series-(\d-seaters?|ottoman)/;
  function cbxSubs(p) { var s = selOf(p), v = p && p.variants && p.variants[s.v]; return v && v.subs || []; }
  function isCbxFab(p) { return !!p && CBX_FAB_RE.test(p.id) && cbxSubs(p).some(function (x) { return x.hex; }); }
  function cbxPS(p) { var s = selOf(p); if (s.pil == null) s.pil = -1; return s; }
  function cbxPilLab(p, v, pil) { var vv = p && p.variants && p.variants[v], x = vv && vv.subs && vv.subs[pil]; return x ? T('bantal') + ' ' + x.label : ''; }
  function cbxTint(p) {
    if (!isCbxFab(p) || !XW.setTint || !(furniture.kind === 'product' && furniture.p === p)) return;
    var s = cbxPS(p), L = cbxSubs(p), f = cur(p, s).hex, b = s.pil >= 0 && L[s.pil] ? L[s.pil].hex : f;
    XW.setTint(f, b, skinOf(cur(p, s)));
  }
  function cbxPilRender(p) {   // kotak Advance: warna bantal (Sama dengan kain + kain yang tersedia)
    var adv = $('#pdAdvCbx'); if (!adv) return;
    if (!isCbxFab(p)) { adv.innerHTML = ''; return; }
    var L = cbxSubs(p), s = cbxPS(p);
    adv.innerHTML = '<p class="og__h adv__h"><span>' + T('Warna bantal') + '</span><b>' + esc(s.pil >= 0 && L[s.pil] ? L[s.pil].label : T('Sama dengan kain')) + '</b></p><div class="og og--v">' +
      '<button type="button" class="cz-o' + (s.pil < 0 ? ' is-on' : '') + '" data-pil="-1" title="' + esc(T('Sama dengan kain')) + '"><span class="cz-o__t"><span>' + T('Sama') + '</span></span></button>' +
      L.map(function (x, i) { return '<button type="button" class="cz-o' + (i === s.pil ? ' is-on' : '') + '" data-pil="' + i + '" title="' + esc(x.label) + '">' + (x.hex ? '<i class="cz-o__c" style="--c:' + x.hex + '"></i>' : '') + '<span class="cz-o__t"><span>' + esc(x.label) + '</span></span></button>'; }).join('') + '</div>';
  }
  $('#pdAdvCbx').addEventListener('click', function (e) {
    var p = kList[kI], b; if (!p) return;
    if ((b = e.target.closest('[data-pil]'))) { var s = cbxPS(p); s.pil = +b.dataset.pil; s.touched = true; renderVariants(p); cbxTint(p); productDetail(p); }
  });
  function setVariant(p, patch) {
    var s = selOf(p);
    if (patch.v != null && patch.v !== s.v) {   // ganti varian (mis. kayu) → pilihan kain yang sama dipertahankan bila ada
      var was = p.variants[s.v] && p.variants[s.v].subs && p.variants[s.v].subs[s.s], nv = p.variants[patch.v], same = was && nv.subs ? nv.subs.map(function (x) { return x.label; }).indexOf(was.label) : -1;
      s.v = patch.v; s.s = same >= 0 ? same : subDef(nv);
    }
    if (patch.s != null) s.s = patch.s;
    s.touched = true;
    fillPd(p, false);
    productDetail(p);
    if (!XW.ok || !(furniture.kind === 'product' && furniture.p === p)) return;
    var c = cur(p, s);
    if (isCbxFab(p) && p.model) { cbxTint(p); return; }   // CUBIX: kain (sub-varian) & bantal
    if (p.vshow && XW.setShow) { XW.setShow(showOf(p, c).on); return; }   // set ROULED: meja keluar / masuk, produk tetap
    if (p.vparts && XW.setPart) { var pt = partOf(p, c); XW.setPart(pt ? src(pt) : null); if (p.model) XW.setTint(c.hex, undefined, skinOf(c)); }   // bagian varian: hanya bagian itu yang muncul / hilang
    else if (p.vmodels && modelOf(p, c) !== (furniture.mdl || p.model)) { furniture.mdl = modelOf(p, c); stageShow(p); }
    else if (p.model) XW.setTint(c.hex, undefined, skinOf(c));
    else XW.showProduct(p, src(c.img, 1024), src(p.img, 1024));
  }
  $('#pdVar').addEventListener('click', function (e) {
    var p = kList[kI]; if (!p) return;
    if (p.id === KIT_ID) { var kr = e.target.closest('[data-kr]'), kd = e.target.closest('[data-kd]'); if (kr) kitSet(p, { rail: +kr.dataset.kr }); else if (kd) { var q = kd.dataset.kd.split(':'), o = {}; o[q[0]] = kitOf(p)[q[0]] + +q[1]; kitSet(p, o); } return; }
    var b = e.target.closest('[data-v]'); if (b) setVariant(p, { v: +b.dataset.v });
  });
  $('#pdVar').addEventListener('change', function (e) { var p = kList[kI], i = e.target.closest('[data-ki]'); if (p && i && p.id === KIT_ID) { var o = {}; o[i.dataset.ki] = +i.value || 0; kitSet(p, o); } });
  $('#pdAdvSub').addEventListener('click', function (e) { var b = e.target.closest('[data-s]'); if (b && kList[kI]) setVariant(kList[kI], { s: +b.dataset.s }); });
  $('#pdSub').addEventListener('click', function (e) { var b = e.target.closest('[data-s]'); if (b && kList[kI]) setVariant(kList[kI], { s: +b.dataset.s }); });
  panel.addEventListener('scroll', function (e) { var t = e.target; if (t.classList && t.classList.contains('pane__scroll')) t.classList.toggle('is-sc', t.scrollTop > 6); }, { capture: true, passive: true });
  function closePd() { var was = pd.classList.contains('is-on'); advOpen(false); rvxClose(); pd.classList.remove('is-on'); pd.setAttribute('aria-hidden', 'true'); detailMode(); if (was && current === 'koleksi') pdUrl(null); }
  // v10 no. 213: di ponsel lembar produk keluar dulu (bar + tab ke atas, lembar + footer ke bawah), baru produk ditutup
  function closePdUi() { if (pd.classList.contains('is-on') && window.X10UI && X10UI.pdLeave && X10UI.pdLeave(closePd)) return; closePd(); }
  $('#pdBack').addEventListener('click', closePdUi);
  $('#pdPrev').addEventListener('click', function () { pickStep(-1, this); });
  $('#pdNext').addEventListener('click', function () { pickStep(1, this); });
  (function () {   // C136.5 interaktif: geser nama produk ke kiri / kanan — isi panel mengikuti jari / kursor; lepas > 60 px = ganti produk
    var head = $('.pd__head', pd), x0 = null, y0 = 0, dx = 0, on = false, els = [];
    head.style.touchAction = 'pan-y';
    head.addEventListener('pointerdown', function (e) { if (e.button || !ANIM) return; x0 = e.clientX; y0 = e.clientY; dx = 0; on = false; });
    head.addEventListener('pointermove', function (e) {
      if (x0 == null) return;
      var mx = e.clientX - x0, my = e.clientY - y0;
      if (!on) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        if (Math.abs(my) > Math.abs(mx)) { x0 = null; return; }   // gerak tegak = gulir panel, bukan ganti produk
        on = true; els = pdSwEls(); G.killTweensOf(els); try { head.setPointerCapture(e.pointerId); } catch (er) {}
        html.classList.add('pd-drag');
      }
      dx = mx;
      G.set(els, { x: dx * .4, opacity: 1 - Math.min(.55, Math.abs(dx) / 380) });
    });
    function end() {
      if (x0 == null) return; x0 = null;
      if (!on) return; on = false; html.classList.remove('pd-drag');
      if (Math.abs(dx) > 60) pickStep(dx < 0 ? 1 : -1, dx < 0 ? $('#pdNext') : $('#pdPrev'));
      else G.to(els, { x: 0, opacity: 1, duration: .45, ease: 'expo.out', clearProps: 'transform' });
    }
    head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
  })();
  $('#pdMinus').addEventListener('click', function () { kQty = Math.max(1, kQty - 1); $('#pdQty').textContent = kQty; });
  $('#pdPlus').addEventListener('click', function () { kQty = Math.min(20, kQty + 1); $('#pdQty').textContent = kQty; });
  $('#pdAdd').addEventListener('click', function () { addToBag(kList[kI], kQty); });
  $('#pdNow').addEventListener('click', function () { buyNow(kList[kI], kQty); });
  /* Kotak samping halaman produk — mode 'var' (More variants: semua varian) atau 'adv' (Advance: dimensi + Customize / Ke ruang / Tanya).
     Menutup hanya saat klik di luar kotak (seret 3D / gulir tidak dihitung). */
  var advBox = $('#pdAdvBox'), advBtn = $('#pdAdv');
  function advMode() { return advBox.classList.contains('is-on') ? 'adv' : null; }
  function advPlace() {
    if (!advBox.classList.contains('is-on')) return;
    var ab = advBtn, br = ab.getBoundingClientRect(), pr = panel.getBoundingClientRect(), h = advBox.offsetHeight, w = advBox.offsetWidth;
    var xa = isMobile() && window.X10UI && X10UI.advRect ? X10UI.advRect() : null;   // v10 ponsel (pemilik 21 Des): "saat user klik advance, preview tidak tertutup"
    if (xa) { advBox.style.left = pr.left + 'px'; advBox.style.width = pr.width + 'px'; advBox.style.top = xa.t + 'px'; advBox.style.maxHeight = xa.h + 'px'; advBox.style.height = xa.h + 'px'; return; }
    advBox.style.height = '';
    if (isMobile()) { advBox.style.maxHeight = ''; advBox.style.left = pr.left + 'px'; advBox.style.width = pr.width + 'px'; advBox.style.top = Math.max(70, br.top - h - 10) + 'px'; return; }
    advBox.style.width = '';
    // v10 (pemilik 19 Des: "advance tetap membuka box baru seperti sebelumnya di kanan dari box kiri"): posisi v5, tetapi berhenti
    // di atas bar alat panggung di dasar layar bila bar itu ada di bawah kotak
    var bot = pr.bottom, tl = document.getElementById('tools'), tr = tl && tl.offsetHeight ? tl.getBoundingClientRect() : null, ax = html.classList.contains('lay3') ? pr.right + 14 : pr.left - 14 - w;
    if (tr && tr.left < ax + w && tr.right > ax && tr.top < bot) bot = tr.top - 12;
    advBox.style.maxHeight = (bot - pr.top) + 'px';   // kotak Advance tidak pernah lebih tinggi dari panel: tepi atas/bawah sejajar panel
    h = advBox.offsetHeight;
    advBox.style.top = Math.max(pr.top, Math.min(br.top + br.height / 2 - h / 2, bot - h)) + 'px';
    advBox.style.left = ax + 'px';
  }
  function advOpen(mode) {
    if (mode === true) mode = 'adv';
    var p = kList[kI];
    if (mode === 'adv' && p && p.model) { var pc = pcFor(p) || (pcz = { pid: p.id }); pc.open = true; if (!pc.w0) pcInit(p); }   // dimensi model asli langsung tampil
    if (mode) advBox.dataset.mode = mode;
    var was = advBox.classList.contains('is-on');
    if (mode && !was) rvxClose();   // satu kotak samping saja: Advance atau foto pembeli
    advBox.classList.toggle('is-on', !!mode); advBox.setAttribute('aria-hidden', mode ? 'false' : 'true');
    advBtn.setAttribute('aria-expanded', mode === 'adv' ? 'true' : 'false'); advBtn.classList.toggle('is-on', mode === 'adv');
    if (mode === 'adv') { pcRender(); czLazy($('#pdPc')); czReserve(); }
    if (mode) advBox.scrollTop = 0;
    advPlace();
    /* C136.5 + C137.3 (pemilik, 18 Nov): Advance terbuka dengan transisi — seluruh kotak geser kiri → kanan (CSS),
       isinya masuk satu per satu dari bawah ke atas, searah kotak. Menutup: kotak geser kanan → kiri. */
    if (ANIM && mode && !was) {
      var kids = $$('.adv__main > *', advBox).filter(function (n) { return !n.hidden && n.offsetHeight; }), from = -14;   // C137.3: searah kotak, kiri → kanan
      G.killTweensOf(kids);
      G.fromTo(kids, { opacity: 0, x: from }, { opacity: 1, x: 0, duration: .5, delay: .06, ease: 'expo.out', stagger: { each: .03, from: 'end' }, clearProps: 'opacity,transform' });
    }
  }
  [[advBtn, 'adv']].forEach(function (x) {
    x[0].addEventListener('click', function (e) {
      e.stopPropagation();
      var on = advMode() !== x[1];
      if (on && isMobile() && !(window.X10UI && X10UI.advPrep && X10UI.advPrep())) { x[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(advPlace, 450); }   // ponsel: kotak muncul di atas tombol, tombol harus terlihat
      advOpen(on ? x[1] : false);
    });
  });
  $('#pdAdvVar').addEventListener('click', function (e) { var b = e.target.closest('[data-v]'), p = kList[kI]; if (b && p) setVariant(p, { v: +b.dataset.v }); });
  (function () {   // klik di luar kotak (bukan seret / gulir) menutup
    var d0 = null;
    document.addEventListener('pointerdown', function (e) { d0 = advBox.classList.contains('is-on') && !advBox.contains(e.target) && !advBtn.contains(e.target) && !(e.target.closest && e.target.closest('#xPv, #tools, #xLook')) ? { x: e.clientX, y: e.clientY } : null; }, true);   // v10 ponsel: pratinjau & alat 3D tidak menutup Advance
    document.addEventListener('pointerup', function (e) { var d = d0; d0 = null; if (d && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 7) advOpen(false); }, true);
  })();
  pd.addEventListener('scroll', advPlace, { passive: true });
  addEventListener('resize', advPlace);
  $('#pdWa').addEventListener('click', function () { setTimeout(function () { advOpen(false); }, 0); });
  /* ---- Sesuaikan produk katalog (model 3D asli): ukuran & warna kaki/base ----
     Yang diubah adalah item itu sendiri (GLB), bukan rancangan Customize baru.
     Harga = harga varian × (lebar/lebar asli) × (dalam/dalam asli) × faktor finishing (aturan pemilik: dikali rasio tiap ukuran)
     (+ tambahan finishing) — finishing memakai tabel Material › besi di Developer Settings › Harga. */
  var pcz = null;   // { pid, w, d, w0, d0, metal, metal0, open }
  var pcFor = function (p) { return p && pcz && pcz.pid === p.id ? pcz : null; };
  var pcChanged = function (pc) { return !!pc && (pc.w !== pc.w0 || pc.d !== pc.d0 || pc.metal !== pc.metal0); };
  function pcPrice(base, pc) {
    if (!base || !pc) return base;
    var f = (pc.w / pc.w0) * (pc.d / pc.d0), add = 0;
    if (pc.metal !== pc.metal0 && window.XC && XC.matPrice) { var a = XC.matPrice('metal.' + pc.metal), b = XC.matPrice('metal.' + pc.metal0); f *= (a.f || 1) / (b.f || 1); add = (a.add || 0) - (b.add || 0); }
    return Math.round((base * f + add) / 100) * 100;
  }
  function pcLabel(pc) { var m = window.XC && XC.find(XC.METAL, pc.metal); return 'W ' + Math.round(pc.w) + ' · D ' + pc.d + ' cm' + (m ? ' · ' + L(m) : ''); }
  // harga & label varian setelah penyesuaian (untuk halaman produk & kotak bawah)
  function pcCur(p, c) { var pc = pcFor(p); if (!pcChanged(pc) || !c.price) return c; var o = {}; for (var k in c) o[k] = c[k]; o.price = pcPrice(c.price, pc); o.was = null; o.label = (c.label ? c.label + ' · ' : '') + pcLabel(pc); return o; }
  function nearMetal(hex) {
    if (!hex || !window.XC) return 'brass';
    var t = parseInt(hex.slice(1), 16), best = null, bd = 1e9;
    XC.METAL.forEach(function (m) { var v = parseInt(m.hex.slice(1), 16), d = Math.abs((t >> 16) - (v >> 16)) + Math.abs((t >> 8 & 255) - (v >> 8 & 255)) + Math.abs((t & 255) - (v & 255)); if (d < bd) { bd = d; best = m.id; } });
    return best;
  }
  function pcApply() {
    var p = kList[kI], pc = pcFor(p);
    if (!pc || !XW.reshapeModel || !(furniture.kind === 'product' && furniture.p === p)) return;
    var m = XC.find(XC.METAL, pc.metal);
    XW.reshapeModel({ w: pc.w, d: pc.d, metal: pc.metal === pc.metal0 || !m ? null : { hex: m.hex, rough: m.rough, metalness: m.id === 'ivory' ? .2 : 1 } });
  }
  function pcRender() {
    var p = kList[kI], box = $('#pdPc'), pc = pcFor(p);
    if (!box) return;
    box.hidden = !(pc && pc.open); pcMetal(p, pc);
    if (!pc || !pc.open) { box.innerHTML = ''; return; }
    if (!pc.w0) { box.innerHTML = '<p class="note">' + T('Memuat model 3D…') + '</p>'; return; }
    var rng = function (k, lab, v, min, max, step) {
      return '<div class="cz-g"><p class="og__h"><span>' + lab + '</span><b>' + v + ' cm</b></p><input class="rng" type="range" style="--p:' + ((v - min) / (max - min) * 100).toFixed(1) + '%" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '" data-pc="' + k + '" aria-label="' + esc(lab) + '"><p class="rng__ends"><span>' + min + ' cm</span><span>' + max + ' cm</span></p></div>';
    };
    // C137.2 (pemilik): "Ukuran asli" disisipkan di baris judul & selalu ada (tersembunyi) — muncul/hilang dengan pudar, isi di bawahnya tidak bergeser
    var wasOn = !!$('.pc__r.is-on', box), on = pcChanged(pc);
    box.innerHTML = '<p class="og__h pc__h"><span>' + T('Ukuran') + '</span><button type="button" class="mini pc__r' + (wasOn ? ' is-on' : '') + '" data-pc-reset' + (on ? '' : ' tabindex="-1" aria-hidden="true"') + '>' + T('Ukuran asli') + '</button></p>' +
      '<p class="note pc__n">' + T('Model asli diubah langsung — lengan & kaki tetap, bagian tengah yang menyesuaikan.') + '</p>' +
      rng('w', T('Lebar'), Math.round(pc.w), Math.floor(pc.wMin * 10) / 10, Math.ceil(pc.wMax * 10) / 10, pc.wStep) + (pc.tile ? '<p class="note pc__ch">' + T('{n} lajur channel', { n: pc.tile.n0 + Math.round((pc.w - pc.w0) / pc.tile.pitch) }) + '</p>' : '') + rng('d', T('Kedalaman'), pc.d, pc.dMin, pc.dMax, 1);
    pcResetBtn(pc, box);
  }
  function pcResetBtn(pc, box) {
    var r = $('.pc__r', box || $('#pdPc')); if (!r) return;
    var on = pcChanged(pc); if (r.classList.contains('is-on') === on) return;
    void r.offsetWidth; r.classList.toggle('is-on', on);
    if (on) r.removeAttribute('tabindex'); else r.tabIndex = -1;
    r.setAttribute('aria-hidden', on ? 'false' : 'true');
  }
  // warna kaki & base: bagian tertutup (dibuka bila diklik), di bawah varian
  function pcMetal(p, pc) {
    var el = $('#pdPcM'); if (!el) return;
    var on = !!(pc && pc.open && pc.w0 && pc.hasMetal); el.hidden = !on;
    if (!on) { el.innerHTML = ''; return; }
    var mg = { id: 'metal', type: 'swatch' }, cm0 = XC.find(XC.METAL, pc.metal);
    el.innerHTML = '<details class="adv__acc"' + (pc.mOpen ? ' open' : '') + '><summary><span>' + T('Warna kaki & base') + '</span><b>' + esc(cm0 ? L(cm0) : '') + '</b><svg><use href="#i-arrow"/></svg></summary>' +
      '<div class="cz-grid">' + XC.METAL.map(function (m) { return cell(mg, m, m.id === pc.metal, false); }).join('') + '</div></details>';
    czLazy(el);
  }
  // ukuran asli diambil dari model yang tampil di panggung (ditunggu bila belum termuat)
  function pcInit(p, tries) {
    var pc = pcFor(p); if (!pc || pc.w0) return;
    var info = furniture.kind === 'product' && furniture.p === p && XW.modelInfo && XW.modelInfo();
    if (!info) { if ((tries || 0) < 40) setTimeout(function () { pcInit(p, (tries || 0) + 1); }, 250); return; }
    var r5 = function (v) { return Math.round(v / 5) * 5; };
    pc.w0 = pc.w = info.w; pc.d0 = pc.d = info.d;
    pc.wMin = r5(info.w * .75); pc.wMax = r5(info.w * 1.35); pc.wStep = 5; pc.dMin = Math.round(info.d * .85); pc.dMax = Math.round(info.d * 1.2);
    // model bermodul channel: lebar bertambah per lajur (channel baru), bukan diregangkan
    if (info.tile) { var tp = info.tile.pitch; pc.tile = info.tile; pc.wStep = tp; pc.wMin = info.w - (info.tile.n0 - 1) * tp; pc.wMax = info.w + 6 * tp; }
    pc.hasMetal = info.metals > 0 && p.series !== 'cubix'; pc.metal0 = pc.metal = nearMetal(info.metalHex);   // CUBIX: kaki kayu mengikuti produk, tanpa warna kaki
    pcRender();
  }
  function pcUpdate() {
    var p = kList[kI];
    pcApply();
    var c = pcCur(p, cur(p));
    $('#pdPrice').innerHTML = c.price ? '' : '<b>' + T('Melalui penawaran') + '</b>';   // v10: harga satu kali (kotak Beli)
    $('#pdPrice').hidden = !!c.price;
    productDetail(p);
  }
  $('#pdPc') && $('#pdPc').addEventListener('input', function (e) {
    var t = e.target; if (!t.dataset.pc) return;
    var pc = pcFor(kList[kI]); if (!pc) return;
    pc[t.dataset.pc] = t.dataset.pc === 'w' && pc.tile ? Math.round((pc.w0 + Math.round((+t.value - pc.w0) / pc.tile.pitch) * pc.tile.pitch) * 10) / 10 : +t.value;
    var ch = $('#pdPc .pc__ch'); if (ch && pc.tile) ch.textContent = T('{n} lajur channel', { n: pc.tile.n0 + Math.round((pc.w - pc.w0) / pc.tile.pitch) });
    t.style.setProperty('--p', ((t.value - t.min) / (t.max - t.min) * 100).toFixed(1) + '%');
    var b = t.parentNode.querySelector('.og__h b'); if (b) b.textContent = Math.round(pc[t.dataset.pc]) + ' cm';
    pcResetBtn(pc);
    pcUpdate();
  });
  $('#pdPc') && $('#pdPc').addEventListener('change', function () { pcRender(); });
  $('#pdPcM').addEventListener('toggle', function (e) { var pc = pcFor(kList[kI]); if (pc && e.target.tagName === 'DETAILS') pc.mOpen = e.target.open; }, true);
  $('#pdPcM').addEventListener('click', function (e) {
    var pc = pcFor(kList[kI]), b = e.target.closest('[data-v]'); if (!pc || !b) return;
    pc.metal = b.dataset.v; pc.mOpen = true; pcRender(); pcUpdate();
  });
  $('#pdPc') && $('#pdPc').addEventListener('click', function (e) {
    var pc = pcFor(kList[kI]); if (!pc) return;
    var b = e.target.closest('[data-v]');
    if (b) { pc.metal = b.dataset.v; pcRender(); pcUpdate(); czLazy($('#pdPc')); return; }
    if (e.target.closest('[data-pc-reset]')) { pc.w = pc.w0; pc.d = pc.d0; pc.metal = pc.metal0; pcRender(); pcUpdate(); }
  });
  $('#pdCustom').addEventListener('click', function () {
    var p = kList[kI]; if (!p) return;
    advOpen(false);   // tombol ada di kotak Advance (hanya produk tanpa model 3D asli)
    openCustomize(p);
  });
  enter.koleksi = function () {
    rvIndex();   // ringkasan ulasan + angka terjual dimuat sebelum panel produk dibuka (C137.4: label terjual tidak muncul belakangan)
    if (!kReady) { kReady = true; renderGrid(); }
    // C105: detail produk yang terbuka = barang di panggung & kartu bawah (dulu panel VERK, panggung masih rancangan Customize)
    var p = pd.classList.contains('is-on') && kList[kI]; if (p && !(furniture.kind === 'product' && furniture.p === p && stageKind === 'product')) showProduct(p);
  };
  leave.koleksi = function (to) { if (to !== 'customize' && to !== 'bayar') closePd(); };

  /* ======================================================================
     TAS — baris = produk (+ varian & sub-varian) atau rancangan Customize
     ====================================================================== */
  function loadBag() {
    var b = store.get('xv5_bag2', null);
    // rancangan custom lama di tas → spesifikasi sekarang (mis. back=channel → backTuft)
    if (b) { Object.keys(b).forEach(function (k) { var e = b[k]; if (e && e.type === 'custom' && e.cfg && window.XC && window.XC.normalize) { try { window.XC.normalize(e.cfg); } catch (err) {} } }); return b; }
    b = {};
    var old = store.get('xv5_bag', {});
    Object.keys(old).forEach(function (id) { if (typeof old[id] === 'number' && byId[id]) b[id + '|-1|-1'] = { id: id, v: -1, s: -1, q: old[id] }; });
    return b;
  }
  var bag = loadBag();
  // C99: rancangan custom tidak dibayar di situs — sisa rancangan di tas pindah ke Profil › Rancangan (Minta penawaran dari sana)
  (function () {
    var list = store.get('xv5_designs', []), moved = 0;
    Object.keys(bag).forEach(function (k) { var e = bag[k]; if (!e || e.type !== 'custom') return; list.unshift({ id: 'D' + Date.now().toString(36).toUpperCase() + moved, created: Date.now(), title: e.title, sub: e.sub, mat: e.mat, cfg: e.cfg, price: e.price, img: e.img, base: e.base || null }); delete bag[k]; moved++; });
    if (moved) { store.set('xv5_designs', list.slice(0, 30)); store.set('xv5_bag2', bag); }
  })();
  // harga rancangan custom dihitung ulang dari tabel harga terbaru (Developer Settings › Harga)
  function customUnit(cfg, fallback) { if (!cfg || !window.XC) return fallback; try { var c = JSON.parse(JSON.stringify(cfg)); c.qty = 1; return window.XC.estimate(c) || fallback; } catch (err) { return fallback; } }
  function line(e) {
    if (e.type === 'quote') return { key: e.id, custom: true, quote: true, p: { id: e.code, name: e.title, type: e.sub }, c: { price: e.price, label: T('Penawaran') + ' ' + e.code + (e.sub ? ' · ' + e.sub : ''), img: e.img }, q: e.q, total: e.price * e.q, e: e };
    if (e.type === 'cubix') { var cp = cbxPrice(e.cfg); if (!cp.total) return null; return { key: e.id, custom: true, p: { id: e.id, name: e.title, type: e.sub }, c: { price: cp.total, label: e.sub, img: e.img }, q: e.q, total: cp.total * e.q, e: e }; }
    if (e.type === 'custom') { var up = customUnit(e.cfg, e.price); return { key: e.id, custom: true, p: { id: e.id, name: e.title, type: e.sub }, c: { price: up, label: e.mat ? e.sub + ' · ' + e.mat : e.sub, img: e.img }, q: e.q, total: up * e.q, e: e }; }
    var p = byId[e.id]; if (!p) return null;
    var c = cur(p, { v: e.v, s: e.s, kit: e.kit });
    if (!c.price) return null;
    var key = e.id + '|' + e.v + '|' + e.s + (e.kit ? '|r' + e.kit.rail + 'e' + e.kit.eu + 'u' + e.kit.usb : '');
    if (e.pil != null && e.pil >= 0) { var o2 = {}; for (var k2 in c) o2[k2] = c[k2]; o2.label = (c.label ? c.label + ' · ' : '') + cbxPilLab(p, e.v, e.pil); c = o2; key += '|p' + e.pil; }   // CUBIX: warna bantal
    if (e.pc) { var o = {}; for (var k in c) o[k] = c[k]; o.price = pcPrice(c.price, e.pc); o.label = (c.label ? c.label + ' · ' : '') + pcLabel(e.pc); c = o; key += '|' + e.pc.w + 'x' + e.pc.d + e.pc.metal; }
    return { key: key, p: p, c: c, q: e.q, total: c.price * e.q, e: e };
  }
  function bagLines() { return Object.keys(bag).map(function (k) { return line(bag[k]); }).filter(Boolean); }
  function cleanBag() { Object.keys(bag).forEach(function (k) { if (!line(bag[k])) delete bag[k]; }); }
  cleanBag();
  function bagCount() { return bagLines().reduce(function (n, l) { return n + l.q; }, 0); }
  function sumOf(lines) { return lines.reduce(function (n, l) { return n + l.total; }, 0); }
  function thumbOf(l) {
    if (l.custom) return l.c.img ? '<img class="is-snap" src="' + l.c.img + '" alt="">' : '<svg><use href="#i-ruler"/></svg>';
    return thumbImg(l.p, src(l.c.img || l.p.img, 768));
  }
  function lineHtml(l, controls) {
    return '<li data-k="' + esc(l.key) + '"><div class="list__th">' + thumbOf(l) + '</div>' +
      '<div><p class="list__n"><span>' + esc(l.p.name) + '</span>' + (l.custom ? '<span class="tag tag--gold">Custom</span>' : '') + '</p>' +
      '<p class="list__v">' + esc(String(l.c.label || l.p.type || '').split(' · ').map(function (x) { return T(x); }).join(' · ')) + '</p>' + (controls ? '<p class="list__p">' + rupiah(l.c.price) + '</p>' : '') + '</div>' +
      '<div class="list__r">' + (controls
        ? (l.e && l.e.type === 'custom' ? '<button class="rm" type="button" data-edit>' + T('Ubah rancangan') + '</button>' : '') + '<div class="stepper"><button type="button" data-d="-1" aria-label="' + T('Kurangi') + '"><svg><use href="#i-minus"/></svg></button><span>' + l.q + '</span><button type="button" data-d="1" aria-label="' + T('Tambah') + '"><svg><use href="#i-plus"/></svg></button></div><button class="rm" type="button" data-rm>' + T('Hapus') + '</button>'
        : '<span class="list__p">' + rupiah(l.total) + '</span>' + (l.q > 1 ? '<span class="list__v">' + l.q + ' × ' + rupiah(l.c.price) + '</span>' : '')) + '</div></li>';
  }
  // C106: angka yang berubah naik dari bawah (220 ms, transform & opacity) — selaras aturan bawah → atas
  function rollUp(el) { if (!ANIM || !el || !el.animate) return; el.animate([{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.23, 1, .32, 1)' }); }
  function renderBag() {
    var lines = bagLines(), n = bagCount(), q0 = {}, t0 = $('#bagTotal').textContent, n0 = $('#bagItems').textContent;
    $$('#bagList li').forEach(function (li) { var sp = li.querySelector('.stepper span'); if (sp) q0[li.dataset.k] = sp.textContent; });
    $('#bagCount').textContent = n || ''; $('#bagCount').dataset.n = n; $('#bagItems').textContent = n;
    $('#bagEmpty').classList.toggle('is-on', !lines.length);
    $('#bagFoot').hidden = !lines.length;
    $('#bagList').innerHTML = lines.map(function (l) { return lineHtml(l, true); }).join('');
    cutThumbs($('#bagList'));
    $('#bagTotal').textContent = rupiah(sumOf(lines));
    var bn = $('#bagNote'), ez = lines.length && etaInfo();
    var bs = ez && ez.known ? shipOf(lines, ez.a) : null;
    if (bn && ez) bn.textContent = T('Tiba ± {d}', { d: etaText(lines.some(function (l) { return l.custom; }), ez.z) }) + ' · ' + (ez.known ? (bs.cost == null ? T(bs.why === 'kargo' ? 'ongkir kargo dikonfirmasi admin' : 'ongkir dikonfirmasi admin') : bs.cost ? T('ongkir {x}', { x: rupiah(bs.cost) }) : T('ongkir gratis')) + ' · ' + ez.where : T('perkiraan {z}', { z: T(ez.z.label) }) + ' · ' + T('ongkir dihitung dari alamat di checkout'));
    if (current === 'tas') {
      $$('#bagList li').forEach(function (li) { var sp = li.querySelector('.stepper span'); if (sp && q0[li.dataset.k] != null && q0[li.dataset.k] !== sp.textContent) { rollUp(sp); rollUp(li.querySelector('.list__p')); } });
      if (t0 !== $('#bagTotal').textContent) rollUp($('#bagTotal'));
      if (n0 !== String(n)) rollUp($('#bagItems'));
    }
    store.set('xv5_bag2', bag);
    if (current === 'tas') detailMode();
  }
  $('#bagList').addEventListener('click', function (e) {
    var li = e.target.closest('li'); if (!li) return;
    var k = li.dataset.k, d = e.target.closest('[data-d]'), en = bag[k];
    if (!en) return;
    if (d) { en.q = clamp(en.q + (+d.dataset.d), 0, 99); if (!en.q) delete bag[k]; renderBag(); }
    else if (e.target.closest('[data-rm]')) { delete bag[k]; renderBag(); }
    else if (e.target.closest('[data-edit]')) { openDesign(en); }
    else if (e.target.closest('.list__th, .list__n')) { if (en.type === 'cubix') cbxOpen(en.cfg); else if (en.type === 'custom') openDesign(en); else openProduct(byId[en.id]); }
  });
  function entryOf(p, q) { var s = selOf(p), pc = pcFor(p), e = { id: p.id, v: p.variants && p.variants.length ? s.v : -1, s: p.variants && p.variants.length ? s.s : -1, q: q || 1 }; if (p.id === KIT_ID) e.kit = kitCur(p, kitOf(p)).kit; if (isCbxFab(p) && cbxPS(p).pil >= 0) e.pil = cbxPS(p).pil; /* CUBIX: warna bantal beda */ if (pcChanged(pc)) e.pc = { w: pc.w, d: pc.d, w0: pc.w0, d0: pc.d0, metal: pc.metal, metal0: pc.metal0 }; return e; }
  /* masuk tas: gambar barang melayang dari tombol yang diklik ke ikon tas di header (lengkung), lalu ikon tas "menangkap" + angka berdenyut */
  var lastTap = null;
  document.addEventListener('pointerdown', function (e) { lastTap = e.target.closest ? e.target.closest('button, a') : null; }, true);
  function bump(img) {
    var b = $('#bagBtn');
    var hit = function () { b.classList.remove('is-bump', 'is-catch'); void b.offsetWidth; b.classList.add('is-bump', 'is-catch'); };
    var fr = lastTap && document.body.contains(lastTap) ? lastTap.getBoundingClientRect() : null, to = b.getBoundingClientRect();
    if (REDUCED || !b.animate || !fr || !fr.width || !to.width) { hit(); return; }
    var x0 = fr.left + fr.width / 2, y0 = fr.top + fr.height / 2, x1 = to.left + to.width / 2, y1 = to.top + to.height / 2;
    var cx = x0 + (x1 - x0) * .2, cy = Math.min(y0, y1) - Math.max(80, Math.abs(x1 - x0) * .16);
    var el = document.createElement('div'); el.className = 'fly' + (img ? '' : ' fly--ic');
    el.innerHTML = img ? '<img src="' + esc(img) + '" alt="">' : '<svg><use href="#i-bag"/></svg>';
    document.body.appendChild(el);
    var kf = [];
    for (var i = 0; i <= 20; i++) {
      var t = i / 20, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      var s = t < .12 ? .35 + t / .12 * .75 : 1.1 - (t - .12) / .88 * .82;
      kf.push({ transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + s.toFixed(3) + ')', opacity: t < .08 ? t / .08 : t > .9 ? (1 - t) / .1 : 1, offset: t });
    }
    var an = el.animate(kf, { duration: 700, easing: 'cubic-bezier(.77, 0, .175, 1)', fill: 'forwards' });
    an.onfinish = function () { el.remove(); hit(); };
  }
  function addToBag(p, q) {
    if (!p) return;
    var e = entryOf(p, q), l = line(e);
    if (!l) return;
    if (bag[l.key]) bag[l.key].q = clamp(bag[l.key].q + e.q, 1, 99); else bag[l.key] = e;
    renderBag(); bump(src(l.c.img || p.img, 240)); xt('AddToCart', { ids: [p.id], value: (l.c.price || 0) * e.q || undefined, name: p.name });
    notice(T('{name} × {q} ditambahkan ke tas', { name: p.name, q: e.q }), { t: T('Lihat tas'), fn: function () { go('tas'); } });
  }
  function addEntry(e) { bag[e.id] = e; renderBag(); var le = line(e); xt('AddToCart', { ids: [le && le.p ? le.p.id : e.id], value: le && le.total || undefined, name: e.title }); bump(le && le.c && le.c.img ? le.c.img : null); notice(T('{name} × {q} ditambahkan ke tas', { name: e.title, q: e.q }), { t: T('Lihat tas'), fn: function () { go('tas'); } }); }
  function buyNow(p, q) { if (!p) return; var e = entryOf(p, q); if (line(e)) openPay([e], 'produk'); }
  /* ======================================================================
     RUANG — beberapa furnitur tampil bersama di panggung (tersimpan di perangkat)
     Tambah dari Customize (rancangan) atau halaman produk; geser di panggung untuk menata.
     ====================================================================== */
  var roomList = function () { return store.get('xv5_room', []); };
  /* riwayat Ruang (Ctrl+Z / Ctrl+Shift+Z): keadaan sebelum tiap simpan dicatat; satu geser / putar / preset = satu langkah */
  var roomHist = { u: [], r: [], quiet: false };
  var shell = store.get('xv5_shell', null);   // ruangan (null = tanpa ruangan)
  var roomSnap = function (l, s) { return JSON.stringify({ l: l, s: s === undefined ? shell : s }); };
  function histPush(next) { if (roomHist.quiet) return; var prev = roomSnap(roomList()); if (prev !== next) { roomHist.u.push(prev); if (roomHist.u.length > 60) roomHist.u.shift(); roomHist.r = []; } }
  function roomSave(l) { histPush(roomSnap(l)); store.set('xv5_room', l); roomBadge(); }
  function shellSave(s) { var ty = shell && shell.type; histPush(roomSnap(roomList(), s)); shell = s; store.set('xv5_shell', s); if (XW.roomShell) XW.roomShell(shell); renderShell(); if ((s && s.type) !== ty && $('#roomPre')) renderRoomPre(); }
  function roomStep(back) {
    var from = back ? roomHist.u : roomHist.r, to = back ? roomHist.r : roomHist.u;
    if (!from.length) return false;
    var before = roomList(), snap = JSON.parse(from.pop()), next = snap.l, shellChanged = JSON.stringify(snap.s) !== JSON.stringify(shell);
    to.push(roomSnap(before));
    roomHist.quiet = true; roomSave(next); if (shellChanged) shellSave(snap.s); roomHist.quiet = false;
    renderRoom(); if (shellChanged) shellEdRender();
    // isi sama (hanya posisi / putaran berubah) → geser di panggung tanpa memuat ulang
    var ids = function (l) { return l.map(function (e) { return e.rid; }).sort().join(); };
    if (current === 'ruang' && XW.roomSet && ids(before) === ids(next)) next.forEach(function (e) { XW.roomSet(e.rid, { x: e.x || 0, z: e.z || 0, ry: e.ry || 0 }); });
    else if (current === 'ruang') roomStage();
    return true;
  }
  function roomBump() { var b = $('#railMore'); if (b) { b.classList.remove('is-bump'); void b.offsetWidth; b.classList.add('is-bump'); } }   // Ruang di rail › More
  function roomBadge() { var n = roomList().length, b = $('#roomCount'); if (b) { b.textContent = n || ''; b.dataset.n = n; } }
  // perkiraan lebar (m) untuk penempatan awal berjajar
  function roomWidth(e) {
    if (e.kind === 'acc') return .4;
    if (e.kind === 'custom') return (+e.cfg.w || (e.cfg.dia ? +e.cfg.dia : 0) || (e.cfg.mattress ? +e.cfg.mattress + 10 : 100)) / 100;
    var p = byId[e.pid]; return p ? ((p.cat === 'seats' ? 2 : p.cat === 'tables' ? 1.3 : p.cat === 'bedframe' ? 1.8 : 1)) : 1.2;
  }
  function roomAdd(e) {
    var l = roomList(), right = l.reduce(function (m, x) { return Math.max(m, (x.x || 0) + roomWidth(x) / 2); }, -1e9);
    e.rid = 'R' + Date.now().toString(36); e.ry = 0; e.z = 0;
    e.x = l.length ? +(right + .35 + roomWidth(e) / 2).toFixed(2) : 0;
    l.push(e); roomSave(l);
    if (current === 'ruang') {
      renderRoom(); roomDetail();
      var en = roomEntry(e), ap = en && XW.roomAppend ? XW.roomAppend(en, true) : Promise.resolve(false);
      ap.then(function (ok) { if (!ok) roomStage(); });
      notice(T('{name} ditambahkan ke ruang', { name: e.title }));
      return;
    }
    notice(T('{name} ditambahkan ke ruang', { name: e.title }) + ' · ' + T('Lihat ruang'));
    roomBump();
  }
  var ROOM_MODEL = { 'scandus-dining-table': 'assets/items/scandus-dining-table/model-ai.glb' };   // dipakai di Ruang saja
  function roomEntries() { return roomList().map(roomEntry).filter(Boolean); }
  function roomEntry(e) {
    {
      if (e.kind === 'acc') return ACC_BY[e.k] ? { rid: e.rid, kind: 'acc', k: e.k, x: e.x, z: e.z, y: e.y, ry: e.ry, on: e.on } : null;
      if (e.kind === 'custom') return { rid: e.rid, kind: 'custom', cfg: XC.normalize(JSON.parse(JSON.stringify(e.cfg))), x: e.x, z: e.z, ry: e.ry };
      var p = byId[e.pid]; if (!p) return null;
      var c = cur(p, { v: e.v, s: e.s });
      var mdl = modelOf(p, c) || ROOM_MODEL[p.id];
      return mdl ? { rid: e.rid, kind: 'model', url: src(mdl), p: p, x: e.x, z: e.z, ry: e.ry, flip: e.flip, hex: c.hex, ai: !modelOf(p, c) } : { rid: e.rid, kind: 'photo', url: src(c.img || p.img, 1024), p: p, x: e.x, z: e.z, ry: e.ry };
    }
  }
  function roomPrice(e) { if (e.kind === 'acc') return 0; if (e.kind === 'custom') return customUnit(e.cfg, e.price); var p = byId[e.pid]; return p ? cur(p, { v: e.v, s: e.s }).price || 0 : 0; }
  function renderRoom() {
    var l = roomList(), box = $('#roomList'); if (!box) return;
    $('#roomEmpty').classList.toggle('is-on', !l.length);
    roomStageCta();
    $('#roomFoot').hidden = !l.length;
    box.innerHTML = l.map(function (e) {
      var acc = e.kind === 'acc';
      return '<li data-rid="' + e.rid + '"' + (acc ? ' class="is-acc"' : '') + '><div class="list__th">' + (acc ? accIcon(e.k) : e.img ? '<img class="is-snap" src="' + e.img + '" alt="">' : '<svg><use href="#i-ruler"/></svg>') + '</div>' +
        '<div><p class="list__n"><span>' + esc(acc ? T(ACC_BY[e.k] ? ACC_BY[e.k][1] : e.title) : e.title) + '</span>' + (e.kind === 'custom' ? '<span class="tag tag--gold">Custom</span>' : '') + '</p><p class="list__v">' + esc(acc ? T('Aksesoris · styling') : e.sub || '') + '</p>' + (acc ? '' : '<p class="list__p">' + rupiah(roomPrice(e)) + '</p>') +
        '<div class="list__acts"><button class="mini" type="button" data-rot="-45">↺ 45°</button><button class="mini" type="button" data-rot="45">↻ 45°</button>' + (acc ? '' : '<button class="mini mini--gold" type="button" data-room-bag>' + T(e.kind === 'custom' ? 'Minta penawaran' : 'Ke tas') + '</button>') + '</div></div>' +
        '<div class="list__r"><button class="rm" type="button" data-room-rm>' + T('Hapus') + '</button></div></li>';
    }).join('');
    $('#roomTotal').textContent = rupiah(l.reduce(function (n, e) { return n + roomPrice(e); }, 0));
  }
  function roomDetail() {
    var l = roomList();
    setDetail({ name: T('Ruang Anda'), sub: T('{n} furnitur · geser untuk menata', { n: l.length }), cols: [], priceK: T('Total ruang'), price: rupiah(l.reduce(function (n, e) { return n + roomPrice(e); }, 0)) });
  }
  function roomStage() {
    stageKind = 'room'; roomDetail();
    return XW.ok && XW.showRoom ? XW.showRoom(roomEntries()) : Promise.resolve();
  }
  // quiet: penempatan otomatis barang baru — satu langkah urungkan dengan penambahannya
  XW.onRoomMove = function (rid, x, z, quiet, ry, y) { var l = roomList(); l.forEach(function (e) { if (e.rid === rid) { e.x = x; e.z = z; if (ry != null) e.ry = ((ry % 360) + 360) % 360; if (y != null) e.y = y; } }); if (quiet) { var q = roomHist.quiet; roomHist.quiet = true; roomSave(l); roomHist.quiet = q; } else roomSave(l); };
  // satu geser = satu langkah urungkan (furnitur + aksesoris yang ikut terbawa di atasnya)
  XW.onRoomMoves = function (mv, quiet) { var l = roomList(); mv.forEach(function (m) { l.forEach(function (e) { if (e.rid === m.rid) { e.x = m.x; e.z = m.z; if (m.y != null) e.y = m.y; } }); }); var q = roomHist.quiet; if (quiet) roomHist.quiet = true; roomSave(l); roomHist.quiet = q; };
  $('#roomList') && $('#roomList').addEventListener('click', function (e) {
    var li = e.target.closest('[data-rid]'); if (!li) return;
    var l = roomList(), it = l.filter(function (x) { return x.rid === li.dataset.rid; })[0]; if (!it) return;
    var b;
    if ((b = e.target.closest('[data-rot]'))) { it.ry = ((it.ry || 0) + +b.dataset.rot + 360) % 360; roomSave(l); if (XW.roomSet) XW.roomSet(it.rid, { ry: it.ry }); return; }
    if (e.target.closest('[data-room-rm]')) { roomSave(l.filter(function (x) { return x !== it; })); renderRoom(); if (XW.roomRemove && XW.roomRemove(it.rid)) roomDetail(); else roomStage(); return; }
    if (e.target.closest('[data-room-bag]')) {
      if (it.kind === 'custom') czQuote(it.cfg);
      else { var p = byId[it.pid]; if (p) { var en = { id: p.id, v: it.v, s: it.s, q: 1 }; if (it.pc) en.pc = it.pc; var ln = line(en); if (ln) { if (bag[ln.key]) bag[ln.key].q++; else bag[ln.key] = en; renderBag(); bump(); xt('AddToCart', { ids: [p.id], value: ln.c && ln.c.price || undefined, name: p.name }); notice(T('{name} × {q} ditambahkan ke tas', { name: p.name, q: 1 })); } } }
    }
  });
  $('#roomClear') && $('#roomClear').addEventListener('click', function () { roomSave([]); renderRoom(); roomStage(); });

  /* PRESET RUANG per jenis ruangan (koordinat untuk ukuran bawaan jenis itu; x, z meter, ry derajat, depan = +z).
     m: furnitur [id, x, z, ry] · a: aksesoris [kunci, indeks furnitur tempatnya | null, x?, z?] — tanpa x/z dicarikan
     permukaan otomatis (TV → kabinet, lampu → meja samping, bantal → sofa / ranjang). sh: ubah ruangan (mis. naikkan lukisan). */
  var ROOM_PRE = {
    tamu: [
      { l: 'Lounge', m: [['canis', -.1, -1.62, 0], ['rouled-nested-coffee-table', -.1, -.15, 0], ['guise-1-seater', -.85, 1.05, 155], ['guise-1-seater', .65, 1.05, -155], ['hexter', -1.95, -.9, 0]],
        a: [['rug', null, -.1, -.1], ['tray', 1], ['vase', 1], ['books', 1], ['cushion', 0], ['throw', 0], ['lamp', 4]] },
      { l: 'Keluarga + TV', m: [['gliza-tv-cabinet-stand', -.3, -2.15, 0], ['kyrios', -.3, .95, 180], ['recta', -.3, -.05, 0], ['astral-1-seater', -2.05, -.4, 90], ['hexter', 1.25, .95, 0]],
        a: [['rug', null, -.3, .25], ['tv', 0], ['candles', 0], ['books', 0], ['tray', 2], ['lamp', 4], ['cushion', 1], ['plant', null]],
        sh: function (s) { s.objs.forEach(function (o) { if (o.part === 'B' && (o.k === 'art' || o.k === 'frame')) o.v = Math.min(s.h - .9, 2.3); }); return s; } },
      { l: 'Percakapan', m: [['capra-signature-3s', -.2, -1.9, 0], ['pluq', -.2, -.75, 0], ['kyrios-1-seater', -1.75, -.75, 90], ['kyrios-1-seater', 1.35, -.75, -90], ['rhombio-puff-ottoman', -.2, .55, 0], ['aether-standing-side-floor-lamp', -1.55, -2.05, 0]],
        a: [['rugr', null, -.2, -.6], ['tray', 1], ['vase', 1], ['cushion', 0], ['cushion', 0], ['throw', 4]] },
      { l: 'Modern', m: [['astral-3-seater', -.2, -1.93, 0], ['hout', -.2, -.85, 0], ['guise-2-seater', 1.35, -.75, -90], ['hexter', -1.65, -.9, 0], ['aether-standing-side-floor-lamp', 1.2, -2.1, 0]],
        a: [['rug', null, -.1, -.85], ['bowl', 1], ['books', 1], ['lamp', 3], ['cushion', 0], ['cushion', 2], ['sculpture', 3]] }
    ],
    tidur: [
      { l: 'Master', m: [['somno', 0, -1.51, 0], ['hexter', -1.1, -2.07, 0], ['hexter', 1.1, -2.07, 0], ['rhombio-puff-ottoman', 0, .05, 0], ['kyrios-1-seater', 1.75, .9, -135], ['aether-standing-side-floor-lamp', 2.2, .3, 0]],
        a: [['rug', null, 0, -.55], ['lamp', 1], ['lamp', 2], ['cushion', 0], ['throw', 0], ['books', 3], ['plant', null]] },
      { l: 'Divan', m: [['poel', 0, -1.5, 0], ['hexter', -1.1, -2.07, 0], ['lucid', 1.9, -2.17, 0], ['astral-2-seater', 1.85, .5, -90], ['tesse-kursi-puff-ottoman', -.6, .35, 0]],
        a: [['rug', null, 0, -.5], ['lamp', 1], ['cushion', 0], ['throw', 0], ['cushion', 3], ['vase', 1], ['plant', null]] },
      { l: 'Suite + kerja', m: [['somno', -.6, -1.51, 0], ['hexter', .5, -2.07, 0], ['verk', 1.75, -2.07, 0], ['nora', 1.75, -1.4, 180], ['rhombio-puff-ottoman', -.6, .1, 0]],
        a: [['rug', null, -.6, -.55], ['lamp', 1], ['cushion', 0], ['throw', 0], ['clock', 1], ['books', 2]] }
    ],
    makan: [
      { l: 'Makan 8', m: [['scandus-dining-table', 0, -.1, 0], ['nora', -.7, -.85, 0], ['nora', 0, -.85, 0], ['nora', .7, -.85, 0], ['nora', -.7, .65, 180], ['nora', 0, .65, 180], ['nora', .7, .65, 180], ['nora', -1.45, -.1, 90], ['nora', 1.45, -.1, -90], ['gliza-tv-cabinet-stand', -.2, -2.15, 0]],
        a: [['candles', 0], ['vase', 0], ['bowl', 0], ['books', 9], ['sculpture', 9], ['lamp', 9]] },
      { l: 'Makan 6', m: [['scandus-dining-table', .2, 0, 0], ['nora', -.2, -.75, 0], ['nora', .6, -.75, 0], ['nora', -.2, .75, 180], ['nora', .6, .75, 180], ['nora', -1.25, 0, 90], ['nora', 1.65, 0, -90], ['gliza-tv-cabinet-stand', -.6, -2.15, 0], ['lucid', 2.45, -.9, -90]],
        a: [['tray', 0], ['vase', 0], ['candles', 7], ['books', 7], ['plant', null]] }
    ],
    kerja: [
      { l: 'Studio', m: [['trapezo', -.9, -1.9, 0], ['nora', -.9, -1.25, 180], ['kyrios-1-seater', 1.25, .55, -145], ['hexter', 1.95, .6, 0], ['lucid', 2.25, -.4, -90], ['aether-standing-side-floor-lamp', .6, .25, 0]],
        a: [['rugr', null, 1.3, .5], ['lamp', 0], ['books', 0], ['clock', 0], ['vase', 3], ['cushion', 2], ['plant', null]] },
      { l: 'Executive', m: [['trapezo', 0, -.3, 0], ['nora', 0, -.95, 0], ['nora', -.4, .45, 180], ['nora', .4, .45, 180], ['lucid', .22, -1.97, 0], ['guise-2-seater', 1.7, 1.1, -90]],
        a: [['rug', null, 0, -.15], ['lamp', 0], ['books', 0], ['clock', 0], ['cushion', 5], ['plant', null]] }
    ]
  };
  // tanpa ruangan: satu preset per jenis
  function roomPreList() {
    if (shell && ROOM_PRE[shell.type]) return ROOM_PRE[shell.type].map(function (p, i) { return { key: shell.type + ':' + i, l: p.l }; });
    return Object.keys(ROOM_PRE).map(function (k) { return { key: k + ':0', l: SHELLS[k].l }; });
  }
  function roomPreset(key) {
    var kk = key.split(':'), type = kk[0], P = ROOM_PRE[type] && ROOM_PRE[type][+kk[1]]; if (!P) return;
    var T0 = SHELLS[type], t = Date.now().toString(36);
    // ukuran ruangan berbeda: x mengikuti lebar, z dihitung dari tembok belakang
    var fx = function (x, z) { if (!shell) return [x, z]; return [+clamp(x * shell.w / T0.w, -shell.w / 2 + .3, shell.w / 2 - .3).toFixed(2), +clamp(-shell.d / 2 + (z + T0.d / 2), -shell.d / 2 + .3, shell.d / 2 - .3).toFixed(2)]; };
    var l = P.m.map(function (a, i) {
      var p = byId[a[0]]; if (!p) return null;
      var s = selOf(p), c = cur(p, s), xz = fx(a[1], a[2]);
      return { kind: 'product', pid: p.id, v: p.variants && p.variants.length ? s.v : -1, s: p.variants && p.variants.length ? s.s : -1, title: p.name, sub: c.label || p.type, img: src(c.img || p.img, 400), rid: 'R' + t + i, x: xz[0], z: xz[1], ry: a[3] };
    });
    var acc = (P.a || []).filter(function (a) { return ACC_BY[a[0]]; }).map(function (a, j) {
      var e = { kind: 'acc', k: a[0], title: ACC_BY[a[0]][1], sub: 'Aksesoris', rid: 'R' + t + 'a' + j, x: 0, z: 0, ry: 0 };
      if (a[1] != null) { if (!l[a[1]]) return null; e.on = l[a[1]].rid; }
      if (a[2] != null) { var xz = fx(a[2], a[3]); e.x = xz[0]; e.z = xz[1]; e.fixed = 1; }
      return e;
    }).filter(Boolean);
    l = l.filter(Boolean);
    roomSave(l);   // satu langkah urungkan: furnitur + aksesoris + perubahan ruangan
    var q = roomHist.quiet; roomHist.quiet = true;
    if (P.sh && shell && shell.type === type) shellSave(P.sh(JSON.parse(JSON.stringify(shell))));
    roomHist.quiet = q;
    renderRoom();
    var my = roomPreset.run = (roomPreset.run || 0) + 1;
    roomStage().then(function () {
      if (my !== roomPreset.run || current !== 'ruang') return;
      if (XW.roomTidy) XW.roomTidy();
      // aksesoris satu per satu setelah furnitur tampil → dicarikan permukaan yang tepat
      return acc.reduce(function (pr, e) {
        return pr.then(function () {
          if (my !== roomPreset.run || current !== 'ruang') return;
          var cl = roomList(), q2 = roomHist.quiet; cl.push(e); roomHist.quiet = true; roomSave(cl); roomHist.quiet = q2;
          return XW.roomAppend ? XW.roomAppend(roomEntry(e), !e.fixed) : null;
        });
      }, Promise.resolve()).then(function () { if (my === roomPreset.run) { renderRoom(); roomDetail(); } });
    });
  }
  /* ---------- RUANGAN: pilihan ruangan, ukuran, editor tembok / lantai / plafon / objek (ketuk di panggung) */
  /* gaya mewah (referensi: Minotti Home Stories 2025, Vincent Van Duysen, Joseph Dirand / Haussmann, lounge hotel) —
     menentukan lantai, feature wall, batu perapian, logam, tirai, karpet & cahaya cove */
  var STYLES = {
    minotti: { l: 'Italian', floor: 'oakwide', wall: { fin: 'walnut', col: '#cfc0aa' }, wallL: { fin: 'limewash', col: '#cfc0aa' }, ceil: { fin: 'paint', col: '#efe8dd' }, rug: { col: '#d9cfc0' }, cove: '#ffd6a0',
      sty: { id: 'minotti', stone: 'travertine', metal: '#8a6a45', curtain: '#e6dccb', frame: '#3a2c20' } },
    quiet: { l: 'Quiet luxury', floor: 'greyoak', wall: { fin: 'travertine', col: '#e2d9cb' }, wallL: { fin: 'limewash', col: '#e2d9cb' }, ceil: { fin: 'paint', col: '#ece6dc' }, rug: { col: '#d9cfbf' }, cove: '#ffe2bd',
      sty: { id: 'quiet', stone: 'travertine', metal: '#b08d57', curtain: '#f1ece3', frame: '#cbbca3' } },
    paris: { l: 'Parisian', floor: 'parquet', wall: { fin: 'boiserie', col: '#e8e0d3' }, wallL: { fin: 'limewash', col: '#e8e0d3' }, ceil: { fin: 'paint', col: '#efe9df' }, rug: { col: '#cbbfae' }, cove: '#ffe8c8', coveK: .18,
      sty: { id: 'paris', stone: 'calacatta', metal: '#b8924f', curtain: '#ece4d6', frame: '#b8924f' } },
    dark: { l: 'Dark luxe', floor: 'walnutdark', wall: { fin: 'smoked', col: '#3d3832' }, wallL: { fin: 'limewash', col: '#3d3832' }, ceil: { fin: 'paint', col: '#2e2a26' }, rug: { col: '#4a423b' }, cove: '#ffc27a', coveK: .45, coveL: .8, sun: .7,
      sty: { id: 'dark', stone: 'nero', metal: '#b08d57', curtain: '#6b5d50', frame: '#1c1712' } }
  };
  // jenis ruangan: ukuran, jendela lantai–plafon (tembok kiri, z), objek arsitektur & styling
  var SHELLS = {
    tamu: { l: 'Ruang tamu', w: 5.6, d: 4.8, h: 3.2, opens: [{ t: 'win', wall: 'L', u: -.85, w: 2.3, kind: 'full', cur: 1 }, { t: 'door', wall: 'B', u: 2.05, kind: 'panel', hinge: 'r', swing: 'in', open: 0 }], objs: function (s) { return [{ k: 'art', part: 'B', u: 0, v: 1.85 }, { k: 'fireplace', part: 'L', u: 1.45, v: 0 }, { k: s === 'paris' ? 'mirror' : 'frame', part: 'L', u: 1.45, v: s === 'paris' ? 2.05 : 1.85 }, { k: 'olive', part: 'F', u: -2.2, v: -1.85 }]; } },
    tidur: { l: 'Kamar tidur', w: 5.0, d: 4.8, h: 3.2, opens: [{ t: 'win', wall: 'L', u: -.4, w: 2.4, kind: 'full', cur: 1 }, { t: 'door', wall: 'L', u: 1.6, kind: 'panel', hinge: 'l', swing: 'in', open: 0 }], objs: function (s) { return [{ k: 'walllamp', part: 'B', u: -1.3, v: 1.2 }, { k: 'walllamp', part: 'B', u: 1.3, v: 1.2 }, { k: 'art', part: 'B', u: 0, v: 2.05 }, { k: 'olive', part: 'F', u: -1.95, v: -1.85 }].concat(s === 'paris' ? [{ k: 'chandelier', part: 'C', u: 0, v: -.6 }] : []); } },
    makan: { l: 'Ruang makan', w: 5.4, d: 4.8, h: 3.2, opens: [{ t: 'win', wall: 'L', u: -.7, w: 2.4, kind: 'full', cur: 1 }, { t: 'door', wall: 'L', u: 1.5, kind: 'double', hinge: 'l', swing: 'in', open: .35 }], objs: function (s) { return [{ k: s === 'paris' || s === 'dark' ? 'chandelier' : 'pendant', part: 'C', u: 0, v: 0 }, { k: s === 'paris' ? 'mirror' : 'art', part: 'B', u: 0, v: 1.75 }, { k: 'olive', part: 'F', u: -2.1, v: -1.85 }, { k: 'shelf', part: 'B', u: 1.85, v: 1.35 }]; } },
    kerja: { l: 'Ruang kerja', w: 5.0, d: 4.4, h: 3.2, opens: [{ t: 'win', wall: 'L', u: -.4, w: 2.2, kind: 'full', cur: 1 }, { t: 'door', wall: 'L', u: 1.35, kind: 'glass', hinge: 'l', swing: 'in', open: 0 }], objs: function () { return [{ k: 'shelf', part: 'B', u: 1.2, v: 1.25 }, { k: 'shelf', part: 'B', u: 1.2, v: 1.8 }, { k: 'art', part: 'B', u: -.9, v: 1.65 }, { k: 'olive', part: 'F', u: -1.95, v: -1.65 }]; } }
  };
  var oidOf = function () { return 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); };
  function shellFrom(k, style, keepSize) {
    style = STYLES[style] ? style : (shell && shell.style) || 'minotti';
    var T0 = SHELLS[k], S0 = JSON.parse(JSON.stringify(STYLES[style]));
    var s = { type: k, style: style, w: T0.w, d: T0.d, h: T0.h, opens: T0.opens.map(function (o) { return Object.assign({ id: opId() }, o); }), floor: S0.floor, wall: S0.wall, wallL: S0.wallL, ceil: S0.ceil, rug: S0.rug, cove: S0.cove, coveK: S0.coveK, coveL: S0.coveL, sun: S0.sun, sty: S0.sty };
    s.objs = T0.objs(style).map(function (o) { o.oid = oidOf(); if (o.k === 'art' || o.k === 'frame') o.art = Math.floor(Math.random() * ((XV.MUSE || []).length || 1)); return o; });
    if (keepSize && shell) { s.w = shell.w; s.d = shell.d; s.h = shell.h || s.h; if (shell.opens) s.opens = JSON.parse(JSON.stringify(shell.opens)); }   // ganti gaya: ukuran & bukaan tetap
    return s;
  }
  var opId = function () { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  if (shell && !shell.sty) shell = SHELLS[shell.type] ? shellFrom(shell.type, 'minotti') : null;   // ruangan versi lama → gaya mewah
  if (shell && !shell.opens) { var w0 = shell.win || { z0: -shell.d / 2 + .9, z1: -shell.d / 2 + 3.5 }; shell.opens = [{ id: 'w0', t: 'win', wall: 'L', u: (w0.z0 + w0.z1) / 2, w: w0.z1 - w0.z0, kind: 'full', cur: 1 }]; delete shell.win; }   // jendela lama → bukaan
  var WALL_FIN = [['limewash', 'Limewash'], ['walnut', 'Panel walnut'], ['smoked', 'Walnut smoked'], ['travertine', 'Travertine'], ['calacatta', 'Calacatta'], ['nero', 'Nero marquina'], ['boiserie', 'Boiserie'], ['paint', 'Cat'], ['wallpaper', 'Wallpaper'], ['brick', 'Bata putih']];
  /* tekstur yang di-Acc: tembok → tembok; lantai & batu → lantai (nilai 'x:<set>', warna asli) */
  (window.XTEX_EXTRA || []).forEach(function (x) { if (x.g === 'tembok') WALL_FIN.push(['x:' + x.set, x.l]); });
  var WALLL_FIN = WALL_FIN;
  var texChip = function (v) { return String(v).indexOf('x:') === 0 && window.XTEX ? '<i class="cz-o__c is-tex" style="background-image:url(\'' + XTEX.thumb(String(v).slice(2)) + '\')"></i>' : ''; };
  var FLOOR_FIN = [['oakwide', 'Oak lebar'], ['greyoak', 'Grey oak'], ['oak', 'Oak'], ['walnutdark', 'Walnut'], ['parquet', 'Herringbone'], ['laminate', 'Laminate'], ['marble', 'Marmer'], ['terrazzo', 'Teraso'], ['tiles', 'Keramik'], ['carpet', 'Karpet']];
  (window.XTEX_EXTRA || []).forEach(function (x) { if (x.g === 'lantai' || x.g === 'batu') FLOOR_FIN.push(['x:' + x.set, x.l]); });
  var WALL_COL = ['#efe9df', '#e9e2d6', '#d8cbb8', '#c9b9a2', '#b8ab95', '#8e8578', '#5c544c', '#3d3832'];
  var RUG_COL = ['#e4dccd', '#d9cfc0', '#cbbfae', '#a99a86', '#6b6158', '#4a423b'];
  var OBJ_WALL = [['art', 'Karya seni'], ['frame', 'Lukisan kecil'], ['mirror', 'Cermin'], ['shelf', 'Rak + buku'], ['fireplace', 'Perapian'], ['walllamp', 'Lampu dinding'], ['tv', 'TV']];
  var OBJ_CEIL = [['pendant', 'Lampu gantung'], ['chandelier', 'Chandelier'], ['downlight', 'Downlight'], ['sky', 'Lampu AETHER']];
  var OBJ_FLOOR = [['olive', 'Pohon pot batu'], ['plant2', 'Tanaman kecil'], ['vase', 'Vas'], ['books', 'Buku'], ['floorlamp', 'Lampu lantai']];
  var OBJ_DEF_V = { art: 1.75, frame: 1.65, mirror: 1.6, shelf: 1.4, tv: 1.25, fireplace: 0, walllamp: 1.25 };
  var shEd = { at: null };   // { part, u, v } atau { oid } atau { open }
  // warna bebas: kotak pemilih warna di akhir baris swatch
  function colPick(attr, on, list) { var free = on && list.indexOf(on) < 0; return '<label class="cz-o is-sw is-pick' + (free ? ' is-on' : '') + '" title="' + esc(T('Warna bebas')) + '"><input type="color" value="' + (on || '#e9e2d6') + '" ' + attr + '-pick><i class="cz-o__c" style="--c:' + (on || '#e9e2d6') + '"></i><span>' + (free ? on.slice(1).toUpperCase() : T('Bebas')) + '</span></label>'; }
  /* ---------- BUKAAN (jendela & pintu) — data: shell.opens [{ id, t, wall, u, w, kind, cur, hinge, swing, open }] */
  var WIN_KIND = [['full', 'Lantai–plafon'], ['std', 'Standar'], ['tall', 'Tinggi']];
  var DOOR_KIND = [['panel', 'Panel kayu'], ['flush', 'Polos'], ['glass', 'Kaca rangka'], ['double', 'Double'], ['pivot', 'Pivot'], ['slide', 'Geser']];
  var DOOR_W = { panel: .9, flush: .9, glass: .95, double: 1.5, pivot: 1.2, slide: 1.0 };
  var OBJ_W = { fireplace: 1.8, art: 1.6, frame: 1, mirror: 1.1, shelf: 1.3, tv: 1.7, slat: 1.3, walllamp: .3 };
  var opW = function (o) { return o.t === 'door' ? DOOR_W[o.kind] || .9 : o.w || 1.6; };
  var opLen = function (s, o) { return o.wall === 'L' ? s.d : s.w; };
  // posisi "dari kiri" dilihat dari dalam ruang: tembok belakang → dari sudut kiri; tembok kiri → dari ujung depan
  var opLeft = function (s, o) { return o.wall === 'L' ? s.d / 2 - o.u : o.u + s.w / 2; };
  var opSetLeft = function (s, o, v) { o.u = +(o.wall === 'L' ? s.d / 2 - v : v - s.w / 2).toFixed(2); };
  function opFree(s, wall, ww, skip) {   // tengah celah terlebar di tembok yang muat ww (u dunia) atau null
    var len = wall === 'L' ? s.d : s.w, iv = s.opens.filter(function (o) { return o.wall === wall && o !== skip; }).map(function (o) { var c = wall === 'B' ? o.u : -o.u, q = opW(o); return [c - q / 2 - .15, c + q / 2 + .15]; });
    (s.objs || []).forEach(function (o) { if (o.part === wall && OBJ_W[o.k]) { var c = wall === 'B' ? o.u : -o.u; iv.push([c - OBJ_W[o.k] / 2 - .1, c + OBJ_W[o.k] / 2 + .1]); } });   // perapian, lukisan, rak, TV di tembok
    iv.sort(function (a, b) { return a[0] - b[0]; });
    var best = null, x = -len / 2 + .12;
    iv.concat([[len / 2 - .12, len / 2]]).forEach(function (h) { var gap = h[0] - x; if (gap >= ww && (!best || gap > best.g)) best = { g: gap, c: (x + h[0]) / 2 }; x = Math.max(x, h[1]); });
    return best ? +(wall === 'B' ? best.c : -best.c).toFixed(2) : null;
  }
  function opCount(s, t, n) {
    var cur = s.opens.filter(function (o) { return o.t === t; });
    while (cur.length > n) { var last = cur.pop(); s.opens = s.opens.filter(function (o) { return o !== last; }); }
    while (cur.length < n) {
      var o = t === 'win' ? { id: opId(), t: 'win', kind: 'std', w: 1.4, cur: 1 } : { id: opId(), t: 'door', kind: 'panel', hinge: 'r', swing: 'in', open: 0 };
      ['L', 'B'].some(function (wl) { var c = opFree(s, wl, opW(o)); if (c == null) return false; o.wall = wl; o.u = c; return true; });
      if (!o.wall) { notice(T('Tembok sudah penuh — geser atau hapus objek tembok dulu')); break; }
      s.opens.push(o); cur.push(o);
    }
  }
  function opBlock(o, n) {
    var s = shell, b = function (fk, list, on) { return '<div class="og">' + list.map(function (x) { return '<button type="button" class="cz-o' + (String(x[0]) === String(on) ? ' is-on' : '') + '" data-op="' + o.id + '" data-op-f="' + fk + '" data-op-v="' + x[0] + '"><span>' + esc(T(x[1])) + '</span></button>'; }).join('') + '</div>'; };
    var sub = function (t) { return '<p class="og__h og__h--sub"><span>' + T(t) + '</span></p>'; };
    var len = opLen(s, o), ww = opW(o), lo = ww / 2 + .1, hi = Math.max(lo, len - ww / 2 - .1), v = clamp(opLeft(s, o), lo, hi);
    var rng = function (t, fk, mn, mx, val) { return '<label>' + T(t) + '<input class="rng" type="range" min="' + mn.toFixed(2) + '" max="' + mx.toFixed(2) + '" step=".05" value="' + val.toFixed(2) + '" data-op="' + o.id + '" data-op-f="' + fk + '"><b>' + val.toFixed(2) + ' m</b></label>'; };
    var h = '<div class="op-b"><p class="og__h"><span>' + T(o.t === 'win' ? 'Jendela' : 'Pintu') + (n ? ' ' + n : '') + '</span><button type="button" class="op-rm" data-op="' + o.id + '" data-op-f="rm">' + T('Hapus') + '</button></p>';
    h += sub('Tembok') + b('wall', [['L', 'Kiri'], ['B', 'Belakang']], o.wall);
    if (o.t === 'win') {
      h += sub('Jenis') + b('kind', WIN_KIND, o.kind) + sub('Tirai') + b('cur', [[1, 'Ada'], [0, 'Tanpa']], o.cur === 0 ? 0 : 1);
      h += '<div class="shell-dims">' + rng('Lebar', 'w', .6, Math.min(4, len - .3), o.w || 1.6) + rng('Posisi (dari kiri)', 'pos', lo, hi, v) + '</div>';
    } else {
      h += sub('Jenis') + b('kind', DOOR_KIND, o.kind || 'panel') + sub(o.kind === 'slide' ? 'Arah geser' : 'Engsel') + b('hinge', [['l', 'Kiri'], ['r', 'Kanan']], o.hinge || 'r');
      if (o.kind !== 'slide') h += sub('Arah buka') + b('swing', [['in', 'Ke dalam'], ['out', 'Ke luar']], o.swing || 'in');
      h += sub('Bukaan') + b('open', [[0, 'Tutup'], [.35, 'Sedikit'], [1, 'Terbuka']], o.open || 0);
      h += '<div class="shell-dims">' + rng('Posisi (dari kiri)', 'pos', lo, hi, v) + '</div>';
    }
    return h + '</div>';
  }
  function opEdit(id, fk, v) {
    var s = JSON.parse(JSON.stringify(shell)), o = s.opens.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    if (fk === 'rm') { s.opens = s.opens.filter(function (x) { return x !== o; }); if (shEd.at && shEd.at.open === id) shEd.at = null; }
    else if (fk === 'wall') { if (o.wall === v) return; o.wall = v; var c = opFree(s, v, opW(o), o); o.u = c == null ? 0 : c; }
    else if (fk === 'kind') { o.kind = v; var lim = Math.max(0, opLen(s, o) / 2 - opW(o) / 2 - .1); o.u = +clamp(o.u, -lim, lim).toFixed(2); }   // pintu lebih lebar: digeser seperlunya ke dalam tembok
    else if (fk === 'cur' || fk === 'open') o[fk] = +v;
    else if (fk === 'hinge' || fk === 'swing') o[fk] = v;
    else if (fk === 'w') o.w = +(+v).toFixed(2);
    else if (fk === 'pos') opSetLeft(s, o, +v);
    else return;
    shellSave(s); if (shEd.at) shellEdRender(); else if ($('#shellEd').classList.contains('is-on')) shellEdOpen(null);
  }
  XW.onOpenMove = function (id, u) { var s = JSON.parse(JSON.stringify(shell)); s.opens.forEach(function (o) { if (o.id === id) o.u = u; }); shellSave(s); if (shEd.at) shellEdRender(); };
  /* panel Ruang: tab Tembok / Lantai / Jendela / Pintu */
  var shTab = 'tembok';
  function shellTabs() {
    var s = shell, sub = function (t, extra) { return '<p class="og__h og__h--sub"><span>' + T(t) + '</span>' + (extra ? '<b>' + extra + '</b>' : '') + '</p>'; };
    var chips = function (attr, list, on, k) { return '<div class="og">' + list.map(function (x) { return '<button type="button" class="cz-o' + (String(x[0]) === String(on) ? ' is-on' : '') + '" ' + attr + '="' + x[0] + '"' + (k ? ' data-pk="' + k + '"' : '') + ' title="' + esc(T(x[1])) + '">' + texChip(x[0]) + '<span>' + esc(T(x[1])) + '</span></button>'; }).join('') + '</div>'; };
    var sws = function (attr, list, on, k) { return '<div class="og">' + list.map(function (c) { return '<button type="button" class="cz-o is-sw' + (c === on ? ' is-on' : '') + '" ' + attr + '="' + c + '"' + (k ? ' data-pk="' + k + '"' : '') + '><i class="cz-o__c" style="--c:' + c + '"></i><span>' + c.slice(1).toUpperCase() + '</span></button>'; }).join('') + colPick(attr, on, list).replace(attr + '-pick', attr + '-pick' + (k ? ' data-pk="' + k + '"' : '')) + '</div>'; };
    var tint = function (fin) { return !STONE_FIN[fin] && String(fin).indexOf('x:') !== 0; };
    var h = '<div class="og sh-tabs" style="margin-top:16px">' + [['tembok', 'Tembok'], ['lantai', 'Lantai'], ['jendela', 'Jendela'], ['pintu', 'Pintu']].map(function (x) { return '<button type="button" class="cz-o' + (x[0] === shTab ? ' is-on' : '') + '" data-sh-tab="' + x[0] + '"><span>' + T(x[1]) + '</span></button>'; }).join('') + '</div><div class="sh-tab">';
    if (shTab === 'tembok') {
      [['wall', 'Tembok belakang'], ['wallL', 'Tembok kiri']].forEach(function (x) { var wd = s[x[0]] || s.wall; h += sub(x[1]) + chips('data-pw-fin', WALL_FIN, wd.fin, x[0]) + (tint(wd.fin) ? '<div style="height:8px"></div>' + sws('data-pw-col', WALL_COL, wd.col, x[0]) : ''); });
      h += sub('Plafon') + chips('data-pc', [['paint', 'Polos'], ['wood', 'Kayu']], s.ceil.fin) + sub('Lampu cove') + chips('data-pcove', [[1, 'Nyala'], [0, 'Mati']], s.cove ? 1 : 0);
    } else if (shTab === 'lantai') {
      h += sub('Lantai') + chips('data-pf', FLOOR_FIN, s.floor) + sub('Karpet') + '<div class="og"><button type="button" class="cz-o' + (!s.rug ? ' is-on' : '') + '" data-pr=""><span>' + T('Tanpa') + '</span></button>' + RUG_COL.map(function (c) { return '<button type="button" class="cz-o is-sw' + (s.rug && s.rug.col === c ? ' is-on' : '') + '" data-pr="' + c + '"><i class="cz-o__c" style="--c:' + c + '"></i><span>' + c.slice(1).toUpperCase() + '</span></button>'; }).join('') + '</div>';
    } else {
      var t = shTab === 'jendela' ? 'win' : 'door', mine = s.opens.filter(function (o) { return o.t === t; });
      h += sub('Jumlah') + chips('data-pn', (t === 'win' ? [0, 1, 2, 3] : [0, 1, 2]).map(function (n) { return [n, String(n)]; }), mine.length);
      h += mine.map(function (o, i) { return opBlock(o, i + 1); }).join('') + '<p class="note" style="margin-top:10px">' + T('Ketuk atau geser pintu / jendela di panggung untuk mengubahnya.') + '</p>';
    }
    return h + '</div>';
  }
  var STONE_FIN = { travertine: 1, calacatta: 1, nero: 1, brick: 1, marble: 1 };
  function renderShell() {
    var box = $('#roomShell'); if (!box) return;
    var k = shell ? shell.type : '';
    var sk = shell ? shell.style : '';
    box.innerHTML = '<p class="og__h"><span>' + T('Ruangan') + '</span><b>' + (shell ? T(SHELLS[k] ? SHELLS[k].l : '') : T('Tanpa')) + '</b></p><div class="og">' +
      [['', 'Tanpa']].concat(Object.keys(SHELLS).map(function (x) { return [x, SHELLS[x].l]; })).map(function (o) { return '<button type="button" class="cz-o' + (o[0] === k ? ' is-on' : '') + '" data-shell="' + o[0] + '"><span>' + esc(T(o[1])) + '</span></button>'; }).join('') + '</div>' +
      (shell ? '<p class="og__h" style="margin-top:16px"><span>' + T('Gaya') + '</span><b>' + esc(T(STYLES[sk] ? STYLES[sk].l : '')) + '</b></p><div class="og">' + Object.keys(STYLES).map(function (x) { return '<button type="button" class="cz-o' + (x === sk ? ' is-on' : '') + '" data-style="' + x + '"><span>' + esc(T(STYLES[x].l)) + '</span></button>'; }).join('') + '</div>' : '') +
      (shell ? '<div class="shell-dims"><label>' + T('Lebar ruang') + '<input class="rng" type="range" min="3" max="8" step=".1" value="' + shell.w + '" data-shell-dim="w"><b>' + shell.w.toFixed(1) + ' m</b></label><label>' + T('Dalam ruang') + '<input class="rng" type="range" min="3" max="7" step=".1" value="' + shell.d + '" data-shell-dim="d"><b>' + shell.d.toFixed(1) + ' m</b></label><label>' + T('Tinggi plafon') + '<input class="rng" type="range" min="2.6" max="4" step=".1" value="' + (shell.h || 3.2) + '" data-shell-dim="h"><b>' + (shell.h || 3.2).toFixed(1) + ' m</b></label></div>' + shellTabs() : '');
    $$('#roomShell .rng, #shellBody .rng').forEach(function (r) { r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100).toFixed(1) + '%'); });
  }
  // panel Ruang: tab arsitektur, finishing, bukaan
  function shellPanelClick(e) {
    var b = e.target.closest('button'); if (!b || !shell) return false;
    var d = b.dataset, s = JSON.parse(JSON.stringify(shell));
    if (d.shTab) { shTab = d.shTab; renderShell(); return true; }
    if (d.op) { opEdit(d.op, d.opF, d.opV); return true; }
    if (d.pwFin) s[d.pk] = Object.assign({}, s[d.pk] || s.wall, { fin: d.pwFin });
    else if (d.pwCol) s[d.pk] = Object.assign({}, s[d.pk] || s.wall, { col: d.pwCol });
    else if (d.pf) s.floor = d.pf;
    else if (d.pr != null) s.rug = d.pr ? { col: d.pr } : null;
    else if (d.pc) s.ceil = Object.assign({}, s.ceil, { fin: d.pc });
    else if (d.pcove != null) s.cove = +d.pcove ? (STYLES[s.style] || STYLES.minotti).cove : null;
    else if (d.pn != null) opCount(s, shTab === 'jendela' ? 'win' : 'door', +d.pn);
    else return false;
    shellSave(s); return true;
  }
  $('#roomShell') && $('#roomShell').addEventListener('click', function (e) {
    if (shellPanelClick(e)) return;
    var st = e.target.closest('[data-style]');
    if (st && shell) { shellSave(shellFrom(shell.type, st.dataset.style, true)); shellEdOpen(null); return; }
    var b = e.target.closest('[data-shell]'); if (!b) return;
    shellSave(b.dataset.shell ? shellFrom(b.dataset.shell, shell && shell.style, false) : null); shellEdOpen(null);
    if (current === 'ruang') roomStage();
  });
  // geser posisi / lebar bukaan: label ikut saat digeser, simpan saat dilepas
  function opRangeInput(e) { var r = e.target.closest('input[data-op]'); if (!r) return false; r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100).toFixed(1) + '%'); r.parentNode.querySelector('b').textContent = (+r.value).toFixed(2) + ' m'; return true; }
  function opRangeChange(e) { var r = e.target.closest('input[data-op]'); if (!r) return false; opEdit(r.dataset.op, r.dataset.opF, r.value); return true; }
  // warna bebas (input warna): simpan saat dipilih
  function colPickChange(e) {
    var c = e.target; if (c.type !== 'color' || !shell) return false;
    var s = JSON.parse(JSON.stringify(shell)), v = c.value;
    if (c.hasAttribute('data-pw-col-pick')) s[c.dataset.pk] = Object.assign({}, s[c.dataset.pk] || s.wall, { col: v });
    else if (c.hasAttribute('data-sh-wcol-pick') && shEd.at) { var wk = shEd.at.part === 'L' ? 'wallL' : 'wall'; s[wk] = Object.assign({}, s[wk] || s.wall, { col: v }); }
    else if (c.hasAttribute('data-sh-curtain-pick') && shEd.at) s.objs.forEach(function (x) { if (x.oid === shEd.at.oid) x.col = v; });
    else return false;
    shellSave(s); if (shEd.at) shellEdRender(); return true;
  }
  $('#roomShell') && $('#roomShell').addEventListener('input', function (e) {
    if (opRangeInput(e)) return;
    var r = e.target.closest('[data-shell-dim]'); if (!r || !shell) return;
    r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100).toFixed(1) + '%'); r.parentNode.querySelector('b').textContent = (+r.value).toFixed(1) + ' m';
  });
  $('#roomShell') && $('#roomShell').addEventListener('change', function (e) {
    if (opRangeChange(e) || colPickChange(e)) return;
    var r = e.target.closest('[data-shell-dim]'); if (!r || !shell) return;
    var s = JSON.parse(JSON.stringify(shell)); s[r.dataset.shellDim] = +r.value; shellSave(s);
  });
  function shellEdOpen(at) {
    shEd.at = at; var box = $('#shellEd'), on = !!at && !!shell;
    if (on && raBox && raBox.classList.contains('is-on')) { raBox.classList.remove('is-on'); raBox.setAttribute('aria-hidden', 'true'); $('#roomAddBtn').classList.remove('is-on'); }
    if (on) { html.classList.toggle('cz-box3', czLayout() === 'box3'); shellEdRender(); }
    box.classList.toggle('is-on', on); box.setAttribute('aria-hidden', on ? 'false' : 'true'); insets();
  }
  function shellEdRender() {
    if (!shEd.at || !shell) return;
    var at = shEd.at, h = '', o = at.oid && shell.objs.filter(function (x) { return x.oid === at.oid; })[0];
    var opts = function (attr, list, on) { return '<div class="og">' + list.map(function (x) { return '<button type="button" class="cz-o' + (x[0] === on ? ' is-on' : '') + '" ' + attr + '="' + x[0] + '" title="' + esc(T(x[1])) + '">' + texChip(x[0]) + '<span>' + esc(T(x[1])) + '</span></button>'; }).join('') + '</div>'; };
    var sw = function (attr, list, on) { return '<div class="og">' + list.map(function (c) { return '<button type="button" class="cz-o is-sw' + (c === on ? ' is-on' : '') + '" ' + attr + '="' + c + '" title="' + c + '"><i class="cz-o__c" style="--c:' + c + '"></i><span>' + c.slice(1).toUpperCase() + '</span></button>'; }).join('') + colPick(attr, on, list) + '</div>'; };
    var sec = function (t, body) { return '<div class="cbx-g"><p class="og__h"><span>' + T(t) + '</span></p>' + body + '</div>'; };
    var op = at.open && (shell.opens || []).filter(function (x) { return x.id === at.open; })[0];
    if (at.open && !op) { shEd.at = null; return shellEdOpen(null); }
    if (op) {
      $('#shellE').textContent = T('Ruangan'); $('#shellT').textContent = T(op.t === 'win' ? 'Jendela' : 'Pintu');
      $('#shellBody').innerHTML = opBlock(op, 0);
      $$('#shellBody .rng').forEach(function (r) { r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100).toFixed(1) + '%'); });
      return;
    }
    if (o) {
      var all = OBJ_WALL.concat(OBJ_CEIL, OBJ_FLOOR), nm = (all.filter(function (x) { return x[0] === o.k; })[0] || [0, 'Objek'])[1];
      $('#shellE').textContent = T('Objek'); $('#shellT').textContent = T(nm);
      if (o.k === 'frame') h += sec('Lukisan', '<div class="og"><button type="button" class="cz-o" data-sh-act="art"><span>' + T('Ganti lukisan') + '</span></button></div>');
      if (o.k === 'window') h += sec('Warna tirai', sw('data-sh-curtain', ['#d9cfbf', '#efe9e0', '#8e8578', '#5f5a55', '#a9b6c2', '#c9a99a'], o.col || '#d9cfbf'));
      h += '<div class="og"><button type="button" class="cz-o" data-sh-act="del"><span>' + T('Hapus') + '</span></button></div>';
    } else if (at.part === 'F') {
      $('#shellE').textContent = T('Ruangan'); $('#shellT').textContent = T('Lantai');
      h += sec('Finishing', opts('data-sh-floor', FLOOR_FIN, shell.floor));
      h += sec('Karpet', '<div class="og"><button type="button" class="cz-o' + (!shell.rug ? ' is-on' : '') + '" data-sh-rug=""><span>' + T('Tanpa') + '</span></button>' + RUG_COL.map(function (c) { return '<button type="button" class="cz-o is-sw' + (shell.rug && shell.rug.col === c ? ' is-on' : '') + '" data-sh-rug="' + c + '"><i class="cz-o__c" style="--c:' + c + '"></i><span>' + c.slice(1).toUpperCase() + '</span></button>'; }).join('') + '</div>');
      h += sec('Tambah di titik ini', opts('data-sh-add', OBJ_FLOOR, ''));
    } else {
      var wk = at.part === 'L' ? 'wallL' : 'wall', wd = shell[wk] || shell.wall;
      $('#shellE').textContent = T('Ruangan'); $('#shellT').textContent = T(at.part === 'C' ? 'Plafon' : at.part === 'L' ? 'Tembok kiri' : 'Tembok belakang');
      if (at.part !== 'C') {
        h += sec('Finishing', opts('data-sh-wall', at.part === 'L' ? WALLL_FIN : WALL_FIN, wd.fin));
        if (/^(paint|wallpaper|limewash|boiserie)$/.test(wd.fin)) h += sec('Warna', sw('data-sh-wcol', WALL_COL, wd.col));
        h += sec('Tambah di titik ini', opts('data-sh-add', OBJ_WALL, ''));
      }
      h += sec('Plafon', opts('data-sh-ceil', [['paint', 'Polos'], ['wood', 'Kayu']], shell.ceil.fin) + '<div style="height:8px"></div>' + opts('data-sh-addc', OBJ_CEIL, ''));
    }
    $('#shellBody').innerHTML = h;
  }
  $('#shellEd') && $('#shellEd').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !shell) return;
    if (b.closest('[data-shell-close]')) { shellEdOpen(null); return; }
    if (b.dataset.op) { opEdit(b.dataset.op, b.dataset.opF, b.dataset.opV); return; }
    var s = JSON.parse(JSON.stringify(shell)), at = shEd.at, d = b.dataset;
    if (d.shFloor) s.floor = d.shFloor;
    else if (d.shRug != null) s.rug = d.shRug ? { col: d.shRug } : null;
    else if (d.shWall) { var wk = at.part === 'L' ? 'wallL' : 'wall'; s[wk] = Object.assign({}, s[wk] || s.wall, { fin: d.shWall }); }
    else if (d.shWcol) { var wk2 = at.part === 'L' ? 'wallL' : 'wall'; s[wk2] = Object.assign({}, s[wk2] || s.wall, { col: d.shWcol }); }
    else if (d.shCeil) s.ceil = Object.assign({}, s.ceil, { fin: d.shCeil });
    else if (d.shAdd) { var n = { oid: oidOf(), k: d.shAdd, part: at.part, u: at.u || 0, v: at.part === 'F' ? at.v || 0 : (OBJ_DEF_V[d.shAdd] != null ? OBJ_DEF_V[d.shAdd] : Math.min(Math.max(at.v || 1.4, .4), s.h - .4)) }; if (d.shAdd === 'frame' || d.shAdd === 'art') n.art = Math.floor(Math.random() * ((XV.MUSE || []).length || 1)); s.objs.push(n); }
    else if (d.shAddc) { var cx = at.part === 'B' || at.part === 'C' ? at.u || 0 : 0, cz = at.part === 'C' ? at.v || 0 : at.part === 'L' ? at.u || 0 : 0; s.objs.push({ oid: oidOf(), k: d.shAddc, part: 'C', u: cx, v: cz }); }
    else if (d.shCurtain) s.objs.forEach(function (x) { if (x.oid === at.oid) x.col = d.shCurtain; });
    else if (d.shAct === 'art') s.objs.forEach(function (x) { if (x.oid === at.oid) x.art = ((x.art || 0) + 1) % Math.max(1, (XV.MUSE || []).length); });
    else if (d.shAct === 'del') { s.objs = s.objs.filter(function (x) { return x.oid !== at.oid; }); shEd.at = null; }
    else return;
    shellSave(s); if (shEd.at) shellEdRender(); else shellEdOpen(null);
  });
  $('#shellEd') && $('#shellEd').addEventListener('input', opRangeInput);
  $('#shellEd') && $('#shellEd').addEventListener('change', function (e) { if (!opRangeChange(e)) colPickChange(e); });
  XW._src = function (u) { return src(u); }; XW._imgUrl = function (u) { return src(u, 1024); };
  XW.onShellPick = function (at) { if (current !== 'ruang' || !shell) return; shellEdOpen(at); };
  XW.onShellMove = function (oid, u, v) { if (!shell) return; var s = JSON.parse(JSON.stringify(shell)); s.objs.forEach(function (x) { if (x.oid === oid) { x.u = u; x.v = v; } }); shellSave(s); };
  function renderRoomPre() {
    var box = $('#roomPre'); if (!box) return;
    box.innerHTML = '<p class="og__h"><span>' + T('Preset') + '</span>' + (shell ? '<b>' + esc(T(SHELLS[shell.type] ? SHELLS[shell.type].l : '')) + '</b>' : '') + '</p><div class="og">' + roomPreList().map(function (p) { return '<button type="button" class="cz-o" data-room-pre="' + p.key + '" data-l="' + esc(p.l) + '" title="' + esc(T(p.l)) + '"><span>' + esc(T(p.l)) + '</span></button>'; }).join('') + '</div>';
  }
  $('#roomPre') && $('#roomPre').addEventListener('click', function (e) {
    var b = e.target.closest('[data-room-pre]'); if (!b) return;
    if (roomList().length && !b.dataset.armed) {   // ruang sudah berisi → klik sekali lagi untuk mengganti
      $$('#roomPre [data-armed]').forEach(function (x) { delete x.dataset.armed; x.classList.remove('is-on'); x.firstChild.textContent = T(x.dataset.l); });
      b.dataset.armed = '1'; b.classList.add('is-on'); b.firstChild.textContent = T('Ganti isi ruang?'); return;
    }
    roomPreset(b.dataset.roomPre); renderRoomPre();
  });
  /* ---------- TAMBAH BARANG di halaman Ruang: katalog (cari + kategori) & rancangan Customize — tanpa pindah halaman.
     Klik kartu = barang masuk ruang di tempat kosong; kotak tetap terbuka untuk menambah lagi. */
  /* aksesoris (styling, tidak dijual): [kunci, label ≤ 15 huruf, ikon garis 48×48] */
  var ACC = [
    ['tv', 'TV 65"', '<rect x="6" y="10" width="36" height="21" rx="1"/><path d="M14 31v5M34 31v5"/>'],
    ['lamp', 'Lampu meja', '<path d="M17 10h14l4 11H13z"/><path d="M24 21v4"/><path d="M19 38c0-7 2-13 5-13s5 6 5 13z"/>'],
    ['vase', 'Vas keramik', '<path d="M20 8h8M21 8c0 5-6 8-6 18 0 7 4 12 9 12s9-5 9-12c0-10-6-13-6-18"/>'],
    ['plant', 'Tanaman kecil', '<path d="M16 30h16l-2 10H18z"/><path d="M24 30V16M24 23c-4-6-10-6-12-4 3 3 8 4 12 4zM24 19c3-6 9-7 12-5-3 3-8 5-12 5z"/>'],
    ['olive', 'Pohon pot', '<path d="M15 34h18l-2 8H17z"/><path d="M24 34V19"/><circle cx="24" cy="13" r="7"/><circle cx="17" cy="19" r="5"/><circle cx="31" cy="19" r="5"/>'],
    ['books', 'Buku', '<path d="M10 34h26v5H10zM12 29h24v5H12zM9 24h25v5H9z"/><circle cx="22" cy="20" r="3"/>'],
    ['tray', 'Nampan & lilin', '<ellipse cx="24" cy="35" rx="16" ry="4"/><path d="M15 34v-9h5v9M22 34V21h5v13M29 34v-7h5v7"/>'],
    ['candles', 'Lilin', '<path d="M13 38V24h6v14M21 38V18h6v20M29 38V27h6v11M10 38h28"/><path d="M16 21v-2M24 15v-2M32 24v-2"/>'],
    ['sculpture', 'Patung', '<rect x="15" y="35" width="18" height="5"/><circle cx="24" cy="23" r="11"/><circle cx="24" cy="23" r="6"/>'],
    ['bowl', 'Mangkuk kayu', '<path d="M8 24h32c0 8-7 14-16 14S8 32 8 24z"/><path d="M19 38h10"/>'],
    ['clock', 'Jam meja', '<circle cx="24" cy="21" r="12"/><path d="M24 21v-7M24 21l4 3"/><path d="M15 37h18"/>'],
    ['cushion', 'Bantal', '<path d="M10 14c5 2 23 2 28 0-2 6-2 14 0 20-5-2-23-2-28 0 2-6 2-14 0-20z"/>'],
    ['throw', 'Selimut', '<path d="M8 20h30a4 4 0 0 1 0 8H8zM8 28h30a4 4 0 0 1 0 8H8z"/>'],
    ['rug', 'Karpet', '<rect x="6" y="14" width="36" height="20" rx="1"/><rect x="10" y="18" width="28" height="12"/>'],
    ['rugr', 'Karpet bulat', '<ellipse cx="24" cy="24" rx="18" ry="11"/><ellipse cx="24" cy="24" rx="13" ry="7"/>']
  ], ACC_BY = {};
  ACC.forEach(function (a) { ACC_BY[a[0]] = a; });
  function accIcon(k) { return '<svg class="acc-ic" viewBox="0 0 48 48" aria-hidden="true">' + (ACC_BY[k] ? ACC_BY[k][2] : '') + '</svg>'; }
  var raCat = 'all', raBox = $('#roomAddBox');
  function raOpen(on) {
    if (!raBox) return;
    if (on) { shellEdOpen(null); html.classList.toggle('cz-box3', czLayout() === 'box3'); renderRoomAdd(); }
    raBox.classList.toggle('is-on', on); raBox.setAttribute('aria-hidden', on ? 'false' : 'true');
    $('#roomAddBtn') && $('#roomAddBtn').classList.toggle('is-on', on); insets();
  }
  function renderRoomAdd() {
    var cats = [{ id: 'all', label: T('Semua') }, { id: 'acc', label: T('Aksesoris') }].concat(KATS.map(function (k) { return { id: k[0], label: T(k[0]) }; }), [{ id: 'mine', label: T('Rancangan saya') }]);
    $('#raCats').innerHTML = cats.map(function (c) { return '<button type="button" class="' + (c.id === raCat ? 'is-on' : '') + '" data-ra-cat="' + c.id + '">' + esc(c.label) + '</button>'; }).join('');
    var q = $('#raSearch').value.trim().toLowerCase().split(/\s+/).filter(Boolean), h = '';
    if (raCat === 'acc') {
      h = ACC.filter(function (a) { var s = (a[1] + ' ' + T(a[1]) + ' ' + a[0]).toLowerCase(); return q.every(function (x) { return s.indexOf(x) >= 0; }); })
        .map(function (a) { return '<button class="tile" type="button" data-ra-a="' + a[0] + '"><span class="tile__img is-acc">' + accIcon(a[0]) + '</span><span class="tile__n">' + esc(T(a[1])) + '</span><span class="tile__t">' + T('Styling') + '</span></button>'; }).join('');
      $('#raEmpty').textContent = T('Tidak ada yang cocok.');
    } else if (raCat === 'mine') {
      var ds = designs().filter(function (d) { var s = (d.title + ' ' + (d.sub || '')).toLowerCase(); return q.every(function (x) { return s.indexOf(x) >= 0; }); });
      h = ds.map(function (d) { return '<button class="tile" type="button" data-ra-d="' + d.id + '"><span class="tile__img is-plate">' + (d.img ? '<img class="is-ready" src="' + esc(d.img) + '" alt="">' : '<svg><use href="#i-ruler"/></svg>') + '</span><span class="tile__n">' + esc(d.title) + '</span><span class="tile__t">' + esc(d.sub || '') + '</span><span class="tile__p">' + rupiah(customUnit(d.cfg, d.price)) + '</span></button>'; }).join('');
      $('#raEmpty').textContent = T('Belum ada rancangan. Simpan rancangan di Customize.');
    } else {
      var ps = XV.PRODUCTS.filter(function (p) { return inKat(p, raCat, '') && q.every(function (x) { return p._q.indexOf(x) >= 0; }); });
      ps = ps.filter(function (p) { return modelOf(p, cur(p)); }).concat(ps.filter(function (p) { return !modelOf(p, cur(p)); }));   // ber-model 3D lebih dulu
      h = ps.map(function (p) { return '<button class="tile" type="button" data-ra-p="' + p.id + '"><span class="tile__img">' + thumbImg(p) + '</span><span class="tile__n">' + esc(p.name) + '</span><span class="tile__t">' + esc(p.type) + '</span><span class="tile__p">' + priceText(p) + '</span></button>'; }).join('');
      $('#raEmpty').textContent = T('Tidak ada yang cocok.');
    }
    $('#raGrid').innerHTML = h; $('#raEmpty').hidden = !!h; cutThumbs($('#raGrid'));
  }
  function raAdd(t) {
    var d = t.dataset;
    if (d.raP) { var p = byId[d.raP]; if (!p) return; var s = selOf(p), c = cur(p, s); roomAdd({ kind: 'product', pid: p.id, v: p.variants && p.variants.length ? s.v : -1, s: p.variants && p.variants.length ? s.s : -1, title: p.name, sub: c.label || p.type, img: src(c.img || p.img, 400) }); }
    else if (d.raA) { var a = ACC_BY[d.raA]; if (!a) return; roomAdd({ kind: 'acc', k: a[0], title: a[1], sub: 'Aksesoris' }); }
    else if (d.raD) { var ds = designs().filter(function (x) { return x.id === d.raD; })[0]; if (!ds) return; roomAdd({ kind: 'custom', title: ds.title, sub: ds.sub, mat: ds.mat, cfg: JSON.parse(JSON.stringify(ds.cfg)), price: ds.price, img: ds.img }); }
    else return;
    t.classList.remove('is-added'); void t.offsetWidth; t.classList.add('is-added');
  }
  if (raBox) {
    $('#roomAddBtn').addEventListener('click', function () { raOpen(!raBox.classList.contains('is-on')); });
    raBox.addEventListener('click', function (e) {
      if (e.target.closest('[data-ra-close]')) { raOpen(false); return; }
      var c = e.target.closest('[data-ra-cat]'); if (c) { raCat = c.dataset.raCat; renderRoomAdd(); $('#raGrid').scrollTop = 0; return; }
      var t = e.target.closest('.tile'); if (t) raAdd(t);
    });
    var raT = 0; $('#raSearch').addEventListener('input', function () { clearTimeout(raT); raT = setTimeout(renderRoomAdd, 120); });
  }
  XW.onRoomTurn = function (rid, deg) { var l = roomList(); l.forEach(function (e) { if (e.rid === rid) e.ry = deg; }); roomSave(l); };
  enter.ruang = function () { renderShell(); renderRoomPre(); renderRoom(); if (XW.roomShell) XW.roomShell(shell); roomStage(); roomStageCta(); };
  // panggung Ruang kosong: ajakan + tombol preset di tengah panggung (bukan hanya di panel)
  function roomStageCta() {
    var el = $('#roomStage'), on = current === 'ruang' && !roomList().length;
    if (on) $('#roomStageB').innerHTML = roomPreList().slice(0, 4).map(function (p) { return '<button type="button" class="btn btn--line" data-room-pre="' + p.key + '"><span>' + esc(T(p.l)) + '</span></button>'; }).join('');
    el.classList.toggle('is-on', on); el.setAttribute('aria-hidden', on ? 'false' : 'true');
  }
  $('#roomStage').addEventListener('click', function (e) { var b = e.target.closest('[data-room-pre]'); if (!b) return; roomPreset(b.dataset.roomPre); renderRoomPre(); renderRoom(); });
  // halaman yang mengatur panggungnya sendiri: leave dijalankan SETELAH enter halaman tujuan → jangan ditimpa furnitur
  var OWN_STAGE = ['customize', 'ruang', 'cubix', 'manufaktur', 'galeri', 'penawaran'];
  leave.ruang = function (to) { $('#roomStage').classList.remove('is-on'); shellEdOpen(null); raOpen(false); if (OWN_STAGE.indexOf(to) < 0) showFurniture(); };

  /* ======================================================================
     KONFIGURASI CUBIX — susun modul AC / AL / OT / coffee / side bebas di panggung (grid, menempel, putar, cermin)
     Kayu & kain satu untuk semua. Harga = jumlah modul; paket toko (AC-AL-AC, AC-AC) dipakai bila ada di susunan.
     Tersimpan di perangkat (xv5_cubix); ke tas sebagai satu baris "Konfigurasi CUBIX" (bisa dibuka lagi).
     ====================================================================== */
  var svgM = function (body) { return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" fill="none" stroke="#000" stroke-width="1.6" stroke-linejoin="round">' + body + '</svg>') + '")'; };
  // modul: produk sumber (harga & model 3D) + gambar garis tampak atas
  var CBX = {
    ac: { pid: 'cubix-series-1-seater-ac-kayu-terang', l: 'AC', n: 'Armchair', cat: 'seats', type: 'armchair', m: svgM('<rect x="9" y="9" width="42" height="42"/><path d="M9 11.5h39.5V51" stroke-width="5"/><rect x="14" y="18" width="29" height="28" rx="3"/>') },
    al: { pid: 'cubix-series-1-seater-al-kayu-terang', l: 'AL', n: 'Armless', cat: 'seats', type: 'armless', m: svgM('<rect x="9" y="9" width="42" height="42"/><path d="M9 11.5h42" stroke-width="5"/><rect x="13" y="18" width="34" height="28" rx="3"/>') },
    ot: { pid: 'cubix-series-ottoman-kayu-terang', l: 'OT', n: 'Ottoman', cat: 'seats', type: 'ottoman', m: svgM('<rect x="10" y="10" width="40" height="40"/><rect x="14" y="14" width="32" height="32" rx="3"/>') },
    ct: { pid: 'cubixct', l: 'Coffee', n: 'Coffee table', cat: 'tables', type: 'coffee', m: svgM('<rect x="4" y="15" width="52" height="30"/><rect x="8" y="19" width="44" height="22" stroke-dasharray="3 3"/>') },
    st: { pid: 'cubix-series-meja-sudut-side', l: 'Side', n: 'Side table', cat: 'tables', type: 'side', m: svgM('<rect x="12" y="12" width="36" height="36"/><rect x="16" y="16" width="28" height="28" stroke-dasharray="3 3"/>') }
  };
  var CBX_PACK = [{ pid: 'cubix-series-3-seaters-ac-al-ac-kayu-terang', l: 'Paket 3 seater (AC-AL-AC)', need: { ac: 2, al: 1 } }, { pid: 'cubix-series-2-seater-ac-ac-kayu-terang', l: 'Paket 2 seater (AC-AC)', need: { ac: 2 } }];
  // preset: [kode, x, z, r (×90°, 1 = menghadap +X), flip] — modul ±64 cm; AC asli: lengan di kanan
  var S6 = .64, CBX_PRESET = {
    '1s': { l: '1 Seater', m: [['ac', 0, 0, 0, 0]] },
    '2s': { l: '2 Seater', m: [['ac', -S6 / 2, 0, 0, 1], ['ac', S6 / 2, 0, 0, 0]] },
    '3s': { l: '3 Seater', m: [['ac', -S6, 0, 0, 1], ['al', 0, 0, 0, 0], ['ac', S6, 0, 0, 0]] },
    'L': { l: 'Sudut L', m: [['ac', -S6, 0, 0, 1], ['al', 0, 0, 0, 0], ['ac', S6, 0, 0, 0], ['al', S6, S6, 3, 0], ['ac', S6, 2 * S6, 3, 0]] },
    'U': { l: 'Bentuk U', m: [['ac', -S6, 0, 0, 1], ['al', 0, 0, 0, 0], ['ac', S6, 0, 0, 0], ['al', -S6, S6, 1, 0], ['ac', -S6, 2 * S6, 1, 1], ['al', S6, S6, 3, 0], ['ac', S6, 2 * S6, 3, 0]] },
    'lounge': { l: 'Lounge', m: [['ac', -S6, 0, 0, 1], ['al', 0, 0, 0, 0], ['ac', S6, 0, 0, 0], ['ct', 0, 1.02, 0, 0], ['ot', 1.6, .9, 0, 0]] },
    'set': { l: 'Set lengkap', m: [['ac', -S6, 0, 0, 1], ['al', 0, 0, 0, 0], ['ac', S6, 0, 0, 0], ['ct', 0, 1.02, 0, 0], ['st', -1.44, 0, 0, 0], ['st', 1.44, 0, 0, 0]] },
    'kosong': { l: 'Kosongkan', m: [] }
  };
  var cbxUid = function () { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  function cbxFromPreset(k, base) {
    var c = base ? JSON.parse(JSON.stringify(base)) : { wood: 'Terang', fab: '' };
    c.mods = CBX_PRESET[k].m.map(function (a) { return { uid: cbxUid(), k: a[0], x: a[1], z: a[2], r: a[3], flip: !!a[4] }; });
    return c;
  }
  var cbx = store.get('xv5_cubix', null), cbxSel = null;
  if (!cbx || !cbx.mods) cbx = cbxFromPreset('3s');
  /* riwayat konfigurasi CUBIX (Ctrl+Z / Ctrl+Shift+Z) */
  var cbxHist = { u: [], r: [], last: null };
  var cbxSave = function (quiet) {
    var now = JSON.stringify(cbx);
    if (!quiet && cbxHist.last && now !== cbxHist.last) { cbxHist.u.push(cbxHist.last); if (cbxHist.u.length > 60) cbxHist.u.shift(); cbxHist.r = []; }
    cbxHist.last = now; store.set('xv5_cubix', cbx);
  };
  cbxHist.last = JSON.stringify(cbx);
  function cbxStep(back) {
    var from = back ? cbxHist.u : cbxHist.r, to = back ? cbxHist.r : cbxHist.u;
    if (!from.length) return false;
    to.push(cbxHist.last); cbxHist.last = from.pop(); cbx = JSON.parse(cbxHist.last); store.set('xv5_cubix', cbx);
    if (!cbx.mods.some(function (m) { return m.uid === cbxSel; })) cbxSel = null;
    cbxRender(); cbxStage(false); cbxDetail(); if (CG.on) { cgOrigin(); cgRender(); }
    return true;
  }
  var cbxProd = function (k) { return byId[CBX[k].pid]; };
  function cbxFabrics() { var p = cbxProd('ac'), v = p && p.variants && p.variants[0]; return v && v.subs ? v.subs : []; }
  function cbxHex() { var f = cbxFabrics().filter(function (x) { return x.label === cbx.fab; })[0] || cbxFabrics()[0]; return f ? f.hex : null; }
  function cbxUrl(k) { var p = cbxProd(k); if (!p) return ''; var u = cbx.wood === 'Gelap' && p.vmodels && p.vmodels.Gelap || p.model; return u ? src(u) : ''; }
  var cbxUnit = function (k) { var p = cbxProd(k); return p && p.price || 0; };
  function cbxPrice(c) {
    var n = {}, left = {}, rows = [], total = 0, unitSum = 0;
    (c && c.mods || []).forEach(function (m) { if (CBX[m.k]) n[m.k] = (n[m.k] || 0) + 1; });
    Object.keys(n).forEach(function (k) { left[k] = n[k]; unitSum += n[k] * cbxUnit(k); });
    CBX_PACK.forEach(function (pk) {
      var p = byId[pk.pid]; if (!p || !p.price) return;
      var times = Math.min.apply(null, Object.keys(pk.need).map(function (k) { return Math.floor((left[k] || 0) / pk.need[k]); }));
      if (times > 0) { Object.keys(pk.need).forEach(function (k) { left[k] -= pk.need[k] * times; }); rows.push({ l: T(pk.l), q: times, v: p.price }); total += p.price * times; }
    });
    Object.keys(CBX).forEach(function (k) { if (left[k]) { rows.push({ l: CBX[k].n + ' (' + CBX[k].l + ')', q: left[k], v: cbxUnit(k) }); total += cbxUnit(k) * left[k]; } });
    return { rows: rows, total: total, save: Math.max(0, unitSum - total), n: n };
  }
  function cbxSub(c) {
    var n = cbxPrice(c).n, parts = Object.keys(CBX).filter(function (k) { return n[k]; }).map(function (k) { return n[k] + ' ' + CBX[k].l; });
    return [T(c.wood), c.fab || (cbxFabrics()[0] || {}).label, parts.join(' · ')].filter(Boolean).join(' · ');
  }
  function cbxStage(reframe) {
    if (!XW.ok || !XW.cfgSync) return;
    stageKind = 'cubixcfg';
    var mods = cbx.mods.filter(function (m) { return CBX[m.k] && cbxUrl(m.k); }).map(function (m) { return { uid: m.uid, url: cbxUrl(m.k), cat: CBX[m.k].cat, type: CBX[m.k].type, x: m.x, z: m.z, r: m.r, flip: m.flip, auto: m.auto }; });
    cbx.mods.forEach(function (m) { delete m.auto; });
    XW.cfgSync(mods, cbxHex(), reframe);
    if (XW.cfgSelect) XW.cfgSelect(cbxSel);
  }
  function cbxDetail() {
    var pr = cbxPrice(cbx);
    setDetail({ name: T('Konfigurasi CUBIX'), sub: T('{n} modul', { n: cbx.mods.length }) + ' · ' + T(cbx.wood) + ' · ' + (cbx.fab || (cbxFabrics()[0] || {}).label || ''), cols: [], priceK: T('Total'), price: pr.total ? rupiah(pr.total) : '', act: pr.total ? { t: T('Ke tas'), icon: 'i-bag', fn: cbxToBag } : null });
  }
  function cbxRender() {
    var box = $('#cbxBody'); if (!box) return;
    var pr = cbxPrice(cbx), sel = cbx.mods.filter(function (m) { return m.uid === cbxSel; })[0], fabs = cbxFabrics(), fab = cbx.fab || (fabs[0] || {}).label;
    var opt = function (attr, v, on, label, hex) { return '<button type="button" class="cz-o' + (on ? ' is-on' : '') + '" ' + attr + '="' + esc(v) + '" title="' + esc(label) + '">' + (hex ? '<i class="cz-o__c" style="--c:' + hex + '"></i>' : '') + '<span>' + esc(label) + '</span></button>'; };
    var h = '<div class="cbx-g"><p class="og__h"><span>' + T('Preset') + '</span></p><div class="og">' + Object.keys(CBX_PRESET).filter(function (k) { return !CBX_PRESET[k].hide; }).map(function (k) { return opt('data-cbx-preset', k, false, T(CBX_PRESET[k].l)); }).join('') + '</div></div>';
    h += '<div class="cbx-g"><p class="og__h"><span>' + T('Tambah modul') + '</span><b>' + T('{n} modul', { n: cbx.mods.length }) + '</b></p><div class="cz-grid">' + Object.keys(CBX).map(function (k) {
      return '<button type="button" class="cz-o cz-card" data-cbx-add="' + k + '" title="' + esc(CBX[k].n) + '"><span class="cz-card__f"><span class="cz-card__m is-m" style="--m:' + CBX[k].m.replace(/"/g, '&quot;') + '"></span>' + (pr.n[k] ? '<i class="cbx-n">' + pr.n[k] + '</i>' : '') + '</span><span class="cz-card__l"><span>' + esc(CBX[k].l) + '</span></span></button>';
    }).join('') + '</div></div>';
    h += '<div class="cbx-g"><p class="og__h"><span>' + T('Modul terpilih') + '</span><b>' + (sel ? esc(CBX[sel.k].n + ' (' + CBX[sel.k].l + ')') : '—') + '</b></p>' + (sel ? '<div class="og">' +
      opt('data-cbx-do', 'rot', false, T('Putar 90°')) + opt('data-cbx-do', 'flip', !!sel.flip, T('Balik')) + opt('data-cbx-do', 'dup', false, T('Duplikat')) + opt('data-cbx-do', 'del', false, T('Hapus')) + '</div>' : '<p class="note">' + T(cbx.mods.length ? 'Ketuk modul di panggung untuk mengubahnya.' : 'Belum ada modul — pilih preset atau tambah modul.') + '</p>') + '</div>';
    h += '<div class="cbx-g"><p class="og__h"><span>' + T('Kayu') + '</span><b>' + T(cbx.wood) + '</b></p><div class="og">' + ['Terang', 'Gelap'].map(function (wd) { return opt('data-cbx-wood', wd, cbx.wood === wd, T(wd)); }).join('') + '</div></div>';
    h += '<div class="cbx-g"><p class="og__h"><span>' + T('Warna kain') + '</span><b>' + esc(fab || '') + '</b></p><div class="og">' + fabs.map(function (x) { return opt('data-cbx-fab', x.label, x.label === fab, x.label, x.hex); }).join('') + '</div></div>';
    h += '<div class="cbx-g"><p class="og__h"><span>' + T('Rincian harga') + '</span></p><dl class="cbx-sum">' + (pr.rows.length ? pr.rows.map(function (r) { return '<div><dt>' + esc(r.l) + (r.q > 1 ? ' × ' + r.q : '') + '</dt><dd>' + rupiah(r.v * r.q) + '</dd></div>'; }).join('') : '<div><dt>—</dt><dd></dd></div>') + '</dl></div>';
    box.innerHTML = h;
    $('#cbxTotal').textContent = pr.total ? rupiah(pr.total) : '—';
    $('#cbxSave').textContent = pr.save ? T('Hemat {v} dengan harga paket', { v: rupiah(pr.save) }) : '';
    $('#cbxBag').disabled = !pr.total;
    czLazy && czLazy(box);
  }
  function cbxChanged(reframe) { cbxRender(); cbxStage(reframe); cbxSave(); cbxDetail(); if (CG.on) cgRender(); }   // cbxStage dulu: tanda auto dibuang sebelum disimpan
  function cbxEdit(act) {
    var i = cbx.mods.map(function (m) { return m.uid; }).indexOf(cbxSel); if (i < 0) return;
    var m = cbx.mods[i];
    if (act === 'rot') m.r = ((m.r || 0) + 1) % 4;
    else if (act === 'flip') m.flip = !m.flip;
    else if (act === 'dup') { var d = JSON.parse(JSON.stringify(m)); d.uid = cbxUid(); d.x += .64; d.auto = true; cbx.mods.push(d); cbxSel = d.uid; }
    else if (act === 'del') { cbx.mods.splice(i, 1); cbxSel = null; }
    cbxChanged(act === 'dup' || act === 'del');
  }
  $('#cbxBody') && $('#cbxBody').addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-cbx-preset]'))) { cbx = cbxFromPreset(b.dataset.cbxPreset, cbx); cbxSel = null; if (CG.on) cgOrigin(); cbxChanged(true); return; }
    if ((b = e.target.closest('[data-cbx-add]'))) {
      var k = b.dataset.cbxAdd, maxX = cbx.mods.reduce(function (n, m) { return Math.max(n, m.x); }, -.64), seat = CBX[k].cat === 'seats';
      var m = { uid: cbxUid(), k: k, x: seat ? maxX + .64 : 0, z: seat ? 0 : 1.02, r: 0, flip: false, auto: true };
      cbx.mods.push(m); cbxSel = m.uid; cbxChanged(true); return;
    }
    if ((b = e.target.closest('[data-cbx-do]'))) { cbxEdit(b.dataset.cbxDo); return; }
    if ((b = e.target.closest('[data-cbx-wood]'))) { cbx.wood = b.dataset.cbxWood; cbxChanged(false); return; }
    if ((b = e.target.closest('[data-cbx-fab]'))) { cbx.fab = b.dataset.cbxFab; cbxChanged(false); return; }
  });

  /* ---------- Grid layout: tampak atas, 1 kotak = 1 modul (64 cm), depan di bawah. Pilih tipe lalu klik kotak:
     kosong → tambah, berisi → ganti tipe (posisi & putaran tetap); Hapus → buang. Panggung, harga & undo ikut. */
  var CG = { G: .64, cols: 9, rows: 6, tool: 'ac', x0: 0, z0: 0, on: false };
  var CBX_SIZE = { ac: [.64, .64], al: [.65, .64], ot: [.63, .63], ct: [.94, .63], st: [.63, .63] };
  function cgSpan(m) { var s = CBX_SIZE[m.k] || [.64, .64], a = Math.max(1, Math.ceil(s[0] / CG.G - .2)), b = Math.max(1, Math.ceil(s[1] / CG.G - .2)); return (m.r || 0) % 2 ? [b, a] : [a, b]; }
  function cgOrigin() {   // titik grid mengikuti susunan (modul jatuh tepat di kotak), dipusatkan
    var ms = cbx.mods, G = CG.G; if (!ms.length) { CG.x0 = 0; CG.z0 = 0; return; }
    var m0 = ms[0], sp = cgSpan(m0), ox = m0.x - (sp[0] - 1) * G / 2, oz = m0.z - (sp[1] - 1) * G / 2;
    ox = ((ox % G) + G) % G; oz = ((oz % G) + G) % G;
    var xs = ms.map(function (m) { return m.x; }), zs = ms.map(function (m) { return m.z; });
    CG.x0 = ox + Math.round(((Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2 - ox) / G) * G;
    CG.z0 = oz + Math.round((Math.min.apply(null, zs) - oz) / G) * G;
  }
  var cgCellX = function (c) { return CG.x0 + (c - 4) * CG.G; }, cgCellZ = function (r) { return CG.z0 + (r - 1) * CG.G; };
  function cgCells(m) { var sp = cgSpan(m), c0 = Math.round((m.x - (sp[0] - 1) * CG.G / 2 - CG.x0) / CG.G) + 4, r0 = Math.round((m.z - (sp[1] - 1) * CG.G / 2 - CG.z0) / CG.G) + 1; return { c: c0, r: r0, w: sp[0], h: sp[1] }; }
  function cgAt(c, r) { for (var i = cbx.mods.length - 1; i >= 0; i--) { var q = cgCells(cbx.mods[i]); if (c >= q.c && c < q.c + q.w && r >= q.r && r < q.r + q.h) return cbx.mods[i]; } return null; }
  function cgRender() {
    if (!CG.on) return;
    var tools = Object.keys(CBX).map(function (k) { return '<button type="button" class="cz-o' + (CG.tool === k ? ' is-on' : '') + '" data-cg-tool="' + k + '" title="' + esc(CBX[k].n) + '"><i class="cbx-ti" style="--m:' + CBX[k].m.replace(/"/g, '&quot;') + '"></i><span>' + esc(CBX[k].l) + '</span></button>'; }).join('') +
      '<button type="button" class="cz-o' + (CG.tool === 'del' ? ' is-on' : '') + '" data-cg-tool="del"><span>' + T('Hapus') + '</span></button>' +
      '<button type="button" class="cz-o" data-cg-do="rot"' + (cbxSel ? '' : ' disabled') + '><span>' + T('Putar 90°') + '</span></button><button type="button" class="cz-o" data-cg-do="flip"' + (cbxSel ? '' : ' disabled') + '><span>' + T('Balik') + '</span></button>';
    $('#cbxTools').innerHTML = tools;
    var cell = 34, gap = 2, h = '';
    for (var r = 0; r < CG.rows; r++) for (var c = 0; c < CG.cols; c++) h += '<button type="button" data-c="' + c + '" data-r="' + r + '" aria-label="' + (c + 1) + ',' + (r + 1) + '"></button>';
    h += cbx.mods.map(function (m) {
      var q = cgCells(m); if (q.c < 0 || q.r < 0 || q.c + q.w > CG.cols || q.r + q.h > CG.rows) return '';
      var bw = q.w * cell + (q.w - 1) * gap, bh = q.h * cell + (q.h - 1) * gap, odd = (m.r || 0) % 2;
      // ikon digambar tegak (lebar × tinggi asli) lalu diputar: depan modul (+z) = bawah grid
      return '<span class="cbx-mod' + (m.uid === cbxSel ? ' is-sel' : '') + '" style="left:calc(50% - ' + (CG.cols * (cell + gap) - gap) / 2 + 'px + ' + q.c * (cell + gap) + 'px);top:' + (8 + q.r * (cell + gap)) + 'px;width:' + bw + 'px;height:' + bh + 'px">' +
        '<i style="--m:' + CBX[m.k].m.replace(/"/g, '&quot;') + ';' + (odd ? 'inset:auto;left:50%;top:50%;width:' + (bh - 6) + 'px;height:' + (bw - 6) + 'px;' : '') + 'transform:' + (odd ? 'translate(-50%,-50%) ' : '') + 'rotate(' + (-(m.r || 0) * 90) + 'deg) scaleX(' + (m.flip ? -1 : 1) + ')"></i></span>';
    }).join('');
    h += '<p class="cbx-cells__front">' + T('Depan') + '</p>';
    $('#cbxCells').innerHTML = h;
  }
  function cgOpen(on) {
    var box = $('#cbxGrid'); CG.on = on;
    if (on) { html.classList.toggle('cz-box3', czLayout() === 'box3'); cgOrigin(); cgRender(); }
    box.classList.toggle('is-on', on); box.setAttribute('aria-hidden', on ? 'false' : 'true');
    $('#cbxGridBtn').classList.toggle('is-on', on);
    insets();
  }
  function cgClick(c, r) {
    var m = cgAt(c, r), t = CG.tool, G = CG.G;
    if (t === 'del') { if (!m) return; cbx.mods = cbx.mods.filter(function (x) { return x !== m; }); if (cbxSel === m.uid) cbxSel = null; cbxChanged(true); cgRender(); return; }
    if (m) { if (m.k !== t) m.k = t; cbxSel = m.uid; cbxChanged(false); cgRender(); return; }
    var n = { uid: cbxUid(), k: t, r: 0, flip: false }, sp = cgSpan(n);
    for (var i = 0; i < sp[0]; i++) for (var j = 0; j < sp[1]; j++) if (cgAt(c + i, r + j) || c + i >= CG.cols || r + j >= CG.rows) return;   // tidak muat
    n.x = +(cgCellX(c) + (sp[0] - 1) * G / 2).toFixed(3); n.z = +(cgCellZ(r) + (sp[1] - 1) * G / 2).toFixed(3);
    if (t === 'ac') {   // lengan AC ke sisi luar: tetangga di kiri saja → lengan kanan; di kanan saja → lengan kiri
      var seat = function (x) { return x && CBX[x.k].cat === 'seats'; }, L = seat(cgAt(c - 1, r)), Rt = seat(cgAt(c + 1, r));
      if (Rt && !L) n.flip = true;
    }
    cbx.mods.push(n); cbxSel = n.uid; cbxChanged(true); cgRender();
  }
  $('#cbxGridBtn') && $('#cbxGridBtn').addEventListener('click', function () { cgOpen(!CG.on); });
  $('#cbxGrid') && $('#cbxGrid').addEventListener('click', function (e) {
    var b;
    if (e.target.closest('[data-grid-close]')) { cgOpen(false); return; }
    if ((b = e.target.closest('[data-cg-tool]'))) { CG.tool = b.dataset.cgTool; cgRender(); return; }
    if ((b = e.target.closest('[data-cg-do]'))) { cbxEdit(b.dataset.cgDo); cgRender(); return; }
    if ((b = e.target.closest('[data-c]'))) cgClick(+b.dataset.c, +b.dataset.r);
  });
  function cbxEntry() { return { id: 'cbx-' + Date.now().toString(36), type: 'cubix', title: T('Konfigurasi CUBIX'), sub: cbxSub(cbx), cfg: JSON.parse(JSON.stringify(cbx)), price: cbxPrice(cbx).total, img: XW.cfgShot ? XW.cfgShot(220) : '', q: 1 }; }
  function cbxToBag() { if (!cbxPrice(cbx).total) return; addEntry(cbxEntry()); }
  $('#cbxBag') && $('#cbxBag').addEventListener('click', cbxToBag);
  // buka konfigurator: dari tas (susunan tersimpan) atau dari halaman produk CUBIX (preset sesuai produk, kayu & kain ikut pilihan)
  function cbxOpen(cfg) { if (cfg) { cbx = JSON.parse(JSON.stringify(cfg)); cbxSave(); } cbxSel = null; go('cubix'); }
  var CBX_FOR = { 'cubix-series-1-seater-ac-kayu-terang': '1s', 'cubix-series-1-seater-al-kayu-terang': '1al', 'cubix-series-ottoman-kayu-terang': '1ot', 'cubix-series-2-seater-ac-ac-kayu-terang': '2s', 'cubix-series-3-seaters-ac-al-ac-kayu-terang': '3s', 'cubixct': 'lounge', 'cubix-series-meja-sudut-side': 'set' };
  CBX_PRESET['1al'] = { l: 'AL', m: [['al', 0, 0, 0, 0]], hide: true }; CBX_PRESET['1ot'] = { l: 'OT', m: [['ot', 0, 0, 0, 0]], hide: true };
  $('#pdCfg') && $('#pdCfg').addEventListener('click', function () {
    if (typeof advOpen === 'function') advOpen(false);
    var p = kList[kI]; if (!p) return;
    var c = cur(p), base = { wood: c.v && /gelap/i.test(c.v.label) ? 'Gelap' : 'Terang', fab: c.sub && c.sub.hex ? c.sub.label : cbx.fab };
    cbx = cbxFromPreset(CBX_FOR[p.id] || '3s', base); cbxSave(); cbxSel = null; go('cubix');
  });
  XW.onCfgPick = function (uid) { if (current !== 'cubix') return; cbxSel = uid; cbxRender(); if (CG.on) cgRender(); };
  XW.onCfgTurn = function (uid, dir) { cbx.mods.forEach(function (m) { if (m.uid === uid) m.r = (((m.r || 0) + dir) % 4 + 4) % 4; }); cbxSel = uid; cbxChanged(false); };
  // susunan CUBIX → Ruang: tiap modul jadi furnitur ruang (kayu, kain, putaran & cermin ikut), diletakkan di sebelah kanan isi ruang
  function cbxToRoom() {
    if (!cbx.mods.length) return;
    var l = roomList(), right = l.reduce(function (m, x) { return Math.max(m, (x.x || 0) + roomWidth(x) / 2); }, -1e9);
    var minX = Math.min.apply(null, cbx.mods.map(function (m) { return m.x; })), maxX = Math.max.apply(null, cbx.mods.map(function (m) { return m.x; }));
    var dx = l.length ? right + .5 + .35 - minX : -(minX + maxX) / 2, t = Date.now().toString(36), fi = Math.max(0, cbxFabrics().map(function (x) { return x.label; }).indexOf(cbx.fab));
    cbx.mods.forEach(function (m, i) {
      var p = cbxProd(m.k); if (!p) return;
      var vi = p.variants && p.variants.length ? Math.max(0, p.variants.map(function (v) { return v.label; }).indexOf(cbx.wood)) : -1, v = p.variants && p.variants[vi];
      l.push({ kind: 'product', pid: p.id, v: vi, s: v && v.subs && v.subs.length ? Math.min(fi, v.subs.length - 1) : -1, title: p.name, sub: T(cbx.wood) + (CBX[m.k].cat === 'seats' ? ' · ' + cbx.fab : ''), img: src(p.img, 400), rid: 'R' + t + i, x: +(m.x + dx).toFixed(3), z: m.z, ry: (m.r || 0) * 90, flip: !!m.flip });
    });
    roomSave(l); notice(T('Konfigurasi CUBIX ditambahkan ke ruang') + ' · ' + T('Lihat ruang'));
    roomBump();
  }
  $('#cbxRoom') && $('#cbxRoom').addEventListener('click', cbxToRoom);
  XW.onCfgMove = function (uid, x, z, auto) { cbx.mods.forEach(function (m) { if (m.uid === uid) { m.x = x; m.z = z; } }); cbxSave(auto); if (CG.on) cgRender(); };   // auto: bagian dari "tambah modul", bukan langkah sendiri
  function histStep(back) {
    var ok = current === 'cubix' ? cbxStep(back) : current === 'ruang' ? roomStep(back) : current === 'customize' ? czStep(back) : false;
    if (ok) notice(T(back ? 'Diurungkan' : 'Diulangi'));
    return ok;
  }
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || (current !== 'cubix' && current !== 'ruang' && current !== 'customize') || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
    var k = e.key.toLowerCase();
    if (k === 'z' || k === 'y') { e.preventDefault(); histStep(k === 'z' && !e.shiftKey); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey) return;
    if (current !== 'cubix' || !cbxSel || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
    var k = e.key.toLowerCase();
    if (k === 'r') cbxEdit('rot'); else if (k === 'f') cbxEdit('flip'); else if (k === 'delete' || k === 'backspace') { e.preventDefault(); cbxEdit('del'); }
  });

  /* ======================================================================
     MENU KLIK KANAN di panggung — opsi sesuai yang diklik (modul CUBIX, furnitur ruang, produk) + umum
     (Tampilkan ukuran, Reset tampilan). Opsi baru cukup ditambah di ctxItems.
     ====================================================================== */
  var ctxEl = $('#ctxMenu'), ctxPick = null, ctxXY = null;
  /* Isi menu: baris aksi (undo, Animate, modul …) lalu baris pengaturan tampilan dalam toggle kecil —
     Ukuran, Pembanding (kotak samping saat hover), Putar bebas, Tema, Background — dan Reset tampilan.
     Bentuk entri: ['id', label] aksi · ['id', label, on] aksi bertanda · { seg: label, opts: [[id, label, on] …] }
     · { fly: label, cur: teks, opts: [[id, label, on] …] } · null = garis pemisah */
  function ctxItems(pick) {
    var it = [];
    if (pick && pick.kind === 'cfg' && current === 'cubix') { cbxSel = pick.uid; cbxRender(); if (XW.cfgSelect) XW.cfgSelect(pick.uid); it.push(['cfg-rot', T('Putar 90°')], ['cfg-flip', T('Balik')], ['cfg-dup', T('Duplikat')], ['cfg-del', T('Hapus modul')], null); }
    if (pick && pick.kind === 'room') it.push(['room-rot', T('Putar 45°')], ['room-del', T('Hapus dari ruang')], null);
    var hs = current === 'cubix' ? cbxHist : current === 'ruang' ? roomHist : current === 'customize' ? czHist : null;
    if (hs && (hs.u.length || hs.r.length)) { if (hs.u.length) it.push(['undo', T('Urungkan') + '  ·  Ctrl+Z']); if (hs.r.length) it.push(['redo', T('Ulangi') + '  ·  Ctrl+Shift+Z']); it.push(null); }
    if (XW.motions && XW.motions().length && !(pick && pick.kind !== 'item' && pick.kind)) it.push(['anim', T('Animate'), XW.motions().some(function (m) { return m.to > .5; })], null);
    var dm = dimsMode(), hk = XW.human ? XW.human() : false, fr = freeNow(), th = themeNow(), bg = bgNow(), pn = plinthNow();
    it.push({ seg: T('Ukuran'), opts: [['dims:0', 'Off', dm === 0], ['dims:1', 'Basic', dm === 1], ['dims:2', 'Advance', dm === 2]] });
    it.push({ fly: T('Pembanding'), key: 'human', cur: hk ? (({ pria: T('Pria') + ' · 170', wanita: T('Wanita') + ' · 160', anak: T('Anak') + ' · 110', manikin: T('Manikin') + ' · 170' })[hk] || T('Tanpa')) : T('Tanpa'), opts: [['human:pria', T('Pria') + ' · 170 cm', hk === 'pria'], ['human:wanita', T('Wanita') + ' · 160 cm', hk === 'wanita'], ['human:anak', T('Anak') + ' · 110 cm', hk === 'anak']] });   // 26 Okt: pisang / kaleng / bola dihapus, + anak kecil (pemilik)
    it.push({ seg: T('Putar bebas'), opts: [['free:1', 'On', fr], ['free:0', 'Off', !fr]] });
    it.push({ seg: T('Podium'), opts: [['plinth:1', 'On', pn], ['plinth:0', 'Off', !pn]] });   // 27 Okt: podium bulat (lazy susan) muncul / hilang
    var rl = reflNow(); it.push({ seg: T('Refleksi lantai'), opts: [['refl:0', 'Off', rl === 0], ['refl:1', 'Low', rl === 1], ['refl:2', 'Mid', rl === 2], ['refl:3', 'High', rl === 3]] });   // C77 → C78: Off / Low / Mid / High (kata pemilik)
    var sh = XW.shell ? XW.shell() : null;   // 30 Okt (C76): produk berplafon → tinggi plafon; produk bertembok → tembok tampil / sembunyi
    if (sh && sh.ceil) it.push({ fly: T('Tinggi plafon'), key: 'ceil', cur: String(sh.h.toFixed(1)).replace('.', ',') + ' m', opts: CEIL_HS.map(function (h) { return ['ceil:' + h, String(h.toFixed(1)).replace('.', ',') + ' m', Math.abs(sh.h - h) < .01]; }) });
    if (sh && sh.wall) it.push({ seg: T('Tembok'), opts: [['walls:1', 'On', sh.walls], ['walls:0', 'Off', !sh.walls]] });
    it.push({ seg: T('Tema'), opts: [['theme:dark', T('Gelap'), th === 'dark'], ['theme:light', T('Terang'), th === 'light']] });
    it.push({ seg: 'Background', opts: [['bg:default', 'Default', bg === 'default'], ['bg:studio', 'Studio', bg === 'studio'], ['bg:classic', 'Classic', bg === 'classic'], ['bg:grid', T('Garis'), bg === 'grid']] });
    it.push(null, ['reset', T('Reset tampilan')]);
    return it;
  }
  function ctxHtml(pick) {
    var segBtn = function (o) { return '<button type="button" role="menuitemradio" aria-checked="' + (o[2] ? 'true' : 'false') + '" class="' + (o[2] ? 'is-on' : '') + '" data-ctx="' + o[0] + '"><span>' + esc(o[1]) + '</span></button>'; };
    return '<p class="ctx__h">' + T('Panggung') + '</p>' + ctxItems(pick).map(function (o) {
      if (!o) return '<hr>';
      if (o.seg) return '<div class="ctx__row"><span class="ctx__l">' + esc(o.seg) + '</span><div class="ctx__seg">' + o.opts.map(segBtn).join('') + '</div></div>';
      if (o.fly) return '<div class="ctx__row ctx__row--fly" tabindex="0" data-fk="' + (o.key || '') + '"><span class="ctx__l">' + esc(o.fly) + '</span><span class="ctx__cur" data-fly><span>' + esc(o.cur) + '</span><svg viewBox="0 0 24 24"><use href="#i-arrow"/></svg></span><div class="ctx__fly" role="group">' + o.opts.map(function (q) { return '<button type="button" role="menuitemradio" aria-checked="' + (q[2] ? 'true' : 'false') + '" class="more__item ' + (q[2] ? 'is-on' : '') + '" data-ctx="' + q[0] + '"><span>' + esc(q[1]) + '</span><i class="' + (q[2] ? 'is-on' : '') + '"></i></button>'; }).join('') + '</div></div>';
      return '<button type="button" class="more__item" role="menuitem" data-ctx="' + o[0] + '"><span>' + esc(o[1]) + '</span>' + (o.length > 2 ? '<i class="' + (o[2] ? 'is-on' : '') + '"></i>' : '') + '</button>';
    }).join('');
  }
  function ctxOpen(x, y, pick) {
    ctxPick = pick; ctxXY = { x: x, y: y };
    ctxEl.innerHTML = ctxHtml(pick);
    var left = Math.max(8, Math.min(innerWidth - ctxEl.offsetWidth - 8, x + 4));
    ctxEl.style.left = left + 'px';
    ctxEl.style.top = Math.max(8, Math.min(innerHeight - ctxEl.offsetHeight - 8, y + 4)) + 'px';
    ctxEl.classList.toggle('ctx--flipl', left + ctxEl.offsetWidth + 190 > innerWidth);   // kotak samping ke kiri bila mepet tepi kanan
    ctxEl.classList.add('is-on');
  }
  // toggle di menu: menu tetap terbuka, isinya diperbarui di tempat
  function ctxRefresh() { if (ctxEl.classList.contains('is-on')) ctxEl.innerHTML = ctxHtml(ctxPick); }
  // layar sentuh: ketuk baris Pembanding = buka / tutup kotak samping (hover tidak ada)
  ctxEl.addEventListener('click', function (e) {
    var cur = e.target.closest('[data-fly]'); if (!cur) return;
    if (cur.closest('[data-fk]').dataset.fk === 'human' && XW.human && XW.human()) { store.set('xv5_human', XW.human(false) || 0); renderSettings(); ctxRefresh(); return; }   // 26 Okt: menyala → sekali klik = mati (hanya baris Pembanding)
    cur.closest('.ctx__row--fly').classList.toggle('is-open');
  });
  function ctxClose() { ctxEl.classList.remove('is-on'); ctxPick = null; }
  XW.onContext = function (x, y, pick) { ctxOpen(x, y, pick); };
  var CEIL_HS = [2.8, 3, 3.2, 3.5, 4, 4.5];   // C76: tinggi plafon minimal 2,8 m, sampai 4,5 m
  if (XW.setCeil) XW.setCeil(store.get('xv5_ceil', 2.8));
  if (XW.setFloorRefl) XW.setFloorRefl(reflNow());   // C77: lantai berefleksi tinggi (bawaan)
  if (XW.setWalls) XW.setWalls(!!store.get('xv5_walls', 1));
  (function () { var hk = store.get('xv5_human', 0); if (XW.human && hk) XW.human(hk === 1 ? 'pria' : hk); })();   // manikin skala diingat di perangkat
  function ctxOpenAgain() { if (ctxXY && ctxPick !== undefined) { ctxEl.innerHTML = ctxHtml(ctxPick); ctxEl.classList.add('is-on'); } }
  ctxEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ctx]'); if (!b) return;
    var a = b.dataset.ctx, pick = ctxPick; ctxEl.classList.remove('is-on');
    if (a.indexOf('dims:') === 0) { store.set('xv5_dims', +a.slice(5)); renderSettings(); ctxOpenAgain(); return; }
    if (a.indexOf('free:') === 0) { store.set('xv5_free', +a.slice(5)); applyFree(); ctxOpenAgain(); return; }
    if (a.indexOf('plinth:') === 0) { store.set('xv5_plinth', +a.slice(7)); applyPlinth(); ctxOpenAgain(); return; }
    if (a.indexOf('refl:') === 0) { reflSet(+a.slice(5)); ctxOpenAgain(); return; }
    if (a.indexOf('ceil:') === 0) { store.set('xv5_ceil', +a.slice(5)); if (XW.setCeil) XW.setCeil(+a.slice(5)); ctxOpenAgain(); return; }
    if (a.indexOf('walls:') === 0) { store.set('xv5_walls', +a.slice(6)); if (XW.setWalls) XW.setWalls(!!+a.slice(6)); ctxOpenAgain(); return; }
    if (a.indexOf('theme:') === 0) { setTheme(a.slice(6)); ctxOpenAgain(); return; }
    if (a.indexOf('bg:') === 0) { store.set('xv5_bg', a.slice(3)); applyBg(); renderSettings(); ctxOpenAgain(); return; }
    if (a === 'reset') { if (XW.recenter) XW.recenter(); return; }
    if (a.indexOf('human:') === 0) { if (XW.human) { var hk = a.slice(6); store.set('xv5_human', XW.human(XW.human() === hk ? false : hk) || 0); renderSettings(); } ctxOpenAgain(); return; }   // pilih lagi = sembunyikan
    if (a === 'undo' || a === 'redo') { histStep(a === 'undo'); return; }
    if (a === 'anim') { if (XW.animate) XW.animate(); return; }
    if (a.indexOf('cfg-') === 0) { cbxEdit({ 'cfg-rot': 'rot', 'cfg-flip': 'flip', 'cfg-dup': 'dup', 'cfg-del': 'del' }[a]); return; }
    if (pick && a === 'room-rot') { var l = roomList(); l.forEach(function (it) { if (it.rid === pick.rid) { it.ry = ((it.ry || 0) + 45) % 360; if (XW.roomSet) XW.roomSet(it.rid, { ry: it.ry }); } }); roomSave(l); return; }
    if (pick && a === 'room-del') { roomSave(roomList().filter(function (it) { return it.rid !== pick.rid; })); renderRoom(); if (XW.roomRemove && XW.roomRemove(pick.rid)) roomDetail(); else roomStage(); }
  });
  document.addEventListener('pointerdown', function (e) { if (ctxEl.classList.contains('is-on') && !ctxEl.contains(e.target)) ctxClose(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { ctxClose(); if (CG.on && current === 'cubix') cgOpen(false); } });
  window.addEventListener('wheel', ctxClose, { passive: true });
  window.addEventListener('resize', ctxClose);
  enter.cubix = function () { cbxRender(); cbxStage(true); cbxDetail(); };
  leave.cubix = function (to) { cbxSel = null; if (CG.on) cgOpen(false); if (OWN_STAGE.indexOf(to) < 0) showFurniture(); };
  roomBadge();
  $('#bagCheckout').addEventListener('click', function () { openPay(Object.keys(bag).map(function (k) { return bag[k]; }), 'tas'); });
  renderBag();

  /* ======================================================================
     AKUN — masuk / daftar (js/auth.js). Tidak wajib untuk membeli:
     tamu tetap bisa checkout; akun mengisi data & alamat otomatis.
     ====================================================================== */
  var XA = window.XAUTH;
  var me = function () { return XA ? XA.user() : null; };
  var initial = function (n) { return String(n || '?').trim().charAt(0).toUpperCase() || '?'; };
  // logo asli (js/logos.js) — WhatsApp, Google, Email, Instagram & metode pembayaran
  var xl = function (k, cls) { var s = (window.XLOGO || {})[k]; return s ? '<span class="xl' + (cls ? ' ' + cls : '') + '" title="' + esc(k) + '">' + s + '</span>' : ''; };
  var PROV_ICON = { whatsapp: xl('whatsapp'), google: xl('google') };

  /* ---- CO-15 isian bersama (pemilik no. 223–224, 23 Des; V10_CHECKOUT.md §11.2) ----
     Label di atas kotak dan selalu terlihat; contoh isi menjadi keterangan di bawah kotak, bukan tulisan samar di dalamnya;
     "(opsional)" pada isian yang boleh kosong, tanda * pada isian wajib (dijelaskan satu baris di awal formulir: fldKey);
     pesan kesalahan muncul di bawah isian saat pindah isian dan terbaca pembaca layar; isian tidak pernah dikosongkan.
     Dipakai checkout, Profil (alamat, akun, lacak) dan jendela Masuk. */
  var fldN = 0;
  function fldH(o) {
    var id = 'xf' + (++fldN), hid = o.hint ? id + 'h' : '';
    var at = (o.k ? ' data-cf="' + o.k + '"' : '') + (o.attr || '') + (o.type ? ' type="' + o.type + '"' : '') + (o.ac ? ' autocomplete="' + o.ac + '"' : '') +
      (o.im ? ' inputmode="' + o.im + '"' : '') + (o.ekh ? ' enterkeyhint="' + o.ekh + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') +
      (hid ? ' aria-describedby="' + hid + '"' : '') + (o.opt ? '' : ' aria-required="true"');
    var box = o.area ? '<textarea id="' + id + '" rows="' + (o.rows || 2) + '"' + at + '>' + esc(o.val || '') + '</textarea>'
      : o.sel ? '<select id="' + id + '"' + at + '>' + o.sel + '</select>'
      : '<input id="' + id + '"' + at + ' value="' + esc(o.val || '') + '">';
    if (o.pre) box = '<div class="co-tel__in"><b>' + o.pre + '</b>' + box + '</div>';
    return '<div class="fld fld--x' + (o.full === false ? '' : ' fld--full') + (o.cls ? ' ' + o.cls : '') + '"' + (o.req ? ' data-req="' + o.req + '"' : '') + '>' +
      '<span><label for="' + id + '">' + o.lab + (o.opt ? ' <i class="fld__o">' + T('(opsional)') + '</i>' : '') + '</label>' + (o.opt ? '' : '<i class="fld__q" aria-hidden="true">*</i>') + '</span>' +
      box + (o.hint ? '<em class="fld__h" id="' + hid + '">' + o.hint + '</em>' : '') + '</div>';
  }
  function fldKey() { return '<p class="note fld-key">' + T('Tanda * wajib diisi.') + '</p>'; }
  function fldErr(fld, msg) {
    if (!fld) return;
    var inp = $('input, textarea, select', fld), e = $('.fld__e', fld);
    fld.classList.toggle('is-err', !!msg);
    if (inp) { if (msg) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); }
    if (msg) { if (!e) { e = document.createElement('em'); e.className = 'fld__e'; e.setAttribute('role', 'alert'); fld.appendChild(e); } e.textContent = msg; }
    else if (e) e.remove();
  }

  /* ---- CO-10 satu cara masuk di seluruh situs (V10_CHECKOUT.md §11.7): nomor WhatsApp + kode 6 angka, Google, passkey ----
     Tempat: co (checkout), coch (checkout: ganti nomor), md (jendela Masuk), pf (Profil, belum masuk), ch (Profil: ganti nomor),
     sv (sesudah bayar: data tamu disimpan menjadi akun). Tiap tempat punya keadaan sendiri; tombol & isian ditangani sekali di document. */
  var AUS = {}, AU_CO = { co: 1, coch: 1, sv: 1 }, authAfter = null, authCtx = 'md';
  function auS(k) { return AUS[k] || (AUS[k] = { step: 'phone', phone: '', t: 0, err: '', mode: /ch$/.test(k) ? 'change' : k === 'sv' ? 'save' : 'login' }); }
  function auResend() { return '<button type="button" class="co-link" data-otp-send="whatsapp">' + T('Kirim ulang') + '</button> · <button type="button" class="co-link" data-otp-send="sms">' + T('Kirim lewat SMS') + '</button>'; }
  function auTel(a, lab) {
    return fldH({ lab: lab || T('Nomor WhatsApp'), pre: '+62', attr: ' data-otp-phone', type: 'tel', im: 'tel', ac: 'tel-national', ekh: 'send', val: a.phone, cls: 'co-tel',
      hint: T('Untuk kode masuk dan kabar pesanan dari XIONCO lewat WhatsApp.') + ' ' + T('Contoh: 812 3456 7890') });
  }
  function auBox(k, o) {
    o = o || {};
    var a = auS(k), u = me(), pk = XA.passkey, err = a.err ? '<p class="note is-err" role="alert">' + esc(a.err) + '</p>' : '', h;
    var send = function (lab) { return '<button type="button" class="btn btn--gold btn--full" data-otp-send="whatsapp"' + (a.busy ? ' disabled' : '') + '><span>' + (lab || T('Kirim kode WhatsApp')) + '</span></button>'; };
    if (a.step === 'code') {
      var left = Math.max(0, Math.ceil((a.t - Date.now()) / 1000));
      h = '<p class="txt co-lede">' + T('Kode 6 angka dikirim ke {via} {n}.', { via: a.via === 'sms' ? 'SMS' : 'WhatsApp', n: '<b>' + esc(XA.fmtPhone(a.phone)) + '</b>' }) +
          (a.mode === 'save' ? '' : ' <button type="button" class="co-link" data-otp-edit>' + T('Ubah nomor') + '</button>') + '</p>' +
        fldH({ lab: T('Kode masuk'), attr: ' data-otp-code pattern="[0-9]*"', type: 'text', im: 'numeric', ac: 'one-time-code', ekh: 'done', max: 6, cls: 'co-otp' }) + err +
        '<p class="note co-resend" data-otp-wait>' + (left ? T('Kirim ulang dalam {t}', { t: '<b data-otp-t>' + coClock(left) + '</b>' }) : auResend()) + '</p>' +
        (XA.mode === 'preview' ? '<p class="note">' + T('Pratinjau: kode belum terkirim sungguhan, ketik 6 angka apa saja.') + '</p>' : '') +
        (a.mode === 'change' ? '<button type="button" class="btn btn--ghost" data-au-cancel><span>' + T('Batal') + '</span></button>' : '');
      if (left) setTimeout(auTick, 0);
    } else if (a.step === 'name') {
      h = '<p class="txt co-lede">' + T('Nomor {n} belum punya akun. Satu langkah lagi:', { n: '<b>' + esc(XA.fmtPhone(a.phone)) + '</b>' }) + '</p>' +
        fldH({ lab: T('Nama lengkap'), attr: ' data-otp-name', ac: 'name', ekh: 'done', val: a.name }) + err +
        '<button type="button" class="btn btn--gold btn--full" data-otp-name-ok><span>' + T('Buat akun & lanjut') + '</span></button>';
    } else if (a.mode === 'save') {   // tamu sesudah bayar: nomornya sudah ada, cukup satu kode
      h = send(T('Kirim kode ke {n}', { n: XA.fmtPhone(a.phone) })) + err +
        '<p class="or">' + T('atau') + '</p><button type="button" class="btn btn--line btn--full" data-auth="google">' + xl('google') + '<span>' + T('Simpan dengan Google') + '</span></button>';
    } else if (a.mode === 'change') {
      h = '<p class="txt co-lede">' + T('Kode dikirim ke nomor baru. Nomor di akun diganti setelah kode benar.') + '</p>' + auTel(a, T('Nomor WhatsApp baru')) + err +
        '<div class="co-acts">' + send() + '<button type="button" class="btn btn--ghost" data-au-cancel><span>' + T('Batal') + '</span></button></div>';
    } else if (u && !XA.phoneOk(u.phone)) {   // masuk dengan Google, nomor belum ada: satu isian + kode
      h = '<p class="txt co-lede">' + T('Masuk sebagai {n}. Tambahkan nomor WhatsApp untuk kabar pesanan dan jadwal kirim.', { n: '<b>' + esc(u.name) + '</b>' }) + '</p>' + auTel(a) + (o.extra || '') + err + send();
    } else {
      h = '<p class="txt co-lede">' + (o.lede || T('Cukup nomor WhatsApp, tanpa kata sandi. Nomor baru langsung dibuatkan akun.')) + '</p>' + auTel(a) + (o.extra || '') + err + send() +
        '<p class="or">' + T('atau') + '</p>' +
        '<button type="button" class="btn btn--line btn--full" data-auth="google">' + xl('google') + '<span>' + T('Lanjut dengan Google') + '</span></button>' +
        (pk && pk.ok() && pk.saved() ? '<button type="button" class="btn btn--line btn--full" data-pk-get><svg><use href="#i-key"/></svg><span>' + T('Masuk dengan passkey') + '</span></button>' : '');
    }
    return '<div class="au" data-au="' + k + '">' + h + '</div>';
  }
  function auR(k) { if (AU_CO[k]) renderCo(true); else if (k === 'md') auModal(); else renderProfile(); }
  function auFocus(k, sel) { var el = document.querySelector('[data-au="' + k + '"] ' + sel); if (el) el.focus(); }
  function auSend(k, via) {
    var a = auS(k), inp = document.querySelector('[data-au="' + k + '"] [data-otp-phone]'); if (inp) a.phone = inp.value;
    if (!XA.phoneOk(a.phone)) { a.err = T('Nomor WhatsApp belum benar. Contoh: 812 3456 7890'); auR(k); auFocus(k, '[data-otp-phone]'); return; }
    var u = me();
    if (a.mode === 'change' && u && XA.normPhone(u.phone) === XA.normPhone(a.phone)) { a.err = T('Ini nomor yang sekarang dipakai.'); auR(k); auFocus(k, '[data-otp-phone]'); return; }
    a.err = ''; a.busy = true; auR(k);
    XA.sendCode(a.phone, via).then(function (r) {
      a.busy = false; a.step = 'code'; a.via = (r && r.via) || via; a.t = Date.now() + ((r && r.wait) || 60) * 1000;
      auR(k); auFocus(k, '[data-otp-code]'); auTick();
    });
  }
  function auCheck(k, code) {
    var a = auS(k);
    XA.verifyCode(a.phone, code).then(function (r) {
      if (!r || !r.ok) { a.err = T('Kode belum benar. Periksa lagi pesan dari XIONCO.'); auR(k); auFocus(k, '[data-otp-code]'); return; }
      var u = me(), ph = XA.fmtPhone(a.phone);
      if (a.mode === 'change' || (u && !XA.phoneOk(u.phone))) { XA.update({ phone: ph }); XA.remember(ph); delete AUS[k]; auDone(k, me(), 'phone'); return; }
      if (a.mode === 'save') { coSaveGuest(k, r.user, ph); return; }
      if (r.user) { XA.signIn(r.user.provider === 'google' ? 'google' : 'whatsapp', { phone: ph }).then(function (v) { delete AUS[k]; auDone(k, v, 'in'); }); return; }
      a.step = 'name'; a.err = ''; auR(k); auFocus(k, '[data-otp-name]');
    });
  }
  function auName(k) {
    var a = auS(k), i = document.querySelector('[data-au="' + k + '"] [data-otp-name]'), nm = (i ? i.value : a.name || '').trim(); a.name = nm;
    if (nm.length < 2) { a.err = T('Tulis nama Anda'); auR(k); auFocus(k, '[data-otp-name]'); return; }
    XA.signIn('whatsapp', { name: nm, phone: XA.fmtPhone(a.phone) }, true).then(function (v) { delete AUS[k]; auDone(k, v, 'new'); });
  }
  // sesudah masuk / daftar / ganti nomor, menurut tempatnya
  function auDone(k, u, how) {
    if (how === 'new') xt('CompleteRegistration', { n: 'whatsapp' });
    if (k === 'coch') { coState.chg = false; notice(T('Nomor WhatsApp diganti')); renderCo(true); return; }
    if (k === 'co') { coLogged(how); return; }
    if (k === 'ch') { pfChg = false; notice(T('Nomor WhatsApp diganti')); renderProfile(); return; }
    notice(how === 'phone' ? T('Nomor WhatsApp tersimpan') : T('Selamat datang, {name}', { name: String(u && u.name || '').split(' ')[0] }));
    if (k === 'md') { closeModal(); var f = authAfter; authAfter = null; if (f) f(u); return; }
    renderProfile();
  }
  // hitung mundur "Kirim ulang" di semua tempat yang sedang menunggu kode
  var auT = 0;
  function auTick() {
    if (auT) return;
    auT = setInterval(function () {
      var live = 0;
      $$('[data-au]').forEach(function (r) {
        var a = AUS[r.dataset.au], t = $('[data-otp-t]', r); if (!a || !t) return;
        var left = Math.ceil((a.t - Date.now()) / 1000);
        if (left > 0) { t.textContent = coClock(left); live++; } else { var w = $('[data-otp-wait]', r); if (w) w.innerHTML = auResend(); }
      });
      if (!live) { clearInterval(auT); auT = 0; }
    }, 1000);
  }
  var auKey = function (t) { var r = t && t.closest && t.closest('[data-au]'); return r ? r.dataset.au : null; };
  document.addEventListener('click', function (e) {
    var t = e.target, k = auKey(t), b; if (!k) return;
    if ((b = t.closest('[data-otp-send]'))) { auSend(k, b.dataset.otpSend); return; }
    if (t.closest('[data-otp-edit]')) { var a = auS(k); a.step = 'phone'; a.err = ''; auR(k); auFocus(k, '[data-otp-phone]'); return; }
    if (t.closest('[data-otp-name-ok]')) { auName(k); return; }
    if (t.closest('[data-au-cancel]')) { delete AUS[k]; if (k === 'coch') { coState.chg = false; renderCo(true); } else { pfChg = false; renderProfile(); } return; }
    if (t.closest('[data-auth="google"]')) {
      authCtx = k;
      if (k === 'co') authAfter = function () { coPick(me()); coNext(); };
      else if (k === 'sv') authAfter = function (u) { coGuestToAccount(u); renderCo(true); };
      else if (k === 'pf') authAfter = null;
      authForm('google'); return;
    }
    if (t.closest('[data-pk-get]')) { XA.passkey.get().then(function (u) { delete AUS[k]; auDone(k, u, 'in'); }, function () { notice(T('Passkey belum bisa dipakai. Masuk dengan nomor WhatsApp.')); }); }
  });
  document.addEventListener('input', function (e) {
    var t = e.target, k = auKey(t); if (!k) return;
    if (t.hasAttribute('data-otp-phone')) { auS(k).phone = t.value; return; }
    if (t.hasAttribute('data-otp-name')) { auS(k).name = t.value; return; }
    if (t.hasAttribute('data-otp-code')) { var v = t.value.replace(/\D/g, '').slice(0, 6); if (v !== t.value) t.value = v; if (v.length === 6) auCheck(k, v); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var t = e.target, k = auKey(t); if (!k) return;
    if (t.hasAttribute('data-otp-phone')) { e.preventDefault(); auSend(k, 'whatsapp'); }
    else if (t.hasAttribute('data-otp-name')) { e.preventDefault(); auName(k); }
  });

  // jendela Masuk (ikon akun, Customize, dll.): cara yang sama dengan checkout
  function openAuth(after, pre) { authAfter = after || null; authCtx = 'md'; delete AUS.md; if (pre === 'google') authForm('google'); else auModal(); }
  function auModal() {
    openModal('<header class="ph"><span class="ph__n"><svg><use href="#i-user"/></svg></span><div><p class="ph__e">' + T('Akun') + '</p><p class="ph__t">' + T('Masuk atau daftar') + '</p></div></header>' +
      '<p class="txt lede">' + T('Lacak pesanan, alamat tersimpan, dan rancangan Customize di satu akun.') + '</p>' + auBox('md'), 'modal--sm');
  }
  // Google (pratinjau: nama & email diisi sendiri; live: OAuth Google)
  function authForm(id) {
    var pv = XA.providers.filter(function (p) { return p.id === id; })[0], u = me() || {}, g = coState.guest || {};
    var fld = function (k) {
      return fldH({ lab: k === 'name' ? T('Nama') : T('Email'), attr: ' data-af2="' + k + '"', val: u[k] || g[k] || '', type: k === 'email' ? 'email' : '', im: k === 'email' ? 'email' : '', ac: k === 'email' ? 'email' : 'name' });
    };
    openModal('<header class="ph"><span class="ph__n">' + PROV_ICON[id] + '</span><div><p class="ph__e">' + T('Masuk dengan') + '</p><p class="ph__t">' + esc(pv.label) + '</p></div></header>' +
      '<form class="form" id="authForm" data-p="' + id + '" novalidate>' + pv.needs.map(fld).join('') +
      '<p class="note">' + T(pv.note) + (XA.mode === 'preview' ? ' ' + T('Pratinjau: isi sendiri; versi live memakai akun Google sungguhan.') : '') + '</p>' +
      '<button class="btn btn--gold btn--full" type="submit"><span>' + T('Lanjut') + '</span></button>' +
      '<button class="btn btn--ghost btn--full" type="button" data-auth-back><span>' + (authCtx === 'md' ? T('Pilih cara lain') : T('Batal')) + '</span></button></form>', 'modal--sm');
    var first = modalBody.querySelector('input'); if (first && !first.value) first.focus();
  }
  function authSubmit(form) {
    var id = form.dataset.p, data = {};
    $$('[data-af2]', form).forEach(function (i) { data[i.dataset.af2] = i.value.trim(); });
    var badN = !data.name || data.name.length < 2, badE = !/^\S+@\S+\.\S+$/.test(data.email || '');
    $$('[data-af2]', form).forEach(function (i) { var k = i.dataset.af2; fldErr(i.closest('.fld'), k === 'name' ? (badN ? T('Tulis nama Anda') : '') : (badE ? T('Email belum benar') : '')); });
    if (badN || badE) { var f0 = $('.is-err input', form); if (f0) f0.focus(); return; }
    XA.signIn(id, data).then(function (u) {
      xt('CompleteRegistration', { n: id });
      closeModal(); notice(T('Selamat datang, {name}', { name: u.name.split(' ')[0] }));
      var f = authAfter; authAfter = null; if (f) f(u);
    });
  }
  window.addEventListener('xauth:change', function () { renderMe(); renderProfile(); renderBag(); if (current === 'bayar') renderCo(true); });   // renderBag: catatan tanggal tiba & ongkir ikut alamat utama akun
  function renderMe() {
    var u = me(), b = $('#userBtn');
    b.innerHTML = u ? '<span class="av">' + esc(initial(u.name)) + '</span>' : '<svg><use href="#i-user"/></svg>';
  }

  /* ======================================================================
     CHECKOUT v10 — satu halaman bertingkat (pemilik 22 Des, no. 218–219; V10_CHECKOUT.md; Ledger Draft 12.5–12.7)
     Pemilik: "seharusnya di 1. contact itu sign up dan log in, tidak ada lagi guest. paksa log-in, atau sign up.
     untuk yang sudah punya account, jadinya langsung selected delivery addressnya." · "oke start … di kerjakan 1 per 1"
     1 Masuk atau daftar (WhatsApp + kode 6 angka, Google; tanpa tamu) · 2 Kirim ke · 3 Pengiriman · 4 Pembayaran
     CO-1  bagian yang lengkap tertutup jadi satu baris + Ubah; bagian pertama yang belum lengkap terbuka; Kembali di
           browser membuka bagian sebelumnya. Laptop dua kolom: bagian 1–4 | ringkasan + Bayar.
     CO-6  ponsel: baris pesanan di atas, bar total + Bayar di bawah (hilang saat papan ketik terbuka), tautan promo.
     CO-2 kode WhatsApp & passkey: js/auth.js · CO-3 wilayah: js/wilayah.js · CO-5/CO-7 gateway: js/pay.js
     Harga produk & rancangan sudah final; ongkir & pemasangan dari js/pay.js (angka contoh sampai pemilik mengirim tarif).
     ====================================================================== */
  var XPAY = window.XPAY || { methods: [], zones: [], production: { ready: [1, 3], custom: [14, 21] }, install: { label: '', cost: 0 }, pay: function (o) { return Promise.resolve({ status: 'pending', ref: o.id }); }, status: function () { return Promise.resolve(null); } };
  var XWL = window.XWIL || { prov: [], zoneOf: function () { return null; }, search: function () { return Promise.resolve([]); }, near: function () { return Promise.resolve([]); } };
  var STEPS = ['acc', 'addr', 'ship', 'pay'];
  var STEP_T = { acc: 'Kontak', addr: 'Kirim ke', ship: 'Pengiriman', pay: 'Pembayaran' };
  var STEP_HINT = { acc: 'Isi nomor WhatsApp dan nama', addr: 'Isi alamat pengiriman', ship: 'Pilih tanggal tiba', pay: 'Pilih metode pembayaran' };
  var coState = { items: [], from: 'tas', form: { label: 'Rumah' }, addrId: null, newAddr: false, install: false, method: null, ch: null, win: 0, done: null, busy: false,
    promo: '', promoIn: '', promoMsg: '', promoOpen: false, open: null, ok: {}, ret: false, itemsOpen: false, remind: false,
    auth: { step: 'phone', phone: '', t: 0, err: '' }, q: '', hits: null, near: false, manual: false, other: false, map: false,
    guest: {}, login: false, gKnown: false, chg: false, mem: null, editId: null, saved: false };
  function coFresh() {
    coState.form = { label: 'Rumah', acc: { type: 'Rumah', floor: '1' } }; coState.q = ''; coState.hits = null; coState.near = false;
    coState.manual = false; coState.other = false; coState.map = false; coState.editId = null;
  }
  function openPay(items, from) {
    var u = me();
    coState.items = items.map(function (e) { return JSON.parse(JSON.stringify(e)); });
    coState.from = from; coState.done = null; coState.busy = false; coState.open = null; coState.ok = {}; coState.itemsOpen = false; coState.win = 0;
    coState.promoOpen = false; coState.auth = AUS.co = { step: 'phone', phone: '', t: 0, err: '', mode: 'login' };
    // CO-17 tamu: data kontak & alamat dari belanja sebelumnya di perangkat ini terisi lagi (tidak mengetik ulang)
    coState.guest = Object.assign({}, store.get('xv5_guest', {}) || {}); coState.login = false; coState.gKnown = false; coState.chg = false; coState.mem = null; coState.saved = false; delete AUS.coch; delete AUS.sv;
    coFresh(); coPick(u);
    renderCo();
    try { var ck = coCalc(); xt('InitiateCheckout', { ids: ck.lines.map(function (l) { return l.p.id; }), value: ck.total || ck.sub || undefined, n: ck.lines.length }); } catch (e) {}
    if (current !== 'bayar') go('bayar');
    try { history.replaceState({ co: coCur() }, ''); } catch (e) {}
    $('#payScroll').scrollTop = 0;
  }
  // pemilik no. 218: yang sudah punya akun → alamat utama langsung terpilih; metode bayar terakhir ikut terpilih (CO-5)
  function coPick(u) {
    var pa = u ? XA.primary() : null, g = coState.guest || {};
    coState.addrId = pa ? pa.id : null; coState.newAddr = u ? !pa : false; coState.ret = u ? !!pa : !!(g.addr && coGuestOk(g));
    var lp = u ? u.lastPay : g.lastPay;
    coState.method = lp && lp.method || null; coState.ch = lp && lp.ch || null;
  }
  function coLines() { return coState.items.map(line).filter(Boolean); }
  function coAddr() { var u = me(); if (!u) return coState.guest && coState.guest.addr || null; if (coState.addrId) return (u.addresses || []).filter(function (a) { return a.id === coState.addrId; })[0] || null; return null; }
  function coZone() { var a = coAddr(); return a ? XPAY.zones.filter(function (x) { return x.id === a.zone; })[0] || null : null; }
  function coCalc() {
    // ongkir & rakit dari tabel HIG (no. 225): kelas barang × zona kota; rakit hanya untuk divan di Jabodetabek
    var lines = coLines(), sub = sumOf(lines), z = coZone(), ad = coAddr(), sh = ad ? shipOf(lines, ad) : { cost: null, why: 'alamat' }, ship = sh.cost;
    var rk = ad && XPAY.rakit ? XPAY.rakit(lines.map(shipLine), ad) : null, inst = coState.install && rk ? rk.cost : 0;
    // promo hanya untuk barang berharga normal (harga penawaran khusus tidak dipotong lagi)
    var base = sumOf(lines.filter(function (l) { return !l.quote; })), pm = coState.promo && XPAY.promo ? XPAY.promo(coState.promo, base) : null, disc = pm && pm.ok ? pm.disc : 0;
    return { lines: lines, sub: sub, zone: z, ship: ship, shipWhy: sh.why, capped: !!sh.capped, kargo: sh.kargo || null, rakit: rk, inst: inst, promo: pm, disc: disc, total: sub - disc + (ship || 0) + inst };
  }
  // CO-4 tanggal tiba: lama siap/produksi + lama kirim zona (js/pay.js); tiga rentang: paling cepat, +1 minggu, +2 minggu
  function coDay(n) { return new Date(Date.now() + n * 864e5); }
  function coRange(a, b) {
    var L = I18N && I18N.lang() === 'en' ? 'en-GB' : 'id-ID', A = coDay(a), B = coDay(b), mo = function (d) { return d.toLocaleDateString(L, { month: 'short' }); };
    return A.getMonth() === B.getMonth() ? A.getDate() + ' – ' + B.getDate() + ' ' + mo(B) : A.getDate() + ' ' + mo(A) + ' – ' + B.getDate() + ' ' + mo(B);
  }
  function coWins(z) {
    if (!z) return [];
    var custom = coLines().some(function (l) { return l.custom; }), pr = XPAY.production[custom ? 'custom' : 'ready'], a = pr[0] + z.days[0], b = pr[1] + z.days[1];
    return [0, 7, 14].map(function (o) { return { from: coDay(a + o).toISOString().slice(0, 10), to: coDay(b + o).toISOString().slice(0, 10), label: coRange(a + o, b + o) }; });
  }
  function eta(z) { var w = coWins(z)[coState.win] || coWins(z)[0]; return w ? w.label : ''; }
  // CO-5 metode bayar
  function coMeth() { return (XPAY.methods || []).filter(function (m) { return m.id === coState.method; })[0] || null; }
  function coChan(m) { return m && m.ch ? m.ch.filter(function (c) { return c.id === coState.ch; })[0] || null : null; }
  function coBlock(m, total) { return m && m.max && total > m.max ? T('{m} maksimal {x} per transaksi', { m: T(m.label), x: rupiah(m.max) }) : ''; }
  function coMethText() { var m = coMeth(), c = coChan(m); return m ? T(m.label) + (c ? ' · ' + c.label : '') : ''; }

  // bagian lengkap? (CO-1)
  function coPhoneOk(u) { return !!(u && XA.phoneOk && XA.phoneOk(u.phone)); }
  function coDone(s, k) {
    var u = me();
    if (s === 'acc') return u ? coPhoneOk(u) : coGuestOk(coState.guest);
    if (s === 'addr') return coDone('acc') && !!(coAddr() && !coState.newAddr);   // formulir alamat baru terbuka → Bayar menunggu alamat itu, bukan diam-diam memakai alamat lama
    if (s === 'ship') return coDone('addr') && !!(coState.ok.ship || coState.ret);
    var m = coMeth(); k = k || coCalc();
    return !!(coDone('acc') && m && !coBlock(m, k.total) && (!m.ch || coChan(m)));
  }
  function coFirst(k) { for (var i = 0; i < STEPS.length; i++) if (!coDone(STEPS[i], k)) return STEPS[i]; return null; }
  function coCur(k) {
    var f = coFirst(k), o = coState.open;
    return o && (f == null || STEPS.indexOf(o) <= STEPS.indexOf(f)) ? o : f;
  }
  function coFocusStep(s) {
    var el = $('#co-' + s), sc = $('#payScroll'); if (!el || !sc) return;
    var r = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
    if (r.top < b.top + 4 || r.top > b.top + b.height * .55) sc.scrollTo({ top: sc.scrollTop + r.top - b.top - 8, behavior: REDUCED ? 'auto' : 'smooth' });
  }
  // riwayat browser: tiap bagian yang dibuka = satu langkah riwayat, jadi Kembali membuka bagian sebelumnya (bukan menutup checkout)
  function coPush(s) { try { if (!history.state || history.state.co !== s) history.pushState({ co: s }, ''); } catch (e) {} }
  function coGoStep(s) { coState.open = s; coPush(s); renderCo(true); coFocusStep(s); }
  function coNext() {
    coState.open = null;
    var f = coFirst(); if (f) coPush(f);
    renderCo(true); if (f) coFocusStep(f);
  }
  window.addEventListener('popstate', function (e) {
    if (current !== 'bayar' || coState.done) return;
    var s = e.state && e.state.co; coState.open = s && STEPS.indexOf(s) >= 0 ? s : null;
    renderCo(true); if (coState.open) coFocusStep(coState.open);
  });

  var fv = function (k) { return esc(coState.form[k] || ''); };
  var payBox = $('#coBody'), coBarEl = $('#coBar');
  function renderCo(keep) {
    var box = payBox, sc = $('#payScroll'), top = sc.scrollTop;
    if (coState.done) { box.innerHTML = coDoneHtml(coState.done); coBar(null); coTick(); sc.scrollTop = keep ? top : 0; return; }
    var u = me(), k = coCalc();
    if (!k.lines.length) { box.innerHTML = '<div class="empty-card is-on"><p class="txt">' + T('Tas masih kosong.') + '</p><a class="btn btn--line" href="#/koleksi" data-go="koleksi"><span>' + T('Lihat koleksi') + '</span></a></div>'; coBar(null); return; }
    var cur = coCur(k), f = coFirst(k), n = k.lines.reduce(function (a, l) { return a + l.q; }, 0), items = k.lines.map(function (l) { return lineHtml(l, false); }).join('');
    var back = '<button type="button" class="mini" data-co-back>' + (coState.from === 'tas' ? T('Ubah tas') : T('Kembali')) + '</button>';
    var h = '<div class="co-grid co-grid--2"><div class="co-main">';
    // CO-6 ponsel: baris pesanan paling atas, bisa dibuka untuk melihat barang
    h += '<div class="co-top"><button type="button" class="co-top__b" data-co-items aria-expanded="' + !!coState.itemsOpen + '"><span>' + T('Isi pesanan') + ' <em>(' + n + ')</em></span><b>' + rupiah(k.total) + '</b><svg><use href="#i-chev"/></svg></button>' +
      (coState.itemsOpen ? '<div class="co-top__list"><ul class="list co-items">' + items + '</ul>' + back + '</div>' : '') + '</div>';
    STEPS.forEach(function (s, i) { h += coStepHtml(s, i, cur, f, k, u); });
    h += '</div>' + coSideHtml(k, n, items, back) + '</div>';
    box.innerHTML = h;
    cutThumbs(box);
    coBar(k);
    sc.scrollTop = keep ? top : 0;
    if (cur === 'addr' && coState.map) afMap('co');
    findGap(box);
    coTick();
  }
  function coStepHtml(s, i, cur, f, k, u) {
    var done = coDone(s, k), open = s === cur, wait = !done && !open;
    var title = T(STEP_T[s]);
    var h = '<section class="co-step' + (open ? ' is-open' : '') + (done ? ' is-done' : '') + (wait ? ' is-wait' : '') + '" id="co-' + s + '">' +
      '<div class="co-step__h"><i>' + (done && !open ? '<svg><use href="#i-check"/></svg>' : i + 1) + '</i><div class="co-step__t"><b>' + title + '</b>' +
      (done && !open ? '<span>' + esc(coSum(s, k, u)) + '</span>' : '') + '</div>' +
      (done && !open ? '<button type="button" class="mini" data-co-edit="' + s + '" aria-label="' + esc(T(s === 'addr' || s === 'pay' ? 'Ganti' : 'Ubah') + ' · ' + title) + '">' + T(s === 'addr' || s === 'pay' ? 'Ganti' : 'Ubah') + '</button>' : '') + '</div>';
    if (open) h += '<div class="co-step__b">' + (s === 'acc' ? coAccHtml(u) : s === 'addr' ? coAddrHtml(u) : s === 'ship' ? coShipHtml(k) : coPayHtml(k)) + '</div>';
    return h + '</section>';
  }
  function coSum(s, k, u) {
    if (s === 'acc') { if (u) return u.name + ' · ' + XA.fmtPhone(u.phone); var g = coState.guest || {}; return g.name + ' · ' + XA.fmtPhone(g.phone) + ' · ' + T('tanpa akun'); }
    if (s === 'addr') { var a = coAddr(); return (a.label ? T(a.label) : a.name || T('Alamat')) + ' · ' + (a.region ? a.region.kec + ', ' + a.region.kota : a.city); }
    if (s === 'ship') return T('Tiba {d}', { d: eta(k.zone) }) + ' · ' + (k.inst ? T('Kirim + rakit divan') : k.zone && k.zone.id !== 'jabodetabek' ? T('Ekspedisi kargo') : T('Kirim'));
    return coMethText();
  }

  /* ---- 1 Kontak (CO-16 / CO-17). Pemilik no. 224 (23 Des): "jalur tamu di buka." — mengganti no. 218 "tidak ada lagi guest".
     Belum masuk: isian tamu paling atas (nomor WhatsApp, nama, email opsional, pengingat opsional), "Punya akun? Masuk" jalur kedua;
     nomor yang sudah punya akun hanya diberi ajakan masuk, tamu tetap bisa lanjut; tidak ada ajakan daftar di tengah checkout.
     Member: satu baris nama · nomor + Ubah (ganti nomor lewat kode). Google tanpa nomor: satu isian + kode. ---- */
  function coClock(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  var REMIND_T = 'Ingatkan saya lewat WhatsApp bila pesanan belum selesai';
  function coRemind(on) { return '<label class="check"><input type="checkbox" data-co-remind' + (on ? ' checked' : '') + '>' + T(REMIND_T) + '</label>'; }
  function coGuestKeep() { var g = coState.guest || {}; store.set('xv5_guest', { phone: g.phone, name: g.name, email: g.email, emailOn: g.emailOn, remind: g.remind, ok: g.ok, addr: g.addr, lastPay: g.lastPay }); }
  function coGuestOk(g) { return !!(g && g.ok && XA.phoneOk(g.phone) && String(g.name || '').trim().length >= 2); }
  function coAccHtml(u) {
    var g = coState.guest || (coState.guest = {});
    if (u && !coPhoneOk(u)) return auBox('co', { extra: coRemind(coState.remind || u.waRemind) });
    if (u) {   // member membuka Ubah
      var m = coState.mem || (coState.mem = { name: u.name || '', email: u.email || '' });
      return fldH({ lab: T('Nama lengkap'), attr: ' data-cm="name"', ac: 'name', ekh: 'next', val: m.name, req: 'mname' }) +
        '<div class="fld fld--full"><span>' + T('Nomor WhatsApp') + '</span>' + (coState.chg ? auBox('coch') :
          '<div class="co-rcv"><span><b>' + esc(XA.fmtPhone(u.phone)) + '</b></span><button type="button" class="mini" data-co-chg>' + T('Ganti nomor') + '</button></div>') + '</div>' +
        (m.emailOn || m.email ? fldH({ lab: T('Email'), opt: true, attr: ' data-cm="email"', type: 'email', im: 'email', ac: 'email', ekh: 'done', val: m.email, req: 'memail', hint: T('Struk pesanan juga dikirim ke email ini.') })
          : '<button type="button" class="co-link" data-co-email><svg><use href="#i-plus"/></svg>' + T('Kirim struk ke email juga') + '</button>') +
        coRemind(u.waRemind) +
        '<div class="co-acts"><button type="button" class="btn btn--gold" data-co-step-ok><span>' + T('Lanjut') + '</span></button><button type="button" class="btn btn--ghost" data-co-signout><span>' + T('Keluar & ganti akun') + '</span></button></div>';
    }
    if (coState.login) {   // tamu memilih masuk
      var a = auS('co'); if (!a.phone && g.phone) a.phone = g.phone;
      return auBox('co', { lede: T('Masuk untuk memakai alamat tersimpan. Cukup nomor WhatsApp, tanpa kata sandi.') }) +
        '<button type="button" class="co-link" data-co-guest>' + T('Lanjut tanpa akun') + '</button>';
    }
    return '<p class="txt co-lede"><b>' + T('Lanjut tanpa akun') + '</b> · ' + T('Akun bisa dibuat sesudah bayar.') + '</p>' + fldKey() +
      fldH({ lab: T('Nomor WhatsApp'), pre: '+62', attr: ' data-ct="phone"', type: 'tel', im: 'tel', ac: 'tel-national', ekh: 'next', val: g.phone, req: 'gphone', cls: 'co-tel',
        hint: T('Untuk kabar pesanan dan jadwal kirim.') + ' ' + T('Contoh: 812 3456 7890') }) +
      '<p class="note co-known" data-co-known' + (coState.gKnown ? '' : ' hidden') + '>' + T('Nomor ini sudah punya akun.') + ' <button type="button" class="co-link" data-co-login>' + T('Masuk') + '</button> ' + T('untuk memakai alamat tersimpan, atau lanjut saja.') + '</p>' +
      fldH({ lab: T('Nama lengkap'), attr: ' data-ct="name"', ac: 'name', ekh: g.emailOn ? 'next' : 'done', val: g.name, req: 'gname' }) +
      (g.emailOn || g.email ? fldH({ lab: T('Email'), opt: true, attr: ' data-ct="email"', type: 'email', im: 'email', ac: 'email', ekh: 'done', val: g.email, req: 'gemail', hint: T('Struk pesanan juga dikirim ke email ini.') })
        : '<button type="button" class="co-link" data-co-email><svg><use href="#i-plus"/></svg>' + T('Kirim struk ke email juga') + '</button>') +
      coRemind(g.remind) +
      '<div class="co-acts"><button type="button" class="btn btn--gold" data-co-guest-ok><span>' + T('Lanjut') + '</span></button></div>' +
      '<div class="co-or"><span>' + T('Punya akun?') + '</span><button type="button" class="btn btn--line" data-co-login><span>' + T('Masuk') + '</span></button></div>';
  }
  // tamu menekan Lanjut: nomor & nama diperiksa, lalu langkah ditutup menjadi satu baris
  function coGuestNext() {
    var g = coState.guest || {}, bad = [];
    $$('#co-acc [data-req]', payBox).forEach(function (fld) { var b = coBadCt(fld.dataset.req); afMark(fld, b); if (b) bad.push(fld); });
    if (bad.length) { var i = $('input', bad[0]); if (i) i.focus(); return; }
    g.phone = XA.fmtPhone(g.phone); g.name = String(g.name || '').trim(); g.email = String(g.email || '').trim(); g.ok = true;
    coGuestKeep(); xt('CheckoutStep', { name: 'contact', n: 0 });
    coPick(null); coNext();
  }
  function coBadCt(key) {
    var g = coState.guest || {}, m = coState.mem || {};
    if (key === 'gphone') return !XA.phoneOk(g.phone);
    if (key === 'gname') return String(g.name || '').trim().length < 2;
    if (key === 'mname') return String(m.name || '').trim().length < 2;
    if (key === 'gemail' || key === 'memail') { var v = String((key === 'gemail' ? g.email : m.email) || '').trim(); return !!v && !/^\S+@\S+\.\S+$/.test(v); }
    return false;
  }
  // member menekan Lanjut sesudah Ubah: nama & email disimpan ke akun
  function coMemberSave() {
    var m = coState.mem; if (!m) return true;
    var bad = ['mname', 'memail'].filter(coBadCt);
    $$('#co-acc [data-req]', payBox).forEach(function (fld) { afMark(fld, coBadCt(fld.dataset.req)); });
    if (bad.length) { var f = $('#co-acc .is-err input', payBox); if (f) f.focus(); return false; }
    XA.update({ name: m.name.trim(), email: String(m.email || '').trim() || undefined }); coState.mem = null;
    return true;
  }
  function coLogged(how) {
    var u = me(); if (!u) return;
    if (how === 'new') XA.update({ waRemind: !!(coState.guest && coState.guest.remind) });
    delete AUS.co; coState.login = false;
    if (how !== 'phone') notice(T('Selamat datang, {name}', { name: String(u.name || '').split(' ')[0] }));
    coPick(me()); coNext();
  }

  /* ---- 2 Kirim ke (CO-3 / CO-11): alamat tersimpan (Utama di atas, Ubah per alamat) atau alamat baru.
     Formulir alamat bersama (checkout, Profil › Alamat, tamu), urutan V10_RISET_UX.md §9.3: wilayah → alamat lengkap →
     akses furnitur (lift hanya untuk lantai 2+, lebar pintu lift hanya bila ada lift, aturan gedung hanya apartemen/ruko/kantor)
     → titik peta (opsional) → penerima → label & utama (member). Pesanan menyimpan salinan alamatnya sendiri. ---- */
  var ACC_TYPE = ['Rumah', 'Apartemen', 'Ruko', 'Kantor'], ACC_FLOOR = ['1', '2', '3', '4+'], ACC_PARK = ['< 10 m', '10–30 m', '> 30 m'];
  function coAccText(x) {
    if (!x) return '';
    var up = x.floor && x.floor !== '1';
    return [x.type ? T(x.type) : '', up ? T('Lantai {n}', { n: x.floor }) : '', up ? (x.lift === 'ya' ? T('lift') + (x.liftw ? ' ' + T('pintu {n} cm', { n: x.liftw }) : '') : x.lift === 'tidak' ? T('tanpa lift (tangga)') : '') : '',
      x.park ? T('parkir truk {d}', { d: x.park }) : ''].filter(Boolean).join(' · ');
  }
  function addrHtml(a, on, pick) {
    var z = XPAY.zones.filter(function (x) { return x.id === a.zone; })[0], r = a.region;
    var place = r ? [a.detail, r.kel, r.kec, r.kota].filter(Boolean).join(', ') + (a.zip ? ' ' + a.zip : '') : a.address + ', ' + a.city + (a.zip ? ' ' + a.zip : '') + (z ? ' — ' + T(z.label) : ''), ac = coAccText(a.access);
    return '<' + (pick ? 'button type="button" data-addr="' + a.id + '" aria-pressed="' + !!on + '"' : 'div') + ' class="addr' + (on ? ' is-on' : '') + '"><i></i><span><b>' + esc(T(a.label || 'Alamat')) + (a.primary ? ' <span class="tag tag--gold">' + T('Utama') + '</span>' : '') + (a.geo ? ' <span class="tag tag--ok">GPS</span>' : '') + '</b>' +
      '<span>' + esc(a.name) + ' · ' + esc(XA.fmtPhone ? XA.fmtPhone(a.phone) || a.phone : a.phone) + '</span><span>' + esc(place) + '</span>' + (ac ? '<span>' + esc(ac) + '</span>' : '') + '</span>' + (pick ? '' : '<span></span>') + '</' + (pick ? 'button' : 'div') + '>';
  }
  function coAddrHtml(u) {
    if (!u) return addrForm('co', { guest: true, edit: !!(coState.guest && coState.guest.addr) });
    var addrs = (u.addresses || []).slice().sort(function (a, b) { return (b.primary ? 1 : 0) - (a.primary ? 1 : 0); });
    if (addrs.length && !coState.newAddr) return '<div class="co-addrs">' + addrs.map(function (a) {
        return '<div class="co-addr-w">' + addrHtml(a, a.id === coState.addrId, true) + '<button type="button" class="mini co-addr__ed" data-addr-edit="' + a.id + '" aria-label="' + esc(T('Ubah') + ' · ' + T(a.label || 'Alamat')) + '">' + T('Ubah') + '</button></div>';
      }).join('') + '</div>' +
      '<button type="button" class="co-add" data-new-addr><svg><use href="#i-pin"/></svg><span>' + T('Alamat baru') + '</span></button>';
    return addrForm('co', { saved: addrs.length > 0, edit: !!coState.editId });
  }
  function coSeg(key, vals, cur, labs, lab) {
    return '<div class="seg seg--sm co-seg" role="radiogroup"' + (lab ? ' aria-label="' + esc(lab) + '"' : '') + ' data-acc-k="' + key + '">' + vals.map(function (v) { return '<button type="button" role="radio" aria-checked="' + (cur === v) + '" data-v="' + esc(v) + '" class="' + (cur === v ? 'is-on' : '') + '">' + esc(T(labs ? labs[v] : v)) + '</button>'; }).join('') + '</div>';
  }
  // keadaan formulir alamat per tempat: co = checkout (coState), pf = Profil › Alamat (pfAf)
  function afS(k) { return k === 'pf' ? pfAf : coState; }
  function afR(k) { if (k === 'pf') renderProfile(); else renderCo(true); }
  /* no. 225: teks yang diketik di kotak cari wilayah berhenti 10 px sebelum tombol Lokasi saya / Lokasi tersimpan / My location
     (lebar tombol berbeda per bahasa & keadaan; dulu jarak tetap 118 px sehingga teks masuk ke bawah tombol) */
  function findGap(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('.co-find .fld__in'), function (w) {
      var i = w.querySelector('input'), b = w.querySelector('.fld__act');
      if (i && b && b.offsetWidth) i.style.paddingRight = (b.offsetWidth + (w.offsetWidth - b.offsetLeft - b.offsetWidth) + 10) + 'px';
    });
    Array.prototype.forEach.call((root || document).querySelectorAll('.fld textarea'), areaFit);
  }
  // no. 227 uji data ekstrem: kotak Alamat lengkap ikut memanjang sesuai isi (CSS field-sizing; cadangan untuk peramban yang belum mendukung)
  var FIT_CSS = window.CSS && CSS.supports && CSS.supports('field-sizing', 'content');
  function areaFit(t) { if (FIT_CSS || !t || !t.offsetParent) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
  function afRoot(k) { return document.querySelector('[data-af="' + k + '"]'); }
  function afFill(s, a, who) {
    s.form = { label: a.label || 'Rumah', detail: a.detail || '', region: a.region ? JSON.parse(JSON.stringify(a.region)) : null, acc: Object.assign({ type: 'Rumah', floor: '1' }, a.access || {}), geo: a.geo || null, primary: !!a.primary, was: !!a.primary };
    s.other = !!(who && a.name && XA.normPhone(a.phone) !== XA.normPhone(who.phone));
    if (s.other) { s.form.recipient = a.name; s.form.rphone = a.phone; }
    s.q = ''; s.hits = null; s.near = false; s.manual = false; s.map = false; s.editId = a.id || null;
  }
  function addrForm(k, o) {
    o = o || {};
    var s = afS(k), f = s.form || (s.form = {}), r = f.region, x = f.acc || (f.acc = { type: 'Rumah', floor: '1' }), u = me(), g = coState.guest || {};
    var who = k === 'co' && !u ? { name: g.name, phone: g.phone } : { name: u ? u.name : '', phone: u ? u.phone : '' };
    var h = '<div class="co-af" data-af="' + k + '">' + fldKey();
    // 1 wilayah: satu pencarian (kelurahan · kecamatan · kota · kode pos terisi sekaligus), lokasi saya, atau isi manual
    if (r) h += '<div class="fld fld--full"><span>' + T('Wilayah') + '</span><div class="co-reg"><span><b>' + esc(r.kel ? r.kel + ', ' + r.kec : r.kec || r.kota) + '</b><em>' + esc([r.kota, r.prov].filter(Boolean).join(', ') + (r.zip ? ' · ' + r.zip : '')) + '</em></span><button type="button" class="mini" data-reg-clear>' + T('Ubah') + '</button></div></div>';
    else if (!s.manual) {
      var fid = 'xf' + (++fldN);
      h += '<div class="fld fld--x fld--full co-find" data-req="reg"><span><label for="' + fid + '">' + T('Kelurahan, kecamatan, atau kota') + '</label><i class="fld__q" aria-hidden="true">*</i></span>' +
        '<div class="fld__in"><input id="' + fid + '" data-reg-q type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" aria-required="true" aria-describedby="' + fid + 'h" value="' + esc(s.q || '') + '" aria-controls="afHits-' + k + '" aria-autocomplete="list">' +
        '<button type="button" class="fld__act' + (f.geo ? ' is-on' : '') + '" data-geo><svg><use href="#i-pin"/></svg>' + (f.geo ? T('Lokasi tersimpan') : T('Lokasi saya')) + '</button></div>' +
        '<em class="fld__h" id="' + fid + 'h">' + T('Ketik minimal 2 huruf, lalu pilih dari daftar. Contoh: Kebayoran') + '</em>' +
        '<div class="co-hits" id="afHits-' + k + '" role="listbox" aria-label="' + esc(T('Wilayah')) + '">' + afHitsHtml(s) + '</div></div>' +
        '<button type="button" class="co-link" data-reg-manual>' + T('Isi wilayah manual') + '</button>';
    } else h += fldH({ lab: T('Provinsi'), k: 'prov', req: 'prov', ac: 'address-level1', attr: ' data-noi18n', sel: '<option value="">' + T('Pilih provinsi') + '</option>' + XWL.prov.map(function (p) { return '<option' + (f.prov === p ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') }) +
        fldH({ lab: T('Kota / kabupaten'), k: 'city', req: 'city', ac: 'address-level2', ekh: 'next', val: f.city }) +
        fldH({ lab: T('Kecamatan'), k: 'kec', req: 'kec', ac: 'address-level3', ekh: 'next', val: f.kec }) +
        fldH({ lab: T('Kelurahan / desa'), k: 'kel', opt: true, ac: 'address-level4', ekh: 'next', val: f.kel }) +
        fldH({ lab: T('Kode pos'), k: 'zip', req: 'zip', im: 'numeric', max: 5, ac: 'postal-code', ekh: 'next', val: f.zip, hint: T('5 angka') }) +
        '<button type="button" class="co-link" data-reg-find>' + T('Cari wilayah') + '</button>';
    // 2 alamat lengkap: satu kotak
    h += fldH({ lab: T('Alamat lengkap'), k: 'detail', area: true, ac: 'street-address', val: f.detail, req: 'detail', hint: T('Jalan, nomor rumah, blok, RT/RW, patokan') });
    // 3 akses untuk furnitur: ketukan, pertanyaan lanjutan hanya bila relevan
    var up = x.floor && x.floor !== '1', bld = x.type && x.type !== 'Rumah';
    h += '<div class="co-acc"><p class="fld__l">' + T('Akses untuk furnitur') + '</p>' +
      '<div class="co-acc__r"><span>' + T('Bangunan') + '</span>' + coSeg('type', ACC_TYPE, x.type, null, T('Bangunan')) + '</div>' +
      '<div class="co-acc__r"><span>' + T('Lantai tujuan') + '</span>' + coSeg('floor', ACC_FLOOR, x.floor, null, T('Lantai tujuan')) + '</div>' +
      (up ? '<div class="co-acc__r"><span>' + T('Lift barang') + '</span>' + coSeg('lift', ['ya', 'tidak'], x.lift, { ya: 'Ada', tidak: 'Tidak ada' }, T('Lift barang')) + '</div>' : '') +
      (up && x.lift === 'ya' ? fldH({ lab: T('Lebar pintu lift (cm)'), opt: true, attr: ' data-acc-in="liftw"', im: 'numeric', max: 3, val: x.liftw, cls: 'co-acc__in' }) : '') +
      '<div class="co-acc__r"><span>' + T('Parkir truk ke pintu') + '</span>' + coSeg('park', ACC_PARK, x.park, null, T('Parkir truk ke pintu')) + '</div>' +
      (bld ? fldH({ lab: T('Aturan gedung'), opt: true, attr: ' data-acc-in="rules"', val: x.rules, hint: T('Jam bongkar, izin pengelola'), cls: 'co-acc__in' }) : '') + '</div>';
    // 4 titik di peta (opsional)
    h += s.map ? '<div class="co-map"><div class="co-mapbox" id="afMap-' + k + '" role="application" aria-label="' + T('Peta: geser titik ke pintu rumah') + '"></div><p class="note">' + T('Geser titik ke pintu masuk. Kurir memakai titik ini.') + '</p></div>'
      : '<div class="co-mapl"><button type="button" class="co-link" data-map-open><svg><use href="#i-pin"/></svg>' + (f.geo ? T('Titik lokasi tersimpan · atur di peta') : T('Atur titik di peta')) + '</button><span class="note">' + T('(opsional)') + ' · ' + T('Bantu kurir menemukan rumah') + '</span></div>';
    // 5 penerima: sama dengan kontak; "Penerima lain" untuk mengganti
    h += s.other ? fldH({ lab: T('Nama penerima'), k: 'recipient', req: 'recipient', ac: 'off', ekh: 'next', val: f.recipient }) +
        fldH({ lab: T('WhatsApp penerima'), k: 'rphone', req: 'rphone', pre: '+62', type: 'tel', im: 'tel', ac: 'off', ekh: 'done', val: f.rphone, cls: 'co-tel', hint: T('Contoh: 812 3456 7890') }) +
        '<button type="button" class="co-link" data-other>' + T('Saya sendiri penerimanya') + '</button>'
      : '<div class="co-rcv"><span>' + T('Penerima') + ': <b>' + esc(who.name || '—') + '</b>' + (who.phone ? ' · ' + esc(XA.fmtPhone(who.phone)) : '') + '</span><button type="button" class="mini" data-other>' + T('Penerima lain') + '</button></div>';
    // 6 label & alamat utama (hanya akun)
    if (!o.guest) h += '<div class="co-acc__r co-save"><span>' + T('Simpan sebagai') + '</span><div class="seg seg--sm co-seg" role="radiogroup" aria-label="' + esc(T('Simpan sebagai')) + '" data-addr-label>' + ['Rumah', 'Kantor', 'Lainnya'].map(function (v) { var on = (f.label || 'Rumah') === v; return '<button type="button" role="radio" aria-checked="' + on + '" data-v="' + v + '" class="' + (on ? 'is-on' : '') + '">' + T(v) + '</button>'; }).join('') + '</div></div>' +
      (o.saved && !f.was ? '<label class="check"><input type="checkbox" data-addr-primary' + (f.primary ? ' checked' : '') + '>' + T('Jadikan alamat utama') + '</label>' : '');
    var save = k === 'pf' ? T('Simpan alamat') : o.edit && !o.guest ? T('Simpan & kirim ke sini') : T('Kirim ke alamat ini');
    h += '<div class="co-acts"><button type="button" class="btn btn--gold" data-addr-save><span>' + save + '</span></button>' +
      (k === 'pf' || o.edit ? '<button type="button" class="btn btn--ghost" data-af-cancel><span>' + T('Batal') + '</span></button>' : o.saved ? '<button type="button" class="btn btn--ghost" data-new-addr><span>' + T('Pakai alamat tersimpan') + '</span></button>' : '') + '</div>';
    return h + '</div>';
  }
  function afHitsHtml(s) {
    var hs = s.hits;
    if (!hs) return '';
    if (!hs.length) return '<p class="note">' + T(XWL.err ? 'Daftar wilayah belum termuat. Periksa koneksi, atau isi manual.' : 'Belum ketemu. Coba nama kecamatan atau kota, atau isi manual.') + '</p>';
    return (s.near ? '<p class="fld__l">' + T('Di dekat Anda') + '</p>' : '') + hs.map(function (r, i) {
      return '<button type="button" role="option" class="co-hit" data-reg="' + i + '"><b>' + esc(r.kel) + ', ' + esc(r.kec) + '</b><em>' + esc(r.kota + ', ' + r.prov + ' · ' + r.zip) + '</em></button>';
    }).join('');
  }
  var afQT = 0;
  function afFind(k, q) {
    var s = afS(k); clearTimeout(afQT);
    afQT = setTimeout(function () {
      var w0 = $('#afHits-' + k);   // data wilayah lengkap dimuat saat pertama dipakai (no. 227)
      if (w0 && XWL.ready && !XWL.ready() && q.trim().length >= 2) w0.innerHTML = '<p class="note">' + T('Memuat daftar wilayah…') + '</p>';
      XWL.search(q).then(function (hs) { if (s.q !== q) return; s.hits = q.trim().length >= 2 ? hs : null; s.near = false; var el = $('#afHits-' + k); if (el) el.innerHTML = afHitsHtml(s); }); }, 120);
  }
  function afGeo(k) {
    var s = afS(k);
    if (!navigator.geolocation) { notice(T('Lokasi tidak tersedia di perangkat ini')); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      var g = { lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) };
      s.form.geo = g;
      XWL.near(g.lat, g.lng).then(function (hs) { if (!s.form.region) { s.hits = hs; s.near = hs.length > 0; } s.map = true; afR(k); });
      notice(T('Lokasi tersimpan — kurir memakai titik ini'));
    }, function () { notice(T('Izin lokasi ditolak')); }, { timeout: 8000 });
  }
  // peta (Leaflet 1.9.4, BSD-2, dimuat hanya saat peta dibuka; ubin © OpenStreetMap)
  var leafP = null, afMapObj = {};
  function coLeaflet() {
    if (window.L && window.L.map) return Promise.resolve(window.L);
    if (leafP) return leafP;
    leafP = new Promise(function (ok, no) {
      var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(c);
      var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
      s.onload = function () { ok(window.L); }; s.onerror = function () { leafP = null; no(new Error('leaflet')); }; document.head.appendChild(s);
    });
    return leafP;
  }
  function afMap(k) {
    var s = afS(k);
    coLeaflet().then(function (L) {
      var el = $('#afMap-' + k); if (!el || el._on) return; el._on = 1;
      if (afMapObj[k]) { try { afMapObj[k].remove(); } catch (e) {} }
      var f = s.form, g = f.geo || (f.region && f.region.lat ? { lat: f.region.lat, lng: f.region.lng } : { lat: -6.2088, lng: 106.8456 });
      var m = afMapObj[k] = L.map(el, { zoomControl: true, attributionControl: true }).setView([g.lat, g.lng], f.geo ? 17 : 15);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      var pin = L.marker([g.lat, g.lng], { draggable: true, keyboard: true, title: T('Titik pengiriman'), icon: L.divIcon({ className: 'co-pin', iconSize: [22, 22], iconAnchor: [11, 20] }) }).addTo(m);
      var keep = function (ll) { s.form.geo = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) }; };
      pin.on('dragend', function () { keep(pin.getLatLng()); });
      m.on('click', function (e) { pin.setLatLng(e.latlng); keep(e.latlng); });
      if (!f.geo) keep(pin.getLatLng());
    }, function () { var el = $('#afMap-' + k); if (el) el.innerHTML = '<p class="note">' + T('Peta belum bisa dimuat. Titik lokasi bisa diatur nanti bersama kurir.') + '</p>'; });
  }
  // pemeriksaan isian saat pindah isian dan saat simpan (pesan menyebut cara memperbaiki)
  var REQ_MSG = { reg: 'Pilih wilayah dari daftar', prov: 'Pilih provinsi', city: 'Tulis kota atau kabupaten', kec: 'Tulis kecamatan', zip: 'Kode pos 5 angka', detail: 'Tulis jalan dan nomor rumah',
    recipient: 'Tulis nama penerima', rphone: 'Nomor WhatsApp diawali 8, 9–12 angka', gphone: 'Nomor WhatsApp diawali 8, 9–12 angka', gname: 'Tulis nama Anda', mname: 'Tulis nama Anda', gemail: 'Email belum benar', memail: 'Email belum benar', aname: 'Tulis nama Anda', aemail: 'Email belum benar' };
  function afBad(s, key) {
    var f = s.form || {}, v = String(f[key] || '').trim();
    if (key === 'reg') return !f.region;
    if (key === 'zip') return !/^\d{5}$/.test(v);
    if (key === 'rphone') return !XA.phoneOk(v);
    if (key === 'detail') return v.length < 5;
    return !v;
  }
  function afMark(fld, on) {
    if (!fld) return;
    var msg = T(REQ_MSG[fld.dataset.req] || 'Wajib diisi');
    if (fld.classList.contains('fld--x')) fldErr(fld, on ? msg : '');
    else { fld.dataset.err = msg; fld.classList.toggle('is-err', on); }
  }
  function afSave(k) {
    var s = afS(k), root = afRoot(k), u = me(), g = coState.guest || {}, f = s.form, bad = [];
    $$('[data-req]', root).forEach(function (el) { var b = afBad(s, el.dataset.req); afMark(el, b); if (b) bad.push(el); });
    if (bad.length) { bad[0].scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' }); var i = $('input, textarea, select', bad[0]); if (i) i.focus({ preventScroll: true }); return; }
    var who = k === 'co' && !u ? { name: g.name, phone: g.phone } : { name: u.name, phone: u.phone };
    var r = f.region || { kel: (f.kel || '').trim(), kec: (f.kec || '').trim(), kota: (f.city || '').trim(), prov: f.prov, zip: (f.zip || '').trim() };
    var x = JSON.parse(JSON.stringify(f.acc || {})), rules = String(x.rules || '').trim();
    if (!(x.floor && x.floor !== '1')) { delete x.lift; delete x.liftw; } else if (x.lift !== 'ya') delete x.liftw;
    if (!x.type || x.type === 'Rumah') delete x.rules;
    var addr = {
      label: f.label || 'Rumah', name: s.other ? String(f.recipient).trim() : who.name, phone: XA.fmtPhone(s.other ? f.rphone : who.phone),
      address: [String(f.detail).trim(), r.kel, r.kec].filter(Boolean).join(', '), city: r.kota, zip: r.zip, zone: XWL.zoneOf(r), prov: r.prov,
      region: { kel: r.kel, kec: r.kec, kota: r.kota, prov: r.prov, zip: r.zip }, detail: String(f.detail).trim(), access: x, note: x.rules ? rules : '', geo: f.geo || null, primary: !!(f.primary || f.was)
    };
    if (s.editId) addr.id = s.editId;
    if (k === 'co' && !u) {   // tamu: alamat disimpan bersama data tamu di perangkat ini, menjadi alamat akun bila tamu menyimpan data sesudah bayar
      addr.id = addr.id || 'G' + Date.now().toString(36).toUpperCase(); delete addr.label; delete addr.primary;
      g.addr = addr; coState.guest = g; coGuestKeep(); coState.newAddr = false; coFresh();
      xt('CheckoutStep', { name: 'address', n: 0 }); coNext(); return;
    }
    var sa = XA.saveAddress(addr);
    if (k === 'co') { coState.addrId = sa.id; coState.newAddr = false; coFresh(); xt('CheckoutStep', { name: 'address', n: 1 }); coNext(); }
    else { pfAfReset(); notice(T('Alamat tersimpan')); renderProfile(); }
  }
  function afCancel(k) {
    if (k === 'pf') { pfAfReset(); renderProfile(); return; }
    coState.newAddr = false; coFresh();
    if (!me()) { coState.open = null; renderCo(true); return; }
    renderCo(true);
  }
  // isian formulir alamat (checkout & Profil) — satu set penangan untuk semua tempat
  var afKey = function (t) { var r = t && t.closest && t.closest('[data-af]'); return r ? r.dataset.af : null; };
  document.addEventListener('input', function (e) {
    var t = e.target, k = afKey(t); if (!k) return; var s = afS(k);
    if (t.hasAttribute('data-reg-q')) { s.q = t.value; afFind(k, t.value); return; }
    if (t.dataset.accIn) { (s.form.acc = s.form.acc || {})[t.dataset.accIn] = t.dataset.accIn === 'liftw' ? t.value.replace(/\D/g, '') : t.value; return; }
    var key = t.dataset.cf; if (!key) return;
    s.form[key] = t.value;
    if (t.tagName === 'TEXTAREA') areaFit(t);
    var fld = t.closest('[data-req]'); if (fld && fld.classList.contains('is-err') && !afBad(s, fld.dataset.req)) afMark(fld, false);
  });
  document.addEventListener('change', function (e) {
    var t = e.target, k = afKey(t); if (!k) return; var s = afS(k);
    if (t.dataset.cf) { s.form[t.dataset.cf] = t.value; var fld = t.closest('[data-req]'); if (fld) afMark(fld, afBad(s, fld.dataset.req)); }
    if (t.hasAttribute('data-addr-primary')) s.form.primary = t.checked;
  });
  document.addEventListener('focusin', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-reg-q') && XWL.preload) XWL.preload(); });
  document.addEventListener('focusout', function (e) {
    var k = afKey(e.target); if (!k) return;
    var fld = e.target.closest('[data-req]'); if (!fld || fld.dataset.req === 'reg') return;
    if (String(e.target.value || '').trim()) afMark(fld, afBad(afS(k), fld.dataset.req));
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var k = afKey(e.target); if (!k || !e.target.hasAttribute('data-reg-q')) return;
    e.preventDefault(); var b = $('#afHits-' + k + ' [data-reg="0"]'); if (b) b.click();
  });
  document.addEventListener('click', function (e) {
    var t = e.target, k = afKey(t), b; if (!k) return; var s = afS(k);
    if ((b = t.closest('[data-reg]'))) { var r = (s.hits || [])[+b.dataset.reg]; if (r) { s.form.region = r; s.hits = null; s.q = ''; afR(k); var d = $('[data-cf="detail"]', afRoot(k)); if (d && !d.value) d.focus(); } return; }
    if (t.closest('[data-reg-clear]')) { s.form.region = null; afR(k); var q2 = $('[data-reg-q]', afRoot(k)); if (q2) q2.focus(); return; }
    if (t.closest('[data-reg-manual]')) { s.manual = true; afR(k); return; }
    if (t.closest('[data-reg-find]')) { s.manual = false; afR(k); return; }
    if (t.closest('[data-map-open]')) { s.map = true; afR(k); return; }
    if (t.closest('[data-other]')) { s.other = !s.other; afR(k); return; }
    if ((b = t.closest('[data-acc-k] [data-v]'))) { var key = b.parentNode.dataset.accK, x = s.form.acc = s.form.acc || {}; x[key] = x[key] === b.dataset.v && key !== 'type' && key !== 'floor' ? '' : b.dataset.v; afR(k); return; }
    if ((b = t.closest('[data-addr-label] [data-v]'))) { s.form.label = b.dataset.v; afR(k); return; }
    if (t.closest('[data-addr-save]')) { afSave(k); return; }
    if (t.closest('[data-af-cancel]')) { afCancel(k); return; }
    if (t.closest('[data-geo]')) afGeo(k);
  });

  /* ---- 3 Pengiriman (CO-4; data no. 225): Jabodetabek kurir toko, ongkir kelas barang × zona kota (tabel HIG), rakit
     hanya untuk divan; luar Jabodetabek ekspedisi kargo + packing kayu, dikonfirmasi admin. Rentang tanggal tiba; jam lewat WhatsApp ---- */
  // tarif kargo acuan ke tujuan (no. 227): rumus P × L × T ÷ 4.000 × tarif per kg, atau kubikasi; angka pasti tetap dari admin
  function kargoNote(kg) {
    var r = kg.rate, loc = I18N && I18N.lang() === 'en' ? 'en-GB' : 'id-ID', bl = '';
    try { bl = new Date(r.bln + '-01T00:00:00Z').toLocaleDateString(loc, { month: 'short', year: 'numeric', timeZone: 'UTC' }); } catch (e) { bl = r.bln; }
    var h = r.kg ? T('{x} per kg', { x: rupiah(r.kg) }) + (r.minKg ? T(', minimal {n} kg', { n: r.minKg }) : '') : T('{x} per m³', { x: rupiah(r.m3) }) + (r.minM3 ? T(', minimal {n} m³', { n: String(r.minM3).replace('.', I18N && I18N.lang() === 'en' ? '.' : ',') }) : '');
    if (r.minRp) h += T(', ongkir minimal {x}', { x: rupiah(r.minRp) });
    return T('Tarif ekspedisi ke {t}: {h} (tarif {b}).', { t: (r.kec ? r.kec + ', ' : '') + r.kota, h: h, b: bl }) + ' ' + T('Berat dihitung dari ukuran setelah packing kayu: P × L × T (cm) ÷ 4.000, atau berat asli bila lebih berat.') +
      (kg.cost ? ' ' + T('Perkiraan ongkir kargo ± {x}; angka pasti dari admin setelah packing.', { x: rupiah(kg.cost) }) : '');
  }
  function coShipHtml(k) {
    var kg = k.shipWhy === 'kargo' && k.kargo, z = k.zone, ws = coWins(z), jb = z && z.id === 'jabodetabek', cost = !z ? '—' : kg && kg.cost ? '± ' + rupiah(kg.cost) : shipText({ cost: k.ship, why: k.shipWhy }), custom = k.lines.some(function (l) { return l.custom; }), inst = !!k.inst, rk = k.rakit;
    var why = k.shipWhy === 'kelas' ? T('Sebagian barang dikirim lewat ekspedisi atau kelas ukurannya belum tercatat, jadi ongkirnya dikonfirmasi admin lewat WhatsApp sebelum dikirim.')
      : k.shipWhy === 'kota' ? T('Kota ini di luar wilayah kurir toko, jadi ongkirnya dikonfirmasi admin lewat WhatsApp sebelum dikirim.')
      : k.shipWhy === 'kargo' ? T('Dikirim ekspedisi kargo dengan packing kayu. Ongkir dan packing dihitung dari volume barang, dikonfirmasi admin lewat WhatsApp, lalu dibayar terpisah.')
      : k.capped ? T('Ongkir sudah memakai batas paling tinggi untuk satu pesanan di kota ini.') : '';
    return '<p class="fld__l">' + T('Layanan') + '</p><div class="opts" role="radiogroup">' +
      '<button type="button" role="radio" aria-checked="' + !inst + '" class="opt-c' + (!inst ? ' is-on' : '') + '" data-svc="0"><i></i><span><b>' + T(jb || !z ? 'Kirim' : 'Ekspedisi kargo') + '</b><em>' + (jb || !z ? T('Kurir XIONCO') + (z ? ' · ' + esc(T(z.label)) : '') : T('Packing kayu') + ' · ' + esc(T(z.label))) + (rk ? ' · ' + T('divan terurai') : '') + '</em></span><strong>' + cost + '</strong></button>' +
      (rk ? '<button type="button" role="radio" aria-checked="' + inst + '" class="opt-c' + (inst ? ' is-on' : '') + '" data-svc="1"><i></i><span><b>' + T('Kirim + rakit divan') + '</b><em>' + T('Tim kurir merakit {n} divan di lokasi', { n: rk.n }) + '</em></span><strong>+ ' + rupiah(rk.cost) + '</strong></button>' : '') + '</div>' +
      (why ? '<p class="note">' + why + '</p>' : '') + (kg && kg.rate ? '<p class="note">' + kargoNote(kg) + '</p>' : '') +
      '<p class="fld__l">' + T('Tanggal tiba') + '</p><div class="co-wins" role="radiogroup">' + ws.map(function (w, i) {
        return '<button type="button" role="radio" aria-checked="' + (i === coState.win) + '" class="co-win' + (i === coState.win ? ' is-on' : '') + '" data-win="' + i + '"><b>' + esc(w.label) + '</b><em>' + T(['Paling cepat', '1 minggu kemudian', '2 minggu kemudian'][i]) + '</em></button>';
      }).join('') + '</div>' +
      '<p class="note">' + (jb ? T('Kurir toko mengirim Senin–Sabtu sekitar pukul 10.00–17.00. Jam dikonfirmasi lewat WhatsApp dan driver menelepon dulu.') : T('Jam kirim dikonfirmasi lewat WhatsApp sebelum barang dikirim.')) + (custom ? ' ' + T('Untuk custom, tanggal sudah termasuk lama produksi.') : '') + '</p>' +
      '<div class="co-acts"><button type="button" class="btn btn--gold" data-co-step-ok><span>' + T('Lanjut ke pembayaran') + '</span></button></div>';
  }

  /* ---- 4 Pembayaran (CO-5): per jenis, pilihan bank / e-wallet, batas Bank Indonesia, metode terakhir terpilih ---- */
  function coPayHtml(k) {
    return '<div class="opts co-ms" role="radiogroup">' + (XPAY.methods || []).map(function (m) {
      var on = m.id === coState.method, why = coBlock(m, k.total), warn = !why && m.warn && k.total > m.warn ? T('Saldo e-wallet terdaftar maksimal {x}; jumlah ini mungkin perlu cara bayar lain.', { x: rupiah(m.warn) }) : '';
      var lg = (m.logos || []).map(function (x) { return xl(x, 'xl--chip'); }).join('');
      return '<div class="co-m' + (on ? ' is-on' : '') + (why ? ' is-off' : '') + '"><button type="button" role="radio" aria-checked="' + on + '" class="opt-c opt-c--pay' + (on ? ' is-on' : '') + '" data-m="' + m.id + '"' + (why ? ' disabled aria-disabled="true"' : '') + '><i></i><span><b>' + esc(T(m.label)) + '</b>' +
        '<em>' + esc(why || T(m.note || '')) + '</em>' + (lg && !(on && m.ch) ? '<span class="co-logos">' + lg + '</span>' : '') + '</span></button>' +
        (on && m.ch ? '<div class="co-ch" role="radiogroup" aria-label="' + esc(T(m.pick)) + '">' + m.ch.map(function (c) {
          return '<button type="button" role="radio" aria-checked="' + (coState.ch === c.id) + '" class="co-ch__b' + (coState.ch === c.id ? ' is-on' : '') + '" data-ch="' + c.id + '">' + xl(c.logo, 'xl--chip') + '<span>' + esc(c.label) + '</span></button>';
        }).join('') + '</div>' : '') + (on && warn ? '<p class="note co-m__w">' + esc(warn) + '</p>' : '') + '</div>';
    }).join('') + '</div>';
  }

  /* ---- ringkasan (laptop: kolom kanan tetap; ponsel: di bawah bagian 1–4) + bar Bayar ponsel ---- */
  function coPayBtn(k, cls) {
    return '<button class="btn btn--gold btn--full' + (coFirst(k) ? ' is-wait' : '') + (cls ? ' ' + cls : '') + '" type="button" data-pay' + (coState.busy ? ' disabled' : '') + '><svg><use href="#i-card"/></svg><span>' +
      // pemilik C156.4 / C216: tombol selalu Bayar / Pay; jumlahnya ikut (V10_CHECKOUT.md §5.5)
      (coState.busy ? T('Memproses…') : T('Bayar {x}', { x: rupiah(k.total) })) + '</span></button>';
  }
  function coHint(k) {
    var f = coFirst(k), m = f === 'pay' && coMeth();
    if (m && m.ch && !coChan(m)) return T(m.pick);   // metode sudah dipilih, banknya belum → sebut yang kurang
    return f ? T(STEP_HINT[f]) : coMethText();
  }
  function coSideHtml(k, n, items, back) {
    var pm = k.promo, z = k.zone, help = wa(T('Halo XIONCO, saya butuh bantuan untuk checkout.'));
    return '<aside class="co-side"><section class="co-sec co-side__items"><p class="co-h co-h--side">' + T('Ringkasan pesanan') + ' <em class="co-n">' + n + '</em>' + back + '</p>' +
      '<ul class="list co-items">' + items + '</ul></section>' +
      '<section class="co-sec co-promo">' +
        (pm && pm.ok ? '<div class="co-promo__on"><span class="tag tag--gold">' + esc(pm.code) + '</span><span>' + esc(T(pm.label)) + '</span><button type="button" class="mini" data-promo-rm>' + T('Hapus') + '</button></div>'
          : coState.promoOpen || coState.promoMsg ? '<div class="co-promo__in fld"><input data-promo value="' + esc(coState.promoIn || '') + '" placeholder="' + T('Masukkan kode') + '" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="' + T('Kode promo') + '"><button type="button" class="btn btn--line" data-promo-apply><span>' + T('Pakai') + '</span></button></div>' +
            (coState.promoMsg ? '<p class="note is-err">' + esc(coState.promoMsg) + '</p>' : '')
          : '<button type="button" class="co-link" data-promo-open>' + T('Punya kode promo?') + '</button>') + '</section>' +
      '<section class="co-sec co-sum"><dl class="kv"><dt>' + T('Subtotal') + '</dt><dd>' + rupiah(k.sub) + '</dd>' +
        (k.disc ? '<dt>' + T('Diskon') + ' · ' + esc(pm.code) + '</dt><dd class="co-disc">− ' + rupiah(k.disc) + '</dd>' : '') +
        '<dt>' + T('Ongkir') + '</dt><dd>' + (!z ? T('Dihitung dari alamat') : shipText({ cost: k.ship, why: k.shipWhy })) + '</dd>' +
        (k.inst ? '<dt>' + T('Rakit divan') + (k.rakit && k.rakit.n > 1 ? ' × ' + k.rakit.n : '') + '</dt><dd>' + rupiah(k.inst) + '</dd>' : '') + '</dl>' +
        '<div class="co-total"><span class="eyebrow">' + T('Total') + '</span><b class="price">' + rupiah(k.total) + '</b></div>' +
        '<div class="co-side__pay">' + coPayBtn(k) + '<p class="note co-hint">' + esc(coHint(k)) + '</p></div>' +
        '<p class="note" id="payNote">' + T('Pembayaran diproses aman melalui payment gateway resmi.') + '</p>' +
        '<ul class="co-trust"><li>' + coWar(k.lines) + (k.lines.some(function (l) { return l.custom; }) ? ' · ' + T('custom dibuat setelah bayar') : '') + '</li>' +
          '<li>' + T('Retur 5 hari sejak diterima, disetujui setelah barang kami periksa') + coNoRet(k.lines) + ' · <a href="#/info/pengembalian">' + T('Rincian') + '</a></li>' +
          '<li><a href="' + help + '" target="_blank" rel="noopener">' + T('Butuh bantuan? WhatsApp') + '</a></li></ul></section></aside>';
  }
  // no. 228: barang yang tidak bisa diretur di tas: custom dan warna advance (Elite Color)
  function coWar(lines) {   // no. 230: garansi per jenis barang di keranjang (ikut bot)
    var ks = {}, a = [];
    lines.forEach(function (l) { ks[warKind(l.custom ? null : l.p, l.custom ? l.e && l.e.cfg : null) || 'lain'] = 1; });
    if (ks.sofa) a.push(T('sofa: rangka 60 bulan, busa 3 bulan'));
    if (ks.lampu) a.push(T('lampu 6 bulan'));
    if (!a.length) return T('Garansi: tanyakan ke tim kami');
    if (ks.lain) a.push(T('produk lain: tanyakan ke tim kami'));
    return T('Garansi {x}', { x: a.join(' · ') });
  }
  function coNoRet(lines) {
    var cu = lines.some(function (l) { return l.custom; }), ad = lines.some(function (l) { return !l.custom && advV(l.c && l.c.v); });
    return cu && ad ? ' · ' + T('produk custom dan warna advance tidak bisa diretur') : cu ? ' · ' + T('produk custom tidak bisa diretur') : ad ? ' · ' + T('warna advance tidak bisa diretur') : '';
  }
  function coBar(k) {
    if (!coBarEl) return;
    if (!k) { coBarEl.innerHTML = ''; coBarEl.hidden = true; return; }
    coBarEl.hidden = false;
    coBarEl.innerHTML = '<p class="co-bar__t">' + esc(coHint(k)) + '</p>' + coPayBtn(k);
  }

  /* ---- isian & tombol ---- */
  function coPromo() {
    var c = (coState.promoIn || '').trim().toUpperCase(); if (!c) return;
    var k = coCalc(), base = sumOf(k.lines.filter(function (l) { return !l.quote; })), r = XPAY.promo ? XPAY.promo(c, base) : { ok: false, err: 'unknown' };
    if (r.ok) { coState.promo = r.code; coState.promoMsg = ''; notice(T('Kode promo {c} dipakai', { c: r.code })); }
    else { coState.promo = ''; coState.promoMsg = r.err === 'min' ? T('Minimal belanja {x} untuk kode ini', { x: rupiah(r.min) }) : T('Kode promo tidak dikenal'); }
    renderCo(true);
  }
  payBox.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var t = e.target, c = t.dataset.ct;
    if (t.hasAttribute('data-promo')) { e.preventDefault(); coPromo(); return; }
    if (c) {   // tamu: Enter pindah ke isian berikutnya, di isian terakhir = Lanjut
      e.preventDefault();
      var nx = c === 'phone' ? '[data-ct="name"]' : c === 'name' && $('[data-ct="email"]', payBox) ? '[data-ct="email"]' : null, el = nx && $(nx, payBox);
      if (el) el.focus(); else coGuestNext();
    }
  });
  payBox.addEventListener('input', function (e) {
    var t = e.target, g = coState.guest || (coState.guest = {}), f;
    if (t.hasAttribute('data-promo')) { coState.promoIn = t.value; return; }
    if (t.dataset.ct) { g[t.dataset.ct] = t.value; g.ok = false; f = t.closest('[data-req]'); if (f && f.classList.contains('is-err') && !coBadCt(f.dataset.req)) afMark(f, false); return; }
    if (t.dataset.cm) { (coState.mem = coState.mem || {})[t.dataset.cm] = t.value; f = t.closest('[data-req]'); if (f && f.classList.contains('is-err') && !coBadCt(f.dataset.req)) afMark(f, false); }
  });
  payBox.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute('data-co-remind')) { coState.remind = t.checked; if (me()) XA.update({ waRemind: t.checked }); else { coState.guest.remind = t.checked; coGuestKeep(); } }
  });
  payBox.addEventListener('focusout', function (e) {   // isian kontak diperiksa saat pindah isian; nomor yang sudah punya akun → ajakan masuk yang bisa diabaikan
    var t = e.target, fld = t.closest && t.closest('#co-acc [data-req]'); if (!fld) return;
    var v = String(t.value || '').trim();
    if (v) afMark(fld, coBadCt(fld.dataset.req));
    if (t.dataset.ct === 'phone' && !me() && XA.phoneOk(v)) XA.known(v).then(function (k) { coState.gKnown = k; var n = $('[data-co-known]', payBox); if (n) n.hidden = !k; });
  });
  payBox.addEventListener('click', function (e) {
    var b, t = e.target;
    if ((b = t.closest('[data-pk-new]'))) { b.disabled = true; XA.passkey.create().then(function () { notice(T('Passkey dibuat — berikutnya masuk dengan sidik jari atau wajah')); renderCo(true); }, function () { b.disabled = false; notice(T('Passkey belum dibuat')); }); return; }
    if (t.closest('[data-co-signout]')) { XA.signOut(); coState.addrId = null; coState.ret = false; coState.open = null; coState.mem = null; coState.chg = false; renderCo(true); return; }
    if (t.closest('[data-co-login]')) { coState.login = true; var a = auS('co'); if (!a.phone) a.phone = (coState.guest || {}).phone || ''; renderCo(true); auFocus('co', '[data-otp-phone]'); return; }
    if (t.closest('[data-co-guest]')) { coState.login = false; renderCo(true); var gp = $('[data-ct="phone"]', payBox); if (gp) gp.focus(); return; }
    if (t.closest('[data-co-guest-ok]')) { coGuestNext(); return; }
    if (t.closest('[data-co-email]')) { if (me()) (coState.mem = coState.mem || {}).emailOn = true; else coState.guest.emailOn = true; renderCo(true); var em = $('[data-ct="email"], [data-cm="email"]', payBox); if (em) em.focus(); return; }
    if (t.closest('[data-co-chg]')) { coState.chg = true; delete AUS.coch; renderCo(true); auFocus('coch', '[data-otp-phone]'); return; }
    if (t.closest('[data-co-items]')) { coState.itemsOpen = !coState.itemsOpen; renderCo(true); return; }
    if ((b = t.closest('[data-co-edit]'))) {
      var st = b.dataset.coEdit, u0 = me(), g0 = coState.guest || {};
      if (st === 'addr') { coState.newAddr = false; coFresh(); if (!u0 && g0.addr) { afFill(coState, g0.addr, { name: g0.name, phone: g0.phone }); coState.newAddr = true; } }
      if (st === 'acc' && u0) { coState.mem = { name: u0.name || '', email: u0.email || '' }; coState.chg = false; }
      coGoStep(st); return;
    }
    if (t.closest('[data-co-step-ok]')) {
      var cur = coCur();
      if (cur === 'acc' && me() && !coMemberSave()) return;
      if (cur === 'ship') { coState.ok.ship = true; xt('CheckoutStep', { name: 'shipping', n: me() ? 1 : 0 }); }
      coNext(); return;
    }
    if (t.closest('[data-co-back]')) { coBack(); return; }
    if (t.closest('[data-co-retry]')) { coRetry(); return; }
    if ((b = t.closest('[data-copy]'))) { coCopy(b.dataset.copy, b); return; }
    if (t.closest('[data-promo-open]')) { coState.promoOpen = true; renderCo(true); var pi = $('[data-promo]', payBox); if (pi) pi.focus(); return; }
    if (t.closest('[data-promo-apply]')) { coPromo(); return; }
    if (t.closest('[data-promo-rm]')) { coState.promo = ''; coState.promoIn = ''; coState.promoMsg = ''; renderCo(true); return; }
    if ((b = t.closest('[data-addr-edit]'))) { var u1 = me(), a1 = u1 && (u1.addresses || []).filter(function (x) { return x.id === b.dataset.addrEdit; })[0]; if (a1) { afFill(coState, a1, { name: u1.name, phone: u1.phone }); coState.newAddr = true; renderCo(true); } return; }
    if ((b = t.closest('[data-addr]'))) { coState.addrId = b.dataset.addr; coNext(); return; }
    if (t.closest('[data-new-addr]')) { coState.newAddr = !coState.newAddr; coFresh(); renderCo(true); var q = $('[data-reg-q]', payBox); if (q) q.focus(); return; }
    if ((b = t.closest('[data-svc]'))) { coState.install = b.dataset.svc === '1'; coState.open = 'ship'; renderCo(true); return; }
    if ((b = t.closest('[data-win]'))) { coState.win = +b.dataset.win; coState.open = 'ship'; renderCo(true); return; }
    if ((b = t.closest('[data-m]'))) { if (b.disabled) return; if (coState.method !== b.dataset.m) { coState.method = b.dataset.m; var lp = (me() || coState.guest || {}).lastPay; coState.ch = lp && lp.method === coState.method ? lp.ch || null : null; } coState.open = 'pay'; renderCo(true); return; }
    if ((b = t.closest('[data-ch]'))) { coState.ch = b.dataset.ch; coState.open = 'pay'; renderCo(true); return; }
    if (t.closest('[data-pay]')) { coPay(); return; }
  });
  if (coBarEl) coBarEl.addEventListener('click', function (e) { if (e.target.closest('[data-pay]')) coPay(); });
  // CO-6: bar Bayar ponsel disembunyikan selama papan ketik terbuka (isian teks aktif)
  (function () {
    var ov = $('#coOv'), txt = function (el) { return el && el.matches && el.matches('input:not([type="checkbox"]):not([type="radio"]), textarea'); };
    ov.addEventListener('focusin', function (e) { if (isMobile() && txt(e.target)) html.classList.add('co-kb'); });
    ov.addEventListener('focusout', function () { setTimeout(function () { if (!txt(document.activeElement) || !ov.contains(document.activeElement)) html.classList.remove('co-kb'); }, 80); });
  })();
  function coCopy(v, b) {
    var done = function () { var s = b.querySelector('span') || b, o = s.textContent; s.textContent = T('Tersalin'); setTimeout(function () { s.textContent = o; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(String(v)).then(done, function () { notice(String(v)); });
    else notice(String(v));
  }
  function coPay() {
    if (coState.busy) return;
    var u = me(), k = coCalc(), f = coFirst(k);
    if (f) {   // bagian yang belum lengkap dibuka dan didatangi (bukan pesan umum)
      coState.open = null; renderCo(true); coFocusStep(f);
      var st = $('#co-' + f); if (st) { st.classList.remove('is-flag'); void st.offsetWidth; st.classList.add('is-flag'); }
      notice(T(STEP_HINT[f])); return;
    }
    var g = coState.guest || {}, a = coAddr(), contact = u ? { name: u.name, phone: u.phone || '', email: u.email || '' } : { name: g.name, phone: XA.fmtPhone(g.phone), email: g.email || '' };
    var ql = k.lines.filter(function (l) { return l.quote; });
    coState.busy = true; renderCo(true);
    // penawaran: tagihan dihitung server dari kode (angka di browser tidak dipakai)
    Promise.all(ql.map(function (l) { return qFetch('pub/q/' + encodeURIComponent(l.e.code) + '/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ qty: l.q }) }); })).then(function (rs) {
      var bad = rs.filter(function (r) { return !r || !r.ok; })[0];
      if (bad) { coState.busy = false; renderCo(true); var nb = $('#payNote'); nb.textContent = (bad && bad.error) || T('Penawaran tidak valid'); nb.classList.add('is-err'); return; }
      rs.forEach(function (r, i) { var l = ql[i]; l.c = Object.assign({}, l.c, { price: r.unit }); l.q = r.qty; l.total = r.amount; l.ref = r.ref; });
      k.sub = sumOf(k.lines); k.total = k.sub - (k.disc || 0) + (k.ship || 0) + k.inst;
      coPlace(k, u, contact, a);
    });
  }
  function coPlace(k, u, contact, addr) {
    var w = coWins(k.zone)[coState.win] || null;
    var order = {
      id: 'XC-' + Date.now().toString(36).toUpperCase(), created: Date.now(), account: u ? u.id : null, guest: !u,
      items: k.lines.map(function (l) { return { id: l.p.id, name: l.p.name, variant: l.c.label, advance: !l.custom && advV(l.c.v) || undefined, qty: l.q, price: l.c.price, custom: l.custom ? l.e.cfg : undefined, img: l.custom ? undefined : (l.c.img || l.p.img || undefined), adjust: l.e.pc || undefined, quote: l.quote ? l.e.code : undefined, quoteRef: l.ref }; }),
      subtotal: k.sub, discount: k.disc || 0, promo: k.disc ? k.promo.code : undefined, shipping: k.ship, shipWhy: k.ship == null ? k.shipWhy : undefined, install: k.inst, total: k.total, customer: contact, address: addr,
      method: coState.method, channel: coState.ch || undefined, eta: w ? w.label : '', window: w ? { from: w.from, to: w.to } : undefined, service: k.inst ? 'kirim+rakit' : k.shipWhy === 'kargo' ? 'kargo' : 'kirim',
      remind: u ? !!u.waRemind : !!(coState.guest && coState.guest.remind), src: window.XT ? XT.src() : undefined,
      company: u && u.company && u.company.name ? { name: u.company.name, addr: u.company.addr || '' } : undefined,
      address: addr ? JSON.parse(JSON.stringify(addr)) : null, entries: coState.items.map(function (e) { var c = JSON.parse(JSON.stringify(e)); delete c.img; return c; }), events: []
    };
    if (order.address) delete order.address.primary;   // salinan alamat di pesanan: tanda Utama milik buku alamat, bukan pesanan
    order.events.push({ t: order.created, s: 'created' });
    Promise.resolve(XPAY.pay(order)).catch(function () { return { status: 'failed' }; }).then(function (res) {
      coState.busy = false; res = res || {};
      order.status = res.status === 'paid' ? 'paid' : res.status === 'failed' ? 'failed' : 'pending';
      order.ref = res.ref || order.id;
      order.pay = { va: res.va, bank: res.bank, qr: res.qr, deeplink: res.deeplink, wallet: res.wallet, expires: res.expires, message: res.message, sample: res.sample };
      var lp = { method: coState.method, ch: coState.ch || null };   // CO-5: metode terakhir terpilih di checkout berikutnya
      if (u) XA.update({ lastPay: lp }); else { coState.guest.lastPay = lp; coGuestKeep(); }
      if (order.status === 'paid') order.events.push({ t: Date.now(), s: 'paid' });
      xt('CheckoutStep', { name: 'pay', n: u ? 1 : 0 });
      if (order.status !== 'failed') {
        var orders = store.get('xv5_orders', []); orders.unshift(order); store.set('xv5_orders', orders.slice(0, 50));
        if (window.XT) XT.order(order);   // pesanan + sumber ke server (D1) — tim tahu walau pembeli tidak membuka WhatsApp
        if (coState.from === 'tas') { k.lines.forEach(function (l) { delete bag[l.key]; }); renderBag(); }
        coState.promo = coState.promoIn = coState.promoMsg = '';
      }
      coState.done = order; renderCo(); $('#payScroll').scrollTop = 0; renderProfile();
    });
  }
  // gagal / ganti metode: kembali ke Pembayaran tanpa mengisi ulang; percobaan baru = nomor pesanan baru
  function coRetry() {
    var o = coState.done; if (!o) return;
    if (o.status === 'pending') { var orders = store.get('xv5_orders', []); orders.forEach(function (x) { if (x.id === o.id) { x.status = 'cancelled'; oEvent(x, 'cancelled'); } }); store.set('xv5_orders', orders); renderProfile(); }
    // pesanan lama batal → barangnya kembali ke tas, supaya tidak hilang bila pembeli menutup checkout sebelum membayar lagi
    if (coState.from === 'tas') { coState.items.forEach(function (e) { var l = line(e); if (l && !bag[l.key]) bag[l.key] = JSON.parse(JSON.stringify(e)); }); renderBag(); }
    coState.done = null; coState.open = 'pay'; renderCo(); coFocusStep('pay');
  }
  function coSaveOrder(o) { var orders = store.get('xv5_orders', []); orders.forEach(function (x) { if (x.id === o.id && x.status !== o.status) { x.status = o.status; oEvent(x, o.status); } }); store.set('xv5_orders', orders); renderProfile(); }

  /* ---- sesudah bayar (CO-7): menunggu bayar · berhasil · gagal / kedaluwarsa ---- */
  var BANK = { bca: 'BCA', mandiri: 'Mandiri', bni: 'BNI', bri: 'BRI' }, WALLET = { gopay: 'GoPay', ovo: 'OVO', dana: 'DANA', shopeepay: 'ShopeePay' };
  function coWaMsg(o, mlab) {
    return T('Halo XIONCO, saya ingin menyelesaikan pembayaran pesanan {id}:', { id: o.id }) + '\n' + o.items.map(function (i) { return '• ' + i.name + (i.variant ? ' (' + i.variant + ')' : '') + ' × ' + i.qty + ' — ' + rupiah(i.price * i.qty); }).join('\n') +
      '\n\n' + T('Total') + ': ' + rupiah(o.total) + '\n' + T('Metode') + ': ' + mlab + '\n' + T('Kirim ke') + ': ' + o.address.name + ', ' + o.address.address + ', ' + o.address.city + (o.address.geo ? ' (GPS ' + o.address.geo.lat + ',' + o.address.geo.lng + ')' : '');
  }
  function coPkCard() {
    var pk = XA.passkey;
    if (!pk || !pk.ok() || pk.saved()) return '';
    return '<div class="co-pk"><p class="sh"><span>' + T('Masuk lebih cepat lain kali') + '</span></p><p class="txt">' + T('Buat passkey: berikutnya masuk dengan sidik jari atau wajah, tanpa kode.') + '</p>' +
      '<button type="button" class="btn btn--line" data-pk-new><svg><use href="#i-key"/></svg><span>' + T('Buat passkey') + '</span></button></div>';
  }
  /* ---- CO-17 sesudah bayar: tamu ditawari menyimpan data (satu kode ke nomor yang sama, atau Google) — nama, nomor, alamat
     dan pesanan tadi masuk ke akun baru. Tidak ada ajakan daftar sebelum bayar. Member: tawaran passkey. ---- */
  function coLacak(o) { return '#/lacak?o=' + encodeURIComponent(o.id); }
  function coSaveCard(o) {
    var a = auS('sv'); if (!a.phone) a.phone = (o.customer || {}).phone || '';
    return '<div class="co-save"><p class="sh"><span>' + T('Simpan data untuk belanja berikutnya') + '</span></p>' +
      '<ul class="co-perks"><li>' + T('Lacak pesanan ini dan berikutnya di satu tempat') + '</li><li>' + T('Alamat tersimpan, checkout berikutnya satu ketukan') + '</li><li>' + T('Rancangan Customize ikut tersimpan') + '</li></ul>' +
      auBox('sv') + '<p class="note">' + T('Tanpa kata sandi. Nama, nomor, alamat, dan pesanan ini masuk ke akun baru.') + '</p></div>';
  }
  function coAfterHtml(o) {
    if (!me() && o.guest) return coSaveCard(o);
    return (coState.saved ? '<p class="note co-saved">' + T('Data tersimpan di akun Anda. Pesanan ini ada di Profil › Pesanan.') + '</p>' : '') + coPkCard();
  }
  function coSaveGuest(k, existing, ph) {
    var g = coState.guest || {}, fin = function (u) { coGuestToAccount(u); delete AUS[k]; notice(T('Data tersimpan. Selamat datang, {name}', { name: String((me() || u).name || '').split(' ')[0] })); renderCo(true); };
    if (existing) XA.signIn(existing.provider === 'google' ? 'google' : 'whatsapp', { phone: ph }).then(fin);
    else XA.signIn('whatsapp', { name: g.name, phone: ph, email: g.email }, true).then(function (u) { xt('CompleteRegistration', { n: 'whatsapp' }); fin(u); });
  }
  // tamu → akun: alamat & pesanan dengan nomor yang sama ikut (pratinjau; live: server menggabungkan pesanan tamu ke akun)
  function coGuestToAccount(u) {
    u = me() || u; if (!u) return;
    var g = coState.guest || {}, patch = { waRemind: !!g.remind };
    if (g.email && !u.email) patch.email = g.email;
    if (!XA.phoneOk(u.phone) && XA.phoneOk(g.phone)) patch.phone = XA.fmtPhone(g.phone);   // jalur Google: nomor dari pesanan (live: diverifikasi kode saat checkout berikutnya)
    XA.update(patch);
    if (g.addr) { var a = JSON.parse(JSON.stringify(g.addr)); delete a.id; a.label = 'Rumah'; a.primary = !((me() || {}).addresses || []).length; XA.saveAddress(a); }
    var n = XA.normPhone(g.phone || u.phone), os = allOrders();
    os.forEach(function (x) { if (!x.account && XA.normPhone((x.customer || {}).phone) === n) { x.account = u.id; x.guest = false; } });
    store.set('xv5_orders', os);
    if (coState.done) { coState.done.account = u.id; coState.done.guest = false; }
    coState.guest = {}; store.set('xv5_guest', {}); coState.saved = true;
  }
  function coDoneHtml(o) {
    var p = o.pay || {}, m = (XPAY.methods || []).filter(function (x) { return x.id === o.method; })[0], ch = m && m.ch ? m.ch.filter(function (c) { return c.id === o.channel; })[0] : null;
    var mlab = (m ? T(m.label) : o.method) + (ch ? ' · ' + ch.label : ''), tag = p.sample ? '<span class="tag co-res__tag">' + T('Contoh tampilan') + '</span>' : '';
    var help = '<a class="lnk" href="' + wa(T('Halo XIONCO, saya butuh bantuan untuk pesanan {id}.', { id: o.id })) + '" target="_blank" rel="noopener"><span>' + T('Butuh bantuan? WhatsApp') + '</span><svg><use href="#i-arrow"/></svg></a>';
    var a = o.address || {}, where = a.region ? (a.label ? T(a.label) : a.name || T('Alamat')) + ' · ' + a.region.kec + ', ' + a.region.kota : a.city;
    if (o.status === 'failed' || o.status === 'expired') return '<div class="done co-res co-res--fail">' + tag + '<svg><use href="#i-close"/></svg><p class="ph__t">' + T(o.status === 'expired' ? 'Batas waktu bayar habis' : 'Pembayaran belum berhasil') + '</p>' +
      '<p class="txt">' + esc(o.status === 'expired' ? T('Pesanan {id} belum dibayar sampai batas waktunya. Pilihan Anda tetap tersimpan.', { id: o.id }) : (p.message && p.message !== 'not-configured' ? T(p.message) + ' ' : '') + T('Pilihan Anda tetap tersimpan, tidak perlu mengisi ulang.')) + '</p>' +
      '<button type="button" class="btn btn--gold" data-co-retry><span>' + T('Coba metode lain') + '</span></button>' + help + '</div>';
    if (o.status === 'paid') {
      return '<div class="done co-res">' + tag + '<svg><use href="#i-check"/></svg><p class="ph__t">' + T('Pembayaran berhasil') + '</p>' +
        '<p class="txt">' + T('Nomor pesanan {id}. Terima kasih — tim kami segera memproses pesanan Anda.', { id: o.id }) + '</p>' +
        '<dl class="kv"><dt>' + T('Tiba') + '</dt><dd>' + esc(o.eta || '—') + '</dd><dt>' + T('Kirim ke') + '</dt><dd>' + esc(where) + '</dd><dt>' + T('Total') + '</dt><dd>' + rupiah(o.total) + '</dd></dl>' +
        oStepsHtml(oHig(o) || { step: 0, at: [Date.now()] }) +
        coAfterHtml(o) + '<a class="btn ' + (!me() && o.guest ? 'btn--line' : 'btn--gold') + '" href="' + coLacak(o) + '"><span>' + T('Lacak pesanan') + '</span></a>' +
        (o.guest && !coState.saved ? '<p class="note">' + T('Kabar pesanan dan tautan lacak dikirim lewat WhatsApp ke {n}.', { n: esc((o.customer || {}).phone || '') }) + (XA.mode === 'preview' ? ' ' + T('Pratinjau: pesan belum terkirim sungguhan.') : '') + '</p>' : '') + help + '</div>';
    }
    // menunggu bayar: jumlah tepat, nomor VA + Salin, QRIS, buka e-wallet, batas waktu; status berubah sendiri
    var amt = '<div class="co-amt"><span>' + T('Jumlah tepat') + '</span><b class="price">' + rupiah(o.total) + '</b><button type="button" class="mini" data-copy="' + Math.round(o.total) + '"><span>' + T('Salin') + '</span></button></div>', body = '';
    if (p.va) {
      var bk = BANK[p.bank] || String(p.bank || '').toUpperCase();
      body = '<div class="co-va"><p class="fld__l">' + xl(p.bank, 'xl--chip') + ' ' + esc(bk) + ' ' + T('Virtual Account') + '</p><b class="co-va__n">' + esc(p.va) + '</b><button type="button" class="btn btn--line" data-copy="' + esc(String(p.va).replace(/\s/g, '')) + '"><span>' + T('Salin nomor') + '</span></button></div>' +
        '<details class="co-how"><summary>' + T('Cara bayar') + '</summary><ol><li>' + T('Buka m-banking, internet banking, atau ATM {b}.', { b: bk }) + '</li><li>' + T('Pilih menu Virtual Account (di sebagian bank ada di menu Transfer atau Bayar).') + '</li><li>' + T('Masukkan nomor di atas.') + '</li><li>' + T('Pastikan nama penerima XIONCO dan jumlahnya sama, lalu konfirmasi.') + '</li></ol></details>';
    } else if (p.qr) {
      body = '<div class="co-qr">' + (p.qr === 'contoh' ? '<span class="co-qr__ph">QRIS</span>' : '<img src="' + esc(p.qr) + '" alt="' + T('Kode QRIS untuk pesanan {id}', { id: o.id }) + '">') + '</div><p class="note">' + T('Pindai dengan aplikasi bank atau e-wallet apa saja.') + '</p>';
    } else if (p.deeplink) {
      var wl = WALLET[p.wallet] || 'e-wallet';
      body = '<a class="btn btn--gold" href="' + esc(p.deeplink) + '"><span>' + T('Buka {x}', { x: wl }) + '</span></a><p class="note">' + T('Selesaikan di aplikasi {x}, lalu kembali ke halaman ini.', { x: wl }) + '</p>';
    }
    var live = !!(p.va || p.qr || p.deeplink), me0 = me(), myPh = me0 ? me0.phone : (o.customer || {}).phone;
    return '<div class="done co-res">' + tag + '<svg><use href="#i-clock"/></svg><p class="ph__t">' + T('Menunggu pembayaran') + '</p>' +
      '<p class="txt">' + T('Nomor pesanan {id} · {m}', { id: o.id, m: mlab }) + '</p>' + amt + body +
      (p.expires ? '<p class="co-exp">' + T('Bayar sebelum') + ' <b>' + esc(new Date(p.expires).toLocaleString(I18N && I18N.lang() === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</b> · ' + T('sisa') + ' <b data-co-exp="' + p.expires + '">' + coLeft(p.expires) + '</b></p>' : '') +
      (live ? '<p class="note">' + T('Sudah bayar? Status berubah sendiri dalam beberapa detik, tanpa unggah bukti transfer.') + '</p>' +
          (XA.phoneOk(myPh) ? '<a class="btn btn--line" href="https://wa.me/62' + XA.normPhone(myPh) + '?text=' + encodeURIComponent(coWaMsg(o, mlab) + (p.va ? '\n' + T('Nomor virtual account') + ': ' + p.va : '')) + '" target="_blank" rel="noopener"><svg><use href="#i-wa"/></svg><span>' + T('Kirim instruksi ke WhatsApp saya') + '</span></a>' : '')
        : '<p class="txt">' + T('Selesaikan pembayaran lewat WhatsApp: kirim nomor pesanan ini, tim kami membalas dengan cara bayarnya.') + '</p>' +
          '<a class="btn btn--gold" href="' + wa(coWaMsg(o, mlab)) + '" target="_blank" rel="noopener"><svg><use href="#i-wa"/></svg><span>' + T('Selesaikan lewat WhatsApp') + '</span></a>') +
      coAfterHtml(o) +
      '<div class="co-acts"><button type="button" class="btn btn--ghost" data-co-retry><span>' + T('Ganti metode pembayaran') + '</span></button><a class="btn btn--ghost" href="' + coLacak(o) + '"><span>' + T('Lacak pesanan') + '</span></a></div>' + help + '</div>';
  }
  function coLeft(t) { var s = Math.max(0, Math.round((t - Date.now()) / 1000)), hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60; return (hh ? hh + ':' + ('0' + mm).slice(-2) : mm) + ':' + ('0' + ss).slice(-2); }
  // satu detak per detik selama checkout terbuka: hitung mundur kode & batas bayar, status gateway tiap 5 detik
  var coTickT = 0, coTickN = 0;
  function coTick() {
    if (coTickT) return;
    coTickT = setInterval(function () {
      if (current !== 'bayar') { clearInterval(coTickT); coTickT = 0; return; }
      coTickN++;
      var o = coState.done;
      if (o && o.status === 'pending') {
        var ex = $('[data-co-exp]', payBox);
        if (ex) { var e0 = +ex.dataset.coExp; ex.textContent = coLeft(e0); if (Date.now() > e0) { o.status = 'expired'; coSaveOrder(o); renderCo(true); return; } }
        if (XPAY.provider && coTickN % 5 === 0) Promise.resolve(XPAY.status(o.ref)).then(function (r) {
          if (!r || coState.done !== o || o.status !== 'pending') return;
          if (r.status === 'paid' || r.status === 'failed' || r.status === 'expired') { o.status = r.status; if (r.message) o.pay.message = r.message; coSaveOrder(o); renderCo(true); }
        });
      }
      if (!(o && o.status === 'pending')) { clearInterval(coTickT); coTickT = 0; }
    }, 1000);
  }
  enter.bayar = function () {
    if (!coLines().length && !coState.done) { if (bagLines().length) openPay(Object.keys(bag).map(function (k) { return bag[k]; }), 'tas'); else go('tas'); }
    if (current === 'bayar') coOvShow(true);
  };
  leave.bayar = function () { coOvShow(false); };
  /* overlay checkout: tutup (×, klik latar, Esc) = kembali ke asal (tas / produk / customize) */
  var coOv = $('#coOv');
  function coOvShow(on) {
    if (coOv.classList.contains('is-on') === !!on) return;
    coOv.classList.toggle('is-on', !!on); coOv.setAttribute('aria-hidden', on ? 'false' : 'true'); html.classList.toggle('co-open', !!on);
    if (on) setTimeout(function () { var x = coOv.querySelector('.co-ov__x'); if (x) x.focus({ preventScroll: true }); }, 60);
  }
  function coBack() {
    if (coState.done) { go(coState.from === 'customize' ? 'customize' : coState.from === 'pesanan' ? 'profil' : 'koleksi'); return; }
    if (coState.from === 'pesanan') go('profil'); else if (coState.from === 'tas') go('tas'); else if (coState.from === 'customize') go('customize'); else if (kList[kI]) openProduct(kList[kI]); else go('koleksi');
  }
  coOv.addEventListener('click', function (e) { if (e.target.closest('[data-co-close]')) coBack(); });

  /* ======================================================================
     CUSTOMIZE — satu halaman gulir: Jenis · Bentuk · Ukuran · Material · Detail · Kirim
     • tab atas menggulir ke bagiannya; tab aktif mengikuti posisi gulir
     • pilihan = kotak (radius), 4 per baris, tinggi seragam, label maks. 15 karakter
     • Box 1: semua pilihan di panel kanan · Box 2 (uji, Developer Settings): panel kanan hanya
       judul + pilihan terpilih; kelompok > 4 pilihan dibuka di kotak kiri
     • harga estimasi → pop-up rincian · Kirim → pop-up tengah untuk data pemesan
     Spesifikasi & estimasi: js/custom-spec.js (XC) · 3D: js/maker.js (XW.showCustom)
     ====================================================================== */
  var XC = window.XC, dimEl = $('#dim');
  var L = function (o) { return !o ? '' : I18N && I18N.lang() === 'en' ? (o.en || o.l) : o.l; };
  var cz = null, czBase = null, czView = 'design', czPick = null;
  try { cz = store.get('xv5_cz', null); if (cz) { XC.sub(cz); XC.normalize(cz); } } catch (e) { cz = null; }
  if (!cz || !cz.cat) cz = XC.defaults('kursi', 'sofa');
  var czSave = function () { store.set('xv5_cz', cz); };
  var cut15 = function (t) { t = String(t); return t.length > 15 ? t.slice(0, 14).replace(/\s+$/, '') + '…' : t; };
  // label kotak pilihan ≤ 15: s (Indonesia) / se (English) bila label lengkap terlalu panjang; warna kain: s = tanpa nama lini
  var shortL = function (x) { return I18N && I18N.lang() === 'en' ? (x.se || (x.s && x.en === x.l ? x.s : L(x))) : (x.s || x.l); };
  var short = function (n) { var en = I18N && I18N.lang() === 'en'; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '').replace('.', en ? '.' : ',') + (en ? 'M' : ' jt') : Math.round(n / 1000) + (en ? 'k' : ' rb'); };
  var czVal = function (gr, v) { return gr.unit === 'pcs' ? String(v) : v + ' ' + gr.unit; };
  /* Info layout (Pengaturan): I = semua pilihan di panel kanan · II = pilihan > 4 di kotak sebelah panel ·
     III = seperti II, kotak tepat di kanan side panel (rail) dan preview bergeser ke kanan. Mobile selalu I. */
  function czlNow() {
    return 3;   // v10 (pemilik 19 Des: "utama tetap kiri, sama seperti versi2 sebelumnya"): panel utama selalu di kiri (Info layout III)
    var v = store.get('xv5_czl', null);
    if (v == null) { var s = window.XVDB && XVDB.settings ? XVDB.settings() : {}; v = s.czLayout === 'box2' ? 2 : s.czLayout === 'box1' ? 1 : 3; }   /* bawaan: Layout III */   // dulu: Developer Settings › Tampilan Customize
    return [1, 2, 3].indexOf(+v) >= 0 ? +v : 1;
  }
  var czLayout = function () { return isMobile() ? 'box1' : 'box' + czlNow(); };

  // panggung: rancangan 3D (atau produk asli bila dipilih)
  var czT = 0;
  function czStage() {
    if (current !== 'customize' || !XW.ok) return;
    clearTimeout(czT);
    czT = setTimeout(function () {
      if (czBase && czView === 'product' && byId[czBase.id]) showProduct(byId[czBase.id]);
      else { stageKind = 'custom'; furniture = { kind: 'custom' }; XW.showCustom(cz); }
      czDetail();
    }, 30);
  }
  // skrip uji: pasang konfigurasi Customize langsung (mis. XVCustom({ cat: 'meja', sub: 'desk', ... }))
  window.XVCustom = function (cfg) { cz = XC.normalize(Object.assign(XC.defaults(cfg.cat, cfg.sub), cfg)); czSave(); if (current === 'customize') { czRender(); czStage(); } return JSON.parse(JSON.stringify(cz)); };
  // C108: buka rancangan jadi (mis. furnitur Customize di Galeri) — panel & panggung Customize memakai pilihan ini
  function czOpen(cfg) {
    czBase = null; czView = 'design'; czPick = null; cz = XC.normalize(JSON.parse(JSON.stringify(cfg))); czSave();
    if (current !== 'customize') go('customize'); else { czRender(); czStage(); }
  }
  function czTitle(lang, c) {
    c = c || cz;
    var Lx = lang === 'id' ? function (o) { return o.l; } : L, sb = XC.sub(c);
    var g = XC.groups(c, 'bentuk').filter(function (x) { return x.id === 'shape' || x.id === 'topShape' || x.id === 'form'; })[0], o = g && XC.pick(g, c);
    return Lx(sb) + (o ? ' · ' + Lx(o) : '');
  }
  function czMat(lang, c) {
    c = c || cz;
    var Lx = lang === 'id' ? function (o) { return o.l; } : L, gs = XC.groups(c, 'material');
    for (var i = 0; i < gs.length; i++) if (gs[i].type === 'swatch') { var o = XC.pick(gs[i], c); if (o) return Lx(o); }
    var f = gs[0] && XC.pick(gs[0], c); return f ? Lx(f) : '';
  }
  var czDT = 0;
  function czDetail(throttle) {
    if (stageKind !== 'custom' && current !== 'customize') return;
    if (throttle) { if (czDT) return; czDT = setTimeout(function () { czDT = 0; czDetail(); }, 260); return; }
    setDetail({
      name: czTitle(), sub: XC.dimsText(cz), cols: [[T('Material'), czMat()]],
      priceK: T('Estimasi · rincian'), price: rupiah(czUnit() * (cz.qty || 1)), priceFn: czBreakdown,
      act: current !== 'customize' ? { t: 'Customize', icon: 'i-ruler', fn: function () { go('customize'); } } : { t: T('Minta penawaran'), icon: 'i-wa', fn: function () { czQuote(); } }
    });
  }

  // harga per unit (final) & kaki panel Customize
  /* estimasi lama produksi custom per kategori (hari kerja) — angka sementara, konfirmasi ke pabrik */
  var CZ_LEAD = { kursi: [14, 21], meja: [14, 21], kabinet: [18, 28], divan: [14, 21] };
  function czUnit() { var q = cz.qty; cz.qty = 1; var v = XC.estimate(cz); cz.qty = q; return v; }
  function czFoot() {
    var el = $('#czFoot'); if (!el) return;
    var q = Math.max(1, +cz.qty || 1);
    el.innerHTML = '<button type="button" class="cz__price" data-breakdown><em>' + (q > 1 ? T('Estimasi {n} unit', { n: q }) : T('Estimasi · rincian')) + '</em><b>' + rupiah(czUnit() * q) + '</b></button>' +
      '<button class="btn btn--line btn--ic xcz-pdf" type="button" data-cz-pdf title="' + T('Ekspor PDF') + '" aria-label="' + T('Ekspor PDF') + '"><svg><use href="#i-export"/></svg><span class="btn__l">PDF</span></button>' +   // no. 202: "export itu di samping love aja.." (ponsel, Summary)
      '<button class="btn btn--line btn--ic" type="button" data-cz-save title="' + T('Simpan rancangan') + '"><svg><use href="#i-heart"/></svg><span class="btn__l">' + T('Simpan') + '</span></button>' +   // ikon + label kecil
      '<button class="btn btn--line btn--ic" type="button" data-cz-room title="' + T('Tambah ke ruang') + '"><svg><use href="#i-room"/></svg><span class="btn__l">' + T('Ruang') + '</span></button>' +
      '<button class="btn btn--gold" type="button" data-cz-quote title="' + T('Minta penawaran') + ' — ' + T('Kirim rancangan ke admin XIONCO lewat WhatsApp') + '"><svg><use href="#i-wa"/></svg><span>' + T('Penawaran') + '</span></button>';   // label pendek: harga di kaki panel tidak terpotong (397 px)
  }
  function czEntry() {
    return { id: 'cz-' + Date.now().toString(36), type: 'custom', title: czTitle(), sub: XC.dimsText(cz), mat: czMat(), cfg: JSON.parse(JSON.stringify(cz)), price: czUnit(), img: XW.snapshot ? XW.snapshot(220) : '', q: Math.max(1, +cz.qty || 1), base: czBase };
  }
  function czSaveDesign() {
    var e = czEntry(), list = designs();
    list.unshift({ id: 'D' + Date.now().toString(36).toUpperCase(), created: Date.now(), title: e.title, sub: e.sub, mat: e.mat, cfg: e.cfg, price: e.price, img: e.img, base: czBase });
    store.set('xv5_designs', list.slice(0, 30));
    renderProfile();
    notice(me() ? T('Rancangan tersimpan di akun Anda') : T('Rancangan tersimpan · Profil › Rancangan'));
  }
  function openDesign(d) {
    czBase = d.base || null; czView = 'design'; czPick = null;
    cz = XC.normalize(JSON.parse(JSON.stringify(d.cfg))); czSave();
    if (current !== 'customize') go('customize'); else { czRender(); czStage(); }
  }
  $('#czFoot').addEventListener('click', function (e) {
    if (e.target.closest('[data-breakdown]')) czBreakdown();
    else if (e.target.closest('[data-cz-save]')) czSaveDesign();
    else if (e.target.closest('[data-cz-quote]')) czQuote();
    else if (e.target.closest('[data-cz-pdf]')) czPdf();
    else if (e.target.closest('[data-cz-room]')) { var en = czEntry(); roomAdd({ kind: 'custom', title: en.title, sub: en.sub, mat: en.mat, cfg: en.cfg, price: en.price, img: en.img }); }
  });
  $('#pdRoom').addEventListener('click', function () { advOpen(false); var p = kList[kI]; if (!p) return; var s = selOf(p), c = cur(p, s), pc = pcFor(p), e = { kind: 'product', pid: p.id, v: p.variants && p.variants.length ? s.v : -1, s: p.variants && p.variants.length ? s.s : -1, title: p.name, sub: c.label || p.type, img: src(c.img || p.img, 400) }; if (pcChanged(pc)) e.pc = { w: pc.w, d: pc.d, w0: pc.w0, d0: pc.d0, metal: pc.metal, metal0: pc.metal0 }; roomAdd(e); });

  /* ---------- kartu pilihan 3:4 — atas 1:1 gambar garis (atau contoh warna/bahan), bawah label
     Gambar garis: assets/cz-icons (dibuat oleh tools/icons/build.js), tampil lewat CSS mask sehingga
     warnanya mengikuti tema (emas saat dipilih). Dimuat saat kartu mendekati layar. */
  // alamat absolut: url() di dalam variabel CSS dibaca relatif terhadap file CSS, bukan halaman
  var CZI = { base: (function () { try { return new URL('../assets/cz-icons/', location.href).href; } catch (e) { return '../assets/cz-icons/'; } })(), man: null, seen: {}, io: null, ink: {}, inkQ: {} };
  // no. 207: batas tinta gambar garis (x0 y0 x1 y1, pecahan 0–1). Gambar PNG punya ruang kosong berbeda-beda di atas/bawah (TV 27 %, lemari 5 %),
  // jadi di ponsel ikon diletakkan berdiri di garis dasar kotaknya (x10.css bagian 8) — bukan melayang di tengah. Gagal diukur → null (tampil seperti dulu).
  function czInk(url, cb) {
    if (url in CZI.ink) return cb(CZI.ink[url]);
    if (CZI.inkQ[url]) return CZI.inkQ[url].push(cb);
    CZI.inkQ[url] = [cb];
    var done = function (k) { CZI.ink[url] = k; var q = CZI.inkQ[url]; delete CZI.inkQ[url]; q.forEach(function (f) { f(k); }); };
    var im = new Image();
    im.onload = function () {
      try {
        var N = 96, cv = document.createElement('canvas'); cv.width = cv.height = N;
        var cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0, N, N);
        var d = cx.getImageData(0, 0, N, N).data, x0 = N, y0 = N, x1 = -1, y1 = -1;
        for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        done(x1 < 0 ? null : [x0 / N, y0 / N, (x1 + 1) / N, (y1 + 1) / N].map(function (v) { return Math.round(v * 1000) / 1000; }));
      } catch (e) { done(null); }
    };
    im.onerror = function () { done(null); };
    im.src = url;
  }
  // gambar berlapis (dasar + aksen): batas tinta gabungan kedua lapisan, supaya keduanya tetap menempel dan tidak terpotong
  function czInkU(urls, cb) {
    var n = urls.length, ks = [];
    urls.forEach(function (u, i) { czInk(u, function (k) { ks[i] = k; if (--n) return; var a = ks.filter(Boolean); cb(a.length ? [Math.min.apply(0, a.map(function (k) { return k[0]; })), Math.min.apply(0, a.map(function (k) { return k[1]; })), Math.max.apply(0, a.map(function (k) { return k[2]; })), Math.max.apply(0, a.map(function (k) { return k[3]; }))] : null); }); });
  }
  function czInkC(urls) { var k = null; czInkU(urls.filter(function (u) { return u in CZI.ink; }).length === urls.length ? urls : [], function (x) { k = x; }); return k; }   // dari simpanan saja (sinkron)
  function czInkCss(k) { return k ? '--x0:' + k[0] + ';--y0:' + k[1] + ';--x1:' + k[2] + ';--y1:' + k[3] + ';' : ''; }
  /* no. 209 (pemilik 22 Des): "duh untuk garis icon pada gambar  malah ketebelan. ukuran2nya ga proporsional secara mata."
     Ponsel: setiap ikon PNG digambar ulang di kanvas seukuran kotaknya, per piksel layar (devicePixelRatio).
     1. Diperkecil dengan rata-rata luas: setiap piksel layar = rata-rata semua piksel gambar yang ditutupinya, jadi garis 3 px di
        gambar 240 px tidak putus walau di kotak 38 px tinggal ±0,5 px (masker CSS mengambil sampel → garis putus-putus).
     2. Garis dipertegas sampai jumlah tinta per garis sama untuk semua ikon (T piksel layar), tanpa dilebarkan; bidang penuh tetap.
        Dulu (no. 208) garis dilebarkan ±0,35 px ke empat arah → ±1,2 px dan menggumpal ("ketebelan").
     3. Ikon jenis (kategori & sub-kategori, furnitur yang berbeda-beda) diskalakan menurut luas batas gambarnya (akar lebar × tinggi
        sama), dibatasi lebar & tinggi kotak: lemari tinggi tidak lagi tampak dua kali lebih besar dari daybed yang pipih.
        Ikon pilihan detail (kaki, dudukan, gagang …) tetap pada skala bersama supaya perbandingannya benar.
     Letak tetap aturan no. 207: dasar gambar di garis dasar kotak; ikon jenis di tengah mendatar. */
  var CZR = { src: {}, srcQ: {}, out: {}, last: {}, A: { c: 46, s: 32 } };
  function czSrc(url, cb) {   // alfa gambar sumber (Float32, 0–1) + batas tinta dalam piksel sumber
    if (url in CZR.src) return cb(CZR.src[url]);
    if (CZR.srcQ[url]) return CZR.srcQ[url].push(cb);
    CZR.srcQ[url] = [cb];
    var done = function (o) { CZR.src[url] = o; var q = CZR.srcQ[url]; delete CZR.srcQ[url]; q.forEach(function (f) { f(o); }); };
    var im = new Image();
    im.onload = function () {
      try {
        var n = im.naturalWidth, m = im.naturalHeight, cv = document.createElement('canvas'); cv.width = n; cv.height = m;
        var cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
        var d = cx.getImageData(0, 0, n, m).data, a = new Float32Array(n * m), x0 = n, y0 = m, x1 = 0, y1 = 0;
        for (var y = 0, i = 0; y < m; y++) for (var x = 0; x < n; x++, i++) { var v = d[i * 4 + 3] / 255; a[i] = v; if (v > .1) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; } }
        done(x1 > x0 ? { w: n, h: m, a: a, b: [x0, y0, x1, y1] } : null);
      } catch (e) { done(null); }
    };
    im.onerror = function () { done(null); };
    im.src = url;
  }
  function czWts(n0, n1, k, o) {   // piksel tujuan t ← piksel sumber s dengan bobot luas tumpang × k (rata-rata luas)
    var W = [];
    for (var t = 0; t < n1; t++) {
      var a = (t - o) / k, b = (t + 1 - o) / k, l = [];
      for (var q = Math.max(0, Math.floor(a)), e = Math.min(n0, Math.ceil(b)); q < e; q++) { var ov = Math.min(b, q + 1) - Math.max(a, q); if (ov > 0) l.push(q, ov * k); }
      W.push(l);
    }
    return W;
  }
  function czDraw(src, k, ox, oy, Wd, Hd, g) {
    var wx = czWts(src.w, Wd, k, ox), wy = czWts(src.h, Hd, k, oy), n = src.w, a = src.a, H = new Float32Array(src.h * Wd);
    var r0 = Math.max(0, Math.floor(-oy / k)), r1 = Math.min(src.h, Math.ceil((Hd - oy) / k));
    for (var y = r0; y < r1; y++) for (var t = 0, r = y * n, q = y * Wd; t < Wd; t++) { var l = wx[t], v = 0; for (var i = 0; i < l.length; i += 2) v += a[r + l[i]] * l[i + 1]; H[q + t] = v; }
    var cv = document.createElement('canvas'); cv.width = Wd; cv.height = Hd;
    var cx = cv.getContext('2d'), im = cx.createImageData(Wd, Hd), d = im.data;
    for (var ty = 0; ty < Hd; ty++) { var lw = wy[ty]; for (var tx = 0; tx < Wd; tx++) { var u = 0; for (var j = 0; j < lw.length; j += 2) u += H[lw[j] * Wd + tx] * lw[j + 1]; d[(ty * Wd + tx) * 4 + 3] = Math.min(255, Math.round(u * g * 255)); } }
    cx.putImageData(im, 0, 0);
    return cv.toDataURL('image/png');
  }
  var czRMode = function (el) { var g = el.closest('.cz-g'), id = g && g.getAttribute('data-g'); return id === '_cat' ? 'c' : id === '_sub' ? 's' : 'n'; };
  var czRKey = function (el, md) { var r = el.getBoundingClientRect(), d = window.devicePixelRatio || 1; return r.width < 4 || r.height < 4 ? '' : el.getAttribute('data-m') + '|' + Math.round(r.width * d) + 'x' + Math.round(r.height * d) + '|' + d + '|' + md; };
  var czRSet = function (el, url, key) {
    el.style.setProperty('--m', 'url("' + url + '")'); el.setAttribute('data-rk', key); el.classList.add('is-r', 'is-m');
    CZR.last[key.split('|').slice(0, 1).concat(key.split('|').slice(2)).join('|')] = { url: url, key: key };   // url|dpr|mode → dipakai cell() saat kartu digambar ulang
    CZI.seen[el.getAttribute('data-m')] = 1;
  };
  function czRend(el, cb) {   // gambar ulang satu lapis ikon; cb(true) bila berhasil
    var md = czRMode(el), key = czRKey(el, md); if (!key) return cb && cb(false);
    if (CZR.out[key]) { czRSet(el, CZR.out[key], key); return cb && cb(true); }
    var u = el.getAttribute('data-m'), us = (el.getAttribute('data-mk') || u).split(' '), n = us.length, ss = [];
    us.forEach(function (url, i) { czSrc(url, function (o) {
      ss[i] = o; if (--n) return;
      var me = ss[us.indexOf(u)]; if (!me) return cb && cb(false);
      var ok = ss.filter(Boolean), B = [Math.min.apply(0, ok.map(function (o) { return o.b[0]; })), Math.min.apply(0, ok.map(function (o) { return o.b[1]; })), Math.max.apply(0, ok.map(function (o) { return o.b[2]; })), Math.max.apply(0, ok.map(function (o) { return o.b[3]; }))];
      var r = el.getBoundingClientRect(), w = r.width, h = r.height, d = window.devicePixelRatio || 1; if (w < 4 || h < 4) return cb && cb(false);
      var iw = B[2] - B[0], ih = B[3] - B[1], sc, ox;
      if (md === 'n') { sc = w / me.w; ox = 0; }   // pilihan detail: skala bersama (kotak 240 px = lebar kotak), tengah mendatar seperti dulu
      else { sc = Math.min(CZR.A[md] / Math.sqrt(iw * ih), w / iw, h / ih); ox = (w - iw * sc) / 2 - B[0] * sc; }
      var oy = h - B[3] * sc, k = sc * d, T = Math.max(0.95, 0.62 * d), g = Math.min(3, Math.max(1, T / (3.2 * k)));
      var k2 = czRKey(el, md); if (!k2) return cb && cb(false);
      var url = CZR.out[k2] || (CZR.out[k2] = czDraw(me, k, ox * d, oy * d, Math.round(w * d), Math.round(h * d), g));
      czRSet(el, url, k2); if (cb) cb(true);
    }); });
  }
  function czRAll(root) {   // ponsel: gambar ulang ikon yang ukurannya berubah (putar layar, zoom, halaman langkah baru tampil)
    if (!html.classList.contains('x-czm')) return;
    $$('.cz-grid > .cz-card .cz-card__m.is-m', root || document).forEach(function (el) { var k = czRKey(el, czRMode(el)); if (k && (!el.classList.contains('is-r') || k !== el.getAttribute('data-rk'))) czRend(el); });
  }
  function czRBack(root) {   // laptop: kembali ke masker PNG asli (aturan v5)
    $$('.cz-card__m.is-r', root || document).forEach(function (el) { el.classList.remove('is-r'); el.removeAttribute('data-rk'); el.style.setProperty('--m', 'url(\'' + el.getAttribute('data-m') + '\')'); });
  }
  try {
    fetch(CZI.base + 'manifest.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      if (!m || !m.subs) return; CZI.man = m;
      if (current === 'customize') czRender(true);
    }).catch(function () {});
  } catch (e) {}
  function czIcon(gr, x) {
    var m = CZI.man, rel = null; if (!m) return null;
    if (gr.id === '_cat') rel = m.jenis[x.id] ? '_jenis/' + x.id : null;
    else if (gr.id === '_sub') rel = m.jenis[cz.cat + '/' + x.id] ? '_jenis/' + cz.cat + '__' + x.id : null;
    else {
      var s = m.subs[cz.cat + '/' + cz.sub], xid = gr.id === 'uph' && x.tex ? 'vienna' : x.id, e = s && s[gr.id + '__' + xid], ss = cz.sub, as = XC.sub(cz).iconAs;   // kain koleksi: pinjam gambar kain tenun
      x = xid !== x.id ? { id: xid } : x;
      if (e == null && as && m.subs[cz.cat + '/' + as]) { e = m.subs[cz.cat + '/' + as][gr.id + '__' + x.id]; ss = as; }   // sub baru: pinjam gambar sub serupa (spec: iconAs)
      if (e != null) rel = e || cz.cat + '/' + ss + '/' + gr.id + '__' + x.id;
    }
    return rel ? CZI.base + rel + '.png?v=' + m.v : null;
  }
  // lapis aksen (bagian yang dijelaskan, emas) untuk gambar garis yang memilikinya
  function czIconA(u) { var m = CZI.man; if (!u || !m || !m.acc) return null; var rel = u.slice(CZI.base.length).replace(/\.png\?.*$/, ''); return m.acc[rel] ? CZI.base + rel + '.a.png?v=' + m.v : null; }
  // contoh bahan untuk kelompok warna: kain (kulit / bouclé / beludru), kayu, logam, batu, warna HPL
  function czSwatch(gr, x) {
    var k = '', u = gr.id === 'color' || gr.id === 'color2' ? XC.find(XC.UPH, cz.uph) : null;
    if (u) k = u.leather ? 'is-leather' : u.nap ? 'is-' + u.nap : 'is-weave';
    else if (gr.id === 'wood' || x.grain) k = 'is-wood';
    else if (gr.id === 'metal') k = 'is-metal';
    else if (x.speck) k = 'is-speck';
    else if (x.vein) k = 'is-stone';
    if (x.tex && window.XTEX) return '<span class="cz-card__f"><i class="cz-sw is-tex" style="--c:' + x.hex + ';background-image:url(\'' + XTEX.thumb(x.tex) + '\')"></i></span>';   // tekstur koleksi: gambar asli
    return '<span class="cz-card__f"><i class="cz-sw ' + k + '" style="--c:' + x.hex + (x.vein ? ';--v:' + x.vein : '') + '"></i></span>';
  }
  /* selisih harga bila pilihan ini dipilih (dihitung dari rancangan sekarang, per unit) */
  var czUnit0 = null; czBD = null;
  function czDelta(gr, x, on, multi) {
    if (on || gr.id === '_cat' || gr.id === '_sub' || !window.XC) return 0;
    try {
      if (czUnit0 == null) { var c0 = JSON.parse(JSON.stringify(cz)); c0.qty = 1; czUnit0 = XC.estimate(c0) || 0; }
      var c = JSON.parse(JSON.stringify(cz)); c.qty = 1; XC.apply(c, gr.id, multi ? (c[gr.id] || []).concat([x.id]) : x.id);
      return Math.round(((XC.estimate(c) || 0) - czUnit0) / 5000) * 5000;
    } catch (e) { return 0; }
  }
  /* harga pilihan terpilih = baris yang sama di Rincian harga (C99: satu cara hitung; dulu dibanding pilihan termurah
     sehingga biaya kaki walnut muncul di tiga kartu) */
  var czBD = null;
  function czSelDelta(gr, x) {
    if (gr.id === '_cat' || gr.id === '_sub' || !window.XC) return 0;
    try {
      if (czUnit0 == null || !czBD) { var c0 = JSON.parse(JSON.stringify(cz)); c0.qty = 1; czBD = XC.breakdown(c0); czUnit0 = czBD.total; }
      var v = czBD.rows.reduce(function (n, r) { return r.g === gr.id && r.o === x.id ? n + r.v : n; }, 0);
      return Math.round(v / 1000) * 1000;   // sama dengan pembulatan baris Rincian harga
    } catch (e) { return 0; }
  }
  function cell(gr, x, on, multi) {
    var full = L(x) + (x.add ? ' (+' + short(x.add) + ')' : ''), fig = '', kind = 'is-tx', dd = on ? czSelDelta(gr, x, multi) : 0;   // harga hanya di kartu yang dipilih
    if (x.hex) { fig = czSwatch(gr, x); kind = 'is-sw'; }
    else {
      var u = czIcon(gr, x);
      if (u) {
        var ua = czIconA(u), ph = html.classList.contains('x-czm'), md = gr.id === '_cat' ? 'c' : gr.id === '_sub' ? 's' : 'n';
        var mk = function (url, c) {
          var rr = ph && CZR.last[url + '|' + (window.devicePixelRatio || 1) + '|' + md];   // no. 209: gambar ulang ponsel dari simpanan
          return '<i class="cz-card__m' + c + (rr ? ' is-m is-r" data-rk="' + esc(rr.key) + '" style="--m:url(&quot;' + rr.url + '&quot;)' : !ph && CZI.seen[url] ? ' is-m" style="' + czInkCss(czInkC(ua ? [u, ua] : [u])) + '--m:url(\'' + url + '\')' : '') + '" data-m="' + esc(url) + '"' + (ua ? ' data-mk="' + esc(u + ' ' + ua) + '"' : '') + '></i>';
        };
        kind = 'is-ic'; fig = '<span class="cz-card__f' + (ua ? ' has-a' : '') + '">' + mk(u, '') + (ua ? mk(ua, ' cz-card__a') : '') + '</span>';
      }
      else if (x.svg) { kind = 'is-ic'; fig = '<span class="cz-card__f">' + x.svg + '</span>'; }   // gambar garis SVG dari spesifikasi (pilihan tanpa render)
    }
    return '<button type="button" class="cz-o cz-card ' + kind + (on ? ' is-on' : '') + '" data-v="' + x.id + '" title="' + esc(full) + '">' + fig +
      (multi ? '<i class="cz-o__k"></i>' : '') + '<span class="cz-card__l"><span>' + esc(cut15(shortL(x))) + '</span>' + (dd ? '<em class="cz-card__d' + (dd < 0 ? ' is-neg' : '') + '">' + (dd > 0 ? '+' : '−') + 'Rp ' + short(Math.abs(dd)) + '</em>' : '') + '</span></button>';
  }
  // gambar garis dimuat saat kartu mendekati area gulir (panel atau kotak pilihan Box 2)
  // no. 207: gambar garis (SVG) di kotak ponsel: viewBox dipersempit ke batas garisnya → tinggi garis maksimum = ikon gambar (91,6 % kotak 38 px),
  // dasar garis di dasar kotak ikon, tengah mendatar tetap. Garis tidak menebal (non-scaling-stroke). Laptop: viewBox asli dikembalikan.
  // Halaman langkah yang tersembunyi tidak bisa diukur → diukur saat halamannya dibuka (x10:czpage).
  var czSvgPh = null;
  function czSvgFit(root) {
    var ph = html.classList.contains('x-czm'); czSvgPh = ph;
    $$('.cz-grid > .cz-card .cz-card__f > svg.kx', root || document).forEach(function (sv) {
      var v0 = sv.getAttribute('data-vb0');
      if (!ph) { if (v0 != null) { sv.setAttribute('viewBox', v0); sv.removeAttribute('data-vb0'); } return; }
      if (v0 != null) return;
      var rc = sv.getBoundingClientRect(), B = Math.min(rc.width, rc.height); if (B < 8) return;
      var b; try { b = sv.getBBox(); } catch (e) { return; }
      if (!b || !(b.width > 0 || b.height > 0)) return;
      var st = 1.2, s2 = (B * .916 - st) / Math.max(b.width, b.height), V = B / s2;
      sv.setAttribute('data-vb0', sv.getAttribute('viewBox') || '');
      sv.setAttribute('viewBox', [b.x + b.width / 2 - V / 2, b.y + b.height + st / 2 / s2 - V, V, V].map(function (n) { return +n.toFixed(2); }).join(' '));
    });
  }
  function czLazy(root) {
    czSvgFit(root);
    var list = $$('.cz-card__m:not(.is-m)', root); if (!list.length) return;
    var show = function (el) {
      var u = el.getAttribute('data-m');
      if (html.classList.contains('x-czm') && el.closest('.cz-grid > .cz-card')) { czRend(el, function (ok) { if (!ok) show0(el, u); }); return; }
      show0(el, u);
    };
    var show0 = function (el, u) {
      czInkU((el.getAttribute('data-mk') || u).split(' '), function (k) {
        if (k) { el.style.setProperty('--x0', k[0]); el.style.setProperty('--y0', k[1]); el.style.setProperty('--x1', k[2]); el.style.setProperty('--y1', k[3]); }
        el.style.setProperty('--m', 'url(\'' + u + '\')'); el.classList.add('is-m'); CZI.seen[u] = 1;
      });
    };
    if (!('IntersectionObserver' in window)) { list.forEach(show); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }); }, { root: root.closest('#czScroll, #czPicker') || null, rootMargin: '240px 0px' });
    list.forEach(function (el) { io.observe(el); });
    if (root === $('#czBody')) { if (CZI.io) CZI.io.disconnect(); CZI.io = io; }
  }
  function selText(gr) {
    var v = cz[gr.id];
    if (gr.type === 'range') return czVal(gr, v);
    if (gr.type === 'multi') { var n = (v || []).length; return n ? XC.opts(gr, cz).filter(function (o) { return v.indexOf(o.id) >= 0; }).map(L).join(', ') : T('Tidak ada'); }
    var o = XC.pick(gr, cz); return o ? L(o) : '—';
  }
  var czPrev = [];   // grup yang sudah dirender di langkah ini (untuk deteksi turunan)
  function czDepOn(gr) {
    if (!gr.when || gr.id === '_sub' || gr.preset) return false;
    var p = czPrev.slice(-2);
    for (var i = 0; i < p.length; i++) {
      var P = p[i]; if (P.type === 'range' || P.type === 'layout' || /^_/.test(P.id)) continue;
      var os = XC.opts(P, cz), c2 = Object.assign({}, cz);
      for (var k = 0; k < os.length; k++) { c2[P.id] = P.type === 'multi' ? [os[k].id] : os[k].id; try { if (!gr.when(c2)) return true; } catch (e) {} }
      if (P.type === 'multi') { c2[P.id] = []; try { if (!gr.when(c2)) return true; } catch (e) {} }
    }
    return false;
  }
  // baris ringkas di panel yang membuka kotak samping (Detail box): Jenis, ukuran L × D × T, isi kolom kabinet
  function czRow(key, label, val) {
    return '<button type="button" class="cz-row' + (czlNow() === 3 ? ' is-r' : '') + (czPick === key && picker.classList.contains('is-on') ? ' is-on' : '') + '" data-pick="' + key + '"><span>' + esc(label) + '</span><b>' + esc(val) + '</b><svg><use href="#i-arrow"/></svg></button>';
  }
  function czDimsGroups() { return XC.groups(cz).filter(function (g) { return g.type === 'range' && g.step === 'ukuran'; }); }
  function czDimsTitle() { return czDimsGroups().slice(0, 3).map(function (g) { return L(g); }).join(' · ') || T('Ukuran'); }
  function czDimsText() {   // nilai mengikuti judul (czDimsTitle: 3 grup ukuran pertama) — C99: dulu ranjang menampilkan L × P × T di bawah judul tinggi divan · headboard
    var u = function (k) { return Math.round(+cz[k] || 0); }, gs = czDimsGroups().slice(0, 3);
    if (gs.map(function (g) { return g.id; }).join() === 'w,d,h') return u('w') + ' × ' + u('d') + ' × ' + u('h') + ' cm';
    return gs.map(function (g) { return selText(g); }).join(' · ');
  }
  function czGroup(gr, box2) {
    if (gr.type === 'layout') return czLayEd(gr, box2);   // editor susunan kolom (kabinet)
    if (box2 && gr.id === '_sub') return '';   // Sub-kategori hanya di kotak samping (terbuka saat kartu Kategori diklik)
    var dep = czDepOn(gr) ? ' is-dep' : '';   // pilihan turunan (muncul karena pilihan di atasnya)
    // v10 (no. 203–204): varian di bawah bagian yang memakainya = "Varian <bagian>" (czVarPlace)
    var lab = gr.varP ? czVarLab(gr) : L(gr);
    var head = function (b) { return '<p class="cz-g__h"><span>' + esc(lab) + '</span><b' + (b ? ' data-out' : '') + '>' + esc(selText(gr) + (box2 && gr.id === '_cat' ? ' · ' + L(XC.sub(cz)) : '')) + '</b></p>'; };
    if (gr.type === 'range') return '<div class="cz-g' + dep + '" data-g="' + gr.id + '">' + head(true) + '<input class="rng" type="range" style="--p:' + ((cz[gr.id] - gr.min) / (gr.max - gr.min) * 100).toFixed(1) + '%" min="' + gr.min + '" max="' + gr.max + '" step="' + gr.inc + '" value="' + cz[gr.id] + '" data-r="' + gr.id + '" aria-label="' + esc(L(gr)) + '"><p class="rng__ends"><span>' + esc(czVal(gr, gr.min)) + '</span><span>' + esc(czVal(gr, gr.max)) + '</span></p></div>';
    var o = XC.opts(gr, cz), multi = gr.type === 'multi';
    if (box2 && o.length > 4 && gr.id !== '_cat' && gr.id !== '_sub') {   // 3 pilihan tampil (yang terpilih selalu ikut) + kartu "Lihat semua" yang membuka kotak samping
      var selIds = multi ? (cz[gr.id] || []) : [cz[gr.id]], show = o.slice(0, 3), si = o.filter(function (x) { return selIds.indexOf(x.id) >= 0; })[0];
      if (si && show.indexOf(si) < 0) show[2] = si;
      var arrow = czlNow() === 3 ? '→' : '←';   // kotak samping di kanan panel pada Layout III
      return '<div class="cz-g' + dep + '" data-g="' + gr.id + '"' + (multi ? ' data-multi' : '') + '>' + head() + '<div class="cz-grid">' +
        show.map(function (x) { return cell(gr, x, selIds.indexOf(x.id) >= 0, multi); }).join('') +
        '<button type="button" class="cz-o cz-card cz-more' + (czPick === gr.id ? ' is-on' : '') + '" data-pick="' + gr.id + '" title="' + esc(T('Lihat semua pilihan')) + '"><span class="cz-more__n">' + o.length + '</span><span class="cz-card__l"><span>' + esc(T('Lihat semua')) + ' ' + arrow + '</span></span></button></div></div>';
    }
    if (false) return '<button type="button" class="cz-row' + (czPick === gr.id ? ' is-on' : '') + '" data-pick="' + gr.id + '"><span>' + esc(L(gr)) + '</span><b>' + esc(selText(gr)) + '</b><svg><use href="#i-arrow"/></svg></button>';
    var on = function (x) { return multi ? (cz[gr.id] || []).indexOf(x.id) >= 0 : x.id === cz[gr.id]; };
    // C103: ponsel (tanpa kotak samping) — 3 pilihan (yang terpilih ikut) + "Lihat semua"; dibuka & diringkas di tempat
    if (!box2 && o.length > 4 && gr.id !== '_cat' && gr.id !== '_sub') {
      var open = !!czExp[gr.id], sh = o;
      if (!open) { sh = o.slice(0, 3); var sel = o.filter(on); sel.forEach(function (x, j) { if (sh.indexOf(x) < 0) sh[Math.max(0, 2 - j)] = x; }); }
      return '<div class="cz-g' + dep + '" data-g="' + gr.id + '"' + (multi ? ' data-multi' : '') + '>' + head() + '<div class="cz-grid">' +
        sh.map(function (x) { return cell(gr, x, on(x), multi); }).join('') +
        '<button type="button" class="cz-o cz-card cz-more' + (open ? ' is-on' : '') + '" data-exp="' + gr.id + '" aria-expanded="' + open + '" title="' + esc(open ? T('Ringkas') : T('Lihat semua pilihan')) + '"><span class="cz-more__n">' + (open ? '−' : o.length) + '</span><span class="cz-card__l"><span>' + esc(open ? T('Ringkas') : T('Lihat semua')) + '</span></span></button></div></div>';
    }
    return '<div class="cz-g' + dep + '" data-g="' + gr.id + '"' + (multi ? ' data-multi' : '') + '>' + head() + '<div class="cz-grid">' +
      o.map(function (x) { return cell(gr, x, on(x), multi); }).join('') + '</div></div>';
  }
  var czExp = {};   // C103: grup yang sedang dibuka penuh di ponsel
  /* ---------- editor susunan kolom (kabinet) — v10 no. 205–206 (pemilik 21 Des): "di bawah 02 ukuran, seharusnya langsung tampilkan
     layout cabinet, lock position. ada sub tab lagi. biar user tetap fokus pilih kolom, dan bagian bawah edit2 kolom yang di select.
     mulai dari preset, sampai model pintu." Jawaban no. 206: "lock position, benar tampak depan line draw tetap di atas, sisanya gulir
     bawah, dan samping pertab" · "tetap di size. tab size paling depan, baru next> ke shape." · handle per kolom (Bentuk) & aksesori per
     kolom (Detail): "harus pilih kolom. kalau klik luar selain kolom berarti all select, kalau semua select, pilih detail baru semua ganti."
     czCol −1 = semua kolom. Data: cz.layout (spec-kabinet.js: canonCol, dsAt, PRESETS). */
  var czCol = -1, czColSub = '', kxTab = 'size';
  // no. 208 (pemilik): "colom 2 witdht juga tidak perlu ada" → sub tab Lebar (lebar kolom) dihapus; lebar kolom dari preset tetap dipakai
  var KX_TABS = [['size', 'Ukuran', 'Size'], ['preset', 'Preset', 'Preset'], ['k', 'Isi kolom', 'Content'], ['p', 'Rak & laci', 'Shelves & drawers'], ['ds', 'Model pintu', 'Door style']];
  function kxLay() { var KB = window.XKAB; return (cz.layout || []).map(function (q) { return KB.canonCol(q, cz.sub); }); }
  function kxSync(n) { if (czColSub !== cz.sub) { czColSub = cz.sub; czCol = -1; kxTab = 'size'; } if (czCol >= n) czCol = -1; }
  var kxH2 = function (o, val) { return '<p class="kx-h"><span>' + esc(L(o)) + '</span>' + (val != null ? '<b>' + esc(val) + '</b>' : '') + '</p>'; };
  var kxCard = function (act, svg, label, on, title) { return '<button type="button" class="cz-o cz-card is-ic' + (on ? ' is-on' : '') + '" data-lay="' + act + '" title="' + esc(title || label) + '"><span class="cz-card__f">' + svg + '</span><span class="cz-card__l"><span>' + esc(cut15(label)) + '</span></span></button>'; };
  var kxNote = function (o) { return '<p class="kx-note">' + esc(L(o)) + '</p>'; };
  var kxMixed = function () { return L({ l: 'Berbeda per kolom', en: 'Differs per column' }); };
  var kxColN = function (o) { return { l: o.l.replace('{n}', czCol + 1), en: o.en.replace('{n}', czCol + 1) }; };
  // kartu pilihan kelompok biasa (gambar & harga terpilih sama seperti cell) yang dipakai per kolom: data-v → data-lay
  var kxCell = function (gr, o, on, act, delta) { var h = cell(gr, o, on, false).replace(' data-v="' + o.id + '"', ' data-lay="' + act + ':' + o.id + '"'); return delta ? h : h.replace(/<em class="cz-card__d[^"]*">[^<]*<\/em>/, ''); };
  // tampak depan yang menempel di atas (Ukuran, Bentuk, Detail): kolom bisa diketuk, ketuk di luar kolom = semua kolom
  function kxPin(lay, o) {
    var KB = window.XKAB, sub = cz.sub, n = lay.length, all = czCol < 0, max = KB.MAXC[sub] || 6;
    var ihM = (+cz.h || 80) / 100 - 2 * KB.T, ws = KB.colWidths((+cz.w || 100) / 100, lay), sa = KB.slideAll(cz);
    var ph = matchMedia('(max-width: 760px)').matches, Hm = +cz.h || 80, Wc = +cz.w || 100, sc = Math.min(300 / Wc, (ph ? 100 : 150) / Hm);
    var fw = Math.max(Math.round(Wc * sc), n * 48), fh = Math.max(64, Math.round(Hm * sc));   // kolom ≥ 44 px untuk jari
    var front = lay.map(function (q, i) {
      var on = all || i === czCol, cwc = ws[i] * 100, ihc = ihM * 100;
      return '<button type="button" class="kx-col' + (on ? ' is-on' : '') + '" data-lay="col:' + i + '" style="flex:' + q.wr + ' 1 0" title="' + esc(L({ l: 'Kolom', en: 'Column' }) + ' ' + (i + 1) + ' · ' + L(KB.KIND[q.k])) + '" aria-pressed="' + (i === czCol) + '">' +
        KB.svgOpen('0 0 ' + cwc.toFixed(1) + ' ' + ihc.toFixed(1)).replace('<svg ', '<svg preserveAspectRatio="none" ') + KB.colSVG(q, sub, 0, 0, cwc, ihc, ihM, ws[i], i >= n / 2 && n > 1, sa ? '' : KB.dsAt(cz, q)) + '</svg></button>';
    }).join('');
    var nums = lay.map(function (q, i) { return '<span style="flex:' + q.wr + ' 1 0"' + (all || i === czCol ? ' class="is-on"' : '') + '>' + (i + 1) + '</span>'; }).join('');
    var bar = '<div class="kx-ed__bar"><button type="button" class="kx-all' + (all ? ' is-on' : '') + '" data-lay="col:-1" aria-pressed="' + all + '">' + esc(L({ l: 'Semua kolom', en: 'All columns' })) + '</button>' +
      (o.step ? '<span class="kx-cols"><span>' + esc(L({ l: 'Kolom', en: 'Columns' })) + '</span><div class="kx-step"><button type="button" data-lay="cols:-1"' + (n <= 1 ? ' disabled' : '') + ' aria-label="' + esc(L({ l: 'Kurangi kolom', en: 'Remove column' })) + '"><svg viewBox="0 0 12 12"><path d="M2.5 6h7"/></svg></button><b>' + n + '</b>' +
        '<button type="button" data-lay="cols:1"' + (n >= max ? ' disabled' : '') + ' aria-label="' + esc(L({ l: 'Tambah kolom', en: 'Add column' })) + '"><svg viewBox="0 0 12 12"><path d="M2.5 6h7M6 2.5v7"/></svg></button></div>' + '</span>'
        : '<em>' + esc(L({ l: 'Ketuk kolom untuk memilih', en: 'Tap a column to pick it' })) + '</em>') + '</div>';
    return '<div class="kx-pin" data-kx-pin data-lay-a="pin">' + bar + '<div class="kx-front" style="width:min(100%,' + fw + 'px);height:' + fh + 'px">' + front + '</div>' +
      '<div class="kx-nums" style="width:min(100%,' + fw + 'px)">' + nums + '</div>' + (o.tabs || '') + '</div>';
  }
  // langkah Ukuran (kabinet): tampak depan + sub tab Ukuran · Preset · Isi kolom · Rak & laci · Lebar · Model pintu
  function czLayEd(gr) {
    var KB = window.XKAB; if (!KB) return '';
    var sub = cz.sub, lay = kxLay(), en = I18N && I18N.lang() === 'en'; kxSync(lay.length);
    var dg = XC.groups(cz).filter(function (g) { return g.id === 'doorStyle'; })[0];
    var tabs = KX_TABS.filter(function (t) { return (t[0] !== 'preset' || (KB.PRESETS[sub] || []).length) && (t[0] !== 'ds' || KB.dsFor(sub).length); });
    if (!tabs.some(function (t) { return t[0] === kxTab; })) kxTab = 'size';
    var tabH = '<div class="kx-tabs" role="tablist" aria-label="' + esc(L({ l: 'Pengaturan susunan', en: 'Layout settings' })) + '">' + tabs.map(function (t) {
      var on = t[0] === kxTab;
      return '<button type="button" role="tab" id="kxT-' + t[0] + '" data-kx-tab="' + t[0] + '" aria-selected="' + on + '" aria-controls="kxPane-' + t[0] + '" tabindex="' + (on ? 0 : -1) + '"' + (on ? ' class="is-on"' : '') + '>' + esc(t[en ? 2 : 1]) + '</button>';
    }).join('') + '</div>';
    return '<div class="cz-g kx-lay" data-layg data-g="layout">' + kxPin(lay, { step: true, tabs: tabH }) +
      '<div class="kx-pane" id="kxPane-' + kxTab + '" role="tabpanel" aria-labelledby="kxT-' + kxTab + '" data-lay-a="pane-' + kxTab + '">' + kxPane(kxTab, lay, dg) + '</div></div>';
  }
  function kxPane(tab, lay, dg) {
    var KB = window.XKAB, sub = cz.sub, n = lay.length, all = czCol < 0, col = all ? null : lay[czCol];
    var ihM = (+cz.h || 80) / 100 - 2 * KB.T, ws = KB.colWidths((+cz.w || 100) / 100, lay);
    var colIco = function (c2, i) {   // satu kolom di kotak 100×100 dengan proporsi kolom i
      var cw = ws[i] || .5, sc = Math.min(80 / cw, 80 / ihM), w = cw * sc, h = ihM * sc, x = 50 - w / 2, y = 50 - h / 2;
      return KB.svgOpen('0 0 100 100') + KB.R(x - 1.5, y - 1.5, w + 3, h + 3) + KB.colSVG(c2, sub, x, y, w, h, ihM, cw, i >= n / 2 && n > 1, KB.dsAt(cz, c2)) + '</svg>';
    };
    var withP = function (c0, k, v) { var o = {}; for (var q in c0) o[q] = c0[q]; o[k] = v; return KB.canonCol(o, sub); };
    var same = function (vals) { return vals.length && vals.every(function (x) { return x === vals[0]; }) ? vals[0] : null; };
    if (tab === 'size') return czDimsGroups().map(function (g) { return czGroup(g, false); }).join('');
    if (tab === 'preset') {
      var wg = XC.groups(cz).filter(function (g) { return g.id === 'wallType'; })[0], pr = KB.PRESETS[sub] || [], curJ = JSON.stringify(lay), curP = null;
      var cards = pr.map(function (p) {
        var cfg = { sub: sub, w: cz.w, h: cz.h, d: cz.d, mount: cz.mount, leg: cz.leg, top: cz.top, doorStyle: cz.doorStyle }, k2; for (k2 in p.dims || {}) cfg[k2] = p.dims[k2];
        cfg.layout = p.layout.map(function (q) { return KB.canonCol(q, sub); });
        var on = JSON.stringify(cfg.layout) === curJ; if (on) curP = p;
        return kxCard('preset:' + p.id, KB.frontSVG(cfg, { base: sub === 'wall' ? 0 : 8 }), p.s || shortL(p), on, L(p));
      }).join('');
      return (wg ? czGroup(wg, false) : '') + '<div class="kx-sub" data-lay-a="preset">' + kxH2({ l: 'Preset susunan', en: 'Layout presets' }, curP ? L(curP) : L({ l: 'Susunan sendiri', en: 'Own layout' })) + '<div class="cz-grid">' + cards + '</div></div>';
    }
    if (tab === 'k') {
      var ck = all ? same(lay.map(function (q) { return q.k; })) : col.k, ref = all ? 0 : czCol;
      return '<div class="kx-sub" data-lay-a="k">' + kxH2(all ? { l: 'Isi semua kolom', en: 'Content of all columns' } : kxColN({ l: 'Isi kolom {n}', en: 'Column {n} content' }), ck ? L(KB.KIND[ck]) : kxMixed()) + '<div class="cz-grid">' +
        KB.kindsFor(sub).map(function (k) { return kxCard('k:' + k.id, colIco(KB.newCol(k.id, sub, lay[ref].wr), ref), shortL(k), k.id === ck, L(k)); }).join('') + '</div></div>';
    }
    if (tab === 'p') {
      var idx = all ? lay.map(function (q, i) { return i; }) : [czCol], got = {};
      idx.forEach(function (i) { (KB.KIND[lay[i].k].p || []).forEach(function (p) { got[p] = 1; }); });
      var ps = ['n', 'pos', 'sh'].filter(function (p) { return got[p]; });
      if (!ps.length) return kxNote(all ? { l: 'Susunan ini tidak punya rak atau laci yang bisa diatur.', en: 'This layout has no shelves or drawers to set.' } : kxColN({ l: 'Kolom {n} tidak punya rak atau laci yang bisa diatur.', en: 'Column {n} has no shelves or drawers to set.' }));
      return ps.map(function (p) {
        var has = idx.filter(function (i) { return (KB.KIND[lay[i].k].p || []).indexOf(p) >= 0; }), ri = has[0], rc = lay[ri], kd = KB.KIND[rc.k], opts = [];
        if (p === 'n') for (var v = kd.n[0]; v <= kd.n[1]; v++) opts.push([v, String(v)]);
        else if (p === 'sh') for (var v2 = 0; v2 <= (kd.shMax || 6); v2++) opts.push([v2, v2 ? v2 + ' ' + L({ l: 'rak', en: v2 > 1 ? 'shelves' : 'shelf' }) : L({ l: 'Tanpa rak', en: 'No shelf' })]);
        else kd.pos.forEach(function (id) { opts.push([id, shortL(KB.POS[id])]); });
        var cur = same(has.map(function (i) { return lay[i][p]; })), curL = cur == null ? kxMixed() : (opts.filter(function (o) { return o[0] === cur; })[0] || [0, ''])[1];
        return '<div class="kx-sub" data-lay-a="' + p + '">' + kxH2(KB.paramL(p, rc.k), curL) + '<div class="cz-grid">' + opts.map(function (o) { return kxCard(p + ':' + o[0], colIco(withP(rc, p, o[0]), ri), o[1], o[0] === cur); }).join('') + '</div></div>';
      }).join('');
    }
    if (tab === 'wr') {
      if (n < 2) return kxNote({ l: 'Lebar kolom bisa diatur bila ada lebih dari satu kolom.', en: 'Column width can be set when there is more than one column.' });
      var cw2 = all ? same(lay.map(function (q) { return q.wr; })) : col.wr, wl = KB.WR.filter(function (o) { return +o.id === cw2; })[0];
      return '<div class="kx-sub" data-lay-a="wr">' + kxH2(all ? { l: 'Lebar semua kolom', en: 'Width of all columns' } : kxColN({ l: 'Lebar kolom {n}', en: 'Column {n} width' }), wl ? shortL(wl) : kxMixed()) + '<div class="cz-grid">' +
        KB.WR.map(function (o) { var v = +o.id; return kxCard('wr:' + v, KB.svgOpen('0 0 100 100') + KB.R(50 - 9 * v, 18, 18 * v, 64) + KB.Ln(50 - 9 * v - 6, 50, 50 - 9 * v - 2, 50) + KB.Ln(50 + 9 * v + 2, 50, 50 + 9 * v + 6, 50) + '</svg>', shortL(o), v === cw2, L(o)); }).join('') + '</div></div>';
    }
    if (tab === 'ds') {
      if (!dg) return kxNote({ l: 'Susunan ini belum punya kolom berpintu.', en: 'This layout has no columns with doors yet.' });
      if (!all && !KB.hasDoor(col.k)) return kxNote(kxColN({ l: 'Kolom {n} tidak berpintu. Pilih kolom berpintu atau Semua kolom.', en: 'Column {n} has no doors. Pick a column with doors or All columns.' }));
      var dl = KB.dsFor(sub), dopts = XC.opts(dg, cz).filter(function (o) { return dl.indexOf(o.id) >= 0; });
      var dv = all ? same(lay.filter(function (q) { return KB.hasDoor(q.k); }).map(function (q) { return KB.dsAt(cz, q); })) : KB.dsAt(cz, col), dO = dopts.filter(function (o) { return o.id === dv; })[0];
      return '<div class="kx-sub" data-lay-a="ds">' + kxH2(all ? { l: 'Model pintu semua kolom', en: 'Door style, all columns' } : kxColN({ l: 'Model pintu kolom {n}', en: 'Column {n} door style' }), dO ? shortL(dO) : kxMixed()) + '<div class="cz-grid">' +
        dopts.map(function (o) { return kxCell(dg, o, o.id === dv, 'ds', all); }).join('') + '</div></div>';
    }
    return '';
  }
  // Bentuk: handle per kolom (no. 205: "handle seharusnya di bentuk")
  function kxHandleEd(hg) {
    var KB = window.XKAB; if (!KB) return czGroup(hg, false);
    var lay = kxLay(); kxSync(lay.length);
    var all = czCol < 0, col = all ? null : lay[czCol], opts = XC.opts(hg, cz), eff = function (q) { return q.hd || cz.handle; };
    var fr = lay.filter(function (q) { return KB.hasFront(q.k); }), v0 = fr.map(eff), cur = all ? (v0.length ? (v0.every(function (x) { return x === v0[0]; }) ? v0[0] : null) : cz.handle) : eff(col), body;
    if (!all && !KB.hasFront(col.k)) body = kxNote(kxColN({ l: 'Kolom {n} tanpa pintu atau laci, jadi tidak memakai handle.', en: 'Column {n} has no doors or drawers, so it takes no handle.' }));
    else {
      var cl = opts.filter(function (o) { return o.id === cur; })[0];
      body = '<div class="kx-sub" data-lay-a="hd">' + kxH2(all ? { l: 'Handle semua kolom', en: 'Handles, all columns' } : kxColN({ l: 'Handle kolom {n}', en: 'Column {n} handle' }), cl ? shortL(cl) : kxMixed()) + '<div class="cz-grid">' +
        opts.map(function (o) { return kxCell(hg, o, o.id === cur, 'hd', all); }).join('') + '</div></div>';
    }
    return '<div class="cz-g kx-lay" data-layg data-g="handle">' + kxPin(lay, {}) + '<div class="kx-pane" id="kxPane-hd" data-lay-a="pane-hd">' + body + '</div></div>';
  }
  // Detail: aksesori per kolom (no. 205: "aksesoris itu seharusya pada detail") + aksesori kabinet
  function kxAccEd(ig, box2) {
    var KB = window.XKAB; if (!KB) return czGroup(ig, box2);
    var sub = cz.sub, lay = kxLay(); kxSync(lay.length);
    var all = czCol < 0, idx = all ? lay.map(function (q, i) { return i; }) : [czCol], list = [], seen = {};
    var okAt = function (i) { var q = lay[i]; return KB.accFor(q.k, sub).filter(function (o) { return o.id !== 'mirror' || KB.dsAt(cz, q) !== 'open'; }); };
    idx.forEach(function (i) { okAt(i).forEach(function (o) { if (!seen[o.id]) { seen[o.id] = 1; list.push(o); } }); });
    var stat = function (id) { var S = idx.filter(function (i) { return okAt(i).some(function (o) { return o.id === id; }); }), on = S.filter(function (i) { return (lay[i].ac || []).indexOf(id) >= 0; }); return on.length && on.length === S.length ? 2 : on.length ? 1 : 0; };
    var body;
    if (!list.length) body = kxNote(all ? { l: 'Isi kolom di susunan ini tidak punya aksesori.', en: 'The columns in this layout take no accessories.' } : kxColN({ l: 'Isi kolom {n} tidak punya aksesori.', en: 'Column {n} takes no accessories.' }));
    else {
      var onL = list.filter(function (o) { return stat(o.id) === 2; }).map(shortL), part = list.some(function (o) { return stat(o.id) === 1; });
      var val = onL.join(', ') + (part ? (onL.length ? ' · ' : '') + kxMixed() : '') || L({ l: 'Tanpa', en: 'None' });
      body = '<div class="kx-sub" data-lay-a="ac">' + kxH2(all ? { l: 'Aksesori semua kolom', en: 'Accessories, all columns' } : kxColN({ l: 'Aksesori kolom {n}', en: 'Column {n} accessories' }), val) + '<div class="cz-grid" data-multi>' + list.map(function (o) {
        var st = stat(o.id), ic = KB.ICO[o.id] || '';
        return '<button type="button" class="cz-o cz-card is-ic' + (st === 2 ? ' is-on' : st === 1 ? ' is-part' : '') + '" data-lay="ac:' + o.id + '" title="' + esc(L(o) + ' (+' + short(o.add) + (all ? ' ' + L({ l: 'per kolom', en: 'per column' }) : '') + ')') + '" aria-pressed="' + (st === 2 ? 'true' : st === 1 ? 'mixed' : 'false') + '"><span class="cz-card__f">' + ic + '</span><i class="cz-o__k"></i><span class="cz-card__l"><span>' + esc(cut15(shortL(o))) + '</span></span></button>';
      }).join('') + '</div></div>';
    }
    return '<div class="cz-g kx-lay" data-layg data-g="kx-acc">' + kxPin(lay, {}) + '<div class="kx-pane" id="kxPane-ac" data-lay-a="pane-ac">' + body + '</div></div>' + czGroup(ig, box2);
  }
  // buka pintu / tarik laci kolom terpilih di panggung (yang lain ditutup; semua kolom = semua tertutup)
  function czOpenCol() {
    if (!window.XW || !XW.motions || cz.cat !== 'kabinet') return;
    var ms = XW.motions().filter(function (m) { return m.col != null && m.col >= 0; }), mine = ms.filter(function (m) { return m.col === czCol; });
    var doors = mine.filter(function (m) { return m.kind !== 'drawer'; }), pick = doors.length ? doors : mine.slice(0, 1);
    ms.forEach(function (m) { m.to = pick.indexOf(m) >= 0 ? 1 : 0; });
  }
  function czLayClick(b) {
    var KB = window.XKAB, a = b.getAttribute('data-lay'), i = a.indexOf(':'), key = a.slice(0, i), val = a.slice(i + 1);
    var sub = cz.sub, lay = kxLay(), n = lay.length, all = czCol < 0, sel = all ? -1 : Math.min(n - 1, czCol);
    var sc = $('#czScroll'), secEl = b.closest('.cz__sec'), sid = secEl ? secEl.getAttribute('data-sec') : '', blk = b.closest('[data-lay-a]'), aid = blk ? blk.getAttribute('data-lay-a') : null, y0 = blk ? blk.getBoundingClientRect().top : 0;
    var reopen = false, msg = null;
    if (key === 'preset') { kxPreset(val, b); return; }
    if (key === 'col') {
      var v = +val; czCol = v < 0 || v === czCol ? -1 : v; reopen = true;   // kolom terpilih diketuk lagi = semua kolom
      if (czCol >= 0 && sid === 'ukuran' && (kxTab === 'size' || kxTab === 'preset')) { kxTabGo('k'); czOpenCol(); return; }   // langsung ke isi kolom itu
    } else {
      czMark(); czTouched[key === 'hd' ? 'bentuk' : key === 'ac' ? 'detail' : 'ukuran'] = 1;
      var idx = all ? lay.map(function (q, j) { return j; }) : [sel];
      if (key === 'cols') {
        if (+val > 0 && n < (KB.MAXC[sub] || 6)) { lay.push(KB.canonCol(JSON.parse(JSON.stringify(lay[n - 1])), sub)); if (!all) czCol = lay.length - 1; }
        else if (+val < 0 && n > 1) { lay.pop(); if (czCol >= lay.length) czCol = -1; }
      } else if (key === 'k') {   // handle, aksesori & model pintu yang masih cocok ikut
        idx.forEach(function (j) { var keep = lay[j], nc = KB.newCol(val, sub, keep.wr); nc.hd = keep.hd; nc.ac = keep.ac; if (keep.ds) nc.ds = keep.ds; lay[j] = KB.canonCol(nc, sub); });
        if (all && n > 1) msg = L({ l: 'Semua kolom diganti ke {x}', en: 'All columns set to {x}' }).replace('{x}', L(KB.KIND[val]));
        reopen = !all;
      } else if (key === 'hd') {
        if (all) { XC.apply(cz, 'handle', val); lay.forEach(function (q) { q.hd = ''; }); }
        else lay[sel].hd = val === cz.handle ? '' : val;   // sama dengan handle semua kolom = ikut semua
      } else if (key === 'ds') {
        if (all) { XC.apply(cz, 'doorStyle', val); lay.forEach(function (q) { delete q.ds; }); }
        else { if (val === (cz.doorStyle || 'swing')) delete lay[sel].ds; else lay[sel].ds = val; }
        reopen = !all;
      } else if (key === 'ac') {   // semua kolom: yang mendukung saja; sebagian terpasang → dipasang di semua, semua terpasang → dilepas
        var S = idx.filter(function (j) { return KB.accFor(lay[j].k, sub).some(function (o) { return o.id === val; }) && (val !== 'mirror' || KB.dsAt(cz, lay[j]) !== 'open'); });
        var allOn = S.every(function (j) { return (lay[j].ac || []).indexOf(val) >= 0; });
        S.forEach(function (j) { var ac = (lay[j].ac || []).filter(function (x) { return x !== val; }); if (!allOn) ac.push(val); lay[j].ac = ac; });
        reopen = !all && (val === 'tray' || val === 'mirror');
      } else if (key === 'wr') idx.forEach(function (j) { lay[j].wr = +val; });
      else { idx.filter(function (j) { return (KB.KIND[lay[j].k].p || []).indexOf(key) >= 0; }).forEach(function (j) { lay[j][key] = key === 'pos' ? val : +val; }); reopen = !all; }
      lay = lay.map(function (q) { return KB.canonCol(q, sub); });
      XC.apply(cz, 'layout', lay);
      if (czBase && czView === 'product') czView = 'design';
      czSave(); czStage();
      if (msg) notice(msg, czUndoAct());
    }
    czRender(true);
    if (aid) { var a2 = sc.querySelector('.cz__sec[data-sec="' + sid + '"] [data-lay-a="' + aid + '"]'); if (a2) sc.scrollTop += a2.getBoundingClientRect().top - y0; }
    if (reopen) { if (key === 'col') czOpenCol(); else setTimeout(czOpenCol, 140); }
  }
  // sub tab langkah Ukuran: isi bergeser ke samping (kanan = tab berikutnya); gulir kembali ke awal isi bila sudah tergulir di bawah tampak depan
  function kxTabGo(t, focus) {
    var sec0 = $('#czBody .cz__sec[data-sec="ukuran"]'), ts = sec0 ? $$('[data-kx-tab]', sec0).map(function (x) { return x.getAttribute('data-kx-tab'); }) : [];
    var a = ts.indexOf(kxTab), z = ts.indexOf(t); if (z < 0) return;
    var dir = z > a ? 1 : z < a ? -1 : 0; kxTab = t;
    czRender(true);
    var sec = $('#czBody .cz__sec[data-sec="ukuran"]'), pane = sec && $('.kx-pane', sec), pin = sec && $('.kx-pin', sec), sc = $('#czScroll');
    if (pane && pin) { var d = pin.getBoundingClientRect().bottom - pane.getBoundingClientRect().top; if (d > 0) sc.scrollTop -= d; }
    if (pane && dir && !REDUCED && pane.animate) pane.animate([{ transform: 'translateX(' + dir * 28 + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.23, 1, .32, 1)' });
    var tb = sec && $('[data-kx-tab="' + t + '"]', sec);
    if (tb) { var r = tb.parentNode; r.scrollTo({ left: Math.max(0, tb.offsetLeft - (r.clientWidth - tb.offsetWidth) / 2), behavior: REDUCED ? 'auto' : 'smooth' }); if (focus) tb.focus({ preventScroll: true }); }
  }
  /* no. 206: "ada notif, yang bilang akan ganti blablabla.. dengan 3 tombol, batalkan klik, ganti full preset, keep the size."
     Tidak hilang sendiri; Esc / klik di luar = Batal; fokus kembali ke kartu yang diklik. */
  var kxAskEl = null, kxAskBack = null;
  function kxAskClose() { if (!kxAskEl) return; var el = kxAskEl; kxAskEl = null; el.classList.remove('is-on'); setTimeout(function () { el.remove(); }, 320); if (kxAskBack && document.contains(kxAskBack)) kxAskBack.focus({ preventScroll: true }); kxAskBack = null; }
  function kxAsk(msg, note, acts, back) {
    kxAskClose();
    var el = document.createElement('div'); el.className = 'box cz-ask'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-labelledby', 'czAskT');
    el.innerHTML = '<p id="czAskT">' + esc(msg) + '</p>' + (note ? '<p class="cz-ask__n">' + esc(note) + '</p>' : '') + '<div class="cz-ask__a">' + acts.map(function (a, i) {
      return '<button type="button" class="cz-ask__b' + (a.main ? ' is-main' : '') + '" data-i="' + i + '"' + (a.off ? ' disabled' : '') + '>' + esc(a.t) + '</button>';
    }).join('') + '</div>';
    el.addEventListener('click', function (e) { var bt = e.target.closest('[data-i]'); if (!bt || bt.disabled) return; var f = acts[+bt.getAttribute('data-i')].fn; kxAskClose(); if (f) f(); });
    document.body.appendChild(el); kxAskEl = el; kxAskBack = back || null;
    requestAnimationFrame(function () { el.classList.add('is-on'); });
    var fb = $('.cz-ask__b.is-main:not(:disabled)', el) || $('.cz-ask__b', el); if (fb) fb.focus({ preventScroll: true });
  }
  document.addEventListener('keydown', function (e) { if (kxAskEl && e.key === 'Escape') { e.stopImmediatePropagation(); kxAskClose(); } }, true);
  document.addEventListener('pointerdown', function (e) { if (kxAskEl && !kxAskEl.contains(e.target)) kxAskClose(); }, true);
  var kxDimTxt = function (keys, from, to) {
    return keys.map(function (k) { var g = findGroup(k); return (g ? L(g) : k) + ' ' + Math.round(+from[k]) + ' → ' + Math.round(+to[k]) + ' cm'; }).join(' · ');
  };
  // preset susunan: ukuran sama → langsung; ukuran berbeda → tanya (Batal · Ganti penuh · Pertahankan ukuran)
  function kxPreset(id, btn) {
    var KB = window.XKAB, sub = cz.sub, p = (KB.PRESETS[sub] || []).filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var dims = p.dims || {}, ch = Object.keys(dims).filter(function (k) { return +cz[k] !== +dims[k]; });
    var go = function (full) {
      czMark(); czTouched.ukuran = 1;
      if (full) Object.keys(dims).forEach(function (k) { cz[k] = dims[k]; });
      if (p.wt && sub === 'wall') cz.wallType = p.wt;   // model gantung ikut preset (meja, kabinet atas, rak, konsol)
      czCol = -1;
      XC.apply(cz, 'layout', JSON.parse(JSON.stringify(p.layout)));
      if (czBase && czView === 'product') czView = 'design';
      czSave(); czRender(true); czStage();
      notice(full || !ch.length ? T('Susunan diganti ke preset {x}', { x: L(p) }) : L({ l: 'Susunan {x} dipasang, ukuran tetap', en: 'Layout {x} applied, size kept' }).replace('{x}', L(p)), czUndoAct());
    };
    if (!ch.length) return go(true);
    var lay = p.layout.map(function (q) { return KB.canonCol(q, sub); }), narrow = Math.min.apply(null, KB.colWidths((+cz.w || 100) / 100, lay)) < .18;
    kxAsk(L({ l: 'Preset {x} mengubah ukuran: ', en: 'Preset {x} changes the size: ' }).replace('{x}', L(p)) + kxDimTxt(ch, cz, dims) + '.',
      narrow ? L({ l: 'Ukuran sekarang terlalu sempit untuk {n} kolom, jadi ukuran tidak bisa dipertahankan.', en: 'The current width is too narrow for {n} columns, so the size cannot be kept.' }).replace('{n}', lay.length) : '',
      [{ t: L({ l: 'Batal', en: 'Cancel' }) }, { t: L({ l: 'Ganti penuh', en: 'Replace all' }), main: true, fn: function () { go(true); } }, { t: L({ l: 'Pertahankan ukuran', en: 'Keep the size' }), off: narrow, fn: function () { go(false); } }], btn);
  }
  // model gantung (kabinet gantung) memakai notifikasi yang sama bila ukurannya berubah
  function kxWallType(v, g) {
    if (cz.wallType === v) return;
    var t = XC.apply(JSON.parse(JSON.stringify(cz)), 'wallType', v), ch = ['w', 'd', 'h', 'elev'].filter(function (k) { return t[k] != null && +t[k] !== +cz[k]; }), gp = findGroup('wallType');
    var o = gp && XC.opts(gp, cz).filter(function (x) { return x.id === v; })[0], nm = o ? L(o) : v;
    var go = function (full) {
      czMark(); czTouched.ukuran = 1; czCol = -1;
      if (full) XC.apply(cz, 'wallType', v); else { cz.wallType = v; XC.apply(cz, 'layout', t.layout); }
      if (czBase && czView === 'product') czView = 'design';
      czSave(); czRender(true); czStage();
      notice(full || !ch.length ? T('Ukuran disesuaikan ke {x}', { x: nm }) : L({ l: '{x} dipasang, ukuran tetap', en: '{x} applied, size kept' }).replace('{x}', nm), czUndoAct());
    };
    if (!ch.length) return go(true);
    var back = g && g.querySelector ? g.querySelector('[data-v="' + v + '"]') : null;
    kxAsk(L({ l: '{x} mengubah ukuran: ', en: '{x} changes the size: ' }).replace('{x}', nm) + kxDimTxt(ch, cz, t) + '.', '',
      [{ t: L({ l: 'Batal', en: 'Cancel' }) }, { t: L({ l: 'Ganti penuh', en: 'Replace all' }), main: true, fn: function () { go(true); } }, { t: L({ l: 'Pertahankan ukuran', en: 'Keep the size' }), fn: function () { go(false); } }], back);
  }
  // tampak depan menempel tepat di bawah judul langkah (ponsel) atau di bawah tab langkah (laptop)
  function kxPinTop() {
    var sc = $('#czScroll'); if (!sc) return;
    var t = 0;
    if (html.classList.contains('x-czm')) { var hs = $$('.cz__h', sc).filter(function (h) { return h.offsetParent; }); t = hs.length ? hs[0].offsetHeight + (parseFloat(getComputedStyle(hs[0]).top) || 0) : 0; }
    else { var tb = $('#czTabs'); if (tb && sc.contains(tb) && getComputedStyle(tb).position === 'sticky') t = tb.offsetHeight + (parseFloat(getComputedStyle(tb).top) || 0); }   // laptop: tab menempel di top -28px (bantalan panel)
    sc.style.setProperty('--kx-top', t + 'px');
    // layar pendek: bila ruang isi di bawah tampak depan < 150 px, tampak depan ikut tergulir (isi tetap bisa dipakai; guideline §04)
    var pins = $$('.kx-pin', sc).filter(function (p) { return p.offsetParent; }), ph = pins.reduce(function (m, p) { return Math.max(m, p.offsetHeight); }, 0), ft = $('#czFoot');
    var fh = ft && /sticky|fixed/.test(getComputedStyle(ft).position) ? ft.offsetHeight : 0;
    sc.toggleAttribute('data-kx-free', !!ph && sc.clientHeight - t - ph - fh < 150);
  }
  // kelompok "jenis" (kategori & sub) sebagai kelompok pilihan biasa
  function jenisGroups() {
    var cat = XC.CATS.filter(function (c) { return c.id === cz.cat; })[0];
    return [
      { id: '_cat', type: 'chips', l: 'Kategori', en: 'Category', opts: XC.CATS },
      { id: '_sub', type: 'chips', l: 'Sub-kategori', en: 'Sub-category', opts: cat.subs }
    ];
  }
  /* urutan tampil pilihan per kategori: dari yang terpenting, yang berkaitan bersebelahan
     (mis. bentuk kaki → material kaki → finishing → tinggi kaki). Hanya tampilan — spesifikasi tetap.
     [langkah, [judul kelompok (ID, EN), [id kelompok …]]] ; id yang tidak terdaftar tampil di akhir langkah aslinya */
  var CZ_PLAN = {
    kursi: [
      ['bentuk', [['Bentuk dasar', 'Base form'], ['form', 'shape', 'seats', 'height', 'construction', 'frame', 'frameStyle', 'base']],
                 [['Lengan & sandaran', 'Arms & back'], ['arm', 'armStyle', 'back', 'backStyle', 'backrest', 'backS', 'backTuft']],
                 [['Dudukan', 'Seat'], ['seatC', 'seatTuft', 'top', 'topTuft', 'tuft', 'cushion', 'seatShape', 'sides', 'ends', 'storage']]],
      ['ukuran', [null, ['w', 'd', 'h', 'dia', 'ret', 'seatH', 'seatD', 'armH']]],
      ['material', [['Kain / kulit', 'Fabric / leather'], ['uph', 'color', 'color2']],
                   // v10 (no. 203): "leg material di atas wood & metal (leg frame) … jadi leg material, leg style, leg variant"
                   [['Kaki, rangka & base', 'Legs, frame & base'], ['legFinish', 'frame', 'leg', 'wood', 'metal', 'footrestFinish']]],   // no. 204: bahan → bentuk → varian
      ['detail', [['Kaki, rangka & base', 'Legs, frame & base'], ['legH', 'skirt', 'stretcher', 'footrest', 'swivel']],
                 [['Kenyamanan', 'Comfort'], ['fill', 'firm']],
                 [['Jahitan & bantal', 'Stitching & pillows'], ['stitch', 'pipingC', 'pillows', 'pillowType', 'pillowColor', 'bolsters', 'headrest']],
                 [['Aksen & tambahan', 'Accents & extras'], ['trim', 'extras']]]
    ],
    meja: [
      ['bentuk', [null, ['seats', 'topShape', 'base', 'drawers']]],
      ['ukuran', [null, ['w', 'd', 'dia', 'h', 'thick']]],
      ['material', [['Daun meja', 'Table top'], ['topMat', 'wood', 'stone', 'panel']],
                   [['Kaki & base', 'Legs & base'], ['baseMat', 'metal']]],
      ['detail', [null, ['edge', 'extras']]]
    ],
    kabinet: [
      ['bentuk', [null, ['doorType', 'doors', 'drawers', 'niches', 'lowerDoors']]],
      ['ukuran', [null, ['w', 'd', 'h']]],
      ['material', [['Muka & badan', 'Fronts & carcass'], ['finish', 'wood', 'panel', 'carcass']]],
      ['detail', [['Handle', 'Handles'], ['handle', 'metal']],
                 [['Dudukan & kaki', 'Mounting & legs'], ['mount', 'leg', 'legH']],
                 [['Isi dalam', 'Interior'], ['interior']]]
    ],
    divan: [
      ['bentuk', [null, ['headboard', 'hbW', 'storage']]],
      ['ukuran', [null, ['mattress', 'h', 'hbH']]],
      ['material', [null, ['uph', 'color', 'wood']]],
      ['detail', [['Dasar & kaki', 'Base & legs'], ['mount', 'leg', 'legFinish', 'metal', 'legH']],
                 [['Tambahan', 'Extras'], ['extras']]]
    ]
  };
  // kelompok terlihat untuk satu langkah: [{ title, groups }]
  /* bahan yang dipakai bersama beberapa bagian tampil di bawah pilihan bagian pertama & labelnya menyebut semua bagian — agar memilih
     "Kayu" di bawah Daun meja tidak diam-diam mengubah badan.
     v10 (no. 203–204): "jadi leg material, leg style, leg variant" dan "samakan juga ke semua yang memiliki material dan variant yang
     kebalik": varian (kayu, logam, batu, warna cat) selalu di bawah bagian yang memakainya — bahan → bentuk → varian — juga bila bagian
     itu ada di Details (top & kaki kabinet, badan meja, kaki divan, pijakan stool). Bagian yang dipilih di langkah sebelumnya atau tanpa
     pilihan (rangka divan platform) menahan varian di tempatnya. Label: "Varian <bagian>".
     CZ_VAR[cat](c) → { varian: [[bagian, [kelompok pemilih] | null, dipakai?], …] } — mengikuti syarat 'when' varian di spec-*.js */
  var WOODISH = /^(wood|veneer)$/;
  var CZ_VP = { kaki: ['kaki', 'leg'], rangka: ['rangka', 'frame'], dudukan: ['dudukan', 'seat'], lengan: ['lengan', 'arm'], sandaran: ['sandaran', 'back'],
    dasar: ['dasar', 'base'], aksen: ['aksen', 'trim'], tambahan: ['tambahan', 'extras'], simpan: ['penyimpanan', 'storage'], pijakan: ['pijakan', 'footrest'],
    putar: ['putar', 'swivel'], top: ['top', 'top'], badan: ['badan', 'body'], muka: ['muka', 'front'], laci: ['laci', 'drawer'], handle: ['handle', 'handle'],
    panel: ['panel dinding', 'wall panel'], roda: ['roda', 'castor'], kaca: ['pintu kaca', 'glass door'], headboard: ['headboard', 'headboard'], tiang: ['tiang', 'post'],
    footboard: ['footboard', 'footboard'], bawah: ['bawah ranjang', 'underneath'] };
  var CZ_VM = { wood: ['kayu', 'wood'], metal: ['logam', 'metal'], stone: ['batu', 'stone'], topStone: ['batu', 'stone'], panel: ['warna cat', 'paint'] };
  var hasA = function (c, k, v) { return Array.isArray(c[k]) && c[k].indexOf(v) >= 0; };
  var CZ_VAR = {
    kursi: function (c) {
      var s = c.sub, lf = XC.legFin ? XC.legFin(c) : null, LEG = ['legFinish', 'leg'];
      return {
        wood: [['kaki', LEG, lf === 'wood'], ['kaki', ['base'], s === 'chaise' && /^(tapered|platform|woodFrame|barFrame)$/.test(c.base)],
          ['rangka', ['frame', 'leg'], s === 'sofa' && /^(woodExposed|woodPlatform)$/.test(c.frame) || /^(dining|stool)$/.test(s) && c.frame !== 'metal'],   // kursi makan: rangka termasuk kaki → sesudah Bentuk kaki
          ['rangka', ['shape'], s === 'armchair' && c.shape === 'woodframe'], ['dasar', ['base'], s === 'armchair' && /^(rocking|pedestal)$/.test(c.base)],
          ['lengan', ['arm'], /^(sofa|armchair)$/.test(s) && /^(wood|woodSide|cane)$/.test(c.arm)],
          ['sandaran', ['back', 'backStyle'], s === 'armchair' && c.back === 'cane' || s === 'stool' && c.backS !== 'none' && /^(rail|spindle|panel)$/.test(c.backStyle)],
          ['dudukan', ['cushion'], s === 'dining' && c.frame === 'metal' && c.cushion === 'none' || s === 'stool' && c.cushion !== 'full'],
          ['dudukan', ['top'], s === 'bench' && c.top === 'wood'], ['simpan', ['storage'], s === 'ottoman' && c.storage === 'insetTray'],
          ['aksen', ['trim'], hasA(c, 'trim', 'woodEnd')], ['tambahan', ['extras'], hasA(c, 'extras', 'console')]],
        metal: [['kaki', LEG, lf === 'metal'], ['kaki', ['base'], s === 'chaise' && /^(pin|barFrame)$/.test(c.base)],
          ['rangka', ['frame', 'leg'], s === 'sofa' && c.frame === 'metal' || /^(dining|stool)$/.test(s) && c.frame !== 'wood'],
          ['dasar', ['base'], s === 'armchair' && /^swivel/.test(c.base || '')],
          ['pijakan', ['footrestFinish', 'footrest'], s === 'stool' && c.footrestFinish === 'metal' && !!c.footrest && c.footrest !== 'none' && c.height !== 'low'],
          ['putar', ['swivel'], s === 'stool' && !!c.swivel && c.swivel !== 'no']]
      };
    },
    meja: function (c) {
      var s = c.sub, W = WOODISH.test(c.topMat || ''), bp = c.body === 'paint';
      return {
        wood: [['top', ['topMat'], W], ['kaki', ['baseMat'], c.baseMat === 'wood'], ['kaki', ['base'], s === 'bar' && c.base === 'slatted'],
          ['badan', ['body'], s === 'counter' && c.form === 'island' && !bp && !W || s === 'desk' && !bp && (c.pedestal !== 'none' || +c.drawers > 0 || c.hutch !== 'none' || c.tower !== 'none') ||
            /^(executive|reception)$/.test(s) && !bp || s === 'vanity' && !bp && !/^(hpl|duco)$/.test(c.topMat || '')],
          ['laci', ['drawers', 'face'], s === 'console' && (+c.drawers > 0 && c.topShape !== 'organic' || c.face !== 'plain')],
          ['muka', ['face'], s === 'reception' && /^(fluted|slats)$/.test(c.face)], ['laci', ['mped'], s === 'office' && c.mped !== 'none' && c.topMat !== 'hpl']],
        stone: [['top', ['topMat'], c.topMat === 'stone'], ['kaki', ['baseMat'], c.baseMat === 'stone'], ['muka', ['face'], c.face === 'stone']],
        panel: [['top', ['topMat'], /^(hpl|duco)$/.test(c.topMat || '')], ['badan', ['body'], bp]],
        metal: [['kaki', ['baseMat'], c.baseMat === 'metal'], ['handle', s === 'office' ? ['mped'] : ['body'], /^(desk|office|executive|reception|vanity)$/.test(s)] /* handle ada di badan & laci */, ['handle', ['drawers', 'face'], s === 'console' && +c.drawers > 0],
          ['handle', ['form'], s === 'counter' && c.form === 'island'], ['pijakan', ['footrest'], /^(counter|bar)$/.test(s) && !!c.footrest && c.footrest !== 'none'],
          ['tambahan', ['extras'], s === 'side' && hasA(c, 'extras', 'lamp')]]
      };
    },
    kabinet: function (c) {
      var lg = c.mount === 'legs', hm = window.XKAB && XKAB.hdMetal ? XKAB.hdMetal(c) : /^(bar|knob)$/.test(c.handle);
      return {
        wood: [['muka', ['finish'], /^(veneer|solid|fluted|cane)$/.test(c.finish)], ['top', ['top'], c.top === 'wood'],   // no. 205: "variant pintu kaca di material buat apa?"
          ['kaki', ['mount', 'leg'], lg && /^(tapered|straight|splay|block)$/.test(c.leg)], ['panel', ['wallPanel'], /^(slat|fluted)$/.test(c.wallPanel)]],
        panel: [['muka', ['finish'], /^(hpl|duco|gloss)$/.test(c.finish)]],
        topStone: [['top', ['top'], c.top === 'stone']],
        metal: [['handle', ['handle'], hm], ['kaki', ['mount', 'leg'], lg && /^(round|hairpin|sled|openFrame)$/.test(c.leg)], ['roda', ['mount'], c.mount === 'castor']]
      };
    },
    divan: function (c) {
      var s = c.sub, LEG = ['legFinish', 'leg'], dl = s === 'daybed' ? c.frame === 'uph' : c.mount === 'legs' && s !== 'headboard';
      return {
        wood: [['rangka', null, s === 'platform'], ['rangka', ['frame'], /^(bunk|loft|daybed)$/.test(s) && c.frame === 'wood' || s === 'kids' && (/^(house|floor|crib)$/.test(c.style) ? c.frame === 'wood' : true)],
          ['rangka', ['style'], s === 'trundle' && c.style === 'wood'], ['headboard', ['headboard'], /^(woodpanel|slat|cane)$/.test(c.headboard)], ['headboard', ['hbW'], c.hbW === 'wall'],
          ['tiang', ['post'], s === 'canopy' && c.post !== 'metal'], ['footboard', ['foot'], s === 'canopy' && c.foot === 'low'], ['bawah', ['below'], s === 'loft' && /^(desk|wardrobe)$/.test(c.below)],
          ['kaki', LEG, dl && c.legFinish === 'wood' && !/^(round|plinth)$/.test(c.leg)], ['tambahan', ['extras'], hasA(c, 'extras', 'nightstand') || hasA(c, 'extras', 'bench')]],
        panel: [['rangka', ['frame'], c.frame === 'painted']],
        metal: [['rangka', ['frame'], /^(bunk|loft|daybed)$/.test(s) && c.frame === 'metal'], ['tiang', ['post'], s === 'canopy' && c.post === 'metal'],
          ['kaki', LEG, dl && (c.leg === 'round' || c.legFinish === 'metal' && c.leg !== 'plinth')]]
      };
    }
  };
  /* varian dipindah ke langkah paling awal yang memuat bagian pemakainya, tepat sesudah kelompok terakhir semua bagian pemakai di
     langkah itu (bahan semua bagian dulu, baru varian: Material top → Material kaki → Varian top & kaki) */
  function czVarPlace(P) {
    var fn = CZ_VAR[cz.cat]; if (!fn) return;
    var U = fn(cz), vis = {}, seq = [], nMat = P.material.length, made = [];
    XC.groups(cz).forEach(function (g) { vis[g.id] = 1; });
    P.material.concat(P.detail).forEach(function (cl) { seq.push(cl); });
    var find = function (id) { for (var i = 0; i < seq.length; i++) for (var j = 0; j < seq[i].groups.length; j++) if (seq[i].groups[j].id === id) return [i, j]; return null; };
    var lt = function (a, b) { return a[0] < b[0] || a[0] === b[0] && a[1] < b[1]; };
    Object.keys(U).forEach(function (vid) {
      var where = null;
      ['bentuk', 'material', 'detail'].forEach(function (st) { P[st].forEach(function (cl) { cl.groups.forEach(function (g, gi) { if (g.id === vid) where = [cl, gi]; }); }); });
      if (!where) return;
      var parts = [], keep = false, pos = [];
      U[vid].forEach(function (u) {
        if (!u[2]) return;
        if (u[1] && !u[1].some(function (id) { return vis[id]; })) return;   // pemilihnya tidak tampil → bukan pemakai
        if (parts.indexOf(u[0]) < 0) parts.push(u[0]);
        if (!u[1]) { keep = true; return; }
        var p = null, pid = null;
        u[1].forEach(function (id) { var q = find(id); if (q && (!p || lt(p, q))) { p = q; pid = id; } });
        if (!p) { keep = true; return; }   // dipilih di langkah sebelumnya (Bentuk)
        pos.push([p, pid]);
      });
      var inMat = pos.some(function (q) { return q[0][0] < nMat; }), home = null, homeId = null;
      pos.forEach(function (q) { if ((!inMat || q[0][0] < nMat) && (!home || lt(home, q[0]))) { home = q[0]; homeId = q[1]; } });
      if (!parts.length) return;
      var g2 = Object.create(where[0].groups[where[1]]); g2.varP = parts; g2._var = 1; made.push(g2);
      if (!home || keep && !inMat) { where[0].groups[where[1]] = g2; return; }   // tetap di tempat (label saja)
      where[0].groups.splice(where[1], 1);
      var h = find(homeId), cl = seq[h[0]], at = h[1] + 1;
      while (cl.groups[at] && cl.groups[at]._var) at++;
      cl.groups.splice(at, 0, g2);
    });
    // dua varian untuk bagian yang sama (mis. rangka kayu + besi) → nama bahan ikut di label
    made.forEach(function (g) { g.varDup = made.some(function (o) { return o !== g && o.varP.join() === g.varP.join(); }); });
  }
  function czVarLab(gr) {
    var en = I18N && I18N.lang() === 'en', p = gr.varP.map(function (k) { return (CZ_VP[k] || [k, k])[en ? 1 : 0]; });
    var j = p.length > 1 ? p.slice(0, -1).join(', ') + ' & ' + p[p.length - 1] : p[0], m = gr.varDup && CZ_VM[gr.id] ? ' · ' + CZ_VM[gr.id][en ? 1 : 0] : '';
    return en ? j.charAt(0).toUpperCase() + j.slice(1) + ' variant' + m : 'Varian ' + j + m;
  }
  // gugus kosong dibuang, gugus berurutan dengan judul sama digabung (dulu: dua judul "Kaki, rangka & base" berurutan di stool)
  function czTidy(list) {
    var out = [];
    list.forEach(function (cl) {
      if (!cl.groups.length) return;
      var last = out[out.length - 1], t = cl.title && cl.title[0];
      if (last && (last.title && last.title[0]) === t) last.groups = last.groups.concat(cl.groups); else out.push({ title: cl.title, groups: cl.groups.slice() });
    });
    return out;
  }
  function czPresetGroups() { return XC.groups(cz).filter(function (g) { return g.preset && g.type !== 'range'; }); }
  function planOf(step) {
    if (step === 'jenis') return [{ title: null, groups: jenisGroups() }];
    var presets = czPresetGroups(), pIds = presets.map(function (g) { return g.id; });
    var out0 = planOf0(step).map(function (cl) { return { title: cl.title, groups: cl.groups.filter(function (g) { return pIds.indexOf(g.id) < 0; }) }; }).filter(function (cl) { return cl.groups.length; });
    // preset yang mengubah ukuran (kapasitas, tinggi meja, model gantung) → paling atas langkah Ukuran, sebelum slider
    if (step === 'ukuran' && presets.length) out0.unshift({ title: ['Mulai dari ukuran standar', 'Start from a standard size'], groups: presets });
    return out0;
  }
  /* C100 (pemilik): pilihan utama tampil dulu — jenis, ukuran, bentuk, kain/warna, kaki. Pilihan lain dari Bentuk, Material
     & Detail dikumpulkan di langkah Detail sebagai "Detail lanjutan" yang terlipat (dibuka dengan satu klik). */
  var CZ_MAIN = {
    kursi: ['shape', 'form', 'seats', 'height', 'arm', 'armStyle', 'back', 'backStyle', 'backrest', 'backS', 'uph', 'color', 'legFinish', 'wood', 'metal', 'leg', 'base'],
    meja: ['seats', 'topShape', 'base', 'legStyle', 'topMat', 'wood', 'stone', 'panel', 'baseMat', 'metal'],
    kabinet: ['layout', 'doorStyle', 'doorType', 'doors', 'finish', 'wood', 'panel'],
    divan: ['headboard', 'uph', 'color', 'wood', 'frame']   // no. 204: Material rangka (bunk, loft, kids, daybed) di langkah Material, sebelum variannya
  };
  var czAdvOpen = false, czSumAll = false;   // czSumAll: Summary ponsel menampilkan semua baris (no. 202)
  function czMain(g) { var m = CZ_MAIN[cz.cat]; return !m || m.indexOf(g.id) >= 0 || (g.id === 'frame' && g.step === 'material'); }   // frame di Material = rangka kayu/besi kursi makan
  function czPlan(step) {
    if (!/^(bentuk|material|detail)$/.test(step) || !CZ_MAIN[cz.cat]) return planOf(step);
    var part = function (st, main) { return planOf(st).map(function (cl) { return { title: cl.title, groups: cl.groups.filter(function (g) { return czMain(g) === main; }) }; }).filter(function (cl) { return cl.groups.length; }); };
    var P = cz.cat === 'kabinet' ? { bentuk: planOf('bentuk'), material: planOf('material'), detail: planOf('detail') }   // no. 205: "lihat urutan masing2 section, seharusnya rapih dan sesuai alur"
      : { bentuk: part('bentuk', true), material: part('material', true).concat(part('detail', true)), detail: part('bentuk', false).concat(part('material', false), part('detail', false)) };
    czVarPlace(P);   // v10 (no. 204)
    return czTidy(P[step]);
  }
  function planOf0(step) {
    var catDef = XC.CATS.filter(function (x) { return x.id === cz.cat; })[0] || {}, plan = catDef.plan || CZ_PLAN[cz.cat], all = XC.groups(cz), used = {}, out = [];   // spec-*.js boleh membawa plan sendiri
    if (!plan) return [{ title: null, groups: XC.groups(cz, step) }];
    var byId = {}; all.forEach(function (g) { byId[g.id] = g; });
    plan.forEach(function (st) {
      st.slice(1).forEach(function (cl) { cl[1].forEach(function (id) { if (byId[id]) (used[id] = used[id] || []).push(st[0]); }); });
    });
    plan.forEach(function (st) {
      if (st[0] !== step) return;
      st.slice(1).forEach(function (cl) {
        var gs = cl[1].map(function (id) { return byId[id]; }).filter(function (g) { return g && (used[g.id].length < 2 || g.step === step); });   // id di dua langkah (mis. frame) → ikut step aslinya
        if (gs.length) out.push({ title: cl[0], groups: gs });
      });
    });
    var rest = all.filter(function (g) { return !used[g.id] && g.step === step; });
    if (rest.length) out.push({ title: out.length ? ['Lainnya', 'Other'] : null, groups: rest });
    if (out.length < 2) out.forEach(function (o) { o.title = null; });
    return out;
  }
  function findGroup(id) { var all = jenisGroups().concat(XC.groups(cz)); for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i]; return null; }
  // nilai kelompok jenis dibaca dari cz.cat / cz.sub
  var _get = function (gr) { return gr.id === '_cat' ? cz.cat : gr.id === '_sub' ? cz.sub : cz[gr.id]; };
  function czSections(box2) {
    return XC.STEPS.map(function (st, i) {
      var inner;
      if (st.id === 'kirim') {
        var rows = XC.summary(cz, L).slice(1);
        var lead = CZ_LEAD[cz.cat] || CZ_LEAD.kursi;
        // v10 ponsel (no. 202): "estimate brakedown itu tampilan pertama di summary. lalu ada divider, lalu sumary detail, hanya utama saja.
        // dan ada tombol panah bawah untuk buka full rincian yang lebih banyak full" — laptop tetap seperti v5 (semua baris, tanpa rincian di atas)
        var isMain = function (r) { var g = r[2]; return !!g && (g.step === 'ukuran' ? /^(w|d|h|ret|dia|mattress|hbH)$/.test(g.id) : czMain(g)); };
        var kvRow = function (r, main) { var c = main ? '' : ' class="is-more"'; return '<dt' + c + '>' + esc(r[0]) + '</dt><dd' + c + '>' + esc(r[1]) + '</dd>'; };
        inner = '<div class="cz-bdx"><p class="cz__sub">' + T('Estimasi · rincian') + '</p>' + czBdHtml() + '</div>' +
          '<p class="cz__sub cz-spec">' + T('Spesifikasi') + '</p>' +
          '<dl class="kv cz__sum' + (czSumAll ? ' is-all' : '') + '" id="czSum">' + rows.map(function (r) { return kvRow(r, isMain(r)); }).join('') +
          kvRow([T('Estimasi produksi'), T('{a}–{b} hari kerja', { a: lead[0], b: lead[1] })], true) + kvRow([T('Garansi'), warTxt(cz.cat === 'kursi' && cz.sub === 'sofa' ? 'sofa' : null)], false) + '</dl>' +
          '<button type="button" class="vmore cz-sumall" data-cz-sumall aria-expanded="' + czSumAll + '" aria-controls="czSum"><span>' + T(czSumAll ? 'Lebih sedikit' : 'Rincian lengkap') + '</span><svg aria-hidden="true"><use href="#i-arrow"/></svg></button>' +
          '<div class="row cz__qty"><span>' + T('Jumlah unit') + '</span><div class="stepper"><button type="button" data-czq="-1" aria-label="' + T('Kurangi') + '"><svg><use href="#i-minus"/></svg></button><span>' + (cz.qty || 1) + '</span><button type="button" data-czq="1" aria-label="' + T('Tambah') + '"><svg><use href="#i-plus"/></svg></button></div></div>' +
          '<div class="co-total" style="margin-bottom:16px"><button type="button" class="cz__price" data-breakdown><em>' + T('Estimasi · rincian') + '</em><b>' + rupiah(czUnit()) + '</b></button><span class="note">' + T('Harga final, ongkir & waktu produksi dikonfirmasi tim lewat penawaran') + '</span></div>' +
          '<button class="btn btn--gold btn--full" type="button" data-cz-quote><svg><use href="#i-wa"/></svg><span>' + T('Minta penawaran') + '</span></button>' +
          '<button class="btn btn--line btn--full" style="margin-top:10px" type="button" data-cz-pdf><svg><use href="#i-ruler"/></svg><span>' + T('Ekspor PDF') + '</span></button>';
      } else if (cz.cat === 'kabinet' && st.id === 'ukuran' && window.XKAB) {   // no. 205: "di bawah 02 ukuran, seharusnya langsung tampilkan layout cabinet"
        czPrev = []; var lg0 = XC.groups(cz).filter(function (g) { return g.type === 'layout'; })[0];
        inner = lg0 ? czLayEd(lg0) : '';
      } else {
        var pl = czPlan(st.id), en = I18N && I18N.lang() === 'en', adv = st.id === 'detail' && !!CZ_MAIN[cz.cat] && cz.cat !== 'kabinet'; czPrev = [];
        var nAdv = adv ? pl.reduce(function (n, cl) { return n + cl.groups.length; }, 0) : 0, aOpen = czAdvOpen || !!(window.X10UI && X10UI.czAll && X10UI.czAll());   // v10 ponsel (no. 200): "more detail extra" selalu terbuka
        inner = adv && nAdv && !aOpen ? '' : pl.length ? pl.map(function (cl) {
          var tt = cl.title && cl.title[en ? 1 : 0], nrm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
          if (tt && cl.groups.length === 1) { var a = nrm(tt), b = nrm(L(cl.groups[0])); if (a === b) tt = null; }   // judul = label satu-satunya grup
          return (tt ? '<p class="cz__sub">' + esc(tt) + '</p>' : '') + cl.groups.map(function (gr) {
            if (gr.id === '_cat' || gr.id === '_sub') { var save = cz[gr.id]; cz[gr.id] = _get(gr); var h = czGroup(gr, box2); if (save === undefined) delete cz[gr.id]; else cz[gr.id] = save; return h; }
            if (cz.cat === 'kabinet' && gr.id === 'handle') { czPrev.push(gr); return kxHandleEd(gr); }   // handle per kolom
            if (cz.cat === 'kabinet' && gr.id === 'interior') { czPrev.push(gr); return kxAccEd(gr, box2); }   // aksesori per kolom + aksesori kabinet
            if (box2 && gr.type === 'range' && gr.step === 'ukuran') { if (czDimsGroups()[0] !== gr) return ''; czPrev.push(gr); return czRow('@dims', czDimsTitle(), czDimsText()); }   // L/D/T di Detail box
            var h2 = czGroup(gr, box2); czPrev.push(gr); return h2;
          }).join('');
        }).join('') : '<p class="note">' + T('Tidak ada pilihan tambahan untuk jenis ini.') + '</p>';
        if (adv && nAdv) inner = '<button type="button" class="cz-row cz-adv' + (aOpen ? ' is-open' : '') + '" data-adv aria-expanded="' + aOpen + '"><span>' + T('Detail lanjutan') + '</span><b>' + (aOpen ? T('Tutup') : T('{n} pilihan', { n: nAdv })) + '</b><svg><use href="#i-arrow"/></svg></button>' + inner;
      }
      // v10 (no. 201): "di ujung kanan ada tombol next untuk pindah ke material (next tab)"; (no. 202): "ada tombol back di samping tombol next."
      // dan "quantity ada di lokasi tombol next di tab lain" (langkah terakhir). Tampil hanya di ponsel (x10.css).
      var pv = XC.STEPS[i - 1], nx = XC.STEPS[i + 1], nxL = I18N && I18N.lang() === 'en' ? T('Berikutnya') : 'Lanjut';   // Indonesia: label pendek supaya Back · Next muat satu baris dari 360 px
      var bkB = pv ? '<button type="button" class="cz-nb" data-cz-back="' + pv.id + '" aria-label="' + esc(T('Kembali') + ': ' + L(pv)) + '"><svg aria-hidden="true"><use href="#i-back"/></svg><span>' + esc(T('Kembali')) + '</span></button>' : '';
      var nxB = nx ? '<button type="button" class="cz-nb cz-next" data-cz-next="' + nx.id + '" aria-label="' + esc(nxL + ': ' + L(nx)) + '"><span>' + esc(nxL) + '</span><svg aria-hidden="true"><use href="#i-arrow"/></svg></button>'
        : st.id === 'kirim' ? '<span class="stepper cz-qty" role="group" aria-label="' + T('Jumlah unit') + '"><button type="button" data-czq="-1" aria-label="' + T('Kurangi') + '"><svg><use href="#i-minus"/></svg></button><span>' + (cz.qty || 1) + '</span><button type="button" data-czq="1" aria-label="' + T('Tambah') + '"><svg><use href="#i-plus"/></svg></button></span>' : '';
      return '<section class="cz__sec" data-sec="' + st.id + '" id="cz-' + st.id + '"><div class="cz__h"><i><span>' + String(i + 1).padStart(2, '0') + '</span></i><span class="cz__t">' + esc(L(st)) + '</span>' + (bkB || nxB ? '<span class="cz-nav">' + bkB + nxB + '</span>' : '') + '</div>' + inner + '</section>';
    }).join('');
  }
  /* 27 Okt (pemilik): "pada customize, smua tiba2 pop" — panel tidak lagi diganti innerHTML (kartu dibuat ulang → transisi pilihan
     tidak pernah jalan, gambar garis berkedip). Simpul yang sama dipertahankan & hanya atribut/teksnya diubah; grup pilihan yang baru
     muncul (mis. Sisi return) membuka, yang hilang menutup. Kartu di dalamnya masuk kiri → kanan, naik dari bawah. */
  var MKEYS = ['data-g', 'data-sec', 'data-v', 'data-pick', 'data-tab', 'id'];
  function mKey(n) { if (n.nodeType !== 1) return null; for (var i = 0; i < MKEYS.length; i++) { var v = n.getAttribute(MKEYS[i]); if (v != null) return n.tagName + MKEYS[i] + '=' + v; } return null; }
  function mAttrs(a, b) {
    for (var i = a.attributes.length - 1; i >= 0; i--) { var n = a.attributes[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
    for (var j = 0; j < b.attributes.length; j++) { var at = b.attributes[j]; if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value); }
    if (a.getAnimations && a.classList.contains('cz-g') && a.getAnimations().length) a.classList.add('is-mph');   // grup yang sedang membuka tetap terpotong rapi
    if (a.tagName === 'INPUT' && a.value !== b.getAttribute('value') && b.hasAttribute('value') && document.activeElement !== a) a.value = b.getAttribute('value');
  }
  function mKids(a, b, fx) {
    var olds = [].filter.call(a.childNodes, function (n) { return !(n.nodeType === 1 && n.hasAttribute('data-leaving')); }), news = [].slice.call(b.childNodes);
    var byKey = {}, used = [];
    olds.forEach(function (n) { var k = mKey(n); if (k && !byKey[k]) byKey[k] = n; });
    var out = news.map(function (nb) {
      var k = mKey(nb), na = k ? byKey[k] : null;
      if (na && (used.indexOf(na) >= 0 || na.tagName !== nb.tagName)) na = null;
      if (!na && !k) for (var i = 0; i < olds.length; i++) { var o = olds[i]; if (used.indexOf(o) < 0 && !mKey(o) && o.nodeType === nb.nodeType && o.nodeName === nb.nodeName) { na = o; break; } }
      if (!na) { if (fx && nb.nodeType === 1 && nb.hasAttribute('data-g')) fx.enter.push(nb); return nb; }
      used.push(na);
      if (na.nodeType !== 1) { if (na.nodeValue !== nb.nodeValue) na.nodeValue = nb.nodeValue; return na; }
      if (na.isEqualNode(nb)) return na;
      if (na instanceof SVGElement) { used.splice(used.indexOf(na), 1); return nb; }   // gambar garis: ganti utuh (simpul lama dibuang di bawah)
      mAttrs(na, nb); mKids(na, nb, fx); return na;
    });
    olds.forEach(function (o) { if (used.indexOf(o) < 0) { if (fx && o.nodeType === 1 && o.hasAttribute('data-g')) { fx.leave.push(o); o.setAttribute('data-leaving', ''); } else a.removeChild(o); } });
    // susun sesuai urutan baru; simpul yang sedang menutup tetap di tempatnya (sebelum tetangga berikutnya)
    var ref = a.firstChild;
    out.forEach(function (n) { while (ref && ref.nodeType === 1 && ref.hasAttribute('data-leaving')) ref = ref.nextSibling; if (n !== ref) a.insertBefore(n, ref); else ref = ref.nextSibling; });
  }
  var MPH_E = 'cubic-bezier(.22, 1, .36, 1)';   // = --ease
  function mGroupFx(el, open) {
    var cs = getComputedStyle(el), h = el.offsetHeight, pt = cs.paddingTop, pb = cs.paddingBottom, cards = $$('.cz-o, .rng, .cz-row', el);
    var shut = { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 }, full = { height: h + 'px', paddingTop: pt, paddingBottom: pb, opacity: 1 };
    el.classList.add('is-mph');
    var an = el.animate(open ? [shut, full] : [full, shut], { duration: open ? 260 : 200, easing: MPH_E, fill: open ? 'none' : 'forwards' });
    if (open) {   // C105: kiri → kanan per kolom, tiap kolom dari bawah ke atas; tidak ada kartu yang menyusul bersamaan (langkah dipadatkan bila banyak)
      var pos = cards.map(function (c) { return { c: c, x: Math.round(c.offsetLeft), y: c.offsetTop }; }).sort(function (p, q) { return p.x - q.x || q.y - p.y; }), step = Math.min(30, 240 / Math.max(1, pos.length));
      pos.forEach(function (p, k) { p.c.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: 40 + k * step, easing: MPH_E, fill: 'backwards' }); });
    }
    var done = function () { clearTimeout(tm); an.onfinish = an.oncancel = null; if (open) el.classList.remove('is-mph'); else if (el.parentNode) el.parentNode.removeChild(el); }, tm = setTimeout(done, 700);   // cadangan: tab di latar tidak menggambar frame → event animasi tertunda
    an.onfinish = an.oncancel = done;
  }
  function domMorph(live, html, anim) {
    var tpl = document.createElement(live.tagName); tpl.innerHTML = html;
    var first = !live.firstChild, fx = anim && !first && !REDUCED ? { enter: [], leave: [] } : null;
    mKids(live, tpl, fx);
    if (!fx) return;
    if (fx.enter.length + fx.leave.length > 4) {   // ganti kategori / sub: banyak grup berubah → seluruh isi masuk pelan, bukan buka-tutup satu per satu
      fx.leave.forEach(function (n) { n.parentNode.removeChild(n); });
      var ens = fx.enter.slice().reverse(), st2 = Math.min(40, 320 / Math.max(1, ens.length));   // C105: satu per satu dari bawah ke atas, bukan serentak
      ens.forEach(function (n, i) { n.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * st2, easing: MPH_E, fill: 'backwards' }); });
      return;
    }
    fx.enter.forEach(function (n) { mGroupFx(n, true); });
    fx.leave.forEach(function (n) { mGroupFx(n, false); });
  }
  function czRender(keepScroll) {
    var sc = $('#czScroll'), top = sc.scrollTop, base = $('#czBase'), lay = czLayout(), box2 = lay !== 'box1';
    if (czPick === '@col') czPick = null;   // no. 205: isi kolom kabinet ada di langkah Ukuran (dulu di Detail box)
    html.classList.toggle('cz-box2', box2); html.classList.toggle('cz-box3', lay === 'box3');
    base.hidden = !czBase;
    base.innerHTML = czBase ? '<div class="cz__from"><p class="eyebrow">' + T('Custom dari') + '</p><b>' + esc(czBase.name) + '</b><span>' + esc(czBase.type) + '</span></div>' +
      '<div class="seg seg--sm"><button type="button" data-view="design" class="' + (czView === 'design' ? 'is-on' : '') + '">' + T('Rancangan 3D') + '</button><button type="button" data-view="product" class="' + (czView === 'product' ? 'is-on' : '') + '">' + T('Produk asli') + '</button></div>' +
      '<button class="cz__fresh" type="button" data-czfresh>' + T('Mulai dari nol') + '</button>' : '';
    var TAB_S = {};   // C99: nama tab = nama bagian (dulu Finish/Total berbeda dari judul Material/Ringkasan)
    domMorph($('#czTabs'), XC.STEPS.map(function (st, i) { var sh = TAB_S[st.id], en = I18N && I18N.lang() === 'en'; return '<button type="button" data-tab="' + st.id + '" title="' + esc(L(st)) + '"><i>' + String(i + 1).padStart(2, '0') + '</i><span>' + esc(sh ? sh[en ? 1 : 0] : L(st)) + '</span></button>'; }).join('') + '<i class="cz-ind" id="czInd" aria-hidden="true"></i>');   // C106: satu garis penanda
    czFoot(); czUnit0 = null; czBD = null;
    domMorph($('#czBody'), czSections(box2), keepScroll);
    sc.scrollTop = keepScroll ? top : 0;
    czLazy($('#czBody'));
    czSpy();
    if (box2 && czPick && (czPick === '@dims' || czPick === '@col' || findGroup(czPick) && (CZ_SPECIAL[czPick] || XC.opts(findGroup(czPick), cz).length > 4))) czPickerFill(); else czPickerClose(true);
    czDetail();
    if (window.X10UI && X10UI.czAfter) X10UI.czAfter();   // v10 ponsel: halaman langkah + kelompok terbuka
    czSvgFit($('#czBody'));   // no. 207: setelah halaman langkah tampil
    czRAll($('#czBody'));     // no. 209: ikon yang kotaknya berubah ukuran digambar ulang
    kxPinTop();
  }
  // tab aktif mengikuti gulir
  function czSpy() {
    var sc = $('#czScroll'), y = sc.scrollTop + $('#czTabs').offsetHeight + 40, on = 'jenis';
    $$('.cz__sec', sc).forEach(function (s) { if (s.offsetTop <= y) on = s.dataset.sec; });
    if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) on = 'kirim';
    var xpg = window.X10UI && X10UI.czPage ? X10UI.czPage() : null; if (xpg) on = xpg;   // v10 ponsel (pemilik 21 Des): satu langkah per halaman
    $$('#czTabs [data-tab]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.tab === on); b.classList.toggle('is-done', !!czTouched[b.dataset.tab]); });
    var ab = $('#czTabs [data-tab="' + on + '"]'), ind = $('#czInd');   // C106: garis penanda bergeser ke tab aktif (transform saja)
    if (ab && ind && ab.offsetWidth) { var w = ab.offsetWidth * .72; ind.style.transform = 'translateX(' + (ab.offsetLeft + (ab.offsetWidth - w) / 2).toFixed(1) + 'px) scaleX(' + w.toFixed(1) + ')'; ind.classList.add('is-on'); }
  }
  var czTouched = {};   // langkah yang sudah diubah pengguna (tanda di tab)
  function czTouch(id) { var gr = findGroup(id); var st = id === '_cat' || id === '_sub' ? 'jenis' : gr && (czPresetGroups().indexOf(gr) >= 0 ? 'ukuran' : gr.step); if (!st) return; czTouched[st] = 1; }
  $('#czScroll').addEventListener('scroll', function () { if (current === 'customize') czSpy(); }, { passive: true });
  $('#czTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]'); if (!b) return;
    if (window.X10UI && X10UI.czPage && X10UI.czPage()) { X10UI.czTo(b.dataset.tab); return; }   // v10 ponsel: tab = maju / mundur langkah
    var sc = $('#czScroll'), sec = $('#cz-' + b.dataset.tab);
    if (sec) sc.scrollTo({ top: sec.offsetTop - $('#czTabs').offsetHeight - 6, behavior: REDUCED ? 'auto' : 'smooth' });
  });

  /* ---------- Box 2: kotak pilihan kiri */
  var picker = $('#czPicker');
  var CZ_SPECIAL = { '@dims': 1, '@col': 1, '_sub': 1 };   // selalu di Detail box (tidak bergantung jumlah pilihan)
  function czPickerFill() {
    if (czPick === '@dims' || czPick === '@col') {
      var dg = czPick === '@dims', lay = (XC.groups(cz).filter(function (g) { return g.type === 'layout'; })[0]);
      if (!dg && !lay) return czPickerClose();
      $('#czPickE').textContent = T('Pilih') + ' · ' + L(XC.STEPS.filter(function (s0) { return s0.id === (dg ? 'ukuran' : 'bentuk'); })[0]);
      $('#czPickT').textContent = dg ? czDimsTitle() : L({ l: 'Isi kolom ' + (czCol + 1), en: 'Column ' + (czCol + 1) + ' content' });
      var grid = $('#czPickGrid'); grid.dataset.g = czPick; grid.removeAttribute('data-multi'); czUnit0 = null; czBD = null;
      grid.innerHTML = dg ? czDimsGroups().map(function (g) { return czGroup(g, false); }).join('') : czLayEd(lay, false, 'col');
      grid.classList.add('cz-pick--free'); czLazy(grid);
      if (!picker.classList.contains('is-on')) { picker.classList.add('is-on'); picker.setAttribute('aria-hidden', 'false'); insets(); }
      return;
    }
    $('#czPickGrid').classList.remove('cz-pick--free');
    var gr = findGroup(czPick); if (!gr) return czPickerClose();
    var multi = gr.type === 'multi', val = _get(gr), sec = XC.STEPS.filter(function (s) { return gr.step ? s.id === gr.step : s.id === 'jenis'; })[0];
    $('#czPickE').textContent = T('Pilih') + (sec ? ' · ' + L(sec) : '');
    $('#czPickT').textContent = L(gr);
    var grid = $('#czPickGrid');
    grid.dataset.g = gr.id; if (multi) grid.setAttribute('data-multi', ''); else grid.removeAttribute('data-multi');
    czUnit0 = null; czBD = null;
    grid.innerHTML = XC.opts(gr, cz).map(function (x) { return cell(gr, x, multi ? (val || []).indexOf(x.id) >= 0 : x.id === val, multi); }).join('');
    czLazy(grid);
    if (!picker.classList.contains('is-on')) { picker.classList.add('is-on'); picker.setAttribute('aria-hidden', 'false'); insets(); }
  }
  // C99: pindah lebar desktop ↔ ponsel tanpa muat ulang — tata letak kotak pilihan (box1/2/3) dihitung ulang, kotak yang terbuka ditutup
  addEventListener('resize', function () { if (current === 'customize') kxPinTop(); });
  document.addEventListener('x10:czpage', function () { if (current === 'customize') { kxPinTop(); czSvgFit($('#czBody')); czRAll($('#czBody')); } });   // ponsel: pindah langkah
  // no. 207: ponsel ↔ laptop tanpa render ulang → gambar garis kotak diukur ulang / dikembalikan
  new MutationObserver(function () {
    if (czSvgPh !== null && html.classList.contains('x-czm') !== czSvgPh) {
      czSvgFit(document);
      if (html.classList.contains('x-czm')) $$('.cz-grid > .cz-card .cz-card__m.is-m:not(.is-r)').forEach(function (el) { czRend(el); });   // no. 209: laptop → ponsel
      else czRBack(document);
    }
  }).observe(html, { attributes: true, attributeFilter: ['class'] });
  var czRT = 0; addEventListener('resize', function () { clearTimeout(czRT); czRT = setTimeout(function () { czRAll(document); }, 160); });   // no. 209: putar layar / zoom → gambar ulang
  addEventListener('resize', function () { if (current === 'customize' && (html.classList.contains('cz-box2') !== (czLayout() !== 'box1') || html.classList.contains('cz-box3') !== (czLayout() === 'box3'))) { czPickerClose(true); czRender(true); } });
  function czPickerClose(silent) {
    if (!picker.classList.contains('is-on')) { czPick = silent ? czPick : null; return; }
    picker.classList.remove('is-on'); picker.setAttribute('aria-hidden', 'true');
    if (!silent) { czPick = null; $$('.cz-row, .cz-more').forEach(function (r) { r.classList.remove('is-on'); }); }
    insets();
  }
  picker.addEventListener('click', function (e) {
    if (e.target.closest('[data-pick-close]')) { czPickerClose(); return; }
    var lb = e.target.closest('[data-lay]'); if (lb) { if (!lb.disabled) czLayClick(lb); return; }   // isi kolom kabinet
    var b = e.target.closest('[data-v]'); if (!b) return;
    var g = b.closest('#czPickGrid [data-g]:not(#czPickGrid)') || $('#czPickGrid'); czChoose(g, b.dataset.v);
  });
  picker.addEventListener('input', czRangeInput);
  picker.addEventListener('change', czRangeChange);

  (function () {   // kotak samping hanya menutup saat klik di LUAR kotak (di mana saja; seret 3D / gulir tidak dihitung)
    var d0 = null;
    document.addEventListener('pointerdown', function (e) { d0 = picker.classList.contains('is-on') && !picker.contains(e.target) ? { x: e.clientX, y: e.clientY, t: e.target } : null; }, true);
    document.addEventListener('pointerup', function (e) {
      var d = d0; d0 = null; if (!d || !picker.classList.contains('is-on')) return;
      if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) >= 7) return;
      // tombol yang membuka / mengganti isi kotak (baris ringkas, Lihat semua, kartu Kategori, kolom kabinet) diurus klik-nya sendiri
      if (d.t.closest && d.t.closest('[data-pick], #czBody [data-g="_cat"] [data-v], .kx-col, [data-lay]')) return;
      czPickerClose();
    }, true);
  })();
  /* ---------- memilih */
  /* ---------- URUNGKAN di Customize (Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y, klik kanan, tombol di notifikasi) */
  var czHist = { u: [], r: [] };
  function czMark() { var s = JSON.stringify(cz); if (czHist.u[czHist.u.length - 1] !== s) { czHist.u.push(s); if (czHist.u.length > 80) czHist.u.shift(); } czHist.r = []; }
  function czStep(back) {
    var from = back ? czHist.u : czHist.r, to = back ? czHist.r : czHist.u; if (!from.length) return false;
    to.push(JSON.stringify(cz)); cz = XC.normalize(JSON.parse(from.pop())); czSave(); czRender(true); czStage(); return true;
  }
  var czUndoAct = function () { return { t: T('Urungkan'), fn: function () { if (czStep(true)) notice(T('Diurungkan')); } }; };
  // rancangan sudah diubah dari bawaannya? (untuk peringatan saat ganti jenis)
  function czSame(a, b) {   // CZ-H7: sama secara isi (urutan kunci tidak berpengaruh; dulu JSON string → "Kategori diganti" bisa muncul keliru)
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a == b && String(a) === String(b);
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    var ka = Object.keys(a).filter(function (k) { return a[k] !== undefined; }), kb = Object.keys(b).filter(function (k) { return b[k] !== undefined; });
    return ka.length === kb.length && ka.every(function (k) { return czSame(a[k], b[k]); });
  }
  function czEdited(c) { try { var d = XC.defaults(c.cat, c.sub), a = JSON.parse(JSON.stringify(c)); delete a.qty; delete d.qty; return !czSame(XC.normalize(a), XC.normalize(d)); } catch (e) { return true; } }
  function czChoose(g, v) {
    var id = g.dataset.g;
    if (id === '_cat' || id === '_sub') {
      if ((id === '_cat' ? cz.cat : cz.sub) === v) {   // kategori aktif diklik lagi → kotak Sub-kategori terbuka
        if (id === '_cat' && czLayout() !== 'box1') { czPick = '_sub'; czPickerFill(); }
        return;
      }
      var had = czEdited(cz); czMark(); czTouched = { jenis: 1 };
      if (id === '_cat') { var c0 = XC.CATS.filter(function (c) { return c.id === v; })[0]; if (czLayout() !== 'box1') czPick = '_sub'; czReset(XC.defaults(c0.id, c0.subs[0].id), true); }
      else czReset(XC.defaults(cz.cat, v), true);
      if (had) notice(T('Kategori diganti — rancangan sebelumnya bisa dikembalikan'), czUndoAct());
      return;
    }
    if (cz.cat === 'kabinet' && id === 'wallType' && window.XKAB) { kxWallType(v, g); return; }   // no. 206: notifikasi 3 tombol bila ukuran berubah
    czMark(); czTouch(id);
    var gp = findGroup(id), before = gp && gp.preset ? Object.keys(gp.preset).map(function (d) { return cz[d]; }).join() : null;
    if (g.hasAttribute('data-multi')) { var arr = (cz[id] || []).slice(), i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); XC.apply(cz, id, arr); }
    else XC.apply(cz, id, v);
    if (gp && cz.cat !== 'kabinet' && czLayout() !== 'box1' && gp.type !== 'range' && (gp.preset || gp.step === 'ukuran') && czDimsGroups().length) czPick = '@dims';   // pilih ukuran → L/D/T di Detail box
    if (before != null && Object.keys(gp.preset).map(function (d) { return cz[d]; }).join() !== before) notice(T('Ukuran disesuaikan ke {x}', { x: selText(gp) }), czUndoAct());
    if (czBase && czView === 'product') czView = 'design';
    var sc = $('#czScroll'), anc = g.closest && g.closest('[data-g]') && sc.contains(g) ? g.closest('[data-g]') : null, y0 = anc ? anc.getBoundingClientRect().top : 0;
    czSave(); czRender(true); czStage();
    if (anc) czHold(sc, id, y0);
  }
  /* kelompok yang dipilih tetap di tempatnya di bawah jari selama kelompok di atasnya menutup / membuka (mGroupFx 200–260 ms, cadangan 700 ms).
     v10 (no. 204): dulu hanya disetel sekali sebelum animasi → memilih Footrest None menggeser kelompok 157 px ke atas. Berhenti bila pengguna menggulir */
  function czHold(sc, id, y0) {
    var t0 = performance.now(), off = false, stop = function () { off = true; }, fix = function () { var a2 = !off && sc.querySelector('[data-g="' + id + '"]'); if (a2) { var d = a2.getBoundingClientRect().top - y0; if (Math.abs(d) > .5) sc.scrollTop += d; } };
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (ev) { sc.addEventListener(ev, stop, { once: true, passive: true }); });
    fix(); (function loop() { if (off) return; fix(); if (performance.now() - t0 < 800) requestAnimationFrame(loop); })();
    var ans = sc.getAnimations ? sc.getAnimations({ subtree: true }) : [];   // juga saat animasi benar-benar selesai (bingkai bisa terlambat)
    Promise.all(ans.map(function (a) { return a.finished.catch(function () {}); })).then(fix);
    setTimeout(fix, 760);
  }
  // CZ-H5: kembali ke bawaan bisa diurungkan (dulu langsung hilang tanpa konfirmasi)
  function czFresh() {
    var had = czEdited(cz) || !!czBase; czMark(); czBase = null; czView = 'design'; czReset(XC.defaults(cz.cat, cz.sub));
    if (had) notice(T('Rancangan dikembalikan ke bawaan'), czUndoAct());
  }
  function czReset(next, keep) { var q = cz.qty; cz = next; cz.qty = q || 1; if (!keep) czTouched = {}; czSave(); czRender(true); czStage(); }   // CZ-H6: tanda tab ikut direset
  $('#czBase').addEventListener('click', function (e) {
    var v = e.target.closest('[data-view]');
    if (v) { czView = v.dataset.view; czRender(true); czStage(); return; }
    if (e.target.closest('[data-czfresh]')) czFresh();
  });
  $('#czBody').addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-pick]'))) { var same = czPick === b.dataset.pick && picker.classList.contains('is-on'); if (same) { czPickerClose(); return; } czPick = b.dataset.pick; $$('.cz-row, .cz-more').forEach(function (r) { r.classList.toggle('is-on', r === b); }); czPickerFill(); return; }
    if (e.target.closest('[data-breakdown]')) { czBreakdown(); return; }
    if (e.target.closest('[data-send]')) { czSend(); return; }
    if (e.target.closest('[data-cz-quote]')) { czQuote(); return; }
    if (e.target.closest('[data-cz-pdf]')) { czPdf(); return; }
    if (e.target.closest('[data-adv]')) { czAdvOpen = !czAdvOpen; czRender(true); return; }
    if (e.target.closest('[data-cz-sumall]')) { czSumAll = !czSumAll; czRender(true); return; }
    if ((b = e.target.closest('[data-exp]'))) { czExp[b.dataset.exp] = !czExp[b.dataset.exp]; czRender(true); return; }
    if ((b = e.target.closest('[data-czq]'))) { cz.qty = clamp((+cz.qty || 1) + (+b.dataset.czq), 1, 50); czSave(); czRender(true); return; }
    if (e.target.closest('[data-cz-save]')) { czSaveDesign(); return; }
    if ((b = e.target.closest('[data-kx-tab]'))) { kxTabGo(b.getAttribute('data-kx-tab')); return; }   // sub tab langkah Ukuran (kabinet)
    if ((b = e.target.closest('[data-lay]'))) { if (!b.disabled) czLayClick(b); return; }   // editor susunan kolom
    if (!e.target.closest('button, input, a') && e.target.closest('[data-kx-pin]')) { if (czCol >= 0) { czCol = -1; czRender(true); czOpenCol(); } return; }   // no. 206: "kalau klik luar selain kolom berarti all select"
    if ((b = e.target.closest('[data-v]')) && b.closest('[data-g]')) czChoose(b.closest('[data-g]'), b.dataset.v);
  });
  function czRangeInput(e) {
    var r = e.target.closest('[data-r]'); if (!r) return;
    var gr = findGroup(r.dataset.r);
    if (!r.dataset.m) { czMark(); czTouch(r.dataset.r); r.dataset.m = '1'; }   // satu geser = satu langkah urungkan
    cz[r.dataset.r] = +r.value;
    var out = r.parentNode.querySelector('[data-out]'); if (out && gr) out.textContent = czVal(gr, +r.value);
    if (gr) r.style.setProperty('--p', ((+r.value - gr.min) / (gr.max - gr.min) * 100).toFixed(1) + '%');
    if (czBase && czView === 'product') czView = 'design';
    czStage(); czDetail(true); czFoot();
    var row = $('#czBody [data-pick="@dims"] b'); if (row) row.textContent = czDimsText();
  }
  function czRangeChange(e) { var r = e.target.closest('[data-r]'); if (r) { XC.apply(cz, r.dataset.r, +r.value); czSave(); czRender(true); } }
  $('#czBody').addEventListener('keydown', function (e) {   // sub tab: panah kiri / kanan, Home, End
    var t = e.target.closest && e.target.closest('[data-kx-tab]'); if (!t || !/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) return;
    var ts = $$('[data-kx-tab]', t.parentNode), i = ts.indexOf(t), j = e.key === 'Home' ? 0 : e.key === 'End' ? ts.length - 1 : i + (e.key === 'ArrowRight' ? 1 : -1);
    if (j < 0 || j >= ts.length) return; e.preventDefault(); kxTabGo(ts[j].getAttribute('data-kx-tab'), true);
  });
  (function () {   // usap isi sub tab ke kiri / kanan = tab berikutnya / sebelumnya (jari saja; gulir tegak tetap milik peramban)
    var p0 = null;
    $('#czBody').addEventListener('pointerdown', function (e) { var pn = e.pointerType !== 'mouse' && e.target.closest('.cz__sec[data-sec="ukuran"] .kx-pane'); p0 = pn ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, { passive: true });
    $('#czBody').addEventListener('pointerup', function (e) {
      var d = p0; p0 = null; if (!d) return;
      var dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.6 || performance.now() - d.t > 700) return;
      var ts = $$('#czBody .cz__sec[data-sec="ukuran"] [data-kx-tab]').map(function (x) { return x.getAttribute('data-kx-tab'); }), j = ts.indexOf(kxTab) + (dx < 0 ? 1 : -1);
      if (j >= 0 && j < ts.length) kxTabGo(ts[j]);
    }, { passive: true });
    $('#czBody').addEventListener('pointercancel', function () { p0 = null; }, { passive: true });
  })();
  $('#czBody').addEventListener('input', czRangeInput);
  $('#czBody').addEventListener('change', czRangeChange);

  /* ---------- pop-up tengah */
  var modal = $('#modal'), modalBody = $('#modalBody');
  function openModal(htmlStr, cls) { modalBody.innerHTML = htmlStr; modal.className = 'modal is-on' + (cls ? ' ' + cls : ''); modal.setAttribute('aria-hidden', 'false'); }
  function closeModal() { modal.classList.remove('is-on'); modal.setAttribute('aria-hidden', 'true'); }
  modal.addEventListener('click', function (e) {
    if (e.target === modal || e.target.closest('[data-modal-close]')) { closeModal(); return; }
    if (e.target.closest('[data-send]')) czSend();
    if (e.target.closest('[data-cz-quote]')) { closeModal(); czQuote(); }
    if (e.target.closest('[data-cz-pdf]')) czPdf();
    if (e.target.closest('[data-cznew]')) { closeModal(); czFresh(); $('#czScroll').scrollTop = 0; }
  });
  /* ---------- SIMPAN (♥) + BANDINGKAN — Ledger Confirmed 1 (17 Nov 2026), C128.2 "lihat2, banding2"
     ♥ di baris beli halaman produk menyimpan produk + varian terpilih (xv5_saved, maks. 24). Daftar "Disimpan" ada di panel Tas;
     pilih 2–3 → Bandingkan membuka lembar spesifikasi berdampingan (harga, dimensi, material, varian, stok, terjual). */
  var SV_MAX = 24, CMP_MAX = 3, saved = (store.get('xv5_saved', []) || []).filter(function (s) { return s && byId[s.id]; }), cmpPick = [];
  function svHas(id) { return saved.some(function (s) { return s.id === id; }); }
  function svSync() {
    var p = kList[kI], b = $('#pdSave'); if (!b || !p) return;
    var on = svHas(p.id); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    var t = on ? T('Hapus dari simpanan') : T('Simpan'); b.title = t; b.setAttribute('aria-label', t);
  }
  function svToggle(p) {
    if (!p) return;
    if (svHas(p.id)) { saved = saved.filter(function (s) { return s.id !== p.id; }); cmpPick = cmpPick.filter(function (id) { return id !== p.id; }); notice(T('{name} dihapus dari simpanan', { name: p.name })); }
    else {
      var s = selOf(p); saved.unshift({ id: p.id, v: p.variants && p.variants.length ? s.v : -1, s: p.variants && p.variants.length ? s.s : -1, at: Date.now() }); saved = saved.slice(0, SV_MAX);
      notice(T('{name} disimpan', { name: p.name }), { t: T('Lihat'), fn: function () { go('tas'); } });
      xt('AddToWishlist', { ids: [p.id], value: p.price || undefined, name: p.name });
      var b = $('#pdSave'); if (b && ANIM) { b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop'); }
    }
    store.set('xv5_saved', saved); svSync(); svRender();
    if (current === 'profil') renderProfile();
  }
  function svLine(s) { return line({ id: s.id, v: s.v, s: s.s, q: 1 }); }
  function svToBag(s) {   // no. 230: Profil › Disimpan › Tambah ke tas, dengan varian yang disimpan
    if (!s) return; var e = { id: s.id, v: s.v, s: s.s, q: 1 }, l = line(e); if (!l) return;
    if (bag[l.key]) bag[l.key].q = clamp(bag[l.key].q + 1, 1, 99); else bag[l.key] = e;
    renderBag(); xt('AddToCart', { ids: [s.id], value: l.c.price || undefined, name: l.p.name });
    notice(T('{name} × {q} ditambahkan ke tas', { name: l.p.name, q: 1 }), { t: T('Lihat tas'), fn: function () { go('tas'); } });
  }
  function svRender() {
    var sec = $('#savedSec'); if (!sec) return;
    cmpPick = cmpPick.filter(svHas);
    sec.hidden = !saved.length; $('#savedN').textContent = saved.length ? String(saved.length) : '';
    $('#savedList').innerHTML = saved.map(function (s) {
      var l = svLine(s); if (!l) return '';
      var on = cmpPick.indexOf(s.id) >= 0, full = !on && cmpPick.length >= CMP_MAX;
      return '<li data-sv="' + esc(s.id) + '"><div class="list__th">' + thumbOf(l) + '</div>' +
        '<div><p class="list__n"><span>' + esc(l.p.name) + '</span></p><p class="list__v">' + esc(String(l.c.label || l.p.type || '').split(' · ').map(function (x) { return T(x); }).join(' · ')) + '</p><p class="list__p">' + rupiah(l.c.price) + '</p></div>' +
        '<div class="list__r"><button class="cmp-t" type="button" data-cmp aria-pressed="' + on + '"' + (full ? ' disabled title="' + esc(T('Maksimal 3 produk')) + '"' : '') + '><svg><use href="#' + (on ? 'i-check' : 'i-plus') + '"/></svg><span>' + T('Bandingkan') + '</span></button>' +
        '<button class="sv-rm" type="button" data-unsave aria-label="' + esc(T('Hapus dari simpanan')) + '" title="' + esc(T('Hapus dari simpanan')) + '"><svg><use href="#i-heart"/></svg></button></div></li>';
    }).join('');
    cutThumbs($('#savedList'));
    var n = cmpPick.length, btn = $('#cmpBtn');
    btn.disabled = n < 2; $('#cmpLbl').textContent = n ? T('Bandingkan ({n})', { n: n }) : T('Bandingkan');
    $('#cmpNote').textContent = n >= 2 ? T('Siap dibandingkan.') : T('Pilih 2–3 produk untuk dibandingkan.');
  }
  $('#pdSave').addEventListener('click', function () { svToggle(kList[kI]); });
  $('#savedList').addEventListener('click', function (e) {
    var li = e.target.closest('li[data-sv]'); if (!li) return;
    var id = li.dataset.sv, p = byId[id];
    if (e.target.closest('[data-unsave]')) { svToggle(p); return; }
    if (e.target.closest('[data-cmp]')) {
      var i = cmpPick.indexOf(id);
      if (i >= 0) cmpPick.splice(i, 1); else if (cmpPick.length < CMP_MAX) cmpPick.push(id);
      svRender(); var nb = $('#savedList li[data-sv="' + id + '"] [data-cmp]'); if (nb) nb.focus(); return;
    }
    if (e.target.closest('.list__th, .list__n') && p) openProduct(p);
  });
  $('#cmpBtn').addEventListener('click', function () { if (cmpPick.length >= 2) cmpOpen(); });
  function cmpOpen() {
    var b = $('#cmpBtn'); b.disabled = true;
    loadSpecs().then(function () {
      var cols = cmpPick.map(function (id) { return saved.filter(function (s) { return s.id === id; })[0]; }).filter(Boolean).map(function (s) {
        var l = svLine(s), p = l.p, sp = SPECS && SPECS[p.id] || {}, rows = (sp.rows || []).filter(function (r) { return r.w || r.d || r.h; });
        var picked = [l.c.v && l.c.v.label, l.c.sub && l.c.sub.label].filter(Boolean), base = (sp.rows || [])[0] || {};
        var main = rows.filter(function (r) { return picked.indexOf(r.k) >= 0; })[0] || rows.filter(function (r) { return r.k === 'Utama'; })[0] || rows[0];
        var mat = (l.c.v && l.c.v.fabric) || String(base.uph || base.frame || '').split(' · ')[0];
        return { s: s, l: l, p: p, dim: main ? dimTxt(main) : (p.dims || ''), mat: mat, nv: (p.variants || []).length };
      });
      var low = Math.min.apply(null, cols.map(function (c) { return c.l.c.price || Infinity; }));
      var cell = function (v, cls) { return '<div class="cmp__v' + (v ? '' : ' is-na') + (cls ? ' ' + cls : '') + '">' + (v || T('Belum tercatat')) + '</div>'; };
      var row = function (lab, f) { return '<div class="cmp__l">' + esc(lab) + '</div>' + cols.map(f).join(''); };
      var g = '<div class="cmp__l cmp__h"></div>' + cols.map(function (c) {
        return '<div class="cmp__h"><div class="cmp__img">' + thumbOf(c.l) + '</div><p class="cmp__n">' + esc(c.p.name) + '</p><p class="cmp__s">' + esc(String(c.l.c.label || c.p.type || '').split(' · ').map(function (x) { return T(x); }).join(' · ')) + '</p></div>';
      }).join('') +
        row(T('Harga'), function (c) { var pr = c.l.c.price; return cell(pr ? rupiah(pr) + (c.l.c.was && c.l.c.was > pr ? '<s>' + rupiah(c.l.c.was) + '</s>' : '') : '', pr && pr === low && cols.length > 1 ? 'is-low' : ''); }) +
        row(T('Dimensi'), function (c) { return cell(esc(c.dim)); }) +
        row(T('Material'), function (c) { return cell(esc(c.mat)); }) +
        row(T('Varian'), function (c) { return cell(c.nv ? T('{n} pilihan', { n: c.nv }) : '—'); }) +
        row(T('Stok'), function (c) { return cell(esc(T(c.p.stock || ''))); }) +
        row(T('Terjual'), function (c) { return cell(soldTxt(c.p) || '—'); }) +
        row(T('Garansi'), function (c) { return cell(esc(warTxt(warKind(c.p)))); }) +
        '<div class="cmp__l"></div>' + cols.map(function (c) { return '<div class="cmp__a"><button class="btn btn--gold" type="button" data-cmp-bag="' + esc(c.p.id) + '"><svg><use href="#i-bag"/></svg><span>' + T('Ke tas') + '</span></button><button class="btn btn--line" type="button" data-cmp-see="' + esc(c.p.id) + '"><span>' + T('Lihat detail') + '</span></button></div>'; }).join('');
      openModal('<header class="ph"><span class="ph__n"><svg><use href="#i-cmp"/></svg></span><div><p class="ph__e">' + T('Disimpan') + '</p><h2 class="ph__t">' + T('Bandingkan') + ' <em>' + cols.length + '</em></h2></div></header>' +
        '<div class="cmp"><div class="cmp__g" style="--n:' + cols.length + '">' + g + '</div></div>', 'modal--cmp');
      cutThumbs(modalBody);
      xt('Compare', { ids: cols.map(function (c) { return c.p.id; }), n: cols.length });
      svRender();
    });
  }
  modalBody.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cmp-bag], [data-cmp-see]'); if (!b) return;
    var id = b.dataset.cmpBag || b.dataset.cmpSee, s = saved.filter(function (x) { return x.id === id; })[0], p = byId[id]; if (!p) return;
    if (b.dataset.cmpBag) { var en = { id: id, v: s ? s.v : -1, s: s ? s.s : -1, q: 1 }, ln = line(en); if (ln) { if (bag[ln.key]) bag[ln.key].q++; else bag[ln.key] = en; renderBag(); bump(); notice(T('{name} × {q} ditambahkan ke tas', { name: p.name, q: 1 })); xt('AddToCart', { ids: [id], value: ln.c && ln.c.price || undefined, name: p.name }); } return; }
    closeModal(); openProduct(p);
  });
  svRender();

  window.svSyncLater = function () { requestAnimationFrame(svSync); };
  modalBody.addEventListener('submit', function (e) { e.preventDefault(); if (e.target.id === 'authForm') authSubmit(e.target); else czSubmit(); });
  modalBody.addEventListener('click', function (e) {
    var b = e.target.closest('[data-auth]'); if (b) { authForm(b.dataset.auth); return; }
    if (e.target.closest('[data-auth-back]')) openAuth(authAfter);
  });
  modalBody.addEventListener('input', function (e) { if (e.target.id === 'zQty') { cz.qty = Math.max(1, parseInt(e.target.value, 10) || 1); czSave(); var t = $('#zTotal'); if (t) t.textContent = rupiah(XC.estimate(cz)); czDetail(true); } });

  // rincian estimasi: pop-up rincian dan bagian pertama Summary ponsel (no. 202)
  function czBdHtml(noteAttr) {
    var b = XC.breakdown(cz, L);
    // baris tampil dibulatkan Rp 1.000; selisih ke harga per unit ditampilkan sebagai pembulatan supaya jumlahnya pas (C99)
    var rd = b.unit - b.rows.reduce(function (n, r, i) { return n + (i && r.v < 0 ? -1 : 1) * Math.round(Math.abs(r.v) / 1000) * 1000; }, 0);
    return '<dl class="bd">' + b.rows.map(function (r, i) { return '<dt>' + esc(r.l) + '</dt><dd>' + (i ? (r.v < 0 ? '− ' : '+ ') : '') + rupiah(Math.round(Math.abs(r.v) / 1000) * 1000) + '</dd>'; }).join('') +
      (rd ? '<dt>' + T('Pembulatan') + '</dt><dd>' + (rd < 0 ? '− ' : '+ ') + rupiah(Math.abs(rd)) + '</dd>' : '') +
      '<dt class="bd__sub">' + T('Per unit') + '</dt><dd class="bd__sub">' + rupiah(b.unit) + '</dd>' +
      (b.qty > 1 ? '<dt>' + T('Jumlah unit') + '</dt><dd>× ' + b.qty + '</dd>' : '') + '</dl>' +
      '<div class="co-total"><span class="eyebrow">' + T('Total') + '</span><b class="price">' + rupiah(b.total) + '</b></div>' +
      '<p class="note"' + (noteAttr || '') + '>' + T('Estimasi dari website. Harga final, ongkir, pemasangan & waktu produksi dikonfirmasi tim XIONCO lewat penawaran WhatsApp.') + '</p>';
  }
  function czBreakdown() {
    openModal('<header class="ph"><span class="ph__n"><svg><use href="#i-card"/></svg></span><div><p class="ph__e">' + T('Rincian harga') + '</p><p class="ph__t">' + esc(czTitle()) + '</p></div></header><p class="txt" style="margin:-8px 0 12px">' + esc(XC.dimsText(cz)) + ' · ' + esc(czMat()) + '</p>' +
      czBdHtml(' style="margin-bottom:16px"') +
      '<button class="btn btn--gold btn--full" type="button" data-cz-quote><svg><use href="#i-wa"/></svg><span>' + T('Minta penawaran') + '</span></button>', 'modal--sm');
  }
  var BUDGET = ['Belum tahu', '< IDR 5 juta', 'IDR 5–15 juta', 'IDR 15–50 juta', '> IDR 50 juta'];
  function czSend() {
    var cst = store.get('xv5_customer', {});
    openModal('<header class="ph"><span class="ph__n"><svg><use href="#i-wa"/></svg></span><div><p class="ph__e">' + T('Tanya tim') + '</p><p class="ph__t">' + esc(czTitle()) + '</p></div></header><p class="txt" style="margin:-8px 0 12px">' + esc(XC.dimsText(cz)) + ' · ' + esc(czMat()) + (czBase ? ' · ' + T('Berdasarkan') + ' ' + esc(czBase.name) : '') + '</p>' +
      '<div class="co-total" style="margin-bottom:16px"><span class="eyebrow">' + T('Harga') + '</span><b class="price" id="zTotal">' + rupiah(XC.estimate(cz)) + '</b></div>' +
      '<form class="form" id="czForm" novalidate>' +
      '<div class="fgrid"><label class="fld"><span>' + T('Jumlah unit') + '</span><input id="zQty" inputmode="numeric" value="' + (cz.qty || 1) + '"></label>' +
      '<label class="fld"><span>' + T('Dibutuhkan pada') + '</span><input id="zDate" type="date"></label>' +
      '<label class="fld"><span>' + T('Kisaran anggaran') + '</span><select id="zBudget">' + BUDGET.map(function (x) { return '<option>' + esc(T(x)) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>' + T('Link referensi') + '</span><input id="zRef"></label>' +
      '<label class="fld fld--full"><span>' + T('Catatan (opsional)') + '</span><textarea id="zNote" rows="2"></textarea></label>' +
      '<label class="fld fld--full"><span>' + T('Nama') + '</span><input id="zName" required autocomplete="name" value="' + esc((me() || cst).name || '') + '"></label>' +
      '<label class="fld"><span>WhatsApp</span><input id="zPhone" required inputmode="tel" autocomplete="tel" value="' + esc((me() || cst).phone || '') + '"></label>' +
      '<label class="fld"><span>' + T('Kota') + '</span><input id="zCity" autocomplete="address-level2" value="' + esc(cst.city || '') + '"></label></div>' +
      '<button class="btn btn--gold btn--full" type="submit"><svg><use href="#i-wa"/></svg><span>' + T('Kirim ke tim') + '</span></button>' +
      '<p class="note" id="zMsg">' + T('Rancangan & estimasi dikirim ke tim XIONCO melalui WhatsApp. Penawaran dalam 1 jam kerja.') + '</p></form>', 'modal--send');
  }
  function czSubmit() {
    var v = function (id) { var el = $('#' + id); return el ? el.value.trim() : ''; };
    var name = v('zName'), phone = v('zPhone').replace(/[^\d+]/g, ''), msgEl = $('#zMsg');
    if (!$('#czForm')) return;
    $('#zName').closest('.fld').classList.toggle('is-err', !name);
    $('#zPhone').closest('.fld').classList.toggle('is-err', phone.length < 8);
    if (!name || phone.length < 8) { msgEl.textContent = T('Mohon lengkapi nama dan nomor WhatsApp yang valid.'); msgEl.classList.add('is-err'); return; }
    cz.qty = Math.max(1, parseInt(v('zQty'), 10) || 1);
    var est = XC.estimate(cz), sb = XC.sub(cz), idRows = XC.summary(cz, function (o) { return o.l; }), rows = XC.summary(cz, L);
    var data = {
      qty: cz.qty, w: cz.w || '', d: cz.d || '', h: cz.h || '', deadline: v('zDate'), budget: $('#zBudget').value, refs: v('zRef'), notes: v('zNote'),
      custName: name, custPhone: phone, custCity: v('zCity'), channel: 'Website', status: 'Konsultasi', estimate: est,
      spec: idRows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n'), config: JSON.parse(JSON.stringify(cz))
    };
    var type = 'full';
    if (czBase) { type = 'existing'; data.item = czBase.id; data.basePrice = czBase.price || ''; data.matType = (XC.find(XC.UPH, cz.uph) || {}).l || ''; data.matColor = czMat('id'); data.notes = data.spec + (data.notes ? '\n\n' + data.notes : ''); }
    else {
      data.project = czTitle('id'); data.brief = data.spec;
      data.category = { kursi: /^(sofa|armchair|chaise)$/.test(sb.id) ? 'Sofa' : 'Kursi', meja: 'Meja', kabinet: 'Kabinet / lemari', divan: 'Tempat tidur' }[cz.cat];
      data.matMain = czMat('id'); data.color = (XC.colorOf(cz) || {}).l || '';
      var fg = XC.groups(cz).filter(function (x) { return x.id === 'finish'; })[0];
      data.finish = fg ? ((XC.pick(fg, cz) || {}).l || '') : cz.uph ? 'Upholstery' : '';
    }
    if (window.XVDB && XVDB.saveCustom) { try { XVDB.saveCustom({ type: type, data: data }); } catch (err) {} }
    var reqs = store.get('xv5_requests', []);
    reqs.unshift({ id: 'CR-' + Date.now().toString(36).toUpperCase(), created: Date.now(), name: czTitle(), type: XC.dimsText(cz), data: { matColor: czMat(), w: cz.w, d: cz.d, h: cz.h }, estimate: est });
    store.set('xv5_requests', reqs.slice(0, 50));
    var cst = store.get('xv5_customer', {}); cst.name = name; cst.phone = phone; if (data.custCity) cst.city = data.custCity; store.set('xv5_customer', cst);
    var msg = T('Halo XIONCO, saya {name} ({phone}) ingin custom:', { name: name, phone: phone }) + '\n' +
      (czBase ? '• ' + T('Berdasarkan') + ': ' + czBase.name + ' — ' + czBase.type + '\n' : '') +
      rows.map(function (r) { return '• ' + r[0] + ': ' + r[1]; }).join('\n') +
      '\n• ' + T('Jumlah unit') + ': ' + data.qty + (data.deadline ? '\n• ' + T('Dibutuhkan pada') + ': ' + data.deadline : '') + '\n• ' + T('Kisaran anggaran') + ': ' + data.budget +
      (data.custCity ? '\n• ' + T('Kota') + ': ' + data.custCity : '') + (data.refs ? '\n• ' + T('Referensi') + ': ' + data.refs : '') + (v('zNote') ? '\n• ' + T('Catatan') + ': ' + v('zNote') : '') +
      '\n\n' + T('Estimasi di website') + ': ' + rupiah(est);
    window.open(wa(msg), '_blank', 'noopener'); xt('Contact');
    czSave(); czDetail(); renderProfile();
    openModal('<div class="done"><svg><use href="#i-check"/></svg><p class="pane__t">' + T('Rancangan terkirim') + '</p><p class="pane__lede">' +
      T('Tim kami membalas dalam 1 jam kerja melalui WhatsApp. Rancangan juga tersimpan di Profil.') + '</p>' +
      '<button class="btn btn--line btn--full" type="button" data-cznew><svg><use href="#i-plus"/></svg><span>' + T('Buat rancangan baru') + '</span></button>' +
      '<button class="btn btn--dark btn--full" type="button" data-modal-close><span>' + T('Selesai') + '</span></button></div>', 'modal--done');
  }

  /* ---------- C99: Minta penawaran — rancangan custom tidak dibayar di situs.
     Pelanggan menekan Minta penawaran → WhatsApp admin terbuka dengan kalimat pembuka + tautan rancangan (#/r/<kode>),
     pelanggan tinggal menekan Kirim. Admin membuka tautan itu → rancangan tampil di Customize + Ekspor PDF (spesifikasi & foto). */
  var b64u = {
    enc: function (t) { return btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec: function (t) { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; return decodeURIComponent(escape(atob(t))); }
  };
  // kode = hanya isian yang berbeda dari bawaan jenisnya, supaya tautan pendek
  function czCode(cfg, base) {
    var c = XC.normalize(JSON.parse(JSON.stringify(cfg))), d = XC.defaults(c.cat, c.sub), o = { cat: c.cat, sub: c.sub };
    Object.keys(c).forEach(function (k) { if (k !== 'cat' && k !== 'sub' && JSON.stringify(c[k]) !== JSON.stringify(d[k])) o[k] = c[k]; });
    if (base && base.id) o._b = base.id;
    return b64u.enc(JSON.stringify(o));
  }
  function czDecode(code) {
    try {
      var o = JSON.parse(b64u.dec(code)), b = o._b; delete o._b;
      if (!o.cat || !o.sub) return null;
      var p = b && byId[b];
      return { cfg: XC.normalize(Object.assign(XC.defaults(o.cat, o.sub), o)), base: p ? { id: p.id, name: p.name, type: p.type, price: p.price } : null };
    } catch (e) { return null; }
  }
  function czRef(code) { var h = 0; for (var i = 0; i < code.length; i++) h = (h * 31 + code.charCodeAt(i)) >>> 0; return 'RQ-' + h.toString(36).toUpperCase().slice(0, 6); }
  function czLink(code) { return location.origin + location.pathname + '#/r/' + code; }
  function czQuote(cfg, base) {
    var c = XC.normalize(JSON.parse(JSON.stringify(cfg || cz))), qty = Math.max(1, +c.qty || 1), code = czCode(c, cfg ? base : czBase), ref = czRef(code);
    var msg = T('Halo XIONCO, saya ingin minta penawaran untuk rancangan custom ini:') + '\n' +
      '• ' + czTitle(null, c) + ' · ' + XC.dimsText(c) + (qty > 1 ? ' · ' + T('{n} unit', { n: qty }) : '') + '\n' +
      '• ' + T('Kode') + ': ' + ref + '\n' +
      '• ' + T('Lihat rancangan') + ': ' + czLink(code) + '\n\n' +
      T('Mohon info harga final dan waktu produksinya. Terima kasih.');
    // CO-13 (no. 224): penawaran tetap terbuka tanpa akun (sama dengan checkout tamu); member yang masuk: nama & nomornya ikut di pesan
    var me1 = me(); if (me1 && me1.name) msg += '\n\n' + T('Nama') + ': ' + me1.name + (XA.phoneOk(me1.phone) ? ' · ' + XA.fmtPhone(me1.phone) : '');
    var reqs = store.get('xv5_requests', []);
    reqs.unshift({ id: ref, created: Date.now(), name: czTitle(null, c), type: XC.dimsText(c), data: { matColor: czMat(null, c), w: c.w, d: c.d, h: c.h }, estimate: XC.estimate(c), link: czLink(code) });
    store.set('xv5_requests', reqs.slice(0, 50));
    window.open(wa(msg), '_blank', 'noopener'); xt('Contact');
    notice(T('WhatsApp terbuka dengan pesan siap kirim — tinggal tekan Kirim'));
  }
  // admin membuka tautan rancangan: ringkasan + Ekspor PDF
  function czQuoteView(ref) {
    var rows = XC.summary(cz, L), lead = CZ_LEAD[cz.cat] || CZ_LEAD.kursi;
    openModal('<header class="ph"><span class="ph__n"><svg><use href="#i-wa"/></svg></span><div><p class="ph__e">' + T('Permintaan penawaran') + ' · ' + esc(ref) + '</p><p class="ph__t">' + esc(czTitle()) + '</p></div></header>' +
      '<p class="txt" style="margin:-8px 0 12px">' + esc(XC.dimsText(cz)) + ' · ' + esc(czMat()) + (czBase ? ' · ' + T('Berdasarkan') + ' ' + esc(czBase.name) : '') + '</p>' +
      '<dl class="kv cz__sum">' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') +
      '<dt>' + T('Jumlah unit') + '</dt><dd>' + Math.max(1, +cz.qty || 1) + '</dd><dt>' + T('Estimasi website') + '</dt><dd>' + rupiah(XC.estimate(cz)) + '</dd>' +
      '<dt>' + T('Estimasi produksi') + '</dt><dd>' + T('{a}–{b} hari kerja', { a: lead[0], b: lead[1] }) + '</dd></dl>' +
      '<button class="btn btn--gold btn--full" type="button" data-cz-pdf><svg><use href="#i-ruler"/></svg><span>' + T('Ekspor PDF') + '</span></button>' +
      '<button class="btn btn--line btn--full" type="button" data-modal-close><span>' + T('Lihat 3D') + '</span></button>', 'modal--sm');
  }
  // PDF (C106): langsung terunduh — lembar A4 (spesifikasi bahasa Indonesia + foto panggung) dirender html2pdf (dimuat saat dipakai);
  // gagal memuat → cadangan halaman cetak (dialog cetak › Simpan sebagai PDF)
  function czPdfParts() {
    var code = czCode(cz, czBase), ref = czRef(code), img = XW.snapshot ? XW.snapshot(1400) : '', rows = XC.summary(cz), lead = CZ_LEAD[cz.cat] || CZ_LEAD.kursi;
    var tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }), ttl = czTitle('id'), e = esc;
    var css = function (P) {   // P = awalan selektor (unduh: '.xpdf ' supaya gaya tidak bocor ke situs)
      return P + 'main{max-width:182mm;margin:0 auto;padding:10mm 0;background:#f4efe6;color:#1e1915;font:400 11px/1.5 Inter,sans-serif}' + P + '*{box-sizing:border-box}' +
        P + 'header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #a8864f;padding-bottom:8px;margin-bottom:14px}' +
        P + '.b{font:600 18px/1 "Josefin Sans",sans-serif;letter-spacing:.32em}' + P + '.m{text-align:right;color:#5d5348;font-size:10px}' + P + 'h1{font:600 20px/1.2 "Josefin Sans",sans-serif;margin:0 0 2px;letter-spacing:.04em}' +
        P + '.s{color:#5d5348;margin:0 0 12px}' + P + 'img{display:block;width:100%;max-height:118mm;object-fit:cover;border-radius:4px;margin-bottom:14px;background:#1e1915}' +
        P + 'table{width:100%;border-collapse:collapse}' + P + 'td{padding:5px 0;border-bottom:1px solid #ddd3c4;vertical-align:top}' + P + 'td:first-child{color:#5d5348;width:42%}' +
        P + '.t td{font-weight:500}' + P + '.f{margin-top:14px;color:#5d5348;font-size:9.5px;word-break:break-all}';
    };
    var body = '<main>' +
      '<header><div class="b">XIONCO</div><div class="m">Permintaan penawaran · ' + ref + '<br>' + tgl + '</div></header>' +
      '<h1>' + e(ttl) + '</h1><p class="s">' + e(XC.dimsText(cz)) + ' · ' + e(czMat('id')) + (czBase ? ' · Berdasarkan ' + e(czBase.name) : '') + '</p>' +
      (img ? '<img src="' + img + '" alt="">' : '') +
      '<table>' + rows.map(function (r) { return '<tr><td>' + e(r[0]) + '</td><td>' + e(r[1]) + '</td></tr>'; }).join('') +
      '<tr><td>Jumlah unit</td><td>' + Math.max(1, +cz.qty || 1) + '</td></tr><tr class="t"><td>Estimasi website</td><td>' + rupiah(XC.estimate(cz)) + '</td></tr>' +
      '<tr><td>Estimasi produksi</td><td>' + lead[0] + '–' + lead[1] + ' hari kerja</td></tr></table>' +
      '<p class="f">Harga final, ongkir & waktu produksi dikonfirmasi tim XIONCO. Rancangan: ' + e(czLink(code)) + '</p></main>';
    return { ref: ref, title: 'XIONCO ' + ref + ' — ' + ttl, css: css, body: body };
  }
  function czPdfPrint(d, w) {
    w = w || window.open('', '_blank'); if (!w) { notice(T('Izinkan pop-up untuk ekspor PDF')); return; }
    w.document.open();
    w.document.write('<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + esc(d.title) + '</title>' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@400;600&family=Inter:wght@400;500&display=swap">' +
      '<style>@page{size:A4;margin:14mm}html,body{margin:0;background:#f4efe6;-webkit-print-color-adjust:exact;print-color-adjust:exact}' + d.css('') + '</style></head><body>' + d.body +
      '<script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>');
    w.document.close();
  }
  var H2P = 'https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.1/dist/html2pdf.bundle.min.js', h2pLoad = null;
  function czPdf() {
    var d = czPdfParts();
    if (!h2pLoad) h2pLoad = new Promise(function (ok, no) { if (window.html2pdf) return ok(); var sc = document.createElement('script'); sc.src = H2P; sc.async = true; sc.onload = ok; sc.onerror = function () { h2pLoad = null; no(); }; document.head.appendChild(sc); });
    notice(T('Menyiapkan PDF…'));
    h2pLoad.then(function () {
      var box = document.createElement('div'); box.className = 'xpdf'; box.setAttribute('aria-hidden', 'true');
      box.style.cssText = 'position:fixed;left:-12000px;top:0;width:794px;background:#f4efe6;z-index:-1';
      box.innerHTML = '<style>' + d.css('.xpdf ') + '</style>' + d.body;
      document.body.appendChild(box);
      var done = function () { if (box.parentNode) box.parentNode.removeChild(box); };
      return window.html2pdf().set({ margin: [12, 12, 12, 12], filename: 'XIONCO-' + d.ref + '.pdf', image: { type: 'jpeg', quality: .92 }, html2canvas: { scale: 2, backgroundColor: '#f4efe6', useCORS: true }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } })
        .from(box.querySelector('main')).save().then(function () { done(); notice(T('PDF terunduh')); }, function () { done(); czPdfPrint(d); });
    }).catch(function () { czPdfPrint(d); });
  }

  // buka Customize: kosong, dari produk (Custom di halaman produk), atau CUBIX
  function czFromProduct(p) {
    var t = (p.name + ' ' + p.type + ' ' + (p.shopName || '')).toLowerCase(), cat = 'kursi', sb = 'sofa';
    if (p.cat === 'seats') sb = /chaise|daybed/.test(t) ? 'chaise' : /bench/.test(t) ? 'bench' : /ottoman|puff|pouf/.test(t) ? 'ottoman' : /stool/.test(t) ? 'stool' : /armchair|1 seater|single|lounge/.test(t) ? 'armchair' : /chair|kursi/.test(t) ? 'dining' : 'sofa';
    else if (p.cat === 'tables') { cat = 'meja'; sb = /dining|makan/.test(t) ? 'dining' : /side|samping/.test(t) ? 'side' : /console|konsol/.test(t) ? 'console' : /desk|workstation|kerja/.test(t) ? 'desk' : 'coffee'; }
    else if (p.cat === 'bedframe') { cat = 'divan'; sb = /platform/.test(t) && !/somno/.test(t) ? 'platform' : 'divan'; }
    else if (p.cat === 'cabinet') { cat = 'kabinet'; sb = /wardrobe|lemari pakaian/.test(t) ? 'wardrobe' : /tv/.test(t) ? 'tv' : /shoe|sepatu|shusio/.test(t) ? 'shoe' : /nightstand|bedside|nakas|qaztac/.test(t) ? 'nightstand' : /shelf|rak|hanger|lucid/.test(t) ? 'bookshelf' : 'sideboard'; }
    var c = XC.defaults(cat, sb);
    if (sb === 'sofa') {
      var m = t.match(/(\d)\s*-?\s*seat/); if (m) XC.apply(c, 'seats', String(Math.max(2, Math.min(5, +m[1]))));
      if (/sectional|l-shape|l shape/.test(t)) XC.apply(c, 'shape', 'lkiri');
      if (/sofa bed/.test(t)) c.extras = ['sofabed'];
      if (/cubix/.test(t)) XC.apply(c, 'shape', 'modular');
    }
    // ciri koleksi yang jelas → pilihan baru (tufting terpisah dari bentuk sandaran)
    if (sb === 'sofa' || sb === 'armchair') {
      if (/kyrios/.test(t)) { XC.apply(c, 'arm', 'shelter'); XC.apply(c, 'back', 'tight'); XC.apply(c, 'backTuft', 'channelV'); XC.apply(c, 'leg', 'metalplinth'); XC.apply(c, 'metal', 'brass'); if (sb === 'sofa') XC.apply(c, 'seatC', 'bench'); c.pillows = 0; }
      if (/guise/.test(t)) { XC.apply(c, 'arm', 'track'); XC.apply(c, 'back', 'cushion'); XC.apply(c, 'backTuft', 'button'); }
      if (/chesterfield/.test(t)) { XC.apply(c, 'arm', sb === 'sofa' ? 'scroll' : 'rolled'); XC.apply(c, 'back', 'tight'); XC.apply(c, 'backTuft', 'diamond'); XC.apply(c, 'leg', 'turned'); }
      if (/channel/.test(t)) { XC.apply(c, 'back', 'tight'); XC.apply(c, 'backTuft', 'channelV'); }
      if (/tufted|button/.test(t) && c.backTuft === 'plain') { XC.apply(c, 'back', 'cushion'); XC.apply(c, 'backTuft', 'button'); }
      if (sb === 'armchair' && /swivel/.test(t)) { XC.apply(c, 'shape', 'barrel'); XC.apply(c, 'base', 'swivelDisc'); }
      if (sb === 'armchair' && /rocking|goyang/.test(t)) { XC.apply(c, 'shape', 'woodframe'); XC.apply(c, 'base', 'rocking'); }
    }
    if (sb === 'ottoman' && /guise/.test(t)) XC.apply(c, 'tuft', 'button');
    if (sb === 'ottoman' && /rhombio|diamond/.test(t)) XC.apply(c, 'tuft', 'diamond');
    if (sb === 'bench' && /storage/.test(t)) XC.apply(c, 'storage', 'lid');
    if (sb === 'stool' && /wood|kayu/.test(t)) { XC.apply(c, 'frame', 'wood'); XC.apply(c, 'base', 'legs'); }
    if (sb === 'stool' && /dining stool|low stool/.test(t)) XC.apply(c, 'height', 'low');
    if (sb === 'dining' && /stackable|stack/.test(t)) c.extras = (c.extras || []).concat(['stack']);
    var cv = cur(p);
    if (cv.v && cv.v.fabric && XC.groups(c).some(function (g) { return g.id === 'uph'; })) {
      var line = /cherokee/i.test(cv.v.fabric) ? 'cherokee' : /vienna/i.test(cv.v.fabric) ? 'vienna' : null;
      if (line) { XC.apply(c, 'uph', line); var u = XC.find(XC.UPH, line), cc = u.colors.filter(function (x) { return x.l.toLowerCase() === cv.v.fabric.toLowerCase(); })[0]; if (cc) XC.apply(c, 'color', cc.id); }
    }
    if (p.dims) { var n = String(p.dims).match(/\d+(\.\d+)?/g); if (n && n.length >= 2) XC.fitDims(c, +n[0], +n[1], n[2] != null ? +n[2] : null); }   // CZ-H1: dijepit & dipetakan per jenis
    return XC.normalize(c);
  }
  function openCustomize(p) {
    czView = 'design'; czPick = null;
    if (p && p.id === 'cubix') { czBase = null; cz = XC.defaults('kursi', 'sofa'); XC.apply(cz, 'shape', 'modular'); XC.apply(cz, 'leg', 'block'); XC.apply(cz, 'color', 'custard'); }
    else if (p) { czBase = { id: p.id, name: p.name, type: p.type, price: cur(p).price }; cz = czFromProduct(p); }
    czSave();
    if (current !== 'customize') go('customize'); else { czRender(); czStage(); }
  }
  enter.customize = function () {
    if (deep && deep.rq) {
      var code = deep.rq, r = czDecode(code); deep = null;
      if (r) { czBase = r.base; czView = 'design'; czPick = null; cz = r.cfg; czSave(); czRender(); czStage(); setTimeout(function () { czQuoteView(czRef(czCode(cz, czBase))); }, 700); return; }
      notice(T('Tautan rancangan tidak bisa dibaca'));
    }
    czRender(); czStage();
  };
  leave.customize = function () { dimEl.classList.remove('is-on'); czPickerClose(); if (stageKind === 'custom') czDetail(); };
  applyFeats();
  window.addEventListener('xvdb:change', function (e) {
    if (e.detail && e.detail.what === 'features') applyFeats();
    if (e.detail && e.detail.what === 'settings' && current === 'customize') czRender(true);
    if (e.detail && e.detail.what === 'pricing') { if (cz) { czFoot(); if (stageKind === 'custom') czDetail(); if (current === 'customize') czRender(true); } renderBag(); if (current === 'bayar') renderCo(true); }
  });

  /* ======================================================================
     PENGATURAN — bahasa, tema, pencahayaan (tersimpan di perangkat)
     ====================================================================== */
  var THEME_COLOR = { dark: '#0f0c0a', light: '#e4ddd1' };
  function themeNow() { return html.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function setTheme(name, instant) {
    name = name === 'light' ? 'light' : 'dark';
    html.setAttribute('data-theme', name);
    try { localStorage.setItem('xv5_theme', name); } catch (e) {}
    var m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', THEME_COLOR[name]);
    if (XW.ok && XW.setTheme) XW.setTheme(name, instant ? 0 : 1.2);
    renderSettings();
  }
  function moodNow() { var m = store.get('xv5_mood', 'senja'); return /^(siang|senja|malam|manual)$/.test(m) ? m : 'senja'; }
  /* ---- Pencahayaan manual: jenis lampu, jumlah, posisi, kecerahan & suhu warna (tersimpan di perangkat) ---- */
  var LIGHT_TYPES = [['spot', 'Spot', 'Spot'], ['soft', 'Softbox', 'Softbox'], ['point', 'Bohlam', 'Bulb'], ['sun', 'Matahari', 'Sun']];
  var LIGHT_DEF = { ambient: 1, lights: [
    { type: 'spot', on: true, int: 1.55, k: 3200, az: 32, el: 50, dist: 8, shadow: true },
    { type: 'soft', on: true, int: .4, k: 3800, az: -35, el: 14, dist: 7.2, shadow: false },
    { type: 'sun', on: true, int: .3, k: 7000, az: 225, el: 35, dist: 6, shadow: false }
  ] };
  var lightCfg = function () { var c = store.get('xv5_lights', null); return c && c.lights ? c : JSON.parse(JSON.stringify(LIGHT_DEF)); };
  function applyLighting() {
    if (!XW.ok) return;
    if (moodNow() === 'manual' && XW.setLighting) XW.setLighting(lightCfg());
    else XW.setMood(moodNow());
  }
  var lightRaf = 0;
  function renderLights() {
    var box = $('#setLights'); if (!box) return;
    var man = moodNow() === 'manual';
    box.hidden = !man;
    if (XW.lightMarkers) XW.lightMarkers(man && current === 'setelan');
    if (!man) { box.innerHTML = ''; return; }
    var cfg = lightCfg(), en = I18N && I18N.lang() === 'en';
    var rng = function (path, lab, v, min, max, step, unit) {
      return '<label class="lt__r"><span>' + lab + '</span><b>' + (unit === 'K' ? Math.round(v) + ' K' : unit === '°' ? Math.round(v) + '°' : unit === 'm' ? (+v).toFixed(1) + ' m' : (+v).toFixed(2)) + '</b>' +
        '<input class="rng" type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '" data-lt="' + path + '" data-u="' + unit + '" style="--p:' + ((v - min) / (max - min) * 100).toFixed(1) + '%"></label>';
    };
    box.innerHTML = '<div class="lt__amb">' + rng('ambient', T('Cahaya ruang (ambient)'), cfg.ambient, 0, 2, .05, '') + '</div>' +
      cfg.lights.map(function (l, i) {
        return '<div class="lt' + (l.on ? '' : ' is-off') + '" data-li="' + i + '">' +
          '<div class="lt__h"><b>' + T('Lampu {n}', { n: i + 1 }) + '</b><div class="seg seg--sm">' + LIGHT_TYPES.map(function (t) { return '<button type="button" data-lt-type="' + t[0] + '" class="' + (l.type === t[0] ? 'is-on' : '') + '">' + (en ? t[2] : t[1]) + '</button>'; }).join('') + '</div></div>' +
          '<div class="lt__t"><button type="button" class="mini' + (l.on ? ' is-on' : '') + '" data-lt-on>' + (l.on ? T('Nyala') : T('Mati')) + '</button>' +
          (l.type !== 'point' ? '<button type="button" class="mini' + (l.shadow ? ' is-on' : '') + '" data-lt-sh>' + T('Bayangan') + (l.shadow ? ' ✓' : '') + '</button>' : '') +
          '<button type="button" class="rm" data-lt-rm>' + T('Hapus') + '</button></div>' +
          rng(i + '.int', T('Kecerahan'), l.int, 0, 4, .05, '') + rng(i + '.k', T('Suhu warna'), l.k, 2200, 7000, 100, 'K') +
          rng(i + '.az', T('Arah'), l.az, -180, 180, 1, '°') + rng(i + '.el', T('Ketinggian'), l.el, 2, 89, 1, '°') + rng(i + '.dist', T('Jarak'), l.dist, 1.5, 12, .1, 'm') +
        '</div>';
      }).join('') +
      (cfg.lights.length < 6 ? '<button type="button" class="btn btn--line btn--full" data-lt-add><svg><use href="#i-plus"/></svg><span>' + T('Tambah lampu') + '</span></button>' : '') +
      '<button type="button" class="btn btn--ghost btn--full" data-lt-reset><span>' + T('Kembali ke awal') + '</span></button>';
  }
  function saveLights(cfg, rebuild) {
    store.set('xv5_lights', cfg);
    cancelAnimationFrame(lightRaf);
    lightRaf = requestAnimationFrame(function () { if (XW.ok && XW.setLighting) XW.setLighting(cfg); });
    if (rebuild) renderLights();
  }
  $('#setLights') && $('#setLights').addEventListener('input', function (e) {
    var t = e.target; if (!t.dataset.lt) return;
    var cfg = lightCfg(), p = t.dataset.lt.split('.'), v = +t.value;
    if (p.length === 1) cfg[p[0]] = v; else cfg.lights[+p[0]][p[1]] = v;
    t.style.setProperty('--p', ((v - t.min) / (t.max - t.min) * 100).toFixed(1) + '%');
    var u = t.dataset.u, b = t.parentNode.querySelector('b'); if (b) b.textContent = u === 'K' ? Math.round(v) + ' K' : u === '°' ? Math.round(v) + '°' : u === 'm' ? v.toFixed(1) + ' m' : v.toFixed(2);
    saveLights(cfg, false);
  });
  $('#setLights') && $('#setLights').addEventListener('click', function (e) {
    var cfg = lightCfg(), card = e.target.closest('[data-li]'), l = card ? cfg.lights[+card.dataset.li] : null, b;
    if ((b = e.target.closest('[data-lt-type]')) && l) { l.type = b.dataset.ltType; if (l.type === 'point') l.shadow = false; saveLights(cfg, true); return; }
    if (e.target.closest('[data-lt-on]') && l) { l.on = !l.on; saveLights(cfg, true); return; }
    if (e.target.closest('[data-lt-sh]') && l) { l.shadow = !l.shadow; saveLights(cfg, true); return; }
    if (e.target.closest('[data-lt-rm]') && card) { cfg.lights.splice(+card.dataset.li, 1); saveLights(cfg, true); return; }
    if (e.target.closest('[data-lt-add]')) { cfg.lights.push({ type: 'spot', on: true, int: .8, k: 4000, az: -60, el: 40, dist: 6, shadow: false }); saveLights(cfg, true); return; }
    if (e.target.closest('[data-lt-reset]')) { store.set('xv5_lights', null); saveLights(lightCfg(), true); }
  });
  enter.setelan = function () { if (XW.lightMarkers) XW.lightMarkers(moodNow() === 'manual'); };
  leave.setelan = function () { if (XW.lightMarkers) XW.lightMarkers(false); };

  var bgNow = function () { var b = store.get('xv5_bg', 'default'); return /^(studio|classic|grid)$/.test(b) ? b : 'default'; };
  // putar bebas (menu klik kanan): on = geser latar mengubah arah kamera & klik tengah menggeser; off = geser di mana pun hanya memutar objek kiri-kanan
  var freeNow = function () { return store.get('xv5_free', 1) !== 0; };
  function applyFree() { if (XW.ok && XW.setFree) XW.setFree(freeNow()); }
  var plinthNow = function () { return store.get('xv5_plinth', 1) !== 0; };
  /* C78: refleksi lantai 4 tingkat (0 Off · 1 Low · 2 Mid · 3 High, bawaan High) — Pengaturan & klik kanan. Kunci lama xv5_refl (0/1/2 = Off/Rendah/Tinggi) dipetakan. */
  function reflNow() { var v = store.get('xv5_refl4', null); if (v == null) { var o = store.get('xv5_refl', null); v = o == null ? 3 : [0, 1, 3][o] != null ? [0, 1, 3][o] : 3; } return Math.max(0, Math.min(3, v | 0)); }
  function reflSet(v) { store.set('xv5_refl4', v); if (XW.setFloorRefl) XW.setFloorRefl(v); }
  function applyPlinth() { if (XW.ok && XW.setPlinthOn) XW.setPlinthOn(plinthNow()); }
  // Garis & Neon: warna pilihan per jenis; kotak warna tetap terbuka saat warna diganti
  var BG_DEF = { grid: '#e8e2d6', neon: '#22e1ff' };   // garis: satu warna untuk pengguna (pemilik 25 Okt)
  var BG_SW = ['#22e1ff', '#2f7bff', '#8b5cff', '#ff2bd6', '#ff3b5c', '#ff7a1a', '#ffd23f', '#a6ff3c', '#2bffb0', '#bfa274', '#e8e2d6', '#6f6a64'];
  var bgHexNow = function (b) { return BG_DEF[b] || '#e8e2d6'; };   // warna tersimpan lama diabaikan: pengguna tidak memilih warna
  var bgBox = false;   // kotak warna hanya di Developer Settings
  function applyBg() { if (XW.ok && XW.setBackground) XW.setBackground(bgNow(), BG_DEF[bgNow()] ? bgHexNow(bgNow()) : null); }
  function renderBgC() {
    var box = $('#setBgC'), b = bgNow(), on = !!BG_DEF[b] && bgBox; if (!box) return;
    box.hidden = !on; if (!on) return;
    var cur = bgHexNow(b).toLowerCase();
    box.innerHTML = '<p class="bgc__h">' + T(b === 'neon' ? 'Warna neon' : 'Warna garis') + '</p><div class="bgc__sw">' +
      BG_SW.map(function (h) { return '<button type="button" class="' + (h === cur ? 'is-on' : '') + '" data-bgc="' + h + '" style="--sw:' + h + '" aria-label="' + h + '"></button>'; }).join('') +
      '<label class="bgc__pick' + (BG_SW.indexOf(cur) < 0 ? ' is-on' : '') + '" title="' + T('Warna lain') + '"' + (BG_SW.indexOf(cur) < 0 ? ' style="--sw:' + cur + '"' : '') + '><input type="color" value="' + cur + '" data-bgc-in></label></div>';
  }
  $('#setBg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-bg]'); if (!b) return;
    store.set('xv5_bg', b.dataset.bg); applyBg(); renderSettings();
  });
  function setBgColor(h) { store.set('xv5_bgc_' + bgNow(), h); if (XW.ok && XW.setBackgroundColor) XW.setBackgroundColor(h); }
  $('#setBgC').addEventListener('click', function (e) { var b = e.target.closest('[data-bgc]'); if (!b) return; setBgColor(b.dataset.bgc); renderBgC(); });
  $('#setBgC').addEventListener('input', function (e) { if (!e.target.matches('[data-bgc-in]')) return; setBgColor(e.target.value); var l = e.target.parentNode; l.style.setProperty('--sw', e.target.value); });
  $('#setBgC').addEventListener('change', function (e) { if (e.target.matches('[data-bgc-in]')) renderBgC(); });
  // efek render: Klasik (seperti semula) · Realistis (HDRI suasana + bayangan kontak + ambient occlusion)
  var lookNow = function () { return store.get('xv5_look', 'classic') === 'real' ? 'real' : 'classic'; };
  function applyLook() { var r = lookNow() === 'real'; if (XW.ok && XW.setLook) XW.setLook({ hdr: r, contact: r, ao: r }); }
  $('#setLook').addEventListener('click', function (e) { var b = e.target.closest('[data-look]'); if (!b) return; store.set('xv5_look', b.dataset.look); applyLook(); renderSettings(); });
  $('#setMood').addEventListener('click', function (e) { var b = e.target.closest('[data-mood]'); if (!b) return; store.set('xv5_mood', b.dataset.mood); applyLighting(); renderSettings(); });
  function renderSettings() {
    $$('#setMood [data-mood]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.mood === moodNow()); });
    renderLights();
    $$('#setLang [data-lang]').forEach(function (b) { b.classList.toggle('is-on', I18N ? b.dataset.lang === I18N.lang() : b.dataset.lang === 'en'); });
    $$('#setTheme [data-theme]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.theme === themeNow()); });
    $$('#setBg [data-bg]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.bg === bgNow()); });
    renderBgC();
    $$('#setLook [data-look]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.look === lookNow()); });
    $$('#setRefl [data-refl]').forEach(function (b) { b.classList.toggle('is-on', +b.dataset.refl === reflNow()); });
    $$('#setDims [data-dims]').forEach(function (b) { b.classList.toggle('is-on', +b.dataset.dims === store.get('xv5_dims', 0)); });
    $$('#setCzl [data-czl]').forEach(function (b) { b.classList.toggle('is-on', +b.dataset.czl === czlNow()); });
    var hk = XW.human ? XW.human() : false; $$('#setHuman [data-hum]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.hum === String(hk || 0)); });
    $$('#setGfx [data-gfx]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.gfx === gfxNow()); });
    renderHd();
  }
  /* ---------- PERFORMA (Q2/Q5/Q7): grafis & paket HD ---------- */
  // C125: satu pintu ganti Grafis (Pengaturan, notifikasi berat, notifikasi tanpa GPU) → kualitas panggung, pantulan, blur, foto Galeri
  function setGfx(g) {
    var was = gfxNow(); store.set('xv5_gfx', g);
    var o = gfxOpts(g);
    if (XW.ok && XW.setQuality) { XW.setQuality(o.quality, !!o.qLock); XW.autoUp = o.autoUp || 0; }
    if ((was === 'lite') !== (g === 'lite')) { liteRefl(g === 'lite'); html.classList.toggle('gfx-lite', g === 'lite'); gwReload(); }
    renderSettings();
  }
  $('#setGfx').addEventListener('click', function (e) {
    var b = e.target.closest('[data-gfx]'); if (!b) return;
    setGfx(b.dataset.gfx);
  });
  /* C125: perangkat berat → notifikasi sekali per perangkat (hanya di Otomatis; Ringan/Tinggi = pilihan pengguna sendiri).
     Perangkat tanpa GPU yang dibuka langsung Ringan → notifikasi sekali, tombol kembali ke Otomatis. */
  if (window.XW) XW.onLag = function () {
    if (gfxNow() !== 'auto') return;
    noticeOnce('xv5_lagAsk', T('Perangkat ini terasa berat'), { t: T('Pakai mode ringan'), fn: function () { setGfx('lite'); notice(T('Mode ringan aktif')); } }, 9000);
  };
  function gfxHello() {
    if (!GFX_NOGPU || gfxNow() !== 'lite') return;
    noticeOnce('xv5_liteHi', T('Mode ringan aktif'), { t: T('Kualitas penuh'), fn: function () { store.set('xv5_lagAsk', 1); setGfx('auto'); } }, 9000);
  }
  var HD = { run: false, done: 0, total: 0, bytes: 0, all: 0 }, HD_CACHE = 'xv-assets-v1';
  function swReg() { return 'serviceWorker' in navigator ? navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { return null; }) : Promise.resolve(null); }
  if (!LOCAL_HOST || store.get('xv5_hd', 0)) swReg();   // lokal (pengembangan): hanya bila paket HD dipakai, agar model baru langsung terlihat
  function renderHd() {
    var b = $('#setHd'), rm = $('#setHdRm'), bar = $('#setHdBar'); if (!b) return;
    var mb = function (n) { return (n / 1048576).toFixed(0) + ' MB'; }, at = store.get('xv5_hdAt', 0), pct = HD.total ? Math.round(HD.done / HD.total * 100) : 0;
    b.textContent = HD.run ? T('Jeda') + ' · ' + pct + '%' : HD.total && HD.done < HD.total ? T('Lanjutkan') + ' · ' + pct + '%' : at ? T('Tersimpan') + ' ✓' : T('Unduh') + (HD.all ? ' ' + mb(HD.all) : '');
    b.classList.toggle('is-on', !!at && !HD.run);
    rm.hidden = !(at || HD.done) || HD.run;
    bar.hidden = !HD.run && !(HD.total && HD.done < HD.total);
    $('i', bar).style.width = pct + '%';
  }
  function hdStart() {
    if (!('caches' in window)) { notice(T('Browser ini tidak mendukung penyimpanan offline')); return; }
    if (HD.run) { HD.run = false; renderHd(); return; }   // jeda
    HD.run = true; store.set('xv5_hd', 1); swReg(); renderHd();
    fetch('../assets/manifest.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (m) {
      HD.total = m.files.length; HD.all = m.bytes; HD.done = 0; HD.bytes = 0;
      return caches.open(HD_CACHE).then(function (c) {
        var i = 0;
        var next = function () {
          if (!HD.run) return Promise.resolve();
          var f = m.files[i++]; if (!f) return Promise.resolve();
          var u = new URL('../' + f.p, location.href).href;
          return c.match(u).then(function (hit) { if (!hit) return fetch(u).then(function (r) { if (r.ok) return c.put(u, r); }); })
            .catch(function () {}).then(function () { HD.done++; HD.bytes += f.b; if (HD.done % 8 === 0 || HD.done === HD.total) renderHd(); return next(); });
        };
        return Promise.all([next(), next(), next()]);
      });
    }).then(function () {
      if (HD.run && HD.done >= HD.total) { HD.run = false; store.set('xv5_hdAt', Date.now()); notice(T('Paket HD tersimpan di perangkat')); }
      renderHd();
    }).catch(function () { HD.run = false; renderHd(); notice(T('Paket HD gagal diunduh — coba lagi')); });
  }
  $('#setHd').addEventListener('click', hdStart);
  $('#setHdRm').addEventListener('click', function () {
    HD.run = false; HD.done = HD.total = 0;
    (window.caches ? caches.delete(HD_CACHE) : Promise.resolve()).then(function () { store.set('xv5_hdAt', 0); store.set('xv5_hd', 0); renderHd(); notice(T('Paket HD dihapus dari perangkat')); });
  });
  $('#setCzl').addEventListener('click', function (e) { var b = e.target.closest('[data-czl]'); if (!b) return; store.set('xv5_czl', +b.dataset.czl); czPickerClose(); renderSettings(); insets(); });
  // manusia skala dari Pengaturan (tanpa klik kanan — juga untuk layar sentuh)
  $('#setHuman') && $('#setHuman').addEventListener('click', function (e) { var b = e.target.closest('[data-hum]'); if (!b || !XW.human) return; var k = b.dataset.hum === '0' ? false : b.dataset.hum; store.set('xv5_human', XW.human(k) || 0); renderSettings(); });
  $('#setRefl').addEventListener('click', function (e) { var b = e.target.closest('[data-refl]'); if (b) { reflSet(+b.dataset.refl); renderSettings(); } });
  $('#setDims').addEventListener('click', function (e) { var b = e.target.closest('[data-dims]'); if (!b) return; store.set('xv5_dims', +b.dataset.dims); renderSettings(); });
  $('#setLang').addEventListener('click', function (e) { var b = e.target.closest('[data-lang]'); if (b && I18N) I18N.set(b.dataset.lang); });
  $('#setTheme').addEventListener('click', function (e) { var b = e.target.closest('[data-theme]'); if (b) setTheme(b.dataset.theme); });
  renderSettings();

  /* ======================================================================
     PROFIL — akun · pesanan · rancangan tersimpan · alamat
     Tanpa akun pun pesanan & rancangan tetap tersimpan di perangkat ini.
     ====================================================================== */
  var STATUS = { pending: 'Menunggu pembayaran', paid: 'Dibayar', failed: 'Pembayaran belum berhasil', cancelled: 'Dibatalkan', expired: 'Kedaluwarsa' };
  /* Status pesanan (pemilik no. 225, 23 Des: "status yang bisa di check di hig sistem, bentuknya sama seperti status
     pembelian di xionco chat"). Lima tahap yang dikabarkan ke pelanggan di XIONCO Chat (pemilik 6 Nov), dari status HIG
     pesanan = barangnya yang paling belum maju (XIONCO Chat docs/HIG-peta-data.md). Di HIG, Proses QC dan Packing datang
     sesudah Selesai Produksi, jadi di sini ikut "Selesai produksi" supaya tahap tidak pernah mundur. Pending dan Proses
     Produksi (Re) tidak tampil sendiri: tahap terakhir tetap tampil, kabarnya dikirim admin (XIONCO Chat alur 5.4, 5.5).
     Dari server (tim IT): o.hig = { status, log: [{ t, status }], kirim: { jenis: 'Armada sendiri' | 'Kurir', kurir, resi, url, driver } }.
     Belum ada o.hig (pratinjau): pesanan yang sudah dibayar = Pesanan diterima sejak waktu bayar. */
  var STG = [['Pesanan diterima', 'bag'], ['Pesanan diproses', 'factory'], ['Selesai produksi', 'cube'], ['Dalam pengiriman', 'truck'], ['Selesai', 'check']];
  var HIG_STEP = { 'Print PO-DO': 0, 'Pengiriman Bahan': 1, 'Proses Produksi': 1, 'Proses Produksi (Re)': 1, 'Selesai Produksi': 2, 'Proses QC dan Packing': 2, 'Standby Pengiriman': 2, 'Dalam Pengiriman': 3, 'Selesai': 4 };
  // kabar per status HIG = templat XIONCO Chat 5.1 (gaya rumah 15 Des: profesional, tanpa sapaan, tanpa emoji), tanpa nomor pesanan
  var HIG_MSG = { 'Print PO-DO': 'Pesanan sudah kami terima dan masuk antrean produksi.', 'Pengiriman Bahan': 'Pesanan sedang disiapkan untuk produksi.', 'Proses Produksi': 'Pesanan sedang dalam proses produksi.', 'Proses Produksi (Re)': 'Pesanan sedang dalam proses produksi.', 'Selesai Produksi': 'Pesanan sudah selesai diproduksi.', 'Proses QC dan Packing': 'Pesanan sedang dalam pengecekan kualitas dan pengemasan.', 'Standby Pengiriman': 'Pesanan sudah siap dikirim. Jadwal pengirimannya akan kami kabarkan.', 'Selesai': 'Pesanan sudah diterima. Terima kasih telah memilih XIONCO.' };
  // contoh tampilan untuk pemilik (provider kosong + ?xhig=0…4): tahap itu dengan waktu contoh, ditandai "Contoh tampilan"
  function oHigSample(o) {
    var n = +((String(location.search).match(/[?&]xhig=([0-4])\b/) || [])[1]);
    if (XPAY.provider || isNaN(n) || o.status !== 'paid') return null;
    // contoh: tahap pertama pada jam pesanan dibuat, tahap berikutnya tiap 2 hari (tidak pernah sebelum tanggal pesanan)
    var ST = ['Print PO-DO', 'Proses Produksi', 'Standby Pengiriman', 'Dalam Pengiriman', 'Selesai'], t0 = o.created || Date.now(), log = [];
    for (var i = 0; i <= n; i++) log.push({ t: t0 + i * 2 * 864e5, status: ST[i] });
    return { status: ST[n], log: log, kirim: n >= 3 ? { jenis: o.service === 'kargo' ? 'Kurir' : 'Armada sendiri' } : null, sample: true };
  }
  function oHig(o) {
    if (o.status !== 'paid') return null;
    var h = o.hig || oHigSample(o), paid = (o.events || []).filter(function (x) { return x.s === 'paid'; })[0], t0 = paid ? paid.t : o.created;
    if (!h) return { step: 0, status: 'Print PO-DO', at: [t0], kirim: null };
    var at = [];
    (h.log || []).forEach(function (x) { var st = HIG_STEP[x.status]; if (st == null) return; for (var i = 0; i <= st; i++) if (at[i] == null) at[i] = x.t; });
    if (at[0] == null) at[0] = t0;
    var step = HIG_STEP[h.status]; if (step == null) step = at.length - 1;   // Pending / status lain: tahap terakhir yang sudah tercapai
    return { step: step, status: h.status, at: at, kirim: h.kirim || null, sample: !!h.sample, dead: h.status === 'Dibatalkan' };
  }
  function oKirim(k) {
    if (!k) return '';
    if (k.jenis === 'Armada sendiri') return T('Armada XIONCO') + (k.driver ? ' · ' + T('driver {n}', { n: k.driver }) : '');
    return k.kurir || T('Kurir pihak ketiga');
  }
  function oMsg(h) {
    if (h.step === 3 && h.status === 'Dalam Pengiriman') {
      var k = h.kirim || {};
      if (k.jenis === 'Armada sendiri') return T('Pesanan sedang dalam pengiriman oleh armada XIONCO.');
      return k.kurir && k.resi ? T('Pesanan sudah dikirim melalui {k}, nomor resi {r}.', { k: k.kurir, r: k.resi }) : k.kurir ? T('Pesanan sudah dikirim melalui {k}.', { k: k.kurir }) : T('Pesanan sudah dikirim.');
    }
    return T(HIG_MSG[h.status] || HIG_MSG[['Print PO-DO', 'Proses Produksi', 'Standby Pengiriman', 'Dalam Pengiriman', 'Selesai'][h.step]] || '');
  }
  function oWhen(t) { var L = I18N && I18N.lang() === 'en' ? 'en-GB' : 'id-ID', d = new Date(t); return d.toLocaleDateString(L, { day: 'numeric', month: 'short' }) + ' · ' + d.toLocaleTimeString(L, { hour: '2-digit', minute: '2-digit' }).replace(':', '.'); }
  // tanggal dan jam dua baris di garis mendatar (kolom sempit di ponsel), satu baris bertitik di garis tegak (x10.css)
  function oWhenHtml(t) { var p = oWhen(t).split(' · '); return '<time>' + esc(p[0]) + '</time><time>' + esc(p[1] || '') + '</time>'; }
  // garis tahap seperti Perjalanan pesanan di XIONCO Chat: bulatan berikon, nama tahap, tanggal · jam
  function oStepsHtml(h) {
    return '<div class="pf-stw"><ol class="pf-st" aria-label="' + esc(T('Perjalanan pesanan')) + '">' + STG.map(function (g, i) {
      var done = i < h.step || (i === h.step && i === STG.length - 1), cur = i === h.step && !done;
      return '<li class="' + (done ? 'is-done' : cur ? 'is-cur' : '') + '"' + (i === h.step ? ' aria-current="step"' : '') + '><span class="pf-st__dot"><svg><use href="#i-' + (done ? 'check' : g[1]) + '"/></svg></span><b>' + T(g[0]) + '</b>' +
        (h.at[i] != null && i <= h.step ? '<span>' + oWhenHtml(h.at[i]) + '</span>' : '') + '</li>';
    }).join('') + '</ol></div>';
  }
  // ruas kecil di daftar pesanan (seperti bar enam ruas XIONCO Chat): selesai, sekarang, belum
  function oSegs(h) { return '<span class="pf-segs" aria-hidden="true">' + STG.map(function (g, i) { return '<i class="' + (i < h.step || (i === h.step && i === STG.length - 1) ? 'd' : i === h.step ? 'c' : '') + '"></i>'; }).join('') + '</span>'; }
  var EVT = { created: 'Pesanan dibuat', paid: 'Pembayaran diterima', failed: 'Pembayaran belum berhasil', expired: 'Batas waktu bayar habis', cancelled: 'Pesanan dibatalkan', shipped: 'Dalam pengiriman', done: 'Selesai',
    shipPaid: 'Ongkir dibayar', jadwal: 'Jadwal kirim diajukan', retur: 'Pengembalian diajukan', masalah: 'Masalah dilaporkan', nilai: 'Nilai dikirim' };
  var pfTab = 'pesanan', pfOrder = null, pfChg = false, pfRmO = null;
  var pfAf = { form: {}, q: '', hits: null, near: false, manual: false, other: false, map: false, open: false, editId: null, rm: null };
  var pfLook = { o: '', ph: '', err: '' };
  function pfAfReset() { pfAf.form = { label: 'Rumah', acc: { type: 'Rumah', floor: '1' } }; pfAf.q = ''; pfAf.hits = null; pfAf.near = false; pfAf.manual = false; pfAf.other = false; pfAf.map = false; pfAf.open = false; pfAf.editId = null; }
  pfAfReset();
  var designs = function () { return store.get('xv5_designs', []); };
  var allOrders = function () { return store.get('xv5_orders', []); };
  // yang tampil di Profil: milik akun yang masuk + pesanan tamu di perangkat ini; sesudah Keluar hanya pesanan tamu
  // (pesanan akun dibuka lagi lewat Masuk atau isian Lacak dengan nomor pesanan + nomor WhatsApp)
  var pfLookId = null;   // pesanan yang dibuka lewat isian Lacak (nomor pesanan + nomor WhatsApp cocok)
  function myOrders() { var u = me(); return allOrders().filter(function (x) { return !x.account || (u && x.account === u.id); }); }
  function pfTop() { var sc = $('#panel .pane[data-pane="profil"] .pane__scroll'); if (sc) sc.scrollTop = 0; }
  function dtText(t) { return new Date(t).toLocaleString(I18N && I18N.lang() === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function oEvent(o, s) { (o.events = o.events || [{ t: o.created, s: 'created' }]).push({ t: Date.now(), s: s }); }
  function pfThumb(i) { var p = i && !i.custom && !i.quote && byId[i.id]; return p ? thumbImg(p, src(i.img || p.img, 768)) : '<svg><use href="#i-' + (i && (i.custom || i.quote) ? 'ruler' : 'truck') + '"/></svg>'; }
  function oName(o) { var it = o.items || [], f = it[0] || {}; return (f.name || o.id) + (it.length > 1 ? ' ' + T('dan {n} lainnya', { n: it.length - 1 }) : ''); }
  var oDead = function (o) { var h = o.status === 'paid' && o.hig; return /^(failed|cancelled|expired)$/.test(o.status) || !!(h && h.status === 'Dibatalkan'); };
  function oTag(o) {
    var h = oHig(o), lab = h && !h.dead ? STG[h.step][0] : oDead(o) && o.status === 'paid' ? 'Dibatalkan' : STATUS[o.status] || o.status;
    var ic = h && !h.dead ? STG[h.step][1] : o.status === 'pending' ? 'clock' : 'close';
    return '<span class="tag pf-tag' + (h && h.step === STG.length - 1 ? ' tag--ok' : o.status === 'pending' || (h && !h.dead) ? ' tag--gold' : '') + '"><svg><use href="#i-' + ic + '"/></svg>' + T(lab) + '</span>';
  }
  /* ---- no. 229–230 Profil (pemilik 24 Des): "sekarang masuk ke profile user. apa aja yang seharusnya ada di sana?", lalu
     "1. masa garansi ikuti bot. 2. invoice nanti dari hig system 3. tidak bisa ubah. 4. tidak perlu ada 5. ada" (V10_RISET_UX.md §11).
     Pesanan berjalan di atas · invoice dari HIG · Garansi per barang · Disimpan · data perusahaan · kabar WhatsApp · Data saya.
     Pesanan tidak bisa diubah (tanpa tombol ubah / ganti alamat); tanpa servis di luar garansi.
     Data dari HIG: o.hig.invoice {no, url} → tombol Unduh invoice. Pratinjau: ?xinv=1. ---- */
  function oLive(o) {
    if (oDead(o)) return false;
    if (o.status === 'pending') return true;
    var hg = oHig(o); return o.status === 'paid' && !(o.delivered || (hg && hg.step === STG.length - 1));
  }
  function pfRowAct(o) {
    var hg = oHig(o), b = '';
    if (o.status === 'pending') b = '<button class="mini mini--gold" type="button" data-pf-resume="' + esc(o.id) + '">' + T('Bayar sekarang') + '</button>';
    else if (o.status === 'paid' && hg && hg.step <= 2 && !o.jadwal && !(o.hig && o.hig.jadwal)) b = '<button class="mini mini--gold" type="button" data-pf-jad="' + esc(o.id) + '">' + T('Atur jadwal kirim') + '</button>';
    return b ? '<div class="list__acts">' + b + '</div>' : '';
  }
  function pfOpenForm(oid, k, d) {
    pfOrder = oid; pfTab = 'pesanan'; pfRmO = null; pfF = { o: oid, k: k, d: d || {} }; renderProfile();
    var fm = $('#pfBody [data-pf-form="' + k + '"]'); if (fm) { fm.scrollIntoView({ block: 'start', behavior: REDUCED ? 'auto' : 'smooth' }); fm.focus({ preventScroll: true }); }
  }
  var xInv = function () { try { return new URLSearchParams(location.search).get('xinv') === '1'; } catch (e) { return false; } };
  function pfInvHtml(o) {
    if (o.status !== 'paid' || oDead(o)) return '';
    var iv = o.hig && o.hig.invoice, smp = !iv && xInv(), co = o.company;
    if (!iv && !smp && !co) return '';
    return '<section class="pf-sec pf-inv"><p class="sh"><span>' + T('Invoice') + '</span></p>' + (co ? '<p class="txt">' + esc(T('Atas nama {n}', { n: co.name })) + '</p>' : '') +
      (iv && iv.url ? '<a class="btn btn--line" href="' + esc(iv.url) + '" target="_blank" rel="noopener"><span>' + esc(iv.no ? T('Unduh invoice {no}', { no: iv.no }) : T('Unduh invoice')) + '</span></a>'
        : smp ? '<div class="pf-inv__r"><button type="button" class="btn btn--line" data-pf-inv><span>' + T('Unduh invoice') + '</span></button><span class="tag">' + T('Contoh tampilan') + '</span></div>'
        : '<p class="note">' + T('Invoice dari tim kami muncul di sini setelah terbit.') + '</p>') + '</section>';
  }
  // Garansi per barang: dari tanggal diterima; cara merawat hanya untuk yang ada datanya di XIONCO Chat (sofa, cermin akrilik)
  var CARE = {
    sofa: ['Kain: divakum; noda segera dilap kain sedikit basah, tanpa digosok.', 'Kulit sintetis: dilap kain lembap.', 'Suede (URUZ): ditepuk dengan kain kering.',
      'Hindari alkohol, pembersih keras, dan matahari langsung.', 'Noda sulit: tes air sabun ringan di bagian yang tersembunyi dulu.'],
    cermin: ['Lap dengan kain microfiber lembut; jangan dilap saat masih berdebu.', 'Hindari spons kasar, alkohol, thinner, dan aseton.']
  };
  function pfWarItems() {
    var out = [];
    myOrders().forEach(function (o) {
      if (o.status !== 'paid' || oDead(o)) return;
      var dl = pfRet(o, oHig(o)).dl; if (!dl) return;
      (o.items || []).forEach(function (i, k) { if (!i.quote) out.push({ o: o, i: i, k: k, dl: dl, kind: warKind(i.custom ? null : byId[i.id], i.custom || null) }); });
    });
    return out;
  }
  var addMon = function (t, m) { var d = new Date(t); d.setMonth(d.getMonth() + m); return d.getTime(); };
  function pfWarHtml(wi) {
    if (!wi.length) return '<div class="empty-card is-on"><p class="txt">' + T('Barang muncul di sini setelah pesanan diterima, lengkap dengan masa garansinya.') + '</p><a class="btn btn--line" href="#/info/garansi"><span>' + T('Ketentuan garansi') + '</span></a></div>';
    return '<ul class="list pf-w">' + wi.map(function (w) {
      var i = w.i, rows = WAR[w.kind] || null, on = false, p = byId[i.id];
      var kv = rows ? '<dl class="kv pf-kv pf-w__kv">' + rows.map(function (r) {
        var end = addMon(w.dl, r[1]), ok = Date.now() < end; if (ok) on = true;
        return '<dt>' + T(r[0]) + ' · ' + T('{n} bulan', { n: r[1] }) + '</dt><dd>' + (ok ? esc(T('Sampai {d}', { d: dateText(end) })) : '<span class="pf-none">' + esc(T('Berakhir {d}', { d: dateText(end) })) + '</span>') + '</dd>';
      }).join('') + '</dl>'
        : '<p class="note pf-w__q">' + T('Masa garansi produk ini ditanyakan ke tim kami.') + ' <a href="' + wa(T('Halo XIONCO, saya ingin menanyakan garansi {n} dari pesanan {id}.', { n: i.name, id: w.o.id })) + '" target="_blank" rel="noopener">' + T('Tanya lewat WhatsApp') + '</a></p>';
      var care = w.kind === 'sofa' ? CARE.sofa : p && /^acrylic-mirror/.test(p.id) ? CARE.cermin : null;
      return '<li><div class="list__th">' + pfThumb(i) + '</div><div><p class="list__n"><span>' + esc(i.name) + '</span>' + (i.custom ? '<span class="tag tag--gold">Custom</span>' : '') + '</p>' +
        (i.variant ? '<p class="list__v">' + esc(i.variant) + '</p>' : '') + '<p class="list__v">' + esc(T('Diterima {d}', { d: dateText(w.dl) }) + ' · ' + w.o.id) + '</p>' + kv +
        (on ? '<div class="list__acts"><button class="mini mini--gold" type="button" data-pf-klaim="' + esc(w.o.id + '|' + w.k) + '">' + T('Klaim garansi') + '</button></div>' : '') +
        (care ? '<details class="pf-care"><summary>' + T('Cara merawat') + '</summary><ul>' + care.map(function (c) { return '<li>' + esc(T(c)) + '</li>'; }).join('') + '</ul></details>' : '') + '</div></li>';
    }).join('') + '</ul><p class="note pf-w__n">' + T('Garansi dihitung sejak barang diterima.') + ' <a href="#/info/garansi">' + T('Ketentuan garansi') + '</a></p>';
  }
  // Disimpan (pemilik: "ada"): daftar ♥ yang sama dengan panel Tas; Bandingkan tetap di Tas
  function svList() { return typeof saved !== 'undefined' && saved ? saved : []; }
  function pfSavedHtml() {
    var sv = svList();
    if (!sv.length) return '<div class="empty-card is-on"><p class="txt">' + T('Belum ada produk disimpan. Ketuk ikon hati di halaman produk untuk menyimpannya.') + '</p><a class="btn btn--line" href="#/koleksi" data-go="koleksi"><span>' + T('Lihat koleksi') + '</span></a></div>';
    return '<ul class="list">' + sv.map(function (x) {
      var l = svLine(x); if (!l) return '';
      return '<li data-psv="' + esc(x.id) + '"><div class="list__th" data-psv-open>' + thumbOf(l) + '</div><div><p class="list__n"><span>' + esc(l.p.name) + '</span></p>' +
        '<p class="list__v">' + esc(String(l.c.label || l.p.type || '').split(' · ').map(function (y) { return T(y); }).join(' · ')) + '</p><p class="list__p">' + rupiah(l.c.price) + '</p>' +
        '<div class="list__acts"><button class="mini mini--gold" type="button" data-psv-bag>' + T('Tambah ke tas') + '</button><button class="mini" type="button" data-psv-open>' + T('Lihat') + '</button></div></div>' +
        '<div class="list__r"><button class="rm" type="button" data-psv-rm>' + T('Hapus') + '</button></div></li>';
    }).join('') + '</ul>' + (sv.length > 1 ? '<a class="lnk" href="#/tas" data-go="tas"><span>' + T('Bandingkan di Tas') + '</span><svg><use href="#i-arrow"/></svg></a>' : '');
  }
  // Akun › invoice atas nama perusahaan (XIONCO non-PKP: tanpa PPN dan faktur pajak — XIONCO Chat)
  function pfCoHtml(u) {
    var c = u.company || {};
    return '<section class="pf-row"><p class="sh"><span>' + T('Invoice atas nama perusahaan') + '</span></p><form class="form pf-co" id="pfCoForm" novalidate>' +
      fldH({ lab: T('Nama perusahaan (PT / CV)'), opt: true, attr: ' data-co="name"', ac: 'organization', ekh: 'next', val: c.name, max: 120 }) +
      fldH({ lab: T('Alamat perusahaan'), opt: true, area: true, rows: 2, attr: ' data-co="addr"', ac: 'street-address', val: c.addr, max: 300 }) +
      '<p class="note">' + T('Dipakai di invoice pesanan berikutnya. Kosongkan bila belanja pribadi. XIONCO bukan PKP, jadi harga tanpa PPN dan tanpa faktur pajak.') + '</p>' +
      '<button class="btn btn--line btn--full" type="submit"><span>' + T('Simpan data perusahaan') + '</span></button></form></section>';
  }
  function pfCoSave(f) {
    var c = {}; $$('[data-co]', f).forEach(function (i) { c[i.dataset.co] = i.value.trim(); });
    XA.update({ company: c.name ? { name: c.name, addr: c.addr || '' } : undefined });
    notice(T(c.name ? 'Data perusahaan disimpan' : 'Data perusahaan dihapus')); renderProfile();
  }
  // Akun › Data saya (UU 27/2022 PDP: hak salinan dan hapus). Pratinjau: dari perangkat ini; live: permintaan tercatat ke server.
  var pfDel = false;
  function pfDataHtml() {
    return '<section class="pf-row"><p class="sh"><span>' + T('Data saya') + '</span></p><p class="note">' + T('Unduh salinan data akun Anda, atau hapus akun ini.') + (XA.mode === 'preview' ? ' ' + T('Pratinjau: data diambil dari perangkat ini.') : '') + '</p>' +
      (pfDel ? '<p class="txt">' + T('Hapus akun ini? Nama, nomor, email, dan alamat di akun ini dihapus dan tidak bisa dipulihkan. Catatan transaksi yang wajib disimpan menurut aturan pajak tetap disimpan toko.') + '</p>' +
          '<div class="co-acts"><button type="button" class="btn btn--gold" data-pf-del-yes><span>' + T('Ya, hapus akun') + '</span></button><button type="button" class="btn btn--ghost" data-pf-del-no><span>' + T('Batal') + '</span></button></div>'
        : '<div class="list__acts pf-data"><button type="button" class="mini" data-pf-dl>' + T('Unduh data saya') + '</button><button type="button" class="mini" data-pf-del>' + T('Hapus akun') + '</button></div>') + '</section>';
  }
  function pfDownload() {
    var u = me(); if (!u) return;
    var data = { dibuat: new Date().toISOString(), sumber: 'xionco.com', akun: JSON.parse(JSON.stringify(u)), pesanan: allOrders().filter(function (o) { return o.account === u.id; }),
      rancangan: designs().map(function (d) { return { judul: d.title, isi: d.sub, bahan: d.mat }; }),
      disimpan: svList().map(function (x) { var l = svLine(x); return l ? { produk: l.p.name, varian: l.c.label || '', tanggal: new Date(x.at).toISOString() } : null; }).filter(Boolean) };
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'xionco-data-saya-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    notice(T('Data Anda diunduh'));
  }
  // CO-12 daftar pesanan: foto & nama barang, tanggal, tanggal tiba, total, status — pesanan dikenali tanpa dibuka
  function pfOrderRow(o, act) {
    return '<li class="pf-o" data-pf-o="' + esc(o.id) + '"><div class="list__th">' + pfThumb((o.items || [])[0]) + '</div><div>' +
      '<p class="list__n"><button type="button" class="pf-o__n" aria-label="' + esc(T('Rincian pesanan {id}', { id: o.id }) + ': ' + oName(o)) + '"><span>' + esc(oName(o)) + '</span></button></p>' +
      '<p class="list__v">' + esc(dateText(o.created)) + ' · ' + esc(o.id) + '</p>' + (o.eta && !oDead(o) ? '<p class="list__v">' + esc(T('Tiba {d}', { d: o.eta })) + '</p>' : '') +
      '<p class="list__p">' + rupiah(o.total) + '</p>' + (act ? pfRowAct(o) : '') + '</div><div class="list__r">' + oTag(o) + (oHig(o) && !oDead(o) ? oSegs(oHig(o)) : '') + '</div></li>';
  }
  // CO-12 rincian pesanan = halaman Lacak (#/lacak?o=…): status, garis proses, 6 detail lacak, isi paket, alamat, pembayaran, tindakan
  function pfOrderHtml(o) {
    var hg = oDead(o) ? null : oHig(o), a = o.address || {}, m = (XPAY.methods || []).filter(function (x) { return x.id === o.method; })[0], ch = m && m.ch ? m.ch.filter(function (c) { return c.id === o.channel; })[0] : null;
    var none = function (t) { return '<span class="pf-none">' + t + '</span>'; }, help = wa(T('Halo XIONCO, saya butuh bantuan untuk pesanan {id}.', { id: o.id }));
    var h = '<button type="button" class="co-link pf-back" data-pf-back><svg><use href="#i-chev"/></svg>' + T('Semua pesanan') + '</button>' +
      '<div class="pf-od"><div class="pf-od__h">' + oTag(o) + (hg && hg.sample ? '<span class="tag">' + T('Contoh tampilan') + '</span>' : '') + '<p class="pf-od__id">' + esc(o.id) + '</p><p class="note">' + esc(T('Dipesan {d}', { d: dtText(o.created) })) + '</p></div>';
    if (hg) h += '<section class="pf-sec pf-trip"><p class="sh"><span>' + T('Perjalanan pesanan') + '</span></p>' + oStepsHtml(hg) + '<p class="txt pf-st__msg">' + esc(oMsg(hg)) + '</p></section>';
    var kr = hg && hg.kirim, rs = kr && kr.resi, ru = kr && kr.url;
    if (!oDead(o)) h += '<dl class="kv pf-kv"><dt>' + T('Tanggal tiba') + '</dt><dd>' + (o.eta ? esc(o.eta) : none(T('Belum ada'))) + '</dd>' +
      '<dt>' + T('Pengiriman') + '</dt><dd>' + (kr ? esc(oKirim(kr)) : none(T(o.service === 'kargo' ? 'Ekspedisi kargo, dikabarkan saat jadwal kirim' : 'Dikabarkan saat jadwal kirim'))) + '</dd>' +
      (kr && kr.jenis !== 'Armada sendiri' || o.service === 'kargo' ? '<dt>' + T('Nomor resi') + '</dt><dd>' + (rs ? (ru ? '<a href="' + esc(ru) + '" target="_blank" rel="noopener">' + esc(rs) + '</a>' : esc(rs)) : none(T(hg && hg.step >= 3 ? 'Belum ada' : 'Muncul setelah barang dikirim'))) + '</dd>' : '') + '</dl>';
    var ev = (o.events && o.events.length ? o.events : [{ t: o.created, s: 'created' }]).slice().reverse();
    h += '<section class="pf-sec"><p class="sh"><span>' + T('Riwayat') + '</span></p><ul class="pf-ev">' + ev.map(function (x) { return '<li><b>' + esc(T(EVT[x.s] || x.s)) + '</b><span>' + esc(dtText(x.t)) + '</span></li>'; }).join('') + '</ul></section>';
    h += '<section class="pf-sec"><p class="sh"><span>' + T('Isi paket') + '</span></p><ul class="list">' + (o.items || []).map(function (i) {
      return '<li><div class="list__th">' + pfThumb(i) + '</div><div><p class="list__n"><span>' + esc(i.name) + '</span>' + (i.custom ? '<span class="tag tag--gold">Custom</span>' : '') + '</p>' + (i.variant ? '<p class="list__v">' + esc(i.variant) + '</p>' : '') + '</div>' +
        '<div class="list__r"><span class="list__p">' + rupiah(i.price * i.qty) + '</span>' + (i.qty > 1 ? '<span class="list__v">' + i.qty + ' × ' + rupiah(i.price) + '</span>' : '') + '</div></li>';
    }).join('') + '</ul></section>';
    if (a.name || a.address) h += '<section class="pf-sec"><p class="sh"><span>' + T('Kirim ke') + '</span></p>' + addrHtml(a, false, false) + (/^kirim\+(rakit|pasang)$/.test(o.service) ? '<p class="note">' + T('Kirim + rakit divan') + '</p>' : '') + '</section>';
    h += '<section class="pf-sec"><p class="sh"><span>' + T('Pembayaran') + '</span></p><dl class="kv pf-kv"><dt>' + T('Metode') + '</dt><dd>' + esc((m ? T(m.label) : o.method || '—') + (ch ? ' · ' + ch.label : '')) + '</dd>' +
      '<dt>' + T('Subtotal') + '</dt><dd>' + rupiah(o.subtotal) + '</dd>' + (o.discount ? '<dt>' + T('Diskon') + (o.promo ? ' · ' + esc(o.promo) : '') + '</dt><dd>− ' + rupiah(o.discount) + '</dd>' : '') +
      '<dt>' + T('Ongkir') + '</dt><dd>' + shipText({ cost: o.shipping, why: o.shipWhy }) + '</dd>' + (o.install ? '<dt>' + T('Rakit divan') + '</dt><dd>' + rupiah(o.install) + '</dd>' : '') + '</dl>' +
      '<div class="co-total"><span class="eyebrow">' + T('Total') + '</span><b class="price">' + rupiah(o.total) + '</b></div></section>';
    h += pfInvHtml(o) + pfHigHtml(o, hg);
    h += '<div class="pf-acts">';
    if (o.status === 'pending') h += pfRmO === o.id
      ? '<p class="txt">' + T('Batalkan pesanan ini? Pesanan yang belum dibayar tidak akan diproses.') + '</p><div class="co-acts"><button type="button" class="btn btn--gold" data-pf-cancel-yes><span>' + T('Ya, batalkan') + '</span></button><button type="button" class="btn btn--ghost" data-pf-cancel-no><span>' + T('Tidak') + '</span></button></div>'
      : '<div class="co-acts"><button type="button" class="btn btn--gold" data-pf-pay><span>' + T('Lanjutkan pembayaran') + '</span></button><button type="button" class="btn btn--ghost" data-pf-cancel><span>' + T('Batalkan pesanan') + '</span></button></div>';
    else h += '<div class="co-acts"><button type="button" class="btn ' + (oDead(o) ? 'btn--gold' : 'btn--line') + '" data-pf-again><span>' + T(oDead(o) ? 'Pesan lagi' : 'Beli lagi') + '</span></button></div>';
    // no. 228: jadwal kirim, pengembalian (5 hari, hanya warna standar), laporkan masalah — lihat pfHigBtns
    if (pfF.o !== o.id || !pfF.k) h += pfHigBtns(o, hg);
    return h + '<a class="lnk" href="' + help + '" target="_blank" rel="noopener"><span>' + T('Butuh bantuan? WhatsApp') + '</span><svg><use href="#i-arrow"/></svg></a></div></div>';
  }
  /* ---- no. 228 (pemilik 24 Des: "bagian it nanti aja. yang penting semua tombol yang mengarah ke hig sistem sudah kamu buat") ----
     Tombol rincian pesanan yang menuju HIG, dari Peta alur XIONCO (Ledger Draft 14.6): ongkir yang ditagih kemudian (F3),
     jadwal kirim dengan pembeli (H2), retur oleh pembeli (I3), komplain & garansi → Pesanan Bermasalah (I1/I2), nilai pesanan (J1).
     Situs → HIG lewat window.XHIG.send(jenis, { order, data, files }) yang dipasang tim IT; sebelum itu tersimpan di perangkat dan
     ditandai "Pratinjau". Yang disimpan di pesanan:
       o.shipPay = { t, cost, ref }                                ongkir dibayar         → cash-in (F3)
       o.jadwal  = { t, tgl: 'YYYY-MM-DD', waktu, note }           jadwal pilihan pembeli → jadwal disepakati (H2, usulan)
       o.returns = [{ t, items: [indeks], alasan, note, foto }]    pengajuan retur        → retur / Pesanan Bermasalah (I3)
       o.issues  = [{ t, jenis, kategori, item, qty, note, foto }] laporan masalah        → databasepesananmasalah status Review (I1)
       o.rating  = { t, n: 1–5, note }                             nilai pesanan          → nilai per pesanan (J1, usulan)
     Dari HIG (o.hig): ongkir { cost, note, paid } · jadwal { tgl, jam, ok } · retur [{ ra, status }] · masalah [{ status, solusi }].
     Pratinjau tagihan ongkir: ?xongkir=<angka> (angkanya diisi pemilik, bukan karangan). */
  var pfF = { k: null, d: {} };   // formulir yang terbuka: o = nomor pesanan, k = 'jad' | 'ret' | 'iss' | 'rate'
  var RET = [['pikir', 'Berubah pikiran'], ['harap', 'Tidak sesuai harapan'], ['lain', 'Lainnya']];
  var ISS = [['rusak', 'Rusak saat diterima', 'Kecacatan'], ['cacat', 'Cacat atau klaim garansi', 'Kecacatan'], ['telat', 'Pengiriman terlambat', 'Keterlambatan'], ['salah', 'Kurang atau salah kirim', 'Kekeliruan Pengiriman'], ['lain', 'Lainnya', 'Lainnya']];
  var WAKTU = [['pagi', 'Pagi'], ['siang', 'Siang hari'], ['sore', 'Sore'], ['bebas', 'Kapan saja']];
  // solusi penutup laporan di HIG (alur I2) → kata untuk pelanggan
  var SOLUSI = { 'Exchange': 'Penggantian barang', 'Exchange + Reparasi': 'Penggantian dan perbaikan', 'Pengembalian Dana': 'Pengembalian dana', 'Pengembalian Dana + Penarikan Produk': 'Pengembalian dana dan penarikan barang', 'Complimentary': 'Kompensasi', 'Reparasi saja': 'Perbaikan', 'Lainnya': 'Lainnya' };
  var optLab = function (L, k) { var x = L.filter(function (y) { return y[0] === k; })[0]; return x ? x[1] : k || ''; };
  var higOn = function () { return !!(window.XHIG && window.XHIG.send); };
  function higSend(kind, o, data, files) { if (!higOn()) return; try { Promise.resolve(window.XHIG.send(kind, { order: o.id, data: data, files: files || [] })).catch(function () {}); } catch (e) {} }
  var pvNote = function () { return higOn() ? '' : '<p class="note pf-pv">' + T('Pratinjau: belum terkirim ke tim kami.') + '</p>'; };
  var xOngkir = function () { return higOn() ? 0 : +((String(location.search).match(/[?&]xongkir=(\d{4,9})\b/) || [])[1]) || 0; };
  function isoDay(t) { var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dayLong(iso) { var d = new Date(iso + 'T00:00'); return isNaN(d) ? iso : d.toLocaleDateString(I18N && I18N.lang() === 'en' ? 'en-GB' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
  function pfSave(o, fn) { var os = allOrders(); os.forEach(function (x) { if (x.id === o.id) fn(x); }); store.set('xv5_orders', os); }
  // retur: barang warna standar (bukan custom, penawaran, warna advance, atau yang sudah diajukan) dalam 5 hari sejak diterima
  function pfRet(o, hg) {
    var dl = o.delivered || (hg && hg.step === STG.length - 1 && hg.at[STG.length - 1]) || 0, its = o.items || [], done = [];
    (o.returns || []).forEach(function (x) { done = done.concat(x.items || []); });
    var ok = its.map(function (i, k) { return k; }).filter(function (k) { var i = its[k]; return !i.custom && !i.quote && !advItem(i) && done.indexOf(k) < 0; });
    return { dl: dl, ok: ok, left: dl ? Math.min(5, 5 - Math.floor((Date.now() - dl) / 864e5)) : 0, none: !its.some(function (i) { return !i.custom && !i.quote && !advItem(i); }) };
  }
  function pfHigBtns(o, hg) {
    if (o.status !== 'paid' || oDead(o)) return '';
    var b = [], n = [], r = pfRet(o, hg);
    if (hg && hg.step <= 2 && !o.jadwal && !(o.hig && o.hig.jadwal)) b.push(['jad', 'Atur jadwal kirim']);
    if (r.dl) {
      if (r.none) n.push(T('Pesanan ini tidak bisa diretur: produk custom dan warna advance dibuat khusus. Garansi tetap berlaku.'));
      else if (r.ok.length && r.left > 0) { b.push(['ret', 'Ajukan pengembalian']); n.push(T('Pengembalian masih bisa diajukan {n} hari untuk barang warna standar.', { n: r.left })); }
      else if (r.ok.length) n.push(T('Batas pengembalian 5 hari sejak diterima sudah lewat.'));
    }
    b.push(['iss', 'Laporkan masalah']);
    return '<div class="pf-hb">' + b.map(function (x) { return '<button type="button" class="btn btn--line" data-pf-open="' + x[0] + '"><span>' + T(x[1]) + '</span></button>'; }).join('') + '</div>' +
      n.map(function (t) { return '<p class="note">' + esc(t) + '</p>'; }).join('');
  }
  function chipsH(key, opts, val, label) {
    return '<div class="co-ch pf-ch" role="radiogroup" aria-label="' + esc(label) + '">' + opts.map(function (c) {
      return '<button type="button" role="radio" aria-checked="' + (val === c[0]) + '" class="co-ch__b' + (val === c[0] ? ' is-on' : '') + '" data-pf-v="' + key + ':' + c[0] + '"><span>' + T(c[1]) + '</span></button>';
    }).join('') + '</div>';
  }
  var reqMark = function (req) { return req ? ' <i class="fld__q" aria-hidden="true">*</i>' : ' <i class="fld__o">' + T('(opsional)') + '</i>'; };
  function pfFilesH(d, lab, req) {
    var fs = d.files || [];
    return '<div class="pf-files"><p class="pf-lab">' + lab + reqMark(req) + '</p>' +
      (fs.length ? '<ul class="pf-thumbs">' + fs.map(function (x, i) {
        return '<li>' + (x.url ? '<img src="' + x.url + '" alt="">' : '<span>' + esc(x.name) + '</span>') + '<button type="button" class="pf-thumbs__x" data-pf-rmf="' + i + '" aria-label="' + esc(T('Hapus {n}', { n: x.name })) + '"><svg><use href="#i-close"/></svg></button></li>';
      }).join('') + '</ul>' : '') +
      (fs.length < 6 ? '<label class="btn btn--line pf-file"><svg><use href="#i-plus"/></svg><span>' + T('Tambah foto atau video') + '</span><input type="file" accept="image/*,video/*" multiple data-pf-file></label>' : '') +
      '<p class="note">' + T('Paling banyak 6 berkas.') + '</p></div>';
  }
  var pfErr = function () { return pfF.err ? '<p class="note is-err" role="alert">' + esc(pfF.err) + '</p>' : ''; };
  function pfActs(k, lab) { return '<div class="co-acts"><button type="button" class="btn btn--gold" data-pf-send="' + k + '"><span>' + T(lab) + '</span></button><button type="button" class="btn btn--ghost" data-pf-close><span>' + T('Batal') + '</span></button></div>'; }
  function pfJadForm(o) {
    var d = pfF.d, min = isoDay(Date.now() + 864e5);
    if (d.tgl == null) d.tgl = o.window && o.window.from >= min ? o.window.from : '';
    return '<section class="pf-sec pf-form" tabindex="-1" data-pf-form="jad"><p class="sh"><span>' + T('Atur jadwal kirim') + '</span></p>' +
      '<p class="txt">' + T('Pilih tanggal yang cocok untuk menerima barang. Tim kami mengonfirmasi jadwal lewat WhatsApp.') + '</p>' +
      fldH({ lab: T('Tanggal'), type: 'date', attr: ' data-pf-t="tgl" min="' + min + '"', val: d.tgl, full: false, cls: 'pf-date' }) +
      '<p class="pf-lab">' + T('Waktu') + reqMark(true) + '</p>' + chipsH('waktu', WAKTU, d.waktu, T('Waktu')) +
      fldH({ lab: T('Catatan untuk tim kirim'), area: true, rows: 2, attr: ' data-pf-t="note"', val: d.note, opt: true, max: 400, hint: T('Misalnya akses gedung, jam tenang, atau nomor lain yang bisa dihubungi.') }) +
      '<p class="note">' + T('Rumah belum siap? Pilih tanggal yang lebih lambat. Tim kami mengabari bila tanggalnya perlu disesuaikan.') + '</p>' +
      pfErr() + pfActs('jad', 'Kirim jadwal') + '</section>';
  }
  function pfRetForm(o, hg) {
    var r = pfRet(o, hg), d = pfF.d, its = o.items || [];
    if (!d.items) d.items = r.ok.slice();
    var rows = its.map(function (i, k) {
      var nm = esc(i.name) + (i.variant ? ' · ' + esc(i.variant) : '');
      if (r.ok.indexOf(k) >= 0) return '<label class="check"><input type="checkbox" data-pf-it="' + k + '"' + (d.items.indexOf(k) >= 0 ? ' checked' : '') + '><span>' + nm + '</span></label>';
      var why = i.custom || i.quote ? T('produk custom') : advItem(i) ? T('warna advance') : T('sudah diajukan');
      return '<p class="note pf-no">' + nm + ' · ' + esc(T('tidak bisa diretur ({w})', { w: why })) + '</p>';
    }).join('');
    return '<section class="pf-sec pf-form" tabindex="-1" data-pf-form="ret"><p class="sh"><span>' + T('Ajukan pengembalian') + '</span></p>' +
      '<p class="txt">' + T('Pilih barang yang dikembalikan. Pengajuan masih bisa dikirim {n} hari.', { n: r.left }) + '</p>' + rows +
      '<p class="pf-lab">' + T('Alasan') + reqMark(true) + '</p>' + chipsH('alasan', RET, d.alasan, T('Alasan')) +
      fldH({ lab: T('Keterangan'), area: true, rows: 3, attr: ' data-pf-t="note"', val: d.note, opt: d.alasan !== 'lain', max: 600 }) +
      pfFilesH(d, T('Foto barang')) +
      '<p class="note">' + T('Barang cacat atau rusak? Pakai Laporkan masalah: perbaikan atau penggantian lewat garansi.') + '</p>' +
      '<p class="note">' + T('Jangan kirim barang dulu. Tim kami memeriksa pengajuan, lalu mengirim nomor pengembalian (RA) dan alamat gudang lewat WhatsApp.') + '</p>' +
      pfErr() + pfActs('ret', 'Kirim pengajuan') + '</section>';
  }
  function pfIssForm(o, hg) {
    var d = pfF.d, its = o.items || [], dl = pfRet(o, hg).dl, opts = ISS.filter(function (x) { return dl || /^(telat|lain)$/.test(x[0]); });
    var sel = its.length > 1 ? fldH({ lab: T('Barang'), sel: '<option value="">' + T('Semua barang') + '</option>' + its.map(function (i, k) { return '<option value="' + k + '"' + (String(d.item) === String(k) ? ' selected' : '') + '>' + esc(i.name + (i.variant ? ' · ' + i.variant : '')) + '</option>'; }).join(''), attr: ' data-pf-t="item"', opt: true }) : '';
    var it = d.item != null && d.item !== '' ? its[+d.item] : its.length === 1 ? its[0] : null, need = /^(rusak|cacat|salah)$/.test(d.jenis);
    var qty = it && it.qty > 1 && d.jenis !== 'telat' ? fldH({ lab: T('Jumlah barang yang bermasalah'), type: 'number', im: 'numeric', attr: ' data-pf-t="qty" min="1" max="' + it.qty + '"', val: d.qty, opt: true, full: false }) : '';
    return '<section class="pf-sec pf-form" tabindex="-1" data-pf-form="iss"><p class="sh"><span>' + T('Laporkan masalah') + '</span></p>' +
      '<p class="txt">' + T('Ceritakan masalahnya. Laporan masuk ke tim kami dan dibalas lewat WhatsApp.') + '</p>' +
      '<p class="pf-lab">' + T('Jenis masalah') + reqMark(true) + '</p>' + chipsH('jenis', opts, d.jenis, T('Jenis masalah')) + sel + qty +
      fldH({ lab: T('Uraian'), area: true, rows: 3, attr: ' data-pf-t="note"', val: d.note, max: 1000, hint: need ? T('Bagian mana, sejak kapan, dan apa yang terlihat.') : '' }) +
      pfFilesH(d, T('Foto atau video bagian yang bermasalah'), need) + pfErr() + pfActs('iss', 'Kirim laporan') + '</section>';
  }
  function pfStars(n, live) {
    return [1, 2, 3, 4, 5].map(function (i) {
      return live ? '<button type="button" role="radio" aria-checked="' + (n === i) + '" aria-label="' + esc(T('{n} dari 5', { n: i })) + '" class="' + (i <= n ? 'is-on' : '') + '" data-pf-star="' + i + '"><svg><use href="#i-star"/></svg></button>'
        : '<i class="' + (i <= n ? 'is-on' : '') + '"><svg><use href="#i-star"/></svg></i>';
    }).join('');
  }
  function pfRateHtml(o) {
    var r = o.rating;
    if (r) return '<section class="pf-sec"><p class="sh"><span>' + T('Nilai Anda') + '</span></p><p class="pf-stars" role="img" aria-label="' + esc(T('{n} dari 5', { n: r.n })) + '">' + pfStars(r.n) + '</p>' +
      (r.note ? '<p class="txt">' + esc(r.note) + '</p>' : '') + '<p class="note">' + T('Terima kasih. Nilai ini membantu kami memperbaiki produk dan layanan.') + '</p>' + pvNote() + '</section>';
    var d = pfF.o === o.id && pfF.k === 'rate' ? pfF.d : {}, n = d.n || 0;
    return '<section class="pf-sec pf-form" tabindex="-1" data-pf-form="rate"><p class="sh"><span>' + T('Nilai pesanan ini') + '</span></p>' +
      '<div class="pf-stars" role="radiogroup" aria-label="' + esc(T('Nilai pesanan ini')) + '">' + pfStars(n, true) + '</div>' +
      (n ? fldH({ lab: T('Ceritakan pengalaman Anda'), area: true, rows: 2, attr: ' data-pf-t="note"', val: d.note, opt: true, max: 600 }) + pfErr() +
        '<div class="co-acts"><button type="button" class="btn btn--gold" data-pf-send="rate"><span>' + T('Kirim nilai') + '</span></button></div>' : '') + '</section>';
  }
  function pfShipHtml(o, H) {
    var hs = H.ongkir, q = xOngkir(), bill = hs && hs.cost ? hs : q ? { cost: q, sample: true } : null, paid = o.shipPay || (hs && hs.paid ? hs : null), pend = o.shipBill;
    var h = '<section class="pf-sec"><p class="sh"><span>' + T('Ongkir') + '</span></p>' + (bill && bill.sample && !paid ? '<span class="tag">' + T('Contoh tampilan') + '</span>' : '');
    if (paid) return h + '<p class="txt">' + T('Ongkir {x} sudah dibayar.', { x: rupiah(paid.cost) }) + '</p></section>';
    if (!bill) return h + '<p class="txt">' + T(o.shipWhy === 'kargo' ? 'Ongkir kargo dihitung tim kami dari ukuran paket dan kota tujuan. Tagihannya muncul di sini dan dikabarkan lewat WhatsApp sebelum barang dikirim.' : 'Ongkir dikonfirmasi tim kami. Tagihannya muncul di sini dan dikabarkan lewat WhatsApp sebelum barang dikirim.') + '</p></section>';
    return h + '<div class="co-total"><span class="eyebrow">' + T('Tagihan ongkir') + '</span><b class="price">' + rupiah(bill.cost) + '</b></div>' + (bill.note ? '<p class="note">' + esc(bill.note) + '</p>' : '') +
      (pend && pend.va ? '<p class="txt">' + T('Transfer ke Virtual Account {b} {n}.', { b: String(pend.bank || '').toUpperCase(), n: pend.va }) + '</p>' : '') +
      (pend && pend.msg ? '<p class="note' + (pend.err ? ' is-err' : '') + '"' + (pend.err ? ' role="alert"' : '') + '>' + esc(T(pend.msg)) + '</p>' : '') +
      '<button type="button" class="btn btn--gold" data-pf-ship><svg><use href="#i-card"/></svg><span>' + T('Bayar ongkir {x}', { x: rupiah(bill.cost) }) + '</span></button></section>';
  }
  function pfHigHtml(o, hg) {
    if (o.status !== 'paid' || oDead(o)) return '';
    var H = o.hig || {}, open = pfF.o === o.id ? pfF.k : null, h = '';
    if (o.shipping == null) h += pfShipHtml(o, H);
    var jd = o.jadwal, hj = H.jadwal;
    if (open === 'jad') h += pfJadForm(o);
    else if (jd || hj) h += '<section class="pf-sec"><p class="sh"><span>' + T('Jadwal kirim') + '</span></p><div class="pf-row__v"><span><b>' + esc(dayLong((hj && hj.tgl) || jd.tgl)) + '</b> · ' + esc(hj && hj.jam ? hj.jam : T(optLab(WAKTU, jd && jd.waktu))) + '</span>' +
      (hg && hg.step <= 2 && !(hj && hj.ok) ? '<button type="button" class="mini" data-pf-open="jad">' + T('Ubah') + '</button>' : '') + '</div>' +
      '<p class="note">' + T(hj && hj.ok ? 'Jadwal sudah disepakati.' : 'Menunggu konfirmasi tim kami lewat WhatsApp.') + '</p>' + (jd && jd.note ? '<p class="note">' + esc(jd.note) + '</p>' : '') + (hj && hj.ok ? '' : pvNote()) + '</section>';
    if (open === 'ret') h += pfRetForm(o, hg);
    (o.returns || []).forEach(function (x, i) {
      var hr = (H.retur || [])[i] || {};
      h += '<section class="pf-sec"><p class="sh"><span>' + T('Pengembalian') + '</span></p><dl class="kv pf-kv"><dt>' + T('Diajukan') + '</dt><dd>' + esc(dtText(x.t)) + '</dd>' +
        '<dt>' + T('Barang') + '</dt><dd>' + esc((x.items || []).map(function (k) { return ((o.items || [])[k] || {}).name; }).join(', ')) + '</dd><dt>' + T('Alasan') + '</dt><dd>' + esc(T(optLab(RET, x.alasan))) + '</dd>' +
        (hr.ra ? '<dt>' + T('Nomor RA') + '</dt><dd>' + esc(hr.ra) + '</dd>' : '') + '<dt>' + T('Status') + '</dt><dd>' + esc(hr.status || T('Menunggu nomor RA dari tim kami')) + '</dd></dl>' + (hr.status ? '' : pvNote()) + '</section>';
    });
    if (open === 'iss') h += pfIssForm(o, hg);
    (o.issues || []).forEach(function (x, i) {
      var hm = (H.masalah || [])[i] || {}, st = hm.status === 'Selesai' ? 'Selesai' : hm.status === 'Dalam Investigasi' ? 'Sedang diperiksa' : 'Sedang ditinjau', it = x.item != null ? (o.items || [])[x.item] : null;
      h += '<section class="pf-sec"><p class="sh"><span>' + T('Laporan masalah') + '</span></p><dl class="kv pf-kv"><dt>' + T('Dilaporkan') + '</dt><dd>' + esc(dtText(x.t)) + '</dd><dt>' + T('Jenis') + '</dt><dd>' + esc(T(optLab(ISS, x.jenis))) + '</dd>' +
        (it ? '<dt>' + T('Barang') + '</dt><dd>' + esc(it.name) + (x.qty ? ' × ' + x.qty : '') + '</dd>' : '') + '<dt>' + T('Status') + '</dt><dd>' + T(st) + '</dd>' +
        (hm.solusi ? '<dt>' + T('Solusi') + '</dt><dd>' + esc(T(SOLUSI[hm.solusi] || hm.solusi)) + '</dd>' : '') + '</dl>' + (hm.status ? '' : pvNote()) + '</section>';
    });
    if (hg && hg.step === STG.length - 1) h += pfRateHtml(o);
    return h;
  }
  function pfSend(o, k) {
    var d = pfF.d, note = String(d.note || '').trim(), err = '', min = isoDay(Date.now() + 864e5);
    if (k === 'jad') err = !d.tgl || d.tgl < min ? 'Pilih tanggal mulai besok.' : !d.waktu ? 'Pilih waktu yang cocok.' : '';
    if (k === 'ret') err = !(d.items || []).length ? 'Pilih barang yang dikembalikan.' : !d.alasan ? 'Pilih alasan pengembalian.' : d.alasan === 'lain' && !note ? 'Tulis keterangan singkat.' : '';
    if (k === 'iss') err = !d.jenis ? 'Pilih jenis masalah.' : !note ? 'Tulis uraian singkat.' : /^(rusak|cacat|salah)$/.test(d.jenis) && !(d.files || []).length ? 'Tambahkan foto atau video bagian yang bermasalah.' : '';
    if (k === 'rate' && !d.n) err = 'Pilih nilai 1 sampai 5.';
    if (err) { pfF.err = T(err); renderProfile(); var e = $('#pfBody .pf-form .is-err'); if (e) e.scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' }); return; }
    var t = Date.now(), foto = (d.files || []).length, rec, ev = { jad: 'jadwal', ret: 'retur', iss: 'masalah', rate: 'nilai' }[k];
    if (k === 'jad') rec = { t: t, tgl: d.tgl, waktu: d.waktu, note: note || undefined };
    if (k === 'ret') rec = { t: t, items: d.items.slice().sort(function (a, b) { return a - b; }), alasan: d.alasan, note: note || undefined, foto: foto };
    if (k === 'iss') rec = { t: t, jenis: d.jenis, kategori: ISS.filter(function (x) { return x[0] === d.jenis; })[0][2], item: d.item != null && d.item !== '' ? +d.item : undefined, qty: +d.qty || undefined, note: note, foto: foto };
    if (k === 'rate') rec = { t: t, n: d.n, note: note || undefined };
    pfSave(o, function (x) {
      if (k === 'jad') x.jadwal = rec; else if (k === 'rate') x.rating = rec;
      else { var key = k === 'ret' ? 'returns' : 'issues'; (x[key] = x[key] || []).push(rec); }
      oEvent(x, ev);
    });
    higSend(ev, o, rec, (d.files || []).map(function (x) { return x.file; }));
    (d.files || []).forEach(function (x) { if (x.url) URL.revokeObjectURL(x.url); });
    pfF = { k: null, d: {} };
    notice(T({ jad: 'Jadwal kirim dicatat', ret: 'Pengajuan pengembalian dicatat', iss: 'Laporan masalah dicatat', rate: 'Terima kasih atas nilainya' }[k]));
    renderProfile();
  }
  // bayar ongkir yang ditagih kemudian: lewat XPAY yang sama (metode & kanal pesanan), tagihan sendiri <nomor>-ONGKIR
  function pfShipPay(o) {
    var H = o.hig || {}, cost = (H.ongkir && H.ongkir.cost) || xOngkir();
    if (!cost) return;
    Promise.resolve(XPAY.pay({ id: o.id + '-ONGKIR', parent: o.id, kind: 'ongkir', total: cost, method: o.method, channel: o.channel, customer: o.customer })).then(function (r) {
      r = r || {};
      pfSave(o, function (x) {
        if (r.status === 'paid') { x.shipPay = { t: Date.now(), cost: cost, ref: r.ref, sample: !!r.sample || undefined }; delete x.shipBill; oEvent(x, 'shipPaid'); }
        else x.shipBill = { va: r.va, bank: r.bank, err: r.status === 'failed' || undefined,
          msg: r.status === 'failed' ? 'Pembayaran belum berhasil. Coba lagi atau hubungi kami lewat WhatsApp.' : r.message === 'not-configured' ? 'Pratinjau: pembayaran ongkir belum tersambung ke payment gateway.' : r.qr || r.deeplink ? 'Selesaikan pembayaran di aplikasi pembayaran Anda.' : '' };
      });
      if (r.status === 'paid') notice(T('Ongkir dibayar'));
      renderProfile();
    });
  }
  function pfLookHtml() {
    return '<section class="pf-look"><p class="sh"><span>' + T('Lacak pesanan') + '</span></p><p class="txt">' + T('Tanpa akun: masukkan nomor pesanan dan nomor WhatsApp yang dipakai saat memesan.') + '</p>' +
      fldH({ lab: T('Nomor pesanan'), attr: ' data-look="o" autocapitalize="characters" spellcheck="false"', ac: 'off', ekh: 'next', val: pfLook.o, hint: T('Ada di pesan WhatsApp dari XIONCO. Contoh: XC-M4K2P9Q') }) +
      fldH({ lab: T('Nomor WhatsApp'), pre: '+62', attr: ' data-look="ph"', type: 'tel', im: 'tel', ac: 'tel-national', ekh: 'search', val: pfLook.ph, cls: 'co-tel' }) +
      (pfLook.err ? '<p class="note is-err" role="alert">' + esc(pfLook.err) + '</p>' : '') +
      '<button type="button" class="btn btn--line btn--full" data-look-go><span>' + T('Lacak') + '</span></button></section>';
  }
  function pfLookGo() {
    var id = String(pfLook.o || '').trim().toUpperCase(), n = XA.normPhone(pfLook.ph);
    if (!id || !XA.phoneOk(pfLook.ph)) { pfLook.err = T('Isi nomor pesanan dan nomor WhatsApp yang dipakai saat memesan.'); renderProfile(); return; }
    // pratinjau: pesanan di perangkat ini. Live: dicari di server dengan nomor pesanan + nomor WhatsApp, dengan batas percobaan.
    var o = allOrders().filter(function (x) { return String(x.id).toUpperCase() === id && XA.normPhone((x.customer || {}).phone) === n; })[0];
    if (!o) { pfLook.err = T('Pesanan tidak ditemukan. Periksa nomor pesanan dan nomor WhatsApp, atau hubungi kami.'); renderProfile(); return; }
    pfLook.err = ''; pfOrder = pfLookId = o.id; pfTab = 'pesanan'; renderProfile(); pfTop();
  }
  // CO-12 lanjutkan bayar: layar bayar pesanan itu dibuka lagi (sisa waktu, VA / QRIS / e-wallet, Ganti metode)
  function pfResume(o) {
    var u = me();
    coState.items = (o.entries || []).map(function (e) { return JSON.parse(JSON.stringify(e)); }); coState.from = 'pesanan'; coState.busy = false; coState.open = null;
    coState.ok = { ship: true }; coState.itemsOpen = false; coState.guest = Object.assign({}, store.get('xv5_guest', {}) || {}); coFresh(); coPick(u);
    if (u && o.address && o.address.id && (u.addresses || []).some(function (x) { return x.id === o.address.id; })) coState.addrId = o.address.id;
    if (o.method) { coState.method = o.method; coState.ch = o.channel || null; }
    coState.install = /^kirim\+(rakit|pasang)$/.test(o.service); coState.done = o;
    renderCo(); go('bayar');
  }
  function pfCancel(o) {
    var os = allOrders(); os.forEach(function (x) { if (x.id === o.id) { x.status = 'cancelled'; oEvent(x, 'cancelled'); } }); store.set('xv5_orders', os);
    if (XPAY.cancel) { try { XPAY.cancel(o.ref || o.id); } catch (e) {} }   // tim IT: batalkan juga tagihan di gateway
    pfRmO = null; notice(T('Pesanan {id} dibatalkan', { id: o.id })); renderProfile();
  }
  // beli lagi / pesan lagi: barang & varian yang sama kembali ke tas
  function pfAgain(o) {
    var es = o.entries && o.entries.length ? o.entries : (o.items || []).map(function (i) { return { id: i.id, v: -1, s: -1, q: i.qty }; }), n = 0;
    es.forEach(function (e0) { var e = JSON.parse(JSON.stringify(e0)), l = line(e); if (!l) return; if (bag[l.key]) bag[l.key].q = Math.min(99, bag[l.key].q + e.q); else bag[l.key] = e; n++; });
    renderBag();
    if (n) { notice(T('{n} barang kembali ke tas', { n: n })); go('tas'); } else notice(T('Barang ini sudah tidak tersedia. Hubungi kami lewat WhatsApp.'));
  }
  // CO-11 Profil › Alamat: Tambah, Ubah, Hapus (dengan konfirmasi), Jadikan utama; formulir yang sama dengan checkout
  function pfAddrHtml(u) {
    if (pfAf.open) return '<p class="sh"><span>' + T(pfAf.editId ? 'Ubah alamat' : 'Alamat baru') + '</span></p>' + addrForm('pf', { saved: (u.addresses || []).length > 0, edit: !!pfAf.editId });
    var as = (u.addresses || []).slice().sort(function (a, b) { return (b.primary ? 1 : 0) - (a.primary ? 1 : 0); });
    return (as.length ? as.map(function (a) {
        return '<div class="addr-w" data-ad="' + a.id + '">' + addrHtml(a, a.primary, false) + (pfAf.rm === a.id
          ? '<div class="pf-ad__q"><span>' + T('Hapus alamat ini?') + '</span><button class="mini" type="button" data-ad-rm-yes>' + T('Hapus') + '</button><button class="mini" type="button" data-ad-rm-no>' + T('Batal') + '</button></div>'
          : '<div class="list__acts pf-ad__acts"><button class="mini" type="button" data-ad-edit>' + T('Ubah') + '</button>' + (a.primary ? '' : '<button class="mini" type="button" data-ad-primary>' + T('Jadikan utama') + '</button>') + '<button class="mini" type="button" data-ad-rm>' + T('Hapus') + '</button></div>') + '</div>';
      }).join('') : '<div class="empty-card is-on"><p class="txt">' + T('Belum ada alamat.') + '</p></div>') +
      '<button type="button" class="co-add" data-ad-new><svg><use href="#i-pin"/></svg><span>' + T('Tambah alamat') + '</span></button>';
  }
  // CO-10 Profil › Akun: nama, email (opsional), nomor WhatsApp lewat kode, passkey, pengingat, Keluar
  function pfAccHtml(u) {
    var pk = XA.passkey;
    return '<form class="form pf-acc" id="accForm" novalidate>' + fldKey() +
      fldH({ lab: T('Nama'), attr: ' data-acc="name"', ac: 'name', ekh: 'next', val: u.name, req: 'aname' }) +
      fldH({ lab: T('Email'), opt: true, attr: ' data-acc="email"', type: 'email', im: 'email', ac: 'email', ekh: 'done', val: u.email, req: 'aemail', hint: T('Untuk struk pesanan. Masuk tetap dengan nomor WhatsApp.') }) +
      '<button class="btn btn--gold btn--full" type="submit"><span>' + T('Simpan perubahan') + '</span></button></form>' +
      '<section class="pf-row"><p class="sh"><span>' + T('Nomor WhatsApp') + '</span></p>' + (pfChg ? auBox('ch')
        : '<div class="pf-row__v"><b>' + esc(XA.fmtPhone(u.phone) || '—') + '</b><button type="button" class="mini" data-pf-chg>' + T(XA.phoneOk(u.phone) ? 'Ganti nomor' : 'Tambah nomor') + '</button></div><p class="note">' + T('Untuk kode masuk dan kabar pesanan.') + '</p>') + '</section>' +
      (pk && pk.ok() ? '<section class="pf-row"><p class="sh"><span>Passkey</span></p>' + (pk.saved()
        ? '<div class="pf-row__v"><span>' + T('Aktif di perangkat ini') + '</span><button type="button" class="mini" data-pk-rm>' + T('Hapus') + '</button></div>'
        : '<div class="pf-row__v"><span>' + T('Masuk dengan sidik jari atau wajah, tanpa kode.') + '</span><button type="button" class="mini" data-pk-new2>' + T('Buat passkey') + '</button></div>') + '</section>' : '') +
      '<section class="pf-row"><p class="sh"><span>' + T('Kabar lewat WhatsApp') + '</span></p>' +
        '<label class="check"><input type="checkbox" data-pf-remind' + (u.waRemind ? ' checked' : '') + '>' + T(REMIND_T) + '</label>' +
        '<label class="check"><input type="checkbox" data-pf-promo' + (u.waPromo ? ' checked' : '') + '>' + T('Kirimi saya promo dan produk baru') + '</label>' +
        '<p class="note">' + T('Kabar pesanan selalu dikirim. Promo bisa dimatikan kapan saja.') + '</p></section>' +
      pfCoHtml(u) + pfDataHtml() +
      '<button class="btn btn--ghost btn--full" type="button" data-signout><span>' + T('Keluar') + '</span></button>';
  }
  function renderProfile() {
    var u = me(), orders = myOrders(), ds = designs(), body = $('#pfBody'), av = $('#pfAvatar');
    av.classList.toggle('is-av', !!u);
    av.innerHTML = u ? esc(initial(u.name)) : '<svg><use href="#i-user"/></svg>';
    $('#pfTitle').textContent = u ? u.name : T('Akun Anda');
    if (pfOrder) { var od = (pfLookId === pfOrder ? allOrders() : orders).filter(function (x) { return x.id === pfOrder; })[0]; if (od) { body.innerHTML = pfOrderHtml(od); cutThumbs(body); return; } pfOrder = null; }
    var html = '';
    if (!u) html += '<div class="card pf-in"><p class="sh"><span>' + T('Masuk atau daftar') + '</span></p><p class="txt">' + T('Lacak pesanan, alamat tersimpan, dan rancangan Customize di satu akun. Checkout berikutnya cukup satu ketukan.') + '</p>' + auBox('pf') + '</div>' + pfLookHtml();
    else if (u.phone || u.email) html += '<p class="txt pf-who">' + esc([XA.fmtPhone(u.phone), u.email].filter(Boolean).join(' · ')) + '</p>';
    var wi = pfWarItems(), tabs = [['pesanan', T('Pesanan'), orders.length], ['garansi', T('Garansi'), wi.length], ['disimpan', T('Disimpan'), svList().length], ['rancangan', T('Rancangan'), ds.length], ['alamat', T('Alamat'), u ? (u.addresses || []).length : 0], ['akun', T('Akun'), null]];
    if (!u) {   // belum masuk: Alamat & Akun butuh akun; Pesanan / Rancangan di perangkat ini hanya bila ada isinya (tamu)
      tabs = tabs.filter(function (t) { return t[2] > 0 && /^(pesanan|garansi|disimpan|rancangan)$/.test(t[0]); });
      if (!tabs.length) { body.innerHTML = html; return; }
      if (!tabs.some(function (t) { return t[0] === pfTab; })) pfTab = tabs[0][0];
    }
    html += '<div class="pf-tabs" role="tablist" data-n="' + tabs.length + '">' + tabs.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (pfTab === t[0]) + '" data-pf="' + t[0] + '" class="' + (pfTab === t[0] ? 'is-on' : '') + '">' + t[1] + (t[2] ? '<em>' + t[2] + '</em>' : '') + '</button>'; }).join('') + '</div>';
    if (pfTab === 'pesanan') {
      var live = orders.filter(oLive), past = orders.filter(function (o) { return !oLive(o); });
      html += orders.length ? (u ? '' : '<p class="note pf-dev">' + T('Pesanan di perangkat ini:') + '</p>') +
          (live.length ? '<p class="sh pf-grp"><span>' + T('Sedang berjalan') + '</span></p><ul class="list pf-os">' + live.map(function (o) { return pfOrderRow(o, true); }).join('') + '</ul>' : '') +
          (past.length ? (live.length ? '<p class="sh pf-grp"><span>' + T('Riwayat') + '</span></p>' : '') + '<ul class="list pf-os">' + past.map(function (o) { return pfOrderRow(o); }).join('') + '</ul>' : '')
        : '<div class="empty-card is-on"><p class="txt">' + T('Belum ada pesanan.') + '</p><a class="btn btn--line" href="#/koleksi" data-go="koleksi"><span>' + T('Lihat koleksi') + '</span></a></div>';
    } else if (pfTab === 'rancangan') {
      html += ds.length ? '<ul class="list">' + ds.map(function (d) {
        return '<li data-ds="' + d.id + '"><div class="list__th" data-ds-open>' + (d.img ? '<img class="is-snap" src="' + d.img + '" alt="">' : '<svg><use href="#i-ruler"/></svg>') + '</div><div><p class="list__n"><span>' + esc(d.title) + '</span></p><p class="list__v">' + esc(d.sub + (d.mat ? ' · ' + d.mat : '')) + '</p><p class="list__p">' + rupiah(customUnit(d.cfg, d.price)) + '</p>' +
          '<div class="list__acts"><button class="mini mini--gold" type="button" data-ds-quote>' + T('Minta penawaran') + '</button><button class="mini" type="button" data-ds-open>' + T('Buka') + '</button></div></div>' +
          '<div class="list__r"><button class="rm" type="button" data-ds-rm>' + T('Hapus') + '</button></div></li>';
      }).join('') + '</ul>' : '<div class="empty-card is-on"><p class="txt">' + T('Belum ada rancangan tersimpan. Simpan dari Customize — kembali kapan saja.') + '</p><a class="btn btn--line" href="#/customize" data-go="customize"><span>Customize</span></a></div>';
    } else if (pfTab === 'garansi') html += pfWarHtml(wi);
    else if (pfTab === 'disimpan') html += pfSavedHtml();
    else if (pfTab === 'alamat') html += pfAddrHtml(u);
    else html += pfAccHtml(u);
    body.innerHTML = html;
    cutThumbs(body);
    if (pfTab === 'alamat' && pfAf.open && pfAf.map) afMap('pf');
    findGap(body);
  }
  $('#pfBody').addEventListener('click', function (e) {
    var b, t = e.target;
    if ((b = t.closest('[data-pf]'))) { pfTab = b.dataset.pf; pfOrder = null; pfAf.open = false; pfDel = false; renderProfile(); return; }
    // no. 229–230
    if ((b = t.closest('[data-pf-resume]'))) { var ro = allOrders().filter(function (x) { return x.id === b.dataset.pfResume; })[0]; if (ro) pfResume(ro); return; }
    if ((b = t.closest('[data-pf-jad]'))) { pfOpenForm(b.dataset.pfJad, 'jad', {}); return; }
    if ((b = t.closest('[data-pf-klaim]'))) { var kp = b.dataset.pfKlaim.split('|'); pfOpenForm(kp[0], 'iss', { jenis: 'cacat', item: kp[1] }); return; }
    if (t.closest('[data-pf-inv]')) { notice(T('Contoh tampilan: invoice belum tersambung.')); return; }
    if ((b = t.closest('li[data-psv]'))) {
      var sid = b.dataset.psv, sp = byId[sid], ss = svList().filter(function (x) { return x.id === sid; })[0];
      if (t.closest('[data-psv-rm]')) svToggle(sp); else if (t.closest('[data-psv-bag]')) svToBag(ss); else if (t.closest('[data-psv-open]') && sp) openProduct(sp);
      return;
    }
    if (t.closest('[data-pf-dl]')) { pfDownload(); return; }
    if (t.closest('[data-pf-del]')) { pfDel = true; renderProfile(); var dy = $('#pfBody [data-pf-del-no]'); if (dy) dy.focus(); return; }
    if (t.closest('[data-pf-del-no]')) { pfDel = false; renderProfile(); return; }
    if (t.closest('[data-pf-del-yes]')) { pfDel = false; XA.deleteAccount().then(function (ok) { pfTab = 'pesanan'; pfOrder = null; renderProfile(); pfTop(); notice(T(ok ? 'Akun Anda dihapus' : 'Permintaan hapus akun dikirim ke tim kami')); }); return; }
    if (t.closest('[data-pf-back]')) { pfOrder = null; pfRmO = null; if (/^#\/lacak/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search + '#/profil'); } catch (e) {} renderProfile(); pfTop(); return; }
    if ((b = t.closest('[data-pf-o]')) && !t.closest('a')) { pfOrder = b.dataset.pfO; pfRmO = null; renderProfile(); pfTop(); return; }
    var od = pfOrder && allOrders().filter(function (x) { return x.id === pfOrder; })[0];
    if (od) {
      if (t.closest('[data-pf-pay]')) { pfResume(od); return; }
      if (t.closest('[data-pf-cancel]')) { pfRmO = od.id; renderProfile(); return; }
      if (t.closest('[data-pf-cancel-no]')) { pfRmO = null; renderProfile(); return; }
      if (t.closest('[data-pf-cancel-yes]')) { pfCancel(od); return; }
      if (t.closest('[data-pf-again]')) { pfAgain(od); return; }
      // no. 228: tombol ke HIG
      if ((b = t.closest('[data-pf-open]'))) {
        var jk = b.dataset.pfOpen, jd = od.jadwal;
        pfF = { o: od.id, k: jk, d: jk === 'jad' && jd ? { tgl: jd.tgl, waktu: jd.waktu, note: jd.note } : {} }; renderProfile();
        var fm = $('#pfBody [data-pf-form="' + jk + '"]'); if (fm) { fm.scrollIntoView({ block: 'start', behavior: REDUCED ? 'auto' : 'smooth' }); fm.focus({ preventScroll: true }); }
        return;
      }
      if (t.closest('[data-pf-close]')) { (pfF.d.files || []).forEach(function (x) { if (x.url) URL.revokeObjectURL(x.url); }); pfF = { k: null, d: {} }; renderProfile(); return; }
      if ((b = t.closest('[data-pf-v]'))) { var kv2 = b.dataset.pfV.split(':'); pfF.d[kv2[0]] = kv2[1]; pfF.err = ''; renderProfile(); var b2 = $('#pfBody [data-pf-v="' + b.dataset.pfV + '"]'); if (b2) b2.focus({ preventScroll: true }); return; }
      if ((b = t.closest('[data-pf-star]'))) { if (pfF.o !== od.id || pfF.k !== 'rate') pfF = { o: od.id, k: 'rate', d: {} }; pfF.d.n = +b.dataset.pfStar; pfF.err = ''; renderProfile(); var s2 = $('#pfBody [data-pf-star="' + b.dataset.pfStar + '"]'); if (s2) s2.focus({ preventScroll: true }); return; }
      if ((b = t.closest('[data-pf-rmf]'))) { var f0 = (pfF.d.files || []).splice(+b.dataset.pfRmf, 1)[0]; if (f0 && f0.url) URL.revokeObjectURL(f0.url); renderProfile(); return; }
      if ((b = t.closest('[data-pf-send]'))) { pfSend(od, b.dataset.pfSend); return; }
      if (t.closest('[data-pf-ship]')) { pfShipPay(od); return; }
    }
    if (t.closest('[data-look-go]')) { pfLookGo(); return; }
    if (t.closest('[data-signout]')) { XA.signOut(); pfChg = false; notice(T('Anda sudah keluar')); return; }
    if (t.closest('[data-pf-chg]')) { pfChg = true; delete AUS.ch; renderProfile(); var ci = $('[data-au="ch"] [data-otp-phone]'); if (ci) ci.focus(); return; }
    if (t.closest('[data-pk-rm]')) { XA.passkey.remove(); notice(T('Passkey dihapus dari perangkat ini')); return; }
    if ((b = t.closest('[data-pk-new2]'))) { b.disabled = true; XA.passkey.create().then(function () { notice(T('Passkey dibuat — berikutnya masuk dengan sidik jari atau wajah')); renderProfile(); }, function () { b.disabled = false; notice(T('Passkey belum dibuat')); }); return; }
    var li = t.closest('[data-ds]');
    if (li) {
      var d = designs().filter(function (x) { return x.id === li.dataset.ds; })[0]; if (!d) return;
      if (t.closest('[data-ds-rm]')) { store.set('xv5_designs', designs().filter(function (x) { return x.id !== d.id; })); renderProfile(); return; }
      if (t.closest('[data-ds-quote]')) { czQuote(d.cfg, d.base); return; }
      if (t.closest('[data-ds-open]')) { openDesign(d); return; }
    }
    if (t.closest('[data-ad-new]')) { pfAfReset(); pfAf.open = true; renderProfile(); var q = $('[data-af="pf"] [data-reg-q]'); if (q) q.focus(); return; }
    var ad = t.closest('[data-ad]');
    if (ad && me()) {
      var a = (me().addresses || []).filter(function (x) { return x.id === ad.dataset.ad; })[0]; if (!a) return;
      if (t.closest('[data-ad-edit]')) { afFill(pfAf, a, me()); pfAf.open = true; renderProfile(); return; }
      if (t.closest('[data-ad-rm-yes]')) { pfAf.rm = null; XA.removeAddress(a.id); notice(T('Alamat dihapus')); return; }
      if (t.closest('[data-ad-rm-no]')) { pfAf.rm = null; renderProfile(); return; }
      if (t.closest('[data-ad-rm]')) { pfAf.rm = a.id; renderProfile(); return; }
      if (t.closest('[data-ad-primary]')) { a.primary = true; XA.saveAddress(a); notice(T('Alamat utama diganti')); }
    }
  });
  $('#pfBody').addEventListener('input', function (e) { var k = e.target.dataset.look; if (k) pfLook[k] = e.target.value; var k2 = e.target.dataset.pfT; if (k2 && pfF.k) pfF.d[k2] = e.target.value; });
  $('#pfBody').addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.pfIt != null && pfF.k === 'ret') { var i = +t.dataset.pfIt, L = pfF.d.items || (pfF.d.items = []); if (t.checked) { if (L.indexOf(i) < 0) L.push(i); } else if (L.indexOf(i) >= 0) L.splice(L.indexOf(i), 1); return; }
    if (t.dataset.pfT === 'item' && pfF.k) { pfF.d.item = t.value; pfF.d.qty = ''; renderProfile(); return; }
    if (t.hasAttribute('data-pf-file') && pfF.k) {
      var L2 = pfF.d.files || (pfF.d.files = []);
      Array.prototype.slice.call(t.files || [], 0, Math.max(0, 6 - L2.length)).forEach(function (fl) { L2.push({ name: fl.name, file: fl, url: /^image\//.test(fl.type) && window.URL ? URL.createObjectURL(fl) : '' }); });
      pfF.err = ''; renderProfile(); var ad = $('#pfBody .pf-file input') || $('#pfBody .pf-thumbs__x'); if (ad) ad.focus({ preventScroll: true });
    }
  });
  $('#pfBody').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.look) { e.preventDefault(); if (e.target.dataset.look === 'o') { var p = $('[data-look="ph"]', $('#pfBody')); if (p) p.focus(); } else pfLookGo(); } });
  $('#pfBody').addEventListener('change', function (e) { if (e.target.hasAttribute('data-pf-promo')) { XA.update({ waPromo: e.target.checked }); notice(T(e.target.checked ? 'Promo lewat WhatsApp aktif' : 'Promo lewat WhatsApp dimatikan')); return; } if (e.target.hasAttribute('data-pf-remind')) { XA.update({ waRemind: e.target.checked }); notice(T(e.target.checked ? 'Pengingat WhatsApp aktif' : 'Pengingat WhatsApp mati')); } });
  $('#pfBody').addEventListener('focusout', function (e) {
    var i = e.target, fld = i.closest && i.closest('#accForm [data-req]'); if (!fld) return;
    var v = String(i.value || '').trim(), bad = fld.dataset.req === 'aname' ? v.length < 2 : !!v && !/^\S+@\S+\.\S+$/.test(v);
    if (v || fld.dataset.req === 'aname') afMark(fld, bad);
  });
  $('#pfBody').addEventListener('submit', function (e) {
    e.preventDefault();
    if (e.target.id === 'pfCoForm') { pfCoSave(e.target); return; }
    if (e.target.id !== 'accForm') return;
    var patch = {}; $$('[data-acc]', e.target).forEach(function (i) { patch[i.dataset.acc] = i.value.trim(); });
    var badN = String(patch.name || '').length < 2, badE = !!patch.email && !/^\S+@\S+\.\S+$/.test(patch.email);
    afMark($('[data-req="aname"]', e.target), badN); afMark($('[data-req="aemail"]', e.target), badE);
    if (badN || badE) { var f0 = $('.is-err input', e.target); if (f0) f0.focus(); return; }
    if (!patch.email) patch.email = undefined;
    XA.update(patch); notice(T('Tersimpan'));
  });
  enter.profil = function () {
    if (pfDeep) {   // #/lacak?o=…: rincian pesanan itu; bila tidak ada di perangkat ini, isian Lacak terisi nomornya
      var dp = pfDeep; pfDeep = null;
      var o = myOrders().filter(function (x) { return x.id === dp.o; })[0];
      if (o) { pfOrder = o.id; pfTab = 'pesanan'; } else { pfOrder = null; pfLook.o = dp.o || ''; }
    }
    renderProfile();
  };
  renderMe(); renderProfile();

  /* ======================================================================
     MANUFAKTUR
     ====================================================================== */
  var stagesEl = $('#stages'), stageSel = -1, ROMAN = ['I', 'II', 'III', 'IV'], mls = [];
  function renderStages() {
    stagesEl.innerHTML = XV.FACTORIES.map(function (f, i) {
      return '<li class="' + (i === stageSel ? 'is-on' : '') + '"><button type="button" data-st="' + i + '"><span class="st__n">' + ROMAN[i] + '</span><span class="st__p">' + esc(f.place) + '</span><span class="st__r">' + esc(T(f.role)) + '</span><span class="st__t">' + esc(T(f.text)) + '</span></button></li>';
    }).join('');
    $('#mLabels').innerHTML = XV.FACTORIES.map(function (f, i) { return '<span class="mlabel" data-ml="' + i + '"><b>' + esc(f.place) + '</b><span>' + esc(T(f.role)) + '</span></span>'; }).join('');
    mls = $$('.mlabel');
  }
  renderStages();
  function setStage(i) {
    stageSel = i;
    $$('li', stagesEl).forEach(function (li, k) { li.classList.toggle('is-on', k === i); });
    mls.forEach(function (m, k) { m.classList.toggle('is-on', k === i); m.classList.toggle('is-dim', i >= 0 && k !== i); });
    if (!XW.ok) return;
    mapDetail(i);
    if (i >= 0) XW.mapFocus(i); else XW.mapOverview();
  }
  stagesEl.addEventListener('click', function (e) { var b = e.target.closest('[data-st]'); if (b) setStage(+b.dataset.st === stageSel ? -1 : +b.dataset.st); });
  $('#stageAll').addEventListener('click', function () { setStage(-1); });
  function countUp() {
    // C105: angka naik satu per satu — kiri → kanan, tiap kolom bawah → atas
    $('#figs [data-count]').map(function (b) { return { b: b, x: Math.round(b.getBoundingClientRect().left), y: b.getBoundingClientRect().top }; }).sort(function (p, q) { return p.x - q.x || q.y - p.y; }).forEach(function (p, k) {
      var b = p.b, to = +b.dataset.count, pre = b.dataset.prefix || '', suf = b.dataset.suffix || '';
      if (!ANIM) { b.textContent = pre + to + suf; return; }
      var o = { v: 0 };
      G.to(o, { v: to, duration: 1.6, delay: .5 + k * .12, ease: 'power3.out', onUpdate: function () { b.textContent = pre + Math.round(o.v) + suf; } });
    });
  }
  enter.manufaktur = function () { setStage(-1); countUp(); };
  leave.manufaktur = function () { mls.forEach(function (m) { m.classList.remove('is-vis'); }); };

  /* ======================================================================
     Label & garis ukur dari panggung 3D
     ====================================================================== */
  /* ---- Pengaturan › Tampilkan ukuran: semua garis ukur di panggung + kartu rincian ---- */
  var dimsSvg = $('#dims'), dimCard = $('#dimCard'), dimsHtml = '', dimsSig = '', dimsCache = null;
  /* mode ukuran: 0 = Off · 1 = Basic (lebar, dalam, tinggi) · 2 = Advance (semua: dudukan, kaki, lengan, tebal top, headboard … dari data toko + diukur dari model) */
  var dimsMode = function () { var v = +store.get('xv5_dims', 0); return v === 2 ? 2 : v === 1 ? 1 : 0; };
  var dimsOn = function () { return dimsMode() > 0; };
  /* "Lainnya" di data/specs.json (mis. "Ketinggian Dudukan: 45cm · Ketebalan Dudukan: 12cm") → baris kartu + garis tegak
     dari lantai untuk yang berupa ketinggian (dudukan, kaki, lengan, daun meja, ambalan) */
  var SPEC_V = [[/^(ke)?tinggi(an)? (permukaan )?duduk(an)?$/i, 'seatH'], [/^(ke)?tinggi(an)? kaki$/i, 'legH'], [/^(ke)?tinggi(an)? (tanganan|lengan)$/i, 'armH'], [/^(ke)?tinggi(an)? (daun meja|meja|top)$/i, 'topH'], [/^(ke)?tinggi(an)? ambalan$/i, 'shelfH'], [/^(ke)?tinggi(an)? headboard$/i, 'hbH'], [/^(ke)?tinggi(an)? (kasur|dipan)$/i, 'matH']];
  var SPEC_LAB = { seatH: 'Tinggi dudukan', legH: 'Tinggi kaki', armH: 'Tinggi lengan', topH: 'Tinggi daun meja', shelfH: 'Tinggi ambalan', hbH: 'Tinggi headboard', matH: 'Tinggi kasur' };
  function specExtra(other, rows, v) {
    String(other || '').split(/\s*[·•|;]\s*|\s{2,}/).forEach(function (part) {
      var m = part.match(/^\s*([^:]{2,40}?)\s*:\s*(.+?)\s*$/); if (!m) return;
      var lab = m[1].replace(/\s+/g, ' ').trim(), val = m[2].trim();
      var num = val.match(/^([\d.,]+)\s*(mm|cm|m)?\b/i), cm = num ? +num[1].replace(',', '.') * (num[2] && num[2].toLowerCase() === 'mm' ? .1 : num[2] && num[2].toLowerCase() === 'm' ? 100 : 1) : null;
      var key = null; SPEC_V.forEach(function (q) { if (!key && q[0].test(lab)) key = q[1]; });
      var L2 = key ? T(SPEC_LAB[key]) : lab.charAt(0).toUpperCase() + lab.slice(1).toLowerCase();
      if (rows.some(function (r) { return r[0] === L2; })) return;
      rows.push([L2, cm != null && num[0].length >= val.length - 1 ? (Math.round(cm * 10) / 10) + ' cm' : val]);
      if (key && cm && cm > 2) v.push({ l: L2, cm: Math.round(cm * 10) / 10 });
    });
  }
  var cmOf = function (s) { var n = String(s || '').match(/\d+(\.\d+)?/g); return n && n.length >= 2 ? n.map(Number) : null; };
  function dimsInfo() {
    var lab = { w: T('Lebar'), d: T('Dalam'), h: T('Tinggi') }, rows = [], v = [], adv = dimsMode() === 2;
    if (stageKind === 'custom' && cz) {
      if (!adv) { var rd = /^(round|square)$/.test(cz.topShape) && cz.dia; rows.push([T('Ukuran'), XC.dimsText(cz)]); return { exact: true, w: rd ? +cz.dia : +cz.w, d: rd ? +cz.dia : /^(lkiri|lkanan|lcurve|u|chaise)/.test(cz.shape || '') ? null : +cz.d, h: +cz.h, labels: lab, v: [], rows: rows, title: czTitle() }; }
      var gs = XC.groups(cz, 'ukuran').concat(XC.groups(cz, 'detail')), has = function (id) { return gs.some(function (g) { return g.id === id; }); };
      rows.push([T('Ukuran'), XC.dimsText(cz)]);
      gs.forEach(function (g) { if (g.type === 'range' && g.unit === 'cm' && !/^(w|d|h)$/.test(g.id)) rows.push([L(g), cz[g.id] + ' cm']); });
      if (has('seatH')) v.push({ l: T('Tinggi dudukan'), cm: +cz.seatH });
      if (has('legH')) v.push({ l: T('Tinggi kaki'), cm: +cz.legH });
      if (has('armH')) v.push({ l: T('Tinggi lengan'), cm: +cz.armH });
      if (has('hbH')) v.push({ l: T('Tinggi headboard'), cm: +cz.hbH });
      if (cz.cat === 'meja' && +cz.h && +cz.thick) v.push({ l: T('Bawah top'), cm: Math.round(+cz.h - +cz.thick) });
      if (cz.cat === 'divan' && cz.mattress && +cz.h && XC.sub(cz).bed) v.push({ l: T('Divan'), cm: +cz.h });
      if (cz.cat === 'kabinet' && Array.isArray(cz.layout)) rows.push([T('Kolom'), String(cz.layout.length)]);
      var round = /^(round|square)$/.test(cz.topShape) && cz.dia;
      var seatProbe = cz.cat === 'kursi' && (/^(armchair|bench|dining|stool)$/.test(cz.sub) || cz.sub === 'sofa' && /^(lurus|modular)$/.test(cz.shape || 'lurus'));
      var czProbe = seatProbe ? 'seat' : cz.cat === 'meja' ? 'table' : cz.cat === 'kabinet' ? 'cabinet' : cz.cat === 'divan' ? 'bed' : null;
      return { exact: true, probe: czProbe, key: JSON.stringify(cz), plabels: PLAB(), w: round ? +cz.dia : +cz.w, d: round ? +cz.dia : /^(lkiri|lkanan|lcurve|u|chaise)/.test(cz.shape || '') ? null : +cz.d, h: +cz.h, labels: lab, v: v, rows: rows, title: czTitle() };
    }
    if (stageKind === 'cubixcfg') { var ms = XW.measure && XW.measure(); return ms ? { w: ms.w, d: ms.d, h: ms.h, labels: lab, rows: [[lab.w, ms.w + ' cm'], [lab.d, ms.d + ' cm'], [lab.h, ms.h + ' cm']], title: T('Konfigurasi CUBIX') } : null; }
    if (stageKind === 'cubix') return { w: 248, d: 86, h: 74, labels: lab, rows: [[lab.w, '248 cm'], [lab.d, '86 cm'], [lab.h, '74 cm']], title: 'CUBIX Modular', probe: adv ? 'seat' : null, key: 'cubix', plabels: PLAB() };
    if (stageKind === 'product' && furniture.p) {
      // Basic: L × D × H dari produk → data toko (specs.json) → diukur dari model 3D. Advance: + "lainnya" toko + diukur per bagian.
      var p = furniture.p, sp = SPECS && SPECS[p.id] || {}, sr = (sp.rows || []).filter(function (r) { return r.w || r.d || r.h; })[0];
      var n = cmOf(p.dims) || (sr && sr.w && sr.d ? [sr.w, sr.d, sr.h] : null), m = XW.measure && XW.measure(), md = m && m.kind === 'model';
      if (!n && md) n = [m.w, m.d, m.h];
      if (n) rows = [[lab.w, n[0] + ' cm'], [lab.d, n[1] + ' cm']].concat(n[2] ? [[lab.h, n[2] + ' cm']] : []);
      else rows = [[T('Dimensi'), T('Belum tercatat')]];
      if (adv && (sp.rows || []).length) specExtra(sp.rows[0].other, rows, v);
      if (!cmOf(p.dims) && !sr && md) rows.push([T('Sumber'), T('Model 3D')]);
      var id = p.id + ' ' + p.name + ' ' + (p.type || ''), probe = null;
      if (adv && md) probe = p.cat === 'seats' ? (/ottoman|pouf|puff|pillow|bantal|stool|tesse|rhombio/i.test(id) ? null : 'seat') : p.cat === 'tables' ? 'table' : p.cat === 'cabinet' ? 'cabinet' : p.cat === 'bedframe' ? 'bed' : null;
      return { probe: probe, key: p.id + (m ? '|' + m.w + 'x' + m.d + 'x' + m.h : ''), plabels: PLAB(), w: n && n[0], d: n && n[1], h: n && n[2], labels: lab, v: v, rows: rows, title: p.name };
    }
    return null;
  }
  // label ukuran bagian (diukur dari model di world.js)
  function PLAB() { return { seatD: T('Kedalaman dudukan'), backD: T('Tebal sandaran'), armW: T('Tebal lengan'), seatL: T('Panjang dudukan'), seatTop: T('Tinggi dudukan'), armTop: T('Tinggi lengan'), legH: T('Tinggi kaki'), topT: T('Tebal top'), clear: T('Ruang bawah'), matH: T('Tinggi kasur'), hbT: T('Tebal headboard'), fbH: T('Tinggi footboard'), bodyD: T('Dalam badan'), legW: T('Tebal kaki') }; }
  /* penempatan label ukuran: geometri layar sederhana */
  var dimsPrevPos = {}, dimMeasure = null, dimWidths = {};
  function dimLabelW(k, t) {
    var key = k + '|' + t;
    if (dimWidths[key]) return dimWidths[key];
    if (!dimMeasure) dimMeasure = document.createElement('canvas').getContext('2d');
    var fam = getComputedStyle(document.documentElement).getPropertyValue('--f-h') || 'sans-serif';
    dimMeasure.font = '400 8px ' + fam; var kw = dimMeasure.measureText(String(k).toUpperCase()).width + String(k).length * 8 * .22;
    dimMeasure.font = '400 10.5px ' + fam; var tw = dimMeasure.measureText(t).width + t.length * 10.5 * .14;
    return (dimWidths[key] = Math.ceil(kw + 6 + tw));
  }
  function convexHull(pts) {
    if (pts.length < 3) return pts.slice();
    var p = pts.map(function (q) { return { x: q.x, y: q.y }; }).sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var cross = function (o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }, lo = [], up = [], i;
    for (i = 0; i < p.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 0) lo.pop(); lo.push(p[i]); }
    for (i = p.length - 1; i >= 0; i--) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p[i]) <= 0) up.pop(); up.push(p[i]); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  function inPoly(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }
  function segsCross(p1, p2, p3, p4) {
    var d = function (a, b, c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); };
    var d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
    return (d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0);
  }
  function rectEdges(r) {
    var a = { x: r.x, y: r.y }, b = { x: r.x + r.w, y: r.y }, c = { x: r.x + r.w, y: r.y + r.h }, d = { x: r.x, y: r.y + r.h };
    return [[a, b], [b, c], [c, d], [d, a]];
  }
  function grow(r, m) { return { x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m }; }
  function rectsHit(a, b, m) { return a.x - m < b.x + b.w && b.x - m < a.x + a.w && a.y - m < b.y + b.h && b.y - m < a.y + a.h; }
  function segHitsRect(p, q, r, m) {
    r = grow(r, m || 0);
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return true;
    if (q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h) return true;
    return rectEdges(r).some(function (e) { return segsCross(p, q, e[0], e[1]); });
  }
  function rectHitsPoly(r, poly, m) {
    if (poly.length < 3) return false;
    r = grow(r, m || 0);
    var corners = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h], [r.x + r.w / 2, r.y + r.h / 2]];
    if (corners.some(function (k) { return inPoly(k[0], k[1], poly); })) return true;
    if (poly.some(function (p) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; })) return true;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) if (rectEdges(r).some(function (e) { return segsCross(poly[i], poly[j], e[0], e[1]); })) return true;
    return false;
  }
  // kandidat posisi label di sepanjang garis (tengah dulu), di kedua sisi, dua jarak; label ujung (garis tegak) juga di atas ujungnya
  // area UI yang tidak boleh tertutup label (diperbarui tiap 0,4 detik)
  var dimUi = { t: 0, list: [] };
  function dimUiRects() {
    var now = performance.now();
    if (now - dimUi.t > 400) {
      dimUi.t = now;
      dimUi.list = ['#detail', '.panel.is-open, .panel', '#dimCard.is-on', '.rail', '.recenter.is-on', '.top', '#czPicker.is-open', '#xRT.is-on', '#xRight:not(.is-empty)', '#tools', '#pdAdvBox.is-on'].map(function (sel) { var e = document.querySelector(sel); if (!e) return null; var r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > .05 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; }).filter(Boolean);
    }
    return dimUi.list;
  }
  function segsCrossPoly(l, poly) { var a = { x: l.x, y: l.y }, b = { x: l.ex, y: l.ey }; for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) if (segsCross(a, b, poly[i], poly[j])) return true; return false; }
  function dimCandidates(q, c, w, h) {
    var dx = q.b.x - q.a.x, dy = q.b.y - q.a.y, len = Math.sqrt(dx * dx + dy * dy), nx = -dy / len, ny = dx / len, out = [];
    var ts = q.at === 'end' ? [1, .75, .5, .25] : [.5, .34, .66, .2, .8];
    var mx = (q.a.x + q.b.x) / 2, my = (q.a.y + q.b.y) / 2, outward = nx * (mx - c.x) + ny * (my - c.y) >= 0 ? 1 : -1;
    var pref = q.at === 'end' || q.side ? (q.side > 0 ? (nx > 0 ? 1 : -1) : (nx > 0 ? -1 : 1)) : outward;
    ts.forEach(function (tt, ti) {
      var px = q.a.x + dx * tt, py = q.a.y + dy * tt;
      [pref, -pref].forEach(function (sd, si) {
        [10, 24, 46, 76, 112, 156, 210].forEach(function (dist, di) {
          var ux = nx * sd, uy = ny * sd, ext = Math.abs(ux) * w / 2 + Math.abs(uy) * h / 2;
          var cx = px + ux * (dist + ext), cy = py + uy * (dist + ext);
          out.push({ r: { x: cx - w / 2, y: cy - h / 2, w: w, h: h }, cost: ti * 6 + si * 14 + di * 9, lead: dist > 24 ? { x: px, y: py, ex: cx - ux * ext, ey: cy - uy * ext, t: tt } : null });
        });
      });
    });
    if (q.at === 'end') { var top = q.b.y < q.a.y ? q.b : q.a; out.push({ r: { x: top.x - w / 2, y: top.y - 12 - h, w: w, h: h }, cost: 10 }); }
    return out;
  }
  var dimsStatSig = null;
  function renderDims(segs) {
    var on = dimsOn() && /^(custom|cubix|cubixcfg|product)$/.test(stageKind) && !/^(manufaktur|galeri)$/.test(current);
    var ms = on && XW.measure ? XW.measure() : null;
    var sig = on ? stageKind + '|' + dimsMode() + '|' + (SPECS ? 1 : 0) + '|' + (stageKind === 'custom' ? JSON.stringify(cz) : stageKind === 'cubixcfg' ? JSON.stringify(cbx.mods) : furniture.p ? furniture.p.id : '') + '|' + (I18N ? I18N.lang() : '') + '|' + (ms ? ms.kind + ms.w : '') : '';
    if (on && !SPECS) loadSpecs();
    if (sig !== dimsSig) {
      dimsSig = sig; dimsCache = on ? dimsInfo() : null;
      if (XW.setDims) XW.setDims(!!dimsCache, dimsCache);
      dimsStatSig = null;
    }
    var stats = (dimsCache && segs && segs.stats || []).filter(function (r) { return !dimsCache.rows.some(function (q) { return q[0] === r[0]; }); }), ssig = sig + JSON.stringify(stats);
    if (ssig !== dimsStatSig) {
      dimsStatSig = ssig;
      dimCard.innerHTML = dimsCache ? '<p>' + T('Ukuran') + ' · ' + esc(dimsCache.title || '') + '</p><dl>' + dimsCache.rows.concat(stats).map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' : '';
    }
    dimCard.classList.toggle('is-on', !!dimsCache);
    var html = '';
    if (dimsCache && segs) {
      var f = function (n) { return n.toFixed(1); };
      var hull = convexHull((segs.box || []).filter(function (p) { return p.v; })), placed = [], ui = dimUiRects(), leads = [];
      var vis = segs.filter(function (q) { return q.a.v && q.b.v && Math.sqrt(Math.pow(q.b.x - q.a.x, 2) + Math.pow(q.b.y - q.a.y, 2)) >= 8; });
      var c = hull.length ? hull.reduce(function (m, p) { return { x: m.x + p.x / hull.length, y: m.y + p.y / hull.length }; }, { x: 0, y: 0 }) : segs.center;
      // v10 (pemilik 19 Des): garis dan ujungnya digambar world.js di dalam panggung, tertutup furnitur bila berada di belakangnya;
      // di sini tinggal label dan garis penunjuk label
      html += '<g class="x3d"></g>';
      // label: pilih posisi kandidat dengan penalti terkecil — tidak menabrak objek, label lain, atau garis
      vis.forEach(function (q) {
        var lw = dimLabelW(q.k, q.t), lh = 14, best = null;
        dimCandidates(q, c, lw, lh).forEach(function (cd, ci) {
          var r = cd.r, pen = cd.cost;
          if (rectHitsPoly(r, hull, 3)) pen += 1000;
          ui.forEach(function (o) { if (rectsHit(r, o, 6)) pen += 900; });
          if (cd.lead && hull.length > 2 && segsCrossPoly(cd.lead, hull)) pen += 60;
          placed.forEach(function (o) { if (rectsHit(r, o, 4)) pen += 800; });
          vis.forEach(function (o) { if (segHitsRect(o.a, o.b, r, 1)) pen += o === q ? 120 : 300; });
          if (r.x < 6 || r.y < 6 || r.x + r.w > innerWidth - 6 || r.y + r.h > innerHeight - 6) pen += 600;
          if (dimsPrevPos[q.k] === ci) pen -= 4;   // tahan posisi lama → tidak bergetar
          if (!best || pen < best.pen) best = { pen: pen, r: r, ci: ci, lead: cd.lead };
        });
        dimsPrevPos[q.k] = best.ci; placed.push(best.r);
        var r = best.r;
        // garis penunjuk label: digambar world.js pada kedalaman titik garisnya → ikut tertutup furnitur bila garisnya di belakang
        if (best.lead) leads.push({ x: best.lead.x, y: best.lead.y, ex: best.lead.ex, ey: best.lead.ey, z: q.a.z + (q.b.z - q.a.z) * best.lead.t });
        if (best.pen >= 900) html += '<rect class="bg" x="' + f(r.x - 5) + '" y="' + f(r.y - 2) + '" width="' + f(r.w + 10) + '" height="' + f(r.h + 4) + '" rx="4"/>';
        html += '<text x="' + f(r.x) + '" y="' + f(r.y + r.h / 2) + '" dominant-baseline="middle"><tspan class="k">' + esc(q.k) + '</tspan><tspan dx="6">' + esc(q.t) + '</tspan></text>';
      });
    }
    if (XW.setDimLeads) XW.setDimLeads(dimsCache && segs ? leads : null);
    if (html !== dimsHtml) { dimsHtml = html; dimsSvg.innerHTML = html; }
    dimsSvg.classList.toggle('is-on', !!html);
    return !!html;
  }
  var humSvg = $('#humLine'), humHtml = '';
  function renderHum(h) {
    var html = '';
    if (h && h.t > 0 && h.b.v && h.c.v) {   // 26 Okt (pemilik): cukup garis titik-titik tipis dari puncak kepala, mendatar ke arah objek
      var f = function (n) { return n.toFixed(1); }, t = h.t, ex = h.b.x + (h.c.x - h.b.x) * t, ey = h.b.y + (h.c.y - h.b.y) * t, rt = h.c.x >= h.b.x;
      html += '<line class="dot" x1="' + f(h.b.x) + '" y1="' + f(h.b.y) + '" x2="' + f(ex) + '" y2="' + f(ey) + '"/>';
      html += '<text style="opacity:' + f(Math.min(1, t * 2)) + '" x="' + f(h.b.x + (rt ? 6 : -6)) + '" y="' + f(h.b.y - 9) + '" text-anchor="' + (rt ? 'start' : 'end') + '"><tspan class="k">' + esc(T(h.lab || 'Manusia')) + '</tspan><tspan dx="6">' + h.hcm + ' cm</tspan></text>';
    }
    if (html !== humHtml) { humHtml = html; humSvg.innerHTML = html; }
    humSvg.classList.toggle('is-on', !!html);
  }
  XW.onFrame = function (L) {
    // garis ukur hanya tampil bila Pengaturan › Tampilkan ukuran aktif
    renderDims(L.dims);
    renderHum(L.hum);
    if (current === 'manufaktur') {
      mls.forEach(function (m, i) {
        var p = L.beacons && L.beacons[i];
        if (!p || !p.v) { m.classList.remove('is-vis'); return; }
        var anchor = isMobile() ? (i === 0 ? 'translate(calc(-100% - 8px), -100%)' : 'translate(8px, -100%)') : i === 1 ? 'translate(calc(-100% - 12px), -50%)' : i === 3 ? 'translate(14px, 35%)' : 'translate(8px, -100%)';
        if (isMobile() && (i === 2 || i === 3) && stageSel !== i) { m.classList.remove('is-vis'); return; }
        m.classList.add('is-vis');
        m.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) ' + anchor;
      });
    }
  };

  /* ======================================================================
     BISNIS
     ====================================================================== */
  function renderServices() {
    $('#services').innerHTML = XV.SERVICES.map(function (s) {
      return '<li><a href="' + wa(T('Halo XIONCO, saya tertarik dengan layanan {title} ({note}) untuk proyek saya.', { title: s.title, note: T(s.note) })) + '" target="_blank" rel="noopener">' +
        '<span class="svc__n">' + s.n + '</span><span class="svc__t">' + esc(s.title) + '</span><span class="svc__d">' + esc(T(s.note)) + '</span><svg viewBox="0 0 24 24"><use href="#i-arrow"/></svg></a></li>';
    }).join('');
  }
  renderServices();
  $('#clients').textContent = XV.CLIENTS.join(' · ');
  $('#bform').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#fName').value.trim(), phone = $('#fPhone').value.replace(/[^\d+]/g, ''), note = $('#bNote');
    $('#fName').parentNode.classList.toggle('is-err', !name);
    $('#fPhone').parentNode.classList.toggle('is-err', phone.length < 8);
    if (!name || phone.length < 8) { note.textContent = T('Mohon lengkapi nama dan nomor WhatsApp yang valid.'); note.classList.add('is-err'); return; }
    note.classList.remove('is-err'); note.textContent = T('Membuka WhatsApp…');
    var msg = T('Halo XIONCO, saya {name} ({phone}).', { name: name, phone: phone }) + '\n' + T('Jenis proyek') + ': ' + $('#fType').value + '\n' + T('Nilai proyek') + ': ' + $('#fValue').value + ($('#fNeed').value.trim() ? '\n' + T('Kebutuhan') + ': ' + $('#fNeed').value.trim() : '');
    window.open(wa(msg), '_blank', 'noopener'); xt('Contact');
  });

  /* ======================================================================
     GALERI — karya terpilih berdiri di panggung
     ====================================================================== */
  var galSel = 0;
  function renderGallery() {
    $('#gal').innerHTML = XV.MUSE.map(function (m, i) {
      return '<button type="button" class="' + (i === galSel ? 'is-on' : '') + '" data-g="' + i + '"><img src="' + src(m.img, 768) + '" alt="' + esc(m.title) + '" loading="lazy" decoding="async"><span>' + esc(m.title) + '</span><em>' + esc(T(m.note)) + '</em></button>';
    }).join('');
  }
  renderGallery();
  function artDetail(i) {
    var m = XV.MUSE[i];
    setDetail({ name: m.title, sub: T(m.note), cols: [[T('Karya'), String(i + 1).padStart(2, '0') + ' / ' + String(XV.MUSE.length).padStart(2, '0')]], act: { t: T('Diskusikan'), icon: 'i-wa', href: wa(T('Halo XIONCO, saya tertarik dengan proyek seperti "{title}" ({note}).', { title: m.title, note: T(m.note) })) } });
  }
  function showArt(i) {
    galSel = i;
    var m = XV.MUSE[i];
    stageKind = 'art';
    $$('#gal button').forEach(function (b, k) { b.classList.toggle('is-on', k === i); });
    if (XW.ok) XW.showArt(src(m.img, 1024));
    artDetail(i);
  }
  $('#gal').addEventListener('click', function (e) {
    var b = e.target.closest('[data-g]'); if (!b) return;
    if (GW.on) gwLeave(true);                                        // karya dipilih → keluar dari jalan-jalan, karya berdiri di panggung
    showArt(+b.dataset.g);
  });

  /* ======================================================================
     GALERI — jalan-jalan ruang: gulir = kamera bergeser, berputar tanpa ujung
     Frame berurutan di assets/galeri/<set>/NNN.webp digambar di kanvas penuh layar
     (campuran halus antar frame + inersia). Set 'ref' = frame dari video referensi
     pemilik untuk menyamakan layout (lokal saja, tidak online) — nanti diganti render
     ruang XIONCO. Bila frame tidak ada (mis. di situs online) → Galeri karya seperti biasa.
     ====================================================================== */
  var GW = { set: 'g1', n: 165, on: false, ok: null, pos: 0, target: 0, imgs: [], bm: {}, shown: -1, raf: 0, w: 0, h: 0,
    rooms: [[0, 'Lobi'], [12, 'Ruang keluarga'], [38, 'Ruang biliar'], [70, 'Kamar tidur'], [100, 'Ruang seni'], [128, 'Bar'], [150, 'Lounge']] };
  var gwEl = $('#gwalk'), gwC = $('#gwalkC'), gwX = gwC.getContext('2d');
  function gwSrc(i, set) { return '../assets/galeri/' + (set || GW.set) + '/' + (gwLo() ? 'lo/' : '') + String(i).padStart(3, '0') + '.webp'; }
  // C125 mode Ringan: foto Galeri 854×480 (folder lo/, "lo": true di sets.json) + lebih sedikit foto disimpan di memori
  function gwLo() { return gfxNow() === 'lite' && !!(GW.liveSet && GW.liveSet.lo); }
  function gwReload() { if (GW.live || !GW.imgs.length) return; GW.imgs = []; gwBmClear(); if (GW.on) gwLoad(); }
  function gwUsable() { return GW.ok !== false; }
  // Versi ruang (assets/galeri/sets.json): tiap versi = satu set frame + daftar ruang, tampil sebagai kartu
  // di panel Galeri (klik = pindah versi), tombol G = versi berikutnya. Saat dibuka selalu versi TERBARU
  // (urutan terakhir di sets.json), kecuali ?galset=id. Nama versi tampil di bawah judul.
  // Set yang frame-nya tidak ada (mis. 'ref' = video referensi, hanya lokal) tidak ditampilkan.
  var GW_SETS = [], GW_ALL = [], gwWant = null;
  /* C107: versi galeri lain disimpan di Developer Settings › Pengaturan › Galeri (lihat / jadikan versi aktif sementara) */
  function gwDevCard(dev) {
    if (!dev) return;
    var add = function () {
      if (!window.XVDevkit) return false;
      XVDevkit.add({ id: 'galsets', l: 'Galeri', prefix: 'galset', icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 15l5-5 4 4 3-3 6 6"/>',
        count: function () { return GW_ALL.length || ''; },
        render: function (ctx) {
          ctx.head('Galeri', 'Versi galeri', 'Pengunjung hanya melihat versi publik ("public": true di assets/galeri/sets.json) — sekarang Inspirational Museum (v12). Versi lain tersimpan di sini: klik untuk membuka di Galeri (sementara, hanya di browser ini).');
          ctx.el.body.innerHTML = '<div class="sets"><div class="card set">' + GW_ALL.map(function (s2) { return '<button class="btn" type="button" data-act="galset" data-id="' + ctx.esc(s2.id) + '" style="margin:0 8px 8px 0">' + ctx.esc(s2.title) + (s2.public ? ' · publik' : '') + (s2.spots ? ' · titik produk' : '') + '</button>'; }).join('') + '</div></div>';
        },
        click: function (tg, e, ctx) { var s2 = GW_ALL.filter(function (x) { return x.id === tg.dataset.id; })[0]; if (!s2) return; if (GW_SETS.indexOf(s2) < 0) GW_SETS.push(s2); gwUse(s2); gwSets(); go('galeri'); ctx.toast('Galeri: ' + s2.title); } });
      return true;
    };
    if (!add()) addEventListener('load', add);
  }
  try { gwWant = new URLSearchParams(location.search).get('galset'); } catch (e) {}
  function gwFind(id) { for (var i = 0; i < GW_SETS.length; i++) if (GW_SETS[i].id === id) return GW_SETS[i]; return null; }
  function gwUse(s, quiet) {
    GW.set = s.id; GW.n = s.n; GW.rooms = s.rooms; GW.imgs = []; GW.pos = GW.target = 0; gwBmClear(); gwNav();
    GW.live = s.type === '3d' && !!window.XG3; GW.liveSet = s; GW.dirty = true; gsUse(s);
    $('#gwalk3').hidden = !GW.live; gwC.hidden = GW.live;
    if (GW.live && GW.on) gw3Load();
    $('#gwalkVer').textContent = T(s.title.replace(/^galery1( · )?/, '')) || T('video referensi');   // C105: judul set lewat kamus
    $$('#galSets [data-set]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.set === s.id); });
    if (GW.on) gwLoad();
    if (!quiet) notice(s.title + ' — ' + T(s.note));
  }
  function gwSets() {
    $('#galSetsH').hidden = !GW_SETS.length;
    $('#galSets').innerHTML = GW_SETS.map(function (s) {
      var th = s.thumb || String(Math.round(s.n * 0.05)).padStart(3, '0') + '.webp';
      return '<button type="button" data-set="' + esc(s.id) + '" class="' + (s.id === GW.set ? 'is-on' : '') + '"><img src="../assets/galeri/' + esc(s.id) + '/' + esc(th) + '" alt="" loading="lazy" decoding="async"><span>' + esc(T(s.title)) + '</span><em>' + esc(T(s.note)) + '</em></button>';
    }).join('');
  }
  fetch('../assets/galeri/sets.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (list) {
    var left = list.length, ok = [];
    list.forEach(function (s, i) {
      var im = new Image();
      im.onload = function () { ok[i] = s; done(); };
      im.onerror = function () { ok[i] = null; done(); };
      im.src = '../assets/galeri/' + s.id + '/' + (s.thumb || '000.webp');
    });
    function done() {
      if (--left) return;
      var dev = /^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost|.+\.test)$/.test(location.hostname); try { dev = dev || localStorage.getItem('xionco.dev') === '1'; } catch (e) {}
      GW_ALL = ok.filter(Boolean);
      GW_SETS = GW_ALL.filter(function (s) { return s.public || (gwWant && s.id === gwWant); });   // C107: pengunjung hanya versi publik (v12 · Inspirational Museum)
      if (!GW_SETS.length) GW_SETS = GW_ALL.slice(-1);
      gwDevCard(dev);
      if (!GW_SETS.length) { GW.ok = false; if (current === 'galeri' && GW.on) { gwLeave(); open('galeri'); } return; }
      GW.ok = true; gwUse(gwFind(gwWant) || GW_SETS[GW_SETS.length - 1], true); gwSets();
    }
  }).catch(function () { GW.ok = false; if (current === 'galeri' && GW.on) { gwLeave(); open('galeri'); } });
  $('#galSets').addEventListener('click', function (e) {
    var b = e.target.closest('[data-set]'); if (!b) return;
    var s = gwFind(b.dataset.set); if (!s) return;
    gwUse(s); gwList(false); if (!GW.on) gwEnter();
  });
  function gwSwitch() {
    if (GW_SETS.length < 2) return;
    var i = GW_SETS.indexOf(gwFind(GW.set)); gwUse(GW_SETS[(i + 1) % GW_SETS.length]);
  }
  function gw3Load() {
    XG3.load(GW.liveSet, $('#gwalk3')).then(function () { gwSize(); GW.dirty = true; gwDraw(); }).catch(function () { notice(T('3D langsung gagal dimuat')); });
  }
  function gwLoad() {
    if (GW.live) { gw3Load(); return; }
    if (!GW.imgs.length) { GW.imgs = new Array(GW.n); GW.imgs.busy = 0; }
    gwFill(Math.round(GW.pos), 1);
  }
  // Jendela frame di sekitar posisi: 30 ke arah gerak + 10 di belakang dimuat BERURUTAN dari yang terdekat (6 sekaligus),
  // tiap frame didekode dulu (decode()). Frame lebih dari 40 dari posisi dilepas (paling banyak ±80 frame ≈ 300 MB): dulu SEMUA frame disimpan terdekode —
  // 519 frame 1280×720 ≈ 1,9 GB → Safari/HP memuat ulang tab (crash) menjelang akhir jalur (C72). Berkasnya tetap di
  // cache HTTP, jadi kembali cepat saat digulir balik.
  // Ringan (C125): 12 ke depan + 4 di belakang, dilepas lewat 12 → paling banyak ±25 foto 854×480 (±40 MB, dulu ±300 MB)
  var GW_AHEAD = 30, GW_BEHIND = 10, GW_DROP = 40, GW_PAR = 6;
  function gwWin() { return gwLo() ? { a: 12, b: 4, d: 12, p: 3 } : { a: GW_AHEAD, b: GW_BEHIND, d: GW_DROP, p: GW_PAR }; }
  function gwFill(c, dir) {
    var imgs = GW.imgs, n = GW.n, set = GW.set, s = dir < 0 ? -1 : 1, w = gwWin(), k, d, i, j;
    if (GW.live || !imgs.length) return;
    for (k in imgs) {
      if (!/^\d+$/.test(k)) continue;
      d = ((k - c) % n + n) % n; if (Math.min(d, n - d) <= w.d) continue;
      if (!imgs[k]._done) continue;                                     // masih dimuat: dilepas setelah selesai
      imgs[k].src = ''; delete imgs[k];
    }
    for (i = 0, j = 1; i <= w.a && imgs.busy < w.p; i++) {
      gwOne(imgs, (((c + s * i) % n) + n) % n, set);
      if (i % 3 === 2 && j <= w.b) gwOne(imgs, (((c - s * j++) % n) + n) % n, set);
    }
  }
  function gwOne(imgs, k, set) {
    if (imgs[k] || imgs.busy >= gwWin().p) return;
    var im = new Image(), done = function () {
      if (im._done) return;
      im._ok = !!im.naturalWidth; im._done = true; imgs.busy--;
      if (GW.imgs === imgs) gwFill(Math.round(GW.pos), GW.target - GW.pos);   // versi sudah diganti → berhenti
    };
    imgs.busy++; im.decoding = 'async'; im.src = gwSrc(k, set); imgs[k] = im;
    // decode() dulu; bila browser menunda dekode (tab/panel tersembunyi) pemuatan tidak boleh macet → 0,5 s setelah termuat lanjut
    im.onload = function () { setTimeout(done, 500); }; im.onerror = done;
    if (im.decode) im.decode().then(done, function () {});
  }
  // Jendela ImageBitmap terdekode di sekitar posisi (lebih jauh ke arah gerak): menggambar bitmap tidak
  // mendekode ulang di utas utama, jadi tiap frame jalan tepat waktu. Di luar jendela dilepas (memori).
  function gwBmClear() { for (var k in GW.bm) if (GW.bm[k] !== 'wait') GW.bm[k].close(); GW.bm = {}; GW.shown = -1; }
  function gwKeep(c, dir) {
    if (!window.createImageBitmap) return;
    var bm = GW.bm, imgs = GW.imgs, want = {}, i, k, im, fw = gwLo() ? 6 : 18, bk = gwLo() ? 2 : 6;   // C125: Ringan → jendela bitmap 9 (dulu 25)
    for (i = c - (dir < 0 ? fw : bk); i <= c + (dir < 0 ? bk : fw); i++) {
      k = ((i % GW.n) + GW.n) % GW.n; want[k] = 1; im = imgs[k];
      if (bm[k] || !im || !im._ok) continue;
      bm[k] = 'wait';
      (function (k) { createImageBitmap(im).then(function (b) {
        if (GW.imgs !== imgs || GW.bm[k] !== 'wait') { b.close(); return; } GW.bm[k] = b;
      }, function () { if (GW.bm[k] === 'wait') delete GW.bm[k]; }); })(k);
    }
    for (k in bm) if (!want[k]) { if (bm[k] !== 'wait') bm[k].close(); delete bm[k]; }
  }
  function gwFrame(k) {
    var b = GW.bm[k]; if (b && b !== 'wait') return b;
    var im = GW.imgs[k]; if (im && im._ok) return im;
    for (var d = 1; d < 8; d++) {                                    // frame belum siap → pakai yang terdekat di belakangnya
      im = GW.imgs[(k - d + GW.n) % GW.n]; if (im && im._ok) return im;
    }
    return null;
  }
  function gwSize() {
    var dpr = Math.min(devicePixelRatio || 1, 2);
    GW.w = gwC.width = Math.round(innerWidth * dpr); GW.h = gwC.height = Math.round(innerHeight * dpr); GW.shown = -1;
    if (GW.live && window.XG3) { XG3.resize(innerWidth, innerHeight); GW.dirty = true; }
  }
  function gwCover(im, a) {
    var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, r = Math.max(GW.w / iw, GW.h / ih), w = iw * r, h = ih * r;
    gwX.globalAlpha = a; gwX.drawImage(im, (GW.w - w) / 2, (GW.h - h) / 2, w, h);
  }
  function gwRoomAt(p) { var r = 0; GW.rooms.forEach(function (x, i) { if (p >= x[0]) r = i; }); return r; }
  var gwLastRoom = -1;
  function gwDraw() {
    if (GW.live) { if (GW.dirty && XG3.frame(GW.pos)) GW.dirty = false; }
    else {
      // Satu frame utuh (terdekat), tanpa mencampur dua frame: campuran membuat gambar dobel & blur (C53).
      // Digambar ulang hanya bila frame berganti; frame pengganti dicoba lagi sampai frame aslinya siap.
      var k = ((Math.round(GW.pos) % GW.n) + GW.n) % GW.n;
      if (k !== GW.shown) {
        gwFill(k, GW.target - GW.pos); gwKeep(k, GW.target - GW.pos);
        var f = gwFrame(k);
        if (f) { gwCover(f, 1); if (f === GW.bm[k] || f === GW.imgs[k]) GW.shown = k; }
      }
    }
    var p = ((GW.pos % GW.n) + GW.n) % GW.n, r = gwRoomAt(p);
    $('#gwalkBar').style.transform = 'scaleX(' + (p / GW.n) + ')';
    if (r !== gwLastRoom) {
      gwLastRoom = r;
      $('#gwalkN').textContent = String(r + 1).padStart(2, '0') + ' / ' + String(GW.rooms.length).padStart(2, '0');
      $('#gwalkName').textContent = T(GW.rooms[r][1]);
      $$('#gwalkNav button').forEach(function (bt, i) { bt.classList.toggle('is-on', i === r); });
    }
    gsPlace();   // C107: titik produk ikut kamera
  }
  function gwTick() {
    var p0 = GW.pos;
    GW.pos += (GW.target - GW.pos) * (REDUCED ? 1 : .085);
    if (Math.abs(GW.target - GW.pos) < .001) GW.pos = GW.target;
    if (GW.pos !== p0) GW.dirty = true;                               // 3D langsung: gambar ulang hanya saat bergerak
    gwDraw();
    GW.raf = GW.on ? requestAnimationFrame(gwTick) : 0;
  }
  function gwNav() {
    $('#gwalkNav').innerHTML = GW.rooms.map(function (x, i) { return '<button type="button" data-r="' + i + '">' + esc(T(x[1])) + '</button>'; }).join('');
    gwLastRoom = -1;
  }
  gwNav();
  window.addEventListener('xi18n:change', function () { gwNav(); $('#gwalkHint').textContent = T('Gulir untuk berjalan'); $('#gwalkBtn').title = $('#gwalkBtn').ariaLabel = T('Karya terpilih'); });
  $('#gwalkNav').addEventListener('click', function (e) {
    var b = e.target.closest('[data-r]'); if (!b) return;
    var to = GW.rooms[+b.dataset.r][0] + 4, p = ((GW.target % GW.n) + GW.n) % GW.n, d = to - p;
    if (d < 0) d += GW.n;                                             // selalu maju ke ruang yang dipilih (putaran)
    GW.target += d; gwHint();
  });
  function gwHint() { gwEl.classList.add('is-moved'); }
  gwEl.addEventListener('wheel', function (e) {
    e.preventDefault();
    var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (e.deltaMode === 1) d *= 16;
    GW.target += Math.max(-60, Math.min(60, d)) * (3.2 / 60); gwHint();   // 3,2 frame per putaran roda (permintaan pemilik)
  }, { passive: false });
  var gwDrag = null;
  [gwC, $('#gwalk3')].forEach(function (cv) {
    cv.addEventListener('pointerdown', function (e) { gsClose(); gwDrag = { x: e.clientX, t: GW.target }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) { if (!gwDrag) return; GW.target = gwDrag.t - (e.clientX - gwDrag.x) * (isMobile() ? .12 : .06); gwHint(); });
    cv.addEventListener('pointerup', function () { gwDrag = null; });
    cv.addEventListener('pointercancel', function () { gwDrag = null; });
  });
  function gwList(on) {
    html.classList.toggle('gw-list', on);
    panel.classList.toggle('is-open', on); panel.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (on) $$('.pane', panel).forEach(function (p) { p.classList.toggle('is-on', p.dataset.pane === 'galeri'); });
    $('#gwalkBtn').classList.toggle('is-on', on);
    insets();
  }
  $('#gwalkBtn').addEventListener('click', function () { gwList(!html.classList.contains('gw-list')); });
  $('#galWalk').addEventListener('click', function () { gwList(false); gwEnter(); });
  addEventListener('resize', function () { if (GW.on) { gwSize(); gwDraw(); } });
  function gwEnter() {
    // C125 (pemilik: "untuk galery apabila klik, ada notif, ada download tambahan" · "sekali saja"): ukuran unduhan, sekali per perangkat
    var gs = GW.liveSet, mb = gs && !GW.live && (gwLo() ? gs.mbLo : gs.mb);
    if (mb) noticeOnce('xv5_galMb', T('Galeri mengunduh ±{mb} MB foto ruang', { mb: Math.round(mb) }), null, 5000);
    gwLoad(); gwSize(); $('#galWalk').hidden = true;
    GW.on = true; html.classList.add('gw-on'); gwEl.setAttribute('aria-hidden', 'false');
    if (XW.ok && XW.pause) XW.pause(true);                           // panggung 3D di belakang tidak terlihat → hemat GPU
    if (!GW.raf) GW.raf = requestAnimationFrame(gwTick);
  }
  function gwLeave(keepPanel) {
    gsClose(); GW.on = false; html.classList.remove('gw-on'); if (!keepPanel) html.classList.remove('gw-list');
    gwEl.setAttribute('aria-hidden', 'true'); $('#galWalk').hidden = !gwUsable();
    $('#gwalkBtn').classList.remove('is-on');
    if (GW.raf) cancelAnimationFrame(GW.raf); GW.raf = 0;
    if (XW.ok && XW.pause) XW.pause(false);
  }
  leave.galeri = function () { if (GW.on) gwLeave(); };

  /* ======================================================================
     C107 (pemilik): titik produk di Galeri v12 — setiap furnitur di ruang punya titik yang bisa diklik → kotak info
     (foto render produk, keterangan, ukuran, harga) + Tambah ke tas / Lihat detail. Titik dihitung dari jalur kamera
     yang sama dengan render (path.json) → posisi layar; v = rentang frame tampak (raycast, tidak tembus dinding),
     data: assets/galeri/<spots>/hotspots.json — kind "product" (pid = produk katalog regular yang dibuka) atau
     kind "custom" (C108: cfg = rancangan Customize yang mirip furnitur di ruang; Lihat detail membuka Customize dengan
     pilihan itu, tombol beli = Minta penawaran lewat WhatsApp karena rancangan custom tidak dibayar di situs).
     ====================================================================== */
  var GS = { id: null, items: [], path: null, cam: null, open: null, ia: 16 / 9, v3: null };
  var gsBox = $('#gwSpots'), gsCard = $('#gwCard');
  function gsUse(s) {
    var id = s && s.spots;
    if (!id) { GS.id = null; GS.items = []; gsBuild(); return; }
    if (GS.id === id) return;
    GS.id = id; GS.items = []; gsBuild();
    var base = '../assets/galeri/' + id + '/';
    Promise.all([fetch(base + 'hotspots.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }), fetch(base + 'path.json').then(function (r) { return r.json(); })]).then(function (r) {
      if (GS.id !== id) return;
      GS.path = r[1]; GS.base = base;
      GS.items = (r[0].items || []).filter(function (it) {
        if (it.kind !== 'custom') return !!byId[it.pid];
        try { it.c = XC.normalize(Object.assign(XC.defaults(it.cfg.cat, it.cfg.sub), JSON.parse(JSON.stringify(it.cfg)))); return true; } catch (e) { return false; }
      });
      gsBuild(); gsPlace(true);
    }).catch(function () {});
  }
  function gsBuild() {
    gsClose();
    gsBox.innerHTML = GS.items.map(function (it, i) { return '<button type="button" class="gws" data-gs="' + i + '" aria-label="' + esc(gsName(it) + ' — ' + T('lihat info')) + '"><i></i></button>'; }).join('');
  }
  function gsName(it) { return it.c ? czTitle(null, it.c) : byId[it.pid].name; }
  // kotak furnitur Customize: foto rancangan, ukuran & bahan, estimasi, Minta penawaran + Lihat detail (buka Customize)
  function gsOpenCustom(i, it) {
    var cc = it.c;
    gsCard.innerHTML = '<button type="button" class="gwcard__x" data-gsx aria-label="' + esc(T('Tutup')) + '"><svg><use href="#i-close"/></svg></button>' +
      '<div class="gwcard__img"><img class="is-photo" alt="' + esc(czTitle(null, cc)) + '" data-cut="' + esc(GS.base + it.img) + '"></div>' +
      '<p class="gwcard__e">' + T('Customize') + '</p><p class="gwcard__t">' + esc(czTitle(null, cc)) + '</p>' +
      '<p class="gwcard__d">' + T('Dibuat sesuai pesanan — ukuran, bahan & warna bisa Anda ubah di Customize.') + '</p>' +
      '<dl class="gwcard__kv"><dt>' + T('Ukuran') + '</dt><dd>' + esc(XC.dimsText(cc)) + '</dd>' + (czMat(null, cc) ? '<dt>' + T('Material') + '</dt><dd>' + esc(czMat(null, cc)) + '</dd>' : '') + '</dl>' +
      '<p class="gwcard__p"><b>' + rupiah(XC.estimate(cc)) + '</b><span>' + T('estimasi · harga final lewat penawaran') + '</span></p>' +
      '<div class="gwcard__a"><button type="button" class="btn btn--gold" data-gsq><svg><use href="#i-wa"/></svg><span>' + T('Penawaran') + '</span></button>' +
      '<button type="button" class="btn btn--line" data-gsgo><span>' + T('Lihat detail') + '</span><svg><use href="#i-arrow"/></svg></button></div>';
  }
  // kamera = galeri3d.js frame(): posisi & arah dari path, zoom geser [perbesaran, u, v], hfov horizontal
  function gsCamAt(pos, aspect) {
    var T3 = window.THREE; if (!T3 || !GS.path) return null;
    var c = GS.cam || (GS.cam = new T3.PerspectiveCamera(60, 16 / 9, .05, 200)), F = GS.path.frames, n = F.length, hf = GS.path.hfov || 73.7;
    var k = Math.floor(pos), t = pos - k, a = F[((k % n) + n) % n], b = F[(((k + 1) % n) + n) % n];
    var A = new T3.Vector3(a[0], a[1], a[2]), B = new T3.Vector3(b[0], b[1], b[2]);
    c.position.copy(A.distanceTo(B) > 3 ? A : A.lerp(B, t));
    var dx = a[3] + (b[3] - a[3]) * t, dz = a[4] + (b[4] - a[4]) * t, dl = Math.sqrt(dx * dx + dz * dz) || 1;
    c.lookAt(c.position.x + dx / dl, c.position.y, c.position.z + dz / dl);
    var zf = 1, cu = 0, cv = 0;
    if (a.length > 7) { var bz = b.length > 7 ? b : [0, 0, 0, 0, 0, 1, 0, 0]; zf = a[5] + (bz[5] - a[5]) * t; cu = a[6] + (bz[6] - a[6]) * t; cv = a[7] + (bz[7] - a[7]) * t; }
    var hw = zf < .9995 ? 2 * Math.atan(Math.tan(hf * Math.PI / 360) / zf) * 180 / Math.PI : hf;
    c.aspect = aspect; c.fov = 2 * Math.atan(Math.tan(hw * Math.PI / 360) / aspect) * 180 / Math.PI;
    if (zf > 1.0005) { var W = 1000, Hh = W / aspect, w = W / zf, h = Hh / zf; c.setViewOffset(W, Hh, W / 2 + cu * W / 2 - w / 2, Hh / 2 - cv * W / 2 - h / 2, w, h); } else c.clearViewOffset();
    c.updateProjectionMatrix(); c.updateMatrixWorld();
    return c;
  }
  function gsPlace(force) {
    if (!GS.items.length || !GW.on) return;
    var T3 = window.THREE; if (!T3) return;
    var vw = innerWidth, vh = innerHeight, live = GW.live;
    // render: kamera beraspek gambar (16:9) lalu gambar ditempel "cover" ke layar; 3D langsung: kamera beraspek layar
    var bm = GW.bm[GW.shown], f = !live && ((bm && bm !== 'wait' ? bm : null) || GW.imgs[GW.shown] || null); if (f && (f.naturalWidth || f.width)) GS.ia = (f.naturalWidth || f.width) / (f.naturalHeight || f.height);
    var cam = gsCamAt(GW.pos, live ? vw / vh : GS.ia); if (!cam) return;
    var sc = live ? 1 : Math.max(vw / GS.ia, vh), iw = live ? vw : GS.ia * sc, ih = live ? vh : sc, ox = (vw - iw) / 2, oy = (vh - ih) / 2;
    var k = ((Math.round(GW.pos) % GW.n) + GW.n) % GW.n, v = GS.v3 || (GS.v3 = new T3.Vector3());
    $$('.gws', gsBox).forEach(function (el, i) {
      var it = GS.items[i], seen = (it.v || []).some(function (r) { return k >= r[0] && k <= r[1]; }), x = 0, y = 0;
      if (seen) {   // titik tengah dulu; furnitur panjang punya titik cadangan (q) bila tengahnya di luar layar (ponsel)
        var pts = [it.p].concat(it.q || []), ok = false;
        for (var j = 0; j < pts.length && !ok; j++) {
          v.set(pts[j][0], pts[j][1], pts[j][2]).project(cam);
          x = ox + (v.x + 1) / 2 * iw; y = oy + (1 - v.y) / 2 * ih;
          ok = v.z < 1 && x > 24 && x < vw - 24 && y > 96 && y < vh - 90;
        }
        seen = ok;
      }
      if (seen) el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      if (el.classList.contains('is-on') !== seen) el.classList.toggle('is-on', seen);
      if (GS.open === i) { if (!seen) gsClose(); else gsPos(x, y); }
    });
  }
  function gsClose() { if (GS.open == null) return; GS.open = null; html.classList.remove('gs-open'); gsCard.classList.remove('is-on'); gsCard.setAttribute('aria-hidden', 'true'); $$('.gws.is-sel', gsBox).forEach(function (b) { b.classList.remove('is-sel'); }); }
  // kotak di samping titik (desktop) · lembar bawah (ponsel)
  function gsPos(x, y) {
    if (isMobile()) { gsCard.style.left = gsCard.style.top = ''; return; }
    var w = gsCard.offsetWidth || 320, h = gsCard.offsetHeight || 420, gap = 22, l3 = html.classList.contains('lay3'), x0 = l3 ? 24 : 100, x1 = innerWidth - (l3 ? 100 : 24);   // rail tidak tertimpa
    var lx = x + gap + w < x1 ? x + gap : x - gap - w, ly = Math.max(84, Math.min(innerHeight - h - 70, y - h / 2));
    gsCard.style.left = Math.max(x0, Math.min(x1 - w, lx)).toFixed(0) + 'px'; gsCard.style.top = ly.toFixed(0) + 'px';
  }
  function gsOpen(i) {
    var it = GS.items[i], p = it && !it.c && byId[it.pid]; if (!it || (!p && !it.c)) return;
    GS.open = i; $$('.gws', gsBox).forEach(function (b, j) { b.classList.toggle('is-sel', j === i); });
    if (it.c) {
      gsOpenCustom(i, it);
      $$('img[data-cut]', gsCard).forEach(function (im) { im.onload = function () { im.classList.add('is-ready'); }; im.src = im.dataset.cut; });
      gsCard.classList.add('is-on'); gsCard.setAttribute('aria-hidden', 'false'); html.classList.add('gs-open');
      gsPlace(true); return;
    }
    var c = cur(p), sp = SPECS && SPECS[p.id], r0 = sp && sp.rows && sp.rows.filter(function (r) { return r.w; })[0];
    var dims = r0 ? (Math.round(r0.w) + ' × ' + Math.round(r0.d) + ' × ' + Math.round(r0.h) + ' cm') : '';
    var mat = r0 ? [r0.frame, r0.uph, r0.finish].filter(Boolean).slice(0, 2).join(' · ') : '';
    var ov = String((sp && sp.overview) || p.desc || '').replace(/\s+/g, ' ').trim(), desc = ov.length > 150 ? ov.slice(0, 150).replace(/\s+\S*$/, '') + '…' : ov;
    var buy = !!c.price;
    gsCard.innerHTML = '<button type="button" class="gwcard__x" data-gsx aria-label="' + esc(T('Tutup')) + '"><svg><use href="#i-close"/></svg></button>' +
      '<div class="gwcard__img">' + thumbImg(p, src(c.img || p.img, 768)) + '</div>' +
      '<p class="gwcard__e">' + esc(T(p.type || '')) + '</p><p class="gwcard__t">' + esc(p.name) + '</p>' +
      (desc ? '<p class="gwcard__d">' + esc(desc) + '</p>' : '') +
      '<dl class="gwcard__kv">' + (dims ? '<dt>' + T('Ukuran') + '</dt><dd>' + esc(dims) + '</dd>' : '') + (mat ? '<dt>' + T('Material') + '</dt><dd>' + esc(mat) + '</dd>' : '') + '</dl>' +
      '<p class="gwcard__p"><b>' + esc(priceText(p, c)) + '</b>' + (c.was ? '<s>' + rupiah(c.was) + '</s>' : '') + '</p>' +
      '<div class="gwcard__a">' + (buy ? '<button type="button" class="btn btn--gold" data-gsbag><svg><use href="#i-bag"/></svg><span>' + T('Tambah ke tas') + '</span></button>' : '') +
      '<button type="button" class="btn btn--line" data-gsgo><span>' + T('Lihat detail') + '</span><svg><use href="#i-arrow"/></svg></button></div>';
    $$('img[data-cut]', gsCard).forEach(function (im) { im.onload = function () { im.classList.add('is-ready'); }; im.src = im.dataset.cut; });   // foto produk versi potong (sama dengan halaman produk), langsung dimuat
    gsCard.classList.add('is-on'); gsCard.setAttribute('aria-hidden', 'false'); html.classList.add('gs-open');
    if (!SPECS) loadSpecs().then(function () { if (GS.open === i) gsOpen(i); });
    gsPlace(true);
  }
  gsBox.addEventListener('click', function (e) { var b = e.target.closest('[data-gs]'); if (!b) return; var i = +b.dataset.gs; if (GS.open === i) gsClose(); else gsOpen(i); });
  gsCard.addEventListener('click', function (e) {
    var it = GS.open != null && GS.items[GS.open], p = it && !it.c && byId[it.pid];
    if (e.target.closest('[data-gsx]')) { gsClose(); return; }
    if (it && it.c) {   // C108: furnitur Customize
      if (e.target.closest('[data-gsq]')) { czQuote(it.c, null); return; }
      if (e.target.closest('[data-gsgo]')) { var cfg = it.c; gsClose(); gwLeave(); czOpen(cfg); }
      return;
    }
    if (!p) return;
    if (e.target.closest('[data-gsbag]')) { addToBag(p, 1); return; }
    if (e.target.closest('[data-gsgo]')) { gsClose(); gwLeave(); openProduct(p); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && GS.open != null) gsClose(); });
  gwEl.addEventListener('wheel', function () { if (GS.open != null) gsClose(); }, { passive: true });   // berjalan = kotak ditutup

  /* ======================================================================
     Bahasa berganti → semua teks yang dibuat skrip ditulis ulang
     ====================================================================== */
  window.addEventListener('xi18n:change', function () {
    buildSections(); setWaLinks();
    descKey = null; setDesc(current);
    document.title = titleOf(current);
    indexProducts(); renderCats();
    if (kReady) renderGrid();
    if (pd.classList.contains('is-on') && kList[kI]) fillPd(kList[kI], false);
    renderBag(); if (current === 'bayar' && $('#coOv').classList.contains('is-on')) renderCo(true);   // dulu renderPay() (tidak ada) → ganti bahasa di checkout melempar galat
    if (current === 'customize') czRender(true);
    renderSettings(); renderProfile(); renderStages(); renderServices(); renderGallery();
    if (stageSel >= 0) setStage(stageSel);
    refreshDetail();
  });

  /* ======================================================================
     Database (Developer Settings) → situs ikut berubah tanpa memuat ulang
     ====================================================================== */
  window.addEventListener('xvdb:change', function (e) {
    if (!e.detail || e.detail.what !== 'products' || !window.XVDB) return;
    XV.PRODUCTS = mirrorsLast(normCatalog(XVDB.activeProducts()));
    byId = {}; XV.PRODUCTS.forEach(function (p) { byId[p.id] = p; });
    indexProducts(); buildSections();
    if (descKey === current) { descKey = null; setDesc(current); }
    cleanBag(); renderBag();
    if (kReady) renderGrid();
    if (furniture.kind === 'product') {
      var np = byId[furniture.p.id];
      if (np) { furniture.p = np; if (stageKind === 'product') productDetail(np); if (pd.classList.contains('is-on')) { kI = kList.indexOf(np); fillPd(np, false); } }
      else { closePd(); if (stageKind === 'product') { if (byId[HOME_ID]) showProduct(byId[HOME_ID]); else showCubix(); } }
    }
  });

  /* ======================================================================
     Keyboard
     ====================================================================== */
  window.addEventListener('keydown', function (e) {
    if (!booted) return;
    var typing = /^(input|textarea|select)$/i.test(e.target.tagName || '');
    if (e.key === 'Escape') {
      if (typing) { e.target.blur(); return; }
      if ($('#modal').classList.contains('is-on')) { $('#modal').classList.remove('is-on'); return; }
      if (current === 'bayar') { coBack(); return; }   // checkout overlay: kembali ke asal
      if ($('#czPicker').classList.contains('is-on')) { $('#czPicker [data-pick-close]').click(); return; }
      if (raBox && raBox.classList.contains('is-on')) { raOpen(false); return; }
      if (pd.classList.contains('is-on') && current === 'koleksi') { closePdUi(); return; }
      if (current !== 'home') go('home');
      return;
    }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (current === 'koleksi' && pd.classList.contains('is-on')) {
      if (e.key === 'ArrowRight') { pickStep(1, $('#pdNext')); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { pickStep(-1, $('#pdPrev')); e.preventDefault(); }
    }
    if (current === 'galeri' && GW.on && !html.classList.contains('gw-list')) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { GW.target += 4; gwHint(); e.preventDefault(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { GW.target -= 4; gwHint(); e.preventDefault(); }
      if (e.key === 'g' || e.key === 'G') { gwSwitch(); e.preventDefault(); }
    } else if (current === 'galeri') {
      if (e.key === 'ArrowRight') { showArt((galSel + 1) % XV.MUSE.length); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { showArt((galSel - 1 + XV.MUSE.length) % XV.MUSE.length); e.preventDefault(); }
    }
    if (e.key === '0' && XW.recenter) XW.recenter();
  });

  /* ======================================================================
     Pembuka
     ====================================================================== */
  var gl = false;
  try { gl = XW.init ? XW.init($('#world'), Object.assign({ mobile: isMobile() || !FINE, reduced: REDUCED, startEmpty: !!byId[HOME_ID], refl: reflNow() }, gfxOpts(gfxNow()))) : false; } catch (err) { gl = false; }   // 18 Nov: panggung kosong sampai GUISE naik (bukan CUBIX dulu) · C125 refl: Ringan → Reflector tidak dibuat
  if (!gl || !XW.ok) html.classList.add('no-webgl');
  XW.onLost = function () { html.classList.add('no-webgl'); };
  if (XW.ok) { applyLighting(); if (themeNow() === 'light') XW.setTheme('light', 0); applyBg(); applyLook(); applyFree(); applyPlinth(); }
  // kayu koleksi global (Developer Settings › Kayu koleksi) — semua komponen berlabel gelap / terang / natural
  if (XW.ok && XW.setWood) fetch('../data/wood.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.classes) XW.setWood(j.classes); }).catch(function () {});
  (function () {   // C109/C110: panggung dibuka dengan GUISE 3 seater · Black faux leather
    var hp = byId[HOME_ID]; if (!hp) { cubixDetail(); return; }
    var hv = (hp.variants || []).map(function (v) { return v.key; }).indexOf(HOME_V);
    if (hv >= 0 && !vsel[hp.id]) vsel[hp.id] = { v: hv, s: subDef(hp.variants[hv]), touched: true };
    showProduct(hp);
  })();
  function warm() {
    // siapkan potongan foto beberapa karya populer agar pergantian di panggung instan
    XV.PRODUCTS.slice(0, 6).concat(XV.MUSE).forEach(function (m) { var im = new Image(); im.src = src(m.img, 768); });
  }
  function start() {
    booted = true;
    // (Q3) pembuat model Customize diunduh di belakang layar setelah halaman siap
    setTimeout(function () { (window.requestIdleCallback || setTimeout)(function () { if (window.XNeedMaker) window.XNeedMaker(); }); }, SAVE_DATA ? 15000 : 5000);
    open(parseHash());
    setTimeout(warm, 1800);
    setTimeout(gfxHello, 2500);   // C125: tanpa GPU → "Mode ringan aktif" (noticeOnce menunggu tirai pembuka terbuka)
  }
  (function veil() {
    // pembuka "Sekejap": logo muncul sebentar lalu larut ke panggung (±1,2 dtk).
    // Tidak menunggu unduhan — panggung & foto dimuat di belakang (warm).
    if (!ANIM) { html.classList.add('is-ready'); start(); return; }
    // logo sudah masuk lewat CSS (veilIn .55s sejak paint pertama) — tahan sampai ±.65s setelah navigasi
    var logo = $('.veil__logo'), hold = Math.max(0, .65 - (performance.now() / 1000));
    G.timeline({ delay: hold, onComplete: function () { html.classList.add('is-ready'); } })
      .add(start)
      .to(logo, { opacity: 0, scale: 1.03, transformOrigin: '50% 50%', duration: .6, ease: 'power2.inOut' }, .1)
      .to('#veil', { opacity: 0, duration: .7, ease: 'power2.inOut' }, '-=.5')
      .from(['.detail', '.rail', '.desc', '.top'], { opacity: 0, duration: 1, ease: 'power2.out', stagger: .06, clearProps: 'opacity' }, '-=.55');   // C105: bawah → atas
  })();
});
