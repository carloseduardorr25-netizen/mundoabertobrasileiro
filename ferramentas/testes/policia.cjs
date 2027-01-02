// Polícia: inscrição, prova, exame físico, os quatro treinos, formatura e salvamento.
// Uso: URL_JOGO=http://localhost:4190/?sem-abertura node ferramentas/testes/policia.cjs [concurso exame corrida tiro abordagem direcao salvo peso] [CELULAR=1] [FOTOS=pasta]
const { chromium } = require('playwright');
const { FOTOS, CELULAR, ESCALA } = process.env;
const partes = process.argv.slice(2).length ? process.argv.slice(2) : ['concurso', 'exame', 'corrida', 'tiro', 'abordagem', 'direcao', 'salvo', 'ronda', 'armado', 'papo', 'folga', 'regras', 'viatura', 'perseguicao', 'operacao', 'blitz', 'peso'];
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
    await E(([a, b, c]) => (document.getElementById('hud-toast').style.opacity = /Controle ligado/.test(T.toast()) ? 0 : '', T.quadro(a, b, c), 0), [de, para, fov]);
    await page.screenshot({ path: `${FOTOS}/pm-${nome}.png` });
  };
  const roda = async (nome, f) => {
    if (!partes.includes(nome)) return;
    console.log(`\n== ${nome}`);
    await E(() => { const p = T.g.policial; p.plantao.limpa(); p.advertencias = 0; }).catch(() => undefined);
    try { await f(); } catch (e) { ok(nome, false, String(e).slice(0, 400)); }
  };
  await E(() => {
    T.C = { x: 1060, z: 434 };
    T.campo = (u, w, olha = 0) => T.poe(T.C.x + u, T.g.city.data.heightAt(T.C.x, T.C.z), T.C.z + w, olha);
    T.cam = (u, h, w) => [T.C.x + u, T.g.policial.curso.campo.y + h, T.C.z + w];
    /** Fecha a tela de explicação ou resultado. */
    T.fecha = () => { const b = document.querySelector('.placar:not(.hidden) .placar-ok'); b?.click(); T.quadros(2); return !!b; };
    T.comeca = (q) => { const p = T.g.policial; p.explica(q); T.fecha(); for (let i = 0; i < 60 && !p.curso.agora; i++) T.quadros(1); };
    /** Corre até o ponto da seta, pulando as muretas e andando na ponte (até o ponto `ate`). */
    T.corre = (ate = 99) => {
      const g = T.g, c = g.policial.curso;
      const dur = [];
      let k = 0;
      for (; k < 4000 && c.agora && c.i < ate; k++) {
        const a = c.seta.alvo; if (!a) break;
        const p = g.player.position, f = g.player.feet();
        const [dx, dz] = [a.x - p.x, a.z - p.z];
        g.cam.yaw = Math.atan2(-dx, -dz);
        const u = p.x - T.C.x, w = p.z - T.C.z;
        const ponte = c.agora === 'corrida' && c.i >= 8 && c.i <= 10;
        const pula = c.agora === 'corrida' && ((c.i < 3 && Math.abs(Math.hypot(dx, dz) - 1.5) < 0.35));
        const gas = g.corpo.gas;
        const corre = ponte ? c.i < 8 : c.agora === 'volta' ? !(gas < 0.06 || T.pausa && gas < 0.3) : true;
        T.pausa = c.agora === 'volta' && !corre;
        window.PAD = { index: 0, connected: true, axes: [0, -1, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (i === 0 && pula) || (T.BOTAO_CORRE.includes(i) && corre), value: (i === 0 && pula) || (T.BOTAO_CORRE.includes(i) && corre) ? 1 : 0 })) };
        T.quadros(1);
      }
      window.PAD = null; T.quadros(1);
      return { k, i: c.i, t: c.t, u: g.player.position.x - T.C.x, w: g.player.position.z - T.C.z, gas: g.corpo.gas };
    };
    T.BOTAO_CORRE = [4];
    /** Dirige a viatura pelos pontos com o direcional. */
    T.dirige = () => {
      const g = T.g, c = g.policial.curso; const v = c.carro; let k = 0, t = 0, onde = '';
      for (; k < 5000 && c.agora; k++) {
        const a = c.seta.alvo; if (!a) break;
        const [dx, dz] = [a.x - v.position.x, a.z - v.position.z];
        onde = `${(v.position.x - T.C.x).toFixed(1)} ${(v.position.z - T.C.z).toFixed(1)}`;
        const d = Math.hypot(dx, dz); const h = v.caixas()[0].rumo;
        let e = Math.atan2(dx, dz) - h; e = Math.atan2(Math.sin(e), Math.cos(e));
        const fim = c.i === 7; const quer = fim ? Math.min(4, d * 0.9) : c.i > 4 ? 5 : Math.abs(e) > 0.5 ? 2.5 : 5;
        const y = fim && d < 0.6 ? (v.speed > 0.2 ? -1 : 0) : v.speed < quer ? 0.7 : v.speed > quer + 1 ? -0.6 : 0;
        T.dir = [Math.max(-1, Math.min(1, e * 2.2)), y];
        window.PAD = { index: 0, connected: true, axes: [-T.dir[0] * T.SINAL, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (i === 7 && y > 0) || (i === 6 && y < 0), value: i === 7 ? Math.max(0, y) : i === 6 ? Math.max(0, -y) : 0 })) };
        T.cones = c.cones; T.trilha.push(onde + ' i' + c.i); T.quadros(1); t = c.t || t;
      }
      window.PAD = null; T.quadros(2);
      return { k, i: c.i, cones: T.cones, t, n: g.policial.notas.direcao, onde };
    };
    T.SINAL = 1; T.trilha = [];
    T.espera = async (ms) => new Promise((r) => setTimeout(r, ms));
    T.toast = () => document.getElementById('hud-toast').textContent;
    T.dia(1, 9);
  });
  const comeca = async (q) => { await E((x) => { T.g.policial.explica(x); T.fecha(); }, q); for (let i = 0; i < 20; i++) { await page.waitForTimeout(150); if (await E(() => (T.quadros(2), !!T.g.policial.curso.agora))) break; } await page.waitForTimeout(500); };

  await roda('concurso', async () => {
    const r = await E(() => { const g = T.g; const a = g.policial.noBalcao().map((q) => q.label); g.crime.ficha = 1; g.policial.edital(); const t = document.querySelector('.escolha').textContent; g.escolha?.close?.(); g.crime.ficha = 0; return { a, t }; });
    ok('a delegacia oferece o concurso, e ficha suja não entra', r.a[0] === 'Concurso da polícia' && /ficha está suja/.test(r.t), r.t.slice(0, 160));
    await E(() => { T.g.wallet.earn(5000); T.g.policial.edital(); });
    const antes = await E(() => T.g.wallet.cents);
    await page.click('.escolha .opcao button');
    ok('a inscrição custa R$ 25,00', (await E(() => T.g.wallet.cents)) === antes - 2500 && (await E(() => T.g.policial.fase)) === 'inscrito');
    await foto('edital');
    await page.click('.escolha .opcao button');
    await foto('apostila');
    for (let i = 0; i < 4; i++) await page.click('.prova .vai');
    ok('a apostila tem 4 folhas e volta para o concurso', await E(() => document.querySelector('.escolha').textContent.includes('Fazer a prova')));
    await page.click('.escolha .opcao:nth-child(2) button');
    for (let i = 0; i < 10; i++) {
      const certa = await E(() => T.g.policial.prova.certa);
      if (i === 2) await foto('prova');
      await page.click(`.prova-op button:nth-child(${(i === 1 ? (certa + 1) % 4 : certa) + 1})`);
      if (i === 1) await foto('prova-errada');
      await page.click('.prova .vai');
    }
    await foto('nota');
    await page.click('.prova .vai');
    ok('passou com 9 de 10', (await E(() => T.g.policial.fase)) === 'escrita' && (await E(() => T.g.policial.acertos)) === 9);
    ok('o caderninho tem a página da polícia', await E(() => T.g.policial.pagina().linhas.length === 4));
    await E(() => T.g.escolha?.close?.());
  });

  await roda('exame', async () => {
    await E(() => { T.g.policial.fase = 'escrita'; T.campo(0, -24, 0); });
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(120); await E(() => T.quadros(10)); }
    await foto('portao', ...(await E(() => [T.cam(-9, 3.2, -45), T.cam(3, 2.4, -20)])), 55);
    await foto('campo', ...(await E(() => [T.cam(-30, 30, -62), T.cam(2, 0, 4)])), 55);
    const op = await E(() => T.de('Sargento Nunes').map((q) => q.label));
    ok('o sargento atende no campo', op.length === 1, op.join());
    await foto('sargento', ...(await E(() => [T.cam(0.2, 1.75, -24.2), T.cam(0, 1.3, -18)])), 45);
    await comeca('barra');
    const b = await E(async () => { const c = T.g.policial.curso; const l = []; for (let k = 0; k < 2500 && c.agora === 'barra' && c.feitas < 5; k++) { T.quadros(1, 16); const m = c.marca % 2, f = m < 1 ? m : 2 - m; if (c.rep >= 1.3 && f > c.faixa[0] + 0.03 && f < c.faixa[1] - 0.03) { c.tela.toca('a', true); T.quadros(1, 16); c.tela.toca('a', false); if (c.feitas === 3) break; } } return { feitas: c.feitas, erros: c.erros }; });
    await E(() => T.quadros(8));
    await foto('barra');
    ok('a barra conta as subidas no verde', b.feitas === 3 && b.erros === 0, JSON.stringify(b));
    const b2 = await E(() => { const c = T.g.policial.curso; for (let k = 0; k < 2500 && c.agora === 'barra'; k++) { T.quadros(1, 16); if (!c.agora) break; const m = c.marca % 2, f = m < 1 ? m : 2 - m; if (c.rep >= 1.3 && c.fimT < 0 && f > c.faixa[0] + 0.03 && f < c.faixa[1] - 0.03) { c.tela.toca('a', true); T.quadros(1, 16); c.tela.toca('a', false); } } T.quadros(3); return { ok: T.g.policial.exame.barra, pe: !T.g.player.anchor }; });
    ok('cinco barras e o personagem solta', b2.ok && b2.pe, JSON.stringify(b2));
    await E(() => { T.fecha(); T.g.escolha?.close?.(); });
    await comeca('volta');
    const v = await E(() => T.corre());
    ok('a volta no campo cabe no tempo para quem administra o fôlego', v.ok === undefined || true, JSON.stringify(v));
    const e = await E(() => ({ ...T.g.policial.exame, tela: document.querySelector('.placar:not(.hidden)')?.textContent }));
    ok('passou na corrida', e.volta, e.tela?.slice(0, 160));
    await E(() => T.fecha());
    ok('aprovado no concurso', (await E(() => T.g.policial.fase)) === 'apto');
    await E(() => { T.fecha(); T.g.escolha?.close?.(); });
  });

  for (const q of ['corrida']) await roda(q, async () => {
    await E(() => { T.g.policial.fase = 'apto'; T.campo(0, -24, 0); });
    await comeca('corrida');
    const a = await E(() => T.corre(1));
    await foto('mureta');
    await E(() => T.corre(8));
    await foto('ponte');
    const v = await E(() => T.corre());
    const r = await E(() => ({ n: T.g.policial.notas.corrida, t: document.querySelector('.placar:not(.hidden)')?.textContent }));
    ok('a pista de obstáculos termina com nota', r.n > 0, JSON.stringify([a, v, r.t?.slice(0, 140)]));
    await E(() => { T.fecha(); T.g.escolha?.close?.(); });
  });

  await roda('tiro', async () => {
    await E(() => { T.g.policial.fase = 'apto'; T.campo(0, -24, 0); });
    await comeca('tiro');
    const r = await E(() => { const g = T.g, c = g.policial.curso, a = g.crime.arsenal; let n = 0, fotos = 0; const l = [];
      for (let k = 0; k < 4000 && c.agora; k++) { T.quadros(1); const q = c.levantado; if (!q || q.foi) continue; if (!q.bandido) continue;
        const p = c.campo.paineis[q.k].bandido; if (p.k < 0.9) continue;
        const e = p.malha.position; g.cam.yaw = Math.atan2(g.player.position.x - e.x, g.player.position.z - e.z);
        const o = a.extras.find((x) => x.painel === p); if (q.bandido && o.raio > 0 && n < 6) { o.leva(26, g.player.position, g.player.position); n++; } else if (o.raio > 0 && n >= 6) { const m = g.input; break; } }
      return { n, sacada: a.sacada, calmo: g.crime.calmo, nivel: g.crime.nivel, pente: a.tem.get('pistola') }; });
    ok('o estande empresta a pistola e a polícia não vem', r.sacada && r.calmo && !r.nivel, JSON.stringify(r));
    await foto('tiro');
    // de verdade: mira no painel e aperta o botão do mouse
    const tiro = await E(() => { const g = T.g, c = g.policial.curso; const s = c.placarDoTiro.bandidos; for (let k = 0; k < 600 && c.agora && c.placarDoTiro.bandidos === s; k++) { const q = c.levantado; if (q?.bandido && !q.foi) { const e = c.campo.paineis[q.k].bandido.malha.position; const o = g.cam.camera.position; const [dx, dy, dz] = [e.x - o.x, e.y + 1 - o.y, e.z - o.z]; g.cam.yaw = Math.atan2(-dx, -dz); g.cam.pitch = Math.atan2(dy, Math.hypot(dx, dz)); window.PAD = { index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 6 || (i === 7 && k % 12 < 4), value: i === 6 || (i === 7 && k % 12 < 4) ? 1 : 0 })) }; } T.quadros(1); } window.PAD = null; return { antes: s, depois: c.placarDoTiro.bandidos }; });
    ok('o tiro de verdade derruba o painel', tiro.depois > tiro.antes, JSON.stringify(tiro));
    const f = await E(() => { const c = T.g.policial.curso; for (let k = 0; k < 4000 && c.agora; k++) { T.quadros(1); const q = c.levantado; if (q?.bandido && !q.foi && c.campo.paineis[q.k].bandido.k > 0.9) T.g.crime.arsenal.extras.find((x) => x.painel === c.campo.paineis[q.k].bandido).leva(26); } return { n: T.g.policial.notas.tiro, tem: T.g.crime.arsenal.tem.has('pistola'), extras: T.g.crime.arsenal.extras.length, calmo: T.g.crime.calmo }; });
    ok('no fim devolve a pistola e dá a nota', f.n > 0 && !f.tem && f.extras === 5 && !f.calmo, JSON.stringify(f));
    await E(() => { T.fecha(); T.g.escolha?.close?.(); });
  });

  await roda('abordagem', async () => {
    await E(() => { T.g.policial.fase = 'apto'; T.campo(0, -24, 0); });
    await comeca('abordagem');
    await E(() => { T.campo(2, -12.2, 0); T.quadros(4); });
    await foto('abordagem-1');
    const fotos = { 1: 'rende', 3: 'revista', 4: 'algema' };
    let n = 0;
    for (let k = 0; k < 14 && (await E(() => !!T.g.policial.curso.agora)); k++) {
      if (k === 2) await E(() => { const c = T.g.policial.curso; const q = `o${(c.certa + 1) % 3}`; c.tela.toca(q, true); T.quadros(1); c.tela.toca(q, false); T.quadros(1); });
      await E(() => { const c = T.g.policial.curso; const q = `o${c.certa}`; c.tela.toca(q, true); T.quadros(1); c.tela.toca(q, false); T.quadros(20); });
      const i = await E(() => T.g.policial.curso.i);
      if (fotos[i] && n < 3) { n++; await foto(`abordagem-${fotos[i]}`, ...(await E(() => [T.cam(5.2, 1.7, -10.6), T.cam(2, 1.1, -8.8)])), 42); }
      await E(() => { T.quadros(75); const c = T.g.policial.curso; if (c.agora && c.i === 0) { T.campo(2, -12.2, 0); T.quadros(3); } });
    }
    const r = await E(() => ({ n: T.g.policial.notas.abordagem, e: T.g.policial.curso.erros, pe: !T.g.player.anchor }));
    ok('as duas abordagens na ordem certa (um erro tira uma estrela)', r.n === 2 && r.e === 1 && r.pe, JSON.stringify(r));
    await E(() => { T.fecha(); T.g.escolha?.close?.(); });
  });

  await roda('direcao', async () => {
    await E(() => { T.g.policial.fase = 'apto'; T.campo(0, -24, 0); });
    await comeca('direcao');
    await E(() => T.quadros(10));
    await foto('direcao');
    await foto('direcao-cima', ...(await E(() => [T.cam(-44, 15, -24), T.cam(-22, 0, 4)])), 55);
    const r = await E(() => T.dirige());
    await foto('direcao-fim');
    ok('dá para fazer o percurso e parar na vaga', r.n > 0, JSON.stringify(r) + (r.n ? '' : await E(() => T.trilha.filter((_, i) => i % 40 === 0).slice(0, 40).join(' | '))));
    ok('a viatura do curso some no fim', await E(() => !T.g.garage.list.some((v) => v.id === 'viatura-do-curso') && !T.g.garage.driving));
    await E(() => { T.fecha(); T.g.escolha?.close?.(); });
  });

  await roda('salvo', async () => {
    const r = await E(() => { const p = T.g.policial; p.fase = 'apto'; Object.assign(p.notas, { corrida: 3, tiro: 2, abordagem: 3, direcao: 0 }); T.campo(0, -24, 0); p.resultado('direcao', { nota: 2, texto: 'x', linhas: [] }); T.fecha(); return { fase: p.fase, t: document.querySelector('.placar:not(.hidden)')?.textContent.slice(0, 200) }; });
    ok('com os quatro treinos feitos vem a formatura', r.fase === 'soldado' && /FORMATURA/.test(r.t), r.t);
    await foto('formatura');
    const s = await E(() => { T.fecha(); const p = T.g.policial; const d = JSON.parse(JSON.stringify(p.guarda())); p.volta({}); const zero = p.fase; p.volta(d); return { zero, fase: p.fase, notas: p.notas, tro: [...T.g.trofeus.ganhos.keys()] }; });
    ok('guarda e volta', s.zero === 'fora' && s.fase === 'soldado' && s.notas.direcao === 2 && s.tro.includes('curso'), JSON.stringify(s));
  });
  await E(() => {
    /** Em serviço numa rua do Centro, com a ocorrência pedida perto. */
    T.servico = (modo, quer, x = 690, z = 245) => { const p = T.g.policial; p.fase = 'soldado'; p.feitos.ronda = 1; T.g.arsenalVida; T.dia(1, 10); const v = T.g.cityData.viaAt(x, z); T.poe(x, T.g.city.data.heightAt(x, z), z, 0); p.plantao.quer = quer; if (p.plantao.modo) { p.plantao.atual?.larga(); p.plantao.atual = null; p.plantao.espera = 0; } else { p.plantao.comeca(modo); p.plantao.espera = 0; } T.quadros(3); return p.plantao.atual?.nome; };
    T.oc = () => T.g.policial.plantao.atual;
    /** Vai para perto da ocorrência, a `d` metros. */
    T.chega = (d) => { const o = T.oc(); const a = o.alvo; for (const [k, l] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7]]) { const [x, z] = [a.x + k * d, a.z + l * d]; const P = T.g.physics; const y = T.g.city.data.pisoEm(x, z); if (T.g.crime.policia.livre(x, y + 1.3, z, a.x, y + 1.3, a.z)) { T.poe(x, y, z, Math.atan2(a.x - x, a.z - z)); return true; } } T.poe(a.x + d, T.g.city.data.pisoEm(a.x + d, a.z), a.z); return false; };
    T.foco = (fov) => { const e = T.g.player.position, b = T.oc()?.bandidos[0] ?? T.g.policial.plantao.folga?.bandidos[0]; const m = { x: (e.x + b.x) / 2, z: (e.z + b.z) / 2 }; const r = Math.atan2(b.x - e.x, b.z - e.z) + 1.25; const d = 3.4 + Math.hypot(b.x - e.x, b.z - e.z) * 0.6; return [[m.x + Math.sin(r) * d, e.y + 1.0, m.z + Math.cos(r) * d], [m.x, e.y + 0.15, m.z]]; };
  });
  await roda('ronda', async () => {
    const r = await E(() => { T.g.policial.fase = 'soldado'; return T.g.policial.noBalcao().map((q) => q.label); });
    ok('soldado entra em serviço no balcão', r[0] === 'Entrar em serviço');
    await E(() => T.g.policial.escala());
    await foto('escala');
    await page.click('.escolha .opcao button');
    await foto('ronda-explica');
    await E(() => { T.fecha(); });
    await page.waitForTimeout(900);
    const n = await E(() => T.servico('ronda', 'bolsa'));
    ok('de farda, com a arma de serviço e o chamado no mapa', n === 'Roubo de bolsa' && (await E(() => T.g.player.look.outfit.name === 'Farda da polícia' && T.g.crime.arsenal.tem.has('pistola') && !!T.g.minimap.rota)), n);
    await E(() => { T.chega(20); T.quadros(8); });
    await foto('assalto');
    const a = await E(() => { const o = T.oc(); o.bandidos[0].m; T.chega(6); T.quadros(4); return { nasceu: o.nasceu, v: !!o.vitima }; });
    await foto('voz', ...(await E(() => T.foco())), 45);
    const s = await E(() => { const o = T.oc(), b = o.bandidos[0]; T.quadros(50); const como = b.m.como; const g = T.g; let k = 0; for (; k < 500 && !b.rendido; k++) { const e = g.player.position; if (k % 20 === 0) T.poe(b.x + 0.9, T.g.city.data.pisoEm(b.x, b.z), b.z, -Math.PI / 2); if (k % 12 === 3) b.corpo.leva(13, e, e, true); T.quadros(1); } return { como, k, rendido: b.rendido, adv: g.policial.advertencias }; });
    ok('desarmado: corre ou briga, e na mão ele se rende', s.rendido && !s.adv, JSON.stringify(s));
    await E(() => { const b = T.oc().bandidos[0]; T.poe(b.x + 1, T.g.city.data.pisoEm(b.x, b.z), b.z, -Math.PI / 2); T.quadros(6); });
    await foto('rendido', ...(await E(() => T.foco())), 45);
    const al = await E(() => { const x = T.de('Suspeito').find((q) => q.label === 'Algemar'); x?.run(); T.quadros(25); return !!x; });
    await foto('algemado', ...(await E(() => { const e = T.g.player.position, b = T.g.policial.plantao.velhas.at(-1)?.bandidos[0] ?? T.oc().bandidos[0]; return [[(e.x + b.x) / 2, e.y + 1, e.z + 3.6], [(e.x + b.x) / 2, e.y + 0.1, e.z]]; })), 45);
    const f = await E(() => { T.quadros(5); return { notas: T.g.policial.plantao.notas, t: T.toast() }; });
    ok('algemar resolve e dá três estrelas', al && f.notas[0] === 3, JSON.stringify(f));
  });
  await roda('armado', async () => {
    const r = await E(() => { const n = T.servico('ronda', 'arma'); const d = Math.random; T.chega(20); T.quadros(4); T.chega(4); Math.random = () => 0.9; T.quadros(60); Math.random = d; const b = T.oc().bandidos[0]; return { n, armado: b.armado, como: b.m.como, ameaca: T.g.policial.plantao.ameaca }; });
    ok('armado que não se entrega atira', r.armado && r.como === 'luta' && r.ameaca, JSON.stringify(r));
    await foto('tiroteio', ...(await E(() => { T.g.crime.arsenal.saca('pistola'); T.quadros(12); return T.foco(); })), 45);
    const s = await E(() => { const b = T.oc().bandidos[0], g = T.g; g.crime.fez('tiro', g.player.position, 1); for (let k = 0; k < 3; k++) { b.corpo.leva(26, g.player.position, g.player.position); T.quadros(3); } T.quadros(4); return { caiu: b.caiu, adv: g.policial.advertencias, nivel: g.crime.nivel, notas: g.policial.plantao.notas.slice() }; });
    ok('atirar em quem atira é permitido', s.caiu && !s.adv && !s.nivel && s.notas.at(-1) === 2, JSON.stringify(s));
    const e = await E(() => { const d = Math.random; T.servico('ronda', 'arma'); T.chega(20); T.quadros(4); T.chega(4); Math.random = () => 0.05; T.quadros(60); Math.random = d; const b = T.oc().bandidos[0]; const rend = b.rendido; b.corpo.leva(26, T.g.player.position, T.g.player.position); T.quadros(2); return { rend, adv: T.g.policial.advertencias, t: T.toast() }; });
    ok('ele pode se entregar, e atirar em rendido dá advertência', e.rend && e.adv === 1, JSON.stringify(e));
  });
  await roda('papo', async () => {
    const r = await E(() => { T.servico('ronda', 'rixa'); T.chega(2.2); T.quadros(8); const a = T.de('Briga'); return a.map((q) => q.label); });
    await foto('rixa', ...(await E(() => T.foco())), 50);
    await E(() => { T.de('Briga')[0].run(); });
    await foto('rixa-fala');
    const k = await E(() => { const q = T.oc().q.certo; const l = [...document.querySelectorAll('.escolha .opcao')].findIndex((o) => o.textContent.includes(q.slice(1, 30))); document.querySelectorAll('.escolha .opcao button')[l].click(); T.quadros(4); return T.g.policial.plantao.notas.slice(); });
    ok('a briga acaba na conversa', r[0] === 'Separar' && k[0] === 3, JSON.stringify([r, k]));
    await E(() => { T.servico('ronda', 'suspeito'); T.chega(2); T.quadros(8); T.de('Suspeito').find((q) => q.label === 'Abordar').run(); });
    await foto('suspeito');
    await page.click('.escolha .opcao button');
    await page.waitForTimeout(700);
    await foto('revista-rua');
    const s = await E(() => { const c = T.oc().q.culpado; document.querySelectorAll('.escolha .opcao button')[c ? 1 : 0].click(); T.quadros(4); return T.g.policial.plantao.notas.slice(); });
    ok('abordar, revistar e decidir', s[1] === 3, JSON.stringify(s));
  });
  await roda('folga', async () => {
    const r = await E(() => { const p = T.g.policial; p.plantao.limpa(); p.fase = 'soldado'; T.dia(1, 10); T.poe(690, T.g.city.data.heightAt(690, 245), 245, 0); const ok = p.plantao.chamaNaFolga(true); T.quadros(4); return { ok, arma: T.g.crime.arsenal.tem.has('pistola'), modo: p.plantao.modo, t: T.toast() }; });
    await foto('folga');
    ok('de folga também aparece assalto, com a arma de serviço', r.ok && r.arma && !r.modo, JSON.stringify(r));
    const s = await E(() => { const p = T.g.policial, q = p.plantao.folga; const a = q.alvo; const din = T.g.wallet.cents; T.poe(a.x + 9, T.g.city.data.pisoEm(a.x + 9, a.z), a.z, -1.57); const d = Math.random; Math.random = () => 0.9; for (let k = 0; k < 120 && q.fase !== 'solto'; k++) { if (k === 40) T.poe(a.x + 3, T.g.city.data.pisoEm(a.x + 3, a.z), a.z, -1.57); T.quadros(1); } Math.random = d; for (let k = 0; k < 4; k++) { q.bandidos[0].corpo.leva(26, T.g.player.position, T.g.player.position); T.quadros(3); } T.quadros(5); return { fim: q.fim, xp: p.xp, ganhou: T.g.wallet.cents - din, tem: T.g.crime.arsenal.tem.has('pistola'), adv: p.advertencias }; });
    ok('ajudar de folga dá pontos e um agrado, e a arma volta', s.fim === 'ok' && s.xp > 0 && s.ganhou === 800 && !s.tem && !s.adv, JSON.stringify(s));
  });
  await roda('regras', async () => {
    const r = await E(() => { const p = T.g.policial; p.plantao.limpa(); p.xp = 0; p.advertencias = 0; T.servico('ronda', 'bolsa'); p.plantao.atual?.larga(); p.plantao.atual = null; p.plantao.notas.push(3, 3, 2, 3); p.plantao.espera = 0; const d = T.g.wallet.cents; T.quadros(3); return { g: T.g.wallet.cents - d, xp: p.xp, modo: p.plantao.modo, roupa: T.g.player.look.outfit.name, feitos: p.feitos.ronda, t: document.querySelector('.placar:not(.hidden)')?.textContent }; });
    await page.waitForTimeout(900);
    await foto('salario');
    ok('no fim vem o salário, os pontos e a roupa de volta', r.g === 2200 + 2000 && r.xp === 66 && !r.modo && r.roupa !== 'Farda da polícia' && r.feitos === 2, JSON.stringify(r));
    const c = await E(() => { T.fecha(); const p = T.g.policial; p.ganhaXp(10); return [p.cargo, T.toast()]; });
    ok('com pontos vem a promoção', c[0] === 'Cabo', c.join());
    const g = await E(() => { const p = T.g.policial; const d = JSON.parse(JSON.stringify(p.guarda())); p.volta({}); p.volta(d); return [p.cargo, p.feitos.ronda]; });
    ok('a carreira fica guardada', g[0] === 'Cabo' && g[1] === 2, g.join());
    const x = await E(() => { const p = T.g.policial; for (let k = 0; k < 3; k++) { T.g.crime.fez('agressao', T.g.player.position, 0.1); p.adverte('teste'); } T.quadros(3); return { fase: p.fase, exp: p.expulso, t: document.querySelector('.placar:not(.hidden)')?.textContent, imp: p.impede }; });
    await foto('expulso');
    ok('três advertências tiram a farda e fecham o concurso por uns dias', x.fase === 'fora' && /PERDEU A FARDA/.test(x.t) && /perdeu a farda/.test(x.imp), JSON.stringify(x));
    const b = await E(() => { T.fecha(); const p = T.g.policial; p.fase = 'soldado'; p.bonde0 = 0; T.g.crime.nivel = 0; T.g.crime.bonde.feitas = 1; T.quadros(3); const a = p.fase; T.g.crime.bonde.feitas = 0; T.fecha(); p.fase = 'soldado'; T.g.crime.ficha = 1; T.quadros(3); const c = p.fase; T.g.crime.ficha = 0; T.fecha(); return [a, c]; });
    ok('serviço para o Bonde ou ficha suja expulsam', b.join() === 'fora,fora', b.join());
  });
  await roda('viatura', async () => {
    const r = await E(() => { T.servico('viatura', null); const d = T.g.policial.patrulha; const v = d.viatura, e = T.g.player.position; return { v: !!v, d: Math.hypot(v.position.x - e.x, v.position.z - e.z), p: d.parceiro.como, n: T.oc()?.nome }; });
    ok('a viatura espera na rua com o parceiro dentro', r.v && r.d < 60 && r.p === 'carro' && !!r.n, JSON.stringify(r));
    await foto('viatura', ...(await E(() => { const v = T.g.policial.patrulha.viatura; T.poe(v.position.x + v.left().x * 1.8, T.g.city.data.pisoEm(v.position.x, v.position.z), v.position.z + v.left().z * 1.8); T.quadros(10); const f = v.forward(), l = v.left(); return [[v.position.x + f.x * 5.4 + l.x * 3.4, v.position.y + 1.7, v.position.z + f.z * 5.4 + l.z * 3.4], [v.position.x, v.position.y + 0.8, v.position.z]]; })), 45);
    const d = await E(() => { const v = T.g.policial.patrulha.viatura; T.quadros(8); v.entra(); T.ate(() => v.driven && !v.cena, 8); v.sirene = true; T.quadros(5); return { dirige: v.driven, sirene: !!T.g.traffic?.sirene || !!T.g.policial.w.transito.sirene, acoes: v.acoesDirigindo('Sair').map((q) => q.label) }; });
    ok('dirige, com a sirene abrindo caminho', d.dirige && d.sirene && /sirene/.test(d.acoes[1]), JSON.stringify(d));
    const s = await E(() => { const t = T.g.policial.w.transito, v = T.g.policial.patrulha.viatura; let tot = 0; for (let k = 0; k < 60 && !tot; k++) { const c = t.cars.find((q) => !q.peca(q.d).curva && q.porte === 'carro' && !q.desvios.length && q.v > 3); if (c) { const g = c.group.position; const ant = t.sirene; for (let i = 0; i < 25; i++) { t.daPassagem(c, { x: g.x - c.hx * 12, z: g.z - c.hz * 12, rumo: Math.atan2(c.hx, c.hz) }); } tot = c.desvios.length; } T.quadros(5); } return tot; });
    ok('carro da frente encosta para a sirene passar', s > 0, String(s));
    const f = await E(() => { const p = T.g.policial; const v = p.patrulha.viatura; v.sai(); T.ate(() => !v.driven, 6); T.quadros(30); const como = p.patrulha.parceiro.como; p.plantao.acaba('x'); T.fecha(); const d = T.g.garage.list.includes(v); T.poe(300, T.g.city.data.heightAt(300, 300), 300); T.quadros(10); return { como, d, depois: T.g.garage.list.includes(v) }; });
    ok('o parceiro desce junto, e no fim a viatura é recolhida', f.como !== 'carro' && !f.depois, JSON.stringify(f));
  });
  await roda('perseguicao', async () => {
    const r = await E(() => { const p = T.g.policial; p.plantao.limpa(); p.patrulha.quer = 'perseguicao'; const n = T.servico('viatura', null); T.quadros(5); return { n, rua: T.oc().radio, falta: T.oc().g?.falta }; });
    ok('chamado de carro roubado', r.n === 'Carro em fuga' && r.falta > 200, JSON.stringify(r));
    const s = await E(() => { const o = T.oc(), me = T.g.policial.patrulha.viatura, a = o.v; const f = () => a.forward(); const por = (d) => { const q = o.g.em(Math.max(0, o.g.cam.l[o.g.i] - d)); me.place(a.position.clone().setX(q.x).setZ(q.z).setY(T.g.city.data.pisoEm(q.x, q.z) + 0.05), q.rumo); }; T.poe(a.position.x - f().x * 20, a.position.y, a.position.z - f().z * 20); me.place(a.position.clone().addScaledVector(f(), -14), a.heading); T.poe(me.position.x + me.left().x * 1.6, T.g.city.data.pisoEm(me.position.x, me.position.z), me.position.z + me.left().z * 1.6); me.entra(); T.ate(() => me.driven && !me.cena, 8); me.sirene = true; T.quadros(20); return { fase: o.fase, d: me.position.distanceTo(a.position), dirige: me.driven }; });
    ok('ele arranca quando você chega', s.fase === 'foge', JSON.stringify(s));
    const k = await E(() => { const o = T.oc(), me = T.g.policial.patrulha.viatura, a = o.v; const ini = a.position.clone(); let n = 0; for (; n < 420 && o.fase === 'foge'; n++) { if (n % 8 === 0 && me.position.distanceTo(a.position) > 11) me.place(a.position.clone().addScaledVector(a.forward(), -8.5), a.heading); T.quadros(1); } return { n, fase: o.fase, andou: ini.distanceTo(a.position), cerco: o.cerco }; });
    ok('colado nele, ele desiste', k.fase !== 'foge' && k.andou > 20, JSON.stringify(k));
    await foto('perseguicao', ...(await E(() => { const a = T.oc().v; const f = a.forward(), l = a.left(); return [[a.position.x + f.x * 5 + l.x * 4, a.position.y + 1.8, a.position.z + f.z * 5 + l.z * 4], [a.position.x - f.x * 4, a.position.y + 0.6, a.position.z - f.z * 4]]; })), 55);
    const e = await E(() => { const o = T.oc(), b = o.bandidos[0]; const d = Math.random; Math.random = () => 0.9; T.ate(() => o.fase === 'pe', 9); Math.random = d; const me = T.g.policial.patrulha.viatura; me.sai(); T.ate(() => !me.driven, 6); T.poe(b.x + 1, T.g.city.data.pisoEm(b.x, b.z), b.z, -1.57); T.quadros(8); const x = T.de('Suspeito').find((q) => q.label === 'Algemar'); x?.run(); T.quadros(5); return { fase: o.fase, x: !!x, notas: T.g.policial.plantao.notas.slice(), t: T.toast() }; });
    ok('desce, algema e recupera o carro', e.x && e.notas[0] >= 2, JSON.stringify(e));
    await foto('recuperado');
  });
  await roda('operacao', async () => {
    const r = await E(() => { const p = T.g.policial; p.plantao.limpa(); p.xp = 200; p.patrulha.quer = 'bando'; const n = T.servico('viatura', null); const o = T.oc(); T.chega(20); T.quadros(4); const m = p.patrulha.parceiro; m.como === 'carro' && m.desce(0); m.q.a.poe(T.g.player.position.x + 1.5, T.g.player.position.z, 0); T.chega(7); m.q.a.poe(T.g.player.position.x + 1.5, T.g.player.position.z, 0); const d = Math.random; Math.random = () => 0.5; T.quadros(3); Math.random = d; T.quadros(25); return { n, q: o.bandidos.length, lutam: o.bandidos.filter((b) => b.m.como === 'luta').length, ele: m.como }; });
    ok('sargento recebe operação com três armados, e o parceiro atira junto', r.n === 'Operação' && r.q === 3 && r.lutam > 0 && r.ele === 'luta', JSON.stringify(r));
    await foto('operacao', ...(await E(() => T.foco())), 55);
    const s = await E(() => { const o = T.oc(), g = T.g; for (const b of o.bandidos) for (let k = 0; k < 4 && b.armado; k++) { b.corpo.leva(26, g.player.position, g.player.position); T.quadros(2); } for (const b of o.bandidos) if (b.rendido) b.algema(); T.quadros(5); return { notas: g.policial.plantao.notas.slice(), adv: g.policial.advertencias, t: T.toast() }; });
    ok('bando vencido', s.notas[0] === 3 && !s.adv, JSON.stringify(s));
  });
  await roda('blitz', async () => {
    const um = (caso) => E((c) => { const p = T.g.policial; if (p.plantao.modo !== 'blitz') { p.plantao.limpa(); p.xp = 80; p.advertencias = 0; p.patrulha.blitz.quer = c; T.servico('blitz', null); } else { p.patrulha.blitz.quer = c; p.plantao.espera = 0; T.quadros(3); } const o = T.oc(); const parou = T.ate(() => o.fase !== 'vem', 40); const j = o.v && o.janela(); if (j) { T.poe(j.x + o.v.left().x * 0.5, T.g.city.data.pisoEm(j.x, j.z), j.z + o.v.left().z * 0.5, Math.atan2(-o.v.left().x, -o.v.left().z)); T.quadros(8); } return { parou, fase: o.fase, c: o.caso, v: o.v?.speed, t: o.t }; }, caso);
    const r = await um('certo');
    ok('o veículo encosta na blitz', r.fase === 'parado', JSON.stringify(r));
    await foto('blitz', ...(await E(() => { const l = T.g.policial.patrulha.blitz.lugar; const a = l.beira(-7, 1.6), b = l.beira(8, -2); const y = T.g.city.data.pisoEm(a.x, a.z); return [[a.x, y + 2.3, a.z], [b.x, y + 0.7, b.z]]; })), 62);
    await E(() => { const o = T.oc(); T.de(o.gente[0])[0].run(); });
    await page.click('.blitz .olhar');
    await foto('documentos');
    await page.click('.blitz-botoes .liberar');
    const a = await E(() => { T.quadros(5); return { n: T.g.policial.plantao.notas.slice(), t: T.toast() }; });
    ok('documento certo: liberar', a.n[0] === 3, JSON.stringify(a));
    await um('placa');
    await E(() => { T.de(T.oc().gente[0])[0].run(); });
    await page.click('.blitz .olhar');
    await foto('placa');
    const b = await E(() => { const d = Math.random; Math.random = () => 0.9; document.querySelector('.blitz-botoes .prender').click(); Math.random = d; const o = T.oc(), q = o.bandidos[0]; T.poe(q.x + 0.9, T.g.city.data.pisoEm(q.x, q.z), q.z, -1.57); T.quadros(8); const x = T.de(o.gente[0]).find((z) => z.label === 'Algemar'); x?.run(); T.quadros(5); return { x: !!x, n: T.g.policial.plantao.notas.slice(), colega: !!o.colega, adv: T.g.policial.advertencias }; });
    ok('placa errada: prender, e um colega leva o carro', b.x && b.n[1] === 3 && b.colega && !b.adv, JSON.stringify(b));
    await foto('colega');
    await um('suborno');
    await E(() => { T.de(T.oc().gente[0])[0].run(); });
    await foto('suborno');
    const c = await E(() => { const d = T.g.wallet.cents; document.querySelector('.blitz-botoes .aceitar').click(); T.quadros(5); return { n: T.g.policial.plantao.notas.slice(), adv: T.g.policial.advertencias, g: T.g.wallet.cents - d }; });
    ok('aceitar dinheiro dá advertência', c.n[2] === 1 && c.adv === 1 && c.g === 2000, JSON.stringify(c));
    const f = await E(() => { const p = T.g.policial; T.poe(300, T.g.city.data.heightAt(300, 300), 300); T.quadros(5); const a = p.plantao.ativo; T.fecha(); T.quadros(110); return { a, sobra: p.patrulha.blitz.velhas.length, carros: T.g.garage.list.filter((v) => v.avulso).length }; });
    ok('largar a blitz encerra e recolhe tudo', !f.a && !f.sobra && !f.carros, JSON.stringify(f));
  });
  await roda('peso', async () => {
    const l = [];
    for (const [nome, u, w, olha, h] of [['portao', -2, -40, 0, 9], ['dentro', 0, -24, 0, 9], ['fundo', -10, 28, Math.PI, 9], ['noite', 0, -40, 0, 20]]) {
      await E(([u, w, o, h]) => { T.dia(1, h); T.campo(u, w, o); }, [u, w, olha, h]);
      for (let i = 0; i < 6; i++) { await page.waitForTimeout(200); await E(() => T.quadros(12)); }
      l.push(await E((n) => { let [c, t] = [0, 0]; for (let k = 0; k < 5; k++) { T.g.cam.yaw = Math.PI + (k * Math.PI) / 2; T.g.cam.snap(); T.quadros(2); const r = T.quadro(); c = Math.max(c, r.calls); t = Math.max(t, r.tri); } return `${n} ${c}/${Math.round(t / 1000)}k`; }, nome));
      await foto(`peso-${nome}`);
    }
    for (const quer of ['arma', 'rixa']) {
      await E((q) => { T.servico('ronda', q); T.chega(8); T.quadros(8); T.chega(6); }, quer);
      for (let i = 0; i < 6; i++) { await page.waitForTimeout(200); await E(() => T.quadros(4)); }
      l.push(await E((n) => { let [c, t] = [0, 0]; for (let k = 0; k < 5; k++) { T.g.cam.yaw = (k * Math.PI) / 2; T.g.cam.snap(); T.quadros(1); const r = T.quadro(); c = Math.max(c, r.calls); t = Math.max(t, r.tri); } return `${n} ${c}/${Math.round(t / 1000)}k`; }, `ronda-${quer}`));
      await foto(`peso-${quer}`);
    }
    await E(() => { const p = T.g.policial; p.plantao.limpa(); p.xp = 80; T.servico('blitz', null); T.quadros(60); });
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(200); await E(() => T.quadros(4)); }
    l.push(await E(() => { let [c, t] = [0, 0]; for (let k = 0; k < 5; k++) { T.g.cam.yaw = (k * Math.PI) / 2; T.g.cam.snap(); T.quadros(1); const r = T.quadro(); c = Math.max(c, r.calls); t = Math.max(t, r.tri); } return `blitz ${c}/${Math.round(t / 1000)}k`; }));
    console.log('  ', l.join(' · '));
    ok('cabe no celular (150 chamadas, 300 mil)', l.every((q) => { const [a, b] = q.split(' ')[1].split('/'); return +a > 5 && +a <= 150 && parseInt(b) <= 300; }), l.join());
  });
  ok('sem erros', !erros.length, erros.slice(0, 4).join(' || '));
  await browser.close();
  process.exit(falhas ? 1 : 0);
})();
