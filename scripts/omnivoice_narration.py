"""Generate a mixer-ready narration WAV with the local OmniVoice model."""

import argparse
import math
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory


def generate_from_prompt(args, narration, output):
    import soundfile
    import torch
    from omnivoice.models.omnivoice import OmniVoice, VoiceClonePrompt

    device = args.device or ("mps" if torch.backends.mps.is_available() else "cpu")
    model = OmniVoice.from_pretrained(
        "k2-fsa/OmniVoice", device_map=device, dtype=torch.float32 if device == "cpu" else torch.float16
    )
    prompt = VoiceClonePrompt.load(str(args.voice_prompt))
    (audio,) = model.generate(
        text=narration, language="en", speed=args.speed, voice_clone_prompt=prompt,
    )
    soundfile.write(output, audio, model.sampling_rate)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("narration", type=Path, help="UTF-8 file containing only spoken text")
    parser.add_argument("output", type=Path, help="Destination WAV, such as voice/voice.wav")
    voice = parser.add_mutually_exclusive_group()
    voice.add_argument("--instruct", help="OmniVoice voice design attributes")
    voice.add_argument("--ref-audio", type=Path, help="Reference WAV for voice cloning")
    voice.add_argument("--voice-prompt", type=Path, help="Trusted local OmniVoice voice-prompt.pt file")
    parser.add_argument("--ref-text", help="Transcript of the reference audio")
    parser.add_argument("--speed", type=float, default=1.0)
    parser.add_argument("--device", help="Override automatic device selection, e.g. cpu")
    args = parser.parse_args()

    if args.voice_prompt and not args.voice_prompt.is_file():
        parser.error(f"Voice prompt does not exist: {args.voice_prompt}")
    if args.ref_audio:
        if not args.ref_audio.is_file():
            parser.error(f"Reference audio does not exist: {args.ref_audio}")
        if not args.ref_text or not args.ref_text.strip():
            parser.error("--ref-audio requires --ref-text")
    elif args.ref_text is not None:
        parser.error("--ref-text requires --ref-audio")
    if not math.isfinite(args.speed) or args.speed <= 0:
        parser.error("--speed must be a finite positive number")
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
    project_root = Path(__file__).resolve().parents[1]
    infer = project_root / ".venv-omnivoice/bin/omnivoice-infer"
    if not args.voice_prompt and not infer.is_file():
        parser.error("Install OmniVoice in .venv-omnivoice using the README instructions")
    os.environ.setdefault("HF_HOME", str(project_root / ".cache/omnivoice"))
    os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.output.parent) as temp:
        raw_audio = Path(temp) / "raw.wav"
        converted_audio = Path(temp) / "voice.wav"
        if args.voice_prompt:
            generate_from_prompt(args, narration, raw_audio)
        else:
            command = [
                str(infer), f"--text={narration}", "--output", str(raw_audio),
                "--language", "en", "--speed", str(args.speed),
            ]
            if args.device:
                command.extend(["--device", args.device])
            if args.ref_audio:
                command.extend([f"--ref_audio={args.ref_audio}", f"--ref_text={args.ref_text}"])
            else:
                command.extend(["--instruct", args.instruct or "male, american accent"])
            subprocess.run(command, check=True)
        subprocess.run(
            [ffmpeg, "-v", "error", "-i", str(raw_audio), "-ac", "1", "-ar", "48000",
             "-c:a", "pcm_s16le", str(converted_audio)],
            check=True,
        )
        converted_audio.replace(args.output)
    print(args.output)


if __name__ == "__main__":
    main()
