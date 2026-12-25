import * as THREE from 'three';
// Small things that make a street look lived in. All of them are drawn standing on y = 0 of the current place.
const PI = Math.PI;
let seed = 23;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const pick = a => a[(rnd() * a.length) | 0];
const SKIN = ['#f1c7a3', '#d9a06f', '#a8704a', '#7a4d33', '#e8b48c'],
  HAIR = ['#2a1d18', '#4b3022', '#15161a', '#8a5a33', '#d8b26a'],
  TOPS = ['#d8402f', '#2f7f86', '#f0b429', '#3568b0', '#f4f2ec', '#7a5a8c', '#4e7a52', '#e8742c', '#2c3640'],
  LEGS = ['#2b3a4d', '#4a4a4f', '#8a7355', '#1f2328'];
// A person about 0.3 tall. `sit` folds the legs, `site` puts them in a helmet and a bright vest.
export function folk(k, x, z, { y = 0, ry = rnd() * 6.28, sit, site, up } = {}) {
  const top = site ? '#ff7a1f' : pick(TOPS),
    leg = pick(LEGS),
    skin = pick(SKIN),
    h = sit ? 0.075 : 0.12;
  return k.at(x, y, z, ry, q => {
    if (sit) q.block(leg, 0.07, 0.03, 0.1, 0, h, 0.035).block(leg, 0.06, h, 0.025, 0, h / 2, 0.075);
    else for (const s of [-1, 1]) q.block(leg, 0.028, h, 0.034, s * 0.019, h / 2, 0);
    q.rbox(top, 0.085, 0.105, 0.055, 0, h + 0.05, 0, { rad: 0.018 });
    if (site) q.block('#fff2a8', 0.088, 0.014, 0.058, 0, h + 0.045, 0);
    for (const s of [-1, 1])
      up && s > 0
        ? q.block(skin, 0.02, 0.1, 0.022, 0.052, h + 0.13, 0)
        : q.block(top, 0.02, 0.085, 0.026, s * 0.052, h + 0.05, sit ? 0.02 : 0);
    q.ball(skin, 0.036, 0, h + 0.14, 0, { n: 8 });
    q.ball(site ? '#ffd23a' : pick(HAIR), 0.039, 0, h + 0.152, -0.005, { n: 8, s: [1, 0.8, 1.02] });
    if (site) q.cyl('#ffd23a', 0.048, 0.048, 0.006, 0, h + 0.15, 0.006, { n: 10 });
  });
}
export const parasol = (k, x, z, c, y = 0) => {
  k.cyl('#e8e2d4', 0.007, 0.007, 0.26, x, y + 0.13, z, { n: 5 })
    .add(new THREE.ConeGeometry(0.145, 0.06, 8), c, x, y + 0.27, z)
    .cyl('#f7f3ea', 0.062, 0.062, 0.01, x, y + 0.095, z, { n: 12 });
};
// A table under a parasol with people around it
export const cafe = (k, x, z, c, n = 3, y = 0) => {
  parasol(k, x, z, c, y);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + x * 3;
    k.block('#8a5a3c', 0.055, 0.06, 0.055, x + Math.sin(a) * 0.13, y + 0.03, z + Math.cos(a) * 0.13, a);
    folk(k, x + Math.sin(a) * 0.13, z + Math.cos(a) * 0.13, { y, ry: a + PI, sit: true });
  }
};
export const bikes = (k, x, z, n = 4, ry = 0) =>
  k.at(x, 0, z, ry, q => {
    q.block('#9aa0a5', n * 0.075 + 0.04, 0.012, 0.012, 0, 0.1, 0);
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 0.075,
        c = pick(['#d8402f', '#2f7f86', '#f0b429', '#33383e']);
      for (const s of [-0.06, 0.06])
        q.torus('#24272b', 0.038, 0.006, u, 0.042, s, { r: [0, PI / 2, 0], n: 10 });
      q.box(c, 0.01, 0.012, 0.12, u, 0.07, 0, { r: [0.35, 0, 0] })
        .block('#24272b', 0.045, 0.01, 0.012, u, 0.115, 0.055)
        .block('#24272b', 0.02, 0.012, 0.035, u, 0.105, -0.035);
    }
  });
export const planter = (k, x, z, w = 0.3, d = 0.09, y = 0) => {
  k.block('#b8b2a4', w, 0.05, d, x, y + 0.025, z).block('#5c8a35', w - 0.02, 0.045, d - 0.02, x, y + 0.06, z);
  for (let i = 0; i < w / 0.05; i++)
    k.block(
      pick(['#ff7a6b', '#ffd24a', '#ffffff', '#6a9a3a']),
      0.02,
      0.02,
      0.02,
      x - w / 2 + 0.03 + i * 0.05,
      y + 0.09,
      z + (rnd() - 0.5) * d * 0.6,
    );
};
export const hedge = (k, x, z, w, d = 0.08, h = 0.1) =>
  k.rbox('#5f8c38', w, h, d, x, h / 2, z, { rad: 0.02 });
export const hydrant = (k, x, z) =>
  k
    .cyl('#d8402f', 0.018, 0.022, 0.07, x, 0.035, z, { n: 8 })
    .ball('#d8402f', 0.02, x, 0.072, z, { n: 8 })
    .block('#d8402f', 0.06, 0.014, 0.016, x, 0.048, z);
export const cooler = (k, x, y, z, s = 1) => {
  k.block('#b9b6ae', 0.24 * s, 0.13 * s, 0.24 * s, x, y + 0.065 * s, z)
    .block('#8d8a83', 0.245 * s, 0.03 * s, 0.245 * s, x, y + 0.02 * s, z)
    .cyl('#4c5054', 0.095 * s, 0.095 * s, 0.012, x, y + 0.135 * s, z, { n: 14 })
    .cyl('#9da1a4', 0.03 * s, 0.03 * s, 0.02, x, y + 0.14 * s, z, { n: 8 });
  for (let i = 0; i < 3; i++)
    k.block('#9da1a4', 0.17 * s, 0.006, 0.02 * s, x, y + 0.145 * s, z, (i * PI) / 3);
};
export const solar = (k, x, y, z, n = 2, m = 2) => {
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = x + (i - (n - 1) / 2) * 0.23,
        b = z + (j - (m - 1) / 2) * 0.17;
      k.box('#2b4a72', 0.215, 0.012, 0.14, a, y + 0.055, b, { r: [0.32, 0, 0] })
        .box('#dfe6ea', 0.22, 0.006, 0.146, a, y + 0.048, b, { r: [0.32, 0, 0] })
        .box('#6f93b8', 0.004, 0.014, 0.142, a, y + 0.056, b, { r: [0.32, 0, 0] });
    }
};
// Ducts, a hatch and an aerial, for roofs that would otherwise be bare
export const clutter = (k, x, y, z) => {
  k.block('#c4c0b6', 0.34, 0.05, 0.06, x, y + 0.045, z).block(
    '#c4c0b6',
    0.06,
    0.09,
    0.06,
    x - 0.17,
    y + 0.045,
    z,
  );
  k.block('#a8a49a', 0.13, 0.07, 0.13, x + 0.1, y + 0.035, z + 0.2).cyl(
    '#8b9095',
    0.004,
    0.006,
    0.34,
    x + 0.25,
    y + 0.17,
    z - 0.05,
    { n: 5 },
  );
  k.block('#8b9095', 0.09, 0.005, 0.005, x + 0.25, y + 0.28, z - 0.05).block(
    '#8b9095',
    0.06,
    0.005,
    0.005,
    x + 0.25,
    y + 0.32,
    z - 0.05,
  );
};
export const awning = (k, c, w, x, y, z, ry = 0) =>
  k.at(x, y, z, ry, q => {
    const n = Math.max(4, Math.round(w / 0.07));
    for (let i = 0; i < n; i++)
      q.box(i % 2 ? '#fbf7ee' : c, w / n, 0.012, 0.15, (i - (n - 1) / 2) * (w / n), 0, 0.065, {
        r: [0.45, 0, 0],
      });
  });
export const pergola = (k, x, y, z, w, d) => {
  for (const a of [-1, 1])
    for (const b of [-1, 1]) k.block('#9a6f45', 0.025, 0.2, 0.025, x + (a * w) / 2, y + 0.1, z + (b * d) / 2);
  for (let i = 0; i < w / 0.075; i++)
    k.block('#b98a56', 0.024, 0.024, d + 0.08, x - w / 2 + 0.02 + i * 0.075, y + 0.212, z);
};
export const timber = (k, x, z, ry = 0) =>
  k.at(x, 0, z, ry, q => {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++)
        q.block(
          ['#c99a62', '#b98850', '#d6aa72'][(i + j) % 3],
          0.42,
          0.026,
          0.05,
          0,
          0.03 + j * 0.03,
          (i - 1.5) * 0.056,
        );
    for (const s of [-1, 1]) q.block('#6b5038', 0.03, 0.02, 0.24, s * 0.14, 0.008, 0);
  });
export const crates = (k, x, z) => {
  for (const [a, b, y, c] of [
    [0, 0, 0, '#c9955a'],
    [0.13, 0.02, 0, '#b9824a'],
    [0.05, 0.01, 0.11, '#d3a468'],
  ])
    k.block(c, 0.11, 0.11, 0.11, x + a, y + 0.055, z + b).block(
      '#8a5f36',
      0.113,
      0.014,
      0.113,
      x + a,
      y + 0.055,
      z + b,
    );
};
export const cone = (k, x, z) =>
  k
    .add(new THREE.ConeGeometry(0.022, 0.07, 8), '#ff7a1f', x, 0.038, z)
    .block('#ff7a1f', 0.055, 0.006, 0.055, x, 0.003, z)
    .cyl('#ffffff', 0.013, 0.016, 0.014, x, 0.042, z, { n: 8 });
// Chunky letters out of cubes, for signs
const FONT = {
  R: '110101110101101',
  ' ': '',
  S: '111100111001111',
  O: '111101101101111',
  L: '100100100100111',
  D: '110101101101110',
  H: '101101111101101',
  T: '111010010010010',
  E: '111100110100111',
  C: '111100100100111',
  A: '010101111101101',
  F: '111100110100100',
};
export const cubes = (k, text, x, y, z, u, c, glow) => {
  const w = (text.length * 4 - 1) * u;
  [...text].forEach((ch, i) =>
    [...(FONT[ch] || '')].forEach(
      (b, n) =>
        b === '1' &&
        k.block(
          c,
          u,
          u,
          u,
          x - w / 2 + (i * 4 + (n % 3) + 0.5) * u,
          y + (4.5 - ((n / 3) | 0)) * u,
          z,
          0,
          glow,
        ),
    ),
  );
};
// Runs `draw` with everything white painted in another colour
export function tint(k, c, draw) {
  const { add, block } = k;
  k.add = (g, col, ...r) => add.call(k, g, col === '#ffffff' ? c : col, ...r);
  k.block = (col, ...r) => block.call(k, col === '#ffffff' ? c : col, ...r);
  draw(k);
  delete k.add;
  delete k.block;
  return k;
}

// What stands on a property nobody has bought yet, with a sign in the colour of its country
export function vacant(k, n, color, tree) {
  const path = (x, z, w, d) => k.block('#e6dfcd', w, 0.012, d, x, 0.006, z);
  for (const s of [-1, 1]) hedge(k, s * 0.62, -0.72, 0.84, 0.09, 0.12);
  k.at(0.62, 0, 0.5, 0, q => {
    for (const s of [-0.26, 0.26]) q.block('#fbf7ee', 0.03, 0.46, 0.03, s, 0.23, 0);
    q.rbox('#fbf7ee', 0.72, 0.27, 0.03, 0, 0.42, 0, { rad: 0.01 }).block(
      color,
      0.67,
      0.22,
      0.036,
      0,
      0.42,
      0,
    );
    cubes(q, 'FOR SALE', 0, 0.37, 0.02, 0.02, '#ffffff');
  });
  if (n === 0) {
    // Marked out for building
    k.block('#b79a6c', 1.05, 0.012, 0.86, -0.38, 0.006, 0.02).block(
      '#a5885b',
      0.9,
      0.012,
      0.7,
      -0.38,
      0.01,
      0.02,
    );
    for (const x of [-0.9, 0.14])
      for (const z of [-0.41, 0.45]) k.block('#e8ddc6', 0.022, 0.16, 0.022, x, 0.08, z);
    for (const z of [-0.41, 0.45]) k.block('#ff7a1f', 1.04, 0.008, 0.008, -0.38, 0.13, z);
    for (const x of [-0.9, 0.14]) k.block('#ff7a1f', 0.008, 0.008, 0.86, x, 0.13, 0.02);
    timber(k, -0.45, -0.12, 0.2);
    k.add(new THREE.ConeGeometry(0.2, 0.16, 9), '#c9ab7a', 0.62, 0.08, -0.25);
    cone(k, 0.2, 0.55);
    cone(k, -0.95, 0.56);
    folk(k, -0.05, 0.2, { site: true });
    folk(k, -0.7, 0.25, { site: true });
  } else if (n === 1) {
    // A playground
    k.cyl('#e9d3a0', 0.5, 0.52, 0.014, -0.45, 0.006, 0, { n: 24, s: [1.15, 1, 1] });
    for (const x of [-0.98, -0.5])
      for (const s of [-1, 1])
        k.box('#d8402f', 0.022, 0.46, 0.022, x, 0.22, s * 0.09, { r: [s * -0.38, 0, 0] });
    k.block('#d8402f', 0.52, 0.024, 0.024, -0.74, 0.43, 0);
    for (const x of [-0.85, -0.64]) {
      for (const s of [-0.04, 0.04]) k.block('#8b9095', 0.005, 0.3, 0.005, x + s, 0.28, 0);
      k.block('#f0b429', 0.1, 0.012, 0.05, x, 0.13, 0);
    }
    k.block('#3f8fd0', 0.2, 0.02, 0.2, -0.05, 0.3, -0.18);
    for (const a of [-0.09, 0.09])
      for (const b of [-0.09, 0.09]) k.block('#3f8fd0', 0.02, 0.44, 0.02, -0.05 + a, 0.22, -0.18 + b);
    k.box('#f0b429', 0.15, 0.016, 0.46, -0.05, 0.155, 0.09, { r: [0.66, 0, 0] });
    folk(k, -0.3, 0.4);
    folk(k, -0.95, 0.42);
    folk(k, 0.18, 0.2);
    parasol(k, 0.72, -0.2, '#ff6f61');
    path(0.2, 0.62, 0.3, 0.2);
  } else if (n === 2) {
    // Allotments with a shed
    for (let i = 0; i < 4; i++) {
      k.block('#7a5a3e', 0.2, 0.03, 0.92, -0.9 + i * 0.27, 0.015, 0);
      for (let j = 0; j < 8; j++)
        k.ball(
          ['#6fa23f', '#8bb84a', '#d8402f', '#e8942c'][i],
          0.045,
          -0.9 + i * 0.27,
          0.05,
          -0.4 + j * 0.115,
          { n: 6 },
        );
    }
    k.block('#b98a56', 0.36, 0.28, 0.3, 0.68, 0.14, -0.38)
      .box('#5c6672', 0.23, 0.02, 0.36, 0.59, 0.32, -0.38, { r: [0, 0, 0.42] })
      .box('#5c6672', 0.23, 0.02, 0.36, 0.77, 0.32, -0.38, { r: [0, 0, -0.42] });
    k.block('#6b4a30', 0.12, 0.2, 0.01, 0.68, 0.1, -0.226);
    folk(k, 0.26, 0.05);
    crates(k, 0.28, -0.42);
  } else {
    // A small orchard with a picnic
    for (let i = 0; i < 6; i++) k.at(-0.88 + (i % 3) * 0.4, 0, i < 3 ? -0.38 : 0.12, i, tree, 0.62);
    k.block('#d8402f', 0.3, 0.008, 0.24, 0.44, 0.005, -0.2)
      .block('#fbf7ee', 0.3, 0.01, 0.05, 0.44, 0.005, -0.2)
      .block('#fbf7ee', 0.05, 0.01, 0.24, 0.44, 0.005, -0.2);
    folk(k, 0.3, -0.2, { sit: true, ry: 1.5 });
    folk(k, 0.6, -0.16, { sit: true, ry: -1.5 });
    bikes(k, 0.8, -0.45, 2);
  }
}
