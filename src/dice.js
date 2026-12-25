import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// A real physics throw is simulated ahead of time; the pips are then turned so the engine's numbers finish on top.
// The physics engine is large, so it arrives on its own after the board is on screen.
let RAPIER;
export const loadPhysics = async () => {
  RAPIER ??= (await import('@dimforge/rapier3d-compat')).default;
  await RAPIER.init();
};
const H = 0.5,
  axes = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] };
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
  constructor(scene, y) {
    this.y = y;
    this.dice = [0, 1].map(() => this.make());
    this.dice.forEach(d => {
      d.visible = false;
      scene.add(d);
    });
    this.ready = loadPhysics();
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
      ink = new THREE.MeshStandardMaterial({ color: '#23303a', roughness: 0.35 }),
      red = new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8432a') });
    for (const v in axes) {
      const n = new THREE.Vector3(...axes[v]),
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
      d.scale.setScalar(grow);
      d.position.set(
        p.x + (p.z / far) * s * 0.78 + Math.sin(t * 31 + i * 2) * 0.13 * k,
        p.y + Math.sin(t * 27 + i * 1.7) * 0.24 * k,
        p.z - (p.x / far) * s * 0.78 + Math.cos(t * 29 + i) * 0.13 * k,
      );
      d.rotation.set(Math.sin(t * 19 + i) * 0.9 * k + i, t * 5 * k * s, Math.cos(t * 23 + i) * 0.9 * k);
    });
  }
  // Throws from `from` in a high arc over the city and into the plaza. The ring only starts to hold a die
  // once it is inside, so it can fly in from any side of the board.
  simulate(from, power) {
    const R = 3.05,
      G = 26,
      FREE = 0x00010003,
      INSIDE = 0x00010007,
      WALL = 0x00040001,
      FLOOR = 0x00020001;
    for (let tries = 0; tries < 14; tries++) {
      const w = new RAPIER.World({ x: 0, y: -G, z: 0 }),
        rec = [],
        rn = k => (Math.random() - 0.5) * k,
        out = Math.hypot(from.x, from.z) || 1,
        air = 1.12 - power * 0.2,
        spin = 14 + power * 20;
      w.createCollider(
        RAPIER.ColliderDesc.cuboid(30, 0.5, 30)
          .setTranslation(0, -0.5, 0)
          .setRestitution(0.3)
          .setFriction(0.8)
          .setCollisionGroups(FLOOR),
      );
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        w.createCollider(
          RAPIER.ColliderDesc.cuboid(0.7, 8, 0.2)
            .setTranslation(Math.sin(a) * (R + 0.2), 8, Math.cos(a) * (R + 0.2))
            .setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
            .setRestitution(0.35)
            .setCollisionGroups(WALL),
        );
      }
      const cols = [];
      const bs = [0, 1].map(i => {
        const side = i ? 0.78 : -0.78,
          sx = from.x + (from.z / out) * side,
          sz = from.z - (from.x / out) * side,
          sy = from.y + i * 0.25,
          tx = (from.x / out) * 1.2 + (from.z / out) * side * 1.5 + rn(0.7),
          tz = (from.z / out) * 1.2 - (from.x / out) * side * 1.5 + rn(0.7);
        const b = w.createRigidBody(
          RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(sx, sy, sz)
            .setLinvel((tx - sx) / air, (G * air) / 2 - (sy - H) / air, (tz - sz) / air)
            .setAngvel({ x: rn(spin * 2), y: rn(spin), z: rn(spin * 2) })
            .setCcdEnabled(true),
        );
        cols.push(
          w.createCollider(
            RAPIER.ColliderDesc.roundCuboid(H - 0.1, H - 0.1, H - 0.1, 0.1)
              .setRestitution(0.38)
              .setFriction(0.6)
              .setDensity(1.4)
              .setCollisionGroups(FREE),
            b,
          ),
        );
        return b;
      });
      const inside = [false, false];
      for (let f = 0; f < 330; f++) {
        w.step();
        rec.push(
          bs.map((b, i) => {
            const t = b.translation(),
              r = b.rotation(),
              v = b.linvel();
            if (!inside[i] && Math.hypot(t.x, t.z) < R - 0.75) {
              inside[i] = true;
              cols[i].setCollisionGroups(INSIDE);
            }
            return { p: [t.x, t.y, t.z], q: [r.x, r.y, r.z, r.w], v: v.y };
          }),
        );
        if (
          f > 60 &&
          bs.every(b => {
            const l = b.linvel(),
              g = b.angvel();
            return Math.hypot(l.x, l.y, l.z) < 0.03 && Math.hypot(g.x, g.y, g.z) < 0.03;
          })
        )
          break;
      }
      w.free();
      const end = rec.at(-1),
        ups = end.map(x => this.up(x.q));
      if (
        ups.every(u => u.dot > 0.995) &&
        end.every(x => x.p[1] < H + 0.05 && Math.hypot(x.p[0], x.p[2]) < R)
      )
        return { rec, ups };
    }
    return null;
  }
  axis(v) {
    return new THREE.Vector3(...axes[v]);
  }
  up(q) {
    const Q = new THREE.Quaternion(...q);
    let best = { dot: -1 };
    for (const v in axes) {
      const a = new THREE.Vector3(...axes[v]),
        d = a.clone().applyQuaternion(Q).y;
      if (d > best.dot) best = { dot: d, axis: a };
    }
    return best;
  }
  async throw(vals, gsap, { hit, from, power }) {
    await this.ready;
    const hand = this.held ? this.at() : from,
      sim = this.simulate({ x: hand.x, y: hand.y - this.y, z: hand.z }, power);
    this.held = 0;
    if (!sim) return this.dice.forEach(d => (d.visible = false));
    this.dice.forEach((d, i) => {
      d.visible = true;
      gsap.killTweensOf(d.scale);
      d.scale.setScalar(1);
      d.userData.face.quaternion.setFromUnitVectors(new THREE.Vector3(...axes[vals[i]]), sim.ups[i].axis);
    });
    const o = { f: 0 },
      last = sim.rec.length - 1,
      A = new THREE.Quaternion(),
      B = new THREE.Quaternion();
    let seen = 0;
    await gsap.to(o, {
      f: last,
      duration: last / 60 / 1.15,
      ease: 'none',
      onUpdate: () => {
        const f = Math.min(last, o.f | 0),
          g = Math.min(last, f + 1),
          k = o.f - f;
        for (; seen < f; seen++)
          for (let i = 0; i < 2; i++) {
            const v0 = sim.rec[seen][i].v,
              v1 = sim.rec[seen + 1][i].v;
            if (v0 < -1.2 && v1 > v0 + 2) hit?.(Math.min(1, -v0 / 9));
          }
        this.dice.forEach((d, i) => {
          const a = sim.rec[f][i],
            b = sim.rec[g][i];
          d.position.set(...a.p.map((x, j) => x + (b.p[j] - x) * k));
          d.position.y += this.y;
          d.quaternion.copy(A.set(...a.q)).slerp(B.set(...b.q), k);
        });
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
