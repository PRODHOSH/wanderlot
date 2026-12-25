// Measures how often each space is landed on and writes game/odds.js, which the space cards show.
// Every throw goes through the real engine, so doubles, prison and both decks are included.
// Run after changing the board, the cards or the prison rules: node tools/odds.mjs
import { writeFileSync } from 'node:fs';
import { actor, apply, newGame } from '../game/engine.js';
import { DISTRICTS, N, RENT_MULT, SPACES } from '../game/data.js';

const TURNS = Number(process.argv[2]) || 600_000,
  hits = Array(N).fill(0),
  seat = name => ({ name, token: 'snail', color: '#fff', bot: true });
let s = newGame([seat('A'), seat('B')], { seed: 20261225, rules: { order: false, auction: false } }),
  turns = 0;
while (turns < TURNS) {
  const p = actor(s),
    type = { roll: 'roll', buy: 'decline', manage: 'end' }[s.phase];
  s.players[p].cash = 100_000;
  const r = apply(s, { type, p });
  for (const e of r.events) {
    if (e.t === 'land') hits[e.i]++;
    if (e.t === 'turn') turns++;
  }
  s = r.state;
}
const odds = hits.map(n => +((n / turns) * 100).toFixed(1));
if (!process.argv.includes('--dry'))
  writeFileSync(
    new URL('../game/odds.js', import.meta.url),
    `// Written by tools/odds.mjs. Chance, in percent, that one player lands on each space in one turn.\nexport const ODDS = [\n  ${odds.join(', ')},\n];\n`,
  );
console.log(
  [...SPACES]
    .sort((a, b) => odds[b.i] - odds[a.i])
    .slice(0, 8)
    .map(x => `${x.name} ${odds[x.i]}%`)
    .join(', '),
);
// Rival turns until a full country has paid for itself, at each level
for (const d in DISTRICTS) {
  const g = SPACES.filter(x => x.district === d);
  const back = [1, 2, 3, 4, 5].map(l => {
    const cost = g.reduce((a, x) => a + x.price + l * DISTRICTS[d].build, 0),
      income = g.reduce((a, x) => a + (x.price * RENT_MULT[l] * odds[x.i]) / 100, 0);
    return Math.round(cost / income);
  });
  console.log(d.padEnd(8), 'turns to pay back, 1 house to hotel:', back.join(' '));
}
