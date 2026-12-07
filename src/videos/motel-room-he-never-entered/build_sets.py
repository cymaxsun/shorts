"""Build the editable Blender sets and export their textured glTF handoff.

Run set_textures.py first, then Blender --background --python build_sets.py.
All coordinates in this script use the final Three.js convention (Y up).
"""

from math import atan2, cos, pi, sin, tau
from pathlib import Path
import random
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "out" / "motel-doorway"
ASSETS = ROOT / "public" / HERE.name
TEXTURES = OUT / "textures"
PREVIEW = "--preview" in sys.argv
ONLY = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
ASSETS.mkdir(parents=True, exist_ok=True)


def b(v):
    return v[0], -v[2], v[1]


def material(name, metal=0.0, emit=0.0, printed=False, cutout=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    links = mat.node_tree.links
    def image_node(path, data=False):
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(TEXTURES / path), check_existing=True)
        node.image.colorspace_settings.name = "Non-Color" if data else "sRGB"
        return node
    albedo = image_node(f"{name}.png")
    links.new(albedo.outputs["Color"], bsdf.inputs["Base Color"])
    if cutout:
        links.new(albedo.outputs["Alpha"], bsdf.inputs["Alpha"])
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = .72
    if not printed:
        rough = image_node(f"{name}-rough.png", True)
        links.new(rough.outputs["Color"], bsdf.inputs["Roughness"])
        normal = nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = .33
        links.new(image_node(f"{name}-normal.png", True).outputs["Color"], normal.inputs["Color"])
        links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])
    if emit:
        links.new(albedo.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emit
    return mat


M = {name: material(name, {"brass": .72, "steel": .55, "puddle": .54, "glass": .26, "sedan-paint": .57, "airframe": .39}.get(name, 0),
                    {"sky": .40, "nav-red": 1.1, "nav-green": .94}.get(name, 0))
     for name in ("walnut", "honey", "plywood", "teal", "trim", "paper-wall", "blue-wall", "brick",
                  "concrete", "asphalt", "grass", "tile", "rug", "brass", "steel", "red", "black", "cream", "sky",
                  "floorboards", "glass", "puddle", "orange", "curtain", "sedan-paint", "tire",
                  "airframe", "cabin", "seat", "nav-red", "nav-green")}
PRINT = {name: material(name, emit=.37 if name in ("office", "fuel", "vacancy") else 0, printed=True)
         for name in ("office", "fuel", "construction", "checkin", "ticket-de", "ticket-dc", "usd", "cad", "dem", "pump",
                      "vacancy", "regular", "route", "site-office", "rates", "stamp-blue", "stamp-red",
                      "border", "stop-here")}
INK = {name: material(name, printed=True, cutout=True) for name in ("key-hand-ink", "cash-hand-ink")}
GLOW = M["cream"].copy()
GLOW.name = "Amber Lamps"
bulb = next(node for node in GLOW.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
bulb.inputs["Emission Color"].default_value = (1, .61, .29, 1)
bulb.inputs["Emission Strength"].default_value = 1.0


def finish(obj, name, mat, parent=None):
    obj.name = name
    if mat:
        obj.data.materials.append(M[mat] if isinstance(mat, str) else mat)
    if parent:
        obj.parent = parent
    return obj


def empty(name, at=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = b(at)
    return obj


def box(name, at, dims, mat, bevel=.014, parent=None, yaw=0, repeat=(1, 1)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=b(at))
    obj = bpy.context.object
    obj.dimensions = b((dims[0], dims[1], -dims[2]))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    uv = obj.data.uv_layers.active.data
    for poly in obj.data.polygons:
        axis = max(range(3), key=lambda i: abs(poly.normal[i]))
        for loop in poly.loop_indices:
            x, y, z = obj.data.vertices[obj.data.loops[loop].vertex_index].co
            if axis == 2:
                u, v = x / dims[0], y / dims[2]
            elif axis == 1:
                u, v = x / dims[0], z / dims[1]
            else:
                u, v = -y / dims[2], z / dims[1]
            uv[loop].uv = ((u + .5) * repeat[0], (v + .5) * repeat[1])
    if bevel:
        mod = obj.modifiers.new("Soft edge", "BEVEL")
        mod.width = min(bevel, min(dims) * .36)
        mod.segments = 2
        mod = obj.modifiers.new("Weighted surface normals", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
    obj.rotation_euler.z = yaw
    return finish(obj, name, mat, parent)


def panel(name, at, width, height, mat, ground=False, parent=None, yaw=0):
    points = [(-width / 2, -height / 2), (width / 2, -height / 2), (width / 2, height / 2), (-width / 2, height / 2)]
    verts = [b((u, 0, -v) if ground else (u, v, 0)) for u, v in points]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], [(0, 1, 2, 3)])
    uv = mesh.uv_layers.new()
    for i, point in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = point
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = b(at)
    obj.rotation_euler.z = yaw
    return finish(obj, name, mat, parent)


def rod(name, start, end, radius, mat, parent=None, radius_end=None, vertices=12):
    a, c = Vector(b(start)), Vector(b(end))
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius,
        radius2=radius if radius_end is None else radius_end, depth=(c-a).length, location=(a+c)/2)
    obj = bpy.context.object
    obj.rotation_euler = (c-a).to_track_quat("Z", "Y").to_euler()
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    return finish(obj, name, mat, parent)


def wire(name, points, radius, mat, parent=None):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 10
    curve.bevel_depth = radius
    curve.bevel_resolution = 2
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for point, location in zip(spline.bezier_points, points, strict=True):
        point.co = b(location)
        point.handle_left_type = point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    finish(obj, name, mat, parent)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def oval(name, at, scale, mat, parent=None, yaw=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=1, location=b(at))
    obj = bpy.context.object
    obj.scale = (scale[0], scale[2], scale[1])
    obj.rotation_euler.z = yaw
    for face in obj.data.polygons:
        face.use_smooth = True
    return finish(obj, name, mat, parent)


def beam(name, start, end, width, mat, depth=None):
    a = Vector(start)
    c = Vector(end)
    obj = box(name, (a + c)/2, (width, (c-a).length, depth or width), mat)
    obj.rotation_euler = (Vector(b(c))-Vector(b(a))).to_track_quat("Z", "Y").to_euler()
    return obj


def sign(name, at, width, mat, ground=False, yaw=0, parent=None):
    height = width * .5
    if ground:
        box(name + " back", (at[0], at[1] - .016, at[2]), (width+.035, .025, height+.035), "walnut", parent=parent, yaw=yaw)
    else:
        box(name + " back", (at[0], at[1], at[2]-.018), (width+.052, height+.052, .03), "walnut", parent=parent, yaw=yaw)
    return panel(name, at, width, height, PRINT[mat], ground, parent, yaw)


def key(name, at, tag=False):
    root = empty(name, at)
    points = [(.031*cos(i*tau/18), .012, .033*sin(i*tau/18)) for i in range(19)]
    wire(name + " bow", points, .008, "brass" if tag else "steel", root)
    box(name + " shaft", (.079, .012, 0), (.11, .009, .024), "brass" if tag else "steel", .004, root)
    for x, z in ((.084, .02), (.117, .018), (.129, -.016)):
        box(name + " ward", (x, .012, z), (.012, .009, .017), "brass" if tag else "steel", .002, root)
    if tag:
        oval("Room tag", (-.074, .008, .014), (.077, .012, .047), "red", root, .15)
    return root


def sconce(at):
    x,y,z = at
    box("Sconce back", (x,y,z-.04), (.19,.37,.07), "brass")
    rod("Sconce bracket", (x,y-.106,z), (x,y-.07,z+.13), .022, "brass")
    rod("Sconce glass", (x,y-.06,z+.13), (x,y+.18,z+.13), .083, GLOW, radius_end=.111, vertices=8)
    rod("Sconce top", (x,y+.18,z+.13), (x,y+.201,z+.13), .116, "brass", vertices=8)


def lamp(at):
    x, y, z = at
    rod("Desk lamp foot", (x,y,z), (x,y+.035,z), .127, "brass")
    rod("Desk lamp arm", (x,y+.02,z), (x-.055,y+.43,z), .023, "brass")
    rod("Desk lamp shade", (x-.05,y+.29,z+.025), (x-.08,y+.49,z+.025), .205, "teal", radius_end=.092, vertices=24)
    oval("Desk lamp bulb", (x-.05,y+.286,z+.025), (.08,.032,.08), GLOW)


def planter(at, seed=8, size=1):
    x,y,z = at
    rand = random.Random(seed)
    rod("Terracotta planter", (x,y,z), (x,y+.28*size,z), .115*size, "red", radius_end=.156*size)
    rod("Planter lip", (x,y+.252*size,z), (x,y+.29*size,z), .164*size, "red")
    for i in range(7):
        a = i*tau/7 + rand.uniform(-.15,.15)
        dx, dz = .27*size*cos(a), .27*size*sin(a)
        h = rand.uniform(.42,.84)*size
        rod("Plant stem", (x,y+.24*size,z), (x+dx,y+h,z+dz), .011*size, "grass")
        leaf = oval("Painted leaf", (x+dx,y+h,z+dz), (.17*size,.021*size,.072*size), "grass", yaw=-a)
        leaf.rotation_euler.y = rand.uniform(-.6,.6)


def window(name, at, width, height, frame="walnut", pane="glass", blinds=False):
    x,y,z = at
    box(name+" casing", (x,y,z), (width+.102,height+.12,.075), frame, .026)
    box(name+" glass", (x,y,z+.046), (width,height,.021), pane, .012)
    for u in (-width*.495,0,width*.495):
        box(name+" mullion", (x+u,y,z+.065), (.045,height,.088), frame, .008)
    for v in (-height*.495,0,height*.495):
        box(name+" cross rail", (x,y+v,z+.067), (width,.044,.09), frame, .007)
    box(name+" sill", (x,y-height*.53,z+.091), (width+.19,.084,.206), frame, .018)
    if blinds:
        for i in range(11):
            v=(i/11-.43)*height
            slat=box(name+" blind", (x,y+v,z+.061), (width*.91,.023,.037), "trim", .004)
            slat.rotation_euler.x=.52


def rotary_phone(at):
    x,y,z=at
    box("Telephone diecast base", (x,y+.041,z), (.32,.082,.245), "black", .039, yaw=-.11)
    box("Telephone shell", (x,y+.093,z-.025), (.278,.094,.186), "teal", .04, yaw=-.11)
    rod("Telephone dial", (x,y+.111,z+.045),(x,y+.133,z+.045), .072, "steel", vertices=24)
    for i in range(10):
        theta=i*tau/10
        oval("Telephone dial holes", (x+.051*cos(theta),y+.137,z+.045+.051*sin(theta)), (.009,.002,.009), "black")
    wire("Telephone handset", [(x-.145,y+.135,z-.075),(x-.106,y+.183,z-.072),
        (x+.087,y+.193,z-.055),(x+.145,y+.135,z-.054)], .038, "black")
    wire("Telephone coiled cable", [(x-.17-i*.013,y+.045+.011*cos(i*1.45),z-.051+.015*sin(i*1.45)) for i in range(16)], .004, "black")


def paper_stack(name, at, width, depth, decks, shade="cream"):
    x,y,z=at
    for i in range(decks):
        box(name, (x+.005*sin(i*4),y+i*.004,z+.006*cos(i*3)), (width,.004,depth),
            shade if i%3 else "trim", .001, yaw=.045*sin(i*2.5))


def timber_tree(x, y, z, height, seed, distant=False):
    rng=random.Random(seed)
    name="Distant" if distant else "Tree"
    rod(f"{name} trunk", (x,y,z), (x+.08*height,y+height*.75,z), height*.048, "walnut", radius_end=height*.016, vertices=9)
    for i in range(7):
        angle=i*tau/7+rng.uniform(-.4,.4)
        spread=rng.uniform(.14,.35)*height
        at=(x+spread*cos(angle), y+height*rng.uniform(.55,.96), z+spread*sin(angle))
        oval(f"{name} crown", at, (height*rng.uniform(.19,.31),height*rng.uniform(.25,.36),height*rng.uniform(.21,.31)),
             "grass" if i%3 else "teal", yaw=rng.uniform(-pi,pi))


def downspout(x, z, height):
    wire("Downspout", [(x,.08,z+.12),(x,.16,z),(x,height-.25,z),(x+.13,height,z-.02)], .035, "teal")
    for y in (.53,height-.49):
        box("Downspout clip", (x,y,z), (.083,.042,.092), "steel", .007)


def porch():
    box("GroundFloor Foyer", (0,-.092,2.0), (7,.18,4.4), "floorboards", repeat=(3,2))
    box("GroundFloor Porch", (0,-.10,-1.87), (7,.20,4.0), "concrete", repeat=(3,2))
    box("GroundFloor Yard", (0,-.23,-7.0), (24,.22,19), "grass", repeat=(4,5))
    box("Entry runner", (0,.015,1.40), (1.17,.025,2.29), "rug", .009)
    for side in (-1,1):
        x = side*2.37
        box("Foyer striped wall", (x,1.51,.06), (3.35,3.02,.22), "blue-wall")
        box("Porch brickwork", (x,1.48,-.12), (3.35,2.96,.20), "brick", repeat=(2,1))
        box("Foyer baseboard", (x,.09,.197), (3.35,.18,.055), "walnut")
        box("Door frame jamb", (side*.735,1.25,.13), (.126,2.5,.28), "trim", .021)
        box("Door gasket", (side*.654,1.24,.031), (.03,2.46,.06), "walnut")
        box("Porch column", (side*1.77,1.48,-2.3), (.19,3,.19), "trim")
        box("Porch pedestal", (side*1.77,.20,-2.3), (.36,.40,.36), "brick")
    box("Header", (0,2.79,.03), (1.48,.58,.42), "blue-wall")
    box("Casing header", (0,2.51,.13), (1.60,.154,.28), "trim")
    box("Brass threshold", (0,.025,-.01), (1.40,.045,.22), "brass", .005)
    box("Porch soffit", (0,2.94,-1.35), (4.4,.14,2.89), "teal")
    box("Opposite retaining wall", (0,.33,-5.66), (16,.72,.62), "brick", repeat=(5,1))
    box("Distant House", (-.51,1.40,-8.45), (4.70,2.80,2.03), "teal", .045, repeat=(2,1))
    for y in range(4,24):
        box("Distant siding", (-.50,y*.124,-7.426), (4.71,.028,.067), "teal", .005)
    for x in (-1.64,.48):
        box("Distant window frame", (x,1.79,-7.41), (.72,.62,.055), "walnut")
        box("Distant window light", (x,1.79,-7.376), (.62,.51,.031), GLOW)
        box("Distant window rail", (x,1.78,-7.354), (.63,.039,.022), "walnut")
    box("Distant roof edge", (-.51,2.75,-7.36), (5.02,.12,.27), "walnut")
    for x,z,h in ((-4.0,-7.3,3.6),(-2.71,-6.23,2.55),(2.29,-6.20,2.84),(4.3,-7.1,3.5)):
        timber_tree(x,0,z,h,int(x*120),True)
    for i in range(14):
        x=-2.5+i*.37
        box("Distant fence picket", (x,.52,-4.30), (.084,1.03,.056), "teal", .009)
    for y in (.32,.68):
        box("Distant fence rail", (0,y,-4.32), (5.02,.061,.064), "teal")
    for x in (-1.72,1.72):
        box("Porch rail", (x,.79,-1.93), (.08,.09,2.20), "trim")
        for i in range(5):
            box("Porch spindles", (x,.42,-2.75+i*.37), (.046,.77,.046), "teal", .009)
    box("Porch mat", (0,.013,-.56), (1.19,.024,.64), "rug", .008)
    planter((.99,0,-1.02), 120, 1.15)
    planter((-1.12,0,-1.45), 51, .88)
    sconce((.95,2.05,-.28))
    downspout(1.62,-.36,2.61)
    door = empty("DoorHinge", (-.645,.028,.112))
    box("Door leaf", (.645,1.19,0), (1.29,2.38,.108), "walnut", .034, door)
    for y,h in ((.54,.72),(1.65,.93)):
        box("Door raised panel", (.65,y,.065), (.93,h,.039), "honey", .020, door)
        box("Door inset", (.65,y,.090), (.80,h-.14,.014), "walnut", .014, door)
    box("Door lock plate", (1.128,1.02,.066), (.106,.242,.027), "brass", .015, door)
    rod("Door spindle", (1.128,1.04,.076), (1.128,1.04,.134), .028, "brass", door)
    oval("Door knob", (1.128,1.04,.142), (.054,.051,.04), "brass", door)
    door.rotation_euler.z = -1.35
    return lambda: setattr(door.rotation_euler, "z", 0)


def ticket():
    box("GroundFloor Ticket", (0,-.09,0), (7,.18,7), "floorboards", repeat=(3,3))
    box("Apartment study wall", (0,1.6,-2.36), (6.7,3.2,.13), "blue-wall", repeat=(3,1))
    box("Study wainscoting", (0,.45,-2.26), (6.7,.9,.081), "walnut", repeat=(3,1))
    box("Study chair rail", (0,.93,-2.19), (6.75,.070,.10), "honey", .018)
    window("Study back window", (.05,1.91,-2.24), (1.38), 1.69, "teal")
    for side in (-1,1):
        for i in range(6):
            x=.05+side*(.82+.057*i)
            rod("Pleated curtain", (x,1.079,-2.10), (x,2.78,-2.10), .042, "curtain", radius_end=.048)
    rod("Curtain rail", (-1.2,2.805,-2.07),(1.3,2.805,-2.07), .027, "brass")
    window("Painted wall inset", (-1.67,1.83,-2.22), .74, .98, "walnut", "teal")
    box("Table apron", (.16,.80,-.16), (1.47,.13,1.51), "walnut")
    box("Table top", (.16,.9,-.16), (1.64,.11,1.72), "walnut", .045, repeat=(1,2))
    for x in (-.54,.85):
        for z in (-.89,.56):
            box("Table leg", (x,.42,z), (.104,.84,.104), "walnut", .022)
    lamp((.65,.956,-.28))
    planner = box("Canvas planner", (-.39,.98,-.53), (.39,.066,.30), "teal", yaw=-.13)
    box("Planner paper block", (planner.location.x,.986,-.527), (.37,.027,.293), "cream", yaw=-.13)
    rod("Pencil", (-.53,1.015,-.19), (-.27,1.015,-.21), .014, "red")
    rotary_phone((.77,.957,-.62))
    for i,n in enumerate(("stamp-red","stamp-blue")):
        panel("Mail envelope", (-.55+i*.134,.964+i*.006,.57+i*.067), .28,.18, PRINT[n], True, yaw=.41-.17*i)
    paper_stack("Open fare schedule", (.41,.966,.48), .32,.22,5)
    box("Desk calendar backing", (-.47,1.062,-.76), (.204,.19,.067), "teal", .015)
    panel("Desk calendar", (-.47,1.069,-.721), .175,.146, PRINT["rates"])
    for name, mat, x,z, yaw in (("GermanyTicket","ticket-de",-.09,.23,-.11),("WashingtonTicket","ticket-dc",.41,-.08,.11)):
        obj = empty(name, (x,.968,z))
        obj.rotation_euler.z = yaw
        box(name+" card", (0,0,0), (.79,.011,.314), "cream", .002, obj)
        panel(name+" lithograph", (0,.006,0), .781,.311, PRINT[mat], True, obj)
    stash = empty("Stash")
    fanny_pack("StashPack", (-.30,.955,.33), .35, True, stash)
    cash_bundle("Stash cash", (-.04,.958,.10), "cad", -.2, 12, stash)
    cash_bundle("Stash cash", (.10,.958,.40), "usd", .25, 9, stash)
    cash_bundle("Stash cash", (-.22,.958,-.04), "cad", .1, 11, stash)
    for i,(x,z,a) in enumerate(((.30,.12,.1),(.40,.20,-.2),(.27,.25,.35),(.36,.07,.6))):
        gold_bar(f"Stash gold {i}", (x,.968 + (.025 if i==3 else 0),z), a, stash)
    for i in range(9):
        a = i*2.4
        coin(f"Stash coin {i}", (.55+.075*cos(a)*(1+i/12),.972,.34+.06*sin(a)*(1+i/12)), "brass" if i%4==0 else "steel", stash)
    planter((-1.50,0,-.66), 15, 1.03)


def build_sedan():
    """A clean, boxy 1990s family sedan built in the set style (forward is +Z before the pivot turns it)."""
    pivot = empty("CarPivot", (-4.5,0,.54))
    root = empty("CarGeometry")
    root.parent = pivot
    W, L, R = 1.66, 4.45, .31
    wheel_z = (1.36, -1.30)

    def solid(name, verts, mat):
        mesh = bpy.data.meshes.new(name)
        faces = [(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
        mesh.from_pydata([b(v) for v in verts], [], faces)
        mesh.uv_layers.new()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        mod = obj.modifiers.new("Soft edge", "BEVEL")
        mod.width = .025
        mod.segments = 2
        mod.limit_method = "ANGLE"
        return finish(obj, name, mat, root)

    # Lower body with real wheel wells cut out of the sides.
    body = box("SedanBody", (0,.585,0), (W,.56,L), "sedan-paint", 0, root)
    # box() mirrors depth, which leaves the faces inside out; booleans silently skip inverted solids.
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(body.data)
    bm.free()
    for z in wheel_z:
        for side in (-1,1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=R+.045, depth=.36,
                location=b((side*(W/2-.08), R, z)), rotation=(0, pi/2, 0))
            cutter = bpy.context.object
            cutter.parent = root  # same frame as the body, which rides the pivot
            bpy.context.view_layer.update()
            mod = body.modifiers.new("Wheel well", "BOOLEAN")
            mod.operation = "DIFFERENCE"
            mod.object = cutter
            bpy.context.view_layer.objects.active = body
            bpy.ops.object.modifier_apply(modifier=mod.name)
            bpy.data.objects.remove(cutter)
    # Sunken cabin tub so the seats sit below the beltline, the way a real interior does.
    bpy.ops.mesh.primitive_cube_add(size=1, location=b((0,.86,-.14)))
    cutter = bpy.context.object
    cutter.scale = (1.48, 2.20, .36)
    cutter.parent = root
    bpy.context.view_layer.update()
    mod = body.modifiers.new("Cabin tub", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cutter
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter)
    mod = body.modifiers.new("Soft edge", "BEVEL")
    mod.width = .05
    mod.segments = 3
    mod.limit_method = "ANGLE"
    # Hood and trunk lids sit a touch proud of the body; the greenhouse tapers to a flat roof.
    box("Sedan hood", (0,.875,1.62), (W-.08,.035,1.18), "sedan-paint", .012, root)
    box("Sedan trunk lid", (0,.885,-1.78), (W-.08,.04,.86), "sedan-paint", .012, root)
    shell = [(-.77,.86,1.02),(.77,.86,1.02),(.77,.86,-1.32),(-.77,.86,-1.32),
             (-.64,1.36,.30),(.64,1.36,.30),(.64,1.36,-.86),(-.64,1.36,-.86)]
    # Open greenhouse: pillars and a roof around clear glass, with a cabin inside.
    def pillar(name, start, end):
        obj = beam(name, Vector(start), Vector(end), .075, "sedan-paint", .075)
        obj.parent = root
    for i in range(4):
        pillar("Sedan pillar", shell[i], shell[i + 4])
    for side in (-1, 1):
        bottom = Vector(shell[1 if side > 0 else 0]).lerp(Vector(shell[2 if side > 0 else 3]), .5)
        top = Vector(shell[5 if side > 0 else 4]).lerp(Vector(shell[6 if side > 0 else 7]), .5)
        pillar("Sedan B pillar", tuple(bottom), tuple(top))
        pillar("Sedan sill rail", shell[1 if side > 0 else 0], shell[2 if side > 0 else 3])
    box("Sedan roof", (0,1.38,-.28), (1.38,.055,1.26), "sedan-paint", .02, root)
    box("Sedan cabin floor", (0,.69,-.14), (1.46,.02,2.18), "black", 0, root)
    box("Sedan dashboard", (0,.80,.80), (1.46,.22,.34), "black", .04, root)
    box("Sedan dash top", (0,.925,.76), (1.40,.04,.28), "seat", .015, root)
    rod("Sedan steering column", (.38,.84,.66), (.38,.92,.52), .03, "black", root)
    wire("Sedan steering wheel", [(.38+.16*cos(i*tau/20), .97+.16*sin(i*tau/20)*.8, .50-.10*sin(i*tau/20)) for i in range(21)], .018, "black", root)
    for x in (.38, -.38):
        box("Sedan front seat cushion", (x,.76,-.05), (.52,.12,.50), "seat", .05, root)
        back = box("Sedan front seat back", (x,1.0,-.31), (.52,.48,.12), "seat", .05, root)
        back.rotation_euler.x = -.18
        box("Sedan headrest", (x,1.26,-.36), (.26,.11,.09), "seat", .035, root)
    box("Sedan rear bench", (0,.76,-.76), (1.40,.12,.46), "seat", .05, root)
    rear = box("Sedan rear bench back", (0,.99,-1.0), (1.40,.46,.12), "seat", .05, root)
    rear.rotation_euler.x = -.22
    box("Sedan rear shelf", (0,.875,-1.15), (1.40,.03,.15), "black", 0, root)

    def glass(name, corners, u_range, v_range, outward):
        """Inset window on a greenhouse face; corners run bottom-a, bottom-b, top-b, top-a."""
        a0, b0, b1, a1 = (Vector(c) for c in corners)
        def at(u, v):
            return (a0.lerp(b0, u)).lerp(a1.lerp(b1, u), v)
        quad = [at(u_range[0], v_range[0]), at(u_range[1], v_range[0]), at(u_range[1], v_range[1]), at(u_range[0], v_range[1])]
        normal = (quad[1] - quad[0]).cross(quad[3] - quad[0]).normalized()
        if normal.dot(Vector(outward)) < 0:
            quad.reverse()
            normal = -normal
        quad = [q + normal * .006 for q in quad]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([b(tuple(q)) for q in quad], [], [(0,1,2,3)])
        mesh.uv_layers.new()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        finish(obj, name, "glass", root)

    fl, fr, br, bl, tfl, tfr, tbr, tbl = shell
    glass("Sedan windshield", (fl, fr, tfr, tfl), (.02, .98), (.03, .96), (0, .7, .7))
    glass("Sedan rear window", (bl, br, tbr, tbl), (.02, .98), (.03, .96), (0, .7, -.7))
    for side, (f0, b0_, b1_, f1) in ((1, (fr, br, tbr, tfr)), (-1, (fl, bl, tbl, tfl))):
        glass("Sedan front door glass", (f0, b0_, b1_, f1), (.02, .5), (.04, .96), (side, 0, 0))
        glass("Sedan rear door glass", (f0, b0_, b1_, f1), (.5, .98), (.04, .96), (side, 0, 0))
    for side in (-1,1):
        box("Sedan rub strip", (side*(W/2+.004),.66,0), (.02,.05,L-.5), "black", .006, root)
        box("Sedan door handle", (side*(W/2+.01),.80,.05), (.02,.025,.12), "steel", .004, root)
        box("Sedan door handle", (side*(W/2+.01),.80,-.82), (.02,.025,.12), "steel", .004, root)
        box("Sedan door seam", (side*(W/2+.003),.62,-.36), (.012,.48,.012), "black", 0, root)
        box("Sedan mirror", (side*(W/2+.07),.97,.83), (.12,.08,.06), "sedan-paint", .015, root)
        box("Sedan headlamp", (side*.53,.72,L/2+.003), (.42,.12,.02), "cream", .01, root)
        box("Sedan tail lamp", (side*.56,.74,-L/2-.003), (.40,.11,.02), "red", .01, root)
    box("Sedan grille", (0,.72,L/2+.005), (.52,.10,.02), "black", .008, root)
    for z in (L/2+.03, -L/2-.03):
        box("Sedan bumper", (0,.42,z), (W+.02,.17,.12), "black", .03, root)
    box("Sedan plate", (0,.55,-L/2-.012), (.32,.15,.012), "trim", .004, root)
    box("Sedan underbody", (0,.30,0), (W-.3,.06,L-.8), "black", 0, root)
    for i, (x, z) in enumerate(((W/2-.09, wheel_z[0]), (-(W/2-.09), wheel_z[0]), (W/2-.09, wheel_z[1]), (-(W/2-.09), wheel_z[1]))):
        wheel = empty(f"SedanWheel{i}", (x, R, z))
        wheel.parent = root
        side = 1 if x > 0 else -1
        rod("Rubber tire", (-.1,0,0), (.1,0,0), R, "tire", wheel, vertices=40)
        for depth, radius, shade in ((.1,.21,"steel"),(.104,.17,"black"),(.108,.06,"steel")):
            rod("Wheel profile", (side*depth,0,0), (side*(depth+.006),0,0), radius, shade, wheel, vertices=32)
        for j in range(5):
            a = j*tau/5
            rod("Wheel spoke", (side*.11,.05*cos(a),.05*sin(a)), (side*.11,.17*cos(a),.17*sin(a)), .018, "steel", wheel, vertices=8)
    pivot.rotation_euler.z = pi / 2
    return pivot


def import_sedan():
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / "public/taipei-101-damper/street/silver-sedan.glb"))
    objects = set(bpy.context.scene.objects) - before
    pivot = empty("CarPivot", (-4.5,0,.54))
    mesh_root = empty("CarGeometry")
    for obj in objects:
        if not obj.parent:
            obj.parent = mesh_root
    bpy.context.view_layer.update()
    points = [obj.matrix_world @ Vector(corner) for obj in objects if obj.type == "MESH" for corner in obj.bound_box]
    lo = Vector(tuple(min(pt[i] for pt in points) for i in range(3)))
    hi = Vector(tuple(max(pt[i] for pt in points) for i in range(3)))
    scale = 1.30 / (hi.z-lo.z)
    mesh_root.scale = (scale,)*3
    mesh_root.location = (-(lo.x+hi.x)*scale/2,-(lo.y+hi.y)*scale/2,-lo.z*scale)
    mesh_root.parent = pivot
    pivot.rotation_euler.z = pi / 2 if (hi.y-lo.y) > (hi.x-lo.x) else 0
    car_mesh = next(obj for obj in objects if obj.type == "MESH")
    separate_wheels(car_mesh, mesh_root)
    return pivot


def separate_wheels(obj, root):
    """Reuse the sedan body and replace its baked wheel islands with rigged wheels."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    left = set(bm.verts)
    groups = {(x,y): set() for x in (-.31,.31) for y in (-.603,.537)}
    door_vertices, chassis_vertices = set(), set()
    while left:
        island = [left.pop()]
        for vertex in island:
            for edge in vertex.link_edges:
                next_vertex = edge.other_vert(vertex)
                if next_vertex in left:
                    left.remove(next_vertex)
                    island.append(next_vertex)
        coords = [vertex.co for vertex in island]
        if len(island) > 380 and all(abs(p.x) > .29 and p.z < .105 for p in coords):
            door_vertices.update(v.index for v in island)
        if len(island) > 800 and all(p.z < -.150 for p in coords):
            chassis_vertices.update(v.index for v in island)
        for (x,y), group in groups.items():
            if all((p.x*x > 0 and abs(p.x) > .242 and abs(p.y-y) < .150 and p.z < -.02) for p in coords):
                group.update(vertex.index for vertex in island)
                break
    bm.free()
    if min(map(len, groups.values())) < 150:
        raise RuntimeError("The four sedan wheel islands did not match the source mesh.")

    paint_index = len(mesh.materials)
    mesh.materials.append(M["sedan-paint"])
    chassis_index = len(mesh.materials)
    mesh.materials.append(M["black"])
    for face in mesh.polygons:
        if all(i in door_vertices for i in face.vertices):
            face.material_index = paint_index
        elif all(i in chassis_vertices for i in face.vertices):
            face.material_index = chassis_index
    rim_vertices = set().union(*groups.values())
    body = bmesh.new()
    body.from_mesh(mesh)
    bmesh.ops.delete(body, geom=[v for v in body.verts if v.index in rim_vertices], context="VERTS")
    body.to_mesh(mesh)
    body.free()
    obj.name = "SedanBody"
    for i, (x,y) in enumerate(groups):
        wheel = empty(f"SedanWheel{i}")
        wheel.parent = root
        wheel.location = (x,y,-.169)
        side = 1 if x > 0 else -1
        rod("Rubber tire", (-.052,0,0),(.052,0,0),.134,"tire",wheel,vertices=40)
        for depth,radius,shade in ((.052,.121,"tire"),(.054,.090,"steel"),(.057,.072,"black"),(.064,.028,"steel")):
            rod("Wheel profile", (side*depth,0,0),(side*(depth+.003),0,0),radius,shade,wheel,vertices=40)
        for j in range(5):
            a=j*tau/5+.17
            rod("Alloy spoke", (side*.061,.021*cos(a),.021*sin(a)),
                (side*.059,.083*cos(a+.17),.083*sin(a+.17)), .011,"steel",wheel,radius_end=.014,vertices=9)
        rod("Center cap", (side*.065,0,0),(side*.069,0,0), .021,"sedan-paint",wheel,vertices=20)


def road():
    box("GroundFloor Highway", (-4,-.115,4.07), (57,.22,6.66), "asphalt", repeat=(12,3))
    box("GroundFloor Forecourt", (0,-.058,-1.80), (17,.14,5.48), "concrete", repeat=(5,2))
    box("GroundFloor Fields", (-5,-.17,-8.9), (52,.28,9.55), "grass", repeat=(10,3))
    # Roadside verge between the highway and the fields, so nothing shows through past the forecourt.
    box("GroundFloor Roadside verge", (-4,-.17,-1.8), (62,.28,5.4), "grass", repeat=(12,2))
    for i in range(16):
        x = -26 + i * 1.4
        if -4.2 < x < 4.6:
            continue
        box("Roadside fence picket", (x,.45,-3.9), (.08,.9,.06), "walnut", .01)
    for x0, x1 in ((-26.2,-4.3),(4.6,24.0)):
        for y in (.3,.7):
            box("Roadside fence rail", ((x0+x1)/2,y,-3.92), (x1-x0,.06,.05), "walnut", .01)
    for x, w in ((-21.0,3.6),(-14.5,2.8),(10.5,3.2),(17.5,4.0)):
        box("Distant farmhouse", (x,1.1,-12.2), (w,2.2,2.4), "teal", .04, repeat=(2,1))
        box("Distant farmhouse roof", (x,2.35,-12.2), (w+.3,.3,2.7), "walnut", .03)
        box("Distant window light", (x-.6,1.25,-10.98), (.5,.42,.03), GLOW)
        box("Distant window light", (x+.7,1.25,-10.98), (.5,.42,.03), GLOW)
    for x in range(-26,25,3):
        box("Lane paint", (x,.005,2.25), (1.43,.008,.082), "trim", .002)
    box("Shoulder line", (-5,.001,1.09), (50,.008,.062), "trim", .002)
    for i in range(28):
        rnd=random.Random(i*18+60)
        x=-24+i*1.62
        h=rnd.uniform(1.7,4.2)
        timber_tree(x,-.13,-8.8+rnd.uniform(-3.3,.1),h,i*19+60,True)
    for i,pole in enumerate((-22.0,-13.2,-4.0,5.18,14.1)):
        rod("Telephone pole", (pole,0,-3.2), (pole,5.38,-3.30), .085, "walnut", radius_end=.053)
        box("Telephone crossarm", (pole,5.07,-3.31), (1.36,.104,.108), "walnut")
        for offset in (-.51,.51):
            rod("Porcelain insulator", (pole+offset,5.07,-3.31), (pole+offset,5.22,-3.31), .041,"cream")
            if i<4:
                end=(-13.2,-4.0,5.18,14.1)[i]
                wire("Overhead wire", [(pole+offset,5.19,-3.31),((pole+end)/2+offset,4.63,-3.35),(end+offset,5.19,-3.31)], .009,"black")
    sign("State line plaque", (-9.91,1.17,-3.27), 1.68, "route")
    for x in (-10.49,-9.31):
        box("State line sign leg", (x,.58,-3.37), (.066,1.16,.098), "steel")
    for x in (-2.6,2.63):
        box("Canopy post", (x,1.6,-2.58), (.18,3.2,.18), "steel", .018)
        box("Canopy footing", (x,.11,-2.58), (.36,.22,.34), "concrete", .032)
    box("Canopy soffit", (0,3.04,-2.14), (6.9,.18,3.88), "trim", .045)
    box("Canopy fascia", (0,3.2,-2.14), (6.96,.31,3.92), "teal", .06)
    box("Canopy edge stripe", (0,3.16,-.172), (6.99,.074,.025), "red", .009)
    for x in (-1.8,1.8):
        box("Canopy fluorescent", (x,2.934,-1.95), (1.23,.042,.16), GLOW)
    box("Gas shop wall", (.1,1.19,-5), (7.6,2.38,.23), "brick", repeat=(3,1))
    box("Gas shop window", (-.63,1.22,-4.871), (2.12,1.28,.022), "sky")
    for x in (-1.71,.42):
        box("Gas shop window moulding", (x,1.22,-4.84), (.054,1.30,.054), "trim")
    box("Gas shop roof edge", (.1,2.42,-4.91), (7.68,.18,.40), "teal")
    window("Service window", (-.64,1.27,-4.816), 2.10, 1.22, "trim", "glass", True)
    window("Service door glass", (2.44,1.35,-4.822), .76, 1.55, "teal", "glass")
    box("Service door bottom", (2.44,.30,-4.809), (.84,.57,.10), "teal", .014)
    sign("Service sign", (-2.58,1.92,-4.771), 1.13, "fuel")
    sign("Gas price panel", (1.32,1.55,-1.135), .75,"regular")
    rod("Lidded waste drum", (2.97,.03,-3.99), (2.97,.81,-3.99), .202,"teal", radius_end=.215)
    rod("Bin lid", (2.97,.77,-3.99), (2.97,.82,-3.99), .224,"steel")
    for j in range(4):
        box("Oil can display", (-2.34+j*.139,.35,-3.84), (.095,.29,.104), "red" if j%2 else "honey", .015)
    box("Oil can rack", (-2.11,.20,-3.85), (.79,.063,.31), "black")
    box("Pump island", (1.04,.083,-1.19), (2.75,.166,1.18), "concrete", .07)
    x,z = 1.32,-1.19
    box("Pump base", (x,.20,z), (.71,.11,.50), "steel", .042)
    box("Pump cabinet", (x,.75,z), (.57,1.09,.38), "red", .052)
    box("Pump top cap", (x,1.29,z), (.615,.13,.422), "trim", .045)
    panel("Pump meter face", (x,.94,z+.195), .44,.59, PRINT["pump"])
    wire("Fuel hose", [(x-.265,1.15,z+.022),(x-.48,.66,z+.096),(x-.48,.34,z+.25),(x-.28,.43,z+.28),(x-.251,.91,z+.24)], .023, "black")
    box("Fuel nozzle", (x-.261,.928,z+.24), (.098,.141,.078), "black", .025)
    for x in (.04,2.12):
        rod("Island bollard", (x,.135,-.79), (x,.67,-.79), .045, "brass")
    rod("Gas sign pole", (4.48,0,-2.44), (4.48,4.04,-2.44), .085, "teal")
    sign("Gas roadside sign", (4.48,3.52,-2.32), 1.7, "fuel")
    key("CarKey", (.07,1.08,.78))
    for i,(x,z,w,d) in enumerate(((-11,1.74,.67,.24),(-4.5,1.85,.83,.34),(.29,1.68,.93,.24),(2.80,.72,.63,.32))):
        oval(f"Puddle {i}", (x,.013 if z < .90 else -.001,z), (w,.003,d), "puddle", yaw=.33*i)
    build_sedan()


def ignition():
    box("Cabin floor", (0,-.038,.1), (2.8,.075,1.95), "black")
    box("Cabin lower dash", (0,.66,-.35), (2.21,.50,.32), "teal", .087)
    box("Cabin upper dash", (0,1.15,-.40), (2.23,.20,.54), "black", .064)
    box("Brushed dash trim", (0,1.02,-.153), (2.16,.038,.034), "steel")
    box("Gauge cluster brow", (-.24,1.20,-.224), (.83,.205,.236), "teal", .07)
    for x in (-.45,-.23,-.036):
        rod("Gauge bezel", (x,1.159,-.107), (x,1.159,-.081), .071, "steel", vertices=24)
        rod("Black gauge face", (x,1.159,-.08), (x,1.159,-.076), .062,"black", vertices=24)
        for i in range(9):
            theta=pi*(.12+.16*i)
            rod("Gauge ticks", (x+.044*cos(theta),1.159+.044*sin(theta),-.073),
                (x+.054*cos(theta),1.159+.054*sin(theta),-.073), .0015,"trim", vertices=6)
        rod("Gauge needle", (x,1.159,-.069), (x+.036,1.178,-.069), .0028,"orange", vertices=8)
    box("Radio bezel", (.53,1.026,-.119), (.33,.13,.036), "steel", .011)
    box("Tuning window", (.53,1.067,-.095), (.241,.029,.013), "glass", .007)
    for i in range(5):
        box("Radio switch", (.431+.05*i,1.010,-.094), (.031,.023,.018), "teal", .003)
    rod("Steering column", (-.32,.94,-.18),(-.36,1.08,.11), .085,"teal", radius_end=.070)
    wire("Steering wheel", [(-.36+.254*cos(i*tau/26),1.10+.233*sin(i*tau/26),.17+.09*sin(i*tau/26)) for i in range(27)], .021,"black")
    for x,y in ((-.58,1.15),(-.14,1.14),(-.38,.88)):
        rod("Wheel spoke", (-.36,1.08,.16),(x,y,.16), .018,"steel")
    oval("Padded steering boss", (-.36,1.08,.191), (.087,.052,.025), "teal")
    rod("Ignition collar", (.064,.925,-.138),(.064,.925,-.078), .041,"steel", vertices=24)
    rod("Ignition face", (.064,.925,-.078),(.064,.925,-.068), .031,"black", vertices=24)
    box("Ignition slot", (.064,.925,-.064), (.023,.007,.008), "steel", .002)
    turning = empty("IgnitionTurn", (.064,.925,-.048))
    car_key = key("DashKey", (0,0,.153))
    car_key.parent = turning
    car_key.rotation_euler.z = pi/2
    panel("HandInk Key", (.139,-.084,.193), .44,.395, INK["key-hand-ink"], parent=turning)
def import_polyhaven(name, at, height):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / "public/assets/pbr/models" / name / f"{name}.gltf"))
    objects = set(bpy.context.scene.objects) - before
    pivot = empty(name)
    for obj in objects:
        if not obj.parent:
            obj.parent = pivot
    bpy.context.view_layer.update()
    bounds = [obj.matrix_world @ Vector(corner) for obj in objects if obj.type == "MESH" for corner in obj.bound_box]
    z_min = min(pt.z for pt in bounds)
    scale = height / (max(pt.z for pt in bounds) - z_min)
    pivot.scale = (scale,)*3
    pivot.location = b((at[0],at[1]-z_min*scale,at[2]))
    return pivot


def lobby():
    box("GroundFloor Lobby", (0,-.09,0), (8,.18,7.8), "tile", repeat=(3,3))
    box("Lobby entrance rug", (-.44,.018,2.11), (1.82,.025,2.24), "rug", repeat=(1,1))
    box("Back wall", (0,1.52,-2.54), (7.7,3.04,.20), "paper-wall", repeat=(3,1))
    box("Lobby ceiling", (0,3.06,-.20), (7.62,.12,5.55),"teal", .028)
    box("Lobby ceiling cornice", (0,2.92,-2.37), (7.60,.10,.115), "walnut", .02)
    box("Lobby lower cornice", (0,2.85,-2.41), (7.60,.035,.055), "honey", .01)
    for x in (-3.74,3.74):
        box("Return wall", (x,1.52,.01), (.19,3.04,5.28), "paper-wall", repeat=(2,1))
    box("Lobby wainscot", (0,.46,-2.42), (7.69,.91,.088), "walnut", repeat=(1,2))
    box("Lobby chair rail", (0,.938,-2.37), (7.73,.072,.07), "honey")
    box("Lobby baseboard", (0,.081,-2.36), (7.75,.16,.073), "walnut")
    for x in range(-8,9):
        box("Panel seam", (x*.41,.45,-2.365), (.025,.78,.025), "honey")
    for x in (-1.71,1.69):
        sconce((x,1.80,-2.29))
    sign("Motel office wall sign", (.63,2.26,-2.364), 1.19, "office")
    window("Lobby street window", (-1.97,1.91,-2.31), 1.27, 1.44, "teal", "glass", True)
    panel("Vacancy sign", (-1.93,1.89,-2.195), .77,.38, PRINT["vacancy"])
    box("Rates sign rear", (1.85,1.83,-2.39), (.47,.61,.073), "walnut", .026)
    panel("Framed room rates", (1.85,1.83,-2.352), .41,.55, PRINT["rates"])
    import_polyhaven("wall_clock", (-.27,2.70,-2.26), .34)
    box("Key pegboard", (-.80,1.82,-2.405), (.66,.55,.079), "walnut", .026)
    for j in range(4):
        for i in range(3):
            x,y = -1.018+i*.205, 1.62+j*.132
            rod("Peg", (x,y,-2.36),(x,y,-2.30), .012, "brass")
            if (i+j)%3:
                box("Hanging key fob", (x,y-.041,-2.312), (.037,.055,.012), "red" if j%2 else "trim", .009)
    box("Office counter toe kick", (.41,.079,-.66), (2.34,.158,.89), "walnut")
    box("Clerk foot platform", (.42,.065,-1.61), (1.56,.13,.87), "floorboards", .018)
    box("Office counter case", (.41,.54,-.68), (2.43,1.04,.90), "honey", .045)
    box("Office countertop", (.41,1.092,-.65), (2.57,.127,1.03), "walnut", .047, repeat=(1,2))
    box("Brass counter rail", (.41,1.104,-.12), (2.46,.018,.037), "brass", .008)
    for x in (-.38,.41,1.19):
        box("Counter frame", (x,.58,-.208), (.722,.745,.075), "walnut", .023)
        box("Counter inset panel", (x,.58,-.159), (.610,.626,.027), "honey", .012)
    lamp((1.23,1.16,-.83))
    import_polyhaven("CashRegister_01", (.77,1.157,-.37), .34).rotation_euler.z = -.16
    rotary_phone((-.43,1.162,-.82))
    paper_stack("Registration slips", (.24,1.16,-.86), .245,.134,6)
    rod("Desk bell foot", (-.562,1.159,-.29),(-.562,1.170,-.29), .065,"walnut", vertices=24)
    oval("Brass desk bell", (-.562,1.18,-.29), (.058,.039,.058), "brass")
    rod("Bell stem", (-.562,1.207,-.29),(-.562,1.227,-.29), .009,"steel")
    key("RoomKey", (.10,1.164,-.24), True)
    change = empty("CounterChange", (-.267,1.158,-.357))
    for i,(x,z) in enumerate(((-.084,.028),(-.051,-.025),(-.005,.010),(.048,-.021),(.088,.017))):
        rod(f"ChangeCoin{i}", (x,0,z), (x,.008,z), .023 if i%2 else .021,
            "brass" if i%2 else "steel", change, vertices=24)
    box("Guest register book", (-.538,1.176,-.75), (.43,.044,.32), "teal", yaw=.12)
    planter((-2.06,0,-1.50), 32, 1.45)
    armchair = import_polyhaven("ArmChair_01", (-2.15,0,-1.39), .91)
    armchair.rotation_euler.z = .34
    rod("Side table stand", (-1.67,.01,-1.63),(-1.67,.48,-1.63), .045,"steel")
    rod("Side table top", (-1.67,.49,-1.63),(-1.67,.53,-1.63), .212,"walnut", vertices=32)
    paper_stack("Lobby magazines", (-1.67,.533,-1.63), .209,.143,5, "teal")
    box("Glass entry frame", (-2.40,1.13,1.28), (.10,2.26,.13), "teal")
    box("Glass entry frame", (-1.04,1.13,1.28), (.10,2.26,.13), "teal")
    box("Glass entry header", (-1.72,2.28,1.28), (1.48,.09,.13), "teal")


def site():
    box("GroundFloor Worksite", (0,-.084,-.95), (19,.16,11.9), "concrete", repeat=(5,4))
    box("GroundFloor Verge", (0,-.185,-7.5), (30,.24,14), "grass", repeat=(5,4))
    box("Raw foundation", (0,.18,-2.18), (10.0,.36,3.43), "concrete", .028, repeat=(3,2))
    for x in (-4.43,-3.7,-2.63,-1.27,-.65,.71,1.36,2.66,3.84,4.43):
        box("Exposed motel stud", (x,1.46,-1.4), (.106,2.55,.16), "plywood", .012)
    box("Front double plate", (0,2.72,-1.40), (9.11,.18,.21), "plywood")
    box("Rear concrete partition", (0,1.46,-3.64), (9.19,2.58,.16), "concrete", repeat=(4,1))
    for x in (-4.34,-2.36,-.35,1.65,3.65,4.36):
        beam("Exposed front roof rafter", (x,2.75,-1.21), (x,3.83,-2.71), .129, "plywood")
        beam("Exposed rear roof rafter", (x,3.83,-2.71), (x,2.75,-4.1), .129, "plywood")
        beam("Truss collar tie", (x,3.10,-1.78), (x,3.10,-3.52), .084, "plywood")
    box("Roof ridge beam", (0,3.76,-2.71), (9.04,.13,.14), "plywood")
    box("Temporary plywood room", (-2.71,1.27,-1.62), (1.56,1.84,.082), "plywood", repeat=(1,2))
    box("Temporary plywood room", (2.12,1.20,-1.57), (1.07,1.71,.080), "plywood")
    for i in range(14):
        box("Partially sided wall", (-3.02,.44+i*.15,-1.55), (2.06,.125,.09), "teal", .008)
    window("Unfinished room window", (-2.51,1.46,-1.46), .81,.74,"plywood","glass")
    for x in (-3.94,-.54,2.92):
        box("Door casing left", (x,1.47,-1.24), (.099,2.11,.15),"honey", .016)
        box("Door casing right", (x+.86,1.47,-1.24), (.099,2.11,.15),"honey", .016)
        box("Door casing cap", (x+.43,2.53,-1.24), (.96,.095,.15), "honey", .016)
    for i in range(7):
        box("Roof deck partially laid", (-3.45+i*.25,3.45,-2.33), (.29,.062,1.60), "plywood", yaw=.015)
    for x in (-4.96,4.64):
        timber_tree(x,0,-5.10,3.38,int(x*159),True)
    for x in (-1.89,-.64):
        beam("Barricade upright", (x-.08,0,-.64),(x,.92,-.74), .082, "plywood")
    sign("Work site board", (-1.19,.67,-.64), 1.33, "construction")
    for x,z in ((-2.03,-.63),(1.13,-.55),(2.53,-.74)):
        box("Traffic cone foot", (x,.025,z), (.32,.044,.29), "black", .024)
        rod("Traffic cone", (x,.05,z), (x,.49,z), .13,"orange",radius_end=.032,vertices=16)
        rod("Cone reflector", (x,.219,z),(x,.279,z),.094,"trim",radius_end=.077,vertices=16)
    for x,z in ((-.59,-.29),(.44,-.37)):
        box("Barrier post foot", (x,.049,z), (.13,.095,.16), "black", .014)
        rod("Barrier end post", (x,.089,z), (x,.72,z), .021, "steel", vertices=10)
    wire("Left barrier tape", [(-2.08,.55,-.26),(-1.30,.50,-.27),(-.59,.55,-.29)], .011, "orange")
    wire("Right barrier tape", [(.44,.55,-.37),(.86,.50,-.44),(1.35,.56,-.52)], .011, "orange")
    ramp_angle = atan2(.354,.62)
    work_ramp = box("Plywood access ramp", (-.108,.162,-.182), (.72,.048,.714), "plywood", .010, repeat=(1,2))
    work_ramp.rotation_euler.x = ramp_angle
    for z in (-.36,-.24,-.12,0):
        rail = box("Ramp grip batten", (-.108,.013+.354*(.14-z)/.62,z), (.666,.014,.024), "walnut", .004)
        rail.rotation_euler.x = ramp_angle
    for side in (-1,1):
        for n in range(3):
            box("Portable lumber support", (side*(1.33+n*.105),.079,-.97), (.13,.159,.39), "walnut", .01)
    for layer in range(5):
        box("Stacked building lumber", (2.11,.041+layer*.068,-.99+layer*.012), (1.69,.065,.25), "plywood", yaw=-.11+layer*.015)
    for i in range(9):
        rnd = random.Random(i+199)
        x = rnd.uniform(-3.9,3.9)
        oval("Concrete rubble", (x,.034,rnd.uniform(-1.14,-.72)), (rnd.uniform(.08,.19),rnd.uniform(.035,.085),.12), "concrete")
    evidence = empty("Evidence")
    for i, (x,z,label,angle) in enumerate((
        (-.38,.37,"usd",.13),(-.04,.22,"cad",-.23),(.18,.14,"dem",.29),
        (-.21,.55,"dem",-.18),(.07,.44,"usd",.20),(-.48,.19,"cad",.36),(.06,.64,"cad",-.07),
    )):
        w=.191+(i%2)*.025
        note=empty(f"EvidenceBill{i}", (x,.010,z))
        note.rotation_euler.z=angle
        note.parent=evidence
        box("Banknote edge", (0,.001,0), (w,.005,.09), "cream", .001, note)
        panel("Scattered " + label, (0,.004,0), w,.09, PRINT[label], True, note)
    for j,(x,z,angle) in enumerate(((-.28,.22,-.21),(.1,.54,.3),(-.37,.47,-.26))):
        for i in range(6+j*3):
            box("Loose cash stack", (x+.003*sin(i),.009+i*.004,z+.002*cos(i)), (.182,.004,.087), "trim" if i%3 else "teal", .001, evidence, angle+i*.002)
        panel("Top banknote", (x,.034+j*.012,z), .182,.087, PRINT[("usd","dem","cad")[j]], True, evidence, angle)
    shoe("Shoe left", (-.74,0,.86), .9, 1, evidence)
    shoe("Shoe right", (-.52,0,1.02), -.5, -1, evidence)
    wire("Inside-out sock", [(-.35,.02,.83),(-.31,.022,.88),(-.29,.021,.95),(-.23,.02,.98)], .024, "cream", evidence)
    oval("Inside-out sock toe", (-.205,.02,.985), (.038,.02,.03), "cream", evidence, .4)
    wire("Inside-out sock seam", [(-.30,.043,.90),(-.29,.043,.95),(-.24,.042,.975)], .0025, "walnut", evidence)
    fanny_pack("EvidencePack", (.16,0,.86), -.4, True, evidence)
    car_key = key("SiteCarKey", (.78,.006,.62))
    car_key.parent = evidence
    car_key.rotation_euler.z = .7
    box("Car key rubber head", (.72,.012,.62), (.05,.016,.04), "black", .01, evidence, .7)
    hand = empty("HandDetail", (.57,.029,.30))
    hand.parent = evidence
    hand.rotation_euler.z = -.32
    panel("HandInk Cash", (.077,.020,.012), .423,.165, INK["cash-hand-ink"], True, hand)
    wire("Single strand", [(-.055,.023,.005),(-.083,.024,.010),(-.112,.018,-.025),(-.146,.014,-.030),(-.168,.011,-.009)], .0010, "black", hand)
    for x,z in ((-.66,.62),(.45,.74),(-.58,.08)):
        for j in range(9):
            rng=random.Random(j+int((x+1)*90))
            oval("Surface chips", (x+rng.uniform(-.17,.17),.006,z+rng.uniform(-.16,.16)),
                (.015+rng.random()*.021,.007+rng.random()*.009,.022), "concrete", yaw=j*.87)


def uv_shell(name, rings, mat, parent=None, reverse=False, smooth=True):
    """Loft closed cross-sections with continuous normals and UVs."""
    n = len(rings[0])
    verts = [b(point) for ring in rings for point in ring]
    faces = []
    for row in range(len(rings)-1):
        for col in range(n):
            a, c = row*n+col, (row+1)*n+col
            stride = (col+1)%n-col
            face = (a,a+stride,c+stride,c)
            faces.append(face[::-1] if reverse else face)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    uv = mesh.uv_layers.new().data
    for poly in mesh.polygons:
        row,col = divmod(poly.index,n)
        quad = [(col,row),(col+1,row),(col+1,row+1),(col,row+1)]
        if reverse:
            quad.reverse()
        poly.use_smooth = smooth
        for loop,(u,v) in zip(poly.loop_indices,quad,strict=True):
            uv[loop].uv = (u/n,v/(len(rings)-1))
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    return finish(obj,name,mat,parent)


def cabin_window(x, y, z):
    """Use a rounded window aperture through the actual cabin wall."""
    n = 48
    def ring(rx,ry,depth,rect=False):
        points = []
        for i in range(n):
            angle = i*tau/n
            dx,dy = cos(angle),sin(angle)
            if rect:
                span = max(abs(dx),abs(dy))
                dx,dy = dx/span,dy/span
            else:
                dx = (1 if dx>=0 else -1)*abs(dx)**.67
                dy = (1 if dy>=0 else -1)*abs(dy)**.67
            points.append((x+rx*dx,y+ry*dy,z+depth))
        return points
    outer = ring(.54,1.15,0,True)
    uv_shell("Curved cabin wall",[outer,ring(.43,.59,.013),ring(.337,.447,.025)],"cabin",reverse=True)
    uv_shell("Window surround",[ring(.337,.447,.024),ring(.314,.420,.053),ring(.279,.386,.046),
        ring(.252,.355,-.029)],"trim",reverse=True)
    uv_shell("Window rubber gasket",[ring(.253,.355,-.026),ring(.242,.346,-.045)],"black",reverse=True)


def cabin():
    moving = empty("WindowRunway")
    box("GroundFloor Cabin",(0,-.10,.65),(7,.19,4.8),"seat",repeat=(6,4))
    for x in (-1.17,-.09,.99,2.07):
        cabin_window(x,1.49,-.63)
    box("Cabin wall lower trim",(.40,.261,-.60),(4.36,.12,.089),"teal",.022)
    box("Cabin overhead luggage bins",(.40,2.49,-.40),(4.50,.32,.45),"cabin",.112)
    for x in (-1.12,-.05,1.02,2.08):
        box("Luggage bin latch",(x,2.40,-.161),(.137,.038,.036),"steel",.012)
        box("Passenger air service panel",(x,2.292,-.34),(.45,.068,.16),"cream",.018)
        for offset in (-.15,.15):
            rod("Adjustable vent",(x+offset,2.25,-.343),(x+offset,2.276,-.343),.035,"black")
    box("Overhead light gutter",(.42,2.292,-.135),(4.34,.048,.072),"teal",.008)
    box("Overhead light diffuser",(.42,2.27,-.118),(4.29,.026,.047),GLOW,.008)

    for index,(x,z) in enumerate(((-.44,-.16),(.25,-.14),(1.07,.92),(-1.22,1.12),(1.58,-.13))):
        seat = empty(f"PassengerSeat{index}",(x,0,z))
        box("Seat steel frame",(0,.21,.0),(.49,.42,.45),"steel",.061,seat)
        for px in (-.195,.195):
            box("Floor rail bracket",(px,.055,.07),(.069,.09,.55),"steel",.016,seat)
        box("Seat cushion shell",(0,.472,.015),(.585,.136,.58),"teal",.061,seat)
        box("Textile seat pad",(0,.545,.027),(.547,.10,.546),"seat",.044,seat)
        back = box("Molded seat back",(0,.994,-.257),(.565,.94,.147),"teal",.079,seat)
        back.rotation_euler.x=-.15
        pad = box("Contoured seat textile",(0,.997,-.169),(.516,.863,.073),"seat",.053,seat)
        pad.rotation_euler.x=-.15
        box("Headrest cover",(0,1.354,-.151),(.406,.25,.085),"trim",.038,seat)
        for px in (-.295,.295):
            box("Armrest hinge",(px,.663,-.185),(.073,.19,.09),"steel",.016,seat)
            box("Armrest pad",(px,.739,.003),(.071,.056,.41),"teal",.022,seat)
        box("Seat back tray storage",(0,.817,-.352),(.388,.31,.036),"cabin",.024,seat)

    box("Distant airport horizon",(0,.21,-4.8),(36,.42,1.37),"teal")
    box("WindowRunway pavement",(0,.32,-2.65),(28,.11,2.3),"asphalt",.012,moving)
    for i in range(28):
        x = i*.86-11
        box("Distant windows",(x,1.33,-4.07),(.32,.25,.16),GLOW if i%4 else M["teal"],parent=moving)
        box("Distant window divider",(x,1.33,-3.987),(.023,.26,.01),"steel",parent=moving)
        oval("Taxiway edge light",(x,.41,-1.98),(.045,.029,.045),"nav-green" if i%3 else GLOW,moving)
    box("Distant terminal fascia",(0,1.50,-4.10),(26,.19,.46),"teal",parent=moving)
    for x in range(-9,10,3):
        rod("Distant apron pole",(x,.42,-3.66),(x,1.39,-3.66),.026,"steel",moving)
        oval("Distant apron lamp",(x,1.39,-3.66),(.086,.036,.055),GLOW,moving)
    uv_shell("Window wing",[
        [(.99,1.19,-1.08),(.43,1.15,-1.08),(.23,1.11,-1.08),(.50,1.09,-1.08)],
        [(.53,1.10,-2.21),(-.28,1.06,-2.21),(-.37,1.02,-2.21),(.21,1.01,-2.21)],
        [(-.69,1.01,-3.44),(-1.27,.974,-3.44),(-1.29,.972,-3.44),(-.82,.967,-3.44)],
    ],"airframe")


def lathed_airframe(name, profiles, material_name, parent, offset=(0,0,0), inward=False):
    return uv_shell(name,[[(x+offset[0],cy+offset[1]+ry*cos(i*tau/64),offset[2]+rz*sin(i*tau/64))
        for i in range(64)] for x,cy,ry,rz in profiles],material_name,parent,reverse=inward)


def foil(name, sections, parent, side=1, vertical=False):
    rings=[]
    # The leading edge is rounded, the trailing edge pinches to a seam.
    for span, leading, trailing, height, thickness in sections:
        ring=[]
        for i in range(32):
            a=i*tau/32
            x=trailing+(leading-trailing)*(.5+.5*cos(a))
            cross=height+thickness*sin(a)*(.69+.31*cos(a))
            ring.append((x,span,cross) if vertical else (x,cross,span*side))
        rings.append(ring)
    return uv_shell(name,rings,"airframe",parent,reverse=vertical or side<0)


def takeoff():
    box("GroundFloor Airfield",(0,-.17,0),(104,.28,32),"grass",repeat=(20,7))
    box("GroundFloor Runway",(0,-.065,0),(102,.13,8.94),"asphalt",repeat=(24,4))
    for x in range(-48,50,4):
        box("Runway center stripe",(x,.013,0),(1.85,.018,.110),"trim",.005)
    for z in (-4.31,4.31):
        box("Runway edge stripe",(0,.013,z),(102,.018,.099),"trim",.005)
        for x in range(-49,51,3):
            box("Taxi lamp fitting",(x,.092,z*1.055),(.16,.175,.17),"steel",.021)
            oval("Runway lamp",(x,.198,z*1.055),(.085,.043,.078),GLOW if x%2 else M["nav-green"])
    for i, (x,z) in enumerate(((-21,-11),(-14,-12),(-5,-13),(6,-11),(14,-12),(23,-12))):
        roof=3.1+.20*(i%3)
        box("Distant airport hangar",(x,roof*.5,z),(6.5,roof,3.7),"teal",.12)
        box("Distant hangar lintel",(x,roof-.12,z+1.88),(6.54,.16,.121),"steel")
        for col in range(4):
            box("Distant hangar window",(x-2.07+col*1.38,roof-.65,z+1.91),(.96,.53,.08),GLOW if (col+i)%3 else M["glass"])
        box("Distant apron base",(x,.089,z+1.96),(6.55,.18,.49),"concrete")
    for x in (-30,-17,-4,11,27):
        rod("Distant ramp mast",(x,.08,-8.25),(x,5.3,-8.25),.066,"steel",radius_end=.040)
        box("Distant apron mast light",(x,5.26,-8.21),(.33,.09,.21),GLOW)
    plane=empty("Airliner",(-1,.01,.25))
    body=[
        (-5.73,1.93,.047,.052),(-5.33,1.94,.19,.20),(-4.75,1.98,.46,.42),
        (-4.08,2.00,.71,.65),(-3.14,2.03,.82,.75),(-1.0,2.03,.837,.78),
        (1.2,2.03,.837,.78),(3.61,2.03,.825,.77),(4.37,2.01,.79,.72),
        (4.84,1.96,.68,.62),(5.24,1.89,.53,.50),(5.62,1.86,.36,.33),
        (5.95,1.84,.188,.18),(6.07,1.84,.019,.021),
    ]
    lathed_airframe("Fuselage loft",body,"airframe",plane)
    for side in (-1,1):
        foil("Swept wing",[
            (.64,1.45,-2.36,1.92,.263),(1.73,.93,-2.50,1.88,.21),(3.25,-.06,-3.08,1.93,.13),
            (4.79,-1.08,-3.90,2.03,.080),(5.36,-1.55,-4.07,2.15,.046),(5.48,-2.11,-3.75,2.21,.014),
        ],plane,side)
        foil("Tailplane",[(.10,-3.80,-5.67,2.34,.115),(1.34,-4.43,-5.85,2.51,.059),(2.44,-5.25,-5.88,2.65,.016)],plane,side)
        oval("Navigation wing light",(-3.56,2.22,side*5.43),(.115,.063,.075),"nav-green" if side>0 else "nav-red",plane)
        for i in range(19):
            x=-3.31+i*.366
            oval("Passenger porthole",(x,2.285,side*(.746 if i<2 or i>16 else .759)),(.091,.112,.019),"glass",plane)
        for x,z in ((4.40,.598),(4.64,.537),(4.83,.443),(4.95,.33)):
            lens=oval("Cockpit glazing",(x,2.33,side*z),(.154,.112,.072),"glass",plane)
            lens.rotation_euler.z=side*-.23
        wire("Cheatline",[(x,2.101,side*width) for x,width in [(-4.04,.638),(-3.20,.750),(0,.784),(3.4,.776),(4.25,.732)]],.025,"teal",plane)
        offset=(0,1.31,side*2.12)
        nacelle=[(-1.89,0,.272,.270),(-1.54,0,.397,.384),(-.91,0,.449,.437),
                 (-.37,0,.496,.483),(.20,0,.501,.487),(.43,0,.440,.424),(.47,0,.367,.351)]
        lathed_airframe("Turbofan nacelle",nacelle,"airframe",plane,offset)
        lathed_airframe("Intake lip",[(.44,0,.388,.373),(.47,0,.365,.352),(.30,0,.331,.317),(.15,0,.331,.317)],"steel",plane,offset)
        rod("Turbofan hub",(.16,1.31,side*2.12),(.35,1.31,side*2.12),.099,"black",plane,vertices=24)
        for j in range(13):
            a = j*tau/13
            rod("Swept turbofan blade",(.27,1.31+.085*cos(a),side*2.12+.085*sin(a)),
                (.22,1.31+.332*cos(a+.22),side*2.12+.332*sin(a+.22)),.028,"black",plane,vertices=8)
        box("Nacelle wing pylon",(-.75,1.73,side*2.12),(.95,.82,.18),"airframe",.08,plane)
        rod("Main gear leg",(-.67,1.32,side*.66),(-.70,.41,side*.87),.072,"steel",plane)
    foil("Vertical stabilizer",[(2.17,-3.67,-5.72,0,.138),(3.28,-4.28,-5.81,0,.1),
       (4.31,-4.94,-5.88,0,.066),(4.92,-5.35,-5.82,0,.019)],plane,vertical=True)
    rod("Nose gear leg",(3.72,1.30,0),(3.77,.372,0),.064,"steel",plane)
    for n,(x,y,z,rad) in enumerate(((-.70,.365,.90,.363),(-.70,.365,-.90,.363),(3.77,.273,0,.271))):
        axle=empty(f"AirWheel{n}",(x,y,z)); axle.parent=plane
        rod("Aircraft tire",(0,0,-.091),(0,0,.091),rad,"tire",axle,vertices=36)
        for side in (-1,1):
            rod("Landing wheel hub",(0,0,side*.093),(0,0,side*.104),rad*.62,"steel",axle,vertices=28)
        for i in range(5):
            a=i*tau/5
            oval("Landing wheel bolt",(rad*.39*cos(a),rad*.39*sin(a),.109),(.033,.033,.018),"black",axle)


def gold_bar(name, at, yaw=0, parent=None):
    box(name, at, (.086,.024,.042), "brass", .006, parent, yaw)
    box(name + " stamp", (at[0],at[1]+.0125,at[2]), (.05,.002,.022), "honey", .001, parent, yaw)


def coin(name, at, metal="steel", parent=None, tilt=0):
    obj = rod(name, at, (at[0],at[1]+.006,at[2]), .021, metal, parent, vertices=24)
    obj.rotation_euler.x += tilt
    return obj


def fanny_pack(name, at, yaw=0, open_=True, parent=None):
    root = empty(name, at)
    root.rotation_euler.z = yaw
    if parent:
        root.parent = parent
    oval(name + " pouch", (0,.055,0), (.17,.058,.085), "black", root)
    oval(name + " front pocket", (0,.05,.064), (.12,.038,.032), "teal", root)
    wire(name + " belt strap", [(-.15,.012,-.02),(-.34,.008,-.11),(-.30,.006,-.27),(-.05,.005,-.25),
         (.24,.006,-.24),(.34,.008,-.08),(.16,.012,-.02)], .011, "black", root)
    box(name + " buckle", (.31,.012,-.18), (.05,.012,.04), "steel", .004, root, .6)
    wire(name + " zipper", [(-.15,.10,-.01),(-.06,.112,.005),(.06,.112,.005),(.15,.10,-.01)], .0045, "brass", root)
    if open_:
        oval(name + " opening", (0,.103,-.004), (.12,.012,.042), "black", root)
        for i,(x,z,a) in enumerate(((-.07,.0,.2),(-.015,-.01,-.15),(.04,.005,.35))):
            bar = box(f"{name} gold {i}", (x,.115,z), (.086,.024,.042), "brass", .006, root, a)
            bar.rotation_euler.x = .5
        for i,(x,z) in enumerate(((.12,.11),(.18,.07),(.15,.16),(.08,.15))):
            coin(f"{name} spilled coin {i}", (x,.003,z), "steel" if i%2 else "brass", root)
    return root


def cash_bundle(name, at, label, yaw=0, notes=10, parent=None):
    x,y,z = at
    for i in range(notes):
        box(name, (x+.002*sin(i*3),y+i*.004,z+.002*cos(i*2)), (.182,.004,.087), "trim" if i%3 else "cream", .001, parent, yaw+i*.003)
    panel(name + " top note", (x,y+notes*.004+.001,z), .182,.087, PRINT[label], True, parent, yaw)
    box(name + " band", (x,y+notes*.002,z), (.03,notes*.004+.004,.091), "orange", .001, parent, yaw)


def shoe(name, at, yaw, side=1, parent=None):
    root = empty(name, at)
    root.rotation_euler.z = yaw
    if parent:
        root.parent = parent
    box(name + " sole", (0,.012,0), (.105,.024,.27), "black", .02, root)
    oval(name + " upper", (0,.05,-.025), (.05,.042,.105), "walnut", root)
    oval(name + " toe cap", (0,.036,.085), (.048,.03,.05), "walnut", root)
    rod(name + " collar", (0,.07,-.07), (0,.08,-.07), .036, "black", root, vertices=16)
    return root

def facing_sign(name, at, width, mat, yaw):
    height = width * .5
    back = (at[0]-.02*sin(yaw), at[1], at[2]-.02*cos(yaw))
    box(name + " back", back, (width+.052, height+.052, .03), "walnut", yaw=yaw)
    return panel(name, at, width, height, PRINT[mat], False, yaw=yaw)


def border():
    box("GroundFloor Border lanes", (-8,-.115,.8), (64,.22,9.4), "asphalt", repeat=(14,2))
    box("GroundFloor Border verge", (-8,-.17,-9.0), (76,.28,10.5), "grass", repeat=(12,3))
    box("GroundFloor Border far verge", (-8,-.17,10.5), (76,.28,10.5), "grass", repeat=(12,3))
    # Customs office behind the booth, with lit windows.
    box("Customs office", (-5.2,1.5,-6.2), (7.0,3.0,3.2), "brick", .04, repeat=(4,2))
    box("Customs office roof", (-5.2,3.08,-6.2), (7.3,.18,3.5), "teal", .04)
    for x in (-7.6,-6.0,-4.4,-2.8):
        box("Customs window", (x,1.75,-4.58), (.95,.85,.04), GLOW)
        box("Customs window frame", (x,1.75,-4.56), (1.03,.93,.03), "trim", .01)
    box("Customs door", (-1.6,1.05,-4.58), (.9,2.1,.05), "teal", .01)
    facing_sign("Customs sign", (-5.2,2.62,-4.56), 1.9, "border", 0)
    # Second inspection lane across the road.
    box("Far booth island", (-.55,.085,3.5), (2.4,.17,1.25), "concrete", .05)
    box("Far booth base", (-.55,.40,3.52), (1.28,.48,.98), "teal", .03)
    box("Far booth window band", (-.55,1.05,3.52), (1.24,.82,.94), "glass", .02)
    box("Far booth roof", (-.55,1.52,3.52), (1.48,.13,1.16), "trim", .03)
    box("Far booth glow", (-.55,1.43,3.52), (.5,.03,.2), GLOW)
    # Lamp-lit approach road and a treeline so the far end of the lanes is not empty.
    for x in (-6.0,-12.0,-18.0,-24.0,-30.0):
        for z in (-1.6, 3.3):
            rod("Street lamp pole", (x,0,z), (x,4.2,z), .06, "steel")
            box("Street lamp arm", (x,4.2,z+(.45 if z < 0 else -.45)), (.08,.08,.9), "steel", .01)
            box("Street lamp head", (x,4.12,z+(.85 if z < 0 else -.85)), (.32,.1,.5), GLOW, .02)
    for i in range(30):
        rnd = random.Random(i*7+11)
        timber_tree(-40+rnd.uniform(-2,2), -.13, -9+i*.75, rnd.uniform(2.6,4.8), i*17+3, True)
    for i in range(22):
        rnd = random.Random(i*5+29)
        timber_tree(-34+i*2.2, -.13, 9.5+rnd.uniform(-1,2), rnd.uniform(2.2,4.2), i*23+8, True)
    for x in range(-38,-2,6):
        box("Lane paint", (x,.005,1.92), (1.43,.008,.082), "trim", .002)
    for x in range(-20,21,3):
        box("Lane paint", (x,.005,1.92), (1.43,.008,.082), "trim", .002)
    box("Shoulder line", (0,.001,-.46), (44,.008,.062), "trim", .002)
    box("Stop line", (.62,.004,.73), (.16,.008,2.34), "trim", .002)
    box("Booth island", (-.55,.085,-1.45), (2.4,.17,1.25), "concrete", .05)
    box("Booth base", (-.55,.40,-1.48), (1.28,.48,.98), "teal", .03)
    box("Booth window band", (-.55,1.05,-1.48), (1.24,.82,.94), "glass", .02)
    for x in (-1.17,.07):
        for z in (-1.0,-1.96):
            box("Booth corner post", (x,1.05,z), (.07,.84,.07), "trim", .01)
    box("Booth roof", (-.55,1.52,-1.48), (1.48,.13,1.16), "trim", .03)
    box("Booth fascia", (-.55,1.63,-1.48), (1.5,.12,1.18), "teal", .02)
    box("Booth desk lamp glow", (-.55,1.43,-1.48), (.5,.03,.2), GLOW)
    facing_sign("Booth sign", (.25,1.88,-1.48), .95, "border", pi/2)
    box("Booth sign post", (.22,1.75,-1.48), (.05,.3,.05), "steel")
    for x in (-3.0,3.4):
        for z in (-2.3,3.4):
            box("Canopy post", (x,1.85,z), (.2,3.7,.2), "steel", .02)
    box("Canopy soffit", (.2,3.72,.55), (6.9,.2,6.2), "trim", .05)
    box("Canopy fascia", (.2,3.9,.55), (6.96,.34,6.26), "teal", .06)
    box("Canopy stripe", (.2,3.86,3.69), (6.98,.07,.025), "red", .008)
    facing_sign("Canopy border sign", (3.72,3.9,.55), 2.6, "border", pi/2)
    for z in (-.6,1.7):
        box("Canopy fluorescent", (.2,3.61,z), (4.6,.04,.16), GLOW)
    gate = empty("BorderGate", (.95,.92,-.62))
    rod("Gate pivot hub", (-.07,0,0), (.07,0,0), .07, "steel", gate)
    for i in range(6):
        box("Gate arm stripe", (0,0,.12+i*.42), (.07,.075,.42), "red" if i%2 else "trim", .01, gate)
    box("Gate counterweight", (0,0,-.24), (.13,.15,.3), "black", .02, gate)
    box("Gate post", (.95,.46,-.62), (.22,.92,.22), "steel", .03)
    box("Gate motor box", (.95,.80,-.62), (.3,.25,.3), "trim", .03)
    rod("Stop sign post", (-2.3,0,-.78), (-2.3,1.05,-.78), .03, "steel")
    facing_sign("Stop here sign", (-2.28,1.25,-.78), .62, "stop-here", pi/2)
    for x in (.6,1.3,2.0):
        rod("Lane bollard", (x,0,-1.75), (x,.82,-1.75), .055, "orange")
        rod("Bollard band", (x,.6,-1.75), (x,.68,-1.75), .058, "trim")
    for i in range(24):
        rnd = random.Random(i*31+4)
        timber_tree(-18+i*1.6, -.13, -9+rnd.uniform(-2.5,.5), rnd.uniform(1.8,4.0), i*13+5, True)
    for x in (-9.0, 8.5):
        rod("Telephone pole", (x,0,-3.6), (x,5.2,-3.7), .085, "walnut", radius_end=.053)
        box("Telephone crossarm", (x,4.9,-3.7), (1.36,.1,.1), "walnut")
    build_sedan()


def room():
    box("GroundFloor Room carpet", (0,-.09,0), (6.5,.18,6.5), "rug", repeat=(3,3))
    box("Room back wall", (0,1.5,-2.15), (6.4,3.0,.16), "paper-wall", repeat=(3,1))
    box("Room side wall", (-2.4,1.5,.1), (.16,3.0,4.6), "paper-wall", repeat=(2,1))
    box("Room baseboard", (0,.07,-2.06), (6.4,.14,.04), "walnut")
    box("Headboard", (-.35,.92,-2.02), (1.95,1.06,.08), "walnut", .03)
    box("Headboard inset", (-.35,.98,-1.975), (1.7,.72,.03), "honey", .02)
    box("Bed base", (-.35,.2,-1.0), (1.8,.40,2.05), "walnut", .03)
    box("Mattress", (-.35,.49,-1.0), (1.74,.2,2.0), "cream", .06)
    box("Made bedspread", (-.35,.61,-.78), (1.82,.06,1.58), "red", .025)
    box("Bedspread drop", (-.35,.37,.02), (1.82,.5,.04), "red", .02)
    for x in (-1.27,.57):
        box("Bedspread drop side", (x,.37,-.78), (.04,.5,1.58), "red", .02)
    box("Folded sheet", (-.35,.635,-1.62), (1.76,.05,.28), "cream", .02)
    for x in (-.78,.08):
        oval("Untouched pillow", (x,.70,-1.78), (.36,.075,.17), "cream")
    for x in (-1.75,1.05):
        box("Nightstand", (x,.29,-1.78), (.5,.58,.44), "honey", .03)
        box("Nightstand drawer", (x,.40,-1.555), (.42,.16,.02), "walnut", .008)
        lamp((x+.08,.58,-1.86))
    rotary_phone((1.0,.58,-1.66))
    window("Room window", (1.95,1.55,-2.03), 1.0, 1.05, "trim", "glass", True)
    for side in (-1,1):
        for i in range(5):
            x = 1.95+side*(.55+.055*i)
            rod("Pleated curtain", (x,.62,-1.95), (x,2.3,-1.95), .04, "curtain", radius_end=.046)
    box("Air conditioner", (1.95,.45,-1.98), (.9,.42,.3), "trim", .03)
    for i in range(6):
        box("AC vent", (1.95,.36+i*.04,-1.82), (.75,.012,.01), "steel", .002)
    box("Dresser", (-2.12,.40,.75), (.5,.8,1.4), "honey", .03)
    for j in range(3):
        box("Dresser drawer", (-1.86,.18+j*.22,.75), (.02,.17,1.25), "walnut", .006)
    box("Television", (-2.08,1.04,.75), (.48,.46,.56), "black", .05)
    box("Television screen", (-1.835,1.05,.75), (.01,.34,.44), "glass", .02)
    box("Luggage rack", (1.55,.3,.1), (.7,.05,.45), "walnut", .01)
    for x in (1.25,1.85):
        rod("Luggage rack leg", (x,0,.1), (x,.3,.1), .015, "steel")
    sconce((-1.35,1.75,-2.04))
    paper_stack("Room service card", (1.08,.585,-1.95), .10,.07,2)


def area(name, at, target, color, energy, size):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = b(at)
    obj.rotation_euler = (Vector(b(target))-obj.location).to_track_quat("-Z","Y").to_euler()


def setup_scene(name, pos, at, fov, warm=False):
    scene = bpy.data.scenes.new(name.title())
    bpy.context.window.scene = scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 360
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    world = bpy.data.worlds.new(f"{name.title()} sky")
    world.use_nodes = True
    bg = next(node for node in world.node_tree.nodes if node.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (.066,.084,.135,1)
    bg.inputs["Strength"].default_value = .42
    scene.world = world
    scene.view_settings.view_transform = "AgX"
    cam = bpy.data.cameras.new(f"{name.title()} preview")
    cam.sensor_fit = "VERTICAL"
    cam.type = "PERSP"
    cam.angle_y = fov*pi/180
    obj = bpy.data.objects.new(cam.name,cam)
    scene.collection.objects.link(obj)
    obj.location = b(pos)
    obj.rotation_euler = (Vector(b(at))-obj.location).to_track_quat("-Z","Y").to_euler()
    scene.camera = obj
    area("Cool environment", (-1.6,4.8,1.2), at, (.48,.65,1), 520 if not warm else 370, 4.5)
    area("Warm practical", (2.0,3.1,2.3), at, (1,.71,.48), 595 if warm else 330, 3.1)
    return scene


stages = [
    ("porch", porch, (.12,1.44,2.53), (.02,1.12,-.62), 42, True),
    ("ticket", ticket, (.34,1.75,1.16), (.10,.954,.09), 36, True),
    ("cabin", cabin, (.06,1.48,2.17), (.12,1.32,-.44), 44, False),
    ("takeoff", takeoff, (10.65,3.6,18.75), (.08,1.68,.24), 50, False),
    ("road", road, (3.28,1.8,4.30), (.35,1.0,-.61), 45, False),
    ("ignition", ignition, (.48,1.38,.83), (.068,.94,-.08), 38, False),
    ("lobby", lobby, (.69,1.62,3.26), (.03,1.22,-.81), 43, True),
    ("site", site, (-1.6,1.44,4.15), (-.40,1.1,-.9), 46, False),
    ("border", border, (3.4,1.7,-3.4), (-.9,1.0,-.2), 46, False),
    ("room", room, (1.2,1.55,2.5), (-.3,.6,-1.0), 46, True),
]
old = bpy.context.scene
scenes = []
for name, build, pos, at, fov, warm in stages:
    if ONLY and name not in ONLY:
        continue
    scene = setup_scene(name, pos, at, fov, warm)
    restore = build()
    scenes.append(scene)
    if PREVIEW:
        scene.render.filepath = str(OUT / f"eevee-{name}.png")
        bpy.ops.render.render(write_still=True)
    if restore:
        restore()
    bpy.ops.export_scene.gltf(filepath=str(ASSETS / f"{name}.glb"), export_format="GLB",
        use_active_scene=True, export_cameras=False, export_lights=False, export_apply=True,
        export_animations=False)
if ONLY:
    sys.exit(0)
bpy.context.window.scene = scenes[0]
bpy.data.scenes.remove(old)
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "motel-doorway-sets.blend"))
