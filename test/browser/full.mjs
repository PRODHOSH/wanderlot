import { launch, open, OUT } from './lib.mjs';
const V = process.argv[2] || 'solid',
  b = await launch(),
  { p, errs } = await open(b);
await p.evaluate(V => {
  const w = __wl;
  w.app.view = V;
  w.app.local();
  w.G.opts.limit = 8;
  w.G.seats[0].kind = 'bot';
  w.G.rush = 20;
  w.app.start();
}, V);
await p.waitForFunction(() => __wl.G.state && __wl.G.view && document.querySelector('.dock'));
const t = Date.now();
let r;
while (Date.now() - t < 45000) {
  r = await p.evaluate(() => {
    const { G } = __wl,
      W = __wl.app.stage,
      s = G.state;
    return {
      phase: s.phase,
      round: s.round,
      n: s.n,
      busy: G.busy,
      sync:
        G.busy ||
        (s.players.every((q, i) => W.tokens[i].pos === q.pos && G.view.players[i].cash === q.cash) &&
          Object.keys(s.deeds).every(i => (W.owners ? !!W.owners[i] : W.sq[i].classList.contains('owned')))),
    };
  });
  if (!r.sync) {
    console.log('DESYNC', r);
    break;
  }
  if (r.phase === 'over' && !r.busy) break;
  await p.waitForTimeout(400);
}
await p.waitForTimeout(800);
await p.screenshot({ path: OUT + '/end-' + V + '.png' });
console.log('FULL', V, JSON.stringify(r), 'secs', ((Date.now() - t) / 1000) | 0, 'errors', errs.slice(0, 5));
await b.close();
