import * as THREE from 'three';
import { Kit } from './kit.js';
// The street plan inside the board. Two ring roads joined by four short streets leave one square block in the
// middle and four long ones around it. Everything else in the city is placed from these numbers.
const PI = Math.PI;
export const G = 0.29, // asphalt
  KERB = G + 0.05,
  LAWN = G + 0.065,
  OUT = 9, // middle of the outer ring road
  IN = 4.45, // middle of the inner one
  HALF = 0.65, // half a road
  LANE = 0.32,
  WALK = 0.2,
  MID = IN - HALF - WALK, // half the middle block
  B0 = IN + HALF + WALK, // the long blocks run from here
  B1 = OUT - HALF - WALK; // to here
// Rounded rectangle as a list of points. Corners go bottom left, bottom right, top right, top left.
export const rr = (x0, y0, x1, y1, r, n = 7) => {
  const R = Array.isArray(r) ? r : [r, r, r, r],
    out = [];
  [
    [x0, y0, 1, 1, PI],
    [x1, y0, -1, 1, 1.5 * PI],
    [x1, y1, -1, -1, 0],
    [x0, y1, 1, -1, PI / 2],
  ].forEach(([x, y, sx, sy, a], i) => {
    if (!R[i]) return out.push([x, y]);
    for (let j = 0; j <= n; j++) {
      const t = a + (j / n) * (PI / 2);
      out.push([x + sx * R[i] + Math.cos(t) * R[i], y + sy * R[i] + Math.sin(t) * R[i]]);
    }
  });
  return out;
};
// Points are given as x and z on the ground
export const outline = (pts, holes = []) => {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  s.holes = holes.map(h => new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  return s;
};
export const plate = (pts, h, holes) =>
  new THREE.ExtrudeGeometry(outline(pts, holes), { depth: h, bevelEnabled: false }).rotateX(-PI / 2);
const turn = ([x, z], n) => (n ? turn([z, -x], n - 1) : [x, z]);
// A closed route with rounded corners, sampled at even steps so anything can move along it at a steady speed
export function route(pts, r) {
  const raw = [],
    n = pts.length;
  pts.forEach((p, i) => {
    const a = pts[(i + n - 1) % n],
      b = pts[(i + 1) % n],
      R = Array.isArray(r) ? r[i] : r,
      to = q => {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return [p[0] + ((q[0] - p[0]) / l) * R, p[1] + ((q[1] - p[1]) / l) * R];
      },
      s = to(a),
      e = to(b),
      c = [s[0] + e[0] - p[0], s[1] + e[1] - p[1]],
      a0 = Math.atan2(s[1] - c[1], s[0] - c[0]);
    let da = Math.atan2(e[1] - c[1], e[0] - c[0]) - a0;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    for (let j = 0; j <= 10; j++)
      raw.push([c[0] + Math.cos(a0 + (da * j) / 10) * R, c[1] + Math.sin(a0 + (da * j) / 10) * R]);
  });
  raw.push(raw[0]);
  const at = [0];
  for (let i = 1; i < raw.length; i++)
    at.push(at[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const len = at.at(-1),
    N = Math.round(len / 0.06),
    P = new Float32Array(N * 2);
  for (let i = 0, j = 0; i < N; i++) {
    const d = (i / N) * len;
    while (at[j + 1] < d) j++;
    const u = (d - at[j]) / (at[j + 1] - at[j] || 1);
    P[i * 2] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * u;
    P[i * 2 + 1] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * u;
  }
  return {
    len,
    // Position at a distance along the route, written into `o`
    at(d, o) {
      const f = ((((d % len) + len) % len) / len) * N,
        i = f | 0,
        k = ((i + 1) % N) * 2,
        u = f - i;
      o.x = P[i * 2] + (P[k] - P[i * 2]) * u;
      o.z = P[i * 2 + 1] + (P[k + 1] - P[i * 2 + 1]) * u;
      return o;
    },
  };
}
const box = r => [
  [-r, -r],
  [r, -r],
  [r, r],
  [-r, r],
];
export const ring = (r, corner, back) => route(back ? box(r).reverse() : box(r), corner);
// Traffic keeps right. Two routes change between the rings through the connecting streets.
const change = [
  [-OUT + LANE, -OUT + LANE],
  [IN - LANE, -OUT + LANE],
  [IN - LANE, IN - LANE],
  [-IN - LANE, IN - LANE],
  [-IN - LANE, OUT - LANE],
  [-OUT + LANE, OUT - LANE],
];
export const ROUTES = [
  ring(OUT - LANE, 1.1),
  ring(OUT + LANE, 1.5, true),
  ring(IN - LANE, 0.55),
  ring(IN + LANE, 0.95, true),
  route(change, [1.1, 0.5, 0.55, 0.5, 0.5, 1.1]),
  route(
    change.map(p => turn(p, 1)),
    [1.1, 0.5, 0.55, 0.5, 0.5, 1.1],
  ),
];
// Mown grass: two tones in broad stripes with fine blades over them
export function turf(color, a = 0.93) {
  const S = 512,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, S, S);
  x.fillStyle = `rgba(20,60,10,${1 - a})`;
  x.fillRect(0, 0, S / 2, S);
  let q = 77;
  const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5200; i++) {
    x.fillStyle = i % 2 ? 'rgba(30,70,10,.07)' : 'rgba(255,255,190,.12)';
    x.fillRect(r() * S, r() * S, 2, 3 + r() * 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.62, 0.62);
  t.rotation = PI / 4;
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.95 });
}
export const GRASS = '#7aa742';
export function streets(scene, k) {
  const flat = (g, m, y) => {
      const q = new THREE.Mesh(g, m);
      q.position.y = y;
      q.receiveShadow = true;
      scene.add(q);
      return q;
    },
    grass = turf(GRASS);
  k.add(plate(rr(-9.88, -9.88, 9.88, 9.88, 1.4), 0.06), '#403f43', 0, G - 0.06, 0);
  // Pavement around the outside, then under every block, with the lawn laid on top
  const stone = '#d6d2c8',
    lip = '#a9a59d',
    E = OUT + HALF;
  k.add(
    plate(rr(-9.95, -9.95, 9.95, 9.95, 1.5), 0.12, [rr(-E, -E, E, E, 1.8)]),
    stone,
    0,
    KERB - 0.12,
    0,
  ).add(
    plate(rr(-E, -E, E, E, 1.8), 0.02, [rr(-E + 0.045, -E + 0.045, E - 0.045, E - 0.045, 1.76)]),
    lip,
    0,
    G,
    0,
  );
  const block = (x0, z0, x1, z1, r, ry) =>
    k.at(0, 0, 0, ry, q => {
      q.add(plate(rr(x0 - 0.045, z0 - 0.045, x1 + 0.045, z1 + 0.045, r), 0.02), lip, 0, G, 0);
      q.add(plate(rr(x0, z0, x1, z1, r), 0.05), stone, 0, G, 0);
    });
  block(-MID - WALK, -MID - WALK, MID + WALK, MID + WALK, 0.6, 0);
  for (let n = 0; n < 4; n++) {
    const a = [-MID - WALK, B0 - WALK, B1 + WALK, B1 + WALK];
    block(...a, [0.45, 0.45, 1, 0.45], (n * PI) / 2);
    flat(
      new THREE.ShapeGeometry(outline(rr(-MID, B0, B1, B1, [0.3, 0.3, 0.85, 0.3]))).rotateX(-PI / 2),
      grass,
      LAWN,
    ).rotation.y = (n * PI) / 2;
  }
  // Paint. Lines stop where two roads meet.
  const near = (v, c, w) => Math.abs(v - c) < w,
    crossing = (x, z) => {
      for (let n = 0; n < 4; n++) {
        const [a, b] = turn([x, z], n);
        if (near(a, IN, 0.95) && (near(b, -OUT, 0.72) || near(b, -IN, 0.95))) return true;
      }
      return false;
    },
    o = {},
    e = {},
    line = (r, dash, gap, w, c, all) => {
      const n = Math.round(r.len / (dash + gap)),
        s = r.len / n;
      for (let i = 0; i < n; i++) {
        r.at(i * s, o);
        r.at(i * s + s * (dash / (dash + gap)), e);
        const x = (o.x + e.x) / 2,
          z = (o.z + e.z) / 2;
        if (!all && crossing(x, z)) continue;
        k.block(
          c,
          Math.hypot(e.x - o.x, e.z - o.z) + (gap ? 0 : 0.006),
          0.004,
          w,
          x,
          G + 0.002,
          z,
          Math.atan2(o.z - e.z, e.x - o.x),
        );
      }
    },
    white = '#f4f2ec';
  line(ring(OUT, 1.3), 0.2, 0.2, 0.026, white);
  line(ring(IN, 0.8), 0.2, 0.2, 0.026, white);
  line(ring(E - 0.09, 1.7), 0.12, 0, 0.018, white, true);
  line(ring(OUT - HALF + 0.09, 1.1), 0.12, 0, 0.018, white);
  line(ring(IN + HALF - 0.09, 1), 0.12, 0, 0.018, white);
  line(ring(IN - HALF + 0.09, 0.66), 0.12, 0, 0.018, white, true);
  for (let n = 0; n < 4; n++)
    k.at(0, 0, 0, (n * PI) / 2, q => {
      for (let i = 0; i < 4; i++) q.block(white, 0.026, 0.004, 0.22, IN, G + 0.002, -(5.95 + i * 0.5));
      for (const s of [-1, 1]) {
        q.block(white, 0.018, 0.004, 2.1, IN + s * (HALF - 0.09), G + 0.002, -6.72);
        // zebra crossings at both ends, with a stop line before each
        for (const z of [-5.45, -7.98])
          for (let i = 0; i < 4; i++)
            q.block(white, 0.075, 0.004, 0.27, IN + s * (0.09 + i * 0.15), G + 0.002, z);
      }
      q.block(white, 0.56, 0.004, 0.035, IN + 0.31, G + 0.002, -7.72);
      q.block(white, 0.56, 0.004, 0.035, IN - 0.31, G + 0.002, -5.72);
    });
  return grass;
}
let seed = 5;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clump = (k, r, x, y, z, c, sy = 1) => {
  const g = new THREE.IcosahedronGeometry(r, 1),
    p = g.attributes.position,
    seen = {};
  for (let i = 0; i < p.count; i++) {
    const id = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(),
      m = (seen[id] ??= 0.88 + rnd() * 0.24);
    p.setXYZ(i, p.getX(i) * m, p.getY(i) * m * sy, p.getZ(i) * m);
  }
  g.computeVertexNormals();
  k.add(g, c, x, y, z);
};
const wood = '#6f5340',
  tone = (c, a) => new THREE.Color(c).multiply(new THREE.Color(a));
export const TREES = {
  round(k, c = '#ffffff') {
    k.cyl(wood, 0.022, 0.032, 0.3, 0, 0.15, 0, { n: 5 });
    clump(k, 0.2, 0, 0.42, 0, c);
    clump(k, 0.12, 0.09, 0.56, 0.03, tone(c, '#f4ffd8'));
  },
  wide(k, c = '#ffffff') {
    k.cyl(wood, 0.028, 0.042, 0.3, 0, 0.15, 0, { n: 5 });
    clump(k, 0.2, -0.1, 0.4, 0.05, tone(c, '#e9f7d2'));
    clump(k, 0.21, 0.11, 0.46, -0.04, c);
    clump(k, 0.16, 0.01, 0.6, 0.03, tone(c, '#f8ffdf'));
    clump(k, 0.13, 0.05, 0.38, 0.17, tone(c, '#dff0c4'));
  },
  tall(k, c = '#ffffff') {
    k.cyl(wood, 0.018, 0.024, 0.14, 0, 0.07, 0, { n: 5 });
    clump(k, 0.13, 0, 0.44, 0, c, 2.7);
  },
  bush(k, c = '#ffffff') {
    clump(k, 0.1, 0, 0.06, 0, c, 0.85);
    clump(k, 0.075, 0.1, 0.05, 0.03, tone(c, '#eefad8'), 0.9);
  },
};
// A tree is a trunk and a few faceted clumps. Whole groves are drawn at once and lean gently in the wind.
export class Grove {
  constructor(low) {
    this.low = low;
    this.spots = { round: [], tall: [], wide: [], bush: [] };
  }
  add(kind, x, z, s = 1, y = LAWN) {
    this.spots[kind].push([x, y, z, s]);
    return this;
  }
  build(scene, time) {
    const greens = ['#54803a', '#5f8c3c', '#476f35', '#6c9a40', '#7ba545', '#4d7a3c'],
      m = new THREE.Object3D(),
      mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
    mat.onBeforeCompile = s => {
      s.uniforms.wind = time;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float wind;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*1.3+instanceMatrix[3].z*.9;transformed.xz+=vec2(sin(wind*1.5+ph),cos(wind*1.2+ph))*.022*smoothstep(.15,.8,position.y);',
        );
    };
    for (const kind in this.spots) {
      const list = this.spots[kind];
      if (!list.length) continue;
      const k = new Kit();
      TREES[kind](k);
      const src = k.build(mat).children[0],
        n = new THREE.InstancedMesh(src.geometry, mat, list.length);
      list.forEach(([x, y, z, s], i) => {
        m.position.set(x, y, z);
        m.rotation.y = rnd() * 6.28;
        m.scale.set(s * (0.92 + rnd() * 0.16), s * (0.88 + rnd() * 0.28), s * (0.92 + rnd() * 0.16));
        m.updateMatrix();
        n.setMatrixAt(i, m.matrix);
        n.setColorAt(i, new THREE.Color(greens[(rnd() * greens.length) | 0]));
      });
      n.castShadow = n.receiveShadow = true;
      n.frustumCulled = false;
      scene.add(n);
    }
  }
}
