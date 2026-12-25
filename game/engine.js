import {
  SPACES,
  N,
  DISTRICTS,
  GO_PAY,
  FINE,
  PRISON,
  HOUSES,
  HOTELS,
  AIRPORT_RENT,
  CARDS,
  RULES,
} from './data.js';
// Pure rules. State is plain JSON; apply() returns { state, events } and never touches the screen.
// Raised when the board changes. A game saved on an older board cannot carry on, since its deeds would move.
export const BOARD = 2;
const clone = x => JSON.parse(JSON.stringify(x));
function rnd(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (s, n) => Math.floor(rnd(s) * n),
  isCity = i => SPACES[i].kind === 'city';
export const ownable = i => SPACES[i].price != null;
export const group = d => SPACES.filter(x => x.district === d).map(x => x.i);
export const owns = (s, p) =>
  Object.keys(s.deeds)
    .map(Number)
    .filter(i => s.deeds[i].owner === p);
export const hasSet = (s, p, d) => group(d).every(i => s.deeds[i]?.owner === p);
export const alive = s => s.players.filter(p => !p.out);
export const mortgageValue = i => SPACES[i].price / 2;
export const redeemCost = i => Math.ceil((SPACES[i].price * 55) / 100);
// Whoever receives a mortgaged card pays the bank a tenth of the loan straight away
export const moveFee = i => Math.ceil((SPACES[i].price * 5) / 100);
export const buildCost = i => DISTRICTS[SPACES[i].district].build;
// The bank's stock is derived from the board, so it can never drift out of step.
export function stock(s) {
  let h = HOUSES,
    H = HOTELS;
  for (const d of Object.values(s.deeds)) d.level === 5 ? H-- : (h -= d.level);
  return { houses: h, hotels: H };
}
export const worth = (s, p) =>
  s.players[p].cash +
  owns(s, p).reduce(
    (a, i) =>
      a +
      (s.deeds[i].pawned ? mortgageValue(i) : SPACES[i].price) +
      (s.deeds[i].level ? s.deeds[i].level * buildCost(i) : 0),
    0,
  );
export function rentFor(s, i, dice = 7) {
  const d = s.deeds[i],
    sp = SPACES[i];
  if (!d || d.pawned || (s.rules.prison && s.players[d.owner].jail)) return 0;
  const count = k => owns(s, d.owner).filter(j => SPACES[j].kind === k).length;
  let r;
  if (sp.kind === 'airport') r = AIRPORT_RENT[count('airport')];
  else if (sp.kind === 'company') r = dice * (count('company') === 2 ? 10 : 4);
  else {
    r = sp.rent[d.level];
    if (!d.level && s.rules.double && hasSet(s, d.owner, sp.district)) r *= 2;
  }
  return r;
}
// What a card is worth to this player right now. Below zero they owe the bank.
export function cardCash(s, p, c) {
  const mine = owns(s, p),
    level = i => s.deeds[i].level,
    hotels = mine.filter(i => level(i) === 5).length,
    houses = mine.reduce((n, i) => n + (level(i) === 5 ? 0 : level(i)), 0),
    each = [
      [c.house, houses],
      [c.hotel, hotels],
      [Math.min(0, c.each ?? 0), alive(s).length - 1],
    ];
  return each.reduce((sum, [rate = 0, count]) => sum + rate * count, c.cash ?? 0);
}
const stepsTo = (i, kind) => {
  let n = 1;
  while (SPACES[(i + n) % N].kind !== kind) n++;
  return n;
};
export function newGame(players, { seed = Date.now() | 0, limit = 0, cash = 1500, rules = {} } = {}) {
  const R = Object.fromEntries(
      Object.entries(RULES).map(([k, r]) => [k, typeof rules[k] === 'boolean' ? rules[k] : r.on]),
    ),
    ids = players.map((_, i) => i);
  return {
    v: BOARD,
    seed,
    limit,
    rules: R,
    round: 1,
    cur: 0,
    order: ids,
    throws: {},
    ranks: {},
    todo: R.order ? ids : [],
    phase: R.order ? 'order' : 'roll',
    dice: null,
    doubles: 0,
    again: false,
    pot: 0,
    deeds: {},
    debt: null,
    auction: null,
    trade: null,
    traded: 0,
    winner: null,
    decks: { surprise: [], treasure: [] },
    n: 0,
    players: players.map((p, id) => ({
      id,
      name: p.name,
      token: p.token,
      wear: p.wear,
      color: p.color,
      bot: !!p.bot,
      cash,
      pos: 0,
      jail: 0,
      passes: 0,
      out: false,
    })),
  };
}
export const actor = s =>
  s.phase === 'over' ? -1 : s.trade ? s.trade.to : s.phase === 'auction' ? s.auction.turn : s.cur;
export function canBuild(s, p, i) {
  const d = s.deeds[i];
  if (!isCity(i) || d?.owner !== p || d.level >= 5 || !hasSet(s, p, SPACES[i].district)) return false;
  const g = group(SPACES[i].district),
    k = stock(s);
  if (g.some(j => s.deeds[j].pawned) || (s.rules.even && g.some(j => s.deeds[j].level < d.level)))
    return false;
  return (d.level === 4 ? k.hotels : k.houses) > 0 && s.players[p].cash >= buildCost(i);
}
export function canSell(s, p, i) {
  const d = s.deeds[i];
  return (
    !!d &&
    d.owner === p &&
    d.level > 0 &&
    (!s.rules.even || group(SPACES[i].district).every(j => s.deeds[j].level <= d.level))
  );
}
// A hotel comes down to four houses. If the bank is short of houses, it comes down as far as the stock allows.
export const sellTo = (s, i) =>
  s.deeds[i].level === 5 ? Math.min(4, stock(s).houses) : s.deeds[i].level - 1;
export const sellValue = (s, i) => ((s.deeds[i].level - sellTo(s, i)) * buildCost(i)) / 2;
const bare = i => s => !isCity(i) || group(SPACES[i].district).every(j => !s.deeds[j]?.level);
export function canPawn(s, p, i) {
  const d = s.deeds[i];
  return s.rules.mortgage && !!d && d.owner === p && !d.pawned && bare(i)(s);
}
export const tradeFee = (s, cards) => cards.reduce((n, i) => n + (s.deeds[i]?.pawned ? moveFee(i) : 0), 0);
export function tradeOk(s, from, t) {
  const amt = x => Number.isInteger(x) && x >= 0,
    A = s.players[from],
    B = s.players[t.to],
    { givePass = 0, getPass = 0 } = t;
  // The id must be a real number: "0" would find a player but could never match whose turn it is.
  if (
    !Number.isInteger(t.to) ||
    !B ||
    B.out ||
    t.to === from ||
    !amt(t.giveCash) ||
    !amt(t.getCash) ||
    !amt(givePass) ||
    !amt(getPass) ||
    !Array.isArray(t.give) ||
    !Array.isArray(t.get)
  )
    return false;
  if (
    t.giveCash > A.cash ||
    t.getCash > B.cash ||
    givePass > A.passes ||
    getPass > B.passes ||
    new Set(t.give).size !== t.give.length ||
    new Set(t.get).size !== t.get.length
  )
    return false;
  const free = (i, p) => Number.isInteger(i) && s.deeds[i]?.owner === p && bare(i)(s);
  return (
    t.give.every(i => free(i, from)) &&
    t.get.every(i => free(i, t.to)) &&
    t.give.length + t.get.length + givePass + getPass > 0 &&
    A.cash - t.giveCash + t.getCash >= tradeFee(s, t.get) &&
    B.cash - t.getCash + t.giveCash >= tradeFee(s, t.give)
  );
}
export function apply(prev, a) {
  const s = clone(prev),
    ev = [],
    P = s.players,
    bad = m => {
      throw new Error(m);
    };
  if (s.phase === 'over') bad('The game is over');
  if (!a || typeof a !== 'object') bad('Unknown action');
  if (['build', 'sell', 'pawn', 'redeem'].includes(a.type) && !(Number.isInteger(a.i) && SPACES[a.i]))
    bad('That is not a property');
  if (a.p !== actor(s)) bad('Not your turn');
  const me = P[a.p],
    cash = (p, d, why) => {
      P[p].cash += d;
      ev.push({ t: 'cash', p, d, total: P[p].cash, why });
    };
  const xfer = (p, to, n, why) => {
    P[p].cash -= n;
    if (to != null) P[to].cash += n;
    else if (s.rules.vacation) s.pot += n;
    ev.push({
      t: 'pay',
      p,
      to,
      n,
      why,
      total: P[p].cash,
      toTotal: to == null ? null : P[to].cash,
      pot: s.pot,
    });
  };
  const settleTurn = () => {
    s.phase = s.again && !P[s.cur].jail ? 'roll' : 'manage';
  };
  const charge = (p, to, n, why) => {
    if (!n) return settleTurn();
    if (P[p].cash >= n) {
      xfer(p, to, n, why);
      settleTurn();
    } else {
      s.debt = { p, to, n, why };
      s.phase = 'debt';
      ev.push({ t: 'debt', p, n, why });
    }
  };
  const rivals = p => alive(s).filter(q => q.id !== p);
  const payAll = (p, each, why) => {
    const n = each * rivals(p).length;
    if (P[p].cash < n) {
      s.debt = { p, to: null, n, why, each };
      s.phase = 'debt';
      return ev.push({ t: 'debt', p, n, why });
    }
    rivals(p).forEach(q => xfer(p, q.id, each, why));
    settleTurn();
  };
  const jail = p => {
    ev.push({ t: 'jail', p, from: P[p].pos });
    P[p].pos = PRISON;
    P[p].jail = 1;
    s.again = false;
    s.phase = 'manage';
  };
  const finish = () => {
    s.phase = 'over';
    s.winner = alive(s).reduce((b, p) => (worth(s, p.id) > worth(s, b.id) ? p : b)).id;
    ev.push({ t: 'win', p: s.winner });
  };
  const next = () => {
    if (alive(s).length < 2) return finish();
    let k = s.order.indexOf(s.cur);
    do {
      k = (k + 1) % s.order.length;
      if (!k) {
        s.round++;
        if (s.limit && s.round > s.limit) return finish();
        ev.push({ t: 'round', n: s.round });
      }
    } while (P[s.order[k]].out);
    Object.assign(s, { cur: s.order[k], phase: 'roll', doubles: 0, again: false, traded: 0, dice: null });
    ev.push({ t: 'turn', p: s.cur });
  };
  const walk = (p, steps, sent) => {
    const from = P[p].pos;
    P[p].pos = (from + steps + N) % N;
    ev.push({ t: 'move', p, from, steps });
    if (steps > 0 && from + steps >= N) cash(p, GO_PAY, 'Start');
    arrive(p, sent);
  };
  // `sent` means a card asked for the next airport or company, where the rent is higher
  const arrive = (p, sent) => {
    const i = P[p].pos,
      sp = SPACES[i],
      d = s.deeds[i];
    ev.push({ t: 'land', p, i });
    if (ownable(i)) {
      if (!d) {
        s.phase = 'buy';
        return;
      }
      if (d.owner === p) return settleTurn();
      let n = rentFor(s, i, s.dice[0] + s.dice[1]);
      if (n && sent && sp.kind === 'airport') n *= 2;
      if (n && sent && sp.kind === 'company') {
        const d = [1 + int(s, 6), 1 + int(s, 6)];
        ev.push({ t: 'dice', p, d, rent: true });
        n = 10 * (d[0] + d[1]);
      }
      if (!n) ev.push({ t: 'norent', p, i });
      return charge(p, d.owner, n, sp.name);
    }
    if (sp.kind === 'goprison') return jail(p);
    if (sp.kind === 'tax') return charge(p, null, sp.flat, sp.name);
    if (sp.kind === 'vacation' && s.rules.vacation && s.pot) {
      const n = s.pot;
      s.pot = 0;
      cash(p, n, 'Vacation');
    }
    if (CARDS[sp.kind]) {
      const all = CARDS[sp.kind],
        deck = s.decks[sp.kind];
      if (!deck.length) {
        // A free pass stays out of the deck while somebody is keeping it
        const kept = (s.kept ?? []).includes(sp.kind);
        deck.push(...[...all.keys()].filter(k => !(kept && all[k].pass)));
        for (let k = deck.length - 1; k; k--) {
          const j = int(s, k + 1);
          [deck[k], deck[j]] = [deck[j], deck[k]];
        }
      }
      const k = deck.pop(),
        c = all[k];
      const n = cardCash(s, p, c);
      ev.push({ t: 'card', p, deck: sp.kind, k, n });
      if (c.each < 0) return payAll(p, -c.each, sp.name);
      if (n < 0) return charge(p, null, -n, sp.name);
      if (n > 0) cash(p, n, sp.name);
      if (c.each)
        for (const q of alive(s)) if (q.id !== p && q.cash) xfer(q.id, p, Math.min(c.each, q.cash), sp.name);
      if (c.pass) {
        P[p].passes++;
        (s.kept ??= []).push(sp.kind);
      }
      if (c.jail) return jail(p);
      if (c.to != null) return walk(p, (c.to - i + N) % N);
      if (c.near) return walk(p, stepsTo(i, c.near), true);
      if (c.step) return walk(p, c.step);
    }
    settleTurn();
  };
  const grant = (p, i, n, how) => {
    P[p].cash -= n;
    s.deeds[i] = { owner: p, level: 0, pawned: false };
    ev.push({ t: 'buy', p, i, n, how, total: P[p].cash });
    if (isCity(i) && hasSet(s, p, SPACES[i].district)) ev.push({ t: 'set', p, d: SPACES[i].district });
  };
  const nextBid = () => {
    const A = s.auction;
    // Nobody is asked for a bid they cannot pay
    for (const p of A.in.filter(p => p !== A.by && P[p].cash <= A.bid)) {
      A.in = A.in.filter(x => x !== p);
      ev.push({ t: 'pass', p });
    }
    if (!A.in.length || (A.in.length === 1 && A.by != null)) {
      s.auction = null;
      if (A.by != null) grant(A.by, A.i, A.bid, 'auction');
      else ev.push({ t: 'nosale', i: A.i });
      return s.sale ? clear() : settleTurn();
    }
    let k = s.order.indexOf(A.turn);
    do k = (k + 1) % s.order.length;
    while (!A.in.includes(s.order[k]));
    A.turn = s.order[k];
  };
  const open = i => {
    s.auction = { i, bid: 0, by: null, in: alive(s).map(p => p.id), turn: s.cur };
    s.phase = 'auction';
    ev.push({ t: 'auction', i });
    nextBid();
  };
  // Cities left behind by someone who went bankrupt to the bank are auctioned one by one, then play moves on
  const clear = () => {
    if (s.sale.length) return open(s.sale.shift());
    delete s.sale;
    next();
  };
  const own = (...also) => {
    if (s.trade || !['roll', 'manage', ...also].includes(s.phase)) bad('Not now');
  };
  switch (a.type) {
    case 'roll': {
      if (s.trade || (s.phase !== 'roll' && s.phase !== 'order')) bad('You have already rolled');
      const d = [1 + int(s, 6), 1 + int(s, 6)],
        dbl = d[0] === d[1];
      ev.push({ t: 'dice', p: a.p, d });
      if (s.phase === 'order') {
        let n = d[0] + d[1];
        const by = (x, y) => {
          const k = s.ranks[x].findIndex((r, j) => r !== s.ranks[y][j]);
          return k < 0 ? 0 : (s.ranks[y][k] ?? 0) - s.ranks[x][k];
        };
        // Bots throw right after the person before them, so nobody sits and watches
        do {
          const p = s.todo[0];
          s.todo = s.todo.slice(1);
          s.throws[p] = n;
          (s.ranks[p] ??= []).push(n);
          ev.push({ t: 'threw', p, n });
          if (!s.todo.length) {
            s.order = P.map(q => q.id).sort((x, y) => by(x, y) || x - y);
            const tied = s.order.filter(q => !by(s.order[0], q));
            // A tie for first place is thrown again
            if (tied.length > 1) {
              s.todo = tied;
              ev.push({ t: 'tie', who: tied });
            }
          }
          n = 2 + int(s, 6) + int(s, 6);
        } while (P[s.todo[0]]?.bot);
        if (s.todo.length) {
          s.cur = s.todo[0];
          break;
        }
        s.cur = s.order[0];
        s.phase = 'roll';
        ev.push({ t: 'order', order: s.order }, { t: 'turn', p: s.cur });
        break;
      }
      s.dice = d;
      s.again = false;
      if (me.jail) {
        if (dbl) {
          me.jail = 0;
          ev.push({ t: 'free', p: a.p, how: 'doubles' });
        } else if (me.jail < 3) {
          me.jail++;
          ev.push({ t: 'stuck', p: a.p });
          s.phase = 'manage';
          break;
        } else if (me.cash < FINE) {
          // Raise the fine first; settling it finishes this move.
          s.debt = { p: a.p, to: null, n: FINE, why: 'Prison fine', steps: d[0] + d[1] };
          s.phase = 'debt';
          ev.push({ t: 'debt', p: a.p, n: FINE, why: 'Prison fine' });
          break;
        } else {
          me.jail = 0;
          xfer(a.p, null, FINE, 'Prison fine');
          ev.push({ t: 'free', p: a.p, how: 'fee' });
        }
      } else if (dbl) {
        if (++s.doubles === 3) {
          jail(a.p);
          break;
        }
        s.again = true;
      }
      walk(a.p, d[0] + d[1]);
      break;
    }
    case 'leave': {
      if (s.trade || s.phase !== 'roll' || !me.jail) bad('You are not in prison');
      if (a.pass) {
        if (!me.passes) bad('You have no free pass');
        me.passes--;
        s.kept?.shift();
      } else {
        if (me.cash < FINE) bad('Not enough money');
        xfer(a.p, null, FINE, 'Prison fine');
      }
      me.jail = 0;
      ev.push({ t: 'free', p: a.p, how: a.pass ? 'pass' : 'fee' });
      break;
    }
    case 'buy': {
      if (s.phase !== 'buy') bad('Nothing to buy');
      if (me.cash < SPACES[me.pos].price) bad('Not enough money');
      grant(a.p, me.pos, SPACES[me.pos].price, 'buy');
      settleTurn();
      break;
    }
    case 'decline': {
      if (s.phase !== 'buy') bad('Nothing to decline');
      if (!s.rules.auction) {
        ev.push({ t: 'nosale', i: me.pos });
        settleTurn();
        break;
      }
      open(me.pos);
      break;
    }
    case 'bid': {
      if (s.phase !== 'auction') bad('No auction');
      const A = s.auction;
      if (!Number.isInteger(a.n) || a.n <= A.bid || a.n > me.cash) bad('That bid does not work');
      A.bid = a.n;
      A.by = a.p;
      ev.push({ t: 'bid', p: a.p, n: a.n });
      nextBid();
      break;
    }
    case 'pass': {
      if (s.phase !== 'auction') bad('No auction');
      s.auction.in = s.auction.in.filter(x => x !== a.p);
      ev.push({ t: 'pass', p: a.p });
      nextBid();
      break;
    }
    case 'build': {
      own();
      if (!canBuild(s, a.p, a.i)) bad('You cannot build there now');
      const n = buildCost(a.i);
      me.cash -= n;
      ev.push({ t: 'build', p: a.p, i: a.i, level: ++s.deeds[a.i].level, total: me.cash, n });
      break;
    }
    case 'sell': {
      own('debt', 'buy');
      if (!canSell(s, a.p, a.i)) bad('Sell evenly across the country');
      const n = sellValue(s, a.i);
      s.deeds[a.i].level = sellTo(s, a.i);
      me.cash += n;
      ev.push({ t: 'sell', p: a.p, i: a.i, level: s.deeds[a.i].level, total: me.cash, n });
      break;
    }
    case 'pawn': {
      own('debt', 'buy');
      if (!canPawn(s, a.p, a.i)) bad('You cannot mortgage that');
      s.deeds[a.i].pawned = true;
      me.cash += mortgageValue(a.i);
      ev.push({ t: 'pawn', p: a.p, i: a.i, total: me.cash, n: mortgageValue(a.i) });
      break;
    }
    case 'redeem': {
      own();
      const d = s.deeds[a.i];
      if (d?.owner !== a.p || !d.pawned || me.cash < redeemCost(a.i)) bad('You cannot pay that off');
      d.pawned = false;
      me.cash -= redeemCost(a.i);
      ev.push({ t: 'redeem', p: a.p, i: a.i, total: me.cash, n: redeemCost(a.i) });
      break;
    }
    case 'settle': {
      const d = s.debt;
      if (s.trade || s.phase !== 'debt') bad('You have no debt');
      if (me.cash < d.n) bad('You are still short');
      s.debt = null;
      if (d.each) {
        payAll(d.p, d.each, d.why);
        break;
      }
      xfer(d.p, d.to, d.n, d.why);
      if (d.steps) {
        me.jail = 0;
        ev.push({ t: 'free', p: a.p, how: 'fee' });
        walk(a.p, d.steps);
      } else settleTurn();
      break;
    }
    case 'bankrupt': {
      own('debt');
      const to = s.debt?.to ?? null,
        left = owns(s, a.p),
        fee = tradeFee(s, left);
      let c = me.cash;
      for (const i of left) {
        const d = s.deeds[i];
        if (d.level) c += (d.level * buildCost(i)) / 2;
        if (to == null) delete s.deeds[i];
        else s.deeds[i] = { owner: to, level: 0, pawned: d.pawned };
      }
      if (to != null) {
        P[to].cash += c;
        P[to].passes += me.passes;
      } else s.kept?.splice(0, me.passes);
      Object.assign(me, { cash: 0, out: true, jail: 0, passes: 0 });
      s.debt = null;
      ev.push({ t: 'out', p: a.p, to });
      if (to != null && fee) cash(to, -Math.min(fee, P[to].cash), 'mortgage fees');
      if (to == null && s.rules.auction && left.length && alive(s).length > 1) {
        s.sale = left;
        clear();
      } else next();
      break;
    }
    case 'offer': {
      own('debt');
      if (s.traded >= 3) bad('Three offers per turn');
      const { to, give, get, giveCash, getCash, givePass = 0, getPass = 0 } = a,
        t = { from: a.p, to, give, get, giveCash, getCash, givePass, getPass };
      if (!tradeOk(s, a.p, t)) bad('That trade is not possible');
      s.trade = clone(t);
      s.traded++;
      ev.push({ t: 'offer', ...t });
      break;
    }
    case 'answer': {
      const t = s.trade;
      if (!t) bad('No offer');
      s.trade = null;
      const { from, to, ...deal } = t,
        fees = [
          [from, tradeFee(s, t.get)],
          [to, tradeFee(s, t.give)],
        ];
      if (a.yes) {
        P[from].cash += t.getCash - t.giveCash;
        P[to].cash += t.giveCash - t.getCash;
        P[from].passes += (t.getPass ?? 0) - (t.givePass ?? 0);
        P[to].passes += (t.givePass ?? 0) - (t.getPass ?? 0);
        t.give.forEach(i => (s.deeds[i].owner = t.to));
        t.get.forEach(i => (s.deeds[i].owner = t.from));
      }
      ev.push({ t: 'answer', yes: !!a.yes, from, to, ...deal });
      if (a.yes) for (const [p, n] of fees) if (n) cash(p, -n, 'mortgage fees');
      break;
    }
    case 'end': {
      if (s.trade || s.phase !== 'manage') bad('Finish your move first');
      next();
      break;
    }
    default:
      bad('Unknown action');
  }
  s.n++;
  return { state: s, events: ev };
}
// What browsers may see: no dice seed and no card order.
export const publicState = s => ({ ...s, seed: 0, decks: { surprise: [], treasure: [] } });
