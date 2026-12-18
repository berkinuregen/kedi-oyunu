"""Bahçe arka planındaki çiçek tarhı: çiçekler eşit aralıklı ve aynı boyda dizili durmasın diye
tarhın içi temizlenip farklı boy, aralık ve biçimde çiçeklerle yeniden çizilir (sabit tohum, tekrar çalıştırılabilir).
Çalıştır: python3 scripts/garden-bed.py"""
import random
from pathlib import Path
from PIL import Image

P = Path(__file__).resolve().parent.parent / 'public/assets/venues/bahce.png'
im = Image.open(P).convert('RGBA')
px = im.load()
W = im.width
SOIL, SOIL_D, SOIL_L = (120, 80, 50, 255), (104, 68, 42, 255), (134, 92, 60, 255)
STEM, LEAF, LEAF_D = (70, 130, 60, 255), (90, 160, 70, 255), (58, 110, 52, 255)
TOP, BOT = 232, 245  # toprağın iç satırları (üst/alt kenar tahtası 230–231 ve 246–247)
COLORS = [(240, 90, 110), (250, 200, 70), (250, 150, 70), (245, 245, 235), (180, 120, 230), (240, 120, 180)]
rnd = random.Random(7)

for y in range(TOP, BOT + 1):  # toprak + biraz doku
    for x in range(W):
        r = rnd.random()
        px[x, y] = SOIL_D if r < 0.10 else SOIL_L if r < 0.16 else SOIL

def put(x, y, c):
    if 0 <= x < W and 0 <= y < im.height:
        px[x, y] = c if len(c) == 4 else (*c, 255)

def tuft(x, base):  # alçak yaprak öbeği
    for dx, h in ((-1, 2), (0, 3), (1, 2), (2, 1)):
        for k in range(h):
            put(x + dx, base - k, LEAF if (dx + k) % 2 else LEAF_D)

def flower(x, base, h, color, kind):
    for k in range(h):
        put(x, base - k, STEM)
    if h > 4:  # bir iki yaprak
        side = rnd.choice((-1, 1))
        put(x + side, base - rnd.randint(1, h - 3), LEAF)
        if rnd.random() < 0.5:
            put(x - side, base - rnd.randint(1, h - 3), LEAF_D)
    top = base - h
    hi = tuple(min(255, v + 30) for v in color)
    if kind == 'arti':  # artı biçimli, ortası sarı
        for dx, dy in ((0, -1), (-1, 0), (1, 0), (0, 1)):
            put(x + dx, top + dy, color)
        put(x, top, (250, 240, 150))
    elif kind == 'lale':  # lale: 2 geniş, 3 boy, üstü çentikli
        for dy in range(3):
            put(x, top - dy, color)
            if dy < 2:
                put(x + 1, top - dy, color)
        put(x - 1, top - 1, color); put(x - 1, top - 2, hi)
    else:  # küçük tomurcuk
        put(x, top, color); put(x + 1, top, hi); put(x, top - 1, hi)

# aralıklar düzensiz: öbekler halinde, bazen boşluk
x = rnd.randint(1, 3)
items = []
while x < W - 1:
    if rnd.random() < 0.25:
        items.append(('tuft', x, BOT - rnd.randint(0, 2)))
        x += rnd.randint(3, 5)
        continue
    base = BOT - rnd.randint(0, 3)
    h = rnd.choice((4, 5, 6, 7, 8, 9, 10, 11))
    items.append(('f', x, base, h, rnd.choice(COLORS), rnd.choices(('arti', 'lale', 'tomurcuk'), (5, 3, 2))[0]))
    x += rnd.choice((2, 3, 3, 4, 5, 6, 8))
for it in sorted(items, key=lambda i: i[2]):  # arkadakiler önce
    if it[0] == 'tuft':
        tuft(it[1], it[2])
    else:
        flower(*it[1:])
im.save(P)
print('ok', len(items))
