import test from 'node:test';
import assert from 'node:assert/strict';
import { Dice, loadPhysics } from '../src/dice.js';
import { SPACES } from '../game/data.js';
// The throw is only a picture of a result the engine already chose, so it must always settle cleanly.
test('dice thrown from anywhere on the board, at any strength, settle flat inside the plaza', async () => {
  await loadPhysics();
  const dice = Object.create(Dice.prototype);
  for (let i = 0; i < SPACES.length; i += 2)
    for (const power of [0, 0.5, 1]) {
      const a = (i / SPACES.length) * Math.PI * 2,
        from = { x: Math.sin(a) * 15, y: 2.7, z: Math.cos(a) * 15 },
        sim = dice.simulate(from, power);
      assert.ok(sim, `no clean throw from ${i} at ${power}`);
      assert.ok(sim.rec.length < 330, 'too long');
      for (const { p } of sim.rec.at(-1)) assert.ok(Math.hypot(p[0], p[2]) < 3.05);
      const [d, e] = sim.rec.at(-1);
      assert.ok(Math.hypot(d.p[0] - e.p[0], d.p[2] - e.p[2]) > 0.9, 'dice overlap');
    }
});
