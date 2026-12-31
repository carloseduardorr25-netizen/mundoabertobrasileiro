// Qualidade da imagem: Econômica, Leve, Média e Alta trocadas com o jogo andando, na rua, na beira da água,
// de noite e dentro de casa; jogo salvo antigo; tela que muda de tamanho; e o peso de cada uma.
// uso: node graficos.cjs [celular]   (URL_JOGO, padrão http://localhost:4173/?sem-abertura)
const { chromium } = require('playwright');
(async () => {
  const cel = process.argv[2] === 'celular';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const tela = cel ? { width: 390, height: 180 } : { width: 320, height: 180 };
  const p = await (await b.newContext({ viewport: tela, hasTouch: cel, isMobile: cel })).newPage();
  const erros = []; p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => (m.type() === 'error' || /GL_INVALID|Shader Error/.test(m.text())) && erros.push(m.text().slice(0, 600)));
  let mal = 0; const diz = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'ERRO', n, x); if (!ok) mal++; };
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/?sem-abertura');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('#hud-overlay'); await p.waitForTimeout(200);
  await p.evaluate(async () => {
    const g = window.__game, W = window; let f, preso; g.needs.update = () => {};
    window.requestAnimationFrame = (q) => { if (q === f || (!preso && (!f || q.toString().length > f.toString().length))) f = q; else setTimeout(() => q(performance.now()), 0); return 0; };
    for (let i = 0; i < 100 && !(f && f.toString().length > 200); i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 300)); preso = true;
    let t = performance.now(); performance.now = () => t;
    const real = g.renderer.render.bind(g.renderer);
    W.passo = (n = 1, desenha = true) => { g.renderer.render = desenha ? real : () => {}; for (let i = 0; i < n; i++) { t += 1000 / 30; f(t); } };
    W.vai = (x, z, h) => { g.clock.minutes = 1440 * 2 + h * 60; g.player.standUp(); g.city.prime(x, z); g.physics.step(); g.player.teleport(g.player.position.clone().set(x, g.cityData.pisoEm(x, z) + 1, z)); g.cam.snap(); passo(25, false); };
    /** Claridade média do quadro e quantos pontos não são pretos. */
    W.olha = () => { passo(2); const c = document.createElement('canvas'); c.width = 64; c.height = 36; const k = c.getContext('2d'); k.drawImage(g.renderer.domElement, 0, 0, 64, 36); const d = k.getImageData(0, 0, 64, 36).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; if (v > 3) n++; } return { media: Math.round(s / 2304), cheio: +(n / 2304).toFixed(2), peso: [g.renderer.info.render.calls, g.renderer.info.render.triangles], gl: g.renderer.getContext().getError() }; };
  });
  diz('começa na Leve', (await p.evaluate(() => __game.ajustes.agora.qualidade)) === 'leve');
  const velho = await p.evaluate(() => { const a = __game.ajustes, r = {}; const antes = a.guarda(); for (const q of ['leve', 'normal', 'alta']) (a.volta({ volume: 8, camera: 5, qualidade: q }), (r[q] = a.agora.qualidade)); for (const q of ['economica', 'leve', 'media', 'alta']) (a.poe({ qualidade: q }), a.volta(a.guarda()), (r[`novo ${q}`] = a.agora.qualidade)); a.volta(antes); return r; });
  diz('jogo salvo antigo não vira pesado sozinho', velho.normal === 'leve' && velho.alta === 'leve' && velho.leve === 'economica', JSON.stringify(velho));
  diz('a escolha nova volta igual', ['economica', 'leve', 'media', 'alta'].every((q) => velho[`novo ${q}`] === q));
  const lugares = [['casa', null], ['rua', [0, 27, 10]], ['lagoa', [884, 488, 16]], ...(cel ? [['esquina cheia', [679, 24, 11]]] : [['noite', [0, 27, 20]]])];
  for (const [nome, onde] of lugares) {
    if (onde) await p.evaluate((o) => vai(...o), onde);
    const r = {};
    for (const q of ['leve', 'media', 'alta', 'economica', 'alta', 'leve']) {
      const o = await p.evaluate((q) => { __game.ajustes.poe({ qualidade: q }); return olha(); }, q);
      r[q] = o;
      if (o.cheio < 0.55 || o.media < 6 || o.gl) diz(`${nome} ${q}`, false, JSON.stringify(o));
    }
    diz(nome, true, Object.entries(r).map(([q, o]) => `${q}: claro ${o.media}, ${o.peso[0]} chamadas, ${Math.round(o.peso[1] / 1000)} mil triângulos`).join(' | '));
    if (cel && onde) diz(`${nome}: Leve cabe no celular`, r.leve.peso[0] <= 150 && r.leve.peso[1] <= 300e3);
  }
  await p.evaluate(() => __game.ajustes.poe({ qualidade: 'alta' }));
  await p.setViewportSize({ width: tela.height, height: tela.width }); await p.waitForTimeout(200);
  const v = await p.evaluate(() => olha()); diz('virou a tela na Alta', v.cheio > 0.55 && !v.gl, JSON.stringify(v));
  if (!cel) {
    const pombo = await p.evaluate(() => { const g = __game; g.ajustes.poe({ qualidade: 'leve' }); vai(679, 12, 10); passo(20, false); let b; for (let i = 0; i < 900 && !b; i += 10) { b = g.bichos.lista.find((q) => q.especie === 'pombo' && !q.rota && Math.hypot(q.x - 679, q.z - 24) < 14); if (!b) passo(10, false); /* (se alguém já passou, espera pousarem) */ } const m = g.moradores.lista[0]; if (!b || !m) return [!!b, !!m]; for (let i = 0; i < 8 && !b.rota; i++) { m.x = b.x + 0.3; m.z = b.z; passo(1, false); } return !!b.rota; });
    diz('morador no meio dos pombos: voam', pombo === true, JSON.stringify(pombo));
  }
  diz('sem erros', !erros.length, erros.slice(0, 3).join(' || '));
  console.log(mal ? `${mal} coisa(s) errada(s)` : 'tudo certo'); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 600)); process.exit(1); });
