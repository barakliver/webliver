import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { FONT, INK, PAPER, canvasTexture } from './kit.js';

const SPEED = { f: 1.295, m: 1.4 }; // metres per second in each walk clip
const v = () => new T.Vector3();
const X = new T.Vector3(1, 0, 0);

// Turn a bone by a rotation given in world space.
const P = new T.Quaternion(), Q = new T.Quaternion();
function turn(bone, worldRot) {
  bone.parent.getWorldQuaternion(P); bone.getWorldQuaternion(Q);
  bone.quaternion.copy(P.invert().multiply(worldRot).multiply(Q));
  bone.updateMatrixWorld(true);
}
const angleFrom = (a, b, c) => Math.acos(T.MathUtils.clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));

export class Worker {
  constructor({ id, room, name, gender, gltf, motion, station, screen, seat, rest, stage, nav }) {
    Object.assign(this, { id, room, station, screen, seat, rest, stage, nav, speed: SPEED[gender] || SPEED.f, state: null, t: Math.random() * 20, typing: 0, dance: 0 });
    this.root = new T.Group();
    const model = this.model = clone(gltf.scene);
    model.scale.setScalar(0.01);
    model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    this.root.add(model);
    this.hitbox = new T.Mesh(new T.BoxGeometry(0.75, 1.75, 0.75), new T.MeshBasicMaterial());
    this.hitbox.position.y = 0.88; this.hitbox.visible = false; this.hitbox.userData.worker = this;
    this.root.add(this.hitbox, this.#label(name));
    this.mixer = new T.AnimationMixer(model);
    this.clips = {};
    for (const original of motion) {
      const c = original.clone();
      // The walk clip moves forward by itself; the path moves her instead.
      if (c.name === 'walk') for (const tr of c.tracks) if (/^Bip01\.position/.test(tr.name)) for (let i = 0; i < tr.values.length; i += 3) tr.values[i] = tr.values[i + 2] = 0;
      const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); this.clips[c.name] = a;
      a.time = Math.random() * c.duration; // no two people move together
    }
    const bone = (n) => model.getObjectByName(n);
    this.arms = ['L', 'R'].map((s) => ({
      side: s === 'L' ? -1 : 1,
      upper: bone(`Bip01_${s}_UpperArm`), fore: bone(`Bip01_${s}_Forearm`), hand: bone(`Bip01_${s}_Hand`),
      knuckle: bone(`Bip01_${s}_Finger2`), index: bone(`Bip01_${s}_Finger1`), little: bone(`Bip01_${s}_Finger4`),
      fingers: [1, 2, 3, 4].map((n) => bone(`Bip01_${s}_Finger${n}`)),
    }));
    this.#drawScreen(true);
  }

  #label(name) {
    const tex = canvasTexture(256, 72, (g) => {
      g.fillStyle = PAPER; g.beginPath(); g.roundRect(2, 2, 252, 68, 34); g.fill();
      g.fillStyle = INK; g.font = `700 42px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(name, 128, 38);
    });
    this.label = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, toneMapped: false }));
    this.label.scale.set(0.8, 0.225, 1);
    return this.label;
  }

  setState(state) {
    if (state === this.state) return;
    const first = this.state === null;
    this.state = state;
    const goal = state === 'idle' ? this.rest : state === 'dancing' ? this.stage : this.seat;
    if (first) this.#arrive(goal, true);
    else if (goal !== this.goal) this.path = this.#route(goal);
    this.goal = goal;
    this.#drawScreen(true);
  }
  #arrive(spot, instant) {
    this.path = null; this.at = spot; this.pose = spot.pose; this.yaw = spot.yaw;
    if (!instant) return;
    this.root.position.set(spot.x, spot.y || 0.02, spot.z); this.root.rotation.y = spot.yaw;
    for (const [n, a] of Object.entries(this.clips)) a.setEffectiveWeight(n === this.pose ? 1 : 0);
  }
  // Step away from the chair, walk around the furniture, step up to the new place.
  #route(goal) {
    const down = this.at?.via, from = this.at?.aside || this.root.position, to = goal.aside || goal;
    const way = this.nav.path(from, to) || [];
    this.at = null;
    return [down, from, ...way.slice(1, -1), to, goal.via, goal].filter(Boolean).map((p) => new T.Vector3(p.x, p === this.root.position ? p.y : p.y || 0.02, p.z));
  }

  #walk(dt) {
    if (!this.path) return;
    this.pose = 'walk';
    let step = this.speed * 0.95 * dt;
    while (this.path.length) {
      const d = v().subVectors(this.path[0], this.root.position), left = d.length();
      if (left > step) {
        this.root.position.addScaledVector(d.normalize(), step);
        if (Math.hypot(d.x, d.z) > 0.01) this.yaw = Math.atan2(d.x, d.z);
        return;
      }
      this.root.position.copy(this.path.shift()); step -= left;
    }
    this.#arrive(this.goal);
  }

  tick(dt) {
    if (!this.state) return;
    this.t += dt;
    this.#walk(dt);
    const k = 1 - Math.exp(-dt * 6);
    const turnBy = Math.atan2(Math.sin(this.yaw - this.root.rotation.y), Math.cos(this.yaw - this.root.rotation.y));
    this.root.rotation.y += turnBy * k;
    for (const [n, a] of Object.entries(this.clips)) a.setEffectiveWeight(a.getEffectiveWeight() + ((n === this.pose ? 1 : 0) - a.getEffectiveWeight()) * k);
    this.clips.walk.timeScale = 0.95;
    this.mixer.update(dt);
    const type = this.state === 'working' && this.pose === 'sit' && !this.path ? 1 : 0;
    this.typing += (type - this.typing) * (1 - Math.exp(-dt * 4));
    if (this.typing > 0.01) { this.root.updateMatrixWorld(true); this.arms.forEach((a) => this.#type(a)); }
    if (type) this.#drawScreen();
    this.dance += ((this.state === 'dancing' && !this.path ? 1 : 0) - this.dance) * k;
    if (this.dance > 0.01) this.#dance();
    this.label.position.y += ((this.pose === 'sit' ? 1.52 : 2.02) - this.label.position.y) * k;
  }

  // No dance clip either: hands up, hips swinging, a small bounce on every beat.
  #dance() {
    const beat = this.t * Math.PI * 2, w = this.dance, swing = Math.sin(beat);
    this.model.position.y = Math.abs(swing) * 0.05 * w;
    this.model.rotation.set(0, Math.sin(beat / 4) * 0.7 * w, swing * 0.07 * w);
    this.root.updateMatrixWorld(true);
    const S = v(), E = v(), H = v(), q = new T.Quaternion();
    for (const arm of this.arms) {
      const saved = [arm.upper, arm.fore].map((b) => b.quaternion.clone()), pump = Math.sin(beat + arm.side * 0.9) * 0.3;
      const aim = (bone, from, to, x, y) => turn(bone, q.setFromUnitVectors(v().subVectors(to, from).normalize(), new T.Vector3(x, y, 0.25).transformDirection(this.model.matrixWorld)));
      arm.upper.getWorldPosition(S); arm.fore.getWorldPosition(E);
      aim(arm.upper, S, E, -arm.side * 0.9, 0.55 + pump);
      arm.fore.getWorldPosition(E); arm.hand.getWorldPosition(H);
      aim(arm.fore, E, H, -arm.side * 0.15 + swing * 0.45, 1);
      [arm.upper, arm.fore].forEach((b, i) => { const solved = b.quaternion.clone(); b.quaternion.copy(saved[i]).slerp(solved, w); });
    }
  }

  // Rocketbox has no typing clip, so the arms are solved onto the keyboard.
  #type(arm) {
    const S = v(), E = v(), H = v(), saved = [arm.upper, arm.fore, arm.hand, ...arm.fingers].map((b) => b.quaternion.clone());
    const beat = this.t * 9 + arm.side;
    const goal = this.station.localToWorld(new T.Vector3(arm.side * 0.105 + Math.sin(this.t * 1.7 + arm.side) * 0.02, 0.825 + Math.sin(beat) * 0.004, 0.335));
    arm.upper.getWorldPosition(S); arm.fore.getWorldPosition(E); arm.hand.getWorldPosition(H);
    const a = S.distanceTo(E), b = E.distanceTo(H), reach = v().subVectors(goal, S);
    const c = Math.min(reach.length(), (a + b) * 0.995); reach.normalize();
    // Elbow hangs down and slightly outwards.
    const out = new T.Vector3(arm.side * 0.45, -1, 0.1).transformDirection(this.station.matrixWorld);
    out.addScaledVector(reach, -out.dot(reach)).normalize();
    const bend = angleFrom(a, c, b);
    const elbow = S.clone().addScaledVector(reach, Math.cos(bend) * a).addScaledVector(out, Math.sin(bend) * a);
    const q = new T.Quaternion();
    turn(arm.upper, q.setFromUnitVectors(v().subVectors(E, S).normalize(), v().subVectors(elbow, S).normalize()));
    arm.fore.getWorldPosition(E); arm.hand.getWorldPosition(H);
    const wrist = S.clone().addScaledVector(reach, c);
    turn(arm.fore, q.setFromUnitVectors(v().subVectors(H, E).normalize(), v().subVectors(wrist, E).normalize()));
    // Hand: fingers towards the screen, knuckles level with the desk.
    const dir = (from, to) => { const m = v(), n = v(); from.getWorldPosition(m); to.getWorldPosition(n); return n.sub(m).normalize(); };
    const ahead = new T.Vector3(-arm.side * 0.12, -0.22, -1).transformDirection(this.station.matrixWorld);
    turn(arm.hand, q.setFromUnitVectors(dir(arm.hand, arm.knuckle), ahead));
    const across = dir(arm.index, arm.little); across.addScaledVector(ahead, -across.dot(ahead)).normalize();
    const want = X.clone().multiplyScalar(arm.side).transformDirection(this.station.matrixWorld); want.addScaledVector(ahead, -want.dot(ahead)).normalize();
    turn(arm.hand, q.setFromAxisAngle(ahead, Math.atan2(v().crossVectors(across, want).dot(ahead), across.dot(want))));
    const right = X.clone().transformDirection(this.station.matrixWorld);
    arm.fingers.forEach((f, i) => turn(f, q.setFromAxisAngle(right, -0.12 - Math.max(0, Math.sin(this.t * 11 + i * 2.1 + arm.side * 1.3)) * 0.28)));
    [arm.upper, arm.fore, arm.hand, ...arm.fingers].forEach((b, i) => { const solved = b.quaternion.clone(); b.quaternion.copy(saved[i]).slerp(solved, this.typing); });
  }

  #drawScreen(force) {
    const frame = Math.floor(this.t * 5);
    if (!force && frame === this.lastFrame) return;
    this.lastFrame = frame;
    const { ctx: g, tex } = this.screen;
    g.setTransform(0.5, 0, 0, 0.5, 0, 0);
    const on = this.state === 'working', wait = this.state === 'waiting';
    g.fillStyle = on ? '#F4F6FB' : wait ? '#C9302A' : '#0E1422'; g.fillRect(0, 0, 512, 288);
    if (on) {
      g.fillStyle = '#4F6BA5'; g.fillRect(0, 0, 512, 34);
      const rows = 9, step = Math.floor(frame / 8);
      for (let i = 0; i < rows; i++) {
        const seed = (step + i) * 37 % 97, len = 90 + (seed * 13) % 300, last = i === rows - 1;
        g.fillStyle = seed % 4 ? '#33497A' : '#95A7CC';
        g.fillRect(24 + (seed % 3) * 26, 54 + i * 25, last ? len * ((frame % 8) + 1) / 8 : len, 11);
      }
    } else if (wait) {
      g.fillStyle = '#fff'; g.font = '700 200px "Segoe UI",Arial'; g.textAlign = 'center'; g.fillText('?', 256, 216);
    }
    tex.needsUpdate = true;
  }
}
