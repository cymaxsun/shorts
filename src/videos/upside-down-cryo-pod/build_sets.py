"""Build the connected 3-bay Cryonics Facility in Blender 5.3 and export facility.glb.

Run set_textures.py first, then:
  /opt/homebrew/bin/blender --background --python build_sets.py -- --preview

All helper coordinates use Three.js Y-up convention (+X right, +Y up, +Z toward camera).
"""

from math import atan2, cos, pi, sin, tau
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "out" / "upside-down-cryo-pod"
ASSETS = ROOT / "public" / HERE.name
TEXTURES = OUT / "textures"
PREVIEW = "--preview" in sys.argv
OUT.mkdir(parents=True, exist_ok=True)
ASSETS.mkdir(parents=True, exist_ok=True)


def b(v):
    """Convert Three.js (x, y, z) Y-up into Blender (x, -z, y) Z-up."""
    return v[0], -v[2], v[1]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, metal=0.0, emit=0.0, printed=False, alpha=1.0, tint=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    links = mat.node_tree.links

    def image_node(filename, data=False):
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(TEXTURES / filename), check_existing=True)
        node.image.colorspace_settings.name = "Non-Color" if data else "sRGB"
        return node

    albedo = image_node(f"{name}.png")
    if tint is not None:
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["B"].default_value = tint
        links.new(albedo.outputs["Color"], mix.inputs["A"])
        links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        links.new(albedo.outputs["Color"], bsdf.inputs["Base Color"])

    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = 0.52
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "HASHED"

    if not printed:
        rough = image_node(f"{name}-rough.png", True)
        links.new(rough.outputs["Color"], bsdf.inputs["Roughness"])
        normal = nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = 0.35
        links.new(image_node(f"{name}-normal.png", True).outputs["Color"], normal.inputs["Color"])
        links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])

    if emit:
        links.new(albedo.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emit
    return mat


def make_materials():
    m = {
        "steel-brushed": material("steel-brushed", metal=0.66),
        "steel-frost": material("steel-frost", metal=0.28),
        "slate-wall": material("slate-wall", metal=0.05),
        "lab-tile": material("lab-tile", metal=0.0),
        "lab-floor": material("lab-floor", metal=0.08),
        "rubber-dark": material("rubber-dark", metal=0.02),
        "hazard-stripe": material("hazard-stripe", metal=0.0),
        "brass": material("brass", metal=0.76),
        "copper": material("copper", metal=0.70),
        "crimson": material("crimson", metal=0.06),
        "strawberry-skin": material("strawberry-skin", metal=0.0),
        "leaf-green": material("leaf-green", metal=0.0),
        "linen-white": material("linen-white", metal=0.0),
        "blanket-linen": material("blanket-linen", metal=0.0),
        "strawberry-mush": material("strawberry-mush", metal=0.02),
        "mli-foil": material("mli-foil", metal=0.82),
        "trim-warm": material("trim-warm", metal=0.14),
        "truss-metal": material("truss-metal", metal=0.45),
        "vacuum-dark": material("vacuum-dark", metal=0.18),
        "glass-tint": material("glass-tint", metal=0.08, alpha=0.42),
        "vitrified-glass": material("glass-tint", metal=0.04, emit=0.20, alpha=0.68, tint=(0.68, 0.95, 1.0, 1.0)),
        "cyan-glow": material("cyan-glow", metal=0.0, emit=1.5),
        "amber-glow": material("amber-glow", metal=0.0, emit=1.4),
        "ln2-pool": material("glass-tint", metal=0.05, emit=0.55, alpha=0.72, tint=(0.65, 0.94, 1.0, 1.0)),
        "blood-fluid": material("crimson", metal=0.0, emit=0.15, tint=(0.78, 0.14, 0.18, 1.0)),
        "antifreeze-fluid": material("cyan-glow", metal=0.0, emit=0.55, tint=(0.30, 0.88, 1.0, 1.0)),
        "screen-ecg": material("rubber-dark", metal=0.0, emit=0.6),
        "screen-neuro": material("steel-brushed", metal=0.1, emit=0.4),
    }
    p = {
        name: material(name, emit=0.12 if name == "headwall-panel" else 0.0, printed=True)
        for name in (
            "gauge-dial",
            "label-blood-wrap",
            "label-antifreeze-wrap",
            "outlet-duplex",
            "breaker-plate",
            "headwall-panel",
        )
    }
    return m, p


M = {}
P = {}


def finish(obj, name, mat, parent=None):
    obj.name = name
    if mat:
        obj.data.materials.append(M[mat] if isinstance(mat, str) else mat)
    if parent:
        obj.parent = parent
    return obj


def empty(name, at=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = b(at)
    if parent:
        obj.parent = parent
    return obj


def box(name, at, dims, mat, bevel=0.014, parent=None, yaw=0.0, repeat=(1, 1)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=b(at))
    obj = bpy.context.object
    obj.dimensions = (dims[0], dims[2], dims[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    uv = obj.data.uv_layers.active.data
    for poly in obj.data.polygons:
        axis = max(range(3), key=lambda i: abs(poly.normal[i]))
        for loop in poly.loop_indices:
            x, y, z = obj.data.vertices[obj.data.loops[loop].vertex_index].co
            if axis == 2:
                u, v = x / max(0.01, dims[0]), y / max(0.01, dims[2])
            elif axis == 1:
                u, v = x / max(0.01, dims[0]), z / max(0.01, dims[1])
            else:
                u, v = -y / max(0.01, dims[2]), z / max(0.01, dims[1])
            uv[loop].uv = ((u + 0.5) * repeat[0], (v + 0.5) * repeat[1])
    if bevel:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = min(bevel, min(dims) * 0.34)
        mod.segments = 2
        wn = obj.modifiers.new("WeightedNormals", "WEIGHTED_NORMAL")
        wn.keep_sharp = True
    obj.rotation_euler.z = yaw
    return finish(obj, name, mat, parent)


def panel(name, at, width, height, mat, ground=False, parent=None, yaw=0.0, repeat=(1, 1)):
    pts = [(-width / 2, -height / 2), (width / 2, -height / 2), (width / 2, height / 2), (-width / 2, height / 2)]
    verts = [b((u, 0, -v) if ground else (u, v, 0)) for u, v in pts]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], [(0, 1, 2, 3)])
    uv = mesh.uv_layers.new()
    for i, pt in enumerate(((0, 0), (repeat[0], 0), (repeat[0], repeat[1]), (0, repeat[1]))):
        uv.data[i].uv = pt
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = b(at)
    obj.rotation_euler.z = yaw
    return finish(obj, name, mat, parent)


def disc(name, at, radius, mat, parent=None, vertices=36, facing_z=True):
    """Create a flat circular disc with clean planar radial UVs (zero square corners)."""
    bm = bmesh.new()
    center_v = bm.verts.new((0.0, 0.0, 0.0))
    ring_v = []
    for i in range(vertices):
        ang = i * tau / vertices
        cx, cy = radius * cos(ang), radius * sin(ang)
        pt = (cx, 0.0, cy) if facing_z else (cx, cy, 0.0)
        ring_v.append((bm.verts.new(pt), 0.5 + 0.5 * cos(ang), 0.5 + 0.5 * sin(ang)))
    uv_layer = bm.loops.layers.uv.new()
    for i in range(vertices):
        v0, u0, w0 = ring_v[i]
        v1, u1, w1 = ring_v[(i + 1) % vertices]
        # Explicit winding gives -Y (Three.js +Z) when facing_z=True and +Z (Three.js +Y) when facing_z=False
        f = bm.faces.new((center_v, v0, v1))
        for lp, uv in zip(f.loops, ((0.5, 0.5), (u0, w0), (u1, w1))):
            lp[uv_layer].uv = uv
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = b(at)
    return finish(obj, name, mat, parent)


def rod(name, start, end, radius, mat, parent=None, radius_end=None, vertices=20):
    a, c = Vector(b(start)), Vector(b(end))
    vec = c - a
    length = max(0.001, vec.length)
    bpy.ops.mesh.primitive_cone_add(
        vertices=vertices,
        radius1=radius,
        radius2=radius if radius_end is None else radius_end,
        depth=length,
        location=(a + c) / 2,
    )
    obj = bpy.context.object
    obj.rotation_euler = vec.to_track_quat("Z", "Y").to_euler()
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    return finish(obj, name, mat, parent)


def torus(name, at, major_r, minor_r, mat, parent=None, rot=(0.0, 0.0, 0.0), major_seg=28, minor_seg=10):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=major_seg,
        minor_segments=minor_seg,
        major_radius=major_r,
        minor_radius=minor_r,
        location=b(at),
    )
    obj = bpy.context.object
    obj.rotation_euler = rot
    for face in obj.data.polygons:
        face.use_smooth = True
    return finish(obj, name, mat, parent)


def pipe_curve(name, points, radius, mat, parent=None, res_u=14):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = res_u
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for point, loc in zip(spline.bezier_points, points, strict=True):
        point.co = b(loc)
        point.handle_left_type = point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    finish(obj, name, mat, parent)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    converted = bpy.context.object
    for face in converted.data.polygons:
        face.use_smooth = True
    return converted


def oval(name, at, scale, mat, parent=None, yaw=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1, location=b(at))
    obj = bpy.context.object
    obj.scale = (scale[0], scale[2], scale[1])
    obj.rotation_euler.z = yaw
    for face in obj.data.polygons:
        face.use_smooth = True
    return finish(obj, name, mat, parent)


def build_shell():
    """Connected 3-bay Cryonics Facility architecture (X: -8.5..+14.5, Z: -3.6..+5.5)."""
    # Floor & Back Wall
    panel("LabFloor", (3.0, 0.0, 0.95), 24.0, 9.5, M["lab-floor"], ground=True, repeat=(12, 5))
    box("BackWall_Lower", (3.0, 0.75, -3.65), (24.0, 1.50, 0.20), "lab-tile", 0.0, repeat=(12, 1))
    box("BackWall_Rail", (3.0, 1.52, -3.53), (24.0, 0.08, 0.08), "steel-brushed", 0.008, repeat=(12, 1))
    box("BackWall_Upper", (3.0, 3.15, -3.65), (24.0, 3.30, 0.20), "slate-wall", 0.0, repeat=(10, 2))
    box("Baseboard", (3.0, 0.07, -3.53), (24.0, 0.14, 0.06), "rubber-dark", 0.006, repeat=(16, 1))

    # End walls
    box("LeftEndWall", (-8.55, 2.35, 0.95), (0.22, 4.7, 9.5), "slate-wall", 0.0, repeat=(4, 2))
    box("RightEndWall", (14.45, 2.35, 0.95), (0.22, 4.7, 9.5), "slate-wall", 0.0, repeat=(4, 2))

    # Ceiling & industrial steel trusses
    box("CeilingDeck", (3.0, 4.75, 0.95), (24.0, 0.22, 9.5), "slate-wall", 0.0, repeat=(10, 4))
    for x in (-7.2, -3.1, 1.0, 4.4, 8.1, 11.4, 14.0):
        box(f"RoofTruss_{x:.1f}", (x, 4.45, 0.95), (0.20, 0.36, 9.2), "truss-metal", 0.012, repeat=(1, 4))

    # Open architectural bay portals (keeps camera track Z=+1.5..+4.2 unobstructed)
    for x in (-3.1, 1.0, 4.4, 8.1):
        box(f"PortalPillarRear_{x:.1f}", (x, 2.30, -3.45), (0.28, 4.6, 0.28), "truss-metal", 0.014, repeat=(1, 3))
        box(f"PortalPillarMid_{x:.1f}", (x, 2.30, -0.35), (0.24, 4.6, 0.24), "truss-metal", 0.014, repeat=(1, 3))
        box(f"PortalHeader_{x:.1f}", (x, 3.85, -1.90), (0.24, 0.65, 3.30), "truss-metal", 0.014, repeat=(1, 2))
        # Glass partition between rear and mid column (leaves lower/upper trim crisp)
        box(f"PartitionGlass_{x:.1f}", (x, 1.95, -1.95), (0.04, 2.80, 2.75), "glass-tint", 0.004)
        box(f"PartitionRail_{x:.1f}", (x, 0.45, -1.95), (0.14, 0.90, 2.85), "lab-tile", 0.01, repeat=(2, 1))

    # Continuous overhead cryogenic header pipes & ceiling light bars
    rod("OverheadPipeMain", (-7.8, 3.72, -2.95), (13.8, 3.72, -2.95), 0.085, "steel-frost", vertices=18)
    rod("OverheadPipeWarm", (-7.8, 3.45, -3.10), (13.8, 3.45, -3.10), 0.055, "copper", vertices=16)
    for bx in (-5.4, -1.1, 2.7, 6.1, 10.6):
        box(f"LightFixture_{bx:.1f}", (bx, 4.22, -1.2), (1.45, 0.09, 0.34), "truss-metal", 0.01)
        box(f"LightStrip_{bx:.1f}", (bx, 4.16, -1.2), (1.30, 0.04, 0.20), "cyan-glow" if bx != 2.7 else "amber-glow", 0.005)


def build_bay1_scifi_pod():
    """Bay 1 (X=-5.4): Sleek glowing sci-fi glass pod contrast display (zero museum placard)."""
    root = empty("SciFiPodGroup", (-5.35, 0.0, -1.25))
    # Stepped circular/rounded plinth with clean brushed-steel & glowing trim accents
    box("PodPlinthBase", (0.0, 0.16, 0.0), (2.35, 0.32, 1.35), "truss-metal", 0.03, root, repeat=(2, 1))
    box("PodPlinthGlow", (0.0, 0.33, 0.0), (2.18, 0.045, 1.20), "cyan-glow", 0.01, root)
    box("PodPlinthTop", (0.0, 0.39, 0.0), (2.10, 0.09, 1.15), "steel-brushed", 0.02, root)
    # Recessed brushed-steel & cyan trim plate along the front face of the plinth
    box("PodFrontTrimFrame", (0.0, 0.21, 0.675), (1.36, 0.16, 0.04), "steel-brushed", 0.008, root)
    box("PodFrontTrimGlow", (0.0, 0.21, 0.692), (1.18, 0.045, 0.016), "cyan-glow", 0.004, root)

    # Sleek metallic pod cradle tilted slightly toward viewer
    pod = empty("SciFiPodCradle", (0.0, 0.52, -0.10), root)
    pod.rotation_euler.z = 0.12
    box("PodHullBase", (0.0, 0.24, 0.0), (1.82, 0.36, 0.86), "steel-brushed", 0.09, pod)
    box("PodCushion", (0.0, 0.44, 0.0), (1.60, 0.12, 0.66), "linen-white", 0.04, pod)
    box("PodPillow", (-0.60, 0.52, 0.0), (0.30, 0.10, 0.48), "linen-white", 0.035, pod)
    box("PodRimGlow", (0.0, 0.43, 0.0), (1.68, 0.03, 0.74), "cyan-glow", 0.01, pod)

    # Arched futuristic frame ribs (standing vertically in YZ plane along pod length X)
    for rx in (-0.62, 0.0, 0.62):
        torus(f"PodRib_{rx:.2f}", (rx, 0.45, 0.0), 0.39, 0.028, "steel-brushed", pod, rot=(0.0, pi / 2, 0.0))

    # Translucent Glass Canopy (replaced in Three.js with MeshPhysicalMaterial clearcoat, never transmission)
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.41, depth=1.62, location=b((0.0, 0.46, 0.0)))
    canopy = bpy.context.object
    canopy.rotation_euler = (0.0, pi / 2, 0.0)
    canopy.scale = (1.0, 0.82, 1.0)
    # Trim lower half via bmesh so it acts as an arched upper dome
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bm = bmesh.new()
    bm.from_mesh(canopy.data)
    to_del = [v for v in bm.verts if v.co.z < -0.02]
    bmesh.ops.delete(bm, geom=to_del, context="VERTS")
    bm.to_mesh(canopy.data)
    bm.free()
    for f in canopy.data.polygons:
        f.use_smooth = True
    finish(canopy, "SciFiGlassCanopy", "glass-tint", pod)

    # Side holographic console stand
    box("PodConsoleBase", (1.28, 0.55, 0.25), (0.42, 1.10, 0.42), "truss-metal", 0.025, root, yaw=-0.35)
    box("PodConsoleScreen", (1.25, 1.16, 0.29), (0.48, 0.30, 0.05), "cyan-glow", 0.012, root, yaw=-0.35)
    # Rear laboratory shelving for depth
    box("Bay1Cabinet", (-1.55, 0.95, -2.05), (1.35, 1.90, 0.58), "slate-wall", 0.02, root, repeat=(2, 2))


def build_dewar_exterior(name, at, radius=0.80, height=3.05, frost_top=True, add_dial=True):
    """Build a detailed 10-ft Bigfoot stainless cryogenic dewar without unrealistic exterior signage."""
    root = empty(name, at)
    # Floor flange + bolts
    rod(f"{name}_Flange", (0, 0, 0), (0, 0.07, 0), radius + 0.07, "truss-metal", root, vertices=32)
    # Main stainless cylindrical vacuum shell
    rod(f"{name}_Body", (0, 0.07, 0), (0, height - 0.38, 0), radius, "steel-brushed", root, vertices=36)
    # Tapered frosted shoulder & neck collar
    rod(
        f"{name}_Shoulder",
        (0, height - 0.38, 0),
        (0, height - 0.14, 0),
        radius,
        "steel-frost" if frost_top else "steel-brushed",
        root,
        radius_end=radius * 0.88,
        vertices=36,
    )
    rod(f"{name}_Collar", (0, height - 0.14, 0), (0, height, 0), radius * 0.88, "steel-frost", root, vertices=36)
    # Top bolted ring + dome hatch
    torus(f"{name}_RimRing", (0, height - 0.01, 0), radius * 0.86, 0.036, "brass", root)
    rod(f"{name}_Cap", (0, height, 0), (0, height + 0.08, 0), radius * 0.78, "steel-brushed", root, radius_end=radius * 0.68, vertices=28)
    for i in range(12):
        a = i * tau / 12
        rod(
            f"{name}_Bolt_{i}",
            (radius * 0.83 * cos(a), height + 0.01, radius * 0.83 * sin(a)),
            (radius * 0.83 * cos(a), height + 0.05, radius * 0.83 * sin(a)),
            0.022,
            "brass",
            root,
            vertices=8,
        )
    # Stainless side ribs/bands
    for ry in (0.65, 1.55, 2.35):
        torus(f"{name}_Band_{ry:.2f}", (0, ry, 0), radius + 0.012, 0.016, "truss-metal", root, major_seg=32)
    # Side relief valve manifold & optional shoulder pressure gauge
    rod(f"{name}_ValveStem", (radius - 0.02, 2.42, 0.18), (radius + 0.20, 2.42, 0.24), 0.036, "brass", root)
    torus(f"{name}_ValveRing", (radius + 0.21, 2.42, 0.24), 0.095, 0.016, "crimson", root, rot=(0.0, pi / 2, 0.0))
    if add_dial:
        rod(f"{name}_DialStem", (-0.18, 2.66, radius * 0.88), (-0.18, 2.74, radius * 0.96), 0.018, "brass", root)
        rod(f"{name}_DialBezel", (-0.18, 2.74, radius * 0.95), (-0.18, 2.74, radius * 1.00), 0.105, "brass", root, vertices=24)
        disc(f"{name}_DialFace", (-0.18, 2.74, radius * 1.003), 0.088, P["gauge-dial"], root, vertices=24)
    return root


def build_bay1_to_2_hook_dewar():
    """Threshold (X=-1.2): Real 10-ft giant steel thermos + gantry hoist for upside-down flip."""
    build_dewar_exterior("HookDewar", (-0.65, 0.0, -1.85), radius=0.82, height=3.05, frost_top=True, add_dial=True)

    # Overhead gantry crane rail + trolley + hoist pivot for HeroActor flip
    box("HookGantryRail", (-1.55, 3.88, -0.55), (2.75, 0.18, 0.18), "truss-metal", 0.015)
    box("HookTrolley", (-1.95, 3.74, -0.55), (0.38, 0.18, 0.28), "brass", 0.012)
    rod("HookHoistCable", (-1.95, 3.68, -0.55), (-1.95, 2.42, -0.55), 0.018, "steel-brushed")

    # Waist-centered pivot at Y=1.45 so Three.js rotates HeroActor 0 -> 180 deg smoothly
    pivot = empty("HookHarnessPivot", (-1.95, 1.45, -0.55))
    box("HarnessYoke", (0.0, 0.88, 0.0), (0.58, 0.07, 0.08), "brass", 0.01, pivot)
    rod("HarnessStrapL", (-0.26, 0.86, 0.0), (-0.22, -0.10, 0.0), 0.016, "rubber-dark", pivot)
    rod("HarnessStrapR", (0.26, 0.86, 0.0), (0.22, -0.10, 0.0), 0.016, "rubber-dark", pivot)
    box("HarnessBelt", (0.0, -0.05, 0.0), (0.48, 0.11, 0.16), "crimson", 0.015, pivot)


def build_bay2a_standby():
    """Bay 2A (X=+2.75): Polished hospital standby room with bed, tucked blanket, IV stand & ECG monitor."""
    root = empty("StandbyBayGroup", (2.75, 0.0, -1.15))

    # Realistic hospital headwall architectural console (replaces floating STANDBY BAY museum plaque)
    box("HeadwallStrip", (0.0, 1.62, -2.35), (2.45, 0.34, 0.08), "truss-metal", 0.012, root)
    panel("HeadwallPanel", (0.0, 1.62, -2.305), 1.35, 0.30, P["headwall-panel"], parent=root)

    # Yellow/black hazard floor perimeter
    box("StandbyLineFront", (0.0, 0.012, 0.92), (2.75, 0.022, 0.14), "hazard-stripe", 0.004, root, repeat=(8, 1))
    box("StandbyLineLeft", (-1.30, 0.012, -0.25), (0.14, 0.022, 2.30), "hazard-stripe", 0.004, root, repeat=(1, 7))
    box("StandbyLineRight", (1.30, 0.012, -0.25), (0.14, 0.022, 2.30), "hazard-stripe", 0.004, root, repeat=(1, 7))

    # Hospital bed / StandbyGurney (world center X = 2.60, Z = -1.15)
    gurney = empty("StandbyGurney", (-0.15, 0.0, 0.0), root)
    box("GurneyFrame", (0.0, 0.66, 0.0), (1.92, 0.08, 0.78), "steel-brushed", 0.015, gurney)
    box("GurneyMattress", (0.0, 0.77, 0.0), (1.84, 0.15, 0.72), "linen-white", 0.035, gurney)
    box("GurneyHeadboard", (-0.95, 1.02, 0.0), (0.08, 0.68, 0.84), "slate-wall", 0.025, gurney)
    box("GurneyFootboard", (0.95, 0.88, 0.0), (0.07, 0.44, 0.82), "slate-wall", 0.022, gurney)
    rod("HeadboardPostL", (-0.95, 0.66, -0.39), (-0.95, 1.38, -0.39), 0.022, "steel-brushed", gurney)
    rod("HeadboardPostR", (-0.95, 0.66, 0.39), (-0.95, 1.38, 0.39), 0.022, "steel-brushed", gurney)
    oval("GurneyPillow", (-0.62, 0.89, 0.0), (0.24, 0.085, 0.28), "linen-white", gurney)

    # Contoured white folded top-sheet cuff & 3D draped blanket (hugging same body profile; zero boxy bar)
    def draped_cloth(name, x0, x1, nx_seg, y_loft, mat_name, thick):
        bm_c = bmesh.new()
        nz_seg = 14
        grid = []
        for ix in range(nx_seg + 1):
            u = ix / nx_seg
            bx = x0 + (x1 - x0) * u
            u_bed = max(0.0, min(1.0, (bx + 0.22) / 1.10))
            tuck = 1.0 - max(0.0, (u_bed - 0.84) / 0.16) * 0.65
            row = []
            for iz in range(nz_seg + 1):
                v = (iz / nz_seg) * 2.0 - 1.0
                bz = (0.398 if y_loft > 0 else 0.395) * v
                av = abs(v)
                if av > 0.84:
                    skirt = (av - 0.84) / 0.16
                    by_abs = 0.855 - skirt * 0.22 + y_loft * 0.35
                else:
                    mound = (0.165 - 0.045 * u_bed) * (2.71828 ** (-(v * v) / 0.20)) * tuck
                    by_abs = 0.855 + mound + y_loft
                row.append(bm_c.verts.new(b((bx, by_abs - 0.78, bz))))
            grid.append(row)
        uv_c = bm_c.loops.layers.uv.new()
        for ix in range(nx_seg):
            for iz in range(nz_seg):
                f = bm_c.faces.new((grid[ix][iz], grid[ix + 1][iz], grid[ix + 1][iz + 1], grid[ix][iz + 1]))
                f.smooth = True
                for lp, uv in zip(
                    f.loops,
                    (
                        (ix / nx_seg, iz / nz_seg),
                        ((ix + 1) / nx_seg, iz / nz_seg),
                        ((ix + 1) / nx_seg, (iz + 1) / nz_seg),
                        (ix / nx_seg, (iz + 1) / nz_seg),
                    ),
                ):
                    lp[uv_c].uv = uv
        bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
        mesh_c = bpy.data.meshes.new(name + "Mesh")
        bm_c.to_mesh(mesh_c)
        bm_c.free()
        obj_c = bpy.data.objects.new(name, mesh_c)
        bpy.context.collection.objects.link(obj_c)
        obj_c.location = b((0.0, 0.78, 0.0))
        sol = obj_c.modifiers.new("Solidify", "SOLIDIFY")
        sol.thickness = thick
        sol.offset = 1.0
        return finish(obj_c, name, mat_name, gurney)

    draped_cloth("GurneySheetCuff", -0.32, -0.20, 3, 0.014, "linen-white", 0.018)
    draped_cloth("GurneyBlanket", -0.22, 0.88, 10, 0.0, "blanket-linen", 0.020)

    for lx in (-0.78, 0.78):
        for lz in (-0.30, 0.30):
            rod(f"GurneyLeg_{lx:.2f}_{lz:.2f}", (lx, 0.09, lz), (lx, 0.64, lz), 0.024, "steel-brushed", gurney)
            rod(f"GurneyWheel_{lx:.2f}_{lz:.2f}", (lx, 0.045, lz - 0.02), (lx, 0.045, lz + 0.02), 0.045, "rubber-dark", gurney)
    # Rear safety rail only (keeps front StickActor torso & pillow silhouette unobstructed)
    rod("GurneyRearRailTop", (-0.65, 1.04, -0.38), (0.65, 1.04, -0.38), 0.016, "steel-brushed", gurney)
    rod("GurneyRearRailPostL", (-0.52, 0.70, -0.38), (-0.52, 1.04, -0.38), 0.014, "steel-brushed", gurney)
    rod("GurneyRearRailPostR", (0.52, 0.70, -0.38), (0.52, 1.04, -0.38), 0.014, "steel-brushed", gurney)

    # Hospital IV Stand + Drip Bag + Tube near left headboard
    iv = empty("IVStand", (-1.16, 0.0, -0.50), root)
    for k in range(5):
        ang = k * tau / 5
        rod(f"IVBaseArm_{k}", (0.0, 0.05, 0.0), (0.24 * cos(ang), 0.05, 0.24 * sin(ang)), 0.014, "steel-brushed", iv)
    rod("IVPole", (0.0, 0.06, 0.0), (0.0, 2.08, 0.0), 0.018, "steel-brushed", iv)
    rod("IVHookBar", (-0.12, 2.06, 0.0), (0.14, 2.06, 0.0), 0.012, "steel-brushed", iv)
    box("IVBag", (0.12, 1.80, 0.02), (0.12, 0.22, 0.05), "glass-tint", 0.015, iv)
    box("IVBagFluid", (0.12, 1.77, 0.02), (0.095, 0.14, 0.036), "antifreeze-fluid", 0.010, iv)
    pipe_curve("IVLine", [(0.12, 1.68, 0.02), (0.20, 1.38, 0.14), (0.34, 1.12, 0.28), (0.52, 0.96, 0.36)], 0.008, "glass-tint", iv)

    # Overhead surgical lamp arm
    rod("SurgLampStem", (-0.15, 3.85, -0.55), (-0.15, 2.55, -0.05), 0.03, "steel-brushed", root)
    rod("SurgLampHead", (-0.15, 2.55, -0.05), (-0.15, 2.40, 0.02), 0.30, "steel-brushed", root, radius_end=0.14)
    rod("SurgLampFace", (-0.15, 2.40, 0.02), (-0.15, 2.37, 0.03), 0.26, "amber-glow", root)

    # Rolling ECG Monitor Cart positioned cleanly inside right third so ECGScreen never clips
    ecg = empty("ECGMonitor", (0.90, 0.0, -0.58), root)
    ecg.rotation_euler.z = -0.34
    box("ECGCartBase", (0.0, 0.08, 0.0), (0.52, 0.08, 0.48), "truss-metal", 0.015, ecg)
    rod("ECGCartPost", (0.0, 0.12, 0.0), (0.0, 1.28, 0.0), 0.034, "steel-brushed", ecg)
    box("ECGUnitBox", (0.0, 1.50, 0.0), (0.64, 0.48, 0.24), "slate-wall", 0.025, ecg)
    panel("ECGScreen", (0.0, 1.50, 0.126), 0.54, 0.36, M["screen-ecg"], parent=ecg)


def build_bay2b_vitrification():
    """Bay 2B (X=+6.05): Strawberry mush demo, connected 3-stage perfusion circuit & vitrification chamber."""
    root = empty("VitrificationGroup", (6.05, 0.0, -1.15))

    # Stainless laboratory workbench & clean reagent shelf (replaces VITRIFICATION signboard)
    box("BenchTop", (0.0, 0.90, 0.0), (2.55, 0.08, 1.05), "steel-brushed", 0.018, root, repeat=(3, 1))
    box("BenchShelf", (0.0, 0.26, 0.0), (2.38, 0.05, 0.92), "truss-metal", 0.012, root, repeat=(3, 1))
    box("BenchBacksplash", (0.0, 1.42, -0.50), (2.55, 0.96, 0.07), "lab-tile", 0.01, root, repeat=(4, 2))
    box("ReagentShelf", (-0.52, 2.24, -0.44), (1.15, 0.04, 0.26), "steel-brushed", 0.01, root)
    for bi, bx in enumerate((-0.88, -0.54, -0.22)):
        rod(f"ReagentBottle_{bi}", (bx, 2.26, -0.42), (bx, 2.48, -0.42), 0.065, "glass-tint", root, vertices=18)
        rod(f"ReagentCap_{bi}", (bx, 2.48, -0.42), (bx, 2.53, -0.42), 0.035, "crimson" if bi == 0 else "truss-metal", root, vertices=14)
    for lx in (-1.14, 1.14):
        for lz in (-0.42, 0.42):
            rod(f"BenchLeg_{lx:.2f}_{lz:.2f}", (lx, 0.0, lz), (lx, 0.88, lz), 0.032, "steel-brushed", root)

    # Left Bench: Hero Strawberry in dish + radial IceCrystalCluster + sculpted StrawberryMush collapse puddle!
    dish = empty("StrawberryDish", (-0.88, 0.95, 0.10), root)
    rod("DishRim", (0, 0.0, 0), (0, 0.04, 0), 0.27, "steel-brushed", dish, radius_end=0.30, vertices=28)

    berry = empty("StrawberryHero", (-0.88, 0.98, 0.10), root)
    profile = [
        (0.012, 0.015), (0.048, 0.035), (0.085, 0.080), (0.118, 0.140),
        (0.144, 0.205), (0.146, 0.265), (0.122, 0.312), (0.070, 0.338), (0.008, 0.345),
    ]
    bm = bmesh.new()
    segs = 28
    rings = []
    for r_val, y_val in profile:
        rings.append([bm.verts.new(b((r_val * cos(i * tau / segs), y_val, r_val * sin(i * tau / segs)))) for i in range(segs)])
    uv_layer = bm.loops.layers.uv.new()
    for ri in range(len(rings) - 1):
        v0 = ri / (len(rings) - 1)
        v1 = (ri + 1) / (len(rings) - 1)
        for si in range(segs):
            si2 = (si + 1) % segs
            f = bm.faces.new((rings[ri][si], rings[ri][si2], rings[ri + 1][si2], rings[ri + 1][si]))
            f.smooth = True
            u0, u1 = si / segs, (si + 1) / segs
            for lp, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                lp[uv_layer].uv = uv
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    berry_mesh = bpy.data.meshes.new("BerrySculpt")
    bm.to_mesh(berry_mesh)
    bm.free()
    berry_obj = bpy.data.objects.new("BerrySculpt", berry_mesh)
    bpy.context.collection.objects.link(berry_obj)
    finish(berry_obj, "BerryBody", "strawberry-skin", berry)
    for i in range(6):
        a = i * tau / 6
        oval(f"BerryLeaf_{i}", (0.075 * cos(a), 0.342, 0.075 * sin(a)), (0.082, 0.018, 0.036), "leaf-green", berry, yaw=-a)
    rod("BerryStem", (0.0, 0.34, 0.0), (0.015, 0.43, 0.0), 0.016, "leaf-green", berry)

    # 14 radial 3D translucent ice shards erupting outward across varied azimuths & elevations
    crystals = empty("IceCrystalCluster", (-0.88, 1.15, 0.10), root)
    for idx in range(14):
        ang = idx * tau / 14 + 0.14 * (idx % 3)
        r_tip = 0.24 + (idx % 3) * 0.035
        elev = -0.02 + (idx % 4) * 0.085
        rod(
            f"IceShard_{idx}",
            (0.035 * cos(ang), -0.03, 0.035 * sin(ang)),
            (r_tip * cos(ang), elev, r_tip * sin(ang)),
            0.030,
            "glass-tint",
            crystals,
            radius_end=0.002,
            vertices=6,
        )

    # Sculpted glossy collapsed mush puddle resting cleanly on top of dish (y=0.992)
    mush = empty("StrawberryMush", (-0.88, 0.992, 0.10), root)
    mush_blobs = [
        ((0.0, 0.022, 0.0), (0.20, 0.034, 0.19), 0.0),
        ((0.11, 0.018, 0.07), (0.12, 0.024, 0.10), 0.45),
        ((-0.11, 0.019, 0.08), (0.11, 0.026, 0.095), -0.55),
        ((0.08, 0.016, -0.10), (0.10, 0.022, 0.11), -0.30),
        ((-0.09, 0.018, -0.09), (0.12, 0.024, 0.09), 0.70),
    ]
    for mi, (loc, sc, myaw) in enumerate(mush_blobs):
        oval(f"MushLobe_{mi}", loc, sc, "strawberry-mush", mush, yaw=myaw)
    for li in range(5):
        la = li * tau / 5 + 0.35
        oval(f"MushLeaf_{li}", (0.045 + 0.062 * cos(la), 0.050, 0.025 + 0.062 * sin(la)), (0.068, 0.014, 0.030), "leaf-green", mush, yaw=-la)

    def curved_label(name, center, radius, arc_rad, height, mat, parent=None, segs=16):
        bm_l = bmesh.new()
        v_bot, v_top = [], []
        for si in range(segs + 1):
            phi = -0.5 * arc_rad + arc_rad * (si / segs)
            px = radius * sin(phi)
            pz = radius * cos(phi)
            v_bot.append(bm_l.verts.new(b((px, -0.5 * height, pz))))
            v_top.append(bm_l.verts.new(b((px, 0.5 * height, pz))))
        uv_l = bm_l.loops.layers.uv.new()
        for si in range(segs):
            f = bm_l.faces.new((v_bot[si], v_bot[si + 1], v_top[si + 1], v_top[si]))
            f.smooth = True
            u0, u1 = si / segs, (si + 1) / segs
            for lp, uv in zip(f.loops, ((u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0))):
                lp[uv_l].uv = uv
        bmesh.ops.recalc_face_normals(bm_l, faces=bm_l.faces)
        mesh_l = bpy.data.meshes.new(name + "Mesh")
        bm_l.to_mesh(mesh_l)
        bm_l.free()
        obj_l = bpy.data.objects.new(name, mesh_l)
        bpy.context.collection.objects.link(obj_l)
        obj_l.location = b(center)
        return finish(obj_l, name, mat, parent)

    # Center-to-Right Bench: Connected 3-Stage Perfusion & Vitrification Circuit
    cart = empty("PerfusionCart", (0.0, 0.94, 0.04), root)
    box("PerfBase", (0.0, 0.04, 0.0), (0.98, 0.08, 0.56), "truss-metal", 0.015, cart)

    # Stage 1: Blood Drain Reservoir (X=-0.34 inside cart)
    rod("BloodBaseRing", (-0.34, 0.08, 0.04), (-0.34, 0.11, 0.04), 0.125, "truss-metal", cart, vertices=24)
    rod("BloodVesselGlass", (-0.34, 0.08, 0.04), (-0.34, 0.70, 0.04), 0.115, "glass-tint", cart, vertices=24)
    rod("BloodTopCap", (-0.34, 0.70, 0.04), (-0.34, 0.74, 0.04), 0.124, "steel-brushed", cart, vertices=24)
    curved_label("LabelBlood", (-0.34, 0.24, 0.04), 0.117, 1.85, 0.082, P["label-blood-wrap"], cart)
    blood_pivot = empty("BloodFillPivot", (-0.34, 0.10, 0.04), cart)
    rod("BloodFillMesh", (0.0, 0.0, 0.0), (0.0, 0.56, 0.0), 0.096, "blood-fluid", blood_pivot, vertices=24)
    pipe_curve("BloodDrainTube", [(-0.34, 0.08, 0.04), (-0.36, 0.04, -0.06), (-0.36, 0.00, -0.18)], 0.014, "blood-fluid", cart)
    rod("BenchDrainPort", (-0.36, -0.01, -0.18), (-0.36, 0.02, -0.18), 0.045, "brass", cart, vertices=16)

    # Stage 2: Central Peristaltic Roller Pump (X=0.02, Y=0.30, Z=-0.02 inside cart)
    rod("PumpHousing", (0.02, 0.30, -0.08), (0.02, 0.30, 0.02), 0.155, "truss-metal", cart, vertices=28)
    torus("PumpRim", (0.02, 0.30, 0.02), 0.155, 0.016, "steel-brushed", cart, rot=(pi / 2, 0.0, 0.0))
    disc("PumpWindow", (0.02, 0.30, 0.032), 0.142, "glass-tint", cart, vertices=28)
    oval("PumpStatusLED", (0.02, 0.49, -0.01), (0.026, 0.026, 0.026), "crimson", cart)
    rotor = empty("PumpRotor", (0.02, 0.30, 0.022), cart)
    rod("PumpHub", (0.0, 0.0, -0.016), (0.0, 0.0, 0.012), 0.038, "brass", rotor, vertices=16)
    for r_i in range(3):
        ra = r_i * tau / 3
        rod(f"PumpArm_{r_i}", (0.0, 0.0, 0.0), (0.092 * cos(ra), 0.092 * sin(ra), 0.0), 0.012, "steel-brushed", rotor)
        rod(
            f"PumpRoller_{r_i}",
            (0.095 * cos(ra), 0.095 * sin(ra), -0.015),
            (0.095 * cos(ra), 0.095 * sin(ra), 0.015),
            0.022,
            "brass",
            rotor,
            vertices=14,
        )
    pipe_curve(
        "PumpLoopTube",
        [(-0.08, 0.24, 0.01), (-0.09, 0.36, 0.01), (0.02, 0.42, 0.01), (0.12, 0.36, 0.01), (0.12, 0.22, 0.01)],
        0.015,
        "glass-tint",
        cart,
    )

    # Stage 3: Medical Antifreeze Supply Column (X=+0.34 inside cart)
    rod("AntifreezePedestal", (0.34, 0.08, 0.02), (0.34, 0.14, 0.02), 0.125, "truss-metal", cart, vertices=24)
    rod("AntifreezeVesselGlass", (0.34, 0.14, 0.02), (0.34, 0.76, 0.02), 0.115, "glass-tint", cart, vertices=24)
    rod("AntifreezeTopCap", (0.34, 0.76, 0.02), (0.34, 0.80, 0.02), 0.124, "steel-brushed", cart, vertices=24)
    curved_label("LabelAntifreeze", (0.34, 0.30, 0.02), 0.117, 1.85, 0.082, P["label-antifreeze-wrap"], cart)
    af_pivot = empty("AntifreezeFillPivot", (0.34, 0.16, 0.02), cart)
    rod("AntifreezeFillMesh", (0.0, 0.0, 0.0), (0.0, 0.56, 0.0), 0.096, "antifreeze-fluid", af_pivot, vertices=24)

    # Connected Transfer Tubing: Blood -> Pump <- Antifreeze (behind vessel), Pump -> Vitrification Chamber along deck
    pipe_curve(
        "BloodToPumpTube",
        [(-0.34, 0.12, 0.05), (-0.23, 0.15, 0.06), (-0.11, 0.24, 0.04)],
        0.016,
        "blood-fluid",
        cart,
    )
    pipe_curve(
        "AntifreezeToPumpTube",
        [(0.34, 0.16, -0.10), (0.24, 0.32, -0.06), (0.13, 0.36, 0.01)],
        0.016,
        "cyan-glow",
        cart,
    )
    pipe_curve(
        "PumpToChamberTube",
        [(0.12, 0.22, 0.03), (0.26, 0.11, -0.14), (0.56, 0.14, -0.16), (0.76, 0.48, -0.10), (0.84, 0.62, 0.04)],
        0.018,
        "cyan-glow",
        cart,
    )

    # Stage 4: Right Bench Vitrification Glass Chamber + Cryo Cooling Coil Base (X=+0.84 inside root)
    rod("GlassCoreBase", (0.84, 0.94, 0.08), (0.84, 1.04, 0.08), 0.20, "steel-frost", root, vertices=28)
    for cy in (0.96, 1.00):
        torus(f"CryoCoilRing_{cy:.2f}", (0.84, cy, 0.08), 0.205, 0.016, "copper", root)
    rod("VitrifiedChamberGlass", (0.84, 1.04, 0.08), (0.84, 1.56, 0.08), 0.165, "glass-tint", root, vertices=28)
    rod("VitrifiedTopCap", (0.84, 1.56, 0.08), (0.84, 1.62, 0.08), 0.172, "steel-brushed", root, vertices=28)
    vit_pivot = empty("VitrifiedFillPivot", (0.84, 1.05, 0.08), root)
    rod("VitrifiedFillMesh", (0.0, 0.0, 0.0), (0.0, 0.48, 0.0), 0.145, "vitrified-glass", vit_pivot, vertices=28)

    # CryoGauge mounted cleanly on backsplash right above Vitrification Chamber
    gauge = empty("CryoGauge", (0.80, 1.88, -0.44), root)
    rod("GaugeHousing", (0.0, 0.0, -0.04), (0.0, 0.0, 0.02), 0.33, "brass", gauge, vertices=36)
    disc("GaugeDialFace", (0.0, 0.0, 0.026), 0.295, P["gauge-dial"], gauge, vertices=36)
    needle = empty("CryoGaugeNeedle", (0.0, 0.0, 0.036), gauge)
    box("NeedleBlade", (0.0, 0.095, 0.0), (0.022, 0.21, 0.010), "crimson", 0.003, needle)
    rod("NeedleHub", (0.0, 0.0, -0.008), (0.0, 0.0, 0.012), 0.032, "truss-metal", needle, vertices=16)


def build_cutaway_dewar(at):
    """Bay 3 Hero: 10-ft Cutaway Bigfoot Dewar revealing double vacuum walls, LN2 pool, and central neuro column."""
    root = empty("CutawayDewar", at)
    outer_r = 0.94
    inner_r = 0.78
    height = 3.08
    # Cutaway opens across the front face (+Z in Three.js: angle around -pi/2 in XZ plane, i.e., x=r*cos(a), z=-r*sin(a) -> wait: z = +r*sin(a) with +Z front is a=+pi/2)
    # In XZ (Three.js), let x = r*cos(theta), z = r*sin(theta). Front (+Z) is theta = +pi/2.
    # Open window from theta_start = +pi/2 + 0.98 to theta_end = +pi/2 + 2*pi - 0.98 (solid shell spans 248 deg!).
    a0 = pi / 2 + 0.96
    a1 = pi / 2 + tau - 0.96
    segs = 32
    y_bot = 0.28
    y_top = 2.74

    # Closed base skirt (full 360) and top collar (full 360 so steam pours cleanly out the top rim)
    rod("Dewar_Flange", (0, 0.0, 0), (0, 0.07, 0), outer_r + 0.08, "truss-metal", root, vertices=36)
    rod("Dewar_BaseSkirt", (0, 0.07, 0), (0, y_bot, 0), outer_r, "steel-brushed", root, vertices=36)
    rod("Dewar_TopRing", (0, y_top, 0), (0, height - 0.14, 0), outer_r, "steel-frost", root, radius_end=outer_r * 0.89, vertices=36)
    rod("Dewar_TopCollar", (0, height - 0.14, 0), (0, height, 0), outer_r * 0.89, "steel-frost", root, vertices=36)
    torus("Dewar_RimRing", (0, height - 0.01, 0), outer_r * 0.87, 0.036, "brass", root)

    # Custom double-wall cutaway shell (outer brushed steel + inner steel + vacuum-dark cut faces)
    bm = bmesh.new()
    outer_pts = []
    inner_pts = []
    for i in range(segs + 1):
        t = a0 + (a1 - a0) * (i / segs)
        cx, cz = cos(t), sin(t)
        outer_pts.append((outer_r * cx, outer_r * cz))
        inner_pts.append((inner_r * cx, inner_r * cz))

    # Build rings: bottom outer, top outer, top inner, bottom inner
    v_bo = [bm.verts.new(b((x, y_bot, z))) for x, z in outer_pts]
    v_to = [bm.verts.new(b((x, y_top, z))) for x, z in outer_pts]
    v_ti = [bm.verts.new(b((x, y_top, z))) for x, z in inner_pts]
    v_bi = [bm.verts.new(b((x, y_bot, z))) for x, z in inner_pts]

    uv_layer = bm.loops.layers.uv.new()
    faces_outer = []
    faces_inner = []
    faces_caps = []
    for i in range(segs):
        fo = bm.faces.new((v_bo[i], v_bo[i + 1], v_to[i + 1], v_to[i]))
        fo.material_index = 0
        fo.smooth = True
        faces_outer.append((fo, i / segs, (i + 1) / segs))

        fi = bm.faces.new((v_bi[i + 1], v_bi[i], v_ti[i], v_ti[i + 1]))
        fi.material_index = 0
        fi.smooth = True
        faces_inner.append((fi, i / segs, (i + 1) / segs))

        ft = bm.faces.new((v_to[i], v_to[i + 1], v_ti[i + 1], v_ti[i]))
        ft.material_index = 1
        faces_caps.append(ft)

        fb = bm.faces.new((v_bi[i], v_bi[i + 1], v_bo[i + 1], v_bo[i]))
        fb.material_index = 1
        faces_caps.append(fb)

    # Cutaway side end-caps (showing thick double-wall vacuum chamber)
    f_left = bm.faces.new((v_bo[0], v_to[0], v_ti[0], v_bi[0]))
    f_left.material_index = 1
    f_right = bm.faces.new((v_bi[-1], v_ti[-1], v_to[-1], v_bo[-1]))
    f_right.material_index = 1
    faces_caps.extend([f_left, f_right])

    for f, u0, u1 in faces_outer + faces_inner:
        uvs = [(u0 * 3.0, 0.0), (u1 * 3.0, 0.0), (u1 * 3.0, 2.0), (u0 * 3.0, 2.0)]
        for lp, uv in zip(f.loops, uvs):
            lp[uv_layer].uv = uv
    for f in faces_caps:
        for lp, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            lp[uv_layer].uv = uv

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shell_mesh = bpy.data.meshes.new("CutawayShell")
    bm.to_mesh(shell_mesh)
    bm.free()
    shell_obj = bpy.data.objects.new("CutawayShell", shell_mesh)
    bpy.context.collection.objects.link(shell_obj)
    shell_obj.data.materials.append(M["steel-brushed"])
    shell_obj.data.materials.append(M["vacuum-dark"])
    shell_obj.parent = root

    # Exposed metallic MLI foil core & radial spacers along both vertical cut edges (reads visually as vacuum wall with zero text tag)
    for side_tag, ang_cut in (("L", a0 - 0.006), ("R", a1 + 0.006)):
        cx, cz = cos(ang_cut), sin(ang_cut)
        bm_f = bmesh.new()
        r_in_f, r_out_f = inner_r + 0.022, outer_r - 0.022
        vf = [
            bm_f.verts.new(b((r_in_f * cx, y_bot + 0.03, r_in_f * cz))),
            bm_f.verts.new(b((r_out_f * cx, y_bot + 0.03, r_out_f * cz))),
            bm_f.verts.new(b((r_out_f * cx, y_top - 0.03, r_out_f * cz))),
            bm_f.verts.new(b((r_in_f * cx, y_top - 0.03, r_in_f * cz))),
        ]
        f_mli = bm_f.faces.new(vf)
        uv_f = bm_f.loops.layers.uv.new()
        for lp, uv in zip(f_mli.loops, ((0, 0), (1, 0), (1, 6), (0, 6))):
            lp[uv_f].uv = uv
        bmesh.ops.recalc_face_normals(bm_f, faces=bm_f.faces)
        m_mli = bpy.data.meshes.new(f"MLIFoil_{side_tag}")
        bm_f.to_mesh(m_mli)
        bm_f.free()
        o_mli = bpy.data.objects.new(f"MLIFoil_{side_tag}", m_mli)
        bpy.context.collection.objects.link(o_mli)
        o_mli.modifiers.new("Solidify", "SOLIDIFY").thickness = 0.012
        finish(o_mli, f"MLIStrip_{side_tag}", "mli-foil", root)
        for si, sy in enumerate((0.62, 1.18, 1.74, 2.30)):
            rod(
                f"VacSpacer_{side_tag}_{si}",
                ((inner_r + 0.01) * cos(ang_cut - (0.01 if side_tag == "L" else -0.01)), sy, (inner_r + 0.01) * sin(ang_cut - (0.01 if side_tag == "L" else -0.01))),
                ((outer_r - 0.01) * cos(ang_cut - (0.01 if side_tag == "L" else -0.01)), sy, (outer_r - 0.01) * sin(ang_cut - (0.01 if side_tag == "L" else -0.01))),
                0.018,
                "steel-brushed",
                root,
                vertices=12,
            )

    # Interior floor pad + LN2 liquid body (scale.y) + non-stretching simmering LN2SurfaceGroup!
    rod("Dewar_InteriorFloor", (0, y_bot - 0.02, 0), (0, y_bot + 0.04, 0), inner_r - 0.01, "steel-frost", root, vertices=32)
    pool_pivot = empty("LN2Pool", (0, y_bot + 0.04, 0), root)
    rod("LN2PoolBody", (0, 0.0, 0), (0, 1.0, 0), inner_r - 0.032, "ln2-pool", pool_pivot, vertices=40)
    surf_grp = empty("LN2SurfaceGroup", (0, y_bot + 0.04, 0), root)
    disc("LN2SurfaceDisc", (0, 0.0, 0), inner_r - 0.033, "ln2-pool", surf_grp, vertices=40, facing_z=False)
    torus("LN2Meniscus", (0, 0.0, 0), inner_r - 0.044, 0.015, "cyan-glow", surf_grp)

    # Outer patient rack rail (left inner quadrant, X=-0.42, Z=+0.05 relative to tank)
    rack = empty("OuterPatientRack", (-0.42, y_bot + 0.04, 0.06), root)
    rod("RackSpine", (0, 0.0, -0.06), (0, 2.38, -0.06), 0.028, "truss-metal", rack)
    box("RackFootPlate", (0, 2.24, 0.02), (0.42, 0.05, 0.24), "steel-brushed", 0.01, rack)

    # Center Neuro Column (narrow tube down the center of the exact same tank - ZERO plaque!)
    col = empty("CenterNeuroColumn", (0.14, y_bot + 0.04, 0.08), root)
    rod("NeuroColTube", (0, 0.0, 0), (0, 2.50, 0), 0.23, "glass-tint", col, vertices=28)
    rod("NeuroColPole", (0, 0.0, -0.18), (0, 2.52, -0.18), 0.026, "brass", col)
    # Stacked neuro canisters inside the central tube
    for ci, cy in enumerate((0.28, 0.72, 1.96, 2.34)):
        rod(f"NeuroCan_{ci}", (0, cy - 0.15, 0), (0, cy + 0.15, 0), 0.18, "steel-brushed", col, vertices=24)
        torus(f"NeuroCanRing_{ci}", (0, cy + 0.15, 0), 0.182, 0.014, "brass", col)

    # Hero Neuro Canister (raised cleanly above default liquid level, world Y ~ 1.68)
    hero_can = empty("HeroNeuroCanister", (0, 1.36, 0), col)
    rod("HeroCanBody", (0, -0.20, 0), (0, 0.20, 0), 0.195, "steel-brushed", hero_can, vertices=28)
    torus("HeroCanTopRim", (0, 0.20, 0), 0.196, 0.018, "amber-glow", hero_can)
    rod("HeroCanPortNeck", (0, 0.04, 0.13), (0, 0.04, 0.238), 0.132, "truss-metal", hero_can, vertices=28)
    torus("HeroCanPortBezel", (0, 0.04, 0.240), 0.134, 0.018, "brass", hero_can, rot=(pi / 2, 0.0, 0.0))
    # Circular disc viewport flush outside NeuroColTube (r=0.23) mapped to animated StickActor head
    disc("NeuroViewport", (0, 0.04, 0.246), 0.122, M["screen-neuro"], hero_can, vertices=32)


def build_bay3_storage_hall():
    """Bay 3 (X=+10.8): CutawayDewar, UtilityColumn (duplex outlet + breaker + 3-prong plug), RefillManifold & bg dewars."""
    build_cutaway_dewar((10.85, 0.0, -1.55))

    # Realistic floor-to-ceiling Utility Column beside CutawayDewar ("No wires. No plugs. No electricity.")
    col = empty("UnpluggedOutlet", (9.08, 0.0, -1.18))
    box("UtilityColumn", (0.0, 2.30, 0.0), (0.46, 4.60, 0.42), "slate-wall", 0.016, col, repeat=(1, 4))
    box("UtilityColumnSkirt", (0.0, 0.76, 0.0), (0.48, 1.52, 0.44), "lab-tile", 0.012, col, repeat=(1, 2))
    rod("OutletConduitTop", (0.0, 1.50, 0.235), (0.0, 4.60, 0.235), 0.022, "steel-brushed", col)
    rod("OutletConduitMid", (0.0, 1.06, 0.235), (0.0, 1.26, 0.235), 0.018, "steel-brushed", col)

    # Industrial duplex electrical outlet box (brushed stainless NEMA 5-15 plate, zero cartoon signage)
    box("OutletBox", (0.0, 0.90, 0.235), (0.22, 0.30, 0.05), "steel-brushed", 0.008, col)
    panel("OutletPlate", (0.0, 0.90, 0.262), 0.195, 0.265, P["outlet-duplex"], parent=col)

    # Industrial disconnect / breaker box above outlet with animated mechanical toggle switch
    box("BreakerBox", (0.0, 1.38, 0.24), (0.20, 0.26, 0.065), "truss-metal", 0.008, col)
    panel("BreakerPlate", (0.0, 1.38, 0.275), 0.165, 0.220, P["breaker-plate"], parent=col)
    oval("BreakerLED", (0.058, 1.472, 0.276), (0.012, 0.012, 0.008), "amber-glow", col)
    br_pivot = empty("BreakerTogglePivot", (0.0, 1.38, 0.276), col)
    rod("BreakerLeverArm", (0.0, 0.0, 0.0), (0.0, 0.065, 0.042), 0.012, "steel-brushed", br_pivot)
    box("BreakerLeverTip", (0.0, 0.068, 0.045), (0.044, 0.026, 0.024), "crimson", 0.005, br_pivot)

    # Wall cleat, coiled heavy black power cable & dangling 3-prong industrial plug right beside outlet
    rod("CordPeg", (0.21, 1.06, 0.10), (0.31, 1.06, 0.21), 0.016, "steel-brushed", col)
    pipe_curve(
        "UnpluggedCord",
        [(-0.20, 0.02, 0.06), (0.26, 0.28, 0.12), (0.31, 0.65, 0.18), (0.28, 1.05, 0.20), (0.25, 0.88, 0.23)],
        0.016,
        "rubber-dark",
        col,
    )
    plug = empty("DanglingPlug", (0.25, 0.88, 0.23), col)
    rod("PlugStrain", (0.0, 0.0, 0.0), (0.0, -0.045, 0.0), 0.022, "rubber-dark", plug)
    box("PlugBody", (0.0, -0.085, 0.0), (0.074, 0.088, 0.062), "rubber-dark", 0.010, plug)
    box("PlugProngL", (-0.016, -0.148, 0.014), (0.006, 0.046, 0.016), "brass", 0.002, plug)
    box("PlugProngR", (0.016, -0.148, 0.014), (0.006, 0.046, 0.016), "brass", 0.002, plug)
    rod("PlugGroundPin", (0.0, -0.128, -0.015), (0.0, -0.176, -0.015), 0.007, "brass", plug, vertices=12)

    # LN2 Refill Manifold & Valve Wheel (right of CutawayDewar, X=+12.55)
    manifold = empty("RefillManifold", (12.52, 0.0, -1.30))
    rod("SupplyTankBody", (0, 0.0, 0), (0, 2.35, 0), 0.42, "steel-frost", manifold, vertices=28)
    rod("SupplyTankDome", (0, 2.35, 0), (0, 2.62, 0), 0.42, "steel-brushed", manifold, radius_end=0.14, vertices=28)
    rod("SupplyPipeUp", (-0.36, 1.48, 0.12), (-0.36, 2.75, 0.08), 0.045, "copper", manifold)
    # Frosted flexible transfer hose arching cleanly into top rim of CutawayDewar
    pipe_curve(
        "RefillHose",
        [(12.16, 2.75, -1.22), (11.88, 3.28, -1.28), (11.35, 3.30, -1.42), (10.95, 3.04, -1.50)],
        0.048,
        "steel-frost",
    )
    # Rotating crimson handwheel pivot (LabTech reaches & turns this in Three.js)
    wheel = empty("RefillValveWheel", (12.10, 1.48, -1.02))
    rod("ValveStem", (0.0, 0.0, -0.14), (0.0, 0.0, 0.0), 0.024, "brass", wheel)
    torus("ValveRim", (0.0, 0.0, 0.0), 0.15, 0.022, "crimson", wheel, rot=(pi / 2, 0.0, 0.0))
    rod("ValveSpokeA", (-0.14, 0.0, 0.0), (0.14, 0.0, 0.0), 0.012, "crimson", wheel)
    rod("ValveSpokeB", (0.0, -0.14, 0.0), (0.0, 0.14, 0.0), 0.012, "crimson", wheel)

    # Background Stainless Dewars for deep hall perspective
    build_dewar_exterior("BgDewar_Left", (8.75, 0.0, -2.75), radius=0.68, height=2.95, frost_top=True, add_dial=False)
    build_dewar_exterior("BgDewar_Mid", (11.75, 0.0, -2.85), radius=0.72, height=3.02, frost_top=True, add_dial=False)
    build_dewar_exterior("BgDewar_Right", (13.65, 0.0, -2.50), radius=0.74, height=3.00, frost_top=True, add_dial=False)


def add_area_light(name, at, target, color, energy, size):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = b(at)
    obj.rotation_euler = (Vector(b(target)) - obj.location).to_track_quat("-Z", "Y").to_euler()
    return obj


def setup_eevee_previews():
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 360
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    world = bpy.data.worlds.new("CryoWorld")
    world.use_nodes = True
    bg = next(node for node in world.node_tree.nodes if node.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.08, 0.12, 0.19, 1.0)
    bg.inputs["Strength"].default_value = 0.45
    scene.world = world
    scene.view_settings.view_transform = "AgX"

    add_area_light("CoolKey_Bay1", (-5.0, 3.8, 2.2), (-5.35, 1.0, -1.2), (0.68, 0.88, 1.0), 650, 3.5)
    add_area_light("CoolKey_Hook", (-1.5, 3.9, 2.6), (-1.2, 1.4, -1.2), (0.72, 0.90, 1.0), 720, 4.0)
    add_area_light("WarmKey_Standby", (2.6, 3.6, 1.8), (2.75, 1.0, -1.1), (1.0, 0.86, 0.68), 680, 3.4)
    add_area_light("CoolKey_Vitrify", (6.0, 3.6, 2.0), (6.05, 1.2, -1.1), (0.78, 0.94, 1.0), 700, 3.6)
    add_area_light("CoolKey_Hall", (10.8, 4.0, 2.8), (10.85, 1.5, -1.5), (0.70, 0.92, 1.0), 920, 4.5)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.sensor_fit = "VERTICAL"
    cam_data.type = "PERSP"
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    views = [
        ("bay1", (-5.35, 1.48, 2.15), (-5.35, 0.80, -1.20), 44),
        ("hook-dewar", (-1.55, 1.65, 3.35), (-1.25, 1.52, -1.35), 47),
        ("standby", (2.54, 1.62, 2.52), (2.70, 1.04, -1.26), 45),
        ("strawberry", (5.15, 1.48, 0.42), (5.17, 1.06, -1.04), 40),
        ("vitrification", (6.05, 1.50, 1.08), (6.08, 1.22, -1.10), 43),
        ("outlet", (9.22, 1.24, 0.32), (9.14, 1.12, -0.96), 40),
        ("cutaway", (10.75, 1.68, 3.25), (10.82, 1.52, -1.50), 47),
        ("neuro-closeup", (10.98, 1.74, 0.14), (10.99, 1.70, -1.26), 38),
    ]
    for tag, pos, look, fov in views:
        cam_data.angle_y = fov * pi / 180.0
        cam_obj.location = b(pos)
        cam_obj.rotation_euler = (Vector(b(look)) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(OUT / f"eevee-{tag}.png")
        bpy.ops.render.render(write_still=True)


def main():
    clear_scene()
    global M, P
    M, P = make_materials()
    build_shell()
    build_bay1_scifi_pod()
    build_bay1_to_2_hook_dewar()
    build_bay2a_standby()
    build_bay2b_vitrification()
    build_bay3_storage_hall()

    if PREVIEW:
        setup_eevee_previews()

    bpy.ops.export_scene.gltf(
        filepath=str(ASSETS / "facility.glb"),
        export_format="GLB",
        use_active_scene=True,
        export_cameras=False,
        export_lights=False,
        export_apply=True,
        export_animations=False,
    )
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "cryo-facility.blend"))
    print("Exported facility.glb and saved cryo-facility.blend")


if __name__ == "__main__":
    main()
