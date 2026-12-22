// Entrega 1: carrega o jogo, mede a cidade em volta do início e tira fotos.
const { chromium, devices } = require('playwright');
const SAIDA = process.env.SAIDA || require('os').tmpdir(); // onde ficam os prints
const OUT = SAIDA + '/';
const mobile = process.argv[2] === 'celular';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = mobile
    ? await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  // (avisos do desenho por processador destas máquinas de teste não contam)
  page.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && !m.text().includes('deprecated') && !m.text().includes('GPU stall') && !m.text().includes('KHR_parallel_shader_compile'))) errors.push(m.text());
  });
  const t0 = Date.now();
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  console.log('carregou em', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await page.click('#hud-overlay');
  const E = (f, a) => page.evaluate(f, a);
  await page.waitForTimeout(1500);
  console.log('cidade:', JSON.stringify(await E(() => window.__game.city.stats())));
  // dentro de casa (início)
  await page.screenshot({ path: OUT + (mobile ? 'cel' : 'pc') + '-inicio.png' });
  // na rua, olhando para o sul (Rua do Calçamento até a Av. Quinze)
  await E(() => { const g = window.__game; g.player.teleport({ x: 1.5, y: 1.5, z: 60 }); g.cam.yaw = Math.PI; g.cam.pitch = -0.12; });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: OUT + (mobile ? 'cel' : 'pc') + '-rua-sul.png' });
  // na avenida, olhando para o leste (emenda da avenida do protótipo com a da cidade)
  await E(() => { const g = window.__game; g.player.teleport({ x: 95, y: 1.5, z: 7.5 }); g.cam.yaw = -Math.PI / 2; g.cam.pitch = -0.1; });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: OUT + (mobile ? 'cel' : 'pc') + '-av-leste.png' });
  const info = await E(() => { const g = window.__game; const r = g.renderer.info.render; return { calls: r.calls, tri: r.triangles, geo: g.renderer.info.memory.geometries, tex: g.renderer.info.memory.textures, stats: g.city.stats(), zona: document.getElementById('hud-zone').textContent, dbg: document.getElementById('hud-debug').textContent }; });
  console.log('render:', JSON.stringify(info));
  console.log('erros:', errors);
  await browser.close();
})();
