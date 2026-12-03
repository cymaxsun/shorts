"""Composite stable word captions onto a DictionaryBet render made without captions."""
import argparse
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[3]
DEFAULT_FONT = Path("/System/Library/Fonts/Supplemental/Arial Black.ttf")


def timeline():
    source = """
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => {
  const {outputText} = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, esModuleInterop: true}
  });
  module._compile(outputText, filename);
};
const {captions, FPS, frames} = require('./src/videos/dictionary-bet/story.ts');
console.log(JSON.stringify({captions, FPS, frames}));
"""
    return json.loads(subprocess.check_output(["node", "-e", source], cwd=ROOT))


def render_word(word, font, size, baseline, tracking, outline):
    image = Image.new("RGBA", size)
    draw = ImageDraw.Draw(image)
    width = font.getlength(word) + tracking * (len(word) - 1)
    left = (size[0] - width) / 2
    positions = [left + font.getlength(word[:i + 1]) - font.getlength(letter) + i * tracking
                 for i, letter in enumerate(word)]
    ink = "#251b27"
    for letter, x in zip(word, positions):
        draw.text((x, baseline), letter, font=font, anchor="ls",
                  fill=ink, stroke_width=outline, stroke_fill=ink)
    for letter, x in zip(word, positions):
        draw.text((x, baseline), letter, font=font, anchor="ls", fill="#fffdfa")
    return image


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("picture", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--font", type=Path, default=DEFAULT_FONT)
    args = parser.parse_args()

    data = timeline()
    probe = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
        "stream=width,height,nb_frames", "-of", "json", str(args.picture)
    ])
    stream = json.loads(probe)["streams"][0]
    if int(stream["nb_frames"]) != data["frames"]:
        raise ValueError("The picture and caption timeline have different frame counts.")

    width, height = stream["width"], stream["height"]
    captions = data["captions"]
    scale = height / 1920
    font = ImageFont.truetype(str(args.font), round(80 * scale))
    tracking = -1.75 * scale
    outline = round(4.5 * scale)
    longest = max(font.getlength(caption["text"]) for caption in captions)
    strip_width = round((longest + 12 * outline) / 4) * 4
    strip_height = round(144 * scale / 2) * 2
    left = ((width - strip_width) // 4) * 2
    top = round(1290 * scale / 2) * 2
    baseline = round(1381.5 * scale) - top
    size = (strip_width, strip_height)
    empty = bytes(strip_width * strip_height * 4)

    audio = ROOT / "public/dictionary-bet/mix.wav"
    command = [
        "ffmpeg", "-v", "error", "-y", "-i", str(args.picture),
        "-f", "rawvideo", "-pixel_format", "rgba", "-video_size", f"{strip_width}x{strip_height}",
        "-framerate", str(data["FPS"]), "-i", "-", "-i", str(audio),
        "-filter_complex",
        f"[0:v]setrange=full[picture];[picture][1:v]overlay={left}:{top}:"
        "format=yuv420:shortest=1,setrange=full[video]",
        "-map", "[video]", "-map", "2:a:0", "-c:v", "libx264", "-preset", "veryfast",
        "-crf", "15", "-pix_fmt", "yuvj420p", "-color_range", "pc", "-colorspace", "bt470bg",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(args.output),
    ]

    target = 0
    index = 0
    active = None
    payload = empty
    with subprocess.Popen(command, stdin=subprocess.PIPE) as ffmpeg:
        assert ffmpeg.stdin is not None
        while target < data["frames"]:
            while index < len(captions) and captions[index]["endFrame"] <= target:
                index += 1
            item = captions[index] if index < len(captions) else None
            word = item["text"] if item and item["startFrame"] <= target else None
            if word != active:
                active = word
                payload = render_word(word, font, size, baseline, tracking, outline).tobytes() if word else empty
            ffmpeg.stdin.write(payload)
            target += 1
        ffmpeg.stdin.close()
        if ffmpeg.wait() != 0:
            raise RuntimeError("Could not write the captioned export.")

    print(f"Burned {len(captions)} captions across {target} frames.")


if __name__ == "__main__":
    main()
