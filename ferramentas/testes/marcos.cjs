// Os marcos com o corpo do jogo: sobe a escadaria do morro da avenida até a porta da igreja e desce,
// toca o sino, vai do estacionamento até o vidro do shopping, entra no ferro-velho e separa sucata até o
// limite do dia, sobe no píer, vai até a ponta, empurra o guarda-corpo para todos os lados, pesca e volta;
// e passa com o Fusquete pelo portão do ferro-velho e pelo estacionamento.
// uso: node marcos.cjs [escada|igreja|patio|pier] [celular]   (sem parte: todas; cada uma leva de 20 s a 1 min)
const { chromium } = require('playwright');
(async () => {
  const cel = process.argv.includes('celular');
  const parte = ['escada', 'igreja', 'patio', 'pier'].find((q) => process.argv.includes(q)) ?? '';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 200 }, ...(cel ? { isMobile: true, hasTouch: true } : {}) });
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => (m.type() === 'error' ? erros.push(m.text().slice(0, 300)) : /^(OK    |FALHOU)/.test(m.text()) && console.log(m.text())));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(300);
  const res = await page.evaluate(async (parte) => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game, d = g.cityData, P = g.player, dt = 1 / 60;
    const V = P.root.position.constructor;
    const out = [];
    const diz = (ok, nome, info = '') => { out.push([ok, nome, info]); console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${info ? ` (${info})` : ''}`); };
    const M = 24 * 60;
    const roda = (q) => !parte || parte === q;
    P.speedMul = 1;
    g.needs.flags.add('desmaio');
    const poe = (x, z, y) => {
      g.city.prime(x, z);
      P.teleport(new V(x, (y ?? d.heightAt(x, z)) + 1.05, z));
      g.physics.step();
    };
    const pe = () => { const p = P.body.translation(); return { x: p.x, y: p.y - 0.9, z: p.z }; };
    const anda = (x, z, seg, cada) => {
      let melhor = Infinity, parado = 0;
      for (let k = 0; k < seg * 60; k++) {
        const p = pe();
        const r = Math.hypot(x - p.x, z - p.z);
        if (r < 0.5 || cada?.(p) === false) break;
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
    /** Anda por uma lista de pontos; devolve quanto faltou no primeiro que não alcançou. */
    const trilha = (pts, seg = 25) => { for (const [i, q] of pts.entries()) { const r = anda(q[0], q[1], seg); if (r > 1.2) return `parou no ponto ${i} (${pe().x.toFixed(1)},${pe().z.toFixed(1)}), faltou ${r.toFixed(1)} m`; } return ''; };
    const usa = (nome) => g.ix.list.filter((q) => q.name === nome);
    const espera = (ms) => new Promise((r) => setTimeout(r, ms));
    /** Usa a ação cujo nome começa assim; espera a tela escurecer e voltar. */
    const faz = async (nome, acao, tempo = 0) => {
      const a = usa(nome)[0]?.actions().find((q) => q.label.startsWith(acao));
      if (!a) return false;
      const h = g.clock.minutes;
      // (descansado: o relógio pulou um dia, e com fome ele desmaiaria)
      for (const k of ['fome', 'sede', 'energia', 'higiene', 'diversao']) g.needs[k] = 90;
      Object.assign(g.needs, { calor: 20, starving: 0 });
      a.run();
      // (a tela escurece, o relógio pula e ela volta)
      for (let k = 0; tempo && k < 60 && g.clock.minutes === h; k++) await espera(100);
      if (tempo) await espera(tempo);
      return true;
    };
    g.clock.minutes = M + 10 * 60;

    // ------ a escadaria do morro
    const eixo = (id, sobe) => {
      const v = d.vias.find((q) => q.id === id), L = v.s[v.s.length - 1], pts = [], p = {};
      for (let s = 1; s < L; s += 4) { d.viaPoint(v, s, p); pts.push([p.x, p.z]); }
      d.viaPoint(v, L - 0.5, p);
      pts.push([p.x, p.z]);
      // (quem sobe e quem desce se cruzam: anda um pouco para o lado)
      const lado = pts.map((q, i) => { const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [q[0] - ((b[1] - a[1]) / l) * 0.6, q[1] + ((b[0] - a[0]) / l) * 0.6]; });
      return d.heightAt(...pts[0]) < d.heightAt(...pts[pts.length - 1]) === sobe ? lado : lado.reverse();
    };
    const I = { x: 265.8, z: -491.3, a: 1.4 };
    const naI = (u, v) => [I.x + Math.cos(I.a) * u - Math.sin(I.a) * v, I.z + Math.sin(I.a) * u + Math.cos(I.a) * v];
    if (roda('escada')) for (const id of ['morro_desce0_19', 'morro_desce0_50', 'morro_desce0_55']) {
      const pts = eixo(id, true);
      poe(...pts[0]);
      const y0 = pe().y;
      const f = trilha(pts.slice(1));
      const y1 = pe().y;
      const g2 = f ? '' : trilha([...pts].reverse().slice(1));
      diz(!f && !g2 && y1 - y0 > 1, `${id}: sobe e desce os degraus`, f || g2 || `subiu ${(y1 - y0).toFixed(1)} m`);
    }
    if (roda('igreja')) {
    poe(...naI(13.5, 0));
    const ff = trilha([naI(9, 0), naI(5, 0), naI(3.6, 0)]);
    const alto = pe().y;
    diz(!ff && Math.abs(alto - 39.75) < 0.25, 'igreja: do anel até a porta', ff || `piso em ${alto.toFixed(2)}`);
    const s51 = g.servicos.lista.find((s) => s.id === 51);
    diz(s51.portas.length === 1 && Math.hypot(s51.portas[0].x - naI(1.6, 0)[0], s51.portas[0].z - naI(1.6, 0)[1]) < 1.6, 'igreja: a porta está no alto do morro', JSON.stringify(s51.portas[0] && [s51.portas[0].x.toFixed(1), s51.portas[0].z.toFixed(1)]));
    let caiu = 0;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      // (o vão da escadaria é aberto)
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.6) continue;
      poe(...naI(i % 2 ? 4.6 : -3, i % 2 ? 3.4 * Math.sign(Math.sin(a) || 1) : 4.6 * Math.sign(Math.sin(a) || 1)), 39.8);
      const p = pe();
      const [q, w] = [naI(Math.cos(a) * 20, Math.sin(a) * 20), p.y];
      anda(q[0], q[1], 5);
      if (pe().y < w - 1.2) caiu++;
    }
    diz(!caiu, 'igreja: o guarda-corpo do adro segura', caiu ? `caiu ${caiu} vezes` : '');
    diz(await faz('Corda do sino', 'Puxar'), 'igreja: toca o sino');

    }

    if (roda('patio')) {
    // ------ shopping
    poe(1086, 65);
    const fs = trilha([[1093, 66], [1093, 84], [1106, 88], [1110, 87]]);
    const cartaz = usa('Shopping Bairro Real')[0];
    const perto = cartaz ? Math.hypot(cartaz.pos.x - pe().x, cartaz.pos.z - pe().z) : 99;
    diz(!fs && perto < 2.6 && !!cartaz.actions().length, 'shopping: da rua até o cartaz no vidro', fs || `${perto.toFixed(1)} m do cartaz`);

    // ------ ferro-velho
    poe(-296, 270.4);
    const fv = trilha([[-290, 270.4], [-272, 273], [-257.4, 280.4]]);
    diz(!fv, 'ferro-velho: entra andando pelo portão', fv);
    const monte = usa('Monte de sucata')[0];
    diz(Math.hypot(monte.pos.x - pe().x, monte.pos.z - pe().z) < 3.5, 'ferro-velho: chega no monte');
    const antes = g.wallet.cents;
    let vezes = 0;
    for (; vezes < 6; vezes++) if (!(await faz('Monte de sucata', 'Separar', 2300))) break;
    diz(vezes === 3, 'ferro-velho: três vezes por dia', `fez ${vezes}, ganhou R$ ${((g.wallet.cents - antes) / 100).toFixed(2)}`);
    diz(g.wallet.cents - antes > 800, 'ferro-velho: o Biu paga');
    g.clock.minutes = 6 * M + 10 * 60;
    diz(g.clock.weekday !== 0 || !usa('Monte de sucata')[0].actions().length, 'ferro-velho: domingo fechado');

    }

    if (roda('pier')) {
    // ------ píer
    const W = { x: 1811.5, z: -88.2, dx: 0.94, dz: -0.341 };
    const noP = (u, v) => [W.x + W.dx * u - W.dz * v, W.z + W.dz * u + W.dx * v];
    g.clock.minutes = 2 * M + 10 * 60;
    poe(...noP(-7, 0));
    let baixo = Infinity;
    const fp = trilha([noP(0.5, 0), noP(30, 0.4), noP(62, 0), noP(65.5, -4.6), noP(75.5, -1.2)], 45);
    const py = pe().y;
    diz(!fp && Math.abs(py - (-14.59 + 2.45)) < 0.2, 'píer: da areia até a ponta', fp || `tablado em ${py.toFixed(2)}`);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      poe(...noP(i % 2 ? 73 : 25, 0), -12.1);
      const q = noP((i % 2 ? 73 : 25) + Math.cos(a) * 16, Math.sin(a) * 16);
      anda(q[0], q[1], 6);
      baixo = Math.min(baixo, pe().y);
    }
    diz(baixo > -12.6, 'píer: o guarda-corpo segura para todos os lados', `mais baixo ${baixo.toFixed(2)}`);
    poe(...noP(72, 0), -12.1);
    const vt = trilha([noP(66, -4.6), noP(62, 0), noP(2, 0), noP(-5, 0)], 45);
    diz(!vt, 'píer: volta para a areia', vt);
    // (a pescaria mesmo é testada em pesca.cjs)
    const varas = g.ix.list.filter((q) => q.actions().some((a) => a.label === 'Pescar') && Math.hypot(q.pos.x - noP(72, 0)[0], q.pos.z - noP(72, 0)[1]) < 15).length;
    diz(varas === 3, 'píer: três lugares de pescar', `${varas} lugares`);
    const banco = usa('Banco do píer');
    diz(banco.length === 12, 'píer: os bancos', `${banco.length} lugares`);

    }

    if (roda('patio')) {
    // ------ de carro: o portão do ferro-velho e o estacionamento, sem bater em nada
    const F = P.root.position.constructor && g.physics;
    const livre = (nome, x0, z0, x1, z1, meia) => {
      const L = Math.hypot(x1 - x0, z1 - z0), bate = [];
      g.city.prime(x0, z0);
      g.city.update(x0, z0, d.heightAt(x0, z0));
      F.step();
      for (let s = 0; s <= L; s += 1) for (const o of [-meia, 0, meia]) {
        const [x, z] = [x0 + ((x1 - x0) * s) / L - ((z1 - z0) / L) * o, z0 + ((z1 - z0) * s) / L + ((x1 - x0) / L) * o];
        const y = d.heightAt(x, z);
        const r = F.world.castRay(new F.R.Ray({ x, y: y + 2.4, z }, { x: 0, y: -1, z: 0 }), 2.0, true);
        if (r) bate.push(`${x.toFixed(1)},${z.toFixed(1)}`);
      }
      diz(!bate.length, nome, bate.slice(0, 4).join(' '));
    };
    livre('ferro-velho: caminhão passa no portão e na balança', -296, 269.6, -268, 269.6, 1.3);
    livre('shopping: carro entra no estacionamento', 1084, 65, 1098, 65, 1.1);
    livre('shopping: corredor do estacionamento', 1097.5, 62, 1097.5, 118, 1.1);
    }
    return out;
  }, parte);
  const ruim = res.filter((r) => !r[0]).length;
  console.log(ruim || erros.length ? `${ruim} com problema` : 'tudo certo');
  console.log('erros', erros);
  await browser.close();
  process.exit(ruim || erros.length ? 1 : 0);
})();
