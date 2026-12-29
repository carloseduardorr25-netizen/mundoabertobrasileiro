// Mudar o visual: salão (corte, cor, barba), lojas de roupa e de calçado, guarda-roupa de casa. Confere a prova sem pagar,
// o toque duplo no pagar, a cena, o que fica no jogo salvo, jogo salvo antigo, uniforme por cima e o corpo em várias poses.
// uso: node visual.cjs [salao | roupa | calcado | casa | antigo | uniforme | poses]   (sem nada, tudo)
// FOTOS=pasta guarda fotos; CELULAR=1 usa a tela do celular em pé; ESCALA=2 para fotos nítidas
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const so = process.argv[2]?.split(',');
const { FOTOS, CELULAR, ESCALA } = process.env;
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: CELULAR ? { width: 390, height: 780 } : { width: 844, height: 390 }, deviceScaleFactor: +(ESCALA ?? 1), isMobile: !!CELULAR, hasTouch: !!CELULAR })).newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message + (e.stack || '').split('\n').slice(1, 4).join('|')));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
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
      // (espera o último quadro de verdade entregar a vez)
      pronto: () => !!f,
      quadros(n, dt = 33) {
        // (as fotinhas das opções continuam sendo desenhadas)
        g.renderer.render = (cena, cam) => (cena === g.scene ? undefined : desenha(cena, cam));
        for (let i = 0; i < n; i++) f((t += dt));
        g.renderer.render = desenha;
      },
      quadro() { f((t += 33)); return { calls: g.renderer.info.render.calls, tri: g.renderer.info.render.triangles }; },
      ate(ok, s = 60) {
        let k = 0;
        for (; k < s * 30 && !ok(); k++) T.quadros(1);
        return k / 30;
      },
      poe(x, y, z) { g.player.standUp(); g.player.teleport(new V(x, y + 0.95, z)); g.city.prime(x, z); T.quadros(20); },
      acao(nome, texto) {
        const pe = g.player.feet();
        const l = g.ix.list.concat(g.servicos.interiores.dentro?.cena.itens ?? []).filter((i) => (nome ? i.name === nome : i.pos.distanceTo(pe) < 14)).sort((a, b) => a.pos.distanceTo(pe) - b.pos.distanceTo(pe));
        for (const i of l) { const a = i.actions().find((q) => q.label.includes(texto)); if (a) return a.run(), a.label; }
        return '';
      },
      clica(sel) { const b = document.querySelector(`.panel:not(.hidden) ${sel}`); if (!b || b.disabled) return false; b.click(); return true; },
      escolhe(aba, id) { document.querySelector(`.visual [data-aba="${aba}"]`)?.click(); const b = document.querySelector(`.visual [data-id="${id}"]`); b?.click(); return !!b; },
      est: () => { const { look } = g.player; const { pecas, ...o } = look.outfit; return { cents: g.wallet.cents, a: look.aparencia, roupa: o, nome: o.name, filma: g.visual.filmando, tela: g.visual.escolhendo, senta: g.player.anchor?.kind, y: g.player.feet().y, total: document.querySelector('.visual .pagar')?.textContent }; },
      salvo: () => { const p = g.salvo.foto().partes; return JSON.stringify([p.cabelo, p.roupa, p.visual.pecas, p.visual.compradas, p.calcado]); },
      fotinhas: () => T.ate(() => [...document.querySelectorAll('.visual .foto')].every((q) => q.style.backgroundImage), 3),
      prepara() { g.wallet.cents = 20000; for (const [id, n] of [...g.wallet.items]) g.wallet.removeItem(id, n); Object.assign(g.needs, { fome: 15, sede: 15, energia: 90, higiene: 60, diversao: 40 }); },
    });
  });
  await page.waitForFunction(() => T.pronto());
  const E = (f, a) => page.evaluate(f, a);
  let nf = 0;
  const foto = async (nome) => {
    if (!FOTOS) return;
    const r = await E(() => T.quadro());
    await page.waitForTimeout(150);
    await page.screenshot({ timeout: 90000, path: `${FOTOS}/${CELULAR ? 'cel-' : ''}${String(++nf).padStart(2, '0')}-${nome}.png` });
    console.log(`       foto ${nome}: ${r.calls} desenhos, ${Math.round(r.tri / 1000)} mil triângulos`);
  };
  const hora = (h) => E((h) => { __game.clock.minutes = (2 * 24 + h) * 60; T.quadros(3); }, h);
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const dentro = (id) => E((id) => { const g = __game; g.servicos.interiores.larga(); const s = g.servicos.lista.find((q) => q.id === id); g.servicos.interiores.poe(s, s.portas[0]); T.quadros(10); return s.nome; }, id);
  /** Prova sem pagar, sai; prova de novo, paga com toque duplo, vê (ou pula) a cena. `abre`: [nome, ação]. */
  const visita = async (nome, abre, escolhas, custo, { pula = false } = {}) => {
    await E(() => T.prepara());
    const a = await E(() => T.est());
    const s0 = await E(() => T.salvo());
    confere(`${nome}: abre a tela`, !!(await E(([n, l]) => T.acao(n, l), abre)) && (await E(() => (T.quadros(25), T.est().tela))));
    for (const [aba, id] of escolhas) {
      confere(`${nome}: tem ${id}`, await E(([aba, id]) => T.escolhe(aba, id), [aba, id]));
      if (FOTOS) await E(() => (T.fotinhas(), T.quadros(25))), await foto(`${nome}-${id}`);
    }
    let e = await E(() => T.est());
    confere(`${nome}: muda na hora e não cobra`, (!igual(e.a, a.a) || !igual(e.roupa, a.roupa)) && e.cents === a.cents, e.total);
    confere(`${nome}: o que não foi pago não vai para o jogo salvo`, (await E(() => T.salvo())) === s0);
    e = await E(() => (document.querySelector('.visual .leave').click(), T.quadros(5), T.est()));
    confere(`${nome}: sair volta como estava`, igual(e.a, a.a) && igual(e.roupa, a.roupa) && !e.filma && !e.senta && e.cents === a.cents, igual(e.a, a.a) ? '' : JSON.stringify([a.a, e.a]));
    await E(([n, l]) => T.acao(n, l), abre);
    for (const q of escolhas) await E(([aba, id]) => T.escolhe(aba, id), q);
    await E(() => { const b = document.querySelector('.visual .pagar'); b.click(); b.click(); });
    e = await E(() => T.est());
    confere(`${nome}: paga uma vez`, e.cents === a.cents - custo && !e.tela, `${a.cents} - ${custo} = ${e.cents}`);
    const pago = await E(() => T.salvo());
    confere(`${nome}: pagou, já está salvo`, pago !== s0);
    if (e.filma) {
      if (FOTOS) for (const [k, s] of [0.75, 1.4, 1.4, 1.2].entries()) await E((n) => T.quadros(n), Math.round(s * 30)), await foto(`${nome}-cena${k}`);
      if (pula) await E(() => (document.querySelector('.cinema button').click(), T.quadros(3)));
      const t = await E(() => T.ate(() => !__game.visual.filmando, 15));
      confere(`${nome}: a cena ${pula ? 'pula' : 'acaba'}`, t < 9);
    }
    e = await E(() => (T.quadros(10), T.est()));
    confere(`${nome}: fica com o que pagou, em pé, no jogo salvo`, !e.filma && !e.senta && Math.abs(e.y - a.y) < 0.25 && e.cents === a.cents - custo && (await E(() => T.salvo())) === pago, `${a.y.toFixed(2)} -> ${e.y.toFixed(2)}`);
    return e;
  };

  const PARTES = {
    async salao() {
      await hora(14);
      await E(() => T.poe(-8.9, 0.2, -13.6));
      let e = await visita('salao', ['Netinha', 'Pedir'], [['corte', 'moicano'], ['cor', 'platinado'], ['barba', 'cavanhaque']], 800 + 1800 + 400);
      confere('salao: corte, cor e barba ficam', e.a.corte === 'moicano' && e.a.hair === '#e6dfca' && e.a.barba === 'cavanhaque' && e.a.semBone);
      const m = await E(() => { __game.crime.nivel = 1; T.acao('Netinha', 'Pedir'); const r = T.est().filma; __game.crime.acalma(); return r; });
      confere('salao: com a polícia atrás não abre', !m);
      // levado dali no meio da prova: volta como estava
      const l = await E(() => { const a = T.est(); T.acao('Netinha', 'Pedir'); T.quadros(5); T.escolhe('cor', 'azul'); T.poe(-8, 0.2, -5); return [a, T.est()]; });
      confere('salao: tirado da cadeira, desfaz sem cobrar', igual(l[0].a, l[1].a) && !l[1].filma && l[0].cents === l[1].cents);
      confere('barbearia: entra', true, await dentro(27));
      e = await visita('barbearia', ['', 'Pedir um serviço'], [['corte', 'degrade'], ['cor', 'natural'], ['barba', 'desenhada']], 700 + 500 + 500);
      await visita('barbearia (pula)', ['', 'Pedir um serviço'], [['corte', 'trancas'], ['barba', 'cheia']], 1500 + 500, { pula: true });
    },
    async roupa() {
      await hora(14);
      await dentro(17);
      const e = await visita('roupa', ['', 'Provar'], [['topo', 'polo_azul'], ['baixo', 'jeans'], ['pe', 'tenis_branco'], ['cabeca', 'tras_preto']], 2490 + 3490 + 4990 + 1190);
      confere('roupa: veste as quatro peças', e.nome === 'Do meu jeito' && e.roupa.shirt === '#1f3560' && e.roupa.calca && e.roupa.tenis && e.roupa.chapeu === 'tras');
      await visita('roupa (pula)', ['', 'Provar'], [['topo', 'xadrez'], ['baixo', 'cargo'], ['cabeca', 'balde_bege']], 2690 + 3190 + 1490, { pula: true });
      // o que já comprou não paga de novo
      const r = await E(() => { const a = __game.wallet.cents; T.acao('', 'Provar'); T.quadros(3); for (const [p, i] of [['topo', 'polo_azul'], ['baixo', 'jeans'], ['cabeca', 'tras_preto']]) T.escolhe(p, i); document.querySelector('.visual .pagar').click(); T.quadros(5); return [__game.wallet.cents - a, T.est().roupa.shirt, T.est().filma]; });
      confere('roupa: peça comprada veste de graça', igual(r, [0, '#1f3560', false]), r.join(' '));
    },
    async calcado() {
      await hora(14);
      await dentro(19);
      const e = await visita('calcado', ['', 'Ver'], [['pe', 'tenis_vermelho']], 5490);
      confere('calcado: vai no pé', e.roupa.tenis && e.roupa.sandal === '#b3261e');
    },
    async casa() {
      await hora(10);
      await E(() => { __game.servicos.interiores.larga(); T.poe(-7.7, 0.2, 25.6); T.acao('Guarda-roupa', 'Abrir'); T.acao('Guarda-roupa', 'Escolher as peças'); T.quadros(25); });
      const n = await E(() => (T.fotinhas(), document.querySelectorAll('.visual .visual-opcao').length));
      await foto('casa');
      const e = await E(() => { const c = __game.wallet.cents; T.escolhe('topo', 'regata_branca'); T.quadros(3); document.querySelector('.visual .pagar').click(); T.quadros(5); return [__game.wallet.cents - c, T.est().roupa.estampa, T.est().filma, T.salvo()]; });
      confere('casa: escolhe entre as suas peças, de graça', n >= 5 && e[0] === 0 && e[1] === 'regata' && !e[2], n + ' ' + e.join(' '));
      const v = await E(() => { const l = T.acao('Guarda-roupa', 'Vestir'); T.quadros(3); return [l, T.est().nome]; });
      confere('casa: as roupas prontas continuam no guarda-roupa', v[1] !== 'Do meu jeito', v.join(' '));
    },
    async antigo() {
      // um jogo salvo de antes: sem as partes e os campos novos
      const r = await E(() => {
        const g = __game;
        const volta = (n, d) => g.salvo.partes.get(n).parte.volta(d);
        const ve = () => { const e = T.est(); return [e.nome, e.roupa.shirt, e.roupa.cap, e.roupa.shorts, e.a.hair, e.a.corte ?? null, !!e.a.barba, !!e.a.semBone]; };
        volta('visual', {}); volta('cabelo', { cor: 0, corte: null, bigode: false, semBone: false }); volta('roupa', { vestida: 0 });
        const a = ve();
        volta('cabelo', { cor: 3, corte: 'luzes', bigode: true, semBone: true }); volta('roupa', { vestida: 2 });
        return [a, ve()];
      });
      confere('jogo antigo abre com o visual de sempre', igual(r[0], ['Verdão do Real', '#1f8f3a', '#d63a2f', '#2f4f86', '#1f140c', null, false, false]) || r[0][1] === '#1f8f3a', JSON.stringify(r[0]));
      confere('jogo antigo com cabelo pintado e luzes', r[1][4] === '#6e2414' && r[1][5] === 'luzes' && r[1][7] && r[1][1] === '#2c9fd6', JSON.stringify(r[1]));
      // guarda, estraga e volta: igual
      const s = await E(() => {
        const g = __game;
        const p = (n) => g.salvo.partes.get(n).parte;
        p('visual').volta({ compradas: ['banda', 'tenis_preto', 'inventada'], pecas: { topo: 'banda', baixo: 'jeans', pe: 'tenis_preto', cabeca: 'xyz' }, montou: true });
        p('cabelo').volta({ cor: 6, corte: 'black', bigode: false, semBone: true, barba: 'cheia', fio: true });
        g.player.look.setOutfit(g.visual.constructor && g.player.look.outfit);
        const a = JSON.parse(JSON.stringify(g.salvo.foto().partes));
        p('visual').volta({}); p('cabelo').volta({});
        p('visual').volta(a.visual); p('cabelo').volta(a.cabelo);
        const b = g.salvo.foto().partes;
        return [JSON.stringify([a.visual, a.cabelo]), JSON.stringify([b.visual, b.cabelo])];
      });
      confere('guarda e volta igual, sem aceitar peça que não existe', s[0] === s[1] && !s[0].includes('inventada') && !s[0].includes('xyz'), s[0]);
    },
    async uniforme() {
      // o uniforme do turno vai por cima da roupa montada, que volta no fim (e no jogo salvo no meio)
      const r = await E(() => {
        const g = __game;
        const p = (n) => g.salvo.partes.get(n).parte;
        p('visual').volta({ pecas: { topo: 'florida', baixo: 'jeans', pe: 'tenis_azul', cabeca: 'nada' }, montou: true });
        p('roupa').volta({ vestida: 9 });
        const a = T.est();
        g.clock.minutes = (3 * 24 + 6.2) * 60;
        g.job.turnoPerto = () => null;
        Object.assign(g.job, { hired: true, firstDay: 0 });
        T.poe(-26.5, 0.2, -11.6);
        g.job.start(g.clock);
        T.quadros(5);
        const u = T.est();
        const d = JSON.parse(JSON.stringify(g.salvo.foto().partes));
        g.job.onDuty = false;
        T.quadros(5);
        const b = T.est();
        return [a.nome, u.nome, b.nome, JSON.stringify(a.roupa) === JSON.stringify(b.roupa), JSON.stringify(d.cozinha ?? d.empregos ?? {}).includes('Do meu jeito')];
      });
      confere('uniforme por cima, e depois volta a roupa montada', r[0] === 'Do meu jeito' && r[1] === 'Uniforme da padaria' && r[2] === 'Do meu jeito' && r[3] && r[4], r.join(' '));
    },
    async poses() {
      if (!FOTOS) return;
      const L = [
        [{ topo: 'polo_vermelha', baixo: 'jeans', pe: 'tenis_branco', cabeca: 'tras_preto' }, { cor: 0, corte: 'degrade', barba: 'cavanhaque' }],
        [{ topo: 'xadrez', baixo: 'cargo', pe: 'couro', cabeca: 'balde_bege' }, { cor: 2, corte: 'surfista', barba: 'cheia' }],
        [{ topo: 'basquete', baixo: 'bermuda_florida', pe: 'tenis_preto', cabeca: 'nada' }, { cor: 0, corte: 'black', semBone: true, barba: 'costeleta' }],
        [{ topo: 'banda', baixo: 'bermuda_jeans', pe: 'tenis_azul', cabeca: 'nada' }, { cor: 6, corte: 'trancas', semBone: true, barba: 'desenhada', fio: true }],
      ];
      await hora(10);
      await E(() => { __game.servicos.interiores.larga(); T.poe(-14, 0.2, -4); });
      for (const [k, [pecas, cabelo]] of L.entries()) {
        await E(([pecas, cabelo]) => {
          const g = __game;
          const p = (n) => g.salvo.partes.get(n).parte;
          p('visual').volta({ pecas, montou: true });
          p('cabelo').volta(cabelo);
          p('roupa').volta({ vestida: 9 });
        }, [pecas, cabelo]);
        for (const pose of ['parado', 'corre', 'senta', 'pedala', 'dirige', 'cocoras']) {
          await E((pose) => {
            const g = __game;
            const { look } = g.player;
            const G = look.group;
            const lado = pose === 'corre' || pose === 'dirige' ? -2 : 2;
            document.body.classList.add('no-cinema');
            T.quadros(2);
            // o corpo na pose, parado, e a câmera em volta
            const c = g.cam.camera ?? g.camera;
            const f = { parado: () => look.idle(1), corre: () => { for (let i = 0; i < 9; i++) look.anda(0.12, 1); }, senta: () => look.senta(), pedala: () => (look.senta(), look.pega([0.24, 1.25, 0.45], [-0.24, 1.25, 0.45])), dirige: () => (look.senta(), look.pega([0.17, 1.25, 0.42], [-0.17, 1.25, 0.42])), cocoras: () => { look.legL.rotation.x = look.legR.rotation.x = -1.7; look.kneeL.rotation.x = look.kneeR.rotation.x = 1.9; } }[pose];
            window.__pose = () => { look.solta(); f(); };
            const d = g.renderer.render;
            g.renderer.render = (cena, cam) => { __pose(); const p = G.getWorldPosition(G.position.clone()); cam.clearViewOffset(); cam.position.set(p.x + 0.7 * lado, p.y + 1.35, p.z + 1.9); cam.lookAt(p.x, p.y + 0.95, p.z); cam.updateMatrixWorld(); d.call(g.renderer, cena, cam); };
            window.__volta = () => (g.renderer.render = d);
          }, pose);
          await foto(`pose${k}-${pose}`);
          await E(() => __volta());
        }
        // de verdade na bicicleta, pedalando
        await E(() => {
          const g = __game;
          g.bike.entra();
          T.quadros(100);
          const d = g.renderer.render;
          g.renderer.render = (cena, cam) => { const p = g.player.look.group.getWorldPosition(g.player.position.clone()); cam.position.set(p.x + 1.7, p.y + 1.5, p.z + 1.7); cam.lookAt(p.x, p.y + 0.9, p.z); cam.updateMatrixWorld(); d.call(g.renderer, cena, cam); };
          window.__volta = () => (g.renderer.render = d);
        });
        await foto(`pose${k}-bicicleta`);
        await E(() => { __volta(); __game.bike.sai(); __game.player.standUp(); T.poe(-14, 0.2, -4); });
      }
    },
  };
  await page.waitForFunction(() => T.pronto());
  for (const [nome, f] of Object.entries(PARTES)) {
    if (so && !so.includes(nome)) continue;
    try {
      await f();
    } catch (e) {
      confere(`${nome} até o fim`, false, e.message);
      await foto(`erro-${nome}`).catch(() => {});
    }
  }
  confere('sem erros no console', !erros.length, erros.slice(0, 4).join(' || '));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'tudo OK');
  process.exit(falhas ? 1 : 0);
})();
