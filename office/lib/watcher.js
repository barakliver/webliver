// Read-only access to the Claude Code logs. Work happens only when the page asks,
// and each file is read from where the previous read stopped.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { applyLine, newSession, summarize } from './transcript.js';

const RECENT = 7 * 24 * 3600e3;
const CHUNK = 1 << 20;

export class LogWatcher {
  constructor(root) {
    this.root = root;
    this.files = new Map();
    this.running = null;
    this.bytesRead = 0;
  }

  // Overlapping requests share one pass.
  refresh() {
    return (this.running ??= this.#scan().finally(() => { this.running = null; }));
  }

  async #scan() {
    let dirs;
    try { dirs = await fs.readdir(this.root, { withFileTypes: true }); } catch { this.missing = true; return; }
    this.missing = false;
    for (const d of dirs) {
      if (!d.isDirectory()) continue;
      const dir = path.join(this.root, d.name);
      const names = await fs.readdir(dir).catch(() => []);
      for (const n of names) if (n.endsWith('.jsonl')) await this.#read(path.join(dir, n)).catch(() => {});
    }
  }

  async #read(file) {
    const st = await fs.stat(file);
    let f = this.files.get(file);
    if (!f && Date.now() - st.mtimeMs > RECENT) return;
    if (!f || st.size < f.offset) {
      f = { offset: 0, rest: Buffer.alloc(0), session: newSession() };
      this.files.set(file, f);
    }
    f.mtime = st.mtimeMs;
    if (st.size === f.offset) return;
    const h = await fs.open(file, 'r');
    try {
      const buf = Buffer.alloc(CHUNK);
      while (f.offset < st.size) {
        const { bytesRead } = await h.read(buf, 0, Math.min(CHUNK, st.size - f.offset), f.offset);
        if (!bytesRead) break;
        f.offset += bytesRead;
        this.bytesRead += bytesRead;
        // Split on bytes, so a Hebrew letter cut between two reads survives.
        let data = Buffer.concat([f.rest, buf.subarray(0, bytesRead)]);
        let nl;
        while ((nl = data.indexOf(10)) !== -1) {
          if (nl) applyLine(f.session, data.toString('utf8', 0, nl));
          data = data.subarray(nl + 1);
        }
        f.rest = Buffer.from(data);
      }
    } finally { await h.close(); }
  }

  sessions(now = Date.now()) {
    return [...this.files.values()]
      .filter((f) => f.session.cwd)
      .map((f) => ({ cwd: f.session.cwd, ...summarize(f.session, now, f.mtime) }));
  }
}

const RANK = { waiting: 0, working: 1, idle: 2 };
const folderName = (cwd) => cwd.split(/[\\/]/).filter(Boolean).pop() || cwd;

export function buildState(config, assigned, sessions, now = Date.now()) {
  const roomOf = (cwd) => {
    if (Object.hasOwn(assigned, cwd)) return assigned[cwd];
    const c = cwd.toLowerCase();
    return config.rooms.find((r) => r.match.some((m) => c.includes(m.toLowerCase())))?.id ?? null;
  };
  const byRoom = new Map(config.rooms.map((r) => [r.id, []]));
  const loose = new Map();
  for (const s of sessions) {
    const id = roomOf(s.cwd);
    if (byRoom.has(id)) byRoom.get(id).push(s);
    else loose.set(s.cwd, Math.max(loose.get(s.cwd) || 0, s.lastAt || 0));
  }
  const rooms = config.rooms.map(({ match, ...room }) => {
    const list = byRoom.get(room.id)
      .sort((a, b) => RANK[a.state] - RANK[b.state] || (b.lastAt || 0) - (a.lastAt || 0));
    const top = list[0];
    const { cwd, ...live } = top || { state: 'idle', tasks: [], skills: [], tokens: null };
    return {
      ...room,
      connected: list.length > 0,
      waiting: list.find((s) => s.state === 'waiting')?.question || null,
      people: room.people.map((p) => ({ ...p, ...live })),
    };
  });
  return {
    now, manager: config.manager, rooms,
    unassigned: [...loose].sort((a, b) => b[1] - a[1]).slice(0, 12)
      .map(([cwd, lastAt]) => ({ cwd, name: folderName(cwd), lastAt })),
  };
}
