# Lampu prosedural dari foto + ukuran xionco.shop (Y2 VOID, Y3 AETHER) — seperti void_sky_b9.py tetapi satu pustaka.
# blender -b --factory-startup --python tools/glb/lamps.py -- <root situs> <id|all> [id...]
# Koordinat Blender: depan = −Y (glTF +Z), dinding/belakang = +Y, atas = +Z; meter.
#  • lampu dinding: titik paling belakang (y maks) = muka dinding (world.js stageLamp memasang dinding di sana)
#  • lampu gantung: kabel + kanopi di atas (stageLamp menggantung kanopi di plafon)
# Nama material menentukan pemancar di panggung (world.js: led|diffuser|lamp|light|bulb|kap|shade|acryl|opal|emit) —
# bagian yang tidak menyala JANGAN memakai kata itu. Semua material role 'baked' (tidak diwarnai / finishing ulang).
# C114 (14 Nov 2026, pemilik: "rombak semua lifestyle juga, agar menyerupai aslinya"): 21 lampu dibangun ulang dari SEMUA foto toko —
#  semua bagian ber-UV; kuningan = kuningan sikat (peta kekasaran/normal metal-brushed), hitam = cat bubuk bertekstur halus
#  (x-logam-metal-029), semen AE8 = batu berbintik, ujung kayu B83 = walnut pustaka, kristal S8 bergelembung, G2 gradasi hitam → emas;
#  bubutan (lathe) multi-material, loft profil membulat (tepi berbevel, sudut membulat), tidak ada potongan bergerigi.
import bpy, bmesh, sys, os, math, mathutils
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]
root, which = argv[0], argv[1:]
V = mathutils.Vector
TEXLIB = os.path.join(os.path.abspath(root), 'assets', 'library', 'textures')

def lin(h):
    h = h.lstrip('#'); s = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in s)

# ---------------------------------------------------------------- material
# tex: set = folder pustaka; rough = (rata-rata, kontras) peta kekasaran; n = kekuatan normal; alb = (hex, kontras) albedo pustaka diwarnai;
#      s = ukuran ubin UV (m); img = gambar buatan ('bubbles' / 'ombre')
BR_T = {'set': 'metal-brushed', 'rough': (.36, .15), 'n': .25, 's': .12}
BK_T = {'set': 'x-logam-metal-029', 'rough': (.62, .3), 'n': .2, 's': .14}
SPEC = {
    'brass': ('brushed brass', '#c9a063', 1, .3, None, BR_T), 'brass dark': ('brass dark', '#a07a45', 1, .38, None, BR_T),
    'brass polish': ('polished brass', '#d8ae62', 1, .12, None, None),
    'black': ('black powder coat', '#1c1c1c', 0, .55, None, BK_T), 'black gloss': ('black glossy enamel', '#141414', 0, .1, None, None),
    'black satin': ('black satin coat', '#1a1a1a', 0, .42, None, {'set': 'metal-brushed', 'rough': (.42, .6), 'n': .3, 's': .12}),
    'stone': ('black stone', '#2a2a29', 0, .85, None, None),
    'chrome': ('chrome', '#d8d8d8', 1, .1, None, None), 'cable': ('cable', '#202020', 0, .6, None, None), 'steel': ('steel wire', '#bdbdbd', 1, .35, None, None),
    'cord white': ('white cord', '#e4e1dc', 0, .6, None, None),
    'led': ('led strip', '#fff4e4', 0, .5, '#ffd9a8', None), 'opal': ('opal glass', '#f4efe6', 0, .18, '#ffe3bd', None),
    'diffuser': ('acrylic diffuser white', '#f3efe8', 0, .45, '#ffe3bd', None),
    'bulb': ('bulb', '#fff2dc', 0, .3, '#ffd59e', None),
    'crystal': ('crystal diffuser', '#f3ece0', 0, .08, '#ffe2b8', {'img': 'bubbles', 's': .05}),
    'glass ring': ('clear faceted glass', '#8a8178', 0, .04, None, None),
    'acryl': ('acryl wing', '#f6f0e4', 0, .3, '#ffe6c2', None), 'frost': ('opal frosted', '#f1ede6', 0, .3, '#ffe3bd', None),
    'gold in': ('gold inner', '#d9b06a', 1, .28, None, None), 'white': ('white metal', '#e9e6e0', .2, .45, None, None),
    'wood': ('teak wood', '#b98652', 0, .62, None, None), 'walnut': ('walnut end', '#7a4e30', 0, .55, None, {'set': 'wood-walnut', 'alb': ('#7a4e30', 1.3), 'n': .5, 's': .2}),
    'cement': ('grey cement stone', '#454341', 0, .9, None, {'img': 'lava', 's': .12}),
    'ombre': ('ombre black gold metal', '#8a6a3a', 1, .26, None, {'img': 'ombre', 's': 1}),
    'fabric w': ('opal fabric shade', '#efe9df', 0, .9, '#ffe2b8', None), 'fabric b': ('black fabric', '#1b1b1b', 0, .9, None, None),
}
MATS = {}
def to_srgb(c): return np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, 1), 1 / 2.4) - .055)
def to_lin(c): return np.where(c <= .04045, c / 12.92, np.power((np.clip(c, 0, 1) + .055) / 1.055, 2.4))
def img_new(name, arr, noncolor=False):   # arr: (h, w, 4) float LINEAR (warna) / data (noncolor), baris 0 = bawah; piksel gambar byte = nilai sRGB
    h, w = arr.shape[:2]; arr = arr.copy()
    if not noncolor: arr[..., :3] = to_srgb(arr[..., :3])
    im = bpy.data.images.new(name, w, h); im.pixels.foreach_set(arr.astype(np.float32).ravel()); im.pack()
    if noncolor: im.colorspace_settings.name = 'Non-Color'
    return im
def img_lib(setname, f, size=512):
    p = os.path.join(TEXLIB, setname, f)
    if not os.path.exists(p): return None, None
    im = bpy.data.images.load(p)
    if im.size[0] > size: im.scale(size, size)
    px = np.empty(len(im.pixels), dtype=np.float32); im.pixels.foreach_get(px); return im, px.reshape(im.size[1], im.size[0], 4)
def spots(n, k, rmin, rmax, rng, vmin=1.0):   # bintik bulat tileable: kembalikan peta (0..1) intensitas
    yy, xx = np.mgrid[0:n, 0:n]; out = np.zeros((n, n), np.float32)
    for _ in range(k):
        cx, cy, r = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(rmin, rmax)
        x0, x1, y0, y1 = int(cx - r - 2), int(cx + r + 3), int(cy - r - 2), int(cy + r + 3)
        X, Y = np.meshgrid(np.arange(x0, x1) % n, np.arange(y0, y1) % n)
        d = np.sqrt((np.arange(x0, x1)[None, :] - cx) ** 2 + (np.arange(y0, y1)[:, None] - cy) ** 2)
        v = np.clip(1.2 - d / r, 0, 1) ** .7 * rng.uniform(vmin, 1); out[Y, X] = np.maximum(out[Y, X], v)
    return out
def lownoise(n, rng, octs=((2, .5), (4, .3), (8, .2), (16, .12))):
    yy, xx = np.mgrid[0:n, 0:n] / n; f = np.zeros((n, n), np.float32)
    for fr, amp in octs:
        for _ in range(3):
            a, b, ph = rng.integers(-fr, fr + 1), rng.integers(-fr, fr + 1), rng.uniform(0, 6.3); f += amp * np.sin(2 * np.pi * (a * xx + b * yy) + ph)
    return f / (np.abs(f).max() + 1e-6)
def normal_from_h(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    nz = np.ones_like(h); L = np.sqrt(gx * gx + gy * gy + 1); a = np.ones(h.shape + (4,), np.float32)
    a[..., 0] = -gx / L * .5 + .5; a[..., 1] = -gy / L * .5 + .5; a[..., 2] = nz / L * .5 + .5; return a
def gen_img(kind):
    """gambar buatan (tileable): {'base', 'emit', 'normal'}"""
    rng = np.random.default_rng(7)
    if kind == 'bubbles':   # kristal: gelembung & serpih berkilau di badan bening hangat (foto S8 05/06)
        n = 256; body = np.array(lin('#b9a586')); hi = np.array(lin('#fff3dc'))
        ring = spots(n, 140, 1.5, 5, rng); fl = spots(n, 420, .6, 1.6, rng); g = .55 + .25 * lownoise(n, rng)
        v = np.clip(g * .55 + ring * .35 + fl * .9, 0, 1)[..., None]
        a = np.ones((n, n, 4), np.float32); a[..., :3] = body * (1 - v) + hi * v
        e = np.ones((n, n, 4), np.float32); e[..., :3] = np.clip(.35 + .9 * v, 0, 1) * np.array(lin('#ffe2b8'))
        return {'base': img_new('crystal bubbles', a), 'emit': img_new('crystal sparkle', e)}
    if kind == 'lava':   # AE8: batu semen abu tua berpori + bintik terang (foto AE8 05/06)
        n = 512; g = lownoise(n, rng); pits = spots(n, 1700, 1.4, 6.5, rng, .35); fl = spots(n, 2200, .8, 2.6, rng, .25); gr = rng.normal(0, 1, (n, n)).astype(np.float32)
        base = np.array(lin('#3b3937')); dark = np.array(lin('#1d1c1b')); lite = np.array(lin('#a6a199'))
        c = base * (1 + .2 * g + .09 * gr)[..., None]; c = c * (1 - .85 * pits[..., None]) + dark * .85 * pits[..., None]; c = c * (1 - .7 * fl[..., None]) + lite * .7 * fl[..., None]
        a = np.ones((n, n, 4), np.float32); a[..., :3] = np.clip(c, 0, 1)
        h = .3 * g - pits + .3 * fl + .08 * gr
        return {'base': img_new('lava stone', a), 'normal': img_new('lava stone normal', normal_from_h(h, 2.2), True)}
    if kind == 'ombre':   # G2: hitam di bawah → emas di atas (foto G2 01/05/06), v = tinggi
        n = 256; t = np.linspace(0, 1, n); k = np.clip((t - .30) / .45, 0, 1); k = k * k * (3 - 2 * k)
        c0, c1 = np.array(lin('#2a2622')), np.array(lin('#d1a865')); col = c0[None] * (1 - k[:, None]) + c1[None] * k[:, None]
        a = np.ones((n, 4, 4), np.float32); a[..., :3] = col[:, None, :]; return {'base': img_new('ombre black gold', a)}
def M(key):
    if key in MATS: return MATS[key]
    nm, hx, me, ro, em, tx = SPEC[key]
    m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(hx), 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro
    if em: b.inputs['Emission Color'].default_value = (*lin(em), 1); b.inputs['Emission Strength'].default_value = 1.5
    if tx:
        if tx.get('img'):
            G = gen_img(tx['img']); t = nt.nodes.new('ShaderNodeTexImage'); t.image = G['base']; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
            if G.get('emit'): t = nt.nodes.new('ShaderNodeTexImage'); t.image = G['emit']; nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
            if G.get('normal'):
                t = nt.nodes.new('ShaderNodeTexImage'); t.image = G['normal']; nm2 = nt.nodes.new('ShaderNodeNormalMap'); nm2.inputs['Strength'].default_value = 1
                nt.links.new(t.outputs['Color'], nm2.inputs['Color']); nt.links.new(nm2.outputs['Normal'], b.inputs['Normal'])
        if tx.get('alb'):
            im, px = img_lib(tx['set'], 'albedo.webp')
            if im:
                hx2, ctr = tx['alb']; px[..., :3] = to_lin(px[..., :3]); mu = px[..., :3].reshape(-1, 3).mean(0); px[..., :3] = mu + (px[..., :3] - mu) * ctr
                px[..., :3] = np.clip(px[..., :3] * (np.array(lin(hx2), dtype=np.float32) / np.maximum(mu, 1e-3)), 0, 1)
                t = nt.nodes.new('ShaderNodeTexImage'); t.image = img_new(tx['set'] + '-tint', px); bpy.data.images.remove(im)
                nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if tx.get('rough'):
            im, px = img_lib(tx['set'], 'rough.webp')
            if im:
                mean, ctr = tx['rough']; g = px[..., :3].mean(-1); g = np.clip(mean + (g - g.mean()) * ctr, .04, 1)
                a = np.ones_like(px); a[..., 0] = a[..., 1] = a[..., 2] = g; bpy.data.images.remove(im)
                t = nt.nodes.new('ShaderNodeTexImage'); t.image = img_new(tx['set'] + '-rough', a, True)
                sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], sp.inputs['Color']); nt.links.new(sp.outputs['Green'], b.inputs['Roughness'])
        if tx.get('n'):
            p = os.path.join(TEXLIB, tx['set'], 'normal.webp')
            if os.path.exists(p):
                t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p); t.image.colorspace_settings.name = 'Non-Color'
                if t.image.size[0] > 512: t.image.scale(512, 512)
                t.image.pack(); nm2 = nt.nodes.new('ShaderNodeNormalMap'); nm2.inputs['Strength'].default_value = tx['n']
                nt.links.new(t.outputs['Color'], nm2.inputs['Color']); nt.links.new(nm2.outputs['Normal'], b.inputs['Normal'])
    m['role'] = 'baked'; MATS[key] = m; return m
def uvs(mk):   # ukuran ubin UV untuk material (m per ubin)
    tx = SPEC[mk if isinstance(mk, str) else mk[0]][5]; return tx.get('s', .15) if tx else .15

# ---------------------------------------------------------------- geometri
PARTS = []
def boxuv(bm, s, long=None):
    """UV kotak (proyeksi per muka); long = sumbu 'x'|'y'|'z' yang dipetakan ke u (arah sikat kuningan)"""
    lay = bm.loops.layers.uv.verify(); ax = {'x': 0, 'y': 1, 'z': 2}
    for f in bm.faces:
        n = [abs(c) for c in f.normal]; k = n.index(max(n)); pl = [i for i in range(3) if i != k]
        if long and ax[long] in pl: pl = [ax[long]] + [i for i in pl if i != ax[long]]
        for l in f.loops: l[lay].uv = (l.vert.co[pl[0]] / s, l.vert.co[pl[1]] / s)
def put(o, mk, smooth=True, uv=True):
    mi = [p.material_index for p in o.data.polygons]   # C128: materials.clear() (Blender 5.2) menghapus indeks material → simpan & pulihkan
    o.data.materials.clear()
    for k in (mk if isinstance(mk, (list, tuple)) else [mk]): o.data.materials.append(M(k))
    if any(mi): o.data.polygons.foreach_set('material_index', mi)
    if uv and not o.data.uv_layers:
        bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); boxuv(bm, uvs(mk)); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = smooth
    PARTS.append(o); return o
def new_obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def xform(o, T): o.data.transform(T); return o
def box(sx, sy, sz, c, mk, bevel=.0015, long=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V((v.co.x * sx + c[0], v.co.y * sy + c[1], v.co.z * sz + c[2]))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(sx, sy, sz) * .45), segments=3, affect='EDGES', profile=.5)
    bm.normal_update(); boxuv(bm, uvs(mk), long)
    return put(new_obj('box', bm), mk, smooth=False)
def lathe(prof, mk, seg=48, c=(0, 0, 0), axis=None, arc=(0, 2 * math.pi), cap=True, mats=None, circ=False, recalc=True, smooth=True):
    """prof: [(r, z)] (sumbu = Z lokal); axis: matriks rotasi opsional; arc: sudut (sebagian = cangkang);
    mats: indeks material per segmen profil (mk = daftar material); circ: arah sikat melingkar (pelat bulat); UV = panjang meridian × busur"""
    bm = bmesh.new(); lay = bm.loops.layers.uv.verify(); full = abs(arc[1] - arc[0] - 2 * math.pi) < 1e-6; n = seg if full else seg + 1
    s = uvs(mk); rref = max(r for r, z in prof) or .01; rings = []
    mer = [0.0]
    for k in range(1, len(prof)): mer.append(mer[-1] + math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]))
    for r, z in prof:
        rings.append([bm.verts.new((r * math.cos(arc[0] + (arc[1] - arc[0]) * i / seg), r * math.sin(arc[0] + (arc[1] - arc[0]) * i / seg), z)) for i in range(n)])
    for k in range(len(rings) - 1):
        if prof[k][0] < 1e-7 and prof[k + 1][0] < 1e-7: continue
        for i in range(seg):
            j = (i + 1) % n if full else i + 1
            f = bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
            if mats: f.material_index = mats[k]
            for l, (kk, ii) in zip(f.loops, ((k, i), (k, i + 1), (k + 1, i + 1), (k + 1, i))):
                u, v = mer[kk] / s, (arc[1] - arc[0]) * ii / seg * rref / s
                l[lay].uv = (v, u) if circ else (u, v)
    if cap and full:
        for idx, ring in ((0, rings[0]), (len(rings) - 1, rings[-1])):
            if prof[idx][0] > 1e-5:
                f = bm.faces.new(ring[::-1] if idx == 0 else ring)
                if mats: f.material_index = mats[0] if idx == 0 else mats[-1]
                for l in f.loops: l[lay].uv = (l.vert.co.x / s, l.vert.co.y / s)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-7)
    if recalc: bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = new_obj('lathe', bm)
    o.data.transform(mathutils.Matrix.Translation(c) @ (axis.to_4x4() if axis else mathutils.Matrix())); return put(o, mk, smooth)
def rod(r, z0, z1, mk, c=(0, 0), seg=32, axis=None, base=None, b=None, flat_ends=True):
    """silinder berbevel sepanjang Z (atau axis + base); ujung datar dengan cincin penopang (tidak berbayang kubah)"""
    L = z1 - z0; b = min(.0015, r * .3, L * .3) if b is None else b; sup = min(r * .25, .003)
    prof = [(0, 0), (max(r - b - sup, 0), 0), (r - b, 0), (r - b * .3, b * .3), (r, b), (r, L - b), (r - b * .3, L - b * .3), (r - b, L), (max(r - b - sup, 0), L), (0, L)]
    if axis is None: return lathe(prof, mk, seg, c=(c[0], c[1], z0))
    return lathe(prof, mk, seg, c=base, axis=axis)
cyl = rod
def sphere(r, c, mk, seg=48):
    bm = bmesh.new(); lay = bm.loops.layers.uv.verify(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r, calc_uvs=True)
    for f in bm.faces:
        for l in f.loops: l[lay].uv = (l[lay].uv.x * 2 * math.pi * r / uvs(mk), l[lay].uv.y * math.pi * r / uvs(mk))
    for v in bm.verts: v.co += V(c)
    return put(new_obj('sphere', bm), mk)
def torus(R, r, c, mk, rot=None, seg=128, sseg=20):
    bm = bmesh.new(); lay = bm.loops.layers.uv.verify(); rings = []; s = uvs(mk)
    for i in range(seg):
        a = 2 * math.pi * i / seg; ca, sa = math.cos(a), math.sin(a); ring = []
        for j in range(sseg):
            b = 2 * math.pi * j / sseg; ring.append(bm.verts.new(((R + r * math.cos(b)) * ca, (R + r * math.cos(b)) * sa, r * math.sin(b))))
        rings.append(ring)
    for i in range(seg):
        for j in range(sseg):
            f = bm.faces.new((rings[i][j], rings[(i + 1) % seg][j], rings[(i + 1) % seg][(j + 1) % sseg], rings[i][(j + 1) % sseg]))
            for l, (ii, jj) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[lay].uv = (2 * math.pi * R * ii / seg / s, 2 * math.pi * r * jj / sseg / s)
    o = new_obj('torus', bm); o.data.transform(mathutils.Matrix.Translation(c) @ (rot.to_4x4() if rot else mathutils.Matrix())); return put(o, mk)
def ribbon(pts, w, t, mk, nrm=None):
    """pita persegi sepanjang titik pts; lebar w menurut nrm(i) (vektor satuan), tebal t"""
    bm = bmesh.new(); secs = []
    for i, p in enumerate(pts):
        tg = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); n = nrm(i) if nrm else V((0, 0, 1))
        n = (n - tg * n.dot(tg)).normalized(); b = tg.cross(n)
        secs.append([bm.verts.new(p + n * sw * w / 2 + b * st * t / 2) for sw, st in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for k in range(len(secs) - 1):
        for e in range(4): bm.faces.new((secs[k][e], secs[k][(e + 1) % 4], secs[k + 1][(e + 1) % 4], secs[k + 1][e]))
    bm.faces.new(secs[0][::-1]); bm.faces.new(secs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return put(new_obj('ribbon', bm), mk)
def shell(o, t, offset=0, mat_offset=0):   # beri ketebalan (cangkang terbuka)
    md = o.modifiers.new('sol', 'SOLIDIFY'); md.thickness = t; md.offset = offset; md.material_offset = mat_offset
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='sol'); o.select_set(False); return o
def offset2d(P, d):   # geser poligon cembung CCW ke dalam sejauh d
    out = []; n = len(P)
    for i in range(n):
        a, b, c = V(P[i - 1]), V(P[i]), V(P[(i + 1) % n])
        e1 = (b - a).normalized(); e2 = (c - b).normalized(); n1 = V((e1.y, -e1.x)); n2 = V((e2.y, -e2.x))
        m = (n1 + n2).normalized(); k = max(m.dot(n1), .3); out.append(b - m * d / k)
    return out
def rrect(hx, hy, r, nc=8):   # persegi panjang sudut membulat CCW (setengah ukuran hx, hy)
    r = min(r, hx * .999, hy * .999); P = []
    for cx, cy, a0 in ((hx - r, hy - r, 0), (-hx + r, hy - r, 90), (-hx + r, -hy + r, 180), (hx - r, -hy + r, 270)):
        for k in range(nc + 1):
            a = math.radians(a0 + 90 * k / nc); P.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return P
def loft(outline, prof, mk, c=(0, 0, 0), axis=None, caps=True, mats=None, along='u', smooth=True):
    """profil luar outline (cembung, CCW, bidang XY lokal) di-offset ke dalam sesuai prof [(inset, z)], dirangkai sepanjang Z lokal.
    tutup terpisah (datar). along='v': u = arah Z (sikat searah panjang batang)"""
    bm = bmesh.new(); lay = bm.loops.layers.uv.verify(); s = uvs(mk); rings = []; ols = []
    for d, z in prof:
        O = offset2d(outline, d) if d else [V(p) for p in outline]; ols.append(O); rings.append([bm.verts.new((p.x, p.y, z)) for p in O])
    n = len(outline); acc = [0.0]
    for i in range(1, n + 1): acc.append(acc[-1] + (V(outline[i % n]) - V(outline[i - 1])).length)
    mer = [0.0]
    for k in range(1, len(prof)): mer.append(mer[-1] + math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]))
    for k in range(len(rings) - 1):
        for i in range(n):
            f = bm.faces.new((rings[k][i], rings[k][(i + 1) % n], rings[k + 1][(i + 1) % n], rings[k + 1][i]))
            if mats: f.material_index = mats[k]
            for l, (kk, ii) in zip(f.loops, ((k, i), (k, i + 1), (k + 1, i + 1), (k + 1, i))):
                u, v = acc[ii] / s, mer[kk] / s; l[lay].uv = (v, u) if along == 'v' else (u, v)
    if caps:
        for idx in (0, len(rings) - 1):
            vs = [bm.verts.new(v.co) for v in rings[idx]]; f = bm.faces.new(vs[::-1] if idx == 0 else vs); f.smooth = False
            if mats: f.material_index = mats[0] if idx == 0 else mats[-1]
            for l in f.loops: l[lay].uv = (l.vert.co.x / s, l.vert.co.y / s)
    o = new_obj('loft', bm); o.data.transform(mathutils.Matrix.Translation(c) @ (axis.to_4x4() if axis else mathutils.Matrix()))
    put(o, mk, smooth)
    if caps and smooth:   # tutup datar tetap datar (smooth hanya sisi)
        for p in o.data.polygons[-2:]: p.use_smooth = False
    return o
def rbox(sx, sy, sz, c, mk, r=.003, b=.0015, axis=None, along='u', nc=6):
    """kotak bersudut membulat (r di bidang XY) & tepi atas/bawah berbevel b, tinggi sz sepanjang Z lokal; c = pusat"""
    prof = [(b, 0), (b * .29, b * .29), (0, b), (0, sz - b), (b * .29, sz - b * .29), (b, sz)]
    o = loft(rrect(sx / 2, sy / 2, r, nc), prof, mk, along=along)
    T = mathutils.Matrix.Translation(c) @ (axis.to_4x4() if axis else mathutils.Matrix()) @ mathutils.Matrix.Translation((0, 0, -sz / 2))
    return xform(o, T)
def hang(z_top, drop, can_r=.05, can_h=.025, mk='brass', xs=(0,), wire='cable', wr=.0015, can_box=None):
    """kabel dari z_top setinggi drop + kanopi bulat (atau kotak can_box=(sx,sy))"""
    for x in xs: lathe([(wr, z_top - .002), (wr, z_top + drop + .002)], wire, 10, c=(x, 0, 0), cap=True)
    if can_box: rbox(can_box[0], can_box[1], can_h, (sum(xs) / len(xs), 0, z_top + drop + can_h / 2), mk, r=.004, b=.002)
    else:
        for x in xs: rod(can_r, z_top + drop, z_top + drop + can_h, mk, c=(x, 0), seg=48)
ROT_Y = lambda a: mathutils.Matrix.Rotation(a, 3, 'Y')
ROT_X = lambda a: mathutils.Matrix.Rotation(a, 3, 'X')
ROT_Z = lambda a: mathutils.Matrix.Rotation(a, 3, 'Z')
TO_FRONT = ROT_X(math.pi / 2)    # sumbu Z lokal → −Y (menghadap depan)
TO_BACK = ROT_X(-math.pi / 2)    # sumbu Z lokal → +Y (ke dinding)
def look(d):   # matriks rotasi: Z lokal → arah d
    return V(d).normalized().to_track_quat('Z', 'Y').to_matrix()

def tube(pts, r, mk, seg=12):   # tabung bulat sepanjang titik (UV: u = panjang, v = keliling)
    bm = bmesh.new(); lay = bm.loops.layers.uv.verify(); rings = []; s = uvs(mk); acc = [0.0]
    for i in range(1, len(pts)): acc.append(acc[-1] + (pts[i] - pts[i - 1]).length)
    for i, p in enumerate(pts):
        tg = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = V((0, 0, 1)) if abs(tg.z) < .9 else V((1, 0, 0)); n = tg.cross(a).normalized(); b = tg.cross(n)
        rings.append([bm.verts.new(p + (n * math.cos(2 * math.pi * k / seg) + b * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg):
            f = bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]))
            for l, (ii, kk) in zip(f.loops, ((i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k))): l[lay].uv = (acc[ii] / s, 2 * math.pi * r * kk / seg / s)
    for ring in (rings[0][::-1], rings[-1]):
        f = bm.faces.new(ring)
        for l in f.loops: l[lay].uv = (0, 0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return put(new_obj('tube', bm), mk)
def sheet(fn, nu, nv, mk, name='sheet'):   # permukaan parametrik fn(u, v) → V, u,v ∈ [0,1]; UV = (u, v) × ukuran nyata
    bm = bmesh.new(); lay = bm.loops.layers.uv.verify(); G = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    s = uvs(mk)
    for i in range(nu):
        for j in range(nv):
            f = bm.faces.new((G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]))
            for l in f.loops: pass
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[lay].uv = (a / nu, b / nv)
    return put(new_obj(name, bm), mk)

# ---------------------------------------------------------------- VOID (Y2)
# C117 (28 Nov 2026, pemilik: "perhatikan detailnya ... semirip mungkin, dari rasio per komponen"): semua VOID diukur ulang dari foto toko
# (bbox & profil lebar per baris dengan PIL, rasio terhadap satu ukuran toko) — tabel rasio di laporan C117. Kuningan VOID dipisah per
# finishing foto: sikat muda (G8/CL03/W21/B10/S9/S7/S8/VG1/GK/B8/G1), emas sampanye terang (B29), kuningan antik (SG1), emas poles (VX1/AZ8).
SPEC.update({
    'v brass': ('brushed brass', '#d2b47c', 1, .3, None, BR_T),
    'v gold': ('champagne gold', '#e6c98f', 1, .24, None, BR_T),
    'v antique': ('antique brass', '#bd9150', 1, .34, None, BR_T),
    'v polish': ('polished gold', '#e2bf78', 1, .12, None, None),
    'v acryl': ('acryl wing veined', '#efe6d6', 0, .28, '#ffe6c2', {'s': 1}),
})
def v_wire(x, z0, z1, mk='steel', r=.0009, y=0):
    return lathe([(r, z0), (r, z1)], mk, 10, c=(x, y, 0), cap=True)
def v_bar(a, b, w, t, mk, up):   # batang persegi a → b (lebar w ke arah up, tebal t), UV kotak
    a, b = V(a), V(b); d = (b - a); L = d.length; d.normalize(); n = (V(up) - d * V(up).dot(d)).normalized(); s = d.cross(n)
    bm = bmesh.new(); vs = []
    for e in (0, L):
        for sw, st in ((-1, -1), (1, -1), (1, 1), (-1, 1)): vs.append(bm.verts.new(a + d * e + n * sw * w / 2 + s * st * t / 2))
    for k in range(4): bm.faces.new((vs[k], vs[(k + 1) % 4], vs[4 + (k + 1) % 4], vs[4 + k]))
    bm.faces.new(vs[:4][::-1]); bm.faces.new(vs[4:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(w, t) * .18, segments=2, affect='EDGES', profile=.5)
    bm.normal_update(); boxuv(bm, uvs(mk)); return put(new_obj('bar', bm), mk, smooth=False)
def v_vein():   # VX1: akrilik bertekstur — urat sayap memancar dari badan + retakan sel (foto 05/06); UV sayap: u = sudut, v = jari-jari
    rng = np.random.default_rng(11); n = 256
    yy, xx = np.mgrid[0:n, 0:n] / n
    f = xx * 22 + .35 * np.sin(yy * 7 + xx * 5) + .12 * np.sin(yy * 23)
    line = np.exp(-((f - np.round(f)) ** 2) / (2 * .05 ** 2)) * (.35 + .65 * yy)
    pts = rng.uniform(0, 1, (220, 2)) * [1, 1]; pts[:, 1] = pts[:, 1] ** .8
    d1 = np.full((n, n), 9.0); d2 = np.full((n, n), 9.0)
    for px, py in pts:
        dx = np.minimum(np.abs(xx - px), 1 - np.abs(xx - px)) * 1.6; d = np.sqrt(dx * dx + (yy - py) ** 2)
        m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); d1 = np.where(m, d, d1)
    crack = np.clip(1 - (d2 - d1) / .012, 0, 1) ** 2
    v = np.clip(.6 * line + .5 * crack + .06 * rng.normal(0, 1, (n, n)), 0, 1)
    c0, c1 = np.array(lin('#d9cdb6')), np.array(lin('#fffaf1'))
    a = np.ones((n, n, 4), np.float32); a[..., :3] = c0 * (1 - v[..., None]) + c1 * v[..., None]
    e = np.ones((n, n, 4), np.float32); e[..., :3] = np.clip(.42 + .7 * v, 0, 1)[..., None] * np.array(lin('#ffe6c2'))
    m = bpy.data.materials.new('acryl wing veined'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .28; b.inputs['Emission Strength'].default_value = 1.5
    for im, inp in ((img_new('acryl veins', a), 'Base Color'), (img_new('acryl veins glow', e), 'Emission Color')):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.links.new(t.outputs['Color'], b.inputs[inp])
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img_new('acryl veins normal', normal_from_h(v.astype(np.float32), 1.6), True)
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .7
    nt.links.new(t.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    m['role'] = 'baked'; MATS['v acryl'] = m; return m

def v_marble():   # B10: marmer hijau B9 dicerahkan & digeser ke hijau zaitun foto B10 (median foto 01 #2f432c; B9 #0d221b terlalu gelap)
    m0 = MARBLE(); t0 = next((n for n in m0.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image), None)
    if not t0: return m0
    im = t0.image; w, h = im.size; px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    c = to_lin(px[..., :3]); med = np.median(c.reshape(-1, 3), 0); g = np.array(lin('#2a4030')) / np.maximum(med, 1e-4)
    px[..., :3] = np.clip(c * g, 0, 1)
    m = bpy.data.materials.new('marmer hijau B10'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .2
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img_new('marble-green-b10', px); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    m['role'] = 'baked'; return m
def void_terra_s88():
    """C117 (foto 01/02/05/06): alas ø26 × 1,8 (foto 01: alas/tinggi .189, dulu ø24 × 2,2), tiang ø1,9 (foto 01/02/05: tiang = .073 × alas, dulu ø1,2)
    tanpa kerah, masuk rata ke alas; DUA PITA HELIKS 2,0 × 1,0 (foto 05: pita ≈ 1,15 × tiang), R 6,9, 1,29 putaran (pinggang tiap .333 H, foto 01),
    mulai 19 cm; ujung atas pita menyilang 1,5 cm di atas puncak tiang (foto 02)."""
    lathe([(0, 0), (.124, 0), (.1293, .0011), (.13, .0035), (.13, .0148), (.1288, .0172), (.1255, .018), (0, .018)], 'black', 128)
    lathe([(0, .012), (.0122, .012), (.0122, .0188), (.0108, .0196), (0, .0196)], 'black', 40)
    rod(.0095, .0095, 1.355, 'black', seg=32)
    R, z0, z1, turns, N, ph0 = .069, .19, 1.37, 1.29, 220, math.radians(12)
    def hp(ph, t): a = ph + ph0 + 2 * math.pi * turns * t; return V((R * math.cos(a), R * math.sin(a), z0 + (z1 - z0) * t))
    for j, ph in enumerate((0, math.pi)):
        pts = [hp(ph, k / N) for k in range(N + 1)]
        rad = lambda i, P=pts: V((P[i].x, P[i].y, 0)).normalized()
        ribbon(pts, .02, .01, 'black')
        ribbon([p + rad(i) * .0053 for i, p in enumerate(pts)][1:-1], .0168, .0028, 'led')
        for t in ((.12, .42, .72) if j == 0 else (.27, .57, .87)):
            q = hp(ph, t); d = V((q.x, q.y, 0)).normalized()
            tube([V((d.x * .008, d.y * .008, q.z)), V((q.x - d.x * .004, q.y - d.y * .004, q.z))], .0026, 'black', 12)
def void_sky_s7():
    """C117 (foto 01: 21 cm = 246 px): kap terompet hitam mengkilap — profil diukur per baris dari foto 01 (lebih menggembung di tengah-bawah
    daripada versi C114: ø3,3 di setengah tinggi kap, dulu ø2,9), bibir bawah ø8,5, kubah kaca buram 1,3; leher kuningan ø1,1 (atas) → ø1,46
    (bawah) × 10,3; total badan 21,1 cm."""
    prof = [(.036, .003), (.0418, .0026), (.0428, .0034), (.0428, .0058), (.0412, .0068), (.0369, .0116), (.0318, .0193), (.0275, .0262), (.0223, .0339),
            (.0189, .0417), (.0163, .0485), (.0133, .0563), (.0116, .0631), (.0103, .0709), (.0091, .0777), (.0088, .0855), (.0087, .0945)]
    lathe(prof, 'black gloss', 96, cap=False, recalc=False)
    lathe([(0, -.011), (.012, -.0101), (.023, -.0073), (.031, -.0035), (.0365, .001), (.0378, .0042)], 'frost', 96, cap=False, recalc=False)
    lathe([(0, .089), (.0073, .089), (.0073, .0965), (.0068, .14), (.0061, .19), (.0058, .1985), (.0052, .1997), (0, .1997)], 'v brass', 48)
    hang(.1997, .35, can_r=.04, can_h=.02, mk='v brass')
def void_sky_s8():
    """C117 (foto 02 2500 px): tetesan kristal — tabung ø1,6 (foto: .040 × panjang; dulu ø2,4), perut tetesan ø4,0 di 2,4 cm dari bawah,
    mulai melebar 11 cm dari bawah; topi kuningan bawang ø2,75 × 6,8 meruncing ke ujung kawat (foto 02/05); total badan 40,5."""
    lathe([(0, 0), (.0062, .0012), (.0102, .004), (.0145, .008), (.0184, .015), (.02, .024), (.0195, .034), (.017, .05), (.0135, .07), (.0108, .09),
           (.0095, .11), (.0086, .14), (.0081, .18), (.008, .22), (.0082, .26), (.0086, .3), (.009, .33), (.0093, .337), (0, .337)], 'crystal', 64)
    lathe([(0, .333), (.0094, .333), (.0106, .3345), (.0126, .3385), (.0136, .344), (.0138, .348), (.0133, .356), (.0115, .366), (.0085, .377),
           (.0055, .388), (.0032, .397), (.002, .403), (.0016, .405), (0, .405)], 'v brass', 64)
    hang(.405, .35, can_r=.036, can_h=.018, wire='steel', wr=.0009, mk='v brass')
def void_cloud_gk_100():
    """C117 (foto 01/05/06): pelat kuningan sikat 81 × 5,4 (foto 01: lebar muka/panjang .066 — dulu 8,5) × tebal 1,5 (foto 06: sisi tipis);
    LED di kedua sisi panjang dekat dinding (foto 05 kanan, 06 kiri); dudukan tersembunyi 5,5 cm → kedalaman total 7 cm (ukuran toko)."""
    W, T, L = .054, .015, .81; yb = -.055 - T / 2
    rbox(W, T, L, (0, yb, L / 2), 'v brass', r=.0012, b=.0008, along='v')
    for s in (-1, 1): box(.002, .0105, L - .02, (s * (W / 2 + .0002), -.055 - .0056, L / 2), 'led', 0)
    box(.02, .055, .05, (0, -.0275, L / 2), 'v brass', .001)
def void_series_sky_b29():
    """C117 (foto 01/05/06): tabung emas ø2,2 sepanjang 140 (ujung membulat) + bilah 125 × 3 × 5 tergantung di bawahnya (puncak tabung =
    puncak bilah, foto 06), tabung menjorok 7,5 di kedua ujung; diffuser bawah; kawat kiri ke kanopi bulat emas ø12, kawat kanan ke jangkar
    hitam kecil (foto 01); kawat 76 cm. Emas sampanye terang (foto 01/06: #efd0a1 di muka terang)."""
    L, Lb, H, D, rt = 1.4, 1.25, .05, .03, .011
    zt = H - rt + .0008
    rbox(Lb, D, H, (0, 0, H / 2), 'v gold', r=.0035, b=.0015)
    box(Lb - .012, D - .01, .003, (0, 0, -.0006), 'diffuser', .0008)
    lathe([(0, 0), (rt * .55, 0), (rt * .86, .0018), (rt, .0048), (rt, L - .0048), (rt * .86, L - .0018), (rt * .55, L), (0, L)], 'v gold', 40,
          c=(-L / 2, 0, zt), axis=ROT_Y(math.pi / 2))
    top = zt + rt; drop = .76
    for x in (-L / 2 + .022, L / 2 - .03):
        rod(.0032, top - .001, top + .007, 'v gold', c=(x, 0), seg=16); v_wire(x, top + .006, top + drop)
    xl = -L / 2 + .022; v_wire(xl + .006, top + .004, top + drop, 'cable', .0016)
    lathe([(0, 0), (.058, 0), (.06, .002), (.06, .03), (.0585, .0335), (.055, .035), (0, .035)], 'v gold', 64, c=(xl + .003, 0, top + drop), circ=True)
    rod(.0075, top + drop, top + drop + .03, 'black', c=(L / 2 - .03, 0), seg=24)
def void_sky_s9():
    """C117 (foto 01/02/03): bola opal ø12,2 TIDAK berpasangan sejajar — tiap baris kiri/kanan bergeser tinggi (±0,8 cm) dan berputar di
    sekitar tabung (±25°: sebagian bola tampak menempel tabung, cangkir tersembunyi, foto 01/03); jarak baris 1,5 × ø; tabung ø2,5 dengan
    kerah atas & bawah; lebar 27 cm, tinggi 111."""
    R = .061; Rc = R * 1.03; dd = .0125 + .0035 + Rc
    def cup(cen, d):
        d = V(d).normalized(); ax = look(d)
        outer = [(Rc * math.sin(math.radians(a)), Rc * math.cos(math.radians(a))) for a in (0, 4, 8, 12, 16, 20, 23, 26)]
        inner = [(R * .965 * math.sin(math.radians(a)), R * .965 * math.cos(math.radians(a))) for a in (26, 23, 20, 16, 12, 8, 4, 0)]
        lathe(outer + inner, 'v brass', 40, c=cen, axis=ax)
        p0 = V(cen) + d * (Rc - .001); rod(.0042, 0, .0062, 'v brass', axis=ax, base=tuple(p0), seg=20)
        rod(.0068, 0, .0012, 'v brass', axis=ax, base=tuple(p0 + d * .0026), seg=24)
    sphere(R, (0, 0, R), 'opal'); cup((0, 0, R), (0, 0, 1))
    zb = R + Rc + .0038
    rod(.0125, zb, .81, 'v brass', seg=40); rod(.0145, .806, .816, 'v brass', seg=40); rod(.0145, zb + .0015, zb + .009, 'v brass', seg=40)
    for z, gl in ((.628, ((180, -.008), (25, .008))), (.445, ((205, .009), (0, -.006))), (.262, ((180, .003), (-25, -.002)))):
        for phi, dz in gl:
            a = math.radians(phi); cen = (dd * math.cos(a), dd * math.sin(a), z + dz)
            sphere(R, cen, 'opal'); cup(cen, (-math.cos(a), -math.sin(a), 0))
    rod(.005, .816, 1.09, 'v brass', seg=20); rod(.05, 1.09, 1.11, 'v brass', seg=64)
def void_series_sky_w21():
    """C117 (foto 01/05/06): dari atas — tabung kuningan ø5,6 × 13,2, LEHER kuningan menyempit ø4,55 × 2,8, batu lava hitam berpori ø6,5 × 15,2
    (lebih lebar dari kuningan, foto 01/05), dasar berlensa tersembunyi (cincin kuningan + LED, foto 05); total 31,2 (foto 01: tinggi/ø batu 4,8).
    Dulu: batu di bawah, celah hitam, kuningan sama lebar."""
    Rs, Hs, Rn, Hn, Rb, Hb = .0325, .152, .0228, .028, .0282, .132
    lathe([(0, .0075), (.0205, .0075), (.0205, .0016), (.0221, 0), (Rs - .0016, 0), (Rs, .0016), (Rs, Hs - .0008), (Rs - .0008, Hs), (0, Hs)], 'cement', 64)
    lathe([(.0172, .0072), (.0203, .0072), (.0203, .0028), (.0172, .0028), (.0172, .0072)], 'v brass', 48, cap=False)
    lathe([(0, .0058), (.0174, .0058), (.0174, .0064), (0, .0064)], 'led', 48)
    rod(Rn, Hs - .001, Hs + Hn + .001, 'v brass', seg=48)
    top = Hs + Hn + Hb; rod(Rb, Hs + Hn, top, 'v brass', seg=64); rod(.0042, top - .001, top + .007, 'v brass', seg=16)
    hang(top + .006, .3, can_r=.0345, can_h=.03, mk='v brass')
def void_cloud_bg7():
    """C117 (foto 01: lebar/tinggi .164 → ø8, dulu ø9,2): lembaran hitam mengkilap tergulung; celah bercahaya (muka dalam putih) menyapu
    DIAGONAL dari kanan-atas (lebar) ke kiri-bawah (sempit); ujung atas terpotong miring (kiri tertinggi, turun .2 H ke kanan) dan ujung bawah
    miring sejajar (.14 H, kanan terendah) — foto 01/05/06; kedalaman total 9,9 (ukuran toko 3,9 in)."""
    H, R = .48, .04; yc = -(R + .019)
    ZT = (0, .15, .3, .5, .7, .85, 1.0); CT = (-72, -64, -48, -8, 30, 48, 52); HW = (10, 12, 15, 21, 28, 34, 36)
    def itp(T, z):
        z = min(max(z / H, 0), 1)
        for k in range(len(ZT) - 1):
            if z <= ZT[k + 1]: f = (z - ZT[k]) / (ZT[k + 1] - ZT[k]); f = f * f * (3 - 2 * f); return math.radians(T[k] + (T[k + 1] - T[k]) * f)
        return math.radians(T[-1])
    AT = tuple(c + h for c, h in zip(CT, HW)); BT = tuple(c - h for c, h in zip(CT, HW))
    def ends(ph, inset=0): s = math.sin(ph); return .14 * H * (1 - s) / 2 + inset, H - .2 * H * (1 + s) / 2 - inset
    def P(u, v, r):
        A0, B0 = itp(AT, H / 2), itp(BT, H / 2) + 2 * math.pi; ph0 = A0 + (B0 - A0) * u; zb, zt = ends(ph0)
        z = zb + (zt - zb) * v; A = itp(AT, z); B = itp(BT, z) + 2 * math.pi; ph = A + (B - A) * u; zb, zt = ends(ph); z = zb + (zt - zb) * v
        r = r + .008 * max(0, 1 - u / .1) ** 2 * (1 - (2 * v - 1) ** 8)
        return V((r * math.sin(ph), yc - r * math.cos(ph), z))
    o = sheet(lambda u, v: P(u, v, R), 96, 80, 'black gloss', 'gulungan'); shell(o, .0022)
    def Q(u, v):
        ph = 2 * math.pi * u; zb, zt = ends(ph, .004); z = zb + (zt - zb) * v; r = R - .003
        return V((r * math.sin(ph), yc - r * math.cos(ph), z))
    sheet(Q, 96, 48, 'diffuser', 'dalam')
    rod(.011, 0, -yc - R - .0045, 'black', axis=TO_FRONT, base=(0, -.004, H / 2), seg=32)
    rbox(.05, .006, .13, (0, -.003, H / 2), 'black', r=.0025, b=.0012)
def void_series_sky_b10():
    """C117 (foto 01/02/05, pemilik: marmer di TENGAH pelat kuningan yang lebih panjang): batang kuningan 150 × 6,5 × 6 (menjorok 20 cm di
    kedua ujung marmer), marmer hijau 110 × 7,5 × 5,2 duduk tertanam (dasar 2 cm di atas dasar kuningan, muncul 1,2 cm di atas puncaknya —
    foto 01: marmer/pelat = 285/391 px), diffuser bawah; 2 batang ø0,8 berjarak 54,5 dari puncak marmer ke kanopi kuningan 64 × 6 × 2,5
    (foto 01); tinggi total 60."""
    mb = v_marble()
    rbox(1.5, .065, .06, (0, 0, .03), 'v brass', r=.002, b=.0015)
    box(1.48, .045, .003, (0, 0, -.0006), 'led', .0008)
    o = rbox(1.1, .075, .052, (0, 0, .046), 'black', r=.0015, b=.0012); o.data.materials.clear(); o.data.materials.append(mb); uvbox(o, .6)
    ztop = .6
    for x in (-.2725, .2725):
        rod(.004, .067, ztop - .018, 'v brass', c=(x, 0), seg=16)
        rod(.0055, .069, .078, 'v brass', c=(x, 0), seg=20); rod(.0058, ztop - .031, ztop - .0235, 'v brass', c=(x, 0), seg=16)
    rbox(.64, .06, .025, (0, 0, ztop - .0125), 'v brass', r=.004, b=.0015)
def void_sky_vx1():
    """C117 (foto 01/06, pemilik: dua sayap membulat akrilik bertekstur terbuka membentuk V): badan telur emas poles di kiri-bawah; dua sayap
    kipas (sektor 100°, R 13,5, tebal 4 mm, akrilik bening berurat & retak sel) dengan rel emas di tepi bawah; rel kedua sayap menyebar ±24°
    dari badan (V dilihat dari atas) dan bidang sayap condong keluar (V dilihat dari ujung); batang emas dari sambungan sayap ke manik
    (kecil-besar-kecil) lalu kabel cokelat tua ke kanopi; 17 × 17."""
    v_vein()
    B = V((-.055, 0, .04)); T, s0 = math.radians(95), .1   # seperempat elips: rel (a) lebih pendek dari tepi depan (b), foto 01
    def rho(u): return 1 - .1 * math.exp(-u / .06) - .12 * math.exp(-(1 - u) / .07)
    # sayap depan: rel naik ±35° ke kanan-depan, sayap condong ke kiri-atas; sayap belakang: rel hampir datar ke kanan-belakang, sayap tegak (foto 01/06)
    for r_, w_, ra, rb in (((.75, -.35, .55), (-.12, -.28, 1), .085, .145), ((1, .38, .06), (.04, .3, 1), .12, .125)):
        r = V(r_).normalized(); w = V(w_); w = (w - r * w.dot(r)).normalized()
        def W(u, v, r=r, w=w, ra=ra, rb=rb): t = T * u; s = s0 + (1 - s0) * v; return B + (r * ra * math.cos(t) + w * rb * math.sin(t)) * rho(u) * s
        o = sheet(W, 48, 20, 'v acryl', 'sayap'); shell(o, .004, offset=0)
        v_bar(B + r * .012 - w * .004, B + r * ra * rho(0) * 1.01 - w * .004, .009, .0075, 'v polish', w)
    lathe([(0, -.021), (.006, -.0195), (.0105, -.0155), (.0133, -.009), (.0138, -.002), (.0124, .006), (.0092, .012), (.0048, .0155), (0, .0165)],
          'v polish', 40, c=tuple(B - V((.003, 0, .008))), axis=look((-.35, -.1, 1)))
    A = B + V((.05, 0, .05)); zb = B.z + .2
    rod(.002, A.z, zb, 'v polish', c=(A.x, 0), seg=12)
    for z, r in ((zb + .005, .0055), (zb + .0185, .0085), (zb + .0335, .0062)): sphere(r, (A.x, 0, z), 'v polish', seg=32)
    v_wire(A.x, zb + .039, zb + .35, 'cable', .0016); rod(.035, zb + .35, zb + .37, 'v polish', c=(A.x, 0), seg=48)
def void_cloud_g8():
    """C117 (foto 01/05): dua kerucut terpancung hitam doff, mulut ø15,4 (foto 01: .38 × tinggi, dulu ø16), ujung sempit ø3,4 = kerah;
    kerah kuningan ø3,6 × 2,7 (foto 05: tinggi/lebar .75); lengan ø0,86 (.24 × kerah) + selongsong ø1,2 dekat pelat; pelat bulat kuningan
    sikat ø8,2 (2,28 × kerah) × 1,2; panjang lengan 1,5 × kerah; bibir kerucut miring 9°."""
    yc = -.084; zc = .2; rn, rw, h0 = .017, .077, .0135; tilt = math.tan(math.radians(9))
    hc = .188; hi = h0 - .001; out = [(rn + (rw - rn) * t / 8, zc + hi + (hc - hi) * t / 8) for t in range(9)]
    inn = [(rw - .0014 - (rw - .0014 - (rn - .0013)) * t / 8, zc + hc + .0004 - (hc + .0004 - hi) * t / 8) for t in range(9)]
    prof = out + [(rw - .0005, zc + hc + .0006)] + inn + [out[0]]
    mats = [0] * 9 + [1] * 9 + [0]
    for d in (1, -1):
        p = prof if d > 0 else [(r, 2 * zc - z) for r, z in prof]
        o = lathe(p, ['black', 'gold in'], 96, c=(0, yc, 0), mats=mats, cap=False)
        for v in o.data.vertices:
            t = max(abs(v.co.z - zc) - h0, 0) / (hc - h0); v.co.z += d * tilt * (v.co.y - yc) * t
        z1 = zc + d * (h0 + .006); rod(.0178, min(z1, z1 + d * .003), max(z1, z1 + d * .003), 'bulb', c=(0, yc), seg=48)
    rod(.018, zc - h0, zc + h0, 'v brass', c=(0, yc), seg=64)
    rod(.0043, 0, -.007 - (yc + .01), 'v brass', axis=TO_BACK, base=(0, yc + .01, zc), seg=24)
    rod(.006, 0, .019, 'v brass', axis=TO_BACK, base=(0, -.028, zc), seg=24)
    lathe([(0, 0), (.0395, 0), (.041, .0015), (.041, .0095), (.0395, .0115), (.036, .012), (.033, .012), (0, .012)], 'v brass', 96, c=(0, 0, zc), axis=TO_FRONT, circ=True)
def void_cloud_sg1():
    """C117 (foto 01): pelat bulat kuningan ANTIK ø10 × 2,5 bertepi membulat, tonjolan sekrup atas-bawah, sakelar bulat hitam ø1,8 di bawah
    tengah (foto 01: 0,26 × ø di bawah pusat), lengan pendek ø1,6 dari atas-tengah (0,28 × ø di atas pusat) ke tabung ø3 × 12 yang miring ke
    kanan-bawah-depan; ujung tabung berlensa cekung (cincin hitam + LED)."""
    lathe([(0, 0), (.0488, 0), (.05, .0015), (.05, .0205), (.0488, .0236), (.0455, .025), (.042, .025), (0, .025)], 'v antique', 96, c=(0, 0, .05), axis=TO_FRONT, circ=True)
    for z in (-.004, .1): rod(.0022, z, z + .004, 'v antique', c=(0, -.0125), seg=16)
    rod(.0088, 0, .0032, 'black', axis=TO_FRONT, base=(-.004, -.0248, .024), seg=40)
    box(.0064, .0034, .011, (-.004, -.0285, .024), 'black', .0008)
    P = V((.006, -.043, .078)); rod(.008, 0, .02, 'v antique', axis=TO_FRONT, base=(P.x, -.0245, P.z), seg=24)
    d = V((.42, -.36, -.83)).normalized()
    prof = [(0, 0), (.0125, 0), (.0146, .0012), (.015, .003), (.015, .118), (.0146, .1197), (.0138, .12), (.0112, .12), (.011, .1195), (.011, .113),
            (.0075, .113), (.0072, .1128), (0, .1128)]
    lathe(prof, ['v antique', 'black', 'led'], 64, c=tuple(P - d * .013), axis=look(d), mats=[0] * 8 + [1, 1, 2, 2])
def void_sky_vg1():
    """C117 (foto 01/02/03/04): bola kuningan ø20 dipotong bidang hampir lewat pusat (d = .08 R), bukaan menghadap KANAN-bawah-depan
    (foto 01: tepi potong naik 12° ke kanan, setengah sumbu pendek .4 R — dulu menghadap kiri); bola opal ø11,2 menyembul, dasar 17 cm di
    bawah puncak cangkang; leher kerucut ø2,5 → ø1,2 × 4,7; kabel putih; kanopi kuningan."""
    c = V((0, 0, .1)); n = V((.42, -.5, -.76)).normalized(); R, t = .1, .0016; tc = math.acos(.2)
    th = [math.pi - (math.pi - tc) * k / 40 for k in range(41)]
    prof = [(R * math.sin(a), R * math.cos(a)) for a in th] + [((R - t) * math.sin(a), (R - t) * math.cos(a)) for a in th[::-1]]
    lathe(prof, ['v brass', 'gold in'], 96, c=tuple(c), axis=look(n), mats=[0] * 40 + [0] + [1] * 40)
    gc = c + V((.02, -.012, -.016)); sphere(.056, tuple(gc), 'opal', seg=64)
    zt = c.z + math.sqrt(R * R - gc.x ** 2 - gc.y ** 2) - t - .0012
    tube([V((gc.x, gc.y, gc.z + .05)), V((gc.x, gc.y, zt))], .009, 'gold in', 32)
    lathe([(0, .196), (.0125, .196), (.0127, .199), (.0106, .214), (.0082, .232), (.0064, .241), (.006, .243), (0, .243)], 'v brass', 48)
    hang(.243, .35, can_r=.042, can_h=.02, wire='cord white', wr=.0018, mk='v brass')
def void_cloud_cl03():
    """C117 (foto 01/06): kaca opal ATAS 19,4 (puncak rata bersudut membulat, bahu bawah membulat ke leher) + kaca BAWAH 11,7 (bahu kubah
    atas, dasar rata); kerah kuningan ø4,7 × 2,9 (foto 01/06: .46 × ø kaca, dulu ø5,6 × 4,75); lengan ø1 × 4,7 + selongsong ø1,4; pelat
    kuningan ø9 × 1,5; ø10 × 34 (ukuran toko)."""
    yc = -.0855; zc = .13
    lathe([(0, 0), (.044, 0), (.0485, .0015), (.0498, .005), (.05, .01), (.05, .066), (.0495, .074), (.048, .082), (.0452, .09), (.041, .097),
           (.0355, .103), (.029, .1075), (.024, .1105), (.0215, .1118), (.0215, .1175), (0, .1175)], 'frost', 96, c=(0, yc, 0))
    lathe([(0, .1425), (.0215, .1425), (.0215, .1482), (.024, .1495), (.029, .1525), (.0355, .157), (.041, .163), (.0452, .17), (.048, .178),
           (.0495, .186), (.05, .194), (.05, .322), (.0495, .329), (.0478, .334), (.0448, .3375), (.041, .3392), (.035, .34), (0, .34)], 'frost', 96, c=(0, yc, 0))
    lathe([(0, .1155), (.0218, .1155), (.0232, .1162), (.0236, .1178), (.0236, .1422), (.0232, .1438), (.0218, .1445), (0, .1445)], 'v brass', 64, c=(0, yc, 0))
    rod(.005, 0, -.01 - (yc + .015), 'v brass', axis=TO_BACK, base=(0, yc + .015, zc), seg=24)
    rod(.007, 0, .023, 'v brass', axis=TO_BACK, base=(0, -.031, zc), seg=24)
    lathe([(0, 0), (.0435, 0), (.045, .0015), (.045, .0125), (.0435, .0145), (.04, .015), (0, .015)], 'v brass', 96, c=(0, 0, zc), axis=TO_FRONT, circ=True)
def void_sky_v4():
    """C117 (foto 02 2500 px: panjang kuningan/ø = 12,7): tabung kuningan ø3,5 × 44,5, cincin putih tipis, kristal bening berfaset 2 cm
    (foto 06: .55 × ø) + LED di dasar."""
    R = .0175; zt = .0225 + .445
    lathe([(0, .0225), (R, .0225), (R, zt - .003), (R - .0008, zt - .0005), (R - .002, zt), (.004, zt), (0, zt)], 'v brass', 64)
    lathe([(0, .02), (R - .0006, .02), (R - .0006, .0228), (0, .0228)], 'diffuser', 64)
    lathe([(0, .0035), (R - .0012, .0006), (R - .0004, .0018), (R - .0004, .0195), (R - .001, .0201), (0, .0201)], 'glass ring', 16, smooth=False)
    rod(.0128, -.0006, .0035, 'led', seg=48); hang(zt, .3, can_r=.032, can_h=.016, mk='black')
def void_cloud_az8():
    """C117 (foto 01, cincin luar ø28 = 146 px): cincin emas poles (tabung ø1); cakram hitam doff ø23 sedikit cembung, pusat 9,6 cm di bawah
    pusat cincin (dulu 11,7); bola opal ø10,2 (dulu 11,2), pusat 18,8 di atas pusat cincin, duduk di puncak cincin dengan soket; LED di
    punggung cakram; tinggi 45."""
    zc = .115; yr = -.026; zr = zc + .096
    lathe([(0, 0), (.113, 0), (.115, .0018), (.115, .0062), (.1128, .0092), (.106, .0112), (.08, .0132), (.04, .0145), (0, .0148)], 'black', 128,
          c=(0, -.034, zc), axis=TO_FRONT)
    lathe([(.06, 0), (.096, 0)], 'led', 96, c=(0, -.0325, zc), axis=TO_FRONT, cap=False, recalc=False)
    rod(.018, 0, .0355, 'black', axis=TO_FRONT, base=(0, 0, zc), seg=40)
    torus(.135, .005, (0, yr, zr), 'v polish', rot=ROT_X(math.pi / 2))
    rod(.0105, zr + .134, zr + .143, 'v polish', c=(0, yr), seg=32)
    sphere(.051, (0, yr, zr + .188), 'opal', seg=64)
def void_cloud_g2():
    """C117 (foto 01/02/04): setengah tabung ø10 × 37 (sisi terbuka ke dinding), atas dipotong melengkung ke UJUNG RUNCING di garis depan,
    bawah terpotong melengkung (depan terendah), gradasi hitam → emas; pelat dinding bulat hitam ø10,3 (foto: .28 × tinggi, dulu ø6,8)
    dua susun (ø10,3 × 1,4 + ø9,4 × 1,1), pusat 7 cm dari bawah (foto .19 H); LED tersembunyi menghadap dinding."""
    H = .37; yc = -.03; R = .05
    def P(u, v):
        ph = math.radians(-90 + 180 * u); q = abs(ph) / (math.pi / 2)
        zb = .035 * q ** 1.5; zt = H - (H - .13) * q ** 1.45; z = zb + (zt - zb) * v
        return V((R * math.sin(ph), yc - R * math.cos(ph), z))
    o = sheet(P, 64, 90, 'ombre', 'bulu')
    lay = o.data.uv_layers.active
    for p in o.data.polygons:
        for li in p.loop_indices: co = o.data.vertices[o.data.loops[li].vertex_index].co; lay.data[li].uv = (co.x * 4 + .5, co.z / H)
    shell(o, .0016)
    lathe([(0, 0), (.0505, 0), (.0515, .001), (.0515, .0135), (.0505, .0145), (0, .0145)], 'black', 64, c=(0, 0, .07), axis=TO_FRONT)
    lathe([(0, .014), (.0468, .014), (.047, .0155), (.047, .0242), (.046, .025), (0, .025)], 'black', 64, c=(0, 0, .07), axis=TO_FRONT)
    box(.004, .002, .07, (0, yc + .0015, .075), 'led', 0)
def void_series_sky_b8(n=3):
    """C117 (foto 06 = 3 lampu/140, foto 01 & 07 = 4 lampu/180): rel hitam 2 × 2; lampu emas bersudut membulat (dilihat dari depan) × 8,5 × 6,
    3 lampu: 42,5 cm, celah 3,9, rel menjorok 2,5; 4 lampu: 36,5 cm, celah 3,8, menjorok 11,6 (foto 01); 2 tangkai per lampu di ±.31 L, celah
    rel–lampu 2,5; kanopi hitam: 3 lampu 44 × 6 × 3,5 + 2 kawat hitam ±18,5 + 2 kawat baja ke jangkar ±48; 4 lampu 121 × 6 × 3 + kawat ±40;
    selongsong emas di kawat kiri; turun 70 / 55 cm."""
    if n == 3: L, lL, gap, can, cw, anc, drop = 1.4, .425, .039, (.44, .06, .035), .185, .48, .70
    else: L, lL, gap, can, cw, anc, drop = 1.8, .365, .038, (1.21, .06, .03), .40, None, .55
    lh, g = .06, .025; zr0 = lh + g; zr1 = zr0 + .02
    box(L, .02, .02, (0, 0, zr0 + .01), 'black', .0015)
    for i in range(n):
        x = (i - (n - 1) / 2) * (lL + gap)
        rbox(lL, lh, .085, (x, 0, lh / 2), 'v brass', r=.011, b=.002, axis=ROT_X(math.pi / 2))
        box(lL - .02, .068, .002, (x, 0, -.0007), 'led', 0)
        for s in (-1, 1): rod(.0038, lh - .004, zr0 + .004, 'v brass', c=(x + s * .31 * lL, 0), seg=16)
    ztop = zr1 + drop
    for s in (-1, 1): v_wire(s * cw, zr1 - .006, ztop - .003, 'cable', .0013)
    rod(.0048, zr1 - .003, zr1 + .035, 'v brass', c=(-cw, 0), seg=16)
    rbox(can[0], can[1], can[2], (0, 0, ztop + can[2] / 2), 'black', r=.006, b=.002)
    if anc:
        for s in (-1, 1): v_wire(s * anc, zr1 - .003, ztop + can[2] - .004, 'steel', .0008); rod(.0045, ztop + can[2] - .012, ztop + can[2], 'black', c=(s * anc, 0), seg=16)
def void_series_cloud_g1():
    """C117 (foto 01, lebar atas 6 = 44 px): jam pasir kuningan 6 × 5,5 × 35,5 — profil diukur per baris: kerucut lurus ke pinggang ø3,1
    yang panjang (z 12–24, pinggang di .42 H dari atas, dulu ø2,5 tepat di tengah), penampang sedikit pipih (5,5 dalam); LED atas & bawah."""
    yc = -.035
    zr = [(0, .03), (.009, .03), (.037, .028), (.064, .0253), (.091, .022), (.119, .02), (.137, .0167), (.165, .0162), (.2, .0153), (.229, .016),
          (.247, .0173), (.265, .0193), (.283, .0213), (.302, .024), (.32, .0267), (.338, .0287), (.347, .0293), (.355, .03)]
    prof = [(r, z) for z, r in zr]
    o = lathe(prof, 'v brass', 48, c=(0, 0, 0))
    for v in o.data.vertices: v.co.y = v.co.y * (.055 / .06) + yc
    for z in (-.001, .3551): cyl(.022, z, z + .002, 'led', c=(0, yc), seg=32)
    box(.025, .024, .05, (0, -.012, .1775), 'brass dark', .001)   # C123: braket dinding sampai punggung badan (dulu berhenti 8 mm di belakangnya)
_mb = []
def MARBLE():   # material marmer hijau dari model B9 (tekstur sama)
    if _mb: return _mb[0]
    f = os.path.join(root, 'assets/items/void-series-sky-b9/model.glb'); before = set(bpy.data.materials)
    bpy.ops.import_scene.gltf(filepath=f)
    m = next((x for x in bpy.data.materials if x not in before and 'marmer' in x.name.lower()), None) or M('stone')
    for o in [o for o in bpy.context.scene.objects if o not in PARTS and o.type == 'MESH']: bpy.data.objects.remove(o)
    m['role'] = 'baked'; _mb.append(m); return m
def uvbox(o, s):
    bm = bmesh.new(); bm.from_mesh(o.data); lay = bm.loops.layers.uv.verify()
    for f in bm.faces:
        nx, ny, nz = (abs(c) for c in f.normal)
        for l in f.loops:
            co = l.vert.co; u, v = (co.y, co.z) if nx > max(ny, nz) else (co.x, co.z) if ny > nz else (co.x, co.y); l[lay].uv = ((u + 1) / s, (v + 1) / s)
    bm.to_mesh(o.data); bm.free()

BUILD = {
    'void-terra-s88': void_terra_s88, 'void-sky-s7': void_sky_s7, 'void-sky-s8': void_sky_s8, 'void-cloud-gk-100': void_cloud_gk_100,
    'void-series-sky-b29': void_series_sky_b29, 'void-sky-s9': void_sky_s9, 'void-series-sky-w21': void_series_sky_w21, 'void-cloud-bg7': void_cloud_bg7,
    'void-series-sky-b10': void_series_sky_b10, 'void-sky-vx1': void_sky_vx1, 'void-cloud-g8': void_cloud_g8, 'void-cloud-sg1': void_cloud_sg1,
    'void-sky-vg1': void_sky_vg1, 'void-cloud-cl03': void_cloud_cl03, 'void-sky-v4': void_sky_v4, 'void-cloud-az8': void_cloud_az8,
    'void-series-sky-b8': lambda: void_series_sky_b8(3), 'void-series-sky-b8|4': lambda: void_series_sky_b8(4),
    'void-cloud-g2': void_cloud_g2, 'void-series-cloud-g1': void_series_cloud_g1,
}
# ---------------------------------------------------------------- AETHER + OZ (Y3)
def bar_between(a, b, w, t, mk, up=V((0, -1, 0))):   # batang persegi dari a ke b (lebar w ke arah up, tebal t)
    a, b = V(a), V(b); d = (b - a); L = d.length; d.normalize(); n = (up - d * up.dot(d)).normalized(); s = d.cross(n)
    bm = bmesh.new(); vs = []
    for e in (0, L):
        for sw, st in ((-1, -1), (1, -1), (1, 1), (-1, 1)): vs.append(bm.verts.new(a + d * e + n * sw * w / 2 + s * st * t / 2))
    for k in range(4): bm.faces.new((vs[k], vs[(k + 1) % 4], vs[4 + (k + 1) % 4], vs[4 + k]))
    bm.faces.new(vs[:4][::-1]); bm.faces.new(vs[4:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return put(new_obj('bar', bm), mk, smooth=False)
def linear_pendant(L, W, H, ends=None, drop=.6, can=(.6, .04, .025), rnd=.004, xs=None):   # batang linear hitam + diffuser bawah
    e = .012 if ends else 0   # C128: ujung kayu = blok terpisah di ujung batang (dulu membungkus batang 0,5 mm → z-fighting)
    box(L - 2 * e, W, H, (0, 0, H / 2), 'black', rnd); box(L - 2 * e - .012, W - .012, .002, (0, 0, -.0008), 'led', 0)
    if ends:
        for s in (-1, 1): box(e, W, H, (s * (L / 2 - e / 2), 0, H / 2), ends, .001)
    hang(H, drop, xs=xs or (-L * .3, L * .3), wire='steel', wr=.001, can_box=(can[0], can[1]), can_h=can[2], mk='black')
def aether_series_sky_b83():
    """C128 (foto 01: batang 382 px = 180 cm): kop panjang 68 × 4 × 4,5 (dulu 60), DUA kawat 61 cm terpisah tepat di dalam ujung kop
    (dulu ±54 = 108 cm terpisah, di luar kop), jatuh 105 cm (foto: jarak kop–batang 0,59 × panjang; dulu 60); batang 180 × 4 × 4 resmi,
    ujung walnut."""
    linear_pendant(1.8, .04, .04, ends='walnut', drop=1.05, can=(.68, .04, .045), xs=(-.305, .305))
def sky_linear(L, W, H, rc, mk, xs, wire, wr, grip):
    """C114 R150/R100 (foto 01/03/05/06): badan aluminium hitam (R150 sudut denah membulat r3 & tepi atas membulat; R100 profil persegi
    bertekstur sikat), diffuser akrilik putih masuk 1,2 mm di dalam bibir hitam bawah, 2 sling dengan pengunci di batang & dudukan plafon
    kecil (dulu: kotak kanopi panjang & sling di ±36 cm). C128 (foto 01 diperbesar): pengunci = KERUCUT hitam ø1,2 → ø0,45 setinggi 1,8
    di atas batang (dulu silinder krom/hitam ø0,7–0,8)."""
    tb = min(.006, H * .12)
    loft(rrect(L / 2, W / 2, rc, 10), [(.0065, .004), (.0065, .0006), (.0048, 0), (.0016, .0004), (0, .0028), (0, H - tb), (tb * .29, H - tb * .29), (tb, H)],
         mk, along='u')
    loft(rrect(L / 2 - .0068, W / 2 - .0068, max(rc - .0068, .001), 10), [(0, .0012), (0, .0036)], 'diffuser')
    for x in xs:
        lathe([(0, H - .001), (.006, H - .001), (.0058, H + .003), (.0034, H + .015), (.0023, H + .018), (0, H + .018)], 'black', 24, c=(x, 0, 0))
        lathe([(wr, H + .017), (wr, H + .6)], wire, 12, c=(x, 0, 0))
        rod(.0085, H + .6, H + .63, grip[2], c=(x, 0), seg=32)
def aether_sky_r150(): sky_linear(1.2, .15, .055, .03, 'black', (-.2, .2), 'steel', .0012, (.0042, .024, 'chrome'))
def aether_sky_r100(): sky_linear(1.2, .10, .04, .007, 'black satin', (-.24, .24), 'cable', .0013, (.0035, .018, 'black'))   # C128: r sudut ≥ sisipan bibir (dulu 2,5 mm → sudut terlipat)
def aether_cloud_sq2():
    """C114 (foto 01/03/05/06): pelat dinding tegak 6,2 × 2,4 × 10,5 + kepala balok persegi 6,4 × 6,4 × 8,5 di DEPAN pelat, berengsel
    pada sumbu mendatar di atas pelat (pin) dan dimiringkan 45° (lensa ke depan-bawah); lensa bundar cekung dengan reflektor + LED.
    Dulu: kubus diputar 45° dua sumbu (berbentuk berlian)."""
    rbox(.06, .022, .11, (0, -.011, .055), 'black', r=.003, b=.0018)
    P = V((0, -.0275, .097)); T = mathutils.Matrix.Translation(P) @ mathutils.Matrix.Rotation(math.radians(-45), 4, 'X')
    hb = .078; w = .058; top = .006
    xform(rbox(w, w, hb, (0, -w / 2, top - hb / 2), 'black', r=.0028, b=.002), T)
    # lensa: bingkai menonjol 4 mm di muka bawah kepala, reflektor krom cekung + LED (profil dari tengah ke luar → normal ke bawah/dalam)
    lens = lathe([(0, -.0016), (.0112, -.0016), (.0118, -.002), (.0148, -.0026), (.0178, -.0036), (.019, -.004), (.02, -.0034), (.0203, -.002), (.0203, .001)],
                 ['bulb', 'chrome', 'black'], 64, c=(0, -w / 2, top - hb), mats=[0, 1, 1, 1, 2, 2, 2, 2], recalc=False)
    xform(lens, T)
    rod(.0085, 0, .006, 'black', axis=TO_FRONT, base=(0, -.0218, .097), seg=32)
    for sd in (-1, 1): rod(.0032, 0, .002, 'chrome', axis=ROT_Y(sd * math.pi / 2), base=(sd * .0295, -.011, .097), seg=16)   # C128: menonjol 1,5 mm (dulu 0,7 → z-fighting)
def aether_cloud_ae2():
    """C128 (foto 01/04/05/06, pemilik: "kerikil cembung seperti lensa, bertebal, berdiri dari dinding"): kerikil 20 × 20 = LENSA —
    muka depan cembung 0,9 cm, tepi tebal 0,9 cm bertepi membulat, punggung cembung 2,0 cm (foto 01: badan bulat terlihat di belakang
    pelat); kotak dudukan 10,6 × 8 × 7 di dinding (foto 06), jendela LED di muka ATAS (cahaya menyapu dinding di atas kerikil, foto 02/03/04).
    Tebal total 10 (resmi). Dulu: pelat datar 1 cm."""
    P = a_pebble()
    prof = [(.07, 0), (.055, .0045), (.04, .0086), (.027, .0123), (.016, .0154), (.0075, .0177), (.0028, .0191), (.0008, .0201), (0, .0216),
            (0, .0263), (.0008, .0278), (.0028, .0288), (.009, .030), (.022, .0318), (.04, .0337), (.058, .0349), (.07, .0353)]
    o = loft(P, prof, 'black', c=(0, -.0647, .1), axis=TO_FRONT)
    for p in o.data.polygons: p.use_smooth = True   # tutup lensa ikut halus (tanpa garis kerikil kecil di muka depan)
    zb = .112; rbox(.106, .08, .07, (0, -.035, zb), 'black', r=.004, b=.002, axis=TO_FRONT)
    box(.082, .04, .003, (0, -.036, zb + .0405), 'black gloss', .0006)   # bingkai jendela
    box(.072, .032, .0016, (0, -.036, zb + .0428), 'led', 0)
def aether_cloud_ae8():
    """C128 (foto 01/03/05/07): kubah semen berbintik ø12 × 4,2 di dinding + bola opal ø11,5 SETINGGI pusat kubah, bergeser 4,5 cm ke kanan
    (foto 01: pusat bola 0,4 × ø kubah dari pusat kubah); kedalaman total 16 (resmi 12 × 16); dudukan G9 hitam pendek di antaranya.
    Dulu: geser 1,4 cm, kedalaman 15."""
    a, h = .06, .042; Rs = (a * a + h * h) / (2 * h); al = math.asin(a / Rs)
    dome = [(Rs * math.sin(al * k / 24), Rs * math.cos(al * k / 24) - (Rs - h)) for k in range(24, -1, -1)]
    prof = [(0, 0), (a - .0025, 0), (a - .0004, .0007)] + [(r, z) for r, z in dome if z > .0016] + [(0, h)]
    lathe(prof, 'cement', 96, c=(0, 0, a), axis=TO_FRONT)
    rs, ox = .0575, .045; yc = .16 - rs; zs = math.sqrt(Rs * Rs - ox * ox) - (Rs - h)
    rod(.009, 0, yc - zs - rs * .6, 'black', axis=TO_FRONT, base=(ox, -(zs - .004), a), seg=24)
    sphere(rs, (ox, -yc, a), 'frost', seg=64)
def aether_sky_v3():
    """C128 (foto 01/05/06, ukur foto 01: 5,7 px/cm): piringan ø30 SANGAT TIPIS (tepi 2,5 mm), bawah sedikit terangkat ke tepi (3 mm,
    "upturned") dengan diffuser putih rata & bibir hitam; atas naik landai (0,9 cm di r 13 → 2,5 cm di r 3) lalu melengkung tajam ke
    leher runcing ø1,8 → ø0,6 setinggi 18 cm (dulu leher ø1,9 di 8 cm, bibir tebal 4–6 mm)."""
    prof = [(0, 0), (.06, .0004), (.10, .0013), (.13, .0025), (.1435, .0033),
            (.1446, .0031), (.1478, .0034), (.1496, .0041), (.1502, .0050), (.1498, .0061), (.1488, .0067), (.145, .0071), (.13, .0087), (.104, .0124),
            (.074, .0168), (.05, .0203), (.039, .022), (.03, .0236), (.022, .0256), (.016, .0287), (.0125, .0336), (.0106, .040), (.0094, .048),
            (.0085, .058), (.0076, .074), (.0067, .098), (.0059, .116), (.0051, .135), (.0043, .152), (.0035, .172), (.003, .18), (.0022, .1815), (0, .1815)]
    lathe(prof, ['diffuser', 'black'], 128, mats=[0, 0, 0, 0] + [1] * (len(prof) - 5))
    hang(.1815, .4, can_r=.035, can_h=.015, mk='black')
def aether_cloud_b83():
    """C114 (foto 01/02/05/06): lengan kotak hitam 18 × 4 × 4 SEJAJAR dinding, engsel di 13 cm; kepala 31 × 4,5 (muka) × 7,5 (dalam)
    di depan lengan, miring 35°, cangkang-U hitam bersudut membulat dengan bibir yang melewati sisipan ujung KAYU WALNUT bertekstur;
    diffuser akrilik di muka depan di antara bibir (dulu kotak polos dengan ujung kayu rata)."""
    zc = .1
    rbox(.04, .04, .18, (-.06, -.02, zc), 'black', r=.004, b=.002, axis=ROT_Y(math.pi / 2), along='v')   # C128: lengan 15 cm ke kiri engsel (foto 01: 16)
    rod(.011, 0, .0065, 'black', axis=TO_FRONT, base=(0, -.0395, zc), seg=32)
    L, hz, dy = .31, .045, .075; yc = -.0455 - dy / 2; parts = []
    sec = rrect(hz / 2, dy / 2, .0045, 6)   # penampang: x lokal → z dunia (lebar muka 4,5), y lokal → y dunia (dalam 7,5), z lokal = panjang → x dunia
    R3 = mathutils.Matrix(((0, 0, 1), (0, -1, 0), (1, 0, 0))).to_4x4()
    def secloft(prof, mk):
        o = loft(sec, prof, mk, caps=False); o.data.transform(R3); parts.append(o); return o
    secloft([(0, -L / 2 + .0035), (0, L / 2 - .0035)], 'black')   # cangkang
    for sd in (-1, 1):   # bibir cangkang melewati sisipan kayu (foto 06)
        lip = [(0, L / 2 - .0035), (0, L / 2 - .0005), (.0012, L / 2 + .0002), (.0016, L / 2 - .0005), (.0016, L / 2 - .0035)]
        secloft(lip if sd > 0 else [(d, -z) for d, z in lip[::-1]], 'black')
        parts.append(rbox(hz - .0034, dy - .0034, .015, (sd * (L / 2 - .0095), 0, 0), 'walnut', r=.003, b=.0008, axis=ROT_Y(math.pi / 2)))
    parts.append(box(L - .032, .0022, hz - .008, (0, -dy / 2 - .0002, 0), 'diffuser', .0006))   # akrilik di muka DEPAN (foto 01/05/06)
    T = mathutils.Matrix.Translation((0, yc, zc)) @ mathutils.Matrix.Rotation(math.radians(45), 4, 'Y')   # C128: foto 01/02/03 kepala miring 45° (dulu 35°)
    for o in parts: o.data.transform(T)
def aether_terra_x3():
    """C114 (foto 01/05/06): alas silinder hitam ø12 × 21 bertepi membulat, tiang ø1,5 sampai 101 cm lalu batang ø0,75 sampai kepala,
    kepala drum ø20 × 4 bertepi atas membulat dengan diffuser putih masuk ke dalam bibir; batang menyangga dari tengah diffuser. T135."""
    lathe([(0, 0), (.0585, 0), (.06, .0015), (.06, .2055), (.0592, .2085), (.057, .21), (.012, .21), (0, .21)], 'black', 96)
    rod(.0075, .209, 1.012, 'black', seg=32)
    lathe([(0, 1.011), (.0075, 1.011), (.0045, 1.02), (0, 1.02)], 'black', 32)
    rod(.0037, 1.015, 1.316, 'black', seg=20); rod(.007, 1.312, 1.3175, 'black', seg=24)
    lathe([(.093, 1.318), (.093, 1.3145), (.0955, 1.3105), (.0985, 1.31), (.1, 1.3115), (.1, 1.3445), (.0985, 1.349), (.095, 1.3505), (0, 1.3505)],
          'black', 128, cap=False, recalc=False)
    lathe([(0, 1.3172), (.0932, 1.3172)], 'diffuser', 128, cap=False, recalc=False)
def wall_bar(L, W, D, gap=.015, back='led', vertical=True):   # batang dinding hitam, LED di belakang (sapuan dinding)
    box(W, D, L, (0, -gap - D / 2, L / 2), 'black', .002); box(W * .7, .002, L - .02, (0, -gap + .001, L / 2), back, 0)
    box(W * .5, gap, .05, (0, -gap / 2, L / 2), 'black', .001)
def aether_series_cloud_r7(L=1.7): a_wall_bar(L, .05, .014)
def aether_series_cloud_rx7(): a_wall_bar(1.0, .08, .014)
def aether_series_cloud_m1():   # batang hitam 100,5 × ø1,5 + pelat oval hitam 14 × 6 × 3 + tanduk emas
    yc = -.03; cyl(.0075, 0, 1.005, 'black', c=(0, yc)); box(.004, .002, .98, (0, yc + .0078, .5025), 'led', 0)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=1)
    for v in bm.verts: v.co = V((v.co.x * .03, v.co.y * .015, v.co.z * .07))
    o = put(new_obj('pelat', bm), 'black'); o.data.transform(mathutils.Matrix.Translation((0, yc + .005, .46)))
    for s in (-1, 1):   # tanduk: batang utama + dua cabang
        base = V((0, yc - .012, .47)); p1 = base + V((s * .03, -.004, .05)); p2 = p1 + V((s * .02, 0, .045))
        tube([base, p1, p2], .0028, 'brass', 10); tube([p1, p1 + V((s * .035, -.002, .012))], .0022, 'brass', 8); tube([base + V((s * .012, 0, .02)), base + V((s * .045, -.003, .03))], .002, 'brass', 8)
    cyl(.012, 0, .03, 'black', axis=TO_BACK, base=(0, yc, .46))
def oz(shade='w'):
    """C128 (foto 01/05/06/07/08, ukur foto 07/08 dengan kap ø45): rangka kayu jati bujur sangkar BAWAH 30 × 30, ATAS LEBIH KECIL 17,7 × 17,7
    (foto: atas/bawah 0,59 — dulu sama besar), tinggi rangka 121,5, batang 3 × 3; 4 batang silang dari sudut bawah ke sudut atas seberang
    (bersilang di 63 % tinggi seperti foto); palang tengah atas + tiang kuningan ø1,2; kap drum ø45 × 20 mulai 8,5 cm di atas rangka
    (tinggi total 150 resmi); di dalam kap: fitting kuningan + 3 jari-jari (foto 06), lapisan dalam putih (juga varian hitam, foto 03/08)."""
    a, b, h, t = .15, .0885, 1.215, .03
    def square(s, z):
        for sy in (-1, 1): bar_between((-s, sy * (s - t / 2), z), (s, sy * (s - t / 2), z), t, t, 'wood', up=V((0, 0, 1)))
        for sx in (-1, 1): bar_between((sx * (s - t / 2), -(s - t), z), (sx * (s - t / 2), s - t, z), t, t, 'wood', up=V((0, 0, 1)))
    square(a, t / 2); square(b, h - t / 2)
    bar_between((-(b - t), 0, h - t / 2), (b - t, 0, h - t / 2), t, t * .8, 'wood', up=V((0, 0, 1)))
    ca, cb = a - t / 2, b - t / 2
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):   # pasangan sebidang lewat berdampingan (tidak saling tembus sebidang)
        n = V((1, -1, 0) if sx == sy else (1, 1, 0)).normalized(); o = n * (sx * t / 2)
        p0, p1 = V((sx * ca, sy * ca, t / 2)) + o, V((-sx * cb, -sy * cb, h - t / 2)) + o
        bar_between(p0, p1, t, t, 'wood', up=n)
    zs = h + .085; sk = 'fabric w' if shade == 'w' else 'fabric b'
    rod(.006, h - .005, zs + .0755, 'brass dark', seg=20)
    rod(.015, zs + .075, zs + .125, 'brass dark', seg=32); sphere(.03, (0, 0, zs + .05), 'bulb', seg=32)
    for k in range(3):
        an = 2 * math.pi * k / 3 + .3; tube([V((.012 * math.cos(an), .012 * math.sin(an), zs + .122)), V((.219 * math.cos(an), .219 * math.sin(an), zs + .119))], .0016, 'brass dark', 8)
    torus(.219, .0016, (0, 0, zs + .119), 'brass dark', seg=96, sseg=8)   # cincin fitter
    lathe([(.225, zs), (.225, zs + .2)], sk, 96, cap=False); shell(PARTS[-1], .003)
    lathe([(.2205, zs + .001), (.2205, zs + .199)], 'fabric w', 96, cap=False)
def aether_sky_v1_ceiling_lamp():
    """C128 (foto 01/05/06; kap resmi ø45 × 20, kabel 90): kap drum kain hitam berpiping, LAPISAN DALAM PUTIH (foto 05; dulu emas), atas
    terbuka dengan 4 jari-jari baja ke ring tengah + ring kuningan + selongsong kuningan ø1,2 × 6 (foto 06), fitting + bohlam di dalam;
    kabel kepang hitam 62 cm ke kop hitam ø13 × 2,5 (foto 01: kop/kap 0,29, tinggi total 93)."""
    lathe([(.225, 0), (.225, .2)], 'fabric b', 96, cap=False); shell(PARTS[-1], .003)
    lathe([(.2205, .001), (.2205, .199)], 'fabric w', 96, cap=False)
    for z in (.0012, .1988): torus(.2243, .0017, (0, 0, z), 'black gloss', seg=96, sseg=8)
    for k in range(4):
        an = math.pi / 4 + k * math.pi / 2; tube([V((.014 * math.cos(an), .014 * math.sin(an), .196)), V((.2215 * math.cos(an), .2215 * math.sin(an), .194))], .0013, 'steel', 8)
    rod(.017, .193, .198, 'brass', seg=40); rod(.006, .198, .258, 'brass', seg=24)
    rod(.013, .13, .193, 'white', seg=32); sphere(.027, (0, 0, .11), 'bulb', seg=32)
    hang(.258, .62, can_r=.065, can_h=.025, mk='black', wr=.003)
def aether_series_sky_v2():
    """C128 (foto 01/05/06; resmi ø395 × 40 mm, kop ø10): piringan RATA bersisi tegak ø39,5 × 4 (dulu ø35 berbahu miring = kubah),
    diffuser masuk 2,5 mm di dalam bibir; flens kuningan ø5 + selongsong kuningan ø2,1 × 6 di atas piringan (foto 05/06), batang hitam
    ø0,7 × 61 ke kop hitam ø11 × 2,5 (foto 01: kop/piringan 0,29). Tinggi total 74 (foto 01)."""
    R, H = .1975, .04
    prof = [(0, .0025), (R - .0075, .0025), (R - .006, .0025), (R - .006, .0006), (R - .0045, 0), (R - .0012, .0003), (R, .0018), (R, H - .0025),
            (R - .0007, H - .0007), (R - .0025, H), (0, H)]
    lathe(prof, ['diffuser', 'black'], 128, mats=[0] + [1] * (len(prof) - 2))
    rod(.025, H, H + .003, 'brass', seg=48, b=.0008); rod(.0105, H + .003, H + .063, 'brass', seg=32)
    rod(.0035, H + .062, H + .673, 'black', seg=16)
    lathe([(0, 0), (.051, 0), (.054, .0015), (.055, .004), (.055, .025), (0, .025)], 'black', 64, c=(0, 0, H + .672))
def aether_terra_x4():
    """C128 (foto 01: tinggi 362 px = 180 cm): alas bulat ø26 × 2,8 (foto 53 px; dulu ø32), tiang ø2 di 8 cm dari pusat alas, naik sampai
    135; busur ø1,4 mengikuti titik foto (puncak 180 di 44 cm dari tiang, turun ±52° ke pusat atas kap di 80 cm); kap drum hitam ø42 × 22
    (foto 84 px; dulu ø34 × 19) berlapis dalam opal, fitting + bohlam + LED. Catatan: resmi "180 × 32" tidak cocok dengan foto."""
    lathe([(0, 0), (.126, 0), (.13, .004), (.13, .022), (.1255, .028), (0, .028)], 'black', 96, c=(-.08, 0, 0))
    rod(.016, .028, .06, 'black', seg=32); rod(.01, .058, 1.36, 'black', seg=32); rod(.0125, 1.33, 1.37, 'black', seg=32)
    pts = [V((x, 0, z)) for x, z in ((0, 1.36), (-.015, 1.45), (-.05, 1.547), (-.08, 1.597), (-.13, 1.647), (-.184, 1.697), (-.269, 1.746), (-.443, 1.793),
                                     (-.642, 1.746), (-.711, 1.697), (-.771, 1.647), (-.80, 1.612))]
    arc = a_catmull(pts, 6); tube(arc, .007, 'black', 12)
    end = arc[-1]; d = (end - arc[-2]).normalized(); tip = end + d * .02; tube([end, tip], .0055, 'chrome', 10)
    cx, top = tip.x, tip.z - .004
    lathe([(.21, top - .22), (.21, top)], 'fabric b', 96, c=(cx, 0, 0), cap=False); shell(PARTS[-1], .003)
    lathe([(.205, top - .218), (.205, top - .002)], 'opal', 96, c=(cx, 0, 0), cap=False)
    rod(.21, top - .004, top, 'black', c=(cx, 0), seg=96)
    rod(.022, top - .03, top - .004, 'black', c=(cx, 0), seg=32); rod(.028, top - .06, top - .03, 'bulb', c=(cx, 0), seg=32)
    rod(.2035, top - .1, top - .098, 'led', c=(cx, 0), seg=96)   # cakram LED 1,5 mm dari lapisan dalam (tidak melayang, tidak sebidang)
def aether_cloud_q1():
    """C128 (foto 01/05/06; resmi lebar 9 × tinggi 40): cincin stadion dari PITA PIPIH logam perunggu gelap mengkilap (tebal 0,7, dalam
    2,2 — foto 06), muka DALAM = diffuser LED; kabel tunggal dari puncak + grommet, kanopi hitam. Dulu: tabung bulat hitam ø1,3."""
    SPEC.setdefault('a bronze', ('dark bronze metal', '#7d6b5d', 1, .22, None, None))
    t, dp, W, Ht = .007, .022, .09, .40; R = (W - t) / 2; s = (Ht - W) / 2; zc = Ht / 2
    path = []
    for k in range(4): path.append((V((R, 0, -s + 2 * s * k / 4)), V((1, 0, 0))))
    for k in range(24): a = math.pi * k / 24; path.append((V((R * math.cos(a), 0, s + R * math.sin(a))), V((math.cos(a), 0, math.sin(a)))))
    for k in range(4): path.append((V((-R, 0, s - 2 * s * k / 4)), V((-1, 0, 0))))
    for k in range(24): a = math.pi + math.pi * k / 24; path.append((V((R * math.cos(a), 0, -s + R * math.sin(a))), V((math.cos(a), 0, math.sin(a)))))
    e = .001; sec = [(t / 2, -dp / 2 + e), (t / 2, dp / 2 - e), (t / 2 - e, dp / 2), (-t / 2 + e, dp / 2), (-t / 2, dp / 2 - e), (-t / 2, -dp / 2 + e), (-t / 2 + e, -dp / 2), (t / 2 - e, -dp / 2)]
    bm = bmesh.new(); lay = bm.loops.layers.uv.verify(); B = V((0, 1, 0)); rings = []; acc = [0.0]
    for i in range(1, len(path) + 1): acc.append(acc[-1] + (path[i % len(path)][0] - path[i - 1][0]).length)
    per = [0.0]
    for j in range(1, len(sec) + 1): per.append(per[-1] + math.hypot(sec[j % len(sec)][0] - sec[j - 1][0], sec[j % len(sec)][1] - sec[j - 1][1]))
    for p, n in path: rings.append([bm.verts.new(p + n * a + B * b + V((0, 0, zc))) for a, b in sec])
    N, S = len(rings), len(sec)
    for i in range(N):
        for j in range(S):
            f = bm.faces.new((rings[i][j], rings[(i + 1) % N][j], rings[(i + 1) % N][(j + 1) % S], rings[i][(j + 1) % S]))
            f.material_index = 1 if j == 4 else 0
            for l, (ii, jj) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[lay].uv = (acc[ii] / .1, per[jj] / .1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); o = put(new_obj('q1', bm), ['a bronze', 'led'])
    for p in o.data.polygons: p.use_smooth = True
    try: o.data.set_sharp_from_angle(angle=math.radians(40))
    except Exception: pass
    rod(.0035, Ht - .001, Ht + .011, 'a bronze', seg=20)
    hang(Ht + .011, .4, can_r=.04, can_h=.015, mk='black')
def aether_series_sky_z1():
    """C128 (foto 01: lebar 367 px = 140 cm; foto 03/05): DUA potong zig-zag tabung hitam ø2,2 bersudut membulat dengan LED di sisi bawah —
    potong kiri: ujung atas kiri → lembah → puncak → ujung bawah; potong kanan dimulai di atas sejajar ujung kiri, lembah → puncak → ujung
    bawah kanan (titik dari foto); 4 kawat: dua tengah ke kop hitam 41 × 5 × 3 (puncak kiri & lembah kanan), dua luar ke dudukan plafon
    kecil (lembah kiri & puncak kanan); tinggi total 80. Dulu: dua garis bersambung tajam, kawat di ujung."""
    kz = .178 / 22.1; Z = lambda z: .011 + z * kz
    P1 = [V((x / 100, 0, Z(z))) for x, z in ((-66.4, 22.1), (-43.9, 4.2), (-18.3, 22.1), (5.7, 1.9))]
    P2 = [V((x / 100, 0, Z(z))) for x, z in ((-10.3, 22.1), (17.2, 1.1), (42.4, 22.1), (69.1, 0.0))]
    for P in (P1, P2):
        C = a_fillet(P, .03, 8); tube(C, .011, 'black', 14)
        Q = []   # LED di sisi bawah tabung, digeser tegak lurus sumbu tabung (menonjol 1,4 mm di semua kaki)
        for i in range(1, len(C) - 1):
            t = (C[i + 1] - C[i - 1]).normalized(); n = V((t.z, 0, -t.x)); n = -n if n.z > 0 else n; Q.append(C[i] + n * .0062)
        tube(Q, .0062, 'led', 10)
    top = .80; ch = .03
    rbox(.41, .05, ch, (-.004, 0, top - ch / 2), 'black', r=.003, b=.002)
    for p, to in ((P1[2], top - ch), (P2[1], top - ch), (P1[1], top - .025), (P2[2], top - .025)):
        lathe([(.0008, p.z + .012), (.0008, to + .002)], 'steel', 8, c=(p.x, 0, 0))
        rod(.0025, p.z + .0095, p.z + .016, 'black', c=(p.x, 0), seg=12)
    for p in (P1[1], P2[2]): rod(.01, top - .025, top, 'black', c=(p.x, 0), seg=24)
def aether_series_magnetic_track_light():
    """C128 (foto 01/02/03/05/10/19/21; pemilik: "rel menempel plafon lalu turun ke dinding"): set peraga 44 × 44 × 110 — rel magnet hitam
    25 × 30 mm turun di dinding 107 cm (modul diffuser 31,5 & grille 23 rata di rel), sambungan V90 di sudut plafon, rel plafon 45 cm
    menjauh dari dinding + sambungan L + rel 44 cm ke kanan (foto 01). Modul di rel plafon (26 × 24, menonjol 1,8 cm): grille lipat 6 LED
    miring 30°, spotlight silinder ø4,5 × 12 bergantung miring, grille 10 LED; rel kanan: diffuser 31,5 rata. Dulu: batang gantung 100 cm."""
    H, x0, w, h = 1.10, -.20, .025, .03
    a_rail((x0, -h / 2, (H - h - .006) / 2), H - h - .006, 'z')                        # rel dinding (muka depan y = −0,03), berhenti di bawah sambungan V90
    a_rail((x0, -.22, H - h / 2), .44, 'y')                                            # rel plafon A 44, dari dinding ke depan
    a_rail((x0 + w / 2 + .415 / 2, -.44 + w / 2, H - h / 2), .415, 'x')                # rel plafon B 41,5 (sambungan L di x0, y −0,44)
    box(.036, .036, .006, (x0 + .0055, -.44 + .0175, H - h - .003), 'black', .001)    # sambungan L (36 × 36 × 6) di bawah sudut
    box(.028, .046, .006, (x0, -.026, H - h - .003), 'black', .001)                   # sambungan V90 di sudut dinding–plafon
    box(.028, .006, .046, (x0, -h - .003, H - h - .026), 'black', .001)
    # modul di rel dinding: diffuser 315 (atas) + grille 230 (bawah), rata dengan muka rel
    box(.012, .0016, .315, (x0, -h - .0009, .80), 'diffuser', 0)
    box(.016, .0016, .23, (x0, -h - .0009, .30), 'black gloss', 0)
    a_dots(10, (x0, -h - .0017, .197), (0, 0, .023), .0042, face='-y')
    # rel A: grille lipat 6 LED (adaptor + blok miring 30° pada sumbu rel)
    zb = H - h
    box(.026, .11, .012, (x0, -.095, zb - .006), 'black', .001)
    T = mathutils.Matrix.Translation((x0, -.095, zb - .012)) @ mathutils.Matrix.Rotation(math.radians(30), 4, 'Y')
    blk = box(.026, .108, .022, (0, 0, -.012), 'black', .0012); xform(blk, T)
    for k in range(6): xform(rod(.0045, -.0242, -.022, 'bulb', c=(0, -.045 + k * .018), seg=16), T)
    # spotlight: adaptor di rel, leher, silinder ø4,5 × 12 miring 15°
    box(.026, .042, .014, (x0, -.205, zb - .007), 'black', .001)
    T = mathutils.Matrix.Translation((x0, -.205, zb - .014)) @ mathutils.Matrix.Rotation(math.radians(-15), 4, 'X')
    for o in (rod(.004, -.018, 0, 'black', seg=16), rod(.0225, -.138, -.018, 'black', seg=40),
              lathe([(.0, -.1395), (.0135, -.1395), (.0185, -.134), (.0205, -.134)], ['bulb', 'black gloss'], 40, mats=[0, 1, 1], cap=False, recalc=False)):
        xform(o, T)
    # grille 10 LED di ujung rel A
    box(.026, .23, .018, (x0, -.315, zb - .009), 'black', .0012)
    a_dots(10, (x0, -.214, zb - .018), (0, -.0225, 0), .0045)
    # rel B: diffuser 315 rata
    box(.315, .011, .0016, (x0 + .23, -.44 + w / 2, zb - .0011), 'diffuser', 0)

def a_pebble(half=.1, n=120, rot=-7):   # garis kerikil AE2: segitiga membulat (lebar = tinggi = 2 × half), CCW
    P = []
    for k in range(n):
        t = 2 * math.pi * k / n; r = 1 + .065 * math.cos(3 * t - math.pi / 2)
        P.append(V((r * math.cos(t), r * math.sin(t))))
    R = mathutils.Matrix.Rotation(math.radians(rot), 2); P = [R @ p for p in P]
    xs, ys = [p.x for p in P], [p.y for p in P]; cx, cy, sx, sy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, (max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2
    return [((p.x - cx) / sx * half, (p.y - cy) / sy * half) for p in P]
def a_rail(c, L, axis, w=.025, h=.03):   # rel magnet hitam (penampang w × h) sepanjang sumbu 'x'|'y'|'z', celah gelap di muka bawah/depan
    sx, sy, sz = {'x': (L, w, h), 'y': (w, L, h), 'z': (w, h, L)}[axis]
    box(sx, sy, sz, c, 'black', .0012, long=axis)
    if axis == 'z': box(.011, .0015, L - .006, (c[0], c[1] - h / 2 - .00045, c[2]), 'black gloss', 0)
    else: box(L - .006 if axis == 'x' else .011, .011 if axis == 'x' else L - .006, .0015, (c[0], c[1], c[2] - h / 2 - .00045), 'black gloss', 0)
def a_dots(n, p0, step, r, mk='bulb', face='-z'):   # deretan lensa LED bulat (grille)
    for k in range(n):   # p0 = titik di muka modul; lensa menonjol 1,2 mm
        p = V(p0) + V(step) * k
        if face == '-z': rod(r, p.z - .0012, p.z + .001, mk, c=(p.x, p.y), seg=16)
        else: rod(r, 0, .0017, mk, axis=TO_FRONT, base=(p.x, p.y + .0005, p.z), seg=16)
def a_wall_bar(L, W, D):
    """C128 (foto R7 06/07/08, RX7 04/06): batang dinding = muka depan hitam bersudut membulat + PITA DIFFUSER di keempat sisi (cahaya
    keluar dari samping & ujung → pendar di dinding sekeliling batang) + bibir hitam tipis di dinding. Dulu: pelat 1 cm berdiri 3 cm dari
    dinding dengan LED di belakang & penyangga tengah."""
    fc, lip = .005, .002; dd = D - fc - lip
    box(W - .0016, lip, L - .0016, (0, -lip / 2, L / 2), 'black', .0005)
    rbox(W - .0014, dd, L - .0014, (0, -lip - dd / 2, L / 2), 'diffuser', r=.0015, b=.0005)
    rbox(W, fc, L, (0, -D + fc / 2, L / 2), 'black', r=.0018, b=.0015)
def a_catmull(P, n=8):   # kurva Catmull-Rom melalui titik P (V)
    Q = [P[0]] + list(P) + [P[-1]]; out = []
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        for k in range(n):
            t = k / n; t2, t3 = t * t, t * t * t
            out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-1]); return out
def a_fillet(P, rad, n=6):   # sudut polyline dibulatkan (busur kuadratik)
    out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; d1, d2 = (a - b).normalized(), (c - b).normalized()
        t = min(rad / math.tan(d1.angle(d2) / 2), (a - b).length * .45, (c - b).length * .45); p1, p2 = b + d1 * t, b + d2 * t
        for k in range(n + 1): s = k / n; out.append(p1 * (1 - s) ** 2 + b * 2 * s * (1 - s) + p2 * s * s)
    out.append(P[-1]); return out
def aether_k60(L=.61, kz=.0334, below=0.0):
    """C128 AETHER CLOUD K60 (foto 01/05/06; ukuran dari model SKP pabrik 6,7 × 10,4 × 61): tombol silinder hitam ø6,7 × 10,4 tegak lurus
    dinding, dua bagian dengan alur (bagian depan 4,6), batang hitam ø1,6 (sumbu 2 cm dari muka depan) dengan tutup ujung, strip LED di
    sisi BELAKANG batang (pendar di dinding, foto 01/04). Dulu: ekspor SKP tanpa material LED / UV."""
    r, Lk = .0334, .1043; yr = -(Lk - .02)
    rbox_y = lambda y0, y1, mk: lathe([(0, 0), (r - .0012, 0), (r, .0012), (r, y1 - y0 - .0012), (r - .0012, y1 - y0), (0, y1 - y0)], mk, 64, c=(0, y0, kz), axis=TO_BACK)
    rbox_y(-.058, 0, 'black'); rbox_y(-Lk, -.0592, 'black')   # alur 1,2 mm di antara dua bagian
    z0 = kz - below
    rod(.0081, z0, L - .006, 'black', c=(0, yr), seg=32)
    lathe([(0, L - .0005), (.0084, L - .0005), (.0084, L - .006), (0, L - .006)], 'black gloss', 32, c=(0, yr, 0))
    zl0 = kz + r + .01
    box(.0042, .0012, L - .012 - zl0, (0, yr + .0077, (zl0 + L - .012) / 2), 'led', 0)
    if below: box(.0042, .0012, kz - r - .02 - z0, (0, yr + .0077, (z0 + .008 + kz - r - .012) / 2), 'led', 0)
def aether_k100():
    """C128 AETHER CLOUD K100 (foto 01/04/05; SKP 6,6 × 10,5 × 102): seperti K60, tombol di 14,5–22 cm, batang ø1,7 menembus tombol dan
    berlanjut 14,5 cm di bawahnya (foto 01: 55 px = 14,5 cm), LED di sisi belakang di atas & di bawah tombol."""
    aether_k60(L=1.02, kz=.1825, below=.1825)
def aether_standing():
    """C128 AETHER Standing Side Floor Lamp (foto 01/05/06; SKP ø21,3 × 163,2; resmi tabung T150 × ø1,6): alas bulat hitam ø21,3 × 1,6
    bertepi membulat, selongsong hitam ø1,8 sampai 9 cm, TABUNG DIFFUSER putih ø1,8 sepanjang 151 cm (foto 05/06: tabung bening-putih,
    bukan hitam), tutup hitam 3,2 cm di puncak. Dulu: ekspor SKP serba hitam tanpa material LED / UV."""
    lathe([(0, 0), (.1035, 0), (.1065, .002), (.1065, .012), (.1045, .0153), (.101, .016), (0, .016)], 'black', 96)
    rod(.009, .015, .09, 'black', seg=32)
    rod(.0088, .089, 1.60, 'diffuser', seg=32)
    lathe([(0, 1.599), (.009, 1.599), (.009, 1.629), (.0075, 1.632), (0, 1.632)], 'black', 32)
BUILD_Y3 = {
    'aether-series-sky-b83': aether_series_sky_b83, 'aether-sky-r150': aether_sky_r150, 'aether-sky-r100': aether_sky_r100, 'aether-cloud-sq2': aether_cloud_sq2,
    'aether-series-cloud-r7': lambda: aether_series_cloud_r7(1.7), 'aether-series-cloud-r7|100cm': lambda: aether_series_cloud_r7(1.0),
    'aether-series-cloud-rx7': aether_series_cloud_rx7, 'aether-cloud-ae2': aether_cloud_ae2, 'aether-series-cloud-m1': aether_series_cloud_m1,
    'aether-cloud-ae8': aether_cloud_ae8, 'aether-sky-v3': aether_sky_v3, 'aether-cloud-b83': aether_cloud_b83, 'aether-terra-x3': aether_terra_x3,
    'oz-floor-lamp-stand': lambda: oz('w'), 'oz-floor-lamp-stand|black': lambda: oz('b'), 'aether-sky-v1-ceiling-lamp': aether_sky_v1_ceiling_lamp,
    'aether-series-sky-v2': aether_series_sky_v2, 'aether-terra-x4': aether_terra_x4, 'aether-cloud-q1': aether_cloud_q1,
    'aether-series-sky-z1': aether_series_sky_z1, 'aether-series-magnetic-track-light': aether_series_magnetic_track_light,
}
BUILD_Y3.update({'aether-k60': aether_k60, 'aether': aether_k100, 'aether-standing-side-floor-lamp': aether_standing})   # C128: dulu ekspor SKP (aether-k60 = produk 'aether', aether = produk 'aether-cloud-k100')
BUILD.update(BUILD_Y3)

ids = list(BUILD) if which == ['all'] else which
for key in ids:
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); PARTS.clear(); _mb.clear()
    BUILD[key]()
    pid, var = (key.split('|') + [None])[:2]
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS: o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]; bpy.ops.object.join(); ob = bpy.context.active_object; ob.name = pid
    out = os.path.join(root, 'assets/items', pid, 'model.glb' if not var else 'model-' + var + '.glb'); os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_extras=True, export_image_format='WEBP')
    print('LAMP', key, 'cm', [round(x * 100, 1) for x in ob.dimensions], 'tris', sum(len(p.vertices) - 2 for p in ob.data.polygons), round(os.path.getsize(out) / 1024), 'KB', flush=True)
