// Turns one Claude Code transcript (JSONL) into numbers, task names and the
// pending question. Conversation text is never kept, apart from that question.

const QUESTION_MAX = 220;
const MAX_TASKS = 8;

// What a tool means for the page. The words themselves live in the client.
const ACTIONS = [
  [/^(Edit|Write|NotebookEdit|MultiEdit)$/, 'edit'],
  [/^(Read|Glob|Grep|LS)$/, 'read'],
  [/^(Bash|PowerShell|BashOutput)$/, 'run'],
  [/^(Agent|Task)$/, 'delegate'],
  [/^(WebFetch|WebSearch)$/, 'web'],
  [/^(TodoWrite|TaskCreate|TaskUpdate)$/, 'plan'],
  [/^Skill$/, 'skill'],
  [/^mcp__/, 'tool'],
];
const actionFor = (tool) => (ACTIONS.find(([re]) => re.test(tool)) || [null, 'work'])[1];
const ASKING = new Set(['AskUserQuestion', 'ExitPlanMode']);

const clip = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};

// The last line of a finished answer, only when it is a question.
export function closingQuestion(text) {
  const line = String(text || '').trim().split('\n').filter((l) => l.trim()).pop() || '';
  const plain = line.replace(/[*_`#>]/g, '').trim();
  if (!/[?？]$/.test(plain)) return null;
  const sentences = plain.split(/(?<=[.!?])\s+/);
  return clip(sentences[sentences.length - 1], QUESTION_MAX);
}

export function newSession() {
  return {
    sessionId: null, cwd: null, title: null,
    state: 'idle', since: null, lastAt: null, action: null, question: null,
    pending: new Map(), usage: new Map(), tasks: new Map(), skills: new Set(),
  };
}

const textOf = (content) =>
  typeof content === 'string'
    ? content
    : (content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');

function finish(s, question) {
  s.state = question ? 'waiting' : 'idle';
  s.question = question || null;
  s.action = null;
}

function startWork(s, at) {
  if (s.state !== 'working') s.since = at;
  s.state = 'working';
  s.question = null;
}

function onUser(s, o, at) {
  const content = o.message?.content;
  const results = Array.isArray(content) ? content.filter((b) => b.type === 'tool_result') : [];
  for (const r of results) {
    s.pending.delete(r.tool_use_id);
    const task = s.tasks.get(r.tool_use_id);
    if (task && r.is_error) s.tasks.delete(r.tool_use_id); // refused or failed
    else if (task) task.done = true;
  }
  const text = textOf(content);
  if (/^\[Request interrupted by user/.test(text.trim())) {
    s.pending.clear();
    return finish(s);
  }
  if (results.length) return startWork(s, at);
  if (o.isMeta || o.isCompactSummary || !text.trim()) return;
  if (/^\s*<(local-command|command-name|command-message|bash-)/.test(text)) return;
  s.since = at; // a new request restarts the clock
  s.pending.clear();
  s.state = 'working';
  s.question = null;
  s.action = 'think';
}

function onToolUse(s, b) {
  s.pending.set(b.id, b.name);
  s.action = actionFor(b.name);
  if (b.name === 'Skill' && b.input?.skill) s.skills.add(clip(b.input.skill, 60));
  if (/^(Agent|Task)$/.test(b.name) && b.input?.description) {
    s.tasks.set(b.id, { name: clip(b.input.description, 90), done: false });
  }
  if (b.name === 'TaskCreate' && b.input?.subject) {
    s.tasks.set(b.id, { name: clip(b.input.subject, 90), done: false });
  }
  while (s.tasks.size > MAX_TASKS) s.tasks.delete(s.tasks.keys().next().value);
  if (ASKING.has(b.name)) {
    const q = b.name === 'ExitPlanMode' ? 'תוכנית מחכה לאישור שלך' : b.input?.questions?.[0]?.question;
    finish(s, clip(q || 'יש שאלה שמחכה לך', QUESTION_MAX));
  }
}

function onAssistant(s, o, at, isAgent) {
  const m = o.message || {};
  // One reply is logged as several lines that repeat its usage: keep the last.
  if (m.id && m.usage) {
    s.usage.set(m.id, {
      fresh: (m.usage.input_tokens || 0) + (m.usage.cache_creation_input_tokens || 0) + (m.usage.output_tokens || 0),
      cached: m.usage.cache_read_input_tokens || 0,
    });
  }
  startWork(s, at);
  const blocks = Array.isArray(m.content) ? m.content : [];
  for (const b of blocks) if (b.type === 'tool_use') onToolUse(s, b);
  if (m.stop_reason === 'end_turn' && blocks.some((b) => b.type === 'text')) {
    finish(s, isAgent ? null : closingQuestion(textOf(blocks))); // an agent reports to the lead, not to the user
  }
}

// isAgent: the file is a sub-agent's own log, where every line is marked as sidechain.
export function applyLine(s, line, isAgent = false) {
  let o;
  try { o = JSON.parse(line); } catch { return; }
  if (!o || typeof o !== 'object') return;
  if (o.sessionId) s.sessionId ??= o.sessionId;
  if (o.cwd) s.cwd ??= o.cwd;
  if (o.type === 'custom-title' && o.customTitle) s.title = clip(o.customTitle, 90);
  if (o.type === 'ai-title' && o.aiTitle) s.title ??= clip(o.aiTitle, 90);
  if (o.isSidechain && !isAgent) return; // sub-agents are not the team lead
  const at = Date.parse(o.timestamp) || null;
  if (at) s.lastAt = at;
  if (o.type === 'user') onUser(s, o, at);
  else if (o.type === 'assistant') onAssistant(s, o, at, isAgent);
  else if (o.type === 'system' && o.subtype === 'turn_duration' && s.state === 'working') finish(s);
}

export function summarize(s, now, touchedAt) {
  const STALE = 15 * 60e3, WAIT_LIMIT = 24 * 3600e3;
  let state = s.state;
  const quiet = now - Math.max(s.lastAt || 0, touchedAt || 0);
  if (state === 'working' && quiet > STALE) state = 'idle'; // window closed mid-work
  if (state === 'waiting' && quiet > WAIT_LIMIT) state = 'idle';
  let fresh = 0, cached = 0;
  for (const u of s.usage.values()) { fresh += u.fresh; cached += u.cached; }
  return {
    sessionId: s.sessionId,
    state,
    since: state === 'working' ? s.since : null,
    lastAt: s.lastAt,
    action: state === 'working' ? s.action : null,
    question: state === 'waiting' ? s.question : null,
    title: s.title,
    tokens: { fresh, cached },
    tasks: [...s.tasks.values()].reverse(),
    skills: [...s.skills],
  };
}
