import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { AXES, Dice, PLACES, frames } from '../src/dice.js';
const THROWS = JSON.parse(readFileSync(new URL('../src/throws.json', import.meta.url), 'utf8'));
// Every recorded throw is only a picture of a result the engine already chose, so each one must end cleanly.
for (const [place, { room, n }] of Object.entries(PLACES))
  test(`every recorded throw (${place}) stays in its space and ends flat, still and apart`, () => {
    assert.equal(THROWS[place].length, n);
    for (const r of THROWS[place]) {
      const f = frames(r),
        last = f.at(-1),
        [a, b] = [last.slice(0, 7), last.slice(7)];
      assert.ok(r.end < 190, 'too long');
      assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.9, 'dice overlap');
      [a, b].forEach((d, i) => {
        assert.ok(Math.abs(d[1] - 0.5) < 0.03, 'not lying on the board');
        const q = new THREE.Quaternion().fromArray(d, 3).normalize();
        assert.ok(new THREE.Vector3(...AXES[r.up[i]]).applyQuaternion(q).y > 0.99, 'not flat');
        if (!room) return assert.ok(Math.hypot(d[0], d[2]) < 3.05, 'left the plaza');
        assert.ok(Math.abs(d[0]) < room.w && Math.abs(d[2]) < room.d, 'left the board');
        for (const [x, z, rad] of room.posts)
          assert.ok(Math.hypot(d[0] - x, d[2] - z) > rad + 0.4, 'landed on the piece');
      });
      for (const row of f) for (const y of [row[1], row[8]]) assert.ok(y > 0.35, 'sank into the board');
    }
  });
test('the throw that suits the crowd is chosen', () => {
  const dice = Object.assign(Object.create(Dice.prototype), { sets: THROWS });
  for (const x of [-1, 0, 1, 2.4]) {
    const r = dice.choose('side', 0.5, [[x, 0.9, 0.5]]),
      last = frames(r).at(-1);
    for (const i of [0, 7])
      assert.ok(Math.hypot(last[i] - x, last[i + 2] - 0.9) > 0.75, `lands on a piece at ${x}`);
  }
});
