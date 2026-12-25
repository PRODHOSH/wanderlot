import * as THREE from 'three';
import { animate, known, makeToken, mood } from './characters.js';
// Live characters inside ordinary page elements. One canvas lies over the page, and every element with
// `data-show` gets its own little stage in it, so a line-up works in any layout and on any screen.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const keyOf = l => `${l.token}|${l.color}|${l.wear}`;
export class Show {
  constructor({ low = false } = {}) {
    this.low = low;
    const r = (this.r = new THREE.WebGLRenderer({ alpha: true, antialias: true }));
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.06;
    r.setScissorTest(true);
    r.autoClear = false;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.className = 'show';
    this.seats = new Map();
    this.made = new Map();
    this.t = 0;
  }
  stage() {
    const scene = new THREE.Scene(),
      cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30),
      key = new THREE.DirectionalLight('#fff1da', 2.7),
      rim = new THREE.DirectionalLight('#a9c8ff', 2.2),
      floor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.76, 0.09, 56).translate(0, -0.045, 0),
        new THREE.MeshStandardMaterial({ roughness: 0.75 }),
      );
    key.position.set(1.8, 4, 4);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(512);
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 5;
    Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 2, bottom: -1, near: 1, far: 9 });
    rim.position.set(-4, 3, -3);
    floor.receiveShadow = true;
    scene.add(key, rim, floor, new THREE.HemisphereLight('#f2f6ff', '#b9a6d8', 1.9));
    return { scene, cam, floor, turn: 0.28, spin: 0, at: 0 };
  }
  // Shows `look` in the element `el` points to. The name survives a redraw of the page; the element need not.
  set(name, look, { cheer = false, close = 0 } = {}) {
    let s = this.seats.get(name);
    if (!s) this.seats.set(name, (s = this.stage()));
    const l = known(look),
      key = keyOf(l);
    s.close = close;
    if (s.key === key) return s;
    s.key = key;
    s.want = l;
    s.cheer = cheer || !!s.g;
    s.floor.material.color.set(l.color);
    return s;
  }
  keep(names) {
    for (const [n, s] of this.seats)
      if (!names.includes(n)) {
        if (s.g) this.drop(s.g);
        this.seats.delete(n);
      }
  }
  drop(g) {
    g.traverse(o => o.geometry?.dispose());
  }
  open(host) {
    if (this.r.domElement.parentElement !== host) host.prepend(this.r.domElement);
    this.host = host;
    if (this.on) return;
    this.on = true;
    this.clock = performance.now();
    this.r.setAnimationLoop(() => this.frame());
  }
  shut() {
    if (!this.on) return;
    this.on = false;
    this.r.setAnimationLoop(null);
    this.r.domElement.remove();
    this.keep([]);
  }
  // Drag to turn a character round
  grab(name, e) {
    const s = this.seats.get(name);
    if (!s || e.button || e.ctrlKey) return;
    let x = e.clientX;
    s.held = true;
    const move = q => {
        // The release went missing, so this is only the cursor passing by
        if (!(q.buttons & 1)) return up();
        s.turn += s.spin = (q.clientX - x) * 0.011;
        x = q.clientX;
      },
      up = () => {
        s.held = false;
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
      };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }
  face(name, turn) {
    const s = this.seats.get(name);
    if (s && !s.held) s.aim = turn;
  }
  frame() {
    const now = performance.now(),
      dt = Math.min(0.05, (now - this.clock) / 1000),
      box = this.host.getBoundingClientRect(),
      W = Math.round(box.width),
      H = Math.round(box.height),
      pr = Math.min(devicePixelRatio, this.low ? 1.5 : 2);
    this.clock = now;
    this.t += dt;
    if (W !== this.W || H !== this.H || pr !== this.pr) {
      Object.assign(this, { W, H, pr });
      this.r.setPixelRatio(pr);
      this.r.setSize(W, H);
    }
    this.r.setScissor(0, 0, W, H);
    this.r.setClearColor(0, 0);
    this.r.clear();
    // One new character a frame, so a full line-up never freezes the page
    let built = false;
    for (const [name, s] of this.seats) {
      if (s.want && !built) {
        built = true;
        const g = makeToken(s.want, this.low ? 0.026 : 0.018, this.low ? 1 : 2);
        if (s.g) {
          s.scene.remove(s.g);
          this.drop(s.g);
        }
        g.userData.ring.visible = false;
        s.scene.add(g);
        s.g = g;
        s.want = null;
        s.at = this.t;
        if (s.cheer) mood(g, 'cheer', this.t, 1);
      }
      const el = this.host.querySelector(`[data-show="${name}"]`);
      if (!el || !s.g) continue;
      const b = el.getBoundingClientRect(),
        x = b.left - box.left,
        y = box.bottom - b.bottom;
      if (b.bottom < box.top || b.top > box.bottom || !b.width) continue;
      const age = Math.min(1, (this.t - s.at) / 0.45),
        pop = calm ? 1 : 1 + Math.sin(age * Math.PI * 2.4) * 0.16 * (1 - age);
      if (!s.held) {
        s.spin *= Math.exp(-3 * dt);
        s.turn += s.spin;
        const rest = (s.aim ?? 0.28) + Math.sin(this.t * 0.6 + s.floor.id) * 0.12;
        if (Math.abs(s.spin) < 0.002)
          s.turn += Math.atan2(Math.sin(rest - s.turn), Math.cos(rest - s.turn)) * (1 - Math.exp(-3.2 * dt));
      }
      // Someone with a lasting mood keeps showing it
      if (s.mood && this.t > (s.next ?? 0)) {
        mood(s.g, s.mood, this.t, 1.6);
        s.next = this.t + 1.7;
      }
      s.g.rotation.y = s.turn;
      s.g.scale.set(2 - pop, pop, 2 - pop);
      animate(s.g, this.t, dt);
      const a = b.width / b.height,
        // Room for tall hats and balloons, and never narrower than the disc
        d = Math.max(4.9, 3.6 / Math.min(1, a)) - s.close;
      s.cam.aspect = a;
      // Close up, the view drops a little so the whole disc stays in the picture
      const at = s.close ? 0.7 : 0.86;
      s.cam.position.set(0, at + 0.36, d);
      s.cam.lookAt(0, at, 0);
      s.cam.updateProjectionMatrix();
      this.r.setViewport(x, y, b.width, b.height);
      this.r.setScissor(x, y, b.width, b.height);
      // Neighbours may overlap: each one stands in front of those drawn before
      this.r.clearDepth();
      this.r.render(s.scene, s.cam);
    }
  }
}
