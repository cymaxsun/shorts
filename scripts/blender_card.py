"""2D hand-drawn StickActor cards inside Blender 5.3 EEVEE scenes (Rick's Clips 2D-in-3D look).

The character stays 100% 2D: `src/lib/stick2d/draw.ts` draws every frame (via the Remotion
`StickCardSequence` composition) into a transparent PNG sequence, and this module maps that sequence
onto a camera-facing card standing in the 3D set. The card is depth-sorted with the set, takes a
light tint, casts an alpha-cutout shadow, and gets a soft contact blob. Turns are 2D view swaps
(`rearView` -> front with `facing` sliding), exactly like the reference shorts.

Two-pass workflow (see `src/videos/blender-workbench/render_eevee.py`):
  1. Build the scene + camera, then for every frame call `actor.pose(frame, ...)` which billboards
     the card and projects world-space hand/feet targets into the 600x1000 card design space.
  2. `actor.write_track(public/.../card_track.json)` -> `npx remotion render ... --sequence` renders
     `public/.../card/card_0001.png ...` -> `actor.attach_sequence(dir)` -> render EEVEE.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Callable, Mapping, Sequence

import bpy
from mathutils import Vector

CARD_W = 1.24
CARD_H = 2.067  # 600:1000 design aspect; sole sits at design y=975
SOLE_V = 0.025  # fraction of card height below the sole line


def _hex_rgb(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)  # type: ignore[return-value]


def card_tint(char_tint: Sequence[float], tint_k: float = 0.55, norm: float = 0.7) -> tuple[float, float, float]:
    """Port of cardshade.ts tint: partial scene-light tint, luminance-normalized so faces keep their value."""
    t = [1.0 + (c - 1.0) * tint_k for c in char_tint]
    lum = max(0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2], 0.2)
    k = lum ** norm
    return (t[0] / k, t[1] / k, t[2] / k)


class BlenderCardActor:
    """A 2D StickActor card standing in a Blender scene, billboarded toward the active camera."""

    def __init__(
        self,
        name: str,
        spec: Mapping[str, Any],
        *,
        scene: bpy.types.Scene,
        camera: bpy.types.Object,
        camera_positions: Mapping[int, Vector] | None = None,
        scale: float = 1.0,
        emission: float = 1.0,
        cast_shadow: bool = True,
        contact_blob: bool = True,
    ) -> None:
        self.name = name
        self.spec = dict(spec)
        self.scene = scene
        self.camera = camera
        self.camera_positions = camera_positions
        self.scale = scale
        self.width = CARD_W * scale
        self.height = CARD_H * scale
        self.frames: dict[int, dict[str, Any]] = {}
        self.acting: dict[str, Any] | None = None

        self.obj = self._build_card(emission, cast_shadow)
        self.blob = self._build_blob() if contact_blob else None
        self.double: bpy.types.Object | None = None
        self.occluder: bpy.types.Object | None = None
        self._placements: dict[int, tuple[Vector, Vector, float]] = {}  # frame -> (sole point, card right, roll rad)
        self.contact_shown: dict[int, bool] = {}  # frame -> show_contact (callers re-baking blob visibility keep it)

    # ------------------------------------------------------------------ build
    def _build_card(self, emission: float, cast_shadow: bool) -> bpy.types.Object:
        w, h = self.width, self.height
        z0, z1 = -SOLE_V * h, (1.0 - SOLE_V) * h
        mesh = bpy.data.meshes.new(f"{self.name}_CardMesh")
        verts = [(-w / 2, 0, z0), (w / 2, 0, z0), (w / 2, 0, z1), (-w / 2, 0, z1)]
        mesh.from_pydata(verts, [], [(0, 1, 2, 3)])
        uv = mesh.uv_layers.new(name="UVMap")
        for loop, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
            loop.uv = co
        mesh.update()
        obj = bpy.data.objects.new(f"{self.name}_Card", mesh)
        obj.lineart.usage = "EXCLUDE"  # Line Art ignores alpha: the whole quad would hide every outline behind it
        self.scene.collection.objects.link(obj)
        obj.visible_shadow = cast_shadow

        mat = bpy.data.materials.new(f"{self.name}_CardMat")
        mat.use_nodes = True
        try:
            mat.surface_render_method = "DITHERED"
        except Exception:
            pass
        mat.use_transparent_shadow = True
        mat.use_backface_culling = False
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.interpolation = "Linear"
        tex.extension = "CLIP"
        tint = nt.nodes.new("ShaderNodeRGB")
        tint.name = "CardTint"
        tint.outputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        mul = nt.nodes.new("ShaderNodeMix")
        mul.data_type = "RGBA"
        mul.blend_type = "MULTIPLY"
        mul.inputs["Factor"].default_value = 1.0
        emit = nt.nodes.new("ShaderNodeEmission")
        emit.inputs["Strength"].default_value = emission
        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        # Hard-ish alpha so the dithered card edge stays as clean as the 2D ink line
        ramp = nt.nodes.new("ShaderNodeMapRange")
        ramp.inputs["From Min"].default_value = 0.35
        ramp.inputs["From Max"].default_value = 0.65

        nt.links.new(tex.outputs["Color"], mul.inputs["A"])
        nt.links.new(tint.outputs[0], mul.inputs["B"])
        nt.links.new(mul.outputs["Result"], emit.inputs["Color"])
        nt.links.new(tex.outputs["Alpha"], ramp.inputs["Value"])
        nt.links.new(ramp.outputs["Result"], mix.inputs["Fac"])
        nt.links.new(transp.outputs[0], mix.inputs[1])
        nt.links.new(emit.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
        obj.data.materials.append(mat)
        self.material = mat
        self.tex_node = tex
        self.tint_node = tint
        return obj

    def _build_blob(self) -> bpy.types.Object:
        size = 128
        img = bpy.data.images.new(f"{self.name}_BlobTex", size, size, alpha=True)
        px = []
        for j in range(size):
            for i in range(size):
                d = math.hypot(i - size / 2 + 0.5, j - size / 2 + 0.5) / (size / 2 - 4)
                a = 0.34 * max(0.0, 1.0 - d) ** 1.4
                px.extend((0.07, 0.05, 0.11, a))
        img.pixels.foreach_set(px)
        img.pack()

        sx, sy = 0.31 * self.scale, 0.12 * self.scale
        mesh = bpy.data.meshes.new(f"{self.name}_BlobMesh")
        mesh.from_pydata([(-sx, -sy, 0), (sx, -sy, 0), (sx, sy, 0), (-sx, sy, 0)], [], [(0, 1, 2, 3)])
        uv = mesh.uv_layers.new(name="UVMap")
        for loop, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
            loop.uv = co
        obj = bpy.data.objects.new(f"{self.name}_ContactBlob", mesh)
        obj.lineart.usage = "EXCLUDE"  # Line Art ignores alpha: the whole quad would hide every outline behind it
        self.scene.collection.objects.link(obj)
        obj.visible_shadow = False

        mat = bpy.data.materials.new(f"{self.name}_BlobMat")
        mat.use_nodes = True
        try:
            mat.surface_render_method = "BLENDED"
        except Exception:
            pass
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.extension = "CLIP"
        bsdf = nt.nodes.new("ShaderNodeBsdfDiffuse")
        bsdf.inputs["Color"].default_value = (0.02, 0.015, 0.03, 1.0)
        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
        nt.links.new(transp.outputs[0], mix.inputs[1])
        nt.links.new(bsdf.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
        obj.data.materials.append(mat)
        return obj

    def add_shadow_double(self) -> bpy.types.Object:
        """Shadow double: an invisible-to-camera copy of the card (same mesh, same PNG sequence) that only casts
        shadows. The visible card keeps facing the lens; the double is turned toward the key light each frame
        (`bake_shadow_double`), so lights throw the character's real drawn silhouette instead of the thin sliver
        an edge-on, camera-facing card casts. The visible card stops casting so there is one shadow per light."""
        if self.double is None:
            d = bpy.data.objects.new(f"{self.name}_ShadowDouble", self.obj.data)
            d.lineart.usage = "EXCLUDE"
            for c in self.obj.users_collection:
                c.objects.link(d)
            d.visible_camera = False
            d.visible_diffuse = d.visible_glossy = d.visible_transmission = d.visible_volume_scatter = False
            d.visible_shadow = True
            self.obj.visible_shadow = False
            self.double = d
        return self.double

    def bake_shadow_double(self, key_dir: Callable[[int, Vector], Vector | None], hide: Sequence[float] | None = None) -> None:
        """Turn the double toward `key_dir(frame, sole_point)` (unit vector from the character toward the key light;
        None = copy the visible card) on every posed frame. The double keeps the card's image orientation in the
        world (its image-right stays on the card's side, the in-plane roll is carried across), so a leaning flyer
        or a raised arm casts the matching shape. `hide`: per-frame hide_render values from frame 1 (card spans)."""
        d = self.add_shadow_double()
        d.rotation_mode = "XYZ"
        locs, rots = [], []
        frames = sorted(self._placements)
        for f in frames:
            p, right, r = self._placements[f]
            L = key_dir(f, p)
            h = Vector((L.x, L.y, 0.0)) if L is not None else Vector((0.0, 0.0, 0.0))
            if h.length < 0.05:  # light straight overhead or none: an upright double facing the lens
                n2 = Vector((right.y, -right.x, 0.0))  # the visible card's own facing (right = (-n.y, n.x))
            else:
                n2 = h.normalized()
            r2 = Vector((-n2.y, n2.x, 0.0))
            if r2.dot(right) < 0.0:  # keep the drawing's right on the card's right (planes cast from both sides)
                n2, r2 = -n2, -r2
            theta2 = math.atan2(n2.x, -n2.y)
            roll2 = math.atan2(math.sin(r) * r2.dot(right), math.cos(r))
            locs.append((f, tuple(p)))
            rots.append((f, (0.0, -roll2, theta2)))
        ad = d.animation_data or d.animation_data_create()
        ad.action = bpy.data.actions.new(f"{d.name}_Bake")
        for path, rows in (("location", locs), ("rotation_euler", rots)):
            for k in range(3):
                fc = ad.action.fcurve_ensure_for_datablock(d, path, index=k) if hasattr(ad.action, "fcurve_ensure_for_datablock") \
                    else ad.action.fcurves.new(path, index=k)
                fc.keyframe_points.add(len(rows))
                co = []
                for f, v in rows:
                    co += [f, float(v[k])]
                fc.keyframe_points.foreach_set("co", co)
                for kp in fc.keyframe_points:
                    kp.interpolation = "CONSTANT"
                fc.update()
        if hide is not None:
            fc = ad.action.fcurve_ensure_for_datablock(d, "hide_render", index=0) if hasattr(ad.action, "fcurve_ensure_for_datablock") \
                else ad.action.fcurves.new("hide_render", index=0)
            fc.keyframe_points.add(len(hide))
            co = []
            for j, v in enumerate(hide):
                co += [j + 1, float(v)]
            fc.keyframe_points.foreach_set("co", co)
            for kp in fc.keyframe_points:
                kp.interpolation = "CONSTANT"
            fc.update()

    # --------------------------------------------------------------- per-frame
    def _camera_at(self, frame: int) -> Vector:
        if self.camera_positions is not None and frame in self.camera_positions:
            return self.camera_positions[frame]
        self.scene.frame_set(frame)
        return self.camera.matrix_world.translation.copy()

    def pose(
        self,
        frame: int,
        *,
        at: Sequence[float],
        reach_world: Mapping[str, Any] | None = None,
        off_hand_world: Mapping[str, Any] | None = None,
        feet_world: Sequence[Mapping[str, Sequence[float]]] | None = None,
        tint: Sequence[float] | None = None,
        yaw: float | None = None,
        heading: float | None = None,
        roll: float = 0.0,
        show_contact: bool = True,
        **draw_opts: Any,
    ) -> dict[str, Any]:
        """Billboard the card at `frame`, project world targets into card space, and record 2D draw opts.

        `at` is the sole point (Blender Z-up world). `reach_world` = {side, target:[x,y,z], amount, lockTip}.
        `heading` (degrees) is the way the character faces in the world: 0 = -Y, 90 = +X, 180 = +Y.
        It is turned into the 2D `turn` angle from the real camera direction every frame, so the drawing
        swaps between front, 3/4, profile and back views while the card itself keeps facing the lens.
        `roll` (degrees, counter-clockwise as seen from the camera) spins the card in its own plane about the
        sole point `at`, for characters lying in a bed (~90) or hanging upside down (180). The card still
        faces the lens; pass show_contact=False since a rolled card is not standing on the floor.
        Remaining keyword args are StickPoseOpts (camelCase keys passed straight through to draw.ts).
        Call after the camera is animated.
        """
        cam = self._camera_at(frame)
        p = Vector(at)
        if yaw is None:
            n = Vector((cam.x - p.x, cam.y - p.y, 0.0))
            if n.length < 1e-6:
                n = Vector((0.0, -1.0, 0.0))
            n.normalize()
        else:
            n = Vector((math.sin(yaw), -math.cos(yaw), 0.0))
        right = Vector((-n.y, n.x, 0.0))
        theta = math.atan2(n.x, -n.y)

        r = math.radians(roll)
        cos_r, sin_r = math.cos(r), math.sin(r)
        self._placements[frame] = (p.copy(), right.copy(), r)
        self.contact_shown[frame] = show_contact
        self.obj.location = p
        # Card plane is local XZ; local +Y points away from the camera, so CCW-from-camera is a negative Y turn.
        self.obj.rotation_euler = (0.0, -r, theta)
        self.obj.keyframe_insert("location", frame=frame)
        self.obj.keyframe_insert("rotation_euler", frame=frame)
        if self.blob is not None:
            self.blob.location = (p.x, p.y, p.z + 0.004)
            self.blob.rotation_euler = (0.0, 0.0, theta)
            self.blob.hide_render = not show_contact
            self.blob.keyframe_insert("location", frame=frame)
            self.blob.keyframe_insert("rotation_euler", frame=frame)
            self.blob.keyframe_insert("hide_render", frame=frame)
        if tint is not None:
            self.tint_node.outputs[0].default_value = (tint[0], tint[1], tint[2], 1.0)
            self.tint_node.outputs[0].keyframe_insert("default_value", frame=frame)

        w, h = self.width, self.height

        def project_contact(world: Sequence[float]) -> list[float]:
            wv = Vector(world)
            d = wv - cam
            denom = d.dot(n)
            frac = (p - cam).dot(n) / denom if abs(denom) > 1e-4 else 1.0
            hit = cam + d * frac
            return to_card((hit - p).dot(right), hit.z - p.z)

        def to_card(lx: float, lz: float) -> list[float]:
            # Undo the in-plane roll so targets land in the card's own (upright) design space.
            ux, uz = lx * cos_r + lz * sin_r, -lx * sin_r + lz * cos_r
            return [300.0 + ux * 600.0 / w, 975.0 - uz * 1000.0 / h]

        def project_flat(world: Sequence[float]) -> list[float]:
            d = Vector(world) - p
            return to_card(d.dot(right), d.z)

        def project_reach(c: Mapping[str, Any]) -> dict[str, Any]:
            tip = project_contact(c["target"]) if c.get("lockTip") else project_flat(c["target"])
            return {"side": c["side"], "amount": c.get("amount", 1.0), "tip": tip, "lockTip": bool(c.get("lockTip"))}

        opts: dict[str, Any] = dict(draw_opts)
        if heading is not None:
            to_cam = Vector((cam.x - p.x, cam.y - p.y, 0.0))
            to_cam = to_cam.normalized() if to_cam.length > 1e-6 else Vector((0.0, -1.0, 0.0))
            cam_right = Vector((-to_cam.y, to_cam.x, 0.0))
            face = Vector((math.sin(math.radians(heading)), -math.cos(math.radians(heading)), 0.0))
            opts["turn"] = math.degrees(math.atan2(face.dot(cam_right), face.dot(to_cam)))
        if reach_world is not None:
            opts["reach"] = project_reach(reach_world)
        if off_hand_world is not None:
            opts["offHand"] = project_reach(off_hand_world)
        if feet_world is not None:
            feet = [{"ankle": project_contact(f["ankle"]), "toe": project_contact(f["toe"])} for f in feet_world]
            opts["feet"] = sorted(feet, key=lambda f: f["ankle"][0])
        self.frames[frame] = opts
        return opts

    def set_acting(self, script: Mapping[str, Any]) -> None:
        """Attach an acting script (see `src/lib/stick2d/acting.ts` and `scripts/acting.py`).

        Beats are keyed to the frames' `t` (narration seconds), so pass `t=` in every `pose()` call. With a
        script attached, leave `expr`/`blink` out of `pose()`: the face, blinks, head/torso accents, body
        takes and arm changes come from the beats, and the card holds still between them (no sine idle).
        Reach targets, feet, turn/heading and props set in `pose()` still win."""
        self.acting = dict(script)

    # ----------------------------------------------------------------- outputs
    def write_track(self, path: str | Path, *, fps: int, scale: float = 1.25) -> Path:
        """Write the Remotion `StickCardSequence` track (frames ordered from scene.frame_start)."""
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        ordered = [self.frames[f] for f in sorted(self.frames)]
        track: dict[str, Any] = {"fps": fps, "scale": scale, "spec": self.spec, "frames": ordered}
        if self.acting:
            track["acting"] = self.acting
        out.write_text(json.dumps(track, separators=(",", ":")))
        return out

    def attach_sequence(self, seq_dir: str | Path, *, frame_start: int = 1) -> None:
        """Bind `card_0001.png ...` (alpha PNG sequence) to the card material."""
        files = sorted(Path(seq_dir).glob("card_*.png"))
        if not files:
            raise FileNotFoundError(f"No card_*.png frames in {seq_dir}")
        img = bpy.data.images.load(str(files[0]))
        img.source = "SEQUENCE"
        img.alpha_mode = "STRAIGHT"
        img.colorspace_settings.name = "sRGB"
        self.tex_node.image = img
        user = self.tex_node.image_user
        user.frame_start = frame_start
        user.frame_offset = 0
        # Duration from the highest card number, not the file count: a test-still pass writes only the frames
        # it needs (card_0042.png ...), and Blender resolves each frame by number from the filename pattern.
        user.frame_duration = max(int(f.stem.split("_")[-1]) for f in files)
        user.use_auto_refresh = True
        user.use_cyclic = False
        self.occluder = self._build_lineart_occluder(img, frame_start)

    def _build_lineart_occluder(self, img: bpy.types.Image, frame_start: int) -> bpy.types.Object:
        """Invisible Line Art occluder cut to the drawn silhouette every frame (Geometry Nodes samples the card PNG's
        alpha), so set outlines stop at the character instead of crossing him (the card itself is EXCLUDEd: its quad
        would erase every outline behind it). Parented to the card with an identity transform; bake its
        hide_render with the card's."""
        w, h = self.width, self.height
        z0, z1 = -SOLE_V * h, (1.0 - SOLE_V) * h
        ng = bpy.data.node_groups.new(f"{self.name}_OccluderGN", "GeometryNodeTree")
        ng.interface.new_socket(name="Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
        ng.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        N = ng.nodes
        gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
        sub = N.new("GeometryNodeSubdivideMesh")
        sub.inputs["Level"].default_value = 7
        pos = N.new("GeometryNodeInputPosition")
        sep = N.new("ShaderNodeSeparateXYZ")
        mu, mv = N.new("ShaderNodeMapRange"), N.new("ShaderNodeMapRange")
        for m, a0, a1 in ((mu, -w / 2, w / 2), (mv, z0, z1)):
            m.inputs["From Min"].default_value, m.inputs["From Max"].default_value = a0, a1
        comb = N.new("ShaderNodeCombineXYZ")
        tex = N.new("GeometryNodeImageTexture")
        tex.inputs["Image"].default_value = img
        st = N.new("GeometryNodeInputSceneTime")
        off = N.new("ShaderNodeMath")
        off.operation = "SUBTRACT"
        off.inputs[1].default_value = frame_start - 1
        cmp = N.new("FunctionNodeCompare")
        cmp.data_type = "FLOAT"
        cmp.operation = "LESS_THAN"
        cmp.inputs["B"].default_value = 0.5
        dele = N.new("GeometryNodeDeleteGeometry")
        dele.domain = "FACE"
        L = ng.links.new
        L(gi.outputs["Geometry"], sub.inputs["Mesh"])
        L(pos.outputs["Position"], sep.inputs["Vector"])
        L(sep.outputs["X"], mu.inputs["Value"])
        L(sep.outputs["Z"], mv.inputs["Value"])
        L(mu.outputs["Result"], comb.inputs["X"])
        L(mv.outputs["Result"], comb.inputs["Y"])
        L(comb.outputs["Vector"], tex.inputs["Vector"])
        L(st.outputs["Frame"], off.inputs[0])
        L(off.outputs["Value"], tex.inputs["Frame"])
        L(tex.outputs["Alpha"], cmp.inputs["A"])
        L(sub.outputs["Mesh"], dele.inputs["Geometry"])
        L(cmp.outputs["Result"], dele.inputs["Selection"])
        L(dele.outputs["Geometry"], go.inputs["Geometry"])
        occ = bpy.data.objects.new(f"{self.name}_LineOccluder", self.obj.data)
        for c in self.obj.users_collection:
            c.objects.link(occ)
        occ.parent = self.obj
        occ.matrix_parent_inverse.identity()
        occ.visible_camera = occ.visible_shadow = False
        occ.visible_diffuse = occ.visible_glossy = occ.visible_transmission = occ.visible_volume_scatter = False
        occ.lineart.usage = "OCCLUSION_ONLY"
        mod = occ.modifiers.new("Silhouette", "NODES")
        mod.node_group = ng
        return occ
