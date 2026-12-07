"""Bake illustrated PBR material and decal textures for the Cryonics Facility set."""

from math import cos, pi, sin
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

SIZE = 256
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
FONT = Path("/System/Library/Fonts/Supplemental")
Y, X = np.indices((SIZE, SIZE)) / SIZE
RNG = np.random.default_rng(404)


def bake(name, color, pattern, roughness, strength=0.6):
    fine = RNG.normal(0, 0.012, X.shape)
    height = pattern + fine
    base = np.array(list(bytes.fromhex(color)), dtype=float)
    rgb = base[None, None, :] * (1 + height[:, :, None])
    Image.fromarray(np.uint8(np.clip(rgb, 0, 255))).save(OUT / f"{name}.png")
    gloss = np.uint8(np.clip(roughness * 255 - height * 48, 0, 255))
    Image.fromarray(gloss).save(OUT / f"{name}-rough.png")
    dy, dx = np.gradient(height)
    normal = np.stack((-dx * strength, -dy * strength, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    Image.fromarray(np.uint8((normal * 0.5 + 0.5) * 255)).save(OUT / f"{name}-normal.png")


soft = 0.032 * np.sin((X + 0.16 * np.sin(Y * 12.57)) * 25.13) + 0.028 * np.cos(Y * 18.85 + X * 12.57)
brush = 0.038 * np.sin(X * 140 + 0.4 * np.sin(Y * 12.0)) + 0.022 * np.cos(Y * 26.0)
frost = 0.06 * np.sin(X * 36 + 1.5 * np.cos(Y * 29)) + 0.045 * np.cos(Y * 44 - X * 19)
panel_seams = np.where((np.mod(X * 2, 1) < 0.022) | (np.mod(Y * 2, 1) < 0.022), -0.22, soft * 0.65)
tile_seams = np.where((np.mod(X * 4, 1) < 0.028) | (np.mod(Y * 4, 1) < 0.028), -0.34,
                      soft * 0.35 + ((np.floor(X * 4) + np.floor(Y * 4)) % 2) * -0.04)
floor_grid = np.where((np.mod(X * 3, 1) < 0.018) | (np.mod(Y * 3, 1) < 0.018), -0.28, soft * 0.45)
weave = 0.03 * np.sin(X * 120) * np.sin(Y * 120) + soft * 0.3
stripe_mask = np.mod((X + Y) * 5.0, 1.0) < 0.5
seed_dist = np.hypot(np.mod(X * 7 + 0.5 * np.floor(Y * 8), 1) - 0.5, np.mod(Y * 8, 1) - 0.5)
strawberry_pat = np.where(seed_dist < 0.11, 0.24, soft * 0.4)

for name, color, pattern, rough, normal in [
    ("steel-brushed", "a3b4c7", brush + soft * 0.25, 0.34, 0.45),
    ("steel-frost", "d6eaf7", frost + soft * 0.4, 0.52, 0.60),
    ("slate-wall", "4b5d74", panel_seams, 0.78, 0.70),
    ("lab-tile", "cedbe8", tile_seams, 0.56, 0.85),
    ("lab-floor", "5e7187", floor_grid, 0.42, 0.55),
    ("rubber-dark", "2a3240", soft * 0.25, 0.78, 0.40),
    ("brass", "cca052", brush * 0.45 + soft * 0.2, 0.28, 0.45),
    ("copper", "c2724e", brush * 0.45 + soft * 0.2, 0.33, 0.45),
    ("crimson", "c94449", soft * 0.35, 0.44, 0.40),
    ("strawberry-skin", "d93b42", strawberry_pat, 0.44, 0.85),
    ("leaf-green", "4c8c53", weave * 0.8, 0.66, 0.55),
    ("linen-white", "ece7db", weave, 0.84, 0.60),
    ("blanket-linen", "7a98b4", weave, 0.86, 0.62),
    ("strawberry-mush", "962229", strawberry_pat * 0.7 + soft * 0.8, 0.24, 0.50),
    ("mli-foil", "c79c56", frost * 0.9 + brush * 0.4, 0.30, 0.75),
    ("trim-warm", "946f54", brush * 0.5 + soft * 0.4, 0.54, 0.65),
    ("truss-metal", "3c4a5c", panel_seams * 0.6, 0.54, 0.50),
    ("vacuum-dark", "1f2736", soft * 0.35, 0.62, 0.40),
    ("glass-tint", "8ecce8", soft * 0.15, 0.16, 0.20),
    ("cyan-glow", "68e6ff", X * 0, 0.24, 0.15),
    ("amber-glow", "ffbb66", X * 0, 0.28, 0.15),
]:
    bake(name, color, pattern, rough, normal)

# Yellow/black hazard stripe texture
hz_rgb = np.where(stripe_mask[:, :, None], np.array([230, 178, 56]), np.array([38, 43, 54])).astype(np.uint8)
Image.fromarray(hz_rgb).save(OUT / "hazard-stripe.png")
Image.fromarray(np.full((SIZE, SIZE), 140, dtype=np.uint8)).save(OUT / "hazard-stripe-rough.png")
Image.fromarray(np.full((SIZE, SIZE, 3), [128, 128, 255], dtype=np.uint8)).save(OUT / "hazard-stripe-normal.png")


def font(name, size):
    path = FONT / name
    if not path.exists():
        path = Path("/System/Library/Fonts/Helvetica.ttc")
    return ImageFont.truetype(str(path), size)


def art(size, color):
    image = Image.new("RGB", size, color)
    return image, ImageDraw.Draw(image)


def save(image, name):
    image.save(OUT / f"{name}.png")


# Clean medical vessel cylinder collar strips with mL graduation marks
for name, title, band_col, text_col in [
    ("label-blood-wrap", "BLOOD", "#a62b34", "#ffffff"),
    ("label-antifreeze-wrap", "ANTIFREEZE", "#166d82", "#ffffff"),
]:
    im, d = art((512, 192), "#f2f6fa")
    d.rectangle((0, 0, 512, 192), fill="#edf2f7", outline="#64748b", width=6)
    # Horizontal mL graduation ruler ticks along left and right edges
    for gy, tick_w in ((26, 36), (52, 22), (78, 36), (104, 22), (130, 36), (156, 22)):
        d.line((18, gy, 18 + tick_w, gy), fill="#334155", width=4)
        d.line((494 - tick_w, gy, 494, gy), fill="#334155", width=4)
    d.rounded_rectangle((74, 42, 438, 150), radius=14, fill=band_col)
    d.text((256, 96), title, font=font("Arial Narrow Bold.ttf", 64), fill=text_col, anchor="mm")
    save(im, name)

# Cryo gauge dial face (+70°F warm -> -320°F cyan)
im, d = art((512, 512), "#f2efe8")
d.ellipse((24, 24, 488, 488), fill="#f7f5f0", outline="#283344", width=18)
d.pieslice((56, 56, 456, 456), start=-10, end=75, fill="#a8e9ff")
d.ellipse((96, 96, 416, 416), fill="#f7f5f0")
for i in range(9):
    ang = (-215 + i * 31.25) * pi / 180.0
    x0, y0 = 256 + 150 * cos(ang), 256 + 150 * sin(ang)
    x1, y1 = 256 + 190 * cos(ang), 256 + 190 * sin(ang)
    d.line((x0, y0, x1, y1), fill="#283344", width=7)
d.text((135, 340), "+70°F", font=font("Arial Bold.ttf", 38), fill="#c94449", anchor="mm")
d.text((256, 150), "TEMP", font=font("Arial Bold.ttf", 34), fill="#3a495e", anchor="mm")
d.text((372, 340), "-320°F", font=font("Arial Bold.ttf", 40), fill="#126896", anchor="mm")
save(im, "gauge-dial")

# Realistic brushed stainless-steel industrial duplex NEMA 5-15 outlet faceplate (ZERO cartoon banner text)
oy, ox = np.indices((640, 512))
metal_grain = 182.0 + 11.0 * np.sin(ox * 0.42 + 0.3 * np.sin(oy * 0.04)) + 4.0 * np.cos(oy * 0.09)
plate_arr = np.clip(np.stack([metal_grain * 0.94, metal_grain * 0.98, metal_grain * 1.04], axis=-1), 0, 255).astype(np.uint8)
im = Image.fromarray(plate_arr)
d = ImageDraw.Draw(im)
d.rounded_rectangle((14, 14, 498, 626), radius=18, outline="#526071", width=10)
d.rounded_rectangle((28, 28, 484, 612), radius=12, outline="#e2e8f0", width=3)
# Realistic recessed NEMA 5-15 duplex receptacles
for cy in (188, 452):
    d.rounded_rectangle((128, cy - 86, 384, cy + 86), radius=42, fill="#d9e0e8", outline="#475569", width=9)
    d.rounded_rectangle((146, cy - 72, 366, cy + 72), radius=34, fill="#c4ccd6", outline="#64748b", width=3)
    # Neutral (taller left), hot (right), and U-ground opening
    d.rectangle((186, cy - 38, 208, cy + 12), fill="#111827")
    d.rectangle((304, cy - 30, 324, cy + 12), fill="#111827")
    d.rounded_rectangle((240, cy + 20, 272, cy + 54), radius=14, fill="#111827")
# Center & mounting plate screw recesses
for sy in (52, 320, 588):
    d.ellipse((241, sy - 15, 271, sy + 15), fill="#94a3b8", outline="#334155", width=4)
    d.line((246, sy - 6, 266, sy + 6), fill="#334155", width=4)
save(im, "outlet-duplex")

# Industrial disconnect / breaker faceplate (ON top -> OFF bottom)
im, d = art((384, 512), "#2f3b4a")
d.rounded_rectangle((12, 12, 372, 500), radius=16, outline="#64748b", width=8)
d.rounded_rectangle((26, 26, 358, 486), radius=10, outline="#1e293b", width=4)
d.text((192, 92), "ON", font=font("Arial Bold.ttf", 54), fill="#7c8b9e", anchor="mm")
d.rounded_rectangle((132, 160, 252, 352), radius=18, fill="#151c26", outline="#475569", width=6)
d.text((192, 422), "OFF", font=font("Arial Bold.ttf", 54), fill="#f8d29d", anchor="mm")
save(im, "breaker-plate")

# Hospital bed headwall medical-gas console strip (O2 / AIR / VAC port rings)
im, d = art((512, 128), "#cad4de")
d.rectangle((6, 6, 506, 122), fill="#d8e0e8", outline="#475569", width=6)
d.rectangle((14, 18, 498, 40), fill="#4a5b70")
for px, label, ring_col in ((110, "O2", "#2f855a"), (256, "AIR", "#d69e2e"), (402, "VAC", "#cbd5e1")):
    d.ellipse((px - 28, 48, px + 28, 104), fill="#1e293b", outline=ring_col, width=7)
    d.ellipse((px - 10, 66, px + 10, 86), fill="#475569")
    d.text((px, 29), label, font=font("Arial Bold.ttf", 18), fill="#f1f5f9", anchor="mm")
save(im, "headwall-panel")

print("Baked textures into", OUT)
