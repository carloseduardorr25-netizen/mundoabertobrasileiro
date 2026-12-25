// Os empregos de cozinha e balcão (padaria, pizzaria, restaurante e bar): a aula passo a passo, um turno
// inteiro jogado sozinho no ritmo de uma pessoa, o que dá errado (queimar, demorar, sair no meio, jogo salvo).
// (LENTO=1.7: uma pessoa bem mais devagar)
// uso: node cozinha.cjs <aula | turno | erros> <pizzaria | restaurante | bar | padaria> [xp]
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const [, , parte = 'aula', casa = 'pizzaria', xp = '0'] = process.argv;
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
  await page.evaluate(([casa, xp, lento]) => {
    // o teste anda o tempo com a própria mão, sem desenhar
    window.requestAnimationFrame = () => 0;
    window.__game.needs.update = () => undefined;
    const g = window.__game;
    const C = g.cozinha;
    const V = g.player.position.constructor;
    const [id, hora, dia] = { pizzaria: [63, 18.2, 3], restaurante: [26, 11.1, 3], bar: [73, 18, 3], padaria: [2, 6, 3] }[casa];
    const T = (window.T = {
      camera: g.servicos.interiores.c.camera,
      casa, hora, falas: [], tempoReal: 0,
      entra() {
        for (let d = g.clock.day; ; d++) { g.clock.minutes = d * 1440 + hora * 60; if (g.clock.weekday === dia) break; }
        if (casa === 'padaria') { g.job.hired = true; g.job.firstDay = 0; T.coz = g.padaria.cozinha; g.player.teleport(T.coz.lugar.em(T.coz.fim.x, 1, T.coz.fim.z)); g.player.syncVisual(1); return; }
        const s = g.servicos.lista.find((q) => q.id === id);
        g.servicos.interiores.poe(s, s.portas[0]);
        T.p = g.servicos.interiores.dentro;
        T.coz = C.cozinhas.get(T.p);
      },
      anda(s, dt = 1 / 30) {
        for (let i = 0; i < s / dt; i++) {
          const antes = document.querySelector('.licao.show b')?.textContent;
          if (!document.querySelector('.escolha:not(.hidden)')) { g.clock.update(dt); C.update(dt, T.camera); if (casa === 'padaria') g.job.update(g.clock); }
          g.input.endFrame();
          void antes;
        }
        T.tempoReal += s;
      },
      ate(f, s = 60) {
        let t = 0;
        while (!f() && t < s) T.anda(0.1), (t += 0.1);
        return !!f();
      },
      itens: () => (casa === 'padaria' ? C.itens : T.p.cena.itens),
      vai(q) {
        const de = C.jogador();
        const l = [de, ...T.coz.lugar.rede.caminho(de, q)];
        let d = 0;
        for (let i = 1; i < l.length; i++) d += Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z);
        const fim = l[l.length - 1];
        T.longe = Math.max(T.longe ?? 0, l.length > 1 ? Math.hypot(fim.x - q.x, fim.z - q.z) : 0);
        T.anda((d / 3.2 + 0.35) * lento);
        g.player.teleport(T.coz.lugar.em(q.x, 1, q.z));
        g.player.syncVisual(1);
      },
      acoes() {
        const q = g.player.feet();
        return T.itens().map((i) => [Math.hypot(i.pos.x - q.x, i.pos.z - q.z), i]).filter(([d, i]) => d < (i.radius ?? 1.3)).sort((a, b) => a[0] - b[0]).flatMap(([, i]) => i.actions());
      },
      faz(re) {
        const a = T.acoes().find((q) => re.test(q.label));
        a?.run();
        return a?.label;
      },
      /** Resolve a tela aberta, no tempo de uma pessoa. */
      tela() {
        for (let k = 0; k < 5 && C.tela.aberta; k++) {
          const m = C.tela.modo;
          T.anda({ escolhe: 1.2, monta: 5, toque: 0.5, enche: 0.5 }[m] * lento);
          const t0 = m === 'toque' ? 3.5 : m === 'enche' ? 2 : 0;
          if (C.tela.modo === m) C.tela.acerta();
          T.anda(t0 * lento);
        }
      },
      /** As perguntas (conta, identidade, fiado), respondidas certo. */
      pergunta() {
        const q = document.querySelector('.escolha:not(.hidden)');
        if (!q) return false;
        const txt = q.textContent.replace(/\u00a0/g, ' ');
        const bs = [...q.querySelectorAll('button')].filter((b) => !/Voltar|Fechar$|✕|×/.test(b.textContent) && b.offsetParent);
        const n = (s) => Math.round(parseFloat(s.replace('.', '').replace(',', '.')) * 100);
        let k = 0;
        if (/Fechar a conta/.test(txt)) {
          const g2 = C.turno.grupos.filter((x) => x.estado === 'conta' && txt.includes(x.gente[0].nome))[0];
          const total = (C.total(g2) / 100).toFixed(2).replace('.', ',');
          k = [...q.querySelectorAll('.opcao, li, .escolha-item')].findIndex((o) => o.textContent.replace(/\u00a0/g, ' ').includes(`R$ ${total}`));
          T.contas = (T.contas ?? 0) + 1;
        } else if (/identidade/.test(txt)) {
          const m = /nascimento em (\d+)\/(\d+)\/(\d+). Hoje é (\d+)\/(\d+)\/2004/.exec(txt).map(Number);
          const idade = 2004 - m[3] - (m[2] > m[5] || (m[2] === m[5] && m[1] > m[4]) ? 1 : 0);
          k = idade >= 18 ? 0 : 1;
          T.rgs = (T.rgs ?? 0) + 1;
        } else if (/Caderno do fiado/.test(txt)) {
          const v = [...txt.matchAll(/R\$ ([\d.,]+\d)/g)].map((x) => n(x[1]));
          k = v[0] + v[1] <= v[2] ? 0 : 1;
          T.fiados = (T.fiados ?? 0) + 1;
        }
        T.html ??= q.outerHTML.slice(0, 900);
        T.anda(0);
        bs[k]?.click();
        T.passaTela = 1.5;
        return true;
      },
      /** Um passo do trabalho: o que o painel manda. */
      passo() {
        const t = C.tarefa();
        const x = t.texto;
        if (!t.alvo) return T.anda(0.5), x;
        // (no fogo, espera o verde)
        T.vai(t.alvo);
        const re = /^Sirva/.test(x) ? /^Servir/ : /^Tire/.test(x) ? /^(Tirar |Limpar o que)/ : /^Corte/.test(x) ? /^Cortar/ : /fornada/.test(x) ? /^Pôr uma fornada/ : /^Ponha/.test(x) ? /^(Pôr |Assar)/ : /^(Monte|Prepare)/.test(x) ? /^(Montar|Fazer|Preparar)/ : /^Pegue/.test(x) ? /^(Pegar|Tirar)/ : /^Anote/.test(x) ? /^Anotar/ : /^Leve a conta/.test(x) ? /^Levar a conta/ : /^Limpe/.test(x) ? /^Limpar/ : /^Ninguém/.test(x) ? /^Jogar/ : /^(Acabou|Bata)/.test(x) ? /^(Encerrar o turno|Bater o ponto)/ : null;
        if (!re) return T.anda(0.5), x;
        const f = T.faz(re);
        if (!f) (T.sem ??= {})[x] = T.acoes().map((a) => a.label).join(' / ');
        T.anda(0.3);
        T.tela();
        return `${x} -> ${f ?? '?'}`;
      },
    });
    const c = C.carreiras[casa];
    c.contratado = true;
    T.comeca = (aula) => { if (casa === 'padaria') g.job.start(g.clock); C.comeca(T.coz, aula, false); };
    c.xp = Number(xp);
    T.entra();
  }, [casa, xp, Number(process.env.LENTO || 1)]);
  const passa = async (f, n = 4000) => {
    for (let k = 0; k < n; k++) {
      const r = await page.evaluate(f);
      if (r === 'fim') return k;
      if (r === 'pergunta') await page.waitForTimeout(90);
    }
    return -1;
  };

  if (parte === 'aula') {
    const r = await page.evaluate(() => {
      const C = __game.cozinha;
      T.comeca(true);
      T.passos = [];
      return [C.trabalhando, !!C.licao, __game.player.look.outfit.name];
    });
    confere('começa com a aula e a farda', r[0] && r[1], r[2]);
    const k = await passa(() => {
      const C = __game.cozinha;
      if (T.pergunta()) return 'pergunta';
      if (!C.licao) return 'fim';
      const q = `${C.licao.n + 1}. ${C.licao.passo.titulo}`;
      if (T.passos[T.passos.length - 1] !== q) T.passos.push(q);
      if (/^(Leia|Agora é com)/.test(C.licao.passo.titulo)) { const p = performance.now; performance.now = () => p.call(performance) + (T.pulo = (T.pulo ?? 0) + 9000); T.anda(0.5); performance.now = p; return ''; }
      T.passo();
      return '';
    }, 150);
    const f = await page.evaluate(() => [T.passos, __game.cozinha.carreiras[T.casa].aula, T.longe, JSON.stringify(T.sem ?? {}), __game.cozinha.licao?.passo.titulo, Math.round(T.tempoReal), __game.cozinha.tarefa?.().texto]);
    console.log('  ' + f[0].join('\n  '));
    confere('a aula termina fazendo cada passo', k >= 0 && f[1], `${f[5]} s ${f[4] ?? ''}`);
    confere('a seta sempre leva a um lugar alcançável', f[2] < 0.6, f[2]?.toFixed(2));
    confere('no lugar da seta sempre há a ação certa', f[3] === '{}', f[3]);
  }

  if (parte === 'turno') {
    const antes = await page.evaluate(() => { const C = __game.cozinha; T.comeca(false); T.log = []; return __game.wallet.balance ?? __game.wallet.cents; });
    const k = await passa(() => {
      const C = __game.cozinha;
      if (T.pergunta()) return 'pergunta';
      if (!C.trabalhando) return 'fim';
      T.max = Math.max(T.max ?? 0, C.turno.grupos.length);
      T.fim = { t: Math.round(C.turno.passou), at: C.turno.atendidos, foi: C.turno.perdidos, nota: C.turno.notas, gor: C.turno.gorjetas, desc: C.turno.desconto, lixo: C.turno.estragou, max: T.max };
      T.log.push(`${Math.round(C.turno.passou)}' ${T.passo()}`);
      return '';
    });
    const f = await page.evaluate(() => ({ ...T.fim, sem: T.sem, longe: T.longe, contas: T.contas, rgs: T.rgs, fiados: T.fiados, log: T.log, placar: document.querySelector('.placar:not(.hidden)')?.innerText, html: T.html, xp: __game.cozinha.carreiras[T.casa].xp }));
    const nota = f.nota.reduce((a, b) => a + b, 0) / f.nota.length;
    if (process.env.LOG) console.log(f.log.slice(0, Number(process.env.LOG)).join('\n'), '\n', f.log.slice(-8).join('\n'), f.html);
    confere('o turno vai até o fim', k >= 0, `${f.t} min · atendidos ${f.at} · foram embora ${f.foi} · nota ${nota.toFixed(2)} · gorjeta ${f.gor} · desconto ${f.desc} · lixo ${f.lixo} · até ${f.max} pedidos · contas ${f.contas ?? 0} RG ${f.rgs ?? 0} fiado ${f.fiados ?? 0} · xp ${f.xp}`);
    confere('seguindo o painel, quase ninguém vai embora', f.foi <= f.at * 0.2);
    confere('nada de desconto respondendo certo', f.desc === 0);
    confere('a ação do painel existe no lugar', !f.sem, JSON.stringify(f.sem));
    confere('todo lugar é alcançável', f.longe < 0.6, f.longe?.toFixed(2));
    console.log((f.placar ?? '').replace(/\n+/g, ' | '));
    await page.evaluate(() => document.querySelector('.placar:not(.hidden) .placar-ok')?.click());
    await page.waitForTimeout(200);
    const s = await page.evaluate(() => { const C = __game.cozinha; return [T.itens().length, __game.player.look.outfit.name, C.opcoes(T.p ?? {}).map((o) => `${o.nome}: ${o.detalhe}`), T.coz.lugar.raiz.children.filter((o) => o.name === 'na mão').length]; });
    console.log('  depois:', JSON.stringify(s));
    void antes;
  }

  if (parte === 'erros') {
    const r = await page.evaluate(() => {
      const C = __game.cozinha, g = __game, o = {};
      const roupa = g.player.look.outfit.name;
      const itens = T.itens().length;
      T.comeca(false);
      // queimar
      const e = T.coz.estacoes.find((q) => q.tipo === 'fogo');
      const id = { pizzaria: 'mucarela', restaurante: 'frangog', bar: 'espetinho', padaria: 'fornada' }[T.casa];
      C.poeNoFogo({ id, n: 1, falta: ['fogo'], q: 1 }, e);
      C.turno.proximo = 9999;
      T.anda(150);
      g.player.teleport(T.coz.lugar.em(e.de.x, 1, e.de.z)); g.player.syncVisual(1);
      o.queima = [T.faz(/^Limpar o que queimou/), C.turno.estragou, C.mao.length];
      // demora: vai embora sem pagar
      C.turno.proximo = 0; T.anda(0.2); C.turno.proximo = 9999;
      const dentro = C.turno.grupos.length;
      T.anda(220);
      o.demora = [dentro, C.turno.perdidos, C.turno.grupos.length, C.turno.notas[0]];
      // prato errado
      C.turno.proximo = 0; T.anda(0.2); C.turno.proximo = 9999;
      const gr = C.turno.grupos[0];
      T.ate(() => gr.estado !== 'chega', 40);
      if (gr.estado === 'chama') { gr.nasceu = undefined; C.anota(gr); }
      const outro = { pizzaria: 'guarana', restaurante: 'refri', bar: 'coalho', padaria: 'bolo' }[T.casa];
      gr.pedidos = gr.pedidos.filter((p) => p.prato !== outro); if (!gr.pedidos.length) gr.pedidos = [{ prato: { pizzaria: 'mucarela', restaurante: 'pffrango', bar: 'cerveja', padaria: 'pao' }[T.casa], n: 1, tem: 0, quem: 0 }];
      C.ganha({ id: outro, n: 1, falta: [], q: 1 });
      C.serveGrupo(gr);
      o.errado = [gr.erros, gr.estado, C.mao.length, document.querySelector('.hud-toast')?.textContent];
      C.joga();
      o.lixo = C.mao.length;
      // salvar no meio e sair no meio
      const d = JSON.parse(JSON.stringify(C.guarda()));
      o.salvo = [d.roupa, d[T.casa]];
      const antes = g.wallet.balance ?? 0;
      C.encerra('fora');
      o.sai = [C.trabalhando, g.player.look.outfit.name === roupa, T.itens().length === itens, g.player.carregando, document.querySelector('.comandas').children.length];
      C.volta(d);
      o.volta = [C.carreiras[T.casa].contratado, g.player.look.outfit.name];
      void antes;
      return o;
    });
    console.log(JSON.stringify(r, null, 1));
    confere('o que queima vai para o lixo', !!r.queima[0] && r.queima[1] === (casa === 'padaria' ? 1 : 1) && r.queima[2] === 0);
    confere('quem espera demais vai embora com nota 0', r.demora[0] === 1 && r.demora[1] >= 1 && r.demora[2] === 0 && r.demora[3] === 0);
    confere('prato errado: a pessoa reclama e nada some da mão', r.errado[0] === 1 && r.errado[1] === 'espera' && r.errado[2] === 1);
    confere('sair no meio desfaz tudo', !r.sai[0] && r.sai[1] && r.sai[2] && !r.sai[3] && r.sai[4] === 0);
    confere('o jogo salvo no meio volta com a roupa de antes', r.volta[0]);
  }
  confere('sem erros no jogo', !erros.length, erros.slice(0, 3).join(' || '));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO CERTO');
  process.exit(falhas ? 1 : 0);
})();
