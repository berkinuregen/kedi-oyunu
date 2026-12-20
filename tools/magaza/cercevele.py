"""Ham mağaza görüntülerini başlıklı App Store karelerine çevirir.
Kullanım (proje kökünden): python3 -I tools/magaza/cercevele.py
Girdi: tools/magaza/ham/<dil>-<sahne>.png (1320×2868), çıktı: tools/magaza/cikti/<dil>/<sahne>.png
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = Path(__file__).resolve().parent
W, H = 1320, 2868
FONT = str(HERE / 'Jersey15-Regular.ttf')
BG_TOP, BG_BOT = (58, 47, 85), (26, 19, 40)      # --panel → --out
TEXT, ACCENT, OUT = (255, 244, 230), (255, 138, 92), (26, 19, 40)

BASLIK = {
    '1-sokak':  {'en': ('Tap the cats,', 'hear them purr'),        'tr': ('Kedilere dokun,', 'mırlasınlar')},
    '2-bahce':  {'en': ('Cozy items', 'purr for you'),              'tr': ('Eşyalar senin', 'yerine mırlar')},
    '3-kafe':   {'en': ('From the street', 'to a cat café'),        'tr': ('Sokaktan', 'kedi kafeye')},
    '4-cati':   {'en': ('Moonlit', 'rooftop nights'),               'tr': ('Ay ışığında', 'çatı katı')},
    '5-otel':   {'en': ('Build a luxury', 'cat hotel'),             'tr': ('Lüks bir', 'kedi oteli kur')},
    '6-album':  {'en': ('Open baskets,', 'collect 17 cats'),        'tr': ('Sepet aç,', '17 kediyi topla')},
    '7-zindan': {'en': ('Train your cat', 'for the dungeon'),       'tr': ('Kedini eğit,', 'zindana gönder')},
}

def gradient():
    img = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOT)))
    return img

def text_outlined(d, xy, s, font, fill, o=6):
    x, y = xy
    for dx in range(-o, o + 1, 3):
        for dy in range(-o, o + 1, 3):
            d.text((x + dx, y + dy), s, font=font, fill=OUT, anchor='mt')
    d.text((x, y), s, font=font, fill=fill, anchor='mt')

def frame(src, lines):
    img = gradient()
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT, 168)
    text_outlined(d, (W // 2, 150), lines[0], font, TEXT)
    text_outlined(d, (W // 2, 320), lines[1], font, ACCENT)
    # oyun görüntüsü: küçültülmüş, yuvarlak köşeli, gölgeli
    shot = Image.open(src).convert('RGB')
    sw = 1080
    sh = round(shot.height * sw / shot.width)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    r = 72
    mask = Image.new('L', (sw, sh), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw - 1, sh - 1], r, fill=255)
    x, y = (W - sw) // 2, 560
    shadow = Image.new('L', (W, H), 0)
    ImageDraw.Draw(shadow).rounded_rectangle([x - 4, y + 24, x + sw + 4, y + sh + 40], r, fill=150)
    img.paste((0, 0, 0), (0, 0), shadow.filter(ImageFilter.GaussianBlur(30)))
    bezel = 14
    ImageDraw.Draw(img).rounded_rectangle([x - bezel, y - bezel, x + sw + bezel, y + sh + bezel], r + bezel, fill=OUT)
    img.paste(shot, (x, y), mask)
    return img

def main():
    for src in sorted((HERE / 'ham').glob('*.png')):
        lang, scene = src.stem.split('-', 1)
        if scene not in BASLIK:
            continue
        out = HERE / 'cikti' / lang / f'{scene}.png'
        out.parent.mkdir(parents=True, exist_ok=True)
        frame(src, BASLIK[scene][lang]).save(out, optimize=True)
        print(out.relative_to(HERE))

if __name__ == '__main__':
    main()
