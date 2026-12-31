/* ==========================================================================
   Maison XIONCO v10 — perilaku di atas app.js v5 (19 Des 2026, revisi pemilik)
   Pemilik: "buat v10. di mana di sana adalah v5, yang memiliki tabel box sebelah kanan seperti v9 … dari produk juga
   customize. navbar pindah ke bawah layar menjadi horizontal beserta dengan tombol2 fungsi zoom reset front rotate,
   size scale (scale cukup man saja), display animate. seperti v9. buy selalu ada di kanan. pada detail bawah
   (nama-variant, fulfilment day, price) di v5, di pindah ke box kanan di v10."
   Revisi: "seharusnya ada dua box, kanan dan kiri. kanan hanya menjadi extension kiri. utama tetap kiri, sama seperti
   versi2 sebelumnya." · "nav bar dan setting itu pisah" · "bagian kanan yang ada detail, review dan related, bagian kiri
   yang variant."
   Revisi 5: "3d dan photo button tidak ada. seharusnya foto ditampilkan di bawah collection. foto ada beberapa bisa
   kekanan ke kiri." · "navbar ganti dengan text dan taro di paling atas. tombol2 yang di atas navbar sekaran, baerada di
   navbar sekarang (posisi)" · "buy pada overview seharusnya memiliki kotak terpisah daripada overview, dan di kanan
   bawah." · "advance tetap membuka box baru seperti sebelumnya di kanan dari box kiri. bukan buka turun kebawah."
   1. Halaman produk ≥ 1200 px: panel kiri = Collection, foto produk (geser kiri-kanan), kepala seperti v9, varian + Advance;
      kotak kanan atas = tab Overview · Reviews · Related; kotak kanan bawah (terpisah) = rincian bawah v5 + Beli.
      Advance membuka kotak sendiri di kanan panel kiri (posisi v5). Customize: kotak kanan bawah = rincian + Penawaran
   2. Di bawah 1200 px: rincian di dasar panel kiri (produk, Customize) atau kotak deskripsi (beranda)
   3. Alat panggung: perbesar/perkecil, atur ulang, depan, putar, ukuran, skala pria, tampilan, animasi — di dasar layar
   4. Navigasi: teks di bar atas (logo · navigasi · Konsultasi, profil, tas)
   ========================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var html = document.documentElement;
  var T = function (s, v) { return window.XI18N ? XI18N.T(s, v) : s; };
  var X = function () { return window.X10 || {}; };   // app.js mengisi X10 setelah data siap
  var XW = window.XW || {};
  // GPT 20 Des (C.9): satu susunan tiga kolom untuk semua lebar ≥ 761 px; di bawah 1100 px kotak kanan dilipat
  var mqPhone = window.matchMedia('(max-width: 760px)'), mqX3 = window.matchMedia('(min-width: 761px)'), mqOpen = window.matchMedia('(min-width: 1100px)'), mqRed = window.matchMedia('(prefers-reduced-motion: reduce)');
  var click = function (el) { if (el) el.click(); };
  var raf = function (f) { requestAnimationFrame(f); };
  var edge = function () { return parseFloat(getComputedStyle(html).getPropertyValue('--edge')) || 28; };

  var pd = $('#pd'), detail = $('#detail'), desc = $('#desc'), foot = $('#pdFoot'), buy = $('#pdBuy');
  var czS = $('#czScroll'), czF = $('#czFoot');
  var xr = $('#xRight'), xrD = $('#xRD'), xrF = $('#xRF');
  var bar = $('#xbar'), tools = $('#tools'), look = $('#xLook');
  if (!pd || !bar || !xr) return;

  /* ====================================================================== 1–2. rincian, tombol beli, tab produk */
  var x3 = function () { return mqX3.matches && !mqPhone.matches; };
  var xcol = function () { return x3() && !mqOpen.matches; };
  var advBox = $('#pdAdvBox'), lastPane = html.dataset.pane || 'home';
  // Pemilik (revisi 4): "bagian kanan yang ada detail, review dan related, bagian kiri yang variant."
  // Revisi 5: "buy pada overview seharusnya memiliki kotak terpisah daripada overview, dan di kanan bawah."
  // ≥ 1200 px: panel kiri (utama) = Collection + foto + kepala + Selection v5 (varian, bahan, Advance);
  // kotak kanan atas = tab Overview · Reviews · Related; kotak kanan bawah (#xRight) = rincian bawah v5 + Beli.
  var sel = $('#pdPSel'), ov = $('#pdPOv'), rPanes = [ov, $('#pdPRv'), $('#pdPRl')], tabsEl = $('#pdTabs');
  var photo = $('#pdPhoto'), selTab = $('#pdTabs [data-pt="sel"]'), pdBar = $('.pd__bar', pd);
  var xrt = document.createElement('aside');
  xrt.className = 'box xrt'; xrt.id = 'xRT'; xrt.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(xrt, xr);
  // 761–1099 px (GPT C.10): rel kanan 48 px dengan tombol Info; kotak tab (#xRT) terbuka sebagai laci di kiri rel
  var xRail = document.createElement('aside');
  xRail.className = 'box xrail'; xRail.id = 'xRail'; xRail.setAttribute('aria-label', T('Informasi produk'));
  xRail.innerHTML = '<button type="button" class="xrail__b" id="xInfo" aria-expanded="false" aria-controls="xRT"><svg><use href="#i-info"/></svg><span>' + T('Info') + '</span></button>';
  document.body.insertBefore(xRail, xr);
  var infoB = $('#xInfo', xRail);
  function infoSet(on) {
    on = !!on && xcol() && html.classList.contains('x-pdr');
    if (html.classList.contains('x-info') !== on) html.classList.toggle('x-info', on);
    infoB.setAttribute('aria-expanded', on ? 'true' : 'false');
    xrt.setAttribute('aria-hidden', xrt.classList.contains('is-on') && !xrt.classList.contains('is-out') && (on || !xcol()) ? 'false' : 'true');
  }
  infoB.addEventListener('click', function () {
    var on = !html.classList.contains('x-info'); infoSet(on);
    if (on) { var t = $('[role="tab"][aria-selected="true"]', xrt) || $('[role="tab"]', xrt); if (t) t.focus({ preventScroll: true }); }
  });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && html.classList.contains('x-info')) { e.stopImmediatePropagation(); infoSet(false); infoB.focus(); } }, true);
  document.addEventListener('pointerdown', function (e) { if (html.classList.contains('x-info') && !xrt.contains(e.target) && !xRail.contains(e.target)) infoSet(false); }, true);
  function selPlace(on) {
    if (!sel || !ov || !selTab || !tabsEl) return;
    if (!mqPhone.matches) pdScOut();   // kotak gulir ponsel (no. 200) dilepas sebelum susunan laptop
    var inR = tabsEl.parentNode === xrt;
    if (html.classList.contains('x-pd3') !== !!on) html.classList.toggle('x-pd3', !!on);
    if (on) {
      if (!inR || xrt.firstElementChild !== tabsEl) xrt.insertBefore(tabsEl, xrt.firstChild);
      rPanes.forEach(function (el, i) { var after = i ? rPanes[i - 1] : tabsEl; if (el && el.previousElementSibling !== after) xrt.insertBefore(el, after.nextSibling); });
      // "seharusnya foto ditampilkan di bawah collection": galeri foto v5 tepat di bawah bar Collection
      if (photo && pdBar && photo.previousElementSibling !== pdBar) pd.insertBefore(photo, pdBar.nextSibling);
      sel.hidden = false;
      if (!selTab.hidden) selTab.hidden = true;
      if (X().pdTab && (X().pdTab() === 'sel' || !inR)) X().setPdTab(X().pdTab() === 'sel' ? 'ov' : X().pdTab());   // garis tab ikut
      raf(paneMore); headPaint();
    } else if (inR || (photo && photo.parentNode !== (mqPhone.matches && pvW ? pvW : sel))) {
      // ponsel (GPT B.5): foto di jendela pratinjau (mode Foto); laptop sempit lama: susunan v5, foto di atas Selection
      if (photo && mqPhone.matches && pvW) { if (photo.parentNode !== pvW) pvW.appendChild(photo); }
      else if (photo && photo.parentNode !== sel) sel.insertBefore(photo, sel.firstChild);
      if (inR) {   // susunan v5: tab di atas kepala, isi tab sesudah Selection
        pd.insertBefore(tabsEl, head);
        rPanes.forEach(function (el) { pd.insertBefore(el, foot.parentNode === pd ? foot : null); });
        if (mqPhone.matches) raf(phoneSync);   // laptop lebar → ponsel: kotak gulir dipasang sesudah tab kembali
      }
      selTab.hidden = false;
      if (X().setPdTab) X().setPdTab(X().pdTab() === 'ov' ? 'sel' : X().pdTab());   // di layar sempit tab awal v5 = Selection
    }
  }

  /* ---------------------------------------------------------------------- 1b. panel kiri seperti panel produk v9 (≥ 1200 px) */
  // Kepala (v9): nama + terjual dan jenis tetap urutan v5 (C133.11), lalu stok, deskripsi singkat, ukuran.
  // Huruf memakai token dan gaya v5 yang sudah ada (label = label rincian v5, angka = isi rincian v5); tidak ada ukuran huruf baru.
  var head = $('.pd__head', pd), spec = $('#pdSpec'), spSec = $('#pdSp');
  var hx = document.createElement('div');
  hx.className = 'xh'; hx.id = 'xHead';
  hx.innerHTML = '<p class="xh__stk" id="xStock"></p><p class="txt xh__d" id="xDesc"></p><dl class="xh__dim" id="xDims"></dl>';
  if (head) head.appendChild(hx);
  var hStock = $('#xStock', hx), hDesc = $('#xDesc', hx), hDims = $('#xDims', hx), headKey = '';
  function headPaint() {
    var p = X().product ? X().product() : null; if (!p || !head) return;
    // ukuran dari baris Dimensi di Overview (ikut varian terpilih); tinggi dudukan dari Measurements (data/specs.json)
    var dimDt = null;
    $$('dt', spec).forEach(function (dt) { dt.classList.remove('x-dup'); if (dt.nextElementSibling) dt.nextElementSibling.classList.remove('x-dup'); if (!dimDt && dt.textContent.trim() === T('Dimensi')) dimDt = dt; });
    var nums = dimDt && dimDt.nextElementSibling ? dimDt.nextElementSibling.textContent.match(/\d+(?:[.,]\d+)?/g) || [] : [];
    var cells = nums.length === 3 ? [['Lebar', nums[0]], ['Dalam', nums[1]], ['Tinggi', nums[2]]] : [], seat = '';
    $$('li', spSec).forEach(function (li) { var m = !seat && /Ketinggian Dudukan:\s*([\d.,]+)\s*cm/i.exec(li.textContent); if (m) seat = m[1].replace('.', ','); });
    if (cells.length && seat) cells.push(['Dudukan', seat]);
    if (cells.length) { dimDt.classList.add('x-dup'); dimDt.nextElementSibling.classList.add('x-dup'); }   // baris yang sama di Overview tidak diulang (v9)
    var key = p.id + '|' + (p.stock || '') + '|' + cells.join(';') + '|' + html.lang;
    if (key === headKey) return;
    headKey = key;
    hStock.textContent = p.stock ? T('Stok') + ': ' + T(p.stock) : '';
    hDesc.textContent = p.desc || '';
    hDims.style.setProperty('--n', cells.length || 1);
    hDims.innerHTML = cells.map(function (c) { return '<div><dt>' + T(c[0]) + '</dt><dd>' + c[1] + '<small> cm</small></dd></div>'; }).join('');
  }
  [spec, spSec].forEach(function (n) { if (n) new MutationObserver(headPaint).observe(n, { childList: true, subtree: true, characterData: true }); });
  window.addEventListener('xi18n:change', function () { headKey = ''; headPaint(); });

  // bagian atas panel kiri dan tab kanan diam, hanya isinya yang bergulir (v9); isi yang terpotong di bawah memudar
  var panes = $$('#pd > .pdp');   // Selection, Overview, Reviews, Related
  function paneMore() { panes.forEach(function (el) { el.classList.toggle('is-more', html.classList.contains('x-pd3') && !el.hidden && el.scrollHeight - el.scrollTop - el.clientHeight > 2); }); }
  panes.forEach(function (el) { el.addEventListener('scroll', paneMore, { passive: true }); });
  if (window.ResizeObserver) { var paneRO = new ResizeObserver(function () { raf(paneMore); }); panes.forEach(function (el) { paneRO.observe(el); if (el.firstElementChild) $$(':scope > *', el).forEach(function (c) { paneRO.observe(c); }); }); }
  // tab kanan berganti: isi tab baru mulai dari atas; daftar varian di kiri tidak ikut bergeser
  if (tabsEl) new MutationObserver(function () { panes.forEach(function (el) { if (!el.hidden && el !== sel) el.scrollTop = 0; }); raf(paneMore); }).observe(tabsEl, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  if (advBox) new MutationObserver(function () { raf(paneMore); }).observe(advBox, { attributes: true, attributeFilter: ['class'] });

  // Foto produk: "foto ada beberapa bisa kekanan ke kiri". Galeri v5 digeser jari / trackpad (scroll-snap); di v10 juga bisa
  // diseret dengan mouse dan digeser dengan tombol panah saat galeri difokus. Tanpa tombol ← → (pemilik: "ya buang aja").
  function galS() { return photo && photo.firstElementChild && photo.firstElementChild.classList.contains('gal__s') ? photo.firstElementChild : null; }
  function galGo(s, k) { var n = s.children.length; k = Math.max(0, Math.min(n - 1, k)); s.scrollTo({ left: k * s.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  if (photo) {
    var drag = null;
    photo.addEventListener('pointerdown', function (e) {
      var s = galS(); if (!s || e.pointerType !== 'mouse' || e.button !== 0 || s.children.length < 2) return;
      drag = { s: s, x: e.clientX, l: s.scrollLeft, k: Math.round(s.scrollLeft / Math.max(1, s.clientWidth)) };
      s.classList.add('is-drag'); e.preventDefault();
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.s.scrollLeft = drag.l - (e.clientX - drag.x);
    });
    var dragEnd = function (e) {
      if (!drag) return;
      var d = drag, dx = (e && e.clientX != null ? e.clientX : d.x) - d.x; drag = null;
      galGo(d.s, Math.abs(dx) > d.s.clientWidth * .12 ? d.k + (dx < 0 ? 1 : -1) : d.k);   // seret sedikit saja sudah pindah satu foto
      setTimeout(function () { if (!drag) d.s.classList.remove('is-drag'); }, 480);   // snap dinyalakan lagi sesudah tiba di foto tujuan
    };
    window.addEventListener('pointerup', dragEnd); window.addEventListener('pointercancel', dragEnd);
    photo.addEventListener('keydown', function (e) {
      var s = galS(); if (!s || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault(); e.stopPropagation();
      galGo(s, Math.round(s.scrollLeft / Math.max(1, s.clientWidth)) + (e.key === 'ArrowRight' ? 1 : -1));
    });
    // galeri baru (produk lain): bisa difokus papan ketik, dengan nama yang terbaca
    new MutationObserver(function () { var s = galS(); if (s && !s.hasAttribute('tabindex')) { s.tabIndex = 0; s.setAttribute('role', 'group'); s.setAttribute('aria-label', T('Foto produk') + ' · ' + T('geser kiri atau kanan')); } }).observe(photo, { childList: true });
  }
  // produk lain: kepala dan isi tab mulai dari atas (v9)
  new MutationObserver(function () { headKey = ''; headPaint(); panes.forEach(function (el) { el.scrollTop = 0; }); raf(paneMore); }).observe(pd, { attributes: true, attributeFilter: ['data-pid'] });

  function place() {
    var pane = html.dataset.pane || 'home', panelOn = html.classList.contains('is-panel');
    // kotak Advance milik halaman produk: ditutup saat pindah halaman (di v5 tetap terbuka di atas halaman lain)
    if (pane !== lastPane) { lastPane = pane; if (pane !== 'koleksi' && advBox && advBox.classList.contains('is-on') && X().advOpen) X().advOpen(false); }
    // checkout melapisi halaman asalnya (panel tetap menampilkan produk / Customize): susunan di bawahnya tidak berubah
    var onP = pane === 'bayar' && $('#panel .pane.is-on'), view = onP ? onP.dataset.pane : pane;
    var prodOpen = view === 'koleksi' && pd.classList.contains('is-on'), czOpen = view === 'customize' && panelOn, home = !panelOn;
    selPlace(x3() && prodOpen);
    var dTo, fNode = null;
    if (x3()) { dTo = xrD; fNode = prodOpen ? foot : czOpen ? czF : null; }
    else if (!mqPhone.matches) dTo = prodOpen ? foot : czOpen ? czS : home ? desc : document.body;
    else dTo = prodOpen ? foot : document.body;
    // tombol beli / penawaran: di kotak kanan bawah, atau kembali ke dasar panel kiri seperti v5
    if (foot !== fNode && foot.parentNode !== pd) pd.appendChild(foot);
    if (czF && czF !== fNode && czF.parentNode !== czS) czS.appendChild(czF);
    if (fNode && fNode.parentNode !== xrF) xrF.appendChild(fNode);
    var dFrom = detail.parentNode;
    if (dTo === foot) { if (detail.parentNode !== foot || detail.nextElementSibling !== buy) foot.insertBefore(detail, buy); }
    else if (dTo === czS) { if (detail.parentNode !== czS || detail.nextElementSibling !== czF) czS.insertBefore(detail, czF); }
    else if (detail.parentNode !== dTo) dTo.appendChild(detail);
    if (mqPhone.matches && detail.parentNode !== dFrom) raf(function () { if (X().insets) X().insets(); });   // ponsel: kartu harga pindah (lembar produk ⇄ beranda) → bingkai panggung dihitung ulang
    // di luar kotak (dua kolom: daftar koleksi & halaman lain) rincian bawah v5 tidak tampil
    var nodet = dTo === document.body && !(home && mqPhone.matches);
    if (html.classList.contains('x-nodet') !== nodet) {
      html.classList.toggle('x-nodet', nodet);
      if (mqPhone.matches) raf(function () { if (X().insets) X().insets(); });   // ponsel: baris alat naik/turun, bingkai panggung ikut
    }
    xrPaint();
    navMore();   // navFold() tidak dipanggil di sini: ia mengubah kelas <html> yang diamati place() (putaran tanpa akhir)
    if (X().fitDetail) X().fitDetail();
  }
  function xrPaint() {
    var dVis = detail.parentNode === xrD && !html.classList.contains('no-detail') && !html.classList.contains('gw-on');
    var f = xrF.firstElementChild, fVis = !!f && f.style.display !== 'none' && !html.classList.contains('gw-on');
    xr.classList.toggle('has-f', fVis); xr.classList.toggle('no-f', !fVis);
    xr.classList.toggle('no-d', !dVis);
    xr.classList.toggle('is-cz', f === czF);
    var pdr = dVis && tabsEl && tabsEl.parentNode === xrt;   // halaman produk: kotak tab di kanan atas, kotak Beli di kanan bawah
    if (!pdr && html.classList.contains('x-pdr') && xcol() && !html.classList.contains('x-swap')) ghostOut(xRail);   // no. 212: rel Info keluar ke kanan
    xr.classList.toggle('is-pd', !!pdr); html.classList.toggle('x-pdr', !!pdr);
    xrtSet(!!pdr);
    xRail.setAttribute('aria-hidden', pdr && xcol() ? 'false' : 'true');
    infoSet(pdr && html.classList.contains('x-info'));   // laci tertutup saat halaman produk ditinggalkan / layar dilebarkan
    var pn = $('#panel'); if (pn) html.style.setProperty('--xr-t', (parseFloat(getComputedStyle(pn).top) || 84) + 'px');
    xr.classList.toggle('is-empty', !dVis && !fVis);
    xr.setAttribute('aria-hidden', !dVis && !fVis ? 'true' : 'false');
    xrSize();
  }
  // no. 212 (pemilik 22 Des): "semua box keluar masuk harus secara visual dilihat natural." Kotak tab kanan atas (≥ 1100 px) masuk dari
  // kanan lewat keyframe CSS (x10.css bagian 12) dan, saat halaman produk ditinggalkan, keluar ke kanan dulu sebelum disembunyikan.
  var xrtT = 0;
  // salinan sementara sebuah kotak yang langsung disembunyikan (rel Info): salinan itu yang keluar ke kanan, lalu dibuang
  function ghostOut(el) {
    if (mqRed.matches || !el.offsetWidth || !el.animate) return;
    var r = el.getBoundingClientRect(), g = el.cloneNode(true);
    g.removeAttribute('id'); $$('[id]', g).forEach(function (n) { n.removeAttribute('id'); });
    g.setAttribute('aria-hidden', 'true'); g.inert = true;
    g.style.cssText = 'position:fixed;margin:0;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;right:auto;bottom:auto;display:flex;pointer-events:none;z-index:35';
    document.body.appendChild(g);
    var a = g.animate([{ transform: 'none' }, { transform: 'translateX(' + Math.round(innerWidth - r.left + 20) + 'px)' }], { duration: 450, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'forwards' });
    a.onfinish = a.oncancel = function () { g.remove(); };
    setTimeout(function () { g.remove(); }, 600);   // cadangan bila tab di latar belakang
  }
  function xrtSet(on) {
    var has = xrt.classList.contains('is-on'), out = xrt.classList.contains('is-out');
    if (on) { clearTimeout(xrtT); if (out) xrt.classList.remove('is-out'); if (!has) xrt.classList.add('is-on'); return; }
    if (!has || out) return;
    if (!mqOpen.matches || mqPhone.matches || mqRed.matches || html.classList.contains('x-swap') || html.classList.contains('gw-on')) { xrt.classList.remove('is-on'); return; }
    xrt.classList.add('is-out'); xrt.setAttribute('aria-hidden', 'true');
    xrtT = setTimeout(function () { if (xrt.classList.contains('is-out')) xrt.classList.remove('is-on', 'is-out'); }, 470);
  }
  // kotak kanan bawah: tingginya dibagikan lewat --xr-h (kotak tab di atasnya dan kotak samping v5 berhenti tepat di atasnya)
  function xrSize() {
    var h = x3() && !xr.classList.contains('is-empty') ? xr.offsetHeight : 0;
    html.style.setProperty('--xr-h', h + 'px');
    // 761–1099 px: bar alat duduk di atas dok Beli; di beranda di atas kartu Maison XIONCO dan kotak Beli (yang lebih tinggi)
    var ds = document.getElementById('desc'), dh = ds && !html.classList.contains('is-panel') && getComputedStyle(ds).display !== 'none' ? ds.offsetHeight : 0;
    var dk = xcol() && (h || dh) ? Math.max(h, dh ? dh + (parseFloat(html.style.getPropertyValue('--desc-dev')) || 0) : 0) + 12 : 0;
    if (html.style.getPropertyValue('--xr-dock') !== dk + 'px') { html.style.setProperty('--xr-dock', dk + 'px'); raf(function () { fitBar(); if (X().insets) X().insets(); }); }
  }
  if (window.ResizeObserver) new ResizeObserver(xrSize).observe(xr, { box: 'border-box' });   // border-box: padding bawah (tombol Developer) juga mengubah tinggi kotak
  new MutationObserver(place).observe(pd, { attributes: true, attributeFilter: ['class', 'data-pid'] });
  new MutationObserver(xrPaint).observe(foot, { attributes: true, attributeFilter: ['style'] });
  new MutationObserver(function () { place(); raf(fitBar); }).observe(html, { attributes: true, attributeFilter: ['data-pane', 'class'] });
  [mqPhone, mqX3, mqOpen].forEach(function (m) { if (m.addEventListener) m.addEventListener('change', function () { place(); fitBar(); if (X().insets) X().insets(); }); });

  /* ====================================================================== 4. navigasi teks di bar atas */
  // "navbar ganti dengan text dan taro di paling atas": rel v5 yang sama (tautan, More, garis emas halaman aktif) pindah
  // ke bar atas di antara logo dan Konsultasi; ikon disembunyikan, nama menu (huruf label rel v5) selalu tampil.
  // Bila tidak muat satu baris (laptop sempit, tablet), Manufaktur dan Bisnis masuk ke More seperti di ponsel v5.
  var rail = $('#rail'), topBar = $('.top'), topAct = topBar && $('.top__actions', topBar), topLogo = topBar && $('.top__logo', topBar);
  if (rail && topBar && topAct) topBar.insertBefore(rail, topAct);
  function navFold() {
    html.classList.remove('x-navfold', 'x-navtight', 'x-navrow');
    if (rail && topBar && topAct && topLogo && !mqPhone.matches) {
      // ukuran tata letak (offset), bukan getBoundingClientRect: header masih bergerak saat intro → ukuran layar menipu
      var tcs = getComputedStyle(topBar), inner = topBar.clientWidth - parseFloat(tcs.paddingLeft) - parseFloat(tcs.paddingRight);
      // ruang bebas di antara logo dan tombol kanan (tidak bergantung letak navigasi sekarang); sisa ≥ 48 px tiap sisi supaya
      // CONSULT tidak terbaca sebagai menu ke-7 (1024 px: jarak SETTINGS–CONSULT tinggal 29 px)
      var room = inner - topLogo.offsetWidth - topAct.scrollWidth - 96;
      if (rail.scrollWidth > room) html.classList.add('x-navfold');     // 1. Manufaktur & Bisnis masuk More
      if (rail.scrollWidth > room) html.classList.add('x-navtight');    // 2. masih tidak muat: jarak dirapatkan
      if (rail.scrollWidth > room) {                                       // 3. tetap tidak muat: baris sendiri di bawah logo (header dua baris)
        html.classList.remove('x-navtight'); html.classList.add('x-navrow');
        if (rail.scrollWidth > inner) html.classList.add('x-navtight');
      }
    }
    navMore();
  }
  // intro dan pengaturan fitur (Manufaktur / Bisnis dimatikan) mengubah ukuran sesudah halaman siap → ukur ulang setiap kali ukurannya berubah
  if (window.ResizeObserver && topLogo && topAct) { var navRO = new ResizeObserver(function () { raf(navFold); }); [topBar, topLogo, topAct, rail].forEach(function (e) { navRO.observe(e); }); }
  // Manufaktur / Bisnis terbuka lewat More (dilipat): garis emas di More, seperti ponsel v5
  function navMore() {
    var m = $('#railMore'), pane = html.dataset.pane || '';
    if (m && html.classList.contains('x-navfold') && /^(manufaktur|bisnis)$/.test(pane)) m.classList.add('is-on');
  }

  /* ====================================================================== 3. alat panggung */
  var DIM_L = ['Mati', 'Dasar', 'Lengkap'];
  var tb = function (k) { return $('[data-tool="' + k + '"]', tools); };
  var dimsNow = function () { var on = $('#setDims .is-on'); return on ? +on.dataset.dims : 0; };
  var humNow = function () { return XW.human ? String(XW.human() || 0) : '0'; };
  var motions = function () { try { return XW.motions ? XW.motions() : []; } catch (e) { return []; } };
  var motionsOpen = function () { return motions().some(function (m) { return m.to > .5; }); };
  function setLabel(b, aria) { b.setAttribute('aria-label', aria); b.title = aria; }
  function paintTools() {
    var dv = dimsNow(), d = tb('size');
    d.setAttribute('aria-pressed', dv ? 'true' : 'false'); var db = $('#setDims [data-dims="' + dv + '"]');   // nama sama dengan Pengaturan (Off / Basic / Advance)
    setLabel(d, T('Garis ukuran') + ': ' + (db ? db.textContent.trim() : T(DIM_L[dv] || 'Mati')));
    var hk = humNow(), h = tb('scale');
    h.setAttribute('aria-pressed', hk === 'pria' ? 'true' : 'false'); setLabel(h, T('Pembanding') + ': ' + T(hk === 'pria' ? 'Pria' : 'Tanpa'));
    var ms = motions(), a = tb('anim'), none = !ms.length, open = !none && motionsOpen();
    a.setAttribute('aria-disabled', none ? 'true' : 'false');   // slot tetap: tombol lain tidak berubah bentuk
    a.setAttribute('aria-pressed', open ? 'true' : 'false');
    setLabel(a, none ? T('Tidak ada bagian bergerak') : T('Animasi') + ': ' + T(open ? 'Tutup bagian bergerak' : 'Buka bagian bergerak'));
    setLabel(tb('rotate'), T('Putar 360°'));
    setLabel(tb('front'), T('Tampak') + ': 3/4 · ' + T('Depan') + ' · ' + T('Samping'));
    setLabel(tb('reset'), T('Atur ulang tampilan'));
    setLabel(tb('v-q'), T('Tampak 3/4')); setLabel(tb('v-f'), T('Tampak depan')); setLabel(tb('v-s'), T('Tampak samping'));
    setLabel(tb('in'), T('Perbesar')); setLabel(tb('out'), T('Perkecil'));
    setLabel(tb('display'), T('Tampilan'));
  }
  tools.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tool]'); if (!b || b.getAttribute('aria-disabled') === 'true') return;
    var k = b.dataset.tool;
    if (k === 'display') { lookToggle(); return; }
    if (k === 'front') { viewToggle(); return; }   // GPT B.7: Tampak = pilihan 3/4 · Depan · Samping
    if (!XW.ok) return;
    if (k.indexOf('v-') === 0) { viewGo(k.slice(2)); return; }   // ponsel: 3/4 · Depan · Samping langsung
    if (k === 'in' && XW.zoomBy) XW.zoomBy(1 / 1.18);
    else if (k === 'out' && XW.zoomBy) XW.zoomBy(1.18);
    else if (k === 'reset') click($('#recenter'));
    else if (k === 'rotate' && XW.spinBy) XW.spinBy(Math.PI * 2);
    else if (k === 'size') click($('#setDims [data-dims="' + ((dimsNow() + 1) % 3) + '"]'));
    else if (k === 'scale') click($('#setHuman [data-hum="' + (humNow() === 'pria' ? '0' : 'pria') + '"]'));
    else if (k === 'anim' && XW.animate) XW.animate();
    setTimeout(paintTools, 60); setTimeout(paintTools, 900);
  });
  // nilai pengaturan berubah dari mana saja (Pengaturan, menu klik kanan) → tombol ikut
  ['#setDims', '#setHuman'].forEach(function (s) { var n = $(s); if (n) new MutationObserver(paintTools).observe(n, { subtree: true, attributes: true, attributeFilter: ['class'] }); });
  // bagian bergerak tergantung barang di panggung: dicek ulang saat produk / halaman berganti
  var paintSoon = function () { paintTools(); setTimeout(paintTools, 400); setTimeout(paintTools, 1600); };
  new MutationObserver(paintSoon).observe(pd, { attributes: true, attributeFilter: ['data-pid'] });
  window.addEventListener('hashchange', paintSoon);
  window.addEventListener('xi18n:change', function () { paintTools(); lookBuild(); fitBar(); navFold(); });

  /* ---------------------------------------------------------------------- Tampilan: kotak kecil di atas tombolnya */
  var LOOK_ROWS = [['Tema', '#setTheme', 'theme'], ['Pencahayaan', '#setMood', 'mood'], ['Background', '#setBg', 'bg'], ['Refleksi lantai', '#setRefl', 'refl'], ['Efek render', '#setLook', 'look']];
  function lookBuild() {
    look.innerHTML = '<p class="eyebrow xlook__h">' + T('Tampilan') + '</p>' + LOOK_ROWS.map(function (r) {
      var src = $(r[1]); if (!src) return '';
      return '<div class="row"><span>' + T(r[0]) + '</span><div class="seg" role="group" aria-label="' + T(r[0]) + '">' +
        $$('button', src).map(function (b) { var v = b.dataset[r[2]]; return '<button type="button" data-src="' + r[1] + '" data-k="' + r[2] + '" data-v="' + v + '" aria-pressed="false">' + b.textContent + '</button>'; }).join('') +
        '</div></div>';
    }).join('');
    lookPaint();
  }
  function lookPaint() {
    $$('button[data-src]', look).forEach(function (b) {
      var o = $(b.dataset.src + ' [data-' + b.dataset.k + '="' + b.dataset.v + '"]'), on = !!o && o.classList.contains('is-on');
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  look.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-src]'); if (!b) return;
    click($(b.dataset.src + ' [data-' + b.dataset.k + '="' + b.dataset.v + '"]'));
    lookPaint();
  });
  LOOK_ROWS.forEach(function (r) { var n = $(r[1]); if (n) new MutationObserver(lookPaint).observe(n, { subtree: true, attributes: true, attributeFilter: ['class'] }); });
  function lookPlace() {
    var b = tb('display'), r = b.getBoundingClientRect(), w = look.offsetWidth, h = look.offsetHeight;
    var right = xcol() ? (html.classList.contains('x-pdr') ? xRail.getBoundingClientRect().left - 12 : innerWidth - 12)
      : x3() && !xr.classList.contains('is-empty') ? xr.getBoundingClientRect().left - 12 : innerWidth - 12;   // tidak menimpa kotak kanan / rel
    look.style.left = Math.max(12, Math.min(right - w, r.left + r.width / 2 - w / 2)) + 'px';
    look.style.top = Math.max(70, tools.getBoundingClientRect().top - h - 10) + 'px';
  }
  function lookToggle(on) {
    if (on == null) on = !look.classList.contains('is-on');
    if (on) { lookBuild(); lookPlace(); }
    look.classList.toggle('is-on', on); look.setAttribute('aria-hidden', on ? 'false' : 'true');
    tb('display').setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) { var f = $('button.is-on', look) || $('button', look); if (f) f.focus({ preventScroll: true }); }
  }
  document.addEventListener('pointerdown', function (e) { if (look.classList.contains('is-on') && !look.contains(e.target) && !tb('display').contains(e.target)) lookToggle(false); }, true);
  // fase tangkap di window: Escape menutup kotak Tampilan saja, tidak ikut menutup produk (pengendali Escape app.js di window)
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && look.classList.contains('is-on')) { e.stopImmediatePropagation(); lookToggle(false); tb('display').focus(); } }, true);

  /* ====================================================================== 3b. bar alat di dasar layar */
  // "tombol2 yang di atas navbar sekaran, baerada di navbar sekarang (posisi)": bar alat di tempat navigasi dulu.
  // Lebar bar = panggung (di antara panel kiri dan kotak kanan, diatur insets() di app.js lewat --xbl / --xbr).
  // Alat yang tidak muat di satu baris: nama alat jadi keterangan sorot (ikon saja), lalu rapat.
  // Tombol Developer Settings (hanya untuk pemilik, pojok bawah) tidak boleh tertutup bar atau kotak kanan.
  function devRect() {
    var h = document.getElementById('xionco-devkit'), b = h && h.shadowRoot && h.shadowRoot.querySelector('button[aria-label="Developer settings"]');
    var r = b && b.getBoundingClientRect();
    // posisi lama (sebelum tombol menyesuaikan ukuran jendela baru) di luar layar diabaikan
    return r && r.width && r.bottom > innerHeight - 140 && r.top < innerHeight - 10 && r.left < innerWidth - 10 ? r : null;
  }
  function fitBar() {
    var tl = tools.classList, d = devRect();
    bar.style.paddingLeft = bar.style.paddingRight = '';
    var xpb = 0, xrb = 0, dsb = 0;
    if (d && !mqPhone.matches) {
      var br = bar.getBoundingClientRect();
      if (d.left + d.width / 2 < innerWidth / 2) {
        if (xcol() && !html.classList.contains('is-panel')) dsb = Math.max(0, Math.round(innerHeight - edge() - d.top + 10));   // 761–1099 px beranda: kartu Maison XIONCO kiri bawah naik di atas tombol Developer
        else bar.style.paddingLeft = Math.max(0, d.right + 12 - br.left) + 'px';
      }
      else if (xcol() && html.classList.contains('x-pdr')) xrb = Math.max(0, Math.round(innerHeight - edge() - d.top + 10));   // 761–1099 px halaman produk: dok tidak sampai pojok kanan; hanya rel Info yang berhenti di atas tombol Developer
      else if (x3() && !xr.classList.contains('is-empty')) xpb = Math.max(0, Math.round(innerHeight - edge() - d.top + 10));   // pemilik 20 Des: kotak kanan bawah rata bawah dengan panel kiri ("mentok bawah"), jadi kotak tidak lagi naik; tombol Developer (hanya di komputer pemilik) duduk di pojok kotak dan isi kotak (Beli) naik di atasnya
      else bar.style.paddingRight = Math.max(0, br.right - (d.left - 12)) + 'px';
    }
    html.style.setProperty('--xr-dev', xpb + 'px');
    html.style.setProperty('--xrail-dev', xrb + 'px');
    if (html.style.getPropertyValue('--desc-dev') !== dsb + 'px') { html.style.setProperty('--desc-dev', dsb + 'px'); raf(xrSize); }
    tl.add('x-meas');   // ukur tanpa transisi
    tl.remove('is-icons', 'is-tight', 'is-2row', 'is-snug', 'is-tight2');
    tools.style.removeProperty('--tw');
    if (!mqPhone.matches) {
      // no. 210 (pemilik 22 Des): "seharusnya ga boleh berubah bentuk." Dulu tidak muat → dua baris 5 + 4 (GPT C.11), jadi bar berganti
      // bentuk antara beranda dan Customize. Kini selalu satu baris dengan nama alat tetap tampil: jarak dirapatkan bertahap. Kerapatan
      // dipilih dari ruang tersempit di lebar layar ini (panel kiri terbuka), supaya bar sama di semua halaman.
      var cs = getComputedStyle(bar), avail = bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var pnl = document.getElementById('panel'), hs = getComputedStyle(html), ed = parseFloat(hs.getPropertyValue('--edge')) || 28;
      var xbr = parseFloat(hs.getPropertyValue('--xbr')) || ed;
      if (xcol()) xbr = Math.max(xbr, ed + (parseFloat(hs.getPropertyValue('--rail-w')) || 48) + 12);   // 761–1099 px: rel Info halaman produk ikut dihitung, jadi bar sama di semua halaman
      if (pnl && pnl.offsetWidth) avail = Math.min(avail, innerWidth - (ed + pnl.offsetWidth + 14) - xbr);
      // no. 211 (pemilik 22 Des): "ga ada ruang nafas." Tiap alat diberi lebar seragam (--tw) selebar mungkin yang masih muat
      // (40–58 px, dicari dengan mengukur); alat yang namanya lebih panjang tetap selebar namanya. Hanya bila 40 px pun tidak
      // muat: is-tight2 (huruf lebih rapat, tombol −/+ lebih sempit) dan lebar 34–40 px.
      var fits = function (v) { tools.style.setProperty('--tw', v + 'px'); return tools.offsetWidth <= avail; };
      var fitTw = function (lo, hi) {
        if (fits(hi)) return true;
        if (!fits(lo)) return false;
        while (hi - lo > 1) { var m = (lo + hi) >> 1; if (fits(m)) lo = m; else hi = m; }
        return fits(lo);
      };
      if (!fitTw(40, 58)) { tl.add('is-tight2'); fitTw(34, 40); }
    }   // ponsel (pemilik 21 Des, no. 199): "menjadi 1 baris" — satu baris ikon, diatur CSS
    tools.offsetWidth; tl.remove('x-meas');
    html.style.setProperty('--xbar-h', bar.offsetHeight + 'px');   // kotak samping v5 di sebelah panel berhenti di atas bar (dua kolom)
    if (look.classList.contains('is-on')) lookPlace();
  }
  /* no. 211 (pemilik 22 Des): "saat buka box kiri, dan tools 3d ini geser, seharusnya pakai keyframe, tidak loncat".
     Letak bar diatur --xbl / --xbr (app.js insets()). Sebelum nilainya berubah app.js membaca letak bar yang terlihat (barFrom); sesudahnya
     bar digeser dari letak lama ke letak baru dengan keyframe (Web Animations), selama dan selentur panel kiri (1 s, --ease v5).
     Ubah ukuran jendela tidak dianimasikan. Gerak yang sedang berjalan diteruskan dari letaknya sekarang. */
  var glide = null, gTo = null;
  function barPos() { return { x: bar.offsetLeft + tools.offsetLeft + tools.offsetWidth / 2, y: bar.offsetTop + tools.offsetTop + tools.offsetHeight / 2 }; }
  function barFrom() {
    if (mqPhone.matches || !tools.offsetWidth) return null;
    var r = tools.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: innerWidth, h: innerHeight };
  }
  function barGlide(f) {
    if (mqPhone.matches || !tools.offsetWidth) { if (glide) glide.cancel(); glide = null; gTo = null; return; }
    var p = barPos();
    if (glide && gTo && Math.abs(gTo.x - p.x) < .5 && Math.abs(gTo.y - p.y) < .5) return;   // tujuan sama: gerak yang berjalan dibiarkan
    if (glide) glide.cancel();
    glide = null;
    var first = !gTo; gTo = p;
    if (first || !f || f.w !== innerWidth || f.h !== innerHeight || mqRed.matches || !bar.animate) return;
    var dx = f.x - p.x, dy = f.y - p.y;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    var a = bar.animate([{ transform: 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 1000, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    glide = a; a.onfinish = a.oncancel = function () { if (glide === a) glide = null; };
  }
  addEventListener('resize', function () { raf(function () { fitBar(); navFold(); if (look.classList.contains('is-on')) lookPlace(); }); });
  // tombol Developer Settings dimuat belakangan dan berpindah pojok saat panel dibuka: dicek ulang beberapa detik pertama
  // (tombol itu milik Developer Settings dan tidak diubah; di sini hanya diamati posisinya)
  // Tombol bisa digambar ulang oleh Developer Settings, jadi posisinya dibaca ulang tiap 0,7 detik (satu pengukuran, murah);
  // bila tombol tidak muncul dalam 20 detik (pengunjung biasa) pemeriksaan berhenti.
  (function () {
    var n = 0, last = '', found = false;
    var iv = setInterval(function () {
      var d = devRect(), v = d ? Math.round(d.left) + ',' + Math.round(d.top) : '';
      if (d) found = true;
      if (v !== last) { last = v; fitBar(); }
      if (!found && ++n > 28) clearInterval(iv);
    }, 700);
  })();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitBar(); navFold(); if (X().insets) X().insets(); });

  /* ====================================================================== 3c. tombol Beli: huruf berlubang */
  // Pemilik 20 Des: "kembalikan warna buy menjadi hitam tapi sama dengan backgroundnya. di buat transparent aja fontnya.
  // di perkecil juga. ganti fontnya karena jarak u dan y nya terlalu jauh banding b dan u ... ganti yang lebih equal jarak buy nya."
  // Emas tombol digambar sebagai satu bidang SVG yang dilubangi bentuk huruf (mask), jadi huruf = kotak di belakangnya.
  // Tema terang: kotaknya terang (huruf terang di atas emas hanya 2,2:1), jadi lubang huruf diisi tinta gelap v5 (rect ko__b).
  // Huruf Inter 500. Jarak antarhuruf disamakan secara optis: tiap huruf diukur bentuknya (kanvas), lalu ditempatkan
  // supaya rata-rata ruang di antara dua huruf (celah tiap baris, celah dalam dibatasi) sama untuk setiap pasangan,
  // jadi U-Y (Y terbuka di bawah lengannya) tidak lagi terlihat lebih renggang daripada B-U.
  var KO = { font: '500 {s}px Inter, "Segoe UI", sans-serif', size: 12, track: .26, depth: .16 };
  function koShape(ch, S) {   // profil kiri/kanan per baris satu huruf pada ukuran S px
    var c = document.createElement('canvas'), w = Math.ceil(S * 1.6), h = Math.ceil(S * 1.4), g = c.getContext('2d');
    c.width = w; c.height = h; g.font = KO.font.replace('{s}', S); g.textBaseline = 'alphabetic'; g.fillStyle = '#000';
    var ox = Math.round(S * .3), base = Math.round(S * 1.1); g.fillText(ch, ox, base);
    var d = g.getImageData(0, 0, w, h).data, L = [], R = [], top = h, bot = 0;
    for (var y = 0; y < h; y++) {
      var l = -1, r = -1;
      for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 96) { if (l < 0) l = x; r = x; }
      L.push(l < 0 ? null : l - ox); R.push(r < 0 ? null : r - ox);
      if (l >= 0) { top = Math.min(top, y); bot = Math.max(bot, y); }
    }
    return { L: L, R: R, top: top, bot: bot, adv: g.measureText(ch).width };
  }
  function koLayout(txt) {   // posisi x tiap huruf (dalam em) dengan ruang optis sama
    var S = 120, sh = txt.split('').map(function (ch) { return koShape(ch, S); });
    if (sh.some(function (s) { return s.bot <= s.top; })) return null;
    var top = Math.min.apply(null, sh.map(function (s) { return s.top; })), bot = Math.max.apply(null, sh.map(function (s) { return s.bot; }));
    var depth = KO.depth * (bot - top), want = KO.track * S;
    function space(a, b, dx) {   // rata-rata celah a|b bila b digeser dx dari a
      var rMax = -1e9, lMin = 1e9, y, n = 0, sum = 0;
      for (y = top; y <= bot; y++) { if (a.R[y] != null) rMax = Math.max(rMax, a.R[y]); if (b.L[y] != null) lMin = Math.min(lMin, b.L[y]); }
      var box = dx + lMin - rMax;
      for (y = top; y <= bot; y++) {
        var g = (a.R[y] != null && b.L[y] != null) ? dx + b.L[y] - a.R[y] : 1e9;
        sum += Math.min(g, box + depth); n++;
      }
      return sum / n;
    }
    var target = want;   // ruang optis yang dituju = jarak dua huruf bertepi tegak (H|H) sejauh "want"
    var xs = [0];
    for (var i = 1; i < sh.length; i++) {
      var lo = -S, hi = S * 3;
      for (var k = 0; k < 40; k++) { var mid = (lo + hi) / 2; if (space(sh[i - 1], sh[i], mid) < target) lo = mid; else hi = mid; }
      xs.push(xs[i - 1] + (lo + hi) / 2);
    }
    var left = Math.min.apply(null, sh[0].L.filter(function (v) { return v != null; }));
    var last = sh[sh.length - 1], right = xs[xs.length - 1] + Math.max.apply(null, last.R.filter(function (v) { return v != null; }));
    return { xs: xs.map(function (x) { return x / S; }), left: left / S, right: right / S, top: (top - S * 1.1) / S, bot: (bot - S * 1.1) / S };
  }
  function koBuy() {
    var b = $('#pdNow'); if (!b) return;
    var sp = b.querySelector('span'); if (!sp) return;
    var txt = (sp.textContent || '').trim().toUpperCase(); if (!txt) return;
    var lay = koLayout(txt); if (!lay) return;
    var NS = 'http://www.w3.org/2000/svg', w = b.clientWidth, h = b.clientHeight; if (!w || !h) return;
    var s = KO.size, inkW = (lay.right - lay.left) * s, x0 = (w - inkW) / 2 - lay.left * s, cy = h / 2 - (lay.top + lay.bot) / 2 * s;
    var svg = b.querySelector('svg.ko');
    if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'ko'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false'); b.appendChild(svg); b.classList.add('is-ko'); }
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.setAttribute('width', w); svg.setAttribute('height', h);
    var id = 'koM' + (b.id || 'b');
    svg.innerHTML = '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + w + '" height="' + h + '"><rect width="' + w + '" height="' + h + '" fill="#fff"/>' +
      '<text font-family="Inter, \'Segoe UI\', sans-serif" font-weight="500" font-size="' + s + '" fill="#000">' +
      txt.split('').map(function (ch, i) { return '<tspan x="' + (x0 + lay.xs[i] * s).toFixed(2) + '" y="' + cy.toFixed(2) + '">' + ch.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</tspan>'; }).join('') +
      '</text></mask><rect class="ko__b" width="' + w + '" height="' + h + '"/><rect class="ko__f" width="' + w + '" height="' + h + '" mask="url(#' + id + ')"/>';
  }
  (function () {
    var b = $('#pdNow'); if (!b) return;
    var go = function () { raf(koBuy); };
    if (document.fonts && document.fonts.load) document.fonts.load(KO.font.replace('{s}', 120), 'BUYELI').then(go, go); else go();
    if (window.ResizeObserver) new ResizeObserver(go).observe(b);
    new MutationObserver(go).observe(b.querySelector('span') || b, { characterData: true, childList: true, subtree: true });
  })();

  /* ====================================================================== 8. ponsel ≤ 760 px (GPT 20 Des, B.1–B.8) */
  // Pemilik 20 Des: "coba mulai perombakan juga di mobile, agar layoutnya lebih mudah di kontrol, anggap kamu adalah user. … saat mau
  // ke porduct list, maka fokus ke produk list dulu, kalau bisa sekali lihat bisa 8 produk atau lebih. sekali lihat bisa banyak info
  // ga perlu banyak scroll.. … ikuti semua arahan gpt buat mobile ui ini". Arahan GPT lengkap: data/source/standar-uiux/gpt-v10/.
  // Ruang layar mengikuti kegiatan: Beranda = panggung; Koleksi / Tas / Profil = daftar penuh (panggung dijeda);
  // Produk = satu jendela pratinjau 3D | Foto yang ikut bergulir + footer beli terkunci; Customize = langkah + pratinjau tetap.
  var phone = function () { return mqPhone.matches; };
  var FULL = { koleksi: 1, tas: 1, profil: 1, setelan: 1, bayar: 1, kontak: 1, manufaktur: 1, bisnis: 1 };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // 8a. navigasi ponsel: Home · Collection · Custom · Gallery, semuanya terlihat di 320 px (nama pendek "Custom" hanya di ponsel)
  var czNav = $('#rail [data-key="customize"]');
  if (czNav && !$('.rail__s', czNav)) czNav.insertAdjacentHTML('beforeend', '<span class="rail__s" aria-hidden="true">Custom</span>');

  // 8b. Profil: tujuan yang keluar dari navigasi ponsel (Konsultasi, Kontak, Pengaturan, Ruang, CUBIX, Manufaktur, Bisnis)
  var pfScroll = $('#panel .pane[data-pane="profil"] .pane__scroll'), pfMore = document.createElement('nav');
  pfMore.className = 'xpf'; pfMore.setAttribute('aria-label', T('Lainnya'));
  if (pfScroll) pfScroll.appendChild(pfMore);
  function pfMoreBuild() {
    var wa = $('.top__link[data-wa]'), k = $('#rail [data-key="kontak"]');
    var it = function (href, go, ic, label, ext) { return '<a class="xpf__i" href="' + esc(href) + '"' + (go ? ' data-go="' + go + '"' : '') + (ext ? ' target="_blank" rel="noopener"' : '') + '><svg><use href="' + ic + '"/></svg><span>' + esc(label) + '</span><svg class="xpf__a"><use href="#i-arrow"/></svg></a>'; };
    var h = (wa ? it(wa.href, '', '#i-wa', T('Konsultasi'), true) : '') + (k ? it(k.getAttribute('href'), 'kontak', '#i-chat', T('Kontak')) : '');
    $$('#moreBox .more__item').forEach(function (a) { h += it(a.getAttribute('href'), a.dataset.go, ($('use', a) || { getAttribute: function () { return '#i-more'; } }).getAttribute('href'), a.querySelector('span').textContent.trim()); });
    pfMore.innerHTML = '<p class="og__h"><span>' + T('Lainnya') + '</span></p>' + h;
  }

  // 8c. Koleksi: baris kategori (pemilih selebar isinya) + jumlah + tombol 3D (kembali ke panggung); cari + Filter di bawahnya
  var kolList = $('#kolList'), kBar = $('#kBar'), kCount = $('#kCount');
  var kh = document.createElement('div');
  kh.className = 'xkh'; kh.id = 'xKh';
  kh.innerHTML = '<label class="xkh__c"><span class="xkh__l">' + T('Kategori') + '</span><select id="xKat" aria-label="' + T('Kategori') + '"></select><svg aria-hidden="true"><use href="#i-arrow"/></svg></label>' +
    '<em class="xkh__n" id="xKn"></em><a class="xkh__3d" href="#/" data-go="home" aria-label="' + T('Kembali ke showroom') + '"><svg><use href="#i-cube"/></svg><span>3D</span></a>';
  if (kolList && kBar) kolList.insertBefore(kh, kBar);
  var kSel = $('#xKat', kh), kKey = '';
  function khPaint() {
    var k = X().kats ? X().kats() : null; if (!k) return;
    var key = k.cat + '|' + k.list.map(function (c) { return c[0] + c[2]; }).join(',') + '|' + html.lang;
    if (key !== kKey) {
      kKey = key;
      kSel.innerHTML = k.list.map(function (c) { return '<option value="' + esc(c[0]) + '"' + (c[2] ? '' : ' disabled') + '>' + esc(c[1]) + '</option>'; }).join('');
    }
    kSel.value = k.cat;
    $('#xKn', kh).textContent = kCount ? kCount.textContent : '';
    $('#xKn', kh).setAttribute('aria-label', T('{n} produk', { n: kCount ? kCount.textContent : 0 }));
  }
  kSel.addEventListener('change', function () { if (X().setKat) X().setKat(kSel.value); });
  if (kCount) new MutationObserver(khPaint).observe(kCount, { childList: true, characterData: true, subtree: true });
  window.addEventListener('xi18n:change', function () { kKey = ''; khPaint(); });

  // 8d. halaman produk. Pemilik 21 Des (no. 199): "selection overview reviews related berada di tempat 3d dan photos sekarang.
  // 3d dan photo tombolnya berada hanya di selection. overview, review dan related tidak menampilkan preview panggung (menimpa
  // pangguna). button 3d dan photo berada di kiri atas preview dan tombolnya pendek dan berupa toggle. 3d tools dan enlarge preview
  // … menjadi icon saja dan di tempatkan di kanan atas preview." No. 200: "collection > selection : saat scroll seharusnya preview
  // tidak ikutan scroll." Bar, tab dan pratinjau diam; kepala + isi tab bergulir di kotak sendiri (#xPdSc) di bawah pratinjau.
  var IC = {
    tools: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.6 4.6a4.3 4.3 0 0 0-5.2 5.6l-4.9 4.9a1.7 1.7 0 0 0 2.4 2.4l4.9-4.9a4.3 4.3 0 0 0 5.6-5.2l-2.6 2.6-2.3-.5-.5-2.3z"/></svg>',
    big: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/></svg>',
    small: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4.5V9H4.5M19.5 9H15V4.5M15 19.5V15h4.5M4.5 15H9v4.5"/></svg>'
  };
  var pv = document.createElement('div');
  pv.className = 'xpv'; pv.id = 'xPv';
  pv.innerHTML = '<div class="xpv__w" id="xPvW">' +
    '<div class="xpv__seg" role="group" aria-label="' + T('Tampilan produk') + '"><button type="button" class="is-on" data-pv="3d" aria-pressed="true">3D</button><button type="button" data-pv="photo" aria-pressed="false">' + T('Foto') + '</button></div>' +
    '<div class="xpv__ic"><button type="button" class="xpv__i" id="xTools3d" aria-expanded="false" aria-controls="tools">' + IC.tools + '</button>' +
    '<button type="button" class="xpv__i" id="xPvBig" aria-pressed="false">' + IC.big + '</button></div></div>';
  if (pdBar) pd.insertBefore(pv, pdBar.nextSibling);
  var pvW = $('#xPvW', pv), pvMode = '3d', t3d = $('#xTools3d', pv), pvBig = $('#xPvBig', pv);
  pvW.dataset.empty = T('Belum ada foto');
  // nama produk di bar Kembali (ponsel): satu bar tetap berisi Kembali · nama · sebelumnya/berikutnya
  var pdNm = document.createElement('p');
  pdNm.className = 'xpd__nm'; pdNm.id = 'xPdNm'; pdNm.setAttribute('aria-hidden', 'true');
  if (pdBar) pdBar.insertBefore(pdNm, pdBar.children[1] || null);
  var nameEl = $('#pdName');
  function nmPaint() { pdNm.textContent = nameEl ? nameEl.textContent : ''; }
  if (nameEl) new MutationObserver(nmPaint).observe(nameEl, { childList: true, characterData: true, subtree: true });
  function pvSet(m) {
    pvMode = m === 'photo' ? 'photo' : '3d';
    $$('[data-pv]', pv).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.pv === pvMode ? 'true' : 'false'); b.classList.toggle('is-on', b.dataset.pv === pvMode); });
    html.classList.toggle('x-pvph', pvMode === 'photo');
    if (pvMode === 'photo') toolsSet(false);
    phoneSync();
  }
  pv.addEventListener('click', function (e) { var b = e.target.closest('[data-pv]'); if (b) pvSet(b.dataset.pv); });
  function bigPaint(b, on) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.innerHTML = on ? IC.small : IC.big; setLabel(b, T(on ? 'Perkecil pratinjau' : 'Perbesar pratinjau')); }
  // no. 213: Perbesar = lembar ukuran Kecil (jendela terbesar), Perkecil = kembali Setengah
  function pvBigSet(on) { shSet(on && phone() ? 0 : 1); }
  pvBig.addEventListener('click', function () { pvBigSet(!html.classList.contains('x-pvbig')); });
  var pdSel = function () { return !X().pdTab || X().pdTab() === 'sel'; };
  var pdTabWas = '';
  if (tabsEl) new MutationObserver(function () {
    if (!phone()) return;
    var t = X().pdTab ? X().pdTab() : ''; if (t !== pdTabWas) { pdTabWas = t; if (pdSc) pdSc.scrollTop = 0; }   // tab baru mulai dari atas
    raf(phoneSync);
  }).observe(tabsEl, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  // wishlist dekat nama, jumlah di baris sendiri dalam Selection (GPT B.5: empat kontrol tidak muat satu baris di 320 px)
  var qtyEl = $('.qty', buy), saveEl = $('#pdSave'), nmRow = $('.pd__nm', pd);
  var qRow = document.createElement('div');
  qRow.className = 'xqty'; qRow.innerHTML = '<span class="xqty__l">' + T('Jumlah') + '</span>';
  if (sel) sel.insertBefore(qRow, $('#pdActs', sel));
  var addEl = $('#pdAdd');
  if (addEl && !$('.xadd__l', addEl)) addEl.insertAdjacentHTML('beforeend', '<span class="xadd__l">' + T('Tambah ke tas') + '</span>');
  // tempat asal ditandai dengan penanda kosong, supaya laptop selalu kembali ke susunan semula persis
  var mark = function (el) { var m = document.createComment('x10'); if (el && el.parentNode) el.parentNode.insertBefore(m, el); return m; };
  var qtyHome = mark(qtyEl), saveHome = mark(saveEl), toolsHome = mark(tools);
  // ponsel: kepala + isi tab di kotak gulir sendiri di bawah pratinjau, sehingga pratinjau tidak ikut bergulir (no. 200)
  var pdSc = document.createElement('div');
  pdSc.className = 'xpd__sc'; pdSc.id = 'xPdSc';
  var pdScKids = function () { return [head, sel].concat(rPanes).filter(Boolean); };
  // no. 213 (pemilik 22 Des): "kotak bawah itu ada sebuah icon garis, yang bisa membuat kotak itu menjadi 3 ukuran, ukuran full layar
  // menutupi preview, 2. ukuran setengah2 seperti sekarang (default), dan ukuran kotak menjadi kecil di bawah hanya kotak dengan garis
  // icon dan detail terpilih sementara. icon itu di swipe atau bisa tahan swipe." Lembar = garis pegangan + kotak gulir. Ukuran lembar
  // diatur lewat tinggi jendela pratinjau: Penuh (jendela tertutup lembar), Setengah, Kecil (hanya garis; pilihan saat ini, harga dan
  // tombol beli tetap di footer di bawahnya). Lembar menimpa dasar jendela 16 px supaya sudut bundarnya terlihat di atas panggung.
  var SH_OV = 16, SH_MIN = 120, SH_N = ['Kecil', 'Setengah', 'Penuh'];
  var sh = document.createElement('div');
  sh.className = 'xpd__sh'; sh.id = 'xPdSh';
  sh.innerHTML = '<div class="xpd__hd"><button type="button" class="xpd__g" role="slider" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="2" aria-controls="xPdSc"></button></div>';
  var shHd = sh.firstChild, shG = shHd.firstChild, shLv = 1, shDrag = null;
  function pdScIn() {
    if (!head || !tabsEl || tabsEl.parentNode !== pd) return;   // laptop ≥ 1200: tab & isi tab ada di kotak kanan
    var at = pv.parentNode === pd ? pv : tabsEl;
    if (sh.parentNode !== pd || sh.previousElementSibling !== at) pd.insertBefore(sh, at.nextSibling);
    if (pdSc.parentNode !== sh) sh.appendChild(pdSc);
    var kids = pdScKids();
    if (!kids.every(function (el, k) { return pdSc.children[k] === el; })) kids.forEach(function (el) { pdSc.appendChild(el); });
  }
  function pdScOut() {   // laptop: susunan v5 kembali persis (kepala, Selection, Overview, Reviews, Related)
    if (!sh.parentNode) return;
    var par = sh.parentNode;
    pdScKids().forEach(function (el) { if (el.parentNode === pdSc) par.insertBefore(el, sh); });
    sh.remove();
  }
  // tinggi isi kotak gulir (kepala + Selection), tidak bergantung pada tinggi lembar saat ini
  function scNeed() {
    var b = 0;
    for (var el = pdSc.firstElementChild; el; el = el.nextElementSibling) if (el.offsetParent) b = Math.max(b, el.offsetTop + el.offsetHeight + (parseFloat(getComputedStyle(el).marginBottom) || 0));
    return Math.ceil(b + (parseFloat(getComputedStyle(pdSc).paddingBottom) || 0));
  }
  // tinggi jendela pratinjau per ukuran lembar [Kecil, Setengah, Penuh]. Setengah = seluruh isi Selection sampai Advance terlihat
  // tanpa gulir (pemilik: "aku ga mau advance itu ada di bawah harus scroll, semua dalam satu tampilan"); layar yang terlalu pendek
  // memakai jendela minimum dan sisanya bergulir.
  function shDims() {
    var f = $('#pdFoot'), avail = pd.clientHeight - (pdBar ? pdBar.offsetHeight : 0) - (tabsEl ? tabsEl.offsetHeight : 0) - (f ? f.offsetHeight : 0);
    var hd = shHd.offsetHeight || 24, top = Math.round(Math.min(340, avail * .58));
    // dua baris pilihan (p.axes, EORDE): isinya tidak pernah muat satu layar ponsel, jadi jendela 3D dibuat cukup tinggi untuk melihat susunannya
    // berganti; Susunan + Mesin tetap terlihat, warna dan Advance bergulir
    var axes = !!((X().product ? X().product() : null) || {}).axes, min = axes ? Math.max(SH_MIN, Math.min(212, avail * .4)) : SH_MIN;
    var half = Math.round(Math.max(min, Math.min(top, avail + SH_OV - hd - scNeed())));
    return [Math.max(half, Math.round(avail + SH_OV - hd)), half, SH_OV];
  }
  function shAria() {
    shG.setAttribute('aria-valuenow', String(shLv));
    shG.setAttribute('aria-valuetext', T(SH_N[shLv]));
    shG.setAttribute('aria-label', T('Ukuran kotak'));
  }
  // jeda panggung saat tertutup penuh (tab lain, foto, lembar Penuh, halaman penuh); Galeri berjalan mengatur jedanya sendiri
  function stagePause() {
    var on = phone(), s = phoneState(), psel = on && s.prod && pdSel();
    var cover = on && (s.full || (s.prod && (!psel || pvMode === 'photo' || shLv === 2)));
    if (XW.ok && XW.pause && !html.classList.contains('gw-on')) XW.pause(cover);
  }
  // how: 'now' (tanpa transisi), 'flick' (dilempar: lebih cepat), lainnya = transisi biasa
  function shSet(lv, how) {
    lv = Math.max(0, Math.min(2, lv | 0));
    var on = phone() && html.classList.contains('x-pdm'), psel = on && html.classList.contains('x-pdsel');
    shLv = on ? lv : 1;
    html.classList.toggle('x-shfull', psel && shLv === 2);
    html.classList.toggle('x-shmini', psel && shLv === 0);
    var big = psel && shLv === 0;
    if (html.classList.contains('x-pvbig') !== big) { html.classList.toggle('x-pvbig', big); bigPaint(pvBig, big); }
    shAria();
    if (!psel) { if (pvW.style.height) pvW.style.height = ''; return; }
    var px = shDims()[shLv], v = px + 'px';
    if (shLv === 2 && html.classList.contains('x-tools')) toolsSet(false);
    if (pvW.style.height === v) return;
    if (how === 'now' || mqRed.matches || !pvW.style.height) { html.classList.add('x-shdrag'); pvW.style.height = v; void pvW.offsetHeight; html.classList.remove('x-shdrag'); }
    else { pvW.style.transitionDuration = how === 'flick' ? '.34s' : ''; pvW.style.height = v; }
    stagePause();
    if (X().insets) X().insets();   // panggung dibingkai ke ukuran akhir jendela, bergerak bersama transisinya
  }
  // no. 214 (pemilik): "aku minta 3 tampilan, kenapa hanya 2?" — ketuk garis berganti ke ketiga ukuran berurutan:
  // Setengah → Penuh → Kecil → Setengah (dulu hanya Setengah ↔ Penuh; Kecil hanya lewat seret / Perbesar)
  var SH_NEXT = [1, 2, 0];
  shG.addEventListener('click', function () { shSet(SH_NEXT[shLv]); });
  shG.addEventListener('keydown', function (e) {
    var k = e.key, to = k === 'ArrowUp' || k === 'PageUp' ? shLv + 1 : k === 'ArrowDown' || k === 'PageDown' ? shLv - 1 : k === 'Home' ? 0 : k === 'End' ? 2 : null;
    if (to == null) return;
    e.preventDefault(); shSet(to);
  });
  // seret / lempar garis pegangan: jendela mengikuti jari 1:1, lepas = ukuran terdekat dari titik proyeksi momentum
  var rub = function (x) { return x * 120 * .55 / (120 + .55 * Math.abs(x)); };
  shHd.addEventListener('pointerdown', function (e) {
    if (!phone() || !html.classList.contains('x-pdsel') || shDrag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    shDrag = { id: e.pointerId, y0: e.clientY, h0: pvW.getBoundingClientRect().height, lv0: shLv, d: shDims(), hist: [[e.timeStamp, e.clientY]], moved: false };
  });
  shHd.addEventListener('pointermove', function (e) {
    var g = shDrag; if (!g || e.pointerId !== g.id) return;
    var dy = e.clientY - g.y0;
    if (!g.moved) {
      if (Math.abs(dy) < 6) return;
      g.moved = true; g.y0 += dy > 0 ? 6 : -6; dy = e.clientY - g.y0;
      try { shHd.setPointerCapture(e.pointerId); } catch (x) {}
      html.classList.add('x-shdrag');
      if (html.classList.contains('x-tools')) toolsSet(false);
    }
    var lo = g.d[2], hi = g.d[0], h = g.h0 + dy;
    h = h > hi ? hi + rub(h - hi) : h < lo ? Math.max(4, lo - rub(lo - h)) : h;
    pvW.style.height = Math.round(h) + 'px';
    g.hist.push([e.timeStamp, e.clientY]);
    while (g.hist.length > 2 && e.timeStamp - g.hist[0][0] > 100) g.hist.shift();
  });
  function shEnd(e) {
    var g = shDrag; if (!g || e.pointerId !== g.id) return;
    shDrag = null;
    if (!g.moved) return;   // ketukan: ditangani click tombol garis
    var a = g.hist[0], b = g.hist[g.hist.length - 1], v = (b[1] - a[1]) / Math.max(1, b[0] - a[0]);   // px/ms, + = ke bawah
    if (e.type === 'pointercancel' || e.timeStamp - b[0] > 80) v = 0;   // ditahan diam sebelum dilepas
    var cur = pvW.getBoundingClientRect().height, proj = cur + v * 199, best = 1, bd = Infinity;
    g.d.forEach(function (px, k) { var x = Math.abs(px - proj); if (x < bd) { bd = x; best = k; } });
    // dilempar: pindah ke ukuran BERIKUTNYA searah lemparan dari posisi jari, tidak melompati Setengah (no. 214: ketiga ukuran harus tercapai)
    if (Math.abs(v) > .5) {
      best = v < 0 ? 2 : 0;
      g.d.forEach(function (px, k) { if (v < 0 ? px < cur - 8 && px > g.d[best] : px > cur + 8 && px < g.d[best]) best = k; });
    }
    html.classList.remove('x-shdrag');
    var same = pvW.style.height === g.d[best] + 'px';   // dilepas tepat di ukurannya: tinggi tidak berubah, bingkai tetap dihitung
    shSet(best, Math.abs(v) > .5 ? 'flick' : '');
    if (same) { stagePause(); if (X().insets) X().insets(); }
  }
  shHd.addEventListener('pointerup', shEnd);
  shHd.addEventListener('pointercancel', shEnd);
  // Safari iPhone: tanpa ini browser mengambil alih geseran (pointercancel) sebelum ambang 6 px, sehingga seret tidak pernah jalan
  shHd.addEventListener('touchmove', function (e) { if (shDrag && e.cancelable) e.preventDefault(); }, { passive: false });
  // dilepas di luar garis sebelum sempat diseret (tetikus): seret berikutnya tidak tertahan
  ['pointerup', 'pointercancel'].forEach(function (t) { window.addEventListener(t, function (e) { if (shDrag && !shDrag.moved && e.pointerId === shDrag.id) shDrag = null; }, true); });
  pvW.addEventListener('transitionend', function (e) { if (e.target === pvW && e.propertyName === 'height') pvW.style.transitionDuration = ''; });
  // isi lembar berubah tinggi (produk lain, pilihan tambahan muncul): ukuran Setengah dihitung ulang
  var shFit = 0, shRo = window.ResizeObserver && new ResizeObserver(function () {
    if (shFit) return;
    shFit = requestAnimationFrame(function () { shFit = 0; if (phone() && html.classList.contains('x-pdsel') && !shDrag && shLv === 1 && pvW.style.height) shSet(1); });
  });
  if (shRo) [head, sel].forEach(function (el) { if (el) shRo.observe(el); });
  window.addEventListener('resize', function () { if (phone() && html.classList.contains('x-pdm') && !shDrag) raf(function () { shSet(shLv, 'now'); }); });
  function pdPhone(on) {
    if (on) {
      if (qtyEl && qtyEl.parentNode !== qRow) qRow.appendChild(qtyEl);
      if (saveEl && nmRow && saveEl.parentNode !== nmRow) nmRow.appendChild(saveEl);
      // urutan fokus = urutan tampil: tab, lalu pratinjau
      if (tabsEl && tabsEl.parentNode === pd && tabsEl.nextElementSibling !== pv) pd.insertBefore(pv, tabsEl.nextSibling);
      pdScIn();
    } else {
      pdScOut();
      if (qtyEl && qtyHome.parentNode && qtyEl.previousSibling !== qtyHome) qtyHome.parentNode.insertBefore(qtyEl, qtyHome.nextSibling);
      if (saveEl && saveHome.parentNode && saveEl.previousSibling !== saveHome) saveHome.parentNode.insertBefore(saveEl, saveHome.nextSibling);
    }
  }
  // Advance (pemilik: "saat user klik advance, preview tidak tertutup, masih terlihat"): kotak di antara pratinjau dan footer beli
  function advPrep() {
    if (!phone() || !html.classList.contains('x-pdm')) return false;
    if (shLv !== 1) shSet(1, 'now');   // kotak Advance mengisi tempat lembar ukuran Setengah: pratinjau tetap terlihat
    toolsSet(false); pd.scrollTop = 0;
    return true;
  }
  function advRect() {
    if (!phone() || !html.classList.contains('x-pdm') || !html.classList.contains('x-pdsel')) return null;
    var r = pvW.getBoundingClientRect(), f = $('#pdFoot'), fb = f ? f.getBoundingClientRect().top : innerHeight;
    var t = Math.max(r.bottom - SH_OV, tabsEl ? tabsEl.getBoundingClientRect().bottom : 0);   // tepi atas lembar (menimpa dasar jendela)
    return { t: Math.round(t), h: Math.max(120, Math.round(fb - t)) };
  }
  if (advBox) new MutationObserver(function () { html.classList.toggle('x-pdadv', phone() && advBox.classList.contains('is-on')); }).observe(advBox, { attributes: true, attributeFilter: ['class'] });

  // 8e. Alat 3D (pemilik 21 Des, no. 199): "apabila user klik 3d tools, maka yang tombol2 tersebut muncul hanya di dalam
  // preview. ukurannya lebih kecil dari sekarang." Beranda: bar di dasar layar; Produk & Customize: bar pindah ke dalam pratinjau
  function toolsHost() {
    var s = phoneState(), on = phone() && html.classList.contains('x-tools');
    var host = on && s.prod ? pvW : on && s.cz ? czPv : null;
    if (host) { if (tools.parentNode !== host) host.appendChild(tools); }
    else if (toolsHome.parentNode && tools.previousSibling !== toolsHome) toolsHome.parentNode.insertBefore(tools, toolsHome.nextSibling);
  }
  function toolsSet(on) {
    on = !!on && phone();
    html.classList.toggle('x-tools', on);
    t3d.setAttribute('aria-expanded', on ? 'true' : 'false');
    var c = $('#xCzTools'); if (c) c.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (!on && look.classList.contains('is-on')) lookToggle(false);
    toolsHost();
    raf(function () { fitBar(); if (X().insets) X().insets(); });
  }
  t3d.addEventListener('click', function () { toolsSet(!html.classList.contains('x-tools')); });
  // seret / cubit di panggung tidak menutup bar alat; ketuk di luar pratinjau menutup
  document.addEventListener('pointerdown', function (e) {
    if (!html.classList.contains('x-tools') || tools.contains(e.target) || look.contains(e.target) || (viewBox && viewBox.contains(e.target)) || e.target.closest('#xTools3d, #xCzTools, #world')) return;
    toolsSet(false);
  }, true);
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && html.classList.contains('x-tools') && !look.classList.contains('is-on') && !(viewBox && viewBox.classList.contains('is-on'))) { e.stopImmediatePropagation(); toolsSet(false); (html.classList.contains('x-czm') ? $('#xCzTools') : t3d).focus(); } }, true);

  // 8f. Customize. Pemilik 21 Des (no. 199): "sebaiknya pada step di tampilkan tab2nya di bagian bawah nav bar. jadi bisa select dari
  // category > size > dan seterusnya. kalau pilih misalnya seating dan sofa, maka lanjut ke next step, user bisa klik step tab yang
  // untuk mundur atau maju. sampai ke step summary di terakhri." dan "tombol 3d tools dan enlarge preview seharusnya hanya icon, dan
  // berada di kanan atas bagian preview."
  // No. 200: "harusnya bar/line di bawah category progression, bukan pindah.", "saat klik category, seharusnya langsung munculkan
  // subnya juga. setelah klik subnya baru pindah.", "semua tab harusnya sudah kebuka semua. tidak 1 per 1 di klik.", "seharusnya
  // ada judul di box bawah dan garis divider.", "leg profile kenapa maju sendiri".
  // Satu langkah per halaman, semua kelompok terbuka; hanya pilihan Sub-category yang membawa ke langkah berikutnya.
  var czTabs = $('#czTabs'), czTabsHome = mark(czTabs), czBodyEl = $('#czBody');
  var czPv = document.createElement('div');
  czPv.className = 'xczv'; czPv.id = 'xCzPv';
  czPv.innerHTML = '<div class="xpv__ic"><button type="button" class="xpv__i" id="xCzTools" aria-expanded="false" aria-controls="tools">' + IC.tools + '</button>' +
    '<button type="button" class="xpv__i" id="xCzBig" aria-pressed="false">' + IC.big + '</button></div>';
  document.body.appendChild(czPv);
  var czTl = $('#xCzTools', czPv), czBig = $('#xCzBig', czPv);
  czTl.addEventListener('click', function () { toolsSet(!html.classList.contains('x-tools')); });
  czBig.addEventListener('click', function () { var on = !html.classList.contains('x-czbig'); html.classList.toggle('x-czbig', on); bigPaint(czBig, on); raf(phoneSync); });
  var czPage = 'jenis', czAdvT = 0;
  var czCss = document.createElement('style'); czCss.id = 'xCzCss'; document.head.appendChild(czCss);
  var czOn = function () { return phone() && html.classList.contains('x-czm'); };
  var czAll = function () { return phone(); };   // ponsel: "More details" selalu terbuka (app.js, langkah Details)
  var cssStr = function (s) { return String(s).replace(/["\\]/g, '\\$&'); };
  var czSteps = function () { return czTabs ? $$('[data-tab]', czTabs).map(function (b) { return b.dataset.tab; }) : []; };
  var czSec = function () { return czBodyEl ? $('.cz__sec[data-sec="' + cssStr(czPage) + '"]', czBodyEl) : null; };
  function czCssPaint() {
    czCss.textContent = 'html.x-czm #czBody > .cz__sec.cz__sec:not([data-sec="' + cssStr(czPage) + '"]) { display: none; }' +
      (czPage !== 'jenis' ? 'html.x-czm #czBase.cz__base { display: none; }' : '');
  }
  // garis progres: tab sebelum langkah aktif ditandai is-past, garis emas tumbuh dari tab pertama sampai langkah aktif
  // No. 204: "animasi pada line/bar saat back dari 5 ke 1 atau beberapa lainnya seharusnya seperti progression bar, individual tutup, tapi
  // satu per satu": lompat beberapa langkah → tiap ruas garis terisi (maju, kiri → kanan) atau tertutup (mundur, kanan → kiri) satu per satu,
  // ruas berikutnya mulai saat ruas sebelumnya selesai. Satu langkah: satu ruas seperti sebelumnya (320 ms).
  var czK = -1, CZ_SEG = 180;
  function czTabsPaint() {
    if (!czTabs) return;
    var k = czSteps().indexOf(czPage), a = czK, bs = $$('[data-tab]', czTabs);
    if (a >= 0 && k >= 0 && a !== k) {
      var n = Math.abs(k - a);
      bs.forEach(function (b, i) {
        var q = k > a ? (i > a && i <= k ? i - a - 1 : -1) : (i > k && i <= a ? a - i : -1);   // urutan ruas yang berubah
        if (q < 0 || n < 2) { b.style.removeProperty('--czw'); b.style.removeProperty('--czd'); b.style.removeProperty('--cze'); return; }
        b.style.setProperty('--czw', q * CZ_SEG + 'ms'); b.style.setProperty('--czd', CZ_SEG + 'ms');
        if (q < n - 1) b.style.setProperty('--cze', 'linear'); else b.style.removeProperty('--cze');   // kecepatan rata seperti progress bar; ruas terakhir melambat
      });
    }
    if (k >= 0) czK = k;
    bs.forEach(function (b, i) {
      var on = b.dataset.tab === czPage;
      b.classList.toggle('is-on', on); b.classList.toggle('is-past', i < k);
      if (on) { if (b.getAttribute('aria-current') !== 'step') b.setAttribute('aria-current', 'step'); } else if (b.hasAttribute('aria-current')) b.removeAttribute('aria-current');
    });
  }
  function czTabScroll() {   // tab aktif selalu terlihat di baris tab (320 px: baris tab bisa digeser)
    var b = czTabs && $('[data-tab].is-on', czTabs); if (!b) return;
    var x = b.offsetLeft - (czTabs.clientWidth - b.offsetWidth) / 2;
    czTabs.scrollTo({ left: Math.max(0, x), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function czStepPaint() { var st = czSteps(); html.classList.toggle('x-czlast', !!st.length && czPage === st[st.length - 1]); }
  function czTo(id) {
    var st = czSteps(); if (st.indexOf(id) < 0) return;
    clearTimeout(czAdvT);
    czPage = id; html.dataset.czp = id;
    czCssPaint(); if (czS) czS.scrollTop = 0;
    czTabsPaint(); czTabScroll(); czStepPaint();
    document.dispatchEvent(new Event('x10:czpage'));   // no. 206: app.js menghitung ulang tampak depan kabinet yang menempel
  }
  // dipanggil app.js sesudah setiap czRender (isi Customize disusun ulang)
  function czAfter() {
    if (!czOn()) return;
    czCssPaint(); czTabsPaint(); czStepPaint();
  }
  // langkah Category: memilih kategori memunculkan Sub-category di bawahnya (tetap di langkah ini); memilih Sub-category
  // membawa ke langkah berikutnya. Kategori tanpa Sub-category: langsung lanjut sesudah kategori dipilih.
  if (czBodyEl) czBodyEl.addEventListener('click', function (e) {
    var nb = e.target.closest('[data-cz-next], [data-cz-back]');
    if (nb) {   // no. 201–202: Back · Next di kanan judul langkah = tab sebelumnya · berikutnya
      if (!czOn()) return;
      var bk = nb.hasAttribute('data-cz-back');
      czTo(bk ? nb.dataset.czBack : nb.dataset.czNext);
      if (e.detail === 0) {   // papan ketik: fokus ikut pindah ke tombol yang sama di langkah baru
        var s2 = '.cz__sec[data-sec="' + cssStr(czPage) + '"] ';
        var f = $(s2 + (bk ? '[data-cz-back]' : '[data-cz-next]'), czBodyEl) || $(s2 + '.cz-nav button', czBodyEl) || $('[data-tab].is-on', czTabs);
        if (f) f.focus({ preventScroll: true });
      }
      return;
    }
    if (!czOn() || czPage !== 'jenis') return;
    var o = e.target.closest('.cz-o[data-v]'), g = o && o.closest('.cz-g');
    if (!g || o.classList.contains('cz-more') || o.closest('[data-pick], [data-lay]')) return;
    var gid = g.dataset.g;
    if (gid !== '_sub' && gid !== '_cat') return;
    clearTimeout(czAdvT);
    czAdvT = setTimeout(function () {   // pilihan terlihat dulu, baru pindah langkah
      if (!czOn() || czPage !== 'jenis') return;
      var sec = czSec();
      if (gid === '_cat' && sec && $('.cz-g[data-g="_sub"]', sec)) return;
      var st = czSteps(), k = st.indexOf('jenis');
      if (k >= 0 && k < st.length - 1) czTo(st[k + 1]);
    }, 320);
  });

  // 8g. Tampak (GPT B.7): pilihan 3/4 · Depan · Samping, kotak kecil di atas tombolnya (pola kotak Tampilan)
  var viewBox = document.createElement('div');
  viewBox.className = 'box xlook xview'; viewBox.id = 'xView'; viewBox.setAttribute('role', 'dialog'); viewBox.setAttribute('aria-label', T('Tampak')); viewBox.setAttribute('aria-hidden', 'true');
  document.body.appendChild(viewBox);
  var VIEWS = [['q', '3/4', -.62], ['f', 'Depan', 0], ['s', 'Samping', -Math.PI / 2]];
  function viewToggle(on) {
    if (on == null) on = !viewBox.classList.contains('is-on');
    if (on) viewBox.innerHTML = '<p class="eyebrow xlook__h">' + T('Tampak') + '</p><div class="seg" role="group" aria-label="' + T('Tampak') + '">' + VIEWS.map(function (v) { return '<button type="button" data-view="' + v[0] + '" aria-pressed="false">' + T(v[1]) + '</button>'; }).join('') + '</div>';
    viewBox.classList.toggle('is-on', on); viewBox.setAttribute('aria-hidden', on ? 'false' : 'true');
    tb('front').setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) { viewToggle.place(); var f = $('button', viewBox); if (f) f.focus({ preventScroll: true }); }
  }
  viewToggle.place = function () {
    var b = tb('front'), r = b.getBoundingClientRect(), w = viewBox.offsetWidth;
    viewBox.style.left = Math.max(12, Math.min(innerWidth - 12 - w, r.left + r.width / 2 - w / 2)) + 'px';
    viewBox.style.top = Math.max(70, tools.getBoundingClientRect().top - viewBox.offsetHeight - 10) + 'px';
  };
  function viewGo(id) {
    var v = VIEWS.filter(function (x) { return x[0] === id; })[0];
    if (v && XW.ok && XW.spinToRad) XW.spinToRad((XW.camYaw ? XW.camYaw() : 0) + v[2]);
  }
  viewBox.addEventListener('click', function (e) {
    var b = e.target.closest('[data-view]'); if (!b) return;
    viewGo(b.dataset.view);
    $$('[data-view]', viewBox).forEach(function (x) { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
  });
  document.addEventListener('pointerdown', function (e) { if (viewBox.classList.contains('is-on') && !viewBox.contains(e.target) && !tb('front').contains(e.target)) viewToggle(false); }, true);
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && viewBox.classList.contains('is-on')) { e.stopImmediatePropagation(); viewToggle(false); tb('front').focus(); } }, true);

  // 8h. Beranda: kartu ringkas (64–72 px) bisa ditekan untuk membuka produk di panggung
  detail.addEventListener('click', function (e) {
    if (!phone() || html.classList.contains('is-panel') || detail.parentNode !== document.body || e.target.closest('a, button')) return;
    var id = X().stageId ? X().stageId() : null;
    if (id) location.hash = id === 'cubix' ? '#/cubix' : '#/p/' + id;
  });
  detail.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && detail.getAttribute('role') === 'link') { e.preventDefault(); detail.click(); } });

  // 8i. susunan ponsel per halaman + bingkai panggung + jeda panggung saat tertutup penuh
  var pvShift = 0;
  function phoneState() {
    var pane = html.dataset.pane || 'home', panelOn = html.classList.contains('is-panel');
    var prod = panelOn && pane === 'koleksi' && pd.classList.contains('is-on');
    return { pane: pane, panelOn: panelOn, prod: prod, full: panelOn && !!FULL[pane] && !prod, cz: panelOn && pane === 'customize' };
  }
  function phoneSync() {
    var on = phone(), s = phoneState(), psel = on && s.prod && pdSel(), pdmWas = html.classList.contains('x-pdm');
    html.classList.toggle('x-full', on && s.full);
    html.classList.toggle('x-pdm', on && s.prod);
    html.classList.toggle('x-pdsel', psel);
    html.classList.toggle('x-czm', on && s.cz);
    pdPhone(on);
    if (on && s.prod && !pdmWas) { pdSc.scrollTop = 0; shLv = 1; }   // produk dibuka: isi mulai dari atas, lembar ukuran Setengah
    shSet(shLv, 'now');   // tinggi jendela = ukuran lembar; di luar halaman produk ponsel: Perbesar mati, tinggi bawaan
    // tab langkah Customize: di bawah navigasi (ponsel), kembali ke dalam panel di laptop
    if (czTabs) {
      if (on && s.cz) { if (czTabs.parentNode !== document.body) document.body.appendChild(czTabs); }
      else if (czTabsHome.parentNode && czTabs.previousSibling !== czTabsHome) czTabsHome.parentNode.insertBefore(czTabs, czTabsHome.nextSibling);
    }
    if (on && s.cz) { if (html.dataset.czp !== czPage) czTo(czPage); else czAfter(); }
    else { if (html.dataset.czp) delete html.dataset.czp; czCss.textContent = ''; html.classList.remove('x-czlast'); }
    var pf = $('#pdFoot'); html.style.setProperty('--pdf-h', (on && s.prod && pf ? pf.offsetHeight : 0) + 'px');
    if (html.classList.contains('x-tools') && !(on && (psel && pvMode === '3d' || s.cz))) toolsSet(false);
    else toolsHost();
    if (on && s.pane === 'profil' && s.panelOn) pfMoreBuild();
    if (on && s.pane === 'koleksi') khPaint();
    // kartu beranda: tautan ke produk
    var homeCard = on && !s.panelOn && detail.parentNode === document.body;
    if (homeCard) { detail.setAttribute('role', 'link'); detail.tabIndex = 0; detail.setAttribute('aria-label', T('Buka produk')); }
    else if (detail.getAttribute('role') === 'link') { detail.removeAttribute('role'); detail.removeAttribute('tabindex'); detail.removeAttribute('aria-label'); }
    stagePause();
    if (on && s.prod && !pdmWas) pdMotion(1);   // no. 213: tab turun dari atas, lembar naik dari bawah
    raf(function () { fitBar(); if (X().insets) X().insets(); });
  }
  // 8j. gerak masuk / keluar halaman produk ponsel. Pemilik 22 Des (no. 213): "seharusnya yang keluar dari bawah ke atas itu hanya
  // yang bawah 950.sold sementara selection, overvew review, muncul dari atas kebawah." Bar + tab turun dari atas, lembar + footer
  // naik dari bawah, bersamaan; panggung terlihat di antaranya. Keluar = jalur yang sama terbalik, lalu halaman berikutnya naik
  // seperti panel ponsel biasa (no. 212: "semua box keluar masuk harus secara visual dilihat natural").
  var MO_IN = { duration: 900, easing: 'cubic-bezier(.22, 1, .36, 1)' }, MO_OUT = { duration: 450, easing: 'cubic-bezier(.65, 0, .35, 1)' };
  var pdMo = [], pdOuts = [], pdLv = null, pnMo = null;
  var moOn = function () { return html.classList.contains('anim') && !mqRed.matches && !!pd.animate; };
  var moOpt = function (o, fill) { return { duration: o.duration, easing: o.easing, fill: fill }; };
  var moKill = function (list) { list.forEach(function (a) { a.oncancel = null; try { a.cancel(); } catch (e) {} }); };
  function pdMoStop() { moKill(pdMo); pdMo = []; moKill(pdOuts); pdOuts = []; }   // juga sisa posisi akhir gerak keluar
  function pdMotion(dir, done) {
    pdMoStop();
    if (pnMo) { try { pnMo.cancel(); } catch (e) {} pnMo = null; }
    if (!moOn() || !tabsEl || tabsEl.parentNode !== pd) { if (done) done(); return; }
    var pr = pd.getBoundingClientRect(), foot = $('#pdFoot'), low = sh.parentNode === pd ? sh : foot;
    var up = -Math.ceil(tabsEl.getBoundingClientRect().bottom - pr.top + 2), dn = Math.ceil(pr.bottom - (low ? low.getBoundingClientRect().top : pr.bottom) + 2);
    var o = dir > 0 ? moOpt(MO_IN, 'backwards') : moOpt(MO_OUT, 'forwards');
    var kf = function (y) { var a = { transform: 'translateY(' + y + 'px)' }, b = { transform: 'translateY(0)' }; return dir > 0 ? [a, b] : [b, a]; };
    [pdBar, tabsEl].forEach(function (el) { if (el) pdMo.push(el.animate(kf(up), o)); });
    [sh.parentNode === pd ? sh : null, foot].forEach(function (el) { if (el) pdMo.push(el.animate(kf(dn), o)); });
    if (pv.parentNode === pd && html.classList.contains('x-pdsel')) $$('.xpv__seg, .xpv__ic', pv).forEach(function (el) {   // ikon di jendela: pudar, tidak bergeser
      pdMo.push(el.animate(dir > 0 ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }],
        dir > 0 ? { duration: 400, delay: 350, easing: 'ease-out', fill: 'backwards' } : { duration: 200, easing: 'ease-in', fill: 'forwards' }));
    });
    if (!done) return;
    // selesai = sinyal finish ATAU cancel ATAU batas waktu (gerak terputus / panel tersembunyi): navigasi tidak pernah tertahan
    var fired = false, tm = 0, fire = function () { if (fired) return; fired = true; clearTimeout(tm); done(); };
    tm = setTimeout(fire, o.duration + 150);
    if (pdMo[0]) { pdMo[0].onfinish = fire; pdMo[0].oncancel = fire; } else fire();
  }
  // dipanggil app.js sebelum meninggalkan halaman produk (Kembali, Esc, pindah halaman): true = gerak keluar berjalan, fn dipanggil sesudahnya
  function pdLeave(fn) {
    if (!phone() || !html.classList.contains('x-pdm') || !moOn()) return false;
    if (pdLv) { pdLv.fn = fn; return true; }   // keluar sedang berjalan: tujuan terakhir yang dipakai
    pdLv = { fn: fn };
    if (html.classList.contains('x-tools')) toolsSet(false);
    var outs = null;
    pdMotion(-1, function () {
      var f = pdLv && pdLv.fn; pdLv = null;
      outs = outs || []; if (pdMo === outs) pdMo = [];   // posisi akhir ditahan sampai susunan berikutnya terpasang
      try { if (f) f(); } finally {
        // gaya dihitung selagi x-pdm masih aktif (transisi v5 mati): lembar produk hilang seketika, panel yang menutup tidak meluncur kosong
        void getComputedStyle(pd).opacity;
        var pn = $('#panel');
        if (pn && pn.classList.contains('is-open') && moOn()) pnMo = pn.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], moOpt(MO_IN, 'backwards'));
        pdOuts = outs;
        raf(function () { raf(function () { if (pdOuts === outs) pdOuts = []; moKill(outs); }); });
      }
    });
    outs = outs || pdMo;
    return true;
  }
  // bingkai panggung ponsel (dipanggil insets() di app.js): {l, r, b, t} atau null bila susunan lama berlaku
  // posisi tata letak (offsetTop), bukan getBoundingClientRect: lembar masih bergeser masuk (transform) saat bingkai dihitung,
  // dan posisi tengah animasi itu sempat dipakai sebagai bingkai tetap (model jatuh ke dasar layar)
  var layTop = function (el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; };
  var toolsIn = function (host) { return html.classList.contains('x-tools') && tools.parentNode === host ? tools.offsetHeight + 8 : 0; };   // bar alat di dalam pratinjau: model tidak tertutup
  function phoneInsets() {
    if (!phone()) return null;
    var s = phoneState(), H = innerHeight;
    if (s.prod) {
      if (!pdSel()) return { l: 0, r: 0, t: Math.round(H * .25), b: Math.round(H * .4) };   // tab lain menutup panggung (dijeda)
      var sc = pd.scrollTop, wt = layTop(pvW);
      pvShift = sc;
      if (XW.scrollShift) XW.scrollShift(sc);
      // tinggi sasaran jendela (gaya inline), bukan tinggi tengah transisi; lembar menimpa 16 px dasar jendela. Penuh: panggung dijeda,
      // bingkai disiapkan untuk ukuran Setengah
      var wh = shLv === 2 ? shDims()[1] : parseFloat(pvW.style.height) || pvW.offsetHeight;
      return { l: 0, r: 0, t: Math.round(wt), b: Math.round(H - wt - wh + SH_OV + toolsIn(pvW)) };
    }
    if (XW.scrollShift && pvShift) { pvShift = 0; XW.scrollShift(0); }
    // Customize: bingkai = di bawah tab langkah sampai dasar pratinjau (posisi tetap; lembar sendiri bertransisi)
    if (s.cz) { var cr = czPv.getBoundingClientRect(); return { l: 0, r: 0, t: Math.round(cr.top + 6), b: Math.round(H - cr.top - czPv.offsetHeight + toolsIn(czPv)) }; }
    if (!s.panelOn) { var dOn = detail.parentNode === document.body && detail.offsetHeight; return { l: 0, r: 0, t: Math.round((dOn ? detail.offsetTop + detail.offsetHeight : 104) + 10), b: Math.round(H - bar.offsetTop + 8) }; }
    return null;
  }
  pd.addEventListener('scroll', function () {
    if (!phone() || !html.classList.contains('x-pdm')) return;
    var sc = pd.scrollTop; if (sc === pvShift) return;
    pvShift = sc; if (XW.scrollShift) XW.scrollShift(sc);
  }, { passive: true });
  new MutationObserver(function () { raf(phoneSync); }).observe(html, { attributes: true, attributeFilter: ['data-pane'] });
  // pratinjau Customize berubah tinggi (Perbesar): bingkai panggung dihitung ulang setelah transisinya selesai
  var panelEl = $('#panel');
  if (panelEl) panelEl.addEventListener('transitionend', function (e) { if (e.target === panelEl && phone() && /top|transform/.test(e.propertyName) && X().insets) X().insets(); });
  czPv.addEventListener('transitionend', function (e) { if (e.target === czPv && phone() && X().insets) X().insets(); });
  new MutationObserver(function () { raf(phoneSync); }).observe(pd, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(function () { if (phone() && html.classList.contains('x-pdm')) { pd.scrollTop = 0; pdSc.scrollTop = 0; } }).observe(pd, { attributes: true, attributeFilter: ['data-pid'] });
  var htmlCls = '';
  new MutationObserver(function () { var c = ['is-panel', 'gw-on'].map(function (k) { return html.classList.contains(k) ? k : ''; }).join(); if (c !== htmlCls) { htmlCls = c; raf(phoneSync); } }).observe(html, { attributes: true, attributeFilter: ['class'] });
  if (mqPhone.addEventListener) mqPhone.addEventListener('change', function () { if (!phone()) { toolsSet(false); html.classList.remove('x-czbig'); bigPaint(czBig, false); } phoneSync();
    if (X().czRender && html.classList.contains('is-panel') && html.dataset.pane === 'customize') X().czRender(true);   // More details terbuka / tertutup ikut lebar
  });
  function pvLabels() {
    setLabel(t3d, T('Alat 3D')); setLabel(czTl, T('Alat 3D'));
    bigPaint(pvBig, html.classList.contains('x-pvbig')); bigPaint(czBig, html.classList.contains('x-czbig'));
  }
  window.addEventListener('xi18n:change', function () {
    pvLabels();
    var al = addEl && $('.xadd__l', addEl); if (al) al.textContent = T('Tambah ke tas');
    $('.xqty__l', qRow).textContent = T('Jumlah');
    $$('[data-pv="photo"]', pv).forEach(function (b) { b.textContent = T('Foto'); });
    $('.xpv__seg', pv).setAttribute('aria-label', T('Tampilan produk'));
  });
  pvLabels();

  /* ====================================================================== mulai */
  paintTools(); place(); fitBar(); navFold(); phoneSync();
  if (X().insets) X().insets();
  setTimeout(paintSoon, 300);
  window.X10UI = { pdLeave: pdLeave, place: place, fitBar: fitBar, barFrom: barFrom, barGlide: barGlide, paintTools: paintTools, navFold: navFold, phoneInsets: phoneInsets, phoneSync: phoneSync,
    czPage: function () { return czOn() ? czPage : null; }, czTo: czTo, czAfter: czAfter, czAll: czAll, advRect: advRect, advPrep: advPrep };
})();
