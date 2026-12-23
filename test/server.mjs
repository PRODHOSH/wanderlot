// Attacks the built Worker on Cloudflare's local runtime. Run with: npm run test:server
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';

const PORT = 5394,
  SITE = `http://localhost:${PORT}`,
  key = () => crypto.randomUUID(),
  sleep = ms => new Promise(r => setTimeout(r, ms));
const STATE_DIR = mkdtempSync(path(tmpdir(), 'wanderlot-'));
const LOG = path(STATE_DIR, 'server.log');
let server;

async function start() {
  const log = openSync(LOG, 'w');
  server = spawn('npx', ['vite', 'preview', '--port', PORT, '--strictPort', '--bypass-lock'], {
    detached: true,
    stdio: ['ignore', log, log],
    env: { ...process.env, STATE_DIR },
  });
  for (let k = 0; k < 80; k++) {
    if (
      await fetch(SITE).then(
        r => r.ok,
        () => false,
      )
    )
      return;
    await sleep(250);
  }
  await stop();
  throw new Error(`The preview server did not start:\n${readFileSync(LOG, 'utf8').slice(-1500)}`);
}
async function stop() {
  if (server.exitCode !== null) return;
  const ended = once(server, 'exit');
  process.kill(-server.pid, 'SIGKILL');
  await ended;
}

const create = (body, headers = {}, method = 'POST') =>
  fetch(`${SITE}/api/rooms`, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: SITE, ...headers },
    ...(method === 'GET' ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });

function socket(code, origin = SITE) {
  const ws = new WebSocket(`${SITE.replace('http', 'ws')}/api/rooms/${code}/socket`, {
      headers: { Origin: origin },
    }),
    inbox = [],
    waiting = [];
  ws.onmessage = e => {
    const m = e.data === 'pong' ? { t: 'pong' } : JSON.parse(e.data),
      k = waiting.findIndex(w => w.want(m));
    if (k < 0) inbox.push(m);
    else waiting.splice(k, 1)[0].give(m);
  };
  ws.onerror = () => {};
  const closed = new Promise(r => (ws.onclose = e => r(e.code)));
  return {
    closed,
    opened: new Promise(r => {
      ws.onopen = () => r(true);
      closed.then(() => r(false));
    }),
    raw: x => ws.send(x),
    send: m => ws.send(JSON.stringify(m)),
    close: () => ws.close(),
    inbox,
    next(t, test = () => true) {
      const want = m => m.t === t && test(m),
        k = inbox.findIndex(want);
      if (k >= 0) return Promise.resolve(inbox.splice(k, 1)[0]);
      return new Promise((give, fail) => {
        waiting.push({ want, give });
        setTimeout(() => fail(new Error(`No "${t}" message arrived`)), 8000).unref();
      });
    },
  };
}
async function join(code, id, name) {
  const s = socket(code);
  await s.opened;
  s.send({ t: 'hi', key: id, name });
  return s;
}

const checks = {
  async 'pages carry the security headers'() {
    const h = (await fetch(SITE)).headers;
    assert.match(h.get('content-security-policy') ?? '', /default-src 'none'/);
    assert.equal(h.get('x-content-type-options'), 'nosniff');
  },
  async 'other websites and malformed requests are refused'() {
    const good = { key: key(), name: 'A' };
    assert.equal((await create(good, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await create('{', {})).status, 400);
    assert.equal((await create({ key: 'short' })).status, 400);
    assert.equal((await create({ ...good, name: 'x'.repeat(5000) })).status, 400);
    assert.equal((await create(good, { 'Content-Type': 'text/plain' })).status, 400);
    assert.equal((await create(null, {}, 'GET')).status, 405);
    assert.equal((await fetch(`${SITE}/api/other`)).status, 404);
    assert.equal(await socket('ABCDEF', 'https://evil.example').opened, false);
    assert.equal(await socket('abcdef').opened, false);
  },
  async 'a code that does not exist says so'() {
    const s = socket('ZZZZZZ');
    assert.equal((await s.next('no')).why, 'missing');
    assert.equal(await s.closed, 4000);
  },
  async 'floods, huge messages and strangers are cut off'() {
    const { code } = await (await create({ key: key(), name: 'Host' })).json();
    const big = socket(code);
    await big.opened;
    big.raw('x'.repeat(5000));
    assert.equal(await big.closed, 4002);
    const flood = await join(code, key(), 'Flood');
    await flood.next('lobby');
    for (let k = 0; k < 200; k++) flood.raw('{}');
    assert.equal(await flood.closed, 4002);
    const quiet = socket(code);
    await quiet.opened;
    for (const x of ['junk', '[]', 'null', '5', '{"t":"start"}', '{"t":"act","a":{"type":"roll"}}'])
      quiet.raw(x);
    quiet.raw('ping');
    await quiet.next('pong');
    assert.equal(quiet.inbox.length, 0);
    quiet.send({ t: 'hi', key: 'not-a-key' });
    assert.equal((await quiet.next('no')).why, 'bad-key');
  },
  async 'a game survives a refresh, a second tab and a server crash'() {
    const a = key(),
      b = key(),
      { code } = await (await create({ key: a, name: 'Asha' })).json();
    let host = await join(code, a, 'Asha');
    await host.next('lobby');
    let guest = await join(code, b, 'Ben');
    await guest.next('lobby', m => m.seats.length === 2);
    guest.send({ t: 'start' });
    host.send({ t: 'start' });
    const [g] = await Promise.all([guest.next('game'), host.next('game')]);
    assert.deepEqual([g.seat, g.state.n, g.state.seed], [1, 0, 0]);
    assert.ok(!JSON.stringify(g).includes(a));

    guest.send({ t: 'act', n: 0, a: { type: 'roll', p: 0 } });
    assert.equal((await guest.next('err')).why, 'Not your turn');
    host.send({ t: 'act', n: 0, a: { type: 'roll' } });
    const after = await guest.next('up');
    assert.equal(after.state.n, 1);

    const second = await join(code, a, 'Asha');
    assert.equal(await host.closed, 4001);
    assert.deepEqual((await second.next('game')).state, after.state);

    await stop();
    await start();
    host = await join(code, a, 'Asha');
    assert.deepEqual((await host.next('game')).state, after.state);
    guest = await join(code, b, 'Ben');
    await guest.next('game');
    guest.send({ t: 'act', n: 1, a: { type: 'roll' } });
    assert.equal((await host.next('up', m => m.state.n === 2)).state.n, 2);

    const late = await join(code, key(), 'Late');
    assert.equal((await late.next('no')).why, 'started');
    host.send({ t: 'quit' });
    assert.equal((await guest.next('note', m => m.kind === 'quit')).name, 'Asha');
  },
  async 'one address cannot create rooms without end'() {
    const codes = await Promise.all(
      Array.from({ length: 30 }, () => create({ key: key() }).then(r => r.status)),
    );
    assert.ok(codes.includes(429), String(codes));
  },
};

await start();
let failed = 0;
try {
  for (const [name, check] of Object.entries(checks))
    try {
      await check();
      console.log('pass ', name);
    } catch (e) {
      failed++;
      console.log('FAIL ', name, '\n', e.stack);
    }
} finally {
  await stop();
  rmSync(STATE_DIR, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
