"""Paylaşım kartı görseli (WhatsApp/Twitter önizlemesi) üretir.

1200×630 (Open Graph önerilen boyut). Sahne 200×105 mantıksal pikselde
kurulur ve 6 kat büyütülür; böylece piksel sanat keskin kalır.
Çalıştır: python3 -I tools/build_og.py  →  public/og.png
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
W, H, S = 200, 105, 6


def frame(breed, anim, i=0):
    sheet = Image.open(PUB / "assets/cats" / breed / f"{anim}.png").convert("RGBA")
    fh = sheet.height
    return sheet.crop((i * fh, 0, (i + 1) * fh, fh))


def build():
    # Arka plan: bahçe + aynası yan yana → iki kenarda ağaç, ortası açık.
    bahce = Image.open(PUB / "assets/venues/bahce.png").convert("RGBA")
    band = bahce.crop((0, 112, 112, 112 + H))
    bg = Image.new("RGBA", (224, H))
    bg.paste(ImageOps.mirror(band), (0, 0))
    bg.paste(band, (112, 0))
    canvas = bg.crop((12, 0, 12 + W, H))

    # Çimenin üstünde dizilen kediler (ayak hizası y=98).
    cats = [
        ("tekir", "sit", 0, 18, False),
        ("sarman", "idle", 2, 48, False),
        ("siyah", "lay", 0, 80, False),
        ("altin", "sit", 0, 112, True),
        ("beyaz", "meow", 1, 140, True),
        ("kizil", "idle", 4, 170, True),
    ]
    for breed, anim, i, x, flip in cats:
        f = frame(breed, anim, i)
        if flip:
            f = ImageOps.mirror(f)
        canvas.alpha_composite(f, (x - f.width // 2, 98 - f.height + 8))

    out = canvas.resize((W * S, H * S), Image.NEAREST)

    # Başlık: piksel yazı tipi, koyu dış çizgi + gölge.
    d = ImageDraw.Draw(out)
    font = ImageFont.truetype(str(PUB / "fonts/Jersey15-Regular.ttf"), 150)
    sub = ImageFont.truetype(str(PUB / "fonts/Jersey15-Regular.ttf"), 60)
    title, tagline = "Kedi Oyunu", "Kedileri sev, mırlama topla!"
    tw = d.textlength(title, font=font)
    x, y = (W * S - tw) / 2, 40
    d.text((x + 8, y + 10), title, font=font, fill=(43, 35, 64))
    d.text((x, y), title, font=font, fill=(255, 241, 214),
           stroke_width=8, stroke_fill=(43, 35, 64))
    sw = d.textlength(tagline, font=sub)
    d.text(((W * S - sw) / 2, y + 160), tagline, font=sub, fill=(255, 170, 120),
           stroke_width=6, stroke_fill=(43, 35, 64))

    out.convert("RGB").save(PUB / "og.png", optimize=True)
    print("public/og.png", out.size)


if __name__ == "__main__":
    build()
