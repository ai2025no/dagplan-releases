#!/usr/bin/env bash
# Bygger nettsidene (PC-versjon + booking-side) inn i dagplan-releases, som publiseres med GitHub Pages.
# Bruk: scripts/build-web.sh [mappe]   (standard: ../dagplan-releases)
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-../dagplan-releases}"
ESB="${ESBUILD:-$(command -v esbuild || echo node_modules/.bin/esbuild)}"
mkdir -p "$OUT/app" "$OUT/book"
"$ESB" web/pc.js --bundle --minify --format=iife --target=es2019 --outfile="$OUT/app/pc.js"
"$ESB" web/book.js --bundle --minify --format=iife --target=es2019 --outfile="$OUT/book/book.js"
cp web/style.css web/index.html "$OUT/"
cp web/app/index.html web/app/pc.css web/app/manifest.json "$OUT/app/"
cp web/book/index.html web/book/book.css "$OUT/book/"
mkdir -p "$OUT/img/ic" "$OUT/img/ill"
cp assets/ic/*.webp "$OUT/img/ic/"
cp assets/icg/*.webp "$OUT/img/ic/"   # samme ikoner som telefonen
mkdir -p "$OUT/img/act" "$OUT/img/mood"; cp assets/act/*.webp "$OUT/img/act/"; cp assets/mood/*.webp "$OUT/img/mood/"
for n in empty-day inbox-empty morning booking all-done projects; do cp "assets/ill2/$n.webp" "$OUT/img/ill/"; done
cp assets/glass/bg-day.jpg assets/glass/bg-night.jpg "$OUT/img/"
[ -f "$OUT/config.js" ] || cp web/config.js "$OUT/"
[ -f "$OUT/icon.png" ] || cp assets/icon.png "$OUT/icon.png" 2>/dev/null || true
touch "$OUT/.nojekyll"
echo "Nettsider bygget i $OUT"
