import * as THREE from 'three';
import { Kit } from './kit.js';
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
    // Bought, not built on yet: a souvenir kiosk under the owner's awning, on a paved court
    k.box('#83b548', 2.05, 0.02, 1.45, 0, 0.01, 0).rbox('#e3d5b4', 1.7, 0.03, 1.15, 0, 0.03, 0.05, {
      rad: 0.012,
    });
    k.rbox('#fff3dc', 0.86, 0.5, 0.5, 0, 0.29, -0.2, { rad: 0.03 })
      .box('#3a2f2a', 0.66, 0.24, 0.02, 0, 0.37, 0.052)
      .rbox(color, 0.9, 0.17, 0.52, 0, 0.12, -0.19, { rad: 0.02 })
      .rbox('#e8c27a', 0.92, 0.035, 0.16, 0, 0.25, 0.1, { rad: 0.01 })
      .rbox(color, 0.7, 0.17, 0.05, 0, 0.77, -0.12, { rad: 0.02 })
      .box('#fff6e4', 0.96, 0.03, 0.58, 0, 0.56, -0.2);
    for (let i = 0; i < 7; i++)
      k.box(i % 2 ? '#fffaf0' : owner, 0.134, 0.022, 0.42, (i - 3) * 0.134, 0.56, 0.2, { r: [0.38, 0, 0] });
    ['#e04a30', '#ffc845', '#3f9fd8', '#6a55c9', '#5fae4e'].forEach((c, i) => {
      k.rbox(c, 0.07, 0.09, 0.05, -0.28 + i * 0.14, 0.31, 0.1, { rad: 0.012 });
      k.box('#fffaf0', 0.09, 0.012, 0.09, -0.24 + i * 0.12, 0.775, -0.09);
    });
    for (const s of [-1, 1])
      k.cyl('#c98f58', 0.1, 0.08, 0.13, s * 0.68, 0.1, 0.42, { n: 14 })
        .ball('#5f9a52', 0.15, s * 0.68, 0.27, 0.42, { n: 14 })
        .ball('#ffd23f', 0.03, s * 0.62, 0.35, 0.52, { n: 8 })
        .ball('#ff8f86', 0.03, s * 0.75, 0.33, 0.52, { n: 8 });
    pole(-0.78, -0.4, 1.35);
    return k.build();
  }
  k.box('#83b548', 2.05, 0.02, 1.45, 0, 0.01, 0);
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
