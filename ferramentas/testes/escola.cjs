// O Liceu por dentro: dá para chegar em todo lugar, um dia inteiro de aluno (matrícula, passo a passo, seis
// aulas, merenda, atividades da tarde, auxílio) e o que dá errado (atraso, sair no meio, faltar, jogo salvo).
// uso: node escola.cjs <lugares | dia | erros | aulas | onibus | esportes [qual...] | clubes>
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const parte = process.argv[2] || 'dia';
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
  await page.evaluate(() => {
    // o teste anda o tempo com a própria mão, sem desenhar
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    g.needs.update = () => undefined;
    const relogio = performance.now.bind(performance);
    let agora = relogio();
    performance.now = () => agora;
    const E = g.escola;
    const V = g.player.position.constructor;
    const I = g.servicos.interiores;
    const s = g.servicos.lista.find((q) => q.id === 36);
    const cam = I.c.camera;
    g.hud.fade = (t, depois) => void (T.textos.push(t), depois());
    const toast = g.hud.toast.bind(g.hud);
    g.hud.toast = (t, x) => void (T.falas.push(t), toast(t, x));
    const T = (window.T = {
      textos: [], falas: [], real: 0,
      hora(dia, h) { for (let d = g.clock.day; ; d++) { const m = d * 1440 + h * 60; if ((1 + d) % 7 === dia && m >= g.clock.minutes) { g.clock.minutes = m; break; } } },
      entra() { const t = relogio(); I.poe(s, s.portas[0]); T.p = I.dentro; return relogio() - t; },
      sai() { I.volta(); },
      anda(seg, dt = 1 / 20) {
        for (let i = 0; i < seg / dt; i++) {
          agora += dt * 1000;
          g.clock.update(dt);
          for (const f of T.p?.cena.cada ?? []) f(dt);
          E.update(g.escolha.isOpen ? 0 : dt, cam);
          I.update(dt, 0);
          g.input.endFrame();
        }
        T.real += seg;
      },
      ate(f, max = 200) { let i = 0; for (; i < max * 2 && !f(); i++) T.anda(0.5); return !!f(); },
      eu: () => ({ x: g.player.position.x - T.p.origem.x, z: g.player.position.z - T.p.origem.z }),
      /** Vai a pé (3 m/s) pelo caminho de verdade, com o tempo passando. */
      vai(x, z) {
        g.player.standUp();
        const c = E.turma.rede.caminho(T.eu(), { x, z });
        let a = T.eu(); let m = 0;
        for (const b of c) { m += Math.hypot(b.x - a.x, b.z - a.z); a = b; T.anda(Math.max(0.05, Math.hypot(b.x - T.eu().x, b.z - T.eu().z) / 3)); g.player.teleport(T.p.em(b.x, 0.97, b.z)); }
        return m;
      },
      /** Usa o que estiver perto e tiver esta ação. */
      usa(acao, raio = 3) {
        const e = g.player.position;
        const q = [...T.p.cena.itens].map((i) => ({ i, d: Math.hypot(i.pos.x - e.x, i.pos.z - e.z) })).filter((k) => k.d < raio).sort((a, b) => a.d - b.d);
        for (const { i } of q) { const a = i.actions().find((k) => k.label.startsWith(acao)); if (a) { a.run(); T.anda(0.1); return i.name; } }
        return '';
      },
      /** Senta na carteira vazia mais perto da sala. */
      senta(ala) {
        const l = E.m.lugares[ala].filter((k) => !k.quem && k.pos);
        const e = T.eu();
        l.sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z));
        T.vai(l[0].x + Math.sin(l[0].ry) * -0.4, l[0].z - Math.cos(l[0].ry) * 0.4);
        const it = T.p.cena.itens.find((k) => k.pos === l[0].pos);
        it.actions()[0].run();
        T.anda(0.1);
        return E.lugar?.ala;
      },
      acaoSentado: () => { const it = T.p.cena.itens.find((k) => k.pos === g.player.anchor?.pos); return it ? it.actions() : []; },
      /** Vê a explicação e joga as três rodadas (certo ou errado), pelos mesmos botões. */
      /** Escolhe na telinha de opções pelo começo do nome. */
      escolhe(nome) { const q = [...document.querySelectorAll('.escolha:not(.hidden) .row')].find((k) => k.textContent.includes(nome)); q?.querySelector('button').click(); T.anda(0.1); return !!q; },
      /** Atividade da tarde até o fim: explicação, partida parada (ou o clube certo), placar e volta. */
      treina(certa = true) {
        for (let i = 0; i < 40 && E.lousa.aberta; i++) E.lousa.faz(certa);
        const jogou = E.daTarde.partida?.esporte ?? '';
        for (let i = 0; i < 600 && E.daTarde.partida; i++) T.anda(0.5);
        const placar = E.placar.aberto; if (placar) { T.anda(1); E.placar.fecha(); }
        T.anda(0.2);
        return { jogou, placar };
      },
      responde(certa) { for (let i = 0; i < 40 && E.lousa.aberta; i++) E.lousa.faz(certa); T.anda(0.1); },
    });
  });

  if (parte === 'lugares') {
    const r = await page.evaluate(() => {
      const g = window.__game; const E = g.escola; const T = window.T;
      T.hora(1, 9);
      const ms = T.entra();
      const longe = []; let n = 0; const alas = {};
      for (const [ala, ls] of Object.entries(E.m.lugares)) {
        if (ala === 'piscina') continue;
        const uns = ls.filter((_, i) => i % 5 === 0);
        for (const l of uns) { n++; if (!E.turma.rede.liga({ x: 0, z: -0.8 }, l)) longe.push(`${ala} ${l.x.toFixed(1)},${l.z.toFixed(1)}`); }
        alas[ala] = ls.length;
      }
      for (const [ala, l] of Object.entries(E.m.mestre)) if (ala !== 'cantina' && !E.turma.rede.liga({ x: 0, z: -0.8 }, l)) longe.push('mestre ' + ala);
      // de verdade, com o corpo do jogador: anda por todas as salas sem ficar preso
      const P = g.player; const preso = []; const DT = 1 / 60;
      const salas = { hall: [0, -4], corS: [8, -8.5], professores: [8.2, -5.6], diretoria: [-9, -5.6], sala1: [-15, -7.9], sala2: [-14.8, -9.6], sala3: [-14.8, -18.2], corO: [-12, -15], banheiro: [-16, -27.4], luta: [-24, -20.4], quadra: [-12, -31], cantina: [0, -29.9], piscina: [11, -30.4], corN: [5, -27.5], biblioteca: [15, -20.6], corL: [12, -15], sala4: [15, -16], lab: [15, -7.7], banheiroF: [16, -27.4], frente: [-8, 7], quadra2: [-10.4, -44.6], quintal: [5, -56], piscina2: [10.4, -44.6], patio: [4, -16] };
      let de = { x: 0, z: -0.8 };
      P.teleport(T.p.em(de.x, 0.97, de.z));
      for (const [ala, [x, z]] of Object.entries(salas)) {
        for (const b of E.turma.rede.caminho(de, { x, z })) {
          let parado = 0;
          for (let i = 0; i < 1500; i++) {
            const e = T.eu(); const dx = b.x - e.x; const dz = b.z - e.z; const d = Math.hypot(dx, dz);
            if (d < 0.2) break;
P.update(DT, { move: () => ({ x: 0, y: 1, run: true }), justPressed: () => false, isDown: () => false, apertou: () => false }, Math.atan2(-dx, -dz)); g.physics.step();
            const q = T.eu(); parado = Math.hypot(q.x - e.x, q.z - e.z) < 0.005 ? parado + 1 : 0;
            if (parado > 40) { preso.push(`${ala} em ${q.x.toFixed(1)},${q.z.toFixed(1)}`); P.teleport(T.p.em(b.x, 0.97, b.z)); break; }
          }
        }
        de = { x, z };
      }
      return { ms, n, longe, preso, alas, y: P.position.y - T.p.origem.y, falta: T.p.predio.falta };
    });
    confere('monta a escola em menos de 4 s', r.ms < 4000, `${Math.round(r.ms)} ms`);
    confere('todo lugar tem caminho da porta', !r.longe.length, r.longe.slice(0, 6).join(' | ') || `${r.n} conferidos`);
    confere('anda pelas 22 salas sem ficar preso', !r.preso.length, r.preso.slice(0, 6).join(' | '));
    confere('os pés no chão no fim', Math.abs(r.y - 0.95) < 0.12, r.y.toFixed(2));
    console.log(JSON.stringify(r.alas));
  }

  if (parte === 'clubes') {
    const r = await page.evaluate(() => {
      const g = window.__game; const E = g.escola; const T = window.T; const D = E.daTarde; const o = { licoes: {} };
      Object.assign(E, { matriculado: true, aula: true });
      T.hora(1, 14.1); T.entra();
      Object.assign(E, { desde: g.clock.minutes, visto: g.clock.minutes }); T.anda(1);
      // as seis brincadeiras dos clubes, certas e erradas
      for (const a of ['livro', 'ciencia']) for (let n = 0; n < 3; n++) for (const certa of [true, false]) {
        const nota = []; const antes = E.passaAte; E.passaAte = () => undefined; D.ganha = (_, q) => { nota.push(q); return {}; };
        for (let k = 0; k < 3; k++) { E.atividades[a] = n; D.encontro(a); T.responde(certa); }
        delete D.ganha; E.passaAte = antes; E.atividades[a] = 0;
        (o.licoes[`${a} ${n + 1}`] ??= []).push(nota.join(''));
      }
      D.viu.clear();
      const chega = (id) => { const f = E.turma.gente.get(id); T.ate(() => !f.andando && !f.pedido, 60); T.vai(f.x + Math.sin(f.yaw) * 0.9, f.z + Math.cos(f.yaw) * 0.9); T.p.predio.ve = () => true; T.ate(() => f.modelo, 5); f.modelo.group.visible = true; };
      const painel = () => document.querySelector('.escolha:not(.hidden) .panel-title')?.textContent ?? '';
      // vôlei: explicação na primeira vez, partida, conversa, convite e time
      chega('valdir'); T.usa('Escolher o esporte'); T.escolhe('Basquete'); o.explica = E.lousa.aberta; const m0 = g.clock.minutes; T.anda(2); o.parado = g.clock.minutes - m0;
      o.treino = T.treina(); o.conversa = painel(); T.escolhe('Aprendi na rua'); o.convite = painel(); T.escolhe('Entrar no time'); o.time = D.time; o.fala = T.falas.slice(-1)[0];
      T.anda(1); o.salaLivia = E.turma.tardeDe({ id: 'livia', tarde: 'volei' }); o.gente = E.turma.na('quadra').length; o.emJogo = [...E.turma.gente.values()].filter((f) => f.emJogo).length;
      o.mesma = E.tarde.join(); 
      // clube
      T.ate(() => E.agora.fase === 'atividade', 60); chega('nilo'); T.usa('Participar do Clube de Ciência'); o.clubeAberto = E.lousa.aberta; T.treina(); o.conversaB = painel(); T.escolhe('Como é Quixadá'); T.escolhe('Entrar no Clube'); o.clube = D.clube; T.anda(3);
      // troca para a luta: a Lívia vai junto; e parar no meio não conta
      T.ate(() => E.agora.fase === 'atividade', 60); chega('bezerra'); T.usa('Treinar luta'); T.responde(true);
      const p0 = D.pontos.luta; D.partida?.para(); T.anda(0.3); o.parou = !D.partida && !E.tarde[2] && D.pontos.luta === p0 && !g.player.anchor;
      T.usa('Treinar luta'); o.segunda = !!D.partida && !E.lousa.aberta; T.treina(); g.escolha.close(); T.anda(0.3);
      o.tarde = [...E.tarde]; o.dias = E.diasCompletos;
      // as três conversas de cada uma só aparecem com treino no time dela
      const cenas = []; for (const [par, a] of [['livia', 'basquete'], ['beatriz', 'ciencia']]) for (let k = 0; k < 9; k++) { D.juntos[par]++; const n = D.cenas[par]; D.depois(par, a); if (D.cenas[par] > n) { cenas.push(`${par}@${D.juntos[par]}`); T.escolhe('"'); } g.escolha.close(); }
      o.cenas = cenas.join(' ');
      // guardar e voltar
      const foto = () => { const q = E.guarda().daTarde; q.viu.sort(); return JSON.stringify([q, E.guarda().atividades, E.guarda().amizade]); };
      const a1 = JSON.stringify(E.guarda()); const f1 = foto(); E.volta(JSON.parse(a1)); o.igual = foto() === f1;
      const velho = JSON.parse(a1); delete velho.daTarde; velho.atividades.volei = 3; E.volta(velho); o.velho = D.time === null && D.pontos.volei === 3 && D.nivel('volei') === 1;
      E.volta({ matriculado: true, daTarde: { pontos: 'x', time: 'xadrez', juntos: 5, cenas: { livia: 99 }, viu: 3 } }); o.estragado = D.time === null && D.cenas.livia === 3 && D.pontos.luta === 0;
      return o;
    });
    for (const [k, v] of Object.entries(r.licoes)) confere(`clube ${k}: dá para acertar tudo e dá para errar`, v[0] === '333' && !/3/.test(v[1]), v.join(' '));
    confere('primeira vez explica, com o relógio parado', r.explica && r.parado === 0);
    confere('partida, placar e conversa da Lívia', r.treino.jogou === 'basquete' && r.treino.placar && r.conversa === 'LÍVIA', JSON.stringify(r.treino) + r.conversa);
    confere('convite e entrada no time', r.convite === 'ENTRAR NO TIME?' && r.time === 'basquete', r.fala);
    confere('Lívia treina no mesmo esporte', r.salaLivia === 'basquete' && r.gente >= 6 && !r.emJogo, `${r.gente} na quadra`);
    confere('clube de ciência com a Beatriz', r.clubeAberto && r.conversaB === 'BEATRIZ' && r.clube === 'ciencia');
    confere('parar no meio não conta e dá para voltar', r.parou && r.segunda);
    confere('três atividades na tarde', r.tarde.join() === 'basquete,ciencia,luta', r.tarde.join());
    confere('três conversas com cada uma', r.cenas === 'livia@3 livia@6 beatriz@3 beatriz@6', r.cenas);
    confere('guarda e volta igual; jogo antigo e dados estragados abrem', r.igual && r.velho && r.estragado, `${r.igual} ${r.velho} ${r.estragado}`);
  }

  if (parte === 'esportes') {
    // um robô que joga bem, um que joga mal e um parado, em três níveis: dá para ganhar, e parado não ganha
    const r = await page.evaluate((quais) => {
      const g = window.__game; const E = g.escola; const T = window.T; const D = E.daTarde;
      Object.assign(E, { matriculado: true, aula: true });
      T.hora(1, 14.2); T.entra(); T.anda(0.5);
      Object.assign(E, { desde: g.clock.minutes, visto: g.clock.minutes });
      const tela = D.tela;
      const aperta = (id) => { tela.toca(id, true); tela.toca(id, false); };
      const ROBO = {
        futebol(J, m) {
          const { eu, b } = J;
          if (J.dono === eu) {
            m.x = 1; m.y = eu.w > 0 ? 0.7 : -0.7;
            if (eu.u > 4.2) { if (J.forca < 0) tela.toca('a', true); else if (J.forca > 0.6) tela.toca('a', false); }
          } else { const d = Math.hypot(b.u - eu.u, b.w - eu.w) || 1; m.x = (b.u - eu.u) / d; m.y = -(b.w - eu.w) / d; tela.toca('a', false); if (J.dono?.lado === 1 && d < 1.1) aperta('a'); }
        },
        basquete(J, m) {
          const { eu } = J;
          if (J.dono === eu) {
            const d = Math.hypot(10.1 - eu.u, eu.w);
            if (J.forca >= 0) { if (J.forca >= J.faixa[0] + 0.03) tela.toca('a', false); }
            else if (d < 3) tela.toca('a', true); else { m.x = 1; m.y = eu.w > 0 ? 0.5 : -0.5; }
          } else if (J.ataque === 1 && J.dono) {
            const q = J.dono; const d = Math.hypot(10.1 - q.u, q.w) || 1; const [u, w] = [q.u + (10.1 - q.u) / d, q.w - q.w / d];
            m.x = (u - eu.u) * 2; m.y = -(w - eu.w) * 2; if (J.sobe && J.sobe.t > 0.12) aperta('a');
          } else if (J.ataque === 0) { m.x = 0; aperta('b'); }
        },
        volei(J, m) {
          const { eu } = J;
          if (J.sacando) { const f = 1 - Math.abs((J.forca % 2) - 1); if (f > 0.65 && f < 0.78) aperta('a'); return; }
          const v = J.voo;
          if (v?.quem === eu) { const falta = v.dura - v.t; m.x = (v.ate[0] - eu.u) * 3; m.y = -(v.ate[2] - eu.w) * 3; if (falta < 0.1 && !J._b) { J._b = 1; m.y = J.gente[3].w > 0 ? 1 : -1; aperta('a'); } } else { J._b = 0; m.x = (-4 - eu.u); m.y = -(1 - eu.w); }
        },
        natacao(J) {
          if (!J.saiu) { if (J.conta0 > 3.1) aperta('a'); return; }
          const f = 0.5 - 0.5 * Math.cos(J.fase); const r = J.raias[J.vez]; const falta = 8 - r.a.u * (r.volta % 2 ? -1 : 1);
          if (falta < 0.8 && r.volta < 3) { if (J.virou !== r.volta) aperta('c'); } else if (J.folego < 0.35) aperta('c');
          else if (f < 0.12 && J.ladoFeito !== 0) aperta('a'); else if (f > 0.88 && J.ladoFeito !== 1) aperta('b');
        },
        luta(J) { if (J.aberto > 0) aperta('a'); else if (J.vem && J.vem.t > J.vem.aviso - 0.4 && !J.resposta) aperta(['b', 'c', 'd'][J.vem.i]); },
      };
      const o = {};
      for (const a of Object.keys(ROBO).filter((q) => !quais.length || quais.includes(q))) for (const [nivel, jeito] of [[1, 'bom'], [3, 'bom'], [5, 'bom'], [1, 'parado'], [1, 'doido']]) {
        const res = [];
        for (let k = 0; k < 8; k++) {
          D.pontos[a] = [0, 0, 0, 13, 0, 42][nivel];
          let r = null;
          D.placar = (_, q) => { r = q; };
          D.joga(a);
          const J = D.partida.jogo; const m = { x: 0, y: 0 };
          J.c.move = () => { const d = Math.hypot(m.x, m.y); return d > 1 ? { x: m.x / d, y: m.y / d } : m; };
          let i = 0;
          for (; i < 240 * 30 && D.partida; i++) {
            if (jeito === 'bom') (m.x = m.y = 0, ROBO[a](J, m));
            else if (jeito === 'doido' && i % 7 === 0) { m.x = Math.random() * 2 - 1; m.y = Math.random() * 2 - 1; aperta('abcd'[Math.floor(Math.random() * 4)]); }
            D.partida.update(1 / 30);
          }
          const solto = J.gente.some((q) => !isFinite(q.u + q.w) || Math.abs(q.u) > 13 || Math.abs(q.w) > 7.5);
          res.push({ e: r?.estrelas ?? -1, v: !!r?.venceu, s: Math.round(i / 30), p: J.gols?.join('x') ?? J.pontos?.join('x') ?? r?.linhas[0][1], solto });
        }
        delete D.placar;
        o[`${a} ${nivel} ${jeito}`] = { venceu: res.filter((q) => q.v).length, media: res.reduce((s, q) => s + q.e, 0) / 8, tempo: Math.max(...res.map((q) => q.s)), min: Math.min(...res.map((q) => q.s)), placares: res.slice(0, 4).map((q) => q.p).join(' '), ruim: res.some((q) => q.e < 0 || q.solto) };
      }
      return { o, roupa: g.player.look.outfit.name, preso: !!g.player.anchor };
    }, process.argv.slice(3));
    for (const [k, q] of Object.entries(r.o)) {
      const jeito = k.split(' ')[2];
      confere(`${k}: ganhou ${q.venceu} de 8`, !q.ruim && q.tempo <= 200 && (jeito === 'bom' ? q.venceu >= (k.includes(' 1 ') ? 5 : k.includes(' 3 ') ? 3 : 1) : jeito === 'parado' ? q.venceu === 0 : q.venceu <= 5), `${q.media.toFixed(1)} estrelas · ${q.min} a ${q.tempo} s · ${q.placares}`);
    }
    confere('volta de farda e em pé', r.roupa === 'Farda do Liceu' && !r.preso, r.roupa);
  }

  if (parte === 'dia') {
    const r = await page.evaluate(() => {
      const g = window.__game; const E = g.escola; const T = window.T; const o = {};
      T.hora(1, 7.7);
      const din = g.wallet.cents;
      T.entra(); T.anda(1);
      o.semMatricula = E.licao === null && !document.querySelector('.da-escola.show');
      T.vai(-2.9, -3.3); T.anda(3);
      o.lucia = T.usa('Fazer a matrícula');
      o.placar = E.placar.aberto; E.placar.fecha(); T.anda(0.3);
      o.farda = g.player.look.outfit.name;
      const passos = []; const p = () => { const q = E.licao?.passo?.titulo; if (q && passos[passos.length - 1] !== q) passos.push(q); };
      p();
      T.vai(4.95, -5.8); T.usa('Ver horário'); o.caderneta = E.caderneta.aberta; T.anda(0.2); E.caderneta.fecha(); T.anda(0.3); p();
      const { GRADE } = { GRADE: ['sala2', 'sala1', 'sala3', 'lab', 'sala1', 'sala3'] };
      o.aulas = []; o.sobra = [];
      for (let i = 0; i < 6; i++) {
        const ini = T.real;
        T.senta(GRADE[i]); p();
        const a = E.agora; o.sobra.push(a.fase === 'aula' ? -Math.round(g.clock.minuteOfDay - a.de) : Math.round(a.ate - g.clock.minuteOfDay));
        T.ate(() => E.hoje[i], 60); T.anda(1); p();
        const at = T.acaoSentado().find((k) => k.label === 'Prestar atenção');
        at?.run(); T.ate(() => E.lousa.aberta, 8);
        const per = E.lousa.aberta; T.responde(i !== 2); T.anda(0.3); p();
        T.ate(() => E.agora.n !== i || E.agora.fase === 'almoco', 60); p();
        o.aulas.push(`${E.hoje[i]}${per ? '?' : '-'}${Math.round(T.real - ini)}s`);
        if (i === 1) { T.anda(10); p(); }
      }
      o.passos = passos; o.aula = E.aula;
      o.notas = { mat: E.notas.matematica, his: E.notas.historia };
      o.fase = E.agora.fase;
      T.anda(25); T.vai(-3.6, -36.2); T.anda(2);
      o.comendo = E.turma.na('cantina').length; o.pratos = E.turma.pratos.count;
      const fome = (g.needs.fome = 30);
      T.usa('Pegar a merenda'); o.bandeja = !!E.naMao;
      o.sentou = T.senta('cantina'); T.acaoSentado()[0].run(); T.anda(0.3);
      o.fome = g.needs.fome - fome; o.comeu = E.comeu && !E.naMao; o.min = Math.round(g.clock.minuteOfDay);
      T.anda(1);
      T.p.predio.prepara = () => undefined; T.p.predio.ve = () => true; T.anda(4); for (const f of E.turma.gente.values()) if (f.modelo) f.modelo.group.visible = true;
      T.usa('Conversar', 9); o.amigos = Object.keys(E.amizade).length;
      T.senta('patio'); const w = T.acaoSentado()[0]; o.espera = [w.label, g.clock.timeText(), E.lugar?.ala]; w.run(); T.anda(0.5);
      T.ate(() => E.agora.fase === 'atividade', 60);
      T.ate(() => ![...E.turma.gente.values()].some((f) => f.faz !== 'ronda' && (f.andando || f.pedido)), 30);
      o.quadra = E.turma.na('quadra').map((f) => f.g.id); o.piscina = E.turma.na('piscina').map((f) => f.g.id);
      const chega = (id) => { const f = E.turma.gente.get(id); T.vai(f.x + 1, f.z + 0.4); { T.ate(() => f.modelo, 5); f.modelo.group.visible = true; } };
      chega('valdir'); o.esporte = T.usa('Escolher o esporte'); T.escolhe('Futebol'); o.jogo = T.treina(); g.escolha.close(); T.anda(0.3);
      o.t1 = [...E.tarde];
      T.ate(() => E.agora.fase === 'atividade', 60); chega('lena'); T.usa('Treinar natação'); T.treina(); g.escolha.close(); T.anda(0.3);
      T.ate(() => E.agora.fase === 'atividade', 60); chega('celia'); T.usa('Participar'); T.treina(); g.escolha.close(); T.anda(0.5);
      o.tarde = [...E.tarde]; o.dias = E.diasCompletos; o.ganhou = g.wallet.cents - din;
      T.anda(60); o.ficaram = [...E.turma.gente.values()].filter((f) => f.aqui && f.g.turma).length;
      T.sai(); o.roupa = g.player.look.outfit.name; o.ritmo = g.clock.ritmo;
      return o;
    });
    confere('sem matrícula, nada de aula na tela', r.semMatricula);
    confere('Dona Lúcia faz a matrícula e dá a farda', r.lucia === 'Dona Lúcia' && r.placar && r.farda === 'Farda do Liceu', `${r.lucia} · ${r.farda}`);
    confere('o quadro abre a caderneta', r.caderneta);
    confere('passo a passo inteiro', r.passos.length >= 6 && r.aula, `${r.passos.length}: ${r.passos.join(' > ')}`);
    confere('seis presenças com lição', r.aulas.every((a) => a.startsWith('p?')), r.aulas.join(' '));
    confere('dá tempo de trocar de sala', r.sobra.every((s) => s >= -5), `${r.sobra.join(', ')} minutos de folga`);
    confere('nota certa e errada', r.notas.mat.certas === 3 && r.notas.mat.feitas === 3 && r.notas.his.certas === 0 && r.notas.his.feitas === 3);
    confere('almoço: gente comendo com bandeja', r.fase === 'almoco' && r.comendo > 8 && r.pratos > 5, `${r.comendo} na cantina, ${r.pratos} bandejas`);
    confere('merenda: pega, senta e come', r.bandeja && r.sentou === 'cantina' && r.comeu && r.fome > 40, `fome +${r.fome}, ${r.min} min`);
    console.log('espera no pátio:', JSON.stringify(r.espera));
    confere('conversa vira amizade', r.amigos >= 1);
    confere('de tarde, cada um na sua', r.quadra.length >= 6 && r.piscina.length >= 4, `quadra ${r.quadra} · piscina ${r.piscina}`);
    confere('três atividades', r.tarde.every(Boolean), r.tarde.join(', '));
    confere('dia completo paga o auxílio', r.dias === 1 && r.ganhou === 800, `${r.dias} · ${r.ganhou}`);
    confere('às 16 h todo mundo vai embora', r.ficaram === 0, `${r.ficaram} ficaram`);
    confere('sai com a roupa de casa e o relógio normal', r.roupa !== 'Farda do Liceu' && r.ritmo === 1, r.roupa);
  }

  if (parte === 'erros') {
    const r = await page.evaluate(() => {
      const g = window.__game; const E = g.escola; const T = window.T; const o = {};
      const matri = () => { Object.assign(E, { matriculado: true, aula: true, desde: Math.ceil(g.clock.minutes), visto: Math.ceil(g.clock.minutes) }); E.viraODia(); };
      T.hora(1, 8.42); matri(); T.entra(); T.anda(0.5);
      T.senta('sala2'); T.ate(() => E.hoje[0], 10); o.tarde = E.hoje[0]; T.ate(() => E.lousa.aberta, 20); const m0 = g.clock.minutes; T.anda(5); o.parado = g.clock.minutes - m0; document.querySelector('.bancada-volta').click(); T.anda(0.2);
      T.hora(1, 8.7); T.anda(0.5); o.semDesde = E.notas.matematica.faltas;
      T.senta('sala1'); T.ate(() => E.hoje[1], 40); o.p1 = E.hoje[1];
      g.player.standUp(); T.vai(0, -4); g.clock.minutes = Math.floor(g.clock.minutes / 1440) * 1440 + 9 * 60 + 21; T.anda(0.2); o.largou = [E.hoje[1], E.notas.portugues.faltas, E.notas.portugues.presencas];
      o.sai1 = E.podeSair(); o.sai2 = E.podeSair();
      g.clock.minutes = Math.floor(g.clock.minutes / 1440) * 1440 + 9 * 60 + 27; T.anda(0.2);
      T.senta('sala3'); T.ate(() => E.hoje[2], 20); T.acaoSentado().find((k) => k.label === 'Prestar atenção')?.run(); T.ate(() => E.lousa.aberta, 8); document.querySelector('.bancada-volta').click(); T.anda(0.2); o.calado = { ...E.notas.historia };
      const s = { ...JSON.parse(JSON.stringify(E.guarda())), roupa: '' };
      o.salvo = JSON.stringify(s) ; E.volta(s); o.igual = JSON.stringify(E.guarda()) === o.salvo;
      T.sai();
      const antes = Object.values(E.notas).reduce((a, n) => a + n.faltas, 0);
      T.hora(2, 13); T.anda(0.2); o.faltouRestoEMais6 = Object.values(E.notas).reduce((a, n) => a + n.faltas, 0) - antes;
      T.hora(6, 13); const f1 = Object.values(E.notas).reduce((a, n) => a + n.faltas, 0); T.anda(0.2); o.tresDias = Object.values(E.notas).reduce((a, n) => a + n.faltas, 0) - f1;
      T.hora(1, 5); const f2 = Object.values(E.notas).reduce((a, n) => a + n.faltas, 0); T.anda(0.2); o.fimDeSemana = Object.values(E.notas).reduce((a, n) => a + n.faltas, 0) - f2;
      T.hora(1, 8.2); o.aviso = E.avisos()[0];
      T.entra(); T.anda(0.3); T.vai(0, -8.6); T.falas.length = 0; const os = E.turma.gente.get('osvaldo'); T.hora(1, 8.3); T.anda(0.2); os.x = 1; os.z = -8.6; T.anda(0.3); o.osvaldo = T.falas.find((t) => t.includes('Cadê a aula'));
      o.dinheiro = g.wallet.cents;
      T.sai();
      E.volta({}); o.velho = !E.matriculado && E.dia === -1 && E.avisos().length === 0;
      E.volta({ matriculado: 'sim', notas: 7, hoje: 'x', tarde: ['ladrão'], amizade: { ze: 5 } }); o.estragado = !E.matriculado && E.hoje.every((q) => q === null) && !Object.keys(E.amizade).length;
      o.fechado = (() => { T.hora(6, 10); return g.servicos.interiores.aberto; })();
      return o;
    });
    confere('sentar 20 minutos depois do sino dá atraso', r.tarde === 'a', r.tarde);
    confere('o relógio espera a lição', r.parado === 0, String(r.parado));
    confere('levantar antes da lição vira falta', r.p1 === 'p' && r.largou.join() === 'f,1,0', r.largou.join());
    confere('a porta avisa antes de sair da aula', r.sai1 === false && r.sai2 === true);
    confere('parar a lição conta como não respondida', r.calado.feitas === 3 && r.calado.certas === 0);
    confere('guarda e volta igual', r.igual);
    confere('faltas: resto do dia e o dia seguinte', r.faltouRestoEMais6 === 9, String(r.faltouRestoEMais6));
    confere('três dias pulados', r.tresDias === 18, String(r.tresDias));
    confere('fim de semana não conta', r.fimDeSemana === 0, String(r.fimDeSemana));
    confere('aviso de aula na tela', !!r.aviso && r.aviso.grave, r.aviso?.texto);
    confere('Seu Osvaldo encontra quem está fora da sala', !!r.osvaldo, r.osvaldo);
    confere('jogo salvo de antes da escola abre', r.velho);
    confere('dados estragados não quebram', r.estragado);
  }

  if (parte === 'aulas') {
    const r = await page.evaluate(() => {
      const L = window.__game.escola.lousa; const o = [];
      L.som = () => undefined;
      for (const [m, ls] of Object.entries(window.__game.escola.aulas)) ls.forEach((licao, i) => {
        const da = (certo) => { let n = null; L.aula({ materia: m, prof: 'P', cor: '#fff', licao }, (k) => (n = k)); for (let k = 0; k < 40 && n === null; k++) L.faz(certo); return n; };
        o.push([`${m} ${i + 1}`, Array.from({ length: 12 }, () => da(true)), Array.from({ length: 6 }, () => da(false)), licao.folhas.length]);
      });
      return o;
    });
    for (const [n, certo, errado, folhas] of r) confere(`lição de ${n}: explica, dá para acertar tudo e dá para errar`, folhas >= 2 && certo.every((k) => k === 3) && errado.every((k) => k === 0), `${certo.join('')} ${errado.join('')}`);
  }

  if (parte === 'onibus') {
    const r = await page.evaluate(() => {
      const g = window.__game; const E = g.escola; const T = window.T; const B = g.escolar; const o = {};
      const roda = (f, max) => { let i = 0; for (; i < max * 30 && !f(); i++) { T.anda(1 / 30, 1 / 30); g.traffic.update(1 / 30); B.update(1 / 30); g.physics.step(); } return !!f(); };
      T.hora(1, 7.55);
      const V = g.player.position.constructor; const q = B.parada;
      g.player.teleport(new V(q.x - 1.5, q.y + 1, q.z + 0.8));
      o.semMatricula = (roda(() => false, 1), B.naParada()[0].label);
      Object.assign(E, { matriculado: true, aula: true, desde: Math.ceil(g.clock.minutes), visto: Math.ceil(g.clock.minutes) });
      E.viraODia();
      g.cam.camera.position.set(q.x - 1, q.y + 3, q.z + 6); g.cam.camera.lookAt(q.x + 10, q.y + 1, q.z); g.cam.camera.updateMatrixWorld();
      o.veio = roda(() => B.podeSubir, 70); o.hora = g.clock.timeText();
      o.longe = B.carro ? Math.hypot(B.naPorta.x - q.x, B.naPorta.z - q.z) : 99;
      B.sobe(); o.dentro = B.dentro; const calcada = B.calcada(); o.salva = !!calcada && Math.abs(calcada.x - q.x) < 3;
      roda(() => E.planta, 40);
      o.chegou = !!E.planta; o.as = g.clock.timeText(); T.p = E.planta;
      o.ala = E.ala; o.turma = [...E.turma.gente.values()].filter((f) => f.g.turma && Math.hypot(f.x + 10.6, f.z - 8) < 4).length;
      T.anda(1); B.update(0.05); o.noPatio = !!B.noPatio; o.sala = T.senta('sala2');
      T.ate(() => E.hoje[0], 60); o.presente = E.hoje[0];
      T.hora(1, 16.1); T.anda(0.3); B.update(0.05); B.noPatio.grupo.visible = true;
      o.volta = B.noPatioFaz()[0]?.label; B.noPatioFaz()[0]?.run();
      o.emCasa = !E.planta && Math.hypot(g.player.position.x - q.x, g.player.position.z - q.z) < 4;
      return o;
    });
    confere('sem matrícula ele não chama', r.semMatricula === 'Ler a placa', r.semMatricula);
    confere('encosta na frente de casa antes das 8', r.veio && r.hora < '08:00', r.hora);
    confere('a porta fica perto da placa', r.longe < 4, r.longe.toFixed(1));
    confere('sobe e o jogo sabe onde guardar', r.dentro && r.salva);
    confere('chega na escola às 8:00, no pátio da frente', r.chegou && r.as === '08:00' && r.ala === 'frente', `${r.as} ${r.ala}`);
    confere('desce com outros alunos', r.turma >= 4, String(r.turma));
    confere('dá tempo de chegar na aula', r.presente === 'p', r.presente);
    confere('de tarde leva para casa', r.volta === 'Voltar para casa no ônibus' && r.emCasa, r.volta);
  }

  if (parte === 'erros') {
    const falas = await page.evaluate(() => {
      const g = window.__game; const T = window.T; T.hora(1, 12.5); T.entra(); T.anda(0.2); const poe = (x) => { g.player.teleport(T.p.em(x, 0.97, -27.4)); T.anda(0.2); }; poe(12);
      const o = []; for (const x of [16, 17, 12, 16]) { T.falas.length = 0; poe(x); o.push(T.falas.join()); }
      return o;
    });
    confere('porta errada no banheiro: bronca só ao entrar', !!falas[0] && !falas[1] && !falas[2] && !!falas[3], falas[0]);
  }

  confere('sem erros no console', !erros.length, erros.slice(0, 3).join(' || '));
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  await browser.close();
  process.exit(falhas ? 1 : 0);
})();
