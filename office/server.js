import http from 'node:http';
import { promises as fs, createReadStream, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LogWatcher, buildState } from './lib/watcher.js';
import { Connection } from './lib/connect.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(readFileSync(path.join(here, 'office.config.json'), 'utf8'));
// Rooms that should stay out of git.
try { config.rooms.push(...JSON.parse(readFileSync(path.join(here, 'rooms.local.json'), 'utf8'))); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const port = Number(process.env.PORT) || config.port;
const claudeDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const watcher = new LogWatcher(path.join(claudeDir, 'projects'));

const connection = new Connection(claudeDir, here, path.join(here, 'live'));

// Written by this server: which folder belongs to which room.
const localFile = path.join(here, 'local.json');
let assigned = {};
try { assigned = JSON.parse(readFileSync(localFile, 'utf8')); } catch { /* first run */ }

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.glb': 'model/gltf-binary',
};
const ROOTS = [
  ['/three/', path.join(here, 'node_modules/three/build')],
  ['/three-addons/', path.join(here, 'node_modules/three/examples/jsm')],
  ['/', path.join(here, 'public')],
];
const HOSTS = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);

const json = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

async function assign(req, res) {
  let body = '';
  for await (const c of req) if ((body += c).length > 4096) return json(res, 413, { error: 'size' });
  let cwd, room;
  try { ({ cwd, room } = JSON.parse(body)); } catch { return json(res, 400, { error: 'json' }); }
  const known = watcher.sessions().some((s) => s.cwd === cwd);
  if (!known || (room !== null && !config.rooms.some((r) => r.id === room))) return json(res, 400, { error: 'unknown' });
  assigned = { ...assigned, [cwd]: room };
  await fs.writeFile(localFile, JSON.stringify(assigned, null, 2));
  json(res, 200, { ok: true });
}

async function serveFile(url, res) {
  const [prefix, root] = ROOTS.find(([p]) => url.startsWith(p));
  const file = path.join(root, url.slice(prefix.length) || 'index.html');
  if (!file.startsWith(root + path.sep)) return json(res, 403, { error: 'path' });
  const st = await fs.stat(file).catch(() => null);
  if (!st?.isFile()) return json(res, 404, { error: 'not found' });
  res.writeHead(200, {
    'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
    'content-length': st.size, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff',
  });
  createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    // Refuse other host names, so an outside site cannot reach this server by DNS tricks.
    if (!HOSTS.has(req.headers.host)) return json(res, 403, { error: 'host' });
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (req.method === 'POST') {
      // A web page from elsewhere must not be able to change the setup.
      if (!HOSTS.has((req.headers.origin || '').replace('http://', ''))) return json(res, 403, { error: 'origin' });
      if (url === '/api/assign') return await assign(req, res);
      if (url === '/api/connect') { await connection.connect(); return json(res, 200, { ok: true }); }
      if (url === '/api/disconnect') { await connection.disconnect(); return json(res, 200, { ok: true }); }
    }
    if (req.method !== 'GET') return json(res, 405, { error: 'method' });
    if (url === '/api/state') {
      await watcher.refresh();
      const [link, usage, prompts] = await Promise.all([connection.status(), connection.usage(), connection.prompts()]);
      return json(res, 200, { ...buildState(config, assigned, watcher.sessions(), Date.now(), prompts), logsMissing: watcher.missing, link, usage });
    }
    await serveFile(url, res);
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) json(res, 500, { error: 'server' });
  }
});
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is taken. The office may already be open.` : e.message);
  process.exit(1);
});
server.listen(port, '127.0.0.1', () => console.log(`Office: http://localhost:${port}`));
