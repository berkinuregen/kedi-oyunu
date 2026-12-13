"""Üretilen asset'leri doğrular. Çalıştır: python3 -I tools/test_build_assets.py"""
import json, re, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public" / "assets"
ANIMS = ["idle", "sit", "lick", "lay", "sleep", "stretch", "meow", "walk", "eat"]

VENUES = ["sokak", "bahce", "kafe", "cati", "otel"]
# eşya → mekân (items.js'e bağımlı değil: yeni eşyalar oyun koduna sonra bağlanır)
ITEMS = {
    "box": "sokak", "bowl": "sokak", "yarn": "sokak",
    "cathouse": "bahce", "cushion": "bahce", "scratcher": "bahce",
    "counter": "kafe", "cattree": "kafe", "espresso": "kafe",
    "hammock": "cati", "tunnel": "cati", "telescope": "cati",
    "suite": "otel", "spa": "otel", "fountain": "otel",
}

def item_venues():
    return ITEMS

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
    venues = json.loads((ROOT / "src/data/venues.json").read_text())
    for v in VENUES:
        e = venues[v].get("entry")
        if not e or not (120 < e["y"] < venues[v]["zone"]["minY"]):
            errors.append(f"{v}: duvar girişi (entry) yok ya da zeminin üstünde değil")
        z = venues[v].get("zone")
        if not z or not (0 < z["minX"] < z["maxX"] < 112 and 140 < z["minY"] < z["maxY"] <= 200):
            errors.append(f"{v}: yürüme alanı (zone) yok ya da ekranın üst yarısında değil")
        if venues[v]["focusY"] <= venues[v]["zone"]["minY"] - 20: errors.append(f"{v}: focusY")
        for k, p in venues[v]["itemSlots"].items():
            if not (0 < p["x"] < 112 and venues[v]["zone"]["minY"] - 10 <= p["y"] <= venues[v]["zone"]["maxY"] + 6):
                errors.append(f"{v}: {k} yuvası zone dışında")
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
    if len(breeds) != 17: errors.append(f"cins sayısı {len(breeds)} != 17")
    lic = (ROOT / "assets/LISANSLAR.md").read_text()
    if "Pet Cats Pack" not in lic or "CC0" not in lic: errors.append("lisans kaydı eksik")
    if errors:
        print("\n".join(errors)); sys.exit(1)
    print(f"asset testi geçti: {len(breeds)} kedi × {len(ANIMS)} animasyon, {len(VENUES)} mekân, {len(iv)} eşya")

main()
