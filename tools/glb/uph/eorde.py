# EORDE Sectional · 5 seater 2 electrical (susunan L) · modul resmi (spesifikasi pemilik C96–C97): 1 seater tanpa tangan
# 77 × 100 × 80, 1 seater dengan tangan 96 × 100 × 80, sudut 120 × 100(×120) × 80, tinggi dudukan 44, kaki karet 3 cm.
# Susunan foto 01/06: tangan · recliner · seater · SUDUT · seater · recliner · tangan → tapak 293 × 293 × 80.
# Tiap dudukan: badan jok kotak, alas duduk kulit (MBTECH Carrera, tampak kulit) kencang, panel sandaran miring, bantal
# kepala di atas rangka sandaran (rangka 14 cm lebih rendah dari puncak bantal kepala). Sudut: dudukan segi lima (muka
# depan dipotong 45° menyambung kedua sayap), 2 sandaran tegak lurus. Lengan blok 19 cm. Kaki karet 3 cm masuk 4 cm.
# STATIS: 2 recliner elektrik dimodelkan TERTUTUP (panel footrest terlihat di muka depan); bantal kepala kedua recliner
# dimodelkan terangkat & condong ke depan seperti foto 01/02. Hasil akhir: sandaran di +Y dan +X, bukaan L ke −X/−Y
# (pasang dengan modelRot 0, bukan 180 seperti model AI lama).
import importlib.util, os, math, bpy, bmesh, mathutils
_s = importlib.util.spec_from_file_location('_batchB', os.path.join(os.path.dirname(__file__), '_batchB.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)
V = mathutils.Vector
BUDGET = 120000

S = 2.93 / 2                                  # setengah tapak
ZF, ZB, ZS, ZR, ZH = .03, .30, .44, .66, .80  # karet, atas badan, atas dudukan, atas rangka sandaran, puncak bantal kepala


def prism(U, pts, z0, z1, mk, r=.02, name='prism'):
    """Prisma dari poligon 2D (CCW) dengan tepi bulat (bevel) — dudukan sudut segi lima."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in pts]
    f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in ex['geom']:
        if isinstance(v, bmesh.types.BMVert): v.co.z = z1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = U._obj(me, mk, name, smooth=False, uv=False)
    md = o.modifiers.new('bv', 'BEVEL'); md.width = r; md.segments = 4; md.limit_method = 'ANGLE'; md.use_clamp_overlap = True
    U._apply(o, 'bv')
    for p in o.data.polygons: p.use_smooth = max(abs(c) for c in p.normal) < .999
    U.uvbox(o, o.data.materials[0].get('uvs', 1.0)); return o


def place(U, n0, m):
    for ob in U.PARTS[n0:]:
        ob.data.transform(m); ob.data.update()


def feet(U, x0, x1, y0, y1):
    for x in (x0 + .04, x1 - .07):
        for y in (y0 + .04, y1 - .07):
            U.rbox(x, x + .03, y, y + .03, 0, ZF + .002, 'plastic', r=.004, name='foot')


def back_unit(U, L, x0, x1, raised=False, P=7.0, yaw=0.0):
    """Sandaran satu dudukan di bingkai lokal (dinding belakang y = +.5, depan −y): rangka, panel miring, bantal kepala."""
    U.rbox(x0, x1, .30, .50, ZB - .01, ZR, L['F'], r=.025, name='backbody')
    B.box_back(U, x0 + .006, x1 - .006, ZS - .04, ZR + .045, .315, .10, .30, L['K'], P=P, bend=15, face=.03, start=.8,
               keep=.16, seam=.01, dep=.002, yaw=yaw, name='backpad')
    if raised:   # bantal kepala recliner: terangkat & condong ke depan (foto 01/02)
        U.cushion(x0 + .02, x1 - .02, .14, .23, ZH - .161, ZH - .011, L['K'], axis='y', P=7, bend=15, face=.03, start=.8,
                  lean=-.35, keep=.16, name='headrest')
        for xh in (x0 + .22, x1 - .26):                            # lengan engsel (warna jok)
            U.rbox(xh, xh + .04, .20, .32, ZR - .03, ZR + .05, L['F'], r=.008, name='hinge')
    else:
        B.back_cushion(U, x0 + .02, x1 - .02, ZR - .005, ZH + .009, .40, .09, .22, L['K'], P=7, bend=15, face=.03, start=.8,
                       keep=.16, name='headrest')


def seat_unit(U, L, x0, x1, recliner=False, P=7.0, yaw=0.0):
    """Satu dudukan tanpa tangan di bingkai lokal (lebar x0..x1, dalam 100: y −.5..+.5)."""
    feet(U, x0, x1, -.5, .5)
    yf = -.5 + (.035 if recliner else 0)
    U.rbox(x0 + .002, x1 - .002, yf, .5, ZF, ZB, L['F'], r=.02, name='base')
    if recliner:   # panel footrest tertutup (garis pisah terlihat)
        U.rbox(x0 + .012, x1 - .012, -.5, yf + .004, ZF + .05, ZB - .015, L['F'], r=.012, name='footrest')   # C123: menempel ke badan (dulu celah 3 mm)
    ys = B.back_front_y(ZS - .03, ZS - .04, ZR + .045, .315, .10, .30) + .004
    B.box_cushion(U, x0 + .006, x1 - .006, -.5 + .006, ys, ZB - .004, ZS, L['K'], P=P, bend=15, face=.03, start=.8, keep=.15,
                  seam=.012, dep=.002, name='seatpad')
    back_unit(U, L, x0, x1, raised=recliner, P=P, yaw=yaw)


def arm_unit(U, L, x0, x1):
    feet(U, x0, x1, -.5, .5)
    U.rbox(x0, x1, -.5, .5, ZF, .62, L['F'], r=.035, name='arm')


def build(U):
    L = {'F': U.leather('#b8b6b1'), 'K': U.leather('#b8b6b1')}
    # --- sayap atas (sandaran di y = +S, menghadap −Y): seater 77 · recliner 77 · tangan 19
    n0 = len(U.PARTS)
    xa = -S + 1.20
    seat_unit(U, L, xa, xa + .77, P=6.8)
    seat_unit(U, L, xa + .77, xa + 1.54, recliner=True, P=7.2, yaw=1.0)
    arm_unit(U, L, xa + 1.54, S)
    back_unit(U, L, -S + .20, xa, P=7.0)                     # sandaran sudut (dinding atas)
    place(U, n0, mathutils.Matrix.Translation((0, S - .5, 0)))
    # --- sayap kiri (sandaran di x = −S, menghadap +X): bingkai lokal diputar +90° (lokal x → dunia y)
    n0 = len(U.PARTS)
    ya = S - 1.20                                             # batas sudut ↔ sayap kiri (lokal x)
    seat_unit(U, L, ya - .77, ya, P=7.1)
    seat_unit(U, L, ya - 1.54, ya - .77, recliner=True, P=6.9, yaw=-1.0)
    arm_unit(U, L, -S, ya - 1.54)
    back_unit(U, L, ya, S - .20, P=6.9)                       # sandaran sudut (dinding kiri)
    place(U, n0, mathutils.Matrix.Translation((-(S - .5), 0, 0)) @ mathutils.Matrix.Rotation(math.pi / 2, 4, 'Z'))
    # --- dudukan sudut segi lima (muka depan dipotong 45° menyambung muka kedua sayap)
    cx0, cy1 = -S, S
    cx1, cy0 = -S + 1.20, S - 1.20
    base = [(cx0, cy0), (cx1 - .20, cy0), (cx1, cy0 + .20), (cx1, cy1), (cx0, cy1)]
    feet(U, cx0 + .2, cx1 - .25, cy0 + .25, cy1 - .2)
    prism(U, base, ZF, ZB, L['F'], r=.02, name='cornerbase')
    pad = [(cx0 + .19, cy0 + .006), (cx1 - .206, cy0 + .006), (cx1 - .006, cy0 + .206), (cx1 - .006, cy1 - .19), (cx0 + .19, cy1 - .19)]
    prism(U, pad, ZB - .004, ZS, L['K'], r=.03, name='cornerpad')
    # putar −90°: sandaran di +Y dan +X → bukaan L menghadap depan-kiri (−X/−Y), seperti foto 01 dari sudut kamera katalog
    place(U, 0, mathutils.Matrix.Rotation(-math.pi / 2, 4, 'Z'))
