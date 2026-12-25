import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource/bagel-fat-one/latin-ext-400.css';
import '@fontsource-variable/onest';
import './style.css';
import './board.css';
import './moments.css';
import gsap from 'gsap';
import { World, TIMES } from './world.js';
import { Flat } from './flat.js';
import { SPACES, DISTRICTS, CARDS, PRISON } from '../game/data.js';
import { newGame, apply, actor } from '../game/engine.js';
import { choose } from '../game/ai.js';
import { addSeat, changeCash, changeLook, changeRule, cleanName, newOptions } from '../game/lobby.js';
import { UI } from './ui.js';
import { sfx, unlock } from './audio.js';
import * as net from './net.js';
import { forget, lastRoom, remember, seatKey } from './room-memory.js';
const $ = s => document.querySelector(s),
  wait = ms => new Promise(r => setTimeout(r, document.hidden ? 0 : ms / G.speed)),
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = {
  state: null,
  view: null,
  mine: new Set(),
  mode: 'local',
  seats: [],
  opts: newOptions(),
  room: null,
  queue: [],
  busy: false,
  speed: 1,
  code: null,
  me: -1,
  epoch: 0,
  power: 0,
};
let world,
  ui,
  botT,
  flat,
  st,
  moved = false;
const online = () => G.mode === 'online';
export const isHost = () => !online() || !!G.seats[G.me]?.host;
// Puts one stage (2D or 3D) in the exact state of the game, with no animation
function sync(q, s) {
  s.players.forEach((p, i) => {
    const t = q.tokens[i];
    gsap.killTweensOf(t.g.position || t.g);
    t.busy = false;
    t.pos = p.pos;
    t.gone = p.out;
    if (t.g.position) t.g.visible = !p.out;
    else t.g.style.opacity = p.out ? 0 : 1;
    q.jail(i, p.jail && !p.out);
  });
  q.shuffle(true);
  SPACES.forEach(x => {
    const d = s.deeds[x.i],
      c = d && s.players[d.owner].color;
    q.setOwner(x.i, c, d?.pawned);
    const b = q.build[x.i]?.userData;
    if (!d) q.clearBuild(x.i);
    else if (b?.level !== d.level || b?.owner !== c) q.setBuild(x.i, d.level, c);
  });
  q.active = s.cur;
  s.players.forEach(
    (p, i) => !p.jail && !p.out && q.mood(i, i === s.cur && s.phase !== 'over' ? 'ready' : 'idle'),
  );
  q.unreveal();
  q.focus(true, 0);
  q.setTime(TIMES[((s.round - 1) >> 1) % 4]);
}
const snap = () => sync(st, G.view);
function begin(state) {
  G.epoch++;
  G.state = state;
  G.view = structuredClone(state);
  G.queue = [];
  G.busy = false;
  for (const q of [world, flat]) q.addTokens(state.players, (a, b) => world.portrait(a, b));
  app.setView(app.view);
  ui.game();
  snap();
  st.follow(state.players[state.cur].pos);
  idle();
}
const save = () => {
  if (online() || !G.state) return;
  localStorage.wlSave4 = G.state.phase === 'over' ? '' : JSON.stringify({ state: G.state, seats: G.seats });
};
const newSeed = () => crypto.getRandomValues(new Int32Array(1))[0];
export function act(a) {
  if (online()) {
    if (G.room.send({ t: 'act', n: G.state.n, a })) ui.pending();
    else release(false);
    return;
  }
  let r;
  try {
    r = apply(G.state, a);
  } catch (e) {
    release(false);
    ui.toast(e.message);
    return;
  }
  G.state = r.state;
  save();
  enqueue(r);
}
function enqueue(r) {
  G.queue.push(r);
  clearTimeout(botT);
  if (!G.busy) drain();
}
// Plays queued moves one after another. A new game raises `epoch`, which stops the old loop.
async function drain() {
  const { epoch } = G;
  G.busy = true;
  ui.refresh();
  while (G.queue.length) {
    const { state, events, jump } = G.queue.shift(),
      fast = jump || document.hidden || G.queue.length > 3;
    for (const e of events) {
      if (fast || document.hidden) continue;
      try {
        await orSkip(play(e, state));
      } catch (x) {
        console.error(x);
      }
      if (epoch !== G.epoch) return;
    }
    G.view = structuredClone(state);
    ui.leave();
    if (fast || moved || document.hidden) snap();
    moved = false;
    ui.refresh();
  }
  G.busy = false;
  idle();
}
// Waits for an animation, but never on a hidden tab and never for more than 12 seconds.
function orSkip(animation) {
  const stop = new AbortController(),
    skip = new Promise(done => {
      const timer = setTimeout(done, 12000);
      stop.signal.addEventListener('abort', () => clearTimeout(timer));
      document.addEventListener('visibilitychange', () => document.hidden && done(), { signal: stop.signal });
    });
  return Promise.race([animation, skip]).finally(() => stop.abort());
}
const THINK = { auction: 750, buy: 1000, roll: 550, order: 350 };
// The screen has caught up. If a bot is next, move it, or tell the server we are ready to watch.
function idle() {
  const s = G.state,
    a = actor(s);
  ui.refresh();
  clearTimeout(botT);
  if (s.phase === 'over' || !s.players[a]?.bot) return;
  botT = setTimeout(
    () => {
      if (G.busy || G.state !== s) return;
      if (online()) G.room.send({ t: 'seen', n: s.n });
      else act(choose(s, a));
    },
    document.hidden ? 60 : (THINK[s.phase] ?? 500) / G.speed,
  );
}
const col = p => G.view.players[p].color,
  name = p => ui.nm(p),
  v = (p, a, b) => `${name(p)} ${ui.you(p) ? b : a}`,
  your = p => (ui.you(p) ? 'Your' : `${name(p)}’s`);
const hud = (p, total) => {
  if (total != null) {
    G.view.players[p].cash = total;
    ui.cash(p);
  }
};
const hit = k => {
  sfx.dice(k);
  st.shake = Math.max(st.shake, k * 0.06);
};
// Hold to shake the dice, let go to throw. The throw is only a wish: the engine picks the numbers.
let rattle;
export function grab(p) {
  if (G.busy || st.dice.held) return;
  st.grab(p);
  sfx.shake();
  rattle = setInterval(sfx.shake, 420);
}
export function release(ok) {
  clearInterval(rattle);
  G.power = st.dice.power;
  if (!ok) st.dice.drop();
}
async function play(e, S) {
  const V = G.view;
  switch (e.t) {
    case 'turn':
      st.active = V.cur = e.p;
      V.phase = 'roll';
      ui.active(e.p);
      ui.dock();
      st.glow(null);
      ui.leave();
      sfx.turn();
      V.players.forEach((q, i) => !q.out && !q.jail && st.mood(i, i === e.p ? 'ready' : 'idle'));
      st.follow(st.tokens[e.p].pos);
      ui.say(`${your(e.p)} turn`);
      st.focus(false, 0.2);
      await ui.turn(e.p, G.mine.has(e.p) ? 1000 : 720);
      st.focus(true, 0.35);
      return wait(180);
    case 'round':
      V.round = e.n;
      st.setTime(TIMES[((e.n - 1) >> 1) % 4]);
      ui.top();
      ui.say(`Round ${e.n}`);
      return wait(400);
    case 'threw':
      V.throws[e.p] = e.n;
      ui.rail();
      ui.say(`${v(e.p, 'throws', 'throw')} ${e.n}`, e.p);
      return wait(450);
    case 'order':
      V.order = e.order;
      V.phase = 'roll';
      ui.rail();
      ui.banner(
        `${v(e.order[0], 'starts', 'start')}`,
        `Order: ${e.order.map(name).join(', ')}`,
        col(e.order[0]),
      );
      sfx.win();
      return wait(2100);
    case 'norent':
      ui.say(`No rent due at ${SPACES[e.i].name}`, e.p);
      return wait(700).then(() => ui.leave());
    case 'dice': {
      ui.total(null);
      const mine = st.dice.held,
        power = mine ? G.power : 0.3 + Math.random() * 0.4;
      G.power = 0;
      // Everyone else's dice rattle over their own piece first, so you can see who is throwing
      if (!mine) {
        st.grab(e.p);
        sfx.shake();
        await wait(calm ? 0 : 620);
      }
      if (!V.players[e.p].jail) st.mood(e.p, 'idle');
      st.mood(e.p, 'throw', 0.55);
      setTimeout(() => st.plaza(), calm ? 0 : 380 / G.speed);
      await st.dice.throw(e.d, gsap, { hit, from: st.hand(e.p), power });
      await wait(90);
      await st.reveal(e.d);
      const twin = e.d[0] === e.d[1];
      ui.total(e.d);
      sfx[twin ? 'win' : 'bid']();
      await wait(twin ? 1050 : 620);
      st.unreveal();
      ui.total(null);
      st.dice.hide(gsap);
      return wait(120);
    }
    case 'move':
      ui.total(null);
      V.players[e.p].pos = (e.from + e.steps + SPACES.length) % SPACES.length;
      await st.hop(e.p, e.steps, k => sfx.hop(k));
      return;
    case 'land': {
      const sp = SPACES[e.i],
        d = V.deeds[e.i];
      st.glow(e.i);
      ui.here(e.i);
      if (sp.kind === 'vacation') {
        ui.say(`${v(e.p, 'puts', 'put')} their feet up`.replace('You put their', 'You put your'), e.p);
        return st.holiday(e.p);
      }
      if (!sp.price) {
        st.close(e.i);
        return wait(420);
      }
      st.arrive(e.i);
      if (!d || d.owner === e.p) return wait(620);
      await wait(380);
      ui.visit(e.i);
      return wait(950);
    }
    case 'jail':
      V.players[e.p].jail = 1;
      V.players[e.p].pos = PRISON;
      sfx.siren();
      ui.leave();
      ui.say(`${v(e.p, 'goes', 'go')} to prison`, e.p);
      await st.drift(e.p, PRISON);
      await st.lock(e.p, sfx.clank);
      ui.rail();
      return wait(600);
    case 'free':
      V.players[e.p].jail = 0;
      st.jail(e.p, false);
      sfx.unlock();
      ui.rail();
      ui.say(
        {
          doubles: `Doubles. ${v(e.p, 'walks', 'walk')} out of prison`,
          fee: `${v(e.p, 'pays', 'pay')} the fine and ${ui.you(e.p) ? 'leave' : 'leaves'} prison`,
          pass: `${v(e.p, 'uses', 'use')} a free pass`,
        }[e.how],
        e.p,
      );
      return wait(700);
    case 'stuck':
      ui.total(null);
      ui.say(`No doubles. ${v(e.p, 'stays', 'stay')} in prison`, e.p);
      st.follow(PRISON);
      return wait(900);
    case 'cash': {
      const up = e.d > 0;
      if (up && /start/i.test(e.why)) ui.burst('Payday', `+$${e.d}`);
      st.mood(e.p, up ? 'cheer' : 'sad', 1.3);
      if (up) await st.coins(st.centre(), st.tokenAt(e.p), 7, i => sfx.coin(i));
      ui.float(st.tokenAt(e.p), `${up ? '+' : '−'}$${Math.abs(e.d)}`, up);
      ui.say(`${v(e.p, 'collects', 'collect')} $${e.d} from ${e.why}`, e.p);
      hud(e.p, e.total);
      return wait(300);
    }
    case 'pay': {
      ui.say(
        e.to == null
          ? `${v(e.p, 'pays', 'pay')} $${e.n} for ${e.why}`
          : `${v(e.p, 'pays', 'pay')} ${ui.you(e.to) ? 'you' : name(e.to)} $${e.n}`,
        e.p,
      );
      ui.float(st.tokenAt(e.p), `−$${e.n}`, false);
      hud(e.p, e.total);
      sfx.bad();
      st.mood(e.p, 'sad', 1.6);
      if (e.to != null && !V.players[e.to].jail) st.mood(e.to, 'cheer', 1.6);
      await st.coins(
        st.tokenAt(e.p),
        e.to == null ? st.centre() : st.tokenAt(e.to),
        Math.min(14, (4 + e.n / 40) | 0),
        i => sfx.coin(i),
      );
      if (e.to != null) {
        ui.float(st.tokenAt(e.to), `+$${e.n}`, true);
        hud(e.to, e.toTotal);
      }
      V.pot = e.pot;
      ui.top();
      await wait(420);
      return ui.leave();
    }
    case 'card':
      sfx.whisper();
      ui.say(`${v(e.p, 'draws', 'draw')} a ${e.deck === 'surprise' ? 'Surprise' : 'Treasure'} card`, e.p);
      await st.draw(e.deck, e.p);
      sfx.whisper();
      return ui.drawn(CARDS[e.deck][e.k], e.p, G.mine.has(e.p), e.deck, e.n, e.k);
    case 'buy': {
      V.deeds[e.i] = { owner: e.p, level: 0, pawned: false };
      V.auction = null;
      V.phase = 'manage';
      ui.modal();
      st.arrive(e.i);
      sfx.buy();
      st.mood(e.p, 'cheer', 2.2);
      hud(e.p, e.total);
      ui.say(
        `${e.how === 'auction' ? v(e.p, 'wins', 'win') : v(e.p, 'buys', 'buy')} ${SPACES[e.i].name} for $${e.n}`,
        e.p,
      );
      ui.sold(e.p, e.i, e.n, e.how);
      ui.float(st.tokenAt(e.p), `−$${e.n}`, false);
      let built;
      await st.deliver(e.i, DISTRICTS[SPACES[e.i].district]?.color || '#2f6f9f', () => {
        sfx.build(1);
        st.setOwner(e.i, col(e.p));
        st.sold(e.i);
        built = st.setBuild(e.i, 0, col(e.p), true);
      });
      await built;
      ui.here(e.i);
      ui.refresh();
      return wait(750);
    }
    case 'set':
      st.confetti(st.tileAt(SPACES.find(x => x.district === e.d).i), 80);
      sfx.win();
      ui.say(`${v(e.p, 'owns', 'own')} all of ${DISTRICTS[e.d].name}`, e.p);
      ui.banner(
        `${v(e.p, 'owns', 'own')} all of ${DISTRICTS[e.d].name}`,
        'Houses can go up there now.',
        DISTRICTS[e.d].color,
      );
      return wait(1900);
    case 'auction':
      V.phase = 'auction';
      V.auction = { i: e.i, bid: 0, by: null, in: V.players.filter(p => !p.out).map(p => p.id), turn: null };
      sfx.bid();
      ui.modal();
      ui.say(`${SPACES[e.i].name} goes to auction`, V.cur);
      return wait(700);
    case 'bid':
      sfx.bid();
      if (V.auction) Object.assign(V.auction, { bid: e.n, by: e.p });
      ui.modal();
      ui.say(`${v(e.p, 'bids', 'bid')} $${e.n}`);
      return wait(350);
    case 'pass':
      if (V.auction) V.auction.in = V.auction.in.filter(x => x !== e.p);
      ui.modal();
      ui.say(`${v(e.p, 'drops', 'drop')} out`);
      return wait(300);
    case 'nosale':
      V.auction = null;
      V.phase = 'manage';
      ui.modal();
      ui.say(`${SPACES[e.i].name} stays unsold`, V.cur);
      return wait(700);
    case 'build':
      V.deeds[e.i].level = e.level;
      st.arrive(e.i);
      await wait(420);
      sfx.build(e.level);
      st.mood(e.p, 'cheer', 1.6);
      hud(e.p, e.total);
      ui.say(
        `${v(e.p, 'builds', 'build')} a ${e.level === 5 ? 'hotel' : 'house'} in ${SPACES[e.i].name}`,
        e.p,
      );
      await st.setBuild(e.i, e.level, col(e.p), true);
      if (e.level === 5) st.confetti(st.tileAt(e.i), 70);
      return wait(200);
    case 'sell':
      V.deeds[e.i].level = e.level;
      sfx.coin(1);
      hud(e.p, e.total);
      ui.say(`${v(e.p, 'sells', 'sell')} a building in ${SPACES[e.i].name}`, e.p);
      return st.setBuild(e.i, e.level, col(e.p), true);
    case 'pawn':
    case 'redeem':
      V.deeds[e.i].pawned = e.t === 'pawn';
      sfx.coin(2);
      hud(e.p, e.total);
      st.setOwner(e.i, col(e.p), e.t === 'pawn');
      ui.say(
        `${e.t === 'pawn' ? v(e.p, 'mortgages', 'mortgage') : v(e.p, 'pays off', 'pay off')} ${SPACES[e.i].name}`,
        e.p,
      );
      return wait(400);
    case 'debt':
      sfx.bad();
      ui.say(`${v(e.p, 'owes', 'owe')} $${e.n} and ${ui.you(e.p) ? 'are' : 'is'} short`, e.p);
      return wait(700);
    case 'offer':
      ui.say(`${v(e.from, 'offers', 'offer')} ${ui.you(e.to) ? 'you' : name(e.to)} a trade`, e.from);
      sfx.bid();
      return wait(400);
    case 'answer':
      if (e.yes) {
        [...e.give, ...e.get].forEach(i => {
          const d = S.deeds[i],
            c = S.players[d.owner].color;
          V.deeds[i] = { ...d };
          st.setOwner(i, c, d.pawned);
          st.setBuild(i, d.level, c);
          st.sold(i);
        });
        sfx.buy();
        const l = [...e.give, ...e.get].map(i => SPACES[i].name).join(', ');
        ui.say(`Trade agreed: ${l}`, e.to);
        ui.banner(
          'Trade agreed',
          `${name(e.from)} and ${ui.you(e.to) ? 'you' : name(e.to)} swapped ${l}`,
          col(e.from),
        );
        return wait(1300);
      }
      sfx.bad();
      ui.say(`${v(e.to, 'turns', 'turn')} the trade down`, e.to);
      return wait(800);
    case 'out':
      sfx.fog();
      st.mood(e.p, 'sad');
      ui.leave();
      st.leave(e.p);
      V.deeds = structuredClone(S.deeds);
      V.players[e.p].out = true;
      SPACES.forEach(q => {
        const d = S.deeds[q.i],
          c = d && S.players[d.owner].color;
        st.setOwner(q.i, c, d?.pawned);
        if (!d) st.clearBuild(q.i);
        else if (st.build[q.i]?.userData.level !== d.level || st.build[q.i]?.userData.owner !== c)
          st.setBuild(q.i, d.level, c);
      });
      ui.rail();
      ui.say(`${v(e.p, 'is', 'are')} bankrupt`, e.p);
      ui.banner(
        `${v(e.p, 'is', 'are')} bankrupt`,
        e.to == null
          ? 'Those cities are back on the market.'
          : `${v(e.to, 'takes', 'take')} over those cities.`,
        col(e.p),
      );
      return wait(2200);
    case 'win':
      V.players.forEach((q, i) => !q.out && st.mood(i, 'cheer'));
      st.title();
      sfx.win();
      for (let i = 0; i < 4; i++) st.confetti(st.centre(), 60);
      return wait(900);
  }
}
const REASONS = {
  missing: 'No room has that code. Check it with your friend and try again.',
  started: 'That game has already started.',
  full: 'That room is full.',
  removed: 'The host removed you from the room.',
  expired: 'That room closed because nobody was playing.',
  replaced: 'This game is now open in another tab.',
  'slow-down': 'Too many tries. Wait a minute and try again.',
};
const NOTES = {
  lost: n => `${n} lost connection. A bot steps in after 20 seconds.`,
  quit: n => `${n} left. A bot plays for them now.`,
  back: n => `${n} is back`,
  away: n => `${n} has been away, so a bot is playing for them.`,
  host: n => `${n} is now the host`,
};
function setSeats(seats) {
  G.seats = seats;
  seats.forEach((s, i) => (s.me = i === G.me));
}
function hear(m) {
  switch (m.t) {
    case 'lobby':
      G.me = m.seat;
      setSeats(m.seats);
      G.opts = m.opts;
      if (G.state) {
        G.epoch++;
        Object.assign(G, { state: null, view: null, queue: [], busy: false });
        app.setView(app.view);
        world.title();
      }
      return ui.lobby();
    case 'game':
      G.me = m.seat;
      setSeats(m.seats);
      G.mine = new Set([m.seat]);
      if (!G.state) return begin(m.state);
      G.state = m.state;
      return enqueue({ state: m.state, events: [], jump: true });
    case 'up':
      if (!G.state) return;
      G.state = m.state;
      return enqueue(m);
    case 'err':
      release(false);
      ui.toast(m.why);
      return ui.refresh();
    case 'note':
      setSeats(m.seats);
      ui.toast(NOTES[m.kind]?.(m.name) ?? '');
      if (G.view) ui.refresh();
  }
}
export const app = {
  G,
  act,
  grab,
  release,
  isHost,
  view:
    localStorage.wlView || (matchMedia('(max-width:900px),(max-height:520px)').matches ? 'flat' : 'solid'),
  get stage() {
    return st;
  },
  get flat() {
    return flat;
  },
  setView(k) {
    if (st.dice.held) release(false);
    app.view = localStorage.wlView = k;
    st = k === 'flat' ? flat : world;
    world.run(k !== 'flat' || !G.state);
    world.hud = !!G.state;
    world.resize();
    if (!G.state) return;
    moved = G.busy;
    ui.place();
    ui.refresh();
    if (st.tokens.length) {
      sync(st, G.view);
      if (k !== 'flat') st.follow(st.tokens[G.view.cur].pos);
    }
  },
  local() {
    G.mode = 'local';
    G.seats = [];
    G.opts = newOptions();
    addSeat(G, 'me', localStorage.wlName || 'You');
    for (let i = 0; i < 3; i++) addSeat(G, 'bot');
    ui.lobby();
  },
  // Every lobby change goes through here: applied directly on one screen, requested online.
  edit(m) {
    if (online()) return G.room.send(m);
    const seat = G.seats[m.seat];
    if (m.t === 'bot') addSeat(G, 'bot');
    if (m.t === 'friend') addSeat(G, 'friend', `Player ${G.seats.length + 1}`);
    if (m.t === 'drop') G.seats.splice(m.seat, 1);
    if (m.t === 'look') changeLook(G, seat, m);
    if (m.t === 'rule') changeRule(G, m.rule, m.on);
    if (m.t === 'cash') changeCash(G, m.cash);
    ui.lobby();
  },
  async hostRoom() {
    ui.wait('Opening a room');
    try {
      const name = cleanName(localStorage.wlName, 'Host');
      sessionStorage.wlKey = net.newKey();
      app.joinRoom(await net.createRoom(seatKey(), name), name);
    } catch (e) {
      ui.home(REASONS[e.message] ?? 'The room could not be opened. Check your connection and try again.');
    }
  },
  joinRoom(code, name) {
    ui.wait('Joining the room');
    Object.assign(G, { mode: 'online', code, state: null, view: null, queue: [] });
    G.room = net.connect(code, seatKey(), name, {
      message(m) {
        remember(code);
        hear(m);
      },
      down: () => ui.offline(true),
      up: () => ui.offline(false),
      closed(why) {
        ui.offline(false);
        clearTimeout(botT);
        G.epoch++;
        if (why !== 'offline' && why !== 'replaced') forget();
        else delete sessionStorage.wlRoom;
        const playing = !!G.state;
        Object.assign(G, { state: null, view: null, queue: [], busy: false, mode: 'local', room: null });
        app.setView(app.view);
        if (playing) world.title();
        ui.home(REASONS[why] ?? 'The room did not answer. Check your connection and try again.');
      },
    });
  },
  rejoin() {
    const r = lastRoom();
    if (!r) return ui.home();
    sessionStorage.wlKey = r.key;
    app.joinRoom(r.code, cleanName(localStorage.wlName));
  },
  start() {
    unlock();
    if (online()) return G.room.send({ t: 'start' });
    const s = newGame(
      G.seats.map(x => ({ ...x, bot: x.kind === 'bot' })),
      { ...G.opts, seed: newSeed() },
    );
    G.mine = new Set(G.seats.flatMap((x, i) => (x.kind === 'bot' ? [] : [i])));
    begin(s);
    save();
  },
  resume() {
    unlock();
    try {
      const d = JSON.parse(localStorage.wlSave4);
      G.mode = 'local';
      G.seats = d.seats;
      G.mine = new Set(d.seats.flatMap((x, i) => (x.kind === 'bot' ? [] : [i])));
      begin(d.state);
    } catch (e) {
      console.error(e);
      delete localStorage.wlSave4;
      location.reload();
    }
  },
  again: () => G.room.send({ t: 'again' }),
  back: () => G.room.send({ t: 'back' }),
  quit() {
    clearTimeout(botT);
    if (G.room) {
      G.room.leave();
      if (!G.state) forget();
      delete sessionStorage.wlRoom;
    }
    location.href = location.pathname;
  },
  world: () => world,
};
(async () => {
  await Promise.all([
    document.fonts.load('100px "Bagel Fat One"', 'Türkiye Mérida Tromsø'),
    document.fonts.load('16px "Onest Variable"'),
  ]);
  const low =
    new URLSearchParams(location.search).has('low') ||
    matchMedia('(pointer: coarse)').matches ||
    localStorage.wlLow === '1';
  world = new World($('#stage'), { low });
  flat = new Flat();
  st = world;
  ui = new UI(app, world);
  world.onTile = i => G.state && ui.inspect(i);
  world.title();
  if (sessionStorage.wlRoom && sessionStorage.wlKey)
    app.joinRoom(sessionStorage.wlRoom, cleanName(localStorage.wlName));
  else ui.home();
  addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && G.state && !G.busy) {
      snap();
      ui.refresh();
    }
  });
  if (import.meta.env.DEV) window.__wl = { G, world, flat, ui, app, gsap };
})();
