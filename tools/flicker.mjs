import { launch, open, OUT } from '../test/browser/lib.mjs';
// Finds surfaces fighting for the same height: casts rays straight down over the board and lists differently coloured surfaces closer than 1 cm-equivalent
const tag = process.argv[2] || 'now',
  b = await launch(),
  { p, errs } = await open(b, { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
await p.waitForTimeout(1500);
const r = await p.evaluate(async () => {
  const W = __wl.world,
    T = await import('/node_modules/.vite/deps/three.js').catch(() => null);
  if (!T) return 'no three';
  W.scene.updateMatrixWorld(true);
  const ray = new T.Raycaster(),
    hits = {},
    up = new T.Vector3(),
    M = [];
  W.scene.traverse(o => {
    if (
      o.isMesh &&
      !o.isInstancedMesh &&
      o.visible &&
      o !== W.dome &&
      o !== W.beam &&
      o.material.opacity !== 0
    )
      M.push(o);
  });
  const col = h => {
    const c = h.object.geometry.attributes.color;
    return c
      ? [c.getX(h.face.a), c.getY(h.face.a), c.getZ(h.face.a)].map(v => v.toFixed(2)).join()
      : h.object.uuid.slice(0, 4);
  };
  for (let x = -17; x <= 17; x += 0.37)
    for (let z = -17; z <= 17; z += 0.37) {
      ray.set(new T.Vector3(x, 12, z), new T.Vector3(0, -1, 0));
      const L = ray
        .intersectObjects(M, false)
        .filter(h => h.face && up.copy(h.face.normal).transformDirection(h.object.matrixWorld).y > 0.9);
      if (L.length > 1 && Math.abs(L[0].point.y - L[1].point.y) < 0.009 && col(L[0]) !== col(L[1])) {
        const k =
          L[0].point.y.toFixed(3) + ' over ' + L[1].point.y.toFixed(3) + ' ' + col(L[0]) + ' / ' + col(L[1]);
        (hits[k] ||= []).push([+x.toFixed(1), +z.toFixed(1)]);
      }
    }
  return Object.entries(hits)
    .map(([k, v]) => [k, v.length, v[0]])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25);
});
console.log(tag, JSON.stringify(r, null, 0).replaceAll('],[', ']\n['), errs);
for (const [i, az] of [0.7, 2.2].entries()) {
  await p.evaluate(a => {
    const w = __wl.world;
    w.orbit = 0;
    w.goal.az = w.now.az = a;
  }, az);
  await p.waitForTimeout(400);
  await p.screenshot({
    path: `${OUT}/fl-${tag}-${i}.jpg`,
    type: 'jpeg',
    quality: 85,
    clip: { x: 560, y: 330, width: 800, height: 450 },
  });
}
await b.close();
