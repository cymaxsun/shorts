"""Burn the same cues shown in Studio onto the finished 1440 x 2560 picture."""

import argparse
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[3]
DEFAULT_FONT = Path("/System/Library/Fonts/Supplemental/Arial Black.ttf")
WIDTH = 1440
BAND_HEIGHT = 160
BAND_Y = 1720


def timeline():
    script = """
const fs = require("node:fs");
const ts = require("typescript");
for (const suffix of [".ts", ".tsx"]) {
  require.extensions[suffix] = (mod, filename) => {
    const {outputText} = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX,
      },
    });
    mod._compile(outputText, filename);
  };
}
const {captionFrames} = require("./src/videos/fake-flush/captions.tsx");
const {FPS, FRAMES} = require("./src/videos/fake-flush/story.ts");
process.stdout.write(JSON.stringify({captionFrames, FPS, FRAMES}));
"""
    return json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT))


def card(text, font):
    supersample = 2
    scale = WIDTH / 1080 * supersample
    baseline = 106 * supersample
    spacing = -1.8 * scale
    width = font.getlength(text) + (len(text) - 1) * spacing
    left = (WIDTH * supersample - width) / 2
    glyphs = [(left + font.getlength(text[:i]) + i * spacing, glyph) for i, glyph in enumerate(text)]
    canvas = Image.new("RGBA", (WIDTH * supersample, BAND_HEIGHT * supersample))
    draw = ImageDraw.Draw(canvas)
    for x, glyph in glyphs:
        draw.text((x, baseline), glyph, font=font, anchor="ls",
                  fill="#151323", stroke_width=round(4 * scale), stroke_fill="#151323")
    for x, glyph in glyphs:
        draw.text((x, baseline), glyph, font=font, anchor="ls", fill="white")
    return canvas.resize((WIDTH, BAND_HEIGHT), Image.Resampling.LANCZOS).tobytes()


def burn(picture, audio, output, font_path):
    cues = timeline()
    font = ImageFont.truetype(str(font_path), round(78 * WIDTH / 1080 * 2))
    blank = bytes(WIDTH * BAND_HEIGHT * 4)
    overlay = [blank] * cues["FRAMES"]
    for cue in cues["captionFrames"]:
        start, end = cue["start"], min(cue["end"], cues["FRAMES"])
        overlay[start:end] = [card(cue["text"], font)] * (end - start)

    cmd = [
        "ffmpeg", "-v", "error", "-y", "-i", str(picture), "-i", str(audio),
        "-f", "rawvideo", "-pixel_format", "rgba", "-video_size", f"{WIDTH}x{BAND_HEIGHT}",
        "-framerate", str(cues["FPS"]), "-i", "pipe:0",
        "-filter_complex", f"[0:v][2:v]overlay=0:{BAND_Y}:format=auto,format=yuv420p[picture]",
        "-map", "[picture]", "-map", "1:a:0", "-c:v", "libx264", "-preset", "veryfast",
        "-crf", "16", "-c:a", "copy", "-movflags", "+faststart", str(output),
    ]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as ffmpeg:
        try:
            for pixels in overlay:
                ffmpeg.stdin.write(pixels)
            ffmpeg.stdin.close()
        except BrokenPipeError as error:
            ffmpeg.wait()
            raise RuntimeError("FFmpeg could not apply the caption track") from error
        if ffmpeg.wait():
            raise subprocess.CalledProcessError(ffmpeg.returncode, cmd)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("picture", type=Path, help="Remotion export with showCaptions=false")
    parser.add_argument("audio", type=Path, help="Encoded final AAC mix")
    parser.add_argument("output", type=Path)
    parser.add_argument("--font", type=Path, default=DEFAULT_FONT)
    args = parser.parse_args()
    burn(args.picture, args.audio, args.output, args.font)
