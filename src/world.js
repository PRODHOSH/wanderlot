import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { ContactPass } from './contact.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit } from './kit.js';
import { makeBuilding } from './actors.js';
import { animate, makeToken, mood } from './characters.js';
import { airport, balloon, box, crate, helicopter, lounger, makeJet, note, town } from './props.js';
import { Dice } from './dice.js';
import { SPACES, N, SIDE, DISTRICTS } from '../game/data.js';
import { drawTile, glyph, pic, KIND } from './tiles.js';
import { MARK } from './icons.js';
import { landmark, palm, townhouse, wheel, carGeo, piece, cage, corner } from './landmarks.js';
const L = 13.875,
  TW = 23.6 / 9,
  TOP = 0.3,
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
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
    top: '#2f7fb5',
    mid: '#8cc7dc',
    low: '#cfe9e6',
    sun: '#ffeccb',
    si: 2.15,
    hi: 0.62,
    hs: '#dcf0f8',
    hg: '#7c9a86',
    st: 0,
    ex: 1.24,
    az: 0.7,
    el: 0.95,
  },
};
export const TIMES = ['day', 'day', 'day', 'day'];
// A board space: its five plain sides are one draw call and its printed top another
const slab = (w, d) => {
  const g = new THREE.BoxGeometry(w, 0.2, d),
    ix = [...g.index.array];
  g.setIndex([...ix.slice(0, 12), ...ix.slice(18), ...ix.slice(12, 18)]);
  g.clearGroups();
  g.addGroup(0, 30, 0);
  g.addGroup(30, 6, 1);
  return g;
};
export class World {
  constructor(el, { low = false } = {}) {
    this.low = low;
    const r = (this.r = new THREE.WebGLRenderer({ antialias: low, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    // Phones redraw the shadows every second frame
    r.shadowMap.autoUpdate = !low;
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
    this.sea();
    this.island();
    this.board();
    this.city();
    this.decks();
    this.life();
    this.air();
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
      this.scene.environmentIntensity = 0.5;
    });
  }
  // One flat disc of water. The shader draws slow ripples, foam at the beach and haze at the horizon.
  sea() {
    this.water = { t: { value: 0 }, haze: { value: new THREE.Color('#a9d6e2') } };
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(190, 64).rotateX(-PI / 2),
      new THREE.ShaderMaterial({
        uniforms: this.water,
        vertexShader:
          'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `varying vec3 p;uniform float t;uniform vec3 haze;
      float edge(vec2 q){vec2 d=abs(q)-14.4;return length(max(d,0.))+min(max(d.x,d.y),0.)-4.4;}
      void main(){vec2 q=p.xz;float e=edge(q),far=length(q);
      float w=sin(q.x*.9+t*.7+sin(q.y*.7+t*.4)*1.3)*sin(q.y*1.1-t*.6+sin(q.x*.6-t*.3)*1.4);
      vec3 c=mix(vec3(.16,.62,.62),vec3(.035,.29,.42),smoothstep(0.,16.,e));
      c+=smoothstep(.72,.98,w)*.1*smoothstep(90.,15.,far);
      float f=e-.55-sin(t*.8+q.x*.5+q.y*.4)*.22;
      c=mix(c,vec3(.93,.98,.96),smoothstep(.16,.02,abs(f))*.65+smoothstep(.45,0.,e)*.5);
      c=mix(c,haze,smoothstep(35.,150.,far));gl_FragColor=vec4(c,1.);}`,
      }),
    );
    m.position.y = -0.95;
    this.scene.add(m);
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
    ext(R + 0.7, 4.4, 0.3, -1.2, '#e2c48d', 1);
    ext(R, 4, 0.5, -0.72, '#f0dcae', 0.95);
    ext(16.42, 2, 0.3, -0.32, '#fbf6ea', 0.55);
    ext(11.4, 1.2, 0.2, -0.1, '#7fa85a', 0.95);
    for (let e = 0; e < 4; e++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(e % 2 ? 0.5 : 19.5, e % 2 ? 18.5 : 0.5).rotateX(-PI / 2),
        new THREE.MeshStandardMaterial({ color: '#e6d9b8', roughness: 0.95 }),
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
    const wood = new THREE.MeshStandardMaterial({ color: '#e9e0cb', roughness: 0.6 }),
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
      const img = new Image();
      img.onload = () => {
        drawTile(x, sp, w, d, img);
        t.needsUpdate = true;
      };
      img.src = pic(sp);
      const top = new THREE.MeshStandardMaterial({ map: t, roughness: 0.82 }),
        m = new THREE.Mesh(slab(w, d), [wood, top]);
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
            q.rbox('#8fbf6a', 2.3, 0.14, 1.7, 0, 0.24, -3.15, { rad: 0.05 });
          } else if (sp.kind === 'airport')
            q.at(0, 0.03, -3.18, 0, z =>
              airport(z, ['#e04a30', '#1f9d6b', '#6a55c9', '#e5a61f'][Math.floor(i / SIDE)]),
            );
          else if (sp.icon === 'bolt') {
            q.rbox('#8fbf6a', 2.2, 0.12, 1.7, 0, 0.26, -3.15);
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
            q.rbox('#8fbf6a', 2.2, 0.12, 1.7, 0, 0.26, -3.15);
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
    // Palms and parasols along the beach, kept low so they never hide a space
    [3, 7, 13, 17, 23, 27, 33, 37].forEach((i, j) => {
      const p = local(i, j % 2 ? 0.8 : -0.6, 3.25);
      k.at(p.x, -0.1, p.z, pose(i).ry, q => {
        if (j % 2) return palm(q, 0, 0, 1.25);
        q.cyl('#fbf6ea', 0.03, 0.03, 1.05, 0, 0.5, 0, { n: 8 })
          .add(new THREE.ConeGeometry(0.72, 0.34, 10), KIND.vacation, 0, 1.08, 0)
          .rbox(['#e04a30', '#f4b93e'][(j >> 1) % 2], 0.42, 0.03, 0.95, 0.85, 0.05, 0.05, { rad: 0.01 });
      });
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
    disc(0, 3.62, G + 0.125, '#1f5561', 0.75);
    disc(3.6, 4.82, G, '#e2d5b6');
    disc(4.8, 4.88, G + 0.03, '#f4eedd');
    disc(4.87, 6.03, G - 0.005, '#4a5a63');
    disc(6.02, 6.1, G + 0.03, '#f4eedd');
    k.cyl('#c9b98f', 3.62, 3.72, 0.13, 0, G + 0.025, 0, { n: 72 });
    // A low brass rim keeps the dice in the plaza
    k.torus('#d9a441', 3.5, 0.1, 0, G + 0.2, 0, { r: [PI / 2, 0, 0], s: [1, 1, 1.7], n: 96 });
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
        if (Math.abs(u) > 4.4 || s === 2 || s === 6) continue; // the two card decks stand here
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
    k.at(0, G, 0, 0, town);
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
  // The two card decks, each a stack on its own little stand facing the board
  decks() {
    this.deck = {};
    const W = 1.5,
      H = 2,
      edge = new THREE.MeshStandardMaterial({ color: '#f3ead6', roughness: 0.8 });
    [
      ['surprise', 1],
      ['treasure', 3],
    ].forEach(([kind, side]) => {
      const c = document.createElement('canvas');
      c.width = 384;
      c.height = 512;
      const x = c.getContext('2d');
      x.fillStyle = '#fbf6ea';
      x.fillRect(0, 0, 384, 512);
      x.fillStyle = { surprise: '#6a55c9', treasure: '#c98a1b' }[kind];
      x.beginPath();
      x.roundRect(22, 22, 340, 468, 26);
      x.fill();
      x.strokeStyle = 'rgba(255,255,255,.5)';
      x.lineWidth = 5;
      x.setLineDash([16, 12]);
      x.beginPath();
      x.roundRect(42, 42, 300, 428, 16);
      x.stroke();
      glyph(x, kind, 192, 256, 104, '#fff');
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const back = new THREE.MeshStandardMaterial({ map, roughness: 0.55 }),
        mats = [edge, edge, back, edge, edge, edge],
        g = new THREE.Group(),
        stand = new Kit()
          .rbox('#fbf6ea', W + 0.5, 0.2, H + 0.5, 0, 0.1, 0, { rad: 0.07 })
          .rbox(KIND[kind], W + 0.28, 0.08, H + 0.28, 0, 0.22, 0, { rad: 0.03 })
          .build();
      g.add(stand);
      for (let i = 0; i < 7; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(W, 0.045, H), mats);
        m.position.set(Math.sin(i * 5) * 0.025, 0.29 + i * 0.052, Math.cos(i * 3) * 0.025);
        m.rotation.y = Math.sin(i * 7) * 0.035;
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
      const a = (side * PI) / 2,
        u = 2.95,
        d = 8.35;
      g.position.set(u * Math.cos(a) + d * Math.sin(a), 0.3, -u * Math.sin(a) + d * Math.cos(a));
      g.rotation.y = a;
      this.scene.add(g);
      const lit = new THREE.MeshBasicMaterial({ map, color: '#e4e4e4' });
      this.deck[kind] = { g, a, fly: [edge, edge, lit, edge, edge, edge] };
    });
  }
  // A gift or a chest lands beside the piece, shakes and bursts open, and the card inside flies to the camera
  async draw(kind, id) {
    const i = this.tokens[id].pos,
      { fly } = this.deck[kind],
      b = box(kind),
      at = local(i, 0, 1.05);
    b.position.copy(at);
    b.rotation.y = pose(i).ry;
    b.scale.setScalar(0.94);
    this.scene.add(b);
    const p = local(i, 0, 0.2, 1.1);
    this.shot({ x: p.x, y: p.y, z: p.z, d: 10.5 * this.fit, az: pose(i).az + 0.2, el: 0.42 }, 4.5);
    await gsap.from(b.position, { y: 7, duration: 0.42, ease: 'power2.in' });
    this.puff(at, 9, 1.1);
    this.shake = 0.14;
    mood(this.tokens[id].g, 'cheer', this.t, 1.4);
    await gsap
      .timeline()
      .to(b.scale, { x: 1.08, y: 0.76, z: 1.08, duration: 0.08 })
      .to(b.scale, { x: 0.94, y: 0.94, z: 0.94, duration: 0.24, ease: 'back.out(3)' })
      .to(b.rotation, { z: 0.09, duration: 0.05, yoyo: true, repeat: 7 }, '+=0.02')
      .to(b.rotation, { z: 0, duration: 0.04 });
    const lid = b.userData.lid;
    if (kind === 'surprise') {
      gsap.to(lid.position, { x: 1.5, y: 3.6, z: -0.7, duration: 0.7, ease: 'power2.out' });
      gsap.to(lid.rotation, { x: -2, z: -2.4, duration: 0.7 });
    } else gsap.to(lid.rotation, { x: -1.9, duration: 0.42, ease: 'back.out(1.8)' });
    this.confetti(at.clone().add(V3(0, 1, 0)), 44);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.045, 2), fly),
      from = at.clone().add(V3(0, 0.6, 0)),
      q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, pose(i).ry, 0)),
      face = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, 0)),
      o = { t: 0 },
      to = V3();
    this.scene.add(m);
    await gsap.to(o, {
      t: 1,
      duration: 0.78,
      ease: 'power2.inOut',
      onUpdate: () => {
        // Beside the side panels the postcard opens a little right of the camera's own centre
        const right = (this.middle() - (this.W - this.side) / 2) / this.H;
        to.set(right * 2 * 5.4 * Math.tan((19 * PI) / 180), 0, -5.4);
        this.cam.localToWorld(to);
        m.position.lerpVectors(from, to, o.t);
        m.position.y += Math.sin(o.t * PI) * 1.5;
        m.scale.setScalar(0.35 + 0.65 * Math.min(1, o.t * 1.6));
        m.quaternion.slerpQuaternions(
          q0,
          this.cam.quaternion.clone().multiply(face),
          Math.min(1, o.t * 1.15),
        );
        m.rotateZ((1 - o.t) * 5);
      },
    });
    this.scene.remove(m);
    m.geometry.dispose();
    gsap.to(b.scale, {
      x: 0.01,
      y: 0.01,
      z: 0.01,
      duration: 0.3,
      delay: 0.5,
      ease: 'back.in',
      onComplete: () => this.drop(b),
    });
  }
  // Takes a one-off model away for good
  drop(m) {
    this.scene.remove(m);
    m.traverse(o => o.geometry?.dispose());
  }
  life() {
    const rnd = seeded(9),
      n = this.low ? 26 : 56,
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
    };
    // Little townspeople with big heads, bending knees, shoes and bags
    const torso = new THREE.CapsuleGeometry(0.056, 0.085, 5, 12).scale(1.12, 1, 0.8).translate(0, 0.29, 0),
      head = new THREE.SphereGeometry(0.066, 16, 12).scale(0.95, 1.02, 0.96).translate(0, 0.452, 0.004),
      hair = new THREE.SphereGeometry(0.071, 16, 10, 0, 6.284, 0, 1.7)
        .scale(0.98, 1, 1.02)
        .rotateX(-0.42)
        .translate(0, 0.46, -0.006),
      limb = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 8).translate(0, -l / 2, 0),
      shoe = new THREE.SphereGeometry(0.03, 10, 8).scale(0.85, 0.6, 1.5).translate(0, -0.095, 0.016),
      BG = ['#e04a30', '#e5a61f', '#1f9d8a', '#8a4f34', '#6a55c9'];
    this.pp = {
      torso: part(torso, TP),
      hips: part(new THREE.CapsuleGeometry(0.047, 0.02, 4, 10).scale(1.1, 1, 0.82).translate(0, 0.21, 0), BT),
      head: part(head, SK),
      hair: part(hair, HR),
      bag: part(new RoundedBoxGeometry(0.1, 0.12, 0.055, 2, 0.02).translate(0, 0.3, -0.066), BG),
      legL: part(limb(0.025, 0.07), BT),
      legR: part(limb(0.025, 0.07), BT),
      shinL: part(limb(0.021, 0.07), BT),
      shinR: part(limb(0.021, 0.07), BT),
      shoeL: part(shoe, ['#f6f2e8', '#2b3036', '#c94f3f']),
      shoeR: part(shoe, ['#f6f2e8']),
      armL: part(limb(0.018, 0.1), TP),
      armR: part(limb(0.018, 0.1), TP),
    };
    for (const [a, b] of [
      ['legL', 'hips'],
      ['legR', 'hips'],
      ['armL', 'torso'],
      ['armR', 'torso'],
      ['shinL', 'hips'],
      ['shinR', 'hips'],
      ['shoeR', 'shoeL'],
    ])
      this.pp[a].instanceColor.array.set(this.pp[b].instanceColor.array);
    this.fd = Array.from({ length: n }, (_, i) => ({
      sq: i % 3 > 0,
      // the plaza ring, the square footpath, and a few along the beach
      r: i % 3 ? (i % 11 === 1 ? 17 + rnd() * 0.5 : 9.4 + rnd() * 0.3) : 3.95 + rnd() * 0.5,
      a: rnd() * (i % 3 ? 76 : 6.28),
      bag: rnd() > 0.5 ? 1 : 0,
      v: (0.24 + rnd() * 0.2) * (rnd() > 0.5 ? 1 : -1),
      p: rnd() * 6,
      k: 0.92 + rnd() * 0.22,
    }));
    // Little sailing boats circle the island
    this.boats = ['#e04a30', '#f4b93e', '#6a55c9', '#fbf6ea'].map((c, i) => {
      const k = new Kit(),
        sail = (w, h, x, color) => {
          const s = new THREE.Shape();
          s.moveTo(0, 0);
          s.lineTo(w, 0);
          s.lineTo(0, h);
          k.add(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), color, 0, 0.62, x, {
            r: [0, w > 0 ? -PI / 2 : -PI / 2, 0],
          });
        };
      k.ball('#8a5a3c', 0.6, 0, 0.1, 0, { s: [0.62, 0.55, 1.6], n: 18 })
        .box('#e9d3a6', 0.56, 0.05, 1.3, 0, 0.4, 0)
        .cyl('#6b4433', 0.035, 0.045, 2.5, 0, 1.55, 0.04, { n: 8 });
      sail(1.05, 1.95, 0.1, c);
      sail(-0.85, 1.6, 0, '#fbf6ea');
      const m = k.build();
      m.scale.setScalar(1.35);
      m.userData = { r: 25 + i * 3.4, y: -0.95, v: (0.035 - i * 0.004) * (i % 2 ? -1 : 1), a: i * 1.7 };
      this.scene.add(m);
      return m;
    });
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
    [this.noteG, this.noteM] = note();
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
  // Every space a piece crosses lights up in its colour, then fades once it has arrived
  light(i, color) {
    const p = pose(i),
      m = new THREE.Mesh(
        (this.litG ??= new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2)),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }),
      );
    m.position.set(p.x, TOP + 0.022, p.z);
    m.rotation.y = p.ry;
    m.scale.set(p.corner ? 4 : TW - 0.09, 1, 4);
    this.scene.add(m);
    (this.trail ??= []).push(m);
    gsap.to(m.material, { opacity: 0.5, duration: 0.14 });
  }
  dim() {
    this.trail?.splice(0).forEach((m, i, l) =>
      gsap.to(m.material, {
        opacity: 0,
        duration: 0.5,
        delay: 0.25 + ((i + 1) / l.length) * 0.35,
        onComplete: () => {
          this.scene.remove(m);
          m.material.dispose();
        },
      }),
    );
  }
  // The number of steps still to go, floating over the piece that is moving
  count(n, color) {
    if (!this.steps) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      this.steps = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, toneMapped: false }),
      );
      this.steps.renderOrder = 9;
      this.scene.add(this.steps);
    }
    this.steps.visible = n > 0;
    if (!n) return;
    const { map } = this.steps.material,
      x = map.image.getContext('2d');
    x.clearRect(0, 0, 128, 128);
    x.fillStyle = '#fbf6ea';
    x.beginPath();
    x.arc(64, 64, 60, 0, 7);
    x.fill();
    x.fillStyle = color;
    x.beginPath();
    x.arc(64, 64, 51, 0, 7);
    x.fill();
    x.fillStyle = '#fff';
    x.font = '64px "Bagel Fat One"';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(n, 64, 68);
    map.needsUpdate = true;
    gsap.fromTo(this.steps.scale, { x: 1.15, y: 1.15 }, { x: 0.85, y: 0.85, duration: 0.2 });
  }
  // The dice are held here, above and just inside the piece that is about to throw
  hand(id) {
    return local(this.tokens[id].pos, 0, -1.1, 3.1);
  }
  grab(id) {
    this.aim(id);
    mood(this.tokens[id].g, 'shake', this.t);
    this.dice.hold(() => this.hand(id));
  }
  // Looks over the thrower's shoulder, with the plaza ahead
  aim(id) {
    const i = this.tokens[id].pos,
      p = local(i, 0, -3.6, 1.7);
    this.shot({ x: p.x, y: p.y, z: p.z, d: 15 * this.fit, az: pose(i).az, el: 0.42 }, 4.5);
  }
  coins(a, b, n = 9, each) {
    return Promise.all(
      Array.from(
        { length: n },
        (_, i) =>
          new Promise(res => {
            const m = new THREE.Mesh(this.noteG, this.noteM);
            m.castShadow = true;
            m.position.copy(a);
            m.scale.setScalar(0.01);
            this.scene.add(m);
            const o = { t: 0 },
              sx = (Math.random() - 0.5) * 1.4,
              sz = (Math.random() - 0.5) * 1.4,
              h = 2.2 + Math.random() * 1.2;
            gsap.to(m.scale, { x: 1, y: 1, z: 1, duration: 0.2, delay: i * 0.05 });
            m.rotation.set(Math.random() * 3, Math.random() * 6, 0);
            gsap.to(m.rotation, { x: 5 + i * 0.6, y: '+=4', z: 2, duration: 0.95, delay: i * 0.05 });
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
  // A picture of a character for the interface: the whole figure, or just the face for small circles
  portrait(type, color, bust) {
    const key = type + color + (bust ? '!' : '');
    this.pc ??= {};
    if (this.pc[key]) return this.pc[key];
    const r = (this.pr ??= (() => {
        const q = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
        q.setSize(256, 256);
        q.toneMapping = THREE.NeutralToneMapping;
        q.toneMappingExposure = 1.08;
        return q;
      })()),
      s = new THREE.Scene(),
      c = new THREE.PerspectiveCamera(28, 1, 0.1, 20),
      g = makeToken(type, color),
      l = new THREE.DirectionalLight('#fff4e0', 2.6),
      rim = new THREE.DirectionalLight('#bfe6ff', 1.6),
      [y, d] = bust ? g.userData.traits.bust : [0.78, 3.75];
    g.userData.ring.visible = false;
    g.userData.seed = 1;
    mood(g, bust ? 'idle' : 'ready', 0);
    for (let i = 0; i < 40; i++) animate(g, 0.1 + i * 0.001, 0.05);
    g.rotation.y = 0.32;
    l.position.set(2, 4, 5);
    rim.position.set(-4, 3, -3);
    s.add(g, l, rim, new THREE.HemisphereLight('#eef7ff', '#c9b79a', 2));
    c.position.set(0, y + 0.22, d);
    c.lookAt(0, y, 0);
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
    const tk = this.tokens[id];
    if (tk) mood(tk.g, on ? 'jail' : 'idle', this.t);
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
    // Cellmates move along, and everyone's cage shrinks to fit
    const tight = this.tokens.filter(t => !t.gone && t.pos === tk.pos).length > 1 ? 0.8 : 1;
    for (const k in this.cages) {
      this.cages[k].scale.setScalar(tight);
      this.cages[k].position.copy(this.seat(+k));
    }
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
      w = c ? 1.36 : 0.88;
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
    this.tokens = ps.map(p => ({
      g: makeToken(p.token, p.color),
      pos: p.pos,
      id: p.id,
      gone: p.out,
      color: p.color,
    }));
    this.tokens.forEach(t => {
      this.scene.add(t.g);
      t.g.visible = !t.gone;
    });
    this.shuffle(true);
  }
  // At rest a piece turns three quarters towards the player instead of showing its back
  rest(i) {
    const p = pose(i),
      d = p.ry + PI / 2 - p.az;
    return p.az + Math.atan2(Math.sin(d), Math.cos(d)) * 0.38;
  }
  shuffle(now) {
    this.tokens.forEach((t, id) => {
      if (t.gone || t.busy) return;
      const p = this.seat(id),
        c = t.g.rotation.y,
        want = this.rest(t.pos),
        ry = now ? want : c + Math.atan2(Math.sin(want - c), Math.cos(want - c));
      gsap.to(t.g.rotation, { y: ry, duration: now ? 0 : 0.4, overwrite: true });
      if (now) {
        t.g.position.copy(p);
        t.g.rotation.y = ry;
      } else gsap.to(t.g.position, { x: p.x, z: p.z, y: p.y, duration: 0.4, ease: 'power2.out' });
    });
  }
  async hop(id, steps, tick) {
    const t = this.tokens[id],
      dir = Math.sign(steps),
      n0 = Math.abs(steps),
      inner = t.g.userData.inner;
    t.busy = true;
    mood(t.g, 'walk', this.t);
    if (n0 <= 12) this.light((t.pos + N) % N, t.color);
    const n = n0,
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
      if (n <= 12) this.light(t.pos, t.color);
      if (n > 12) this.follow(t.pos, 22);
      else this.chase(t.pos, dir);
      this.count(n - s + 1, t.color);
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
          t.g.position.y += Math.sin(o.t * PI) * (n > 12 ? 0.5 : 0.95);
          inner.rotation.x = Math.sin(o.t * PI * 2) * 0.2;
          this.steps.position.copy(t.g.position).y += 2.15;
        },
      });
      tick?.(s, n);
      if (n <= 12) {
        const m = this.tiles[t.pos];
        gsap.fromTo(m.position, { y: -0.07 }, { y: 0, duration: 0.35, ease: 'back.out(4)' });
      }
    }
    this.count(0);
    inner.rotation.x = 0;
    inner.scale.setScalar(1.12);
    gsap.fromTo(
      inner.scale,
      { x: 1.35, y: 0.8, z: 1.35 },
      { x: 1.12, y: 1.12, z: 1.12, duration: 0.5, ease: 'elastic.out(1.1,.45)' },
    );
    this.dim();
    mood(t.g, 'idle', this.t);
    this.puff(t.g.position, 8, 0.8);
    if (dir < 0) t.g.rotation.y = pose(t.pos).ry + PI / 2;
    this.shuffle();
  }
  // The prison helicopter hooks the piece, flies it over the city and sets it down
  async drift(id, to) {
    const t = this.tokens[id],
      h = helicopter(),
      a = t.g.position.clone(),
      o = { k: 0 };
    t.busy = true;
    h.scale.setScalar(1.15);
    this.scene.add(h);
    this.heli = h;
    const hang = 3.5;
    h.position.set(a.x * 1.7, 13, a.z * 1.7);
    h.rotation.y = pose(t.pos).ry + PI;
    this.close(t.pos);
    this.goal.y = 2.6;
    this.goal.d *= 1.15;
    mood(t.g, 'sad', this.t);
    await gsap.to(h.position, { x: a.x, y: a.y + hang, z: a.z, duration: 0.95, ease: 'power2.out' });
    mood(t.g, 'cheer', this.t);
    t.pos = to;
    t.busy = false;
    const b = this.seat(id);
    t.busy = true;
    const mid = V3((a.x + b.x) * 0.32, 8.5, (a.z + b.z) * 0.32),
      way = new THREE.CatmullRomCurve3([a, a.clone().add(V3(0, 3.2, 0)), mid, b.clone().add(V3(0, 3, 0)), b]),
      ry = Math.atan2(b.x - a.x, b.z - a.z);
    this.track = () => t.g.position;
    this.shot({ d: 15 * this.fit, az: pose(to).az - 0.5, el: 0.42 }, 3.2);
    gsap.to(h.rotation, { y: ry, duration: 0.5 });
    await gsap.to(o, {
      k: 1,
      duration: 1.9,
      ease: 'power1.inOut',
      onUpdate: () => {
        way.getPoint(o.k, t.g.position);
        const sw = Math.sin(o.k * 14) * 0.16 * Math.sin(o.k * PI);
        t.g.rotation.z = sw;
        h.position.set(t.g.position.x + sw, t.g.position.y + hang, t.g.position.z);
        h.rotation.x = Math.sin(o.k * PI) * 0.2;
      },
    });
    this.track = null;
    t.g.rotation.set(0, this.rest(to), 0);
    t.busy = false;
    mood(t.g, 'jail', this.t);
    this.puff(b);
    gsap.to(h.position, {
      y: 16,
      x: b.x * 1.8,
      z: b.z * 1.8,
      duration: 1.3,
      ease: 'power2.in',
      onComplete: () => {
        this.drop(h);
        if (this.heli === h) this.heli = null;
      },
    });
    this.shuffle();
  }
  // Vacation: a lounger and a parasol unfold, shades go on, and the piece lies back for a moment
  async holiday(id) {
    const t = this.tokens[id],
      L0 = lounger(t.color),
      p = t.g.position.clone(),
      ry = pose(t.pos).az,
      { inner } = t.g.userData;
    L0.position.copy(p);
    L0.rotation.y = ry;
    L0.scale.setScalar(0.001);
    this.scene.add(L0);
    t.busy = true;
    const c = local(t.pos, 0, 0.1, 1.2);
    this.shot({ x: c.x, y: c.y, z: c.z, d: 10.5 * this.fit, az: ry + 0.35, el: 0.4 }, 3.4);
    gsap.to(L0.scale, { x: 1.1, y: 1.1, z: 1.1, duration: 0.55, ease: 'back.out(1.7)' });
    this.confetti(p.clone().add(V3(0, 1.4, 0)), 36);
    mood(t.g, 'sun', this.t);
    const turn = t.g.rotation.y;
    gsap.to(t.g.rotation, { y: turn + Math.atan2(Math.sin(ry - turn), Math.cos(ry - turn)), duration: 0.4 });
    gsap.to(t.g.position, { y: p.y + 0.42, duration: 0.4, ease: 'back.out(2)' });
    gsap.to(inner.rotation, { x: -0.95, duration: 0.5, ease: 'back.out(1.4)' });
    await gsap.to({}, { duration: calm ? 0.6 : 2 });
    mood(t.g, 'cheer', this.t, 0.9);
    t.g.userData.base = 'idle';
    gsap.to(inner.rotation, { x: 0, duration: 0.35 });
    gsap.to(t.g.position, { y: p.y, duration: 0.35 });
    gsap.to(L0.scale, {
      x: 0.001,
      y: 0.001,
      z: 0.001,
      duration: 0.3,
      ease: 'back.in',
      onComplete: () => this.drop(L0),
    });
    t.busy = false;
    this.shuffle();
  }
  mood(id, name, secs) {
    if (this.tokens[id]) mood(this.tokens[id].g, name, this.t, secs);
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
  // A delivery crate drops on the lot, rattles, and bursts to show what was bought
  async deliver(i, color, open) {
    const c = crate(2.4, 2.1, 1.8, color),
      p = local(i, 0, -3.15, 0.32);
    c.position.copy(p);
    c.rotation.y = pose(i).ry;
    this.scene.add(c);
    await gsap.from(c.position, { y: 11, duration: 0.55, ease: 'power2.in' });
    this.shake = 0.3;
    this.puff(p, 16, 1.9);
    await gsap
      .timeline()
      .to(c.scale, { x: 1.1, y: 0.82, z: 1.1, duration: 0.08 })
      .to(c.scale, { x: 1, y: 1, z: 1, duration: 0.28, ease: 'back.out(3)' })
      .to(c.rotation, { z: 0.05, duration: 0.045, yoyo: true, repeat: 7 }, '+=0.06')
      .to(c.rotation, { z: 0, duration: 0.03 });
    open?.();
    this.shake = 0.22;
    this.puff(p.clone().add(V3(0, 0.8, 0)), 14, 1.6);
    this.confetti(p.clone().add(V3(0, 1.4, 0)), 46);
    c.children.forEach((m, j) => {
      const [x, y, z] = m.userData.out;
      gsap.to(m.position, {
        x: m.position.x + x * 2.3,
        z: m.position.z + z * 2.3 + (y === 1 ? -1.4 : 0),
        duration: 0.75,
        ease: 'power2.out',
      });
      gsap.to(m.position, {
        keyframes: [
          { y: '+=' + (y * 2.6 + 0.3), duration: 0.28, ease: 'power2.out' },
          { y: 0.05, duration: 0.45, ease: 'power2.in' },
        ],
      });
      gsap.to(m.rotation, {
        x: m.rotation.x + z * 1.6 - (y === 1 ? 3 : 0),
        z: m.rotation.z - x * 1.6 + j * 0.3,
        duration: 0.75,
      });
      gsap.to(m.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.3, delay: 0.62, ease: 'power2.in' });
    });
    gsap.delayedCall(1, () => this.drop(c));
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
  // Two jets fly between the airports, and two balloons drift over the city
  air() {
    this.jets = (this.low ? ['#e04a30'] : ['#e04a30', '#6a55c9']).map((c, i) => {
      const m = makeJet(c);
      m.scale.setScalar(0.92);
      this.scene.add(m);
      return { m, from: i * 2, p: i * 9, path: null };
    });
    this.ports = [5, 15, 25, 35];
    this.balloons = [balloon('#e04a30', '#ffe2a6'), balloon('#1f9d8a', '#fff6e4')].map((m, i) => {
      m.scale.setScalar(0.62);
      m.userData.a = i * PI;
      this.scene.add(m);
      return m;
    });
  }
  // Roll along the runway, lift off, cross the city and land at the next airport
  fly(t, dt) {
    this.heli?.userData.spin(t);
    this.balloons.forEach((b, i) => {
      b.userData.a += dt * 0.03;
      b.position.set(
        Math.sin(b.userData.a) * (6.8 - i),
        6.4 + i * 1.3 + Math.sin(t * 0.4 + i * 2) * 0.35,
        Math.cos(b.userData.a) * (6.8 - i),
      );
    });
    for (const j of this.jets) {
      if (!j.path) {
        const a = this.ports[j.from],
          b = this.ports[(j.from + 1) % 4],
          R = (i, x, y) => local(i, x, -2.62, y);
        j.path = new THREE.CatmullRomCurve3([
          R(a, -1.1, 0.5),
          R(a, 0.4, 0.5),
          R(a, 2.6, 1.3),
          R(a, 6, 4.1),
          local(a, 9.4, -5.6, 5.3),
          local(b, -9.4, -5.6, 5.3),
          R(b, -6, 4.1),
          R(b, -2.6, 1.3),
          R(b, -0.4, 0.5),
          R(b, 1.1, 0.5),
        ]);
        j.len = j.path.getLength();
      }
      j.p += dt;
      const wait = 5,
        dur = 13;
      if (j.p > wait + dur) {
        j.p = 0;
        j.from = (j.from + 1) % 4;
        j.path = null;
        continue;
      }
      let k = Math.max(0, (j.p - wait) / dur);
      // eases away from and back to a standstill
      k =
        k < 0.18
          ? (k * k) / 0.2952
          : k > 0.82
            ? 1 - ((1 - k) * (1 - k)) / 0.2952
            : 0.10975 + ((k - 0.18) / 0.64) * 0.7805;
      const p = j.path.getPointAt(k),
        q = j.path.getPointAt(Math.min(1, k + 0.012)),
        e = j.path.getPointAt(Math.min(1, k + 0.05));
      if (k < 0.985) {
        j.m.position.copy(p);
        j.m.lookAt(q);
        const h1 = Math.atan2(q.x - p.x, q.z - p.z),
          h2 = Math.atan2(e.x - q.x, e.z - q.z);
        j.m.rotateZ(Math.max(-0.6, Math.min(0.6, -Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1)) * 1.6)));
      } else j.m.position.copy(p);
    }
  }
  shot(g, rate = 2.6) {
    Object.assign(this.goal, g);
    if (g.az != null)
      this.goal.az = this.now.az + Math.atan2(Math.sin(g.az - this.now.az), Math.cos(g.az - this.now.az));
    this.rate = rate;
    this.orbit = 0;
    Object.assign(this.user, { az: 0, el: 0, d: 1 });
  }
  follow(i, d = 16.5) {
    // A tall screen looks further into the city, or half of it would be sea
    const p = local(i, 0.6, this.fit > 1.2 ? -4.2 : -1.9, 1.2);
    this.shot({ x: p.x, y: p.y, z: p.z, d: d * this.fit, az: pose(i).az - 0.3, el: 0.44 }, 3);
  }
  // Low and close behind a moving piece, looking a little way ahead of it
  chase(i, dir) {
    const p = local(i, 1.2 * dir, -1.3, 1.1);
    this.shot({ x: p.x, y: p.y, z: p.z, d: 12.6 * this.fit, az: pose(i).az - 0.42 * dir, el: 0.33 }, 3.6);
  }
  close(i) {
    const p = local(i, this.fit > 1.2 ? 0 : 1.6, -2.3, 1.15);
    this.shot({ x: p.x, y: p.y, z: p.z, d: 14 * this.fit, az: pose(i).az + 0.16, el: 0.46 }, 2.8);
  }
  // Street level, square on to a property, with its own strip of board in front
  arrive(i) {
    const tall = this.fit > 1.2,
      p = local(i, tall ? 0 : 1.15, -2.5, tall ? 0.6 : 1.35);
    this.shot(
      { x: p.x, y: p.y, z: p.z, d: (tall ? 10.2 : 11) * this.fit, az: pose(i).az + 0.05, el: 0.235 },
      3.6,
    );
  }
  plaza() {
    this.shot({ x: 0, y: 0.3, z: 0, d: 12.5 * this.fit, az: this.now.az + 0.12, el: 0.98 }, 3.6);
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
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.45, 1.35);
    this.fxc.addPass(this.bloom);
    this.fxc.addPass(new OutputPass());
    this.blurU = { value: 0 };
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
          full: this.blurU,
        },
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec2 px,dir;uniform float amt,fin,full;void main(){float k=max(smoothstep(.27,.55,abs(u.y-.47))*amt,full*2.4);vec4 c=vec4(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);c+=texture2D(tDiffuse,u+dir*px*float(i)*k*1.15)*g;w+=g;}c/=w;if(fin>.5){vec2 q=u-.5;float l=dot(c.rgb,vec3(.3,.59,.11));c.rgb=mix(vec3(l),c.rgb,1.1);}gl_FragColor=c;}`,
      });
      // ShaderPass copies its uniforms, so the shared one goes in afterwards
      p.uniforms.full = this.blurU;
      this.fxc.addPass(p);
      return p;
    });
  }
  // Puts the whole world out of focus while a card or the dice have the stage
  focus(on, secs = 0.3) {
    if (this.blurU) gsap.to(this.blurU, { value: on ? 0 : 1, duration: secs, overwrite: true });
    // Phones skip the lens passes, so the world dims there instead
    else document.body.classList.toggle('dim', !on);
  }
  // A second small stage in front of the world, always sharp: the dice come up to it to be read
  stageFront() {
    const s = new THREE.Scene(),
      cam = new THREE.PerspectiveCamera(30, 1, 0.5, 60),
      key = new THREE.DirectionalLight('#fff6e6', 2.5),
      dice = [0, 1].map(() => {
        const d = this.dice.make(),
          g = new THREE.Group(),
          rim = new THREE.Mesh(
            new RoundedBoxGeometry(1.13, 1.13, 1.13, 4, 0.18),
            new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide, toneMapped: false }),
          );
        d.userData.face.add(rim);
        g.add(d);
        g.userData = { face: d.userData.face, rim };
        s.add(g);
        return g;
      });
    cam.position.z = 14;
    key.position.set(-2, 4, 6);
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const x = c.getContext('2d');
    x.translate(256, 256);
    for (const [r0, r1, n, col] of [
      [250, 190, 18, '#ffffff'],
      [236, 178, 18, '#ffc21f'],
      [190, 148, 18, '#ffde59'],
    ]) {
      x.fillStyle = col;
      x.beginPath();
      for (let i = 0; i < n * 2; i++)
        x.lineTo(Math.sin((i * PI) / n) * (i % 2 ? r1 : r0), Math.cos((i * PI) / n) * (i % 2 ? r1 : r0));
      x.fill();
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const burst = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }),
    );
    burst.position.z = -2;
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshBasicMaterial({ color: '#0b1d27', transparent: true, opacity: 0 }),
    );
    shade.position.z = -4;
    s.add(shade, burst, key, new THREE.HemisphereLight('#ffffff', '#cbbfa8', 2.1));
    this.front = { s, cam, dice, burst, shade, on: false };
    if (!this.low) {
      const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
      this.front.rt = rt;
      const q = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: { t: { value: rt.texture } },
          transparent: true,
          depthTest: false,
          vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
          fragmentShader:
            'varying vec2 u;uniform sampler2D t;void main(){vec4 c=texture2D(t,u);gl_FragColor=vec4(c.rgb/max(c.a,1e-3),c.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
        }),
      );
      this.front.quad = new THREE.Scene().add(q);
    }
    this.sizeFront();
  }
  middle() {
    const r = document.querySelector('.stage')?.getBoundingClientRect();
    return r?.width ? r.left + r.width / 2 : this.W / 2;
  }
  sizeFront() {
    const f = this.front;
    if (!f) return;
    f.cam.aspect = this.W / this.H;
    // Centred on the open part of the screen, where the total is written
    const mid = this.middle() - this.W / 2;
    mid ? f.cam.setViewOffset(this.W, this.H, -mid, 0, this.W, this.H) : f.cam.clearViewOffset();
    f.cam.updateProjectionMatrix();
    f.rt?.setSize(this.W * this.r.getPixelRatio(), this.H * this.r.getPixelRatio());
  }
  // Lifts both dice off the plaza to the camera, square on, so everyone reads the same numbers
  async reveal(vals) {
    if (calm || !this.dice.dice[0].visible) return;
    if (!this.front) this.stageFront();
    const f = this.front,
      Z = new THREE.Vector3(0, 0, 1),
      inv = this.cam.quaternion.clone().invert(),
      double = vals[0] === vals[1],
      room = 14 * 2 * Math.tan(PI / 12) * Math.min(1.2, (this.W - this.side) / this.H),
      size = Math.min(1.9, room * 0.34);
    this.sizeFront();
    f.on = true;
    f.burst.visible = double;
    f.burst.scale.setScalar(0.01);
    if (double) {
      gsap.to(f.burst.scale, {
        x: 8.6 * size * 0.56,
        y: 8.6 * size * 0.56,
        duration: 0.5,
        delay: 0.3,
        ease: 'back.out(1.6)',
      });
      gsap.fromTo(f.burst.rotation, { z: -0.7 }, { z: 0.35, duration: 2.2, ease: 'power2.out' });
    }
    // The dice share the phone's canvas, so there the shade sits behind them in the scene
    if (this.blurU) this.focus(false, 0.35);
    else gsap.to(f.shade.material, { opacity: 0.5, duration: 0.3 });
    await Promise.all(
      f.dice.map((g, i) => {
        const d = this.dice.dice[i],
          { face } = g.userData,
          at = d.position.clone().project(this.cam).unproject(f.cam);
        at.sub(f.cam.position).multiplyScalar(-14 / at.z || 1);
        const n = this.dice.axis(vals[i]);
        g.children[0].scale.setScalar(1);
        face.quaternion.identity();
        const q0 = inv.clone().multiply(d.quaternion).multiply(d.userData.face.quaternion),
          q1 = new THREE.Quaternion().setFromUnitVectors(n.clone().applyQuaternion(q0), Z).multiply(q0),
          u = V3(n.y, n.z, n.x).applyQuaternion(q1),
          a = Math.atan2(u.y, u.x),
          fix = Math.round(a / (PI / 2)) * (PI / 2) - a + (i ? -0.07 : 0.07),
          o = { t: 0 },
          to = V3((i ? 1 : -1) * size * 0.66, size * 0.22, 0),
          s0 = size * 0.42;
        q1.premultiply(new THREE.Quaternion().setFromAxisAngle(Z, fix));
        // A slight turn keeps a second face in view, so it still reads as a cube
        q1.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, i ? -0.2 : 0.2, 0)));
        d.visible = false;
        g.visible = true;
        const from = V3(
          Math.max(-6, Math.min(6, at.x + f.cam.position.x)),
          Math.max(-3.5, Math.min(3.5, at.y)),
          0,
        );
        return gsap.to(o, {
          t: 1,
          duration: 0.46,
          delay: i * 0.05,
          ease: 'back.out(1.35)',
          onUpdate: () => {
            const k = Math.min(1, o.t);
            g.position.lerpVectors(from, to, o.t);
            g.position.y += Math.sin(k * PI) * 0.7;
            g.quaternion.slerpQuaternions(q0, q1, k);
            g.scale.setScalar(s0 + (size - s0) * o.t);
          },
        });
      }),
    );
  }
  unreveal() {
    const f = this.front;
    if (!f?.on) return;
    this.focus(true, 0.3);
    gsap.to(f.shade.material, { opacity: 0, duration: 0.2 });
    f.dice.forEach(g =>
      gsap.to(g.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.22, ease: 'back.in(1.6)' }),
    );
    gsap.to(f.burst.scale, { x: 0.01, y: 0.01, duration: 0.2, onComplete: () => (f.on = false) });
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
    const lying = h <= 520 && w > h,
      side = (this.side = !this.hud ? 0 : lying ? 248 : w > 900 ? 340 : 0),
      a = (w - side) / h;
    this.cam.aspect = w / h;
    this.fit = Math.max(1, Math.min(2.1, 1.45 / a));
    side ? this.cam.setViewOffset(w, h, side / 2, 0, w, h) : this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
    this.sizeFront();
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
    this.u.t.value = this.water.t.value = t;
    this.dice.tick(t);
    this.frames = (this.frames || 0) + 1;
    if (this.low) this.r.shadowMap.needsUpdate = this.frames % 2 === 1;
    if (this.orbit) this.goal.az += this.orbit * dt;
    if (this.track) {
      const p = this.track();
      Object.assign(this.goal, { x: p.x, y: p.y + 1.4, z: p.z });
    }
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
      b.position.set(Math.sin(u.a) * u.r, u.y + Math.sin(t + i) * 0.07, Math.cos(u.a) * u.r);
      b.rotation.set(0, u.a + (u.v > 0 ? PI / 2 : -PI / 2), Math.sin(t * 0.8 + i) * 0.05);
    });
    const m = (this._m ??= new THREE.Object3D()),
      root = (this._rt ??= new THREE.Matrix4()),
      T = (this._tm ??= new THREE.Matrix4()),
      leg = (this._lg ??= new THREE.Matrix4()),
      eul = (this._eu ??= new THREE.Euler()),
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
      const w = t * Math.abs(f.v) * 21 + f.p,
        sw = Math.sin(w) * 0.62,
        beach = f.r > 15 ? -0.42 : 0;
      root.compose(
        m.position.set(x, 0.315 + beach + Math.abs(Math.cos(w)) * 0.012, z),
        q0.setFromAxisAngle(UP, ry),
        m.scale.setScalar(f.k * 1.22),
      );
      for (const k of ['torso', 'hips', 'head', 'hair']) this.pp[k].setMatrixAt(i, root);
      this.pp.bag.setMatrixAt(i, T.copy(root).scale(m.scale.setScalar(f.bag || 0.001)));
      for (const [d, X, g] of [
        ['L', -0.028, sw],
        ['R', 0.028, -sw],
      ]) {
        // The knee bends while the leg swings forward
        const knee = Math.max(0, Math.cos(w) * (d === 'L' ? -1 : 1)) * 0.95 + 0.06;
        leg.compose(m.position.set(X, 0.2, 0), q0.setFromAxisAngle(RX, g), one).premultiply(root);
        this.pp['leg' + d].setMatrixAt(i, leg);
        leg.multiply(T.compose(m.position.set(0, -0.078, 0), q0.setFromAxisAngle(RX, knee), one));
        this.pp['shin' + d].setMatrixAt(i, leg);
        this.pp['shoe' + d].setMatrixAt(i, leg);
      }
      for (const [k, X, g, o] of [
        ['armL', -0.074, -sw * 0.9, -0.16],
        ['armR', 0.074, sw * 0.9, 0.16],
      ])
        this.pp[k].setMatrixAt(
          i,
          T.compose(m.position.set(X, 0.352, 0), q0.setFromEuler(eul.set(g, 0, o)), one).premultiply(root),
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
      if (!q.gone) animate(q.g, t, dt);
      const on = i === this.active;
      q.g.userData.ring.scale.setScalar(on ? 1.12 + Math.sin(t * 4) * 0.08 : 0.85);
      q.g.userData.ring.material.opacity = on ? 0.95 : 0.35;
    });
    this.fly(t, dt);
    this.fxc ? this.fxc.render() : this.r.render(this.scene, this.cam);
    if (this.front?.on) {
      const { s, cam, rt, quad } = this.front;
      if (rt) {
        this.r.setRenderTarget(rt);
        this.r.setClearColor(0, 0);
        this.r.clear();
        this.r.render(s, cam);
        this.r.setRenderTarget(null);
      }
      this.r.autoClear = false;
      if (!rt) this.r.clearDepth();
      this.r.render(rt ? quad : s, cam);
      this.r.autoClear = true;
    }
  }
}
export { local };
