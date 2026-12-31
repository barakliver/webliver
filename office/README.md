# Agents office

A local 3D office that shows Claude Code sessions as people at work. This is the first milestone: one room, one person (the team lead).

- Windows: double-click `start.bat` (needs Node.js 18+). Elsewhere: `npm install && npm start`.
- Open http://localhost:4317. The server listens on 127.0.0.1 only.
- Tests: `npm test`.

## How it works

- Reads `~/.claude/projects/*/*.jsonl` (or `CLAUDE_CONFIG_DIR`), read-only, and only when the open page asks. Each file is read from where the last read stopped.
- `lib/transcript.js` keeps numbers, tool categories, task names, skill names and the pending question. Conversation text is dropped there.
- Rooms are in `office.config.json`. A folder joins a room when its path contains one of the `match` words, or when it is assigned in the menu (saved in `local.json`, not in git).

## Known limits

- A permission prompt is not written to the log, so it looks like work.
- A finished answer counts as "waiting" when its last line ends with a question mark.
- Cloud sessions keep their logs in the cloud and do not show up.

## Assets

- `avatar.glb`: Microsoft Rocketbox, Business_Female_01 with three clips, converted from FBX. MIT, see `public/assets/ROCKETBOX-LICENSE.md`.
- `desk.glb`, `chair.glb`: Poly Haven, metal_office_desk and SchoolChair_01. CC0.
- `logo-before-i-do.png`: the Before I Do brand kit, unchanged apart from size.
