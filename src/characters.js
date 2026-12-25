import * as THREE from 'three';
import { Kit, clothMat, eyeMat } from './kit.js';
import { Clay } from './clay.js';
import { STARTER, TOKENS, wearOk } from '../game/data.js';
// The travellers. Each is a little clay puppet: head, body, arms, legs and tail move on their own, and
// everybody can wear anything from the wardrobe. Feet stand on y = 0, faces look along +z.
const PI = Math.PI,
  INK = '#231c33',
  WHITE = '#fffaf2',
  GOLD = '#ffc62e',
  lerp = THREE.MathUtils.lerp,
  mix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`,
  dark = (c, t = 0.25) => mix(c, '#1c1440', t),
  pale = (c, t = 0.4) => mix(c, '#ffffff', t),
  both = f => [-1, 1].forEach(f);
class Puppet {
  constructor() {
    this.parts = {};
  }
  part(name, pivot, parent = 'body') {
    const k = new Kit();
    k.stack[0].makeTranslation(-pivot[0], -pivot[1], -pivot[2]);
    this.parts[name] = {
      k,
      pivot,
      clay: new Clay(),
      parent: name === 'body' || name.startsWith('leg') ? null : parent,
    };
    return this.parts[name];
  }
  build(cell, fine) {
    const root = new THREE.Group(),
      rig = {};
    for (const [name, { k, clay, pivot }] of Object.entries(this.parts)) {
      const g = (rig[name] = k.build(name === 'eyes' ? eyeMat : clothMat));
      if (!clay.q.length) continue;
      const m = new THREE.Mesh(
        clay
          .mesh(cell * (name === 'head' || name === 'body' ? 1 : 0.8), fine)
          .translate(...pivot.map(v => -v)),
        clothMat,
      );
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    for (const [name, { pivot, parent }] of Object.entries(this.parts)) {
      const o = parent ? this.parts[parent].pivot : [0, 0, 0];
      rig[name].position.set(pivot[0] - o[0], pivot[1] - o[1], pivot[2] - o[2]);
      rig[name].userData.y = rig[name].position.y;
      (parent ? rig[parent] : root).add(rig[name]);
    }
    return { root, rig };
  }
}
// ---------- the cast ----------
// Coats are [main, light, dark, accent]. `head` models the face; the rest says where things sit on it.
const HY = 0.79;
const ears = (h, c, inner, x, y, lean, l, r) =>
  both(s => {
    const X = s * (x + Math.sin(lean) * l),
      Y = y + Math.cos(lean) * l;
    h.rod(c, [s * x, y, -0.01], [X, Y, -0.02], r, r * 0.24, { flat: 0.62, k: 0.05 });
    h.paint(
      inner,
      s * (x + Math.sin(lean) * l * 0.42),
      y + Math.cos(lean) * l * 0.42,
      r * 0.62,
      r * 0.46,
      l * 0.5,
      r * 0.5,
      {
        r: [0, 0, -s * lean],
      },
    );
  });
const CAST = {
  fox: {
    coats: [
      ['#f58a35', '#fff4e2', '#5b3047', '#2a2233'],
      ['#eef1f6', '#ffffff', '#93a4bd', '#2a2233'],
      ['#55617f', '#dfe6f2', '#2f3550', '#1d1b2c'],
      ['#e0567d', '#ffe9ee', '#7a2a55', '#2a2233'],
    ],
    eye: [0.135, 0.79, 0.047],
    nose: [0, 0.715, 0.034],
    mouth: 'cat',
    head(h, [a, b, d]) {
      h.ball(a, 0, HY, 0, 0.345, 0.285, 0.29)
        .pair(b, 0.2, 0.69, 0.07, 0.17, 0.12, 0.17, { k: 0.09 })
        .ball(b, 0, 0.695, 0.25, 0.1, 0.07, 0.12, { k: 0.08 })
        .paints(b, 0.21, 0.66, 0.14, 0.2, 0.12, 0.26, { r: [0, 0, 0.35] })
        .paint(a, 0, 0.8, 0.33, 0.055, 0.09, 0.2);
      ears(h, a, d, 0.2, 0.97, 0.3, 0.2, 0.125);
      h.paints(d, 0.265, 1.2, -0.02, 0.09, 0.075, 0.12);
    },
    tail(t, [a, b]) {
      t.rod(a, [0, 0.2, -0.15], [0, 0.3, -0.36], 0.05, 0.12)
        .rod(a, [0, 0.3, -0.36], [0, 0.52, -0.45], 0.125, 0.1)
        .rod(b, [0, 0.55, -0.45], [0, 0.68, -0.42], 0.095, 0.02, { k: 0.03 });
    },
    paws: 2,
  },
  panda: {
    coats: [
      ['#fffaf2', '#ffffff', '#2b2a3d', '#2b2a3d'],
      ['#f3d9b8', '#fff3e0', '#7a4630', '#3a2430'],
      ['#ffe3ec', '#ffffff', '#c74f86', '#5a2446'],
      ['#cfe6ff', '#ffffff', '#2f5aa8', '#1d2f5c'],
    ],
    eye: [0.135, 0.79, 0.043],
    nose: [0, 0.725, 0.034],
    mouth: 'cat',
    head(h, [a, b, d]) {
      h.ball(a, 0, HY, 0, 0.36, 0.305, 0.3)
        .pair(a, 0.2, 0.7, 0.06, 0.15, 0.12, 0.17, { k: 0.09 })
        .ball(b, 0, 0.7, 0.24, 0.1, 0.072, 0.09, { k: 0.06 })
        .pair(d, 0.255, 1.03, -0.02, 0.105, 0.1, 0.07, { k: 0.03 })
        .paints(d, 0.145, 0.785, 0.28, 0.078, 0.1, 0.12, { r: [0, 0, -0.45] });
    },
    tail(t, [a]) {
      t.ball(a, 0, 0.22, -0.2, 0.07);
    },
    limbs: 2,
    paws: 2,
  },
  cat: {
    coats: [
      ['#8b93a8', '#ffffff', '#545c74', '#f28b9b'],
      ['#f2a34f', '#fff2de', '#c86f28', '#e8788a'],
      ['#33324a', '#ffffff', '#1f1e30', '#f28b9b'],
      ['#fff1dc', '#ffffff', '#8a5b46', '#e8788a'],
    ],
    eye: [0.14, 0.79, 0.05],
    nose: [0, 0.735, 0.026, 3],
    mouth: 'cat',
    whiskers: true,
    head(h, [a, b, d, e]) {
      h.ball(a, 0, HY, 0, 0.35, 0.285, 0.29)
        .pair(a, 0.19, 0.7, 0.07, 0.15, 0.11, 0.17, { k: 0.09 })
        .pair(b, 0.05, 0.7, 0.265, 0.066, 0.052, 0.055, { k: 0.04 })
        .paint(b, 0, 0.66, 0.3, 0.13, 0.1, 0.16);
      ears(h, a, mix(e, b, 0.3), 0.215, 0.97, 0.26, 0.165, 0.115);
      for (const x of [-0.075, 0, 0.075]) h.paint(d, x, 1.04 - Math.abs(x) * 0.25, 0.18, 0.017, 0.075, 0.2);
      both(s => {
        for (const y of [0.78, 0.71])
          h.paint(d, s * 0.36, y, 0.06, 0.07, 0.014, 0.16, { r: [0, 0, s * 0.18] });
      });
    },
    tail(t, [a, b]) {
      t.rod(a, [0, 0.2, -0.14], [0, 0.25, -0.34], 0.045)
        .rod(a, [0, 0.25, -0.34], [0.03, 0.48, -0.4], 0.045)
        .rod(b, [0.03, 0.48, -0.4], [0.09, 0.6, -0.36], 0.045, 0.04, { k: 0.02 });
    },
    paws: 1,
  },
  frog: {
    coats: [
      ['#5dbb4b', '#e9f7c4', '#2f7d3a', '#ff9d8a'],
      ['#27b3c9', '#e2fbf4', '#146f93', '#ff9d8a'],
      ['#f2b632', '#fff4d0', '#b0701a', '#ff8a70'],
      ['#e2576a', '#ffe9dc', '#96284f', '#ffb3a0'],
    ],
    eye: [0.17, 1.045, 0.05],
    mouth: 'wide',
    head(h, [a, b, d]) {
      h.ball(a, 0, 0.77, 0, 0.375, 0.255, 0.29)
        .pair(a, 0.17, 1.02, 0.04, 0.112, 0.112, 0.105, { k: 0.05 })
        .pair(a, 0.2, 0.69, 0.08, 0.16, 0.11, 0.17, { k: 0.09 })
        .paint(b, 0, 0.6, 0.2, 0.32, 0.14, 0.3)
        .paints(d, 0.035, 0.84, 0.3, 0.011, 0.009, 0.1);
      for (const [x, y, z, r] of [
        [0.24, 0.93, -0.12, 0.045],
        [-0.1, 0.99, -0.14, 0.055],
        [0.07, 0.95, -0.25, 0.04],
        [-0.29, 0.84, -0.1, 0.04],
      ])
        h.paint(d, x, y, z, r, r, r, { k: 0.7 });
    },
    paws: 0,
  },
  bunny: {
    coats: [
      ['#fff6ec', '#ffffff', '#ffb9c4', '#f07f97'],
      ['#b98a66', '#f6e2cc', '#e8a9a0', '#5a3630'],
      ['#a9b4d0', '#f3f6ff', '#f5b6cc', '#e0718f'],
      ['#4a3f5c', '#d9cdea', '#c77da6', '#e0718f'],
    ],
    eye: [0.135, 0.78, 0.047],
    nose: [0, 0.725, 0.024, 3],
    mouth: 'cat',
    head(h, [a, b, d]) {
      h.ball(a, 0, 0.775, 0, 0.335, 0.28, 0.285)
        .pair(a, 0.18, 0.69, 0.07, 0.16, 0.115, 0.17, { k: 0.09 })
        .pair(b, 0.05, 0.69, 0.255, 0.07, 0.055, 0.055, { k: 0.04 });
      both(s => {
        h.rod(a, [s * 0.12, 1, -0.03], [s * 0.2, 1.4, -0.06], 0.07, 0.085, { flat: 0.55, k: 0.05 });
        h.paint(d, s * 0.17, 1.26, 0.05, 0.045, 0.18, 0.06, { r: [0, 0, -s * 0.2] });
      });
    },
    tail(t, [, b]) {
      t.ball(b, 0, 0.23, -0.21, 0.085);
    },
    paws: 1,
    low: true,
  },
  penguin: {
    coats: [
      ['#2f3f6b', '#ffffff', '#ff9d2e', '#ffb3a6'],
      ['#2a2a35', '#fffaf0', '#ffb21f', '#ffb3a6'],
      ['#7f9ec9', '#ffffff', '#ff9d2e', '#ffb3a6'],
      ['#7c4bb0', '#fff5ff', '#ffb21f', '#ffb3d0'],
    ],
    eye: [0.125, 0.8, 0.045],
    mouth: 'none',
    head(h, [a, b, d]) {
      h.ball(a, 0, HY, 0, 0.335, 0.3, 0.29)
        .pair(a, 0.17, 0.69, 0.05, 0.16, 0.12, 0.17, { k: 0.09 })
        .paints(b, 0.125, 0.77, 0.24, 0.145, 0.17, 0.2)
        .paint(b, 0, 0.65, 0.24, 0.2, 0.12, 0.2)
        .ball(d, 0, 0.725, 0.31, 0.078, 0.038, 0.08, { k: 0.008 })
        .paint(d, 0, 0.725, 0.33, 0.082, 0.042, 0.075)
        .rod(a, [0, 1.06, -0.02], [0.02, 1.15, -0.09], 0.035, 0.012);
    },
    tail(t, [a]) {
      t.rod(a, [0, 0.18, -0.14], [0, 0.13, -0.25], 0.06, 0.02);
    },
    flippers: true,
    shoes: 2,
    paws: 0,
  },
  shiba: {
    coats: [
      ['#e9a05a', '#fff5e6', '#c9763a', '#2a2233'],
      ['#3b3543', '#fff0dc', '#c98a55', '#1d1b2c'],
      ['#fff0da', '#ffffff', '#e3bd8f', '#2a2233'],
      ['#c4694a', '#ffeedd', '#8f3f33', '#2a2233'],
    ],
    eye: [0.13, 0.8, 0.042],
    nose: [0, 0.745, 0.038],
    mouth: 'open',
    head(h, [a, b, d]) {
      h.ball(a, 0, HY, 0, 0.35, 0.29, 0.29)
        .pair(b, 0.2, 0.69, 0.07, 0.17, 0.13, 0.17, { k: 0.09 })
        .ball(b, 0, 0.7, 0.23, 0.115, 0.085, 0.12, { k: 0.06 })
        .paints(b, 0.2, 0.67, 0.14, 0.19, 0.125, 0.26, { r: [0, 0, 0.25] })
        .paints(b, 0.11, 0.905, 0.3, 0.036, 0.024, 0.1, { r: [0, 0, 0.3] });
      ears(h, a, mix(d, b, 0.4), 0.215, 0.985, 0.24, 0.12, 0.1);
    },
    tail(t, [a, b]) {
      t.rod(a, [0, 0.24, -0.15], [0, 0.42, -0.27], 0.07, 0.085)
        .rod(a, [0, 0.42, -0.27], [0.06, 0.5, -0.17], 0.085, 0.07)
        .rod(b, [0.06, 0.5, -0.17], [0.1, 0.42, -0.13], 0.066, 0.04, { k: 0.02 });
    },
    paws: 1,
  },
  axolotl: {
    coats: [
      ['#ffb0c4', '#ffe6ec', '#f0507e', '#f0507e'],
      ['#ffe08a', '#fff6d6', '#ff8a3c', '#f0604a'],
      ['#8f86d8', '#e6e2ff', '#f268a6', '#f268a6'],
      ['#8fd8c8', '#e9fff6', '#2f8fc0', '#2f8fc0'],
    ],
    eye: [0.185, 0.79, 0.04],
    mouth: 'wide',
    head(h, [a, b, d]) {
      h.ball(a, 0, 0.775, 0, 0.375, 0.27, 0.28)
        .pair(a, 0.2, 0.7, 0.08, 0.16, 0.11, 0.16, { k: 0.09 })
        .paint(b, 0, 0.6, 0.22, 0.28, 0.13, 0.28);
      both(s => {
        for (const [y, u, v] of [
          [0.93, 0.15, 0.17],
          [0.82, 0.2, 0.05],
          [0.71, 0.16, -0.06],
        ]) {
          h.rod(d, [s * 0.32, y, -0.05], [s * (0.36 + u), y + v, -0.1], 0.04, 0.026, { k: 0.03 });
          for (const q of [0.55, 0.95])
            h.ball(d, s * (0.32 + (0.04 + u) * q), y + v * q + 0.035, -0.05 - 0.05 * q, 0.026, 0.04, 0.026, {
              k: 0.02,
            });
        }
      });
      for (const [x, y] of [
        [0.09, 0.93],
        [-0.12, 0.95],
        [0.02, 0.99],
      ])
        h.paint(d, x, y, 0.2, 0.014, 0.014, 0.14, { k: 0.5 });
    },
    tail(t, [a, , d]) {
      t.rod(a, [0, 0.2, -0.13], [0, 0.17, -0.36], 0.075, 0.05)
        .rod(d, [0, 0.27, -0.18], [0, 0.23, -0.46], 0.035, 0.02, { flat: 1 })
        .rod(a, [0, 0.17, -0.36], [0, 0.24, -0.52], 0.05, 0.02);
    },
    paws: 0,
  },
  tiger: {
    coats: [
      ['#ff9a35', '#fff6e6', '#37273a', '#f07f8f'],
      ['#f4f6fb', '#ffffff', '#4b5673', '#f07f8f'],
      ['#ffd24a', '#fffbe0', '#7a4a20', '#f07f8f'],
      ['#5cb8e8', '#eefaff', '#234a86', '#f07f8f'],
    ],
    eye: [0.135, 0.795, 0.045],
    nose: [0, 0.74, 0.032, 3],
    mouth: 'cat',
    whiskers: true,
    head(h, [a, b, d, e]) {
      h.ball(a, 0, HY, 0, 0.36, 0.295, 0.295)
        .pair(a, 0.2, 0.7, 0.06, 0.16, 0.125, 0.17, { k: 0.09 })
        .pair(b, 0.058, 0.695, 0.255, 0.078, 0.062, 0.062, { k: 0.04 })
        .paint(b, 0, 0.64, 0.28, 0.17, 0.11, 0.16)
        .paints(b, 0.13, 0.885, 0.3, 0.05, 0.034, 0.1)
        .pair(a, 0.255, 1.02, -0.02, 0.095, 0.09, 0.06, { k: 0.035 })
        .paints(mix(e, b, 0.4), 0.26, 1.02, 0.05, 0.05, 0.048, 0.05);
      for (const [x, y, w] of [
        [0, 1.05, 0.02],
        [0, 0.955, 0.016],
      ])
        h.paint(d, x, y, 0.22, 0.09, w, 0.2);
      h.paint(d, 0, 1, 0.22, 0.016, 0.075, 0.2);
      both(s => {
        for (const [y, r] of [
          [0.87, 0.3],
          [0.77, 0.12],
          [0.67, -0.1],
        ])
          h.paint(d, s * 0.37, y, 0.03, 0.085, 0.022, 0.13, { r: [0, 0, s * r] });
      });
    },
    tail(t, [a, , d]) {
      t.rod(a, [0, 0.2, -0.14], [0, 0.22, -0.34], 0.05)
        .rod(a, [0, 0.22, -0.34], [0.04, 0.42, -0.42], 0.05)
        .rod(d, [0.04, 0.42, -0.42], [0.1, 0.54, -0.38], 0.052, 0.04, { k: 0.02 });
      for (const y of [0.29, 0.36]) t.paint(d, 0.02, y, -0.38, 0.1, 0.015, 0.1);
    },
    paws: 1,
  },
  koala: {
    coats: [
      ['#a3adc2', '#ffffff', '#ffc9d3', '#33324a'],
      ['#c79a78', '#fff1e0', '#f5bfae', '#4a2f33'],
      ['#7f8fd0', '#eef1ff', '#ffc3de', '#2b2f5c'],
      ['#6f7566', '#eef0dd', '#e8c3a6', '#2f3128'],
    ],
    eye: [0.15, 0.795, 0.043],
    nose: [0, 0.755, 0.06, 2],
    mouth: 'smile',
    head(h, [a, b, d]) {
      h.ball(a, 0, 0.78, 0, 0.34, 0.285, 0.29)
        .pair(a, 0.18, 0.7, 0.06, 0.15, 0.115, 0.17, { k: 0.09 })
        .pair(a, 0.35, 0.94, -0.03, 0.155, 0.145, 0.085, { k: 0.04 })
        .paints(d, 0.36, 0.935, 0.07, 0.092, 0.085, 0.08)
        .paint(b, 0, 0.62, 0.24, 0.18, 0.09, 0.2);
      both(s => {
        for (const [x, y] of [
          [0.47, 0.86],
          [0.43, 0.83],
          [0.5, 0.92],
        ])
          h.ball(b, s * x, y, -0.02, 0.035, 0.05, 0.03, { k: 0.03 });
      });
    },
    paws: 1,
    wide: true,
  },
  elephant: {
    coats: [
      ['#8fa6c8', '#dbe6f5', '#ffbfc9', '#5d7197'],
      ['#c6a9e0', '#f1e6fb', '#ffc4dc', '#8b66b0'],
      ['#f2a9a0', '#ffe9e2', '#fff0cf', '#c76a68'],
      ['#7cc0a8', '#e2f7ec', '#ffd9a8', '#3f8a74'],
    ],
    eye: [0.15, 0.83, 0.043],
    mouth: 'none',
    head(h, [a, , d, e]) {
      h.ball(a, 0, 0.8, 0, 0.32, 0.29, 0.28)
        .pair(a, 0.16, 0.7, 0.06, 0.15, 0.11, 0.17, { k: 0.09 })
        .rod(a, [0, 0.76, 0.24], [0, 0.6, 0.38], 0.082, 0.062)
        .rod(a, [0, 0.6, 0.38], [0, 0.56, 0.5], 0.062, 0.054)
        .rod(a, [0, 0.56, 0.5], [0, 0.64, 0.56], 0.054, 0.056)
        .paint(d, 0, 0.7, 0.58, 0.036, 0.036, 0.05)
        .pair(a, 0.4, 0.82, -0.05, 0.2, 0.21, 0.045, { r: [0, -0.35, 0], k: 0.05 })
        .paints(d, 0.41, 0.81, 0.01, 0.14, 0.15, 0.045, { r: [0, -0.35, 0] });
      for (const [y, z] of [
        [0.72, 0.36],
        [0.66, 0.41],
      ])
        h.paint(e, 0, y, z, 0.05, 0.007, 0.04, { r: [0.8, 0, 0], k: 0.6 });
    },
    tail(t, [a, , , e]) {
      t.rod(a, [0, 0.27, -0.16], [0, 0.17, -0.27], 0.018).ball(e, 0, 0.15, -0.28, 0.034);
    },
    paws: 0,
    wide: true,
  },
  yeti: {
    coats: [
      ['#f2f8ff', '#8fc7f0', '#5f9fd8', '#ffd27a'],
      ['#c9b4f2', '#ffe0ee', '#9f7fdc', '#fff3c4'],
      ['#8a5a44', '#f0c79e', '#6a3f33', '#fff0d0'],
      ['#8fe0c0', '#fff2d6', '#4fb594', '#ff9a6a'],
    ],
    eye: [0.12, 0.8, 0.047],
    mouth: 'fang',
    head(h, [a, b, d, e]) {
      h.ball(a, 0, 0.8, 0, 0.35, 0.31, 0.29).ball(b, 0, 0.77, 0.14, 0.24, 0.19, 0.17, { k: 0.025 });
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * PI * 2 + 0.26,
          up = Math.sin(t) > 0.2;
        h.ball(a, Math.cos(t) * 0.275, 0.785 + Math.sin(t) * 0.225, 0.17, 0.085, up ? 0.07 : 0.08, 0.075, {
          k: 0.035,
        });
      }
      both(s => {
        h.rod(e, [s * 0.2, 1.03, -0.01], [s * 0.31, 1.15, 0], 0.05, 0.036, { k: 0.02 }).rod(
          e,
          [s * 0.31, 1.15, 0],
          [s * 0.3, 1.25, 0.01],
          0.036,
          0.014,
          { k: 0.03 },
        );
      });
      h.paint(d, 0, 0.745, 0.32, 0.024, 0.017, 0.06);
    },
    body(b, [a]) {
      for (let i = 0; i < 9; i++) {
        const t = (i / 9) * PI * 2;
        b.ball(a, Math.sin(t) * 0.16, 0.24, Math.cos(t) * 0.14, 0.075, 0.085, 0.07, { k: 0.035 });
      }
    },
    paws: 1,
  },
};
// ---------- the face ----------
function face(p, sp, coat, style) {
  const [x, y, r] = sp.eye,
    head = p.parts.head,
    h = head.clay,
    m = head.k,
    z = h.front(x, y),
    e = p.part('eyes', [0, y, z], 'head').k,
    bow = (c, X, Y, Z, R, t, o) => m.torus(c, R, t, X, Y, Z, { n: 14, ...o });
  both(s => {
    const X = s * x,
      kind = style === 4 ? (s < 0 ? 1 : 0) : style;
    if (kind === 1) e.torus(INK, r * 0.92, r * 0.27, X, y - r * 0.35, z + 0.008, { arc: PI, n: 14 });
    else if (kind === 3)
      e.ball('#ffffff', r * 1.5, X, y, z - r * 0.25, { s: [0.95, 1.08, 0.5], n: 20 })
        .ball(INK, r * 0.9, X - s * r * 0.12, y, z + r * 0.32, { s: [0.9, 1.05, 0.4], n: 18 })
        .ball('#ffffff', r * 0.3, X - s * r * 0.12 + r * 0.26, y + r * 0.42, z + r * 0.68, { n: 8, glow: 1 });
    else {
      e.ball(INK, r, X, y, z, { s: [0.9, 1.22, 0.5], n: 20 })
        .ball('#ffffff', r * 0.33, X + r * 0.27, y + r * 0.5, z + r * 0.42, { n: 8, glow: 1 })
        .ball('#ffffff', r * 0.15, X - r * 0.3, y - r * 0.48, z + r * 0.42, { n: 6, glow: 1 });
      if (kind === 2)
        m.ball(coat[0], r * 1.32, X, y + r * 0.72, z - r * 0.02, { s: [0.95, 0.72, 0.62], n: 16 }).torus(
          dark(coat[0], 0.35),
          r * 1.02,
          r * 0.12,
          X,
          y + r * 0.42,
          z + r * 0.42,
          { arc: PI, r: [0, 0, PI], s: [1, 0.35, 1], n: 12 },
        );
    }
    // Rosy cheeks, brushed on
    const cy = sp.eye[1] > 1 ? 0.74 : y - 0.085,
      cx = Math.max(x + 0.085, 0.2) - (sp.flippers ? 0.03 : 0);
    h.paint(mix(coat[0], '#ff6f7d', 0.62), s * cx, cy, h.front(cx, cy), 0.055, 0.036, 0.07, {
      soft: 0.05,
      k: 0.6,
    });
  });
  let ny = y - 0.06;
  if (sp.nose) {
    const [, Y, R, form] = sp.nose,
      Z = h.front(0, Y);
    ny = Y - R;
    if (form === 2) m.ball(coat[3], R, 0, Y, Z - 0.005, { s: [0.85, 1.25, 0.62], n: 18 });
    else m.ball(coat[3], R, 0, Y, Z, { s: form === 3 ? [1.1, 0.78, 0.7] : [1.15, 0.82, 0.8], n: 16 });
  }
  const line = dark(mix(coat[0], INK, 0.75), 0.4);
  if (sp.mouth === 'cat') {
    const Y = ny - 0.012,
      Z = h.front(0.026, Y - 0.012);
    both(s => bow(line, s * 0.026, Y, Z, 0.026, 0.0075, { arc: PI, r: [0, 0, PI] }));
  } else if (sp.mouth === 'open') {
    const Y = ny - 0.02,
      Z = h.front(0, Y - 0.02);
    both(s => bow(line, s * 0.027, Y + 0.008, Z + 0.004, 0.027, 0.0075, { arc: PI, r: [0, 0, PI] }));
    m.ball('#f2657c', 0.03, 0, Y - 0.034, Z - 0.004, { s: [0.95, 1.05, 0.5], n: 14 });
  } else if (sp.mouth === 'wide') {
    const w = 0.105,
      Y = 0.735,
      pts = Array.from({ length: 13 }, (_, i) => {
        const t = (i / 12) * 2 - 1,
          X = t * w,
          yy = Y - (1 - t * t) * 0.05;
        return new THREE.Vector3(X, yy, h.front(X, yy) + 0.002);
      });
    m.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0085, 6), line);
  } else if (sp.mouth === 'smile' || sp.mouth === 'fang') {
    const Y = sp.mouth === 'fang' ? 0.71 : ny - 0.005,
      Z = h.front(0, Y - 0.03);
    bow(line, 0, Y, Z, sp.mouth === 'fang' ? 0.055 : 0.034, 0.008, { arc: PI, r: [0, 0, PI] });
    if (sp.mouth === 'fang')
      both(s =>
        m.add(new THREE.ConeGeometry(0.014, 0.034, 8), WHITE, s * 0.03, Y - 0.05, Z + 0.008, {
          r: [PI, 0, 0],
        }),
      );
  }
  if (sp.whiskers)
    both(s => {
      for (const [q, w] of [
        [0.03, 0.14],
        [-0.02, 0],
      ])
        m.add(
          new THREE.CapsuleGeometry(0.0045, 0.11, 3, 5),
          WHITE,
          s * 0.265,
          0.7 + q,
          h.front(0.2, 0.7) + 0.015,
          {
            r: [0, -s * 0.5, PI / 2 + s * w],
          },
        );
    });
}
// ---------- the wardrobe ----------
// Clothes are sculpted with the body, so they follow it. `o` holds every part an outfit may change.
const TORSO = [0.2, 0.21, 0.17];
const shirt = (o, c, { grow = 0.018, y = 0.37, h = 0.19, sleeve = 1, k = 0.02 } = {}) => {
  o.b.ball(c, 0, y, 0, TORSO[0] + grow, h, TORSO[2] + grow, { k });
  o.b.pair(c, 0.14, 0.435, 0, 0.08, 0.075, 0.08, { k: 0.05 });
  if (sleeve) o.sleeve = [c, sleeve, grow];
};
const trousers = (o, c, long = 1) => {
  o.b.ball(c, 0, 0.215, 0, 0.196, 0.105, 0.17, { k: 0.02 });
  o.trouser = [c, long];
};
const ring = (o, c, y, r, t, s = 1) =>
  o.k.torus(c, r, t, 0, y, 0, { r: [PI / 2, 0, 0], s: [1, 1, 1], n: 32 }) && s;
const zAt = (o, x, y) => o.b.front(x, y);
const button = (o, c, y, x = 0, r = 0.016) => o.k.ball(c, r, x, y, zAt(o, x, y), { s: [1, 1, 0.55], n: 10 });
const OUTFITS = [
  () => {},
  // Hoodie
  (o, c) => {
    trousers(o, '#3a4468');
    shirt(o, c, { grow: 0.028, h: 0.2 });
    o.b.rod(c, [-0.1, 0.5, -0.12], [0.1, 0.5, -0.12], 0.085, 0.085, { k: 0.06 });
    o.b.paint(dark(c, 0.18), 0, 0.3, 0.2, 0.105, 0.055, 0.12);
    ring(o, dark(c, 0.12), 0.255, 0.18, 0.022);
    both(s =>
      o.k
        .add(
          new THREE.CapsuleGeometry(0.008, 0.07, 3, 6),
          WHITE,
          s * 0.045,
          0.435,
          zAt(o, 0.045, 0.42) + 0.008,
        )
        .ball(WHITE, 0.014, s * 0.045, 0.39, zAt(o, 0.045, 0.39) + 0.008, { n: 8 }),
    );
    o.shoe = WHITE;
  },
  // Beach shirt
  (o, c) => {
    trousers(o, '#fff0d2', 0.45);
    shirt(o, c, { grow: 0.026, h: 0.19, sleeve: 0.55 });
    for (const [x, y, a] of [
      [0.12, 0.42, 0],
      [-0.12, 0.38, 1],
      [0.13, 0.29, 1],
      [-0.09, 0.27, 0],
      [0.19, 0.36, 0],
      [-0.2, 0.31, 0],
    ]) {
      const z = zAt(o, x, y);
      for (let i = 0; i < 5; i++) {
        const t = (i / 5) * PI * 2;
        o.b.paint(a ? GOLD : WHITE, x + Math.cos(t) * 0.022, y + Math.sin(t) * 0.022, z, 0.014, 0.014, 0.04, {
          soft: 0.006,
        });
      }
    }
    both(s =>
      o.k.rbox(pale(c, 0.25), 0.08, 0.045, 0.02, s * 0.045, 0.495, zAt(o, 0.05, 0.47) + 0.012, {
        r: [-0.5, 0, s * 0.6],
        rad: 0.009,
      }),
    );
    for (const y of [0.41, 0.33, 0.25]) button(o, WHITE, y, 0, 0.012);
    o.shoe = '#c98a55';
  },
  // Explorer
  (o, c) => {
    trousers(o, '#8a7048', 0.6);
    shirt(o, '#dcc391', { grow: 0.024, h: 0.19, sleeve: 0.6 });
    ring(o, '#6a4632', 0.245, 0.182, 0.02);
    o.k.rbox(GOLD, 0.05, 0.045, 0.02, 0, 0.245, zAt(o, 0, 0.25) + 0.02, { rad: 0.01 });
    both(s => {
      const z = zAt(o, 0.1, 0.36);
      o.k
        .rbox('#c9ab72', 0.082, 0.07, 0.026, s * 0.1, 0.36, z, { r: [0, s * 0.5, 0], rad: 0.01 })
        .rbox('#b8965c', 0.088, 0.024, 0.03, s * 0.1, 0.39, z + 0.002, { r: [0, s * 0.5, 0], rad: 0.008 });
    });
    o.b.rod(c, [-0.1, 0.5, 0.04], [0.1, 0.5, 0.04], 0.055, 0.055, { k: 0.03 });
    o.b.rod(c, [0, 0.49, 0.14], [0, 0.41, 0.19], 0.045, 0.016, { k: 0.02 });
    o.shoe = '#6a4632';
  },
  // Suit
  (o, c) => {
    const n = '#2f3358';
    trousers(o, n);
    shirt(o, n, { grow: 0.026, h: 0.2 });
    o.b.paint(WHITE, 0, 0.47, 0.17, 0.062, 0.12, 0.1);
    both(s =>
      o.k.rbox(dark(n, 0.3), 0.034, 0.15, 0.014, s * 0.062, 0.415, zAt(o, 0.062, 0.41) + 0.002, {
        r: [-0.25, s * 0.3, s * 0.38],
        rad: 0.006,
      }),
    );
    const z = zAt(o, 0, 0.47) + 0.026;
    both(s => o.k.ball(c, 0.04, s * 0.036, 0.478, z, { s: [1, 0.78, 0.6], n: 12 }));
    o.k.ball(dark(c, 0.2), 0.018, 0, 0.478, z + 0.01, { n: 10 });
    for (const y of [0.315, 0.25]) button(o, GOLD, y);
    o.k.rbox(WHITE, 0.05, 0.022, 0.012, 0.115, 0.4, zAt(o, 0.115, 0.4) + 0.002, {
      r: [0, 0.6, 0.1],
      rad: 0.005,
    });
    o.shoe = '#1f1c30';
  },
  // Raincoat
  o => {
    const y = '#ffc62e';
    o.trouser = ['#3d6fb0', 1];
    shirt(o, y, { grow: 0.026, h: 0.19 });
    o.b.rod(y, [0, 0.36, 0], [0, 0.235, 0], 0.18, 0.222, { k: 0.05, flat: 0.88 });
    o.b.rod(y, [-0.11, 0.5, -0.11], [0.11, 0.5, -0.11], 0.08, 0.08, { k: 0.06 });
    o.b.paint(dark(y, 0.16), 0, 0.3, 0.2, 0.007, 0.2, 0.1, { soft: 0.006 });
    for (const q of [0.42, 0.33, 0.24]) button(o, WHITE, q, 0.036, 0.018);
    o.shoe = '#ff6b4a';
    o.boot = true;
  },
  // Puffer jacket
  (o, c) => {
    trousers(o, '#39415f');
    [0.25, 0.335, 0.42].forEach((y, i) =>
      o.b.ball(i % 2 ? pale(c, 0.12) : c, 0, y, 0, 0.245 - i * 0.012, 0.062, 0.212 - i * 0.01, { k: 0.02 }),
    );
    o.b.pair(c, 0.15, 0.44, 0, 0.085, 0.075, 0.085, { k: 0.03 });
    o.b.rod(c, [-0.07, 0.5, 0], [0.07, 0.5, 0], 0.1, 0.1, { k: 0.02 });
    o.b.paint(WHITE, 0, 0.35, 0.22, 0.009, 0.16, 0.08, { soft: 0.006 });
    o.sleeve = [c, 1, 0.04];
    o.puff = true;
    o.shoe = '#ffffff';
  },
  // Dungarees
  (o, c) => {
    const n = '#3f74c4';
    shirt(o, WHITE, { grow: 0.016, h: 0.19, sleeve: 0.6 });
    for (const y of [0.47, 0.41, 0.35]) o.b.paint(c, 0, y, 0, 0.4, 0.013, 0.4, { soft: 0.006 });
    o.stripe = c;
    trousers(o, n);
    o.b.ball(n, 0, 0.24, 0, 0.222, 0.1, 0.194, { k: 0.015 });
    const z = zAt(o, 0, 0.36);
    o.k.rbox(n, 0.19, 0.15, 0.035, 0, 0.375, z - 0.004, { r: [-0.1, 0, 0], rad: 0.016 });
    o.k.rbox(dark(n, 0.12), 0.1, 0.065, 0.02, 0, 0.365, z + 0.016, { r: [-0.1, 0, 0], rad: 0.01 });
    both(s => {
      o.k.add(new THREE.TorusGeometry(0.135, 0.019, 8, 18, PI * 0.95), n, s * 0.098, 0.4, 0.02, {
        r: [0, PI / 2, 0],
        s: [1.25, 0.95, 1],
      });
      o.k.ball(GOLD, 0.018, s * 0.076, 0.43, z + 0.012, { s: [1, 1, 0.5], n: 10 });
    });
    o.shoe = '#f0503c';
  },
  // Spacesuit
  (o, c) => {
    trousers(o, '#eef2fa');
    shirt(o, '#f8faff', { grow: 0.042, h: 0.205 });
    o.sleeve = ['#f8faff', 1, 0.022];
    ring(o, c, 0.505, 0.15, 0.036);
    ring(o, '#c3ccdf', 0.23, 0.2, 0.022);
    const z = zAt(o, 0, 0.36);
    o.k.rbox('#d5dceb', 0.16, 0.11, 0.05, 0, 0.36, z, { rad: 0.02 });
    [
      ['#f0503c', -0.045],
      [GOLD, 0],
      ['#1fb27a', 0.045],
    ].forEach(([q, x]) => o.k.ball(q, 0.015, x, 0.378, z + 0.026, { n: 10 }));
    o.k.rbox('#2b3a6b', 0.11, 0.024, 0.012, 0, 0.338, z + 0.025, { rad: 0.004 });
    o.glove = c;
    o.shoe = c;
    o.boot = true;
  },
  // Tracksuit
  (o, c) => {
    trousers(o, c);
    shirt(o, c, { grow: 0.026, h: 0.2 });
    o.b.paint(WHITE, 0, 0.375, 0, 0.4, 0.022, 0.4, { soft: 0.006 });
    o.b.rod(c, [-0.07, 0.5, 0.01], [0.07, 0.5, 0.01], 0.1, 0.1, { k: 0.02 });
    o.k.add(new THREE.CapsuleGeometry(0.007, 0.13, 3, 6), WHITE, 0, 0.44, zAt(o, 0, 0.44) + 0.003);
    o.k.torus(GOLD, 0.03, 0.01, 0, 0.36, zAt(o, 0, 0.36) + 0.012, { n: 18 });
    o.stripe = WHITE;
    o.shoe = WHITE;
  },
];
// Hats sit on the highest point between the ears
const HATS = [
  () => {},
  (k, c, y) =>
    k
      .add(new THREE.SphereGeometry(0.215, 26, 14, 0, PI * 2, 0, PI / 2), c, 0, y - 0.055, -0.01, {
        s: [1, 0.78, 1],
      })
      .cyl(dark(c, 0.15), 0.216, 0.216, 0.03, 0, y - 0.05, -0.01, { n: 28 })
      .ball(dark(c, 0.12), 0.17, 0, y - 0.052, 0.21, { s: [1, 0.12, 0.85], n: 22 })
      .ball(WHITE, 0.024, 0, y + 0.115, -0.01, { n: 10 })
      .ball(WHITE, 0.062, 0, y + 0.03, 0.17, { s: [1, 0.9, 0.35], r: [-0.5, 0, 0], n: 16 }),
  (k, c, y) => {
    k.add(new THREE.SphereGeometry(0.225, 26, 14, 0, PI * 2, 0, PI / 2), c, 0, y - 0.05, -0.015, {
      s: [1, 0.95, 1],
    })
      .torus(pale(c, 0.55), 0.215, 0.042, 0, y - 0.04, -0.015, { r: [PI / 2, 0, 0], n: 32 })
      .ball(WHITE, 0.068, 0, y + 0.195, -0.015, { n: 16 });
    for (let i = 0; i < 9; i++) {
      const t = (i / 9) * PI * 2;
      k.ball(
        WHITE,
        0.03,
        Math.sin(t) * 0.055,
        y + 0.195 + Math.cos(t * 3) * 0.03,
        -0.015 + Math.cos(t) * 0.055,
        { n: 8 },
      );
    }
  },
  (k, c, y) =>
    k
      .cyl('#f0cf86', 0.4, 0.42, 0.026, 0, y - 0.035, 0, { n: 36 })
      .torus('#dcb464', 0.408, 0.018, 0, y - 0.035, 0, { r: [PI / 2, 0, 0], n: 40 })
      .torus('#dcb464', 0.31, 0.007, 0, y - 0.02, 0, { r: [PI / 2, 0, 0], n: 36 })
      .cyl('#f0cf86', 0.17, 0.205, 0.15, 0, y + 0.045, 0, { n: 28 })
      .ball('#f0cf86', 0.17, 0, y + 0.115, 0, { s: [1, 0.32, 1], n: 24 })
      .cyl(c, 0.199, 0.209, 0.05, 0, y + 0.002, 0, { n: 28 }),
  (k, c, y) =>
    k
      .cyl('#2b2a4a', 0.27, 0.27, 0.026, 0, y - 0.03, 0, { n: 32 })
      .torus('#2b2a4a', 0.268, 0.017, 0, y - 0.03, 0, { r: [PI / 2, 0, 0], n: 36 })
      .cyl('#2b2a4a', 0.185, 0.165, 0.27, 0, y + 0.1, 0, { n: 28 })
      .cyl('#3a3963', 0.17, 0.17, 0.006, 0, y + 0.237, 0, { n: 28 })
      .cyl(c, 0.174, 0.17, 0.06, 0, y + 0.012, 0, { n: 28 }),
  (k, c, y) => {
    k.add(new THREE.CylinderGeometry(0.185, 0.17, 0.1, 32, 1, true), GOLD, 0, y + 0.02, 0)
      .add(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 32, 1, false), c, 0, y + 0.012, 0)
      .torus(GOLD, 0.172, 0.02, 0, y - 0.03, 0, { r: [PI / 2, 0, 0], n: 32 });
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * PI * 2,
        X = Math.sin(t),
        Z = Math.cos(t);
      k.add(new THREE.ConeGeometry(0.066, 0.13, 10), GOLD, X * 0.175, y + 0.115, Z * 0.175, { s: [1, 1, 1] })
        .ball(WHITE, 0.024, X * 0.177, y + 0.188, Z * 0.177, { n: 10 })
        .ball(i % 2 ? '#1ea7e0' : '#f0503c', 0.021, X * 0.184, y + 0.02, Z * 0.184, { n: 10 });
    }
  },
  (k, c, y) => {
    k.add(new THREE.ConeGeometry(0.155, 0.36, 28), c, 0.03, y + 0.13, 0, { r: [0, 0, -0.12] }).ball(
      GOLD,
      0.055,
      0.052,
      y + 0.315,
      0,
      { n: 14 },
    );
    for (let i = 0; i < 11; i++) {
      const t = i * 2.4,
        v = i / 11,
        r = 0.145 * (1 - v) + 0.012;
      k.ball(
        [WHITE, GOLD, '#1ea7e0'][i % 3],
        0.02,
        0.012 + v * 0.036 + Math.sin(t) * r,
        y - 0.02 + v * 0.3,
        Math.cos(t) * r,
        {
          n: 8,
        },
      );
    }
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * PI * 2;
      k.ball(WHITE, 0.032, 0.008 + Math.sin(t) * 0.15, y - 0.042, Math.cos(t) * 0.15, { n: 8 });
    }
  },
  (k, c, y) => {
    k.cyl(WHITE, 0.175, 0.165, 0.14, 0, y + 0.03, 0, { n: 28 }).cyl(c, 0.179, 0.172, 0.035, 0, y - 0.03, 0, {
      n: 28,
    });
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * PI * 2;
      k.ball(WHITE, 0.105, Math.sin(t) * 0.12, y + 0.15, Math.cos(t) * 0.12, { s: [1, 0.9, 1], n: 16 });
    }
    k.ball(WHITE, 0.14, 0, y + 0.19, 0, { n: 18 });
  },
  // Headphones follow the shape of the head
  (k, c, y, sp, h) => {
    const w = Math.min(h.around(0.8, PI / 2, PI / 2, 1, 0)[0].x, 0.37) - 0.012;
    k.add(new THREE.TorusGeometry(1, 0.055, 10, 40, PI), '#2f3358', 0, 0.82, -0.04, {
      s: [w + 0.03, y - 0.82 + 0.02, 0.5],
    });
    both(s =>
      k
        .cyl(c, 0.11, 0.11, 0.075, s * (w + 0.03), 0.8, -0.03, { r: [0, 0, PI / 2], n: 24 })
        .cyl(WHITE, 0.06, 0.06, 0.082, s * (w + 0.033), 0.8, -0.03, { r: [0, 0, PI / 2], n: 20 })
        .torus('#2f3358', 0.088, 0.03, s * (w - 0.008), 0.8, -0.03, { r: [0, PI / 2, 0], n: 24 }),
    );
  },
  (k, c, y) => {
    const b = '#a9683f',
      g = new THREE.CylinderGeometry(0.36, 0.36, 0.028, 40, 6),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      p.setY(i, p.getY(i) + x * x * 1.15 - z * z * 0.25);
      p.setX(i, x * 0.94);
    }
    g.computeVertexNormals();
    k.add(g, b, 0, y - 0.025, 0.01)
      .cyl(b, 0.15, 0.19, 0.17, 0, y + 0.06, 0, { n: 28, s: [1, 1, 1.05] })
      .ball(b, 0.09, -0.065, y + 0.135, 0, { s: [0.95, 0.7, 1.55], n: 18 })
      .ball(b, 0.09, 0.065, y + 0.135, 0, { s: [0.95, 0.7, 1.55], n: 18 })
      .cyl(c, 0.185, 0.196, 0.045, 0, y + 0.012, 0, { n: 28, s: [1, 1, 1.05] })
      .ball(GOLD, 0.026, 0, y + 0.012, 0.202, { s: [1, 1, 0.5], n: 12 });
  },
  (k, c, y, sp, h, p, top) => {
    for (let i = 0; i < 6; i++)
      k.add(
        new THREE.SphereGeometry(0.21, 8, 12, (i / 6) * PI * 2, PI / 3, 0, PI / 2),
        [c, GOLD, WHITE][i % 3],
        0,
        y - 0.055,
        -0.01,
        { s: [1, 0.8, 1] },
      );
    k.ball(c, 0.15, 0, y - 0.05, 0.19, { s: [1, 0.13, 0.75], n: 20 }).cyl(
      '#8fa0c0',
      0.01,
      0.01,
      0.08,
      0,
      y + 0.14,
      -0.01,
      { n: 8 },
    );
    const v = p.part('prop', [0, top + 0.19, -0.01], 'head').k;
    v.ball('#f0503c', 0.022, 0, top + 0.19, -0.01, { n: 10 });
    both(s =>
      v.ball(s < 0 ? '#1ea7e0' : '#f0503c', 0.08, s * 0.085, top + 0.19, -0.01, {
        s: [1, 0.14, 0.34],
        n: 14,
      }),
    );
  },
  (k, c, y) => {
    k.torus('#4f9a4a', 0.2, 0.02, 0, y - 0.03, 0, { r: [PI / 2 + 0.12, 0, 0], n: 32 });
    for (let i = 0; i < 9; i++) {
      const t = (i / 9) * PI * 2,
        X = Math.sin(t) * 0.205,
        Z = Math.cos(t) * 0.205,
        Y = y - 0.018 - Z * 0.11,
        q = [c, WHITE, '#f268a6'][i % 3];
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * PI * 2;
        k.ball(
          q,
          0.03,
          X + Math.cos(a) * 0.032 * Math.cos(t),
          Y + Math.sin(a) * 0.032,
          Z - Math.cos(a) * 0.032 * Math.sin(t),
          {
            n: 8,
          },
        );
      }
      k.ball(GOLD, 0.022, X * 1.07, Y, Z * 1.07, { n: 8 });
    }
  },
];
const flat = (pts, d = 0.03) =>
  new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), {
    depth: d,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 2,
  });
const star = r =>
  flat(
    Array.from({ length: 10 }, (_, i) => [
      Math.sin((i / 10) * PI * 2) * (i % 2 ? r * 0.55 : r),
      Math.cos((i / 10) * PI * 2) * (i % 2 ? r * 0.55 : r),
    ]),
  );
const heart = r =>
  flat(
    Array.from({ length: 28 }, (_, i) => {
      const t = (i / 28) * PI * 2;
      return [
        (16 * Math.sin(t) ** 3 * r) / 16,
        ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * r) / 16,
      ];
    }),
  );
const bar = (k, c, x, y, z) =>
  k.add(new THREE.CapsuleGeometry(0.01, Math.max(0.02, x * 2 - 0.15), 3, 8), c, 0, y + 0.012, z, {
    r: [0, 0, PI / 2],
  });
const stick = (k, c, a, b, r) => {
  const A = new THREE.Vector3(...a),
    d = new THREE.Vector3(...b).sub(A),
    l = d.length(),
    e = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()),
    );
  A.addScaledVector(d, 0.5);
  k.add(new THREE.CapsuleGeometry(r, l, 3, 6), c, A.x, A.y, A.z, { r: [e.x, e.y, e.z] });
};
const arms = (k, c, x, y, z, h) =>
  both(s => {
    const way = h.around(y + 0.012, s * 0.72, s * 1.65, 10, 0.008);
    way[0].set(s * (x + 0.08), y + 0.012, z + 0.025);
    k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way), 20, 0.009, 6), c);
  });
// A band that hugs the head at one height, from one angle to another
const strap = (k, c, h, y, r, a = 0.5, b = PI * 2 - 0.5) =>
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(h.around(y, a, b)), 40, r, 7), c);
const GLASSES = [
  () => {},
  (k, c, [x, y], z, h) => {
    both(s => k.torus('#3a2a4a', 0.079, 0.012, s * x, y, z + 0.035, { r: [0, s * 0.18, 0], n: 28 }));
    bar(k, '#3a2a4a', x, y, z + 0.045);
    arms(k, '#3a2a4a', x, y, z, h);
  },
  (k, c, [x, y], z, h) => {
    both(s =>
      k
        .rbox('#1f1b30', 0.19, 0.135, 0.032, s * x, y, z + 0.045, { r: [0, s * 0.18, 0], rad: 0.03 })
        .box('#8fdcff', 0.022, 0.07, 0.004, s * x - 0.035, y + 0.005, z + 0.064 - s * 0.006, {
          r: [0, s * 0.18, -0.5],
        }),
    );
    bar(k, '#1f1b30', x, y + 0.02, z + 0.05);
    arms(k, '#1f1b30', x, y + 0.02, z, h);
  },
  (k, c, [x, y], z) => {
    both(s =>
      k
        .add(star(0.115), GOLD, s * x, y, z + 0.025, { r: [0, s * 0.18, 0] })
        .add(star(0.07), '#ff6fa5', s * x, y, z + 0.034, { r: [0, s * 0.18, 0] }),
    );
    bar(k, GOLD, x, y, z + 0.045);
  },
  (k, c, [x, y], z) => {
    both(s =>
      k
        .add(heart(0.1), '#f0503c', s * x, y + 0.008, z + 0.025, { r: [0, s * 0.18, 0] })
        .add(heart(0.062), '#ffb3c6', s * x, y + 0.008, z + 0.036, { r: [0, s * 0.18, 0] }),
    );
    bar(k, '#f0503c', x, y, z + 0.045);
  },
  // Ski goggles, pushed up on the forehead
  (k, c, [, y], z, h) => {
    const Y = Math.min(y + 0.145, 1.0),
      Z = h.front(0, Y);
    k.rbox(c, 0.4, 0.17, 0.1, 0, Y, Z - 0.012, { r: [-0.22, 0, 0], rad: 0.05 })
      .rbox('#5a3fc0', 0.34, 0.115, 0.05, 0, Y + 0.009, Z + 0.026, { r: [-0.22, 0, 0], rad: 0.024 })
      .rbox('#ff8ad0', 0.05, 0.075, 0.012, -0.085, Y + 0.016, Z + 0.052, { r: [-0.22, 0, -0.45], rad: 0.005 })
      .rbox('#ffd3ec', 0.018, 0.075, 0.012, -0.03, Y + 0.016, Z + 0.052, {
        r: [-0.22, 0, -0.45],
        rad: 0.005,
      });
    strap(k, '#2f3358', h, Y - 0.01, 0.024);
  },
  (k, c, [, y], z, h) => {
    k.add(new THREE.TorusGeometry(0.15, 0.026, 10, 32), c, 0, y, z + 0.025, { s: [1.32, 0.72, 1] });
    k.add(new THREE.CapsuleGeometry(0.02, 0.36, 4, 10), GOLD, 0.35, y + 0.13, 0.04, {
      r: [-0.1, 0, -0.05],
    }).cyl('#f0503c', 0.024, 0.024, 0.06, 0.36, y + 0.33, 0.02, { n: 12 });
    strap(k, '#2f3358', h, y, 0.016, 0.62, PI * 2 - 0.62);
  },
];
const GEAR = [
  () => {},
  // Backpack with a rolled mat
  (o, c) => {
    o.k
      .rbox(c, 0.28, 0.27, 0.15, 0, 0.375, -0.255, { rad: 0.06 })
      .rbox(pale(c, 0.3), 0.29, 0.1, 0.16, 0, 0.47, -0.255, { rad: 0.045 })
      .rbox(dark(c, 0.15), 0.18, 0.11, 0.06, 0, 0.32, -0.335, { rad: 0.025 })
      .cyl('#ffe2a6', 0.05, 0.05, 0.31, 0, 0.555, -0.245, { r: [0, 0, PI / 2], n: 16 })
      .cyl('#e0a63c', 0.03, 0.03, 0.316, 0, 0.555, -0.245, { r: [0, 0, PI / 2], n: 12 });
    both(s =>
      o.k.add(new THREE.TorusGeometry(0.15, 0.02, 8, 20, PI * 1.05), dark(c, 0.2), s * 0.12, 0.385, -0.02, {
        r: [0, PI / 2, 0.02],
        s: [1.5, 0.95, 1],
      }),
    );
  },
  // Camera
  o => {
    const z = o.b.front(0, 0.33) + 0.045;
    o.k
      .rbox('#2f3358', 0.17, 0.11, 0.07, 0, 0.335, z, { rad: 0.022 })
      .rbox('#d5dceb', 0.172, 0.03, 0.072, 0, 0.375, z, { rad: 0.01 })
      .cyl('#14122a', 0.042, 0.046, 0.05, 0, 0.328, z + 0.05, { r: [PI / 2, 0, 0], n: 22 })
      .ball('#7fd8ff', 0.03, 0, 0.328, z + 0.068, { s: [1, 1, 0.45], n: 16 })
      .rbox('#f0503c', 0.024, 0.018, 0.024, 0.055, 0.398, z, { rad: 0.006 });
    both(s => stick(o.k, '#6a4632', [s * 0.078, 0.37, z - 0.01], [s * 0.1, 0.51, 0.1], 0.011));
  },
  // Scarf
  (o, c) => {
    o.k
      .torus(c, 0.165, 0.058, 0, 0.515, 0.005, { r: [PI / 2, 0, 0], n: 32 })
      .rbox(c, 0.095, 0.21, 0.042, 0.1, 0.4, zAt(o, 0.1, 0.4) + 0.012, { r: [0, 0.4, 0.14], rad: 0.018 });
    for (const [x, y] of [
      [0.094, 0.36],
      [0.1, 0.325],
    ])
      o.k.rbox(WHITE, 0.099, 0.018, 0.046, x, y, zAt(o, 0.1, 0.4) + 0.012, { r: [0, 0.4, 0.14], rad: 0.008 });
  },
  // Cape
  (o, c, p) => {
    const g = new THREE.CylinderGeometry(0.2, 0.36, 0.45, 28, 6, true, PI * 0.62, PI * 0.76),
      v = g.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const t = (0.225 - v.getY(i)) / 0.45,
        a = Math.atan2(v.getX(i), v.getZ(i)),
        r = 1 + Math.sin(a * 11) * 0.06 * t;
      v.setX(i, v.getX(i) * r);
      v.setZ(i, v.getZ(i) * r);
    }
    g.computeVertexNormals();
    const b = g.clone(),
      ix = b.index.array;
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
    b.computeVertexNormals();
    const k = p.part('cape', [0, 0.5, -0.08]).k;
    k.add(g, c, 0, 0.285, 0.01).add(b, dark(c, 0.3), 0, 0.285, 0.018);
    o.k
      .torus(dark(c, 0.1), 0.16, 0.034, 0, 0.51, 0, { r: [PI / 2, 0, 0], n: 28 })
      .ball(GOLD, 0.034, 0, 0.485, 0.168, { s: [1, 1, 0.6], n: 14 });
  },
  // Guitar, slung over the back
  (o, c) => {
    const r = [0, 0, -0.62],
      at = (f, x, y) => [
        Math.cos(r[2]) * x - Math.sin(r[2]) * y,
        0.33 + Math.sin(r[2]) * x + Math.cos(r[2]) * y,
      ];
    const put = (x, y, f) => f(...at(0, x, y));
    put(0, -0.08, (x, y) =>
      o.k.cyl('#d98a3f', 0.155, 0.155, 0.075, x, y, -0.245, { r: [PI / 2, 0, 0], n: 28 }),
    );
    put(0, 0.1, (x, y) =>
      o.k.cyl('#d98a3f', 0.115, 0.115, 0.075, x, y, -0.245, { r: [PI / 2, 0, 0], n: 28 }),
    );
    put(0, 0.02, (x, y) =>
      o.k.cyl('#5a3326', 0.045, 0.045, 0.08, x, y, -0.247, { r: [PI / 2, 0, 0], n: 20 }),
    );
    put(0, 0.36, (x, y) => o.k.rbox('#7a4630', 0.042, 0.42, 0.036, x, y, -0.27, { r, rad: 0.012 }));
    put(0, 0.6, (x, y) => o.k.rbox(c, 0.08, 0.1, 0.034, x, y, -0.27, { r, rad: 0.014 }));
    o.k.torus('#5a3326', 0.215, 0.016, 0, 0.365, -0.03, { r: [0.1, 0.75, 0.1], s: [1, 1, 1], n: 34 });
  },
  // Swim ring
  (o, c) => {
    for (let i = 0; i < 8; i++)
      o.k.add(new THREE.TorusGeometry(0.255, 0.082, 14, 8, PI / 4), i % 2 ? WHITE : c, 0, 0.255, 0, {
        r: [PI / 2, 0, (i / 8) * PI * 2],
      });
  },
  // Jetpack
  (o, c, p) => {
    both(s =>
      o.k
        .add(new THREE.CapsuleGeometry(0.066, 0.16, 6, 18), '#dfe5f1', s * 0.082, 0.385, -0.245)
        .cyl(c, 0.068, 0.068, 0.05, s * 0.082, 0.42, -0.245, { n: 20 })
        .add(new THREE.ConeGeometry(0.05, 0.09, 16), c, s * 0.082, 0.545, -0.245)
        .cyl('#4a5578', 0.036, 0.056, 0.06, s * 0.082, 0.225, -0.245, { n: 16 }),
    );
    o.k.rbox('#4a5578', 0.12, 0.13, 0.06, 0, 0.385, -0.205, { rad: 0.02 });
    const f = p.part('fire', [0, 0.2, -0.245]).k;
    both(s =>
      f
        .add(new THREE.ConeGeometry(0.036, 0.13, 12), '#ff8a2b', s * 0.082, 0.13, -0.245, {
          r: [PI, 0, 0],
          glow: 1.3,
        })
        .add(new THREE.ConeGeometry(0.02, 0.08, 10), '#ffe27a', s * 0.082, 0.15, -0.245, {
          r: [PI, 0, 0],
          glow: 1.5,
        }),
    );
  },
  // Balloon on a string, tied to the back
  (o, c, p) => {
    const k = p.part('balloon', [-0.2, 0.42, -0.12]).k;
    k.add(new THREE.CapsuleGeometry(0.006, 0.62, 3, 5), WHITE, -0.25, 0.79, -0.18, { r: [0.1, 0, 0.16] })
      .ball(c, 0.19, -0.33, 1.32, -0.24, { s: [1, 1.14, 1], n: 26 })
      .add(new THREE.ConeGeometry(0.034, 0.05, 12), c, -0.31, 1.1, -0.22)
      .ball(pale(c, 0.75), 0.034, -0.39, 1.4, -0.09, { s: [0.8, 1.4, 0.5], n: 12 });
  },
];
// Leaves the coat, the outfit and the rest in one place, so any mixture works together
function model(type, color, wear) {
  const p = new Puppet(),
    sp = CAST[type],
    [ci, eyes, outfit, hat, glasses, gear] = wear,
    coat = sp.coats[ci],
    [a, b] = coat,
    limb = coat[sp.limbs ?? 0],
    body = p.part('body', [0, 0.16, 0]),
    o = { b: body.clay, k: body.k };
  o.b.ball(a, 0, 0.34, 0, ...TORSO).ball(a, 0, 0.225, 0, 0.185, 0.115, 0.16);
  if (!outfit) {
    o.b.paint(b, 0, 0.3, 0.2, 0.13, 0.15, 0.14);
    sp.body?.(o.b, coat);
  }
  OUTFITS[outfit](o, color);
  const head = p.part('head', [0, 0.5, 0]);
  sp.head(head.clay, coat);
  face(p, sp, coat, eyes);
  if (sp.tail) sp.tail(p.part('tail', [0, 0.22, -0.13]).clay, coat);
  both(s => {
    // Arms
    const arm = p.part(s < 0 ? 'armL' : 'armR', [s * 0.18, 0.445, 0]),
      c = arm.clay,
      [sc, long, grow] = o.sleeve || [];
    if (sp.flippers && !sc)
      c.rod(limb, [s * 0.18, 0.43, 0], [s * 0.24, 0.24, 0.01], 0.055, 0.045, { flat: 0.55 });
    else {
      c.rod(limb, [s * 0.18, 0.44, 0], [s * 0.212, 0.26, 0.012], 0.054, 0.048).ball(
        o.glove || coat[sp.paws],
        s * 0.215,
        0.222,
        0.016,
        0.06,
        0.062,
        0.06,
        { k: 0.02 },
      );
      c.ball(o.glove || coat[sp.paws], s * 0.178, 0.236, 0.04, 0.026, 0.03, 0.026, { k: 0.02 });
    }
    if (sc) {
      const e = 0.44 - 0.17 * long,
        X = s * (0.18 + 0.03 * long);
      if (o.puff)
        for (const t of [0, 0.5, 1])
          c.ball(sc, s * (0.18 + 0.03 * t), 0.435 - 0.16 * t, 0.006, 0.088, 0.058, 0.088, { k: 0.015 });
      else c.rod(sc, [s * 0.18, 0.44, 0], [X, e, 0.01], 0.058 + grow * 0.7, 0.058 + grow * 0.6, { k: 0.008 });
      if (o.stripe)
        for (const y of outfit === 7 ? [0.42, 0.37] : [])
          c.paint(o.stripe, s * 0.19, y, 0, 0.12, 0.012, 0.12, { soft: 0.006 });
      if (o.stripe && outfit === 9)
        c.paint(WHITE, s * 0.27, 0.35, 0, 0.022, 0.14, 0.018, { r: [0, 0, s * 0.17], soft: 0.006 });
    }
    // Legs
    const leg = p.part(s < 0 ? 'legL' : 'legR', [s * 0.095, 0.17, 0]).clay,
      shoe = o.shoe || coat[sp.shoes ?? sp.paws] || limb;
    leg.rod(limb, [s * 0.095, 0.17, 0], [s * 0.1, 0.06, 0], 0.07, 0.066);
    if (o.trouser) {
      const [tc, l] = o.trouser;
      leg.rod(tc, [s * 0.095, 0.175, 0], [s * 0.1, 0.17 - 0.1 * l, 0], 0.084, 0.082, { k: 0.008 });
    }
    if (o.boot) leg.rod(shoe, [s * 0.1, 0.11, 0], [s * 0.1, 0.05, 0], 0.086, 0.082, { k: 0.01 });
    leg.ball(shoe, s * 0.105, 0.048, 0.04, 0.082, 0.056, 0.118, { k: o.shoe ? 0.012 : 0.04 });
    if (o.shoe)
      leg.paint(
        shoe === WHITE || shoe === '#ffffff' ? '#cfd6e8' : WHITE,
        s * 0.105,
        0,
        0.04,
        0.2,
        0.018,
        0.3,
        { soft: 0.006 },
      );
  });
  const top = head.clay.top(0, 0) - (sp.low ? 0 : 0.005),
    z = Math.max(head.clay.front(sp.eye[0], sp.eye[1]), head.clay.front(0, sp.eye[1]) - 0.02);
  // Headphones go round the head; every other hat is made at y = 0 and set down on top of it
  if (hat === 8) HATS[hat](head.k, color, top, sp, head.clay);
  else head.k.at(0, top - 0.015, 0, 0, k => HATS[hat](k, color, 0, sp, head.clay, p, top), 1.14);
  GLASSES[glasses](head.k, color, sp.eye, z, head.clay);
  GEAR[gear](o, color, p);
  if (glasses !== 2) GLASSES[2](p.part('shades', [0, sp.eye[1], z], 'head').k, color, sp.eye, z, head.clay);
  return p;
}
// Rooms and saved games from before the wardrobe have other names in them
export const known = ({ token, color, wear }) => {
  const t = CAST[token]
    ? token
    : TOKENS[[...(token || '')].reduce((n, q) => n + q.charCodeAt(0), 0) % TOKENS.length];
  return { token: t, color, wear: wearOk(wear) ? wear : STARTER[t] };
};
export function makeToken(look, cell = 0.02, fine = 1) {
  const { token, color, wear } = known(look),
    { root, rig } = model(token, color, wear).build(cell, fine),
    g = new THREE.Group();
  root.scale.setScalar(1.12);
  if (rig.shades) rig.shades.visible = false;
  g.add(root);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.61, 40).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.7),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  ring.position.y = 0.02;
  g.add(ring);
  g.userData = {
    inner: root,
    ring,
    rig,
    traits: { fixed: false },
    now: { ...REST },
    mood: 'idle',
    seed: Math.random() * 20,
  };
  return g;
}
// One pose is this list of numbers. Every mood only says where they should be; the puppet eases there.
const REST = { by: 0, brx: 0, brz: 0, hx: 0, hy: 0, hz: 0, lx: 0, lz: 0, rx: 0, rz: 0, ll: 0, rl: 0, eye: 1 },
  keys = Object.keys(REST);
const MOODS = {
  idle(o, t) {
    o.by = Math.sin(t * 2.2) * 0.012;
    o.hy = Math.sin(t * 0.62) * 0.32 * Math.max(0, Math.sin(t * 0.23));
    o.hz = Math.sin(t * 0.9) * 0.05;
    o.lz = -0.22 - Math.sin(t * 2.2) * 0.05;
    o.rz = 0.22 + Math.sin(t * 2.2) * 0.05;
  },
  // Your turn: bounces on the spot and waves
  ready(o, t) {
    MOODS.idle(o, t);
    o.by = Math.abs(Math.sin(t * 4.6)) * 0.06;
    o.rz = 2.45 + Math.sin(t * 9) * 0.38;
    o.hz = Math.sin(t * 4.6) * 0.09;
  },
  // Shakes the dice with both hands
  shake(o, t) {
    o.lx = o.rx = -1.75 + Math.sin(t * 30) * 0.2;
    o.lz = 0.22;
    o.rz = -0.22;
    o.hz = Math.sin(t * 15) * 0.08;
    o.by = Math.abs(Math.sin(t * 15)) * 0.03;
  },
  throw(o) {
    o.lx = o.rx = -2.75;
    o.brx = 0.24;
    o.hx = -0.2;
  },
  walk(o, t) {
    const s = Math.sin(t * 11.5);
    o.ll = s * 0.85;
    o.rl = -s * 0.85;
    o.lx = -s * 0.95;
    o.rx = s * 0.95;
    o.lz = -0.25;
    o.rz = 0.25;
    o.brx = 0.13;
    o.brz = s * 0.05;
  },
  cheer(o, t) {
    const j = Math.abs(Math.sin(t * 6.4));
    o.by = j * 0.26;
    o.lz = -2.65 + Math.sin(t * 13) * 0.22;
    o.rz = 2.65 - Math.sin(t * 13) * 0.22;
    o.ll = o.rl = j * 0.3;
    o.hx = -0.2;
  },
  sad(o, t) {
    o.hx = 0.46;
    o.brx = 0.1;
    o.hy = Math.sin(t * 2.4) * 0.16;
    o.lx = o.rx = -0.12;
    o.lz = -0.05;
    o.rz = 0.05;
    o.eye = 0.55;
  },
  // Hangs on to the bars and looks around
  jail(o, t) {
    o.lx = o.rx = -1.42;
    o.lz = -0.05;
    o.rz = 0.05;
    o.hy = Math.sin(t * 0.8) * 0.42;
    o.hx = 0.12;
    o.eye = 0.8;
  },
  // Flat on a sun lounger with shades on
  sun(o, t) {
    o.lz = -2.5;
    o.rz = 2.5;
    o.lx = o.rx = 0.2;
    o.ll = -0.12 + Math.sin(t * 2.6) * 0.12;
    o.rl = -0.12;
    o.hz = Math.sin(t * 2.6) * 0.06;
  },
};
const goal = { ...REST };
// Moves one puppet. `t` is the clock in seconds. Called once per frame for each piece.
export function animate(g, t, dt) {
  const u = g.userData,
    { rig, now, traits: q } = u,
    time = t + u.seed;
  if (u.until && t > u.until) {
    u.until = 0;
    u.mood = u.base || 'idle';
  }
  Object.assign(goal, REST);
  MOODS[u.mood](goal, time);
  const k = 1 - Math.exp(-(u.mood === 'walk' || u.mood === 'shake' ? 26 : 13) * dt);
  for (const n of keys) now[n] = lerp(now[n], goal[n], k);
  const { body, head, armL, armR, legL, legR, eyes, shades, tail, cape, prop, fire, balloon } = rig;
  body.position.y = body.userData.y + now.by + (q.float ? 0.09 + Math.sin(time * 1.7) * 0.05 : 0);
  body.rotation.set(now.brx, 0, now.brz);
  if (head) {
    head.rotation.set(now.hx * (q.fixed ? 0.45 : 1), now.hy * (q.fixed ? 0.5 : 1), now.hz);
    // Lids, bowls and butter jump a little with the rest
    head.position.y = head.userData.y + Math.max(0, now.by - 0.05) * 0.35;
  }
  if (armL) {
    // Cactus arms already point up and wings should not fold through the body
    const a = q.fixed ? 0.32 : 1;
    armL.rotation.set(now.lx * a, 0, now.lz * (q.fly ? 0.62 : a));
    armR.rotation.set(now.rx * a, 0, now.rz * (q.fly ? 0.62 : a));
  }
  if (legL) {
    if (q.wheels) {
      if (u.mood === 'walk') u.roll = (u.roll || 0) + dt * 12;
      legL.rotation.x = legR.rotation.x = u.roll || 0;
    } else {
      legL.rotation.x = now.ll;
      legR.rotation.x = now.rl;
    }
    const lift = u.mood === 'cheer' ? now.by * 0.8 : 0;
    legL.position.y = legL.userData.y + lift;
    legR.position.y = legR.userData.y + lift;
  }
  const b = time % 3.7;
  if (eyes) eyes.scale.y = b < 0.13 || (b > 0.26 && b < 0.36 && u.seed % 2 > 1) ? 0.08 : now.eye;
  if (shades) shades.visible = u.mood === 'sun';
  const glad = u.mood === 'cheer' || u.mood === 'ready',
    run = u.mood === 'walk';
  if (tail) tail.rotation.set(0, Math.sin(time * (glad ? 11 : run ? 9 : 2)) * (glad ? 0.42 : 0.2), 0);
  if (cape) cape.rotation.x = (run ? 0.75 : glad ? 0.3 : 0.05) + Math.sin(time * (run ? 14 : 2.2)) * 0.05;
  if (prop) prop.rotation.y = u.spin = (u.spin || 0) + dt * (run || glad ? 22 : 3);
  if (fire) fire.scale.setScalar(run || u.mood === 'cheer' ? 1.1 + Math.sin(time * 40) * 0.25 : 0.001);
  if (balloon) balloon.rotation.set(run ? -0.35 : 0, 0, Math.sin(time * 1.3) * 0.07);
}
// `base` moods last until they are changed; the others end after `secs`
export function mood(g, name, t, secs) {
  const u = g.userData;
  u.mood = name;
  if (secs) u.until = t + secs;
  else {
    u.base = name;
    u.until = 0;
  }
}
