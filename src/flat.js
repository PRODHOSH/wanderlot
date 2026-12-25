import gsap from 'gsap';
import { SPACES, N, SIDE, DISTRICTS } from '../game/data.js';
import { flagUrl, INKS } from './tiles.js';
import { clay, iconOf, pieces } from './icons.js';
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
const HELI =
  '<svg viewBox="0 0 64 40"><path d="M6 6h52" stroke="#1d2b33" stroke-width="3"/><path d="M32 6v7" stroke="#1d2b33" stroke-width="3"/><path d="M44 18h16l2-7" fill="none" stroke="#2f56b8" stroke-width="4"/><ellipse cx="30" cy="22" rx="17" ry="11" fill="#2f56b8"/><path d="M16 21a14 9 0 0 1 14-9v11H14z" fill="#bfe6f5"/><path d="M14 36h34M22 32v4m16-4v4" stroke="#1d2b33" stroke-width="2.500"/></svg>';
const GIFT = { surprise: clay('gift'), treasure: clay('chest') };
const CRATE = clay('gift');
export class Flat {
  constructor() {
    const e = (this.el = document.createElement('div'));
    e.className = 'flat';
    e.innerHTML =
      SPACES.map((sp, i) => {
        const [r, c] = cell(i),
          D = DISTRICTS[sp.district],
          name = sp.name.replace(' Airport', '').replace(' Company', '');
        return `<button class="sq ${sideOf(i)} ${sp.kind}" data-do="inspect" data-i="${i}" style="grid-area:${r}/${c};--c:${D ? D.color : INKS[sp.icon || sp.kind]}" aria-label="${sp.name}${sp.price ? `, $${sp.price}` : ''}">${D ? '<span class="bar"></span>' : ''}<span class="in"><img src="${D ? flagUrl(sp.district) : iconOf(sp)}" alt=""><b class="${name.length > 9 ? 'long' : ''}">${name}</b>${sp.price || sp.flat ? `<small>$${sp.price || sp.flat}</small>` : sp.kind === 'vacation' ? '<small class="pot"></small>' : ''}</span><span class="own"></span><i class="lit"></i></button>`;
      }).join('') +
      `<div class="mid"><img class="crest" src="./brand/logo.webp" alt="">${['surprise', 'treasure'].map(k => `<div class="deck ${k}" aria-hidden="true">${'<i></i>'.repeat(3)}<i>${clay(k === 'surprise' ? 'gift' : 'chest')}</i></div>`).join('')}<div class="tray" aria-hidden="true">${[0, 1].map(() => `<div class="die"><div class="cube">${[1, 2, 3, 4, 5, 6].map(v => `<i class="f${v}">${PIPS[v].map(p => `<u style="grid-area:${Math.ceil(p / 3)}/${((p - 1) % 3) + 1}"></u>`).join('')}</i>`).join('')}</div></div>`).join('')}</div><div class="slot"></div><ol class="log" aria-label="What just happened"></ol></div>`;
    this.sq = [...e.querySelectorAll('.sq')];
    this.cubes = [...e.querySelectorAll('.cube')];
    this.tokens = [];
    this.build = {};
    this.shake = 0;
    const tray = e.querySelector('.tray');
    this.dice = {
      held: 0,
      hold: () => {
        this.dice.held = performance.now();
        tray.classList.add('held');
        // The dice jump to the piece that is throwing them
        const [x, y] = this.fromTray(this.on ?? 0);
        this.cubes.forEach((c, i) =>
          gsap.fromTo(
            c.parentElement,
            { x: x + (i ? 1 : -1) * 6, y, scale: 0.2, opacity: 1 },
            { scale: 0.62, duration: calm ? 0 : 0.2, ease: 'back.out(2)', overwrite: true },
          ),
        );
      },
      drop: () => {
        if (!this.dice.held) return;
        this.dice.held = 0;
        tray.classList.remove('held');
        this.cubes.forEach(c => gsap.to(c.parentElement, { scale: 0, opacity: 0, duration: 0.2 }));
      },
      get power() {
        return this.held ? Math.min(1, (performance.now() - this.held) / 1100) : 0;
      },
      throw: (v, g, { hit, power, centre }) => {
        this.dice.held = 0;
        tray.classList.remove('held');
        return this.throwDice(v, hit, power, centre);
      },
      hide: noop,
    };
    this.grab = () => this.dice.hold();
    this.cubes.forEach((c, i) => this.face(c, i ? 3 : 4));
    new ResizeObserver(() => this.shuffle(true)).observe(e);
    // Only the 3D world has a camera to move
    for (const k of [
      'setTime',
      'hand',
      'follow',
      'close',
      'arrive',
      'plaza',
      'overview',
      'title',
      'puff',
      'focus',
      'watch',
    ])
      this[k] = noop;
  }
  face(c, v) {
    gsap.set(c, { rotationX: TURN[v][0], rotationY: TURN[v][1], rotationZ: 0 });
  }
  // How far a piece stands from the dice tray, in pixels
  fromTray(p) {
    const [a, b] = this.tokenAt(p),
      [c, d] = this.centre();
    // A little towards the middle, so the piece is not covered by its own dice
    return [(a - c) * 0.86, (b - d) * 0.86];
  }
  // Where the dice come to rest: on the table right beside the piece that threw them, and always on the board
  beside(p) {
    const { pos } = this.tokens[p],
      [x, y] = this.middle(pos),
      s = this.el.offsetWidth,
      q = this.sq[pos],
      k = (pos / S) | 0,
      [dx, dy] =
        pos % S
          ? [
              [0, 1],
              [-1, 0],
              [0, -1],
              [1, 0],
            ][k]
          : [
              [1, 1],
              [-1, 1],
              [-1, -1],
              [1, -1],
            ][k],
      far = (dx ? q.offsetWidth : q.offsetHeight) / 2 + s * (dx && dy ? 0.17 : dx ? 0.215 : 0.17),
      hold = v => Math.max(s * 0.28, Math.min(s * 0.72, v));
    return [hold(x + dx * far), hold(y + dy * far)];
  }
  async throwDice(vals, hit, power = 0.5, centre = false) {
    const tray = this.el.querySelector('.tray'),
      { x: tx, y: ty } = this.home(),
      [bx, by] = centre ? [tx, ty] : this.beside(this.on ?? 0),
      ex = bx - tx,
      ey = by - ty;
    this.rest = [bx, by];
    this.el.classList.toggle('rolling', centre);
    if (calm) {
      this.cubes.forEach((c, i) => {
        gsap.set(c.parentElement, { x: ex, y: ey, scale: 1, opacity: 1 });
        this.face(c, vals[i]);
      });
      return;
    }
    tray.classList.remove('held');
    const [x0, y0] = this.fromTray(this.on ?? 0);
    [0.4, 0.62, 0.77, 0.87].forEach((t, i) => gsap.delayedCall(t, () => hit?.([0.9, 0.6, 0.4, 0.2][i])));
    await Promise.all(
      this.cubes.map((c, i) => {
        const [x, y] = TURN[vals[i]],
          d = c.parentElement,
          dir = i ? 1 : -1,
          T = gsap.timeline(),
          lift = this.el.offsetWidth * (0.07 + power * 0.09),
          // Each die stops at its own slight angle, as real ones do
          lean = dir * (4 + Math.random() * 9);
        gsap.killTweensOf(d);
        gsap.set(d, { opacity: 1 });
        T.fromTo(d, { x: x0 + dir * 6 }, { x: ex, duration: 0.92, ease: 'power2.out' }, i * 0.05)
          .fromTo(
            d,
            { y: y0, scale: 0.62, rotation: 0 },
            { y: Math.min(y0, ey) - lift, scale: 1.4, duration: 0.2, ease: 'power2.out' },
            i * 0.05,
          )
          .to(d, { y: ey, scale: 1, duration: 0.2, ease: 'power2.in' })
          .to(d, { y: ey - lift * 0.34, scale: 1.12, duration: 0.12, ease: 'power2.out' })
          .to(d, { y: ey, scale: 1, duration: 0.12, ease: 'power2.in' })
          .to(d, { y: ey - lift * 0.1, duration: 0.07, ease: 'power2.out' })
          .to(d, { y: ey, duration: 0.08, ease: 'power2.in' })
          .to(d, { rotation: lean, duration: 0.5, ease: 'power2.out' }, 0.45);
        const spin = 540 + Math.round(power * 2) * 360;
        gsap.fromTo(
          c,
          { rotationX: x - spin - 180 - Math.random() * 90, rotationY: y + dir * spin, rotationZ: dir * 160 },
          { rotationX: x, rotationY: y, rotationZ: 0, duration: 0.96 + i * 0.05, ease: 'power2.out' },
        );
        return T;
      }),
    );
  }
  // The middle of the dice tray, in board pixels
  home() {
    const t = this.el.querySelector('.tray').getBoundingClientRect(),
      b = this.el.getBoundingClientRect();
    return { x: t.left + t.width / 2 - b.left, y: t.top + t.height / 2 - b.top };
  }
  async reveal(vals) {
    const twin = vals[0] === vals[1],
      [x, y] = this.rest ?? [this.el.offsetWidth / 2, this.el.offsetWidth / 2];
    this.total?.remove();
    this.total = this.prop(
      `<b>${vals[0] + vals[1]}</b>${twin ? '<span>Doubles</span>' : ''}`,
      `total ${twin ? 'twin' : ''}`,
      x,
      y - this.el.offsetWidth * 0.095,
    );
    if (calm) return;
    gsap.fromTo(this.total, { scale: 0 }, { scale: 1, duration: 0.3, ease: 'back.out(2.4)' });
    await gsap.fromTo(
      this.cubes.map(c => c.parentElement),
      { scale: 1 },
      { scale: 1.14, duration: 0.16, ease: 'back.out(3)', stagger: 0.04 },
    );
  }
  unreveal() {
    this.el.classList.remove('rolling');
    const t = this.total;
    this.total = null;
    if (t) gsap.to(t, { scale: 0, duration: 0.16, onComplete: () => t.remove() });
    this.cubes.forEach(c =>
      gsap.to(c.parentElement, { scale: 0.5, opacity: 0, duration: 0.2, overwrite: true }),
    );
  }
  pot(n) {
    this.el.querySelector('.pot').textContent = n ? `$${n}` : '';
  }
  mood(id, name, secs) {
    const g = this.tokens[id]?.g;
    if (!g) return;
    clearTimeout(g.moodT);
    if (!secs) g.dataset.base = name;
    g.dataset.mood = name;
    if (secs) g.moodT = setTimeout(() => (g.dataset.mood = g.dataset.base || 'idle'), secs * 1000);
  }
  // A short-lived drawing on the board, placed in board pixels
  prop(html, cls, x, y) {
    const e = document.createElement('div');
    e.className = `prop ${cls}`;
    e.innerHTML = html;
    this.el.append(e);
    gsap.set(e, { x, y });
    return e;
  }
  middle(i) {
    const q = this.sq[i];
    return [q.offsetLeft + q.offsetWidth / 2, q.offsetTop + q.offsetHeight / 2];
  }
  async draw(kind, id) {
    if (calm) return;
    const [x, y] = this.middle(this.tokens[id].pos),
      e = this.prop(GIFT[kind], 'gift', x, y);
    await gsap.fromTo(
      e,
      { y: y - 130, opacity: 0, scale: 1.2 },
      { y, opacity: 1, scale: 1, duration: 0.34, ease: 'power2.in' },
    );
    await gsap
      .timeline()
      .to(e, { scaleY: 0.78, scaleX: 1.16, duration: 0.07 })
      .to(e, { scaleY: 1, scaleX: 1, duration: 0.2, ease: 'back.out(3)' })
      .to(e, { rotation: 7, duration: 0.05, yoyo: true, repeat: 7 })
      .to(e, { rotation: 0, duration: 0.03 });
    gsap.to(e, { scale: 1.3, opacity: 0, duration: 0.3, delay: 0.1, ease: 'power2.out' });
    this.confetti(this.box(e), 26);
    // The top card leaves its deck and grows towards the postcard
    const deck = this.el.querySelector(`.deck.${kind}`),
      card = deck.lastElementChild.cloneNode(true),
      r = deck.getBoundingClientRect(),
      b = this.el.getBoundingClientRect(),
      c = this.prop('', `deck fly ${kind}`, r.left - b.left, r.top - b.top);
    c.append(card);
    await gsap.to(c, {
      x: b.width / 2 - r.width / 2,
      y: b.height / 2 - r.height / 2,
      scale: 3.6,
      rotation: 360,
      duration: 0.55,
      ease: 'power2.inOut',
    });
    c.remove();
    e.remove();
  }
  async deliver(i, color, open) {
    if (calm) return open?.();
    const [x, y] = this.middle(i),
      e = this.prop(CRATE, 'crate', x, y);
    await gsap.fromTo(
      e,
      { y: y - 190, opacity: 0, scale: 1.35 },
      { y, opacity: 1, scale: 1, duration: 0.42, ease: 'power2.in' },
    );
    await gsap
      .timeline()
      .to(e, { scaleY: 0.76, scaleX: 1.18, duration: 0.07 })
      .to(e, { scaleY: 1, scaleX: 1, duration: 0.2, ease: 'back.out(3)' })
      .to(e, { rotation: 6, duration: 0.05, yoyo: true, repeat: 5 });
    open?.();
    this.confetti(this.box(e), 34);
    gsap.to(e, { scale: 1.9, opacity: 0, duration: 0.3, ease: 'power2.out', onComplete: () => e.remove() });
  }
  async holiday(id) {
    const [x, y] = this.seat(id),
      e = this.prop(clay('beach'), 'shade', x, y);
    this.mood(id, 'sun', 1.9);
    if (calm) await new Promise(r => setTimeout(r, 700));
    else {
      this.confetti(this.box(e), 24);
      await gsap.fromTo(
        e,
        { scale: 0, rotation: -60 },
        { scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(1.8)' },
      );
      await gsap.to(e, { rotation: 5, duration: 0.4, yoyo: true, repeat: 3, ease: 'sine.inOut' });
    }
    e.remove();
  }
  addTokens(ps, portrait) {
    this.tokens.forEach(t => t.g.remove());
    this.tokens = ps.map(p => {
      const g = document.createElement('div');
      g.className = 'pawn';
      g.style.setProperty('--c', p.color);
      g.innerHTML = `<i class="base"></i><span class="fig"><img src="${portrait(p)}" alt="">${BARS}</span>`;
      this.el.append(g);
      return { g, pos: p.pos, id: p.id, gone: p.out, color: p.color, fig: g.querySelector('.fig') };
    });
    this.shuffle(true);
  }
  spot(i, slot = 0, n = 1, held) {
    const q = this.sq[i],
      w = q.offsetWidth,
      h = q.offsetHeight,
      x = q.offsetLeft + w / 2,
      y = q.offsetTop + h / 2,
      R = this.el.offsetWidth * (this.el.offsetWidth < 500 ? 0.075 : 0.056),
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
    this.mood(id, on ? 'jail' : 'idle');
    this.shuffle();
  }
  async hop(id, steps, tick) {
    const t = this.tokens[id],
      dir = Math.sign(steps),
      n = Math.abs(steps),
      d = calm ? 0.02 : n > 12 ? 0.08 : 0.21;
    t.busy = true;
    t.g.classList.add('up');
    for (let s = 1; s <= n; s++) {
      t.pos = (t.pos + dir + N) % N;
      if (s === n) t.busy = false;
      t.g.dataset.left = n - s + 1;
      this.light(t.pos, t.color);
      if (!calm && n <= 12)
        gsap.fromTo(
          t.fig,
          { y: 0 },
          { y: -this.el.offsetWidth * 0.028, duration: d / 2, yoyo: true, repeat: 1, ease: 'power2.out' },
        );
      const [x, y] = s === n ? this.seat(id) : this.spot(t.pos);
      await gsap.to(t.g, { x, y, duration: d, ease: 'power1.inOut', overwrite: 'auto' });
      tick?.(s, n);
    }
    t.g.classList.remove('up');
    delete t.g.dataset.left;
    this.shuffle();
  }
  // Each space the piece touches lights up in its colour and fades by itself
  light(i, color) {
    const q = this.sq[i].querySelector('.lit');
    q.style.setProperty('--l', color);
    q.classList.remove('on');
    void q.offsetWidth;
    q.classList.add('on');
  }
  async drift(id, to) {
    const t = this.tokens[id];
    let h;
    if (!calm) {
      const [a, b] = this.seat(id),
        up = this.el.offsetWidth * 0.085;
      h = this.prop(HELI, 'heli', a + 260, b - 320);
      await gsap.to(h, { x: a, y: b - up, duration: 0.6, ease: 'power2.out' });
      h.up = up;
    }
    t.pos = to;
    t.held = true;
    t.g.classList.add('up');
    const [x, y] = this.seat(id);
    if (h) gsap.to(h, { x, y: y - h.up, duration: 1.15, ease: 'power2.inOut' });
    await gsap.to(t.g, { x, y, duration: calm ? 0 : 1.15, ease: 'power2.inOut', overwrite: 'auto' });
    if (h)
      gsap.to(h, { x: x + 260, y: y - 420, duration: 0.7, ease: 'power2.in', onComplete: () => h.remove() });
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
    gsap.to(t.g, { opacity: 0, duration: 0.8 });
    gsap.to(t.fig, { y: -160, rotation: 40, duration: 0.8, ease: 'power2.in' });
  }
  setOwner(i, color, pawned) {
    const q = this.sq[i];
    q.classList.toggle('owned', !!color);
    q.classList.toggle('pawned', !!pawned);
    q.style.setProperty('--o', color || 'transparent');
  }
  clearBuild(i) {
    delete this.build[i];
    const bar = this.sq[i].querySelector('.bar');
    if (bar) bar.innerHTML = '';
  }
  async setBuild(i, level, owner, animate) {
    this.build[i] = { userData: { level, owner } };
    const o = this.sq[i].querySelector('.bar');
    if (!o) return;
    o.innerHTML = pieces(level);
    if (animate && !calm) {
      gsap.fromTo(
        o.lastElementChild || o,
        { y: -40, scale: 1.8, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.42, ease: 'bounce.out' },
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
  // Board pieces and money are plain elements that remove themselves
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
          .fromTo(e, { rotation: -40 }, { rotation: 30 + i * 12, duration: 0.55 }, 0)
          .to(e, { x: b[0], duration: 0.55, ease: 'power1.inOut' }, 0)
          .to(e, { y: b[1], duration: 0.55, ease: 'power2.in' }, 0);
      }),
    );
  }
  confetti(p, n = 40) {
    if (calm) return;
    const cs = ['#ff6b4a', '#ffc62e', '#27b4e8', '#fff3dc'];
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
