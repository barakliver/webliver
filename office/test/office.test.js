import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyLine, closingQuestion, newSession, summarize } from '../lib/transcript.js';
import { LogWatcher, buildState, seatFor } from '../lib/watcher.js';
import { Connection } from '../lib/connect.js';

const T0 = Date.parse('2026-01-01T10:00:00Z');
const at = (s) => new Date(T0 + s * 1000).toISOString();
const user = (s, content, x = {}) => ({ type: 'user', timestamp: at(s), cwd: 'C:\\dev\\before-i-do', sessionId: 'a', message: { role: 'user', content }, ...x });
const bot = (s, content, stop = 'tool_use', id = 'm' + s) => ({ type: 'assistant', timestamp: at(s), message: { id, content, stop_reason: stop, usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100 } } });
const run = (...rows) => { const s = newSession(); rows.forEach((r) => applyLine(s, JSON.stringify(r))); return s; };
const view = (s, sec = 60) => summarize(s, T0 + sec * 1000);
const tool = (name, input = {}, id = 't1') => ({ type: 'tool_use', id, name, input });
const result = (id = 't1') => [{ type: 'tool_result', tool_use_id: id, content: 'secret output' }];

test('a request starts the clock and it keeps running through tools', () => {
  const v = view(run(user(0, 'secret request'), bot(5, [tool('Edit')]), user(6, result())));
  assert.equal(v.state, 'working');
  assert.equal(v.since, T0);
});
test('a finished answer is idle, a closing question waits', () => {
  assert.equal(view(run(user(0, 'x'), bot(5, [{ type: 'text', text: 'Done.' }], 'end_turn'))).state, 'idle');
  const v = view(run(user(0, 'x'), bot(5, [{ type: 'text', text: 'Long secret.\n\nReady. **להמשיך?**' }], 'end_turn')));
  assert.equal(v.state, 'waiting');
  assert.equal(v.question, 'להמשיך?');
});
test('AskUserQuestion waits until answered', () => {
  const s = run(user(0, 'x'), bot(5, [tool('AskUserQuestion', { questions: [{ question: 'Which?' }] })]));
  assert.equal(view(s).question, 'Which?');
  applyLine(s, JSON.stringify(user(9, result())));
  assert.equal(view(s).state, 'working');
});
test('interrupts, slash commands, sub-agents and abandoned work are not work', () => {
  assert.equal(view(run(user(0, 'x'), user(3, [{ type: 'text', text: '[Request interrupted by user]' }]))).state, 'idle');
  assert.equal(view(run(user(0, '<command-name>/clear</command-name>'))).state, 'idle');
  assert.equal(view(run(user(0, 'x', { isSidechain: true }))).state, 'idle');
  assert.equal(view(run(user(0, 'x')), 3600).state, 'idle');
});
test('usage of one reply is counted once', () => {
  const v = view(run(user(0, 'x'), bot(1, [tool('Read')], 'tool_use', 'm'), bot(1, [tool('Read', {}, 't2')], 'tool_use', 'm')));
  assert.deepEqual(v.tokens, { fresh: 15, cached: 100 });
});
test('conversation text never leaves the parser', () => {
  const v = JSON.stringify(view(run(user(0, 'secret request'), bot(2, [{ type: 'text', text: 'secret answer' }, tool('Agent', { description: 'Fix form', prompt: 'secret prompt' })]), user(3, result()))));
  assert.ok(v.includes('Fix form'));
  assert.ok(!v.includes('secret'));
});
test('closingQuestion ignores questions in the middle', () => {
  assert.equal(closingQuestion('Why? Because.'), null);
});
test('only new bytes are read, also when a line arrives in two parts', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'office-'));
  await fs.mkdir(path.join(root, 'p'));
  const f = path.join(root, 'p', 'a.jsonl');
  const line = Buffer.from(JSON.stringify(bot(5, [{ type: 'text', text: 'לאשר?' }], 'end_turn')) + '\n');
  await fs.writeFile(f, JSON.stringify(user(0, 'x')) + '\n');
  const w = new LogWatcher(root);
  await w.refresh();
  const cut = line.indexOf(Buffer.from('ל')) + 1; // inside a Hebrew letter
  await fs.appendFile(f, line.subarray(0, cut)); await w.refresh();
  await fs.appendFile(f, line.subarray(cut)); await w.refresh(); await w.refresh();
  assert.equal(w.bytesRead, (await fs.stat(f)).size);
  assert.equal(w.sessions(T0 + 9000)[0].question, 'לאשר?');
  await fs.rm(root, { recursive: true });
});
test('folders go to rooms by name or by choice', () => {
  const cfg = { rooms: [{ id: 'r', name: 'R', match: ['before-i-do'], people: [{ id: 'lead' }] }] };
  const mk = (cwd, state) => ({ cwd, state, lastAt: 1, tasks: [], skills: [], question: state === 'waiting' ? 'q?' : null });
  const s = buildState(cfg, { 'C:\\x': 'r' }, [mk('C:\\dev\\Before-I-Do', 'working'), mk('C:\\x', 'waiting'), mk('C:\\other', 'idle')]);
  assert.equal(s.rooms[0].people[0].state, 'waiting');
  assert.equal(s.rooms[0].waiting, 'q?');
  assert.deepEqual(s.folders.filter((f) => !f.room).map((f) => f.name), ['C:/other']);
});

const people = [{ id: 'lead' }, { id: 'dev' }, { id: 'tester' }, { id: 'extra', tasks: ['security'] }];
test('sub-agents get a seat by their task', () => {
  assert.equal(seatFor({ task: 'Security review', type: '' }, people), 'extra');
  assert.equal(seatFor({ task: 'Run tests', type: '' }, people), 'tester');
  assert.equal(seatFor({ task: 'בדיקת הטופס', type: '' }, people), 'tester');
  assert.equal(seatFor({ task: 'Build latest insecurity form', type: '' }, people), 'dev');
  assert.equal(seatFor({ task: 'web-security', type: '' }, people), 'extra');
});
test('a sub-agent works beside the lead until it finishes', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'office-'));
  const sub = path.join(root, 'p', 's1', 'subagents');
  await fs.mkdir(sub, { recursive: true });
  await fs.writeFile(path.join(root, 'p', 's1.jsonl'), JSON.stringify(user(0, 'x')) + '\n');
  const rows = [user(1, 'secret prompt', { isSidechain: true, cwd: '/elsewhere' }), { ...bot(3, [tool('Edit')]), isSidechain: true }];
  await fs.writeFile(path.join(sub, 'agent-1.jsonl'), rows.map((x) => JSON.stringify(x) + '\n').join(''));
  const meta = path.join(sub, 'agent-1.meta.json');
  await fs.writeFile(meta, JSON.stringify({ description: 'Fix form', agentType: 'general-purpose' }));
  const cfg = { rooms: [{ id: 'r', match: ['before'], people }] };
  const w = new LogWatcher(root);
  const dev = async () => { await w.refresh(); return buildState(cfg, {}, w.sessions(T0 + 9000)).rooms[0].people[1]; };
  let d = await dev();
  assert.deepEqual([d.state, d.title, d.action, d.tokens.fresh], ['working', 'Fix form', 'edit', 15]);
  assert.ok(!JSON.stringify(d).includes('secret'));
  await fs.writeFile(meta, JSON.stringify({ description: 'Fix form', finished: true }));
  d = await dev();
  assert.deepEqual([d.state, d.tasks], ['idle', [{ name: 'Fix form', done: true }]]);
  await fs.rm(root, { recursive: true });
});
test('a permission prompt waits until the log moves on', () => {
  const cfg = { rooms: [{ id: 'r', match: ['x'], people }] };
  const s = (lastAt) => [{ cwd: '/x', sessionId: 'a', state: 'working', lastAt, tasks: [], skills: [], agents: [] }];
  assert.ok(buildState(cfg, {}, s(5), 9, { a: 7 }).rooms[0].waiting);
  assert.equal(buildState(cfg, {}, s(8), 9, { a: 7 }).rooms[0].waiting, null);
});
test('connecting keeps other settings, disconnecting restores them', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'office-'));
  const file = path.join(dir, 'settings.json'), live = path.join(dir, 'live');
  const mine = { model: 'x', hooks: { Notification: [{ matcher: 'idle_prompt', hooks: [{ type: 'command', command: 'beep' }] }], Stop: [] } };
  await fs.writeFile(file, JSON.stringify(mine));
  const c = new Connection(dir, 'C:\\my office', live);
  await c.connect(); await c.connect();
  const s = JSON.parse(await fs.readFile(file, 'utf8'));
  assert.equal(s.hooks.Notification.length, 2);
  assert.match(s.statusLine.command, /^node "C:\/my office.*connect\/report\.js" usage$/);
  assert.deepEqual(await c.status(), { usage: true, otherStatusLine: false, prompts: true });
  await c.disconnect();
  assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), mine);
  await fs.writeFile(file, JSON.stringify({ statusLine: { type: 'command', command: 'theirs' } }));
  await c.connect();
  assert.equal(JSON.parse(await fs.readFile(file, 'utf8')).statusLine.command, 'theirs');
  await fs.writeFile(file, '{ broken');
  await assert.rejects(c.connect());
  assert.equal(await fs.readFile(file, 'utf8'), '{ broken');
  await fs.rm(dir, { recursive: true });
});
test('a usage window disappears after it renews', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'office-'));
  await fs.writeFile(path.join(dir, 'usage.json'), JSON.stringify({ five: { used: 20, resets: 10 }, week: { used: 40, resets: 100 }, at: 1 }));
  const c = new Connection(dir, dir, dir);
  assert.deepEqual(await c.usage(50000), { five: null, week: { used: 40, resets: 100000 }, at: 1 });
  assert.equal(await c.usage(200000), null);
  await fs.rm(dir, { recursive: true });
});
test('walkers go around furniture and stop when there is no way', async () => {
  const { Nav } = await import('../public/nav.js');
  const n = new Nav(0, 0, 10, 10);
  n.block(4, 0, 5, 7);
  const way = n.path({ x: 1, z: 1 }, { x: 9, z: 1 });
  assert.ok(way.some((p) => p.z > 7));
  assert.ok(way.length < 8);
  n.block(4, 0, 5, 10);
  assert.equal(n.path({ x: 1, z: 1 }, { x: 9, z: 1 }), null);
});
