const { chromium } = require('playwright');
const SAIDA = process.env.SAIDA || require('os').tmpdir(); // onde ficam os prints
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  await page.evaluate(() => window.__game.dev.liga(true)); // (voar é do modo desenvolvedor)
  await page.waitForTimeout(800);
  const E = (f, a) => page.evaluate(f, a);
  // o que tem embaixo de (32, 18)?
  const hit = await E(() => {
    const g = window.__game, P = g.physics;
    const ray = new P.R.Ray({ x: 32, y: 20, z: 18 }, { x: 0, y: -1, z: 0 });
    const h = P.world.castRay(ray, 40, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS);
    if (!h) return null;
    const c = h.collider;
    const sh = c.shape;
    return { y: 20 - h.timeOfImpact, type: sh.type, half: sh.halfExtents || null, radius: sh.radius || null, pos: c.translation() };
  });
  console.log('embaixo da praça', JSON.stringify(hit));
  await E(() => window.__game.player.flyTo(32, 18, 12));
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyV');
  const t0 = Date.now();
  while (Date.now() - t0 < 12000) { if (!(await E(() => window.__game.player.flying))) break; await page.waitForTimeout(150); }
  await page.waitForTimeout(1000);
  await E(() => { const c = window.__game.cam; c.pitch = -0.5; });
  await page.waitForTimeout(600);
  console.log('pousou', JSON.stringify(await E(() => window.__game.player.position)));
  await page.screenshot({ path: SAIDA + '/praca-pouso.png' });
  // Shift desce
  await page.keyboard.press('KeyV');
  await page.keyboard.down('Space'); await page.waitForTimeout(2500); await page.keyboard.up('Space');
  const a1 = await E(() => window.__game.player.altitude());
  await page.keyboard.down('ShiftLeft'); await page.waitForTimeout(1500); await page.keyboard.up('ShiftLeft');
  const a2 = await E(() => window.__game.player.altitude());
  console.log('Space subiu até', a1.toFixed(1), 'Shift desceu até', a2.toFixed(1));
  // Espaço durante o pouso cancela
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(300);
  const l1 = await E(() => window.__game.player.landing);
  await page.keyboard.down('Space'); await page.waitForTimeout(300); await page.keyboard.up('Space');
  const l2 = await E(() => window.__game.player.landing);
  console.log('pousando', l1, 'depois do Espaço', l2);
  // dentro do carro: V recusa
  await E(() => { const g = window.__game; g.player.endFlight(); const p = g.pega('fusca').body.translation(); g.player.teleport({ x: p.x + 1.7, y: p.y + 1.2, z: p.z }); });
  await page.waitForTimeout(1200);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(900);
  const drv = await E(() => !!window.__game.garage.driving);
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(300);
  console.log('dirigindo', drv, 'voou?', await E(() => window.__game.player.flying), 'aviso', await E(() => document.getElementById('hud-toast').textContent));
  console.log('erros', errors);
  await browser.close();
})();
