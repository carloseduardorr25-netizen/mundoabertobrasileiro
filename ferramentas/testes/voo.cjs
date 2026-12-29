// uso: node voo.cjs [voo | mapa]  (sem nada: tudo)
// Voo no computador: decolar, subir, andar, ver de cima, pousar (terra, água, protótipo) e o mapa grande.
const { chromium } = require('playwright');
const SAIDA = process.env.SAIDA || require('os').tmpdir(); // onde ficam os prints
const OUT = SAIDA + '/voo-';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.5 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  await page.evaluate(() => window.__game.dev.liga(true)); // (voar é do modo desenvolvedor)
  await page.waitForTimeout(800);
  const E = (f, a) => page.evaluate(f, a);
  const st = () => E(() => {
    const g = window.__game, p = g.player.position;
    return { flying: g.player.flying, landing: g.player.landing, alt: +g.player.altitude().toFixed(1), x: +p.x.toFixed(1), y: +p.y.toFixed(2), z: +p.z.toFixed(1),
      fog: Math.round(g.dayNight.fogFar), far: Math.round(g.cam.camera.far), load: Math.round(g.city.opts.loadRadius), blocks: g.city.stats().blocks,
      draw: g.renderer.info.render.calls, toast: (document.getElementById('hud-toast') || {}).textContent, veh: (document.getElementById('hud-vehicle') || {}).textContent };
  });
  const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };

  const so = process.argv[2];
  let t0 = Date.now();
  if (so !== 'mapa') {
  // sai de casa para a rua (o voo atravessa o teto)
  await E(() => window.__game.player.teleport({ x: 0, y: 1.2, z: 40 }));
  await page.waitForTimeout(800);
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(300);
  console.log('decolou', JSON.stringify(await st()));
  await hold('Space', 3000);
  console.log('subiu 3s', JSON.stringify(await st()));
  await hold('KeyW', 3000);
  console.log('frente 3s', JSON.stringify(await st()));
  await hold('Space', 5000);
  await page.waitForTimeout(2500);
  console.log('alto', JSON.stringify(await st()));
  await page.screenshot({ path: OUT + 'alto.png' });
  // gira a câmera para baixo e afasta
  await E(() => { const c = window.__game.cam; c.pitch = -1.0; });
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 100);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + 'alto-baixo.png' });
  console.log('olhando pra baixo', JSON.stringify(await st()));

  // pousa
  await page.keyboard.press('KeyV');
  t0 = Date.now();
  while (Date.now() - t0 < 20000) { const s = await st(); if (!s.flying) break; await page.waitForTimeout(250); }
  await page.waitForTimeout(1500);
  const landed = await st();
  const g0 = await E(([x, z]) => window.__game.cityData.heightAt(x, z), [landed.x, landed.z]);
  console.log('pousou em', (Date.now() - t0) / 1000, 's', JSON.stringify(landed), 'chão', g0.toFixed(2));
  await page.screenshot({ path: OUT + 'pousou.png' });
  await hold('KeyW', 1500);
  console.log('andou depois', JSON.stringify(await st()));

  // água funda: tenta pousar na lagoa
  const lake = await E(() => {
    const d = window.__game.cityData;
    let best = null;
    for (let x = -800; x < 2200; x += 20) for (let z = -853; z < 1147; z += 20) {
      const w = d.waterLevelAt(x, z);
      if (w === null) continue;
      const dep = w - d.heightAt(x, z);
      if (dep > 2 && (!best || Math.hypot(x, z) < Math.hypot(best.x, best.z))) best = { x, z, dep };
    }
    return best;
  });
  console.log('lagoa', JSON.stringify(lake));
  await E(([x, z]) => window.__game.player.flyTo(x, z, 25), [lake.x, lake.z]);
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyV');
  t0 = Date.now();
  let refused = null;
  while (Date.now() - t0 < 12000) {
    const s = await st();
    if (!s.landing) { refused = s; break; }
    await page.waitForTimeout(150);
  }
  console.log('na água', JSON.stringify(refused));
  await page.waitForTimeout(400);

  // pousa em cima da casa do protótipo (laje) e na rua do protótipo
  for (const [nome, x, z] of [['casa', -11.5, 20], ['praça', 32, 18], ['bodega', null, -14]]) {
    const px = x === null ? await E(() => window.__game.bodega && window.__game.bodega.x !== undefined ? window.__game.bodega.x : 30) : x;
    await E(([x, z]) => window.__game.player.flyTo(x, z, 12), [px, z]);
    await page.waitForTimeout(500);
    await page.keyboard.press('KeyV');
    t0 = Date.now();
    while (Date.now() - t0 < 12000) { const s = await st(); if (!s.flying) break; await page.waitForTimeout(150); }
    await page.waitForTimeout(1200);
    const s = await st();
    console.log('pouso', nome, JSON.stringify({ x: s.x, y: s.y, z: s.z, flying: s.flying }), 'zona', await E(() => document.getElementById('hud-zone').textContent));
  }
  await page.screenshot({ path: OUT + 'pouso-prototipo.png' });

  }
  if (so !== 'voo') {
  // mapa grande
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(600);
  console.log('mapa aberto', await E(() => window.__game.bigMap.isOpen));
  await page.screenshot({ path: OUT + 'mapa.png' });
  for (let i = 0; i < 6; i++) { await page.mouse.move(640, 360); await page.mouse.wheel(0, -200); await page.waitForTimeout(60); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + 'mapa-perto.png' });
  // arrasta
  await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.move(400, 300, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(200);
  // afasta tudo
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(30); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + 'mapa-tudo.png' });
  await E(() => { window.__game.bigMap['tint'] = true; window.__game.bigMap['dirty'] = true; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + 'mapa-bairros.png' });
  await E(() => { window.__game.bigMap['tint'] = false; window.__game.bigMap['dirty'] = true; });
  // marca um ponto longe (clica)
  await page.mouse.click(900, 250);
  await page.waitForTimeout(300);
  const info = await E(() => ({ mark: window.__game.bigMap.mark, place: document.querySelector('.bm-place').textContent, dist: document.querySelector('.bm-dist').textContent, show: document.querySelector('.bm-info').classList.contains('show') }));
  console.log('marca', JSON.stringify(info));
  await page.screenshot({ path: OUT + 'mapa-marca.png' });
  await page.click('.bm-fly');
  await page.waitForTimeout(1500);
  console.log('voou até lá', JSON.stringify(await st()), 'mapa aberto', await E(() => window.__game.bigMap.isOpen), 'farol', await E(() => window.__game.beacon.visible));
  await page.screenshot({ path: OUT + 'voou-ate.png' });
  // pousa e anda até a marca
  await page.keyboard.press('KeyV');
  t0 = Date.now();
  while (Date.now() - t0 < 15000) { const s = await st(); if (!s.flying) break; await page.waitForTimeout(200); }
  await page.waitForTimeout(800);
  console.log('pousou perto da marca', JSON.stringify(await st()), 'marca', JSON.stringify(await E(() => window.__game.bigMap.mark)));
  // M de novo e fecha com Esc
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'mapa-depois.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('fechou com Esc', !(await E(() => window.__game.bigMap.isOpen)));
  // dentro do carro: V recusa
  await E(() => { const g = window.__game; const p = g.pega('fusca').body.translation(); g.player.teleport({ x: p.x + 1.6, y: p.y + 1.2, z: p.z }); });
  await page.waitForTimeout(1000);
  }
  console.log('erros', errors);
  await browser.close();
})();
