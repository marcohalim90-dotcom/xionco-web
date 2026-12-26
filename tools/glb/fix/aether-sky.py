# C123 · AETHER SKY (SKP pabrik, tanpa foto toko): kap drum terbuka tanpa bagian menyala → di panggung tidak pernah menyala.
# Ditambah diffuser opal di dasar dalam kap (nama material mengandung 'diffuser' = pemancar di world.js) + bohlam di tengah.
#   blender -b --factory-startup --python tools/glb/fix/aether-sky.py -- <root>   lalu compress.js
import bpy, bmesh, sys, os
from mathutils import Vector
root = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); f = os.path.join(root, 'assets/items/aether-sky/model.glb')
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
mw = ob.matrix_world; drum = [mw @ ob.data.vertices[v].co for p in ob.data.polygons if ob.material_slots[p.material_index].material.name == 'DefaultMaterial' for v in p.vertices]
lo = Vector((min(c.x for c in drum), min(c.y for c in drum), min(c.z for c in drum))); hi = Vector((max(c.x for c in drum), max(c.y for c in drum), max(c.z for c in drum)))
c = (lo + hi) / 2; r = min(hi.x - lo.x, hi.y - lo.y) / 2 - .008
def mat(name, hx, em, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    lin = lambda h: tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5))
    b.inputs['Base Color'].default_value = (*lin(hx), 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Emission Color'].default_value = (*lin(em), 1); b.inputs['Emission Strength'].default_value = 1.0; m['role'] = 'baked'; return m
def add(bm, name, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in me.polygons]; return o
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=r, radius2=r, depth=.003); bm.transform(__import__('mathutils').Matrix.Translation((c.x, c.y, lo.z + .035)))
add(bm, 'aether-sky diffuser', mat('acrylic diffuser white', '#f3efe8', '#ffe3bd', .45))
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=.03); bm.transform(__import__('mathutils').Matrix.Translation((c.x, c.y, lo.z + .11)))
add(bm, 'aether-sky bulb', mat('bulb', '#fff2dc', '#ffd59e', .3))
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=.014, radius2=.014, depth=.05); bm.transform(__import__('mathutils').Matrix.Translation((c.x, c.y, lo.z + .155)))
add(bm, 'aether-sky fitting', mat('black fitting', '#1c1c1c', '#000000', .55))
print('AETHERSKY drum r %.3f z %.3f..%.3f' % (r, lo.z, hi.z))
bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_extras=True, export_image_format='WEBP', export_apply=True)
