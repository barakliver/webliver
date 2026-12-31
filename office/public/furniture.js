import * as T from 'three';
import { BLUE, DARKWOOD, DEEP, FONT, GREEN, GREY, INK, PAPER, SOFT, WOOD, ball, box, canvasTexture, group, mesh, paint, picture, tube } from './kit.js';

const steel = () => paint('#B4BAC6', 0.35, 0.6);

export function plant(g, x, z, k = 1) {
  const p = group(g, x, z); p.scale.setScalar(k);
  tube(p, 0.2, 0.15, 0.36, PAPER, 0, 0.18, 0, 24);
  const leaf = new T.SphereGeometry(1, 10, 7);
  for (let i = 0; i < 16; i++) {
    const l = mesh(p, leaf.clone(), i % 3 ? GREEN : '#6A9A70'), len = 0.3 + (i % 4) * 0.06;
    l.scale.set(0.065, len, 0.018);
    l.rotation.set(0, -i * 2.4, 0); l.rotateZ(-(0.25 + (i % 5) * 0.17)); l.position.set(0, 0.36, 0); l.translateY(len);
  }
}

export function sofa(g, x, z, turn, seats, color) {
  const s = group(g, x, z, turn), w = seats * 0.75 + 0.3;
  box(s, w, 0.24, 0.8, color, 0, 0.24, 0); box(s, w, 0.45, 0.2, color, 0, 0.55, -0.34);
  for (const e of [-1, 1]) box(s, 0.16, 0.36, 0.8, color, e * (w / 2 - 0.08), 0.42, 0);
  for (let i = 0; i < seats; i++) box(s, 0.72, 0.1, 0.62, SOFT, (i - (seats - 1) / 2) * 0.75, 0.41, 0.07);
  for (const a of [-1, 1]) for (const b of [-0.3, 0.3]) box(s, 0.05, 0.13, 0.05, WOOD, a * (w / 2 - 0.1), 0.065, b);
}

export function shelf(g, x, z, turn, fill) {
  const s = group(g, x, z, turn);
  for (const y of [0.05, 0.6, 1.15, 1.7]) box(s, 1.5, 0.04, 0.36, WOOD, 0, y, 0);
  for (const e of [-1, 1]) box(s, 0.04, 1.7, 0.36, WOOD, e * 0.75, 0.87, 0);
  for (let r = 0; r < 3; r++) fill(s, 0.07 + r * 0.55, r);
}
export const books = (tones) => (s, y, r) => {
  for (let i = 0; i < 9 - r * 2; i++) {
    const h = 0.3 + ((i * 7 + r * 3) % 4) * 0.035;
    box(s, 0.09, h, 0.24, tones[(i + r) % tones.length], -0.62 + i * 0.115, y + h / 2, 0);
  }
};

export function monitor(g) {
  box(g, 0.66, 0.39, 0.03, INK, 0, 1.1, -0.145); box(g, 0.05, 0.2, 0.03, INK, 0, 0.84, -0.17); box(g, 0.24, 0.015, 0.16, INK, 0, 0.75, -0.16);
  box(g, 0.44, 0.018, 0.15, PAPER, 0, 0.752, 0.2);
  const c = document.createElement('canvas'); c.width = 256; c.height = 144;
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  mesh(g, new T.PlaneGeometry(0.62, 0.35), new T.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 1.1, -0.128).userData.live = true;
  return { ctx: c.getContext('2d'), tex };
}

// Small picture that stands beside the heart. The logo itself is never touched.
export function icon(kind, color) {
  return canvasTexture(256, 256, (c) => {
    c.strokeStyle = c.fillStyle = color; c.lineWidth = 14; c.lineCap = c.lineJoin = 'round';
    const line = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    if (kind === 'contracts') {
      c.strokeRect(48, 24, 160, 208); line(80, 72, 176, 72); line(80, 108, 176, 108);
      c.beginPath(); c.moveTo(78, 184); c.bezierCurveTo(100, 120, 116, 220, 132, 172); c.bezierCurveTo(144, 140, 150, 206, 180, 176); c.stroke();
    } else if (kind === 'charts') {
      line(30, 24, 30, 228, 232, 228); [[70, 90], [122, 140], [174, 180]].forEach(([x, h]) => c.fillRect(x, 214 - h, 34, h));
    } else if (kind === 'planning') {
      [56, 128, 200].forEach((y, i) => { if (i < 2) line(28, y, 48, y + 20, 80, y - 20); else c.strokeRect(32, y - 20, 40, 40); line(112, y, 228, y); });
    } else if (kind === 'bakery') {
      c.beginPath(); c.moveTo(40, 208); c.lineTo(40, 128); c.bezierCurveTo(0, 60, 80, 40, 128, 48); c.bezierCurveTo(176, 40, 256, 60, 216, 128); c.lineTo(216, 208); c.closePath(); c.fill();
      c.strokeStyle = '#D9822B'; line(88, 92, 72, 132); line(136, 88, 120, 128); line(184, 92, 168, 132);
    } else if (kind === 'studio') {
      c.strokeRect(28, 84, 200, 136); line(84, 84, 100, 52, 156, 52, 172, 84);
      c.beginPath(); c.arc(128, 152, 44, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(108, 172); c.quadraticCurveTo(104, 128, 152, 130); c.quadraticCurveTo(156, 176, 108, 172); c.fill();
    }
  });
}

const frame = (g, w, h, x, y, z, m = INK) => { box(g, w + 0.1, h + 0.1, 0.04, m, x, y, z); };

// Fitting furniture per room. Coordinates are inside the room; `block` keeps walkers out.
export const THEMES = {
  leads(g, z, block) {
    frame(g, 2, 1.1, 0.75, 1.5, z); box(g, 2, 1.1, 0.02, PAPER, 0.75, 1.5, z + 0.025);
    [4, 3, 2].forEach((n, c) => { for (let i = 0; i < n; i++) box(g, 0.5, 0.17, 0.02, [BLUE, SOFT, DEEP][c], 0.12 + c * 0.63, 1.9 - i * 0.24, z + 0.045); });
    shelf(g, 4.1, -1.2, -Math.PI / 2, books([PAPER, DEEP, SOFT, INK])); block(3.85, -2, 4.4, -0.4);
    sofa(g, 3.85, 1.4, -Math.PI / 2, 2, DEEP); block(3.4, 0.4, 4.4, 2.4);
    plant(g, 3.9, 2.95);
  },
  contracts(g, z, block) {
    frame(g, 1.5, 1.05, 0.75, 1.5, z, SOFT);
    picture(g, canvasTexture(512, 360, (c) => {
      c.fillStyle = PAPER; c.fillRect(0, 0, 512, 360); c.fillStyle = SOFT;
      for (let i = 0; i < 7; i++) c.fillRect(50, 50 + i * 28, 300 + ((i * 53) % 110), 10);
      c.strokeStyle = DEEP; c.lineWidth = 8; c.beginPath(); c.moveTo(60, 305); c.bezierCurveTo(110, 230, 140, 350, 180, 290); c.bezierCurveTo(200, 260, 220, 320, 280, 285); c.stroke();
    }), 1.5, 1.05, 0.75, 1.5, z + 0.025, true);
    for (let i = 0; i < 3; i++) { // filing cabinets
      const zc = -1.9 + i * 0.62;
      box(g, 0.6, 1.3, 0.58, GREY, 4.1, 0.65, zc);
      for (let d = 0; d < 4; d++) { box(g, 0.02, 0.28, 0.52, '#A5ACBC', 3.79, 0.18 + d * 0.32, zc); box(g, 0.03, 0.03, 0.16, INK, 3.775, 0.24 + d * 0.32, zc); }
    }
    block(3.75, -2.25, 4.4, -0.3);
    box(g, 0.8, 0.95, 0.85, INK, 4, 0.475, 1.1); box(g, 0.02, 0.8, 0.7, DEEP, 3.59, 0.475, 1.1); // safe
    tube(g, 0.13, 0.13, 0.05, steel(), 3.56, 0.5, 1.1).rotation.z = Math.PI / 2; block(3.55, 0.6, 4.4, 1.6);
    plant(g, 3.9, 2.8);
  },
  charts(g, z, block) {
    frame(g, 2.3, 1.25, 0.65, 1.5, z);
    picture(g, canvasTexture(736, 400, (c) => { // decoration only: no numbers, so it cannot pass for data
      c.fillStyle = INK; c.fillRect(0, 0, 736, 400);
      [120, 190, 150, 240, 210, 280].forEach((h, i) => { c.fillStyle = i % 2 ? SOFT : BLUE; c.fillRect(40 + i * 62, 350 - h, 42, h); });
      c.lineWidth = 34; [[SOFT, 0, 2.4], [BLUE, 2.5, 4.4], [PAPER, 4.5, 6.2]].forEach(([k, a, b]) => { c.strokeStyle = k; c.beginPath(); c.arc(570, 200, 90, a, b); c.stroke(); });
    }), 2.3, 1.25, 0.65, 1.5, z + 0.025);
    const e = group(g, 3.7, 0.9, -0.9); // easel with colour chips
    box(e, 1, 0.75, 0.03, PAPER, 0, 1.15, 0.02); for (const s of [-1, 1]) box(e, 0.04, 1.6, 0.04, WOOD, s * 0.42, 0.8, -0.03);
    [BLUE, SOFT, DEEP, INK, WOOD, GREEN].forEach((c, i) => box(e, 0.24, 0.24, 0.02, c, -0.3 + (i % 3) * 0.3, 1.31 - Math.floor(i / 3) * 0.32, 0.04));
    block(3.2, 0.4, 4.3, 1.4);
    shelf(g, 4.1, -1.2, -Math.PI / 2, books([PAPER, BLUE, DEEP])); block(3.85, -2, 4.4, -0.4);
    plant(g, 3.9, 2.8);
  },
  planning(g, z, block) {
    frame(g, 2, 1.1, 0.75, 1.5, z, WOOD); box(g, 2, 1.1, 0.02, '#E4D3BC', 0.75, 1.5, z + 0.025); // pin board
    for (let i = 0; i < 8; i++) box(g, 0.34, 0.26 + (i % 3) * 0.06, 0.02, [PAPER, SOFT, BLUE, '#DCE3F1'][i % 4], 0.02 + (i % 4) * 0.49, 1.76 - Math.floor(i / 4) * 0.5, z + 0.045).rotation.z = (i % 3 - 1) * 0.05;
    tube(g, 0.65, 0.65, 0.05, PAPER, 3.7, 0.78, -0.9, 36); tube(g, 0.62, 0.72, 0.74, '#DCE3F1', 3.7, 0.38, -0.9, 36); block(3, -1.6, 4.4, -0.2);
    tube(g, 0.08, 0.06, 0.24, SOFT, 3.7, 0.92, -0.9);
    for (let i = 0; i < 12; i++) ball(g, 0.075, i % 3 ? PAPER : SOFT, 3.7 + Math.cos(i * 2.4) * 0.05 * Math.sqrt(i + 1), 1.12 + (i % 4) * 0.05, -0.9 + Math.sin(i * 2.4) * 0.05 * Math.sqrt(i + 1), 8);
    [[3.9, 0.17, 1.2, 0.5], [3.75, 0.45, 1.25, 0.34], [4.05, 0.14, 1.85, 0.36]].forEach(([x, y, zz, w], i) => { // gift boxes
      const c = [BLUE, SOFT, DEEP][i], h = [0.34, 0.24, 0.28][i];
      box(g, w, h, w, c, x, y, zz); box(g, w + 0.01, h + 0.01, 0.06, PAPER, x, y, zz); box(g, 0.06, h + 0.01, w + 0.01, PAPER, x, y, zz);
    });
    block(3.5, 0.9, 4.4, 2.1); plant(g, 3.9, 2.85);
  },
  bakery(g, z, block) {
    const crust = ['#C07A35', '#D39A55', '#A8642A'];
    const loaves = (s, y, r) => { for (let i = 0; i < 5; i++) { const l = ball(s, 1, crust[(i + r) % 3], -0.58 + i * 0.29, y + 0.09, 0); l.scale.set(0.12, 0.1, 0.17); } };
    shelf(g, 4.1, -1.5, -Math.PI / 2, loaves); block(3.85, -2.3, 4.4, -0.7);
    const w = group(g, 0.75, z + 0.18); for (const y of [1.15, 1.65]) { box(w, 2.1, 0.04, 0.32, WOOD, 0, y, 0); for (let i = 0; i < 7; i++) { const l = ball(w, 1, crust[i % 3], -0.87 + i * 0.29, y + 0.1, 0.02); l.scale.set(0.12, 0.1, 0.13); } }
    box(g, 1, 0.06, 1.5, WOOD, 3.8, 0.88, 0.9); for (const a of [-0.42, 0.42]) for (const b of [-0.66, 0.66]) box(g, 0.07, 0.85, 0.07, WOOD, 3.8 + a, 0.43, 0.9 + b);
    ball(g, 0.16, '#F1E2C6', 3.75, 0.98, 0.7).scale.y = 0.6; tube(g, 0.035, 0.035, 0.5, DARKWOOD, 3.75, 0.95, 1.2).rotation.x = Math.PI / 2; block(3.3, 0.1, 4.4, 1.7);
    for (const [x, zz, t] of [[3.75, 2.5, 0.2], [4.1, 2.9, -0.3]]) { const s = box(g, 0.45, 0.62, 0.3, '#E9DFCB', x, 0.31, zz); s.rotation.y = t; const b = box(g, 0.28, 0.12, 0.31, '#D9822B', x, 0.34, zz); b.rotation.y = t; } block(3.5, 2.3, 4.4, 3.1);
  },
  studio(g, z, block) {
    box(g, 2.1, 1.7, 0.03, '#DDE8D8', 0.65, 1.2, z + 0.02); tube(g, 0.06, 0.06, 2.3, GREY, 0.65, 2.1, z + 0.08).rotation.z = Math.PI / 2; // backdrop
    const c = group(g, 3.5, -0.9, -2.2); // camera on a tripod
    for (let i = 0; i < 3; i++) { const l = tube(c, 0.018, 0.018, 1.3, INK, Math.sin(i * 2.1) * 0.2, 0.62, Math.cos(i * 2.1) * 0.2, 8); l.rotation.set(-Math.cos(i * 2.1) * 0.3, 0, Math.sin(i * 2.1) * 0.3); }
    box(c, 0.22, 0.2, 0.34, INK, 0, 1.36, 0); tube(c, 0.075, 0.065, 0.2, GREY, 0, 1.36, 0.26).rotation.x = Math.PI / 2; box(c, 0.05, 0.05, 0.2, GREY, 0, 1.5, 0); block(3.1, -1.3, 3.9, -0.5);
    const s = group(g, 4.05, 0.35, -2); tube(s, 0.02, 0.02, 1.7, INK, 0, 0.85, 0, 8); tube(s, 0.25, 0.25, 0.02, INK, 0, 0.02, 0);
    const lamp = group(s, 0, 0, 0, 1.75); lamp.rotation.x = 0.3; box(lamp, 0.62, 0.62, 0.16, INK, 0, 0, 0); box(lamp, 0.56, 0.56, 0.02, paint('#FFFDF4', 0.5), 0, 0, 0.09); block(3.8, 0.1, 4.4, 0.6);
    [['#C9A47C', 3.8, 1.5, ['#C24B3A', '#D9702B']], ['#C9A47C', 3.85, 2.25, ['#5E8F4A', '#86AD5B']]].forEach(([w, x, zz, veg]) => { // vegetable crates
      box(g, 0.8, 0.06, 0.55, w, x, 0.06, zz); for (const e of [-1, 1]) { box(g, 0.8, 0.26, 0.04, w, x, 0.19, zz + e * 0.27); box(g, 0.04, 0.26, 0.55, w, x + e * 0.4, 0.19, zz); }
      for (let i = 0; i < 12; i++) ball(g, 0.09, veg[i % 2], x - 0.27 + (i % 4) * 0.18, 0.3, zz - 0.17 + Math.floor(i / 4) * 0.17, 8);
    });
    block(3.35, 1.1, 4.4, 2.6); plant(g, 3.9, 3);
  },
};

export function cafeteria(g, add) {
  const { block, seat, stand, chair } = add;
  box(g, 6.8, 2.1, 0.12, DEEP, 0, 1.05, -3.6); block(-3.4, -3.7, 3.4, -2.6);
  box(g, 6, 0.95, 0.6, WOOD, 0, 0.475, -3.1); box(g, 6.1, 0.05, 0.7, PAPER, 0, 0.975, -3.1);
  box(g, 0.5, 0.45, 0.42, INK, -1.9, 1.22, -3.1); box(g, 0.3, 0.05, 0.3, steel(), -1.9, 1.02, -2.95); box(g, 0.4, 0.1, 0.02, steel(), -1.9, 1.36, -2.88); // coffee machine
  for (let i = 0; i < 6; i++) tube(g, 0.045, 0.035, 0.1, i % 2 ? BLUE : PAPER, -1.35 + i * 0.13, 1.05, -3.1 + (i % 2) * 0.1, 14);
  tube(g, 0.24, 0.12, 0.1, SOFT, 0.4, 1.05, -3.1); for (let i = 0; i < 6; i++) ball(g, 0.075, ['#7FA04E', '#E0A33C'][i % 2], 0.4 + Math.cos(i) * 0.12, 1.12, -3.1 + Math.sin(i) * 0.12, 10); // fruit
  tube(g, 0.22, 0.22, 0.02, PAPER, 1.4, 1.01, -3.1); for (let i = 0; i < 5; i++) ball(g, 0.07, '#C68A45', 1.4 + Math.cos(i * 1.3) * 0.12, 1.06, -3.1 + Math.sin(i * 1.3) * 0.12, 10);
  box(g, 0.75, 1.85, 0.7, '#DDE2EC', 2.75, 0.925, -3.1); box(g, 0.03, 0.6, 0.04, INK, 2.47, 1.2, -2.73); box(g, 0.75, 0.015, 0.71, GREY, 2.75, 0.75, -3.095);
  [[-2.9, 0.5, 0.3], [0, 1.5, 1.2], [2.9, 0.4, 0.8]].forEach(([x, z, a0]) => {
    tube(g, 0.62, 0.62, 0.04, PAPER, x, 0.74, z, 36); tube(g, 0.04, 0.04, 0.72, INK, x, 0.36, z); tube(g, 0.32, 0.34, 0.03, INK, x, 0.02, z, 28);
    block(x - 0.5, z - 0.5, x + 0.5, z + 0.5);
    for (let i = 0; i < 3; i++) {
      const a = a0 + (i * Math.PI * 2) / 3, s = Math.sin(a), c = Math.cos(a);
      chair(x + s * 0.98, z + c * 0.98, a + Math.PI); seat(x + s * 0.88, z + c * 0.88, a + Math.PI, x + s * 1.65, z + c * 1.65);
      tube(g, 0.045, 0.035, 0.1, SOFT, x + s * 0.4, 0.81, z + c * 0.4, 14);
    }
  });
  stand(-1.7, -2.05, 0.5); stand(-0.75, -1.95, -0.6); stand(1.2, -2.05, 0.2);
  plant(g, -4, -3); plant(g, 4, -3); plant(g, -4, 2.9, 0.9); block(-4.3, -3.3, -3.7, -2.7); block(3.7, -3.3, 4.3, -2.7);
}

export function games(g, add) {
  const { block, seat, stand } = add;
  box(g, 6.8, 2.1, 0.12, DEEP, 0, 1.05, -3.6); block(-3.4, -3.7, 3.4, -3.5);
  const f = group(g, -2.3, 0.7); // foosball
  box(f, 1.5, 0.3, 0.82, DARKWOOD, 0, 0.78, 0); box(f, 1.38, 0.02, 0.7, '#4F8A4C', 0, 0.935, 0); box(f, 0.02, 0.005, 0.7, PAPER, 0, 0.948, 0);
  for (const e of [-1, 1]) { box(f, 1.5, 0.08, 0.05, DARKWOOD, 0, 0.96, e * 0.385); box(f, 0.05, 0.08, 0.82, DARKWOOD, e * 0.725, 0.96, 0); for (const b of [-1, 1]) box(f, 0.09, 0.66, 0.09, INK, e * 0.62, 0.33, b * 0.32); }
  for (let r = 0; r < 6; r++) {
    const x = -0.55 + r * 0.22, red = r % 2;
    tube(f, 0.01, 0.01, 1.15, steel(), x, 1.01, 0, 8).rotation.x = Math.PI / 2; tube(f, 0.022, 0.022, 0.12, INK, x, 1.01, (red ? 1 : -1) * 0.6, 10).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) box(f, 0.03, 0.12, 0.05, red ? BLUE : PAPER, x, 0.99, -0.2 + i * 0.2);
  }
  block(-3.05, 0.25, -1.55, 1.15);
  stand(-2.65, 0, 0.1); stand(-1.95, 0, -0.1); stand(-2.65, 1.5, Math.PI - 0.1); stand(-1.95, 1.5, Math.PI + 0.1);
  [BLUE, '#D9822B', '#4F8A4C'].forEach((c, i) => { // arcade cabinets
    const a = group(g, -0.3 + i * 1.25, -3.1);
    box(a, 0.72, 0.95, 0.75, INK, 0, 0.475, 0); box(a, 0.72, 0.85, 0.45, INK, 0, 1.35, -0.15); box(a, 0.72, 0.22, 0.6, c, 0, 1.85, -0.07);
    for (const e of [-1, 1]) box(a, 0.03, 1.95, 0.76, c, e * 0.37, 0.975, 0);
    const shelfTop = box(a, 0.7, 0.05, 0.36, c, 0, 0.98, 0.24); shelfTop.rotation.x = 0.2;
    tube(a, 0.012, 0.012, 0.1, GREY, -0.18, 1.06, 0.26, 8); ball(a, 0.03, PAPER, -0.18, 1.12, 0.26, 10); for (let b = 0; b < 3; b++) tube(a, 0.022, 0.022, 0.02, [PAPER, SOFT, c][b], 0.05 + b * 0.09, 1.02, 0.28, 12);
    picture(a, canvasTexture(256, 208, (x) => {
      x.fillStyle = '#0E1422'; x.fillRect(0, 0, 256, 208);
      for (let k = 0; k < 18; k++) { x.fillStyle = [c, SOFT, PAPER][k % 3]; x.fillRect(28 + (k % 6) * 34, 28 + Math.floor(k / 6) * 28, 22, 14); }
      x.fillStyle = PAPER; x.fillRect(110, 180, 40, 8); x.fillRect(150, 130, 8, 8);
    }), 0.62, 0.5, 0, 1.42, 0.08);
    block(-0.7 + i * 1.25, -3.5, 0.1 + i * 1.25, -2.7); stand(-0.3 + i * 1.25, -2.2, Math.PI);
  });
  sofa(g, 3.75, 0.5, -Math.PI / 2, 2, BLUE); block(3.35, -0.4, 4.2, 1.4);
  seat(3.62, 0.12, -Math.PI / 2, 2.95, 0.12); seat(3.62, 0.88, -Math.PI / 2, 2.95, 0.88);
  sofa(g, 1.1, 2.9, Math.PI, 3, DEEP); block(-0.2, 2.5, 2.4, 3.35);
  for (const x of [0.35, 1.1, 1.85]) seat(x, 2.77, Math.PI, x, 2.05);
  tube(g, 0.45, 0.45, 0.04, WOOD, 1.6, 0.4, 0.75, 30); for (let i = 0; i < 3; i++) tube(g, 0.025, 0.025, 0.4, INK, 1.6 + Math.cos(i * 2.1) * 0.28, 0.2, 0.75 + Math.sin(i * 2.1) * 0.28, 8); block(1.2, 0.35, 2, 1.15);
  const rug = tube(g, 1.5, 1.5, 0.02, SOFT, 1.7, 0.02, 0.9, 48); rug.castShadow = false;
  plant(g, 4, -3); plant(g, 4, 2.9, 0.9); plant(g, -4, -3); block(3.7, -3.3, 4.3, -2.7); block(-4.3, -3.3, -3.7, -2.7); block(3.7, 2.6, 4.3, 3.2);
}

export function managerOffice(g, name, add) {
  const { block } = add, z = -3.6;
  box(g, 7.6, 2.7, 0.12, INK, 0, 1.35, z); block(-3.8, -3.7, 3.8, -3.5);
  for (const e of [-1, 1]) { box(g, 0.1, 1, 5, PAPER, e * 3.75, 0.5, -1.05); box(g, 0.14, 0.05, 5, WOOD, e * 3.75, 1.02, -1.05); block(e * 3.75 - 0.05, -3.6, e * 3.75 + 0.05, 1.45); }
  picture(g, canvasTexture(1280, 256, (c) => { c.fillStyle = PAPER; c.font = `700 170px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText(name, 640, 134); }), 4.4, 0.88, 0, 2.02, z + 0.07);
  const rug = box(g, 5, 0.02, 3.6, SOFT, 0, 0.02, 0.1); rug.castShadow = false;
  box(g, 3, 0.08, 1.15, DARKWOOD, 0, 0.79, -0.6); for (const e of [-1, 1]) box(g, 0.55, 0.75, 1, DARKWOOD, e * 1.15, 0.375, -0.6); box(g, 1.9, 0.6, 0.05, '#8E6847', 0, 0.45, -0.15); block(-1.5, -1.2, 1.5, 0);
  const c = group(g, 0, -1.65); // executive chair
  box(c, 0.62, 0.12, 0.6, INK, 0, 0.5, 0); box(c, 0.62, 0.85, 0.12, INK, 0, 0.98, -0.28); for (const e of [-1, 1]) box(c, 0.07, 0.05, 0.45, GREY, e * 0.33, 0.72, 0); tube(c, 0.04, 0.04, 0.42, GREY, 0, 0.25, 0); tube(c, 0.3, 0.32, 0.05, GREY, 0, 0.03, 0); block(-0.35, -2, 0.35, -1.3);
  box(g, 0.78, 0.46, 0.03, INK, -0.65, 1.15, -0.75).rotation.y = 0.25; box(g, 0.06, 0.2, 0.05, INK, -0.65, 0.92, -0.76); box(g, 0.28, 0.02, 0.2, INK, -0.65, 0.84, -0.74);
  tube(g, 0.1, 0.13, 0.03, INK, 1.05, 0.845, -0.7); tube(g, 0.012, 0.012, 0.4, INK, 1.05, 1.05, -0.7, 8); tube(g, 0.07, 0.15, 0.16, BLUE, 1.05, 1.3, -0.7);
  box(g, 0.34, 0.04, 0.25, SOFT, 0.35, 0.85, -0.5).rotation.y = 0.2;
  for (const e of [-1, 1]) { add.chair(e * 0.75, 0.95, Math.PI + e * 0.25); block(e * 0.75 - 0.25, 0.7, e * 0.75 + 0.25, 1.2); }
  shelf(g, -2.9, -3.3, 0, books([PAPER, SOFT, BLUE])); block(-3.7, -3.5, -2.1, -3.1); plant(g, 3.2, -3, 1.2); block(2.9, -3.3, 3.5, -2.7); plant(g, 3.2, 1.1, 0.9);
}
