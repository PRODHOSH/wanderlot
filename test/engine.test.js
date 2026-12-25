import test from 'node:test';
import assert from 'node:assert/strict';
import { mk, plain } from './helpers.mjs';
import {
  apply,
  actor,
  rentFor,
  canBuild,
  canSell,
  canPawn,
  stock,
  worth,
  publicState,
  cardCash,
} from '../game/engine.js';
import { choose } from '../game/ai.js';
import { SPACES, N, HOUSES, HOTELS, DISTRICTS, PRISON, CARDS } from '../game/data.js';
import { ODDS } from '../game/odds.js';
const eq = assert.equal,
  deed = (s, i, owner, level = 0, pawned = false) => (s.deeds[i] = { owner, level, pawned }),
  at = k => SPACES.findIndex(x => x.name === k),
  MX = [6, 8, 9],
  NY = at('New York'),
  go = (s, a) => apply(s, a).state;
// Walk player 0 onto a space by searching for a seed whose roll reaches it without doubles
const land = (s, i, dbl = false) => {
  for (let q = 1; q < 9000; q++)
    for (const steps of [3, 5, 7, 8, 9]) {
      const t = structuredClone(s);
      t.seed = q;
      t.players[0].pos = (i - steps + N) % N;
      const r = apply(t, { type: 'roll', p: 0 }),
        d = r.events[0].d;
      if (d[0] + d[1] === steps && (d[0] === d[1]) === dbl) return r;
    }
  throw Error('no roll');
};
test('board: 40 spaces, 22 cities in eight countries, 4 airports, 2 companies, 2 taxes', () => {
  const c = k => SPACES.filter(x => x.kind === k).length;
  assert.deepEqual(
    [N, c('city'), c('airport'), c('company'), c('tax'), c('surprise'), c('treasure')],
    [40, 22, 4, 2, 2, 3, 3],
  );
  for (const d in DISTRICTS)
    eq(SPACES.filter(x => x.district === d).length, ['brazil', 'usa'].includes(d) ? 2 : 3);
  assert.deepEqual(
    [0, 10, 20, 30].map(i => SPACES[i].kind),
    ['start', 'prison', 'vacation', 'goprison'],
  );
});
test('rule: double rent on full sets, base rent only', () => {
  for (const on of [true, false]) {
    const s = plain(2, { double: on });
    MX.forEach(i => deed(s, i, 1));
    eq(rentFor(s, 6), on ? 12 : 6);
    s.deeds[6].level = 1;
    eq(rentFor(s, 6), 30);
  }
});
test('rule: vacation cash', () => {
  for (const on of [true, false]) {
    const s = plain(2, { vacation: on });
    let r = land(s, at('Premium Tax'));
    eq(r.state.players[0].cash, 1400);
    eq(r.state.pot, on ? 100 : 0);
    const t = plain(2, { vacation: on });
    t.pot = on ? 300 : 0;
    r = land(t, 20);
    eq(r.state.players[0].cash, on ? 1800 : 1500);
    eq(r.state.pot, 0);
  }
});
test('prices, rents and taxes follow the classic board', () => {
  eq(SPACES[at('Earnings Tax')].flat, 200);
  eq(SPACES[at('Premium Tax')].flat, 100);
  assert.deepEqual(
    ['Salvador', 'Jerusalem', 'Shanghai', 'San Francisco', 'New York'].map(k => {
      const { i, price, rent } = SPACES[at(k)];
      return [i, price, rent[0], rent[5]];
    }),
    [
      [1, 60, 2, 250],
      [9, 120, 8, 600],
      [24, 240, 20, 1100],
      [37, 350, 35, 1500],
      [39, 400, 50, 2000],
    ],
  );
});
test('rule: auctions', () => {
  let s = plain(3, { auction: false });
  s.phase = 'buy';
  s.players[0].pos = 1;
  s = go(s, { type: 'decline', p: 0 });
  eq(s.phase, 'manage');
  eq(s.deeds[1], undefined);
  s = plain(3);
  s.phase = 'buy';
  s.players[0].pos = 1;
  s = go(s, { type: 'decline', p: 0 });
  eq(actor(s), 1);
  s = go(s, { type: 'bid', p: 1, n: 50 });
  assert.throws(() => apply(s, { type: 'bid', p: 2, n: 50 }));
  s = go(s, { type: 'pass', p: 2 });
  s = go(s, { type: 'bid', p: 0, n: 60 });
  s = go(s, { type: 'pass', p: 1 });
  eq(s.deeds[1].owner, 0);
  eq(s.players[0].cash, 1440);
  eq(s.phase, 'manage');
});
test('auction with no bids leaves the city unsold', () => {
  let s = plain(2);
  s.phase = 'buy';
  s.players[0].pos = 1;
  s = go(s, { type: 'decline', p: 0 });
  s = go(s, { type: 'pass', p: 1 });
  s = go(s, { type: 'pass', p: 0 });
  eq(s.deeds[1], undefined);
  eq(s.phase, 'manage');
});
test('rule: no rent while the owner is in prison', () => {
  for (const on of [true, false]) {
    const s = plain(2, { prison: on });
    deed(s, 11, 1);
    s.players[1].jail = 1;
    eq(land(s, 11).state.players[0].cash, on ? 1500 : 1500 - rentFor(s, 11));
  }
});
test('rule: mortgages pay half, stop rent and cost 10% to clear', () => {
  let s = plain(2);
  deed(s, NY, 0);
  s = go(s, { type: 'pawn', p: 0, i: NY });
  eq(s.players[0].cash, 1700);
  eq(rentFor(s, NY), 0);
  s = go(s, { type: 'redeem', p: 0, i: NY });
  eq(s.players[0].cash, 1480);
  const t = plain(2, { mortgage: false });
  deed(t, NY, 0);
  eq(canPawn(t, 0, NY), false);
  MX.forEach(i => deed(s, i, 0, 1));
  eq(canPawn(s, 0, 4), false);
});
test('rule: even building and selling', () => {
  for (const even of [true, false]) {
    const s = plain(2, { even });
    MX.forEach(i => deed(s, i, 0));
    s.deeds[6].level = 1;
    eq(canBuild(s, 0, 6), !even);
    eq(canBuild(s, 0, 8), true);
    s.deeds[8].level = 2;
    eq(canSell(s, 0, 6), !even);
    eq(canSell(s, 0, 8), true);
  }
});
test('no building without the full set or with a mortgage in it', () => {
  const s = plain(2);
  deed(s, 6, 0);
  deed(s, 8, 0);
  eq(canBuild(s, 0, 6), false);
  deed(s, 9, 0, 0, true);
  eq(canBuild(s, 0, 6), false);
  s.deeds[9].pawned = false;
  eq(canBuild(s, 0, 6), true);
  deed(s, 1, 0);
  eq(canBuild(s, 0, 1), false);
  deed(s, 3, 0);
  eq(canBuild(s, 0, 1), true);
});
test('houses and hotels run out, and a hotel returns its houses', () => {
  const s = plain(2, { even: false });
  s.players[0].cash = 99999;
  const c = SPACES.filter(x => x.kind === 'city').map(x => x.i);
  c.forEach(i => deed(s, i, 0));
  let left = HOUSES;
  for (const i of c) {
    const n = Math.min(4, left);
    s.deeds[i].level = n;
    left -= n;
  }
  eq(stock(s).houses, 0);
  eq(canBuild(s, 0, c.at(-1)), false);
  const t = go(s, { type: 'build', p: 0, i: c[0] });
  eq(t.deeds[c[0]].level, 5);
  assert.deepEqual(stock(t), { houses: 4, hotels: HOTELS - 1 });
  t.deeds[c.at(-1)].level = 4;
  const u = go(t, { type: 'sell', p: 0, i: c[0] });
  eq(u.deeds[c[0]].level, 0);
  eq(u.players[0].cash - t.players[0].cash, 125);
  c.slice(0, HOTELS).forEach(i => (s.deeds[i].level = 5));
  c.slice(HOTELS).forEach(i => (s.deeds[i].level = 0));
  s.deeds[c[HOTELS]].level = 4;
  eq(canBuild(s, 0, c[HOTELS]), false);
});
test('airports and companies', () => {
  const s = plain(2),
    a = SPACES.filter(x => x.kind === 'airport').map(x => x.i),
    c = SPACES.filter(x => x.kind === 'company').map(x => x.i);
  [25, 50, 100, 200].forEach((r, k) => {
    deed(s, a[k], 1);
    eq(rentFor(s, a[0]), r);
  });
  deed(s, c[0], 1);
  eq(rentFor(s, c[0], 9), 36);
  deed(s, c[1], 1);
  eq(rentFor(s, c[0], 9), 90);
});
test('passing Start pays 200 and rent moves between players', () => {
  const s = plain(2);
  deed(s, 1, 1);
  const r = land(s, 1).state;
  eq(r.players[0].cash, 1500 + 200 - 2);
  eq(r.players[1].cash, 1502);
});
test('prison: sent there, no 200, pay, pass, doubles, third turn', () => {
  let r = land(plain(2), 30).state;
  eq(r.players[0].pos, PRISON);
  eq(r.players[0].jail, 1);
  eq(r.players[0].cash, 1500);
  eq(r.phase, 'manage');
  const s = plain(2);
  Object.assign(s.players[0], { jail: 1, pos: PRISON, passes: 1 });
  eq(go(s, { type: 'leave', p: 0 }).players[0].cash, 1450);
  eq(go(s, { type: 'leave', p: 0, pass: true }).players[0].passes, 0);
  for (let q = 1; q < 60; q++)
    for (const j of [1, 2, 3]) {
      const t = structuredClone(s);
      t.seed = q;
      t.players[0].jail = j;
      const x = apply(t, { type: 'roll', p: 0 }),
        d = x.events[0].d;
      if (d[0] === d[1]) {
        assert.ok(!x.state.again);
        assert.ok(x.events.some(e => e.how === 'doubles'));
      } else if (j < 3) {
        eq(x.state.players[0].jail, j + 1);
        eq(x.state.players[0].pos, PRISON);
      } else assert.ok(x.events.some(e => e.how === 'fee'));
    }
});
test('doubles roll again, three in a row go to prison', () => {
  eq(land(plain(2), 20, true).state.phase, 'roll');
  for (let q = 1; q < 200; q++) {
    const s = plain(2);
    s.seed = q;
    s.doubles = 2;
    const r = apply(s, { type: 'roll', p: 0 }),
      d = r.events[0].d;
    if (d[0] === d[1]) return eq(r.state.players[0].jail, 1);
  }
  assert.fail();
});
test('rule: throwing for order, highest first, turns follow it', () => {
  let s = mk(5, { seed: 42 });
  s.players.forEach(p => (p.bot = false));
  eq(s.phase, 'order');
  for (let p = 0; p < 5; p++) {
    eq(actor(s), p);
    s = go(s, { type: 'roll', p });
  }
  while (s.phase === 'order') s = go(s, { type: 'roll', p: actor(s) });
  eq(s.phase, 'roll');
  const t = s.order.map(p => s.ranks[p][0]);
  assert.deepEqual(
    t,
    [...t].sort((a, b) => b - a),
  );
  eq(s.cur, s.order[0]);
  assert.ok(s.players.every(p => p.pos === 0 && p.cash === 1500));
  const seen = [];
  while (s.round === 1) {
    if (seen.at(-1) !== s.cur) seen.push(s.cur);
    s = go(s, choose(s, actor(s)));
  }
  assert.deepEqual(seen, s.order);
});
test('bots throw for order straight after a person, and a tie for first is thrown again', () => {
  let ties = 0;
  for (let seed = 1; seed < 200; seed++) {
    let s = mk(4, { seed });
    s.players[0].bot = s.players[1].bot = false;
    s = go(s, { type: 'roll', p: 0 });
    eq(actor(s), 1);
    let r = apply(s, { type: 'roll', p: 1 });
    eq(r.events.filter(e => e.t === 'dice').length, 1);
    assert.deepEqual(
      r.events
        .filter(e => e.t === 'threw')
        .slice(0, 3)
        .map(e => e.p),
      [1, 2, 3],
    );
    while (r.state.phase === 'order') {
      ties++;
      assert.ok(actor(r.state) < 2);
      r = apply(r.state, { type: 'roll', p: actor(r.state) });
    }
    const [a, b] = r.state.order.map(p => r.state.ranks[p]);
    assert.notDeepEqual(a, b);
    assert.ok(a.join() > '' && a[0] >= b[0]);
  }
  assert.ok(ties > 0);
});
test('cash can be raised to buy a city, and trades work while in debt', () => {
  let s = plain(2);
  Object.assign(s, { phase: 'buy' });
  Object.assign(s.players[0], { pos: NY, cash: 390 });
  deed(s, 1, 0);
  assert.throws(() => apply(s, { type: 'buy', p: 0 }));
  s = go(s, { type: 'pawn', p: 0, i: 1 });
  eq(s.phase, 'buy');
  s = go(s, { type: 'buy', p: 0 });
  eq(s.players[0].cash, 20);
  s.phase = 'debt';
  s.debt = { p: 0, to: 1, n: 200, why: 'x' };
  s = go(s, { type: 'offer', p: 0, to: 1, give: [NY], get: [], giveCash: 0, getCash: 300 });
  assert.throws(() => apply(s, { type: 'settle', p: 1 }));
  s = go(s, { type: 'answer', p: 1, yes: true });
  eq(s.phase, 'debt');
  s = go(s, { type: 'settle', p: 0 });
  eq(s.players[0].cash, 120);
  eq(s.phase, 'manage');
});
test('a mortgaged card costs its new owner a tenth of the loan', () => {
  let s = plain(2);
  deed(s, NY, 0, 0, true);
  s = go(s, { type: 'offer', p: 0, to: 1, give: [NY], get: [], giveCash: 0, getCash: 100 });
  s = go(s, { type: 'answer', p: 1, yes: true });
  eq(s.players[0].cash, 1600);
  eq(s.players[1].cash, 1380);
  const poor = plain(2);
  deed(poor, NY, 0, 0, true);
  poor.players[1].cash = 10;
  assert.throws(() =>
    apply(poor, { type: 'offer', p: 0, to: 1, give: [NY], get: [], giveCash: 0, getCash: 0 }),
  );
});
test('free passes can be traded and go to whoever bankrupts you', () => {
  let s = plain(3);
  s.players[0].passes = 2;
  s.kept = ['treasure', 'surprise'];
  const o = { type: 'offer', p: 0, to: 1, give: [], get: [], giveCash: 0, getCash: 50 };
  assert.throws(() => apply(s, { ...o, givePass: 3 }));
  assert.throws(() => apply(s, o));
  s = go(go(s, { ...o, givePass: 1 }), { type: 'answer', p: 1, yes: true });
  eq(s.players[1].passes, 1);
  s.phase = 'debt';
  s.debt = { p: 0, to: 2, n: 9000, why: 'x' };
  s = go(s, { type: 'bankrupt', p: 0 });
  eq(s.players[2].passes, 1);
  eq(s.kept.length, 2);
});
test('cities lost to the bank are auctioned one by one before play moves on', () => {
  let s = plain(3);
  deed(s, 1, 0, 0, true);
  deed(s, 3, 0);
  s = go(s, { type: 'bankrupt', p: 0 });
  eq(s.phase, 'auction');
  eq(s.auction.i, 1);
  eq(actor(s), 1);
  s = go(s, { type: 'bid', p: 1, n: 1 });
  s = go(s, { type: 'pass', p: 2 });
  assert.deepEqual(s.deeds[1], { owner: 1, level: 0, pawned: false });
  eq(s.auction.i, 3);
  s = go(s, { type: 'pass', p: 1 });
  s = go(s, { type: 'pass', p: 2 });
  eq(s.deeds[3], undefined);
  eq(s.phase, 'roll');
  eq(s.cur, 1);
});
test('nobody is asked for a bid they cannot pay', () => {
  let s = plain(3);
  s.phase = 'buy';
  s.players[0].pos = 1;
  s.players[2].cash = 40;
  s = go(s, { type: 'decline', p: 0 });
  s = go(s, { type: 'bid', p: 1, n: 40 });
  eq(actor(s), 0);
  assert.deepEqual(s.auction.in, [0, 1]);
});
test('starting cash', () => {
  for (const cash of [500, 3000]) eq(mk(2, { cash }).players[1].cash, cash);
});
test('debt: raise money, settle, or hand everything over', () => {
  const s = plain(3);
  s.phase = 'debt';
  s.debt = { p: 0, to: 1, n: 100, why: 'x' };
  s.players[0].cash = 20;
  deed(s, NY, 0);
  assert.throws(() => apply(s, { type: 'settle', p: 0 }));
  let t = go(s, { type: 'pawn', p: 0, i: NY });
  t = go(t, { type: 'settle', p: 0 });
  eq(t.players[0].cash, 120);
  eq(t.players[1].cash, 1600);
  t = go(s, { type: 'bankrupt', p: 0 });
  eq(t.deeds[NY].owner, 1);
  eq(t.players[1].cash, 1520);
  eq(t.players[0].out, true);
  eq(t.cur, 1);
});
test('trades swap cities and cash, never built-up ones', () => {
  let s = plain(2);
  deed(s, 1, 0);
  deed(s, 3, 1);
  const o = { type: 'offer', p: 0, to: 1, give: [1], get: [3], giveCash: 100, getCash: 0 };
  s = go(s, o);
  assert.throws(() => apply(s, { type: 'roll', p: 0 }));
  s = go(s, { type: 'answer', p: 1, yes: true });
  eq(s.deeds[1].owner, 1);
  eq(s.players[1].cash, 1600);
  const t = plain(2);
  MX.forEach(i => deed(t, i, 0, 1));
  deed(t, 11, 1);
  assert.throws(() => apply(t, { ...o, give: [6], get: [11] }));
});
test('round limit ends on net worth', () => {
  let s = mk(4, { seed: 5, limit: 10 });
  while (s.phase !== 'over') s = go(s, choose(s, actor(s)));
  eq(worth(s, s.winner), Math.max(...s.players.filter(p => !p.out).map(p => worth(s, p.id))));
});
test('guests never receive the dice seed or card order', () => {
  const s = mk(2);
  s.decks.surprise = [1, 2];
  const p = publicState(s);
  eq(p.seed, 0);
  eq(p.decks.surprise.length, 0);
});
test('dice are fair', () => {
  const c = Array(7).fill(0);
  let s = plain(2);
  for (let i = 0; i < 12000; i++) {
    s.seed = i * 1000003;
    for (const v of apply({ ...s, players: s.players }, { type: 'roll', p: 0 }).events[0].d) c[v]++;
  }
  for (let v = 1; v < 7; v++) assert.ok(Math.abs(c[v] - 4000) < 260, v + ': ' + c[v]);
});
test('giving up is allowed on your own turn, and the bank takes the cities back', () => {
  const s = plain(3, { auction: false });
  deed(s, 1, 0);
  const t = go(s, { type: 'bankrupt', p: 0 });
  eq(t.players[0].out, true);
  eq(t.deeds[1], undefined);
  eq(t.cur, 1);
  assert.throws(() => apply(s, { type: 'bankrupt', p: 1 }));
});
test('a trade sent with a text id is refused, so nobody can freeze the table', () => {
  const s = plain(2, {});
  s.phase = 'manage';
  deed(s, 1, 0);
  for (const to of ['0', '1', 'map', null])
    assert.throws(
      () => apply(s, { type: 'offer', p: 0, to, give: [1], get: [], giveCash: 0, getCash: 0 }),
      /not possible/,
    );
});
test('the third try in prison costs the full fine, even when short of cash', () => {
  for (let seed = 1; seed < 50; seed++) {
    const s = plain(2, {}, { seed });
    Object.assign(s.players[0], { jail: 3, pos: PRISON, cash: 30 });
    deed(s, 1, 0);
    const r = apply(s, { type: 'roll', p: 0 }).state;
    if (r.dice[0] === r.dice[1]) continue;
    eq(r.phase, 'debt');
    eq(r.players[0].jail, 3);
    const paid = go(go(r, { type: 'pawn', p: 0, i: 1 }), { type: 'settle', p: 0 });
    eq(paid.players[0].jail, 0);
    assert.ok(paid.players[0].pos !== PRISON);
    return;
  }
  assert.fail('no plain roll found');
});
// Puts player 0 on a deck space with card `k` on top
const draw = (s, deck, k) => {
  s.decks[deck] = [k];
  return land(
    s,
    SPACES.findIndex(x => x.kind === deck),
  );
};
test('every card in both decks does exactly what it says', () => {
  for (const deck in CARDS) {
    eq(CARDS[deck].length, 16);
    CARDS[deck].forEach((c, k) => {
      const s = plain(4, { vacation: false });
      s.players.forEach(p => (p.cash = 5000));
      MX.forEach(i => deed(s, i, 0, 2));
      deed(s, 1, 0, 5);
      const { state, events } = draw(s, deck, k),
        at0 = events.findIndex(e => e.t === 'card'),
        after = events.slice(at0 + 1),
        me = state.players[0],
        from = SPACES.findIndex(x => x.kind === deck);
      eq(events[at0].k, k);
      const pays = c.each < 0,
        due = c.cash ?? (c.house && c.house * 6 + c.hotel) ?? (pays ? c.each * 3 : 0);
      eq(events[at0].n, due, c.text);
      eq(cardCash(s, 0, c), due);
      if (due > 0) eq(after[0].d, due);
      if (due < 0 && !pays) eq(after[0].n, -due);
      if (pays) eq(after.filter(e => e.t === 'pay' && e.p === 0 && e.n === -c.each).length, 3);
      if (c.each > 0) eq(after.filter(e => e.t === 'pay' && e.to === 0 && e.n === c.each).length, 3);
      eq(me.passes, c.pass ? 1 : 0);
      eq(me.jail, c.jail ? 1 : 0);
      if (c.to != null) eq(me.pos, c.to);
      if (c.step) eq(me.pos, (from + c.step + N) % N);
      if (c.near) eq(SPACES[me.pos].kind, c.near);
    });
  }
});
test('a card that costs more than you have becomes a debt', () => {
  const s = plain(2);
  s.players[0].cash = 10;
  deed(s, 1, 0);
  s.players[0].pos = 0;
  const k = CARDS.treasure.findIndex(c => c.cash === -100);
  for (let seed = 1; seed < 400; seed++) {
    s.seed = seed;
    s.decks.surprise = [CARDS.surprise.findIndex(c => c.cash === -15)];
    s.decks.treasure = [k];
    const r = apply(s, { type: 'roll', p: 0 });
    if (!r.events.some(e => e.t === 'card')) continue;
    eq(r.state.phase, 'debt');
    return;
  }
  assert.fail('no deck reached');
});
test('landing odds cover the board and match a fresh measurement', () => {
  eq(ODDS.length, N);
  const hits = Array(N).fill(0);
  let s = plain(2, { auction: false }, { seed: 99 }),
    turns = 0;
  while (turns < 40000) {
    const p = actor(s);
    s.players[p].cash = 100000;
    const r = apply(s, { type: { roll: 'roll', buy: 'decline', manage: 'end' }[s.phase], p });
    for (const e of r.events) {
      if (e.t === 'land') hits[e.i]++;
      if (e.t === 'turn') turns++;
    }
    s = r.state;
  }
  hits.forEach((n, i) => assert.ok(Math.abs((n / turns) * 100 - ODDS[i]) < 0.6, SPACES[i].name));
});
test('cards that send you to an airport or a company raise the rent there', () => {
  const near = k => CARDS.surprise.findIndex(c => c.near === k),
    s = plain(2);
  deed(s, 15, 1);
  let r = draw(s, 'surprise', near('airport'));
  eq(r.events.find(e => e.t === 'pay').n, 50);
  deed(s, 12, 1);
  r = draw(s, 'surprise', near('company'));
  const again = r.events.find(e => e.rent).d;
  eq(r.events.find(e => e.t === 'pay').n, 10 * (again[0] + again[1]));
});
test('a free pass is out of its deck while somebody keeps it', () => {
  const k = CARDS.treasure.findIndex(c => c.pass),
    kept = draw(plain(2), 'treasure', k).state;
  assert.deepEqual(kept.kept, ['treasure']);
  const next = plain(2);
  next.kept = ['treasure'];
  next.decks.treasure = [];
  const r = land(next, 2).state;
  eq(r.decks.treasure.length, 14);
  assert.ok(!r.decks.treasure.includes(k));
});
