// Fotos de pontes e rotatórias (o boneco fica escondido).
// uso: node vistas.cjs prefixo pontes|rotatorias|galerias|x,z,h,yaw,pitch,dist ... [--celular]
const { chromium } = require('playwright');
const SAIDA = process.env.SAIDA || require('os').tmpdir(); // onde ficam os prints
(async () => {
  const args = process.argv.slice(2);
  const prefix = args.shift();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(500);
  const hora = Number((args.find((a) => a.startsWith('--hora=')) || '--hora=10').slice(7));
  await page.evaluate((h) => { const g = window.__game; g.clock.minutes = h * 60; g.cam.physics = { R: g.physics.R, world: { castRay: () => null, castShape: () => null } }; }, hora);
  const shots = [];
  for (const a of args) {
    if (a.startsWith('--')) continue;
    if (a === 'pontes' || a === 'galerias' || a === 'rotatorias') {
      const list = await page.evaluate((kind) => {
        const d = window.__game.cityData;
        const pt = { x: 0, z: 0, dx: 0, dz: 0 };
        const out = [];
        if (kind === 'pontes') {
          d.bridges.forEach((b, i) => {
            d.viaPoint(b.via, (b.sa + b.sb) / 2, pt);
            const deck = d.deckY(b.via, (b.sa + b.sb) / 2);
            const h = deck - d.heightAt(pt.x, pt.z) + 1.2;
            // de lado (3/4), olhando para a ponte
            const rx = pt.dz, rz = -pt.dx;
            const yaw = Math.atan2(rx, rz) + 0.55;
            out.push({ name: `ponte${i}`, x: pt.x, z: pt.z, h, yaw, pitch: -0.12, dist: 24 });
            out.push({ name: `ponte${i}-pista`, x: pt.x - pt.dx * 22, z: pt.z - pt.dz * 22, h: 1.6, yaw: Math.atan2(-pt.dx, -pt.dz), pitch: -0.12, dist: 6 });
          });
        } else if (kind === 'galerias') {
          d.culverts.forEach((c, i) => c.mouths.forEach((m, j) => {
            const ux = Math.cos(m.ang), uz = Math.sin(m.ang);
            out.push({ name: `galeria${i}-${j}`, x: m.x + ux * 6, z: m.z + uz * 6, h: 2.5, yaw: Math.atan2(ux, uz) + 0.3, pitch: -0.2, dist: 10 });
          }));
        } else {
          d.roundabouts.forEach((r, i) => out.push({ name: `rot${i}`, x: r.x, z: r.z, h: 3, yaw: 0.7, pitch: -0.8, dist: 26 + r.ro * 1.6 }));
        }
        return out;
      }, a);
      shots.push(...list);
    } else {
      const [x, z, h, yaw, pitch, dist] = a.split(',').map(Number);
      shots.push({ name: a.replace(/[,.]/g, '_'), x, z, h, yaw, pitch, dist });
    }
  }
  for (const s of shots) {
    await page.evaluate((s) => {
      const g = window.__game;
      g.player.flyTo(s.x, s.z, s.h);
      g.player.root.visible = false;
      g.cam.yaw = s.yaw;
      g.cam.pitch = s.pitch;
      g.cam['wanted'] = s.dist;
      g.cam.minDistance = s.dist;
      g.city.prime(s.x, s.z, 400);
      g.cam.snap();
    }, s);
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => document.getElementById('hud-zone').textContent);
    const file = `${SAIDA}/${prefix}-${s.name}.png`;
    await page.screenshot({ path: file });
    console.log(file, info, `(${s.x.toFixed(1)}, ${s.z.toFixed(1)})`);
  }
  const lifted = await page.evaluate(() => window.__game.city.lifted);
  console.log('subiu', JSON.stringify(lifted));
  console.log('erros', errors);
  await browser.close();
})();
