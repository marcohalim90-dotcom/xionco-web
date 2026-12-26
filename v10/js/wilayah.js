/* ==========================================================================
   Maison XIONCO v10 — Wilayah Indonesia untuk alamat checkout (CO-3, pemilik no. 219, 22 Des; data lengkap no. 227, 24 Des)
   Keputusan 8.4 (V10_CHECKOUT.md): tabel wilayah sendiri + pin peta, tanpa biaya per pencarian.

   prov     38 provinsi (Kemendagri).
   zoneOf() wilayah → zona ongkir di js/pay.js. Jabodetabek = DKI Jakarta + kota/kabupaten Bogor, Depok, Bekasi,
            Tangerang (termasuk Tangerang Selatan) di Jawa Barat & Banten.
   search() mencari kelurahan / desa, kecamatan, kota / kabupaten, provinsi, kode pos.
   near()   wilayah terdekat dari titik GPS.

   DATA LENGKAP (pemilik 24 Des, no. 227: "jalankan dan pasang"): data/wilayah.json, 38 provinsi, 514 kota/kabupaten,
   7.285 kecamatan, 83.762 kelurahan/desa dengan kode pos (Kepmendagri No 300.2.2-2138 Tahun 2025, lewat
   github.com/cahyadsn/wilayah + github.com/cahyadsn/wilayah_kodepos, MIT, (c) 2017-2025 Cahya DSN).
   data/wilayah-titik.json: titik per kelurahan/desa (github.com/sooluh/kodepos, Apache-2.0; 96 % cocok nama,
   sisanya titik tengah kecamatan atau kabupaten). Keduanya dimuat saat kotak alamat pertama kali dipakai
   (± 440 rb + 200 rb terkompres). Dibangun ulang dengan skrip wil-build.mjs (lihat V10_CHECKOUT.md §11.16).
   Bentuk jawaban tetap { kel, kec, kota, prov, zip, lat, lng }.
   ========================================================================== */
(function () {
  'use strict';
  var PROV = ['Aceh', 'Sumatera Utara', 'Sumatera Barat', 'Riau', 'Kepulauan Riau', 'Jambi', 'Sumatera Selatan', 'Kepulauan Bangka Belitung', 'Bengkulu', 'Lampung',
    'DKI Jakarta', 'Jawa Barat', 'Banten', 'Jawa Tengah', 'DI Yogyakarta', 'Jawa Timur',
    'Bali', 'Nusa Tenggara Barat', 'Nusa Tenggara Timur',
    'Kalimantan Barat', 'Kalimantan Tengah', 'Kalimantan Selatan', 'Kalimantan Timur', 'Kalimantan Utara',
    'Sulawesi Utara', 'Gorontalo', 'Sulawesi Tengah', 'Sulawesi Barat', 'Sulawesi Selatan', 'Sulawesi Tenggara',
    'Maluku', 'Maluku Utara', 'Papua', 'Papua Barat', 'Papua Barat Daya', 'Papua Selatan', 'Papua Tengah', 'Papua Pegunungan'];
  var ZONE = {};
  PROV.slice(0, 10).forEach(function (p) { ZONE[p] = 'sumatera'; });
  ZONE['DKI Jakarta'] = 'jabodetabek'; ZONE['Jawa Barat'] = 'jabar'; ZONE['Banten'] = 'jabar';
  ZONE['Jawa Tengah'] = 'jateng'; ZONE['DI Yogyakarta'] = 'jateng'; ZONE['Jawa Timur'] = 'jatim';
  ['Bali', 'Nusa Tenggara Barat', 'Nusa Tenggara Timur'].forEach(function (p) { ZONE[p] = 'bali'; });
  PROV.slice(19, 30).forEach(function (p) { ZONE[p] = 'kalsul'; });
  PROV.slice(30).forEach(function (p) { ZONE[p] = 'timur'; });

  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); };
  var me = document.currentScript && document.currentScript.src;
  var BASE = me ? new URL('../data/', me).href : 'data/';

  // indeks: satu baris per kelurahan/desa (larik sejajar agar ringan di ponsel)
  var D = null;           // { n: nama[], z: kode pos[], c: no. kecamatan[], h: teks cari[], K: [kec, kota, prov][] }
  var PT = null;          // { lat: Float32Array, lng: Float32Array, ok: Uint8Array }
  var loadD = null, loadP = null;

  function getD() {
    if (loadD) return loadD;
    loadD = fetch(BASE + 'wilayah.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
      var n = [], z = [], c = [], h = [], K = [];
      j.p.forEach(function (p) {
        p[1].forEach(function (k) {
          k[1].forEach(function (kc) {
            var ci = K.length, tail = ' ' + norm(kc[0]) + ' ' + norm(k[0]) + ' ' + norm(p[0]);
            K.push([kc[0], k[0], p[0]]);
            kc[2].forEach(function (d) {
              var nm = typeof d === 'string' ? d : d[0], zp = typeof d === 'string' ? kc[1] : d[1];
              n.push(nm); z.push(zp); c.push(ci); h.push(norm(nm) + tail + ' ' + zp);
            });
          });
        });
      });
      D = { n: n, z: z, c: c, h: h, K: K };
      window.XWIL.err = false;
      return D;
    }).catch(function (e) { loadD = null; window.XWIL.err = true; throw e; });
    return loadD;
  }
  function getP() {
    if (loadP) return loadP;
    loadP = fetch(BASE + 'wilayah-titik.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
      var len = j.n, la = new Float32Array(len), lo = new Float32Array(len), ok = new Uint8Array(len), a = 0, b = 0, i;
      for (i = 0; i < len; i++) { a += j.d[2 * i]; b += j.d[2 * i + 1]; la[i] = a / j.q; lo[i] = b / j.q; ok[i] = 1; }
      (j.m || []).forEach(function (x) { ok[x] = 0; });
      PT = { lat: la, lng: lo, ok: ok };
      return PT;
    }).catch(function (e) { loadP = null; throw e; });
    return loadP;
  }
  function row(i) {
    var k = D.K[D.c[i]], r = { kel: D.n[i], kec: k[0], kota: k[1], prov: k[2], zip: D.z[i] };
    if (PT && PT.ok[i]) { r.lat = Math.round(PT.lat[i] * 1e4) / 1e4; r.lng = Math.round(PT.lng[i] * 1e4) / 1e4; }
    return r;
  }

  window.XWIL = {
    mode: 'lengkap',
    err: false,
    prov: PROV,
    ready: function () { return !!D; },
    zoneOf: function (r) {
      if (!r || !r.prov) return null;
      var z = ZONE[r.prov] || null;
      if ((r.prov === 'Jawa Barat' || r.prov === 'Banten') && /\b(bogor|depok|bekasi|tangerang)\b/i.test(r.kota || '')) z = 'jabodetabek';
      return z;
    },
    // mulai unduh sebelum pembeli selesai mengetik (fokus pertama pada kotak cari)
    preload: function () { getD().catch(function () {}); getP().catch(function () {}); },
    search: function (q) {
      var t = norm(q).split(' ').filter(Boolean);
      if (!t.length || norm(q).length < 2) return Promise.resolve([]);
      getP().catch(function () {});
      return getD().then(function () {
        var hit = [], i, j, h, ok, f = t[0], n = D.h.length;
        for (i = 0; i < n; i++) {
          h = D.h[i]; ok = true;
          for (j = 0; j < t.length; j++) if (h.indexOf(t[j]) < 0) { ok = false; break; }
          if (!ok) continue;
          // urutan: nama kelurahan diawali kata pertama, kata di nama kelurahan, kecamatan, lalu sisanya
          var nk = norm(D.n[i]), kk = D.K[D.c[i]], s = nk.indexOf(f) === 0 ? 0 : (' ' + nk).indexOf(' ' + f) >= 0 ? 1 : norm(kk[0]).indexOf(f) === 0 ? 2 : norm(kk[1]).indexOf(f) >= 0 ? 3 : 4;
          if (nk === norm(q)) s = -1;
          // nilai sama: Jabodetabek dulu (wilayah kurir toko), lalu kelurahan yang namanya sama dengan kecamatannya (pusat kecamatan)
          var jb = kk[2] === 'DKI Jakarta' || ((kk[2] === 'Jawa Barat' || kk[2] === 'Banten') && /\b(bogor|depok|bekasi|tangerang)\b/i.test(kk[1])) ? 0 : 1;
          hit.push([s, jb, nk === norm(kk[0]) ? 0 : 1, i]);
          if (hit.length > 4000) break;
        }
        hit.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (D.n[a[3]] < D.n[b[3]] ? -1 : D.n[a[3]] > D.n[b[3]] ? 1 : 0); });
        return hit.slice(0, 8).map(function (x) { return row(x[3]); });
      }, function () { return []; });
    },
    near: function (lat, lng) {
      return Promise.all([getD(), getP()]).then(function () {
        var c = Math.cos(lat * Math.PI / 180), best = [], i, x, y, d2, n = PT.lat.length, lim = (6 / 111) * (6 / 111);
        for (i = 0; i < n; i++) {
          if (!PT.ok[i]) continue;
          x = (PT.lng[i] - lng) * c; y = PT.lat[i] - lat; d2 = x * x + y * y;
          if (d2 < lim) best.push([d2, i]);
        }
        best.sort(function (a, b) { return a[0] - b[0]; });
        return best.slice(0, 6).map(function (b) { return row(b[1]); });
      }, function () { return []; });
    }
  };
})();
