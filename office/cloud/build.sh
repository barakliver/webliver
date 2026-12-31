#!/bin/sh
# Collects the files of the private cloud page into the folder given as $1.
set -e
cd "$(dirname "$0")/.."
mkdir -p "$1/assets/people" "$1/assets/furniture"
cp cloud/index.html cloud/app.js cloud/room.js cloud/cloud.css public/style.css public/office.js public/worker.js public/kit.js public/nav.js public/furniture.js "$1/"
cp public/assets/logo-before-i-do.png public/assets/ROCKETBOX-LICENSE.md "$1/assets/"
for p in f1 f2 m1 m2 motion-f motion-m; do cp "public/assets/people/$p.glb" "$1/assets/people/"; done
for p in desk chair desk-plant drawers bookshelf coffee-cart coffee-table croissant stool; do cp "public/assets/furniture/$p.glb" "$1/assets/furniture/"; done
