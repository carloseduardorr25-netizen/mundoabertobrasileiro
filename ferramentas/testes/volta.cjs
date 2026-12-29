// Teste rápido de cada veículo em uma rua só (a Rua do Calçamento): as mãos e os pés alcançam os
// apoios, entra e sai pelos dois lados com a animação, vai para a frente, freia, dá ré e dobra para
// os dois lados. Só a física, sem desenhar: leva poucos segundos por veículo.
// uso: node volta.cjs [id,id,...] [parte/partes]  (sem id, ou com "todos": a garagem inteira)
const { chromium } = require('playwright');
(async () => {
  const pedidos = process.argv[2] && process.argv[2] !== 'todos' ? process.argv[2].split(',') : null;
  const [parte, partes] = (process.argv[3] ?? '1/1').split('/').map(Number);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text().slice(0, 300)));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('#hud-overlay');
  await p.waitForTimeout(300);
  const ids = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    g.city.prime(0, 50, 120);
    // (os barcos e o helicóptero têm o teste deles: agua-ar.cjs)
    return ['bicicleta', 'fusca', 'magrela18', 'magrelaMotor', 'cinquentinha', 'popinha', 'titania125', 'titania150', 'trovao', 'motoGas', 'motoAgua', 'unico', 'golaco', 'kombosa', 'opalino', 'santino', 'viatura', 'ambulancia', 'ht100', 'bombeiros', 'ht1600', 'carreta', 'circular', 'escolar'];
  });
  let ruim = 0;
  for (const id of (pedidos ?? ids).filter((_, i) => i % partes === parte - 1)) {
    const r = await p.evaluate((id) => {
      const g = window.__game;
      const V = g.player.position.constructor;
      const v = g.pega(id);
      const mao = { x: 0, y: 0, freio: false };
      const input = { move: () => ({ x: mao.x, y: mao.y }), isDown: (k) => k === 'Space' && mao.freio, wasPressed: () => false };
      const passa = (seg, x = 0, y = 0, freio = false) => {
        Object.assign(mao, { x, y, freio });
        for (let i = 0; i < seg * 60; i++) {
          v.step(1 / 60, input, 1);
          g.physics.step();
          v.syncVisual(1 / 60);
          g.player.syncVisual(1);
        }
      };
      const fora = [];
      const dados = {};
      // os compridos começam mais para a frente (longe dos que estão parados na rua) e precisam de mais tempo para dobrar
      const comprido = !!v.spec.eixos;
      const z0 = comprido ? 66 : 38;
      const poe = () => {
        g.player.standUp();
        v.place(new V(0.2, g.cityData.heightAt(0.2, z0) + 0.15, z0), 0);
        passa(0.4);
      };
      // alcance das mãos e dos pés, reto e virado
      poe();
      v.enter();
      const longe = (osso, ponta, q) => osso.localToWorld(new V(...ponta)).distanceTo(v.group.localToWorld(new V(...q).add(v.spec.seat))) * 100;
      const { look } = g.player;
      let pior = 0;
      const virou = v.steer;
      for (const vira of [0, 0.3, -0.3]) {
        v.steer = vira;
        v.syncVisual(0);
        for (let i = 0; i < 60; i++) g.player.poseVisual(g.player.anchor);
        g.scene.updateMatrixWorld(true);
        const a = v.feito.apoio(v.spec.seat);
        const d = [longe(look.elbowR, [0, -0.315, 0], a.maos[0]), longe(look.elbowL, [0, -0.315, 0], a.maos[1]), longe(look.footR, [0, -0.06, 0.09], a.pes[0]), longe(look.footL, [0, -0.06, 0.09], a.pes[1])];
        if (Math.max(...d) > 3) fora.push(`apoio longe (vira ${vira}): ${d.map((q) => q.toFixed(1))} cm`);
        pior = Math.max(pior, ...d);
      }
      dados.alcance = `${pior.toFixed(1)} cm`;
      v.steer = virou;
      v.leave();
      // entra e sai pelos dois lados, com a animação
      for (const lado of v.lados) {
        poe();
        const q = v.position.addScaledVector(v.left(), lado * Math.max(1.6, v.spec.half[0] + 0.8)).addScaledVector(v.forward(), comprido ? v.meioDaPorta : 0);
        g.player.teleport(q.setY(q.y + 1));
        g.player.root.position.copy(q.setY(q.y - 1));
        v.entra();
        if (!v.cena) fora.push(`sem animação de entrar (lado ${lado})`);
        passa(5.5);
        if (!v.driven || v.cena) fora.push(`não entrou (lado ${lado})`);
        v.sai();
        if (!v.cena) fora.push(`sem animação de sair (lado ${lado})`);
        passa(4.4);
        if (v.driven) fora.push(`não saiu (lado ${lado})`);
        const d = g.player.root.position.distanceTo(comprido ? v.piso(0, v.meioDaPorta) : v.position);
        if (d > 2.6 || d < 0.4) fora.push(`saiu longe: ${d.toFixed(2)} m`);
      }
      // anda
      poe();
      v.enter();
      passa(2.6, 0, 1);
      dados.kmh = Math.round(v.kmh());
      const z1 = v.position.z;
      if (z1 - z0 < 5) fora.push(`andou só ${(z1 - z0).toFixed(1)} m`);
      passa(3, 0, 0, true);
      if (Math.abs(v.speed) > 0.1) fora.push('não freou');
      const z2 = v.position.z;
      passa(2.5, 0, -1);
      if (z2 - v.position.z < 0.6) fora.push(`ré só ${(z2 - v.position.z).toFixed(2)} m`);
      passa(0.6, 0, 0, true);
      for (const [nome, x] of [['direita', 1], ['esquerda', -1]]) {
        poe();
        v.enter();
        passa(comprido ? 1.8 : 1.1, 0, 1);
        const h = v.heading;
        passa(comprido ? 1.6 : 0.9, x, 0.4);
        const g1 = ((h - v.heading) * 180) / Math.PI;
        dados[nome] = `${Math.round(Math.abs(g1))}°`;
        if (g1 * x < 12) fora.push(`quase não dobrou para a ${nome}: ${g1.toFixed(0)}°`);
        passa(1.5, 0, 0, true);
      }
      v.leave();
      g.player.standUp();
      v.place(new V(-56.1, 0.2, 30), 0);
      return { fora, dados };
    }, id);
    if (r.fora.length) ruim++;
    console.log(id.padEnd(14), Object.entries(r.dados).map(([k, q]) => `${k} ${q}`).join('  '), r.fora.length ? `<< ${r.fora.join('; ')}` : 'ok');
  }
  console.log('erros', JSON.stringify(erros), ruim ? `FALHOU: ${ruim}` : 'tudo certo');
  await b.close();
  process.exit(ruim || erros.length ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message); process.exit(1); });
