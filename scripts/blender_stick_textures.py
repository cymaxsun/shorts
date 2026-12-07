#!/usr/bin/env python3
"""Generate crisp anti-aliased 2D expression atlas and 360-wrap outfit textures for Blender stickmen.

Run with `.venv/bin/python scripts/blender_stick_textures.py` (requires Pillow).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
from typing import Iterable, Sequence

from PIL import Image, ImageDraw, ImageFont

INK = (27, 23, 36, 255)       # #1b1724 dark charcoal-plum
WHITE = (255, 255, 255, 255)
MOUTH_DARK = (89, 30, 42, 255)
TONGUE = (235, 108, 120, 255)
SWEAT = (142, 214, 255, 255)

EXPRESSIONS: list[str] = [
    "neutral",
    "smile",
    "skeptical",
    "deadpan",
    "shock",
    "angry",
    "smug",
    "worried",
    "blink",
    "talk_open",
    "talk_mid",
    "teeth_grin",
    "awkward",
    "squint",
    "sad",
    "happy_closed",
]


def hex_to_rgba(h: str, alpha: int = 255) -> tuple[int, int, int, int]:
    s = h.strip().lstrip("#")
    if len(s) == 3:
        s = "".join(ch * 2 for ch in s)
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), alpha)


def scale_rgba(c: tuple[int, int, int, int], factor: float) -> tuple[int, int, int, int]:
    return (
        max(0, min(255, int(c[0] * factor))),
        max(0, min(255, int(c[1] * factor))),
        max(0, min(255, int(c[2] * factor))),
        c[3],
    )


def outfit_filename(
    style: str,
    primary: str,
    secondary: str = "#f7f6f2",
    accent: str = "#f0c84b",
    label: str = "",
) -> str:
    key = f"{style.lower()}|{primary.lower()}|{secondary.lower()}|{accent.lower()}|{label}"
    digest = hashlib.md5(key.encode("utf-8")).hexdigest()[:8]
    return f"outfit_{style.lower()}_{digest}.png"


def _quad_pts(a: tuple[float, float], c: tuple[float, float], b: tuple[float, float], n: int = 16) -> list[tuple[float, float]]:
    pts: list[tuple[float, float]] = []
    for i in range(n + 1):
        t = i / n
        s = 1.0 - t
        pts.append((
            s * s * a[0] + 2 * s * t * c[0] + t * t * b[0],
            s * s * a[1] + 2 * s * t * c[1] + t * t * b[1],
        ))
    return pts


def _through_pts(a: tuple[float, float], mid: tuple[float, float], b: tuple[float, float], n: int = 16) -> list[tuple[float, float]]:
    c = (2 * mid[0] - 0.5 * (a[0] + b[0]), 2 * mid[1] - 0.5 * (a[1] + b[1]))
    return _quad_pts(a, c, b, n)


def _draw_thick_curve(draw: ImageDraw.ImageDraw, pts: Sequence[tuple[float, float]], width: float, fill: tuple[int, int, int, int]) -> None:
    if len(pts) < 2:
        return
    w = max(1, int(round(width)))
    r = width * 0.5
    draw.line(list(pts), fill=fill, width=w, joint="curve")
    for px, py in (pts[0], pts[-1]):
        draw.ellipse([px - r, py - r, px + r, py + r], fill=fill)


def _draw_arc_pts(cx: float, cy: float, rx: float, ry: float, deg_a: float, deg_b: float, n: int = 20) -> list[tuple[float, float]]:
    pts: list[tuple[float, float]] = []
    for i in range(n + 1):
        ang = math.radians(deg_a + (deg_b - deg_a) * (i / n))
        pts.append((cx + math.cos(ang) * rx, cy + math.sin(ang) * ry))
    return pts


def _draw_rounded_teeth_box(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    w_half: float,
    h_half: float,
    stroke_w: float,
) -> None:
    r = min(h_half * 0.72, w_half * 0.35)
    box = [cx - w_half, cy - h_half, cx + w_half, cy + h_half]
    draw.rounded_rectangle(box, radius=r, fill=WHITE, outline=INK, width=int(round(stroke_w)))
    inner_w = max(2, int(round(stroke_w * 0.55)))
    draw.line([(cx - w_half + stroke_w * 0.4, cy), (cx + w_half - stroke_w * 0.4, cy)], fill=INK, width=inner_w)
    for frac in (-0.52, 0.0, 0.52):
        tx = cx + frac * w_half
        draw.line([(tx, cy - h_half + stroke_w * 0.3), (tx, cy + h_half - stroke_w * 0.3)], fill=INK, width=inner_w)


def _draw_open_mouth(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    stroke_w: float,
    tongue: bool = False,
) -> None:
    pts = _draw_arc_pts(cx, cy, rx, ry, 0, 180, 24)
    pts.append((cx - rx, cy))
    draw.polygon(pts, fill=MOUTH_DARK)
    # Top teeth band
    teeth_h = ry * 0.28
    draw.rectangle([cx - rx * 0.88, cy, cx + rx * 0.88, cy + teeth_h], fill=WHITE)
    if tongue:
        draw.ellipse([cx - rx * 0.44, cy + ry * 0.42, cx + rx * 0.46, cy + ry * 0.92], fill=TONGUE)
    _draw_thick_curve(draw, _draw_arc_pts(cx, cy, rx, ry, 0, 180, 24) + [(cx - rx, cy)], stroke_w, INK)


def render_expression_tile(expr: str, tile_px: int = 512) -> Image.Image:
    """Render one expression tile at 2x supersampling then downsample with LANCZOS."""
    ss = 2
    S = tile_px * ss
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    u = S / 512.0  # 1.0 = 1/512 of tile at 1x, so 2.0 px at 2x SS
    cx, cy = 256.0 * u, 248.0 * u
    eye_dx = 74.0 * u
    eye_y = cy - 18.0 * u
    brow_y = eye_y - 62.0 * u
    mouth_y = cy + 92.0 * u
    lw = 17.0 * u
    brow_w = 18.0 * u

    # Eye styles per expression
    for side in (-1, 1):
        ex = cx + side * eye_dx

        if expr == "blink":
            _draw_thick_curve(d, [(ex - 36 * u, eye_y), (ex + 36 * u, eye_y)], lw * 0.95, INK)
            brow_pts = _through_pts((ex - 36 * u, brow_y + 8 * u), (ex, brow_y + 2 * u), (ex + 36 * u, brow_y + 8 * u))
            _draw_thick_curve(d, brow_pts, brow_w, INK)
            continue

        if expr == "happy_closed":
            _draw_thick_curve(d, _draw_arc_pts(ex, eye_y + 14 * u, 36 * u, 26 * u, 200, 340), lw, INK)
            brow_pts = _through_pts((ex - 34 * u, brow_y - 4 * u), (ex, brow_y - 14 * u), (ex + 34 * u, brow_y - 4 * u))
            _draw_thick_curve(d, brow_pts, brow_w, INK)
            continue

        if expr in ("shock", "worried", "awkward"):
            rx = 42 * u if expr == "shock" else 37 * u
            ry = 48 * u if expr == "shock" else 40 * u
            d.ellipse([ex - rx, eye_y - ry, ex + rx, eye_y + ry], fill=WHITE, outline=INK, width=int(round(12 * u)))
            gaze = 9 * u if expr == "awkward" else 0.0
            pr = 11.5 * u
            py = eye_y + (5 * u if expr == "worried" else 0.0)
            d.ellipse([ex + gaze - pr, py - pr, ex + gaze + pr, py + pr], fill=INK)
        elif expr == "squint":
            pts = [(ex + 26 * u * side, eye_y - 22 * u), (ex - 26 * u * side, eye_y), (ex + 26 * u * side, eye_y + 22 * u)]
            _draw_thick_curve(d, pts, lw, INK)
        else:
            # Classic Rick's Clips bold solid oval dot or half-lid eye
            erx = 23.0 * u
            ery = 27.0 * u
            if expr in ("deadpan", "skeptical", "smug", "angry", "sad"):
                d.ellipse([ex - erx, eye_y - ery * 0.72, ex + erx, eye_y + ery * 0.78], fill=INK)
                if expr == "deadpan":
                    d.rectangle([ex - 34 * u, eye_y - 40 * u, ex + 34 * u, eye_y - 7 * u], fill=(0, 0, 0, 0))
                    _draw_thick_curve(d, [(ex - 32 * u, eye_y - 7 * u), (ex + 32 * u, eye_y - 7 * u)], 13 * u, INK)
            else:
                d.ellipse([ex - erx, eye_y - ery, ex + erx, eye_y + ery], fill=INK)
                d.ellipse([ex - 8 * u, eye_y - 12 * u, ex + 1 * u, eye_y - 3 * u], fill=WHITE)

        # Expressive eyebrows
        if expr == "neutral":
            bpts = _through_pts((ex - 34 * u, brow_y), (ex, brow_y - 6 * u), (ex + 34 * u, brow_y))
        elif expr == "smile":
            bpts = _through_pts((ex - 34 * u, brow_y - 7 * u), (ex, brow_y - 16 * u), (ex + 34 * u, brow_y - 7 * u))
        elif expr == "skeptical":
            if side < 0:
                bpts = _through_pts((ex - 36 * u, brow_y + 6 * u), (ex, brow_y + 1 * u), (ex + 36 * u, brow_y - 3 * u))
            else:
                bpts = _through_pts((ex - 36 * u, brow_y - 20 * u), (ex, brow_y - 28 * u), (ex + 36 * u, brow_y - 12 * u))
        elif expr == "deadpan":
            bpts = [(ex - 36 * u, brow_y + 4 * u), (ex + 36 * u, brow_y + 4 * u)]
        elif expr == "shock":
            bpts = _draw_arc_pts(ex, brow_y - 16 * u, 36 * u, 16 * u, 200, 340)
        elif expr == "angry":
            bpts = [(ex - side * 34 * u, brow_y + 20 * u), (ex + side * 34 * u, brow_y - 16 * u)]
        elif expr == "smug":
            if side < 0:
                bpts = _through_pts((ex - 34 * u, brow_y + 5 * u), (ex, brow_y), (ex + 34 * u, brow_y - 5 * u))
            else:
                bpts = _through_pts((ex - 34 * u, brow_y - 14 * u), (ex, brow_y - 24 * u), (ex + 34 * u, brow_y - 10 * u))
        elif expr in ("worried", "sad", "awkward"):
            bpts = _through_pts((ex - side * 34 * u, brow_y - 14 * u), (ex, brow_y - 7 * u), (ex + side * 34 * u, brow_y + 12 * u))
        elif expr == "squint":
            bpts = [(ex - side * 34 * u, brow_y + 12 * u), (ex + side * 34 * u, brow_y - 7 * u)]
        else:
            bpts = _through_pts((ex - 34 * u, brow_y - 2 * u), (ex, brow_y - 9 * u), (ex + 34 * u, brow_y - 2 * u))
        _draw_thick_curve(d, bpts, brow_w, INK)

    # Mouths
    if expr in ("neutral", "blink"):
        _draw_thick_curve(d, [(cx - 35 * u, mouth_y), (cx + 35 * u, mouth_y - 2 * u)], lw, INK)
    elif expr == "smile":
        _draw_thick_curve(d, _draw_arc_pts(cx, mouth_y - 16 * u, 50 * u, 28 * u, 18, 162), lw, INK)
    elif expr == "happy_closed":
        _draw_thick_curve(d, _draw_arc_pts(cx, mouth_y - 20 * u, 60 * u, 36 * u, 15, 165), lw, INK)
    elif expr == "skeptical":
        mpts = _through_pts((cx - 46 * u, mouth_y + 12 * u), (cx + 2 * u, mouth_y - 2 * u), (cx + 44 * u, mouth_y - 14 * u))
        _draw_thick_curve(d, mpts, lw, INK)
    elif expr == "deadpan":
        _draw_thick_curve(d, [(cx - 38 * u, mouth_y + 5 * u), (cx + 38 * u, mouth_y - 5 * u)], lw, INK)
    elif expr == "shock":
        d.ellipse([cx - 42 * u, mouth_y - 42 * u, cx + 42 * u, mouth_y + 60 * u], fill=MOUTH_DARK)
        d.ellipse([cx - 21 * u, mouth_y + 22 * u, cx + 21 * u, mouth_y + 52 * u], fill=TONGUE)
        d.ellipse([cx - 42 * u, mouth_y - 42 * u, cx + 42 * u, mouth_y + 60 * u], outline=INK, width=int(round(14 * u)))
    elif expr in ("angry", "sad"):
        _draw_thick_curve(d, _draw_arc_pts(cx, mouth_y + 26 * u, 48 * u, 26 * u, 200, 340), lw, INK)
    elif expr == "smug":
        mpts = _through_pts((cx - 36 * u, mouth_y + 5 * u), (cx + 10 * u, mouth_y + 10 * u), (cx + 50 * u, mouth_y - 16 * u))
        _draw_thick_curve(d, mpts, lw, INK)
    elif expr == "worried":
        wpts = [(cx - 50 * u + i * 8.3 * u, mouth_y + 10 * u * math.sin(i * 1.35)) for i in range(13)]
        _draw_thick_curve(d, wpts, lw * 0.9, INK)
    elif expr == "talk_open":
        _draw_open_mouth(d, cx, mouth_y - 8 * u, 60 * u, 50 * u, 14 * u, tongue=True)
    elif expr == "talk_mid":
        _draw_open_mouth(d, cx, mouth_y - 4 * u, 44 * u, 30 * u, 13 * u, tongue=True)
    elif expr == "teeth_grin":
        _draw_rounded_teeth_box(d, cx, mouth_y + 2 * u, 64 * u, 34 * u, 14 * u)
    elif expr == "awkward":
        _draw_rounded_teeth_box(d, cx, mouth_y + 2 * u, 60 * u, 26 * u, 13 * u)
    elif expr == "squint":
        _draw_thick_curve(d, [(cx - 42 * u, mouth_y + 7 * u), (cx + 42 * u, mouth_y - 5 * u)], lw, INK)

    # Sweat drop accent on worried / awkward
    if expr in ("worried", "awkward"):
        sx, sy = cx + 128 * u, cy - 78 * u
        drop = [
            (sx, sy - 32 * u),
            (sx + 18 * u, sy + 2 * u),
            (sx + 13 * u, sy + 24 * u),
            (sx, sy + 28 * u),
            (sx - 13 * u, sy + 24 * u),
            (sx - 18 * u, sy + 2 * u),
        ]
        d.polygon(drop, fill=SWEAT, outline=INK)
        _draw_thick_curve(d, drop + [drop[0]], 7 * u, INK)
        d.ellipse([sx - 9 * u, sy + 1 * u, sx - 1 * u, sy + 9 * u], fill=WHITE)

    return im.resize((tile_px, tile_px), Image.Resampling.LANCZOS)


def generate_faces_atlas(out_dir: Path, tile_px: int = 512) -> tuple[Path, Path]:
    cols, rows = 4, 4
    atlas = Image.new("RGBA", (cols * tile_px, rows * tile_px), (0, 0, 0, 0))
    manifest: dict[str, dict[str, float | int]] = {}

    for idx, name in enumerate(EXPRESSIONS):
        col = idx % cols
        row = idx // cols
        tile = render_expression_tile(name, tile_px=tile_px)
        atlas.paste(tile, (col * tile_px, row * tile_px))
        # Blender UV v=0 is bottom-left; PIL row=0 is top.
        manifest[name] = {
            "col": col,
            "row": row,
            "u_offset": col * 0.25,
            "v_offset": (rows - 1 - row) * 0.25,
            "u_scale": 0.25,
            "v_scale": 0.25,
        }

    atlas_path = out_dir / "faces_atlas.png"
    manifest_path = out_dir / "faces_atlas.json"
    atlas.save(atlas_path, "PNG")
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return atlas_path, manifest_path


def generate_outfit_texture(
    out_dir: Path,
    style: str,
    primary: str,
    secondary: str = "#f7f6f2",
    accent: str = "#f0c84b",
    label: str = "",
    width: int = 1024,
    height: int = 512,
) -> Path:
    """Render a seamless 360-wrap cylindrical torso texture (front at u=0.5, back seam at u=0.0/1.0)."""
    W, H = width, height
    pri = hex_to_rgba(primary)
    sec = hex_to_rgba(secondary)
    acc = hex_to_rgba(accent)
    pri_dark = scale_rgba(pri, 0.78)
    sec_dark = scale_rgba(sec, 0.80)

    im = Image.new("RGBA", (W, H), pri)
    d = ImageDraw.Draw(im)
    lw = max(4, W // 170)
    cx = W * 0.5  # Front center

    st = style.lower()
    if st == "overalls":
        # Shirt base across top; overalls cover lower torso + bib + front & back straps
        im.paste(Image.new("RGBA", (W, H), sec), (0, 0))
        waist_y = int(H * 0.52)
        d.rectangle([0, waist_y, W, H], fill=pri)
        d.line([(0, waist_y), (W, waist_y)], fill=INK, width=lw)

        # Front overall bib (centered at u=0.5)
        bib_hw = int(W * 0.13)
        bib_top = int(H * 0.26)
        d.rectangle([cx - bib_hw, bib_top, cx + bib_hw, waist_y + 4], fill=pri)
        d.line([(cx - bib_hw, waist_y), (cx - bib_hw, bib_top), (cx + bib_hw, bib_top), (cx + bib_hw, waist_y)], fill=INK, width=lw)

        # Front straps + brass buttons (matching shoulder top x at cx +/- 0.105*W)
        strap_w = int(W * 0.036)
        for s in (-1, 1):
            top_cx = cx + s * int(W * 0.105)
            bot_cx = cx + s * (bib_hw - strap_w * 0.5 - 4)
            poly = [
                (top_cx - strap_w * 0.5, -2),
                (top_cx + strap_w * 0.5, -2),
                (bot_cx + strap_w * 0.5, bib_top + 6),
                (bot_cx - strap_w * 0.5, bib_top + 6),
            ]
            d.polygon(poly, fill=pri)
            d.line([poly[0], poly[3]], fill=INK, width=max(2, lw // 2))
            d.line([poly[1], poly[2]], fill=INK, width=max(2, lw // 2))
            bx = bot_cx
            by = bib_top + int(H * 0.045)
            br = int(W * 0.013)
            d.ellipse([bx - br, by - br, bx + br, by + br], fill=acc, outline=INK, width=max(2, lw // 2))

        # Front bib pocket
        pk_w, pk_h = int(W * 0.075), int(H * 0.11)
        d.rounded_rectangle(
            [cx - pk_w, bib_top + int(H * 0.09), cx + pk_w, bib_top + int(H * 0.09) + pk_h],
            radius=8,
            fill=pri_dark,
            outline=INK,
            width=max(2, lw // 2),
        )

        # Back straps & back pockets (wrapping around u=0.0 and u=1.0 seamlessly)
        back_center_y = int(H * 0.36)
        for bx_anchor in (0.0, float(W)):
            for s in (-1, 1):
                top_cx = bx_anchor + s * int(W * 0.105)
                bot_cx = bx_anchor + s * int(W * 0.025)
                poly = [
                    (top_cx - strap_w * 0.5, -2),
                    (top_cx + strap_w * 0.5, -2),
                    (bot_cx + strap_w * 0.5, back_center_y + 4),
                    (bot_cx - strap_w * 0.5, back_center_y + 4),
                ]
                d.polygon(poly, fill=pri)
                d.line([poly[0], poly[3]], fill=INK, width=max(2, lw // 2))
                d.line([poly[1], poly[2]], fill=INK, width=max(2, lw // 2))
            # Back bib patch at u=0 / u=1
            patch_hw = int(W * 0.09)
            d.rectangle([bx_anchor - patch_hw, back_center_y - 10, bx_anchor + patch_hw, waist_y + 4], fill=pri)
            d.line(
                [(bx_anchor - patch_hw, waist_y), (bx_anchor - patch_hw, back_center_y - 10), (bx_anchor + patch_hw, back_center_y - 10), (bx_anchor + patch_hw, waist_y)],
                fill=INK,
                width=lw,
            )
            # Back pockets
            for s in (-1, 1):
                px = bx_anchor + s * int(W * 0.08)
                pw, ph = int(W * 0.05), int(H * 0.14)
                d.rounded_rectangle([px - pw, int(H * 0.60), px + pw, int(H * 0.60) + ph], radius=8, fill=pri_dark, outline=INK, width=max(2, lw // 2))

    elif st in ("suit", "tweed_suit"):
        # Jacket body, V-shirt, tie, buttons, back vent seam
        d.polygon([(cx - int(W * 0.08), 0), (cx + int(W * 0.08), 0), (cx, int(H * 0.42))], fill=sec, outline=INK)
        d.polygon([
            (cx, int(H * 0.05)),
            (cx - int(W * 0.024), int(H * 0.30)),
            (cx, int(H * 0.38)),
            (cx + int(W * 0.024), int(H * 0.30)),
        ], fill=acc, outline=INK)
        # Lapels
        for s in (-1, 1):
            d.polygon([
                (cx + s * int(W * 0.08), 0),
                (cx + s * int(W * 0.115), int(H * 0.22)),
                (cx, int(H * 0.42)),
            ], fill=pri_dark, outline=INK)
        for by in (int(H * 0.48), int(H * 0.62)):
            d.ellipse([cx - 8, by - 8, cx + 8, by + 8], fill=INK)
        # Subtle back center seam
        d.line([(0, int(H * 0.05)), (0, H)], fill=pri_dark, width=max(2, lw // 2))
        d.line([(W - 1, int(H * 0.05)), (W - 1, H)], fill=pri_dark, width=max(2, lw // 2))

    elif st == "highvis":
        # High-visibility neon vest with 360 silver reflective bands + front zipper
        d.rectangle([0, int(H * 0.46), W, int(H * 0.56)], fill=sec, outline=INK, width=max(2, lw // 2))
        d.rectangle([0, int(H * 0.68), W, int(H * 0.78)], fill=sec, outline=INK, width=max(2, lw // 2))
        for s in (-1, 1):
            vx = cx + s * int(W * 0.09)
            d.rectangle([vx - 18, 0, vx + 18, int(H * 0.46)], fill=sec, outline=INK, width=max(2, lw // 2))
        d.line([(cx, 0), (cx, H)], fill=INK, width=lw)
        d.rounded_rectangle([cx + int(W * 0.06), int(H * 0.18), cx + int(W * 0.14), int(H * 0.34)], radius=6, fill=pri_dark, outline=INK, width=max(2, lw // 2))

    elif st == "uniform":
        # Crisp officer/worker uniform: shirt + front placket + pockets + 360 dark utility belt
        d.line([(cx, 0), (cx, int(H * 0.68))], fill=INK, width=lw)
        for s in (-1, 1):
            px = cx + s * int(W * 0.09)
            d.rounded_rectangle([px - 36, int(H * 0.22), px + 36, int(H * 0.38)], radius=6, fill=pri_dark, outline=INK, width=max(2, lw // 2))
        d.rectangle([0, int(H * 0.68), W, int(H * 0.80)], fill=INK)
        d.rounded_rectangle([cx - 34, int(H * 0.66), cx + 34, int(H * 0.82)], radius=8, fill=acc, outline=INK, width=lw)

    elif st == "hoodie":
        # Front pocket + drawstrings + folded back hood
        d.rounded_rectangle([cx - int(W * 0.14), int(H * 0.56), cx + int(W * 0.14), int(H * 0.82)], radius=14, fill=pri_dark, outline=INK, width=lw)
        for s in (-1, 1):
            d.line([(cx + s * 22, 0), (cx + s * 26, int(H * 0.28))], fill=sec, width=max(4, lw))
        # Back hood drape at u=0 / u=1
        for bx_anchor in (0, W):
            d.ellipse([bx_anchor - int(W * 0.16), -int(H * 0.12), bx_anchor + int(W * 0.16), int(H * 0.26)], fill=pri_dark, outline=INK, width=lw)

    else:
        # Clean tee: collar rim + subtle hem
        d.arc([cx - int(W * 0.10), -int(H * 0.08), cx + int(W * 0.10), int(H * 0.14)], start=0, end=180, fill=sec_dark, width=lw * 2)
        d.line([(0, int(H * 0.88)), (W, int(H * 0.88))], fill=pri_dark, width=max(2, lw // 2))

    if label:
        try:
            font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", size=max(16, H // 18))
        except OSError:
            font = ImageFont.load_default()
        tx, ty = cx + int(W * 0.085), int(H * 0.24)
        d.rounded_rectangle([tx - 44, ty - 18, tx + 44, ty + 18], radius=4, fill=WHITE, outline=INK, width=2)
        d.text((tx, ty), label[:8], fill=INK, font=font, anchor="mm")

    out_path = out_dir / outfit_filename(style, primary, secondary, accent, label)
    im.save(out_path, "PNG")
    return out_path


def parse_outfit_spec(spec: str) -> tuple[str, str, str, str, str]:
    parts = spec.split(":")
    style = parts[0] if len(parts) > 0 and parts[0] else "tee"
    primary = parts[1] if len(parts) > 1 and parts[1] else "#426e70"
    secondary = parts[2] if len(parts) > 2 and parts[2] else "#f7f6f2"
    accent = parts[3] if len(parts) > 3 and parts[3] else "#f0c84b"
    label = parts[4] if len(parts) > 4 else ""
    return style, primary, secondary, accent, label


def main(argv: Iterable[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Generate Blender stickman expression atlas and outfit textures.")
    parser.add_argument("--out-dir", type=Path, default=Path("assets/blender_stick"))
    parser.add_argument("--atlas-only", action="store_true")
    parser.add_argument(
        "--outfit",
        action="append",
        default=[],
        help="Outfit spec 'style:primary:secondary:accent[:label]' (repeatable).",
    )
    args = parser.parse_args(list(argv) if argv is not None else None)
    args.out_dir.mkdir(parents=True, exist_ok=True)

    atlas_path, manifest_path = generate_faces_atlas(args.out_dir)
    print(f"Wrote {atlas_path} and {manifest_path}")

    if not args.atlas_only:
        specs = args.outfit or [
            "overalls:#ac6145:#426e70:#d5a166",
            "suit:#232838:#f7f6f2:#d83a3e",
            "highvis:#c4e639:#e4ebf2:#2b303a",
            "tee:#3b6eb5:#f7f6f2:#ffd644",
            "uniform:#2d4a7a:#f7f6f2:#f0c84b",
            "hoodie:#d95d45:#f7f6f2:#1b1724",
        ]
        for spec in specs:
            out_path = generate_outfit_texture(args.out_dir, *parse_outfit_spec(spec))
            print(f"Wrote {out_path}")


if __name__ == "__main__":
    main()
