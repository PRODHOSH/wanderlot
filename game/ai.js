import { SPACES } from './data.js';
import {
  owns,
  group,
  hasSet,
  canBuild,
  canSell,
  canPawn,
  buildCost,
  redeemCost,
  tradeOk,
  rentFor,
} from './engine.js';
export function value(s, p, i) {
  const sp = SPACES[i];
  let v = sp.price * (s.deeds[i]?.pawned ? 0.6 : 1);
  if (sp.kind === 'city') {
    const mine = group(sp.district).filter(j => j !== i && s.deeds[j]?.owner === p).length;
    v *= mine === group(sp.district).length - 1 ? 2.1 : mine ? 1.3 : 1;
  }
  if (sp.kind === 'airport')
    v *= 1 + 0.2 * owns(s, p).filter(j => j !== i && SPACES[j].kind === 'airport').length;
  return v;
}
function deal(s, p) {
  if (s.traded || Math.random() > 0.4) return null;
  for (const i of SPACES.map(x => x.i)) {
    const o = s.deeds[i]?.owner;
    if (o == null || o === p || SPACES[i].kind !== 'city') continue;
    if (
      group(SPACES[i].district).filter(j => s.deeds[j]?.owner === p).length !==
      group(SPACES[i].district).length - 1
    )
      continue;
    const spare = owns(s, p)
      .filter(
        j =>
          SPACES[j].district !== SPACES[i].district &&
          !(SPACES[j].district && hasSet(s, p, SPACES[j].district)),
      )
      .sort((a, b) => value(s, o, b) / value(s, p, b) - value(s, o, a) / value(s, p, a));
    const give = spare.slice(0, 1),
      want = value(s, o, i) * 1.15 - give.reduce((a, j) => a + value(s, o, j), 0);
    const cash = Math.max(0, Math.ceil(want / 10) * 10);
    if (cash > s.players[p].cash - 80) continue;
    const t = { to: o, give, get: [i], giveCash: cash, getCash: 0 };
    if (tradeOk(s, p, t)) return { type: 'offer', p, ...t };
  }
  return null;
}
export function choose(s, p) {
  const me = s.players[p],
    A = (type, x) => ({ type, p, ...x });
  if (s.trade) {
    const t = s.trade,
      sum = l => l.reduce((a, i) => a + value(s, p, i), 0);
    const danger =
      t.get.length &&
      t.get.some(
        i =>
          SPACES[i].district &&
          group(SPACES[i].district).every(j => j === i || s.deeds[j]?.owner === t.from || t.get.includes(j)),
      );
    return A('answer', {
      yes:
        sum(t.give) + t.giveCash + t.givePass * 45 >=
        (sum(t.get) + t.getCash + t.getPass * 45) * (danger ? 1.3 : 1.04),
    });
  }
  if (s.phase === 'auction') {
    const min = s.auction.bid + 10,
      v = Math.min(value(s, p, s.auction.i) * 1.05, me.cash - 60);
    if (min > v) return A('pass');
    return A('bid', { n: Math.floor(Math.min(v, min + (v - min > 80 ? 30 : 0))) });
  }
  if (s.phase === 'debt') {
    if (me.cash >= s.debt.n) return A('settle');
    const pawn = owns(s, p)
      .filter(i => canPawn(s, p, i))
      .sort((a, b) => value(s, p, a) - value(s, p, b))[0];
    if (pawn != null) return A('pawn', { i: pawn });
    const sell = owns(s, p).find(i => canSell(s, p, i));
    if (sell != null) return A('sell', { i: sell });
    return A('bankrupt');
  }
  if (s.phase === 'buy')
    return me.cash - SPACES[me.pos].price >= (value(s, p, me.pos) > SPACES[me.pos].price * 1.25 ? 0 : 70)
      ? A('buy')
      : A('decline');
  if (s.phase === 'roll' && me.jail) {
    if (me.passes) return A('leave', { pass: true });
    if (s.round < 12 && me.cash > 300) return A('leave');
    return A('roll');
  }
  if (s.phase === 'roll' || s.phase === 'order') return A('roll');
  const risk = Math.max(
    120,
    ...Object.keys(s.deeds)
      .map(Number)
      .filter(i => s.deeds[i].owner !== p)
      .map(i => rentFor(s, i) * 0.55),
  );
  const up = owns(s, p)
    .filter(i => canBuild(s, p, i) && me.cash - buildCost(i) > risk)
    .sort((a, b) => s.deeds[a].level - s.deeds[b].level || SPACES[b].price - SPACES[a].price)[0];
  if (up != null) return A('build', { i: up });
  const red = owns(s, p).find(i => s.deeds[i].pawned && me.cash - redeemCost(i) > risk + 120);
  if (red != null) return A('redeem', { i: red });
  return deal(s, p) || A('end');
}
