// Triângulos na tela por tipo de objeto (celular), num ponto.
const { chromium } = require('playwright');
(async () => {
  const spots = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.click('#hud-overlay').catch(() => {});
  await page.waitForTimeout(1500);
  for (const s of spots) {
    if (s !== 'start') {
      const [x, z, h, yaw, pitch, dist] = s.split(',').map(Number);
      await page.evaluate(([x, z, h, yaw, pitch, dist]) => {
        const g = window.__game;
        g.player.flyTo(x, z, h); g.cam.yaw = yaw; g.cam.pitch = pitch; g.cam['wanted'] = dist; g.cam.minDistance = dist;
        g.city.prime(x, z, 400); g.cam.snap();
      }, [x, z, h, yaw, pitch, dist]);
    }
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => {
      const g = window.__game;
      const cam = g.cam.camera;
      const THREE = { };
      cam.updateMatrixWorld();
      const m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse);
      const planes = [];
      const e = m.elements;
      const pl = (a, b, c, d) => { const l = Math.hypot(a, b, c); planes.push([a / l, b / l, c / l, d / l]); };
      pl(e[3] - e[0], e[7] - e[4], e[11] - e[8], e[15] - e[12]);
      pl(e[3] + e[0], e[7] + e[4], e[11] + e[8], e[15] + e[12]);
      pl(e[3] + e[1], e[7] + e[5], e[11] + e[9], e[15] + e[13]);
      pl(e[3] - e[1], e[7] - e[5], e[11] - e[9], e[15] - e[13]);
      pl(e[3] - e[2], e[7] - e[6], e[11] - e[10], e[15] - e[14]);
      pl(e[3] + e[2], e[7] + e[6], e[11] + e[10], e[15] + e[14]);
      const sums = {};
      let calls = 0;
      g.scene.traverseVisible((o) => {
        if (!o.isMesh && !o.isLineSegments && !o.isPoints) return;
        const geo = o.geometry;
        if (!geo) return;
        if (o.frustumCulled !== false) {
          if (!geo.boundingSphere) geo.computeBoundingSphere();
          const c = geo.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
          const rad = geo.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
          for (const [a, b, cc, d] of planes) if (a * c.x + b * c.y + cc * c.z + d < -rad) return;
        }
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (mats.every((mm) => mm.visible === false)) return;
        const n = (geo.index ? geo.index.count : geo.attributes.position.count) / (o.isMesh ? 3 : 2);
        const inst = o.isInstancedMesh ? o.count : 1;
        const name = (o.name || o.parent?.name || o.type).split(' ')[0];
        sums[name] = (sums[name] || 0) + n * inst;
        calls += o.isMesh && Array.isArray(o.material) ? geo.groups.length || 1 : 1;
      });
      const tot = Object.values(sums).reduce((a, b) => a + b, 0);
      const top = Object.entries(sums).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${Math.round(v / 1000)}k`).join(', ');
      return `${calls} objetos · ${Math.round(tot / 1000)}k: ${top}`;
    });
    console.log(s, '→', r);
  }
  await browser.close();
})();
