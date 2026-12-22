// O boneco anda contra a fachada de algumas casas e contra um poste: não pode atravessar.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 560 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(500);
  const alvos = [[-351.8, -55.9], [217.9, 69.1], [396.5, -253.2], [120, -281.4], [1648.7, -162.5]];
  for (const [x, z] of alvos) {
    // acha a casa mais perto do ponto e põe o boneco 3 m na frente dela, de frente para a fachada
    const info = await page.evaluate(([x, z]) => {
      const g = window.__game, d = g.cityData, B = d.blockSize;
      const bx = Math.floor((x + d.ox) / B), bz = Math.floor((z + d.oz) / B);
      const [ox, oz] = d.blockOrigin(bx, bz);
      const bd = d.blocks.get(`${bx},${bz}`);
      const cs = bd.props.casas;
      let best = null;
      for (let k = 0; k < cs.length; k += 18) {
        const hx = ox + cs[k] / 10, hz = oz + cs[k + 1] / 10;
        const dd = Math.hypot(hx - x, hz - z);
        if (cs[k + 8] === 9) continue; // cobertura de posto
        if (!best || dd < best.dd) best = { dd, hx, hz, a: cs[k + 2] / 1000, w: cs[k + 3] / 10, d: cs[k + 4] / 10 };
      }
      const ux = Math.cos(best.a), uz = Math.sin(best.a);
      const px = best.hx + ux * (best.d / 2 + 3), pz = best.hz + uz * (best.d / 2 + 3);
      g.city.prime(px, pz, 200);
      g.player.teleport({ x: px, y: d.heightAt(px, pz) + 1.2, z: pz });
      g.cam.yaw = Math.atan2(ux, uz);
      g.cam.snap();
      return { ...best, px, pz, ux, uz };
    }, [x, z]);
    await page.waitForTimeout(400);
    await page.keyboard.down('w');
    await page.waitForTimeout(2500);
    await page.keyboard.up('w');
    const r = await page.evaluate((h) => {
      const p = window.__game.player.position;
      // distância da fachada para fora (positiva = do lado de fora)
      const along = (p.x - h.hx) * h.ux + (p.z - h.hz) * h.uz - h.d / 2;
      return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), fora: +along.toFixed(2) };
    }, info);
    console.log(`casa em (${info.hx.toFixed(1)}, ${info.hz.toFixed(1)}) ${info.w.toFixed(1)}x${info.d.toFixed(1)} m: boneco parou a ${r.fora} m da fachada`, r.fora > 0.1 ? 'OK' : 'ATRAVESSOU');
  }
  console.log('erros', errors);
  await browser.close();
})();
