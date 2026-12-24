// Rotatórias sem desenhar: nenhum caminho do trânsito passa por cima da calçada do meio da rua (gota) nem do
// canteiro, e a velocidade média de cada passagem não fica baixa demais.
// uso: node rotatorias.cjs
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    const { city: { rede }, cityData: d } = window.__game;
    const dentro = (o, x, z) => {
      let c = false;
      for (let i = 0, j = o.length - 2; i < o.length; j = i, i += 2) {
        if (o[i + 1] > z !== o[j + 1] > z && x < ((o[j] - o[i]) * (z - o[i + 1])) / (o[j + 1] - o[i + 1]) + o[i]) c = !c;
      }
      return c;
    };
    const R = { rotatorias: 0, caminhos: 0, proibidos: 0, porCima: [], kmhMin: 99, kmhMeio: 0 };
    const kmh = [];
    const p = { x: 0, z: 0, hx: 0, hz: 0 };
    for (const no of rede.nos.filter((n) => n.rot)) {
      R.rotatorias++;
      const ilhas = d.islands.filter((i) => Math.hypot(i.cx - no.x, i.cz - no.z) < 60).map((i) => i.rings[0]);
      const bate = () => ilhas.some((o) => [-1.25, 0, 1.25].some((l) => dentro(o, p.x - p.hz * l, p.z + p.hx * l)));
      for (const a of no.bracos) for (const b of no.bracos) {
        const [de, para] = [a.trecho * 2 + (a.fim ? 1 : 0), rede.saida(b)];
        if (a === b || rede.fim(de) !== no.id) continue;
        if (rede.apertada(de, para)) { R.proibidos++; continue; }
        const [t, u] = [rede.trechos[a.trecho], rede.trechos[b.trecho]];
        const c = rede.curva(de, rede.lado(de, 0, t.comp), para, rede.lado(para, 0, 0));
        let [ruim, tempo] = [false, 0];
        for (let s = Math.max(0, t.comp - 35); s < t.comp; s++) { rede.em(de, s, rede.lado(de, 0, s), p); ruim ||= bate(); }
        for (let s = 0; s < c.comp; s++) { c.em(s, p); ruim ||= bate(); tempo += 1 / Math.min(c.velocidade(s), t.max); }
        for (let s = 0; s < Math.min(35, u.comp); s++) { rede.em(para, s, rede.lado(para, 0, s), p); ruim ||= bate(); }
        R.caminhos++;
        kmh.push((3.6 * c.comp) / tempo);
        if (ruim) R.porCima.push([no.id, t.via.id, u.via.id]);
      }
    }
    kmh.sort((a, b) => a - b);
    R.kmhMin = Math.round(kmh[0]);
    R.kmhMeio = Math.round(kmh[kmh.length >> 1]);
    return R;
  });
  console.log(JSON.stringify(r));
  const ok = !r.porCima.length && r.kmhMeio >= 22;
  console.log(ok ? 'tudo certo' : 'FALHOU');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.log('FALHOU', e.message); process.exit(1); });
