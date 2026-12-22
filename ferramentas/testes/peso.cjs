// Peso da cidade (chamadas de desenho e triângulos) em vários pontos; celular ou computador.
// uso: node peso.cjs [celular] x,z,h,yaw,pitch,dist ...
const { chromium } = require('playwright');
(async () => {
  const args = process.argv.slice(2);
  const mobile = args[0] === 'celular';
  if (mobile) args.shift();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = mobile
    ? await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const t0 = Date.now();
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  console.log('carregou em', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await page.click('#hud-overlay');
  await page.waitForTimeout(800);
  await page.evaluate(() => { window.__game.clock.minutes = 10 * 60; });
  for (const a of args) {
    const [x, z, h, yaw, pitch, dist] = a.split(',').map(Number);
    await page.evaluate((s) => {
      const g = window.__game;
      if (s.h > 3) g.player.flyTo(s.x, s.z, s.h);
      else g.player.teleport({ x: s.x, y: g.cityData.heightAt(s.x, s.z) + 1.5, z: s.z });
      g.cam.yaw = s.yaw; g.cam.pitch = s.pitch; g.cam['wanted'] = s.dist; g.cam.minDistance = s.dist;
      g.cam.snap();
    }, { x, z, h, yaw, pitch, dist });
    // deixa carregar os blocos (um por vez)
    await page.waitForTimeout(6000);
    const r = await page.evaluate(() => {
      const g = window.__game;
      const t = performance.now();
      g.renderer.render(g.scene, g.cam.camera ?? g.scene.getObjectByProperty('isCamera', true));
      const ri = g.renderer.info.render;
      return { calls: ri.calls, tri: ri.triangles, ms: +(performance.now() - t).toFixed(1), st: g.city.stats(), zona: document.getElementById('hud-zone').textContent, dbg: document.getElementById('hud-debug').textContent };
    });
    console.log(a, '|', r.zona, '|', r.dbg.replace(/.*fps · /, ''), '| blocos', r.st.blocks, 'colisores', r.st.colliders, 'corpos', r.st.bodies);
  }
  const prof = await page.evaluate(() => window.__game.city.profile);
  const out = {};
  for (const [k, v] of Object.entries(prof)) out[k] = Math.round(v);
  console.log('perfil', JSON.stringify(out));
  console.log('erros', errors);
  await browser.close();
})();
