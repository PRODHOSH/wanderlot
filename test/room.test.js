import assert from 'node:assert/strict';
import test from 'node:test';
import { actor } from '../game/engine.js';
import { cleanName } from '../game/lobby.js';
import { Room, TIMING } from '../game/room.js';

let seed = 1;
const tools = { seed: () => (seed = (seed * 48271) % 2147483647) };
const drain = room => room.outbox.splice(0);
const to = (room, key, t) => drain(room).filter(o => o.key === key && (!t || o.message.t === t));
function open(...guests) {
  const room = Room.create('ABCDEF', 'host', 'Asha', 0, tools);
  room.join('host', 'Asha', 0);
  for (const g of guests) assert.equal(room.join(g, g.slice(0, 5), 0), null);
  drain(room);
  return room;
}
function playing(...guests) {
  const room = open(...guests);
  if (!guests.length) room.receive('host', { t: 'bot' }, 0);
  room.receive('host', { t: 'start' }, 0);
  drain(room);
  return room;
}
const roll = (room, key, now = 0) =>
  room.receive(key, { t: 'act', n: room.data.game.n, a: { type: 'roll' } }, now);

test('names are cleaned and kept unique', () => {
  assert.equal(cleanName('<b>Asha\u202e\u0000</b>'), 'bAsha/b');
  assert.equal(cleanName({ toString: () => 'x' }), 'Player');
  assert.equal(cleanName('   '), 'Player');
  assert.ok(cleanName('😀'.repeat(20)).isWellFormed());
  const room = open('g1', 'g2');
  room.receive('g1', { t: 'look', name: 'asha' }, 0);
  assert.equal(room.data.seats[1].name, 'asha 2');
});

test('only the host changes the lobby', () => {
  const room = open('guest');
  for (const m of [
    { t: 'bot' },
    { t: 'cash', cash: 3000 },
    { t: 'rule', rule: 'auction', on: false },
    { t: 'drop', seat: 0 },
    { t: 'start' },
    { t: 'look', seat: 0, name: 'Hacked' },
  ])
    room.receive('guest', m, 0);
  assert.equal(room.data.seats.length, 2);
  assert.equal(room.data.seats[0].name, 'Asha');
  assert.equal(room.data.opts.cash, 1500);
  assert.equal(room.data.opts.rules.auction, true);
  assert.equal(room.data.game, null);
  room.receive('host', { t: 'cash', cash: 999999 }, 0);
  room.receive('host', { t: 'rule', rule: '__proto__', on: true }, 0);
  room.receive('host', { t: 'look', seat: 1, name: 'Renamed' }, 0);
  assert.equal(room.data.opts.cash, 1500);
  assert.equal(room.data.seats[1].name, 'guest');
  room.receive('host', { t: 'cash', cash: 3000 }, 0);
  assert.equal(room.data.opts.cash, 3000);
});

test('everyone picks their own character, and nobody can take a used one', () => {
  const room = open('guest');
  room.receive('guest', { t: 'look', seat: 1, token: 'yeti' }, 0);
  assert.equal(room.data.seats[1].token, 'yeti');
  room.receive('host', { t: 'look', seat: 0, token: 'yeti' }, 0);
  assert.notEqual(room.data.seats[0].token, 'yeti');
  room.receive('host', { t: 'bot' }, 0);
  room.receive('host', { t: 'look', seat: 2, name: 'Robo' }, 0);
  assert.equal(room.data.seats[2].name, 'Robo');
});

test('nothing secret is ever sent', () => {
  const room = open('guest-key');
  room.receive('host', { t: 'bot' }, 0);
  room.receive('host', { t: 'start' }, 0);
  roll(room, 'host');
  room.leave('guest-key', 5);
  const sent = JSON.stringify(room.outbox.map(o => o.message));
  assert.ok(!sent.includes('guest-key'));
  assert.ok(!sent.includes('"key"'));
  for (const { message } of room.outbox)
    if (message.state) {
      assert.equal(message.state.seed, 0);
      assert.deepEqual(message.state.decks, { surprise: [], treasure: [] });
    }
});

test('a player cannot move for someone else or on an old board', () => {
  const room = playing('guest');
  roll(room, 'guest');
  assert.equal(room.data.game.n, 0);
  assert.equal(to(room, 'guest', 'err').length, 1);
  room.receive('guest', { t: 'act', n: 0, a: { type: 'roll', p: 0 } }, 0);
  assert.equal(room.data.game.n, 0);
  drain(room);
  room.receive('host', { t: 'act', n: 7, a: { type: 'roll' } }, 0);
  assert.equal(room.data.game.n, 0);
  assert.equal(to(room, 'host', 'game').length, 1);
  roll(room, 'host');
  assert.equal(room.data.game.n, 1);
});

test('junk moves never change or break the game', () => {
  const room = playing('guest');
  const junk = [null, 1, 'x', [], {}, { type: '__proto__' }, { type: 'constructor' }];
  for (const i of ['__proto__', '1', -1, 1.5, 99, null, {}, []])
    for (const type of ['build', 'sell', 'pawn', 'redeem']) junk.push({ type, i });
  for (const id of ['1', '0', 'map', '__proto__', null, -1, 1.5])
    junk.push({ type: 'offer', to: id, give: [], get: [1], giveCash: 0, getCash: 0 });
  room.data.game.phase = 'roll';
  const start = JSON.stringify(room.data.game);
  for (const a of junk) room.receive('host', { t: 'act', n: 0, a }, 0);
  for (const m of [{}, { t: 5 }, { t: 'seen', n: 'x' }, { t: 'act' }, { t: '__proto__' }])
    room.receive('host', m, 0);
  assert.equal(JSON.stringify(room.data.game), start);
});

test('dice cannot be predicted from an earlier seed', () => {
  const room = playing('guest'),
    seeds = new Set();
  for (let k = 0; k < 6; k++) {
    seeds.add(room.data.game.seed);
    const key = room.data.seats[actor(room.data.game)].key;
    const { phase } = room.data.game;
    const type = { order: 'roll', roll: 'roll', buy: 'buy', manage: 'end' }[phase];
    room.receive(key, { t: 'act', n: room.data.game.n, a: { type } }, 0);
  }
  assert.equal(seeds.size, 6);
});

test('the lobby passes to a friend when the host disappears, and the host can return', () => {
  const room = open('guest');
  room.leave('host', 1000);
  assert.equal(room.data.seats[1].host, true);
  assert.equal(room.data.seats.length, 2);
  room.join('host', 'Asha', 2000);
  assert.equal(room.data.seats.length, 2);
  room.leave('host', 3000);
  assert.equal(room.nextDue(), 3000 + TIMING.lobbyGrace);
  assert.equal(room.tick(3000 + TIMING.lobbyGrace), true);
  assert.deepEqual(
    room.data.seats.map(s => s.key),
    ['guest'],
  );
});

test('the game carries on without the host, and gives their seat back', () => {
  const room = playing('guest');
  room.leave('host', 1000);
  assert.equal(room.data.game.players[0].bot, false);
  room.tick(1000 + TIMING.gameGrace);
  assert.equal(room.data.game.players[0].bot, true);
  room.receive('guest', { t: 'seen', n: 0 }, 30000);
  assert.equal(room.data.game.n, 1, 'the bot played for the host');
  drain(room);
  assert.equal(room.join('host', 'Asha', 40000), null);
  assert.equal(room.data.game.players[0].bot, false);
  assert.equal(to(room, 'host', 'game').at(-1).message.seat, 0);
  assert.equal(room.join('stranger', 'X', 40000), 'started');
});

test('bots wait for every screen, but not forever', () => {
  const room = open('guest');
  room.receive('host', { t: 'bot' }, 0);
  room.receive('host', { t: 'start' }, 0);
  roll(room, 'host');
  roll(room, 'guest', 10);
  assert.equal(room.data.game.n, 2);
  room.receive('host', { t: 'seen', n: 2 }, 20);
  assert.equal(room.data.game.n, 2);
  assert.equal(room.nextDue(), 10 + TIMING.botWait);
  room.tick(10 + TIMING.botWait);
  assert.equal(room.data.game.n, 3);
});

test('a player who goes quiet is covered, and takes over again', () => {
  const room = playing('guest');
  room.tick(TIMING.away);
  assert.equal(room.data.game.players[0].bot, true);
  room.receive('host', { t: 'back' }, TIMING.away + 1);
  assert.equal(room.data.game.players[0].bot, false);
});

test('an empty room stops playing, sleeps, and is deleted later', () => {
  const room = playing();
  room.leave('host', 1000);
  const { n } = room.data.game;
  assert.equal(room.nextDue(), 1000 + TIMING.empty);
  assert.equal(room.tick(60000), true);
  assert.equal(room.data.game.n, n);
  assert.equal(room.tick(1000 + TIMING.empty), false);
});

test('rooms hold six people, and a friend replaces a bot', () => {
  const room = open('a', 'b', 'c');
  for (let k = 0; k < 5; k++) room.receive('host', { t: 'bot' }, 0);
  assert.equal(room.data.seats.length, 6);
  assert.equal(room.join('d', 'd', 0), null);
  assert.equal(room.join('e', 'e', 0), null);
  assert.equal(room.join('f', 'f', 0), 'full');
  const colours = new Set(room.data.seats.map(s => s.color)),
    tokens = new Set(room.data.seats.map(s => s.token));
  assert.deepEqual([colours.size, tokens.size], [6, 6]);
});

test('whole online games finish, saved and reloaded after every move', () => {
  let moves = 0;
  const games = 12;
  for (let g = 0; g < games; g++) {
    let room = open('guest');
    room.receive('host', { t: 'bot' }, 0);
    room.receive('host', { t: 'cash', cash: 500 }, 0);
    room.receive('host', { t: 'start' }, 0);
    room.data.game.limit = 60;
    room.leave('guest', 1, true);
    room.receive('host', { t: 'quit' }, 1);
    room.join('host', 'Asha', 2);
    room.data.game.players[0].bot = true;
    let now = 2;
    for (; room.playing; moves++) {
      room = new Room(JSON.parse(JSON.stringify(room.data)), tools);
      room.receive('host', { t: 'seen', n: room.data.game.n }, ++now);
      if (moves > 60000) assert.fail('stuck in ' + room.data.game.phase);
    }
    room.receive('host', { t: 'again' }, now);
    assert.equal(room.data.game, null);
    assert.equal(room.data.seats.length, 2);
  }
  console.log(`${games} games, ${Math.round(moves / games)} moves each on average`);
});
