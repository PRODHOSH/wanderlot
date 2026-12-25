import * as THREE from 'three';
import { Kit } from './kit.js';
import { plate, rr } from './streets.js';
import { box as present } from './props.js';
import {
  awning,
  bikes,
  cafe,
  clutter,
  cone,
  cooler,
  crates,
  folk,
  hedge,
  parasol,
  pergola,
  planter,
  solar,
  timber,
} from './bits.js';
// Buildings that follow any outline, the nine letters in the middle of the board, and the tech offices.
const PI = Math.PI;
let dust = 11;
const rnd = () => (dust = (dust * 16807) % 2147483647) / 2147483647;
const GLASS = ['#3f5f6b', '#4b6d78', '#587c86', '#365460'];
// Walls along an outline. `ribbon` runs bands of glass between pale floors, otherwise windows are punched into the wall.
export function walls(k, loops, o) {
  const {
      H,
      floors,
      wall = '#d8d3c8',
      glass = '#3f5f6b',
      ribbon = true,
      step = 0.15,
      y = 0,
      bars = '#c9c4b9',
    } = o,
    fh = H / floors;
  k.add(plate(loops[0], H, loops.slice(1)), ribbon ? glass : wall, 0, y, 0);
  loops.forEach(L =>
    L.forEach(([x0, z0], i) => {
      const [x1, z1] = L[(i + 1) % L.length],
        len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.004) return;
      const ry = Math.atan2(z0 - z1, x1 - x0),
        mx = (x0 + x1) / 2,
        mz = (z0 + z1) / 2,
        n = Math.max(1, Math.round(len / step)),
        cell = len / n;
      if (ribbon)
        for (let f = 0; f < floors; f++)
          k.block(wall, len + 0.026, fh * 0.4, 0.036, mx, y + f * fh + fh * 0.2, mz, ry);
      k.block(wall, len + 0.03, fh * 0.2, 0.044, mx, y + H - fh * 0.1, mz, ry);
      if (len < step * 0.55 && i % 2) return;
      for (let c = 0; c < n; c++) {
        const u = (c + 0.5) / n,
          x = x0 + (x1 - x0) * u,
          z = z0 + (z1 - z0) * u;
        if (ribbon) {
          k.block(
            bars,
            0.012,
            H * 0.98,
            0.026,
            x0 + ((x1 - x0) * c) / n,
            y + H / 2,
            z0 + ((z1 - z0) * c) / n,
            ry,
          );
          if (len > step)
            for (let f = 0; f < floors; f++)
              if (rnd() > 0.72)
                k.block(
                  ['#7fa3ab', '#93b5b8', '#2f4a56', '#d9c98f'][(rnd() * 4) | 0],
                  cell * 0.86,
                  fh * 0.52,
                  0.01,
                  x,
                  y + (f + 0.66) * fh,
                  z,
                  ry,
                );
        } else
          for (let f = 0; f < floors; f++)
            k.block(GLASS[(rnd() * 4) | 0], cell * 0.52, fh * 0.56, 0.016, x, y + (f + 0.5) * fh, z, ry);
      }
    }),
  );
  return k;
}
const rect = (w, d, x = 0, z = 0) => rr(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0);
// A roof with a raised edge
export function roof(k, loops, y, c = '#cfcac0', edge = '#e9e5dc') {
  k.add(plate(loops[0], 0.02, loops.slice(1)), c, 0, y, 0);
  loops.forEach(L =>
    L.forEach(([x0, z0], i) => {
      const [x1, z1] = L[(i + 1) % L.length],
        len = Math.hypot(x1 - x0, z1 - z0);
      if (len > 0.004)
        k.block(
          edge,
          len + 0.03,
          0.06,
          0.032,
          (x0 + x1) / 2,
          y + 0.03,
          (z0 + z1) / 2,
          Math.atan2(z0 - z1, x1 - x0),
        );
    }),
  );
}
const block = (k, w, d, H, floors, o = {}) => {
  const { x = 0, z = 0, y = 0, r = 0, top, edge } = o,
    L = [r ? rr(x - w / 2, z - d / 2, x + w / 2, z + d / 2, r, 6) : rect(w, d, x, z)];
  walls(k, L, { H, floors, ...o, y });
  roof(k, L, y + H, top, edge);
};
// ---- lettering -----------------------------------------------------------------------------------------------
// Every sign is a cell on one picture, so all of them together cost one draw
const SIGNS = {
  burrow: {
    t: 'byteburrow',
    w: 1.7,
    h: 0.38,
    bg: '#1f2a2c',
    ink: '#f3ede2',
    font: '600 PX "Fredoka Variable", sans-serif',
    mark: 'burrow',
  },
  lift: {
    t: 'ROCKETS',
    w: 1.25,
    h: 0.26,
    bg: '#f4f5f6',
    ink: '#14202e',
    font: '800 PX "Onest Variable", sans-serif',
    gap: 0.12,
  },
  nimbo: {
    t: 'puffstack',
    w: 1.3,
    h: 0.36,
    bg: '#ffffff',
    ink: '#2f7fc4',
    font: '600 PX "Fredoka Variable", sans-serif',
    mark: 'cloud',
  },
  core: {
    t: 'SANDCHIP',
    w: 1.5,
    h: 0.32,
    bg: '#5b3fd0',
    ink: '#ffffff',
    font: '800 PX "Onest Variable", sans-serif',
    gap: 0.05,
  },
  mill: {
    t: 'hmm labs',
    w: 1.4,
    h: 0.34,
    bg: '#f7f5ef',
    ink: '#1b1c1f',
    font: '600 PX "Fredoka Variable", sans-serif',
    mark: 'mill',
  },
  click: {
    t: 'CLICKSY',
    w: 1.35,
    h: 0.34,
    bg: '#f5f4f0',
    ink: '#141416',
    font: '800 PX "Onest Variable", sans-serif',
    gap: 0.05,
    mark: 'arrow',
  },
  way: {
    t: 'leftright',
    w: 1.55,
    h: 0.36,
    bg: '#ffffff',
    ink: '#0f6e74',
    font: '600 PX "Fredoka Variable", sans-serif',
    mark: 'pin',
  },
  g1: {
    t: 'hi',
    w: 0.95,
    h: 0.95,
    bg: '#2f5fd0',
    ink: '#ffffff',
    font: '600 PX "Fredoka Variable", sans-serif',
    k: 0.62,
  },
  toys: {
    t: 'SURPRISE',
    w: 1.4,
    h: 0.28,
    bg: '#e8432f',
    ink: '#fff6e0',
    font: '600 PX "Fredoka Variable", sans-serif',
    gap: 0.05,
  },
  gold: {
    t: 'TREASURE',
    w: 1.4,
    h: 0.28,
    bg: '#1f5fa8',
    ink: '#ffd34f',
    font: '600 PX "Fredoka Variable", sans-serif',
    gap: 0.05,
  },
  park: {
    t: 'P',
    w: 0.3,
    h: 0.3,
    bg: '#2467b8',
    ink: '#ffffff',
    font: '800 PX "Onest Variable", sans-serif',
    k: 0.8,
  },
};
export class Signs {
  constructor() {
    this.c = document.createElement('canvas');
    this.c.width = 1536;
    this.c.height = 1024;
    this.map = new THREE.CanvasTexture(this.c);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.p = [];
    this.n = [];
    this.uv = [];
    let x = 0,
      y = 0,
      row = 0;
    this.cell = {};
    for (const id in SIGNS) {
      const { w, h } = SIGNS[id],
        W = Math.round(w * 400),
        H = Math.round(h * 400);
      if (x + W > 1536) ((x = 0), (y += row + 4), (row = 0));
      this.cell[id] = [x, y, W, H];
      x += W + 4;
      row = Math.max(row, H);
    }
    this.draw();
    document.fonts?.ready.then(() => this.draw());
  }
  draw() {
    const x = this.c.getContext('2d');
    for (const id in SIGNS) {
      const s = SIGNS[id],
        [a, b, W, H] = this.cell[id];
      x.save();
      x.beginPath();
      x.rect(a, b, W, H);
      x.clip();
      x.fillStyle = s.bg;
      x.fillRect(a, b, W, H);
      const px = H * (s.k ?? 0.62);
      x.font = s.font.replace('PX', `${px}px`);
      x.textBaseline = 'middle';
      const gap = (s.gap || 0) * px,
        ch = s.gap || Array.isArray(s.ink) ? [...s.t] : [s.t],
        mw = s.mark ? H * 0.72 : 0;
      let w = ch.reduce((n, c) => n + x.measureText(c).width + gap, -gap) + mw;
      const fit = Math.min(1, (W * 0.88) / w);
      x.translate(a + W / 2, b + H / 2 + px * 0.05);
      x.scale(fit, 1);
      x.translate(-w / 2, 0);
      if (s.mark) {
        const r = H * 0.25;
        x.save();
        x.translate(r * 1.1, -px * 0.05);
        x.fillStyle = { burrow: '#ff8a5c', cloud: '#5cb8f2', mill: '#ff6f61', arrow: s.ink, pin: '#ff6b4a' }[
          s.mark
        ];
        x.beginPath();
        if (s.mark === 'burrow') {
          x.arc(0, 0, r, 0, 6.3);
          x.moveTo(r * 0.52, r * 0.28);
          x.arc(0, r * 0.28, r * 0.52, 0, PI, true);
          x.lineTo(-r * 0.52, r * 0.7);
          x.lineTo(r * 0.52, r * 0.7);
        }
        if (s.mark === 'cloud')
          for (const [i, j, q] of [
            [-0.55, 0.25, 0.45],
            [0.05, -0.1, 0.62],
            [0.6, 0.28, 0.42],
          ])
            (x.moveTo(i * r + q * r, j * r), x.arc(i * r, j * r, q * r, 0, 6.3));
        if (s.mark === 'mill')
          for (let i = 0; i < 6; i++)
            (x.moveTo(0, 0),
              x.ellipse(
                Math.cos((i * PI) / 3) * r * 0.6,
                Math.sin((i * PI) / 3) * r * 0.6,
                r * 0.42,
                r * 0.2,
                (i * PI) / 3,
                0,
                6.3,
              ));
        if (s.mark === 'arrow')
          [
            [-0.6, -1],
            [0.75, 0.25],
            [0.12, 0.35],
            [0.45, 1],
            [0.1, 1.1],
            [-0.2, 0.48],
            [-0.6, 0.85],
          ].forEach(([i, j]) => x.lineTo(i * r, j * r));
        if (s.mark === 'pin') {
          x.arc(0, -r * 0.25, r * 0.7, 0.45, PI - 0.45, true);
          x.lineTo(0, r * 1.05);
        }
        x.fill('evenodd');
        if (s.mark === 'pin') {
          x.fillStyle = s.bg;
          x.beginPath();
          x.arc(0, -r * 0.25, r * 0.28, 0, 6.3);
          x.fill();
        }
        x.restore();
      }
      let u = mw;
      ch.forEach((c, i) => {
        x.fillStyle = Array.isArray(s.ink) ? s.ink[i] : s.ink;
        x.fillText(c, u, 0);
        u += x.measureText(c).width + gap;
      });
      x.restore();
    }
    this.map.needsUpdate = true;
  }
  // A board with the sign on its front, centred on x, y, z
  put(k, id, x, y, z, { ry = 0, s = 1, back = '#dedad0', deep = 0.05, legs = 0, both = true } = {}) {
    const { w, h } = SIGNS[id],
      W = w * s,
      H = h * s,
      [a, b, cw, ch] = this.cell[id],
      M = k.stack.at(-1),
      v = new THREE.Vector3(),
      nrm = new THREE.Matrix3().getNormalMatrix(M),
      face = r => {
        const c = Math.cos(r),
          q = Math.sin(r),
          pt = (i, j) => {
            const lx = i * W,
              lz = deep / 2 + 0.004;
            v.set(x + lx * c + lz * q, y + j * H, z - lx * q + lz * c).applyMatrix4(M);
            this.p.push(v.x, v.y, v.z);
            v.set(q, 0, c).applyMatrix3(nrm).normalize();
            this.n.push(v.x, v.y, v.z);
            this.uv.push((a + (i + 0.5) * cw) / 1536, 1 - (b + (0.5 - j) * ch) / 1024);
          };
        for (const [i, j] of [
          [-0.5, -0.5],
          [0.5, -0.5],
          [0.5, 0.5],
          [-0.5, -0.5],
          [0.5, 0.5],
          [-0.5, 0.5],
        ])
          pt(i, j);
      };
    k.block(back, W + 0.04, H + 0.04, deep, x, y, z, ry);
    face(ry);
    if (both) face(ry + PI);
    if (legs)
      for (const e of [-0.36, 0.36])
        k.block(
          '#5a5d61',
          0.03,
          legs,
          0.03,
          x + Math.cos(ry) * W * e,
          y - H / 2 - legs / 2,
          z - Math.sin(ry) * W * e,
        );
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.6 }));
    m.receiveShadow = true;
    return m;
  }
}
// ---- the offices ---------------------------------------------------------------------------------------------
// Each stands on a lot about 2.1 wide and 2.4 deep with its front to +z. `live` collects the parts that move,
// and `car` draws a parked car in a colour.
const door = (k, x, z, w = 0.34, c = '#2f3a40') => {
  k.block(c, w + 0.05, 0.25, 0.02, x, 0.125, z).block('#ffe9bd', w, 0.2, 0.012, x, 0.11, z + 0.008, 0, 1.08);
  k.block(c, 0.014, 0.2, 0.016, x, 0.11, z + 0.01).block('#c9c4b9', w + 0.16, 0.02, 0.14, x, 0.01, z + 0.08);
};
const railing = (k, x0, z0, x1, z1, y, c = '#e9ecee') => {
  const len = Math.hypot(x1 - x0, z1 - z0),
    ry = Math.atan2(z0 - z1, x1 - x0),
    n = Math.max(1, Math.round(len / 0.12));
  k.block(c, len, 0.012, 0.012, (x0 + x1) / 2, y + 0.1, (z0 + z1) / 2, ry).block(
    c,
    len,
    0.008,
    0.008,
    (x0 + x1) / 2,
    y + 0.055,
    (z0 + z1) / 2,
    ry,
  );
  for (let i = 0; i <= n; i++)
    k.block(c, 0.01, 0.1, 0.01, x0 + ((x1 - x0) * i) / n, y + 0.05, z0 + ((z1 - z0) * i) / n);
};
const pool = (k, x, y, z, w, d) => {
  k.rbox('#f4f1e8', w + 0.12, 0.03, d + 0.12, x, y + 0.012, z, { rad: 0.012 })
    .block('#45b5dc', w, 0.012, d, x, y + 0.026, z)
    .block('#8fdcf0', w * 0.5, 0.003, d * 0.16, x - w * 0.1, y + 0.034, z - d * 0.15);
  k.block('#e9f7fb', w * 0.9, 0.003, 0.012, x, y + 0.034, z + d * 0.1);
};
const lounger = (k, x, y, z, c, ry = 0) =>
  k.at(x, y, z, ry, q =>
    q
      .block('#fbf7ee', 0.08, 0.012, 0.13, 0, 0.035, 0.02)
      .box('#fbf7ee', 0.08, 0.012, 0.09, 0, 0.058, -0.075, { r: [0.7, 0, 0] })
      .block(c, 0.05, 0.004, 0.13, 0, 0.044, 0.02),
  );
export const OFFICES = {
  // Tools for coders: a keyboard and a mug on the roof, and a busy terrace
  burrow(k, S) {
    block(k, 1.8, 1.45, 0.66, 3, {
      z: -0.36,
      wall: '#eee7da',
      bars: '#cfc6b5',
      glass: '#4a5554',
      top: '#d8d0c1',
      edge: '#f7f2e8',
    });
    block(k, 0.86, 0.72, 0.32, 1, {
      x: -0.38,
      z: -0.62,
      y: 0.68,
      wall: '#2f8f86',
      bars: '#226d66',
      glass: '#2c4644',
      top: '#3fa79c',
      edge: '#2f8f86',
    });
    for (let i = 0; i < 9; i++) k.block('#b98a56', 0.03, 0.2, 0.02, -0.82 + i * 0.055, 0.12, 0.372);
    S.put(k, 'burrow', 0, 0.9, 0.36, { back: '#ff8a5c', legs: 0.05 });
    k.rbox('#fbf6ec', 0.8, 0.05, 0.36, 0.42, 0.72, -0.02, { rad: 0.02 });
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 10; i++)
        k.block(
          j === 3 && i > 7 ? '#ff8a5c' : (i * 7 + j * 3) % 11 ? '#e3dbcc' : '#3fa79c',
          0.06,
          0.026,
          0.062,
          0.08 + i * 0.075,
          0.755,
          -0.135 + j * 0.077,
        );
    k.cyl('#ff8a5c', 0.12, 0.105, 0.2, 0.62, 0.78, -0.62, { n: 18 })
      .cyl('#4a2d1d', 0.1, 0.1, 0.01, 0.62, 0.878, -0.62, { n: 18 })
      .torus('#ff8a5c', 0.06, 0.018, 0.755, 0.78, -0.62, { n: 14 });
    k.cyl('#f4f1e8', 0.17, 0.17, 0.012, 0.62, 0.69, -0.62, { n: 20 });
    cooler(k, 0.18, 0.68, -0.85, 0.85);
    solar(k, -0.38, 1.0, -0.62, 3, 2);
    door(k, 0.1, 0.372);
    awning(k, '#ff8a5c', 0.6, 0.1, 0.32, 0.38);
    [
      ['#ff8a5c', -0.66, 0.72],
      ['#f0b429', 0.62, 0.66],
      ['#2f8f86', 0.82, 0.95],
    ].forEach(([c, x, z], i) => cafe(k, x, z, c, 2 + (i % 2)));
    planter(k, -0.25, 0.95, 0.4);
    bikes(k, 0.25, 0.95, 4);
    folk(k, 0.1, 0.68, { ry: 0 });
  },
  // Rockets: hangar, tanks, launch tower and the ship itself
  lift(k, S, live) {
    k.add(plate(rr(-1.02, -1.18, 1.02, 1.12, 0.1), 0.014), '#8f8d8c', 0, 0, 0);
    block(k, 0.82, 1.62, 0.66, 3, {
      x: -0.58,
      z: -0.3,
      wall: '#f1f2f3',
      bars: '#d5d8da',
      glass: '#3b4a56',
      top: '#dfe1e2',
      edge: '#ffffff',
    });
    k.block('#26313b', 0.54, 0.46, 0.02, -0.58, 0.24, 0.515).block(
      '#dfe3e6',
      0.54,
      0.13,
      0.03,
      -0.58,
      0.42,
      0.52,
    );
    for (let i = 0; i < 5; i++) k.block('#f2c230', 0.05, 0.006, 0.18, -0.8 + i * 0.11, 0.018, 0.66, 0.6);
    S.put(k, 'lift', -0.4, 0.88, 0.42, { legs: 0.12 });
    solar(k, -0.58, 0.67, -0.55, 3, 3);
    cooler(k, -0.75, 0.67, 0.12, 0.8);
    const px = 0.42,
      pz = -0.42;
    k.cyl('#77777a', 0.48, 0.52, 0.03, px, 0.02, pz, { n: 28 }).torus('#f2c230', 0.4, 0.012, px, 0.036, pz, {
      r: [PI / 2, 0, 0],
      n: 32,
    });
    for (let i = 0; i < 12; i++)
      k.block(
        '#f2c230',
        0.05,
        0.004,
        0.014,
        px + Math.sin(i * 0.524) * 0.46,
        0.038,
        pz + Math.cos(i * 0.524) * 0.46,
        i * 0.524,
      );
    for (let i = 0; i < 4; i++)
      k.block(
        '#3b3d41',
        0.05,
        0.05,
        0.05,
        px + Math.sin(i * 1.571 + 0.785) * 0.12,
        0.05,
        pz + Math.cos(i * 1.571 + 0.785) * 0.12,
      );
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      k.block('#434b54', 0.025, 2, 0.025, px + 0.36 + a * 0.07, 1, pz + b * 0.07);
    for (let i = 0; i < 10; i++) {
      k.block('#5d6771', 0.17, 0.018, 0.17, px + 0.36, 0.1 + i * 0.2, pz);
      for (const s of [-1, 1])
        k.box('#5d6771', 0.012, 0.24, 0.012, px + 0.36, 0.2 + i * 0.19, pz + s * 0.07, {
          r: [0, 0, (i % 2 ? 1 : -1) * 0.6],
        });
    }
    k.block('#434b54', 0.24, 0.03, 0.05, px + 0.2, 1.38, pz)
      .block('#434b54', 0.24, 0.03, 0.05, px + 0.2, 0.85, pz)
      .block('#e04a30', 0.02, 0.24, 0.02, px + 0.36, 2.1, pz);
    for (const [x, z] of [
      [0.82, 0.5],
      [0.52, 0.56],
      [0.82, 0.8],
    ])
      k.cyl('#eef0f1', 0.12, 0.12, 0.34, x, 0.19, z, { n: 16 })
        .ball('#eef0f1', 0.12, x, 0.36, z, { s: [1, 0.5, 1], n: 14 })
        .cyl('#3f86c4', 0.122, 0.122, 0.04, x, 0.26, z, { n: 16 });
    k.box('#b9bfc4', 0.02, 0.02, 0.9, 0.67, 0.06, 0.12).box('#b9bfc4', 0.3, 0.02, 0.02, 0.67, 0.06, 0.5);
    crates(k, -0.05, 0.86);
    // A forklift
    k.at(-0.42, 0.014, 0.85, 0.5, q => {
      q.rbox('#ff7a1f', 0.2, 0.09, 0.13, 0, 0.08, 0, { rad: 0.02 })
        .block('#2b2f33', 0.02, 0.24, 0.1, 0.11, 0.13, 0)
        .block('#2b2f33', 0.11, 0.01, 0.02, 0.17, 0.03, 0.03)
        .block('#2b2f33', 0.11, 0.01, 0.02, 0.17, 0.03, -0.03)
        .block('#ff7a1f', 0.13, 0.012, 0.13, -0.01, 0.25, 0);
      for (const [a, b] of [
        [-0.06, 0.05],
        [0.05, 0.05],
        [-0.06, -0.05],
        [0.05, -0.05],
      ])
        q.block('#2b2f33', 0.01, 0.13, 0.01, a, 0.18, b).cyl(
          '#1b1c1f',
          0.03,
          0.03,
          0.02,
          a * 1.2,
          0.03,
          b * 1.3,
          { r: [PI / 2, 0, 0], n: 10 },
        );
    });
    [
      [0.12, 0.45],
      [0.25, 0.75],
      [-0.72, 0.95],
      [-0.1, 0.1],
    ].forEach(([x, z]) => folk(k, x, z, { site: true }));
    [
      [-0.05, 0.2],
      [-0.05, 0.32],
      [0.2, 0.2],
    ].forEach(([x, z]) => cone(k, x, z));
    const r = new Kit();
    r.cyl('#f1f3f4', 0.105, 0.105, 1.1, 0, 0.62, 0, { n: 22 })
      .cyl('#1f262d', 0.107, 0.107, 0.05, 0, 0.98, 0, { n: 22 })
      .cyl('#1f262d', 0.107, 0.107, 0.07, 0, 0.14, 0, { n: 22 })
      .cyl('#e8432f', 0.107, 0.107, 0.09, 0, 1.14, 0, { n: 22 });
    r.add(new THREE.SphereGeometry(0.105, 22, 12, 0, 6.284, 0, PI / 2), '#e8432f', 0, 1.2, 0, {
      s: [1, 2.6, 1],
    });
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      r.block('#e8432f', 0.014, 0.26, 0.14, Math.sin(a) * 0.15, 0.2, Math.cos(a) * 0.15, a).cyl(
        '#4b535b',
        0.024,
        0.036,
        0.06,
        Math.sin(a + 0.785) * 0.055,
        0.05,
        Math.cos(a + 0.785) * 0.055,
        { n: 10 },
      );
    }
    r.ball('#9fd6ea', 0.035, 0, 1.02, 0.09, { n: 12 });
    const ship = r.build(),
      f = new Kit();
    f.add(new THREE.ConeGeometry(0.085, 0.75, 14).rotateX(PI), '#ffb340', 0, -0.36, 0, { glow: 2.4 }).add(
      new THREE.ConeGeometry(0.05, 0.42, 12).rotateX(PI),
      '#fff3c9',
      0,
      -0.2,
      0,
      { glow: 3 },
    );
    const fire = f.build();
    fire.visible = false;
    ship.add(fire);
    ship.position.set(px, 0.035, pz);
    live.rocket = { ship, fire };
    return [ship];
  },
  // Cloud hosting: racks in the yard, wind turbines and a cloud tied to the roof
  nimbo(k, S, live) {
    block(k, 1.75, 1.3, 0.86, 4, {
      z: -0.42,
      r: 0.24,
      wall: '#f4f3ef',
      bars: '#d9dcdc',
      glass: '#4f7284',
      top: '#dcdad3',
      edge: '#ffffff',
    });
    k.add(plate(rr(-0.9, -1.09, 0.9, 0.25, 0.26, 6), 0.05), '#5cb8f2', 0, 0.2, 0);
    S.put(k, 'nimbo', 0, 1.08, 0.12, { legs: 0.06 });
    solar(k, -0.42, 0.87, -0.78, 3, 2);
    cooler(k, 0.5, 0.88, -0.85);
    clutter(k, 0.35, 0.88, -0.4);
    door(k, -0.35, 0.232, 0.3);
    // Server racks behind a fence
    k.add(plate(rr(0.02, 0.38, 0.98, 1.05, 0.05), 0.012), '#a9a7a2', 0, 0, 0);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 5; i++) {
        const x = 0.18 + i * 0.16,
          z = 0.55 + j * 0.3;
        k.block('#25292e', 0.12, 0.26, 0.17, x, 0.14, z);
        for (let n = 0; n < 4; n++)
          k.block(
            ['#5cf0a0', '#5cb8f2', '#ffc531'][(i + n + j) % 3],
            0.05,
            0.01,
            0.004,
            x - 0.01,
            0.07 + n * 0.055,
            z + 0.087,
            0,
            1.25,
          );
      }
    railing(k, 0.04, 1.04, 0.96, 1.04, 0, '#8c9298');
    railing(k, 0.96, 0.4, 0.96, 1.04, 0, '#8c9298');
    hedge(k, -0.6, 0.98, 0.7);
    cafe(k, -0.72, 0.62, '#5cb8f2', 3);
    folk(k, -0.25, 0.7);
    folk(k, 0.1, 0.3, { site: true });
    const c = new Kit();
    c.ball('#ffffff', 0.25, -0.05, 0.12, 0, { n: 16 })
      .ball('#eef6fb', 0.18, -0.3, 0.06, 0.02, { n: 14 })
      .ball('#eef6fb', 0.2, 0.24, 0.07, 0, { n: 14 })
      .ball('#ffffff', 0.13, 0.42, 0, 0.02, { n: 12 })
      .ball('#dcebf4', 0.16, 0.08, 0.02, 0.12, { n: 12 })
      .rbox('#dcebf4', 0.88, 0.14, 0.28, 0.02, -0.05, 0, { rad: 0.06 });
    for (const [x, z] of [
      [-0.2, 0],
      [0.22, 0],
    ])
      c.block('#7b8288', 0.006, 0.5, 0.006, x, -0.32, z);
    const g = c.build();
    g.position.set(0.05, 1.5, -0.55);
    live.cloud = g;
    // Turbines
    const T = [];
    live.turbines = [];
    for (const [x, z, h] of [
      [-0.88, -1.02, 1.5],
      [0.9, -1.0, 1.25],
    ]) {
      k.cyl('#f4f5f5', 0.018, 0.03, h, x, h / 2, z, { n: 10 }).block(
        '#f4f5f5',
        0.05,
        0.045,
        0.1,
        x,
        h,
        z + 0.02,
      );
      const b = new Kit();
      for (let i = 0; i < 3; i++)
        b.box('#f4f5f5', 0.035, 0.4, 0.01, -Math.sin(i * 2.094) * 0.2, Math.cos(i * 2.094) * 0.2, 0, {
          r: [0, 0, i * 2.094],
        });
      b.ball('#d8402f', 0.028, 0, 0, 0.01, { n: 10 });
      const m = b.build();
      m.position.set(x, h, z + 0.08);
      live.turbines.push(m);
      T.push(m);
    }
    return [g, ...T];
  },
  // Chips: the roof is one, with a fan that turns, and a loading yard in front
  core(k, S, live, car) {
    block(k, 1.94, 1.6, 0.7, 3, {
      z: -0.38,
      wall: '#eceae4',
      bars: '#d2cfc6',
      glass: '#3f5a68',
      top: '#28584a',
      edge: '#f7f5ef',
    });
    k.block('#26282d', 1.42, 0.05, 1.24, 0, 0.74, -0.38);
    for (const s of [-1, 1])
      for (let i = 0; i < 11; i++) {
        k.block('#e2a94a', 0.075, 0.022, 0.11, (i - 5) * 0.125, 0.73, -0.38 + s * 0.69);
        if (i < 10) k.block('#e2a94a', 0.13, 0.022, 0.075, s * 0.84, 0.73, -0.38 + (i - 4.5) * 0.12);
      }
    k.cyl('#15171b', 0.55, 0.55, 0.03, 0, 0.78, -0.38, { n: 40 }).torus(
      '#565c66',
      0.55,
      0.028,
      0,
      0.795,
      -0.38,
      { r: [PI / 2, 0, 0], n: 44 },
    );
    for (const [x, z] of [
      [-0.6, -0.9],
      [0.6, -0.9],
      [-0.6, 0.14],
      [0.6, 0.14],
    ])
      k.block('#4d5360', 0.13, 0.03, 0.13, x, 0.78, z).block('#7b5cf0', 0.07, 0.034, 0.07, x, 0.782, z);
    S.put(k, 'core', -0.12, 0.52, 0.46, { back: '#4630a8' });
    k.block('#7b5cf0', 1.97, 0.045, 0.03, 0, 0.27, 0.44);
    door(k, -0.55, 0.422, 0.3);
    for (const x of [0.25, 0.62])
      k.block('#33383d', 0.28, 0.22, 0.02, x, 0.12, 0.424)
        .block('#cfd3d4', 0.28, 0.07, 0.026, x, 0.2, 0.425)
        .block('#f2c230', 0.3, 0.02, 0.05, x, 0.012, 0.44);
    k.add(plate(rr(-0.02, 0.46, 0.99, 1.08, 0.04), 0.012), '#6d6b6b', 0, 0, 0);
    // Containers, a pallet of chips and a car
    [
      ['#d8402f', 0.75, 0.62, 0],
      ['#2f7f86', 0.75, 0.62, 0.17],
      ['#f0b429', 0.75, 0.82, 0],
    ].forEach(([c, x, z, y]) => {
      k.block(c, 0.4, 0.165, 0.17, x, 0.095 + y, z);
      for (let i = 0; i < 8; i++) k.block(c, 0.012, 0.15, 0.18, x - 0.17 + i * 0.048, 0.095 + y, z);
    });
    k.at(0.22, 0.012, 0.85, 1.571, q => car(q, '#3568b0'));
    folk(k, 0.42, 0.62, { site: true });
    folk(k, 0.1, 0.6, { site: true });
    planter(k, -0.72, 0.98, 0.42);
    planter(k, -0.25, 0.98, 0.3);
    bikes(k, -0.82, 0.68, 3);
    folk(k, -0.5, 0.75);
    const f = new Kit();
    for (let i = 0; i < 9; i++)
      f.at(0, 0, 0, (i / 9) * 6.283, q =>
        q.add(new THREE.CylinderGeometry(0.18, 0.07, 0.025, 6), '#b1b8bf', 0, 0, 0.3, {
          r: [0.32, 0, 0],
          s: [0.55, 1, 1.35],
        }),
      );
    f.cyl('#ff6fb1', 0.125, 0.125, 0.06, 0, 0.02, 0, { n: 22, glow: 1.02 });
    const fan = f.build();
    fan.position.set(0, 0.825, -0.38);
    live.fan = fan;
    return [fan];
  },
  // Thinking machines: white terraces, a roof garden and a friendly robot
  mill(k, S, live) {
    block(k, 1.9, 0.92, 1.0, 5, {
      z: -0.7,
      wall: '#f4f2ec',
      bars: '#dcd9d0',
      glass: '#5a7580',
      top: '#e2dfd5',
      edge: '#ffffff',
    });
    block(k, 0.95, 1.0, 0.6, 3, {
      x: -0.48,
      z: 0.12,
      wall: '#f4f2ec',
      bars: '#dcd9d0',
      glass: '#5a7580',
      top: '#86ad45',
      edge: '#ffffff',
    });
    S.put(k, 'mill', -0.2, 1.2, -0.3, { legs: 0.05 });
    pergola(k, -0.6, 0.62, 0.15, 0.5, 0.6);
    folk(k, -0.55, 0.1, { y: 0.62 });
    planter(k, -0.18, 0.45, 0.3, 0.09, 0.62);
    solar(k, -0.55, 1.01, -0.85, 3, 2);
    cooler(k, 0.05, 1.02, -0.95);
    door(k, 0.4, -0.232, 0.3);
    k.add(plate(rr(0.05, -0.2, 0.98, 1.05, 0.06), 0.012), '#dfcfae', 0, 0, 0);
    [
      ['#ff6f61', 0.28, 0.12],
      ['#f0b429', 0.72, 0.3],
      ['#3f8fd0', 0.3, 0.6],
      ['#ff6f61', 0.76, 0.8],
    ].forEach(([c, x, z], i) => cafe(k, x, z, c, 2 + (i % 3)));
    for (let i = 0; i < 7; i++) folk(k, 0.12 + rnd() * 0.8, 0.9 + rnd() * 0.14);
    hedge(k, -0.5, 0.98, 0.8);
    folk(k, -0.3, 0.8);
    // The robot on the roof, waving
    const b = '#f0e4cd',
      q = new Kit();
    q.rbox(b, 0.34, 0.34, 0.26, 0, 0.26, 0, { rad: 0.1 })
      .rbox(b, 0.38, 0.28, 0.3, 0, 0.56, 0, { rad: 0.12 })
      .rbox('#26343d', 0.28, 0.15, 0.03, 0, 0.57, 0.14, { rad: 0.012 });
    for (const s of [-1, 1])
      q.ball('#7ff0e0', 0.024, s * 0.065, 0.58, 0.156, { n: 10, glow: 1.3 }).cyl(
        b,
        0.055,
        0.065,
        0.14,
        s * 0.085,
        0.07,
        0,
        { n: 12 },
      );
    q.box('#7ff0e0', 0.05, 0.01, 0.004, 0, 0.535, 0.158, { glow: 1.2 })
      .cyl('#8c9298', 0.008, 0.008, 0.1, 0, 0.74, 0, { n: 6 })
      .ball('#ff6f61', 0.03, 0, 0.8, 0, { n: 10 });
    q.rbox(b, 0.09, 0.24, 0.1, -0.21, 0.26, 0, { rad: 0.04 }).rbox(
      '#ff6f61',
      0.12,
      0.08,
      0.01,
      0,
      0.28,
      0.13,
      { rad: 0.004 },
    );
    const bot = q.build(),
      a = new Kit();
    a.rbox(b, 0.09, 0.26, 0.1, 0, 0.12, 0, { rad: 0.04 });
    const arm = a.build();
    arm.position.set(0.2, 0.36, 0);
    bot.add(arm);
    bot.position.set(0.58, 1.02, -0.66);
    live.arm = arm;
    return [bot];
  },
  // Design tools: dark steps with planted ledges, a pool and a slowly turning pointer
  click(k, S, live) {
    block(k, 1.88, 1.5, 0.58, 3, {
      z: -0.4,
      wall: '#55606a',
      bars: '#3a434c',
      glass: '#7ba0ab',
      top: '#6a747d',
      edge: '#7b858e',
    });
    block(k, 1.15, 1.02, 0.66, 3, {
      x: 0.32,
      z: -0.58,
      y: 0.6,
      wall: '#55606a',
      bars: '#3a434c',
      glass: '#7ba0ab',
      top: '#6a747d',
      edge: '#7b858e',
    });
    for (let i = 0; i < 8; i++) hedgeOn(k, -0.78 + i * 0.22, 0.62, 0.26);
    S.put(k, 'click', 0.28, 1.48, -0.12, { legs: 0.06 });
    cooler(k, 0.6, 1.28, -0.85);
    clutter(k, 0.15, 1.28, -0.8);
    pool(k, 0.48, 0.6, 0.1, 0.62, 0.2);
    lounger(k, -0.02, 0.6, 0.12, '#ff6f61');
    lounger(k, -0.14, 0.6, 0.12, '#f0b429');
    parasol(k, 0.03, -0.02, '#f0b429', 0.6);
    folk(k, 0.4, 0.3, { y: 0.6, ry: 3 });
    door(k, 0, 0.352, 0.36, '#2f363d');
    awning(k, '#f0b429', 0.5, -0.55, 0.3, 0.36);
    cafe(k, -0.6, 0.68, '#f0b429', 3);
    planter(k, 0.4, 0.95, 0.5);
    bikes(k, 0.72, 0.68, 4);
    folk(k, 0.1, 0.75);
    folk(k, -0.15, 0.95);
    const s = new THREE.Shape();
    [
      [0, 0],
      [0, 0.5],
      [0.37, 0.14],
      [0.195, 0.14],
      [0.28, -0.06],
      [0.195, -0.1],
      [0.105, 0.105],
    ].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
    const c = new Kit();
    c.add(
      new THREE.ExtrudeGeometry(s, {
        depth: 0.08,
        bevelSize: 0.016,
        bevelThickness: 0.014,
        bevelSegments: 2,
      }).translate(-0.15, 0, -0.04),
      '#ffffff',
      0,
      0.1,
      0,
    );
    const g = c.build();
    g.position.set(-0.58, 0.62, -0.55);
    live.pointer = g;
    return [g];
  },
  // Maps: a town plan covers the roof, with a pin standing in it
  way(k, S) {
    const L = [rr(-0.98, -1.12, 0.98, 0.42, [0.35, 0.35, 0.55, 0.55], 8)];
    walls(k, L, { H: 0.7, floors: 3, wall: '#f6f6f3', bars: '#d9dddd', glass: '#4f93a0' });
    roof(k, L, 0.7, '#eadfbf', '#ffffff');
    [
      ['#8fbf5a', 0.6, 0.5, -0.5, -0.7],
      ['#58b7d6', 0.4, 0.34, 0.6, -0.9],
      ['#f2c25e', 0.42, 0.36, 0.5, -0.15],
      ['#8fbf5a', 0.36, 0.4, -0.55, 0],
    ].forEach(([c, w, d, x, z]) => k.block(c, w, 0.008, d, x, 0.726, z));
    for (const x of [-0.12, 0.26]) k.block('#ffffff', 0.05, 0.01, 1.42, x, 0.727, -0.35);
    for (const z of [-0.32, -0.62]) k.block('#ffffff', 1.8, 0.01, 0.05, 0, 0.727, z);
    ['#ff6b4a', '#0f8a8f', '#f2b632', '#6a55c9'].forEach((c, i) => {
      for (const s of [-1, 1]) k.block(c, 0.05, 0.7, 0.09, s * 0.99, 0.35, -0.72 + i * 0.2);
    });
    S.put(k, 'way', 0, 0.97, 0.32, { legs: 0.07 });
    k.ball('#ff6b4a', 0.2, 0.26, 1.28, -0.62, { n: 20 })
      .add(new THREE.ConeGeometry(0.155, 0.4, 20).rotateX(PI), '#ff6b4a', 0.26, 1.0, -0.62)
      .ball('#ffffff', 0.085, 0.26, 1.3, -0.47, { n: 14 });
    for (let i = 0; i < 6; i++)
      k.block('#ff6b4a', 0.06, 0.012, 0.03, -0.62 + i * 0.13, 0.735, -0.32 - (i > 3 ? (i - 3) * 0.08 : 0));
    k.cyl('#0f8a8f', 0.05, 0.05, 0.06, -0.68, 0.76, -0.32, { n: 14 });
    door(k, 0, 0.432, 0.4);
    awning(k, '#0f8a8f', 0.42, -0.6, 0.27, 0.43);
    awning(k, '#ff6b4a', 0.42, 0.6, 0.27, 0.43);
    cafe(k, -0.72, 0.78, '#0f8a8f', 3);
    cafe(k, 0.7, 0.75, '#ff6b4a', 2);
    planter(k, 0, 0.98, 0.6);
    folk(k, -0.2, 0.68);
    folk(k, 0.25, 0.74);
    bikes(k, 0.72, 1.02, 4);
  },
  // Where things get started: a garage full of small robots
  g1(k, S, live, car) {
    const c = '#f3ead9';
    k.add(plate(rr(-1, 0.3, 1, 1.1, 0.06), 0.014), '#6d6b6b', 0, 0, 0);
    for (const [x, z, w] of [
      [-0.52, 0, 0.94],
      [0.52, -0.12, 1],
    ]) {
      k.block(c, w, 0.44, 1.3, x, 0.22, z - 0.38);
      const s = new THREE.Shape();
      s.moveTo(-w / 2 - 0.05, 0);
      s.lineTo(w / 2 + 0.05, 0);
      s.lineTo(0, 0.28);
      k.add(new THREE.ExtrudeGeometry(s, { depth: 1.42, bevelEnabled: false }), '#5c6672', x, 0.44, z - 1.1);
      for (let i = 0; i < 9; i++)
        for (const e of [-1, 1])
          k.box('#7a8593', w * 0.58, 0.014, 0.02, x + e * w * 0.27, 0.592, z - 1.02 + i * 0.16, {
            r: [0, 0, -e * Math.atan2(0.28, w / 2 + 0.05)],
          });
      k.block('#2b2f35', w * 0.64, 0.33, 0.02, x, 0.165, z + 0.275).block(
        '#d9d4c8',
        w * 0.64,
        0.1,
        0.03,
        x,
        0.3,
        z + 0.28,
      );
      for (let i = 0; i < 3; i++) k.block('#bdb8ac', w * 0.64, 0.006, 0.034, x, 0.265 + i * 0.03, z + 0.28);
      for (const e of [-1, 1]) k.block('#2f5fd0', 0.05, 0.44, 0.04, x + e * w * 0.37, 0.22, z + 0.28);
      k.block('#2f5fd0', w * 0.8, 0.04, 0.04, x, 0.42, z + 0.28)
        .cyl('#8b9095', 0.04, 0.05, 0.12, x + 0.2, 0.66, z - 0.6, { n: 10 })
        .cyl('#5b5f63', 0.055, 0.055, 0.02, x + 0.2, 0.73, z - 0.6, { n: 10 });
      for (const zz of [-0.7, -0.35, 0])
        for (const e of [-1, 1]) k.block('#4a5f6b', 0.012, 0.14, 0.18, x + (e * w) / 2, 0.26, z + zz - 0.1);
    }
    S.put(k, 'g1', -0.02, 1.02, -0.02, { back: '#234aa8', legs: 0.1, both: true });
    [
      [-0.62, 0.52, 0.2],
      [-0.4, 0.78, 0.15],
      [0.45, 0.46, 0.17],
      [0.66, 0.72, 0.14],
    ].forEach(([x, z, h], i) =>
      k.at(x, 0.014, z, i * 0.7 - 0.8, q =>
        q
          .rbox(['#ff7a1f', '#2f5fd0', '#f0b429', '#ff7a1f'][i], 0.15, h, 0.14, 0, h / 2 + 0.02, 0, {
            rad: 0.02,
          })
          .block('#22262b', 0.11, 0.05, 0.01, 0, h * 0.7, 0.072)
          .block('#bff1ff', 0.02, 0.02, 0.012, -0.025, h * 0.7, 0.074, 0, 1.2)
          .block('#bff1ff', 0.02, 0.02, 0.012, 0.025, h * 0.7, 0.074, 0, 1.2)
          .cyl('#1b1c1f', 0.02, 0.02, 0.16, 0, 0.02, 0.04, { r: [0, 0, PI / 2], n: 8 })
          .cyl('#1b1c1f', 0.02, 0.02, 0.16, 0, 0.02, -0.04, { r: [0, 0, PI / 2], n: 8 }),
      ),
    );
    k.at(0.05, 0.014, 0.86, 0.25, q => car(q, '#f0b429'));
    crates(k, -0.85, 0.9);
    folk(k, -0.15, 0.56);
    folk(k, 0.86, 0.9);
    folk(k, 0.25, 0.62, { up: true });
  },
  // The two card decks live here: a toy shop with a present on the roof and a bank with a chest
  surprise: (k, S, live) => shop(k, S, live, 'surprise', 'toys', '#e8432f', '#ffd34f'),
  treasure: (k, S, live) => shop(k, S, live, 'treasure', 'gold', '#1f5fa8', '#ffd34f'),
  // Tennis, a swimming pool and a snack bar
  courts(k, S, live) {
    k.add(plate(rr(-1.0, -1.15, 1.0, 0.12, 0.05), 0.012), '#2f7d6d', 0, 0, 0);
    k.block('#3f79b8', 1.56, 0.006, 0.86, 0, 0.014, -0.52);
    const w = '#f7f7f2';
    for (const z of [-0.95, -0.09, -0.84, -0.2]) k.block(w, 1.56, 0.004, 0.014, 0, 0.019, z);
    for (const x of [-0.78, 0.78, -0.42, 0.42])
      k.block(w, 0.014, 0.004, Math.abs(x) > 0.5 ? 0.86 : 0.64, x, 0.019, -0.52);
    k.block(w, 0.84, 0.004, 0.014, 0, 0.019, -0.52)
      .block('#e9ecee', 0.012, 0.11, 0.98, 0, 0.066, -0.52)
      .block('#ffffff', 0.016, 0.014, 0.98, 0, 0.122, -0.52);
    folk(k, -0.66, -0.4, { ry: PI / 2, up: true });
    folk(k, 0.68, -0.66, { ry: -PI / 2, up: true });
    folk(k, 0, 0.03, { ry: PI });
    for (const x of [-0.98, 0.98]) railing(k, x, -1.12, x, 0.1, 0, '#6f7a80');
    railing(k, -0.98, -1.13, 0.98, -1.13, 0, '#6f7a80');
    k.add(plate(rr(-1.0, 0.2, 1.0, 1.1, 0.08), 0.014), '#e7d9b9', 0, 0, 0);
    pool(k, -0.35, 0.014, 0.66, 0.86, 0.46);
    for (let i = 0; i < 4; i++)
      lounger(k, -0.72 + i * 0.17, 0.014, 0.3, ['#ff6f61', '#f0b429', '#3f8fd0', '#ff6f61'][i], PI);
    parasol(k, -0.6, 1.02, '#ff6f61');
    parasol(k, -0.1, 1.02, '#3f8fd0');
    folk(k, -0.5, 0.62, { y: -0.07 });
    folk(k, -0.15, 0.72, { y: -0.07 });
    k.block('#f6efe0', 0.44, 0.24, 0.3, 0.66, 0.13, 0.42)
      .block('#ff6f61', 0.5, 0.03, 0.36, 0.66, 0.27, 0.42)
      .block('#26343d', 0.32, 0.1, 0.01, 0.66, 0.17, 0.572);
    awning(k, '#ff6f61', 0.44, 0.66, 0.26, 0.575);
    // an ice cream on the snack bar
    k.add(new THREE.ConeGeometry(0.07, 0.2, 12).rotateX(PI), '#d9a35c', 0.66, 0.39, 0.42)
      .ball('#ffb3c7', 0.08, 0.66, 0.52, 0.42, { n: 14 })
      .ball('#fff3d6', 0.06, 0.66, 0.61, 0.42, { n: 12 })
      .ball('#d8402f', 0.02, 0.66, 0.675, 0.42, { n: 8 });
    cafe(k, 0.72, 0.9, '#f0b429', 3);
    folk(k, 0.5, 0.7, { ry: PI });
    const b = new Kit();
    b.ball('#d9f03f', 0.022, 0, 0, 0, { n: 8 });
    live.ball = b.build();
    return [live.ball];
  },
  // A market street: car park, stalls and a queue
  market(k, S, _, car) {
    k.add(plate(rr(-1.0, -1.15, 1.0, 0.0, 0.05), 0.014), '#5c595b', 0, 0, 0);
    for (let i = 0; i < 6; i++) k.block('#f4f2ec', 0.014, 0.004, 0.52, -0.85 + i * 0.34, 0.017, -0.86);
    ['#d8402f', '#f4f2ec', '#2f7f86', null, '#f0b429'].forEach(
      (c, i) => c && k.at(-0.68 + i * 0.34, 0.014, -0.84, PI / 2, q => car(q, c)),
    );
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1])
        k.block('#f0b429', 0.09, 0.004, 0.022, -0.6 + i * 0.3, 0.017, -0.3 + s * 0.028, s * 0.7);
    k.block('#8b9095', 0.02, 0.55, 0.02, 0.92, 0.28, -0.1);
    S.put(k, 'park', 0.92, 0.62, -0.1, { deep: 0.03, both: true });
    k.add(plate(rr(-1.0, 0.06, 1.0, 1.1, 0.08), 0.014), '#dfcfae', 0, 0, 0);
    [
      ['#d8402f', -0.68, 0.36],
      ['#2f7f86', -0.02, 0.36],
      ['#f0b429', 0.64, 0.36],
    ].forEach(([c, x, z], i) => {
      k.block('#8a5f36', 0.46, 0.1, 0.22, x, 0.064, z);
      for (let n = 0; n < 6; n++)
        k.block(
          [
            ['#ff7a1f', '#d8402f', '#7cb74a'],
            ['#ffd24a', '#ffffff', '#ff8fa3'],
            ['#7cb74a', '#8c5aa8', '#ff7a1f'],
          ][i][n % 3],
          0.06,
          0.035,
          0.16,
          x - 0.19 + n * 0.076,
          0.13,
          z,
        );
      for (const a of [-0.21, 0.21])
        for (const b of [-0.1, 0.12]) k.block('#e8e2d4', 0.012, 0.34, 0.012, x + a, 0.18, z + b);
      for (let n = 0; n < 6; n++)
        k.box(n % 2 ? '#fbf7ee' : c, 0.085, 0.014, 0.34, x - 0.2125 + n * 0.085, 0.36, z + 0.01, {
          r: [0.22, 0, 0],
        });
      folk(k, x, z - 0.2, { ry: 0 });
      folk(k, x - 0.1, z + 0.24, { ry: PI });
      folk(k, x + 0.12, z + 0.3, { ry: PI + 0.4 });
    });
    for (let i = 0; i < 6; i++) folk(k, -0.85 + rnd() * 1.7, 0.78 + rnd() * 0.26);
    planter(k, -0.8, 1.02, 0.3);
    planter(k, 0.8, 1.02, 0.3);
    crates(k, -0.34, 0.24);
  },
};
const hedgeOn = (k, x, y, z) => k.rbox('#7fae45', 0.17, 0.06, 0.09, x, y + 0.02, z, { rad: 0.015 });
function shop(k, S, live, kind, sign, c, d) {
  block(k, 1.6, 1.25, 0.6, 2, {
    z: -0.35,
    wall: '#f8f1e2',
    bars: '#e3d8c2',
    glass: '#51707c',
    top: c,
    edge: d,
    ribbon: false,
    step: 0.2,
  });
  k.block(c, 1.64, 0.07, 1.29, 0, 0.3, -0.35);
  for (const x of [-0.52, 0.52])
    k.block('#2f3a40', 0.42, 0.22, 0.02, x, 0.13, 0.285).block(
      '#ffe9bd',
      0.38,
      0.18,
      0.01,
      x,
      0.13,
      0.294,
      0,
      1.05,
    );
  for (let i = 0; i < 5; i++)
    k.block(
      ['#d8402f', '#3f8fd0', '#f0b429', '#4e9a52', '#8c5aa8'][i],
      0.05,
      0.07,
      0.03,
      -0.66 + i * 0.075,
      0.08,
      0.305,
    ).block(d, 0.05, 0.05, 0.03, 0.38 + i * 0.075, 0.07, 0.305);
  door(k, 0, 0.282, 0.26);
  awning(k, c, 0.48, -0.52, 0.29, 0.3);
  awning(k, c, 0.48, 0.52, 0.29, 0.3);
  S.put(k, sign, 0, 0.47, 0.3, { back: d, deep: 0.04 });
  for (let i = 0; i < 9; i++)
    k.ball(i % 2 ? '#ffffff' : d, 0.02, -0.66 + i * 0.165, 0.645, 0.29, { n: 8, glow: 1.15 });
  k.cyl('#e9e2d2', 0.52, 0.56, 0.05, 0, 0.64, -0.35, { n: 32 });
  // A short queue
  for (let i = 0; i < 5; i++) folk(k, 0.05 + i * 0.13, 0.5 + i * 0.07, { ry: PI + 0.9 });
  folk(k, -0.55, 0.62);
  folk(k, -0.4, 0.66);
  planter(k, -0.75, 0.95, 0.36);
  hedge(k, 0.55, 1.02, 0.7);
  const b = present(kind);
  b.scale.setScalar(0.62);
  b.position.set(0, 0.665, -0.35);
  live[kind] = b;
  return [b];
}
// ---- the word ------------------------------------------------------------------------------------------------
// Letters as outlines, given as x and height from the baseline. Each returns the outer line and any holes.
const LETTER = {
  W(w, h, t) {
    const H = h * 0.86,
      a = 0.25 * w,
      r = t / 2,
      // where the inside edges of two neighbouring strokes meet
      yn = (a + r - (a - r)) / ((a + r - t) / h + a / H),
      xn = a - r + (a * yn) / H,
      n = (H * (a - r)) / a;
    return [
      [
        [0, h],
        [t, h],
        [xn, yn],
        [w / 2 - r, H],
        [w / 2 + r, H],
        [w - xn, yn],
        [w - t, h],
        [w, h],
        [0.75 * w + r, 0],
        [0.75 * w - r, 0],
        [w / 2, n],
        [a + r, 0],
        [a - r, 0],
      ],
    ];
  },
  A(w, h, t) {
    const e = 0.56 * t,
      k = (w / 2 - e) / h,
      c = 0.2 * h,
      d = c + t * 0.8,
      top = (w / 2 - t) / k;
    return [
      [
        [0, 0],
        [w / 2 - e, h],
        [w / 2 + e, h],
        [w, 0],
        [w - t, 0],
        [w - t - k * c, c],
        [t + k * c, c],
        [t, 0],
      ],
      [
        [t + k * d, d],
        [w - t - k * d, d],
        [w / 2, top],
      ],
    ];
  },
  N: (w, h, t) => [
    [
      [0, 0],
      [0, h],
      [t, h],
      [w - t, h * 0.4],
      [w - t, h],
      [w, h],
      [w, 0],
      [w - t, 0],
      [t, h * 0.6],
      [t, 0],
    ],
  ],
  D: (w, h, t) => {
    const r = w * 0.55;
    return [rr(0, 0, w, h, [0, r, r, 0]), rr(t, t, w - t, h - t, [0, r - t * 0.7, r - t * 0.7, 0])];
  },
  E: (w, h, t) => [
    [
      [0, 0],
      [0, h],
      [w, h],
      [w, h - t],
      [t, h - t],
      [t, h / 2 + t / 2],
      [w * 0.88, h / 2 + t / 2],
      [w * 0.88, h / 2 - t / 2],
      [t, h / 2 - t / 2],
      [t, t],
      [w, t],
      [w, 0],
    ],
  ],
  R(w, h, t) {
    const m = h * 0.38,
      r = Math.min(w * 0.45, (h - m) / 2),
      bowl = rr(0, m, w, h, [0, r, r, 0]);
    // the bowl, then the leg that kicks out under it
    const i = bowl.findIndex(([x, y]) => x > w * 0.8 && y > m && y < m + r * 0.5);
    return [
      [
        [0, 0],
        [t, 0],
        [t, m],
        [w * 0.42, m],
        [w - t * 1.12, 0],
        [w, 0],
        [w * 0.78, m * 1.04],
        ...bowl.slice(Math.max(i, 1)).filter(([x, y]) => x > 0 || y > m),
      ],
      rr(t, m + t, w - t, h - t, [0, r - t * 0.75, r - t * 0.75, 0]),
    ];
  },
  L: (w, h, t) => [
    [
      [0, 0],
      [0, h],
      [t, h],
      [t, t],
      [w, t],
      [w, 0],
    ],
  ],
  O: (w, h, t) => {
    const r = Math.min(w, h) * 0.42;
    return [rr(0, 0, w, h, r, 10), rr(t, t, w - t, h - t, r - t * 0.7, 10)];
  },
  T: (w, h, t) => [
    [
      [w / 2 - t / 2, 0],
      [w / 2 - t / 2, h - t],
      [0, h - t],
      [0, h],
      [w, h],
      [w, h - t],
      [w / 2 + t / 2, h - t],
      [w / 2 + t / 2, 0],
    ],
  ],
};
// id, left edge, baseline, width, length, stroke, height, floors, ribbon windows
export const WORD = [
  ['W', -3.42, -0.42, 1.5, 2.98, 0.33, 1.5, 7, true],
  ['A', -1.93, -0.42, 1.2, 2.98, 0.35, 1.34, 6, false],
  ['N', -0.68, -0.42, 1.06, 2.98, 0.33, 1.42, 7, true],
  ['D', 0.46, -0.42, 1.0, 2.98, 0.34, 1.26, 6, true],
  ['E', 1.55, -0.42, 0.82, 2.98, 0.34, 1.38, 6, false],
  ['R', 2.44, -0.42, 0.98, 2.98, 0.34, 1.3, 6, true],
  ['L', -3.42, 3.42, 1.95, 3.42, 0.72, 1.02, 5, false],
  ['O', -1.32, 3.42, 2.4, 3.42, 0.68, 1.12, 5, true],
  ['T', 1.24, 3.42, 2.18, 3.42, 0.72, 0.98, 5, false],
];
export function letter([id, x, z, w, l, t, H, floors, ribbon], i) {
  // Text runs away from the reader, so a letter's height becomes depth
  const loops = LETTER[id](w, l, t).map(L => L.map(([a, b]) => [x + a, z - b])),
    pale = ['#d9d3c6', '#cfc8ba', '#dcd8ce'][i % 3],
    body = new Kit(),
    top = new Kit(),
    frame = new Kit(),
    steel = '#4b4039',
    fh = H / floors;
  walls(body, loops, { H, floors, wall: pale, ribbon, step: 0.13, glass: '#41606b', bars: '#bdb7aa' });
  body.add(plate(loops[0], 0.012, loops.slice(1)), '#b9b3a7', 0, H, 0);
  // Shops along the street sides
  loops[0].forEach(([x0, z0], j) => {
    const [x1, z1] = loops[0][(j + 1) % loops[0].length],
      len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.6 || Math.abs(z1 - z0) > 0.02 || (z0 + z1) / 2 < z - 0.05) return;
    body.block('#2f3a40', len * 0.92, fh * 0.72, 0.02, (x0 + x1) / 2, fh * 0.4, z + 0.016);
    awning(body, ['#d8402f', '#2f7f86', '#e8742c'][i % 3], len * 0.6, (x0 + x1) / 2, fh * 0.95, z + 0.02);
  });
  // A crew rides up on the top floor and leaves once the roof is on
  const crew = new Kit(),
    base = new Kit();
  for (let n = 0; n < 3; n++) {
    const [ax, az] = loops[0][Math.floor((n / 3) * loops[0].length)],
      [bx, bz] = loops[0][(Math.floor((n / 3) * loops[0].length) + 1) % loops[0].length],
      mx = (ax + bx) / 2,
      mz = (az + bz) / 2,
      dx = x + w / 2 - mx,
      dz = z - l / 2 - mz,
      q = 0.14 / (Math.hypot(dx, dz) || 1);
    folk(crew, mx + dx * q, mz + dz * q, { site: true });
  }
  timber(base, x + w * 0.4, z - l * 0.3, 0.3);
  crates(base, x + w * 0.3, z - l * 0.72);
  loops[0].forEach(([a, b], j) => {
    if (loops[0].length > 16 && j % 4) return;
    base.block('#a9a59c', 0.13, 0.03, 0.13, a, 0.02, b);
    for (const s of [-0.025, 0.025]) base.block('#6b4a38', 0.01, 0.16, 0.01, a + s, 0.1, b);
  });
  folk(base, x + w * 0.6, z - l * 0.5, { site: true });
  for (const s of [0.2, 0.8]) cone(base, x + w * s, z + 0.02);
  top.add(plate(loops[0], 0.05, loops.slice(1)), '#ffffff', 0, 0, 0);
  // Steelwork one storey high runs ahead of the walls
  loops.forEach(L =>
    L.forEach(([x0, z0], j) => {
      const [x1, z1] = L[(j + 1) % L.length],
        len = Math.hypot(x1 - x0, z1 - z0),
        ry = Math.atan2(z0 - z1, x1 - x0);
      if (len < 0.004) return;
      for (const y of [0, fh, fh * 2])
        frame.block(steel, len, 0.018, 0.018, (x0 + x1) / 2, y, (z0 + z1) / 2, ry);
      const n = Math.max(1, Math.round(len / 0.3));
      if (len > 0.1 || j % 3 === 0)
        for (let c = 0; c < n; c++) {
          const u = c / n;
          frame.block(steel, 0.02, fh * 2, 0.02, x0 + (x1 - x0) * u, fh, z0 + (z1 - z0) * u, ry);
          if (len > 0.2)
            for (const f of [0, 1])
              frame.box(
                steel,
                0.012,
                Math.hypot(fh, len / n),
                0.012,
                x0 + ((x1 - x0) * (c + 0.5)) / n,
                fh * (f + 0.5),
                z0 + ((z1 - z0) * (c + 0.5)) / n,
                { r: [0, ry, (f ? 1 : -1) * Math.atan2(len / n, fh)] },
              );
        }
    }),
  );
  return {
    body: body.build(),
    crew: crew.build(),
    base: base.build(),
    top,
    frame: frame.build(),
    H,
    fh,
    box: [x, z - l, x + w, z],
    loops,
  };
}
