"""Oyunun bütün görsellerini CC0 kedi paketinden ve kodla çizilen pixel art'tan üretir.

Çalıştır: npm run assets   (python3 -I tools/build_assets.py)
Girdi:  assets-src/pet-cats-pack/, src/data/breeds.json
Çıktı:  public/assets/{cats,venues,items}/, src/data/venues.json
"""
import colorsys, json, random
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PACK = ROOT / "assets-src" / "pet-cats-pack"
PUB = ROOT / "public" / "assets"
F = 50  # paket kare boyutu
W, H = 112, 110  # sahne boyutu

# oyundaki animasyon adı → paketteki dosya adı
ANIM_FILES = {
    "idle": "Idle", "sit": "Sitting", "lick": "Licking 1", "lay": "Laying",
    "sleep": "Sleeping1", "stretch": "Stretching", "meow": "Meow", "walk": "Walk",
}


# ---------------------------------------------------------------- kediler
def load_frames(sheet, anim):
    im = Image.open(PACK / f"Cat-{sheet}" / f"Cat-{sheet}-{ANIM_FILES[anim]}.png").convert("RGBA")
    return [im.crop((i * F, 0, i * F + F, F)) for i in range(im.width // F)]


def recolor_pixel(rgb, rc):
    if "eye" in rc and tuple(rgb) == tuple(rc["eye"]["from"]):
        return tuple(rc["eye"]["to"])
    if any(tuple(rgb) == tuple(k) for k in rc.get("keep", [])):
        return tuple(rgb)
    h, l, s = colorsys.rgb_to_hls(*(c / 255 for c in rgb))
    if rc.get("hue") is not None:
        h = rc["hue"]
    if "satAbs" in rc:
        s = rc["satAbs"]
    elif "satMul" in rc:
        s = min(1, s * rc["satMul"])
    l = max(0, min(1, l * rc["lmul"] + rc["ladd"]))
    return tuple(int(round(c * 255)) for c in colorsys.hls_to_rgb(h, l, s))


def recolor(frames, rc):
    if not rc:
        return frames
    cache, out = {}, []
    for f in frames:
        g = f.copy(); px = g.load()
        for y in range(F):
            for x in range(F):
                r, gg, b, a = px[x, y]
                if a == 0:
                    continue
                key = (r, gg, b)
                if key not in cache:
                    cache[key] = recolor_pixel(key, rc)
                px[x, y] = (*cache[key], a)
        out.append(g)
    return out


def eat_frames(idle0):
    """Bekleme karesinden yeme animasyonu: kafa bölgesi (x>=30, y<27) aşağı iner."""
    seq = []
    for d in [0, 2, 4, 5, 4, 5, 4, 2]:
        g = Image.new("RGBA", (F, F)); body = idle0.copy(); px = body.load()
        head = idle0.crop((30, 0, F, 27))
        for y in range(27):
            for x in range(30, F):
                px[x, y] = (0, 0, 0, 0)
        g.alpha_composite(body); g.alpha_composite(head, (30, d))
        gp = g.load()
        # kafa inince boyunda açılan boşluğu gövde rengiyle doldur
        for y in range(14, 27 + d):
            for x in (30, 31):
                if gp[x, y][3] == 0 and gp[x - 1, y][3] > 0 and gp[x, min(y + 1, F - 1)][3] > 0:
                    gp[x, y] = gp[x - 1, y]
        seq.append(g)
    return seq


def strip(frames):
    im = Image.new("RGBA", (F * len(frames), F))
    for i, f in enumerate(frames):
        im.paste(f, (i * F, 0))
    return im


def build_cats():
    breeds = json.loads((ROOT / "src/data/breeds.json").read_text())
    manifest = {}
    for b in breeds:
        out = PUB / "cats" / b["id"]; out.mkdir(parents=True, exist_ok=True)
        anims = {a: recolor(load_frames(b["sheet"], a), b["recolor"]) for a in ANIM_FILES}
        anims["eat"] = eat_frames(anims["idle"][0])
        for a, frames in anims.items():
            strip(frames).save(out / f"{a}.png")
            boxes = [f.getbbox() for f in frames if f.getbbox()]
            manifest.setdefault(a, {"frames": len(frames), "footY": max(bb[3] for bb in boxes)})
    (PUB / "cats" / "manifest.json").write_text(json.dumps(manifest, indent=1))
    return breeds


# ---------------------------------------------------------------- çizim yardımcıları
def R(d, x, y, w, h, c):
    if w > 0 and h > 0:
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)


def from_rows(rows, colors):
    im = Image.new("RGBA", (len(rows[0]), len(rows)))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != ".":
                im.putpixel((x, y), colors[ch])
    return im


# ---------------------------------------------------------------- eşyalar
def item_bowl():
    return from_rows(
        ["...A.AA.A...", "..AAAAAAAA..", ".cAAAAAAAAc.", "cbbbbbbbbbbc", "cbBBBBBBBBbc", ".cbbbbbbbbc.", "..cccccccc.."],
        {"c": (30, 70, 110, 255), "b": (60, 130, 190, 255), "B": (110, 180, 230, 255), "A": (150, 95, 45, 255)})


def item_box():
    im = Image.new("RGBA", (34, 20)); d = ImageDraw.Draw(im)
    R(d, 6, 6, 22, 14, (196, 150, 92)); R(d, 6, 6, 22, 2, (170, 125, 72)); R(d, 16, 6, 2, 14, (170, 125, 72))
    R(d, 6, 19, 22, 1, (150, 108, 60))
    d.polygon([(6, 6), (0, 1), (8, 1)], fill=(210, 165, 105)); d.polygon([(28, 6), (33, 1), (26, 1)], fill=(210, 165, 105))
    return im


def item_yarn():
    return from_rows(
        ["...pppp....", "..pPPpPp...", ".pPpPPpPp..", ".pPPpPPpp..", ".ppPPpPPp..", "..ppPPpp...", "...pppp.ppp", "........p.."],
        {"p": (200, 70, 120, 255), "P": (240, 120, 160, 255)})


def item_cushion():
    im = Image.new("RGBA", (28, 11)); d = ImageDraw.Draw(im)
    d.ellipse([0, 0, 27, 10], fill=(120, 95, 175)); d.ellipse([3, 1, 24, 7], fill=(165, 140, 215))
    for x in (2, 25):
        R(d, x, 0, 1, 2, (240, 210, 120))
    return im


def item_scratcher():
    im = Image.new("RGBA", (16, 34)); d = ImageDraw.Draw(im)
    R(d, 0, 30, 16, 4, (130, 170, 190)); R(d, 2, 0, 12, 3, (130, 170, 190))
    R(d, 5, 3, 6, 27, (225, 205, 165))
    for y in range(4, 30, 3):
        R(d, 5, y, 6, 1, (195, 175, 135))
    R(d, 11, 6, 1, 8, (200, 70, 120)); R(d, 10, 14, 3, 3, (240, 120, 160))
    return im


def item_cathouse():
    im = Image.new("RGBA", (34, 34)); d = ImageDraw.Draw(im)
    R(d, 4, 14, 26, 20, (200, 90, 70)); R(d, 4, 14, 26, 1, (170, 70, 55))
    d.polygon([(0, 15), (16, 2), (33, 15)], fill=(120, 70, 60)); d.line([(0, 15), (16, 2), (33, 15)], fill=(95, 55, 48))
    d.ellipse([11, 20, 23, 34], fill=(60, 35, 30)); R(d, 11, 27, 13, 7, (60, 35, 30))
    R(d, 12, 8, 10, 3, (250, 240, 220))
    return im


def item_cattree():
    im = Image.new("RGBA", (26, 48)); d = ImageDraw.Draw(im)
    R(d, 11, 2, 4, 44, (225, 205, 165))
    for y in range(4, 46, 3):
        R(d, 11, y, 4, 1, (200, 180, 140))
    for y, x, w in [(0, 3, 22), (20, 5, 18), (44, 1, 25)]:
        R(d, x, y, w, 4, (130, 170, 190)); R(d, x, y + 3, w, 1, (100, 140, 160))
    return im


def item_counter():
    im = Image.new("RGBA", (40, 30)); d = ImageDraw.Draw(im)
    R(d, 0, 12, 40, 18, (140, 90, 60)); R(d, 0, 12, 40, 3, (90, 60, 45))
    for x in range(3, 40, 8):
        R(d, x, 17, 1, 13, (120, 76, 50))
    R(d, 4, 2, 12, 10, (170, 175, 185)); R(d, 6, 4, 8, 3, (60, 60, 70)); R(d, 9, 8, 2, 3, (60, 60, 70))
    for x in (22, 29):
        R(d, x, 8, 5, 4, (250, 245, 235)); R(d, x + 5, 9, 1, 2, (250, 245, 235))
    R(d, 33, 4, 5, 8, (240, 200, 120))
    return im


ITEM_ART = {
    "bowl": item_bowl, "box": item_box, "yarn": item_yarn, "cushion": item_cushion,
    "scratcher": item_scratcher, "cathouse": item_cathouse, "cattree": item_cattree, "counter": item_counter,
}


# ---------------------------------------------------------------- mekânlar
def venue_sokak():
    im = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(im)
    for i, c in enumerate([(40, 32, 80), (52, 40, 92), (86, 52, 110), (140, 70, 110), (200, 100, 100), (236, 150, 100)]):
        R(d, 0, i * 8, W, 8, c)
    for x, y in [(8, 4), (30, 10), (60, 3), (90, 8), (104, 2)]:
        im.putpixel((x, y), (255, 240, 200, 255))
    random.seed(3)
    for x0, w, h in [(0, 18, 26), (16, 14, 34), (30, 20, 22), (52, 16, 30), (70, 22, 24), (90, 22, 32)]:
        R(d, x0, 48 - h, w, h, (40, 32, 70))
        for wy in range(48 - h + 3, 46, 4):
            for wx in range(x0 + 2, x0 + w - 2, 4):
                if random.random() < 0.35:
                    R(d, wx, wy, 2, 2, (250, 210, 120))
    for y in range(48, 80):  # tuğla duvar
        for x in range(W):
            row = (y - 48) // 4; off = (row % 2) * 4
            mortar = (y - 48) % 4 == 3 or (x + off) % 8 == 7
            im.putpixel((x, y), (150, 78, 62, 255) if mortar else ((178, 92, 70, 255) if (x // 8 + row) % 3 else (168, 86, 66, 255)))
    R(d, 0, 48, W, 1, (120, 60, 50))
    R(d, 0, 80, W, 30, (118, 112, 120)); R(d, 0, 80, W, 1, (150, 145, 150))
    for x in range(0, W, 14):
        R(d, x, 81, 1, 29, (104, 98, 108))
    d.ellipse([34, 102, 58, 107], fill=(140, 125, 165))
    R(d, 100, 30, 2, 72, (50, 50, 60)); R(d, 94, 28, 10, 2, (50, 50, 60)); R(d, 94, 30, 4, 3, (255, 230, 150))
    glow = Image.new("RGBA", (W, H)); ImageDraw.Draw(glow).polygon([(96, 33), (80, 104), (110, 104)], fill=(255, 230, 150, 38))
    im.alpha_composite(glow)
    R(d, 84, 66, 12, 18, (70, 110, 80)); R(d, 83, 64, 14, 3, (60, 95, 70))
    for x in range(86, 96, 3):
        R(d, x, 68, 1, 14, (60, 95, 70))
    return im


def venue_bahce():
    im = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(im)
    for i, c in enumerate([(110, 182, 232), (120, 190, 235), (140, 200, 238), (162, 212, 240), (185, 224, 244)]):
        R(d, 0, i * 9, W, 9, c)
    for cx, cy in [(10, 8), (60, 4)]:
        for dx, dy, w in [(0, 2, 16), (3, 0, 9), (8, -1, 6)]:
            R(d, cx + dx, cy + dy, w, 3, (255, 255, 255))
    d.ellipse([72, 6, 112, 42], fill=(70, 140, 70)); d.ellipse([78, 10, 102, 32], fill=(95, 165, 80))
    for x in range(0, W, 7):
        R(d, x, 40, 5, 36, (222, 196, 150)); d.polygon([(x, 40), (x + 2, 37), (x + 4, 40)], fill=(222, 196, 150))
        R(d, x + 4, 41, 1, 35, (190, 160, 115))
    R(d, 0, 48, W, 2, (190, 160, 115)); R(d, 0, 64, W, 2, (190, 160, 115))
    R(d, 89, 36, 6, 40, (110, 75, 45))
    R(d, 0, 76, W, 34, (110, 175, 85)); R(d, 0, 76, W, 2, (90, 155, 70))
    random.seed(5)
    for _ in range(110):
        im.putpixel((random.randrange(W), random.randrange(79, H)), (90, 150, 70, 255))
    for x, y, c in [(4, 84, (240, 90, 110)), (14, 100, (250, 220, 90)), (50, 106, (240, 240, 255)), (104, 88, (240, 90, 110)), (70, 104, (250, 220, 90))]:
        R(d, x, y, 3, 3, c); im.putpixel((x + 1, y + 1), (250, 240, 150, 255)); R(d, x + 1, y + 3, 1, 2, (70, 130, 60))
    for x in range(34, 100, 12):
        d.ellipse([x, 94, x + 8, 98], fill=(190, 185, 175))
    return im


def venue_kafe():
    im = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(im)
    for x in range(W):
        R(d, x, 0, 1, 74, (236, 206, 170) if (x // 6) % 2 else (228, 196, 160))
    R(d, 0, 60, W, 14, (170, 110, 80)); R(d, 0, 60, W, 1, (140, 90, 65))
    R(d, 40, 12, 30, 28, (120, 80, 60)); R(d, 42, 14, 26, 24, (150, 200, 235))
    R(d, 54, 14, 2, 24, (120, 80, 60)); R(d, 42, 25, 26, 2, (120, 80, 60)); d.ellipse([60, 15, 66, 21], fill=(255, 230, 140))
    R(d, 80, 26, 28, 2, (120, 80, 60))
    for x, c in [(83, (90, 160, 90)), (93, (70, 140, 80)), (102, (110, 170, 90))]:
        R(d, x, 21, 4, 5, (200, 110, 80)); d.ellipse([x - 2, 15, x + 5, 22], fill=c)
    R(d, 6, 14, 26, 14, (90, 60, 50)); R(d, 7, 15, 24, 12, (250, 240, 220))
    for x, y in [(10, 18), (14, 18), (18, 18), (22, 18), (26, 18), (10, 22), (16, 22), (22, 22)]:
        R(d, x, y, 3, 2, (200, 110, 80))
    for y in range(74, H):
        for x in range(W):
            plank = (y - 74) // 6; seam = (x + plank * 13) % 28 == 0 or (y - 74) % 6 == 5
            im.putpixel((x, y), (150, 100, 65, 255) if seam else ((190, 135, 90, 255) if plank % 2 else (182, 128, 84, 255)))
    d.ellipse([28, 88, 84, 106], fill=(200, 90, 90)); d.ellipse([34, 91, 78, 103], fill=(235, 180, 110))
    return im


VENUE_ART = {"sokak": venue_sokak, "bahce": venue_bahce, "kafe": venue_kafe}

# Konumlar sahne pikselinde, alt-orta noktası (ayak / eşyanın tabanı).
VENUE_LAYOUT = {
    "sokak": {
        "itemSlots": {"box": {"x": 20, "y": 92}, "bowl": {"x": 60, "y": 101}, "yarn": {"x": 76, "y": 106}},
        "catSpots": [{"x": 32, "y": 96}, {"x": 48, "y": 104}, {"x": 66, "y": 90}, {"x": 88, "y": 100}, {"x": 14, "y": 106}, {"x": 80, "y": 108}],
    },
    "bahce": {
        "itemSlots": {"cathouse": {"x": 20, "y": 90}, "cushion": {"x": 56, "y": 100}, "scratcher": {"x": 98, "y": 98}},
        "catSpots": [{"x": 40, "y": 92}, {"x": 60, "y": 104}, {"x": 78, "y": 90}, {"x": 28, "y": 106}, {"x": 90, "y": 106}, {"x": 48, "y": 84}],
    },
    "kafe": {
        "itemSlots": {"counter": {"x": 22, "y": 86}, "cattree": {"x": 98, "y": 104}},
        "catSpots": [{"x": 44, "y": 92}, {"x": 62, "y": 100}, {"x": 74, "y": 88}, {"x": 36, "y": 106}, {"x": 58, "y": 108}, {"x": 80, "y": 104}],
    },
}


def main():
    breeds = build_cats()
    (PUB / "items").mkdir(parents=True, exist_ok=True)
    for name, fn in ITEM_ART.items():
        fn().save(PUB / "items" / f"{name}.png")
    (PUB / "venues").mkdir(parents=True, exist_ok=True)
    for name, fn in VENUE_ART.items():
        fn().save(PUB / "venues" / f"{name}.png")
    sit = Image.open(PUB / "cats" / "sarman" / "sit.png").crop((0, 0, F, F))
    sit = sit.crop(sit.getbbox())
    icon = Image.new("RGBA", (64, 64), (43, 35, 64, 255))
    big = sit.resize((sit.width * 3, sit.height * 3), Image.NEAREST)
    icon.alpha_composite(big, ((64 - big.width) // 2, 64 - big.height - 4))
    icon.save(ROOT / "public" / "favicon.png")
    (ROOT / "src/data/venues.json").write_text(json.dumps(VENUE_LAYOUT, indent=1))
    print(f"üretildi: {len(breeds)} kedi, {len(ITEM_ART)} eşya, {len(VENUE_ART)} mekân")


if __name__ == "__main__":
    main()
