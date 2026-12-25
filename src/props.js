import * as THREE from 'three';
import { Kit } from './kit.js';
import { palm } from './landmarks.js';
// Things that move, open or decorate: vehicles, boxes, money and street furniture.
const PI = Math.PI;
const tri = (pts, depth) => {
  const s = new THREE.Shape();
  pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
};
// A passenger jet, nose along +z
export function jet(k, tail = '#e04a30') {
  k.cyl('#ffffff', 0.13, 0.13, 0.95, 0, 0, 0, { r: [PI / 2, 0, 0], n: 20 })
    .ball('#ffffff', 0.13, 0, 0, 0.475, { s: [1, 1, 1.7], n: 20 })
    .add(new THREE.ConeGeometry(0.13, 0.46, 20), '#ffffff', 0, 0.035, -0.69, { r: [-PI / 2 - 0.08, 0, 0] })
    .box('#1f3c4d', 0.15, 0.045, 0.07, 0, 0.075, 0.585)
    .cyl(tail, 0.1315, 0.1315, 0.05, 0, 0, -0.38, { r: [PI / 2, 0, 0], n: 20 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) k.box('#3d6f8f', 0.012, 0.035, 0.035, s * 0.127, 0.035, 0.36 - i * 0.085);
    k.add(
      tri(
        [
          [0, 0.14],
          [0.78, -0.17],
          [0.78, -0.27],
          [0, -0.14],
        ],
        0.028,
      ).rotateX(PI / 2),
      '#e6ecef',
      s * 0.08,
      -0.045,
      0.02,
      { s: [s, 1, 1] },
    )
      .add(
        tri(
          [
            [0, 0.07],
            [0.3, -0.08],
            [0.3, -0.14],
            [0, -0.07],
          ],
          0.02,
        ).rotateX(PI / 2),
        '#e6ecef',
        s * 0.04,
        0.06,
        -0.76,
        { s: [s, 1, 1] },
      )
      .cyl('#8b979e', 0.056, 0.05, 0.2, s * 0.33, -0.105, 0.05, { r: [PI / 2, 0, 0], n: 14 })
      .cyl('#28343b', 0.044, 0.044, 0.01, s * 0.33, -0.105, 0.152, { r: [PI / 2, 0, 0], n: 14 })
      .box(tail, 0.02, 0.09, 0.1, s * 0.86, 0.01, 0.2, { r: [0, 0, -s * 0.25] });
  }
  return k.add(
    tri(
      [
        [-0.17, 0],
        [0.12, 0],
        [-0.12, 0.34],
        [-0.24, 0.34],
      ],
      0.026,
    ).rotateY(-PI / 2),
    tail,
    0,
    0.09,
    -0.72,
  );
}
export const makeJet = tail => jet(new Kit(), tail).build();
// The prison service helicopter. `userData.spin(t)` turns both rotors.
export function helicopter() {
  const g = new THREE.Group(),
    k = new Kit(),
    B = '#2f56b8',
    top = new Kit(),
    back = new Kit();
  k.ball(B, 0.5, 0, 0, 0.05, { s: [0.82, 0.82, 1.15], n: 26 })
    .ball('#9fd6ea', 0.42, 0, 0.04, 0.27, { s: [0.84, 0.8, 0.98], n: 24 })
    .rbox('#ffffff', 0.84, 0.12, 0.8, 0, -0.12, -0.05, { rad: 0.05 })
    .cyl(B, 0.06, 0.15, 1.05, 0, 0.12, -0.9, { r: [-PI / 2 + 0.05, 0, 0], n: 14 })
    .box(B, 0.04, 0.36, 0.2, 0, 0.3, -1.4, { r: [0.35, 0, 0] })
    .cyl('#c5ced3', 0.04, 0.05, 0.22, 0, 0.48, 0, { n: 10 })
    .ball('#ff5340', 0.05, 0.16, 0.42, -0.1, { glow: 2.2, n: 10 })
    .ball('#4aa8ff', 0.05, -0.16, 0.42, -0.1, { glow: 2.2, n: 10 })
    .cyl('#28343b', 0.012, 0.012, 1.3, 0, -1, 0, { n: 6 })
    .torus('#e9b23a', 0.09, 0.025, 0, -1.7, 0, { arc: PI * 1.5, n: 16 });
  for (const s of [-1, 1]) {
    k.cyl('#c5ced3', 0.025, 0.025, 1.05, s * 0.34, -0.56, 0.05, { r: [PI / 2, 0, 0], n: 8 });
    for (const z of [-0.22, 0.3])
      k.cyl('#c5ced3', 0.018, 0.018, 0.24, s * 0.31, -0.45, z, { r: [0, 0, s * 0.3], n: 6 });
  }
  for (let i = 0; i < 4; i++)
    top.at(0, 0, 0, (i * PI) / 2, q => q.rbox('#28343b', 0.09, 0.018, 1.25, 0, 0, 0.64, { rad: 0.006 }));
  top.cyl('#8b979e', 0.08, 0.08, 0.06, 0, 0, 0, { n: 14 });
  for (let i = 0; i < 3; i++) back.box('#28343b', 0.012, 0.46, 0.05, 0, 0, 0, { r: [(i * PI) / 3, 0, 0] });
  const a = top.build(),
    b = back.build();
  a.position.y = 0.6;
  b.position.set(0.05, 0.32, -1.42);
  g.add(k.build(), a, b);
  g.userData.spin = t => {
    a.rotation.y = t * 24;
    b.rotation.x = t * 31;
  };
  return g;
}
export function balloon(a, b) {
  const k = new Kit(),
    n = 12;
  for (let i = 0; i < n; i++)
    k.add(
      new THREE.SphereGeometry(1, 4, 18, (i / n) * 2 * PI, (2 * PI) / n, 0, PI * 0.82),
      i % 2 ? a : b,
      0,
      2.1,
      0,
      {
        s: [1, 1.14, 1],
      },
    );
  k.cyl('#8a4f34', 0.24, 0.19, 0.28, 0, 0.14, 0, { n: 16 }).torus('#e0a63c', 0.235, 0.028, 0, 0.28, 0, {
    r: [PI / 2, 0, 0],
    n: 20,
  });
  for (let i = 0; i < 4; i++) {
    const r = (i * PI) / 2 + 0.78;
    k.cyl('#5a3326', 0.01, 0.01, 0.8, Math.sin(r) * 0.32, 0.66, Math.cos(r) * 0.32, {
      r: [Math.cos(r) * 0.24, 0, -Math.sin(r) * 0.24],
      n: 5,
    });
  }
  return k.build();
}
// A wooden delivery crate in separate panels, so it can burst open. Origin at the middle of its base.
export function crate(w, h, d, color) {
  const g = new THREE.Group(),
    wood = ['#c98f58', '#bd8350', '#d39a62'],
    panel = (W, H) => {
      const k = new Kit(),
        n = Math.round(W / 0.3);
      for (let i = 0; i < n; i++)
        k.box(wood[i % 3], (W / n) * 0.96, H, 0.06, ((i + 0.5) / n - 0.5) * W, 0, 0);
      for (const s of [-1, 1])
        k.box('#96613a', W, 0.15, 0.05, 0, s * (H / 2 - 0.075), 0.05).box(
          '#96613a',
          0.15,
          H,
          0.05,
          s * (W / 2 - 0.075),
          0,
          0.05,
        );
      return k
        .rbox(color, Math.min(W, H) * 0.42, Math.min(W, H) * 0.42, 0.05, 0, 0, 0.055, { rad: 0.02 })
        .add(
          tri(
            [
              [-0.5, -0.42],
              [0.5, -0.42],
              [0.5, 0.08],
              [0, 0.5],
              [-0.5, 0.08],
            ],
            0.03,
          ).scale(Math.min(W, H) * 0.26, Math.min(W, H) * 0.26, 1),
          '#ffffff',
          0,
          0,
          0.085,
        )
        .build();
    };
  [
    [w, h, 0, h / 2, d / 2, 0, 0],
    [w, h, 0, h / 2, -d / 2, 0, PI],
    [d, h, w / 2, h / 2, 0, 0, PI / 2],
    [d, h, -w / 2, h / 2, 0, 0, -PI / 2],
    [w, d, 0, h, 0, -PI / 2, 0],
  ].forEach(([W, H, x, y, z, rx, ry]) => {
    const m = panel(W, H);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    m.userData.out = [Math.sign(Math.round(x * 9)), rx ? 1 : 0.25, Math.sign(Math.round(z * 9))];
    g.add(m);
  });
  return g;
}
// The box a card comes out of: a gift for Surprise, a chest for Treasure. `userData.lid` opens.
export function box(kind) {
  const g = new THREE.Group(),
    k = new Kit(),
    lid = new Kit();
  if (kind === 'surprise') {
    const V = '#6a55c9',
      Y = '#ffc845';
    k.rbox(V, 1.3, 1.0, 1.3, 0, 0.5, 0, { rad: 0.05 })
      .rbox(Y, 0.27, 1.01, 1.33, 0, 0.5, 0, { rad: 0.02 })
      .rbox(Y, 1.33, 1.01, 0.27, 0, 0.5, 0, { rad: 0.02 })
      .rbox('#fff1c4', 1.14, 0.02, 1.14, 0, 1.0, 0, { rad: 0.008, glow: 1.25 });
    lid
      .rbox('#7a65da', 1.46, 0.32, 1.46, 0, 0.12, 0, { rad: 0.06 })
      .rbox(Y, 0.29, 0.335, 1.49, 0, 0.12, 0, { rad: 0.02 })
      .rbox(Y, 1.49, 0.335, 0.29, 0, 0.12, 0, { rad: 0.02 })
      .ball(Y, 0.13, 0, 0.38, 0, { n: 14 });
    for (const s of [-1, 1])
      lid
        .torus(Y, 0.2, 0.065, s * 0.25, 0.46, 0, { s: [1.15, 0.8, 1.5], r: [0, 0, s * 0.35], n: 22 })
        .rbox(Y, 0.4, 0.05, 0.16, s * 0.3, 0.32, 0.18, { rad: 0.02, r: [0.3, s * 0.5, -s * 0.12] });
  } else {
    const W = '#9b5a34',
      M = '#4a3a4d';
    k.rbox(W, 1.5, 0.78, 1.0, 0, 0.39, 0, { rad: 0.05 });
    for (const s of [-1, 0, 1]) k.box('#7f4526', 1.51, 0.02, 1.01, 0, 0.2 + (s + 1) * 0.19, 0);
    for (const s of [-1, 1]) k.rbox(M, 0.17, 0.8, 1.04, s * 0.56, 0.39, 0, { rad: 0.02 });
    k.rbox('#f0b93a', 0.26, 0.3, 0.06, 0, 0.64, 0.51, { rad: 0.03 }).box(
      '#3a2620',
      0.05,
      0.1,
      0.03,
      0,
      0.62,
      0.54,
    );
    for (let i = 0; i < 34; i++)
      k.cyl(
        i % 3 ? '#ffc94d' : '#f0a92e',
        0.1,
        0.1,
        0.035,
        Math.sin(i * 2.4) * 0.58 * Math.sqrt(i / 34),
        0.8 + Math.sin(i * 7) * 0.03,
        Math.cos(i * 2.4) * 0.36 * Math.sqrt(i / 34),
        {
          r: [Math.sin(i) * 0.5, 0, Math.cos(i * 3) * 0.5],
          n: 14,
        },
      );
    // The lid hinges at the back edge
    lid.add(
      new THREE.CylinderGeometry(0.5, 0.5, 1.5, 26, 1, false, 0, PI).rotateZ(PI / 2).rotateX(PI / 2),
      W,
      0,
      0,
      0.5,
      { s: [1, 0.72, 1], r: [-PI / 2, 0, 0] },
    );
    for (const s of [-1, 1])
      lid.add(
        new THREE.CylinderGeometry(0.52, 0.52, 0.17, 26, 1, false, 0, PI).rotateZ(PI / 2).rotateX(PI / 2),
        M,
        s * 0.56,
        0,
        0.5,
        { s: [1, 0.72, 1], r: [-PI / 2, 0, 0] },
      );
  }
  const l = lid.build();
  l.position.set(0, kind === 'surprise' ? 1 : 0.78, kind === 'surprise' ? 0 : -0.5);
  g.add(k.build(), l);
  g.userData.lid = l;
  return g;
}
export function lounger(color) {
  const k = new Kit();
  k.rbox('#fff6e4', 0.86, 0.08, 1.3, 0, 0.28, 0.25, { rad: 0.03 }).rbox(
    '#fff6e4',
    0.86,
    0.08,
    0.86,
    0,
    0.5,
    -0.66,
    {
      rad: 0.03,
      r: [0.62, 0, 0],
    },
  );
  for (let i = 0; i < 4; i++) k.rbox(color, 0.8, 0.07, 0.15, 0, 0.3, -0.18 + i * 0.29, { rad: 0.02 });
  for (const s of [-1, 1])
    for (const z of [-0.3, 0.78]) k.cyl('#b98552', 0.03, 0.03, 0.28, s * 0.36, 0.14, z, { n: 8 });
  k.cyl('#fff6e4', 0.03, 0.03, 2.5, -0.85, 1.25, -0.5, { n: 8 });
  for (let i = 0; i < 10; i++)
    k.add(
      new THREE.ConeGeometry(1.1, 0.48, 3, 1, true, i * 0.6283, 0.6283),
      i % 2 ? '#fff6e4' : color,
      -0.85,
      2.5,
      -0.5,
    );
  k.cyl('#e8b878', 0.13, 0.13, 0.03, 0.72, 0.4, 0.2, { n: 14 })
    .cyl('#b98552', 0.02, 0.02, 0.4, 0.72, 0.2, 0.2, { n: 6 })
    .ball('#5fae4e', 0.095, 0.72, 0.5, 0.2, { n: 12 })
    .cyl('#e04a30', 0.01, 0.01, 0.22, 0.75, 0.62, 0.2, { r: [0, 0, -0.35], n: 5 });
  return k.build();
}
// A banknote with a curl in it, printed with the suitcase mark
export function note() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#e9f3dd';
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#4fa678';
  x.fillRect(8, 8, 240, 112);
  x.strokeStyle = '#d6efd4';
  x.lineWidth = 4;
  x.strokeRect(18, 18, 220, 92);
  x.fillStyle = '#e9f3dd';
  x.beginPath();
  x.ellipse(128, 64, 44, 36, 0, 0, 7);
  x.fill();
  x.fillStyle = '#2f7a55';
  x.font = '52px "Bagel Fat One"';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('W', 128, 67);
  x.font = '26px "Bagel Fat One"';
  x.fillStyle = '#e9f3dd';
  x.fillText('$', 44, 40);
  x.fillText('$', 212, 92);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.PlaneGeometry(0.62, 0.31, 8, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7) * 0.035);
  g.computeVertexNormals();
  return [g, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.85 })];
}
const bench = (k, x, z, ry) =>
  k.at(x, 0, z, ry, q => {
    for (const a of [0, 1, 2]) q.box('#b98552', 0.46, 0.02, 0.045, 0, 0.13, a * 0.055 - 0.05);
    for (const a of [0, 1]) q.box('#b98552', 0.46, 0.045, 0.018, 0, 0.19 + a * 0.06, -0.085);
    for (const s of [-1, 1]) q.box('#3f4e56', 0.025, 0.13, 0.15, s * 0.19, 0.065, 0);
  });
const sitter = (k, x, z, ry, top, skin, hair) =>
  k.at(x, 0, z, ry, q => {
    q.add(new THREE.CapsuleGeometry(0.052, 0.09, 4, 10), top, 0, 0.27, 0)
      .ball(skin, 0.055, 0, 0.42, 0.005, { n: 12 })
      .ball(hair, 0.059, 0, 0.435, -0.012, { s: [1, 0.85, 1], n: 12 });
    for (const s of [-1, 1])
      q.add(new THREE.CapsuleGeometry(0.024, 0.1, 3, 8), '#40586b', s * 0.03, 0.19, 0.06, {
        r: [PI / 2, 0, 0],
      })
        .add(new THREE.CapsuleGeometry(0.021, 0.1, 3, 8), '#40586b', s * 0.03, 0.1, 0.125)
        .add(new THREE.CapsuleGeometry(0.017, 0.09, 3, 8), top, s * 0.068, 0.26, 0.045, { r: [-0.9, 0, 0] });
  });
const cafe = (k, x, z, c, ry = 0) =>
  k.at(x, 0, z, ry, q => {
    q.cyl('#d9cdb0', 0.62, 0.62, 0.02, 0, 0.012, 0, { n: 28 });
    q.cyl('#fff6e4', 0.17, 0.17, 0.02, 0, 0.24, 0, { n: 18 })
      .cyl('#6b7a82', 0.014, 0.014, 0.78, 0, 0.4, 0, { n: 6 })
      .cyl('#ffffff', 0.025, 0.018, 0.04, 0.08, 0.27, 0.05, { n: 8 })
      .cyl('#ffffff', 0.025, 0.018, 0.04, -0.07, 0.27, -0.05, { n: 8 });
    for (let i = 0; i < 8; i++)
      q.add(
        new THREE.ConeGeometry(0.44, 0.17, 2, 1, true, i * 0.7854, 0.7854),
        i % 2 ? '#fff6e4' : c,
        0,
        0.82,
        0,
      );
    for (const s of [-1, 1])
      q.box('#b98552', 0.13, 0.02, 0.13, s * 0.3, 0.15, 0).box(
        '#b98552',
        0.02,
        0.17,
        0.13,
        s * 0.36,
        0.23,
        0,
      );
    sitter(q, -0.3, 0, PI / 2, c, '#d9a06f', '#2a1d18');
    sitter(q, 0.3, 0, -PI / 2, '#f2efe8', '#f1c7a3', '#8a5a33');
  });
const stall = (k, x, z, ry, c, goods) =>
  k.at(x, 0, z, ry, q => {
    q.rbox('#b98552', 0.72, 0.22, 0.32, 0, 0.12, 0, { rad: 0.02 }).box(
      '#e8d2a8',
      0.76,
      0.025,
      0.38,
      0,
      0.245,
      0.01,
    );
    for (const s of [-1, 1])
      q.cyl('#8a5a3c', 0.013, 0.013, 0.66, s * 0.34, 0.34, 0.14, { n: 6 }).cyl(
        '#8a5a3c',
        0.013,
        0.013,
        0.74,
        s * 0.34,
        0.37,
        -0.15,
        { n: 6 },
      );
    for (let i = 0; i < 7; i++)
      q.box(i % 2 ? '#fff6e4' : c, 0.112, 0.018, 0.5, (i - 3) * 0.112, 0.71, 0.02, { r: [0.22, 0, 0] });
    for (let i = 0; i < 15; i++)
      q.ball(goods[i % goods.length], 0.038, ((i % 5) - 2) * 0.13, 0.285, ((i / 5) | 0) * 0.09 - 0.08, {
        n: 7,
      });
    sitter(q, 0, -0.26, 0, '#4e7a52', '#a8704a', '#15161a');
  });
const flowers = (k, x, z, r, cs) => {
  k.cyl('#8a6a50', r, r * 1.05, 0.05, x, 0.025, z, { n: 18 }).cyl(
    '#4f8f52',
    r * 0.94,
    r * 0.94,
    0.03,
    x,
    0.055,
    z,
    { n: 18 },
  );
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4,
      d = r * 0.86 * Math.sqrt((i + 0.5) / 20);
    k.ball(cs[i % cs.length], 0.042, x + Math.sin(a) * d, 0.1, z + Math.cos(a) * d, {
      s: [1, 0.75, 1],
      n: 7,
    });
  }
};
// Fills the lawns between the landmarks. Every quarter has its own small scene.
export function town(k) {
  const spots = (a, fn) => k.at(0, 0, 0, a, fn);
  spots(0.44, q => {
    cafe(q, 0, 6.95, '#e04a30');
    cafe(q, 0.95, 7.5, '#1f9d8a', 0.8);
    flowers(q, -0.75, 7.55, 0.27, ['#ff8f86', '#ffd23f', '#ffffff']);
  });
  spots(1.13, q => {
    stall(q, -0.45, 6.9, 0, '#e5a61f', ['#e04a30', '#f0a92e', '#7bb05a']);
    stall(q, 0.5, 6.95, 0.1, '#1f9d8a', ['#f0a92e', '#d9578f', '#8fbf6a']);
    bench(q, 0, 7.75, PI);
  });
  spots(2.01, q => {
    // A duck pond with a small bridge
    q.cyl('#d9cdb0', 0.98, 1.02, 0.05, 0, 0.025, 7.3, { n: 36 }).cyl(
      '#3fa6bd',
      0.88,
      0.88,
      0.02,
      0,
      0.055,
      7.3,
      { n: 36 },
    );
    for (let i = 0; i < 7; i++)
      q.box('#b98552', 0.1, 0.03, 0.34, (i - 3) * 0.13, 0.16 + Math.cos((i - 3) * 0.42) * 0.1, 7.3, {
        r: [0, 0, -(i - 3) * 0.13],
      });
    for (const [x, z] of [
      [-0.5, 6.85],
      [0.42, 7.75],
      [0.5, 6.95],
    ])
      q.ball('#ffffff', 0.06, x, 0.09, z, { s: [0.8, 0.7, 1.3], n: 10 })
        .ball('#ffffff', 0.032, x, 0.155, z + 0.055, { n: 8 })
        .ball('#f0932e', 0.014, x, 0.15, z + 0.09, { n: 6 });
    bench(q, 1.25, 7.3, -PI / 2);
  });
  spots(2.7, q => {
    cafe(q, 0, 7.05, '#6a55c9');
    flowers(q, 0.9, 7.25, 0.3, ['#c9a2f2', '#ffffff', '#ff8f86']);
    bench(q, -0.9, 7.35, 2.6);
  });
  spots(3.58, q => {
    // A playground: slide, swings and a sand pit
    q.cyl('#ecd29a', 0.9, 0.9, 0.02, 0, 0.012, 7.25, { n: 32 });
    for (const s of [-1, 1])
      for (const z of [-0.12, 0.12])
        q.cyl('#e04a30', 0.016, 0.016, 0.5, -0.4 + s * 0.12, 0.25, 7.3 + z, { n: 6 });
    q.box('#e5a61f', 0.3, 0.025, 0.3, -0.4, 0.48, 7.3).box('#3f9fd8', 0.2, 0.02, 0.72, -0.4, 0.27, 7.72, {
      r: [0.68, 0, 0],
    });
    for (const s of [-1, 1]) q.cyl('#1f9d8a', 0.016, 0.016, 0.6, 0.42 + s * 0.3, 0.3, 7.2, { n: 6 });
    q.cyl('#1f9d8a', 0.016, 0.016, 0.62, 0.42, 0.6, 7.2, { r: [0, 0, PI / 2], n: 6 });
    for (const s of [-1, 1])
      q.box('#e5a61f', 0.14, 0.018, 0.08, 0.42 + s * 0.13, 0.16, 7.2 + s * 0.06).cyl(
        '#6b7a82',
        0.005,
        0.005,
        0.44,
        0.42 + s * 0.13,
        0.38,
        7.2 + s * 0.03,
        { r: [s * 0.13, 0, 0], n: 4 },
      );
    sitter(q, 0.55, 7.26, 0, '#e04a30', '#e8b48c', '#4b3022');
  });
  spots(4.27, q => {
    stall(q, 0.45, 6.92, 0, '#d9578f', ['#ffffff', '#ff8f86', '#c9a2f2']);
    stall(q, -0.5, 6.95, -0.1, '#3f9fd8', ['#ffd23f', '#e04a30', '#ffffff']);
    flowers(q, 0, 7.75, 0.25, ['#ffd23f', '#e04a30']);
  });
  spots(5.15, q => {
    // A bandstand
    q.cyl('#e9dfc8', 0.62, 0.68, 0.1, 0, 0.05, 7.25, { n: 8 });
    for (let i = 0; i < 8; i++)
      q.cyl('#ffffff', 0.018, 0.018, 0.62, Math.sin(i * 0.785) * 0.5, 0.4, 7.25 + Math.cos(i * 0.785) * 0.5, {
        n: 6,
      });
    q.add(new THREE.ConeGeometry(0.7, 0.32, 8), '#1f9d8a', 0, 0.86, 7.25).ball(
      '#f0b93a',
      0.04,
      0,
      1.04,
      7.25,
      { n: 8 },
    );
    q.at(0, 0.1, 7.25, 0, z => {
      sitter(z, -0.18, 0.05, 0.3, '#c94f3f', '#7a4d33', '#15161a');
      sitter(z, 0.18, 0.05, -0.3, '#40639c', '#f1c7a3', '#b9b4ad');
    });
    bench(q, -0.95, 7.0, 0.8);
  });
  spots(5.84, q => {
    cafe(q, 0.2, 7.0, '#e5a61f');
    flowers(q, -0.7, 7.2, 0.3, ['#ff8f86', '#ffffff', '#ffd23f']);
    palm(q, 0.95, 7.5, 0.8);
  });
  // Lamps, bins and hedges beside the square footpath
  for (let s = 0; s < 4; s++)
    k.at(0, 0, 0, (s * PI) / 2, q => {
      for (let i = -3; i < 4; i++) {
        const x = i * 2.6 + 1.3;
        if (Math.abs(x) > 8.2) continue;
        q.cyl('#3f4e56', 0.016, 0.024, 0.66, x, 0.33, 9.12, { n: 6 }).ball('#ffe2a6', 0.055, x, 0.69, 9.12, {
          glow: 1.5,
          n: 10,
        });
        q.rbox('#5f9a52', 0.8, 0.16, 0.14, x + 0.85, 0.08, 9.1, { rad: 0.05 });
      }
    });
}
// One airport lot, drawn around the origin: terminal, jet bridge, tower, apron and ground crew
export function airport(q, tail) {
  q.box('#59646c', 2.62, 0.1, 1.78, 0, 0.25, 0);
  // runway with lights
  q.box('#434d54', 2.6, 0.012, 0.5, 0, 0.306, 0.56);
  for (let n = 0; n < 7; n++) q.box('#ffffff', 0.2, 0.008, 0.035, -1.08 + n * 0.36, 0.315, 0.56);
  for (let n = 0; n < 9; n++)
    for (const s of [-1, 1])
      q.ball(s > 0 ? '#ffd27a' : '#8fe0ff', 0.018, -1.2 + n * 0.3, 0.322, 0.56 + s * 0.23, { glow: 2, n: 6 });
  for (const x of [-0.05, 0.62]) q.box('#f0c545', 0.018, 0.008, 0.55, x, 0.306, -0.02);
  // terminal with a curved roof and lit glass
  q.rbox('#eef2f3', 1.5, 0.34, 0.46, 0.4, 0.47, -0.58, { rad: 0.03 })
    .box('#2f6480', 1.42, 0.2, 0.02, 0.4, 0.48, -0.345)
    .add(
      new THREE.CylinderGeometry(0.52, 0.52, 1.6, 24, 1, false, -0.62, 1.24).rotateZ(PI / 2).rotateX(-PI / 2),
      '#dfe6e9',
      0.4,
      0.27,
      -0.56,
    );
  for (let i = 0; i < 9; i++) q.box('#ffffff', 0.014, 0.2, 0.026, -0.29 + i * 0.172, 0.48, -0.342);
  for (let i = 0; i < 5; i++)
    q.box('#ffe2a6', 0.09, 0.09, 0.024, -0.2 + i * 0.345, 0.45, -0.34, { glow: 1.25 });
  q.rbox('#c8d1d5', 0.09, 0.09, 0.32, 0.22, 0.47, -0.2, { rad: 0.02 }).cyl(
    '#8b979e',
    0.014,
    0.014,
    0.16,
    0.22,
    0.37,
    -0.08,
    { n: 6 },
  );
  // tower
  q.cyl('#eef2f3', 0.085, 0.13, 1.05, -0.95, 0.82, -0.56, { n: 16 })
    .cyl('#2f6480', 0.24, 0.17, 0.2, -0.95, 1.44, -0.56, { n: 16 })
    .cyl('#eef2f3', 0.26, 0.26, 0.05, -0.95, 1.57, -0.56, { n: 16 })
    .cyl(tail, 0.262, 0.262, 0.02, -0.95, 1.54, -0.56, { n: 16 })
    .cyl('#8b979e', 0.01, 0.01, 0.26, -0.95, 1.72, -0.56, { n: 5 })
    .ball('#ff5340', 0.025, -0.95, 1.86, -0.56, { glow: 2.2, n: 8 });
  // parked jet, luggage train, fuel truck, windsock and crew
  q.at(0.3, 0.47, 0.06, 0.25, z => jet(z, tail), 0.62);
  for (let i = 0; i < 3; i++)
    q.box(['#f0b93a', '#3b78c9', '#3b78c9'][i], 0.12, 0.05, 0.09, -0.62 + i * 0.16, 0.34, 0.1).rbox(
      ['#ffffff', '#e04a30', '#6a55c9'][i],
      0.085,
      0.06,
      0.065,
      -0.62 + i * 0.16,
      0.39,
      0.1,
      { rad: 0.014 },
    );
  q.rbox('#3fa06f', 0.27, 0.11, 0.12, 1.02, 0.38, 0.0, { rad: 0.04 }).rbox(
    '#ffffff',
    0.09,
    0.1,
    0.12,
    0.85,
    0.37,
    0.0,
    { rad: 0.02 },
  );
  q.cyl('#e9eef0', 0.01, 0.01, 0.4, 1.2, 0.5, 0.2, { n: 5 }).add(
    new THREE.ConeGeometry(0.05, 0.22, 10),
    '#f0762b',
    1.1,
    0.68,
    0.2,
    { r: [0, 0, 1.4] },
  );
  for (const [x, z, c] of [
    [-0.28, 0.2, '#f0b93a'],
    [0.86, 0.22, '#f0762b'],
  ])
    q.add(new THREE.CapsuleGeometry(0.026, 0.06, 3, 8), c, x, 0.38, z).ball('#d9a06f', 0.026, x, 0.46, z, {
      n: 8,
    });
}
