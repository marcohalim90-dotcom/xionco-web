# Pembantu bangun ulang KABINET / RAK C123 (26 Des 2026, "bantal pada poel terlalu mengambang … check lagi model2 yang masih aneh").
# Salinan dari tools/glb/furniture.py (tidak diubah; agen lain memakainya) dengan perbaikan sambungan:
#   - frame(): palang DI ANTARA tiang (menempel muka dalam tiang) — dulu palang selebar rangka menembus tiang (muka sebidang → z-fighting,
#     pulau palang "ngambang"/lepas di float-check).
#   - papan ambalan DUDUK DI ATAS palang (bawah papan = atas palang), papan atas mengisi bukaan cincin atas (tidak menumpuk muka atas).
#   - mover(): bagian bergerak jadi objek 'xcm_<id>' dengan titik asal di engsel/rel + extras xc_motion (sama dengan furniture.py).
# Dipakai tools/glb/build/<id>.py:  blender -b --factory-startup --python tools/glb/build/<id>.py -- <root situs> [varian ...]
# Koordinat Blender (m): depan = −Y, atas = +Z, alas z = 0, tengah x = 0. Nama material & extras (role, xc_wood, lib) sama dengan furniture.py.
import bpy, bmesh, os, math, mathutils
V = mathutils.Vector

def lin(h):
    h = h.lstrip('#'); s = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in s)
SPEC = {   # kunci: (nama, hex, metal, rough, role, alpha) — nilai sama dengan furniture.py
    'gelap': ('kayu gelap', '#7a4a30', 0, .55, 'wood', 1), 'terang': ('kayu terang', '#cdb08a', 0, .55, 'wood', 1),
    'black': ('besi hitam', '#1c1c1c', .3, .55, 'baked', 1), 'blackpanel': ('panel hitam', '#232323', 0, .7, 'baked', 1),
    'smoke': ('kaca gelap', '#2b2b2b', .1, .08, 'baked', 1),
    'grey': ('cat abu', '#8c8d8e', 0, .6, 'baked', 1), 'dark': ('cat abu gelap', '#3a3b3d', 0, .45, 'baked', 1),
    'green': ('cat hijau tua', '#3b4a49', 0, .65, 'baked', 1), 'led': ('led strip', '#fff1dc', 0, .5, 'baked', 1),
    'steel': ('baja', '#b9bbbd', 1, .3, 'baked', 1), 'fabric': ('kain linen', '#c4b8a6', 0, .9, 'fabric', 1),
}
WOODLIB = {'walnut': ('wood-walnut', '#673e2f', .75, 'gelap')}   # kayu bertekstur pustaka (furniture.py WOODLIB)
MATS, PARTS, MOVE = {}, [], []
ROOT = None
def woodlib(k):
    import numpy as np
    setname, hx, ctr, cls = WOODLIB[k]; d = os.path.join(ROOT, 'assets', 'library', 'textures', setname)
    m = bpy.data.materials.new('%s %s x%s %s (lib)' % (setname, hx, ctr, cls)); m.use_nodes = True; nt = m.node_tree
    b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED')
    a = nt.nodes.new('ShaderNodeTexImage'); a.image = bpy.data.images.load(os.path.join(d, 'albedo.webp'))
    px = np.empty(len(a.image.pixels), dtype=np.float32); a.image.pixels.foreach_get(px); px = px.reshape(-1, 4); mu = px[:, :3].mean(0)
    px[:, :3] = mu + (px[:, :3] - mu) * ctr; px[:, :3] = np.clip(px[:, :3] * (np.array(lin(hx), dtype=np.float32) / np.maximum(mu, 1e-3)), 0, 1)
    im2 = bpy.data.images.new(setname + '-tint', a.image.size[0], a.image.size[1]); im2.pixels.foreach_set(px.ravel()); im2.pack(); a.image = im2
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(d, 'normal.webp')); n.image.colorspace_settings.name = 'Non-Color'
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .5; nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .5; m['role'] = 'wood'; m['lib'] = setname; m['xc_wood'] = cls; MATS[k] = m; return m
def M(k):
    if k in MATS: return MATS[k]
    if k in WOODLIB: return woodlib(k)
    n, hx, me, ro, role, al = SPEC[k]
    m = bpy.data.materials.new(n); m.use_nodes = True; b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*lin(hx), 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro
    if al < 1:
        b.inputs['Alpha'].default_value = al
        if hasattr(m, 'surface_render_method'): m.surface_render_method = 'BLENDED'
    if k == 'led': b.inputs['Emission Color'].default_value = (*lin('#ffd9a8'), 1); b.inputs['Emission Strength'].default_value = 1.5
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
def box(x0, x1, y0, y1, z0, z1, mk, bev=.0015):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_length() > bev * 3], offset=bev, segments=2, affect='EDGES')
    return obj(bm, mk)
def bx(cx, cy, cz, sx, sy, sz, mk, **k): return box(cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2, mk, **k)
def rodx(x0, x1, y, z, r=.0125, mk='steel', seg=24):   # pipa bulat sumbu X (gantungan baju)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=x1 - x0)
    for v in bm.verts: v.co = V(((x0 + x1) / 2 + v.co.z, y + v.co.x, z + v.co.y))
    return obj(bm, mk, smooth=True)
def frame(W, D, H, t=.015, mk='black', levels=(), z0=0, bev=.001, sides_only=()):
    """rangka besi persegi: 4 tiang penuh + palang DI ANTARA tiang (menempel muka dalam tiang, tidak menembus) di z0, H dan tiap level.
       sides_only: level yang hanya diberi palang samping kiri-kanan (penopang ambalan, tidak terlihat dari depan)."""
    x, y = W / 2 - t / 2, D / 2 - t / 2
    for sx in (-1, 1):
        for sy in (-1, 1): bx(sx * x, sy * y, z0 + H / 2, t, t, H, mk, bev=bev)
    for z in (z0 + t / 2, z0 + H - t / 2) + tuple(levels):
        bx(0, -y, z, W - 2 * t, t, t, mk, bev=bev); bx(0, y, z, W - 2 * t, t, t, mk, bev=bev)
        bx(-x, 0, z, t, D - 2 * t, t, mk, bev=bev); bx(x, 0, z, t, D - 2 * t, t, mk, bev=bev)
    for z in sides_only:
        bx(-x, 0, z, t, D - 2 * t, t, mk, bev=bev); bx(x, 0, z, t, D - 2 * t, t, mk, bev=bev)
def board(W, D, z, th, mk, inset=0, cx=0, cy=0, bev=.0015): return bx(cx, cy, z + th / 2, W - 2 * inset, D - 2 * inset, th, mk, bev=bev)
def mover(mid, objs, pivot, **spec): MOVE.append((mid, list(objs), pivot, spec)); return objs
def reset(root):
    global ROOT
    ROOT = os.path.abspath(root)
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); PARTS.clear(); MOVE.clear()
def export(pid, fname='model.glb'):
    """sama dengan furniture.py: badan = satu objek bernama pid; tiap bagian bergerak = objek 'xcm_<id>' (titik asal di pivot, extras xc_motion)."""
    moving = {o.name for _, obs, _, _ in MOVE for o in obs}
    bpy.ops.object.select_all(action='DESELECT')
    stat = [o for o in PARTS if o.name not in moving]
    for o in stat: o.select_set(True)
    bpy.context.view_layer.objects.active = stat[0]; bpy.ops.object.join(); ob = bpy.context.active_object; ob.name = pid
    movers = []
    for mid, obs, pv, spec in MOVE:
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs: o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        if len(obs) > 1: bpy.ops.object.join()
        m = bpy.context.active_object; m.name = 'xcm_' + mid
        bpy.context.scene.cursor.location = V(pv); bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
        m['xc_motion'] = dict(id=mid, **{k: v for k, v in spec.items() if k != 'parent'}); movers.append(m)
    for (mid, _, _, spec), m in zip(MOVE, movers):
        if spec.get('parent'):
            pa = bpy.data.objects['xcm_' + spec['parent']]; m.parent = pa; m.matrix_parent_inverse = pa.matrix_world.inverted()
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    for m in movers: m.select_set(True)
    out = os.path.join(ROOT, 'assets/items', pid, fname); os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_extras=True)
    tris = sum(len(p.vertices) - 2 for o in [ob] + movers for p in o.data.polygons)
    pts = [o.matrix_world @ V(c) for o in [ob] + movers for c in o.bound_box]
    dims = [round((max(p[i] for p in pts) - min(p[i] for p in pts)) * 100, 1) for i in range(3)]
    print('BUILD', pid, fname, 'cm', dims, 'gerak', [m.name for m in movers], 'tris', tris, round(os.path.getsize(out) / 1024), 'KB', flush=True)
    return out
