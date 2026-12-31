import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Worker } from './worker.js';

const W = 7.4, D = 6, H = 2.7;
const VIEWS = { all: { from: [6.4, 9.2, 11.4], to: [0, 0.5, 0] }, room: { from: [1.6, 3.9, 5.6], to: [-0.7, 1, -0.5] } };

const box = (w, h, d, mat, x, y, z) => {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const paint = (color, roughness = 0.85) => new T.MeshStandardMaterial({ color, roughness });

function signTexture(name, subtitle) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#F4F6FB'; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#1E2A44'; g.textAlign = 'center'; g.direction = 'rtl';
  g.font = '700 104px "Open Sans","Segoe UI",Arial'; g.fillText(name, 512, 125);
  g.font = '400 60px "Open Sans","Segoe UI",Arial'; g.fillText(subtitle, 512, 212);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class Office {
  constructor(canvas, hooks) {
    this.canvas = canvas; this.hooks = hooks; this.workers = new Map(); this.rooms = new Map();
    try { this.renderer = new T.WebGLRenderer({ canvas, antialias: true }); } catch { this.failed = true; queueMicrotask(hooks.onError); return; }
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    r.toneMapping = T.NeutralToneMapping;
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#E3E9F4');
    this.scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    const sun = new T.DirectionalLight('#FFF4E2', 2.1);
    sun.position.set(5, 9, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, far: 25 });
    this.scene.add(sun);
    this.camera = new T.PerspectiveCamera(36, 1, 0.1, 80);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, minDistance: 3, maxDistance: 22, minPolarAngle: 0.3, maxPolarAngle: 1.3, minAzimuthAngle: -0.6, maxAzimuthAngle: 1.3 });
    this.controls.addEventListener('start', () => { this.flight = null; });
    this.camera.position.set(...VIEWS.all.from); this.controls.target.set(...VIEWS.all.to);
    new ResizeObserver(() => this.#resize()).observe(canvas.parentElement);
    this.#resize(); this.#picking();
    this.clock = new T.Timer();
    r.setAnimationLoop((t) => this.#frame(t));
  }

  // On narrow screens step back so the whole room still fits.
  #fit() { return Math.max(1, 1.25 / this.camera.aspect); }
  #resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false); this.#offset();
    if (!this.focused) this.focusRoom(null, true);
  }

  // Keep the subject centred in the part of the view the card leaves free.
  setInset(left, bottomShare) { this.inset = { left, bottomShare }; this.#offset(); }
  #offset() {
    if (this.failed) return;
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    const { left = 0, bottomShare = 0 } = this.inset || {};
    this.camera.setViewOffset(w, h, -left / 2, h * bottomShare / 2, w, h);
  }

  focusRoom(id, instant) {
    if (this.failed) return;
    this.focused = id;
    const v = id ? VIEWS.room : VIEWS.all;
    const to = new T.Vector3(...v.to);
    const from = new T.Vector3(...v.from).sub(to).multiplyScalar(Math.min(this.#fit(), 2)).add(to);
    this.controls.maxDistance = 30;
    if (instant || matchMedia('(prefers-reduced-motion:reduce)').matches) { this.camera.position.copy(from); this.controls.target.copy(to); this.flight = null; }
    else this.flight = { from, to };
  }

  #picking() {
    const ray = new T.Raycaster(), p = new T.Vector2();
    let down = null;
    const hit = (e) => {
      const b = this.canvas.getBoundingClientRect();
      p.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(p, this.camera);
      for (const w of this.workers.values()) if (ray.intersectObject(w.hitbox).length) return w;
      for (const [id, r] of this.rooms) if (ray.intersectObject(r.group, true).length) return id;
      return null;
    };
    this.canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const h = hit(e);
      if (h instanceof Worker) this.hooks.onPerson(h.room, h.id); else if (h) this.hooks.onRoom(h);
    });
    this.canvas.addEventListener('pointermove', (e) => { if (!e.buttons) this.canvas.style.cursor = hit(e) ? 'pointer' : 'grab'; });
  }

  async #build(room) {
    const load = new GLTFLoader();
    const [desk, chair, avatar, logo] = await Promise.all([
      load.loadAsync('assets/desk.glb'), load.loadAsync('assets/chair.glb'),
      load.loadAsync(room.people[0].avatar), new T.TextureLoader().loadAsync(room.logo)]);
    logo.colorSpace = T.SRGBColorSpace; logo.anisotropy = 8;
    const g = new T.Group();
    const white = paint('#F4F6FB'), blue = paint(room.color), deep = paint('#33497A'), ink = paint('#1E2A44', 0.5), wood = paint('#C9A47C', 0.7);

    g.add(box(W + 0.3, 0.12, D + 0.3, white, 0, -0.06, 0));
    for (let i = 0; i < 12; i++) {
      const plank = box(W, 0.02, D / 12 - 0.012, paint(i % 2 ? '#D9BF9F' : '#D3B793', 0.7), 0, 0.005, -D / 2 + (i + 0.5) * (D / 12));
      plank.castShadow = false; g.add(plank);
    }
    g.add(box(W + 0.24, H, 0.12, blue, 0, H / 2, -D / 2 - 0.06));
    g.add(box(0.12, H, D, white, -W / 2 - 0.06, H / 2, 0));
    g.add(box(W + 0.24, 0.1, 0.03, white, 0, 0.07, -D / 2 + 0.015));

    const mark = new T.Mesh(new T.PlaneGeometry(1.9, 1.9 * (logo.image.height / logo.image.width)), new T.MeshBasicMaterial({ map: logo, transparent: true, toneMapped: false }));
    mark.position.set(-0.6, 1.4, -D / 2 + 0.01); g.add(mark);

    const sign = box(1.9, 0.48, 0.05, white, 1.9, H + 0.3, -D / 2 - 0.02);
    sign.material = [white, white, white, white, new T.MeshStandardMaterial({ map: signTexture(room.name, room.subtitle), roughness: 0.9 }), white];
    g.add(sign, box(0.04, 0.3, 0.04, ink, 1.2, H + 0.05, -D / 2 - 0.03), box(0.04, 0.3, 0.04, ink, 2.6, H + 0.05, -D / 2 - 0.03));

    const rug = new T.Mesh(new T.CylinderGeometry(1.75, 1.75, 0.02, 64), paint('#95A7CC', 1));
    rug.position.set(-1, 0.025, 0.1); rug.receiveShadow = true; g.add(rug);
    this.#shelf(g, { white, wood, deep, blue });
    this.#board(g, { white, ink });
    this.#sofa(g, { deep, wood });
    this.#plant(g, -3.1, -2.4, 1); this.#plant(g, 3.1, 2.3, 0.8);

    // The desk area is one group: the person sits on its +z side, facing -z.
    const station = new T.Group();
    station.position.set(-1.1, 0.02, 0); station.rotation.y = 1.4;
    for (const m of [desk.scene, chair.scene]) m.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    desk.scene.scale.set(0.85, 0.94, 0.85);
    chair.scene.position.set(0, 0, 0.72); chair.scene.rotation.y = Math.PI; chair.scene.scale.setScalar(1.08);
    station.add(desk.scene, chair.scene);
    const screen = this.#monitor(station, ink);
    station.add(box(0.44, 0.018, 0.15, white, 0, 0.752, 0.2));
    g.add(station);
    this.scene.add(g);
    g.updateMatrixWorld(true);

    const person = room.people[0];
    const w = new Worker({ id: person.id, room: room.id, gltf: avatar, station, screen, rest: new T.Vector3(1.55, 0.02, 1.1) });
    g.add(w.root);
    this.workers.set(`${room.id}/${person.id}`, w);
    this.rooms.set(room.id, { group: g });
  }

  #monitor(station, ink) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 288;
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const face = new T.Mesh(new T.PlaneGeometry(0.62, 0.35), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    face.position.set(0, 1.1, -0.128);
    station.add(box(0.66, 0.39, 0.03, ink, 0, 1.1, -0.145), box(0.05, 0.2, 0.03, ink, 0, 0.84, -0.17), box(0.24, 0.015, 0.16, ink, 0, 0.75, -0.16), face);
    const glow = new T.PointLight('#BFD2FF', 0, 1.8); glow.position.set(0, 1.1, 0.15); station.add(glow);
    return { ctx: c.getContext('2d'), tex, glow };
  }
  #shelf(g, m) {
    const x = 2.35, z = -D / 2 + 0.2;
    for (const y of [0.05, 0.6, 1.15, 1.7]) g.add(box(1.5, 0.04, 0.34, m.wood, x, y, z));
    g.add(box(0.04, 1.7, 0.34, m.wood, x - 0.75, 0.87, z), box(0.04, 1.7, 0.34, m.wood, x + 0.75, 0.87, z));
    const tones = ['#F4F6FB', '#33497A', '#95A7CC', '#1E2A44'].map((c) => paint(c));
    for (let s = 0; s < 3; s++) for (let i = 0; i < 9 - s * 2; i++) {
      const h = 0.3 + ((i * 7 + s * 3) % 4) * 0.035;
      g.add(box(0.09, h, 0.24, tones[(i + s) % 4], x - 0.62 + i * 0.115, 0.07 + s * 0.55 + h / 2, z));
    }
  }
  // Leads board on the side wall: columns of cards.
  #board(g, m) {
    const x = -W / 2 + 0.03;
    g.add(box(0.04, 1.1, 2, m.ink, x, 1.55, 0.5), box(0.03, 1.02, 1.92, m.white, x + 0.015, 1.55, 0.5));
    const tones = ['#4F6BA5', '#95A7CC', '#33497A'].map((c) => paint(c));
    [4, 3, 2].forEach((n, c) => { for (let i = 0; i < n; i++) g.add(box(0.02, 0.16, 0.46, tones[c], x + 0.035, 1.92 - i * 0.22, 1.12 - c * 0.62)); });
  }
  #sofa(g, m) {
    const s = new T.Group(); s.position.set(2.75, 0, 0.1); s.rotation.y = -Math.PI / 2;
    s.add(box(1.8, 0.26, 0.8, m.deep, 0, 0.29, 0), box(1.8, 0.5, 0.2, m.deep, 0, 0.6, -0.34), box(0.18, 0.4, 0.8, m.deep, -0.86, 0.42, 0), box(0.18, 0.4, 0.8, m.deep, 0.86, 0.42, 0));
    const soft = paint('#95A7CC', 1);
    s.add(box(0.74, 0.12, 0.6, soft, -0.39, 0.47, 0.06), box(0.74, 0.12, 0.6, soft, 0.39, 0.47, 0.06));
    for (const a of [-0.8, 0.8]) for (const b of [-0.3, 0.3]) s.add(box(0.05, 0.16, 0.05, m.wood, a, 0.09, b));
    g.add(s);
  }
  #plant(g, x, z, k) {
    const p = new T.Group(); p.position.set(x, 0, z); p.scale.setScalar(k);
    const pot = new T.Mesh(new T.CylinderGeometry(0.2, 0.15, 0.36, 24), paint('#F4F6FB')); pot.position.y = 0.19;
    p.add(pot);
    const leaf = new T.SphereGeometry(1, 12, 8), green = paint('#4F7F5B', 0.8), green2 = paint('#6A9A70', 0.8);
    for (let i = 0; i < 16; i++) {
      const l = new T.Mesh(leaf, i % 3 ? green : green2), a = i * 2.4, tilt = 0.25 + (i % 5) * 0.17, len = 0.3 + (i % 4) * 0.06;
      l.scale.set(0.065, len, 0.018);
      l.rotation.set(0, -a, 0); l.rotateZ(-tilt); l.position.set(0, 0.36, 0); l.translateY(len);
      p.add(l);
    }
    p.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    g.add(p);
  }

  update(state) {
    if (this.failed) return;
    this.waiting = state.rooms.find((r) => r.waiting);
    if (!this.building) {
      this.building = Promise.all(state.rooms.map((r) => this.#build(r)))
        .then(() => { this.ready = true; this.hooks.onReady(); })
        .catch((e) => { console.error(e); this.hooks.onError(); });
    }
    if (!this.ready) return;
    for (const r of state.rooms) for (const p of r.people) this.workers.get(`${r.id}/${p.id}`)?.setState(p.state);
  }

  #frame(t) {
    this.clock.update(t);
    const dt = Math.min(this.clock.getDelta(), 0.1);
    if (this.flight) {
      const k = 1 - Math.exp(-dt * 4);
      this.camera.position.lerp(this.flight.from, k); this.controls.target.lerp(this.flight.to, k);
      if (this.camera.position.distanceTo(this.flight.from) < 0.01) this.flight = null;
    }
    this.controls.update();
    for (const w of this.workers.values()) w.tick(dt);
    const a = this.hooks.alert;
    a.hidden = !(this.ready && this.waiting);
    if (!a.hidden) {
      a.lastElementChild.textContent = `${this.waiting.name} מחכה לך`;
      const p = new T.Vector3(-0.9, H + 0.35, -D / 2).project(this.camera);
      const { clientWidth: w, clientHeight: h } = this.canvas;
      const x = Math.max(4, Math.min(w - a.offsetWidth - 4, (p.x + 1) * w / 2 - a.offsetWidth / 2));
      const y = Math.max(4, Math.min(h - 50, (1 - p.y) * h / 2 - 44));
      a.style.transform = `translate(${x}px,${y}px)`;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
