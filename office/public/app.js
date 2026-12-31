import { Office } from './office.js';

const $ = (s) => document.querySelector(s);
// Text goes in as text nodes only, so nothing from the logs can become markup.
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
const STATE = { working: 'עובדת', waiting: 'מחכה לך', idle: 'פנויה' };
const num = new Intl.NumberFormat('he-IL');
const ago = (t) => {
  if (!t) return 'אין';
  const m = Math.max(0, Math.round((serverNow() - t) / 60000));
  if (m < 1) return 'עכשיו';
  if (m < 60) return `לפני ${m} דק׳`;
  return new Date(t).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const clock = (since) => {
  const s = Math.max(0, Math.floor((serverNow() - since) / 1000));
  const p = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return (h ? `${h}:` : '') + `${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
};

let state = null, skew = 0, selected = null, drawn = '';
const serverNow = () => Date.now() + skew;

const office = new Office($('#scene'), {
  onRoom: (id) => { office.focusRoom(id); },
  onPerson: (room, person) => select(room, person),
  onReady: () => { $('#loading').hidden = true; if (state) office.update(state); },
  onError: () => { $('#loading').textContent = 'התצוגה התלת־ממדית לא נטענה. התפריט ממשיך לעבוד.'; },
  alert: $('#alert'),
});

function openMenu(open) {
  $('#menu').classList.toggle('open', open);
  $('#menuBtn').setAttribute('aria-expanded', open);
}
function select(room, person) {
  selected = room ? { room, person } : null;
  if (room) office.focusRoom(room);
  openMenu(false);
  draw(true);
}

const clockEl = (since) => { const n = el('span', { className: 'clock' }, clock(since)); n.dataset.since = since; return n; };
const ask = (q) => el('p', { className: 'ask' }, 'מחכה לתשובה שלך', el('span', {}, q));

function drawTeams() {
  $('#teams').replaceChildren(...state.rooms.map((r) => {
    const head = el('button', { className: 'head', onclick: () => { office.focusRoom(r.id); openMenu(false); } }, el('span', {}, el('b', {}, r.name), el('small', {}, r.subtitle)));
    const box = el('div', { className: 'team' }, head, r.waiting && ask(r.waiting),
      ...r.people.map((p) => {
        const b = el('button', { className: `person ${p.state}`, onclick: () => select(r.id, p.id) },
          el('span', { className: 'dot' }), el('b', {}, p.name),
          p.since ? clockEl(p.since) : el('span', {}),
          el('span', { className: 'meta' }, `${p.role} · ${r.connected ? STATE[p.state] : 'אין יומן מחובר'}`));
        b.setAttribute('aria-current', selected?.person === p.id && selected.room === r.id);
        return b;
      }));
    box.style.setProperty('--c', r.color);
    return box;
  }));
}

function drawLoose() {
  const box = $('#loose'), list = state.unassigned, room = state.rooms[0];
  box.hidden = !list.length;
  box.querySelector('summary').textContent = `תיקיות בלי חדר (${list.length})`;
  if (!room.connected && !box.dataset.seen) { box.open = true; box.dataset.seen = 1; }
  box.querySelector('ul').replaceChildren(...list.map((f) => {
    const name = el('span', { title: f.cwd, dir: 'auto' }, f.name);
    const b = el('button', {}, `ל־${room.name}`);
    b.setAttribute('aria-label', `לשייך את ${f.name} לחדר ${room.name}`);
    b.onclick = async () => {
      b.disabled = true;
      const res = await fetch('/api/assign', { method: 'POST', body: JSON.stringify({ cwd: f.cwd, room: room.id }) }).catch(() => null);
      if (res?.ok) poll(); else { b.disabled = false; b.textContent = 'לא נשמר, נסה שוב'; }
    };
    return el('li', {}, name, b);
  }));
}

function drawCard() {
  const card = $('#card');
  const room = state.rooms.find((r) => r.id === selected?.room);
  const p = room?.people.find((x) => x.id === selected.person);
  card.hidden = !p;
  office.setInset(p && innerWidth > 760 ? 336 : 0, p && innerWidth <= 760 ? 0.55 : 0);
  if (!p) return;
  const close = el('button', { className: 'close', onclick: () => select(null) }, '×');
  close.setAttribute('aria-label', 'סגירת הכרטיס');
  const row = (k, v) => [el('dt', {}, k), el('dd', {}, v)];
  const list = (items) => el('ul', {}, ...items.map((t) => el('li', {}, t)));
  const now = !room.connected ? 'עוד לא מחובר יומן לחדר הזה' : p.state === 'working' ? p.action || 'עובדת' : STATE[p.state];
  card.replaceChildren(
    el('header', {}, el('div', {}, el('h2', {}, p.name), el('p', { className: 'sub' }, `${p.role} · ${room.name}`)), close),
    ...[
      p.question && ask(p.question),
      el('h3', {}, 'עכשיו'), el('p', {}, now), p.title && el('p', { className: 'sub' }, p.title),
      el('dl', {},
        ...row('זמן עבודה', p.since ? clockEl(p.since) : 'לא עובדת כרגע'),
        ...row('פעילות אחרונה', ago(p.lastAt)),
        ...(p.tokens ? row('טוקנים בשיחה', num.format(p.tokens.fresh)) : []),
        ...(p.tokens?.cached ? row('נקראו מהמטמון', num.format(p.tokens.cached)) : [])),
      el('h3', {}, 'משימות אחרונות'),
      p.tasks.length ? list(p.tasks.map((t) => `${t.name}${t.done ? '' : ' (בעבודה)'}`)) : el('p', { className: 'sub' }, 'אין משימות עם שם בשיחה הזו'),
      el('h3', {}, 'סקילים'),
      p.skills.length ? list(p.skills) : el('p', { className: 'sub' }, 'לא הופעלו בשיחה הזו'),
      el('h3', {}, 'הגדרת תפקיד'), el('p', {}, p.about),
    ].filter(Boolean));
}

function draw(force) {
  if (!state) return;
  const { now, ...rest } = state;
  const key = JSON.stringify([rest, selected]);
  if (key === drawn && !force) return;
  drawn = key;
  const active = state.rooms.flatMap((r) => r.people).filter((p) => p.state === 'working').length;
  $('#count').textContent = state.logsMissing ? 'לא נמצאו יומני Claude Code במחשב הזה' : active === 1 ? 'עובד פעיל אחד' : active ? `${active} עובדים פעילים` : 'אין עובדים פעילים';
  drawTeams(); drawLoose(); drawCard();
}

// Ask for data only while the page is visible.
let timer = 0, busy = false;
async function poll() {
  clearTimeout(timer);
  if (document.hidden || busy) return;
  busy = true;
  try {
    const res = await fetch('/api/state');
    if (!res.ok) throw new Error(res.status);
    state = await res.json();
    skew = state.now - Date.now();
    draw(); office.update(state);
  } catch {
    $('#count').textContent = 'אין קשר לשרת. בדוק שהחלון של start.bat פתוח.';
    drawn = '';
  }
  busy = false;
  timer = setTimeout(poll, 2000);
}
document.addEventListener('visibilitychange', poll);
setInterval(() => document.querySelectorAll('[data-since]').forEach((n) => { n.textContent = clock(+n.dataset.since); }), 1000);
$('#allBtn').onclick = () => { selected = null; office.focusRoom(null); draw(true); };
$('#menuBtn').onclick = () => openMenu(!$('#menu').classList.contains('open'));
$('#alert').onclick = () => { const r = state.rooms.find((x) => x.waiting); if (r) select(r.id, r.people[0].id); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { openMenu(false); select(null); } });
poll();
