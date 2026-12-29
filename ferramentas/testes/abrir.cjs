// Cada porta e tampa de cada carro: o aviso aparece, a mão acompanha a ponta, abre, fecha e a pessoa
// fica livre. Também confere a sirene da viatura e o letreiro do táxi. Só a física, sem desenhar.
// uso: node abrir.cjs [parte/partes]
const { chromium } = require('playwright');
(async () => {
  const [parte, partes] = (process.argv[2] ?? '1/1').split('/').map(Number);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text().slice(0, 300)));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('#hud-overlay');
  await p.waitForTimeout(300);
  const linhas = await p.evaluate(([parte, partes]) => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    const V = g.player.position.constructor;
    g.needs.update = () => {};
    g.city.prime(0, 50, 120);
    const { player } = g;
    const { look } = player;
    const out = [];
    const palma = (i) => (i ? look.elbowL : look.elbowR).localToWorld(new V(0, -0.315, 0));
    const carros = ['fusca', 'magrela18', 'magrelaMotor', 'cinquentinha', 'popinha', 'titania125', 'titania150', 'trovao', 'motoGas', 'motoAgua', 'unico', 'golaco', 'kombosa', 'opalino', 'santino', 'viatura', 'ambulancia', 'ht100', 'bombeiros', 'ht1600', 'carreta', 'circular', 'escolar'].map(g.pega).filter((v) => v.feito.ficha.abre);
    for (const v of carros.filter((_, i) => i % partes === parte - 1)) {
      const passa = (s, cada) => {
        for (let i = 0; i < s * 60; i++) {
          v.step(1 / 60, null, 1);
          g.physics.step();
          v.syncVisual(1 / 60);
          player.syncVisual(1);
          player.root.updateMatrixWorld(true);
          if (cada && cada() === false) return i / 60;
        }
        return s;
      };
      const mundo = (x, y, z) => new V(x, y, z).applyQuaternion(v.group.quaternion).add(v.group.position);
      v.place(new V(0.2, g.cityData.heightAt(0.2, 44) + 0.1, 44), 0);
      passa(0.4);
      for (const q of v.feito.ficha.abre) {
        const [x, z] = q.lugar;
        for (const abre of [true, false]) {
          const onde = mundo(x * 1.12, 0.1, z * (x ? 1 : 1.04));
          player.standUp();
          player.teleport(onde.setY(onde.y + 1));
          player.root.position.copy(onde.setY(onde.y - 1));
          player.syncVisual(1);
          const alvo = mundo(x ? x * 0.5 : 0, 0, x ? z : z * 0.5).sub(player.root.position);
          player.facing = Math.atan2(alvo.x, alvo.z);
          g.ix.update(1 / 60, player.feet(), player.facing);
          const acoes = g.ix.current?.actions().map((a) => a.label) ?? [];
          const k = acoes.findIndex((l) => l.endsWith(q.artigo) && l.startsWith(abre ? 'Abrir' : 'Fechar'));
          const erro = [];
          if (k < 0) erro.push(`aviso errado: ${acoes}`);
          else g.ix.trigger(k);
          if (!v.cena) erro.push('sem animação');
          let mao = 0;
          let salto = 0;
          let antes = null;
          // só entre pegar e soltar
          const [h0, h1] = q.corre ? [0.4, 1.1] : x ? [0.34, q.folha ? 0.45 : 0.68] : [0.38, Math.min(0.98, q.solta ?? 1)];
          const seg = passa(7, () => {
            const c = v.cena;
            if (!c) return false;
            if (antes) salto = Math.max(salto, player.root.position.distanceTo(antes));
            antes = player.root.position.clone();
            if (!c.anda && c.t > h0 && c.t < h1) {
              // (porta de duas folhas: cada mão na sua; a do ônibus se empurra perto do meio)
              const onde = x ? (q.folha ? [[q.ponta[0], q.ponta[2] + 0.12, q.peca], [q.ponta[0], q.ponta[2] - 0.12, q.folha]] : [[q.ponta[0], q.ponta[2], q.peca]]) : [[Math.abs(q.ponta[0]), q.ponta[2], q.peca], [-Math.abs(q.ponta[0]), q.ponta[2], q.folha ?? q.peca]];
              const ds = onde.flatMap(([px, pz, peca]) => [0, 1].map((i) => palma(i).distanceTo(new V(px, q.ponta[1], pz).applyMatrix4(v.feito.pecas[peca]).applyQuaternion(v.group.quaternion).add(v.group.position))));
              mao = Math.max(mao, Math.min(...ds));
            }
            return true;
          });
          passa(0.3);
          if (v.tampas[q.qual].abre !== Number(abre)) erro.push(`ficou em ${v.tampas[q.qual].abre}`);
          if (mao > 0.14) erro.push('mão longe da ponta');
          if (salto > 0.1) erro.push(`pulo de ${(salto * 100).toFixed(0)} cm`);
          if (player.anchor || !player.fits(player.root.position.clone())) erro.push('pessoa presa');
          out.push(`${erro.length ? 'FALHA' : 'OK   '} ${v.id.padEnd(9)} ${(abre ? 'abre  ' : 'fecha ') + q.artigo} — ${seg.toFixed(1)} s, mão a até ${(mao * 100).toFixed(0)} cm ${erro.join('; ')}`);
        }
      }
      // andando, tudo bate e fecha
      for (const t of Object.values(v.tampas)) t.alvo = t.abre = 1;
      v.enter();
      const input = { move: () => ({ x: 0, y: 1 }), isDown: () => false, wasPressed: () => false };
      for (let i = 0; i < 150; i++) { v.step(1 / 60, input, 1); g.physics.step(); v.syncVisual(1 / 60); }
      const aberto = Object.values(v.tampas).reduce((s, t) => s + t.abre, 0);
      const noite = () => { v.syncVisual(0); return v.feito.acesos.y; };
      if (v.feito.ficha.letreiro) {
        const antes = g.clock.minutes;
        g.clock.minutes = 1440 + 20 * 60;
        const n = noite();
        g.clock.minutes = 1440 + 12 * 60;
        const d = noite();
        g.clock.minutes = antes;
        out.push(`${n > 0 && d === 0 ? 'OK   ' : 'FALHA'} ${v.id.padEnd(9)} letreiro aceso só de noite`);
      }
      if (v.feito.ficha.festa) {
        const acao = v.item.actions()[1];
        acao.run();
        let a = 0;
        let c = 0;
        const t0 = performance.now();
        while (performance.now() - t0 < 1200) { v.syncVisual(0); a = Math.max(a, v.feito.acesos.z); c = Math.max(c, v.feito.acesos.w); }
        const nome = v.item.actions()[1].label;
        out.push(`${acao.label === 'Ligar a festa' && nome === 'Desligar a festa' && a > 0 && c > 0 && v.somDaFesta.gain === 1 ? 'OK   ' : 'FALHA'} ${v.id.padEnd(9)} música e luzinhas da festa`);
        v.item.actions()[1].run();
      }
      if (v.feito.ficha.sirene) {
        const acao = v.item.actions()[1];
        acao.run();
        let a = 0;
        let c = 0;
        const t0 = performance.now();
        while (performance.now() - t0 < 1200) { v.syncVisual(0); a = Math.max(a, v.feito.acesos.z); c = Math.max(c, v.feito.acesos.w); }
        const nome = v.item.actions()[1].label;
        out.push(`${acao.label === 'Ligar a sirene' && nome === 'Desligar a sirene' && a > 0 && c > 0 && v.somDaSirene.on ? 'OK   ' : 'FALHA'} ${v.id.padEnd(9)} sirene pisca dos dois lados`);
      }
      v.speed = 0;
      v.leave();
      if (v.feito.ficha.sirene) { v.syncVisual(0); out.push(`${!v.sirene && !v.somDaSirene.on ? 'OK   ' : 'FALHA'} ${v.id.padEnd(9)} sirene desliga ao sair`); }
      player.standUp();
      out.push(`${aberto === 0 ? 'OK   ' : 'FALHA'} ${v.id.padEnd(9)} andando tudo fecha`);
      v.place(new V(-56.1, 0.2, 30), 0);
    }
    return out;
  }, [parte, partes]);
  console.log(linhas.join('\n'));
  const ruim = linhas.filter((l) => l.startsWith('FALHA')).length;
  console.log('erros', JSON.stringify(erros), ruim ? `FALHOU: ${ruim}` : 'tudo certo');
  await b.close();
  process.exit(ruim || erros.length ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message); process.exit(1); });
