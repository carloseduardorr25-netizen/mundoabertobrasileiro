// Só o que a câmera vê vai para o desenho (src/world/city/quartos.ts): a imagem tem que ser a mesma de
// desenhar os blocos inteiros. Compara as duas, ponto a ponto, de vários lugares, alturas e lados.
// uso: node quartos.cjs [quantas vistas, 60]
const { chromium } = require('playwright');
(async () => {
  const vistas = Number(process.argv[2] ?? 60);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 })).newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 60000 });
  await p.click('#hud-overlay');
  const r = await p.evaluate(async (vistas) => {
    const g = window.__game;
    window.requestAnimationFrame = () => 0;
    await new Promise((q) => setTimeout(q, 300));
    const gl = g.renderer.getContext();
    const [L, A] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const c = g.cam.camera.clone();
    const foto = () => {
      g.renderer.info.reset();
      g.renderer.render(g.scene, c);
      const q = new Uint8Array(L * A * 4);
      gl.readPixels(0, 0, L, A, gl.RGBA, gl.UNSIGNED_BYTE, q);
      return [q, g.renderer.info.render.triangles];
    };
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const vias = g.cityData.vias.filter((v) => v.s[v.s.length - 1] > 100);
    let [pior, antes, agora, diferentes] = [0, 0, 0, 0];
    for (let i = 0; i < vistas; i++) {
      const v = vias[Math.floor(rnd() * vias.length)];
      const k = Math.floor(rnd() * v.x.length);
      const [x, z] = [v.x[k], v.z[k]];
      g.city.prime(x, z);
      const y = g.cityData.heightAt(x, z) + (i % 4 === 3 ? 60 : 1.8);
      g.city.update(x, z, y, 0.016);
      c.position.set(x, y, z);
      c.rotation.set((rnd() - 0.6) * (i % 4 === 3 ? 1.2 : 0.4), rnd() * 6.283, 0, 'YXZ');
      c.updateMatrixWorld();
      const [a, na] = foto();
      const guarda = [];
      g.scene.traverse((o) => {
        const u = o.geometry?.userData;
        if (!u?.trechos) return;
        guarda.push([o, o.onBeforeRender]);
        const t = u.trechos[u.conjunto];
        o.onBeforeRender = () => {};
        o.geometry.setDrawRange(t[0], t[4] - t[0]);
      });
      const [d, nd] = foto();
      for (const [o, f] of guarda) o.onBeforeRender = f;
      let n = 0;
      for (let j = 0; j < a.length; j += 4) if (Math.abs(a[j] - d[j]) + Math.abs(a[j + 1] - d[j + 1]) + Math.abs(a[j + 2] - d[j + 2]) > 24) n++;
      pior = Math.max(pior, n);
      if (n) diferentes++;
      antes += nd;
      agora += na;
    }
    return { vistas, diferentes, 'pontos diferentes na pior': pior, de: L * A, 'triângulos antes': Math.round(antes / vistas), agora: Math.round(agora / vistas) };
  }, vistas);
  console.log(JSON.stringify(r), 'erros', erros);
  await b.close();
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 900)); process.exit(1); });
