#!/bin/sh
# Derlenmiş kedi görsellerini gizli kedi-oyunu-assets reposuna gönderir.
# Önce: npm run assets. Yayın (GitHub Pages) görselleri oradan çeker.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
gh repo clone berkinuregen/kedi-oyunu-assets "$TMP/repo" -- -q
rm -rf "$TMP/repo/cats"
cp -R "$ROOT/public/assets/cats" "$TMP/repo/cats"
cp "$ROOT/public/favicon.png" "$TMP/repo/favicon.png"
cd "$TMP/repo"
git add -A
if git diff --cached --quiet; then echo "kedi görselleri zaten güncel"; exit 0; fi
git commit -qm "Kedi görsellerini güncelle"
git push -q
echo "kedi görselleri gizli repoya gönderildi"
