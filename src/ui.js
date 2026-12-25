import {
  SPACES,
  DISTRICTS,
  country,
  TOKENS,
  TOKEN_NAMES,
  PCOLORS,
  WEAR,
  STARTER,
  LEVELS,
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
  tradeFee,
  stock,
  sellValue,
} from '../game/engine.js';
import { lastRoom } from './room-memory.js';
import { MAX_SEATS } from '../game/lobby.js';
import { flagUrl, KIND, pic } from './tiles.js';
import { ODDS } from '../game/odds.js';
import { HOUSE, HOTEL, clay, iconOf, pieces } from './icons.js';
import { Show } from './show.js';
import { sfx, toggle, soundOn } from './audio.js';
const short = sp => sp.name.replace(' Airport', '').replace(' Company', ''),
  esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
  $ = s => document.querySelector(s),
  money = n => `$${n.toLocaleString('en-US')}`;
const I = {
  copy: 'M9 9h10v10H9zM5 15V5h10',
  swap: 'M4 8h14m-4-4 4 4-4 4M20 16H6m4-4-4 4 4 4',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  on: 'M4 9.5v5h3.500L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6m2.5-9a8 8 0 0 1 0 12',
  off: 'M4 9.5v5h3.500L12 18.5v-13L7.5 9.5zM16 9.5l5 5m0-5-5 5',
  x: 'm6 6 12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  flag: 'M6 21V4h12l-3 4 3 4H6',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6',
  out: 'M10 4H5v16h5m4-12 4 4-4 4m4-4H9',
};
I.dots = 'M5 12h.01M12 12h.01M19 12h.01';
I.fast = 'm4 6 7 6-7 6zM13 6l7 6-7 6z';
I.pen = 'm4 20 1-4L16 5l3 3L8 19l-4 1Z';
I.back = 'M19 12H5m6-6-6 6 6 6';
I.mail = 'M3.5 6h17v12h-17zM4 6.500l8 6.500 8-6.500';
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
// Who made the game and how to reach them. It opens from the title screen.
const MAIL = 'hello@prodhosh.me',
  FACE = '<img src="./brand/maker.webp" width="192" height="192" alt="">',
  MAKER = `<button type="button" class="maker" popovertarget="contact">${FACE}<span>Made by Prodhosh</span></button><section class="contact" id="contact" popover aria-label="Contact">${FACE}<div><h2>Prodhosh V.S</h2><p>Found a bug or have an idea? Write to me.</p></div><a class="btn main" href="mailto:${MAIL}?subject=Wanderlot">${ic('mail')}${MAIL}</a><button type="button" class="btn" data-do="mail">${ic('copy')}<span>Copy email</span></button><a class="btn" href="https://github.com/PRODHOSH" target="_blank" rel="noopener">GitHub</a></section>`;
// A flag for a city, a clay icon for everything else
// Dark or white text, whichever reads better on a colour
const inkOn = c => {
  const [r, g, b] = [1, 3, 5].map(k => (parseInt(c.slice(k, k + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? '#15131d' : '#ffffff';
};
const tint = c => `--c:${esc(c)};--ci:${inkOn(c)}`;
const badge = sp => (sp.district ? flagUrl(sp.district) : iconOf(sp));
const LOGO = '<h1><img src="./brand/logo.webp" alt="Wanderlot" width="1100" height="315"></h1>';
const COATS = ['Classic', 'Second', 'Third', 'Fourth'];
const TABS = [
  ['token', 'Character'],
  ['color', 'Colour'],
  ['2', 'Outfit'],
  ['3', 'Hat'],
  ['4', 'Glasses'],
  ['5', 'Gear'],
  ['0', 'Fur'],
  ['1', 'Eyes'],
];
// Where the camera stands to show each kind of clothing: turn, height, distance
const VIEWS = {
  token: [0.32, 0.9, 4.3],
  0: [0.32, 0.9, 4.3],
  1: [0.2, 1.02, 2.7],
  2: [0.25, 0.62, 3.1],
  3: [0.3, 1.25, 3.3],
  4: [0.35, 1, 2.8],
  5: [0.4, 0.8, 4],
};
const BEHIND = { 1: 2.5, 4: 2.7, 5: 2.6, 7: 2.7 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const any = l => l[Math.floor(Math.random() * l.length)];
// The look a player last chose, or a surprise on the first visit
export const myLook = () => {
  try {
    const l = JSON.parse(localStorage.wlLook);
    if (TOKENS.includes(l.token) && PCOLORS.includes(l.color)) return l;
  } catch {
    // nothing saved yet
  }
  const token = any(TOKENS),
    l = { token, color: any(PCOLORS), wear: STARTER[token] };
  localStorage.wlLook = JSON.stringify(l);
  return l;
};
// Writes `html` into `el` only when it differs from what is there, and puts the keyboard focus back afterwards.
// Unchanged panels keep their pictures, animations and scroll position, and cost nothing.
const drawn = new WeakMap();
function paint(el, html) {
  if (drawn.get(el) === html) return false;
  const f = el.contains(document.activeElement) && document.activeElement.dataset;
  el.innerHTML = html;
  drawn.set(el, html);
  if (f?.do) {
    const same = [...el.querySelectorAll(`[data-do="${f.do}"]`)];
    (same.find(b => b.dataset.i === f.i && b.dataset.p === f.p) ?? same[0])?.focus({ preventScroll: true });
  }
  return true;
}
const wipe = el => {
  drawn.delete(el);
  el.hidden = true;
  el.replaceChildren();
};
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
      if (t.dataset.me != null && t.value.trim()) localStorage.wlName = t.value.trim();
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
    this.root.addEventListener('pointerdown', e => {
      const q = e.target.closest('.turn-me');
      if (q) this.show.grab('me', e);
    });
    addEventListener('keydown', e => {
      if (e.target.matches('input,select')) return;
      // Space never reaches past an open card, or it could end your turn by accident
      if (e.code === 'Space' && !e.target.closest('button') && $('.modal')?.hidden !== false) {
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
      if (e.code === 'Escape') this.s ? this.close() : this.setup && this.do('setup', {});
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
      start: () => {
        this.curtain();
        setTimeout(() => app.start(), calm ? 0 : 420);
      },
      resume: () => {
        this.curtain();
        setTimeout(() => app.resume(), calm ? 0 : 420);
      },
      rejoin: () => app.rejoin(),
      again: () => app.again(),
      back: () => app.back(),
      quit: () => app.quit(),
      add: () => {
        if (d.kind === 'friend' && G.seats[0].name === 'You') G.seats[0].name = 'Player 1';
        app.edit({ t: d.kind });
      },
      drop: () => app.edit({ t: 'drop', seat: +d.s }),
      dress: () => this.open(d.s == null ? null : +d.s),
      wear: () => this.wear(d.k, d.v),
      tab: () => {
        this.dress.tab = d.v;
        this.studio();
      },
      shuffle: () => this.shuffle(),
      dressed: () => {
        this.dress = null;
        G.seats.length ? this.lobby() : this.home();
      },
      setup: () => {
        this.setup = !this.setup;
        this.lobby();
      },
      cash: () => app.edit({ t: 'cash', cash: CASH_OPTIONS[CASH_OPTIONS.indexOf(G.opts.cash) + +d.n] }),
      copy: async () => {
        const u = `${location.origin}${location.pathname}?room=${G.code}`;
        try {
          await navigator.clipboard.writeText(u);
          this.toast('Invite link copied');
        } catch {
          this.toast(u);
        }
      },
      mail: async () => {
        const e = $('[data-do=mail] span');
        try {
          await navigator.clipboard.writeText(MAIL);
          e.textContent = 'Copied';
          setTimeout(() => (e.textContent = 'Copy email'), 2000);
        } catch {
          this.toast(MAIL);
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
      raise: () => {
        this.look = null;
        this.ask = 'raise';
        this.modal();
      },
      addcash: () => this.setCash(d.side, this.trade[`${d.side}Cash`] + +d.n),
      nocash: () => this.setCash(d.side, 0),
      pickpass: () => {
        const k = `${d.side}Pass`;
        this.trade[k] = this.trade[k] ? 0 : 1;
        $(`.stash [data-do=pickpass][data-side=${d.side}]`).setAttribute('aria-pressed', !!this.trade[k]);
        this.sum();
      },
      fast: () => {
        app.setFast(!app.fast);
        this.modal();
      },
      bankrupt: () => {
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
        this.look = null;
        this.trade = { to: null };
        this.ask = 'trade';
        this.modal();
      },
      partner: () => {
        this.trade = {
          to: d.p === '' ? null : +d.p,
          give: [],
          get: [],
          giveCash: 0,
          getCash: 0,
          givePass: 0,
          getPass: 0,
        };
        this.ask = 'trade';
        this.look = null;
        this.modal();
      },
      pick: () => {
        const l = this.trade[d.side];
        l.includes(i) ? l.splice(l.indexOf(i), 1) : l.push(i);
        $(`.stash [data-side=${d.side}][data-i="${i}"]`).setAttribute('aria-pressed', l.includes(i));
        this.sum();
      },
      offer: () => {
        const t = this.trade;
        this.close();
        go('offer', t);
      },
      peek: () => {
        this.peek = !this.peek;
        this.modal();
        this.dock();
      },
      menu: () => {
        this.look = null;
        this.ask = this.ask === 'menu' ? null : 'menu';
        this.modal();
      },
      rules: () => {
        this.ask = 'rules';
        this.modal();
      },
      close: () => (this.ask === 'cards' && this.look != null ? this.cards() : this.close()),
      who: () => {
        this.seen = +d.p === this.me() ? null : +d.p;
        this.props();
        if (!this.side) this.cards();
      },
      drawer: () => {
        this.seen = null;
        this.cards();
      },
      flat: () => app.setView('flat'),
      solid: () => app.setView('solid'),
      view: () => {
        this.close();
        this.over = !this.over;
        this.over ? this.w.overview() : this.w.follow(this.s.players[this.s.cur].pos);
      },
      sound: () => {
        toggle();
        this.top();
        if (this.ask) this.modal();
      },
      inspect: () => this.inspect(i),
    })[k]?.();
  }
  // A yellow curtain sweeps over the screen between the lobby and the board. `game()` lifts it again.
  curtain(shut) {
    if (calm || $('.curtain')) return;
    const e = document.createElement('div');
    e.className = `curtain ${shut ? 'shut' : ''}`;
    e.innerHTML = '<img src="./brand/mark.webp" alt="">';
    document.body.append(e);
    clearTimeout(this.curtainT);
    this.curtainT = setTimeout(() => this.lift(), 3000);
  }
  lift() {
    const e = $('.curtain');
    clearTimeout(this.curtainT);
    if (!e) return;
    e.classList.add('up');
    setTimeout(() => e.remove(), 600);
  }
  // ---------- before the game ----------
  get show() {
    return (this.sh ??= new Show({ low: this.w.low }));
  }
  // Swaps the whole screen. Live characters stand in front of the world, which holds still behind the lobby
  // and the studio, and on phones behind the title too.
  page(html, live) {
    const title = !live;
    document.body.dataset.page = title ? 'home' : 'live';
    this.root.innerHTML = html;
    this.w.hud = false;
    this.w.run(title && !this.w.low);
    this.w.resize();
    this.show.open(this.root.firstElementChild);
  }
  // The title: you and two rivals stand in front of the world, and `side` holds what there is to choose
  title(side, line, err) {
    const l = myLook(),
      others = TOKENS.filter(t => t !== l.token),
      at = TOKENS.indexOf(l.token),
      cast = [1, 5].map((k, i) => {
        const token = others[(at + k) % others.length];
        return { token, color: PCOLORS.filter(c => c !== l.color)[(at + i * 3) % 9], wear: STARTER[token] };
      });
    this.page(
      `<main class="home"><section class="front">${LOGO}${err ? `<p class="err" role="alert">${esc(err)}</p>` : `<p class="tag" role="status">${line}</p>`}${side}</section><section class="cast"><span data-show="left"></span><span data-show="right"></span><div class="hero"><button type="button" data-do="dress" data-show="hero" aria-label="Change your character, now ${TOKEN_NAMES[l.token]}"></button><label class="nameplate"><input name="name" form="join" data-me maxlength="14" placeholder="Type your name" aria-label="Your name" autocomplete="off" value="${esc(localStorage.wlName || '')}"></label><button type="button" class="btn small" data-do="dress">${ic('pen')}Change character</button></div></section>${MAKER}</main>`,
    );
    this.show.keep(['hero', 'left', 'right']);
    this.show.set('left', cast[0]);
    this.show.set('right', cast[1]);
    this.show.set('hero', l, { cheer: true });
    this.show.face('left', 0.55);
    this.show.face('right', -0.5);
  }
  home(err) {
    const saved = localStorage.wlSave5,
      last = lastRoom(),
      room = new URLSearchParams(location.search).get('room');
    if (room && !err && !this.asked) {
      this.asked = true;
      return this.join(room);
    }
    const pick = (d, name, about, main) =>
      `<button class="btn choice ${main ? 'main' : ''}" data-do="${d}"><b>${name}</b><small>${about}</small></button>`;
    this.title(
      `<div class="menu">${pick('local', 'Play now', 'With bots, or friends around one screen', 1)}${pick('host', 'Play online', 'Send your friends a link')}<div class="two"><button class="btn" data-do="join">Join with a code</button>${saved ? '<button class="btn" data-do="resume">Continue last game</button>' : last ? `<button class="btn" data-do="rejoin">Back to room ${last.code}</button>` : ''}</div></div>`,
      'Buy the world. Bankrupt your friends.',
      err,
    );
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
    this.title('', `${esc(m)}…`);
  }
  join(code = '') {
    this.title(
      `<form class="menu join" id="join"><input name="code" class="code" required minlength="4" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Room code" aria-label="Room code" value="${esc(code)}"><button class="btn main big">Join the room</button><button type="button" class="btn" data-do="home">Back</button></form>`,
      code ? 'You are invited. Pick a name and step in.' : 'Ask your friend for the room code.',
    );
    if (!code) $('.code').focus();
  }
  lobby() {
    const G = this.app.G,
      H = this.app.isHost(),
      local = G.mode === 'local',
      O = G.opts,
      dis = H ? '' : 'disabled';
    if (G.state) return;
    if (this.dress && this.dress.seat != null && G.seats[this.dress.seat]) return this.studio();
    this.dress = null;
    const mine = q => local || q.me || (H && q.kind === 'bot'),
      full = G.seats.length >= MAX_SEATS;
    const tag = q =>
      q.kind === 'bot'
        ? 'Bot'
        : local
          ? q.kind === 'me'
            ? 'You'
            : 'On this screen'
          : q.off
            ? 'Reconnecting'
            : q.me
              ? 'You'
              : q.host
                ? 'Host'
                : 'Ready';
    const seat = (q, i) =>
      `<li class="${q.kind === 'me' || q.me ? 'you' : ''}" style="${tint(q.color)}"><button class="face3" data-do="dress" data-s="${i}" data-show="${q.token}" aria-label="${mine(q) ? `Change ${esc(q.name)}’s character, now ` : `${esc(q.name)}, `}${TOKEN_NAMES[q.token]}" ${mine(q) ? '' : 'disabled'}>${mine(q) ? `<i>${ic('pen')}</i>` : ''}</button>${H && q.kind !== 'me' && !q.me ? `<button class="icon gone" data-do="drop" data-s="${i}" aria-label="Remove ${esc(q.name)}">${ic('x')}</button>` : ''}${mine(q) ? `<input data-seat="${i}" value="${esc(q.name)}" maxlength="14" aria-label="Player name">` : `<b>${esc(q.name)}</b>`}<small>${tag(q) === q.name ? '' : tag(q)}</small></li>`;
    const adds = !H
      ? []
      : [
          `<button data-do="add" data-kind="bot">${ic('plus')}Add bot</button>`,
          ...(local ? [`<button data-do="add" data-kind="friend">${ic('plus')}Add friend</button>`] : []),
        ];
    const empty = i =>
      `<li class="empty"><span class="disc"></span>${i === G.seats.length ? adds.join('') : ''}</li>`;
    // Someone else's change can redraw the lobby mid-word, so keep what is being typed.
    const typing = document.activeElement?.dataset.seat != null && document.activeElement,
      draft = typing && { seat: typing.dataset.seat, value: typing.value, at: typing.selectionStart };
    const few = G.seats.length < 2,
      on = Object.keys(RULES).filter(k => O.rules[k]).length,
      at = CASH_OPTIONS.indexOf(O.cash);
    this.page(
      `<main class="lobby" style="${tint((G.seats.find(q => q.me || q.kind === 'me') || G.seats[0]).color)}"><header><button class="icon" data-do="home" aria-label="${local ? 'Back' : 'Leave the room'}">${ic('back')}</button>${local ? '<h2>Who is playing?</h2>' : `<h2 class="room">Room ${esc(G.code)}</h2><button class="btn small" data-do="copy">${ic('copy')}Copy invite link</button>`}</header><ul class="seats" style="--n:${G.seats.length + (full || !H ? 0 : 1)}">${G.seats.map(seat).join('')}${full ? '' : H ? empty(G.seats.length) : ''}</ul><footer><button class="btn" data-do="setup">${H ? 'Rules' : 'See the rules'}<span class="dim-text">${money(O.cash)}, ${on} on</span></button><p>${H ? (few ? 'Add one more player to start' : '') : 'Waiting for the host to start'}</p>${H ? `<button class="btn main big" data-do="start" ${few ? 'disabled' : ''}>Start the game</button>` : ''}</footer>${
        this.setup
          ? `<div class="sheet"><button class="veil" data-do="setup" aria-label="Close the rules"></button><section class="panel" role="dialog" aria-label="Rules"><header><h2>Rules</h2><button class="btn small" data-do="setup">Done</button></header><div class="rule"><span><b>Starting cash</b></span><span class="step"><button class="icon" data-do="cash" data-n="-1" aria-label="Less cash" ${H && at > 0 ? '' : 'disabled'}>−</button><b id="v-cash">${money(O.cash)}</b><button class="icon" data-do="cash" data-n="1" aria-label="More cash" ${H && at < CASH_OPTIONS.length - 1 ? '' : 'disabled'}>+</button></span></div>${Object.entries(
              RULES,
            )
              .map(
                ([k, q]) =>
                  `<label class="rule"><span><b>${q.name}</b><small id="h-${k}">${q.text}</small></span><input type="checkbox" role="switch" data-rule="${k}" aria-label="${q.name}" aria-describedby="h-${k}" ${O.rules[k] ? 'checked' : ''} ${dis}></label>`,
              )
              .join('')}</section></div>`
          : ''
      }</main>`,
      true,
    );
    $('.sheet')?.classList.toggle('still', !!this.wasSetup);
    this.wasSetup = this.setup;
    this.show.keep(G.seats.map(q => q.token));
    G.seats.forEach(q => this.show.set(q.token, q, { cheer: true }));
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
  // ---------- the studio: dress your character ----------
  // `seat` is a place in the lobby, or null for the look you bring to every game
  open(seat) {
    const q = seat == null ? myLook() : this.app.G.seats[seat];
    this.dress = { seat, tab: 'token', look: { token: q.token, color: q.color, wear: [...q.wear] } };
    this.studio();
  }
  taken(key, v) {
    const { seat } = this.dress;
    return seat != null && this.app.G.seats.some((s, i) => i !== seat && s[key] === v);
  }
  wear(k, v) {
    const { look } = this.dress;
    if (k === 'token') {
      // Clothes you have chosen stay on; an untouched character arrives in its own
      const own = `${look.wear}` === `${STARTER[look.token]}`;
      look.wear = own ? [...STARTER[v]] : [0, ...look.wear.slice(1)];
      look.token = v;
    } else if (k === 'color') look.color = v;
    else look.wear[+k] = +v;
    this.fitted(k);
  }
  shuffle() {
    const { look } = this.dress,
      free = (key, list) => any(list.filter(v => !this.taken(key, v)));
    look.token = free('token', TOKENS);
    look.color = free('color', PCOLORS);
    look.wear = WEAR.map((w, i) =>
      i > 3 && Math.random() < 0.4 ? 0 : Math.floor(Math.random() * w.of.length),
    );
    this.fitted();
  }
  fitted(k) {
    const { look, seat } = this.dress,
      G = this.app.G;
    if (seat == null || G.seats[seat].me || G.seats[seat].kind === 'me')
      localStorage.wlLook = JSON.stringify(look);
    if (seat != null) this.app.edit({ t: 'look', seat, ...look });
    // Things worn on the back are shown from behind for a moment
    const back = k === '5' && BEHIND[look.wear[5]];
    this.show.face('me', back || null);
    clearTimeout(this.faceT);
    if (back) this.faceT = setTimeout(() => this.show.face('me', null), 1700);
    this.studio();
  }
  studio() {
    const { look, tab } = this.dress,
      name = TOKEN_NAMES[look.token],
      keep = $('.closet')?.dataset.tab === tab ? $('.closet').scrollTop : 0,
      along = $('.tabs')?.scrollLeft || 0,
      focus = document.activeElement?.closest?.('.studio [data-do]')?.dataset;
    const pick = (k, v, label, on, img, off) =>
      `<button data-do="wear" data-k="${k}" data-v="${v}" ${k === 'token' ? `data-t="${v}"` : ''} aria-pressed="${on}" ${off ? 'disabled' : ''}>${img}<span>${off ? 'Taken' : label}</span></button>`;
    const thumb = (l, view) => `<img alt="" data-shot='${JSON.stringify([l, view])}'>`;
    let opts;
    if (tab === 'token')
      opts = TOKENS.map(t =>
        pick(
          'token',
          t,
          TOKEN_NAMES[t],
          t === look.token,
          thumb(
            { token: t, color: look.color, wear: t === look.token ? look.wear : STARTER[t] },
            VIEWS.token,
          ),
          this.taken('token', t),
        ),
      );
    else if (tab === 'color')
      opts = PCOLORS.map((c, i) =>
        pick(
          'color',
          c,
          ['Red', 'Sky', 'Yellow', 'Purple', 'Green', 'Pink', 'Orange', 'Teal', 'Lime', 'Blue'][i],
          c === look.color,
          `<i class="dot" style="background:${c}"></i>`,
          this.taken('color', c),
        ),
      );
    else {
      const k = +tab;
      opts = (k ? WEAR[k].of : COATS).map((label, v) => {
        const wear = look.wear.map((w, i) => (i === k ? v : k === 1 && i === 4 ? 0 : w)),
          view = [...VIEWS[k]];
        if (k === 5 && BEHIND[v]) view[0] = BEHIND[v];
        if (k === 5 && v === 8) [view[1], view[2]] = [1.15, 5.6];
        return pick(tab, v, label, look.wear[k] === v, thumb({ ...look, wear }, view));
      });
    }
    this.page(
      `<main class="studio" style="${tint(look.color)}"><section class="mirror"><div class="turn-me" data-show="me" title="Drag to turn"></div><h2>${name}</h2></section><section class="wardrobe"><div class="tabs" role="group" aria-label="What to change">${TABS.map(([v, n]) => `<button data-do="tab" data-v="${v}" aria-pressed="${v === tab}">${n}</button>`).join('')}</div><div class="closet ${tab === 'color' ? 'dots' : ''}" data-tab="${tab}">${opts.join('')}</div><footer><button class="btn" data-do="shuffle">${clay('die')}Surprise me</button><button class="btn main" data-do="dressed">Done</button></footer></section></main>`,
      true,
    );
    this.show.keep(['me']);
    this.show.set('me', look, { cheer: true, close: 0.1 });
    $('.closet').scrollTop = keep;
    $('.tabs').scrollLeft = along;
    if (focus)
      $(
        `.studio [data-do="${focus.do}"]${focus.v != null ? `[data-v="${CSS.escape(focus.v)}"]` : ''}`,
      )?.focus({ preventScroll: true });
    this.develop();
  }
  // Draws the wardrobe pictures a few at a time, so the page answers while they arrive
  develop() {
    cancelAnimationFrame(this.shotT);
    const next = () => {
      const t = performance.now();
      while (performance.now() - t < 14) {
        const img = $('img[data-shot]');
        if (!img) return;
        const [l, view] = JSON.parse(img.dataset.shot);
        img.src = this.w.portrait(l, false, view);
        img.removeAttribute('data-shot');
      }
      this.shotT = requestAnimationFrame(next);
    };
    next();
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
    return this.w.portrait(q, true);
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
      peek: false,
      big: false,
    });
    this.sh?.shut();
    document.body.dataset.page = 'game';
    this.sh?.shut();
    this.curtain(true);
    this.root.innerHTML = `<div class="game"><header class="topbar"><p class="brand"><img src="./brand/logo.webp" alt="Wanderlot" width="1100" height="315"></p><p class="tell" aria-hidden="true"></p><div class="tools"></div></header><section class="stage"><div class="roll" aria-hidden="true"></div><div class="news" hidden></div><div class="modal" hidden></div><button class="here" data-do="inspect"></button></section><ol class="rail" aria-label="Players"></ol><footer class="foot"><dl class="facts"></dl><nav class="dock" aria-label="Your move"></nav></footer><aside class="drawer"><section class="props"></section></aside></div>`;
    setTimeout(() => this.lift(), 350);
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
    (flat && !this.phone.matches ? f.el.querySelector('.slot') : $('.foot')).append(dock);
  }
  // The 2D board on a big screen has room for a list of cards beside it. Everywhere else it is a scene
  get side() {
    return this.app.view === 'flat' && !this.phone.matches;
  }
  cards() {
    if (this.card || this.s.phase === 'over') return;
    this.look = this.trade = null;
    this.ask = 'cards';
    this.modal();
  }
  top() {
    const s = this.s,
      t = $('.tools'),
      flat = this.app.view === 'flat';
    if (!t) return;
    paint(
      t,
      `<div class="seg" role="group" aria-label="Board view"><button data-do="flat" aria-pressed="${flat}">2D</button><button data-do="solid" aria-pressed="${!flat}">3D</button></div><button class="icon" data-do="sound" aria-label="${soundOn() ? 'Turn sound off' : 'Turn sound on'}">${ic(soundOn() ? 'on' : 'off')}</button><button class="icon" data-do="menu" aria-label="Menu" aria-expanded="${this.ask === 'menu'}">${ic('dots')}</button>`,
    );
    paint(
      $('.facts'),
      `<div><dt>Round</dt><dd>${s.round}</dd></div>${s.rules.vacation ? `<div title="Whoever lands on Vacation takes this"><dt>Vacation cash</dt><dd id="pot">${money(s.pot)}</dd></div>` : ''}`,
    );
    this.app.flat.pot(s.rules.vacation ? s.pot : null);
  }
  rail() {
    const s = this.s,
      r = $('.rail'),
      now = actor(s);
    if (!r) return;
    paint(
      r,
      s.order
        .map(i => s.players[i])
        .map(p => {
          const L = owns(s, p.id).sort((a, b) => a - b),
            on = s.phase === 'over' ? false : p.id === (s.phase === 'auction' || s.trade ? now : s.cur);
          const state = p.out
            ? 'Bankrupt'
            : s.phase === 'order'
              ? s.throws[p.id]
                ? `Threw ${s.throws[p.id]}`
                : 'To throw'
              : p.jail
                ? 'In prison'
                : '';
          return `<li><button class="player ${on ? 'on' : ''} ${p.out ? 'gone' : ''} ${this.seen === p.id ? 'seen' : ''}" data-do="who" data-p="${p.id}" style="${tint(p.color)}" aria-label="${esc(p.name)}, ${money(p.cash)}, ${L.length} properties${state ? `, ${state}` : ''}"><span class="cap"><img class="face" src="${this.face(p.id)}" alt=""><b>${esc(this.you(p.id) ? 'You' : p.name)}</b></span><span class="purse-line"><strong>${money(p.cash)}</strong>${state ? `<small>${state}</small>` : p.passes ? `<small title="Prison pass">${clay('prison')}</small>` : ''}</span><span class="slots">${this.slots(p.id)}</span></button></li>`;
        })
        .join(''),
    );
  }
  // A property as a small title deed. Everything else about it is one tap away, on the card itself.
  mini(i, { act = 'inspect', side = '', on, tag = '', plus } = {}) {
    const d = this.s.deeds[i],
      sp = SPACES[i];
    return `<button class="mini ${d?.pawned ? 'pawned' : ''}" data-do="${act}" data-i="${i}" ${side ? `data-side="${side}" aria-pressed="${on}"` : ''} style="--c:${this.color(i)}"><span class="bar">${pieces(d?.level ?? 0)}</span><img src="${badge(sp)}" alt=""><b>${esc(short(sp))}</b>${tag || d?.pawned ? `<em>${tag || 'Mortgaged'}</em>` : ''}${plus ? `<i class="plus" title="You can build here">${ic('plus')}</i>` : ''}</button>`;
  }
  canTrade() {
    const s = this.s,
      a = this.mineNow();
    return a >= 0 && !s.trade && ['roll', 'manage', 'debt'].includes(s.phase) && s.traded < 3;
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
      debt = mine && ['debt', 'buy'].includes(s.phase) && this.ask === 'raise',
      kinds = [...new Set(L.map(i => SPACES[i].district || SPACES[i].kind))],
      keep = $('.deeds')?.scrollTop || 0,
      cards = kinds.map(k => {
        const l = L.filter(i => (SPACES[i].district || SPACES[i].kind) === k),
          D = DISTRICTS[k],
          all = D ? group(k).length : SPACES.filter(x => x.kind === k).length;
        return `<li class="set ${l.length === all ? 'whole' : ''}"><h3>${D ? D.name : k === 'airport' ? 'Airports' : 'Companies'}<span>${l.length} of ${all}</span></h3><div class="hand">${l
          .map(
            i =>
              `<span class="fan">${this.mini(i, {
                plus: mine && canBuild(s, a, i) && s.phase !== 'debt',
                tag: debt
                  ? canSell(s, a, i)
                    ? `+${money(sellValue(s, i))}`
                    : canPawn(s, a, i)
                      ? `+${money(mortgageValue(i))}`
                      : ''
                  : '',
              })}</span>`,
          )
          .join('')}</div></li>`;
      }),
      own = p === me,
      deal = own ? a >= 0 && s.players.some(q => !q.out && q.id !== a) : true;
    const fresh = paint(
      e,
      `<header class="${own ? 'own' : ''}"><h2>${own ? 'My cards' : `${esc(s.players[p].name)}’s cards`}</h2>${own ? '' : `<button class="btn tiny" data-do="who" data-p="${me}">Back to mine</button>`}</header><ul class="deeds">${s.players[p].passes ? `<li class="set pass"><h3><span>${s.players[p].passes}</span></h3><div class="hand"><span class="fan"><span class="mini ticket">${clay('prison')}<b>Prison pass</b></span></span></div></li>` : ''}${cards.join('')}${L.length ? '' : `<li class="none">${own ? 'Land on a city nobody owns to buy it.' : 'Nothing yet.'}</li>`}</ul><footer><button class="btn" ${own ? 'data-do="trade"' : `data-do="partner" data-p="${p}"`} ${this.canTrade() && deal ? '' : 'disabled'} title="${this.canTrade() ? 'Swap properties and cash' : 'You can trade on your turn'}">${clay('swap')}Trade${own ? '' : ` with ${esc(s.players[p].name)}`}</button></footer>`,
    );
    if (fresh) $('.deeds').scrollTop = keep;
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
    this.tell(t, p);
    if (p != null) {
      this.logs = [{ face: this.face(p), html: esc(t) }, ...this.logs].slice(0, 6);
      this.app.flat.log(this.logs);
    }
  }
  // The line at the top of the screen: what is happening now, or what you can do next
  // Every property of the game as a little window, lit in its colour once this player owns it
  slots(p) {
    this.groups ??= [
      ...Object.keys(DISTRICTS).map(d => group(d)),
      ...['airport', 'company'].map(k => SPACES.flatMap((x, i) => (x.kind === k ? [i] : []))),
    ];
    return this.groups
      .map(
        g =>
          `<span>${g
            .map(i => {
              const d = this.s.deeds[i];
              return d?.owner === p
                ? `<i class="${d.pawned ? 'pawned' : ''}" style="--k:${this.color(i)}"></i>`
                : '<i class="none-yet"></i>';
            })
            .join('')}</span>`,
      )
      .join('');
  }
  tell(t, p = this.s.cur) {
    const e = $('.tell');
    if (!e || !t) return e && wipe(e);
    e.hidden = false;
    paint(
      e,
      `<img class="face" src="${this.face(p)}" style="--c:${esc(this.s.players[p].color)}" alt=""><span>${esc(t)}</span>`,
    );
  }
  // Says in one sentence what the game is waiting for
  prompt() {
    const s = this.s,
      a = this.mineNow(),
      p = Math.max(0, actor(s)),
      who = s.players[p],
      many = this.app.G.mine.size > 1;
    if (s.phase === 'over') return `${this.nm(s.winner)} ${this.you(s.winner) ? 'win' : 'wins'} the game`;
    if (this.ask === 'cards')
      return this.seen == null ? 'Your cards' : `${s.players[this.seen].name}’s cards`;
    if (a >= 0 && this.ask === 'trade')
      return this.trade?.to == null
        ? 'Who do you want to trade with?'
        : `Your offer to ${s.players[this.trade.to].name}`;
    if (a < 0)
      return `${who.name} is ${s.trade ? 'reading the offer' : ({ auction: 'bidding', buy: 'thinking it over', debt: 'raising money' }[s.phase] ?? 'playing')}`;
    const line = s.trade
      ? `${s.players[s.trade.from].name} has an offer for you`
      : {
          order: () => 'Throw the dice. The highest starts',
          roll: () =>
            who.jail
              ? 'You are in prison. Pick a way out'
              : s.doubles
                ? 'Doubles! Roll again'
                : 'Your turn. Roll the dice',
          buy: () => `${SPACES[who.pos].name} is for sale`,
          auction: () => `${SPACES[s.auction.i].name} is up for auction`,
          debt: () =>
            `You owe ${s.debt.each ? 'your rivals' : s.debt.to == null ? 'the bank' : s.players[s.debt.to].name} ${money(s.debt.n)}`,
          manage: () =>
            owns(s, a).some(i => canBuild(s, a, i))
              ? 'You can build, or end your turn'
              : 'All done? End your turn',
        }[s.phase]();
    return many ? `${who.name}: ${line[0].toLowerCase()}${line.slice(1)}` : line;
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
    e.setAttribute('style', tint(c));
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
    e.innerHTML = `<img src="${this.w.portrait(q)}" alt=""><div><h2>${this.you(p) ? 'Your turn!' : esc(q.name)}</h2><p>${q.jail ? 'In prison' : `${money(q.cash)}`}</p></div>`;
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
    e.setAttribute('style', tint(o.color));
    e.innerHTML = `<div class="cap"><img class="face" src="${this.face(d.owner)}" alt=""><b>${this.you(d.owner) ? 'You own this' : `${esc(o.name)}’s place`}</b></div>${this.deed(i)}${rent ? `<strong>${money(rent)}</strong>` : `<p>${rent == null ? 'Rent follows the dice' : 'No rent to pay'}</p>`}`;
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
        ? `<strong class="${gain > 0 ? 'plus-sum' : 'minus-sum'}">${gain > 0 ? '+' : '−'}${money(Math.abs(gain))}${c.each ? (gain > 0 ? ' from each rival' : ' to each rival') : ''}</strong>`
        : `<strong>${goes || 'Nothing to pay'}</strong>`;
    this.card = 'drawn';
    drawn.delete(m);
    m.innerHTML = `<div class="postcard ${deck}" style="${tint(this.s.players[p].color)}"><div class="turn"><div class="side back" aria-hidden="true"><img src="${iconOf({ kind: deck })}" alt=""></div><article class="side front"><header><img class="face" src="${this.face(p)}" style="--c:${esc(this.s.players[p].color)}" alt=""><h2>${name}</h2></header><img class="art" src="./cards/${deck}-${k + 1}.webp" alt=""><p>${esc(c.text)}</p>${result}</article></div></div>`;
    m.hidden = false;
    await new Promise(r => setTimeout(r, (mine ? 3600 : 2600) / this.app.G.speed));
    this.card = null;
    wipe(m);
  }
  route(c) {
    if (c.to != null) return `Travel to ${SPACES[c.to].name}`;
    if (c.near) return `Travel to the next ${c.near}`;
    if (c.step) return `${c.step > 0 ? 'Forward' : 'Back'} ${Math.abs(c.step)} spaces`;
    return '';
  }
  close() {
    Object.assign(this, { look: null, ask: null, trade: null, seen: null });
    this.app.stage.glow(null);
    this.refresh();
  }
  inspect(i) {
    const s = this.s;
    if (this.card || s.phase === 'over') return;
    this.look = i;
    if (this.ask !== 'cards') this.ask = null;
    this.app.stage.glow(i);
    this.modal();
  }
  pending() {
    for (const el of [$('.dock'), $('.modal')]) {
      if (!el) continue;
      drawn.delete(el);
      el.querySelectorAll('button').forEach(b => (b.disabled = true));
    }
  }
  // The bar on top of a window, in the colour of whoever it is about
  cap(title, x = '', p) {
    return `<header class="cap">${p == null ? '' : `<img class="face" src="${this.face(p)}" alt="">`}<h2>${title}</h2>${x}</header>`;
  }
  // The real thing: a white title deed with its colour band, picture and rents
  paper(i, rest = '') {
    const sp = SPACES[i];
    return `<div class="paper" style="${tint(this.color(i))}"><div><h3><img src="${badge(sp)}" alt="">${esc(sp.name)}</h3><img class="view" src="${pic(sp)}" alt="">${this.facts(i)}${rest}</div></div>`;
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
      const full = d && !d.level && hasSet(s, d.owner, sp.district);
      return `<table>${tr('Rent', money(sp.rent[0]), d && !d.level && !(full && s.rules.double))}${s.rules.double ? tr('With the full country', money(sp.rent[0] * 2), full) : ''}${[1, 2, 3, 4, 5].map(l => tr(`<span aria-label="${LEVELS[l]}">${pieces(l)}</span>`, money(sp.rent[l]), d?.level === l)).join('')}</table><p class="cost"><span>Houses and hotels cost ${money(buildCost(i))} each</span>${s.rules.mortgage ? `<span>Mortgage value ${money(mortgageValue(i))}</span>` : ''}</p>`;
    }
    if (sp.kind === 'airport') {
      const n = d ? owns(s, d.owner).filter(j => SPACES[j].kind === 'airport').length : 0;
      return `<table>${[1, 2, 3, 4].map(q => tr(`${q} ${q > 1 ? 'airports' : 'airport'} owned`, money(Math.round(AIRPORT_RENT[q])), q === n)).join('')}</table>`;
    }
    if (sp.kind === 'company') {
      const n = d ? owns(s, d.owner).filter(j => SPACES[j].kind === 'company').length : 0;
      return `<table>${tr('One company owned', '4 × the dice', n === 1)}${tr('Both companies owned', '10 × the dice', n === 2)}</table>`;
    }
    return `<p>${{ start: 'Collect $200 every time you pass.', prison: `Just visiting, unless you were sent here. To get out, roll doubles, pay ${money(FINE)} or use a free pass. You leave on your third try either way.`, vacation: s.rules.vacation ? `Land here and take the vacation cash, ${money(s.pot)} right now.` : 'A free rest. Nothing happens here.', goprison: 'Land here and you go straight to prison.', surprise: 'Draw a card. Most of them send you somewhere.', treasure: 'Draw a card. Most of them pay you.', tax: `Pay ${money(sp.flat || 0)}.` }[sp.kind]}</p>`;
  }
  odds(i) {
    return `<p class="odds">Each turn, a rival has a ${ODDS[i]}% chance of landing here.</p>`;
  }
  // Why this one matters to you: a set you could finish, or one a rival is collecting
  stake(i, a) {
    const s = this.s,
      d = SPACES[i].district;
    if (!d) return '';
    const g = group(d).filter(j => j !== i),
      mine = g.filter(j => s.deeds[j]?.owner === a).length,
      name = country(d),
      foe = s.players.find(p => p.id !== a && g.filter(j => s.deeds[j]?.owner === p.id).length === g.length);
    if (mine === g.length) return `<p class="stake good">This completes ${name}. You can build here.</p>`;
    if (foe) return `<p class="stake bad">${esc(foe.name)} needs this to complete ${name}.</p>`;
    return mine ? `<p class="stake">You already own ${mine} of ${g.length + 1} in ${name}.</p>` : '';
  }
  refresh() {
    const s = this.s;
    if (!s || !$('.dock')) return;
    const now = s.players[Math.max(0, s.cur)];
    const act = s.players[Math.max(0, s.phase === 'over' ? s.winner : actor(s))] ?? now;
    document.body.style.setProperty('--turn', act.color);
    document.body.style.setProperty('--turn-ink', inkOn(act.color));
    if (!this.app.G.busy) {
      this.here(now.pos);
      this.tell(this.prompt(), Math.max(0, actor(s)));
    }
    this.top();
    this.rail();
    this.props();
    this.dock();
    this.modal();
  }
  dock() {
    const e = $('.dock');
    if (e) paint(e, this.moves());
  }
  // The buttons for the moment the game is in
  moves() {
    const G = this.app.G,
      s = this.s,
      a = this.mineNow(),
      b = (k, t, o = '', main) =>
        `<button class="btn ${main ? 'main' : ''}" data-do="${k}" ${o}>${t}</button>`,
      ph = `<button class="btn ph" data-do="drawer">${clay('house')}My cards</button>${this.canTrade() ? `<button class="btn ph wide" data-do="trade">${clay('swap')}Trade</button>` : ''}`,
      self = G.state?.players[G.me];
    if (s.phase === 'over') return '';
    if (G.mode === 'online' && self?.bot && !self.out)
      return `<p class="stay">A bot is playing for you.</p>${b('back', 'Take over', '', 1)}`;
    // On the 2D board the sentence stands in the middle, right above the button it is about
    const line = `<p>${esc(G.busy ? `${this.you(s.cur) ? 'Your' : `${s.players[s.cur].name}’s`} turn` : this.prompt())}</p>`;
    if (G.busy || a < 0)
      return line + (this.peek && s.phase === 'auction' ? b('peek', 'Back to the auction') : ph);
    const who = s.players[a];
    if (s.trade || s.phase === 'auction' || s.phase === 'buy') {
      const back = s.trade ? 'See the offer' : s.phase === 'buy' ? 'Decide' : 'Back to the auction';
      return this.peek ? line + ph + b('peek', back, '', 1) : '';
    }
    if (s.phase === 'debt') {
      if (who.cash >= s.debt.n) return line + ph + b('settle', `Pay ${money(s.debt.n)}`, '', 1);
      return this.canRaise(a)
        ? line + b('raise', `Raise ${money(s.debt.n - who.cash)}`, '', 1)
        : `${line}<button class="btn" data-do="trade" ${this.canTrade() ? '' : 'disabled'}>${clay('swap')}Try a trade</button>${b('bankrupt', 'Go bankrupt', '', 1)}`;
    }
    if (s.phase === 'order') return line + b('roll', `${clay('die')}Throw`, '', 1);
    if (s.phase === 'manage') return line + ph + b('end', 'End turn', '', 1);
    return (
      line +
      (who.jail
        ? (who.passes ? b('usepass', 'Use a prison pass') : '') +
          b('fee', `Pay ${money(FINE)} to leave`, who.cash < FINE ? 'disabled' : '')
        : ph) +
      b(
        'roll',
        `${clay('die')}${who.jail ? 'Try for doubles' : s.doubles ? 'Roll again' : 'Roll'}`,
        'title="Hold to shake, let go to throw. Space works too."',
        1,
      )
    );
  }
  // Is there still a house to sell or a card to mortgage?
  canRaise(p) {
    return owns(this.s, p).some(i => canSell(this.s, p, i) || canPawn(this.s, p, i));
  }
  modal() {
    const e = this.sheet(),
      big = !!$('.modal:not([hidden]) .scene');
    // Behind a big moment the world holds still, out of focus
    if (big !== this.big && this.app.view === 'solid') this.w.run(!big);
    this.big = big;
    if (this.s && !this.app.G.busy)
      this.tell(this.prompt(), Math.max(0, this.s.phase === 'over' ? this.s.winner : actor(this.s)));
    if (document.body.dataset.page === 'game' && !$('.modal [data-show]')) this.show.shut();
    return e;
  }
  sheet() {
    const m = $('.modal'),
      s = this.s,
      G = this.app.G,
      a = this.mineNow();
    if (!m || this.card) return;
    // Looking at the board instead of the card lasts until something new needs an answer
    const topic = s.trade ? `t${s.n}` : `${s.phase}${s.auction?.i ?? s.players[Math.max(0, s.cur)].pos}`;
    if (topic !== this.topic) {
      this.peek = false;
      // A question for you is never left waiting behind something you were reading
      if (s.phase === 'auction' || (a >= 0 && (s.phase === 'buy' || s.trade)))
        this.look = this.ask = this.trade = null;
      // Short of money? The cards you could turn into cash come up by themselves
      if (a >= 0 && s.phase === 'debt' && s.players[a].cash < s.debt.n && this.canRaise(a)) {
        this.look = this.trade = null;
        this.ask = 'raise';
      }
    }
    this.topic = topic;
    if (this.peek && !this.ask && this.look == null) return wipe(m);
    const x = `<button class="icon x" data-do="close" aria-label="Close">${ic('x')}</button>`,
      b = (k, t, o = '', main) =>
        `<button class="btn ${main ? 'main' : ''}" data-do="${k}" ${o}>${t}</button>`,
      eye = `<button class="icon x" data-do="peek" aria-label="Look at the board" title="Look at the board">${ic('eye')}</button>`,
      show = (h, cls = '') => {
        const old = m.querySelector('.card'),
          same = old?.className === `card ${cls}` && !m.hidden,
          more = same && old.querySelector('details')?.open,
          top = old?.scrollTop;
        if (!paint(m, `<article class="card ${cls}">${h}</article>`)) return m.firstChild;
        m.hidden = false;
        m.classList.toggle('still', same);
        if (more) m.querySelector('details')?.setAttribute('open', '');
        if (same) m.firstChild.scrollTop = top;
        return m.firstChild;
      };
    if (s.phase === 'over' && !G.busy) {
      $('.news').hidden = true;
      return this.end(show);
    }
    if (this.ask === 'cards' && this.look == null) return this.hand(show);
    if (this.ask === 'menu') return show(this.menu(x), 'menucard');
    if (this.look == null && !this.ask && s.phase === 'auction' && s.auction) return this.auction(show, a);
    if (this.look == null && !this.ask && a >= 0 && s.trade) return this.offer(show, s.trade);
    if (this.look == null && !this.ask && a >= 0 && s.phase === 'buy') {
      const w = s.players[a],
        i = w.pos,
        sp = SPACES[i],
        left = w.cash - sp.price;
      show(
        this.cap(`${esc(sp.name)} is for sale`, eye) +
          this.paper(i) +
          `<div class="say">${this.stake(i, a)}<p>${left >= 0 ? `You have ${money(w.cash)}. This leaves you ${money(left)}.` : `You have ${money(w.cash)}, so you are ${money(-left)} short.`}</p></div><div class="row">${b('decline', s.rules.auction ? 'Auction it' : 'Skip')}${left < 0 && this.canRaise(a) ? b('raise', `Raise ${money(-left)}`, '', 1) : b('buy', `Buy for ${money(sp.price)}`, left < 0 ? 'disabled' : '', 1)}</div>`,
        'deed buying',
      );
      return;
    }
    if (this.ask === 'trade' && (a < 0 || !['roll', 'manage', 'debt'].includes(s.phase))) this.ask = null;
    if (this.ask === 'raise' && (a < 0 || !['buy', 'debt'].includes(s.phase))) this.ask = null;
    if (this.ask === 'raise') return this.raise(show, a);
    if (this.ask === 'trade') return this.swap(show, a);
    if (this.ask === 'bankrupt')
      return show(
        `<h2>Give up?</h2><p>You hand over all your cash and cities${s.debt?.to != null ? ` to ${esc(s.players[s.debt.to].name)}` : ' to the bank'}, and you are out of the game. This cannot be undone.</p><div class="row">${b('close', 'Keep playing')}<button class="btn danger" data-do="reallybankrupt">Go bankrupt</button></div>`,
        'askcard',
      );
    if (this.ask === 'rules')
      return show(
        `<header><h2>How to play</h2>${x}</header><ol class="how">${[
          ['die', 'Roll and move. Doubles give you another turn, but three in a row send you to prison.'],
          ['house', 'Buy the cities you land on. Rivals who stop there pay you rent.'],
          ['hotel', 'Own a whole country to build. Four houses in a city turn into a hotel.'],
          ['tax', 'Short of cash? Sell houses, mortgage a city or make a trade.'],
          ['cup', 'The last player with money wins.'],
        ]
          .map(([k, q]) => `<li>${clay(k)}<span>${q}</span></li>`)
          .join('')}</ol><h3>Rules in this game</h3><ul class="rulelist">${Object.entries(RULES)
          .map(
            ([k, q]) =>
              `<li class="${s.rules[k] ? '' : 'off'}"><b>${q.name}</b><span>${s.rules[k] ? 'On' : 'Off'}</span></li>`,
          )
          .join('')}</ul>`,
        'rulecard',
      );
    if (this.look != null) {
      const i = this.look,
        d = s.deeds[i],
        sp = SPACES[i];
      let act = '';
      const go = (k, icon, title, sub, sum, off) =>
        `<button class="act" data-do="${k}" data-i="${i}" ${off ? 'disabled' : ''}>${clay(icon)}<span><b>${title}</b><small>${sub}</small></span><strong>${sum}</strong></button>`;
      if (d && a >= 0 && d.owner === a && ['roll', 'manage', 'debt', 'buy'].includes(s.phase) && !s.trade) {
        const free = !['debt', 'buy'].includes(s.phase),
          next = d.level === 4 ? 'hotel' : 'house',
          why = !hasSet(s, a, sp.district)
            ? `Own every city in ${country(sp.district)} first`
            : canBuild(s, a, i)
              ? `Rent goes from ${money(rentFor(s, i))} to ${money(sp.rent[d.level + 1])}`
              : group(sp.district).some(j => s.deeds[j].pawned)
                ? 'Pay off the mortgages in this country first'
                : !(d.level === 4 ? stock(s).hotels : stock(s).houses)
                  ? `The bank has no ${next}s left`
                  : s.players[a].cash < buildCost(i)
                    ? 'Not enough cash'
                    : 'Build on your other cities here first';
        if (sp.district && free && d.level < 5 && !d.pawned)
          act += go('build', next, `Build a ${next}`, why, `−${money(buildCost(i))}`, !canBuild(s, a, i));
        if (canSell(s, a, i))
          act += go(
            'sell',
            d.level === 5 ? 'hotel' : 'house',
            `Sell ${d.level === 5 ? 'the hotel' : 'a house'}`,
            'The bank pays half of what it cost',
            `+${money(sellValue(s, i))}`,
          );
        if (canPawn(s, a, i))
          act += go(
            'pawn',
            'tax',
            'Mortgage',
            `No rent until you pay back ${money(redeemCost(i))}`,
            `+${money(mortgageValue(i))}`,
          );
        if (d.pawned && free)
          act += go(
            'redeem',
            'tax',
            'Pay off the mortgage',
            s.players[a].cash >= redeemCost(i) ? 'Rent starts again' : 'Not enough cash',
            `−${money(redeemCost(i))}`,
            s.players[a].cash < redeemCost(i),
          );
        // Nothing to do here right now: say why
        if (!act && d.level)
          act = `<p class="note">Sell a house in the fullest city of ${country(sp.district)} first.</p>`;
      } else if (d && this.canTrade() && d.owner !== a)
        act = `<button class="btn" data-do="partner" data-p="${d.owner}">${clay('swap')}Trade with ${esc(s.players[d.owner].name)}</button>`;
      const place = sp.price != null;
      show(
        this.cap(
          d
            ? `${this.you(d.owner) ? 'You own this' : `${esc(s.players[d.owner].name)} owns this`}${d.pawned ? ', mortgaged' : ''}`
            : place
              ? `For sale at ${money(sp.price)}`
              : esc(sp.name),
          x,
          d?.owner,
        ) +
          this.paper(i, place && !d ? this.odds(i) : '') +
          (act ? `<div class="does">${act}</div>` : ''),
        'deed',
      ).setAttribute(
        'style',
        d ? tint(s.players[d.owner].color).replaceAll('--c', '--g') : '--g:#5c5674;--gi:#ffffff',
      );
      return;
    }
    wipe(m);
  }
  // Everything that is not a move: one list behind one button
  menu(x) {
    const s = this.s,
      G = this.app.G,
      k = stock(s),
      a = this.mineNow(),
      give = a >= 0 && !s.trade && ['roll', 'manage', 'debt'].includes(s.phase),
      row = (d, icon, t, sub = '', off) =>
        `<li><button data-do="${d}" ${off ? 'disabled' : ''}>${ic(icon)}<span>${t}${sub ? `<small>${sub}</small>` : ''}</span></button></li>`;
    return `<header><h2>Menu</h2>${x}</header><ul class="menulist">${this.app.view === 'flat' ? '' : row('view', 'eye', this.over ? 'Back to my piece' : 'See the whole board')}${row('rules', 'book', 'How to play')}${G.code && G.mode !== 'local' ? row('copy', 'copy', 'Copy invite link', `Room ${esc(G.code)}`) : ''}${row('fast', 'fast', this.app.fast ? 'Play at normal speed' : 'Play faster', this.app.fast ? '' : 'Tapping the board also hurries the others')}${row('sound', soundOn() ? 'on' : 'off', soundOn() ? 'Turn sound off' : 'Turn sound on')}${row('bankrupt', 'flag', 'Give up', give ? 'Hand over everything and leave the board' : 'You can do this on your turn', !give)}${row('quit', 'out', 'Leave the game', G.mode === 'local' ? 'Your game is saved' : 'A bot plays on for you')}</ul><p class="bank">${HOUSE}${k.houses} houses, ${HOTEL}${k.hotels} hotels left</p>`;
  }
  auction(show, a) {
    const s = this.s,
      A = s.auction,
      i = A.i,
      sp = SPACES[i],
      me = a >= 0,
      w = me && s.players[a],
      lead = A.by == null ? null : s.players[A.by],
      turn = this.app.G.busy ? null : A.turn,
      mine = this.me(),
      out = mine >= 0 && !A.in.includes(mine);
    if (this.bidOn !== i || A.by == null) this.bids = [];
    this.bidOn = i;
    if (A.by != null && this.bids.at(-1)?.n !== A.bid) this.bids.push({ p: A.by, n: A.bid });
    const L = s.order.filter(p => !s.players[p].out),
      e = show(
        `<h2>${esc(sp.name)} is up for auction</h2><div class="lot"><section class="ladder"><header class="cap"><h2>${lead ? 'Highest bid' : 'No bids yet'}</h2>${lead ? `<strong>${money(A.bid)}</strong>` : ''}</header><ol>${
          this.bids
            .slice(-4)
            .reverse()
            .map(
              (q, k) =>
                `<li class="${k ? '' : `top ${A.bid === this.bidSeen ? '' : 'new'}`}" style="${tint(s.players[q.p].color)}"><img class="face" src="${this.face(q.p)}" alt=""><b>${esc(this.nm(q.p))}</b><strong>${money(q.n)}</strong></li>`,
            )
            .join('') || '<li class="quiet">Any bid can win it</li>'
        }</ol>${me ? this.stake(i, a) : ''}</section><section class="worth"><header class="cap"><h2>Usual price ${money(sp.price)}</h2></header>${this.deed(i, { act: 'inspect' })}</section></div><ul class="lineup" style="--n:${L.length}">${L.map(
          p => {
            const gone = !A.in.includes(p);
            return `<li class="${gone ? 'off' : ''} ${p === A.by ? 'lead' : ''} ${p === turn && !gone ? 'on' : ''}" style="${tint(s.players[p].color)}"><span class="who" data-show="p${p}"></span><span class="sign"><b>${esc(this.nm(p))}</b><small>${gone ? 'Out' : p === A.by ? 'Leading' : p === turn ? (this.you(p) ? 'Your bid' : 'Thinking') : money(s.players[p].cash)}</small></span></li>`;
          },
        ).join('')}</ul><footer>${
          me
            ? `<button class="btn" data-do="pass">Drop out</button>${[
                ...[10, 50, 100].filter(n => A.bid + n < w.cash).map(n => [A.bid + n, `+${n}`]),
                [w.cash, 'All in'],
              ]
                .slice(0, 3)
                .reverse()
                .map(
                  ([n, how], j, l) =>
                    `<button class="btn ${j < l.length - 1 ? '' : 'main'}" data-do="bid" data-n="${n}">Bid ${money(n)}<small>${how}</small></button>`,
                )
                .join('')}`
            : `<p class="idle">${out ? 'You dropped out. ' : ''}${turn == null ? 'Bidding' : `Waiting for ${esc(s.players[turn].name)}`}<i></i><i></i><i></i></p>`
        }</footer>`,
        'scene auction',
      );
    this.cast(
      e,
      Object.fromEntries(
        L.map((p, k) => [
          p,
          {
            turn: (0.5 - (k + 0.5) / L.length) * 1.1,
            mood: p === A.by ? 'cheer' : A.in.includes(p) ? undefined : 'sad',
          },
        ]),
      ),
    );
    this.bidSeen = A.bid;
  }
  // Turning cards into cash: tap one, watch the bar fill up, and the way on lights up
  hand(show) {
    const s = this.s,
      me = this.me(),
      p = this.seen ?? me,
      a = this.mineNow();
    if (p < 0) return;
    const L = owns(s, p).sort((q, z) => q - z),
      kinds = [...new Set(L.map(i => SPACES[i].district || SPACES[i].kind))],
      sets = kinds.map(k => {
        const l = L.filter(i => (SPACES[i].district || SPACES[i].kind) === k),
          D = DISTRICTS[k],
          all = D ? group(k).length : SPACES.filter(x => x.kind === k).length;
        return `<li class="${l.length === all ? 'whole' : ''}"><h3>${D ? D.name : k === 'airport' ? 'Airports' : 'Companies'}<span>${l.length} of ${all}</span></h3><div>${l.map(i => this.deed(i, { act: 'inspect', tag: p === a && s.phase !== 'debt' && canBuild(s, a, i) ? 'Build here' : '' })).join('')}</div></li>`;
      });
    if (s.players[p].passes)
      sets.push(
        `<li><h3>Prison pass<span>${s.players[p].passes}</span></h3><div>${this.passCard()}</div></li>`,
      );
    return show(
      `<h2>${p === me ? 'Your cards' : `${esc(s.players[p].name)}’s cards`}</h2><nav class="whose" aria-label="Players">${s.order
        .filter(q => !s.players[q].out)
        .map(
          q =>
            `<button data-do="who" data-p="${q}" aria-pressed="${q === p}" style="${tint(s.players[q].color)}"><img class="face" src="${this.face(q)}" alt=""><b>${esc(this.you(q) ? 'You' : s.players[q].name)}</b></button>`,
        )
        .join(
          '',
        )}</nav><div class="floor"><ul class="album">${sets.join('') || `<li class="nothing">${p === me ? 'Land on a city nobody owns to buy it' : 'No cards yet'}</li>`}</ul></div><footer><button class="btn" data-do="close">Back</button><button class="btn main" ${p === me ? 'data-do="trade"' : `data-do="partner" data-p="${p}"`} ${this.canTrade() ? '' : 'disabled'}>${this.canTrade() ? `Trade${p === me ? '' : ` with ${esc(s.players[p].name)}`}` : 'Trade on your turn'}</button></footer>`,
      'scene holdings',
    );
  }
  raise(show, a) {
    const s = this.s,
      w = s.players[a],
      buy = s.phase === 'buy',
      need = buy ? SPACES[w.pos].price : s.debt.n,
      ok = w.cash >= need,
      card = i => {
        const sell = canSell(s, a, i),
          pawn = canPawn(s, a, i),
          d = s.deeds[i];
        return this.deed(i, {
          act: sell ? 'sell' : 'pawn',
          off: !sell && !pawn,
          tag: sell
            ? `Sell ${d.level === 5 ? 'hotel' : 'house'}<strong>+${money(sellValue(s, i))}</strong>`
            : pawn
              ? `Mortgage<strong>+${money(mortgageValue(i))}</strong>`
              : d.pawned
                ? ''
                : 'Sell houses first',
        });
      };
    this.cast(
      show(
        `<h2>${ok ? 'You have enough' : `Raise ${money(need - w.cash)} more`}</h2><div class="purse"><span class="who" data-show="p${a}"></span><div><p>${ok ? 'You have enough' : `Raise ${money(need - w.cash)} more`}</p><div class="fill ${ok ? 'full' : ''}" style="--f:${Math.min(1, w.cash / need)}"><i></i><b>${money(w.cash)}</b><span>${money(need)}</span></div></div></div><div class="floor"><div class="spread">${owns(
          s,
          a,
        )
          .sort((p, q) => p - q)
          .map(card)
          .join(
            '',
          )}</div></div><footer>${buy ? `<button class="btn" data-do="close">Back</button><button class="btn main" data-do="buy" ${ok ? '' : 'disabled'}>Buy ${esc(SPACES[w.pos].name)}</button>` : `<button class="btn" data-do="close">${ic('eye')}Board</button><button class="btn" data-do="trade" ${this.canTrade() ? '' : 'disabled'}>Trade</button>${ok || this.canRaise(a) ? `<button class="btn main" data-do="settle" ${ok ? '' : 'disabled'}>Pay ${money(need)}</button>` : '<button class="btn danger" data-do="bankrupt">Go bankrupt</button>'}`}</footer>`,
        'scene raising',
      ),
      { [a]: { turn: 0.5, mood: ok ? 'cheer' : undefined } },
    );
  }
  // What one side of a trade hands over, in words
  goods(cards, cash, pass) {
    return (
      [
        ...(cash ? [money(cash)] : []),
        ...cards.map(i => SPACES[i].name),
        ...(pass ? [pass > 1 ? `${pass} prison passes` : 'a prison pass'] : []),
      ].join(', ') || 'nothing'
    );
  }
  // A property as a thing you can pick up: the picture side of its title card
  deed(i, { act, side = '', tag = '', off } = {}) {
    const d = this.s.deeds[i],
      sp = SPACES[i],
      T = act ? 'button' : 'span',
      about = d?.pawned
        ? 'Mortgaged'
        : sp.kind === 'company'
          ? 'Dice rent'
          : `Rent ${money(d ? rentFor(this.s, i) : (sp.rent?.[0] ?? AIRPORT_RENT[1]))}`;
    return `<${T} class="dc ${d?.pawned ? 'pawned' : ''}" data-c="${i}" style="${tint(this.color(i))}" ${act ? `data-do="${act}" data-i="${i}" ${side ? `data-side="${side}"` : ''} ${off ? 'disabled' : ''}` : ''}><span class="leaf"><b>${esc(short(sp))}</b><span class="pic"><img src="${pic(sp)}" alt="">${d?.level ? `<span class="built">${pieces(d.level)}</span>` : ''}</span><small>${about}</small>${tag ? `<em>${tag}</em>` : ''}</span></${T}>`;
  }
  notesOf(n, act = '', side = '') {
    const T = act ? 'button' : 'span';
    return `<${T} class="cash" data-c="cash" ${act ? `data-do="${act}" data-side="${side}"` : ''}><i></i><i></i><b>${money(n)}</b></${T}>`;
  }
  passCard(act = '', side = '') {
    const T = act ? 'button' : 'span';
    return `<${T} class="dc pass" data-c="pass" ${act ? `data-do="${act}" data-side="${side}"` : ''}><span class="leaf"><b>Prison pass</b><span class="pic">${clay('prison')}</span><small>Leave for free</small></span></${T}>`;
  }
  // What one side puts on the table
  pile(l, cash, pass, side = '') {
    const k = side && 'pick';
    return [
      ...(cash ? [this.notesOf(cash, side && 'nocash', side)] : []),
      ...l.map(i => this.deed(i, { act: k, side })),
      ...(pass ? [this.passCard(side && 'pickpass', side)] : []),
    ]
      .map(h => `<span class="lay">${h}</span>`)
      .join('');
  }
  value(l, cash, pass) {
    return l.reduce((n, i) => n + SPACES[i].price / (this.s.deeds[i]?.pawned ? 2 : 1), cash + pass * 50);
  }
  desk(k, p, title, pile) {
    return `<section class="desk ${k}" style="${tint(this.s.players[p].color)}"><h3><img class="face" src="${this.face(p)}" alt="">${title}</h3><span class="who" data-show="p${p}"></span><div class="pile">${pile}</div></section>`;
  }
  table(L, R, lp, rp, lv, rv) {
    const c = p => tint(this.s.players[p].color);
    return `<div class="table">${this.desk('get', lp, 'You get', L)}${this.desk('give', rp, 'You give', R)}<dl class="sums"><dt>Total value</dt><dd class="get" style="${c(lp)}">${money(lv)}</dd><dd class="give" style="${c(rp)}">${money(rv)}</dd></dl></div>`;
  }
  // Puts live players on the stage of a scene. `how` says for each one where to look and what to feel
  cast(e, how) {
    this.show.open(e);
    this.show.keep(Object.keys(how).map(p => `p${p}`));
    for (const [p, { turn, mood, cheer }] of Object.entries(how)) {
      const q = this.show.set(`p${p}`, this.s.players[p], { cheer });
      if (turn != null) q.aim = turn;
      if (q.mood !== mood) q.next = 0;
      q.mood = mood;
    }
    return e;
  }
  swap(show, a) {
    const s = this.s,
      t = this.trade;
    if (t.to == null) {
      const L = s.players.filter(p => !p.out && p.id !== a);
      return this.cast(
        show(
          `<h2>Who do you want to trade with?</h2><div class="lineup" style="--n:${L.length}">${L.map(p => {
            const n = owns(s, p.id).length;
            return `<button data-do="partner" data-p="${p.id}" style="${tint(p.color)}"><span class="who" data-show="p${p.id}"></span><span class="sign"><b>${esc(p.name)}</b><small>${money(p.cash)}, ${n} ${n === 1 ? 'card' : 'cards'}</small></span></button>`;
          }).join('')}</div><footer><button class="btn" data-do="close">Back</button></footer>`,
          'scene pickwho',
        ),
        Object.fromEntries(L.map(p => [p.id, { cheer: true }])),
      );
    }
    const tray = (k, p) => {
      const c = k + 'Cash',
        all = owns(s, p).sort((q, z) => q - z),
        built = i => SPACES[i].district && group(SPACES[i].district).some(j => s.deeds[j]?.level),
        L = all.filter(i => !built(i)),
        held = all.length - L.length,
        max = s.players[p].cash,
        whose = p === a ? 'Your' : `${s.players[p].name}’s`;
      return `<section class="stash ${k}" style="${tint(s.players[p].color)}" aria-label="${esc(whose)} cards and cash"><h3>${esc(whose)} ${money(max)}</h3><div class="till"><label><span>$</span><input type="number" inputmode="numeric" min="0" max="${max}" value="${t[c]}" data-cash="${c}" aria-label="${esc(whose)} cash in the trade"></label>${[10, 50, 100].map(n => `<button class="bill b${n}" data-do="addcash" data-side="${k}" data-n="${n}" ${max < n ? 'disabled' : ''}>+${n}</button>`).join('')}</div><div class="hand">${L.map(i => this.mini(i, { act: 'pick', side: k, on: t[k].includes(i) })).join('')}${s.players[p].passes ? `<button class="mini ticket" data-do="pickpass" data-side="${k}" aria-pressed="${!!t[`${k}Pass`]}">${clay('prison')}<b>Prison pass</b></button>` : ''}${L.length || s.players[p].passes ? '' : `<p>${esc(whose)} hand is empty</p>`}</div>${held ? `<p>${held} more ${held === 1 ? 'card is' : 'cards are'} in a country with houses. Those must be sold first.</p>` : ''}</section>`;
    };
    this.cast(
      show(
        `<h2>Trade with ${esc(s.players[t.to].name)}</h2><div class="floor">${this.table('', '', t.to, a, 0, 0)}<div class="trays">${tray('get', t.to)}${tray('give', a)}</div></div><p class="sum"></p><footer><button class="btn" data-do="close">Back</button><button class="btn" data-do="partner" data-p="">Someone else</button><button class="btn main" data-do="offer">Send offer</button></footer>`,
        'scene trading',
      ),
      { [t.to]: { turn: 0.6 }, [a]: { turn: -0.5 } },
    );
    this.sum();
  }
  setCash(side, n) {
    const e = $(`[data-cash=${side}Cash]`);
    e.value = this.trade[`${side}Cash`] = Math.min(n, +e.max);
    this.sum();
  }
  notes(from, t) {
    const s = this.s,
      own = i => (t.give.includes(i) ? t.to : t.get.includes(i) ? from : s.deeds[i]?.owner);
    const fees = [
      [from, tradeFee(s, t.get)],
      [t.to, tradeFee(s, t.give)],
    ]
      .filter(([, n]) => n)
      .map(([p, n]) => `${this.nm(p)} ${this.you(p) ? 'pay' : 'pays'} ${money(n)} for the mortgages.`);
    return [...new Set([...t.give, ...t.get].map(i => SPACES[i].district).filter(Boolean))]
      .map(d => {
        const o = group(d).map(own);
        return o[0] != null && o.every(q => q === o[0]) && !hasSet(s, o[0], d)
          ? `${this.nm(o[0])} would own all of ${country(d)}.`
          : '';
      })
      .concat(fees)
      .filter(Boolean)
      .join(' ');
  }
  // Brings the table up to date. Cards already lying there stay where they are, only new ones land
  sum() {
    const e = $('.sum'),
      t = this.trade,
      a = this.mineNow();
    if (!e) return;
    for (const k of ['get', 'give']) {
      const box = $(`.desk.${k} .pile`),
        n = this.value(t[k], t[`${k}Cash`], t[`${k}Pass`]),
        fresh = document.createElement('div');
      fresh.innerHTML = this.pile(t[k], t[`${k}Cash`], t[`${k}Pass`], k);
      const key = q => q.firstElementChild.dataset.c,
        old = new Map([...box.querySelectorAll('.lay')].map(q => [key(q), q]));
      box.replaceChildren(
        ...[...fresh.children].map(q => {
          const o = old.get(key(q));
          if (!o) return (q.classList.add('new'), q);
          o.classList.remove('new');
          if (key(q) === 'cash') o.querySelector('b').textContent = q.querySelector('b').textContent;
          return o;
        }),
      );
      if (!box.children.length) box.innerHTML = '<p class="nothing">Tap cards or notes to add them</p>';
      $(`.sums .${k}`).textContent = money(n);
    }
    e.textContent = this.notes(a, t);
    $('[data-do=offer]').disabled = !tradeOk(this.s, a, t);
  }
  offer(show, t) {
    const s = this.s,
      n = this.notes(t.from, t);
    return this.cast(
      show(
        `<h2>${esc(s.players[t.from].name)} wants a deal</h2><div class="floor">${this.table(this.pile(t.give, t.giveCash, t.givePass) || '<p class="nothing">Nothing</p>', this.pile(t.get, t.getCash, t.getPass) || '<p class="nothing">Nothing</p>', t.from, t.to, this.value(t.give, t.giveCash, t.givePass), this.value(t.get, t.getCash, t.getPass))}${n ? `<p class="sum">${esc(n)}</p>` : ''}</div><footer><button class="btn" data-do="peek">${ic('eye')}Board</button><button class="btn" data-do="no">Not interested</button><button class="btn main" data-do="yes">Accept</button></footer>`,
        'scene offer',
      ),
      { [t.from]: { turn: 0.6, cheer: true }, [t.to]: { turn: -0.5 } },
    );
  }
  // Everyone sees a trade happen: the goods cross the screen from one player to the other
  handover(e) {
    const q = document.createElement('div'),
      who = p =>
        `<figure style="--c:${esc(this.s.players[p].color)}"><img src="${this.w.portrait(this.s.players[p])}" alt=""><figcaption>${esc(this.nm(p))}</figcaption></figure>`;
    q.className = 'handover';
    q.innerHTML = `${who(e.from)}<div class="lanes"><div class="pile east">${this.pile(e.give, e.giveCash, e.givePass)}</div><div class="pile west">${this.pile(e.get, e.getCash, e.getPass)}</div></div>${who(e.to)}`;
    $('.stage').append(q);
    setTimeout(() => q.remove(), 2500);
  }
  // The finale: the winner on top of a podium, everybody else around them
  end(show) {
    const s = this.s,
      L = [...s.players].sort(
        (a, b) =>
          (b.id === s.winner) - (a.id === s.winner) || a.out - b.out || worth(s, b.id) - worth(s, a.id),
      ),
      w = L[0],
      place = (p, k) =>
        p
          ? `<li class="tier s${k}" style="--c:${esc(p.color)}"><span data-show="p${p.id}"></span><div><b>${esc(this.nm(p.id))}</b><strong>${p.out ? 'Bankrupt' : money(worth(s, p.id))}</strong></div></li>`
          : '',
      rest = L.slice(3),
      last = L.slice(1).every(p => p.out),
      e = show(
        `<h2>${esc(this.nm(w.id))} ${this.you(w.id) ? 'win' : 'wins'}!</h2><p>${last ? 'Everyone else is bankrupt.' : 'The richest player takes the game.'}</p><ol class="podium">${place(L[1], 2)}${place(w, 1)}${place(L[2], 3)}</ol>${rest.length ? `<ul class="rest">${rest.map(p => `<li><img class="face" style="--c:${esc(p.color)}" src="${this.face(p.id)}" alt=""><b>${esc(p.name)}</b> ${p.out ? 'Bankrupt' : money(worth(s, p.id))}</li>`).join('')}</ul>` : ''}<footer>${this.app.G.mode === 'local' ? '<button class="btn main" data-do="quit">Back to the start</button>' : `<button class="btn" data-do="quit">Leave room</button>${this.app.isHost() ? '<button class="btn main" data-do="again">Play again together</button>' : '<p>The host can start another game.</p>'}`}</footer>`,
        'scene final',
      );
    this.show.open(e);
    this.show.keep(L.slice(0, 3).map(p => `p${p.id}`));
    L.slice(0, 3).forEach((p, k) => {
      const q = this.show.set(`p${p.id}`, p, { cheer: true });
      q.mood = k ? 'sad' : 'cheer';
    });
  }
}
