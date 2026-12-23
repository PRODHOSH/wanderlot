import test from 'node:test';
import { simulate, fuzz } from './helpers.mjs';
test('256 bot games across every rule combination, part 2', () => simulate(64, 64));
test('hostile random play, part 2', () => fuzz(200, 60));
