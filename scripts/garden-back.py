"""Bahçe arka planı: çitin arkası (gökyüzü devamı + uzak çalılık) ve çitin arkasındaki ağaç yeniden çizilir.
Eskiden çit araları saydamdı (sahnede karartı) ve ağaç çitin önünde, kenarı kesik duruyordu.
Çit deseni soldaki temiz çitten (7 piksel aralıklı) alınır; tekrar çalıştırılabilir.
Çalıştır: python3 scripts/garden-back.py"""
import math
import random
from pathlib import Path
from PIL import Image

P = Path(__file__).resolve().parent.parent / 'public/assets/venues/bahce.png'
im = Image.open(P).convert('RGBA')
px = im.load()
W = im.width
FENCE = {(222, 196, 150, 255), (190, 160, 115, 255)}
F_TOP, F_BOT = 133, 173  # çit satırları
TREE_X0 = 62  # eski ağacın kapladığı sütunlar buradan sağa
rnd = random.Random(11)

# 1) çit şablonu: soldaki ilk 7 sütun (ağaçtan uzak, bozulmamış)
tpl = {(x, y): px[x, y] for x in range(7) for y in range(F_TOP, F_BOT + 1) if px[x, y] in FENCE}

# 2) ağaç bölgesindeki gökyüzünü bant rengiyle yeniden boya (bulutlara dokunmadan)
for y in range(90, F_TOP):
    band = px[60, y]
    for x in range(TREE_X0, W):
        px[x, y] = band

# 3) çitin arkası: gökyüzünün en açık bandı + inişli çıkışlı uzak çalılık
SKY = (185, 224, 244, 255)
H1, H2, H3 = (66, 128, 70, 255), (56, 112, 62, 255), (80, 146, 78, 255)
tops = []
for x in range(W):
    tops.append(int(146 + 2.2 * math.sin(x * 0.45) + 1.6 * math.sin(x * 0.17 + 1.3) + rnd.random()))
for x in range(W):
    for y in range(F_TOP, F_BOT + 1):
        if y < tops[x]:
            px[x, y] = SKY
        else:
            r = rnd.random()
            px[x, y] = H3 if y == tops[x] else H2 if r < 0.22 else H1

# 4) ağaç (çitin arkasında): kesik olmayan, öbek öbek taç + daralan gövde ve dallar
CX = 90
TRUNK, TRUNK_D, TRUNK_L = (112, 76, 46, 255), (88, 58, 36, 255), (136, 96, 60, 255)
for y in range(112, F_BOT + 1):
    w = 2 if y < 140 else 3
    for dx in range(-w, w + 1):
        px[CX + dx, y] = TRUNK_D if dx == w else TRUNK_L if dx == -w else TRUNK
for k in range(9):  # dallar
    px[CX - 2 - k, 128 - k] = TRUNK; px[CX - 2 - k, 129 - k] = TRUNK_D
    if k < 7:
        px[CX + 2 + k, 124 - k] = TRUNK; px[CX + 2 + k, 125 - k] = TRUNK_D

BLOBS = [(90, 108, 12), (78, 116, 9), (101, 115, 8), (84, 100, 8), (97, 101, 8), (71, 121, 6), (90, 121, 8)]
def inside(x, y):
    return any((x - cx) ** 2 + (y - cy) ** 2 <= r * r for cx, cy, r in BLOBS)
OUT, DARK, MID, LIGHT, HI = (44, 92, 48, 255), (58, 116, 58, 255), (76, 146, 70, 255), (98, 170, 84, 255), (126, 190, 98, 255)
for y in range(85, 132):
    for x in range(60, W):
        if not inside(x, y):
            continue
        edge = not all(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        if edge:
            px[x, y] = OUT
            continue
        # ışık sol üstten: her öbeğin sol üstü açık, sağ altı koyu
        cx, cy, r = min(BLOBS, key=lambda b: ((x - b[0]) ** 2 + (y - b[1]) ** 2) / b[2] ** 2)
        d = ((x - cx) + (y - cy)) / r
        c = HI if d < -0.9 else LIGHT if d < -0.3 else MID if d < 0.45 else DARK
        if rnd.random() < 0.08:
            c = DARK if c in (MID, LIGHT) else MID
        px[x, y] = c
for fx, fy in ((82, 106), (95, 111), (76, 118), (101, 104), (88, 117)):  # birkaç elma
    if inside(fx, fy):
        px[fx, fy] = (214, 62, 62, 255); px[fx + 1, fy] = (236, 96, 88, 255)

# 5) çit en önde: şablon 7 piksel aralıkla döşenir
for x in range(W):
    for y in range(F_TOP, F_BOT + 1):
        c = tpl.get((x % 7, y))
        if c:
            px[x, y] = c
im.save(P)
print('ok')
