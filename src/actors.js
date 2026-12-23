import * as THREE from 'three';
import { Kit, shinyMat } from './kit.js';
const eyes = (k, x, y, z, gap = 0.13, r = 0.055) => {
  for (const s of [-1, 1]) {
    k.ball('#fffaf0', r, x + s * gap, y, z, { n: 12 });
    k.ball('#1b1a20', r * 0.6, x + s * gap, y + r * 0.1, z + r * 0.62, { n: 10 });
  }
};
// Six original creature-vehicles. All face +z and stand on y=0.
const shades = (k, y, z, w = 0.17) => {
  for (const s of [-1, 1]) k.rbox('#15181d', w, 0.12, 0.05, s * w * 0.58, y, z, { rad: 0.03 });
  k.box('#15181d', w * 2.3, 0.03, 0.03, 0, y + 0.045, z);
};
const makers = {
  duck(k, c) {
    k.ball('#ffd23f', 0.36, 0, 0.42, -0.02, { s: [1, 0.82, 1.2], n: 24 })
      .ball('#ffd23f', 0.25, 0, 0.86, 0.16, { n: 22 })
      .cyl('#ffd23f', 0.15, 0.22, 0.25, 0, 0.66, 0.12)
      .ball('#f58a2c', 0.13, 0, 0.81, 0.42, { s: [1.15, 0.42, 1.1] })
      .add(new THREE.ConeGeometry(0.12, 0.3, 10), '#ffd23f', 0, 0.56, -0.45, { r: [-0.9, 0, 0] });
    k.torus(c, 0.4, 0.12, 0, 0.3, 0, { r: [Math.PI / 2, 0, 0], n: 32 });
    for (let i = 0; i < 6; i++)
      k.ball('#ffffff', 0.075, Math.sin(i * 1.047) * 0.47, 0.35, Math.cos(i * 1.047) * 0.47, { n: 8 });
    shades(k, 0.92, 0.385);
    for (const s of [-1, 1]) k.rbox('#f58a2c', 0.16, 0.05, 0.24, s * 0.15, 0.03, 0.08);
  },
  cactus(k, c) {
    k.cyl('#c8693f', 0.25, 0.19, 0.28, 0, 0.14, 0, { n: 20 })
      .cyl('#d97c4e', 0.28, 0.28, 0.07, 0, 0.29, 0, { n: 20 })
      .add(new THREE.CapsuleGeometry(0.2, 0.55, 8, 18), '#3f9a5c', 0, 0.7, 0);
    for (let i = 0; i < 10; i++)
      k.add(
        new THREE.CapsuleGeometry(0.022, 0.56, 3, 6),
        '#59b574',
        Math.sin(i * 0.628) * 0.195,
        0.7,
        Math.cos(i * 0.628) * 0.195,
      );
    for (const [s, y] of [
      [-1, 0.62],
      [1, 0.78],
    ])
      k.add(new THREE.CapsuleGeometry(0.075, 0.13, 5, 10), '#3f9a5c', s * 0.27, y, 0, {
        r: [0, 0, 1.57],
      }).add(new THREE.CapsuleGeometry(0.075, 0.2, 5, 10), '#3f9a5c', s * 0.37, y + 0.13, 0);
    for (let i = 0; i < 5; i++)
      k.ball(c, 0.07, Math.sin(i * 1.257) * 0.08, 1.2, Math.cos(i * 1.257) * 0.08, { n: 8 });
    k.ball('#ffd23f', 0.045, 0, 1.24, 0, { n: 8 });
    shades(k, 0.92, 0.21, 0.15);
    k.torus('#1f5a35', 0.06, 0.016, 0, 0.74, 0.2, { arc: Math.PI, r: [0, 0, Math.PI] });
  },
  toast(k, c) {
    k.rbox('#a8642f', 0.72, 0.7, 0.2, 0, 0.62, 0, { rad: 0.09 }).rbox(
      '#f2cf93',
      0.6,
      0.58,
      0.06,
      0,
      0.62,
      0.085,
      { rad: 0.03 },
    );
    for (const s of [-1, 1])
      k.ball('#a8642f', 0.2, s * 0.2, 0.93, 0, { s: [1, 0.8, 0.5] }).ball(
        '#f2cf93',
        0.15,
        s * 0.18,
        0.91,
        0.075,
        { s: [1, 0.7, 0.3] },
      );
    k.rbox('#ffd95a', 0.2, 0.16, 0.05, 0.14, 0.88, 0.14, { rad: 0.03, r: [0, 0, 0.3] });
    eyes(k, 0, 0.7, 0.14, 0.12, 0.07);
    k.ball('#7a2f1f', 0.07, 0, 0.5, 0.115, { s: [1.2, 0.8, 0.4] });
    for (const s of [-1, 1])
      k.cyl('#5a3a22', 0.025, 0.025, 0.24, s * 0.15, 0.16, 0, { n: 8 })
        .rbox(c, 0.16, 0.1, 0.26, s * 0.15, 0.05, 0.04)
        .cyl('#5a3a22', 0.022, 0.022, 0.28, s * 0.45, 0.56, 0, { r: [0, 0, s * 0.7], n: 8 })
        .ball('#ffffff', 0.06, s * 0.54, 0.45, 0, { n: 10 });
  },
  yeti(k, c) {
    k.ball('#f4f8fb', 0.4, 0, 0.48, 0, { s: [0.95, 1.05, 0.85], n: 20 }).ball('#f4f8fb', 0.3, 0, 0.92, 0.03, {
      n: 20,
    });
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        y = 0.2 + (i / 46) * 0.92,
        r = y < 0.75 ? 0.37 - Math.abs(y - 0.5) * 0.3 : 0.27;
      if (Math.cos(a) > 0.5 && y > 0.72) continue;
      k.add(new THREE.ConeGeometry(0.055, 0.15, 5), '#ffffff', Math.sin(a) * r, y, Math.cos(a) * r * 0.9, {
        r: [Math.cos(a) * 2, 0, -Math.sin(a) * 2],
      });
    }
    k.ball('#8fc3dc', 0.2, 0, 0.9, 0.19, { s: [1, 0.82, 0.6] });
    eyes(k, 0, 0.96, 0.29, 0.08, 0.055);
    k.rbox('#ffffff', 0.05, 0.06, 0.02, -0.04, 0.81, 0.3).rbox('#ffffff', 0.05, 0.06, 0.02, 0.04, 0.81, 0.3);
    for (const s of [-1, 1])
      k.add(new THREE.ConeGeometry(0.055, 0.2, 8), '#d9c7a0', s * 0.2, 1.2, 0, { r: [0, 0, -s * 0.4] })
        .ball('#f4f8fb', 0.13, s * 0.4, 0.5, 0.05, { s: [0.8, 1.7, 0.9] })
        .ball('#8fc3dc', 0.13, s * 0.17, 0.06, 0.1, { s: [1, 0.5, 1.4] });
    k.torus(c, 0.25, 0.06, 0, 0.7, 0.02, { r: [Math.PI / 2, 0, 0] }).rbox(
      c,
      0.1,
      0.3,
      0.05,
      0.13,
      0.55,
      0.34,
    );
  },
  kettle(k, c) {
    k.ball(c, 0.42, 0, 0.5, 0, { s: [1, 0.86, 1], n: 24 })
      .cyl('#e8c27a', 0.3, 0.34, 0.08, 0, 0.14, 0, { n: 24 })
      .cyl(c, 0.2, 0.26, 0.1, 0, 0.86, 0, { n: 20 })
      .ball('#e8c27a', 0.08, 0, 0.96, 0);
    k.cyl(c, 0.06, 0.11, 0.42, 0.44, 0.62, 0, { r: [0, 0, -0.8] }).torus('#5a3326', 0.34, 0.04, 0, 0.82, 0, {
      arc: Math.PI,
      r: [0, Math.PI / 2, 0],
    });
    for (const s of [-1, 1]) k.ball('#5a3326', 0.1, s * 0.2, 0.07, 0.12, { s: [1, 0.7, 1.5] });
    eyes(k, 0, 0.56, 0.37);
    k.torus('#1b1a20', 0.05, 0.014, 0, 0.45, 0.4, { arc: Math.PI, r: [Math.PI, 0, 0] });
  },
  snail(k, c) {
    k.rbox('#f0d9a8', 0.36, 0.2, 0.95, 0, 0.12, 0.05, { rad: 0.1 })
      .cyl('#f0d9a8', 0.11, 0.15, 0.42, 0, 0.36, 0.42, { r: [0.25, 0, 0] })
      .ball('#f0d9a8', 0.17, 0, 0.6, 0.48);
    for (let i = 0; i < 5; i++)
      k.torus(i % 2 ? '#fff0cf' : c, 0.36 - i * 0.075, 0.1 - i * 0.008, 0, 0.5, -0.12, {
        r: [0, Math.PI / 2, 0],
      });
    k.ball(c, 0.3, 0, 0.5, -0.12, { s: [0.62, 1, 1] });
    for (const s of [-1, 1])
      k.cyl('#f0d9a8', 0.025, 0.03, 0.22, s * 0.09, 0.8, 0.48, { r: [0, 0, -s * 0.2] });
    eyes(k, 0, 0.92, 0.48, 0.12, 0.07);
    k.lantern('#ffb65c', 0, 0.98, -0.12, 1.1);
  },
  crane(k, c) {
    k.add(new THREE.ConeGeometry(0.28, 0.85, 4), '#fff6e2', 0, 0.5, -0.05, {
      r: [Math.PI / 2 - 0.25, Math.PI / 4, 0],
      s: [1, 1, 0.8],
    });
    for (const s of [-1, 1]) {
      k.add(new THREE.ConeGeometry(0.24, 0.85, 3), c, s * 0.42, 0.68, -0.08, {
        r: [0, 0, -s * 1.15],
        s: [1, 1, 0.22],
      });
      k.cyl('#e8c27a', 0.02, 0.02, 0.34, s * 0.1, 0.17, 0, { n: 6 });
      k.box('#e8c27a', 0.1, 0.03, 0.2, s * 0.1, 0.015, 0.05);
    }
    k.cyl('#fff6e2', 0.05, 0.09, 0.5, 0, 0.84, 0.34, { n: 4, r: [0.35, 0, 0] })
      .add(new THREE.OctahedronGeometry(0.14), '#fff6e2', 0, 1.1, 0.46)
      .add(new THREE.ConeGeometry(0.05, 0.26, 4), '#ff6242', 0, 1.08, 0.64, { r: [Math.PI / 2, 0, 0] })
      .ball(c, 0.07, 0, 1.24, 0.43);
    eyes(k, 0, 1.13, 0.54, 0.07, 0.035);
  },
  cart(k, c) {
    k.rbox('#8a4f34', 0.62, 0.36, 0.72, 0, 0.42, 0).rbox(c, 0.7, 0.07, 0.8, 0, 0.62, 0);
    for (const s of [-1, 1]) {
      k.torus('#3b2620', 0.19, 0.045, s * 0.36, 0.22, 0, { r: [0, Math.PI / 2, 0] }).cyl(
        '#e8c27a',
        0.06,
        0.06,
        0.06,
        s * 0.36,
        0.22,
        0,
        { r: [0, 0, Math.PI / 2] },
      );
      for (const z of [-0.33, 0.33]) k.cyl('#5a3326', 0.025, 0.025, 0.62, s * 0.3, 0.92, z, { n: 6 });
    }
    for (let i = 0; i < 5; i++)
      k.box(i % 2 ? '#fff0cf' : c, 0.17, 0.05, 0.9, (i - 2) * 0.17, 1.24 - Math.abs(i - 2) * 0.035, 0);
    k.cyl('#fff6e2', 0.2, 0.12, 0.14, 0, 0.74, 0.05)
      .cyl('#f4b93e', 0.17, 0.17, 0.02, 0, 0.81, 0.05)
      .ball('#fff6e2', 0.06, 0.06, 0.83, 0.06, { n: 8 });
    eyes(k, 0, 0.47, 0.37);
    k.lantern('#ff8a4a', 0.34, 1.06, 0.4, 0.8).lantern('#ff8a4a', -0.34, 1.06, 0.4, 0.8);
  },
  turtle(k, c) {
    k.cyl(c, 0.4, 0.46, 0.34, 0, 0.42, -0.05, { n: 28 })
      .cyl('#fff0cf', 0.37, 0.4, 0.05, 0, 0.61, -0.05, { n: 28 })
      .torus('#e8c27a', 0.41, 0.03, 0, 0.58, -0.05, { r: [Math.PI / 2, 0, 0] })
      .torus('#e8c27a', 0.46, 0.03, 0, 0.27, -0.05, { r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 10; i++)
      k.ball('#e8c27a', 0.03, Math.sin(i * 0.628) * 0.44, 0.43, Math.cos(i * 0.628) * 0.44 - 0.05, { n: 6 });
    k.ball('#8fbf7f', 0.2, 0, 0.44, 0.56, { s: [1, 0.95, 1] });
    for (const s of [-1, 1])
      for (const z of [-0.33, 0.25]) k.ball('#8fbf7f', 0.13, s * 0.36, 0.12, z, { s: [1, 0.9, 1.2] });
    eyes(k, 0, 0.5, 0.72, 0.09, 0.05);
    k.cyl('#5a3326', 0.025, 0.025, 0.5, 0.2, 0.72, -0.05, { n: 6, r: [0, 0, 1.2] }).ball(
      '#ff6242',
      0.07,
      0.43,
      0.8,
      -0.05,
    );
  },
  whale(k, c) {
    k.ball(c, 0.42, 0, 0.74, 0, { s: [0.85, 0.75, 1.25], n: 24 })
      .ball('#fff0cf', 0.4, 0, 0.66, 0.03, { s: [0.8, 0.62, 1.18], n: 24 })
      .cyl(c, 0.05, 0.16, 0.4, 0, 0.82, -0.58, { r: [-1.2, 0, 0] });
    for (const s of [-1, 1]) {
      k.ball(c, 0.16, s * 0.16, 0.95, -0.78, { s: [1.2, 0.25, 0.7] }).ball(c, 0.16, s * 0.4, 0.6, 0.08, {
        s: [1.3, 0.25, 0.7],
        r: [0, 0, -s * 0.5],
      });
      for (const z of [-0.1, 0.15]) k.cyl('#e8c27a', 0.012, 0.012, 0.3, s * 0.12, 0.3, z, { n: 4 });
    }
    k.rbox('#8a4f34', 0.32, 0.16, 0.42, 0, 0.13, 0.02).lantern('#ffd07a', 0, 0.3, 0.02, 0.7);
    eyes(k, 0, 0.8, 0.47, 0.19, 0.05);
  },
};
export function makeToken(type, color) {
  const k = new Kit();
  makers[type](k, color);
  const inner = k.build(shinyMat),
    g = new THREE.Group();
  inner.scale.setScalar(1.12);
  g.add(inner);
  g.userData.inner = inner;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.66, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.7),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  ring.position.y = 0.02;
  g.add(ring);
  g.userData.ring = ring;
  return g;
}

const dome = (k, c, r, x, y, z, tip = '#e8c27a', s = 1.05) =>
  k
    .add(new THREE.SphereGeometry(r, 20, 12, 0, 6.284, 0, Math.PI / 2), c, x, y, z, { s: [1, s, 1] })
    .cyl(tip, 0.012, 0.03, r * 0.7, x, y + r * s + r * 0.28, z, { n: 8 });
const gable = (k, c, w, d, h, y, x = 0, z = 0) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  k.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), c, x, y, z - d / 2);
};

const roofFor = {
  brazil: ['flat', '#fffaf0'],
  israel: ['flat', '#f7efdc'],
  italy: ['hip', '#b5583d'],
  germany: ['gable', '#9c4a36'],
  china: ['hip', '#3f6f73'],
  france: ['hip', '#5d6f7c'],
  uk: ['gable', '#4b5a64'],
  usa: ['flat', '#d9d3c6'],
};
const wallFor = {
  brazil: ['#f2c14e', '#5fb0a5', '#ee8a6a', '#f6efe0'],
  israel: ['#efe0bd', '#e6d3a8', '#f5ecd6', '#e6d3a8'],
  italy: ['#e8b48a', '#f0cf9f', '#dd9a78', '#f3dfc0'],
  germany: ['#f3ead7', '#e2c9a0', '#dfe3dc', '#efd9b8'],
  china: ['#f4ede0', '#e8d9c0', '#f4ede0', '#dfcdb0'],
  france: ['#f3ead8', '#e9dcc3', '#f3ead8', '#e4d6ba'],
  uk: ['#b0604a', '#a8553f', '#f1ebe0', '#b0604a'],
  usa: ['#b77f63', '#dfe5e6', '#9fb4be', '#e6dcc8'],
};
const topper = (k, country, w, d, y, big) => {
  const [t, c] = roofFor[country];
  if (t === 'gable') gable(k, c, w * 1.14, d * 1.12, w * (big ? 0.5 : 0.72), y);
  else if (t === 'hip') k.roof(c, w * 1.16, d * 1.16, w * (big ? 0.42 : 0.6), y);
  else {
    k.box(c, w * 1.08, 0.07, d * 1.08, 0, y + 0.035, 0);
    if (t === 'dome') dome(k, c, w * (big ? 0.2 : 0.32), 0, y + 0.06, 0);
    else k.box(c, w * 0.4, w * 0.24, d * 0.35, w * 0.22, y + 0.12, -d * 0.2);
  }
};
// A small house with door, step, framed windows and chimney
const house = (k, country, n) => {
  const w = 0.52,
    h = 0.5,
    d = 0.52,
    W = wallFor[country][n];
  k.box('#9aa3a8', w * 1.14, 0.05, d * 1.14, 0, 0.025, 0).box(W, w, h, d, 0, 0.05 + h / 2, 0);
  k.box('#5a3a28', 0.13, 0.26, 0.03, 0, 0.18, d / 2 + 0.01)
    .box('#e8c27a', 0.02, 0.02, 0.02, 0.04, 0.18, d / 2 + 0.03)
    .box('#b9c0c3', 0.2, 0.04, 0.12, 0, 0.06, d / 2 + 0.06);
  for (const s of [-1, 1])
    k.box('#ffffff', 0.15, 0.17, 0.02, s * 0.165, 0.36, d / 2 + 0.005)
      .box('#ffd48a', 0.11, 0.13, 0.025, s * 0.165, 0.36, d / 2 + 0.008, { glow: 1.25 })
      .box('#ffffff', 0.02, 0.15, 0.16, s * (w / 2 + 0.003), 0.34, 0)
      .box('#ffd48a', 0.025, 0.12, 0.12, s * (w / 2 + 0.005), 0.34, 0, { glow: 1.25 });
  topper(k, country, w, d, 0.05 + h);
  if (country === 'norway' || country === 'turkiye')
    k.box('#8a5a4a', 0.08, 0.24, 0.08, w * 0.24, 0.05 + h + 0.2, -0.08);
};
// A hotel: glass lobby, canopy, five balconied floors, plant room, and the country's roofline
const hotel = (k, country, color) => {
  const w = 1.42,
    d = 0.95,
    W = wallFor[country][0],
    f = 0.36;
  k.box('#aeb6ba', w * 1.18, 0.08, d * 1.35, 0, 0.04, 0.06).box(
    '#2c4a5a',
    w * 0.96,
    0.4,
    d * 0.94,
    0,
    0.28,
    0,
  );
  for (let i = 0; i < 7; i++)
    k.box('#ffe2ab', 0.15, 0.32, 0.02, (i - 3) * 0.19, 0.26, d * 0.475, { glow: 1.5 });
  for (let i = 0; i < 8; i++) k.box('#d9dfe2', 0.03, 0.4, 0.04, (i - 3.5) * 0.19, 0.28, d * 0.48);
  k.box(color, 0.74, 0.05, 0.42, 0, 0.5, d * 0.66).box('#ffffff', 0.76, 0.02, 0.44, 0, 0.535, d * 0.66);
  for (const s of [-1, 1])
    k.cyl('#c9a25c', 0.02, 0.02, 0.44, s * 0.32, 0.28, d * 0.84, { n: 8 })
      .ball('#4f9a56', 0.11, s * 0.52, 0.24, d * 0.66, { n: 9 })
      .cyl('#6b4a3a', 0.07, 0.06, 0.12, s * 0.52, 0.13, d * 0.66, { n: 10 });
  k.box('#b8323f', 0.3, 0.012, 0.5, 0, 0.088, d * 0.78);
  let y = 0.5;
  for (let j = 0; j < 5; j++) {
    k.box(W, w, f, d * 0.88, 0, y + f / 2, 0).box('#f4f1ea', w * 1.03, 0.035, d * 0.93, 0, y + f, 0);
    for (const z of [1, -1])
      for (let i = 0; i < 5; i++) {
        const x = ((i - 2) * w) / 5.3;
        k.box('#33505f', 0.17, 0.23, 0.02, x, y + 0.19, z * d * 0.443).box(
          '#ffd48a',
          0.15,
          0.1,
          0.025,
          x,
          y + ((i * 7 + j * 3) % 3 ? 0.22 : 0.16),
          z * d * 0.444,
          { glow: (i + j * 2) % 4 ? 1.3 : 0.35 },
        );
        if (z > 0)
          k.box('#eceff0', 0.21, 0.025, 0.11, x, y + 0.055, d * 0.49).box(
            '#c3cbd0',
            0.21,
            0.08,
            0.012,
            x,
            y + 0.11,
            d * 0.54,
          );
      }
    for (const s of [-1, 1])
      for (const z of [-0.22, 0.22])
        k.box('#33505f', 0.02, 0.23, 0.2, s * w * 0.502, y + 0.19, z).box(
          '#ffd48a',
          0.025,
          0.12,
          0.16,
          s * w * 0.503,
          y + 0.2,
          z,
          { glow: 1.2 },
        );
    y += f;
  }
  k.box(color, w * 1.04, 0.1, d * 0.96, 0, y + 0.06, 0);
  y += 0.11;
  k.at(0, 0, 0, 0, q => topper(q, country, w * 0.9, d * 0.8, y, true));
  if (['flat', 'dome'].includes(roofFor[country][0]))
    k.cyl('#9aa3a8', 0.1, 0.1, 0.2, -0.48, y + 0.16, -0.2, { n: 12 }).box(
      '#6d8fa3',
      0.3,
      0.02,
      0.2,
      0.45,
      y + 0.12,
      0.18,
      { r: [0.4, 0, 0] },
    );
};
// 0 owned land, 1 to 4 houses, 5 hotel
export function makeBuilding(level, country, color, owner) {
  const k = new Kit(),
    dark = '#4a4038',
    pole = (x, z, h) =>
      k
        .cyl(dark, 0.02, 0.025, h, x, h / 2, z, { n: 8 })
        .box(owner, 0.32, 0.21, 0.02, x + 0.17, h - 0.13, z)
        .ball('#e8c27a', 0.035, x, h, z, { n: 8 });
  if (!level) {
    k.box('#4c7f62', 1.9, 0.02, 1.3, 0, 0.01, 0);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) k.box('#e9e2d2', 0.05, 0.2, 0.03, -0.85 + i * 0.34, 0.1, s * 0.6);
      k.box('#e9e2d2', 1.8, 0.03, 0.02, 0, 0.14, s * 0.6);
    }
    pole(0, 0, 1.2);
    return k.build();
  }
  k.box('#7fae5c', 2.05, 0.02, 1.45, 0, 0.01, 0);
  if (level < 5) {
    for (let i = 0; i < level; i++) {
      const [x, z] =
        level === 4
          ? [
              [-0.68, 0.28],
              [0.0, 0.28],
              [0.68, 0.28],
              [-0.34, -0.42],
            ][i]
          : level === 1
            ? [0, 0.05]
            : level === 2
              ? [i * 0.8 - 0.4, 0.05]
              : [(i - 1) * 0.68, 0.05];
      k.at(x, 0.02, z, 0, q => house(q, country, i), level === 1 ? 1.35 : level === 2 ? 1.2 : 1);
    }
  } else hotel(k, country, color);
  pole(-0.98, 0.64, 1.1);
  return k.build();
}
