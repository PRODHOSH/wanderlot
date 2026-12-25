import { launch, open, OUT } from './lib.mjs';
const b = await launch(),
  { p, errs } = await open(b, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
await p.waitForTimeout(2500);
await p.screenshot({ path: OUT + '/ph1.png' });
await p.click('[data-do=local]');
await p.click('[data-do=start]');
await p.waitForFunction(() => __wl.G.state && document.querySelector('.dock'));
await p.waitForTimeout(3000);
await p.screenshot({ path: OUT + '/ph2.png' });
await p.evaluate(() => {
  const w = __wl,
    s = w.G.state;
  s.phase = 'buy';
  s.players[0].pos = 24;
  w.G.view = structuredClone(s);
  w.world.tokens[0].pos = 24;
  w.world.shuffle(true);
  w.world.close(24);
  w.ui.refresh();
});
await p.waitForTimeout(2500);
await p.screenshot({ path: OUT + '/ph3.png' });
const m = await p.evaluate(() => ({
  overflow: document.documentElement.scrollWidth > innerWidth,
  small: [...document.querySelectorAll('#ui button:not(.sq)')]
    .filter(x => x.offsetParent && (x.offsetHeight < 44 || x.offsetWidth < 44))
    .map(x => x.dataset.do),
}));
console.log('PHONE', JSON.stringify(m), 'errors', errs);
await b.close();
