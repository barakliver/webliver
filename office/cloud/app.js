import { Office } from './office.js';
import { CHIEF, MANAGER, ROOMS } from './rooms.js';

// A person is named everywhere by one key: room and person.
const keyOf = (room, person) => `${room}.${person}`;
const TEAMS = [CHIEF, ...ROOMS];
const everyone = TEAMS.flatMap((room) => room.people.map((p) => ({ ...p, person: p.id, id: keyOf(room.id, p.id), room })));
// The owner writes to the chief only; the chief hands work to everyone else.
const BOSS = keyOf(CHIEF.id, CHIEF.people[0].id), boss = CHIEF.people[0];
const byKey = new Map(everyone.map((p) => [p.id, p]));

const $ = (s) => document.querySelector(s);
// Saved text goes in as text nodes only, so it can never become markup.
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null && k !== false));
  return n;
};
const say = (p, f, m) => (p.gender === 'm' ? m : f);
const STATE = { working: ['עובדת', 'עובד'], waiting: ['מחכה לך', 'מחכה לך'], idle: ['פנויה', 'פנוי'], dancing: ['רוקדת', 'רוקד'] };
const STATUS = { sent: 'נשלחה, מחכה להתחלה', working: 'בעבודה', waiting: 'מחכה לתשובה שלך', answered: 'התשובה נשלחה', done: 'הסתיימה', failed: 'לא הושלמה' };
const OPEN = ['sent', 'working', 'waiting', 'answered'];
const QUIET = 30 * 60e3; // after this long without an update, say so
const ago = (t) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60e3));
  if (m < 1) return 'עכשיו';
  if (m < 60) return `לפני ${m} דק׳`;
  return new Date(t).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const clock = (since) => {
  const s = Math.max(0, Math.floor((Date.now() - since) / 1000)), p = (n) => String(n).padStart(2, '0'), h = Math.floor(s / 3600);
  return (h ? `${h}:` : '') + `${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
};
const clockEl = (since) => { const n = el('span', { className: 'clock' }, clock(since)); n.dataset.since = since; return n; };

let db = null, comments = null, reach = 'off', loaded = false, dbError = '';
let shown = null; // the question on the open card
let tasks = [], live = {}, selected = null, sending = false;
const drafts = {}; // unsent text for each person

const office = new Office($('#scene'), {
  onRoom: (id) => { select(null); office.showRoom(id); },
  onPerson: (room, id) => select(keyOf(room, id)),
  onReady: () => { $('#loading').hidden = true; report({ scene: 'ok' }); draw(); },
  onError: () => { report({ scene: 'failed' }); $('#loading').textContent = 'התצוגה התלת־ממדית לא נטענה. התפריט ממשיך לעבוד.'; },
  makeAlert: (room) => {
    const b = el('button', { className: 'alert', onclick: () => select(asking(room.id)?.to || keyOf(room.id, room.people[0].id)) }, el('b', {}, '!'), el('span', {}, `${room.name} מחכה לך`));
    $('main').append(b);
    return b;
  },
});

const asking = (room) => tasks.find((t) => t.status === 'waiting' && t.question && byKey.get(t.to)?.room.id === room);
const questionFor = (id) => tasks.find((t) => t.status === 'waiting' && t.question && t.to === id);
function people() {
  return everyone.map((p) => {
    const l = live[p.id] || {}, q = questionFor(p.id);
    const state = q ? 'waiting' : l.danceUntil > Date.now() ? 'dancing' : l.state === 'working' ? 'working' : 'idle';
    return { ...p, state, question: q?.question, title: state === 'working' ? l.title : null, since: state === 'working' ? l.since : null, at: l.at };
  });
}

function openMenu(open) { $('#menu').classList.toggle('open', open); $('#menuBtn').setAttribute('aria-expanded', open); }
function select(id) {
  if (selected) drafts[selected] = $('#text').value;
  selected = id;
  if (id) { $('#text').value = drafts[id] || ''; office.showPerson(byKey.get(id).room.id, byKey.get(id).person); note(''); checkReach(); }
  openMenu(false); draw();
}
function note(text, bad) { const n = $('#note'); n.textContent = text; n.hidden = !text; n.classList.toggle('bad', !!bad); }

// Only plain https links become links.
const rich = (text) => String(text).split(/(https:\/\/[^\s<>"')\]]+)/).map((s, i) => (i % 2 ? el('a', { href: s, target: '_blank', rel: 'noopener', dir: 'ltr' }, s) : s));
const ask = (q) => el('p', { className: 'ask' }, 'מחכה לתשובה שלך', el('span', {}, String(q)));
// Who is working on it, each name opening that person's card.
function crewEl(list) {
  return list.length > 0 && el('ul', { className: 'crew' }, ...list.map((t) => el('li', {},
    el('button', { type: 'button', onclick: () => select(t.to) }, el('b', {}, byKey.get(t.to)?.name || ''), ` · ${STATUS[t.status] || ''}`, el('br'), String(t.text ?? '')))));
}
function taskEl(t, withName) {
  const who = byKey.get(t.to)?.name;
  return el('article', { className: 'task' }, el('b', {}, String(t.text ?? '')),
    el('p', { className: 'sub' }, `${withName && who ? `${who} · ` : ''}${STATUS[t.status] || ''} · ${ago(t.doneAt || t.at)}`),
    t.result && el('p', { className: 'result' }, ...rich(t.result)),
    crewEl(tasks.filter((x) => x.parent === t.id)));
}

// White text only where it is readable.
const dark = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2); return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2; };
// Income appears only when a real figure was saved, never an estimate.
function goalEl(goal) {
  const { income, incomeMonth } = live[BOSS] || {}, known = Number.isFinite(income);
  const nis = (n) => `${n.toLocaleString('he-IL')} ₪`;
  const bar = known && el('progress', { max: goal, value: Math.min(income, goal) });
  if (bar) bar.setAttribute('aria-label', 'התקדמות ליעד');
  return el('div', { className: 'goal' }, el('b', {}, `היעד: ${nis(goal)} בחודש`), bar,
    el('span', {}, known ? `נכנס ב${incomeMonth || 'חודש'}: ${nis(income)}` : 'הכנסה בפועל: עוד לא הוזנה'));
}
function drawTeam(list) {
  $('#teams').replaceChildren(...TEAMS.map((room) => {
    const waiting = asking(room.id);
    const box = el('div', { className: 'team' },
      el('button', { className: 'head', onclick: () => { select(null); office.showRoom(room.id); } }, el('span', {}, el('b', {}, room.name), el('small', {}, room.subtitle))),
      room.goal && goalEl(room.goal),
      waiting && ask(waiting.question),
      ...list.filter((p) => p.room === room).map((p) => {
        const b = el('button', { className: `person ${p.state}`, onclick: () => select(p.id) },
          el('span', { className: 'dot' }), el('b', {}, p.name), p.since ? clockEl(p.since) : el('span', {}),
          el('span', { className: 'meta' }, `${p.role} · ${say(p, ...STATE[p.state])}`));
        b.setAttribute('aria-current', selected === p.id);
        return b;
      }));
    box.style.setProperty('--c', room.color); box.style.setProperty('--t', dark(room.color) ? '#fff' : '#1E2A44');
    return box;
  }));
  $('#tasks').replaceChildren(...(tasks.length ? tasks.slice(0, 20).map((t) => taskEl(t, true))
    : [el('p', { className: 'sub' }, dbError || (loaded ? `עוד אין משימות. כתוב ל${boss.name} מה לעשות.` : 'טוען משימות…'))]));
}

function drawCard(list) {
  const p = list.find((x) => x.id === selected);
  $('#card').hidden = !p;
  office.setInset(p && innerWidth > 760 ? 336 : 0, p && innerWidth <= 760 ? 0.6 : 0);
  if (!p) return;
  if (p.question && p.question !== shown) note('');
  shown = p.question;
  const close = el('button', { className: 'close', onclick: () => select(null) }, '×');
  close.setAttribute('aria-label', 'סגירת הכרטיס');
  $('#top').replaceChildren(
    el('header', {}, el('div', {}, el('h2', {}, p.name), el('p', { className: 'sub' }, `${p.role} · ${p.room.name}`)), close),
    p.question ? ask(p.question) : el('p', {}, p.title || say(p, ...STATE[p.state]), p.since && ' · ', p.since && clockEl(p.since)),
    ...(p.state === 'working' && p.at && Date.now() - p.at > QUIET ? [el('p', { className: 'sub' }, `אין עדכון חדש. העדכון האחרון: ${ago(p.at)}`)] : []));
  $('#give').hidden = p.id !== BOSS && !p.question;
  $('#giveLabel').textContent = p.question ? 'התשובה שלך' : `משימה ל${p.name}`;
  $('#text').placeholder = p.question ? '' : 'מה לעשות?';
  $('#go').textContent = sending ? 'שולח…' : p.question ? 'שליחת תשובה' : 'שליחת משימה';
  $('#go').disabled = sending;
  const mine = tasks.filter((t) => t.to === p.id).slice(0, 8);
  $('#more').replaceChildren(...($('#give').hidden ? [el('button', { className: 'btn', id: 'ask', onclick: () => select(BOSS) }, `לכתוב ל${boss.name}`)] : []), el('h3', {}, 'משימות אחרונות'), ...(mine.length ? mine.map((t) => taskEl(t)) : [el('p', { className: 'sub' }, 'עוד אין')]),
    el('h3', {}, 'הגדרת תפקיד'), el('p', {}, p.about));
}

function draw() {
  const list = people(), active = list.filter((p) => p.state === 'working').length, waits = tasks.filter((t) => t.status === 'waiting').length, queued = tasks.filter((t) => t.status === 'sent').length;
  $('#count').textContent = dbError || (!loaded ? 'טוען…' : waits ? 'יש שאלה שמחכה לך' : active === 1 ? 'עובד פעיל אחד' : active ? `${active} עובדים פעילים` : queued ? 'משימה נשלחה, מחכה להתחלה' : 'כולם פנויים');
  $('#menuBtn').textContent = waits ? 'צוותים (מחכים לך)' : 'צוותים';
  $('#menuBtn').classList.toggle('red', waits > 0);
  drawTeam(list); drawCard(list);
  const scene = (room) => ({ ...room, waiting: asking(room.id)?.question || null, people: list.filter((p) => p.room === room).map((p) => ({ ...p, id: p.person })) });
  office.update({ manager: MANAGER, chief: scene(CHIEF), rooms: ROOMS.map(scene) });
}

// Technical state only, so the managing session can see why a message did not arrive.
const seen = { opened: Date.now(), width: innerWidth };
let reporting = Promise.resolve();
function report(more) {
  Object.assign(seen, more, { reach, comments: !!comments, at: Date.now() });
  if (db) reporting = reporting.then(() => db.doc('diag/page').set({ ...seen })).catch(() => {});
}

const SAVED = 'המשימה נשמרה, אבל הדף לא הצליח להעיר את Claude. כתוב בשיחה שמנהלת את המשרד: יש משימה';
async function checkReach() {
  if (!comments) return;
  const before = reach;
  try { reach = await comments.canSendToClaude(); } catch (e) { reach = `error ${e?.code || ''}`; }
  if (reach !== before) report();
}

$('#give').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('#text').value.trim(), to = selected, p = byKey.get(to);
  if (sending) return;
  if (!text) return note('כתוב קודם מה לעשות.', true);
  if (!db) return note('הנתונים עוד לא נטענו. חכה רגע ונסה שוב.', true);
  const q = questionFor(to), id = q?.id || `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, ref = db.doc(`tasks/${id}`);
  sending = true; note(''); draw();
  // The row is saved whatever happens to the message, so no task is lost.
  const saved = (q ? ref.update({ status: 'answered', answer: text, answeredAt: Date.now() }) : ref.set({ to, text, status: 'sent', at: Date.now() })).then(() => true, (err) => { report({ save: String(err?.code || err) }); return false; });
  const waiting = setTimeout(() => note('מחכה לאישור שלך לשליחה. חפש חלון אישור בדף.'), 6000);
  let thread = null, code = '';
  if (comments) {
    try {
      const body = q ? `תשובה לשאלה של ${p.name} [${id}]\n\n${text}` : `משימה ל${p.name}, ${p.role}, חדר ${p.room.name} [${id}]\n\n${text}`;
      const target = q?.thread ? { threadId: q.thread } : { anchor: await comments.anchorFor($('#give')) };
      thread = (await comments.sendToClaude({ ...target, text: body })).threadId;
    } catch (err) { code = String(err?.code || err); }
  } else code = 'no_comments';
  clearTimeout(waiting);
  const ok = await saved;
  report({ send: code || 'ok' });
  if (ok && thread && !q?.thread) ref.update({ thread }).catch(() => {});
  if (ok || thread) { drafts[to] = ''; if (selected === to) $('#text').value = ''; }
  sending = false; draw();
  if (selected !== to) return;
  if (thread) note(q ? 'התשובה נשלחה.' : 'המשימה נשלחה. העבודה תתחיל בקרוב.');
  else if (ok) note(SAVED, true);
  else note('לא נשלח. הטקסט נשאר כאן, אפשר לנסות שוב.', true);
};
$('#chiefBtn').textContent = `לכתוב ל${boss.name}`;
$('#chiefBtn').onclick = () => select(BOSS);
$('#allBtn').onclick = () => { select(null); office.showAll(); };
$('#menuBtn').onclick = () => openMenu(!$('#menu').classList.contains('open'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { openMenu(false); select(null); } });
setInterval(() => document.querySelectorAll('[data-since]').forEach((n) => { n.textContent = clock(+n.dataset.since); }), 1000);
// Back to normal when a dance is over.
let dancing = 0;
setInterval(() => { const n = Object.values(live).filter((l) => l.danceUntil > Date.now()).length; if (n !== dancing) { dancing = n; draw(); } }, 2000);
setInterval(() => { if (!document.hidden && selected) checkReach(); }, 30e3);

// A new version reloads the page: keep unsent text and the open card.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ selected, drafts: selected ? { ...drafts, [selected]: $('#text').value } : drafts }));
const restore = (d) => { if (d?.drafts) Object.assign(drafts, d.drafts); if (byKey.has(d?.selected)) select(d.selected); };
if (hot?.ready) hot.ready(restore);
draw();

const slow = setTimeout(() => { if (!loaded) { dbError = 'הנתונים לא נטענו. רענן את הדף.'; draw(); } }, 15e3);
const fail = () => { dbError = 'אין קשר לנתונים. רענן את הדף.'; draw(); };
window.claude?.use('db').then((d) => {
  db = d; report();
  if (!db) return fail();
  const got = () => { loaded = true; dbError = ''; clearTimeout(slow); draw(); };
  db.collection('tasks').orderBy('at', 'desc').limit(150).onSnapshot((s) => { tasks = s.docs.map((x) => ({ ...x.data(), id: x.id })); got(); }, fail);
  db.collection('people').onSnapshot((s) => { live = Object.fromEntries(s.docs.map((x) => [x.id, x.data()])); draw(); }, fail);
});
window.claude?.use('comments').then((c) => { comments = c; report(); checkReach(); });
