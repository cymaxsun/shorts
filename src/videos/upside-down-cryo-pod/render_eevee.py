#!/usr/bin/env python3
"""Blender EEVEE cut of "Why Cryogenic Pods Store You Upside Down" with 2D StickActor cards in the set.

Same timing, camera path and beats as the Three.js version (direction.ts is the single source of truth:
render.sh dumps it to public/upside-down-cryo-pod/direction.json). The facility, lighting, LN2, vapor,
strawberry, perfusion rig and Line Art all render in EEVEE; the six characters stay hand-drawn 2D:
this script writes one pose track per actor, Remotion draws each with `drawStickCharacter` into alpha
PNGs (`CryoCard`), and the PNGs go back onto camera-facing cards in the set. The ECG monitor and the
neuro-canister window are Remotion PNG sequences too (`CryoScreen`).

Run with `src/videos/upside-down-cryo-pod/render.sh [playblast|master|still F ...]`, or by hand:
  blender --background --python render_eevee.py -- --plan        # tracks + screens.json only
  blender --background --python render_eevee.py -- --playblast   # 360x640 @ 15 fps
  blender --background --python render_eevee.py -- --master [--samples N] [--frames A-B --png]
  blender --background --python render_eevee.py -- --still 45,440 [--res 540x960]
  blender --background --python render_eevee.py -- --merge       # PNG ranges -> eevee-render.mp4
"""

from __future__ import annotations

import json
import math
import re
import sys
import time
from pathlib import Path
from typing import Any, Callable, Sequence

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[2]
sys.path.insert(0, str(REPO_ROOT / "scripts"))

import blender_card  # noqa: E402
import blender_render  # noqa: E402

BLEND_SRC = HERE / "cryo-facility.blend"
OUT_DIR = REPO_ROOT / "out" / "upside-down-cryo-pod"
PUBLIC_DIR = REPO_ROOT / "public" / "upside-down-cryo-pod"
DIRECTION = PUBLIC_DIR / "direction.json"
CARDS_DIR = PUBLIC_DIR / "cards"
SCREENS_DIR = PUBLIC_DIR / "screens"

D = json.loads(DIRECTION.read_text())
FPS: int = D["fps"]
N: int = D["frames"]
B: dict[str, float] = D["beats"]


def at(seconds: float) -> int:
    return round(seconds * FPS)


# ----------------------------------------------------------------------------- math helpers
def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def ramp(t: float, a: float, b: float) -> float:
    """direction.ts `ramp`: quintic smootherstep between a and b seconds."""
    u = clamp01((t - a) / max(0.001, b - a))
    return u * u * u * (u * (u * 6.0 - 15.0) + 10.0)


def lerp(a: float, b: float, u: float) -> float:
    return a + (b - a) * u


def three(v: Sequence[float]) -> tuple[float, float, float]:
    """Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)."""
    return (v[0], -v[2], v[1])


def hex_lin(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)  # type: ignore[return-value]


def mix3(a: Sequence[float], b: Sequence[float], u: float) -> tuple[float, float, float]:
    return (lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u))


def hash01(i: int, s: float) -> float:
    v = math.sin(i * 127.1 + s * 311.7) * 43758.5453
    return v - math.floor(v)


def catmull_centripetal(points: Sequence[Sequence[float]], t: float) -> tuple[float, float, float]:
    """THREE.CatmullRomCurve3(points).getPoint(t) with the default centripetal parameterization."""
    pts = [Vector(p) for p in points]
    n = len(pts)
    p = (n - 1) * t
    i = int(math.floor(p))
    w = p - i
    if w == 0 and i == n - 1:
        i, w = n - 2, 1.0
    p1, p2 = pts[i], pts[min(i + 1, n - 1)]
    p0 = pts[i - 1] if i > 0 else (pts[0] - pts[1]) + pts[0]
    p3 = pts[i + 2] if i + 2 < n else (pts[n - 1] - pts[n - 2]) + pts[n - 1]
    dt0 = (p0 - p1).length_squared ** 0.25
    dt1 = (p1 - p2).length_squared ** 0.25
    dt2 = (p2 - p3).length_squared ** 0.25
    if dt1 < 1e-4:
        dt1 = 1.0
    if dt0 < 1e-4:
        dt0 = dt1
    if dt2 < 1e-4:
        dt2 = dt1
    out = []
    for k in range(3):
        x0, x1, x2, x3 = p0[k], p1[k], p2[k], p3[k]
        t1 = ((x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1) * dt1
        t2 = ((x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2) * dt1
        c2 = -3 * x1 + 3 * x2 - 2 * t1 - t2
        c3 = 2 * x1 - 2 * x2 + t1 + t2
        out.append(x1 + t1 * w + c2 * w * w + c3 * w * w * w)
    return (out[0], out[1], out[2])


# ----------------------------------------------------------------------------- fast baking
def bake(id_data: bpy.types.ID, path: str, values: Sequence[Any], *, start: int = 1, interp: str = "LINEAR") -> None:
    """Write one key per frame (frames start..start+len-1) straight into F-curves (much faster than keyframe_insert)."""
    if not values:
        return
    rows = [tuple(v) if isinstance(v, (tuple, list, Vector)) else (v,) for v in values]
    ad = id_data.animation_data or id_data.animation_data_create()
    if ad.action is None:
        ad.action = bpy.data.actions.new(f"{id_data.name}_Bake")
    act = ad.action
    for k in range(len(rows[0])):
        if hasattr(act, "fcurve_ensure_for_datablock"):
            fc = act.fcurve_ensure_for_datablock(id_data, path, index=k)
        else:  # pre-slotted-action fallback
            fc = act.fcurves.find(path, index=k) or act.fcurves.new(path, index=k)
        fc.keyframe_points.clear()
        fc.keyframe_points.add(len(rows))
        co = []
        for j, r in enumerate(rows):
            co += [start + j, float(r[k])]
        fc.keyframe_points.foreach_set("co", co)
        for kp in fc.keyframe_points:
            kp.interpolation = interp
        fc.update()


def socket(node: bpy.types.Node, ident: str, out: bool = False) -> bpy.types.NodeSocket:
    socks = node.outputs if out else node.inputs
    for s in socks:
        if s.identifier == ident:
            return s
    return socks[ident]


def sock_path(sock: bpy.types.NodeSocket) -> str:
    return sock.path_from_id("default_value")


# ----------------------------------------------------------------------------- materials
def new_mat(name: str, method: str = "BLENDED") -> tuple[bpy.types.Material, bpy.types.NodeTree]:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    try:
        mat.surface_render_method = method
    except Exception:
        pass
    mat.use_backface_culling = False
    nt = mat.node_tree
    nt.nodes.clear()
    return mat, nt


def glass_mat(name: str, color: str, alpha: float, emit: str = "#000000", emit_k: float = 0.0) -> bpy.types.Material:
    mat, nt = new_mat(name)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*hex_lin(color), 1.0)
    bsdf.inputs["Roughness"].default_value = 0.10
    bsdf.inputs["Alpha"].default_value = alpha
    for key in ("Coat Weight", "Coat"):
        if key in bsdf.inputs:
            bsdf.inputs[key].default_value = 1.0
            break
    bsdf.inputs["Emission Color"].default_value = (*hex_lin(emit), 1.0)
    bsdf.inputs["Emission Strength"].default_value = emit_k
    nt.links.new(bsdf.outputs[0], out.inputs["Surface"])
    return mat


def emissive_alpha_mat(name: str, color: Sequence[float], alpha: float, strength: float = 1.0) -> tuple[bpy.types.Material, Any]:
    mat, nt = new_mat(name)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = strength
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = alpha
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return mat, em


def set_mat(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    if obj.type != "MESH":
        return
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def darken(mat: bpy.types.Material, k: float) -> None:
    """Multiply a set material's base color (Three.js stylizeModel `color.multiplyScalar`)."""
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return
    base = bsdf.inputs["Base Color"]
    mul = nt.nodes.new("ShaderNodeVectorMath")
    mul.operation = "SCALE"
    mul.inputs["Scale"].default_value = k
    if base.is_linked:
        src = base.links[0].from_socket
        nt.links.new(src, mul.inputs[0])
    else:
        mul.inputs[0].default_value = base.default_value[:3]
    nt.links.new(mul.outputs[0], base)


def ln2_body_material() -> tuple[bpy.types.Material, bpy.types.NodeSocket]:
    """Port of createLN2BodyMaterial: sapphire->turquoise height gradient, fresnel rim, animated shimmer."""
    mat, nt = new_mat("LN2Body")
    mat.use_backface_culling = True
    n, L = nt.nodes, nt.links
    out = n.new("ShaderNodeOutputMaterial")
    coords = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    L.new(coords.outputs["Generated"], sep.inputs[0])
    ramp_n = n.new("ShaderNodeValToRGB")
    ramp_n.color_ramp.elements[0].position = 0.05
    ramp_n.color_ramp.elements[0].color = (*hex_lin("#0d4279"), 1.0)
    ramp_n.color_ramp.elements[1].position = 0.96
    ramp_n.color_ramp.elements[1].color = (*hex_lin("#33c2f0"), 1.0)
    L.new(sep.outputs["Z"], ramp_n.inputs["Fac"])

    lw = n.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.42
    fres = n.new("ShaderNodeMath")
    fres.operation = "POWER"
    fres.inputs[1].default_value = 1.6
    L.new(lw.outputs["Facing"], fres.inputs[0])

    noise = n.new("ShaderNodeTexNoise")
    noise.noise_dimensions = "4D"
    noise.inputs["Scale"].default_value = 5.5
    noise.inputs["Detail"].default_value = 2.0
    L.new(coords.outputs["Object"], noise.inputs["Vector"])
    shimmer = n.new("ShaderNodeMapRange")
    shimmer.inputs["From Min"].default_value = 0.52
    shimmer.inputs["From Max"].default_value = 0.72
    shimmer.inputs["To Max"].default_value = 0.30
    L.new(noise.outputs["Fac"], shimmer.inputs["Value"])

    add1 = n.new("ShaderNodeMix")
    add1.data_type = "RGBA"
    add1.blend_type = "ADD"
    L.new(ramp_n.outputs["Color"], socket(add1, "A_Color"))
    socket(add1, "B_Color").default_value = (*hex_lin("#9fe6ff"), 1.0)
    L.new(shimmer.outputs["Result"], socket(add1, "Factor_Float"))
    add2 = n.new("ShaderNodeMix")
    add2.data_type = "RGBA"
    add2.blend_type = "ADD"
    L.new(socket(add1, "Result_Color", out=True), socket(add2, "A_Color"))
    socket(add2, "B_Color").default_value = (*hex_lin("#b8f0ff"), 1.0)
    rim_k = n.new("ShaderNodeMath")
    rim_k.operation = "MULTIPLY"
    rim_k.inputs[1].default_value = 0.55
    L.new(fres.outputs[0], rim_k.inputs[0])
    L.new(rim_k.outputs[0], socket(add2, "Factor_Float"))

    em = n.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    L.new(socket(add2, "Result_Color", out=True), em.inputs["Color"])
    alpha = n.new("ShaderNodeMapRange")
    alpha.inputs["To Min"].default_value = 0.30
    alpha.inputs["To Max"].default_value = 0.62
    L.new(fres.outputs[0], alpha.inputs["Value"])
    tr = n.new("ShaderNodeBsdfTransparent")
    mix = n.new("ShaderNodeMixShader")
    L.new(alpha.outputs["Result"], mix.inputs["Fac"])
    L.new(tr.outputs[0], mix.inputs[1])
    L.new(em.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], out.inputs["Surface"])
    return mat, noise.inputs["W"]


def ln2_surface_material() -> tuple[bpy.types.Material, bpy.types.NodeSocket, bpy.types.NodeSocket]:
    """Port of createLN2SurfaceMaterial: simmering concentric rings + churning foam, bright rim."""
    mat, nt = new_mat("LN2Surface")
    n, L = nt.nodes, nt.links
    out = n.new("ShaderNodeOutputMaterial")
    coords = n.new("ShaderNodeTexCoord")
    wave = n.new("ShaderNodeTexWave")
    wave.wave_type = "RINGS"
    wave.inputs["Scale"].default_value = 3.2
    wave.inputs["Distortion"].default_value = 2.4
    wave.inputs["Detail"].default_value = 1.5
    L.new(coords.outputs["Object"], wave.inputs["Vector"])
    noise = n.new("ShaderNodeTexNoise")
    noise.noise_dimensions = "4D"
    noise.inputs["Scale"].default_value = 7.0
    L.new(coords.outputs["Object"], noise.inputs["Vector"])
    foam = n.new("ShaderNodeMath")
    foam.operation = "MULTIPLY_ADD"
    L.new(wave.outputs["Fac"], foam.inputs[0])
    foam.inputs[1].default_value = 0.55
    L.new(noise.outputs["Fac"], foam.inputs[2])
    sm = n.new("ShaderNodeMapRange")
    sm.inputs["From Min"].default_value = 0.55
    sm.inputs["From Max"].default_value = 1.05
    L.new(foam.outputs[0], sm.inputs["Value"])
    boil = n.new("ShaderNodeMath")
    boil.operation = "MULTIPLY"
    boil.inputs[1].default_value = 0.6
    L.new(sm.outputs["Result"], boil.inputs[0])
    col = n.new("ShaderNodeMix")
    col.data_type = "RGBA"
    socket(col, "A_Color").default_value = (*hex_lin("#2eaee6"), 1.0)
    socket(col, "B_Color").default_value = (*hex_lin("#c6f4ff"), 1.0)
    L.new(boil.outputs[0], socket(col, "Factor_Float"))
    em = n.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.05
    L.new(socket(col, "Result_Color", out=True), em.inputs["Color"])
    alpha = n.new("ShaderNodeMapRange")
    alpha.inputs["To Min"].default_value = 0.50
    alpha.inputs["To Max"].default_value = 0.86
    L.new(sm.outputs["Result"], alpha.inputs["Value"])
    tr = n.new("ShaderNodeBsdfTransparent")
    mix = n.new("ShaderNodeMixShader")
    L.new(alpha.outputs["Result"], mix.inputs["Fac"])
    L.new(tr.outputs[0], mix.inputs[1])
    L.new(em.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], out.inputs["Surface"])
    return mat, noise.inputs["W"], wave.inputs["Phase Offset"] if "Phase Offset" in wave.inputs else noise.inputs["W"]


def image_seq_material(name: str, seq_dir: Path, frame_start: int, strength: float = 1.0) -> bpy.types.Material:
    mat, nt = new_mat(name, method="DITHERED")
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tex = nt.nodes.new("ShaderNodeTexImage")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = strength
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    files = sorted(seq_dir.glob("screen_*.png"))
    if files:
        img = bpy.data.images.load(str(files[0]))
        img.source = "SEQUENCE"
        tex.image = img
        u = tex.image_user
        u.frame_start = frame_start
        u.frame_offset = 0
        u.frame_duration = len(files)
        u.use_auto_refresh = True
    return mat


def sprite_texture(name: str) -> bpy.types.Image:
    """Multi-lobe feathered vapor puff (CryoVaporSystem canvas)."""
    size = 96
    img = bpy.data.images.new(name, size, size, alpha=True)
    lobes = [(48, 48, 40, 0.34), (33, 51, 27, 0.26), (63, 51, 27, 0.26), (48, 34, 28, 0.28)]
    px = []
    for j in range(size):
        y = size - 1 - j
        for i in range(size):
            a = 0.0
            for cx, cy, r, la in lobes:
                d = math.hypot(i - cx, y - cy) / r
                if d < 1.0:
                    a += la * (1.0 - d) ** 1.6
            px.extend((0.86, 0.95, 1.0, min(1.0, a)))
    img.pixels.foreach_set(px)
    img.pack()
    return img


def vapor_material(img: bpy.types.Image) -> bpy.types.Material:
    mat, nt = new_mat("CryoVapor")
    n, L = nt.nodes, nt.links
    out = n.new("ShaderNodeOutputMaterial")
    tex = n.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "CLIP"
    info = n.new("ShaderNodeObjectInfo")
    mul = n.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    L.new(tex.outputs["Alpha"], mul.inputs[0])
    L.new(info.outputs["Alpha"], mul.inputs[1])
    em = n.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*hex_lin("#e2f6ff"), 1.0)
    em.inputs["Strength"].default_value = 1.15
    tr = n.new("ShaderNodeBsdfTransparent")
    mix = n.new("ShaderNodeMixShader")
    L.new(mul.outputs[0], mix.inputs["Fac"])
    L.new(tr.outputs[0], mix.inputs[1])
    L.new(em.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], out.inputs["Surface"])
    return mat


# ----------------------------------------------------------------------------- strawberry & ice
class NodeKit:
    """Tiny node-building helper for the procedural fruit / ice / frost shaders."""

    def __init__(self, nt: bpy.types.NodeTree):
        self.nt, self.n, self.L = nt, nt.nodes, nt.links

    def node(self, kind: str, **inputs: Any) -> bpy.types.Node:
        nd = self.n.new(kind)
        for k, v in inputs.items():
            if k.startswith("_"):
                setattr(nd, k[1:], v)
            else:
                nd.inputs[k].default_value = v
        return nd

    def math(self, op: str, a: Any, b: Any = None, c: Any = None, clamp: bool = False) -> bpy.types.NodeSocket:
        nd = self.n.new("ShaderNodeMath")
        nd.operation = op
        nd.use_clamp = clamp
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, bpy.types.NodeSocket):
                self.L.new(v, nd.inputs[i])
            else:
                nd.inputs[i].default_value = v
        return nd.outputs[0]

    def mix_rgb(self, fac: Any, a: Any, b: Any, blend: str = "MIX") -> bpy.types.NodeSocket:
        nd = self.n.new("ShaderNodeMix")
        nd.data_type = "RGBA"
        nd.blend_type = blend
        for ident, v in (("Factor_Float", fac), ("A_Color", a), ("B_Color", b)):
            s_ = socket(nd, ident)
            if isinstance(v, bpy.types.NodeSocket):
                self.L.new(v, s_)
            elif isinstance(v, (int, float)):
                s_.default_value = v
            else:
                s_.default_value = (*v[:3], 1.0)
        return socket(nd, "Result_Color", out=True)

    def link(self, a: bpy.types.NodeSocket, b: bpy.types.NodeSocket) -> None:
        self.L.new(a, b)


def principled(kit: NodeKit) -> bpy.types.Node:
    out = kit.node("ShaderNodeOutputMaterial")
    bsdf = kit.node("ShaderNodeBsdfPrincipled")
    kit.link(bsdf.outputs[0], out.inputs["Surface"])
    return bsdf


def set_input(bsdf: bpy.types.Node, names: Sequence[str], value: Any) -> None:
    for nm in names:
        if nm in bsdf.inputs:
            bsdf.inputs[nm].default_value = value
            return


def strawberry_materials() -> tuple[list[bpy.types.NodeSocket], bpy.types.NodeSocket, bpy.types.NodeSocket]:
    """Real-fruit strawberry: tip-to-shoulder color, seeded dimpled skin, translucent flesh, wet gloss.
    `frost` grows feathery white frost over the skin; `mush` darkens it into soft, wet, collapsing fruit.
    Returns the frost and mush factor sockets (baked per frame)."""
    O = bpy.data.objects
    mat, nt = new_mat("StrawberryFlesh", method="DITHERED")
    k = NodeKit(nt)
    bsdf = principled(k)
    coords = k.node("ShaderNodeTexCoord")
    sep = k.node("ShaderNodeSeparateXYZ")
    k.link(coords.outputs["Object"], sep.inputs[0])
    height = k.math("MULTIPLY", sep.outputs["Z"], 1 / 0.345, clamp=True)
    ramp_n = k.node("ShaderNodeValToRGB")
    els = ramp_n.color_ramp.elements
    els[0].position, els[0].color = 0.0, (*hex_lin("#6d0712"), 1)
    els[1].position, els[1].color = 1.0, (*hex_lin("#e9c48f"), 1)
    for pos, col in ((0.38, "#9c0a18"), (0.72, "#c41526"), (0.86, "#d63a3c")):
        e = els.new(pos)
        e.color = (*hex_lin(col), 1)
    k.link(height, ramp_n.inputs["Fac"])
    vor = k.node("ShaderNodeTexVoronoi", Scale=52.0)
    k.link(coords.outputs["Object"], vor.inputs["Vector"])
    seed = k.math("SUBTRACT", 1.0, k.math("MULTIPLY", vor.outputs["Distance"], 4.2), clamp=True)
    seed = k.math("POWER", seed, 1.5)
    color = k.mix_rgb(k.math("MULTIPLY", seed, 0.85), ramp_n.outputs["Color"], hex_lin("#e0b24a"))

    frost_v = k.node("ShaderNodeValue")
    frost_v.label = "frost"
    mush_v = k.node("ShaderNodeValue")
    mush_v.label = "mush"
    fnoise = k.node("ShaderNodeTexNoise", Scale=26.0, Detail=12.0, Roughness=0.62)
    k.link(coords.outputs["Object"], fnoise.inputs["Vector"])
    # Patchy rime: frost creeps in from noise peaks and tops out around 40% coverage, so the red still reads.
    thresh = k.math("MULTIPLY_ADD", frost_v.outputs[0], -0.16, 0.66)
    frost = k.math("MULTIPLY", k.math("SUBTRACT", fnoise.outputs["Fac"], thresh), 3.6, clamp=True)
    frost = k.math("MULTIPLY", frost, k.math("MINIMUM", k.math("MULTIPLY", frost_v.outputs[0], 3.0), 0.85))
    color = k.mix_rgb(k.math("MULTIPLY", mush_v.outputs[0], 0.75), color, hex_lin("#4a0710"))
    # Shred: the crystals split the skin along jagged cell seams as they burst out.
    crack_v = k.node("ShaderNodeValue")
    crack_v.label = "crack"
    cvor = k.node("ShaderNodeTexVoronoi", Scale=11.0, _feature="DISTANCE_TO_EDGE")
    cwarp = k.node("ShaderNodeTexNoise", Scale=30.0, Detail=4.0)
    k.link(coords.outputs["Object"], cwarp.inputs["Vector"])
    cvec = k.node("ShaderNodeVectorMath", _operation="MULTIPLY_ADD")
    k.link(cwarp.outputs["Color"], cvec.inputs[0])
    cvec.inputs[1].default_value = (0.03, 0.03, 0.03)
    k.link(coords.outputs["Object"], cvec.inputs[2])
    k.link(cvec.outputs[0], cvor.inputs["Vector"])
    crack = k.math("MULTIPLY", k.math("SUBTRACT", 1.0, k.math("MULTIPLY", cvor.outputs["Distance"], 40.0), clamp=True), crack_v.outputs[0])
    color = k.mix_rgb(k.math("MULTIPLY", crack, 0.75), color, hex_lin("#4a0812"))
    color = k.mix_rgb(frost, color, hex_lin("#e6f4fb"))
    k.link(color, bsdf.inputs["Base Color"])

    rough = k.math("ADD", 0.30, k.math("MULTIPLY", frost, 0.55))
    rough = k.math("SUBTRACT", rough, k.math("MULTIPLY", mush_v.outputs[0], 0.18), clamp=True)
    k.link(rough, bsdf.inputs["Roughness"])
    set_input(bsdf, ("Subsurface Weight",), 0.35)
    set_input(bsdf, ("Subsurface Radius",), (0.9, 0.12, 0.08))
    set_input(bsdf, ("Subsurface Scale",), 0.03)
    k.link(k.math("SUBTRACT", k.math("ADD", 0.45, k.math("MULTIPLY", mush_v.outputs[0], 0.55)), frost, clamp=True),
           bsdf.inputs["Coat Weight"])
    set_input(bsdf, ("Coat Roughness",), 0.12)

    bump = k.node("ShaderNodeBump", Strength=0.45, Distance=0.004)
    crystal = k.node("ShaderNodeTexVoronoi", Scale=140.0, _feature="F1")
    k.link(coords.outputs["Object"], crystal.inputs["Vector"])
    hgt = k.math("MULTIPLY_ADD", seed, -1.6, k.math("MULTIPLY", crystal.outputs["Distance"], frost))
    hgt = k.math("MULTIPLY_ADD", crack, -2.5, hgt)
    k.link(hgt, bump.inputs["Height"])
    k.link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_mat(O["BerryBody"], mat)
    sub = O["BerryBody"].modifiers.new("Smooth", "SUBSURF")
    sub.levels = sub.render_levels = 2

    leaf, lnt = new_mat("StrawberrySepal", method="DITHERED")
    lk = NodeKit(lnt)
    lb = principled(lk)
    lb.inputs["Base Color"].default_value = (*hex_lin("#3f7f2b"), 1)
    lb.inputs["Roughness"].default_value = 0.55
    set_input(lb, ("Subsurface Weight",), 0.2)
    lfrost = lk.node("ShaderNodeValue")
    lk.link(lk.mix_rgb(lk.math("MULTIPLY", lfrost.outputs[0], 0.35), hex_lin("#2f6a22"), hex_lin("#cfe3ea")), lb.inputs["Base Color"])
    for o in O:
        if o.name.startswith(("BerryLeaf_", "BerryStem")):
            set_mat(o, leaf)
            o.modifiers.new("Smooth", "SUBSURF").levels = 1

    # Collapsed fruit: lumpy wet pulp with seeds + a thin glossy juice puddle.
    pulp, pnt = new_mat("StrawberryPulp", method="DITHERED")
    pk = NodeKit(pnt)
    pb = principled(pk)
    pc = pk.node("ShaderNodeTexCoord")
    pn = pk.node("ShaderNodeTexNoise", Scale=18.0, Detail=6.0)
    pk.link(pc.outputs["Object"], pn.inputs["Vector"])
    pv = pk.node("ShaderNodeTexVoronoi", Scale=40.0)
    pk.link(pc.outputs["Object"], pv.inputs["Vector"])
    pseed = pk.math("POWER", pk.math("SUBTRACT", 1.0, pk.math("MULTIPLY", pv.outputs["Distance"], 6.0), clamp=True), 2.0)
    pcol = pk.mix_rgb(pn.outputs["Fac"], hex_lin("#5c0a13"), hex_lin("#a3182a"))
    pcol = pk.mix_rgb(pk.math("MULTIPLY", pseed, 0.8), pcol, hex_lin("#c99a3c"))
    pk.link(pcol, pb.inputs["Base Color"])
    pb.inputs["Roughness"].default_value = 0.16
    set_input(pb, ("Coat Weight",), 1.0)
    set_input(pb, ("Coat Roughness",), 0.06)
    set_input(pb, ("Subsurface Weight",), 0.4)
    set_input(pb, ("Subsurface Radius",), (0.9, 0.1, 0.08))
    set_input(pb, ("Subsurface Scale",), 0.02)
    pbump = pk.node("ShaderNodeBump", Strength=0.6, Distance=0.006)
    pk.link(pk.math("ADD", pn.outputs["Fac"], pk.math("MULTIPLY", pseed, -0.5)), pbump.inputs["Height"])
    pk.link(pbump.outputs["Normal"], pb.inputs["Normal"])
    tex = bpy.data.textures.new("PulpLumps", "CLOUDS")
    tex.noise_scale = 0.035
    for o in O:
        if o.name.startswith("MushLobe_"):
            set_mat(o, pulp)
            o.modifiers.new("Smooth", "SUBSURF").levels = 2
            disp = o.modifiers.new("Lumps", "DISPLACE")
            disp.texture = tex
            disp.texture_coords = "GLOBAL"
            disp.strength = 0.012
        elif o.name.startswith("MushLeaf_"):
            wilted = bpy.data.materials.get("WiltedSepal") or glass_mat("WiltedSepal", "#3e5a22", 1.0)
            wilted.surface_render_method = "DITHERED"
            set_mat(o, wilted)
    juice, _ = emissive_alpha_mat("JuicePuddle", hex_lin("#5a0612"), 0.0, 0.0)
    jnt = juice.node_tree
    jnt.nodes.clear()
    jk = NodeKit(jnt)
    jb = principled(jk)
    jb.inputs["Base Color"].default_value = (*hex_lin("#7a0b18"), 1)
    jb.inputs["Roughness"].default_value = 0.05
    jb.inputs["Alpha"].default_value = 0.82
    set_input(jb, ("Coat Weight",), 1.0)
    me = bpy.data.meshes.new("JuicePuddle")
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, radius=0.17, segments=48)
    for v in bm.verts:  # irregular spill edge
        a = math.atan2(v.co.y, v.co.x)
        rr = 1.0 + 0.10 * math.sin(3 * a + 0.7) + 0.06 * math.sin(7 * a + 2.0)
        v.co.x *= rr
        v.co.y *= rr * 0.92
    bm.to_mesh(me)
    bm.free()
    me.materials.append(juice)
    pud = bpy.data.objects.new("JuicePuddle", me)
    bpy.context.scene.collection.objects.link(pud)
    pud.parent = O["StrawberryMush"]
    pud.location = (0.0, 0.0, 0.003)
    pud.visible_shadow = False

    return [frost_v.outputs[0], lfrost.outputs[0]], mush_v.outputs[0], crack_v.outputs[0]


def ice_crystals() -> None:
    """Jagged ice crystals: faceted clear ice with bright refracting edges. The 14 modeled shards are joined by
    smaller rotated copies so the eruption reads as a crystal growth bursting through the fruit, not a few spikes."""
    import random

    O = bpy.data.objects
    mat, nt = new_mat("ClearIce")
    k = NodeKit(nt)
    bsdf = principled(k)
    bsdf.inputs["Base Color"].default_value = (*hex_lin("#eaf8ff"), 1)
    bsdf.inputs["Roughness"].default_value = 0.04
    set_input(bsdf, ("IOR",), 1.31)
    set_input(bsdf, ("Coat Weight",), 1.0)
    lw = k.node("ShaderNodeLayerWeight", Blend=0.25)
    edge = k.math("POWER", lw.outputs["Fresnel"], 1.4)
    k.link(k.math("ADD", 0.30, k.math("MULTIPLY", edge, 0.65), clamp=True), bsdf.inputs["Alpha"])
    bsdf.inputs["Emission Color"].default_value = (*hex_lin("#bfefff"), 1)
    k.link(k.math("MULTIPLY", edge, 1.4), bsdf.inputs["Emission Strength"])
    noise = k.node("ShaderNodeTexNoise", Scale=60.0, Detail=4.0)
    bump = k.node("ShaderNodeBump", Strength=0.25)
    k.link(noise.outputs["Fac"], bump.inputs["Height"])
    k.link(bump.outputs["Normal"], bsdf.inputs["Normal"])

    shards = [o for o in O if o.name.startswith("IceShard_")]
    rng = random.Random(2026)
    for o in shards:
        o.matrix_basis = Matrix.Scale(0.72, 4) @ o.matrix_basis
    for i in range(24):
        src = shards[i % len(shards)]
        c = src.copy()
        c.data = src.data
        c.name = f"IceShardChip_{i}"
        for col in src.users_collection:
            col.objects.link(c)
        rot = Matrix.Rotation(rng.uniform(0, math.tau), 4, "Z") @ Matrix.Rotation(rng.uniform(-0.5, 0.6), 4, "X")
        c.matrix_basis = rot @ Matrix.Scale(rng.uniform(0.45, 0.8), 4) @ src.matrix_basis
    for o in O:
        if o.name.startswith(("IceShard_", "IceShardChip_")):
            set_mat(o, mat)
            o.visible_shadow = False
            for poly in o.data.polygons:
                poly.use_smooth = False


def frosted_steel() -> None:
    """Replace the wavy painted 'steel-frost' with cold steel under patchy, sparkling hoarfrost."""
    mat, nt = new_mat("FrostedSteel", method="DITHERED")
    k = NodeKit(nt)
    bsdf = principled(k)
    coords = k.node("ShaderNodeTexCoord")
    noise = k.node("ShaderNodeTexNoise", Scale=22.0, Detail=12.0, Roughness=0.7)
    k.link(coords.outputs["Object"], noise.inputs["Vector"])
    mask = k.math("MULTIPLY_ADD", noise.outputs["Fac"], 2.4, -0.55, clamp=True)
    sparkle = k.node("ShaderNodeTexVoronoi", Scale=260.0)
    k.link(coords.outputs["Object"], sparkle.inputs["Vector"])
    k.link(k.mix_rgb(mask, hex_lin("#8fa2b2"), hex_lin("#dfeaf1")), bsdf.inputs["Base Color"])
    k.link(k.math("SUBTRACT", 0.85, k.math("MULTIPLY", mask, 0.85), clamp=True), bsdf.inputs["Metallic"])
    k.link(k.math("ADD", 0.30, k.math("MULTIPLY", mask, 0.55)), bsdf.inputs["Roughness"])
    bump = k.node("ShaderNodeBump", Strength=0.35, Distance=0.003)
    k.link(k.math("MULTIPLY", k.math("ADD", noise.outputs["Fac"], k.math("MULTIPLY", sparkle.outputs["Distance"], 0.6)), mask), bump.inputs["Height"])
    k.link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    for o in bpy.data.objects:
        if o.type == "MESH" and any(sl.material and sl.material.name.startswith("steel-frost") for sl in o.material_slots):
            for sl in o.material_slots:
                if sl.material and sl.material.name.startswith("steel-frost"):
                    sl.material = mat


# ----------------------------------------------------------------------------- scene builders
def cube_cutter_mesh() -> bpy.types.Mesh:
    me = bpy.data.meshes.new("PoleCutter")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    bm.to_mesh(me)
    bm.free()
    return me


def plane_mesh(name: str, size: float) -> bpy.types.Mesh:
    me = bpy.data.meshes.new(name)
    h = size / 2
    me.from_pydata([(-h, -h, 0), (h, -h, 0), (h, h, 0), (-h, h, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for loop, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = co
    return me


def sphere_mesh(name: str, radius: float) -> bpy.types.Mesh:
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=radius)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(me)
    bm.free()
    return me


def link(obj: bpy.types.Object, coll: bpy.types.Collection) -> bpy.types.Object:
    coll.objects.link(obj)
    obj.visible_shadow = False
    return obj


class VaporSystem:
    """Port of CryoVaporSystem: camera-facing feathered puffs that rise, spread and curl down."""

    def __init__(self, name: str, coll: bpy.types.Collection, cam: bpy.types.Object, mat: bpy.types.Material, count: int, size: float, seed: int):
        self.seed = seed
        self.items: list[tuple[bpy.types.Object, bpy.types.Object]] = []
        me = plane_mesh(f"{name}_Puff", size)
        me.materials.append(mat)
        for i in range(count):
            holder = link(bpy.data.objects.new(f"{name}_{i}", None), coll)
            con = holder.constraints.new("TRACK_TO")
            con.target = cam
            con.track_axis = "TRACK_Z"
            con.up_axis = "UP_Y"
            puff = link(bpy.data.objects.new(f"{name}_{i}_Puff", me), coll)
            puff.parent = holder
            self.items.append((holder, puff))

    def bake(self, frames: range, origin_fn: Callable[[float], Sequence[float]], gain_fn: Callable[[float], float], *,
             life: float, spread: float, rise: float, drop: float, max_op: Callable[[float], float] | float) -> None:
        start = frames.start + 1
        for i, (holder, puff) in enumerate(self.items):
            h = lambda s: hash01(i, self.seed + s)  # noqa: E731
            off, ang = h(3) * life, h(11) * math.tau
            spd = (0.42 + 0.58 * h(17)) * spread
            vx, vz = math.cos(ang) * spd, math.sin(ang) * spd * 0.55
            vy = (0.5 + 0.6 * h(23)) * rise
            spin = (h(29) - 0.5) * 1.4
            locs, scales, cols, rots, hide = [], [], [], [], []
            for f in frames:
                t = f / FPS
                age = ((t + off) % life + life) % life
                u = age / life
                o = origin_fn(t)
                # three: (x + vx*age, y + vy*age - drop*age^2/2, z + vz*age)
                locs.append((o[0] + vx * age, o[1] - vz * age, o[2] + vy * age - 0.5 * drop * age * age))
                s = 0.55 + u * 1.15
                scales.append((s, s, s))
                rots.append((0.0, 0.0, spin * age))
                fade = u / 0.22 if u < 0.22 else max(0.0, 1.0 - (u - 0.45) / 0.55)
                mo = max_op(t) if callable(max_op) else max_op
                g = gain_fn(t)
                cols.append((1.0, 1.0, 1.0, fade * mo * g))
                hide.append(1.0 if g <= 0.01 else 0.0)
            bake(holder, "location", locs, start=start)
            bake(holder, "scale", scales, start=start)
            bake(puff, "rotation_euler", rots, start=start)
            bake(puff, "color", cols, start=start)
            # Hidden before and after the span, gain-gated inside it.
            bake(puff, "hide_render", [1.0] * frames.start + hide + [1.0] * max(0, N - frames.stop), interp="CONSTANT")


def light_shaft(name: str, coll: bpy.types.Collection, top: Sequence[float], bot: Sequence[float], r_top: float, r_bot: float, color: str, opacity: float) -> None:
    """Port of addLightShaft: soft additive cone, bright core fading to the rim and toward the floor."""
    top_v, bot_v = Vector(three(top)), Vector(three(bot))
    h = (top_v - bot_v).length
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, cap_tris=False, segments=40, radius1=r_bot, radius2=r_top, depth=h)
    bm.to_mesh(me)
    bm.free()
    obj = link(bpy.data.objects.new(name, me), coll)
    obj.location = (top_v + bot_v) / 2
    mat, nt = new_mat(f"{name}Mat")
    n, L = nt.nodes, nt.links
    out = n.new("ShaderNodeOutputMaterial")
    lw = n.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5
    core = n.new("ShaderNodeMath")
    core.operation = "SUBTRACT"
    core.inputs[0].default_value = 1.0
    L.new(lw.outputs["Facing"], core.inputs[1])
    coords = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    L.new(coords.outputs["Generated"], sep.inputs[0])
    vfade = n.new("ShaderNodeMath")
    vfade.operation = "POWER"
    vfade.inputs[1].default_value = 0.8
    L.new(sep.outputs["Z"], vfade.inputs[0])
    k = n.new("ShaderNodeMath")
    k.operation = "MULTIPLY"
    L.new(core.outputs[0], k.inputs[0])
    L.new(vfade.outputs[0], k.inputs[1])
    k2 = n.new("ShaderNodeMath")
    k2.operation = "MULTIPLY"
    k2.inputs[1].default_value = opacity * 2.2
    L.new(k.outputs[0], k2.inputs[0])
    em = n.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*hex_lin(color), 1.0)
    L.new(k2.outputs[0], em.inputs["Strength"])
    tr = n.new("ShaderNodeBsdfTransparent")
    add = n.new("ShaderNodeAddShader")
    L.new(tr.outputs[0], add.inputs[0])
    L.new(em.outputs[0], add.inputs[1])
    L.new(add.outputs[0], out.inputs["Surface"])
    obj.data.materials.append(mat)


def point_light(name: str, pos3: Sequence[float], color: str, watts: float, radius: float = 0.12, shadow: bool = False) -> bpy.types.Object:
    data = bpy.data.lights.new(name, "POINT")
    data.color = hex_lin(color)
    data.energy = watts
    data.shadow_soft_size = radius
    data.use_shadow = shadow
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = three(pos3)
    return obj


# ----------------------------------------------------------------------------- characters
VISITOR = {
    "seed": 101,
    "outfit": {"style": "casual", "primary": "#4c7291", "secondary": "#d8ab62", "accent": "#2b3d4f"},
    "headgear": {"hair": "parted", "hairColor": "#36252a"},
}
DOCTOR = {
    "seed": 204,
    "outfit": {"style": "office", "primary": "#eaeff5", "secondary": "#395e7a", "accent": "#233645"},
    "headgear": {"hair": "bob", "hairColor": "#2d2228", "accessories": ["round_glasses"]},
}
TECH = {
    "seed": 309,
    "outfit": {"style": "jumpsuit", "primary": "#326378", "secondary": "#72dfff", "accent": "#e8b34f", "label": "TECH"},
    "headgear": {"hair": "tuft", "hairColor": "#35282c"},
}

# Active (visible) spans in seconds; cards are hidden and not drawn outside them.
SPANS = {
    "visitor": (0.0, 4.3),
    "harness": (2.6, 12.2),
    "patient": (10.3, 18.9),
    "doctor": (10.3, 18.9),
    "tech": (10.3, D["duration"]),
    "cutaway": (28.8, D["duration"]),
}
SCREEN_SPANS = {"ecg": (10.3, 18.9), "head": (58.5, D["duration"])}
COOL_TINT = blender_card.card_tint((0.94, 0.98, 1.04))
WARM_TINT = blender_card.card_tint((1.03, 0.98, 0.92))


def frames_in(name: str) -> range:
    a, b = SPANS[name]
    return range(max(0, at(a)), min(N, at(b) + 1))


def pose_actors(scene: bpy.types.Scene, cam: bpy.types.Object, cam_pos: dict[int, Vector]) -> dict[str, blender_card.BlenderCardActor]:
    actors: dict[str, blender_card.BlenderCardActor] = {}

    def make(name: str, spec: dict, scale: float, contact: bool = True) -> blender_card.BlenderCardActor:
        a = blender_card.BlenderCardActor(
            name, spec, scene=scene, camera=cam, camera_positions=cam_pos,
            scale=scale, emission=1.15, contact_blob=contact,
        )
        actors[name] = a
        return a

    # 1. Bay 1 visitor: grins and points at the $220,000 sci-fi pod.
    vis = make("visitor", VISITOR, 0.94)
    for f in frames_in("visitor"):
        t = f / FPS
        vis.pose(f + 1, at=three((-6.02, 0.0, -0.35)), tint=COOL_TINT, t=t, turn=34, look=0.72,
                 expr="teeth_grin" if t < 2.2 else "smile", leftArm="hip", rightArm="point", light=-2.2)

    # 2. Flipped upside down in the hoist harness: the card rolls with the 3D harness about its pivot.
    har = make("harness", VISITOR, 0.92, contact=False)
    pivot = Vector((-1.95, 0.55, 1.45))
    for f in frames_in("harness"):
        t = f / FPS
        p = ramp(t, B["flipStart"], B["flipEnd"])
        th = math.pi * p
        sole = pivot + Vector((0.90 * math.sin(th), -0.06, -0.90 * math.cos(th)))
        har.pose(f + 1, at=sole, yaw=0.0, roll=math.degrees(th), show_contact=False, tint=COOL_TINT, t=t, facing=0,
                 expr="nervous" if p < 0.25 else "shock" if p < 0.7 else "dazed", sweat=p > 0.35,
                 leftArm="shrug" if p > 0.2 else "rest", rightArm="raise" if p > 0.2 else "rest", light=-2.2 + math.pi * p)

    # 3. Standby bed: lying on the pillow under the blanket, breathing until the flatline.
    pat = make("patient", VISITOR, 0.82, contact=False)
    roll = PATIENT_ROLL  # lying on his back, head on the pillow, drawn in profile so his face points at the ceiling
    for f in frames_in("patient"):
        t = f / FPS
        dead = ramp(t, B["flatline"], B["flatline"] + 0.65)
        breath = math.sin(t * 2.8) * (1 - dead)
        r = math.radians(roll)
        head_pivot = Vector((PATIENT_X, PATIENT_Y, PATIENT_Z + 0.005 * breath))
        sole = head_pivot + Vector((1.05 * math.sin(r), 0.0, -1.05 * math.cos(r)))
        pat.pose(f + 1, at=sole, roll=roll, show_contact=False, tint=WARM_TINT, t=t, hideLegs=True, blink=1,
                 expr="deadpan" if dead > 0.5 else "nervous", tilt=0, turn=PATIENT_TURN,
                 leftArm="rest", rightArm="rest", light=-1.8)

    doc = make("doctor", DOCTOR, 0.98)
    for f in frames_in("doctor"):
        t = f / FPS
        dead = ramp(t, B["flatline"], B["flatline"] + 0.65)
        doc.pose(f + 1, at=three((2.52, 0.0, -1.76)), tint=WARM_TINT, t=t, turn=-32, look=-0.42, lookDown=0.28,
                 expr="deadpan" if dead > 0.5 else "skeptical", leftArm="rest", rightArm="hold_prop",
                 rightProp="clipboard", light=-2.1)

    # 4. Lab tech: watches the standby bay, then (off camera) is at the Bay 3 refill valve.
    tech = make("tech", TECH, 0.96)
    valve = (12.10, VALVE_Y, 1.48)
    for f in frames_in("tech"):
        t = f / FPS
        at_bay3 = t >= 22.5
        step = ramp(t, B["flatline"] + 0.1, B["flatline"] + 0.9)
        pos = three((11.82, 0.0, -0.52)) if at_bay3 else three((3.36 - 0.22 * step, 0.0, -0.40))
        reach = ramp(t, B["refillStart"] - 0.45, B["refillStart"] + 0.15) * (1 - ramp(t, B["refillEnd"], B["refillEnd"] + 0.65))
        kw: dict[str, Any] = {}
        if reach > 0.02:
            kw["reach_world"] = {"side": 1, "target": valve, "amount": reach, "lockTip": True}
        tech.pose(f + 1, at=pos, tint=COOL_TINT, t=t, turn=34 if at_bay3 else -34, look=0.62 if at_bay3 else -0.72,
                  expr="determined" if t > B["refillStart"] else "deadpan", leftArm="rest", rightArm="rest", light=-2.2, **kw)

    # 5. Cutaway dewar: lowered head-first into the LN2 on the outer rack, feet up.
    cut = make("cutaway", VISITOR, 0.88, contact=False)
    for f in frames_in("cutaway"):
        t = f / FPS
        y = lerp(3.45, 1.20, ramp(t, B["lowerStart"], B["lowerEnd"]))
        thaw = ramp(t, 47.2, 50.8) * (1 - ramp(t, 54.5, 56.5))
        cut.pose(f + 1, at=(10.43, CUTAWAY_Y, y + 0.88), yaw=0.0, roll=180.0, show_contact=False, tint=COOL_TINT, t=t,
                 facing=0, expr="nervous" if thaw > 0.4 else "deadpan", blink=1, leftArm="rest", rightArm="rest",
                 light=-2.2 + math.pi)
    return actors


# Card plane placement (Blender coords), tuned against EEVEE stills.
PATIENT_X, PATIENT_Y, PATIENT_Z = 2.0, 0.84, 0.955
PATIENT_ROLL, PATIENT_TURN = float(__import__("os").environ.get("PROLL", 86)), float(__import__("os").environ.get("PTURN", 90))
CUTAWAY_Y = 1.24
VALVE_Y = 0.80  # refill valve wheel pulled out in front of the supply tank (it used to sit inside the tank wall)


def card_visibility(actors: dict[str, blender_card.BlenderCardActor]) -> None:
    for name, a in actors.items():
        fr = frames_in(name)
        hide = [0.0 if (f in fr) else 1.0 for f in range(N)]
        bake(a.obj, "hide_render", hide, interp="CONSTANT")
        if a.blob is not None:
            bake(a.blob, "hide_render", hide, interp="CONSTANT")


# ----------------------------------------------------------------------------- inside-the-body close-up
# "So they drain your blood and pump in medical antifreeze, cooling you to -320 degrees, like solid glass instead of ice."
# A magnified blood vessel, built far from the facility: red blood cells stream through and drain away, cyan antifreeze
# floods in, the light goes icy, and the tissue cells lining the vessel turn into smooth clear glass (no ice spikes).
VEIN_WIN = (684, 896)                      # 0-based frames shown inside the body
VS = Vector((40.0, 0.0, 5.0))              # vein set origin (Blender)
VEIN_ANGLE = math.radians(52.0)            # vessel axis tilted so the flow runs top-left -> bottom-right in a 9:16 frame
VEIN_R = 0.55
V_DRAIN = (23.35, 24.55)
V_FILL = (24.20, 25.55)
V_COOL = (25.45, 27.30)
V_GLASS = (27.80, 28.85)
V_GLEAM = (28.25, 29.25)


def vein_axis() -> Vector:
    return Vector((math.cos(VEIN_ANGLE), 0.0, -math.sin(VEIN_ANGLE)))


def vein_camera_keys() -> list[dict[str, Any]]:
    def c(s_: float) -> Vector:
        return VS + vein_axis() * s_

    def k(f: int, s_: float, back: float, fov: float, roll: float, dz: float = 0.0) -> dict[str, Any]:
        pos = c(s_) + Vector((0.0, -back, dz))
        look = c(s_ + 0.02)
        to3 = lambda v: [v.x, v.z, -v.y]  # noqa: E731
        return {"f": f, "pos": to3(pos), "look": to3(look), "fov": fov, "roll": roll, "cInf": 5.4}

    return [k(684, -0.40, 3.10, 64.0, 0.0, 0.04), k(704, -0.30, 3.30, 46.0, 0.5, 0.03), k(760, -0.05, 3.25, 45.0, 0.4),
            k(820, 0.22, 3.10, 44.0, -0.3), k(896, 0.46, 2.60, 42.0, -0.6)]


def smooth(x: float, a: float, b: float) -> float:
    u = clamp01((x - a) / (b - a)) if b != a else float(x >= a)
    return u * u * (3 - 2 * u)


def vein_fronts(t: float) -> tuple[float, float]:
    """Blood region is x > front_b (drains away along the flow); antifreeze region is x < front_af."""
    return -3.4 + 6.8 * ramp(t, *V_DRAIN), -3.4 + 6.8 * ramp(t, *V_FILL)


def build_vein_set(fx: bpy.types.Collection) -> list[bpy.types.Object]:
    import random

    rng = random.Random(1907)
    ts = [f / FPS for f in range(N)]
    coll = bpy.data.collections.new("VeinSet")
    bpy.context.scene.collection.children.link(coll)
    rig = link(bpy.data.objects.new("VeinRig", None), coll)
    rig.location = VS
    rig.rotation_euler = (0.0, VEIN_ANGLE, 0.0)
    p_cool = [ramp(t, *V_COOL) for t in ts]
    p_glass = [ramp(t, *V_GLASS) for t in ts]
    lines: list[bpy.types.Object] = []

    def obj(name: str, me: bpy.types.Mesh, loc=(0.0, 0.0, 0.0), parent=rig) -> bpy.types.Object:
        o = link(bpy.data.objects.new(name, me), coll)
        o.parent = parent
        o.location = loc
        return o

    # -- vessel wall (back half) + clear front membrane
    def half_tube(name: str, keep_back: bool, r: float, length: float = 8.0) -> bpy.types.Mesh:
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=False, segments=64, radius1=r, radius2=r, depth=length)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
        doomed = [fc for fc in bm.faces if (fc.calc_center_median().y > 0.02) != keep_back]
        bmesh.ops.delete(bm, geom=doomed, context="FACES")
        for _ in range(2):
            bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) > 0.3], cuts=3)
        bm.to_mesh(me)
        bm.free()
        for poly in me.polygons:
            poly.use_smooth = True
        return me

    wall_mat, wnt = new_mat("VesselWall", method="DITHERED")
    k = NodeKit(wnt)
    wb = principled(k)
    co = k.node("ShaderNodeTexCoord")
    vn = k.node("ShaderNodeTexNoise", Scale=3.0, Detail=6.0)
    k.link(co.outputs["Object"], vn.inputs["Vector"])
    veins = k.node("ShaderNodeTexVoronoi", Scale=2.6, _feature="DISTANCE_TO_EDGE")
    k.link(co.outputs["Object"], veins.inputs["Vector"])
    vline = k.math("SUBTRACT", 1.0, k.math("MULTIPLY", veins.outputs["Distance"], 14.0), clamp=True)
    cool_w = k.node("ShaderNodeValue")
    glass_w = k.node("ShaderNodeValue")
    col = k.mix_rgb(vn.outputs["Fac"], hex_lin("#a3263a"), hex_lin("#e0717a"))
    col = k.mix_rgb(k.math("MULTIPLY", vline, 0.7), col, hex_lin("#5c1230"))
    col = k.mix_rgb(k.math("MULTIPLY", cool_w.outputs[0], 0.55), col, hex_lin("#8fb9d6"))
    col = k.mix_rgb(k.math("MULTIPLY", glass_w.outputs[0], 0.35), col, hex_lin("#d8f3ff"))
    k.link(col, wb.inputs["Base Color"])
    k.link(k.math("SUBTRACT", 0.38, k.math("MULTIPLY", glass_w.outputs[0], 0.32)), wb.inputs["Roughness"])
    set_input(wb, ("Subsurface Weight",), 0.35)
    set_input(wb, ("Subsurface Radius",), (1.0, 0.25, 0.2))
    set_input(wb, ("Subsurface Scale",), 0.05)
    set_input(wb, ("Coat Weight",), 0.6)
    bump = k.node("ShaderNodeBump", Strength=0.35)
    k.link(k.math("ADD", vn.outputs["Fac"], k.math("MULTIPLY", vline, 0.6)), bump.inputs["Height"])
    k.link(bump.outputs["Normal"], wb.inputs["Normal"])
    bake(wnt, sock_path(cool_w.outputs[0]), p_cool)
    bake(wnt, sock_path(glass_w.outputs[0]), p_glass)
    wall_me = half_tube("VesselWallMesh", True, VEIN_R)
    wall_me.materials.append(wall_mat)
    wall = obj("VesselWall", wall_me)
    sol = wall.modifiers.new("Thick", "SOLIDIFY")
    sol.thickness = 0.06
    lines.append(wall)

    mem_mat, mnt = new_mat("VesselMembrane")
    mk = NodeKit(mnt)
    mout = mk.node("ShaderNodeOutputMaterial")
    lw = mk.node("ShaderNodeLayerWeight", Blend=0.4)
    mem = mk.node("ShaderNodeEmission", Strength=0.6)
    mem.inputs["Color"].default_value = (*hex_lin("#ffb3bc"), 1)
    mtr = mk.node("ShaderNodeBsdfTransparent")
    mmix = mk.node("ShaderNodeMixShader")
    mk.link(mk.math("ADD", 0.03, mk.math("MULTIPLY", mk.math("POWER", lw.outputs["Facing"], 2.5), 0.5)), mmix.inputs["Fac"])
    mk.link(mtr.outputs[0], mmix.inputs[1])
    mk.link(mem.outputs[0], mmix.inputs[2])
    mk.link(mmix.outputs[0], mout.inputs["Surface"])
    mem_me = half_tube("VesselMembraneMesh", False, VEIN_R)
    mem_me.materials.append(mem_mat)
    membrane = obj("VesselMembrane", mem_me)
    membrane.visible_shadow = False

    # -- fluid core: blood plasma drains along the flow, cyan antifreeze floods in behind it
    fl_mat, fnt = new_mat("VesselFluid")
    fk = NodeKit(fnt)
    fb = principled(fk)
    fco = fk.node("ShaderNodeTexCoord")
    fsep = fk.node("ShaderNodeSeparateXYZ")
    fk.link(fco.outputs["Object"], fsep.inputs[0])
    fwob = fk.node("ShaderNodeTexNoise", Scale=2.5, Detail=3.0)
    fk.link(fco.outputs["Object"], fwob.inputs["Vector"])
    fx_ = fk.math("ADD", fsep.outputs["X"], fk.math("MULTIPLY_ADD", fwob.outputs["Fac"], 0.5, -0.25))
    front_b = fk.node("ShaderNodeValue")
    front_af = fk.node("ShaderNodeValue")
    glass_f = fk.node("ShaderNodeValue")
    bm_ = fk.math("MULTIPLY", fk.math("SUBTRACT", fx_, front_b.outputs[0]), 5.0, clamp=True)
    bm_ = fk.math("MULTIPLY", fk.math("ADD", bm_, 0.0), 1.0)
    am_ = fk.math("MULTIPLY", fk.math("SUBTRACT", front_af.outputs[0], fx_), 5.0, clamp=True)
    fcol = fk.mix_rgb(bm_, hex_lin("#2a0c16"), hex_lin("#8f0f1d"))
    fcol = fk.mix_rgb(am_, fcol, hex_lin("#55d6ff"))
    fk.link(fcol, fb.inputs["Base Color"])
    fk.link(fk.math("ADD", 0.04, fk.math("ADD", fk.math("MULTIPLY", bm_, 0.20), fk.math("MULTIPLY", am_, 0.26))), fb.inputs["Alpha"])
    fb.inputs["Emission Color"].default_value = (*hex_lin("#4fd8ff"), 1)
    fk.link(fk.math("MULTIPLY", am_, fk.math("ADD", 0.55, fk.math("MULTIPLY", glass_f.outputs[0], 0.5))), fb.inputs["Emission Strength"])
    fb.inputs["Roughness"].default_value = 0.12
    fl_me = bpy.data.meshes.new("VesselFluidMesh")
    bmf = bmesh.new()
    bmesh.ops.create_cone(bmf, cap_ends=True, segments=48, radius1=VEIN_R * 0.95, radius2=VEIN_R * 0.95, depth=7.2)
    bmesh.ops.rotate(bmf, verts=bmf.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
    bmf.to_mesh(fl_me)
    bmf.free()
    fl_me.materials.append(fl_mat)
    fluid = obj("VesselFluid", fl_me)
    fluid.visible_shadow = False
    fronts = [vein_fronts(t) for t in ts]
    bake(fnt, sock_path(front_b.outputs[0]), [fb_ for fb_, _ in fronts])
    bake(fnt, sock_path(front_af.outputs[0]), [fa for _, fa in fronts])
    bake(fnt, sock_path(glass_f.outputs[0]), p_glass)

    # -- tissue cells around the vessel: these are what turn to glass instead of ice
    cell_mat, cnt = new_mat("TissueCell", method="DITHERED")
    ck = NodeKit(cnt)
    cb = principled(ck)
    c_cool, c_glass, c_gleam = ck.node("ShaderNodeValue"), ck.node("ShaderNodeValue"), ck.node("ShaderNodeValue")
    cgeo = ck.node("ShaderNodeNewGeometry")
    cn = ck.node("ShaderNodeTexNoise", Scale=9.0, Detail=5.0)
    ck.link(cgeo.outputs["Position"], cn.inputs["Vector"])
    ccol = ck.mix_rgb(cn.outputs["Fac"], hex_lin("#e9b9ba"), hex_lin("#f7dcd6"))
    ccol = ck.mix_rgb(ck.math("MULTIPLY", c_cool.outputs[0], 0.75), ccol, hex_lin("#a9cde6"))
    ccol = ck.mix_rgb(c_glass.outputs[0], ccol, hex_lin("#e6f8ff"))
    ck.link(ccol, cb.inputs["Base Color"])
    clw = ck.node("ShaderNodeLayerWeight", Blend=0.3)
    ck.link(ck.math("SUBTRACT", 0.94, ck.math("MULTIPLY", c_glass.outputs[0], ck.math("SUBTRACT", 0.72, ck.math("MULTIPLY", clw.outputs["Fresnel"], 0.6)))), cb.inputs["Alpha"])
    ck.link(ck.math("SUBTRACT", 0.5, ck.math("MULTIPLY", c_glass.outputs[0], 0.47)), cb.inputs["Roughness"])
    set_input(cb, ("Subsurface Weight",), 0.4)
    set_input(cb, ("Subsurface Radius",), (1.0, 0.35, 0.3))
    set_input(cb, ("Subsurface Scale",), 0.05)
    ck.link(c_glass.outputs[0], cb.inputs["Coat Weight"])
    set_input(cb, ("Coat Roughness",), 0.02)
    set_input(cb, ("IOR",), 1.5)
    # Glass rim light + a gleam that sweeps diagonally across every cell at once.
    gdir = ck.node("ShaderNodeVectorMath", _operation="DOT_PRODUCT")
    ck.link(cgeo.outputs["Position"], gdir.inputs[0])
    gdir.inputs[1].default_value = (0.62, 0.0, 0.78)
    gd = ck.math("SUBTRACT", gdir.outputs["Value"], c_gleam.outputs[0])
    gleam = ck.math("EXPONENT", ck.math("MULTIPLY", ck.math("MULTIPLY", gd, gd), -30.0))
    cb.inputs["Emission Color"].default_value = (*hex_lin("#dff7ff"), 1)
    ck.link(ck.math("MULTIPLY", c_glass.outputs[0], ck.math("ADD", ck.math("MULTIPLY", clw.outputs["Fresnel"], 1.1), ck.math("MULTIPLY", gleam, 2.6))), cb.inputs["Emission Strength"])
    cbump = ck.node("ShaderNodeBump", Strength=0.3)
    ck.link(ck.math("MULTIPLY", cn.outputs["Fac"], ck.math("SUBTRACT", 1.0, c_glass.outputs[0])), cbump.inputs["Height"])
    ck.link(cbump.outputs["Normal"], cb.inputs["Normal"])
    bake(cnt, sock_path(c_cool.outputs[0]), p_cool)
    bake(cnt, sock_path(c_glass.outputs[0]), p_glass)
    g_dot0 = VS.dot(Vector((0.62, 0.0, 0.78)))
    bake(cnt, sock_path(c_gleam.outputs[0]), [g_dot0 + lerp(-1.6, 1.6, ramp(t, *V_GLEAM)) if t >= V_GLEAM[0] else g_dot0 - 9.0 for t in ts])

    nuc_mat, nnt = new_mat("CellNucleus", method="DITHERED")
    nk = NodeKit(nnt)
    nb = principled(nk)
    n_cool = nk.node("ShaderNodeValue")
    nk.link(nk.mix_rgb(n_cool.outputs[0], hex_lin("#8a3a70"), hex_lin("#4f6f9e")), nb.inputs["Base Color"])
    nb.inputs["Roughness"].default_value = 0.35
    set_input(nb, ("Subsurface Weight",), 0.3)
    bake(nnt, sock_path(n_cool.outputs[0]), p_cool)

    cell_me = bpy.data.meshes.new("TissueCellMesh")
    bmc = bmesh.new()
    bmesh.ops.create_icosphere(bmc, subdivisions=3, radius=1.0)
    bmc.to_mesh(cell_me)
    bmc.free()
    for poly in cell_me.polygons:
        poly.use_smooth = True
    cell_me.materials.append(cell_mat)
    nuc_me = sphere_mesh("CellNucleusMesh", 0.34)
    nuc_me.materials.append(nuc_mat)
    for side in (1, -1):
        for row in range(3):
            for col_i in range(15):
                x = -3.0 + col_i * 0.42 + (0.21 if row % 2 else 0.0) + rng.uniform(-0.05, 0.05)
                rad = rng.uniform(0.17, 0.22) * (1.0 + 0.15 * row)
                z = side * (VEIN_R + 0.08 + rad + row * 0.40 + rng.uniform(-0.03, 0.03))
                y = rng.uniform(-0.05, 0.25) + row * 0.12
                cell = obj(f"TissueCell_{side}_{row}_{col_i}", cell_me, (x, y, z))
                cell.scale = (rad * rng.uniform(1.0, 1.25), rad * rng.uniform(0.85, 1.0), rad * rng.uniform(0.85, 1.05))
                cell.rotation_euler = (rng.uniform(0, 3), rng.uniform(0, 3), rng.uniform(0, 3))
                nuc = obj(f"{cell.name}_Nucleus", nuc_me, (rng.uniform(-0.2, 0.2), 0.0, rng.uniform(-0.2, 0.2)), parent=cell)
                nuc.visible_shadow = False
                lines.append(cell)

    # -- backdrop: deep tissue beyond the cells
    bd_mat, bnt = new_mat("TissueDeep", method="DITHERED")
    bk = NodeKit(bnt)
    bout = bk.node("ShaderNodeOutputMaterial")
    bem = bk.node("ShaderNodeEmission", Strength=0.55)
    b_cool = bk.node("ShaderNodeValue")
    bnz = bk.node("ShaderNodeTexNoise", Scale=1.6, Detail=4.0)
    bk.link(bk.mix_rgb(b_cool.outputs[0], bk.mix_rgb(bnz.outputs["Fac"], hex_lin("#2c0a14"), hex_lin("#5a1626")), hex_lin("#0c2638")), bem.inputs["Color"])
    bk.link(bem.outputs[0], bout.inputs["Surface"])
    bake(bnt, sock_path(b_cool.outputs[0]), p_cool)
    bd_me = plane_mesh("TissueDeepMesh", 14.0)
    bd_me.materials.append(bd_mat)
    deep = link(bpy.data.objects.new("TissueDeep", bd_me), coll)
    deep.location = VS + Vector((0.0, 1.6, 0.0))
    deep.rotation_euler = (math.pi / 2, 0.0, 0.0)

    # -- red blood cells: biconcave discs tumbling with the flow, then pulled out as the blood drains
    rbc_mat, rnt = new_mat("RedBloodCell", method="DITHERED")
    rk = NodeKit(rnt)
    rb = principled(rk)
    rb.inputs["Base Color"].default_value = (*hex_lin("#c3121f"), 1)
    rb.inputs["Roughness"].default_value = 0.28
    set_input(rb, ("Subsurface Weight",), 0.35)
    set_input(rb, ("Subsurface Radius",), (1.0, 0.2, 0.15))
    set_input(rb, ("Subsurface Scale",), 0.03)
    set_input(rb, ("Coat Weight",), 0.5)
    rbc_me = bpy.data.meshes.new("RBCMesh")
    bmr = bmesh.new()
    bmesh.ops.create_uvsphere(bmr, u_segments=32, v_segments=16, radius=1.0)
    for v in bmr.verts:
        rr = math.hypot(v.co.x, v.co.y)
        v.co.z *= 0.42 * (0.30 + 0.70 * rr ** 1.5)
    bmr.to_mesh(rbc_me)
    bmr.free()
    for poly in rbc_me.polygons:
        poly.use_smooth = True
    rbc_me.materials.append(rbc_mat)
    ds = V_DRAIN[0]
    for i in range(90):
        x0 = rng.uniform(-3.0, 3.0)
        rr, aa = 0.40 * math.sqrt(rng.random()), rng.uniform(0, math.tau)
        y0, z0 = rr * math.cos(aa), rr * math.sin(aa)
        v = 0.50 + 0.18 * rng.random()
        w1, w2, ph = rng.uniform(-1.6, 1.6), rng.uniform(-1.2, 1.2), rng.uniform(0, math.tau)
        sc = rng.uniform(0.085, 0.105)
        cell = obj(f"RBC_{i}", rbc_me)
        cell.scale = (sc, sc, sc)
        locs, rots, hide = [], [], []
        x_at_ds = ((x0 + v * ds + 3.0) % 6.0) - 3.0
        for t in ts:
            if t < ds:
                x = ((x0 + v * t + 3.0) % 6.0) - 3.0
            else:
                dt_ = t - ds
                x = x_at_ds + v * dt_ + 2.4 * dt_ * dt_
            locs.append((x, y0 + 0.03 * math.sin(t * 2.1 + ph), z0 + 0.04 * math.sin(t * 1.7 + ph * 1.3)))
            rots.append((ph + w1 * t, ph * 0.5 + w2 * t, 0.0))
            hide.append(1.0 if (x > 3.2 or not (VEIN_WIN[0] <= round(t * FPS) <= VEIN_WIN[1])) else 0.0)
        bake(cell, "location", locs)
        bake(cell, "rotation_euler", rots)
        bake(cell, "hide_render", hide, interp="CONSTANT")
        lines.append(cell)

    # -- antifreeze: glowing cryoprotectant beads riding in behind the front, then locked still in the glass
    af_mat, _ = emissive_alpha_mat("AntifreezeBead", hex_lin("#9af0ff"), 0.9, 2.2)
    af_me = sphere_mesh("AntifreezeBeadMesh", 0.018)
    af_me.materials.append(af_mat)
    for i in range(46):
        x0 = rng.uniform(-3.0, 3.0)
        rr, aa = 0.45 * math.sqrt(rng.random()), rng.uniform(0, math.tau)
        y0, z0 = rr * math.cos(aa), rr * math.sin(aa)
        v = 0.85 + 0.3 * rng.random()
        bead = obj(f"AFBead_{i}", af_me)
        bead.visible_shadow = False
        tau, prev, locs, hide = 0.0, 0.0, [], []
        for fi, t in enumerate(ts):
            tau += (t - prev) * (1.0 - p_glass[fi])
            prev = t
            x = ((x0 + v * tau + 3.0) % 6.0) - 3.0
            locs.append((x, y0, z0))
            hide.append(0.0 if (t >= V_FILL[0] and x < fronts[fi][1] - 0.06 and VEIN_WIN[0] <= fi <= VEIN_WIN[1]) else 1.0)
        bake(bead, "location", locs)
        bake(bead, "hide_render", hide, interp="CONSTANT")

    # -- lights: warm pink body light that turns icy; a glow inside the vessel that goes red -> cyan
    def area(name: str, off: Sequence[float], size: float) -> bpy.types.Object:
        ld = bpy.data.lights.new(name, "AREA")
        ld.shape, ld.size = "DISK", size
        lo = link(bpy.data.objects.new(name, ld), coll)
        lo.location = VS + Vector(off)
        lo.rotation_euler = (VS - lo.location).to_track_quat("-Z", "Y").to_euler()
        return lo

    key = area("VeinKey", (-1.4, -2.6, 1.9), 2.6)
    key.data.use_shadow = True
    rim = area("VeinRim", (1.6, 1.0, 1.2), 2.0)
    inner_d = bpy.data.lights.new("VeinGlow", "POINT")
    inner_d.shadow_soft_size = 0.4
    inner_d.use_shadow = False
    inner = link(bpy.data.objects.new("VeinGlow", inner_d), coll)
    inner.location = VS + Vector((0.0, -0.1, 0.0))
    kc, ke, rc, re_, gc, ge = [], [], [], [], [], []
    for fi, t in enumerate(ts):
        pc_ = p_cool[fi]
        kc.append(mix3(hex_lin("#ffe0d6"), hex_lin("#bfe6ff"), pc_))
        ke.append(lerp(160.0, 130.0, pc_))
        rc.append(mix3(hex_lin("#ff7a8c"), hex_lin("#5fdcff"), pc_))
        re_.append(lerp(90.0, 150.0, pc_))
        a_ = ramp(t, V_FILL[0] + 0.3, V_FILL[1])
        gc.append(mix3(hex_lin("#ff4a5a"), hex_lin("#5fe2ff"), a_))
        ge.append(lerp(18.0, 4.0, ramp(t, *V_DRAIN)) + 26.0 * a_)
    bake(key.data, "color", kc)
    bake(key.data, "energy", ke)
    bake(rim.data, "color", rc)
    bake(rim.data, "energy", re_)
    bake(inner_d, "color", gc)
    bake(inner_d, "energy", ge)

    # Only render the vein set while the camera is inside the body.
    hide = [0.0 if VEIN_WIN[0] <= f <= VEIN_WIN[1] else 1.0 for f in range(N)]
    for o in coll.objects:
        if o.name.startswith(("RBC_", "AFBead_")):
            continue
        bake(o, "hide_render", hide, interp="CONSTANT")
    bpy.context.view_layer.update()  # light culling reads matrix_world: make it current for the new lights
    return lines


# ----------------------------------------------------------------------------- camera
def bake_camera(scene: bpy.types.Scene, cam: bpy.types.Object) -> tuple[dict[int, Vector], dict[int, Vector]]:
    # The old perfusion-bench keys (704-878) are replaced by the inside-the-body close-up (VEIN_WIN, its own keys);
    # the facility spline holds on the strawberry, then picks up just before the cutaway dewar.
    fac = [k for k in D["camKeys"] if not (VEIN_WIN[0] <= k["f"] <= VEIN_WIN[1])]
    fac += [{"f": VEIN_WIN[0] - 1, "pos": [5.21, 1.445, 0.31], "look": [5.18, 1.05, -1.04], "fov": 37.6, "roll": -0.4, "cInf": 6.2},
            {"f": VEIN_WIN[1] + 1, "pos": [10.40, 2.30, 2.22], "look": [10.58, 1.86, -1.45], "fov": 46.5, "roll": 0.6, "cInf": 5.0}]
    keys = [dict(k, fstop=5.6) for k in sorted(fac, key=lambda k: k["f"])]
    vkeys = [dict(k, fstop=4.0) for k in vein_camera_keys()]
    kicks = [{"f": k["f"], "amp": k.get("amp", 0.085), "roll_deg": k.get("rollDeg", 3.2), "dur": k.get("dur", 7)} for k in D["camKicks"]]
    punches = D["camPunches"]
    cd = cam.data
    cd.type = "PERSP"
    cd.sensor_fit = "VERTICAL"
    cd.clip_start, cd.clip_end = 0.04, 60.0
    cd.dof.use_dof = True
    locs, rots, lens, focus, fst = [], [], [], [], []
    cache: dict[int, Vector] = {}
    looks: dict[int, Vector] = {}
    prev_rot = None
    for f in range(N):
        in_vein = VEIN_WIN[0] <= f <= VEIN_WIN[1]
        st = blender_render.evaluate_camera(f, vkeys if in_vein else keys, fps=FPS, path="spline", kicks=kicks, threejs_coords=True)
        fov = st["fov"]
        for pz in punches:
            age = f - pz["f"]
            if age < 0:
                continue
            i_f, h_f, o_f, dlt = pz.get("inFrames", 4), pz.get("holdFrames", 8), pz.get("outFrames", 10), pz.get("fovDelta", -6)
            if age < i_f:
                fov += dlt * (1 - (1 - age / i_f) ** 3)
            elif age < i_f + h_f:
                fov += dlt
            elif o_f > 0 and age < i_f + h_f + o_f:
                fov += dlt * (1 - ramp(age - i_f - h_f, 0, o_f))
        pos, look = Vector(st["pos"]), Vector(st["look"])
        m =(look - pos).to_track_quat("-Z", "Y").to_matrix().to_4x4()
        if abs(st["roll_deg"]) > 1e-4:
            m = m @ Matrix.Rotation(math.radians(-st["roll_deg"]), 4, "Z")
        e = m.to_euler("XYZ", prev_rot) if prev_rot is not None else m.to_euler("XYZ")
        prev_rot = e
        cd.angle_y = math.radians(fov)
        locs.append(tuple(pos))
        rots.append(tuple(e))
        lens.append(cd.lens)
        focus.append(st["focus_dist"])
        fst.append(st["fstop"])
        cache[f + 1] = pos.copy()
        looks[f + 1] = look.copy()
    bake(cam, "location", locs)
    bake(cam, "rotation_euler", rots)
    bake(cd, "lens", lens)
    bake(cd, "dof.focus_distance", focus)
    bake(cd, "dof.aperture_fstop", fst)
    return cache, looks


# ----------------------------------------------------------------------------- props & vfx
def animate_props(scene: bpy.types.Scene, cam: bpy.types.Object, fx: bpy.types.Collection) -> None:
    O = bpy.data.objects
    ts = [f / FPS for f in range(N)]

    flip_rig(fx)
    # Hook harness flip (three rotation.z = pi*p -> Blender -Y axis).
    bake(O["HookHarnessPivot"], "rotation_euler", [(0.0, -math.pi * ramp(t, B["flipStart"], B["flipEnd"]), 0.0) for t in ts])

    # Standby: blanket breathing stops on the flatline; ECG monitor nudged into frame like the Three.js cut.
    O["ECGMonitor"].location.x = 0.62
    bake(O["GurneyBlanket"], "scale",
         [(1.0, 1.0, 1.0 + 0.032 * math.sin(t * 2.8) * (1 - ramp(t, B["flatline"], B["flatline"] + 0.65))) for t in ts])

    # Strawberry: frost -> radial ice shards -> collapse into mush.
    ice, berry, mush = [], [], []
    ice_hide, berry_hide, mush_hide = [], [], []
    for t in ts:
        frost = ramp(t, B["strawberryFreeze"], B["strawberryShatter"])
        burst = ramp(t, B["strawberryShatter"] - 0.15, B["strawberryShatter"] + 0.55)
        m = ramp(t, B["strawberryMushStart"], B["strawberryMushEnd"])
        # Crystals don't vanish: they melt down into the slumping fruit as it thaws into mush.
        s = max(0.001, burst * (1 - m) ** 0.85)
        ice_vis = s > 0.02 and t < B["lowerStart"]
        ice.append((s, s, s) if ice_vis else (1e-4, 1e-4, 1e-4))
        ice_hide.append(0.0 if ice_vis else 1.0)
        sy, sxz = max(0.06, 1 - 0.94 * m), 1 + 0.36 * m * (1 - m * 0.4)
        berry_vis = m < 0.88 and t < B["lowerStart"]
        berry.append((sxz, sxz, sy) if berry_vis else (1e-4, 1e-4, 1e-4))
        berry_hide.append(0.0 if berry_vis else 1.0)
        ms = max(0.001, m)
        mush_vis = m > 0.01 and t < B["lowerStart"]
        mush.append((ms, ms, max(0.001, 0.55 + 0.45 * m)) if mush_vis else (1e-4, 1e-4, 1e-4))
        mush_hide.append(0.0 if mush_vis else 1.0)
    bake(O["IceCrystalCluster"], "scale", ice)
    bake(O["IceCrystalCluster"], "location",
         [(-0.88, -0.1, 1.15 - 0.14 * ramp(t, B["strawberryMushStart"], B["strawberryMushEnd"])) for t in ts])
    bake(O["StrawberryHero"], "scale", berry)
    bake(O["StrawberryMush"], "scale", mush)

    frost_socks, mush_k, crack_k = strawberry_materials()
    frost_curve = [ramp(t, B["strawberryFreeze"], B["strawberryShatter"]) * (1 - ramp(t, B["strawberryMushStart"] - 0.2, B["strawberryMushEnd"] - 0.2)) for t in ts]
    bake(crack_k.id_data, sock_path(crack_k),
         [ramp(t, B["strawberryShatter"] - 0.08, B["strawberryShatter"] + 0.30) * (1 - 0.5 * ramp(t, B["strawberryMushStart"], B["strawberryMushEnd"])) for t in ts])
    for fs in frost_socks:
        bake(fs.id_data, sock_path(fs), frost_curve)
    bake(mush_k.id_data, sock_path(mush_k), [ramp(t, B["strawberryMushStart"], B["strawberryMushEnd"]) for t in ts])
    ice_crystals()
    # Hide high-subsurf strawberry/mush/ice meshes outside their active span (~75k tris).
    for o in O:
        if o.name.startswith(("BerryBody", "BerryLeaf_", "BerryStem")):
            bake(o, "hide_render", berry_hide, interp="CONSTANT")
        elif o.name.startswith(("MushLobe_", "MushLeaf_", "JuicePuddle")):
            bake(o, "hide_render", mush_hide, interp="CONSTANT")
        elif o.name.startswith(("IceShard_", "IceShardChip_")):
            bake(o, "hide_render", ice_hide, interp="CONSTANT")

    # Splash of juice + ice chips when the shards erupt (ComicParticles "splash").
    burst_frames = range(at(B["strawberryShatter"]), at(B["strawberryShatter"] + 0.7))
    red = bpy.data.materials["JuicePuddle"]  # glossy dark juice, not a flat cartoon red
    icy = bpy.data.materials["ClearIce"]
    origin = Vector(three((5.17, 1.18, -1.05)))
    for i in range(12):
        me = sphere_mesh(f"BerryDrop_{i}", 0.010 if i % 3 else 0.015)
        me.materials.append(red if i % 2 == 0 else icy)
        drop = link(bpy.data.objects.new(f"BerryDrop_{i}", me), fx)
        ang = hash01(i, 71) * math.tau
        spd = (0.45 + 0.55 * hash01(i, 72)) * 0.42
        vz = (0.6 + 0.7 * hash01(i, 73)) * 0.45 * 2.0
        locs, scl, hide = [], [], []
        for f in range(N):
            age = f / FPS - B["strawberryShatter"]
            live = 0.0 <= age <= 0.65
            a = max(0.0, min(age, 0.65))
            locs.append((origin.x + math.cos(ang) * spd * a * 1.6, origin.y + math.sin(ang) * spd * a * 0.7,
                         max(0.99, origin.z + vz * a - 0.5 * 2.2 * a * a)))
            s = max(0.05, 1.0 - a / 0.65)
            scl.append((s, s, s))
            hide.append(0.0 if live else 1.0)
        bake(drop, "location", locs)
        bake(drop, "scale", scl)
        bake(drop, "hide_render", hide, interp="CONSTANT")
    del burst_frames

    # Perfusion: blood drains, antifreeze pumps through the rotor, chamber fills and vitrifies at -320F.
    bake(O["BloodFillPivot"], "scale", [(1, 1, max(0.06, 1 - 0.92 * ramp(t, B["bloodDrainStart"], B["bloodDrainEnd"])) ) for t in ts])
    bake(O["AntifreezeFillPivot"], "scale", [(1, 1, max(0.18, 1 - 0.80 * ramp(t, B["antifreezePumpStart"], B["antifreezePumpEnd"]))) for t in ts])
    bake(O["VitrifiedFillPivot"], "scale",
         [(1, 1, max(0.04, 0.04 + 0.96 * ramp(t, B["antifreezePumpStart"] + 0.15, B["antifreezePumpEnd"] + 0.10))) for t in ts])
    ang, rotor = 0.0, []
    for t in ts:
        spin = ramp(t, B["bloodDrainStart"] - 0.1, B["bloodDrainStart"] + 0.2) * (1 - ramp(t, B["antifreezePumpEnd"], B["antifreezePumpEnd"] + 0.4))
        ang += 6.5 / FPS * spin
        rotor.append((0.0, ang, 0.0))
    bake(O["PumpRotor"], "rotation_euler", rotor)

    led_mat = bpy.data.materials.new("PumpLED")
    led_mat.use_nodes = True
    led_bsdf = next(n for n in led_mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    set_mat(O["PumpStatusLED"], led_mat)
    led_cols, led_k = [], []
    for t in ts:
        if B["bloodDrainStart"] <= t < B["antifreezePumpStart"] + 0.1:
            c, k = hex_lin("#ef4444"), 4.0
        elif B["antifreezePumpStart"] + 0.1 <= t <= B["antifreezePumpEnd"] + 0.4:
            c, k = hex_lin("#38e8ff"), 4.0
        else:
            c, k = hex_lin("#334155"), 0.0
        led_cols.append((*c, 1.0))
        led_k.append(k)
    lnt = led_mat.node_tree
    bake(lnt, sock_path(led_bsdf.inputs["Base Color"]), led_cols, interp="CONSTANT")
    bake(lnt, sock_path(led_bsdf.inputs["Emission Color"]), led_cols, interp="CONSTANT")
    bake(lnt, sock_path(led_bsdf.inputs["Emission Strength"]), led_k, interp="CONSTANT")

    pulse_curves = {
        "BloodPulse": ("#ff4d58", 5, 1.25, (B["bloodDrainStart"], B["bloodDrainEnd"]),
                       [(-0.34, 0.12, 0.05), (-0.23, 0.15, 0.06), (-0.11, 0.24, 0.04)]),
        "AntifreezePulse": ("#7cf2ff", 10, 0.75, (B["antifreezePumpStart"], B["antifreezePumpEnd"] + 0.15),
                            [(0.34, 0.16, -0.10), (0.24, 0.32, -0.06), (0.13, 0.36, 0.01), (0.02, 0.42, 0.01), (-0.08, 0.24, 0.01),
                             (0.12, 0.22, 0.03), (0.26, 0.11, -0.14), (0.56, 0.14, -0.16), (0.76, 0.48, -0.10), (0.84, 0.62, 0.04)]),
    }
    cart = O["PerfusionCart"]
    for name, (col, count, speed, (a, b), pts3) in pulse_curves.items():
        mat, _ = emissive_alpha_mat(f"{name}Mat", hex_lin(col), 1.0, 1.6)
        pts = [three(p) for p in pts3]
        for i in range(count):
            me = sphere_mesh(f"{name}_{i}", 0.020)
            me.materials.append(mat)
            dot = link(bpy.data.objects.new(f"{name}_{i}", me), fx)
            dot.parent = cart
            locs, scl, hide = [], [], []
            for t in ts:
                u = ((t * speed + i / count) % 1 + 1) % 1
                locs.append(catmull_centripetal(pts, u))
                pop = math.sin(math.pi * min(1, u * 5)) * math.sin(math.pi * max(0, 1 - (u - 0.8) * 5))
                s = 0.65 + 0.35 * (pop or 1)
                scl.append((s, s, s))
                hide.append(0.0 if a <= t <= b else 1.0)
            bake(dot, "location", locs)
            bake(dot, "scale", scl)
            bake(dot, "hide_render", hide, interp="CONSTANT")

    vit, vnt = new_mat("VitrifiedGlass")
    vb = vnt.nodes.new("ShaderNodeBsdfPrincipled")
    vout = vnt.nodes.new("ShaderNodeOutputMaterial")
    vnt.links.new(vb.outputs[0], vout.inputs["Surface"])
    set_mat(O["VitrifiedFillMesh"], vit)
    O["VitrifiedFillMesh"].visible_shadow = False
    vc, ve, vk, va, vr = [], [], [], [], []
    for t in ts:
        p = ramp(t, B["vitrifyCoolStart"], B["vitrifyCoolEnd"])
        vc.append((*mix3(hex_lin("#2ec2eb"), hex_lin("#c6f4ff"), p), 1.0))
        ve.append((*mix3(hex_lin("#157fa3"), hex_lin("#8ae8ff"), p), 1.0))
        vk.append(0.5 + 0.35 * p)
        va.append(lerp(0.84, 0.70, p))
        vr.append(lerp(0.24, 0.04, p))
    bake(vnt, sock_path(vb.inputs["Base Color"]), vc)
    bake(vnt, sock_path(vb.inputs["Emission Color"]), ve)
    bake(vnt, sock_path(vb.inputs["Emission Strength"]), vk)
    bake(vnt, sock_path(vb.inputs["Alpha"]), va)
    bake(vnt, sock_path(vb.inputs["Roughness"]), vr)

    # Gauge needle +70F -> -320F (three rotation.z -> Blender -Y).
    bake(O["CryoGaugeNeedle"], "rotation_euler",
         [(0.0, -lerp(2.18, -2.18, ramp(t, B["vitrifyCoolStart"], B["vitrifyCoolEnd"])), 0.0) for t in ts])

    # Utility column: plug sways, breaker clacks OFF and its pilot light dies.
    bake(O["DanglingPlug"], "rotation_euler",
         [(0.0, -0.08 * math.sin(t * 3.1) * ramp(t, 32.6, 33.4) * (1 - ramp(t, 35.0, 35.8)), 0.0) for t in ts])
    bake(O["BreakerTogglePivot"], "rotation_euler",
         [(1.44 * ramp(t, B["breakerFlip"] - 0.05, B["breakerFlip"] + 0.07), 0.0, 0.0) for t in ts])
    bled = bpy.data.materials.new("BreakerLEDLive")
    bled.use_nodes = True
    bb = next(n for n in bled.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    set_mat(O["BreakerLED"], bled)
    bake(bled.node_tree, sock_path(bb.inputs["Base Color"]),
         [(*mix3(hex_lin("#ffbb66"), hex_lin("#1e2631"), ramp(t, B["breakerFlip"] - 0.05, B["breakerFlip"] + 0.07)), 1.0) for t in ts])
    bb.inputs["Emission Color"].default_value = (*hex_lin("#ff9b3d"), 1.0)
    bake(bled.node_tree, sock_path(bb.inputs["Emission Strength"]),
         [6.0 * (1 - ramp(t, B["breakerFlip"] - 0.05, B["breakerFlip"] + 0.07)) for t in ts])

    # Refill valve wheel: pulled forward out of the supply tank wall on a longer bonnet, then spins during the top-up.
    wheel = O["RefillValveWheel"]
    dy = VALVE_Y - 1.02
    wheel.location.y += dy
    bon_me = bpy.data.meshes.new("ValveBonnetMesh")
    bmb = bmesh.new()
    bmesh.ops.create_cone(bmb, cap_ends=True, segments=16, radius1=0.026, radius2=0.026, depth=abs(dy) + 0.14)
    bmesh.ops.rotate(bmb, verts=bmb.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"))
    bmb.to_mesh(bon_me)
    bmb.free()
    bon_me.materials.append(bpy.data.materials["brass"] if "brass" in bpy.data.materials else bpy.data.materials["steel-brushed"])
    bonnet = link(bpy.data.objects.new("ValveBonnet", bon_me), fx)
    bonnet.location = (12.10, VALVE_Y + (abs(dy) + 0.14) / 2, 1.48)
    # Refill valve wheel spins during the weekly top-up.
    bake(O["RefillValveWheel"], "rotation_euler", [(0.0, math.pi * 3.5 * ramp(t, B["refillStart"], B["refillEnd"]), 0.0) for t in ts])

    # Cutaway: rack foot plate rides with the lowered patient; LN2 level curve (one continuous timeline).
    bake(O["RackFootPlate"], "location",
         [(0.0, -0.02, max(1.96, lerp(3.45, 1.20, ramp(t, B["lowerStart"], B["lowerEnd"])) + 0.76)) for t in ts])
    pool_h = [1.94 - 0.14 * ramp(t, 37.5, 41.0) + 0.36 * ramp(t, B["refillStart"], B["refillEnd"]) - 1.20 * ramp(t, B["boilDropStart"], B["boilDropEnd"]) for t in ts]
    boil = [0.45 + 0.55 * ramp(t, 37.5, 40.5) * (1 - ramp(t, 54.0, 55.2)) for t in ts]
    bake(O["LN2Pool"], "scale", [(1.0, 1.0, h) for h in pool_h])
    bake(O["LN2SurfaceGroup"], "location", [(0.0, 0.0, 0.32 + h) for h in pool_h])

    body_mat, body_w = ln2_body_material()
    surf_mat, surf_w, surf_phase = ln2_surface_material()
    set_mat(O["LN2PoolBody"], body_mat)
    set_mat(O["LN2SurfaceDisc"], surf_mat)
    for nm in ("LN2PoolBody", "LN2SurfaceDisc", "LN2Meniscus"):
        O[nm].visible_shadow = False
    # Shimmer / simmer speed rises with the boil gain: integrate phase per frame.
    w_acc, ph_acc, ws, phs = 0.0, 0.0, [], []
    for g in boil:
        w_acc += (0.55 + 0.9 * g) / FPS
        ph_acc += (2.4 + 3.6 * g) / FPS
        ws.append(w_acc)
        phs.append(-ph_acc)
    bake(body_mat.node_tree, sock_path(body_w), ws)
    bake(surf_mat.node_tree, sock_path(surf_w), [w * 1.4 for w in ws])
    if surf_phase is not surf_w:
        bake(surf_mat.node_tree, sock_path(surf_phase), phs)

    # Rising LN2 bubbles (outer tank zone, clear of the center neuro column).
    bub_mat, _ = emissive_alpha_mat("LN2Bubble", hex_lin("#bceeff"), 0.78, 1.3)
    dewar = O["CutawayDewar"]
    span = range(at(28.8), N)
    for i in range(38):
        me = sphere_mesh(f"LN2Bubble_{i}", 0.016)
        me.materials.append(bub_mat)
        bub = link(bpy.data.objects.new(f"LN2Bubble_{i}", me), fx)
        bub.parent = dewar
        locs, scl = [], []
        for f in span:
            t = f / FPS
            h_max = max(0.08, pool_h[f] - 0.02)
            speed = 0.32 + hash01(i, 1) * 0.42 + boil[f] * 0.22
            u = ((t * speed + hash01(i, 2)) % 1 + 1) % 1
            a, rad = hash01(i, 3) * math.tau, 0.28 + hash01(i, 4) * 0.41
            bx = math.cos(a) * rad + math.sin(t * 5.2 + i) * 0.018
            bz = math.sin(a) * rad + math.cos(t * 4.7 + i * 1.3) * 0.018
            if (bx - 0.14) ** 2 + (bz - 0.08) ** 2 < 0.27 ** 2:
                bx, bz = -0.38 + (hash01(i, 5) - 0.5) * 0.36, (hash01(i, 6) - 0.5) * 0.52
            sc = (0.55 + hash01(i, 7) * 0.75) * min(1.0, u / 0.12) * (max(0.01, (1 - u) / 0.10) * 1.3 if u > 0.90 else 1.0)
            locs.append(three((bx, 0.34 + u * h_max, bz)))
            sc = max(0.001, sc)
            scl.append((sc, sc, sc))
        bake(bub, "location", locs, start=span.start + 1)
        bake(bub, "scale", scl, start=span.start + 1)
        bake(bub, "hide_render", [1.0] * span.start + [0.0], interp="CONSTANT")

    # Vapor plumes.
    vmat = vapor_material(sprite_texture("CryoVaporPuff"))
    hook = VaporSystem("HookVapor", fx, cam, vmat, 18, 0.54, 17)
    hook.bake(range(at(2.5), at(12.5)), lambda t: three((-0.65, 3.06, -1.85)), lambda t: 1.0,
              life=2.1, spread=0.48, rise=0.32, drop=0.28, max_op=0.44)
    late = range(at(28.8), N)
    top = VaporSystem("CutawayTopVapor", fx, cam, vmat, 20, 0.58, 42)
    top.bake(late, lambda t: three((10.85, 3.08, -1.55)), lambda t: 1.0, life=2.2, spread=0.58, rise=0.34, drop=0.26,
             max_op=lambda t: 0.38 + 0.14 * boil[min(N - 1, round(t * FPS))])
    surf = VaporSystem("CutawaySurfaceVapor", fx, cam, vmat, 16, 0.44, 88)
    surf.bake(late, lambda t: three((10.50, 0.34 + pool_h[min(N - 1, round(t * FPS))], -1.35)),
              lambda t: 1 - ramp(t, 53.8, 54.8), life=1.5, spread=0.40, rise=0.22, drop=-0.06, max_op=0.40)
    vitv = VaporSystem("VitrifyVapor", fx, cam, vmat, 12, 0.28, 104)
    vitv.bake(range(at(26.0), at(30.1)), lambda t: three((6.89, 1.08, -1.07)),
              lambda t: ramp(t, 26.2, 26.8) * (1 - ramp(t, 29.4, 30.0)), life=1.4, spread=0.26, rise=0.12, drop=0.20, max_op=0.36)
    refv = VaporSystem("RefillVapor", fx, cam, vmat, 12, 0.32, 121)
    refv.bake(range(at(41.0), at(43.5)), lambda t: three((10.95, 3.04, -1.50)),
              lambda t: ramp(t, 41.1, 41.5) * (1 - ramp(t, 42.9, 43.4)), life=1.3, spread=0.30, rise=0.18, drop=0.18, max_op=0.40)


def pod_glass() -> bpy.types.Material:
    """Sci-fi pod canopy: plain clear glass, no glossy highlights; only a faint edge so the shape still reads."""
    mat, nt = new_mat("PodGlassClear")
    k = NodeKit(nt)
    out = k.node("ShaderNodeOutputMaterial")
    lw = k.node("ShaderNodeLayerWeight", Blend=0.15)
    em = k.node("ShaderNodeEmission", Strength=0.35)
    em.inputs["Color"].default_value = (*hex_lin("#cdefff"), 1)
    tr = k.node("ShaderNodeBsdfTransparent")
    mx = k.node("ShaderNodeMixShader")
    k.link(k.math("ADD", 0.015, k.math("MULTIPLY", k.math("POWER", lw.outputs["Facing"], 4.0), 0.22)), mx.inputs["Fac"])
    k.link(tr.outputs[0], mx.inputs[1])
    k.link(em.outputs[0], mx.inputs[2])
    k.link(mx.outputs[0], out.inputs["Surface"])
    return mat


def flip_rig(fx: bpy.types.Collection) -> None:
    """What flips him: the harness hangs from a motorized pivot hub on a rigid hanger arm (not a loose cable).
    The hub turns with the frame, so the 180-degree flip is visibly driven by the machine."""
    O = bpy.data.objects
    piv = O["HookHarnessPivot"]
    pc = piv.matrix_world.translation.copy()
    steel = bpy.data.materials["steel-brushed"]
    dark = bpy.data.materials.get("truss-metal") or steel

    def cyl(name: str, r: float, depth: float, axis: str, mat: bpy.types.Material) -> bpy.types.Mesh:
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=r, radius2=r, depth=depth)
        if axis == "Y":
            bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"))
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mat)
        return me

    O["HookHoistCable"].hide_render = True
    top = 3.68
    arm = link(bpy.data.objects.new("FlipHangerArm", cyl("FlipHangerArmMesh", 0.032, top - pc.z, "Z", steel)), fx)
    arm.location = (pc.x, pc.y + 0.15, (top + pc.z) / 2)
    box_me = bpy.data.meshes.new("FlipMotorMesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(box_me)
    bm.free()
    box_me.materials.append(dark)
    motor = link(bpy.data.objects.new("FlipMotor", box_me), fx)
    motor.location = (pc.x, pc.y + 0.17, pc.z + 0.30)
    motor.scale = (0.16, 0.12, 0.20)
    # Hub turns with the harness (child of the pivot): steel disc, bolt ring and a yellow index stripe.
    hub = link(bpy.data.objects.new("FlipHub", cyl("FlipHubMesh", 0.27, 0.05, "Y", steel)), fx)
    hub.parent = piv
    hub.matrix_parent_inverse = piv.matrix_world.inverted()
    hub.location = (pc.x, pc.y + 0.10, pc.z)
    yellow = bpy.data.materials.new("FlipHubStripe")
    yellow.use_nodes = True
    ybs = next(nd for nd in yellow.node_tree.nodes if nd.type == "BSDF_PRINCIPLED")
    ybs.inputs["Base Color"].default_value = (*hex_lin("#f2b632"), 1)
    stripe_me = bpy.data.meshes.new("FlipHubStripeMesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(stripe_me)
    bm.free()
    stripe_me.materials.append(yellow)
    # Hazard-yellow outer ring (reads around his waist) + index bars that show the hub turning.
    ring_me = bpy.data.meshes.new("FlipHubRingMesh")
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=False, segments=48, radius=0.27)
    bm.to_mesh(ring_me)
    bm.free()
    ring = link(bpy.data.objects.new("FlipHubRing", ring_me), fx)
    ring_me.materials.append(yellow)
    ring.parent = piv
    ring.matrix_parent_inverse = piv.matrix_world.inverted()
    ring.location = (pc.x, pc.y + 0.075, pc.z)
    ring.rotation_euler = (math.pi / 2, 0.0, 0.0)
    sk = ring.modifiers.new("Tube", "SKIN")
    for v in ring_me.skin_vertices[0].data:
        v.radius = (0.022, 0.022)
    sub = ring.modifiers.new("Smooth", "SUBSURF")
    sub.levels = sub.render_levels = 1
    for i, ang in enumerate((0.0, math.pi / 2, math.pi, 1.5 * math.pi)):
        st = link(bpy.data.objects.new(f"FlipHubStripe_{i}", stripe_me), fx)
        st.parent = piv
        st.matrix_parent_inverse = piv.matrix_world.inverted()
        st.location = (pc.x + 0.20 * math.sin(ang), pc.y + 0.07, pc.z + 0.20 * math.cos(ang))
        st.rotation_euler = (0.0, -ang, 0.0)
        st.scale = (0.05, 0.012, 0.12)
    bolt_me = cyl("FlipBoltMesh", 0.016, 0.02, "Y", dark)
    for i in range(8):
        a = i * math.tau / 8 + 0.4
        b_ = link(bpy.data.objects.new(f"FlipHubBolt_{i}", bolt_me), fx)
        b_.parent = piv
        b_.matrix_parent_inverse = piv.matrix_world.inverted()
        b_.location = (pc.x + 0.235 * math.cos(a), pc.y + 0.07, pc.z + 0.235 * math.sin(a))
    axle = link(bpy.data.objects.new("FlipAxle", cyl("FlipAxleMesh", 0.05, 0.12, "Y", steel)), fx)
    axle.location = (pc.x, pc.y + 0.17, pc.z)


def apply_materials() -> None:
    O = bpy.data.objects
    for name, k in (("lab-tile", 0.56), ("linen-white", 0.80), ("steel-frost", 0.70), ("lab-floor", 0.62), ("steel-brushed", 0.80), ("slate-wall", 0.72), ("truss-metal", 0.85)):
        if name in bpy.data.materials:
            darken(bpy.data.materials[name], k)

    clear = glass_mat("ClearGlass", "#9ce0ff", 0.20, "#134866", 0.25)
    vessel = glass_mat("VesselGlass", "#bfeaff", 0.18)
    shard = glass_mat("IceShard", "#b8eeff", 0.70, "#4ec8f5", 0.45)
    partition = glass_mat("PartitionGlass", "#9ccfe8", 0.10)
    for obj in O:
        if obj.type != "MESH":
            continue
        n = obj.name
        if n == "SciFiGlassCanopy":
            set_mat(obj, pod_glass())
        elif n in ("IVBag", "IVLine", "PumpLoopTube"):
            set_mat(obj, clear)
        elif n.startswith("PartitionGlass_"):
            set_mat(obj, partition)
        elif n in ("NeuroColTube", "BloodVesselGlass", "AntifreezeVesselGlass", "VitrifiedChamberGlass", "PumpWindow") or n.startswith("ReagentBottle_"):
            set_mat(obj, vessel)
        elif n.startswith("IceShard_"):
            set_mat(obj, shard)
        else:
            continue
        obj.visible_shadow = False
    frosted_steel()


def attach_screens(fx: bpy.types.Collection) -> None:
    O = bpy.data.objects
    ecg_from, _ = SCREEN_SPANS["ecg"]
    set_mat(O["ECGScreen"], image_seq_material("ECGScreenMat", SCREENS_DIR / "ecg", at(ecg_from) + 1, 1.25))


def ease_out_back(u: float) -> float:
    c1 = 1.70158
    return 1 + (c1 + 1) * (u - 1) ** 3 + c1 * (u - 1) ** 2


HEAD_REVEAL = (59.72, 60.22)  # "only keeps your head": the circle cut-away opens into the canister


def head_reveal_canister(fx: bpy.types.Collection, cam: bpy.types.Object) -> None:
    """$80,000 tier: the hero neuro canister stays plain steel until the narration says "head", then a circular
    cut-away opens in its front and shows the stored 2D head inside, frozen solid."""
    O = bpy.data.objects
    for name in ("HeroCanPortNeck", "HeroCanPortBezel", "NeuroViewport"):
        O[name].hide_render = True
        O[name].hide_viewport = True
    can = O["HeroNeuroCanister"]
    body = O["HeroCanBody"]
    cpos = can.matrix_world.translation.copy()

    mat = body.active_material.copy()
    mat.name = "HeroCanCutaway"
    try:
        mat.surface_render_method = "DITHERED"
    except Exception:
        pass
    mat.use_backface_culling = False
    k = NodeKit(mat.node_tree)
    out = next(nd for nd in k.n if nd.type == "OUTPUT_MATERIAL")
    steel = out.inputs["Surface"].links[0].from_socket
    geo = k.node("ShaderNodeNewGeometry")
    rel = k.node("ShaderNodeVectorMath", _operation="SUBTRACT")
    k.link(geo.outputs["Position"], rel.inputs[0])
    rel.inputs[1].default_value = tuple(cpos)
    sep = k.node("ShaderNodeSeparateXYZ")
    k.link(rel.outputs["Vector"], sep.inputs[0])
    comb = k.node("ShaderNodeCombineXYZ")
    k.link(sep.outputs["X"], comb.inputs["X"])
    k.link(sep.outputs["Z"], comb.inputs["Z"])
    dist = k.node("ShaderNodeVectorMath", _operation="LENGTH")
    k.link(comb.outputs[0], dist.inputs[0])
    radius = k.node("ShaderNodeValue")
    radius.label = "hole_radius"
    front = k.math("LESS_THAN", sep.outputs["Y"], 0.0)
    hole = k.math("MULTIPLY", k.math("LESS_THAN", dist.outputs["Value"], radius.outputs[0]), front)
    ring = k.math("MULTIPLY", k.math("LESS_THAN", dist.outputs["Value"], k.math("ADD", radius.outputs[0], 0.012)), front)
    ring = k.math("MULTIPLY", k.math("SUBTRACT", ring, hole, clamp=True), k.math("GREATER_THAN", radius.outputs[0], 0.003))
    rim_em = k.node("ShaderNodeEmission", Strength=5.0)
    rim_em.inputs["Color"].default_value = (*hex_lin("#9eeaff"), 1)
    outer = k.node("ShaderNodeMixShader")
    k.link(ring, outer.inputs["Fac"])
    k.link(steel, outer.inputs[1])
    k.link(rim_em.outputs[0], outer.inputs[2])
    transp = k.node("ShaderNodeBsdfTransparent")
    cut = k.node("ShaderNodeMixShader")
    k.link(hole, cut.inputs["Fac"])
    k.link(outer.outputs[0], cut.inputs[1])
    k.link(transp.outputs[0], cut.inputs[2])
    # Inside wall: dark, frosted, cold.
    inner = k.node("ShaderNodeBsdfPrincipled")
    fn = k.node("ShaderNodeTexNoise", Scale=60.0, Detail=8.0)
    k.link(geo.outputs["Position"], fn.inputs["Vector"])
    k.link(k.mix_rgb(k.math("POWER", fn.outputs["Fac"], 3.0), hex_lin("#16344a"), hex_lin("#bfe2f2")), inner.inputs["Base Color"])
    inner.inputs["Roughness"].default_value = 0.6
    inner.inputs["Emission Color"].default_value = (*hex_lin("#0f3550"), 1)
    inner.inputs["Emission Strength"].default_value = 0.6
    side = k.node("ShaderNodeMixShader")
    k.link(geo.outputs["Backfacing"], side.inputs["Fac"])
    k.link(cut.outputs[0], side.inputs[1])
    k.link(inner.outputs[0], side.inputs[2])
    k.link(side.outputs[0], out.inputs["Surface"])
    set_mat(body, mat)
    a0, a1 = HEAD_REVEAL
    bake(mat.node_tree, sock_path(radius.outputs[0]), [0.162 * ease_out_back(ramp(f / FPS, a0, a1)) for f in range(N)])

    # The head inside: colored 2D head, frozen, on a plane at the canister's center.
    h_from, _ = SCREEN_SPANS["head"]
    files = sorted((SCREENS_DIR / "head").glob("screen_*.png"))
    hmat, hnt = new_mat("FrozenHead", method="DITHERED")
    hk = NodeKit(hnt)
    hout = hk.node("ShaderNodeOutputMaterial")
    tex = hk.node("ShaderNodeTexImage")
    hem = hk.node("ShaderNodeEmission", Strength=1.05)
    htr = hk.node("ShaderNodeBsdfTransparent")
    hmix = hk.node("ShaderNodeMixShader")
    hk.link(tex.outputs["Color"], hem.inputs["Color"])
    hk.link(tex.outputs["Alpha"], hmix.inputs["Fac"])
    hk.link(htr.outputs[0], hmix.inputs[1])
    hk.link(hem.outputs[0], hmix.inputs[2])
    hk.link(hmix.outputs[0], hout.inputs["Surface"])
    if files:
        img = bpy.data.images.load(str(files[0]))
        img.source = "SEQUENCE"
        img.alpha_mode = "STRAIGHT"
        tex.image = img
        u = tex.image_user
        u.frame_start, u.frame_offset, u.frame_duration, u.use_auto_refresh = at(h_from) + 1, 0, len(files), True
    # The center pole would show through the hole: cut it over the hero canister's height.
    cutter = link(bpy.data.objects.new("PoleCut", cube_cutter_mesh()), fx)
    cutter.location = (cpos.x, cpos.y + 0.18, cpos.z)
    cutter.scale = (0.25, 0.25, 0.205)
    cutter.hide_render = True
    cutter.hide_viewport = True
    pc = O["NeuroColPole"].modifiers.new("HeroCanCut", "BOOLEAN")
    pc.operation, pc.object, pc.solver = "DIFFERENCE", cutter, "EXACT"
    me = plane_mesh("FrozenHeadPlane", 0.40)
    me.materials.append(hmat)
    head = link(bpy.data.objects.new("FrozenHead", me), fx)
    head.parent = can
    head.location = (0.0, 0.02, -0.022)
    head.rotation_euler = (math.pi / 2, 0.0, 0.0)  # plane +Z -> faces -Y (toward the camera)
    head.visible_shadow = False
    bake(head, "hide_render", [0.0 if f / FPS >= a0 - 0.1 else 1.0 for f in range(N)], interp="CONSTANT")

    # A breath of cold vapor spills out as the circle opens.
    puff = VaporSystem("RevealPuff", fx, cam, vapor_material(sprite_texture("RevealPuffSprite")), 8, 0.12, 133)
    puff.bake(range(at(a0), N), lambda t: (cpos.x, cpos.y - 0.22, cpos.z - 0.02),
              lambda t: ramp(t, a0, a0 + 0.25), life=1.1, spread=0.12, rise=0.05, drop=0.10, max_op=0.30)


def light_rig(scene: bpy.types.Scene) -> None:
    world = scene.world
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (*hex_lin("#3d5f8f"), 1.0)
    bg.inputs["Strength"].default_value = WORLD_STRENGTH

    for name, k in AREA_KEYS.items():
        light = bpy.data.objects[name].data
        light.energy *= k

    W = POINT_WATTS
    point_light("Bay1PodGlow", (-5.35, 1.42, -0.95), "#32cfff", 2.1 * W)
    point_light("Bay1Counter", (-4.3, 1.8, -0.2), "#ffbe7d", 1.1 * W)
    point_light("HookRim", (-1.5, 2.5, 0.2), "#9fd8ff", 2.2 * W, shadow=True)
    point_light("HookHoist", (-0.4, 1.8, -0.4), "#ffa858", 1.4 * W)
    point_light("StandbySurgical", (2.5, 2.25, -0.8), "#ffbf78", 2.9 * W, radius=0.25, shadow=True)
    point_light("StandbyMonitor", (3.75, 1.65, -1.1), "#44bfff", 1.2 * W)
    point_light("BenchRim", (5.20, 1.95, -0.3), "#ffd09b", 1.3 * W, shadow=True)
    point_light("BenchCool", (6.65, 2.15, -0.5), "#4ec9ff", 1.4 * W)
    bottom = point_light("CutawayCryoGlow", (10.65, 0.72, -1.10), "#22bae8", 1.25 * W)
    top = point_light("CutawayThawGlow", (10.45, 2.25, -1.05), "#ff8538", 0.35 * W)
    point_light("UtilityRim", (9.18, 1.42, -0.15), "#ffd099", 1.1 * W)
    point_light("RefillWarm", (12.10, 2.00, -0.35), "#ffc485", 2.0 * W)
    ts = [f / FPS for f in range(N)]
    bake(top.data, "energy", [(0.35 + 3.8 * ramp(t, 47.2, 50.8) * (1 - ramp(t, 54.5, 56.5))) * W for t in ts])
    bake(bottom.data, "energy", [(1.15 + 0.75 * ramp(t, 49.5, 53.5)) * W for t in ts])


WORLD_STRENGTH = 0.16
AREA_KEYS = {"CoolKey_Bay1": 0.36, "CoolKey_Hook": 0.36, "WarmKey_Standby": 0.32, "CoolKey_Vitrify": 0.18, "CoolKey_Hall": 0.28}
POINT_WATTS = 30.0

LINE_SKIP = re.compile(
    r"^(LabFloor|PartitionGlass_|SciFiGlassCanopy|NeuroColTube|BloodVesselGlass|AntifreezeVesselGlass|VitrifiedChamberGlass|"
    r"PumpWindow|PumpLoopTube|IVBag|IVLine|IceShard|JuicePuddle|BerryDrop|FrozenHead|LN2|VitrifiedFillMesh|ECGScreen|NeuroViewport|LightStrip|CeilingDeck|"
    r"BackWall_Upper|ReagentBottle_|HeroCanBody|HeroCanPort)"
)


def setup_lines(scene: bpy.types.Scene, cam: bpy.types.Object, set_meshes: list[bpy.types.Object]) -> None:
    coll = bpy.data.collections.new("SetLines")
    scene.collection.children.link(coll)
    for obj in set_meshes:
        if not LINE_SKIP.search(obj.name):
            coll.objects.link(obj)
    blender_render.setup_lineart(scene, source_collection=coll, camera_obj=cam, color=(0.035, 0.025, 0.055, 1.0),
                                 radius=0.0042, crease_threshold=0.70, opacity=0.86, stroke_depth_offset=0.01)


# ----------------------------------------------------------------------------- main
def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if "--merge" in argv:
        out = blender_render.merge_png_sequence(OUT_DIR / "frames", PUBLIC_DIR / "eevee-render.mp4", FPS)
        print(f"MERGE_DONE {out}")
        return
    mode = "master" if "--master" in argv else "plan" if "--plan" in argv else "still" if "--still" in argv else "playblast"
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    CARDS_DIR.mkdir(parents=True, exist_ok=True)
    t0 = time.monotonic()

    bpy.ops.wm.open_mainfile(filepath=str(BLEND_SRC))
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, N
    set_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    cam = bpy.data.objects["PreviewCam"]
    scene.camera = cam
    cam_pos, cam_look = bake_camera(scene, cam)
    actors = pose_actors(scene, cam, cam_pos)

    for name, a in actors.items():
        a.write_track(CARDS_DIR / f"{name}.json", fps=FPS)
    (PUBLIC_DIR / "screens.json").write_text(json.dumps(
        {k: {"from": at(a), "count": min(N, at(b) + 1) - at(a)} for k, (a, b) in SCREEN_SPANS.items()}))
    print(f"TRACK_WRITTEN actors={','.join(actors)} ({time.monotonic() - t0:.1f}s)")
    if mode == "plan":
        return

    card_visibility(actors)
    for name, a in actors.items():
        a.attach_sequence(CARDS_DIR / name, frame_start=frames_in(name).start + 1)
    fx = bpy.data.collections.new("CryoFX")
    scene.collection.children.link(fx)
    apply_materials()
    attach_screens(fx)
    animate_props(scene, cam, fx)
    head_reveal_canister(fx, cam)
    set_meshes += build_vein_set(fx)
    light_rig(scene)
    cull_info = blender_render.cull_lights_by_camera(
        scene, cam_pos, cam_look, hide_distance=7.5, shadow_distance=5.0, cutoff_distance=10.0,
    )
    light_shaft("ShaftBay1", fx, (-5.35, 4.15, -1.2), (-5.35, 0.4, -1.2), 0.45, 1.45, "#80e8ff", 0.10)
    light_shaft("ShaftStandby", fx, (2.60, 2.38, -1.12), (2.60, 0.75, -1.12), 0.24, 0.95, "#ffd8a6", 0.13)
    light_shaft("ShaftHall", fx, (10.85, 4.15, -1.50), (10.85, 0.35, -1.50), 0.48, 1.50, "#84e8ff", 0.11)
    setup_lines(scene, cam, set_meshes)
    blender_render.setup_storybook_grade(scene, saturation=1.34, brightness=-0.02, contrast=0.10)
    print(f"SCENE_BUILT {time.monotonic() - t0:.1f}s lights_culled={cull_info}")

    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT_DIR / "eevee-scene.blend"))

    out_mp4 = OUT_DIR / "playblast.mp4" if mode == "playblast" else PUBLIC_DIR / "eevee-render.mp4"
    quality = "high" if "--high" in argv else "fast"
    # Cryo-Pod has no large-radius soft bounce point shadow speckle, so 8 samples matches 12 visually (~0.02/255 MAE).
    samples = None if (mode == "playblast" or quality == "high") else 8
    blender_render.configure_eevee(
        scene,
        mode="master" if mode in ("master", "still") else "playblast",
        quality=quality,
        samples=samples,
        fps=FPS,
        frame_start=1,
        frame_end=N,
        out_path=out_mp4,
    )
    png_dir = OUT_DIR / ("frames-playblast" if mode == "playblast" else "frames")
    print("RENDER_ARGS", blender_render.apply_render_args(scene, argv, png_dir))
    if "--res" in argv:
        w, h = (int(x) for x in argv[argv.index("--res") + 1].split("x"))
        scene.render.resolution_x, scene.render.resolution_y = w, h

    if mode == "still":
        still_dir = OUT_DIR / "eevee-stills"
        still_dir.mkdir(parents=True, exist_ok=True)
        st = scene.render.image_settings
        if hasattr(st, "media_type"):
            st.media_type = "IMAGE"
        st.file_format = "PNG"
        for f in (int(x) for x in argv[argv.index("--still") + 1].split(",")):
            t1 = time.monotonic()
            scene.frame_set(f + 1)
            scene.render.filepath = str(still_dir / f"f_{f:04d}.png")
            bpy.ops.render.render(write_still=True)
            print(f"STILL_DONE {scene.render.filepath} {time.monotonic() - t1:.2f}s")
        return

    t1 = time.monotonic()
    bpy.ops.render.render(animation=True)
    elapsed = time.monotonic() - t1
    n = len(range(scene.frame_start, scene.frame_end + 1, scene.frame_step))
    out = png_dir if "--png" in argv else out_mp4
    print(f"RENDER_DONE mode={mode} out={out} frames={n} elapsed={elapsed:.2f}s ({elapsed / max(1, n):.3f}s/f)")


if __name__ == "__main__":
    main()
