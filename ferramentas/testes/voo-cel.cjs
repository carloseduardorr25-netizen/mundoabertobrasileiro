// Voo e mapa no celular: botões VOAR/SUBIR/DESCER/POUSAR, tocar no minimapa, pinça, marcar e voar até lá.
const { chromium } = require('playwright');
const SAIDA = process.env.SAIDA || require('os').tmpdir(); // onde ficam os prints
const OUT = SAIDA + '/voocel-';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.tap('#hud-overlay');
  await page.evaluate(() => window.__game.dev.liga(true)); // (voar é do modo desenvolvedor)
  await page.waitForTimeout(800);
  const cdp = await ctx.newCDPSession(page);
  const E = (f, a) => page.evaluate(f, a);
  const center = async (sel) => { const b = await (await page.$(sel)).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const holdBtn = async (sel, ms) => { const c = await center(sel); await touch('touchStart', [{ x: c.x, y: c.y, id: 1 }]); await page.waitForTimeout(ms); await touch('touchEnd', []); };
  const st = () => E(() => {
    const g = window.__game, p = g.player.position;
    const t = (s) => { const e = document.querySelector(s); return e && (e.getAttribute('aria-label') || e.textContent); };
    return { flying: g.player.flying, landing: g.player.landing, alt: +g.player.altitude().toFixed(1), x: +p.x.toFixed(1), z: +p.z.toFixed(1),
      jump: t('.tbtn-jump'), fly: t('.tbtn-fly'), downHidden: document.querySelector('.tbtn-down').classList.contains('hidden'),
      draw: g.renderer.info.render.calls, fog: Math.round(g.dayNight.fogFar), load: Math.round(g.city.opts.loadRadius), toast: t('#hud-toast') };
  });

  await E(() => window.__game.player.teleport({ x: 0, y: 1.2, z: 40 }));
  await page.waitForTimeout(700);
  console.log('antes', JSON.stringify(await st()));
  await page.screenshot({ path: OUT + 'antes.png' });
  await holdBtn('.tbtn-fly', 120);
  await page.waitForTimeout(400);
  console.log('VOAR', JSON.stringify(await st()));
  await holdBtn('.tbtn-jump', 4000);
  console.log('SUBIR 4s', JSON.stringify(await st()));
  await page.screenshot({ path: OUT + 'voando.png' });
  await holdBtn('.tbtn-down', 1200);
  console.log('DESCER 1,2s', JSON.stringify(await st()));
  // vai alto para ver a cidade
  await E(() => { const g = window.__game; g.player.flyTo(g.player.position.x, g.player.position.z, 110); g.cam.pitch = -0.6; });
  await page.waitForTimeout(3500);
  console.log('110 m', JSON.stringify(await st()));
  await page.screenshot({ path: OUT + 'alto.png' });
  await holdBtn('.tbtn-fly', 120);
  await page.waitForTimeout(300);
  console.log('POUSAR', JSON.stringify(await st()));
  let t0 = Date.now();
  while (Date.now() - t0 < 25000) { const s = await st(); if (!s.flying) break; await page.waitForTimeout(250); }
  await page.waitForTimeout(800);
  console.log('pousou', (Date.now() - t0) / 1000, 's', JSON.stringify(await st()));

  // mapa: toca no minimapa
  const mm = await center('.minimap');
  await page.touchscreen.tap(mm.x, mm.y);
  await page.waitForTimeout(700);
  console.log('mapa aberto', await E(() => window.__game.bigMap.isOpen));
  await page.screenshot({ path: OUT + 'mapa.png' });
  // pinça para aproximar no meio
  const cx = 422, cy = 200;
  await touch('touchStart', [{ x: cx - 30, y: cy, id: 1 }, { x: cx + 30, y: cy, id: 2 }]);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: cx - 30 - i * 14, y: cy, id: 1 }, { x: cx + 30 + i * 14, y: cy, id: 2 }]); await page.waitForTimeout(30); }
  await touch('touchEnd', []);
  await page.waitForTimeout(400);
  console.log('escala depois da pinça', await E(() => window.__game.bigMap['s'].toFixed(2)));
  await page.screenshot({ path: OUT + 'mapa-pinca.png' });
  // arrasta com um dedo
  await touch('touchStart', [{ x: 600, y: 200, id: 1 }]);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: 600 - i * 30, y: 200 + i * 5, id: 1 }]); await page.waitForTimeout(25); }
  await touch('touchEnd', []);
  await page.waitForTimeout(300);
  // afasta com o botão − (várias vezes) e marca um ponto
  for (let i = 0; i < 4; i++) { await page.tap('.bm-out'); await page.waitForTimeout(80); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + 'mapa-longe.png' });
  await page.touchscreen.tap(560, 150);
  await page.waitForTimeout(400);
  console.log('marca', JSON.stringify(await E(() => ({ m: window.__game.bigMap.mark, place: document.querySelector('.bm-place').textContent, dist: document.querySelector('.bm-dist').textContent }))));
  await page.screenshot({ path: OUT + 'mapa-marca.png' });
  await page.tap('.bm-fly');
  await page.waitForTimeout(2500);
  console.log('voou até lá', JSON.stringify(await st()));
  await page.screenshot({ path: OUT + 'voou-ate.png' });
  // minimapa com a marca longe: volta e olha o minimapa
  await E(() => { const g = window.__game; g.player.flyTo(g.player.position.x + 300, g.player.position.z, 40); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + 'marca-no-minimapa.png' });
  // fecha pelo X
  await page.touchscreen.tap(mm.x, mm.y);
  await page.waitForTimeout(500);
  await page.tap('.bm-close');
  await page.waitForTimeout(300);
  console.log('fechou no X', !(await E(() => window.__game.bigMap.isOpen)));
  console.log('erros', errors);
  await browser.close();
})();
