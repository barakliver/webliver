# Agents office

A local 3D office that shows Claude Code sessions as people at work: a room per project, each with a team lead, a developer, a tester and one special role, plus a manager's office, a cafeteria and a games room.

- Windows: double-click `start.bat` (needs Node.js 18+). Elsewhere: `npm install && npm start`.
- Open http://localhost:4317. The server listens on 127.0.0.1 only.
- Tests: `npm test`.

## How it works

- Reads `~/.claude/projects/*/*.jsonl` (or `CLAUDE_CONFIG_DIR`), read-only, and only when the open page asks. Each file is read from where the last read stopped.
- `lib/transcript.js` keeps numbers, tool categories, task names, skill names and the pending question. Conversation text is dropped there.
- The main conversation is the team lead. Sub-agents (`<session>/subagents`) sit at the other desks: the room's special role when the task has one of its `tasks` words, else the tester for checks and reviews, else the developer.
- Rooms are in `office.config.json`. Rooms that should stay out of git go in `rooms.local.json` (a list in the same format). Six rooms at most.
- A folder joins a room when its path contains one of the `match` words, or when it is chosen in the menu (saved in `local.json`, not in git).

## Optional link to Claude Code

The button at the bottom of the menu adds two entries to `~/.claude/settings.json`, after a confirmation and a backup, and removes them again: a status line that passes on `rate_limits`, and a `permission_prompt` hook. Both run `connect/report.js`, which writes only numbers and session ids to `live/`. If the office folder moves, disconnect and connect again.

- The usage gauge is hidden until Claude Code sends real numbers, and each window is hidden once it renews.
- An existing status line is kept; then there is no gauge.

## Known limits

- Without the link, a permission prompt looks like work. With it, the room stays red until the approved action finishes, because the log says nothing earlier.
- A finished answer counts as "waiting" when its last line ends with a question mark.
- Cloud sessions keep their logs in the cloud and do not show up.

## Assets

- `people/`: twelve Microsoft Rocketbox characters and shared motions (sit, idle, walk) for women and men, converted from FBX with smaller textures. MIT, see `public/assets/ROCKETBOX-LICENSE.md`. Sources: Business_Female_01, Female_Adult_01, 05, 08, 14, 17 (`f1`-`f6`); Male_Adult_08, 12, 13, 14, 16, 04 (`m1`-`m6`).
- `furniture/`: Poly Haven, CC0: metal_office_desk, SchoolChair_01, CoffeeCart_01, coffee_table_round_01, drawer_cabinet, wooden_bookshelf_worn, metal_stool_02, potted_plant_04, croissant, Camera_01.
- `logo-before-i-do.png`, `heart.png`: the Before I Do brand kit, unchanged apart from size.
- Everything else is built in code (`public/furniture.js`).

## Cloud page

`cloud/` holds the same office as a private Claude artifact. The page keeps tasks in its own private database and sends each one to the Claude session that manages the office. The owner writes only to the chief (`chief` in `office.config.json`), who hands tasks to the teams (`parent` on a task). Nothing runs on a computer. `sh cloud/build.sh <folder>` collects the files to upload.

- `tasks/<id>`: `to (room.person), text, status (sent, working, waiting, answered, done, failed), at, doneAt, question, answer, result, thread`.
- `people/<room>.<person>`: `state (working, idle), title, since, at`. The managing session writes these.
