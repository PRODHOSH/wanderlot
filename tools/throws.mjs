// Records real physics throws for src/throws.json, so the browser never has to download a physics engine.
// Dice are only ever thrown from three places: beside a piece on a side, beside a piece on a corner, and from
// Start into the plaza. Run again after changing any of these: node tools/throws.mjs
import { writeFileSync } from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { AXES, H, PLACES } from '../src/dice.js';

const up = q => {
  const Q = new THREE.Quaternion(...q);
  let best = { dot: -1 };
  for (const v in AXES) {
    const d = new THREE.Vector3(...AXES[v]).applyQuaternion(Q).y;
    if (d > best.dot) best = { dot: d, v: +v };
  }
  return best;
};
// Throws from `from` in an arc into the plaza, or into a room: half its width and depth, and the pieces
// standing in it as [x, z, radius], all measured from its middle. The walls only start to hold a die once
// it is inside, so it can fly in from anywhere.
function simulate(from, power, room) {
  const R = 3.05,
    { w: X, d: Z, posts = [] } = room || {},
    G = 26,
    FREE = 0x00010003,
    INSIDE = 0x00010007,
    WALL = 0x00040001,
    FLOOR = 0x00020001;
  for (let tries = 0; tries < 40; tries++) {
    // A crowded space may leave no room at all, and then the dice are allowed to touch the pieces
    const solid = tries < 28 ? posts : [];

    const w = new RAPIER.World({ x: 0, y: -G, z: 0 }),
      rec = [],
      rn = k => (Math.random() - 0.5) * k,
      out = Math.hypot(from.x, from.z) || 1,
      air = room ? 0.74 + power * 0.12 : 1.12 - power * 0.2,
      spin = 14 + power * (room ? 12 : 20);
    w.createCollider(
      RAPIER.ColliderDesc.cuboid(30, 0.5, 30)
        .setTranslation(0, -0.5, 0)
        .setRestitution(0.3)
        .setFriction(0.8)
        .setCollisionGroups(FLOOR),
    );
    if (room) {
      for (const [x, z, hw, hd] of [
        [X + 0.5, 0, 0.5, Z + 1],
        [-X - 0.5, 0, 0.5, Z + 1],
        [0, Z + 0.5, X + 1, 0.5],
        [0, -Z - 0.5, X + 1, 0.5],
      ])
        w.createCollider(
          RAPIER.ColliderDesc.cuboid(hw, 8, hd)
            .setTranslation(x, 8, z)
            .setRestitution(0.3)
            .setCollisionGroups(WALL),
        );
      for (const [x, z, rad] of solid)
        w.createCollider(
          RAPIER.ColliderDesc.cylinder(1, rad)
            .setTranslation(x, 1, z)
            .setRestitution(0.3)
            .setCollisionGroups(WALL),
        );
    }
    for (let i = 0; i < 20 && !room; i++) {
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
        tx = room
          ? X * (0.05 + i * 0.42) + rn(1)
          : (from.x / out) * 1.2 + (from.z / out) * side * 1.5 + rn(0.7),
        tz = room ? rn(Z) : (from.z / out) * 1.2 - (from.x / out) * side * 1.5 + rn(0.7);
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
    const inside = [false, false],
      clear = (p, k) => solid.every(([x, z, rad]) => Math.hypot(p.x - x, p.z - z) > rad + k);
    for (let f = 0; f < 330; f++) {
      w.step();
      rec.push(
        bs.map((b, i) => {
          const t = b.translation(),
            r = b.rotation(),
            v = b.linvel();
          if (
            !inside[i] &&
            (room
              ? Math.abs(t.x) < X - 0.75 &&
                Math.abs(t.z) < Z - 0.75 &&
                (t.y < 2.1 || v.y < 0) &&
                clear(t, 0.75)
              : Math.hypot(t.x, t.z) < R - 0.75)
          ) {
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
      ups = end.map(x => up(x.q));
    if (
      ups.every(u => u.dot > 0.995) &&
      end.every(
        x =>
          x.p[1] < H + 0.05 &&
          (room
            ? Math.abs(x.p[0]) < X && Math.abs(x.p[2]) < Z && clear({ x: x.p[0], z: x.p[2] }, 0.45)
            : Math.hypot(x.p[0], x.p[2]) < R),
      )
    )
      return { rec, ups };
  }
  return null;
}

// Frames are kept 30 times a second as whole-number steps from the frame before, which compress very well
function pack({ rec, ups }, power) {
  const hits = [],
    rows = [];
  let last = Array(14).fill(0),
    prev = null;
  for (let f = 1; f < rec.length; f++)
    for (const i of [0, 1]) {
      const a = rec[f - 1][i].v,
        b = rec[f][i].v;
      if (a < -1.2 && b > a + 2) hits.push([f, +Math.min(1, -a / 9).toFixed(2)]);
    }
  const end = rec.length - 1;
  for (let f = 0; ; f = Math.min(end, f + 2)) {
    const now = rec[f].flatMap(({ p, q }, i) => {
      // q and -q are the same turn: stay on the side nearest to the frame before
      if (prev && q.reduce((s, x, k) => s + x * prev[i][k], 0) < 0) q = q.map(x => -x);
      rec[f][i].q = q;
      return [...p.map(x => Math.round(x * 200)), ...q.map(x => Math.round(x * 1000))];
    });
    prev = rec[f].map(x => x.q);
    rows.push(...now.map((x, k) => x - last[k]));
    last = now;
    if (f === end) break;
  }
  return { power: +power.toFixed(2), up: ups.map(u => u.v), end, hits, rows };
}

await RAPIER.init();
const out = {};
for (const [name, { from, room, n }] of Object.entries(PLACES)) {
  out[name] = [];
  while (out[name].length < n) {
    const power = out[name].length / (n - 1),
      sim = simulate(from, power, room);
    if (sim && sim.rec.length < 190) out[name].push(pack(sim, power));
  }
}
const text = JSON.stringify(out);
writeFileSync(new URL('../src/throws.json', import.meta.url), text);
console.log(
  'throws',
  Object.values(out).map(x => x.length),
  'KB',
  (text.length / 1024) | 0,
);
