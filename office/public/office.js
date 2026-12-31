import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BLUE, PAPER, WOOD, bake, box, group, picture, sign } from './kit.js';
import { THEMES, cafeteria, games, icon, managerOffice, monitor } from './furniture.js';
import { Nav } from './nav.js';
import { Worker } from './worker.js';

const W = 9, D = 7, H = 2.7, PITCH = 9.6, ROW = 9.2;
const HALF_X = 14.4, HALF_Z = 12.75;
const DESKS = [[-2.9, -1.35], [0.2, -1.35], [-2.9, 1.7], [0.2, 1.7]]; // lead, developer, tester, special role
const DESK_TURN = 1.35;
const DOOR = [2.1, 3.3];
// The chief works beside the owner's desk and stands in the same office when free.
const DESK_TOP = 0.76;
const CHIEF_DESK = [-2.9, 0.5], CHIEF_REST = { x: 2.1, z: 0.55, yaw: -0.15, pose: 'idle' };

const VIEWS = {
  all: { offset: [3.5, 26, 24] },
  room: { offset: [2.6, 6.4, 7.4], w: 10, h: 9 },
  person: { offset: [1.9, 2.5, 4], w: 4.2, h: 3.4 },
};
const calm = matchMedia('(prefers-reduced-motion:reduce)');

export class Office {
  constructor(canvas, hooks) {
    Object.assign(this, { canvas, hooks, workers: new Map(), areas: new Map(), alerts: new Map() });
    try { this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { this.failed = true; queueMicrotask(hooks.onError); return; }
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    r.toneMapping = T.NeutralToneMapping;
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#E3E9F4');
    this.scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    const sun = new T.DirectionalLight('#FFF4E2', 2.1);
    sun.position.set(11, 24, 13); sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 5, far: 55 });
    this.scene.add(sun);
    this.camera = new T.PerspectiveCamera(30, 1, 0.5, 400);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, minDistance: 3, maxDistance: 190, minPolarAngle: 0.25, maxPolarAngle: 1.25, minAzimuthAngle: -0.7, maxAzimuthAngle: 0.9 });
    this.controls.addEventListener('start', () => { this.flight = false; });
    this.view = { kind: 'all' };
    new ResizeObserver(() => this.#resize()).observe(canvas.parentElement);
    this.#resize(); this.#picking();
    this.timer = new T.Timer();
    r.setAnimationLoop((t) => this.#frame(t));
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.#offset();
    if (this.view.kind === 'all') this.#fly(true);
  }
  // Keep the subject centred in the part of the view the card leaves free.
  setInset(left, bottomShare) { this.inset = { left, bottomShare }; this.#offset(); }
  #offset() {
    if (this.failed) return;
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    const { left = 0, bottomShare = 0 } = this.inset || {};
    this.camera.setViewOffset(w, h, -left / 2, h * bottomShare / 2, w, h);
  }

  // Where the camera should be for the current view: far enough for its subject to fit.
  #goal() {
    if (this.view.kind === 'all') return this.#wholeOffice();
    const v = VIEWS[this.view.kind], { left = 0, bottomShare = 0 } = this.inset || {};
    const { clientWidth: cw } = this.canvas.parentElement;
    const to = new T.Vector3(0, this.view.kind === 'room' ? 1.15 : 0.9, 0);
    if (this.view.kind === 'room') to.add(this.areas.get(this.view.id).center);
    if (this.view.kind === 'person') to.add(this.view.worker.root.position);
    const tan = Math.tan(T.MathUtils.degToRad(this.camera.fov / 2));
    const far = Math.max(v.h / 2 / tan / (1 - bottomShare), v.w / 2 / tan / this.camera.aspect / (1 - left / cw));
    const dir = new T.Vector3(...v.offset).normalize();
    return { to, from: dir.multiplyScalar(far + 1).add(to) };
  }
  // The nearest position from which every corner of the building is on screen.
  #wholeOffice() {
    const key = this.camera.aspect;
    if (this.whole?.key === key && this.whole.edge === this.edge) return this.whole;
    const edge = this.edge ?? HALF_Z;
    const probe = new T.PerspectiveCamera(this.camera.fov, key, 0.5, 400), dir = new T.Vector3(...VIEWS.all.offset).normalize();
    const corners = [-HALF_X, HALF_X].flatMap((x) => [[x, 0, edge + 0.3], [x, H + 1, -HALF_Z]].map((c) => new T.Vector3(...c)));
    let best = null;
    for (let far = 30; far < 180 && !best; far += 1) for (let z = this.single ? -3 : -1; z <= 4 && !best; z += 0.5) {
      const to = new T.Vector3(0, 0, z);
      probe.position.copy(dir).multiplyScalar(far).add(to); probe.lookAt(to); probe.updateMatrixWorld();
      if (corners.every((c) => { const p = c.clone().project(probe); return Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.95; })) best = { key, edge: this.edge, to, from: probe.position.clone() };
    }
    return (this.whole = best);
  }
  #fly(instant) {
    this.flight = true;
    if (!instant && !calm.matches) return;
    const { from, to } = this.#goal();
    this.camera.position.copy(from); this.controls.target.copy(to);
  }
  showAll() { if (!this.failed) { this.view = { kind: 'all' }; this.#fly(); } }
  showRoom(id) { if (this.areas.has(id)) { this.view = { kind: 'room', id }; this.#fly(); } }
  showPerson(room, id) {
    const worker = this.workers.get(`${room}/${id}`);
    if (worker) { this.view = { kind: 'person', worker }; this.#fly(); }
  }

  #picking() {
    const ray = new T.Raycaster(), p = new T.Vector2();
    let down = null;
    const hit = (e) => {
      const b = this.canvas.getBoundingClientRect();
      p.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(p, this.camera);
      const found = ray.intersectObjects([...this.workers.values()].map((w) => w.hitbox), false)[0];
      if (found) return found.object.userData.worker;
      return ray.intersectObjects([...this.areas.values()].map((a) => a.pad), false)[0]?.object.userData.area;
    };
    this.canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const h = hit(e);
      if (h instanceof Worker) this.hooks.onPerson(h.room, h.id); else if (h) this.hooks.onRoom(h);
    });
    this.canvas.addEventListener('pointermove', (e) => { if (!e.buttons) this.canvas.style.cursor = hit(e) ? 'pointer' : 'grab'; });
  }

  // Local helpers of one area: they turn its coordinates into office coordinates.
  #area(id, x, z, w, d) {
    const g = group(this.root, x, z);
    const pad = new T.Mesh(new T.BoxGeometry(w, 0.1, d), new T.MeshBasicMaterial());
    pad.position.set(x, 0, z); pad.visible = false; pad.userData = { live: true, area: id };
    this.scene.add(pad); pad.updateMatrixWorld();
    this.areas.set(id, { center: new T.Vector3(x, 0, z), pad });
    return {
      g,
      prop: (name, px, pz, yaw = 0, y = 0, scale = 1) => (this.places[name] ??= []).push([x + px, z + pz, yaw, y, scale]),
      block: (ax, az, bx, bz) => this.nav.block(x + ax, z + az, x + bx, z + bz),
      chair: (cx, cz, yaw) => this.places.chair.push([x + cx, z + cz, yaw]),
      seat: (sx, sz, yaw, ax, az) => this.spots[id].push({ x: x + sx, z: z + sz, yaw, pose: 'sit', aside: { x: x + ax, z: z + az } }),
      stand: (sx, sz, yaw) => this.spots[id].push({ x: x + sx, z: z + sz, yaw, pose: 'idle' }),
    };
  }

  #room(room, i, logo) {
    const front = i >= 3, area = this.#area(room.id, this.single ? 0 : (i % 3 - 1) * PITCH, front ? ROW : -ROW, W, D);
    const { g, block } = area, z = -D / 2, wall = room.color;
    for (let k = 0; k < 14; k++) box(g, W, 0.02, D / 14 - 0.01, k % 2 ? '#D9BF9F' : '#D3B793', 0, 0.01, z + (k + 0.5) * (D / 14)).castShadow = false;
    if (front) { // doorway to the corridor
      box(g, W / 2 + DOOR[0], H, 0.12, wall, (DOOR[0] - W / 2) / 2, H / 2, z - 0.06); box(g, W / 2 - DOOR[1], H, 0.12, wall, (DOOR[1] + W / 2) / 2, H / 2, z - 0.06);
      box(g, DOOR[1] - DOOR[0], 0.5, 0.12, wall, (DOOR[0] + DOOR[1]) / 2, H - 0.25, z - 0.06);
      block(-W / 2, z - 0.12, DOOR[0], z); block(DOOR[1], z - 0.12, W / 2, z);
    } else { box(g, W, H, 0.12, wall, 0, H / 2, z - 0.06); block(-W / 2, z - 0.12, W / 2, z); }
    box(g, W / 2 + DOOR[0], 0.1, 0.03, PAPER, (DOOR[0] - W / 2) / 2, 0.07, z + 0.015);
    if (room.theme === 'planning') for (let k = 0; k < 7; k++) for (const [a, b] of front ? [[-W / 2, DOOR[0]], [DOOR[1], W / 2]] : [[-W / 2, W / 2]]) box(g, b - a, 0.012, 0.01, BLUE, (a + b) / 2, 0.35 + k * 0.34, z + 0.004);
    for (const e of [-1, 1]) { // low partitions keep every room open to the camera
      box(g, 0.1, 0.95, D, PAPER, e * (W / 2 + 0.02), 0.475, 0); box(g, 0.14, 0.05, D, WOOD, e * (W / 2 + 0.02), 0.97, 0); block(e * (W / 2 + 0.02) - 0.05, z, e * (W / 2 + 0.02) + 0.05, D / 2);
    }
    const kind = room.theme === 'leads';
    if (logo) { const w = kind ? 1.45 : 1.3; picture(g, logo, w, w * (logo.image.height / logo.image.width), kind ? -2.2 : -2.9, kind ? 1.4 : 1.5, z + 0.012); }
    if (!kind) picture(g, icon(room.theme, ['#95A7CC', '#F4F6FB'].includes(room.color) ? '#33497A' : PAPER), logo ? 0.95 : 1.25, logo ? 0.95 : 1.25, logo ? -1.55 : -2.4, 1.5, z + 0.012);
    sign(g, room.name, room.subtitle, 3.2, -2.2, H + 0.45, z - 0.05);
    THEMES[room.theme]?.(g, z + 0.03, block, area.prop);

    room.people.forEach((p, n) => this.#station(g, room, p, ...DESKS[n % DESKS.length], !n));
  }

  // One person's desk, chair and screen. `rest` is their own place when free; without it they go to a shared one.
  #station(g, room, person, x, z, plant, rest) {
    const st = group(g, x, z, DESK_TURN);
    st.updateWorldMatrix(true, false);
    const at = (a, b) => { const v = st.localToWorld(new T.Vector3(a, 0, b)); return { x: v.x, z: v.z }; };
    const screen = monitor(st), d = at(0, 0), c = at(0, 0.72), s = at(0, 0.62);
    this.places.desk.push([d.x, d.z, DESK_TURN]); this.places.chair.push([c.x, c.z, DESK_TURN + Math.PI]);
    if (plant) this.#onDesk(st);
    this.nav.block(d.x - 0.45, d.z - 0.85, d.x + 0.45, d.z + 0.85); this.nav.block(c.x - 0.2, c.z - 0.2, c.x + 0.2, c.z + 0.2);
    this.desks.push({ room, person, station: st, screen, rest, seat: { ...s, yaw: DESK_TURN + Math.PI, pose: 'sit', aside: at(0, 1.35) },
      // Up on the desk by way of the chair, facing the room.
      stage: { ...at(0, 0.1), y: DESK_TOP, yaw: DESK_TURN, pose: 'idle', aside: at(0, 1.35), via: { ...at(0, 0.72), y: 0.5 } } });
  }

  // The team lead's desk has a small plant.
  #onDesk(st) {
    const v = st.localToWorld(new T.Vector3(-0.68, 0, -0.1));
    (this.places['desk-plant'] ??= []).push([v.x, v.z, 0, 0.74, 1]);
  }

  async #build(state) {
    const load = new GLTFLoader(), pictures = new T.TextureLoader(), cache = new Map();
    const once = (url, how) => { if (!cache.has(url)) cache.set(url, how.loadAsync(url)); return cache.get(url); };
    const logos = await Promise.all(state.rooms.map((r) => r.logo && once(r.logo, pictures)));
    for (const l of logos) if (l) { l.colorSpace = T.SRGBColorSpace; l.anisotropy = 8; }
    this.root = new T.Group();
    this.scene.add(this.root);
    this.nav = new Nav(-HALF_X, -HALF_Z, HALF_X, HALF_Z);
    this.places = { desk: [], chair: [] }; this.spots = { cafeteria: [], games: [] }; this.desks = [];
    // A single room stands behind the shared middle row, with no empty plots beside it.
    this.single = state.rooms.length === 1;
    if (this.single) {
      this.edge = 5.65;
      box(this.root, HALF_X * 2 + 0.5, 0.3, 11.8, PAPER, 0, -0.16, 0); box(this.root, W + 0.7, 0.3, D + 0.4, PAPER, 0, -0.16, -ROW);
      if (this.view.kind === 'all') this.#fly(true);
    } else box(this.root, HALF_X * 2 + 0.5, 0.3, HALF_Z * 2 + 0.5, PAPER, 0, -0.16, 0);
    box(this.root, HALF_X * 2, 0.02, 11.3, '#E6E1D8', 0, 0, 0);
    state.rooms.slice(0, 6).forEach((r, i) => this.#room(r, i, logos[i]));
    const cafe = this.#area('cafeteria', -PITCH, 0, W, 7.6), play = this.#area('games', PITCH, 0, W, 7.6), boss = this.#area('manager', 0, 0, 7.8, 7.6);
    cafeteria(cafe.g, cafe); sign(cafe.g, 'קפיטריה', '', 2.6, 0, 2.45, -3.6);
    games(play.g, play); sign(play.g, 'חדר משחקים', '', 2.6, 0, 2.45, -3.6);
    managerOffice(boss.g, state.manager, boss);
    if (state.chief) this.#station(boss.g, state.chief, state.chief.people[0], ...CHIEF_DESK, false, CHIEF_REST);
    bake(this.root);

    const size = { desk: [0.85, 0.94, 0.85], chair: [1.08, 1.08, 1.08] };
    await Promise.all(Object.entries(this.places).map(async ([name, places]) =>
      this.#copies((await load.loadAsync(`assets/furniture/${name}.glb`)).scene, places, size[name] || [1, 1, 1])));

    const rest = { cafeteria: [...this.spots.cafeteria], games: [...this.spots.games] };
    const chosen = this.desks.map((d, i) => ({ ...d, rest: d.rest || (rest[i % 2 ? 'games' : 'cafeteria'].shift() || rest.cafeteria.shift() || rest.games.shift()) }));
    const motion = Object.fromEntries(await Promise.all(['f', 'm'].map(async (k) => [k, (await load.loadAsync(`assets/people/motion-${k}.glb`)).animations])));
    const avatars = await Promise.all(chosen.map((d) => once(d.person.avatar, load)));
    chosen.forEach((d, i) => {
      const w = new Worker({ ...d, room: d.room.id, id: d.person.id, name: d.person.name, gender: d.person.gender, motion: motion[d.person.gender] || motion.f, gltf: avatars[i], nav: this.nav });
      this.scene.add(w.root); this.workers.set(`${w.room}/${w.id}`, w);
    });
  }

  // Many identical pieces drawn in one go.
  #copies(model, places, scale) {
    model.updateMatrixWorld(true);
    const at = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    model.traverse((o) => {
      if (!o.isMesh) return;
      const many = new T.InstancedMesh(o.geometry, o.material, places.length);
      places.forEach(([x, z, yaw, y = 0, k = 1], i) => many.setMatrixAt(i, at.compose(new T.Vector3(x, 0.02 + y, z), q.setFromAxisAngle(up, yaw), new T.Vector3(...scale).multiplyScalar(k)).multiply(o.matrixWorld)));
      many.castShadow = many.receiveShadow = true;
      this.scene.add(many);
    });
  }

  update(state) {
    if (this.failed) return;
    this.building ??= this.#build(state)
      .then(() => { this.ready = true; this.hooks.onReady(); })
      .catch((e) => { console.error(e); this.hooks.onError(); });
    if (!this.ready) return;
    for (const r of state.chief ? [...state.rooms, state.chief] : state.rooms) {
      for (const p of r.people) this.workers.get(`${r.id}/${p.id}`)?.setState(p.state);
      if (r.waiting && !this.alerts.has(r.id) && this.areas.has(r.id)) this.alerts.set(r.id, this.hooks.makeAlert(r));
      if (!r.waiting && this.alerts.has(r.id)) { this.alerts.get(r.id).remove(); this.alerts.delete(r.id); }
    }
  }

  #frame(t) {
    this.timer.update(t);
    const dt = Math.min(this.timer.getDelta(), 0.1);
    if (this.flight && (this.ready || this.view.kind === 'all')) {
      const { from, to } = this.#goal(), k = calm.matches ? 1 : 1 - Math.exp(-dt * 4);
      this.camera.position.lerp(from, k); this.controls.target.lerp(to, k);
    }
    this.controls.update();
    for (const w of this.workers.values()) w.tick(dt, this.camera);
    const { clientWidth: w, clientHeight: h } = this.canvas, p = new T.Vector3();
    for (const [id, a] of this.alerts) {
      p.copy(this.areas.get(id).center).add(new T.Vector3(0.9, H + 0.3, -D / 2)).project(this.camera);
      const away = Math.abs(p.x) > 1 || Math.abs(p.y) > 1.05; // zoomed in on another room
      a.style.visibility = away ? 'hidden' : 'visible';
      const x = Math.max(4, Math.min(w - a.offsetWidth - 4, (p.x + 1) * w / 2 - a.offsetWidth / 2));
      const y = Math.max(4, Math.min(h - 50, (1 - p.y) * h / 2 - 44));
      a.style.transform = `translate(${x}px,${y}px)`;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
