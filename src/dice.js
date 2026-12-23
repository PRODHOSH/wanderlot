import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// A real physics throw is simulated ahead of time; the pips are then turned so the engine's numbers finish on top.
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
    this.ready = RAPIER.init();
  }
  make() {
    const g = new THREE.Group(),
      face = new THREE.Group();
    g.add(face);
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(H * 2, H * 2, H * 2, 5, 0.13),
      new THREE.MeshPhysicalMaterial({
        color: '#fff3dc',
        roughness: 0.3,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
      }),
    );
    body.castShadow = true;
    face.add(body);
    const pg = new THREE.SphereGeometry(1, 16, 10),
      ink = new THREE.MeshStandardMaterial({ color: '#23303a', roughness: 0.35 }),
      red = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a36').multiplyScalar(1.5) });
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
  simulate() {
    for (let tries = 0; tries < 12; tries++) {
      const w = new RAPIER.World({ x: 0, y: -26, z: 0 }),
        R = 3.1,
        rec = [];
      w.createCollider(
        RAPIER.ColliderDesc.cuboid(8, 0.5, 8)
          .setTranslation(0, -0.5, 0)
          .setRestitution(0.35)
          .setFriction(0.7),
      );
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        w.createCollider(
          RAPIER.ColliderDesc.cuboid(0.8, 6, 0.2)
            .setTranslation(Math.sin(a) * (R + 0.2), 6, Math.cos(a) * (R + 0.2))
            .setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
            .setRestitution(0.5),
        );
      }
      const a = Math.random() * 6.28,
        rn = k => (Math.random() - 0.5) * k;
      const bs = [0, 1].map(i => {
        const b = w.createRigidBody(
          RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(
              Math.sin(a) * 1.9 + (i ? 0.75 : -0.75) * Math.cos(a),
              3.4 + i * 0.5,
              Math.cos(a) * 1.9 - (i ? 0.75 : -0.75) * Math.sin(a),
            )
            .setLinvel(-Math.sin(a) * 7 + rn(2), 1, -Math.cos(a) * 7 + rn(2))
            .setAngvel({ x: rn(26), y: rn(26), z: rn(26) }),
        );
        w.createCollider(
          RAPIER.ColliderDesc.roundCuboid(H - 0.1, H - 0.1, H - 0.1, 0.1)
            .setRestitution(0.42)
            .setFriction(0.55)
            .setDensity(1.4),
          b,
        );
        return b;
      });
      for (let f = 0; f < 260; f++) {
        w.step();
        rec.push(
          bs.map(b => {
            const t = b.translation(),
              r = b.rotation(),
              v = b.linvel();
            return { p: [t.x, t.y, t.z], q: [r.x, r.y, r.z, r.w], v: v.y };
          }),
        );
        if (
          f > 40 &&
          bs.every(b => {
            const l = b.linvel(),
              g = b.angvel();
            return Math.hypot(l.x, l.y, l.z) < 0.03 && Math.hypot(g.x, g.y, g.z) < 0.03;
          })
        )
          break;
      }
      w.free();
      const ups = rec.at(-1).map(x => this.up(x.q));
      if (ups.every(u => u.dot > 0.995) && rec.at(-1).every(x => x.p[1] < H + 0.05)) return { rec, ups };
    }
    return null;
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
  async throw(vals, gsap, onHit) {
    await this.ready;
    const sim = this.simulate();
    if (!sim) return;
    this.dice.forEach((d, i) => {
      d.visible = true;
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
            if (v0 < -1.2 && v1 > v0 + 2) onHit?.(Math.min(1, -v0 / 9));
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
