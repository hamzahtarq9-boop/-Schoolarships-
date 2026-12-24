# Blender scene builder for P29 «قيام الليل» — renders still plates. usage: python3 scene.py <plate> [res_scale] [samples]
import bpy, math, sys, os, random
from mathutils import Vector
D = os.path.dirname(os.path.abspath(__file__)); OUT = D + '/plates/'
plate = sys.argv[1]; RS = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0; SMP = int(sys.argv[3]) if len(sys.argv) > 3 else 96
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = SMP; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = int(1080 * RS), int(1920 * RS)
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.cycles.max_bounces = 6; sc.view_settings.exposure = 0.55; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False

def mat(name, col=(0.8, 0.8, 0.8), rough=0.6, emit=None, estr=0.0, img=None, noise=None, metal=0.0, brick=None, scale=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(D + '/tex/' + img)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    elif noise:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = noise; n.inputs['Detail'].default_value = 8
        r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*[c * 0.75 for c in col], 1); r.color_ramp.elements[1].color = (*col, 1)
        nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
        bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.25
        nt.links.new(n.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    elif brick:
        t = nt.nodes.new('ShaderNodeTexBrick'); t.inputs['Scale'].default_value = scale
        t.inputs['Color1'].default_value = (*col, 1); t.inputs['Color2'].default_value = (*[c * 0.8 for c in col], 1)
        t.inputs['Mortar'].default_value = (*[c * 0.45 for c in col], 1); t.inputs['Mortar Size'].default_value = brick
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*col, 1)
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = estr
    return m
def box(name, loc, size, m, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object; o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2); bpy.ops.object.transform_apply(scale=True)
    if bevel: md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 3
    o.data.materials.append(m); return o
def cyl(name, loc, r, h, m, verts=32, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot); o = bpy.context.object; o.name = name
    o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def sphere(name, loc, scl, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=loc); o = bpy.context.object; o.name = name
    o.scale = scl; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def light(kind, loc, energy, col, size=0.1, rot=(0, 0, 0)):
    bpy.ops.object.light_add(type=kind, location=loc, rotation=rot); l = bpy.context.object
    l.data.energy = energy; l.data.color = col
    if kind in ('POINT', 'SPOT'): l.data.shadow_soft_size = size
    if kind == 'AREA': l.data.size = size
    return l
def cam(loc, look, lens=35):
    bpy.ops.object.camera_add(location=loc); c = bpy.context.object; c.data.lens = lens
    d = Vector(look) - Vector(loc); c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.camera = c
    c.data.dof.use_dof = True; c.data.dof.focus_distance = d.length; c.data.dof.aperture_fstop = 2.8; return c
def world(col, strength=1.0):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (*col, 1); bg.inputs['Strength'].default_value = strength

DAWN = plate.endswith('dawn')
WARM = (1.0, 0.62, 0.28); MOON = (0.45, 0.6, 1.0) if not DAWN else (1.0, 0.62, 0.45)
# ---------------------------------------------------------------- ROOM
def room(state='A'):
    world((0.004, 0.006, 0.015) if not DAWN else (0.03, 0.02, 0.025), 1.0)
    plaster = mat('plaster', (0.62, 0.50, 0.38), 0.9, noise=6)
    wood = mat('wood', (0.30, 0.17, 0.08), 0.55, brick=0.002, scale=9.0)
    dark = mat('darkwood', (0.16, 0.08, 0.04), 0.5)
    box('floor', (0, 0, -0.05), (8, 8, 0.1), wood)
    # back wall with window opening (x -0.6..0.6, z 1.0..2.3)
    box('bw1', (-2.3, 3.0, 1.6), (3.4, 0.25, 3.2), plaster); box('bw2', (2.3, 3.0, 1.6), (3.4, 0.25, 3.2), plaster)
    box('bw3', (0, 3.0, 0.5), (1.2, 0.25, 1.0), plaster); box('bw4', (0, 3.0, 2.75), (1.2, 0.25, 0.9), plaster)
    box('lw', (-3.0, 0, 1.6), (0.25, 8, 3.2), plaster); box('rw', (3.0, 0, 1.6), (0.25, 8, 3.2), plaster)
    box('ceil', (0, 0, 3.2), (8, 8, 0.1), dark)
    for i in range(-3, 4): box(f'beam{i}', (i * 0.9, 0.5, 3.1), (0.14, 7, 0.14), dark)
    # window frame + lattice + sill w/ snow
    for x in (-0.6, 0.6): box(f'wf{x}', (x, 2.9, 1.65), (0.08, 0.12, 1.3), dark)
    for z in (1.0, 2.3): box(f'wz{z}', (0, 2.9, z), (1.28, 0.12, 0.08), dark)
    for i in range(1, 6): box(f'lv{i}', (-0.6 + i * 0.2, 2.92, 1.65), (0.025, 0.04, 1.3), dark)
    for i in range(1, 6): box(f'lh{i}', (0, 2.92, 1.0 + i * 0.2167), (1.2, 0.04, 0.025), dark)
    box('sill', (0, 2.82, 0.97), (1.45, 0.3, 0.06), dark)
    snow = mat('snow', (0.92, 0.95, 1.0), 0.8)
    box('snowsill', (0, 3.25, 1.02), (1.3, 0.3, 0.08), snow, bevel=0.03)
    # outside: night sky plane + far snowy roofs
    box('sky', (0, 7, 2), (12, 0.1, 8), mat('skym', (0, 0, 0), 1, emit=MOON, estr=0.35 if not DAWN else 0.8))
    for i in range(7): box(f'roof{i}', (-3 + i * 1.0 + random.uniform(-.2, .2), 5.5, random.uniform(0.6, 1.3)), (0.9, 1, 0.08), snow)
    light('AREA', (0, 3.6, 1.65), 420 if not DAWN else 600, MOON, size=1.2, rot=(math.radians(90), 0, 0))
    light('AREA', (-0.5, 0.0, 3.0), 7, (0.55, 0.62, 0.9), size=3.0)
    light('POINT', (-0.5, 2.25, 0.75), 6, WARM, size=0.05)
    light('SUN', (0, 6, 5), 0.6 if not DAWN else 1.6, MOON, rot=(math.radians(-55), 0, 0))
    # bed (left)
    box('bedbase', (-1.6, 1.3, 0.22), (1.7, 2.3, 0.44), dark, bevel=0.03)
    box('mattress', (-1.6, 1.3, 0.55), (1.6, 2.2, 0.22), mat('mat', (0.85, 0.80, 0.70), 0.8), bevel=0.06)
    box('headboard', (-1.6, 2.45, 0.9), (1.7, 0.1, 0.9), dark, bevel=0.03)
    sphere('pillow', (-1.6, 2.1, 0.78), (0.55, 0.22, 0.11), mat('pil', (0.88, 0.84, 0.76), 0.9))
    qm = mat('quilt', (1, 1, 1), 0.85, img='quilt.png')
    if state == 'A':
        q = box('quilt', (-1.6, 1.0, 0.74), (1.75, 1.75, 0.18), qm, bevel=0.07)
        sphere('lump', (-1.6, 1.1, 0.82), (0.45, 0.8, 0.16), qm)
    else:
        q = box('quilt', (-1.6, 0.55, 0.72), (1.75, 0.85, 0.16), qm, bevel=0.07)
        q2 = box('fold', (-1.6, 1.0, 0.82), (1.75, 0.35, 0.22), qm, bevel=0.1)
        sphere('dent', (-1.6, 2.05, 0.81), (0.25, 0.12, 0.04), mat('dentm', (0.6, 0.55, 0.5), 0.9))
    for o in [q]:
        s = o.modifiers.new('s', 'SUBSURF'); s.levels = 2
        tx = bpy.data.textures.new('cl', 'CLOUDS'); tx.noise_scale = 0.35
        dm = o.modifiers.new('d', 'DISPLACE'); dm.texture = tx; dm.strength = 0.06
    # small table + clay cup + water jug by bed
    cyl('tbl', (-0.45, 2.3, 0.25), 0.28, 0.5, dark); cyl('cup', (-0.5, 2.3, 0.55), 0.06, 0.1, mat('clay', (0.5, 0.25, 0.12), 0.7))
    # prayer corner (right): rug + lantern on brass tray
    bpy.ops.mesh.primitive_plane_add(size=1, location=(1.55, 1.25, 0.012)); rug = bpy.context.object
    rug.scale = (0.85, 1.5, 1); rug.data.materials.append(mat('rug', (1, 1, 1), 0.95, img='rug.png'))
    brass = mat('brass', (0.85, 0.6, 0.25), 0.3, metal=1.0)
    cyl('tray', (2.35, 2.2, 0.03), 0.28, 0.04, brass)
    cyl('lbase', (2.35, 2.2, 0.08), 0.12, 0.06, brass, 6)
    cyl('lglass', (2.35, 2.2, 0.3), 0.12, 0.38, mat('glass', (1, 0.8, 0.5), 0.2, emit=WARM, estr=6), 6)
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.14, radius2=0.02, depth=0.16, location=(2.35, 2.2, 0.57)); bpy.context.object.data.materials.append(brass)
    for a in range(6): box(f'bar{a}', (2.35 + 0.12 * math.cos(a * 1.047), 2.2 + 0.12 * math.sin(a * 1.047), 0.3), (0.015, 0.015, 0.4), brass)
    L = light('POINT', (2.35, 2.2, 0.32), 55 if not DAWN else 30, WARM, size=0.05)
    # niche shelf with book above prayer corner
    box('shelf', (2.85, 1.6, 1.3), (0.25, 0.8, 0.04), dark); box('book', (2.85, 1.45, 1.4), (0.2, 0.28, 0.16), mat('bk', (0.05, 0.25, 0.18), 0.6))
    # door frame (front-left) for doorway shot
    if plate == 'room_door':
        box('dj1', (-0.9, -2.2, 1.2), (0.18, 0.2, 2.4), dark); box('dj2', (0.9, -2.2, 1.2), (0.18, 0.2, 2.4), dark)
        box('dh', (0, -2.2, 2.45), (2.0, 0.2, 0.2), dark)
        box('dl1', (-2.0, -2.2, 1.6), (2.0, 0.2, 3.2), plaster); box('dl2', (2.0, -2.2, 1.6), (2.0, 0.2, 3.2), plaster)
        dr = box('door', (-1.25, -1.75, 1.1), (0.08, 0.9, 2.2), mat('door', (0.25, 0.13, 0.06), 0.5, brick=0.01, scale=1.5))
# ---------------------------------------------------------------- WUDU niche
def wudu():
    world((0.003, 0.005, 0.012), 1)
    tile = mat('tile', (0.12, 0.36, 0.38), 0.35, brick=0.01, scale=6)
    stone = mat('stone', (0.55, 0.52, 0.48), 0.8, noise=12)
    box('w', (0, 1.0, 1.5), (4, 0.2, 3), tile); box('fl', (0, 0, -0.05), (4, 4, 0.1), stone)
    box('basin', (0, 0.6, 0.45), (1.2, 0.55, 0.9), stone, bevel=0.04)
    box('water', (0, 0.6, 0.86), (1.0, 0.4, 0.04), mat('wat', (0.2, 0.35, 0.45), 0.02))
    cu = mat('copper', (0.75, 0.38, 0.2), 0.25, metal=1.0)
    sphere('jug', (0.35, 0.55, 1.05), (0.16, 0.16, 0.2), cu); cyl('neck', (0.35, 0.55, 1.3), 0.05, 0.2, cu)
    cyl('spout', (0.18, 0.55, 1.12), 0.025, 0.3, cu, rot=(0, math.radians(-60), 0))
    cyl('tap', (0, 0.88, 1.25), 0.03, 0.25, cu, rot=(math.radians(90), 0, 0))
    box('win', (-1.2, 0.95, 1.9), (0.6, 0.1, 0.8), mat('wn', (0, 0, 0), 1, emit=MOON, estr=1.5))
    light('AREA', (-1.2, 0.5, 1.9), 60, MOON, size=0.7, rot=(math.radians(90), 0, 0))
    light('POINT', (1.3, -0.4, 1.0), 25, WARM, size=0.1)
# ---------------------------------------------------------------- TOWN
def town(close=False):
    world((0.006, 0.01, 0.03), 1)
    snow = mat('snow', (0.9, 0.93, 1.0), 0.8); wall = mat('wall', (0.30, 0.27, 0.25), 0.9, noise=8)
    darkwin = mat('dw', (0.02, 0.02, 0.03), 0.4); lit = mat('lw', (1, 0.7, 0.35), 0.3, emit=WARM, estr=12)
    box('ground', (0, 0, -0.05), (80, 80, 0.1), snow)
    random.seed(4)
    for i in range(-6, 7):
        for j in range(0, 10):
            if i == 0 and j == 0: continue
            x, y = i * 3.2 + random.uniform(-.4, .4), j * 3.4 + 2
            h = random.uniform(2.2, 4.2); w = random.uniform(2.2, 2.8)
            box(f'h{i}_{j}', (x, y, h / 2), (w, 2.6, h), wall)
            box(f'r{i}_{j}', (x, y, h + 0.07), (w + 0.2, 2.8, 0.14), snow, bevel=0.05)
            box(f'wn{i}_{j}', (x, y - 1.31, h * 0.6), (0.4, 0.04, 0.5), darkwin)
    # hero house (front center)
    box('hero', (0, 2, 2.0), (3.0, 2.6, 4.0), wall); box('heroroof', (0, 2, 4.08), (3.3, 2.9, 0.16), snow, bevel=0.06)
    box('herowin', (0.4, 0.69, 2.4), (0.8, 0.04, 1.0), lit)
    for k in range(1, 4): box(f'hl{k}', (0.4 - 0.4 + k * 0.2, 0.66, 2.4), (0.03, 0.04, 1.0), mat('wd', (0.1, 0.05, 0.02), 0.5))
    box('hsill', (0.4, 0.6, 1.86), (1.0, 0.25, 0.1), snow, bevel=0.03)
    box('herodoor', (-0.8, 0.69, 0.9), (0.8, 0.06, 1.8), mat('hd', (0.22, 0.11, 0.05), 0.5))
    light('POINT', (0.4, 0.2, 2.4), 80, WARM, size=0.3)
    box('hlamp', (-0.8, 0.6, 2.1), (0.12, 0.12, 0.22), lit); light('POINT', (-0.8, 0.4, 2.1), 15, WARM, size=0.05)
    sphere('moon', (-14, 45, 22), (1.6, 1.6, 1.6), mat('moonm', (1, 1, 1), 1, emit=(0.85, 0.9, 1.0), estr=6))
    light('SUN', (0, 0, 10), 0.55, MOON, rot=(math.radians(-50), 0, math.radians(-20)))
    # starfield: tiny emissive spheres on a far dome
    sm = mat('star', (1, 1, 1), 1, emit=(1, 0.95, 0.85), estr=8)
    for k in range(160):
        a = random.uniform(-1.2, 1.2); e = random.uniform(0.15, 0.9); R = 70
        sphere(f's{k}', (R * math.sin(a) * math.cos(e), R * math.cos(a) * math.cos(e), R * math.sin(e)), (0.08, 0.08, 0.08), sm)

P = plate
if P.startswith('room') or P.startswith('bed') or P.startswith('prayer'):
    room('A' if P == 'room_bed_A' else 'B')
    if P in ('room_bed_A', 'room_bed_B'): cam((0.9, -1.6, 1.55), (-1.3, 1.7, 0.75), 30)
    elif P == 'bed_close': cam((-0.75, 0.9, 1.05), (-1.6, 2.05, 0.8), 45)
    elif P == 'room_door': cam((0, -3.1, 1.55), (-0.8, 1.8, 0.9), 28)
    elif P.startswith('prayer_wide'): cam((-0.4, -1.3, 1.45), (1.9, 2.0, 0.7), 30)
    elif P == 'prayer_close': cam((1.3, 0.2, 0.45), (2.3, 2.3, 0.35), 40)
elif P == 'wudu': wudu(); cam((-0.6, -0.9, 1.75), (0.15, 0.6, 0.95), 38)
elif P == 'town_close': town(); cam((2.4, -5.5, 1.2), (0.2, 0.7, 2.6), 26)
elif P == 'town_wide': town(); cam((-2, -10, 7.5), (1, 10, 1.5), 30)
sc.render.filepath = OUT + P + '.png'
bpy.ops.render.render(write_still=True)
print('DONE', P)
