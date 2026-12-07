"""Bake the illustrated material and printed-prop textures for the Blender sets."""

from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

SIZE = 256
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
FONT = Path("/System/Library/Fonts/Supplemental")
Y, X = np.indices((SIZE, SIZE)) / SIZE
RNG = np.random.default_rng(86)


def bake(name, color, pattern, roughness, strength=0.7):
    fine = RNG.normal(0, 0.018, X.shape)
    height = pattern + fine
    base = np.array(list(bytes.fromhex(color)), dtype=float)
    rgb = base[None, None, :] * (1 + height[:, :, None])
    Image.fromarray(np.uint8(np.clip(rgb, 0, 255))).save(OUT / f"{name}.png")
    gloss = np.uint8(np.clip(roughness * 255 - height * 54, 0, 255))
    Image.fromarray(gloss).save(OUT / f"{name}-rough.png")
    dy, dx = np.gradient(height)
    normal = np.stack((-dx * strength, -dy * strength, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    Image.fromarray(np.uint8((normal * 0.5 + 0.5) * 255)).save(OUT / f"{name}-normal.png")


cloud = .045 * np.sin((X + .19 * np.sin(Y * 12.57)) * 25.13) + .04 * np.cos(Y * 18.85 + X * 12.57)
grain = .055 * np.sin(Y * 95 + 2.8 * np.sin(X * 6.28)) + .04 * np.sin(Y * 143 + X * 6.28)
stripe = np.where(np.mod(X * 6, 1) < .27, -.14, 0) + .035 * np.cos(X * 37.7)
brick_x = np.mod(X * 4 + .5 * (np.floor(Y * 8) % 2), 1)
brick_y = np.mod(Y * 8, 1)
brick = np.where((brick_x < .025) | (brick_y < .065), -.24, .055 * np.sin((Y + X) * 59))
tile = np.where((np.mod(X * 4, 1) < .025) | (np.mod(Y * 4, 1) < .025), -.56,
                cloud * .3 + ((np.floor(X*4)+np.floor(Y*4)) % 2) * -.22)
coarse = np.asarray(Image.fromarray(np.uint8(RNG.uniform(65, 190, (23, 23)))).resize((SIZE, SIZE), Image.Resampling.BICUBIC)) / 255 - .5
plank = np.floor(Y * 6)
seams = (np.mod(Y * 6, 1) < .029) | (np.mod(X*2 + .417*plank, 1) < .009)
floorboards = np.where(seams, -.43, grain * .45 + .105*np.sin(plank * 4.6 + np.floor(X*2 + .417*plank)))
grain = grain * .45 + .030 * np.sin(Y*236 + 1.8*np.sin(X*13.8))
paper_diamond = np.abs(np.mod(6*X + .5, 1) - .5) + np.abs(np.mod(Y * 5, 1) - .5)
damask = stripe * .78 + np.where(paper_diamond < .105, .23, 0) + np.where(paper_diamond < .044, .17, 0)
rug_borders = np.minimum.reduce([X,Y,1-X,1-Y])
rug = np.where((rug_borders > .05)&(rug_borders < .076), .43, np.where(rug_borders < .105, -.29, .0))
rug += .13*np.sin(X*SIZE*1.7)*np.sin(Y*SIZE*1.7)
for name, color, pattern, rough, normal in [
    ("walnut", "784c3e", grain + cloud, .61, 1.8),
    ("honey", "bc8752", grain + cloud * .8, .64, 1.5),
    ("plywood", "b68561", grain * 1.4 + cloud, .75, 1.7),
    ("teal", "3a555b", cloud + coarse * .14, .74, .65),
    ("trim", "e4c5a2", cloud * .27, .58, .5),
    ("paper-wall", "56716a", damask + cloud * .3, .88, .65),
    ("blue-wall", "3f5968", damask * .55 + cloud * .3, .90, .65),
    ("floorboards", "775448", floorboards + cloud * .15, .67, 1.5),
    ("brick", "7c625e", brick + cloud, .91, 2.5),
    ("concrete", "7d8289", cloud * .28 + coarse * .38, .89, 1.6),
    ("asphalt", "424855", cloud * .19 + coarse * .31, .84, 1.3),
    ("grass", "344f4a", cloud + coarse * .29, .88, .65),
    ("tile", "b1a493", tile, .65, 1.8),
    ("rug", "723d40", rug + cloud * .24, .95, 1.0),
    ("brass", "b2894c", grain * .18 + cloud * .24, .31, .55),
    ("steel", "7d879d", grain * .34 + cloud * .3, .43, .65),
    ("red", "a55645", cloud * .6, .57, .65),
    ("black", "292b36", cloud * .28, .73, .50),
    ("cream", "fcf1d9", cloud * .20, .79, .4),
    ("sky", "243346", cloud * .17, .95, .1),
    ("glass", "244356", .08 * X + .04 * np.sin((X+Y)*12), .23, .5),
    ("puddle", "3f5366", .038 * np.sin(X*21 + Y*19), .19, .1),
    ("orange", "b87940", cloud *.17, .54, .55),
    ("curtain", "713947", .055 * np.cos(58*X)+cloud*.27, .90, 1.1),
    ("sedan-paint", "a5acb5", cloud * .12, .29, .32),
    ("tire", "262c37", np.where(np.mod(X*26+Y*2,1)<.095,-.16,0) + cloud*.08, .87, 1.3),
    ("airframe", "c0c5cc", .017*np.sin(X*35) + .021*np.cos(Y*11), .31, .26),
    ("cabin", "9a9c9d", .013 * np.sin(X*19) + cloud*.17, .66, .38),
    ("seat", "374f67", .050*np.sin(X*130)*np.sin(Y*114) + .033*np.cos(X*28), .89, .74),
    ("nav-red", "f05a46", X*0, .36, .25),
    ("nav-green", "72e7ce", X*0, .36, .25),
]:
    bake(name, color, pattern, rough, normal)


def font(name, size):
    return ImageFont.truetype(str(FONT / name), size)


def art(size, color):
    image = Image.new("RGB", size, color)
    return image, ImageDraw.Draw(image)


def save(image, name):
    image.save(OUT / f"{name}.png")


def sign(name, lines, bg, fg):
    im, d = art((768, 384), bg)
    d.rounded_rectangle((12, 12, 756, 372), radius=23, outline=fg, width=6)
    d.rounded_rectangle((24, 24, 744, 360), radius=17, outline=fg, width=2)
    d.text((384, 146), lines[0], font=font("Arial Narrow Bold.ttf", 106), fill=fg, anchor="mm")
    d.text((384, 268), lines[1], font=font("Arial Bold.ttf", 39), fill=fg, anchor="mm")
    save(im, name)


sign("office", ("MOTEL", "REGISTRATION"), "#253e47", "#f0bd75")
sign("fuel", ("GAS", "SERVICE"), "#e7cf9b", "#763e3a")
sign("construction", ("CLOSED", "UNDER CONSTRUCTION"), "#c98c52", "#422d30")
sign("checkin", ("OFFICE", "ROOM KEYS"), "#5c3937", "#f3dba6")
sign("vacancy", ("VACANCY", "OFFICE"), "#292739", "#f49d70")
sign("regular", ("REGULAR", "UNLEADED"), "#b4ac85", "#4b5152")
sign("site-office", ("MOTEL", "SITE CLOSED"), "#4b5654", "#ecb778")
sign("route", ("TENNESSEE", "STATE LINE"), "#2a4a48", "#f5dbab")
sign("border", ("U.S. BORDER", "INSPECTION STATION"), "#24394f", "#f2dfb0")
sign("stop-here", ("STOP HERE", "ALL VEHICLES"), "#8e3a35", "#f6e7c8")

im, d = art((512, 596), "#b5a87d")
d.rectangle((17, 18, 495, 575), outline="#645943", width=7)
d.text((256, 92), "ROOM RATES", anchor="mm", font=font("Arial Narrow Bold.ttf", 59), fill="#514339")
for row, label in enumerate(["SINGLE", "DOUBLE", "WEEKLY"]):
    y = 194 + row * 81
    d.text((50, y), label, font=font("Times New Roman.ttf", 48), fill="#615344")
    d.line((52, y+53, 457, y+53), fill="#817157", width=2)
save(im, "rates")

for name, shade in [("stamp-blue", "#574f58"), ("stamp-red", "#6d4148")]:
    im, d = art((512, 340), "#cfb390")
    d.rectangle((300,36,470,164), outline=shade, width=4)
    for row in range(3):
        d.line((59,185+row*28,341+row*11,185+row*28), fill="#8b7768", width=3)
    save(im, name)

for name, destination, secondary, accent in [
    ("ticket-de", "GERMANY", "INTERNATIONAL", "#6c4048"),
    ("ticket-dc", "WASHINGTON", "D.C.  /  DOMESTIC", "#2e565a"),
]:
    im, d = art((1024, 408), "#e7d9ad")
    d.rectangle((0, 0, 1024, 85), fill=accent)
    d.text((31, 48), "BOARDING PASS", font=font("Arial Bold.ttf", 43), fill="#f5e9c4", anchor="lm")
    d.text((50, 190), destination, font=font("Arial Narrow Bold.ttf", 112), fill="#292938", anchor="lm")
    d.text((55, 290), secondary, font=font("Arial Bold.ttf", 40), fill=accent)
    d.line((50, 358, 715, 358), fill=accent, width=3)
    d.text((53, 337), "PASSENGER / FLIGHT COPY", font=font("Arial Narrow.ttf", 26), fill="#675749")
    d.line((757,104,757,368), fill=accent, width=4)
    for x in range(800, 970, 9):
        d.rectangle((x, 104, x + int(RNG.integers(2, 7)), 351), fill=accent)
    save(im, name)

for name, label, bg, fg in [
    ("usd", "USD", "#9ab098", "#325248"),
    ("cad", "CAD", "#9aaeba", "#3d4f73"),
    ("dem", "DEM", "#c9a38f", "#724d55"),
]:
    im, d = art((720, 320), bg)
    d.rounded_rectangle((10, 10, 710, 310), radius=17, outline=fg, width=7)
    d.rounded_rectangle((22, 22, 698, 298), radius=11, outline=fg, width=2)
    for n in range(6):
        pad = n * 7
        d.ellipse((210 + pad, 44 + pad, 510 - pad, 276 - pad), outline=fg, width=2)
    d.rectangle((245, 115, 475, 201), fill=bg)
    d.text((360, 158), label, font=font("Times New Roman Bold.ttf", 78), fill=fg, anchor="mm")
    d.text((79, 77), "100", font=font("Times New Roman Bold.ttf", 46), fill=fg, anchor="mm")
    d.text((638, 247), "100", font=font("Times New Roman Bold.ttf", 46), fill=fg, anchor="mm")
    save(im, name)

im, d = art((512, 768), "#dbc9a6")
d.rounded_rectangle((19, 19, 493, 749), radius=23, fill="#e6d8b6", outline="#7d5543", width=9)
d.rectangle((53, 210, 459, 335), fill="#3a3542")
d.rectangle((53, 404, 459, 529), fill="#3a3542")
for pos, label, digits in [(175, "SALE", "00.00"), (370, "GALLONS", "00.0")]:
    d.text((256, pos), label, font=font("Arial Bold.ttf", 41), anchor="mm", fill="#624b48")
    d.text((256, pos + 95), digits, font=font("Arial Narrow Bold.ttf", 78), anchor="mm", fill="#ece3c5")
d.text((256, 658), "REGULAR", font=font("Arial Narrow Bold.ttf", 63), anchor="mm", fill="#763e3a")
save(im, "pump")


def stick_arm(name, size, start, controls, hand, weight, dot_height=1.0):
    """Match StickActor: a dark curved stroke ending in a round ink dot."""
    ink = "#241726"
    image = Image.new("RGBA", size)
    draw = ImageDraw.Draw(image)
    points = []
    first, second = controls
    for frame in range(97):
        t = frame / 96
        u = 1 - t
        points.append(tuple(u**3*a + 3*u*u*t*b + 3*u*t*t*c + t**3*d
                            for a,b,c,d in zip(start,first,second,hand,strict=True)))
    draw.line(points, fill=ink, width=weight, joint="curve")
    x,y = hand
    radius = round(weight * 1.08)
    ry = round(radius * dot_height)
    draw.ellipse((x-radius,y-ry,x+radius,y+ry), fill=ink)
    save(image,name)


stick_arm("key-hand-ink", (768,768), (593,823), [(442,643),(298,572)], (141,218), 18)
stick_arm("cash-hand-ink", (1024,472), (1073,274), [(791,306),(396,230)], (185,216), 22, dot_height=2.2)
