#!/usr/bin/env python3
"""Blender EEVEE render of The Watchmaker's Bench with the real 2D StickActor on a card.

The 3D set, lighting, Line Art, and camera render in EEVEE. The character stays hand-drawn 2D:
this script writes a per-frame pose track, Remotion draws it with `drawStickCharacter` into an
alpha PNG sequence, and the sequence is mapped onto a camera-facing card in the set.

Run everything with `src/videos/blender-workbench/render.sh [playblast|master] [--high] [--samples N]
[--frames A-B --png] [--skip-cards]` and `render.sh merge` (see render.sh for splitting across machines), or by hand:
  blender --background --python render_eevee.py -- --plan       # camera + card track JSON only
  npx remotion render src/index.tsx BlenderWorkbenchCard <dir> --sequence --image-format=png
  blender --background --python render_eevee.py -- --playblast  # or --master
"""

from __future__ import annotations

import math
import re
import sys
import time
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[2]
sys.path.insert(0, str(REPO_ROOT / "scripts"))

import blender_card
import blender_render

BLEND_SRC = HERE / "clockmakers-workbench.blend"
OUT_DIR = REPO_ROOT / "out" / "blender-workbench"
PUBLIC_DIR = REPO_ROOT / "public" / "blender-workbench"
TRACK_PATH = PUBLIC_DIR / "card_track.json"
CARD_DIR = PUBLIC_DIR / "card"

# Mirrors direction.ts so the EEVEE cut matches the Three.js blocking the team signed off on.
FPS = 30
FRAMES = 8 * FPS
SWITCH_FRAME = 79  # 0-based, like direction.ts
CARD_Y = -0.47  # card plane depth (square to the room; camera stays within ~20 deg)
CAMERA_KEYS = [
    {"f": 0, "pos": [0.62, 1.63, 3.62], "look": [0.018, 1.29, 0.19], "fov": 47, "fstop": 5.6},
    {"f": 45, "pos": [0.46, 1.73, 3.06], "look": [-0.08, 1.24, 0.27], "fov": 46, "fstop": 4.2},
    {"f": 84, "pos": [0.18, 1.73, 2.63], "look": [-0.19, 1.16, 0.34], "fov": 45, "fstop": 4.0},
    {"f": 131, "pos": [0.37, 1.77, 1.87], "look": [0.51, 1.05, 0.31], "fov": 38, "fstop": 4.0},
    {"f": 192, "pos": [-0.21, 1.77, 3.31], "look": [0.04, 1.29, 0.16], "fov": 46, "fstop": 5.2},
    {"f": FRAMES - 1, "pos": [-0.40, 1.80, 3.58], "look": [0.04, 1.31, 0.08], "fov": 46, "fstop": 5.6},
]

SPEC = {
    "seed": 924,
    "outfit": {"style": "overalls", "primary": "#ac6145", "secondary": "#426e70", "accent": "#d5a166"},
    "headgear": {"hair": "bun", "hairColor": "#392b33", "hairClip": "#d8a15b", "accessories": ["round_glasses"]},
}


def smootherstep(x: float, edge0: float, edge1: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def three(v: tuple[float, float, float]) -> tuple[float, float, float]:
    """Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)."""
    return (v[0], -v[2], v[1])


def setup_set_lineart(scene: bpy.types.Scene, cam_obj: bpy.types.Object) -> None:
    set_col = bpy.data.collections.new("SetLines")
    scene.collection.children.link(set_col)
    skip_re = re.compile(
        r"(WorkshopFloor|WindowNight|Distant|Far_|Across_the_Street|Across the Street|Roof Gable|Lit Window|LampBulb|Plaster Ceiling|Wall Left Side|Wall Right Side|Arch Highlight Bead|Carved Arch|PlasterArch|Window Edge Bead|Window Pilaster)"
    )
    for obj in list(bpy.data.objects):
        if obj.type == "MESH" and not skip_re.search(obj.name):
            set_col.objects.link(obj)
    blender_render.setup_lineart(
        scene,
        source_collection=set_col,
        camera_obj=cam_obj,
        color=(0.035, 0.025, 0.055, 1.0),
        radius=0.0034,
        crease_threshold=0.65,
        opacity=0.80,
        stroke_depth_offset=0.008,
    )


def ensure_world_mood(scene: bpy.types.Scene) -> None:
    world = scene.world or bpy.data.worlds.new("WorkshopMood")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = next((n for n in nt.nodes if n.type == "BACKGROUND"), None)
    if bg is None:
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputWorld")
        bg = nt.nodes.new("ShaderNodeBackground")
        nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    bg.inputs["Color"].default_value = (0.04, 0.07, 0.16, 1.0)
    bg.inputs["Strength"].default_value = 0.55


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if "--merge" in argv:  # join PNG ranges rendered on one or more machines into the master MP4
        out = blender_render.merge_png_sequence(OUT_DIR / "frames", PUBLIC_DIR / "eevee-render.mp4", FPS)
        print(f"MERGE_DONE {out}")
        return
    mode = "master" if "--master" in argv else "plan" if "--plan" in argv else "playblast"
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.open_mainfile(filepath=str(BLEND_SRC))
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = FRAMES
    ensure_world_mood(scene)

    switch_btn = bpy.data.objects["SwitchButton"]
    switch_contact = bpy.data.objects["SwitchContact"]
    lamp_bulb = bpy.data.objects["LampBulb"]
    switch_base_z = switch_btn.location.z

    cool_win = bpy.data.objects.get("Cool window")
    if cool_win and cool_win.type == "LIGHT":
        cool_win.data.energy = 320.0
        cool_win.data.color = (0.34, 0.62, 1.0)
    warm_fill = bpy.data.objects.get("Warm edge fill")
    if warm_fill and warm_fill.type == "LIGHT":
        warm_fill.data.energy = 55.0
    practical = bpy.data.objects.get("Practical preview")
    if practical and practical.type == "LIGHT":
        practical.data.color = (1.0, 0.60, 0.24)
        practical.data.energy = 0.0

    bounce_data = bpy.data.lights.new("LampWarmBounce", "POINT")
    bounce_data.color = (1.0, 0.72, 0.36)
    bounce_data.shadow_soft_size = 0.35
    bounce_obj = bpy.data.objects.new("LampWarmBounce", bounce_data)
    scene.collection.objects.link(bounce_obj)
    bounce_obj.location = (0.32, -0.45, 1.24)

    bulb_bsdf = next(n for n in lamp_bulb.data.materials[0].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bulb_bsdf.inputs["Emission Color"].default_value = (1.0, 0.65, 0.20, 1.0)

    cam_obj = bpy.data.objects["Workbench inspection camera"]
    scene.camera = cam_obj
    setup_set_lineart(scene, cam_obj)
    blender_render.setup_storybook_grade(scene, saturation=1.18, brightness=0.012, contrast=0.055)
    cam_pos = blender_render.animate_camera(scene, cam_obj, CAMERA_KEYS, fps=FPS, path="spline", threejs_coords=True, use_dof=True)

    actor = blender_card.BlenderCardActor(
        "Clockmaker", SPEC, scene=scene, camera=cam_obj, camera_positions=cam_pos, scale=1.02, emission=1.18
    )

    switch_contact_base = switch_contact.matrix_world.translation.copy()
    switch_locs: list[tuple[float, float, float]] = []
    practical_e: list[float] = []
    bounce_e: list[float] = []
    bulb_e: list[float] = []

    for frame in range(1, FRAMES + 1):
        f = frame - 1  # direction.ts frame

        travel = smootherstep(f, SWITCH_FRAME - 5, SWITCH_FRAME) - 0.40 * smootherstep(f, SWITCH_FRAME + 3, SWITCH_FRAME + 12)
        dz = -0.043 * travel
        switch_locs.append((switch_btn.location.x, switch_btn.location.y, switch_base_z + dz))

        power = smootherstep(f, SWITCH_FRAME, SWITCH_FRAME + 10)
        practical_e.append(power * 360.0)
        bounce_e.append(power * 42.0)
        bulb_e.append(0.035 + power * 14.0)

        reach = smootherstep(f, 40, 73) * (1.0 - smootherstep(f, 88, 112))
        settle = smootherstep(f, 117, 166)
        relief = smootherstep(f, 167, 216)
        hand_approach = 0.115 * (1.0 - reach)

        # World heading: she starts facing the window (180), turns toward the bench through a
        # profile, and settles on a 3/4 toward camera. The card works out the 2D view each frame.
        heading = 180.0 + (38.0 - 180.0) * smootherstep(f, 6, 34)

        contact_x = switch_contact_base.x
        contact_y = switch_contact_base.y
        contact_z = switch_contact_base.z + dz
        target = (contact_x - hand_approach, contact_y, contact_z + hand_approach * 0.52)

        char_tint = (0.88 + 0.12 * power, 0.94 - 0.10 * power, 1.0 - 0.19 * power)
        blink = 1.0 - abs(f - 86) / 4.0 if 82 < f < 90 else None
        opts = dict(
            t=f / FPS,
            expr="skeptical" if f < 84 else "deadpan" if f < 103 else "smile",
            tilt=-3 + reach * 12 + settle * 8 - relief * 7,
            headTilt=-7 + reach * 10 + settle * 7,
            look=0.65,
            lookDown=0.20 + 0.42 * reach + 0.26 * settle - 0.27 * relief,
            light=-2.35 + 1.39 * power,
            leftArm="hip",
            rightArm="rest",
        )
        if blink is not None:
            opts["blink"] = blink

        actor.pose(
            frame,
            # Card plane stands between the bench's front edge (y -0.50) and the switch (y -0.43):
            # the edge still overlaps her legs while her 2D hand lands on top of the switch.
            at=(-0.52 + 0.075 * reach - 0.023 * relief, CARD_Y, 0.0),
            yaw=0.0,
            heading=heading,
            tint=blender_card.card_tint(char_tint),
            reach_world={"side": 1, "amount": reach, "lockTip": True, "target": target},
            feet_world=[
                {"ankle": three((-0.60, 0.018, 0.38)), "toe": three((-0.55, 0.018, 0.424))},
                {"ankle": three((-0.45, 0.018, 0.30)), "toe": three((-0.39, 0.018, 0.336))},
            ],
            **opts,
        )

    blender_render.bake_fcurves(switch_btn, "location", switch_locs)
    if practical and practical.type == "LIGHT":
        blender_render.bake_fcurves(practical.data, "energy", practical_e)
    blender_render.bake_fcurves(bounce_data, "energy", bounce_e)
    bulb_sock = bulb_bsdf.inputs["Emission Strength"]
    blender_render.bake_fcurves(bulb_sock.id_data, bulb_sock.path_from_id("default_value"), bulb_e)

    actor.write_track(TRACK_PATH, fps=FPS)
    print(f"TRACK_WRITTEN {TRACK_PATH} frames={len(actor.frames)}")
    if mode == "plan":
        return

    actor.attach_sequence(CARD_DIR)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT_DIR / "eevee-scene.blend"))

    out_mp4 = OUT_DIR / "eevee-playblast.mp4" if mode == "playblast" else PUBLIC_DIR / "eevee-render.mp4"
    quality = "high" if "--high" in argv else "fast"
    blender_render.configure_eevee(scene, mode=mode, quality=quality, fps=FPS, frame_start=1, frame_end=FRAMES, out_path=out_mp4)
    png_dir = OUT_DIR / ("frames-playblast" if mode == "playblast" else "frames")
    print("RENDER_ARGS", blender_render.apply_render_args(scene, argv, png_dir))

    if "--still" in argv:
        frame = int(argv[argv.index("--still") + 1])
        scene.frame_set(frame)
        if hasattr(scene.render.image_settings, "media_type"):
            scene.render.image_settings.media_type = "IMAGE"
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = str(OUT_DIR / f"eevee-still-{frame:03d}.png")
        bpy.ops.render.render(write_still=True)
        print(f"STILL_DONE {scene.render.filepath}")
        return

    t0 = time.monotonic()
    bpy.ops.render.render(animation=True)
    elapsed = time.monotonic() - t0
    n = len(range(scene.frame_start, scene.frame_end + 1, scene.frame_step))
    out = png_dir if "--png" in argv else out_mp4
    print(f"RENDER_DONE mode={mode} out={out} frames={n} elapsed={elapsed:.2f}s ({elapsed / max(1, n):.3f}s/f)")


if __name__ == "__main__":
    main()
