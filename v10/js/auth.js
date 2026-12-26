/* ==========================================================================
   Maison XIONCO v5 — Akun pelanggan (masuk / daftar, alamat, data pemesan)
   Mode 'preview' (sekarang): akun disimpan di perangkat ini — alur & tampilan
   sama dengan versi live, tetapi data diisi pelanggan sendiri.
   Mode 'live' (nanti, perlu server): signIn() mengarah ke OAuth / OTP sungguhan.

   Cara masuk v10 (pemilik no. 223–224, 23 Des; V10_CHECKOUT.md §11.7): sama di seluruh situs.
     whatsapp  — nomor WhatsApp + kode 6 angka (nomor sekaligus terverifikasi)
     google    — nama & email dari Google; nomor WhatsApp ditambahkan lewat kode
     passkey   — sidik jari / wajah di perangkat yang sudah membuatnya
   Email dan Instagram tidak lagi menjadi cara masuk (email tetap boleh diisi di akun untuk struk).
   API: window.XAUTH — user() · signIn(provider, data) · signOut() · update(patch) · known(phone)
        saveAddress(addr) · removeAddress(id) · primary() · passkey.* · deleteAccount()      Event: 'xauth:change'
   ========================================================================== */
(function () {
  'use strict';
  var KEY = 'xv5_account';
  var read = function () { try { var v = localStorage.getItem(KEY); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  var write = function (u) { try { if (u) localStorage.setItem(KEY, JSON.stringify(u)); else localStorage.removeItem(KEY); } catch (e) {} };
  // pratinjau saja: akun yang keluar diingat per nomor di perangkat ini, supaya masuk lagi dengan nomor yang sama memulihkan nama,
  // alamat & pesanannya (member lama). Mode live: akun disimpan server, tidak di perangkat.
  var KEEP = 'xv5_accts';
  var keep = function (u) { try { var n = String(u && u.phone || '').replace(/\D/g, '').replace(/^(62|0)/, ''); if (!n) return; var m = JSON.parse(localStorage.getItem(KEEP) || '{}'); m[n] = u; localStorage.setItem(KEEP, JSON.stringify(m)); } catch (e) {} };
  var kept = function (n) { try { return JSON.parse(localStorage.getItem(KEEP) || '{}')[n] || null; } catch (e) { return null; } };
  var emit = function () { try { window.dispatchEvent(new CustomEvent('xauth:change')); } catch (e) {} };
  var uid = function (p) { return p + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 46656).toString(36).toUpperCase(); };

  var XAUTH = window.XAUTH = {
    mode: 'preview',
    providers: [
      { id: 'whatsapp', label: 'WhatsApp', note: 'Kode masuk dikirim ke WhatsApp Anda', needs: ['name', 'phone'] },
      { id: 'google', label: 'Google', note: 'Nama & email terisi otomatis', needs: ['name', 'email'] },
      { id: 'passkey', label: 'Passkey', note: 'Sidik jari atau wajah di perangkat ini', needs: [] }
    ],
    user: function () { return read(); },
    signIn: function (provider, data, fresh) {
      var u = (!fresh && read()) || { id: uid('U'), created: Date.now(), addresses: [] };
      u.provider = provider;
      ['name', 'email', 'phone'].forEach(function (k) { if (data && data[k]) u[k] = String(data[k]).trim(); });
      delete u.instagram;
      write(u); this.remember(u.phone); emit();
      return Promise.resolve(u);
    },
    /* nomor yang pernah punya akun di perangkat ini (pratinjau). Mode live: GET ke server, dengan batas percobaan supaya
       tidak bisa dipakai menebak nomor orang (V10_CHECKOUT.md §11.12). Hasilnya hanya ajakan masuk, tidak pernah menghalangi tamu. */
    remember: function (phone) {
      var n = this.normPhone(phone); if (!n) return;
      try { var l = JSON.parse(localStorage.getItem('xv5_known') || '[]'); if (l.indexOf(n) < 0) { l.unshift(n); localStorage.setItem('xv5_known', JSON.stringify(l.slice(0, 8))); } } catch (e) {}
    },
    known: function (phone) {
      var n = this.normPhone(phone), u = read(), pk = this.passkey.saved();
      if (!n) return Promise.resolve(false);
      var l = []; try { l = JSON.parse(localStorage.getItem('xv5_known') || '[]'); } catch (e) {}
      return Promise.resolve(l.indexOf(n) >= 0 || !!(u && this.normPhone(u.phone) === n) || !!(pk && pk.user && this.normPhone(pk.user.phone) === n));
    },
    /* v10 checkout (pemilik no. 218, 22 Des: "paksa log-in, atau sign up", tanpa tamu) — masuk / daftar dengan nomor WhatsApp + kode 6 angka.
       Nomor disimpan dalam bentuk +62 812-3456-7890. Mode live: sendCode / verifyCode ke server (kode dikirim lewat template
       WhatsApp; SMS sebagai cadangan). Mode pratinjau: kode belum terkirim sungguhan, 6 angka apa saja diterima. */
    normPhone: function (s) { var d = String(s || '').replace(/\D/g, ''); if (d.indexOf('62') === 0) d = d.slice(2); else if (d.indexOf('0') === 0) d = d.slice(1); return d; },
    phoneOk: function (s) { return /^8\d{7,11}$/.test(this.normPhone(s)); },
    fmtPhone: function (s) { var d = this.normPhone(s); return d ? '+62 ' + d.replace(/^(\d{3})(\d{3,4})(\d{3,5})$/, '$1-$2-$3') : ''; },
    sendCode: function (phone, via) { return Promise.resolve({ ok: true, wait: 60, via: via || 'whatsapp' }); },
    verifyCode: function (phone, code) {
      if (!/^\d{6}$/.test(String(code || ''))) return Promise.resolve({ ok: false, err: 'format' });
      var u = read(), n = this.normPhone(phone), pk = this.passkey.saved();
      // pratinjau: akun yang pernah keluar di perangkat ini dipulihkan dari salinan passkey (live: server mengembalikan akunnya)
      var back = pk && pk.user && this.normPhone(pk.user.phone) === n ? pk.user : this.mode === 'preview' ? kept(n) : null;
      if (back && !u) write(back);
      return Promise.resolve({ ok: true, user: u && this.normPhone(u.phone) === n ? u : back });
    },
    /* Passkey (CO-9): ditawarkan sesudah pesanan pertama; berikutnya masuk dengan sidik jari / wajah.
       Mode live: tantangan & verifikasi di server (WebAuthn). Pratinjau: kunci dibuat di perangkat ini dan akun disalin
       ke xv5_pk supaya bisa dipulihkan sesudah keluar. Tidak tersedia di alamat IP (127.0.0.1): WebAuthn butuh nama domain. */
    passkey: {
      ok: function () { return !!(window.PublicKeyCredential && window.isSecureContext && navigator.credentials && !/^[\d.]+$|^\[/.test(location.hostname)); },
      saved: function () { try { return JSON.parse(localStorage.getItem('xv5_pk') || 'null'); } catch (e) { return null; } },
      create: function () {
        var u = read(); if (!u || !this.ok()) return Promise.reject(new Error('unavailable'));
        var rnd = function (n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
        return navigator.credentials.create({ publicKey: {
          challenge: rnd(32), rp: { name: 'XIONCO', id: location.hostname },
          user: { id: new TextEncoder().encode(u.id), name: u.phone || u.email || u.name, displayName: u.name || 'XIONCO' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' }, timeout: 60000
        } }).then(function (c) {
          var id = btoa(String.fromCharCode.apply(null, new Uint8Array(c.rawId)));
          try { localStorage.setItem('xv5_pk', JSON.stringify({ id: id, user: read() })); } catch (e) {}
          var v = read(); if (v) { v.passkey = true; write(v); emit(); }
          return true;
        });
      },
      get: function () {
        var pk = this.saved(); if (!pk || !this.ok()) return Promise.reject(new Error('unavailable'));
        var raw = Uint8Array.from(atob(pk.id), function (ch) { return ch.charCodeAt(0); }), c = new Uint8Array(32); crypto.getRandomValues(c);
        return navigator.credentials.get({ publicKey: { challenge: c, allowCredentials: [{ type: 'public-key', id: raw }], userVerification: 'preferred', timeout: 60000 } }).then(function () {
          var u = read() || pk.user; u.provider = 'passkey'; write(u); emit(); return u;
        });
      },
      // Profil › Akun: hapus passkey perangkat ini (live: hapus juga kunci publiknya di server)
      remove: function () {
        try { localStorage.removeItem('xv5_pk'); } catch (e) {}
        var v = read(); if (v) { v.passkey = false; write(v); emit(); }
      }
    },
    signOut: function () { if (this.mode === 'preview') keep(read()); write(null); emit(); },
    /* no. 230 (Profil › Data saya, UU 27/2022 PDP): hapus akun. Pratinjau: akun, ingatan nomor & passkey akun ini di perangkat ini dihapus.
       Mode live: permintaan dikirim ke server (tim IT); catatan transaksi yang wajib disimpan menurut aturan pajak tetap di toko. */
    deleteAccount: function () {
      var u = read(); if (!u) return Promise.resolve(false);
      if (this.mode !== 'preview') return Promise.resolve(false);
      var n = String(u.phone || '').replace(/\D/g, '').replace(/^(62|0)/, '');
      try { var m = JSON.parse(localStorage.getItem(KEEP) || '{}'); if (n && m[n]) { delete m[n]; localStorage.setItem(KEEP, JSON.stringify(m)); } } catch (e) {}
      try { var l = JSON.parse(localStorage.getItem('xv5_known') || '[]').filter(function (x) { return x !== n; }); localStorage.setItem('xv5_known', JSON.stringify(l)); } catch (e) {}
      try { var pk = JSON.parse(localStorage.getItem('xv5_pk') || 'null'); if (pk && pk.user && pk.user.id === u.id) localStorage.removeItem('xv5_pk'); } catch (e) {}
      write(null); emit(); return Promise.resolve(true);
    },
    update: function (patch) { var u = read(); if (!u) return null; for (var k in patch) u[k] = patch[k]; write(u); emit(); return u; },
    primary: function () { var u = read(); if (!u || !u.addresses || !u.addresses.length) return null; return u.addresses.filter(function (a) { return a.primary; })[0] || u.addresses[0]; },
    saveAddress: function (a) {
      var u = read(); if (!u) return null;
      u.addresses = u.addresses || [];
      if (!a.id) a.id = uid('A');
      var i = u.addresses.findIndex(function (x) { return x.id === a.id; });
      if (a.primary || !u.addresses.length) u.addresses.forEach(function (x) { x.primary = false; }), a.primary = true;
      if (i >= 0) u.addresses[i] = a; else u.addresses.unshift(a);
      write(u); emit(); return a;
    },
    removeAddress: function (id) {
      var u = read(); if (!u) return;
      u.addresses = (u.addresses || []).filter(function (x) { return x.id !== id; });
      if (u.addresses.length && !u.addresses.some(function (x) { return x.primary; })) u.addresses[0].primary = true;
      write(u); emit();
    }
  };
})();
