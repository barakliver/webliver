// Optional link to Claude Code: a status line (usage limits) and a hook (permission prompts).
// Nothing here runs unless the user confirms it in the page. The old settings are backed up first.
import { promises as fs } from 'node:fs';
import path from 'node:path';

const MARK = 'connect/report.js';
const EVENT = 'Notification', MATCHER = 'permission_prompt';
const isOurs = (h) => String(h?.command || '').includes(MARK);

export class Connection {
  constructor(claudeDir, appDir, liveDir) {
    this.file = path.join(claudeDir, 'settings.json');
    this.live = liveDir;
    // Forward slashes: on Windows the command may run through Git Bash.
    const script = path.join(appDir, MARK).replaceAll('\\', '/');
    this.command = (what) => `node "${script}" ${what}`;
  }

  async #load() {
    let raw;
    try { raw = await fs.readFile(this.file, 'utf8'); } catch (e) {
      if (e.code === 'ENOENT') return { raw: null, settings: {} };
      throw e;
    }
    return { raw, settings: JSON.parse(raw.replace(/^\uFEFF/, '')) }; // an unreadable file is never overwritten
  }

  async #save(raw, settings) {
    if (raw !== null) await fs.writeFile(`${this.file}.before-office-${Date.now()}`, raw);
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.office-tmp`;
    await fs.writeFile(tmp, JSON.stringify(settings, null, 2) + '\n');
    await fs.rename(tmp, this.file);
  }

  async status() {
    try {
      const { settings: s } = await this.#load();
      return {
        usage: isOurs(s.statusLine), otherStatusLine: !!s.statusLine && !isOurs(s.statusLine),
        prompts: !!s.hooks?.[EVENT]?.some((g) => g.hooks?.some(isOurs)),
      };
    } catch { return { broken: true }; }
  }

  async connect() {
    const { raw, settings: s } = await this.#load();
    if (!s.statusLine || isOurs(s.statusLine)) s.statusLine = { type: 'command', command: this.command('usage') };
    this.#dropHook(s);
    ((s.hooks ??= {})[EVENT] ??= []).push({ matcher: MATCHER, hooks: [{ type: 'command', command: this.command('prompt') }] });
    await this.#save(raw, s);
  }

  async disconnect() {
    const { raw, settings: s } = await this.#load();
    if (isOurs(s.statusLine)) delete s.statusLine;
    this.#dropHook(s);
    await this.#save(raw, s);
    await fs.rm(this.live, { recursive: true, force: true });
  }

  #dropHook(s) {
    const groups = s.hooks?.[EVENT];
    if (!groups) return;
    s.hooks[EVENT] = groups.map((g) => (g.hooks?.some(isOurs) ? { ...g, hooks: g.hooks.filter((h) => !isOurs(h)) } : g)).filter((g) => g.hooks?.length !== 0);
    if (!s.hooks[EVENT].length) delete s.hooks[EVENT];
    if (!Object.keys(s.hooks).length) delete s.hooks;
  }

  // Only windows that are still running: after a reset the old number means nothing.
  async usage(now = Date.now()) {
    const u = await fs.readFile(path.join(this.live, 'usage.json'), 'utf8').then(JSON.parse).catch(() => null);
    if (!u) return null;
    const pick = (w) => (Number.isFinite(w?.used) && w.resets * 1000 > now ? { used: w.used, resets: w.resets * 1000 } : null);
    const five = pick(u.five), week = pick(u.week);
    return five || week ? { five, week, at: u.at } : null;
  }

  async prompts(now = Date.now()) {
    const out = {};
    for (const n of await fs.readdir(this.live).catch(() => [])) {
      const id = n.match(/^prompt-(.+)$/)?.[1];
      const st = id && (await fs.stat(path.join(this.live, n)).catch(() => null));
      if (st && now - st.mtimeMs < 24 * 3600e3) out[id] = st.mtimeMs;
    }
    return out;
  }
}
