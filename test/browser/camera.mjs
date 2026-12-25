// The view may only turn while somebody is really dragging or swiping, whatever happened to the last click.
import { launch, open } from './lib.mjs';
const b = await launch(),
  fails = [];
setTimeout(() => (console.log('CAMERA timed out'), process.exit(1)), 50000);
const start = async o => {
  const q = await open(b, o);
  await q.p.evaluate(() => {
    const { app, G } = __wl;
    app.setView('solid');
    app.local();
    G.opts.rules.order = false;
    app.start();
  });
  await q.p.waitForTimeout(2600);
  q.at = () => q.p.evaluate(() => ({ ...__wl.world.user }));
  q.zero = () => q.p.evaluate(() => Object.assign(__wl.world.user, { az: 0, el: 0, d: 1 }));
  q.wheel = o =>
    q.p.evaluate(o => {
      const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...o });
      if (o.notch) Object.defineProperty(e, 'wheelDeltaY', { value: -Math.sign(o.deltaY) * 120 });
      __wl.world.r.domElement.dispatchEvent(e);
    }, o);
  return q;
};
const check = (name, ok, got) => {
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(got));
  if (!ok) fails.push(name);
};
const still = u => u.az === 0 && u.el === 0 && u.d === 1;
const q = await start({}),
  { p } = q,
  sweep = async () => {
    for (let i = 0; i < 6; i++) await p.mouse.move(500 + i * 30, 300 + i * 12);
  };
await p.mouse.move(500, 300);
await q.zero();
await sweep();
check('moving the cursor does nothing', still(await q.at()), await q.at());
// A press whose release never arrives: the system menu, another window or a lost capture took it
for (const [name, init] of [
  ['right click', { button: 2, buttons: 2 }],
  ['ctrl click', { button: 0, buttons: 1, ctrlKey: true }],
  ['left click', { button: 0, buttons: 1 }],
]) {
  await q.zero();
  await p.evaluate(
    i =>
      __wl.world.r.domElement.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          pointerId: 1,
          pointerType: 'mouse',
          clientX: 500,
          clientY: 300,
          ...i,
        }),
      ),
    init,
  );
  await sweep();
  check(`the cursor is free after a ${name} without a release`, still(await q.at()), await q.at());
}
await q.zero();
await p.mouse.move(500, 300);
await p.mouse.down();
await p.mouse.move(620, 340, { steps: 6 });
let u = await q.at();
check('dragging turns and tilts', u.az < -0.3 && u.el > 0.05, u);
await p.mouse.up();
await sweep();
check('and stops on release', JSON.stringify(u) === JSON.stringify(await q.at()), await q.at());
await q.zero();
await q.wheel({ deltaX: 40, deltaY: 12.5 });
u = await q.at();
check('a two-finger swipe turns and tilts without zoom', u.az !== 0 && u.el !== 0 && u.d === 1, u);
await q.zero();
await q.wheel({ deltaY: 6, ctrlKey: true });
u = await q.at();
check('a trackpad pinch only zooms', u.d > 1 && u.az === 0 && u.el === 0, u);
await q.zero();
await q.wheel({ deltaY: 100, notch: true });
u = await q.at();
check('a mouse wheel only zooms', u.d > 1 && u.az === 0 && u.el === 0, u);
const t = await start({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
  c = await t.p.context().newCDPSession(t.p),
  touch = (type, ...pts) =>
    c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
await t.zero();
await touch('touchStart', [200, 300]);
for (let i = 1; i < 7; i++) await touch('touchMove', [200 + i * 12, 300]);
await touch('touchEnd');
u = await t.at();
check('one finger turns on a phone', u.az < -0.1 && u.d === 1, u);
await t.zero();
await touch('touchStart', [150, 300], [250, 300]);
for (let i = 1; i < 7; i++) await touch('touchMove', [150 - i * 8, 300], [250 + i * 8, 300]);
await touch('touchEnd');
u = await t.at();
check('two fingers zoom on a phone', u.d < 0.95 && Math.abs(u.az) < 0.02, u);
console.log('CAMERA', fails.length ? 'failed' : 'pass', [...q.errs, ...t.errs]);
await b.close();
process.exit(fails.length || q.errs.length || t.errs.length ? 1 : 0);
