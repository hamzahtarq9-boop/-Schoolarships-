# usage: python3 card.py <closed|open> [scale] [samples]  -> plates/card_<state>.png (RGBA, transparent)
import bpy, sys, math, os
st = sys.argv[1]; sc = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0; spp = int(sys.argv[3]) if len(sys.argv) > 3 else 64
D = os.path.dirname(os.path.abspath(__file__)); FONT = '/home/user/-Schoolarships-/noor_assets/fonts/CormorantGaramond-Italic[wght].ttf'
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.samples = spp; S.cycles.use_denoising = True
S.render.resolution_x, S.render.resolution_y = int(1080 * sc), int(1920 * sc); S.render.film_transparent = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = -0.6
def mat(n, col, rough, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; return m
RED = mat('red', (0.16, 0.003, 0.006, 1), 0.5, coat=0.4); GOLD = mat('gold', (1.0, 0.72, 0.32, 1), 0.25, 1.0); GOLD.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.7, 0.3, 1); GOLD.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.9; CREAM = mat('cream', (0.8, 0.74, 0.62, 1), 0.7)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.05
def panel(name, m, x, rot):
    bpy.ops.mesh.primitive_cube_add(); o = bpy.context.object; o.scale = (0.5, 0.008, 0.72); bpy.ops.object.transform_apply(scale=True)
    o.location = (0.5, 0, 0); bpy.ops.object.transform_apply(location=True)   # hinge at x=0
    md = o.modifiers.new('b', 'BEVEL'); md.width = 0.004; md.segments = 2; o.data.materials.append(m)
    o.rotation_euler = (0, 0, rot); o.location = (x, 0, 0); return o
def gold_text(body, size, parent, loc, rot=(math.pi / 2, 0, 0)):
    bpy.ops.object.text_add(location=(0, 0, 0)); t = bpy.context.object; t.data.body = body
    t.data.font = bpy.data.fonts.load(FONT); t.data.size = size; t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'; t.data.extrude = 0.003; t.data.offset = 0.006
    t.data.materials.append(GOLD); t.rotation_euler = rot; t.location = loc; t.parent = parent; return t
def border(parent, y):
    for (lx, lz, sx, sz) in ((0.5, 0.66, 0.43, 0.004), (0.5, -0.66, 0.43, 0.004), (0.07, 0, 0.004, 0.66), (0.93, 0, 0.004, 0.66)):
        bpy.ops.mesh.primitive_cube_add(location=(lx, y, lz)); b = bpy.context.object; b.scale = (sx, 0.002, sz); b.data.materials.append(GOLD); b.parent = parent
if st == 'closed':
    back = panel('back', RED, -0.5, 0); front = panel('front', RED, -0.5, 0); front.location.y = -0.018
    border(front, -0.0105); gold_text('Merry', 0.26, front, (0.5, -0.011, 0.14)); gold_text('Christmas', 0.24, front, (0.5, -0.011, -0.12))
    rot = (math.radians(4), 0, math.radians(-18))
else:
    back = panel('back', RED, 0.0, 0)
    inner = panel('inner', CREAM, 0, 0); inner.location.y = -0.009; inner.scale = (0.95, 1, 0.95)
    front = panel('front', RED, 0.0, math.radians(150)); front.location.y = -0.02
    border(inner, -0.0105)
    rot = (math.radians(4), 0, math.radians(-12))
root = bpy.data.objects.new('root', None); S.collection.objects.link(root)
for o in list(S.objects):
    if o.parent is None and o.type in ('MESH', 'FONT') and o != root: o.parent = root
root.rotation_euler = rot
def light(kind, loc, e, col, size=1, rot=(0, 0, 0)):
    d = bpy.data.lights.new(kind, kind); d.energy = e; d.color = col
    if kind == 'AREA': d.size = size
    o = bpy.data.objects.new(kind, d); o.location = loc; o.rotation_euler = rot; S.collection.objects.link(o)
light('AREA', (-2.2, -1.8, 1.2), 160, (1, 0.78, 0.5), 1.2, (math.radians(70), 0, math.radians(-50)))
light('AREA', (2.0, -1.0, 0.4), 40, (1, 0.85, 0.7), 2, (math.radians(80), 0, math.radians(60)))
light('AREA', (0.5, 2, 1.5), 80, (1, 0.7, 0.4), 1, (math.radians(-60), 0, 0))
c = bpy.data.cameras.new('c'); c.lens = 50; cam = bpy.data.objects.new('cam', c); cam.location = (0.0 if st == 'closed' else 0.3, -4.4, 0.25); S.collection.objects.link(cam)
t = bpy.data.objects.new('t', None); t.location = (0.0 if st == 'closed' else 0.25, 0, 0); S.collection.objects.link(t)
k = cam.constraints.new('TRACK_TO'); k.target = t; k.track_axis = 'TRACK_NEGATIVE_Z'; k.up_axis = 'UP_Y'; S.camera = cam
S.render.filepath = f'{D}/plates/card_{st}.png'; bpy.ops.render.render(write_still=True); print('DONE', st)
