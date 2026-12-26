# C123 (26 Des 2026) · SOMNO bantal tidur (Standar 71 × 51 × 15; King 91 × 61 × 17) — bentuk dibangun ulang di tempat.
# Cacat model lama (furniture.py pillow()): profil (1 − u⁴) = puncak rata seperti kantong udara, lalu jatuh tajam ke bibir 1 cm;
# di ujung pendek bibirnya terjepit jadi "paruh" kecil (sudut terjepit). Foto 01/02 (Standar & King): bantal empuk berkubah,
# menipis halus ke jahitan tepi ber-PIPING, sisi sedikit cekung sehingga sudut sedikit menonjol (telinga), label hitam kecil
# terjahit di jahitan sisi kanan. Perbaikan: kubah penuh (1 − |u|³)(1 − |v|³)^0.38, alas sedikit pipih (bantal berbaring),
# piping Ø 7 mm sepanjang jahitan, label 2,6 × 1,3 cm. Nama node, material "kain bantal putih" & extras dipertahankan;
# label memakai material baru "label hitam" (role baked).
# blender -b --factory-startup --python tools/glb/fix/somno-bed-pillow.py -- <root> <pid> <W> <D> <T>
import bpy, bmesh, sys, os, math
from mathutils import Vector as V
a = sys.argv[sys.argv.index('--') + 1:]
root, pid = os.path.abspath(a[0]), a[1]
W, D, T = float(a[2]), float(a[3]), float(a[4])
path = os.path.join(root, 'assets', 'items', pid, 'model.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
ob = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
fab = ob.material_slots[0].material
name, extras = ob.name, {k: ob[k] for k in ob.keys() if not k.startswith('_')}

NX, NY = 44, 32
PINCH = .035          # sisi cekung (fraksi setengah lebar) → sudut menonjol
P, Q = 3.0, .38       # kubah penuh (bahu bantal berisi, bukan lensa)
E = .0035 / (T / 1.82)   # tebal bibir jahitan (setengah) = 3,5 mm
BOT = .82             # alas sedikit pipih
def plan(u, v):
    return ((W / 2 - .0035) * u * (1 - PINCH * (1 - v * v)), (D / 2 - .0035) * v * (1 - PINCH * 1.2 * (1 - u * u)))
def half(u, v):
    k = max(0.0, (1 - abs(u) ** P) * (1 - abs(v) ** P))
    # kerut tekan halus dekat tepi (≤ 1,2 mm) supaya tidak seperti balon
    rip = .0012 * math.sin(7 * math.pi * u + 1.3) * math.sin(5 * math.pi * v + .4) * (1 - k) * k * 4
    return T / (1 + BOT) * (E + (1 - E) * k ** Q) + rip   # atas + alas pipih = T

bm = bmesh.new()
top, bot = [], []
for i in range(NX + 1):
    rt, rb = [], []
    for j in range(NY + 1):
        u, v = i / NX * 2 - 1, j / NY * 2 - 1
        # titik rapat di dekat tepi (kubah berubah cepat di sana)
        u = math.copysign(abs(u) ** .8, u); v = math.copysign(abs(v) ** .8, v)
        x, y = plan(u, v); h = half(u, v)
        rt.append(bm.verts.new((x, y, h)))
        rb.append(rt[-1] if (i in (0, NX) or j in (0, NY)) else bm.verts.new((x, y, -h * BOT)))
    top.append(rt); bot.append(rb)
for i in range(NX):
    for j in range(NY):
        bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
        bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
# piping sepanjang jahitan (cincin tepi)
ring = [(i, 0) for i in range(NX)] + [(NX, j) for j in range(NY)] + [(i, NY) for i in range(NX, 0, -1)] + [(0, j) for j in range(NY, 0, -1)]
pts = [top[i][j].co.copy() for i, j in ring]
R, SEG = .0035, 10
rings = []
for k, p in enumerate(pts):
    tg = (pts[(k + 1) % len(pts)] - pts[k - 1]).normalized(); n = tg.cross(V((0, 0, 1))).normalized()
    rings.append([bm.verts.new(p + (n * math.cos(2 * math.pi * s / SEG) + V((0, 0, 1)) * math.sin(2 * math.pi * s / SEG)) * R) for s in range(SEG)])
for k in range(len(rings)):
    r0, r1 = rings[k], rings[(k + 1) % len(rings)]
    for s in range(SEG): bm.faces.new((r0[s], r0[(s + 1) % SEG], r1[(s + 1) % SEG], r1[s]))
rv = {x for r in rings for x in r}
pipe = [f for f in bm.faces if all(v in rv for v in f.verts)]
bmesh.ops.recalc_face_normals(bm, faces=pipe)
# label hitam: lembar kecil terjahit di jahitan sisi kanan (+X), masuk 2 mm ke jahitan, menonjol 1,3 cm, agak ke belakang
vl = -.36
xs = plan(1.0, vl)[0]
lab = bmesh.ops.create_cube(bm, size=1)['verts']
for v in lab: v.co = V((xs + .0055 + v.co.x * .015, plan(1.0, vl)[1] + v.co.y * .026, half(1.0, vl) + v.co.z * .0016))
for f in {f for v in lab for f in v.link_faces}: f.material_index = 1
# alas di z = 0
zmin = min(v.co.z for v in bm.verts)
for v in bm.verts: v.co.z -= zmin
me = bpy.data.meshes.new(name)
bm.to_mesh(me); bm.free()
lbl = bpy.data.materials.get('label hitam') or bpy.data.materials.new('label hitam')
lbl.use_nodes = True; b = next(n for n in lbl.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
b.inputs['Base Color'].default_value = (.018, .018, .02, 1); b.inputs['Roughness'].default_value = .7; b.inputs['Metallic'].default_value = 0; lbl['role'] = 'baked'
me.materials.append(fab); me.materials.append(lbl)
for p in me.polygons: p.use_smooth = p.material_index == 0
# UV sederhana (proyeksi atas) agar ekspor stabil
uv = me.uv_layers.new(name='UVMap')
for l in me.loops:
    c = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (c.x / W + .5, c.y / D + .5)
old = ob.data
ob.data = me; ob.matrix_world.identity()
bpy.data.meshes.remove(old)
for k, v in extras.items(): ob[k] = v
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_extras=True)
print('SOMNO', pid, 'cm', [round(x * 100, 1) for x in ob.dimensions], 'tris', sum(len(p.vertices) - 2 for p in me.polygons), flush=True)
