// Walking routes on a grid. Furniture and walls block cells; A* finds the way.
export class Nav {
  constructor(x0, z0, x1, z1, cell = 0.25) {
    Object.assign(this, { x0, z0, cell, w: Math.ceil((x1 - x0) / cell), h: Math.ceil((z1 - z0) / cell) });
    this.grid = new Uint8Array(this.w * this.h);
  }

  block(ax, az, bx, bz, margin = 0.22) {
    const c = this.cell;
    const i0 = Math.max(0, Math.floor((ax - margin - this.x0) / c)), i1 = Math.min(this.w - 1, Math.floor((bx + margin - this.x0) / c));
    const j0 = Math.max(0, Math.floor((az - margin - this.z0) / c)), j1 = Math.min(this.h - 1, Math.floor((bz + margin - this.z0) / c));
    for (let j = j0; j <= j1; j++) this.grid.fill(1, j * this.w + i0, j * this.w + i1 + 1);
  }

  #cell({ x, z }) {
    const clamp = (v, n) => Math.max(0, Math.min(n - 1, v));
    return clamp(Math.floor((z - this.z0) / this.cell), this.h) * this.w + clamp(Math.floor((x - this.x0) / this.cell), this.w);
  }
  #point(k) { return { x: this.x0 + ((k % this.w) + 0.5) * this.cell, z: this.z0 + (Math.floor(k / this.w) + 0.5) * this.cell }; }

  // Nearest free cell, searching outwards.
  #free(k) {
    const seen = new Set([k]), queue = [k];
    for (let q = 0; q < queue.length; q++) {
      const at = queue[q];
      if (!this.grid[at]) return at;
      const x = at % this.w;
      for (const [d, ok] of [[1, x < this.w - 1], [-1, x > 0], [this.w, at + this.w < this.grid.length], [-this.w, at >= this.w]]) {
        if (ok && !seen.has(at + d)) { seen.add(at + d); queue.push(at + d); }
      }
    }
    return k;
  }

  #clear(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (this.cell / 3));
    for (let i = 0; i <= n; i++) if (this.grid[this.#cell({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })]) return false;
    return true;
  }

  // Points from a to b, or null when there is no way.
  path(a, b) {
    const start = this.#free(this.#cell(a)), goal = this.#free(this.#cell(b));
    const gx = goal % this.w, gz = Math.floor(goal / this.w);
    const guess = (k) => { const dx = Math.abs((k % this.w) - gx), dz = Math.abs(Math.floor(k / this.w) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const cost = new Map([[start, 0]]), from = new Map(), done = new Set();
    // Buckets by rounded score: small, and quick enough for this grid.
    const open = []; const push = (k, f) => { (open[Math.round(f * 4)] ??= []).push(k); };
    push(start, guess(start));
    for (let f = 0; f < open.length; f++) {
      while (open[f]?.length) {
        const k = open[f].pop();
        if (done.has(k)) continue;
        if (k === goal) return this.#smooth(from, start, goal);
        done.add(k);
        const x = k % this.w, z = Math.floor(k / this.w);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, nz = z + dz;
          if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= this.w || nz >= this.h) continue;
          const n = nz * this.w + nx;
          if (this.grid[n] || (dx && dz && (this.grid[z * this.w + nx] || this.grid[nz * this.w + x]))) continue;
          const g = cost.get(k) + (dx && dz ? 1.414 : 1);
          if (g < (cost.get(n) ?? Infinity)) { cost.set(n, g); from.set(n, k); push(n, Math.max(f / 4, g + guess(n))); }
        }
      }
    }
    return null;
  }

  #smooth(from, start, goal) {
    const all = [];
    for (let k = goal; k !== undefined; k = k === start ? undefined : from.get(k)) all.unshift(this.#point(k));
    const out = [all[0]];
    for (let i = 0; i < all.length - 1;) {
      let j = all.length - 1;
      while (j > i + 1 && !this.#clear(all[i], all[j])) j--;
      out.push(all[j]); i = j;
    }
    return out;
  }
}
