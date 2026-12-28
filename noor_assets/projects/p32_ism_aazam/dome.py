import bpy, math
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.samples = 64; S.cycles.use_denoising = True
S.render.resolution_x, S.render.resolution_y = 1080, 1920; S.render.film_transparent = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = -0.8
def mat(n, col, rough, metal=0, em=None, es=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if em: b.inputs['Emission Color'].default_value = em; b.inputs['Emission Strength'].default_value = es
    return m
GREEN = mat('g', (0.03, 0.30, 0.12, 1), 0.35, 0.2); STONE = mat('s', (0.42, 0.38, 0.32, 1), 0.75)
GOLD = mat('gold', (1, 0.72, 0.3, 1), 0.25, 1.0); WIN = mat('w', (1, 0.7, 0.35, 1), 0.5, em=(1, 0.65, 0.3, 1), es=2.5)
def add(o, m): o.data.materials.append(m); return o
bpy.ops.mesh.primitive_cylinder_add(radius=1.25, depth=1.0, location=(0, 0, 0.5), vertices=64); add(bpy.context.object, STONE)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1.2, location=(0, 0, 1.0), segments=64, ring_count=32); d = bpy.context.object; d.scale.z = 1.25; add(d, GREEN)
bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cylinder_add(radius=0.04, depth=0.5, location=(0, 0, 2.7)); add(bpy.context.object, GOLD)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.09, location=(0, 0, 2.6)); add(bpy.context.object, GOLD)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, location=(0, 0, 2.98)); add(bpy.context.object, GOLD)
for i in range(16):   # lit arched windows around the drum
    a = i / 16 * 2 * math.pi; bpy.ops.mesh.primitive_cube_add(location=(math.cos(a) * 1.24, math.sin(a) * 1.24, 0.5), rotation=(0, 0, a))
    w = bpy.context.object; w.scale = (0.03, 0.09, 0.22); add(w, WIN)
bpy.ops.mesh.primitive_cube_add(location=(0, 0, -0.6)); b = bpy.context.object; b.scale = (5, 3, 0.6); add(b, STONE)
for x in (-3.2, 3.2):   # minarets
    bpy.ops.mesh.primitive_cylinder_add(radius=0.22, depth=5.2, location=(x, 0.6, 2.6), vertices=8); add(bpy.context.object, STONE)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.34, depth=0.18, location=(x, 0.6, 4.2), vertices=8); add(bpy.context.object, STONE)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.15, depth=0.35, location=(x, 0.6, 4.6), vertices=8); add(bpy.context.object, WIN)
    bpy.ops.mesh.primitive_cone_add(radius1=0.24, depth=0.9, location=(x, 0.6, 5.25), vertices=8); add(bpy.context.object, GREEN)
for i in range(9):    # arcade lights on the base
    bpy.ops.mesh.primitive_cube_add(location=(-4 + i, -3.01, -0.55)); w = bpy.context.object; w.scale = (0.25, 0.02, 0.35); add(w, WIN)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.04, 0.08, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
def light(loc, e, col, size, rot):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.color = col; l.size = size; o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = rot; S.collection.objects.link(o)
light((-5, -6, 6), 900, (0.6, 0.75, 1.0), 5, (math.radians(55), 0, math.radians(-40)))
light((3, -4, -0.2), 500, (1.0, 0.7, 0.4), 4, (math.radians(95), 0, math.radians(35)))
light((0, 4, 3), 400, (0.5, 0.7, 1.0), 4, (math.radians(-60), 0, 0))
c = bpy.data.cameras.new('c'); c.lens = 26; cam = bpy.data.objects.new('cam', c); cam.location = (0, -8.2, -0.3); cam.rotation_euler = (math.radians(101), 0, 0); S.collection.objects.link(cam); S.camera = cam
S.render.filepath = '/tmp/claude-0/s/165850043902/scratchpad/p32/plates/dome.png'; bpy.ops.render.render(write_still=True); print('DONE')
