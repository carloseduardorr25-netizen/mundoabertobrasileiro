// Trânsito sem desenhar: anda o tempo em vários lugares e confere que ninguém atravessa ninguém, dá pulos,
// surge na frente da câmera ou trava para sempre.
// uso: node transito.cjs [celular] [segundos=60] x,z ...   (sem lugares: casa, centro, praça e anel)
const { chromium } = require('playwright');
(async () => {
  const args = process.argv.slice(2);
  const cel = args[0] === 'celular';
  if (cel) args.shift();
  const seg = args[0] && !args[0].includes(',') ? Number(args.shift()) : 60;
  const lugares = args.length ? args : ['0,14', '579,-60', '307,140', '1076,40'];
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 320, height: 180 }, isMobile: cel, hasTouch: cel })).newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message.slice(0, 200)));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  let ruim = 0;
  for (const l of lugares) {
    const [x, z] = l.split(',').map(Number);
    const r = await page.evaluate(async ([x, z, seg]) => {
      const g = window.__game, t = g.traffic, cam = t.camera;
      const y = g.cityData.heightAt(x, z);
      cam.position.set(x, y + 3, z);
      cam.updateMatrixWorld();
      g.player.teleport(g.player.position.clone().set(x, y + 300, z));
      const R = { carros: 0, kmh: 0, atravessou: {}, pulos: [], surgiu: 0, travados: {}, ms: 0 };
      const antes = new Map();
      let [soma, n] = [0, 0];
      const t0 = performance.now();
      for (let i = 0; i < seg * 30; i++) {
        const tinha = new Set(t.cars);
        t.update(1 / 30);
        for (const c of t.cars) {
          const q = c.group.position;
          if (i > 60 && !tinha.has(c) && !t.escondido(q.x, q.z, -20)) R.surgiu++;
          const o = antes.get(c);
          if (o && Math.hypot(q.x - o[0], q.z - o[1]) > c.v / 30 + 0.35) R.pulos.push([c.nome, Math.round(q.x), Math.round(q.z)]);
          antes.set(c, [q.x, q.z]);
        }
        if (i % 30 === 0) {
          R.carros = Math.max(R.carros, t.cars.length);
          const b = new Map(t.cars.map((c) => [c, t.corpos.filter((q) => q.dono === c)]));
          t.cars.forEach((c, a) => {
            soma += c.v;
            n++;
            if (c.espera > 38 && c.dist < 150) R.travados[c.nome + c.vaga] = [Math.round(c.group.position.x), Math.round(c.group.position.z), c.motivo];
            for (const d of t.cars.slice(a + 1)) {
              let m = 9;
              for (const u of b.get(c)) for (const w of b.get(d)) m = Math.min(m, Math.hypot(u.x - w.x, u.z - w.z) - u.r - w.r);
              if (m < -0.7) R.atravessou[`${c.nome}${c.vaga} e ${d.nome}${d.vaga}`] = [Math.round(c.group.position.x), Math.round(c.group.position.z), +m.toFixed(2)];
            }
          });
        }
        if (i % 120 === 0) await new Promise((s) => setTimeout(s, 0));
      }
      R.kmh = +((soma / n) * 3.6).toFixed(1);
      R.ms = +((performance.now() - t0) / seg / 30).toFixed(2);
      return R;
    }, [x, z, seg]);
    const defeitos = Object.keys(r.atravessou).length + r.pulos.length + Object.keys(r.travados).length + (r.surgiu > 1 ? r.surgiu : 0) + (r.kmh < 8 ? 1 : 0);
    ruim += defeitos;
    console.log(l, defeitos ? 'FALHOU' : 'ok', JSON.stringify({ ...r, pulos: r.pulos.slice(0, 5) }));
  }
  console.log('erros', erros);
  console.log(ruim || erros.length ? 'FALHOU' : 'tudo certo');
  await browser.close();
  process.exit(ruim || erros.length ? 1 : 0);
})();
