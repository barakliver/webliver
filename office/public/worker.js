import * as T from 'three';

const SPEED = 1.295; // metres per second in the walk clip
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
  constructor({ id, room, gltf, station, screen, rest }) {
    Object.assign(this, { id, room, station, screen, rest, state: null, place: null, t: 0 });
    this.root = new T.Group();
    gltf.scene.scale.setScalar(0.01);
    gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    this.root.add(gltf.scene);
    this.hitbox = new T.Mesh(new T.BoxGeometry(0.75, 1.75, 0.75), new T.MeshBasicMaterial());
    this.hitbox.position.y = 0.88; this.hitbox.visible = false;
    this.root.add(this.hitbox);
    this.mixer = new T.AnimationMixer(gltf.scene);
    this.clips = {};
    for (const c of gltf.animations) {
      // The walk clip moves forward by itself; the path moves her instead.
      if (c.name === 'walk') for (const tr of c.tracks) if (/^Bip01\.position/.test(tr.name)) for (let i = 0; i < tr.values.length; i += 3) tr.values[i] = tr.values[i + 2] = 0;
      const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); this.clips[c.name] = a;
    }
    const bone = (n) => gltf.scene.getObjectByName(n);
    this.arms = ['L', 'R'].map((s) => ({
      side: s === 'L' ? -1 : 1,
      upper: bone(`Bip01_${s}_UpperArm`), fore: bone(`Bip01_${s}_Forearm`), hand: bone(`Bip01_${s}_Hand`),
      knuckle: bone(`Bip01_${s}_Finger2`), index: bone(`Bip01_${s}_Finger1`), little: bone(`Bip01_${s}_Finger4`),
      fingers: [1, 2, 3, 4].map((n) => bone(`Bip01_${s}_Finger${n}`)),
    }));
    // Floor points in room space: her seat, a step beside the chair, the break spot.
    const at = (x, z) => station.localToWorld(new T.Vector3(x, 0, z)).setY(0.02);
    this.seat = at(0, 0.62); this.aside = at(0.75, 1.05);
    this.seatYaw = station.rotation.y + Math.PI;
    this.typing = 0;
    this.#drawScreen(true);
  }

  setState(state) {
    if (state === this.state) return;
    const first = this.state === null;
    this.state = state;
    const atDesk = state !== 'idle';
    if (first) this.#put(atDesk);
    else if (atDesk !== this.atDesk) this.path = atDesk ? [this.aside, this.seat] : [this.aside, this.rest];
    this.atDesk = atDesk;
    this.#drawScreen(true);
  }
  #put(atDesk) {
    this.path = null; this.pose = atDesk ? 'sit' : 'idle';
    this.root.position.copy(atDesk ? this.seat : this.rest);
    this.root.rotation.y = this.yaw = atDesk ? this.seatYaw : 0.55;
    for (const [n, a] of Object.entries(this.clips)) a.setEffectiveWeight(n === this.pose ? 1 : 0);
  }

  #walk(dt) {
    if (!this.path) return;
    const goal = this.path[0], d = v().subVectors(goal, this.root.position).setY(0), left = d.length();
    this.pose = 'walk';
    const step = SPEED * 0.85 * dt;
    if (left > step) {
      this.root.position.addScaledVector(d.normalize(), step);
      this.yaw = Math.atan2(d.x, d.z);
    } else {
      this.root.position.copy(goal);
      this.path = this.path.length > 1 ? this.path.slice(1) : null;
      if (!this.path) { this.pose = this.atDesk ? 'sit' : 'idle'; this.yaw = this.atDesk ? this.seatYaw : 0.55; }
    }
  }

  tick(dt) {
    if (!this.state) return;
    this.t += dt;
    this.#walk(dt);
    const k = 1 - Math.exp(-dt * 6);
    const turnBy = Math.atan2(Math.sin(this.yaw - this.root.rotation.y), Math.cos(this.yaw - this.root.rotation.y));
    this.root.rotation.y += turnBy * k;
    for (const [n, a] of Object.entries(this.clips)) a.setEffectiveWeight(a.getEffectiveWeight() + ((n === this.pose ? 1 : 0) - a.getEffectiveWeight()) * k);
    this.clips.walk.timeScale = 0.85;
    this.mixer.update(dt);
    const type = this.state === 'working' && this.pose === 'sit' && !this.path ? 1 : 0;
    this.typing += (type - this.typing) * (1 - Math.exp(-dt * 4));
    if (this.typing > 0.01) { this.root.updateMatrixWorld(true); this.arms.forEach((a) => this.#type(a)); }
    this.screen.glow.intensity = type * 0.9;
    if (type) this.#drawScreen();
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
    const frame = Math.floor(this.t * 6);
    if (!force && frame === this.lastFrame) return;
    this.lastFrame = frame;
    const { ctx: g, tex } = this.screen;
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
