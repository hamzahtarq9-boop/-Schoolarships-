# Red & white editorial 3D plates for P30. usage: python3 scene30.py <arch|minaret|rug> [scale] [samples]
import bpy, sys, math, os
name = sys.argv[1]; sc = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0; spp = int(sys.argv[3]) if len(sys.argv) > 3 else 64
D = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.samples = spp; S.cycles.use_denoising = True; S.cycles.device = 'CPU'
S.render.resolution_x, S.render.resolution_y = int(1080 * sc), int(1920 * sc)
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = 0.0
RED = (0.62, 0.012, 0.02, 1); WHITE = (0.85, 0.83, 0.8, 1)
def mat(n, col, rough=0.6, em=None, es=0.0, metal=0.0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if em: b.inputs['Emission Color'].default_value = em; b.inputs['Emission Strength'].default_value = es
    return m
def put(o, m): o.data.materials.append(m); return o
def box(loc, size, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object; o.scale = (size[0] / 2, size[1] / 2, size[2] / 2); return put(o, m)
def cyl(loc, r, d, m, v=48):
    bpy.ops.mesh.primitive_cylinder_add(location=loc, radius=r, depth=d, vertices=v); return put(bpy.context.object, m)
def bevel(o, w=0.02):
    md = o.modifiers.new('b', 'BEVEL'); md.width = w; md.segments = 3
def light(kind, loc, energy, col=(1, 1, 1), size=1.0, rot=(0, 0, 0), spot=None):
    d = bpy.data.lights.new(kind, kind); d.energy = energy; d.color = col
    if kind == 'AREA': d.size = size
    if kind == 'SPOT': d.spot_size = spot or 0.6; d.spot_blend = 0.4; d.shadow_soft_size = size
    o = bpy.data.objects.new(kind, d); o.location = loc; o.rotation_euler = rot; S.collection.objects.link(o); return o
def cam(loc, target, lens=35, fstop=None, focus=None):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('cam', c); o.location = loc; S.collection.objects.link(o)
    t = bpy.data.objects.new('t', None); t.location = target; S.collection.objects.link(t)
    k = o.constraints.new('TRACK_TO'); k.target = t; k.track_axis = 'TRACK_NEGATIVE_Z'; k.up_axis = 'UP_Y'
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus
    S.camera = o
def world(col, s):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']
    b.inputs[0].default_value = col; b.inputs[1].default_value = s
white = mat('white', WHITE, 0.75); red = mat('red', RED, 0.55); redm = mat('redm', RED, 0.35)
glow = mat('glow', (1, 0.9, 0.75, 1), 0.5, (1.0, 0.85, 0.65, 1), 18.0)
if name == 'arch':   # white wall with a lit mosque arch, red runner leading in
    world((0.9, 0.88, 0.85, 1), 0.25)
    box((0, 0, -0.05), (30, 30, 0.1), white)
    # wall with arch opening: two side blocks + top + arch made of a boolean
    wall = box((0, 3, 6), (14, 0.6, 12), white)
    bpy.ops.mesh.primitive_cylinder_add(location=(0, 3, 2.3), radius=0.85, depth=2, rotation=(math.pi / 2, 0, 0), vertices=64); c = bpy.context.object
    bpy.ops.mesh.primitive_cube_add(location=(0, 3, 1.15)); c2 = bpy.context.object; c2.scale = (0.85, 1, 1.16)
    for cut in (c, c2):
        md = wall.modifiers.new('bool', 'BOOLEAN'); md.object = cut; md.operation = 'DIFFERENCE'; cut.hide_render = True; cut.display_type = 'WIRE'
    # pointed-arch hint: thin red frame
    bpy.ops.mesh.primitive_torus_add(location=(0, 2.68, 2.3), rotation=(math.pi / 2, 0, 0), major_radius=0.92, minor_radius=0.04); tor = put(bpy.context.object, redm)
    bpy.ops.mesh.primitive_cube_add(location=(0, 2.68, 1.3)); hc = bpy.context.object; hc.scale = (1.2, 0.3, 1.0); hc.hide_render = True; hc.display_type = 'WIRE'
    md = tor.modifiers.new('half', 'BOOLEAN'); md.object = hc; md.operation = 'DIFFERENCE'
    for x in (-0.92, 0.92): box((x, 2.68, 1.15), (0.08, 0.08, 2.3), redm)
    box((0, 6, 2.5), (6, 0.2, 5), mat('glow2', (1, 0.9, 0.75, 1), 0.5, (1.0, 0.85, 0.65, 1), 6.0))
    box((0, 1.2, 0.012), (1.1, 6.5, 0.025), mat('runner', (0.5, 0.005, 0.012, 1), 0.85))
    light('AREA', (0, 4.6, 2.4), 250, (1, 0.85, 0.65), 1.6, (math.radians(90), 0, 0))
    light('AREA', (-4, -4, 6), 300, (1, 0.97, 0.95), 4, (math.radians(40), 0, math.radians(-40)))
    cam((0.0, -4.2, 0.7), (0, 3, 1.9), 28)
elif name == 'minaret':   # white minaret against a red sky
    world((0.55, 0.01, 0.02, 1), 0.9)
    box((0, 0, -0.05), (60, 60, 0.1), mat('redg', (0.45, 0.01, 0.015, 1), 0.8))
    cyl((0, 0, 3), 0.55, 6, white, 8); cyl((0, 0, 6.1), 0.85, 0.2, white, 8); cyl((0, 0, 6.18), 0.95, 0.06, redm, 8)
    cyl((0, 0, 7.0), 0.45, 1.6, white, 8); cyl((0, 0, 7.85), 0.62, 0.12, white, 8)
    bpy.ops.mesh.primitive_cone_add(location=(0, 0, 8.6), radius1=0.5, depth=1.4, vertices=8); put(bpy.context.object, white)
    bpy.ops.mesh.primitive_uv_sphere_add(location=(0, 0, 9.42), radius=0.09); put(bpy.context.object, redm)
    for z in (2.0, 4.0): cyl((0, 0, z), 0.58, 0.08, redm, 8)
    for i in range(4):   # small balcony windows (lit)
        a = i * math.pi / 2 + math.pi / 8; box((0.56 * math.cos(a), 0.56 * math.sin(a), 6.95), (0.12, 0.12, 0.5), glow, (0, 0, a))
    light('SUN', (0, 0, 10), 3.5, (1, 0.95, 0.9), rot=(math.radians(50), 0, math.radians(30)))
    light('AREA', (3, -4, 3), 400, (1, 0.9, 0.85), 3, (math.radians(70), 0, math.radians(35)))
    cam((1.2, -9.5, 1.2), (0, 0, 5.6), 28)
elif name == 'rug':   # red prayer rug on white floor under a beam of light
    world((0.02, 0.02, 0.022, 1), 0.2)
    box((0, 0, -0.05), (30, 30, 0.1), mat('floor', (0.75, 0.73, 0.7, 1), 0.6))
    rug = box((0, 0, 0.012), (1.2, 2.0, 0.024), mat('rugm', (0.45, 0.004, 0.01, 1), 0.9))
    for (w, h) in ((1.05, 1.85), (0.95, 1.75)):
        for s in (-1, 1):
            box((s * w / 2, 0, 0.026), (0.02, h, 0.004), white); box((0, s * h / 2, 0.026), (w, 0.02, 0.004), white)
    bpy.ops.mesh.primitive_torus_add(location=(0, 0.5, 0.027), major_radius=0.3, minor_radius=0.012); t2 = put(bpy.context.object, white)
    bpy.ops.mesh.primitive_cube_add(location=(0, 0.2, 0.03)); hc = bpy.context.object; hc.scale = (0.5, 0.3, 0.1); hc.hide_render = True
    md = t2.modifiers.new('half', 'BOOLEAN'); md.object = hc; md.operation = 'DIFFERENCE'
    for x in (-0.3, 0.3): box((x, 0.05, 0.027), (0.024, 0.9, 0.004), white)
    light('SPOT', (0, 0.1, 7), 1300, (1, 0.93, 0.85), 0.25, (0, 0, 0), spot=0.42)
    light('AREA', (0, -3, 4), 30, (1, 0.9, 0.85), 4, (math.radians(35), 0, 0))
    cam((0, -4.2, 3.4), (0, 0.15, 0), 40)
S.render.filepath = D + f'/plates/{name}.png'; bpy.ops.render.render(write_still=True); print('DONE', name)
