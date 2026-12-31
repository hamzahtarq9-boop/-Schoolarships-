# usage: python3 props.py clock <minute_angle_deg> <out> | cal <year> <out>
import bpy, sys, math
kind = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.samples = 48; S.cycles.use_denoising = True
S.render.resolution_x, S.render.resolution_y = 1080, 1080; S.render.film_transparent = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
A = '/home/user/-Schoolarships-/noor_assets/fonts/'
def mat(n, col, rough, metal=0, em=None, es=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if em: b.inputs['Emission Color'].default_value = em; b.inputs['Emission Strength'].default_value = es
    return m
GOLD = mat('gold', (1, 0.74, 0.36, 1), 0.22, 1); DARK = mat('d', (0.012, 0.016, 0.03, 1), 0.4); IVORY = mat('i', (0.85, 0.8, 0.7, 1), 0.6); RED = mat('r', (0.35, 0.02, 0.03, 1), 0.5)
def txt(body, size, loc, m, font='Alexandria[wght].ttf', rot=(math.pi / 2, 0, math.pi), ext=0.01):
    bpy.ops.object.text_add(location=loc, rotation=rot); t = bpy.context.object; t.data.body = body; t.data.font = bpy.data.fonts.load(A + font)
    t.data.size = size; t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'; t.data.extrude = ext; t.data.materials.append(m); return t
if kind == 'clock':
    ang = float(sys.argv[2])
    bpy.ops.mesh.primitive_cylinder_add(radius=1.0, depth=0.08, vertices=96, rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(DARK)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.05, major_segments=96, rotation=(math.pi / 2, 0, 0), location=(0, -0.04, 0)); bpy.context.object.data.materials.append(GOLD)
    for i in range(60):
        a = i / 60 * 2 * math.pi; L = 0.12 if i % 5 == 0 else 0.04; W_ = 0.025 if i % 5 == 0 else 0.008
        bpy.ops.mesh.primitive_cube_add(location=(math.sin(a) * (0.86 - L / 2), -0.05, math.cos(a) * (0.86 - L / 2)), rotation=(0, a, 0)); o = bpy.context.object; o.scale = (W_, 0.01, L / 2); o.data.materials.append(GOLD)
    def hand(length, width, a, y):
        bpy.ops.mesh.primitive_cube_add(location=(0, y, 0)); h = bpy.context.object; h.scale = (width, 0.01, length / 2)
        bpy.ops.object.transform_apply(scale=True); h.data.transform(__import__('mathutils').Matrix.Translation((0, 0, length / 2 - 0.08))); h.rotation_euler = (0, math.radians(a), 0); h.data.materials.append(GOLD)
    if ang < 0: pass
    elif ang == 1: hand(0.5, 0.03, 0, -0.08)
    else: hand(0.78, 0.018, 0, -0.1)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.045, depth=0.06, rotation=(math.pi / 2, 0, 0), location=(0, -0.12, 0)); bpy.context.object.data.materials.append(GOLD)
    cam_loc = (0, -3.6, 0); tgt = (0, 0, 0)
else:
    yr = sys.argv[2]
    bpy.ops.mesh.primitive_cube_add(location=(0, 0, 0)); p = bpy.context.object; p.scale = (0.8, 0.01, 1.0); p.data.materials.append(IVORY)
    bpy.ops.mesh.primitive_cube_add(location=(0, -0.012, 0.82)); b = bpy.context.object; b.scale = (0.8, 0.005, 0.18); b.data.materials.append(RED if yr == '٢٠٢٦' else GOLD)
    for x in (-0.5, -0.17, 0.17, 0.5):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.06, minor_radius=0.012, location=(x, -0.02, 1.0), rotation=(0, math.pi / 2, 0)); bpy.context.object.data.materials.append(GOLD)
    cam_loc = (0.3, -3.3, 0.1); tgt = (0, 0, 0)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.05
def light(loc, e, col, size, rot):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.color = col; l.size = size; o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = rot; S.collection.objects.link(o)
light((-2, -2.5, 1.5), 220, (1, 0.8, 0.55), 1.5, (math.radians(60), 0, math.radians(-40)))
light((2.2, -1.5, -0.5), 70, (0.6, 0.7, 1), 2, (math.radians(100), 0, math.radians(50)))
c = bpy.data.cameras.new('c'); c.lens = 55; cam = bpy.data.objects.new('cam', c); cam.location = cam_loc; S.collection.objects.link(cam)
t = bpy.data.objects.new('t', None); t.location = tgt; S.collection.objects.link(t); k = cam.constraints.new('TRACK_TO'); k.target = t; k.track_axis = 'TRACK_NEGATIVE_Z'; k.up_axis = 'UP_Y'; S.camera = cam
S.render.filepath = sys.argv[3]; bpy.ops.render.render(write_still=True); print('DONE')
