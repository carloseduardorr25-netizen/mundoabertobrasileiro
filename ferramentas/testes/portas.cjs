// De dentro da casa e das lojas só é desenhado o que aparece pelas portas e janelas. Aqui a mesma
// cena é desenhada com e sem esse corte, com a câmera em vários pontos de cada cômodo, olhando para
// todos os lados: as duas imagens têm de ser iguais.
// uso: node portas.cjs
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 404, height: 158 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text().slice(0, 200)); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.tap('#hud-overlay');
  await page.evaluate(() => {
    const g = window.__game;
    g.needs.update = () => {};
    g.clock.minutes = 62 * 60;
    for (const n of ['Porta da rua', 'Porta do quarto', 'Porta da cozinha', 'Porta do banheiro']) g.ix.list.find((i) => i.name === n)?.actions()[0]?.run();
  });
  await page.waitForTimeout(1500);
  const n = await page.evaluate(() => window.__game.salas.length);
  let ruins = 0;
  for (let i = 0; i < n; i++) {
    const r = await page.evaluate(async (i) => {
      const g = window.__game, { o, comodo } = g.salas[i], cam = g.cam.camera, V = g.player.position.constructor;
      const meio = [(o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2];
      g.player.teleport(new V(meio[0], o.y0 + 1.1, meio[1]));
      g.city.prime(meio[0], meio[1]);
      await new Promise((r) => setTimeout(r, 250));
      const R = g.renderer, gl = R.getContext(), [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const foto = () => { const b = new Uint8Array(w * h * 4); R.render(g.scene, cam); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return [b, R.info.render.triangles]; };
      const guarda = [cam.position.clone(), cam.quaternion.clone()], salas = g.detail.salas;
      let pior = 0, soma = [0, 0], onde = '';
      for (const [fx, fz, y] of [[0.5, 0.5, 1.7], [0.12, 0.2, 2.2], [0.88, 0.75, 1.2], [0.8, 0.15, 2.4]]) {
        cam.position.set(o.x0 + (o.x1 - o.x0) * fx, o.y0 + y, o.z0 + (o.z1 - o.z0) * fz);
        for (let k = 0; k < 6; k++) {
          cam.rotation.set(-0.12, (k * Math.PI) / 3, 0, 'YXZ');
          cam.updateMatrixWorld();
          g.detail.salas = salas;
          g.detail.update(1, cam.position, g.player.cameraTarget());
          const [a, ta] = foto();
          g.detail.salas = [];
          g.detail.update(1, cam.position, g.player.cameraTarget());
          const [b, tb] = foto();
          let dif = 0;
          for (let q = 0; q < a.length; q += 4) if (Math.abs(a[q] - b[q]) + Math.abs(a[q + 1] - b[q + 1]) + Math.abs(a[q + 2] - b[q + 2]) > 24) dif++;
          if (dif > pior) { pior = dif; onde = `${cam.position.x.toFixed(1)} ${cam.position.y.toFixed(1)} ${cam.position.z.toFixed(1)} lado ${k}`; }
          soma[0] += ta; soma[1] += tb;
        }
      }
      g.detail.salas = salas;
      cam.position.copy(guarda[0]); cam.quaternion.copy(guarda[1]);
      return { nome: comodo.nome, pior, onde, com: Math.round(soma[0] / 24000), sem: Math.round(soma[1] / 24000) };
    }, i);
    // (uns pontos podem mudar na beira de uma sombra)
    const ok = r.pior <= 12;
    if (!ok) ruins++;
    console.log(`${ok ? 'OK    ' : 'FALHOU'} ${r.nome.padEnd(22)} pontos diferentes: ${r.pior}${r.pior ? ` (${r.onde})` : ''} · ${r.com} mil triângulos em média, contra ${r.sem} sem o corte`);
  }
  console.log('erros', erros);
  console.log(ruins || erros.length ? `FALHOU: ${ruins} cômodos` : 'tudo certo');
  await browser.close();
  process.exit(ruins || erros.length ? 1 : 0);
})();
