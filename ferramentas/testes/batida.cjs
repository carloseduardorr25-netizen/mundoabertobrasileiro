// Dirige uma via e acha a primeira batida (queda brusca de velocidade): mostra o que está perto.
// uso: node batida.cjs via_id
const { chromium } = require('playwright');
(async () => {
  const id = process.argv[2];
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  const res = await page.evaluate((id) => {
    const g = window.__game, car = g.pega('fusca'), d = g.cityData;
    const v = d.vias.find((v) => v.id === id);
    const n = v.x.length, L = v.s[n - 1];
    const lane = Math.min(v.pista / 4, 2.2);
    const at = (s) => {
      let i = 0;
      while (i < n - 2 && v.s[i + 1] < s) i++;
      const t = Math.max(0, Math.min(1, (s - v.s[i]) / (v.s[i + 1] - v.s[i] || 1)));
      const x = v.x[i] + (v.x[i + 1] - v.x[i]) * t, z = v.z[i] + (v.z[i + 1] - v.z[i]) * t;
      return { x: x - v.dz[i] * lane, z: z + v.dx[i] * lane, h: Math.atan2(v.dx[i], v.dz[i]), cx: x, cz: z };
    };
    car.enter();
    const p0 = at(6);
    g.city.prime(p0.x, p0.z);
    car.place({ x: p0.x, y: d.heightAt(p0.x, p0.z) + 0.3, z: p0.z }, p0.h);
    g.physics.step();
    let s = 6, last = 0;
    const out = [];
    const near = (x, z) => {
      const res = [];
      for (const b of g.city.blocks.values()) {
       for (const { coll: pc } of b.pedacos) {
        for (let k = 0; k < pc.boxes.length; k += 7) {
          const dd = Math.hypot(pc.boxes[k] - x, pc.boxes[k + 2] - z) - Math.max(pc.boxes[k + 3], pc.boxes[k + 5]);
          if (dd < 3) res.push(`caixa (${pc.boxes[k].toFixed(1)},${pc.boxes[k + 2].toFixed(1)}) meia ${pc.boxes[k + 3].toFixed(1)}x${pc.boxes[k + 5].toFixed(1)} alt ${pc.boxes[k + 4].toFixed(1)}`);
        }
        for (let k = 0; k < pc.cyl.length; k += 5) {
          const dd = Math.hypot(pc.cyl[k] - x, pc.cyl[k + 2] - z);
          if (dd < 3) res.push(`cilindro (${pc.cyl[k].toFixed(1)},${pc.cyl[k + 2].toFixed(1)}) r ${pc.cyl[k + 3].toFixed(2)} a ${dd.toFixed(2)} m`);
        }
       }
      }
      return res;
    };
    for (let k = 0; k < 60 * 60; k++) {
      const p = car.position;
      const look = Math.max(6, Math.min(14, 4 + 0.5 * Math.abs(car.speed)));
      while (s < L - 2) { const q = at(s); if (Math.hypot(q.x - p.x, q.z - p.z) > look) break; s += 1; }
      const q = at(s);
      let want = Math.atan2(q.x - p.x, q.z - p.z) - car.heading;
      want = Math.atan2(Math.sin(want), Math.cos(want));
      const steer = Math.max(-1, Math.min(1, -want * 2.2));
      const h0 = at(s).h;
      let turn = 0;
      for (let ds = 5; ds <= 30; ds += 5) { const dh = at(Math.min(L, s + ds)).h - h0; turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(dh), Math.cos(dh)))); }
      const vmax = turn > 1.2 ? 5 : turn > 0.6 ? 7.5 : turn > 0.3 ? 11 : 99;
      const sp0 = Math.abs(car.speed);
      const thr = (Math.abs(want) > 0.5 && sp0 > 8) || sp0 > vmax + 1 ? -0.6 : sp0 > vmax ? 0 : 1;
      car.step(1 / 60, { move: () => ({ x: steer, y: thr, run: false }), isDown: () => false }, 1);
      g.physics.step();
      if (k % 5 === 0) g.city.update(p.x, p.z, p.y);
      const sp = Math.abs(car.speed);
      if (last - sp > 2.5 && out.length < 6) {
        const c = at(s - 14);
        out.push({ k, x: +p.x.toFixed(1), z: +p.z.toFixed(1), antes: +last.toFixed(1), depois: +sp.toFixed(1), s, eixo: [+c.cx.toFixed(1), +c.cz.toFixed(1)], perto: near(p.x, p.z) });
      }
      last = sp;
    }
    return out;
  }, id);
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})();
