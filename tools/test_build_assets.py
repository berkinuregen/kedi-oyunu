"""Üretilen asset'leri doğrular. Çalıştır: python3 -I tools/test_build_assets.py"""
import json, re, subprocess, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public" / "assets"
ANIMS = ["idle", "sit", "lick", "lay", "sleep", "stretch", "meow", "walk", "eat"]

def item_venues():
    """Kök eşyalar items.js'ten okunur; yenilenmiş sürümler (`<kök>_<mekân>`) items.js'teki kuralla türetilir."""
    src = (ROOT / "src/data/items.js").read_text()
    roots = re.findall(r"id: '(\w+)'.*?venue: '(\w+)'", src)
    venues = venue_list_from(src)
    out = dict(roots)
    for v in range(1, len(venues)):
        for rid, rv in roots:
            if venues.index(rv) < v:
                out[f"{rid}_{venues[v]}"] = venues[v]
    return out


def venue_list_from(src):
    return re.findall(r"'(\w+)'", re.search(r"VENUES = \[(.*?)\]", src).group(1))

def venue_list():
    src = (ROOT / "src/data/items.js").read_text()
    return re.findall(r"'(\w+)'", re.search(r"VENUES = \[(.*?)\]", src).group(1))

VENUES = venue_list()

def lic_text():
    return (ROOT / "assets/LISANSLAR.md").read_text()

# kedilerin oturduğu yüzeyler: kademe 0 tuvalinde oturma satırı (üstten) ve kedinin yatay merkezi (dx)
SEATS = {"scratcher": [(0, 0)], "cattree": [(0, 0), (20, -2)],
         "scratcher_kafe": [(0, 0)], "cathouse_kafe": [(0, 0)], "scratcher_cati": [(0, 0)],
         "cattree_cati": [(0, 0), (20, 0)], "scratcher_otel": [(0, 0)], "cattree_otel": [(0, 0), (20, -2)]}


GIT_NOTE = []


def slot_box(item, p):
    """Eşyanın sahnedeki kutusu (kademe 0, alt-orta noktaya göre): (x0, y0, x1, y1)."""
    w, h = Image.open(PUB / "items" / f"{item}.png").size
    x0 = round(p["x"] - w / 2)
    return x0, p["y"] - h, x0 + w, p["y"]


def slot_box_errors(v, slots):
    """Eşya sahneden taşmaz; iki eşya birbirinin en çok %35'ini örter (küçük olanın alanına göre)."""
    errs = []
    boxes = {k: slot_box(k, p) for k, p in slots.items()}
    for k, (x0, y0, x1, y1) in boxes.items():
        if x0 < 0 or x1 > 112: errs.append(f"{v}: {k} sahneden taşıyor ({x0}..{x1})")
    items = list(boxes.items())
    for i, (a, A) in enumerate(items):
        for b, B in items[i + 1:]:
            ow = min(A[2], B[2]) - max(A[0], B[0]); oh = min(A[3], B[3]) - max(A[1], B[1])
            if ow > 0 and oh > 0:
                small = min((A[2] - A[0]) * (A[3] - A[1]), (B[2] - B[0]) * (B[3] - B[1]))
                if ow * oh > 0.35 * small: errs.append(f"{v}: {a} ile {b} birbirine giriyor (%{round(100 * ow * oh / small)})")
    return errs


def item_tier_errors(iv):
    """Kademe görselleri: dosya var, ayak izi sınırı, her kademe öncekinden farklı, kademe 0 değişmemiş."""
    errs = []
    for item in iv:
        t0p = PUB / "items" / f"{item}.png"
        if not t0p.exists(): continue
        try:
            old = subprocess.run(["git", "show", f"HEAD:public/assets/items/{item}.png"], cwd=ROOT, capture_output=True, check=True).stdout
            if old != t0p.read_bytes(): errs.append(f"kademe 0 görseli değişmiş: {item}")
        except (subprocess.CalledProcessError, FileNotFoundError):
            if not GIT_NOTE:
                print("not: git yok ya da dosya kayıtlı değil, kademe 0 bayt karşılaştırması atlandı"); GIT_NOTE.append(1)
        prev = Image.open(t0p).convert("RGBA")
        w0, h0 = prev.size
        for n in range(1, 5):
            p = PUB / "items" / f"{item}-t{n}.png"
            if not p.exists(): errs.append(f"kademe eksik: {item}-t{n}"); break
            im = Image.open(p).convert("RGBA")
            if im.width > w0 + 4 or im.height > h0 + 4: errs.append(f"kademe çok büyük: {item}-t{n} {im.size}")
            if (im.width - w0) % 2: errs.append(f"kademe yatay merkezi kayıyor: {item}-t{n}")
            if im.size == prev.size and im.tobytes() == prev.tobytes(): errs.append(f"kademe öncekiyle aynı: {item}-t{n}")
            for top, dx in SEATS.get(item, []):
                y = im.height - h0 + top; cx = im.width // 2 + dx
                if im.getpixel((cx, y))[3] == 0: errs.append(f"oturma yüzeyi kaymış: {item}-t{n} y={top}")
                # en üst oturma yüzeyinin üstü boş kalmalı (kedi orada oturuyor)
                if top == 0 and any(im.getpixel((x, yy))[3] for x in range(cx - 5, cx + 5) for yy in range(y)):
                    errs.append(f"oturma yüzeyinin üstü dolu: {item}-t{n}")
            prev = im
    return errs


def main():
    errors = []
    breeds = json.loads((ROOT / "src/data/breeds.json").read_text())
    manifest = json.loads((PUB / "cats/manifest.json").read_text())
    for b in breeds:
        for a in ANIMS:
            p = PUB / "cats" / b["id"] / f"{a}.png"
            if not p.exists():
                errors.append(f"eksik: {p}"); continue
            im = Image.open(p)
            if im.height != 50 or im.width % 50: errors.append(f"boyut: {p} {im.size}")
            if manifest.get(a, {}).get("frames") is None: errors.append(f"manifest: {a}")
    for v in VENUES:
        im = Image.open(PUB / "venues" / f"{v}.png")
        if im.size != (112, 320): errors.append(f"mekân boyutu: {v} {im.size}")
    iv = item_venues()
    for item in iv:
        if not (PUB / "items" / f"{item}.png").exists(): errors.append(f"eşya eksik: {item}")
    errors += item_tier_errors(iv)
    venues = json.loads((ROOT / "src/data/venues.json").read_text())
    for v in VENUES:
        e = venues[v].get("entry")
        if not e or not (120 < e["y"] < venues[v]["zone"]["minY"]):
            errors.append(f"{v}: duvar girişi (entry) yok ya da zeminin üstünde değil")
        z = venues[v].get("zone")
        if not z or not (0 < z["minX"] < z["maxX"] < 112 and 140 < z["minY"] < z["maxY"] <= 200):
            errors.append(f"{v}: yürüme alanı (zone) yok ya da ekranın üst yarısında değil")
        if venues[v]["focusY"] <= venues[v]["zone"]["minY"] - 20: errors.append(f"{v}: focusY")
        # zemin bandı: duvarın bittiği satırdan yolun başladığı satıra (eşya tabanı duvarda ya da yolda olmaz)
        FLOOR = {"sokak": (173, 246), "bahce": (174, 230), "kafe": (172, 246), "cati": (173, 232), "otel": (173, 246)}
        if venues[v].get("floor") != {"minY": FLOOR[v][0], "maxY": FLOOR[v][1]}:
            errors.append(f"{v}: zemin bandı (floor) {venues[v].get('floor')} != {FLOOR[v]}")
        for k, p in venues[v]["itemSlots"].items():
            if not (0 < p["x"] < 112 and FLOOR[v][0] <= p["y"] <= FLOOR[v][1]):
                errors.append(f"{v}: {k} yuvası zemin bandı dışında (y {p['y']})")
        errors += slot_box_errors(v, venues[v]["itemSlots"])
        want = sorted(k for k, vv in iv.items() if vv == v)
        if sorted(venues[v]["itemSlots"]) != want: errors.append(f"{v}: itemSlots {sorted(venues[v]['itemSlots'])} != {want}")
    people = json.loads((ROOT / "src/data/people.json").read_text())
    if len(people["people"]) < 6 or not any(p["bag"] for p in people["people"]): errors.append("yoldan geçenler eksik")
    for p in people["people"]:
        im = Image.open(PUB / "people" / f"{p['id']}.png")
        if im.size != (people["frame"]["w"] * people["frame"]["count"], people["frame"]["h"]): errors.append(f"kişi boyutu {p['id']}")
    dog = people["dog"]
    for i in dog["dogs"]:
        if Image.open(PUB / "dogs" / f"{i}.png").size != (dog["frame"]["w"] * dog["frame"]["count"], dog["frame"]["h"]): errors.append(f"köpek boyutu {i}")
    for v in VENUES:
        if not 250 <= venues[v]["lane"]["y"] <= 275: errors.append(f"{v}: yol yüksekliği")
        if venues[v]["lane"]["y"] <= venues[v]["zone"]["maxY"]: errors.append(f"{v}: yürüyüş yolu kedilerin önünde değil")
    # arayüz parçaları: 9-dilim çerçeveler kare (3+2+3), düğmeler 1 piksel derin, basılı hali aynı boyutta
    ui = PUB / "ui"
    for name in ["panel", "row", "row-locked", "row-up", "card-gold", "card-won", "modal", "toast", "day", "day-done", "day-today", "tab-on", "frame-yaygin", "frame-nadir", "frame-epik", "frame-efsane"]:
        p = ui / f"{name}.png"
        if not p.exists(): errors.append(f"arayüz çerçevesi eksik: {name}"); continue
        im = Image.open(p).convert("RGBA")
        if im.size != (8, 8): errors.append(f"çerçeve boyutu: {name} {im.size}")
        if im.getpixel((0, 0))[3] != 0 or im.getpixel((4, 4))[3] != 255: errors.append(f"çerçeve köşe/orta: {name}")
    for name in ["btn", "btn-gold", "btn-off", "btn-purple", "btn-red"]:
        for v in (name, f"{name}-down"):
            p = ui / f"{v}.png"
            if not p.exists() or Image.open(p).size != (8, 9): errors.append(f"düğme eksik ya da boyutu yanlış: {v}")
    for name in ["heart", "paw", "trophy", "lock", "fish", "check", "star", "basket"]:
        p = ui / f"icon-{name}.png"
        if not p.exists(): errors.append(f"ikon eksik: {name}"); continue
        im = Image.open(p)
        if max(im.size) > 12: errors.append(f"ikon çok büyük (piksel ikon olmalı): {name} {im.size}")
    # Kedi Sepeti: sepet şeridi 5 kare, fx sayfaları manifestle tutarlı
    bp = PUB / "basket" / "basket.png"
    if not bp.exists(): errors.append("sepet şeridi eksik")
    else:
        bim = Image.open(bp)
        if bim.height != 32 or bim.width != 32 * 5: errors.append(f"sepet şeridi boyutu: {bim.size}")
        for i in range(5):
            if not bim.crop((i * 32, 0, i * 32 + 32, 32)).getbbox(): errors.append(f"sepet karesi boş: {i}")
    fxm = PUB / "fx" / "manifest.json"
    if not fxm.exists(): errors.append("fx manifest eksik")
    else:
        fx = json.loads(fxm.read_text())
        for r in ["yaygin", "nadir", "epik", "efsane", "gold-sparkle"]:
            e = fx.get(r)
            if not e: errors.append(f"fx manifest: {r} yok"); continue
            fp = PUB / "fx" / e["file"]
            if not fp.exists(): errors.append(f"fx dosyası eksik: {r}"); continue
            fim = Image.open(fp)
            if fim.size != (e["frameW"] * e["frames"], e["frameH"]): errors.append(f"fx boyutu/kare sayısı tutarsız: {r} {fim.size}")
    fonts = ROOT / "public" / "fonts"
    if not (fonts / "Jersey15-Regular.ttf").exists() or not (fonts / "OFL.txt").exists(): errors.append("piksel yazı tipi ya da OFL lisansı eksik")
    if "Jersey 15" not in lic_text() or "OFL" not in lic_text(): errors.append("yazı tipi lisans kaydı eksik")
    if len(breeds) != 17: errors.append(f"cins sayısı {len(breeds)} != 17")
    lic = (ROOT / "assets/LISANSLAR.md").read_text()
    if "Pet Cats Pack" not in lic or "CC0" not in lic: errors.append("lisans kaydı eksik")
    if "Free Pixel Effects" not in lic or "cs5475" not in lic: errors.append("fx lisans kaydı eksik")
    if "Kedi Sepeti" not in lic: errors.append("sepet lisans kaydı eksik")
    if errors:
        print("\n".join(errors)); sys.exit(1)
    print(f"asset testi geçti: {len(breeds)} kedi × {len(ANIMS)} animasyon, {len(VENUES)} mekân, {len(iv)} eşya")

main()
