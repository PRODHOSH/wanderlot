import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// Collects small coloured shapes and merges them into one lit mesh and one glowing mesh.
export const solidMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.72,
  metalness: 0.04,
});
export const shinyMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.28,
  metalness: 0.05,
  clearcoat: 0.8,
  clearcoatRoughness: 0.2,
});
// Soft clay for the travellers, and wet glossy eyes
export const clothMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.62,
  metalness: 0,
  sheen: 0.35,
  sheenRoughness: 0.6,
  sheenColor: new THREE.Color('#ffffff'),
});
export const eyeMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.12,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
});
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  V = new THREE.Vector3(),
  S = new THREE.Vector3(),
  C = new THREE.Color();
export class Kit {
  constructor() {
    this.solid = [];
    this.glow = [];
    this.stack = [new THREE.Matrix4()];
  }
  at(x, y, z, ry, fn, k = 1) {
    const m = this.stack
      .at(-1)
      .clone()
      .multiply(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
          new THREE.Vector3(k, k, k),
        ),
      );
    this.stack.push(m);
    fn(this);
    this.stack.pop();
    return this;
  }
  add(g, color, x = 0, y = 0, z = 0, { r = [0, 0, 0], s = [1, 1, 1], glow = 0 } = {}) {
    if (g.index) {
      const o = g;
      g = g.toNonIndexed();
      o.dispose();
    }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(
      M.compose(
        V.set(x, y, z),
        Q.setFromEuler(E.set(...r)),
        S.set(...(typeof s === 'number' ? [s, s, s] : s)),
      ),
    );
    g.applyMatrix4(this.stack.at(-1));
    C.set(color);
    if (glow) C.multiplyScalar(glow);
    const n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (glow ? this.glow : this.solid).push(g);
    return this;
  }
  box(c, w, h, d, x, y, z, o) {
    return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
  }
  rbox(c, w, h, d, x, y, z, o = {}) {
    return this.add(new RoundedBoxGeometry(w, h, d, 2, o.rad ?? Math.min(w, h, d) * 0.22), c, x, y, z, o);
  }
  cyl(c, a, b, h, x, y, z, o = {}) {
    return this.add(new THREE.CylinderGeometry(a, b, h, o.n ?? 16), c, x, y, z, o);
  }
  ball(c, rad, x, y, z, o = {}) {
    return this.add(new THREE.SphereGeometry(rad, o.n ?? 16, ((o.n ?? 16) * 0.7) | 0), c, x, y, z, o);
  }
  torus(c, R, t, x, y, z, o = {}) {
    return this.add(new THREE.TorusGeometry(R, t, 8, o.n ?? 28, o.arc ?? Math.PI * 2), c, x, y, z, o);
  }
  // Flared night-market roof: a wide shallow skirt under a steep cap
  roof(c, w, d, h, y, trim = '#e8c27a') {
    const k = Math.SQRT1_2 * 2;
    this.add(
      new THREE.CylinderGeometry(0.36, 0.5 * k * 0.72, 1, 4, 1).rotateY(Math.PI / 4),
      c,
      0,
      y + h * 0.2,
      0,
      { s: [w * 1.42, h * 0.4, d * 1.42] },
    );
    this.add(new THREE.CylinderGeometry(0.06, 0.36, 1, 4, 1).rotateY(Math.PI / 4), c, 0, y + h * 0.7, 0, {
      s: [w * 1.42, h * 0.62, d * 1.42],
    });
    const e = w * 0.72,
      f = d * 0.72;
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      this.ball(trim, 0.045, a * e, y + 0.03, b * f, { n: 6 });
    return this.ball(trim, 0.07, 0, y + h * 1.04, 0, { n: 8 });
  }
  lantern(c, x, y, z, k = 1) {
    this.ball(c, 0.11 * k, x, y, z, { s: [1, 1.15, 1], glow: 2.6, n: 10 });
    this.cyl('#4b2b22', 0.05 * k, 0.05 * k, 0.035 * k, x, y + 0.13 * k, z, { n: 8 });
    return this.cyl('#4b2b22', 0.05 * k, 0.05 * k, 0.035 * k, x, y - 0.13 * k, z, { n: 8 });
  }
  build(mat = solidMat) {
    const g = new THREE.Group();
    if (this.solid.length) {
      const m = new THREE.Mesh(mergeGeometries(this.solid), mat);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    if (this.glow.length) g.add(new THREE.Mesh(mergeGeometries(this.glow), glowMat));
    [...this.solid, ...this.glow].forEach(x => x.dispose());
    return g;
  }
}
