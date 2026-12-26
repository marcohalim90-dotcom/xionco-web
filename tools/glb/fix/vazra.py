# C123 (26 Des 2026) · VAZRA saklar & stopkontak (1 / 2 / 3 gang, European Outlet) — geometri dibangun ulang di tempat.
# Cacat model lama (furniture.py vazra_switch): tiga lapis kotak bertumpuk — pelat kuningan 8,6 penuh di belakang, badan hitam
# 8,2 menonjol 2 mm, lalu tombol 7,2 × 7,0 menonjol lagi 4 mm → dari 3/4 terbaca tangga berlapis dengan sudut kuningan bertakik,
# dan cincin hitam 5–6 mm di sekeliling tombol yang tidak ada di foto. Stopkontak EU: dua PIN baja menonjol 4 mm ke depan
# (itu steker, bukan stopkontak) dan cakram cekungan malah menonjol.
# Foto 01/05/06/07–10: pelat hitam satu badan bersudut bulat ±3,5 mm, garis kuningan tipis (±1 mm) masuk ±1,5 mm dari tepi,
# tombol bertekstur kulit mengisi seluruh bidang di dalam garis kuningan (2/3 gang: dibelah alur tipis tegak); EU: cekungan bulat
# Ø ±4 cm sedalam ±8 mm dengan bibir kuningan, dua lubang Ø 4,8 mm, dua klip arde di atas & bawah dinding cekungan.
# Nama node, material (kuningan, hitam doff, baja) & extras dipertahankan. Dinding di +Y (y = 1 cm), depan −Y, alas z = 0.
# blender -b --factory-startup --python tools/glb/fix/vazra.py -- <root>      (memproses keempat GLB)
import bpy, bmesh, sys, os, math
from mathutils import Vector as V, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
root = os.path.abspath(a[0])
S, YW = .086, .010            # sisi pelat, muka belakang (dinding)
ZC = S / 2


def rrect(hw, hh, r, n=6):
    pts = []
    for cx, cz, a0 in ((hw - r, -hh + r, -90), (hw - r, hh - r, 0), (-hw + r, hh - r, 90), (-hw + r, -hh + r, 180)):
        for k in range(n + 1):
            t = math.radians(a0 + 90 * k / n); pts.append((cx + r * math.cos(t), cz + r * math.sin(t)))
    return pts


def prism(bm, pts, y0, y1, mi, hole=None):
    """Pelat dari poligon (x, z) diekstrusi y0 → y1 (y0 = muka depan). hole = poligon dalam (cincin)."""
    def ring(p, y): return [bm.verts.new((x, y, z + ZC)) for x, z in p]
    fs = []
    if hole is None:
        f0, f1 = ring(pts, y0), ring(pts, y1)
        fs.append(bm.faces.new(f0)); fs.append(bm.faces.new(f1[::-1]))
        n = len(pts)
        for k in range(n): fs.append(bm.faces.new((f0[(k + 1) % n], f0[k], f1[k], f1[(k + 1) % n])))
    else:
        o0, o1, i0, i1 = ring(pts, y0), ring(pts, y1), ring(hole, y0), ring(hole, y1)
        n = len(pts)
        for k in range(n):
            k1 = (k + 1) % n
            fs.append(bm.faces.new((o0[k1], o0[k], i0[k], i0[k1])))       # muka depan
            fs.append(bm.faces.new((o1[k], o1[k1], i1[k1], i1[k])))       # belakang
            fs.append(bm.faces.new((o0[k1], o1[k1], o1[k], o0[k])[::-1]))  # sisi luar
            fs.append(bm.faces.new((i0[k], i1[k], i1[k1], i0[k1])[::-1]))  # sisi dalam
    for f in fs: f.material_index = mi
    return fs


def boxf(bm, x0, x1, y0, y1, z0, z1, mi, bev=0.0):
    r = bmesh.ops.create_cube(bm, size=1)['verts']
    for v in r: v.co = V(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    fs = list({f for v in r for f in v.link_faces})
    for f in fs: f.material_index = mi
    if bev:                                      # muka bevel baru diberi material yang sama (bawaan bmesh = indeks 0 = kuningan)
        es = list({e for f in fs for e in f.edges})
        res = bmesh.ops.bevel(bm, geom=es, offset=bev, segments=2, affect='EDGES', clamp_overlap=True, material=mi)
        fs = fs + list(res.get('faces', []))
    return fs


def cyl(bm, x, z, y0, y1, r, mi, seg=48):
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=y1 - y0,
                                matrix=Matrix.Translation((x, (y0 + y1) / 2, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    fs = list({f for v in res['verts'] for f in v.link_faces})
    for f in fs: f.material_index = mi
    return fs


def build(kind, n, mats):
    """Kembalikan mesh baru. Indeks material: 0 kuningan, 1 hitam doff, 2 baja (EU)."""
    bm = bmesh.new()
    # badan hitam: satu pelat bersudut bulat 3,5 mm, muka depan y = −1,5 mm, tepi depan dibulatkan 0,8 mm (bevel)
    body = prism(bm, rrect(S / 2, S / 2, .0035, 8), -.0015, YW, 1)
    es = [e for e in {e for f in body for e in f.edges} if abs(e.verts[0].co.y + .0015) < 1e-6 and abs(e.verts[1].co.y + .0015) < 1e-6]
    bmesh.ops.bevel(bm, geom=es, offset=.0008, segments=2, affect='EDGES', clamp_overlap=True, material=1)
    # garis kuningan tipis 1 mm, masuk 1,5 mm dari tepi, menonjol 0,3 mm
    ro, wi = S / 2 - .0015, .001
    prism(bm, rrect(ro, ro, .002, 6), -.0018, -.0010, 0, hole=rrect(ro - wi, ro - wi, .0012, 6))
    ri = ro - wi - .0002                 # bidang tombol (celah 0,2 mm ke garis kuningan)
    if kind == 'eu':
        # muka rata (satu tombol penuh) lalu cekungan dipotong dengan Boolean
        face = boxf(bm, -ri, ri, -.0022, -.0010, ZC - ri, ZC + ri, 1, bev=.0006)
    else:
        g = .0007
        w = (2 * ri - g * (n - 1)) / n
        for i in range(n):
            x0 = -ri + i * (w + g)
            boxf(bm, x0, x0 + w, -.0022, -.0010, ZC - ri, ZC + ri, 1, bev=.0006)
    me = bpy.data.meshes.new('vazra'); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    return me


def boolean_cut(ob, cutters):
    for bmc, keep_mi in cutters:
        cm = bpy.data.meshes.new('cut'); bmc.to_mesh(cm); bmc.free()
        ct = bpy.data.objects.new('cut', cm); bpy.context.collection.objects.link(ct)
        ct.data.materials.append(ob.data.materials[keep_mi])
        md = ob.modifiers.new('cut', 'BOOLEAN'); md.object = ct; md.operation = 'DIFFERENCE'; md.solver = 'EXACT'; md.use_self = True; md.material_mode = 'TRANSFER'
        with bpy.context.temp_override(object=ob, active_object=ob): bpy.ops.object.modifier_apply(modifier='cut')
        bpy.data.objects.remove(ct, do_unlink=True)


def eu_details(ob):
    """Cekungan Ø 3,9 cm sedalam 8 mm + dua lubang Ø 4,8 mm (Boolean, dinding ikut hitam), lalu bibir kuningan & klip arde baja."""
    c1 = bmesh.new(); cyl(c1, 0, ZC, -.006, .0065, .0195, 1, 64)
    c2 = bmesh.new(); [cyl(c2, x, ZC, .006, .0098, .0024, 1, 24) for x in (-.0095, .0095)]
    boolean_cut(ob, [(c1, 1), (c2, 1)])
    bm = bmesh.new(); bm.from_mesh(ob.data)
    # bibir kuningan: cincin tipis di tepi cekungan (r 1,95 → 2,1 cm), menonjol 0,3 mm dari muka
    pts_o = [(.021 * math.cos(2 * math.pi * k / 64), .021 * math.sin(2 * math.pi * k / 64)) for k in range(64)]
    pts_i = [(.0197 * math.cos(2 * math.pi * k / 64), .0195 * math.sin(2 * math.pi * k / 64)) for k in range(64)]
    prism(bm, pts_o, -.0025, -.0012, 0, hole=pts_i)
    # klip arde: lembar baja melengkung di dinding cekungan atas & bawah (lebar 6 mm, tinggi 6 mm ke dalam)
    for s in (-1, 1):
        boxf(bm, -.003, .003, -.0005, .0066, ZC + s * .0189 - .0006, ZC + s * .0189 + .0006, 2, bev=.0002)   # menempel dinding & dasar cekungan
    bm.to_mesh(ob.data); bm.free()


for rel, kind, n in (('model.glb', 'sw', 1), ('model-2-gang-1-way.glb', 'sw', 2), ('model-3-gang-1-way.glb', 'sw', 3), ('model-european-outlet.glb', 'eu', 0)):
    path = os.path.join(root, 'assets', 'items', 'vazra', rel)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    ob = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    mats = [s.material for s in ob.material_slots]
    byname = {m.name.split('.')[0]: m for m in mats}
    order = [byname['kuningan'], byname['hitam doff']] + ([byname['baja']] if 'baja' in byname else [])
    extras = {k: ob[k] for k in ob.keys() if not k.startswith('_')}
    old = ob.data; ob.data = build(kind, n, order); ob.matrix_world.identity(); bpy.data.meshes.remove(old)
    if kind == 'eu': eu_details(ob)
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    sh = me.attributes.get('sharp_edge') or me.attributes.new('sharp_edge', 'BOOLEAN', 'EDGE')
    bm = bmesh.new(); bm.from_mesh(me)
    for e in bm.edges:
        if not e.is_manifold or e.calc_face_angle(0) > math.radians(35): sh.data[e.index].value = True
    bm.free()
    uv = me.uv_layers.new(name='UVMap')
    for l in me.loops:
        c = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (c.x / S + .5, c.z / S)
    for k, v in extras.items(): ob[k] = v
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_extras=True)
    print('VAZRA', rel, 'cm', [round(x * 100, 2) for x in ob.dimensions], 'tris', sum(len(p.vertices) - 2 for p in me.polygons), [m.name for m in me.materials], flush=True)
