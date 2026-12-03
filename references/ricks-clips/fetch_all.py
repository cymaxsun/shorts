import concurrent.futures
import json
import os
import subprocess
from pathlib import Path

BASE = Path("references/ricks-clips")
VID_DIR = BASE / "videos"
META_DIR = BASE / "meta"
TX_DIR = BASE / "transcripts"
WAV_DIR = BASE / "tmp_wav"

for d in (VID_DIR, META_DIR, TX_DIR, WAV_DIR):
    d.mkdir(parents=True, exist_ok=True)

YT_DLP = ".venv/bin/yt-dlp"
NODE_PATH = "/Users/maxsun/.nvm/versions/node/v25.0.0/bin/node"
WHISPER_CLI = "/opt/homebrew/bin/whisper-cli"
WHISPER_MODEL = "out/fake-flush/ggml-base.en.bin"

rows = [json.loads(l) for l in open(BASE / "shorts_flat.jsonl") if l.strip()][:33]

def fetch_one(item):
    idx, row = item
    vid = row["id"]
    prefix = f"{idx:02d}_{vid}"
    mp4_path = VID_DIR / f"{prefix}.mp4"
    info_path = META_DIR / f"{prefix}.info.json"
    tx_json = TX_DIR / f"{prefix}.json"
    tx_txt = TX_DIR / f"{prefix}.txt"
    wav_path = WAV_DIR / f"{prefix}.wav"

    url = f"https://www.youtube.com/shorts/{vid}"

    if not mp4_path.exists() or not info_path.exists():
        cmd = [
            YT_DLP,
            "--js-runtimes", f"node:{NODE_PATH}",
            "-f", "bestvideo[ext=mp4][height<=1920]+bestaudio[ext=m4a]/best[ext=mp4]/best",
            "--merge-output-format", "mp4",
            "--write-info-json",
            "-o", str(VID_DIR / f"{prefix}.%(ext)s"),
            "--no-progress",
            "--quiet",
            "--no-warnings",
            url,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            return (idx, vid, f"DOWNLOAD_ERR: {res.stderr.strip()[:200]}")

        # Move info.json and vtt to meta/
        src_info = VID_DIR / f"{prefix}.info.json"
        if src_info.exists():
            src_info.rename(info_path)
        for vtt in VID_DIR.glob(f"{prefix}*.vtt"):
            vtt.rename(META_DIR / vtt.name)

    # Extract 16kHz mono wav and transcribe with whisper-cli for clean punctuation + word/segment timing
    if not tx_txt.exists() or not tx_json.exists():
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(mp4_path), "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", str(wav_path)],
            check=True,
        )
        subprocess.run(
            [
                WHISPER_CLI,
                "-m", WHISPER_MODEL,
                "-f", str(wav_path),
                "-ojf",
                "-otxt",
                "-of", str(TX_DIR / prefix),
                "-np",
            ],
            check=True,
            capture_output=True,
        )
        if wav_path.exists():
            wav_path.unlink()

    return (idx, vid, "OK")

print(f"Downloading and transcribing {len(rows)} stickman animation shorts...")
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
    for idx, vid, status in ex.map(fetch_one, enumerate(rows, 1)):
        print(f"[{idx:02d}/33] {vid}: {status}", flush=True)

# Clean up tmp_wav
if WAV_DIR.exists():
    try:
        WAV_DIR.rmdir()
    except OSError:
        pass

# Build catalog.json
catalog = []
for idx, row in enumerate(rows, 1):
    vid = row["id"]
    prefix = f"{idx:02d}_{vid}"
    info_path = META_DIR / f"{prefix}.info.json"
    tx_txt = TX_DIR / f"{prefix}.txt"
    mp4_path = VID_DIR / f"{prefix}.mp4"
    info = json.loads(info_path.read_text()) if info_path.exists() else {}
    transcript = " ".join(tx_txt.read_text().split()) if tx_txt.exists() else ""
    catalog.append({
        "index": idx,
        "id": vid,
        "url": f"https://www.youtube.com/shorts/{vid}",
        "title": info.get("title") or row.get("title"),
        "upload_date": info.get("upload_date"),
        "duration": info.get("duration"),
        "view_count": info.get("view_count") or row.get("view_count"),
        "like_count": info.get("like_count"),
        "comment_count": info.get("comment_count"),
        "video_path": str(mp4_path),
        "transcript_path": str(tx_txt),
        "word_count": len(transcript.split()),
        "transcript": transcript,
    })

(BASE / "catalog.json").write_text(json.dumps(catalog, indent=2))
print("Saved references/ricks-clips/catalog.json")
