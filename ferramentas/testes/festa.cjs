// Festa em casa: convite, sala arrumada nas cinco casas, servir, conversar, dançar, vizinho, polícia, flagrante, bagunça, peso e salvamento.
// Uso: URL_JOGO=http://localhost:4190/?sem-abertura node ferramentas/testes/festa.cjs [convite casas rua fim] [CELULAR=1] [FOTOS=pasta]
const { chromium } = require('playwright');
const { FOTOS, CELULAR, ESCALA } = process.env;
const partes = process.argv.slice(2).length ? process.argv.slice(2) : ['convite', 'casas', 'rua', 'fim'];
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
    await page.screenshot({ path: `${FOTOS}/festa-${nome}${CELULAR ? '-cel' : ''}.png` });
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
  await E(() => {
    const g = T.g;
    T.f = g.noite.festa;
    g.wallet.cents = 9e6;
    T.dia(5, 19);
    g.amizade.conhece = () => true;
    for (const k in g.amizade.lacos) g.amizade.lacos[k].v = 60;
    T.casa = (id) => {
      const im = g.imoveis;
      im.m.interiores.larga();
      T.quadros(2);
      if (!im.minha(id)) im.compra(CASAS[id], false);
      const s = im.servico(id);
      im.m.interiores.poe(s, s.portas[0]);
      T.quadros(10);
    };
    window.CASAS = Object.fromEntries([['quitinete', 148, 'Quitinete do Centro', 150000, '4,3', 96], ['morro', 149, 'Casa do Morro', 220000, '4,2', 37], ['quintal', 150, 'Casa com Quintal', 350000, '4,5', 3], ['praia', 151, 'Casa de Praia', 600000, '9,2', 33], ['luxo', 152, 'Casa do Bairro Alto', 1200000, '7,1', 14]].map(([id, servico, nome, preco, bloco, indice]) => [id, { id, servico, nome, curto: nome, preco, bloco, indice, luz: 0.1, agua: 1, vagas: 0 }]));
    /** Começa sem esperar a tela escura. */
    T.festa = (casa, comida, som, gente) => {
      T.f.atual = { casa, comida, som, gente, t: 0, anima: 60, barulho: 8, volume: 2, rodadas: 4, fome: 20, papos: new Set(), queixa: false, calmo: false, policia: false, pegou: false };
      T.g.imoveis.m.interiores.refazDentro();
      T.quadros(30);
    };
    T.zera = () => { document.querySelector('.panel:not(.hidden) .panel-close, .panel:not(.hidden) .leave')?.click(); T.f.atual && T.f.fecha(); T.f.sujas.clear(); T.f.ultima = -99; T.quadros(3); };
  });
  const GENTE = ['cadim', 'tonhao', 'socorro', 'ze', 'catraca', 'corisco'];
  for (const parte of partes) {
    await E(() => T.zera());
    if (parte === 'convite') {
      await E(() => { T.casa('morro'); T.f.viu = false; T.f.pede('morro'); T.quadros(2); });
      ok('primeiro vem a explicação', /COMO DAR UMA FESTA/.test(await painel()), (await painel()).slice(0, 90));
      await aperta('Entendi');
      await aperta('Churrasco');
      await aperta('Forró');
      for (const n of ['Cadim', 'Tonhão', 'Socorro']) await aperta(n);
      ok('mostra quem vem', /3 de 5/.test(await painel()), (await painel()).slice(0, 120));
      const d = await E(() => T.g.wallet.cents);
      await aperta('Começar a festa');
      await page.waitForTimeout(1400);
      await E(() => T.quadros(20));
      ok('pagou, o povo chegou e a festa começou', await E((d) => T.g.wallet.cents === d - 6000 && T.f.atual?.gente.length === 3 && !!T.f.posto, d), await E(() => T.aviso()));
      ok('as duas barras aparecem', /Animação.*Barulho/s.test(await E(() => document.querySelector('.esporte.jogo-festa')?.textContent ?? '')));
      const a = await E(() => T.f.atual.anima);
      await page.waitForTimeout(900);
      ok('serve a comida', (await E(() => T.acao('Mesa da festa', 'Servir'))) !== '' && (await E((a) => T.f.atual.anima > a + 9, a)), await E(() => T.aviso()));
      ok('puxa conversa', (await E(() => T.acao('Cadim', 'Puxar'))) !== '' && (await E(() => T.f.atual.papos.has('cadim'))), await E(() => T.aviso()));
      await E(() => { T.f.tela.toca('mais', true); T.quadros(2); T.f.tela.toca('mais', false); });
      ok('aumenta o som', await E(() => T.f.atual.volume === 3));
      const pista = await E(() => { T.diz = T.de('A pista').length; const q = T.acao('A pista', 'Dançar'); T.quadros(60); const r = T.g.noite.danca.ativa && !T.f.tela.aberta; T.g.noite.danca.acaba(true); T.quadros(6); return JSON.stringify([q, r, T.f.tela.aberta]); });
      ok('dança na pista', pista === '["Dançar",true,true]', pista);
      await E(() => { T.quadros(30); T.quadro(); });
      if (FOTOS) await page.screenshot({ path: `${FOTOS}/festa-jogo${CELULAR ? '-cel' : ''}.png` });
    }
    if (parte === 'casas') {
      for (const [id, comida, som, n] of [['quitinete', 'salgado', 'reggae', 4], ['morro', 'churrasco', 'forro', 5], ['quintal', 'mesa', 'brega', 6], ['praia', 'mesa', 'forro', 6], ['luxo', 'mesa', 'funk', 6]]) {
        const r = await E(([id, comida, som, gente]) => {
          T.zera();
          T.casa(id);
          const t0 = performance.now();
          T.festa(id, comida, som, gente);
          const ms = performance.now() - t0;
          const p = T.g.imoveis.m.interiores.dentro;
          const l = gente.map((g) => p.cena.itens.find((i) => i.name === ({ cadim: 'Cadim', tonhao: 'Tonhão', socorro: 'Dona Socorro', ze: 'Seu Zé', catraca: 'Catraca', corisco: 'Corisco' })[g])?.pos);
          let perto = 9;
          l.forEach((a, i) => l.forEach((b, k) => k > i && a && b && (perto = Math.min(perto, a.distanceTo(b)))));
          const peso = T.quadro();
          const mesa = p.cena.itens.find((i) => i.name === 'Mesa da festa').pos;
          const m = T.f.posto.pista;
          // de um canto da sala, olhando para o meio
          const q = p.predio.partes.sala.sala;
          return { n: l.filter(Boolean).length, perto: +perto.toFixed(2), peso, ms: Math.round(ms), m: m.toArray(), mesa: mesa.toArray() };
        }, [id, comida, som, GENTE.slice(0, n)]);
        ok(`${id}: todos couberam, sem ninguém em cima de ninguém`, r.n === n && r.perto > 0.5, JSON.stringify(r));
        ok(`${id}: peso`, r.peso.calls <= (CELULAR ? 150 : 250) && r.peso.tri <= 300000, JSON.stringify(r.peso));
        const [mx, my, mz] = r.m;
        const k = { quitinete: [2.3, 1.9], morro: [2.2, 1.6], quintal: [2.4, 1.9], praia: [2.6, 2.2], luxo: [4.2, 3.0] }[id];
        await foto(id, [mx + k[0], my + 2.15, mz + k[1]], [mx - 0.5, my + 0.95, mz - 0.5], 74);
      }
    }
    if (parte === 'rua') {
      await E((g) => { T.casa('morro'); T.festa('morro', 'mesa', 'funk', g); T.f.atual.volume = 3; T.ate(() => document.querySelector('.panel:not(.hidden)'), 60); }, GENTE.slice(0, 4));
      ok('o vizinho reclama', /TOC, TOC/.test(await painel()), await painel());
      await aperta('Entra! Come');
      ok('ganhou o prato e acalmou', await E(() => T.f.atual.calmo && T.f.atual.rodadas === 3 && T.f.atual.barulho < 45));
      const s = await E(() => { T.f.atual.volume = 3; T.f.atual.t = 0; return T.ate(() => document.querySelector('.panel:not(.hidden)'), 90); });
      ok('insistindo, vem a polícia', /POLÍCIA/.test(await painel()), s.toFixed(0) + ' s ' + (await painel()).slice(0, 160));
      const d = await E(() => T.g.wallet.cents);
      await aperta('Pagar a multa');
      ok('pagou R$50 e a festa continua baixinho', await E((d) => T.g.wallet.cents === d - 5000 && T.f.atual?.volume === 1, d));
      // som baixo o tempo todo: a rua não reclama
      ok('com o som no ponto e um cuidado, ninguém reclama', await E((g) => { T.zera(); T.festa('morro', 'mesa', 'forro', g); let pior = 0; for (let i = 0; i < 1500; i++) { T.quadros(1); if (!T.f.atual) break; if (T.f.atual.barulho > 45) T.f.atual.volume = 1; if (T.f.atual.barulho < 10) T.f.atual.volume = 2; pior = Math.max(pior, T.f.atual.barulho); } return pior < 60 && !T.f.atual?.queixa; }, GENTE.slice(0, 4)));
      const f = await E(() => { const h = T.g.escola.historia; for (const k of ['livia', 'rita']) Object.assign(h.lacos[k], { estado: 'namoro', v: 70 }); T.zera(); T.festa('morro', 'mesa', 'forro', ['cadim', 'livia', 'rita']); T.ate(() => document.querySelector('.panel:not(.hidden)'), 40); return h.namoradas.length; });
      ok('duas namoradas na mesma festa dão confusão', f === 2 && /O SOM PAROU/.test(await painel()), await painel());
      await aperta('É com a Lívia');
      ok('a Rita foi embora magoada', await E(() => T.g.escola.historia.lacos.rita.estado === 'magoada' && !T.f.atual.gente.includes('rita') && T.f.atual.gente.includes('livia')), await E(() => T.aviso()));
    }
    if (parte === 'fim') {
      await E((g) => { T.casa('morro'); T.festa('morro', 'mesa', 'forro', g); T.v = T.g.amizade.lacos.cadim.v = 50; T.f.atual.anima = 92; T.f.atual.papos.add('cadim'); T.f.atual.t = 149.5; T.f.atual.volume = 1; T.quadros(30); }, GENTE.slice(0, 4));
      await page.waitForTimeout(1400);
      await E(() => T.quadros(20));
      ok('acabou com nota alta, e a amizade cresceu', await E(() => !T.f.atual && T.f.melhor >= 80 && T.g.amizade.lacos.cadim.v > T.v + 5), await E(() => `${T.aviso()} ${T.v} ${T.g.amizade.lacos.cadim.v}`));
      ok('ficou a bagunça, e não dá outra festa', await E(() => T.f.sujas.has('morro') && /bagunça/.test(T.f.porque('morro'))));
      if (FOTOS) { const q = await E(() => T.g.imoveis.m.interiores.dentro.cena.itens.find((i) => i.name === 'Bagunça da festa').pos.toArray()); await foto('bagunca', [q[0] + 2.2, q[1] + 1.4, q[2] + 1.7], [q[0] - 0.5, q[1] - 0.7, q[2] - 0.5], 74); }
      await page.waitForTimeout(1500);
      await E(() => T.acao('Bagunça da festa', 'Arrumar'));
      await page.waitForTimeout(2700);
      await E(() => T.quadros(10));
      ok('arrumou a casa', await E(() => !T.f.sujas.size && !T.de('Bagunça da festa').length), await E(() => T.aviso()));
      ok('só daqui a uns dias', await E(() => { T.f.ultima = T.g.clock.day; T.dia(6, 19); T.f.ultima = T.g.clock.day - 1; return /descansar/.test(T.f.porque('morro')); }), await E(() => T.f.porque('morro')));
      const r = await E(() => { const n = T.g.noite; T.f.sujas.add('praia'); const d = JSON.parse(JSON.stringify(n.guarda())); n.volta({ festa: { sujas: ['x'], feitas: 'a' } }); const z = [T.f.sujas.size, T.f.feitas]; n.volta(d); return [...z, T.f.sujas.has('praia'), T.f.feitas > 0]; });
      ok('salva e volta; estragado começa do zero', JSON.stringify(r) === '[0,0,true,true]', JSON.stringify(r));
      await E((g) => { T.f.sujas.clear(); T.casa('morro'); T.festa('morro', 'mesa', 'forro', g); T.v = T.g.amizade.lacos.cadim.v; T.g.imoveis.m.interiores.larga(); T.g.imoveis.saiu(); T.quadros(4); }, GENTE.slice(0, 2));
      ok('sair de casa acaba a festa', await E(() => !T.f.atual && !T.f.tela.aberta && T.g.amizade.lacos.cadim.v < T.v), await E(() => T.aviso()));
    }
  }
  ok('sem erros na página', !erros.length, erros.slice(0, 4).join(' || '));
  await browser.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
