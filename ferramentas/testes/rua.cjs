// Fotos no meio de uma rua de cada região, olhando ao longo dela (câmera atravessa paredes).
// uso: node rua.cjs prefixo regiao[:n][:frac] ... [--hora=H] [--celular]
const { chromium } = require('playwright');
const SAIDA = process.env.SAIDA || require('os').tmpdir(); // onde ficam os prints
(async () => {
  const args = process.argv.slice(2);
  const prefix = args.shift();
  const mobile = args.includes('--celular');
  const hora = Number((args.find((a) => a.startsWith('--hora=')) || '--hora=10').slice(7));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = mobile
    ? await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(500);
  await page.evaluate((h) => { const g = window.__game; g.clock.minutes = h * 60; g.cam.physics = { R: g.physics.R, world: { castRay: () => null, castShape: () => null } }; }, hora);
  for (const a of args) {
    if (a.startsWith('--')) continue;
    const [reg, nStr = '0', fracStr = '0.5', hStr = '1.7', pStr = '-0.06', dStr = '9'] = a.split(':');
    const r = await page.evaluate(([reg, n, frac, h, pitch, dist]) => {
      const g = window.__game, d = g.cityData;
      const vs = d.vias.filter((v) => (v.regiao === reg || v.id === reg) && !v.pedestre && v.s[v.s.length - 1] > 80);
      if (!vs.length) return null;
      const v = vs[n % vs.length];
      const L = v.s[v.s.length - 1];
      const s = L * frac;
      let i = 0;
      for (let k = 0; k < v.s.length - 1; k++) if (v.s[k] <= s) i = k;
      const x = v.x[i], z = v.z[i];
      g.player.flyTo(x, z, h);
      g.cam.yaw = Math.atan2(-v.dx[i], -v.dz[i]);
      g.cam.pitch = pitch;
      g.cam['wanted'] = dist;
      g.cam.minDistance = dist;
      g.city.prime(x, z, 400);
      g.cam.snap();
      return { nome: v.nome, x: +x.toFixed(1), z: +z.toFixed(1) };
    }, [reg, Number(nStr), Number(fracStr), Number(hStr), Number(pStr), Number(dStr)]);
    if (!r) { console.log(a, 'sem via'); continue; }
    await page.waitForTimeout(2000);
    await page.evaluate(() => { window.__game.player.root.visible = false; });
    await page.waitForTimeout(200);
    const file = `${SAIDA}/${prefix}-${a.replace(/[:.]/g, '_')}.png`;
    await page.screenshot({ path: file });
    console.log(file, r.nome, r.x, r.z);
  }
  console.log('erros', errors);
  await browser.close();
})();
