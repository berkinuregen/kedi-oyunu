#!/bin/sh
# Derlenmiş kedi ve köpek görsellerini gizli kedi-oyunu-assets reposuna gönderir.
# Önce: npm run assets. Yayın (GitHub Pages) görselleri oradan çeker.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
gh repo clone berkinuregen/kedi-oyunu-assets "$TMP/repo" -- -q
rm -rf "$TMP/repo/cats"
cp -R "$ROOT/public/assets/cats" "$TMP/repo/cats"
rm -rf "$TMP/repo/dogs"
cp -R "$ROOT/public/assets/dogs" "$TMP/repo/dogs"
cp "$ROOT/public/favicon.png" "$TMP/repo/favicon.png"
cp "$ROOT/public/apple-touch-icon.png" "$TMP/repo/apple-touch-icon.png"
cp "$ROOT/public/splash.png" "$TMP/repo/splash.png"
cd "$TMP/repo"
git add -A
if git diff --cached --quiet; then echo "kedi/köpek görselleri zaten güncel"; exit 0; fi
git commit -qm "Kedi ve köpek görsellerini güncelle"
git push -q
echo "kedi/köpek görselleri gizli repoya gönderildi"
