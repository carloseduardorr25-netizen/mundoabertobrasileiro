// Modo desenvolvedor: senha, data, tempo, voo, colisões e veículo de teste; e o jogo que não para com um erro.
// uso: SENHA=... node dev.cjs [pasta das fotos ou -] [celular]   (sem SENHA, ativa direto)
const { chromium } = require('playwright');
const [pasta, modo] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const cel = modo === 'celular';
  const c = await b.newContext(cel ? { viewport: { width: 809, height: 360 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 600 } });
  const p = await c.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  let ruins = 0;
  const ok = (nome, sim, mais = '') => { if (!sim) ruins++; console.log(`${sim ? 'ok   ' : 'RUIM '} ${nome} ${mais}`); };
  const foto = async (n) => pasta && pasta !== '-' && p.screenshot({ path: `${pasta}/${cel ? 'cel-' : ''}${n}.png` });
  await p.goto(process.env.URL_JOGO ?? 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game?.menu?.aberto, null, { timeout: 60000 });
  const some = (s) => p.evaluate((q) => { const e = document.querySelector(q); return !e || getComputedStyle(e).display === 'none'; }, s);
  ok('voo escondido sem o modo', (await some('.tbtn-fly')) && (await some('.bm-fly')) && (await some('.dev-chip')));
  await p.evaluate(() => { document.querySelector('.ov-ir').click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const g = window.__game; g.input.press('KeyV'); });
  await p.waitForTimeout(500);
  ok('V não voa sem o modo', await p.evaluate(() => { const g = window.__game; g.input.release('KeyV'); return !g.player.flying; }));
  if (process.env.SENHA) {
    await p.evaluate(() => window.__game.dev.abre());
    await p.fill('.dev-caixa input', 'errada');
    await p.click('.dev-sim');
    ok('senha errada não entra', !(await p.evaluate(() => window.__game.dev.ligado)));
    await foto('senha');
    await p.fill('.dev-caixa input', process.env.SENHA);
    await p.click('.dev-sim');
    ok('senha certa entra', await p.evaluate(() => window.__game.dev.ligado));
  } else await p.evaluate(() => { const { dev } = window.__game; dev.liga(true); dev.abre(); });
  await foto('painel');
  // data
  await p.selectOption('.dev-dia', '19'); await p.selectOption('.dev-mes', '3'); await p.selectOption('.dev-hora', '18');
  await p.click('.dev-ir');
  ok('vai para a data', (await p.textContent('.dev-agora')).startsWith('Sex 19/03/2004 · 18:0'), await p.textContent('.dev-agora'));
  ok('pular a data não dá fome', await p.evaluate(() => window.__game.needs.get('fome') > 30));
  ok('pular a data não despeja', await p.evaluate(() => { const { household: h, clock } = window.__game; return !h.evicted && h.rentDue - clock.day === 7; }));
  await p.click('[data-soma="1440"]');
  ok('mais um dia', (await p.textContent('.dev-agora')).startsWith('Sáb 20/03'));
  await p.selectOption('.dev-dia', '1'); await p.selectOption('.dev-hora', '9'); await p.click('.dev-ir');
  ok('volta a data', (await p.textContent('.dev-agora')).startsWith('Seg 01/03/2004 · 09:0'));
  // tempo
  await p.click('[data-vel="200"]');
  await p.click('.dev-x');
  const m0 = await p.evaluate(() => [window.__game.clock.minutes, performance.now()]);
  await p.waitForTimeout(1500);
  const m1 = await p.evaluate(() => { const g = window.__game; const r = [g.clock.minutes, performance.now()]; g.dev.velocidade = 1; return r; });
  ok('o tempo corre', m1[0] - m0[0] > 5, `${(m1[0] - m0[0]).toFixed(0)} min do jogo em ${((m1[1] - m0[1]) / 1000).toFixed(1)} s`);
  // colisões
  await p.evaluate(() => window.__game.dev.abre());
  await p.click('.dev-col');
  await p.click('.dev-x');
  // de frente para o muro mais perto
  await p.evaluate(() => { const g = window.__game; g.player.teleport(g.player.position.clone().set(-5.2, 1.65, 14)); g.player.facing = -Math.PI / 2; g.cam.yaw = Math.PI / 2; g.cam.snap(); });
  await p.waitForTimeout(1500);
  ok('colisões aparecem', await p.evaluate(() => window.__game.colisoes.ligado && window.__game.colisoes.linhas.geometry.drawRange.count > 200), await p.textContent('.dev-leitura'));
  await foto('colisoes');
  // veículos: um de cada tipo
  for (const m of cel ? ['titania150'] : ['magrela18', 'golaco', 'carreta', 'helicoptero']) {
    const r = await p.evaluate((q) => {
      const g = window.__game;
      const erro = g.dev.a.veiculo(q);
      const v = g.garage.list.find((w) => w.id === 'de-teste');
      return { erro, d: v ? v.position.distanceTo(g.player.position) : -1, n: g.garage.list.filter((w) => w.id === 'de-teste').length };
    }, m);
    ok(`traz ${m}`, !r.erro && r.n === 1, r.erro ?? `a ${r.d.toFixed(0)} m`);
  }
  await p.waitForTimeout(700);
  await foto('veiculo');
  ok('não vai para o jogo salvo', !(await p.evaluate(() => JSON.stringify(window.__game.salvo.foto()).includes('de-teste'))));
  ok('tira', await p.evaluate(() => { const g = window.__game; g.dev.a.veiculo(null); return !g.garage.list.some((w) => w.id === 'de-teste'); }));
  // voo
  await p.evaluate(() => window.__game.dev.a.voa());
  await p.waitForTimeout(400);
  ok('voa', await p.evaluate(() => window.__game.player.flying));
  // desativar desfaz tudo
  await p.evaluate(() => window.__game.dev.liga(false));
  await p.waitForTimeout(1500);
  ok('desativar desliga tudo', await p.evaluate(() => { const g = window.__game; return !g.colisoes.ligado && (!g.player.flying || g.player.landing); }));
  ok('sem erros', !erros.length, erros.join(' | '));
  // um erro numa parte não para o jogo
  await p.evaluate(() => { const g = window.__game; g.oficinas.update = () => { throw new Error('de propósito'); }; });
  await p.waitForTimeout(500);
  const t0 = await p.evaluate(() => window.__game.clock.minutes);
  await p.waitForTimeout(700);
  ok('erro numa parte não para o jogo', (await p.evaluate(() => window.__game.clock.minutes)) > t0 && erros.length === 1, `${erros.length} aviso`);
  await b.close();
  console.log(ruins ? `${ruins} ruins` : 'tudo certo');
  process.exit(ruins ? 1 : 0);
})();
