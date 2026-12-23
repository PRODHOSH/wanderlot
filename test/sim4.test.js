import test from 'node:test';
import { simulate, fuzz } from './helpers.mjs';
test('256 bot games across every rule combination, part 4', () => simulate(192, 64));
test('hostile random play, part 4', () => fuzz(400, 60));
