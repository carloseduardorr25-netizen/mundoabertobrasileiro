// O emprego no supermercado: a aula passo a passo, um turno inteiro jogado sozinho (repor, caixa, balança,
// entrega, óleo, dúvidas), o que dá errado (troco, prateleira trocada, fila, sair no meio) e o jogo salvo.
// uso: node mercado.cjs [aula | turno | turno4 | erros] (sem nada: as quatro partes)
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const so = process.argv[2];
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    // o teste anda o tempo com a própria mão, sem desenhar
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    const M = g.mercado;
    const V = g.player.position.constructor;
    window.T = {
      V,
      falas: [],
      camera: g.servicos.interiores.c.camera,
      loja(id = 15) {
        const s = g.servicos.lista.find((q) => q.id === id);
        g.servicos.interiores.poe(s, s.portas[0]);
        T.p = g.servicos.interiores.dentro;
      },
      anda(s, dt = 1 / 30) {
        for (let i = 0; i < s / dt; i++) {
          g.clock.update(dt);
          M.update(dt, T.camera);
          M.camera(T.camera);
          g.input.endFrame();
        }
      },
      ate(f, s = 60) {
        let t = 0;
        while (!f() && t < s) T.anda(0.1), (t += 0.1);
        return f() ? Math.max(0.1, t) : 0;
      },
      vai(x, z) {
        g.player.teleport(T.p.em(x, 1, z));
        g.player.syncVisual(1);
      },
      /** Tudo que dá para fazer num lugar (com o personagem lá). */
      acoes(x, z) {
        T.vai(x, z);
        const q = T.p.em(x, 0, z);
        return T.p.cena.itens.map((i) => [Math.hypot(i.pos.x - q.x, i.pos.z - q.z), i]).filter(([d, i]) => d < (i.radius ?? 1.3)).sort((a, b) => a[0] - b[0]).flatMap(([, i]) => i.actions());
      },
      faz(x, z, qual) {
        const a = T.acoes(x, z).find((q) => q.label.startsWith(qual));
        a?.run();
        return !!a;
      },
      alvo() {
        const q = M.licao ? M.licao.passo.alvo?.()?.pos : null;
        if (!q) return null;
        return [(q.x - T.p.origem.x) * T.p.e, q.z - T.p.origem.z];
      },
      clica(sel, texto = '') {
        const b = [...document.querySelectorAll(sel)].find((q) => q.textContent.includes(texto) && q.offsetParent !== null);
        b?.click();
        return !!b;
      },
      /** Monta o valor na gaveta com os botões da tela. */
      troco(valor) {
        for (const v of [2000, 1000, 500, 200, 100, 50, 25, 10, 5]) while (valor >= v) {
          document.querySelector(`.caixa:not(.na-porta) .caixa-gaveta [data-valor="${v}"]`).click();
          valor -= v;
        }
        document.querySelector('.caixa:not(.na-porta) .caixa-entrega').click();
      },
      /** Um passo do caixa jogado direito. */
      caixa(erra = 0) {
        const c = M.caixa;
        if (c.etapa === 'passa') c.passa();
        else if (c.etapa === 'pesa') c.escolheFruta(c.itens.find((q) => q.fase === 'balanca').c.i);
        else if (c.etapa === 'troco') T.troco(Math.max(0, c.recebido - c.total + erra));
      },
      nota() {
        while (M.nota.aberta) return document.querySelector('.nota-meio strong') && true;
        return false;
      },
      escolhe(texto) {
        const o = [...document.querySelectorAll('.escolha .opcao')].find((q) => q.textContent.includes(texto));
        o?.querySelector('button').click();
        return !!o;
      },
    };
    const toast = g.hud.toast.bind(g.hud);
    g.hud.toast = (t, s) => (T.falas.push(t), toast(t, s));
    g.clock.minutes = 8.5 * 60;
  });
  const roda = async (f, a) => page.evaluate(f, a);
  /** Confere a entrega como quem lê: valida data, estado e pedido. */
  const conferir = (certo = true) => page.evaluate(async (certo) => {
    const M = __game.mercado;
    const data = (t) => t.split('/').reverse().join('');
    let n = 0;
    while (M.nota.aberta && n < 9) {
      const q = document.querySelector('.nota:not(.hidden)');
      const hoje = data(q.querySelector('.nota-hoje').textContent.replace('Hoje: ', ''));
      const [val, est] = [...q.querySelectorAll('strong')].map((e) => e.textContent);
      const nome = q.querySelector('.nota-dados b').textContent;
      const pedido = q.querySelector('.nota-pedido').textContent.split('.')[0].replace('Pedido da loja: ', '').split(', ');
      const boa = data(val) >= hoje && ['Fechada e seca', 'Inteira', 'Lacrada'].includes(est) && pedido.includes(nome);
      q.querySelector(boa === certo ? '.nota-sim' : '.nota-nao').click();
      n++;
      await new Promise((r) => setTimeout(r, 1800 * (certo ? 0.42 : 1)));
    }
    return n;
  }, certo);

  if (!so || so === 'aula') {
    let r = await roda(() => {
      T.loja();
      const M = __game.mercado;
      const out = { antes: T.acoes(6, -3.1).map((a) => a.label), cheias: M.loja === null };
      T.faz(6, -3.1, 'Pedir emprego');
      out.quadro = M.placar.aberto && document.querySelector('.placar:not(.hidden) .panel-title').textContent;
      T.clica('.placar-ok');
      out.contratado = M.contratado && !!M.licao;
      out.passos = [];
      return out;
    });
    confere('gerente oferece o emprego', r.antes.includes('Pedir emprego'), r.antes.join(', '));
    confere('explica antes de começar', r.quadro === 'EMPREGO: FUNCIONÁRIO');
    confere('contratado, começa a aula', r.contratado);
    r = await roda(() => {
      const M = __game.mercado;
      const n = [];
      const passo = () => (T.anda(0.3), n.push(M.licao?.n ?? 0));
      const no = (qual) => T.faz(...T.alvo(), qual);
      passo();
      const cartao = document.querySelector('.licao.show').textContent;
      // antes da hora, o ponto e o estoque de outro produto não atrapalham
      const seta = M.seta.grupo.visible;
      const ok = [no('Bater o ponto')];
      passo();
      ok.push(T.acoes(-4.9, -17.4).every((a) => !a.label.startsWith('Pegar caixa de feij')));
      ok.push(no('Pegar caixa de arroz'));
      passo();
      const levando = M.levando.children.length === 1 && __game.player.carregando;
      ok.push(no('Repor arroz'));
      T.anda(2.5);
      passo();
      const arroz = M.loja.secoes[0].tem;
      ok.push(no('Assumir o caixa'));
      passo();
      const chegou = T.ate(() => M.caixa.fregues, 60);
      for (let i = 0; i < 40 && M.caixa.etapa !== 'troco'; i++) T.caixa(), T.anda(0.4);
      passo();
      const certo = document.querySelector('.caixa:not(.na-porta) .caixa-conta .certo b')?.textContent;
      T.caixa();
      passo();
      M.caixa.sai();
      passo();
      ok.push(no('Conferir a entrega'));
      return { n, ok, cartao, seta, levando, arroz, chegou, certo, nota: M.nota.aberta };
    });
    confere('um passo de cada vez', r.n.join() === '1,2,3,4,5,6,7,8', r.n.join(' '));
    confere('cada passo dá para fazer onde a seta aponta', r.ok.every(Boolean), r.ok.join(' '));
    confere('cartão com o passo e seta na loja', /PASSO 1 DE 9/.test(r.cartao) && r.seta);
    confere('caixa nos braços', r.levando);
    confere('prateleira do arroz enche', r.arroz === 19 || r.arroz === 18, r.arroz);
    confere('freguês da aula chega ao caixa', r.chegou > 0, `${r.chegou.toFixed(0)} s`);
    confere('troco certo aparece na aula', /R\$/.test(r.certo ?? ''), r.certo);
    confere('abre a conferência da entrega', r.nota);
    const n = await conferir();
    r = await roda(async () => {
      const M = __game.mercado;
      T.anda(0.5);
      const fim = M.licao?.n;
      const agora = performance.now;
      performance.now = () => agora.call(performance) + 8000;
      T.anda(0.5);
      performance.now = agora;
      return { fim, certos: M.turno.certos, licao: !!M.licao, aula: M.aula, passou: M.turno.passou, painel: document.querySelector('.turno').classList.contains('show') };
    });
    confere('5 caixas conferidas sem erro', n === 5 && r.certos === 5, `${n} caixas, ${r.certos} certas`);
    confere('a aula termina e o turno começa a valer', r.fim === 9 && !r.licao && r.aula && r.passou < 2 && r.painel);
    // sair no meio
    r = await roda(() => {
      const g = __game;
      T.anda(60);
      T.falas.length = 0;
      const antes = g.wallet.cents;
      g.servicos.interiores.sai();
      const avisou = T.falas.some((f) => f.includes('ainda não acabou')) && !!g.servicos.interiores.dentro;
      g.servicos.interiores.volta();
      return { avisou, turno: !!g.mercado.turno, ganhou: g.wallet.cents - antes, roupa: g.player.look.outfit.name, mao: g.player.carregando, dia: g.mercado.ultimo === g.clock.day };
    });
    confere('avisa antes de sair no meio do turno', r.avisou);
    confere('saiu: recebe só o tempo trabalhado e troca de roupa', !r.turno && r.ganhou > 0 && r.ganhou < 600 && !/Uniforme/.test(r.roupa) && !r.mao && r.dia, `${r.ganhou} centavos`);
  }

  if (!so || so.startsWith('turno')) {
    for (const [xp, id] of [[0, 15], [900, 58]].filter((_, i) => !so || (so === 'turno4') === !!i)) {
      const r = await roda(([xp, id]) => {
        const g = __game;
        const M = g.mercado;
        M.larga();
        g.servicos.interiores.larga();
        g.clock.minutes = 1440 * (xp ? 3 : 1) + 9 * 60;
        M.volta({ contratado: true, aula: true, xp, ultimo: -1, turnos: xp ? 9 : 0 });
        T.loja(id);
        T.falas.length = 0;
        const antes = g.wallet.cents;
        const out = { ini: T.faz(6, -3.1, 'Começar o turno'), acoes: {}, travas: 0, cheio: 0 };
        const conta = (k) => (out.acoes[k] = (out.acoes[k] ?? 0) + 1);
        const t = M.turno;
        out.ativos = t.ativos.length;
        const parado = new Map();
        let espera = 0;
        for (let i = 0; i < 4200 && M.turno === t; i++) {
          T.anda(0.2, 1 / 20);
          // ninguém fica preso nem anda por dentro das gôndolas
          for (const f of t.gente) {
            if (!f.vivo) continue;
            out.cheio = Math.max(out.cheio, t.gente.filter((q) => q.vivo).length);
            const andando = f.rota.length > 0;
            const a = parado.get(f);
            if (andando && a && Math.hypot(a.x - f.x, a.z - f.z) < 0.02) a.n++;
            else parado.set(f, { x: f.x, z: f.z, n: 0 });
            if ((parado.get(f)?.n ?? 0) > 60) out.travas++, parado.delete(f);
            if ([-4.2, -1.4, 1.4, 4.2].some((x) => Math.abs(f.x - x) < 0.36 && Math.abs(f.z + 8.3) < 2.4)) out.dentro = (out.dentro ?? 0) + 1;
          }
          if (M.nota.aberta) {
            // (a conferência é testada à parte: aqui aceita tudo certo de uma vez)
            M.nota.fecha();
            t.entrega = 'feita';
            M.loja.entrega.visible = false;
            conta('entrega');
            continue;
          }
          if ((espera -= 0.2) > 0) continue;
          if (M.caixa?.ativo) {
            if (!M.caixa.fregues && !t.filas[1].length) M.caixa.sai(), conta('sai');
            else T.caixa(), (espera = 0.7);
            continue;
          }
          const q = M.tarefa();
          if (!q.alvo) continue;
          const nomes = T.acoes(q.alvo.x, q.alvo.z);
          const a = nomes.find((k) => !/^(Sair|Comprar|Conversar)/.test(k.label));
          if (a) conta(a.label.replace(/ .*/, '')), a.run();
          else out.sem = `${q.texto} · ${nomes.map((k) => k.label)}`;
          if (__game.escolha.isOpen) {
            const f = M.comDuvida();
            T.escolhe(`Corredor ${1 + [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2][f.duvida]}`);
          }
          espera = 4;
        }
        if (M.turno) out.preso = `${M.tarefa().texto} · caixa ${M.caixa.ativo} ${M.caixa.etapa} · fila ${t.filas[1].map((f) => `${f.estado} ${f.x.toFixed(1)},${f.z.toFixed(1)} rota ${f.rota.length}`)} · nota ${M.nota.aberta} · na mão ${JSON.stringify(M.mao)}`;
        out.fim = M.turno === null;
        out.placar = document.querySelector('.placar:not(.hidden)')?.textContent.replace(/\s+/g, ' ') ?? '';
        out.estrelas = document.querySelectorAll('.placar-estrelas .cheia').length;
        out.t = { atendidos: t.atendidos, perdidos: t.perdidos, repostos: t.repostos, passou: Math.round(t.passou), pocas: t.pocas, limpas: t.limpas, media: +(t.notas.reduce((a, b) => a + b, 0) / t.notas.length).toFixed(2), gorjetas: t.gorjetas, faltou: t.faltou, gente: t.notas.length };
        T.clica('.placar-ok');
        out.ganhou = g.wallet.cents - antes;
        out.xp = M.xp;
        out.sobra = T.p.raiz.children.filter((o) => o.name === 'compra').length;
        out.dnovo = T.acoes(6, -3.1).map((a) => a.label);
        g.servicos.interiores.larga();
        return out;
      }, [xp, id]);
      console.log('      ', JSON.stringify(r.acoes), JSON.stringify(r.t), r.placar.slice(0, 260));
      confere(`turno nível ${xp ? 4 : 1}: começa e termina batendo o ponto`, r.ini && r.fim && !!r.placar, r.preso);
      confere('  todo alvo da seta tem o que fazer', !r.sem, r.sem);
      confere('  ninguém preso nem dentro das gôndolas', !r.travas && !r.dentro, `${r.travas} presos, ${r.dentro ?? 0} dentro`);
      confere('  fregueses atendidos', r.t.atendidos >= (xp ? 11 : 7), `${r.t.atendidos} atendidos, ${r.t.perdidos} perdidos, até ${r.cheio} na loja`);
      confere('  jogando bem ganha 2 ou 3 estrelas', r.estrelas >= 2, `${r.estrelas} estrelas, média ${r.t.media}`);
      confere('  recebeu o que o resumo diz', r.ganhou > 1200 && r.placar.includes((r.ganhou / 100).toFixed(2).replace('.', ',')), `R$ ${(r.ganhou / 100).toFixed(2)}`);
      confere('  um turno por dia', !r.dnovo.includes('Começar o turno') && r.dnovo.includes('Meu emprego'), r.dnovo.join(', '));
      confere('  nada sobra na esteira', r.sobra === 0);
      confere('  ganhou pontos', r.xp > xp, `${xp} -> ${r.xp}`);
      if (xp) confere('  óleo derramado e limpo', r.t.pocas > 0 && r.t.limpas === r.t.pocas, `${r.t.limpas} de ${r.t.pocas}`);
    }
  }

  if (!so || so === 'erros') {
    const r = await roda(() => {
      const g = __game;
      const M = g.mercado;
      const out = {};
      M.larga();
      g.servicos.interiores.larga();
      g.clock.minutes = 1440 * 8 + 9 * 60;
      M.volta({ contratado: true, aula: true, xp: 200, ultimo: -1, turnos: 1 });
      T.loja();
      T.faz(6, -3.1, 'Começar o turno');
      const t = M.turno;
      t.proximo = 1e9;
      t.pocas = 9;
      t.entrega = 'feita';
      // prateleira errada
      T.faz(-5.95, -17.4, 'Pegar caixa de arroz');
      out.naMao = M.mao?.n;
      T.falas.length = 0;
      T.faz(-3.25, -9.5, 'Repor aqui');
      out.errada = T.falas.at(-1);
      out.caixaOcupada = (T.faz(2.5, -2.75, 'Assumir'), !M.caixa.ativo);
      T.faz(-5.95, -17.4, 'Guardar');
      out.guardou = !M.mao && M.loja.estoque[0];
      // fruta na balança e troco errado
      const f = M.chega([{ i: 0, n: 1 }], 1, 1);
      T.faz(2.5, -2.75, 'Assumir');
      T.ate(() => M.caixa.fregues, 60);
      let trocou = false;
      for (let i = 0; i < 60 && M.caixa.etapa !== 'troco'; i++) {
        if (M.caixa.etapa === 'pesa' && !trocou) {
          const h = f.humor;
          const certa = M.caixa.itens.find((q) => q.fase === 'balanca').c.i;
          M.caixa.escolheFruta((certa + 1) % 4);
          out.frutaErrada = M.caixa.etapa === 'pesa' && f.humor < h;
          trocou = true;
        }
        T.caixa();
        T.anda(0.3);
      }
      out.recebido = [M.caixa.total, M.caixa.recebido];
      const h = f.humor;
      if (M.caixa.recebido > M.caixa.total) {
        T.troco(0);
        out.faltou = M.caixa.etapa === 'troco' && f.humor < h;
        for (let i = 0; i < 3; i++) document.querySelector('.caixa:not(.na-porta) .caixa-desfaz').click();
      } else out.faltou = true;
      T.troco(M.caixa.recebido - M.caixa.total + 100);
      out.aMais = t.faltou === 100 && t.atendidos === 1;
      T.anda(2);
      // larga o caixa no meio: o freguês volta para a fila e dá para atender de novo
      const f2 = M.chega([{ i: 1, n: 2 }], 0, 1);
      T.ate(() => M.caixa.fregues, 60);
      M.caixa.passa();
      T.anda(0.5);
      M.caixa.sai();
      out.voltou = f2.estado === 'fila' && t.filas[1][0] === f2;
      T.anda(0.3);
      T.faz(2.5, -2.75, 'Assumir');
      T.anda(0.3);
      out.deNovo = M.caixa.fregues === f2 && M.caixa.total === 0;
      M.caixa.sai();
      // a fila cansa
      out.cansou = T.ate(() => f2.fim === 'desistiu', 120);
      // sem produto na prateleira
      M.loja.secoes[1].tem = 0;
      const f3 = M.chega([{ i: 1, n: 1 }], 0, 1);
      T.falas.length = 0;
      out.vazio = T.ate(() => f3.fim === 'vazio', 60);
      out.reclamou = T.falas.at(-1);
      // dúvida
      const f4 = M.chega([{ i: 4, n: 1 }], 0, 0);
      f4.duvida = 4;
      f4.vai(0, -4.75, 'escolhe', 0);
      f4.estado = 'pergunta';
      f4.espera = 30;
      T.anda(6);
      const q = M.tarefa();
      T.faz(q.alvo.x, q.alvo.z, 'Ajudar');
      out.pergunta = document.querySelector('.escolha .panel-msg').textContent;
      T.escolhe('Corredor 2');
      out.ajudou = f4.estado === 'anda' && f4.humor === 5;
      // salvar no meio do turno: volta fora dele, com a roupa de antes
      const j = JSON.parse(JSON.stringify(M.guarda()));
      M.volta(j);
      out.salvo = !M.turno && M.xp === 200 && !/Uniforme/.test(g.player.look.outfit.name);
      // tarde demais para começar
      g.clock.minutes = 1440 * 8 + 17 * 60;
      out.tarde = T.acoes(6, -3.1).map((a) => a.label);
      g.servicos.interiores.larga();
      out.moca = !!g.servicos.bicos.tem(g.servicos.lista.find((q) => q.id === 15));
      return out;
    });
    confere('nível 2 carrega uma caixa de 16', r.naMao === 16, r.naMao);
    confere('prateleira errada: diz onde é o certo', /Corredor 1/.test(r.errada ?? ''), r.errada);
    confere('com caixa nos braços não assume o caixa', r.caixaOcupada);
    confere('guarda a caixa de volta', r.guardou >= 3, r.guardou);
    confere('fruta errada na balança: reclama e tenta de novo', r.frutaErrada);
    confere('troco faltando: reclama', r.faltou, r.recebido.join(' -> '));
    confere('troco a mais: desconta do pagamento', r.aMais);
    confere('largar o caixa no meio não perde o freguês', r.voltou && r.deNovo);
    confere('a fila cansa e vai embora', r.cansou > 20, `${r.cansou.toFixed(0)} s`);
    confere('sem produto: reclama e sai sem comprar', r.vazio > 0 && /sem|Acabou|Cadê/.test(r.reclamou ?? ''), r.reclamou);
    confere('ajuda quem pergunta onde fica', /Onde fica o café/.test(r.pergunta) && r.ajudou, r.pergunta);
    confere('salvar no meio do turno', r.salvo);
    confere('tarde demais não começa', !r.tarde.includes('Começar o turno'), r.tarde.join(', '));
    confere('as entregas do mercado continuam', r.moca);
  }
  confere('sem erros no console', !erros.length, erros.slice(0, 3).join(' | '));
  await browser.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
