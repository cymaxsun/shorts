#!/usr/bin/env python3
"""Generate dense 60-frame contact sheets and hi-res 540x960 reference keyframes
from references/ricks-clips/videos/*.mp4 for visual agent comparisons.
"""

from __future__ import annotations

import json
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
VIDEOS_DIR = ROOT / "videos"
SHEETS_DIR = ROOT / "sheets"
FRAMES_DIR = ROOT / "frames"
INDEX_PATH = ROOT / "frames_index.json"

SHEET_COLS = 10
SHEET_ROWS = 6
SHEET_COUNT = SHEET_COLS * SHEET_ROWS  # 60 frames/video (~1 fps)
TILE_W, TILE_H = 270, 480
FRAME_W, FRAME_H = 540, 960
KEYFRAME_FRACTIONS = [0.04, 0.16, 0.28, 0.40, 0.52, 0.64, 0.76, 0.90]


def probe_video(path: Path) -> dict:
    cmd = [
        "ffprobe",
        "-v", "error",
        "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate:format=duration",
        "-of", "json",
        str(path),
    ]
    out = subprocess.check_output(cmd, text=True)
    data = json.loads(out)
    stream = data["streams"][0]
    dur = float(data["format"]["duration"])
    return {
        "width": int(stream["width"]),
        "height": int(stream["height"]),
        "duration": dur,
    }


def extract_frame_pil(video: Path, ts: float, w: int, h: int) -> Image.Image:
    cmd = [
        "ffmpeg",
        "-v", "error",
        "-ss", f"{ts:.3f}",
        "-i", str(video),
        "-frames:v", "1",
        "-vf", f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:black",
        "-f", "image2pipe",
        "-vcodec", "png",
        "pipe:1",
    ]
    raw = subprocess.check_output(cmd)
    from io import BytesIO
    return Image.open(BytesIO(raw)).convert("RGB")


def process_video(video: Path) -> dict:
    stem = video.stem
    info = probe_video(video)
    dur = info["duration"]

    # 1. Extract 60 evenly spaced tiles in one fast ffmpeg pass
    # Target fps = SHEET_COUNT / dur so we get ~60 frames across the whole video.
    fps_expr = SHEET_COUNT / max(dur, 1.0)
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        cmd = [
            "ffmpeg",
            "-v", "error",
            "-i", str(video),
            "-vf", (
                f"fps={fps_expr:.6f},"
                f"scale={TILE_W}:{TILE_H}:force_original_aspect_ratio=decrease,"
                f"pad={TILE_W}:{TILE_H}:(ow-iw)/2:(oh-ih)/2:black"
            ),
            "-frames:v", str(SHEET_COUNT),
            "-q:v", "3",
            str(tmp / "f_%03d.jpg"),
        ]
        subprocess.check_call(cmd)
        tile_files = sorted(tmp.glob("f_*.jpg"))

        sheet = Image.new("RGB", (SHEET_COLS * TILE_W, SHEET_ROWS * TILE_H), (12, 12, 16))
        draw = ImageDraw.Draw(sheet)
        try:
            font = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 16)
        except OSError:
            font = ImageFont.load_default()

        for idx in range(min(len(tile_files), SHEET_COUNT)):
            im = Image.open(tile_files[idx]).convert("RGB")
            c = idx % SHEET_COLS
            r = idx // SHEET_COLS
            x0, y0 = c * TILE_W, r * TILE_H
            sheet.paste(im, (x0, y0))
            ts = (idx + 0.5) * dur / SHEET_COUNT
            label = f"{idx + 1:02d} {ts:04.1f}s"
            draw.rectangle([x0 + 4, y0 + 4, x0 + 96, y0 + 26], fill=(0, 0, 0))
            draw.text((x0 + 8, y0 + 6), label, fill=(255, 255, 255), font=font)

        sheet_path = SHEETS_DIR / f"{stem}_sheet.jpg"
        sheet.save(sheet_path, "JPEG", quality=84, optimize=True)

    # 2. Extract 8 crisp 540x960 individual comparison frames
    frame_entries = []
    for frac in KEYFRAME_FRACTIONS:
        ts = max(0.3, min(dur - 0.3, dur * frac))
        sec_tag = f"{int(round(ts)):02d}s"
        out_name = f"{stem}_t{sec_tag}.jpg"
        out_path = FRAMES_DIR / out_name
        im = extract_frame_pil(video, ts, FRAME_W, FRAME_H)
        im.save(out_path, "JPEG", quality=86, optimize=True)
        frame_entries.append({
            "file": f"frames/{out_name}",
            "time_s": round(ts, 2),
        })

    return {
        "id": stem,
        "duration_s": round(dur, 2),
        "source_resolution": f"{info['width']}x{info['height']}",
        "sheet": f"sheets/{stem}_sheet.jpg",
        "sheet_frames": min(len(tile_files), SHEET_COUNT),
        "frames": frame_entries,
    }


def main() -> None:
    SHEETS_DIR.mkdir(parents=True, exist_ok=True)
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)

    videos = sorted(VIDEOS_DIR.glob("*.mp4"))
    if not videos:
        raise SystemExit(f"No videos found in {VIDEOS_DIR}")

    results = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        futs = {pool.submit(process_video, v): v for v in videos}
        for fut in as_completed(futs):
            res = fut.result()
            results.append(res)
            print(f"done {res['id']}: sheet={res['sheet_frames']}f, hi-res={len(res['frames'])}f ({res['duration_s']}s)")

    results.sort(key=lambda r: r["id"])
    INDEX_PATH.write_text(
        json.dumps(
            {
                "sheet_grid": f"{SHEET_COLS}x{SHEET_ROWS}",
                "sheet_tile_px": f"{TILE_W}x{TILE_H}",
                "frame_px": f"{FRAME_W}x{FRAME_H}",
                "total_videos": len(results),
                "total_sheet_frames": sum(r["sheet_frames"] for r in results),
                "total_hires_frames": sum(len(r["frames"]) for r in results),
                "videos": results,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {INDEX_PATH}")


if __name__ == "__main__":
    main()
