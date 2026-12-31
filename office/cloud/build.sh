#!/bin/sh
# Collects the files of the private cloud page into the folder given as $1.
# Rooms come from office.config.json and, when present, the private rooms.local.json.
set -e
cd "$(dirname "$0")/.."
mkdir -p "$1"
cp cloud/index.html cloud/app.js cloud/cloud.css public/style.css public/office.js public/worker.js public/kit.js public/nav.js public/furniture.js "$1/"
cp -r public/assets "$1/"
node -e '
const fs = require("fs"), read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const main = read("office.config.json"), more = fs.existsSync("rooms.local.json") ? read("rooms.local.json") : [];
const rooms = [...main.rooms, ...(more.rooms || more)].map(({ match, ...r }) => ({ ...r, people: r.people.map(({ tasks, ...p }) => p) }));
fs.writeFileSync(process.argv[1] + "/rooms.js", `export const MANAGER = ${JSON.stringify(main.manager)};\nexport const CHIEF = ${JSON.stringify(main.chief)};\nexport const ROOMS = ${JSON.stringify(rooms, null, 2)};\n`);
' "$1"
