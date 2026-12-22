// Entra em cada veículo pelos dois lados (motorista e carona) e sai parado.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = process.argv[2] === 'celular'
    ? await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })
    : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  const E = (f, a) => page.evaluate(f, a);
  for (const name of ['bike', 'car', 'moto']) {
    for (const side of [1, -1]) {
      await E(([name, side]) => {
        const g = window.__game, v = g[name];
        const p = v.body.translation(), l = v.left();
        const r = v.spec.half[0] + 0.85;
        g.player.teleport({ x: p.x + l.x * side * r, y: p.y + 1.2, z: p.z + l.z * side * r });
        g.player.facing = Math.atan2(-l.x * side, -l.z * side);
      }, [name, side]);
      await page.waitForTimeout(1200);
      const prompt = await E(() => ((document.querySelector('.hud-prompt, #hud-prompt, .prompt') || {}).textContent || '').trim());
      if (process.argv[2] === 'celular') {
        // botão de ação da tela de toque
        const btn = await page.$('.tbtn-a1');
        if (btn) await btn.tap(); else await page.keyboard.press('KeyE');
      } else await page.keyboard.press('KeyE');
      await page.waitForTimeout(900);
      const inside = await E(([name]) => window.__game.garage.driving === window.__game[name], [name]);
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(1200);
      const out = await E(() => window.__game.garage.driving === null);
      console.log(name.padEnd(5), side > 0 ? 'motorista' : 'carona   ', 'aviso:', JSON.stringify(prompt.slice(0, 50)), 'entrou:', inside, 'saiu:', out);
    }
  }
  console.log('erros', errors);
  await browser.close();
})();
