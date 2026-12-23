import { chromium } from 'playwright-core';
export const URL_ = process.env.SITE || 'http://localhost:5391/',
  OUT = process.env.OUT || (await import('node:os')).tmpdir();
export const launch = () =>
  chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--disable-features=WebRtcHideLocalIpsWithMdns',
    ],
  });
export async function open(b, o = {}, q = '') {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 }, ...o }),
    p = await c.newPage(),
    errs = [];
  p.on('pageerror', e => errs.push('PAGE ' + e.message));
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(URL_ + q);
  await p.waitForFunction(() => window.__wl || document.querySelector('.home'), null, { timeout: 8000 });
  return { p, errs };
}
