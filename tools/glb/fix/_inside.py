# C123 · cek kontak sebenarnya untuk bagian yang ditandai float-check (yang memakai jarak titik): berapa titik pulau X berada DI DALAM
# pulau tertutup lain (uji paritas sinar) → bila ada, bagian itu tertanam (menempel), bukan melayang.
# blender -b --factory-startup --python tools/glb/fix/_inside.py -- <glb> <zlo_cm> <zhi_cm>   (pulau yang ada di rentang z itu diuji)
import bpy, bmesh, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0])
zlo, zhi = float(a[1]) / 100, float(a[2]) / 100
dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
for o in bpy.context.scene.objects:
    if o.type != 'MESH': continue
    t = bmesh.new(); t.from_mesh(o.evaluated_get(dg).to_mesh()); t.transform(o.matrix_world); me = bpy.data.meshes.new('t'); t.to_mesh(me); bm.from_mesh(me); t.free()
bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0002); bm.faces.ensure_lookup_table()
seen, isl = set(), []
for f0 in bm.faces:
    if f0.index in seen: continue
    st, cur = [f0], []; seen.add(f0.index)
    while st:
        f = st.pop(); cur.append(f)
        for e in f.edges:
            for g in e.link_faces:
                if g.index not in seen: seen.add(g.index); st.append(g)
    isl.append(cur)
def tree(fs):
    vi, vl, pl = {}, [], []
    for f in fs:
        ix = []
        for v in f.verts:
            if v.index not in vi: vi[v.index] = len(vl); vl.append(v.co.copy())
            ix.append(vi[v.index])
        pl.append(ix)
    return BVHTree.FromPolygons(vl, pl)
for k, I in enumerate(isl):
    vs = list({v for f in I for v in f.verts})
    lo = min(v.co.z for v in vs); hi = max(v.co.z for v in vs)
    if not (lo >= zlo - .002 and hi <= zhi + .002): continue
    print('ISLAND', k, 'verts', len(vs), 'x', round(min(v.co.x for v in vs), 4), round(max(v.co.x for v in vs), 4))
    for m, J in enumerate(isl):
        if m == k: continue
        T = tree(J); n_in = 0
        for v in vs:
            c = 0; p = v.co.copy(); d = Vector((1, .0013, .0007))
            for _ in range(20):
                h = T.ray_cast(p, d, 5)
                if h[0] is None: break
                c += 1; p = h[0] + d * 1e-5
            n_in += c % 2
        if n_in: print('  inside island', m, n_in, 'of', len(vs))
