"""Oyunun bütün görsellerini satın alınan kedi paketinden ve kodla çizilen pixel art'tan üretir.

Çalıştır: npm run assets   (python3 -I tools/build_assets.py)
Girdi:  assets-src/girlypixels-cats/ (git dışında, bkz. assets/LISANSLAR.md), src/data/breeds.json
Çıktı:  public/assets/{cats,venues,items}/, src/data/venues.json
"""
import colorsys, json, random, re, shutil
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PACK = ROOT / "assets-src" / "girlypixels-cats"
PUB = ROOT / "public" / "assets"
F = 50  # oyundaki kedi karesi; paketin 32×32 kareleri bunun içine yerleşir
PX, PY = 10, 0  # paket karesinin 50'lik karedeki yeri: ayak hizası y=32, gövde ortası x≈26
W, H = 112, 240  # mekân çizim alanı
TOP = 80  # üstüne eklenen gökyüzü/duvar; sahne 112×(TOP+H) olur, aşağı kayınca boşluk kalmaz

# oyundaki animasyon adı → paketteki klasör adı
ANIM_FILES = {
    "idle": "Idle", "sit": "Sitting", "lick": "Groom_paw", "lay": "Laying_down",
    "sleep": "Sleeping", "stretch": "Getting_up", "meow": "Sitting_head_turn", "walk": "Walking",
    "eat": "Crouch",  # mama kabında: başı yere eğik çömelme
}


# ---------------------------------------------------------------- kediler
def load_frames(sheet, anim):
    folder = PACK / sheet / ANIM_FILES[anim]
    files = sorted(folder.glob("*.png"), key=lambda p: int(re.findall(r"(\d+)\.png$", p.name)[0]))
    frames = []
    for p in files:
        g = Image.new("RGBA", (F, F))
        g.alpha_composite(Image.open(p).convert("RGBA"), (PX, PY))
        frames.append(g)
    return frames


def recolor_pixel(rgb, rc):
    if "eye" in rc and tuple(rgb) == tuple(rc["eye"]["from"]):
        return tuple(rc["eye"]["to"])
    if any(tuple(rgb) == tuple(k) for k in rc.get("keep", [])):
        return tuple(rgb)
    h, l, s = colorsys.rgb_to_hls(*(c / 255 for c in rgb))
    if "keepSat" in rc and s >= rc["keepSat"]:
        return tuple(rgb)  # göz, tasma gibi doygun ayrıntılar olduğu gibi kalır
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


def item_espresso():
    im = Image.new("RGBA", (24, 28)); d = ImageDraw.Draw(im)
    R(d, 1, 0, 22, 3, (70, 70, 82)); R(d, 1, 0, 22, 1, (120, 122, 135))  # üst
    R(d, 0, 3, 24, 21, (176, 182, 194)); R(d, 0, 3, 3, 21, (214, 220, 230)); R(d, 21, 3, 3, 21, (130, 136, 150))
    R(d, 3, 5, 6, 4, (50, 52, 62)); R(d, 4, 6, 2, 2, (240, 190, 90))  # gösterge
    R(d, 12, 5, 8, 2, (60, 62, 72)); R(d, 12, 8, 3, 3, (210, 70, 60)); R(d, 17, 8, 3, 3, (90, 190, 120))  # düğmeler
    R(d, 6, 13, 12, 3, (70, 70, 82)); R(d, 11, 16, 2, 2, (50, 50, 60))  # grup başlığı
    R(d, 7, 19, 10, 5, (250, 245, 235)); R(d, 17, 20, 2, 3, (250, 245, 235)); R(d, 8, 19, 8, 1, (110, 70, 45))  # fincan
    R(d, 0, 24, 24, 4, (70, 70, 82)); R(d, 0, 24, 24, 1, (110, 112, 125)); R(d, 2, 26, 20, 1, (50, 50, 60))
    for x, y in [(11, 17), (13, 16)]:
        im.putpixel((x, y), (255, 255, 255, 150))
    return im


def item_hammock():
    im = Image.new("RGBA", (42, 26)); d = ImageDraw.Draw(im)
    for x in (0, 38):  # direkler
        R(d, x, 2, 4, 24, (120, 82, 54)); R(d, x, 2, 1, 24, (160, 118, 82)); R(d, x + 3, 2, 1, 24, (88, 58, 38))
        R(d, x - 1, 0, 6, 3, (88, 58, 38)); R(d, x, 24, 4, 2, (70, 46, 30))
    for x in range(4, 38):  # sarkan kumaş
        t = (x - 4) / 33; sag = int(4 + 9 * (1 - (2 * t - 1) ** 2))
        R(d, x, 3 + sag, 1, 8, (214, 84, 96) if (x // 3) % 2 else (236, 120, 130))
        im.putpixel((x, 3 + sag), (250, 170, 176, 255)); im.putpixel((x, 10 + sag), (160, 56, 72, 255)); im.putpixel((x, 9 + sag), (180, 64, 82, 255))
    for x, y in [(4, 3), (4, 4), (37, 3), (37, 4)]:
        im.putpixel((x, y), (230, 200, 140, 255))
    return im


def item_tunnel():
    im = Image.new("RGBA", (38, 18)); d = ImageDraw.Draw(im)
    d.ellipse([2, 3, 33, 17], fill=(70, 120, 150)); d.rectangle([14, 0, 28, 17], fill=(0, 0, 0, 0))
    d.rectangle([8, 1, 28, 17], fill=(88, 150, 184))  # gövde
    for x in range(9, 28, 5):  # halkalar
        R(d, x, 1, 2, 16, (60, 108, 138)); R(d, x + 2, 1, 1, 16, (130, 190, 220))
    R(d, 8, 1, 21, 2, (140, 200, 228)); R(d, 8, 15, 21, 2, (52, 94, 120))
    d.ellipse([24, 0, 36, 17], fill=(52, 94, 120)); d.ellipse([27, 3, 35, 15], fill=(24, 30, 46)); d.ellipse([29, 5, 35, 12], fill=(10, 14, 26))
    d.ellipse([0, 3, 10, 17], fill=(70, 120, 150)); d.ellipse([2, 5, 8, 15], fill=(88, 150, 184))
    R(d, 4, 16, 28, 2, (40, 74, 96))
    return im


def item_telescope():
    im = Image.new("RGBA", (30, 42)); d = ImageDraw.Draw(im)
    d.line([(15, 22), (4, 41)], fill=(96, 66, 44)); d.line([(15, 22), (26, 41)], fill=(96, 66, 44)); d.line([(15, 22), (15, 41)], fill=(120, 84, 56))
    d.line([(16, 22), (27, 41)], fill=(70, 48, 32))
    R(d, 3, 40, 3, 2, (60, 40, 28)); R(d, 24, 40, 3, 2, (60, 40, 28))
    R(d, 12, 21, 7, 4, (150, 150, 162))
    d.polygon([(3, 16), (6, 12), (24, 3), (27, 7), (6, 19)], fill=(230, 190, 90))  # gövde
    d.polygon([(6, 12), (24, 3), (25, 5), (7, 14)], fill=(255, 232, 150))
    d.polygon([(6, 19), (27, 7), (26, 9), (7, 20)], fill=(168, 124, 50))
    d.polygon([(22, 2), (29, 0), (29, 6), (25, 7)], fill=(70, 80, 120)); R(d, 26, 1, 2, 4, (160, 190, 255))  # mercek
    R(d, 2, 15, 3, 5, (60, 70, 100))
    return im


def item_suite():
    im = Image.new("RGBA", (38, 34)); d = ImageDraw.Draw(im)
    for x in (1, 34):  # perde direkleri
        R(d, x, 0, 3, 34, (220, 176, 70)); R(d, x, 0, 1, 34, (255, 224, 140)); R(d, x - 1, 0, 5, 3, (255, 224, 140))
    R(d, 0, 0, 38, 4, (200, 60, 90)); R(d, 0, 4, 38, 2, (150, 38, 66))  # tepe
    for x in range(0, 38, 4):
        d.polygon([(x, 5), (x + 4, 5), (x + 2, 8)], fill=(255, 224, 140))
    R(d, 3, 6, 6, 18, (214, 76, 108)); R(d, 29, 6, 6, 18, (214, 76, 108))  # perdeler
    for x in (4, 6, 30, 32):
        R(d, x, 6, 1, 18, (170, 46, 78))
    R(d, 4, 22, 30, 8, (120, 40, 70)); R(d, 4, 22, 30, 2, (240, 200, 120))  # yatak gövdesi
    d.rounded_rectangle([7, 16, 31, 24], 3, fill=(250, 226, 232)); R(d, 8, 17, 22, 2, (255, 246, 248))  # şilte
    d.ellipse([9, 13, 19, 19], fill=(255, 250, 250)); d.ellipse([10, 14, 17, 17], fill=(240, 205, 215))  # yastık
    R(d, 3, 30, 32, 4, (90, 28, 52)); R(d, 3, 30, 32, 1, (240, 200, 120))
    R(d, 5, 33, 3, 1, (60, 20, 36)); R(d, 30, 33, 3, 1, (60, 20, 36))
    return im


def item_spa():
    im = Image.new("RGBA", (34, 20)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 6, 33, 19], 5, fill=(236, 232, 226)); R(d, 2, 8, 30, 1, (255, 255, 255))
    d.rounded_rectangle([3, 7, 30, 13], 3, fill=(120, 210, 224)); R(d, 5, 9, 12, 1, (190, 240, 246)); R(d, 20, 11, 8, 1, (84, 176, 196))
    for cx, cy, r in [(8, 6, 3), (14, 4, 3), (20, 6, 3), (25, 4, 2), (11, 2, 2), (18, 2, 2)]:  # köpükler
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255)); im.putpixel((cx - 1, cy - 1), (214, 240, 255, 255))
    R(d, 2, 16, 30, 3, (196, 190, 184)); R(d, 4, 19, 4, 1, (180, 150, 70)); R(d, 26, 19, 4, 1, (180, 150, 70))
    R(d, 28, 3, 4, 3, (220, 176, 70)); R(d, 31, 1, 2, 3, (220, 176, 70))  # musluk
    return im


def item_fountain():
    im = Image.new("RGBA", (28, 38)); d = ImageDraw.Draw(im)
    d.ellipse([0, 28, 27, 37], fill=(150, 150, 160)); d.ellipse([1, 29, 26, 35], fill=(100, 190, 220)); d.ellipse([3, 30, 24, 33], fill=(150, 220, 240))
    d.arc([0, 28, 27, 37], 0, 180, fill=(110, 110, 124))
    R(d, 12, 12, 4, 18, (176, 176, 188)); R(d, 12, 12, 1, 18, (214, 214, 226)); R(d, 15, 12, 1, 18, (126, 126, 140))
    d.ellipse([5, 16, 22, 22], fill=(176, 176, 188)); d.ellipse([6, 17, 21, 21], fill=(110, 200, 226))
    d.ellipse([9, 8, 18, 12], fill=(176, 176, 188)); d.ellipse([10, 9, 17, 11], fill=(110, 200, 226))
    R(d, 13, 1, 2, 8, (190, 235, 250)); im.putpixel((13, 0), (255, 255, 255, 255)); im.putpixel((14, 0), (255, 255, 255, 255))
    for x, y in [(11, 3), (17, 3), (9, 6), (19, 6)]:
        im.putpixel((x, y), (190, 235, 250, 255))
    R(d, 4, 22, 1, 6, (150, 220, 240)); R(d, 23, 22, 1, 6, (150, 220, 240))
    return im


ITEM_ART = {
    "bowl": item_bowl, "box": item_box, "yarn": item_yarn, "cushion": item_cushion,
    "scratcher": item_scratcher, "cathouse": item_cathouse, "cattree": item_cattree, "counter": item_counter,
    "espresso": item_espresso, "hammock": item_hammock, "tunnel": item_tunnel, "telescope": item_telescope,
    "suite": item_suite, "spa": item_spa, "fountain": item_fountain,
}


# ---------------------------------------------------------------- eşya kademeleri (geliştirme 1–4)
# Her kademe bir öncekinin üstüne çizilir (birikimli): 1 = dolgunluk/detay, 2 = renk/kenar,
# 3 = altın/özel süs, 4 = parıltı/taç. Tuval kademe 0'dan en çok 4 px geniş/yüksek; taban
# alt-ortaya yapıştırılır, böylece sahnedeki alt kenar ve yatay merkez aynı kalır.
GOLD, GOLD_L, GOLD_D = (240, 196, 70), (255, 236, 150), (170, 120, 40)
WHITE, RUBY, SAPPHIRE, EMERALD = (255, 255, 255), (220, 50, 80), (70, 130, 240), (60, 200, 120)
SPARK = (255, 244, 170)


class Tier:
    """Kademe tuvali: çizimler kademe 0 koordinatlarında yapılır, kaydırma burada eklenir."""

    def __init__(self, base, pw=4, ph=4):
        self.ox, self.oy = pw // 2, ph
        self.im = Image.new("RGBA", (base.width + pw, base.height + ph))
        self.im.alpha_composite(base, (self.ox, self.oy))
        self.d = ImageDraw.Draw(self.im)

    def _xy(self, pts):
        return [(x + self.ox, y + self.oy) for x, y in pts]

    def R(self, x, y, w, h, c):
        R(self.d, x + self.ox, y + self.oy, w, h, c)

    def p(self, x, y, c):
        x, y = x + self.ox, y + self.oy
        if 0 <= x < self.im.width and 0 <= y < self.im.height:
            self.im.putpixel((x, y), c if len(c) == 4 else (*c, 255))

    def pts(self, pts, c):
        for x, y in pts:
            self.p(x, y, c)

    def ellipse(self, box, c):
        x0, y0, x1, y1 = box; self.d.ellipse([x0 + self.ox, y0 + self.oy, x1 + self.ox, y1 + self.oy], fill=c)

    def polygon(self, pts, c):
        self.d.polygon(self._xy(pts), fill=c)

    def line(self, pts, c):
        self.d.line(self._xy(pts), fill=c)

    def rows(self, x, y, rows, colors):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != ".":
                    self.p(x + i, y + j, colors[ch])

    def recolor(self, mapping, box=None):
        """Birebir renk eşlemesi (isteğe bağlı kutu içinde, kademe 0 koordinatlarında)."""
        px = self.im.load()
        x0, y0, x1, y1 = (0, 0, self.im.width, self.im.height) if box is None else (
            box[0] + self.ox, box[1] + self.oy, box[2] + self.ox, box[3] + self.oy)
        for y in range(max(0, y0), min(self.im.height, y1)):
            for x in range(max(0, x0), min(self.im.width, x1)):
                r, g, b, a = px[x, y]
                if a and (r, g, b) in mapping:
                    c = mapping[(r, g, b)]
                    px[x, y] = c if len(c) == 4 else (*c, a)

    def sparkle(self, x, y, big=False):
        self.p(x, y, WHITE)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            self.p(x + dx, y + dy, SPARK)
            if big:
                self.p(x + 2 * dx, y + 2 * dy, (255, 220, 120, 200))

    def crown(self, x, y, small=False):
        if small:  # 5×3
            self.rows(x, y, ["L.L.L", "GGRGG", "DDDDD"], {"L": GOLD_L, "G": GOLD, "R": RUBY, "D": GOLD_D})
        else:  # 7×4
            self.rows(x, y, ["L..L..L", "GL.G.LG", "GGGRGGG", "DDDDDDD"], {"L": GOLD_L, "G": GOLD, "R": RUBY, "D": GOLD_D})

    def fish(self, x, y, body=(160, 200, 230), dark=(90, 140, 190), flip=False):
        rows = ["t..bbb.", "ttbbbeb", "t..bbb."]
        if flip:
            rows = [r[::-1] for r in rows]
        self.rows(x, y, rows, {"t": dark, "b": body, "e": (30, 30, 40)})

    def bell(self, x, y):  # 3×4 altın çıngırak
        self.rows(x, y, [".D.", "GLG", "GGG", "DdD"], {"D": GOLD_D, "G": GOLD, "L": GOLD_L, "d": (90, 60, 20)})


def tiers(base_fn, layers, pw=4, ph=4):
    t = Tier(base_fn(), pw, ph); out = []
    for layer in layers:
        layer(t); out.append(t.im.copy())
    return out


# --- Mama Kabı: mama tepesi → kırmızı şerit → altın kenar + balık → altın kap, parıltı
def bowl_tiers():
    A, AL, AD = (150, 95, 45), (200, 140, 75), (105, 62, 28)
    c, b, B = (30, 70, 110), (60, 130, 190), (110, 180, 230)

    def t1(t):
        t.R(2, 0, 8, 1, A); t.R(2, -1, 8, 1, A); t.R(3, -2, 6, 1, A); t.R(4, -3, 4, 1, A)
        t.pts([(4, -3), (6, -2), (3, -1), (8, -1), (3, 0), (8, 0), (5, 1), (9, 1)], AL); t.pts([(6, -3), (4, -2), (7, -1), (5, 0), (2, 1)], AD)
        t.rows(8, -4, ["w.w.", ".ww.", ".www", "..w."], {"w": (250, 240, 215)}); t.p(10, -2, (210, 190, 160))

    def t2(t):
        t.R(1, 4, 10, 1, (220, 60, 70)); t.pts([(2, 4), (5, 4), (8, 4)], WHITE)
        t.pts([(1, 3), (2, 3)], (190, 230, 250)); t.recolor({c: (24, 50, 96)})

    def t3(t):
        t.recolor({(24, 50, 96): GOLD_D}); t.R(1, 2, 10, 1, GOLD); t.R(0, 3, 1, 1, GOLD); t.R(11, 3, 1, 1, GOLD)
        t.p(2, 2, GOLD_L); t.p(3, 2, GOLD_L)
        t.fish(2, -3)

    def t4(t):
        t.recolor({b: GOLD, B: GOLD_L, (24, 50, 96): GOLD_D, (190, 230, 250): WHITE})
        t.pts([(2, 4), (5, 4), (8, 4)], SAPPHIRE); t.p(5, 4, RUBY)
        t.sparkle(-1, 0); t.sparkle(12, -2); t.p(10, -4, SPARK); t.p(0, -3, WHITE)
    return tiers(item_bowl, [t1, t2, t3, t4])


# --- Karton Kutu: battaniye → kalp çıkartmalı mavi bant → altın köşe + isim levhası → taç
def box_tiers():
    def t1(t):
        pink, pinkd = (230, 120, 130), (190, 80, 100)
        t.R(7, 3, 20, 3, pink); t.R(7, 5, 20, 1, pinkd)
        for x in range(8, 26, 3):
            t.R(x, 3, 1, 3, (250, 200, 200))
        t.R(9, 6, 5, 6, pink); t.R(9, 11, 5, 1, pinkd)
        for x in (10, 12): t.R(x, 6, 1, 6, (250, 200, 200))
        t.pts([(9, 12), (11, 12), (13, 12)], pinkd)

    def t2(t):
        tape = (90, 160, 210)
        t.R(16, 6, 2, 14, tape); t.R(6, 6, 22, 2, tape); t.R(16, 6, 2, 1, (150, 200, 235))
        t.rows(20, 10, [".r.r.", "rrrrr", "rrrrr", ".rrr.", "..r.."], {"r": (220, 60, 80)}); t.p(21, 11, (255, 170, 180))
        t.R(6, 19, 22, 1, (110, 80, 50))

    def t3(t):
        for x, y in ((6, 6), (25, 6), (6, 17), (25, 17)):
            t.R(x, y, 3, 3, GOLD); t.p(x, y, GOLD_L)
        t.R(6, 6, 22, 1, GOLD_L); t.R(6, 7, 22, 1, GOLD)
        t.R(14, 13, 6, 4, GOLD); t.R(14, 13, 6, 1, GOLD_L); t.R(14, 16, 6, 1, GOLD_D); t.R(15, 14, 4, 2, (120, 80, 30))
        t.pts([(0, 1), (33, 1)], GOLD)

    def t4(t):
        t.crown(14, -3)
        t.sparkle(1, -2); t.sparkle(32, -2); t.sparkle(29, 12, True); t.p(3, 10, SPARK)
        t.p(16, 14, RUBY); t.p(17, 14, SAPPHIRE)
    return tiers(item_box, [t1, t2, t3, t4])


# --- Yün Yumak: şiş + dolgun → ikinci renk yumak → altın çıngırak → taç
def yarn_tiers():
    p, P = (200, 70, 120), (240, 120, 160)

    def t1(t):
        wood, knob = (200, 160, 100), (140, 90, 50)
        for dx in (0, 1):
            t.line([(5 + dx, 2), (9 + dx, -2)], wood); t.line([(7, 3 + dx), (11, 0 + dx)], wood)
        knob = (220, 50, 60)
        t.R(10, -4, 2, 2, knob); t.R(12, -1, 2, 2, knob)
        t.R(-2, 6, 3, 1, p); t.p(-2, 5, p); t.R(1, 7, 7, 1, p)
        t.pts([(3, 1), (6, 2), (4, 4), (7, 4)], (255, 190, 210))

    def t2(t):
        bl, BL = (60, 110, 200), (120, 170, 240)
        t.rows(-2, 3, [".bbb.", "bBbBb", "bBBbb", ".bbb."], {"b": bl, "B": BL})
        t.recolor({p: (180, 50, 110)}, (0, 0, 11, 6))
        t.pts([(2, 2), (3, 3), (4, 3), (6, 4), (7, 4)], (250, 210, 90))

    def t3(t):
        t.R(8, 6, 3, 1, GOLD); t.p(8, 7, GOLD)
        t.bell(9, 4)
        t.R(10, -4, 2, 2, GOLD); t.R(12, -1, 2, 2, GOLD); t.p(10, -4, GOLD_L); t.p(12, -1, GOLD_L)

    def t4(t):
        t.crown(2, -3, small=True)
        t.sparkle(-1, -2); t.sparkle(7, -3); t.p(13, 3, WHITE); t.p(-2, 1, SPARK)
    return tiers(item_yarn, [t1, t2, t3, t4])


# --- Minder: düğmeli dolgun → beyaz biye + desen → altın püskül saçak → taç
def cushion_tiers():
    pu, PU, dk = (120, 95, 175), (165, 140, 215), (90, 70, 140)

    def t1(t):
        t.ellipse([2, -1, 25, 6], PU); t.ellipse([4, -1, 23, 3], (190, 170, 235))
        for x in (7, 13, 19):
            t.p(x, 3, dk); t.p(x + 1, 3, dk); t.p(x, 2, (210, 195, 245))

    def t2(t):
        t.recolor({pu: (150, 60, 140), PU: (210, 120, 190), (190, 170, 235): (240, 170, 215), dk: (110, 40, 100), (210, 195, 245): (255, 220, 240)})
        for x in range(2, 26):
            t.p(x, 8, WHITE)
        for x in range(4, 24, 4):
            t.p(x, 6, (255, 220, 240)); t.p(x + 1, 5, (255, 220, 240)) if x % 8 == 4 else None

    def t3(t):
        for x in range(3, 25, 2):
            t.p(x, 10, GOLD)
        t.recolor({(240, 210, 120): GOLD})
        for x in (-2, 28):
            t.R(x, 3, 2, 1, GOLD_D); t.R(x, 4, 2, 4, GOLD); t.p(x, 8, GOLD_D); t.p(x + 1, 8, GOLD_D)

    def t4(t):
        t.crown(11, -4)
        t.sparkle(4, -2); t.sparkle(24, -2, False); t.p(-1, 0, WHITE); t.p(28, 0, SPARK)
        t.p(13, 3, RUBY); t.p(14, 3, RUBY)
    return tiers(item_cushion, [t1, t2, t3, t4])


# --- Tırmalama Tahtası (tepe tahtası = oturma yeri, üstüne çizilmez)
def scratcher_tiers():
    board = (130, 170, 190)

    def t1(t):
        t.R(-1, 29, 18, 1, (180, 150, 110)); t.R(-2, 30, 20, 4, board); t.R(-2, 33, 20, 1, (100, 140, 160))
        for y in range(4, 30, 3):
            t.R(5, y, 6, 1, (175, 150, 105))
        t.line([(2, 3), (1, 12)], (200, 70, 120)); t.rows(0, 13, [".m.", "mmm", "mmm"], {"m": (150, 150, 160)}); t.p(0, 13, (240, 160, 180))

    def t2(t):
        nb, nbl = (120, 90, 180), (170, 140, 225)
        t.recolor({board: nb, (100, 140, 160): (80, 60, 130)})
        t.R(2, 0, 12, 1, nbl); t.R(-2, 30, 20, 1, nbl)
        for x in range(-1, 17, 3):
            t.p(x, 32, WHITE)

    def t3(t):
        t.R(4, 3, 8, 1, GOLD); t.R(4, 28, 8, 2, GOLD); t.R(4, 28, 8, 1, GOLD_L)
        t.R(-2, 33, 20, 1, GOLD_D); t.R(2, 2, 12, 1, GOLD)
        t.recolor({(200, 70, 120): GOLD_D}, (10, 6, 13, 14))
        t.bell(10, 14)

    def t4(t):
        t.R(6, 31, 4, 2, RUBY); t.p(6, 31, (255, 140, 160))
        t.sparkle(-1, 22, True); t.sparkle(16, 8); t.p(15, 20, WHITE); t.p(-2, 5, SPARK); t.p(14, 25, SPARK)
    return tiers(item_scratcher, [t1, t2, t3, t4])


# --- Kedi Evi: baca + paspas → mavi kiremit + çiçek → altın kapı kemeri → taç
def cathouse_tiers():
    roof, roofd, wall = (120, 70, 60), (95, 55, 48), (200, 90, 70)

    def t1(t):
        t.R(24, 2, 4, 8, (150, 80, 60)); t.R(23, 1, 6, 2, (110, 60, 50))
        t.R(9, 33, 16, 1, (90, 140, 90)); t.R(10, 33, 1, 1, (140, 190, 120)); t.R(16, 33, 1, 1, (140, 190, 120)); t.R(22, 33, 1, 1, (140, 190, 120))
        t.R(5, 18, 4, 4, (250, 230, 150)); t.R(5, 20, 4, 1, (170, 70, 55)); t.R(7, 18, 1, 4, (170, 70, 55))
        t.R(25, 18, 4, 4, (250, 230, 150)); t.R(25, 20, 4, 1, (170, 70, 55)); t.R(27, 18, 1, 4, (170, 70, 55))

    def t2(t):
        t.recolor({roof: (60, 110, 160), roofd: (40, 80, 120)}, (0, 0, 34, 16))
        px = t.im.load()
        for y in range(4, 15):  # kiremit sıraları
            for x in range(34):
                X, Y = x + t.ox, y + t.oy
                if px[X, Y][:3] == (60, 110, 160) and (y % 3 == 0 or (y % 3 == 1 and (x + y) % 4 == 0)):
                    px[X, Y] = (40, 80, 120, 255)
        t.R(12, 8, 10, 3, (250, 240, 220))
        t.line([(0, 15), (16, 2), (33, 15)], WHITE)
        for x0 in (4, 24):
            t.R(x0, 23, 6, 2, (120, 80, 50))
            for i, c in enumerate([(240, 80, 100), (250, 220, 80), (240, 80, 100)]):
                t.p(x0 + 1 + i * 2, 22, c)

    def t3(t):
        t.line([(11, 26), (11, 33)], GOLD); t.line([(23, 26), (23, 33)], GOLD)
        t.d.arc([11 + t.ox, 20 + t.oy, 23 + t.ox, 32 + t.oy], 180, 360, fill=GOLD)
        t.R(12, 8, 10, 3, GOLD); t.R(12, 8, 10, 1, GOLD_L); t.R(16, 9, 2, 1, (120, 80, 30))
        t.p(16, 2, GOLD_L); t.p(15, 3, GOLD); t.p(17, 3, GOLD)

    def t4(t):
        t.crown(13, -2)
        t.sparkle(2, 8); t.sparkle(31, 9, True); t.p(5, 2, WHITE); t.p(9, 0, SPARK)
        t.p(14, 9, RUBY); t.p(19, 9, SAPPHIRE)
    return tiers(item_cathouse, [t1, t2, t3, t4])


# --- Kedi Ağacı (tepe ve orta raf oturma yeri): oyuncak fare → halı rengi → altın halkalar → parıltı
def cattree_tiers():
    board, boardd = (130, 170, 190), (100, 140, 160)

    def t1(t):
        t.line([(23, 24), (23, 31)], (200, 70, 120)); t.rows(21, 32, [".gg.", "gggg", ".gg.", "...g"], {"g": (150, 150, 160)}); t.p(22, 32, (240, 160, 180))
        for y in range(4, 46, 3):
            t.R(11, y, 4, 1, (180, 160, 120))
        t.R(-1, 43, 28, 1, (180, 150, 110))

    def t2(t):
        t.recolor({board: (200, 110, 90), boardd: (150, 70, 60)})
        for y, x, w in [(0, 3, 22), (20, 5, 18), (44, 1, 25)]:
            for i in range(x, x + w, 2):
                t.p(i, y + 3, (240, 180, 150))
            t.R(x, y, w, 1, (240, 160, 130))

    def t3(t):
        for y in (8, 16, 32, 40):
            t.R(11, y, 4, 1, GOLD); t.p(11, y, GOLD_L)
        t.recolor({(200, 70, 120): GOLD_D}, (22, 23, 25, 32)); t.bell(22, 34)
        t.recolor({(150, 150, 160): (0, 0, 0, 0)}, (20, 30, 26, 37))
        for y, x, w in [(0, 3, 22), (20, 5, 18), (44, 1, 25)]:
            t.p(x, y + 1, GOLD); t.p(x + w - 1, y + 1, GOLD); t.p(x, y + 2, GOLD); t.p(x + w - 1, y + 2, GOLD)

    def t4(t):
        t.R(10, 46, 6, 2, GOLD); t.p(12, 46, RUBY); t.p(13, 46, RUBY)
        t.sparkle(1, 10, True); t.sparkle(25, 14); t.sparkle(2, 34); t.p(25, 40, WHITE); t.p(-1, 25, SPARK)
    return tiers(item_cattree, [t1, t2, t3, t4])


# --- Kafe Tezgâhı: pasta + kurabiye kavanozu → çizgili önlük → altın kasa → taç
def counter_tiers():
    wood, woodd = (140, 90, 60), (90, 60, 45)

    def t1(t):
        t.R(17, 4, 4, 8, (200, 230, 240)); t.R(17, 3, 4, 1, (120, 90, 60)); t.R(18, 7, 2, 2, (190, 130, 70)); t.R(18, 10, 2, 1, (190, 130, 70))
        t.R(33, 2, 5, 2, (250, 245, 235)); t.p(35, 1, (220, 40, 60)); t.R(32, 11, 7, 1, (200, 200, 210))
        t.R(33, 6, 5, 1, (230, 120, 150))

    def t2(t):
        for x in range(0, 40, 4):
            t.R(x, 15, 2, 15, (220, 90, 90)); t.R(x + 2, 15, 2, 15, (250, 240, 225))
        t.R(0, 12, 40, 3, (60, 40, 32)); t.R(0, 12, 40, 1, (180, 130, 90))

    def t3(t):
        t.recolor({(170, 175, 185): GOLD}, (4, 2, 16, 12)); t.R(4, 2, 12, 1, GOLD_L); t.R(4, 11, 12, 1, GOLD_D)
        t.R(0, 12, 40, 1, GOLD_L); t.R(0, 14, 40, 1, GOLD)
        t.R(17, 3, 4, 1, GOLD)

    def t4(t):
        t.crown(7, -3)
        t.sparkle(1, 4); t.sparkle(38, -2, True); t.p(26, 3, WHITE); t.p(23, 0, SPARK)
        t.R(18, 22, 4, 3, GOLD); t.p(19, 23, RUBY); t.p(20, 23, RUBY)
    return tiers(item_counter, [t1, t2, t3, t4])


# --- Espresso Makinesi: fincanlar üstte + buhar → kırmızı retro gövde → altın kubbe → parıltı
def espresso_tiers():
    body, bl, bd = (176, 182, 194), (214, 220, 230), (130, 136, 150)

    def t1(t):
        for x in (2, 9, 16):
            t.R(x, -3, 5, 3, (250, 245, 235)); t.p(x + 5, -2, (250, 245, 235)); t.R(x + 1, -3, 3, 1, (110, 70, 45)); t.R(x, -1, 5, 1, (200, 190, 180))
        t.R(1, 23, 4, 1, (250, 245, 235)); t.R(19, 23, 4, 1, (250, 245, 235))
        t.pts([(10, 14), (12, 13), (11, 11)], (255, 255, 255, 170))

    def t2(t):
        t.recolor({body: (200, 60, 60), bl: (240, 110, 100), bd: (150, 36, 44)}, (0, 3, 24, 24))
        t.R(0, 10, 24, 1, (250, 240, 225)); t.R(0, 3, 24, 1, (250, 240, 225))

    def t3(t):
        t.R(1, -3, 23, 3, (0, 0, 0, 0))
        t.ellipse([4, -4, 19, 4], GOLD); t.R(4, 1, 16, 2, GOLD_D); t.R(7, -3, 6, 1, GOLD_L); t.R(11, -4, 2, 1, GOLD_L)
        t.R(0, 3, 24, 1, GOLD); t.R(0, 24, 24, 1, GOLD); t.R(6, 13, 12, 1, GOLD)

    def t4(t):
        t.R(10, -4, 4, 1, RUBY); t.p(11, -4, (255, 140, 160))
        t.sparkle(1, -2); t.sparkle(22, -1, True); t.p(-2, 12, WHITE); t.p(25, 16, SPARK)
        t.p(4, 6, (255, 255, 255)); t.R(13, 20, 1, 1, SPARK)
    return tiers(item_espresso, [t1, t2, t3, t4])


# --- Hamak: yastık + battaniye → turkuaz çizgi → altın topuzlar → bayrak süsü
def hammock_tiers():
    def t1(t):
        t.ellipse([7, 6, 15, 11], (250, 240, 220)); t.ellipse([8, 7, 13, 9], (255, 255, 245))
        for x in range(5, 37, 2):
            tt = (x - 4) / 33; sag = int(4 + 9 * (1 - (2 * tt - 1) ** 2)); t.p(x, 11 + sag, (236, 120, 130))

    def t2(t):
        t.recolor({(214, 84, 96): (50, 160, 170), (236, 120, 130): (250, 240, 200), (250, 170, 176): (140, 220, 220),
                   (160, 56, 72): (30, 100, 120), (180, 64, 82): (40, 120, 140)})
        t.recolor({(120, 82, 54): (240, 240, 235), (160, 118, 82): WHITE, (88, 58, 38): (190, 190, 200), (70, 46, 30): (150, 150, 160)})

    def t3(t):
        for x in (0, 38):
            t.R(x - 1, 0, 6, 3, (0, 0, 0, 0))
            t.ellipse([x - 1, -3, x + 4, 2], GOLD); t.p(x + 1, -2, GOLD_L); t.p(x, -1, GOLD_L)
            t.R(x, 24, 4, 2, GOLD_D)
        t.pts([(4, 3), (4, 4), (37, 3), (37, 4)], GOLD)

    def t4(t):
        cols = [RUBY, (250, 220, 80), SAPPHIRE, EMERALD, (240, 120, 200)]
        for x in range(4, 38):
            tt = (x - 4) / 33; y = int(1 + 3 * (1 - (2 * tt - 1) ** 2)); t.p(x, y, (230, 220, 200))
        for i, x in enumerate(range(7, 36, 5)):
            tt = (x - 4) / 33; y = int(1 + 3 * (1 - (2 * tt - 1) ** 2))
            t.rows(x - 1, y + 1, ["fff", ".f."], {"f": cols[i % len(cols)]})
        t.sparkle(-2, 8); t.sparkle(41, 10); t.p(20, -2, WHITE)
    return tiers(item_hammock, [t1, t2, t3, t4])


# --- Kedi Tüneli: ponpon oyuncak → sarı-mor şerit → altın ağız halkası → taç
def tunnel_tiers():
    body, ring, ringl = (88, 150, 184), (60, 108, 138), (130, 190, 220)

    def t1(t):
        t.R(8, 8, 21, 3, (240, 90, 110)); t.R(8, 8, 21, 1, (255, 150, 165))
        for x in range(10, 28, 4):
            t.p(x, 9, WHITE)
        t.R(31, 1, 1, 5, (230, 220, 200)); t.ellipse([28, 5, 34, 11], (250, 130, 60)); t.R(29, 6, 2, 2, (255, 200, 120)); t.p(33, 10, (200, 90, 30))

    def t2(t):
        t.recolor({body: (150, 90, 190), ring: (250, 200, 70), ringl: (255, 236, 150), (140, 200, 228): (190, 140, 230), (52, 94, 120): (100, 50, 140),
                   (70, 120, 150): (120, 70, 160), (40, 74, 96): (70, 40, 100)}, (0, 0, 38, 18))
        t.recolor({(160, 210, 235): (230, 200, 255)})

    def t3(t):
        t.d.ellipse([24 + t.ox, 0 + t.oy, 36 + t.ox, 17 + t.oy], outline=GOLD); t.d.arc([24 + t.ox, 0 + t.oy, 36 + t.ox, 17 + t.oy], 200, 290, fill=GOLD_L)
        t.d.ellipse([0 + t.ox, 3 + t.oy, 10 + t.ox, 17 + t.oy], outline=GOLD)
        t.recolor({(250, 130, 60): GOLD, (255, 200, 120): GOLD_L, (200, 90, 30): GOLD_D}, (27, 4, 36, 13))

    def t4(t):
        t.crown(14, -4)
        t.sparkle(2, 0); t.sparkle(37, 1, False); t.p(9, -3, WHITE); t.p(24, -2, SPARK)
        t.p(17, 9, RUBY); t.p(18, 9, RUBY)
    return tiers(item_tunnel, [t1, t2, t3, t4])


# --- Teleskop: yıldız haritası → lacivert yıldızlı gövde → altın halkalar → kayan yıldız
def telescope_tiers():
    tube, tubel, tubed = (230, 190, 90), (255, 232, 150), (168, 124, 50)

    def t1(t):
        t.R(18, 35, 8, 6, (240, 225, 190)); t.R(18, 35, 8, 1, (200, 170, 120)); t.R(18, 40, 8, 1, (200, 170, 120))
        t.pts([(20, 37), (23, 36), (22, 38)], (60, 70, 140)); t.line([(20, 37), (23, 36)], (60, 70, 140))
        t.R(13, 25, 5, 1, (150, 150, 162)); t.R(11, 25, 2, 2, (110, 110, 120))

    def t2(t):
        t.recolor({tube: (50, 60, 120), tubel: (90, 110, 180), tubed: (30, 36, 80)})
        t.pts([(10, 13), (16, 9), (21, 8), (13, 14)], (255, 240, 170)); t.p(19, 6, WHITE)

    def t3(t):
        for x0 in (9, 18):
            y0 = 15 - (x0 - 6) * 9 // 18
            t.line([(x0, y0 - 3), (x0 + 1, y0 + 3)], GOLD); t.line([(x0 + 1, y0 - 3), (x0 + 2, y0 + 3)], GOLD_D)
        t.R(2, 15, 3, 5, GOLD); t.R(2, 15, 1, 5, GOLD_L)
        t.R(3, 40, 3, 2, GOLD_D); t.R(24, 40, 3, 2, GOLD_D); t.R(12, 21, 7, 4, GOLD)

    def t4(t):
        t.line([(2, -2), (9, 1)], (255, 220, 120, 200)); t.line([(5, -2), (9, 0)], (255, 244, 170, 140))
        t.sparkle(10, 1, True)
        t.sparkle(29, 13); t.sparkle(1, 27); t.p(27, -3, WHITE); t.p(22, -2, SPARK); t.p(30, 30, SPARK)
    return tiers(item_telescope, [t1, t2, t3, t4])


# --- Kral Dairesi: yastıklar + yorgan → mor kadife perde → altın başlık arması → taç
def suite_tiers():
    def t1(t):
        t.ellipse([19, 13, 28, 19], (255, 250, 250)); t.ellipse([20, 14, 26, 17], (200, 220, 245))
        t.R(7, 19, 25, 5, (110, 170, 220)); t.R(7, 19, 25, 1, (170, 210, 240))
        for x in range(9, 31, 4):
            t.p(x, 21, WHITE)

    def t2(t):
        t.recolor({(214, 76, 108): (120, 60, 170), (170, 46, 78): (80, 36, 130), (200, 60, 90): (120, 60, 170), (150, 38, 66): (80, 36, 130)})
        for x in (3, 29):
            t.R(x, 16, 6, 2, (255, 224, 140))

    def t3(t):
        t.R(13, 6, 12, 1, GOLD_D); t.ellipse([14, 5, 23, 13], GOLD); t.ellipse([16, 7, 21, 11], GOLD_L)
        t.p(18, 9, RUBY); t.p(19, 9, RUBY)
        t.R(4, 30, 30, 1, GOLD); t.R(5, 33, 3, 1, GOLD_D); t.R(30, 33, 3, 1, GOLD_D)
        t.R(7, 23, 25, 1, GOLD)

    def t4(t):
        t.crown(15, -4)
        t.sparkle(-1, 10, True); t.sparkle(38, 12); t.p(10, -2, WHITE); t.p(28, -3, SPARK); t.p(2, -2, SPARK)
    return tiers(item_suite, [t1, t2, t3, t4])


# --- Spa Küveti: lastik ördek + köpük → pembe mermer + gül yaprağı → altın ayak ve musluk → taçlı ördek
def spa_tiers():
    def duck(t):
        t.rows(18, 0, ["..yy.", ".yyeo", "yyyy.", "yyyy."], {"y": (250, 210, 60), "e": (30, 30, 40), "o": (240, 120, 40)})

    def t1(t):
        duck(t)
        for cx, cy in [(5, 3), (23, 7), (28, 8)]:
            t.ellipse([cx - 1, cy - 1, cx + 1, cy + 1], WHITE)
        t.R(1, 19, 32, 1, (150, 145, 140))

    def t2(t):
        t.recolor({(236, 232, 226): (246, 200, 210), (196, 190, 184): (220, 150, 170), WHITE: (255, 235, 240)}, (0, 8, 34, 20))
        for x, y in [(6, 11), (13, 12), (24, 10), (26, 12)]:
            t.p(x, y, (220, 40, 70)); t.p(x + 1, y, (250, 90, 110))
        for x in range(3, 31, 5):
            t.p(x, 17, WHITE)

    def t3(t):
        for x in (2, 27):
            t.R(x, 18, 5, 2, GOLD); t.p(x, 19, GOLD_D); t.p(x + 4, 19, GOLD_D)
        t.recolor({(220, 176, 70): GOLD_L}, (27, 0, 34, 7)); t.R(0, 7, 34, 1, GOLD)

    def t4(t):
        t.crown(19, -3, small=True)
        for x in (-2, 33):
            t.R(x, 13, 2, 6, (250, 240, 220)); t.p(x, 12, (255, 180, 60)); t.p(x + 1, 11, (255, 230, 120)); t.p(x, 11, SPARK)
        t.sparkle(2, 0); t.sparkle(31, -1, True); t.p(10, -2, WHITE)
    return tiers(item_spa, [t1, t2, t3, t4])


# --- Çeşme: nilüfer + yan fıskiye → mermer + japon balığı → altın kenarlar → yıldız tepelik + parıltı
def fountain_tiers():
    stone, stonel, stoned = (176, 176, 188), (214, 214, 226), (126, 126, 140)

    def t1(t):
        t.ellipse([4, 31, 8, 33], (80, 160, 90)); t.p(6, 31, (240, 150, 190)); t.p(5, 31, WHITE)
        t.ellipse([19, 31, 23, 33], (80, 160, 90))
        t.R(13, -3, 2, 4, (190, 235, 250)); t.pts([(12, -4), (15, -4), (11, -2), (16, -2)], WHITE)
        for x, y in [(7, 11), (6, 12), (5, 13), (5, 14), (20, 11), (21, 12), (22, 13), (22, 14)]:
            t.p(x, y, (150, 220, 240)); t.p(x + (1 if x < 14 else -1), y, (110, 200, 226))
        for x, y in [(3, 23), (2, 24), (2, 25), (2, 26), (24, 23), (25, 24), (25, 25), (25, 26)]:
            t.p(x, y, (150, 220, 240))

    def t2(t):
        t.recolor({stone: (236, 228, 220), stonel: WHITE, stoned: (190, 175, 170), (150, 150, 160): (220, 200, 200), (110, 110, 124): (170, 150, 150)})
        t.fish(11, 31, (250, 130, 50), (220, 80, 30)); t.R(1, 34, 26, 1, (60, 130, 190))

    def t3(t):
        t.d.arc([0 + t.ox, 28 + t.oy, 27 + t.ox, 37 + t.oy], 0, 180, fill=GOLD)
        t.d.arc([5 + t.ox, 16 + t.oy, 22 + t.ox, 22 + t.oy], 0, 180, fill=GOLD)
        t.d.arc([9 + t.ox, 8 + t.oy, 18 + t.ox, 12 + t.oy], 0, 180, fill=GOLD)
        t.R(11, 26, 6, 2, GOLD); t.R(11, 26, 6, 1, GOLD_L)

    def t4(t):
        t.rows(11, -4, ["..L..", ".GLG.", "GGRGG", ".G.G."], {"L": GOLD_L, "G": GOLD, "R": RUBY})
        t.sparkle(2, 8, True); t.sparkle(26, 4); t.p(1, 24, WHITE); t.p(26, 25, SPARK); t.p(20, -2, SPARK)
    return tiers(item_fountain, [t1, t2, t3, t4])


ITEM_TIERS = {
    "bowl": bowl_tiers, "box": box_tiers, "yarn": yarn_tiers, "cushion": cushion_tiers,
    "scratcher": scratcher_tiers, "cathouse": cathouse_tiers, "cattree": cattree_tiers, "counter": counter_tiers,
    "espresso": espresso_tiers, "hammock": hammock_tiers, "tunnel": tunnel_tiers, "telescope": telescope_tiers,
    "suite": suite_tiers, "spa": spa_tiers, "fountain": fountain_tiers,
}


# ---------------------------------------------------------------- mekân eşyaları (yenilenmiş sürümler)
# Her mekânda önceki mekânların eşyalarının o mekâna özgü sürümü (`<kök>_<mekân>`). Malzeme ve renk
# mekânın havasından: bahçe toprak/ahşap/yeşil, kafe porselen/kahve/krem, çatı bakır/kiremit/gece
# mavisi, otel gümüş/kadife bordo/altın.

def _img(w, h):
    im = Image.new("RGBA", (w, h)); return im, ImageDraw.Draw(im)


def _px(im, pts, c):
    for x, y in pts:
        if 0 <= x < im.width and 0 <= y < im.height:
            im.putpixel((x, y), c if len(c) == 4 else (*c, 255))


# --- bahçe
def item_bowl_bahce():  # Toprak Kase: pişmiş toprak, üstünde yaprak
    im, d = _img(14, 9)
    R(d, 1, 3, 12, 4, (190, 100, 60)); R(d, 0, 3, 14, 1, (215, 130, 85)); R(d, 2, 7, 10, 1, (150, 75, 45)); R(d, 3, 8, 8, 1, (120, 60, 38))
    R(d, 2, 5, 10, 1, (170, 88, 52))
    R(d, 3, 2, 8, 1, (150, 95, 45)); R(d, 4, 1, 6, 1, (150, 95, 45)); _px(im, [(5, 1), (8, 2)], (200, 140, 75))
    _px(im, [(9, 0), (10, 0), (11, 1), (10, 1)], (90, 170, 80)); _px(im, [(9, 1)], (60, 130, 60))
    return im


def item_box_bahce():  # Ahşap Sandık: tahta çıtalar
    im, d = _img(32, 20)
    R(d, 2, 4, 28, 16, (170, 120, 70))
    for y in (4, 9, 14):
        R(d, 2, y, 28, 4, (186, 136, 84)); R(d, 2, y, 28, 1, (210, 162, 108)); R(d, 2, y + 4, 28, 1, (120, 80, 45))
    for x in (2, 27):
        R(d, x, 3, 3, 17, (140, 96, 55)); R(d, x, 3, 1, 17, (165, 118, 70))
    d.line([(5, 18), (26, 5)], fill=(140, 96, 55)); d.line([(5, 17), (26, 4)], fill=(160, 112, 66))
    for x, y in ((3, 5), (28, 5), (3, 17), (28, 17)):
        _px(im, [(x, y)], (70, 70, 80))
    R(d, 6, 1, 4, 3, (90, 170, 80)); R(d, 21, 0, 5, 4, (110, 190, 95)); _px(im, [(23, 0), (8, 1)], (150, 220, 120))
    return im


def item_yarn_bahce():  # Çam Kozalağı
    return from_rows(
        ["...gg....", "..gGg....", "..bbb....", ".bBbBb...", ".BbBbB...", "bBbBbBb..", ".bBbBb...", ".BbBbB...", "..bBb.ss.", "...b..s.s", ".......s."],
        {"g": (70, 140, 70, 255), "G": (110, 180, 90, 255), "b": (130, 85, 45, 255), "B": (175, 120, 65, 255), "s": (110, 75, 40, 255)})


# --- kafe
def item_bowl_kafe():  # Porselen Kase: beyaz, mavi desen
    im, d = _img(14, 8)
    R(d, 1, 2, 12, 4, (245, 245, 250)); R(d, 0, 2, 14, 1, (255, 255, 255)); R(d, 2, 6, 10, 1, (210, 215, 230)); R(d, 4, 7, 6, 1, (90, 110, 170))
    for x in range(2, 12, 3):
        _px(im, [(x, 4), (x + 1, 3)], (60, 90, 170))
    R(d, 3, 1, 8, 1, (150, 95, 45)); R(d, 4, 0, 6, 1, (180, 120, 60))
    return im


def item_box_kafe():  # Kahve Çuvalı: çuval bezi, çekirdek baskısı
    im, d = _img(26, 20)
    d.polygon([(3, 6), (22, 6), (25, 19), (0, 19)], fill=(196, 160, 110))
    d.polygon([(5, 1), (20, 1), (22, 6), (3, 6)], fill=(180, 145, 98))
    R(d, 3, 6, 20, 1, (150, 115, 75)); R(d, 0, 19, 26, 1, (140, 105, 70))
    for x in range(2, 24, 3):
        R(d, x, 8, 1, 10, (180, 145, 98))
    d.ellipse([7, 9, 18, 17], outline=(110, 70, 45)); d.ellipse([10, 11, 15, 15], fill=(90, 55, 35))
    d.line([(12, 11), (13, 15)], fill=(196, 160, 110))  # damgada tek kahve çekirdeği
    R(d, 7, 0, 12, 2, (120, 80, 50)); _px(im, [(9, 0), (16, 0)], (150, 110, 70))
    return im


def item_yarn_kafe():  # Kurdeleli Yumak: krem yün + kırmızı kurdele
    return from_rows(
        ["..rr.rr....", "...rrr.....", "..cCrcC....", ".cCccrCc...", ".CccCcrcc..", ".cCccCcrc..", "..cCcCcc...", "...cccc.ccc", "........c.."],
        {"c": (225, 200, 160, 255), "C": (250, 235, 205, 255), "r": (210, 50, 60, 255)})


def item_cushion_kafe():  # Kadife Puf: yuvarlak, düğmeli
    im, d = _img(22, 14)
    d.ellipse([0, 4, 21, 13], fill=(40, 120, 120)); d.rectangle([0, 4, 21, 9], fill=(50, 140, 140))
    d.ellipse([0, 0, 21, 8], fill=(80, 175, 170)); d.ellipse([3, 1, 18, 6], fill=(110, 200, 190))
    for x in (6, 11, 16):
        _px(im, [(x, 4)], (30, 90, 90)); _px(im, [(x, 10)], (30, 90, 90))
    R(d, 2, 13, 18, 1, (30, 80, 80))
    return im


def item_scratcher_kafe():  # Halat Sütun: halat sarılı direk, ahşap tabla (oturulur)
    im, d = _img(16, 34)
    R(d, 0, 0, 16, 3, (150, 100, 60)); R(d, 0, 0, 16, 1, (185, 135, 85))
    R(d, 4, 3, 8, 27, (205, 175, 120))
    for y in range(3, 30, 2):
        R(d, 4, y, 8, 1, (170, 140, 90)); _px(im, [(5, y), (9, y)], (225, 200, 150))
    R(d, 1, 30, 14, 4, (150, 100, 60)); R(d, 1, 30, 14, 1, (185, 135, 85))
    R(d, 12, 8, 2, 2, (240, 230, 210)); _px(im, [(13, 10), (13, 11)], (200, 50, 60))
    return im


def item_cathouse_kafe():  # Kitaplık Yuvası: kitaplık, ortada kedi yuvası (oturulur)
    im, d = _img(32, 34)
    R(d, 0, 0, 32, 34, (120, 80, 55)); R(d, 0, 0, 32, 2, (150, 105, 70)); R(d, 2, 2, 28, 31, (90, 58, 40))
    for y in (11, 22):
        R(d, 0, y, 32, 2, (140, 96, 64))
    books = [(214, 84, 96), (90, 140, 200), (230, 190, 90), (100, 170, 110), (190, 120, 190)]
    x = 3
    for i, w in enumerate((3, 2, 3, 2, 3, 2, 3, 3, 2)):
        R(d, x, 4 + (i % 2), w, 7 - (i % 2), books[i % 5]); x += w + (1 if i == 4 else 0)
    x = 3
    for i, w in enumerate((2, 3, 3, 2)):
        R(d, x, 25 + (i % 2), w, 8 - (i % 2), books[(i + 2) % 5]); x += w
    d.ellipse([16, 13, 29, 23], fill=(60, 38, 28)); R(d, 16, 18, 14, 4, (60, 38, 28))
    R(d, 17, 19, 12, 3, (200, 80, 80)); R(d, 17, 19, 12, 1, (230, 120, 120))
    x = 19
    for i, w in enumerate((3, 2, 3)):
        R(d, x, 24 + (i % 2), w, 9 - (i % 2), books[(i + 3) % 5]); x += w + 1
    R(d, 4, 13, 9, 8, (250, 240, 220)); R(d, 5, 14, 7, 5, (130, 180, 220)); R(d, 7, 16, 3, 3, (90, 160, 90))
    return im


# --- çatı
def item_bowl_cati():  # Bakır Kase
    im, d = _img(14, 8)
    R(d, 1, 2, 12, 4, (190, 105, 55)); R(d, 0, 2, 14, 1, (230, 150, 90)); R(d, 2, 6, 10, 1, (140, 70, 35)); R(d, 4, 7, 6, 1, (110, 55, 28))
    R(d, 2, 3, 2, 2, (240, 180, 120)); R(d, 10, 3, 2, 3, (150, 80, 40))
    R(d, 3, 1, 8, 1, (150, 95, 45)); R(d, 4, 0, 6, 1, (180, 120, 60))
    return im


def item_box_cati():  # Çatı Sandığı: metal bantlı eski sandık
    im, d = _img(30, 20)
    R(d, 1, 7, 28, 13, (110, 70, 50)); d.ellipse([1, 0, 28, 13], fill=(130, 84, 58)); R(d, 1, 7, 28, 1, (80, 50, 36))
    R(d, 1, 19, 28, 1, (70, 44, 32))
    for x in (5, 23):
        R(d, x, 1, 2, 19, (120, 125, 135)); R(d, x, 1, 1, 19, (170, 175, 185))
    R(d, 13, 8, 4, 5, (200, 170, 90)); R(d, 14, 10, 2, 2, (60, 45, 30))
    return im


def item_yarn_cati():  # Uçurtma İpi: küçük uçurtma + makara
    im, d = _img(16, 16)
    d.polygon([(4, 0), (8, 4), (4, 9), (0, 4)], fill=(230, 90, 70)); d.polygon([(4, 0), (8, 4), (4, 4)], fill=(250, 200, 80))
    d.polygon([(0, 4), (4, 4), (4, 9)], fill=(90, 150, 220))
    _px(im, [(4, 10), (3, 11), (5, 12), (4, 13)], (240, 240, 240)); _px(im, [(2, 11), (6, 13)], (230, 90, 70))
    d.line([(5, 9), (12, 12)], fill=(240, 240, 240))
    R(d, 10, 10, 6, 6, (150, 105, 65)); R(d, 11, 11, 4, 4, (240, 240, 240)); R(d, 10, 12, 6, 1, (150, 105, 65))
    return im


def item_cushion_cati():  # Güneş Minderi: turuncu, güneş motifi
    im, d = _img(28, 11)
    d.ellipse([0, 0, 27, 10], fill=(220, 120, 50)); d.ellipse([3, 1, 24, 7], fill=(245, 170, 80))
    d.ellipse([10, 2, 17, 7], fill=(255, 225, 100))
    for x, y in ((8, 4), (19, 4), (13, 1), (11, 1), (16, 1)):
        _px(im, [(x, y)], (255, 210, 90))
    for x in (2, 25):
        R(d, x, 0, 1, 2, (180, 70, 40))
    return im


def item_scratcher_cati():  # Baca Tırmığı: tuğla baca, önünde tırmalama halısı (oturulur)
    im, d = _img(16, 32)
    R(d, 0, 0, 16, 4, (120, 120, 130)); R(d, 0, 0, 16, 1, (160, 160, 170))
    R(d, 1, 4, 14, 28, (170, 80, 60))
    for y in range(4, 32, 3):
        R(d, 1, y, 14, 1, (130, 60, 45))
        off = 0 if (y // 3) % 2 else 4
        for x in range(1 + off, 15, 7):
            _px(im, [(x, y + 1), (x, y + 2)], (130, 60, 45))
    R(d, 3, 14, 10, 14, (215, 190, 140))
    for y in range(15, 28, 2):
        R(d, 3, y, 10, 1, (185, 160, 110))
    return im


def item_cathouse_cati():  # Çatı Kulübesi: ahşap kulübe, oluklu sac çatı
    im, d = _img(34, 32)
    R(d, 3, 12, 28, 20, (150, 110, 75))
    for x in range(3, 31, 4):
        R(d, x, 12, 1, 20, (120, 85, 58))
    d.polygon([(0, 13), (6, 3), (28, 3), (34, 13)], fill=(140, 150, 165))
    for x in range(2, 33, 3):
        d.line([(x, 13), (x + (17 - x) // 5, 3)], fill=(110, 118, 132))
    R(d, 0, 12, 34, 2, (100, 108, 120))
    d.ellipse([11, 18, 22, 31], fill=(50, 35, 28)); R(d, 11, 25, 12, 7, (50, 35, 28))
    R(d, 24, 16, 5, 5, (255, 220, 130)); R(d, 26, 16, 1, 5, (120, 85, 58)); R(d, 24, 18, 5, 1, (120, 85, 58))
    _px(im, [(27, 0), (27, 1), (27, 2), (26, 1), (28, 1)], (250, 240, 200))
    return im


def item_cattree_cati():  # Anten Kulesi: metal kafes kule, platformlar (oturulur)
    im, d = _img(24, 48)
    for x in (8, 15):
        R(d, x, 2, 2, 44, (150, 155, 165)); R(d, x, 2, 1, 44, (190, 195, 205))
    for y in range(6, 44, 6):
        d.line([(9, y), (16, y + 6)], fill=(120, 125, 135)); d.line([(16, y), (9, y + 6)], fill=(120, 125, 135))
    for y, x, w in [(0, 2, 20), (20, 4, 16), (44, 0, 24)]:
        R(d, x, y, w, 4, (90, 100, 130)); R(d, x, y, w, 1, (140, 150, 180)); R(d, x, y + 3, w, 1, (60, 66, 90))
    _px(im, [(20, 21), (21, 21)], (240, 70, 70))
    return im


def item_counter_cati():  # Çatı Barı: ahşap bar, ip ışıklar, süt şişesi
    im, d = _img(36, 26)
    R(d, 0, 10, 36, 16, (120, 82, 55)); R(d, 0, 10, 36, 3, (160, 115, 78)); R(d, 0, 25, 36, 1, (80, 54, 36))
    for x in range(2, 36, 6):
        R(d, x, 14, 1, 11, (100, 66, 44))
    for x in (1, 34):
        R(d, x, 0, 1, 10, (90, 60, 40))
    for x in range(2, 34):
        y = 1 + int(3 * (1 - ((x - 18) / 16) ** 2))
        _px(im, [(x, y)], (60, 50, 40))
        if x % 4 == 0:
            _px(im, [(x, y + 1)], ((255, 220, 120), (255, 150, 150), (150, 220, 255))[(x // 4) % 3])
    R(d, 6, 5, 4, 5, (245, 245, 250)); R(d, 7, 4, 2, 1, (90, 140, 200))
    R(d, 24, 7, 4, 3, (250, 245, 235)); R(d, 28, 8, 1, 1, (250, 245, 235))
    return im


def item_espresso_cati():  # Termos + kapak fincanı
    im, d = _img(14, 22)
    R(d, 2, 3, 8, 19, (60, 110, 160)); R(d, 2, 3, 2, 19, (100, 150, 200)); R(d, 8, 3, 2, 19, (40, 80, 120))
    R(d, 3, 0, 6, 3, (150, 155, 165)); R(d, 3, 0, 6, 1, (200, 205, 215))
    R(d, 2, 9, 8, 2, (200, 205, 215)); R(d, 2, 20, 8, 2, (150, 155, 165))
    R(d, 10, 16, 4, 6, (150, 155, 165)); R(d, 10, 16, 4, 1, (90, 60, 40))
    _px(im, [(11, 14), (12, 13)], (255, 255, 255, 150))
    return im


# --- otel
def item_bowl_otel():  # Gümüş Kase: ayaklı
    im, d = _img(14, 10)
    R(d, 1, 2, 12, 4, (195, 200, 212)); R(d, 0, 2, 14, 1, (240, 242, 250)); R(d, 2, 6, 10, 1, (150, 155, 170))
    R(d, 2, 3, 3, 1, (250, 250, 255))
    R(d, 6, 7, 2, 2, (150, 155, 170)); R(d, 4, 9, 6, 1, (120, 125, 140))
    R(d, 3, 1, 8, 1, (150, 95, 45)); R(d, 4, 0, 6, 1, (180, 120, 60))
    return im


def item_box_otel():  # Hediye Kutusu
    im, d = _img(22, 20)
    R(d, 1, 7, 20, 13, (120, 40, 70)); R(d, 0, 5, 22, 4, (150, 55, 90)); R(d, 0, 5, 22, 1, (180, 90, 120))
    R(d, 9, 5, 4, 15, (240, 196, 70)); R(d, 9, 5, 1, 15, (255, 236, 150))
    d.polygon([(11, 5), (4, 0), (5, 4)], fill=(240, 196, 70)); d.polygon([(11, 5), (18, 0), (17, 4)], fill=(240, 196, 70))
    R(d, 10, 3, 2, 3, (170, 120, 40)); R(d, 1, 19, 20, 1, (90, 28, 52))
    return im


def item_yarn_otel():  # İpek Yumak: leylak, parlak
    return from_rows(
        ["...pppp....", "..pPWpPp...", ".pPWPPpPp..", ".pPPpPPpp..", ".ppPPpPPp..", "..ppPPpp...", "...pppp.ppp", "........p.."],
        {"p": (150, 110, 200, 255), "P": (195, 165, 235, 255), "W": (250, 245, 255, 255)})


def item_cushion_otel():  # Saten Yastık: bordo, altın püsküller
    im, d = _img(26, 12)
    d.ellipse([1, 1, 24, 11], fill=(120, 30, 50)); d.ellipse([3, 1, 22, 7], fill=(165, 50, 75)); d.ellipse([6, 2, 14, 4], fill=(210, 110, 130))
    for x, y in ((0, 2), (24, 2), (0, 9), (24, 9)):
        R(d, x, y, 2, 2, (240, 196, 70))
    R(d, 11, 5, 4, 3, (240, 196, 70))
    return im


def item_scratcher_otel():  # Mermer Sütun (oturulur)
    im, d = _img(16, 34)
    R(d, 0, 0, 16, 3, (235, 232, 225)); R(d, 0, 0, 16, 1, (255, 255, 250)); R(d, 1, 3, 14, 2, (200, 196, 190))
    R(d, 3, 5, 10, 25, (230, 228, 222))
    for x in (4, 7, 10):
        R(d, x, 5, 1, 25, (205, 202, 196))
    d.line([(5, 9), (8, 14), (6, 20)], fill=(180, 175, 190)); d.line([(10, 22), (11, 27)], fill=(180, 175, 190))
    R(d, 1, 30, 14, 2, (200, 196, 190)); R(d, 0, 32, 16, 2, (235, 232, 225))
    R(d, 3, 15, 10, 6, (215, 190, 140))
    for y in range(16, 21, 2):
        R(d, 3, y, 10, 1, (190, 165, 115))
    return im


def item_cathouse_otel():  # Köşk: kubbeli küçük saray
    im, d = _img(34, 36)
    R(d, 3, 16, 28, 20, (245, 235, 215)); R(d, 3, 16, 28, 2, (220, 205, 180))
    d.ellipse([7, 4, 26, 24], fill=(90, 150, 140)); R(d, 7, 14, 20, 4, (245, 235, 215))
    d.ellipse([11, 6, 20, 12], fill=(130, 190, 175))
    R(d, 16, 0, 2, 5, (240, 196, 70)); _px(im, [(16, 0), (17, 0)], (255, 236, 150))
    for x in (3, 28):
        R(d, x, 14, 3, 22, (230, 218, 195)); R(d, x - 1, 12, 5, 3, (90, 150, 140))
    d.ellipse([11, 22, 22, 36], fill=(70, 40, 50)); R(d, 11, 29, 12, 7, (70, 40, 50))
    d.arc([10, 21, 23, 35], 180, 360, fill=(240, 196, 70))
    R(d, 7, 21, 3, 5, (120, 180, 220)); R(d, 24, 21, 3, 5, (120, 180, 220))
    return im


def item_cattree_otel():  # Kristal Ağaç: altın gövde, kristal platformlar (oturulur)
    im, d = _img(26, 48)
    R(d, 11, 2, 4, 44, (220, 180, 80)); R(d, 11, 2, 1, 44, (250, 220, 130))
    for y in range(6, 44, 5):
        _px(im, [(13, y), (14, y + 1)], (180, 140, 50))
    for y, x, w in [(0, 3, 20), (20, 5, 16), (44, 1, 24)]:
        R(d, x, y, w, 4, (160, 210, 240)); R(d, x, y, w, 1, (230, 245, 255)); R(d, x, y + 3, w, 1, (100, 150, 200))
        for k in range(x + 2, x + w - 1, 4):
            _px(im, [(k, y + 1)], (255, 255, 255))
    for x, y in ((4, 10), (20, 30), (6, 34)):
        d.polygon([(x, y - 3), (x + 2, y), (x, y + 3), (x - 2, y)], fill=(180, 230, 255)); _px(im, [(x, y - 1)], (255, 255, 255))
    return im


def item_counter_otel():  # Resepsiyon: masa + zil + anahtarlık
    im, d = _img(40, 30)
    R(d, 0, 12, 40, 18, (110, 30, 50)); R(d, 0, 12, 40, 3, (240, 196, 70)); R(d, 0, 14, 40, 1, (170, 120, 40))
    for x in range(4, 40, 9):
        R(d, x, 17, 5, 10, (140, 45, 70)); R(d, x, 17, 5, 1, (170, 70, 95))
    R(d, 0, 29, 40, 1, (70, 18, 32))
    d.ellipse([6, 6, 13, 12], fill=(240, 196, 70)); R(d, 9, 5, 2, 2, (170, 120, 40)); R(d, 6, 11, 8, 1, (170, 120, 40))
    R(d, 24, 0, 13, 11, (120, 80, 55))
    for x in range(26, 36, 3):
        for y in (2, 6):
            _px(im, [(x, y)], (240, 196, 70)); _px(im, [(x, y + 1), (x, y + 2)], (200, 200, 210))
    return im


def item_espresso_otel():  # Çay Seti: tepsi, demlik, iki fincan
    im, d = _img(26, 18)
    R(d, 0, 15, 26, 3, (200, 205, 215)); R(d, 0, 15, 26, 1, (240, 242, 250))
    d.ellipse([5, 4, 17, 15], fill=(245, 245, 250)); R(d, 5, 9, 13, 6, (245, 245, 250)); R(d, 6, 9, 11, 1, (60, 90, 170))
    R(d, 10, 1, 3, 3, (240, 196, 70)); d.line([(17, 8), (21, 5)], fill=(245, 245, 250)); d.line([(17, 9), (21, 6)], fill=(220, 222, 235))
    d.arc([1, 6, 8, 12], 90, 270, fill=(220, 222, 235))
    for x in (19, 0):
        R(d, x, 11, 5, 4, (245, 245, 250)); R(d, x, 11, 5, 1, (160, 80, 50)); R(d, x, 13, 5, 1, (60, 90, 170))
    _px(im, [(20, 9), (21, 8), (1, 9), (2, 8)], (255, 255, 255, 150))
    return im


def item_hammock_otel():  # Kadife Salıncak: altın ayaklı bordo kadife
    im, d = _img(40, 26)
    for x in (0, 36):
        R(d, x, 2, 4, 24, (220, 180, 80)); R(d, x, 2, 1, 24, (250, 220, 130)); R(d, x + 3, 2, 1, 24, (170, 120, 40))
        R(d, x - 1, 0, 6, 3, (170, 120, 40)); R(d, x, 24, 4, 2, (140, 100, 30))
    for x in range(4, 36):
        t = (x - 4) / 31; sag = int(4 + 9 * (1 - (2 * t - 1) ** 2))
        R(d, x, 3 + sag, 1, 8, (130, 30, 55) if (x // 4) % 2 else (150, 40, 65))
        _px(im, [(x, 3 + sag)], (200, 90, 115)); _px(im, [(x, 10 + sag)], (240, 196, 70)); _px(im, [(x, 9 + sag)], (100, 22, 42))
    return im


def item_tunnel_otel():  # Kadife Tünel: bordo, altın halkalar
    im, d = _img(36, 18)
    d.rectangle([8, 1, 26, 17], fill=(140, 40, 65))
    for x in range(9, 26, 5):
        R(d, x, 1, 2, 16, (240, 196, 70)); R(d, x + 2, 1, 1, 16, (170, 60, 85))
    R(d, 8, 1, 19, 2, (180, 70, 95)); R(d, 8, 15, 19, 2, (100, 25, 45))
    d.ellipse([22, 0, 34, 17], fill=(100, 25, 45)); d.ellipse([25, 3, 33, 15], fill=(40, 10, 22)); d.ellipse([27, 5, 33, 12], fill=(20, 5, 12))
    d.ellipse([0, 3, 10, 17], fill=(120, 32, 55)); d.ellipse([2, 5, 8, 15], fill=(140, 40, 65))
    R(d, 4, 16, 26, 2, (70, 18, 32))
    return im


def item_telescope_otel():  # Pirinç Dürbün: ayaklı
    im, d = _img(22, 30)
    d.line([(11, 14), (3, 29)], fill=(170, 120, 40)); d.line([(11, 14), (19, 29)], fill=(170, 120, 40)); d.line([(11, 14), (11, 29)], fill=(200, 150, 60))
    for x in (1, 11):
        R(d, x, 2, 9, 10, (220, 180, 80)); R(d, x, 2, 9, 1, (255, 236, 150)); R(d, x, 11, 9, 1, (170, 120, 40))
        R(d, x + 1, 0, 7, 3, (70, 80, 120)); R(d, x + 3, 0, 3, 1, (160, 190, 255))
    R(d, 9, 5, 4, 4, (170, 120, 40))
    R(d, 2, 28, 3, 2, (140, 100, 30)); R(d, 17, 28, 3, 2, (140, 100, 30))
    return im


# --- ortak geliştirme görünümleri: 1 detay ışığı, 2 renkli kenar + fiyonk, 3 altın taban + mücevher, 4 taç + parıltı
def _edges(im):
    """Her sütunun en üst ve en alt dolu pikseli: {x: (üst, alt)}."""
    out = {}
    for x in range(im.width):
        ys = [y for y in range(im.height) if im.getpixel((x, y))[3]]
        if ys:
            out[x] = (ys[0], ys[-1])
    return out


def _lighten(c, k=50):
    return tuple(min(255, v + k) for v in c[:3])


def venue_tiers(base_fn, accent, seat=None):
    """Mekân eşyası kademeleri. accent: mekânın vurgu rengi. seat: oturulan eşyada üst yüzeyin x merkezi (taç oraya konmaz)."""
    base = base_fn()
    edges = _edges(base)
    w, h = base.size
    xs = sorted(edges)
    mid = (xs[0] + xs[-1]) // 2

    def t1(t):  # üst kenar ışığı + ortada vurgu noktaları
        for x, (top, _) in edges.items():
            t.p(x, top, _lighten(base.getpixel((x, top))))
        y = max(1, h // 2)
        for dx in (-2, 0, 2):
            if (mid + dx) in edges and edges[mid + dx][0] < y < edges[mid + dx][1]:
                t.p(mid + dx, y, accent)

    def t2(t):  # mekân renginde alt kenar + sol üstte fiyonk
        for x, (_, bot) in edges.items():
            t.p(x, bot, accent)
        bx = xs[0]
        top = edges[bx][0]
        t.rows(bx - 1, top - 1, ["a.a", ".a.", "a.a"], {"a": accent})

    def t3(t):  # altın alt kenar, altın köşeler, ortada yakut
        for x, (_, bot) in edges.items():
            t.p(x, bot, GOLD)
            if bot - 1 > edges[x][0]:
                t.p(x, bot - 1, GOLD_D)
        for x in (xs[0], xs[-1]):
            t.p(x, edges[x][1] - 2, GOLD_L)
        t.p(mid, edges[mid][1] - 1, RUBY)

    def t4(t):  # taç (oturulan eşyada yanda) + parıltılar
        if seat is None:
            t.crown(mid - 2, edges[mid][0] - 3, small=True)
        else:
            t.crown(xs[-1] - 4, h - 8, small=True)  # oturma yüzeyinin üstü boş kalsın: taç tabanda, sağda
        t.sparkle(xs[0] - 1, edges[xs[0]][0] + 1)
        t.sparkle(xs[-1] + 1, edges[xs[-1]][0] + 2)
        t.p(mid + 3, h - 2, SPARK)
    return tiers(base_fn, [t1, t2, t3, t4])


VENUE_ACCENT = {"bahce": (90, 170, 80), "kafe": (190, 120, 70), "cati": (90, 120, 200), "otel": (200, 60, 100)}
VENUE_ITEM_ART = {
    "bowl_bahce": item_bowl_bahce, "box_bahce": item_box_bahce, "yarn_bahce": item_yarn_bahce,
    "bowl_kafe": item_bowl_kafe, "box_kafe": item_box_kafe, "yarn_kafe": item_yarn_kafe,
    "cushion_kafe": item_cushion_kafe, "scratcher_kafe": item_scratcher_kafe, "cathouse_kafe": item_cathouse_kafe,
    "bowl_cati": item_bowl_cati, "box_cati": item_box_cati, "yarn_cati": item_yarn_cati,
    "cushion_cati": item_cushion_cati, "scratcher_cati": item_scratcher_cati, "cathouse_cati": item_cathouse_cati,
    "cattree_cati": item_cattree_cati, "counter_cati": item_counter_cati, "espresso_cati": item_espresso_cati,
    "bowl_otel": item_bowl_otel, "box_otel": item_box_otel, "yarn_otel": item_yarn_otel,
    "cushion_otel": item_cushion_otel, "scratcher_otel": item_scratcher_otel, "cathouse_otel": item_cathouse_otel,
    "cattree_otel": item_cattree_otel, "counter_otel": item_counter_otel, "espresso_otel": item_espresso_otel,
    "hammock_otel": item_hammock_otel, "tunnel_otel": item_tunnel_otel, "telescope_otel": item_telescope_otel,
}
# kedilerin oturduğu yeni eşyalar (layout.js PERCHES ve test_build_assets.py SEATS ile aynı)
VENUE_SEAT_ITEMS = {"scratcher_kafe", "cathouse_kafe", "scratcher_cati", "cattree_cati", "scratcher_otel", "cattree_otel"}
ITEM_ART.update(VENUE_ITEM_ART)
ITEM_TIERS.update({
    k: (lambda fn=fn, k=k: venue_tiers(fn, VENUE_ACCENT[k.split("_")[1]], seat=True if k in VENUE_SEAT_ITEMS else None))
    for k, fn in VENUE_ITEM_ART.items()
})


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


def venue_cati():
    """Çatı Katı: gece gökyüzü, uzakta şehir ışıkları, baca, kiremit çatı zemini."""
    im = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(im)
    sky(d, [(14, 12, 40), (20, 16, 52), (28, 22, 66), (38, 28, 80), (54, 36, 94), (76, 46, 104), (104, 60, 112), (140, 80, 118)], 8)
    random.seed(41)
    for _ in range(22):
        im.putpixel((random.randrange(W), random.randrange(0, 40)), (255, 244, 214, 255))
    d.ellipse([70, 6, 94, 30], fill=(252, 244, 214)); d.ellipse([74, 9, 90, 25], fill=(255, 252, 232))  # dolunay
    for cx, cy, r in [(79, 14, 3), (86, 20, 2), (80, 22, 2)]:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(228, 218, 186))
    glow = Image.new("RGBA", (W, H)); ImageDraw.Draw(glow).ellipse([58, 0, 106, 38], fill=(255, 240, 200, 22))
    im.alpha_composite(glow)
    R(d, 6, 22, 14, 1, (255, 255, 255)); R(d, 8, 21, 8, 1, (210, 200, 230))  # ince bulut
    # uzak şehir (iki katman)
    random.seed(43)
    for x0, w, h, c in [(0, 14, 22, (58, 42, 92)), (12, 10, 30, (58, 42, 92)), (30, 16, 18, (58, 42, 92)), (60, 12, 26, (58, 42, 92)), (74, 18, 20, (58, 42, 92)), (96, 16, 28, (58, 42, 92))]:
        R(d, x0, 70 - h, w, h, c)
    for x0, w, h in [(4, 18, 14), (24, 14, 22), (40, 20, 12), (66, 12, 18), (84, 14, 14), (100, 12, 20)]:
        R(d, x0, 74 - h, w, h, (40, 30, 70))
        for wy in range(74 - h + 2, 72, 4):
            for wx in range(x0 + 2, x0 + w - 2, 4):
                if random.random() < 0.4:
                    R(d, wx, wy, 2, 2, random.choice([(255, 214, 120), (255, 190, 100), (170, 220, 255)]))
    R(d, 106, 36, 1, 20, (40, 30, 70)); im.putpixel((106, 35), (255, 70, 70, 255))  # anten ışığı
    # baca (sol) ve su deposu (sağ)
    R(d, 8, 40, 22, 40, (126, 62, 56)); R(d, 8, 40, 22, 3, (96, 44, 42)); R(d, 5, 36, 28, 5, (150, 150, 160)); R(d, 5, 36, 28, 1, (190, 190, 200))
    for y in range(44, 80, 4):
        R(d, 8, y, 22, 1, (98, 46, 44))
        for x in range(8 + ((y // 4) % 2) * 4, 30, 8):
            R(d, x, y, 1, 4, (98, 46, 44))
    R(d, 26, 41, 4, 39, (96, 44, 42))
    R(d, 14, 22, 2, 14, (150, 150, 160)); R(d, 22, 26, 2, 10, (150, 150, 160))  # baca külahı
    for y in (22, 18, 14):
        R(d, 14 + (22 - y) // 3, y - 5, 5, 3, (190, 190, 214, ))
    # çatı kenarı duvarı (parapet)
    for y in range(66, 92):
        for x in range(W):
            row = (y - 66) // 4; off = (row % 2) * 4
            mortar = (y - 66) % 4 == 3 or (x + off) % 8 == 7
            im.putpixel((x, y), (78, 62, 96, 255) if mortar else ((104, 84, 124, 255) if (x // 8 + row) % 3 else (96, 78, 118, 255)))
    R(d, 0, 66, W, 3, (146, 128, 168)); R(d, 0, 66, W, 1, (180, 164, 200)); R(d, 0, 69, W, 1, (60, 48, 78))
    # ışık kablosu (girlandlar)
    pts = [(0, 52), (28, 62), (56, 52), (84, 62), (111, 52)]
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        for x in range(x1, x2):
            t = (x - x1) / (x2 - x1); y = int(y1 + 6 * (1 - (2 * t - 1) ** 2) * -1 + 10 * t * (1 - t) * 2.4)
            im.putpixel((x, y), (30, 24, 40, 255))
    for i, (bx, by) in enumerate([(14, 58), (28, 62), (42, 59), (70, 59), (84, 62), (98, 58)]):
        c = [(255, 214, 120), (255, 150, 160), (150, 220, 255)][i % 3]
        R(d, bx, by, 2, 3, c); im.putpixel((bx, by - 1), (30, 24, 40, 255))
        g2 = Image.new("RGBA", (W, H)); ImageDraw.Draw(g2).ellipse([bx - 4, by - 3, bx + 5, by + 6], fill=c + (40,)); im.alpha_composite(g2)
    # çatı zemini: kiremit
    for y in range(92, H):
        for x in range(W):
            row = (y - 92) // 6; off = (row % 2) * 6
            edge = (y - 92) % 6 == 5; side = (x + off) % 12 == 11
            k = min(26, (y - 92) // 6 * 2)
            if edge:
                c = (62 - k // 2, 36 - k // 3, 56 - k // 2)
            elif side:
                c = (92 - k // 2, 52 - k // 3, 70 - k // 2)
            else:
                c = (132 - k, 76 - k // 2, 88 - k) if (x // 12 + row) % 3 else (122 - k, 70 - k // 2, 82 - k)
            im.putpixel((x, y), c + (255,))
    R(d, 0, 92, W, 1, (190, 140, 150))
    # kiremit üstünde ay ışığı yansıması
    sh = Image.new("RGBA", (W, H)); ImageDraw.Draw(sh).polygon([(70, 93), (94, 93), (110, 150), (60, 150)], fill=(200, 210, 255, 22)); im.alpha_composite(sh)
    d.ellipse([44, 122, 64, 127], fill=(70, 64, 100))  # su birikintisi
    return im


def venue_otel():
    """Kedi Oteli: lobi, resepsiyon tezgâhı, halı, saksı bitkileri, avize."""
    im = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(im)
    for x in range(W):  # damask çizgili duvar kâğıdı
        R(d, x, 0, 1, 76, (116, 38, 58) if (x // 8) % 2 else (128, 44, 66))
    for y in range(4, 76, 8):
        for x in range(4, W, 8):
            im.putpixel((x, y), (168, 76, 96, 255)); im.putpixel((x, y + 1), (150, 62, 82, 255)); im.putpixel((x + 1, y), (150, 62, 82, 255))
    R(d, 0, 0, W, 3, (214, 170, 80)); R(d, 0, 3, W, 1, (150, 110, 46))  # kornişin altı
    # lambri (alt duvar panelleri)
    R(d, 0, 66, W, 26, (80, 50, 40)); R(d, 0, 66, W, 2, (214, 170, 80)); R(d, 0, 68, W, 1, (140, 100, 50))
    for x in range(3, W - 10, 18):
        R(d, x, 72, 14, 16, (98, 62, 48)); R(d, x, 72, 14, 1, (130, 86, 62)); R(d, x, 87, 14, 1, (62, 38, 30)); R(d, x + 13, 72, 1, 16, (62, 38, 30))
    # arka duvarda kemerli kapılar
    for x in (6, 84):
        R(d, x, 26, 20, 40, (70, 28, 40)); d.ellipse([x, 18, x + 19, 36], fill=(70, 28, 40))
        R(d, x + 2, 30, 16, 36, (236, 214, 160)); d.ellipse([x + 2, 21, x + 17, 36], fill=(236, 214, 160))
        R(d, x + 9, 20, 2, 46, (170, 130, 70)); R(d, x + 14, 44, 2, 2, (214, 170, 80))
        R(d, x - 1, 66, 22, 1, (214, 170, 80))
    # anahtar panosu
    R(d, 46, 14, 20, 24, (70, 44, 34)); R(d, 47, 15, 18, 22, (46, 28, 24))
    for r in range(3):
        for c in range(4):
            R(d, 49 + c * 4, 18 + r * 6, 1, 2, (214, 170, 80)); R(d, 48 + c * 4, 20 + r * 6, 3, 2, (240, 210, 120) if (r + c) % 2 else (200, 150, 70))
    d.ellipse([53, 2, 59, 8], fill=(214, 170, 80)); R(d, 55, 8, 2, 6, (214, 170, 80))
    # avize
    R(d, 55, 0, 2, 4, (150, 110, 46)); R(d, 52, 4, 8, 3, (240, 200, 110)); R(d, 40, 8, 32, 2, (240, 200, 110))
    d.arc([40, 6, 72, 22], 0, 180, fill=(214, 170, 80))
    for x in (41, 49, 56, 63, 70):
        R(d, x, 10, 1, 4, (214, 170, 80)); R(d, x - 1, 5, 3, 3, (255, 244, 190)); im.putpixel((x, 4), (255, 252, 230, 255))
        R(d, x - 1, 14, 3, 3, (226, 240, 255)); im.putpixel((x, 17), (190, 220, 255, 255))
    gl = Image.new("RGBA", (W, H)); ImageDraw.Draw(gl).ellipse([24, -6, 88, 38], fill=(255, 226, 150, 30)); im.alpha_composite(gl)
    # resepsiyon tezgâhı
    R(d, 30, 56, 52, 36, (96, 56, 38)); R(d, 28, 52, 56, 5, (230, 200, 130)); R(d, 28, 52, 56, 1, (255, 232, 170)); R(d, 28, 57, 56, 1, (150, 110, 50))
    for x in range(33, 80, 11):
        R(d, x, 61, 8, 26, (116, 70, 48)); R(d, x, 61, 8, 1, (150, 96, 66)); R(d, x + 7, 61, 1, 26, (70, 40, 28))
    R(d, 38, 48, 8, 4, (240, 210, 120)); d.ellipse([38, 46, 45, 50], fill=(240, 210, 120)); R(d, 41, 44, 2, 2, (200, 150, 70))  # zil
    R(d, 62, 44, 14, 8, (60, 56, 70)); R(d, 63, 45, 12, 5, (140, 200, 230)); R(d, 66, 52, 6, 1, (60, 56, 70))  # defter/ekran
    # saksı bitkileri
    for x, h in [(0, 16), (100, 18)]:
        R(d, x + 1, 80, 10, 12, (176, 100, 70)); R(d, x, 80, 12, 2, (206, 124, 86)); R(d, x + 1, 90, 10, 2, (130, 70, 50))
        for lx, ly, lw in [(-2, 62, 6), (2, 58, 6), (6, 62, 6), (0, 68, 5), (7, 68, 5)]:
            d.ellipse([x + lx, 80 - h + ly - 62, x + lx + lw + 3, 80 - h + ly - 56], fill=(62, 140, 78)); 
        R(d, x + 5, 70, 2, 10, (50, 110, 60))
    # mermer zemin + kırmızı halı
    for y in range(92, H):
        for x in range(W):
            k = min(26, (y - 92) // 8 * 2)
            tile = ((x // 14) + ((y - 92) // 9)) % 2
            seam = (x % 14 == 13) or ((y - 92) % 9 == 8)
            im.putpixel((x, y), (186 - k, 178 - k, 170 - k, 255) if seam else ((236 - k, 230 - k, 222 - k, 255) if tile else (222 - k, 214 - k, 206 - k, 255)))
    R(d, 0, 92, W, 1, (150, 140, 130))
    R(d, 10, 96, 92, 30, (150, 34, 54)); R(d, 10, 96, 92, 2, (214, 170, 80)); R(d, 10, 124, 92, 2, (214, 170, 80))
    R(d, 14, 100, 84, 22, (176, 48, 70)); R(d, 14, 100, 84, 1, (214, 170, 80)); R(d, 14, 121, 84, 1, (214, 170, 80))
    for x in range(20, 96, 12):
        d.polygon([(x, 111), (x + 3, 106), (x + 6, 111), (x + 3, 116)], fill=(214, 170, 80))
    return im


# ---------------------------------------------------------------- yoldan geçenler
PEOPLE_PACK = ROOT / "assets-src" / "walking-people"  # panhandler, "no restrictions" lisansı
PW, PH, PFRAMES = 64, 64, 8  # paket karesi; ayak y=63, yüz sağa bakar
PEOPLE_FPS = 5  # 8 karede iki adım, adım ~25 px: kare başına ~6 px; ¾ boyda ~4,5 px → sahnede PERSON_SPEED 22 px/sn
# (dosya, poşet/sepet taşıyor mu): sepetli kişiye dokununca kedilere mama atar
PEOPLE = [("01", False), ("02", False), ("03", False), ("04", False), ("05", False),
          ("06", False), ("07", False), ("08", False), ("09", False), ("010", True)]


# ---------------------------------------------------------------- köpekler
# Benvictus "Pixel Dogs" (ücretsiz, ticari kullanım serbest, atıf istiyor; yeniden dağıtım
# izni açık değil → ham paket ve derlenmiş köpekler gizli repoda, bkz. assets/LISANSLAR.md)
DOG_PACK = ROOT / "assets-src" / "pixel-dogs"
DW, DH, DFRAMES, DWALK_ROW = 64, 48, 8, 4  # paket karesi; ayak y=47, pakette sola bakar; 5. satır yürüyüş
DOG_FPS = 12  # yürürken yere basan ayak kare başına ~2,5 px geri kayar; ¾ boyda ~1,9 px → 22 px/sn
DOGS = ["00", "02", "04", "08", "12", "14", "16", "20"]  # kahve, turuncu, gri, kızıl, beyaz-kahve, koyu, gri-beyaz, açık kahve


def build_dogs():
    out = PUB / "dogs"; out.mkdir(parents=True, exist_ok=True)
    for i, name in enumerate(DOGS):
        sheet = Image.open(DOG_PACK / f"Dogs-Remastered-{name}.png").convert("RGBA")
        assert sheet.size == (DW * DFRAMES, DH * 9), (name, sheet.size)
        # paket sola bakar, oyun sağa bakan kare bekler: her kare kendi içinde aynalanır (sıra aynı kalır)
        strip_im = Image.new("RGBA", (DW * DFRAMES, DH))
        for k in range(DFRAMES):
            fr = sheet.crop((k * DW, DWALK_ROW * DH, (k + 1) * DW, (DWALK_ROW + 1) * DH))
            strip_im.paste(fr.transpose(Image.FLIP_LEFT_RIGHT), (k * DW, 0))
        strip_im.save(out / f"{i}.png")
    for old in out.glob("*.png"):
        if int(old.stem) >= len(DOGS):
            old.unlink()
    return {"frame": {"w": DW, "h": DH, "count": DFRAMES, "fps": DOG_FPS, "scale": 0.6}, "dogs": list(range(len(DOGS)))}


def build_people():
    out = PUB / "people"; out.mkdir(parents=True, exist_ok=True)
    meta = []
    for i, (name, bag) in enumerate(PEOPLE):
        sheet = Image.open(PEOPLE_PACK / f"{name}.png").convert("RGBA")
        assert sheet.size == (PW * PFRAMES, PH), (name, sheet.size)
        sheet.save(out / f"{i}.png")
        meta.append({"id": i, "bag": bag})
    for old in out.glob("*.png"):  # önceki çizimlerden kalan fazla kişi
        if int(old.stem) >= len(PEOPLE):
            old.unlink()
    # scale: sahnede ¾ boy (64 → 48 px, eski yayalar 44 px); tuval ekran çözünürlüğünde, piksel kaybı yok
    frame = {"w": PW, "h": PH, "count": PFRAMES, "fps": PEOPLE_FPS, "scale": 0.75}
    (ROOT / "src/data/people.json").write_text(json.dumps({"frame": frame, "people": meta, "dog": build_dogs()}, indent=1))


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


def fg_cati(im, d):
    # çatı kenarı: oluk + yürüme yolu (metal ızgara)
    for y in range(168, H):
        for x in range(W):
            n = (x * 5 + y * 11) % 19
            im.putpixel((x, y), (44, 38, 62, 255) if n else (50, 44, 70, 255))
    R(d, 0, 160, W, 8, (98, 84, 120)); R(d, 0, 160, W, 2, (150, 136, 172)); R(d, 0, 166, W, 2, (52, 44, 70))  # oluk
    for x in range(6, W, 22):
        R(d, x, 162, 1, 4, (70, 60, 92))
    R(d, 94, 142, 5, 20, (120, 110, 140)); R(d, 94, 142, 1, 20, (170, 160, 190)); R(d, 92, 140, 9, 3, (150, 140, 170))  # havalandırma borusu
    for y in range(180, H, 6):  # ızgara
        R(d, 0, y, W, 1, (62, 54, 84))
    for x in range(0, W, 8):
        R(d, x, 172, 1, H - 172, (58, 50, 78))
    d.ellipse([10, 214, 40, 221], fill=(70, 70, 112)); d.ellipse([14, 215, 36, 219], fill=(100, 100, 150))  # su birikintisi
    for cx, cy in [(78, 196), (50, 228)]:  # çiçek saksıları / çömlek
        R(d, cx, cy, 8, 6, (176, 96, 70)); R(d, cx - 1, cy, 10, 2, (206, 120, 86)); d.ellipse([cx - 1, cy - 6, cx + 8, cy + 1], fill=(70, 130, 90))
    R(d, 4, 150, 3, 18, (130, 120, 150)); R(d, 2, 150, 7, 2, (170, 160, 190))
    R(d, 4, 146, 3, 4, (255, 230, 150)); gl = Image.new("RGBA", (W, H)); ImageDraw.Draw(gl).polygon([(5, 150), (-12, 190), (22, 190)], fill=(255, 230, 150, 22)); im.alpha_composite(gl)


def fg_otel(im, d):
    # kırmızı koridor halısı + bekleme koltukları
    for y in range(168, H):
        for x in range(W):
            n = (x * 3 + y * 7) % 13
            im.putpixel((x, y), (136, 30, 50, 255) if n else (144, 34, 56, 255))
    R(d, 0, 166, W, 2, (214, 170, 80)); R(d, 0, 168, W, 1, (90, 22, 36))
    for x in range(0, W, 10):
        R(d, x, 230, 6, 2, (214, 170, 80))
    for x in range(8, W, 16):
        d.polygon([(x, 206), (x + 3, 202), (x + 6, 206), (x + 3, 210)], fill=(214, 170, 80))
    # sol koltuk
    R(d, 2, 176, 30, 16, (42, 60, 96)); R(d, 2, 176, 30, 2, (84, 108, 156)); R(d, 0, 186, 6, 18, (56, 80, 126)); R(d, 28, 186, 6, 18, (56, 80, 126))
    R(d, 6, 192, 22, 12, (70, 98, 150)); R(d, 6, 192, 22, 2, (104, 134, 188)); R(d, 4, 204, 3, 4, (214, 170, 80)); R(d, 27, 204, 3, 4, (214, 170, 80))
    for x in (12, 20):
        im.putpixel((x, 183), (214, 170, 80, 255))
    # sağ koltuk (kısa)
    R(d, 82, 214, 30, 14, (42, 60, 96)); R(d, 82, 214, 30, 2, (84, 108, 156)); R(d, 80, 222, 6, 16, (56, 80, 126)); R(d, 108, 222, 6, 16, (56, 80, 126))
    R(d, 86, 228, 22, 10, (70, 98, 150)); R(d, 86, 228, 22, 2, (104, 134, 188)); R(d, 84, 238, 3, 2, (214, 170, 80)); R(d, 107, 238, 3, 2, (214, 170, 80))
    # küçük yan masa + vazo
    R(d, 50, 186, 14, 2, (230, 200, 130)); R(d, 56, 188, 2, 12, (150, 110, 50)); R(d, 52, 199, 10, 1, (150, 110, 50))
    R(d, 54, 178, 6, 8, (140, 200, 230)); R(d, 55, 179, 1, 6, (210, 240, 255)); d.ellipse([52, 170, 62, 180], fill=(240, 130, 160)); R(d, 56, 172, 2, 2, (255, 230, 150))


FOREGROUND = {"sokak": fg_sokak, "bahce": fg_bahce, "kafe": fg_kafe, "cati": fg_cati, "otel": fg_otel}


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
    elif venue == "cati":
        for y in range(TOP):
            k = y / TOP
            R(d, 0, y, W, 1, (int(6 + 8 * k), int(6 + 6 * k), int(26 + 14 * k)))
        random.seed(47)
        for _ in range(46):
            c = random.choice([(255, 244, 214), (200, 210, 255), (255, 214, 200)])
            out.putpixel((random.randrange(W), random.randrange(TOP)), c + (255,))
        for sx, sy in [(20, 18), (96, 44), (50, 60)]:  # parlak yıldızlar
            R(d, sx, sy, 1, 1, (255, 255, 255)); R(d, sx - 1, sy, 3, 1, (200, 210, 255)); R(d, sx, sy - 1, 1, 3, (200, 210, 255))
        R(d, 32, 28, 3, 1, (255, 255, 255)); R(d, 33, 27, 1, 3, (255, 255, 255))
    elif venue == "otel":
        for x in range(W):
            R(d, x, 0, 1, TOP, (116, 38, 58) if (x // 8) % 2 else (128, 44, 66))
        for y in range(4, TOP, 8):
            for x in range(4, W, 8):
                out.putpixel((x, y), (168, 76, 96, 255)); out.putpixel((x, y + 1), (150, 62, 82, 255)); out.putpixel((x + 1, y), (150, 62, 82, 255))
        R(d, 0, 0, W, 8, (80, 50, 40)); R(d, 0, 8, W, 2, (214, 170, 80)); R(d, 0, 10, W, 1, (150, 110, 46))  # tavan kornişi
        R(d, 55, 0, 2, TOP, (150, 110, 46))  # avize zinciri
        for x in (14, 98):  # duvar lambaları
            R(d, x, 40, 3, 8, (214, 170, 80)); d.polygon([(x - 3, 40), (x + 1, 32), (x + 5, 40)], fill=(255, 238, 180))
            g = Image.new("RGBA", (W, TOP)); ImageDraw.Draw(g).ellipse([x - 12, 24, x + 14, 56], fill=(255, 226, 150, 30)); out.alpha_composite(g)
        R(d, 0, TOP - 4, W, 4, (96, 30, 48)); R(d, 0, TOP - 4, W, 1, (214, 170, 80))
    else:
        for x in range(W):
            R(d, x, 0, 1, TOP, (236, 206, 170) if (x // 6) % 2 else (228, 196, 160))
        R(d, 0, TOP - 6, W, 6, (200, 160, 120))
        R(d, 0, 0, W, 10, (170, 120, 85))
        for x in range(4, W, 22):
            R(d, x, 10, 4, TOP - 16, (190, 145, 105))
    out.alpha_composite(im, (0, TOP))
    return out


VENUE_ART = {"sokak": venue_sokak, "bahce": venue_bahce, "kafe": venue_kafe, "cati": venue_cati, "otel": venue_otel}

# Konumlar sahne pikselinde, alt-orta noktası (ayak / eşyanın tabanı). Çatı ve otelin kalabalık
# yerleşimi örtüşmeyi en aza indiren bir aramayla bulundu (eşya sahneden taşmaz, en çok %35 örtüşme).
# entry: yeni kedilerin yürüyerek geldiği duvar/çit üstünün yüksekliği.
# floor: eşya tabanının konabileceği bant (duvarın bittiği satırdan yolun başladığı satıra).
# zone: kedilerin dolaştığı alan; dükkân paneli açıkken de görünür kalacak şekilde ekranın üst yarısında.
VENUE_LAYOUT = {
    "sokak": {
        "entry": {"y": 66},
        "zone": {"minX": 10, "maxX": 100, "minY": 96, "maxY": 116},
        "floor": {"minY": 93, "maxY": 166},
        "itemSlots": {"box": {"x": 20, "y": 104}, "bowl": {"x": 60, "y": 112}, "yarn": {"x": 80, "y": 116}},
    },
    "bahce": {
        "entry": {"y": 56},
        "zone": {"minX": 10, "maxX": 100, "minY": 98, "maxY": 116},
        "floor": {"minY": 94, "maxY": 150},
        "itemSlots": {"cathouse": {"x": 20, "y": 106}, "cushion": {"x": 58, "y": 114}, "scratcher": {"x": 98, "y": 112},
                      "box_bahce": {"x": 74, "y": 94}, "bowl_bahce": {"x": 38, "y": 121}, "yarn_bahce": {"x": 80, "y": 121}},
    },
    "kafe": {
        "entry": {"y": 76},
        "zone": {"minX": 10, "maxX": 100, "minY": 96, "maxY": 116},
        "floor": {"minY": 92, "maxY": 166},
        "itemSlots": {"counter": {"x": 22, "y": 100}, "espresso": {"x": 62, "y": 108}, "cattree": {"x": 98, "y": 116},
                      "cathouse_kafe": {"x": 52, "y": 92}, "scratcher_kafe": {"x": 80, "y": 92}, "box_kafe": {"x": 13, "y": 120},
                      "cushion_kafe": {"x": 36, "y": 121}, "bowl_kafe": {"x": 58, "y": 122}, "yarn_kafe": {"x": 76, "y": 121}},
    },
    "cati": {
        "entry": {"y": 66},
        "zone": {"minX": 10, "maxX": 100, "minY": 96, "maxY": 116},
        "floor": {"minY": 93, "maxY": 152},
        "itemSlots": {"counter_cati": {"x": 18, "y": 93}, "cathouse_cati": {"x": 48, "y": 93}, "scratcher_cati": {"x": 72, "y": 93},
                      "cattree_cati": {"x": 100, "y": 93}, "espresso_cati": {"x": 53, "y": 109}, "hammock": {"x": 25, "y": 114},
                      "telescope": {"x": 91, "y": 118}, "tunnel": {"x": 64, "y": 123}, "bowl_cati": {"x": 89, "y": 128},
                      "box_cati": {"x": 15, "y": 129}, "cushion_cati": {"x": 42, "y": 129}, "yarn_cati": {"x": 104, "y": 129}},
    },
    "otel": {
        "entry": {"y": 76},
        "zone": {"minX": 10, "maxX": 100, "minY": 96, "maxY": 116},
        "floor": {"minY": 93, "maxY": 166},
        "itemSlots": {"cattree_otel": {"x": 13, "y": 93}, "counter_otel": {"x": 37, "y": 93}, "cathouse_otel": {"x": 63, "y": 93},
                      "scratcher_otel": {"x": 83, "y": 93}, "telescope_otel": {"x": 99, "y": 93}, "hammock_otel": {"x": 49, "y": 110},
                      "suite": {"x": 20, "y": 112}, "spa": {"x": 68, "y": 117}, "yarn_otel": {"x": 45, "y": 117},
                      "fountain": {"x": 90, "y": 120}, "bowl_otel": {"x": 62, "y": 127}, "tunnel_otel": {"x": 18, "y": 129},
                      "cushion_otel": {"x": 43, "y": 129}, "box_otel": {"x": 101, "y": 129}, "espresso_otel": {"x": 78, "y": 129}},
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
            "floor": {"minY": L["floor"]["minY"] + dy, "maxY": L["floor"]["maxY"] + dy},
            "focusY": (zone["minY"] + zone["maxY"]) / 2 - 6,
            "lane": {"y": L["zone"]["maxY"] + 70 + dy},
            "itemSlots": {k: {"x": p["x"], "y": p["y"] + dy} for k, p in L["itemSlots"].items()},
        }
    return out


# ---------------------------------------------------------------- arayüz (9-dilim çerçeveler, düğmeler, ikonlar)
# Çerçeveler CSS'te border-image ile 9 parçaya bölünür: köşeler aynen kalır, kenarlar ve orta uzar.
# Her çerçevenin köşesi UI_SLICE piksel; CSS bunları tam sayı katıyla (×2) büyütür.
OUT = (26, 19, 40)  # bütün arayüzün dış çizgisi
UI_SLICE = 3
BTN_DEPTH = 1  # düğmenin altındaki "yan yüz" kalınlığı; basınca bu kadar aşağı iner

# ad: (iç renk, üst/sol ışık, alt/sağ gölge, dış çizgi)
UI_FRAMES = {
    "panel": ((43, 35, 64), (74, 61, 107), (34, 27, 52), OUT),
    "row": ((74, 61, 107), (106, 88, 147), (58, 47, 85), OUT),
    "row-locked": ((53, 44, 77), (67, 57, 96), (43, 35, 64), OUT),
    "row-up": ((90, 74, 130), (125, 106, 171), (71, 57, 107), OUT),
    "card-gold": ((91, 69, 133), (255, 214, 102), (66, 50, 100), (184, 134, 42)),
    "card-won": ((74, 61, 107), (232, 194, 74), (58, 47, 85), (150, 110, 30)),
    "modal": ((58, 47, 85), (96, 80, 138), (43, 35, 64), OUT),
    "toast": ((255, 244, 230), (255, 255, 255), (226, 204, 180), OUT),
    "day": ((58, 47, 85), (80, 66, 116), (43, 35, 64), OUT),
    "day-done": ((52, 92, 70), (88, 150, 104), (38, 68, 52), OUT),
    "day-today": ((110, 86, 40), (255, 214, 102), (86, 64, 26), (255, 214, 102)),
    "tab-on": ((74, 61, 107), (106, 88, 147), (74, 61, 107), OUT),
    # nadirlik çerçeveleri (sepet açılış kartı): iç renk koyu, kenar nadirlik rengi
    "frame-yaygin": ((58, 52, 72), (222, 222, 232), (140, 138, 156), (96, 94, 112)),
    "frame-nadir": ((40, 62, 112), (190, 235, 255), (70, 150, 220), (108, 200, 255)),
    "frame-epik": ((66, 44, 106), (225, 175, 255), (150, 80, 215), (192, 112, 255)),
    "frame-efsane": ((92, 68, 30), (255, 236, 150), (210, 150, 44), (232, 176, 56)),
}
# ad: (yüz, ışık, yüz gölgesi, yan yüz)
UI_BUTTONS = {
    "btn": ((255, 138, 92), (255, 186, 146), (230, 112, 66), (170, 72, 38)),
    "btn-gold": ((255, 214, 102), (255, 240, 170), (232, 184, 64), (168, 120, 30)),
    "btn-off": ((91, 78, 122), (109, 96, 144), (81, 69, 112), (58, 49, 88)),
    "btn-purple": ((106, 88, 147), (138, 119, 181), (90, 74, 130), (62, 50, 98)),
    "btn-red": ((235, 70, 90), (255, 125, 140), (201, 51, 72), (130, 30, 46)),
}


def ui_box(w, h, fill, light, shade, outline):
    """Köşeleri iki basamak yuvarlatılmış, üst/sol ışıklı, alt/sağ gölgeli kutu."""
    im = Image.new("RGBA", (w, h))
    for y in range(h):
        for x in range(w):
            cx, cy = min(x, w - 1 - x), min(y, h - 1 - y)
            ring = min(cx, cy, cx + cy - 2)
            if ring < 0:
                continue
            if ring == 0:
                c = outline
            elif ring == 1:
                near = min((y, "t"), (x, "l"), (h - 1 - y, "b"), (w - 1 - x, "r"))[1]
                c = light if near in "tl" else shade
            else:
                c = fill
            im.putpixel((x, y), (*c, 255))
    return im


def ui_frame(name):
    fill, light, shade, outline = UI_FRAMES[name]
    return ui_box(2 * UI_SLICE + 2, 2 * UI_SLICE + 2, fill, light, shade, outline)


def ui_button(name, pressed):
    """Basılmamış: yüz üstte, altında yan yüz. Basılı: yüz BTN_DEPTH aşağıda, yan yüz görünmez."""
    face, light, shade, side = UI_BUTTONS[name]
    s = 2 * UI_SLICE + 2
    im = Image.new("RGBA", (s, s + BTN_DEPTH))
    if pressed:
        im.alpha_composite(ui_box(s, s, face, shade, light, OUT), (0, BTN_DEPTH))  # basılıyken ışık altta
    else:
        im.alpha_composite(ui_box(s, s + BTN_DEPTH, side, side, side, OUT))
        top = ui_box(s, s, face, light, shade, OUT)
        # yüzün alt çizgisi yan yüzle birleşsin: alt dış çizgiyi yan yüz rengine boya
        px = top.load()
        for x in range(s):
            if px[x, s - 1][3]:
                px[x, s - 1] = (*side, 255)
        im.alpha_composite(top)
    return im


UI_ICON_COLORS = {
    "o": (*OUT, 255),
    "H": (235, 70, 90, 255), "h": (255, 160, 170, 255),
    "P": (255, 214, 102, 255), "p": (255, 245, 190, 255),
    "Y": (255, 200, 60, 255), "y": (255, 240, 170, 255), "D": (190, 130, 30, 255),
    "s": (205, 196, 225, 255), "k": (90, 60, 20, 255),
    "B": (110, 180, 230, 255), "b": (200, 235, 255, 255),
    "G": (124, 207, 138, 255),
    "w": (255, 255, 255, 255),
    "Q": (255, 205, 60, 255), "q": (255, 245, 170, 255), "E": (200, 135, 30, 255),
    "W": (196, 140, 80, 255), "L": (226, 178, 110, 255), "M": (140, 92, 50, 255),
    "R": (235, 70, 90, 255), "r": (255, 125, 140, 255),
}
def outlined(rows):
    """Boş ('.') olup dolu bir pikselin dört komşusu olan her yere dış çizgi ('o') koyar."""
    h, w = len(rows), len(rows[0])
    full = lambda x, y: 0 <= x < w and 0 <= y < h and rows[y][x] != "."
    return ["".join(rows[y][x] if full(x, y) else
                    "o" if any(full(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) else "."
                    for x in range(w)) for y in range(h)]


UI_ICONS = {
    "heart": [
        ".oo.oo.",
        "oHhoHHo",
        "oHHHHHo",
        "oHHHHHo",
        ".oHHHo.",
        "..oHo..",
        "...o...",
    ],
    "paw": outlined([
        "...........",
        "...PP.PP...",
        "...Pp.Pp...",
        ".PP.....PP.",
        ".Pp.PPP.Pp.",
        "...PPpPP...",
        "...PPPPP...",
        "....PPP....",
        "...........",
    ]),
    "trophy": [
        "ooooooooo",
        "oYoyYYDoY",
        "oYoyYYDoY",
        ".oYyYYDo.",
        "..oYYDo..",
        "...oYo...",
        "...oDo...",
        "..oYYDo..",
        "..ooooo..",
    ],
    "lock": [
        "..ooo..",
        ".ossso.",
        ".os.so.",
        "ooooooo",
        "oPPPPPo",
        "oPPkPPo",
        "oPPkPPo",
        "ooooooo",
    ],
    "fish": [
        "...ooo....",
        ".ooBBBo.oo",
        "oBkBBBBoBo",
        "obBBBBBBBo",
        ".oobbbo.oo",
        "...ooo....",
    ],
    "star": [
        "....o....",
        "...oqo...",
        "...oQo...",
        "ooooQQooo",
        "oqQQQQQEo",
        ".ooQQQEoo",
        "..oQQQEo.",
        ".oQQoQQEo",
        ".ooo.ooo.",
    ],
    "basket": outlined([
        "....RR.RR..",
        "...RrRRrRR.",
        "...RRRRRRR.",
        ".LLLLRRLLLL",
        ".LWLWLWLWLL",
        ".WLWLWLWLWL",
        "..LWLWLWLW.",
        "..MMMMMMMM.",
    ]),
    "check": [
        ".....oo",
        "....oGo",
        "oo.oGo.",
        "oGoGo..",
        ".oGo...",
        "..o....",
    ],
}


# ---------------------------------------------------------------- Kedi Sepeti
BK = 32  # sepet karesi 32x32; modalda 4-6 kat büyür
BK_COL = {
    "L": (226, 178, 110), "W": (190, 134, 74), "M": (140, 92, 50), "I": (74, 42, 34),
    "R": (235, 70, 90), "r": (255, 125, 140), "d": (170, 40, 62),
}
CAT_ORANGE, CAT_DARK, CAT_PINK = (240, 150, 64), (200, 108, 40), (255, 170, 180)


def weave(x, y):
    """2x2 hücreli açık/koyu hasır; her satır çifti yarım hücre kayar."""
    return BK_COL["L"] if (x // 2 + y // 2) % 2 == 0 else BK_COL["W"]


def outline_all(im):
    """Şeffaf olup dolu bir piksele komşu her yere dış çizgi (OUT) koyar."""
    px = im.load(); w, h = im.size
    add = [(x, y) for y in range(h) for x in range(w) if px[x, y][3] == 0 and any(
        0 <= x + dx < w and 0 <= y + dy < h and px[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for x, y in add:
        px[x, y] = (*OUT, 255)


def basket_frame(kind):
    """Alçak oval hasır sepet: açık ağız, kulplu; içinden kedi kulakları (açıkken yüz + ışık) görünür."""
    im = Image.new("RGBA", (BK, BK)); d = ImageDraw.Draw(im)
    open_ = kind == "open"
    # kulp: ağız üzerinde kemer (2 piksel kalın, hasır renkleri sırayla)
    h = Image.new("RGBA", (BK, BK)); hd = ImageDraw.Draw(h)
    hd.ellipse([5, 6, 26, 28], outline=BK_COL["L"], width=2)
    for y in range(BK):
        for x in range(BK):
            if h.getpixel((x, y))[3] and y <= 17:
                im.putpixel((x, y), (*(BK_COL["L"] if (x + y) % 4 < 2 else BK_COL["W"]), 255))
    if open_:  # arkada ışık huzmeleri
        for x, y0, y1 in ((16, 3, 11), (12, 6, 11), (20, 6, 11), (8, 9, 12), (24, 9, 12)):
            R(d, x, y0, 1, y1 - y0 + 1, (255, 240, 170))
        R(d, 16, 3, 1, 3, (255, 255, 255))
    # gövde (yamuk, altı yuvarlak): önce siluet
    for y in range(17, 30):
        t = (y - 17) / 12
        x0, x1 = round(4 + t * 3), round(27 - t * 3)
        if y == 29: x0, x1 = x0 + 2, x1 - 2
        for x in range(x0, x1 + 1):
            im.putpixel((x, y), (*weave(x, y), 255))
    # ağız: dış çizgi, açık iç kenar halkası, koyu iç
    d.ellipse([3, 12, 28, 22], fill=OUT)
    d.ellipse([4, 13, 27, 21], fill=BK_COL["L"])
    d.ellipse([6, 14, 25, 20], fill=(255, 226, 140) if open_ else BK_COL["I"])
    # halkada hasır dokusu
    for y in range(13, 22):
        for x in range(4, 28):
            if im.getpixel((x, y)) == (*BK_COL["L"], 255) and (x + y) % 4 < 2:
                im.putpixel((x, y), (*BK_COL["W"], 255))
    # kedi: kafa (ağız içine kırpılır) + üçgen kulaklar; kapalıyken 2 piksel aşağıda (sadece kulaklar belirgin)
    dy = 0 if open_ else 2
    cat = Image.new("RGBA", (BK, BK)); cd = ImageDraw.Draw(cat)
    cd.ellipse([7, 14 + dy, 24, 23 + dy], fill=CAT_ORANGE)
    for ey, x0, x1 in ((10, 10, 10), (11, 10, 11), (12, 9, 12), (13, 9, 13), (14, 9, 14)):
        for mx in (False, True):
            xa, xb = (31 - x1, 31 - x0) if mx else (x0, x1)
            R(cd, xa, ey + dy, xb - xa + 1, 1, CAT_ORANGE)
    for mx in (False, True):  # kulak içi pembe
        for ey, xx in ((12, 11), (13, 11), (13, 12)):
            R(cd, 31 - xx if mx else xx, ey + dy, 1, 1, CAT_PINK)
    R(cd, 14, 15 + dy, 1, 2, CAT_DARK); R(cd, 16, 15 + dy, 1, 2, CAT_DARK); R(cd, 18, 15 + dy, 1, 2, CAT_DARK)  # alın çizgileri
    for y in range(BK):
        for x in range(BK):
            if cat.getpixel((x, y))[3] and y <= 20:
                im.putpixel((x, y), cat.getpixel((x, y)))
    if open_:
        for ex in (12, 18):
            R(d, ex, 17, 2, 2, (30, 20, 30)); R(d, ex, 17, 1, 1, (255, 255, 255))
        R(d, 15, 19, 2, 1, CAT_PINK)  # burun
        for sx, sy in ((4, 6), (27, 6), (2, 1), (29, 2)):
            R(d, sx, sy, 1, 1, (255, 255, 255))
    # ağız önü halkasını kafa üstüne geri çiz (ön kenar)
    front = Image.new("RGBA", (BK, BK)); fd = ImageDraw.Draw(front)
    fd.ellipse([3, 12, 28, 22], fill=OUT); fd.ellipse([4, 13, 27, 21], fill=BK_COL["L"]); fd.ellipse([6, 14, 25, 20], fill=(0, 0, 0, 0))
    for y in range(18, 23):
        for x in range(3, 29):
            q = front.getpixel((x, y))
            if q[3]:
                im.putpixel((x, y), (*OUT, 255) if q[:3] == OUT else (*(BK_COL["L"] if (x + y) % 4 >= 2 else BK_COL["W"]), 255))
    # küçük kırmızı fiyonk: sol ağız köşesi
    R(d, 3, 14, 3, 3, BK_COL["R"]); R(d, 8, 14, 3, 3, BK_COL["R"]); R(d, 6, 15, 2, 2, BK_COL["d"])
    R(d, 3, 14, 3, 1, BK_COL["r"]); R(d, 8, 14, 3, 1, BK_COL["r"])
    R(d, 5, 17, 1, 2, BK_COL["R"]); R(d, 8, 17, 1, 2, BK_COL["R"])
    outline_all(im)
    return im


def wobble(im, tilt, squash):
    """Alt sabit, üst yana eğik (satır başına kayma) + isteğe bağlı 1 piksel basık (taban aynı kalır)."""
    if squash:  # gövde ortasından bir satır at; üstü 1 aşağı iner
        top = im.crop((0, 0, BK, 24)); bot = im.crop((0, 25, BK, BK))
        im = Image.new("RGBA", (BK, BK)); im.paste(top, (0, 1)); im.paste(bot, (0, 25))
    out = Image.new("RGBA", (BK, BK))
    for y in range(BK):
        out.paste(im.crop((0, y, BK, y + 1)), (round(tilt * max(0, 31 - y) / 24), y))
    return out


def build_basket():
    out = PUB / "basket"; out.mkdir(parents=True, exist_ok=True)
    c = basket_frame("closed")
    # kapalı, sol (basık), sağ (basık), sol (az basık), açık: net sol-sağ-sol salınım
    frames = [c, wobble(c, -3, 1), wobble(c, 3, 1), wobble(c, -2, 0), basket_frame("open")]
    sheet = Image.new("RGBA", (BK * len(frames), BK))
    for i, f in enumerate(frames):
        sheet.alpha_composite(f, (i * BK, 0))
    sheet.save(out / "basket.png")


# Nadirlik patlamaları: CC0 "Free Pixel Effects" sayfaları ölçeksiz kopyalanır; kare bilgisi JSON'dan okunur.
FX_SRC = ROOT / "assets-src" / "free-pixel-effects"
FX_MAP = {
    "yaygin": "hit-sparks/hit-spark-white-32",
    "nadir": "magic/magic-ice-48",
    "epik": "magic/magic-arcane-48",
    "efsane": "magic/magic-holy-48",
    "gold-sparkle": "explosions/explosion-gold-48",
}


def build_fx():
    out = PUB / "fx"; out.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for name, rel in FX_MAP.items():
        meta = json.loads((FX_SRC / f"{rel}.json").read_text())
        shutil.copyfile(FX_SRC / f"{rel}.png", out / f"{name}.png")
        manifest[name] = {"file": f"{name}.png", "frameW": meta["frame_width"], "frameH": meta["frame_height"],
                          "frames": meta["frame_count"], "fps": meta["fps"]}
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1))


def build_ui():
    out = PUB / "ui"
    out.mkdir(parents=True, exist_ok=True)
    for name in UI_FRAMES:
        fr = ui_frame(name)
        if name == "frame-efsane":  # dört köşede parıltı pikseli
            [fr.putpixel(q, (255, 255, 255, 255)) for q in ((2, 2), (5, 2), (2, 5), (5, 5))]
        fr.save(out / f"{name}.png")
    for name in UI_BUTTONS:
        ui_button(name, False).save(out / f"{name}.png")
        ui_button(name, True).save(out / f"{name}-down.png")
    for name, rows in UI_ICONS.items():
        from_rows(rows, UI_ICON_COLORS).save(out / f"icon-{name}.png")
    return len(UI_FRAMES) + 2 * len(UI_BUTTONS) + len(UI_ICONS)


# ---------------------------------------------------------------- uygulama simgesi
# Şeftali zemin, arkada büyük pembe kalp, önde bize bakan sarman (miyav animasyonunun 5. karesi).
# 47×47 mantıksal piksel, tam sayı büyütmeyle: iOS simgesi 1024 (×22, ortası), web 180 ve 94.
# Lisanslı kediden türediği için çıktılar git'e girmez (favicon gibi gizli repoya gider).
APP_ICON = ROOT / "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
LAUNCH_SET = ROOT / "ios/App/App/Assets.xcassets/LaunchCat.imageset"
ICON_BIG_HEART = ["..HHH...HHH..", ".HHHHH.HHHHH.", "HHHHHHHHHHHHH", "HHHHHHHHHHHHH", "HHHHHHHHHHHHH", ".HHHHHHHHHHH.",
                  "..HHHHHHHHH..", "...HHHHHHH...", "....HHHHH....", ".....HHH.....", "......H......"]


def app_icon_canvas(background=True):
    L = 47
    c = Image.new("RGBA", (L, L))
    d = ImageDraw.Draw(c)
    bands = [(255, 214, 170), (255, 196, 150), (252, 178, 134), (246, 160, 120)]
    for y in range(L if background else 0):
        d.line([(0, y), (L, y)], fill=bands[min(3, y * 4 // L)])
    for col, (ox, oy) in [((214, 72, 96), (-1, 0)), ((214, 72, 96), (1, 0)), ((214, 72, 96), (0, -1)), ((214, 72, 96), (0, 1)), ((255, 120, 130), (0, 0))]:
        for j, row in enumerate(ICON_BIG_HEART):
            for i, ch in enumerate(row):
                if ch == "H":
                    c.putpixel((17 + i + ox, 6 + j + oy), col)
    if background:
        d.line([(7, 40), (40, 40)], fill=(214, 120, 96))
    meow = Image.open(PUB / "cats" / "sarman" / "meow.png").convert("RGBA")
    cat = meow.crop((4 * F, 0, 5 * F, F))
    cat = cat.crop(cat.getbbox())
    w, h = cat.size
    o = Image.new("RGBA", (w + 2, h + 2))
    for dx, dy in [(0, 1), (2, 1), (1, 0), (1, 2)]:
        o.paste(Image.new("RGBA", (w, h), (42, 26, 40, 255)), (dx, dy), cat.split()[3])
    o.alpha_composite(cat, (1, 1))
    c.alpha_composite(o, ((L - o.width) // 2 - 2, 40 - o.height))
    return c


def scaled_center(c, k, size):
    big = c.resize((c.width * k, c.height * k), Image.NEAREST)
    off = (big.width - size) // 2
    return big.crop((off, off, off + size, off + size)).convert("RGB")


def build_app_icon():
    c = app_icon_canvas()
    if APP_ICON.parent.exists():
        scaled_center(c, 22, 1024).save(APP_ICON)  # iOS: saydamlık yok, köşeleri sistem yuvarlar
    scaled_center(c, 4, 180).save(ROOT / "public" / "apple-touch-icon.png")
    scaled_center(c, 2, 94).save(ROOT / "public" / "favicon.png")
    # açılış: saydam kalp + sarman, koyu mor zeminde ortada 128×140 pt (32×35 piksel × 4)
    s = app_icon_canvas(background=False)
    s = s.crop(s.getbbox())
    s.resize((s.width * 8, s.height * 8), Image.NEAREST).save(ROOT / "public" / "splash.png")
    if LAUNCH_SET.parent.exists():
        LAUNCH_SET.mkdir(exist_ok=True)
        for k in (1, 2, 3):
            s.resize((s.width * 4 * k, s.height * 4 * k), Image.NEAREST).save(LAUNCH_SET / f"launch@{k}x.png")


def main():
    breeds = build_cats()
    ui = build_ui()
    build_basket()
    build_fx()
    build_people()
    (PUB / "items").mkdir(parents=True, exist_ok=True)
    for name, fn in ITEM_ART.items():
        fn().save(PUB / "items" / f"{name}.png")
        for n, im in enumerate(ITEM_TIERS[name](), 1):
            im.save(PUB / "items" / f"{name}-t{n}.png")
    (PUB / "venues").mkdir(parents=True, exist_ok=True)
    for name, fn in VENUE_ART.items():
        art = fn(); FOREGROUND[name](art, ImageDraw.Draw(art))
        extend_top(art, name).save(PUB / "venues" / f"{name}.png")
    build_app_icon()
    (ROOT / "src/data/venues.json").write_text(json.dumps(shift_layout(VENUE_LAYOUT, TOP), indent=1))
    print(f"üretildi: {len(breeds)} kedi, {ui} arayüz parçası, {len(ITEM_ART)} eşya, {len(VENUE_ART)} mekân")


if __name__ == "__main__":
    main()
