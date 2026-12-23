import { launch, open, OUT } from '../test/browser/lib.mjs';
// Watches the big moments in one view: going to prison, a fourth house becoming a hotel, buying, a trade offer, winning
const v = process.argv[2] || 'solid',
  b = await launch(),
  { p, errs } = await open(b, { viewport: { width: 1440, height: 810 } });
const shot = n => p.screenshot({ path: `${OUT}/m-${v}-${n}.jpg`, type: 'jpeg', quality: 80 });
await p.evaluate(v => {
  const w = __wl;
  w.G.opts.rules.order = false;
  w.app.local();
  w.app.view = v;
  w.app.start();
}, v);
await p.waitForTimeout(500);
await p.evaluate(() => {
  const G = __wl.G;
  G.queue = [];
  G.busy = false;
  G.state.players.forEach(q => (q.bot = false));
  G.mine = new Set([0]);
  const s = G.state;
  for (const i of [1, 3]) s.deeds[i] = { owner: 0, level: 4, pawned: false };
  s.deeds[6] = { owner: 1, level: 0, pawned: false };
  s.phase = 'manage';
  s.players[0].pos = 30;
  G.view = structuredClone(s);
  __wl.app.setView(__wl.app.view);
});
await p.waitForTimeout(500);
const st = f => p.evaluate(`(async () => { const st = __wl.app.stage; ${f} })()`);
const jail = st(`await st.drift(0, 10); await st.lock(0);`);
await p.waitForTimeout(v === 'solid' ? 2550 : 850);
await shot('jail1');
await jail;
await p.waitForTimeout(300);
await shot('jail2');
const h = p.evaluate(() => {
  __wl.app.stage.close(1);
  return __wl.app.act({ type: 'build', p: 0, i: 1 });
});
await p.waitForTimeout(1500);
await shot('hotel1');
await p.waitForTimeout(1300);
await shot('hotel2');
await h;
await p.evaluate(() => __wl.ui.sold(1, 6, 100));
await p.waitForTimeout(350);
await shot('sold');
await p.evaluate(() => {
  const G = __wl.G,
    s = G.state;
  G.busy = false;
  G.queue = [];
  s.phase = 'manage';
  s.cur = 1;
  s.trade = { from: 1, to: 0, give: [6], get: [], giveCash: 0, getCash: 150 };
  G.view = structuredClone(s);
  __wl.ui.refresh();
});
await p.waitForTimeout(400);
await shot('offer');
const clip = await p.evaluate(async () => {
  const n = __wl.world.frames,
    t = performance.now();
  await new Promise(r => setTimeout(r, 2000));
  return Math.round(((__wl.world.frames - n) / (performance.now() - t)) * 1000);
});
console.log(v, 'fps', clip, 'errors', errs);
await b.close();
