// Tarefa "O aluguel do Seu Genival" (briga só de soco) e os veículos de prêmio, inclusive para quem já fez as missões.
// uso: node tarefas.cjs [pasta das fotos ou -]      URL_JOGO=http://localhost:4173/?sem-abertura
const { chromium } = require('playwright');
const pasta = process.argv[2] === '-' ? undefined : process.argv[2];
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
  });
  const foto = async (n) => { if (!pasta) return; await p.evaluate(() => { pinta(true); F(2); pinta(false); }); await p.screenshot({ path: `${pasta}/${n}.png` }); };
  // passa a conversa inteira, escolhendo sempre a primeira resposta
  const conversa = async (nome) => {
    const abriu = await p.evaluate(() => __game.palco.aberto);
    if (nome) { await p.evaluate(() => F(25)); await foto(nome); }
    for (let i = 0; i < 12 && (await p.evaluate(() => __game.palco.aberto)); i++) {
      await p.waitForTimeout(330); // (a tela ignora toque logo depois de abrir as respostas)
      await p.evaluate(() => {
        const t = document.querySelector('.conversa:not(.hidden)');
        (t?.querySelector('.cv-opcoes button') ?? t?.querySelector('.cv-pular'))?.click();
        F(12);
      });
    }
    return abriu && !(await p.evaluate(() => __game.palco.aberto));
  };
  const painel = () => p.evaluate(() => document.querySelector('.missao.show b')?.textContent ?? '');
  // avisos do aluguel, cadeado e pagar para voltar
  const alug = await p.evaluate(() => {
    const g = __game; const h = g.household; const avisos = []; h.onEvent((m) => avisos.push(m));
    const j = JSON.parse(JSON.stringify(g.salvo.foto()));
    const dia = (d) => { h.rentDue = g.clock.day - d; F(3); };
    dia(-3); dia(-1); dia(1); dia(11);
    const preso = h.evicted; g.wallet.earn(50000); vai(g.socorro.pos.x + 1.8, g.socorro.pos.z);
    const deve = h.rentOwed(g.clock); h.payRent(g.wallet, g.clock); F(3);
    const o = { avisos: avisos.length, preso, deve, livre: !h.evicted };
    g.salvo.aplica(j); F(5);
    return o;
  });
  ok('avisos do aluguel (3 dias, 1 dia, venceu, cadeado) e pagar para voltar', alug.avisos === 5 && alug.preso && alug.livre && alug.deve === 17200, alug);
  ok('sem pagar aluguel ela não pede', await p.evaluate(() => __game.socorro.tarefa() === null));
  await p.evaluate(() => { __game.household.rentPaidCount = 1; vai(__game.socorro.pos.x + 1.8, __game.socorro.pos.z); });
  ok('pede ajuda depois do primeiro aluguel', await p.evaluate(() => { const a = __game.socorro.tarefa(); a?.run(); return !!a; }));
  ok('conversa com a Dona Socorro', await conversa('1-socorro'), await painel());
  ok('missão começou', await p.evaluate(() => { F(3); return __game.crime.bonde.missao?.ficha.nome === 'O aluguel do Seu Genival'; }), await painel());
  const casa = await p.evaluate(() => { const a = __game.crime.bonde.missao.r.etapas[0].alvo(); return [a.x, a.z]; });
  await p.evaluate(([x, z]) => { vai(x + 9, z + 2); F(20); }, casa);
  ok('três na porta', await p.evaluate(() => __game.crime.bonde.turma.length) === 3);
  await p.evaluate(([x, z]) => { __game.cam.yaw = 0; vai(x, z + 1); F(5); }, casa);
  ok('conversa na porta', await conversa('2-genival'), await painel());
  await p.evaluate(() => F(25)); await foto('3-briga');
  const luta = await p.evaluate(() => {
    const g = __game; const c = g.crime; let t = 0; let menor = 100; let dois = 0;
    const l = c.bonde.turma.filter((q) => q.nome !== 'Seu Genival');
    while (l.some((q) => !q.caiu) && t < 1500) {
      const eu = g.player.feet();
      const q = l.filter((o) => !o.caiu).sort((a, b) => a.q.longe(eu) - b.q.longe(eu))[0];
      if (q && q.q.longe(eu) < 2) { g.player.facing = Math.atan2(q.q.x - eu.x, q.q.z - eu.z); if (t % 14 === 0) c.arsenal.soco.da(); }
      F(1); t++; menor = Math.min(menor, c.arsenal.vida.agora);
      dois = Math.max(dois, l.filter((o) => !o.caiu && o.vez).length);
    }
    return { caiu: l.every((q) => q.caiu), s: +(t / 30).toFixed(1), menor, dois, nivel: c.nivel, lascou: !!c.cena };
  });
  ok('venceu só com as mãos', luta.caiu && !luta.lascou && luta.nivel === 0 && luta.dois === 1, luta);
  await p.evaluate(() => F(55)); await foto('4-cobra');
  await p.evaluate(() => { const g = __game.crime.bonde.turma.find((q) => q.nome === 'Seu Genival').q; vai(g.x + 0.2, g.z + 1.4); F(3); });
  ok('cobrou', await conversa('5-paga'), await painel());
  await p.evaluate(() => { F(5); const s = __game.socorro.pos; vai(s.x + 2, s.z); F(3); });
  ok('entregou o dinheiro', await conversa());
  await p.evaluate(() => F(5)); await foto('6-cumprida');
  ok('sem Cinquentinha antes de fechar o placar', await p.evaluate(() => __game.crime.placar.aberto && !__game.meus.tem('cinquentinha')));
  await p.evaluate(() => { __game.crime.placar.fecha?.(); [...document.querySelectorAll('.placar button')].at(-1)?.click(); F(60); });
  const moto = await p.evaluate(() => { const v = __game.meus.tem('cinquentinha'); return v && [v.position.x, v.position.y, v.position.z].map((q) => +q.toFixed(1)); });
  ok('ganhou a Cinquentinha', !!moto, moto);
  await p.evaluate(() => { vai(-0.4, 36); __game.cam.yaw = 0; __game.cam.snap(); F(5); }); await foto('7-cinquentinha');
  // quem já fez as missões recebe; quem já tem o carro recebe em dinheiro
  const r = await p.evaluate(() => {
    const g = __game; const j = JSON.parse(JSON.stringify(g.salvo.foto()));
    const achaBonde = (o) => { for (const k in o) if (o[k] && typeof o[k] === 'object') { if ('respeito' in o[k] && 'ouviu' in o[k]) return o[k]; const q = achaBonde(o[k]); if (q) return q; } return null; };
    const b = achaBonde(j); b.feitas = 5; b.entrou = b.ouviu = true;
    const partes = j.partes ?? j; partes.comprados.lista.push(['fusca', '#123456']);
    const antes = g.wallet.cents;
    g.salvo.aplica(j); F(900);
    return { ganho: g.wallet.cents - antes, tem: [...g.meus.todos.keys()].map((v) => v.modeloId), feitas: g.crime.bonde.feitas };
  });
  ok('prêmios de quem já fez as missões', r.feitas === 5 && r.ganho === 60000 && r.tem.join() === 'cinquentinha,fusca,magrelaMotor', r);
  const d = await p.evaluate(() => { const g = __game; const n = g.wallet.cents; g.salvo.aplica(JSON.parse(JSON.stringify(g.salvo.foto()))); F(600); return [g.wallet.cents - n, g.meus.todos.size]; });
  ok('não ganha de novo depois de salvar', d[0] === 0 && d[1] === 3, d);
  // desistir no meio não trava
  const f = await p.evaluate(() => {
    const g = __game; g.tarefas.feita = false; g.meus.tem('cinquentinha');
    vai(g.socorro.pos.x + 1.8, g.socorro.pos.z); g.socorro.tarefa()?.run(); return g.palco.aberto;
  });
  await conversa();
  await p.evaluate(([x, z]) => { F(3); vai(x, z + 1); F(5); }, casa);
  await conversa();
  const g2 = await p.evaluate(() => { F(5); vai(__game.socorro.pos.x + 2, __game.socorro.pos.z); F(5); return { missao: !!__game.crime.bonde.missao, volta: !!__game.socorro.tarefa() }; });
  ok('fugir da briga falha e dá para tentar de novo', f && !g2.missao && g2.volta, g2);
  ok('sem erros', !erros.length, erros.slice(0, 3));
  await b.close();
  console.log(ruins ? `${ruins} ruins` : 'tudo certo');
  process.exit(ruins ? 1 : 0);
})();
