// Passa por todas as telas do jogo num tamanho de celular, tira um print de cada uma e confere se
// algum botão, cartão ou texto cobre outro, sai da tela ou não cabe.
// uso: node telas.cjs [largura altura] [escala]
//      sem nada: 809 317, a área que sobra para o jogo dentro do aplicativo num celular deitado
const { chromium } = require('playwright');
const SAIDA = process.env.SAIDA || require('os').tmpdir(); // onde ficam os prints
const [w = '809', h = '317', escala = '1'] = process.argv.slice(2);
const NO_JOGO = ['.minimap', '.hud-top-left', '.hud-top-right', '.tbtn', '.hud-needs', '.hud-vehicle', '.hud-work', '.hud-toast.show', '.medidor', '.hud-ponto'];
const NO_MAPA = ['.bm-title', '.bm-hint', '.bm-close', '.bm-tools button', '.bm-info.show'];
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +escala, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text().slice(0, 200)); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  let ruins = 0;
  const E = (f, a) => page.evaluate(f, a);
  const espera = (ms) => page.waitForTimeout(ms);
  const diz = (nome, falhas) => {
    if (falhas.length) ruins++;
    console.log(`${nome}: ${falhas.length ? falhas.join(' | ') : 'OK'}`);
  };
  /** Compara o lugar de cada coisa na tela com o das outras. */
  const confere = async (nome, seletores) => {
    await page.screenshot({ path: `${SAIDA}/tela-${w}x${h}-${nome}.png` });
    diz(nome, await E((sel) => {
      const caixas = [];
      for (const s of sel) for (const e of document.querySelectorAll(s)) {
        const c = getComputedStyle(e);
        if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0 || !e.getClientRects().length) continue;
        let b = e.getBoundingClientRect();
        // blocos sem fundo: vale o que está escrito dentro, não a caixa toda
        if (e.matches('.hud-top-left, .hud-top-right, .hud-needs')) {
          const f = [...e.querySelectorAll('*')].filter((x) => x.matches('.need.show, .aviso') || (!x.children.length && x.textContent.trim() && +getComputedStyle(x).opacity > 0)).map((x) => {
            if (x.matches('.need, .aviso')) return x.getBoundingClientRect();
            const r = document.createRange();
            r.selectNodeContents(x);
            return r.getBoundingClientRect();
          }).filter((q) => q.width > 0);
          if (!f.length) continue;
          b = { left: Math.min(...f.map((q) => q.left)), right: Math.max(...f.map((q) => q.right)), top: Math.min(...f.map((q) => q.top)), bottom: Math.max(...f.map((q) => q.bottom)) };
        }
        const nome = (e.id || e.className).toString().split(' ').pop() + (e.matches('button') ? ` (${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 14)})` : '');
        caixas.push({ nome, l: b.left, r: b.right, t: b.top, b: b.bottom });
      }
      const falhas = [];
      caixas.forEach((a, i) => {
        if (a.l < -1 || a.t < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1) falhas.push(`${a.nome} sai da tela`);
        for (const c of caixas.slice(i + 1)) {
          const x = Math.min(a.r, c.r) - Math.max(a.l, c.l), y = Math.min(a.b, c.b) - Math.max(a.t, c.t);
          if (x > 2 && y > 2) falhas.push(`${a.nome} cobre ${c.nome} (${Math.round(x)}×${Math.round(y)})`);
        }
      });
      return falhas;
    }, seletores));
  };
  /** Uma caixa no meio da tela (menu, loja, sacola): tem de caber, com os botões à vista. */
  const cabe = async (nome, seletor, botoes) => {
    await page.screenshot({ path: `${SAIDA}/tela-${w}x${h}-${nome}.png` });
    diz(nome, await E(([s, bs]) => {
      const caixa = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length);
      if (!caixa) return ['não abriu'];
      const falhas = [];
      const c = caixa.getBoundingClientRect();
      if (c.top < -1 || c.left < -1 || c.bottom > innerHeight + 1 || c.right > innerWidth + 1) falhas.push('não cabe na tela');
      if (caixa.scrollHeight > caixa.clientHeight + 2) falhas.push(`precisa rolar ${caixa.scrollHeight - caixa.clientHeight} pontos`);
      for (const b of bs) {
        const e = [...caixa.querySelectorAll(b)].find((x) => x.getClientRects().length);
        const r = e?.getBoundingClientRect();
        if (!r || r.bottom > innerHeight || r.top < 0) falhas.push(`${b} fora da vista`);
      }
      const lista = caixa.querySelector('.panel-list');
      if (lista && lista.scrollHeight > lista.clientHeight && lista.clientHeight < 90) falhas.push(`lista com só ${lista.clientHeight} pontos de altura`);
      return falhas;
    }, [seletor, botoes]));
  };

  await espera(600);
  await cabe('inicio', '.overlay-box', ['.ov-ir']);
  await page.tap('#hud-overlay');
  await espera(1500);
  // o pior caso: aluguel atrasado, conta de luz vencendo e turno perto, com todas as necessidades baixas
  await E(() => {
    const g = window.__game;
    g.wallet.addDebt('bodega', 1250, 0);
    g.household.rentDue = g.clock.day - 1;
    g.household.bill = { kwh: 30, amount: 1850, due: g.clock.day, issued: 0 };
    Object.assign(g.needs, { fome: 15, sede: 30, energia: 25, higiene: 30, calor: 75, diversao: 20 });
    g.needs.update = () => {};
    g.job.turnoPerto = () => ({ texto: 'Atrasado para o trabalho', grave: true });
    window.__game.poeMira(true);
    g.job.hired = true;
    g.job.firstDay = 1;
    g.medidor.liga(true);
  });
  await espera(6500);
  await confere('jogo', NO_JOGO);
  await E(() => window.__game.hud.toast('O bairro mudou desde a última vez: você e os veículos voltaram para perto de casa. O resto continua igual.', 6));
  await espera(700);
  await confere('aviso', NO_JOGO);
  await E(() => window.__game.input.press('Menu'));
  await espera(400);
  await cabe('menu', '.overlay-box', ['.ov-ir', '.ov-novo', '.ov-mira', '.ov-medidor']);
  await page.tap('.ov-novo');
  await espera(300);
  await cabe('comecar-de-novo', '.overlay-box', ['.ov-sim', '.ov-nao']);
  await page.tap('.ov-nao');
  await espera(300);
  await page.tap('.ov-ir');
  await espera(400);
  await E(() => { const g = window.__game; g.player.flyTo(150, -30, 49); g.cam.yaw = 3.14; g.cam.pitch = -0.6; g.cam.snap(); });
  await espera(2500);
  await confere('voo', NO_JOGO);
  await E(() => { const g = window.__game; g.player.flying = false; g.car.enter(); });
  await espera(2500);
  await confere('carro', NO_JOGO);
  await E(() => window.__game.car.leave());
  await espera(400);
  const vai = (x, z) => E(([a, b]) => { const g = window.__game, V = g.player.position.constructor; g.player.teleport(new V(a, 1.35, b)); g.cam.yaw = 0; g.cam.snap(); }, [x, z]);
  await vai(30.5, -13);
  await espera(1800);
  await confere('bodega', NO_JOGO);
  await E(() => { for (const it of window.__game.ix.list) { const a = it.name === 'Seu Zé' && it.actions().find((q) => /^Comprar/.test(q.label)); if (a) { a.run(); return; } } });
  await espera(400);
  await cabe('compras', '.panel-box', ['.panel-close', '.leave']);
  const fecha = () => E(() => [...document.querySelectorAll('.panel .leave')].find((b) => b.getClientRects().length)?.click());
  await fecha();
  await espera(300);
  // (a sacola cheia: a lista rola)
  await E(() => { const g = window.__game; for (const id of ['pao', 'flocao', 'ovos', 'cafe', 'refri', 'bolacha', 'sabonete']) g.wallet.addItem(id, 2); g.input.press('KeyI'); });
  await espera(400);
  await cabe('sacola', '.panel-box', ['.panel-close', '.leave']);
  await fecha();
  await espera(300);
  // os painéis das lojas novas (serviço do salão, com rodapé, e os filmes da locadora)
  // (as necessidades param: com o salto no relógio, o boneco desmaiava de sono)
  await E(() => { const g = window.__game; g.needs.update = () => {}; g.clock.minutes = (2 * 24 + 14) * 60; });
  for (const [loja, x, z, dono, acao] of [['salao', -8.4, -12.6, 'Netinha', 'Pedir'], ['filmes', 23, -14.6, 'Cíntia', 'Alugar'], ['farmacia', 0.2, -14.4, 'Dona Lúcia', 'Comprar']]) {
    await vai(x, z);
    await espera(1500);
    await confere(`loja-${loja}`, NO_JOGO);
    await E(([dono, acao]) => { const it = window.__game.ix.list.find((i) => i.name === dono); it.actions().find((q) => q.label.startsWith(acao))?.run(); }, [dono, acao]);
    await espera(400);
    await cabe(`painel-${loja}`, '.panel-box', ['.panel-close', '.leave']);
    await fecha();
    await espera(200);
  }
  await vai(-27, -16);
  // (na hora do turno, para o cartão com o pedido aparecer)
  await E(() => { const g = window.__game; g.clock.minutes = (3 * 24 + 6.2) * 60; g.job.turnoPerto = () => null; g.job.firstDay = 0; g.job.start(g.clock); });
  await espera(7000);
  if (!(await E(() => document.querySelector('.hud-work').classList.contains('show')))) diz('cartão do trabalho', ['não apareceu']);
  await confere('trabalho', NO_JOGO);
  await E(() => window.__game.input.press('KeyM'));
  await espera(1200);
  await confere('mapa', NO_MAPA);
  await E(() => { const c = document.querySelector('.bigmap canvas').getBoundingClientRect(); window.__meio = [c.width / 2, c.height / 2]; });
  await page.touchscreen.tap(...(await E(() => window.__meio)));
  await espera(500);
  await confere('mapa-marca', NO_MAPA);
  console.log('erros', erros);
  console.log(ruins || erros.length ? `FALHOU (${ruins} telas)` : 'tudo certo');
  await browser.close();
  process.exit(ruins || erros.length ? 1 : 0);
})();
