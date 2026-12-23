import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { ContactPass } from './contact.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Kit } from './kit.js';
import { makeToken, makeBuilding } from './actors.js';
import { Dice } from './dice.js';
import { SPACES, N, SIDE, DISTRICTS } from '../game/data.js';
import { drawTile } from './tiles.js';
import { MARK } from './icons.js';
import { landmark, townhouse, wheel, carGeo, piece, cage, corner } from './landmarks.js';
const L = 13.875,
  TW = 23.6 / 9,
  TOP = 0.3,
  V3 = (x, y, z) => new THREE.Vector3(x, y, z),
  PI = Math.PI;
export function pose(i) {
  const side = Math.floor(i / SIDE),
    k = i % SIDE,
    ry = (side * PI) / 2,
    u = k ? -L + 2.05 + (k - 0.5) * TW : -L,
    c = Math.cos(ry),
    s = Math.sin(ry);
  return { x: u * c + L * s, z: -u * s + L * c, ry, az: k ? ry : ry - PI / 4, corner: !k };
}
const local = (i, x, z, y = TOP) => {
  const p = pose(i),
    c = Math.cos(p.ry),
    s = Math.sin(p.ry);
  return V3(p.x + x * c + z * s, y, p.z - x * s + z * c);
};
const seeded = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
// Seamless grass and paving, painted once at start-up
function surface(kind) {
  const c = document.createElement('canvas'),
    S = 512;
  c.width = c.height = S;
  const x = c.getContext('2d'),
    r = seeded(31);
  x.fillStyle = kind === 'grass' ? '#e4ecd8' : '#8f8778';
  x.fillRect(0, 0, S, S);
  if (kind === 'grass')
    for (let i = 0; i < 9000; i++) {
      const v = (170 + r() * 85) | 0;
      x.fillStyle = `rgba(${v - 12},${v},${v - 40},.5)`;
      x.fillRect(r() * S, r() * S, 1.5, 3 + r() * 5);
    }
  else
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 9; i++) {
        const v = (222 + r() * 33) | 0;
        x.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
        x.beginPath();
        x.roundRect((i - (j % 2) / 2) * 64 + 1.5, j * 32 + 1.5, 61, 29, 4);
        x.fill();
      }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(kind === 'grass' ? 0.3 : 0.42);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const PAL = {
  day: {
    top: '#0c1418',
    mid: '#111b21',
    low: '#16232a',
    sun: '#fff0da',
    si: 3,
    hi: 1.15,
    hs: '#d3e6ee',
    hg: '#4a5a60',
    st: 0,
    ex: 1.05,
    az: 0.7,
    el: 0.95,
  },
};
export const TIMES = ['day', 'day', 'day', 'day'];
export class World {
  constructor(el, { low = false } = {}) {
    this.low = low;
    const r = (this.r = new THREE.WebGLRenderer({ antialias: low, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    el.append(r.domElement);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(38, 1, 2, 500);
    this.t = 0;
    this.tokens = [];
    this.build = {};
    this.owners = {};
    this.anim = [];
    this.shake = 0;
    this.now = { x: 0, y: 1, z: 0, d: 46, az: 0.5, el: 0.5 };
    this.goal = { ...this.now };
    this.rate = 2.6;
    this.user = { az: 0, el: 0, d: 1 };
    this.orbit = 0;
    this.sky();
    this.island();
    this.board();
    this.city();
    this.life();
    this.dice = new Dice(this.scene, 0.42);
    this.fx();
    this.post();
    this.input();
    this.setTime('day', true);
    this.box = el;
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
    this.clock = performance.now();
    this.run(true);
  }
  run(on) {
    if (this.on === on) return;
    this.on = on;
    this.clock = performance.now();
    this.box.style.visibility = on ? '' : 'hidden';
    this.r.setAnimationLoop(on ? () => this.frame() : null);
    if (on) this.resize();
  }
  sky() {
    this.u = {
      top: { value: new THREE.Color() },
      mid: { value: new THREE.Color() },
      low: { value: new THREE.Color() },
      st: { value: 0 },
      sd: { value: V3(0, 1, 0) },
      sc: { value: new THREE.Color() },
      t: { value: 0 },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(200, 40, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.u,
        vertexShader:
          'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,sd,sc;uniform float st,t;float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.5);}
      void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(low,mid,smoothstep(-.12,.2,y));c=mix(c,top,smoothstep(.12,.75,y));float s=max(dot(n,sd),0.);float m=min(c.r,min(c.g,c.b));c+=sqrt(m/6.25)-m;
      vec3 g=floor(n*130.);float k=h(g);vec3 f=fract(n*130.)-.5;float tw=.6+.4*sin(t*2.+k*90.);c+=st*step(.9925,k)*smoothstep(.32,0.,length(f))*tw*smoothstep(0.,.25,y)*1.6;gl_FragColor=vec4(c,1.);}`,
      }),
    );
    this.scene.add(this.dome);
    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(this.low ? 1024 : 4096);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -23;
    c.right = c.top = 23;
    c.near = 5;
    c.far = 110;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 3;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.scene.fog = new THREE.Fog('#fff', 400, 900);
    this.pm = new THREE.PMREMGenerator(this.r);
    this.env = {};
  }
  setTime(k, instant) {
    if (this.time === k) return;
    this.time = k;
    const p = PAL[k],
      C = new THREE.Color(),
      d = instant ? 0 : 3.5,
      col = (o, v) => {
        C.set(v);
        gsap.to(o, { r: C.r, g: C.g, b: C.b, duration: d });
      };
    const dir = V3(Math.sin(p.az) * Math.cos(p.el), Math.sin(p.el), Math.cos(p.az) * Math.cos(p.el));
    col(this.u.top.value, p.top);
    col(this.u.mid.value, p.mid);
    col(this.u.low.value, p.low);
    col(this.u.sc.value, p.sun);
    col(this.sun.color, p.sun);
    col(this.hemi.color, p.hs);
    col(this.hemi.groundColor, p.hg);
    col(this.scene.fog.color, p.mid);
    gsap.to(this.u.st, { value: p.st, duration: d });
    const cc = new THREE.Color('#ffffff');
    this.clouds.forEach(q => gsap.to(q.material.color, { r: cc.r, g: cc.g, b: cc.b, duration: d }));
    gsap.to(this.u.sd.value, { x: dir.x, y: dir.y, z: dir.z, duration: d });
    gsap.to(this.sun, { intensity: p.si, duration: d });
    gsap.to(this.sun.position, { x: dir.x * 55, y: dir.y * 55, z: dir.z * 55, duration: d });
    gsap.to(this.hemi, { intensity: p.hi, duration: d });
    gsap.to(this.r, { toneMappingExposure: p.ex, duration: d });
    if (this.lamps) gsap.to(this.lamps, { intensity: k === 'night' ? 60 : 0, duration: d });
    gsap.delayedCall(d, () => {
      if (this.time !== k) return;
      if (!this.env[k]) {
        const s = new THREE.Scene(),
          m = this.dome.clone();
        s.add(m);
        const f = new THREE.Mesh(
          new THREE.CircleGeometry(150, 24).rotateX(-PI / 2),
          new THREE.MeshBasicMaterial({ color: p.hg }),
        );
        f.position.y = -20;
        s.add(f);
        this.env[k] = this.pm.fromScene(s, 0.02, 0.1, 300).texture;
      }
      this.scene.environment = this.env[k];
      this.scene.environmentIntensity = 1.4;
    });
  }
  island() {
    const R = 18.1,
      sh = (e, rad) => {
        const s = new THREE.Shape(),
          a = e - rad;
        s.moveTo(-a, -e);
        s.lineTo(a, -e);
        s.absarc(a, -a, rad, -PI / 2, 0);
        s.lineTo(e, a);
        s.absarc(a, a, rad, 0, PI / 2);
        s.lineTo(-a, e);
        s.absarc(-a, a, rad, PI / 2, PI);
        s.lineTo(-e, -a);
        s.absarc(-a, -a, rad, PI, PI * 1.5);
        return s;
      };
    const ext = (e, rad, h, y, c, rough = 0.85, tex) => {
      const map = tex || c === '#7fa85a' ? surface(tex || 'grass') : null;
      const m = new THREE.Mesh(
        new THREE.ExtrudeGeometry(sh(e, rad), {
          depth: h,
          bevelSize: 0.16,
          bevelThickness: 0.12,
          bevelSegments: 3,
          curveSegments: 14,
        }).rotateX(-PI / 2),
        new THREE.MeshStandardMaterial({
          color: c,
          roughness: rough,
          map,
          bumpMap: map,
          bumpScale: map ? 1.2 : 0,
        }),
      );
      m.position.y = y;
      m.receiveShadow = true;
      this.scene.add(m);
      return m;
    };
    ext(R, 4, 0.5, -0.72, '#1a2b34', 0.7);
    ext(16.42, 2, 0.3, -0.32, '#0f1b22', 0.6);
    ext(11.4, 1.2, 0.2, -0.1, '#3d695b', 0.95);
    for (let e = 0; e < 4; e++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(e % 2 ? 0.5 : 19.5, e % 2 ? 18.5 : 0.5).rotateX(-PI / 2),
        new THREE.MeshStandardMaterial({ color: '#6f8a86', roughness: 0.95 }),
      );
      m.position.set([0, 9.5, 0, -9.5][e], 0.29, [9.5, 0, -9.5, 0][e]);
      m.receiveShadow = true;
      this.scene.add(m);
    }
    this.islets = [];
    this.clouds = [];
  }
  tree(k, x, z, s, rnd, y = -0.12) {
    const c = ['#5f9a52', '#7bb05a', '#e58a55', '#f0b0b8', '#4f8a5e'][(rnd() * 5) | 0];
    k.cyl('#6b4433', 0.07 * s, 0.13 * s, 1 * s, x, y + 0.5 * s, z, { n: 6 });
    for (const [a, b, d, r] of [
      [0, 1.25, 0, 0.5],
      [0.3, 1, 0.1, 0.36],
      [-0.28, 1.02, -0.12, 0.38],
      [0.05, 1.6, 0.05, 0.34],
    ])
      k.ball(c, r * s, x + a * s, y + b * s, z + d * s, { n: 9 });
  }
  board() {
    this.tiles = [];
    const wood = new THREE.MeshStandardMaterial({ color: '#16262f', roughness: 0.6 }),
      k = new Kit();
    SPACES.forEach((sp, i) => {
      const p = pose(i),
        g = new THREE.Group();
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.ry;
      const w = p.corner ? 4 : TW - 0.09,
        d = 4,
        c = document.createElement('canvas'),
        q = this.low ? 0.7 : 1.35;
      c.width = w * 128 * q;
      c.height = d * 128 * q;
      const x = c.getContext('2d');
      x.scale(128 * q, 128 * q);
      drawTile(x, sp, w, d);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 12;
      const top = new THREE.MeshStandardMaterial({ map: t, roughness: 0.82 }),
        m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), [wood, wood, top, wood, wood, wood]);
      m.position.y = TOP - 0.1;
      m.receiveShadow = m.castShadow = true;
      m.userData.i = i;
      g.add(m);
      g.userData = { mat: top, mesh: m };
      this.scene.add(g);
      this.tiles.push(g);
      if (sp.price) {
        k.at(p.x, 0, p.z, p.ry, q => {
          if (sp.kind === 'city') {
            q.rbox('#33604f', 2.3, 0.14, 1.7, 0, 0.24, -3.15, { rad: 0.05 });
          } else if (sp.kind === 'airport')
            q.at(
              0,
              0.03,
              -0.4,
              0,
              q => {
                q.box('#59646c', 2.6, 0.1, 1.75, 0, 0.25, -3.15);
                for (let n = 0; n < 5; n++) q.box('#ffffff', 0.26, 0.012, 0.05, -1 + n * 0.5, 0.307, -2.62);
                q.box('#e9eef0', 1.35, 0.34, 0.5, 0.45, 0.47, -3.65)
                  .box('#3d6f8f', 1.3, 0.17, 0.02, 0.45, 0.5, -3.39)
                  .box('#c5d0d6', 1.45, 0.05, 0.62, 0.45, 0.66, -3.63);
                q.cyl('#e9eef0', 0.1, 0.14, 1.1, -0.85, 0.85, -3.65, { n: 14 })
                  .cyl('#3d6f8f', 0.25, 0.19, 0.24, -0.85, 1.5, -3.65, { n: 14 })
                  .cyl('#e9eef0', 0.27, 0.27, 0.05, -0.85, 1.65, -3.65, { n: 14 })
                  .cyl('#c9371f', 0.015, 0.015, 0.28, -0.85, 1.8, -3.65, { n: 6 });
                q.at(-0.05, 0.47, -2.85, 1.2, z => {
                  z.cyl('#ffffff', 0.1, 0.1, 0.85, 0, 0.02, 0, { r: [PI / 2, 0, 0], n: 14 })
                    .ball('#ffffff', 0.1, 0, 0.02, 0.42, { s: [1, 1, 1.7], n: 14 })
                    .add(new THREE.ConeGeometry(0.1, 0.32, 14), '#ffffff', 0, 0.04, -0.56, {
                      r: [-PI / 2, 0, 0],
                    })
                    .box('#25455a', 0.13, 0.04, 0.09, 0, 0.08, 0.46);
                  for (const m of [-1, 1])
                    z.box('#e3e9ec', 0.62, 0.025, 0.2, m * 0.34, 0, -0.02, { r: [0, m * 0.42, 0] })
                      .cyl('#8b979e', 0.045, 0.045, 0.17, m * 0.28, -0.06, 0.06, { r: [PI / 2, 0, 0], n: 10 })
                      .box('#e3e9ec', 0.24, 0.02, 0.11, m * 0.13, 0.06, -0.6, { r: [0, m * 0.4, 0] });
                  z.box(
                    ['#c9371f', '#f0762b', '#d93a4a', '#3b6fd4'][Math.floor(i / SIDE)],
                    0.025,
                    0.28,
                    0.2,
                    0,
                    0.2,
                    -0.6,
                    { r: [0.35, 0, 0] },
                  );
                });
              },
              0.88,
            );
          else if (sp.icon === 'bolt') {
            q.rbox('#33604f', 2.2, 0.12, 1.7, 0, 0.26, -3.15);
            for (const [a, h] of [
              [-0.6, 1.9],
              [0.5, 2.3],
            ]) {
              q.cyl('#f7f9fa', 0.05, 0.09, h, a, 0.3 + h / 2, -3.15, { n: 10 }).ball(
                '#dfe6ea',
                0.1,
                a,
                0.3 + h,
                -3.08,
                { n: 10 },
              );
              for (let b = 0; b < 3; b++) {
                const t = b * 2.094 + a;
                q.box(
                  '#ffffff',
                  0.1,
                  0.8,
                  0.03,
                  a + Math.sin(t) * 0.42,
                  0.3 + h + Math.cos(t) * 0.42,
                  -3.02,
                  { r: [0, 0, -t] },
                );
              }
            }
          } else {
            q.rbox('#33604f', 2.2, 0.12, 1.7, 0, 0.26, -3.15);
            for (const u of [-1, 1])
              for (const z of [-3.5, -2.9])
                q.cyl('#7c8a92', 0.035, 0.045, 1.25, -0.45 + u * 0.28, 0.9, z, { n: 8 });
            q.cyl('#dfe7ea', 0.52, 0.52, 0.62, -0.45, 1.75, -3.2, { n: 24 })
              .cyl('#2f8fc4', 0.53, 0.53, 0.12, -0.45, 1.75, -3.2, { n: 24 })
              .add(new THREE.ConeGeometry(0.56, 0.3, 24), '#8ba0aa', -0.45, 2.2, -3.2)
              .cyl('#9aa8b0', 0.06, 0.06, 1.2, -0.45, 0.9, -3.2, { n: 8 });
            q.cyl('#b9c4c8', 0.5, 0.5, 0.2, 0.62, 0.4, -3.1, { n: 24 })
              .cyl('#4bb0dc', 0.44, 0.44, 0.03, 0.62, 0.5, -3.1, { n: 24 })
              .box('#dfe7ea', 0.1, 0.06, 0.95, 0.62, 0.56, -3.1);
          }
        });
      }
    });
    SPACES.forEach((sp, i) => {
      if (i % SIDE) return;
      const p = local(i, -3, 3, -0.1),
        a = pose(i);
      k.at(p.x, -0.1, p.z, a.ry - PI / 4, q => corner(q, sp.kind));
    });
    this.scene.add(k.build());
  }
  city() {
    const G = 0.3,
      k = new Kit(),
      R = 5.45,
      big = [
        [0, 7.15],
        [1, 9.6],
        [2, 7.15],
        [3, 9.6],
        [4, 7.15],
        [5, 9.6],
        [6, 7.15],
        [7, 9.6],
      ],
      order = ['italy', 'usa', 'germany', 'uk', 'china', 'france', 'israel', 'brazil'];
    const disc = (r0, r1, y, c, rough = 0.9) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(r0, r1, 96).rotateX(-PI / 2),
        new THREE.MeshStandardMaterial({ color: c, roughness: rough }),
      );
      m.position.y = y;
      m.receiveShadow = true;
      this.scene.add(m);
    };
    // The plaza, where the dice land, and the ring road around it
    disc(0, 3.62, G + 0.125, '#21363f', 0.8);
    disc(3.6, 4.82, G, '#48655f');
    disc(4.8, 4.88, G + 0.03, '#7f959a');
    disc(4.87, 6.03, G - 0.005, '#26353d');
    disc(6.02, 6.1, G + 0.03, '#7f959a');
    k.cyl('#6f878d', 3.62, 3.72, 0.13, 0, G + 0.025, 0, { n: 72 });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * 6.283;
      k.box('#9fb2b8', 0.035, 0.008, 0.32, Math.sin(a) * R, G + 0.025, Math.cos(a) * R, {
        r: [0, a + PI / 2, 0],
      });
    }
    for (let s = 0; s < 8; s++) {
      const a = ((s + 0.5) * PI) / 4;
      for (let j = -3; j < 4; j++)
        k.at(0, 0, 0, a, q => q.box('#c3d0d4', 0.085, 0.009, 0.95, j * 0.15, G + 0.027, R));
    }
    {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const im = new Image();
      im.onload = () => {
        c.getContext('2d').drawImage(im, 0, 0, 512, 512);
        t.needsUpdate = true;
      };
      im.src =
        'data:image/svg+xml,' +
        encodeURIComponent(
          MARK.replace(
            '<svg ',
            '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" ',
          ).replaceAll('currentColor', '#eaf2f5'),
        );
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(2.9, 2.9).rotateX(-PI / 2),
        new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8 }),
      );
      this.crest = m;
      m.position.y = G + 0.14;
      m.receiveShadow = true;
      this.scene.add(m);
    }
    big.forEach(([n, d], i) => {
      const a = (n * PI) / 4;
      k.at(Math.sin(a) * d, G, Math.cos(a) * d, a, q => landmark(q, order[i]), n % 2 ? 1 : 0.86);
    });
    // Rows of town houses between the landmarks, and trees along the road
    for (let s = 0; s < 8; s++)
      for (let j = 0; j < 2; j++) {
        const side = Math.floor((s + 1) / 2) % 4,
          u = (s % 2 ? -1 : 1) * (2.55 + j * 0.82),
          a = (side * PI) / 2;
        if (Math.abs(u) > 4.4) continue;
        const c = Math.cos(a),
          z = Math.sin(a),
          d = 8.35;
        k.at(u * c + d * z, G, -u * z + d * c, a + PI, q => townhouse(q, s * 3 + j));
      }
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) / 24) * 6.283,
        d = 6.35,
        near = (Math.abs(((a / (PI / 4) + 0.5) % 1) - 0.5) * PI) / 4;
      if (near < 0.13 || false) continue;
      const x = Math.sin(a) * d,
        z = Math.cos(a) * d;
      k.cyl('#8a6a50', 0.025, 0.035, 0.3, x, G + 0.15, z, { n: 6 }).ball(
        i % 2 ? '#6aa75f' : '#7db56a',
        0.2,
        x,
        G + 0.45,
        z,
        { s: [1, 1.15, 1], n: 11 },
      );
    }
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * 6.283,
        x = Math.sin(a) * 4.62,
        z = Math.cos(a) * 4.62;
      k.cyl('#3f4e56', 0.018, 0.026, 0.72, x, G + 0.36, z, { n: 8 }).ball('#ffe2a6', 0.065, x, G + 0.76, z, {
        glow: 1.7,
        n: 12,
      });
    }
    this.mill = wheel();
    this.mill.position.set(5.35, G, 8.05);
    this.mill.scale.setScalar(0.72);
    this.mill.rotation.y = PI + 0.35;
    this.scene.add(this.mill);
    this.scene.add(k.build());
    this.lamps = new THREE.PointLight('#ffb066', 0, 22, 1.6);
    this.lamps.position.set(0, 5, 0);
    this.scene.add(this.lamps);
    const n = this.low ? 10 : 18;
    this.cars = new THREE.InstancedMesh(
      carGeo(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1 }),
      n,
    );
    this.cars.castShadow = true;
    this.cars.frustumCulled = false;
    this.cd = Array.from({ length: n }, (_, i) => {
      this.cars.setColorAt(
        i,
        new THREE.Color(['#d9443a', '#f2f3f1', '#e9b23a', '#3b78c9', '#40505a', '#4fa08c'][i % 6]),
      );
      return { lane: i % 2 ? 1 : -1, a: (i / n) * 6.283 };
    });
    this.scene.add(this.cars);
  }
  life() {
    const rnd = seeded(9),
      n = this.low ? 24 : 44,
      SK = ['#f1c7a3', '#d9a06f', '#a8704a', '#7a4d33', '#e8b48c'],
      HR = ['#2a1d18', '#4b3022', '#15161a', '#8a5a33', '#b9b4ad'],
      TP = ['#c94f3f', '#2f7f86', '#e0b04a', '#40639c', '#f2efe8', '#7a5a8c', '#4e7a52', '#2c3640'],
      BT = ['#2b3a4d', '#4a4a4f', '#8a7355', '#1f2328', '#5d6f84'];
    const part = (g, cs) => {
        const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.8 }), n);
        for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(cs[(rnd() * cs.length) | 0]));
        m.castShadow = true;
        m.frustumCulled = false;
        this.scene.add(m);
        return m;
      },
      cap = (r, l, y) => new THREE.CapsuleGeometry(r, l, 4, 10).translate(0, y, 0);
    const torso = new THREE.CapsuleGeometry(0.048, 0.085, 5, 12).scale(1.18, 1, 0.78).translate(0, 0.285, 0),
      head = new THREE.SphereGeometry(0.043, 14, 12).scale(0.92, 1.12, 1).translate(0, 0.432, 0.004),
      hair = new THREE.SphereGeometry(0.047, 14, 10, 0, 6.284, 0, 1.75)
        .scale(0.95, 1.08, 1.04)
        .rotateX(-0.35)
        .translate(0, 0.441, -0.006);
    this.pp = {
      torso: part(torso, TP),
      hips: part(new THREE.CapsuleGeometry(0.042, 0.02, 4, 10).scale(1.1, 1, 0.8).translate(0, 0.205, 0), BT),
      head: part(head, SK),
      hair: part(hair, HR),
      legL: part(cap(0.021, 0.13, -0.09), BT),
      legR: part(cap(0.021, 0.13, -0.09), BT),
      armL: part(cap(0.0155, 0.1, -0.065), TP),
      armR: part(cap(0.0155, 0.1, -0.065), TP),
    };
    for (const [a, b] of [
      ['legL', 'hips'],
      ['legR', 'hips'],
      ['armL', 'torso'],
      ['armR', 'torso'],
    ])
      this.pp[a].instanceColor.array.set(this.pp[b].instanceColor.array);
    this.fd = Array.from({ length: n }, (_, i) => ({
      sq: i % 3 > 0,
      r: i % 3 ? 9.5 + rnd() * 0.2 : 3.95 + rnd() * 0.45,
      a: rnd() * 6.28,
      v: (0.24 + rnd() * 0.2) * (rnd() > 0.5 ? 1 : -1),
      p: rnd() * 6,
      k: 0.92 + rnd() * 0.22,
    }));
    this.boats = [];
    for (let i = 0; i < 0; i++) {
      const k = new Kit(),
        c = ['#e8628f', '#f4b93e', '#35b5a5', '#ff7a4a', '#a98bf0'][i];
      k.ball('#8a5a3c', 0.5, 0, 0, 0, { s: [0.7, 0.5, 1.5] })
        .box('#a06a45', 0.6, 0.05, 1.2, 0, 0.14, 0)
        .ball(c, 0.62, 0, 1.25, 0, { s: [0.8, 0.7, 1.35] })
        .lantern('#ffc05a', 0, 0.1, 0.85, 1.4);
      for (const s of [-1, 1]) k.cyl('#4b2b22', 0.015, 0.015, 0.9, s * 0.25, 0.55, 0, { n: 4 });
      k.box(c, 0.04, 0.5, 0.5, 0, 1.3, -0.95);
      const m = k.build();
      m.userData = {
        r: 17 + i * 3.6,
        y: 8.5 + i * 1.5,
        v: (0.05 + i * 0.008) * (i % 2 ? -1 : 1),
        a: i * 1.7,
      };
      this.scene.add(m);
      this.boats.push(m);
    }
    this.sl = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.17, 0.12, 0.32, 8),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ff9a45').multiplyScalar(2.2),
        transparent: true,
        opacity: 0,
      }),
      90,
    );
    this.sd = Array.from({ length: 90 }, () => ({
      x: (rnd() - 0.5) * 70,
      z: (rnd() - 0.5) * 70,
      y: rnd() * 34,
      v: 0.3 + rnd() * 0.5,
      p: rnd() * 6,
    }));
    this.scene.add(this.sl);
  }
  fx() {
    const g = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 18);
    this.coinMat = new THREE.MeshStandardMaterial({
      color: '#ffc94d',
      metalness: 0.85,
      roughness: 0.25,
      emissive: '#7a4200',
      emissiveIntensity: 0.5,
    });
    this.coinG = g;
    this.puffG = new THREE.SphereGeometry(0.13, 10, 8);
    this.puffM = new THREE.MeshStandardMaterial({
      color: '#9fb4bb',
      roughness: 1,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.beam = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ffd98a').multiplyScalar(1.5),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.beam.position.y = TOP + 0.015;
    this.scene.add(this.beam);
  }
  coins(a, b, n = 9, each) {
    return Promise.all(
      Array.from(
        { length: n },
        (_, i) =>
          new Promise(res => {
            const m = new THREE.Mesh(this.coinG, this.coinMat);
            m.castShadow = true;
            m.position.copy(a);
            m.scale.setScalar(0.01);
            this.scene.add(m);
            const o = { t: 0 },
              sx = (Math.random() - 0.5) * 1.4,
              sz = (Math.random() - 0.5) * 1.4,
              h = 2.2 + Math.random() * 1.2;
            gsap.to(m.scale, { x: 1, y: 1, z: 1, duration: 0.2, delay: i * 0.05 });
            gsap.to(m.rotation, { x: 9 + i, z: 7, duration: 0.95, delay: i * 0.05 });
            gsap.to(o, {
              t: 1,
              duration: 0.85,
              delay: i * 0.05,
              ease: 'power1.inOut',
              onUpdate: () => {
                const t = o.t,
                  w = Math.sin(t * PI);
                m.position.lerpVectors(a, b, t);
                m.position.x += sx * w;
                m.position.z += sz * w;
                m.position.y += w * h;
              },
              onComplete: () => {
                this.scene.remove(m);
                each?.(i);
                res();
              },
            });
          }),
      ),
    );
  }
  puff(p, n = 12, r = 1.3) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.puffG, this.puffM),
        a = (i / n) * 6.283;
      m.position.copy(p);
      this.scene.add(m);
      m.scale.setScalar(0.6 + Math.random() * 0.7);
      gsap.to(m.position, {
        x: p.x + Math.sin(a) * r,
        z: p.z + Math.cos(a) * r,
        y: p.y + Math.random() * 0.5,
        duration: 0.7,
        ease: 'power3.out',
      });
      gsap.to(m.scale, {
        x: 0,
        y: 0,
        z: 0,
        duration: 0.7,
        ease: 'power2.in',
        onComplete: () => this.scene.remove(m),
      });
    }
  }
  confetti(p, n = 60) {
    const cs = ['#ff6242', '#f4b93e', '#2fc4b2', '#fff0cf', '#a98bf0'];
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14, 0.2),
        new THREE.MeshBasicMaterial({ color: cs[i % 5], side: 2 }),
      );
      m.position.copy(p);
      this.scene.add(m);
      const a = Math.random() * 6.28,
        r = 1 + Math.random() * 3.4;
      gsap.to(m.rotation, { x: Math.random() * 20, y: Math.random() * 20, duration: 2.6 });
      gsap.to(m.position, {
        x: p.x + Math.sin(a) * r,
        z: p.z + Math.cos(a) * r,
        duration: 2.6,
        ease: 'power3.out',
      });
      gsap.to(m.position, {
        keyframes: [
          { y: p.y + 2.5 + Math.random() * 3, duration: 0.7, ease: 'power3.out' },
          { y: p.y - 0.3, duration: 1.9, ease: 'sine.in' },
        ],
        onComplete: () => {
          this.scene.remove(m);
          m.geometry.dispose();
          m.material.dispose();
        },
      });
    }
  }
  portrait(type, color) {
    const key = type + color;
    this.pc ??= {};
    if (this.pc[key]) return this.pc[key];
    const r = (this.pr ??= (() => {
        const q = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
        q.setSize(160, 160);
        q.toneMapping = THREE.NeutralToneMapping;
        return q;
      })()),
      s = new THREE.Scene(),
      c = new THREE.PerspectiveCamera(28, 1, 0.1, 20),
      g = makeToken(type, color),
      l = new THREE.DirectionalLight('#fff4e0', 3.2);
    g.userData.ring.visible = false;
    g.rotation.y = 0.45;
    l.position.set(2, 4, 5);
    s.add(g, l, new THREE.HemisphereLight('#dff0ff', '#b9a890', 1.9));
    c.position.set(0, 1.15, 3.5);
    c.lookAt(0, 0.68, 0);
    r.render(s, c);
    g.traverse(o => o.geometry?.dispose());
    return (this.pc[key] = r.domElement.toDataURL());
  }
  tokenAt(p) {
    return this.tokens[p].g.position.clone().add(V3(0, 0.8, 0));
  }
  tileAt(i) {
    return local(i, 0, 0, 1.5);
  }
  centre() {
    return V3(0, 2, 0);
  }
  sold() {}
  jail(id, on) {
    this.cages ??= {};
    if (!on) {
      const c = this.cages[id];
      if (c) {
        gsap.to(c.position, {
          y: 5,
          duration: 0.4,
          ease: 'power2.in',
          onComplete: () => this.scene.remove(c),
        });
        delete this.cages[id];
      }
      return;
    }
    if (this.cages[id]) return this.cages[id].position.copy(this.seat(id));
    const c = (this.cages[id] = cage());
    c.scale.setScalar(this.tokens.filter(t => t.pos === this.tokens[id].pos).length > 1 ? 0.8 : 1);
    c.position.copy(this.seat(id));
    c.rotation.y = pose(this.tokens[id].pos).ry;
    this.scene.add(c);
  }
  async lock(id, clank) {
    this.jail(id, true);
    const c = this.cages[id],
      y = c.position.y;
    c.position.y = y + 5;
    this.close(this.tokens[id].pos);
    await gsap.to(c.position, { y, duration: 0.42, ease: 'power3.in' });
    clank?.();
    this.shake = 0.35;
    this.puff(c.position, 12, 1);
    gsap.fromTo(c.scale, { y: c.scale.x * 0.86 }, { y: c.scale.x, duration: 0.5, ease: 'elastic.out(1,.4)' });
    await new Promise(r => setTimeout(r, 350));
  }
  spot(i, slot = 0, n = 1) {
    const c = pose(i).corner;
    if (n < 2) return local(i, 0, c ? -0.35 : -0.75);
    const k = Math.min(n, 6),
      col = slot % 3,
      row = (slot / 3) | 0,
      w = c ? 1.15 : 0.88;
    return local(i, (col - (Math.min(k, 3) - 1) / 2) * w, (c ? -0.75 : -0.78) + row * 1.05);
  }
  seat(id) {
    const t = this.tokens[id],
      same = this.tokens.filter(x => x && !x.gone && x.pos === t.pos);
    return this.spot(t.pos, same.indexOf(t), same.length);
  }
  addTokens(ps) {
    this.tokens.forEach(t => this.scene.remove(t.g));
    Object.values(this.cages || {}).forEach(c => this.scene.remove(c));
    this.cages = {};
    Object.keys(this.build).forEach(i => this.clearBuild(i));
    Object.values(this.owners).forEach(o => this.scene.remove(o));
    this.owners = {};
    this.tokens = ps.map(p => ({ g: makeToken(p.token, p.color), pos: p.pos, id: p.id, gone: p.out }));
    this.tokens.forEach(t => {
      this.scene.add(t.g);
      t.g.visible = !t.gone;
    });
    this.shuffle(true);
  }
  shuffle(now) {
    this.tokens.forEach((t, id) => {
      if (t.gone || t.busy) return;
      const p = this.seat(id),
        ry = pose(t.pos).ry + PI / 2;
      if (now) {
        t.g.position.copy(p);
        t.g.rotation.y = ry;
      } else gsap.to(t.g.position, { x: p.x, z: p.z, y: p.y, duration: 0.4, ease: 'power2.out' });
    });
  }
  async hop(id, steps, tick) {
    const t = this.tokens[id],
      dir = Math.sign(steps),
      inner = t.g.userData.inner;
    t.busy = true;
    const n = Math.abs(steps),
      dur = n > 12 ? 0.13 : 0.27;
    for (let s = 1; s <= n; s++) {
      t.pos = (t.pos + dir + N) % N;
      if (s === n) t.busy = false;
      const p = s === n ? this.seat(id) : this.spot(t.pos),
        a = t.g.position.clone(),
        o = { t: 0 };
      let ry = pose(t.pos).ry + PI / 2 - (dir < 0 ? PI : 0);
      const c = t.g.rotation.y;
      ry = c + Math.atan2(Math.sin(ry - c), Math.cos(ry - c));
      this.follow(t.pos, n > 12 ? 22 : 18);
      gsap.to(t.g.rotation, { y: ry, duration: dur });
      gsap.fromTo(
        inner.scale,
        { x: 1.28, y: 0.86, z: 1.28 },
        { x: 1.04, y: 1.24, z: 1.04, duration: dur * 0.45, yoyo: true, repeat: 1 },
      );
      await gsap.to(o, {
        t: 1,
        duration: dur,
        ease: 'sine.inOut',
        onUpdate: () => {
          t.g.position.lerpVectors(a, p, o.t);
          t.g.position.y += Math.sin(o.t * PI) * 0.75;
        },
      });
      tick?.(s, n);
      if (n <= 12) {
        const m = this.tiles[t.pos];
        gsap.fromTo(m.position, { y: -0.07 }, { y: 0, duration: 0.35, ease: 'back.out(4)' });
      }
    }
    inner.scale.setScalar(1.12);
    gsap.fromTo(
      inner.scale,
      { x: 1.35, y: 0.8, z: 1.35 },
      { x: 1.12, y: 1.12, z: 1.12, duration: 0.5, ease: 'elastic.out(1.1,.45)' },
    );
    this.puff(t.g.position, 8, 0.8);
    if (dir < 0) t.g.rotation.y = pose(t.pos).ry + PI / 2;
    this.shuffle();
  }
  async drift(id, to) {
    const t = this.tokens[id];
    t.busy = true;
    await gsap.to(t.g.position, { y: 5, duration: 0.7, ease: 'power2.in' });
    t.pos = to;
    this.follow(to, 17);
    t.busy = false;
    const p = this.seat(id);
    await gsap.to(t.g.position, { x: p.x, z: p.z, duration: 1, ease: 'power2.inOut' });
    await gsap.to(t.g.position, { y: p.y, duration: 0.5, ease: 'bounce.out' });
    t.g.rotation.y = pose(to).ry + PI / 2;
    this.puff(p);
    this.shuffle();
  }
  leave(id) {
    const t = this.tokens[id];
    t.gone = true;
    gsap.to(t.g.position, { y: 14, duration: 2, ease: 'power2.in' });
    gsap.to(t.g.rotation, { y: '+=9', duration: 2 });
    gsap.to(t.g.scale, {
      x: 0,
      y: 0,
      z: 0,
      duration: 2,
      ease: 'power3.in',
      onComplete: () => (t.g.visible = false),
    });
  }
  setOwner(i, color, pawned) {
    if (this.owners[i]) {
      this.scene.remove(this.owners[i]);
      delete this.owners[i];
    }
    this.tiles[i].userData.mat.color.set(pawned ? '#6a7a84' : '#fff');
    if (!color) return;
    const k = new Kit();
    k.rbox(color, 2.4, 0.26, 0.46, 0, 0, 0, { rad: 0.05 });
    const m = k.build(),
      p = local(i, 0, 2.27, TOP - 0.08);
    m.position.copy(p);
    m.rotation.y = pose(i).ry;
    this.scene.add(m);
    this.owners[i] = m;
  }
  clearBuild(i) {
    if (this.build[i]) {
      this.scene.remove(this.build[i]);
      this.build[i].traverse(o => o.geometry?.dispose());
      delete this.build[i];
    }
  }
  // Pieces stand on the coloured band so they can be counted; the matching building stands on the lot behind
  pieces(i, level, from = 0) {
    const g = new THREE.Group(),
      hotel = level === 5,
      n = hotel ? 1 : level;
    for (let j = 0; j < n; j++) {
      const m = piece(hotel);
      m.position.set((j - (n - 1) / 2) * 0.5, 0, 0);
      m.userData.fresh = j >= from;
      g.add(m);
    }
    const p = local(i, 0, -1.66, TOP);
    g.position.copy(p);
    g.rotation.y = pose(i).ry;
    return g;
  }
  async setBuild(i, level, owner, animate) {
    const was = this.build[i]?.userData.level ?? 0;
    this.clearBuild(i);
    if (level == null || SPACES[i].kind !== 'city') return;
    const root = new THREE.Group(),
      m = makeBuilding(level, SPACES[i].district, DISTRICTS[SPACES[i].district].color, owner),
      p = local(i, 0, -3.15, 0.31),
      pc = this.pieces(i, level, level === 5 ? 0 : was);
    m.position.copy(p);
    m.rotation.y = pose(i).ry;
    root.userData = { level, owner };
    root.add(m, pc);
    this.scene.add(root);
    this.build[i] = root;
    if (!animate) return;
    m.scale.set(1, 0.001, 1);
    const up = level > was,
      fresh = pc.children.filter(c => c.userData.fresh);
    if (up && level === 5) {
      const old = this.pieces(i, 4, 9);
      root.add(old);
      pc.visible = false;
      await Promise.all(
        old.children.map((c, j) =>
          gsap
            .timeline()
            .to(c.position, { y: 0.55, duration: 0.22, ease: 'power2.out', delay: j * 0.05 })
            .to(c.position, { x: 0, duration: 0.2, ease: 'power2.in' }),
        ),
      );
      root.remove(old);
      pc.visible = true;
    }
    if (up) {
      fresh.forEach(c => {
        c.position.y = 4.5;
        c.rotation.y = PI * 1.5;
      });
      await Promise.all(
        fresh.map((c, j) => {
          const T = gsap.timeline({ delay: j * 0.1 });
          return T.to(c.position, { y: 0, duration: 0.42, ease: 'power2.in' }, 0)
            .to(c.rotation, { y: 0, duration: 0.42, ease: 'power1.out' }, 0)
            .add(() => {
              this.shake = level > 4 ? 0.28 : 0.1;
              this.puff(pc.position.clone().add(V3(0, 0.1, 0)), level > 4 ? 12 : 6, level > 4 ? 1.1 : 0.6);
            })
            .to(c.scale, { x: 1.25, y: 0.62, z: 1.25, duration: 0.07 })
            .to(c.scale, { x: 1, y: 1, z: 1, duration: 0.45, ease: 'elastic.out(1.1,.42)' });
        }),
      );
    }
    this.puff(p, 14, 1.4);
    await gsap.to(m.scale, { y: 1, duration: level === 5 ? 0.7 : 0.45, ease: 'back.out(1.6)' });
  }
  glow(i) {
    if (i == null) return gsap.to(this.beam.material, { opacity: 0, duration: 0.3 });
    const p = pose(i);
    this.beam.position.set(p.x, TOP + 0.015, p.z);
    this.beam.rotation.y = p.ry;
    this.beam.scale.set(p.corner ? 4 : TW, 1, 4);
    gsap.killTweensOf(this.beam.material);
    gsap.fromTo(this.beam.material, { opacity: 0.55 }, { opacity: 0.14, duration: 1.1 });
  }
  shot(g, rate = 2.6) {
    Object.assign(this.goal, g);
    if (g.az != null)
      this.goal.az = this.now.az + Math.atan2(Math.sin(g.az - this.now.az), Math.cos(g.az - this.now.az));
    this.rate = rate;
    this.orbit = 0;
    Object.assign(this.user, { az: 0, el: 0, d: 1 });
  }
  follow(i, d = 18) {
    const p = local(i, 0.6, -1.7, 1);
    this.shot({ x: p.x, y: p.y, z: p.z, d: d * this.fit, az: pose(i).az - 0.22, el: 0.56 }, 3);
  }
  close(i) {
    const p = local(i, this.fit > 1.2 ? 0 : 1.6, -2.3, 1.15);
    this.shot({ x: p.x, y: p.y, z: p.z, d: 14 * this.fit, az: pose(i).az + 0.16, el: 0.46 }, 2.8);
  }
  plaza() {
    this.shot({ x: 0, y: 0.3, z: 0, d: 12.5 * this.fit, az: this.now.az + 0.35, el: 0.95 }, 4.5);
  }
  overview() {
    this.shot(
      { x: 0, y: 0, z: 0, d: 53 * this.fit, az: (Math.round(this.goal.az / (PI / 2)) * PI) / 2, el: 1.02 },
      2,
    );
  }
  title() {
    this.shot({ x: 0, y: 1.6, z: 0, d: 41 * this.fit, az: 0.7, el: 0.36 }, 1.6);
    this.orbit = 0.05;
  }
  input() {
    const c = this.r.domElement,
      ps = new Map();
    let moved = 0,
      pinch = 0;
    c.style.touchAction = 'none';
    const ray = new THREE.Raycaster(),
      v = new THREE.Vector2();
    c.onpointerdown = e => {
      ps.set(e.pointerId, [e.clientX, e.clientY]);
      moved = 0;
      c.setPointerCapture(e.pointerId);
    };
    c.onpointermove = e => {
      const o = ps.get(e.pointerId);
      if (!o) return;
      const dx = e.clientX - o[0],
        dy = e.clientY - o[1];
      moved += Math.abs(dx) + Math.abs(dy);
      ps.set(e.pointerId, [e.clientX, e.clientY]);
      if (ps.size === 1) {
        this.user.az -= dx * 0.005;
        this.user.el = THREE.MathUtils.clamp(this.user.el + dy * 0.004, -0.9, 1);
      } else {
        const [a, b] = [...ps.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.zoom(pinch / d);
        pinch = d;
      }
    };
    c.onpointerup = c.onpointercancel = e => {
      ps.delete(e.pointerId);
      pinch = 0;
      if (moved < 7 && e.type === 'pointerup') {
        v.set((e.clientX / this.W) * 2 - 1, 1 - (e.clientY / this.H) * 2);
        ray.setFromCamera(v, this.cam);
        const h = ray.intersectObjects(this.tiles.map(t => t.userData.mesh))[0];
        if (h) this.onTile?.(h.object.userData.i);
      }
    };
    c.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        this.zoom(1 + e.deltaY * 0.001);
      },
      { passive: false },
    );
  }
  zoom(k) {
    this.user.d = THREE.MathUtils.clamp(this.user.d * k, 0.5, Math.max(1.1, (62 * this.fit) / this.goal.d));
  }
  screen(p) {
    const v = p.clone().project(this.cam);
    return [((v.x + 1) / 2) * this.W, ((1 - v.y) / 2) * this.H];
  }
  post() {
    if (this.low) return;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.fxc = new EffectComposer(this.r, rt);
    this.fxc.addPass(new RenderPass(this.scene, this.cam));
    this.ao = new ContactPass(this.scene, this.cam, () => [this.dome, this.beam, this.sl, ...this.clouds]);
    this.fxc.addPass(this.ao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.55, 1.2);
    this.fxc.addPass(this.bloom);
    this.fxc.addPass(new OutputPass());
    this.lens = [
      [1, 0],
      [0, 1],
    ].map(([x, y]) => {
      const p = new ShaderPass({
        uniforms: {
          tDiffuse: { value: null },
          px: { value: new THREE.Vector2() },
          dir: { value: new THREE.Vector2(x, y) },
          amt: { value: 1 },
          fin: { value: y },
        },
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec2 px,dir;uniform float amt,fin;void main(){float k=smoothstep(.27,.55,abs(u.y-.47))*amt;vec4 c=vec4(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);c+=texture2D(tDiffuse,u+dir*px*float(i)*k*1.15)*g;w+=g;}c/=w;if(fin>.5){vec2 q=u-.5;float l=dot(c.rgb,vec3(.3,.59,.11));c.rgb=mix(vec3(l),c.rgb,1.1);}gl_FragColor=c;}`,
      });
      this.fxc.addPass(p);
      return p;
    });
  }
  resize() {
    const w = (this.W = this.box.clientWidth || innerWidth),
      h = (this.H = this.box.clientHeight || innerHeight),
      pr = Math.min(devicePixelRatio, this.low ? 1.25 : this.cap || 1.75);
    this.r.setPixelRatio(pr);
    this.r.setSize(w, h);
    this.fxc?.setPixelRatio(pr);
    this.fxc?.setSize(w, h);
    this.lens?.forEach(p => p.uniforms.px.value.set(1 / w, 1 / h));
    const side = this.hud && w > 900 ? 340 : 0,
      a = (w - side) / h;
    this.cam.aspect = w / h;
    this.fit = Math.max(1, Math.min(2.1, 1.45 / a));
    side ? this.cam.setViewOffset(w, h, side / 2, 0, w, h) : this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }
  // Drops picture detail in steps if a computer cannot keep up, and never the game itself
  pace(dt) {
    this.slow = (this.slow || 0) * 0.98 + (dt > 0.026 ? 0.02 : 0);
    if (this.slow > 0.6 && !document.hidden) {
      this.slow = -1.5;
      if ((this.cap || 1.75) > 1) {
        this.cap = (this.cap || 1.75) > 1.3 ? 1.25 : 1;
        this.resize();
      } else if (this.ao?.enabled) this.ao.enabled = false;
      else if (this.lens?.[0].enabled) this.lens.forEach(p => (p.enabled = false));
    }
  }
  frame() {
    const n = performance.now(),
      dt = Math.min(0.05, (n - this.clock) / 1000);
    this.clock = n;
    this.pace(dt);
    const t = (this.t += dt);
    this.u.t.value = t;
    this.frames = (this.frames || 0) + 1;
    if (this.orbit) this.goal.az += this.orbit * dt;
    const k = 1 - Math.exp(-this.rate * dt),
      c = this.now,
      g = this.goal;
    for (const q of ['x', 'y', 'z', 'd', 'az', 'el']) c[q] += (g[q] - c[q]) * k;
    const az = c.az + this.user.az + Math.sin(t * 0.23) * 0.015,
      el = THREE.MathUtils.clamp(c.el + this.user.el + Math.sin(t * 0.31) * 0.008, 0.1, 1.5),
      d = c.d * this.user.d;
    this.shake *= Math.exp(-7 * dt);
    const s = this.shake;
    this.cam.position.set(
      c.x + d * Math.sin(az) * Math.cos(el) + Math.sin(t * 61) * s,
      c.y + d * Math.sin(el) + Math.sin(t * 73) * s,
      c.z + d * Math.cos(az) * Math.cos(el),
    );
    this.cam.lookAt(c.x, c.y, c.z);
    this.lens?.forEach(p => (p.uniforms.amt.value = THREE.MathUtils.clamp(1.05 - d * 0.03, 0, 0.75)));
    this.mill.userData.turn(t * 0.16);
    this.crest.rotation.y = az;
    this.dome.position.copy(this.cam.position);
    {
      const m = (this._cm ??= new THREE.Object3D());
      this.cd.forEach((c, i) => {
        c.a += c.lane * dt * 0.13;
        const d = 5.45 + c.lane * 0.28;
        m.position.set(Math.sin(c.a) * d, 0.303, Math.cos(c.a) * d);
        m.rotation.y = c.a + (c.lane * PI) / 2;
        m.updateMatrix();
        this.cars.setMatrixAt(i, m.matrix);
      });
      this.cars.instanceMatrix.needsUpdate = true;
    }
    this.clouds.forEach(q => {
      const u = q.userData;
      u.a += u.v * dt;
      q.position.x = Math.sin(u.a) * u.d;
      q.position.z = Math.cos(u.a) * u.d;
    });
    this.islets.forEach((m, i) => (m.position.y += Math.sin(t * 0.4 + i) * 0.002));
    this.boats.forEach((b, i) => {
      const u = b.userData;
      u.a += u.v * dt;
      b.position.set(Math.sin(u.a) * u.r, u.y + Math.sin(t + i) * 0.2, Math.cos(u.a) * u.r);
      b.rotation.set(0, u.a + (u.v > 0 ? PI / 2 : -PI / 2), Math.sin(t * 0.8 + i) * 0.05);
    });
    const m = (this._m ??= new THREE.Object3D()),
      root = (this._rt ??= new THREE.Matrix4()),
      T = (this._tm ??= new THREE.Matrix4()),
      one = V3(1, 1, 1),
      q0 = (this._q ??= new THREE.Quaternion()),
      UP = V3(0, 1, 0),
      RX = V3(1, 0, 0);
    this.fd.forEach((f, i) => {
      let x, z, ry;
      if (f.sq) {
        const per = 8 * f.r;
        f.a += f.v * dt;
        const u = (((f.a % per) + per) % per) / (2 * f.r),
          e = u | 0,
          v = (u - e) * 2 - 1,
          r = f.r;
        [x, z] = [
          [v * r, r],
          [r, -v * r],
          [-v * r, -r],
          [-r, v * r],
        ][e];
        ry = PI / 2 + (e * PI) / 2;
      } else {
        f.a += (f.v / f.r) * dt;
        x = Math.sin(f.a) * f.r;
        z = Math.cos(f.a) * f.r;
        ry = f.a + PI / 2;
      }
      if (f.v < 0) ry += PI;
      const w = t * Math.abs(f.v) * 26 + f.p,
        sw = Math.sin(w) * 0.55;
      root.compose(
        m.position.set(x, 0.315 + Math.abs(Math.cos(w)) * 0.008, z),
        q0.setFromAxisAngle(UP, ry),
        m.scale.setScalar(f.k * 1.15),
      );
      for (const k of ['torso', 'hips', 'head', 'hair']) this.pp[k].setMatrixAt(i, root);
      for (const [k, X, Y, g] of [
        ['legL', -0.024, 0.19, sw],
        ['legR', 0.024, 0.19, -sw],
        ['armL', -0.066, 0.35, -sw * 0.8],
        ['armR', 0.066, 0.35, sw * 0.8],
      ])
        this.pp[k].setMatrixAt(
          i,
          T.compose(m.position.set(X, Y, 0), q0.setFromAxisAngle(RX, g), one).premultiply(root),
        );
    });
    for (const k in this.pp) this.pp[k].instanceMatrix.needsUpdate = true;
    m.scale.setScalar(1);
    m.quaternion.identity();
    this.sl.material.opacity = Math.min(1, this.u.st.value * 1.2);
    this.sl.visible = this.sl.material.opacity > 0.1;
    if (this.sl.visible) {
      this.sd.forEach((q, i) => {
        q.y += q.v * dt;
        if (q.y > 34) q.y = -6;
        m.position.set(q.x + Math.sin(t * 0.3 + q.p) * 1.2, q.y, q.z);
        m.updateMatrix();
        this.sl.setMatrixAt(i, m.matrix);
      });
      this.sl.instanceMatrix.needsUpdate = true;
    }
    this.tokens.forEach((q, i) => {
      q.g.userData.inner.position.y = Math.sin(t * 2.2 + i) * 0.025 + 0.03;
      const on = i === this.active;
      q.g.userData.ring.scale.setScalar(on ? 1.12 + Math.sin(t * 4) * 0.08 : 0.85);
      q.g.userData.ring.material.opacity = on ? 0.95 : 0.35;
    });
    this.fxc ? this.fxc.render() : this.r.render(this.scene, this.cam);
  }
}
export { local };
