import { mk } from '../test/helpers.mjs';
import { apply, actor } from '../game/engine.js';
import { choose } from '../game/ai.js';
const L = [];
let open = 0;
for (let g = 0; g < 60; g++) {
  let s = mk(2 + (g % 4), { seed: g * 77 + 1 }),
    k = 0;
  while (s.phase !== 'over' && s.round < 400 && k++ < 40000) s = apply(s, choose(s, actor(s))).state;
  s.phase === 'over' ? L.push(s.round) : open++;
}
L.sort((a, b) => a - b);
console.log(
  'finished',
  L.length,
  'open at 400',
  open,
  'median',
  L[L.length >> 1],
  'p90',
  L[(L.length * 0.9) | 0],
);
