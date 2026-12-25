import * as THREE from 'three';
import { Kit } from './kit.js';
import { landmark } from './landmarks.js';
import {
  B0,
  B1,
  G,
  GRASS,
  Grove,
  IN,
  LAWN,
  MID,
  OUT,
  ROUTES,
  TREES,
  plate,
  ring,
  rr,
  streets,
  turf,
} from './streets.js';
import { OFFICES, Signs, WORD, letter } from './offices.js';
import { cubes, folk, hydrant, tint } from './bits.js';
// The city inside the board: streets, offices, landmarks, traffic, a tram, and one block that slowly becomes a word.
const PI = Math.PI,
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  soft = v => ((v = clamp(v)), v * v * (3 - 2 * v)),
  V3 = (x, y, z) => new THREE.Vector3(x, y, z),
  SLOT = [-2.48, -0.18, 2.12, 4.42, 6.86],
  // One row per side of the board, read from outside. Landmarks stand behind their own countries.
  PLAN = [
    ['burrow', 'brazil', 'nimbo', 'israel', 'lift'],
    ['italy', 'core', 'treasure', 'germany', 'courts'],
    ['mill', 'china', 'click', 'france', 'market'],
    ['uk', 'way', 'surprise', 'usa', 'g1'],
  ],
  ROOF = '#ffbf2b';
const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
let grain = 3;
const rnd = () => (grain = (grain * 16807) % 2147483647) / 2147483647;
// ---- vehicles, all facing +x and painted white where the owner's colour goes --------------------------------
const wheels = (k, xs, r = 0.05, w = 0.13) => {
  for (const x of xs)
    for (const z of [-w, w])
      k.cyl('#17181b', r, r, 0.045, x, r, z, { r: [PI / 2, 0, 0], n: 12 }).cyl(
        '#9ba0a5',
        r * 0.5,
        r * 0.5,
        0.05,
        x,
        r,
        z,
        { r: [PI / 2, 0, 0], n: 8 },
      );
};
const lamps = (k, x, y, w = 0.09) => {
  for (const z of [-w, w])
    k.block('#fffbe8', 0.012, 0.03, 0.05, x, y, z).block('#ff5348', 0.012, 0.03, 0.05, -x, y, z);
};
const cabin = (k, len, top, h, y, x = 0, w = 0.25, paint = '#ffffff') => {
  // A tapered glasshouse with a painted roof
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0);
  s.lineTo(len / 2, 0);
  s.lineTo(top / 2 - 0.01, h);
  s.lineTo(-top / 2 - 0.02, h);
  k.add(
    new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2),
    '#2b3b46',
    x,
    y,
    0,
  );
  k.block(paint, top, 0.018, w * 0.98, x - 0.01, y + h + 0.004, 0);
};
const CARS = {
  sedan: [
    0.6,
    k => {
      k.rbox('#ffffff', 0.58, 0.1, 0.26, 0, 0.105, 0, { rad: 0.035 });
      cabin(k, 0.36, 0.2, 0.095, 0.15, -0.02);
      wheels(k, [-0.18, 0.18]);
      lamps(k, 0.29, 0.115);
    },
  ],
  hatch: [
    0.52,
    k => {
      k.rbox('#ffffff', 0.5, 0.12, 0.26, 0, 0.115, 0, { rad: 0.04 });
      cabin(k, 0.36, 0.26, 0.1, 0.17, -0.05);
      wheels(k, [-0.15, 0.15]);
      lamps(k, 0.25, 0.125);
    },
  ],
  van: [
    0.64,
    k => {
      k.rbox('#ffffff', 0.46, 0.27, 0.28, -0.08, 0.2, 0, { rad: 0.03 }).rbox(
        '#ffffff',
        0.2,
        0.14,
        0.27,
        0.22,
        0.135,
        0,
        { rad: 0.03 },
      );
      cabin(k, 0.17, 0.05, 0.12, 0.2, 0.19, 0.25);
      wheels(k, [-0.19, 0.2]);
      lamps(k, 0.32, 0.12);
    },
  ],
  truck: [
    0.92,
    k => {
      k.block('#f6f4ee', 0.62, 0.32, 0.3, -0.13, 0.26, 0).block('#dcd9d0', 0.63, 0.02, 0.31, -0.13, 0.41, 0);
      k.rbox('#ffffff', 0.21, 0.27, 0.28, 0.33, 0.2, 0, { rad: 0.03 }).block(
        '#2b3b46',
        0.02,
        0.1,
        0.24,
        0.43,
        0.25,
        0,
      );
      for (const z of [-1, 1]) k.block('#2b3b46', 0.1, 0.09, 0.01, 0.36, 0.25, z * 0.141);
      k.block('#303338', 0.86, 0.05, 0.22, 0, 0.085, 0);
      wheels(k, [-0.33, -0.21, 0.32]);
      lamps(k, 0.44, 0.12);
    },
  ],
  bus: [
    0.98,
    k => {
      k.rbox('#ffffff', 0.96, 0.3, 0.29, 0, 0.215, 0, { rad: 0.035 })
        .block('#2b3b46', 0.88, 0.1, 0.296, 0.01, 0.255, 0)
        .block('#2b3b46', 0.97, 0.12, 0.23, 0.003, 0.25, 0);
      for (let i = 0; i < 6; i++) k.block('#ffffff', 0.016, 0.11, 0.3, -0.38 + i * 0.15, 0.255, 0);
      k.block('#e9e6dd', 0.3, 0.03, 0.18, -0.15, 0.38, 0);
      wheels(k, [-0.3, 0.3]);
      lamps(k, 0.48, 0.12);
    },
  ],
};
// A parked car
const park = (k, c) => tint(k, c, CARS[c === '#2f7f86' ? 'van' : 'hatch'][1]);
const PAINT = [
  '#d8402f',
  '#f0b429',
  '#f4f2ec',
  '#2f7f86',
  '#3568b0',
  '#2e3a41',
  '#e8742c',
  '#7a9c4a',
  '#c9ced1',
  '#8c2f39',
];
// ---- things that stand on the empty lawn before the word is built -------------------------------------------
const golf = {
  tree: (k, x, z, kind = 'round', s = 1) =>
    k.at(
      x,
      0,
      z,
      x * 7,
      q => TREES[kind](q, ['#5f8a3a', '#527c34', '#6b9440'][Math.abs((x * 10) | 0) % 3]),
      s,
    ),
  hole: (k, x, z) => {
    k.cyl('#a9d765', 0.42, 0.42, 0.012, x, 0.004, z, { n: 28, s: [1.15, 1, 0.85] }).cyl(
      '#f7f4ea',
      0.008,
      0.008,
      0.62,
      x,
      0.31,
      z,
      { n: 5 },
    );
    k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 3).rotateX(PI / 2), '#e8432f', x + 0.07, 0.55, z);
    for (let i = 0; i < 4; i++) k.block('#2a2a2e', 0.018, 0.06, 0.018, x, 0.08 + i * 0.13, z);
    k.ball('#ffffff', 0.018, x - 0.2, 0.02, z + 0.08, { n: 8 });
  },
  sand: (k, x, z, r = 0) =>
    k.cyl('#ecd7a5', 0.26, 0.29, 0.014, x, 0.006, z, { n: 18, s: [1.25, 1, 0.62], r: [0, r, 0] }),
  pond: (k, x, z) =>
    k
      .cyl('#8fbd4c', 0.45, 0.47, 0.012, x, 0.004, z, { n: 22, s: [1.1, 1, 0.78] })
      .cyl('#4fa9d6', 0.39, 0.39, 0.014, x, 0.008, z, { n: 22, s: [1.1, 1, 0.76] })
      .cyl('#8fd0ec', 0.16, 0.16, 0.016, x - 0.09, 0.009, z - 0.05, { n: 14, s: [1.3, 1, 0.5] }),
};
const putt = (k, x, z, ry) => {
  folk(k, x, z, { ry });
  k.box('#d5d9dc', 0.006, 0.16, 0.006, x + Math.sin(ry) * 0.07, 0.09, z + Math.cos(ry) * 0.07, {
    r: [-0.35, ry, 0],
  });
};
const sold = (k, x, z) => {
  k.block('#fbf7ee', 1, 0.42, 0.03, x, 0.42, z).block('#b9402c', 0.94, 0.36, 0.036, x, 0.42, z);
  for (const s of [-0.4, 0.4]) k.block('#fbf7ee', 0.035, 0.5, 0.035, x + s, 0.25, z - 0.03);
  cubes(k, 'SOLD', x, 0.29, z + 0.02, 0.052, '#fff6e4');
  k.at(x, 0, z, PI, q => cubes(q, 'SOLD', 0, 0.29, 0.02, 0.052, '#fff6e4'));
};
const LINKS = [
  k => (
    golf.tree(k, -2.9, -2.9, 'tall', 1.2),
    golf.tree(k, -2.55, -2.2, 'tall', 1.35),
    golf.tree(k, -3, -1.5, 'wide', 1.1),
    golf.sand(k, -2.45, -1.05)
  ),
  k => (
    golf.hole(k, -1.35, -2.35),
    putt(k, -1.62, -2.2, 1.3),
    folk(k, -1.05, -1.95),
    golf.tree(k, -1.5, -0.95),
    golf.tree(k, -1.05, -3.1, 'tall')
  ),
  k => (golf.sand(k, -0.15, -2.8, 0.6), golf.tree(k, -0.3, -1.7, 'wide', 1.15), golf.tree(k, 0.1, -0.85)),
  k => (golf.pond(k, 0.95, -1.9), golf.tree(k, 0.7, -3.1, 'tall', 1.2), golf.tree(k, 1.2, -0.9)),
  k => (
    golf.tree(k, 1.9, -2.7, 'tall', 1.3),
    golf.tree(k, 2.1, -2.05, 'tall', 1.15),
    golf.tree(k, 1.8, -1.2, 'round', 1.1)
  ),
  k => (
    golf.hole(k, 2.9, -1.6),
    putt(k, 2.6, -1.5, 1.3),
    golf.tree(k, 3.1, -2.9, 'wide', 1.2),
    golf.sand(k, 2.7, -2.4, 1)
  ),
  k => (
    golf.hole(k, -2.4, 2.45),
    golf.tree(k, -3.1, 0.55, 'wide', 1.2),
    golf.tree(k, -3.15, 3.1, 'tall', 1.2),
    golf.sand(k, -1.75, 1.7, 0.4)
  ),
  k => (
    golf.pond(k, -0.15, 1.35),
    sold(k, -0.1, 3.05),
    golf.tree(k, -0.9, 2.9, 'round', 1.1),
    golf.tree(k, 0.75, 2.7, 'tall', 1.25),
    golf.tree(k, 0.8, 0.6)
  ),
  k => (
    golf.hole(k, 2.3, 1.2),
    golf.sand(k, 1.7, 2.1, 0.8),
    golf.tree(k, 3.1, 3, 'wide', 1.2),
    golf.tree(k, 1.6, 3.1),
    golf.tree(k, 3.1, 0.5, 'tall', 1.2)
  ),
];
export class City {
  constructor(scene, { low, puff }) {
    Object.assign(this, { scene, low, puff });
    this.wind = { value: 0 };
    this.live = {};
    this.built = this.want = 0;
    this.speed = 0.24;
    const k = new Kit(),
      signs = new Signs();
    streets(scene, k);
    this.blocks(k, signs);
    this.furniture(k);
    this.tram(k);
    scene.add(k.build(), signs.build());
    this.word();
    this.cranes();
    this.traffic();
    this.drones();
  }
  blocks(k, signs) {
    const g = new Grove(this.low),
      W = 6.62;
    PLAN.forEach((row, side) => {
      const ry = (side * PI) / 2,
        c = Math.cos(ry),
        s = Math.sin(ry),
        // from a place in the row to a place in the world
        to = (u, w) => [u * c + w * s, -u * s + w * c];
      row.forEach((id, i) => {
        const [x, z] = to(SLOT[i], W);
        if (OFFICES[id]) {
          k.at(x, LAWN, z, ry, q => {
            q.add(plate(rr(-1.02, -1.18, 1.02, 1.12, 0.1), 0.012), '#dcd7cb', 0, 0, 0);
            const parts = OFFICES[id](q, signs, this.live, park) || [];
            for (const m of parts) {
              const h = new THREE.Group();
              h.position.set(x, LAWN, z);
              h.rotation.y = ry;
              h.add(m);
              this.scene.add(h);
            }
          });
        } else k.at(x, LAWN - 0.01, z, ry, q => landmark(q, id), 0.78);
      });
      // Trees fill whatever the buildings leave free, thickest at the back of the block
      for (let n = 0; n < (this.low ? 90 : 170); n++) {
        const u = -MID + 0.15 + rnd() * (B1 + MID - 0.3),
          w = B0 + 0.14 + rnd() ** 1.25 * (B1 - B0 - 0.28),
          front = SLOT.some(v => Math.abs(u - v) < 1.06),
          near = front && w > 5.42 && w < 7.84;
        if (near || (u > 7.6 && w > 7.6)) continue;
        const [x, z] = to(u, w),
          kind =
            front && w > 7 ? 'bush' : ['wide', 'round', 'tall', 'bush', 'round', 'bush'][(rnd() * 6) | 0];
        g.add(kind, x, z, (kind === 'bush' ? 1 : 0.82) + rnd() * 0.45);
      }
      // A hedge row between the players' lots
      for (let i = 0; i <= 9; i++) {
        const u = -11.8 + (i * 23.6) / 9,
          [x, z] = to(u, 10.2);
        if (Math.abs(u) < 11) g.add('tall', x, z, 0.72, 0.24);
        const [a, b] = to(u, 11.15);
        if (Math.abs(u) < 11) g.add('bush', a, b, 1.1, 0.24);
      }
    });
    // Street trees on the pavement around the middle block
    for (let s = 0; s < 4; s++)
      for (let i = 0; i < 5; i++) {
        const a = (s * PI) / 2,
          u = -2.8 + i * 1.4,
          w = B0 - 0.1;
        g.add('round', u * Math.cos(a) + w * Math.sin(a), -u * Math.sin(a) + w * Math.cos(a), 0.62, G + 0.05);
      }
    g.build(this.scene, this.wind);
  }
  furniture(k) {
    const post = (x, z, ry) =>
      k.at(x, G + 0.05, z, ry, q =>
        q
          .block('#6d747b', 0.022, 0.72, 0.022, 0, 0.36, 0)
          .block('#6d747b', 0.022, 0.022, 0.26, 0, 0.72, 0.11)
          .block('#fff1c9', 0.05, 0.02, 0.1, 0, 0.71, 0.21, 0, 1.1),
      );
    for (let s = 0; s < 4; s++) {
      const a = (s * PI) / 2,
        c = Math.cos(a),
        n = Math.sin(a),
        to = (u, w) => [u * c + w * n, -u * n + w * c];
      for (let i = 0; i < 6; i++) {
        const u = -7.4 + i * 2.9;
        if (Math.abs(u + IN) > 0.9) post(...to(u, B1 + 0.1), a);
        post(...to(u - 1, OUT + 0.72), a + PI);
      }
      k.at(...to3(to(-1.8, B1 + 0.13)), a, q => hydrant(q, 0, 0));
      k.at(...to3(to(5.7, B1 + 0.13)), a, q => hydrant(q, 0, 0));
      // benches, bins and a traffic light at each crossing
      for (const u of [-1.33, 3.27]) {
        const [x, z] = to(u, 7.95);
        k.at(x, LAWN, z, a, q => {
          q.block('#a5713f', 0.34, 0.018, 0.1, 0, 0.09, 0).block(
            '#a5713f',
            0.34,
            0.07,
            0.015,
            0,
            0.15,
            -0.05,
          );
          for (const e of [-0.13, 0.13]) q.block('#6d747b', 0.02, 0.09, 0.09, e, 0.045, 0);
          q.cyl('#4f7f4a', 0.03, 0.026, 0.1, 0.26, 0.05, 0, { n: 8 });
        });
      }
      for (const [u, w, r] of [
        [-IN - 0.78, B1 + 0.1, 0],
        [-IN + 0.78, B0 - 0.1, PI],
      ]) {
        const [x, z] = to(u, w);
        k.at(x, G + 0.05, z, a + r, q => {
          q.block('#2f3338', 0.025, 0.56, 0.025, 0, 0.28, 0).block('#22262a', 0.06, 0.17, 0.06, 0, 0.6, 0);
          ['#ff5a48', '#ffc531', '#54d169'].forEach((e, i) =>
            q.block(e, 0.032, 0.032, 0.01, 0, 0.655 - i * 0.052, 0.032, 0, i === 2 ? 1.3 : 0.5),
          );
        });
      }
    }
  }
  // The railway runs on a viaduct above the inner road
  tram(k) {
    const r = (this.rail = ring(IN, 1.15)),
      Y = (this.railY = G + 0.86),
      n = Math.round(r.len / 0.16),
      o = {},
      e = {};
    for (let i = 0; i < n; i++) {
      r.at((i / n) * r.len, o);
      r.at(((i + 1) / n) * r.len, e);
      const x = (o.x + e.x) / 2,
        z = (o.z + e.z) / 2,
        l = Math.hypot(e.x - o.x, e.z - o.z) + 0.02,
        ry = Math.atan2(o.z - e.z, e.x - o.x);
      k.block('#e4e0d6', l, 0.07, 0.3, x, Y - 0.05, z, ry).block(
        '#5b5a5e',
        l,
        0.01,
        0.24,
        x,
        Y - 0.012,
        z,
        ry,
      );
      k.at(x, Y, z, ry, q => {
        for (const s of [-1, 1])
          q.block('#f1eee6', l, 0.055, 0.022, 0, 0, s * 0.15).block(
            '#9da2a6',
            l,
            0.014,
            0.014,
            0,
            0.002,
            s * 0.06,
          );
        q.block('#3f3d40', 0.04, 0.008, 0.18, 0, -0.004, 0);
      });
      if (i % 9 === 0)
        k.block('#d3cec3', 0.12, Y - G - 0.08, 0.12, x, (Y + G - 0.08) / 2, z, ry).block(
          '#d3cec3',
          0.16,
          0.06,
          0.3,
          x,
          Y - 0.11,
          z,
          ry,
        );
    }
    const make = (c, nose) => {
      const q = new Kit();
      q.rbox('#fbf9f4', 0.6, 0.2, 0.2, 0, 0.14, 0, { rad: 0.04 })
        .block(c, 0.606, 0.055, 0.206, 0, 0.085, 0)
        .block('#26343d', 0.52, 0.075, 0.207, 0, 0.165, 0);
      for (let i = 0; i < 4; i++) q.block('#fbf9f4', 0.02, 0.08, 0.21, -0.2 + i * 0.133, 0.165, 0);
      q.block('#dfe3e4', 0.36, 0.02, 0.13, 0, 0.247, 0)
        .block('#8b9196', 0.12, 0.02, 0.09, 0.08, 0.262, 0)
        .block('#33373b', 0.5, 0.04, 0.12, 0, 0.022, 0);
      if (nose)
        q.block('#26343d', 0.02, 0.085, 0.15, nose * 0.297, 0.165, 0)
          .block('#fff6d8', 0.012, 0.022, 0.03, nose * 0.304, 0.09, 0.06, 0, 1.4)
          .block('#fff6d8', 0.012, 0.022, 0.03, nose * 0.304, 0.09, -0.06, 0, 1.4);
      const g = q.build();
      this.scene.add(g);
      return g;
    };
    const freight = n => {
      const q = new Kit();
      q.block('#d9912e', 0.6, 0.03, 0.19, 0, 0.05, 0).block('#33373b', 0.5, 0.03, 0.12, 0, 0.02, 0);
      for (let i = 0; i < 4; i++) {
        const u = -0.22 + i * 0.147;
        if (n === 2)
          q.block(['#e8432f', '#3f8fd0', '#f0b429', '#4e9a52'][i], 0.125, 0.13, 0.15, u, 0.13, 0)
            .block('#fff3d0', 0.02, 0.134, 0.154, u, 0.13, 0)
            .block('#fff3d0', 0.129, 0.134, 0.02, u, 0.13, 0);
        else {
          q.block('#25292e', 0.11, 0.24, 0.16, u, 0.185, 0);
          for (let j = 0; j < 4; j++)
            for (const s of [-1, 1])
              q.block(
                ['#5cf0a0', '#5cb8f2'][(i + j) % 2],
                0.05,
                0.01,
                0.004,
                u,
                0.1 + j * 0.05,
                s * 0.082,
                0,
                1.25,
              );
        }
        q.block('#d9912e', 0.012, 0.26, 0.18, u + 0.0735, 0.17, 0);
      }
      const g = q.build();
      this.scene.add(g);
      return g;
    };
    this.trains = (this.low ? ['#d8402f'] : ['#d8402f', '#2f6fb8']).map((c, i) => ({
      d: (i * r.len) / 2,
      v: 1.15,
      cars: [1, 0, 0, i ? 0 : -1].map((j, n) => (i && n ? freight(n) : make(c, j))),
    }));
  }
  // Nine lots. Each is a piece of golf course first, then a building site, then a letter.
  word() {
    const lawn = new THREE.Mesh(
      new THREE.ShapeGeometry(outlineOf(rr(-MID, -MID, MID, MID, 0.45))).rotateX(-PI / 2),
      turf('#83b548', 0.9),
    );
    lawn.position.y = LAWN;
    lawn.receiveShadow = true;
    this.scene.add(lawn);
    this.lots = WORD.map((w, i) => {
      const L = letter(w, i),
        links = new Kit(),
        lot = new THREE.Group(),
        [x0, z0, x1, z1] = L.box,
        cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2;
      LINKS[i](links);
      const green = links.build(leaf);
      green.position.y = LAWN;
      // The paving grows from the middle of the lot
      const p = new Kit();
      p.add(
        plate(rr(x0 - cx - 0.1, z0 - cz - 0.2, x1 - cx + 0.1, z1 - cz + 0.2, 0.04), 0.012),
        '#77757a',
        0,
        0,
        0,
      );
      const pave = p.build();
      pave.position.set(cx, LAWN, cz);
      const roofMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: ROOF, roughness: 0.55 }),
        top = new THREE.Group(),
        lid = L.top.build(roofMat);
      lid.position.z = -z1;
      top.add(lid);
      top.position.z = z1;
      L.base.position.y = LAWN + 0.012;
      lot.add(green, pave, L.base, L.body, L.crew, L.frame, top);
      this.scene.add(lot);
      return { ...L, green, pave, top, q: -1, cx, cz };
    });
    // Site fence in panels, taken down when the last roof is on
    const f = new Kit();
    for (let s = 0; s < 4; s++)
      f.at(0, 0, 0, (s * PI) / 2, q => {
        for (let i = 0; i < 12; i++) {
          const u = (i - 5.5) * 0.56;
          q.block(i % 3 === 2 ? '#e6dcc4' : '#2f5f76', 0.54, 0.17, 0.02, u, 0.085, MID - 0.05);
          if (i % 3 !== 2)
            for (const e of [-0.15, 0, 0.15]) q.block('#e9f1f2', 0.08, 0.018, 0.004, u + e, 0.1, MID - 0.037);
          q.block('#4c4640', 0.018, 0.2, 0.03, u - 0.28, 0.1, MID - 0.055);
        }
      });
    this.fence = f.build();
    this.fence.position.y = LAWN;
    this.scene.add(this.fence);
    // Golf carts, and two diggers for later
    this.carts = [
      [-2.35, 1.35, 0.75, 0.42],
      [2.35, 2.45, 0.6, 0.35],
    ].map(([x, z, a, b], i) => {
      const q = new Kit();
      q.rbox('#fdfcf8', 0.32, 0.08, 0.2, 0, 0.09, 0, { rad: 0.02 })
        .block('#c9b48a', 0.09, 0.09, 0.18, -0.06, 0.16, 0)
        .block('#fdfcf8', 0.3, 0.02, 0.22, -0.02, 0.36, 0);
      for (const u of [-0.14, 0.11])
        for (const v of [-0.09, 0.09]) q.block('#50555a', 0.012, 0.22, 0.012, u, 0.24, v);
      wheels(q, [-0.1, 0.11], 0.04, 0.095);
      const m = q.build();
      this.scene.add(m);
      return { m, x, z, a, b, p: i * 2, lot: i ? 8 : 6 };
    });
    this.diggers = [
      [-2.08, 2.2, 0.6],
      [1.6, 2.55, -0.7],
    ].map(([x, z, r]) => {
      const g = new THREE.Group(),
        base = new Kit(),
        cab = new Kit(),
        arm = new Kit(),
        c = '#f2a51c';
      for (const s of [-1, 1]) base.rbox('#2a2b2e', 0.4, 0.09, 0.09, 0, 0.05, s * 0.12, { rad: 0.04 });
      base.block('#3d3f43', 0.22, 0.05, 0.18, 0, 0.1, 0);
      cab
        .rbox(c, 0.34, 0.12, 0.26, -0.03, 0.19, 0, { rad: 0.02 })
        .rbox(c, 0.15, 0.17, 0.12, 0.06, 0.32, 0.065, { rad: 0.015 })
        .block('#26343d', 0.155, 0.1, 0.09, 0.062, 0.335, 0.065)
        .block('#26343d', 0.1, 0.1, 0.125, 0.06, 0.335, 0.065);
      arm
        .box(c, 0.34, 0.05, 0.05, 0.14, 0.1, 0, { r: [0, 0, 0.65] })
        .box(c, 0.28, 0.042, 0.042, 0.36, 0.1, 0, { r: [0, 0, -0.95] })
        .rbox('#55585c', 0.1, 0.09, 0.12, 0.44, -0.04, 0, { rad: 0.015 });
      const t = cab.build(),
        a = arm.build();
      a.position.set(0.1, 0.2, -0.05);
      t.add(a);
      g.add(base.build(), t);
      g.position.set(x, LAWN + 0.012, z);
      g.rotation.y = r;
      this.scene.add(g);
      return { g, t, a, p: x };
    });
  }
  cranes() {
    const Y = '#f3a712',
      mast = (k, h) => {
        const n = Math.round(h / 0.22),
          s = h / n,
          w = 0.085;
        for (const x of [-w, w]) for (const z of [-w, w]) k.block(Y, 0.02, h, 0.02, x, h / 2, z);
        for (let i = 0; i < n; i++)
          for (let f = 0; f < 4; f++)
            k.at(0, i * s, 0, (f * PI) / 2, q =>
              q
                .block(Y, w * 2, 0.012, 0.012, 0, 0, w)
                .box(Y, 0.011, Math.hypot(s, w * 2), 0.011, 0, s / 2, w, {
                  r: [0, 0, (i % 2 ? 1 : -1) * Math.atan2(w * 2, s)],
                }),
            );
        k.block('#a7a59f', 0.44, 0.07, 0.44, 0, 0.035, 0);
      };
    this.crane = [
      [-2.08, 1.15, 3.15, 2.7, 0.5],
      [3.05, 2.35, 2.75, 2.5, 3.4],
    ].map(([x, z, h, reach, a]) => {
      const m = new Kit(),
        j = new Kit(),
        n = Math.round(reach / 0.2);
      mast(m, h);
      // Jib, counterweight, cab and tie bars
      for (const [y, v] of [
        [0, -0.06],
        [0, 0.06],
        [0.12, 0],
      ])
        j.block(Y, reach, 0.016, 0.016, reach / 2, y, v);
      for (let i = 0; i < n; i++)
        for (const s of [-1, 1])
          j.box(Y, 0.01, 0.17, 0.01, (i + 0.5) * 0.2, 0.06, s * 0.03, {
            r: [s * 0.46, 0, (i % 2 ? 1 : -1) * 0.75],
          });
      j.block(Y, 0.8, 0.03, 0.12, -0.4, 0, 0)
        .block('#8d8f92', 0.2, 0.22, 0.16, -0.72, -0.04, 0)
        .block(Y, 0.03, 0.5, 0.03, 0, 0.25, 0);
      j.rbox('#fbf6ea', 0.15, 0.16, 0.13, 0.1, -0.1, 0.09, { rad: 0.02 }).block(
        '#26343d',
        0.155,
        0.07,
        0.11,
        0.1,
        -0.08,
        0.09,
      );
      for (const [e, l] of [
        [reach * 0.72, 1],
        [-0.7, -1],
      ])
        j.box('#5b5046', Math.hypot(e, 0.4), 0.008, 0.008, e / 2, 0.3, 0, {
          r: [0, 0, -l * Math.atan2(0.4, Math.abs(e))],
        });
      const jib = j.build(),
        g = m.build(),
        hook = new THREE.Group(),
        c = new Kit(),
        b = new Kit();
      c.block('#3a3733', 0.007, 1, 0.007, 0, -0.5, 0);
      b.block('#c46f35', 0.5, 0.06, 0.09, 0, -0.1, 0)
        .block('#d98a4a', 0.5, 0.015, 0.09, 0, -0.065, 0)
        .block('#3a3733', 0.03, 0.05, 0.03, 0, -0.02, 0);
      const cable = c.build(),
        load = b.build();
      hook.add(cable, load);
      jib.add(hook);
      jib.position.y = h;
      g.add(jib);
      g.position.set(x, LAWN, z);
      this.scene.add(g);
      return { g, jib, hook, cable, load, reach, a, h };
    });
  }
  traffic() {
    const n = this.low ? 16 : 30,
      kinds = ['sedan', 'hatch', 'van', 'sedan', 'truck', 'hatch', 'bus', 'sedan', 'van', 'hatch'],
      by = {};
    this.cars = Array.from({ length: n }, (_, i) => {
      const kind = kinds[i % kinds.length],
        path = ROUTES[[0, 1, 2, 4, 1, 5, 0, 3, 4, 5][i % 10]];
      (by[kind] ??= []).push(i);
      return {
        kind,
        path,
        d: (((i * 0.618) % 1) + 0.02) * path.len,
        len: CARS[kind][0],
        top: 0.95 + rnd() * 0.45,
        v: 1,
        x: 0,
        z: 0,
        hx: 1,
        hz: 0,
        wait: 0,
      };
    });
    this.fleet = Object.entries(by).map(([kind, ids]) => {
      const k = new Kit();
      CARS[kind][1](k);
      const src = k.build(
          new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }),
        ).children[0],
        m = new THREE.InstancedMesh(src.geometry, src.material, ids.length);
      ids.forEach((id, j) =>
        m.setColorAt(j, new THREE.Color(kind === 'bus' ? '#e0452f' : PAINT[(id * 7) % PAINT.length])),
      );
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.scene.add(m);
      return { m, ids };
    });
  }
  drones() {
    this.air = Array.from({ length: this.low ? 2 : 4 }, (_, i) => {
      const k = new Kit();
      k.rbox('#2d3238', 0.14, 0.04, 0.09, 0, 0, 0, { rad: 0.015 })
        .block('#d3995a', 0.11, 0.08, 0.09, 0, -0.07, 0)
        .block('#f0d9ae', 0.03, 0.082, 0.092, 0, -0.07, 0);
      for (const a of [0.785, 2.356]) k.block('#2d3238', 0.34, 0.012, 0.014, 0, 0.01, 0, a);
      const g = k.build();
      g.userData.blades = [0, 1, 2, 3].map(j => {
        const b = new THREE.Mesh(
          (this.blade ??= new THREE.BoxGeometry(0.15, 0.004, 0.012)),
          (this.bladeM ??= new THREE.MeshBasicMaterial({ color: '#d5dadd' })),
        );
        b.position.set(Math.cos(j * 1.571 + 0.785) * 0.17, 0.03, Math.sin(j * 1.571 + 0.785) * 0.17);
        g.add(b);
        return b;
      });
      this.scene.add(g);
      return { g, p: i * 1.7, from: this.stop(), to: this.stop(), t: i * 0.25 };
    });
  }
  stop() {
    const a = rnd() * 6.283,
      r = 3 + rnd() * 4.5;
    return V3(Math.sin(a) * r, 2.5 + rnd() * 1.1, Math.cos(a) * r);
  }
  // How much of the word is standing, from 0 to 1. `now` skips the building work.
  grow(p, now, speed = 0.24) {
    this.want = clamp(p) * 9;
    this.speed = speed;
    if (now) this.built = this.want;
  }
  // Moves what stands on the lawn out of the way of the dice
  clear(on, now) {
    this.away = on;
    if (now) this.lots.forEach(l => (l.hide = +on));
  }
  launch() {
    this.fly ??= 0;
  }
  tick(t, dt) {
    this.wind.value = t;
    this.building(t, dt);
    if (this.live.fan) this.live.fan.rotation.y = -t * 1.6;
    if (this.live.pointer) this.live.pointer.rotation.y = t * 0.8;
    const L = this.live;
    L.turbines?.forEach((m, i) => (m.rotation.z = t * (1.5 - i * 0.3)));
    if (L.arm) L.arm.rotation.z = -0.55 + Math.sin(t * 3.2) * 0.38;
    for (const q of ['surprise', 'treasure'])
      if (L[q]) L[q].position.y = 0.665 + Math.max(0, Math.sin(t * 1.4 + (q === 'treasure'))) ** 8 * 0.12;
    if (L.ball) {
      // Back and forth over the net, with a bounce on each side
      const u = (t * 0.62) % 2,
        s = u < 1 ? u : 2 - u,
        b = u % 1;
      L.ball.position.set(
        -0.6 + s * 1.2,
        0.05 + Math.abs(Math.sin(b * PI * 1.5)) * (b < 0.667 ? 0.3 : 0.14),
        -0.4 - s * 0.24,
      );
    }
    if (this.live.cloud) this.live.cloud.position.y = 1.5 + Math.sin(t * 0.9) * 0.05;
    const o = (this._o ??= {}),
      e = (this._e ??= {});
    for (const T of this.trains) {
      T.d += T.v * dt;
      T.cars.forEach((c, i) => {
        const d = T.d - i * 0.64;
        this.rail.at(d - 0.2, o);
        this.rail.at(d + 0.2, e);
        c.position.set((o.x + e.x) / 2, this.railY, (o.z + e.z) / 2);
        c.rotation.y = Math.atan2(o.z - e.z, e.x - o.x);
      });
    }
    this.drive(dt);
    for (const a of this.air) {
      a.t += (dt * 0.75) / Math.max(1, a.from.distanceTo(a.to));
      if (a.t > 1.25) Object.assign(a, { from: a.to, to: this.stop(), t: 0 });
      a.g.position.lerpVectors(a.from, a.to, soft(a.t));
      a.g.position.y += Math.sin(t * 1.7 + a.p) * 0.05;
      a.g.rotation.set(
        Math.sin(t * 1.3 + a.p) * 0.06,
        Math.atan2(a.from.z - a.to.z, a.to.x - a.from.x),
        a.t < 1 ? -0.12 * Math.sin(clamp(a.t) * PI) : 0,
      );
      a.g.userData.blades.forEach((b, i) => (b.rotation.y = t * (38 + i)));
    }
    this.rocket(t, dt);
  }
  building(t, dt) {
    const step = this.speed * dt * (Math.abs(this.want - this.built) > 3 ? 4 : 1),
      was = this.built;
    this.built += clamp(this.want - this.built, -step * 6, step);
    const busy = this.want - this.built > 0.001;
    this.lots.forEach((l, i) => {
      const q = clamp(this.built - i),
        hide = (l.hide =
          (l.hide ?? 0) + clamp((this.away || q > 0.001 ? 1 : 0) - (l.hide ?? 0), -dt * 2.2, dt * 3.2));
      if (q === l.q && hide === l.seen) return;
      l.q = q;
      l.seen = hide;
      const g = 1 - soft(hide);
      l.green.visible = g > 0.01;
      l.green.scale.set(1, g, 1);
      const pv = soft(q / 0.08);
      l.pave.visible = pv > 0;
      l.pave.scale.set(pv || 0.01, 1, pv || 0.01);
      const up = soft((q - 0.08) / 0.78) * l.H;
      l.body.visible = up > 0.001;
      l.body.position.y = LAWN + 0.012 - l.H + up;
      l.base.visible = q > 0.02 && q < 0.9;
      l.base.scale.y = Math.max(0.01, soft((q - 0.02) / 0.05));
      l.crew.visible = up > 0.02 && q < 0.97;
      l.crew.position.y = LAWN + 0.024 + up;
      // The steel climbs first and sinks into the last floor
      const s = clamp((q - 0.04) / 0.12) * clamp((0.9 - q) / 0.1);
      l.frame.visible = s > 0.01;
      l.frame.position.y = LAWN + up;
      l.frame.scale.y = Math.max(0.01, s);
      const r = soft((q - 0.88) / 0.12);
      l.top.visible = r > 0;
      l.top.position.y = LAWN + 0.012 + l.H;
      l.top.scale.z = Math.max(0.001, r);
      if (was < i + 0.99 && this.built >= i + 0.99 && this.speed < 1)
        this.puff?.(V3(l.cx, LAWN + l.H, l.cz), 6, 0.8);
    });
    const site = clamp(this.built / 0.4) * clamp((9 - this.built) / 0.2),
      dig = soft(site) * (this.away ? 0 : 1);
    this.dig = (this.dig ?? 0) + clamp(dig - (this.dig ?? 0), -dt * 3, dt * 2);
    this.diggers.forEach(d => {
      d.g.visible = this.dig > 0.01;
      d.g.scale.setScalar(Math.max(0.01, this.dig));
      d.t.rotation.y = Math.sin(t * 0.45 + d.p) * 0.9;
      d.a.rotation.z = Math.sin(t * 0.9 + d.p) * 0.22;
    });
    const f = clamp((9 - this.built) * 4);
    this.fence.visible = f > 0.01;
    this.fence.scale.y = Math.max(0.01, f);
    this.carts.forEach(c => {
      const s = 1 - soft(this.lots[c.lot].hide),
        a = t * 0.35 + c.p;
      c.m.visible = s > 0.01;
      c.m.scale.setScalar(Math.max(0.01, s));
      c.m.position.set(c.x + Math.cos(a) * c.a, LAWN, c.z + Math.sin(a) * c.b);
      c.m.rotation.y = Math.atan2(-Math.cos(a) * c.b, -Math.sin(a) * c.a);
    });
    this.crane.forEach((c, i) => {
      // Swing, stop, lower, lift. The work goes faster while a letter is rising.
      c.s = (c.s ?? 1) + clamp((this.away ? 0 : 1) - (c.s ?? 1), -dt * 2.4, dt * 1.6);
      c.g.visible = c.s > 0.01;
      c.g.scale.setScalar(Math.max(0.01, soft(c.s)));
      c.p = (c.p ?? i * 3) + dt * (busy ? 1.7 : 0.6);
      c.jib.rotation.y = c.a + Math.sin(c.p * 0.31) * 1.25;
      const u = 0.62 + Math.sin(c.p * 0.23 + 1) * 0.28,
        l = 0.75 + Math.sin(c.p * 0.5) * 0.4;
      c.hook.position.x = c.reach * u;
      c.cable.scale.y = l;
      c.load.position.y = -l;
      c.load.rotation.y = Math.sin(c.p * 0.4) * 0.8;
    });
  }
  drive(dt) {
    const o = (this._p ??= {}),
      m = (this._m ??= new THREE.Object3D());
    for (const c of this.cars) {
      // Slow down for whoever is right in front. After a while, creep on so a junction can never jam.
      let go = c.top;
      if (c.wait < 2)
        for (const q of this.cars) {
          if (q === c) continue;
          const dx = q.x - c.x,
            dz = q.z - c.z,
            f = dx * c.hx + dz * c.hz;
          if (
            f <= 0 ||
            f > 1.5 ||
            Math.abs(dx * c.hz - dz * c.hx) > (Math.abs(q.hx * c.hx + q.hz * c.hz) < 0.8 ? 0.42 : 0.24)
          )
            continue;
          const gap = f - (c.len + q.len) / 2;
          go = Math.min(go, gap < 0.14 ? 0 : gap * 2.2);
        }
      c.wait = go < 0.05 ? c.wait + dt : c.wait > 2 && c.wait < 3 ? c.wait + dt : 0;
      c.v += clamp(go - c.v, -dt * 5, dt * 1.4);
      c.d += Math.max(0, c.v) * dt;
      c.path.at(c.d - c.len * 0.3, o);
      const x = o.x,
        z = o.z;
      c.path.at(c.d + c.len * 0.3, o);
      const l = Math.hypot(o.x - x, o.z - z) || 1;
      c.hx = (o.x - x) / l;
      c.hz = (o.z - z) / l;
      c.x = (x + o.x) / 2;
      c.z = (z + o.z) / 2;
    }
    for (const { m: mesh, ids } of this.fleet) {
      ids.forEach((id, j) => {
        const c = this.cars[id];
        m.position.set(c.x, G + 0.004, c.z);
        m.rotation.y = Math.atan2(-c.hz, c.hx);
        m.updateMatrix();
        mesh.setMatrixAt(j, m.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  // Now and then the rocket goes up, and a little later it lands on the same spot
  rocket(t, dt) {
    const R = this.live.rocket;
    if (!R) return;
    this.next ??= t + 14;
    if (t > this.next) {
      this.next = t + 46;
      this.fly = 0;
    }
    if (this.fly == null) return;
    const f = (this.fly += dt),
      up = f - 1.1,
      down = 11.5 - f;
    let y = 0;
    if (up > 0 && f < 5) y = up * up * 1.5;
    else if (f >= 5) y = down > 0 ? down * down * 0.62 : 0;
    R.fire.visible = f < 5 || (down > -0.1 && y < 14);
    R.ship.visible = !(f > 5 && f < 6.4);
    R.ship.position.y = 0.035 + y;
    R.fire.scale.set(
      1 + Math.sin(t * 60) * 0.12,
      clamp(f / 1.1, 0.15) * (1 + Math.sin(t * 47) * 0.14),
      1 + Math.cos(t * 53) * 0.12,
    );
    if (y < 1.6 && R.fire.visible && f - (this.smoke ?? -1) > 0.16) {
      this.smoke = f;
      this.puff?.(R.ship.getWorldPosition(V3()).setY(LAWN + 0.05), 4, 0.75);
    }
    if (f > 12) {
      this.fly = null;
      this.smoke = -1;
      R.fire.visible = false;
    }
  }
}
const to3 = ([x, z]) => [x, G + 0.05, z];
const outlineOf = pts => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
export { GRASS };
