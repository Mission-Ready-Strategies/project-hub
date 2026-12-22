"""The sample toolbox: a steel box with a hinged lid, a lift-out tray and a few tools.

Run it through the line, like every build:
  node tools/blender.mjs --name "Toolbox" -- -b -P assets/toolbox/build.py
  node tools/blender.mjs --name "Workbench picture" --big -- -b -P assets/toolbox/build.py -- --scene

Meters, Z up, the front faces -Y. The glb turns that into Y up, front to +Z.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

WIDE, DEEP, TALL = .46, .21, .165  # the body
WALL = .0022
LID = .068
SKIRT, GAP = .010, .0012  # the lid drops over the rim with a hair of clearance


def material(name, color, metallic=0., roughness=.5, coat=0.):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    if 'Coat Weight' in shader.inputs:
        shader.inputs['Coat Weight'].default_value = coat
    return mat


def finish(bm, name, mat, bevel=0., segments=2, smooth=True):
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    item = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(item)
    mesh.materials.append(mat)
    if bevel:
        mod = item.modifiers.new('Bevel', 'BEVEL')
        mod.width, mod.segments, mod.limit_method, mod.angle_limit = bevel, segments, 'ANGLE', math.radians(35)
        mod.harden_normals = True
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = True
        mesh.set_sharp_from_angle(angle=math.radians(35))
    return item


def block(name, size, at, mat, bevel=.001, segments=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(at) @ Matrix.Diagonal((*size, 1)))
    return finish(bm, name, mat, bevel, segments)


def rod(name, radius, length, at, mat, axis='X', bevel=.0008, sides=20, radius2=None):
    turn = {'X': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'Y': Matrix.Rotation(math.pi / 2, 4, 'X'), 'Z': Matrix.Identity(4)}[axis]
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=radius, radius2=radius if radius2 is None else radius2, depth=length, matrix=Matrix.Translation(at) @ turn)
    return finish(bm, name, mat, bevel)


def tray_shape(name, size, at, wall, mat, bevel):
    """An open box with real thickness: outer walls, a rim, inner walls and a floor."""
    x, y, z = size
    bm = bmesh.new()

    def ring(dx, dy, height):
        return [bm.verts.new((at[0] + sx * dx, at[1] + sy * dy, at[2] + height)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    outer = [ring(x / 2, y / 2, 0), ring(x / 2, y / 2, z)]
    inner = [ring(x / 2 - wall, y / 2 - wall, z), ring(x / 2 - wall, y / 2 - wall, wall)]
    for a, b in ((outer[0], outer[1]), (outer[1], inner[0]), (inner[0], inner[1])):
        for i in range(4):
            bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
    bm.faces.new(outer[0][::-1])
    bm.faces.new(inner[1])
    return finish(bm, name, mat, bevel)


def lid_shape(name, mat):
    """A pressed lid: a sloped profile along X, closed at both ends, open below."""
    out = WALL + GAP
    half, wide = DEEP / 2 + out, WIDE / 2 + out
    outer = [(-half, -SKIRT), (-half, .022), (-half + .042, LID), (half - .042, LID), (half, .022), (half, -SKIRT)]
    inner = [(-half + WALL, -SKIRT), (-half + WALL, .0211), (-half + .0428, LID - WALL), (half - .0428, LID - WALL), (half - WALL, .0211), (half - WALL, -SKIRT)]
    bm = bmesh.new()

    def loop(profile, x):
        return [bm.verts.new((x, y, z)) for y, z in profile]
    a, b = loop(outer, -wide), loop(outer, wide)
    c, d = loop(inner, -wide + WALL), loop(inner, wide - WALL)
    n = len(outer)
    for i in range(n - 1):
        bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        bm.faces.new((c[i], d[i], d[i + 1], c[i + 1]))
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    bm.faces.new(c[::-1])
    bm.faces.new(d)
    for i in (0, n - 1):  # the front and back edges
        bm.faces.new((a[i], b[i], d[i], c[i]))
    for o, k in ((a, c), (b, d)):  # the end edges
        bm.faces.new((o[0], k[0], k[-1], o[-1]))
    return finish(bm, name, mat, .003)


def tube(name, points, radius, mat, resolution=4):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = '3D', radius, resolution, True
    line = curve.splines.new('BEZIER')
    line.bezier_points.add(len(points) - 1)
    for p, at in zip(line.bezier_points, points):
        p.co = at
        p.handle_left_type = p.handle_right_type = 'AUTO'
    line.resolution_u = 6
    item = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(item)
    bpy.context.view_layer.objects.active = item
    bpy.ops.object.select_all(action='DESELECT')
    item.select_set(True)
    bpy.ops.object.convert(target='MESH')
    item = bpy.context.object
    item.data.materials.append(mat)
    return item


def join(name, items):
    bpy.ops.object.select_all(action='DESELECT')
    graph = bpy.context.evaluated_depsgraph_get()
    for item in items:
        mesh = bpy.data.meshes.new_from_object(item.evaluated_get(graph))
        item.modifiers.clear()
        item.data = mesh
        item.select_set(True)
    bpy.context.view_layer.objects.active = items[0]
    if len(items) > 1:
        bpy.ops.object.join()
    whole = bpy.context.object
    whole.name = whole.data.name = name
    return whole


def toolbox(opened):
    paint = material('Red paint', (.47, .028, .018), .15, .34, .6)
    inside = material('Inside paint', (.055, .06, .068), .2, .55)
    steel = material('Steel', (.62, .63, .64), 1., .3)
    rubber = material('Black rubber', (.018, .019, .021), 0., .72)
    amber = material('Amber handle', (.85, .33, .02), 0., .28, .4)

    foot = .004
    body = [tray_shape('Body', (WIDE, DEEP, TALL), (0, 0, foot), WALL, paint, .004)]
    # Two pressed ribs run round the front and the back, sunk into the wall.
    for side in (-1, 1):
        for z in (.045, .105):
            body.append(block('Rib', (WIDE - .05, .006, .010), (0, side * (DEEP / 2 + .0005), foot + z), paint, .0022))
    feet = [block('Foot', (.034, .026, foot + .002), (x * (WIDE / 2 - .035), y * (DEEP / 2 - .03), (foot + .002) / 2), rubber, .0012) for x in (-1, 1) for y in (-1, 1)]
    top = foot + TALL

    lid = [lid_shape('Lid', paint)]
    lid_top = LID
    for x in (-.075, .075):
        lid.append(block('Handle mount', (.022, .034, .007), (x, 0, lid_top + .003), steel, .0015))
    lid_steel = [tube('Handle', [(-.075, 0, lid_top + .004), (-.071, 0, lid_top + .028), (-.05, 0, lid_top + .036), (.05, 0, lid_top + .036), (.071, 0, lid_top + .028), (.075, 0, lid_top + .004)], .0042, steel)]
    grip = [rod('Grip', .0092, .088, (0, 0, lid_top + .036), rubber, 'X', .002, 20)]
    front = -(DEEP / 2 + WALL + GAP)
    hasps = []
    for x in (-.135, .135):
        lid_steel.append(block('Hasp plate', (.034, .003, .018), (x, front - .0008, .008), steel, .0008))
        hasps.append(block('Latch base', (.036, .0062, .034), (x, -DEEP / 2 - .0022, top - .034), steel, .001))
        axle = Vector((x, -DEEP / 2 - .0058, top - .021))
        hasps.append(rod('Latch pin', .0032, .040, axle, steel, 'X', .0006, 14))
        # The lever rides on the pin and runs up in front of the hasp plate (which spans top-.001 to top+.017).
        # Its lip turns back over the plate's top edge. Both sit .6 mm clear of the plate, the lip of the lid too.
        catch = [block('Latch lever', (.026, .0034, .0446), (x, -DEEP / 2 - .0080, top - .0017), steel, .001),
                 block('Latch hook', (.0272, .0035, .0036), (x, -DEEP / 2 - .00575, top + .0194), steel, .0008)]
        if opened:  # unlatched, the lever drops forward on its pin, clear of the rim
            swing = Matrix.Translation(axle) @ Matrix.Rotation(math.radians(150), 4, 'X') @ Matrix.Translation(-axle)
            for item in catch:
                item.data.transform(swing)
        hasps += catch
    # The knuckles of the hinge sit behind the body, just under the lid's skirt.
    pin = Vector((0, DEEP / 2 + WALL + GAP + .0022, top - .004))
    hinge = [rod('Hinge', .0036, .09, (x, pin.y, pin.z), steel, 'X', .0006, 14) for x in (-.13, .13)]

    # The tray hangs on two ledges, so it never floats.
    tray_z = foot + .104
    ledges = [block('Tray ledge', (.010, DEEP - .03, .004), (x * (WIDE / 2 - WALL - .0045), 0, tray_z - .0018), inside, .0008) for x in (-1, 1)]
    tray = [tray_shape('Tray', (WIDE - .012, .118, .046), (0, .036, tray_z), .0018, inside, .002),
            block('Divider', (.0022, .1145, .036), (.075, .036, tray_z + .019), inside, .0006)]
    floor = tray_z + .0018

    tools = [
        ('Screwdriver', [rod('a', .0125, .098, (-.13, .012, floor + .0127), amber, 'X', .004, 12), rod('b', .0036, .125, (-.022, .012, floor + .0127), steel, 'X', .0008, 12)]),
        ('Nut driver', [rod('a', .0110, .086, (-.140, .052, floor + .0112), rubber, 'X', .0035, 12), rod('b', .0034, .100, (-.049, .052, floor + .0112), steel, 'X', .0006, 12), rod('c', .0062, .022, (.008, .052, floor + .0112), steel, 'X', .001, 6)]),
        ('Sockets', [rod(str(i), r, .026, (.105 + i * .034, .030, floor + .013), steel, 'Z', .0014, 20) for i, r in enumerate((.0135, .012, .0105))]),
        ('Tape', [rod('a', .021, .021, (.118, .070, floor + .0105), rubber, 'Z', .003, 24), rod('b', .0125, .0225, (.118, .070, floor + .0112), amber, 'Z', .001, 20)]),
    ]

    lid_whole = [join('Lid', lid), join('Handle', lid_steel), join('Grip', grip)]
    place = Matrix.Translation((0, 0, top))
    if opened:
        place = Matrix.Translation(pin) @ Matrix.Rotation(math.radians(-104), 4, 'X') @ Matrix.Translation(-pin) @ place
    for item in lid_whole:
        item.data.transform(place)
    parts = [join('Body', body), join('Feet', feet), join('Latches', hasps), join('Hinges', hinge), join('Tray ledges', ledges), join('Tray', tray), *lid_whole]
    parts += [join(name, items) for name, items in tools]
    return parts


def clean():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for store in (bpy.data.meshes, bpy.data.curves, bpy.data.materials):
        for item in list(store):
            store.remove(item)


def light(name, kind, at, look, energy, size=1., color=(1, 1, 1)):
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = energy, color
    if kind == 'AREA':
        data.size = size
    item = bpy.data.objects.new(name, data)
    item.location = at
    item.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(item)
    return item


def camera(at, look, lens, focus=None, stop=4.):
    data = bpy.data.cameras.new('Camera')
    data.lens = lens
    data.clip_start = .01
    if focus is not None:
        data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, focus, stop
    item = bpy.data.objects.new('Camera', data)
    item.location = at
    item.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(item)
    bpy.context.scene.camera = item


def render(file, width, height, samples, world):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising = samples, True
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = width, height, 100
    scene.render.image_settings.file_format = 'JPEG' if file.endswith('.jpg') else 'PNG'
    scene.render.image_settings.quality = 88
    scene.world = scene.world or bpy.data.worlds.new('World')
    scene.world.use_nodes = True
    background = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    background.inputs[0].default_value, background.inputs[1].default_value = (*world, 1), 1
    scene.view_settings.view_transform = 'AgX'
    scene.render.filepath = os.path.normpath(os.path.join(HERE, file))
    bpy.ops.render.render(write_still=True)


def wood(name, light_color, dark_color, scale):
    mat = material(name, light_color, 0, .55)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    where, stretch, noise, ramp = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeMapping'), nodes.new('ShaderNodeTexNoise'), nodes.new('ShaderNodeValToRGB')
    info, shift = nodes.new('ShaderNodeObjectInfo'), nodes.new('ShaderNodeVectorMath')
    stretch.inputs['Scale'].default_value = scale
    noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value, noise.inputs['Distortion'].default_value = 3, 9, 1.2
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*dark_color, 1), (*light_color, 1)
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .32, .68
    links.new(where.outputs['Object'], shift.inputs[0])
    links.new(info.outputs['Random'], shift.inputs[1])
    links.new(shift.outputs[0], stretch.inputs['Vector'])
    links.new(stretch.outputs[0], noise.inputs['Vector'])
    links.new(noise.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], shader.inputs['Base Color'])
    return mat


def scene_picture():
    """The bench behind the sample screens."""
    clean()
    toolbox(True)
    box = [o for o in bpy.context.scene.objects]
    turn = Matrix.Translation((.34, .10, 0)) @ Matrix.Rotation(math.radians(-16), 4, 'Z')
    for item in box:
        item.data.transform(turn)
    bench = wood('Bench wood', (.36, .20, .095), (.17, .085, .036), (1.2, 14, 14))
    wall = wood('Wall boards', (.075, .125, .135), (.050, .088, .098), (22, 22, 1.6))
    steel = material('Shelf steel', (.45, .46, .47), 1, .38)
    for i in range(7):
        block('Plank', (2.6, .118, .04), (0, -.52 + i * .121, -.0202), bench, .003)
    for i in range(20):
        block('Board', (.128, .02, 1.6), (-1.24 + i * .131, .40, .76), wall, .004)
    block('Shelf', (1.5, .17, .024), (-.30, .305, .50), bench, .003)
    for x in (-.86, .26):
        block('Bracket', (.018, .15, .01), (x, .312, .483), steel, .002)
        block('Bracket', (.018, .01, .12), (x, .384, .43), steel, .002)
    tins = [((.62, .13, .05), .05, .115), ((.09, .20, .27), .058, .13), ((.55, .38, .10), .042, .09), ((.36, .37, .36), .05, .10), ((.13, .25, .16), .055, .125), ((.60, .56, .48), .045, .105)]
    for i, (color, radius, tall) in enumerate(tins):
        x = -.90 + i * .185
        rod('Tin', radius, tall, (x, .30, .512 + tall / 2), material('Tin %d' % i, color, .1, .45), 'Z', .003, 40)
        rod('Tin rim', radius + .0025, .008, (x, .30, .512 + tall - .006), steel, 'Z', .002, 40)
    # A lamp just out of the picture throws warm light over the bench.
    light('Lamp', 'AREA', (-.35, -.35, 1.15), (.05, .1, 0), 34, .28, (1, .74, .46))
    light('Window', 'AREA', (1.9, -1.4, 1.5), (.2, .2, .1), 38, 1.5, (.62, .78, 1))
    camera((-.02, -1.18, .50), (.02, .16, .20), 34, 1.24, 2.4)
    render('../../Design/ui/workbench.jpg', 1920, 1080, 160, (.012, .015, .02))


def model():
    for name, opened in (('closed', False), ('open', True)):
        clean()
        parts = toolbox(opened)
        bpy.ops.object.select_all(action='DESELECT')
        for part in parts:
            part.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'toolbox-%s.glb' % name), export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
        print('Toolbox', name, sum(len(p.data.loop_triangles) or sum(len(f.vertices) - 2 for f in p.data.polygons) for p in parts), 'triangles')
    floor = material('Studio floor', (.55, .56, .58), 0, .8)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=6)
    finish(bm, 'Floor', floor)
    light('Key', 'AREA', (-1.1, -1.3, 1.5), (0, 0, .1), 30, .9)
    light('Fill', 'AREA', (1.5, -.8, .9), (0, 0, .1), 9, 1.2)
    light('Rim', 'AREA', (.4, 1.6, 1.4), (0, 0, .15), 30, .7)
    camera((-.70, -1.06, .74), (0, .06, .150), 58)
    render('preview.png', 960, 720, 96, (.30, .32, .35))


scene_picture() if '--scene' in ARGS else model()
