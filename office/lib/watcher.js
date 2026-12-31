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
    const ls = (dir) => fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    let dirs;
    try { dirs = await fs.readdir(this.root, { withFileTypes: true }); } catch { this.missing = true; return; }
    this.missing = false;
    for (const d of dirs) {
      if (!d.isDirectory()) continue;
      const dir = path.join(this.root, d.name);
      for (const e of await ls(dir)) {
        if (e.isFile() && e.name.endsWith('.jsonl')) await this.#read(path.join(dir, e.name)).catch(() => {});
        if (!e.isDirectory()) continue;
        // <session>/subagents/**/agent-*.jsonl, each with a small .meta.json
        const sub = path.join(dir, e.name, 'subagents');
        const names = await fs.readdir(sub, { recursive: true }).catch(() => []);
        for (const n of names) if (/(^|[\\/])agent-[^\\/]*\.jsonl$/.test(n)) await this.#read(path.join(sub, n), e.name).catch(() => {});
      }
    }
  }

  async #read(file, parent = null) {
    const st = await fs.stat(file);
    let f = this.files.get(file);
    if (!f && Date.now() - st.mtimeMs > RECENT) return;
    if (!f || st.size < f.offset) {
      f = { offset: 0, rest: Buffer.alloc(0), session: newSession(), parent, meta: null };
      this.files.set(file, f);
    }
    f.mtime = st.mtimeMs;
    if (parent && !f.meta?.finished) {
      const raw = await fs.readFile(file.replace(/\.jsonl$/, '.meta.json'), 'utf8').catch(() => null);
      try { if (raw) f.meta = JSON.parse(raw); } catch { /* being written */ }
    }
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
          if (nl) applyLine(f.session, data.toString('utf8', 0, nl), !!parent);
          data = data.subarray(nl + 1);
        }
        f.rest = Buffer.from(data);
      }
    } finally { await h.close(); }
  }

  sessions(now = Date.now()) {
    const all = [...this.files].map(([file, f]) => ({ file, ...f }));
    const agents = Map.groupBy ? Map.groupBy(all.filter((f) => f.parent), (f) => f.parent) : group(all.filter((f) => f.parent));
    return all.filter((f) => !f.parent && f.session.cwd).map((f) => ({
      cwd: f.session.cwd,
      ...summarize(f.session, now, f.mtime),
      agents: (agents.get(path.basename(f.file, '.jsonl')) || []).map((a) => {
        const v = summarize(a.session, now, a.mtime);
        const done = a.meta?.finished || v.state !== 'working';
        return {
          ...v, type: a.meta?.agentType || '', task: String(a.meta?.description || '').slice(0, 90),
          ...(done ? { state: 'idle', since: null, action: null } : {}), question: null,
        };
      }),
    }));
  }
}
const group = (list) => list.reduce((m, f) => m.set(f.parent, [...(m.get(f.parent) || []), f]), new Map());

const RANK = { waiting: 0, working: 1, idle: 2 };
const byActivity = (a, b) => RANK[a.state] - RANK[b.state] || (b.lastAt || 0) - (a.lastAt || 0);
const folderName = (cwd) => cwd.split(/[\\/]/).filter(Boolean).slice(-2).join('/') || cwd;
const NOBODY = { state: 'idle', since: null, lastAt: null, action: null, question: null, title: null, tokens: null, tasks: [], skills: [] };
const TESTER = /\b(tests?|testing|qa|verif\w*|check\w*|review\w*|audit\w*|validat\w*)\b|בדיק|בודק|לבדוק|ביקורת/i;

// Which seat a sub-agent's task belongs to: the room's special role, then the tester, else the developer.
export function seatFor(agent, people) {
  const text = `${agent.task} ${agent.type}`.toLowerCase();
  // Latin words match from their start ("ads", not "reads"); Hebrew words may carry a prefix letter.
  const has = (w) => (/^[a-z]/.test(w) ? ` ${text.replace(/[^a-z0-9]+/g, ' ')}`.includes(` ${w.trim()}`) : text.includes(w));
  const special = people.find((p) => p.tasks?.some(has));
  return special?.id || (TESTER.test(text) ? 'tester' : 'dev');
}

function mergeAgents(list) {
  if (!list.length) return NOBODY;
  list.sort(byActivity);
  const [top] = list, active = list.filter((a) => a.state === 'working').length;
  const sum = (k) => list.reduce((n, a) => n + a.tokens[k], 0);
  return {
    ...top, title: active ? top.task : null, parallel: active,
    tokens: { fresh: sum('fresh'), cached: sum('cached') },
    tasks: list.filter((a) => a.task).slice(0, 8).map((a) => ({ name: a.task, done: a.state !== 'working' })),
    skills: [...new Set(list.flatMap((a) => a.skills))],
  };
}

// prompts: session id -> time of its last permission prompt (from the optional hook).
export function buildState(config, assigned, sessions, now = Date.now(), prompts = {}) {
  const roomOf = (cwd) => {
    if (Object.hasOwn(assigned, cwd)) return assigned[cwd];
    const c = cwd.toLowerCase();
    return config.rooms.find((r) => r.match.some((m) => c.includes(m.toLowerCase())))?.id ?? null;
  };
  const byRoom = new Map(config.rooms.map((r) => [r.id, []]));
  const folders = new Map();
  for (const one of sessions) {
    const s = { agents: [], ...one };
    // Any log line after the prompt means it was answered.
    const seen = Math.max(s.lastAt || 0, ...s.agents.map((a) => a.lastAt || 0));
    if (s.state === 'working' && prompts[s.sessionId] > seen) {
      Object.assign(s, { state: 'waiting', since: null, action: null, question: 'בקשת אישור לפעולה' });
    }
    const id = roomOf(s.cwd);
    byRoom.get(id)?.push(s);
    folders.set(s.cwd, { cwd: s.cwd, name: folderName(s.cwd), room: byRoom.has(id) ? id : null, lastAt: Math.max(folders.get(s.cwd)?.lastAt || 0, s.lastAt || 0) });
  }
  const rooms = config.rooms.map(({ match, ...room }) => {
    const list = byRoom.get(room.id).sort(byActivity);
    const agents = list.flatMap((s) => s.agents);
    const { cwd, agents: _, sessionId, ...lead } = list[0] || NOBODY;
    return {
      ...room,
      connected: list.length > 0,
      waiting: list.find((s) => s.state === 'waiting')?.question || null,
      people: room.people.map(({ tasks: words, ...p }) => {
        if (p.id === 'lead') return { ...p, ...lead };
        const { type, task, sessionId: __, ...live } = mergeAgents(agents.filter((a) => seatFor(a, room.people) === p.id));
        return { ...p, ...live };
      }),
    };
  });
  return {
    now, manager: config.manager, rooms,
    folders: [...folders.values()].sort((a, b) => b.lastAt - a.lastAt).slice(0, 20),
  };
}
