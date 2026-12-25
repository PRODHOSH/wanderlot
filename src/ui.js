import {
  SPACES,
  DISTRICTS,
  TOKENS,
  TOKEN_NAMES,
  LEVELS,
  RENT_MULT,
  AIRPORT_RENT,
  FINE,
  RULES,
  CASH_OPTIONS,
} from '../game/data.js';
import {
  actor,
  owns,
  group,
  hasSet,
  canBuild,
  canSell,
  canPawn,
  buildCost,
  redeemCost,
  mortgageValue,
  rentFor,
  worth,
  tradeOk,
  stock,
  sellValue,
} from '../game/engine.js';
import { lastRoom } from './room-memory.js';
import { MAX_SEATS } from '../game/lobby.js';
import { flagUrl, glyphUrl, KIND, pic } from './tiles.js';
import { ODDS } from '../game/odds.js';
import { HOUSE, HOTEL, MARK, pieces } from './icons.js';
import { sfx, toggle, soundOn } from './audio.js';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
  $ = s => document.querySelector(s),
  money = n => `$${n.toLocaleString('en-US')}`;
const I = {
  palm: 'M12 21c0-5 .5-8 2-11M14 10c-1-3-4-4-7-3m7 3c-3-1-6 0-7 3m7-3c1-3 3-4 6-3m-6 3c3 0 5 1 5 4M6 21h13',
  gavel: 'm13 4 6 6m-8-4 6 6m-5-7-4 4 6 6 4-4M10 12l-6 6 2 2 6-6M13 21h7',
  bars: 'M4 3h16v18H4zM8 3v18m4-18v18m4-18v18',
  homes: 'M3 20v-7l4-3 4 3v7zM13 20v-7l4-3 4 3v7zM3 20h18',
  cash: 'M3 7h18v10H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM6 10v4m12-4v4',
  down: 'm6 9 6 6 6-6',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  map: 'M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7 9 4Zm0 0v13m6-10v13',
  swap: 'M4 8h14m-4-4 4 4-4 4M20 16H6m4-4-4 4 4 4',
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  on: 'M4 9.5v5h3.500L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6m2.5-9a8 8 0 0 1 0 12',
  off: 'M4 9.5v5h3.500L12 18.5v-13L7.5 9.5zM16 9.5l5 5m0-5-5 5',
  x: 'm6 6 12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  dice: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8.500 8.400v.2M15.500 15.400v.2M12 11.900v.2M15.500 8.400v.2M8.500 15.400v.2',
  flag: 'M6 21V4h12l-3 4 3 4H6',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6',
  deck: 'M4 7h12v13H4zM8 7V4h12v13h-4',
  bank: 'M4 10 12 4l8 6M5 20h14M7 10v7m5-7v7m5-7v7',
  out: 'M10 4H5v16h5m4-12 4 4-4 4m4-4H9',
};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
// Custom dropdown: a button that opens a listbox, usable by mouse, touch and keyboard
const drop = (name, label, opts, val, off) =>
  `<div class="drop"><button type="button" class="pickbtn" data-do="menu" data-name="${name}" aria-haspopup="listbox" aria-expanded="false" aria-label="${label}, ${opts.find(o => o[0] === val)?.[1]}" ${off ? 'disabled' : ''}><b id="v-${name}">${opts.find(o => o[0] === val)?.[1] ?? ''}</b>${ic('down')}</button><ul role="listbox" aria-label="${label}" tabindex="-1" hidden>${opts.map(([v, t]) => `<li role="option" tabindex="-1" data-do="opt" data-name="${name}" data-v="${v}" aria-selected="${v === val}">${t}${v === val ? ic('check') : ''}</li>`).join('')}</ul></div>`;
const BRAND = `<span class="brand">${MARK}<b>Wanderlot</b></span>`;
export class UI {
  constructor(app, world) {
    this.app = app;
    this.w = world;
    this.root = $('#ui');
    this.trade = null;
    this.look = null;
    this.ask = null;
    this.logs = [];
    this.lastMe = -1;
    this.phone = matchMedia('(max-width:900px),(max-height:520px)');
    this.phone.addEventListener('change', () => this.place());
    this.root.addEventListener('click', e => {
      const b = e.target.closest('[data-do]');
      if (!b || b.disabled) return;
      // A mouse or finger already threw the dice on release; only a keyboard press arrives here alone.
      if (b.dataset.do === 'roll' && e.detail) return;
      sfx.click();
      this.do(b.dataset.do, b.dataset);
    });
    // Press and hold the roll button to shake the dice, let go to throw. A quick tap throws straight away.
    this.root.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-do=roll]');
      if (!b || b.disabled || e.button || this.shaking || this.mineNow() < 0) return;
      e.preventDefault();
      this.shaking = b;
      b.classList.add('held');
      app.grab(this.mineNow());
    });
    const letGo = ok => {
      if (!this.shaking) return;
      this.shaking.classList.remove('held');
      this.shaking = null;
      app.release(ok);
      if (ok) this.do('roll', {});
      else this.refresh();
    };
    addEventListener('pointerup', () => letGo(true));
    addEventListener('pointercancel', () => letGo(false));
    addEventListener('blur', () => letGo(false));
    addEventListener('keyup', e => e.code === 'Space' && letGo(true));
    this.root.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const name = String(f.get('name')).trim() || 'Guest';
      localStorage.wlName = name;
      app.joinRoom(String(f.get('code')).trim().toUpperCase(), name);
    });
    this.root.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.seat != null) {
        const i = +t.dataset.seat,
          s = app.G.seats[i];
        if ((s.me || s.kind === 'me') && t.value.trim()) localStorage.wlName = t.value.trim();
        app.edit({ t: 'look', name: t.value, seat: i });
      }
      if (t.dataset.rule) {
        this.refocus = t.dataset.rule;
        app.edit({ t: 'rule', rule: t.dataset.rule, on: t.checked });
      }
    });
    this.root.addEventListener('input', e => {
      const k = e.target.dataset.cash;
      if (!k) return;
      const v = Math.min(+e.target.max, Math.max(0, Math.floor(+e.target.value || 0)));
      this.trade[k] = v;
      this.root.querySelectorAll(`[data-cash=${k}]`).forEach(q => {
        if (q !== e.target) q.value = v;
        q.style.setProperty('--f', v / (+q.max || 1));
      });
      this.sum();
    });
    addEventListener('pointerdown', e => {
      if (!e.target.closest?.('.drop')) this.shut();
    });
    this.root.addEventListener('keydown', e => {
      const d = e.target.closest('.drop');
      if (!d) return;
      const L = d.querySelector('ul'),
        o = [...L.children],
        at = o.indexOf(document.activeElement),
        k = e.key;
      if (L.hidden) {
        if (k === 'ArrowDown' || k === 'ArrowUp') {
          e.preventDefault();
          d.querySelector('button').click();
        }
        return;
      }
      if (k === 'Tab') return this.shut();
      const to = {
        ArrowDown: Math.min(o.length - 1, at + 1),
        ArrowUp: Math.max(0, at - 1),
        Home: 0,
        End: o.length - 1,
      }[k];
      if (to != null) {
        e.preventDefault();
        o[to].focus();
      }
      if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        e.stopPropagation();
        document.activeElement.click();
      }
      if (k === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.shut();
        d.querySelector('button').focus();
      }
    });
    addEventListener('keydown', e => {
      if (e.target.matches('input,select')) return;
      if (e.code === 'Space' && !e.target.closest('button')) {
        const b = $('.dock .main:not(:disabled)');
        if (b) {
          e.preventDefault();
          if (b.dataset.do !== 'roll') return e.repeat || b.click();
          if (this.shaking || this.mineNow() < 0) return;
          this.shaking = b;
          b.classList.add('held');
          app.grab(this.mineNow());
        }
      }
      if (e.code === 'Escape') this.close();
    });
  }
  shut() {
    document.querySelectorAll('.drop ul:not([hidden])').forEach(u => {
      u.hidden = true;
      u.previousElementSibling.setAttribute('aria-expanded', 'false');
    });
  }
  get s() {
    return this.app.G.view;
  }
  mineNow() {
    const G = this.app.G;
    if (G.busy || !G.state) return -1;
    const a = actor(G.state);
    return G.mine.has(a) && !G.state.players[a].bot ? a : -1;
  }
  do(k, d) {
    const { app } = this,
      G = app.G,
      a = this.mineNow(),
      i = +d.i,
      go = (type, x) => app.act({ type, p: a, ...x });
    ({
      local: () => app.local(),
      host: () => app.hostRoom(),
      join: () => this.join(),
      home: () => {
        if (G.room) app.quit();
        this.home();
      },
      start: () => app.start(),
      resume: () => app.resume(),
      rejoin: () => app.rejoin(),
      again: () => app.again(),
      back: () => app.back(),
      quit: () => app.quit(),
      add: () => {
        if (d.kind === 'friend' && G.seats[0].name === 'You') G.seats[0].name = 'Player 1';
        app.edit({ t: d.kind });
      },
      drop: () => app.edit({ t: 'drop', seat: +d.s }),
      token: () => {
        this.picking = this.picking === +d.s ? null : +d.s;
        this.lobby();
      },
      choose: () => {
        this.picking = null;
        app.edit({ t: 'look', token: d.t, seat: +d.s });
        this.lobby();
      },
      menu: () => {
        const b = $(`.pickbtn[data-name=${d.name}]`),
          u = b.nextElementSibling,
          open = u.hidden;
        this.shut();
        if (open) {
          u.hidden = false;
          b.setAttribute('aria-expanded', 'true');
          u.querySelector('[aria-selected=true]')?.focus();
        }
      },
      opt: () => {
        app.edit({ t: 'cash', cash: +d.v });
        $(`.pickbtn[data-name=${d.name}]`)?.focus();
      },
      copy: async () => {
        const u = `${location.origin}${location.pathname}?room=${G.code}`;
        try {
          await navigator.clipboard.writeText(u);
          this.toast('Invite link copied');
        } catch {
          this.toast(u);
        }
      },
      roll: () => go('roll'),
      end: () => go('end'),
      buy: () => go('buy'),
      decline: () => go('decline'),
      fee: () => go('leave'),
      usepass: () => go('leave', { pass: true }),
      bid: () => go('bid', { n: +d.n }),
      pass: () => go('pass'),
      settle: () => go('settle'),
      bankrupt: () => {
        this.drawer(false);
        this.ask = 'bankrupt';
        this.modal();
      },
      reallybankrupt: () => {
        this.close();
        go('bankrupt');
      },
      build: () => go('build', { i }),
      sell: () => go('sell', { i }),
      pawn: () => go('pawn', { i }),
      redeem: () => go('redeem', { i }),
      yes: () => go('answer', { yes: true }),
      no: () => go('answer', { yes: false }),
      trade: () => {
        this.drawer(false);
        this.look = null;
        this.trade = { to: null };
        this.ask = 'trade';
        this.modal();
      },
      partner: () => {
        this.trade = { to: d.p === '' ? null : +d.p, give: [], get: [], giveCash: 0, getCash: 0 };
        this.ask = 'trade';
        this.look = null;
        this.modal();
      },
      pick: () => {
        const l = this.trade[d.side];
        l.includes(i) ? l.splice(l.indexOf(i), 1) : l.push(i);
        const q = $(`[data-do=pick][data-side=${d.side}][data-i="${i}"]`);
        q.setAttribute('aria-pressed', l.includes(i));
        this.sum();
      },
      offer: () => {
        const t = this.trade;
        this.close();
        go('offer', t);
      },
      rules: () => {
        this.ask = 'rules';
        this.modal();
      },
      close: () => this.close(),
      who: () => {
        this.seen = +d.p === this.me() ? null : +d.p;
        this.props();
        if (this.phone.matches) this.drawer(true);
      },
      drawer: () => {
        this.seen = null;
        this.drawer(!$('.drawer').classList.contains('open'));
        this.props();
      },
      flat: () => app.setView('flat'),
      solid: () => app.setView('solid'),
      view: () => {
        this.over = !this.over;
        this.over ? this.w.overview() : this.w.follow(this.s.players[this.s.cur].pos);
      },
      sound: () => {
        toggle();
        this.top();
      },
      inspect: () => this.inspect(i),
    })[k]?.();
  }
  home(err) {
    const saved = localStorage.wlSave4,
      last = lastRoom(),
      room = new URLSearchParams(location.search).get('room');
    if (room && !err && !this.asked) {
      this.asked = true;
      return this.join(room);
    }
    this.root.innerHTML = `<main class="home"><h1>${MARK}Wanderlot</h1><p>Buy cities around the world, build hotels and outlast your friends.</p>${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}<div class="menu"><button class="btn main" data-do="host">Play online with friends</button><button class="btn" data-do="join">Join with a code</button><button class="btn" data-do="local">Play on this screen</button>${saved ? '<button class="btn quiet" data-do="resume">Continue your last game</button>' : ''}${last ? `<button class="btn quiet" data-do="rejoin">Return to room ${last.code}</button>` : ''}</div></main>`;
  }
  // Shown while the connection is down. Moves are paused, not lost.
  offline(on) {
    $('.offline')?.remove();
    if (!on) return;
    const e = document.createElement('p');
    e.className = 'offline';
    e.setAttribute('role', 'status');
    e.textContent = 'Connection lost. Reconnecting…';
    document.body.append(e);
  }
  wait(m) {
    this.root.innerHTML = `<main class="home"><h1>${MARK}Wanderlot</h1><p>${esc(m)}…</p></main>`;
  }
  join(code = '') {
    this.root.innerHTML = `<main class="home"><h1>${MARK}Wanderlot</h1><form class="join"><label>Room code<input name="code" required minlength="6" maxlength="6" autocomplete="off" autocapitalize="characters" value="${esc(code)}" placeholder="K7MQ2X"></label><label>Your name<input name="name" required maxlength="14" value="${esc(localStorage.wlName || '')}" autocomplete="nickname"></label><button class="btn main">Join the room</button><button type="button" class="btn quiet" data-do="home">Back</button></form></main>`;
  }
  lobby() {
    const G = this.app.G,
      H = this.app.isHost(),
      local = G.mode === 'local',
      O = G.opts,
      keep = $('.cols')?.scrollTop || 0,
      dis = H ? '' : 'disabled';
    if (G.state) return;
    const mine = q => local || q.me || (H && q.kind === 'bot');
    const tag = q =>
        q.kind === 'bot'
          ? 'Bot'
          : local
            ? q.kind === 'me'
              ? TOKEN_NAMES[q.token]
              : 'On this screen'
            : q.off
              ? 'Reconnecting'
              : q.me
                ? q.host
                  ? 'You, hosting'
                  : 'You'
                : q.host
                  ? 'Hosting'
                  : 'Online',
      pk = G.seats[this.picking];
    const seat = (q, i) =>
      `<li><button class="face3" data-do="token" data-s="${i}" aria-expanded="${this.picking === i}" aria-label="Change ${esc(q.name)}’s character, now ${TOKEN_NAMES[q.token]}" ${mine(q) ? '' : 'disabled'}><img src="${this.w.portrait(q.token, q.color)}" alt=""></button>${H && q.kind !== 'me' && !q.me ? `<button class="icon gone" data-do="drop" data-s="${i}" aria-label="Remove ${esc(q.name)}">${ic('x')}</button>` : ''}${mine(q) ? `<input data-seat="${i}" value="${esc(q.name)}" maxlength="14" aria-label="Player name">` : `<b>${esc(q.name)}</b>`}<small>${tag(q)}</small></li>`;
    const empty = i =>
      `<li class="empty">${H && i === G.seats.length ? `<button data-do="add" data-kind="bot">${ic('plus')}Add bot</button>${G.mode === 'local' ? `<button data-do="add" data-kind="friend">${ic('plus')}Add friend</button>` : ''}` : ''}</li>`;
    // Someone else's change can redraw the lobby mid-word, so keep what is being typed.
    const typing = document.activeElement?.dataset.seat != null && document.activeElement,
      draft = typing && { seat: typing.dataset.seat, value: typing.value, at: typing.selectionStart };
    this.root.innerHTML = `<main class="lobby"><header><h2>${G.mode === 'local' ? 'Who is playing?' : `Room ${esc(G.code)}`}</h2>${!local ? `<button class="btn" data-do="copy">${ic('copy')}Copy invite link</button>` : ''}</header><div class="cols"><section>${pk ? `<div class="pickhead"><h3>Pick a character for ${esc(pk.name)}</h3><button class="btn small" data-do="token" data-s="${this.picking}">Done</button></div><div class="chars">${TOKENS.map(t => `<button data-do="choose" data-s="${this.picking}" data-t="${t}" aria-pressed="${pk.token === t}" ${G.seats.some((q, j) => j !== this.picking && q.token === t) ? 'disabled' : ''}><img src="${this.w.portrait(t, pk.color)}" alt="">${TOKEN_NAMES[t]}</button>`).join('')}</div>` : `<ul class="seats">${G.seats.map(seat).join('')}${H && G.seats.length < MAX_SEATS ? empty(G.seats.length) : ''}</ul>`}</section><section class="rules"><h3>Rules</h3><div class="list"><div class="rule fixed"><span class="tile">${ic('cash')}</span><span><b>Starting cash</b><small>Play until only one player isn’t bankrupt.</small></span>${drop(
      'cash',
      'Starting cash',
      CASH_OPTIONS.map(v => [v, money(v)]),
      O.cash,
      !H,
    )}</div>${Object.entries(RULES)
      .map(
        ([k, q]) =>
          `<label class="rule"><span class="tile">${q.icon === 'x2' ? '×2' : ic(q.icon)}</span><span><b>${q.name}</b><small id="h-${k}">${q.text}</small></span><input type="checkbox" role="switch" data-rule="${k}" aria-label="${q.name}" aria-describedby="h-${k}" ${O.rules[k] ? 'checked' : ''} ${dis}></label>`,
      )
      .join(
        '',
      )}</div></section></div><footer>${H ? `<button class="btn quiet" data-do="home">Back</button><span>${G.seats.length < 2 ? (!local ? 'Invite a friend or add a bot to start' : 'Add one more player to start') : ''}</span><button class="btn main" data-do="start" ${G.seats.length < 2 ? 'disabled' : ''}>Start the game</button>` : '<button class="btn quiet" data-do="home">Leave room</button><span>Waiting for the host to start</span>'}</footer></main>`;
    $('.cols').scrollTop = keep;
    const field = draft && $(`input[data-seat="${draft.seat}"]`);
    if (field) {
      field.value = draft.value;
      field.focus();
      field.setSelectionRange(draft.at, draft.at);
    }
    if (this.refocus) {
      $(`[data-rule=${this.refocus}]`)?.focus();
      this.refocus = null;
    }
  }
  // ---------- the game screen ----------
  me() {
    const G = this.app.G,
      a = this.mineNow();
    if (a >= 0) return (this.lastMe = a);
    const m = [...G.mine].filter(p => !this.s.players[p].out);
    return m.includes(this.lastMe) ? this.lastMe : (m[0] ?? -1);
  }
  you(p) {
    const m = this.app.G.mine;
    return m.size === 1 && m.has(p);
  }
  nm(p) {
    return this.you(p) ? 'You' : this.s.players[p].name;
  }
  face(p) {
    const q = this.s.players[p];
    return this.w.portrait(q.token, q.color, true);
  }
  game() {
    Object.assign(this, {
      look: null,
      ask: null,
      trade: null,
      over: false,
      seen: null,
      card: null,
      logs: [],
    });
    this.root.innerHTML = `<div class="game"><aside class="left"></aside><section class="stage"><div class="roll" aria-hidden="true"></div><div class="news" hidden></div><div class="modal" hidden></div><button class="here" data-do="inspect"></button><nav class="dock" aria-label="Your move"></nav></section><aside class="right"><ol class="rail" aria-label="Players"></ol><div class="drawer"><div class="acts"></div><section class="props"></section></div></aside></div>`;
    this.place();
    this.refresh();
  }
  place() {
    const st = $('.stage'),
      f = this.app.flat,
      dock = $('.dock');
    if (!st) return;
    const flat = this.app.view === 'flat';
    document.body.dataset.view = this.app.view;
    if (flat) st.prepend(f.el);
    else f.el.remove();
    (flat && !this.phone.matches ? f.el.querySelector('.slot') : st).append(dock);
  }
  drawer(on) {
    $('.drawer')?.classList.toggle('open', on);
  }
  top() {
    const s = this.s,
      t = $('.left'),
      G = this.app.G,
      flat = this.app.view === 'flat';
    if (!t) return;
    const k = stock(s),
      ib = (d, l, i) =>
        `<button class="icon" data-do="${d}" aria-label="${l}" title="${l}">${ic(i)}</button>`;
    t.innerHTML = `${BRAND}<div class="seg" role="group" aria-label="Board view"><button data-do="flat" aria-pressed="${flat}">2D</button><button data-do="solid" aria-pressed="${!flat}">3D</button></div><dl class="facts"><div><dt>Round</dt><dd>${s.round}</dd></div><div title="Pieces left in the bank"><dt>Bank</dt><dd aria-label="${k.houses} houses and ${k.hotels} hotels">${HOUSE}${k.houses}${HOTEL}${k.hotels}</dd></div>${s.rules.vacation ? `<div title="Whoever lands on Vacation takes this"><dt>Vacation cash</dt><dd id="pot">${money(s.pot)}</dd></div>` : ''}</dl>${G.code && G.mode !== 'local' ? `<button class="btn small invite" data-do="copy">${ic('copy')}Room ${esc(G.code)}</button>` : ''}<div class="tools">${flat ? '' : ib('view', 'See the whole board', 'eye')}${ib('rules', 'Rules of this game', 'book')}${ib('sound', soundOn() ? 'Turn sound off' : 'Turn sound on', soundOn() ? 'on' : 'off')}${ib('quit', 'Leave the game', 'out')}</div>`;
  }
  rail() {
    const s = this.s,
      r = $('.rail'),
      now = actor(s);
    if (!r) return;
    r.innerHTML = s.order
      .map(i => s.players[i])
      .map(p => {
        const L = owns(s, p.id).sort((a, b) => a - b),
          on = s.phase === 'over' ? false : p.id === (s.phase === 'auction' || s.trade ? now : s.cur);
        return `<li><button class="player ${on ? 'on' : ''} ${p.out ? 'gone' : ''}" data-do="who" data-p="${p.id}" style="--c:${esc(p.color)}" aria-label="${esc(p.name)}, ${money(p.cash)}, ${L.length} properties"><img class="face" src="${this.face(p.id)}" alt=""><span class="nm"><b>${esc(p.name)}${this.you(p.id) && p.name !== 'You' ? ' (you)' : ''}</b><small>${p.out ? 'Out of the game' : s.phase === 'order' ? (s.throws[p.id] ? `Threw ${s.throws[p.id]}` : 'Yet to throw') : p.jail ? 'In prison' : L.length ? '' : 'No properties yet'}${p.out || p.jail || s.phase === 'order' ? '' : L.map(i => `<i style="background:${DISTRICTS[SPACES[i].district]?.color || '#8cc8ee'}"></i>`).join('')}</small></span><strong>${money(p.cash)}</strong></button></li>`;
      })
      .join('');
  }
  acts() {
    const s = this.s,
      a = this.mineNow(),
      e = $('.acts');
    if (!e) return;
    const ok = a >= 0 && !s.trade && ['roll', 'manage'].includes(s.phase),
      foes = s.players.filter(p => !p.out && p.id !== a).length;
    e.innerHTML = `<button class="btn" data-do="trade" ${ok && foes && s.traded < 3 ? '' : 'disabled'} title="${ok ? 'Swap cities and cash' : 'You can trade on your turn'}">${ic('swap')}Trade</button><button class="btn danger" data-do="bankrupt" ${ok || (a >= 0 && s.phase === 'debt') ? '' : 'disabled'} title="${ok ? 'Give up and leave the game' : 'You can do this on your turn'}">${ic('flag')}Bankrupt</button>`;
  }
  props() {
    const s = this.s,
      e = $('.props'),
      me = this.me(),
      p = this.seen != null && !s.players[this.seen].out ? this.seen : me;
    if (!e) return;
    if (p < 0) {
      e.innerHTML = '';
      return;
    }
    const L = owns(s, p).sort((a, b) => a - b),
      a = this.mineNow(),
      mine = p === a,
      keys = [...new Set(L.map(i => SPACES[i].district || SPACES[i].kind))],
      keep = e.scrollTop;
    const row = i => {
      const d = s.deeds[i],
        sp = SPACES[i],
        q = (k, t) => `<button class="btn tiny" data-do="${k}" data-i="${i}">${t}</button>`;
      let act = '';
      if (mine && s.phase === 'debt')
        act = canSell(s, a, i)
          ? q('sell', `Sell +${money(sellValue(s, i))}`)
          : canPawn(s, a, i)
            ? q('pawn', `Mortgage +${money(mortgageValue(i))}`)
            : '';
      else if (mine && canBuild(s, a, i))
        act = q('build', `${d.level === 4 ? HOTEL : HOUSE} ${money(buildCost(i))}`);
      return `<li class="${d.pawned ? 'pawned' : ''}"><button class="line" data-do="inspect" data-i="${i}"><b>${esc(sp.name)}</b><span>${d.pawned ? 'Mortgaged' : pieces(d.level) || ''}</span><em>${d.pawned ? '' : sp.kind === 'company' ? `dice ×${rentFor(s, i, 1) || 4}` : money(rentFor(s, i))}</em></button>${act}</li>`;
    };
    e.innerHTML = `<header><h2>${p === me ? 'My properties' : `${esc(s.players[p].name)}’s properties`}</h2>${p === me ? (this.phone.matches ? `<button class="icon" data-do="drawer" aria-label="Close">${ic('x')}</button>` : `<span>${L.length || ''}</span>`) : `<button class="btn tiny" data-do="who" data-p="${me}">Back to mine</button>`}</header>${
      L.length
        ? keys
            .map(k => {
              const D = DISTRICTS[k],
                l = L.filter(i => (SPACES[i].district || SPACES[i].kind) === k),
                all = D ? group(k).length : SPACES.filter(x => x.kind === k).length;
              return `<section class="set" style="--c:${D?.color || '#8cc8ee'}"><h3><img src="${D ? flagUrl(k) : glyphUrl(SPACES[l[0]])}" alt="">${D ? D.name : k === 'airport' ? 'Airports' : 'Companies'}<span>${l.length === all && D ? 'Full set' : `${l.length} of ${all}`}</span></h3><ul>${l.map(row).join('')}</ul></section>`;
            })
            .join('')
        : `<p>${p === me ? 'Land on a city nobody owns to buy it. Own every city in a country to build there.' : 'Nothing yet.'}</p>`
    }`;
    e.scrollTop = keep;
  }
  active(p) {
    this.s.cur = p;
    document.body.style.setProperty('--turn', this.s.players[p].color);
    this.here(this.s.players[p].pos);
    this.rail();
    this.over = false;
  }
  cash(p) {
    const el = $(`.rail [data-p="${p}"] strong`);
    if (!el) return;
    const from = +el.textContent.replace(/\D/g, ''),
      to = this.s.players[p].cash,
      t0 = performance.now();
    if (to === from) return;
    el.className = to > from ? 'gain' : 'loss';
    const tag = document.createElement('em');
    tag.className = `delta ${el.className}`;
    tag.textContent = `${to > from ? '+' : '−'}${money(Math.abs(to - from))}`;
    el.parentElement.querySelector('.delta')?.remove();
    el.parentElement.append(tag);
    setTimeout(() => tag.remove(), 1700);
    const f = () => {
      const k = Math.min(1, (performance.now() - t0) / 380);
      el.textContent = money(Math.round(from + (to - from) * k));
      if (k < 1) requestAnimationFrame(f);
    };
    f();
  }
  total(d) {
    const r = $('.roll');
    if (r) {
      r.innerHTML = d ? (d[0] === d[1] ? `<small>Doubles</small>${d[0] + d[1]}` : d[0] + d[1]) : '';
      r.classList.toggle('twin', !!d && d[0] === d[1]);
      r.classList.toggle('show', !!d);
    }
  }
  // Every event worth remembering is announced, and also kept in the short log on the 2D board
  say(t, p) {
    $('#say').textContent = t;
    if (p != null) {
      this.logs = [{ face: this.face(p), html: esc(t) }, ...this.logs].slice(0, 6);
      this.app.flat.log(this.logs);
    }
  }
  toast(t) {
    const e = document.createElement('div');
    e.className = 'toast';
    e.textContent = t;
    $('#floats').append(e);
    setTimeout(() => e.remove(), 3200);
  }
  float(p, t, up) {
    const [x, y] = this.app.stage.screen(p),
      e = document.createElement('div');
    e.className = `float ${up ? 'up' : 'down'}`;
    e.textContent = t;
    e.style.left = Math.max(50, Math.min(innerWidth - 50, x)) + 'px';
    e.style.top = Math.max(60, y - 34) + 'px';
    $('#floats').append(e);
    setTimeout(() => e.remove(), 1500);
  }
  news(html, c, ms = 1900) {
    const e = $('.news');
    if (!e) return;
    e.innerHTML = html;
    e.style.setProperty('--c', c);
    e.hidden = false;
    clearTimeout(this.bt);
    this.bt = setTimeout(() => (e.hidden = true), ms);
  }
  banner(a, b, c) {
    this.news(`<div><h2>${esc(a)}</h2><p>${esc(b)}</p></div>`, c);
  }
  sold(p, i, n, how) {
    const sp = SPACES[i];
    this.news(
      `<img class="thumb" src="${pic(sp)}" alt=""><div><h2>${esc(sp.name)} is sold</h2><p><img class="face" src="${this.face(p)}" alt="">${esc(this.nm(p))} ${how === 'auction' ? 'won it for' : 'paid'} ${money(n)}</p></div>`,
      this.s.players[p].color,
    );
  }
  // Whose turn it is: their character leans over a card in their colour, then the world comes back into focus
  async turn(p, ms) {
    const q = this.s.players[p],
      e = document.createElement('div');
    e.className = 'turncard';
    e.style.setProperty('--c', q.color);
    e.innerHTML = `<img src="${this.w.portrait(q.token, q.color)}" alt=""><div><h2>${this.you(p) ? 'Your turn' : esc(q.name)}</h2><p>${q.jail ? 'In prison. Doubles open the door' : this.you(p) ? 'Hold to shake, let go to throw' : 'is up next'}</p></div>`;
    $('.stage').append(e);
    await new Promise(r => setTimeout(r, ms / this.app.G.speed));
    e.classList.add('bye');
    setTimeout(() => e.remove(), 260);
  }
  // A short, loud moment: payday
  burst(a, b) {
    const e = document.createElement('div');
    e.className = 'burst';
    e.innerHTML = `<i></i><b>${esc(a)}</b><strong>${esc(b)}</strong>`;
    $('.stage').append(e);
    setTimeout(() => e.remove(), 1500);
  }
  // Someone lands on a place that is owned: its deed swings in with the owner's name on it
  visit(i) {
    this.leave();
    const s = this.s,
      sp = SPACES[i],
      d = s.deeds[i],
      o = s.players[d.owner],
      rent = d.pawned ? 0 : sp.kind === 'company' ? null : rentFor(s, i),
      e = document.createElement('div');
    e.className = 'visit';
    e.style.setProperty('--c', this.color(i));
    e.style.setProperty('--o', o.color);
    e.innerHTML = `<img class="scene" src="${pic(sp)}" alt=""><h2>${esc(sp.name)}</h2><p>${rent == null ? 'Rent follows the dice' : rent ? 'Rent' : 'Mortgaged'}</p>${rent ? `<strong>${money(rent)}</strong>` : ''}<div class="plate"><img class="face" src="${this.face(d.owner)}" alt=""><span>${this.you(d.owner) ? 'You own this' : `${esc(o.name)}’s place`}</span></div>`;
    $('.stage').append(e);
  }
  leave() {
    document.querySelectorAll('.visit').forEach(e => {
      e.className = 'visit bye';
      setTimeout(() => e.remove(), 240);
    });
  }
  // On a phone the 2D board leaves room for a closer look at the space in play
  here(i) {
    const e = $('.here');
    if (!e) return;
    const sp = SPACES[i],
      d = this.s.deeds[i],
      o = d && this.s.players[d.owner];
    e.style.setProperty('--c', this.color(i));
    e.innerHTML = `<img src="${pic(sp)}" alt=""><div><b>${esc(sp.name)}</b><span>${o ? `<img class="face" style="--c:${esc(o.color)}" src="${this.face(o.id)}" alt="">${this.you(o.id) ? 'Yours' : esc(o.name)}` : sp.price ? 'For sale' : (DISTRICTS[sp.district]?.name ?? '')}</span></div><strong>${o ? (d.pawned || sp.kind === 'company' ? '' : `${money(rentFor(this.s, i))}<small>rent</small>`) : sp.price ? money(sp.price) : ''}</strong>`;
    e.dataset.i = i;
  }
  // The drawn card arrives face down and turns over: a postcard with a picture, a stamp and one line of news
  // `k` is the card's place in its deck, which is also the number of its picture
  async drawn(c, p, mine, deck, n, k = 0) {
    const m = $('.modal'),
      name = deck === 'surprise' ? 'Surprise' : 'Treasure',
      gain = n || c.each,
      goes = c.jail ? 'Go to prison' : c.pass ? 'Keep this card until you need it' : this.route(c),
      result = gain
        ? `<strong class="${gain > 0 ? 'plus' : 'minus'}">${gain > 0 ? '+' : '−'}${money(Math.abs(gain))}${c.each ? ' from each rival' : ''}</strong>`
        : `<strong>${goes || 'Nothing to pay'}</strong>`;
    this.card = 'drawn';
    m.innerHTML = `<div class="postcard ${deck}"><div class="turn"><div class="side back" aria-hidden="true"><img src="${glyphUrl({ kind: deck }, '#ffffff')}" alt=""></div><article class="side front"><header><img class="face" src="${this.face(p)}" style="--c:${esc(this.s.players[p].color)}" alt=""><h2>${name}</h2></header><img class="art" src="./cards/${deck}-${k + 1}.webp" alt=""><svg class="mark-post" viewBox="0 0 120 60" aria-hidden="true"><circle cx="30" cy="30" r="24"/><circle cx="30" cy="30" r="15"/><path d="M56 14q8-6 16 0t16 0 16 0M56 26q8-6 16 0t16 0 16 0M56 38q8-6 16 0t16 0 16 0"/></svg><p>${esc(c.text)}</p>${result}</article></div></div>`;
    m.hidden = false;
    await new Promise(r => setTimeout(r, (mine ? 3600 : 2600) / this.app.G.speed));
    this.card = null;
    m.hidden = true;
    m.replaceChildren();
  }
  route(c) {
    if (c.to != null) return `Travel to ${SPACES[c.to].name}`;
    if (c.near) return `Travel to the next ${c.near}`;
    if (c.step) return `${c.step > 0 ? 'Forward' : 'Back'} ${Math.abs(c.step)} spaces`;
    return '';
  }
  close() {
    Object.assign(this, { look: null, ask: null, trade: null });
    this.drawer(false);
    this.app.stage.glow(null);
    this.refresh();
  }
  inspect(i) {
    const s = this.s;
    if (this.card || s.phase === 'auction' || (this.mineNow() >= 0 && (s.phase === 'buy' || s.trade))) return;
    this.drawer(false);
    this.look = i;
    this.ask = null;
    this.app.stage.glow(i);
    this.modal();
  }
  pending() {
    document
      .querySelectorAll('.dock button,.modal button,.acts button,.props .tiny')
      .forEach(b => (b.disabled = true));
  }
  head(sp, sub) {
    const D = DISTRICTS[sp.district];
    return `<div class="photo"><img src="${pic(sp)}" alt=""><img class="badge" src="${D ? flagUrl(sp.district) : glyphUrl(sp, '#14303d')}" alt=""></div><header><h2>${esc(sp.name)}</h2><small>${sub ?? (D ? D.name : { airport: 'Airport', company: 'Company' }[sp.kind] || '')}</small></header>`;
  }
  color(i) {
    const sp = SPACES[i];
    return DISTRICTS[sp.district]?.color || KIND[sp.icon || sp.kind];
  }
  facts(i) {
    const sp = SPACES[i],
      s = this.s,
      d = s.deeds[i],
      tr = (h, v, now) => `<tr class="${now ? 'now' : ''}"><th>${h}</th><td>${v}</td></tr>`;
    if (sp.kind === 'city') {
      const R = l => Math.round((sp.price * RENT_MULT[l]) / 2) * 2,
        full = d && !d.level && hasSet(s, d.owner, sp.district);
      return `<table>${tr('Rent', money(Math.round(R(0))), d && !d.level && !(full && s.rules.double))}${s.rules.double ? tr('With the full country', money(Math.round(R(0) * 2)), full) : ''}${[1, 2, 3, 4, 5].map(l => tr(`<span aria-label="${LEVELS[l]}">${pieces(l)}</span>`, money(Math.round(R(l))), d?.level === l)).join('')}</table><p class="cost"><span>${HOUSE}${HOTEL} cost ${money(buildCost(i))} each</span>${s.rules.mortgage ? `<span>Mortgage ${money(mortgageValue(i))}</span>` : ''}</p>`;
    }
    if (sp.kind === 'airport') {
      const n = d ? owns(s, d.owner).filter(j => SPACES[j].kind === 'airport').length : 0;
      return `<table>${[1, 2, 3, 4].map(q => tr(`${q} ${q > 1 ? 'airports' : 'airport'} owned`, money(Math.round(AIRPORT_RENT[q])), q === n)).join('')}</table>`;
    }
    if (sp.kind === 'company') {
      const n = d ? owns(s, d.owner).filter(j => SPACES[j].kind === 'company').length : 0;
      return `<table>${tr('One company owned', '4 × the dice', n === 1)}${tr('Both companies owned', '10 × the dice', n === 2)}</table>`;
    }
    return `<p>${{ start: 'Collect $200 every time you pass.', prison: `Just visiting, unless you were sent here. To get out, roll doubles, pay ${money(FINE)} or use a free pass. You leave on your third try either way.`, vacation: s.rules.vacation ? `Land here and take the vacation cash, ${money(s.pot)} right now.` : 'A free rest. Nothing happens here.', goprison: 'Land here and you go straight to prison.', surprise: 'Draw a card. It can send you anywhere.', treasure: 'Draw a card. Most of them pay you.', tax: sp.pct ? `Pay ${sp.pct}% of your cash.` : `Pay ${money(sp.flat || 0)}.` }[sp.kind]}</p>`;
  }
  odds(i) {
    return `<p class="odds">${ic('dice')}Each turn, a rival has a ${ODDS[i]}% chance of landing here</p>`;
  }
  owner(i) {
    const d = this.s.deeds[i];
    if (!d) return SPACES[i].price ? `<p class="owner">For sale at ${money(SPACES[i].price)}</p>` : '';
    return `<p class="owner" style="--c:${esc(this.s.players[d.owner].color)}"><img class="face" src="${this.face(d.owner)}" alt="">${this.you(d.owner) ? 'You own this' : `${esc(this.s.players[d.owner].name)} owns this`}${d.pawned ? ', mortgaged' : ''}</p>`;
  }
  refresh() {
    const s = this.s;
    if (!s || !$('.dock')) return;
    const now = s.players[Math.max(0, s.cur)];
    document.body.style.setProperty('--turn', now.color);
    if (!this.app.G.busy) this.here(now.pos);
    this.top();
    this.rail();
    this.acts();
    this.props();
    this.dock();
    this.modal();
  }
  dock() {
    const G = this.app.G,
      s = this.s,
      e = $('.dock'),
      a = this.mineNow(),
      b = (k, t, o = '', main) =>
        `<button class="btn ${main ? 'main' : ''}" data-do="${k}" ${o}>${t}</button>`,
      ph = `<button class="btn ph" data-do="drawer">Properties</button><button class="btn ph" data-do="trade" ${a >= 0 && ['roll', 'manage'].includes(s.phase) && s.traded < 3 && !s.trade ? '' : 'disabled'}>Trade</button>`;
    if (s.phase === 'over') {
      e.innerHTML = '';
      return;
    }
    const self = G.state?.players[G.me];
    if (G.mode === 'online' && self?.bot && !self.out) {
      e.innerHTML = `<p>A bot is playing for you.</p>${b('back', 'Take over', '', 1)}`;
      return;
    }
    const who = s.players[Math.max(0, actor(s))],
      tag = t =>
        `<p><img class="face" src="${this.face(who.id)}" style="--c:${esc(who.color)}" alt="">${t}</p>`;
    if (G.busy || a < 0) {
      e.innerHTML =
        tag(
          G.busy
            ? `${esc(this.you(s.cur) ? 'Your' : `${s.players[s.cur].name}’s`)} turn`
            : `${esc(who.name)} is ${s.phase === 'auction' ? 'bidding' : s.trade ? 'reading an offer' : 'playing'}`,
        ).replace(this.face(who.id), this.face(G.busy ? s.cur : who.id)) + ph;
      return;
    }
    const hot = G.mine.size > 1 ? tag(esc(who.name)) : '';
    if (s.trade || s.phase === 'auction' || s.phase === 'buy') {
      e.innerHTML = hot || tag(s.trade ? 'You have an offer' : s.phase === 'buy' ? 'Buy it?' : 'Your bid');
      return;
    }
    if (s.phase === 'debt') {
      const more = Math.max(0, s.debt.n - who.cash);
      e.innerHTML = `<p>You owe ${s.debt.to == null ? 'the bank' : esc(s.players[s.debt.to].name)} ${money(s.debt.n)}. ${more ? `Raise ${money(more)} by selling or mortgaging.` : 'You have enough now.'}</p>${ph}${b('settle', `Pay ${money(s.debt.n)}`, more ? 'disabled' : '', 1)}`;
      if (this.phone.matches && more) this.drawer(true);
      return;
    }
    if (s.phase === 'order') {
      e.innerHTML = hot + b('roll', `${ic('dice')}Throw for order`, '', 1);
      return;
    }
    e.innerHTML =
      hot +
      ph +
      (s.phase === 'roll'
        ? (who.jail
            ? (who.passes ? b('usepass', 'Use free pass') : '') +
              b('fee', `Pay ${money(FINE)}`, who.cash < FINE ? 'disabled' : '')
            : '') +
          b(
            'roll',
            `${ic('dice')}${who.jail ? 'Try for doubles' : s.doubles ? 'Roll again' : 'Hold to roll'}`,
            'title="Hold to shake, let go to throw"',
            1,
          )
        : b('end', 'End turn', '', 1));
  }
  modal() {
    const m = $('.modal'),
      s = this.s,
      G = this.app.G,
      a = this.mineNow();
    if (!m || this.card) return;
    const x = `<button class="icon x" data-do="close" aria-label="Close">${ic('x')}</button>`,
      b = (k, t, o = '', main) =>
        `<button class="btn ${main ? 'main' : ''}" data-do="${k}" ${o}>${t}</button>`,
      show = (h, cls = '') => {
        const old = m.querySelector('.card'),
          same = old?.className === `card ${cls}` && !m.hidden,
          top = old?.scrollTop;
        m.innerHTML = `<article class="card ${cls}">${h}</article>`;
        m.hidden = false;
        m.classList.toggle('still', same);
        if (same) m.firstChild.scrollTop = top;
        return m.firstChild;
      };
    if (s.phase === 'over' && !G.busy) return (($('.news').hidden = true), show(this.end(), 'final'));
    if (s.phase === 'auction' && s.auction) return this.auction(show, a);
    if (a >= 0 && s.trade) return show(this.offer(s.trade), 'swapcard');
    if (a >= 0 && s.phase === 'buy') {
      const w = s.players[a],
        i = w.pos,
        sp = SPACES[i],
        left = w.cash - sp.price;
      show(
        this.head(sp) +
          this.facts(i) +
          this.odds(i) +
          `<p class="after">${left >= 0 ? `You have ${money(w.cash)}. After buying, ${money(left)}.` : `You have ${money(w.cash)}, so you are ${money(-left)} short.`}</p><div class="row">${b('decline', s.rules.auction ? 'Auction it' : 'Skip')}${b('buy', `Buy for ${money(sp.price)}`, left < 0 ? 'disabled' : '', 1)}</div>`,
        'deed',
      ).style.setProperty('--c', this.color(i));
      return;
    }
    if (this.ask === 'trade' && (a < 0 || !['roll', 'manage'].includes(s.phase))) this.ask = null;
    if (this.ask === 'trade') return this.swap(show, a, x);
    if (this.ask === 'bankrupt')
      return show(
        `<h2>Give up?</h2><p>You hand over all your cash and cities${s.debt?.to != null ? ` to ${esc(s.players[s.debt.to].name)}` : ' to the bank'}, and you are out of the game. This cannot be undone.</p><div class="row">${b('close', 'Keep playing')}<button class="btn danger" data-do="reallybankrupt">Go bankrupt</button></div>`,
        'askcard',
      );
    if (this.ask === 'rules')
      return show(
        `<header><h2>Rules of this game</h2>${x}</header><ul class="rulelist">${Object.entries(RULES)
          .map(
            ([k, q]) =>
              `<li class="${s.rules[k] ? '' : 'off'}">${ic(s.rules[k] ? 'check' : 'x')}<span><b>${q.name}${s.rules[k] ? '' : ', off'}</b><small>${q.text}</small></span></li>`,
          )
          .join('')}</ul>`,
        'rulecard',
      );
    if (this.look != null) {
      const i = this.look,
        d = s.deeds[i],
        sp = SPACES[i];
      let act = '';
      if (d && a >= 0 && d.owner === a && ['roll', 'manage', 'debt'].includes(s.phase) && !s.trade) {
        const free = s.phase !== 'debt',
          set = sp.district && hasSet(s, a, sp.district);
        act =
          (sp.district && free && d.level < 5 && !d.pawned
            ? b(
                'build',
                `${d.level === 4 ? HOTEL : HOUSE} Build for ${money(buildCost(i))}`,
                `data-i="${i}" ${canBuild(s, a, i) ? '' : 'disabled'}`,
                canBuild(s, a, i),
              )
            : '') +
          (canSell(s, a, i)
            ? b(
                'sell',
                `Sell ${d.level === 5 ? 'hotel' : 'house'} +${money(sellValue(s, i))}`,
                `data-i="${i}"`,
              )
            : '') +
          (canPawn(s, a, i) ? b('pawn', `Mortgage +${money(mortgageValue(i))}`, `data-i="${i}"`) : '') +
          (d.pawned && free
            ? b(
                'redeem',
                `Pay off ${money(redeemCost(i))}`,
                `data-i="${i}" ${s.players[a].cash >= redeemCost(i) ? '' : 'disabled'}`,
              )
            : '');
        if (sp.district && !set)
          act += `<p class="hint">Own every city in ${DISTRICTS[sp.district].name} to build here.</p>`;
        else if (sp.district && free && d.level < 5 && !canBuild(s, a, i))
          act += `<p class="hint">${s.players[a].cash < buildCost(i) ? 'Not enough cash to build.' : group(sp.district).some(j => s.deeds[j].pawned) ? 'Pay off the mortgages in this country first.' : (d.level === 4 ? stock(s).hotels : stock(s).houses) ? 'Build on your other cities here first.' : 'The bank has run out.'}</p>`;
      } else if (d && a >= 0 && d.owner !== a && ['roll', 'manage'].includes(s.phase) && s.traded < 3)
        act = `<button class="btn" data-do="partner" data-p="${d.owner}">${ic('swap')}Trade with ${esc(s.players[d.owner].name)}</button>`;
      show(
        this.head(sp) +
          x +
          this.owner(i) +
          this.facts(i) +
          this.odds(i) +
          (act ? `<div class="row">${act}</div>` : ''),
        'deed',
      ).style.setProperty('--c', this.color(i));
      return;
    }
    m.hidden = true;
    m.replaceChildren();
  }
  auction(show, a) {
    const s = this.s,
      A = s.auction,
      i = A.i,
      sp = SPACES[i],
      me = a >= 0,
      w = me && s.players[a],
      lead = A.by == null ? null : s.players[A.by],
      turn = this.app.G.busy ? null : A.turn;
    const e = show(
      `<div class="lot">${this.head(sp)}${this.facts(i)}</div><div class="bids"><h3>${lead ? 'Highest bid' : 'Auction'}</h3><p class="high" style="--c:${lead ? esc(lead.color) : 'transparent'}">${lead ? `<img class="face" src="${this.face(A.by)}" alt=""><b>${money(A.bid)}</b><span>${esc(this.nm(A.by))}</span>` : `<span>No bids yet. The price is ${money(sp.price)}, but it can go for less.</span>`}</p><ul>${s.order
        .filter(p => !s.players[p].out)
        .map(
          p =>
            `<li class="${A.in.includes(p) ? '' : 'off'} ${p === turn ? 'on' : ''}" style="--c:${esc(s.players[p].color)}"><img class="face" src="${this.face(p)}" alt=""><b>${esc(this.nm(p))}</b><small>${!A.in.includes(p) ? 'Dropped out' : p === A.by ? 'Leading' : p === turn ? 'Deciding' : money(s.players[p].cash)}</small></li>`,
        )
        .join(
          '',
        )}</ul><div class="bidbar">${me ? `<p><b>${this.app.G.mine.size > 1 ? `${esc(w.name)}, your bid` : 'Your turn to bid'}</b><span>You have ${money(w.cash)}</span></p><div class="row">${[10, 50, 100].map((n, j) => `<button class="btn ${j ? '' : 'main'}" data-do="bid" data-n="${A.bid + n}" ${A.bid + n > w.cash ? 'disabled' : ''}>Bid ${money(A.bid + n)}</button>`).join('')}</div><button class="btn" data-do="pass">Drop out</button>` : `<p><b>${turn == null ? 'Bidding' : `Waiting for ${esc(s.players[turn].name)}`}</b></p>`}</div></div>`,
      'auction',
    );
    e.style.setProperty('--c', this.color(i));
  }
  item(i, extra = '') {
    const sp = SPACES[i];
    return `<img src="${sp.district ? flagUrl(sp.district) : glyphUrl(sp)}" alt=""><b>${esc(sp.name)}</b>${extra || `<span>${money(sp.price)}</span>`}`;
  }
  swap(show, a, x) {
    const s = this.s,
      t = this.trade;
    if (t.to == null)
      return show(
        `<header><h2>Who do you want to trade with?</h2>${x}</header><div class="partners">${s.players
          .filter(p => !p.out && p.id !== a)
          .map(
            p =>
              `<button data-do="partner" data-p="${p.id}" style="--c:${esc(p.color)}"><img class="face" src="${this.face(p.id)}" alt=""><b>${esc(p.name)}</b><span>${money(p.cash)}, ${owns(s, p.id).length} ${owns(s, p.id).length === 1 ? 'property' : 'properties'}</span></button>`,
          )
          .join('')}</div>`,
        'swapcard',
      );
    const side = (k, p, title) => {
      const c = k + 'Cash',
        all = owns(s, p).sort((q, z) => q - z),
        built = i => SPACES[i].district && group(SPACES[i].district).some(j => s.deeds[j]?.level),
        L = all.filter(i => !built(i)),
        held = all.length - L.length,
        max = s.players[p].cash;
      return `<section style="--c:${esc(s.players[p].color)}"><h3><img class="face" src="${this.face(p)}" alt="">${title}</h3><div class="slide"><input type="range" min="0" max="${max}" step="10" value="${t[c]}" data-cash="${c}" style="--f:${t[c] / (max || 1)}" aria-label="${title}, cash"><label>$<input type="number" inputmode="numeric" min="0" max="${max}" value="${t[c]}" data-cash="${c}" aria-label="${title}, exact cash"></label></div><div class="goods">${L.map(i => `<button data-do="pick" data-side="${k}" data-i="${i}" aria-pressed="${t[k].includes(i)}">${this.item(i, s.deeds[i].pawned ? '<span>Mortgaged</span>' : '')}<i>${ic('check')}</i></button>`).join('')}${held ? `<p>${held} ${held === 1 ? 'city has' : 'cities have'} houses in the country. Sell the houses to trade ${held === 1 ? 'it' : 'them'}.</p>` : L.length ? '' : '<p>No properties yet</p>'}</div></section>`;
    };
    show(
      `<header><h2>Trade with ${esc(s.players[t.to].name)}</h2>${x}</header><div class="swap">${side('give', a, 'You give')}<span class="arrows">${ic('swap')}</span>${side('get', t.to, 'You get')}</div><footer><p class="sum"></p><button class="btn" data-do="partner" data-p="">Change player</button><button class="btn main" data-do="offer">Send offer</button></footer>`,
      'swapcard',
    );
    this.sum();
  }
  notes(from, t) {
    const s = this.s,
      own = i => (t.give.includes(i) ? t.to : t.get.includes(i) ? from : s.deeds[i]?.owner);
    return [...new Set([...t.give, ...t.get].map(i => SPACES[i].district).filter(Boolean))]
      .map(d => {
        const o = group(d).map(own);
        return o[0] != null && o.every(q => q === o[0]) && !hasSet(s, o[0], d)
          ? `${this.nm(o[0])} would own all of ${DISTRICTS[d].name}.`
          : '';
      })
      .filter(Boolean)
      .join(' ');
  }
  sum() {
    const e = $('.sum'),
      t = this.trade,
      a = this.mineNow();
    if (!e) return;
    const L = (l, m) => [...(m ? [money(m)] : []), ...l.map(i => SPACES[i].name)].join(', ') || 'nothing',
      any = t.give.length + t.get.length;
    e.innerHTML = any
      ? `You give <b>${esc(L(t.give, t.giveCash))}</b> and get <b>${esc(L(t.get, t.getCash))}</b>. ${esc(this.notes(a, t))}`
      : 'Tap the cities to swap, and add cash if you like.';
    $('[data-do=offer]').disabled = !tradeOk(this.s, a, t);
  }
  offer(t) {
    const s = this.s,
      side = (title, p, l, m) =>
        `<section style="--c:${esc(s.players[p].color)}"><h3><img class="face" src="${this.face(p)}" alt="">${title}</h3><div class="goods">${m ? `<div class="cashline"><b>Cash</b><span>${money(m)}</span></div>` : ''}${l.map(i => `<div>${this.item(i)}</div>`).join('')}${m || l.length ? '' : '<p>Nothing</p>'}</div></section>`,
      n = this.notes(t.from, t);
    return `<header><h2>${esc(s.players[t.from].name)} wants to trade</h2></header><div class="swap">${side('You get', t.from, t.give, t.giveCash)}<span class="arrows">${ic('swap')}</span>${side('You give', t.to, t.get, t.getCash)}</div><footer><p>${esc(n)}</p><button class="btn" data-do="no">Turn it down</button><button class="btn main" data-do="yes">Accept</button></footer>`;
  }
  end() {
    const s = this.s,
      L = [...s.players].sort(
        (a, b) => (b.id === s.winner) - (a.id === s.winner) || worth(s, b.id) - worth(s, a.id),
      );
    return `<h2>${esc(this.nm(s.winner))} ${this.you(s.winner) ? 'win' : 'wins'} the game</h2><p>Everyone else is bankrupt.</p><ol>${L.map(p => `<li style="--c:${esc(p.color)}"><img class="face" src="${this.face(p.id)}" alt=""><b>${esc(p.name)}</b><strong>${p.out ? 'Bankrupt' : money(worth(s, p.id))}</strong></li>`).join('')}</ol><div class="row">${this.app.G.mode === 'local' ? '<button class="btn main" data-do="quit">Back to the start</button>' : `<button class="btn" data-do="quit">Leave room</button>${this.app.isHost() ? '<button class="btn main" data-do="again">Play again together</button>' : '<p>The host can start another game.</p>'}`}</div>`;
  }
}
