// Cine Jangada: bilheteria, pipoca, ir só e acompanhado, os três filmes até o fim, cochicho, sair no meio, peso e salvamento.
// Uso: URL_JOGO=http://localhost:4190/?sem-abertura node ferramentas/testes/cinema.cjs [compra junto acao terror comedia resto] [CELULAR=1] [FOTOS=pasta]
const { chromium } = require('playwright');
const { FOTOS, CELULAR, ESCALA } = process.env;
const partes = process.argv.slice(2).length ? process.argv.slice(2) : ['compra', 'junto', 'resto'];
let falhas = 0;
const ok = (nome, certo, resto = '') => (console.log(`${certo ? 'ok' : 'FALHOU'}  ${nome} ${resto}`), certo || falhas++);
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: CELULAR ? { width: 809, height: 317 } : { width: 960, height: 540 }, deviceScaleFactor: +(ESCALA ?? 1), isMobile: !!CELULAR, hasTouch: !!CELULAR })).newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message + (e.stack || '').split('\n').slice(1, 4).join('|')));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  // um controle e um motor de vibrar de mentira
  await page.addInitScript(() => {
    window.PAD = null;
    // (o mouse preso, no navegador sem tela, pausa o jogo sozinho)
    Element.prototype.requestPointerLock = () => undefined;
    window.TREMEU = [];
    navigator.getGamepads = () => [window.PAD];
    navigator.vibrate = (ms) => (window.TREMEU.push(ms), true);
  });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const g = window.__game;
    let f = null;
    let t = performance.now();
    window.requestAnimationFrame = (q) => ((f = q), 0);
    g.needs.update = () => undefined;
    const V = g.player.position.constructor;
    const desenha = g.renderer.render.bind(g.renderer);
    const T = (window.T = {
      g, V,
      pronto: () => !!f,
      /** O relógio de mentira alcança o de verdade (a pausa espera um pouco antes de aceitar o botão). */
      alcanca() { t = Math.max(t, performance.now() + 500); T.quadros(1); },
      quadros(n, dt = 33) {
        g.renderer.render = () => undefined;
        for (let i = 0; i < n; i++) f((t += dt));
        g.renderer.render = desenha;
      },
      /** Um quadro desenhado; com `de` e `para`, visto dali. */
      quadro(de, para, fov = 45) {
        if (de) g.renderer.render = (s, c) => {
          if (c.isPerspectiveCamera && c.fov) (c.position.set(...de), c.lookAt(...para), (c.fov = fov), c.updateProjectionMatrix(), c.updateMatrixWorld());
          const pr = g.servicos.interiores.dentro?.predio;
          if (de && pr) for (let i = 0; i < 12; i++) pr.prepara(c);
          g.player.root.visible = true;
          desenha(s, c);
        };
        f((t += 1));
        if (de) f((t += 1));
        g.renderer.render = desenha;
        return { calls: g.renderer.info.render.calls, tri: g.renderer.info.render.triangles };
      },
      ate(ok, s = 60) { let k = 0; for (; k < s * 30 && !ok(); k++) T.quadros(1); return k / 30; },
      poe(x, y, z, olha) { g.player.standUp(); g.player.teleport(new V(x, y + 0.95, z)); g.city.prime(x, z); if (olha !== undefined) g.player.facing = olha; T.quadros(12); if (olha !== undefined) g.player.facing = olha; },
      /** As opções do objeto mais perto com esse nome. */
      de: (nome) => {
        const pe = g.player.feet();
        const it = g.ix.list.concat(g.servicos.interiores.dentro?.cena.itens ?? []).filter((i) => i.name === nome).sort((a, b) => a.pos.distanceTo(pe) - b.pos.distanceTo(pe))[0];
        return it?.actions() ?? [];
      },
      acao(nome, texto) { const a = T.de(nome).find((q) => q.label.includes(texto)); a?.run(); return a?.label ?? ''; },
      aviso: () => document.getElementById('hud-toast').textContent,
      dia(d, h = 9) { g.clock.minutes = (d * 24 + h) * 60; T.quadros(3); },
      /** Aperta botões do controle por uns quadros. */
      pad(botoes = [], eixos = [0, 0, 0, 0], quadros = 2) {
        window.PAD = { index: 0, connected: true, axes: eixos, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: botoes.includes(i), value: botoes.includes(i) ? 1 : 0 })), vibrationActuator: { playEffect: (_t, o) => (window.TREMEU.push(o), Promise.resolve()) } };
        T.quadros(quadros);
        window.PAD = { ...window.PAD, axes: [0, 0, 0, 0], buttons: window.PAD.buttons.map(() => ({ pressed: false, value: 0 })) };
        T.quadros(2);
      },
    });
  });
  await page.waitForFunction(() => T.pronto());
  const E = (f, a) => page.evaluate(f, a);
  const foto = async (nome, de, para, fov) => {
    if (!FOTOS) return;
    await E(([de, para, fov]) => T.quadro(de, para, fov), [de, para, fov]);
    await page.screenshot({ path: `${FOTOS}/cinema-${nome}${CELULAR ? '-cel' : ''}.png` });
  };
  const aperta = async (texto) => {
    const b = await E((texto) => {
      const l = [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].find((q) => q.textContent.includes(texto));
      l?.querySelector('button').click();
      return !!l;
    }, texto);
    if (!b) ok(`achou a opção "${texto}"`, false, await E(() => document.querySelector('.panel:not(.hidden)')?.textContent ?? 'sem painel'));
    await E(() => T.quadros(2));
  };
  const painel = () => E(() => document.querySelector('.panel:not(.hidden)')?.textContent ?? '');
  const espera = () => page.waitForTimeout(950);
  await E(() => {
    const g = T.g;
    T.c = g.noite.cinema;
    g.wallet.cents = 50000;
    T.dia(5, 19);
    const s = T.c.servico;
    g.servicos.interiores.poe(s, s.portas[0]);
    T.quadros(20);
    Object.assign(g.amizade.lacos.cadim, { conhece: true, v: 60 });
  });
  /** Passa o filme de agora até acabar e diz o maior peso de um quadro. */
  const assiste = async (fotos = '') => {
    const peso = { calls: 0, tri: 0 };
    for (let i = 0; i < 26; i++) {
      const r = await E(() => {
        for (let k = 0; k < 66 && T.c.ativo; k++) T.quadros(1);
        if (T.c.ativo) T.quadro();
        return T.c.ativo ? { q: T.c.projetor.qual, ...T.c.projetor.peso } : null;
      });
      if (!r) break;
      peso.calls = Math.max(peso.calls, r.calls);
      peso.tri = Math.max(peso.tri, r.tri);
      if (fotos && i % 5 === 3) await foto(`${fotos}-${i}`);
    }
    return peso;
  };
  for (const parte of partes) {
    await E(() => { document.querySelector('.panel:not(.hidden) .panel-close, .panel:not(.hidden) .leave')?.click(); T.c.bilhete = null; T.c.pipoca = 0; T.quadros(3); });
    if (parte === 'compra') {
      ok('está dentro, com a sala montada', await E(() => T.c.dentro && !!T.c.salao));
      ok('sem ingresso não senta', (await E(() => T.acao('Poltrona marcada', 'Ver onde'))) !== '' && /Primeiro compre/.test(await E(() => T.aviso())));
      await E(() => { T.acao('Dona Zuleide', 'Comprar'); T.quadros(2); });
      ok('primeiro vem a explicação', /COMO FUNCIONA/.test(await painel()), await painel());
      await aperta('Entendi');
      ok('três filmes para escolher', /Fuga na Ladeira.*Sombra do Cajueiro.*Noivo Errou/s.test(await painel()), await painel());
      await aperta('Fuga na Ladeira');
      const d = await E(() => T.g.wallet.cents);
      await aperta('Ir só');
      ok('pagou R$8 e tem o bilhete', await E((d) => T.g.wallet.cents === d - 800 && T.c.bilhete?.filme === 'acao' && !T.c.bilhete.com, d));
      await E(() => { T.acao('Balcão da pipoca', 'Comprar'); T.quadros(2); });
      await aperta('Pipoca no saquinho');
      ok('tem pipoca', await E(() => T.c.pipoca === 1), await E(() => T.aviso()));
      await E(() => T.acao('Poltrona marcada', 'Sentar'));
      await page.waitForTimeout(1100);
      await E(() => T.quadros(4));
      ok('a sessão começou e a luz baixou', await E(() => { T.quadros(90); return T.c.ativo && T.c.luz < 0.3 && T.g.noite.ativo; }));
      const f = await E(() => { const n = T.g.needs; const a = n.values?.fome ?? n.fome; T.c.tela.toca('pipoca', true); T.quadros(2); T.c.tela.toca('pipoca', false); return [a, n.values?.fome ?? n.fome]; });
      ok('a pipoca mata um pouco a fome', f[1] >= f[0], JSON.stringify(f));
      await E(() => T.quadros(60));
      await foto('tela');
      await E(() => { T.c.acaba(true); T.quadros(4); });
      ok('dá para sair no meio', await E(() => !T.c.ativo && !T.g.player.anchor && !T.c.vistos.size && !T.c.bilhete));
    }
    if (parte === 'junto') {
      await page.waitForTimeout(2700); // (a tela ainda clareia da sessão de antes)
      await E(() => { T.c.viu = true; T.c.bilheteria(); T.quadros(2); });
      await aperta('O Noivo Errou');
      await aperta('Com Cadim');
      await page.waitForTimeout(1100);
      await E(() => T.quadros(6));
      ok('o Cadim veio, e foram dois ingressos', await E(() => T.c.bilhete?.com === 'cadim' && T.g.servicos.interiores.dentro.cena.cada.length > 0), await E(() => T.aviso()));
      await E(() => { T.v = T.g.amizade.lacos.cadim.v; T.c.pipoca = 2; T.c.comeca(); T.quadros(30); });
      const t = await E(() => { let k = 0; while (T.c.ativo && !T.c.projetor.tomada?.cartela === false && k++ < 400) T.quadros(1); T.c.tela.toca('cochicha', true); T.quadros(2); T.c.tela.toca('cochicha', false); return document.querySelector('.esporte [data-q=tempo]')?.textContent; });
      ok('cochichou (ou levou um shh)', !!t, t);
      const p = await assiste();
      ok('peso do filme', p.calls <= 70 && p.tri <= 130000, JSON.stringify(p));
      ok('na saída vem a conversa', /NA SAÍDA DO CINEMA/.test(await painel()), await painel());
      await aperta('E tu, gostou');
      ok('a amizade cresceu e o filme ficou na lista', await E(() => T.g.amizade.lacos.cadim.v > T.v && T.c.vistos.has('comedia')), await E(() => `${T.v} ${T.g.amizade.lacos.cadim.v}`));
    }
    if (parte === 'acao' || parte === 'terror' || parte === 'comedia') {
      await E((id) => { T.c.bilhete = { filme: id, com: null }; T.c.comeca(); }, parte);
      const p = await assiste(FOTOS ? parte : '');
      ok(`${parte}: passou inteiro`, await E((id) => T.c.vistos.has(id) && !T.c.ativo, parte));
      ok(`${parte}: peso`, p.calls <= 70 && p.tri <= 130000, JSON.stringify(p));
    }
    if (parte === 'resto') {
      await E(() => T.quadros(90));
      const p = await E(() => T.quadro());
      ok('peso da sala', p.calls <= (CELULAR ? 150 : 250) && p.tri <= 300000, JSON.stringify(p));
      const r = await E(() => { const n = T.g.noite; T.c.vistos.add('acao'); const d = JSON.parse(JSON.stringify(n.guarda())); n.volta({ cinema: { vistos: ['x', 3], viu: 'sim' } }); const z = T.c.vistos.size; n.volta(d); return [z, T.c.vistos.has('acao')]; });
      ok('salva e volta; estragado começa do zero', JSON.stringify(r) === '[0,true]', JSON.stringify(r));
      await espera();
      const a = await E(() => { Object.assign(T.g.amizade.lacos.cadim, { v: 60 }); T.c.bilhete = { filme: 'acao', com: 'cadim' }; T.g.servicos.interiores.larga(); T.quadros(6); return [T.g.amizade.lacos.cadim.v, T.c.bilhete]; });
      ok('largar quem veio junto deixa chateado', a[0] < 60 && !a[1], JSON.stringify(a));
      ok('arma não entra no cinema', await E(() => { const s = T.c.servico; T.g.servicos.interiores.poe(s, s.portas[0]); T.quadros(6); const g = T.g.crime.arsenal; g.ganha('pistola', 10); T.quadros(4); const q = g.saca('pistola'); T.quadros(4); return !q && !g.sacada; }), await E(() => T.aviso()));
    }
  }
  ok('sem erros na página', !erros.length, erros.slice(0, 4).join(' || '));
  await browser.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
