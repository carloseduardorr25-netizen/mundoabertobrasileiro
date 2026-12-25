// Os trabalhos de rua e de mão na massa (táxi, frentista, mecânico, pintor, fábrica e obra): a aula passo a
// passo, um turno inteiro jogado sozinho no ritmo de uma pessoa, e o que dá errado (sair, largar, jogo salvo).
// uso: node oficios.cjs <aula | turno | erros> <taxi | frentista | mecanico | pintor | fabrica | obra> [xp] [id do posto/oficina/fábrica]
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const [, , parte = 'aula', oficio = 'frentista', xp = '0', id = '0'] = process.argv;
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message + (e.stack || '').split('\n').slice(1, 4).join('|')));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(300);
  await page.evaluate(([of, xp, id, lento]) => {
    // o teste anda o tempo com a própria mão, sem desenhar
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    g.needs.update = () => undefined;
    const O = g.oficios;
    const V = g.player.position.constructor;
    const s = g.servicos.lista.find((q) => q.id === (id || { frentista: 48, mecanico: 78, pintor: 143, fabrica: 83 }[of]));
    const T = (window.T = {
      of, tempoReal: 0, passos: [], sem: {}, longe: 0, log: [],
      camera: g.servicos.interiores.c.camera,
      local() {
        if (of === 'taxi') return { s: null, chefe: 'Seu Nonato', onde: () => O.ponto.pos };
        if (of === 'obra') return { s: null, chefe: 'Mestre', onde: () => O.obra.no(7.4, 1) };
        return { s, chefe: s.dono, onde: () => T.em };
      },
      poe(x, z) {
        g.city.prime(x, z);
        g.physics.step();
        g.player.teleport(new V(x, g.cityData.pisoEm(x, z) + 1.0, z));
        g.player.syncVisual(1);
      },
      entra() {
        for (let d = g.clock.day; ; d++) { g.clock.minutes = d * 1440 + 9 * 60; if (g.clock.weekday === 3) break; }
        if (of === 'fabrica') {
          g.servicos.interiores.poe(s, s.portas[0]);
          T.p = g.servicos.interiores.dentro;
          T.em = T.p.em(2.9, 0, -6.2);
          g.player.teleport(T.p.em(2.5, 1, -5));
        } else {
          T.em = of === 'taxi' ? O.ponto.pos.clone() : of === 'obra' ? O.obra.no(7.4, 1) : new V((s.portas[0] ?? s).x, 0, (s.portas[0] ?? s).z);
          T.poe(T.em.x + 1.5, T.em.z + 1.5);
        }
        g.player.syncVisual(1);
      },
      anda(seg, dt = 1 / 20) {
        for (let i = 0; i < seg / dt; i++) { g.clock.update(dt); O.update(dt, T.camera); g.input.endFrame(); }
        T.tempoReal += seg;
      },
      carro() { return g.garage.list.find((v) => v.id === 'santino'); },
      itens: () => (T.p ? T.p.cena.itens : g.ix.list),
      vai(q) {
        const de = g.player.feet();
        T.anda((Math.hypot(q.x - de.x, q.z - de.z) / 3 + 0.35) * lento);
        g.player.teleport(new V(q.x, q.y + 1, q.z));
        g.player.syncVisual(1);
      },
      /** O que dá para fazer aqui (menos conversar com o chefe). */
      acoes() {
        const q = g.player.feet();
        return T.itens().map((i) => [Math.hypot(i.pos.x - q.x, i.pos.z - q.z), i]).filter(([d, i]) => d < (i.radius ?? 1.3)).sort((a, b) => a[0] - b[0]).flatMap(([, i]) => i.actions()).filter((a) => !/^(Conversar|Devolver o bico|Repetir|Entrar|Dirigir|Abrir|Subir|Montar|Sentar)/.test(a.label));
      },
      tela() {
        for (let k = 0; k < 6 && (O.tela.aberta || O.troco.aberta); k++) {
          if (O.troco.aberta) { T.anda(4 * lento); T.trocos = (T.trocos ?? 0) + 1; O.troco.dado = O.cobranca.recebe - O.cobranca.total; O.troco.entrega(); T.anda(0.5); continue; }
          const m = O.tela.modo;
          (T.telas ??= {})[m] = (T.telas[m] ?? 0) + 1;
          const tempo = { cartoes: 2, bomba: 7, esfrega: 7, conta: 6, mistura: 10, esteira: 1, motor: 5, cruz: 4, toque: 4, enche: 3 }[m] ?? 3;
          // (cartões: o do pedido certo)
          O.tela.acerta();
          T.anda((O.tela.modo === m && O.tela.aberta ? 0.3 : tempo) * lento);
        }
      },
      /** Um passo do trabalho: o que o painel manda. */
      passo() {
        if (O.tela.aberta || O.troco.aberta) return T.tela(), 'tela';
        const t = O.turno.dia.tarefa();
        const x = t.texto;
        // (com experiência, a seta não mostra o palete: vale a placa)
        const m = !t.alvo && of === 'fabrica' && /palete de (.+)$/.exec(x);
        if (m) t.alvo = { pos: T.itens().find((i) => i.name.toUpperCase().endsWith(m[1])).pos.clone().setY(T.em.y) };
        if (O.fazendo || !O.livre) return T.anda(0.4), x;
        if (of === 'taxi') return T.dirige(x, t), x;
        if (!t.alvo) return T.anda(0.5), x;
        T.vai(t.alvo.pos);
        if (/^(Espere|Vem um)/.test(x)) return T.anda(0.5), x;
        const a = T.acoes()[0];
        if (!a) T.sem[x] = (T.sem[x] ?? 0) + 1;
        a?.run();
        T.anda(0.3);
        T.tela();
        return `${x} -> ${a?.label ?? '?'}`;
      },
      dirige(x, t) {
        const v = T.carro();
        if (/^Entre no/.test(x)) { T.vai(v.item.pos); g.garage.driving = v; return T.anda(1); }
        if (!t.alvo || /^(Fique parado|É aqui|Pare do lado)/.test(x)) return T.anda(0.5);
        const { trilha } = O.m;
        const l = [...(trilha.caminho?.pts ?? [])];
        let d = 0;
        for (let i = 1; i < l.length; i++) d += Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z);
        T.anda((d / 9 + 2) * lento, 0.1);
        const p = t.alvo.pos;
        g.city.prime(p.x, p.z);
        const f = l[l.length - 1] ?? p;
        v.place(new V(f.x, g.cityData.heightAt(f.x, f.z) + 0.5, f.z), v.heading);
        T.longe = Math.max(T.longe, Math.hypot(f.x - p.x, f.z - p.z));
        g.player.teleport(v.position.clone());
        if (!O.turno) return;
        O.turno.dia.vel.rumo = v.heading;
        T.anda(0.6);
      },
      comeca(aula) { O.comeca(of, T.local(), aula); return !!O.turno; },
    });
    const c = O.carreiras[of];
    c.contratado = true;
    c.xp = Number(xp);
    T.entra();
  }, [oficio, xp, Number(id), Number(process.env.LENTO || 1)]);
  const passa = async (f, n = 4000) => {
    for (let k = 0; k < n; k++) if ((await page.evaluate(f)) === 'fim') return k;
    return -1;
  };

  if (parte === 'aula') {
    const r = await page.evaluate(() => [T.comeca(true), !!__game.oficios.licao, __game.player.look.outfit.name]);
    confere('começa com a aula e a farda', r[0] && r[1], r[2]);
    const k = await passa(() => {
      const O = __game.oficios;
      if (!O.licao) return 'fim';
      const q = `${O.licao.n}. ${O.licao.passo.titulo}`;
      if (T.passos[T.passos.length - 1] !== q) T.passos.push(q);
      if (/^Agora é com/.test(O.licao.passo.titulo)) T.anda(8);
      else T.log.push(T.passo());
      return '';
    }, 400);
    const f = await page.evaluate(() => [T.passos, __game.oficios.carreiras[T.of].aula, T.longe, JSON.stringify(T.sem), Math.round(T.tempoReal), T.log.slice(-6), __game.oficios.turno?.feitas]);
    console.log('  ' + f[0].join('\n  '));
    confere('a aula termina fazendo cada passo', k >= 0 && f[1], `${f[4]} s · feitos ${f[6]}${k < 0 ? ' · ' + f[5].join(' | ') : ''}`);
    confere('no lugar da seta sempre há a ação certa', f[3] === '{}', f[3]);
  }

  if (parte === 'turno') {
    const ok = await page.evaluate(() => T.comeca(false));
    confere('começa', ok);
    const k = await passa(() => {
      const O = __game.oficios;
      if (!O.trabalhando) return 'fim';
      const t = O.turno;
      T.fim = { t: Math.round(t.passou), feitas: t.feitas, foi: t.perdidas, notas: [...t.notas], gor: t.gorjetas, desc: t.faltou, extra: t.dia.resumo?.() };
      const antes = Math.round(t.passou);
      T.log.push(`${antes}' ${T.passo()}`);
      return '';
    });
    const f = await page.evaluate(() => ({ ...T.fim, sem: T.sem, longe: T.longe, telas: T.telas, trocos: T.trocos, log: T.log, placar: document.querySelector('.placar:not(.hidden)')?.innerText, xp: __game.oficios.carreiras[T.of].xp, roupa: __game.player.look.outfit.name, mao: __game.player.carregando }));
    const nota = f.notas.reduce((a, b) => a + b, 0) / f.notas.length;
    if (process.env.LOG) console.log(f.log.slice(0, Number(process.env.LOG)).join('\n'), '\n', f.log.slice(-8).join('\n'));
    confere('o turno vai até o fim', k >= 0, `${f.t} min · feitos ${f.feitas} · foram embora ${f.foi} · nota ${nota.toFixed(2)} · gorjeta ${f.gor} · desconto ${f.desc} · trocos ${f.trocos ?? 0} · xp ${f.xp} · telas ${JSON.stringify(f.telas)}`);
    confere('seguindo o painel, quase ninguém vai embora', f.feitas > 0 && f.foi <= f.feitas * 0.2);
    confere('nada de desconto respondendo certo', f.desc === 0, f.desc);
    confere('a ação do painel existe no lugar', !Object.keys(f.sem).length, JSON.stringify(f.sem));
    confere('termina sem nada na mão e com a roupa de antes', !f.mao, f.roupa);
    console.log((f.placar ?? '').replace(/\n+/g, ' | '));
  }

  if (parte === 'erros') {
    const r = await page.evaluate(() => {
      const O = __game.oficios, g = __game, o = {};
      const roupa = g.player.look.outfit.name;
      const [itens, corpos, cena] = [T.itens().length, g.physics.world.colliders.len(), g.scene.children.length];
      T.comeca(false);
      for (let k = 0; k < 12; k++) T.passo();
      o.durante = [T.itens().length - itens, g.player.look.outfit.name];
      const d = JSON.parse(JSON.stringify(O.guarda()));
      o.salvo = [d.roupa, d[T.of]];
      O.larga();
      if (T.of === 'taxi') g.garage.driving = null;
      T.anda(0.2);
      o.sai = [O.trabalhando, g.player.look.outfit.name === roupa, T.itens().length - itens, g.player.carregando, g.scene.children.length - cena, O.escolhendo];
      O.volta(d);
      o.volta = [O.carreiras[T.of].contratado, g.player.look.outfit.name === roupa];
      // ninguém atende: todo mundo cansa
      T.poe(T.em.x + 1.5, T.em.z + 1.5);
      if (/frentista|mecanico|pintor/.test(T.of)) { T.comeca(false); T.anda(330, 0.1); o.cansou = [O.turno?.perdidas, O.turno?.notas]; O.encerra('cedo'); o.placar = document.querySelector('.placar:not(.hidden)')?.innerText.replace(/\n+/g, ' | '); document.querySelector('.placar:not(.hidden) .placar-ok')?.click(); }
      // dormiu ou viajou no meio
      T.comeca(false); T.anda(1); g.clock.minutes += 300; T.anda(0.3);
      o.pulou = O.trabalhando;
      void corpos;
      return o;
    });
    console.log(JSON.stringify(r));
    confere('sair no meio desfaz tudo', !r.sai[0] && r.sai[1] && r.sai[2] <= 0 && !r.sai[3] && (oficio === 'taxi' || r.sai[4] <= 1) && !r.sai[5]);
    confere('o jogo salvo no meio volta com a roupa de antes', r.volta[0] && r.volta[1]);
    if (r.cansou) confere('quem espera demais vai embora', r.cansou[0] >= 1 && r.cansou[1][0] < 1);
    confere('pular o tempo encerra o turno', !r.pulou);
  }
  confere('sem erros no jogo', !erros.length, erros.slice(0, 3).join(' || '));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO CERTO');
  process.exit(falhas ? 1 : 0);
})();
