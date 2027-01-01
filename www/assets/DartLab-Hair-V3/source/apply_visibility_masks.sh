#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
shopt -s nullglob
for folder in hair beard eyes brows; do
  for img in "$ROOT/assets/$folder/"*.png; do
    basename="$(basename "$img" .png)"
    case "$folder" in hair|beard) key="${folder}_${basename%%_*}";; *) key="$folder";; esac
    mask="$ROOT/assets/_masks/$key.png"
    test -f "$mask"
    # geometric visibility rendered by Blender: white cosmetic, black face/empty area.
    magick "$img" \( "$mask" -background black -alpha remove -alpha off -colorspace gray \) \
      -alpha off -compose CopyOpacity -composite -channel A -level 1.18%,100% +channel -define png:color-type=6 "$img.tmp.png"
    mv "$img.tmp.png" "$img"
  done
done
# masks are build intermediates, not runtime assets.
rm -rf "$ROOT/assets/_masks"
