"""Synthesize the approved script with the saved local OmniVoice prompt."""
import argparse
import os
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prompt", type=Path)
    parser.add_argument("--speed", type=float, default=1.04)
    args = parser.parse_args()
    os.environ.setdefault("HF_HOME", str(ROOT / ".cache" / "omnivoice"))
    os.environ.setdefault("HF_HUB_OFFLINE", "1")
    os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
    import torch
    from omnivoice.models.omnivoice import OmniVoice, VoiceClonePrompt

    torch.set_num_threads(6)
    torch.manual_seed(903)
    mps = torch.backends.mps.is_available()
    device = "mps" if mps else "cpu"
    print(f"Loading local OmniVoice on {device}", flush=True)
    model = OmniVoice.from_pretrained(
        "k2-fsa/OmniVoice", device_map=device, dtype=torch.float16 if mps else torch.float32
    )
    prompt = VoiceClonePrompt.load(str(args.prompt))
    paragraphs = (HERE / "narration.txt").read_text().strip().split("\n\n")
    # Longer takes retain the narration cadence across adjoining beats.
    takes = [paragraphs[:3], paragraphs[3:4], paragraphs[4:]]
    rate = model.sampling_rate
    gap = np.zeros(round(.105 * rate), dtype=np.float32)
    segments = [np.zeros(round(.075 * rate), dtype=np.float32)]
    for i, paragraphs in enumerate(takes):
        (audio,) = model.generate(
            text=" ".join(paragraphs), voice_clone_prompt=prompt,
            language="en", speed=args.speed, num_step=24
        )
        words = len(" ".join(paragraphs).split())
        if not words / 5.5 < len(audio) / rate < words / 2:
            raise RuntimeError(f"Take {i + 1} has an unexpected duration: {len(audio) / rate:.2f}s")
        # OmniVoice pads each take. Keep the audible consonants and set the inter-take gap explicitly.
        active = np.flatnonzero(np.abs(audio) > .003)
        head = max(0, int(active[0] - .026 * rate))
        tail = min(len(audio), int(active[-1] + .052 * rate))
        segments.extend([audio[head:tail], gap])
        print(f"Take {i + 1}: {(tail - head) / rate:.2f}s", flush=True)
    sf.write(HERE / "take.wav", np.concatenate(segments), rate, subtype="PCM_16")


if __name__ == "__main__":
    main()
