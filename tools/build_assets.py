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
W, H = 112, 240  # mekân çizim alanı
TOP = 80  # üstüne eklenen gökyüzü/duvar; sahne 112×(TOP+H) olur, aşağı kayınca boşluk kalmaz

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
# 112×240 dikey sahne. Üst ~%25 gökyüzü/duvar (sayaç bunun üstünde durur), kedilerin
# dolaştığı zemin ~y 90–116 arasında, alt kısım dükkân panelinin altında kalan zemin devamı.


def sky(d, colors, band):
    for i, c in enumerate(colors):
        R(d, 0, i * band, W, band, c)


def venue_sokak():
    im = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(im)
    sky(d, [(30, 24, 62), (40, 32, 80), (52, 40, 92), (70, 46, 102), (100, 56, 112), (140, 70, 110), (200, 100, 100), (236, 150, 100)], 8)
    random.seed(1)
    for _ in range(26):
        im.putpixel((random.randrange(W), random.randrange(0, 34)), (255, 240, 200, 255))
    d.ellipse([84, 8, 94, 18], fill=(250, 240, 210)); d.ellipse([87, 7, 97, 17], fill=(30, 24, 62))  # hilal
    random.seed(3)
    for x0, w, h in [(0, 18, 26), (16, 14, 36), (30, 20, 22), (52, 16, 30), (70, 22, 24), (90, 22, 34)]:
        R(d, x0, 66 - h, w, h, (40, 32, 70))
        for wy in range(66 - h + 3, 64, 4):
            for wx in range(x0 + 2, x0 + w - 2, 4):
                if random.random() < 0.35:
                    R(d, wx, wy, 2, 2, (250, 210, 120))
    for y in range(66, 92):  # tuğla duvar
        for x in range(W):
            row = (y - 66) // 4; off = (row % 2) * 4
            mortar = (y - 66) % 4 == 3 or (x + off) % 8 == 7
            im.putpixel((x, y), (150, 78, 62, 255) if mortar else ((178, 92, 70, 255) if (x // 8 + row) % 3 else (168, 86, 66, 255)))
    R(d, 0, 66, W, 1, (120, 60, 50))
    for y in range(92, H):  # kaldırım taşları
        for x in range(W):
            row = (y - 92) // 10
            seam = (y - 92) % 10 == 9 or (x + (row % 2) * 7) % 14 == 13
            shade = 118 - min(30, (y - 92) // 6)
            im.putpixel((x, y), (shade - 14, shade - 18, shade - 8, 255) if seam else (shade, shade - 6, shade + 2, 255))
    R(d, 0, 92, W, 1, (150, 145, 150))
    d.ellipse([34, 116, 58, 121], fill=(130, 115, 155))
    R(d, 101, 46, 2, 66, (50, 50, 60)); R(d, 95, 44, 10, 2, (50, 50, 60)); R(d, 95, 46, 4, 3, (255, 230, 150))
    glow = Image.new("RGBA", (W, H)); ImageDraw.Draw(glow).polygon([(97, 49), (78, 118), (112, 118)], fill=(255, 230, 150, 36))
    im.alpha_composite(glow)
    R(d, 86, 74, 12, 18, (70, 110, 80)); R(d, 85, 72, 14, 3, (60, 95, 70))
    for x in range(88, 98, 3):
        R(d, x, 76, 1, 14, (60, 95, 70))
    return im


def venue_bahce():
    im = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(im)
    sky(d, [(90, 165, 225), (100, 172, 228), (110, 182, 232), (120, 190, 235), (140, 200, 238), (162, 212, 240), (185, 224, 244)], 9)
    d.ellipse([12, 6, 26, 20], fill=(255, 236, 150)); d.ellipse([14, 8, 24, 18], fill=(255, 248, 200))
    for cx, cy in [(40, 14), (80, 30), (4, 38)]:
        for dx, dy, w in [(0, 2, 16), (3, 0, 9), (8, -1, 6)]:
            R(d, cx + dx, cy + dy, w, 3, (255, 255, 255))
    d.ellipse([70, 24, 112, 62], fill=(70, 140, 70)); d.ellipse([76, 28, 102, 50], fill=(95, 165, 80))
    for x in range(0, W, 7):
        R(d, x, 56, 5, 38, (222, 196, 150)); d.polygon([(x, 56), (x + 2, 53), (x + 4, 56)], fill=(222, 196, 150))
        R(d, x + 4, 57, 1, 37, (190, 160, 115))
    R(d, 0, 64, W, 2, (190, 160, 115)); R(d, 0, 82, W, 2, (190, 160, 115))
    R(d, 89, 54, 6, 40, (110, 75, 45))
    for y in range(94, H):
        g = max(0, (y - 94) // 8) * 3
        R(d, 0, y, W, 1, (110 - g // 2, 175 - g, 85 - g // 3))
    R(d, 0, 94, W, 2, (90, 155, 70))
    random.seed(5)
    for _ in range(260):
        x, y = random.randrange(W), random.randrange(97, H)
        im.putpixel((x, y), (80, 140, 62, 255))
    random.seed(9)
    for _ in range(22):
        x, y = random.randrange(2, W - 4), random.randrange(98, H - 6)
        c = random.choice([(240, 90, 110), (250, 220, 90), (240, 240, 255), (200, 140, 240)])
        R(d, x, y, 3, 3, c); im.putpixel((x + 1, y + 1), (250, 240, 150, 255)); R(d, x + 1, y + 3, 1, 2, (70, 130, 60))
    for x in range(30, 100, 12):
        d.ellipse([x, 118, x + 8, 122], fill=(190, 185, 175))
    return im


def venue_kafe():
    im = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(im)
    for x in range(W):
        R(d, x, 0, 1, 92, (236, 206, 170) if (x // 6) % 2 else (228, 196, 160))
    R(d, 0, 0, W, 4, (200, 160, 120))
    for x in (28, 84):  # sarkan lambalar
        R(d, x, 0, 1, 14, (80, 60, 50)); d.polygon([(x - 5, 19), (x, 13), (x + 5, 19)], fill=(90, 140, 120)); R(d, x - 1, 19, 3, 2, (255, 230, 150))
    R(d, 0, 76, W, 16, (170, 110, 80)); R(d, 0, 76, W, 1, (140, 90, 65))
    R(d, 40, 28, 30, 30, (120, 80, 60)); R(d, 42, 30, 26, 26, (150, 200, 235))
    R(d, 54, 30, 2, 26, (120, 80, 60)); R(d, 42, 42, 26, 2, (120, 80, 60)); d.ellipse([60, 31, 66, 37], fill=(255, 230, 140))
    R(d, 80, 44, 28, 2, (120, 80, 60))
    for x, c in [(83, (90, 160, 90)), (93, (70, 140, 80)), (102, (110, 170, 90))]:
        R(d, x, 39, 4, 5, (200, 110, 80)); d.ellipse([x - 2, 33, x + 5, 40], fill=c)
    R(d, 6, 32, 26, 14, (90, 60, 50)); R(d, 7, 33, 24, 12, (250, 240, 220))
    for x, y in [(10, 36), (14, 36), (18, 36), (22, 36), (26, 36), (10, 40), (16, 40), (22, 40)]:
        R(d, x, y, 3, 2, (200, 110, 80))
    for y in range(92, H):
        for x in range(W):
            plank = (y - 92) // 7; seam = (x + plank * 13) % 28 == 0 or (y - 92) % 7 == 6
            k = min(24, (y - 92) // 8 * 2)
            im.putpixel((x, y), (150 - k, 100 - k, 65 - k // 2, 255) if seam else ((190 - k, 135 - k, 90 - k // 2, 255) if plank % 2 else (182 - k, 128 - k, 84 - k // 2, 255)))
    d.ellipse([24, 100, 88, 122], fill=(200, 90, 90)); d.ellipse([30, 103, 82, 119], fill=(235, 180, 110))
    return im



# ---------------------------------------------------------------- yoldan geçenler
PW, PH = 20, 44  # kare boyutu; ayak y=43, yüz sağa bakar
SKINS = [(241, 196, 162), (226, 172, 130), (196, 134, 94), (140, 88, 58)]
PEOPLE = [
    # (ten, saç rengi, saç stili, gömlek, pantolon/etek, ayakkabı, poşet)
    (0, (70, 45, 30), "short", (220, 90, 80), (50, 60, 90), (40, 30, 30), False),
    (1, (30, 25, 25), "long", (90, 150, 200), (60, 55, 70), (120, 60, 50), False),
    (2, (20, 20, 20), "short", (240, 200, 90), (70, 90, 60), (30, 30, 30), False),
    (3, (25, 20, 20), "bun", (160, 110, 200), (40, 40, 50), (200, 200, 210), False),
    (0, (200, 160, 80), "long", (110, 190, 140), (90, 70, 60), (60, 40, 30), False),
    (1, (120, 120, 125), "short", (130, 130, 150), (50, 50, 60), (30, 30, 30), False),
    (2, (90, 50, 30), "bun", (240, 140, 170), (60, 70, 110), (240, 240, 240), True),
    (0, (40, 30, 25), "short", (80, 120, 90), (110, 90, 70), (50, 35, 25), True),
]


def person_frame(p, phase):
    skin, hair, style, shirt, pants, shoes, bag = p
    skin = SKINS[skin]
    im = Image.new("RGBA", (PW, PH)); d = ImageDraw.Draw(im)
    dark = lambda c, k=0.75: tuple(int(v * k) for v in c)
    # bacaklar: arkadaki bacak koyu, öndeki açık; adımda zıt yönlere açılır
    for leg, off, col in [(0, -phase, dark(pants)), (1, phase, pants)]:
        x = 8 + off * 2 + leg
        R(d, x, 27, 3, 14, col); R(d, x + (1 if off >= 0 else -1), 41, 4, 2, dark(shoes, 0.9) if leg == 0 else shoes)
    # arkadaki kol
    R(d, 9 + phase, 16, 2, 9, dark(shirt)); R(d, 9 + phase, 25, 2, 2, dark(skin, 0.85))
    # gövde
    R(d, 6, 15, 8, 13, shirt); R(d, 6, 27, 8, 1, dark(shirt))
    # boyun ve kafa
    R(d, 9, 13, 2, 2, skin); R(d, 7, 5, 6, 8, skin)
    im.putpixel((11, 8), (40, 30, 30, 255)); im.putpixel((12, 10), dark(skin, 0.8) + (255,))
    # saç
    R(d, 6, 3, 7, 3, hair); R(d, 6, 5, 2, 5, hair)
    if style == "long":
        R(d, 5, 5, 3, 11, hair)
    elif style == "bun":
        R(d, 4, 2, 3, 3, hair)
    # öndeki kol (+ poşet)
    ax = 10 - phase
    R(d, ax, 16, 2, 9, shirt); R(d, ax, 25, 2, 2, skin)
    if bag:
        R(d, ax + 1, 24, 6, 7, (205, 170, 115)); R(d, ax + 1, 24, 6, 1, (170, 135, 85))
        im.putpixel((ax + 3, 27), (235, 90, 110, 255)); im.putpixel((ax + 4, 27), (235, 90, 110, 255)); im.putpixel((ax + 5, 27), (235, 90, 110, 255))
    return im



# ---------------------------------------------------------------- köpekler
DW, DH = 30, 22  # kare; ayak y=21, sağa bakar
DOGS = [
    # (gövde, koyu, kulak, kuyruk kıvrık mı, benek)
    ((196, 140, 80), (150, 100, 55), (120, 75, 40), True, None),
    ((240, 236, 228), (200, 195, 188), (90, 70, 60), False, (90, 70, 60)),
    ((60, 55, 55), (35, 32, 32), (35, 32, 32), False, None),
]


def dog_frame(dog, phase):
    body, dark, ear, curly, spot = dog
    im = Image.new("RGBA", (DW, DH)); d = ImageDraw.Draw(im)
    # bacaklar: dört ayak, adımda öne/arkaya
    for x, off, col in [(7, -phase, dark), (10, phase, body), (19, phase, dark), (22, -phase, body)]:
        R(d, x + off, 14, 2, 7, col); R(d, x + off, 20, 3, 1, (40, 30, 30))
    # gövde
    R(d, 6, 9, 19, 7, body); R(d, 7, 15, 17, 1, dark)
    if spot:
        R(d, 11, 9, 5, 4, spot); R(d, 19, 11, 3, 3, spot)
    # kuyruk
    if curly:
        R(d, 3, 6, 3, 2, body); R(d, 3, 8, 2, 2, body); R(d, 5, 9, 2, 1, body)
    else:
        R(d, 2, 8 - (1 if phase else 0), 5, 2, body)
    # kafa, burun, kulak, göz
    R(d, 23, 4, 7, 7, body); R(d, 28, 8, 2, 3, body); R(d, 29, 8, 1, 1, (30, 25, 25))
    R(d, 22, 3, 3, 6, ear)
    im.putpixel((27, 6), (30, 25, 25, 255))
    R(d, 26, 11, 2, 1, (220, 90, 100)) if phase == 0 else None  # dil
    return im


def build_dogs():
    out = PUB / "dogs"; out.mkdir(parents=True, exist_ok=True)
    for i, dog in enumerate(DOGS):
        strip_im = Image.new("RGBA", (DW * 4, DH))
        for k, ph in enumerate((0, 1, 0, -1)):
            strip_im.paste(dog_frame(dog, ph), (k * DW, 0))
        strip_im.save(out / f"{i}.png")
    return {"frame": {"w": DW, "h": DH, "count": 4}, "dogs": list(range(len(DOGS)))}


def build_people():
    out = PUB / "people"; out.mkdir(parents=True, exist_ok=True)
    meta = []
    for i, p in enumerate(PEOPLE):
        frames = [person_frame(p, ph) for ph in (0, 1, 0, -1)]
        strip_im = Image.new("RGBA", (PW * 4, PH))
        for k, f in enumerate(frames):
            strip_im.paste(f, (k * PW, 0))
        strip_im.save(out / f"{i}.png")
        meta.append({"id": i, "bag": p[6]})
    (ROOT / "src/data/people.json").write_text(json.dumps({"frame": {"w": PW, "h": PH, "count": 4}, "people": meta, "dog": build_dogs()}, indent=1))


# ---------------------------------------------------------------- ön plan (yerel y 140–240)
def fg_sokak(im, d):
    for y in range(168, H):
        for x in range(W):
            n = (x * 7 + y * 13) % 17
            im.putpixel((x, y), (58, 56, 66, 255) if n else (64, 62, 72, 255))
    R(d, 0, 166, W, 3, (170, 165, 165)); R(d, 0, 169, W, 1, (110, 105, 110))
    for x in range(4, W, 18):
        R(d, x, 204, 10, 2, (230, 220, 150))
    d.ellipse([20, 146, 36, 152], fill=(80, 80, 88)); d.ellipse([22, 147, 34, 151], fill=(96, 96, 104))
    for x in range(24, 34, 3):
        R(d, x, 149, 1, 1, (70, 70, 78))
    R(d, 84, 165, 12, 3, (40, 40, 46))
    for x in range(85, 96, 2):
        R(d, x, 165, 1, 3, (90, 90, 96))
    random.seed(21)
    for _ in range(14):
        x, y = random.randrange(2, W - 3), random.randrange(124, 164)
        c = random.choice([(200, 120, 50), (220, 160, 60), (170, 80, 40)])
        R(d, x, y, 2, 1, c); im.putpixel((x + 1, y + 1), c + (255,))
    d.ellipse([60, 214, 86, 220], fill=(80, 85, 110))


def fg_bahce(im, d):
    R(d, 0, 150, W, 18, (120, 80, 50)); R(d, 0, 150, W, 2, (95, 62, 38)); R(d, 0, 166, W, 2, (95, 62, 38))
    random.seed(31)
    for x in range(3, W - 3, 6):
        c = random.choice([(240, 90, 110), (250, 220, 90), (200, 140, 240), (250, 150, 80), (255, 255, 255)])
        R(d, x + 1, 155, 1, 8, (70, 130, 60)); R(d, x, 156, 1, 2, (90, 160, 70))
        R(d, x, 152, 3, 3, c); im.putpixel((x + 1, 153), (250, 240, 150, 255))
    d.ellipse([62, 192, 104, 212], fill=(70, 130, 190)); d.ellipse([66, 194, 100, 208], fill=(110, 170, 220))
    R(d, 74, 198, 6, 1, (200, 230, 250)); R(d, 88, 202, 4, 1, (200, 230, 250))
    d.ellipse([80, 196, 86, 199], fill=(80, 160, 80))
    R(d, 16, 214, 10, 8, (120, 160, 190)); R(d, 26, 214, 5, 2, (120, 160, 190)); R(d, 18, 211, 6, 3, (100, 140, 170))


def fg_kafe(im, d):
    for tx, ty in [(22, 202), (88, 214)]:
        d.ellipse([tx - 12, ty - 4, tx + 12, ty + 3], fill=(235, 230, 220)); d.ellipse([tx - 12, ty - 5, tx + 12, ty + 1], fill=(250, 246, 238))
        R(d, tx - 1, ty + 1, 3, 16, (90, 70, 60)); R(d, tx - 6, ty + 16, 13, 2, (90, 70, 60))
        R(d, tx - 4, ty - 7, 4, 3, (255, 255, 255)); R(d, tx, ty - 6, 1, 1, (255, 255, 255)); R(d, tx - 3, ty - 8, 2, 1, (130, 80, 50))
        for cx in (tx - 17, tx + 13):
            R(d, cx, ty - 6, 4, 14, (170, 100, 70)); R(d, cx, ty + 4, 4, 2, (140, 80, 55)); R(d, cx, ty + 6, 1, 10, (120, 70, 50)); R(d, cx + 3, ty + 6, 1, 10, (120, 70, 50))


FOREGROUND = {"sokak": fg_sokak, "bahce": fg_bahce, "kafe": fg_kafe}


def extend_top(im, venue):
    """Mekânın üstüne TOP satır gökyüzü/duvar ekler."""
    out = Image.new("RGBA", (W, TOP + H)); d = ImageDraw.Draw(out)
    if venue == "sokak":
        for y in range(TOP):
            k = y / TOP
            R(d, 0, y, W, 1, (int(14 + 16 * k), int(10 + 14 * k), int(36 + 26 * k)))
        random.seed(11)
        for _ in range(40):
            out.putpixel((random.randrange(W), random.randrange(TOP)), (255, 240, 200, 255))
    elif venue == "bahce":
        for y in range(TOP):
            k = y / TOP
            R(d, 0, y, W, 1, (int(60 + 30 * k), int(130 + 35 * k), int(210 + 15 * k)))
        for cx, cy in [(70, 20), (10, 52)]:
            for dx, dy, w in [(0, 2, 18), (4, 0, 10), (9, -1, 6)]:
                R(d, cx + dx, cy + dy, w, 3, (255, 255, 255))
    else:
        for x in range(W):
            R(d, x, 0, 1, TOP, (236, 206, 170) if (x // 6) % 2 else (228, 196, 160))
        R(d, 0, TOP - 6, W, 6, (200, 160, 120))
        R(d, 0, 0, W, 10, (170, 120, 85))
        for x in range(4, W, 22):
            R(d, x, 10, 4, TOP - 16, (190, 145, 105))
    out.alpha_composite(im, (0, TOP))
    return out


VENUE_ART = {"sokak": venue_sokak, "bahce": venue_bahce, "kafe": venue_kafe}

# Konumlar sahne pikselinde, alt-orta noktası (ayak / eşyanın tabanı).
# entry: yeni kedilerin yürüyerek geldiği duvar/çit üstünün yüksekliği.
# zone: kedilerin dolaştığı alan; dükkân paneli açıkken de görünür kalacak şekilde ekranın üst yarısında.
VENUE_LAYOUT = {
    "sokak": {
        "entry": {"y": 66},
        "zone": {"minX": 10, "maxX": 100, "minY": 96, "maxY": 116},
        "itemSlots": {"box": {"x": 20, "y": 104}, "bowl": {"x": 60, "y": 112}, "yarn": {"x": 80, "y": 116}},
    },
    "bahce": {
        "entry": {"y": 56},
        "zone": {"minX": 10, "maxX": 100, "minY": 98, "maxY": 116},
        "itemSlots": {"cathouse": {"x": 20, "y": 106}, "cushion": {"x": 58, "y": 114}, "scratcher": {"x": 98, "y": 112}},
    },
    "kafe": {
        "entry": {"y": 76},
        "zone": {"minX": 10, "maxX": 100, "minY": 96, "maxY": 116},
        "itemSlots": {"counter": {"x": 22, "y": 100}, "cattree": {"x": 98, "y": 116}},
    },
}


def shift_layout(layout, dy):
    """Konumları üste eklenen satırlar kadar aşağı kaydırır; focusY = yürüme alanının ortası."""
    out = {}
    for v, L in layout.items():
        z = L["zone"]
        zone = {**z, "minY": z["minY"] + dy, "maxY": z["maxY"] + dy}
        out[v] = {
            "entry": {"y": L["entry"]["y"] + dy},
            "zone": zone,
            "focusY": (zone["minY"] + zone["maxY"]) / 2 - 6,
            "lane": {"y": L["zone"]["maxY"] + 70 + dy},
            "itemSlots": {k: {"x": p["x"], "y": p["y"] + dy} for k, p in L["itemSlots"].items()},
        }
    return out


def main():
    breeds = build_cats()
    build_people()
    (PUB / "items").mkdir(parents=True, exist_ok=True)
    for name, fn in ITEM_ART.items():
        fn().save(PUB / "items" / f"{name}.png")
    (PUB / "venues").mkdir(parents=True, exist_ok=True)
    for name, fn in VENUE_ART.items():
        art = fn(); FOREGROUND[name](art, ImageDraw.Draw(art))
        extend_top(art, name).save(PUB / "venues" / f"{name}.png")
    sit = Image.open(PUB / "cats" / "sarman" / "sit.png").crop((0, 0, F, F))
    sit = sit.crop(sit.getbbox())
    icon = Image.new("RGBA", (64, 64), (43, 35, 64, 255))
    big = sit.resize((sit.width * 3, sit.height * 3), Image.NEAREST)
    icon.alpha_composite(big, ((64 - big.width) // 2, 64 - big.height - 4))
    icon.save(ROOT / "public" / "favicon.png")
    (ROOT / "src/data/venues.json").write_text(json.dumps(shift_layout(VENUE_LAYOUT, TOP), indent=1))
    print(f"üretildi: {len(breeds)} kedi, {len(ITEM_ART)} eşya, {len(VENUE_ART)} mekân")


if __name__ == "__main__":
    main()
