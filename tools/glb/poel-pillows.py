# C123 · POEL: bantal & selimut menapak (pemilik 26 Des 2026: "bantal pada poel terlalu mengambang dan aneh").
# Penyebab: blanket.py menaruh bantal memakai sudut kotak batas SESUDAH bantal diputar — sudut itu lebih rendah dari mesh asli,
# jadi bantal melayang ±5–6 cm di atas kasur; mesh bantal lama juga kusut dari SKP (ujung terjepit seperti bungkus permen).
# Di sini, langsung di GLB jadi (rangka, kasur, node lain tidak disentuh):
#  1. bantal lama diganti bantal cloth pressure (tools/glb/upholstery.py · cara Blender Guru): persegi empuk 13 cm, sudut lembut,
#     lebar & posisi x sama dengan bantal lama, ujung belakang 3 cm dari ujung kepala kasur, condong 10° (sisi kepala naik;
#     tanpa headboard 4°), alas bantal tertekan rata di permukaan kasur (bidang kontak, tidak ada celah).
#  2. selimut diturunkan sampai celah terdekat ke kasur/rangka ±3 mm (dulu ±12 mm karena jarak tumbukan cloth).
#   blender -b --factory-startup --python tools/glb/poel-pillows.py -- <root situs> <glb relatif> [...]
#   lalu: node tools/compress/compress.js <file>
import bpy, sys, os, math
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--') + 1:]
ROOT = os.path.abspath(argv[0]); FILES = argv[1:]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import upholstery as U
U.ROOT = ROOT

def vbox(objs):   # kotak batas dari TITIK mesh (bukan sudut bound_box)
    P = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
    return Vector((min(p.x for p in P), min(p.y for p in P), min(p.z for p in P))), Vector((max(p.x for p in P), max(p.y for p in P), max(p.z for p in P)))

def bvh(objs):
    V, F, off = [], [], 0
    for o in objs:
        mw = o.matrix_world; V += [mw @ v.co for v in o.data.vertices]; F += [[i + off for i in p.vertices] for p in o.data.polygons]; off += len(o.data.vertices)
    return BVHTree.FromPolygons(V, F)

for rel in FILES:
    f = os.path.join(ROOT, rel)
    bpy.ops.wm.read_factory_settings(use_empty=True); U.PARTS.clear(); U.MATS.clear()
    bpy.ops.import_scene.gltf(filepath=f); bpy.context.view_layer.update()
    ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    kas = [o for o in ms if o.name.startswith('kasur')][0]
    pil = [o for o in ms if o.name.startswith('bantal')]
    sel = [o for o in ms if o.name.startswith('selimut')]
    frame = [o for o in ms if o not in pil and o not in sel and o is not kas]
    kmn, kmx = vbox([kas]); fmn, fmx = vbox(frame)
    pc = sum(((lambda a, b: (a + b) / 2)(*vbox([p])) for p in pil), Vector()) / max(1, len(pil))
    head = 1 if pc.y > (kmn.y + kmx.y) / 2 else -1
    hy = kmx.y if head == 1 else kmn.y
    headboard = (fmx.z - kmx.z) > .25 if head == 1 else False
    tilt = math.radians(10 if headboard else 4)
    ktree = bvh([kas])
    def top_at(x, y):   # tinggi permukaan kasur di (x, y)
        h = ktree.ray_cast(Vector((x, y, kmx.z + .5)), Vector((0, 0, -1)), 2.0)
        return h[0].z if h[0] is not None else kmx.z
    # ---- 1. bantal baru
    specs = []
    for p in pil:
        a, b = vbox([p]); specs.append(((a.x + b.x) / 2, min(b.x - a.x, .70), p.active_material, p.parent))
        bpy.data.objects.remove(p, do_unlink=True)
    T, D = .13, .45
    for i, (cx, w, mat, par) in enumerate(specs):
        o = U.cushion(-w / 2, w / 2, -D / 2, D / 2, -T / 2, T / 2, U.fabric('#f3f1ec', 'linen'), axis='z', P=6.0, bend=.6, face=.025, start=.38, keep=.55, name='bantal tidur', seed=3 + i)
        U.PARTS.remove(o)
        # condong: sisi kepala naik (putar di sekitar sumbu x)
        R = Matrix.Rotation(-head * tilt, 4, 'X')
        o.data.transform(R); o.data.update()
        # letak: ujung belakang 3 cm dari ujung kepala kasur
        lo = Vector((min(v.co[k] for v in o.data.vertices) for k in range(3))); hi = Vector((max(v.co[k] for v in o.data.vertices) for k in range(3)))
        ty = (hy - .03 - hi.y) if head == 1 else (hy + .03 - lo.y)
        o.data.transform(Matrix.Translation(Vector((cx, ty, 0)))); o.data.update()
        # turun ke permukaan kasur, tenggelam 1,6 cm, lalu alas yang menembus diratakan di permukaan (bidang kontak)
        sink = .016
        zs = [(v, top_at(v.co.x, v.co.y)) for v in o.data.vertices]
        dz = min(v.co.z - t for v, t in zs) + sink
        for v, t in zs:
            v.co.z -= dz
            if v.co.z < t + .002: v.co.z = t + .002
        o.data.update()
        o.data.materials.clear(); o.data.materials.append(mat)
        if par: o.parent = par; o.matrix_parent_inverse = par.matrix_world.inverted()
    # ---- 2. selimut menapak
    t2 = bvh([kas] + frame)
    for s in sel:
        mw = s.matrix_world; P = [mw @ v.co for v in s.data.vertices]
        step = max(1, len(P) // 3000)
        g = min(t2.find_nearest(p)[3] for p in P[::step])
        if g > .004:
            d = g - .003; inv = mw.inverted()
            for v in s.data.vertices: v.co = inv @ ((mw @ v.co) - Vector((0, 0, d)))
            s.data.update()
        print('[selimut]', rel, 'celah %.1f mm → %.1f mm' % (g * 1000, min(g, .003) * 1000), flush=True)
    kmn2 = min(v.co.z for v in kas.data.vertices)
    print('[bantal]', rel, '%d bantal, condong %d°, kasur atas %.3f' % (len(specs), round(math.degrees(tilt)), kmx.z), flush=True)
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_extras=True, export_image_format='WEBP', export_apply=True)
