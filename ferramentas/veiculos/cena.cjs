// Quadro a quadro de uma cena dentro do jogo (entrar, montar, abrir uma tampa), numa folha só.
// ("v" é bike, car, moto ou o id do veículo na garagem)
// uso: node cena.cjs saida.png colunas larguraxaltura[@escala] '{"v":"car","lado":1,"cena":"entra","t":[0,0.5,1],"de":[4,1.6,1],"para":[0.6,0.8,0]}'
// cena: entra | capo | tampa | atrasE | atrasD; "de" e "para" são medidas do veículo (esquerda, cima, frente).
// Com "lugar":[x,z,rumo] o veículo vai para lá antes; "--cel" usa o desenho do celular.
const { chromium } = require('playwright');
(async () => {
  const [saida, col, tela, texto] = process.argv.slice(2);
  const [, L, A, E = 1] = tela.match(/(\d+)x(\d+)(?:@([\d.]+))?/).map(Number);
  const cel = process.argv.includes('--cel');
  const pedidos = [].concat(JSON.parse(texto));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: L, height: A }, deviceScaleFactor: E || 1, isMobile: cel, hasTouch: cel })).newPage();
  page.on('pageerror', (e) => console.log('ERRO', e.message));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 60000 });
  if (cel) await page.tap('#hud-overlay'); else await page.click('#hud-overlay');
  await page.addStyleTag({ content: '.hud,.touch-ui,.minimap,.tbtn,#hud-prompt,.toast{display:none!important}' });
  const fotos = [];
  for (const o of pedidos) {
    await page.evaluate((o) => {
      const g = window.__game;
      const V = g.player.position.constructor;
      const v = g[o.v] ?? g.garage.list.find((q) => q.id === o.v);
      g.needs.update = () => {};
      g.clock.minutes = Math.floor(g.clock.minutes / 1440) * 1440 + (o.hora ?? 9.5) * 60;
      g.player.standUp();
      if (o.lugar) { g.city.prime(o.lugar[0], o.lugar[1], 300); for (const [i, q] of g.garage.list.entries()) if (q !== v && Math.hypot(q.position.x - o.lugar[0], q.position.z - o.lugar[1]) < 9) q.place(new V(-60 - i * 2, 0.1, 60), 0); v.place(new V(o.lugar[0], g.cityData.heightAt(o.lugar[0], o.lugar[1]) + (o.sobe ?? 0), o.lugar[1]), o.lugar[2]); for (let i = 0; i < 40; i++) { g.garage.step(1 / 60, g.input, 1); g.physics.step(); } }
      const mundo = (x, y, z) => { const p = v.position, l = v.left(), f = v.forward(); return new V(p.x + l.x * x + f.x * z, p.y + y, p.z + l.z * x + f.z * z); };
      const s = o.lado ?? 1;
      const q = v.feito.ficha.abre?.find((w) => w.qual === o.cena);
      const onde = q ? mundo(q.lugar[0], 1, q.lugar[1]) : mundo(s * (v.spec.half[0] + 0.5), 1, -0.2);
      g.player.teleport(onde);
      g.player.root.position.copy(onde);
      if (o.cena === 'entra' || !o.cena) v.entra(); else v.mexeTampa(o.cena, true);
      const c = v.cena;
      if (!c) throw new Error('a cena não começou');
      c.anda = null;
      c.passa = () => ({ sons: [], acabou: false });
      window.__cena = c;
      window.__pedido = o;
      window.__mundo = mundo;
    }, o);
    // o jogo para de se redesenhar sozinho: um desenho só por foto
    await page.waitForTimeout(o.espera ?? 600);
    const prontas = await page.evaluate(async (o) => {
      const g = window.__game;
      if (!window.__raf) { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => ((window.__quadro = f), 0); await new Promise((r) => window.__raf.call(window, () => window.__raf.call(window, r))); }
      const cam = g.cam.camera;
      const mundo = window.__mundo;
      cam.position.copy(mundo(...o.de));
      cam.fov = o.fov ?? 40;
      cam.far = o.ate ?? 90;
      cam.updateProjectionMatrix();
      cam.lookAt(mundo(...o.para));
      cam.updateMatrixWorld();
      g.city.mostra?.(mundo(...o.para), 2);
      const v = g[o.v] ?? g.garage.list.find((q) => q.id === o.v);
      return o.t.map((t) => {
        window.__cena.t = t;
        g.player.look.estado = '';
        v.syncVisual(0);
        v.syncVisual(0);
        v.feito.nivela(cam.position.distanceTo(v.position), o.cel);
        g.player.syncVisual(1);
        g.player.root.visible = true;
        g.dayNight.update(0, g.clock, g.player.root.position, cam.position);
        g.renderer.render(g.scene, cam);
        return g.renderer.domElement.toDataURL('image/png').split(',')[1];
      });
    }, { ...o, cel });
    fotos.push(...prontas);
    await page.evaluate(() => { const f = window.__quadro; window.requestAnimationFrame = window.__raf; window.__raf = null; window.__game.player.standUp(); if (f) requestAnimationFrame(f); });
  }
  const c = Number(col);
  const folha = await browser.newPage({ viewport: { width: L * c, height: A * Math.ceil(fotos.length / c) }, deviceScaleFactor: E || 1 });
  await folha.setContent(`<body style="margin:0;line-height:0;width:${L * c}px">${fotos.map((f) => `<img src="data:image/png;base64,${f}" width=${L} height=${A}>`).join('')}`);
  await folha.waitForTimeout(200);
  await folha.screenshot({ path: saida });
  await browser.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
