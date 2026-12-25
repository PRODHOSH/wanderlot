import assert from 'node:assert/strict';
import { newGame, apply, actor, owns, stock } from '../game/engine.js';
import { choose } from '../game/ai.js';
import { N, HOUSES, HOTELS, RULES, SPACES } from '../game/data.js';
export const mk = (n, o) =>
  newGame(
    Array.from({ length: n }, (_, i) => ({ name: 'P' + i, token: 'fox', color: '#fff', bot: true })),
    o,
  );
export const plain = (n, r = {}, o = {}) => mk(n, { seed: 1, ...o, rules: { order: false, ...r } });
export function check(s) {
  for (const p of s.players) {
    assert.ok(p.cash >= 0 && Number.isInteger(p.cash), 'cash ' + p.cash);
    assert.ok(Number.isInteger(p.pos) && p.pos >= 0 && p.pos < N && p.jail >= 0 && p.jail <= 3);
    assert.ok(Number.isInteger(p.passes) && p.passes >= 0);
    if (p.out) assert.equal(owns(s, p.id).length, 0);
  }
  for (const i in s.deeds) {
    const d = s.deeds[i];
    assert.ok(d.level >= 0 && d.level <= 5 && !(d.pawned && d.level) && !s.players[d.owner].out);
    if (d.level) assert.equal(SPACES[i].kind, 'city');
  }
  const k = stock(s);
  assert.ok(
    k.houses >= 0 && k.houses <= HOUSES && k.hotels >= 0 && k.hotels <= HOTELS,
    'stock ' + JSON.stringify(k),
  );
  assert.ok(s.pot >= 0 && (s.rules.vacation || !s.pot));
}
// Every dollar is accounted for: the change in all cash must equal what the events say the bank paid or took.
export function ledger(a, b, ev) {
  const sum = s => s.players.reduce((x, p) => x + p.cash, 0);
  if (ev.some(e => e.t === 'out')) return;
  let d = 0;
  for (const e of ev) {
    if (e.t === 'cash') d += e.d;
    if (e.t === 'pay' && e.to == null) d -= e.n;
    if (['buy', 'build', 'redeem'].includes(e.t)) d -= e.n;
    if (['sell', 'pawn'].includes(e.t)) d += e.n;
  }
  assert.equal(sum(b) - sum(a), d, JSON.stringify(ev));
}
export function simulate(from, count) {
  const R = Object.keys(RULES),
    rounds = [];
  let steps = 0;
  for (let g = from; g < from + count; g++) {
    const rules = Object.fromEntries(R.map((k, j) => [k, !!((g >> j) & 1)]));
    let s = mk(2 + (g % 5), { seed: g * 7919 + 3, rules, limit: 60, cash: [500, 1000, 1500, 3000][g % 4] }),
      k = 0;
    while (s.phase !== 'over' && k++ < 20000) {
      const r = apply(s, choose(s, actor(s)));
      check(r.state);
      ledger(s, r.state, r.events);
      s = r.state;
      steps++;
    }
    assert.equal(s.phase, 'over', 'game ' + g);
    rounds.push(s.round);
  }
  rounds.sort((a, b) => a - b);
  console.log(`games ${count}, actions ${steps}, median round ${rounds[count >> 1]}`);
}
// Random legal and illegal actions from a hostile player: nothing may corrupt the game.
export function fuzz(from, count) {
  const T = [
      'roll',
      'leave',
      'buy',
      'decline',
      'bid',
      'pass',
      'build',
      'sell',
      'pawn',
      'redeem',
      'settle',
      'bankrupt',
      'offer',
      'answer',
      'end',
      'junk',
    ],
    r = n => (Math.random() * n) | 0;
  let ok = 0,
    no = 0;
  for (let g = from; g < from + count; g++) {
    let s = mk(2 + (g % 5), {
      seed: g + 11,
      rules: { even: !!(g & 1), mortgage: !!(g & 2), prison: !!(g & 4) },
    });
    for (let k = 0; k < 900 && s.phase !== 'over'; k++) {
      const p = actor(s),
        a = r(3)
          ? {
              type: T[r(T.length)],
              p: r(9) ? p : r(7) - 1,
              i: r(N),
              n: r(5) ? r(400) : NaN,
              pass: !!r(2),
              yes: !!r(2),
              to: r(6),
              give: owns(s, p).slice(0, r(3)),
              get: [r(N)].slice(0, r(2)),
              giveCash: r(200) - 20,
              getCash: r(200) - 20,
              givePass: r(3) - 1,
              getPass: r(2),
            }
          : choose(s, p),
        b = JSON.stringify(s);
      try {
        const q = apply(s, a);
        ledger(s, q.state, q.events);
        s = q.state;
        check(s);
        ok++;
      } catch (e) {
        if (e.code === 'ERR_ASSERTION' || e instanceof TypeError) throw e;
        no++;
        assert.equal(JSON.stringify(s), b);
      }
    }
  }
  console.log(`accepted ${ok}, refused ${no}`);
}
