import * as THREE from 'three';
import { Kit, toyMat } from './kit.js';
// The ten travellers. Each is a small puppet: a body, a head, two arms and two legs that move on their own.
// Everything is written in one shared space (feet on y = 0, looking along +z); a part turns around its pivot.
const PI = Math.PI,
  INK = '#1d2229',
  WHITE = '#fffaf0',
  lerp = THREE.MathUtils.lerp;
class Puppet {
  constructor() {
    this.parts = {};
  }
  part(name, pivot, parent = 'body') {
    const k = new Kit();
    k.stack[0].makeTranslation(-pivot[0], -pivot[1], -pivot[2]);
    this.parts[name] = { k, pivot, parent: name === 'body' || name.startsWith('leg') ? null : parent };
    return k;
  }
  build(mat) {
    const root = new THREE.Group(),
      rig = {};
    for (const [name, { k }] of Object.entries(this.parts)) rig[name] = k.build(mat);
    for (const [name, { pivot, parent }] of Object.entries(this.parts)) {
      const o = parent ? this.parts[parent].pivot : [0, 0, 0];
      rig[name].position.set(pivot[0] - o[0], pivot[1] - o[1], pivot[2] - o[2]);
      rig[name].userData.y = rig[name].position.y;
      (parent ? rig[parent] : root).add(rig[name]);
    }
    return { root, rig };
  }
}
// Big glossy eyes, brows, a smile and rosy cheeks. Every traveller shares them, so they look like one cast.
function face(p, y, z, { gap = 0.13, r = 0.085, on = 'head', mouth = 0.17, wide = 0.06, cheek = true } = {}) {
  const e = p.part('eyes', [0, y, z], on),
    m = p.parts[on].k;
  for (const s of [-1, 1]) {
    e.ball(WHITE, r, s * gap, y, z, { s: [0.88, 1.12, 0.55], n: 18 })
      .ball(INK, r * 0.68, s * gap - s * r * 0.08, y, z + r * 0.36, { s: [0.88, 1.08, 0.5], n: 16 })
      .ball('#ffffff', r * 0.23, s * gap + r * 0.18, y + r * 0.36, z + r * 0.66, { n: 8, glow: 1.1 });
    m.add(new THREE.CapsuleGeometry(r * 0.13, r * 0.85, 3, 8), INK, s * gap, y + r * 1.62, z + r * 0.12, {
      r: [0, 0, PI / 2 - s * 0.16],
    });
    if (cheek)
      m.ball('#ff8f86', r * 0.52, s * (gap + r * 1.02), y - r * 1.28, z - r * 0.08, {
        s: [1.15, 0.7, 0.4],
        n: 12,
      });
  }
  m.torus(INK, wide, wide * 0.24, 0, y - mouth, z + r * 0.32, { arc: PI, r: [0.1, 0, PI], n: 14 });
  const g = p.part('shades', [0, y, z], on);
  for (const s of [-1, 1])
    g.rbox(INK, r * 2.5, r * 2, 0.05, s * gap * 1.08, y, z + r * 0.75, { rad: 0.024 }).box(
      '#7fd3e6',
      r * 0.5,
      r * 1.5,
      0.008,
      s * gap * 1.08 - r * 0.35,
      y,
      z + r * 0.75 + 0.026,
      { r: [0, 0, -0.45] },
    );
  g.box(INK, gap * 2.4, 0.03, 0.035, 0, y + r * 0.7, z + r * 0.75);
}
// A bendy arm with a mitten. It hangs from its shoulder.
const arm = (p, s, x, y, z, color, { len = 0.24, r = 0.036, hand = WHITE, hr = 0.075 } = {}) => {
  const k = p.part(s < 0 ? 'armL' : 'armR', [s * x, y, z]);
  k.add(new THREE.CapsuleGeometry(r, len, 4, 10), color, s * x, y - len / 2, z).ball(
    hand,
    hr,
    s * x,
    y - len - hr * 0.5,
    z,
    { s: [0.95, 1.08, 0.95], n: 12 },
  );
  k.ball(hand, hr * 0.42, s * (x - hr * 0.75), y - len - hr * 0.25, z + hr * 0.4, { n: 8 });
  return k;
};
const leg = (p, s, x, y, color, shoe, { r = 0.045, z = 0, size = 1 } = {}) => {
  const k = p.part(s < 0 ? 'legL' : 'legR', [s * x, y, z]);
  k.cyl(color, r, r, y - 0.06, s * x, y / 2 + 0.02, z, { n: 10 })
    .ball(shoe, 0.105 * size, s * x, 0.07 * size, z + 0.045, { s: [0.85, 0.72, 1.35], n: 14 })
    .ball('#fff6e4', 0.108 * size, s * x, 0.03, z + 0.045, { s: [0.85, 0.26, 1.35], n: 14 });
  return k;
};
// A little rucksack with a rolled mat, in the player's colour
const pack = (k, c, y, z, w = 0.34) =>
  k
    .rbox(c, w, w * 0.95, 0.17, 0, y, z, { rad: 0.06 })
    .rbox('#fff0cf', w * 0.62, w * 0.36, 0.06, 0, y - w * 0.2, z - 0.09, { rad: 0.025 })
    .cyl('#e0a63c', 0.055, 0.055, w * 1.1, 0, y + w * 0.58, z, { r: [0, 0, PI / 2], n: 12 });
const scarf = (k, c, y, r, z = 0) =>
  k
    .torus(c, r, 0.055, 0, y, z, { r: [PI / 2, 0, 0], n: 28 })
    .rbox(c, 0.12, 0.24, 0.045, r * 0.55, y - 0.12, z + r * 0.86, { rad: 0.02, r: [0.12, 0, 0.14] })
    .rbox('#fff0cf', 0.125, 0.03, 0.05, r * 0.57, y - 0.18, z + r * 0.87, { rad: 0.01, r: [0.12, 0, 0.14] });
const facet = g => {
  const f = g.index ? g.toNonIndexed() : g;
  f.computeVertexNormals();
  return f;
};
const cast = {
  kettle(p, c) {
    const b = p.part('body', [0, 0.24, 0]);
    b.ball(c, 0.43, 0, 0.62, 0, { s: [1, 0.88, 1], n: 32 })
      .cyl('#f0c777', 0.3, 0.33, 0.07, 0, 0.27, 0, { n: 28 })
      .torus('#fff0cf', 0.425, 0.022, 0, 0.56, 0, { r: [PI / 2, 0, 0], n: 40 })
      .cyl(c, 0.055, 0.1, 0.34, 0.47, 0.76, 0, { r: [0, 0, -0.85], n: 16 })
      .cyl('#f0c777', 0.075, 0.06, 0.05, 0.6, 0.88, 0, { r: [0, 0, -0.85], n: 16 });
    // The lid and its handle are the head, so it pops when the kettle is happy
    p.part('head', [0, 0.95, 0])
      .cyl(c, 0.2, 0.27, 0.09, 0, 0.98, 0, { n: 26 })
      .torus('#f0c777', 0.265, 0.02, 0, 0.945, 0, { r: [PI / 2, 0, 0], n: 28 })
      .ball('#f0c777', 0.07, 0, 1.07, 0)
      .torus('#5a3326', 0.29, 0.036, 0, 0.98, 0, { arc: PI, n: 24 });
    face(p, 0.72, 0.385, { on: 'body', gap: 0.14, r: 0.09 });
    for (const s of [-1, 1]) {
      arm(p, s, 0.4, 0.55, 0.08, '#5a3326');
      leg(p, s, 0.17, 0.24, '#5a3326', '#5a3326');
    }
  },
  duck(p, c) {
    const Y = '#ffd23f';
    const b = p.part('body', [0, 0.24, 0]);
    b.ball(Y, 0.33, 0, 0.5, -0.02, { s: [1, 0.95, 1.1], n: 28 })
      .ball('#ffe79a', 0.24, 0, 0.47, 0.17, { s: [0.95, 1, 0.7], n: 20 })
      .ball(Y, 0.13, 0, 0.6, -0.4, { s: [0.8, 0.8, 1.2], n: 14 })
      .torus(c, 0.38, 0.105, 0, 0.36, 0, { r: [PI / 2, 0, 0], n: 40 });
    for (let i = 0; i < 6; i++)
      b.at(0, 0, 0, i * 1.047 + 0.52, q => q.rbox(WHITE, 0.13, 0.18, 0.1, 0, 0.375, 0.42, { rad: 0.045 }));
    p.part('head', [0, 0.78, 0.02])
      .ball(Y, 0.29, 0, 1.0, 0.04, { n: 28 })
      .ball('#f58a2c', 0.13, 0, 0.93, 0.33, { s: [1.15, 0.4, 1.05], n: 16 })
      .ball('#dd6f1c', 0.1, 0, 0.895, 0.31, { s: [1.05, 0.3, 0.95], n: 14 })
      .add(new THREE.ConeGeometry(0.045, 0.17, 8), Y, 0, 1.33, 0, { r: [-0.35, 0, 0] })
      .add(new THREE.ConeGeometry(0.035, 0.13, 8), Y, 0.05, 1.31, -0.02, { r: [-0.2, 0, -0.5] });
    face(p, 1.06, 0.27, { gap: 0.125, r: 0.08, mouth: 5, cheek: true });
    for (const s of [-1, 1]) {
      const k = p.part(s < 0 ? 'armL' : 'armR', [s * 0.27, 0.66, 0]);
      k.ball(Y, 0.15, s * 0.32, 0.5, -0.01, { s: [0.42, 1.35, 0.85], n: 16 }).ball(
        '#f5bd22',
        0.09,
        s * 0.335,
        0.35,
        -0.01,
        { s: [0.45, 1.1, 0.8], n: 12 },
      );
      const l = p.part(s < 0 ? 'legL' : 'legR', [s * 0.13, 0.24, 0]);
      l.cyl('#f58a2c', 0.03, 0.03, 0.2, s * 0.13, 0.12, 0, { n: 8 });
      for (const a of [-0.45, 0, 0.45])
        l.ball('#f58a2c', 0.07, s * 0.13 + Math.sin(a) * 0.09, 0.03, 0.03 + Math.cos(a) * 0.09, {
          s: [0.6, 0.4, 1.3],
          n: 10,
        });
    }
  },
  cactus(p, c) {
    const G = '#3f9f63',
      g = '#66c184',
      b = p.part('body', [0, 0.24, 0]);
    b.cyl('#d97c4e', 0.27, 0.2, 0.24, 0, 0.34, 0, { n: 28 })
      .cyl('#ef9768', 0.3, 0.3, 0.075, 0, 0.47, 0, { n: 28 })
      .cyl('#6b4433', 0.25, 0.25, 0.02, 0, 0.51, 0, { n: 24 });
    const h = p.part('head', [0, 0.52, 0]);
    h.add(new THREE.CapsuleGeometry(0.235, 0.42, 10, 28), G, 0, 0.92, 0);
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236 + 0.26;
      if (Math.cos(a) > 0.72) continue; // leaves the face smooth
      h.add(new THREE.CapsuleGeometry(0.02, 0.44, 3, 6), g, Math.sin(a) * 0.228, 0.92, Math.cos(a) * 0.228);
      for (let j = 0; j < 3; j++)
        h.add(
          new THREE.ConeGeometry(0.011, 0.055, 4),
          '#fff6d8',
          Math.sin(a) * 0.27,
          0.74 + j * 0.17,
          Math.cos(a) * 0.27,
          { r: [Math.cos(a) * 1.57, 0, -Math.sin(a) * 1.57] },
        );
    }
    for (let i = 0; i < 6; i++)
      h.ball(c, 0.075, Math.sin(i * 1.047) * 0.085, 1.39, Math.cos(i * 1.047) * 0.085, {
        s: [1, 0.6, 1],
        n: 10,
      });
    h.ball('#ffd23f', 0.055, 0, 1.42, 0, { n: 10 });
    scarf(h, c, 0.67, 0.22);
    face(p, 1.0, 0.212, { gap: 0.105, r: 0.076, mouth: 0.145, wide: 0.05 });
    for (const s of [-1, 1]) {
      const y = s < 0 ? 0.76 : 0.84,
        k = p.part(s < 0 ? 'armL' : 'armR', [s * 0.21, y, 0], 'head');
      k.add(new THREE.CapsuleGeometry(0.07, 0.1, 6, 12), G, s * 0.31, y, 0, { r: [0, 0, PI / 2] })
        .add(new THREE.CapsuleGeometry(0.07, 0.15, 6, 12), G, s * 0.39, y + 0.1, 0)
        .ball(g, 0.045, s * 0.39, y + 0.24, 0, { s: [1, 0.6, 1], n: 10 });
      leg(p, s, 0.12, 0.24, '#a85636', c, { r: 0.05 });
    }
  },
  toast(p, c) {
    const crust = '#b26a31',
      crumb = '#f6d79c',
      b = p.part('body', [0, 0.26, 0]);
    b.rbox(crust, 0.72, 0.66, 0.2, 0, 0.62, 0, { rad: 0.095 }).rbox(crumb, 0.61, 0.56, 0.06, 0, 0.62, 0.087, {
      rad: 0.028,
    });
    for (const s of [-1, 1])
      b.ball(crust, 0.215, s * 0.19, 0.95, 0, { s: [1, 0.78, 0.47], n: 20 }).ball(
        crumb,
        0.165,
        s * 0.175,
        0.93,
        0.07,
        { s: [1, 0.72, 0.29], n: 18 },
      );
    for (const [x, y, r] of [
      [-0.22, 0.44, 0.02],
      [0.2, 0.41, 0.026],
      [0.05, 0.38, 0.016],
      [-0.08, 0.95, 0.018],
    ])
      b.ball('#e0b26c', r, x, y, 0.117, { s: [1, 1, 0.3], n: 8 });
    pack(b, c, 0.62, -0.19, 0.42);
    for (const s of [-1, 1]) b.rbox(c, 0.055, 0.46, 0.03, s * 0.292, 0.66, 0.115, { rad: 0.012 });
    // The butter is the hat: it slides when toast tilts its head
    p.part('head', [0, 1.05, 0])
      .rbox('#ffdf6b', 0.27, 0.09, 0.2, 0.03, 1.12, 0.01, { rad: 0.03, r: [0, 0.3, 0.06] })
      .ball('#ffe99a', 0.05, 0.16, 1.05, 0.1, { s: [0.7, 1.4, 0.5], n: 10 });
    face(p, 0.75, 0.115, { on: 'body', gap: 0.12, r: 0.088, mouth: 0.18 });
    for (const s of [-1, 1]) {
      arm(p, s, 0.38, 0.62, 0.02, '#6b3f22');
      leg(p, s, 0.17, 0.27, '#6b3f22', c);
    }
  },
  yeti(p, c) {
    const F = '#f3f8fc',
      b = p.part('body', [0, 0.18, 0]),
      tuft = (k, x, y, z, a, tilt, s = 1) =>
        k.add(new THREE.ConeGeometry(0.065 * s, 0.17 * s, 6), '#ffffff', x, y, z, {
          r: [Math.cos(a) * tilt, 0, -Math.sin(a) * tilt],
        });
    b.ball(F, 0.38, 0, 0.5, 0, { s: [1, 1, 0.88], n: 28 }).ball('#dceaf3', 0.25, 0, 0.45, 0.17, {
      s: [1, 1.05, 0.7],
      n: 20,
    });
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 11; i++) {
        const a = i * 0.571 + j * 0.28,
          y = 0.3 + j * 0.15,
          r = Math.sqrt(Math.max(0, 0.145 - (y - 0.5) ** 2));
        if (Math.cos(a) > 0.62) continue;
        tuft(b, Math.sin(a) * r, y, Math.cos(a) * r * 0.88, a, 2.35);
      }
    const h = p.part('head', [0, 0.76, 0]);
    h.ball(F, 0.33, 0, 1.0, 0, { s: [1.05, 0.95, 0.95], n: 28 }).ball('#9fd0e6', 0.24, 0, 0.97, 0.155, {
      s: [1.05, 0.88, 0.75],
      n: 22,
    });
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 6.283;
      tuft(h, Math.sin(a) * 0.3, 1.0 + Math.cos(a) * 0.27, 0.02, 0, 0, 0.0001);
      h.add(
        new THREE.ConeGeometry(0.06, 0.15, 6),
        '#ffffff',
        Math.sin(a) * 0.33,
        0.99 + Math.cos(a) * 0.3,
        0.03,
        {
          r: [0, 0, -a],
        },
      );
    }
    for (const s of [-1, 1])
      h.add(new THREE.ConeGeometry(0.06, 0.2, 10), '#e9d2a2', s * 0.21, 1.31, 0, { r: [0, 0, -s * 0.42] });
    for (const s of [-1, 1])
      h.add(new THREE.ConeGeometry(0.022, 0.06, 6), '#ffffff', s * 0.045, 0.835, 0.335, { r: [PI, 0, 0] });
    scarf(b, c, 0.79, 0.25);
    face(p, 1.02, 0.3, { gap: 0.11, r: 0.075, mouth: 0.13, wide: 0.075 });
    for (const s of [-1, 1]) {
      const k = p.part(s < 0 ? 'armL' : 'armR', [s * 0.32, 0.68, 0.02]);
      k.ball(F, 0.13, s * 0.4, 0.5, 0.03, { s: [0.85, 1.65, 0.95], n: 18 }).ball(
        '#9fd0e6',
        0.095,
        s * 0.42,
        0.29,
        0.05,
        {
          s: [1, 0.85, 1],
          n: 14,
        },
      );
      p.part(s < 0 ? 'legL' : 'legR', [s * 0.17, 0.2, 0])
        .ball(F, 0.13, s * 0.17, 0.16, 0, { n: 14 })
        .ball('#9fd0e6', 0.13, s * 0.17, 0.065, 0.08, { s: [1, 0.5, 1.4], n: 16 });
    }
  },
  snail(p, c) {
    const S = '#f3d9a4',
      b = p.part('body', [0, 0.05, 0]);
    b.add(new THREE.CapsuleGeometry(0.16, 0.7, 8, 18), S, 0, 0.13, 0.02, {
      r: [PI / 2, 0, 0],
      s: [1.1, 0.75, 1],
    }).ball(S, 0.13, 0, 0.07, -0.42, { s: [0.7, 0.5, 1.5], n: 14 });
    b.ball(c, 0.36, 0, 0.56, -0.14, { s: [0.66, 1, 1], n: 28 });
    for (const s of [-1, 1])
      for (let i = 0; i < 26; i++) {
        const a = i * 0.52,
          r = 0.29 - i * 0.0105;
        b.ball(
          i % 2 ? '#fff0cf' : '#ffe2a6',
          0.034 - i * 0.0006,
          s * (0.13 + i * 0.0048),
          0.56 + Math.sin(a) * r,
          -0.14 + Math.cos(a) * r,
          {
            n: 7,
          },
        );
      }
    // Luggage strapped on top of the shell
    b.rbox('#8a4f34', 0.24, 0.15, 0.3, 0, 0.98, -0.14, { rad: 0.03 })
      .box('#f0c777', 0.25, 0.02, 0.04, 0, 0.98, -0.05)
      .box('#f0c777', 0.25, 0.02, 0.04, 0, 0.98, -0.23)
      .torus('#5a3326', 0.045, 0.012, 0, 1.06, -0.14, { arc: PI });
    const h = p.part('head', [0, 0.2, 0.32]);
    h.cyl(S, 0.13, 0.16, 0.4, 0, 0.34, 0.36, { r: [0.15, 0, 0], n: 20 }).ball(S, 0.2, 0, 0.6, 0.4, {
      s: [1.05, 0.95, 0.95],
      n: 24,
    });
    for (const s of [-1, 1])
      h.cyl(S, 0.028, 0.036, 0.26, s * 0.105, 0.85, 0.42, { r: [0, 0, -s * 0.12], n: 10 });
    const e = p.part('eyes', [0, 1.0, 0.44], 'head');
    for (const s of [-1, 1])
      e.ball(WHITE, 0.1, s * 0.12, 1.0, 0.44, { n: 18 })
        .ball(INK, 0.066, s * 0.115, 1.0, 0.505, { s: [0.9, 1.05, 0.75], n: 22 })
        .ball('#ffffff', 0.02, s * 0.12 + 0.02, 1.035, 0.55, { n: 8, glow: 1.1 });
    for (const s of [-1, 1]) h.ball('#ff8f86', 0.045, s * 0.13, 0.56, 0.56, { s: [1.2, 0.7, 0.5], n: 10 });
    h.torus(INK, 0.06, 0.014, 0, 0.59, 0.59, { arc: PI, r: [0.1, 0, PI], n: 14 });
    scarf(h, c, 0.42, 0.155, 0.37);
    const g = p.part('shades', [0, 1.0, 0.44], 'head');
    for (const s of [-1, 1]) g.rbox(INK, 0.21, 0.16, 0.04, s * 0.12, 1.0, 0.55, { rad: 0.02 });
    g.box(INK, 0.3, 0.03, 0.03, 0, 1.06, 0.55);
  },
  turtle(p, c) {
    const G = '#86c27a',
      b = p.part('body', [0, 0.22, 0]);
    b.ball(G, 0.3, 0, 0.5, 0.03, { s: [1, 1.12, 0.8], n: 26 }).ball('#f7e6b5', 0.25, 0, 0.48, 0.14, {
      s: [0.95, 1.15, 0.65],
      n: 22,
    });
    // The shell is a drum worn on the back
    b.cyl(c, 0.42, 0.42, 0.24, 0, 0.55, -0.23, { r: [PI / 2, 0, 0], n: 36 })
      .cyl('#fff0cf', 0.385, 0.385, 0.27, 0, 0.55, -0.24, { r: [PI / 2, 0, 0], n: 36 })
      .torus('#f0c777', 0.42, 0.034, 0, 0.55, -0.11, { n: 40 })
      .torus('#f0c777', 0.42, 0.034, 0, 0.55, -0.35, { n: 40 });
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236;
      b.cyl('#fff6e4', 0.011, 0.011, 0.26, Math.sin(a) * 0.435, 0.55 + Math.cos(a) * 0.435, -0.23, {
        r: [PI / 2 + 0.001, 0, 0],
        n: 5,
      });
    }
    p.part('head', [0, 0.8, 0.06])
      .cyl(G, 0.1, 0.12, 0.14, 0, 0.83, 0.05, { n: 16 })
      .ball(G, 0.27, 0, 1.06, 0.08, { s: [1.08, 0.95, 1], n: 28 })
      .ball('#6fae64', 0.05, -0.12, 1.27, 0.02, { s: [1.2, 0.5, 1.2], n: 10 })
      .ball('#6fae64', 0.035, 0.1, 1.29, -0.02, { s: [1.2, 0.5, 1.2], n: 10 });
    face(p, 1.1, 0.31, { gap: 0.125, r: 0.082 });
    for (const s of [-1, 1]) {
      const k = arm(p, s, 0.27, 0.66, 0.08, G, { r: 0.055, len: 0.17, hand: G, hr: 0.08 });
      k.cyl('#8a4f34', 0.016, 0.02, 0.34, s * 0.27, 0.42, 0.2, { r: [PI / 2 - 0.2, 0, 0], n: 8 }).ball(
        '#fff0cf',
        0.042,
        s * 0.27,
        0.455,
        0.37,
        { n: 10 },
      );
      leg(p, s, 0.15, 0.24, G, '#6fae64', { r: 0.075 });
    }
  },
  whale(p, c) {
    const b = p.part('body', [0, 0.3, 0]);
    b.ball(c, 0.44, 0, 0.72, -0.02, { s: [0.98, 0.95, 1.1], n: 36 }).ball('#fff3d9', 0.42, 0, 0.64, 0.06, {
      s: [0.9, 0.82, 1.06],
      n: 32,
    });
    b.cyl(c, 0.07, 0.2, 0.36, 0, 0.86, -0.5, { r: [-0.95, 0, 0], n: 18 });
    for (const s of [-1, 1])
      b.ball(c, 0.17, s * 0.14, 1.07, -0.68, { s: [1.15, 0.28, 0.75], r: [-0.4, s * 0.5, s * 0.25], n: 14 });
    // A small cloud keeps the sky whale off the ground
    for (const [x, z, r] of [
      [-0.2, 0.05, 0.15],
      [0.19, 0, 0.16],
      [0, 0.16, 0.14],
      [0, -0.14, 0.17],
    ])
      b.ball('#ffffff', r, x, 0.14, z, { s: [1.2, 0.72, 1.1], n: 14 });
    p.part('head', [0, 1.08, 0.02])
      .cyl('#fffaf0', 0.22, 0.17, 0.11, 0, 1.17, 0.02, { n: 28 })
      .cyl('#fffaf0', 0.23, 0.23, 0.045, 0, 1.24, 0.02, { n: 28 })
      .cyl(INK, 0.178, 0.178, 0.05, 0, 1.125, 0.02, { n: 28 })
      .ball(INK, 0.15, 0, 1.1, 0.17, { s: [1.1, 0.16, 0.8], n: 16 })
      .ball('#f0b93a', 0.035, 0, 1.17, 0.215, { n: 10 });
    face(p, 0.82, 0.42, { on: 'body', gap: 0.18, r: 0.085, mouth: 0.15, wide: 0.075 });
    for (const s of [-1, 1])
      p.part(s < 0 ? 'armL' : 'armR', [s * 0.38, 0.66, 0.08]).ball(c, 0.17, s * 0.46, 0.51, 0.08, {
        s: [0.42, 1.2, 0.8],
        r: [0, 0, s * 0.35],
        n: 16,
      });
  },
  crane(p, c) {
    // Folded paper: flat shaded faces, with the player's colour on the wings
    const W = '#fff8ea',
      b = p.part('body', [0, 0.36, 0]);
    b.add(facet(new THREE.OctahedronGeometry(0.3)), W, 0, 0.56, -0.02, { s: [0.82, 0.86, 1.25] })
      .add(facet(new THREE.ConeGeometry(0.17, 0.5, 4)), W, 0, 0.72, -0.42, {
        r: [-1.05, PI / 4, 0],
        s: [1, 1, 0.45],
      })
      .add(facet(new THREE.ConeGeometry(0.1, 0.34, 4)), c, 0, 0.62, -0.4, {
        r: [-1.35, PI / 4, 0],
        s: [1.2, 1, 0.4],
      });
    p.part('head', [0, 0.66, 0.14])
      .add(facet(new THREE.CylinderGeometry(0.075, 0.13, 0.42, 4)), W, 0, 0.84, 0.2, { r: [0.22, 0, 0] })
      .add(facet(new THREE.OctahedronGeometry(0.235, 0)), W, 0, 1.12, 0.24, { s: [1, 0.92, 1] })
      .add(facet(new THREE.ConeGeometry(0.07, 0.27, 4)), '#ff7a4d', 0, 1.06, 0.52, { r: [PI / 2, PI / 4, 0] })
      .add(facet(new THREE.ConeGeometry(0.07, 0.24, 4)), c, 0, 1.36, 0.16, { r: [-0.5, PI / 4, 0] });
    scarf(p.parts.head.k, c, 0.86, 0.12, 0.2);
    face(p, 1.15, 0.365, { gap: 0.095, r: 0.07, mouth: 5, cheek: false });
    for (const s of [-1, 1]) {
      p.part(s < 0 ? 'armL' : 'armR', [s * 0.18, 0.66, 0])
        .add(facet(new THREE.ConeGeometry(0.21, 0.62, 3)), c, s * 0.3, 0.42, -0.04, {
          r: [PI, 0, s * 0.34],
          s: [1, 1, 0.26],
        })
        .add(facet(new THREE.ConeGeometry(0.15, 0.44, 3)), W, s * 0.27, 0.48, 0.02, {
          r: [PI, 0, s * 0.34],
          s: [1, 1, 0.26],
        });
      p.part(s < 0 ? 'legL' : 'legR', [s * 0.1, 0.4, 0])
        .cyl('#ff7a4d', 0.02, 0.02, 0.36, s * 0.1, 0.2, 0, { n: 6 })
        .add(facet(new THREE.ConeGeometry(0.075, 0.2, 3)), '#ff7a4d', s * 0.1, 0.02, 0.07, {
          r: [PI / 2, 0, 0],
          s: [1, 1, 0.35],
        });
    }
  },
  cart(p, c) {
    const W = '#a8623c',
      b = p.part('body', [0, 0.26, 0]);
    b.rbox(W, 0.66, 0.42, 0.5, 0, 0.5, 0, { rad: 0.06 })
      .rbox('#fff0cf', 0.56, 0.32, 0.03, 0, 0.5, 0.245, { rad: 0.012 })
      .rbox(c, 0.74, 0.065, 0.58, 0, 0.73, 0, { rad: 0.025 });
    for (const s of [-1, 1])
      for (const z of [-0.21, 0.21]) b.cyl('#6b3f22', 0.018, 0.018, 0.55, s * 0.3, 1.02, z, { n: 8 });
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.118;
      b.rbox(i % 2 ? '#fff6e4' : c, 0.12, 0.05, 0.66, x, 1.32 - Math.abs(i - 3) * 0.012, 0, {
        rad: 0.018,
      }).ball(i % 2 ? '#fff6e4' : c, 0.06, x, 1.28 - Math.abs(i - 3) * 0.012, 0.33, {
        s: [1, 1, 0.4],
        n: 10,
      });
    }
    // The noodle bowl is the head: it bounces on its own
    const h = p.part('head', [0, 0.77, 0]);
    h.cyl(WHITE, 0.21, 0.12, 0.15, 0, 0.86, 0, { n: 28 })
      .torus('#d8392f', 0.205, 0.012, 0, 0.91, 0, { r: [PI / 2, 0, 0], n: 28 })
      .cyl('#e9a13c', 0.19, 0.19, 0.02, 0, 0.93, 0, { n: 24 });
    for (let i = 0; i < 7; i++)
      h.torus(
        '#ffe29a',
        0.05 + (i % 3) * 0.028,
        0.014,
        Math.sin(i * 2.1) * 0.07,
        0.945,
        Math.cos(i * 2.1) * 0.07,
        {
          r: [PI / 2 + Math.sin(i) * 0.3, 0, 0],
          n: 14,
        },
      );
    h.ball(WHITE, 0.055, -0.08, 0.955, 0.06, { s: [1, 0.5, 1], n: 12 })
      .ball('#ffb52e', 0.028, -0.08, 0.98, 0.06, { n: 10 })
      .rbox('#2f6f4a', 0.1, 0.12, 0.012, 0.1, 1.0, -0.06, { rad: 0.005, r: [0, 0.4, 0.1] });
    for (const s of [0, 1])
      h.cyl('#d8392f', 0.009, 0.013, 0.42, 0.1 + s * 0.04, 1.06, 0.03, { r: [0.35, 0, -0.75], n: 6 });
    face(p, 0.56, 0.265, { on: 'body', gap: 0.135, r: 0.08, mouth: 0.15 });
    for (const s of [-1, 1]) {
      arm(p, s, 0.36, 0.62, 0.06, '#6b3f22', { len: 0.2 });
      p.part(s < 0 ? 'legL' : 'legR', [s * 0.36, 0.22, 0])
        .torus('#3b2620', 0.18, 0.045, s * 0.36, 0.22, 0, { r: [0, PI / 2, 0], n: 28 })
        .cyl('#f0c777', 0.06, 0.06, 0.09, s * 0.36, 0.22, 0, { r: [0, 0, PI / 2], n: 14 });
      for (let i = 0; i < 6; i++)
        p.parts[s < 0 ? 'legL' : 'legR'].k.box(
          '#f0c777',
          0.024,
          0.15,
          0.024,
          s * 0.36,
          0.22 + Math.cos(i * 1.047) * 0.1,
          Math.sin(i * 1.047) * 0.1,
          {
            r: [i * 1.047, 0, 0],
          },
        );
    }
  },
};
// How each one gets about, and where the camera should look for a close-up of the face
const TRAITS = {
  kettle: { bust: [0.76, 2.5] },
  duck: { bust: [1.0, 2.25] },
  cactus: { bust: [1.02, 2.3], fixed: true },
  toast: { bust: [0.76, 2.45] },
  yeti: { bust: [1.0, 2.4] },
  snail: { bust: [0.74, 2.5] },
  turtle: { bust: [1.04, 2.2] },
  whale: { bust: [0.84, 2.6], float: true },
  crane: { bust: [1.1, 2.1], fly: true },
  cart: { bust: [0.78, 2.7], wheels: true },
};
export function makeToken(type, color) {
  const p = new Puppet();
  cast[type](p, color);
  const { root, rig } = p.build(toyMat),
    g = new THREE.Group();
  root.scale.setScalar(1.12);
  if (rig.shades) rig.shades.visible = false;
  g.add(root);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.66, 40).rotateX(-PI / 2),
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
    traits: TRAITS[type],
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
  const { body, head, armL, armR, legL, legR, eyes, shades } = rig;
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
