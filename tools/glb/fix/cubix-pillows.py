# C123 (26 Des 2026) · CUBIX 2 & 3 dudukan (kayu terang + kayu gelap) — perbaikan di tempat.
# Cacat: bantal hias modul paling KIRI (modul AC kiri) terputar ±70° menghadap ke samping & bersandar ke lengan → dari 3/4
# terbaca bantal terguling; modul kanan menghadap depan. Foto 01/05 (2 dudukan) & 01 (3 dudukan): tiap modul AC = 1 bantal
# besar belakang + 1 bantal kecil depan, simetris kiri–kanan. Perbaikan: buang bantal modul kiri, ganti cermin (terhadap
# sumbu tengah model) bantal modul kanan. Node, nama material & extras dipertahankan.
# blender -b --factory-startup --python tools/glb/fix/cubix-pillows.py -- <root> <glb relatif> [...] [--inspect]
import bpy, bmesh, sys, os
from mathutils import Vector as V, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
def renorm(o, deg=35):   # normal kustom impor tidak berlaku untuk muka baru → hapus, halus per sudut
    import math
    bpy.context.view_layer.objects.active = o
    with bpy.context.temp_override(object=o, active_object=o):
        try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
        except Exception as e: print('renorm', e)
    for p in o.data.polygons: p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(deg))
root = os.path.abspath(a[0]); inspect = '--inspect' in a
FAB = '--fabric' in a; ZMIN = .38   # --fabric: bantal ber-material kain biasa → pulau kain yang seluruhnya di atas dudukan
for rel in [x for x in a[1:] if not x.startswith('--')]:
    src = os.path.join(root, rel)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    allx = [(o.matrix_world @ v.co).x for o in obs for v in o.data.vertices]
    c = (min(allx) + max(allx)) / 2; W = max(allx) - min(allx)
    isl = []   # (obj, set face idx, centroid world)
    for o in obs:
        pi = [i for i, m in enumerate(o.data.materials) if m and m.get('part') == 'pillow']
        if FAB: pi = [i for i, m in enumerate(o.data.materials) if m and m.get('role') == 'fabric']
        if not pi: continue
        bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); seen = set()
        key = lambda v: (round(v.co.x, 4), round(v.co.y, 4), round(v.co.z, 4))   # sambung lewat posisi (titik impor terpisah per UV/normal)
        byp = {}
        for f in bm.faces:
            if f.material_index in pi:
                for v in f.verts: byp.setdefault(key(v), []).append(f.index)
        for f0 in bm.faces:
            if f0.material_index not in pi or f0.index in seen: continue
            st, cur = [f0], set(); seen.add(f0.index)
            while st:
                f = st.pop(); cur.add(f.index)
                for v in f.verts:
                    for gi in byp[key(v)]:
                        if gi not in seen: seen.add(gi); st.append(bm.faces[gi])
            vs = {v for i in cur for v in bm.faces[i].verts}
            cw = sum((o.matrix_world @ v.co for v in vs), V()) / len(vs)
            zl = min((o.matrix_world @ v.co).z for v in vs)
            if len(cur) > 20 and (not FAB or zl > ZMIN): isl.append((o, cur, cw, len(vs)))
        bm.free()
    print('MODEL', rel, 'center x', round(c, 3), 'W', round(W, 3))
    for o, cur, cw, n in sorted(isl, key=lambda t: t[2].x):
        print('  pillow', o.name, 'faces', len(cur), 'verts', n, 'c', [round(x, 3) for x in cw])
    if inspect: continue
    edge = W / 2 - W / (2 * (3 if W > 1.6 else 2))   # pusat modul terluar ± (lebar/jumlah modul)
    left = [t for t in isl if t[2].x < c - edge * .6]; right = [t for t in isl if t[2].x > c + edge * .6]
    assert left and right, 'modul kiri/kanan tidak ditemukan'
    tgt = left[0][0]
    # 1) buang bantal kiri
    for o in {t[0] for t in left}:
        bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
        kill = [bm.faces[i] for t in left if t[0] == o for i in t[1]]
        bmesh.ops.delete(bm, geom=kill, context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bm.to_mesh(o.data); bm.free()
        renorm(o)
    # 2) cermin bantal kanan → objek target (ruang lokal target)
    Mx = Matrix.Translation((2 * c, 0, 0)) @ Matrix.Scale(-1, 4, (1, 0, 0))
    tb = bmesh.new(); tb.from_mesh(tgt.data)
    pmat = next(i for i, m in enumerate(tgt.data.materials) if m and m.get('part') == 'pillow')
    inv = tgt.matrix_world.inverted()
    for o, cur, cw, n in right:
        sb = bmesh.new(); sb.from_mesh(o.data); sb.faces.ensure_lookup_table()
        uvl = sb.loops.layers.uv.active; tuv = tb.loops.layers.uv.active
        vm = {}
        for i in cur:
            f = sb.faces[i]; nv = []
            for v in f.verts:
                if v.index not in vm: vm[v.index] = tb.verts.new(inv @ (Mx @ (o.matrix_world @ v.co)))
                nv.append(vm[v.index])
            try:
                g = tb.faces.new(nv[::-1])   # cermin membalik urutan → normal tetap keluar
            except ValueError:
                continue
            g.material_index = pmat; g.smooth = f.smooth
            if uvl and tuv:
                for lg, ls in zip(g.loops, list(f.loops)[::-1]): lg[tuv].uv = ls[uvl].uv
        sb.free()
    tb.to_mesh(tgt.data); tb.free()
    renorm(tgt)
    for o in obs: o.data.update()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=src, export_format='GLB', use_selection=True, export_apply=True, export_extras=True)
    print('FIX', rel, 'kiri', len(left), '→ cermin', len(right), 'tris', sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons))
