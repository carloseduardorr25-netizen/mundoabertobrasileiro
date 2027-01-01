// Racha da Rua dos Silos: a turma, a mesa da Yara, a arrancada com marchas, a volta no bairro, a lista, a polícia e o salvamento.
// Uso: URL_JOGO=http://localhost:4190/?sem-abertura node ferramentas/testes/racha.cjs [mesa reta volta moto policia salvo] [CELULAR=1] [FOTOS=pasta]
const { chromium } = require('playwright');
const { FOTOS, CELULAR, ESCALA } = process.env;
const partes = process.argv.slice(2).length ? process.argv.slice(2) : ['mesa', 'reta', 'volta', 'moto', 'policia', 'salvo'];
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
    await page.screenshot({ path: `${FOTOS}/racha-${nome}${CELULAR ? '-cel' : ''}.png` });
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
    const r = (T.r = T.g.noite.racha);
    r.chance = 0;
    T.dia(5, 21.5);
    T.g.wallet.earn(100000);
    T.poe(r.noMapa.x + 0.6, T.g.cityData.heightAt(r.noMapa.x, r.noMapa.z - 5.9), r.noMapa.z - 5.3, Math.PI);
    T.quadros(40);
    /** Dirige sozinho: segue o trajeto, freia na curva e, na arrancada, troca a marcha no verde. */
    T.guia = (bom = true) => {
      const c = r.corrida;
      const m = (x, y) => T.g.input.setVirtualMove(x, y, false);
      if (!c) return m(0, 0);
      if (!c.vai) return m(0, c.giro < 0.7 ? 1 : 0);
      if (c.acabou) return m(0, c.v.speed > 2 ? -1 : 0);
      if (c.tipo === 'reta' && bom && c.marcha < 4 && c.v.ronco > 0.76 && Math.abs(c.t - (T.ult ?? -9)) > 0.3) (T.ult = c.t), ['keydown', 'keyup'].forEach((n) => window.dispatchEvent(new KeyboardEvent(n, { code: 'ShiftLeft' })));
      const k = c.rivais[0].t.c;
      const em = (s) => { let i = k.l.findIndex((l) => l >= s); return k.pts[i < 0 ? k.pts.length - 1 : i]; };
      const p = c.v.position;
      const q = em(c.s + 5 + c.v.speed * 0.5);
      const g = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const d = g(Math.atan2(q.x - p.x, q.z - p.z) - c.v.heading);
      const [a, b] = [em(c.s + c.v.speed * 1.5 + 2), em(c.s + c.v.speed * 1.5 + 8)];
      const giro = Math.abs(g(Math.atan2(b.x - a.x, b.z - a.z) - c.v.heading));
      m(Math.max(-1, Math.min(1, -d * 3)), c.tipo === 'volta' && giro > 0.35 && c.v.speed > 10 ? -1 : 1);
    };
    T.corre = (bom, s = 90) => { let k = 0; for (; k < s * 30 && r.corrida && r.corrida.acabou < 50; k++) T.guia(bom), T.quadros(1); return k / 30; };
  });
  const corre = async (classe, tipo, quem, bom = true) => {
    await E(([c, t, q]) => { T.g.player.standUp(); T.r.comeca(c, t, q, 1000, null); T.quadros(4); }, [classe, tipo, quem]);
    const r = await E((bom) => { const s = T.corre(bom); const c = T.r.corrida; return c && { s, lugar: c.lugar, t: c.t, andou: c.s, rival: c.rivais.map((q) => Math.round(q.s)), dano: c.v.dano }; }, bom);
    await page.waitForTimeout(2600);
    await E(() => { T.quadros(6); T.g.input.setVirtualMove(0, 0, false); });
    return r;
  };
  for (const parte of partes) {
    if (parte === 'mesa') {
      const r = await E(() => ({ aberto: T.r.aberto, op: T.de('Yara, a dona do racha').map((a) => a.label), rei: T.de('Zeca Trovoada, o Rei do racha').length }));
      ok('a turma está na rua, com a Yara e o Rei', r.aberto && r.op.includes('Correr no racha') && r.rei === 1, JSON.stringify(r));
      await E(() => T.acao('Yara, a dona do racha', 'Correr'));
      ok('primeiro vem a explicação', await E(() => /COMO FUNCIONA/.test(document.querySelector('.panel:not(.hidden)')?.textContent ?? '')));
      await foto('explica');
      await aperta('Entendi');
      await foto('mesa');
      await aperta('Racha de carro');
      await foto('aposta');
      await aperta('Arrancada · R$ 10');
      const antes = await E(() => T.g.wallet.cents);
      await aperta('da Yara');
      await page.waitForTimeout(2700);
      const c = await E(() => { T.quadros(20); const c = T.r.corrida; return c && { pago: T.g.wallet.cents, dirige: T.g.garage.driving === c.v, preso: c.v.preso, op: c.v.acoesDirigindo?.().map?.((a) => a.label) }; });
      ok('pagou a aposta e o empréstimo e alinhou', c && antes - c.pago === 2000 && c.dirige && c.preso, JSON.stringify([antes, c]));
      await E(() => { for (let i = 0; i < 70; i++) T.guia(), T.quadros(1); });
      await foto('largada');
      await E(() => { for (let i = 0; i < 190; i++) T.guia(), T.quadros(1); });
      await foto('arrancada');
      await E(() => T.corre(true));
      await foto('chegada');
      await page.waitForTimeout(2600);
      const f = await E(() => { T.quadros(6); return { c: !!T.r.corrida, a: T.aviso(), d: T.r.degrau.carro, carros: T.g.garage.list.filter((v) => v.avulso && /rival|yara/.test(v.id)).length, pe: !T.g.garage.driving, dens: T.g.transito?.densidade }; });
      ok('ganhou, subiu na lista e voltou a pé para a turma', !f.c && f.d === 1 && f.pe && f.carros === 0, JSON.stringify(f));
      await foto('lista', await E(() => { const q = T.r.noMapa; return [q.x - 3.4, T.g.cityData.heightAt(q.x, q.z) + 1.9, q.z - 2]; }), await E(() => { const q = T.r.noMapa; return [q.x - 3.8, T.g.cityData.heightAt(q.x, q.z) + 1.6, q.z - 7.3]; }), 60);
      // de dia e no domingo não tem ninguém
      const d = await E(() => { const q = [T.dia(5, 15), T.r.aberto]; T.dia(6, 21); const w = T.r.aberto; T.dia(6, 1); const m = T.r.aberto; T.dia(5, 21.5); T.quadros(30); return [q[1], w, m, T.r.aberto]; });
      ok('só de noite, nunca no domingo; a madrugada conta como a noite de antes', !d[0] && !d[1] && d[2] && d[3], JSON.stringify(d));
    }
    if (parte === 'reta') {
      const boa = await corre('carro', 'reta', 1);
      ok('largada e marchas boas ganham do número 4', boa?.lugar === 1, JSON.stringify(boa));
      const ruim = await corre('carro', 'reta', 3, false);
      ok('sem trocar a marcha, perde da Dona Marcha', ruim?.lugar === 2, JSON.stringify(ruim));
      await E(() => { T.r.degrau.carro = 4; });
      const rei = await corre('carro', 'reta', 4);
      ok('o Rei perde para uma corrida perfeita', rei?.lugar === 1 && (await E(() => T.r.doRei.carro.reta && T.r.degrau.carro === 4)), JSON.stringify(rei));
    }
    if (parte === 'volta' || parte === 'moto') {
      const c = parte === 'moto' ? 'moto' : 'carro';
      await E((c) => { T.r.degrau[c] = 0; }, c);
      const r = await corre(c, 'volta', 0);
      ok(`volta no bairro de ${c}: todo mundo completa`, r && r.andou > 1100 && r.rival.every((s) => s > 1000), JSON.stringify(r));
      ok(`ganha a volta de ${c} sem bater`, r?.lugar === 1, JSON.stringify(r));
      if (parte === 'moto') {
        const b = await corre('moto', 'reta', 1);
        ok('arrancada de moto', b?.lugar === 1, JSON.stringify(b));
        await E(() => { T.r.degrau.moto = 4; T.r.doRei.moto = { reta: true, volta: false }; T.r.resultado({ classe: 'moto', tipo: 'volta', quem: 4, aposta: 1000 }, true, 1, ''); });
        ok('as duas do Rei dão a coroa e o troféu', await E(() => T.r.rei('moto') && T.g.trofeus.ganhos.has('racha')), await E(() => T.aviso()));
      }
    }
    if (parte === 'policia') {
      await E(() => { T.g.player.standUp(); T.r.comeca('carro', 'reta', 0, 1000, null); T.r.corrida.sirene = 60; for (let i = 0; i < 400 && T.r.corrida; i++) T.guia(), T.quadros(1); T.quadros(20); });
      const r = await E(() => ({ c: !!T.r.corrida, n: T.g.crime.nivel, aberto: T.r.aberto, a: T.aviso(), dirige: !!T.g.garage.driving }));
      ok('a polícia chega: a corrida acaba, a turma some e é preciso fugir', !r.c && r.n === 2 && !r.aberto && r.dirige, JSON.stringify(r));
      await foto('policia');
      const s = await E(() => { T.g.crime.acalma(); T.quadros(30); const m = T.r.moral; const v = T.r.emprestado; T.g.player.standUp(); T.poe(0, T.g.cityData.heightAt(0, 30), 30); T.quadros(10); return { m, v: !!v, depois: !!T.r.emprestado }; });
      ok('escapou: a Yara gostou, e o carro emprestado volta para ela', s.m >= 2 && s.v && !s.depois, JSON.stringify(s));
      await E(() => { T.dia(7, 21.5); });
      ok('na outra noite a turma voltou', await E(() => T.r.aberto));
    }
    if (parte === 'salvo') {
      const r = await E(() => { const n = T.g.noite; T.r.degrau.carro = 3; T.r.vitorias = 7; T.r.doRei.moto.reta = true; const d = JSON.parse(JSON.stringify(n.guarda())); n.volta({}); const z = T.r.degrau.carro; n.volta({ racha: { carro: 'x', rei: 4, moral: -9 } }); const t = T.r.degrau.carro; n.volta(d); return [z, t, T.r.degrau.carro, T.r.vitorias, T.r.doRei.moto.reta]; });
      ok('salva e volta; jogo antigo ou estragado começa do zero', JSON.stringify(r) === '[0,0,3,7,true]', JSON.stringify(r));
      ok('tem página no caderninho', await E(() => T.g.noite.pagina().linhas.length > 0));
    }
  }
  ok('sem erros na página', !erros.length, erros.slice(0, 4).join(' || '));
  await browser.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
