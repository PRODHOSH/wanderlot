import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// Every throw is a recording of a real physics simulation (tools/throws.mjs). The pips are then turned so the
// engine's numbers finish on top, so a throw can only ever show the result, never change it.
// Dice thrown on the board are a little smaller than those in the plaza, so they fit beside the pieces
export const H = 0.5;
const SMALL = 0.8;
export const AXES = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] };
// The three spots dice are thrown from, in die-sized units measured from the middle of where they land.
// `n` is how many recordings each one has.
export const PLACES = {
  side: {
    from: { x: -2.875, y: 3.375, z: -1.19 },
    room: { w: 3.62, d: 1.94, posts: [[-2.875, -1.5, 0.52]] },
    n: 56,
  },
  corner: {
    from: { x: -2.625, y: 3.375, z: -1.19 },
    room: { w: 4.62, d: 1.94, posts: [[-2.625, -1, 0.52]] },
    n: 28,
  },
  plaza: { from: { x: -13.875, y: 2.58, z: 13.375 }, n: 24 },
};
// Undoes the packing: every number is stored as the step from the frame before it
export const frames = r => {
  if (r.frames) return r.frames;
  const now = Array(14).fill(0),
    out = [];
  for (let i = 0; i < r.rows.length; i += 14) {
    for (let k = 0; k < 14; k++) now[k] += r.rows[i + k];
    out.push(now.map((x, k) => x / (k % 7 < 3 ? 200 : 1000)));
  }
  return (r.frames = out);
};
const pat = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
  ],
  5: [
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [0, 0],
  ],
  6: [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ],
};
export class Dice {
  // `y` is the floor of the plaza and `top` the face of the board spaces
  constructor(scene, y, top) {
    this.y = y;
    this.top = top;
    this.dice = [0, 1].map(() => this.make());
    this.dice.forEach(d => {
      d.visible = false;
      scene.add(d);
    });
    this.ready = import('./throws.json').then(m => (this.sets = m.default));
  }
  make() {
    const g = new THREE.Group(),
      face = new THREE.Group();
    g.add(face);
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(H * 2, H * 2, H * 2, 5, 0.13),
      new THREE.MeshPhysicalMaterial({
        color: '#fffaf0',
        roughness: 0.3,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
      }),
    );
    body.castShadow = true;
    face.add(body);
    const pg = new THREE.SphereGeometry(1, 16, 10),
      ink = new THREE.MeshStandardMaterial({ color: '#1d1a2b', roughness: 0.35 }),
      red = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6b4a') });
    for (const v in AXES) {
      const n = new THREE.Vector3(...AXES[v]),
        q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      for (const [a, b] of pat[v]) {
        const m = new THREE.Mesh(pg, v === '1' ? red : ink),
          r = v === '1' ? 0.17 : 0.1;
        m.scale.set(r, r, 0.02);
        m.position.set(a * 0.25, b * 0.25, H).applyQuaternion(q);
        m.quaternion.copy(q);
        face.add(m);
      }
    }
    g.userData.face = face;
    return g;
  }
  // The dice sit in an invisible hand and rattle until they are thrown. `at` gives the hand's position.
  hold(at) {
    this.at = at;
    this.held = performance.now();
    this.dice.forEach(d => {
      d.visible = true;
      d.scale.setScalar(0.01);
    });
  }
  // How hard the throw will be, 0 to 1. It changes the spin and the arc, never the numbers.
  get power() {
    return this.held ? Math.min(1, (performance.now() - this.held) / 1100) : 0;
  }
  drop() {
    if (!this.held) return;
    this.held = 0;
    this.dice.forEach(d => (d.visible = false));
  }
  tick(t) {
    if (!this.held) return;
    const p = this.at(),
      k = 0.35 + this.power * 0.65,
      far = Math.hypot(p.x, p.z) || 1,
      grow = Math.min(1, (performance.now() - this.held) / 140);
    this.dice.forEach((d, i) => {
      const s = i ? 1 : -1;
      d.scale.setScalar(grow * SMALL);
      d.position.set(
        p.x + (p.z / far) * s * 0.6 + Math.sin(t * 31 + i * 2) * 0.13 * k,
        p.y + Math.sin(t * 27 + i * 1.7) * 0.24 * k,
        p.z - (p.x / far) * s * 0.6 + Math.cos(t * 29 + i) * 0.13 * k,
      );
      d.rotation.set(Math.sin(t * 19 + i) * 0.9 * k + i, t * 5 * k * s, Math.cos(t * 23 + i) * 0.9 * k);
    });
  }
  axis(v) {
    return new THREE.Vector3(...AXES[v]);
  }
  // The recording that suits the strength of the throw and stays clear of the other pieces standing around
  choose(name, power, posts = []) {
    let best,
      low = Infinity;
    for (const r of this.sets[name]) {
      const f = frames(r);
      let cost = Math.abs(r.power - power) + Math.random() * 0.25 + (r === this.last ? 1 : 0);
      for (const [x, z, rad] of posts)
        for (let k = 0; k < f.length; k++)
          for (const i of [0, 7]) {
            const near = rad + 0.55 - Math.hypot(f[k][i] - x, f[k][i + 2] - z);
            if (near > 0 && f[k][i + 1] < 1.7) cost += near * (k > f.length - 4 ? 6 : 0.4);
          }
      if (cost < low) [low, best] = [cost, r];
    }
    return (this.last = best);
  }
  async throw(vals, gsap, { hit, from, power, room }) {
    await this.ready;
    const hand = this.held ? this.at() : from,
      k = room ? SMALL : 1,
      floor = room ? this.top : this.y,
      name = room ? (room.corner ? 'corner' : 'side') : 'plaza',
      start = PLACES[name].from,
      // In the plaza the recording is turned to come from wherever the thrower stands
      ry = room ? room.ry : Math.atan2(hand.x, hand.z) - Math.atan2(start.x, start.z),
      c = Math.cos(ry),
      s = Math.sin(ry),
      ox = room?.x ?? 0,
      oz = room?.z ?? 0,
      turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
      posts = room?.posts.map(p => p.map(v => v / k)),
      r = this.choose(name, power, posts),
      rec = frames(r),
      // Slides from the shaking hand into the recording, so the dice never jump
      ease = this.dice.map(d => (this.held ? d.position.clone() : null)),
      A = new THREE.Quaternion(),
      B = new THREE.Quaternion(),
      at = new THREE.Vector3();
    this.held = 0;
    this.dice.forEach((d, i) => {
      d.visible = true;
      gsap.killTweensOf(d.scale);
      d.scale.setScalar(k);
      d.userData.face.quaternion.setFromUnitVectors(this.axis(vals[i]), this.axis(r.up[i]));
    });
    const o = { f: 0 },
      place = () => {
        const g = o.f >= r.end ? rec.length - 1 : Math.min(rec.length - 1, o.f / 2),
          a = rec[Math.floor(g)],
          b = rec[Math.ceil(g)],
          u = g % 1;
        this.dice.forEach((d, i) => {
          const j = i * 7,
            [x, y, z] = [0, 1, 2].map(n => (a[j + n] + (b[j + n] - a[j + n]) * u) * k);
          at.set(ox + x * c + z * s, floor + y, oz - x * s + z * c);
          if (ease[i] && o.f < 12) at.lerp(ease[i], (1 - o.f / 12) ** 2);
          d.position.copy(at);
          d.quaternion
            .copy(A.fromArray(a, j + 3))
            .slerp(B.fromArray(b, j + 3), u)
            .normalize()
            .premultiply(turn);
        });
      };
    let seen = 0;
    place();
    await gsap.to(o, {
      f: r.end,
      duration: r.end / 60 / 1.15,
      ease: 'none',
      onUpdate: () => {
        for (; r.hits[seen]?.[0] <= o.f; seen++) hit?.(r.hits[seen][1]);
        place();
      },
    });
  }
  hide(gsap) {
    this.dice.forEach(d =>
      gsap.to(d.scale, {
        x: 0.001,
        y: 0.001,
        z: 0.001,
        duration: 0.25,
        ease: 'back.in',
        onComplete: () => (d.visible = false),
      }),
    );
  }
}
