// A memória numa viagem longa: dá voltas iguais pela cidade (ruas, lojas por dentro) e compara o que
// ficou guardado no fim de cada volta. Se cresce toda volta, alguma coisa não é devolvida.
// uso: node memoria.cjs [voltas] [rua | lojas | crime]
const { chromium } = require('playwright');
(async () => {
  const voltas = +(process.argv[2] ?? 4), so = process.argv[3] ?? 'rua';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
  const c = await b.newContext({ viewport: { width: 200, height: 100 }, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.tap('.ov-ir');
  await p.waitForTimeout(400);
  await p.evaluate(async () => {
    window.requestAnimationFrame = (q) => { if (q.toString().includes('quadro')) window.F = q; else setTimeout(() => q(performance.now()), 0); return 0; };
    for (let i = 0; i < 300 && !window.F; i++) await new Promise((r) => setTimeout(r, 50));
    window.T = performance.now();
    window.anda = async (n) => { for (let i = 0; i < n; i++) { F((T += 50)); if (i % 8 === 7) await new Promise((r) => setTimeout(r, 0)); } };
    __game.needs.update = () => {};
  });
  const r = [];
  for (let v = 0; v < voltas; v++) {
    r.push(await p.evaluate(async (so) => {
      const g = __game, V = g.player.position.constructor, I = g.servicos.interiores;
      const vai = (x, z) => { g.player.teleport(new V(x, g.cityData.pisoEm(x, z) + 1, z)); g.cam.snap(); };
      g.clock.minutes = (2 * 24 + 10) * 60;
      if (so === 'lojas') {
        const tipos = ['roupas', 'farmacia', 'bar', 'pizzaria', 'hotel', 'locadora', 'salao', 'mercadinho'];
        for (const t of tipos) {
          const s = g.servicos.lista.find((q) => q.tipo === t && q.portas.length);
          if (!s) continue;
          const d = s.portas[0];
          vai(d.x + Math.cos(d.ang) * 3, d.z + Math.sin(d.ang) * 3);
          await anda(14);
          I.poe(s, d);
          await anda(6);
          I.volta();
          await anda(2);
        }
      } else if (so === 'crime') {
        vai(-4, 24);
        const A = g.crime.arsenal;
        A.ganha('pistola', 60);
        for (let i = 0; i < 12; i++) {
          const f = g.player.feet();
          const e = A.gente.da({ skin: '#8a5a3a', hair: '#1a1a1a', outfit: { name: 'x', shirt: '#fff', stripe: '#000', shorts: '#000', cap: null } }, f.x, f.z + 3, 0, 'assalto');
          A.saca('pistola');
          await anda(4);
          e.leva(200, f);
          await anda(8);
          A.guardaNaCintura();
          A.gente.limpa();
          g.crime.nivel = 4;
          await anda(14);
          g.crime.solta();
          await anda(4);
        }
      } else for (const [x, z] of [[0, 40], [-120, 0], [-300, -60], [-420, 160], [-200, 330], [40, 380], [260, 300], [420, 80], [330, -220], [120, -480], [-160, -330], [-20, -120]]) {
        vai(x, z);
        await anda(24);
      }
      vai(0, 40);
      await anda(40);
      for (let i = 0; i < 3; i++) { gc(); await new Promise((q) => setTimeout(q, 30)); }
      const m = g.renderer.info.memory;
      let n = 0; g.scene.traverse(() => n++);
      return { mb: Math.round(performance.memory.usedJSHeapSize / 1e5) / 10, formas: m.geometries, imagens: m.textures, objetos: n, corpos: g.physics.world.colliders.len(), sons: g.crime.ctx.audio.loops?.length };
    }, so));
    console.log(so, v + 1, JSON.stringify(r.at(-1)));
  }
  const [a, z] = [r[1] ?? r[0], r.at(-1)], n = Math.max(1, r.length - 2);
  const sobe = ['mb', 'formas', 'imagens', 'objetos', 'corpos'].filter((k) => (z[k] - a[k]) / n > { mb: 1.5, formas: 3, imagens: 2, objetos: 5, corpos: 5 }[k]);
  console.log(sobe.length ? `FALHOU: cresce a cada volta: ${sobe.join(', ')}` : 'tudo certo', erros);
  await b.close();
  process.exit(sobe.length || erros.length ? 1 : 0);
})();
