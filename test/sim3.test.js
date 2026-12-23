import test from 'node:test';
import { simulate, fuzz } from './helpers.mjs';
test('256 bot games across every rule combination, part 3', () => simulate(128, 64));
test('hostile random play, part 3', () => fuzz(300, 60));
