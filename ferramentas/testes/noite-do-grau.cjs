// Noite do Grau: inscrição, passadas de bicicleta e de moto, queda, jurados, prêmio, troféu e salvamento.
// Uso: URL_JOGO=http://localhost:4190/?sem-abertura node ferramentas/testes/noite-do-grau.cjs [bike moto queda salvo] [CELULAR=1] [FOTOS=pasta]
const { chromium } = require('playwright');
const { FOTOS, CELULAR, ESCALA } = process.env;
const partes = process.argv.slice(2).length ? process.argv.slice(2) : ['bike', 'moto', 'queda', 'salvo'];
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
    await page.screenshot({ path: `${FOTOS}/grau-${nome}${CELULAR ? '-cel' : ''}.png` });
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
  await E(() => {
    const r = (T.r = T.g.noite.grau);
    T.dia(6, 20);
    T.g.wallet.earn(50000);
    T.poe(r.noMapa.x - 4.4, T.g.cityData.heightAt(r.noMapa.x - 4.4, r.noMapa.z + 1), r.noMapa.z + 1, -Math.PI / 2);
    T.quadros(60);
    /** Acelera reto e segura o equilíbrio apertando e soltando (ou, `ruim`, segura até cair). */
    T.guia = (ruim) => {
      const p = r.prova;
      const I = T.g.input;
      if (p?.passo !== 'corre') return I.setVirtualMove(0, 0, false), I.release('KeyG');
      const v = p.v;
      const x = v.position.x + 300;
      const rumo = p.sentido > 0 ? 0 : Math.PI;
      const d = Math.atan2(Math.sin(rumo - v.heading), Math.cos(rumo - v.heading));
      I.setVirtualMove(Math.max(-1, Math.min(1, -d * 3 + x * 0.15 * p.sentido)), v.speed < 7 ? 1 : 0.6, false);
      const quer = ruim ? 9 : v.pontoDoGrau.ponto * 0.96;
      if (v.grau + v.vGrau * 0.25 < quer) I.press('KeyG');
      else I.release('KeyG');
    };
  });
  /** Joga até o passo `passo` (ou até acabar). Devolve os segundos. */
  const ate = async (passo, ruim = false, s = 60) => E(([passo, ruim, s]) => { let k = 0; for (; k < s * 30 && T.r.prova && T.r.prova.passo !== passo; k++) T.guia(ruim), T.quadros(1); return [k / 30, T.r.prova && { passo: T.r.prova.passo, rodada: T.r.prova.rodada, pontos: Math.round(T.r.prova.pontos), total: T.r.prova.total, melhor: T.r.prova.melhor, v: T.r.prova.v.speed }]; }, [passo, ruim, s]);
  const P = (x, y, z) => E(([x, y, z]) => T.r.em(x, y, z).toArray(), [x, y, z]);
  const disputa = async (roda, ruim = false) => {
    await E((r) => { T.r.comeca(r, null); T.quadros(4); }, roda);
    const l = [];
    for (let i = 0; i < 3; i++) {
      await ate('corre', ruim);
      if (!i) {
        await E((ruim) => { for (let k = 0; k < 300 && T.r.prova.passo === 'corre'; k++) T.guia(ruim), T.quadros(1); }, ruim);
        await foto(`${roda}-passada`);
        const q = await E(() => T.r.prova.v.position.toArray());
        await foto(`${roda}-lado`, [q[0] + 4.2, q[1] + 1.2, q[2] + 2], [q[0], q[1] + 0.8, q[2]], 55);
      }
      l.push(await ate('troca', ruim));
      await page.waitForTimeout(1000);
      await E(() => T.quadros(12));
      if (!i) await foto(`${roda}-nota`), l.push(await E(() => T.r.prova?.passo));
      await E(() => { for (let k = 0; k < 130 && T.r.prova?.passo === 'nota'; k++) T.quadros(1); });
    }
    return l;
  };
  for (const parte of partes) {
    if (parte === 'bike') {
      await foto('rua', await P(3.6, 4.2, 24), await P(-1, 0.4, -4), 60);
      await foto('jurados', await P(2.5, 2, -6), await P(7, 1, -1), 60);
      const r = await E(() => ({ aberto: T.r.aberto, op: T.de('Mestre Zóio, da Noite do Grau').map((a) => a.label), mostra: !!T.r.mostra }));
      ok('a festa está montada, com o Mestre e o menino empinando', r.aberto && r.op.length === 2 && r.mostra, JSON.stringify(r));
      const m = await E(() => { let g = 0; let n = 0; let l = T.r.mostra.lado; for (let i = 0; i < 1900; i++) { T.quadros(1); const q = T.r.mostra; if (q.v.grau > 0.6) g++; if (q.lado !== l) (l = q.lado), n++; } return { g: g / 30, n, x: T.r.mostra.v.position.x }; });
      ok('o menino vai e volta numa roda só', m.g > 8 && m.n >= 2 && Math.abs(m.x + 300) < 5, JSON.stringify(m));
      await foto('menino');
      await E(() => T.acao('Mestre Zóio, da Noite do Grau', 'disputa'));
      await aperta('Entendi');
      await foto('mesa');
      await aperta('Bicicleta');
      const antes = await E(() => T.g.wallet.cents);
      await aperta('do Mestre');
      await page.waitForTimeout(2700);
      const c = await E(() => { T.quadros(10); const p = T.r.prova; const o = p && { pago: T.g.wallet.cents, d: T.g.garage.driving === p.v }; T.r.desmonta(); T.g.player.standUp(); return o; });
      ok('paga a inscrição e o empréstimo e já começa montado', c?.d && antes - c.pago === 800, JSON.stringify([antes, c]));
      const l = await disputa('bike');
      ok('três passadas com pontos', l.filter((q) => q[1]?.pontos > 400).length === 3 && l.includes('nota'), JSON.stringify(l));
      const f = await E(() => ({ p: !!T.r.prova, t: document.querySelector('.panel:not(.hidden)')?.textContent, g: T.r.ganhou.bike, tr: T.g.trofeus.ganhos.has('grau'), rec: T.r.recorde.bike, pe: !T.g.garage.driving }));
      ok('quem equilibra bem ganha o troféu', !f.p && f.g === 1 && f.tr && f.pe, JSON.stringify(f));
      await foto('resultado');
      await aperta('Valeu');
      await E(() => T.acao('Mestre Zóio, da Noite do Grau', 'disputa'));
      ok('uma vez por noite em cada categoria', await E(() => /já disputou/.test(document.querySelector('.panel:not(.hidden)')?.textContent ?? '')));
      await aperta('Só olhar');
    }
    if (parte === 'moto') {
      const l = await disputa('moto');
      ok('moto: três passadas com pontos', l.filter((q) => q[1]?.pontos > 400).length === 3, JSON.stringify(l));
      ok('moto: acabou e mostrou o resultado', await E(() => !T.r.prova && /LUGAR/.test(document.querySelector('.panel:not(.hidden)')?.textContent ?? '')), await E(() => document.querySelector('.panel:not(.hidden)')?.textContent));
      await aperta('Valeu');
    }
    if (parte === 'queda') {
      const tinha = await E(() => T.r.ganhou.moto);
      const l = await disputa('moto', true);
      ok('segurou demais: cai, perde metade e continua na próxima', l.filter((q) => q?.[1]?.pontos < 400).length === 3, JSON.stringify(l));
      ok('perde, sem prêmio', await E((t) => /5º LUGAR/.test(document.querySelector('.panel:not(.hidden)')?.textContent ?? '') && T.r.ganhou.moto === t, tinha), await E(() => document.querySelector('.panel:not(.hidden)')?.textContent));
      await aperta('Valeu');
      ok('a emprestada voltou para o Mestre e a pessoa está de pé', await E(() => { T.quadros(30); return !T.g.garage.list.some((v) => v.id === 'do-mestre') && !T.g.player.anchor; }));
    }
    if (parte === 'salvo') {
      const r = await E(() => { const n = T.g.noite; T.r.ganhou.moto = 2; T.r.recorde.moto = 4321; const d = JSON.parse(JSON.stringify(n.guarda())); n.volta({ grau: { ganhou: 3, recorde: 'x' } }); const z = T.r.recorde.moto; n.volta(d); return [z, T.r.ganhou.moto, T.r.recorde.moto]; });
      ok('salva e volta; estragado começa do zero', JSON.stringify(r) === '[0,2,4321]', JSON.stringify(r));
      ok('segunda-feira não tem', await E(() => { T.dia(7, 20); return !T.r.aberto; }));
    }
  }
  ok('sem erros na página', !erros.length, erros.slice(0, 4).join(' || '));
  await browser.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
