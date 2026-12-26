# GLIZA meja TV — perbaikan di tempat C123 26 Des 2026. Bentuk & proporsi tegak sesuai foto 05 (alas 0,30 T, kabinet 0,70 T, sandaran 0,92 T).
# Cacat: muka laci (xcm_laci1–3, material 'cat hitam doff') berimpit < 1 mm dengan sisi & papan atas/bawah kabinet → muka sebidang
# (qa_check z-fighting 10 pasang). Kini tiap muka laci diperkecil 1,5 mm per sisi (lebar & tinggi) di sekitar pusatnya; kotak laci, nama node,
# pivot & extras xc_motion tidak diubah.  blender -b --factory-startup --python tools/glb/fix/gliza-tv-cabinet-stand.py -- <in.glb> <out.glb>
import bpy, bmesh, sys
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
for o in [o for o in bpy.context.scene.objects if o.name.startswith('xcm_laci')]:
    ki = [i for i, sl in enumerate(o.material_slots) if sl.material and sl.material.name == 'cat hitam doff']
    w = o.matrix_world; wi = w.inverted(); bm = bmesh.new(); bm.from_mesh(o.data)
    vs = list({v for f in bm.faces if f.material_index in ki for v in f.verts}); P = [w @ v.co for v in vs]
    lo = [min(p[i] for p in P) for i in range(3)]; hi = [max(p[i] for p in P) for i in range(3)]
    for v, p in zip(vs, P):
        for i in (0, 2):
            c, h = (lo[i] + hi[i]) / 2, (hi[i] - lo[i]) / 2
            p[i] = c + (p[i] - c) * (h - .0015) / h
        v.co = wi @ p
    bm.to_mesh(o.data); bm.free(); o.data.update()
    print('LACI', o.name, [round((hi[i] - lo[i]) * 100, 2) for i in range(3)], flush=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=a[1], export_format='GLB', use_selection=True, export_extras=True)
print('FIXED', a[1], flush=True)
