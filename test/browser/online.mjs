// Two real browsers in one online room, using only what a player can click.
import assert from 'node:assert/strict';
import { launch, open, OUT } from './lib.mjs';
const tag = process.argv[2] || 'dev',
  b = await launch(),
  { p: A, errs: ea } = await open(b);
// New visitors get a random character, and the guest is going to want the yeti
await A.evaluate(() => {
  localStorage.wlLook = JSON.stringify({ ...JSON.parse(localStorage.wlLook), token: 'fox' });
});
await A.click('[data-do=host]');
await A.waitForSelector('[data-do=copy]', { timeout: 15000 }).catch(async () => {
  throw new Error('No room opened. The page says: ' + (await A.innerText('#ui')) + ea.join());
});
const code = (await A.innerText('.lobby h2')).replace('Room ', '');
const { p: B, errs: eb } = await open(b, {}, '?room=' + code);
const spy = () => {
  window.sockets = [];
  const Real = WebSocket;
  window.WebSocket = class extends Real {
    constructor(url) {
      super(url);
      window.sockets.push(this);
    }
  };
};
await B.evaluate(spy);
await B.fill('[name=name]', 'Asha');
await B.click('.join .main');
await A.waitForSelector('.seats li:nth-child(2):not(.empty)');

// Typing a name survives someone else changing the lobby
await A.fill('input[data-seat="0"]', 'Mar');
await B.click('.face3:not(:disabled)');
await B.click('[data-t=yeti]');
await A.waitForFunction(() =>
  document.querySelector('.seats li:nth-child(2) button').ariaLabel.includes('Yeti'),
);
// Clothes travel too, and the studio stays open while they do
await B.click('.tabs [data-v="3"]');
await B.click('.closet [data-v="5"]');
await A.waitForFunction(() => !window.__wl || __wl.G.seats[1].wear[3] === 5);
await B.click('[data-do=dressed]');
assert.equal(await A.inputValue('input[data-seat="0"]'), 'Mar');
await A.press('input[data-seat="0"]', 'Tab');
await B.waitForFunction(() => document.querySelector('.seats').innerText.includes('Mar'));
await A.click('[data-do=add][data-kind=bot]');
await A.click('[data-do=setup]');
await B.click('[data-do=setup]');
await A.click('[data-rule=vacation]');
await B.waitForFunction(() => !document.querySelector('[data-rule=vacation]').checked);
await A.screenshot({ path: `${OUT}/on-lobby.png` });
await A.click('.panel [data-do=setup]');
await A.click('[data-do=start]');
const fast = p =>
  p.evaluate(() => {
    if (!window.__wl) return;
    __wl.G.rush = 6;
  });
await Promise.all([A, B].map(p => p.waitForSelector('.rail li')));
await Promise.all([A, B].map(fast));

const click = p =>
    p.evaluate(() => {
      const find = q => [...document.querySelectorAll(q)].find(x => !x.disabled && x.offsetParent);
      const x = ['.modal [data-do=buy]', '.modal [data-do=pass]', '.modal [data-do=no]', '.dock .main']
        .map(find)
        .find(Boolean);
      x?.click();
      return x ? 1 : 0;
    }),
  round = p => p.evaluate(() => +document.querySelector('.facts dd')?.textContent || 0),
  play = async (pages, ms) => {
    const n = pages.map(() => 0);
    for (const t = Date.now(); Date.now() - t < ms; await pages[0].waitForTimeout(150))
      for (const [i, p] of pages.entries()) n[i] += await click(p);
    return n;
  },
  cash = p =>
    p.evaluate(() =>
      [...document.querySelectorAll('.rail li')].map(x => x.innerText.match(/\$[\d,]+/)?.[0]).join(' '),
    );
const same = async () => {
  for (let k = 0; k < 40; k++) {
    if ((await cash(A)) === (await cash(B))) return true;
    await A.waitForTimeout(300);
  }
  return false;
};
console.log(tag, 'clicks', await play([A, B], 12000), 'round', await round(A));
assert.ok(await same(), 'both screens must show the same money');

// Cut the line without closing the page: it must notice, reconnect and carry on
await B.evaluate(() => window.sockets.at(-1).close());
await B.waitForSelector('.offline', { timeout: 3000 });
await B.waitForSelector('.offline', { state: 'detached', timeout: 9000 });
assert.ok(await same(), 'the game must match again after reconnecting');
console.log(tag, 'reconnected by itself');
await B.reload();
await B.waitForSelector('.rail li', { timeout: 9000 });
await fast(B);
console.log(tag, 'refresh went straight back into the game');

const store = A.context(),
  before = await round(B);
await A.close();
await B.waitForFunction(() => document.body.innerText.includes('lost connection'), null, { timeout: 5000 });
const gone = Date.now();
// At normal speed a round takes most of a minute, and the server waits a little before it covers for the host
while ((await round(B)) <= before && Date.now() - gone < 110000) await play([B], 1000);
console.log(tag, 'host gone, game moved from round', before, 'to', await round(B));
assert.ok((await round(B)) > before, 'a bot must keep the game going without the host');
const C = await store.newPage();
C.on('pageerror', e => ea.push(e.message));
await C.goto(B.url().split('?')[0]);
await C.click('[data-do=rejoin]');
await C.waitForSelector('.rail li');
await C.waitForTimeout(1500);
console.log(
  tag,
  'host came back:',
  await C.innerText('.rail li:has-text("You")').then(t => t.replace(/\s+/g, ' ')),
);
await C.screenshot({ path: `${OUT}/on-back.png` });
assert.deepEqual([ea, eb], [[], []]);
console.log(tag, 'pass');
await b.close();
