# Pembantu bangun ulang meja/kabinet C123 (26 Des 2026) — salinan kecil dari tools/glb/furniture.py (tidak diubah; agen lain memakainya).
# Dipakai oleh tools/glb/build/<id>.py:  blender -b --factory-startup --python tools/glb/build/<id>.py -- <root situs>
# Koordinat Blender (m): depan = −Y, atas = +Z, alas z = 0, tengah x = 0. Nama material & extras (role, xc_wood) sama dengan furniture.py.
import bpy, bmesh, os, math, mathutils
V = mathutils.Vector

def lin(h):
    h = h.lstrip('#'); s = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in s)
SPEC = {   # kunci: (nama, hex, metal, rough, role, alpha) — nilai sama dengan furniture.py
    'gelap': ('kayu gelap', '#7a4a30', 0, .55, 'wood', 1), 'terang': ('kayu terang', '#cdb08a', 0, .55, 'wood', 1),
    'black': ('besi hitam', '#1c1c1c', .3, .55, 'baked', 1), 'blackpanel': ('panel hitam', '#232323', 0, .7, 'baked', 1),
    'brass': ('kuningan', '#c9a063', 1, .3, 'baked', 1), 'glass': ('kaca', '#cfd8d6', 0, .05, 'glass', .3), 'smoke': ('kaca gelap', '#2b2b2b', .1, .08, 'baked', 1),
    'cream': ('cat krem gloss', '#cbbfb5', 0, .25, 'baked', 1), 'grey': ('cat abu', '#8c8d8e', 0, .6, 'baked', 1), 'dark': ('cat abu gelap', '#3a3b3d', 0, .45, 'baked', 1),
    'marble': ('marmer putih', '#e9e6e1', 0, .25, 'baked', 1),
}
MATS, PARTS = {}, []
def M(k):
    if k in MATS: return MATS[k]
    n, hx, me, ro, role, al = SPEC[k]
    m = bpy.data.materials.new(n); m.use_nodes = True; b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*lin(hx), 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro
    if al < 1:
        b.inputs['Alpha'].default_value = al
        if hasattr(m, 'surface_render_method'): m.surface_render_method = 'BLENDED'
    m['role'] = role
    if role == 'wood': m['xc_wood'] = k
    MATS[k] = m; return m
def uvbox(o, s=1.0):   # UV kotak dalam meter; U (arah serat) mengikuti sisi terpanjang potongan
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    ex = [max(v.co[k] for v in me.vertices) - min(v.co[k] for v in me.vertices) for k in range(3)] if me.vertices else [1, 1, 1]
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda k: abs(n[k])); a, b = [k for k in range(3) if k != ax]
        if ex[b] > ex[a]: a, b = b, a
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; uv[li].uv = (co[a] / s, co[b] / s)
def obj(bm, mk, smooth=False, name='part'):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.data.materials.append(M(mk))
    for p in o.data.polygons: p.use_smooth = smooth
    uvbox(o); PARTS.append(o); return o
def box(x0, x1, y0, y1, z0, z1, mk, bev=.0015, vround=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    if vround:
        es = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-6]
        bmesh.ops.bevel(bm, geom=es, offset=vround, segments=8, affect='EDGES')
    if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_length() > bev * 3], offset=bev, segments=2, affect='EDGES')
    o = obj(bm, mk)
    if vround:
        for p in o.data.polygons: p.use_smooth = max(abs(c) for c in p.normal) < .999
    return o
def bx(cx, cy, cz, sx, sy, sz, mk, **k): return box(cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2, mk, **k)
def lathe(prof, mk, seg=72):
    bm = bmesh.new(); rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)] for r, z in prof]
    for k in range(len(rings) - 1):
        for i in range(seg): bm.faces.new((rings[k][i], rings[k][(i + 1) % seg], rings[k + 1][(i + 1) % seg], rings[k + 1][i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = obj(bm, mk, smooth=True)
    for p in o.data.polygons: p.use_smooth = abs(p.normal.z) < .999   # tutup datar tetap rata
    return o
def rrect(w, d, r, seg=10):   # titik garis luar persegi panjang bersudut bulat (berlawanan jarum jam)
    pts = []; r = max(min(r, w / 2 - 1e-4, d / 2 - 1e-4), 0)
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts
def rstack(w, d, r, prof, mk, seg=10, smooth_sides=True):
    """badan bersudut bulat dari tumpukan cincin: prof = [(inset, z), ...] dari bawah ke atas; tutup bawah & atas datar.
       inset > 0 di ujung = tepi membulat/bevel (mis. tepi atas nakas)."""
    bm = bmesh.new(); rings = []
    for ins, z in prof:
        rings.append([bm.verts.new((x, y, z)) for x, y in rrect(w - 2 * ins, d - 2 * ins, r - ins, seg)])
    n = len(rings[0])
    for k in range(len(rings) - 1):
        for i in range(n): bm.faces.new((rings[k][i], rings[k][(i + 1) % n], rings[k + 1][(i + 1) % n], rings[k + 1][i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = obj(bm, mk)
    for p in o.data.polygons: p.use_smooth = smooth_sides and abs(p.normal.z) < .999
    return o
def frame(W, D, H, t=.015, mk='black', levels=(), z0=0, bev=.001):
    """rangka besi persegi: 4 tiang penuh + palang DI ANTARA tiang (menempel muka dalam tiang, tidak menembus) di z0, H dan tiap level"""
    x, y = W / 2 - t / 2, D / 2 - t / 2
    for sx in (-1, 1):
        for sy in (-1, 1): bx(sx * x, sy * y, z0 + H / 2, t, t, H, mk, bev=bev)
    for z in (z0 + t / 2, z0 + H - t / 2) + tuple(levels):
        bx(0, -y, z, W - 2 * t, t, t, mk, bev=bev); bx(0, y, z, W - 2 * t, t, t, mk, bev=bev)
        bx(-x, 0, z, t, D - 2 * t, t, mk, bev=bev); bx(x, 0, z, t, D - 2 * t, t, mk, bev=bev)
def board(W, D, z, th, mk, inset=0, cx=0, cy=0): return bx(cx, cy, z + th / 2, W - 2 * inset, D - 2 * inset, th, mk)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); PARTS.clear()
def export(root, pid, fname='model.glb'):
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS: o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]; bpy.ops.object.join(); ob = bpy.context.active_object; ob.name = pid
    out = os.path.join(root, 'assets/items', pid, fname); os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_extras=True)
    print('BUILD', pid, 'cm', [round(x * 100, 1) for x in ob.dimensions], 'tris', sum(len(p.vertices) - 2 for p in ob.data.polygons), round(os.path.getsize(out) / 1024), 'KB', out, flush=True)
    return out
