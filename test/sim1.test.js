import test from 'node:test';
import { simulate, fuzz } from './helpers.mjs';
test('256 bot games across every rule combination, part 1', () => simulate(0, 64));
test('hostile random play, part 1', () => fuzz(100, 60));
