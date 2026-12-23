import gsap from 'gsap';
import { SPACES, N, SIDE, DISTRICTS } from '../game/data.js';
import { flagUrl, glyphUrl } from './tiles.js';
import { pieces, MARK } from './icons.js';
// The 2D board. It answers to the same calls as the 3D world, so the game can switch between them at any moment.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
  S = SIDE,
  E = S + 1,
  noop = () => {};
const cell = i =>
  i <= S ? [1, i + 1] : i <= 2 * S ? [i - S + 1, E] : i <= 3 * S ? [E, 3 * S + 1 - i] : [4 * S + 1 - i, 1];
const sideOf = i => (i % S ? ['at-t', 'at-r', 'at-b', 'at-l'][(i / S) | 0] : 'corner');
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] },
  TURN = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 5: [-90, 0], 2: [90, 0] };
const BARS =
  '<svg class="bars" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h20M2 21h20M5 3v18M9.700 3v18M14.300 3v18M19 3v18"/></svg>';
export class Flat {
  constructor() {
    const e = (this.el = document.createElement('div'));
    e.className = 'flat';
    e.innerHTML =
      SPACES.map((sp, i) => {
        const [r, c] = cell(i),
          D = DISTRICTS[sp.district];
        return `<button class="sq ${sideOf(i)} ${sp.kind}" data-do="inspect" data-i="${i}" style="grid-area:${r}/${c};--c:${D ? D.color : 'transparent'}" aria-label="${sp.name}${sp.price ? `, $${sp.price}` : ''}"><img src="${D ? flagUrl(sp.district) : glyphUrl(sp)}" alt=""><b>${sp.name.replace(' Airport', '').replace(' Company', '')}</b><small>${sp.price ? '$' + sp.price : sp.pct ? sp.pct + '%' : sp.flat ? '$' + sp.flat : ''}</small><span class="own"></span></button>`;
      }).join('') +
      `<div class="mid"><div class="logo" aria-hidden="true">${MARK}<b>Wanderlot</b></div><div class="tray" aria-hidden="true">${[0, 1].map(() => `<div class="die"><div class="cube">${[1, 2, 3, 4, 5, 6].map(v => `<i class="f${v}">${PIPS[v].map(p => `<u style="grid-area:${Math.ceil(p / 3)}/${((p - 1) % 3) + 1}"></u>`).join('')}</i>`).join('')}</div></div>`).join('')}</div><div class="slot"></div><ol class="log" aria-label="What just happened"></ol></div>`;
    this.sq = [...e.querySelectorAll('.sq')];
    this.cubes = [...e.querySelectorAll('.cube')];
    this.tokens = [];
    this.build = {};
    this.shake = 0;
    this.dice = { throw: (v, g, hit) => this.throwDice(v, hit), hide: noop };
    this.cubes.forEach((c, i) => this.face(c, i ? 3 : 4));
    new ResizeObserver(() => this.shuffle(true)).observe(e);
    for (const k of ['setTime', 'follow', 'close', 'plaza', 'overview', 'title', 'puff']) this[k] = noop;
  }
  face(c, v) {
    gsap.set(c, { rotationX: TURN[v][0], rotationY: TURN[v][1], rotationZ: 0 });
  }
  async throwDice(vals, hit) {
    if (calm) return this.cubes.forEach((c, i) => this.face(c, vals[i]));
    [0, 0.16, 0.4, 0.58, 0.74, 0.84].forEach((t, i) =>
      gsap.delayedCall(0.12 + t, () => hit?.([0.9, 0.7, 0.8, 0.5, 0.35, 0.2][i])),
    );
    await Promise.all(
      this.cubes.map((c, i) => {
        const [x, y] = TURN[vals[i]],
          d = c.parentElement,
          dir = i ? 1 : -1;
        gsap.fromTo(
          d,
          { x: dir * 150, y: -110, scale: 1.25 },
          { x: 0, y: 0, scale: 1, duration: 0.95, ease: 'power3.out' },
        );
        return gsap.fromTo(
          c,
          { rotationX: x - 720 - Math.random() * 180, rotationY: y + dir * 720, rotationZ: dir * 200 },
          { rotationX: x, rotationY: y, rotationZ: 0, duration: 1.05 + i * 0.1, ease: 'power3.out' },
        );
      }),
    );
  }
  addTokens(ps, portrait) {
    this.tokens.forEach(t => t.g.remove());
    this.tokens = ps.map(p => {
      const g = document.createElement('div');
      g.className = 'pawn';
      g.style.setProperty('--c', p.color);
      g.innerHTML = `<img src="${portrait(p.token, p.color)}" alt="">${BARS}`;
      this.el.append(g);
      return { g, pos: p.pos, id: p.id, gone: p.out };
    });
    this.shuffle(true);
  }
  spot(i, slot = 0, n = 1, held) {
    const q = this.sq[i],
      w = q.offsetWidth,
      h = q.offsetHeight,
      x = q.offsetLeft + w / 2,
      y = q.offsetTop + h / 2,
      R = this.el.offsetWidth * (this.el.offsetWidth < 500 ? 0.07 : 0.05),
      k = (i / S) | 0,
      row = slot >> 1,
      last = row === (n - 1) >> 1 && n % 2,
      off = last ? 0 : ((slot % 2) - 0.5) * R * 1.15;
    if (held) return [x + (slot - (n - 1) / 2) * R * 0.8, y];
    if (i % S === 0) {
      const dx = [1, -1, -1, 1][k],
        dy = [1, 1, -1, -1][k];
      return [x + dx * (w / 2 + R * (0.62 + (slot % 2) * 1.12)), y + dy * (h / 2 + R * (0.62 + row * 1.12))];
    }
    const [dx, dy] = [
        [0, 1],
        [-1, 0],
        [0, -1],
        [1, 0],
      ][k],
      D = (dx ? w : h) / 2 + R * (0.46 + row * 1.12);
    return [x + dx * D + (dx ? 0 : off), y + dy * D + (dx ? off : 0)];
  }
  // Pieces wait just inside the board, next to their space, so no name or price is ever covered
  seat(id) {
    const t = this.tokens[id],
      same = this.tokens.filter(x => !x.gone && x.pos === t.pos && !x.held === !t.held);
    return this.spot(t.pos, same.indexOf(t), same.length, t.held);
  }
  shuffle(now) {
    this.tokens.forEach((t, id) => {
      if (t.gone || t.busy) return;
      const [x, y] = this.seat(id);
      gsap.to(t.g, { x, y, duration: now ? 0 : 0.25, overwrite: 'auto' });
    });
  }
  set active(p) {
    this.on = p;
    this.tokens.forEach((t, i) => t.g.classList.toggle('on', i === p));
  }
  jail(id, on) {
    const t = this.tokens[id];
    if (!t) return;
    t.held = !!on;
    t.g.classList.toggle('jailed', !!on);
    this.shuffle();
  }
  async hop(id, steps, tick) {
    const t = this.tokens[id],
      dir = Math.sign(steps),
      n = Math.abs(steps),
      d = calm ? 0.02 : n > 12 ? 0.08 : 0.17;
    t.busy = true;
    t.g.classList.add('up');
    for (let s = 1; s <= n; s++) {
      t.pos = (t.pos + dir + N) % N;
      if (s === n) t.busy = false;
      const [x, y] = s === n ? this.seat(id) : this.spot(t.pos);
      await gsap.to(t.g, { x, y, duration: d, ease: 'power1.inOut', overwrite: 'auto' });
      tick?.(s, n);
    }
    t.g.classList.remove('up');
    this.shuffle();
  }
  async drift(id, to) {
    const t = this.tokens[id];
    t.pos = to;
    t.held = true;
    t.g.classList.add('up');
    const [x, y] = this.seat(id);
    await gsap.to(t.g, { x, y, duration: calm ? 0 : 0.7, ease: 'power2.inOut', overwrite: 'auto' });
    t.g.classList.remove('up');
    this.shuffle();
  }
  async lock(id, clank) {
    this.jail(id, true);
    clank?.();
    const b = this.tokens[id].g.querySelector('.bars');
    if (!calm)
      await gsap.fromTo(b, { y: -46, opacity: 0 }, { y: 0, opacity: 1, duration: 0.32, ease: 'power3.in' });
  }
  leave(id) {
    const t = this.tokens[id];
    t.gone = true;
    gsap.to(t.g, { opacity: 0, scale: 0.4, duration: 0.5 });
  }
  setOwner(i, color, pawned) {
    const q = this.sq[i];
    q.classList.toggle('owned', !!color);
    q.classList.toggle('pawned', !!pawned);
    q.style.setProperty('--o', color || 'transparent');
  }
  clearBuild(i) {
    delete this.build[i];
    this.sq[i].querySelector('.own').innerHTML = '';
  }
  async setBuild(i, level, owner, animate) {
    this.build[i] = { userData: { level, owner } };
    const o = this.sq[i].querySelector('.own');
    o.innerHTML = pieces(level);
    if (animate && !calm) {
      gsap.fromTo(
        o.lastElementChild || o,
        { scale: 2.4, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.32, ease: 'power3.in' },
      );
      await new Promise(r => setTimeout(r, 340));
    }
  }
  glow(i) {
    this.sq.forEach((q, j) => q.classList.toggle('hot', j === i));
  }
  sold(i) {
    const q = this.sq[i];
    q.classList.remove('sold');
    void q.offsetWidth;
    q.classList.add('sold');
  }
  box(e) {
    const r = e.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  tokenAt(p) {
    return this.box(this.tokens[p].g);
  }
  tileAt(i) {
    return this.box(this.sq[i]);
  }
  centre() {
    return this.box(this.el.querySelector('.tray'));
  }
  screen(p) {
    return p;
  }
  bit(cls, x, y) {
    const e = document.createElement('i');
    e.className = cls;
    document.querySelector('#floats').append(e);
    gsap.set(e, { x, y });
    return e;
  }
  coins(a, b, n = 6, each) {
    if (calm) return each?.(0);
    return Promise.all(
      Array.from({ length: Math.min(n, 8) }, (_, i) => {
        const e = this.bit('coin', a[0], a[1]);
        return gsap
          .timeline({
            delay: i * 0.05,
            onComplete: () => {
              e.remove();
              each?.(i);
            },
          })
          .to(e, { x: b[0], duration: 0.55, ease: 'power1.inOut' }, 0)
          .to(e, { y: b[1], duration: 0.55, ease: 'power2.in' }, 0);
      }),
    );
  }
  confetti(p, n = 40) {
    if (calm) return;
    const cs = ['#c9371f', '#e5a61f', '#1fae9d', '#8f6fe0'];
    for (let i = 0; i < Math.min(n, 40); i++) {
      const e = this.bit('conf', p[0], p[1]),
        a = Math.random() * 6.28,
        r = 60 + Math.random() * 160;
      e.style.background = cs[i % 4];
      gsap.to(e, {
        x: p[0] + Math.cos(a) * r,
        y: p[1] + Math.sin(a) * r + 90,
        rotation: Math.random() * 700,
        opacity: 0,
        duration: 1.5,
        ease: 'power2.out',
        onComplete: () => e.remove(),
      });
    }
  }
  log(items) {
    this.el.querySelector('.log').innerHTML = items
      .map(q => `<li><img src="${q.face}" alt="">${q.html}</li>`)
      .join('');
  }
}
