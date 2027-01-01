// Baile do Treme-Terra: roda, explicação, dança no ritmo, batalha, prêmio, arma proibida, barracas, peso e salvamento.
// Uso: URL_JOGO=http://localhost:4190/?sem-abertura node ferramentas/testes/baile.cjs [roda batalha resto] [CELULAR=1] [FOTOS=pasta]
const { chromium } = require('playwright');
const { FOTOS, CELULAR, ESCALA } = process.env;
const partes = process.argv.slice(2).length ? process.argv.slice(2) : ['roda', 'batalha', 'resto'];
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
    await page.screenshot({ path: `${FOTOS}/baile-${nome}${CELULAR ? '-cel' : ''}.png` });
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
  /** Dança até o fim; `erra` deixa passar uma seta a cada tantas. `para` pausa no meio para a foto. */
  const danca = async (erra = 0, fotos = '') => {
    const anda = (n) => E(([n, erra]) => {
      const d = T.g.noite.danca;
      let k = 0;
      for (; k < n && d.ativa; k++) {
        const i = d.notas.findIndex((q) => !q.fim && q.t - d.t > -0.06);
        const q = d.notas[i];
        const bate = q && Math.abs(q.t - d.t) < 0.05 && !(erra && i % erra === 0);
        if (bate) d.tela.toca(q.q, true);
        T.quadros(1);
        if (bate) d.tela.toca(q.q, false);
      }
      return d.ativa;
    }, [n, erra]);
    if (fotos) { await anda(330); await foto(fotos); }
    for (let i = 0; i < 12 && (await anda(300)); i++);
    await E(() => T.quadros(3));
    return E(() => T.aviso());
  };
  const Y = await E(() => {
    T.b = T.g.noite.baile;
    T.dia(5, 22);
    const y = T.g.cityData.pisoEm(-100.5, 455);
    T.poe(-100.5, y, 455, 0);
    T.quadros(60);
    return y;
  });
  for (const parte of partes) {
    await E(() => T.dia(5, 22));
    if (parte === 'roda') {
      await foto('geral', [-100.5, Y + 3.2, 447.5], [-100.5, Y + 2.4, 463], 62);
      ok('o sábado abre o baile', await E(() => T.b.aberto && T.b.festa.visible));
      ok('a roda tem a opção', (await E(() => T.acao('A roda de dança', 'Entrar'))) !== '');
      await E(() => T.quadros(2));
      ok('primeiro vem a explicação', /COMO FUNCIONA/.test(await painel()), await painel());
      await aperta('Entendi');
      ok('depois as três danças', /de boa.*passinho.*Batalha/s.test(await painel()), await painel());
      const antes = await E(() => T.g.crime.ficha?.fama ?? T.g.crime.reputacao ?? 0);
      await aperta('Mostrar o passinho');
      const t = await danca(0, 'danca');
      ok('dançou tudo: nota alta e fama', /fama/.test(t) && (await E(() => T.b.recorde)) >= 85, t + ' | ' + antes);
      await E(() => T.b.comeca('boa'));
      const u = await danca(1);
      ok('sem apertar nada: zero ponto e uma dica', /^0 pontos/.test(u) && /bumbo/.test(u), u);
      await E(() => { T.b.comeca('boa'); T.quadros(60);  });
      ok('dá para sair no meio', await E(() => { T.g.noite.danca.acaba(true); T.quadros(4); return !T.g.noite.danca.ativa && !T.g.player.anchor; }));
    }
    if (parte === 'batalha') {
      await E(() => { T.b.viu = true; T.din = T.g.wallet.cash ?? T.g.wallet.balance; T.b.roda(); T.quadros(2); });
      await aperta('Batalha com o Kelsinho');
      const t = await danca(0, 'batalha');
      ok('ganha a batalha, o dinheiro e o troféu', /ganhou do Kelsinho/.test(t) && (await E(() => T.b.ganhas === 1 && T.g.trofeus.ganhos.has('baile'))), t);
      await E(() => { T.b.roda(); T.quadros(2); });
      ok('uma batalha por noite', await E(() => [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].find((q) => q.textContent.includes('Batalha'))?.className.includes('apagada')), await painel());
      await aperta('Dançar de boa');
      await danca();
      await E(() => { T.b.foi.batalha = -1; T.b.comeca('batalha'); });
      const u = await danca(2);
      ok('errando metade, o Kelsinho leva', /levou: /.test(u), u);
    }
    if (parte === 'resto') {
      ok('arma não entra no baile', await E(() => { const a = T.g.crime.arsenal; a.ganha('pistola', 10); T.quadros(4); const r = a.saca('pistola'); T.quadros(4); return !r && !a.sacada; }), await E(() => T.aviso()));
      for (const n of ['Espetinho do Bigode · Seu Bigode', 'Geladinho da Vó Nena · Vó Nena', 'Sucos da Flor · Flor']) ok(n, (await E((n) => T.de(n).map((a) => a.label).join(), n)).includes('Comprar'));
      await E(() => { T.acao('DJ Moringa', 'Falar'); T.quadros(2); });
      await aperta('Pedir outra música');
      ok('o DJ troca a música', await E(() => T.b.som.kind === 'funk2'));
      const p = await E((Y) => T.quadro([-100.5, Y + 3, 448], [-100.5, Y + 2, 463], 60), Y);
      ok('peso do baile', p.calls <= (CELULAR ? 150 : 250) && p.tri <= 300000, JSON.stringify(p));
      const r = await E(() => { const n = T.g.noite; T.b.ganhas = 2; T.b.recorde = 77; const d = JSON.parse(JSON.stringify(n.guarda())); n.volta({ baile: { ganhas: 'x', foi: 3 } }); const z = T.b.ganhas; n.volta(d); return [z, T.b.ganhas, T.b.recorde]; });
      ok('salva e volta; estragado começa do zero', JSON.stringify(r) === '[0,2,77]', JSON.stringify(r));
      ok('no domingo à noite não tem, e nada fica no caminho', await E(() => { T.dia(6, 22); T.quadros(10); return !T.b.aberto && !T.b.festa.visible && !T.b.corpos.some((c) => c.isEnabled()); }));
    }
  }
  ok('sem erros na página', !erros.length, erros.slice(0, 4).join(' || '));
  await browser.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
