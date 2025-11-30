#!/bin/bash
# Script pour créer des icônes PNG placeholder
# Nécessite ImageMagick (brew install imagemagick)

for size in 16 32 48 128; do
  convert -size ${size}x${size} xc:#4361ee \
    -fill white -font Arial -gravity center -pointsize $((size/2)) \
    -draw "text 0,0 'B'" \
    icon${size}.png
done
