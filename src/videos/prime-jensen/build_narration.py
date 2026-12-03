"""Synthesize the Jensen narrator takes with a saved local OmniVoice prompt."""

import argparse
import os
from pathlib import Path

from narration_script import HERE, read_takes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--voice-prompt", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--take", action="append", help="Generate only the selected passage. Repeat for several.")
    parser.add_argument("--speed", type=float, default=1.13)
    args = parser.parse_args()
    if not args.voice_prompt.is_file():
        parser.error(f"Voice prompt does not exist: {args.voice_prompt}")
    if args.speed <= 0:
        parser.error("Speed must be positive")

    takes = read_takes()
    if args.take and (missing := set(args.take) - takes.keys()):
        parser.error(f"Unknown narrator takes: {', '.join(sorted(missing))}")

    os.environ.setdefault("HF_HOME", str(HERE.parents[2] / ".cache" / "omnivoice"))
    os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
    import soundfile as sf
    import torch
    from omnivoice.models.omnivoice import OmniVoice, VoiceClonePrompt

    torch.set_num_threads(6)
    torch.manual_seed(687)
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    print(f"Loading OmniVoice on {device}", flush=True)
    model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map=device, dtype=torch.float16)
    prompt = VoiceClonePrompt.load(str(args.voice_prompt))
    args.out.mkdir(parents=True, exist_ok=True)
    # One passage per generation preserves the delivery across shot boundaries.
    # Decode separately because mixed-length MPS batches garbled shorter items.
    for key, beats in takes.items():
        if args.take and key not in args.take:
            continue
        line = " ".join(text for _, text in beats)
        speech = line.replace("Huang", "Hwong").replace("NVIDIA", "en-vidia")
        (audio,) = model.generate(text=speech, voice_clone_prompt=prompt, language="en", speed=args.speed)
        if len(audio) < model.sampling_rate / 5:
            raise RuntimeError(f"OmniVoice returned an incomplete take for {key}")
        temporary = args.out / f".{key}.tmp.wav"
        sf.write(temporary, audio, model.sampling_rate)
        temporary.replace(args.out / f"{key}.wav")
        print(f"{key}: {len(audio) / model.sampling_rate:.2f}s", flush=True)


if __name__ == "__main__":
    main()
