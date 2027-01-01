// Pesca: aula do Seu Raimundo, arremesso, fisgada, briga, pier, barco, venda, panela, campeonato e trofeu.
//   uso: node pesca.cjs [parte,parte]   URL_JOGO=http://localhost:4173/?sem-abertura     partes: aula regras pier barco torneio salva     FOTOS=pasta grava as fotos
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const partes = (process.argv[2] ?? 'aula,regras,pier,barco,torneio,salva').split(',');
(async () => {
  // o mesmo jeito de abrir o jogo do teste das casas
  const fonte = fs.readFileSync(path.join(__dirname, 'imoveis.cjs'), 'utf8');
  const Async = Object.getPrototypeOf(async function () {}).constructor;
  const abre = new Async('chromium', 'FOTOS', 'CELULAR', 'ESCALA', 'process', `${fonte.slice(fonte.indexOf('  const browser = await'), fonte.indexOf('  const E = '))}\nreturn { browser, page, erros };`);
  const { browser, page, erros } = await abre(chromium, process.env.FOTOS, process.env.CELULAR, process.env.ESCALA, process);
  const E = (fn, a) => page.evaluate(fn, a);
  let ruins = 0;
  const diz = (nome, ok, extra = '') => (ok || ruins++, console.log(`${ok ? 'ok  ' : 'RUIM'} ${nome}${extra !== '' ? ` [${extra}]` : ''}`));
  const escolhe = (t) => E((t) => { const l = [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].find((q) => q.textContent.includes(t)); l?.querySelector('button').click(); T.quadros(2); return !!l; }, t);
  const tela = async (nome) => { if (process.env.FOTOS) { await E(() => T.quadro(null)); await page.screenshot({ path: path.join(process.env.FOTOS, `${nome}.png`) }); } };
  await E(() => {
    T.dia(3, 9);
    T.g.needs.enche();
    const p = T.g.pesca;
    window.P = p;
    window.CAIS = () => { T.poe(750.2, -8.6, 509.2, Math.PI / 2); T.quadros(40); };
    window.ACAO = (t) => { const c = T.g.ix.current, a = c?.actions().find((q) => q.label.includes(t)); a?.run(); T.quadros(2); return a ? a.label : `nada (${c?.name})`; };
    window.APERTA = () => { p.tela.toca('a', true); T.quadros(1); p.tela.toca('a', false); T.quadros(1); };
    /** Arremessa soltando no meio do verde. */
    window.JOGA = () => { p.tela.toca('a', true); const alvo = (p.faixa[0] + p.faixa[1]) / 2; for (let i = 0; i < 400 && p.leForca() < alvo; i++) T.quadros(1); p.tela.toca('a', false); T.quadros(1); return p.fase; };
    window.ATE = (f, n = 1500) => { for (let i = 0; i < n && p.fase !== f && p.l; i++) T.quadros(1); return p.fase; };
    /** Puxa como gente: solta quando ele corre ou quando a linha aperta. */
    window.BRIGA = (n = 6000) => { let q = 0; for (; q < n && p.fase === 'briga'; q++) { p.tela.toca('a', p.surto <= 0 && p.tensao < 0.68); T.quadros(1); } p.tela.toca('a', false); return q; };
    window.PEGA = () => { JOGA(); ATE('fisga'); APERTA(); if (p.fase === 'briga') BRIGA(); return p.fase; };
    /** Com vara e isca, pronto para pescar. */
    window.PRONTO = (v = 2) => { p.vara = v; p.viu = true; p.aula = false; p.isopor = []; for (const i of ['minhoca', 'camarao']) T.g.wallet.addItem(i, 30); const n = T.g.wallet.count('peixe'); n && T.g.wallet.removeItem('peixe', n); };
  });

  if (partes.includes('aula')) {
    const a = await E(() => { CAIS(); return { acao: ACAO('Aprender'), cad: P.pagina().linhas[0].titulo }; });
    diz('o Seu Raimundo está no cais e chama para aprender', a.acao === 'Aprender a pescar' && a.cad === a.acao, JSON.stringify(a));
    await escolhe('Aprender a pescar');
    const txt = await E(() => document.querySelector('.panel:not(.hidden)')?.textContent ?? '');
    diz('a explicação mostra os quatro passos', ['ARREMESSO', 'ESPERA', 'FISGADA', 'BRIGA'].every((q) => txt.includes(q)));
    await tela('p-explica');
    await escolhe('Entendi');
    const r = await E(() => { T.quadros(10); return { vara: P.vara, isca: T.g.wallet.count('minhoca'), fase: P.fase, aberta: P.tela.aberta }; });
    diz('ganha a vara e 10 minhocas e já começa', r.vara === 1 && r.isca === 10 && r.fase === 'mira' && r.aberta, JSON.stringify(r));
    await E(() => { P.tela.toca('a', true); T.quadros(25); });
    await tela('p-mira');
    const j = await E(() => { JOGA(); ATE('espera'); T.quadros(25); return { fase: P.fase, d: P.dist, isca: T.g.wallet.count('minhoca') }; });
    await tela('p-espera');
    diz('a isca cai na água', j.fase === 'espera' && j.d > 5 && j.isca === 9, JSON.stringify(j));
    const f = await E(() => { const f = ATE('fisga'); APERTA(); T.quadros(70); return { f, fase: P.fase, t: P.tensao }; });
    await tela('p-briga');
    diz('a boia afunda, aperta e a briga começa', f.f === 'fisga' && f.fase === 'briga', JSON.stringify(f));
    const g = await E(() => { const n = BRIGA(); T.quadros(45); const i = P.isopor[0]; return { seg: n / 60, fase: P.fase, i, n: T.g.wallet.count('peixe'), rec: P.recordes, aula: P.aula }; });
    await tela('p-pega');
    diz('tira o primeiro peixe da água', g.fase === 'pega' && g.n === 1 && !g.aula && g.rec[g.i[0]].kg === g.i[1], JSON.stringify(g));
    const s = await E(() => { P.para(); T.quadros(5); return { l: !!P.l, a: !!T.g.player.anchor, trava: !!T.g.ix.locked, y: T.g.player.feet().y }; });
    diz('parar devolve o jogador em pé no cais', !s.l && !s.a && !s.trava && Math.abs(s.y + 8.69) < 0.15, JSON.stringify(s));
  }

  if (partes.includes('regras')) {
    const r = await E(() => {
      PRONTO(1);
      CAIS();
      const o = {};
      const vai = () => { if (!P.l) P.comeca({ agua: 'lagoa', pos: T.g.player.feet().clone().set(748.8, -8.69, 510.55), yaw: 0, barco: null }); ATE('mira'); };
      vai(); JOGA(); ATE('espera'); T.quadros(10); APERTA(); o.cedo = [P.fase, P.isopor.length];
      vai(); JOGA(); ATE('fisga'); for (let i = 0; i < 130 && P.fase === 'fisga'; i++) T.quadros(1); o.demora = [P.fase, P.isopor.length];
      vai(); JOGA(); ATE('espera'); P.peixe = { p: { ...P.peixe.p, nome: 'x', kg: [1, 2], forca: 0.6 }, kg: 1.5 }; ATE('fisga'); APERTA(); P.tela.toca('a', true); for (let i = 0; i < 600 && P.fase === 'briga'; i++) T.quadros(1); P.tela.toca('a', false); o.arrebenta = [P.fase, P.tensao];
      vai(); JOGA(); ATE('espera'); P.peixe = { p: P.peixe.p ?? { kg: [1, 2], forca: 0.4 }, kg: 1 }; ATE('fisga'); APERTA(); for (let i = 0; i < 900 && P.fase === 'briga'; i++) T.quadros(1); o.frouxa = P.fase;
      o.soltou = P.isopor.length;
      P.para();
      return o;
    });
    diz('apertar cedo espanta', r.cedo[0] === 'fim' && !r.cedo[1]);
    diz('demorar perde a isca', r.demora[0] === 'fim' && !r.demora[1]);
    diz('puxar sem parar arrebenta a linha', r.arrebenta[0] === 'fim' && r.arrebenta[1] >= 1, JSON.stringify(r.arrebenta));
    diz('linha frouxa solta o peixe', r.frouxa === 'fim' && !r.soltou);
    const t = await E(() => {
      const l = [];
      for (const [agua, h] of [['lagoa', 5], ['lagoa', 12], ['pier', 19], ['pier', 12], ['mar', 12], ['mar', 17]]) { P.l = null; T.dia(3, h); P.l = { agua }; P.bem = true; const c = {}; for (let i = 0; i < 400; i++) { const q = P.sorteia(); c[q.p?.id ?? 'treco'] = (c[q.p?.id ?? 'treco'] ?? 0) + 1; } l.push(c); } P.l = null; return l;
    });
    diz('cada lugar tem 3 peixes e o raro só na hora dele', t[0].pirarucu > 60 && !t[1].pirarucu && t[2].camurupim > 60 && !t[3].camurupim && t[4].agulhao > 60 && !t[5].agulhao && t.every((c, i) => Object.keys(c).length === (i % 2 || i === 5 ? 4 : 5)), JSON.stringify(t));
    const v = await E(() => {
      T.dia(3, 9); PRONTO(1); const w = T.g.wallet; w.cents = 10000;
      P.isopor = [['tilapia', 1], ['traira', 2], ['curimata', 0.7]]; w.addItem('peixe', 3);
      const preco = P.valor; w.removeItem('peixe'); T.quadros(2); const sobra = P.isopor.map((q) => q[0]).join();
      CAIS(); const a = ACAO('Falar'); return { preco, sobra, a };
    });
    await tela('p-balcao');
    diz('a panela gasta o menor peixe do isopor', v.sobra === 'tilapia,traira' && v.preco === 1120, JSON.stringify(v));
    await escolhe('Vender os 2');
    const d = await E(() => { const r = { c: T.g.wallet.cents, n: P.isopor.length, s: T.g.wallet.count('peixe') }; CAIS(); ACAO('Falar'); return r; });
    diz('vende tudo pelo preço do quilo', d.c === 10940 && !d.n && !d.s, JSON.stringify(d));
    await escolhe('Vara com molinete');
    diz('a vara melhor custa R$ 45', await E(() => P.vara === 2 && T.g.wallet.cents === 10940 - 4500));
    const r2 = await E(() => T.g.pesca.pagina().linhas.map((q) => `${q.titulo}: ${q.detalhe}`));
    diz('o caderninho tem os 12 peixes, com pista', r2.length === 12 && r2.every((q) => q.length > 15), r2[3]);
  }

  if (partes.includes('pier')) {
    const r = await E(() => {
      T.dia(3, 19); PRONTO(3); P.vara = 0;
      const it = T.g.ix.list.filter((q) => q.name === 'Guarda-corpo do píer'); const q = it[0].pos;
      T.poe(q.x - 0.9, q.y - 0.9, q.z + 0.3, 1.9); T.quadros(40);
      const a = ACAO('Pescar'); return { n: it.length, a, l: P.l?.agua, longe: P.l?.longe, y: P.l && P.l.pos.y - T.g.player.feet().y };
    });
    diz('no píer pesca até sem vara (emprestada)', r.n === 3 && r.a === 'Pescar' && r.l === 'pier' && r.longe > 10, JSON.stringify(r));
    await E(() => { P.vara = 3; P.eq.nivel(3); JOGA(); ATE('espera'); const p = P.sorteia; for (let i = 0; i < 200; i++) { P.peixe = p.call(P); if (P.peixe.p?.id === 'camurupim') break; } ATE('fisga'); APERTA(); T.quadros(50); });
    await tela('p-pier-briga');
    const g = await E(() => { const n = BRIGA(); T.quadros(50); return { seg: n / 60, fase: P.fase, i: P.isopor[0] }; });
    await tela('p-pier-pega');
    diz('pega o raro da noite com a vara boa', g.fase === 'pega' && g.i[0] === 'camurupim', JSON.stringify(g));
    await E(() => P.para());
  }

  if (partes.includes('barco')) {
    const r = await E(() => {
      T.dia(3, 12); PRONTO(3);
      const v = T.g.garage.list.find((q) => q.kind === 'barco' && /arquinho/.test(q.name)) ?? T.g.garage.list.find((q) => q.kind === 'barco');
      v.tranca = null;
      const A = T.g.city.agua.costa; const i = Math.floor(A.n ? A.n / 2 : 200);
      T.poe(1905, -12, -60, 1.5); T.quadros(5);
      v.place(T.g.player.position.clone().set(1925, -14.59, -60), 1.6);
      v.enter(); T.quadros(30);
      const a = v.acoesDirigindo('Sair').map((q) => q.label);
      v.acoesDirigindo('Sair')[1].run(); T.quadros(20);
      return { nome: v.name, a, l: P.l?.agua, longe: P.l?.longe, aviso: T.aviso() };
    });
    diz('do barco parado dá para pescar no mar', r.l === 'mar' && r.a[1] === 'Pescar daqui', JSON.stringify(r));
    await E(() => { JOGA(); ATE('espera'); T.quadros(20); });
    await tela('p-barco-espera');
    const g = await E(() => { const p = P.sorteia; for (let i = 0; i < 200; i++) { P.peixe = p.call(P); if (P.peixe.p?.id === 'agulhao') break; } ATE('fisga'); APERTA(); const n = BRIGA(); T.quadros(60); return { seg: n / 60, fase: P.fase, i: P.isopor[0] }; });
    await tela('p-barco-pega');
    diz('pega o agulhão no sol a pino', g.fase === 'pega' && g.i[0] === 'agulhao', JSON.stringify(g));
    const s = await E(() => { P.para(); T.quadros(10); const v = T.g.garage.driving; const a = !!v && T.g.player.anchor === v.anchor; v.leave(); T.quadros(5); return { a, saiu: !T.g.garage.driving }; });
    diz('parar volta ao leme e ainda dá para sair do barco', s.a && s.saiu, JSON.stringify(s));
  }

  if (partes.includes('torneio')) {
    const r = await E(() => {
      T.dia(6, 8); // 7 de março de 2004, domingo
      PRONTO(2); T.g.wallet.cents = 5000; CAIS();
      const o = { dia: T.g.clock.weekday, av: P.avisos().map((q) => q.texto), rivais: P.cais.varas.visible };
      o.a = ACAO('Falar'); return o;
    });
    diz('domingo de manhã tem campeonato', r.dia === 0 && r.av.length === 1 && r.rivais, JSON.stringify(r));
    await escolhe('Entrar no campeonato');
    const t = await E(() => { const m = []; for (let i = 0; i < 5 && P.torneio; i++) { ATE('mira'); m.push(PEGA()); } const kg = P.torneio?.kg; T.quadros(5); APERTA(); for (let i = 0; i < 400 && P.l; i++) T.quadros(1); T.quadros(2); return { m, kg, txt: document.querySelector('.panel:not(.hidden)')?.textContent, l: !!P.l, dia: P.torneioDia, d: T.g.wallet.cents }; });
    await tela('p-ranking');
    diz('cinco arremessos e sai o resultado', t.m.length === 5 && !t.l && /1º/.test(t.txt ?? '') && /5º/.test(t.txt), JSON.stringify(t));
    const g = await E(() => {
      document.querySelector('.panel:not(.hidden) .panel-close')?.click(); T.quadros(2);
      P.torneio = { n: 5, kg: 80 }; const d = T.g.wallet.cents; P.fimDoTorneio(); document.querySelector('.panel:not(.hidden) .panel-close')?.click();
      const o = { ganho: T.g.wallet.cents - d, v: P.vitorias, t: [...T.g.trofeus.ganhos], de: P.domingo }; return o;
    });
    diz('campeão leva R$ 150 e o troféu, uma vez por domingo', g.ganho === 15000 && g.t[0][0] === 'pesca' && g.de === 'feito', JSON.stringify(g));
    const c = await E(() => { T.g.trofeus.ganha('pelada'); T.poe(-9.2, 0.6, 16.5, 0); T.quadros(30); const q = T.g.trofeus.item.pos; return [T.g.trofeus.raiz.children.length, q.x, q.y, q.z]; });
    diz('o troféu aparece na prateleira de casa', c[0] === 1 && c[2] > 0, JSON.stringify(c));
  }

  if (partes.includes('salva')) {
    const s = await E(() => {
      P.vara = 2; P.isopor = [['robalo', 3.2]]; P.recordes.robalo = { kg: 3.2, n: 4 }; T.g.wallet.addItem('peixe'); T.g.trofeus.ganha('pesca');
      const [a, b] = JSON.parse(JSON.stringify([P.guarda(), T.g.trofeus.guarda()]));
      P.volta({}); T.g.trofeus.volta({}); const vazio = [P.vara, P.isopor.length, Object.keys(P.recordes).length, T.g.trofeus.ganhos.size];
      P.volta(a); T.g.trofeus.volta(b); T.quadros(3);
      return { vazio, vara: P.vara, i: P.isopor, r: P.recordes.robalo, t: T.g.trofeus.ganhos.get('pesca') };
    });
    diz('jogo salvo velho abre, e o novo volta igual', !s.vazio.some(Boolean) && s.vara === 2 && s.i[0]?.[1] === 3.2 && s.r.n === 4 && s.t >= 1, JSON.stringify(s));
  }

  diz('sem erros na página', !erros.length, erros.slice(0, 3).join(' | '));
  console.log(ruins ? `${ruins} coisa(s) ruim(ns)` : 'tudo certo');
  await browser.close();
  process.exit(ruins ? 1 : 0);
})();
