import bpy, sys, math
kind = sys.argv[1]; D = '/tmp/claude-0/s/165850043902/scratchpad/p33/plates/'
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.samples = 64; S.cycles.use_denoising = True
S.render.resolution_x, S.render.resolution_y = 1080, 1920; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
def mat(n, col, rough, metal=0, trans=0, ior=1.45, em=None, es=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
    if em: b.inputs['Emission Color'].default_value = em; b.inputs['Emission Strength'].default_value = es
    return m
def light(loc, e, col, size, rot, kind='AREA'):
    l = bpy.data.lights.new('a', kind); l.energy = e; l.color = col
    if kind == 'AREA': l.size = size
    o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = rot; S.collection.objects.link(o)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.01, 0.015, 0.03, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.3
if kind == 'rug':
    bpy.ops.mesh.primitive_plane_add(size=30); fl = bpy.context.object; fm = mat('floor', (0.05, 0.03, 0.02, 1), 0.35); fl.data.materials.append(fm)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.005)); r = bpy.context.object; r.scale = (0.8, 1.3, 1)
    m = bpy.data.materials.new('rug'); m.use_nodes = True; nt = m.node_tree; tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(D + 'rug_tex.png')
    b = nt.nodes['Principled BSDF']; nt.links.new(tex.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.9; r.data.materials.append(m)
    light((0, 1.2, 2.2), 60, (0.55, 0.65, 1.0), 1.2, (math.radians(-30), 0, 0))
    light((-1.2, -0.6, 0.6), 25, (1, 0.7, 0.4), 0.6, (math.radians(70), 0, math.radians(-60)))
    c = bpy.data.cameras.new('c'); c.lens = 32; c.dof.use_dof = True; c.dof.focus_distance = 2.2; c.dof.aperture_fstop = 2.2
    cam = bpy.data.objects.new('cam', c); cam.location = (0, -1.9, 1.15); cam.rotation_euler = (math.radians(58), 0, 0); S.collection.objects.link(cam); S.camera = cam
else:
    S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = 1080
    GOLD = mat('gold', (1, 0.74, 0.36, 1), 0.25, 1); GLASS = mat('glass', (0.95, 0.97, 1, 1), 0.02, trans=1.0); WOOD = mat('wood', (0.12, 0.05, 0.02, 1), 0.4)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.62, depth=0.12, location=(0, 0, 1.1), vertices=64); bpy.context.object.data.materials.append(WOOD)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.62, depth=0.12, location=(0, 0, -1.1), vertices=64); bpy.context.object.data.materials.append(WOOD)
    for a in range(3):
        an = a / 3 * 2 * math.pi + 0.5; bpy.ops.mesh.primitive_cylinder_add(radius=0.035, depth=2.1, location=(math.cos(an) * 0.52, math.sin(an) * 0.52, 0)); bpy.context.object.data.materials.append(GOLD)
    for z in (1.17, -1.17):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.6, minor_radius=0.03, location=(0, 0, z)); bpy.context.object.data.materials.append(GOLD)
    for s in (1, -1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.42, location=(0, 0, s * 0.5), segments=64, ring_count=32); g = bpy.context.object; g.scale.z = 1.35; g.data.materials.append(GLASS); bpy.ops.object.shade_smooth()
    light((-2, -2.5, 1.5), 250, (1, 0.8, 0.55), 1.5, (math.radians(60), 0, math.radians(-40)))
    light((2.2, -1, 0.5), 120, (0.6, 0.7, 1), 2, (math.radians(90), 0, math.radians(60)))
    light((0, 2.5, 1), 150, (1, 0.85, 0.6), 2, (math.radians(-80), 0, 0))
    c = bpy.data.cameras.new('c'); c.lens = 50; cam = bpy.data.objects.new('cam', c); cam.location = (0, -6.2, 0); cam.rotation_euler = (math.radians(90), 0, 0); S.collection.objects.link(cam); S.camera = cam
S.render.filepath = D + kind + '.png'; bpy.ops.render.render(write_still=True); print('DONE')
