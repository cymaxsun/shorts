"""Generate a mixer-ready 48 kHz mono WAV and word timestamps via the ElevenLabs REST API."""

import argparse
import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import urllib.error
import urllib.parse
import urllib.request


DEFAULT_MODEL_ID = "eleven_v4"
DEFAULT_OUTPUT_FORMAT = "mp3_44100_128"


def load_dotenv(env_path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not env_path.is_file():
        return values
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key:
            values[key] = val
    return values


def alignment_to_words(alignment: dict) -> list[dict]:
    chars = alignment.get("characters") or []
    starts = alignment.get("character_start_times_seconds") or []
    ends = alignment.get("character_end_times_seconds") or []
    words: list[dict] = []
    cur_chars: list[str] = []
    cur_start: float | None = None
    cur_end: float | None = None

    for ch, st, en in zip(chars, starts, ends):
        if ch.isspace():
            if cur_chars and cur_start is not None and cur_end is not None:
                words.append({
                    "word": "".join(cur_chars),
                    "start": round(float(cur_start), 3),
                    "end": round(float(cur_end), 3),
                })
                cur_chars = []
                cur_start = None
                cur_end = None
        else:
            if cur_start is None:
                cur_start = float(st)
            cur_chars.append(ch)
            cur_end = float(en)

    if cur_chars and cur_start is not None and cur_end is not None:
        words.append({
            "word": "".join(cur_chars),
            "start": round(float(cur_start), 3),
            "end": round(float(cur_end), 3),
        })
    return words


def main() -> None:
    project_root = Path(__file__).resolve().parents[1]
    dotenv = load_dotenv(project_root / ".env")

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("narration", type=Path, help="UTF-8 file containing only spoken text")
    parser.add_argument("output", type=Path, help="Destination WAV, such as src/videos/<name>/voice/voice.wav")
    parser.add_argument(
        "--voice-id",
        default=os.environ.get("ELEVENLABS_VOICE_ID") or dotenv.get("ELEVENLABS_VOICE_ID"),
        help="ElevenLabs voice_id (or set ELEVENLABS_VOICE_ID in .env)",
    )
    parser.add_argument("--model-id", default=DEFAULT_MODEL_ID, help=f"ElevenLabs model_id (default: {DEFAULT_MODEL_ID})")
    parser.add_argument("--output-format", default=DEFAULT_OUTPUT_FORMAT, help=f"API output_format (default: {DEFAULT_OUTPUT_FORMAT})")
    parser.add_argument("--speed", type=float, default=1.0, help="Speech speed (0.7 to 1.2, default 1.0)")
    parser.add_argument("--stability", type=float, default=0.45, help="Voice stability (0.0 to 1.0)")
    parser.add_argument("--similarity-boost", type=float, default=0.75, help="Voice similarity boost (0.0 to 1.0)")
    parser.add_argument("--style", type=float, default=0.0, help="Voice style exaggeration (0.0 to 1.0)")
    parser.add_argument("--words-out", type=Path, help="Destination words.json (default: <output_dir>/words.json)")
    parser.add_argument("--no-words", action="store_true", help="Skip writing words.json")
    args = parser.parse_args()

    api_key = os.environ.get("ELEVENLABS_API_KEY") or dotenv.get("ELEVENLABS_API_KEY")
    if not api_key:
        parser.error("ELEVENLABS_API_KEY is not set in environment or .env")
    if not args.voice_id:
        parser.error("Provide --voice-id or set ELEVENLABS_VOICE_ID in .env")
    if args.output.suffix.lower() != ".wav":
        parser.error("The output must have a .wav extension")

    try:
        narration = args.narration.read_text(encoding="utf-8").strip()
    except (OSError, UnicodeError) as error:
        parser.error(str(error))
    if not narration:
        parser.error("The narration file is empty")

    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        parser.error("FFmpeg must be on PATH")

    query = urllib.parse.urlencode({"output_format": args.output_format})
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{urllib.parse.quote(args.voice_id)}/with-timestamps?{query}"
    payload = {
        "text": narration,
        "model_id": args.model_id,
        "voice_settings": {
            "stability": args.stability,
            "similarity_boost": args.similarity_boost,
            "style": args.style,
            "speed": args.speed,
        },
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", errors="replace")
        print(f"ElevenLabs API error ({err.code}): {detail}", file=sys.stderr)
        sys.exit(1)

    audio_b64 = body.get("audio_base64")
    if not audio_b64:
        print("ElevenLabs API response missing audio_base64", file=sys.stderr)
        sys.exit(1)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.output.parent) as temp:
        raw_audio = Path(temp) / "raw.audio"
        converted_audio = Path(temp) / "voice.wav"
        raw_audio.write_bytes(base64.b64decode(audio_b64))
        subprocess.run(
            [
                ffmpeg,
                "-v", "error",
                "-i", str(raw_audio),
                "-ac", "1",
                "-ar", "48000",
                "-c:a", "pcm_s16le",
                str(converted_audio),
            ],
            check=True,
        )
        converted_audio.replace(args.output)

    print(args.output)

    if not args.no_words:
        alignment = body.get("normalized_alignment") or body.get("alignment") or {}
        words = alignment_to_words(alignment)
        words_out = args.words_out or (args.output.parent / "words.json")
        words_out.write_text(json.dumps(words, indent=2) + "\n", encoding="utf-8")
        print(words_out)


if __name__ == "__main__":
    main()
