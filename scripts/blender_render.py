"""Shared Blender 5.3 EEVEE rendering, Line Art, and camera rig harness."""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any, Mapping, Sequence

import bpy
from mathutils import Euler, Matrix, Vector


def set_action_interpolation(anim_data: bpy.types.AnimData | None, interpolation: str = "CONSTANT") -> None:
    """Set interpolation on every keyframe in `anim_data` using Blender 5.3 Slotted Actions."""
    if not anim_data or not anim_data.action:
        return
    act = anim_data.action
    if hasattr(act, "layers"):
        for lay in act.layers:
            for strip in lay.strips:
                for cb in strip.channelbags:
                    for fc in cb.fcurves:
                        for kp in fc.keyframe_points:
                            kp.interpolation = interpolation
    elif hasattr(act, "fcurves"):
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = interpolation


def bake_fcurves(
    id_data: bpy.types.ID,
    path: str,
    values: Sequence[Any],
    *,
    start: int = 1,
    interp: str = "LINEAR",
) -> None:
    """Write one key per frame (`start..start+len-1`) straight into F-curves (much faster than `keyframe_insert`)."""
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
        else:
            fc = act.fcurves.find(path, index=k) or act.fcurves.new(path, index=k)
        fc.keyframe_points.clear()
        fc.keyframe_points.add(len(rows))
        co: list[float] = []
        for j, r in enumerate(rows):
            co.append(float(start + j))
            co.append(float(r[k]))
        fc.keyframe_points.foreach_set("co", co)
        for kp in fc.keyframe_points:
            kp.interpolation = interp
        fc.update()


def configure_eevee(
    scene: bpy.types.Scene,
    *,
    mode: str = "playblast",
    quality: str = "fast",
    samples: int | None = None,
    denoise: bool = False,
    fps: int = 30,
    frame_start: int = 1,
    frame_end: int = 150,
    out_path: str | Path,
) -> Path:
    """Configure Blender 5.3 EEVEE for fast 360x640 playblasts or crisp 1080x1920 H.264 masters.

    playblast: 360x640 @ 15 fps, ray tracing off, fast GI on, 4 samples, 1x4 shadow rays, 0.25x shadows (~0.5-0.8 s/f on M3).
    quality="fast" (default): 1080x1920 @ 30 fps, ray tracing off, fast GI on, 12 samples (override with `samples=8` on
    scenes without large-radius soft point shadows), 3x4 shadow rays, 0.5x shadow maps.
    quality="high": ray tracing on, 32 samples, 4x12 shadow rays, full shadow maps.
    Use `apply_render_args` afterwards for --frames / --samples / --scale / --png.
    """
    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    scene.render.engine = "BLENDER_EEVEE"
    scene.frame_start = frame_start
    scene.frame_end = frame_end

    ee = scene.eevee
    if hasattr(ee, "use_shadows"):
        ee.use_shadows = True
    if hasattr(ee, "use_fast_gi"):
        ee.use_fast_gi = True

    if mode == "playblast":
        step = 2
        scene.render.resolution_x = 360
        scene.render.resolution_y = 640
        scene.render.resolution_percentage = 100
        scene.frame_step = step
        scene.render.fps = max(1, fps // step)
        scene.render.fps_base = 1.0
        ee.taa_render_samples = samples if samples is not None else 4
        if hasattr(ee, "use_raytracing"):
            ee.use_raytracing = False
        if hasattr(ee, "shadow_ray_count"):
            ee.shadow_ray_count = 1
        if hasattr(ee, "shadow_step_count"):
            ee.shadow_step_count = 4
        if hasattr(ee, "shadow_resolution_scale"):
            ee.shadow_resolution_scale = 0.25
        crf = "MEDIUM"
        preset = "REALTIME"
    else:
        scene.render.resolution_x = 1080
        scene.render.resolution_y = 1920
        scene.render.resolution_percentage = 100
        scene.frame_step = 1
        scene.render.fps = fps
        scene.render.fps_base = 1.0
        # 12 (not 8) default: soft large-radius point lights (e.g. workbench bounce lamp) speckle at 8;
        # scenes without soft bounce shadow grain can pass `samples=8` for ~30% faster renders.
        default_samples = 32 if quality == "high" else 12
        ee.taa_render_samples = samples if samples is not None else default_samples
        if hasattr(ee, "use_raytracing"):
            ee.use_raytracing = quality == "high"
        if quality == "high":
            if hasattr(ee, "shadow_ray_count"):
                ee.shadow_ray_count, ee.shadow_step_count = 4, 12
            if hasattr(ee, "shadow_resolution_scale"):
                ee.shadow_resolution_scale = 1.0
        else:
            if hasattr(ee, "shadow_ray_count"):
                ee.shadow_ray_count = 3
            if hasattr(ee, "shadow_step_count"):
                ee.shadow_step_count = 4
            if hasattr(ee, "shadow_resolution_scale"):
                ee.shadow_resolution_scale = 0.5
        if denoise:
            add_denoise(scene)
        crf = "HIGH"
        preset = "GOOD"

    try:
        scene.view_settings.view_transform = "AgX"
    except Exception:
        pass

    scene.render.filepath = str(out)
    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = "VIDEO"
    scene.render.image_settings.file_format = "FFMPEG"
    ff = scene.render.ffmpeg
    ff.format = "MPEG4"
    ff.codec = "H264"
    ff.constant_rate_factor = crf
    ff.ffmpeg_preset = preset
    ff.max_b_frames = 0
    ff.gopsize = 10
    ff.audio_codec = "NONE"
    return out


def apply_render_args(scene: bpy.types.Scene, argv: list[str], png_dir: str | Path) -> str:
    """Per-run overrides after `configure_eevee`, so one render can be split across machines.

    --frames A-B   render only frames A..B (inclusive)
    --samples N    override EEVEE render samples (e.g. 8 or 16)
    --scale F      opt-in resolution multiplier (e.g. 0.8 -> 864x1536, rounded to even px for H.264)
    --png          write a PNG sequence `png_dir/f_####.png` instead of the H.264 file, so ranges rendered
                   on different machines can be merged with `merge_png_sequence`
    Returns a short description of what changed (for logs).
    """
    notes = []
    if "--frames" in argv:
        a, b = (int(x) for x in argv[argv.index("--frames") + 1].split("-"))
        scene.frame_start, scene.frame_end = a, b
        notes.append(f"frames={a}-{b}")
    if "--samples" in argv:
        scene.eevee.taa_render_samples = int(argv[argv.index("--samples") + 1])
        notes.append(f"samples={scene.eevee.taa_render_samples}")
    if "--scale" in argv:
        scale = float(argv[argv.index("--scale") + 1])
        scene.render.resolution_x = max(2, int(round(scene.render.resolution_x * scale / 2.0)) * 2)
        scene.render.resolution_y = max(2, int(round(scene.render.resolution_y * scale / 2.0)) * 2)
        notes.append(f"res={scene.render.resolution_x}x{scene.render.resolution_y}")
    if "--png" in argv:
        out = Path(png_dir)
        out.mkdir(parents=True, exist_ok=True)
        st = scene.render.image_settings
        if hasattr(st, "media_type"):
            st.media_type = "IMAGE"
        st.file_format = "PNG"
        st.color_mode = "RGB"
        st.compression = 15
        scene.render.filepath = str(out / "f_####")
        scene.render.use_overwrite = True
        notes.append(f"png={out}")
    return " ".join(notes) or "defaults"


def cull_lights_by_camera(
    scene: bpy.types.Scene,
    cam_pos: Mapping[int, Vector],
    cam_look: Mapping[int, Vector] | None = None,
    *,
    hide_distance: float = 8.0,
    shadow_distance: float = 5.0,
    cutoff_distance: float = 10.0,
    lights: Sequence[bpy.types.Object] | None = None,
) -> dict[str, int]:
    """Cull off-bay lights and distant shadow maps per frame in multi-room / multi-bay sets.

    Sets `use_custom_distance` + `cutoff_distance` so EEVEE's light-tile culler skips far lights,
    disables `use_shadow` on originally shadow-casting lights beyond `shadow_distance` from the
    closer of the camera and look target (keeping adjacent-bay fill while dropping off-bay virtual
    shadow maps), and sets `hide_render` beyond `hide_distance`. Only writes F-curves for lights
    whose culled state actually varies across frames.
    """
    frames = sorted(cam_pos)
    if not frames:
        return {"lights": 0, "hidden_baked": 0, "shadow_baked": 0}
    start = frames[0]
    targets = list(lights) if lights is not None else [o for o in scene.objects if o.type == "LIGHT"]
    hidden_baked = 0
    shadow_baked = 0

    for obj in targets:
        data = obj.data
        if data.type == "SUN":
            continue
        if cutoff_distance > 0 and hasattr(data, "use_custom_distance"):
            data.use_custom_distance = True
            data.cutoff_distance = cutoff_distance

        loc = obj.matrix_world.translation.copy()
        orig_shadow = bool(getattr(data, "use_shadow", False))
        hide_vals: list[float] = []
        shadow_vals: list[float] = []

        for f in frames:
            d = (loc - cam_pos[f]).length
            if cam_look is not None and f in cam_look:
                d = min(d, (loc - cam_look[f]).length)
            hide_vals.append(1.0 if d > hide_distance else 0.0)
            if orig_shadow:
                shadow_vals.append(0.0 if d > shadow_distance else 1.0)

        if any(v > 0.5 for v in hide_vals):
            bake_fcurves(obj, "hide_render", hide_vals, start=start, interp="CONSTANT")
            hidden_baked += 1
        if orig_shadow and any(v < 0.5 for v in shadow_vals):
            bake_fcurves(data, "use_shadow", shadow_vals, start=start, interp="CONSTANT")
            shadow_baked += 1

    return {"lights": len(targets), "hidden_baked": hidden_baked, "shadow_baked": shadow_baked}


def merge_png_sequence(png_dir: str | Path, out_path: str | Path, fps: int) -> Path:
    """Encode `png_dir/f_####.png` (from any number of machines) into the same H.264 master `configure_eevee` writes."""
    import subprocess

    png_dir, out = Path(png_dir), Path(out_path)
    frames = sorted(png_dir.glob("f_*.png"))
    nums = [int(f.stem[2:]) for f in frames]
    missing = sorted(set(range(nums[0], nums[-1] + 1)) - set(nums)) if nums else []
    if not nums or missing:
        raise SystemExit(f"merge: missing frames {missing[:20]}{'...' if len(missing) > 20 else ''} in {png_dir}")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(fps), "-start_number", str(nums[0]),
                    "-i", str(png_dir / "f_%04d.png"), "-c:v", "libx264", "-preset", "medium", "-crf", "16",
                    "-pix_fmt", "yuv420p", "-g", "10", "-bf", "0", "-an", str(out)], check=True)
    return out


def add_denoise(scene: bpy.types.Scene) -> None:
    """Insert a compositor Denoise node right after Render Layers (creates a minimal graph if none exists)."""
    ng = scene.compositing_node_group
    if ng is None:
        ng = bpy.data.node_groups.new("MasterComp", "CompositorNodeTree")
        scene.compositing_node_group = ng
        rl = ng.nodes.new("CompositorNodeRLayers")
        out = ng.nodes.new("NodeGroupOutput")
        ng.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        ng.links.new(rl.outputs["Image"], out.inputs["Image"])
    if any(n.bl_idname == "CompositorNodeDenoise" for n in ng.nodes):
        return
    rl = next(n for n in ng.nodes if n.bl_idname == "CompositorNodeRLayers")
    downstream = [lk.to_socket for lk in ng.links if lk.from_socket == rl.outputs["Image"]]
    dn = ng.nodes.new("CompositorNodeDenoise")
    ng.links.new(rl.outputs["Image"], dn.inputs["Image"])
    for sock in downstream:
        ng.links.new(dn.outputs["Image"], sock)


def setup_lineart(
    scene: bpy.types.Scene,
    *,
    source_collection: bpy.types.Collection,
    camera_obj: bpy.types.Object,
    color: Sequence[float] = (0.04, 0.03, 0.06, 1.0),
    radius: float = 0.0035,
    crease_threshold: float = 0.80,
    opacity: float = 0.72,
    stroke_depth_offset: float = 0.02,
    name: str = "SetLineArt",
) -> bpy.types.Object:
    """Attach a Grease Pencil v3 LINEART modifier scoped to `source_collection`."""
    existing = bpy.data.objects.get(name)
    if existing is not None:
        bpy.data.objects.remove(existing, do_unlink=True)

    gp_data = bpy.data.grease_pencils.new(name)
    gp_obj = bpy.data.objects.new(name, gp_data)
    scene.collection.objects.link(gp_obj)

    layer = gp_data.layers.new("Lines")
    layer.opacity = opacity
    layer.frames.new(scene.frame_start)

    mat = bpy.data.materials.new(f"{name}_InkMat")
    bpy.data.materials.create_gpencil_data(mat)
    mat.grease_pencil.color = tuple(color)
    try:
        mat.grease_pencil.show_stroke = True
        mat.grease_pencil.show_fill = False
    except Exception:
        pass
    gp_data.materials.append(mat)

    mod = gp_obj.modifiers.new("LineArt", "LINEART")
    mod.source_type = "COLLECTION"
    mod.source_collection = source_collection
    mod.use_custom_camera = True
    mod.source_camera = camera_obj
    mod.target_layer = "Lines"
    mod.target_material = mat
    mod.use_contour = True
    mod.use_crease = True
    mod.crease_threshold = crease_threshold
    mod.use_intersection = False
    mod.use_material = False
    mod.radius = radius
    mod.opacity = opacity
    mod.stroke_depth_offset = stroke_depth_offset
    mod.use_back_face_culling = True
    return gp_obj


def setup_storybook_grade(
    scene: bpy.types.Scene,
    *,
    saturation: float = 1.18,
    brightness: float = 0.012,
    contrast: float = 0.055,
) -> bpy.types.NodeTree:
    """Apply a clean LDR-like storybook saturation and contrast lift in Blender 5.3 Compositor."""
    ng = bpy.data.node_groups.new("StorybookGrade", "CompositorNodeTree")
    scene.compositing_node_group = ng

    rl = ng.nodes.new("CompositorNodeRLayers")
    hs = ng.nodes.new("CompositorNodeHueSat")
    hs.inputs["Hue"].default_value = 0.5
    hs.inputs["Saturation"].default_value = saturation
    hs.inputs["Value"].default_value = 1.0
    hs.inputs["Factor"].default_value = 1.0

    bc = ng.nodes.new("CompositorNodeBrightContrast")
    bc.inputs["Brightness"].default_value = brightness
    bc.inputs["Contrast"].default_value = contrast

    out = ng.nodes.new("NodeGroupOutput")
    ng.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")

    ng.links.new(rl.outputs["Image"], hs.inputs["Image"])
    ng.links.new(hs.outputs["Image"], bc.inputs["Image"])
    ng.links.new(bc.outputs["Image"], out.inputs["Image"])
    return ng


def _clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def _eval_ease(t: float, kind: str = "smooth") -> float:
    u = _clamp01(t)
    if kind == "linear":
        return u
    if kind == "whip":
        return 1.0 - (1.0 - u) ** 4
    if kind == "punch":
        return 1.0 - (1.0 - u) ** 3
    return u * u * u * (u * (u * 6.0 - 15.0) + 10.0)


def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _lerp3(a: Sequence[float], b: Sequence[float], t: float) -> list[float]:
    return [_lerp(a[0], b[0], t), _lerp(a[1], b[1], t), _lerp(a[2], b[2], t)]


def _hermite_channel(
    f: float,
    cur: Mapping[str, Any],
    nxt: Mapping[str, Any],
    prev: Mapping[str, Any] | None,
    after: Mapping[str, Any] | None,
    read_fn: Any,
) -> float:
    span = float(nxt["f"] - cur["f"])
    u = _clamp01((f - cur["f"]) / span)
    u2 = u * u
    u3 = u2 * u
    p = float(read_fn(cur))
    q = float(read_fn(nxt))
    rate = (q - p) / span

    def harmonic(adj: float) -> float:
        return (2.0 * adj * rate) / (adj + rate) if adj * rate > 0.0 else 0.0

    m0 = harmonic((p - float(read_fn(prev))) / (cur["f"] - prev["f"])) if prev and cur["f"] > prev["f"] else 0.0
    m1 = harmonic((float(read_fn(after)) - q) / (after["f"] - nxt["f"])) if after and after["f"] > nxt["f"] else 0.0
    return (2.0 * u3 - 3.0 * u2 + 1.0) * p + (u3 - 2.0 * u2 + u) * span * m0 + (-2.0 * u3 + 3.0 * u2) * q + (u3 - u2) * span * m1


def _to_blender_vec(v: Sequence[float], threejs_coords: bool) -> list[float]:
    if threejs_coords:
        return [float(v[0]), -float(v[2]), float(v[1])]
    return [float(v[0]), float(v[1]), float(v[2])]


def evaluate_camera(
    f: float,
    keys: Sequence[Mapping[str, Any]],
    *,
    fps: int = 30,
    path: str = "spline",
    kicks: Sequence[Mapping[str, Any]] | None = None,
    threejs_coords: bool = False,
) -> dict[str, Any]:
    """Evaluate camera position, look target, vertical FOV, roll, and focus distance at 0-based frame `f`."""
    if not keys:
        raise ValueError("evaluate_camera requires at least one key")

    idx = 0
    for i, k in enumerate(keys):
        if k["f"] <= f:
            idx = i
        else:
            break

    cur = keys[idx]
    prev = keys[idx - 1] if idx > 0 else None
    nxt = keys[idx + 1] if idx + 1 < len(keys) else None
    after = keys[idx + 2] if idx + 2 < len(keys) else None
    spline_default = path == "spline"

    pos = _to_blender_vec(cur["pos"], threejs_coords)
    look = _to_blender_vec(cur["look"], threejs_coords)
    fov = float(cur.get("fov", 42.0))
    roll_deg = float(cur.get("roll", 0.0))
    fstop = float(cur.get("fstop", 4.0))

    dur = cur.get("dur")
    if prev and not cur.get("cut") and dur and dur > 0 and f < cur["f"] + dur:
        t = _eval_ease((f - cur["f"]) / float(dur), str(cur.get("ease", "smooth")))
        pos = _lerp3(_to_blender_vec(prev["pos"], threejs_coords), pos, t)
        look = _lerp3(_to_blender_vec(prev["look"], threejs_coords), look, t)
        fov = _lerp(float(prev.get("fov", 42.0)), fov, t)
        roll_deg = _lerp(float(prev.get("roll", 0.0)), roll_deg, t)
        fstop = _lerp(float(prev.get("fstop", 4.0)), fstop, t)
    elif nxt and not nxt.get("cut") and not nxt.get("dur") and nxt["f"] > cur["f"]:
        use_spline = spline_default or nxt.get("ease") == "spline"
        if use_spline:
            prev_s = prev if (prev and not cur.get("cut") and not cur.get("dur") and (spline_default or cur.get("ease") == "spline")) else None
            after_s = after if (after and not after.get("cut") and not after.get("dur") and (spline_default or after.get("ease") == "spline")) else None
            pos = [
                _hermite_channel(f, cur, nxt, prev_s, after_s, lambda k, c=i: _to_blender_vec(k["pos"], threejs_coords)[c])
                for i in range(3)
            ]
            look = [
                _hermite_channel(f, cur, nxt, prev_s, after_s, lambda k, c=i: _to_blender_vec(k["look"], threejs_coords)[c])
                for i in range(3)
            ]
            fov = _hermite_channel(f, cur, nxt, prev_s, after_s, lambda k: float(k.get("fov", 42.0)))
            roll_deg = _hermite_channel(f, cur, nxt, prev_s, after_s, lambda k: float(k.get("roll", 0.0)))
            fstop = _hermite_channel(f, cur, nxt, prev_s, after_s, lambda k: float(k.get("fstop", 4.0)))
        else:
            t = _eval_ease((f - cur["f"]) / float(nxt["f"] - cur["f"]), str(nxt.get("ease", "smooth")))
            pos = _lerp3(pos, _to_blender_vec(nxt["pos"], threejs_coords), t)
            look = _lerp3(look, _to_blender_vec(nxt["look"], threejs_coords), t)
            fov = _lerp(fov, float(nxt.get("fov", 42.0)), t)
            roll_deg = _lerp(roll_deg, float(nxt.get("roll", 0.0)), t)
            fstop = _lerp(fstop, float(nxt.get("fstop", 4.0)), t)
    else:
        hold_start = (cur["f"] + dur) if (prev and not cur.get("cut") and dur) else cur["f"]
        hold_sec = max(0.0, (f - hold_start) / float(fps))
        creep = float(cur.get("creep", 0.14))
        if creep != 0.0 and hold_sec > 0.0:
            dx, dy, dz = look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]
            length = math.sqrt(dx * dx + dy * dy + dz * dz) or 1.0
            d = min(length * 0.25, creep * hold_sec)
            pos = [pos[0] + (dx / length) * d, pos[1] + (dy / length) * d, pos[2] + (dz / length) * d]

    if kicks:
        for k in kicks:
            age = f - k["f"]
            dur_k = int(k.get("dur", 7))
            if age < 0 or age >= dur_k:
                continue
            decay = (1.0 - age / float(dur_k)) ** 1.6
            sign = 1.0 if int(age) % 2 == 0 else -1.0
            amp = float(k.get("amp", 0.085))
            pos[0] += sign * amp * 0.65 * decay
            pos[2] += sign * amp * decay
            look[0] += sign * amp * 0.35 * decay
            look[2] += sign * amp * 0.55 * decay
            roll_deg += sign * float(k.get("roll_deg", 3.2)) * decay

    focus_dist = max(0.35, (Vector(look) - Vector(pos)).length)
    return {
        "pos": pos,
        "look": look,
        "fov": fov,
        "roll_deg": roll_deg,
        "focus_dist": focus_dist,
        "fstop": fstop,
    }


def animate_camera(
    scene: bpy.types.Scene,
    cam_obj: bpy.types.Object,
    keys: Sequence[Mapping[str, Any]],
    *,
    fps: int = 30,
    path: str = "spline",
    kicks: Sequence[Mapping[str, Any]] | None = None,
    threejs_coords: bool = False,
    use_dof: bool = True,
) -> dict[int, Vector]:
    """Bake `cam_obj` over `[scene.frame_start, scene.frame_end]` from director camera keys.

    Returns `{frame: Vector(pos)}` so `BlenderCardActor` can project targets without per-frame `scene.frame_set`.
    """
    cam_data = cam_obj.data
    cam_data.type = "PERSP"
    cam_data.sensor_fit = "VERTICAL"
    cam_data.clip_start = 0.04
    cam_data.clip_end = 60.0
    cam_data.dof.use_dof = use_dof

    locs: list[tuple[float, float, float]] = []
    rots: list[tuple[float, float, float]] = []
    lenses: list[float] = []
    focuses: list[float] = []
    fstops: list[float] = []
    cam_pos: dict[int, Vector] = {}
    prev_rot: Euler | None = None

    for frame in range(scene.frame_start, scene.frame_end + 1):
        f_zero = frame - scene.frame_start
        st = evaluate_camera(f_zero, keys, fps=fps, path=path, kicks=kicks, threejs_coords=threejs_coords)
        pos_v = Vector(st["pos"])
        look_v = Vector(st["look"])

        rot_mat = (look_v - pos_v).to_track_quat("-Z", "Y").to_matrix().to_4x4()
        if abs(st["roll_deg"]) > 1e-4:
            rot_mat = rot_mat @ Matrix.Rotation(math.radians(-st["roll_deg"]), 4, "Z")
        e = rot_mat.to_euler("XYZ", prev_rot) if prev_rot is not None else rot_mat.to_euler("XYZ")
        prev_rot = e

        cam_data.angle_y = math.radians(st["fov"])
        locs.append((pos_v.x, pos_v.y, pos_v.z))
        rots.append((e.x, e.y, e.z))
        lenses.append(cam_data.lens)
        focuses.append(st["focus_dist"])
        fstops.append(st["fstop"])
        cam_pos[frame] = pos_v

    bake_fcurves(cam_obj, "location", locs, start=scene.frame_start)
    bake_fcurves(cam_obj, "rotation_euler", rots, start=scene.frame_start)
    bake_fcurves(cam_data, "lens", lenses, start=scene.frame_start)
    bake_fcurves(cam_data, "dof.focus_distance", focuses, start=scene.frame_start)
    bake_fcurves(cam_data, "dof.aperture_fstop", fstops, start=scene.frame_start)
    return cam_pos
