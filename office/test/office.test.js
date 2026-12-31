import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyLine, closingQuestion, newSession, summarize } from '../lib/transcript.js';
import { LogWatcher, buildState } from '../lib/watcher.js';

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
  assert.deepEqual(s.unassigned.map((u) => u.name), ['other']);
});
