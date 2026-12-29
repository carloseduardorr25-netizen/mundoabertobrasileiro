// Conta os desenhos novos que a placa de vídeo precisa preparar depois que o jogo começa. Cada um trava
// a tela um instante no celular; todos têm de ficar prontos ainda na tela de carregar.
// uso: node travadas.cjs
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 480, height: 220 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text().slice(0, 200)); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.evaluate(() => {
    const g = window.__game, V = g.player.position.constructor, vistos = new Set();
    window.__novos = () => g.renderer.info.programs.filter((p) => !vistos.has(p.id) && vistos.add(p.id)).map((p) => p.name || p.type);
    window.__vai = (x, z, yaw) => { g.player.teleport(new V(x, 1.35, z)); g.cam.yaw = yaw; g.cam.snap(); };
    window.__voa = (x, z, h, yaw, pitch) => { g.player.flyTo(x, z, h); g.cam.yaw = yaw; g.cam.pitch = pitch; g.cam.snap(); };
  });
  let depois = 0;
  const passo = async (nome, f, ms = 2500) => {
    if (f) await page.evaluate(f);
    await page.waitForTimeout(ms);
    const n = await page.evaluate(() => window.__novos());
    if (nome !== 'tela de começo') depois += n.length;
    console.log(nome.padEnd(22), n.length, n.length && nome !== 'tela de começo' ? n.join(', ') : '');
  };
  await passo('tela de começo', null, 1000);
  await page.tap('#hud-overlay');
  await passo('dentro de casa', null, 4000);
  await passo('calçada', () => window.__vai(-9, 7, 0));
  await passo('olhando para o sul', () => window.__vai(-9, 7, 3.14));
  await passo('olhando para o leste', () => window.__vai(-9, 7, -1.57));
  await passo('bodega', () => window.__vai(30.5, -13, 0));
  await passo('padaria', () => window.__vai(-27, -10, 0));
  await page.evaluate(() => { window.__game.clock.minutes = (48 + 18.5) * 60; });
  await passo('fliperama', () => window.__vai(-45.5, -11, 0.5));
  await passo('bar', () => window.__vai(-36.2, -11.4, 0));
  await passo('lan house', () => window.__vai(-17.3, -11, 0));
  await passo('salão', () => window.__vai(-8, -11, 0.5));
  await passo('farmácia', () => window.__vai(2.2, -11.4, 0));
  await passo('restaurante', () => window.__vai(9.2, -12.6, 0.5));
  await passo('locadora', () => window.__vai(23, -11.4, 0));
  await passo('no Fusca', () => window.__game.pega('fusca').enter());
  await passo('fim da tarde (17h30)', () => { const g = window.__game; g.pega('fusca').leave(); g.clock.minutes = 17.5 * 60; });
  await passo('noite (19h)', () => { window.__game.clock.minutes = 19 * 60; });
  await passo('casa à noite', () => window.__vai(-9, 16, 0));
  await passo('amanhecer (5h20)', () => { window.__game.clock.minutes = (24 + 5 + 1 / 3) * 60; });
  await passo('lagoa', () => { window.__game.clock.minutes = (24 + 9) * 60; window.__voa(640, 480, 60, 3, -0.4); }, 4000);
  await passo('praia', () => window.__voa(1648, -162, 6, -2.8, -0.1), 4000);
  await passo('morro', () => window.__voa(120, -281, 6, 1.8, -0.1), 4000);
  console.log('erros', erros);
  console.log(depois || erros.length ? `FALHOU: ${depois} desenhos preparados no meio do jogo` : 'tudo certo');
  await browser.close();
  process.exit(depois || erros.length ? 1 : 0);
})();
