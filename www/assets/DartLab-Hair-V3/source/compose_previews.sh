#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
A="${1:-$ROOT/../DartLab-assets/assets}"
P="$ROOT/assets"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pants_ids=(olive-cargo black-techwear indigo-denim washed-denim sand-utility carbon-jogger violet-track neon-racer chalk-tailored heritage-check royal-tux crimson-track)
pants_labels=('Olive Cargo' 'Black Techwear' 'Indigo Denim' 'Washed Black Denim' 'Sand Utility' 'Carbon Jogger' 'Violet Track' 'Neon Racer' 'Chalk Tailored' 'Heritage Check' 'Royal Tux' 'Crimson Track')
shoes_ids=(retro-court shadow-hightop volt-chunky arctic-runner copper-skate checkmate-slip gold-loafer chestnut-oxford crimson-hightop aqua-knit moonstone-max navy-canvas)
shoes_labels=('Retro Court' 'Shadow High' 'Volt Chunky' 'Arctic Runner' 'Copper Skate' 'Checkmate Slip' 'Gold Loafer' 'Chestnut Oxford' 'Crimson High' 'Aqua Knit' 'Moonstone Max' 'Navy Canvas')
for i in "${!pants_ids[@]}"; do
  n="$(printf '%02d' "$i")"
  magick "$P/trousers/${pants_ids[$i]}.png" "$A/shoes/white.png" -compose Over -composite "$A/jersey/mono.png" -composite \
    -crop 238x395+137+350 +repage -resize 220x365 -background '#172435' -alpha remove -alpha off \
    -font DejaVu-Sans -gravity South -splice 0x34 -fill '#eff3f9' -pointsize 16 -annotate +0+8 "${pants_labels[$i]}" "$TMP/pants-$n.png"
done
for i in "${!shoes_ids[@]}"; do
  n="$(printf '%02d' "$i")"
  magick "$A/trousers/black.png" "$P/shoes/${shoes_ids[$i]}.png" -compose Over -composite \
    -crop 188x114+162+629 +repage -resize 246x149 -background '#172435' -alpha remove -alpha off \
    -font DejaVu-Sans -gravity South -splice 0x37 -fill '#eff3f9' -pointsize 17 -annotate +0+8 "${shoes_labels[$i]}" "$TMP/shoes-$n.png"
done
magick montage "$TMP"/pants-*.png -background '#101b29' -geometry +6+6 -tile 4x3 -alpha off "$ROOT/preview/Streetwear-Pants.png"
magick montage "$TMP"/shoes-*.png -background '#101b29' -geometry +6+6 -tile 4x3 -alpha off "$ROOT/preview/Streetwear-Shoes.png"
