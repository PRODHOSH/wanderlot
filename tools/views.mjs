import { launch, open, OUT } from '../test/browser/lib.mjs';
// Sets up a rich mid-game position and photographs every screen in one view and size
const [view = 'solid', w = 1440, h = 810] = process.argv.slice(2),
  b = await launch(),
  phone = +w < 900;
const { p, errs } = await open(b, {
  viewport: { width: +w, height: +h },
  ...(phone ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}),
});
const shot = n =>
  p.screenshot({ path: `${OUT}/${view}-${phone ? 'ph-' : ''}${n}.jpg`, type: 'jpeg', quality: 82 });
await p.evaluate(v => {
  const w = __wl;
  w.app.local();
  w.app.view = v;
  localStorage.wlView = v;
  const o = w.G.opts;
  o.rules.order = false;
  w.app.start();
}, view);
await p.waitForTimeout(400);
const set = f =>
  p.evaluate(
    `(() => { const G = __wl.G, s = structuredClone(G.state); G.queue = []; G.busy = false; (${f})(s); G.state = s; G.view = structuredClone(s); __wl.app.setView(__wl.app.view); __wl.ui.ask = __wl.ui.look = null; __wl.ui.refresh(); })()`,
  );
await set(
  `s => { const own = (l, o, lv = 0) => l.forEach(i => s.deeds[i] = { owner: o, level: lv, pawned: false }); own([1, 3], 0, 3); own([36, 38], 1, 5); own([11, 12, 14], 2, 0); own([26, 5, 16], 0); own([13, 31], 1); s.deeds[12].level = s.deeds[14].level = s.deeds[11].level = 1; s.players.forEach((q, i) => { q.pos = [24, 10, 33][i] ?? 6; q.cash = [820, 1140, 465][i] ?? 900; }); s.players[1].jail = 1; s.players[1].name = 'Biscuit'; s.phase = 'roll'; s.cur = 0; s.pot = 240; s.round = 6; }`,
);
await p.waitForTimeout(1800);
await shot('1roll');
if (view === 'solid') {
  await p.evaluate(() => __wl.world.overview());
  await p.waitForTimeout(1800);
  await shot('1over');
}
await p.evaluate(() => __wl.ui.inspect(3));
await p.waitForTimeout(500);
await shot('2deed');
await p.evaluate(() => __wl.ui.close());
await set(`s => { s.phase = 'buy'; }`);
await p.waitForTimeout(600);
await shot('3buy');
await set(`s => { s.phase = 'auction'; s.auction = { i: 24, bid: 70, by: 2, in: [0, 2], turn: 0 }; }`);
await p.waitForTimeout(500);
await shot('4auction');
await set(`s => { s.phase = 'manage'; s.auction = null; }`);
await p.evaluate(() => {
  const u = __wl.ui;
  u.do('trade', {});
  u.do('partner', { p: '2' });
});
await p.waitForTimeout(400);
await shot('5trade');
if (phone) {
  await p.evaluate(() => {
    __wl.ui.close();
    __wl.ui.do('drawer', {});
  });
  await p.waitForTimeout(400);
  await shot('6mine');
}
await p.evaluate(() => __wl.ui.close());
await set(`s => { s.phase = 'roll'; s.players.forEach(q => { q.pos = 14; q.jail = 0; }); }`);
await p.waitForTimeout(1600);
await shot('8together');
console.log(
  view,
  w,
  'errors',
  errs,
  'sideways scroll',
  await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
);
await b.close();
