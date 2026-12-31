// Passa por todas as telas do jogo num tamanho de celular, tira um print de cada uma e confere se
// algum botão, cartão ou texto cobre outro, sai da tela ou não cabe.
// uso: node telas.cjs [largura altura] [escala] [servicos | mercado | entregas | cozinha]
//      sem nada: 809 317, a área que sobra para o jogo dentro do aplicativo num celular deitado
//      com "servicos" no fim: só as telas dos serviços da cidade (interior, bico, barco, informação, mapa)
//      com "entregas" no fim: só as dos empregos de entregador (aula, rota, carga, dirigindo, troco, conferência, resumo)
//      com "cozinha" no fim: só as dos empregos de cozinha (comandas, montar, abrir a massa, encher, escolher, conta, resumo)
//      com "mercado" no fim: só as do emprego no supermercado (aula, turno, caixa, balança, troco, entrega, resumo)
const { chromium } = require('playwright');
const SAIDA = process.env.SAIDA || require('os').tmpdir(); // onde ficam os prints
const args = process.argv.slice(2);
const servicos = args.at(-1) === 'servicos' && !!args.pop();
const mercado = args.at(-1) === 'mercado' && !!args.pop();
const entregas = args.at(-1) === 'entregas' && !!args.pop();
const cozinha = args.at(-1) === 'cozinha' && !!args.pop();
const [w = '809', h = '317', escala = '1'] = args;
const NO_JOGO = ['.minimap', '.hud-top-left', '.hud-top-right', '.tbtn', '.hud-needs', '.hud-vehicle', '.hud-work', '.hud-toast.show', '.medidor', '.hud-ponto'];
const NO_MAPA = ['.bm-title', '.bm-hint', '.so-serv', '.bm-close', '.bm-tools button', '.bm-info.show'];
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

  const fim = async () => {
    console.log('erros', erros);
    console.log(ruins || erros.length ? `FALHOU (${ruins} telas)` : 'tudo certo');
    await browser.close();
    process.exit(ruins || erros.length ? 1 : 0);
  };
  const vai = (x, z) => E(([a, b]) => { const g = window.__game, V = g.player.position.constructor; g.player.teleport(new V(a, g.cityData.pisoEm(a, b) + 1.2, b)); g.cam.yaw = 0; g.cam.snap(); }, [x, z]);
  const fecha = () => E(() => [...document.querySelectorAll('.panel .leave, .panel .panel-close')].find((b) => b.getClientRects().length)?.click());

  if (cozinha) {
    const TRABALHO = [...NO_JOGO, '.licao.show', '.turno.show', '.comandas .comanda'];
    await page.tap('#hud-overlay');
    await espera(800);
    const entra = (id, hora) => E(([id, hora]) => {
      const g = window.__game, C = g.cozinha;
      g.needs.update = () => {};
      g.clock.minutes = 3 * 1440 + hora * 60;
      const s = g.servicos.lista.find((q) => q.id === id);
      g.servicos.interiores.poe(s, s.portas[0]);
      const p = g.servicos.interiores.dentro;
      window.L = { p, coz: C.cozinhas.get(p), gente: (pedidos, i, n) => { const q = C.chega(pedidos, L.coz.postos[i], n); q.estado = 'espera'; return q; } };
    }, [id, hora]);
    await entra(63, 18);
    await E(() => window.__game.cozinha.pede(L.p, L.coz));
    await espera(500);
    await cabe('cozinha-emprego', '.placar .panel-box', ['.placar-ok']);
    await E(() => document.querySelector('.placar:not(.hidden) .placar-ok').click());
    await espera(4500);
    await confere('cozinha-aula', TRABALHO);
    await E(() => { const C = window.__game.cozinha; C.licao.pula(); });
    await espera(300);
    await E(() => { const C = window.__game.cozinha; C.turno.nivel = 5; C.turno.proximo = 999; C.licao = {}; L.gente([['portuguesa', 1], ['guarana', 2]], 1, 2); L.gente([['banana', 1]], 2, 1); L.gente([['calabresa', 1], ['laranja', 1]], 3, 1); C.licao = null; });
    await espera(1200);
    await confere('cozinha-comandas', TRABALHO);
    await E(() => window.__game.cozinha.monta());
    await espera(300);
    await cabe('cozinha-escolher', '.bancada-caixa', ['.bancada-volta', '.pedido']);
    await E(() => { const C = window.__game.cozinha; C.tela.acerta(); });
    await espera(300);
    await cabe('cozinha-massa', '.bancada-caixa', ['.bancada-volta', '.bancada-bate']);
    await E(() => { const C = window.__game.cozinha; C.tela.fecha(); C.tela.monta('portuguesa', { bandejas: ['molho', 'queijo', 'azeitona', 'calabresa', 'cebola', 'frango', 'requeijao', 'tomate', 'manjericao', 'presunto', 'ovo', 'carnedesol', 'banana', 'canela'], receita: true, som: () => {} }, () => {}); });
    await espera(300);
    await cabe('cozinha-montar', '.bancada-caixa', ['.bancada-volta', '.bancada-pronto', '.bancada-desfaz', '.bancada-bandejas button:last-child']);
    await E(() => { const C = window.__game.cozinha; C.tela.fecha(); C.enche('cafe'); });
    await espera(300);
    await cabe('cozinha-encher', '.bancada-caixa', ['.bancada-volta', '.bancada-bate']);
    await E(() => { const C = window.__game.cozinha, g = C.turno.grupos[1]; C.tela.fecha(); g.estado = 'conta'; C.conta(g); });
    await espera(400);
    await cabe('cozinha-conta', '.escolha .panel-box', ['.panel-close']);
    await fecha();
    await espera(300);
    await E(() => { const C = window.__game.cozinha, t = C.turno; t.passou = 240; t.notas = [5, 4, 5]; t.atendidos = 14; t.gorjetas = 185; t.desconto = 100; t.estragou = 2; C.carreiras.pizzaria.xp = 330; t.nivel = 2; C.encerra('fim'); });
    await espera(1800);
    await cabe('cozinha-resumo', '.placar .panel-box', ['.placar-ok']);
    return fim();
  }
  if (mercado) {
    const TRABALHO = [...NO_JOGO, '.licao.show', '.turno.show'];
    const CAIXA = ['.licao.show', '.caixa-visor', '.caixa-fala', '.caixa-paciencia.show', '.caixa-frutas.show', '.caixa-troco.show', '.caixa-dica', '.caixa-sai'];
    await page.tap('#hud-overlay');
    await espera(800);
    await E(() => {
      const g = window.__game, M = g.mercado;
      g.needs.update = () => {};
      g.clock.minutes = 8.5 * 60;
      const s = g.servicos.lista.find((q) => q.id === 15);
      g.servicos.interiores.poe(s, s.portas[0]);
      const p = g.servicos.interiores.dentro;
      window.L = { anda: (s) => { for (let i = 0; i < s * 20; i++) M.update(0.05, g.servicos.interiores.c.camera); }, vai: (x, z) => g.player.teleport(p.em(x, 1, z)), loja: M.lojas.get(p) };
      M.pede(L.loja);
    });
    await espera(500);
    await cabe('mercado-emprego', '.placar .panel-box', ['.placar-ok']);
    await E(() => document.querySelector('.placar-ok').click());
    await espera(4500);
    await confere('mercado-aula', TRABALHO);
    await E(() => { const M = window.__game.mercado; M.turno.ponto = true; L.vai(-3.3, -7.1); });
    await espera(500);
    await E(() => { const M = window.__game.mercado; M.pega(0); L.anda(0.2); M.repoe(0); L.anda(4); M.assume(); L.anda(35); });
    await espera(500);
    await confere('mercado-aula-caixa', CAIXA);
    const passa = (ate) => E((ate) => { const c = window.__game.mercado.caixa; for (let i = 0; i < 40 && c.etapa !== ate; i++) { if (c.etapa === 'pesa') c.escolheFruta(c.itens.find((q) => q.fase === 'balanca').c.i); else c.passa(); L.anda(0.3); } return c.etapa; }, ate);
    await passa('troco');
    await espera(400);
    await confere('mercado-aula-troco', CAIXA);
    await E(() => { const M = window.__game.mercado; M.licao.pula(); M.caixa.daTroco(M.caixa.recebido - M.caixa.total); L.anda(2); M.caixa.sai(); L.vai(0, -1.2); M.xp = 500; M.turno.nivel = 3; M.turno.proximo = 99; M.chega([{ i: 0, n: 2 }, { i: 4, n: 2 }, { i: 6, n: 2 }], 1, 1); });
    await espera(5500);
    await confere('mercado-turno', TRABALHO);
    await E(() => { L.anda(35); window.__game.mercado.assume(); L.anda(1); });
    await espera(400);
    await confere('mercado-caixa', CAIXA);
    await passa('pesa');
    await espera(400);
    await confere('mercado-balanca', CAIXA);
    await passa('troco');
    await espera(400);
    await confere('mercado-troco', CAIXA);
    await E(() => { const M = window.__game.mercado; M.caixa.sai(); M.confere(); });
    await espera(400);
    await cabe('mercado-entrega', '.nota .panel-box', ['.nota-sim', '.nota-nao']);
    await E(() => { const M = window.__game.mercado, t = M.turno; M.nota.fecha(); t.passou = 240; t.notas = [5, 4, 5]; t.atendidos = 14; t.gorjetas = 85; t.faltou = 100; t.repostos = 96; t.certos = 5; M.xp = 330; M.encerra('fim'); });
    await espera(1800);
    await cabe('mercado-resumo', '.placar .panel-box', ['.placar-ok']);
    await fim();
  }
  if (entregas) {
    const TRABALHO = [...NO_JOGO, '.licao.show', '.turno.show'];
    await page.tap('#hud-overlay');
    await espera(800);
    await E(() => {
      const g = window.__game, X = g.entregas, V = g.player.position.constructor;
      g.needs.update = () => {};
      g.clock.minutes = (2 * 24 + 18.2) * 60;
      window.L = {
        vai: (id, linha) => { const s = g.servicos.lista.find((q) => q.id === id), p = s.portas[0]; const x = p.x + Math.cos(p.ang) * 3, z = p.z + Math.sin(p.ang) * 3; g.player.teleport(new V(x, g.cityData.pisoEm(x, z) + 1.1, z)); g.cam.yaw = Math.atan2(Math.cos(p.ang), Math.sin(p.ang)); g.cam.snap(); X.relogio = g.clock.minutes; X.opcoes(s).find((o) => o.nome.startsWith(linha)).faz(); },
        faz: (i, q) => X.itens[i].actions().find((a) => a.label.startsWith(q)).run(),
        perto: () => { const p = X.pedido; X.turno.v.place(new V(p.rua.x, g.cityData.heightAt(p.rua.x, p.rua.z) + 0.1, p.rua.z), 0); },
      };
      L.vai(68, 'Entregador de pizza');
    });
    await espera(500);
    await cabe('entregas-emprego', '.placar .panel-box', ['.placar-ok']);
    await E(() => { const X = window.__game.entregas; X.carreiras.pizza.xp = 900; X.placar.fecha(); });
    await espera(4500);
    await confere('entregas-aula', TRABALHO);
    await E(() => { const X = window.__game.entregas; X.licao.pula(); });
    await espera(5500);
    await E(() => L.faz('despacho', 'Pegar'));
    await espera(500);
    await cabe('entregas-rota', '.rota .panel-box', ['.rota-vai', '.leave']);
    await E(() => { const r = window.__game.entregas.rota; r.o.paradas.forEach((_, k) => r.toca(k)); });
    await espera(300);
    await cabe('entregas-rota-pronta', '.rota .panel-box', ['.rota-vai', '.leave']);
    await E(() => window.__game.entregas.rota.vai());
    await espera(500);
    await cabe('entregas-carga', '.carga .panel-box', ['.carga-pronto', '.carga-ajuda']);
    await E(() => { document.querySelector('.carga-ajuda').click(); });
    await espera(300);
    await cabe('entregas-carga-pronta', '.carga .panel-box', ['.carga-pronto', '.carga-ajuda']);
    await E(() => { const X = window.__game.entregas; X.carga.pronto(); X.turno.v.enter(); });
    await espera(2500);
    await confere('entregas-dirigindo', TRABALHO);
    await E(() => { const X = window.__game.entregas; X.turno.v.leave(); L.perto(); });
    await espera(1500);
    await E(() => { const g = window.__game, X = g.entregas, p = X.pedido; g.player.teleport(p.porta.clone().setY(p.porta.y + 1.1)); X.mao = 'cheio'; X.ergue(); p.recebe = 2000; p.total = 1650; X.atende(p); });
    await espera(600);
    await confere('entregas-troco', ['.licao.show', '.caixa-fala', '.caixa-troco.show']);
    await E(() => { const X = window.__game.entregas, t = X.turno; X.troco.dado = 350; X.troco.entrega(); t.notas = [5, 4.6, 5]; t.feitas = 11; t.gorjetas = 230; t.faltou = 100; t.rotas = 3; t.v.dano += 0.1; X.carreiras.pizza.xp = 990; X.encerra('fim'); });
    await espera(1800);
    await cabe('entregas-resumo', '.placar .panel-box', ['.placar-ok']);
    await E(() => { const g = window.__game, X = g.entregas; X.placar.fecha(); g.clock.minutes = (3 * 24 + 9) * 60; Object.assign(X.carreiras.gas, { contratado: true, aula: true }); L.vai(80, 'Entregador de gás'); });
    await espera(2500);
    await E(() => { const g = window.__game, X = g.entregas; X.relogio = g.clock.minutes; L.faz('despacho', 'Pegar'); X.rota.o.paradas.forEach((_, k) => X.rota.toca(k)); X.rota.vai(); });
    await espera(500);
    await cabe('entregas-conferencia', '.nota .panel-box', ['.nota-sim', '.nota-nao']);
    await fim();
  }
  if (servicos) {
    await page.tap('#hud-overlay');
    await espera(1200);
    await E(() => { const g = window.__game; g.needs.update = () => {}; g.clock.minutes = (2 * 24 + 12) * 60; g.hud.fade = (texto, depois) => depois(); });
    /** Faz a ação de rótulo que casa com `re`, entre o que dá para usar agora. */
    const usa = (re) => E((re) => {
      const ix = window.__game.ix;
      for (const i of ix.cena?.itens ?? ix.list) for (const a of i.actions()) if (new RegExp(re).test(a.label)) { a.run(); return true; }
      return false;
    }, re);
    for (const [id, nome] of [[23, 'loja'], [33, 'hospital'], [140, 'ilha'], [16, 'hotel']]) {
      await E((id) => { const g = window.__game, s = g.servicos.lista.find((q) => q.id === id), p = s.portas[0]; g.servicos.interiores.larga(); g.player.teleport(g.player.position.clone().set(p.x, p.y + 1.2, p.z)); g.servicos.interiores.entra(s, p); }, id);
      await espera(1500);
      if (!(await E(() => !!window.__game.servicos.interiores.dentro))) diz(`${nome}-dentro`, ['não entrou']);
      await confere(`${nome}-dentro`, NO_JOGO);
      if (id !== 33 && (await usa(id === 140 ? 'cardápio|^Pedir' : id === 16 ? '^Pedir um quarto' : '^Comprar'))) {
        await espera(500);
        await cabe(`${nome}-painel`, '.panel-box', []);
        await fecha();
        await espera(300);
      } else if (id !== 33) diz(`${nome}-painel`, ['não achou a ação']);
      if (await usa('bicos$|trabalho$')) {
        await espera(400);
        await cabe(`${nome}-bicos`, '.panel-box', []);
        if (id === 23) {
          await E(() => [...document.querySelectorAll('.escolha button')].find((b) => b.textContent === 'Topar')?.click());
          await espera(900);
          if (!(await E(() => document.querySelector('.hud-work').classList.contains('show')))) diz('cartão do bico', ['não apareceu']);
          await confere('bico', NO_JOGO);
        } else await fecha();
        await espera(300);
      } else diz(`${nome}-bicos`, ['não achou o bico']);
    }
    await E(() => { const g = window.__game; g.servicos.interiores.sai(); });
    await espera(600);
    await E(() => { const g = window.__game, i = g.ix.list.find((q) => q.name === 'Seu Zequinha'); g.player.teleport(g.player.position.clone().set(i.pos.x + 1, i.pos.y + 1, i.pos.z)); });
    await espera(3000);
    if (await usa('^Alugar um barco')) { await espera(400); await cabe('barcos', '.panel-box', []); await fecha(); await espera(300); } else diz('barcos', ['não achou o barqueiro']);
    await vai(884, 33);
    await espera(4000);
    await E(() => { const M = window.__game.moradores, p = M.lista.find((q) => q.modo !== 'sentado'); M.informa(p); });
    await espera(400);
    await cabe('informacao', '.panel-box', []);
    await fecha();
    await espera(300);
    await E(() => window.__game.input.press('KeyM'));
    await espera(1000);
    await E(() => document.querySelector('.bm-serv').click());
    await espera(500);
    await confere('mapa-servicos', NO_MAPA);
    const [mx, my] = await E(() => { const c = document.querySelector('.bigmap canvas').getBoundingClientRect(); return [c.width / 2 + 60, c.height / 2 + 10]; });
    await page.touchscreen.tap(mx, my);
    await espera(500);
    await confere('mapa-servicos-marca', NO_MAPA);
    await fim();
  }

  await espera(600);
  await cabe('inicio', '.overlay-box', ['.ov-ir']);
  await page.tap('#hud-overlay');
  await espera(1500);
  // o pior caso: aluguel atrasado, conta de luz vencendo e turno perto, com todas as necessidades baixas
  await E(() => {
    const g = window.__game;
    g.wallet.addDebt('bodega', 1250, 0);
    g.household.rentDue = g.clock.day - 1;
    g.household.luz.bill = { gasto: 30, amount: 1850, due: g.clock.day, issued: 0, pego: true };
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
  await cabe('menu', '.overlay-box', ['.ov-ir', '.ov-novo', '.ov-caderno', '.ov-creditos', '.ov-dev']);
  for (const pg of ['como', 'ajustes', 'creditos']) {
    await page.tap(`.ov-${pg}`);
    await cabe(`menu: ${pg}`, '.overlay-box', ['.ov-voltar']);
    await page.tap('.ov-voltar');
  }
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
  await E(() => { const g = window.__game; g.player.flying = false; g.pega('fusca').enter(); });
  await espera(2500);
  await confere('carro', NO_JOGO);
  await E(() => window.__game.pega('fusca').leave());
  await espera(400);
  await vai(30.5, -13);
  await espera(1800);
  await confere('bodega', NO_JOGO);
  await E(() => { for (const it of window.__game.ix.list) { const a = it.name === 'Seu Zé' && it.actions().find((q) => /^Comprar/.test(q.label)); if (a) { a.run(); return; } } });
  await espera(400);
  await cabe('compras', '.panel-box', ['.panel-close', '.leave']);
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
  if (!(await E(() => !!document.querySelector('.licao.show')))) diz('aula do trabalho', ['não apareceu']);
  await confere('trabalho', [...NO_JOGO, '.licao.show', '.turno.show', '.comandas .comanda']);
  await E(() => window.__game.input.press('KeyM'));
  await espera(1200);
  await confere('mapa', NO_MAPA);
  await E(() => { const c = document.querySelector('.bigmap canvas').getBoundingClientRect(); window.__meio = [c.width / 2, c.height / 2]; });
  await page.touchscreen.tap(...(await E(() => window.__meio)));
  await espera(500);
  await confere('mapa-marca', NO_MAPA);
  await fim();
})();
