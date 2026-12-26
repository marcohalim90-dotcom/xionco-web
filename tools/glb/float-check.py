# Cek bagian melayang / lepas di GLB situs (C123, 26 Des 2026: "bantal pada poel terlalu mengambang").
# blender -b --factory-startup --python tools/glb/float-check.py -- <root> <out.json> <pid>=<glb relatif> [--hang pid,pid] ...
# Per pulau (bagian bersambung ≥ 24 titik, ukuran ≥ 1,5 cm):
#   lepas   = jarak terdekat ke bagian lain > 6 mm dan tidak di lantai  (bagian terbang)
#   ngambang= celah terdekat > 2 mm DAN barang berdiri (bukan lampu gantung/dinding): sinar ke bawah dari titik-titik terbawah pulau tidak mengenai apa pun
#             dalam 1,5 cm (dan pulau tidak di lantai) → tidak ditopang (mis. bantal 5 cm di atas kasur)
import bpy, bmesh, sys, os, json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]
root, outp = os.path.abspath(a[0]), a[1]
hang = set(); rdir = None
args = []
i = 2
while i < len(a):
    if a[i] == '--hang': hang |= set(a[i + 1].split(',')); i += 2; continue
    if a[i] == '--render': rdir = a[i + 1]; os.makedirs(rdir, exist_ok=True); i += 2; continue
    args.append(a[i]); i += 1
res = {}
for arg in args:
    pid, rel = arg.split('=', 1)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try: bpy.ops.import_scene.gltf(filepath=os.path.join(root, rel))
    except Exception as e: res[pid] = {'error': str(e)}; continue
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new(); names = []
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        me = o.evaluated_get(dg).to_mesh(); t = bmesh.new(); t.from_mesh(me); t.transform(o.matrix_world)
        mats = [s.material.name if s.material else '-' for s in o.material_slots] or ['-']
        for f in t.faces: f.material_index = len(names) + min(f.material_index, len(mats) - 1)
        names += [o.name + ' | ' + m for m in mats]
        me2 = bpy.data.meshes.new('t'); t.to_mesh(me2); bm.from_mesh(me2); t.free()
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0002)
    bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    # pulau
    seen, islands = set(), []
    for f0 in bm.faces:
        if f0.index in seen: continue
        st, isl = [f0], []
        seen.add(f0.index)
        while st:
            f = st.pop(); isl.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen: seen.add(g.index); st.append(g)
        islands.append(isl)
    zmin = min(v.co.z for v in bm.verts)
    out = []; redf = set()
    big = [isl for isl in islands if len({v for f in isl for v in f.verts}) >= 24]
    for k, isl in enumerate(big):
        vs = list({v for f in isl for v in f.verts}); lo = Vector((min(v.co[j] for v in vs) for j in range(3))); hi = Vector((max(v.co[j] for v in vs) for j in range(3)))
        if max(hi - lo) < .015: continue
        others = [f for m, o in enumerate(big) if m != k for f in o] + [f for o in islands if o not in big for f in o]
        if not others: continue
        ov = {}; vl, pl = [], []
        for f in others:
            idx = []
            for v in f.verts:
                if v.index not in ov: ov[v.index] = len(vl); vl.append(v.co.copy())
                idx.append(ov[v.index])
            pl.append(idx)
        tree = BVHTree.FromPolygons(vl, pl)
        step = max(1, len(vs) // 400)
        dmin = min((tree.find_nearest(v.co)[3] or 9) for v in vs[::step])
        if dmin > .002:   # dua arah: titik bagian lain ke permukaan pulau ini (kaki menyentuh tengah daun meja, bukan sudutnya)
            iv = {}; ivl, ipl = [], []
            for f in isl:
                idx = []
                for v in f.verts:
                    if v.index not in iv: iv[v.index] = len(ivl); ivl.append(v.co.copy())
                    idx.append(iv[v.index])
                ipl.append(idx)
            itree = BVHTree.FromPolygons(ivl, ipl)
            st2 = max(1, len(vl) // 6000)
            dmin = min(dmin, min((itree.find_nearest(c)[3] or 9) for c in vl[::st2]))
        onfloor = lo.z - zmin < .004
        mat = names[isl[0].material_index] if names else '-'
        info = {'part': mat, 'size_cm': [round(x * 100, 1) for x in hi - lo], 'z_cm': [round(lo.z * 100, 1), round(hi.z * 100, 1)], 'gap_mm': round(dmin * 1000, 1)}
        if dmin > .006 and not onfloor: info['flag'] = 'lepas'
        elif pid not in hang and not onfloor and dmin > .002:   # bagian yang menempel (celah ≤ 2 mm) ditopang dari samping — tidak dicek
            low = [v for v in vs if v.co.z < lo.z + .006][::max(1, len([v for v in vs if v.co.z < lo.z + .006]) // 60)]
            hits = 0; gaps = []
            for v in low:
                h = tree.ray_cast(v.co + Vector((0, 0, .001)), Vector((0, 0, -1)), 2.0)
                g = (h[3] - .001) if h[0] is not None else (v.co.z - zmin)
                gaps.append(g)
                if g < .015: hits += 1
            if low and hits / len(low) < .2:
                info['flag'] = 'ngambang'; info['below_cm'] = round(sorted(gaps)[len(gaps) // 2] * 100, 1)
        if 'flag' in info: out.append(info); redf |= {f.index for f in isl}
    res[pid] = {'islands': len(big), 'flags': out}
    print('FLOAT', pid, len(big), [f['flag'] + ':' + f['part'] + ':' + str(f.get('below_cm', f['gap_mm'])) for f in out][:8], flush=True)
    if rdir and out:   # render: semua abu, bagian bermasalah merah (3/4 + samping)
        import math
        me = bpy.data.meshes.new('chk'); grey = bpy.data.materials.new('g'); grey.diffuse_color = (.55, .55, .53, 1); red = bpy.data.materials.new('r'); red.diffuse_color = (.9, .08, .05, 1)
        me.materials.append(grey); me.materials.append(red)
        for f in bm.faces: f.material_index = 1 if f.index in redf else 0
        bm.to_mesh(me)
        for o in list(bpy.context.scene.objects): bpy.data.objects.remove(o, do_unlink=True)
        ob = bpy.data.objects.new('chk', me); bpy.context.scene.collection.objects.link(ob)
        sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_cavity = True
        sc.render.resolution_x = sc.render.resolution_y = 560; w = bpy.data.worlds.new('w'); sc.world = w; w.color = (.9, .88, .85); sh.background_type = 'WORLD'
        P = [v.co for v in me.vertices]; lo = Vector((min(p[j] for p in P) for j in range(3))); hi = Vector((max(p[j] for p in P) for j in range(3))); c = (lo + hi) / 2; R = max((hi - lo).length / 2, .02)
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 70
        for tag, az, el in (('34', -35, 14), ('side', 90, 6)):
            A, E = math.radians(az), math.radians(el); d = Vector((math.sin(A) * math.cos(E), -math.cos(A) * math.cos(E), math.sin(E)))
            cam.location = c + d * (R / math.sin(math.atan(18 / 70)) * 1.04); cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = os.path.join(rdir, pid + '-' + tag + '.png'); bpy.ops.render.render(write_still=True)
    bm.free()
json.dump(res, open(outp, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
