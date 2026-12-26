# LUCID (rak gantung 80 × 40 × 160, besi hollow) — perbaikan di tempat C123 26 Des 2026.
# 1) Gantungan baju HILANG: model hanya punya palang atas di tengah (z 158,9–160); foto 02/03/05 toko: pipa gantungan digantung 2 batang tegak
#    ±5 cm di bawah palang atas, ujung masuk ±5 cm dari sisi (foto 05 depan: pipa di 152,8–153,9 cm). Ditambah: pipa 1,1 × 1,1 × 70 cm + 2 batang tegak.
# 2) Ambalan bawah terlalu rendah: atas papan 24,5 cm; toko "Tinggi Ambalan: 27cm", foto 05: tepi depan ±26–27 cm → cincin + papan dinaikkan 2,5 cm.
# Nama node/material/extras tidak diubah. blender -b --factory-startup --python tools/glb/fix/lucid.py -- <in.glb> <out.glb>
import bpy, bmesh, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
ob = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
mw = ob.matrix_world; inv = mw.inverted()
bm = bmesh.new(); bm.from_mesh(ob.data)
n = 0
for v in bm.verts:
    p = mw @ v.co
    if .220 < p.z < .246: p.z += .025; v.co = inv @ p; n += 1
print('SHELF verts moved', n, flush=True)
def addbox(x0, x1, y0, y1, z0, z1):
    t = bmesh.new(); bmesh.ops.create_cube(t, size=1)
    bmesh.ops.bevel(t, geom=t.edges[:], offset=.0008, segments=1, affect='EDGES')
    vm = {}
    for v in t.verts: vm[v] = bm.verts.new(inv @ Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0))))
    for f in t.faces: bm.faces.new([vm[v] for v in f.verts])
    t.free()
y0, y1 = .204, .216                               # sama dengan palang atas tengah
addbox(.05, .75, y0, y1, 1.528, 1.539)            # pipa gantungan
for x in (.05, .739): addbox(x, x + .011, y0, y1, 1.539, 1.589)   # batang tegak ke palang atas
bm.normal_update(); bm.to_mesh(ob.data); bm.free(); ob.data.update()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=a[1], export_format='GLB', use_selection=True, export_extras=True)
print('FIXED', a[1], flush=True)
