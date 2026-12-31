import { Office } from './office.js';

const $ = (s) => document.querySelector(s);
// Text goes in as text nodes only, so nothing from the logs can become markup.
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
// Feminine and masculine forms.
const STATE = { working: ['עובדת', 'עובד'], waiting: ['מחכה לך', 'מחכה לך'], idle: ['פנויה', 'פנוי'] };
const ACTION = {
  edit: ['עורכת קבצים', 'עורך קבצים'], read: ['קוראת קבצים', 'קורא קבצים'], run: ['מריצה פקודה', 'מריץ פקודה'],
  delegate: ['מחלקת משימה לצוות', 'מחלק משימה לצוות'], web: ['מחפשת ברשת', 'מחפש ברשת'], plan: ['מסדרת משימות', 'מסדר משימות'],
  skill: ['מפעילה סקיל', 'מפעיל סקיל'], tool: ['עובדת עם כלי מחובר', 'עובד עם כלי מחובר'], think: ['חושבת', 'חושב'], work: ['עובדת', 'עובד'],
};
const say = (p, pair) => pair[p.gender === 'm' ? 1 : 0];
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
  onRoom: (id) => { select(null); office.showRoom(id); },
  onPerson: (room, person) => select(room, person),
  onReady: () => { $('#loading').hidden = true; if (state) office.update(state); },
  onError: () => { $('#loading').textContent = 'התצוגה התלת־ממדית לא נטענה. התפריט ממשיך לעבוד.'; },
  makeAlert: (room) => {
    const b = el('button', { className: 'alert', onclick: () => select(room.id, 'lead') }, el('b', {}, '!'), el('span', {}, `${room.name} מחכה לך`));
    $('main').append(b);
    return b;
  },
});

function openMenu(open) {
  $('#menu').classList.toggle('open', open);
  $('#menuBtn').setAttribute('aria-expanded', open);
}
function select(room, person) {
  selected = room ? { room, person } : null;
  if (room) office.showPerson(room, person);
  openMenu(false);
  draw(true);
}

const clockEl = (since) => { const n = el('span', { className: 'clock' }, clock(since)); n.dataset.since = since; return n; };
const ask = (q) => el('p', { className: 'ask' }, 'מחכה לתשובה שלך', el('span', {}, q));

// White text only where it is readable.
const dark = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2); return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2; };

function drawTeams() {
  $('#teams').replaceChildren(...state.rooms.map((r) => {
    const head = el('button', { className: 'head', onclick: () => { select(null); office.showRoom(r.id); } }, el('span', {}, el('b', {}, r.name), el('small', {}, r.subtitle)));
    const box = el('div', { className: 'team' }, head, r.waiting && ask(r.waiting),
      ...r.people.map((p) => {
        const b = el('button', { className: `person ${p.state}`, onclick: () => select(r.id, p.id) },
          el('span', { className: 'dot' }), el('b', {}, p.name),
          p.since ? clockEl(p.since) : el('span', {}),
          el('span', { className: 'meta' }, `${p.role} · ${r.connected ? say(p, STATE[p.state]) : 'אין יומן מחובר'}`));
        b.setAttribute('aria-current', selected?.person === p.id && selected.room === r.id);
        return b;
      }));
    box.style.setProperty('--c', r.color);
    box.style.setProperty('--t', dark(r.color) ? '#fff' : '#1E2A44');
    return box;
  }));
}

function drawFolders() {
  const box = $('#folders'), loose = state.folders.filter((f) => !f.room).length;
  box.hidden = !state.folders.length;
  box.querySelector('summary').textContent = loose ? `תיקיות (${loose} בלי חדר)` : 'תיקיות';
  if (!state.rooms.some((r) => r.connected) && !box.dataset.seen) { box.open = true; box.dataset.seen = 1; }
  if (box.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return; // do not close an open list
  box.querySelector('ul').replaceChildren(...state.folders.map((f) => {
    const pick = el('select', {}, el('option', { value: '' }, 'בלי חדר'), ...state.rooms.map((r) => el('option', { value: r.id }, r.name)));
    pick.value = f.room || '';
    pick.setAttribute('aria-label', `חדר עבור ${f.name}`);
    pick.onchange = async () => {
      const ok = await send('/api/assign', { cwd: f.cwd, room: pick.value || null });
      pick.blur();
      if (ok) poll(); else pick.value = f.room || '';
    };
    return el('li', {}, el('span', { title: f.cwd, dir: 'ltr' }, f.name), pick);
  }));
}

const send = (url, body) => fetch(url, { method: 'POST', body: JSON.stringify(body ?? {}) }).then((r) => r.ok, () => false);
const when = (t) => new Date(t).toLocaleString('he-IL', { ...(t - serverNow() > 20 * 3600e3 ? { weekday: 'long' } : {}), hour: '2-digit', minute: '2-digit' });

// Shown only with real numbers from Claude Code.
function drawUsage() {
  const box = $('#usage'), u = state.usage;
  box.hidden = !u;
  if (!u) return;
  box.title = `עודכן ${ago(u.at)}`;
  box.replaceChildren(...[['5 שעות', u.five], ['שבוע', u.week]].filter(([, w]) => w).map(([name, w]) => {
    const used = Math.round(w.used);
    const m = el('meter', { min: 0, max: 100, high: 80, value: used });
    m.setAttribute('aria-label', `ניצול ${name}`);
    return el('div', {}, el('span', {}, el('b', {}, `${name}: ${used}%`), ` מתחדש ${when(w.resets)}`), m);
  }));
}

function drawLink() {
  const l = state.link || {}, on = l.usage || l.prompts;
  $('#link').textContent = on ? 'ניתוק מ־Claude Code' : 'חיבור מד ניצול ובקשות אישור';
  $('#linkOn').hidden = on; $('#linkOff').hidden = !on;
  $('#linkOther').hidden = !l.otherStatusLine;
  $('#linkGo').textContent = on ? 'לנתק' : 'לחבר';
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
  const now = !room.connected ? 'עוד לא מחובר יומן לחדר הזה' : p.state === 'working' ? say(p, ACTION[p.action] || STATE.working) : say(p, STATE[p.state]);
  card.replaceChildren(
    el('header', {}, el('div', {}, el('h2', {}, p.name), el('p', { className: 'sub' }, `${p.role} · ${room.name}`)), close),
    ...[
      p.question && ask(p.question),
      el('h3', {}, 'עכשיו'), el('p', {}, now), p.title && el('p', { className: 'sub' }, p.title), p.parallel > 1 && el('p', { className: 'sub' }, `${p.parallel} משימות במקביל`),
      el('dl', {},
        ...row('זמן עבודה', p.since ? clockEl(p.since) : `לא ${say(p, STATE.working)} כרגע`),
        ...row('פעילות אחרונה', ago(p.lastAt)),
        ...(p.tokens ? row(p.id === 'lead' ? 'טוקנים בשיחה' : 'טוקנים לאחרונה', num.format(p.tokens.fresh)) : []),
        ...(p.tokens?.cached ? row('נקראו מהמטמון', num.format(p.tokens.cached)) : [])),
      el('h3', {}, 'משימות אחרונות'),
      p.tasks.length ? list(p.tasks.map((t) => `${t.name}${t.done ? '' : ' (בעבודה)'}`)) : el('p', { className: 'sub' }, 'אין משימות עם שם'),
      el('h3', {}, 'סקילים'),
      p.skills.length ? list(p.skills) : el('p', { className: 'sub' }, 'לא הופעלו'),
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
  const waits = state.rooms.filter((r) => r.waiting).length;
  $('#menuBtn').textContent = waits ? `צוותים (${waits} מחכים)` : 'צוותים';
  $('#menuBtn').classList.toggle('red', waits > 0);
  drawTeams(); drawFolders(); drawUsage(); drawLink(); drawCard();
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
$('#allBtn').onclick = () => { select(null); office.showAll(); };
$('#menuBtn').onclick = () => openMenu(!$('#menu').classList.contains('open'));
$('#link').onclick = () => { $('#linkError').hidden = true; $('#linkDialog').showModal(); };
$('#linkGo').onclick = async () => {
  const on = state.link?.usage || state.link?.prompts;
  const ok = await send(on ? '/api/disconnect' : '/api/connect');
  $('#linkError').hidden = ok;
  if (ok) { $('#linkDialog').close(); poll(); }
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { openMenu(false); select(null); } });
poll();
