"""Zindan çizimleri: Kenney 'Tiny Creatures' (CC0) karelerinden düşmanlar + kodla çizilen bölüm arka planları.
Çalıştır: python3 scripts/dungeon-art.py  → public/assets/dungeon/"""
import random
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets-src/kenney-tiny-creatures'
OUT = ROOT / 'public/assets/dungeon'
OUT.mkdir(parents=True, exist_ok=True)

# düşman → (kare1, kare2): iki kare arasında gidip gelir (yatay şerit, 16×16 kareler)
ENEMIES = {'fare': ('0143', '0143'), 'yarasa': ('0139', '0140'), 'kuzgun': ('0137', '0138'), 'kopek': ('0024', '0025')}
for name, (a, b) in ENEMIES.items():
    strip = Image.new('RGBA', (32, 16))
    for i, t in enumerate((a, b)):
        tile = Image.open(SRC / f'tile_{t}.png').convert('RGBA')
        # paketteki karelerin zemini opak siyah: şeffaf yap (çizimlerin kendi kenarı koyu kahve, siyah değil)
        tile.putdata([(0, 0, 0, 0) if p[:3] == (0, 0, 0) else p for p in tile.getdata()])
        strip.paste(tile, (16 * i, 0))
    strip.save(OUT / f'{name}.png')

# bölüm arka planları: üstte tuğla duvar, altta taş zemin (112×200, piksel ölçekli gösterilir)
ZONES = {
    'bodrum': ((74, 52, 38), (52, 36, 27), (40, 30, 24)),
    'kanal': ((52, 70, 62), (36, 50, 45), (30, 52, 58)),
    'cati': ((92, 66, 44), (66, 46, 31), (58, 40, 28)),
    'arka': ((60, 74, 48), (42, 54, 34), (46, 40, 30)),
    'kulube': ((90, 48, 40), (64, 34, 28), (44, 30, 26)),
}
W, H, WALL = 112, 200, 130
for zone, (brick, mortar, floor) in ZONES.items():
    rnd = random.Random(zone)
    im = Image.new('RGB', (W, H), mortar)
    px = im.load()
    for row in range(0, WALL, 8):
        off = 0 if (row // 8) % 2 == 0 else 8
        for col in range(-off, W, 16):
            shade = rnd.randint(-10, 10)
            c = tuple(max(0, min(255, v + shade)) for v in brick)
            for y in range(row + 1, min(row + 8, WALL)):
                for x in range(max(0, col + 1), min(W, col + 16)):
                    px[x, y] = c
    for y in range(WALL, H):  # zemin: koyu taş levhalar
        for x in range(W):
            edge = (y - WALL) % 14 == 0 or (x + (8 if ((y - WALL) // 14) % 2 else 0)) % 24 == 0
            d = -14 if edge else rnd.randint(-4, 4)
            px[x, y] = tuple(max(0, v + d) for v in floor)
    for x in range(W):  # duvar dibi gölgesi
        for k, y in enumerate(range(WALL - 6, WALL)):
            r, g, b = px[x, y]
            f = 1 - 0.08 * (k + 1)
            px[x, y] = (int(r * f), int(g * f), int(b * f))
    im.save(OUT / f'bg-{zone}.png')

# eşya simgeleri (16×16, elle çizildi): tasma, pençelik, zil — nadirlik rengi arayüzde çerçeveyle verilir
ICONS = {
    'tasma': ("................",
              "................",
              "....kkkkkkkk....",
              "..kkrrrrrrrrkk..",
              ".krrRRRRRRRRrrk.",
              ".krRkkkkkkkkRrk.",
              "krRk........kRrk",
              "krRk........kRrk",
              "krRk........kRrk",
              ".krRkkk..kkkRrk.",
              ".krrRRRkkRRRrrk.",
              "..kkrrkyykrrkk..",
              "....kk.kyyk.k...",
              ".......kyyk.....",
              "........kk......",
              "................"),
    'pencelik': ("................",
                 "..k.....k....k..",
                 ".kwk...kwk..kwk.",
                 ".kwk...kwk..kwk.",
                 ".kwgk..kwgk.kwgk",
                 "..kwk...kwk..kwk",
                 "..kwgk..kwgkkwgk",
                 "...kwk...kwkkwk.",
                 "...kbbkkkbbkbbk.",
                 "..kbBBBBBBBBBBk.",
                 "..kbBBbBBbBBbBk.",
                 "..kbBBBBBBBBBBk.",
                 "...kbbbbbbbbbk..",
                 "....kkkkkkkkk...",
                 "................",
                 "................"),
    'zil': ("................",
            ".......kk.......",
            "......kYYk......",
            ".......kk.......",
            ".....kkkkkk.....",
            "....kyyyyYYk....",
            "...kyyyyyyYYk...",
            "...kyyyyyyyYk...",
            "..kyyyyyyyyyYk..",
            "..kyyyyyyyyyYk..",
            ".kooyyyyyyyyyok.",
            ".kooooooooooook.",
            "..kkkkkkkkkkkk..",
            "......kook......",
            ".......kk.......",
            "................"),
}
PAL = {'k': (40, 24, 30, 255), 'r': (176, 52, 60, 255), 'R': (222, 92, 92, 255), 'y': (240, 190, 60, 255), 'Y': (255, 236, 150, 255),
       'o': (190, 128, 40, 255), 'w': (236, 232, 222, 255), 'g': (160, 156, 150, 255), 'b': (120, 78, 50, 255), 'B': (164, 112, 70, 255)}
for name, rows in ICONS.items():
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in PAL:
                im.putpixel((x, y), PAL[ch])
    im.save(OUT / f'item-{name}.png')
print('ok', sorted(p.name for p in OUT.iterdir()))
