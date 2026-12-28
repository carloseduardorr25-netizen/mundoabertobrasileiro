// Consertos pequenos que não têm teste próprio: dormir com dois toques, aluguel muito atrasado,
// aviso tapado por outro e a placa de vídeo que some e volta (trocar de aplicativo no celular).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  let ruins = 0;
  const ok = (nome, sim, mais = '') => { if (!sim) ruins++; console.log(`${sim ? 'ok   ' : 'RUIM '} ${nome} ${mais}`); };
  await p.goto(process.env.URL_JOGO ?? 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game?.menu?.aberto, null, { timeout: 60000 });
  await p.click('.ov-ir');
  // dormir com dois toques
  const dia = await p.evaluate(() => {
    const g = window.__game;
    g.clock.minutes = 22 * 60;
    g.player.teleport(g.house.bed);
    const cama = g.ix.list.find((i) => i.actions().some((a) => /^Deitar/.test(a.label)));
    cama.actions().find((a) => /^Deitar/.test(a.label)).run();
    window.__dorme = () => cama.actions().find((a) => /^(Dormir|Cochilar)/.test(a.label)).run();
    window.__dorme(); window.__dorme();
    return g.clock.day;
  });
  await p.waitForFunction((d) => window.__game.clock.day > d, dia, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(500);
  const h = await p.evaluate(() => { const g = window.__game; return [g.clock.day, g.clock.hour]; });
  ok('dois toques em Dormir pulam uma noite só', h[0] === dia + 1 && h[1] < 7, `dia ${h[0]}, ${h[1].toFixed(1)}h`);
  // aluguel com mais de 40 dias de atraso
  const a = await p.evaluate(() => {
    const { household: q, wallet, clock } = window.__game;
    const vence = q.rentDue;
    window.__game.dev.a.viaja(60 * 1440 + 600); // (sem passar fome)
    q.rentDue = vence; // (o pulo leva o prazo junto: volta para o atraso)
    q.update(clock);
    const antes = q.evicted;
    wallet.earn?.(100000); if (wallet.cents < 100000) wallet.cents = 100000;
    q.payRent(wallet, clock); q.update(clock);
    return [antes, q.evicted, q.rentDue - clock.day];
  });
  ok('pagou o aluguel atrasado: a casa não tranca de novo', a[0] && !a[1] && a[2] > 0, `vence em ${a[2]} dias`);
  // um aviso não apaga o outro
  const lidos = await p.evaluate(async () => {
    const { hud } = window.__game;
    const le = () => document.getElementById('hud-toast').textContent;
    const espera = (s) => new Promise((r) => setTimeout(r, s * 1000));
    clearTimeout(hud.toastTimer); hud.tapados.length = 0; hud.avisoAte = 0;
    hud.toast('recado importante', 9);
    await espera(0.2);
    hud.toast('rapidinho', 1);
    const um = le();
    await espera(1.3);
    return [um, le()];
  });
  ok('o recado importante volta depois do outro', lidos.join() === 'rapidinho,recado importante', lidos.join());
  // a placa de vídeo some e volta
  const brilho = () => p.evaluate(() => {
    const g = window.__game;
    const cam = g.scene.getObjectByProperty('isCamera', true) ?? g.cam.camera;
    g.renderer.render(g.scene, cam);
    const gl = g.renderer.getContext();
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, d = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
    let s = 0, v = 0; const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
    s /= n * 3;
    for (let i = 0; i < d.length; i += 4) v += ((d[i] + d[i + 1] + d[i + 2]) / 3 - s) ** 2;
    return [s, Math.sqrt(v / n)];
  });
  await p.evaluate(() => { const g = window.__game; g.dev.a.viaja(61 * 1440 + 600); g.player.standUp(); g.player.teleport(g.player.position.clone().set(2, 1.65, 14)); g.cam.snap(); });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__perde = window.__game.renderer.getContext().getExtension('WEBGL_lose_context'); });
  const antes = await brilho();
  await p.evaluate(() => window.__perde.loseContext());
  await p.waitForTimeout(500);
  ok('sem placa de vídeo o jogo pausa', await p.evaluate(() => window.__game.menu.aberto));
  await p.evaluate(() => window.__perde.restoreContext());
  await p.waitForTimeout(2500);
  const depois = await brilho();
  if (process.env.SAIDA) await p.locator('canvas').first().screenshot({ path: `${process.env.SAIDA}/volta.png` });
  ok('a imagem volta igual', antes[1] > 10 && Math.abs(antes[0] - depois[0]) < 6 && Math.abs(antes[1] - depois[1]) < 8, `${antes.map((v) => v.toFixed(0))} -> ${depois.map((v) => v.toFixed(0))}`);
  await p.click('.ov-ir').catch(() => {});
  ok('sem erros', !erros.length, erros.join(' | '));
  await b.close();
  console.log(ruins ? `${ruins} ruins` : 'tudo certo');
  process.exit(ruins ? 1 : 0);
})();
