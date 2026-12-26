# SYME (Signature & Prestige) — perbaikan di tempat C123 26 Des 2026.
# float-check: pipa gantungan baju (material 'baja') berdiri ±1 cm dari sisi/sekat (furniture.syme: rod(x0 + .01, x1 - .01)) → terbaca melayang.
# Kini tiap ujung pipa diperpanjang sampai menyentuh panel (dicari dengan ray ke ±X) + piringan dudukan baja ø 4,4 × 0,4 cm di kedua ujung
# (foto 07 / 08 bagian dalam: pipa menempel sisi lemari); list kuningan pintu digeser 2,5 mm dari tepi pintu dan lekuk pegangan laci Prestige dimajukan 1,5 mm (muka sebidang → z-fighting). Nama node, material, extras (xc_motion pintu/laci, role, xc_wood) tidak diubah.
# blender -b --factory-startup --python tools/glb/fix/syme.py -- <in.glb> <out.glb>
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
ob = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith('xcm_'))
mi = [i for i, s in enumerate(ob.material_slots) if s.material and s.material.name == 'baja'][0]
bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table()
mw = ob.matrix_world; inv = mw.inverted()
others = [f for f in bm.faces if f.material_index != mi]
tree = BVHTree.FromPolygons([mw @ v.co for v in bm.verts], [[v.index for v in f.verts] for f in others])
# pulau per POSISI (impor glTF memecah titik per muka): muka baja yang berbagi titik (dibulatkan 0,1 mm) = satu pipa
key = lambda v: tuple(round(c, 4) for c in (mw @ v.co))
bfaces = [f for f in bm.faces if f.material_index == mi]; par = {}
def find(k):
    while par.setdefault(k, k) != k: par[k] = par[par[k]]; k = par[k]
    return k
for f in bfaces:
    ks = [key(v) for v in f.verts]
    for k in ks[1:]: par[find(k)] = find(ks[0])
groups = {}
for f in bfaces: groups.setdefault(find(key(f.verts[0])), []).append(f)
islands = list(groups.values())
new = []
for isl in islands:
    vs = list({v for f in isl for v in f.verts}); W = [mw @ v.co for v in vs]
    x0, x1 = min(p.x for p in W), max(p.x for p in W); cy = (min(p.y for p in W) + max(p.y for p in W)) / 2; cz = (min(p.z for p in W) + max(p.z for p in W)) / 2
    r = (max(p.z for p in W) - min(p.z for p in W)) / 2
    hl = tree.ray_cast(Vector((x0 + .001, cy, cz)), Vector((-1, 0, 0)), .05); hr = tree.ray_cast(Vector((x1 - .001, cy, cz)), Vector((1, 0, 0)), .05)
    nx0 = hl[0].x if hl[0] else x0; nx1 = hr[0].x if hr[0] else x1
    for v, p in zip(vs, W):
        q = p.copy(); q.x = nx0 + .002 if abs(p.x - x0) < 1e-4 else nx1 - .002 if abs(p.x - x1) < 1e-4 else p.x; v.co = inv @ q   # ujung pipa 2 mm di dalam piringan (tanpa muka sebidang)
    print('ROD', round(x0 * 100, 1), round(x1 * 100, 1), '->', round(nx0 * 100, 1), round(nx1 * 100, 1), 'z', round(cz * 100, 1), flush=True)
    new.append((nx0, nx1, cy, cz, r))
for nx0, nx1, cy, cz, r in new:   # piringan dudukan di kedua ujung
    for xa, xb in ((nx0, nx0 + .004), (nx1 - .004, nx1)):
        t = bmesh.new(); bmesh.ops.create_cone(t, cap_ends=True, segments=24, radius1=r + .01, radius2=r + .01, depth=xb - xa)
        for v in t.verts: v.co = inv @ Vector(((xa + xb) / 2 + v.co.z, cy + v.co.x, cz + v.co.y))
        me = bpy.data.meshes.new('fl'); t.to_mesh(me); t.free()
        off = len(bm.verts); vmap = [bm.verts.new(v.co) for v in me.vertices]
        for p in me.polygons:
            f = bm.faces.new([vmap[i] for i in p.vertices]); f.material_index = mi; f.smooth = abs(p.normal.x) < .9
bm.normal_update(); bm.to_mesh(ob.data); bm.free(); ob.data.update()
# list kuningan pintu: muka sisi luarnya sebidang dengan sisi/bevel pintu (z-fighting di tepi pintu) → digeser 2,5 mm ke dalam
for o in [o for o in bpy.context.scene.objects if o.name.startswith('xcm_pintu')]:
    ki = [i for i, sl in enumerate(o.material_slots) if sl.material and sl.material.name == 'kuningan']
    if not ki: continue
    w = o.matrix_world; wi = w.inverted(); b2 = bmesh.new(); b2.from_mesh(o.data)
    pan = [w @ v.co for f in b2.faces if f.material_index not in ki for v in f.verts]; px0, px1 = min(p.x for p in pan), max(p.x for p in pan)
    for v in {v for f in b2.faces if f.material_index in ki for v in f.verts}:
        p = w @ v.co
        if p.x < (px0 + px1) / 2: p.x += .0025
        else: p.x -= .0025
        v.co = wi @ p
    b2.to_mesh(o.data); b2.free(); o.data.update()
# Prestige: lekuk pegangan ('celah laci') hanya 0,5 mm di depan muka laci → dimajukan 1,5 mm (belakangnya tetap terbenam di muka laci)
for o in [o for o in bpy.context.scene.objects if o.name.startswith('xcm_laci')]:
    ki = [i for i, sl in enumerate(o.material_slots) if sl.material and sl.material.name == 'celah laci']
    w = o.matrix_world; wi = w.inverted(); b2 = bmesh.new(); b2.from_mesh(o.data)
    fr = [f for f in b2.faces if f.material_index in ki]
    ymin = min((w @ v.co).y for f in fr for v in f.verts)
    for v in {v for f in fr for v in f.verts if max((w @ u.co).y for u in f.verts) < ymin + .006}:
        p = w @ v.co; p.y -= .0015; v.co = wi @ p
    b2.to_mesh(o.data); b2.free(); o.data.update()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=a[1], export_format='GLB', use_selection=True, export_extras=True)
print('FIXED', a[1], flush=True)
