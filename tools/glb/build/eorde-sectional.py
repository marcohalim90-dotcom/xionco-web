# EORDE Sectional (31 Des 2026, pemilik: "kalau aku ganti variant, kenapa ga berubah 3dnya? engsel belakangnya juga
# seharusnya silver ... benerin") — 24 model: 8 susunan (foto toko 06–29, tampak atas) x 0 / 1 / 2 mesin.
#   blender -b --factory-startup --python tools/glb/build/eorde-sectional.py -- <root situs> [susunan ...] [--render dir]
#   hasil: assets/items/eorde/model-<susunan>-<mesin>.glb (dipakai v10 lewat normCatalog; model.glb lama tidak disentuh)
#
# Ukuran modul resmi (xionco.shop + pemilik C96–C97): 1 seater tanpa tangan 77 x 100 x 80, dengan tangan 96 (tangan 19),
# sudut 120 x 120, tinggi dudukan 44, kaki karet 3. Chaise: foto 09 (tampak atas) dalam chaise / dalam modul = 2,05 → 205 cm.
# 1 Jan 2027 (pemilik: "coba buka di youtube. xionco sofa eorde, yang di upload mbtech. pelajari sofanya itu di sana"): bentuk &
# gerak mengikuti BARANG ASLI di video MBtech TV — youtube.com/shorts/BY8tnj9ZO4g (27–34 dtk) & watch?v=KkPT3JZi-B4 (1:22–2:32),
# diukur dari frame (posisi kamera dihitung dari kotak lengan). Foto toko 04/05 (render) kalah bila berbeda:
#   • sandaran tegak ±21° (dulu 35°), tebal 8,5; rangka di belakangnya 26 cm, bercelah untuk engsel, jahitan memanjang di atasnya;
#   • engsel SILVER per ujung bantal kepala (±9 cm dari tepi): pelat tegak 3 baut + dua bilah melengkung keluar dari celah rangka;
#   • bantal kepala rebah rata, saat terbuka BERDIRI hampir tegak ±3–4 cm di atas sandaran; sandaran TIDAK rebah;
#   • dudukan + sandaran + rangka maju ±2,5 cm & turun ±2–3 cm bersama mesin;
#   • sandaran kaki 3 bagian (bantal utama = panel depan saat tertutup, bantal pengisi, bibir bawah), pipi 4,5 cm di sisi dalam;
#   • jahitan benang lebih terang dari kulit, remote silver berkabel spiral di celah kursi bermesin.
# Bagian bergerak = node kosong 'xcm_*' ber-extras xc_motion (group per kursi; urutan bawah → atas lewat wait/until; open: tampil
# terbuka sejak awal, klik / Animate menutupnya). Isi bagian = anak node itu, supaya morph varian tidak menggeser dua kali.
# Mesh dipakai bersama antar modul (instancing) → file kecil & varian berubah di tempat (bagian yang sama bergeser).
import bpy, bmesh, sys, os, math, mathutils, mathutils.bvhtree, time
V, Mx = mathutils.Vector, mathutils.Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
root = os.path.abspath(argv[0])
rdir = argv[argv.index('--render') + 1] if '--render' in argv else None
only = [a for a in argv[1:] if not a.startswith('--') and a != rdir]
glb = os.path.join(root, 'tools', 'glb'); sys.path.insert(0, glb)
import upholstery as U
U.ROOT = root
bpy.ops.wm.read_factory_settings(use_empty=True); U.PARTS.clear(); U.MATS.clear()
U.SPEC['silver'] = ('engsel silver', '#c3c6ca', 1, .20, 'baked')      # video: bilah & pelat krom mengilap
U.SPEC['steel'] = ('rangka mesin baja', '#3a3c3f', 1, .45, 'baked')     # video: rangka mesin gelap
U.SPEC['thread'] = ('benang jahit', '#a7a195', 0, .75, 'fabric')        # role fabric + part thread: ikut warna varian, sedikit lebih terang (world.js)
U.SPEC['void'] = ('rongga mesin', '#141414', 0, .8, 'baked')
F = U.leather('#7e776a')                                               # MBtech Premium Carrera Champignon (MBPC 1007), video
U.M('thread')['part'] = 'thread'

W, ARM, CO, CH = .77, .19, 1.20, 2.05                      # modul, tangan, sudut, chaise
ZF, ZP, ZB, ZS, ZR, ZH = .03, .055, .255, .44, .693, .80    # karet, bawah panel depan, atas badan, atas dudukan, atas rangka, puncak
PB, PT, T = (.03, .40), (.145, .70), .085                  # muka panel sandaran (y, z) bawah → atas, tebal
PHI = math.atan2(PT[0] - PB[0], PT[1] - PB[1])
CK = .045                                                  # pipi kain di sisi dalam sandaran kaki
LIBR = {}


def fuse(name, n0, pivot=(0, 0, 0)):
    """gabung bagian sejak PARTS[n0] → satu mesh pustaka bernama name, titik asal di pivot."""
    obs = U.PARTS[n0:]; del U.PARTS[n0:]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.active_object; me = o.data; me.transform(Mx.Translation(-V(pivot))); me.name = name
    bpy.data.objects.remove(o); LIBR[name] = (me, V(pivot))
    print('  modul', name, sum(len(p.vertices) - 2 for p in me.polygons), 'tris', flush=True)


def prism_x(prof, x0, x1, mk, r=.012, name='prism'):
    """profil (y, z) ditarik sepanjang x; tepi dibulatkan."""
    bm = bmesh.new(); vs = [bm.verts.new((x0, y, z)) for y, z in prof]; f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in ex['geom']:
        if isinstance(v, bmesh.types.BMVert): v.co.x = x1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = U._obj(me, mk, name, smooth=False, uv=False)
    md = o.modifiers.new('bv', 'BEVEL'); md.width = r; md.segments = 3; md.limit_method = 'ANGLE'; md.use_clamp_overlap = True
    U._apply(o, 'bv')
    for p in o.data.polygons: p.use_smooth = max(abs(c) for c in p.normal) < .999
    U.uvbox(o, o.data.materials[0].get('uvs', 1.0)); return o


# ---------------------------------------------------------------- jahitan benang (tusuk ±8 mm, jarak 12,5 mm) menempel di permukaan
DASH = []
def dash(p, n, t, L=.0078, w=.0007, h=.0007):
    s = n.cross(t).normalized(); DASH.append((p, n, t, s, L, w, h))
def stitch_ring(o, co, no, keep=lambda p: True, pitch=.0125):
    """potong mesh o dengan bidang (co, no) → tusuk jahitan di sepanjang potongan."""
    bm = bmesh.new(); bm.from_mesh(o.data); bvh = mathutils.bvhtree.BVHTree.FromBMesh(bm)
    r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
    adj = {}
    for e in r['geom_cut']:
        if isinstance(e, bmesh.types.BMEdge): a, b = e.verts; adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    seen = set()
    for v0 in list(adj):
        if v0 in seen: continue
        ring, prev, cur = [], None, v0
        while cur not in seen:
            seen.add(cur); ring.append(cur.co.copy()); nx = [w for w in adj[cur] if w is not prev and w not in seen]
            if not nx: break
            prev, cur = cur, nx[0]
        if len(ring) < 6: continue
        ring.append(ring[0]); acc = 0.0
        for a, b in zip(ring, ring[1:]):
            d = (b - a).length
            while acc <= d and d > 1e-9:
                p = a.lerp(b, acc / d); acc += pitch
                if keep(p):
                    q, n, *_ = bvh.find_nearest(p); t = (b - a).normalized(); t = (t - n * t.dot(n)).normalized(); dash(p, n, t)
            acc -= d
    bm.free()
def stitch_line(a, b, n, pitch=.0125):
    a, b, n = V(a), V(b), V(n); L = (b - a).length; t = (b - a) / L; k = int(L / pitch)
    for i in range(k): dash(a + t * ((i + .5) * L / k), n, t)
def threads():
    """semua tusuk yang terkumpul → satu mesh benang (6 segitiga per tusuk)."""
    if not DASH: return None
    vs, fs = [], []
    for p, n, t, s, L, w, h in DASH:
        k = len(vs); e = p - n * .0004
        vs += [e - t * L / 2 - s * w, e + t * L / 2 - s * w, e + t * L / 2 + s * w, e - t * L / 2 + s * w, p - t * L * .32 + n * h, p + t * L * .32 + n * h]
        fs += [(k, k + 1, k + 5, k + 4), (k + 2, k + 3, k + 4, k + 5), (k + 1, k + 2, k + 5), (k + 3, k, k + 4)]
    DASH.clear(); me = bpy.data.meshes.new('benang'); me.from_pydata(vs, [], fs); me.update(); return U._obj(me, 'thread', 'benang')


def _prof(y0, y1, z0, z1, r, crown, ins=0.0, seam=False):
    """keliling (y, z) kotak membulat: muka depan (bawah → atas), atas, belakang, bawah. crown = cembung tiap muka; ins = menyusut ke dalam."""
    y0, y1, z0, z1 = y0 + ins, y1 - ins, z0 + ins, z1 - ins; rr = [max(q - ins, .0006) for q in r]; out = []
    A, C, E, G = (y0, z0), (y0, z1), (y1, z1), (y1, z0)
    F4 = [((A[0], A[1] + rr[0]), (C[0], C[1] - rr[1]), (-1, 0), (C[0] + rr[1], C[1] - rr[1]), rr[1], math.pi),
          ((C[0] + rr[1], C[1]), (E[0] - rr[2], E[1]), (0, 1), (E[0] - rr[2], E[1] - rr[2]), rr[2], math.pi / 2),
          ((E[0], E[1] - rr[2]), (G[0], G[1] + rr[3]), (1, 0), (G[0] - rr[3], G[1] + rr[3]), rr[3], 0),
          ((G[0] - rr[3], G[1]), (A[0] + rr[0], A[1]), (0, -1), (A[0] + rr[0], A[1] + rr[0]), rr[0], -math.pi / 2)]
    base = [(z1 - z0), (y1 - y0), (z1 - z0), (y1 - y0)]
    for i, (p, q, n, c, rad, a0) in enumerate(F4):
        m = max(3, int((base[i] + 2 * ins) / .075 + .5 + 1e-5))
        for k in range(m + 1):
            t = k / m; out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
        for k in ((.12, .25, .38, .44, .5, .56, .62, .75, .88) if seam and i == 0 else (.17, .33, .5, .67, .83)):   # busur tepi; seam: alur jahitan di tengah tepi depan-atas
            a = a0 - k * math.pi / 2; rq = rad - (.0024 if seam and i == 0 and k == .5 else 0); out.append((c[0] + rq * math.cos(a), c[1] + rq * math.sin(a)))
    cy, cz, hy, hz = (y0 + y1) / 2, (z0 + z1) / 2, (y1 - y0) / 2, (z1 - z0) / 2; res = []
    for y, z in out:                                                # cembung menyeluruh: garis singgung tetap menyambung di tepi
        u, v = (y - cy) / hy, (z - cz) / hz; a, b = max(0, 1 - v * v), max(0, 1 - u * u)
        res.append((y - crown[0] * a * (1 - u) / 2 + crown[2] * a * (1 + u) / 2, z + crown[1] * b * (1 + v) / 2 - crown[3] * b * (1 - v) / 2))
    return res


def block(x0, x1, y0, y1, z0, z1, r, crown=(.004, .006, .003, .001), r2=.020, cx=.005, ends=(1, 1), seam=False, seed=0, name='pad'):
    """Bantal kulit kencang (video MBtech: muka rata sedikit cembung, tepi membulat, panel ujung dengan jahitan): penampang y–z ditarik
    sepanjang x, mengecil di kedua ujung (radius r2) dengan alur jahitan. Ukuran luar = kotak yang diminta. r: angka atau 4 radius
    (depan-bawah, depan-atas, belakang-atas, belakang-bawah)."""
    from mathutils import noise
    r = r if isinstance(r, tuple) else (r,) * 4; bx = (y0 + crown[0] + cx, y1 - crown[2] - cx, z0 + crown[3], z1 - crown[1] - cx)
    P = lambda ins: _prof(*bx, r, crown, ins, seam)
    st = []                                                         # (x, susut)
    def end(x, d):
        e = [(x + d * r2 * (1 - math.cos(a)), r2 * (1 - math.sin(a))) for a in [math.pi / 2 * k / 5 for k in range(6)]]
        return e + [(x + d * (r2 + .0028), .0022), (x + d * (r2 + .0056), 0)]
    L = end(x0, 1) if ends[0] else [(x0, 0)]; Rr = end(x1, -1)[::-1] if ends[1] else [(x1, 0)]
    a, b = L[-1][0], Rr[0][0]; m = max(4, int(round((b - a) / .085)))
    st = L + [(a + (b - a) * k / m, None) for k in range(1, m)] + Rr
    bm = bmesh.new(); rings = []; uvv = []
    for x, ins in st:
        u = (x - a) / (b - a); g = -cx * (1 - abs(2 * u - 1) ** 2.6) if ins is None else ins
        pr = P(g); rings.append([bm.verts.new((x, y, z)) for y, z in pr])
    n = len(rings[0]); q = P(0); acc = [0.0]
    for i in range(n): acc.append(acc[-1] + math.dist(q[i], q[(i + 1) % n]))
    uv = bm.loops.layers.uv.new('UVMap'); sc = U.M(F).get('uvs', 1.0)
    for i in range(len(rings) - 1):
        for k in range(n):
            f = bm.faces.new((rings[i][k], rings[i + 1][k], rings[i + 1][(k + 1) % n], rings[i][(k + 1) % n]))
            for lp, (xi, kk) in zip(f.loops, ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))): lp[uv].uv = (st[xi][0] / sc, acc[kk] / sc)
    for ring in (rings[0], rings[-1][::-1]):
        f = bm.faces.new(ring)
        for lp in f.loops: lp[uv].uv = (lp.vert.co.y / sc, lp.vert.co.z / sc)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.normal_update()
    if seed:                                                        # beda halus antar bantal (≤ 1,2 mm)
        off = V((seed * 3.17, seed * 7.31, seed * 1.93))
        for v in bm.verts: v.co += v.normal * (.0012 * noise.noise(v.co * 5.0 + off))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return U._obj(me, F, name, smooth=True, uv=False)


def end_stitch(o, x0, x1, r2, ends, show):
    """benang ±9 mm dari jahitan panel ujung."""
    for on, x in zip(ends, (x0 + r2 + .0115, x1 - r2 - .0115)):
        if on: stitch_ring(o, (x, 0, 0), (1, 0, 0), show)


def back_pad(x0, x1, ends=(1, 1), seed=2):
    h = math.hypot(PT[0] - PB[0], PT[1] - PB[1]); n = V((0, -math.cos(PHI), math.sin(PHI)))
    o = block(x0, x1, -T, 0, -h / 2, h / 2, (.03, .034, .030, .02), (.007, .003, .001, 0), .017, .003, ends, seed=seed, name='backpad')
    c = V((0, (PB[0] + PT[0]) / 2, (PB[1] + PT[1]) / 2))            # tengah muka depan; muka depan lokal = y −T
    o.data.transform(Mx.Translation(c) @ Mx.Rotation(-PHI, 4, 'X') @ Mx.Translation((0, T, 0))); o.data.update()
    end_stitch(o, x0, x1, .017, ends, lambda p: p.z > ZS + .004 and (p - c).dot(n) > -.045); return o


HY0, HY1, HZ0, HZ1 = .216, .466, .70, .80                  # bantal kepala rebah
def head_pad(x0, x1, ends=(1, 1), under=False, seed=4):
    o = block(x0, x1, HY0, HY1, HZ0, HZ1, (.030, .036, .036, .030), (.005, .006, .005, .002), .014, .003, ends, seed=seed, name='head')
    end_stitch(o, x0, x1, .014, ends, lambda p: under or p.z > HZ0 + .012); return o


def seat_pad(x0, x1, y0, y1, seed=0):
    o = block(x0, x1, y0, y1, ZB - .003, ZS, (.014, .024, .02, .02), (.006, .009, 0, 0), .026, .0035, (1, 1), seam=True, seed=seed, name='seatpad')
    stitch_ring(o, (0, y0 + .031, 0), (0, 1, 0), lambda p: p.z > ZS - .03 and x0 + .03 < p.x < x1 - .03); return o


SB = .115                                                          # ujung belakang dudukan (di bawah sandaran)
FRAME = [(.5, ZB - .02), (.5, ZR), (.234, ZR), (.045, ZB - .02)]   # rangka sandaran (video: dalam ±26 cm di atas)
GX = .003                                                          # celah antar modul (garis gelap di foto)


def feet(x0, x1, y0, y1, top=ZP + .003):                           # video: kaki bulat hitam, sedikit masuk dari tepi
    for x in (x0 + .055, x1 - .055):
        for y in (y0 + .06, y1 - .06): U.lathe([(.015, 0), (.018, .003), (.018, top)], 'plastic', seg=14, c=(x, y, 0), name='foot')


# ---------------------------------------------------------------- engsel (bidang y–z; posisi tertutup). Satu per ujung bantal kepala
HX = (.09, W - .09)
OPEN = 1.43                                                        # bantal kepala: rebah → berdiri (condong ±8°)
P1, Q1, R1 = (HY0 + .040, .691), (HY0 + .066, .691), (HY0 + .094, .691)   # baut bawah, tengah, atas (saat berdiri)
def rot2(p, c, a): y, z = p[0] - c[0], p[1] - c[1]; return (c[0] + y * math.cos(a) - z * math.sin(a), c[1] + y * math.sin(a) + z * math.cos(a))
def swing(a, b, t):
    """poros maya: lingkaran lewat a (tertutup) & b (terbuka), pusat t meter di depan garis a–b → (pusat, sudut)."""
    dy, dz = b[0] - a[0], b[1] - a[1]; L = math.hypot(dy, dz); c = ((a[0] + b[0]) / 2 - dz / L * t, (a[1] + b[1]) / 2 + dy / L * t)
    return c, 2 * math.atan2(L / 2, t)
P1o = (.236, .768); CA, AA = swing(P1, P1o, .12)
Q1o = rot2((Q1[0] - P1[0] + P1o[0], Q1[1] - P1[1] + P1o[1]), P1o, OPEN); CB, AB = swing(Q1, Q1o, .115)
def strip(path, w, t, x, mk, name='bilah'):
    """bilah pipih di bidang y–z: lebar w, tebal t, ujung terakhir membulat."""
    P = [V((0, y, z)) for y, z in path]; N = []
    for i in range(len(P)):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); N.append(V((0, -d.z, d.y)))
    d = (P[-1] - P[-2]).normalized(); cap = [P[-1] + (N[-1] * math.cos(a) + d * math.sin(a)) * (w / 2) for a in [math.pi * k / 8 for k in range(1, 8)]]
    loop = [p + n * w / 2 for p, n in zip(P, N)] + cap + [p - n * w / 2 for p, n in zip(P, N)][::-1]
    return prism_x([(p.y, p.z) for p in loop], x - t / 2, x + t / 2, mk, r=.0007, name=name)
def arc3(a, m, b, n=14):
    """busur lingkaran a → b lewat m."""
    ax, ay, bx, by, cx, cy = *a, *m, *b; d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
    ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d
    uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d
    a0, am, a1 = (math.atan2(p[1] - uy, p[0] - ux) for p in (a, m, b)); r = math.hypot(ax - ux, ay - uy)
    return [(ux + r * math.cos(a0 + (a1 - a0) * i / n), uy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
def bar_a():                                                        # bilah depan: bergeser sepanjang busurnya sendiri keluar dari celah
    a1 = math.atan2(P1o[1] - CA[1], P1o[0] - CA[0]); R = math.hypot(P1o[0] - CA[0], P1o[1] - CA[1]); a0 = a1 - AA - .20
    path = [rot2((CA[0] + R * math.cos(a0 + (a1 - a0) * i / 14), CA[1] + R * math.sin(a0 + (a1 - a0) * i / 14)), CA, -AA) for i in range(15)]
    for x, s in zip(HX, (1, -1)): strip(path, .0135, .0035, x + s * .0042, 'silver')
def bar_b():                                                        # bilah belakang: keluar ±4 cm di belakang bilah depan
    path = [rot2(p, CB, -AB) for p in arc3((.300, .668), (.288, .742), Q1o)]
    for x, s in zip(HX, (1, -1)): strip(path, .0135, .0035, x + s * .0042, 'silver')
def plates():                                                       # pelat tegak + alas di bantal kepala + 3 baut (poros ke samping)
    for x, s in zip(HX, (1, -1)):
        U.rbox(x - .0016, x + .0016, HY0 + .030, HY0 + .108, .6815, .7035, 'silver', r=.0012, seg=2, name='pelat')
        U.rbox(x - .014, x + .014, HY0 + .030, HY0 + .108, .6985, .712, 'silver', r=.0012, seg=2, name='alas')
        for y, z in (P1, Q1, R1):
            for d in (-1, 1):
                o = U.lathe([(.0066, 0), (.0066, .0016), (.0048, .0030), (.0016, .0035)], 'silver', seg=14, name='baut')
                o.data.transform(Mx.Translation((x + (.0060 * s if d == s else -.0016 * s), y, z)) @ Mx.Rotation(d * math.pi / 2, 4, 'Y'))
def slits():                                                        # celah engsel di atas rangka + jahitan di sekelilingnya
    for x in HX:
        U.rbox(x - .0058, x + .0058, HY0 + .024, .366, ZR - .01, ZR + .0006, 'void', r=.0004, seg=1, name='celah')
        for d in (-.0125, .0125): stitch_line((x + d, HY0 + .024, ZR), (x + d, .366, ZR), (0, 0, 1))
    U.tube([(.006, .386, ZR - .0004), (W - .006, .386, ZR - .0004)], .0032, F, seg=8, name='jahit')            # sambungan kulit memanjang
    stitch_line((.012, .377, ZR), (W - .012, .377, ZR), (0, 0, 1))
    for x in (.016, W - .016): stitch_line((x, .25, ZR), (x, .488, ZR), (0, 0, 1))


# ---------------------------------------------------------------- mesin: sandaran kaki 3 bagian, lengan baja, remote
FW = W - CK - .010                                                  # lebar bantal utama
FOOT, FILL, LIP, LINK, BODY = (-.471, .1565), (-.4225, .170), (-.431, .095), (-.20, .16), (-.30, .26)      # poros (y, z) saat tertutup
def pad(w, c, t, h, name, seed=0):
    k = t * .42; return block(-w / 2, w / 2, c[0] - t / 2, c[0] + t / 2, c[1] - h / 2, c[1] + h / 2, k, (.003 if t > .03 else .001,) + (.001, .001, .001), min(k, .014), .002, seed=seed, name=name)
def remote():
    """handset silver berujung gelap + kabel spiral hitam turun di celah depan (video 1:47 & Shorts 0:16)."""
    n = len(U.PARTS); U.rbox(-.021, .021, -.0095, .0095, 0, .100, 'silver', r=.006, seg=3, name='remote')
    U.rbox(-.0205, .0205, -.0092, .0092, .098, .128, 'plastic', r=.006, seg=3, name='ujung')
    for i, (x, z) in enumerate(((-.009, .086), (.009, .086), (-.009, .068), (.009, .068), (0, .050))): U.rbox(x - .0055, x + .0055, -.0112, -.0085, z - .005, z + .005, 'plastic', r=.0012, seg=2, name='tombol')
    tilt = Mx.Translation((0, -.455, .398)) @ Mx.Rotation(-.16, 4, 'X')
    for o in U.PARTS[n:]: o.data.transform(tilt)
    vs, fs, turns, ns = [], [], 34, 7                               # spiral: 3 sisi, 7 ruas per putaran
    N = turns * ns
    for i in range(N + 1):
        a = 2 * math.pi * i / ns; z = .418 - .335 * i / N; c = V((.0062 * math.cos(a), -.5075 + .0062 * math.sin(a), z)); o1 = V((math.cos(a), math.sin(a), 0))
        for k in range(3): b = 2 * math.pi * k / 3; vs.append(c + (o1 * math.cos(b) + V((0, 0, 1)) * math.sin(b)) * .0021)
    for i in range(N):
        for k in range(3): p, q = i * 3 + k, i * 3 + (k + 1) % 3; fs.append((p, q, q + 3, p + 3))
    me = bpy.data.meshes.new('kabel'); me.from_pydata(vs, [], fs); me.update(); U._obj(me, 'plastic', 'kabel')
    U.tube([(0, -.452, .402), (0, -.480, .418), (.004, -.5005, .424), (.006, -.5075, .418)], .0021, 'plastic', seg=4, name='kabel')
    U.tube([(.006, -.5075, .083), (.003, -.500, .070), (0, -.47, .066)], .0021, 'plastic', seg=4, name='kabel')


# ---------------------------------------------------------------- pustaka modul (bingkai lokal: x 0..W, belakang y +.5, depan −.5)
def library():
    t0 = time.time()
    n = len(U.PARTS); feet(0, W, -.5, .5); U.rbox(GX / 2, W - GX / 2, -.497, .5, ZP, ZB, F, r=.014, seg=3, name='base')
    prism_x(FRAME, GX / 2, W - GX / 2, F, name='frame'); fuse('base', n)
    for k, s in (('seatA', 3), ('seatB', 8)):
        n = len(U.PARTS); seat_pad(.004, W - .004, -.5, SB, seed=s); threads(); fuse(k, n, (W / 2, .08, .30))
    n = len(U.PARTS); back_pad(.004, W - .004); threads(); fuse('back', n, (W / 2, .20, .66))
    n = len(U.PARTS); head_pad(.004, W - .004); threads(); fuse('head', n, (W / 2, .34, .75))
    # mesin: badan belakang + pipi di sisi dalam (0 = sisi x 0, 1 = sisi x W), rongga gelap
    for side in (0, 1):
        n = len(U.PARTS); feet(0, W, -.36, .5); U.rbox(GX / 2, W - GX / 2, -.30, .5, ZP, ZB - .006, F, r=.012, seg=3, name='base')
        U.rbox(.012, W - .012, -.304, -.28, ZP + .008, ZB - .012, 'void', r=.002, seg=2, name='rongga')
        x = (GX / 2, CK) if side == 0 else (W - CK, W - GX / 2); U.rbox(*x, -.497, -.29, ZP, ZB - .012, F, r=.012, seg=3, name='pipi')
        fuse('rbase%d' % side, n)
    n = len(U.PARTS); seat_pad(.004, W - .004, -.5, SB, seed=5); back_pad(.004, W - .004); prism_x(FRAME, GX / 2, W - GX / 2, F, name='frame'); slits(); threads()
    fuse('mbody', n, (W / 2,) + BODY)
    n = len(U.PARTS); head_pad(.004, W - .004, under=True); plates(); threads(); fuse('mhead', n, (W / 2,) + P1)
    n = len(U.PARTS); bar_a(); fuse('bilahA', n, (W / 2,) + CA)
    n = len(U.PARTS); bar_b(); fuse('bilahB', n, (W / 2,) + CB)
    n = len(U.PARTS); pad(FW, FOOT, .052, .203, 'foot', 6); fuse('foot', n, (0,) + FOOT)
    n = len(U.PARTS); pad(FW - .06, FILL, .035, .090, 'filler', 7); fuse('filler', n, (0,) + FILL)
    n = len(U.PARTS); pad(FW - .02, LIP, .020, .060, 'lip'); fuse('lip', n, (0,) + LIP)
    n = len(U.PARTS)                                                # lengan baja: tersimpan di dalam badan → maju 33,5 cm
    for x in (-.235, .235):                                         # tiga batang berpotongan, bertemu di baut; ujung belakang tetap di dalam badan saat terbuka
        x2, x3 = x + .0065, x + .013
        U.bar((x, .06, .1033), (x, -.395, .180), .006, 'steel', t2=.028, r=.001); U.bar((x2, .06, .1994), (x2, -.2224, .1332), .006, 'steel', t2=.024, r=.001)
        U.bar((x3, -.2224, .1332), (x3, -.385, .186), .006, 'steel', t2=.024, r=.001)
        for y, z in ((-.180, .1435), (-.2224, .1332)): U.lathe([(.0001, 0), (.009, 0), (.009, .023), (.0001, .023)], 'steel', seg=12, name='baut').data.transform(Mx.Translation((x - .005, y, z)) @ Mx.Rotation(math.pi / 2, 4, 'Y'))
        U.bar((x2, -.392, .178), (x2, -.300, .196), .030, 'steel', t2=.004, r=.001); U.bar((x2, -.295, .150), (x2, -.295, .229), .019, 'steel', t2=.020, r=.001)   # penyangga bantalan dalam
    U.tube([(-.235, -.360, .172), (.248, -.360, .172)], .008, 'steel', seg=8, name='palang'); fuse('link', n, (0,) + LINK)
    n = len(U.PARTS); remote(); fuse('remote', n)
    # tangan: boks bertepi tegas; benang di tepi atas & tepi depan (video 1:27, 2:17)
    n = len(U.PARTS); feet(0, ARM, -.5, .5, ZF + .003); a0, a1, zt = GX / 2, ARM - GX / 2, .62
    U.rbox(a0, a1, -.5, .5, ZF, zt, F, r=.011, seg=3, name='arm')
    for x in (a0 + .015, a1 - .015): stitch_line((x, -.483, zt), (x, .485, zt), (0, 0, 1))
    stitch_line((a0 + .018, -.485, zt), (a1 - .018, -.485, zt), (0, 0, 1))
    for x, d in ((a0, -1), (a1, 1)): stitch_line((x, -.485, .05), (x, -.485, zt - .018), (d, 0, 0)); stitch_line((x, -.482, zt - .015), (x, .485, zt - .015), (d, 0, 0))
    threads(); fuse('arm', n)
    # chaise
    n = len(U.PARTS); feet(0, W, -(CH - .5), .5); U.rbox(GX / 2, W - GX / 2, -(CH - .5) + .003, .5, ZP, ZB, F, r=.014, seg=3, name='base')
    prism_x(FRAME, GX / 2, W - GX / 2, F, name='frame'); fuse('cbase', n)
    n = len(U.PARTS); seat_pad(.004, W - .004, -(CH - .5), SB, seed=11); threads(); fuse('cseat', n, (W / 2, .08, .30))
    # sudut: sudut luar di (0, 0), sayap ke +x dan −y; sambungan serong 45°
    n = len(U.PARTS)
    def miter(o, gap=.002):
        bm = bmesh.new(); bm.from_mesh(o.data)
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(gap, 0, 0), plane_no=(1, 1, 0), clear_inner=True)
        es = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        bmesh.ops.holes_fill(bm, edges=es); bm.normal_update(); bm.to_mesh(o.data); bm.free(); o.data.update()
        for p in o.data.polygons:
            if len(p.vertices) > 6: p.use_smooth = False
    up = Mx.Translation((0, -.5, 0))                                # bingkai modul → dinding belakang di y = 0
    for mk in ('back', 'head', 'frame', 'benang'):
        o = back_pad(0, CO - .004, (0, 1)) if mk == 'back' else head_pad(0, CO - .004, (0, 1)) if mk == 'head' else prism_x(FRAME, 0, CO - GX / 2, F, name='frame') if mk == 'frame' else threads()
        o.data.transform(up)
        if mk != 'benang': miter(o)
        o2 = o.copy(); o2.data = o.data.copy(); bpy.context.collection.objects.link(o2)
        o2.data.transform(Mx(((0, -1, 0, 0), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))); o2.data.flip_normals(); o2.data.update(); U.PARTS.append(o2)
    g = GX / 2
    def poly(pts, z0, z1, r, crown=()):
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, z0)) for x, y in pts]); ex = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in ex['geom']:
            if isinstance(v, bmesh.types.BMVert): v.co.z = z1
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.normal_update()
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=4, profile=.5, affect='EDGES'); bm.normal_update()
        top = max(bm.faces, key=lambda q: (round(q.normal.z, 3), q.calc_area()))
        for th, dp in crown:
            bmesh.ops.inset_region(bm, faces=[top], thickness=th, depth=dp, use_even_offset=True); bm.normal_update()
        me = bpy.data.meshes.new('poly'); bm.to_mesh(me); bm.free(); o = U._obj(me, F, 'poly', smooth=True, uv=False)
        if not crown:
            for p in o.data.polygons: p.use_smooth = max(abs(c) for c in p.normal) < .999
        U.uvbox(o, o.data.materials[0].get('uvs', 1.0)); return o
    poly([(0, -CO + g), (CO - .20, -CO + g), (CO - g, -CO + .20), (CO - g, 0), (0, 0)], ZP, ZB, .014)
    poly([(.30, -CO + .004), (CO - .2015, -CO + .004), (CO - .004, -CO + .2015), (CO - .004, -.30), (.30, -.30)], ZB - .003, ZS - .008, .022,
         crown=((.035, .0035), (.06, .0028), (.09, .0014)))
    zq = ZS - .0075; stitch_line((CO - .215, -CO + .036, zq), (CO - .036, -CO + .215, zq), (0, 0, 1)); threads()
    for x, y in ((.06, -.06), (1.14, -.06), (.06, -1.14), (.93, -1.14), (1.14, -.93)): U.lathe([(.015, 0), (.018, .003), (.018, ZP + .003)], 'plastic', seg=14, c=(x, y, 0), name='foot')
    fuse('corner', n)
    print('pustaka %.0fs' % (time.time() - t0), flush=True)


# ---------------------------------------------------------------- susunan (foto toko 06–29, tampak atas): s kursi, c chaise
LAY = {   # sayap atas (dari sudut ke kanan), sayap kiri (dari sudut ke bawah), sayap kanan (U)
    '5': ('ss', 'ss', None), '6': ('ssc', 'ss', None), '7a': ('sss', 'sss', None), '7b': ('sssc', 'ss', None),
    '7c': ('ssc', 'sss', None), '7d': ('ssc', 'ssc', None), '8': ('ss', 'ss', 'ss'), '9': ('sss', 'ss', 'ss'),
}
def motor_seats(lay):
    """kursi bermesin = kursi biasa paling ujung tiap sayap (foto 01/02: di sebelah tangan). 1 mesin = sayap kiri; 2 mesin = kedua ujung."""
    top, left, right = lay
    last = lambda s: max(i for i, k in enumerate(s) if k == 's')
    a = ('L', last(left)); b = ('R', last(right)) if right else ('T', last(top))
    return [a, b]


def put(mesh, parent, loc=None, name=None):
    me, pv = LIBR[mesh]; o = bpy.data.objects.new(name or mesh, me); bpy.context.collection.objects.link(o)
    o.parent = parent; o.location = pv if loc is None else loc
    return o


def seat(kind, mw, motor, k, side):
    e = bpy.data.objects.new('kursi', None); bpy.context.collection.objects.link(e); e.matrix_world = mw
    if not motor:
        for m in (('cbase', 'cseat') if kind == 'c' else ('base', 'seatA' if k % 2 else 'seatB')) + ('back', 'head'): put(m, e)
        return
    g = 'r%d' % motor
    def mv(mesh, parent, pv, wait, until, amt=None, move=None):   # node kosong bergerak di poros pv (bingkai kursi) + isinya; move dalam sumbu glTF (x, atas, depan)
        o = bpy.data.objects.new('xcm_%s-%s' % (g, mesh), None); bpy.context.collection.objects.link(o); o.parent = parent[0]; o.location = V(pv) - V(parent[1])
        d = {'id': g + '-' + mesh, 'group': g, 'dur': 2.6, 'order': 1, 'wait': wait, 'until': until, 'open': 1, 'axis': 'x'}
        if amt: d['amt'] = amt
        if move: d['move'] = move
        o['xc_motion'] = d; put(mesh, o, (0, 0, 0)); return (o, pv)
    R = (e, (0, 0, 0)); fx = CK + .004 + FW / 2; fx = W - fx if side else fx; f1 = .62
    put('rbase%d' % side, e)
    mv('link', R, (fx,) + LINK, 0, f1, move=[0, .012, .335])
    foot = mv('foot', R, (fx,) + FOOT, 0, f1, amt=-1.34, move=[0, .068, .313])
    mv('lip', foot, (fx,) + LIP, .25, f1, amt=.25, move=[0, -.055, .016])
    mv('filler', R, (fx,) + FILL, 0, f1, amt=-1.38, move=[0, .088, .2075])
    body = mv('mbody', R, (W / 2,) + BODY, 0, f1, amt=-.02, move=[0, -.010, .025])
    ba = mv('bilahA', body, (W / 2,) + CA, .40, 1, amt=AA)
    mv('mhead', ba, (W / 2,) + P1, .40, 1, amt=OPEN - AA)
    mv('bilahB', body, (W / 2,) + CB, .40, 1, amt=AB)
    put('remote', e, (W if side else 0, 0, 0))


def layout(key, nm):
    top, left, right = LAY[key]; ms = motor_seats(LAY[key])[:nm]
    X = CO + W * len(top) + (CO if right else ARM); D = CO + W * len(left) + ARM
    off = Mx.Translation((-X / 2, D / 2, 0)); r90 = Mx.Rotation(math.pi / 2, 4, 'Z')
    def at(x, y, rot=None): return off @ Mx.Translation((x, y, 0)) @ (rot or Mx.Identity(4))
    def plain(mesh, mw): o = put(mesh, None); o.matrix_world = mw @ Mx.Translation(LIBR[mesh][1])
    plain('corner', at(0, 0))
    mo = lambda w, i: (ms.index((w, i)) + 1) if (w, i) in ms else 0
    for i, k in enumerate(top): seat(k, at(CO + W * i, -.5), mo('T', i), i, 0)
    for i, k in enumerate(left): seat(k, at(.5, -(CO + W * (i + 1)), r90), mo('L', i), i + 1, 1)
    plain('arm', at(.5, -D, r90))
    if right:
        plain('corner', at(X, 0, r90.inverted()))
        for i, k in enumerate(right): seat(k, at(X - .5, -(CO + W * i), r90.inverted()), mo('R', i), i, 0)
        plain('arm', at(X - .5, -(D - ARM), r90.inverted()))
    else: plain('arm', at(X - ARM, -.5))
    return X, D


def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)


def pose_open(v=1.0):
    for o in bpy.data.objects:
        d = o.get('xc_motion')
        if not d: continue
        if 'l0' not in o: o['l0'] = list(o.location)
        k = max(0, min(1, (v - d['wait']) / (d['until'] - d['wait']))); m = d.get('move') or (0, 0, 0)
        o.rotation_euler.x = d.get('amt', 0) * k; o.location = V(o['l0']) + V((m[0], -m[2], m[1])) * k


def shot(path, X, D, dirs):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'
    sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.show_shadows = True; sc.render.resolution_x, sc.render.resolution_y = 900, 600
    for m in bpy.data.materials:
        b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        if b: m.diffuse_color = b.inputs['Base Color'].default_value; m.metallic = b.inputs['Metallic'].default_value
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50
    for nm, d, c, R in dirs:
        d = V(d).normalized(); c = V(c); cam.location = c + d * R; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = '%s-%s.png' % (path, nm); bpy.ops.render.render(write_still=True)


library()
for v in (.25, .5, .75):                                              # selisih baut tengah: bilah B vs bantal kepala selama bergerak
    h = rot2(rot2(Q1, P1, (OPEN - AA) * v), CA, AA * v); b_ = rot2(Q1, CB, AB * v); print('  engsel v %.2f selisih %.1f mm' % (v, 1000 * math.dist(h, b_)))
import logging; logging.disable(logging.INFO)
for key in (only or LAY):
    for nm in (0, 1, 2):
        clear(); X, D = layout(key, nm); bpy.context.view_layer.update()
        out = os.path.join(root, 'assets', 'items', 'eorde', 'model-%s-%d.glb' % (key, nm))
        if '--uji' not in argv: bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=False, export_extras=True)
        tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
        print('EORDE %s mesin %d  %.0f x %.0f cm  %d tris  %d KB' % (key, nm, X * 100, D * 100, tris, os.path.getsize(out) / 1024), flush=True)
        if rdir and nm == 2:
            R = max(X, D) * 2.0; P = os.path.join(rdir, 'eorde-' + key); sx, sy = -X / 2, -D / 2 + ARM + W / 2   # tengah kursi bermesin sayap kiri
            if key == '5':
                bpy.context.view_layer.update(); shot(P + '-tutup', X, D, [('34', (.62, -1, .62), (0, 0, .3), R), ('depan', (1, -.25, .30), (sx + .6, sy, .4), 2.8)])
                for v in (.3, .6, .8): pose_open(v); bpy.context.view_layer.update(); shot(P + '-v%02d' % (v * 10), X, D, [('sisi', (.12, -1, .10), (sx + .55, sy, .45), 2.6)])
            pose_open(); bpy.context.view_layer.update()
            v = [('34', (.62, -1, .62), (0, 0, .3), R), ('atas', (0, -.001, 1), (0, 0, 0), R)]
            if key == '5': v += [('belakang', (-.55, 1, .5), (0, 0, .4), R), ('engsel', (-.35, -.9, .55), (sx + .28, sy - W / 2 + .1, .80), .95), ('sisi', (.12, -1, .10), (sx + .55, sy, .45), 2.6),
                                 ('mesin', (1, -.75, .55), (sx + .85, sy, .35), 2.1), ('remote', (1, .15, .55), (sx + .95, sy + W / 2, .35), 1.1)]
            shot(P, X, D, v)
