import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const INK = '#1E2A44', PAPER = '#F4F6FB', BLUE = '#4F6BA5', DEEP = '#33497A', SOFT = '#95A7CC', WOOD = '#C9A47C', DARKWOOD = '#7A5638', GREY = '#8C93A3', GREEN = '#4F7F5B';
export const FONT = '"Open Sans","Segoe UI",Arial,sans-serif';

const paints = new Map();
export const paint = (color, roughness = 0.85, metalness = 0) => {
  const k = `${color}|${roughness}|${metalness}`;
  if (!paints.has(k)) paints.set(k, new T.MeshStandardMaterial({ color, roughness, metalness }));
  return paints.get(k);
};
const mat = (m) => (typeof m === 'string' ? paint(m) : m);

export function mesh(g, geometry, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geometry, mat(m));
  o.position.set(x, y, z);
  g.add(o);
  return o;
}
export const box = (g, w, h, d, m, x, y, z) => mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);
export const tube = (g, r1, r2, h, m, x, y, z, n = 20) => mesh(g, new T.CylinderGeometry(r1, r2, h, n), m, x, y, z);
export const ball = (g, r, m, x, y, z, n = 14) => mesh(g, new T.SphereGeometry(r, n, Math.round(n * 0.7)), m, x, y, z);
export const group = (g, x = 0, z = 0, turn = 0, y = 0) => {
  const o = new T.Group();
  o.position.set(x, y, z); o.rotation.y = turn; g.add(o);
  return o;
};

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// A flat picture on a wall, facing +z.
export const picture = (g, texture, w, h, x, y, z, lit = false) =>
  mesh(g, new T.PlaneGeometry(w, h), lit
    ? new T.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.9 })
    : new T.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }), x, y, z);

export const sign = (g, title, sub, w, x, y, z) => {
  const t = canvasTexture(1024, 256, (c) => {
    c.fillStyle = PAPER; c.fillRect(0, 0, 1024, 256);
    c.fillStyle = INK; c.textAlign = 'center'; c.direction = 'rtl';
    let size = 104; do { c.font = `700 ${size}px ${FONT}`; size -= 4; } while (c.measureText(title).width > 960);
    c.fillText(title, 512, sub ? 122 : 165);
    if (sub) { c.font = `400 62px ${FONT}`; c.fillText(sub, 512, 214); }
  });
  box(g, w, w / 4, 0.05, PAPER, x, y, z);
  picture(g, t, w, w / 4, x, y, z + 0.027, true);
  for (const s of [-1, 1]) box(g, 0.04, 0.3, 0.03, INK, x + s * w * 0.35, y - w / 8 - 0.05, z - 0.01);
};

// Joins everything that never moves into one mesh per material.
export function bake(root) {
  root.updateMatrixWorld(true);
  const byMat = new Map(), gone = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.live) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(geo); gone.push(o);
  });
  for (const o of gone) { o.removeFromParent(); o.geometry.dispose(); }
  for (const [m, list] of byMat) {
    const o = new T.Mesh(mergeGeometries(list), m);
    o.receiveShadow = true; o.castShadow = !m.transparent;
    root.add(o);
  }
}
