// Gente a pé nas rotatórias, sem desenhar: ninguém pisa na roda nem no canteiro, e quem chega
// contorna pela calçada e segue por outra rua. MAPA=arquivo.png também desenha os caminhos vistos de cima.
// uso: node pedestres.cjs [segundos por rotatória=60]
const { chromium } = require('playwright');
(async () => {
  const seg = Number(process.argv[2] ?? 60);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message.slice(0, 200)));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  const r = await page.evaluate(async (seg) => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game, d = g.cityData, m = g.moradores, cam = g.traffic.camera;
    const R = { rotatorias: 0, vistos: 0, contornaram: 0, naRoda: 0, onde: [], msPior: 0 };
    let svg = '';
    g.clock.minutes = 16 * 60;
    for (const [i, no] of d.roundabouts.entries()) {
      R.rotatorias++;
      const y = d.heightAt(no.x, no.z);
      cam.position.set(no.x, y + 3, no.z);
      cam.updateMatrixWorld();
      g.player.teleport(g.player.position.clone().set(no.x, y + 30, no.z));
      g.city.update(no.x, no.z, 2);
      g.city.prime(no.x, no.z, 10);
      g.physics.world.step();
      const vistos = new Set(), dentro = new Set(), deu = new Set(), rastro = new Map();
      for (let k = 0; k < seg * 15; k++) {
        const t = performance.now();
        m.update(1 / 15, true);
        if (k) R.msPior = Math.max(R.msPior, performance.now() - t);
        for (const p of m.gente) {
          const l = Math.hypot(p.x - no.x, p.z - no.z);
          if (l > no.ro + 25 || p.modo === 'sentado') continue;
          vistos.add(p);
          if (p.roda) deu.add(p);
          else if (deu.has(p) && !p.contou) { p.contou = true; R.contornaram++; }
          if (k % 5 === 0) (rastro.get(p) ?? rastro.set(p, []).get(p)).push(`${p.x.toFixed(1)},${p.z.toFixed(1)}`);
          if (l < no.ro - 0.2 || (p.roda && d.onCarriageway(p.x, p.z))) {
            if (!dentro.has(p)) R.onde.push([i, +p.x.toFixed(1), +p.z.toFixed(1), !!p.roda, p.via.id]);
            dentro.add(p);
          }
        }
        if (k % 60 === 0) await new Promise((s) => setTimeout(s, 0));
      }
      R.vistos += vistos.size;
      R.naRoda += dentro.size;
      svg += `<svg x="${(i % 5) * 300}" y="${((i / 5) | 0) * 300}" width="298" height="298" viewBox="${no.x - 50} ${no.z - 50} 100 100"><rect x="${no.x - 50}" y="${no.z - 50}" width="100" height="100" fill="#9b9"/>`;
      for (const b of d.blocks.values()) for (const c of b.sidewalks) { const o = c.rings[0]; if (Math.hypot(o[0] - no.x, o[1] - no.z) < 300) svg += `<path fill="#eee" fill-rule="evenodd" d="${c.rings.map((q) => 'M' + Array.from({ length: q.length / 2 }, (_, k) => q[2 * k] + ' ' + q[2 * k + 1]).join('L') + 'Z').join('')}"/>`; }
      svg += `<circle cx="${no.x}" cy="${no.z}" r="${no.ro}" fill="#555"/><circle cx="${no.x}" cy="${no.z}" r="${no.ri}" fill="#2a2"/>`;
      let h = 0;
      for (const l of rastro.values()) svg += `<polyline fill="none" stroke-width=".6" stroke="hsl(${(h++ * 67) % 360} 90% 40%)" points="${l.join(' ')}"/>`;
      svg += `<text x="${no.x - 48}" y="${no.z - 42}" font-size="7">${i}</text></svg>`;
    }
    R.msPior = +R.msPior.toFixed(1);
    window.SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="900">${svg}</svg>`;
    return R;
  }, seg);
  r.onde = r.onde.slice(0, 20);
  console.log(JSON.stringify(r));
  if (process.env.MAPA) {
    await page.setContent('<body style="margin:0">' + (await page.evaluate(() => window.SVG)));
    await page.screenshot({ path: process.env.MAPA });
  }
  const ok = !r.naRoda && r.contornaram > 0 && !erros.length;
  console.log('erros', JSON.stringify(erros), ok ? 'tudo certo' : 'FALHOU');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 400)); process.exit(1); });
