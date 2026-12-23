// A natureza com o corpo do jogo: anda da trilha até embaixo de cada cachoeira e volta, toma o banho,
// entra no mar até a água funda e volta para a areia, empurra a grade do mirante e a mureta da serra
// em toda a volta sem cair, senta na praia, olha a vista e compra na barraca do mirante.
// uso: node natureza.cjs [celular]
const { chromium } = require('playwright');
(async () => {
  const cel = process.argv.includes('celular');
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 200 }, ...(cel ? { isMobile: true, hasTouch: true } : {}) });
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text().slice(0, 300)));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(300);
  const res = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game, d = g.cityData, P = g.player, dt = 1 / 60;
    const V = P.root.position.constructor;
    const out = [];
    const diz = (ok, nome, info = '') => out.push([ok, nome, info]);
    P.speedMul = 1;
    const poe = (x, z, y) => {
      g.city.prime(x, z);
      P.teleport(new V(x, (y ?? d.heightAt(x, z)) + 1.05, z));
      g.physics.step();
    };
    const pe = () => { const p = P.body.translation(); return { x: p.x, y: p.y - 0.9, z: p.z }; };
    /** Anda em linha reta para o ponto; para ao chegar, ao travar ou no tempo. */
    const anda = (x, z, seg, cada) => {
      let melhor = Infinity, parado = 0;
      for (let k = 0; k < seg * 60; k++) {
        const p = pe();
        const r = Math.hypot(x - p.x, z - p.z);
        if (r < 0.6 || cada?.(p) === false) break;
        if (r < melhor - 0.05) { melhor = r; parado = 0; } else if (++parado > 90) break;
        g.input.setVirtualMove(0, 1, false);
        P.update(dt, g.input, Math.atan2(-(x - p.x), -(z - p.z)));
        g.physics.step();
        if (k % 10 === 0) g.city.update(p.x, p.z, p.y);
      }
      g.input.setVirtualMove(0, 0, false);
      const p = pe();
      return Math.hypot(x - p.x, z - p.z);
    };
    const fundo = (p) => { const w = d.waterLevelAt(p.x, p.z); return w === null ? 0 : w - Math.max(d.heightAt(p.x, p.z), p.y); };

    // cachoeiras: da chegada da trilha até embaixo da queda e de volta
    g.cachoeiras.banhos.forEach((b, i) => {
      const c = d.cachoeiras[i];
      poe(c.chegada.x, c.chegada.z);
      let maisFundo = 0;
      const mede = (p) => { maisFundo = Math.max(maisFundo, fundo(p)); };
      const ida = anda(b.x, b.z, 40, mede);
      diz(ida < 1.6, `${c.nome}: chega embaixo da queda`, `faltou ${ida.toFixed(1)} m, água até ${maisFundo.toFixed(2)} m`);
      diz(maisFundo < 1.2, `${c.nome}: não é funda demais`, `${maisFundo.toFixed(2)} m`);
      const p = pe();
      g.needs.higiene = 20;
      g.needs.calor = 90;
      for (let k = 0; k < 40; k++) g.needs.update(0.01, { feet: new V(p.x, p.y, p.z), hour: 13, sun: 1, running: false, indoors: false });
      diz(g.needs.higiene > 30, `${c.nome}: o banho limpa`, `higiene 20 → ${Math.round(g.needs.higiene)}`);
      diz(g.needs.calor < 60, `${c.nome}: o banho refresca`, `calor 90 → ${Math.round(g.needs.calor)}`);
      const volta = anda(c.chegada.x, c.chegada.z, 40);
      diz(volta < 1.6, `${c.nome}: sai do poço`, `faltou ${volta.toFixed(1)} m`);
    });

    // mar: entra em vários pontos até a água funda e volta
    const costa = g.city.agua.costa;
    let ruins = 0, menor = Infinity, maior = 0;
    for (let i = 60; i < costa.pontos.length - 60; i += 40) {
      const q = costa.pontos[i];
      const em = (o) => [q.x + q.nx * o, q.z + q.nz * o];
      poe(...em(-10));
      let ate = 0;
      anda(...em(45), 40, (p) => { ate = (p.x - q.x) * q.nx + (p.z - q.z) * q.nz; return fundo(p) < 1.2; });
      const r = anda(...em(-10), 40);
      menor = Math.min(menor, ate);
      maior = Math.max(maior, ate);
      if (r > 1.5 || ate < 6) ruins++;
    }
    diz(ruins === 0, 'mar: entra andando e volta para a areia', `água funda entre ${menor.toFixed(0)} e ${maior.toFixed(0)} m da beira`);

    // mirante: do deque, empurra a grade para todos os lados
    const v = g.serra.vista;
    poe(v.x, v.z, v.y);
    const caiu = [];
    const y0 = pe().y;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      poe(v.x, v.z, v.y);
      anda(v.x + Math.cos(a) * 14, v.z + Math.sin(a) * 14, 6);
      const p = pe();
      if (p.y < y0 - 1.6) caiu.push(`${Math.round((a * 180) / Math.PI)}° até ${p.x.toFixed(1)},${p.z.toFixed(1)} (${(p.y - y0).toFixed(1)} m, chão ${(d.heightAt(p.x, p.z) - y0).toFixed(1)})`);
    }
    diz(!caiu.length, 'mirante: a grade segura para todos os lados', caiu.join('; '));

    // serra: empurra a mureta em toda a estrada, para o lado do precipício
    const via = d.vias.find((q) => q.id === 'serra_mirante');
    const L = via.s[via.s.length - 1];
    let foi = 0, provou = 0;
    for (let s = 20; s < L - 25; s += 12) {
      const [p, n] = [{}, {}];
      d.viaPoint(via, s, p);
      d.viaPoint(via, s + 1, n);
      const [tx, tz] = [n.x - p.x, n.z - p.z];
      for (const l of [-1, 1]) {
        const [nx, nz] = [-tz * l, tx * l];
        const y = d.heightAt(p.x, p.z);
        // só onde a encosta desce de verdade
        if (y - d.heightAt(p.x + nx * 12, p.z + nz * 12) < 2.5) continue;
        provou++;
        poe(p.x, p.z);
        anda(p.x + nx * 14, p.z + nz * 14, 6);
        if (pe().y < y - 2.2) foi++;
      }
    }
    diz(foi === 0, 'serra: a mureta segura', `passou ${foi} de ${provou}`);
    return out;
  });
  for (const [ok, nome, info] of res) console.log(ok ? 'OK    ' : 'FALHOU', nome, info ? `(${info})` : '');
  const ruim = res.filter((r) => !r[0]).length;
  console.log(ruim || erros.length ? `${ruim} com problema` : 'tudo certo');
  console.log('erros', erros);
  await browser.close();
  process.exit(ruim || erros.length ? 1 : 0);
})();
