// Clube Lua Nova: revista na porta, roupa, arma, bar, tontura, pista, camarote, confusão, expulsão e salvamento.
// Uso: URL_JOGO=http://localhost:4190/?sem-abertura node ferramentas/testes/balada.cjs [porta bar confusao resto] [CELULAR=1] [FOTOS=pasta]
const { chromium } = require('playwright');
const { FOTOS, CELULAR, ESCALA } = process.env;
const partes = process.argv.slice(2).length ? process.argv.slice(2) : ['porta', 'bar', 'confusao', 'resto'];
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
    await page.screenshot({ path: `${FOTOS}/balada-${nome}${CELULAR ? '-cel' : ''}.png` });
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
  const som = (t) => page.waitForTimeout(t);
  await E(() => {
    T.b = T.g.noite.balada;
    T.s = T.g.servicos.lista.find((q) => q.id === 158);
    T.roupa = () => (delete T.g.player.look.look.calcado, T.g.player.look.setOutfit({ name: 'Camiseta preta', shirt: '#9cc3e6', stripe: '#ffffff', shorts: '#2b2f3a', cap: null, estampa: 'botoes', sandal: '#eceae4', calca: true }));
    T.rua = () => { const q = T.s.portas[0]; T.poe(q.x + Math.cos(q.ang) * 2.4, q.y, q.z + 3.6, 0); T.quadros(30); };
    T.dentro = () => T.g.servicos.interiores.dentro?.s.id === 158;
    T.entra = () => { T.b.liberou = T.b.noite; T.g.servicos.interiores.poe(T.s, T.s.portas[0]); T.quadros(20); };
    T.g.wallet.earn(100000);
    T.dia(5, 22.5);
    T.rua();
  });
  for (const parte of partes) {
    await E(() => { document.querySelector('.panel:not(.hidden) .panel-close')?.click(); T.b.volta({ viu: true }); T.g.servicos.interiores.larga(); T.dia(5, 22.5); T.rua(); });
    if (parte === 'porta') {
      const q = await E(() => { const q = T.s.portas[0]; return [q.x, q.y, q.z]; });
      await foto('rua', [q[0] + 13, q[1] + 2.4, q[2] + 6], [q[0], q[1] + 2.3, q[2] + 1], 58);
      await E(() => { T.b.viu = false; });
      ok('a porta só abre depois da revista', /Identidade/.test(await E(() => T.g.noite.tranca(T.s))));
      await E(() => { T.acao('Jamanta, segurança do Lua Nova', 'identidade'); T.quadros(2); });
      ok('primeiro vem a explicação', /COMO FUNCIONA/.test(await painel()), await painel());
      await aperta('Entendi');
      ok('de roupa de jogo e chinelo não entra', /falta/.test(await painel()), await painel());
      await aperta('Onde eu compro');
      ok('mostra a loja no mapa', /está no mapa/.test(await E(() => T.aviso())), await E(() => T.aviso()));
      await E(() => { T.roupa(); Object.defineProperty(T.g.house.roupas, 'suja', { get: () => false }); T.g.needs.add('higiene', 100); T.g.crime.arsenal.ganha('pistola', 10); T.quadros(4); T.b.revista(); T.quadros(2); });
      ok('arrumado, passa; a arma fica com ele', /arma fica guardada/.test(await painel()), await painel());
      await aperta('Pagar e entrar');
      await som(1800);
      await E(() => T.quadros(10));
      await som(900);
      await E(() => T.quadros(10));
      ok('pagou e entrou', await E(() => T.dentro()), await E(() => T.aviso()));
      ok('lá dentro não saca arma', await E(() => { const a = T.g.crime.arsenal; const r = a.saca('pistola'); T.quadros(4); return !r && !a.sacada; }));
      ok('sexta e sábado, à noite', await E(() => { const h = []; for (const [d, x] of [[3, 23], [4, 23], [5, 23], [6, 2], [6, 23]]) T.g.clock.minutes = (d * 24 + x) * 60, h.push(+T.b.aberta); return h.join('') === '01110'; }), await E(() => T.g.clock.minutes));
    }
    if (parte === 'bar') {
      await E(() => T.entra());
      const P = (x, y, z) => E(([x, y, z]) => T.g.servicos.interiores.dentro.em(x, y, z).toArray(), [x, y, z]);
      await foto('pista', await P(0, 2.4, -4), await P(0.6, 1.7, -16), 68);
      await foto('bar', await P(3, 2.2, -15), await P(-6.5, 1.3, -8.5), 62);
      await foto('camarote', await P(2.5, 2.6, -5), await P(7.5, 0.9, -13), 62);
      await foto('dj', await P(0.6, 1.9, -14), await P(0.6, 2.2, -20), 60);
      await E(() => { T.acao('Nininho do Bar (bar)', 'bebida'); T.quadros(2); });
      await aperta('Lua Cheia');
      ok('o drinque sobe a tontura', await E(() => Math.abs(T.b.tonto - 0.3) < 0.01), await E(() => T.b.tonto));
      await E(() => { T.b.bar(); T.quadros(2); });
      await aperta('Cerveja');
      ok('a cerveja conta uma vez só', await E(() => Math.abs(T.b.tonto - 0.47) < 0.01), await E(() => T.b.tonto));
      const gira = await E(() => { T.b.tonto = 0.8; T.quadros(120); let m = 0; const R = T.g.noite.balada.balanca; T.b.balanca = function (c, d) { T.cam = c; R.call(T.b, c, d); }; T.quadros(2); for (let i = 0; i < 120; i++) T.quadros(1), (m = Math.max(m, Math.abs(new T.V(1, 0, 0).applyQuaternion(T.cam.quaternion).y))); return m; });
      ok('a tela entorta', gira > 0.05 && gira < 0.3, gira);
      await foto('tonto');
      await E(() => { T.b.tonto = 0.85; T.b.bar(); T.quadros(2); });
      await aperta('Lua Cheia');
      ok('o bar não serve mais álcool', /só água/.test(await E(() => T.aviso())), await E(() => T.aviso()));
      await E(() => { T.b.bar(); T.quadros(2); });
      await aperta('Água com gelo');
      ok('a água melhora', await E(() => T.b.tonto < 0.72), await E(() => T.b.tonto));
      ok('e o tempo também', await E(() => { const a = T.b.tonto; T.g.clock.advance(60); T.quadros(3); return a - T.b.tonto > 0.2; }));
      await E(() => { T.b.tonto = 0; T.acao('A pista', 'Dançar'); T.quadros(2); });
      await aperta('debaixo da lua');
      const t = await danca(0, 'danca');
      ok('dançou e virou destaque', /destaque da noite/.test(t), t);
      await E(() => { T.acao('Entrada do camarote', 'camarote'); T.quadros(2); });
      await aperta('Pagar o camarote');
      ok('a corda abre', await E(() => T.b.noCamarote && !T.de('Entrada do camarote').length));
      ok('sobe andando no camarote', await E(() => { const d = T.g.servicos.interiores.dentro; const a = d.em(3.9, 0.05, -7.45); T.g.player.teleport(new T.V(a.x, a.y + 0.95, a.z)); T.quadros(5); for (let i = 0; i < 90; i++) { const r = T.g.cam.yaw; T.g.input.setVirtualMove(Math.cos(r), -Math.sin(r) * 1, false); T.quadros(1); } T.g.input.setVirtualMove(0, 0, false); return T.g.player.feet().x - a.x > 1 && T.g.player.feet().y - a.y > 0.1; }), await E(() => JSON.stringify(T.g.player.feet())));
      await E(() => { T.b.bar(); T.quadros(2); });
      ok('guaraná de graça no camarote', /de graça/.test(await painel()));
      await aperta('Guaraná');
    }
    if (parte === 'confusao') {
      await E(() => { T.entra(); T.b.provoca(); T.quadros(2); });
      await aperta('Deixar para lá');
      ok('deixar para lá resolve', await E(() => T.dentro() && T.b.pode));
      await E(() => { T.b.provoca(); T.quadros(2); });
      await aperta('Empurrar');
      for (let i = 0; i < 4; i++) await som(700), await E(() => T.quadros(10));
      ok('quem empurra vai para a rua e não volta hoje', await E(() => !T.dentro() && !T.b.pode && /não/i.test(T.g.noite.tranca(T.s))), await E(() => T.g.noite.tranca(T.s)));
      ok('no outro dia volta', await E(() => { T.dia(4 + 7, 23); return /Identidade/.test(T.g.noite.tranca(T.s)); }));
      await E(() => { T.dia(5, 23); T.b.barrado = -1; T.entra(); T.b.tonto = 1; T.quadros(3); });
      for (let i = 0; i < 4; i++) await som(700), await E(() => T.quadros(10));
      ok('bebeu demais: também sai', await E(() => !T.dentro() && T.b.barrado === T.b.noite && T.b.tonto < 0.75));
    }
    if (parte === 'resto') {
      await E(() => T.entra());
      const p = await E(() => { const d = T.g.servicos.interiores.dentro; return T.quadro(d.em(0, 2.4, -4).toArray(), d.em(0.6, 1.7, -16).toArray(), 68); });
      ok('peso lá dentro', p.calls <= 150 && p.tri <= 300000, JSON.stringify(p));
      ok('fecha às 4h e todo mundo sai', await E(() => { T.g.clock.minutes = (6 * 24 + 4.2) * 60; T.quadros(10); return !T.b.aberta; }));
      const r = await E(() => { const n = T.g.noite; T.b.recorde = 66; T.b.tonto = 0.4; const d = JSON.parse(JSON.stringify(n.guarda())); n.volta({ balada: { recorde: 'x', tonto: 9 } }); const z = [T.b.recorde, T.b.tonto]; n.volta(d); return [...z, T.b.recorde, T.b.tonto]; });
      ok('salva e volta; estragado começa do zero', r[0] === 0 && r[1] <= 1 && r[2] === 66 && Math.abs(r[3] - 0.4) < 0.01, JSON.stringify(r));
    }
  }
  ok('sem erros na página', !erros.length, erros.slice(0, 4).join(' || '));
  await browser.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
