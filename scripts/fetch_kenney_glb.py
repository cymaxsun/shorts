#!/usr/bin/env python3
"""Fetch any CC0 3D .glb model (+ its colormap texture) from shorepine/kenney into public/assets/models/.

Usage:
  .venv/bin/python scripts/fetch_kenney_glb.py --list-kits
  .venv/bin/python scripts/fetch_kenney_glb.py --list furniture
  .venv/bin/python scripts/fetch_kenney_glb.py pirate ship-large.glb cannon.glb --dest pirate
"""
import argparse, json, os, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/assets/models"
UA = {"User-Agent": "shorts-asset-kit/1.0"}

def jget(url):
    return json.loads(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20).read())

def download(url, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20).read()
    dest.write_bytes(data)
    return len(data)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--list-kits", action="store_true", help="List all 49 Kenney CC0 3D kits")
    ap.add_argument("--list", metavar="KIT", help="List .glb files inside one kit")
    ap.add_argument("kit", nargs="?", help="Kit slug (e.g. furniture, car, pirate, space-station)")
    ap.add_argument("models", nargs="*", help="Model filenames (e.g. toilet.glb chair.glb)")
    ap.add_argument("--dest", help="Subfolder name under public/assets/models/ (defaults to kit)")
    args = ap.parse_args()

    if args.list_kits:
        txt = urllib.request.urlopen(urllib.request.Request("https://raw.githubusercontent.com/shorepine/kenney/main/3d/kits.tsv", headers=UA), timeout=20).read().decode()
        print(txt)
        return

    if args.list:
        items = jget(f"https://api.github.com/repos/shorepine/kenney/contents/3d/{args.list}")
        for x in items:
            if x["name"].endswith(".glb"):
                print(x["name"])
        return

    if not args.kit or not args.models:
        ap.print_help()
        return

    dest_dir = OUT / (args.dest or args.kit)
    for m in args.models:
        fn = m if m.endswith(".glb") else f"{m}.glb"
        sz = download(f"https://raw.githubusercontent.com/shorepine/kenney/main/3d/{args.kit}/{fn}", dest_dir / fn)
        print(f"OK {dest_dir.relative_to(ROOT)}/{fn} ({sz//1024} KB)")

    # Auto-fetch Textures/colormap.png if the kit uses external textures
    try:
        tex_items = jget(f"https://api.github.com/repos/shorepine/kenney/contents/3d/{args.kit}/Textures")
        for it in tex_items:
            if it["type"] == "file":
                sz = download(it["download_url"], dest_dir / "Textures" / it["name"])
                print(f"OK {(dest_dir / 'Textures' / it['name']).relative_to(ROOT)} ({sz//1024} KB)")
    except Exception:
        pass

if __name__ == "__main__":
    main()
