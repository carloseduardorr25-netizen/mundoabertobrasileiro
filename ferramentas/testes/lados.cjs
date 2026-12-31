// Entra em cada veículo pelos dois lados (motorista e carona) e sai parado, com as cenas em tempo de jogo.
// uso: node lados.cjs [computador | celular] [bike | car | moto]
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = process.argv[2] === 'celular'
    ? await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })
    : await browser.newContext({ viewport: { width: 640, height: 360 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  const E = (f, a) => page.evaluate(f, a);
  // o carro e a moto não vêm mais com o jogo: pega um de cada só para o teste
  await E(() => { const g = window.__game; g.car = g.pega('fusca'); g.moto = g.pega('cinquentinha'); });
  for (const name of process.argv[3] ? [process.argv[3]] : ['bike', 'car', 'moto']) {
    for (const side of [1, -1]) {
      await E(([name, side]) => {
        const g = window.__game, v = g[name];
        const p = v.body.translation(), l = v.left();
        const r = v.spec.half[0] + 0.85;
        g.player.teleport({ x: p.x + l.x * side * r, y: p.y + 1.2, z: p.z + l.z * side * r });
        g.player.facing = Math.atan2(-l.x * side, -l.z * side);
      }, [name, side]);
      await page.waitForTimeout(1200);
      const prompt = await E(() => (document.querySelector('.tbtn-a1')?.getAttribute('aria-label') || document.querySelector('#hud-prompt').textContent || '').trim());
      if (process.argv[2] === 'celular') {
        // botão de ação da tela de toque
        const btn = await page.$('.tbtn-a1');
        if (btn) await btn.tap(); else await page.keyboard.press('KeyE');
      } else await page.keyboard.press('KeyE');
      // espera a cena de entrar (ou montar) acabar, e depois a de sair
      const fim = (dentro) => page.waitForFunction(([n, d]) => { const g = window.__game; return !g[n].cena && g.garage.driving === (d ? g[n] : null); }, [name, dentro], { timeout: 30000 }).then(() => true, () => false);
      const inside = await fim(true);
      await page.keyboard.press('KeyE');
      const out = await fim(false);
      await page.waitForTimeout(300);
      console.log(name.padEnd(5), side > 0 ? 'motorista' : 'carona   ', 'aviso:', JSON.stringify(prompt.slice(0, 50)), 'entrou:', inside, 'saiu:', out);
    }
  }
  console.log('erros', errors);
  await browser.close();
})();
