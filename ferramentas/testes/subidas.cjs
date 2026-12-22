// Onde a malha da pista teve de subir sobre o chão (cobertura): maiores subidas por via.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  const out = await page.evaluate(() => {
    const g = window.__game, d = g.cityData, c = g.city;
    const res = [];
    const t0 = performance.now();
    d.vias.forEach((v, vi) => {
      if (v.pista / 2 < 0.3) return;
      const vg = c.viaGrid(vi);
      const W = vg.across + 1;
      for (let i = 0; i < v.x.length; i++) {
        const deck = v.bridges.length ? d.deckY(v, v.s[i]) : null;
        for (let k = 0; k < W; k++) {
          const q = i * W + k;
          const base = (deck ?? d.heightAt(vg.x[q], vg.z[q])) + 0.03;
          const up = vg.y[q] - base;
          if (up > 0.08) res.push([up, v.nome, v.tipo, vg.x[q], vg.z[q], v.s[i], k]);
        }
      }
    });
    const ms = performance.now() - t0;
    res.sort((a, b) => b[0] - a[0]);
    // agrupa por lugar (10 m)
    const groups = [];
    for (const r of res) {
      if (groups.some((gq) => Math.hypot(gq[3] - r[3], gq[4] - r[4]) < 15)) continue;
      groups.push(r);
    }
    return { ms, n: res.length, top: groups.slice(0, 25).map((r) => `${r[0].toFixed(2)} ${r[1]} (${r[2]}) x ${r[3].toFixed(1)} z ${r[4].toFixed(1)} s ${r[5].toFixed(1)} col ${r[6]}`) };
  });
  console.log('tempo de todas as malhas', out.ms.toFixed(0), 'ms;', out.n, 'vértices subiram > 8 cm');
  console.log(out.top.join('\n'));
  await browser.close();
})();
