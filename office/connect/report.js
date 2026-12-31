// Run by Claude Code itself, only after the user connected it from the page.
//   usage  - status line: keeps the usage limits, prints them as the status line
//   prompt - hook: marks that a session is waiting for a permission answer
// No conversation text is stored. A failure stays silent, so Claude Code is never disturbed.
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const live = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'live');
let raw = '';
for await (const c of process.stdin) raw += c;
try {
  const input = JSON.parse(raw);
  mkdirSync(live, { recursive: true });
  if (process.argv[2] === 'usage') {
    const w = (x) => (x && Number.isFinite(x.used_percentage) ? { used: x.used_percentage, resets: x.resets_at } : null);
    const five = w(input.rate_limits?.five_hour), week = w(input.rate_limits?.seven_day);
    if (five || week) {
      const tmp = path.join(live, `usage-${process.pid}.tmp`);
      writeFileSync(tmp, JSON.stringify({ five, week, at: Date.now() }));
      renameSync(tmp, path.join(live, 'usage.json'));
    }
    const part = (name, x) => x && `${name} ${Math.round(x.used)}%`;
    console.log([input.model?.display_name, part('5h', five), part('7d', week)].filter(Boolean).join(' | '));
  } else if (/^[\w-]+$/.test(input.session_id || '')) {
    writeFileSync(path.join(live, `prompt-${input.session_id}`), '');
  }
} catch { /* never break Claude Code */ }
