/* ==========================================================================
   Maison XIONCO v5 — Panggung 3D (Three.js r147)
   Satu panggung di tengah layar. Yang berdiri di atasnya bisa berganti:
   • cubix   — sofa modular CUBIX prosedural (bisa dirancang di Atelier)
   • product — foto produk xionco.com yang latarnya dihapus di browser (CORS
               diizinkan oleh xionco.com) lalu berdiri sebagai objek di panggung
   • model   — model 3D asli (GLB) bila item punya model.glb; bisa diputar
   • art     — karya galeri dalam bingkai tipis
   • map     — peta manik emas Pulau Jawa (manufaktur)
   Kamera selalu membingkai objek di ruang kosong antara panel kiri & kanan.
   API: window.XW
   ========================================================================== */
(function () {
  'use strict';
  var T = window.THREE, G = window.gsap, XV = window.XV;
  var XW = window.XW = { ok: false, labels: {} };
  if (!T) return;

  var col = function (h) { return new T.Color(h).convertSRGBToLinear(); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var tw = function (target, vars) {
    if (G && !XW.reduced && vars.duration !== 0) return G.to(target, vars);
    Object.keys(vars).forEach(function (k) { if (k in target) target[k] = vars[k]; });
    if (vars.onUpdate) vars.onUpdate();
    if (vars.onComplete) vars.onComplete();
    return null;
  };

  var canvas, renderer, scene, camera, controls;
  var W = 1, H = 1, MOBILE = false, last = 0, frame = 0, dtAvg = 16, slow = 0, clock = 0;
  var mats = {}, L = {}, O = {};
  var st = { room: 'home', kind: 'cubix', drag: false, spin: 0, spinV: 0, lastDrag: -1e9, map: 0, mapT: 0, zoom: 1, zoomC: 1, off: false, orbitMoved: false, recenter: false, cam: false, camYaw: 0, camPitch: 0, camYawT: 0, camPitchT: 0, px: 0, py: 0, pxC: 0, pyC: 0 };   // px/py: geser tampilan (klik tengah)
  var view = { tx: 0, ty: .42, tz: 0, dist: 6.4, yaw: -.3, pitch: .17, fov: 30 };
  var inset = { l: 0, r: 0, b: 0, t: 0, x: 0, y: 0, s: 0 };   // v10: s = geser gulir (px) jendela pratinjau ponsel, tanpa bingkai ulang
  var mouse = { x: 0, y: 0, sx: 0, sy: 0 };

  /* ---------------------------------------------------------------- tekstur */
  var rnd = (function () { var s = 11; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
  function canvasTex(w, h, draw, repeat) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }
  function weave(g, w, h) {
    g.fillStyle = '#c9c4bd'; g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 2) { g.fillStyle = 'rgba(70,64,58,' + (0.09 + rnd() * .1) + ')'; g.fillRect(0, y, w, 1); }
    for (var x = 0; x < w; x += 2) { g.fillStyle = 'rgba(255,248,236,' + (0.03 + rnd() * .05) + ')'; g.fillRect(x, 0, 1, h); }
    for (var i = 0; i < 2200; i++) { g.fillStyle = 'rgba(60,54,48,' + rnd() * .12 + ')'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1); }
  }
  function grain(base, dark) {
    return function (g, w, h) {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 160; i++) {
        var y = rnd() * h; g.strokeStyle = dark.replace('A', (.03 + rnd() * .09).toFixed(3)); g.lineWidth = .6 + rnd() * 1.8;
        g.beginPath(); g.moveTo(0, y);
        for (var x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .012 + i) * (2 + rnd() * 3));
        g.stroke();
      }
    };
  }
  /* tema: gelap (bawaan) & terang (ivory hangat — tanpa putih murni) */
  var THEMES = {
    dark: { bg: '#0f0c0a', floor: '#17130f', disc: '#1c1814', wall: ['#0b0907', '#1a1511', '#14100d'], hemiG: '#140f0b', halo: 1, exp: 1, env: 1 },
    light: { bg: '#e4ddd1', floor: '#d3cabb', disc: '#c8bead', wall: ['#ebe5db', '#e0d8cb', '#d2c9b9'], hemiG: '#7d705f', halo: .3, exp: 1.12, env: 1.35 }
  };
  var themeName = 'dark', theme = { halo: 1, exp: 1, env: 1 };
  function backdrop(g, w, h) {
    var c = THEMES[themeName].wall, gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, c[0]); gr.addColorStop(.55, c[1]); gr.addColorStop(1, c[2]);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  function radial(stops) {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    return new T.CanvasTexture(c);
  }
  function shadowed(m) { m.castShadow = true; m.receiveShadow = true; return m; }

  /* ---------------------------------------------------------------- ruang minimal */
  function buildRoom() {
    mats.floor = softFloor(new T.MeshStandardMaterial({ color: col('#17130f'), roughness: .38, metalness: 0, envMapIntensity: .22 }));
    var floor = new T.Mesh(new T.CircleGeometry(60, 96), mats.floor);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor); O.floor = floor;
    var wall = O.wall = new T.Mesh(new T.CylinderGeometry(36, 36, 34, 160, 1, true), new T.MeshBasicMaterial({ map: canvasTex(16, 512, backdrop), side: T.BackSide, toneMapped: false }));
    wall.position.y = 17; scene.add(wall);   // 27 Okt (pemilik): latar lebih besar — jari-jari 15 → 36 m, kamera tidak keluar ruang saat zoom out penuh
    // cahaya hangat lembut di belakang panggung
    // tekstur halo memudar ke bawah → tidak ada garis tajam di tempat bidang halo memotong lantai
    var haloTex = radial([[0, 'rgba(201,160,108,.34)'], [.45, 'rgba(150,110,70,.1)'], [1, 'rgba(0,0,0,0)']]), hc = haloTex.image, hg = hc.getContext('2d'), hf = hg.createLinearGradient(0, hc.height, 0, 0);
    hf.addColorStop(0, 'rgba(0,0,0,0)'); hf.addColorStop(.42, 'rgba(0,0,0,1)'); hf.addColorStop(1, 'rgba(0,0,0,1)');
    hg.globalCompositeOperation = 'destination-in'; hg.fillStyle = hf; hg.fillRect(0, 0, hc.width, hc.height); haloTex.needsUpdate = true;
    O.halo = new T.Mesh(new T.PlaneGeometry(14, 9), new T.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, toneMapped: false }));
    O.halo.position.set(0, 2.6, -9.5); scene.add(O.halo);
    // panggung bundar rendah + garis champagne
    O.plinth = new T.Group();
    var disc = O.disc = shadowed(new T.Mesh(new T.CylinderGeometry(1, 1.02, .06, 128), softFloor(new T.MeshStandardMaterial({ color: col('#1c1814'), roughness: .5, metalness: .1, envMapIntensity: .3 }))));
    disc.position.y = .03; O.plinth.add(disc);
    var rim = new T.Mesh(new T.TorusGeometry(1.004, .002, 8, 256), new T.MeshStandardMaterial({ color: col('#c4a674'), metalness: 1, roughness: .3, envMapIntensity: 1.2 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = .061; O.plinth.add(rim); O.rim = rim;
    /* C138 (pemilik, 18 Nov: "garis outline kuning pada panggung harusnya lebih tipis"): podium diskala 1–3,4× di x/z, dulu tabung
       garis ikut melebar (1–2,4 cm). Lingkaran tetap ikut ukuran podium, tetapi tebal tabung dikembalikan ke ukuran aslinya
       (2 mm jari-jari = garis 4 mm) di vertex shader: posisi = arah radial × R + (offset tabung ÷ skala podium). */
    var rimU = { uS: { value: 2 } };
    rim.material.onBeforeCompile = function (sh) {
      sh.uniforms.uS = rimU.uS;
      sh.vertexShader = 'uniform float uS;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position); vec2 rdir = normalize(position.xy); transformed.xy = rdir * 1.004 + (position.xy - rdir * 1.004) / max(uS, .001);');
    };
    rim.onBeforeRender = function () { rimU.uS.value = O.plinth.scale.x; };
    rim.material.emissive.copy(col('#c4a674')); rim.material.emissiveIntensity = .35;   // C136.4: garis champagne podium sedikit menyala
    /* C136.4 (pemilik, 18 Nov) glow panggung: pendar emas lembut di lantai tepat di luar tepi podium — bidang additive, bukan lampu,
       jadi warna produk (kalibrasi WB C106) tidak berubah. Ikut skala podium; redup di tema terang (theme.halo). */
    O.plGlow = new T.Mesh(new T.PlaneGeometry(2.56, 2.56), new T.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,0)'], [.76, 'rgba(0,0,0,0)'], [.79, 'rgba(222,192,140,.55)'], [.86, 'rgba(222,192,140,.16)'], [1, 'rgba(0,0,0,0)']]), transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    O.plGlow.rotation.x = -Math.PI / 2; O.plGlow.position.y = .003; O.plGlow.renderOrder = 1; O.plinth.add(O.plGlow);
    O.plinth.scale.set(2, 1, 2);
    scene.add(O.plinth);
    O.blobTex = radial([[0, 'rgba(0,0,0,.75)'], [.5, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]);
    buildHorizon(); buildStudio(); buildClassic(); buildGrid();
  }
  /* ---------------------------------------------------------------- background: Default & Studio
     Default = ruang gelap/terang dengan dinding melingkar; horizon dilunakkan: lantai memudar ke warna
     dinding mendekati dinding + kabut tipis di kaki dinding (tidak ada garis patah).
     Studio  = cyclorama studio foto: lantai melengkung mulus menjadi dinding (tanpa horizon). */
  var bgName = 'default';
  var STUDIO = { dark: '#57524c', light: '#f2f0ec' };
  function fadeTex(radial) {
    var c = document.createElement('canvas'), n = 512; c.width = radial ? n : 4; c.height = n;
    var g = c.getContext('2d'), gr;
    if (radial) { gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.3, 'rgba(255,255,255,0)'); gr.addColorStop(.62, 'rgba(255,255,255,.55)'); gr.addColorStop(.84, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); }
    else { gr = g.createLinearGradient(0, n, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.8)'); gr.addColorStop(.6, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, c.width, n);
    return new T.CanvasTexture(c);
  }
  function buildHorizon() {
    var wc = col(THEMES[themeName].wall[2]);
    // lantai → warna dinding (cincin transparan di lantai, mulai r ±7,6 m)
    O.hzFloor = new T.Mesh(new T.CircleGeometry(36.5, 160), new T.MeshBasicMaterial({ color: wc, map: fadeTex(true), transparent: true, depthWrite: false, toneMapped: false }));
    O.hzFloor.rotation.x = -Math.PI / 2; O.hzFloor.position.y = .004; O.hzFloor.renderOrder = -1; O.hzFloor.userData.noPick = true; scene.add(O.hzFloor);
    // kabut di kaki dinding: pita melingkar yang memudar ke atas
    O.hzBand = new T.Mesh(new T.CylinderGeometry(35.8, 35.8, 8, 160, 1, true), new T.MeshBasicMaterial({ color: wc, map: fadeTex(false), transparent: true, depthWrite: false, side: T.BackSide, toneMapped: false }));
    O.hzBand.position.y = 4; O.hzBand.userData.noPick = true; scene.add(O.hzBand);
  }
  function buildStudio() {
    // profil: lantai datar → lengkung (r 2,6 m) → dinding tegak; diputar 360° jadi mangkuk mulus
    var R = 34, cv = 6, Hh = 28, pts = [   // 27 Okt (pemilik): latar lebih besar (dulu R 11 m → tepi mangkuk terlihat saat zoom out)
     new T.Vector2(0, 0), new T.Vector2(R - cv, 0)];
    for (var i = 1; i <= 16; i++) { var a = i / 16 * Math.PI / 2; pts.push(new T.Vector2(R - cv + Math.sin(a) * cv, cv - Math.cos(a) * cv)); }
    pts.push(new T.Vector2(R, Hh));
    var geo = new T.LatheGeometry(pts, 160);
    O.studio = new T.Mesh(geo, softFloor(new T.MeshStandardMaterial({ color: col(STUDIO[themeName]), roughness: .92, metalness: 0, side: T.BackSide, envMapIntensity: .35 })));
    O.studio.receiveShadow = true; O.studio.visible = false; O.studio.userData.noPick = true; scene.add(O.studio);
  }
  /* 31 Okt (C81, pemilik): Classic = latar foto produk klasik — dinding hitam, lantai abu muda yang paling terang di kaki kamera
     dan meredup ke belakang objek sampai hitam di cakrawala (tanpa garis). Mangkuk mulus seperti Studio; gradasi dihitung per piksel
     dari posisi kamera (uCam) sehingga tetap benar saat diputar. Tetap menerima bayangan (PCSS lantai). Sama di tema gelap & terang. */
  var CLASSIC = { hi: '#c0c8d2', lo: '#07080b' };   // sedikit dingin: menetralkan cahaya panggung yang hangat (diukur: bawah layar ±178,177,178)
  function buildClassic() {
    var R = 34, cv = 6, Hh = 28, pts = [], i;
    for (i = 0; i <= 56; i++) pts.push(new T.Vector2((R - cv) * i / 56, 0));   // lantai rapat → gradasi halus
    for (i = 1; i <= 16; i++) { var a = i / 16 * Math.PI / 2; pts.push(new T.Vector2(R - cv + Math.sin(a) * cv, cv - Math.cos(a) * cv)); }
    pts.push(new T.Vector2(R, Hh));
    var m = softFloor(new T.MeshStandardMaterial({ color: 0xffffff, roughness: .9, metalness: 0, side: T.BackSide, envMapIntensity: .3, fog: false }));
    var U = { uCam: { value: new T.Vector2(0, 5) }, uHi: { value: col(CLASSIC.hi) }, uLo: { value: col(CLASSIC.lo) }, uKd: { value: .45 }, uKe: { value: .42 } };
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vCW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vCW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform vec2 uCam; uniform vec3 uHi; uniform vec3 uLo; uniform float uKd; uniform float uKe; varying vec3 vCW;\n' + sh.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n float cL = max(length(uCam), 2.5), cD = distance(vCW.xz, uCam);\n' +
        ' float cG = (1.0 - smoothstep(.1 * cL, 1.7 * cL, cD)) * (1.0 - smoothstep(.02, 2.5, vCW.y));\n' +
        ' vec3 cC = mix(uLo, uHi, cG * cG * (3.0 - 2.0 * cG)); diffuseColor.rgb *= cC * uKd;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += cC * uKe;');   // separuh cahaya sendiri → abu netral, tidak ikut warna lampu panggung
    };
    O.classic = new T.Mesh(new T.LatheGeometry(pts, 160), m); O.classic.userData.cU = U;
    O.classic.receiveShadow = true; O.classic.visible = false; O.classic.userData.noPick = true; scene.add(O.classic);
  }
  /* Garis = jaring garis halus di lantai & dinding (warna pilihan) · Neon = jaring bercahaya digital
     (warna pilihan) + halo & garis podium ikut menyala. Garis dibuat di shader (anti-alias fwidth). */
  var GRIDV = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  /* 26 Okt (pemilik): garis muncul ditarik SATU PER SATU dengan jeda per garis, dan ditarik mundur saat latar diganti.
     uT 0 → 1 = progres gambar. Urutan tetap (aturan pemilik): lantai — garis memanjang ke belakang dari kiri → kanan,
     lalu garis melintang dari depan → belakang (bawah → atas di layar), masing-masing ditarik dari kiri / depan;
     tembok — garis tegak kiri → kanan ditarik dari BAWAH → ATAS, lalu garis datar dari bawah → atas ditarik kiri → kanan.
     Arah kiri/kanan mengikuti kamera (uRt / uFw dibulatkan ke sumbu grid, uA0 = arah pandang di tembok). */
  var GRIDF = 'uniform vec3 uC; uniform float uOp, uGlow, uWall, uT, uA0; uniform vec2 uRt, uFw; varying vec3 vW;\n' +
    'float l1(float c, float w) { float q = abs(fract(c - 0.5) - 0.5) / fwidth(c); return 1.0 - min(q / w, 1.0); }\n' +
    'float fam(float c) { float a = l1(c / 0.5, 1.0) * 0.28 + l1(c / 2.5, 1.4) * 0.75; if (uGlow > 0.5) a += l1(c / 2.5, 7.0) * 0.22 + l1(c / 0.5, 4.0) * 0.06; return a; }\n' +
    'float pen(float k, float u, float s0, float s1) { float t = clamp((uT - s0) / (s1 - s0), 0.0, 1.0), g = clamp((t - k * 0.6) / 0.4, 0.0, 1.0); g = 1.0 - pow(1.0 - g, 3.0); return 1.0 - smoothstep(g * 1.02 - 0.03, g * 1.02, u); }\n' +
    'float rel(float a) { return mod(a - uA0 + 3.14159265, 6.2831853) - 3.14159265; }\n' +
    'void main() {\n' +
    ' float a;\n' +
    ' if (uWall > 0.5) {\n' +
    '  float ang = atan(vW.z, vW.x), px = ang * 14.8, fade = smoothstep(10.0, 0.5, vW.y) * smoothstep(-0.2, 0.6, vW.y);\n' +
    '  float kV = clamp((rel(floor(px / 0.5 + 0.5) * 0.5 / 14.8) + 1.5) / 3.0, 0.0, 1.0), kH = clamp(floor(vW.y / 0.5 + 0.5) * 0.5 / 9.0, 0.0, 1.0);\n' +
    '  a = max(fam(px) * pen(kV, clamp(vW.y / 9.0, 0.0, 1.0), 0.0, 0.62), fam(vW.y) * pen(kH, clamp((rel(ang) + 1.5) / 3.0, 0.0, 1.0), 0.38, 1.0)) * fade;\n' +
    ' } else {\n' +
    '  vec2 v = vec2(dot(vW.xz, uRt), dot(vW.xz, uFw));\n' +
    '  float fade = 1.0 - smoothstep(4.0, 14.5, length(vW.xz)), cx = floor(v.x / 0.5 + 0.5) * 0.5, cy = floor(v.y / 0.5 + 0.5) * 0.5;\n' +
    '  a = max(fam(v.x) * pen(clamp((cx + 7.0) / 14.0, 0.0, 1.0), clamp((6.0 - v.y) / 20.0, 0.0, 1.0), 0.0, 0.62), fam(v.y) * pen(clamp((6.0 - cy) / 20.0, 0.0, 1.0), clamp((v.x + 9.0) / 18.0, 0.0, 1.0), 0.38, 1.0)) * fade;\n' +
    ' }\n' +
    ' gl_FragColor = vec4(uC * (1.0 + uGlow * 0.8), a * uOp);\n' +
    '}';
  function gridMat(wall) {
    return new T.ShaderMaterial({ uniforms: { uC: { value: col('#bfa274') }, uOp: { value: .5 }, uGlow: { value: 0 }, uWall: { value: wall ? 1 : 0 }, uT: { value: 1 }, uA0: { value: -Math.PI / 2 }, uRt: { value: new T.Vector2(1, 0) }, uFw: { value: new T.Vector2(0, 1) } }, vertexShader: GRIDV, fragmentShader: GRIDF,
      extensions: { derivatives: true }, transparent: true, depthWrite: false, toneMapped: false, side: wall ? T.BackSide : T.FrontSide });
  }
  function buildGrid() {
    O.gridFloor = new T.Mesh(new T.CircleGeometry(15, 96), gridMat(false));
    O.gridFloor.rotation.x = -Math.PI / 2; O.gridFloor.position.y = .006; O.gridFloor.renderOrder = 0;
    O.gridWall = new T.Mesh(new T.CylinderGeometry(14.7, 14.7, 12, 128, 1, true), gridMat(true)); O.gridWall.position.y = 6;
    [O.gridFloor, O.gridWall].forEach(function (m) { m.visible = false; m.userData.noPick = true; scene.add(m); });
  }
  var bgHex = '#22e1ff';
  function gridLook(d) {
    var on = bgName === 'grid' || bgName === 'neon', neon = bgName === 'neon', light = themeName === 'light';
    var c = col(bgName === 'grid' && !bgHex ? '#bfa274' : bgHex);
    [O.gridFloor, O.gridWall].forEach(function (m) {
      if (!m) return; m.visible = on;
      var u = m.material.uniforms; u.uGlow.value = neon ? 1 : 0;
      m.material.blending = neon && !light ? T.AdditiveBlending : T.NormalBlending; m.material.needsUpdate = true;
      tw(u.uC.value, { r: c.r, g: c.g, b: c.b, duration: d == null ? .5 : d });
      u.uOp.value = neon ? (light ? .85 : 1) : (light ? .55 : .42);
    });
    // neon: halo & garis podium ikut warna
    if (O.halo) { var hc = neon ? c.clone().multiplyScalar(1.6) : new T.Color(1, 1, 1); tw(O.halo.material.color, { r: hc.r, g: hc.g, b: hc.b, duration: .5 }); }
    if (O.rim) { O.rim.material.emissive.copy(neon ? c : col('#c4a674')); O.rim.material.emissiveIntensity = neon ? 1.2 : .35; }   // C136.4: champagne menyala lembut (dulu hitam)
    if (O.plGlow) O.plGlow.material.color.copy(neon ? c : new T.Color(1, 1, 1));
  }
  function horizonColor(d) {
    var wc = col(THEMES[themeName].wall[2]);
    [O.hzFloor, O.hzBand].forEach(function (m) { if (m) tw(m.material.color, { r: wc.r, g: wc.g, b: wc.b, duration: d == null ? 1.2 : d }); });
    if (O.studio) { var sc = col(STUDIO[themeName]); tw(O.studio.material.color, { r: sc.r, g: sc.g, b: sc.b, duration: d == null ? 1.2 : d }); }
  }
  /* 26 Okt (pemilik, no. 47): garis latar ditarik keluar SATU PER SATU (lantai dulu kiri → kanan & depan → belakang,
     lalu tembok dari BAWAH → ATAS) dan ditarik mundur dengan urutan terbalik saat latar diganti. Pergantian lain langsung. */
  var BGQ = { id: 0 }, gdir = new T.Vector3();
  function seqTo(obj, vars, cb) { if (G) G.killTweensOf(obj); return tw(obj, Object.assign({}, vars, cb ? { onComplete: cb } : {})); }
  function lined(b) { return b === 'grid' || b === 'neon'; }
  function gridAim() {
    camera.getWorldDirection(gdir);
    var f = Math.abs(gdir.x) > Math.abs(gdir.z) ? [Math.sign(gdir.x), 0] : [0, Math.sign(gdir.z) || -1];   // arah pandang dibulatkan ke sumbu grid
    [O.gridFloor, O.gridWall].forEach(function (m) { var u = m.material.uniforms; u.uFw.value.set(-f[0], -f[1]); u.uRt.value.set(-f[1], f[0]); u.uA0.value = Math.atan2(gdir.z, gdir.x); });
  }
  function gridPen(on, cb) {
    var f = O.gridFloor.material.uniforms.uT, w = O.gridWall.material.uniforms.uT;
    gridAim();
    if (on) { seqTo(f, { value: 1, duration: 1.1, ease: 'none' }); seqTo(w, { value: 1, duration: 1.1, delay: .45, ease: 'none' }, cb); }   // lantai dulu, lalu tembok (bawah → atas)
    else { seqTo(w, { value: 0, duration: .6, ease: 'none' }); seqTo(f, { value: 0, duration: .6, delay: .25, ease: 'none' }, cb); }   // menutup terbalik: tembok dulu, lalu lantai
  }
  function bgApply(nb, later) {
    bgName = nb;
    [O.gridFloor, O.gridWall].forEach(function (m) { if (!m) return; if (G) G.killTweensOf(m.material.uniforms.uT); m.material.uniforms.uT.value = lined(nb) && !later ? 1 : 0; });
    gridLook();
    var st0 = bgName === 'studio' || bgName === 'classic';
    if (O.studio) O.studio.visible = bgName === 'studio';
    if (O.classic) O.classic.visible = bgName === 'classic';
    [O.wall, O.halo, O.hzFloor, O.hzBand].forEach(function (m) { if (m) m.visible = !st0; });
    if (mats.floor && O.floor) O.floor.visible = !st0;
    if (O.plinth) O.plinth.visible = st.kind !== 'room';   // 27 Okt: podium mengikuti klik kanan › Podium di semua latar (dulu Studio selalu tanpa podium)
    floorLift(0);
  }
  XW.setBackground = function (name, hex) {
    var nb = /^(studio|classic|grid|neon)$/.test(name) ? name : 'default', ob = bgName, my = ++BGQ.id;
    if (hex) bgHex = hex;
    if (nb === ob) { gridLook(); return; }
    if (!G || XW.reduced || frame < 30) { bgApply(nb); return; }   // awal / gerak dikurangi: langsung
    var next = function () { if (my !== BGQ.id) return; bgApply(nb, true); if (lined(nb)) gridPen(true); };
    if (lined(ob)) gridPen(false, next); else next();
  };
  XW.background = function () { return bgName; };
  XW.setBackgroundColor = function (hex) { bgHex = hex; gridLook(); };

  /* ---------------------------------------------------------------- CUBIX */
  var S = (XV && XV.STUDIO) || { seatW: 72, armW: 16, depth: 86, height: 74, fabrics: [{ id: 'fb03', color: '#c7bba7', type: 'fabric' }] };
  var SW = S.seatW / 100, AW = S.armW / 100, D = S.depth / 100, HH = S.height / 100, PL = .075, LIFT = .06;
  var sofa, slots = {}, cfg = { seats: 3, arms: true, ottoman: false, fabric: 'fb03', base: 'walnut' };
  var BASES = {
    oak: { color: '#9c7650', metal: 0, rough: .55, wood: true }, walnut: { color: '#5b3e2b', metal: 0, rough: .5, wood: true },
    steel: { color: '#1d1c1b', metal: .9, rough: .32 }, brass: { color: '#b8924f', metal: 1, rough: .26 }
  };
  function rbox(w, h, d, r, seg) { return T.RoundedBoxGeometry ? new T.RoundedBoxGeometry(w, h, d, seg || 5, r) : new T.BoxGeometry(w, h, d); }
  // UV kotak dalam meter (seperti uvBox di maker.js) → tekstur kain/kayu asli berskala nyata
  function uvMetric(geo) {
    var p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv; if (!p || !n || !uv) return geo;
    geo.computeBoundingBox();
    var bb = geo.boundingBox, ex = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z], P = p.array, N = n.array, U = uv.array;
    for (var i = 0, j = 0; i < P.length; i += 3, j += 2) {
      var ax = Math.abs(N[i]), ay = Math.abs(N[i + 1]), az = Math.abs(N[i + 2]), a = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2, b = (a + 1) % 3, c = (a + 2) % 3;
      if (ex[c] > ex[b]) { var t = b; b = c; c = t; }
      U[j] = P[i + b]; U[j + 1] = P[i + c];
    }
    uv.needsUpdate = true; return geo;
  }
  function part(g, geo, mat, x, y, z) { var m = shadowed(new T.Mesh(uvMetric(geo), mat)); m.position.set(x, y, z); g.add(m); return m; }
  function makeSeat() {
    var g = new T.Group();
    part(g, rbox(SW - .02, PL, D - .06, .008, 2), mats.base, 0, PL / 2, 0);
    part(g, rbox(SW, .2, D, .03, 4), mats.fabric, 0, PL + .1, 0);
    part(g, rbox(SW - .03, .14, D - .22, .06, 5), mats.fabric, 0, PL + .27, .09);
    part(g, rbox(SW, .5, .1, .03, 4), mats.fabric, 0, HH - .25, -D / 2 + .05);
    part(g, rbox(SW - .035, .34, .19, .07, 5), mats.fabric, 0, HH - .21, -D / 2 + .17).rotation.x = -.11;
    return g;
  }
  function makeArm() {
    var g = new T.Group();
    part(g, rbox(AW - .02, PL, D - .06, .008, 2), mats.base, 0, PL / 2, 0);
    part(g, rbox(AW, .58, D, .045, 5), mats.fabric, 0, PL + .29, 0);
    return g;
  }
  function makeOttoman() {
    var g = new T.Group();
    part(g, rbox(SW - .02, PL, SW - .02, .008, 2), mats.base, 0, PL / 2, 0);
    part(g, rbox(SW, .34, SW, .06, 5), mats.fabric, 0, PL + .17, 0);
    return g;
  }
  function targets(c) {
    var t = {}, total = c.seats * SW + (c.arms ? 2 * AW : 0), x = -total / 2;
    if (c.arms) { t.armL = { x: x + AW / 2, z: 0 }; x += AW; }
    for (var i = 0; i < c.seats; i++) { t['seat' + i] = { x: x + SW / 2, z: 0 }; x += SW; }
    if (c.arms) t.armR = { x: x + AW / 2, z: 0 };
    if (c.ottoman) t.ottoman = { x: total / 2 - (c.arms ? AW : 0) - SW / 2, z: D / 2 + .3 + SW / 2 };
    return t;
  }
  function cubixBounds() {
    var total = cfg.seats * SW + (cfg.arms ? 2 * AW : 0);
    return { w: total, h: HH, d: D + (cfg.ottoman ? SW + .3 : 0) };
  }
  function fabricOf(c) { return (S.fabrics || []).filter(function (x) { return x.id === c.fabric; })[0] || S.fabrics[0]; }
  /* tekstur asli CUBIX (js/texlib.js): kain Vienna / kulit, kayu walnut / oak, logam brushed.
     Selama memuat (atau file://) tetap kanvas prosedural O.weave / O.wood. */
  var CTX = {};
  function cubixTex(name) {
    if (!window.XTEX || !XTEX.ok) return null;
    if (CTX[name] === undefined) { CTX[name] = null; XTEX.load(name).then(function (t) { CTX[name] = t; cubixMaps(); }, function () {}); }
    return CTX[name];
  }
  function cubixMaps() {
    var f = fabricOf(cfg), b = BASES[cfg.base] || BASES.oak, leather = f.type === 'leather', fm = mats.fabric, bm = mats.base;
    var ft = cubixTex(leather ? 'leather-fine' : 'fabric-woven'), bt = cubixTex(b.wood ? (cfg.base === 'walnut' ? 'wood-walnut' : 'wood-oak') : 'metal-brushed');
    fm.map = leather ? null : ft ? ft.map : O.weave; fm.bumpMap = leather || ft ? null : O.weave;
    fm.normalMap = ft ? ft.normalMap : null; fm.roughnessMap = ft ? ft.roughnessMap : null;
    fm.normalScale.set(leather ? .5 : .85, leather ? .5 : .85); fm.roughness = (leather ? .4 : .92) / (ft ? .8 : 1);
    bm.map = b.wood ? (bt ? bt.map : O.wood) : null; bm.normalMap = bt ? bt.normalMap : null; bm.roughnessMap = bt ? bt.roughnessMap : null;
    bm.normalScale.set(b.wood ? .4 : .3, b.wood ? .4 : .3); bm.roughness = b.rough / (bt ? .8 : 1);
    fm.needsUpdate = bm.needsUpdate = true;
  }
  function applyCfg(c, animate) {
    cfg = Object.assign({}, cfg, c);
    var tg = targets(cfg), d = 0;
    Object.keys(slots).forEach(function (k) {
      if (tg[k]) return;
      var o = slots[k]; delete slots[k];
      if (animate) tw(o.position, { y: -1.1, duration: .7, ease: 'power3.in', onComplete: function () { sofa.remove(o); } });
      else sofa.remove(o);
    });
    Object.keys(tg).forEach(function (k) {
      var o = slots[k], t = tg[k];
      if (!o) {
        o = k === 'ottoman' ? makeOttoman() : k.indexOf('arm') === 0 ? makeArm() : makeSeat();
        slots[k] = o; sofa.add(o);
        o.position.set(t.x, animate ? -1.1 : 0, t.z);
        if (animate) { tw(o.position, { y: 0, duration: 1.1, delay: d, ease: 'power3.out' }); d += .08; }
      } else if (animate) tw(o.position, { x: t.x, z: t.z, duration: 1, ease: 'power3.inOut' });
      else { o.position.x = t.x; o.position.z = t.z; }
    });
    var f = fabricOf(cfg), b = BASES[cfg.base] || BASES.oak, leather = f.type === 'leather';
    var fc = col(f.color).multiplyScalar(leather ? 1 : .82), bc = col(b.color);
    mats.fabric.sheen = leather ? 0 : .5; mats.fabric.clearcoat = leather ? .3 : 0;
    mats.base.metalness = b.metal;
    cubixMaps();
    if (animate) {
      tw(mats.fabric.color, { r: fc.r, g: fc.g, b: fc.b, duration: 1, ease: 'power2.inOut' });
      tw(mats.fabric.sheenColor, { r: fc.r * 1.6 + .05, g: fc.g * 1.6 + .05, b: fc.b * 1.6 + .05, duration: 1 });
      tw(mats.base.color, { r: bc.r, g: bc.g, b: bc.b, duration: 1, ease: 'power2.inOut' });
    } else {
      mats.fabric.color.copy(fc); mats.fabric.sheenColor.setRGB(fc.r * 1.6 + .05, fc.g * 1.6 + .05, fc.b * 1.6 + .05); mats.base.color.copy(bc);
    }
    O.cubix.userData.bounds = cubixBounds();
    if (st.kind === 'cubix' && O.plinth) setPlinth(O.cubix.userData.bounds, true, animate ? 1.1 : 0);
    if (st.kind === 'cubix' && !orbit) frameItem(O.cubix.userData.bounds, animate ? 1.2 : 0);
    return { width: Math.round(cubixBounds().w * 100) };
  }
  function buildSofa() {
    O.weave = canvasTex(512, 512, weave, [5, 5]);
    O.wood = canvasTex(512, 256, grain('#cdb391', 'rgba(60,38,20,A)'));
    mats.fabric = new T.MeshPhysicalMaterial({ color: col('#a69a88'), map: O.weave, bumpMap: O.weave, bumpScale: .0035, roughness: .92, metalness: 0, sheen: .55, sheenRoughness: .7, sheenColor: new T.Color(.6, .6, .6), envMapIntensity: .5 });
    mats.base = new T.MeshStandardMaterial({ color: col('#5b3e2b'), roughness: .5, metalness: 0, map: O.wood, envMapIntensity: .7 });
    sofa = new T.Group(); sofa.position.y = LIFT;
    O.cubix = new T.Group(); O.cubix.add(sofa); scene.add(O.cubix);
    O.cubix.userData.spin = sofa;
    applyCfg(cfg, false);
  }

  /* ---------------------------------------------------------------- produk: hapus latar foto (cutout.js) */
  var cutCache = {}, rawCache = {};
  var loadImage = function (url) { return window.XCUT.load(url); };
  var cutout = function (im) { return window.XCUT.cutout(im, 768); };
  function getCutout(url) {
    if (!cutCache[url]) cutCache[url] = loadImage(url).then(function (im) {
      var r = cutout(im), t = new T.CanvasTexture(r.canvas);
      t.encoding = T.sRGBEncoding; t.anisotropy = 8;
      return { tex: t, aspect: r.aspect, canvas: r.canvas, ok: r.ok !== false };
    });
    return cutCache[url];
  }
  function getRaw(url) {
    if (!rawCache[url]) rawCache[url] = loadImage(url).then(function (im) {
      var t = new T.Texture(im); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true;
      return { tex: t, aspect: (im.naturalWidth || 1) / (im.naturalHeight || 1) };
    });
    return rawCache[url];
  }
  XW.cutout = getCutout;

  function makeBillboard(tex, w, h, framed) {
    var g = new T.Group();
    var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, color: framed ? 0xd2cdc4 : 0xcfc9bf, transparent: !framed, alphaTest: framed ? 0 : .04, toneMapped: false, side: T.DoubleSide }));
    m.position.y = LIFT + h / 2 + (framed ? .32 : -h * .045);
    g.add(m);
    if (framed) {
      var fm = new T.MeshStandardMaterial({ color: col('#2a241e'), metalness: .6, roughness: .45, envMapIntensity: .8 }), t = .025, dep = .04;
      [[w + t * 2, t, 0, h / 2 + t / 2], [w + t * 2, t, 0, -h / 2 - t / 2], [t, h, -w / 2 - t / 2, 0], [t, h, w / 2 + t / 2, 0]].forEach(function (b) {
        var bar = shadowed(new T.Mesh(new T.BoxGeometry(b[0], b[1], dep), fm)); bar.position.set(b[2], m.position.y + b[3], 0); g.add(bar);
      });
      var back = shadowed(new T.Mesh(new T.BoxGeometry(w, h, .015), fm)); back.position.set(0, m.position.y, -.022); g.add(back);
      var rod = shadowed(new T.Mesh(new T.CylinderGeometry(.012, .012, .34, 12), mats.brass)); rod.position.set(0, LIFT + .17, -.05); g.add(rod);
    }
    var blob = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: O.blobTex, transparent: true, depthWrite: false, opacity: framed ? .45 : .6 }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = LIFT + .002; blob.scale.set(w * 1.15, framed ? .5 : Math.max(.35, w * .45), 1); blob.userData.noPick = blob.userData.blob = true;
    g.add(blob);
    g.userData.bounds = { w: w, h: h + (framed ? .32 : 0), d: .4 };
    return g;
  }

  /* ---------------------------------------------------------------- produk: model 3D asli (GLB)
     assets/items/<id>/model.glb — skala meter, depan menghadap +Z, pivot di lantai tengah.
     GLTFLoader (+Draco) baru dimuat saat model pertama dibutuhkan. Satuan yang keliru
     (cm / inci / mm, umum dari SketchUp) dikoreksi otomatis terhadap ukuran wajar kategorinya. */
  var LIBS = ['https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/', 'https://unpkg.com/three@0.147.0/examples/js/'];
  function addScript(path, i) {
    i = i || 0;
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = LIBS[i] + path;
      s.onload = res;
      s.onerror = function () { s.remove(); if (i + 1 < LIBS.length) addScript(path, i + 1).then(res, rej); else rej(new Error('gagal memuat ' + path)); };
      document.head.appendChild(s);
    });
  }
  var gltfP = null, modelCache = {};
  function gltfLoader() {
    if (!gltfP) {
      gltfP = (T.GLTFLoader ? Promise.resolve() : addScript('loaders/GLTFLoader.js').then(function () { return addScript('loaders/DRACOLoader.js').catch(function () {}); }))
        .then(function () {
          var l = new T.GLTFLoader();
          if (T.DRACOLoader) { var d = new T.DRACOLoader(); d.setDecoderPath(LIBS[0] + 'libs/draco/gltf/'); l.setDRACOLoader(d); }
          return l;
        });
      gltfP.catch(function () { gltfP = null; });
    }
    return gltfP;
  }
  /* cermin (acrylic mirror, MIERU): muka bernama/ber-extras xc_mirror diganti pantulan nyata (THREE.Reflector, dimuat saat perlu)
     → memantulkan panggung sungguhan & bergeser saat produk diputar. Warna cermin (extras = hex) mewarnai pantulan. */
  var reflP = null;
  function needReflector() {
    if (T.Reflector) return Promise.resolve(true);
    return reflP || (reflP = new Promise(function (ok) {
      var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/objects/Reflector.js';
      sc.onload = function () { ok(!!T.Reflector); }; sc.onerror = function () { ok(false); }; document.head.appendChild(sc);
    }));
  }
  /* 31 Okt (C77): LANTAI BEREFLEKSI — pantulan nyata (Reflector) setipis lantai, transparan (Off / Rendah .2 / Tinggi .42),
     memudar 2,5 → 9 m dari tengah supaya cakrawala tetap lembut; tidak di Ruang & Peta. Klik kanan › Refleksi lantai. */
  var FR = { lv: 3, m: null, busy: false, w: 0, h: 0 }, FR_OP = [0, .14, .27, .42];   // C78: Off / Low / Mid / High
  /* C78 (pemilik: "reflexi pada lantai terlalu pixelated, seharusnya lebih jernih"): dulu tekstur pantulan 512 × 512 (kualitas < 2)
     direntang ke seluruh layar lebar → kotak-kotak, paling terlihat di tema gelap. Sekarang = ukuran gambar kanvas (maks. 2048)
     + MSAA 4×, ikut berubah saat jendela / kualitas grafis berubah. */
  function frSize() { var v = renderer.getDrawingBufferSize(new T.Vector2()), k = Math.min(1, 2048 / Math.max(v.x, v.y, 1)); return [Math.max(256, Math.round(v.x * k)), Math.max(256, Math.round(v.y * k))]; }
  var FR_SH = { uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uOp: { value: .42 } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main() { vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 color; uniform sampler2D tDiffuse; uniform float uOp; varying vec4 vUv; varying vec3 vW; void main() { vec4 b = texture2DProj(tDiffuse, vUv); float f = 1.0 - smoothstep(2.5, 9.0, length(vW.xz)); gl_FragColor = vec4(b.rgb * color, uOp * f);\n#include <encodings_fragment>\n}' };
  function floorRefl() {
    if (FR.m || FR.busy || !FR.lv) return; FR.busy = true;
    needReflector().then(function (ok) {
      FR.busy = false; if (!ok || FR.m) return;
      var n = frSize(); FR.w = n[0]; FR.h = n[1];
      var m = new T.Reflector(new T.CircleGeometry(9.5, 96), { textureWidth: n[0], textureHeight: n[1], color: 0xffffff, clipBias: .002, shader: FR_SH, multisample: 4 });
      m.material.transparent = true; m.material.depthWrite = false; m.material.uniforms.uOp.value = FR_OP[FR.lv];
      m.rotation.x = -Math.PI / 2; m.renderOrder = -1; m.userData.noPick = true; scene.add(m); FR.m = m;
      /* C82 (pemilik: "bayangan di bawah tembok ini kenapa berantakan?"): tembok & plafon panggung tidak ikut dipantulkan —
         pantulannya jadi bidang terang bersudut tajam di lantai depan tembok. Produk tetap terpantul. */
      var rb = m.onBeforeRender, hid = [];
      m.onBeforeRender = function (r, s, c) {
        var sp = item && item.userData.spin;
        if (sp) sp.traverse(function (o) { if ((o.userData.shellWall || o.userData.shellCeil) && o.visible) { o.visible = false; hid.push(o); } });
        rb.call(this, r, s, c);
        while (hid.length) hid.pop().visible = true;
      };
    });
  }
  XW.setFloorRefl = function (lv) { FR.lv = Math.max(0, Math.min(3, lv | 0)); if (FR.m) FR.m.material.uniforms.uOp.value = FR_OP[FR.lv]; else if (scene) floorRefl(); };
  /* latar pantulan cermin: ruang studio kosong terang (seperti foto produk akrilik xionco.shop) — dilukis di kanvas
     equirect 2048×1024: dinding abu muda dengan sudut ruang, lantai lebih terang, lampu tabung di plafon, rak besi gelap. */
  var mirBg = null;
  function mirrorRoomTex() {
    var Wd = 2048, Hd = 1024, c = document.createElement('canvas'); c.width = Wd; c.height = Hd; var g = c.getContext('2d');
    var hz = Hd * .5, ceil = Hd * .38, flo = Hd * .57;   // garis plafon / lantai dekat cakrawala → tampak di pantulan cermin
    var wall = g.createLinearGradient(0, ceil, 0, flo); wall.addColorStop(0, '#c4c3bf'); wall.addColorStop(.55, '#b5b3ae'); wall.addColorStop(1, '#9e9c97');
    g.fillStyle = wall; g.fillRect(0, ceil, Wd, flo - ceil);
    var cl = g.createLinearGradient(0, 0, 0, ceil); cl.addColorStop(0, '#e6e5e1'); cl.addColorStop(1, '#cfcecb'); g.fillStyle = cl; g.fillRect(0, 0, Wd, ceil);
    var fl = g.createLinearGradient(0, flo, 0, Hd); fl.addColorStop(0, '#c2c0bb'); fl.addColorStop(1, '#dddcd8'); g.fillStyle = fl; g.fillRect(0, flo, Wd, Hd - flo);
    for (var k = 0; k < 4; k++) {   // sudut ruang: bayangan lembut tegak
      var x = Wd * (k + .5) / 4, sh = g.createLinearGradient(x - 70, 0, x + 70, 0);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(.5, 'rgba(60,58,54,.22)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(x - 70, ceil, 140, flo - ceil);
      g.fillStyle = 'rgba(70,68,64,.35)'; g.fillRect(x - 1, ceil, 2, flo - ceil);
    }
    g.fillStyle = 'rgba(80,78,74,.25)'; g.fillRect(0, flo - 1, Wd, 2); g.fillRect(0, ceil - 1, Wd, 2);
    for (var q = 0; q < 8; q++) {   // tiap sisi ruang: lampu tabung di plafon + rak besi / bingkai jendela gelap → pantulan selalu berisi detail
      var u = Wd * (q + .25) / 8;
      g.shadowColor = 'rgba(255,255,255,.95)'; g.shadowBlur = 26; g.fillStyle = '#ffffff'; g.fillRect(u - 60, ceil - 26, 120, 5); g.shadowBlur = 0;
      g.strokeStyle = '#2b2a28'; g.lineWidth = 5;
      { g.lineWidth = 2.5; var rx = u + 30, rt = hz - 40, rb = flo - 2; g.strokeRect(rx, rt, 26, rb - rt); for (var y = rt; y <= rb + 1; y += (rb - rt) / 4) { g.beginPath(); g.moveTo(rx, y); g.lineTo(rx + 26, y); g.stroke(); } }
    }
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function mirrorBg() {
    if (mirBg) return mirBg;
    var sp = new T.Mesh(new T.SphereGeometry(6, 64, 32), new T.MeshBasicMaterial({ map: mirrorRoomTex(), side: T.BackSide, toneMapped: false, fog: false, depthWrite: false }));
    sp.visible = false; sp.userData.noPick = true; scene.add(sp);   // hanya tampak saat pantulan dirender
    return (mirBg = Promise.resolve(sp));
  }
  function setupMirrors(g) {
    var list = []; g.traverse(function (o) { if (o.isMesh && o.userData && o.userData.xc_mirror) list.push(o); });
    if (!list.length) return Promise.resolve();
    return Promise.all([needReflector(), mirrorBg()]).then(function (r) {
      var ok = r[0], bg = r[1];
      if (!ok || !g.parent) return;
      list.forEach(function (mesh) {
        var geo = mesh.geometry, pos = geo.attributes.position, idx = geo.index, tri = [], n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3();
        var cnt = idx ? idx.count : pos.count, best = new T.Vector3(), area = 0;
        for (var i = 0; i < cnt; i += 3) {   // muka depan: segitiga yang menghadap +Z (ke kamera) — sisi tebal kaca diabaikan
          var i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
          a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
          e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2); var ar = n.length() / 2; if (!ar) continue; n.normalize();
          if (n.z > .9) { tri.push(a.clone(), b.clone(), c.clone()); best.addScaledVector(n, ar); area += ar; }
        }
        if (!tri.length) return;
        var nz = best.normalize(), up = new T.Vector3(0, 1, 0); up.sub(nz.clone().multiplyScalar(up.dot(nz))).normalize();
        var xr = new T.Vector3().crossVectors(up, nz), ctr = new T.Vector3(); tri.forEach(function (v) { ctr.add(v); }); ctr.multiplyScalar(1 / tri.length);
        var arr = new Float32Array(tri.length * 3), uvs = new Float32Array(tri.length * 2), d = new T.Vector3();
        tri.forEach(function (v, k) { d.subVectors(v, ctr); arr[k * 3] = d.dot(xr); arr[k * 3 + 1] = d.dot(up); arr[k * 3 + 2] = 0; });
        var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(arr, 3)); pg.setAttribute('uv', new T.BufferAttribute(uvs, 2));
        var dpr = Math.min(2, renderer.getPixelRatio()), sz = Math.min(1024, Math.round(Math.max(W, H) * dpr));
        var tint = new T.Color(mesh.userData.xc_mirror || '#d8d8d8'), mx = Math.max(tint.r, tint.g, tint.b, .01); tint.multiplyScalar(Math.min(1.15, .95 / mx)).convertSRGBToLinear(); tint.r = Math.max(tint.r, .05); tint.g = Math.max(tint.g, .05); tint.b = Math.max(tint.b, .05);   // warna akrilik pekat (linear), cermin gelap tetap gelap
        var rf = new T.Reflector(pg, { textureWidth: sz, textureHeight: sz, color: tint, clipBias: .003 });
        var fs = rf.material.fragmentShader, fs2 = fs.replace(/blendOverlay\(\s*base\.rgb\s*,\s*color\s*\)/, 'base.rgb * color');   // overlay → kali: warna akrilik tetap pekat di area terang
        if (fs2 !== fs) { rf.material.fragmentShader = fs2; rf.material.needsUpdate = true; }
        var basis = new T.Matrix4().makeBasis(xr, up, nz).setPosition(ctr.addScaledVector(nz, .0004));
        rf.matrixAutoUpdate = false; rf.matrix.multiplyMatrices(mesh.matrix, basis); rf.userData.noPick = true; rf.userData.mirror = true;
        var base = rf.onBeforeRender;
        rf.onBeforeRender = function (rr, sc) {   // pantulan: ruang studio terang, tanpa lantai/latar gelap panggung
          var hide = sc.children.filter(function (o) { return o !== bg && o.visible && !o.isLight && (o.isMesh || o.isGroup || o.isObject3D && o.children.length); });   // pantulan: hanya ruang studio (lantai, latar, garis panggung, badan akrilik disembunyikan)
          var b0 = sc.background, f0 = sc.fog, v0 = hide.map(function (o) { return o.visible; });
          if (bg) { bg.position.setFromMatrixPosition(rf.matrixWorld); bg.visible = true; } sc.fog = null; hide.forEach(function (o) { o.visible = false; });
          base.apply(this, arguments);
          if (bg) bg.visible = false; sc.fog = f0; hide.forEach(function (o, i) { o.visible = v0[i]; });
        };
        mesh.parent.add(rf); mesh.visible = false;
        var oldD = g.userData.dispose; g.userData.dispose = function () { if (oldD) oldD(); rf.getRenderTarget().dispose(); pg.dispose(); rf.material.dispose(); };
      });
    });
  }
  function getModel(url) {
    if (!modelCache[url]) {
      modelCache[url] = gltfLoader().then(function (l) {
        return new Promise(function (res, rej) { l.load(url, function (gl) { res(gl.scene || gl.scenes[0]); }, null, rej); });
      });
      modelCache[url].catch(function () { delete modelCache[url]; });
    }
    return modelCache[url];
  }
  var UNITS = [1, .01, .0254, .001];   // meter, cm, inci, mm
  /* model bermodul (tools/glb/tile.py): ujung kiri + n lajur channel + ujung kanan.
     Panjang berubah = jumlah lajur bertambah/berkurang, bukan channel yang diregangkan. */
  function tileArrange(m, n) {
    var t = m.userData.xionco_tile; if (!t) return;
    var L = m.getObjectByName('endL'), R = m.getObjectByName('endR'), tpl = m.getObjectByName('tile');
    if (!L || !R || !tpl) return;
    var st0 = m.userData._tile || (m.userData._tile = { lx: L.position.x, rx: R.position.x, tx: tpl.position.x, clones: [] });
    st0.clones.forEach(function (c) { c.parent.remove(c); });
    st0.clones = [];
    tpl.visible = false;
    var shift = -(n - t.n0) * t.pitch / 2;
    L.position.x = st0.lx + shift;
    R.position.x = st0.rx + (n - t.n0) * t.pitch + shift;
    for (var i = 0; i < n; i++) {
      var c = tpl.clone(true); c.visible = true; c.name = 'tile#' + i;
      c.position.x = st0.tx + i * t.pitch + shift;
      tpl.parent.add(c); st0.clones.push(c);
    }
    m.userData._tileN = n;
    velvetUV(m);
  }
  /* 27 Okt (pemilik: KYRIOS "banyak belang", tabeng bawah bergaris): UV beludru dari SketchUp tidak seragam — ujung kiri
     ±0,5 ulangan/m, ujung kanan ±0,2, tiap ubin alur ±2,7 dengan arah berbeda → serat kain tampil sebagai tambalan & garis
     tiap sambungan ubin (17,6 cm). Kini UV kotak per muka di ruang MODEL setelah ubin disusun (ubin & ujung bersambung),
     kerapatan sama di semua bagian. Tekstur beludru hampir rata → peralihan bidang proyeksi tidak terlihat. */
  /* Normal beludru juga dihitung ulang lintas semua ubin & ujung: normal impor terinterpolasi di titik potong tile.py
     (panel depan yang datar menyimpang 6–40°, sebagian terbalik) → pita gelap per ubin di tabeng bawah. Halus bila
     sudut antar-muka < 65° (panel datar, zig-zag sisi dalam lengan), tetap tajam di sudut badan & lembah alur. */
  var VELVET_UV = 2.5, VELVET_CREASE = Math.cos(65 * Math.PI / 180), velvetOwn = typeof WeakSet !== 'undefined' ? new WeakSet() : null;   // ulangan tekstur per meter · geometri salinan milik velvetUV
  function velvetUV(m) {
    if (!velvetOwn) return;
    var inv = new T.Matrix4(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3();
    m.updateMatrixWorld(true); inv.copy(m.matrixWorld).invert();
    var list = [];   // { g, rel, pm: posisi model, fn: normal muka per sudut pertama, fa: luas muka }
    m.traverse(function (o) {
      if (!o.isMesh || !/velvet/i.test(o.material && o.material.name || '')) return;
      for (var q = o; q && q !== m; q = q.parent) if (!q.visible) return;   // ubin templat (tersembunyi) dilewati
      var g = o.geometry;
      if (!velvetOwn.has(g)) { g = g.index ? g.toNonIndexed() : g.clone(); velvetOwn.add(g); o.geometry = g; }   // salinan sendiri per ubin (ubin hasil clone berbagi geometri)
      var rel = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      var P = g.attributes.position, n = P.count, uv = new Float32Array(n * 2), pm = new Float32Array(n * 3), fa = new Float32Array(n / 3);
      var fnv = new Float32Array(n);   // normal muka di indeks sudut pertama muka (t, t+1, t+2)
      for (var t = 0; t < n; t += 3) {
        a.fromBufferAttribute(P, t).applyMatrix4(rel); b.fromBufferAttribute(P, t + 1).applyMatrix4(rel); c.fromBufferAttribute(P, t + 2).applyMatrix4(rel);
        e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2);
        var L = e1.length(), ax = Math.abs(e1.x), ay = Math.abs(e1.y), az = Math.abs(e1.z);
        fa[t / 3] = L / 2; if (L > 0) e1.divideScalar(L);
        fnv[t] = e1.x; fnv[t + 1] = e1.y; fnv[t + 2] = e1.z;
        [a, b, c].forEach(function (p, k) {
          var u = ax >= ay && ax >= az ? p.z : p.x, v = ay >= ax && ay >= az ? p.z : p.y;
          uv[(t + k) * 2] = u * VELVET_UV; uv[(t + k) * 2 + 1] = v * VELVET_UV;
          pm[(t + k) * 3] = p.x; pm[(t + k) * 3 + 1] = p.y; pm[(t + k) * 3 + 2] = p.z;
        });
      }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      list.push({ g: g, rel: rel, pm: pm, fn: fnv, fa: fa });
    });
    // titik sama (0,5 mm) di semua mesh beludru → normal = rata-rata berbobot luas muka yang sudutnya < 65°
    var at = new Map(), key = function (pm, i) { return Math.round(pm[i * 3] * 2000) + ',' + Math.round(pm[i * 3 + 1] * 2000) + ',' + Math.round(pm[i * 3 + 2] * 2000); };
    list.forEach(function (e, li) { for (var i = 0; i < e.pm.length / 3; i++) { var k = key(e.pm, i), arr = at.get(k); if (!arr) at.set(k, arr = []); arr.push(li, i - i % 3); } });
    var nm = new T.Matrix3(), s = new T.Vector3();
    list.forEach(function (e, li) {
      nm.getNormalMatrix(new T.Matrix4().copy(e.rel).invert());   // model → lokal mesh
      var N = new Float32Array(e.pm.length);
      for (var i = 0; i < e.pm.length / 3; i++) {
        var f = i - i % 3, fx = e.fn[f], fy = e.fn[f + 1], fz = e.fn[f + 2], arr = at.get(key(e.pm, i));
        s.set(0, 0, 0);
        for (var j = 0; j < arr.length; j += 2) {
          var o2 = list[arr[j]], g2 = arr[j + 1], gx = o2.fn[g2], gy = o2.fn[g2 + 1], gz = o2.fn[g2 + 2];
          if (fx * gx + fy * gy + fz * gz < VELVET_CREASE) continue;
          var w = o2.fa[g2 / 3]; s.x += gx * w; s.y += gy * w; s.z += gz * w;
        }
        if (s.lengthSq() < 1e-20) s.set(fx, fy, fz);
        s.applyMatrix3(nm).normalize();
        N[i * 3] = s.x; N[i * 3 + 1] = s.y; N[i * 3 + 2] = s.z;
      }
      e.g.setAttribute('normal', new T.BufferAttribute(N, 3));
    });
  }
  /* ---------------------------------------------------------------- KAYU KOLEKSI (data/wood.json · Developer Settings › Kayu koleksi)
     Komponen GLB berlabel kelas (extras material xc_wood = gelap | terang | natural, dari tools/glb/finish.py) memakai
     pengaturan global: set tekstur pustaka, warna rata-rata, kontras serat, roughness, relief, skala. Ganti pengaturan →
     semua komponen berlabel di panggung ikut berubah (XW.setWood). Albedo diolah di kanvas: kontras serat lalu warna. */
  var WOOD = {
    gelap: { set: 'wood-walnut', hex: '#673e2f', ctr: .75, rough: .8, normal: .35, scale: 1 },
    terang: { set: 'wood-ash', hex: '#b89a74', ctr: .65, rough: .55, normal: .3, scale: 1 },
    natural: { set: 'wood-oak', hex: '#c49a6c', ctr: .8, rough: .55, normal: .3, scale: 1 }
  }, woodCache = {}, WOOD_K = .82;
  function woodMaps(c) {
    if (!c || !window.XTEX || !XTEX.ok || !XTEX.sets[c.set]) return Promise.reject(new Error('set kayu tidak ada'));
    var key = [c.set, c.hex, c.ctr, c.scale].join('|');
    if (woodCache[key]) return woodCache[key];
    woodCache[key] = XTEX.load(c.set).then(function (t) {
      var S = XTEX.sets[c.set], rx = 1 / (S.s[0] * (c.scale || 1)), ry = 1 / (S.s[1] * (c.scale || 1)), out = {};
      var an = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (t.map && t.map.image) {
        var im = t.map.image, w = im.width, h = im.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var g = cv.getContext('2d'); g.drawImage(im, 0, 0);
        var d = g.getImageData(0, 0, w, h), px = d.data, n = w * h, m = [0, 0, 0], k, i;
        for (i = 0; i < px.length; i += 4) { m[0] += px[i]; m[1] += px[i + 1]; m[2] += px[i + 2]; }
        m = m.map(function (v) { return Math.max(1, v / n); });
        var tg = [1, 3, 5].map(function (j) { return parseInt(c.hex.slice(j, j + 2), 16); }), ctr = c.ctr == null ? 1 : c.ctr;
        for (i = 0; i < px.length; i += 4) for (k = 0; k < 3; k++) px[i + k] = Math.max(0, Math.min(255, (m[k] + (px[i + k] - m[k]) * ctr) * tg[k] / m[k]));
        g.putImageData(d, 0, 0);
        var ct = new T.CanvasTexture(cv); ct.encoding = T.sRGBEncoding; ct.wrapS = ct.wrapT = T.RepeatWrapping; ct.repeat.set(rx, ry); ct.anisotropy = an;
        out.map = ct;
      }
      ['normalMap', 'roughnessMap'].forEach(function (kk) { if (t[kk]) { var x = t[kk].clone(); x.needsUpdate = true; x.repeat.set(rx, ry); x.anisotropy = an; out[kk] = x; } });
      return out;
    });
    woodCache[key].catch(function () { delete woodCache[key]; });
    return woodCache[key];
  }
  function woodMat(mt, force) {
    var cls = mt && mt.userData && mt.userData.xc_wood, c = cls && (force && force[cls] || WOOD[cls]); if (!c) return;
    // penyesuaian per model (extras xc_wood_adj dari tools/glb/wood-adj.js): hex/ctr/rough/scale menimpa kelas, k = pengali kecerahan (Z4: AIERU, alas SF3S-124 terlalu pucat)
    var adj = mt.userData.xc_wood_adj, k = WOOD_K * (adj && adj.k > 0 ? adj.k : 1);
    if (adj) c = Object.assign({}, c, adj.hex ? { hex: adj.hex } : {}, adj.ctr != null ? { ctr: adj.ctr } : {}, adj.rough != null ? { rough: adj.rough } : {}, adj.scale != null ? { scale: adj.scale } : {});
    var tok = mt.userData.woodTok = (mt.userData.woodTok || 0) + 1;
    woodMaps(c).then(function (o) {
      if (mt.userData.woodTok !== tok) return;
      if (o.map) mt.map = o.map;
      if (o.normalMap && mt.normalScale) { mt.normalMap = o.normalMap; mt.normalScale.set(c.normal, c.normal); }
      if (o.roughnessMap) mt.roughnessMap = o.roughnessMap;
      mt.roughness = (c.rough || .5) / .8; mt.metalness = 0; mt.userData.env0 = c.env != null ? c.env : .3;   // pantulan rendah: daun meja datar tidak memucat merah muda (foto HOUT/HEXTER/QAZTAC)
      mt.userData.col0 = new T.Color(k, k, k); mt.userData.tint = null; mt.color.copy(WB).multiplyScalar(k);   // WOOD_K: kayu SKP setara model AI di panggung
      mt.needsUpdate = true;
    }, function () {});
  }
  function woodAll(force) { scene.traverse(function (o) { if (!o.isMesh || !o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (mt) { woodMat(mt, force); }); }); }
  /* cfg = { gelap: {...}, terang: {...}, natural: {...} } — sebagian boleh; preview: true → hanya tampilan (tidak mengubah bawaan) */
  XW.setWood = function (cfg, preview) {
    if (!cfg) return WOOD;
    if (preview) { var f = {}; Object.keys(WOOD).forEach(function (k) { f[k] = Object.assign({}, WOOD[k], cfg[k] || {}); }); woodAll(f); return f; }
    Object.keys(cfg).forEach(function (k) { if (WOOD[k] || /^(gelap|terang|natural)$/.test(k)) WOOD[k] = Object.assign({}, WOOD[k] || {}, cfg[k]); });
    woodAll(); return WOOD;
  };
  /* pratinjau: semua komponen kayu di panggung memakai satu kelas (mis. coba "gelap" di CUBIX yang aslinya terang) */
  XW.woodPreviewAs = function (cls, cfg) { var c = Object.assign({}, WOOD[cls] || {}, cfg || {}), f = { gelap: c, terang: c, natural: c }; woodAll(f); };
  function gatherMotions(m) {   // bagian bergerak dari pipeline (extras xc_motion: pintu, flap, laci, sandaran sofa bed) → motions (klik / Animate)
    var mov = [];
    m.traverse(function (o) {
      var d = o.userData && o.userData.xc_motion; if (!d) return;
      var p0 = o.position.clone(), r0 = o.rotation.clone(), ax = d.axis || 'x';
      var mo = { id: 'gm-' + d.id, raw: d.id, kind: d.amt ? 'rot' : 'slide', t: 0, to: 0, dur: d.dur, group: d.group, order: d.order, excl: d.excl, needs: d.needs, open: !!d.open, apply: function (v) { if (d.wait || d.until) v = Math.max(0, Math.min(1, (v - (d.wait || 0)) / ((d.until || 1) - (d.wait || 0)))); var vr = v; if (d.seq === 'move-rot') { vr = Math.max(0, v * 2 - 1); v = Math.min(1, v * 2); }   /* seq: geser dulu, baru putar (sandaran sofa bed diangkat lalu direbahkan) */ if (d.move) o.position.set(p0.x + d.move[0] * v, p0.y + d.move[1] * v, p0.z + d.move[2] * v); if (d.amt) o.rotation[ax] = r0[ax] + d.amt * vr; } };   // putar dan/atau geser
      o.traverse(function (q) { q.userData.motion = mo; }); mov.push(mo);
    });
    return mov;
  }
  function makeModel(srcScene, p) {
    var m = srcScene.clone(true), box = new T.Box3(), size = new T.Vector3(), want = sizeFor(p);
    var mov = gatherMotions(m);
    if (m.userData.xionco_tile) tileArrange(m, m.userData.xionco_tile.n0);
    m.rotation.y = (+p.modelRot || 0) * Math.PI / 180;
    m.updateMatrixWorld(true); box.setFromObject(m); box.getSize(size);
    var wide = Math.max(size.x, size.z) || 1, s = 1, best = 1e9;
    UNITS.forEach(function (u) { var e = Math.abs(Math.log(wide * u / want)); if (e < best) { best = e; s = u; } });
    m.scale.setScalar(s);
    m.updateMatrixWorld(true); box.setFromObject(m); box.getSize(size);
    var c = box.getCenter(new T.Vector3());
    m.position.set(-c.x, LIFT - box.min.y, -c.z);
    var list = [];
    m.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (mt) {
        if (!mt || !('envMapIntensity' in mt) || list.indexOf(mt) >= 0) return;
        // pantulan lingkungan disamakan dengan CUBIX (kain .5, logam 1.1) — nilai bawaan GLB (1) membuat kain gelap tampak abu-abu
        if (mt.userData.env0 == null) mt.userData.env0 = mt.metalness > .5 ? 1.1 : .5;
        if (p.fabSkin) mt.userData.fabSkin = true;   // EORDE: model berpelapis kulit, pilihan warna kain memakai permukaan kain (skinMat)
        if (p.keepMat && mt.name === p.keepMat) mt.userData.role = 'baked';   // ASTRAL: piping tetap putih di semua warna
        // beludru (KYRIOS velvet): GLB roughness .55 → pantulan mengilap seperti kulit, pita terang per alur. Nilai skill
        // xionco-furniture-3d: velvet rough .7–.9, sheen .8–1; warna kilau mengikuti varian (applyWB)
        if (mt.isMeshPhysicalMaterial && /velvet/i.test(mt.name || '')) { mt.roughness = .82; mt.sheen = 1; mt.sheenRoughness = .5; mt.userData.velvet = true; }
        list.push(mt);
      });
    });
    var spin = new T.Group(), g = new T.Group();
    spin.add(m); g.add(spin);
    var blob = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: O.blobTex, transparent: true, depthWrite: false, opacity: .4 }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = LIFT + .002; blob.scale.set(size.x * 1.12, size.z * 1.2, 1); blob.userData.noPick = blob.userData.blob = true;
    g.add(blob);
    g.userData = { bounds: { w: size.x, h: size.y, d: size.z }, spin: spin, mats: list, unit: s, model: m };
    if (p.view) { g.userData.bounds.yaw = p.view[0]; g.userData.bounds.pitch = p.view[1]; g.userData.bounds.far = 30; }   // sudut pandang bawaan per susunan (EORDE)
    if (mov.length) g.userData.built = { motions: mov };
    applyWB(g);
    list.forEach(function (mt) { woodMat(mt); });   // kayu koleksi berlabel → pengaturan global
    g.userData.dispose = function () { scene.remove(g); blob.geometry.dispose(); blob.material.dispose(); };
    return g;
  }

  /* ---------------------------------------------------------------- peta manik emas */
  var MAP = { lon0: 109.8, lat0: -7.25, k: 1.1 };
  var mapXZ = function (lon, lat) { return [(lon - MAP.lon0) * MAP.k, (lat - MAP.lat0) * -MAP.k]; };
  function inside(x, y, poly) {
    var ins = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) ins = !ins;
    }
    return ins;
  }
  var beads, beadPos = [], beacons = [], routeGeo, routeCount = 0, pulse, curve, dummy;
  function buildMap() {
    var g = new T.Group(); g.visible = false; scene.add(g); O.map = g;
    var step = .105;
    for (var lat = -5.9; lat > -8.9; lat -= step) {
      for (var lon = 105; lon < 114.9; lon += step) {
        var off = (Math.round((lat + 5.9) / step) % 2) * step / 2, x = lon + off;
        if (inside(x, lat, XV.JAVA || []) || inside(x, lat, XV.MADURA || [])) beadPos.push(mapXZ(x, lat));
      }
    }
    XW.mapDots = beadPos.length;
    mats.gold = new T.MeshStandardMaterial({ color: col('#c9a86e'), metalness: 1, roughness: .32, envMapIntensity: 1.2 });
    beads = new T.InstancedMesh(new T.SphereGeometry(.032, 12, 8), mats.gold, beadPos.length);
    dummy = new T.Object3D(); g.add(beads);
    var F = XV.FACTORIES || [], center = mapXZ(106.777, -6.287), spread = [[-.24, .13], [.05, -.2], [.24, .09]];
    mats.beacon = new T.MeshStandardMaterial({ color: col('#e8d2a8'), emissive: col('#ffcf8f'), emissiveIntensity: 1.3, roughness: .4 });
    F.forEach(function (f, i) {
      var p = i === 0 ? mapXZ(f.lon, f.lat) : [center[0] + spread[i - 1][0], center[1] + spread[i - 1][1]];
      var b = new T.Group(); b.position.set(p[0], 0, p[1]);
      var h = i === 0 ? .9 : .65;
      var pil = new T.Mesh(new T.CylinderGeometry(.006, .006, h, 8), mats.gold); pil.position.y = h / 2; b.add(pil);
      var top = new T.Mesh(new T.SphereGeometry(.028, 20, 14), mats.beacon); top.position.y = h; b.add(top);
      var ring = new T.Mesh(new T.TorusGeometry(.11, .003, 6, 64), mats.gold); ring.rotation.x = Math.PI / 2; ring.position.y = .01; b.add(ring);
      b.userData = { h: h, ring: ring };
      g.add(b); beacons.push(b);
    });
    var J = beacons[0].position, K = new T.Vector3(center[0], 0, center[1]);
    curve = new T.CatmullRomCurve3([new T.Vector3(J.x, .05, J.z), new T.Vector3(lerp(J.x, K.x, .3), .75, J.z - .3), new T.Vector3(lerp(J.x, K.x, .72), .8, K.z - .3), new T.Vector3(K.x, .05, K.z)]);
    routeGeo = new T.TubeGeometry(curve, 200, .005, 6, false);
    routeCount = routeGeo.index.count; routeGeo.setDrawRange(0, 0);
    g.add(new T.Mesh(routeGeo, mats.gold));
    pulse = new T.Sprite(new T.SpriteMaterial({ map: radial([[0, 'rgba(255,236,206,1)'], [.3, 'rgba(255,214,160,.45)'], [1, 'rgba(255,200,140,0)']]), color: col('#ffe0b0'), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    pulse.scale.set(.22, .22, 1); g.add(pulse);
  }
  function placeBeads(v) {
    for (var i = 0; i < beadPos.length; i++) {
      var p = beadPos[i], local = clamp(v * 1.25 - (5.4 - p[0]) / 11 * .25, 0, 1);
      dummy.position.set(p[0], -.08 + .11 * local, p[1]);
      dummy.scale.setScalar(.001 + local);
      dummy.updateMatrix(); beads.setMatrixAt(i, dummy.matrix);
    }
    beads.instanceMatrix.needsUpdate = true;
  }

  /* ---------------------------------------------------------------- panggung: ganti objek */
  var item = null, req = 0;
  /* C105: objek yang sama dipakai ulang (O.cubix): CUBIX → produk lain → CUBIX < .7 dtk dulu menyisakan tween sink yang
     onComplete-nya menyembunyikan CUBIX sesudah rise. Tween posisi lama dimatikan dulu; yang sedang turun naik dari tempatnya. */
  function rise(obj, delay) {
    var mid = obj.visible && obj.position.y < -.001 && obj.position.y > -1.6;   // masih turun (sink terputus)
    if (G) G.killTweensOf(obj.position, 'y');
    obj.visible = true; if (!mid) obj.position.y = -1.6;
    tw(obj.position, { y: 0, duration: XW.reduced ? 0 : 1.25, delay: delay || 0, ease: 'power3.out' });
  }
  function sink(obj, done) {
    if (G) G.killTweensOf(obj.position, 'y');   // C105
    tw(obj.position, { y: -1.8, duration: XW.reduced ? 0 : .7, ease: 'power3.in', onComplete: function () { obj.visible = false; if (done) done(); } });
  }
  // podium jauh lebih lebar dari objek (±1,3 × diagonal tapak) dan selalu mengikuti ukurannya
  /* 27 Okt (pemilik): Panggung On/Off (klik kanan). Off = podium turun & mengecil, lantai naik setinggi podium (LIFT)
     supaya furnitur tetap menapak, bukan melayang 6 cm. Berlaku di semua latar (Default, Studio, Garis). */
  var PLN = { on: true, last: null };
  function floorLift(dur) {
    var up = !PLN.on && st.kind !== 'room' && st.kind !== 'map' ? LIFT : 0, d = dur == null ? .8 : dur;
    [[O.floor, 0], [O.hzFloor, .004], [O.gridFloor, .006], [O.studio, 0], [O.classic, 0]].forEach(function (q) { if (q[0]) tw(q[0].position, { y: q[1] + up, duration: d, delay: up ? .25 : 0, ease: 'power2.inOut' }); });
  }
  function setPlinth(b, visible, dur) {
    PLN.last = [b, visible];
    visible = visible && PLN.on;
    b = typeof b === 'number' ? { w: b, d: b * .45 } : b || { w: 1, d: .5 };
    var dg = Math.sqrt(b.w * b.w + b.d * b.d), small = dg < .6;   // barang kecil (gelas, bantal, baterai): podium mengecil
    var r = visible ? clamp(dg / 2 * 1.3 + (small ? dg * .35 : .24), small ? .3 : .95, 3.4) : .001, d = dur == null ? 1.1 : dur;
    tw(O.plinth.scale, { x: r, z: r, duration: d, ease: 'power3.inOut' });
    tw(O.plinth.position, { y: visible ? 0 : -.2, duration: d * .8, ease: 'power3.inOut' });
  }
  function present(kind, obj) {
    var prev = item;
    st.kind = kind; item = obj;
    st.mapT = kind === 'map' ? 1 : 0;
    if (prev !== obj && obj.userData.spin) { st.spin = 0; st.spinV = 0; st.auto = 0; st.autoV = 0; obj.userData.spin.rotation.y = 0; }   // C86: putar otomatis mulai dari depan
    if (prev !== obj) { st.zoom = 1; st.recenter = false; st.px = st.py = 0; st.camYawT = 0; st.camPitchT = 0; st.orbitMoved = false; }   // sudut kamera (geser latar) tidak terbawa ke produk berikutnya (Z0/Z4: bisa tampak belakang)
    if (prev && prev !== obj && prev !== O.map) sink(prev, function () { if (prev.userData.dispose) prev.userData.dispose(); });   // C105: prev === obj (tampil lagi) tidak pernah di-sink
    if (obj === O.map) { O.map.position.y = 0; O.map.visible = true; }
    else if (prev !== obj || !obj.visible) rise(obj, prev && prev !== obj && prev !== O.map ? .45 : .1);   // CUBIX tersembunyi sejak awal (startEmpty) tetap naik
    setPlinth(obj.userData.bounds, kind !== 'map');
    var lamp = obj.userData.lamp;
    tw(LAMPK, { k: lamp && lamp.on && !lamp.dark ? lamp.dim || .3 : 1, duration: 1.6, ease: 'power2.inOut' });   // C78: lampu mulai mati → panggung normal; menyala → diredupkan
    if (lamp && lamp.apply && prev !== obj && !lamp.on) {   // C113 (pemilik): "semua lampu defaultnya nyala" — menyala sesudah naik ke podium; ketuk = mati / nyala
      if (G && !XW.reduced) G.delayedCall(1.1, function () { if (item === obj && !lamp.on && !lamp.userOff) lampSet(true, 1.1); }); else lampSet(true, 0);
    }
    if (lamp && prev !== obj) lamp.props.forEach(function (mt) { mt.opacity = 0; tw(mt, { opacity: 1, duration: 1.6, delay: .7, ease: 'power2.out', onComplete: function () { if (mt.userData.solid) { mt.transparent = false; mt.needsUpdate = true; } } }); });
    if (lamp && lamp.wall) setPlinth(obj.userData.plinthB || obj.userData.bounds, true);   // C77 (pemilik): barang bertembok SELALU berpodium — tembok berdiri di atas podium
    // ruang (beberapa furnitur): tanpa podium, sorot utama lebih lebar
    O.plinth.visible = kind !== 'room';   // 27 Okt: Studio juga memakai podium bila Podium On
    floorLift(prev === obj ? .8 : 0);
    if (RS.g) RS.g.visible = RS.on && kind === 'room';
    L.key.angle = kind === 'room' ? 1.05 : .5;
    humanPlace();
    var fog = kind === 'map' ? [34, 90] : kind === 'room' ? [30, 110] : obj.userData.bounds && obj.userData.bounds.far && W / H < .9 ? [32, 110] : [16, 46];   // ruangan bisa dilihat dari jauh (panel + kotak lebar)
    tw(scene.fog, { near: fog[0], far: fog[1], duration: 1.4, ease: 'power2.inOut' });
    frameItem(obj.userData.bounds, 1.6);
  }
  function sizeFor(p) {
    var t = (p.type || '').toLowerCase();
    if (p.cat === 'seats') return /chair/.test(t) && !/arm/.test(t) ? .55 : /sectional/.test(t) ? 2.9 : /armchair/.test(t) ? 1.1 : 2.1;
    if (p.cat === 'tables') return /dining/.test(t) ? 1.6 : /desk|workstation/.test(t) ? 1.4 : /side/.test(t) ? .5 : /nesting/.test(t) ? .9 : 1.05;
    if (p.cat === 'bedframe') return 2.0;
    if (p.cat === 'cabinet') return /wardrobe/.test(t) ? 1.5 : /nightstand/.test(t) ? .5 : /kitchenette/.test(t) ? 1.8 : .9;
    if (p.cat === 'decor') return /panel/.test(t) ? 1.3 : /towel/.test(t) ? .55 : .45;
    return /track/.test(t) ? .7 : .3;
  }

  /* ---------------------------------------------------------------- MANUSIA SKALA: manikin 170 cm, 50% transparan
     Model CC0 (assets/library/mannequin, lihat LICENSE.txt): pria & wanita (Blender Studio Human Base Meshes, primitive),
     manikin kayu (burning_barb). Dua lapis: kedalaman dulu, lalu warna opacity .5 → tampak satu lapis. Berdiri di kanan objek. */
  var HUM = { g: null, on: false, kind: 'pria', hw: .3, h: 1.7, req: 0, local: null, key: '', at: 0, line: false, anim: { t: 0 }, box: null };
  var HUM_URL = { pria: 'mannequin/pria.glb', wanita: 'mannequin/wanita.glb', manikin: 'mannequin/manikin.glb', anak: 'mannequin/manikin.glb' };
  var HUM_H = { pria: 1.7, wanita: 1.6, manikin: 1.7, anak: 1.1 };   // tinggi pembanding (m): pria 170, wanita 160 (pemilik 25 Okt); anak ±5 tahun 110 (26 Okt)
  var HUM_LAB = { anak: 'Anak' };   // label garis tinggi (dewasa: "Manusia")
  /* 26 Okt (pemilik): pembanding anak kecil — dari manikin CC0 yang sama, proporsi diubah menjadi anak ±5 tahun:
     kepala ±1/5 tinggi badan (dewasa ±1/7,5), kaki lebih pendek, badan sedikit lebih berisi. Diubah per titik dalam ruang dunia
     menurut pita tinggi (t = 0 kaki … 1 ubun-ubun), lalu dinormalkan ke 110 cm oleh humanSkin. */
  function childWarp(src) {
    var g = new T.Group(), gs = [];
    src.updateMatrixWorld(true);
    src.traverse(function (m) { if (m.isMesh) { var q = m.geometry.clone(); q.applyMatrix4(m.matrixWorld); gs.push(q); } });
    var bx = new T.Box3(); gs.forEach(function (q) { q.computeBoundingBox(); bx.union(q.boundingBox); });
    var y0 = bx.min.y, Hh = Math.max(.01, bx.max.y - y0), cx = (bx.min.x + bx.max.x) / 2, cz = (bx.min.z + bx.max.z) / 2;
    var KT = [[0, 0], [.47, .40], [.86, .80], [1, 1]];   // tinggi dewasa → anak: kaki .47 → .40, leher .86 → .80
    var remap = function (t) { for (var i = 1; i < KT.length; i++) if (t <= KT[i][0]) { var a = KT[i - 1], b = KT[i]; return a[1] + (t - a[0]) / (b[0] - a[0]) * (b[1] - a[1]); } return t; };
    var sm = function (a, b, t) { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
    var kw = function (t) { return 1 + .08 * sm(.42, .55, t) + (1.42 - 1.08) * sm(.84, .9, t); };   // badan +8 %, kepala ×1,42 (relatif tinggi)
    var hc = null;
    gs.forEach(function (q) {
      var p = q.attributes.position;
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (y - y0) / Hh, k = kw(t), t2 = remap(t);
        if (t > .86) t2 = .80 + (t - .86) / .14 * .20;   // kepala: tinggi kepala .14 → .20 dari badan
        p.setXYZ(i, cx + (x - cx) * k, y0 + t2 * Hh, cz + (z - cz) * k);
      }
      p.needsUpdate = true; q.computeVertexNormals(); q.computeBoundingBox(); q.computeBoundingSphere();
      g.add(new T.Mesh(q));
    });
    return g;
  }
  XW.humanHeight = function (k) { return Math.round((HUM_H[k || HUM.kind] || 1.7) * 100); };
  function humanSkin(src, h) {
    var g = new T.Group(), depthM = new T.MeshBasicMaterial({ colorWrite: false });
    var bodyM = new T.MeshStandardMaterial({ color: col('#e9e3d9'), roughness: .5, metalness: 0, transparent: true, opacity: .5, depthWrite: false, depthFunc: T.LessEqualDepth });
    src.updateMatrixWorld(true);
    src.traverse(function (m) {
      if (!m.isMesh) return;
      [[depthM, 20], [bodyM, 21]].forEach(function (p) { var q = new T.Mesh(m.geometry, p[0]); m.matrixWorld.decompose(q.position, q.quaternion, q.scale); q.renderOrder = p[1]; q.userData.noPick = true; g.add(q); });
    });
    var b = new T.Box3().setFromObject(g), s = (h || 1.7) / Math.max(.01, b.max.y - b.min.y);   // pastikan tepat setinggi pembanding
    g.scale.setScalar(s); b = new T.Box3().setFromObject(g); g.position.y = -b.min.y;
    var wrap = new T.Group(); wrap.add(g); wrap.userData.noPick = true; wrap.userData.hw = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
    return wrap;
  }
  function humanLoad(kind) {
    var my = ++HUM.req;
    var put = function (wrap) {
      if (my !== HUM.req) return;
      if (HUM.g) { scene.remove(HUM.g); HUM.g = null; }
      HUM.g = wrap; HUM.h = HUM_H[kind]; HUM.hw = wrap.userData.hw; scene.add(HUM.g); HS.item = null; humanPlace();
      if (item && st.kind !== 'map') frameItem(null, 1.1);
    };
    return getModel(src0(LIB + HUM_URL[kind])).then(function (sc) { put(humanSkin(kind === 'anak' ? childWarp(sc) : sc, HUM_H[kind])); }, function () {});
  }
  // kotak pembatas di ruang lokal root (putaran root diabaikan) — dari boundingBox tiap mesh, murah
  var lbM = new T.Matrix4(), lbB = new T.Box3(), lbInv = new T.Matrix4();
  function localBox(root) {
    root.updateMatrixWorld(true); lbInv.copy(root.matrixWorld).invert();
    var box = new T.Box3();
    root.traverse(function (o) {
      if (!o.isMesh || !o.visible || o.userData.noPick || o.userData.blob || o.userData.gone) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      lbM.multiplyMatrices(lbInv, o.matrixWorld); lbB.copy(o.geometry.boundingBox).applyMatrix4(lbM); box.union(lbB);
    });
    return box;
  }
  /* Posisi manusia TETAP relatif objek: dihitung di ruang lokal objek (sebelum putaran) → tiap frame ikut putaran
     (geser produk) dan naik-turun panggung, seperti berdiri di meja putar yang sama. Dihitung ulang bila objek /
     ukurannya berubah (Customize, bagian bergerak, susunan CUBIX). */
  function humanLocal(force) {
    if (st.kind === 'room' && RS.on) return { x: RS.cfg.w / 2 - Math.max(.5, HUM.hw * .8), z: RS.cfg.d / 2 - .65, ry: -.45, room: true };   // ruangan: sudut kanan depan
    var sp = item.userData.spin || item, bd = item.userData.bounds || {};
    var key = item.uuid + '|' + HUM.kind + '|' + [bd.w, bd.h, bd.d].join('x') + '|' + (item.userData.part ? item.userData.part.uuid || 1 : 0);
    if (HUM.local && HUM.key === key && !force && frame - HUM.at < 20) return HUM.local;
    var b = localBox(sp); HUM.key = key; HUM.at = frame; HUM.box = b.isEmpty() ? null : b;
    var nl = b.isEmpty() ? { x: .9, z: 0, ry: -.35 } : { x: b.max.x + HUM.hw * .85 + .12, z: (b.min.z + b.max.z) / 2 + .1, ry: -.35 };
    if (HUM.local && Math.abs(HUM.local.x - nl.x) < .01 && Math.abs(HUM.local.z - nl.z) < .01) return HUM.local;
    HUM.local = nl; return nl;
  }
  /* 27 Okt (pemilik): ganti produk → manusia TIDAK ikut tenggelam & muncul bersama produk. Tetap menapak di lantai
     (turun-naik produk tidak diikuti) dan bergeser mulus ke samping produk baru; putaran produk tetap diikuti. */
  var humV = new T.Vector3(), HS = { t: 1, item: null, l: null, from: new T.Vector3(), ry0: 0 };
  function humanFollow(force) {
    if (!HUM.g || !HUM.g.visible || !item) return;
    var l = humanLocal(force), ty, tr;
    if (l.room) { humV.set(l.x, 0, l.z); ty = LIFT; tr = l.ry; }
    else {
      var sp = item.userData.spin || item;
      humV.set(l.x, 0, l.z); sp.localToWorld(humV);
      ty = LIFT + Math.max(0, item.getWorldPosition(new T.Vector3()).y); tr = l.ry + (item.userData.spin ? sp.rotation.y : 0);
    }
    // produk berganti, atau tapak produk yang sama berubah (varian set ROULED, nesting dibuka): geser dari posisi sekarang
    var moved = HS.item !== item || HS.l && HS.l !== l && !l.room;
    if (moved && HS.item && G && !XW.reduced) { HS.from.copy(HUM.g.position); HS.ry0 = HUM.g.rotation.y; HS.t = 0; G.killTweensOf(HS); tw(HS, { t: 1, duration: 1.1, delay: HS.item !== item ? .15 : 0, ease: 'power3.inOut' }); }
    HS.item = item; HS.l = l;
    if (HS.t < 1) { var k = HS.t; humV.set(lerp(HS.from.x, humV.x, k), 0, lerp(HS.from.z, humV.z, k)); ty = lerp(HS.from.y, ty, k); tr = lerp(HS.ry0, tr, k); }
    HUM.g.position.set(humV.x, ty, humV.z); HUM.g.rotation.y = tr;
  }
  function humanPlace() {
    if (!HUM.g) return;
    var vis = HUM.on && !!item && item.visible && st.kind !== 'map';   // tidak berdiri sendirian di podium kosong (awal, sebelum produk naik)
    if (vis && !HUM.g.visible) HS.item = null;   // baru tampil lagi: langsung di tempat, tanpa geser dari posisi lama
    HUM.g.visible = vis;
    if (!vis) { if (HUM.line) humanLine(false); return; }
    humanFollow(true);
  }
  // manusia tersentuh di titik layar?
  function humanAt(x, y) {
    if (!HUM.g || !HUM.g.visible || !camera) return false;
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
    return ray.intersectObject(HUM.g, true).length > 0;
  }
  /* Klik manusia → garis tinggi 170 cm digambar mulus dari kaki ke kepala lalu mendatar menuju objek
     (sampai melewati tepi jauhnya), dengan garis turun ke puncak objek (selisih tinggi). Klik lagi → ditarik kembali. */
  function humanLine(on) {
    HUM.line = !!on;
    tw(HUM.anim, { t: on ? 1 : 0, duration: on ? .9 : .5, ease: 'power3.out' });
    if (XW.onHumanLine) XW.onHumanLine(HUM.line);
  }
  XW.humanLine = function (on) { if (on === undefined) return HUM.line; if (HUM.g && HUM.g.visible) humanLine(on); return HUM.line; };
  var hmA = new T.Vector3(), hmB = new T.Vector3(), hmC = new T.Vector3(), hmD = new T.Vector3();
  function humanSegs() {
    if (!HUM.g || !HUM.g.visible || !item || HUM.anim.t <= 0 || !HUM.box || st.kind === 'room') return null;
    var sp = item.userData.spin || item, hp = HUM.g.position;
    var floorY = hp.y, topY = floorY + HUM.h;
    // arah dari manusia ke pusat objek (bidang lantai)
    sp.getWorldPosition(hmC); var dx = hmC.x - hp.x, dz = hmC.z - hp.z, dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    // garis tegak di sisi dalam manusia (antara manusia & objek)
    var off = HUM.hw + .08, ax = hp.x + dx * off, az = hp.z + dz * off;
    // ujung garis mendatar: titik objek terjauh searah dx/dz (+10 cm)
    var b = HUM.box, far = 0, oTop = -1e9;
    [b.min.x, b.max.x].forEach(function (x) { [b.min.z, b.max.z].forEach(function (z) { hmD.set(x, b.max.y, z); sp.localToWorld(hmD); far = Math.max(far, (hmD.x - ax) * dx + (hmD.z - az) * dz); oTop = Math.max(oTop, hmD.y); }); });
    far += .1;
    hmA.set(ax, floorY, az); hmB.set(ax, topY, az); hmC.set(ax + dx * far, topY, az + dz * far);
    // garis turun ke puncak objek: di atas pusat objek
    sp.getWorldPosition(hmD); var cx = hmD.x, cz = hmD.z;
    var o = { t: HUM.anim.t, a: project(hmA), b: project(hmB), c: project(hmC), hcm: Math.round(HUM.h * 100), lab: HUM_LAB[HUM.kind] || 'Manusia', ocm: Math.round((oTop - floorY) * 100) };
    hmD.set(cx, oTop, cz); o.d1 = project(hmD); hmD.set(cx, topY, cz); o.d2 = project(hmD);
    o.up = HUM.h / (HUM.h + far);   // bagian tegak dari seluruh panjang jalur
    return o;
  }
  // XW.human() → jenis yang tampil atau false; XW.human('pria' | 'wanita' | 'manikin') → tampilkan; XW.human(false) → sembunyikan
  XW.human = function (k) {
    if (k === undefined) return HUM.on ? HUM.kind : false;
    if (k === true) k = HUM.kind;
    HUM.on = !!k && !!HUM_URL[k];
    if (HUM.on && (k !== HUM.kind || !HUM.g)) { HUM.kind = k; humanLoad(k); }
    if (!HUM.on && HUM.line) humanLine(false);
    humanPlace(); if (item && st.kind !== 'map') frameItem(null, 1.1);
    return HUM.on ? HUM.kind : false;
  };

  /* ---------------------------------------------------------------- zoom & sentuh objek */
  var ZMIN = .32, ZMAX = 2.8;
  function setZoom(z) { st.zoom = clamp(z, ZMIN, ZMAX); }
  var ray = new T.Raycaster(), ndc = new T.Vector2();
  // objek di panggung yang tersentuh di titik layar (x, y) → jenisnya, atau null
  function hit(x, y) {
    if (!item || !item.visible || st.kind === 'map' || !camera) return null;
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObject(item, true);
    for (var i = 0; i < hits.length; i++) {
      var h = hits[i], o = h.object;
      if (o.userData.noPick) continue;
      var im = o.material && o.material.map && o.material.map.image;
      if (o.material && o.material.alphaTest && im && im.getContext && h.uv) {   // foto potong: abaikan area transparan
        var px = im.getContext('2d').getImageData(clamp(Math.floor(h.uv.x * im.width), 0, im.width - 1), clamp(Math.floor((1 - h.uv.y) * im.height), 0, im.height - 1), 1, 1).data;
        if (px[3] < 40) continue;
      }
      return st.kind;
    }
    return null;
  }

  /* warna kain model 3D mengikuti varian (kode hex xionco.shop). Tekstur kain dinormalkan
     sekali (terang rata-rata, kontras serat dijaga) lalu dikalikan warna varian. */
  var TINT_GAIN = 1.25;
  function normalMap(tex) {
    var im = tex && tex.image; if (!im || !im.width) return null;
    var w = Math.min(512, im.width), h = Math.min(512, im.height);
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h), a = d.data, sum = 0, i;
    for (i = 0; i < a.length; i += 4) sum += (a[i] + a[i + 1] + a[i + 2]) / 3;
    var mean = sum / (a.length / 4) || 1;
    for (i = 0; i < a.length; i += 4) { var l = clamp(190 * (1 + ((a[i] + a[i + 1] + a[i + 2]) / 3 / mean - 1) * .3), 0, 255); a[i] = a[i + 1] = a[i + 2] = l; }
    g.putImageData(d, 0, 0);
    var t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.flipY = tex.flipY;
    t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.repeat.copy(tex.repeat); t.offset.copy(tex.offset);
    return t;
  }
  /* white balance produk: cahaya kunci Senja/Malam oranye → kain abu tampak cokelat, kayu tampak merah.
     Warna material model katalog dikoreksi sebagian ke arah netral (panggung & Customize tetap hangat). Logam tidak. */
  var WB = new T.Color(1, 1, 1), WB_K = .65;
  /* C106 (3 Nov): white balance CAHAYA untuk produk (bukan lagi hanya albedo). Diukur (median piksel muka depan yang kena
     lampu kunci vs hex swatch, ΔE Lab): KYRIOS Graphite #4d4d4d tampil #615447 (b* +9,6, ΔE 10,8), Customize Vienna Graphite
     #685440 (ΔE 16,3, tanpa WB sama sekali), kuningan #b67329 / #a4601c (tembaga, ΔE 19–24). Sebab: lampu kunci Senja #ffd6aa
     jauh lebih hangat daripada tint lingkungan #ffe6cc yang dipakai setWB, dan logam memantulkan warna lampu apa adanya.
     Sekarang, pada material produk saja (shader, onBeforeCompile): tiap lampu spot/arah + hemisfer dinetralkan ke
     luminansnya sendiri (terang tetap, rona hilang), IBL dibagi tint suasana (difus t^1,25, spekular t^2: RoomEnvironment yang
     diwarnai memantulkan dinding ber-tint dua kali; diukur), F0 logam dikalibrasi (gain (0,7 / env)^0,66: Senja 1,4, Siang 1, Malam 1,6;
     desaturasi 0) agar kuningan terbaca kuningan di bawah ACES (toe ACES menggelapkan & menjingga-kan pantulan logam redup). Lantai, latar, podium, halo & lampu titik (lampu produk, api) tetap
     mengikuti suasana → karakter Siang/Senja/Malam tetap. Tone mapping tidak diubah (keputusan pemilik).
     Tidak dinetralkan (jalur lama: cahaya hangat + WB albedo .65): kayu berlabel xc_wood (kalibrasi kayu dibuat di bawah
     cahaya ini; diukur netral → sideboard ΔE 0,5 → 7) dan tekstur foto tanpa tint (AI / "Seperti foto"). Manual: mati
     (warna lampu pilihan pemilik tetap). Swatch kain terang (varian katalog) diberi angkat kroma kecil untuk bahu ACES
     (lihat wbTarget). Uji / kalibrasi: XW.wbc(k, desat, gain). */
  var WBL = { k: 0, kT: 1, dif: { value: new T.Color(1, 1, 1) }, spec: { value: new T.Color(1, 1, 1) }, met: { value: new T.Vector2(0, 1.4) }, tint: '#ffffff', mg: null };
  var WBP = new T.Color(1, 1, 1);   // WB albedo untuk material produk yang cahayanya dinetralkan (1 = tanpa koreksi albedo)
  function wbOk(mt) { var u = mt.userData; return !u.xc_wood && (mt.metalness > .5 || !!u.tint || !!u.leather || !!u.xcCz || !mt.map); }
  function wbEnv() {   // kompensasi tint lingkungan: difus t^1,25, spekular t^2 (HDRI: t^1, bola HDRI hanya dikali tint sekali)
    var t = col(WBL.tint), p = LOOK.hdr ? [1, 1] : [1.25, 2];
    [WBL.dif.value, WBL.spec.value].forEach(function (c, i) { var v = [t.r, t.g, t.b].map(function (x) { return Math.pow(1 / Math.max(x, .05), p[i]); }), l = .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; c.setRGB(v[0] / l, v[1] / l, v[2] / l); });
  }
  function wbLight(mt) {   // pasang sekali; kekuatan per material (xcWbK) diisi tiap frame di loop
    if (!mt || mt.__xcU || !mt.isMeshStandardMaterial || mt.userData.xc_wood) return;   // bukan di userData: material.clone() menyalin userData (JSON), bukan onBeforeCompile
    var U = mt.__xcU = { value: wbOk(mt) ? WBL.k : 0 }, ob = mt.onBeforeCompile, key0 = mt.customProgramCacheKey !== T.Material.prototype.customProgramCacheKey ? mt.customProgramCacheKey() : ob.toString();
    mt.onBeforeCompile = function (sh, r) {
      if (ob) ob.call(this, sh, r);
      sh.uniforms.xcWbK = U; sh.uniforms.xcWbDif = WBL.dif; sh.uniforms.xcWbSpec = WBL.spec; sh.uniforms.xcWbMet = WBL.met;
      var N = '\n\t\tdirectLight.color = xcWbN( directLight.color );', C = T.ShaderChunk;
      var lb = C.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometry, directLight );', 'getSpotLightInfo( spotLight, geometry, directLight );' + N).replace('getDirectionalLightInfo( directionalLight, geometry, directLight );', 'getDirectionalLightInfo( directionalLight, geometry, directLight );' + N);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float xcWbK; uniform vec3 xcWbDif; uniform vec3 xcWbSpec; uniform vec2 xcWbMet;\nvec3 xcWbN( vec3 c ) { return mix( c, vec3( dot( c, vec3( .2126, .7152, .0722 ) ) ), xcWbK ); }')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n\tvec3 xcSc = mix( material.specularColor, vec3( dot( material.specularColor, vec3( .2126, .7152, .0722 ) ) ), xcWbMet.x ) * xcWbMet.y;\n\tmaterial.specularColor = mix( material.specularColor, min( xcSc, vec3( 1.0 ) ), metalnessFactor * xcWbK );')
        .replace('#include <lights_fragment_begin>', lb + '\n#if defined( RE_IndirectDiffuse )\n\tirradiance = xcWbN( irradiance );\n#endif')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\n\tiblIrradiance *= mix( vec3( 1.0 ), xcWbDif, xcWbK );\n#endif\n#if defined( RE_IndirectSpecular )\n\tradiance *= mix( vec3( 1.0 ), xcWbSpec, xcWbK );\n\tclearcoatRadiance *= mix( vec3( 1.0 ), xcWbSpec, xcWbK );\n#endif');
    };
    mt.customProgramCacheKey = function () { return 'xcwb1|' + key0; };
    mt.needsUpdate = true;
  }
  function setWB(tintHex) {
    var t = col(tintHex || '#ffffff'), f = function (v) { return 1 + (1 / Math.max(v, .05) - 1) * WB_K; };
    var r = f(t.r), g = f(t.g), b = f(t.b), l = .2126 * r + .7152 * g + .0722 * b;
    WB.setRGB(r / l, g / l, b / l);
    WBP.copy(WB).lerp(new T.Color(1, 1, 1), WBL.kT); WBL.tint = tintHex || '#ffffff'; wbEnv();   // C106
  }
  function wbTarget(mt) {   // warna akhir: warna varian (kain) atau warna asli material, dikali WB (C106: WBP bila cahayanya dinetralkan)
    var u = mt.userData, c = u.tint ? col(u.tint).multiplyScalar(u.tintTex ? TINT_GAIN : 1) : u.col0.clone(), ok = mt.__xcU && wbOk(mt);
    c.multiply(ok ? WBP : WB);
    if (ok && u.tint && WBL.kT > 0 && mt.metalness <= .5) {   // C106: bahu ACES memudarkan swatch terang (dulu tertutup cahaya hangat): diukur Custard #ead592 ΔE 16,5 → 5,3, beige #c9b79c 6,3 → 4,2; gelap/abu tidak berubah
      var t = col(u.tint), x = clamp((.2126 * t.r + .7152 * t.g + .0722 * t.b - .3) / .45, 0, 1), S = 1 + .4 * WBL.kT * x * x * (3 - 2 * x), l = .2126 * c.r + .7152 * c.g + .0722 * c.b;
      c.setRGB(Math.max(0, l + (c.r - l) * S), Math.max(0, l + (c.g - l) * S), Math.max(0, l + (c.b - l) * S));
    }
    return c;
  }
  function applyWB(obj, dur) {
    if (!obj || !obj.userData.mats) return;
    obj.userData.mats.forEach(function (mt) {
      wbLight(mt);   // C106
      if (!mt.userData.col0) mt.userData.col0 = mt.color.clone();
      if (mt.metalness > .5) return;
      var c = wbTarget(mt);
      if (dur) tw(mt.color, { r: c.r, g: c.g, b: c.b, duration: dur, ease: 'power2.inOut' }); else mt.color.copy(c);
      if (mt.userData.velvet && mt.sheenColor && !mt.userData.leather) {   // kilau beludru = warna kain lebih terang (seperti kain CUBIX)
        var sc = { r: Math.min(1, c.r * 1.6 + .05), g: Math.min(1, c.g * 1.6 + .05), b: Math.min(1, c.b * 1.6 + .05) };
        if (dur) tw(mt.sheenColor, Object.assign({ duration: dur, ease: 'power2.inOut' }, sc)); else mt.sheenColor.setRGB(sc.r, sc.g, sc.b);
      }
    });
  }
  /* pelapis kain ↔ kulit mengikuti varian (Faux leather / Elite Faux leather = kulit; Fabric / Elite Fabric = kain):
     kulit = warna rata varian + butir kulit (normal & rough pustaka leather-faux) + kilau semi-doff; kain = tekstur kain asli */
  /* dua permukaan tambahan (31 Des): 'plain' = kain polos tanpa anyaman terlihat (ASTRAL bawaan); 'woven' = kain anyaman di atas model
     berpelapis kulit (EORDE: warna Vienna / Elite Fabric dulu tetap berbutir kulit). Keduanya warna rata varian. */
  var SKIN2 = { plain: ['x-kain-bi-stretch', .3, .9], woven: ['fabric-woven', .85, .94] };
  function skinTex(t, k) { var c = t.clone(); c.repeat.multiplyScalar(k); c.needsUpdate = true; return c; }
  function skinMat(mt, kind, hexStr) {
    var u = mt.userData, leather = kind === 'leather';
    if (!u.skin0) u.skin0 = { normal: mt.normalMap, ns: mt.normalScale ? mt.normalScale.clone() : null, rmap: mt.roughnessMap, rough: mt.roughness, sheen: mt.sheen, env: u.env0 };
    var two = leather || !hexStr ? '' : kind === 'plain' ? 'plain' : u.fabSkin ? 'woven' : '';
    if (leather === !!u.leather && two === (u.skin2 || '')) return;
    u.leather = leather; u.skin2 = two;
    var s = u.skin0;
    if (two) {
      var K = SKIN2[two]; mt.map = null; mt.normalMap = null; mt.roughnessMap = null; mt.roughness = K[2]; if (mt.sheen != null && s.sheen != null) mt.sheen = s.sheen; u.env0 = .4; mt.needsUpdate = true;
      if (window.XTEX && XTEX.ok) XTEX.load(K[0]).then(function (t) {
        if (u.skin2 !== two || !t.normalMap) return;
        mt.normalMap = skinTex(t.normalMap, u.uvs || 1); if (mt.normalScale) mt.normalScale.set(K[1], K[1]); mt.needsUpdate = true;
      }, function () {});
      return;
    }
    if (!leather) {
      mt.normalMap = s.normal; if (s.ns) mt.normalScale.copy(s.ns); mt.roughnessMap = s.rmap; mt.roughness = s.rough;
      if (s.sheen != null) mt.sheen = s.sheen; u.env0 = s.env; mt.needsUpdate = true; return;
    }
    mt.map = null; mt.roughness = .52; mt.roughnessMap = null; if (mt.sheen != null) mt.sheen = 0; u.env0 = .38; mt.needsUpdate = true;   // pantulan rendah: kulit gelap tetap gelap (tidak keabuan)
    if (!window.XTEX || !XTEX.ok) return;
    XTEX.load('leather-faux').then(function (t) {
      if (!u.leather) return;
      if (t.normalMap) { mt.normalMap = t.normalMap; if (mt.normalScale) mt.normalScale.set(.65, .65); }
      if (t.roughnessMap) { mt.roughnessMap = t.roughnessMap; mt.roughness = .7; }
      mt.needsUpdate = true;
    }, function () {});
  }
  function threadHex(h) { return '#' + new T.Color(h).lerp(new T.Color(1, 1, 1), .24).getHexString(); }   // EORDE (video MBtech): benang lebih terang dari kulitnya
  function tintModel(obj, hexStr, dur, pilHex, kind) {   // pilHex: warna bantal (material extras part 'pillow', CUBIX) — kosong = sama dengan kain; kind: 'leather' | 'fabric'
    if (!obj || !obj.userData.mats) return;
    var roles = obj.userData.mats.some(function (mt) { return mt.userData.role; });
    obj.userData.mats.forEach(function (mt) {
      if (!mt.userData.col0) mt.userData.col0 = mt.color.clone();
      if (roles ? mt.userData.role !== 'fabric' : (mt.metalness > .5 || !mt.map && !mt.userData.map0)) return;   // model SKP: hanya kain (extras role); lainnya: logam tidak diwarnai
      if (mt.userData.part === 'thread') { mt.userData.tint = hexStr ? threadHex(hexStr) : null; mt.userData.tintTex = false; return; }   // benang jahit: warna kain/kulit, sedikit lebih terang
      if (!mt.userData.map0 && mt.map) mt.userData.map0 = mt.map;
      skinMat(mt, kind === 'leather' && hexStr ? 'leather' : kind === 'plain' ? 'plain' : 'fabric', hexStr);
      if (mt.userData.leather || mt.userData.skin2) { mt.userData.tint = (mt.userData.part === 'pillow' && pilHex) || hexStr; mt.userData.tintTex = false; return; }   // kulit: warna rata
      var tex = !!(mt.map || mt.userData.map0), hx = mt.userData.part === 'pillow' && pilHex ? pilHex : hexStr;
      mt.userData.tint = hx || null; mt.userData.tintTex = tex;
      if (!tex) return;
      if (!mt.userData.map0) mt.userData.map0 = mt.map;
      if (hx && mt.userData.mapN === undefined) mt.userData.mapN = normalMap(mt.userData.map0);
      var want = hx ? mt.userData.mapN || mt.userData.map0 : mt.userData.map0;
      if (mt.map !== want) { mt.map = want; mt.needsUpdate = true; }
    });
    applyWB(obj, dur == null ? .8 : dur);
  }

  /* ---------------------------------------------------------------- tema terang / gelap */
  function setTheme(name, dur) {
    if (!THEMES[name]) name = 'dark';
    themeName = name;
    var th = THEMES[name], d = dur == null ? 1.2 : dur;
    var to = function (c, hexStr) { var v = col(hexStr); tw(c, { r: v.r, g: v.g, b: v.b, duration: d, ease: 'power2.inOut' }); };
    to(scene.background, th.bg); to(scene.fog.color, th.bg); to(mats.floor.color, th.floor); to(O.disc.material.color, th.disc); to(L.hemi.groundColor, th.hemiG);
    tw(theme, { halo: th.halo, exp: th.exp, env: th.env, duration: d, ease: 'power2.inOut' });
    if (CS.plane) tw(CS.plane.material, { opacity: name === 'light' ? .72 : 1, duration: d });
    var old = O.wall.material.map; O.wall.material.map = canvasTex(16, 512, backdrop); O.wall.material.needsUpdate = true; if (old) old.dispose();
    horizonColor(d); gridLook(d);
  }

  /* ---------------------------------------------------------------- kamera membingkai objek */
  var camTw = null, orbit = false;
  function frameItem(b, dur, ease) {
    b = b || (item && item.userData.bounds) || cubixBounds();
    if (st.kind === 'custom' && item) item.userData.frameB = { w: b.w, h: b.h, d: b.d };   // CZ-F: pembanding untuk kamera ikut slider
    if (HUM.on && st.kind !== 'map' && !(st.kind === 'room' && RS.on)) b = { w: b.w + HUM.hw * 2 + .5, h: Math.max(b.h, 1.25), d: b.d };   // manikin di samping: bingkai lebih lebar & tinggi (kepala tidak tertutup kartu ukuran)
    var portrait = W / H < .9;
    if (st.kind === 'map') {
      var freeW = Math.max(200, W - inset.l - inset.r);
      // peta dimiringkan agar terbaca sebagai objek 3D; lebar Jawa ±10.6 unit mengisi ruang kosong
      var vfm = Math.tan(16 * Math.PI / 180) * 2, fill = portrait ? .98 : .9;
      var dm = 10.6 * H / (fill * freeW * vfm);
      return animView({ tx: -.6, ty: 0, tz: .1, dist: clamp(dm, 5, 40), yaw: 0, pitch: portrait ? .95 : .62, fov: 32 }, dur);
    }
    var fov = portrait ? 38 : 30, vf = Math.tan(fov * Math.PI / 360) * 2;
    var fw = Math.max(200, W - inset.l - inset.r), fh = Math.max(200, H - inset.t - inset.b);
    var tight = inset.r > 0 || inset.b > 200;            // ada panel → objek dibingkai lebih dekat
    var kh = st.kind === 'art' ? 1.45 : tight ? 2.3 : 3.6, kw = st.kind === 'art' ? 1.3 : tight ? 1.6 : 2.25;
    if (b.lamp) { kh = tight ? 1.45 : 2; kw = tight ? 1.3 : 1.7; }   // lampu: fokus rapat
    if (portrait) { kw = st.kind === 'art' ? 1.15 : st.kind === 'model' || st.kind === 'cubix' || st.kind === 'custom' ? 1.5 : 1.3; kh = st.kind === 'art' ? 1.3 : 1.9; }
    var big = Math.max(b.w, b.h), mg = Math.min(1, big / .5);   // barang kecil (gelas, baterai): margin ikut ukuran → tidak tampak mungil
    var needH = b.h * kh + .3 * mg, needW = (b.w * kw + .2 * mg) * (H / W);
    var span = Math.max(needH * H / fh, needW * W / fw);
    var dist = span / vf;
    var turn = st.kind === 'cubix' || st.kind === 'cubixcfg' || st.kind === 'model' || st.kind === 'custom';   // objek 3D sungguhan: tampak 3/4
    var yaw = b.yaw != null ? b.yaw : turn ? -.3 : 0, pitch = b.pitch != null ? b.pitch : turn ? .17 : .09;
    if (st.kind === 'room' && RS.on) { yaw = .5; pitch = .2; }   // ruangan: tampak 3/4 dari kanan depan → tembok kiri & belakang terlihat
    if (st.kind === 'custom' || portrait && !b.lamp && (st.kind === 'model' || st.kind === 'cubix')) { var fc = fitCustom(b, yaw, pitch, fov, fw, fh, b.d * .12); return animView({ tx: 0, ty: fc.ty, tz: b.d * .12, dist: fc.dist, yaw: yaw, pitch: pitch, fov: fov }, dur, ease); }
    animView({ tx: 0, ty: LIFT + (b.y0 || 0) + b.h * .48, tz: turn ? b.d * .12 : 0, dist: clamp(dist, Math.min(b.lamp ? 1 : 2.2, Math.max(.35, big * 2.6)), st.kind === 'room' ? 40 : 16), yaw: yaw, pitch: pitch, fov: fov }, dur);
  }
  /* CZ-F: bingkai Customize dari proyeksi nyata (kotak objek + tepi podium) ke ruang kosong layar. Semua muat (<= 82 % lebar,
     <= 80 % tinggi); objek sendiri <= 66 % lebar / 56 % tinggi: kursi & nakas tidak mungil, meja tidak memotong podium,
     lemari tidak menyentuh tepi atas. Titik pandang digeser agar gabungan objek + podium berada di tengah ruang kosong. */
  var FV = { e: new T.Vector3(), x: new T.Vector3(), y: new T.Vector3(), z: new T.Vector3(), p: new T.Vector3(), up: new T.Vector3(0, 1, 0) };
  function fitCustom(b, yaw, pitch, fov, fw, fh, tz) {
    var y0 = LIFT + (b.y0 || 0), obj = [], pl = [], i, r = (st.plR || 0) * 1.03;   // tepi bawah cakram 1,02 × jari-jari
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { obj.push([sx * b.w / 2, y0, sz * b.d / 2], [sx * b.w / 2, y0 + b.h, sz * b.d / 2]); }); });
    if (O.plinth.visible && r > .01) for (i = 0; i < 24; i++) { var a = i / 24 * Math.PI * 2; pl.push([Math.cos(a) * r, .062, Math.sin(a) * r], [Math.cos(a) * r, 0, Math.sin(a) * r]); }
    var all = obj.concat(pl), ppx = H / 2 / Math.tan(fov * Math.PI / 360), pw = W / H < .9 ? .47 : .41, ow = W / H < .9 ? .82 : .66;   // MOB: layar tegak sempit → podium boleh hampir selebar layar, objek lebih besar
    FV.z.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    FV.x.crossVectors(FV.up, FV.z).normalize(); FV.y.crossVectors(FV.z, FV.x);
    function ext(pts, ty, dist) {   // batas proyeksi dalam px dari pusat ruang kosong (setViewOffset memusatkan ke sana)
      FV.e.set(0, ty, tz).addScaledVector(FV.z, dist);
      var e = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
      for (var k = 0; k < pts.length; k++) {
        FV.p.set(pts[k][0], pts[k][1], pts[k][2]).sub(FV.e);
        var dz = -FV.p.dot(FV.z); if (dz < .05) return null;
        var sx = FV.p.dot(FV.x) / dz * ppx, sy = FV.p.dot(FV.y) / dz * ppx;
        if (sx < e.x0) e.x0 = sx; if (sx > e.x1) e.x1 = sx; if (sy < e.y0) e.y0 = sy; if (sy > e.y1) e.y1 = sy;
      }
      return e;
    }
    function fits(ty, dist) {
      var a = ext(all, ty, dist), o = ext(obj, ty, dist);
      return !!(a && o) && Math.max(-a.x0, a.x1) <= fw * pw && Math.max(-a.y0, a.y1) <= fh * .4 && o.x1 - o.x0 <= fw * ow && o.y1 - o.y0 <= fh * .56;
    }
    var ty = y0 + b.h * .48, dist = 4;
    for (var it = 0; it < 3; it++) {
      var lo = .3, hi = 40;
      for (var s = 0; s < 26; s++) { var m = (lo + hi) / 2; if (fits(ty, m)) hi = m; else lo = m; }
      dist = hi;
      var ea = ext(all, ty, dist); if (!ea) break;
      ty += (ea.y1 + ea.y0) / 2 / ppx * dist;
    }
    return { dist: clamp(dist, .6, b.far || 16), ty: ty };   // b.far: sofa sectional 4,7 m di jendela ponsel butuh jarak > 16
  }
  // CZ-G1: tone mapping panggung Customize ('neutral' | 'aces') + faktor paparan Neutral (ACES r147 sudah mengali 1/0,6 di dalam)
  var TONE = { custom: 'aces', k: 1.2 };   // diukur 25 Okt: ACES + WB penuh paling dekat ke swatch (Neutral tidak lebih akurat & membuat latar jingga)
  XW.wbc = function (k, ms, mg) {   // uji kalibrasi — C106: WBC lama sudah tidak ada (dulu ReferenceError); k = kekuatan WB cahaya produk 0..1, ms/mg = desaturasi/gain F0 logam
    if (ms != null) WBL.met.value.x = +ms; if (mg !== undefined) WBL.mg = mg == null ? null : +mg;   // mg null = kembali otomatis
    if (k != null) { WBL.kT = clamp(+k, 0, 1); setWB(WBL.tint); if (item) item.traverse(function (o) { if (o.userData.mats) applyWB(o); }); }
    return { k: +WBL.k.toFixed(3), kT: WBL.kT, met: WBL.met.value.toArray(), wb: WB.toArray().map(function (v) { return +v.toFixed(3); }), dif: WBL.dif.value.toArray().map(function (v) { return +v.toFixed(3); }), spec: WBL.spec.value.toArray().map(function (v) { return +v.toFixed(3); }) };
  };
  XW.tone = function (mode, k) { if (mode) TONE.custom = mode; if (k != null) TONE.k = +k; return { custom: TONE.custom, k: TONE.k }; };
  // uji & label: titik dunia → piksel layar (memperhitungkan pergeseran pusat pandang)
  XW.project = function (x, y, z) { var v = new T.Vector3(x, y, z); camera.updateMatrixWorld(); v.project(camera); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, lift: LIFT }; };
  function animView(to, dur, ease) {
    if (camTw && camTw.kill) camTw.kill();
    if (orbit) setOrbit(false, true);
    if (!G || XW.reduced || !dur) { Object.assign(view, to); return; }
    to.duration = dur; to.ease = ease || 'power3.inOut';
    camTw = G.to(view, to);
  }
  function setOrbit(on, keep) {
    if (!controls || on === orbit) return;
    orbit = on; controls.enabled = on;
    if (on) { controls.target.set(view.tx, view.ty, view.tz); controls.update(); }
    else if (keep) {
      var o = camera.position.clone().sub(controls.target), r = o.length();
      view.dist = r; view.pitch = Math.asin(clamp(o.y / r, -1, 1)); view.yaw = Math.atan2(o.x, o.z);
      view.tx = controls.target.x; view.ty = controls.target.y; view.tz = controls.target.z;
    }
  }

  /* ---------------------------------------------------------------- suasana */
  // hdr = lingkungan HDRI (lihat HDR di bawah) · tint = warna cahaya lingkungan (sRGB)
  var MOODS = {
    siang: { key: 2.3, keyC: '#fff1e2', hemi: .45, fill: .55, env: .7, exp: 1.0, halo: .7, hdr: 'room', tint: '#fff8f0' },
    senja: { key: 1.55, keyC: '#ffd6aa', hemi: .22, fill: .3, env: .42, exp: .96, halo: 1, hdr: 'studio', tint: '#ffe6cc' },
    malam: { key: .8, keyC: '#ffc48a', hemi: .08, fill: .14, env: .2, exp: .92, halo: .55, hdr: 'studio', tint: '#ffd2a4' }
  };
  /* ---------------------------------------------------------------- lingkungan HDRI (CC0 Poly Haven, assets/library/hdri)
     RGBELoader dimuat malas; HDRI 512×256 dipasang di bola yang diputar (cahaya kunci kanan-depan, dinding
     terang kiri) lalu PMREM → scene.environment (cache per suasana). k = penyama terang: irradiansi depan
     setara RoomEnvironment lama, jadi envMapIntensity material tetap. Latar tetap ruang gelap / ivory.
     Sebelum siap, bila gagal, atau dari file:// tetap RoomEnvironment. */
  var HDR = { studio: { f: 'studio_small_09_512.hdr', k: 1.136, rot: -1.55 }, room: { f: 'brown_photostudio_02_512.hdr', k: 1.066, rot: -2.74 } };
  var hdrP = {}, envC = {}, moodName = 'senja';
  function hdrTex(id) {
    if (!hdrP[id]) {
      hdrP[id] = (T.RGBELoader ? Promise.resolve() : addScript('loaders/RGBELoader.js')).then(function () {
        return new Promise(function (res, rej) { new T.RGBELoader().load((window.XTEX ? XTEX.root : '../') + 'assets/library/hdri/' + HDR[id].f, res, null, rej); });
      });
      hdrP[id].catch(function () { if (window.console) console.warn('[XW] HDRI gagal dimuat, tetap RoomEnvironment:', HDR[id].f); });
    }
    return hdrP[id];
  }
  function envFor(m) {
    var key = m.hdr + m.tint;
    if (envC[key]) return Promise.resolve(envC[key]);
    if (location.protocol === 'file:' || !HDR[m.hdr]) return Promise.reject(new Error('tanpa HDRI'));
    return hdrTex(m.hdr).then(function (tex) {
      if (envC[key]) return envC[key];
      var es = new T.Scene(), sp = new T.Mesh(new T.SphereGeometry(10, 48, 24), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, toneMapped: false }));
      sp.rotation.y = HDR[m.hdr].rot; sp.material.color.copy(col(m.tint)).multiplyScalar(HDR[m.hdr].k); es.add(sp);
      var pm = new T.PMREMGenerator(renderer), rt = pm.fromScene(es, .02, .1, 50);
      pm.dispose(); sp.geometry.dispose(); sp.material.dispose();
      envC[key] = rt.texture; return rt.texture;
    });
  }
  // tampilan render: HDRI suasana, bayangan kontak, ambient occlusion — bisa dimatikan (XW.setLook)
  var LOOK = { hdr: false, contact: false, ao: false };   // bawaan Klasik (seperti semula); Realistis = semua aktif
  /* UP6 (24 Okt): lingkungan Klasik (RoomEnvironment) diwarnai sesuai suasana, sama seperti jalur HDRI.
     Sebab: white balance (setWB) mendinginkan material untuk mengimbangi lampu hangat; dengan lingkungan netral,
     bagian teduh (panel bawah GUISE, sisi dalam lengan) hanya menerima pendinginan → kain krem terlihat kebiruan. */
  var roomEnvC = {};
  function roomEnvFor(tintHex) {
    if (!T.RoomEnvironment || !renderer) return O.roomEnv || null;
    if (roomEnvC[tintHex]) return roomEnvC[tintHex];
    var re = new T.RoomEnvironment(), t = col(tintHex || '#ffffff'), dis = [];
    re.traverse(function (o) {
      if (o.isLight && o.color) o.color.multiply(t);
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.color) m.color.multiply(t); if (m.emissive) m.emissive.multiply(t); if (dis.indexOf(m) < 0) dis.push(m); });
      if (o.geometry && dis.indexOf(o.geometry) < 0) dis.push(o.geometry);
    });
    var pm = new T.PMREMGenerator(renderer), tex = pm.fromScene(re, .04).texture;
    pm.dispose(); dis.forEach(function (x) { if (x.dispose) x.dispose(); });
    return (roomEnvC[tintHex] = tex);
  }
  function setEnv(name) {
    if (!LOOK.hdr) { var re = roomEnvFor((MOODS[name] || MOODS.senja).tint); if (re) scene.environment = re; else if (O.roomEnv) scene.environment = O.roomEnv; return; }
    envFor(MOODS[name] || MOODS.senja).then(function (t) { if (moodName === name && LOOK.hdr) scene.environment = t; }, function () {});
  }
  var mood = Object.assign({}, MOODS.senja);
  setWB(MOODS.senja.tint);
  function buildLights() {
    L.hemi = new T.HemisphereLight(col('#d8c7ad'), col('#140f0b'), .22); scene.add(L.hemi);
    L.key = new T.SpotLight(col('#ffd6aa'), 1.55, 0, .5, .9, 1);
    L.key.position.set(2.6, 6.2, 4.2); L.key.target.position.set(0, .3, 0);
    L.key.castShadow = true; L.key.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
    L.key.shadow.bias = -.0004; L.key.shadow.normalBias = .02; L.key.shadow.camera.near = 2; L.key.shadow.camera.far = 16;
    scene.add(L.key, L.key.target);
    L.fill = new T.SpotLight(col('#e9d8c2'), .3, 0, .8, 1, 1); L.fill.position.set(-3.8, 1.8, 6); L.fill.target.position.set(0, .45, 0); scene.add(L.fill, L.fill.target);
    L.rim = new T.DirectionalLight(col('#a7b4c4'), .3); L.rim.position.set(-4, 3.5, -4); scene.add(L.rim);
  }
  function setMood(name, dur) {
    var m = MOODS[name] || MOODS.senja, c = col(m.keyC), d = dur == null ? 1.5 : dur;
    moodName = MOODS[name] ? name : 'senja'; setEnv(moodName);
    tw(mood, { key: m.key, hemi: m.hemi, fill: m.fill, env: m.env, exp: m.exp, halo: m.halo, duration: d, ease: 'power2.inOut' });
    tw(L.key.color, { r: c.r, g: c.g, b: c.b, duration: d });
    WBL.kT = 1; setWB(m.tint); if (item) item.traverse(function (o) { if (o.userData.mats) applyWB(o, d); });   // C106: suasana → cahaya produk dinetralkan
  }

  /* ---------------------------------------------------------------- layar penuh (dipakai bayangan kontak & pasca-proses) */
  var VQ = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  var FQ = null;
  function quad(mat, target) {
    if (!FQ) { FQ = { s: new T.Scene(), c: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: new T.Mesh(new T.PlaneGeometry(2, 2)) }; FQ.m.frustumCulled = false; FQ.s.add(FQ.m); }
    FQ.m.material = mat; renderer.setRenderTarget(target || null); renderer.render(FQ.s, FQ.c);
  }
  // blur gauss 9 ketuk (dir = langkah texel), juga untuk alpha
  var BLUR9 = 'uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;\n' +
    'void main() { vec4 s = texture2D(tDiffuse, vUv) * .2270270;\n' +
    ' s += (texture2D(tDiffuse, vUv + dir * 1.3846154) + texture2D(tDiffuse, vUv - dir * 1.3846154)) * .3162162;\n' +
    ' s += (texture2D(tDiffuse, vUv + dir * 3.2307692) + texture2D(tDiffuse, vUv - dir * 3.2307692)) * .0702703;\n' +
    ' gl_FragColor = s; }';

  /* ---------------------------------------------------------------- bayangan kontak di panggung
     Kamera ortografis dari bawah merekam bagian objek 3D yang ≤ 35 cm di atas panggung sebagai bayangan
     lembut (blur dua kali). Hanya dirender ulang bila objek bergerak / berganti / dibangun ulang.
     Foto potong, karya & peta tetap memakai bayangan bulat (blob). Kualitas 0 → blob saja. */
  var CS = { on: false, sig: '', H: .35, N: 256 };
  function buildContact() {
    var mk = function () { var r = new T.WebGLRenderTarget(CS.N, CS.N); r.texture.generateMipmaps = false; return r; };
    CS.rt = mk(); CS.rtB = mk();
    CS.g = new T.Group(); CS.g.position.y = LIFT + .0015; scene.add(CS.g);
    CS.plane = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ map: CS.rt.texture, transparent: true, depthWrite: false, opacity: 1, toneMapped: false }));
    CS.plane.renderOrder = 1; CS.plane.userData.noPick = true; CS.plane.visible = false; CS.g.add(CS.plane);
    CS.cam = new T.OrthographicCamera(-.5, .5, .5, -.5, 0, CS.H); CS.cam.rotation.x = Math.PI / 2; CS.g.add(CS.cam);
    CS.depth = new T.MeshDepthMaterial(); CS.dark = { value: 1.5 };
    CS.depth.onBeforeCompile = function (sh) {
      sh.uniforms.darkness = CS.dark;
      sh.fragmentShader = 'uniform float darkness;\n' + sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), pow( 1.0 - fragCoordZ, 1.6 ) * darkness );');
    };
    CS.depth.depthTest = CS.depth.depthWrite = false;
    CS.blur = new T.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, dir: { value: new T.Vector2() } }, vertexShader: VQ, fragmentShader: BLUR9, depthTest: false, depthWrite: false });
  }
  var tmpC = new T.Color();
  function contactBlur(px) {
    CS.blur.uniforms.tDiffuse.value = CS.rt.texture; CS.blur.uniforms.dir.value.set(px / CS.N, 0); quad(CS.blur, CS.rtB);
    CS.blur.uniforms.tDiffuse.value = CS.rtB.texture; CS.blur.uniforms.dir.value.set(0, px / CS.N); quad(CS.blur, CS.rt);
  }
  function updateContact() {
    if (!CS.plane) return;
    var three = /^(cubix|cubixcfg|custom|model)$/.test(st.kind), on = CS.on && item && item.visible && three && item.position.y > -.45;
    CS.plane.visible = !!on;
    if (!on) { CS.sig = ''; return; }
    var b = item.userData.bounds || cubixBounds(), S = Math.sqrt(b.w * b.w + b.d * b.d) + .8, sp = item.userData.spin;
    var sig = [item.uuid, item.position.y.toFixed(3), sp ? sp.rotation.y.toFixed(3) : '', S.toFixed(2), item.userData.built ? (item.userData.built.group || item).uuid : '', item.userData.part ? item.userData.part.uuid : '', item.userData.vs ? item.userData.vs.sig : '', st.kind === 'custom' ? MPH.n : ''].join('|');
    if (item.userData.built && item.userData.built.motions) item.userData.built.motions.forEach(function (m) { sig += ',' + (m.lin == null ? m.t : m.lin).toFixed(3); });
    if (item === O.cubix) Object.keys(slots).forEach(function (k) { var p = slots[k].position; sig += ',' + k + p.x.toFixed(3) + p.y.toFixed(3); });
    if (sig === CS.sig) return;
    CS.sig = sig;
    CS.plane.scale.set(S, -1, S);
    CS.cam.left = CS.cam.bottom = -S / 2; CS.cam.right = CS.cam.top = S / 2; CS.cam.updateProjectionMatrix();
    var vis = scene.children.map(function (o) { var v = o.visible; o.visible = o === item; return v; }), hid = [];
    item.traverse(function (o) { if (o.userData.blob && o.visible) { o.visible = false; hid.push(o); } });
    var bg = scene.background, fog = scene.fog, ca = renderer.getClearAlpha(), au = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(tmpC);
    scene.background = null; scene.fog = null; scene.overrideMaterial = CS.depth; renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(CS.rt); renderer.clear(); renderer.render(scene, CS.cam);
    scene.overrideMaterial = null;
    contactBlur(2.2); contactBlur(.9);
    renderer.setRenderTarget(null); renderer.setClearColor(tmpC, ca); renderer.shadowMap.autoUpdate = au;
    scene.background = bg; scene.fog = fog;
    scene.children.forEach(function (o, i) { o.visible = vis[i]; });
    hid.forEach(function (o) { o.visible = true; });
  }

  /* ---------------------------------------------------------------- pasca-proses (kualitas 2, desktop, WebGL2)
     Adegan → target HalfFloat MSAA 4× + depth (nilai sRGB) → AO (SAO ringan: setengah resolusi, 12 sampel, normal dari
     depth) → blur bilateral 2 arah → komposit: warna × AO + dither halus → layar. Tone mapping ACES
     tetap di shader material (sama seperti render langsung). AO hanya untuk objek 3D — foto potong, karya
     & peta tidak (PP.mix → 0). Tanpa WebGL2 / float RT, ponsel, atau kualitas < 2 → render langsung. */
  var PP = { ok: false, on: false, mix: 0, w: 0, h: 0 };
  var AOF = 'uniform sampler2D tDepth; uniform mat4 projInv; uniform vec2 texel, psc, fade; uniform float radius, bias, intensity; varying vec2 vUv;\n' +
    'vec3 vpos(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 p = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }\n' +
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' +
    'void main() {\n' +
    ' float d = texture2D(tDepth, vUv).x; if (d > .99999) { gl_FragColor = vec4(1.0, 1e4, 0.0, 1.0); return; }\n' +
    ' vec3 P = vpos(vUv);\n' +
    ' vec3 r = vpos(vUv + vec2(texel.x, 0.0)) - P, l = P - vpos(vUv - vec2(texel.x, 0.0)), u = vpos(vUv + vec2(0.0, texel.y)) - P, w = P - vpos(vUv - vec2(0.0, texel.y));\n' +
    ' vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(w.z) ? u : w));\n' +
    ' vec2 rv = min(psc * radius / -P.z, vec2(.12));\n' +
    ' float a0 = hash(gl_FragCoord.xy) * 6.2832, occ = 0.0;\n' +
    ' for (int i = 0; i < 12; i++) {\n' +
    '  float t = (float(i) + .5) / 12.0, a = a0 + float(i) * 2.39996;\n' +
    '  vec3 v = vpos(vUv + vec2(cos(a), sin(a)) * sqrt(t) * rv) - P; float L = length(v);\n' +
    '  occ += max(0.0, dot(v, N) / (L + 1e-4) - bias) * clamp(1.0 - L / radius, 0.0, 1.0);\n' +
    ' }\n' +
    ' occ *= 1.0 - smoothstep(fade.x, fade.y, -P.z);\n' +   // AO hanya di sekitar objek, bukan dinding jauh
    ' gl_FragColor = vec4(clamp(1.0 - occ / 12.0 * intensity, 0.0, 1.0), -P.z, 0.0, 1.0);\n' +
    '}';
  var AOB = 'uniform sampler2D tAO; uniform vec2 dir; varying vec2 vUv;\n' +
    'void main() { vec4 c = texture2D(tAO, vUv); float z = c.g, s = c.r * .2270270, ws = .2270270;\n' +
    ' for (int i = 1; i <= 4; i++) { float k = i == 1 ? .1945946 : i == 2 ? .1216216 : i == 3 ? .0540541 : .0162162;\n' +
    '  vec4 a = texture2D(tAO, vUv + dir * float(i)), b = texture2D(tAO, vUv - dir * float(i));\n' +
    '  float wa = k * max(0.0, 1.0 - abs(a.g - z) / (z * .04)), wb = k * max(0.0, 1.0 - abs(b.g - z) / (z * .04));\n' +
    '  s += a.r * wa + b.r * wb; ws += wa + wb; }\n' +
    ' gl_FragColor = vec4(s / ws, z, 0.0, 1.0); }';
  var OUTF = 'uniform sampler2D tColor, tAO; uniform float aoMix; varying vec2 vUv;\n' +
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' +
    'void main() { vec4 c = texture2D(tColor, vUv); float ao = texture2D(tAO, vUv).r;\n' +
    ' gl_FragColor = vec4(c.rgb * mix(1.0, ao, aoMix) + (hash(gl_FragCoord.xy) - .5) / 255.0, 1.0); }';
  function ppInit() {
    var gl = renderer.getContext();
    if (!renderer.capabilities.isWebGL2 || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return;
    var sm = function (f, u) { return new T.ShaderMaterial({ uniforms: u, vertexShader: VQ, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false }); };
    PP.aoM = sm(AOF, { tDepth: { value: null }, projInv: { value: new T.Matrix4() }, texel: { value: new T.Vector2() }, psc: { value: new T.Vector2() }, fade: { value: new T.Vector2(8, 10) }, radius: { value: .3 }, bias: { value: .1 }, intensity: { value: 2 } });
    PP.blM = sm(AOB, { tAO: { value: null }, dir: { value: new T.Vector2() } });
    PP.outM = sm(OUTF, { tColor: { value: null }, tAO: { value: null }, aoMix: { value: 0 } });
    PP.ok = true;
  }
  var v2 = new T.Vector2();
  function ppSize() {
    var s = renderer.getDrawingBufferSize(v2), w = s.x, h = s.y;
    if (PP.rt && PP.w === w && PP.h === h) return;
    if (PP.rt) { PP.rt.depthTexture.dispose(); PP.rt.dispose(); PP.a.dispose(); PP.b.dispose(); }
    PP.w = w; PP.h = h;
    PP.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 });
    // material menulis nilai ter-encode sRGB (seperti ke kanvas) → pembauran transparan (halo, blob, bayangan
    // kontak) identik dengan render langsung; r147 hanya memakai encoding target bila isXRRenderTarget
    PP.rt.isXRRenderTarget = true; PP.rt.texture.encoding = T.sRGBEncoding;
    PP.rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
    var hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
    PP.a = new T.WebGLRenderTarget(hw, hh, { type: T.HalfFloatType, depthBuffer: false }); PP.b = PP.a.clone();
    PP.a.texture.generateMipmaps = PP.b.texture.generateMipmaps = false;
  }
  function draw() {
    if (O.classic && O.classic.visible) O.classic.userData.cU.uCam.value.set(camera.position.x, camera.position.z);   // C81: lantai Classic terang di sisi kamera
    if (FR.m) {
      FR.m.visible = FR.lv > 0 && st.kind !== 'room' && st.kind !== 'map'; FR.m.position.y = (O.floor ? O.floor.position.y : 0) + .0015;
      if (FR.m.visible) { var fz = frSize(); if (fz[0] !== FR.w || fz[1] !== FR.h) { FR.w = fz[0]; FR.h = fz[1]; FR.m.getRenderTarget().setSize(FR.w, FR.h); } }   // C78: tajam di ukuran layar mana pun
    }
    if (!PP.on || !PP.rt) { renderer.setRenderTarget(null); renderer.render(scene, camera); dimDraw(false); return; }
    renderer.setRenderTarget(PP.rt); renderer.render(scene, camera);
    var ao = PP.mix > .01;
    if (ao) {
      var U = PP.aoM.uniforms, pm = camera.projectionMatrix.elements;
      U.tDepth.value = PP.rt.depthTexture; U.projInv.value.copy(camera.projectionMatrixInverse);
      U.texel.value.set(1 / PP.w, 1 / PP.h); U.psc.value.set(pm[0] * .5, pm[5] * .5);
      var cd = view.dist * st.zoomC; U.fade.value.set(cd + 1.8, cd + 3.6);
      quad(PP.aoM, PP.a);
      PP.blM.uniforms.tAO.value = PP.a.texture; PP.blM.uniforms.dir.value.set(1 / PP.a.width, 0); quad(PP.blM, PP.b);
      PP.blM.uniforms.tAO.value = PP.b.texture; PP.blM.uniforms.dir.value.set(0, 1 / PP.a.height); quad(PP.blM, PP.a);
    }
    PP.outM.uniforms.tColor.value = PP.rt.texture; PP.outM.uniforms.tAO.value = PP.a.texture; PP.outM.uniforms.aoMix.value = ao ? PP.mix : 0;
    quad(PP.outM, null);
    dimDraw(true);
  }

  /* ---------------------------------------------------------------- garis ukur di dalam panggung (v10, pemilik 19 Des)
     "seharusnya garis2 measurement tidak di atas benda. benda selalu menutupi garis, hanya apabila dia berada di posisi nya
     baru berada di atas barang." Garis dan ujungnya dulu digambar app.js di lapisan SVG (selalu di atas furnitur). Kini
     digambar di sini sebagai pita setebal 1 px layar pada kedalaman aslinya dan diuji terhadap kedalaman panggung: bagian
     garis yang berada di belakang furnitur tertutup. Label dan garis penunjuk label tetap di SVG app.js.
     Tanpa pasca-proses: uji kedalaman perangkat keras (kedalaman panggung masih ada di kanvas). Dengan pasca-proses
     (AO): panggung digambar ke PP.rt, jadi kedalamannya dibaca dari PP.rt.depthTexture di shader. */
  var DL = { n: 0, max: 640, m: null, k: 0, th: null, leads: null, line: [220 / 255, 197 / 255, 156 / 255, .4], tick: [220 / 255, 197 / 255, 156 / 255, .5], lead: [220 / 255, 197 / 255, 156 / 255, .225] };
  XW.setDimLeads = function (a) { DL.leads = a && a.length ? a : null; };   // garis penunjuk label dari app.js (titik layar + kedalaman garisnya)
  function dimInit() {
    DL.pos = new Float32Array(DL.max * 18); DL.col = new Float32Array(DL.max * 24);
    DL.geo = new T.BufferGeometry();
    DL.geo.setAttribute('position', new T.BufferAttribute(DL.pos, 3).setUsage(T.DynamicDrawUsage));
    DL.geo.setAttribute('col', new T.BufferAttribute(DL.col, 4).setUsage(T.DynamicDrawUsage));
    DL.m = new T.ShaderMaterial({
      uniforms: { tDepth: { value: null }, res: { value: new T.Vector2(1, 1) }, useTex: { value: 0 }, fade: { value: 0 } },
      vertexShader: 'attribute vec4 col; varying vec4 vC; void main() { vC = col; gl_Position = vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDepth; uniform vec2 res; uniform float useTex; uniform float fade; varying vec4 vC;\n' +
        'void main() { if (useTex > .5 && gl_FragCoord.z > texture2D(tDepth, gl_FragCoord.xy / res).x + .000004) discard; gl_FragColor = vec4(vC.rgb, vC.a * fade); }',
      transparent: true, depthWrite: false, depthTest: true, toneMapped: false, side: T.DoubleSide   // pita dibuat di ruang layar: arah putarannya tidak tentu
    });
    DL.mesh = new T.Mesh(DL.geo, DL.m); DL.mesh.frustumCulled = false;
    DL.s = new T.Scene(); DL.s.add(DL.mesh); DL.c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  function dimQuad(ax, ay, az, bx, by, bz, c) {
    if (DL.n >= DL.max) return;
    var dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy) || 1, px = -dy / l * .5, py = dx / l * .5;   // lebar 1 px layar (stroke-width 1 SVG v5)
    var P = [ax + px, ay + py, az, ax - px, ay - py, az, bx + px, by + py, bz, bx - px, by - py, bz], idx = [0, 1, 2, 2, 1, 3];
    for (var j = 0; j < 6; j++) {
      var k = idx[j] * 3, o = (DL.n * 6 + j) * 3, q = (DL.n * 6 + j) * 4;
      DL.pos[o] = P[k] / W * 2 - 1; DL.pos[o + 1] = 1 - P[k + 1] / H * 2; DL.pos[o + 2] = P[k + 2];
      DL.col[q] = c[0]; DL.col[q + 1] = c[1]; DL.col[q + 2] = c[2]; DL.col[q + 3] = c[3];
    }
    DL.n++;
  }
  // sama dengan app.js renderDims: garis yang kedua ujungnya di depan kamera dan ≥ 8 px di layar; ujung = garis tegak 5 px tiap sisi
  function dimBuild(segs) {
    DL.n = 0;
    if (!segs || !segs.length) { DL.k = 0; return; }
    if (!DL.m) dimInit();
    var th = document.documentElement.getAttribute('data-theme') || 'dark';
    if (th !== DL.th) {   // warna ujung = --gold-hi tema (seperti .dims line.t), 50 % (stroke-opacity v5)
      DL.th = th; var gc = new T.Color(); try { gc.setStyle(getComputedStyle(document.documentElement).getPropertyValue('--gold-hi').trim() || '#dcc59c'); } catch (e) { gc.setStyle('#dcc59c'); }
      DL.tick = [gc.r, gc.g, gc.b, .5];
    }
    segs.forEach(function (q) {
      if (!q.a.v || !q.b.v) return;
      var dx = q.b.x - q.a.x, dy = q.b.y - q.a.y, len = Math.sqrt(dx * dx + dy * dy); if (len < 8) return;
      var nx = -dy / len * 5, ny = dx / len * 5;
      dimQuad(q.a.x, q.a.y, q.a.z, q.b.x, q.b.y, q.b.z, DL.line);
      dimQuad(q.a.x + nx, q.a.y + ny, q.a.z, q.a.x - nx, q.a.y - ny, q.a.z, DL.tick);
      dimQuad(q.b.x + nx, q.b.y + ny, q.b.z, q.b.x - nx, q.b.y - ny, q.b.z, DL.tick);
    });
    // garis penunjuk label: putus-putus 2 px / 3 px (.dims line.ld v5), seluruhnya pada kedalaman titik di garis ukurnya
    (DL.leads || []).forEach(function (l) {
      var dx = l.ex - l.x, dy = l.ey - l.y, len = Math.sqrt(dx * dx + dy * dy); if (!(len > 1)) return;
      for (var d = 0; d < len; d += 5) { var e = Math.min(len, d + 2); dimQuad(l.x + dx * d / len, l.y + dy * d / len, l.z, l.x + dx * e / len, l.y + dy * e / len, l.z, DL.lead); }
    });
    DL.geo.attributes.position.needsUpdate = true; DL.geo.attributes.col.needsUpdate = true;
    DL.geo.setDrawRange(0, DL.n * 6);
    DL.k = Math.min(1, DL.k + .06);   // muncul perlahan seperti lapisan SVG (.dims: opacity .5 s)
  }
  function dimDraw(pp) {
    if (!DL.n || !DL.m) return;
    var U = DL.m.uniforms;
    U.fade.value = DL.k; U.useTex.value = pp ? 1 : 0;
    if (pp) { U.tDepth.value = PP.rt.depthTexture; renderer.getDrawingBufferSize(U.res.value); }   // gl_FragCoord dalam piksel kanvas → uv 0–1 pada tekstur kedalaman berapa pun ukurannya
    DL.m.depthTest = !pp;
    var ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(null); renderer.render(DL.s, DL.c);
    renderer.autoClear = ac;
  }

  /* ---------------------------------------------------------------- loop */
  var v3 = new T.Vector3();
  function project(v) { v3.copy(v).project(camera); return { x: (v3.x * .5 + .5) * W, y: (-v3.y * .5 + .5) * H, z: v3.z, v: v3.z > -1 && v3.z < 1 }; }
  var idleT = 0, upT = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || XW.paused) { last = now; return; }
    // tidak ada sentuhan/gerak ≥ 10 dtk → render setengah kecepatan (GPU lebih dingin, baterai awet)
    var idle = now - XW.lastInput > 10000 && !st.drag && !(st.autoV > .001);   // C105: podium berputar otomatis → tetap 60 fps (setengah kecepatan = patah-patah)
    if (idle && (idleT ^= 1)) return;
    var rdt = Math.min(.25, (now - (last || now)) / 1000);   // C125: waktu nyata (maks. ¼ dtk, abaikan jeda pindah tab) untuk penghitung "berat"
    var dt = Math.min(.05, rdt); last = now; frame++; clock += dt;
    if (!idle) dtAvg = lerp(dtAvg, dt * 1000, .05);
    // turun kualitas otomatis bila lambat: hanya penuh → sedang (pasca-proses / AO dilepas, < ±42 fps).
    // C125 (pemilik 8 Des): tidak turun diam-diam ke Ringan — bila masih berat (< ±31 fps) 4 dtk saat dipakai → XW.onLag
    // (app menampilkan notifikasi "Pakai mode ringan", sekali per perangkat).
    if (!idle && frame > 150 && XW.quality > 0 && !XW.qLock && dtAvg > (PP.on ? 24 : 32)) {
      slow += rdt;
      if (XW.quality >= 2 && slow > 2.5) { setQuality(1); slow = 0; XW.autoUp = 0; }
      else if (XW.quality < 2 && slow > 4 && !XW.lagSent) { XW.lagSent = true; slow = 0; if (XW.onLag) XW.onLag(+dtAvg.toFixed(1)); }
    } else slow = 0;
    // mulai ringan → naik ke kualitas penuh di belakang layar bila perangkat lancar (sekali turun, tidak naik lagi)
    if (!idle && XW.autoUp && !XW.qLock && frame > 240 && XW.quality < XW.autoUp && dtAvg < 18) { upT += dt; if (upT > 2) { setQuality(XW.quality + 1); upT = 0; frame = 151; } } else upT = 0;
    var k = 1 - Math.pow(.001, dt);
    mouse.sx = lerp(mouse.sx, mouse.x, k * .5); mouse.sy = lerp(mouse.sy, mouse.y, k * .5);
    L.key.intensity = mood.key * LAMPK.k; L.hemi.intensity = mood.hemi * (.4 + .6 * LAMPK.k); L.fill.intensity = mood.fill * LAMPK.k;   // LAMPK < 1: lampu menyala, panggung redup
    O.halo.material.opacity = mood.halo * theme.halo; if (O.plGlow) O.plGlow.material.opacity = .5 * Math.min(1, theme.halo * 1.2); renderer.toneMappingExposure = mood.exp * theme.exp * (RS.on && st.kind === 'room' ? .8 : 1);   // ruangan: interior terang → paparan diturunkan
    mats.fabric.envMapIntensity = .5 * mood.env / .42 * theme.env;
    if (item && item.userData.mats) item.userData.mats.forEach(function (mt) { if (mt.userData.env0 == null) mt.userData.env0 = mt.metalness > .5 ? 1.1 : .5; mt.envMapIntensity = mt.userData.env0 * mood.env / .42 * theme.env * (.35 + .65 * LAMPK.k); wbLight(mt); if (mt.__xcU) mt.__xcU.value = wbOk(mt) ? WBL.k : 0; });   // C106: WB cahaya per material (Customize & bagian baru ikut)
    WBL.k = lerp(WBL.k, WBL.kT, k * .4);
    WBL.met.value.y = WBL.mg != null ? WBL.mg : clamp(Math.pow(.7 / Math.max(.05, mood.env * theme.env), .66), 1, 1.6);   // C106: gain F0 logam mengikuti terang lingkungan (Siang 1 · Senja 1,4 · Malam maks 1,6), diukur
    // geser titik pusat pandang agar objek berada di tengah ruang kosong
    inset.x = lerp(inset.x, (inset.r - inset.l) / 2, k * 1.1);
    inset.y = lerp(inset.y, (inset.b - inset.t) / 2, k * 1.1);
    camera.setViewOffset(W, H, inset.x, inset.y + inset.s, W, H);
    if (!st.drag) {
      if (st.spinTo != null) { st.spinV = 0; st.spin = lerp(st.spin, st.spinTo, k * .9); if (Math.abs(st.spin - st.spinTo) < .002) { st.spin = st.spinTo; st.spinTo = null; } }   // v10 (dari v9): tombol Depan & Putar 360°
      st.spinV = lerp(st.spinV, 0, k * .5); st.spin += st.spinV * dt;
      if (st.recenter) { st.spin = lerp(st.spin, 0, k * .7); if (Math.abs(st.spin) < .002) { st.spin = 0; st.recenter = false; } }
    }
    /* 31 Okt (C86, pemilik: "saat ada podium, semua barang auto rotate pelan"): barang di podium berputar sendiri pelan
       (±0,1 rad/s, satu putaran ±1 menit), berhenti halus selama digeser & 2,5 s sesudahnya. Tidak untuk barang bertembok /
       gantung, Customize, Ruang, Peta, atau gerak dikurangi. Sudut terpisah (st.auto) → tidak memunculkan tombol Reset. */
    var lp = item && item.userData.lamp, autoOn = !XW.reduced && PLN.on && PLN.last && PLN.last[1] && item && item.userData.spin && /^(model|product|cubix)$/.test(st.kind)
      && !(lp && (lp.wall || lp.mount === 'ceiling')) && !st.drag && now - st.lastDrag > 2500;
    st.autoV = lerp(st.autoV || 0, autoOn ? .1 : 0, k * (autoOn ? .25 : 1.2)); st.auto = ((st.auto || 0) + st.autoV * dt) % (Math.PI * 2);
    if (st.recenter) st.auto = lerp(st.auto, st.auto > Math.PI ? Math.PI * 2 : 0, k * .7);
    if (item && item.userData.spin) item.userData.spin.rotation.y = st.spin + st.auto;
    humanFollow();
    if (RS.g && RS.g.visible) { var fk = .85 + Math.sin(clock * 9.1) * .07 + Math.sin(clock * 23.7) * .05; RS.g.traverse(function (o) { if (!o.userData.flame) return; if (o.isLight) o.intensity = .9 * fk; else o.material.opacity = .8 * fk; }); }
    if (item && item.userData.built && item.userData.built.motions) item.userData.built.motions.forEach(function (m) {
      if (m.lin == null) m.lin = m.t;
      if (Math.abs(m.to - m.lin) < .0005) return;
      if (m.open && MPH.tl) return;   // susunan masih berganti (morph): kursi bermesin membuka sesudahnya
      if (m.hold > 0) { m.hold -= dt; return; }   // giliran: Animate menjalankan bagian satu per satu (lihat XW.animate)
      var kk = m.k || 1;
      m.lin = m.to > m.lin ? Math.min(m.to, m.lin + dt / ((m.dur || .75) * kk)) : Math.max(m.to, m.lin - dt / ((m.dur ? m.dur * .87 : .65) * kk));   // dur: gerakan bertahap (sofa bed) lebih lama; k: tempo masing-masing
      m.t = m.lin; m.apply(ease(m.lin));
    });
    st.map = lerp(st.map, st.mapT, k * .7);
    O.map.visible = st.map > .01;
    if (O.map.visible) {
      if (Math.abs(st.map - (st.beadV || 0)) > .0004) { st.beadV = st.map; placeBeads(st.map); }
      beacons.forEach(function (b, i) {
        var focus = XW.mapFocusI === i;
        b.scale.y = lerp(b.scale.y, (st.map > .6 ? 1 : .001) * (focus ? 1.25 : 1), k * 1.4);
        b.userData.ring.scale.setScalar(1 + ((clock * .5 + i * .25) % 1) * 1.6);
      });
      st.route = lerp(st.route || 0, st.map > .85 ? 1 : 0, k * .6);
      routeGeo.setDrawRange(0, Math.floor(routeCount * st.route / 36) * 36);
      pulse.position.copy(curve.getPointAt((clock * .16) % 1)); pulse.material.opacity = st.route * .9;
    }
    if (orbit) {
      var cyo = ceilNow(), tg = controls.target, dd = camera.position.distanceTo(tg) || 1;
      if (cyo) { controls.minPolarAngle = Math.max(.2, Math.acos(clamp((cyo - .2 - tg.y) / dd, -1, 1))); controls.maxPolarAngle = Math.min(2.7, Math.acos(clamp((.12 - tg.y) / dd, -1, 1))); }   // C76: tidak tembus plafon, boleh dari bawah
      else { controls.minPolarAngle = .55; controls.maxPolarAngle = 1.48; }
      controls.update();
    }
    else {
      st.camYaw = lerp(st.camYaw, st.camYawT, k * 1.4); st.camPitch = lerp(st.camPitch, st.camPitchT, k * 1.4);
      var yaw = view.yaw + st.camYaw + mouse.sx * .05 + (st.kind !== 'map' ? Math.sin(clock * .11) * .03 : 0), pitch = clamp(view.pitch + st.camPitch, .02, 1.3) - mouse.sy * .025;
      st.zoomC = lerp(st.zoomC, st.zoom, k * .9);
      var dist = view.dist * st.zoomC;
      st.pxC = lerp(st.pxC, st.px, k); st.pyC = lerp(st.pyC, st.py, k);
      var vtx = view.tx + Math.cos(yaw) * st.pxC, vty = view.ty + st.pyC, vtz = view.tz - Math.sin(yaw) * st.pxC;   // geser: sumbu kanan kamera & atas
      var cyl = ceilNow();
      if (cyl) {   // C76: ada plafon → kamera tidak pernah menembus plafon; boleh turun (melihat lampu dari bawah) sampai 12 cm di atas lantai
        pitch = clamp(view.pitch + st.camPitch, -1.35, 1.3) - mouse.sy * .025;
        st.pitchMax = Math.asin(clamp((cyl - .2 - vty) / dist, -1, 1)); st.pitchMin = Math.asin(clamp((.12 - vty) / dist, -1, 1));
        pitch = clamp(pitch, st.pitchMin, st.pitchMax);
      }
      camera.position.set(vtx + Math.sin(yaw) * Math.cos(pitch) * dist, vty + Math.sin(pitch) * dist, vtz + Math.cos(yaw) * Math.cos(pitch) * dist);
      camera.lookAt(vtx, vty, vtz);
    }
    var off = Math.abs(st.zoom - 1) > .02 || Math.abs(st.spin) > .03 || st.orbitMoved || Math.abs(st.camYawT) > .03 || Math.abs(st.camPitchT) > .02 || Math.abs(st.px) > .02 || Math.abs(st.py) > .02;
    if (off !== st.off) { st.off = off; if (XW.onView) XW.onView(off); }
    if (Math.abs(camera.fov - view.fov) > .01) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
    var Lb = XW.labels;
    if (st.kind === 'custom' && item && item.userData.bounds && Math.abs(item.position.y) < .01) {
      var cb = item.userData.bounds, sp = item.userData.spin;
      Lb.dim = { a: project(sp.localToWorld(new T.Vector3(-cb.w / 2, .01, cb.d / 2 + .08))), b: project(sp.localToWorld(new T.Vector3(cb.w / 2, .01, cb.d / 2 + .08))), w: Math.round(cb.w * 100) };
    } else if (st.kind === 'cubix' && st.room === 'atelier' && Math.abs(O.cubix.position.y) < .01) {
      var tot = cfg.seats * SW + (cfg.arms ? 2 * AW : 0);
      Lb.dim = { a: project(sofa.localToWorld(new T.Vector3(-tot / 2, .01, D / 2 + .1))), b: project(sofa.localToWorld(new T.Vector3(tot / 2, .01, D / 2 + .1))), w: Math.round(tot * 100) };
    } else Lb.dim = null;
    Lb.dims = dimsOn ? dimSegs() : null;
    Lb.hum = humanSegs();
    Lb.beacons = st.map > .6 ? beacons.map(function (b) { return project(b.localToWorld(new T.Vector3(0, b.userData.h * b.scale.y + .05, 0))); }) : null;
    if (XW.onFrame) XW.onFrame(Lb);
    dimBuild(Lb.dims);
    var three = /^(cubix|cubixcfg|custom|model)$/.test(st.kind);
    var roomAO = RS.on && st.kind === 'room';   // ruangan mewah: bayangan sudut (AO) selalu aktif bila perangkat mampu
    PP.mix = lerp(PP.mix, (LOOK.ao && three || roomAO) && item && Math.abs(item.position.y) < .05 ? 1 : 0, k * 1.2);
    if (item) item.children.forEach(function (o) { if (o.userData.blob) o.visible = !o.userData.blobOff && !(CS.on && three); });   // C82: blobOff = disembunyikan tetap (barang bertembok / gantung)
    updateContact();
    draw();
  }

  /* ---------------------------------------------------------------- garis ukur lengkap (Pengaturan › Ukuran)
     Lebar (tepi depan), kedalaman (sisi kanan), tinggi (sudut belakang kanan) + garis tegak tambahan
     (dudukan, lengan, kaki, headboard …) dari XW.setDims(on, info). Info dalam cm; nilai info dipakai
     bila cocok dengan ukuran objek (±8%), selain itu ukuran objek yang diukur. */
  var dimsOn = false, dimsInfo = null;
  XW.setDims = function (on, info) { dimsOn = !!on; dimsInfo = info || null; };
  // ukuran objek yang sedang tampil (cm), untuk model 3D tanpa data dimensi
  XW.measure = function () {
    if (st.kind === 'cubixcfg' && CFG.g) { var cb = cfgBounds(); if (cb.box.isEmpty()) return null; var cs = cb.box.getSize(new T.Vector3()); return { kind: st.kind, w: Math.round(cs.x * 100), d: Math.round(cs.z * 100), h: Math.round((cb.box.max.y - LIFT) * 100) }; }
    var b = st.kind === 'cubix' ? cubixBounds() : /^(custom|model)$/.test(st.kind) && item && item.userData.bounds;
    return b ? { kind: st.kind, w: Math.round(b.w * 100), d: Math.round((st.kind === 'cubix' ? D : b.d) * 100), h: Math.round(b.h * 100) } : null;
  };
  var dzv = new T.Vector3();
  function dimSegs() {
    var tgt, floor, b;
    if (st.kind === 'cubix') { if (Math.abs(O.cubix.position.y) > .01) return null; tgt = sofa; floor = 0; b = { w: cubixBounds().w, h: HH, d: D }; }
    else if (st.kind === 'cubixcfg' && CFG.g && Math.abs(CFG.g.position.y) < .01) {   // susunan CUBIX: ukuran total
      var cbb = cfgBounds().box; if (cbb.isEmpty()) return null;
      var ccn = cbb.getCenter(new T.Vector3()), csz = cbb.getSize(new T.Vector3());
      CFG.dimT = CFG.dimT || new T.Object3D(); CFG.dimT.position.set(ccn.x, 0, ccn.z); CFG.dimT.updateMatrixWorld(true);
      tgt = CFG.dimT; floor = LIFT; b = { w: csz.x, h: cbb.max.y - LIFT, d: csz.z };
    }
    else if (/^(custom|model)$/.test(st.kind) && item && item.userData.spin && item.userData.bounds && Math.abs(item.position.y) < .01) { tgt = item.userData.spin; floor = LIFT; b = item.userData.bounds; }
    else return null;
    var inf = dimsInfo || {}, vLab = {}; (inf.v || []).forEach(function (e) { vLab[e.l] = 1; });
    var val = function (k) { var m = Math.round(b[k] * 100), v = +inf[k]; return v && (inf.exact || Math.abs(v - m) / m < .08) ? v : m; };
    if (inf.exact && +inf.h) b = { w: b.w, d: b.d, h: inf.h / 100 };
    // z = kedalaman titik yang digeser 1,5 cm ke arah kamera: garis yang menempel di permukaan (dudukan, sandaran) tidak tertelan permukaan itu
    var P = function (x, y, z) { var w = tgt.localToWorld(new T.Vector3(x, floor + y, z)), p = project(w); p.z = project(w.add(dzv.copy(camera.position).sub(w).normalize().multiplyScalar(.015))).z; return p; };
    var hw = b.w / 2, hd = b.d / 2, o = .12, L = inf.labels || {};
    var segs = [
      { a: P(-hw, .005, hd + o), b: P(hw, .005, hd + o), k: L.w || 'W', t: val('w') + ' cm', at: 'mid' },
      { a: P(hw + o, .005, hd), b: P(hw + o, .005, -hd), k: L.d || 'D', t: val('d') + ' cm', at: 'mid' },
      { a: P(hw + o, 0, hd), b: P(hw + o, b.h, hd), k: L.h || 'H', t: val('h') + ' cm', at: 'mid', side: 1 }
    ];
    // garis tegak tambahan di sudut depan kiri: yang tertinggi paling dekat, label di ujung atas → tidak saling silang
    (inf.v || []).slice().sort(function (p, q) { return q.cm - p.cm; }).forEach(function (e, i) {
      var y = Math.min(b.h, e.cm / 100), x = -hw - o - i * .15;
      segs.push({ a: P(x, 0, hd), b: P(x, y, hd), k: e.l, t: e.cm + ' cm', at: 'end', side: -1 });
    });
    // ukuran bagian (Advance): diukur langsung dari model yang tampil (raycast), bukan dari angka konfigurasi
    if (inf.probe && /^(custom|model|cubix)$/.test(st.kind)) {
      var LB = inf.plabels || {}, nv = (inf.v || []).length;
      segs.stats = [];
      var add = function (k, a, bb, cmv, at, side) { segs.push({ a: P(a[0], a[1], a[2]), b: P(bb[0], bb[1], bb[2]), k: LB[k] || k, t: cmv + ' cm', at: at || 'mid', side: side, inner: !side }); segs.stats.push([LB[k] || k, cmv + ' cm']); };
      // garis tegak dari lantai di sudut depan kiri (lanjutan tumpukan inf.v); dilewati bila sudah ada dari data
      var vert = function (k, y) { if (vLab[LB[k] || k] || !(y > .005)) return; var x = -hw - o - (nv++) * .15; add(k, [x, 0, hd], [x, y, hd], Math.round(y * 100), 'end', -1); };
      var pr = inf.probe === 'seat' ? probeSeat(tgt, b, floor, inf.key) : null;
      if (pr) {
        var ys = pr.seatTop + .012, xl = pr.xInL + Math.min(.12, (pr.xInR - pr.xInL) * .15);
        if (pr.seatD) add('seatD', [xl, ys, pr.zFront], [xl, ys, pr.zBack], pr.seatD);
        if (pr.seatL) add('seatL', [pr.xInL, ys, pr.zFront - .06], [pr.xInR, ys, pr.zFront - .06], pr.seatL);
        if (pr.armW) add('armW', [pr.xInR, pr.armTop + .012, pr.zFront - .1], [hw, pr.armTop + .012, pr.zFront - .1], pr.armW);
        if (pr.backD) add('backD', [xl, pr.backY, pr.zRear], [xl, pr.backY, pr.zBackY], pr.backD);
        if (pr.seatH && !vLab[LB.seatTop]) segs.stats.push([LB.seatTop || 'seat', pr.seatH + ' cm']);
        if (pr.armTop && pr.armTop < b.h - .015) vert('armTop', pr.armTop);   // lengan rata dengan sandaran = tinggi total, tidak diulang
        if (pr.legH) vert('legH', pr.legH);
      }
      var pf = inf.probe !== 'seat' ? probeFurn(tgt, b, floor, inf.key, inf.probe) : null;
      if (pf) {
        if (pf.thick) add('topT', [-hw - o, pf.topY - pf.thick, hd], [-hw - o, pf.topY, hd], Math.round(pf.thick * 100), 'end', -1);   // tebal top: sudut depan kiri, setinggi top
        if (pf.clear) vert('clear', pf.clear);
        if (pf.legH) vert('legH', pf.legH);
        if (pf.matY) vert('matH', pf.matY);
        if (pf.hbT) add('hbT', [0, b.h - .05, -hd], [0, b.h - .05, -hd + pf.hbT], Math.round(pf.hbT * 100), 'mid');
        if (pf.fbY) vert('fbH', pf.fbY);
        if (pf.bodyD) add('bodyD', [hw + o, b.h / 2, pf.zB], [hw + o, b.h / 2, pf.zF], Math.round(pf.bodyD * 100), 'mid', 1);
        if (pf.legW) segs.stats.push([LB.legW || 'legW', Math.round(pf.legW * 100) + ' cm']);
      }
    }
    segs.center = P(0, b.h / 2, 0);
    // siluet objek di layar (8 sudut kotak pembatas) — label ukuran menghindari area ini
    segs.box = [];
    [-hw, hw].forEach(function (x) { [0, b.h].forEach(function (y) { [-hd, hd].forEach(function (z) { segs.box.push(P(x, y, z)); }); }); });
    return segs;
  }

  /* probe dudukan: sinar ke model (ruang lokal objek berputar; y dari lantai) → tepi depan dudukan, muka sandaran,
     punggung sandaran, sisi dalam lengan, permukaan duduk & atas lengan. Hasil disimpan per konfigurasi. */
  var probeC = { key: null, res: null }, pray = new T.Raycaster();
  function probeSeat(tgt, b, floor, key) {
    tgt.updateMatrixWorld(true);
    var meshes = []; tgt.traverse(function (o) { if (o.isMesh && o.visible && !o.userData.noPick && !o.userData.blob && !(o.material && o.material.transparent && o.material.opacity < .5)) meshes.push(o); });
    // kunci = konfigurasi + geometri yang benar-benar tampil (model dibangun ulang di tempat → tunggu geometri baru)
    key = key + '|' + meshes.length + '|' + (meshes[0] ? meshes[0].geometry.uuid : '') + '|' + b.w.toFixed(3);
    if (probeC.key === key && probeC.tgt === tgt) return probeC.res;
    var hw = b.w / 2, hd = b.d / 2, rot = new T.Matrix4().extractRotation(tgt.matrixWorld);
    function cast(o, d, far) {
      var ow = tgt.localToWorld(new T.Vector3(o[0], floor + o[1], o[2])), dw = new T.Vector3(d[0], d[1], d[2]).applyMatrix4(rot).normalize();
      pray.set(ow, dw); pray.far = far || 20;
      var h = pray.intersectObjects(meshes, false)[0]; if (!h) return null;
      var l = tgt.worldToLocal(h.point.clone()); l.y -= floor; return l;
    }
    var r = {}, cm = function (v) { return Math.round(v * 100); };
    // permukaan duduk: sinar turun di depan-tengah (hindari bantal sandaran)
    var tops = [0, -.2, .2].map(function (x) { return cast([x * b.w, b.h + .2, hd * .45], [0, -1, 0]); }).filter(Boolean);
    if (!tops.length) return (probeC = { key: key, tgt: tgt, res: null }).res;
    r.seatTop = Math.min.apply(null, tops.map(function (p) { return p.y; }));
    if (r.seatTop < .15 || r.seatTop > b.h - .05) return (probeC = { key: key, tgt: tgt, res: null }).res;
    // tepi depan dudukan
    var fr = cast([0, r.seatTop - .04, hd + 1], [0, 0, -1]); r.zFront = fr ? fr.z : hd;
    // sisi dalam lengan (setinggi 8 cm di atas dudukan, tengah kedalaman dudukan)
    var zMid = r.zFront - .15, yA = r.seatTop + .08;
    var aR = cast([0, yA, zMid], [1, 0, 0]), aL = cast([0, yA, zMid], [-1, 0, 0]);
    r.xInR = aR && aR.x < hw - .005 ? aR.x : hw; r.xInL = aL && aL.x > -hw + .005 ? aL.x : -hw;
    // muka sandaran: sinar dari depan, beberapa titik x → yang paling belakang (bantal hias di depan diabaikan)
    var xs = [-.3, -.1, .1, .3].map(function (f) { return (r.xInL + r.xInR) / 2 + f * (r.xInR - r.xInL); });
    var bk = [];   // beberapa ketinggian: kursi makan sering punya celah antara dudukan & sandaran
    [.1, .2, .3].forEach(function (dy) { if (bk.length) return; bk = xs.map(function (x) { return cast([x, r.seatTop + dy, hd + 1], [0, 0, -1]); }).filter(function (p) { return p && p.z < r.zFront - .1; }); });
    r.zBack = bk.length ? Math.min.apply(null, bk.map(function (p) { return p.z; })) : null;
    // tebal sandaran: setengah tinggi sandaran, depan & belakang
    r.backY = r.seatTop + Math.max(.12, (b.h - r.seatTop) * .5);
    var bf = cast([xs[1], r.backY, hd + 1], [0, 0, -1]), br = cast([xs[1], r.backY, -hd - 1], [0, 0, 1]);
    if (bf && br && bf.z > br.z) { r.zBackY = bf.z; r.zRear = br.z; r.backD = cm(bf.z - br.z); }
    // atas lengan kanan
    if (r.xInR < hw - .02) { var at = cast([(r.xInR + hw) / 2, b.h + .2, zMid], [0, -1, 0]); r.armTop = at ? at.y : r.seatTop + .2; r.armW = cm(hw - r.xInR); }
    if (r.zBack != null) r.seatD = cm(r.zFront - r.zBack);
    r.seatL = cm(r.xInR - r.xInL);
    r.seatH = cm(r.seatTop);
    r.legH = legHeight(cast, b);
    probeC = { key: key, tgt: tgt, res: r }; return r;
  }
  // tinggi kaki: dari depan, sinar mendatar tiap 1 cm dari lantai — ketinggian pertama yang mengenai badan (bukan kaki) di ≥ 2 dari 3 titik x
  function legHeight(cast, b) {
    var hd = b.d / 2, xs = [-.3, 0, .3].map(function (f) { return f * b.w; }), y0 = null;
    for (var y = .01; y < Math.min(.45, b.h * .6); y += .01) {
      var hitN = xs.filter(function (x) { var p = cast([x, y, hd + 1], [0, 0, -1], 3); return p && p.z > hd - Math.max(.08, b.d * .12); }).length;
      if (hitN >= 2) { y0 = y; break; }
    }
    return y0 && y0 > .02 ? y0 : null;
  }
  /* probe meja / kabinet / ranjang (ruang lokal objek, y dari lantai):
     table: topY, thick (tebal top), clear (lantai → bawah top), legW · cabinet: legH, bodyD/zF/zB, thick ·
     bed: matY (permukaan kasur/dipan), hbT (tebal headboard), fbY (footboard), clear (kolong) */
  var probeF = { key: null, res: null };
  function probeFurn(tgt, b, floor, key, kind) {
    tgt.updateMatrixWorld(true);
    var meshes = []; tgt.traverse(function (o) { if (o.isMesh && o.visible && !o.userData.noPick && !o.userData.blob && !(o.material && o.material.transparent && o.material.opacity < .5)) meshes.push(o); });
    key = kind + '|' + key + '|' + meshes.length + '|' + (meshes[0] ? meshes[0].geometry.uuid : '') + '|' + b.w.toFixed(3);
    if (probeF.key === key && probeF.tgt === tgt) return probeF.res;
    var hw = b.w / 2, hd = b.d / 2, rot = new T.Matrix4().extractRotation(tgt.matrixWorld);
    function cast(o, d, far) {
      var ow = tgt.localToWorld(new T.Vector3(o[0], floor + o[1], o[2])), dw = new T.Vector3(d[0], d[1], d[2]).applyMatrix4(rot).normalize();
      pray.set(ow, dw); pray.far = far || 20;
      var h = pray.intersectObjects(meshes, false)[0]; if (!h) return null;
      var l = tgt.worldToLocal(h.point.clone()); l.y -= floor; return l;
    }
    var r = {}, pts = [[0, 0], [-.3, 0], [.3, 0], [0, -.3], [0, .3]].map(function (f) { return [f[0] * b.w, f[1] * b.d]; });
    if (kind === 'table') {
      var tops = pts.map(function (p) { return cast([p[0], b.h + .2, p[1]], [0, -1, 0]); }).filter(Boolean);
      if (tops.length) {
        r.topY = Math.max.apply(null, tops.map(function (p) { return p.y; }));
        // bawah top: sinar naik dari lantai di beberapa titik → yang paling dekat ke top (bukan ambalan bawah)
        var ths = pts.map(function (p) { var u = cast([p[0], .005, p[1]], [0, 1, 0]); return u && r.topY - u.y > .004 && r.topY - u.y < .12 ? r.topY - u.y : null; }).filter(Boolean);
        if (ths.length) { r.thick = Math.min.apply(null, ths); r.clear = r.topY - r.thick; }
      }
      var li = cast([0, .2, 0], [1, 0, 0]); if (li && hw - li.x > .005 && hw - li.x < .25) r.legW = hw - li.x;
    } else if (kind === 'cabinet') {
      r.legH = legHeight(cast, b);
      var zf = cast([0, b.h / 2, hd + 1], [0, 0, -1]), zb = cast([0, b.h / 2, -hd - 1], [0, 0, 1]);
      if (zf && zb && zf.z - zb.z > .1 && zf.z - zb.z < b.d - .005) { r.zF = zf.z; r.zB = zb.z; r.bodyD = zf.z - zb.z; }   // badan lebih tipis dari ukuran total (pegangan / top menonjol)
      var tu = cast([.25 * b.w, b.h - .3, 0], [0, 1, 0]); if (tu && b.h - tu.y > .005 && b.h - tu.y < .08) { r.topY = b.h; r.thick = b.h - tu.y; }
    } else if (kind === 'bed') {
      var mt = cast([0, b.h + .2, hd * .2], [0, -1, 0]); if (mt && mt.y > .1 && mt.y < b.h - .02) r.matY = mt.y;
      var hb = cast([0, b.h - .05, 0], [0, 0, -1]); if (hb && hb.z + hd > .005 && hb.z + hd < .3) r.hbT = hb.z + hd;
      var fb = cast([0, b.h + .2, hd - .03], [0, -1, 0]); if (fb && r.matY && fb.y > r.matY + .03) r.fbY = fb.y;
      var cu = cast([.35 * b.w, .005, 0], [0, 1, 0]); if (cu && cu.y > .02 && cu.y < .5) r.clear = cu.y;
    }
    probeF = { key: key, tgt: tgt, res: Object.keys(r).length ? r : null }; return probeF.res;
  }

  /* ---------------------------------------------------------------- kualitas & ukuran */
  /* 2 = penuh: desktop + WebGL2 → pasca-proses (MSAA 4×, AO, dither); ponsel → render langsung (MSAA kanvas)
     1 = resolusi 1×, bayangan + bayangan kontak, tanpa AO · 0 = resolusi .75×, tanpa bayangan (blob saja) */
  function setQuality(q) {
    XW.quality = q = clamp(q, 0, 2);
    var dpr = window.devicePixelRatio || 1;
    PP.on = q >= 2 && !MOBILE && PP.ok;
    renderer.setPixelRatio(q >= 2 ? Math.min(dpr, MOBILE || PP.on ? 1.5 : 1.75) : q === 1 ? 1 : .75);
    renderer.shadowMap.enabled = q > 0;
    renderer.setSize(W, H, false);
    if (PP.on) ppSize();
    CS.on = q > 0 && !!CS.plane && LOOK.contact; CS.sig = '';
  }
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    camera.aspect = W / H; camera.updateProjectionMatrix();
    setQuality(XW.quality);
    if (!orbit) frameItem(null, 0);
  }

  /* ---------------------------------------------------------------- bayangan lembut PCSS (pemilik 24 Okt: bayangan terlalu crisp)
     Percentage-Closer Soft Shadows (contoh resmi three.js webgl_shadowmap_pcss): cari penghalang → lebar penumbra
     sebanding jarak penghalang–penerima → tegas di titik sentuh kaki, makin lembut menjauh. Dipasang sekali sebelum
     shader dikompilasi. Lantai/podium/studio memakai takaran sendiri (define PCSS_FLOOR) → bayangan di lantai jauh lebih mulus.
     Uji banding: ?pcss=0 (bayangan lama) · ?pk=<produk, bawaan .1> · ?pf=<lantai, bawaan .3> */
  function softFloor(m) { m.defines = Object.assign(m.defines || {}, { PCSS_FLOOR: '' }); m.needsUpdate = true; return m; }
  function softShadows() {
    var qs = new URLSearchParams(location.search);
    if (qs.get('pcss') === '0' || !T.ShaderChunk || T.ShaderChunk.__pcss) return;
    var K = +qs.get('pk') || .1, KF = +qs.get('pf') || .3, N = MOBILE ? 12 : 17;   // K = bayangan pada produk, KF = bayangan di LANTAI (lebih mulus)
    var defs = '\n#define PCSS_N ' + N + '\n#ifdef PCSS_FLOOR\n#define PCSS_K ' + KF.toFixed(4) + '\n#define PCSS_SEARCH .035\n#define PCSS_MIN .004\n#define PCSS_MAX .045\n#else\n#define PCSS_K ' + K.toFixed(4) + '\n#define PCSS_SEARCH .012\n#define PCSS_MIN .0007\n#define PCSS_MAX .014\n#endif\n' +
      'vec2 pcssDisk[PCSS_N];\n' +
      'void pcssInit( const in vec2 seed ) { float a = rand( seed ) * PI2, r = 1.0 / float( PCSS_N ); float st = PI2 * 11.0 / float( PCSS_N );\n' +
      '  for ( int i = 0; i < PCSS_N; i ++ ) { pcssDisk[ i ] = vec2( cos( a ), sin( a ) ) * pow( r, .75 ); r += 1.0 / float( PCSS_N ); a += st; } }\n' +
      'float pcssBlocker( sampler2D sm, vec2 uv, float zr ) { float sum = 0.0; float n = 0.0;\n' +
      '  for ( int i = 0; i < PCSS_N; i ++ ) { float d = unpackRGBAToDepth( texture2D( sm, uv + pcssDisk[ i ] * PCSS_SEARCH ) ); if ( d < zr ) { sum += d; n += 1.0; } }\n' +
      '  return n > 0.0 ? sum / n : -1.0; }\n' +
      'float pcssShadow( sampler2D sm, vec4 c ) { vec2 uv = c.xy; float zr = c.z; pcssInit( uv );\n' +
      '  float zb = pcssBlocker( sm, uv, zr ); if ( zb < 0.0 ) return 1.0;\n' +
      '  float fr = clamp( ( zr - zb ) / zb * PCSS_K, PCSS_MIN, PCSS_MAX ); float sum = 0.0;\n' +
      '  for ( int i = 0; i < PCSS_N; i ++ ) {\n' +
      '    if ( zr <= unpackRGBAToDepth( texture2D( sm, uv + pcssDisk[ i ] * fr ) ) ) sum += 1.0;\n' +
      '    if ( zr <= unpackRGBAToDepth( texture2D( sm, uv - pcssDisk[ i ].yx * fr ) ) ) sum += 1.0; }\n' +
      '  return sum / ( 2.0 * float( PCSS_N ) ); }\n';
    var sh = T.ShaderChunk.shadowmap_pars_fragment;
    if (sh.indexOf('#ifdef USE_SHADOWMAP') < 0 || sh.indexOf('#if defined( SHADOWMAP_TYPE_PCF )') < 0) return;
    sh = sh.replace('#ifdef USE_SHADOWMAP', '#ifdef USE_SHADOWMAP' + defs);
    sh = sh.replace('#if defined( SHADOWMAP_TYPE_PCF )', 'return pcssShadow( shadowMap, shadowCoord );\n\t\t#if defined( SHADOWMAP_TYPE_PCF )');
    T.ShaderChunk.shadowmap_pars_fragment = sh; T.ShaderChunk.__pcss = true; XW.pcss = { k: K, kf: KF, n: N };
  }
  /* ---------------------------------------------------------------- init */
  XW.init = function (cv, opts) {
    opts = opts || {};
    canvas = cv; MOBILE = !!opts.mobile; XW.reduced = !!opts.reduced;
    softShadows();
    try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); } catch (e) { return false; }
    if (!renderer || !renderer.getContext()) return false;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene();
    scene.background = col('#0f0c0a');
    scene.fog = new T.Fog(col('#0f0c0a'), 16, 46);
    camera = new T.PerspectiveCamera(30, 1, .05, 120);
    // RoomEnvironment = cadangan sampai HDRI suasana siap (setMood → setEnv)
    if (T.RoomEnvironment) scene.environment = O.roomEnv = roomEnvFor(MOODS[moodName] ? MOODS[moodName].tint : MOODS.senja.tint);   // UP6: diwarnai suasana
    if (window.XTEX) XTEX.setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
    try { ppInit(); } catch (e) { PP.ok = false; }
    mats.brass = new T.MeshStandardMaterial({ color: col('#b8924f'), metalness: 1, roughness: .28, envMapIntensity: 1 });
    if (opts.refl != null) FR.lv = Math.max(0, Math.min(3, opts.refl | 0));   // C125: mode Ringan = tanpa pantulan → Reflector tidak dibuat
    buildLights(); buildRoom(); buildContact(); buildSofa(); buildMap(); floorRefl();
    // lantai & podium tetap memantulkan ruang lama → tampilan panggung gelap tidak berubah oleh HDRI
    if (O.roomEnv) { mats.floor.envMap = O.roomEnv; O.disc.material.envMap = O.roomEnv; }
    O.map.userData.bounds = { w: 12, h: 1, d: 4 };
    item = O.cubix;
    setPlinth(cubixBounds(), true, 0);
    // pemilik 18 Nov: "kenapa saat awal tidak langsung muncul sofa guise? melainkan produk lain dulu? salah."
    // Panggung dibuka dengan produk beranda (GUISE) → CUBIX disembunyikan di bawah lantai sampai halaman CUBIX memanggilnya.
    if (opts.startEmpty) { O.cubix.visible = false; O.cubix.position.y = -1.6; }
    if (T.OrbitControls) {
      controls = new T.OrbitControls(camera, canvas);
      controls.enabled = false; controls.enableDamping = true; controls.dampingFactor = .07;
      controls.enablePan = false; controls.minDistance = .9; controls.maxDistance = 24;
      controls.minPolarAngle = .55; controls.maxPolarAngle = 1.48; controls.rotateSpeed = .6;
      controls.addEventListener('start', function () { st.orbitMoved = true; });
    }
    XW.quality = opts.quality != null ? opts.quality : 2; XW.qLock = !!opts.qLock; XW.autoUp = opts.autoUp || 0;
    XW.lastInput = performance.now();
    ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, function () { XW.lastInput = performance.now(); }, { passive: true, capture: true }); });
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', function (e) { mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; }, { passive: true });
    /* masukan: geser di produk = putar produk · geser di area kosong = ubah arah kamera ·
       roda / cubit = zoom (objek apa pun, kapan pun) · ketuk objek = XW.onPick */
    var dx0 = 0, dy0 = 0, ptrs = {}, pinch = null, down = null, hoverT = 0;
    var camLimit = function () { return /^(product|art|map)$/.test(st.kind) ? .5 : 3.2; };   // foto datar: jangan sampai terlihat dari samping
    var gap = function () { var k = Object.keys(ptrs), a = ptrs[k[0]], b = ptrs[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
    canvas.addEventListener('pointerdown', function (e) {
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var n = Object.keys(ptrs).length;
      down = n === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
      if (n === 2 && !orbit) { st.drag = false; pinch = { d: gap(), z: st.zoom }; return; }
      if (n > 1 || orbit) return;
      if (e.button === 2) { down = null; return; }   // klik kanan → menu (contextmenu)
      dx0 = e.clientX; dy0 = e.clientY; st.recenter = false;
      if (e.button === 1) { e.preventDefault(); down = null; midStart(e); return; }
      var cw = cfgAt(e.clientX, e.clientY);
      if (cw) {
        var fq = floorAt(e.clientX, e.clientY), gp = CFG.g.position;
        CFG.drag = { w: cw, ox: fq ? cw.position.x - (fq.x - gp.x) : 0, oz: fq ? cw.position.z - (fq.z - gp.z) : 0, x0: cw.position.x, z0: cw.position.z };
        CFG.sel = cw.userData.uid; cfgMark(); if (XW.onCfgPick) XW.onCfgPick(CFG.sel); return;
      }
      var rw = roomAt(e.clientX, e.clientY);
      if (rw && rw.userData.acc) { ROOM.drag = { w: rw, acc: true }; return; }
      if (rw) {
        var fp = floorAt(e.clientX, e.clientY), rb = new T.Box3().setFromObject(rw), rgp = ROOM.g.position;
        var riders = ROOM.g.children.filter(function (o) { return o.userData.acc && !o.userData.flat && o.position.y > LIFT + .05 && o.position.x + rgp.x > rb.min.x && o.position.x + rgp.x < rb.max.x && o.position.z + rgp.z > rb.min.z && o.position.z + rgp.z < rb.max.z; })
          .map(function (o) { return { w: o, dx: o.position.x - rw.position.x, dz: o.position.z - rw.position.z }; });
        ROOM.drag = { w: rw, ox: fp ? rw.position.x - fp.x : 0, oz: fp ? rw.position.z - fp.z : 0, snap: snapPrep(rw), riders: riders }; return;
      }
      var shd = shellAt(e.clientX, e.clientY);
      if (shd && shd.kind === 'obj') { RS.drag = { w: shd.w, oid: shd.oid, part: shd.part, moved: false }; return; }
      if (shd && shd.kind === 'open') { RS.drag = { w: shd.w, open: shd.id, part: shd.part, moved: false, s0: shd.w.userData.s + shd.w.position.x }; return; }
      if (humanAt(e.clientX, e.clientY)) return;
      if (item && item.userData.spin && (!XW.free || hit(e.clientX, e.clientY))) { st.drag = true; st.spinV = 0; }   // putar bebas off: geser di mana pun = putar objek
      else if (XW.free) st.cam = true;
    });
    /* klik tengah (tombol roda): di produk = putar produk (ruang: bebas, berhenti tiap 15° · konfigurasi CUBIX: 90°);
       di latar = geser tampilan (pan) */
    var mid = null;
    XW.free = true;
    XW.setPlinthOn = function (on) {
      PLN.on = on !== false;
      if (PLN.last) setPlinth(PLN.last[0], PLN.last[1], .9);
      floorLift();
      return PLN.on;
    };
    XW.setFree = function (on) {
      XW.free = !!on;
      if (!XW.free) { st.camYawT = 0; st.camPitchT = 0; st.px = 0; st.py = 0; st.cam = false; if (mid && mid.k === 'pan') mid = null; }
      return XW.free;
    };
    function midStart(e) {
      var cw = cfgAt(e.clientX, e.clientY), rw = !cw && roomAt(e.clientX, e.clientY);
      if (cw) mid = { k: 'cfg', w: cw, acc: 0 };
      else if (rw) mid = { k: 'room', w: rw };
      else if (item && item.userData.spin && (!XW.free || hit(e.clientX, e.clientY))) { mid = { k: 'spin' }; st.drag = true; st.spinV = 0; }
      else mid = { k: XW.free ? 'pan' : 'none' };
      mid.x = e.clientX; mid.y = e.clientY;
    }
    canvas.addEventListener('mousedown', function (e) { if (e.button === 1) e.preventDefault(); });   // tanpa autoscroll browser
    canvas.addEventListener('auxclick', function (e) { if (e.button === 1) e.preventDefault(); });
    function ctxAt(x, y) {
      var cw = cfgAt(x, y), rw = !cw && roomAt(x, y), it = !cw && !rw && item && hit(x, y);
      if (XW.onContext) XW.onContext(x, y, cw ? { kind: 'cfg', uid: cw.userData.uid } : rw ? { kind: 'room', rid: rw.userData.rid } : it ? { kind: 'item' } : null);
    }
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); if (!LP.fired) ctxAt(e.clientX, e.clientY); });
    // layar sentuh: tekan lama (0,6 dtk, jari diam) = menu klik kanan; geser / gerakan yang sedang berjalan dibatalkan
    var LP = { t: 0, x: 0, y: 0, fired: false };
    canvas.addEventListener('pointerdown', function (e) {
      clearTimeout(LP.t); LP.fired = false; if (e.pointerType !== 'touch') return;
      LP.x = e.clientX; LP.y = e.clientY;
      LP.t = setTimeout(function () { LP.fired = true; ROOM.drag = CFG.drag = RS.drag = null; st.cam = st.drag = false; snapGuides(null, null); ctxAt(LP.x, LP.y); }, 600);
    });
    canvas.addEventListener('pointermove', function (e) { if (LP.t && Math.hypot(e.clientX - LP.x, e.clientY - LP.y) > 10) { clearTimeout(LP.t); LP.t = 0; } });
    ['pointerup', 'pointercancel'].forEach(function (ev) { canvas.addEventListener(ev, function () { clearTimeout(LP.t); LP.t = 0; }); });
    // MOB: ketuk dua kali di preview (sentuh) = menu klik kanan; dua ketukan pendek (< 250 ms), jari diam, jeda < 350 ms, jarak < 30 px
    var DT = { t: 0, x: 0, y: 0, d: 0 };
    canvas.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') DT.d = e.timeStamp; });
    canvas.addEventListener('pointerup', function (e) {
      if (e.pointerType !== 'touch' || LP.fired) return;
      var now = e.timeStamp;   // waktu kejadian (bukan waktu penanganan): tetap benar saat utas utama sibuk
      if (now - DT.d > 250 || Math.hypot(e.clientX - LP.x, e.clientY - LP.y) > 10) { DT.t = 0; return; }
      if (DT.t && now - DT.t < 350 && Math.hypot(e.clientX - DT.x, e.clientY - DT.y) < 30) { DT.t = 0; st.cam = st.drag = false; ctxAt(e.clientX, e.clientY); return; }
      DT.t = now; DT.x = e.clientX; DT.y = e.clientY;
    });
    window.addEventListener('pointermove', function (e) {
      if (ptrs[e.pointerId]) { ptrs[e.pointerId].x = e.clientX; ptrs[e.pointerId].y = e.clientY; }
      if (mid) {
        var mx = e.clientX - mid.x, my = e.clientY - mid.y; mid.x = e.clientX; mid.y = e.clientY;
        if (mid.k === 'pan') { var ps = 2 * Math.tan(camera.fov * Math.PI / 360) * view.dist * st.zoomC / H; /* 1 px mouse = 1 px di bidang target */ st.px = clamp(st.px - mx * ps, -4, 4); st.py = clamp(st.py + my * ps, -1.2, 2.4); st.lastDrag = performance.now(); return; }
        if (mid.k === 'room') { mid.w.rotation.y += mx * .012; return; }
        if (mid.k === 'cfg') { mid.acc += mx; if (Math.abs(mid.acc) > 45) { var dir = mid.acc > 0 ? 1 : -1; mid.acc = 0; if (XW.onCfgTurn) XW.onCfgTurn(mid.w.userData.uid, dir); } return; }
      }
      if (pinch && Object.keys(ptrs).length >= 2) { setZoom(pinch.z * pinch.d / gap()); return; }
      if (st.drag) { st.spinTo = null; var dx = e.clientX - dx0; dx0 = e.clientX; st.spin += dx * .006; st.spinV = dx * .35; st.lastDrag = performance.now(); return; }
      if (CFG.drag) {
        var fc = floorAt(e.clientX, e.clientY);
        if (fc) { var d = CFG.drag, sp = cfgSnap(d.w, fc.x - CFG.g.position.x + d.ox, fc.z - CFG.g.position.z + d.oz); if (!cfgHits(d.w, sp[0], sp[1])) { d.w.position.x = sp[0]; d.w.position.z = sp[1]; cfgMark(); } }
        return;
      }
      if (ROOM.drag && ROOM.drag.acc) { var ap = accDropAt(e.clientX, e.clientY, ROOM.drag.w); if (ap) ROOM.drag.w.position.set(ap.x, ap.y, ap.z); return; }
      if (ROOM.drag) {
        var fp2 = floorAt(e.clientX, e.clientY);
        if (fp2) {
          var sn = snapAt(ROOM.drag.snap, clamp(fp2.x + ROOM.drag.ox, -6, 6), clamp(fp2.z + ROOM.drag.oz, -4, 4), e.altKey); ROOM.drag.w.position.x = sn.x; ROOM.drag.w.position.z = sn.z; snapGuides(sn.gx, sn.gz);
          ROOM.drag.riders.forEach(function (r) { r.w.position.x = sn.x + r.dx; r.w.position.z = sn.z + r.dz; });
        }
        return;
      }
      if (RS.drag) {   // objek tembok / plafon / lantai: geser di bidangnya
        ndc.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); ray.setFromCamera(ndc, camera);
        var sp = new T.Vector3(), C = RS.cfg;
        if (RS.drag.open) {   // pintu / jendela: geser di sepanjang tembok (lubang dibangun ulang saat dilepas)
          if (ray.ray.intersectPlane(shellPlane(RS.drag.part), sp)) {
            var od = RS.drag, ou = shellUV(od.part, sp)[0], os = od.part === 'B' ? ou : -ou;
            if (od.a == null) od.a = os - od.s0;
            var ns = Math.round((os - od.a) * 20) / 20, olen = od.part === 'B' ? C.w : C.d; ns = clamp(ns, -olen / 2 + .4, olen / 2 - .4);
            od.w.position.x = ns - od.w.userData.s; od.u = od.part === 'B' ? ns : -ns; od.moved = Math.abs(ns - od.w.userData.s) > .02;
          }
          return;
        }
        if (ray.ray.intersectPlane(shellPlane(RS.drag.part), sp)) {
          var uv = shellUV(RS.drag.part, sp), pt = RS.drag.part, lim = pt === 'L' ? C.d / 2 - .3 : C.w / 2 - .3;
          uv[0] = clamp(Math.round(uv[0] * 20) / 20, -lim, lim);
          uv[1] = pt === 'B' || pt === 'L' ? clamp(Math.round(uv[1] * 20) / 20, .3, C.h - .3) : clamp(Math.round(uv[1] * 20) / 20, -C.d / 2 + .3, C.d / 2 - .3);
          shellPose(RS.drag.w, { part: pt, u: uv[0], v: uv[1] }); RS.drag.u = uv[0]; RS.drag.v = uv[1]; RS.drag.moved = true;
        }
        return;
      }
      if (st.cam) {
        var cx = e.clientX - dx0, cy = e.clientY - dy0, lim = camLimit(); dx0 = e.clientX; dy0 = e.clientY;
        st.camYawT = clamp(st.camYawT - cx * .005, -lim, lim);
        var cyl = ceilNow();   // ada plafon: geser ke bawah sampai melihat lampu dari bawah, ke atas berhenti di plafon (C76)
        st.camPitchT = cyl ? clamp(st.camPitchT + cy * .004, (st.pitchMin != null ? st.pitchMin : -1.35) - view.pitch, (st.pitchMax != null ? st.pitchMax : 1.3) - view.pitch) : clamp(st.camPitchT + cy * .004, -view.pitch + .02, 1.3 - view.pitch);
        st.lastDrag = performance.now(); return;
      }
      if (!e.buttons && e.target === canvas && XW.onHover && performance.now() - hoverT > 90) { hoverT = performance.now(); XW.onHover(humanAt(e.clientX, e.clientY) ? 'human' : hit(e.clientX, e.clientY), motionAt(e.clientX, e.clientY) || (lampAt(e.clientX, e.clientY) ? { lamp: true } : null)); }   // C78: lampu = kursor ketuk (cincin)
    }, { passive: true });
    var up = function (e) {
      delete ptrs[e.pointerId];
      if (mid) {
        if (mid.k === 'room') {
          var deg = Math.round(mid.w.rotation.y * 180 / Math.PI / 15) * 15; mid.w.rotation.y = deg * Math.PI / 180;
          if (XW.onRoomTurn) XW.onRoomTurn(mid.w.userData.rid, ((deg % 360) + 360) % 360);
        }
        mid = null;
      }
      if (Object.keys(ptrs).length < 2) pinch = null;
      if (st.drag) { st.drag = false; st.lastDrag = performance.now(); }
      if (CFG.drag) {
        var cd = CFG.drag; CFG.drag = null;
        if (cd.w.position.x !== cd.x0 || cd.w.position.z !== cd.z0) {
          var nb = cfgBounds(); CFG.g.userData.bounds = { w: nb.w, h: nb.h, d: nb.d }; setPlinth(CFG.g.userData.bounds, true, .6);
          if (XW.onCfgMove) XW.onCfgMove(cd.w.userData.uid, +cd.w.position.x.toFixed(3), +cd.w.position.z.toFixed(3));
        }
      }
      if (RS.drag && RS.drag.open) { var odr = RS.drag; RS.drag = null; if (odr.moved) { if (XW.onOpenMove) XW.onOpenMove(odr.open, +odr.u.toFixed(2)); } else if (XW.onShellPick) XW.onShellPick({ open: odr.open, part: odr.part }); }
      if (RS.drag) { var rd = RS.drag; RS.drag = null; if (rd.moved) { if (XW.onShellMove) XW.onShellMove(rd.oid, +rd.u.toFixed(3), +rd.v.toFixed(3)); } else if (XW.onShellPick) XW.onShellPick({ oid: rd.oid, part: rd.part }); }
      if (ROOM.drag) {
        snapGuides(null, null); var rd0 = ROOM.drag, dw = rd0.w; ROOM.drag = null;
        var mv = [{ rid: dw.userData.rid, x: +dw.position.x.toFixed(3), z: +dw.position.z.toFixed(3), y: rd0.acc ? +dw.position.y.toFixed(3) : undefined }].concat((rd0.riders || []).map(function (r) { return { rid: r.w.userData.rid, x: +r.w.position.x.toFixed(3), z: +r.w.position.z.toFixed(3) }; }));
        if (XW.onRoomMoves) XW.onRoomMoves(mv); else if (XW.onRoomMove) XW.onRoomMove(mv[0].rid, mv[0].x, mv[0].z);
      }
      if (st.cam) { st.cam = false; st.lastDrag = performance.now(); }
      if (down && e.type === 'pointerup' && e.target === canvas && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7 && performance.now() - down.t < 550) {
        var mo = motionAt(e.clientX, e.clientY);
        var spk = st.kind === 'room' && !roomAt(e.clientX, e.clientY) && shellAt(e.clientX, e.clientY);
        if (spk && spk.kind === 'part') { var suv = shellUV(spk.part, spk.point); if (XW.onShellPick) XW.onShellPick({ part: spk.part, u: +suv[0].toFixed(3), v: +suv[1].toFixed(3) }); }
        else if (st.kind === 'cubixcfg' && !cfgAt(e.clientX, e.clientY)) { CFG.sel = null; cfgMark(); if (XW.onCfgPick) XW.onCfgPick(null); }
        else if (mo) { toggleMotion(mo); if (XW.onMotion) XW.onMotion(mo); }
        else if (humanAt(e.clientX, e.clientY)) humanLine(!HUM.line);
        else if (lampAt(e.clientX, e.clientY)) { item.userData.lamp.userOff = item.userData.lamp.on; lampSet(!item.userData.lamp.on); }   // C78: ketuk lampu = nyala / mati
        else { var k = hit(e.clientX, e.clientY); if (k && XW.onPick) XW.onPick(k); }
      }
      down = null;
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) {
      if (orbit) return;                                   // Atelier: OrbitControls yang mengurus zoom
      e.preventDefault();
      setZoom(st.zoom * Math.exp(e.deltaY * (e.deltaMode ? .06 : .0013)));
    }, { passive: false });
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); XW.ok = false; if (XW.onLost) XW.onLost(); });
    setMood('senja', 0);
    requestAnimationFrame(loop);
    XW.ok = true;
    return true;
  };

  /* ---------------------------------------------------------------- API */
  XW.setInsets = function (l, r, b, t, dur) {
    inset.l = l || 0; inset.r = r || 0; inset.b = b || 0; inset.t = t || 0;
    if (!orbit) frameItem(null, dur == null ? 1.2 : dur);
  };
  // v10 (GPT 20 Des, B.5): jendela pratinjau produk di ponsel ikut bergulir bersama isi halaman → model ikut naik tanpa bingkai ulang
  XW.scrollShift = function (px) { inset.s = px || 0; XW.lastInput = performance.now(); };
  XW.setRoom = function (id) {
    st.room = id;
    if (id === 'atelier' && st.kind === 'cubix') {
      var go = function () { if (st.room === 'atelier' && st.kind === 'cubix') { st.spin = 0; setOrbit(true); } };
      if (G && !XW.reduced) G.delayedCall(1.4, go); else go();
    } else if (orbit) { setOrbit(false, true); frameItem(null, 1.2); }
  };
  XW.showCubix = function () {
    req++;
    if (item === O.cubix && O.cubix.visible) { frameItem(null, 1.2); return; }
    present('cubix', O.cubix);
  };
  // produk tanpa model 3D: foto apa adanya (latar tidak dipotong) dalam bingkai di atas penyangga
  function photoSize(r) { var w = 1.4, h = w / r.aspect; if (h > 1.5) { h = 1.5; w = h * r.aspect; } return [w, h]; }
  XW.showProduct = function (p, url) {
    var my = ++req;
    return getRaw(url).then(function (r) {
      if (my !== req) return;
      var s = photoSize(r), g = makeBillboard(r.tex, s[0], s[1], true);
      g.visible = false; scene.add(g);
      g.userData.dispose = function () { scene.remove(g); g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== mats.brass) o.material.dispose(); }); };
      present('product', g);
    });
  };
  /* ---------------------------------------------------------------- LAMPU: posisi sesuai jenis & menyala
     Penamaan XIONCO: SKY = plafon (gantung), CLOUD = dinding, HILL = lampu meja, TERRA = lampu lantai.
     Dinding (lampu aksen dinding) & plafon muncul perlahan bertepi lembut hanya untuk lampu yang membutuhkannya;
     lampu menyala (bagian lampu bercahaya + sumber cahaya + pendar) dan cahaya panggung diredupkan (LAMPK) agar
     fokus ke lampu. Hanya untuk tampilan produk tunggal — Ruang memakai makeModel tanpa ini. */
  var CEIL_Y = 2.4, WALL_Y = 1.45, TABLE_H = .5, LAMP_C = col('#ffcf9a'), LAMPK = { k: 1 }, WALL_C = '#b3b1ad';   // dinding abu muda
  /* 30 Okt (C76): ruang produk katalog — plafon minimal 2,8 m, diatur di klik kanan sampai 4,5 m; tembok pendek BERKETEBALAN
     (12 cm, lebar ≤ 1 m, setinggi plafon, kaki di lantai) dan bisa disembunyikan di klik kanan. */
  var SHELL = { h: 2.8, walls: true }, WALL_T = .12;
  function wallW(w) { return w > .95 ? w + .1 : Math.max(.6, Math.min(1, w + .4)); }   // ≤ 1 m; produk lebih lebar dari 95 cm: selebar produk + 10 cm
  /* 31 Okt (C83, pemilik): "dinding di buat memiliki profile yang bagus, jangan terlalu flat" — denah tembok bersudut depan
     membulat (bullnose r 1,6 cm) + plint dua undak di kaki (7 cm menonjol 1,2 cm, lalu tali 1,2 cm menonjol 0,6 cm) yang
     membungkus muka & sisi. Badan tembok setinggi 1 satuan, tinggi diatur lewat scale.y (radius sudut tetap). */
  function wallPlan(w, d, r, e) {   // denah: muka depan di y = −e, belakang di y = d; sudut depan membulat
    var s = new T.Shape(), x = w / 2 + e, f = -e; r += e;
    s.moveTo(-x, d); s.lineTo(-x, f + r); s.absarc(-x + r, f + r, r, Math.PI, Math.PI * 1.5, false);
    s.lineTo(x - r, f); s.absarc(x - r, f + r, r, Math.PI * 1.5, Math.PI * 2, false); s.lineTo(x, d); s.closePath();
    return s;
  }
  function wallPrism(w, h, e, r) {   // denah diekstrusi tegak: alas di y = 0, muka depan di z = e
    var geo = new T.ExtrudeGeometry(wallPlan(w, WALL_T, r, e), { depth: h, bevelEnabled: false, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2); return geo;
  }
  /* 31 Okt (C84, pemilik): "profile kotak2 di dinding, ada 2 atas bawah, ada di samping dan atas juga" — bingkai list kotak
     (boiserie): DUA panel di muka (bawah setinggi lambri ±86 cm, atas sampai 28 cm di bawah plafon), panel yang sama di kedua
     sisi tembok, dan list atas (kornis dua undak) di bawah plafon. List dua lapis: dasar 3 cm × 0,7 cm + manik 1,2 cm × 1,3 cm.
     Panel atas & kornis ikut Tinggi plafon (userData.wfit). Cermin / saklar ikut berpanel (C87: tembok mundur 1,6 cm, cermin tergantung di depan list). */
  var WBOX = new T.BoxGeometry(1, 1, 1);
  function fitY(o, fy) {   // fy(H) → [y0, y1] (bentang) atau angka (posisi alas)
    o.userData.wfit = function (H, dur) {
      var q = fy(H), to = typeof q === 'number' ? { py: q } : { sy: q[1] - q[0], py: (q[0] + q[1]) / 2 };
      if (dur) { if (to.sy != null) tw(o.scale, { y: to.sy, duration: dur, ease: 'power2.inOut' }); tw(o.position, { y: to.py, duration: dur, ease: 'power2.inOut' }); }
      else { if (to.sy != null) o.scale.y = to.sy; o.position.y = to.py; }
    };
    o.userData.wfit(SHELL.h); return o;
  }
  function wallPanels(wg, mt, zf, w, R, fit) {   // fit { y0, y1 }: barang di tembok → panel atas membingkainya (C87)
    var strip = function (face, a0, a1, fy, d) {   // face f = muka (a = x), l / r = sisi (a = z); d = tebal menonjol
      var s = new T.Mesh(WBOX, mt);
      if (face === 'f') { s.scale.set(a1 - a0, 1, d); s.position.set((a0 + a1) / 2, 0, zf + d / 2); }
      else { var sx = face === 'r' ? 1 : -1; s.scale.set(d, 1, a1 - a0); s.position.set(sx * (w / 2 + d / 2), 0, (a0 + a1) / 2); }
      wg.add(fitY(s, fy));
    };
    var frame = function (face, a0, a1, y0, top, sw, d) {   // top(H) = tepi atas panel; tiang di antara palang (tidak bertumpuk → tanpa z-fight)
      strip(face, a0, a1, function () { return [y0, y0 + sw]; }, d);
      strip(face, a0, a1, function (H) { var t = top(H); return [t - sw, t]; }, d);
      [a0, a1 - sw].forEach(function (a) { strip(face, a, a + sw, function (H) { return [y0 + sw, top(H) - sw]; }, d); });
    };
    var ub = LIFT + .98, ut = function (H) { return H - .28; }, t0 = fit ? fit.y1 + .1 : 0;
    if (fit) { ub = Math.max(LIFT + .16, Math.min(ub, fit.y0 - .1)); ut = function (H) { return Math.min(H - .14, Math.max(H - .28, t0)); }; }
    var lt = ub - .12, panels = [];   // bawah (lambri), atas — panel bawah dilewati bila terlalu pendek (< 25 cm, cermin panjang)
    if (lt - (LIFT + .16) >= .25) panels.push([LIFT + .16, function () { return lt; }]);
    panels.push([lt - (LIFT + .16) >= .25 ? ub : LIFT + .16, ut]);
    panels.forEach(function (p) {
      var a0 = -w / 2 + .07, a1 = w / 2 - .07;
      frame('f', a0, a1, p[0], p[1], .03, .007);   // list dasar
      frame('f', a0 + .009, a1 - .009, p[0] + .009, function (H) { return p[1](H) - .009; }, .012, .013);   // manik di tengah list
      ['l', 'r'].forEach(function (f) { frame(f, zf - WALL_T + .022, zf - R - .014, p[0], p[1], .012, .006); });   // sisi: list tunggal
    });
    [[.06, .012, .06], [.012, .006, .072]].forEach(function (q) {   // kornis: pita atas, lalu tali di bawahnya
      var c = new T.Mesh(wallPrism(w, q[0], q[1], R), mt); c.position.z = zf; wg.add(fitY(c, function (H) { return H - q[2]; }));
    });
  }
  function shellWall(spin, zf, w, props, fit) {   // muka depan di zf (tepat di belakang produk), tebal ke belakang
    var wg = new T.Group(), R = .016;
    var m = new T.Mesh(wallPrism(w, 1, 0, R).translate(0, -.5, 0), propMat(WALL_C));
    m.scale.set(1, SHELL.h - LIFT, 1); m.position.set(0, LIFT + (SHELL.h - LIFT) / 2, zf);   // berdiri di atas podium (C77)
    m.userData.wallSlab = true;
    var sk = new T.MeshStandardMaterial({ color: col('#9f9c97'), roughness: .62, metalness: 0, envMapIntensity: .2, transparent: true, opacity: 0 }); sk.userData.solid = true;
    [[.07, .012, 0], [.012, .006, .07]].forEach(function (q) {   // plint: undak bawah, lalu tali di atasnya
      var p = new T.Mesh(wallPrism(w, q[0], q[1], R), sk); p.position.set(0, LIFT + q[2], zf); wg.add(p);
    });
    wallPanels(wg, m.material, zf, w, R, fit);
    wg.add(m);
    wg.traverse(function (o) { if (o.isMesh) { o.userData.noPick = true; o.castShadow = true; o.receiveShadow = true; } });
    wg.userData.shellWall = true; wg.visible = SHELL.walls;
    spin.add(wg); props.push(m.material, sk);
    // bayangan kontak di lantai depan kaki tembok (lantai produk bertembok = LIFT) → tembok menapak, tidak tampak melayang
    var cs = new T.Mesh(new T.PlaneGeometry(w + .12, .34), new T.MeshBasicMaterial({ map: wallContactTex(), color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
    cs.rotation.x = -Math.PI / 2; cs.position.set(0, LIFT + .002, zf + .17); cs.renderOrder = 2;
    cs.userData.noPick = true; cs.userData.shellWall = true; cs.visible = SHELL.walls; spin.add(cs); props.push(cs.material);
    return m;
  }
  var wcTex = null;
  function wallContactTex() {   // gradasi: pekat di kaki tembok, memudar 34 cm ke depan; tepi kiri-kanan melembut
    if (wcTex) return wcTex;
    var c = document.createElement('canvas'); c.width = 64; c.height = 128; var g = c.getContext('2d'), d = g.createImageData(64, 128);
    for (var y = 0; y < 128; y++) for (var x = 0; x < 64; x++) {
      var v = 1 - y / 127, u = Math.min(x, 63 - x) / 10, a = Math.pow(v, 2.2) * .62 * Math.min(1, u); d.data[(y * 64 + x) * 4 + 3] = Math.round(a * 255);   // baris atas kanvas = sisi tembok (bidang diputar −90° di X)
    }
    g.putImageData(d, 0, 0); return (wcTex = new T.CanvasTexture(c));
  }
  /* 31 Okt (C78, pemilik): "lampu bisa di nyalakan apabila di klik … klik sekali lagi off" — semua lampu (juga cincin LED soket
     VAZRA) tampil MATI; ketuk lampu di panggung → menyala (bagian lampu bercahaya, sumber cahaya, pendar; panggung diredupkan),
     ketuk lagi → mati. lamp.k 0..1 = tingkat nyala; e.k (per bagian, soket VAZRA) menimpa lamp.k. */
  function lampCtl(lamp, em, lights, glows) {
    lamp.k = 0; lamp.on = false; lamp.glows = glows || [];
    lamp.em = em.map(function (mt) { return { mt: mt, i0: mt.emissiveIntensity, c0: mt.color.clone() }; });
    lamp.lights = (lights || []).map(function (l) { return { l: l, i0: l.intensity }; });
    lamp.apply = function () {
      lamp.em.forEach(function (e) { var k = e.k == null ? lamp.k : e.k; e.mt.emissiveIntensity = e.i0 * k; if (e.c0) e.mt.color.copy(e.c0).multiplyScalar(.4 + .6 * k); if (e.mt.userData.glow) e.mt.userData.glow.forEach(function (m) { if (m.uniforms) m.uniforms.uK.value = k; else m.opacity = k; }); });   // mati: diffuser opal redup (tidak tampak menyala)
      lamp.lights.forEach(function (e) { e.l.intensity = e.i0 * lamp.k; });   // intensitas, bukan visible: jumlah lampu tetap → shader tidak dikompilasi ulang
      lamp.glows.forEach(function (mt) { mt.opacity = lamp.k; });
    };
    lamp.apply(); return lamp;
  }
  function lampSet(on, dur) {
    var lamp = item && item.userData.lamp; if (!lamp || !lamp.apply) return;
    lamp.on = on; dur = dur == null ? .9 : dur;
    if (lamp.kit) lamp.em.forEach(function (e, i) { tw(e, { k: on ? 1 : 0, duration: .35, delay: (on ? i : lamp.em.length - 1 - i) * .06, ease: on ? 'power2.out' : 'power2.in', overwrite: 'auto', onUpdate: lamp.apply }); });   // kiri → kanan, mati kanan → kiri
    else tw(lamp, { k: on ? 1 : 0, duration: dur, ease: on ? 'power2.out' : 'power2.inOut', overwrite: 'auto', onUpdate: lamp.apply });
    if (!lamp.dark) tw(LAMPK, { k: on ? lamp.dim || .3 : 1, duration: dur * 1.5, ease: 'power2.inOut', overwrite: 'auto' });
    if (XW.onLamp) XW.onLamp(on);
  }
  function lampAt(x, y) { var lamp = item && item.userData.lamp; return !!(lamp && lamp.apply && (lamp.kit ? lamp.em.length : 1) && hit(x, y)); }
  XW.lampToggle = function () { var lamp = item && item.userData.lamp; if (lamp && lamp.apply) lampSet(!lamp.on); };
  /* 31 Okt (C79, pemilik): "lampu yang menyala seharusnya pada spiral putihnya … cahayanya dari dalam putih, binar soft, 3000–4000K".
     Titik-titik pendar lembut disebar di sepanjang permukaan pemancar (jarak 1 cm), dua lapis: inti putih hangat ±4000K yang rapat
     + halo 3500K yang lebar → cahaya tampak keluar dari dalam pita dan mengikuti bentuknya (bukan bulatan / garis lurus). */
  var softT = null;
  function softTex() { return softT || (softT = radialTex([[0, 'rgba(255,255,255,.85)'], [.3, 'rgba(255,255,255,.5)'], [.62, 'rgba(255,255,255,.14)'], [1, 'rgba(255,255,255,0)']])); }
  function shapeGlow(spin, meshes, layers, cell) {
    var inv = new T.Matrix4(), v = new T.Vector3(), seen = {}, pos = []; cell = cell || .006;
    spin.updateMatrixWorld(true); inv.copy(spin.matrixWorld).invert();
    meshes.forEach(function (o) {
      var pa = o.geometry && o.geometry.attributes.position; if (!pa) return;
      for (var i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        var key = Math.round(v.x / cell) + ',' + Math.round(v.y / cell) + ',' + Math.round(v.z / cell); if (seen[key]) continue; seen[key] = 1;
        pos.push(v.x, v.y, v.z);
      }
    });
    if (!pos.length) return [];
    var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    return (layers || [[.055, '#fff1de', .2], [.15, '#ffc489', .055]]).map(function (L) {   // [ukuran m, warna (inti ±4000K · halo 3500K), kekuatan]
      var mt = new T.PointsMaterial({ map: softTex(), size: L[0], sizeAttenuation: true, color: col(L[1]).multiplyScalar(L[2]), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
      var pt = new T.Points(geo, mt); pt.userData.noPick = true; pt.renderOrder = 30; pt.frustumCulled = false; spin.add(pt); return pt;
    });
  }
  function lampMount(p) {
    if (!p || (p.cat !== 'lighting' && (p.kats || []).indexOf('Lightings') < 0)) return null;
    var t = [p.name, p.type, p.shopName].join(' ').toLowerCase();
    if (p.mount) return p.mount;   // pengecualian dari katalog (mis. AETHER CLOUD Q1 = lampu gantung)
    if (/\bsky\b|pendant|ceiling|chandelier|gantung|plafon/.test(t)) return 'ceiling';
    if (/\bcloud\b|wall light|dinding/.test(t)) return 'wall';
    if (/\bhill\b|table lamp|lampu meja/.test(t)) return 'table';
    if (/\bterra\b|floor|standing|lantai/.test(t)) return 'floor';
    return 'auto';   // tanpa nama seri: tinggi < 70 cm → meja, selain itu lantai
  }
  var glowT = null, lineTex = null;   // 26 Okt (no. 52): dulu "glowTex" — menimpa function glowTex() (ruangan dengan cove / perapian gagal dibangun)
  function radialTex(stops) { var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach(function (s) { r.addColorStop(s[0], s[1]); }); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new T.CanvasTexture(c); }
  function glow() { return glowT || (glowT = radialTex([[0, 'rgba(255,226,180,.9)'], [.2, 'rgba(255,205,150,.35)'], [.55, 'rgba(255,190,130,.06)'], [1, 'rgba(255,180,120,0)']])); }
  // pendar garis (lampu aksen batang): terang di sumbu, cepat memudar ke samping & di kedua ujung
  function lineGlow() {
    if (lineTex) return lineTex;
    var c = document.createElement('canvas'); c.width = 64; c.height = 256; var g = c.getContext('2d');
    var h = g.createLinearGradient(0, 0, 64, 0); [[0, 0], [.3, .08], [.44, .5], [.5, 1], [.56, .5], [.7, .08], [1, 0]].forEach(function (s) { h.addColorStop(s[0], 'rgba(255,214,165,' + s[1] + ')'); });
    g.fillStyle = h; g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = 'destination-in'; var v = g.createLinearGradient(0, 0, 0, 256); [[0, 0], [.08, 1], [.92, 1], [1, 0]].forEach(function (s) { v.addColorStop(s[0], 'rgba(0,0,0,' + s[1] + ')'); }); g.fillStyle = v; g.fillRect(0, 0, 64, 256);
    return (lineTex = new T.CanvasTexture(c));
  }
  var washTx = null;
  function washTex() {
    if (washTx) return washTx;
    var W = 128, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'), d = g.createImageData(W, H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var u = Math.abs(x - W / 2) / (W / 2), v = y / H, a = Math.exp(-u * u * 16) * .55 + Math.exp(-u * u * 4.5) * .45;
      var e = v < .3 ? v / .3 : v > .7 ? (1 - v) / .3 : 1; a *= e * e * (3 - 2 * e);
      var k = (y * W + x) * 4; d.data[k] = 255; d.data[k + 1] = 214; d.data[k + 2] = 168; d.data[k + 3] = Math.round(a * 255);
    }
    g.putImageData(d, 0, 0); return (washTx = new T.CanvasTexture(c));
  }
  // dinding / plafon padat; transparan hanya selama memudar masuk (present → solid lagi)
  function propMat(hex) { var mt = new T.MeshStandardMaterial({ color: col(hex), roughness: .93, metalness: 0, envMapIntensity: .12, transparent: true, opacity: 0 }); mt.userData.solid = true; return mt; }
  /* dekor dinding tanpa cahaya (cermin dinding MIERU): digantung ±1,5 m di dinding abu padat, podium disembunyikan */
  function stageWallDecor(g, p) {
    if (lampMount(p) || !/wall mirror|cermin dinding|power switch|saklar/i.test([p.name, p.type, p.shopName].join(' '))) return;   // cermin dinding & saklar VAZRA
    var spin = g.userData.spin, m = spin.children[0], box = new T.Box3(), sz = new T.Vector3(), props = [];
    m.updateMatrixWorld(true); box.setFromObject(m); box.getSize(sz);
    m.position.y += Math.max(.3, 1.5 - sz.y / 2) - box.min.y; m.updateMatrixWorld(true); box.setFromObject(m);
    shellWall(spin, box.min.z - .019, wallW(sz.x), props, { y0: box.min.y, y1: box.max.y });   // C87 (pemilik: "kenapa masih ada tembok yang tidak ada profile kotak?"): cermin / saklar kini berpanel juga — tembok mundur 1,6 cm, cermin tergantung di depan list (tidak menembus)
    g.userData.plinthB = { w: wallW(sz.x) + .25, d: Math.max(.35, sz.z + .3) };   // podium menampung tembok (C77)
    g.children.forEach(function (o) { if (o.userData.blob) { o.visible = false; o.userData.blobOff = true; } });
    var y0 = Math.max(0, box.min.y - LIFT - (sz.y > .4 ? .3 : .08));
    g.userData.bounds = { w: Math.max(sz.x, sz.x > .4 ? .9 : .3), h: box.max.y + (sz.y > .4 ? .3 : .08) - LIFT - y0, d: sz.z, y0: y0, pitch: -.06, yaw: -.12, lamp: true };
    g.userData.lamp = { mount: 'wall', props: props, line: null, wall: true, dark: true };
  }
  function stageLamp(g, p) {
    var mount = lampMount(p); if (!mount) return;
    var spin = g.userData.spin, m = spin.children[0], b = g.userData.bounds, box = new T.Box3(), sz = new T.Vector3();
    m.updateMatrixWorld(true); box.setFromObject(m); box.getSize(sz);
    if (mount === 'auto') mount = sz.y < .7 ? 'table' : 'floor';
    // lampu dinding menghadap samping (tipis di X, mis. cincin) → diputar agar muka menghadap depan, dinding di belakang
    if (mount === 'wall' && sz.x < sz.z * .5 && !p.modelRot) { m.rotation.y += Math.PI / 2; m.updateMatrixWorld(true); box.setFromObject(m); box.getSize(sz); var c0 = box.getCenter(new T.Vector3()); m.position.x -= c0.x; m.position.z -= c0.z; m.updateMatrixWorld(true); box.setFromObject(m); }
    var bottom = mount === 'wall' ? Math.max(.25, WALL_Y - sz.y / 2) : mount === 'ceiling' ? Math.max(.35, SHELL.h - sz.y) : mount === 'table' ? LIFT + TABLE_H : LIFT;
    m.position.y += bottom - box.min.y; m.updateMatrixWorld(true); box.setFromObject(m);
    var props = [], add = function (o) { o.userData.noPick = true; o.castShadow = false; o.receiveShadow = true; spin.add(o); if (o.material && o.material.transparent) props.push(o.material); return o; };
    var blob = g.children.filter(function (o) { return o.userData.blob; })[0];
    var WW = wallW(sz.x), ceilTop = 0;
    if (mount === 'wall') {   // tembok pendek berketebalan di belakang lampu (lantai sampai plafon)
      shellWall(spin, box.min.z - .003, WW, props, { y0: box.min.y, y1: box.max.y });   // C87: panel atas membingkai lampu
      if (blob) { blob.visible = false; blob.userData.blobOff = true; }   // C82: tidak dimunculkan lagi tiap frame (noda terpotong di kaki tembok)
    } else if (mount === 'ceiling') {   // plafon di atas lampu gantung
      var cl = add(new T.Mesh(new T.PlaneGeometry(16, 16), propMat('#3c342d')));
      cl.rotation.x = Math.PI / 2; cl.position.y = ceilTop = box.max.y + .002; cl.userData.shellCeil = true;
      if (blob) { blob.visible = false; blob.userData.blobOff = true; }
    } else if (mount === 'table') {   // meja samping kecil
      /* pemilik 5 Des (K40): tiang tengah hitam menyatu dengan tangkai lampu → rangka seperti meja nested bulat ROULED:
         daun kayu bulat, cincin besi tipis di bawah daun, 4 kaki ramping di tepi (masuk 2,2 cm dari tepi daun), cincin di lantai */
      var r = Math.max(.19, Math.max(sz.x, sz.z) / 2 + .08);
      var tm = new T.MeshStandardMaterial({ color: col('#3d2c22'), roughness: .5, metalness: 0 }), mm = new T.MeshStandardMaterial({ color: col('#1b1815'), roughness: .35, metalness: .8 });
      var topT = .028, rr = r - .022, rod = .0055, legH = TABLE_H - topT - 2 * rod;
      var top = add(new T.Mesh(new T.CylinderGeometry(r, r, topT, 64), tm)); top.position.y = LIFT + TABLE_H - topT / 2; top.castShadow = true;
      [LIFT + TABLE_H - topT - rod, LIFT + rod].forEach(function (y) { var rg = add(new T.Mesh(new T.TorusGeometry(rr, rod, 10, 96), mm)); rg.rotation.x = Math.PI / 2; rg.position.y = y; rg.castShadow = true; });
      for (var li = 0; li < 4; li++) { var la = Math.PI / 4 + li * Math.PI / 2, lg = add(new T.Mesh(new T.CylinderGeometry(rod, rod, legH, 12), mm)); lg.position.set(Math.cos(la) * rr, LIFT + rod + legH / 2, Math.sin(la) * rr); lg.castShadow = true; }
      if (blob) blob.scale.set(r * 2.6, r * 2.6, 1);
    }
    // menyala: material lampu (LED / diffuser / kap / cat terang) bercahaya; sumber cahaya di bagian lampu
    var em = new T.Box3(), ems = [], emo = [], cl = new Map(), mlist = g.userData.mats || [];
    m.traverse(function (o) {
      if (!o.isMesh) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (mt, mi) {
        if (!mt || !mt.color) return;
        var nm = (mt.name || '').toLowerCase(), light = (mt.color.r + mt.color.g + mt.color.b) / 3 > .5;
        if (/led|diffuser|lamp|light|bulb|kap|shade|acryl|opal|emit/.test(nm) || (mt.userData.role === 'paint' && light) || (mt.emissive && mt.emissive.r + mt.emissive.g + mt.emissive.b > .2)) {
          if (!cl.has(mt)) { var c2 = mt.clone(); c2.userData = Object.assign({}, mt.userData); cl.set(mt, c2); var li = mlist.indexOf(mt); if (li >= 0) mlist[li] = c2; }   // C78: klon — nyala/mati tidak menyentuh model di cache
          var mc = cl.get(mt); if (Array.isArray(o.material)) o.material[mi] = mc; else o.material = mc; mt = mc;
          mt.emissive = LAMP_C.clone(); mt.emissiveIntensity = 2.4; if (mt.emissiveMap === undefined) mt.emissiveMap = null; mt.needsUpdate = true;
          if (ems.indexOf(mt) < 0) ems.push(mt);
          if (emo.indexOf(o) < 0) emo.push(o);
          em.expandByObject(o);
        }
      });
    });
    // lampu batang tanpa material lampu (mis. lampu lantai tongkat): tiang di atas alas = pemancar
    if (em.isEmpty() && (mount === 'floor' || mount === 'table') && sz.y > .5) { var cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2; em.set(new T.Vector3(cx - .008, box.min.y + sz.y * .2, cz - .008), new T.Vector3(cx + .008, box.max.y - .01, cz + .008)); }
    var esz = em.isEmpty() ? null : em.getSize(new T.Vector3()), ec = em.isEmpty() ? null : em.getCenter(new T.Vector3());
    var dims = esz ? [['x', esz.x], ['y', esz.y], ['z', esz.z]].sort(function (a, b2) { return b2[1] - a[1]; }) : null;
    var line = dims && dims[0][1] > .2 && ((dims[1][1] < .06 && dims[0][1] > dims[1][1] * 4) || (dims[2][1] < .02 && dims[0][1] > dims[1][1] * 8)) ? dims[0][0] : null;   // C113: cincin pipih (AETHER CLOUD Q1, 7 × 38 cm) bukan batang — dulu jadi tongkat putih di bawah cincin
    var loop = !line && dims && dims[0][1] > .2 && dims[2][1] < .02 && dims[1][1] > .04;   // C113: LED berbentuk lingkar pipih → LED itu sendiri yang berpendar   // batang: sumbu terpanjang ≥ 4× lainnya DAN tipis (< 6 cm) atau pipih (< 2 cm) — heliks S88 (±19 × 19 cm) bukan batang (C77)
    var pos = ec ? ec.clone() : new T.Vector3(0, mount === 'ceiling' ? box.min.y + .04 : mount === 'wall' ? (box.min.y + box.max.y) / 2 : box.max.y - sz.y * .08, 0);
    if (mount === 'ceiling' && ec && !line) pos.y = em.min.y + .02;
    var wallZ = box.min.z;
    var wash = line === 'y' && (mount === 'wall' || mount === 'floor'), floorWall = false;
    if (wash && mount === 'floor') {   // lampu lantai tongkat: dinding abu di belakangnya (seperti foto referensi)
      wallZ = box.min.z - .03; floorWall = true;
      shellWall(spin, wallZ, WW, props);
    }
    if (line) {   // aksen garis: cahaya hanya sepanjang batang (tidak membulat ke mana-mana)
      var Ln = esz[line], n = Math.max(2, Math.min(6, Math.round(Ln / .22))), tot = wash ? .3 : mount === 'ceiling' ? 3.4 : mount === 'wall' ? 3.6 : 2.2;
      if (wash) {   // sapuan lembut di dinding sepanjang batang (bukan lingkaran)
        var wh = mount === 'floor' ? (em.max.y - LIFT) * 1.3 + .3 : Ln * 1.6 + .5, wm = new T.MeshBasicMaterial({ map: washTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0, color: col('#ffffff').multiplyScalar(.3) });
        var wp = new T.Mesh(new T.PlaneGeometry(Math.min(WW - .04, Math.max(1.6, Ln * 1.2)), wh), wm); wp.userData.noPick = true; wp.userData.shellWall = true; wp.visible = SHELL.walls; wp.renderOrder = 5;   // sapuan cahaya tidak melewati tepi tembok pendek
        wp.position.set(pos.x, mount === 'floor' ? LIFT + wh * .38 : pos.y, wallZ + .018); spin.add(wp); props.push(wm);   // lantai: pita mulai dari lantai
      }
      for (var i = 0; i < n; i++) {
        var q = pos.clone(); q[line] = em.min[line] + Ln * (i + .5) / n;
        if (wash) q.z = wallZ + .3; else if (mount === 'wall' || floorWall) q.z = wallZ + .07;   // dekat dinding → pita cahaya sempit di dinding
        var lp = new T.PointLight(LAMP_C, tot / n * 1.6, wash ? 1.3 : mount === 'wall' ? .55 : mount === 'ceiling' ? 1.2 : .7, 2); lp.position.copy(q); spin.add(lp);
        if (mount === 'ceiling') { var ls = new T.SpotLight(LAMP_C, tot / n, 3.2, .55, .9, 1.6); ls.position.copy(q); ls.target.position.set(q.x, 0, q.z); spin.add(ls, ls.target); }
      }
      // strip LED: garis tipis bercahaya sepanjang batang (sisi depan / bawah), tidak terpengaruh cahaya panggung
      var th = wash ? .0035 : Math.max(.003, Math.min(.01, (dims[1][1] || .01) / 2 + .0015));
      var strip = new T.Mesh(new T.CylinderGeometry(th, th, Ln, 12), new T.MeshBasicMaterial({ color: col('#ffe6c2'), transparent: true, opacity: 0 })); strip.userData.noPick = true; strip.position.copy(pos); props.push(strip.material);   // C78: ikut nyala/mati
      if (line === 'x') strip.rotation.z = Math.PI / 2; else if (line === 'z') strip.rotation.x = Math.PI / 2;
      if (wash) strip.position.z = (mount === 'wall' ? em.max.z - .016 : pos.z - .008) - th * .4;   // LED di sisi belakang batang (menghadap dinding)
      else if (mount === 'wall') strip.position.z = em.max.z - th * .5; else if (mount === 'ceiling') strip.position.y = em.min.y + th * .5;
      spin.add(strip);
      // pendar garis: dua bidang bersilang sepanjang batang, ikut berputar bersama produk
      var gm = new T.MeshBasicMaterial({ map: lineGlow(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, opacity: 0, toneMapped: false });
      var wid = Math.max(.07, Math.min(.14, Ln * .1)); if (wash) gm.color.setScalar(.22);   // sapuan: pendar di batang tipis saja
      [0, Math.PI / 2].forEach(function (rot) {
        var pg = new T.Mesh(new T.PlaneGeometry(wid, Ln * 1.06), gm); pg.userData.noPick = true; pg.renderOrder = 30; pg.position.copy(pos);
        if (line === 'x') { pg.rotation.z = Math.PI / 2; pg.rotation.x = rot; } else if (line === 'z') { pg.rotation.x = Math.PI / 2; pg.rotation.y = rot; } else pg.rotation.y = rot;
        spin.add(pg);
      });
      props.push(gm);
    } else if (loop) {   // C113 (pemilik): Q1 — cahaya dari LED putihnya: binar mengikuti bentuk lingkar + titik cahaya sepanjang lingkar, bukan bola cahaya
      for (var li = 0; li < 3; li++) { var lpl = new T.PointLight(LAMP_C, .55, 1.4, 2); lpl.position.set(ec.x, em.min.y + esz.y * (li + .5) / 3, ec.z + .02); spin.add(lpl); }
      if (mount === 'ceiling') { var lsp = new T.SpotLight(LAMP_C, 1.6, 4, .8, .9, 1.6); lsp.position.set(ec.x, em.min.y + .02, ec.z); lsp.target.position.set(ec.x, 0, ec.z); spin.add(lsp, lsp.target); }
      shapeGlow(spin, emo).forEach(function (q) { props.push(q.material); });
    } else if (esz && esz.y > .5 && mount === 'floor') {   // C77: pemancar tinggi berbentuk (heliks S88): bentuk pemancar SENDIRI yang menyala —
      for (var hi = 0; hi < 4; hi++) {                      //   4 titik cahaya sepanjang tinggi, tanpa garis lurus / pendar bulat besar
        var hpl = new T.PointLight(LAMP_C, .5, 1.6, 2); hpl.position.set(ec.x, em.min.y + esz.y * (hi + .5) / 4, ec.z); spin.add(hpl);
      }
      shapeGlow(spin, emo).forEach(function (q) { props.push(q.material); });   // C79: binar lembut mengikuti bentuk spiral
    } else {
      var pl = new T.PointLight(LAMP_C, mount === 'ceiling' ? 2.2 : 1.6, mount === 'wall' ? .9 : 2.6, 2); pl.position.copy(pos); if (mount === 'wall') pl.position.z = Math.max(wallZ + .08, pos.z); spin.add(pl);
      if (mount === 'ceiling') { var sp = new T.SpotLight(LAMP_C, 2.4, 5, .9, .85, 1.6); sp.position.copy(pos); sp.target.position.set(pos.x, 0, pos.z); spin.add(sp, sp.target); }
      var raised = (mount === 'floor' || mount === 'table') && ec && ec.y > LIFT + .6;   // C113 (pemilik: X4 'belum menyala'): lampu lantai berkap tinggi — kolam cahaya ke bawah & pendar di bibir bawah kap
      if (raised) { var dsp = new T.SpotLight(LAMP_C, 3.2, 4.2, .75, .95, 1.4); dsp.position.set(pos.x, em.min.y, pos.z); dsp.target.position.set(pos.x, 0, pos.z); spin.add(dsp, dsp.target); pos = pos.clone(); pos.y = em.min.y - .02; }
      var gl = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
      var gs = esz ? Math.max(.14, Math.min(Math.max(esz.x, esz.y, esz.z), .6) * 1.15) : .26;
      gl.scale.set(gs, gs, 1); gl.position.copy(pos); gl.userData.noPick = true; gl.renderOrder = 30; spin.add(gl); props.push(gl.material);
    }
    if (mount === 'ceiling') { var up = new T.PointLight(LAMP_C, .7, 1.4, 2); up.position.set(pos.x, ceilTop - .22, pos.z + .12); spin.add(up); }   // plafon ikut terang lembut
    // bingkai kamera: fokus ke lampu (bukan lantai); plafon dilihat sedikit dari bawah
    var y0 = mount === 'table' || mount === 'floor' ? 0 : Math.max(0, box.min.y - LIFT - (mount === 'ceiling' ? .12 : .3));   // gantung: bingkai dari bawah lampu sampai plafon
    g.userData.bounds = { w: Math.max(b.w, mount === 'wall' ? .9 : mount === 'table' ? r * 2 : b.w), h: (mount === 'ceiling' ? ceilTop + .05 : box.max.y + (mount === 'wall' ? .3 : 0)) - LIFT - y0, d: b.d, y0: y0, pitch: mount === 'ceiling' ? -.13 : mount === 'wall' ? -.1 : null, lamp: true };
    var lights = []; spin.traverse(function (o) { if (o.isLight) lights.push(o); });
    g.userData.lamp = lampCtl({ mount: mount, props: props.filter(function (mt) { return mt.userData.solid; }), line: line, wall: mount === 'wall' || floorWall }, ems, lights, props.filter(function (mt) { return !mt.userData.solid; }));   // C78: mulai mati
    if (mount === 'ceiling') g.userData.ceilY = ceilTop;   // kamera dijaga di bawah plafon (C76)
    if (floorWall) g.userData.bounds.w = Math.max(g.userData.bounds.w, 1.1);
    if (mount === 'wall' || floorWall) g.userData.plinthB = { w: WW + .25, d: Math.max(.35, sz.z + .3) };   // podium menampung tembok (C77)
    if (wash) g.userData.bounds.yaw = -.1;   // dinding hampir menghadap kamera (seperti foto referensi)
  }
  // model 3D asli; bila gagal dimuat (belum ada / rusak / dibuka dari file://) kembali ke foto
  /* C113 (pemilik): "semua produk dengan variant, transisinya tidak membuatnya kembali masuk dan keluar, tapi disesuaikan dengan
     apa yang sudah keluar" — varian berupa GLB lain dari produk yang sama (POEL 90–200 cm, GEOM warna, modul lemari POEL) tidak lagi
     turun & naik ulang: model baru dipasang di spin yang sama lalu morphBuilt (sama dengan Customize) mencocokkan bagian — bagian sama
     bergeser / melar ke ukuran baru dan warnanya berganti, bagian baru (bantal kedua) tumbuh bawah → atas satu per satu, bagian yang
     tidak ada lagi menyusut atas → bawah. Lampu, tembok, set ROULED & gerak terbatas tetap memakai jalur lama. */
  var VMORPH_K = 2;   // varian produk: gerak ±1,1 dtk, warna ±0,9 dtk, ease sinus (Customize tetap cepat)
  function morphVariant(prev, g, p) {   // g: model baru yang sudah lengkap (lampu, tembok, warna) tetapi belum tampil
    if (!G || XW.reduced || !prev || prev !== item || st.kind !== 'model' || !prev.visible || prev.userData.pid !== p.id || prev.userData.vs || g.userData.vs) return false;
    var spinA = prev.userData.spin, spinB = g.userData.spin, mA = prev.userData.model, mB = g.userData.model;
    if (!spinA || !spinB || !mA || !mB || mA.parent !== spinA) return false;
    mphKill(true);
    var wasOn = !!(prev.userData.lamp && prev.userData.lamp.on);
    // perlengkapan panggung lama (tembok lampu, plafon, sumber cahaya, pendar) diganti milik model baru
    spinA.children.slice().forEach(function (o) { if (o !== mA) { spinA.remove(o); if (o.geometry) o.geometry.dispose(); } });
    spinB.children.slice().forEach(function (o) { spinB.remove(o); spinA.add(o); });
    var K = VMORPH_K * (p.morphSlow || 1);   // C114 pemilik: "transisi pada variant switching itu di perhalus sangat"; KYOUKAI lebih pelan lagi
    var ok = morphBuilt({ group: mA, dispose: function () { if (mA.parent) mA.parent.remove(mA); } }, { group: mB }, spinA, K);
    if (!ok && mA.parent) mA.parent.remove(mA);
    ['model', 'bounds', 'unit', 'mats', 'built', 'lamp', 'ceilY', 'plinthB'].forEach(function (k) { if (g.userData[k] !== undefined) prev.userData[k] = g.userData[k]; else delete prev.userData[k]; });
    var lamp = prev.userData.lamp;
    if (lamp && lamp.apply) { if (wasOn || !lamp.userOff) { lamp.on = true; lamp.k = 1; lamp.apply(); } }
    var b = prev.userData.bounds, blob = prev.children.filter(function (o) { return o.userData.blob; })[0], blobB = g.children.filter(function (o) { return o.userData.blob; })[0];
    if (blob) { blob.visible = !blobB || blobB.visible; blob.userData.blobOff = blobB && blobB.userData.blobOff; if (!blob.userData.blobOff) tw(blob.scale, { x: b.w * 1.12, y: b.d * 1.2, duration: .55 * K, ease: 'sine.inOut' }); }
    setPlinth(prev.userData.plinthB || b, true, .55 * K); humanPlace(); frameItem(b, Math.max(1.2, .55 * K + .1));
    g.userData.dispose();
    return true;
  }
  /* extras xc_motion.open (kursi bermesin EORDE): tampil tertutup lalu membuka sendiri, satu kursi per giliran kiri -> kanan, supaya
     "1 Mesin" / "2 Mesin" langsung terlihat bedanya (foto toko 01-02: injakan kaki keluar). Ganti susunan: kursi yang sama meneruskan
     keadaannya (yang ditutup pembeli tetap tertutup). Ketuk kursi / Animate menutup dan membuka seperti bagian bergerak lain. */
  function openStart(g, prev, t0) {
    var ms = (g.userData.built && g.userData.built.motions || []).filter(function (m) { return m.open; }); if (!ms.length) return;
    var old = prev && prev.userData.pid === g.userData.pid && prev.userData.built && prev.userData.built.motions || [], gs = [];
    ms.forEach(function (m) { if (gs.indexOf(m.group) < 0) gs.push(m.group); }); gs.sort();
    var isNew = gs.filter(function (k) { return !old.some(function (o) { return o.group === k; }); });
    ms.forEach(function (m) {
      var o = old.filter(function (q) { return q.raw === m.raw; })[0];
      if (o) { m.to = o.to; m.t = m.lin = o.lin == null ? o.t : o.lin; m.hold = Math.max(0, o.hold || 0); m.apply(ease(m.lin)); return; }
      if (XW.reduced) { m.to = m.t = m.lin = 1; m.apply(1); return; }
      m.to = 1; m.hold = t0 + isNew.indexOf(m.group) * mdur(m) * .42;
    });
  }
  XW.showModel = function (p, url, photo, hexStr, kind, show) {   // show { all: [nama bagian], on: [yang tampil] } — set ROULED (vshow)
    var my = ++req, prev = item;
    return getModel(url).then(function (s) {
      if (my !== req) return;
      var g = makeModel(s, p); g.userData.pid = p.id;
      if (show && show.all && show.all.length) { vsInit(g, show.all); vsShow(g, show.on || show.all, false); }
      setupMirrors(g);
      stageLamp(g, p); stageWallDecor(g, p);
      tintModel(g, hexStr, 0, undefined, kind);
      var same = prev && prev === item && prev.userData.pid === p.id;
      openStart(g, same ? prev : null, same ? .1 : 1.7);
      if (!show && morphVariant(prev, g, p)) return;   // C113: varian produk yang sama → berganti di tempat
      g.visible = false; scene.add(g);
      present('model', g);
    }, function (e) {
      if (my !== req) return;
      if (window.console) console.warn('[XW] model 3D tidak bisa dimuat, memakai foto:', url, e && e.message ? e.message : e);
      if (photo) return XW.showProduct(p, photo);
    });
  };
  /* 31 Okt (C77): produk rakitan (VAZRA Power Track) — beberapa GLB digabung jadi satu model: parts [{ url, pos: [x, y, z] }]
     (koordinat GLB: meter, y ke atas). Selebihnya sama dengan showModel (lampu/dinding, podium, muncul). */
  /* 31 Okt (C78): rel sama → TIDAK dibangun ulang ("pw stay"): soket baru turun dari atas ke rel, bergeser sedikit ke tempatnya,
     berputar mengunci (seperempat putaran), lalu cincin LED menyala; dihapus = kebalikannya (mati → putar balik → geser → naik).
     Beberapa sekaligus: satu per satu, kiri → kanan (hapus: kanan → kiri); soket lain bergeser ke jarak barunya. */
  /* C80 (pemilik: "cahaya pada power track terlalu rusak, tidak soft lingkarannya, dan ada garis putus2"): pendar titik-titik C79
     (sampel tiap 3 mm → berbintik) + cincin geometri 1,6 mm yang lebih tipis dari satu piksel (→ putus-putus) diganti SATU bidang
     datar di muka soket dengan shader cincin: inti tajam yang lebarnya minimal ±1 piksel (fwidth) + halo Gauss lembut, dihitung
     per piksel → lingkaran utuh & halus di jarak mana pun. Cincin geometri tetap (warna opal), pendarnya dari shader. */
  var RING_SH = {
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform vec3 uH; uniform float uR; uniform float uW; uniform float uS; uniform float uK; varying vec2 vP;\n' +
      'void main() { float d = abs(length(vP) - uR); float px = fwidth(length(vP)); float w = max(uW, px * .9);\n' +
      ' float core = exp(-(d * d) / (w * w)) * min(1.0, uW / w * 1.6); float halo = exp(-(d * d) / (uS * uS));\n' +
      ' vec3 c = uC * core + uH * halo * .55; float a = uK * clamp(max(core, halo * .55), 0.0, 1.0); if (a < .004) discard; gl_FragColor = vec4(c * uK, 1.0); }'
  };
  function kitRing(c) {   // cincin LED per soket: bahan diklon supaya tiap soket bisa menyala sendiri
    var out = [], meshes = [], inv = new T.Matrix4(), M = new T.Matrix4(), top = -1e9;
    c.updateMatrixWorld(true); inv.copy(c.matrixWorld).invert();
    c.traverse(function (o) {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      top = Math.max(top, o.geometry.boundingBox.clone().applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)).max.y);
      if (!o.material || !o.material.emissive) return;
      var mt = o.material; if (mt.emissive.r + mt.emissive.g + mt.emissive.b < .2 && !/led/i.test(mt.name || '')) return;
      meshes.push(o);
    });
    meshes.forEach(function (o) {
      var mt = o.material, c2 = mt.clone(); c2.userData = Object.assign({}, mt.userData, { env0: .5 }); o.material = c2; out.push(c2);
      var bb = o.geometry.boundingBox.clone().applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)), cen = bb.getCenter(new T.Vector3());
      var R0 = (bb.max.x - bb.min.x + bb.max.z - bb.min.z) / 4 - .0008;   // jari-jari tengah cincin (± 2,14 cm)
      var sm = new T.ShaderMaterial({ uniforms: { uC: { value: col('#fffaf3') }, uH: { value: col('#ffe9d2') }, uR: { value: R0 }, uW: { value: .0009 }, uS: { value: .0055 }, uK: { value: 0 } },
        vertexShader: RING_SH.vertexShader, fragmentShader: RING_SH.fragmentShader, extensions: { derivatives: true }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
      var pl = new T.Mesh(new T.PlaneGeometry((R0 + .02) * 2, (R0 + .02) * 2), sm); pl.rotation.x = -Math.PI / 2; pl.position.set(cen.x, top + .0006, cen.z);
      pl.userData.noPick = true; pl.renderOrder = 30; pl.castShadow = pl.receiveShadow = false; c.add(pl);
      c2.userData.glow = [sm];
    });
    return out;
  }
  function kitLamp(g, K) {   // cincin semua soket = satu lampu (ketuk = nyala / mati); menyala → panggung diredupkan (C79)
    var lamp = g.userData.lamp || (g.userData.lamp = lampCtl({ kit: true, dim: .18, props: [] }, []));   // C79: cincin menyala → lampu utama panggung diredupkan (dulu tidak) agar cincinnya terlihat
    var old = lamp.em || [];
    lamp.em = []; K.socks.forEach(function (sk) { sk.rings.forEach(function (mt) { var e = old.filter(function (q) { return q.mt === mt; })[0] || { mt: mt, i0: mt.userData.i0 != null ? mt.userData.i0 : (mt.userData.i0 = mt.emissiveIntensity || 1), c0: mt.userData.c0 || (mt.userData.c0 = mt.color.clone()), k: lamp.on ? 1 : 0 }; lamp.em.push(e); sk.e = sk.e || []; if (sk.e.indexOf(e) < 0) sk.e.push(e); }); });
    lamp.apply(); return lamp;
  }
  XW.showKit = function (p, parts) {
    var my = ++req, K = item && item.userData.kit;
    var railOf = function (ps) { var r = ps.filter(function (q) { return q.rail != null; })[0]; return r ? r.rail : 0; };
    if (K && K.p === p && K.rail === railOf(parts) && item.visible) return kitStep(item, K, parts.filter(function (q) { return q.sock; }), my);
    var wasOn = !!(K && K.p === p && item.userData.lamp && item.userData.lamp.on);
    return Promise.all(parts.map(function (q) { return getModel(q.url); })).then(function (ss) {
      if (my !== req) return;
      var grp = new T.Group();
      ss.forEach(function (s, i) { var c = s.clone(true); c.position.fromArray(parts[i].pos); c.userData.kitSock = parts[i].sock || null; grp.add(c); });
      var g = makeModel(grp, p), m = g.userData.spin.children[0];
      var K2 = g.userData.kit = { p: p, rail: railOf(parts), m: m, socks: [] };
      m.children.forEach(function (c) { if (c.userData.kitSock) { var r = kitRing(c); r.forEach(function (mt) { g.userData.mats.push(mt); }); K2.socks.push({ kind: c.userData.kitSock, obj: c, rings: r }); } });
      setupMirrors(g); stageLamp(g, p); stageWallDecor(g, p);
      g.userData.bounds.pitch = .5;   // C78: dilihat dari atas → cincin LED di muka soket terlihat (rel cuma 2,2 cm; sudut bawaan .17 hampir sejajar)
      kitLamp(g, K2); if (wasOn) { g.userData.lamp.on = true; g.userData.lamp.em.forEach(function (e) { e.k = 1; }); g.userData.lamp.apply(); }
      g.visible = false; scene.add(g);
      present('model', g);
    });
  };
  function kitStep(g, K, want, my) {   // want: [{ url, pos, sock: 'eu'|'usb' }] urutan akhir (EU lalu USB)
    var kinds = ['eu', 'usb'], keep = [], add = [], drop = [];
    kinds.forEach(function (kd) {
      var have = K.socks.filter(function (sk) { return sk.kind === kd && !sk.leaving; }), need = want.filter(function (q) { return q.sock === kd; });
      need.forEach(function (q, i) { if (i < have.length) keep.push({ sk: have[i], q: q }); else add.push(q); });
      for (var i = need.length; i < have.length; i++) drop.push(have[i]);
    });
    if (!add.length && !drop.length) return Promise.resolve();
    return Promise.all(add.map(function (q) { return getModel(q.url); })).then(function (ss) {
      if (my !== req || item !== g) return;
      var lamp = g.userData.lamp, U = g.userData.unit || 1, H = .42 / U, n = Math.max(1, want.length), side0 = Math.min(.04, Math.max(.012, ((K.rail ? K.rail / 100 / n : .09) - .066) * .5));   // satuan GLB (m); H = 42 cm di dunia
      var t0 = 0;
      // 1) dihapus: kanan → kiri, satu per satu — cincin mati → putar balik → geser → naik & hilang
      drop.sort(function (a, b) { return b.obj.position.x - a.obj.position.x; }).forEach(function (sk, j) {
        sk.leaving = true; var o = sk.obj, d = j * .32, side = side0;
        G && G.killTweensOf([o.position, o.rotation]);
        (sk.e || []).forEach(function (e) { tw(e, { k: 0, duration: .25, delay: d, ease: 'power2.in', overwrite: 'auto', onUpdate: lamp.apply }); });
        tw(o.rotation, { y: Math.PI / 2, duration: .4, delay: d + .2, ease: 'power2.inOut' });
        tw(o.position, { x: o.position.x + side, duration: .3, delay: d + .58, ease: 'power2.inOut' });
        tw(o.position, { y: o.position.y + H, duration: .45, delay: d + .86, ease: 'power3.in', onComplete: function () { K.m.remove(o); K.socks.splice(K.socks.indexOf(sk), 1); kitLamp(g, K); if (!K.socks.length && lamp.on && item === g) lampSet(false); } });   // soket terakhir dilepas → panggung terang lagi
        t0 = Math.max(t0, d + 1.2);
      });
      if (!drop.length) t0 = 0;
      // 2) yang tetap: bergeser ke jarak baru (setelah yang dihapus pergi; saat menambah: bersamaan dengan soket baru turun)
      keep.forEach(function (kq) { var o = kq.sk.obj; tw(o.position, { x: kq.q.pos[0], z: kq.q.pos[2], duration: .5, delay: t0, ease: 'power2.inOut', overwrite: 'auto' }); });
      // 3) baru: kiri → kanan, satu per satu — turun dari atas ke rel → geser ke tempatnya → putar mengunci → cincin menyala
      add.forEach(function (q, j) {
        var src = ss[j], o = src.clone(true), rings = kitRing(o), d = t0 + j * .38, x = q.pos[0], y = q.pos[1], z = q.pos[2];
        var last = want.indexOf(q) === want.length - 1, side = (last ? 1 : -1) * side0;
        o.userData.kitSock = q.sock; o.traverse(function (m2) { if (m2.isMesh) m2.castShadow = m2.receiveShadow = true; });
        rings.forEach(function (mt) { g.userData.mats.push(mt); });
        o.position.set(x + side, y + H, z); o.rotation.y = Math.PI / 2; K.m.add(o);
        var sk = { kind: q.sock, obj: o, rings: rings }; K.socks.push(sk); kitLamp(g, K); (sk.e || []).forEach(function (e) { e.k = 0; }); lamp.apply();
        tw(o.position, { y: y, duration: .6, delay: d, ease: 'power3.out' });
        tw(o.position, { x: x, duration: .35, delay: d + .62, ease: 'power2.inOut' });
        tw(o.rotation, { y: 0, duration: .45, delay: d + .98, ease: 'power2.inOut' });
        (sk.e || []).forEach(function (e) { tw(e, { k: 1, duration: .35, delay: d + 1.4, ease: 'power2.out', onUpdate: lamp.apply, onComplete: function () { if (!lamp.on) lampSet(true); } }); });   // soket terpasang → rel menyala
      });
      K.socks.sort(function (a, b) { return kinds.indexOf(a.kind) - kinds.indexOf(b.kind); });
      applyWB(g);
    });
  }
  // foto kecil objek di panggung (thumbnail rancangan di tas & profil) — persegi di tengah ruang kosong
  XW.snapshot = function (size) {
    if (!renderer) return '';
    try {
      draw();
      var src = renderer.domElement, k = src.width / W;
      var fw = W - inset.l - inset.r, fh = H - inset.t - inset.b, side = Math.min(fw, fh) * .82;
      var cx = inset.l + fw / 2, cy = inset.t + fh / 2;
      var c = document.createElement('canvas'), n = size || 240; c.width = c.height = n;
      c.getContext('2d').drawImage(src, (cx - side / 2) * k, (cy - side / 2) * k, side * k, side * k, 0, 0, n, n);
      return c.toDataURL('image/jpeg', .8);
    } catch (e) { return ''; }
  };
  XW.preloadModel = function (url) { return getModel(url).catch(function () {}); };
  /* custom produk katalog: model GLB asli yang diubah langsung (bukan modul Customize).
     Ukuran: lebar & dalam diregangkan hanya di zona tengah (9-slice) — lengan, sudut & kaki tetap
     berukuran asli, hanya bergeser. Warna kaki/base: semua material logam diganti finishing pilihan. */
  function modelSetup(g) {
    if (g.userData.pc) return g.userData.pc;
    var spin = g.userData.spin, inv = new T.Matrix4(), list = [];
    spin.updateMatrixWorld(true);
    var spinInv = new T.Matrix4().copy(spin.matrixWorld).invert();
    spin.traverseVisible(function (o) {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      if (!o.userData.geo0) o.userData.geo0 = o.geometry;   // geometri asli (dipakai bersama antar klon)
      o.geometry = o.userData.geo0.clone();
      var toSpin = new T.Matrix4().multiplyMatrices(spinInv, o.matrixWorld), back = new T.Matrix4().copy(toSpin).invert();
      var pos = o.geometry.attributes.position, nor = o.geometry.attributes.normal, v = new T.Vector3(), P = new Float32Array(pos.count * 3), N = nor ? new Float32Array(nor.count * 3) : null;
      var nm = new T.Matrix3().getNormalMatrix(toSpin);
      for (var i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(toSpin); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
        if (N) { v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z; }
      }
      list.push({ m: o, P: P, N: N, back: back, nback: new T.Matrix3().getNormalMatrix(back) });
    });
    var box = new T.Box3();
    list.forEach(function (it) { for (var i = 0; i < it.P.length; i += 3) box.expandByPoint(new T.Vector3(it.P[i], it.P[i + 1], it.P[i + 2])); });
    var mats = [];
    (g.userData.mats || []).forEach(function (mt) { if (mt.userData.role !== 'baked' && (mt.userData.pcCol0 || mt.metalness > .5 || mt.userData.role === 'metal')) {   /* baked (cermin, foto AI): tidak ikut finishing logam */ if (!mt.userData.pcCol0) { mt.userData.pcCol0 = mt.color.clone(); mt.userData.pcRough0 = mt.roughness; mt.userData.pcMetal0 = mt.metalness; } mats.push(mt); } });
    var bs = box.getSize(new T.Vector3());
    g.userData.pc = { list: list, box: box, mats: mats, b0: { w: bs.x, h: bs.y, d: bs.z }, blob0: g.children.filter(function (o) { return o.userData.blob; })[0] };
    return g.userData.pc;
  }
  // regang 1D: zona tengah [c-a, c+a] diskalakan, sisi luar digeser
  function slice1(x, c, a, dlt) { var r = x - c; if (Math.abs(r) <= a) return c + r * (a + dlt) / a; return c + r + (r > 0 ? dlt : -dlt); }
  XW.modelInfo = function () {
    if (st.kind !== 'model' || !item) return null;
    var pc = modelSetup(item), m = pc.mats[0];
    var mm = item.userData.spin.children[0], t = mm && mm.userData.xionco_tile, u = item.userData.unit || 1;
    var b0 = t ? pc.b0.w - (mm.userData._tileN - t.n0) * t.pitch * u : pc.b0.w;   // lebar asli (lajur bawaan)
    return { w: Math.round(b0 * 100), d: Math.round(pc.b0.d * 100), h: Math.round(pc.b0.h * 100), metals: pc.mats.length, metalHex: m ? '#' + m.userData.pcCol0.getHexString() : null,
      tile: t ? { pitch: t.pitch * u * 100, n0: t.n0, n: mm.userData._tileN } : null };
  };
  // o: { w, d (cm, kosong = asli), metal: { hex, rough, metalness } | null }
  XW.reshapeModel = function (o) {
    if (st.kind !== 'model' || !item) return false;
    o = o || {};
    var mm = item.userData.spin.children[0], tl = mm && mm.userData.xionco_tile, u = item.userData.unit || 1;
    if (tl && o.w) {
      var info0 = XW.modelInfo(), n = Math.max(1, Math.min(14, tl.n0 + Math.round((o.w - info0.w) / (tl.pitch * u * 100))));
      if (n !== mm.userData._tileN) { tileArrange(mm, n); item.userData.pc = null; }
      o = { d: o.d, metal: o.metal };   // lebar dari jumlah lajur, bukan diregangkan
    }
    var pc = modelSetup(item), bx = pc.box, cx = (bx.min.x + bx.max.x) / 2, cz = (bx.min.z + bx.max.z) / 2;
    var hw = (bx.max.x - bx.min.x) / 2, hd = (bx.max.z - bx.min.z) / 2;
    var dx = o.w ? (o.w / 100 - pc.b0.w) / 2 : 0, dz = o.d ? (o.d / 100 - pc.b0.d) / 2 : 0;
    var ax = Math.max(.05, hw - Math.min(.24, hw * .3)), az = Math.max(.05, hd - Math.min(.16, hd * .28));   // zona lengan & tepi depan/belakang tetap
    var sx = (ax + dx) / ax, sz = (az + dz) / az, v = new T.Vector3();
    pc.list.forEach(function (it) {
      var pos = it.m.geometry.attributes.position, nor = it.m.geometry.attributes.normal, P = it.P, N = it.N;
      for (var i = 0, j = 0; i < pos.count; i++, j += 3) {
        v.set(slice1(P[j], cx, ax, dx), P[j + 1], slice1(P[j + 2], cz, az, dz)).applyMatrix4(it.back);
        pos.setXYZ(i, v.x, v.y, v.z);
        if (N) {
          var inX = Math.abs(P[j] - cx) <= ax, inZ = Math.abs(P[j + 2] - cz) <= az;
          v.set(N[j] / (inX ? sx : 1), N[j + 1], N[j + 2] / (inZ ? sz : 1)).normalize().applyMatrix3(it.nback).normalize();
          nor.setXYZ(i, v.x, v.y, v.z);
        }
      }
      pos.needsUpdate = true; if (nor) nor.needsUpdate = true;
      it.m.geometry.computeBoundingBox(); it.m.geometry.computeBoundingSphere();
    });
    var b = item.userData.bounds; b.w = pc.b0.w + 2 * dx; b.d = pc.b0.d + 2 * dz;
    if (pc.blob0) pc.blob0.scale.set(b.w * 1.12, b.d * 1.2, 1);
    pc.mats.forEach(function (mt) {
      var m = o.metal;
      if (!m) { mt.color.copy(mt.userData.pcCol0); mt.roughness = mt.userData.pcRough0; mt.metalness = mt.userData.pcMetal0; }
      else { tw(mt.color, (function (c) { return { r: c.r, g: c.g, b: c.b, duration: .6, ease: 'power2.inOut' }; })(col(m.hex))); mt.roughness = m.rough != null ? m.rough : mt.userData.pcRough0; mt.metalness = m.metalness != null ? m.metalness : mt.userData.pcMetal0; }
      mt.needsUpdate = true;
    });
    setPlinth(b, true, .6);
    // bingkai kamera ikut bila ukuran berubah cukup jauh dari bingkai terakhir
    var fb = pc.framed || pc.b0;
    if (Math.abs(b.w - fb.w) / fb.w > .06 || Math.abs(b.d - fb.d) / fb.d > .1) { pc.framed = { w: b.w, d: b.d }; frameItem(b, .9); }
    return true;
  };
  XW.setTint = function (hexStr, pilHex, kind) { if (st.kind === 'model') tintModel(item, hexStr, undefined, pilHex, kind); };   // kind: 'leather' | 'fabric' (pelapis varian)
  /* bagian varian (mis. VERK Laci = kabinet laci, tools/glb/part-diff.py): ditempel ke model produk yang sedang tampil —
     produk tidak dimuat ulang. Material bagian = salinan material model dasar dengan peran sama (kayu / logam / cat),
     jadi warna & serat persis sama. Muncul memudar sambil bergeser halus dari samping; hilang memudar keluar. */
  function partFade(piv, on, done) {
    var mts = piv.userData.mats, x0 = piv.userData.x0, off = .16 * (piv.userData.side || 1);
    mts.forEach(function (mt) { mt.transparent = true; mt.needsUpdate = true; });
    var st = { a: on ? 0 : 1 }, ap = function () { mts.forEach(function (mt) { mt.opacity = st.a; }); piv.position.x = x0 + off * (1 - st.a); };
    ap();
    tw(st, { a: on ? 1 : 0, duration: on ? .85 : .5, ease: on ? 'power3.out' : 'power2.in', onUpdate: ap, onComplete: function () { if (on) mts.forEach(function (mt) { mt.transparent = false; mt.opacity = 1; mt.needsUpdate = true; }); if (done) done(); } });
  }
  /* 27 Okt (pemilik, ROULED): varian = bagian dari SATU set (products.json vshow { label varian: [nama node] }).
     Ganti varian TIDAK mengganti produk; tiap meja muncul dari BAWAH dan pergi menyamping sambil TURUN (seperti
     pergantian produk, tanpa memudar → tanpa kedip):
       55 ↔ 70                : seperti ganti produk — yang lama turun, lalu yang baru naik (tidak bersamaan)
       70 → Complete Set      : 55 naik di samping 70, lalu masuk ke dalam 70
       55 → Complete Set      : 55 menepi, 70 naik, lalu 55 masuk ke dalam 70
       Complete Set → 70 / 55 : 55 keluar dari 70, lalu yang tidak dipakai menyamping sambil turun
     Tata letak (pusat set, podium, kamera) langsung ke tujuan; meja yang tampil dikompensasi sehingga tidak melompat.
     Gerak nesting (xc_motion meja dalam) hanya di set lengkap: Animate = 55 masuk penuh ke bawah 70, lalu keluar lagi. */
  var VS = { drop: 1.6, side: .3, gap: .05 };   // turun/naik dari bawah lantai, geser menyamping, celah saat menepi (m)
  function vsInit(g, names) {
    if (g.userData.vs) return g.userData.vs;
    var m = g.userData.spin.children[0], vs = { m: m, base: m.position.clone(), parts: {}, names: [], inner: null, all: (g.userData.built && g.userData.built.motions || []).slice(), lock: false, sig: 0 };
    names.forEach(function (n) {
      var node = m.getObjectByName(n); if (!node || vs.parts[n]) return;
      var piv = new T.Group(), own = [], twin = function (mt) { var c = mt.clone(); c.userData = Object.assign({}, mt.userData); own.push(c); return c; };
      node.parent.add(piv); piv.add(node);
      node.traverse(function (q) { if (q.isMesh) q.material = Array.isArray(q.material) ? q.material.map(twin) : twin(q.material); });   // material sendiri per bagian
      if (node.userData.xc_motion) {   // meja dalam (nesting): sedikit didahulukan di depth → cincin dasar yang bersilang di lantai tidak berkedip
        vs.inner = n; own.forEach(function (mt) { mt.polygonOffset = true; mt.polygonOffsetFactor = -1; mt.polygonOffsetUnits = -2; });
      }
      vs.parts[n] = { piv: piv, on: true, tl: null }; vs.names.push(n);
    });
    var used = [];   // daftar material panggung = yang benar-benar dipakai mesh (salinan per bagian)
    g.traverse(function (q) { if (q.isMesh && !q.userData.blob) (Array.isArray(q.material) ? q.material : [q.material]).forEach(function (mt) { if (mt && 'envMapIntensity' in mt && used.indexOf(mt) < 0) used.push(mt); }); });
    g.userData.mats = used;
    return (g.userData.vs = vs);
  }
  function vsMark(p, on) { p.piv.traverse(function (q) { if (q.isMesh) q.userData.gone = !on; }); }
  // tapak bagian: set di posisi dasar, pivot di 0, gerak di posisi tujuan (ruang spin, putaran pengguna diabaikan)
  function vsBox(g, names) {
    var vs = g.userData.vs, spin = g.userData.spin, mp = vs.m.position.clone(), ry = spin.rotation.y, pv = [];
    vs.m.position.copy(vs.base); spin.rotation.y = 0;
    vs.names.forEach(function (n) { var p = vs.parts[n]; pv.push(p.piv.position.clone()); p.piv.position.set(0, 0, 0); });
    vs.all.forEach(function (mo) { mo.apply(ease(mo.to)); });
    g.updateMatrixWorld(true);
    var box = new T.Box3(), gp = g.position;
    names.forEach(function (n) { if (vs.parts[n]) vs.parts[n].piv.traverse(function (q) { if (q.isMesh) box.expandByObject(q); }); });
    var c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
    vs.m.position.copy(mp); spin.rotation.y = ry;
    vs.names.forEach(function (n, i) { vs.parts[n].piv.position.copy(pv[i]); });
    vs.all.forEach(function (mo) { mo.apply(ease(mo.lin == null ? mo.t : mo.lin)); });
    g.updateMatrixWorld(true);
    return { x: c.x - gp.x, z: c.z - gp.z, x0: box.min.x - gp.x, x1: box.max.x - gp.x, w: sz.x, h: sz.y, d: sz.z };
  }
  /* set ke tengah + podium, bayangan, kamera mengikuti tapak baru. dur 0 = langsung (sebelum tampil);
     snap = pusat set langsung pindah (vsShow mengompensasi meja yang tampil), selain itu pusat ikut bergeser (nesting) */
  function vsLayout(g, names, dur, snap) {
    var vs = g.userData.vs, b = vsBox(g, names), bump = function () { vs.sig++; };
    var tx = vs.base.x - b.x, tz = vs.base.z - b.z;   // geser m (dari posisi dasar) sehingga pusat tapak = pusat panggung
    g.userData.bounds = { w: b.w, h: b.h, d: b.d };
    var blob = g.children.filter(function (o) { return o.userData.blob; })[0];
    if (G) G.killTweensOf(vs.m.position);
    if (!dur || snap) { vs.m.position.x = tx; vs.m.position.z = tz; }
    else tw(vs.m.position, { x: tx, z: tz, duration: dur, ease: 'power3.inOut', onUpdate: bump });   // bergeser di layar: ease-in-out
    if (!dur) { if (blob) blob.scale.set(b.w * 1.12, b.d * 1.2, 1); return; }
    if (blob) tw(blob.scale, { x: b.w * 1.12, y: b.d * 1.2, duration: dur, ease: 'power3.inOut' });
    setPlinth(g.userData.bounds, true, .9); frameItem(g.userData.bounds, 1.1);
  }
  function vsShow(g, names, anim) {
    var vs = g.userData.vs; if (!vs) return;
    names = names.filter(function (n) { return vs.parts[n]; }); if (!names.length) names = vs.names.slice();
    var full = vs.names.every(function (n) { return names.indexOf(n) >= 0; }), inner = vs.inner;
    var now = vs.names.filter(function (n) { return vs.parts[n].piv.visible; }), fromSet = vs.names.every(function (n) { return now.indexOf(n) >= 0; });
    vs.lock = !full;
    if (!full) {   // keluar dari set: nesting ditutup — C105: bergiliran .12 dtk, urutan Animate dibalik (bukan bersamaan)
      var op = vs.all.filter(function (mo) { return mo.to > .5 || (mo.lin == null ? mo.t : mo.lin) > .0005; }), osp = op.length && g === item ? motionSpots(op) : [];
      vs.all.forEach(function (mo) { mo.to = 0; mo.hold = 0; });
      op.map(function (mo, i) { return { m: mo, i: i, r: rankOf(mo), x: osp[i] ? osp[i].x : 0, y: osp[i] ? osp[i].y : 0 }; }).sort(byPos).reverse().forEach(function (w, k) { w.m.hold = k * .12; });
    }
    vs.names.forEach(function (n) { var p = vs.parts[n]; if (p.tl) { p.tl.kill(); p.tl = null; } p.on = names.indexOf(n) >= 0; });
    if (anim === false || !G || XW.reduced || !inner) {
      vs.names.forEach(function (n) { var p = vs.parts[n]; p.piv.position.set(0, 0, 0); p.piv.visible = p.on; vsMark(p, p.on); });
      if (!full) vs.all.forEach(function (mo) { mo.lin = mo.t = 0; mo.apply(0); });
      vsLayout(g, names, anim === false ? 0 : 1, true);
      return;
    }
    var s = vs.m.scale.x || 1, mOld = vs.m.position.clone();
    vsLayout(g, names, 1, true);
    var dx = (mOld.x - vs.m.position.x) / s, dz = (mOld.z - vs.m.position.z) / s, D = VS.drop / s, bump = function () { vs.sig++; };
    now.forEach(function (n) { var q = vs.parts[n].piv.position; q.x += dx; q.z += dz; });   // tetap di tempatnya di layar
    var enter = names.filter(function (n) { return now.indexOf(n) < 0; }), leave = now.filter(function (n) { return names.indexOf(n) < 0; }),
        stay = names.filter(function (n) { return now.indexOf(n) >= 0; }), others = vs.names.filter(function (n) { return n !== inner; });
    var tl = {}, P = function (n) { return vs.parts[n].piv.position; };
    var lr = function (ns) { return ns.map(function (n, i) { return { n: n, i: i, x: vsBox(g, [n]).x, y: 0 }; }).sort(function (a, b) { return lrBU(a, b) || a.i - b.i; }).map(function (w) { return w.n; }); };   // C105: meja kiri → kanan (lrBU)
    vs.names.forEach(function (n) { tl[n] = vs.parts[n].tl = G.timeline({ onUpdate: bump }); });
    var out = function () {   // geser x (ruang m) agar meja dalam tepat lepas dari meja lain (menjauh)
      var a = vsBox(g, [inner]), b = vsBox(g, others), side = a.x <= b.x ? -1 : 1;
      return (side < 0 ? b.x0 - a.x1 - VS.gap : b.x1 - a.x0 + VS.gap) / s;
    };
    var away = function (n, ref) { return (vsBox(g, [n]).x <= vsBox(g, ref).x ? -1 : 1) * VS.side / s; };
    var rise = function (n, x, at, dur) {   // muncul dari bawah lantai
      var p = vs.parts[n]; p.piv.visible = true; vsMark(p, true); P(n).set(x, -D, 0);
      tl[n].to(P(n), { y: 0, duration: dur || 1.05, ease: 'power3.out' }, at);
    };
    var sink = function (n, side, at) {   // menyamping sambil turun, lalu disembunyikan
      tl[n].to(P(n), { x: '+=' + side, y: -D, duration: .8, ease: 'power3.in', onComplete: function () { vs.parts[n].piv.visible = false; vsMark(vs.parts[n], false); } }, at);
    };
    var home = function (n, at, dur) { tl[n].to(P(n), { x: 0, y: 0, z: 0, duration: dur || 1, ease: 'power3.inOut' }, at); };
    if (full) {   // ke set lengkap: meja luar naik, meja dalam masuk ke dalamnya
      var o = out(), innerStays = stay.indexOf(inner) >= 0;
      lr(enter.filter(function (n) { return n !== inner; })).forEach(function (n, i) { rise(n, 0, (innerStays ? .35 : 0) + i * .12); });   // C105: naik satu per satu, kiri → kanan
      stay.forEach(function (n) { if (n !== inner) home(n, 0); });
      if (!innerStays) { rise(inner, o, .15); home(inner, 1.0); }
      else { tl[inner].to(P(inner), { x: o, y: 0, z: 0, duration: .75, ease: 'power3.inOut' }, 0); home(inner, 1.15); }
    } else if (fromSet && now.indexOf(inner) >= 0) {   // dari set ke satu meja: meja dalam keluar dari pelukan dulu
      tl[inner].to(P(inner), { x: P(inner).x + out(), duration: .75, ease: 'power3.inOut' }, 0);
      if (leave.indexOf(inner) >= 0) { sink(inner, away(inner, others), .7); stay.forEach(function (n) { home(n, .6); }); }
      else { home(inner, .95); lr(leave).reverse().forEach(function (n, i) { sink(n, away(n, [inner]), .75 + i * .12); }); }   // turun setelah meja dalam lepas (tidak bersilangan); C105: kanan → kiri, bergiliran
    } else {   // satu meja ↔ satu meja (pemilik 27 Okt: "seperti biasa, hilang dulu baru muncul") = sama dengan ganti produk:
      // yang lama turun lurus (sink .7 dtk power3.in), yang baru naik setelah jeda .45 dtk (rise)
      lr(leave).reverse().forEach(function (n, i) { tl[n].to(P(n), { y: -D, duration: .7, ease: 'power3.in', onComplete: function () { vs.parts[n].piv.visible = false; vsMark(vs.parts[n], false); } }, i * .12); });   // C105: kanan → kiri, bergiliran
      lr(enter).forEach(function (n, i) { rise(n, 0, (leave.length ? .45 : 0) + i * .12, 1.25); });   // rise produk: 1,25 dtk; C105: kiri → kanan, + .12 dtk per meja
      stay.forEach(function (n) { home(n, 0); });
    }
  }
  XW.setShow = function (names, anim) { if (item && st.kind === 'model' && item.userData.vs) vsShow(item, names || [], anim); };
  XW.setPart = function (url, anim) {
    var g = item; if (!g || st.kind !== 'model' || !g.userData.spin) return Promise.resolve();
    var m = g.userData.spin.children[0], old = g.userData.part;
    if (old && old.userData.url === url) return Promise.resolve();
    var refit = function () {   // bingkai & podium mengikuti ukuran baru
      var bx = new T.Box3(); m.traverse(function (q) { if (q.isMesh && !q.userData.gone) bx.expandByObject(q); });
      var sz = bx.getSize(new T.Vector3()); g.userData.bounds = Object.assign({}, g.userData.bounds, { w: sz.x, d: sz.z, h: sz.y });
      setPlinth(g.userData.bounds, true, .9); frameItem(g.userData.bounds, 1.1);
    };
    if (old) {
      g.userData.part = null; old.traverse(function (q) { q.userData.gone = true; });
      var bu = g.userData.built; if (bu && bu.motions) bu.motions = bu.motions.filter(function (q) { return (old.userData.motions || []).indexOf(q) < 0; });
      var drop = function () { m.remove(old); g.userData.mats = (g.userData.mats || []).filter(function (mt) { return old.userData.mats.indexOf(mt) < 0; }); };
      if (anim === false) drop(); else partFade(old, false, drop);
    }
    if (!url) { if (old) refit(); return Promise.resolve(); }
    return getModel(url).then(function (s) {
      if (item !== g) return;
      var pr = s.clone(true), piv = new T.Group(), own = [], base = (g.userData.mats || []).slice();
      var twin = function (mt) {   // material dasar dengan peran sama → salinan (tekstur dipakai bersama)
        var r = mt.userData.role, w = mt.userData.xc_wood;
        var b = base.filter(function (x) { return w ? x.userData.xc_wood === w : r && x.userData.role === r && !x.userData.xc_wood; })[0];
        var c = (b || mt).clone(); c.userData = Object.assign({}, (b || mt).userData); if (c.userData.env0 == null) c.userData.env0 = c.metalness > .5 ? 1.1 : .5; return c;   // C85: tanpa env0 → envMapIntensity NaN → bidang hitam pekat (dalam laci VERK)
      };
      pr.traverse(function (q) {
        if (!q.isMesh) return; q.castShadow = q.receiveShadow = true;
        q.material = Array.isArray(q.material) ? q.material.map(twin) : twin(q.material);
        (Array.isArray(q.material) ? q.material : [q.material]).forEach(function (mt) { own.push(mt); });
      });
      pr.updateMatrixWorld(true);
      var bx = new T.Box3().setFromObject(pr), c = bx.getCenter(new T.Vector3());
      piv.userData = { url: url, mats: own, x0: 0, side: c.x * m.scale.x >= 0 ? 1 : -1 };
      piv.userData.motions = gatherMotions(pr);   // laci di bagian varian (VERK Laci) ikut klik / Animate
      if (piv.userData.motions.length) { g.userData.built = g.userData.built || { motions: [] }; g.userData.built.motions = (g.userData.built.motions || []).concat(piv.userData.motions); }
      piv.add(pr); m.add(piv); g.userData.part = piv;
      g.userData.mats = base.concat(own); own.forEach(function (mt) { woodMat(mt); });
      refit();
      if (anim !== false) partFade(piv, true);
    });
  };
  // kembali ke posisi awal: zoom normal, putaran 0, bingkai kamera semula
  /* C76: plafon & tembok produk (klik kanan) */
  function ceilNow() { return item && item.userData.ceilY && /^(model|product)$/.test(st.kind) ? item.userData.ceilY : 0; }
  XW.shell = function () { var u = item ? item.userData : {}; return { ceil: !!u.ceilY, wall: !!(u.lamp && u.lamp.wall), h: SHELL.h, walls: SHELL.walls }; };
  XW.setWalls = function (on) {
    SHELL.walls = !!on;
    if (item && item.userData.spin) item.userData.spin.traverse(function (o) { if (o.userData.shellWall) o.visible = SHELL.walls; });
  };
  XW.setCeil = function (h) {   // tinggi plafon 2,8–4,5 m: plafon, lampu gantung & cahayanya naik/turun bersama; tembok ikut setinggi plafon
    SHELL.h = clamp(+h || 2.8, 2.8, 4.5);
    var g = item, sp = g && g.userData.spin; if (!sp) return;
    sp.traverse(function (o) { if (o.userData.wfit) o.userData.wfit(SHELL.h, .6); });   // C84: panel atas & kornis ikut plafon
    sp.traverse(function (o) { if (o.userData.wallSlab) { tw(o.scale, { y: SHELL.h - LIFT, duration: .6, ease: 'power2.inOut' }); tw(o.position, { y: LIFT + (SHELL.h - LIFT) / 2, duration: .6, ease: 'power2.inOut' }); } });
    if (!g.userData.ceilY) return;
    var m = sp.children[0], bx = new T.Box3().setFromObject(m), top = Math.max(SHELL.h, bx.max.y - bx.min.y + .35) + .002, dy = top - g.userData.ceilY;
    if (Math.abs(dy) < .001) return;
    sp.children.forEach(function (o) { tw(o.position, { y: o.position.y + dy, duration: .6, ease: 'power2.inOut' }); });
    g.userData.ceilY = top; var b = g.userData.bounds; if (b) b.y0 += dy;
    frameItem(null, .9);
  };
  XW.recenter = function () {
    st.zoom = 1; st.spinV = 0; st.spinTo = null; st.recenter = true; st.orbitMoved = false; st.camYawT = 0; st.camPitchT = 0; st.px = st.py = 0;
    if (orbit) {
      setOrbit(false, true); frameItem(null, 1.1);
      var back = function () { if (st.room === 'atelier' && st.kind === 'cubix') setOrbit(true); };
      if (G && !XW.reduced) G.delayedCall(1.2, back); else back();
    } else frameItem(null, 1.1);
  };
  XW.zoomBy = function (f) { setZoom(st.zoom * f); };
  /* v10 (dari v9 world.js): putar lewat tombol bar bawah — Depan = jalan terpendek ke sudut menghadap kamera, Putar = satu putaran penuh */
  XW.spinBy = function (rad) { if (!(item && item.userData.spin)) return false; st.recenter = false; st.spinTo = (st.spinTo != null ? st.spinTo : st.spin) + rad; st.lastDrag = performance.now(); return true; };
  XW.spinDeg = function () { var a = ((st.spin + (st.auto || 0)) * 180 / Math.PI) % 360; return Math.round(a < 0 ? a + 360 : a); };
  XW.spinToRad = function (rad) {
    if (!(item && item.userData.spin)) return false;
    var cur = st.spinTo != null ? st.spinTo : st.spin + (st.auto || 0), TAU = Math.PI * 2;
    var d = ((rad - cur) % TAU + TAU * 1.5) % TAU - Math.PI;
    st.recenter = false; st.auto = 0; st.spinTo = cur + d; st.lastDrag = performance.now(); return true;
  };
  XW.camYaw = function () { return camera ? Math.atan2(camera.position.x - (st.px || 0), camera.position.z) : 0; };
  XW.setTheme = function (n, dur) { setTheme(n, dur); };
  XW.hit = function (x, y) { return hit(x, y); };
  /* Customize: rancangan parametrik dari maker.js. Dibangun ulang di tempat saat pilihan berubah
     (putaran & zoom pengguna tetap), dibingkai ulang bila ukurannya berubah cukup jauh. */
  var customKit = null;
  /* bagian bergerak rancangan (pintu, laci, panel geser, flip, lipat): klik → buka / tutup beranimasi.
     Posisi terakhir diingat per jenis produk selama pilihan lain diubah. */
  var motionMem = { key: '', s: {} };
  var ease = function (v) { return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
  function motionAt(x, y) {
    if (!item || !(item.userData.custom || item.userData.built) || !item.visible || !camera) return null;
    if (item.userData.vs && item.userData.vs.lock) return null;   // set tidak lengkap (satu meja ROULED): nesting tidak bisa dibuka
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObject(item, true);
    for (var i = 0; i < hits.length; i++) {
      if (hits[i].object.userData.noPick) continue;
      for (var o = hits[i].object; o && o !== item; o = o.parent) if (o.userData.motion) return o.userData.motion;
      return null;   // objek terdepan bukan bagian bergerak
    }
    return null;
  }
  /* Urutan & ketergantungan bagian bergerak (extras xc_motion / maker):
     order: giliran saat Animate (kecil = duluan; bawaan pintu/flap 1, laci 2) · excl: satu rel ganda — hanya satu yang terbuka
     needs: bagian ini butuh bagian lain terbuka dulu (laci di balik pintu geser) → buka: pintu dulu; tutup: laci dulu */
  var mdur = function (m) { return (m.dur || .75) * (m.k || 1); };
  var rankOf = function (m) { return m.order != null ? m.order : /drawer|laci/i.test(m.kind + (m.raw || '')) ? 2 : 1; };
  // C105: satu urutan untuk Animate, morph Customize & meja ROULED: kiri → kanan, satu kolom dari bawah → atas (menutup = kebalikannya)
  var lrBU = function (a, b) { return (Math.abs(a.x - b.x) > .04 ? a.x - b.x : 0) || (Math.abs(a.y - b.y) > .01 ? a.y - b.y : 0); };
  var byPos = function (a, b) { return a.r - b.r || lrBU(a, b) || a.i - b.i; };
  function moveTo(m, to, t0) {   // jadwalkan m ke posisi to mulai detik t0 (setelah syaratnya); hasil: detik selesai
    var ms = XW.motions(), t = t0;
    if (to === 0) ms.forEach(function (q) { if (q.needs && q.needs === m.raw && q.to > .5) t = Math.max(t, moveTo(q, 0, t0) - mdur(q) * .15); });
    else {
      var nd = m.needs && ms.filter(function (q) { return q.raw === m.needs; })[0];
      if (nd && nd.to < .5) t = Math.max(t, moveTo(nd, 1, t0) - mdur(nd) * .15);
      if (m.excl) ms.forEach(function (q) { if (q !== m && q.excl === m.excl && q.to > .5) { moveTo(q, 0, t0); t = Math.max(t, q.hold + .12); } });
    }
    m.to = to; m.hold = t; motionMem.s[m.id] = to; return t + mdur(m);
  }
  function toggleMotion(m) {
    var to = m.to > .5 ? 0 : 1;
    (m.group ? XW.motions().filter(function (q) { return q.group === m.group; }) : [m]).forEach(function (q) { q.k = 1; moveTo(q, to, 0); });   // group: satu mekanisme (sofa bed) bergerak bersama
    vsRelayout();
  }
  // set ROULED: nesting dibuka / ditutup → set ditata ulang ke tengah (podium & kamera ikut), bersamaan dengan geraknya
  function vsRelayout() { var vs = item && item.userData.vs; if (vs && !vs.lock) vsLayout(item, vs.names.filter(function (n) { return vs.parts[n].on; }), 1.1); }
  XW.motions = function () { return item && !(item.userData.vs && item.userData.vs.lock) && item.userData.built && item.userData.built.motions || []; };
  /* Animate (klik kanan): semua bagian dibuka; sekali lagi → ditutup. Tidak serentak: bergiliran menurut order
     (pintu/kabinet dulu, laci menyusul), jeda & tempo tiap bagian berbeda → ada dinamikanya; menutup = urutan terbalik. */
  /* letak tiap bagian dalam posisi TERTUTUP, di bingkai tampilan model (spin): x = kiri → kanan, y = tinggi (urutan: bawah → atas) */
  function motionSpots(ms) {
    var spin = item.userData.spin || item, box = new T.Box3(), v = new T.Vector3();
    ms.forEach(function (m) { m.apply(0); }); item.updateMatrixWorld(true);
    // penanda gerak bisa di grup induk (Customize: P.userData.motion) → tiap mesh dicari motion terdekat di atasnya
    var boxes = ms.map(function () { return new T.Box3(); });
    item.traverse(function (o) {
      if (!o.isMesh) return;
      for (var q = o; q && q !== item; q = q.parent) { var k = ms.indexOf(q.userData.motion); if (k >= 0) { boxes[k].expandByObject(o); return; } }
    });
    var spots = boxes.map(function (bx) {
      if (bx.isEmpty()) return { x: 0, y: 0 };
      spin.worldToLocal(bx.getCenter(v)); return { x: v.x, y: v.y };
    });
    ms.forEach(function (m) { m.apply(ease(m.lin == null ? m.t : m.lin)); }); item.updateMatrixWorld(true);
    return spots;
  }
  /* Animate (klik kanan): semua bagian dibuka; sekali lagi → ditutup. Tidak serentak, berurutan tetap (bukan acak):
     giliran order dulu (pintu / kabinet, lalu laci), dalam satu giliran dari KIRI ke KANAN, satu kolom dari BAWAH ke ATAS (pemilik 24 Okt);
     keluar satu per satu dengan jeda sama. Menutup = urutan terbalik. */
  XW.animate = function () {
    var ms = XW.motions(); if (!ms.length) return null;
    var sp = motionSpots(ms);   // C105: byPos bersama (lihat lrBU)
    var seen = {}, want = ms.map(function (m, i) { return { m: m, i: i, r: rankOf(m), x: sp[i].x, y: sp[i].y }; }).sort(byPos);
    want.forEach(function (w) { w.on = !w.m.excl || !seen[w.m.excl]; if (w.m.excl) seen[w.m.excl] = 1; });   // rel ganda: hanya yang pertama dibuka
    var open = want.some(function (w) { return w.on && w.m.to < .5; });
    var seq = want.filter(function (w) { return (open ? (w.on ? 1 : 0) : 0) !== (w.m.to > .5 ? 1 : 0); });
    if (!open) seq.reverse();
    else { seq.forEach(function (w) { if (!w.on) w.r = -1; }); seq.sort(byPos); }   // pintu rel ganda yang terbuka ditutup dulu
    var t = 0, prev = null, gT = {};
    seq.forEach(function (w) {
      var m = w.m, to = open && w.on ? 1 : 0; m.k = 1;
      if (m.group && gT[m.group] != null) { m.to = to; m.hold = gT[m.group]; motionMem.s[m.id] = to; return; }
      if (prev) t += prev.r !== w.r ? mdur(prev.m) * .8 : Math.max(.3, mdur(prev.m) * .42);   // ganti giliran: tunggu bagian sebelumnya hampir selesai
      m.to = to; m.hold = t; motionMem.s[m.id] = to;
      if (m.group) gT[m.group] = t;
      prev = w;
    });
    vsRelayout();
    return open;
  };
  XW.toggleMotion = function (id) { var m = XW.motions().filter(function (q) { return q.id === id; })[0]; if (m) toggleMotion(m); return !!m; };
  /* 27 Okt (pemilik): "perubahan transisi pada setiap produk harusnya mulus, bukan tiba2 ganti frame. pada customize, smua tiba2 pop."
     Customize membangun ulang model tiap pilihan → bagian lama & baru dicocokkan (letak, ukuran, arah):
     sama → diam; bergeser / berubah ukuran → meluncur dari bentuk lama; bagian baru → tumbuh dari BAWAH ke ATAS (yang rendah dulu);
     bagian yang hilang → menyusut turun (yang tinggi dulu, urutan terbalik). Tanpa transparansi (ganti shader = kedip). */
  var MPH = { tl: null, ghosts: [], n: 0 };
  var mv3 = new T.Vector3(), mq = new T.Quaternion();
  function mphParts(group) {
    var out = [];
    group.updateWorldMatrix(true, true);   // dari induk teratas: matriks induk bisa basi (panggung naik / tab di latar)
    group.traverse(function (o) {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      for (var q = o.parent; q && q !== group; q = q.parent) if (!q.visible) return;
      var g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
      var ws = o.getWorldScale(new T.Vector3()), ps = ws.clone().divide(o.scale);   // C113: skala dunia — varian GLB produk menyimpan skala di node induk (POEL 90 → 200 cm)
      var bb = g.boundingBox, c = bb.getCenter(new T.Vector3()), s = bb.getSize(new T.Vector3()).multiply(ws);
      var wc = c.clone().applyMatrix4(o.matrixWorld), wq = o.getWorldQuaternion(new T.Quaternion()), t = o.userData.mphT, wcT = wc, sT = s;
      // morph sebelumnya terputus: cocokkan menurut bentuk tujuannya, mulai dari bentuk saat ini (gerak berlanjut, tidak tumbuh ulang dari nol)
      if (t) { sT = bb.getSize(new T.Vector3()).multiply(t.S).multiply(ps); wcT = o.parent.localToWorld(c.clone().multiply(t.S).applyQuaternion(o.quaternion).add(t.P)); }
      out.push({ o: o, gc: c, s: s, wc: wc, wq: wq, bb: bb, sT: sT, wcT: wcT, wb: bb.clone().applyMatrix4(o.matrixWorld) });
    });
    return out;
  }
  // sumbu lokal yang paling tegak (untuk tumbuh dari bawah): { k: 0|1|2, sgn: ±1 }
  function mphUp(o) {
    var best = 1, bv = 0, sg = 1;
    for (var k = 0; k < 3; k++) { mv3.set(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0).applyQuaternion(o.getWorldQuaternion(mq)); if (Math.abs(mv3.y) > bv) { bv = Math.abs(mv3.y); best = k; sg = mv3.y < 0 ? -1 : 1; } }
    return { k: best, sgn: sg };
  }
  var AX = ['x', 'y', 'z'];
  // bagian baru / hilang yang saling menempel = satu blok (mis. pedestal: badan + laci + alas) → tumbuh / menekan bersama dari alas bloknya
  function mphClusters(list, spin) {
    var par = list.map(function (_, i) { return i; }), f = function (i) { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, e = .015;
    for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
      var a = list[i].p.wb, b = list[j].p.wb;
      if (a.min.x - e <= b.max.x && b.min.x - e <= a.max.x && a.min.y - e <= b.max.y && b.min.y - e <= a.max.y && a.min.z - e <= b.max.z && b.min.z - e <= a.max.z) par[f(i)] = f(j);
    }
    var cl = {};
    list.forEach(function (g, i) { var r = f(i), c = cl[r] = cl[r] || { items: [], y: 1e9, x: 0, i: i }; c.items.push(g); c.y = Math.min(c.y, g.p.wb.min.y); c.x += spin ? spin.worldToLocal(g.p.wc.clone()).x : g.p.wc.x; });
    // C105: urutan sama dengan XW.animate (lrBU, bingkai spin): kolom kiri → kanan, tiap kolom dari alas bawah → atas
    return Object.keys(cl).map(function (k) { var c = cl[k]; c.x /= c.items.length; c.items.forEach(function (g) { g.yb = c.y; }); return c; })
      .sort(function (a, b) { return lrBU(a, b) || a.i - b.i; });
  }
  // tekan tegak berjangkar di alas blok (s = 0 … 1): pusat bagian turun ke alas, tinggi ikut s
  function mphSquash(g, s) {
    s = Math.max(.001, s);
    var p = g.p, o = p.o, a = AX[p.up.k], S = g.S1.clone(); S[a] = g.S1[a] * s;
    var P = g.P1.clone().add(p.gc.clone().multiply(g.S1).sub(p.gc.clone().multiply(S)).applyQuaternion(o.quaternion));
    o.scale.copy(S); o.position.copy(P.add(g.upL.clone().multiplyScalar(g.yb + (p.wc.y - g.yb) * s - p.wc.y)));
  }
  function mphUpL(o, wc) { var w = wc.clone(); return o.parent.worldToLocal(w.clone().add(new T.Vector3(0, 1, 0))).sub(o.parent.worldToLocal(w)); }
  function mphKill(final) {
    if (MPH.tl) { MPH.tl.kill(); MPH.tl = null; }
    if (final) MPH.ghosts.splice(0).forEach(function (gh) { if (gh.group.parent) gh.group.parent.remove(gh.group); gh.dispose(); });
  }
  function morphBuilt(oldB, newB, spin, k) {   // k: pengali durasi (Customize 1; varian produk lebih pelan & halus, C114)
    k = k || 1; var eM = k > 1 ? 'sine.inOut' : 'power3.inOut', eG = k > 1 ? 'power2.out' : 'power3.out';
    var A = mphParts(oldB.group), B = mphParts(newB.group);
    if (!A.length || !B.length || A.length * B.length > 360000) return false;
    var box = new T.Box3().setFromObject(newB.group).union(new T.Box3().setFromObject(oldB.group)), diag = Math.max(.3, box.getSize(mv3).length());
    var ln = function (a, b) { return Math.abs(Math.log((b + .005) / (a + .005))); };
    var pairs = [];
    B.forEach(function (b, j) {
      A.forEach(function (a, i) {
        if (Math.abs(a.wq.dot(b.wq)) < .995) return;
        var cost = a.wcT.distanceTo(b.wc) / diag + (ln(a.sT.x, b.s.x) + ln(a.sT.y, b.s.y) + ln(a.sT.z, b.s.z)) * .35;
        if (cost < .5) pairs.push([cost, i, j]);
      });
    });
    pairs.sort(function (p, q) { return p[0] - q[0]; });
    var mA = [], mB = [];
    pairs.forEach(function (p) { if (mA[p[1]] == null && mB[p[2]] == null) { mA[p[1]] = p[2]; mB[p[2]] = p[1]; } });
    // C114: varian produk — bagian yang ukurannya jauh beda (KYOUKAI 240 → 60 cm) tetap berpasangan bila materialnya sama & tunggal → menyusut/memanjang di tempat, tidak hilang-muncul
    if (k > 1) B.forEach(function (b, j) {
      var nm = mB[j] == null && b.o.material && b.o.material.name, c = [];
      if (!nm) return;
      A.forEach(function (a, i) { if (mA[i] == null && a.o.material && a.o.material.name === nm && Math.abs(a.wq.dot(b.wq)) >= .995) c.push(i); });
      if (c.length === 1) { mA[c[0]] = j; mB[j] = c[0]; }
    });
    var moves = [], grows = [], shrinks = [], tints = [];
    B.forEach(function (b, j) {
      var o = b.o, P1 = o.position.clone(), S1 = o.scale.clone();
      o.userData.mphT = { P: P1, S: S1 };
      if (mB[j] == null) { b.up = mphUp(o); grows.push({ p: b, P1: P1, S1: S1, upL: mphUpL(o, b.wc) }); return; }
      var a = A[mB[j]];
      var ma = a.o.material, mb = o.material;
      if (ma && mb && !Array.isArray(ma) && !Array.isArray(mb) && ma.color && mb.color && !ma.color.equals(mb.color) && !tints.some(function (t) { return t.m === mb; })) tints.push({ m: mb, from: ma.color.clone() });
      if (a.wc.distanceTo(b.wc) < 5e-4 && ln(a.s.x, b.s.x) + ln(a.s.y, b.s.y) + ln(a.s.z, b.s.z) < 2e-3) return;
      var S0 = new T.Vector3(S1.x * (b.s.x > 1e-4 ? a.s.x / b.s.x : 1), S1.y * (b.s.y > 1e-4 ? a.s.y / b.s.y : 1), S1.z * (b.s.z > 1e-4 ? a.s.z / b.s.z : 1));
      var L0 = o.parent.worldToLocal(a.wc.clone()), P0 = L0.sub(b.gc.clone().multiply(S0).applyQuaternion(o.quaternion));
      moves.push({ o: o, P0: P0, S0: S0, P1: P1, S1: S1 });
    });
    A.forEach(function (a, i) { if (mA[i] == null) { a.up = mphUp(a.o); shrinks.push({ p: a, P1: a.o.position.clone(), S1: a.o.scale.clone(), upL: mphUpL(a.o, a.wc) }); } else a.o.visible = false; });
    MPH.last = { a: A.length, b: B.length, pairs: pairs.length, moves: moves.length, grows: grows.length, shrinks: shrinks.length, tints: tints.length };
    if (!moves.length && !grows.length && !shrinks.length && !tints.length) return false;
    // bagian lama yang menyusut tetap di grup lamanya sampai selesai; sisanya disembunyikan
    var ghost = { group: oldB.group, dispose: function () { oldB.dispose(); } };
    MPH.ghosts.push(ghost);
    var tl = G.timeline({ onComplete: function () { MPH.tl = null; B.forEach(function (b) { delete b.o.userData.mphT; }); mphKill(true); } }), D = .55 * k, late = grows.length ? .14 * k : 0;   // yang baru mulai dulu, yang lama menyusul hilang → tak ada saat furnitur melayang tanpa penopang
    var lerpV = function (o, P0, S0, P1, S1, t) { o.position.lerpVectors(P0, P1, t); o.scale.lerpVectors(S0, S1, t); };
    moves.forEach(function (m) { lerpV(m.o, m.P0, m.S0, m.P1, m.S1, 0); });
    if (moves.length) { var pm = { t: 0 }; tl.to(pm, { t: 1, duration: D, ease: eM, onUpdate: function () { moves.forEach(function (m) { lerpV(m.o, m.P0, m.S0, m.P1, m.S1, pm.t); }); } }, 0); }
    var block = function (c, from, to, at, dur, ease, end) { var q = { s: from }; c.items.forEach(function (g) { mphSquash(g, from); }); tl.to(q, { s: to, duration: dur, ease: ease, onUpdate: function () { c.items.forEach(function (g) { mphSquash(g, q.s); }); }, onComplete: end && function () { c.items.forEach(end); } }, at); };
    // menutup: urutan terbalik (atas dulu, kanan dulu), satu blok per giliran
    // C105: jeda dipadatkan (bukan dipotong) → blok ke-5 dst. tidak lagi mulai bersamaan; total tetap ±.35 / .4 dtk
    var cS = mphClusters(shrinks, spin).reverse(), cG = mphClusters(grows, spin);
    cS.forEach(function (c, i) { block(c, 1, 0, late + i * Math.min(.07, .35 / cS.length) * k, .32 * k, 'power2.out', function (g) { g.p.o.visible = false; }); });
    // tumbuh: kolom kiri → kanan, tiap kolom dari bawah → atas; satu per satu
    cG.forEach(function (c, i) { block(c, 0, 1, i * Math.min(.08, .4 / cG.length) * k, .5 * k, eG); });
    tints.forEach(function (t) {
      var m = t.m, tgt = m.color.clone(), last = t.from.clone(), q = { t: 0 };
      m.color.copy(last);
      tl.to(q, { t: 1, duration: .45 * k, ease: k > 1 ? 'sine.inOut' : 'power2.inOut', onUpdate: function () {
        if (!m.color.equals(last)) tgt.multiply(new T.Color(m.color.r / Math.max(1e-4, last.r), m.color.g / Math.max(1e-4, last.g), m.color.b / Math.max(1e-4, last.b)));   // material diubah dari luar (tekstur termuat: warna ×0,9)
        m.color.copy(t.from).lerp(tgt, q.t); last.copy(m.color);
      } }, 0);
    });
    tl.eventCallback('onUpdate', function () { MPH.n++; });
    MPH.tl = tl;
    return true;
  }
  function buildCustom(g, cfg) {
    var spin = g.userData.spin, prevB = g.userData.bounds, oldB = g.userData.built;
    mphKill(true);   // morph sebelumnya: keadaan saat ini (setengah jalan) jadi titik awal morph berikutnya
    if (oldB && (XW.reduced || !G || !g.visible || item !== g)) { spin.remove(oldB.group); oldB.dispose(); oldB = null; }
    if (!customKit) customKit = { T: T, rbox: rbox, col: col };
    var b = window.XMAKER.build(cfg, customKit), mv = b.motions || [];
    mv.forEach(function (m) { m.apply(0); });   // ukur dalam keadaan tertutup
    var box3 = new T.Box3().setFromObject(b.group), size = box3.getSize(new T.Vector3()), c = box3.getCenter(new T.Vector3());
    var mkey = cfg.cat + '.' + cfg.sub;
    if (motionMem.key !== mkey) motionMem = { key: mkey, s: {} };
    mv.forEach(function (m) { if (motionMem.s[m.id] != null) m.t = m.to = motionMem.s[m.id]; m.lin = m.t; m.apply(ease(m.t)); });
    b.group.position.set(-c.x, LIFT - box3.min.y, -c.z);
    spin.add(b.group);
    g.userData.built = b; g.userData.ckey = mkey;
    if (oldB && !morphBuilt(oldB, b, spin)) { spin.remove(oldB.group); oldB.dispose(); }
    g.userData.bounds = { w: size.x, h: size.y, d: size.z };
    var list = [];
    b.group.traverse(function (o) { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (mt) { if (mt && 'envMapIntensity' in mt && list.indexOf(mt) < 0) { mt.userData.env0 = mt.metalness > .5 ? 1.1 : .5; mt.userData.xcCz = true; wbLight(mt); list.push(mt); } }); });   // C106: warna Customize = hex swatch → cahaya dinetralkan (wbOk)
    g.userData.mats = list;
    g.userData.blob.scale.set(size.x * 1.15, size.z * 1.2, 1);
    return !prevB || Math.abs(prevB.w - size.x) / size.x > .06 || Math.abs(prevB.h - size.y) / size.y > .06;
  }
  /* ---------------------------------------------------------------- RUANGAN: sudut terbuka (lantai + tembok belakang & kiri + plafon)
     cfg = { type, w, d, h, floor, wall: { fin, col }, wallL: { fin, col }, ceil: { fin, col }, rug: null | { col }, objs: [{ oid, k, part: B|L|C|F, u, v }] }
     B: u = x, v = tinggi · L: u = z, v = tinggi · C / F: u = x, v = z. Tembok & plafon satu sisi menghadap ke dalam →
     dari luar / atas otomatis tak terlihat. Ketuk tembok / lantai / objek → XW.onShellPick; geser objek → XW.onShellMove. */
  var RS = { g: null, cfg: null, on: false, drag: null };
  var LIB = 'assets/library/';
  function meterUV(geo, w, h) { var uv = geo.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); uv.needsUpdate = true; return geo; }
  /* bahan: [set XTEX, roughness, tipe (planks: papan terpisah · tint: diwarnai), warna] — warna gaya mengalikan set abu-abu */
  var FLOORS = {
    oakwide: ['room-floor-oakwide', .55, null, '#c2b6a8'], greyoak: ['room-floor-greyoak', .55, 'planks', '#cfc5b8'], walnutdark: ['room-wall-walnut', .45, 'planks', '#7a5c47'],
    parquet: ['room-floor-parquet', .5], oak: ['room-floor-oak', .6], laminate: ['room-floor-laminate', .5], marble: ['room-floor-marble', .2], terrazzo: ['room-floor-terrazzo', .35],
    tiles: ['room-floor-tiles', .3], carpet: ['room-floor-carpet', .95]
  };
  var STONE = { travertine: 'stone-travertine', calacatta: 'stone-calacatta', nero: 'stone-nero', carrara: 'stone-carrara' };
  function texMat(set, o) {
    o = o || {}; var m = new T.MeshStandardMaterial({ color: col(o.col || '#ffffff'), roughness: o.rough || .7, metalness: 0, envMapIntensity: o.env || .5 });
    if (window.XTEX && set) XTEX.apply(m, set, { map: o.map, rough: o.rough || .7, normal: o.normal == null ? .7 : o.normal }); return m;
  }
  function wallpaperTex(hex) {
    var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d');
    g.fillStyle = hex; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,255,255,.1)'; for (var i = 0; i < 256; i += 32) g.fillRect(i, 0, 10, 256);
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 2); t.encoding = T.sRGBEncoding; return t;
  }
  // tembok dasar (cat / limewash / wallpaper / bata / marmer); feature (walnut, travertine, boiserie …) = geometri di atasnya
  function baseWallMat(fin, hex) {
    if (String(fin).indexOf('x:') === 0) return texMat(fin.slice(2), { rough: .85, normal: .8 });   // tekstur yang di-Acc (warna asli)
    if (fin === 'limewash' || fin === 'boiserie' || fin === 'walnut' || fin === 'smoked' || fin === 'travertine' || fin === 'calacatta' || fin === 'nero') return texMat('room-wall-limewash', { col: hex || '#e9e2d6', rough: .95, normal: .9 });
    if (fin === 'paint') return texMat('room-wall-plaster', { col: hex || '#ece6dc', map: false, rough: .9, normal: .35 });
    if (fin === 'wallpaper') { var m = new T.MeshStandardMaterial({ color: col('#ffffff'), roughness: .85 }); m.map = wallpaperTex(hex || '#cdbfa8'); return m; }
    if (fin === 'beige') return texMat('room-wall-beige', { rough: .9 });
    if (fin === 'brick') return texMat('room-wall-brick', { rough: .85 });
    if (fin === 'marble') return texMat('room-wall-marble', { rough: .25, env: .8 });
    return texMat('room-wall-limewash', { col: hex || '#e9e2d6', rough: .95 });
  }
  // kumpulan quad (UV meter, offset acak per keping) → satu geometri: papan lantai, panel, slab
  function quadGeo(quads) {
    var pos = [], uv = [], nor = [], idx = [], n = 0;
    quads.forEach(function (q) {   // q: { o: [x,y,z], u: [ux,uy,uz], v: [vx,vy,vz], w, h, uo, vo, nrm }
      for (var k = 0; k < 4; k++) {
        var a = k === 1 || k === 2 ? 1 : 0, b = k >= 2 ? 1 : 0;
        pos.push(q.o[0] + q.u[0] * q.w * a + q.v[0] * q.h * b, q.o[1] + q.u[1] * q.w * a + q.v[1] * q.h * b, q.o[2] + q.u[2] * q.w * a + q.v[2] * q.h * b);
        uv.push(q.uo + q.w * a, q.vo + q.h * b); nor.push(q.nrm[0], q.nrm[1], q.nrm[2]);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    });
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  var rnd = function (s) { var x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
  // lantai papan: keping 20 cm × 0,9–1,9 m, sambungan bergeser, celah 2 mm (dasar gelap terlihat)
  function plankFloor(W, D, y, set, rough, hex) {
    var q = [], pw = .2, gap = .002, row = 0;
    for (var z = -D / 2; z < D / 2 - .001; z += pw, row++) {
      var x = -W / 2 - rnd(row) * 1.2;
      for (var k = 0; x < W / 2; k++) {
        var L = .9 + rnd(row * 31 + k) * 1.0, x0 = Math.max(x, -W / 2), x1 = Math.min(x + L, W / 2), z1 = Math.min(z + pw, D / 2);
        if (x1 - x0 > .02) q.push({ o: [x0 + gap, y, z1 - gap], u: [1, 0, 0], v: [0, 0, -1], w: x1 - x0 - gap * 2, h: z1 - z - gap * 2, uo: rnd(row * 7 + k * 3) * 5, vo: rnd(row * 11 + k) * 5, nrm: [0, 1, 0] });
        x += L;
      }
    }
    return new T.Mesh(quadGeo(q), texMat(set, { col: hex, rough: rough, normal: .5 }));
  }
  /* feature wall (geometri di depan tembok, lokal: x sepanjang tembok, y tinggi, z keluar):
     walnut / smoked: papan vertikal 32 cm + celah bayangan 6 mm (smoked: garis kuningan tiap 3 papan)
     travertine / calacatta / nero: slab 120 × 60 cm, nat 3 mm · boiserie: list dinding & dado */
  /* persegi dikurangi lubang (pintu / jendela): r & lubang = [x0, x1, y0, y1] → daftar persegi sisa (pita tegak) */
  function rectMinus(r, holes) {
    var E = 1e-4, hs = (holes || []).filter(function (h) { return h[0] < r[1] - E && h[1] > r[0] + E && h[2] < r[3] - E && h[3] > r[2] + E; });
    if (!hs.length) return [r];
    var xs = [r[0], r[1]]; hs.forEach(function (h) { [h[0], h[1]].forEach(function (x) { if (x > r[0] && x < r[1]) xs.push(x); }); });
    xs.sort(function (a, b) { return a - b; });
    var out = [];
    for (var i = 0; i < xs.length - 1; i++) {
      var a = xs[i], b = xs[i + 1]; if (b - a < E) continue;
      var bl = hs.filter(function (h) { return h[0] < b - E && h[1] > a + E; }).map(function (h) { return [Math.max(h[2], r[2]), Math.min(h[3], r[3])]; }).sort(function (p, q) { return p[0] - q[0]; });
      var y = r[2]; bl.forEach(function (iv) { if (iv[0] > y + E) out.push([a, b, y, iv[0]]); y = Math.max(y, iv[1]); });
      if (r[3] > y + E) out.push([a, b, y, r[3]]);
    }
    return out;
  }
  var rq = function (r, z, uo, vo) { return { o: [r[0], r[2], z], u: [1, 0, 0], v: [0, 1, 0], w: r[1] - r[0], h: r[3] - r[2], uo: uo == null ? r[0] : uo, vo: vo == null ? r[2] : vo, nrm: [0, 0, 1] }; };
  function featureWall(fin, len, Hh, hex, holes) {
    var g = new T.Group(), q = [], top = Hh - .32, H = holes || [];
    var backing = function (c, z) { var bq = rectMinus([-len / 2, len / 2, 0, top], H).map(function (r) { return rq(r, z); }); if (bq.length) g.add(new T.Mesh(quadGeo(bq), new T.MeshStandardMaterial({ color: col(c), roughness: 1 }))); };
    if (fin === 'walnut' || fin === 'smoked') {
      var pw = .32, n = Math.round(len / pw), wd = len / n, i;
      for (i = 0; i < n; i++) { var px0 = -len / 2 + i * wd + .003, uo = rnd(i) * 3, vo = rnd(i + 9) * 3; rectMinus([px0, px0 + wd - .006, 0, top], H).forEach(function (r) { q.push(rq(r, .02, uo + r[0] - px0, vo + r[2])); }); }
      if (q.length) { var pm = new T.Mesh(quadGeo(q), texMat('room-wall-walnut', { col: fin === 'smoked' ? '#5a4436' : '#a3815f', rough: .5, normal: .5, env: .6 })); pm.castShadow = pm.receiveShadow = true; g.add(pm); }
      backing('#100c09', .014);
      if (fin === 'smoked') for (i = 3; i < n; i += 3) rectMinus([-len / 2 + i * wd - .003, -len / 2 + i * wd + .003, 0, top], H).forEach(function (r) { var br = new T.Mesh(new T.BoxGeometry(r[1] - r[0], r[3] - r[2], .008), mats.brass); br.position.set((r[0] + r[1]) / 2, (r[2] + r[3]) / 2, .02); g.add(br); });
    } else if (STONE[fin]) {
      var sw = 1.2, sh = .6, rr = 0;
      for (var y = 0; y < top - .001; y += sh, rr++) for (var x = -len / 2 - (rr % 2) * sw / 2; x < len / 2; x += sw) {
        var x0 = Math.max(x, -len / 2), x1 = Math.min(x + sw, len / 2), y1 = Math.min(y + sh, top), su = rnd(rr * 13 + x) * 4, sv = rnd(rr * 5 + x * 3) * 4;
        if (x1 - x0 > .02) rectMinus([x0 + .0015, x1 - .0015, y + .0015, y1 - .0015], H).forEach(function (r) { q.push(rq(r, .015, su + r[0] - x0, sv + r[2] - y)); });
      }
      if (q.length) { var sm = new T.Mesh(quadGeo(q), texMat(STONE[fin], { col: fin === 'travertine' ? '#e0d0b8' : fin === 'calacatta' ? '#f0ebe4' : '#ffffff', rough: fin === 'travertine' ? .7 : .3, normal: .5, env: fin === 'travertine' ? .4 : .9 })); sm.receiveShadow = true; g.add(sm); }
      backing('#3a332c', .012);
    } else if (fin === 'boiserie') {
      var mm = new T.MeshStandardMaterial({ color: col(hex || '#efe9df'), roughness: .6 });
      var bar = function (x, y, wl, hl, d) { rectMinus([x - wl / 2, x + wl / 2, y - hl / 2, y + hl / 2], H).forEach(function (r) { var b = new T.Mesh(new T.BoxGeometry(r[1] - r[0], r[3] - r[2], d || .022), mm); b.position.set((r[0] + r[1]) / 2, (r[2] + r[3]) / 2, (d || .022) / 2); b.castShadow = b.receiveShadow = true; g.add(b); }); };
      bar(0, .9, len, .05, .03); bar(0, top - .04, len, .08, .05);   // dado & cornice
      var np = Math.max(2, Math.round(len / 1.05)), pwid = len / np;
      for (var p = 0; p < np; p++) {
        var cx = -len / 2 + pwid * (p + .5), fw = pwid - .24;
        [[.18, .62], [1.08, top - .32]].forEach(function (z) {
          var y0 = z[0], y1 = z[1], hh = y1 - y0;
          if (rectMinus([cx - fw / 2, cx + fw / 2, y0, y1], H).length !== 1) return;   // panel terpotong bukaan → dilewati
          bar(cx, y0, fw, .022); bar(cx, y1, fw, .022); bar(cx - fw / 2, (y0 + y1) / 2, .022, hh); bar(cx + fw / 2, (y0 + y1) / 2, .022, hh);
        });
      }
    }
    return g;
  }
  /* ---------------------------------------------------------------- BUKAAN: jendela & pintu di tembok belakang (B) / kiri (L)
     o = { id, t: win | door, wall: B | L, u (tengah di sepanjang tembok: B = x, L = z, meter), w (jendela), kind,
           cur (tirai 0/1), hinge l | r (dilihat dari dalam ruang), swing in | out, open 0..1 }
     Tembok dibangun di bingkai lokal: x sepanjang tembok (kiri = −x dilihat dari dalam), y dari lantai, z = ke dalam ruang. */
  var WIN_K = { full: function (H) { return [0, H - .3]; }, std: function () { return [.9, 2.35]; }, tall: function (H) { return [.45, H - .55]; } };
  var DOOR_K = { panel: [.9, 2.2], flush: [.9, 2.35], glass: [.95, 2.35], double: [1.5, 2.35], pivot: [1.2, 2.6], slide: [1.0, 2.35] };
  function openW(o, len) { return o.t === 'door' ? (DOOR_K[o.kind] || DOOR_K.panel)[0] : clamp(o.w || 1.6, .5, Math.max(.5, len - .3)); }
  function openRect(o, Hh, len, pk) {
    var w = openW(o, len), s = clamp(pk === 'B' ? o.u : -o.u, -len / 2 + w / 2 + .05, len / 2 - w / 2 - .05), y;
    if (o.t === 'door') y = [0, Math.min((DOOR_K[o.kind] || DOOR_K.panel)[1], Hh - .25)];
    else y = (WIN_K[o.kind] || WIN_K.full)(Hh);
    return [s - w / 2, s + w / 2, y[0], Math.min(y[1], Hh - .1)];
  }
  function legacyOpens(C) {
    var z0 = C.win ? C.win.z0 : -C.d / 2 + .9, z1 = C.win ? C.win.z1 : Math.min(C.d / 2 - .9, z0 + 2.6);
    return [{ id: 'w0', t: 'win', wall: 'L', u: (z0 + z1) / 2, w: z1 - z0, kind: 'full', cur: 1 }];
  }
  var SKY = null;
  function skyTex() {
    if (SKY) return SKY;
    var c = document.createElement('canvas'); c.width = 4; c.height = 128; var sg = c.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#dfe7ea'); gr.addColorStop(.7, '#f6efe2'); gr.addColorStop(1, '#d9d0bf'); sg.fillStyle = gr; sg.fillRect(0, 0, 4, 128);
    SKY = new T.CanvasTexture(c); return SKY;
  }
  // daun pintu dari x = 0 … lw (engsel di x = 0), tebal berpusat di z = 0; hEnd: gagang di ujung x = lw
  function doorLeaf(kind, lw, lh, hEnd, sty, metal) {
    var g = new T.Group(), dark = sty.id === 'dark';
    var add = function (geo, mat, x, y, z) { var m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    var hx = hEnd ? lw - .075 : .075, sgn = hEnd ? -1 : 1;
    if (kind === 'glass' || kind === 'double') {   // rangka baja ramping + kaca (gaya Crittall / French)
      var fr = .05, gl = new T.MeshStandardMaterial({ color: col('#d5dde0'), roughness: .04, metalness: .1, transparent: true, opacity: .14, depthWrite: false, side: T.DoubleSide });
      add(new T.BoxGeometry(fr, lh, .045), metal, fr / 2, lh / 2, 0); add(new T.BoxGeometry(fr, lh, .045), metal, lw - fr / 2, lh / 2, 0);
      add(new T.BoxGeometry(lw, fr * 1.6, .045), metal, lw / 2, fr * .8, 0); add(new T.BoxGeometry(lw, fr, .045), metal, lw / 2, lh - fr / 2, 0);
      var nr = kind === 'double' ? 5 : 3; for (var i = 1; i < nr; i++) add(new T.BoxGeometry(lw - fr, .022, .03), metal, lw / 2, fr * 1.6 + (lh - fr * 2.6) * i / nr, 0);
      if (kind === 'double') add(new T.BoxGeometry(.022, lh - fr * 2.6, .03), metal, lw / 2, lh / 2 + fr * .3, 0);
      var gm = add(new T.PlaneGeometry(lw - fr * 2, lh - fr * 2.6), gl, lw / 2, lh / 2 + fr * .3, 0); gm.castShadow = false;
      [.03, -.03].forEach(function (z) { add(new T.BoxGeometry(.11, .014, .014), metal, hx + sgn * .045, 1.02, z * 1.4); });
    } else {
      var face = kind === 'flush' ? new T.MeshStandardMaterial({ color: col(dark ? '#2e2925' : '#ddd5c8'), roughness: .55 }) : texMat('room-wall-walnut', { col: kind === 'slide' ? '#b8956b' : dark || kind === 'pivot' ? '#6b4f3c' : '#a3815f', rough: .5, normal: .4 });
      add(new T.BoxGeometry(lw, lh, .044), new T.MeshStandardMaterial({ color: col(kind === 'flush' ? (dark ? '#2a2521' : '#d3cabd') : '#4a3627'), roughness: .7 }), lw / 2, lh / 2, 0);
      [.0225, -.0225].forEach(function (z, k) { var pl = add(meterUV(new T.PlaneGeometry(lw, lh), lw, lh), face, lw / 2, lh / 2, z); if (k) pl.rotation.y = Math.PI; });
      if (kind === 'panel') {   // dua panel timbul (rangka moulding) di kedua muka
        var mm = texMat('room-wall-walnut', { col: dark ? '#4e3a2c' : '#8c6c4e', rough: .5 });
        [[.14, lh * .44], [lh * .52, lh - .14]].forEach(function (pz) { [.024, -.024].forEach(function (z) {
          var x0 = .12, x1 = lw - .12, y0 = pz[0], y1 = pz[1];
          add(new T.BoxGeometry(x1 - x0, .02, .012), mm, lw / 2, y0, z); add(new T.BoxGeometry(x1 - x0, .02, .012), mm, lw / 2, y1, z);
          add(new T.BoxGeometry(.02, y1 - y0, .012), mm, x0, (y0 + y1) / 2, z); add(new T.BoxGeometry(.02, y1 - y0, .012), mm, x1, (y0 + y1) / 2, z);
        }); });
        [.03, -.03].forEach(function (z) { add(new T.CylinderGeometry(.026, .026, .01, 24), metal, hx, 1.02, z * 1.1).rotation.x = Math.PI / 2; add(new T.BoxGeometry(.12, .016, .016), metal, hx + sgn * .05, 1.02, z * 1.6); });
      } else if (kind === 'slide') {   // panel fluted: alur tegak
        var gm2 = new T.MeshStandardMaterial({ color: col('#3a2a1e'), roughness: .8 });
        for (var xg = .08; xg < lw - .04; xg += .08) [.0235, -.0235].forEach(function (z) { add(new T.BoxGeometry(.006, lh - .04, .002), gm2, xg, lh / 2, z); });
        [.03, -.03].forEach(function (z) { add(new T.BoxGeometry(.03, .22, .012), metal, hx, 1.05, z * 1.05); });
      } else {   // polos / pivot: gagang tarik tegak panjang
        var pl2 = kind === 'pivot' ? 1.4 : .8;
        [.045, -.045].forEach(function (z) { add(new T.CylinderGeometry(.013, .013, pl2, 16), metal, hx, 1.05, z); [-1, 1].forEach(function (e) { add(new T.CylinderGeometry(.007, .007, .03, 10), metal, hx, 1.05 + e * (pl2 / 2 - .06), z * .72).rotation.x = Math.PI / 2; }); });
      }
    }
    return g;
  }
  function openObj(o, r, Hh, fd, bm, sty) {
    var g = new T.Group(), x0 = r[0], x1 = r[1], y0 = r[2], y1 = r[3], w = x1 - x0, cx = (x0 + x1) / 2, TK = .16, dz = TK + fd, zc = (fd - TK) / 2;
    var add = function (geo, mat, x, y, z, noSh) { var m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !noSh; m.receiveShadow = true; g.add(m); return m; };
    var metal = new T.MeshStandardMaterial({ color: col(sty.metal || '#4a3b2c'), metalness: .85, roughness: .4, envMapIntensity: 1.1 });
    // kusen dalam setebal tembok
    add(new T.BoxGeometry(.012, y1 - y0, dz), bm, x0 - .006, (y0 + y1) / 2, zc); add(new T.BoxGeometry(.012, y1 - y0, dz), bm, x1 + .006, (y0 + y1) / 2, zc);
    add(new T.BoxGeometry(w + .024, .012, dz), bm, cx, y1 + .006, zc);
    if (o.t === 'win') {
      if (y0 > .01) add(new T.BoxGeometry(w + .12, .035, dz + .05), texMat('stone-' + (sty.stone || 'travertine'), { col: (sty.stone || 'travertine') === 'travertine' ? '#e0d0b8' : '#ffffff', rough: .5 }), cx, y0 - .0175, zc + .025);   // ambang batu
      var view = add(new T.PlaneGeometry(w, y1 - y0), new T.MeshBasicMaterial({ map: skyTex(), toneMapped: false }), cx, (y0 + y1) / 2, -TK - .02, true); view.castShadow = false;
      var fz = -TK * .55, nm = Math.max(1, Math.round(w / .9));
      for (var i = 0; i <= nm; i++) add(new T.BoxGeometry(.04, y1 - y0, .05), metal, x0 + w * i / nm, (y0 + y1) / 2, fz);
      add(new T.BoxGeometry(w + .04, .05, .05), metal, cx, y1 - .025, fz); add(new T.BoxGeometry(w + .04, .045, .05), metal, cx, y0 + .0225, fz);
      if (o.kind !== 'std') add(new T.BoxGeometry(w, .03, .045), metal, cx, y0 + (y1 - y0) * .8, fz);   // transom
      var gls = add(new T.PlaneGeometry(w, y1 - y0), new T.MeshStandardMaterial({ color: col('#ffffff'), roughness: .03, metalness: .2, transparent: true, opacity: .07, depthWrite: false }), cx, (y0 + y1) / 2, fz + .01, true); gls.castShadow = false;
      if (o.cur !== 0) {   // tirai linen sheer ripple-fold, plafon ke lantai, kedua sisi
        var cm = texMat('fabric-linen', { col: o.col || sty.curtain || '#efe9df', rough: .95, normal: .6 }); cm.transparent = true; cm.opacity = .9; cm.side = T.DoubleSide;
        [x0 - .25, x1 + .25 - .75].forEach(function (c0) {
          var cg = new T.PlaneGeometry(.75, Hh - .06, 40, 1), cp = cg.attributes.position; for (var j = 0; j < cp.count; j++) cp.setZ(j, Math.sin((cp.getX(j) + .375) / .75 * Math.PI * 9) * .035);
          cg.computeVertexNormals(); var cu = new T.Mesh(cg, cm); cu.position.set(c0 + .375, (Hh - .06) / 2 - .01, fd + .14); cu.castShadow = true; g.add(cu);
        });
      }
    } else {
      var lw = w, lh = y1, kind = o.kind || 'panel', hingeL = o.hinge !== 'r', sw = o.swing === 'out' ? -1 : 1, ang = clamp(o.open || 0, 0, 1) * 1.45;
      add(new T.BoxGeometry(w + 1, y1 + .5, 1.8), new T.MeshStandardMaterial({ color: col('#3b322a'), roughness: 1, side: T.BackSide }), cx, (y1 + .5) / 2 - .01, -TK - .9, true).userData.noPick = true;   // koridor gelap di balik pintu
      var cmat = kind === 'glass' || kind === 'double' ? metal : new T.MeshStandardMaterial({ color: col(sty.id === 'dark' ? '#2b2621' : '#e2dacd'), roughness: .5 });
      add(new T.BoxGeometry(w + .16, .07, .022), cmat, cx, y1 + .035, fd + .011); add(new T.BoxGeometry(.07, y1, .022), cmat, x0 - .035, y1 / 2, fd + .011); add(new T.BoxGeometry(.07, y1, .022), cmat, x1 + .035, y1 / 2, fd + .011);   // architrave
      var leaf = function (xh, l, hEnd, rot, k) { var pv = new T.Group(), lf = doorLeaf(k, l, lh - .01, hEnd, sty, metal); pv.position.set(xh, 0, -.03); if (!hEnd) lf.position.x = -l; pv.add(lf); pv.rotation.y = rot; g.add(pv); return pv; };
      if (kind === 'double') { leaf(x0, w / 2, true, -sw * ang, 'double'); leaf(x1, w / 2, false, sw * ang, 'double'); }
      else if (kind === 'pivot') {   // poros di 1/4 lebar
        var px = hingeL ? x0 + w * .25 : x1 - w * .25, pv = new T.Group(), lf2 = doorLeaf('pivot', w, lh - .01, hingeL, sty, metal); lf2.position.x = -w * .25 * (hingeL ? 1 : -1) - (hingeL ? 0 : w); pv.add(lf2); pv.position.set(px, 0, -.03); pv.rotation.y = (hingeL ? -1 : 1) * sw * ang; g.add(pv);
      } else if (kind === 'slide') {   // geser di muka tembok, rel di atas; bergeser ke sisi "engsel"
        var off = (hingeL ? -1 : 1) * clamp(o.open || 0, 0, 1) * w * .96, sl = doorLeaf('slide', w + .06, lh + .03, !hingeL, sty, metal); sl.position.set(x0 - .03 + off, 0, fd + .035); g.add(sl);
        add(new T.BoxGeometry(w * 2 + .2, .035, .035), metal, cx + (hingeL ? -1 : 1) * w * .5, lh + .07, fd + .035);
      } else leaf(hingeL ? x0 : x1, w, hingeL, (hingeL ? -1 : 1) * sw * ang, kind);
    }
    return g;
  }
  // objek tembok / plafon / lantai. Model GLB: katalog & pustaka (Poly Haven CC0)
  var SHELL_GLB = { walllamp: 'assets/items/aether/model.glb', pendant: LIB + 'polyhaven/modern_ceiling_lamp_01/model.glb', chandelier: LIB + 'polyhaven/Chandelier_01/model.glb', sky: 'assets/items/aether-sky/model.glb', plant: LIB + 'polyhaven/potted_plant_01/model.glb', plant2: LIB + 'polyhaven/potted_plant_04/model.glb', vase: LIB + 'polyhaven/ceramic_vase_01/model.glb', floorlamp: 'assets/items/aether-standing-side-floor-lamp/model.glb' };
  var src0 = function (u) { return XW._src ? XW._src(u) : u; };
  function shellObj(o) {
    var g = new T.Group(), k = o.k, S = RS.cfg || {}, sty = S.sty || {};
    var add = function (geo, mat, x, y, z) { var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    var glb = function (url, cb) { getModel(src0(url)).then(function (s) { var m = s.clone(true); m.traverse(function (q) { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); if (cb) cb(m); g.add(m); }, function () {}); };
    var metal = new T.MeshStandardMaterial({ color: col(sty.metal || '#9a7a4e'), metalness: 1, roughness: .38, envMapIntensity: 1.1 });
    var artImg = function (mesh, i) { mesh.material.map = abstractArt(sty.id, i || 0, mesh.geometry.parameters.width / mesh.geometry.parameters.height); mesh.material.color = col('#ffffff'); mesh.material.needsUpdate = true; };
    if (k === 'art' || k === 'frame') {   // karya seni besar + picture light
      var fw = k === 'art' ? 1.5 : .9, fh = k === 'art' ? 1.05 : .62;
      add(new T.BoxGeometry(fw + .05, fh + .05, .04), new T.MeshStandardMaterial({ color: col(sty.frame || '#2b241d'), roughness: .5 }), 0, 0, .02);
      artImg(add(new T.PlaneGeometry(fw, fh), new T.MeshStandardMaterial({ color: col('#d8d2c6'), roughness: .9 }), 0, 0, .041), o.art);
      add(new T.CylinderGeometry(.012, .012, fw * .55, 16), metal, 0, fh / 2 + .1, .13).rotation.z = Math.PI / 2;
      add(new T.BoxGeometry(.03, .1, .03), metal, 0, fh / 2 + .05, .06);
      var gl = add(new T.PlaneGeometry(fw * 1.05, fh * .7), new T.MeshBasicMaterial({ map: glowTex(), transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, color: col('#ffd9a8') }), 0, fh * .2, .045); gl.castShadow = false; gl.userData.noPick = true;
    } else if (k === 'mirror') {   // cermin besar bingkai emas (Parisian) / bulat kuningan
      if (sty.id === 'paris') {
        add(new T.BoxGeometry(1.3, 1.6, .05), new T.MeshStandardMaterial({ color: col('#b8924f'), metalness: .9, roughness: .3 }), 0, 0, .025);
        add(new T.PlaneGeometry(1.14, 1.44), new T.MeshStandardMaterial({ color: col('#e8ecee'), metalness: 1, roughness: .03, envMapIntensity: 1.5 }), 0, 0, .052);
      } else { add(new T.CircleGeometry(.4, 64), new T.MeshStandardMaterial({ color: col('#dfe3e6'), metalness: 1, roughness: .04, envMapIntensity: 1.4 }), 0, 0, .02); add(new T.TorusGeometry(.41, .014, 12, 64), metal, 0, 0, .02); }
    } else if (k === 'fireplace') {   // perapian batu: badan, mantel, ruang api berpendar
      var st = texMat(STONE[sty.stone] || 'stone-travertine', { rough: sty.stone === 'travertine' ? .7 : .3, normal: .4, env: .7 }), fwid = 1.9, fht = 1.15;
      add(new T.BoxGeometry(fwid, fht, .34), st, 0, fht / 2, .17);
      add(new T.BoxGeometry(fwid + .16, .06, .42), st, 0, fht + .03, .21);
      add(new T.BoxGeometry(.92, .56, .3), new T.MeshStandardMaterial({ color: col('#0c0a09'), roughness: 1 }), 0, .36, .2);
      var fire = add(new T.PlaneGeometry(.7, .3), new T.MeshBasicMaterial({ map: glowTex(), color: col('#ff8a3a'), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, .3, .36);
      fire.castShadow = false; fire.userData.noPick = true; fire.userData.flame = true;
      var fl = new T.PointLight(col('#ff9a4a'), .9, 3.2, 2); fl.position.set(0, .4, .6); fl.userData.flame = true; g.add(fl);
      add(new T.BoxGeometry(fwid + .3, .03, .5), st, 0, .015, .25);
    } else if (k === 'window') {   // jendela lama (kecil) — arsitektur baru memakai jendela lantai–plafon
      add(new T.PlaneGeometry(1.4, 1.5), new T.MeshBasicMaterial({ color: col('#fff3dc'), toneMapped: false }), 0, 0, .005);
    } else if (k === 'shelf') {   // rak melayang + buku & keramik
      var wd = texMat('room-wall-walnut', { rough: .5 });
      add(new T.BoxGeometry(1.2, .045, .26), wd, 0, 0, .13);
      books(g, -.42, .022, .13, 5); glb(SHELL_GLB.vase, function (m) { m.scale.setScalar(.55); m.position.set(.1, .022, .13); });
      books(g, .38, .022, .13, 3, true);
    } else if (k === 'tv') {
      add(new T.BoxGeometry(1.6, .92, .035), new T.MeshStandardMaterial({ color: col('#0b0b0c'), roughness: .15, metalness: .4 }), 0, 0, .02);
    } else if (k === 'slat') {
      var sl = texMat('room-wall-walnut', { rough: .5 }); for (var i = 0; i < 18; i++) add(new T.BoxGeometry(.035, 2.4, .025), sl, -.6 + i * .07, 0, .0125);
    } else if (k === 'downlight') {
      var dl = new T.MeshBasicMaterial({ color: col('#fff4e0'), toneMapped: false });
      [[-1, -.8], [1, -.8], [-1, .8], [1, .8]].forEach(function (p) { add(new T.CircleGeometry(.05, 24), dl, p[0], -.002, p[1]).rotation.x = Math.PI / 2; });
    } else if (k === 'olive') {   // pohon dalam pot travertine
      add(new T.CylinderGeometry(.44, .37, .62, 48), texMat('stone-travertine', { col: '#e0d0b8', rough: .7, normal: .5 }), 0, .31, 0);
      add(new T.CircleGeometry(.41, 40), new T.MeshStandardMaterial({ color: col('#2a2119'), roughness: 1 }), 0, .59, 0).rotation.x = -Math.PI / 2;   // tanah
      glb(SHELL_GLB.plant, function (m) { m.scale.setScalar(1.2); m.position.y = .02; });   // pot asli tersembunyi di dalam pot batu
    } else if (k === 'books') { books(g, 0, 0, 0, 4); }
    else if (SHELL_GLB[k]) {
      glb(SHELL_GLB[k], function (m) { if (o.part === 'C') { var bx = new T.Box3().setFromObject(m); m.position.y = -(bx.max.y); } });
    }
    return g;
  }
  /* ---------------------------------------------------------------- AKSESORIS RUANG (styling, tanpa harga)
     Dibuat prosedural (+ aset CC0 Poly Haven yang sudah ada); dasar di y = 0, depan menghadap +z. */
  function pillowGeo(w, h, t) {   // bantal: kotak tersegmen, tepi menipis & sudut sedikit menarik ke dalam
    var gm = new T.BoxGeometry(1, 1, 1, 20, 20, 6), p = gm.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.max(0, (1 - Math.pow(Math.abs(2 * x), 3)) * (1 - Math.pow(Math.abs(2 * y), 3)));
      p.setXYZ(i, x * w * (1 - .07 * Math.abs(2 * y)), y * h * (1 - .07 * Math.abs(2 * x)), z * t * (.22 + .78 * f));
    }
    gm.computeVertexNormals(); return gm;
  }
  var ACC_FLAT = { rug: 1, rugr: 1 };
  function accPiece(k) {
    var g = new T.Group(), S = RS.cfg || {}, sty = S.sty || {}, dark = sty.id === 'dark';
    var add = function (geo, mat, x, y, z) { var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    var std = function (c, r, m) { return new T.MeshStandardMaterial({ color: col(c), roughness: r == null ? .6 : r, metalness: m || 0 }); };
    var metal = new T.MeshStandardMaterial({ color: col(sty.metal || '#9a7a4e'), metalness: 1, roughness: .32, envMapIntensity: 1.1 });
    var stone = texMat('stone-' + (sty.stone || 'travertine'), { col: (sty.stone || 'travertine') === 'travertine' ? '#e0d0b8' : '#ffffff', rough: .55, normal: .4 });
    var lathe = function (pts, mat, y) { return add(new T.LatheGeometry(pts.map(function (q) { return new T.Vector2(q[0], q[1]); }), 56), mat, 0, y || 0, 0); };
    var flame = function (x, y, z) { var fl = add(new T.SphereGeometry(.011, 12, 10), new T.MeshBasicMaterial({ color: col('#ffd08a'), toneMapped: false }), x, y, z); fl.scale.y = 2; fl.castShadow = false; };
    var FAB = dark ? ['#6b5d50', '#a08a70', '#2f2a25'] : sty.id === 'paris' ? ['#d6cab8', '#9fb0b3', '#b8a58a'] : sty.id === 'quiet' ? ['#e4dccd', '#bfb19c', '#8f8170'] : ['#d9cfbf', '#a8875f', '#5e4a38'];
    var wait = [], glb = function (url, s) { wait.push(getModel(src0(url)).then(function (sc) { var m = sc.clone(true); m.traverse(function (q) { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); m.scale.setScalar(s || 1); var bx = new T.Box3().setFromObject(m); m.position.y = -bx.min.y; g.add(m); }, function () {})); };
    if (k === 'tv') {   // TV 65" di kaki ramping
      add(new T.BoxGeometry(1.45, .84, .03), std('#0b0b0c', .2, .5), 0, .56, 0);
      add(new T.PlaneGeometry(1.42, .81), new T.MeshStandardMaterial({ color: col('#040405'), roughness: .04, metalness: .3, emissive: col('#0e1118'), emissiveIntensity: .8 }), 0, .56, .0155).castShadow = false;
      [-.55, .55].forEach(function (x) { add(new T.BoxGeometry(.04, .15, .22), std('#1b1b1c', .3, .7), x, .075, .02); });
    } else if (k === 'lamp') {   // lampu meja: keramik + kap linen menyala
      lathe([[0, 0], [.075, 0], [.1, .05], [.105, .17], [.07, .29], [.025, .33], [.02, .35], [0, .35]], std(dark ? '#3a332c' : '#ebe2d3', .3));
      add(new T.CylinderGeometry(.006, .006, .14, 8), metal, 0, .42, 0);
      var shd = add(new T.CylinderGeometry(.14, .18, .23, 56, 1, true), new T.MeshStandardMaterial({ color: col('#f2e9da'), roughness: .9, side: T.DoubleSide, emissive: col('#ffcf96'), emissiveIntensity: .9 }), 0, .55, 0); shd.castShadow = false;
      add(new T.CircleGeometry(.135, 40), new T.MeshBasicMaterial({ color: col('#ffe2b8'), toneMapped: false }), 0, .445, 0).rotation.x = Math.PI / 2;   // pendar bawah kap (tanpa PointLight: lampu baru memicu kompilasi ulang semua shader)
    } else if (k === 'vase') { glb(SHELL_GLB.vase, .85); }
    else if (k === 'plant') { glb(SHELL_GLB.plant2, 1); }
    else if (k === 'olive') { var ol = shellObj({ k: 'olive' }); g.add(ol); }
    else if (k === 'books') { books(g, 0, 0, 0, 4); add(new T.SphereGeometry(.045, 32, 20), metal, .02, .2, 0).scale.y = .8; }
    else if (k === 'tray') {   // nampan logam + tiga lilin
      add(new T.CylinderGeometry(.21, .2, .012, 56), metal, 0, .006, 0);
      add(new T.TorusGeometry(.205, .006, 8, 72), metal, 0, .014, 0).rotation.x = Math.PI / 2;
      [[-.08, .02, .12], [.06, -.05, .08], [.03, .09, .1]].forEach(function (c) { add(new T.CylinderGeometry(.033, .033, c[2], 36), std('#efe6d6', .75), c[0], .012 + c[2] / 2, c[1]); flame(c[0], .012 + c[2] + .02, c[1]); });
    } else if (k === 'candles') {   // lilin pilar di alas batu
      add(new T.BoxGeometry(.3, .025, .12), stone, 0, .0125, 0);
      [[-.09, .16], [0, .24], [.09, .12]].forEach(function (c) { add(new T.CylinderGeometry(.038, .038, c[1], 40), std('#efe6d6', .75), c[0], .025 + c[1] / 2, 0); flame(c[0], .025 + c[1] + .02, 0); });
    } else if (k === 'sculpture') {   // cincin perunggu di blok batu
      add(new T.BoxGeometry(.15, .05, .15), stone, 0, .025, 0);
      add(new T.TorusGeometry(.1, .024, 28, 80), metal, 0, .05 + .1 + .024, 0);
    } else if (k === 'bowl') { lathe([[0, 0], [.06, 0], [.13, .035], [.17, .085], [.164, .09], [.124, .045], [.05, .03], [0, .03]], texMat('room-wall-walnut', { col: '#8a6a4f', rough: .45 })); }
    else if (k === 'clock') {   // jam meja: cincin kuningan, muka gading
      add(new T.CylinderGeometry(.1, .1, .03, 56), metal, 0, .12, 0).rotation.x = Math.PI / 2;
      add(new T.CircleGeometry(.086, 56), std('#efe7da', .6), 0, .12, .0155);
      var hd = std('#2a2420', .4); add(new T.BoxGeometry(.006, .055, .003), hd, 0, .14, .018); add(new T.BoxGeometry(.04, .005, .003), hd, .016, .12, .018).rotation.z = -.4;
      add(new T.BoxGeometry(.12, .02, .06), metal, 0, .01, 0);
    } else if (k === 'cushion') {   // sepasang bantal bersandar
      [[-.2, 0], [.2, 1]].forEach(function (c, i) { var m = add(pillowGeo(.48, .48, .17), texMat('fabric-linen', { col: FAB[i], rough: .95 }), c[0], .23, 0); m.rotation.x = -.32; m.rotation.z = i ? -.08 : .06; });
    } else if (k === 'throw') {   // selimut terlipat
      var tm = texMat('fabric-boucle', { col: FAB[1], rough: 1 });
      var t1 = add(pillowGeo(.55, .36, .05), tm, 0, .025, 0); t1.rotation.x = -Math.PI / 2;
      var t2 = add(pillowGeo(.55, .32, .04), tm, .01, .062, -.01); t2.rotation.x = -Math.PI / 2;
    } else if (k === 'rug' || k === 'rugr') {   // karpet bouclé + garis tepi
      var rm = texMat('fabric-boucle', { col: FAB[0], rough: 1 }), rb = texMat('fabric-boucle', { col: FAB[2], rough: 1 });
      if (k === 'rug') { add(new T.BoxGeometry(2.4, .012, 1.7), rb, 0, .006, 0); add(meterUV(new T.PlaneGeometry(2.24, 1.54), 2.24, 1.54), rm, 0, .0125, 0).rotation.x = -Math.PI / 2; }
      else { add(new T.CylinderGeometry(1, 1, .012, 96), rb, 0, .006, 0); add(new T.CircleGeometry(.92, 96), rm, 0, .0125, 0).rotation.x = -Math.PI / 2; }
      g.children.forEach(function (m) { m.castShadow = false; });
    }
    g.userData.flat = !!ACC_FLAT[k]; g.userData.ready = Promise.all(wait);   // GLB dimuat dulu → ukuran benar untuk penempatan
    return g;
  }
  // tumpukan buku sampul linen (warna gaya) — tidur atau berdiri
  function books(g, x, y, z, n, upright) {
    var C = ['#d9cfbf', '#8e7f6c', '#3f3a35', '#b9a58a', '#6b5a48', '#e8e1d5'], yy = y;
    for (var i = 0; i < n; i++) {
      var bw = upright ? .035 + rnd(i) * .02 : .24 - rnd(i) * .04, bh = upright ? .2 + rnd(i + 3) * .05 : .035 + rnd(i + 5) * .02, bd = .17 - rnd(i + 2) * .03;
      var b = new T.Mesh(new T.BoxGeometry(bw, bh, bd), new T.MeshStandardMaterial({ color: col(C[(i + Math.round(x * 10)) % C.length]), roughness: .8 }));
      if (upright) b.position.set(x + i * .045, y + bh / 2, z); else { b.position.set(x + (rnd(i + 7) - .5) * .03, yy + bh / 2, z); b.rotation.y = (rnd(i) - .5) * .2; yy += bh; }
      b.castShadow = b.receiveShadow = true; g.add(b);
    }
  }
  /* lukisan abstrak (bidang warna organik + tekstur kuas / kanvas) — palet per gaya, ala Burri / Bonalumi di katalog Minotti */
  var ART_PAL = { minotti: ['#d8c7ad', '#8a6a4a', '#efe7da', '#3a2c20', '#b38b62'], quiet: ['#ece5d9', '#cdbfaa', '#a8987f', '#f6f2eb', '#857560'], paris: ['#e2d6c4', '#9fb0b3', '#efe5d6', '#b8924f', '#6f7f84'], dark: ['#2b2520', '#7a5c47', '#c9a46a', '#4a423b', '#151210'] };
  function abstractArt(id, seed, aspect) {
    var P = ART_PAL[id] || ART_PAL.minotti, c = document.createElement('canvas'), Wc = 768, Hc = Math.round(Wc / (aspect || 1.43)); c.width = Wc; c.height = Hc;
    var g = c.getContext('2d'), r = function (k) { return rnd(seed * 17.3 + k); };
    g.fillStyle = P[0]; g.fillRect(0, 0, Wc, Hc);
    for (var b = 0; b < 4; b++) {   // bidang warna organik
      g.fillStyle = P[1 + b % (P.length - 1)]; g.globalAlpha = .55 + r(b) * .4; g.beginPath();
      var cx = r(b + 1) * Wc, cy = r(b + 2) * Hc, rad = (.18 + r(b + 3) * .3) * Wc;
      for (var a = 0; a <= 24; a++) { var t = a / 24 * Math.PI * 2, rr = rad * (.7 + r(b * 30 + a) * .5); g.lineTo(cx + Math.cos(t) * rr, cy + Math.sin(t) * rr * .7); }
      g.closePath(); g.fill();
    }
    g.globalAlpha = .9; g.strokeStyle = P[3]; g.lineWidth = 3 + r(9) * 5; g.beginPath(); g.moveTo(r(10) * Wc * .3, Hc * (.3 + r(11) * .4)); g.bezierCurveTo(Wc * .4, r(12) * Hc, Wc * .6, r(13) * Hc, Wc * (.7 + r(14) * .3), Hc * (.3 + r(15) * .4)); g.stroke();
    var img = g.getImageData(0, 0, Wc, Hc), d = img.data;   // tekstur kanvas & kuas
    for (var i = 0; i < d.length; i += 4) { var px = (i / 4) % Wc, py = Math.floor(i / 4 / Wc), n = (rnd(i * .37) - .5) * 18 + Math.sin(px * .9) * 3 + Math.sin(py * .7) * 3; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0); g.globalAlpha = 1;
    var t2 = new T.CanvasTexture(c); t2.encoding = T.sRGBEncoding; t2.anisotropy = 8; return t2;
  }
  var GLOW = null;
  function glowTex() {   // gradasi lembut untuk cahaya (picture light, api, cove)
    if (GLOW) return GLOW;
    var c = document.createElement('canvas'); c.width = 64; c.height = 128; var g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128); GLOW = new T.CanvasTexture(c); return GLOW;
  }
  function shellPose(g, o) {
    var C = RS.cfg, L0 = LIFT;
    g.rotation.set(0, 0, 0);
    if (o.part === 'B') g.position.set(o.u, L0 + o.v, -C.d / 2 + (o.k === 'fireplace' ? 0 : RS.fdep || 0));
    else if (o.part === 'L') { g.position.set(-C.w / 2 + (o.k === 'fireplace' ? 0 : RS.fdepL || 0), L0 + o.v, o.u); g.rotation.y = Math.PI / 2; }
    else if (o.part === 'C') g.position.set(o.u, L0 + C.h - .12, o.v);
    else g.position.set(o.u, L0, o.v);
  }
  function shellBuild() {
    if (RS.g) { scene.remove(RS.g); RS.g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); RS.g = null; }
    var C = RS.cfg; if (!C) return;
    var g = new T.Group(), W = C.w, D = C.d, Hh = C.h, L0 = LIFT, sty = C.sty || {}, cove = C.cove;
    var part = function (mesh, p) { mesh.userData.part = p; mesh.receiveShadow = true; g.add(mesh); return mesh; };
    var shadowWall = function (m) { m.castShadow = true; m.material.shadowSide = T.DoubleSide; return m; };
    // lantai: papan / set bertekstur + dasar gelap (celah papan) + tebal sampai tanah
    var F = String(C.floor).indexOf('x:') === 0 ? [C.floor.slice(2), .6] : FLOORS[C.floor] || FLOORS.oakwide;   // x:<set> = tekstur yang di-Acc (warna asli)
    var base = part(new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ color: col('#1a1410'), roughness: 1 })), 'F'); base.rotation.x = -Math.PI / 2; base.position.y = L0 + .0005;
    if (F[2] === 'planks') part(plankFloor(W, D, L0 + .002, F[0], F[1], F[3]), 'F');
    else { var fl = part(new T.Mesh(meterUV(new T.PlaneGeometry(W, D), W, D), texMat(F[0], { col: F[3], rough: F[1], env: C.floor === 'marble' ? .8 : .5 })), 'F'); fl.rotation.x = -Math.PI / 2; fl.position.y = L0 + .002; }
    var slab = new T.Mesh(new T.BoxGeometry(W, L0, D), new T.MeshStandardMaterial({ color: col('#1c1814'), roughness: .9 })); slab.position.y = L0 / 2; slab.userData.noPick = true; g.add(slab);
    if (C.rug) { var rw = Math.min(3.2, W - 1.6), rd = Math.min(2.4, D - 1.4), rg = new T.Mesh(meterUV(new T.PlaneGeometry(rw, rd), rw, rd), texMat('fabric-boucle', { col: C.rug.col || '#d9cfc0', rough: .95, normal: .8 })); rg.rotation.x = -Math.PI / 2; rg.position.set(C.rug.x || .2, L0 + .008, C.rug.z == null ? -D / 2 + 1.5 : C.rug.z); rg.receiveShadow = true; rg.userData.part = 'F'; g.add(rg); }
    // tembok belakang (B) & kiri (L): finishing + feature wall + bukaan pintu / jendela (bingkai lokal per tembok)
    var opens = C.opens || legacyOpens(C), Lw = C.wallL || C.wall, sunAt = null, gapM = new T.MeshBasicMaterial({ color: col('#0d0b0a') });
    var WALLS = { B: { len: W, fin: C.wall.fin, col: C.wall.col, pos: [0, L0, -D / 2], ry: 0 }, L: { len: D, fin: Lw.fin, col: Lw.col, pos: [-W / 2, L0, 0], ry: Math.PI / 2 } };
    RS.fdep = RS.fdepL = 0;
    ['B', 'L'].forEach(function (pk) {
      var wl = WALLS[pk], wg = new T.Group(); wg.position.fromArray(wl.pos); wg.rotation.y = wl.ry;
      var ops = opens.filter(function (o) { return o.wall === pk; }).map(function (o) { return { o: o, r: openRect(o, Hh, wl.len, pk) }; }), holes = ops.map(function (q) { return q.r; });
      var bm = baseWallMat(wl.fin, wl.col), wq = rectMinus([-wl.len / 2, wl.len / 2, 0, Hh], holes).map(function (r) { return rq(r, 0, r[0] + wl.len / 2, r[2]); });
      var wm = shadowWall(new T.Mesh(quadGeo(wq), bm)); wm.userData.part = pk; wm.receiveShadow = true; wg.add(wm);
      var fw = featureWall(wl.fin, wl.len, Hh, wl.col, holes.map(function (h) { return [h[0] - .08, h[1] + .08, h[2], h[3] + .08]; })), fd = fw.children.length ? .03 : 0;
      fw.traverse(function (m) { m.userData.part = pk; }); wg.add(fw);
      if (pk === 'B') RS.fdep = fd; else RS.fdepL = fd;
      var sk = rectMinus([-wl.len / 2, wl.len / 2, 0, .018], holes).map(function (r) { return rq(r, fd + .002); });   // shadow-gap skirting
      if (sk.length) { var skm = new T.Mesh(quadGeo(sk), gapM); skm.userData.noPick = true; wg.add(skm); }
      ops.forEach(function (q) { var og = openObj(q.o, q.r, Hh, fd, bm, sty); og.userData.openId = q.o.id; og.userData.part = pk; og.userData.s = (q.r[0] + q.r[1]) / 2; wg.add(og); if (q.o.t === 'win' && !sunAt) sunAt = { wg: wg, s: (q.r[0] + q.r[1]) / 2, y: (q.r[2] + q.r[3]) / 2 }; });
      g.add(wg);
    });
    // matahari lembut lewat jendela pertama (bayangan bukaan di lantai); tanpa jendela: cahaya redup dari sisi terbuka
    var sun = new T.DirectionalLight(col('#ffe9cf'), (C.sun == null ? .85 : C.sun) * (sunAt ? 1 : .45));
    if (sunAt) {
      g.updateMatrixWorld(true);
      var wc = new T.Vector3(sunAt.s, sunAt.y, 0).applyMatrix4(sunAt.wg.matrixWorld), outW = new T.Vector3(0, 0, -1).applyQuaternion(sunAt.wg.quaternion), tan = new T.Vector3(1, 0, 0).applyQuaternion(sunAt.wg.quaternion);
      sun.position.copy(wc).addScaledVector(outW, 4).addScaledVector(tan, -1.2); sun.position.y = L0 + Hh + 1.6;
      sun.target.position.copy(wc).addScaledVector(outW, -2.2).addScaledVector(tan, -.4); sun.target.position.y = L0;
    } else { sun.position.set(W / 2 + 3, L0 + Hh + 3, D / 2 + 3); sun.target.position.set(0, L0, 0); }
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); var sc = sun.shadow.camera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = .5; sc.far = 16; sun.shadow.bias = -.0005; sun.shadow.normalBias = .02;
    g.add(sun, sun.target);
    // plafon + drop ceiling keliling (cove) + cahaya LED tersembunyi & cahaya membasuh tembok
    var cmat = baseWallMat('limewash', C.ceil.fin === 'wood' ? '#a07a55' : (C.ceil.col || '#f2ede5'));
    var ce = part(new T.Mesh(meterUV(new T.PlaneGeometry(W - .9, D - .9), W - .9, D - .9), C.ceil.fin === 'wood' ? texMat('room-wall-walnut', { rough: .5 }) : cmat), 'C'); ce.rotation.x = Math.PI / 2; ce.position.set(.0, L0 + Hh, 0);
    var sof = function (x, z, sw, sd) { var m = part(new T.Mesh(new T.PlaneGeometry(sw, sd), cmat), 'C'); m.rotation.x = Math.PI / 2; m.position.set(x, L0 + Hh - .16, z); };
    sof(0, -D / 2 + .225, W, .45); sof(0, D / 2 - .225, W, .45); sof(-W / 2 + .225, 0, .45, D - .9); sof(W / 2 - .225, 0, .45, D - .9);
    if (cove) {
      var led = new T.MeshBasicMaterial({ color: col(cove), toneMapped: false });
      [[0, -D / 2 + .45, W - .9, .012], [-W / 2 + .45, 0, .012, D - .9]].forEach(function (s) { var m = new T.Mesh(new T.BoxGeometry(s[2], .012, s[3]), led); m.position.set(s[0], L0 + Hh - .1, s[1]); m.userData.noPick = true; g.add(m); });
      var wash = function (len, x, z, ry) { var m = new T.Mesh(new T.PlaneGeometry(len, 1.6), new T.MeshBasicMaterial({ map: glowTex(), color: col(cove), transparent: true, opacity: C.coveK || .22, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.set(x, L0 + Hh - .16 - .8, z); m.rotation.y = ry; m.userData.noPick = true; g.add(m); };
      wash(W, 0, -D / 2 + .035, 0); wash(D, -W / 2 + .035, 0, Math.PI / 2);
      var amb = new T.PointLight(col(cove), C.coveL || .35, Math.max(W, D) * 1.4, 1.6); amb.position.set(0, L0 + Hh - .25, -D / 4); g.add(amb);
    }
    (C.objs || []).forEach(function (o) { var og = shellObj(o); og.userData.oid = o.oid; og.userData.part = o.part; og.userData.k = o.k; shellPose(og, o); g.add(og); });
    g.visible = RS.on && st.kind === 'room'; scene.add(g); RS.g = g;
  }
  // pasang / ganti ruangan (null = tanpa ruangan). Furnitur ruang tidak lagi dipusatkan bila ada ruangan.
  XW.roomShell = function (cfg) { RS.cfg = cfg ? JSON.parse(JSON.stringify(cfg)) : null; RS.on = !!cfg; shellBuild(); if (ROOM.g && st.kind === 'room') { roomCenter(); frameItem(ROOM.g.userData.bounds, .9); } };
  function shellAt(x, y) {
    if (st.kind !== 'room' || !RS.g || !RS.g.visible) return null;
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObject(RS.g, true);
    for (var i = 0; i < hits.length; i++) {
      if (hits[i].object.userData.noPick) continue;
      for (var q = hits[i].object; q && q !== RS.g; q = q.parent) {
        if (q.userData.openId) return { kind: 'open', id: q.userData.openId, part: q.userData.part, point: hits[i].point, w: q };
        if (q.userData.oid) return { kind: 'obj', oid: q.userData.oid, part: q.userData.part, point: hits[i].point, w: q };
        if (q.userData.part) return { kind: 'part', part: q.userData.part, point: hits[i].point };
      }
    }
    return null;
  }
  function shellUV(part, p) { return part === 'B' ? [p.x, p.y - LIFT] : part === 'L' ? [p.z, p.y - LIFT] : [p.x, p.z]; }
  function shellPlane(part) {
    var C = RS.cfg;
    return part === 'B' ? new T.Plane(new T.Vector3(0, 0, 1), C.d / 2) : part === 'L' ? new T.Plane(new T.Vector3(1, 0, 0), C.w / 2) : part === 'C' ? new T.Plane(new T.Vector3(0, -1, 0), LIFT + C.h) : new T.Plane(new T.Vector3(0, 1, 0), -LIFT);
  }
  // furnitur ruang: tanpa ruangan → tata letak dipusatkan; dengan ruangan → koordinat ruangan apa adanya
  function roomCenter() {
    var g = ROOM.g; if (!g) return;
    var box = new T.Box3(); g.children.forEach(function (o) { if (o.userData.rid) box.expandByObject(o); });
    if (RS.on) { g.position.set(0, 0, 0); g.userData.bounds = { w: RS.cfg.w, h: RS.cfg.h * .62, d: RS.cfg.d }; return; }
    var sz = box.isEmpty() ? new T.Vector3(1, 1, 1) : box.getSize(new T.Vector3());
    if (!box.isEmpty()) { var cc = box.getCenter(new T.Vector3()).sub(g.position); g.position.set(-cc.x, 0, -cc.z); }
    g.userData.bounds = { w: Math.max(sz.x, 1), h: Math.max(sz.y, .5), d: Math.max(sz.z, 1) };
  }
  /* snap furnitur ruang: grid 10 cm, punggung / sisi rapat ke tembok, tepi sejajar furnitur lain (Alt = bebas) */
  var SNAP = { lines: null };
  function snapPrep(wr) {
    var g = ROOM.g, b = new T.Box3().setFromObject(wr), gp = g.position, others = [];
    g.children.forEach(function (o) { if (o.userData.rid && o !== wr && !o.userData.acc) { var ob = new T.Box3().setFromObject(o); others.push({ x0: ob.min.x - gp.x, x1: ob.max.x - gp.x, z0: ob.min.z - gp.z, z1: ob.max.z - gp.z }); } });
    return { L: wr.position.x - (b.min.x - gp.x), R: (b.max.x - gp.x) - wr.position.x, B: wr.position.z - (b.min.z - gp.z), F: (b.max.z - gp.z) - wr.position.z, others: others };
  }
  function snapAt(d, x, z, free) {
    var gx = null, gz = null;
    if (free) return { x: x, z: z, gx: gx, gz: gz };
    x = Math.round(x * 10) / 10; z = Math.round(z * 10) / 10;
    var best = function (pairs, cur) { var m = null; pairs.forEach(function (p) { var dd = p[1] - p[0]; if (Math.abs(dd) < .07 && (!m || Math.abs(dd) < Math.abs(m.d))) m = { d: dd, at: p[1] }; }); return m; };
    var sx = best([].concat.apply([], d.others.map(function (o) { return [[x - d.L, o.x0], [x - d.L, o.x1], [x + d.R, o.x0], [x + d.R, o.x1]]; })));
    if (sx) { x += sx.d; gx = sx.at; }
    var sz = best([].concat.apply([], d.others.map(function (o) { return [[z - d.B, o.z0], [z - d.B, o.z1], [z + d.F, o.z0], [z + d.F, o.z1]]; })));
    if (sz) { z += sz.d; gz = sz.at; }
    if (RS.on) {
      var Wd = RS.cfg.w, Dd = RS.cfg.d;
      if (Math.abs((z - d.B) + Dd / 2) < .18) { z = -Dd / 2 + d.B; gz = -Dd / 2; }
      if (Math.abs((x - d.L) + Wd / 2) < .18) { x = -Wd / 2 + d.L; gx = -Wd / 2; }
      x = clamp(x, -Wd / 2 + d.L, Wd / 2 - d.R); z = clamp(z, -Dd / 2 + d.B, Dd / 2 - d.F);
    }
    return { x: x, z: z, gx: gx, gz: gz };
  }
  function snapGuides(gx, gz) {
    if (!SNAP.lines) {
      var m = new T.LineBasicMaterial({ color: col('#dcc59c'), transparent: true, opacity: .9 });
      SNAP.lines = [0, 1].map(function () { var l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), m); l.userData.noPick = true; l.renderOrder = 4; return l; });
    }
    SNAP.lines.forEach(function (l) { if (ROOM.g && l.parent !== ROOM.g) ROOM.g.add(l); });
    var y = LIFT + .006, S = 8, p0 = SNAP.lines[0].geometry.attributes.position, p1 = SNAP.lines[1].geometry.attributes.position;
    SNAP.lines[0].visible = gx != null; if (gx != null) { p0.setXYZ(0, gx, y, -S); p0.setXYZ(1, gx, y, S); p0.needsUpdate = true; }
    SNAP.lines[1].visible = gz != null; if (gz != null) { p1.setXYZ(0, -S, y, gz); p1.setXYZ(1, S, y, gz); p1.needsUpdate = true; }
  }
  /* ---------------------------------------------------------------- RUANG: beberapa furnitur sekaligus di panggung
     entries = [{ rid, kind: custom|model|photo, cfg | url + p | photo + p, x, z, ry }]
     Geser furnitur di lantai untuk memindahkan (XW.onRoomMove(rid, x, z)). */
  var ROOM = { g: null, drag: null, my: 0 };
  function roomPiece(e) {
    if (e.kind === 'custom' && !window.XMAKER && window.XNeedMaker) return window.XNeedMaker().then(function () { return roomPiece(e); });
    if (e.kind === 'custom' && window.XMAKER) {
      if (!customKit) customKit = { T: T, rbox: rbox, col: col };
      var b = window.XMAKER.build(e.cfg, customKit);
      (b.motions || []).forEach(function (m) { m.apply(0); });
      var bx = new T.Box3().setFromObject(b.group), c = bx.getCenter(new T.Vector3());
      b.group.position.set(-c.x, LIFT - bx.min.y, -c.z);
      var g0 = new T.Group(); g0.add(b.group); g0.userData.dispose = b.dispose;
      return Promise.resolve(g0);
    }
    if (e.kind === 'model') return getModel(e.url).then(function (s) { var g = makeModel(s, e.p || {}); if (e.ai) g.traverse(function (m) { if (m.isMesh && m.material) m.material.side = T.DoubleSide; });   /* model AI: normal kadang terbalik */ if (e.flip) g.scale.x = -1; if (e.hex) tintModel(g, e.hex, 0, undefined, e.skin); return g; });
    if (e.kind === 'acc') { var ap = accPiece(e.k); return ap.userData.ready.then(function () { return ap; }); }
    if (e.kind === 'photo') return getRaw(e.url).then(function (r) { var s = photoSize(r); return makeBillboard(r.tex, s[0], s[1], true); });
    return Promise.resolve(null);
  }
  XW.showRoom = function (entries) {
    var my = ++req;
    return Promise.all((entries || []).map(function (e) { return roomPiece(e).catch(function () { return null; }); })).then(function (parts) {
      if (my !== req) { parts.forEach(function (p) { if (p && p.userData.dispose) p.userData.dispose(); }); return; }
      var g = new T.Group(), box = new T.Box3();
      parts.forEach(function (p, i) {
        if (!p) return;
        var e = entries[i], wrap = new T.Group();
        wrap.add(p); wrap.position.set(e.x || 0, e.kind === 'acc' ? (e.y != null ? e.y : LIFT) : 0, e.z || 0); wrap.rotation.y = (e.ry || 0) * Math.PI / 180;
        wrapTag(wrap, e, p); g.add(wrap);
      });
      g.updateMatrixWorld(true);
      g.userData = { room: true }; ROOM.g = g; roomCenter();   // tanpa ruangan: dipusatkan · dengan ruangan: koordinat ruangan
      g.userData.dispose = function () { scene.remove(g); g.children.forEach(function (wr) { wr.traverse(function (o) { if (o.userData.dispose && o !== wr) o.userData.dispose(); }); }); };
      g.visible = false; scene.add(g); ROOM.g = g;
      present('room', g);
    });
  };
  /* tempat kosong di lantai untuk furnitur baru: tidak menimpa furnitur lain (jarak 8 cm), di dalam ruangan,
     sedekat mungkin ke tengah ruang (ada ruangan: agak ke belakang). Hasil = posisi pivot (x, z). */
  // penanda di bungkus furnitur ruang: rid, aksesoris (acc / k / flat), kategori produk
  function wrapTag(wrap, e, p) { wrap.userData.rid = e.rid; wrap.userData.acc = e.kind === 'acc'; wrap.userData.k = e.k || ''; wrap.userData.flat = !!(p && p.userData.flat); wrap.userData.cat = e.p ? e.p.cat || '' : e.kind === 'custom' ? 'seats' : ''; wrap.userData.on = e.on || ''; }
  var onFloor = function (o) { return !o.userData.acc || (!o.userData.flat && o.position.y < LIFT + .05); };   // karpet & barang di atas furnitur bukan penghalang lantai
  function roomFree(wr) {
    var g = ROOM.g, gp = g.position, M = .08, others = [], ry0 = wr.rotation.y;
    var boxOf = function (o) { var ob = new T.Box3().setFromObject(o); others.push([ob.min.x - gp.x - M, ob.max.x - gp.x + M, ob.min.z - gp.z - M, ob.max.z - gp.z + M]); };
    g.children.forEach(function (o) { if (o.userData.rid && o !== wr && onFloor(o)) boxOf(o); });
    if (RS.on && RS.g) RS.g.children.forEach(function (o) { if (o.userData.oid && (o.userData.part === 'F' || /fireplace/.test(o.userData.k || ''))) boxOf(o); });   // perapian, pot, lampu lantai ruangan
    var b0 = new T.Box3().setFromObject(wr), tall = RS.on && b0.max.y - b0.min.y > 1.1;
    // lemari / barang tinggi: punggung ke tembok belakang → diputar ke tembok kiri → bebas
    var tries = tall ? [[0, 'B'], [Math.PI / 2, 'L'], [0, '']] : [[0, '']];
    for (var t = 0; t < tries.length; t++) {
      wr.rotation.y = ry0 + tries[t][0]; wr.updateMatrixWorld(true);
      var b = new T.Box3().setFromObject(wr), hw = (b.max.x - b.min.x) / 2, hd = (b.max.z - b.min.z) / 2;
      if (b.isEmpty()) break;   // model belum termuat: posisi apa adanya
      var ox = wr.position.x - ((b.min.x + b.max.x) / 2 - gp.x), oz = wr.position.z - ((b.min.z + b.max.z) / 2 - gp.z);
      var X = RS.on ? RS.cfg.w / 2 - hw - .02 : 6, Z = RS.on ? RS.cfg.d / 2 - hd - .02 : 6, px = RS.on ? 0 : -gp.x, pz = RS.on ? (tall ? -Z : -.3) : -gp.z, best = null, side = tries[t][1];
      for (var x = -X; x <= X + 1e-6; x += .1) for (var z = -Z; z <= Z + 1e-6; z += .1) {
        if (side === 'L' && x > -X + 1e-6) continue; if (side === 'B' && z > -Z + 1e-6) continue;
        if (others.some(function (o) { return x + hw > o[0] && x - hw < o[1] && z + hd > o[2] && z - hd < o[3]; })) continue;
        var sc = (x - px) * (x - px) + (z - pz) * (z - pz) * 1.3;
        if (!best || sc < best.s) best = { s: sc, x: x, z: z };
      }
      if (best) return { x: +(best.x + ox).toFixed(2), z: +(best.z + oz).toFixed(2), ry: Math.round(wr.rotation.y * 180 / Math.PI) };
    }
    wr.rotation.y = ry0; return { x: wr.position.x, z: wr.position.z, ry: Math.round(ry0 * 180 / Math.PI) };
  }
  /* aksesoris baru: cari permukaan yang cocok — TV → kabinet / meja lebar & rendah, lampu → meja samping / nakas,
     bantal & selimut → sofa / ranjang, karpet → tengah kelompok duduk, lainnya → meja kopi lalu kabinet. Tidak menimpa aksesoris lain. */
  var ACC_SURF = { tv: 'wide', lamp: 'small', cushion: 'seat', throw: 'seat', rug: 'rug', rugr: 'rug', olive: 'floor' };
  function surfTop(o, x, z) {   // tinggi permukaan teratas o di titik ruang (x, z)
    var gp = ROOM.g.position, rc = new T.Raycaster(new T.Vector3(x + gp.x, 6, z + gp.z), new T.Vector3(0, -1, 0));
    var h = rc.intersectObject(o, true).filter(function (q) { return !q.object.userData.noPick && q.object.isMesh; })[0];
    return h ? h.point.y - gp.y : null;   // relatif terhadap grup ruang (grup bisa sedang beranimasi naik)
  }
  function localSize(o) { var r = o.rotation.y; o.rotation.y = 0; o.updateMatrixWorld(true); var b = new T.Box3().setFromObject(o); o.rotation.y = r; o.updateMatrixWorld(true); return { w: b.max.x - b.min.x, d: b.max.z - b.min.z }; }
  function accFree(wr) {
    var k = wr.userData.k, mode = ACC_SURF[k] || 'top', g = ROOM.g, gp = g.position;
    var bw = new T.Box3().setFromObject(wr), aw = bw.isEmpty() ? .1 : (bw.max.x - bw.min.x) / 2, ad = bw.isEmpty() ? .1 : (bw.max.z - bw.min.z) / 2;
    if (mode === 'rug') {
      var c = new T.Vector3(), n = 0;
      g.children.forEach(function (o) { if (o.userData.rid && !o.userData.acc && /seats|tables/.test(o.userData.cat)) { c.add(o.position); n++; } });
      if (n) c.divideScalar(n); else c.set(RS.on ? 0 : -gp.x, 0, RS.on ? -.3 : -gp.z);
      return { x: +c.x.toFixed(2), z: +c.z.toFixed(2), y: LIFT };
    }
    var floor = function () { var f0 = roomFree(wr); return { x: f0.x, z: f0.z, y: LIFT, ry: f0.ry }; };
    if (mode === 'floor') return floor();
    var taken = g.children.filter(function (o) { return o.userData.acc && o !== wr && !o.userData.flat; }).map(function (o) { return new T.Box3().setFromObject(o); });
    var free = function (x, z) { return !taken.some(function (r) { return x + aw > r.min.x - gp.x && x - aw < r.max.x - gp.x && z + ad > r.min.z - gp.z && z - ad < r.max.z - gp.z; }); };
    var surfs = [];
    g.children.forEach(function (o) {
      if (!o.userData.rid || o.userData.acc || o === wr) return;
      if (wr.userData.on && o.userData.rid !== wr.userData.on) return;
      var b = new T.Box3().setFromObject(o), cat = o.userData.cat, top = b.max.y - gp.y, ww = b.max.x - b.min.x, dd = b.max.z - b.min.z, sc;
      if (wr.userData.on && (cat === 'seats' || cat === 'bedframe') && mode !== 'seat') mode = 'seat';
      if (mode === 'seat') { if (cat !== 'seats' && cat !== 'bedframe') return; sc = cat === 'seats' ? 0 : 1; }
      else if (wr.userData.on) sc = 0;
      else {
        if (!(cat === 'tables' || cat === 'cabinet') || top < .25 || top > 1.3 || ww < aw * 2 + .04 || dd < ad * 2 + .04) return;
        sc = mode === 'wide' ? -Math.max(ww, dd) + (top > .95 ? 3 : 0) + (cat === 'cabinet' ? -.5 : 0) : mode === 'small' ? ww * dd + (top < .4 ? 2 : 0) : (top < .56 ? 0 : 1) + ww * dd * .05;
      }
      surfs.push({ o: o, b: b, sc: sc });
    });
    surfs.sort(function (a, b) { return a.sc - b.sc; });
    for (var i = 0; i < surfs.length; i++) {
      var s = surfs[i], o = s.o, b = s.b, best = null, deg = Math.round(o.rotation.y * 180 / Math.PI);
      if (mode === 'seat') {   // bantal: ujung kiri / kanan dudukan, dekat sandaran; mengikuti arah sofa
        var ls = localSize(o), cs = Math.cos(o.rotation.y), sn = Math.sin(o.rotation.y);
        var spots = [[-ls.w / 2 + .42, -ls.d * .12], [ls.w / 2 - .42, -ls.d * .12], [-ls.w / 2 + .95, -ls.d * .12], [ls.w / 2 - .95, -ls.d * .12], [0, -ls.d * .12]];
        for (var q = 0; q < spots.length && !best; q++) {
          var lx = spots[q][0], lz = spots[q][1], x = o.position.x + lx * cs + lz * sn, z = o.position.z - lx * sn + lz * cs;
          if (!free(x, z)) continue;
          var y = surfTop(o, x, z); if (y != null && y < LIFT + .8) best = { x: x, z: z, y: y };
        }
      } else {
        var cx = (b.min.x + b.max.x) / 2 - gp.x, cz = (b.min.z + b.max.z) / 2 - gp.z, X0 = b.min.x - gp.x + aw + .03, X1 = b.max.x - gp.x - aw - .03, Z0 = b.min.z - gp.z + ad + .03, Z1 = b.max.z - gp.z - ad - .03;
        var cand = [];   // titik bebas, dari tengah permukaan ke luar; raycast dibatasi (model ber-poligon tinggi)
        for (var x2 = X0; x2 <= X1 + 1e-6; x2 += .05) for (var z2 = Z0; z2 <= Z1 + 1e-6; z2 += .05) if (free(x2, z2)) cand.push([x2, z2, (x2 - cx) * (x2 - cx) + (z2 - cz) * (z2 - cz)]);
        cand.sort(function (p1, p2) { return p1[2] - p2[2]; });
        for (var c2 = 0; c2 < cand.length && c2 < 40 && !best; c2++) {
          var y2 = surfTop(o, cand[c2][0], cand[c2][1]); if (y2 == null || y2 < b.max.y - gp.y - (wr.userData.on ? .2 : .04) || y2 < LIFT + .2) continue;   // bidang atas yang rata (meja susun: bidang mana saja yang tinggi)
          best = { x: cand[c2][0], z: cand[c2][1], y: y2 };
        }
      }
      if (best) return { x: +best.x.toFixed(3), z: +best.z.toFixed(3), y: +best.y.toFixed(3), ry: deg };
    }
    if (wr.userData.on) { wr.userData.on = ''; return accFree(wr); }   // furnitur tujuan penuh → permukaan lain
    return floor();
  }
  // titik taruh aksesoris di bawah kursor: bidang atas furnitur / aksesoris lain (normal menghadap atas), atau lantai
  var _n = new T.Vector3();
  function accDropAt(x, y, wr) {
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
    var gp = ROOM.g.position, p = null;
    if (!wr.userData.flat) {
      var objs = ROOM.g.children.filter(function (o) { return o.userData.rid && o !== wr && !o.userData.flat; });
      var hits = ray.intersectObjects(objs, true);
      for (var i = 0; i < hits.length; i++) {
        var h = hits[i]; if (h.object.userData.noPick || !h.face) continue;
        _n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
        if (_n.y > .65) { p = { x: h.point.x - gp.x, z: h.point.z - gp.z, y: h.point.y - gp.y }; break; }
        break;   // sisi tegak furnitur: jangan menembus ke lantai di baliknya
      }
      if (!p && hits.length) return null;
    }
    if (!p) { var fp = floorAt(x, y); if (!fp) return null; p = { x: fp.x - gp.x, z: fp.z - gp.z, y: LIFT }; }
    if (RS.on) { p.x = clamp(p.x, -RS.cfg.w / 2 + .05, RS.cfg.w / 2 - .05); p.z = clamp(p.z, -RS.cfg.d / 2 + .05, RS.cfg.d / 2 - .05); }
    return p;
  }
  /* furnitur yang menghalangi pintu (area 1 m di depan bukaan) digeser di sepanjang tembok, atau menjauh dari tembok;
     tetap di dalam ruangan & tidak menimpa furnitur lain. Dipakai setelah preset dipasang. */
  XW.roomTidy = function () {
    if (!ROOM.g || !RS.on) return [];
    var C = RS.cfg, Wd = C.w, Dd = C.d, zones = [];
    (C.opens || []).forEach(function (o) {
      if (o.t !== 'door') return;
      var r = openRect(o, C.h, o.wall === 'B' ? Wd : Dd, o.wall);
      if (o.wall === 'B') zones.push({ b: [r[0] - .1, r[1] + .1, -Dd / 2, -Dd / 2 + 1], ax: 'x', away: [0, 1] });
      else zones.push({ b: [-Wd / 2, -Wd / 2 + 1, -r[1] - .1, -r[0] + .1], ax: 'z', away: [1, 0] });
    });
    if (!zones.length) return [];
    var items = ROOM.g.children.filter(function (o) { return o.userData.rid && !o.userData.acc; }), mv = [];
    var boxOf = function (o) { var b = new T.Box3().setFromObject(o); return [b.min.x, b.max.x, b.min.z, b.max.z]; };
    var hit = function (b, c, m) { return b[0] < c[1] - m && b[1] > c[0] + m && b[2] < c[3] - m && b[3] > c[2] + m; };
    items.forEach(function (o) {
      var b = boxOf(o), hz = zones.filter(function (z) { return hit(b, z.b, 0); }); if (!hz.length) return;
      var z0 = hz[0], tries = [], best = null;
      for (var s = .1; s <= 3.01; s += .1) tries.push(z0.ax === 'x' ? [-s, 0] : [0, -s], z0.ax === 'x' ? [s, 0] : [0, s], [z0.away[0] * s, z0.away[1] * s]);
      for (var i = 0; i < tries.length && !best; i++) {
        var d = tries[i], nb = [b[0] + d[0], b[1] + d[0], b[2] + d[1], b[3] + d[1]];
        if (nb[0] < -Wd / 2 - .01 || nb[1] > Wd / 2 + .01 || nb[2] < -Dd / 2 - .01 || nb[3] > Dd / 2 + .01) continue;
        if (zones.some(function (z) { return hit(nb, z.b, 0); }) || items.some(function (q) { return q !== o && hit(nb, boxOf(q), .02); })) continue;
        best = d;
      }
      if (!best) return;
      o.position.x += best[0]; o.position.z += best[1]; o.updateMatrixWorld(true);
      mv.push({ rid: o.userData.rid, x: +o.position.x.toFixed(3), z: +o.position.z.toFixed(3) });
    });
    if (mv.length && XW.onRoomMoves) XW.onRoomMoves(mv, true);
    return mv;
  };
  // tambah satu furnitur tanpa memuat ulang ruang (kamera tetap). auto → dicarikan tempat kosong. false = panggung bukan ruang
  XW.roomAppend = function (e, auto) {
    if (st.kind !== 'room' || !ROOM.g) return Promise.resolve(false);
    var g = ROOM.g;
    return roomPiece(e).then(function (p) {
      if (!p || ROOM.g !== g) { if (p && p.userData.dispose) p.userData.dispose(); return false; }
      var wrap = new T.Group(); wrap.add(p); wrapTag(wrap, e, p);
      wrap.position.set(e.x || 0, e.kind === 'acc' ? (e.y != null ? e.y : LIFT) : 0, e.z || 0); wrap.rotation.y = (e.ry || 0) * Math.PI / 180;
      g.add(wrap); g.updateMatrixWorld(true);
      if (auto) {
        var s = e.kind === 'acc' ? accFree(wrap) : roomFree(wrap);
        wrap.position.x = s.x; wrap.position.z = s.z; if (s.y != null) wrap.position.y = s.y; if (s.ry != null) wrap.rotation.y = s.ry * Math.PI / 180;
        if (XW.onRoomMove) XW.onRoomMove(e.rid, s.x, s.z, true, s.ry, s.y);
      }
      wrap.scale.setScalar(.01); tw(wrap.scale, { x: 1, y: 1, z: 1, duration: .7, ease: 'back.out(1.3)' });
      return true;
    }, function () { return false; });
  };
  XW.roomRemove = function (rid) {
    if (!ROOM.g) return false;
    var wr = ROOM.g.children.filter(function (o) { return o.userData.rid === rid; })[0]; if (!wr) return false;
    tw(wr.scale, { x: .01, y: .01, z: .01, duration: .35, ease: 'power2.in', onComplete: function () { ROOM.g.remove(wr); wr.traverse(function (o) { if (o.userData.dispose && o !== wr) o.userData.dispose(); }); } });
    return true;
  };
  XW.roomSet = function (rid, o) {
    if (!ROOM.g) return;
    ROOM.g.children.forEach(function (wr) { if (wr.userData.rid !== rid) return; if (o.ry != null) tw(wr.rotation, { y: o.ry * Math.PI / 180, duration: .6, ease: 'power2.inOut' }); if (o.x != null) wr.position.x = o.x; if (o.z != null) wr.position.z = o.z; });
  };
  // posisi layar tiap furnitur ruang (uji otomatis, label)
  XW.roomInfo = function () {
    if (st.kind !== 'room' || !ROOM.g) return [];
    return ROOM.g.children.filter(function (o) { return o.userData.rid; }).map(function (o) { var v = new T.Vector3(); o.getWorldPosition(v); v.y = LIFT + .35; v.project(camera); return { rid: o.userData.rid, sx: (v.x + 1) / 2 * W, sy: (1 - v.y) / 2 * H, ry: Math.round(o.rotation.y * 180 / Math.PI) }; });
  };
  XW.viewPan = function () { return { x: +st.px.toFixed(3), y: +st.py.toFixed(3) }; };
  function roomAt(x, y) {
    if (st.kind !== 'room' || !ROOM.g) return null;
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObject(ROOM.g, true);
    for (var i = 0; i < hits.length; i++) { if (hits[i].object.userData.noPick) continue; for (var o = hits[i].object; o; o = o.parent) if (o.userData.rid) return o; }
    return null;
  }
  var floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function floorAt(x, y) { ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera); var p = new T.Vector3(); return ray.ray.intersectPlane(floorPlane, p) ? p : null; }
  /* ---------------------------------------------------------------- KONFIGURASI CUBIX: modul GLB disusun bebas di grid
     mods = [{ uid, url, cat, type, x, z, r (0–3 × 90°, r=1: depan menghadap +X), flip (cermin, AC kiri/kanan), auto }]
     Ketuk modul = pilih (XW.onCfgPick(uid | null)); geser = pindah, menempel ke grid 0,32 m & tidak boleh
     menimpa modul lain (XW.onCfgMove(uid, x, z)). auto: modul baru dicarikan tempat kosong terdekat. */
  var CFG = { g: null, drag: null, sel: null, mark: null, hex: null }, CFG_GRID = .32;
  function cfgFoot(wr) { var b = wr.userData.b, odd = wr.userData.r % 2; return { w: odd ? b.d : b.w, d: odd ? b.w : b.d }; }
  function cfgHits(wr, x, z) {
    var f = cfgFoot(wr);
    return CFG.g.children.some(function (o) {
      if (o === wr || !o.userData.uid) return false;
      var g = cfgFoot(o); return Math.abs(o.position.x - x) < (f.w + g.w) / 2 - .02 && Math.abs(o.position.z - z) < (f.d + g.d) / 2 - .02;
    });
  }
  function cfgSnap(wr, x, z) { var f = cfgFoot(wr), G = CFG_GRID; return [Math.round((x - f.w / 2) / G) * G + f.w / 2, Math.round((z - f.d / 2) / G) * G + f.d / 2]; }
  function cfgFree(wr, x, z) {   // titik kosong terdekat (spiral grid)
    var p = cfgSnap(wr, x, z);
    for (var ring = 0; ring < 14; ring++) for (var i = -ring; i <= ring; i++) for (var j = -ring; j <= ring; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
      var tx = p[0] + i * CFG_GRID, tz = p[1] + j * CFG_GRID; if (!cfgHits(wr, tx, tz)) return [tx, tz];
    }
    return p;
  }
  function cfgPiece(m) {
    return getModel(m.url).then(function (s) {
      var inner = makeModel(s, { cat: m.cat || 'seats', type: m.type || '' }), wr = new T.Group();
      wr.add(inner); wr.userData = { uid: m.uid, url: m.url, b: inner.userData.bounds, r: 0, inner: inner };
      return wr;
    });
  }
  function cfgPose(wr, m) {
    wr.userData.r = (((m.r || 0) % 4) + 4) % 4;
    wr.userData.inner.scale.x = m.flip ? -1 : 1;
    wr.rotation.y = wr.userData.r * Math.PI / 2;
    wr.position.set(m.x || 0, 0, m.z || 0);
  }
  function cfgBounds() {
    var box = new T.Box3();
    CFG.g.children.forEach(function (o) { if (o.userData.uid) box.expandByObject(o); });
    var sz = box.isEmpty() ? new T.Vector3(1.4, .8, 1) : box.getSize(new T.Vector3());
    return { w: Math.max(sz.x, 1.4), h: Math.max(sz.y, .8), d: Math.max(sz.z, 1), box: box };
  }
  function cfgMark() {
    var wr = CFG.g && CFG.sel && CFG.g.children.filter(function (o) { return o.userData.uid === CFG.sel; })[0];
    if (!CFG.mark) {
      var geo = new T.BufferGeometry().setFromPoints([new T.Vector3(-.5, 0, -.5), new T.Vector3(.5, 0, -.5), new T.Vector3(.5, 0, .5), new T.Vector3(-.5, 0, .5)]);
      CFG.mark = new T.LineLoop(geo, new T.LineBasicMaterial({ color: col('#dcc59c'), transparent: true, opacity: .9 }));
      CFG.mark.userData.noPick = true; CFG.mark.renderOrder = 3;
    }
    if (CFG.mark.parent !== CFG.g && CFG.g) CFG.g.add(CFG.mark);
    CFG.mark.visible = !!wr;
    if (!wr) return;
    var f = cfgFoot(wr); CFG.mark.scale.set(f.w + .06, 1, f.d + .06); CFG.mark.position.set(wr.position.x, LIFT + .006, wr.position.z);
  }
  function cfgTint() { if (CFG.g) CFG.g.children.forEach(function (o) { if (o.userData.inner) tintModel(o.userData.inner, CFG.hex, 0); }); }
  // bangun / perbarui susunan; modul yang sudah ada hanya digeser (tidak dimuat ulang) kecuali file-nya berubah (ganti kayu)
  XW.cfgSync = function (mods, hex, reframe) {
    var first = !CFG.g || st.kind !== 'cubixcfg' || item !== CFG.g, my = first ? ++req : req;
    if (first) {
      CFG.g = new T.Group(); CFG.g.userData = { bounds: { w: 1.4, h: .8, d: 1 }, cfg: true };
      var g0 = CFG.g; g0.userData.dispose = function () { scene.remove(g0); if (CFG.g === g0) CFG.g = null; };
      CFG.mark = null; CFG.sel = null;
    }
    var g = CFG.g; CFG.hex = hex || null;
    var want = {}; (mods || []).forEach(function (m) { want[m.uid] = m; });
    g.children.slice().forEach(function (o) { if (o.userData.uid && (!want[o.userData.uid] || want[o.userData.uid].url !== o.userData.url)) g.remove(o); });
    var have = {}; g.children.forEach(function (o) { if (o.userData.uid) have[o.userData.uid] = o; });
    var jobs = (mods || []).map(function (m) {
      if (have[m.uid]) { var hw = have[m.uid]; cfgPose(hw, m); if (cfgHits(hw, hw.position.x, hw.position.z)) { var fp0 = cfgFree(hw, hw.position.x, hw.position.z); hw.position.x = fp0[0]; hw.position.z = fp0[1]; if (XW.onCfgMove) XW.onCfgMove(m.uid, +fp0[0].toFixed(3), +fp0[1].toFixed(3), true); } return Promise.resolve(); }
      return cfgPiece(m).then(function (wr) {
        if (my !== req || CFG.g !== g) return;
        cfgPose(wr, m); g.add(wr);
        if (m.auto || cfgHits(wr, wr.position.x, wr.position.z)) { var p = cfgFree(wr, wr.position.x, wr.position.z); wr.position.x = p[0]; wr.position.z = p[1]; if (XW.onCfgMove) XW.onCfgMove(m.uid, +p[0].toFixed(3), +p[1].toFixed(3), true); }
      }, function () {});
    });
    return Promise.all(jobs).then(function () {
      if (my !== req || CFG.g !== g) return;
      cfgTint(); cfgMark();
      var b = cfgBounds(), c = b.box.isEmpty() ? new T.Vector3() : b.box.getCenter(new T.Vector3());
      g.userData.bounds = { w: b.w, h: b.h, d: b.d };
      if (first) { g.position.set(-c.x, 0, -c.z); g.visible = false; scene.add(g); present('cubixcfg', g); return; }
      if (reframe) { tw(g.position, { x: -c.x, z: -c.z, duration: .6, ease: 'power2.inOut' }); setPlinth(g.userData.bounds, true, .8); frameItem(g.userData.bounds, 1); }
    });
  };
  XW.cfgSelect = function (uid) { CFG.sel = uid || null; if (CFG.g) cfgMark(); };
  // posisi layar tiap modul (label di atas panggung, uji otomatis)
  XW.cfgInfo = function () {
    if (!CFG.g || st.kind !== 'cubixcfg') return [];
    return CFG.g.children.filter(function (o) { return o.userData.uid; }).map(function (o) {
      var v = new T.Vector3(); o.getWorldPosition(v); v.y = LIFT + .3; v.project(camera);
      var f = cfgFoot(o); return { uid: o.userData.uid, sx: (v.x + 1) / 2 * W, sy: (1 - v.y) / 2 * H, x: o.position.x, z: o.position.z, w: f.w, d: f.d };
    });
  };
  XW.cfgShot = function (px) { return XW.snapshot ? XW.snapshot(px || 220) : ''; };
  function cfgAt(x, y) {
    if (st.kind !== 'cubixcfg' || !CFG.g) return null;
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObject(CFG.g, true);
    for (var i = 0; i < hits.length; i++) { if (hits[i].object.userData.noPick || hits[i].object.userData.blob) continue; for (var o = hits[i].object; o; o = o.parent) if (o.userData.uid) return o; }
    return null;
  }
  XW.showCustom = function (cfg) {
    if (!window.XMAKER) { if (window.XNeedMaker) window.XNeedMaker().then(function () { if (window.XMAKER) XW.showCustom(cfg); }); return; }
    if (st.kind === 'custom' && item && item.userData.custom && item.userData.ckey === cfg.cat + '.' + cfg.sub) {   // ganti kategori / jenis: transisi produk (turun – naik), bukan morph
      req++;
      var big = buildCustom(item, cfg);
      setPlinth(item.userData.bounds, true, .6);
      if (big) frameItem(item.userData.bounds, .9);
      return;
    }
    var my = ++req, g = new T.Group(), spin = new T.Group();
    g.add(spin);
    var blob = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: O.blobTex, transparent: true, depthWrite: false, opacity: .4 }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = LIFT + .002; blob.userData.noPick = blob.userData.blob = true; g.add(blob);
    g.userData = { spin: spin, custom: true, blob: blob };
    g.userData.dispose = function () { if (item !== g) mphKill(true); scene.remove(g); if (g.userData.built) g.userData.built.dispose(); blob.geometry.dispose(); blob.material.dispose(); };
    buildCustom(g, cfg);
    if (my !== req) return;
    g.visible = false; scene.add(g);
    present('custom', g);
  };
  XW.canSpin = function () { return !!(item && item.userData.spin); };
  XW.showArt = function (url) {
    var my = ++req;
    return getRaw(url).then(function (r) {
      if (my !== req) return;
      var g = makeBillboard(r.tex, 1.5, 1.5 / r.aspect, true);
      g.visible = false; scene.add(g);
      g.userData.dispose = function () { scene.remove(g); };
      present('art', g);
    });
  };
  XW.showMap = function () { req++; if (item !== O.map) present('map', O.map); };
  /* ---------------------------------------------------------------- pencahayaan manual (Pengaturan › Pencahayaan › Manual)
     cfg = { ambient 0–2, lights: [{ type: spot|soft|point|sun, on, int 0–4, k 2200–7000 (Kelvin), az 0–360°, el 0–89°, dist m, shadow }] }
     Lampu preset (key/fill/rim) dimatikan; ambient mengatur cahaya langit & pantulan lingkungan. */
  var MAN = { on: false, objs: [], marks: null, showMarks: false };
  function kelvin(k) {
    var t = k / 100, r, g, b;
    if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
    else { r = 329.7 * Math.pow(t - 60, -.1332); g = 288.12 * Math.pow(t - 60, -.0755); b = 255; }
    var c = function (v) { return Math.max(0, Math.min(255, v)) / 255; };
    return new T.Color().setRGB(c(r), c(g), c(b)).convertSRGBToLinear();
  }
  function lightPos(l) {
    var a = l.az * Math.PI / 180, e = l.el * Math.PI / 180;
    return new T.Vector3(Math.sin(a) * Math.cos(e) * l.dist, Math.sin(e) * l.dist + .3, Math.cos(a) * Math.cos(e) * l.dist);
  }
  function clearManual() {
    MAN.objs.forEach(function (o) { scene.remove(o); if (o.target) scene.remove(o.target); if (o.shadow && o.shadow.map) o.shadow.map.dispose(); if (o.dispose) o.dispose(); });
    MAN.objs = [];
    if (MAN.marks) { scene.remove(MAN.marks); MAN.marks = null; }
  }
  var lightSig = function (cfg) { return cfg && cfg.lights ? JSON.stringify(cfg.lights.map(function (l) { return [l.type, !!l.on, !!l.shadow]; })) : ''; };
  XW.setLighting = function (cfg) {
    if (MAN.on && cfg && cfg.lights && lightSig(cfg) === MAN.sig) {
      var amb0 = cfg.ambient == null ? 1 : +cfg.ambient, j = 0;
      mood.hemi = .22 * amb0; mood.env = .42 * amb0;
      cfg.lights.forEach(function (l) { if (!l.on) return; var o = MAN.objs[j], mk = MAN.marks && MAN.marks.children[j * 2], ln = MAN.marks && MAN.marks.children[j * 2 + 1], p = lightPos(l), c = kelvin(l.k || 4000); j++; if (!o) return;
        o.position.copy(p); o.color.copy(c); o.intensity = +l.int * (l.type === 'point' ? 1.6 : l.type === 'soft' ? 1.3 : 1);
        if (mk) { mk.position.copy(p); mk.material.color.copy(c.clone().convertLinearToSRGB()); }
        if (ln) { ln.geometry.setFromPoints([p, new T.Vector3(0, .35, 0)]); } });
      return;
    }
    clearManual(); MAN.sig = lightSig(cfg);
    MAN.on = !!(cfg && cfg.lights);
    L.rim.intensity = MAN.on ? 0 : .3;
    if (!MAN.on) { setMood(moodName); return; }
    WBL.kT = 0; setWB(WBL.tint); if (item) item.traverse(function (o) { if (o.userData.mats) applyWB(o, .8); });   // C106: Manual = warna lampu (Kelvin) pilihan pemilik tetap → WB albedo lama, cahaya tidak dinetralkan
    var amb = cfg.ambient == null ? 1 : +cfg.ambient, shadows = 0;
    tw(mood, { key: 0, fill: 0, hemi: .22 * amb, env: .42 * amb, exp: 1, halo: .7, duration: .8, ease: 'power2.inOut' });
    MAN.marks = new T.Group(); MAN.marks.visible = MAN.showMarks; scene.add(MAN.marks);
    (cfg.lights || []).forEach(function (l) {
      if (!l.on) return;
      var c = kelvin(l.k || 4000), p = lightPos(l), o, I = +l.int;
      if (l.type === 'sun') o = new T.DirectionalLight(c, I);
      else if (l.type === 'point') o = new T.PointLight(c, I * 1.6, 0, 1);
      else o = new T.SpotLight(c, I * (l.type === 'soft' ? 1.3 : 1), 0, l.type === 'soft' ? 1.05 : .55, l.type === 'soft' ? 1 : .75, 1);
      o.position.copy(p);
      if (o.target) { o.target.position.set(0, .35, 0); scene.add(o.target); }
      if (l.shadow && shadows < 2 && o.shadow && XW.quality > 0) {
        shadows++; o.castShadow = true; o.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
        o.shadow.bias = -.0004; o.shadow.normalBias = .02;
        if (o.shadow.camera.isOrthographicCamera) { var s = 4; o.shadow.camera.left = -s; o.shadow.camera.right = s; o.shadow.camera.top = s; o.shadow.camera.bottom = -s; }
        o.shadow.camera.near = .5; o.shadow.camera.far = 20; o.shadow.radius = l.type === 'soft' ? 8 : 3;
      }
      scene.add(o); MAN.objs.push(o);
      // penanda posisi lampu (terlihat saat Pengaturan terbuka)
      var mk = new T.Mesh(new T.SphereGeometry(.07, 16, 12), new T.MeshBasicMaterial({ color: c.clone().convertLinearToSRGB(), toneMapped: false }));
      mk.position.copy(p); mk.userData.noPick = true; MAN.marks.add(mk);
      var ln = new T.Line(new T.BufferGeometry().setFromPoints([p, new T.Vector3(0, .35, 0)]), new T.LineBasicMaterial({ color: col('#c4a674'), transparent: true, opacity: .35 }));
      MAN.marks.add(ln);
    });
  };
  XW.lightMarkers = function (on) { MAN.showMarks = !!on; if (MAN.marks) MAN.marks.visible = MAN.showMarks; };
  XW.setMood = function (n) { if (MAN.on) XW.setLighting(null); setMood(n); };
  XW.craft = function (c, animate) { return applyCfg(c, animate !== false); };
  XW.mapFocus = function (i) {
    XW.mapFocusI = i;
    if (st.kind !== 'map') return;
    var b = beacons[i]; if (!b) return;
    animView({ tx: b.position.x + (i === 0 ? -1.2 : .8), ty: 0, tz: b.position.z + .1, dist: W / H < .9 ? 14 : 10, yaw: 0, pitch: W / H < .9 ? .95 : .72, fov: 32 }, 1.6);
  };
  XW.mapOverview = function () { XW.mapFocusI = null; if (st.kind === 'map') frameItem(null, 1.6); };
  XW.kind = function () { return st.kind; };
  XW._item = function () { return item; };
  XW._morph = function () { return MPH.last; };   // uji morph Customize (skrip)   // uji panggung (skrip)
  XW._debug = function () { return { view: Object.assign({}, view), inset: Object.assign({}, inset), cam: camera.position.toArray().map(function (v) { return +v.toFixed(2); }), W: W, H: H }; };
  XW.pause = function (v) { XW.paused = !!v; };
  // kualitas manual (mis. dari pengujian / pengaturan); lock = jangan turun otomatis
  XW.setLook = function (o) { o = o || {}; ['hdr', 'contact', 'ao'].forEach(function (k) { if (o[k] != null) LOOK[k] = !!o[k]; }); wbEnv(); setEnv(moodName); setQuality(XW.quality); return Object.assign({}, LOOK); };   // C106: wbEnv — HDRI t^1, Klasik t^1,25 / t^2
  XW.look = function () { return Object.assign({}, LOOK); };
  XW.setQuality = function (q, lock) { XW.qLock = !!lock; setQuality(q); };
  XW.info = function () { return { q: XW.quality, post: PP.on, ao: +PP.mix.toFixed(2), contact: CS.on, pr: renderer.getPixelRatio(), dtAvg: +dtAvg.toFixed(1), env: scene.environment && scene.environment.isTexture && envC[(MOODS[moodName] || {}).hdr + (MOODS[moodName] || {}).tint] === scene.environment ? moodName : 'room-env', calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; };
  // ukur biaya GPU per frame (ms): n frame digambar beruntun lalu dipaksa selesai (readPixels)
  XW.bench = function (n) {
    n = n || 40; var gl = renderer.getContext(), px = new Uint8Array(4);
    draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    var t0 = performance.now();
    for (var i = 0; i < n; i++) { updateContact(); draw(); }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return +((performance.now() - t0) / n).toFixed(2);
  };
  XW.state = st;
})();
