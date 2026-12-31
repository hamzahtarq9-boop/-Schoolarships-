import bpy, math
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.samples = 64; S.cycles.use_denoising = True
S.render.resolution_x = S.render.resolution_y = 1400; S.render.film_transparent = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=128, ring_count=64); g = bpy.context.object; bpy.ops.object.shade_smooth()
m = bpy.data.materials.new('earth'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
tc = N.new('ShaderNodeTexCoord'); n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 1.6; n1.inputs['Detail'].default_value = 8; n1.inputs['Roughness'].default_value = 0.62
L.new(tc.outputs['Object'], n1.inputs['Vector'])
land = N.new('ShaderNodeValToRGB'); land.color_ramp.elements[0].position = 0.5; land.color_ramp.elements[1].position = 0.53; L.new(n1.outputs['Fac'], land.inputs['Fac'])
mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs[6].default_value = (0.004, 0.012, 0.035, 1); mix.inputs[7].default_value = (0.03, 0.035, 0.03, 1)
L.new(land.outputs['Color'], mix.inputs['Factor']); L.new(mix.outputs[2], b.inputs['Base Color'])
n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 40; n2.inputs['Detail'].default_value = 2; L.new(tc.outputs['Object'], n2.inputs['Vector'])
lights = N.new('ShaderNodeValToRGB'); lights.color_ramp.elements[0].position = 0.6; lights.color_ramp.elements[1].position = 0.75; L.new(n2.outputs['Fac'], lights.inputs['Fac'])
mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; L.new(lights.outputs['Color'], mul.inputs[0]); L.new(land.outputs['Color'], mul.inputs[1])
b.inputs['Emission Color'].default_value = (1, 0.62, 0.25, 1); L.new(mul.outputs[0], b.inputs['Emission Strength']); b.inputs['Roughness'].default_value = 0.6
g.data.materials.append(m)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1.035, segments=96, ring_count=48); at = bpy.context.object; bpy.ops.object.shade_smooth()
am = bpy.data.materials.new('atm'); am.use_nodes = True; an = am.node_tree; an.nodes.remove(an.nodes['Principled BSDF'])
lw = an.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.35; em = an.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (0.25, 0.45, 1, 1)
tr = an.nodes.new('ShaderNodeBsdfTransparent'); mx = an.nodes.new('ShaderNodeMixShader'); pw = an.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.5
an.links.new(lw.outputs['Facing'], pw.inputs[0]); an.links.new(pw.outputs[0], mx.inputs['Fac']); an.links.new(tr.outputs[0], mx.inputs[1]); an.links.new(em.outputs[0], mx.inputs[2])
em.inputs['Strength'].default_value = 3; an.links.new(mx.outputs[0], an.nodes['Material Output'].inputs['Surface']); at.data.materials.append(am)
l = bpy.data.lights.new('sun', 'SUN'); l.energy = 2.5; l.color = (0.7, 0.8, 1); o = bpy.data.objects.new('sun', l); o.rotation_euler = (math.radians(60), math.radians(-70), 0); S.collection.objects.link(o)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.0
c = bpy.data.cameras.new('c'); c.lens = 50; cam = bpy.data.objects.new('cam', c); cam.location = (0, -4.6, 0.6); cam.rotation_euler = (math.radians(82), 0, 0); S.collection.objects.link(cam); S.camera = cam
g.rotation_euler = (math.radians(15), 0, math.radians(40))
S.render.filepath = '/tmp/claude-0/s/165850043902/scratchpad/p34/plates/globe.png'; bpy.ops.render.render(write_still=True); print('DONE')
