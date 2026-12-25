import * as THREE from 'three';
// Digital modelling clay. Balls and rods melt into each other like real plasticine, then one smooth skin is
// pulled over them. `paint` only colours the skin. Everything is described in the figure's own space.
const E = new THREE.Euler(),
  M = new THREE.Matrix4(),
  C = new THREE.Color();
const turn = r => {
  if (!r) return null;
  // World to local, so the matrix is transposed
  const e = M.makeRotationFromEuler(E.set(...r)).elements;
  return [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]];
};
const rgb = c => {
  C.set(c);
  return [C.r, C.g, C.b];
};
function egg(q, x, y, z) {
  let a = x - q.x,
    b = y - q.y,
    c = z - q.z;
  const m = q.m;
  if (m) {
    const p = a,
      n = b;
    a = m[0] * p + m[1] * n + m[2] * c;
    b = m[3] * p + m[4] * n + m[5] * c;
    c = m[6] * p + m[7] * n + m[8] * c;
  }
  a /= q.a;
  b /= q.b;
  c /= q.c;
  const k0 = Math.sqrt(a * a + b * b + c * c);
  if (k0 < 1e-4) return -Math.min(q.a, q.b, q.c);
  a /= q.a;
  b /= q.b;
  c /= q.c;
  return (k0 * (k0 - 1)) / Math.sqrt(a * a + b * b + c * c);
}
function rod(q, x, y, z) {
  const px = x - q.x,
    py = y - q.y,
    pz = (z - q.z) / q.flat,
    { bx, by, bz, l2, rr, a2, r1, r2 } = q,
    il = 1 / l2,
    Y = px * bx + py * by + pz * bz,
    Z = Y - l2,
    vx = px * l2 - bx * Y,
    vy = py * l2 - by * Y,
    vz = pz * l2 - bz * Y,
    x2 = vx * vx + vy * vy + vz * vz,
    y2 = Y * Y * l2,
    z2 = Z * Z * l2,
    k = Math.sign(rr) * rr * rr * x2;
  let d;
  if (Math.sign(Z) * a2 * z2 > k) d = Math.sqrt(x2 + z2) * il - r2;
  else if (Math.sign(Y) * a2 * y2 < k) d = Math.sqrt(x2 + y2) * il - r1;
  else d = (Math.sqrt(x2 * a2 * il) + Y * rr) * il - r1;
  return d * Math.min(1, q.flat);
}
const far = (q, x, y, z) => (q.rod ? rod(q, x, y, z) : egg(q, x, y, z));
export class Clay {
  constructor(melt = 0.05) {
    this.melt = melt;
    this.q = [];
    this.p = [];
  }
  ball(c, x, y, z, a, b = a, d = a, { r, k = this.melt } = {}) {
    const R = r ? Math.max(a, b, d) : 0;
    this.q.push({ x, y, z, a, b, c: d, m: turn(r), k, col: rgb(c), box: [R || a, R || b, R || d] });
    return this;
  }
  // Both sides at once
  pair(c, x, y, z, a, b, d, o = {}) {
    for (const s of [-1, 1])
      this.ball(c, s * x, y, z, a, b, d, { ...o, r: o.r && [o.r[0], s * o.r[1], s * o.r[2]] });
    return this;
  }
  rod(c, [x, y, z], [X, Y, Z], r1, r2 = r1, { k = this.melt, flat = 1 } = {}) {
    const bx = X - x,
      by = Y - y,
      bz = (Z - z) / flat,
      l2 = bx * bx + by * by + bz * bz,
      rr = r1 - r2;
    this.q.push({
      rod: 1,
      x,
      y,
      z,
      X,
      Y,
      Z,
      bx,
      by,
      bz,
      l2,
      rr,
      a2: l2 - rr * rr,
      r1,
      r2,
      flat,
      k,
      col: rgb(c),
    });
    return this;
  }
  rods(c, a, b, r1, r2, o) {
    for (const s of [-1, 1]) this.rod(c, [s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], r1, r2, o);
    return this;
  }
  paint(c, x, y, z, a, b = a, d = a, { r, soft = 0.006, k = 1 } = {}) {
    this.p.push({ x, y, z, a, b, c: d, m: turn(r), soft, w: k, col: rgb(c) });
    return this;
  }
  paints(c, x, y, z, a, b, d, o = {}) {
    for (const s of [-1, 1])
      this.paint(c, s * x, y, z, a, b, d, { ...o, r: o.r && [o.r[0], s * o.r[1], s * o.r[2]] });
    return this;
  }
  at(x, y, z) {
    let d = 9;
    for (const q of this.q) {
      const e = far(q, x, y, z);
      if (d > 8) d = e;
      else {
        const h = Math.max(q.k - Math.abs(d - e), 0) / q.k;
        d = Math.min(d, e) - h * h * q.k * 0.25;
      }
    }
    return d;
  }
  // Where the skin is, looking straight at the front (or down from the top)
  front(x, y, z = 1) {
    for (let i = 0; i < 60; i++) {
      const d = this.at(x, y, z);
      if (d < 0.001) break;
      z -= d * 0.8;
      if (z < -1) return 0;
    }
    return z;
  }
  top(x, z, y = 2) {
    for (let i = 0; i < 80; i++) {
      const d = this.at(x, y, z);
      if (d < 0.001) break;
      y -= d * 0.8;
      if (y < 0) return 0;
    }
    return y;
  }
  colour(x, y, z, out, o) {
    let r = 0,
      g = 0,
      b = 0,
      w = 0,
      m = 9;
    const D = (this.D ??= []);
    this.q.forEach((q, i) => (m = Math.min(m, (D[i] = far(q, x, y, z)))));
    this.q.forEach((q, i) => {
      const e = Math.exp((m - D[i]) / 0.0025);
      r += q.col[0] * e;
      g += q.col[1] * e;
      b += q.col[2] * e;
      w += e;
    });
    r /= w;
    g /= w;
    b /= w;
    for (const q of this.p) {
      const t = Math.min(1, Math.max(0, 0.5 - egg(q, x, y, z) / q.soft / 2)),
        k = t * t * (3 - 2 * t) * q.w;
      r += (q.col[0] - r) * k;
      g += (q.col[1] - g) * k;
      b += (q.col[2] - b) * k;
    }
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
  }
  // Surface nets on a grid. Blocks far from the skin are skipped, which saves most of the work.
  // `fine` splits the triangles again wherever two colours meet, so stripes and sleeves get a clean edge.
  mesh(s = 0.017, fine = 1) {
    const lo = [9, 9, 9],
      hi = [-9, -9, -9];
    for (const q of this.q) {
      const a = q.rod
          ? [
              Math.min(q.x, q.X) - Math.max(q.r1, q.r2),
              Math.min(q.y, q.Y) - Math.max(q.r1, q.r2),
              Math.min(q.z, q.Z) - Math.max(q.r1, q.r2),
            ]
          : [q.x - q.box[0], q.y - q.box[1], q.z - q.box[2]],
        b = q.rod
          ? [
              Math.max(q.x, q.X) + Math.max(q.r1, q.r2),
              Math.max(q.y, q.Y) + Math.max(q.r1, q.r2),
              Math.max(q.z, q.Z) + Math.max(q.r1, q.r2),
            ]
          : [q.x + q.box[0], q.y + q.box[1], q.z + q.box[2]];
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], a[i]);
        hi[i] = Math.max(hi[i], b[i]);
      }
    }
    const pad = s * 2.5,
      B = 4,
      n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i] + pad * 2) / s / B) * B),
      [X, Y, Z] = n,
      o = lo.map(v => v - pad),
      F = new Float32Array(X * Y * Z),
      id = new Int32Array(X * Y * Z).fill(-1),
      reach = s * B * 0.87 * 1.7 + 0.01;
    for (let k = 0; k < Z; k += B)
      for (let j = 0; j < Y; j += B)
        for (let i = 0; i < X; i += B) {
          const h = (B - 1) / 2,
            c = this.at(o[0] + (i + h) * s, o[1] + (j + h) * s, o[2] + (k + h) * s),
            skip = Math.abs(c) > reach;
          for (let c1 = k; c1 < k + B; c1++)
            for (let b1 = j; b1 < j + B; b1++)
              for (let a1 = i; a1 < i + B; a1++)
                F[a1 + X * (b1 + Y * c1)] = skip ? c : this.at(o[0] + a1 * s, o[1] + b1 * s, o[2] + c1 * s);
        }
    const P = [],
      I = [],
      step = [1, X, X * Y];
    for (let k = 0; k < Z - 1; k++)
      for (let j = 0; j < Y - 1; j++)
        for (let i = 0; i < X - 1; i++) {
          const c = i + X * (j + Y * k);
          let mask = 0;
          for (let v = 0; v < 8; v++)
            if (F[c + (v & 1) + ((v >> 1) & 1) * X + (v >> 2) * X * Y] < 0) mask |= 1 << v;
          if (!mask || mask === 255) continue;
          let x = 0,
            y = 0,
            z = 0,
            m = 0;
          for (let v = 0; v < 8; v++)
            for (let ax = 0; ax < 3; ax++) {
              if (v & (1 << ax)) continue;
              const w = v | (1 << ax);
              if (((mask >> v) & 1) === ((mask >> w) & 1)) continue;
              const f0 = F[c + (v & 1) + ((v >> 1) & 1) * X + (v >> 2) * X * Y],
                f1 = F[c + (w & 1) + ((w >> 1) & 1) * X + (w >> 2) * X * Y],
                t = f0 / (f0 - f1);
              x += (v & 1) + (ax === 0 ? t : 0);
              y += ((v >> 1) & 1) + (ax === 1 ? t : 0);
              z += (v >> 2) + (ax === 2 ? t : 0);
              m++;
            }
          id[c] = P.length / 3;
          P.push(o[0] + (i + x / m) * s, o[1] + (j + y / m) * s, o[2] + (k + z / m) * s);
        }
    for (let k = 1; k < Z - 1; k++)
      for (let j = 1; j < Y - 1; j++)
        for (let i = 1; i < X - 1; i++) {
          const c = i + X * (j + Y * k),
            a = F[c] < 0;
          for (let ax = 0; ax < 3; ax++) {
            if (a === F[c + step[ax]] < 0) continue;
            const u = step[(ax + 1) % 3],
              v = step[(ax + 2) % 3],
              q0 = id[c],
              q1 = id[c - u],
              q2 = id[c - u - v],
              q3 = id[c - v];
            if (a) I.push(q0, q1, q2, q0, q2, q3);
            else I.push(q0, q2, q1, q0, q3, q2);
          }
        }
    const L = P.length,
      nrm = new Float32Array(L),
      col = new Float32Array(L),
      pos = new Float32Array(P),
      e = s * 0.5;
    for (let i = 0; i < L; i += 3) {
      let [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]],
        nx,
        ny,
        nz;
      // Slide on to the true skin, so the grid never shows
      for (let r = 0; r < 2; r++) {
        const a = this.at(x + e, y - e, z - e),
          b = this.at(x - e, y - e, z + e),
          c = this.at(x - e, y + e, z - e),
          d = this.at(x + e, y + e, z + e);
        nx = a - b - c + d;
        ny = -a - b + c + d;
        nz = -a + b - c + d;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        if (!r) {
          const f = Math.max(-s, Math.min(s, this.at(x, y, z)));
          x -= nx * f;
          y -= ny * f;
          z -= nz * f;
        }
      }
      pos.set([x, y, z], i);
      nrm.set([nx, ny, nz], i);
      this.colour(x, y, z, col, i);
    }
    const all = { P: [...pos], N: [...nrm], C: [...col], I };
    for (let i = 0; i < fine; i++) this.split(all);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(all.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(all.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(all.C, 3));
    g.setIndex(all.I);
    return g;
  }
  split(a) {
    const { P, N, C, I } = a,
      seen = new Map(),
      out = [];
    const mid = (u, v) => {
      const key = u < v ? u * 1e6 + v : v * 1e6 + u;
      if (seen.has(key)) return seen.get(key);
      const p = u * 3,
        q = v * 3,
        gap = Math.abs(C[p] - C[q]) + Math.abs(C[p + 1] - C[q + 1]) + Math.abs(C[p + 2] - C[q + 2]);
      let n = -1;
      if (gap > 0.09) {
        n = P.length / 3;
        const x = (P[p] + P[q]) / 2,
          y = (P[p + 1] + P[q + 1]) / 2,
          z = (P[p + 2] + P[q + 2]) / 2,
          i = N[p] + N[q],
          j = N[p + 1] + N[q + 1],
          k = N[p + 2] + N[q + 2],
          l = Math.hypot(i, j, k) || 1;
        P.push(x, y, z);
        N.push(i / l, j / l, k / l);
        this.colour(x, y, z, C, C.length);
      }
      seen.set(key, n);
      return n;
    };
    for (let i = 0; i < I.length; i += 3) {
      const t = [I[i], I[i + 1], I[i + 2]],
        m = [mid(t[0], t[1]), mid(t[1], t[2]), mid(t[2], t[0])],
        n = (m[0] >= 0) + (m[1] >= 0) + (m[2] >= 0);
      if (!n) out.push(...t);
      else if (n === 3) out.push(t[0], m[0], m[2], m[0], t[1], m[1], m[2], m[1], t[2], m[0], m[1], m[2]);
      else {
        // Turn the triangle so its first edge is split and, with two, the second as well
        const r = m.findIndex((v, j) => v >= 0 && (n === 1 || m[(j + 1) % 3] >= 0));
        const [A, B, D] = [t[r], t[(r + 1) % 3], t[(r + 2) % 3]],
          u = m[r],
          v = m[(r + 1) % 3];
        if (n === 1) out.push(A, u, D, u, B, D);
        else out.push(u, B, v, A, u, v, A, v, D);
      }
    }
    a.I = out;
  }
  // Points on the skin around one height, from angle a to b (0 is the front). Ears are not followed.
  around(y, a, b, n = 24, off = 0.006, most = 0.385) {
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = a + ((b - a) * i) / n,
        s = Math.sin(t),
        c = Math.cos(t);
      let r = 0.1;
      while (r < most && this.at(s * r, y, c * r) < 0) r += 0.006;
      return new THREE.Vector3(s * (r + off), y, c * (r + off));
    });
  }
}
