# AIERU Wood Dining Stool · 50 × 30 × 45 (deskripsi xionco.shop "50cm x 30cm x (T) 45cm") · bangku kayu solid natural:
# dudukan papan tebal 5 cm cekung pelana (ujung lebih tinggi ±1,3 cm), sisi panjang sedikit berpinggang, tepi membulat;
# dua kaki papan trapesium serong keluar (bentuk A, masuk dari ujung dudukan); palang lepas-pasang (detachable stretcher)
# tembus kaki dengan pasak di sisi luar. Kayu terang ('ash'), serat mengikuti panjang tiap komponen.
import os, math, importlib.util


def _H():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchd.py')
    s = importlib.util.spec_from_file_location('uph_batchd', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    H = _H()
    WD = 'ash'
    W, D, Ht = .50, .30, .45
    zt = .40                                     # alas dudukan (tebal 5 cm di ujung)
    # dudukan: denah persegi bertepi bulat, sisi panjang berpinggang 8 mm
    pts = []
    for x, y, _ in H.rrect(-W / 2, W / 2, -D / 2, D / 2, .035, 0, n=8):
        if abs(x) < W / 2 - .035: y -= math.copysign(.008, y) * (1 - (x / (W / 2 - .035)) ** 2)
        pts.append((x, y))
    # sisipkan titik di sisi panjang agar pinggang mulus
    dense = []
    for i, p in enumerate(pts):
        q = pts[(i + 1) % len(pts)]; dense.append(p)
        if abs(p[1] - q[1]) < 1e-4 and abs(p[0] - q[0]) > .05:
            n = int(abs(q[0] - p[0]) / .025)
            for k in range(1, n):
                x = p[0] + (q[0] - p[0]) * k / n; y = p[1]
                y = math.copysign(D / 2, y) - math.copysign(.008, y) * (1 - (x / (W / 2 - .035)) ** 2)
                dense.append((x, y))
    seat = H.loft(U, dense, Ht - zt, WD, plane='xy', off=zt, r=.016, seg=4, name='seat')
    H.slice_axis(seat, 0, .025)
    for v in seat.data.vertices:                # pelana: tengah turun 1,3 cm, alas tetap rata
        f = (v.co.z - zt) / (Ht - zt)
        if f > 0: v.co.z -= .013 * (1 - (v.co.x / (W / 2)) ** 2) * f
    seat.data.update(); H.smooth_by_angle(seat, 35)
    # kaki papan serong (A): pusat atas x ±.15, telapak ±.205; tebal 4,5 cm; lebar 19 → 24 cm
    for sx in (-1, 1):
        lg = H.frustum(U, (sx * .148, 0, zt + .01), (sx * .207, 0, -.006), .19, .24, WD, ta2=.045, tb2=.045, r=.004, name='leg')
        H.clamp_floor(lg)
        import bmesh as _bm                     # C123: titik tepat di muka bawah dudukan (kaki masuk 1 cm ke dudukan)
        b2 = _bm.new(); b2.from_mesh(lg.data)
        _bm.ops.bisect_plane(b2, geom=b2.verts[:] + b2.edges[:] + b2.faces[:], plane_co=(0, 0, zt), plane_no=(0, 0, 1))
        b2.to_mesh(lg.data); b2.free(); lg.data.update()
    # palang tembus + pasak (C123: palang dipotong tepat di muka kaki dan pasak menekan muka luar kaki — dulu pasak 1 cm
    # dari kaki dan palang tanpa titik di muka kaki, terbaca lepas)
    import bmesh, mathutils
    zc = .15
    a, b = mathutils.Vector((.148, 0, zt + .01)), mathutils.Vector((.207, 0, -.006))
    d = (b - a).normalized(); p = mathutils.Vector((-d.z, 0, d.x))          # normal muka luar kaki kanan (keluar & naik)
    ang = math.atan2(d.x, -d.z)                                              # kemiringan kaki dari tegak
    st = U.rbox(-.236, .236, -.015, .015, zc - .018, zc + .018, WD, r=.003, name='stretcher')
    bm = bmesh.new(); bm.from_mesh(st.data)
    for sx in (-1, 1):
        for e in (-.0225, .0225):                                            # muka dalam & luar kaki (tebal 4,5 cm)
            co = a + p * e; co.x *= sx
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=(p.x * sx, 0, p.z))
    bm.to_mesh(st.data); bm.free(); st.data.update()
    for sx in (-1, 1):
        # muka luar kaki pada z = zc
        o = a + p * .0225; xo = o.x + (o.z - zc) * p.z / p.x
        pg = U.rbox(-.005, .005, -.009, .009, -.034, .034, WD, r=.0015, name='peg')
        bm = bmesh.new(); bm.from_mesh(pg.data)
        for z in (-.018, .018):                                              # titik tepat di muka atas & bawah palang
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1))
        bm.to_mesh(pg.data); bm.free()
        m = mathutils.Matrix.Translation((sx * (xo + .0045), 0, zc)) @ mathutils.Matrix.Rotation(-sx * ang, 4, 'Y')
        pg.data.transform(m); pg.data.update()
