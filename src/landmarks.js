import * as THREE from 'three';
import { Kit, shinyMat } from './kit.js';
// One landmark per country, built from simple solids with a shared, calm palette. Origin is the ground, height about 3.
const PI = Math.PI,
  PALE = '#f5f0e6',
  SLATE = '#51646f',
  GRASS = '#4c7f62',
  V = (x, y, z) => new THREE.Vector3(x, y, z);
const beam = (k, c, a, b, r) => {
  const p = V(...a),
    q = V(...b),
    d = q.clone().sub(p),
    g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  const m = p.add(q).multiplyScalar(0.5);
  return k.add(g, c, m.x, m.y, m.z);
};
const lawn = (k, r) =>
  k
    .cyl('#7f959a', r + 0.1, r + 0.12, 0.06, 0, 0.03, 0, { n: 40 })
    .cyl(GRASS, r, r, 0.08, 0, 0.04, 0, { n: 40 });
export const palm = (k, x, z, h = 1) => {
  k.cyl('#a07a55', 0.035, 0.06, h, x, h / 2, z, { n: 7 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283;
    k.ball('#4f9a52', 0.24, x + Math.sin(a) * 0.2, h + 0.02, z + Math.cos(a) * 0.2, {
      s: [0.32, 0.16, 1.25],
      r: [0.35, a, 0],
      n: 8,
    });
  }
};
const L = {
  france(k) {
    lawn(k, 1.25);
    const c = '#8a6f58',
      R = h => 0.82 * Math.exp(-1.02 * h) + 0.035;
    const hs = [0, 0.35, 0.7, 1.05, 1.5, 2, 2.6, 3.2];
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      for (let i = 0; i < 7; i++) {
        const a = hs[i],
          b = hs[i + 1],
          t = 0.075 - i * 0.008;
        beam(k, c, [sx * R(a), 0.08 + a, sz * R(a)], [sx * R(b), 0.08 + b, sz * R(b)], t);
        if (i < 6) {
          beam(k, c, [sx * R(a), 0.08 + a, sz * R(a)], [sx * R(b), 0.08 + b, -sz * R(b)], 0.018);
          beam(k, c, [sx * R(a), 0.08 + a, sz * R(a)], [-sx * R(b), 0.08 + b, sz * R(b)], 0.018);
        }
      }
    k.box(c, 1.12, 0.08, 1.12, 0, 0.8, 0)
      .box(c, 0.58, 0.07, 0.58, 0, 1.58, 0)
      .box(c, 0.16, 0.1, 0.16, 0, 3.28, 0)
      .cyl(c, 0.012, 0.03, 0.5, 0, 3.55, 0, { n: 6 });
    for (const s of [-1, 1]) {
      k.torus(c, 0.56, 0.035, 0, 0.2, s * 0.72, { arc: PI, n: 20 });
      k.torus(c, 0.56, 0.035, s * 0.72, 0.2, 0, { arc: PI, r: [0, PI / 2, 0], n: 20 });
    }
  },
  uk(k) {
    lawn(k, 1.25);
    const w = '#d9b98a',
      t = '#c7a26e';
    k.box(w, 1.7, 0.62, 0.55, -0.35, 0.39, -0.3).box(SLATE, 1.74, 0.08, 0.6, -0.35, 0.73, -0.3);
    for (let i = 0; i < 7; i++)
      k.box(t, 0.05, 0.72, 0.6, -1.15 + i * 0.27, 0.42, -0.3).add(
        new THREE.ConeGeometry(0.05, 0.2, 4),
        t,
        -1.15 + i * 0.27,
        0.88,
        -0.02,
      );
    for (let i = 0; i < 6; i++)
      k.box('#ffe0a0', 0.1, 0.3, 0.01, -1.02 + i * 0.27, 0.42, -0.02, { glow: 1.15 });
    k.box(w, 0.56, 2.3, 0.56, 0.72, 1.2, -0.05);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) k.box(t, 0.08, 2.5, 0.08, 0.72 + a * 0.27, 1.28, -0.05 + b * 0.27);
    k.box(t, 0.66, 0.08, 0.66, 0.72, 1.72, -0.05)
      .box(w, 0.6, 0.52, 0.6, 0.72, 2.02, -0.05)
      .box(t, 0.7, 0.07, 0.7, 0.72, 2.32, -0.05);
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      k.at(0.72, 2.02, -0.05, a, q =>
        q
          .cyl('#2d3f4a', 0.235, 0.235, 0.02, 0, 0, 0.305, { r: [PI / 2, 0, 0], n: 24 })
          .cyl('#fff6de', 0.2, 0.2, 0.03, 0, 0, 0.31, { r: [PI / 2, 0, 0], n: 24, glow: 1.2 })
          .box('#2d3f4a', 0.018, 0.15, 0.012, 0, 0.06, 0.33)
          .box('#2d3f4a', 0.1, 0.018, 0.012, 0.04, 0, 0.33),
      );
    }
    k.add(new THREE.ConeGeometry(0.44, 0.62, 4).rotateY(PI / 4), SLATE, 0.72, 2.66, -0.05)
      .box('#ffe0a0', 0.2, 0.13, 0.2, 0.72, 2.94, -0.05, { glow: 1.2 })
      .add(new THREE.ConeGeometry(0.2, 0.42, 4).rotateY(PI / 4), SLATE, 0.72, 3.2, -0.05)
      .ball('#d9a93f', 0.035, 0.72, 3.43, -0.05, { n: 8 });
  },
  italy(k) {
    lawn(k, 1.4);
    const c = '#dfc49c',
      d = '#c9a97c',
      n = 26,
      E = [1.2, 0.98];
    for (let f = 0; f < 3; f++) {
      const y = 0.1 + f * 0.44,
        cut = f === 2 ? 17 : n;
      for (let i = 0; i < cut; i++) {
        const a = (i / n) * 6.283,
          x = Math.sin(a) * E[0],
          z = Math.cos(a) * E[1];
        k.at(x, y, z, Math.atan2(x / E[0] ** 2, z / E[1] ** 2), q => {
          q.box(c, 0.1, 0.4, 0.2, 0, 0.2, 0).box('#6b5640', 0.19, 0.26, 0.05, 0.145, 0.13, -0.05);
          q.box(c, 0.3, 0.1, 0.19, 0.13, 0.36, 0).box(d, 0.32, 0.035, 0.24, 0.13, 0.425, 0);
        });
      }
    }
    k.cyl('#d8bd90', 0.86, 0.92, 0.05, 0, 0.12, 0, { s: [1.12, 1, 0.9], n: 32 });
    for (let i = 0; i < 3; i++)
      k.torus(d, 0.72 + i * 0.11, 0.05, 0, 0.2 + i * 0.17, 0, {
        r: [PI / 2, 0, 0],
        s: [1.2, 0.98, 1],
        n: 36,
      });
  },
  germany(k) {
    lawn(k, 1.4);
    const c = '#ddcba8',
      d = '#c5b18b';
    k.box(d, 2.5, 0.08, 0.95, 0, 0.12, 0);
    for (let i = 0; i < 6; i++)
      for (const z of [-0.26, 0.26])
        k.cyl(c, 0.075, 0.09, 1.15, -0.95 + i * 0.38, 0.73, z, { n: 14 })
          .box(d, 0.22, 0.06, 0.22, -0.95 + i * 0.38, 0.19, z)
          .box(d, 0.2, 0.05, 0.2, -0.95 + i * 0.38, 1.32, z);
    k.box(c, 2.3, 0.22, 0.85, 0, 1.45, 0)
      .box(d, 2.42, 0.06, 0.96, 0, 1.58, 0)
      .box(c, 1.5, 0.24, 0.7, 0, 1.73, 0)
      .box(d, 1.6, 0.05, 0.78, 0, 1.87, 0);
    for (const s of [-1, 1])
      k.box(c, 0.34, 0.8, 0.6, s * 1.24, 0.5, 0).add(
        new THREE.ConeGeometry(0.33, 0.2, 4).rotateY(PI / 4),
        d,
        s * 1.24,
        1,
        0,
      );
    const g = '#4f8f7c';
    for (let i = 0; i < 4; i++)
      k.ball(g, 0.085, -0.24 + i * 0.16, 2.06, 0.16, { s: [0.7, 1, 1.5], n: 10 })
        .ball(g, 0.05, -0.24 + i * 0.16, 2.2, 0.3, { n: 8 })
        .box(g, 0.025, 0.16, 0.025, -0.24 + i * 0.16, 1.95, 0.24);
    k.box(g, 0.3, 0.14, 0.2, 0, 2.02, -0.1)
      .cyl(g, 0.03, 0.06, 0.34, 0, 2.22, -0.1, { n: 8 })
      .ball(g, 0.055, 0, 2.43, -0.1, { n: 8 });
  },
  china(k) {
    lawn(k, 1.42);
    for (let i = 0; i < 3; i++) {
      const r = 1.25 - i * 0.19,
        y = 0.14 + i * 0.14;
      k.cyl(PALE, r, r + 0.03, 0.14, 0, y, 0, { n: 48 });
      for (let j = 0; j < 28; j++) {
        const a = (j / 28) * 6.283;
        if (Math.abs(Math.sin(a)) > 0.13)
          k.box('#ffffff', 0.03, 0.1, 0.03, Math.sin(a) * (r - 0.03), y + 0.12, Math.cos(a) * (r - 0.03));
      }
    }
    for (let i = 0; i < 6; i++) k.box('#ffffff', 0.3, 0.07, 0.1, 0, 0.1 + i * 0.075, 1.36 - i * 0.1);
    let y = 0.5;
    for (const [r, h, R] of [
      [0.68, 0.44, 0.98],
      [0.52, 0.26, 0.76],
      [0.37, 0.24, 0.56],
    ]) {
      k.cyl('#b8372c', r, r, h, 0, y + h / 2, 0, { n: 28 });
      for (let j = 0; j < 14; j++) {
        const a = (j / 14) * 6.283;
        k.box('#d9a93f', 0.03, h, 0.03, Math.sin(a) * r, y + h / 2, Math.cos(a) * r);
      }
      y += h;
      k.cyl('#3f8f7a', r + 0.1, r + 0.02, 0.07, 0, y + 0.02, 0, { n: 28 })
        .cyl('#2d5fa0', r * 0.62, R, 0.24, 0, y + 0.15, 0, { n: 40 })
        .torus('#d9a93f', R - 0.01, 0.022, 0, y + 0.04, 0, { r: [PI / 2, 0, 0], n: 40 });
      y += 0.22;
    }
    k.add(new THREE.ConeGeometry(0.25, 0.34, 32), '#2d5fa0', 0, y + 0.16, 0)
      .ball('#e2b23f', 0.09, 0, y + 0.38, 0)
      .cyl('#e2b23f', 0.02, 0.05, 0.16, 0, y + 0.5, 0, { n: 8 });
  },
  brazil(k) {
    lawn(k, 1.42);
    const g = '#5f9a58',
      r = '#8d8a80';
    k.ball(r, 1, -0.15, 0.1, -0.2, { s: [0.92, 1.75, 0.8], n: 18 })
      .ball(g, 1, -0.25, 0.05, -0.1, { s: [1.05, 1.1, 0.95], n: 18 })
      .ball(g, 0.62, 0.72, 0.1, 0.3, { s: [1, 0.9, 1], n: 14 })
      .ball(r, 0.5, 0.85, 0.15, -0.3, { s: [0.8, 1.7, 0.8], n: 14 });
    const w = '#fbfaf6',
      y = 1.78;
    k.box('#d6d1c5', 0.3, 0.14, 0.3, -0.15, y + 0.05, -0.2)
      .cyl(w, 0.09, 0.15, 0.72, -0.15, y + 0.46, -0.2, { n: 12 })
      .ball(w, 0.075, -0.15, y + 0.93, -0.2, { n: 12 })
      .box(w, 1.02, 0.1, 0.1, -0.15, y + 0.7, -0.2)
      .box(w, 0.7, 0.14, 0.08, -0.15, y + 0.66, -0.2);
    for (const s of [-1, 1]) k.ball(w, 0.05, -0.15 + s * 0.53, y + 0.7, -0.2, { n: 8 });
    palm(k, -0.7, 1.02, 0.8);
    palm(k, 0.05, 1.2, 0.95);
    palm(k, 1.15, 0.72, 0.75);
  },
  usa(k) {
    k.rbox('#6f878d', 2.5, 0.08, 2.5, 0, 0.04, 0, { rad: 0.03 });
    const tower = (x, z, w, d, h, c, g) =>
      k.at(x, 0.08, z, 0, q => {
        q.box(c, w, h, d, 0, h / 2, 0);
        const n = Math.max(2, Math.round(w / 0.16)),
          m = Math.round(h / 0.2);
        for (let i = 0; i < n; i++)
          for (const s of [1, -1])
            q.box(
              g,
              (w / n) * 0.55,
              h * 0.93,
              0.012,
              ((i - (n - 1) / 2) * w) / n,
              h * 0.5,
              s * (d / 2 + 0.003),
            ).box(
              g,
              0.012,
              h * 0.93,
              (d / n) * 0.55,
              s * (w / 2 + 0.003),
              h * 0.5,
              ((i - (n - 1) / 2) * d) / n,
            );
        for (let j = 1; j < m; j++) q.box(c, w * 1.015, 0.045, d * 1.015, 0, (j * h) / m, 0);
        for (let i = 0; i < 9; i++)
          q.box(
            '#ffd992',
            0.06,
            0.08,
            0.016,
            ((((i * 5) % n) - (n - 1) / 2) * w) / n,
            h * (0.12 + i * 0.09),
            d / 2 + 0.006,
            { glow: 1.2 },
          );
      });
    tower(0, -0.15, 0.82, 0.72, 1.9, '#e4dac6', '#59707e');
    tower(0, -0.15, 0.58, 0.5, 2.6, '#e4dac6', '#59707e');
    tower(0, -0.15, 0.34, 0.3, 3.05, '#e4dac6', '#59707e');
    k.cyl('#b9c1c4', 0.05, 0.1, 0.3, 0, 3.27, -0.15, { n: 10 }).cyl(
      '#b9c1c4',
      0.01,
      0.03,
      0.45,
      0,
      3.6,
      -0.15,
      { n: 6 },
    );
    tower(0.85, 0.4, 0.5, 0.55, 1.75, '#7fa3b5', '#c8dde6');
    tower(-0.82, 0.45, 0.52, 0.5, 1.4, '#b77f63', '#5b6b74');
    tower(-0.85, -0.65, 0.5, 0.55, 2.05, '#8fa6b0', '#dbe8ed');
    tower(0.85, -0.7, 0.55, 0.5, 1.25, '#c9b79a', '#5d717c');
    for (const x of [-0.35, 0.15, 0.6])
      k.cyl('#7a5a45', 0.02, 0.03, 0.2, x, 0.18, 1, { n: 6 }).ball('#5f9f5b', 0.14, x, 0.36, 1, { n: 10 });
  },
  israel(k) {
    lawn(k, 1.4);
    const c = '#e6d3a8',
      d = '#d2bb8a';
    const wall = (x, z, w, ry, h = 0.55) =>
      k.at(x, 0.08, z, ry, q => {
        q.box(c, w, h, 0.16, 0, h / 2, 0);
        for (let i = 0; i < Math.floor(w / 0.16); i++)
          q.box(c, 0.09, 0.1, 0.16, -w / 2 + 0.09 + i * 0.165, h + 0.05, 0);
        q.box(d, w * 1.01, 0.03, 0.18, 0, h * 0.55, 0);
      });
    wall(0, 0.95, 2, 0);
    wall(1, 0, 1.8, PI / 2);
    wall(-1, 0, 1.8, PI / 2);
    wall(0, -0.9, 2, 0);
    k.box('#7a5b3c', 0.3, 0.4, 0.2, 0, 0.28, 0.96).cyl('#7a5b3c', 0.15, 0.15, 0.2, 0, 0.48, 0.96, {
      r: [PI / 2, 0, 0],
      n: 18,
    });
    for (const [x, z] of [
      [1, 0.95],
      [-1, 0.95],
      [1, -0.9],
      [-1, -0.9],
    ])
      k.box(c, 0.34, 0.85, 0.34, x, 0.5, z).box(d, 0.4, 0.06, 0.4, x, 0.94, z);
    k.cyl(c, 0.2, 0.24, 1.75, -0.5, 0.95, -0.35, { n: 18 })
      .cyl(d, 0.28, 0.24, 0.1, -0.5, 1.86, -0.35, { n: 18 })
      .cyl(c, 0.15, 0.17, 0.32, -0.5, 2.06, -0.35, { n: 16 })
      .add(new THREE.SphereGeometry(0.17, 18, 10, 0, 6.284, 0, PI / 2), '#8fb0b8', -0.5, 2.22, -0.35)
      .cyl('#d9a93f', 0.01, 0.02, 0.2, -0.5, 2.45, -0.35, { n: 6 });
    for (const [x, z, w, h] of [
      [0.4, -0.4, 0.6, 0.6],
      [0.45, 0.25, 0.5, 0.42],
      [-0.35, 0.3, 0.5, 0.5],
      [0.05, -0.1, 0.4, 0.75],
    ]) {
      k.box(PALE, w, h, w * 0.8, x, 0.08 + h / 2, z);
      for (const s of [-1, 1])
        k.box('#5e7885', 0.07, 0.12, 0.01, x + s * w * 0.24, 0.08 + h * 0.62, z + w * 0.403);
    }
    palm(k, 0.72, 0.62, 0.85);
    palm(k, -0.72, 0.62, 0.7);
  },
};
export const LANDMARKS = Object.keys(L);
export const landmark = (k, d) => L[d](k);
// A row of tidy town houses that face the road
export function townhouse(k, seed) {
  const W = [PALE, '#f0dcc3', '#e6e9e4', '#f3d5c5', '#dbe5e8'][seed % 5],
    R = ['#b9583f', '#51646f', '#a9503c'][seed % 3],
    f = 2 + (seed % 2),
    w = 0.72,
    d = 0.66;
  k.box('#d3ccbd', w * 1.06, 0.05, d * 1.08, 0, 0.025, 0);
  for (let j = 0; j < f; j++) {
    const y = 0.05 + j * 0.4;
    k.box(W, w, 0.4, d, 0, y + 0.2, 0).box('#ffffff', w * 1.03, 0.03, d * 1.04, 0, y + 0.4, 0);
    for (const z of [1, -1])
      for (const s of [-1, 0, 1]) {
        if (!j && !s && z > 0) {
          k.box('#3e5a66', 0.15, 0.28, 0.02, 0, y + 0.15, d / 2 + 0.004);
          continue;
        }
        k.box('#ffffff', 0.15, 0.21, 0.015, s * 0.22, y + 0.21, z * (d / 2 + 0.003)).box(
          (seed + j * 2 + s) % 3 ? '#6f8d9b' : '#ffd992',
          0.11,
          0.17,
          0.015,
          s * 0.22,
          y + 0.21,
          z * (d / 2 + 0.008),
          (seed + j * 2 + s) % 3 ? {} : { glow: 1.2 },
        );
      }
  }
  const y = 0.05 + f * 0.4,
    h = 0.3,
    s = new THREE.Shape();
  s.moveTo(-d / 2 - 0.07, 0);
  s.lineTo(d / 2 + 0.07, 0);
  s.lineTo(0, h);
  k.add(
    new THREE.ExtrudeGeometry(s, { depth: w + 0.08, bevelEnabled: false }).rotateY(PI / 2),
    R,
    -w / 2 - 0.04,
    y,
    0,
  ).box('#c9beb0', 0.09, 0.26, 0.1, w * 0.28, y + 0.2, -0.12);
}
// The big wheel: only the wheel turns, the cabins stay upright
export function wheel() {
  const g = new THREE.Group(),
    k = new Kit(),
    rim = new Kit(),
    cabs = [];
  for (const s of [-1, 1])
    for (const x of [-1, 1]) beam(k, '#f4f7f8', [x * 0.62, 0, s * 0.3], [0, 1.65, s * 0.16], 0.045);
  k.cyl('#d8d2c4', 1.05, 1.08, 0.06, 0, 0.03, 0, { n: 36 });
  for (const z of [-0.13, 0.13]) {
    rim.torus('#ffffff', 1.3, 0.03, 0, 0, z, { n: 56 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      beam(rim, '#dfe7ea', [0, 0, z], [Math.sin(a) * 1.3, Math.cos(a) * 1.3, z], 0.012);
    }
  }
  rim.cyl('#c9371f', 0.11, 0.11, 0.42, 0, 0, 0, { r: [PI / 2, 0, 0], n: 20 });
  const r = rim.build();
  r.position.y = 1.65;
  for (let i = 0; i < 12; i++) {
    const c = new Kit(),
      col = ['#c9371f', '#e9a92f', '#1f9d8b', '#3b78c9'][i % 4];
    c.rbox(col, 0.22, 0.2, 0.2, 0, -0.14, 0, { rad: 0.05 }).box('#dff1f7', 0.225, 0.08, 0.16, 0, -0.12, 0);
    const m = c.build();
    g.add(m);
    cabs.push(m);
  }
  g.add(k.build(), r);
  g.userData.turn = t => {
    r.rotation.z = -t;
    cabs.forEach((c, i) =>
      c.position.set(Math.sin((i / 12) * 6.283 + t) * 1.3, 1.65 + Math.cos((i / 12) * 6.283 + t) * 1.3, 0),
    );
  };
  g.userData.turn(0);
  return g;
}
export function carGeo() {
  const k = new Kit();
  k.rbox('#ffffff', 0.2, 0.1, 0.42, 0, 0.1, 0, { rad: 0.035 })
    .rbox('#ffffff', 0.17, 0.08, 0.23, 0, 0.18, -0.02, { rad: 0.03 })
    .box('#27343b', 0.172, 0.055, 0.19, 0, 0.18, -0.02)
    .box('#27343b', 0.13, 0.055, 0.235, 0, 0.18, -0.02)
    .box('#fff3c4', 0.15, 0.025, 0.01, 0, 0.11, 0.211);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      k.cyl('#22292d', 0.042, 0.042, 0.03, x * 0.095, 0.045, z * 0.13, { r: [0, 0, PI / 2], n: 12 });
  return k.build().children[0].geometry;
}
// Playing pieces: glossy green houses, and one larger red hotel
export function piece(hotel) {
  const k = new Kit(),
    c = hotel ? '#d3281f' : '#17914a',
    w = hotel ? 0.92 : 0.36,
    h = hotel ? 0.36 : 0.24,
    d = hotel ? 0.4 : 0.38,
    s = new THREE.Shape(),
    e = 0.05,
    r = hotel ? 0.26 : 0.22;
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(w / 2 + e, h);
  s.lineTo(0, h + r);
  s.lineTo(-w / 2 - e, h);
  s.lineTo(-w / 2, h);
  const o = { depth: d - 0.04, bevelSize: 0.018, bevelThickness: 0.02, bevelSegments: 3 };
  if (!hotel)
    k.add(new THREE.ExtrudeGeometry(s, o), c, 0, 0.018, -d / 2 + 0.02).box(
      c,
      0.07,
      0.16,
      0.07,
      0.1,
      h + r * 0.78,
      -0.05,
    );
  else {
    const q = new THREE.Shape();
    q.moveTo(-d / 2, 0);
    q.lineTo(d / 2, 0);
    q.lineTo(d / 2, h);
    q.lineTo(d / 2 + e, h);
    q.lineTo(0, h + r);
    q.lineTo(-d / 2 - e, h);
    q.lineTo(-d / 2, h);
    k.add(new THREE.ExtrudeGeometry(q, { ...o, depth: w - 0.04 }).rotateY(PI / 2), c, -w / 2 + 0.02, 0.018, 0)
      .box(c, 0.1, 0.2, 0.1, -0.26, h + r * 0.8, 0)
      .box(c, 0.1, 0.2, 0.1, 0.26, h + r * 0.8, 0);
    for (const x of [-0.28, 0, 0.28]) k.box('#a81a13', 0.1, 0.14, 0.02, x, 0.19, d / 2 + 0.012);
  }
  return k.build(shinyMat);
}
// Prison bars that drop over a player
export function cage() {
  const k = new Kit(),
    c = '#45525b';
  for (const y of [0.03, 1.62]) {
    k.box(c, 1.16, 0.07, 0.09, 0, y, 0.54)
      .box(c, 1.16, 0.07, 0.09, 0, y, -0.54)
      .box(c, 0.09, 0.07, 1.16, 0.54, y, 0)
      .box(c, 0.09, 0.07, 1.16, -0.54, y, 0);
  }
  for (let i = 0; i < 6; i++) {
    const u = -0.54 + i * 0.216;
    for (const s of [-1, 1])
      k.cyl(c, 0.026, 0.026, 1.6, u, 0.82, s * 0.54, { n: 8 }).cyl(c, 0.026, 0.026, 1.6, s * 0.54, 0.82, u, {
        n: 8,
      });
  }
  k.box('#e0b23f', 0.2, 0.18, 0.07, 0, 0.82, 0.6).torus('#c9d2d6', 0.06, 0.018, 0, 0.93, 0.6, {
    arc: PI,
    n: 12,
  });
  return k.build(shinyMat);
}
// Things that stand on the grass outside each corner
export function corner(k, kind) {
  if (kind === 'start') {
    k.at(0, 0, 0, 0, q => {
      q.rbox('#c9371f', 1.1, 0.85, 0.62, 0, 0.55, 0, { rad: 0.07 });
      const s = new THREE.Shape();
      s.moveTo(-0.63, 0);
      s.lineTo(0.63, 0);
      s.lineTo(0, 0.55);
      q.add(
        new THREE.ExtrudeGeometry(s, {
          depth: 0.62,
          bevelSize: 0.03,
          bevelThickness: 0.03,
          bevelSegments: 2,
        }),
        '#c9371f',
        0,
        0.92,
        -0.31,
      )
        .torus('#14303d', 0.19, 0.05, 0, 1.52, 0, { arc: PI, n: 18 })
        .box('#ffffff', 0.26, 0.42, 0.03, 0, 0.34, 0.315)
        .box('#ffffff', 1.12, 0.06, 0.635, 0, 0.8, 0);
      for (const x of [-0.36, 0.36]) q.cyl('#14303d', 0.1, 0.1, 0.7, x, 0.1, 0, { r: [PI / 2, 0, 0], n: 16 });
    });
  }
  if (kind === 'prison') {
    const c = '#a9b2b5',
      d = '#8b969a';
    k.box(c, 1.5, 1.05, 1.1, 0, 0.5, 0).box(d, 1.58, 0.08, 1.18, 0, 1.05, 0);
    for (const x of [-0.45, 0.1, 0.5])
      k.box('#24333b', 0.24, 0.26, 0.02, x, 0.72, 0.555)
        .box('#dfe5e7', 0.02, 0.26, 0.03, x - 0.05, 0.72, 0.565)
        .box('#dfe5e7', 0.02, 0.26, 0.03, x + 0.05, 0.72, 0.565);
    k.box('#3e4d55', 0.3, 0.5, 0.03, -0.15, 0.25, 0.56)
      .cyl(d, 0.24, 0.3, 1.75, 0.85, 0.85, -0.35, { n: 8 })
      .cyl('#46565f', 0.36, 0.36, 0.3, 0.85, 1.85, -0.35, { n: 8 })
      .box('#ffe6a8', 0.52, 0.14, 0.52, 0.85, 1.86, -0.35, { glow: 1.3 })
      .add(new THREE.ConeGeometry(0.44, 0.3, 8), '#46565f', 0.85, 2.15, -0.35);
  }
  if (kind === 'vacation') {
    k.cyl('#ecd9ac', 1.15, 1.25, 0.1, 0, 0, 0, { n: 32 }).cyl('#8a6a4a', 0.025, 0.03, 1.2, -0.25, 0.6, 0.1, {
      n: 8,
    });
    for (let i = 0; i < 8; i++)
      k.add(
        new THREE.ConeGeometry(0.72, 0.28, 3, 1, false, (i * PI) / 4, PI / 4),
        i % 2 ? '#ffffff' : '#c9371f',
        -0.25,
        1.28,
        0.1,
      );
    k.box('#2f8fc4', 0.3, 0.04, 0.72, 0.32, 0.2, 0.2).box('#2f8fc4', 0.3, 0.4, 0.04, 0.32, 0.38, -0.2, {
      r: [-0.4, 0, 0],
    });
    palm(k, 0.7, -0.4, 1.5);
    palm(k, -0.8, -0.5, 1.15);
    k.ball('#e9a92f', 0.12, -0.3, 0.16, 0.72);
  }
  if (kind === 'goprison') {
    k.box('#5a666d', 2, 0.05, 1.2, 0, 0, 0)
      .rbox('#ffffff', 1.25, 0.3, 0.6, 0, 0.3, 0, { rad: 0.08 })
      .rbox('#25425c', 0.68, 0.26, 0.54, -0.05, 0.54, 0, { rad: 0.07 })
      .box('#25425c', 1.27, 0.1, 0.61, 0, 0.3, 0)
      .box('#9fc4d6', 0.6, 0.15, 0.55, -0.05, 0.55, 0)
      .box('#e23a2e', 0.14, 0.08, 0.16, -0.05, 0.71, 0.12, { glow: 1.7 })
      .box('#3b7fe0', 0.14, 0.08, 0.16, -0.05, 0.71, -0.12, { glow: 1.7 })
      .box('#fff3c4', 0.02, 0.08, 0.14, 0.63, 0.34, 0.18, { glow: 1.4 })
      .box('#fff3c4', 0.02, 0.08, 0.14, 0.63, 0.34, -0.18, { glow: 1.4 });
    for (const x of [-0.4, 0.4])
      for (const z of [-0.3, 0.3])
        k.cyl('#20272b', 0.13, 0.13, 0.09, x, 0.15, z, { r: [PI / 2, 0, 0], n: 16 });
  }
}
