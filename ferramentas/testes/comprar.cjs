// Lojas de veículos e barcos de aluguel: comprar todos, sair rodando, salvar e voltar; roubado largado some.
// uso: node comprar.cjs [pasta das fotos ou -] [bicicletas,motos | carros | resto]   (sem nada, tudo)      URL_JOGO=http://localhost:4173/?sem-abertura
const { chromium } = require('playwright');
const pasta = process.argv[2] === '-' ? undefined : process.argv[2];
const partes = process.argv[3]?.split(',');
const faz = (q) => !partes || partes.includes(q);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 809, height: 364 }, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  let ruins = 0;
  const ok = (nome, sim, mais = '') => { if (!sim) ruins++; console.log(`${sim ? 'ok   ' : 'RUIM '} ${nome} ${typeof mais === 'string' ? mais : JSON.stringify(mais)}`); };
  await p.addInitScript(() => {
    let T = 0, q = [];
    window.requestAnimationFrame = (f) => q.push(f);
    window.F = (n = 1) => { for (let i = 0; i < n; i++) { T += 33.3; const l = q; q = []; for (const f of l) f(T); } };
  });
  await p.goto(process.env.URL_JOGO ?? 'http://localhost:4173/?sem-abertura');
  for (let i = 0; i < 600; i++) { await p.waitForTimeout(80); if (await p.evaluate(() => { F(1); return !!(window.__game && document.getElementById('hud-overlay')); })) break; }
  await p.evaluate(() => {
    document.querySelector('.ov-ir').click(); F(3);
    const g = __game; g.clock.minutes = 10 * 60;
    // (sem desenhar: a conta fica muito mais rápida)
    const desenha = g.renderer.render.bind(g.renderer);
    window.pinta = (sim) => (g.renderer.render = sim ? desenha : () => undefined);
    pinta(false);
    window.vai = (x, z) => { g.city.prime(x, z); g.player.teleport(g.player.position.clone().set(x, g.cityData.heightAt(x, z) + 1, z)); g.cam.snap(); F(12); };
    window.na = (l, u, v) => [l.x + Math.cos(l.ang) * u - Math.sin(l.ang) * v, l.z + Math.sin(l.ang) * u + Math.cos(l.ang) * v];
    window.clica = (i) => [...document.querySelectorAll('.escolha:not(.hidden) .opcao button')][i].click();
  });
  // sem dinheiro não leva
  const lojas = await p.evaluate(() => __game.lojasDeVeiculos.todas.map((o) => ({ x: o.l.x, z: o.l.z, ang: o.l.ang, tipo: o.l.tipo, vendas: o.l.vendas.map((q) => [q.modelo, q.preco]) })));
  ok('sem dinheiro não compra', await p.evaluate((l) => { vai(...na(l, -2, 4)); __game.lojasDeVeiculos.lista(__game.lojasDeVeiculos.todas[0].l, __game.lojasDeVeiculos.todas[0].s); clica(1); return !__game.meus.todos.size && __game.wallet.cents === 3750; }, lojas[0]));
  await p.evaluate(() => { __game.escolha.close(); __game.dev.liga(true, true, true); });
  for (const [i, l] of lojas.entries()) {
    if (!faz(l.tipo)) continue;
    // chegando pela rua, de frente para o veículo exposto, dá para comprar (com e sem a mira)
    const chega = await p.evaluate(([l, i]) => {
      const g = __game, foi = [];
      for (const q of g.lojasDeVeiculos.todas[i].l.vendas) for (const mira of [false, true]) {
        g.poeMira(mira);
        const eu = na(l, q.onde[0] + { bicicletas: 1.5, motos: 1.6, carros: 0 }[l.tipo] + (l.tipo === 'carros' ? (q.modelo === 'ht100' ? 3.1 : 2.75) : 0), q.onde[1]);
        const la = na(l, q.onde[0], q.onde[1]);
        vai(...eu);
        const r = Math.atan2(la[0] - eu[0], la[1] - eu[1]);
        g.player.facing = r;
        g.cam.yaw = r + Math.PI; g.cam.pitch = -0.2; F(6);
        const it = g.ix.current;
        foi.push([q.modelo, mira, it && Math.hypot(it.pos.x - la[0], it.pos.z - la[1]) < 0.2 ? it.actions()[0].label : `outro: ${it?.name ?? '-'}`]);
      }
      g.poeMira(false);
      return foi;
    }, [l, i]);
    ok(`${l.tipo}: compra chegando pela frente`, chega.every((q) => q[2].startsWith('Comprar')), chega.filter((q) => !q[2].startsWith('Comprar')));
    for (const [k, [modelo, preco]] of l.vendas.entries()) {
      const r = await p.evaluate(([l, i, k, modelo]) => {
        const g = __game;
        vai(...na(l, -1.4, 4));
        const o = g.lojasDeVeiculos.todas[i];
        g.lojasDeVeiculos.lista(o.l, o.s); clica(k); clica(k % 5); F(4);
        const v = g.meus.tem(modelo);
        if (!v) return null;
        const longe = Math.hypot(v.position.x - l.x, v.position.z - l.z);
        const f = v.position.clone().addScaledVector(v.left(), v.spec.half[0] + 0.6);
        vai(f.x, f.z);
        const quais = v.item.actions().map((q) => q.label);
        v.item.actions()[0]?.run();
        F(150);
        const era = v.position.clone();
        g.input.press('KeyW'); F(75); g.input.release('KeyW');
        const andou = v.position.distanceTo(era);
        const dirige = v.driven;
        const kmh = Math.round(v.speed * 3.6);
        g.player.standUp(); F(5);
        // guarda numa fila longe da porta
        const [x, z] = na(l, 11.5, -40 + k * 6);
        v.place(v.position.clone().set(x, g.cityData.heightAt(x, z) + 0.2, z), 0); F(5);
        return { dirige, quais, andou: +andou.toFixed(1), kmh, longe: +longe.toFixed(1), cor: v.cor };
      }, [l, i, k, modelo]);
      ok(`comprou ${modelo}`, r && r.dirige && r.andou > 2.5 && r.longe < 13, r);
    }
    if (pasta) { await p.evaluate((l) => { vai(...na(l, 12, 0)); __game.cam.yaw = Math.atan2(Math.cos(l.ang), Math.sin(l.ang)); __game.cam.snap(); F(18); pinta(true); F(2); pinta(false); }, l); await p.screenshot({ path: `${pasta}/loja-${l.tipo}.png` }); }
  }
  const quantos = lojas.filter((l) => faz(l.tipo)).flatMap((l) => l.vendas).length;
  ok('um de cada', await p.evaluate(() => __game.meus.todos.size) === quantos, `${quantos}`);
  ok('dinheiro de verdade intacto', await p.evaluate(() => __game.wallet.guarda().dinheiro) === 3750);
  // salvar e voltar
  const s = await p.evaluate(() => {
    const g = __game;
    const antes = [...g.meus.todos.keys()].map((v) => [v.id, v.cor, v.position.x, v.position.z]);
    const foto = JSON.parse(JSON.stringify(g.salvo.foto()));
    for (const v of [...g.meus.todos.keys()]) v.place(v.position.clone().add({ x: 9, y: 0, z: 9 }), 1);
    g.meus.volta(foto.partes.comprados); g.garage.volta(foto.partes.veiculos); g.garage.cores.volta(foto.partes.pintura); F(4);
    const ruins = antes.filter(([id, cor, x, z]) => { const v = g.garage.list.find((q) => q.id === id); return !v || v.cor !== cor || Math.hypot(v.position.x - x, v.position.z - z) > 0.6; });
    g.meus.volta({}); const vazio = !g.meus.todos.size && !g.garage.list.some((v) => v.id.startsWith('meu-'));
    g.meus.volta({ lista: [['viatura', '#ffffff'], ['fusca', 'x'], 3, ['unico', '#ffffff'], ['unico', '#000000']] });
    const lixo = g.meus.todos.size === 1; g.meus.volta({});
    return { ruins, vazio, lixo };
  });
  ok('salva lugar e cor', !s.ruins.length, s.ruins); ok('jogo novo não tem comprados', s.vazio); ok('salvo estragado não quebra', s.lixo);
  if (faz('resto')) {
  // barcos: só aluguel, e o da praia anda
  const barcos = await p.evaluate(() => {
    const g = __game; const o = {};
    for (const id of ['jetski-praia', 'lancha-praia']) {
      const v = g.garage.list.find((q) => q.id === id);
      vai(v.position.x - 3 * Math.sin(v.heading), v.position.z - 3 * Math.cos(v.heading));
      const pedidos = v.tranca().map((a) => a.label);
      g.servicos.barcos.aluga(id); F(3);
      const a = v.item.actions(); a[0]?.run(); F(150);
      const era = v.position.clone(); const dirige = v.driven;
      g.input.press('KeyW'); F(120); g.input.release('KeyW');
      o[id] = { pedidos, dirige, andou: +v.position.distanceTo(era).toFixed(1), falta: +(v.nivel - g.cityData.heightAt(v.position.x, v.position.z)).toFixed(1) };
      g.player.standUp(); F(3); g.garage.driving = null;
    }
    return o;
  });
  for (const [id, r] of Object.entries(barcos)) ok(`${id}: aluga e navega`, r.dirige && r.andou > 8 && r.pedidos.length === 1 && r.pedidos[0].startsWith('Alugar'), r);
  // roubado largado some; perto, fica
  const roubo = await p.evaluate(() => {
    const g = __game; vai(0, 34);
    const v = g.crime.roubo.nasce('golaco', '#123456', g.player.position.clone().set(4, 0.3, 44), 0, false);
    F(10); const perto = g.crime.roubados.has(v);
    vai(0, 300); F(10);
    return { perto, longe: g.crime.roubados.has(v) };
  });
  ok('roubado some longe', roubo.perto && !roubo.longe, roubo);
  }
  ok('sem erros', !erros.length, erros.slice(0, 4));
  console.log(ruins ? `FALHOU (${ruins})` : 'tudo certo');
  await b.close();
  process.exit(ruins ? 1 : 0);
})().catch((e) => { console.log('PROBLEMA', e.message); process.exit(1); });
