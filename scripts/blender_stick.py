"""Reusable 360-turning 2.5D-in-3D stickman rig for Blender 5.3 EEVEE.

Characters pair a squashed 3D head sphere, curved 2D expression atlas patch,
3D pill torso with seamless 360-wrap outfits, 3D hair/hats/glasses, inverted-hull
dark ink outlines (shadow-ray transparent), and NURBS-hook tubular ink limbs so
they can rotate 360 degrees, sit behind glass, and catch real EEVEE light pools.
"""

from __future__ import annotations

import hashlib
import json
import math
import subprocess
from pathlib import Path
from typing import Any, Sequence

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parents[1]
STICK_TEX_DIR = REPO_ROOT / "assets" / "blender_stick"
TEX_GEN_SCRIPT = REPO_ROOT / "scripts" / "blender_stick_textures.py"
VENV_PYTHON = REPO_ROOT / ".venv" / "bin" / "python"

INK_HEX = "#1b1724"

EXPR_ALIASES = {
    "smirk": "smug",
    "happy": "happy_closed",
    "laugh": "talk_open",
    "nervous": "worried",
    "pained": "squint",
    "stern": "angry",
    "determined": "angry",
    "grin": "smile",
    "dazed": "awkward",
    "whisper": "talk_mid",
    "unhinged": "shock",
}


def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(h: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    s = h.strip().lstrip("#")
    if len(s) == 3:
        s = "".join(ch * 2 for ch in s)
    r, g, b = int(s[0:2], 16) / 255.0, int(s[2:4], 16) / 255.0, int(s[4:6], 16) / 255.0
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), alpha)


def _outfit_filename(style: str, primary: str, secondary: str, accent: str, label: str) -> str:
    key = f"{style.lower()}|{primary.lower()}|{secondary.lower()}|{accent.lower()}|{label}"
    digest = hashlib.md5(key.encode("utf-8")).hexdigest()[:8]
    return f"outfit_{style.lower()}_{digest}.png"


def _ensure_textures(style: str, primary: str, secondary: str, accent: str, label: str) -> tuple[Path, dict[str, Any], Path]:
    STICK_TEX_DIR.mkdir(parents=True, exist_ok=True)
    atlas_path = STICK_TEX_DIR / "faces_atlas.png"
    manifest_path = STICK_TEX_DIR / "faces_atlas.json"
    outfit_path = STICK_TEX_DIR / _outfit_filename(style, primary, secondary, accent, label)

    py_bin = str(VENV_PYTHON if VENV_PYTHON.exists() else "python3")
    if not atlas_path.exists() or not manifest_path.exists():
        subprocess.run([py_bin, str(TEX_GEN_SCRIPT), "--out-dir", str(STICK_TEX_DIR)], check=True)
    if not outfit_path.exists():
        spec = f"{style}:{primary}:{secondary}:{accent}:{label}"
        subprocess.run(
            [py_bin, str(TEX_GEN_SCRIPT), "--out-dir", str(STICK_TEX_DIR), "--atlas-only", "--outfit", spec],
            check=True,
        )
        # Re-run without --atlas-only only for this outfit if needed
        if not outfit_path.exists():
            subprocess.run(
                [py_bin, str(TEX_GEN_SCRIPT), "--out-dir", str(STICK_TEX_DIR), "--outfit", spec],
                check=True,
            )

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    return atlas_path, manifest, outfit_path


def _ensure_collection(name: str, parent: bpy.types.Collection | None = None) -> bpy.types.Collection:
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        target_parent = parent or bpy.context.scene.collection
        target_parent.children.link(col)
    return col


def _link_obj(obj: bpy.types.Object, collection: bpy.types.Collection) -> bpy.types.Object:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)
    return obj


def _set_smooth(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def _get_or_create_outline_mat() -> bpy.types.Material:
    name = "StickInkOutline"
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    if hasattr(mat, "use_backface_culling_shadow"):
        mat.use_backface_culling_shadow = True
    if hasattr(mat, "use_backface_culling_lightprobe_volume"):
        mat.use_backface_culling_lightprobe_volume = True

    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    emis = nt.nodes.new("ShaderNodeEmission")
    emis.inputs["Color"].default_value = hex_to_linear_rgba(INK_HEX)
    emis.inputs["Strength"].default_value = 1.0
    trans = nt.nodes.new("ShaderNodeBsdfTransparent")

    lp = nt.nodes.new("ShaderNodeLightPath")
    m1 = nt.nodes.new("ShaderNodeMath")
    m1.operation = "MAXIMUM"
    m2 = nt.nodes.new("ShaderNodeMath")
    m2.operation = "MAXIMUM"

    nt.links.new(lp.outputs["Is Shadow Ray"], m1.inputs[0])
    nt.links.new(lp.outputs["Is Diffuse Ray"], m1.inputs[1])
    nt.links.new(m1.outputs["Value"], m2.inputs[0])
    nt.links.new(lp.outputs["Is Glossy Ray"], m2.inputs[1])
    nt.links.new(m2.outputs["Value"], mix.inputs["Fac"])
    nt.links.new(emis.outputs["Emission"], mix.inputs[1])
    nt.links.new(trans.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return mat


def _get_or_create_limb_mat() -> bpy.types.Material:
    name = "StickInkLimb"
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(INK_HEX)
    bsdf.inputs["Roughness"].default_value = 0.58
    return mat


def _make_stylized_toon_mat(
    name: str,
    *,
    base_rgba: tuple[float, float, float, float] | None = None,
    image_path: Path | None = None,
    shadow_floor: float = 0.72,
    shadow_tint: tuple[float, float, float, float] = (0.80, 0.84, 0.96, 1.0),
    lit_gain: float = 1.15,
    light_color_influence: float = 0.35,
    roughness: float = 0.38,
    glossy_mix: float = 0.08,
) -> bpy.types.Material:
    """Create a bright EEVEE stylized material that resists muddy darkness while catching real light color."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    # Probe scene light & cast shadows cleanly via Diffuse BSDF -> ShaderToRGB
    probe_diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    probe_diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    nt.links.new(probe_diff.outputs["BSDF"], s2rgb.inputs["Shader"])

    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(s2rgb.outputs["Color"], bw.inputs["Color"])

    # Soft smoothstep factor from scene illumination (0 in shadow, 1 in lit region)
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.interpolation_type = "SMOOTHSTEP"
    mr.clamp = True
    mr.inputs["From Min"].default_value = 0.03
    mr.inputs["From Max"].default_value = 0.55
    mr.inputs["To Min"].default_value = 0.0
    mr.inputs["To Max"].default_value = 1.0
    nt.links.new(bw.outputs["Val"], mr.inputs["Value"])

    # Compute lit color tint: blend neutral bright white toward actual scene light color
    # Clamp scene light tint gently so dim rooms stay crisp while warm lamps glow warm gold
    lit_scale = nt.nodes.new("ShaderNodeVectorMath")
    lit_scale.operation = "SCALE"
    lit_scale.inputs["Scale"].default_value = 1.45
    nt.links.new(s2rgb.outputs["Color"], lit_scale.inputs[0])

    # Add a neutral floor so color tint never goes black
    lit_lift = nt.nodes.new("ShaderNodeMix")
    lit_lift.data_type = "RGBA"
    lit_lift.inputs["Factor"].default_value = light_color_influence
    lit_lift.inputs["A"].default_value = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(lit_scale.outputs["Vector"], lit_lift.inputs["B"])

    # Blend between cool shadow floor and lit tint
    shad_col = (
        shadow_tint[0] * shadow_floor,
        shadow_tint[1] * shadow_floor,
        shadow_tint[2] * shadow_floor,
        1.0,
    )
    shade_mix = nt.nodes.new("ShaderNodeMix")
    shade_mix.data_type = "RGBA"
    nt.links.new(mr.outputs["Result"], shade_mix.inputs["Factor"])
    shade_mix.inputs["A"].default_value = shad_col
    nt.links.new(lit_lift.outputs["Result"], shade_mix.inputs["B"])

    # Base albedo source
    albedo_mul = nt.nodes.new("ShaderNodeMix")
    albedo_mul.data_type = "RGBA"
    albedo_mul.blend_type = "MULTIPLY"
    albedo_mul.inputs["Factor"].default_value = 1.0
    if image_path is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(image_path), check_existing=True)
        tex.image.colorspace_settings.name = "sRGB"
        tex.extension = "REPEAT"
        nt.links.new(tex.outputs["Color"], albedo_mul.inputs["A"])
    else:
        albedo_mul.inputs["A"].default_value = base_rgba or (0.985, 0.980, 0.975, 1.0)
    nt.links.new(shade_mix.outputs["Result"], albedo_mul.inputs["B"])

    emis = nt.nodes.new("ShaderNodeEmission")
    emis.inputs["Strength"].default_value = lit_gain
    nt.links.new(albedo_mul.outputs["Result"], emis.inputs["Color"])

    if glossy_mix > 0.0:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Roughness"].default_value = roughness
        nt.links.new(albedo_mul.outputs["Result"], bsdf.inputs["Base Color"])
        mix_sh = nt.nodes.new("ShaderNodeMixShader")
        mix_sh.inputs["Fac"].default_value = glossy_mix
        nt.links.new(emis.outputs["Emission"], mix_sh.inputs[1])
        nt.links.new(bsdf.outputs["BSDF"], mix_sh.inputs[2])
        nt.links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
    else:
        nt.links.new(emis.outputs["Emission"], out.inputs["Surface"])

    return mat


def _make_face_patch_mat(name: str, atlas_path: Path) -> tuple[bpy.types.Material, bpy.types.Node]:
    """Create the curved 2D expression overlay material with Mapping.Location tile switching."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    if hasattr(mat, "use_backface_culling_shadow"):
        mat.use_backface_culling_shadow = True

    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")

    uv = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.vector_type = "POINT"
    mapping.inputs["Location"].default_value = (0.0, 0.75, 0.0)
    nt.links.new(uv.outputs["UV"], mapping.inputs["Vector"])

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(atlas_path), check_existing=True)
    tex.image.colorspace_settings.name = "sRGB"
    tex.extension = "CLIP"
    nt.links.new(mapping.outputs["Vector"], tex.inputs["Vector"])

    # Light-matched emission so white sclera/teeth match the pure-white head surface
    probe_diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    probe_diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    nt.links.new(probe_diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(s2rgb.outputs["Color"], bw.inputs["Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.interpolation_type = "SMOOTHSTEP"
    mr.clamp = True
    mr.inputs["From Min"].default_value = 0.03
    mr.inputs["From Max"].default_value = 0.55
    mr.inputs["To Min"].default_value = 0.0
    mr.inputs["To Max"].default_value = 1.0
    nt.links.new(bw.outputs["Val"], mr.inputs["Value"])

    shade_mix = nt.nodes.new("ShaderNodeMix")
    shade_mix.data_type = "RGBA"
    shade_mix.inputs["A"].default_value = (0.72, 0.75, 0.85, 1.0)
    shade_mix.inputs["B"].default_value = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(mr.outputs["Result"], shade_mix.inputs["Factor"])

    tint_mul = nt.nodes.new("ShaderNodeMix")
    tint_mul.data_type = "RGBA"
    tint_mul.blend_type = "MULTIPLY"
    tint_mul.inputs["Factor"].default_value = 1.0
    nt.links.new(tex.outputs["Color"], tint_mul.inputs["A"])
    nt.links.new(shade_mix.outputs["Result"], tint_mul.inputs["B"])

    emis = nt.nodes.new("ShaderNodeEmission")
    emis.inputs["Strength"].default_value = 1.18
    nt.links.new(tint_mul.outputs["Result"], emis.inputs["Color"])

    trans = nt.nodes.new("ShaderNodeBsdfTransparent")
    lp = nt.nodes.new("ShaderNodeLightPath")
    not_shadow = nt.nodes.new("ShaderNodeMath")
    not_shadow.operation = "SUBTRACT"
    not_shadow.inputs[0].default_value = 1.0
    nt.links.new(lp.outputs["Is Shadow Ray"], not_shadow.inputs[1])

    alpha_mul = nt.nodes.new("ShaderNodeMath")
    alpha_mul.operation = "MULTIPLY"
    nt.links.new(tex.outputs["Alpha"], alpha_mul.inputs[0])
    nt.links.new(not_shadow.outputs["Value"], alpha_mul.inputs[1])

    mix_sh = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(alpha_mul.outputs["Value"], mix_sh.inputs["Fac"])
    nt.links.new(trans.outputs["BSDF"], mix_sh.inputs[1])
    nt.links.new(emis.outputs["Emission"], mix_sh.inputs[2])
    nt.links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])

    return mat, mapping


def _add_solidify_outline(obj: bpy.types.Object, outline_mat: bpy.types.Material, thickness: float) -> None:
    if len(obj.data.materials) == 1:
        obj.data.materials.append(outline_mat)
    mod = obj.modifiers.new("InkOutline", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = 1


def _build_head_mesh(name: str, rx: float, ry: float, rz: float, col: bpy.types.Collection) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0)
    for v in bm.verts:
        v.co.x *= rx
        v.co.y *= ry
        v.co.z *= rz
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    _link_obj(obj, col)
    _set_smooth(obj)
    return obj


def _build_face_patch_mesh(
    name: str,
    rx: float,
    ry: float,
    rz: float,
    offset: float,
    col: bpy.types.Collection,
) -> bpy.types.Object:
    """Build a curved front spherical cap facing -Y, mapped to UV [0, 0.25] x [0, 0.25]."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    nu, nv = 16, 16
    az_max = math.radians(46.0)
    el_max = math.radians(40.0)
    grid: list[list[bmesh.types.BMVert]] = []

    for j in range(nv + 1):
        vf = j / nv
        phi = -el_max + 2.0 * el_max * vf
        row_v: list[bmesh.types.BMVert] = []
        for i in range(nu + 1):
            uf = i / nu
            theta = -az_max + 2.0 * az_max * uf
            nx = math.sin(theta) * math.cos(phi)
            ny = -math.cos(theta) * math.cos(phi)
            nz = math.sin(phi)
            co = Vector((rx * nx, ry * ny, rz * nz))
            nrm = Vector((nx / rx, ny / ry, nz / rz)).normalized()
            v = bm.verts.new(co + nrm * offset)
            row_v.append(v)
        grid.append(row_v)

    for j in range(nv):
        for i in range(nu):
            v00 = grid[j][i]
            v10 = grid[j][i + 1]
            v11 = grid[j + 1][i + 1]
            v01 = grid[j + 1][i]
            f = bm.faces.new((v00, v10, v11, v01))
            uvs = [
                (0.002 + 0.246 * (i / nu), 0.002 + 0.246 * (j / nv)),
                (0.002 + 0.246 * ((i + 1) / nu), 0.002 + 0.246 * (j / nv)),
                (0.002 + 0.246 * ((i + 1) / nu), 0.002 + 0.246 * ((j + 1) / nv)),
                (0.002 + 0.246 * (i / nu), 0.002 + 0.246 * ((j + 1) / nv)),
            ]
            for loop, uv_co in zip(f.loops, uvs):
                loop[uv_layer].uv = uv_co

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    _link_obj(obj, col)
    _set_smooth(obj)
    return obj


def _build_torso_mesh(
    name: str,
    rx: float,
    ry: float,
    height: float,
    col: bpy.types.Collection,
) -> bpy.types.Object:
    """Build an elliptical capsule bean torso from z=0 to z=height with seamless cylindrical UVs (front at -Y, u=0.5)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    n_seg = 36
    cap_h = min(height * 0.30, max(rx, ry) * 0.85)
    rings_spec: list[tuple[float, float]] = []
    # Bottom dome (excluding bottom pole)
    n_cap = 6
    for k in range(1, n_cap):
        a = -math.pi * 0.5 + (k / n_cap) * (math.pi * 0.5)
        rings_spec.append((cap_h * (1.0 + math.sin(a)), math.cos(a)))
    # Cylindrical middle rings
    n_mid = 6
    mid_h = height - 2.0 * cap_h
    for k in range(n_mid + 1):
        rings_spec.append((cap_h + (k / n_mid) * mid_h, 1.0))
    # Top dome (excluding top pole)
    for k in range(1, n_cap):
        a = (k / n_cap) * (math.pi * 0.5)
        rings_spec.append((height - cap_h + cap_h * math.sin(a), math.cos(a)))

    bot_pole = bm.verts.new((0.0, 0.0, 0.0))
    top_pole = bm.verts.new((0.0, 0.0, height))

    rings: list[list[bmesh.types.BMVert]] = []
    for z_val, r_mul in rings_spec:
        ring: list[bmesh.types.BMVert] = []
        for i in range(n_seg):
            ang = -math.pi + (2.0 * math.pi * i) / n_seg  # ang=0 at -Y when x=sin(ang), y=-cos(ang)
            x = rx * r_mul * math.sin(ang)
            y = -ry * r_mul * math.cos(ang)
            ring.append(bm.verts.new((x, y, z_val)))
        rings.append(ring)

    def assign_cyl_uv(face: bmesh.types.BMFace) -> None:
        raw_us: list[float] = []
        raw_vs: list[float] = []
        for loop in face.loops:
            co = loop.vert.co
            # Front is -Y -> ang=0 -> u=0.5
            ang = math.atan2(co.x, -co.y) if (abs(co.x) > 1e-6 or abs(co.y) > 1e-6) else 0.0
            u = 0.5 + ang / (2.0 * math.pi)
            v = max(0.0, min(1.0, co.z / height))
            raw_us.append(u)
            raw_vs.append(v)
        # Prevent seam wrapping across back center (u=0 / u=1)
        if max(raw_us) - min(raw_us) > 0.5:
            raw_us = [u + 1.0 if u < 0.5 else u for u in raw_us]
        for loop, u, v in zip(face.loops, raw_us, raw_vs):
            loop[uv_layer].uv = (u, v)

    # Bottom cap fan (outward normal pointing -Z)
    first_ring = rings[0]
    for i in range(n_seg):
        v1 = first_ring[i]
        v2 = first_ring[(i + 1) % n_seg]
        f = bm.faces.new((bot_pole, v2, v1))
        assign_cyl_uv(f)

    # Side quads
    for r_idx in range(len(rings) - 1):
        r0 = rings[r_idx]
        r1 = rings[r_idx + 1]
        for i in range(n_seg):
            ni = (i + 1) % n_seg
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            assign_cyl_uv(f)

    # Top cap fan
    last_ring = rings[-1]
    for i in range(n_seg):
        v1 = last_ring[i]
        v2 = last_ring[(i + 1) % n_seg]
        f = bm.faces.new((top_pole, v1, v2))
        assign_cyl_uv(f)

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    _link_obj(obj, col)
    _set_smooth(obj)
    return obj


def _build_hair_cap(
    name: str,
    rx: float,
    ry: float,
    rz: float,
    style: str,
    hair_color: str,
    clip_color: str | None,
    head_pivot: bpy.types.Object,
    col: bpy.types.Collection,
    outline_mat: bpy.types.Material,
    scale: float,
) -> list[bpy.types.Object]:
    created: list[bpy.types.Object] = []
    if style == "none":
        return created

    hair_mat = _make_stylized_toon_mat(
        f"{name}_HairMat",
        base_rgba=hex_to_linear_rgba(hair_color),
        shadow_floor=0.68,
        lit_gain=1.08,
        glossy_mix=0.0,
        roughness=0.50,
    )

    # Build a smooth parametric lat/long hair dome with a clean rolled hairline rim (zero sawtooth jaggies)
    mesh = bpy.data.meshes.new(f"{name}_HairCap")
    bm = bmesh.new()
    n_theta = 48
    n_phi = 16
    phi_front = math.radians(31.0 if style in ("bun", "parted", "bob") else 24.0)
    phi_back = math.radians(-40.0 if style == "bob" else -24.0)
    phi_top = math.pi * 0.5 - 0.045

    def phi_min_at(theta: float) -> float:
        # theta=0 is front (-Y), theta=pi is back (+Y)
        back_mix = 0.5 * (1.0 - math.cos(theta))
        p_min = phi_front * (1.0 - back_mix) + phi_back * back_mix
        if style in ("parted", "bun"):
            # Subtle smooth hairline dip near front-right part
            d_th = math.atan2(math.sin(theta - 0.45), math.cos(theta - 0.45))
            p_min -= 0.08 * math.exp(-(d_th * d_th) / 0.14) * max(0.0, math.cos(theta))
        return p_min

    rings: list[list[bmesh.types.BMVert]] = []
    for j in range(n_phi):
        t_phi = j / float(n_phi - 1)
        shell = 1.018 if j == 0 else (1.028 if j == 1 else 1.032)
        ring: list[bmesh.types.BMVert] = []
        for i in range(n_theta):
            theta = (2.0 * math.pi * i) / n_theta
            p0 = phi_min_at(theta)
            phi = p0 + (phi_top - p0) * t_phi
            nx = math.sin(theta) * math.cos(phi)
            ny = -math.cos(theta) * math.cos(phi)
            nz = math.sin(phi)
            ring.append(bm.verts.new((rx * shell * nx, ry * shell * ny, rz * shell * nz)))
        rings.append(ring)

    # Inner rim ring tucked slightly inside head so the bottom hairline forms a closed bevel (zero bright crease)
    ring_in: list[bmesh.types.BMVert] = []
    for i in range(n_theta):
        theta = (2.0 * math.pi * i) / n_theta
        p0 = phi_min_at(theta)
        nx = math.sin(theta) * math.cos(p0)
        ny = -math.cos(theta) * math.cos(p0)
        nz = math.sin(p0)
        ring_in.append(bm.verts.new((rx * 0.990 * nx, ry * 0.990 * ny, rz * 0.990 * nz)))

    top_pole = bm.verts.new((0.0, 0.0, rz * 1.032))
    for i in range(n_theta):
        ni = (i + 1) % n_theta
        bm.faces.new((ring_in[i], ring_in[ni], rings[0][ni], rings[0][i]))
    for j in range(n_phi - 1):
        r0 = rings[j]
        r1 = rings[j + 1]
        for i in range(n_theta):
            ni = (i + 1) % n_theta
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    top_ring = rings[-1]
    for i in range(n_theta):
        ni = (i + 1) % n_theta
        bm.faces.new((top_ring[i], top_ring[ni], top_pole))

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    cap_obj = bpy.data.objects.new(f"{name}_HairCap", mesh)
    _link_obj(cap_obj, col)
    _set_smooth(cap_obj)
    cap_obj.data.materials.append(hair_mat)
    _add_solidify_outline(cap_obj, outline_mat, 0.013 * scale)
    cap_obj.parent = head_pivot
    created.append(cap_obj)

    # Twin graphic 2D hair-crown highlight arcs (flat translucent sheen, zero shadow cast)
    gloss_mat = bpy.data.materials.new(f"{name}_HairGlossMat")
    gloss_mat.use_nodes = True
    gloss_mat.use_backface_culling = True
    if hasattr(gloss_mat, "use_backface_culling_shadow"):
        gloss_mat.use_backface_culling_shadow = True
    gnt = gloss_mat.node_tree
    gnt.nodes.clear()
    g_out = gnt.nodes.new("ShaderNodeOutputMaterial")
    g_mix = gnt.nodes.new("ShaderNodeMixShader")
    g_trans = gnt.nodes.new("ShaderNodeBsdfTransparent")
    g_emis = gnt.nodes.new("ShaderNodeEmission")
    g_emis.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    g_emis.inputs["Strength"].default_value = 1.15
    g_lp = gnt.nodes.new("ShaderNodeLightPath")
    g_not = gnt.nodes.new("ShaderNodeMath")
    g_not.operation = "SUBTRACT"
    g_not.inputs[0].default_value = 1.0
    gnt.links.new(g_lp.outputs["Is Shadow Ray"], g_not.inputs[1])
    g_fac = gnt.nodes.new("ShaderNodeMath")
    g_fac.operation = "MULTIPLY"
    g_fac.inputs[1].default_value = 0.40
    gnt.links.new(g_not.outputs["Value"], g_fac.inputs[0])
    gnt.links.new(g_fac.outputs["Value"], g_mix.inputs["Fac"])
    gnt.links.new(g_trans.outputs["BSDF"], g_mix.inputs[1])
    gnt.links.new(g_emis.outputs["Emission"], g_mix.inputs[2])
    gnt.links.new(g_mix.outputs["Shader"], g_out.inputs["Surface"])

    gl_mesh = bpy.data.meshes.new(f"{name}_HairGloss")
    bm_g = bmesh.new()
    for phi_lo_d, phi_hi_d, th_a_d, th_b_d in (
        (46.0, 50.0, -48.0, 16.0),
        (55.0, 58.2, -38.0, 8.0),
    ):
        n_arc = 14
        r_lo: list[bmesh.types.BMVert] = []
        r_hi: list[bmesh.types.BMVert] = []
        for i in range(n_arc + 1):
            t_a = i / float(n_arc)
            th = math.radians(th_a_d + (th_b_d - th_a_d) * t_a)
            taper = math.sin(math.pi * t_a) ** 0.55
            p_mid = math.radians(0.5 * (phi_lo_d + phi_hi_d))
            p_hw = math.radians(0.5 * (phi_hi_d - phi_lo_d)) * max(0.15, taper)
            for p_val, bucket in ((p_mid - p_hw, r_lo), (p_mid + p_hw, r_hi)):
                nx = math.sin(th) * math.cos(p_val)
                ny = -math.cos(th) * math.cos(p_val)
                nz = math.sin(p_val)
                bucket.append(bm_g.verts.new((rx * 1.036 * nx, ry * 1.036 * ny, rz * 1.036 * nz)))
        for i in range(n_arc):
            bm_g.faces.new((r_lo[i], r_lo[i + 1], r_hi[i + 1], r_hi[i]))
    bm_g.normal_update()
    bm_g.to_mesh(gl_mesh)
    bm_g.free()
    gl_obj = bpy.data.objects.new(f"{name}_HairGloss", gl_mesh)
    _link_obj(gl_obj, col)
    _set_smooth(gl_obj)
    gl_obj.data.materials.append(gloss_mat)
    gl_obj.visible_shadow = False
    gl_obj.parent = head_pivot
    created.append(gl_obj)

    if style == "bun":
        # 3D bun perched at top-rear crown (visible in front silhouette AND in full 360 back views!)
        b_mesh = bpy.data.meshes.new(f"{name}_HairBun")
        bm_b = bmesh.new()
        bmesh.ops.create_icosphere(bm_b, subdivisions=3, radius=1.0)
        for v in bm_b.verts:
            v.co.x *= 0.072 * scale
            v.co.y *= 0.068 * scale
            v.co.z *= 0.062 * scale
        bm_b.normal_update()
        bm_b.to_mesh(b_mesh)
        bm_b.free()
        bun = bpy.data.objects.new(f"{name}_HairBun", b_mesh)
        _link_obj(bun, col)
        _set_smooth(bun)
        bun.data.materials.append(hair_mat)
        _add_solidify_outline(bun, outline_mat, 0.013 * scale)
        bun.parent = head_pivot
        bun.location = (0.0, 0.115 * scale, 0.195 * scale)
        created.append(bun)

        # Hair tie band around bun base
        tie_mat = _make_stylized_toon_mat(
            f"{name}_HairTieMat",
            base_rgba=hex_to_linear_rgba("#e85a68"),
            shadow_floor=0.68,
            lit_gain=1.08,
            glossy_mix=0.0,
        )
        t_mesh = bpy.data.meshes.new(f"{name}_HairTie")
        bm_t = bmesh.new()
        n_r, n_s = 24, 8
        maj_r, min_r = 0.056 * scale, 0.011 * scale
        rings: list[list[bmesh.types.BMVert]] = []
        for i in range(n_r):
            a = 2.0 * math.pi * i / n_r
            ca, sa = math.cos(a), math.sin(a)
            ring = []
            for j in range(n_s):
                b_ang = 2.0 * math.pi * j / n_s
                r = maj_r + min_r * math.cos(b_ang)
                ring.append(bm_t.verts.new((r * ca, r * sa, min_r * math.sin(b_ang))))
            rings.append(ring)
        for i in range(n_r):
            ni = (i + 1) % n_r
            for j in range(n_s):
                nj = (j + 1) % n_s
                bm_t.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
        bm_t.normal_update()
        bm_t.to_mesh(t_mesh)
        bm_t.free()
        tie = bpy.data.objects.new(f"{name}_HairTie", t_mesh)
        _link_obj(tie, col)
        _set_smooth(tie)
        tie.data.materials.append(tie_mat)
        tie.parent = bun
        tie.location = (0.0, -0.018 * scale, -0.025 * scale)
        tie.rotation_euler = (-0.55, 0.0, 0.0)
        created.append(tie)

    if clip_color:
        clip_mat = _make_stylized_toon_mat(
            f"{name}_ClipMat",
            base_rgba=hex_to_linear_rgba(clip_color),
            shadow_floor=0.72,
            lit_gain=1.12,
            glossy_mix=0.0,
        )
        c_mesh = bpy.data.meshes.new(f"{name}_HairClip")
        bm_c = bmesh.new()
        bmesh.ops.create_cube(bm_c, size=1.0)
        for v in bm_c.verts:
            v.co.x *= 0.052 * scale
            v.co.y *= 0.014 * scale
            v.co.z *= 0.016 * scale
        bm_c.normal_update()
        bm_c.to_mesh(c_mesh)
        bm_c.free()
        clip_obj = bpy.data.objects.new(f"{name}_HairClip", c_mesh)
        _link_obj(clip_obj, col)
        clip_obj.data.materials.append(clip_mat)
        _add_solidify_outline(clip_obj, outline_mat, 0.004 * scale)
        clip_obj.parent = head_pivot
        clip_obj.location = (0.105 * scale, -0.155 * scale, 0.118 * scale)
        clip_obj.rotation_euler = (0.12, -0.22, -0.45)
        created.append(clip_obj)

    return created


def _build_glasses(
    name: str,
    rx: float,
    ry: float,
    head_pivot: bpy.types.Object,
    col: bpy.types.Collection,
    limb_mat: bpy.types.Material,
    scale: float,
) -> list[bpy.types.Object]:
    """Build 3D round glasses rims, nose bridge, and side temples hugging the front of the head."""
    created: list[bpy.types.Object] = []
    mesh = bpy.data.meshes.new(f"{name}_RoundGlasses")
    bm = bmesh.new()

    def add_torus_ring(center: Vector, maj_r: float, min_r: float, rot_z: float) -> None:
        n_r, n_s = 28, 8
        rm = Matrix.Rotation(rot_z, 4, "Z")
        rings: list[list[bmesh.types.BMVert]] = []
        for i in range(n_r):
            a = 2.0 * math.pi * i / n_r
            ca, sa = math.cos(a), math.sin(a)
            ring = []
            for j in range(n_s):
                b_ang = 2.0 * math.pi * j / n_s
                r = maj_r + min_r * math.cos(b_ang)
                local = Vector((r * ca, min_r * math.sin(b_ang), r * sa))
                ring.append(bm.verts.new(center + (rm @ local)))
            rings.append(ring)
        for i in range(n_r):
            ni = (i + 1) % n_r
            for j in range(n_s):
                nj = (j + 1) % n_s
                bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))

    def add_bar(p0: Vector, p1: Vector, rad: float) -> None:
        dvec = p1 - p0
        length = dvec.length
        if length < 1e-5:
            return
        quat = dvec.normalized().to_track_quat("Z", "Y")
        m = Matrix.Translation((p0 + p1) * 0.5) @ quat.to_matrix().to_4x4()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=rad, radius2=rad, depth=length, matrix=m)

    lens_r = 0.049 * scale
    rim_r = 0.0042 * scale
    eye_dx = 0.056 * scale
    eye_z = 0.011 * scale
    front_y = -(ry + 0.014 * scale)

    add_torus_ring(Vector((-eye_dx, front_y + 0.007 * scale, eye_z)), lens_r, rim_r, 0.22)
    add_torus_ring(Vector((eye_dx, front_y + 0.007 * scale, eye_z)), lens_r, rim_r, -0.22)
    # Nose bridge
    add_bar(Vector((-0.016 * scale, front_y, eye_z + 0.003 * scale)), Vector((0.016 * scale, front_y, eye_z + 0.003 * scale)), rim_r)
    # Side temples hugging temples to mid-head
    for s in (-1.0, 1.0):
        outer_rim = Vector((s * (eye_dx + lens_r * 0.96), front_y + 0.016 * scale, eye_z + 0.003 * scale))
        temple_mid = Vector((s * (rx + 0.006 * scale), -0.02 * scale, eye_z + 0.006 * scale))
        add_bar(outer_rim, temple_mid, rim_r * 0.85)

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    glasses = bpy.data.objects.new(f"{name}_RoundGlasses", mesh)
    _link_obj(glasses, col)
    _set_smooth(glasses)
    glasses.data.materials.append(limb_mat)
    glasses.parent = head_pivot
    created.append(glasses)
    return created


def _build_hat(
    name: str,
    style: str,
    hat_color: str,
    band_color: str,
    rx: float,
    ry: float,
    rz: float,
    head_pivot: bpy.types.Object,
    col: bpy.types.Collection,
    outline_mat: bpy.types.Material,
    scale: float,
) -> list[bpy.types.Object]:
    created: list[bpy.types.Object] = []
    if not style or style == "none":
        return created

    hat_mat = _make_stylized_toon_mat(f"{name}_HatMat", base_rgba=hex_to_linear_rgba(hat_color), shadow_floor=0.68, lit_gain=1.10, glossy_mix=0.0)
    band_mat = _make_stylized_toon_mat(f"{name}_BandMat", base_rgba=hex_to_linear_rgba(band_color), shadow_floor=0.68, lit_gain=1.10, glossy_mix=0.0)

    # Crown dome sitting on top of head
    mesh = bpy.data.meshes.new(f"{name}_HatDome")
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.05], context="VERTS")
    for v in bm.verts:
        v.co.x *= rx * 0.98
        v.co.y *= ry * 0.98
        v.co.z *= rz * 0.66
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    dome = bpy.data.objects.new(f"{name}_HatDome", mesh)
    _link_obj(dome, col)
    _set_smooth(dome)
    dome.data.materials.append(hat_mat)
    _add_solidify_outline(dome, outline_mat, 0.010 * scale)
    dome.parent = head_pivot
    dome.location = (0.0, 0.0, rz * 0.42)
    created.append(dome)

    if style in ("cap", "baseball_cap", "police_cap"):
        v_mesh = bpy.data.meshes.new(f"{name}_HatVisor")
        bm_v = bmesh.new()
        bmesh.ops.create_cone(bm_v, cap_ends=True, segments=24, radius1=1.0, radius2=1.0, depth=0.14)
        for v in bm_v.verts:
            v.co.x *= rx * 0.78
            v.co.y *= ry * 0.65
            v.co.z *= 0.10 * scale
        bm_v.normal_update()
        bm_v.to_mesh(v_mesh)
        bm_v.free()
        visor = bpy.data.objects.new(f"{name}_HatVisor", v_mesh)
        _link_obj(visor, col)
        _set_smooth(visor)
        visor.data.materials.append(band_mat)
        _add_solidify_outline(visor, outline_mat, 0.008 * scale)
        visor.parent = head_pivot
        visor.location = (0.0, -ry * 0.78, rz * 0.40)
        visor.rotation_euler = (-0.16, 0.0, 0.0)
        created.append(visor)

    return created


def _create_nurbs_limb(
    name: str,
    bevel_r: float,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
) -> tuple[bpy.types.Object, list[bpy.types.Object]]:
    """Create a 3-point world-space NURBS tube driven by 3 Hook empties at zero rest offset."""
    cd = bpy.data.curves.new(name, "CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = bevel_r
    cd.bevel_resolution = 4
    cd.resolution_u = 12
    cd.use_fill_caps = True

    sp = cd.splines.new("NURBS")
    sp.points.add(2)  # 3 points total
    for i in range(3):
        sp.points[i].co = (0.0, 0.0, 0.0, 1.0)
    sp.use_endpoint_u = True
    sp.order_u = 3

    curve_obj = bpy.data.objects.new(name, cd)
    curve_obj.data.materials.append(mat)
    _link_obj(curve_obj, col)

    empties: list[bpy.types.Object] = []
    for idx, tag in enumerate(("Start", "Mid", "End")):
        e = bpy.data.objects.new(f"{name}_{tag}", None)
        e.empty_display_size = 0.03
        _link_obj(e, col)
        hm = curve_obj.modifiers.new(f"Hook_{tag}", "HOOK")
        hm.object = e
        hm.vertex_indices_set([idx])
        empties.append(e)

    return curve_obj, empties


def _solve_limb_mid(start: Vector, end: Vector, limb_len: float, bend_dir: Vector) -> Vector:
    delta = end - start
    dist = delta.length
    mid = (start + end) * 0.5
    if dist < 1e-4:
        return mid + bend_dir.normalized() * (limb_len * 0.4)
    clamped = min(dist, limb_len * 0.985)
    half_seg = limb_len * 0.5
    arch = math.sqrt(max(0.0, half_seg * half_seg - (clamped * 0.5) ** 2))
    axis = delta.normalized()
    perp = bend_dir - axis * bend_dir.dot(axis)
    if perp.length < 1e-5:
        perp = axis.orthogonal()
    else:
        perp.normalize()
    return mid + perp * arch


def _set_constant_fcurves(anim_data: bpy.types.AnimData | None) -> None:
    if not anim_data or not anim_data.action:
        return
    act = anim_data.action
    if hasattr(act, "layers"):
        for lay in act.layers:
            for strip in lay.strips:
                for cb in strip.channelbags:
                    for fc in cb.fcurves:
                        for kp in fc.keyframe_points:
                            kp.interpolation = "CONSTANT"
    elif hasattr(act, "fcurves"):
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "CONSTANT"


class BlenderStickActor:
    """Handle to a 360-turning 2.5D-in-3D Blender stickman rig."""

    def __init__(
        self,
        name: str,
        scale: float,
        root: bpy.types.Object,
        torso_pivot: bpy.types.Object,
        head_pivot: bpy.types.Object,
        face_mapping: bpy.types.Node,
        face_manifest: dict[str, Any],
        limbs: dict[str, tuple[bpy.types.Object, list[bpy.types.Object]]],
        feet_objs: dict[str, bpy.types.Object],
        seed: int = 17,
    ) -> None:
        self.name = name
        self.scale = scale
        self.root = root
        self.torso_pivot = torso_pivot
        self.head_pivot = head_pivot
        self.face_mapping = face_mapping
        self.face_manifest = face_manifest
        self.limbs = limbs
        self.feet_objs = feet_objs
        self.seed = seed

        # Metric rig dimensions (matching StickActor ~1.48m height at scale=1.0)
        self.hip_z = 0.55 * scale
        self.torso_h = 0.49 * scale
        self.shoulder_z = 0.43 * scale  # relative to TorsoPivot (at z=0.53*scale -> ~0.96m)
        self.shoulder_x = 0.142 * scale
        self.hip_x = 0.082 * scale
        self.arm_len = 0.46 * scale
        self.leg_len = 0.58 * scale
        self._last_expr: str | None = None

    def pose(
        self,
        frame: int,
        *,
        at: Sequence[float],
        yaw: float = 0.0,
        tilt: float = 0.0,
        lean_side: float = 0.0,
        head_yaw: float = 0.0,
        head_pitch: float = 0.0,
        head_roll: float = 0.0,
        expr: str = "neutral",
        left_arm: str = "rest",
        right_arm: str = "rest",
        left_hand_world: Sequence[float] | None = None,
        right_hand_world: Sequence[float] | None = None,
        left_foot_world: Sequence[float] | None = None,
        right_foot_world: Sequence[float] | None = None,
        idle_t: float | None = None,
    ) -> None:
        """Keyframe body + head + 2D expression + world-space 3D limbs at `frame`.

        Angles are in degrees: `yaw` rotates around +Z (0 faces -Y), `tilt` leans forward
        toward -Y, `lean_side` leans toward +X, `head_yaw` turns toward +X, `head_pitch` > 0 looks down.
        """
        s = self.scale
        idle_bob = 0.0
        idle_sway = 0.0
        arm_fx = 0.0
        arm_fz = 0.0
        if idle_t is not None:
            idle_bob = (
                math.sin(idle_t * 3.3 + self.seed * 0.7) * 0.007
                + math.sin(idle_t * 6.8 + self.seed * 1.9) * 0.0025
            ) * s
            idle_sway = math.sin(idle_t * 2.1 + self.seed * 1.1) * 1.4
            arm_fx = math.cos(idle_t * 2.3 + 0.8) * 0.008 * s
            arm_fz = math.sin(idle_t * 3.1 + 1.2) * 0.010 * s

        yaw_rad = math.radians(yaw)
        tilt_rad = math.radians(tilt)
        side_rad = math.radians(lean_side + idle_sway)
        self.root.location = (at[0], at[1], at[2])
        self.root.rotation_euler = (0.0, 0.0, yaw_rad)
        self.root.keyframe_insert("location", frame=frame)
        self.root.keyframe_insert("rotation_euler", frame=frame)

        self.torso_pivot.location = (0.0, 0.0, 0.53 * s + idle_bob)
        self.torso_pivot.rotation_euler = (tilt_rad, side_rad, 0.0)
        self.torso_pivot.keyframe_insert("location", frame=frame)
        self.torso_pivot.keyframe_insert("rotation_euler", frame=frame)

        # Head rotation: head_yaw (+ turns right/+X), head_pitch (+ looks down), head_roll
        self.head_pivot.rotation_euler = (
            math.radians(head_pitch),
            math.radians(head_roll),
            math.radians(head_yaw),
        )
        self.head_pivot.keyframe_insert("rotation_euler", frame=frame)

        # Expression atlas UV shift
        expr_key = EXPR_ALIASES.get(expr, expr)
        if expr_key not in self.face_manifest:
            expr_key = "neutral"
        tile = self.face_manifest[expr_key]
        self.face_mapping.inputs["Location"].default_value = (tile["u_offset"], tile["v_offset"], 0.0)
        self.face_mapping.inputs["Location"].keyframe_insert("default_value", frame=frame)

        # Compute exact world transforms for Root -> TorsoPivot (mirrors Blender's XYZ Euler hierarchy)
        m_root = Matrix.Translation(Vector(at)) @ Euler((0.0, 0.0, yaw_rad), "XYZ").to_matrix().to_4x4()
        m_torso = m_root @ Matrix.Translation(Vector((0.0, 0.0, 0.53 * s + idle_bob))) @ Euler(
            (tilt_rad, side_rad, 0.0), "XYZ"
        ).to_matrix().to_4x4()

        # Actor world axes: local +X is viewer-right when yaw=0, local -Y is forward
        forward_dir = (m_root.to_3x3() @ Vector((0.0, -1.0, 0.0))).normalized()
        right_dir = (m_root.to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()

        # Arms (-1 = -X / left side in screen space when yaw=0, +1 = +X / right side)
        for side_sign, key, pose_kind, target_world in (
            (-1.0, "arm_L", left_arm, left_hand_world),
            (1.0, "arm_R", right_arm, right_hand_world),
        ):
            _, empties = self.limbs[key]
            sh_world = m_torso @ Vector((side_sign * self.shoulder_x, 0.0, self.shoulder_z))

            if target_world is not None:
                end_world = Vector(target_world)
                bend = (right_dir * side_sign * 0.7 - forward_dir * 0.35 + Vector((0.0, 0.0, -0.55))).normalized()
            elif pose_kind == "hip":
                end_world = m_torso @ Vector((side_sign * 0.145 * s, -0.02 * s, 0.08 * s))
                bend = (right_dir * side_sign * 1.0 + Vector((0.0, 0.0, 0.15))).normalized()
            elif pose_kind == "wave":
                end_world = m_torso @ Vector((side_sign * 0.34 * s, -0.10 * s, self.shoulder_z + 0.26 * s))
                bend = (right_dir * side_sign * 0.6 + Vector((0.0, 0.0, -0.7))).normalized()
            elif pose_kind == "point":
                end_world = m_torso @ Vector((side_sign * 0.16 * s, -0.36 * s, self.shoulder_z + 0.04 * s))
                bend = (right_dir * side_sign * 0.6 + Vector((0.0, 0.0, -0.6))).normalized()
            else:  # "rest"
                end_world = m_torso @ Vector(
                    (side_sign * (self.shoulder_x + 0.065 * s) + side_sign * arm_fx, -0.03 * s, 0.03 * s + arm_fz)
                )
                bend = (right_dir * side_sign * 0.85 + forward_dir * 0.15 + Vector((0.0, 0.0, -0.2))).normalized()

            mid_world = _solve_limb_mid(sh_world, end_world, self.arm_len, bend)
            for emp, pos in zip(empties, (sh_world, mid_world, end_world)):
                emp.location = pos
                emp.keyframe_insert("location", frame=frame)

        # Legs & feet (-1 = -X local, +1 = +X local)
        for side_sign, key, foot_w in (
            (-1.0, "leg_L", left_foot_world),
            (1.0, "leg_R", right_foot_world),
        ):
            _, empties = self.limbs[key]
            hip_world = m_torso @ Vector((side_sign * self.hip_x, 0.0, 0.04 * s))
            if foot_w is not None:
                ankle_world = Vector((foot_w[0], foot_w[1], foot_w[2] + 0.016 * s))
            else:
                ankle_world = m_root @ Vector((side_sign * 0.115 * s, 0.0, 0.016 * s))
            bend = (forward_dir * 0.8 + right_dir * (side_sign * 0.35)).normalized()
            knee_world = _solve_limb_mid(hip_world, ankle_world, self.leg_len, bend)

            for emp, pos in zip(empties, (hip_world, knee_world, ankle_world)):
                emp.location = pos
                emp.keyframe_insert("location", frame=frame)

            foot_obj = self.feet_objs[key]
            foot_obj.rotation_euler = (0.0, 0.0, yaw_rad + side_sign * 0.14)
            foot_obj.keyframe_insert("rotation_euler", frame=frame)

    def finalize_expression_keyframes(self) -> None:
        """Force CONSTANT interpolation on the face-atlas UV mapping so expressions never slide mid-tile."""
        _set_constant_fcurves(self.face_mapping.id_data.animation_data)


def create_stickman(
    name: str,
    *,
    outfit: dict[str, Any] | None = None,
    headgear: dict[str, Any] | None = None,
    scale: float = 1.0,
    seed: int = 17,
    collection: bpy.types.Collection | None = None,
) -> BlenderStickActor:
    """Create a complete 360-turning 2.5D-in-3D stickman rig in the active Blender scene."""
    outfit = outfit or {"style": "tee", "primary": "#3b6eb5", "secondary": "#f7f6f2", "accent": "#ffd644"}
    headgear = headgear or {}

    style = str(outfit.get("style", "tee"))
    primary = str(outfit.get("primary", "#3b6eb5"))
    secondary = str(outfit.get("secondary", "#f7f6f2"))
    accent = str(outfit.get("accent", "#ffd644"))
    label = str(outfit.get("label", ""))

    atlas_path, face_manifest, outfit_path = _ensure_textures(style, primary, secondary, accent, label)

    col = collection or _ensure_collection("Characters")
    outline_mat = _get_or_create_outline_mat()
    limb_mat = _get_or_create_limb_mat()

    # Hierarchy: Root -> TorsoPivot -> HeadPivot
    root = bpy.data.objects.new(f"{name}_Root", None)
    root.empty_display_size = 0.08
    _link_obj(root, col)

    torso_pivot = bpy.data.objects.new(f"{name}_TorsoPivot", None)
    torso_pivot.empty_display_size = 0.06
    _link_obj(torso_pivot, col)
    torso_pivot.parent = root
    torso_pivot.location = (0.0, 0.0, 0.53 * scale)

    head_pivot = bpy.data.objects.new(f"{name}_HeadPivot", None)
    head_pivot.empty_display_size = 0.06
    _link_obj(head_pivot, col)
    head_pivot.parent = torso_pivot
    head_pivot.location = (0.0, 0.0, 0.665 * scale)  # torso top ~0.49 + head rz 0.205 - overlap 0.03

    # 1. Sleek bean/pill 3D torso
    torso_obj = _build_torso_mesh(f"{name}_Torso", 0.142 * scale, 0.092 * scale, 0.49 * scale, col)
    torso_mat = _make_stylized_toon_mat(
        f"{name}_TorsoMat",
        image_path=outfit_path,
        shadow_floor=0.64,
        lit_gain=1.12,
        glossy_mix=0.0,
        roughness=0.50,
    )
    torso_obj.data.materials.append(torso_mat)
    _add_solidify_outline(torso_obj, outline_mat, 0.016 * scale)
    torso_obj.parent = torso_pivot

    # 2. Squashed 3D pure-white head sphere
    hrx, hry, hrz = 0.215 * scale, 0.190 * scale, 0.202 * scale
    head_obj = _build_head_mesh(f"{name}_Head", hrx, hry, hrz, col)
    head_mat = _make_stylized_toon_mat(
        f"{name}_HeadMat",
        base_rgba=(0.985, 0.980, 0.975, 1.0),
        shadow_floor=0.82,
        shadow_tint=(0.86, 0.88, 0.98, 1.0),
        lit_gain=1.22,
        light_color_influence=0.28,
        glossy_mix=0.0,
        roughness=0.35,
    )
    head_obj.data.materials.append(head_mat)
    _add_solidify_outline(head_obj, outline_mat, 0.0175 * scale)
    head_obj.parent = head_pivot

    # 3. Curved 2D expression face patch
    face_obj = _build_face_patch_mesh(f"{name}_FacePatch", hrx, hry, hrz, 0.003 * scale, col)
    face_mat, face_mapping = _make_face_patch_mat(f"{name}_FaceMat", atlas_path)
    face_obj.data.materials.append(face_mat)
    face_obj.parent = head_pivot

    # 4. 3D Hair, hats, and accessories
    _build_hair_cap(
        name,
        hrx,
        hry,
        hrz,
        str(headgear.get("hair", "none")),
        str(headgear.get("hairColor", "#392b33")),
        headgear.get("hairClip"),
        head_pivot,
        col,
        outline_mat,
        scale,
    )
    _build_hat(
        name,
        str(headgear.get("hat", "none")),
        str(headgear.get("hatColor", "#2b3b55")),
        str(headgear.get("hatBand", "#1b1724")),
        hrx,
        hry,
        hrz,
        head_pivot,
        col,
        outline_mat,
        scale,
    )
    if "round_glasses" in headgear.get("accessories", []):
        _build_glasses(name, hrx, hry, head_pivot, col, limb_mat, scale)

    # 5. Tubular dark-ink arms + hand spheres + legs + tick feet
    limbs: dict[str, tuple[bpy.types.Object, list[bpy.types.Object]]] = {}
    feet_objs: dict[str, bpy.types.Object] = {}

    for key, rad_mul in (("arm_L", 1.0), ("arm_R", 1.0), ("leg_L", 1.15), ("leg_R", 1.15)):
        curve_obj, empties = _create_nurbs_limb(f"{name}_{key}", 0.0155 * scale * rad_mul, limb_mat, col)
        limbs[key] = (curve_obj, empties)

        if key.startswith("arm_"):
            h_mesh = bpy.data.meshes.new(f"{name}_{key}_Hand")
            bm_h = bmesh.new()
            bmesh.ops.create_icosphere(bm_h, subdivisions=2, radius=0.025 * scale)
            bm_h.to_mesh(h_mesh)
            bm_h.free()
            hand = bpy.data.objects.new(f"{name}_{key}_Hand", h_mesh)
            _link_obj(hand, col)
            _set_smooth(hand)
            hand.data.materials.append(limb_mat)
            hand.parent = empties[2]
        else:
            f_mesh = bpy.data.meshes.new(f"{name}_{key}_Foot")
            bm_f = bmesh.new()
            # Capsule foot extending forward along -Y from ankle (0,0,0)
            bmesh.ops.create_cone(
                bm_f,
                cap_ends=True,
                segments=12,
                radius1=0.017 * scale,
                radius2=0.013 * scale,
                depth=0.092 * scale,
            )
            rot_x = Matrix.Rotation(math.pi * 0.5, 4, "X")
            for v in bm_f.verts:
                v.co = rot_x @ v.co
                v.co.y -= 0.038 * scale
            bm_f.normal_update()
            bm_f.to_mesh(f_mesh)
            bm_f.free()
            foot = bpy.data.objects.new(f"{name}_{key}_Foot", f_mesh)
            _link_obj(foot, col)
            _set_smooth(foot)
            foot.data.materials.append(limb_mat)
            foot.parent = empties[2]
            feet_objs[key] = foot

    return BlenderStickActor(
        name=name,
        scale=scale,
        root=root,
        torso_pivot=torso_pivot,
        head_pivot=head_pivot,
        face_mapping=face_mapping,
        face_manifest=face_manifest,
        limbs=limbs,
        feet_objs=feet_objs,
        seed=seed,
    )
