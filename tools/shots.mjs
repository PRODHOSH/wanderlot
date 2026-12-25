// Takes the readme pictures. Run with the dev server up: OUT=docs node tools/shots.mjs
import { launch, open, OUT } from '../test/browser/lib.mjs';
const b = await launch(),
  names = ['Asha', 'Ben', 'Mira', 'Leo'];

async function table(options, view) {
  const { p } = await open(b, options);
  await p.evaluate(
    ({ view, names }) => {
      const { app, G } = __wl;
      localStorage.wlView = app.view = view;
      app.local();
      G.seats.forEach((s, i) => (s.name = names[i]));
      __wl.ui.lobby();
    },
    { view, names },
  );
  const shot = async (name, ms = 1600) => {
    await p.waitForTimeout(ms);
    await p.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 88 });
  };
  const start = async () => {
    await p.evaluate(() => {
      const { app, G } = __wl;
      G.opts.rules.order = false;
      app.start();
      const s = structuredClone(G.state),
        own = (list, owner, level = 0) => list.forEach(i => (s.deeds[i] = { owner, level, pawned: false }));
      own([21, 23, 24], 0, 3);
      own([26, 27, 29], 1, 2);
      own([1, 3], 2, 5);
      own([5, 15, 12], 0);
      own([35, 31, 32], 1);
      own([13, 37, 11, 28], 3);
      s.deeds[29].level = 3;
      s.players.forEach((q, i) =>
        Object.assign(q, { pos: [24, 27, 10, 33][i], cash: [1240, 960, 715, 1480][i] }),
      );
      s.players[2].jail = 1;
      Object.assign(s, { phase: 'roll', pot: 240, round: 9 });
      G.state = s;
      __wl.set(s);
    });
  };
  await p.evaluate(() => {
    __wl.set = s => {
      const { G, app, ui } = __wl;
      Object.assign(G, { queue: [], busy: false, state: s, view: structuredClone(s) });
      app.setView(app.view);
      ui.close();
    };
  });
  const change = f => p.evaluate(`{ const s = structuredClone(__wl.G.state); (${f})(s); __wl.set(s); }`);
  return { p, shot, start, change };
}

const wide = { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1.5 };
await Promise.all([
  (async () => {
    const { p, shot, start, change } = await table(wide, 'solid');
    await p.evaluate(() => {
      __wl.ui.open(0);
      __wl.ui.wear('token', 'shiba');
      __wl.ui.do('tab', { v: '3' });
    });
    await shot('studio', 3000);
    await start();
    await p.evaluate(() => {
      const w = __wl.world;
      w.overview();
    });
    await shot('board', 2600);
    await p.evaluate(() => __wl.world.follow(24));
    await shot('street', 2600);
    await p.evaluate(async () => {
      const { app, gsap, ui } = __wl,
        st = app.stage;
      st.aim(0);
      await st.dice.throw([4, 4], gsap, { from: st.hand(0), power: 0.6, room: st.room(0) });
      await st.reveal([4, 4]);
      ui.total([4, 4]);
    });
    await shot('dice', 500);
    await p.evaluate(async () => {
      const { app, gsap, ui } = __wl,
        st = app.stage;
      st.unreveal();
      ui.total(null);
      st.dice.hide(gsap);
      const s = structuredClone(__wl.G.state);
      s.players[0].pos = 22;
      __wl.set(s);
      await st.draw('surprise', 0);
      ui.drawn({ text: 'A tailwind carries you all the way to Start.', to: 0 }, 0, true, 'surprise', 0, 2);
    });
    await shot('card', 1500);
    await p.waitForTimeout(3500);
    for (const [by, bid] of [
      [1, 200],
      [3, 250],
      [0, 260],
      [3, 310],
    ])
      await change(
        `s => { s.phase = 'auction'; s.players[0].pos = 39; s.auction = { i: 39, bid: ${bid}, by: ${by}, in: [0, 1, 3], turn: 0 }; }`,
      );
    await shot('auction');
  })(),
  (async () => {
    const { p, shot, start } = await table(wide, 'flat');
    await start();
    await shot('flat');
    await p.evaluate(() => {
      __wl.ui.do('trade', {});
      __wl.ui.do('partner', { p: '3' });
      __wl.ui.do('pick', { side: 'give', i: '12' });
      __wl.ui.do('pick', { side: 'get', i: '37' });
      const t = __wl.ui.trade;
      t.giveCash = 180;
      __wl.ui.modal();
    });
    await shot('trade');
  })(),
  (async () => {
    const { shot, start, change } = await table(
      { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
      'flat',
    );
    await start();
    await shot('phone');
    await change(`s => { s.phase = 'buy'; s.players[0].pos = 39; }`);
    await shot('phone-buy');
    await change(
      `s => { s.phase = 'manage'; s.cur = 1; s.trade = { from: 1, to: 0, give: [35], get: [12], giveCash: 100, getCash: 0, givePass: 0, getPass: 0 }; }`,
    );
    await shot('phone-trade');
  })(),
]);
await b.close();
