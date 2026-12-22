// O boneco sobe a pé todos os becos, escadarias e trilhas da cidade, da ponta mais baixa até a mais
// alta, só com a física do jogo (sem desenhar e sem pular). Mostra onde ele ficou preso.
// uso: node andar.cjs [todos | id ou tipo da via] [parte/partes]
const { chromium } = require('playwright');
(async () => {
  const filtro = process.argv[2] && process.argv[2] !== 'todos' ? process.argv[2] : '';
  const [parte, partes] = (process.argv[3] || '1/1').split('/').map(Number);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  const res = await page.evaluate(([filtro, parte, partes]) => {
    const g = window.__game, d = g.cityData, P = g.player, dt = 1 / 60;
    const V = P.root.position.constructor;
    P.speedMul = 1;
    const out = [];
    const vias = d.vias.filter((v) => v.pedestre && v.s[v.s.length - 1] > 6 && (!filtro || v.id === filtro || v.tipo === filtro)).filter((_, i) => i % partes === parte - 1);
    for (const v of vias) {
      const n = v.x.length, L = v.s[n - 1];
      const at = (s) => {
        s = Math.max(0, Math.min(L, s));
        let i = 0;
        while (i < n - 2 && v.s[i + 1] < s) i++;
        const t = (s - v.s[i]) / (v.s[i + 1] - v.s[i] || 1);
        return { x: v.x[i] + (v.x[i + 1] - v.x[i]) * t, z: v.z[i] + (v.z[i + 1] - v.z[i]) * t };
      };
      const chao = (q) => d.heightAt(q.x, q.z);
      // da ponta mais baixa para a mais alta
      const vira = chao(at(L)) < chao(at(0));
      const pos = (s) => at(vira ? L - s : s);
      let s = 1;
      const p0 = pos(s);
      g.city.prime(p0.x, p0.z);
      P.teleport(new V(p0.x, chao(p0) + 1.05, p0.z));
      g.physics.step();
      let melhor = s, parado = 0, preso = null, passos = 0;
      for (let k = 0; k < 60 * (6 + L / 2); k++) {
        const p = P.body.translation();
        while (s < L && Math.hypot(pos(s).x - p.x, pos(s).z - p.z) < 1.1) s += 0.25;
        if (s >= L - 0.6) break;
        const q = pos(s);
        g.input.setVirtualMove(0, 1, true);
        P.update(dt, g.input, Math.atan2(-(q.x - p.x), -(q.z - p.z)));
        g.physics.step();
        if (k % 8 === 0) g.city.update(p.x, p.z, p.y);
        passos++;
        if (s > melhor + 0.2) { melhor = s; parado = 0; } else if (++parado > 150) {
          preso = `x ${p.x.toFixed(1)} y ${(p.y - 0.89).toFixed(2)} z ${p.z.toFixed(1)}, a ${s.toFixed(0)} de ${L.toFixed(0)} m (chão ${chao(p).toFixed(2)})`;
          break;
        }
      }
      if (!preso && s < L - 0.6) preso = `demorou demais: ${s.toFixed(0)} de ${L.toFixed(0)} m`;
      out.push({ id: v.id, nome: v.nome ?? '', tipo: v.tipo, L: Math.round(L), sobe: +(chao(pos(L)) - chao(pos(0))).toFixed(1), seg: +(passos / 60).toFixed(0), preso });
    }
    g.input.setVirtualMove(0, 0, false);
    return out;
  }, [filtro, parte, partes]);
  const presos = res.filter((r) => r.preso);
  for (const r of presos) console.log('PRESO', JSON.stringify(r));
  console.log(`${res.length} caminhos a pé (${Math.round(res.reduce((a, r) => a + r.L, 0))} m), ${res.length - presos.length} completos, ${presos.length} com problema`);
  console.log('erros', erros);
  await browser.close();
  process.exit(presos.length || erros.length ? 1 : 0);
})();
