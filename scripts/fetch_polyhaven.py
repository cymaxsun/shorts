#!/usr/bin/env python3
"""Fetch CC0 Poly Haven HDRIs, PBR texture sets, and 3D glTF models into public/assets/pbr/."""
import argparse
import concurrent.futures
import json
import os
import urllib.request
from pathlib import Path

BASE = Path("public/assets/pbr")
UA = {"User-Agent": "shorts-pbr-fetcher/1.0"}

HDRIS = ["citrus_orchard_puresky"]
TEXTURES = [
    "asphalt_04",
    "oak_wood_planks",
    "brushed_concrete",
    "bicolour_gravel",
    "bark_brown_02",
    "clay_roof_tiles_02",
    "clay_plaster",
    "grass_ground",
    "rock_boulder_cracked",
    "snow_field_aerial",
    "cobblestone_floor_03",
    "metal_plate",
]
MODELS = [
    "tree_small_02",
    "pine_tree_01",
    "shrub_01",
    "fern_02",
    "boulder_01",
    "desk_lamp_arm_01",
    "binder_notebook",
    "book_encyclopedia_set_01",
    "potted_plant_01",
    "tea_set_01",
    "wall_clock",
]


def fetch_json(url: str):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode())


def download_file(url: str, dest: Path):
    if dest.exists() and dest.stat().st_size > 0:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        data = r.read()
    tmp = dest.with_suffix(dest.suffix + ".tmp")
    tmp.write_bytes(data)
    tmp.rename(dest)


def fetch_hdri(asset_id: str):
    files = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    hdr = files["hdri"]["1k"]["hdr"]
    dest = BASE / "hdri" / f"{asset_id}_1k.hdr"
    download_file(hdr["url"], dest)
    return f"hdri/{asset_id}: OK ({dest.stat().st_size // 1024} KB)"


def fetch_texture(asset_id: str):
    files = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    out_dir = BASE / "textures" / asset_id
    downloaded = []
    # Grab diffuse, nor_gl, rough (or arm) at 1k jpg/png
    for map_key, out_name in [
        ("Diffuse", "diff.jpg"),
        ("nor_gl", "nor_gl.jpg"),
        ("Rough", "rough.jpg"),
        ("arm", "arm.jpg"),
    ]:
        entry = files.get(map_key, {}).get("1k", {})
        fmt = entry.get("jpg") or entry.get("png")
        if fmt and "url" in fmt:
            ext = ".png" if fmt is entry.get("png") else ".jpg"
            dest = out_dir / (out_name.rsplit(".", 1)[0] + ext)
            download_file(fmt["url"], dest)
            downloaded.append(dest.name)
    return f"tex/{asset_id}: {downloaded}"


def fetch_model(asset_id: str):
    files = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    gltf_1k = files.get("gltf", {}).get("1k", {}).get("gltf")
    if not gltf_1k:
        return f"model/{asset_id}: NO 1k gltf"
    out_dir = BASE / "models" / asset_id
    download_file(gltf_1k["url"], out_dir / f"{asset_id}.gltf")
    inc = gltf_1k.get("include", {})
    for rel_path, meta in inc.items():
        download_file(meta["url"], out_dir / rel_path)
    return f"model/{asset_id}: OK ({1 + len(inc)} files)"


def search_assets(asset_type: str, query: str, limit: int = 20):
    data = fetch_json(f"https://api.polyhaven.com/assets?t={asset_type}")
    terms = [t.lower() for t in query.split() if t.strip()]
    hits = []
    for asset_id, meta in data.items():
        hay = " ".join(
            [asset_id, meta.get("name", ""), *meta.get("categories", []), *meta.get("tags", [])]
        ).lower()
        if all(term in hay for term in terms):
            hits.append((asset_id, meta.get("name", ""), meta.get("categories", [])))
    hits.sort(key=lambda x: x[0])
    for asset_id, name, cats in hits[:limit]:
        print(f"  {asset_id:32s}  {name}  [{', '.join(cats)}]")
    print(f"({min(len(hits), limit)} of {len(hits)} matches)")


def main():
    parser = argparse.ArgumentParser(description="Fetch CC0 Poly Haven HDRIs, PBR textures, and 3D glTF models.")
    parser.add_argument("--hdri", action="append", default=[], help="Poly Haven HDRI asset ID to fetch (repeatable)")
    parser.add_argument("--texture", action="append", default=[], help="Poly Haven texture asset ID to fetch (repeatable)")
    parser.add_argument("--model", action="append", default=[], help="Poly Haven model asset ID to fetch (repeatable)")
    parser.add_argument("--search", nargs=2, metavar=("TYPE", "QUERY"), help="Search catalog: TYPE in {hdris,textures,models}")
    args = parser.parse_args()

    if args.search:
        search_assets(args.search[0], args.search[1])
        return

    explicit = bool(args.hdri or args.texture or args.model)
    hdris = args.hdri if explicit else HDRIS
    textures = args.texture if explicit else TEXTURES
    models = args.model if explicit else MODELS

    tasks = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for h in hdris:
            tasks.append(ex.submit(fetch_hdri, h))
        for t in textures:
            tasks.append(ex.submit(fetch_texture, t))
        for m in models:
            tasks.append(ex.submit(fetch_model, m))
        for fut in concurrent.futures.as_completed(tasks):
            print(fut.result(), flush=True)


if __name__ == "__main__":
    main()
