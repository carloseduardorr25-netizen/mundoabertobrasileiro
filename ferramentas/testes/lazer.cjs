// Lazer de dia: as duas barracas da praia, a Lagoa da Floresta e o campeonato de pelada.
//   uso: node lazer.cjs [parte,parte]   URL_JOGO=http://localhost:4173/?sem-abertura     partes: barracas lagoa copa jogo salva     FOTOS=pasta grava as fotos
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const partes = (process.argv[2] ?? 'barracas,lagoa,copa,jogo,salva').split(',');
(async () => {
  // o mesmo jeito de abrir o jogo do teste das casas
  const fonte = fs.readFileSync(path.join(__dirname, 'imoveis.cjs'), 'utf8');
  const Async = Object.getPrototypeOf(async function () {}).constructor;
  const abre = new Async('chromium', 'FOTOS', 'CELULAR', 'ESCALA', 'process', `${fonte.slice(fonte.indexOf('  const browser = await'), fonte.indexOf('  const E = '))}\nreturn { browser, page, erros };`);
  const { browser, page, erros } = await abre(chromium, process.env.FOTOS, process.env.CELULAR, process.env.ESCALA, process);
  const E = (fn, a) => page.evaluate(fn, a);
  let ruins = 0;
  const diz = (nome, ok, extra = '') => (ok || ruins++, console.log(`${ok ? 'ok  ' : 'RUIM'} ${nome}${extra !== '' ? ` [${typeof extra === 'string' ? extra : JSON.stringify(extra)}]` : ''}`));
  const escolhe = (t) => E((t) => { const l = [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].find((q) => q.textContent.includes(t)); l?.querySelector('button').click(); T.quadros(2); return !!l; }, t);
  const painel = () => E(() => document.querySelector('.panel:not(.hidden)')?.textContent ?? '');
  const fechaPainel = () => E(() => { document.querySelector('.panel:not(.hidden) .panel-close')?.click(); T.quadros(2); });
  const tela = async (nome) => { if (process.env.FOTOS) { await E(() => T.quadro(null)); await page.screenshot({ path: path.join(process.env.FOTOS, `${nome}.png`) }); } };
  const ainda = async (ms) => { await page.waitForTimeout(ms); await E(() => T.quadros(20)); };
  await E(() => {
    T.dia(3, 10);
    T.g.needs.enche();
    window.L = T.g.lazer;
    /** Vai até a coisa (a mais perto de `p`, se pedir) e faz. */
    window.USA = (nome, rot, p) => {
      const l = T.g.ix.list.filter((q) => q.name === nome && q.pos.y > -400);
      const it = p ? l.reduce((a, b) => (a.pos.distanceTo(p) < b.pos.distanceTo(p) ? a : b)) : l[0];
      if (!it) return `não achei ${nome}`;
      T.poe(it.pos.x, it.pos.y - 1, it.pos.z, 0);
      T.quadros(70);
      const a = it.actions();
      const q = a.find((x) => x.label.startsWith(rot));
      if (rot) q?.run();
      T.quadros(2);
      return q ? q.label : `nada (${a.map((x) => x.label)})`;
    };
    window.PE = () => { const p = T.g.player.feet(); return { a: !!T.g.player.anchor, alto: +(p.y - T.g.cityData.heightAt(p.x, p.z)).toFixed(2), fundo: +((T.g.cityData.waterLevelAt(p.x, p.z) ?? -99) - T.g.cityData.heightAt(p.x, p.z)).toFixed(2) }; };
  });

  if (partes.includes('barracas')) {
    for (const i of [0, 1]) {
      const n = await E((i) => { const b = L.barracas.lista[i]; const p = b.t.em(0, 0, 12); T.poe(p.x, p.y + 0.1, p.z, 0); T.quadros(60); return { nome: b.l.nome, d: T.g.cityData.heightAt(p.x, p.z) - b.y }; }, i);
      const a = await E((i) => USA(L.barracas.lista[i].j.dono, 'Pedir'), i);
      const txt = await painel();
      diz(`${n.nome}: o dono mostra o cardápio`, a === 'Pedir' && txt.includes('Peixe frito') && Math.abs(n.d) < 0.4, a);
      await fechaPainel();
      const m = await E((i) => {
        const b = L.barracas.lista[i];
        const perto = b.casa.cadeiras[1].pos;
        const r = USA('Cadeira da barraca', 'Sentar', perto);
        T.quadros(40);
        const s = T.g.player.anchor?.kind;
        T.g.player.standUp();
        T.quadros(30);
        return { r, s, cad: b.casa.cadeiras.length, garcom: b.garcom.aqui, pe: PE() };
      }, i);
      diz('senta na mesa e levanta no tablado', m.r.startsWith('Sentar') && m.s === 'sit' && !m.pe.a && m.pe.alto > 0 && m.pe.alto < 0.5 && m.cad >= 24 && m.garcom, m);
      const c = await E((i) => { T.g.needs.calor = 80; T.g.needs.higiene = 40; const r = USA('Chuveirão', 'Tomar', L.barracas.lista[i].t.em(14, 1, 2)); T.quadros(60 * 14); const q = { r, calor: T.g.needs.calor, hig: T.g.needs.higiene, a: !!T.g.player.anchor }; T.g.player.anchor && T.g.player.standUp(); return q; }, i);
      diz('chuveirada refresca e tira o sal', c.calor < 50 && c.hig > 60 && !c.a, c);
    }
    const r = await E(() => { const q = USA('Rede da barraca', 'Deitar'); T.quadros(40); const s = T.g.player.anchor?.kind; const l = T.g.ix.list.find((i) => i.pos === T.g.player.anchor?.pos)?.actions().map((a) => a.label); T.g.player.standUp(); T.quadros(20); return { q, s, l, pe: PE() }; });
    diz('deita na rede da Caju de Ouro', r.s === 'lie' && r.l.includes('Cochilar na sombra') && !r.pe.a, r);
    const f = await E(() => { const b = L.barracas.lista[0]; const v = []; for (const [d, h] of [[3, 15], [4, 20], [6, 15], [6, 9]]) { T.dia(d, h); T.quadros(4); v.push(b.trio); } T.dia(6, 15); const q = USA('Forró do trio', 'Dançar'); T.quadros(60 * 12); return { v, q, a: !!T.g.player.anchor }; });
    diz('o trio toca sexta de noite e no fim de semana, e dá para dançar', JSON.stringify(f.v) === '[false,true,true,false]' && f.q.startsWith('Dançar') && !f.a, f);
    const t = await E(() => { T.g.wallet.cents = 1000; const q = USA('Toboágua', 'Descer'); const c = T.g.wallet.cents; const m = L.barracas.ativo; let n = 0; while (L.barracas.ativo && n++ < 900) T.quadros(1); T.quadros(30); return { q, c, m, seg: n / 60, pe: PE() }; });
    diz('o toboágua custa R$ 2,00 e termina em pé na areia', t.c === 800 && t.m && t.seg < 12 && !t.pe.a && Math.abs(t.pe.alto) < 0.25, t);
    const e = await E(() => { const q = USA('Espreguiçadeira', 'Deitar'); T.quadros(20); const s = T.g.player.anchor?.kind; T.g.player.standUp(); return { q, s }; });
    diz('deita na espreguiçadeira da Onda Boa', e.s === 'lie', e);
  }

  if (partes.includes('lagoa')) {
    const n = await E(() => { const d = T.g.cityData; const w = d.waters.find((q) => q.nome === 'Lagoa da Floresta'); let fundo = 0; for (let x = 920; x < 1000; x += 2) for (let z = 845; z < 900; z += 2) { const l = d.waterLevelAt(x, z); if (l !== null) fundo = Math.max(fundo, l - d.heightAt(x, z)); } return { tem: !!w, fundo }; });
    diz('a lagoa existe e dá pé em toda ela', n.tem && n.fundo > 0.8 && n.fundo < 1.2, n);
    const j = await E(() => { USA('Seu Biu da Lagoa', 'x'); return USA('Seu Biu da Lagoa', 'Comprar'); });
    diz('o Seu Biu da Lagoa vende carne', j === 'Comprar' && (await painel()).includes('Linguiça'), j);
    await fechaPainel();
    const s = await E(() => { const c = T.g.wallet; for (const q of ['carne', 'linguica']) c.count(q) && c.removeItem(q, c.count(q)); USA('Churrasqueira', 'Fazer', L.lagoa.t.pos); return { t: L.lagoa.turma.length, av: T.aviso?.() }; });
    diz('sem carne não tem churrasco', s.t === 0, s);
    await E(() => { for (const id of ['cadim', 'catraca']) T.g.amizade.lacos[id].conhece = true; T.g.wallet.addItem('linguica'); window.ANTES = T.g.amizade.lacos.socorro.v + T.g.amizade.lacos.ze.v + T.g.amizade.lacos.cadim.v + T.g.amizade.lacos.catraca.v; T.g.needs.fome = 30; USA('Churrasqueira', 'Fazer', L.lagoa.t.pos); });
    await ainda(2700);
    const c = await E(() => { const v = T.g.amizade.lacos; return { t: L.lagoa.turma, fome: T.g.needs.fome, lin: T.g.wallet.count('linguica'), mais: v.socorro.v + v.ze.v + v.cadim.v + v.catraca.v - ANTES }; });
    diz('os amigos vêm para o churrasco e ficam mais amigos', c.t.length === 4 && c.fome > 60 && c.lin === 0 && c.mais === 16, c);
    await tela('l-churrasco');
    const p = await E(() => { const q = USA('Paredão Treme Mato', 'Ligar'); const a = L.lagoa.toca; USA('Paredão Treme Mato', 'Trocar'); const b = L.lagoa.toca; const d = USA('Paredão Treme Mato', 'Dançar'); T.quadros(60 * 12); return { q, a, b, d, anc: !!T.g.player.anchor }; });
    diz('liga o paredão, troca a música e dança', p.a === 0 && p.b === 1 && p.d === 'Dançar' && !p.anc, p);
    const v = await E(() => { T.g.clock.advance(200); T.quadros(5); return L.lagoa.turma.length; });
    diz('depois a turma vai embora', v === 0);
    for (const [nome, rot] of [['Trampolim', 'Pular'], ['Balanço de corda', 'Balan'], ['Pneu de boiar', 'Boiar']]) {
      const q = await E(([nome, rot]) => { T.g.needs.calor = 80; const r = USA(nome, rot); const a = !!T.g.player.anchor; T.quadros(60 * 26); return { r, a, pe: PE(), calor: T.g.needs.calor }; }, [nome, rot]);
      diz(`${nome}: brinca e sai em pé na água rasa`, q.a && !q.pe.a && Math.abs(q.pe.alto) < 0.3 && q.pe.fundo > 0.4 && q.calor < 60, q);
    }
    const o = await E(() => { const p = L.lagoa.t.em(0, 0, -50); T.poe(p.x, p.y, p.z, 0); L.lagoa.toca = 0; const q = L.lagoa.t.em(0, 0, -150); T.poe(q.x, T.g.cityData.heightAt(q.x, q.z), q.z, 0); T.quadros(5); return L.lagoa.toca; });
    diz('indo embora o paredão desliga', o === null);
  }

  if (partes.includes('copa')) {
    const u = await E(() => { T.dia(3, 16); return USA('Seu Bené do Apito', 'Jogar um amistoso'); });
    diz('dia de semana tem amistoso', u === 'Jogar um amistoso' && (await painel()).includes('Real Calçada'), u);
    await fechaPainel();
    const a = await E(() => { T.dia(5, 10); window.P = L.pelada; return USA('Seu Bené do Apito', 'Campeonato'); });
    const txt = await painel();
    diz('sábado tem campeonato com quatro times', a === 'Campeonato de pelada' && ['Unidos do Beco', 'Poeira Futebol Clube', 'Real Calçada', 'Chinelada Esporte'].every((q) => txt.includes(q)), a);
    await tela('c-times');
    await escolhe('Unidos do Beco');
    diz('o quadro mostra a semifinal', (await painel()).includes('SEMIFINAL'));
    await escolhe('Jogar a semifinal');
    diz('antes de tudo vem a explicação', /CHUTE.*PASSE.*TOMAR/s.test(await painel()));
    await tela('c-explica');
    await escolhe('Entendi');
    await E(() => T.quadros(90));
    const g = await E(() => ({ at: L.ativo, n: P.jogo.gente.length, corpos: P.corpos.length, aberta: P.tela.aberta, racha: T.g.moradores.racha.campo?.nome ?? null, c: T.g.renderer.info.render.calls }));
    await tela('c-jogo');
    diz('cinco contra cinco em campo, e o racha sai', g.at && g.n === 10 && g.corpos === 9 && g.aberta && g.racha !== 'Campinho da Vila', g);
    const alto = await E(() => { let m = 0; for (const { m: q } of P.corpos) for (const n of [0, 1, 2]) { q.detalhe(n); q.mesh.updateMatrixWorld(true); const g = q.mesh.geometry.attributes.position; const v = q.mesh.position.clone(); for (let i = 0; i < g.count; i++) { q.mesh.applyBoneTransform(i, v.fromBufferAttribute(g, i)); m = Math.max(m, v.y); } } return m; });
    diz('de perto e de longe, ninguém estica', alto < 2.3, alto.toFixed(2));
    // empate no fim: gol de ouro
    const o = await E(() => { P.jogo.gols = [1, 1]; P.jogo.resta = 0.01; T.quadros(30); return { ouro: P.jogo.ouro, fim: !!P.jogo.fim }; });
    diz('empatou: gol de ouro', o.ouro && !o.fim, o);
    const s = await E(() => { P.jogo.gols = [2, 1]; T.quadros(200); return { at: L.ativo, fase: P.copa.fase, a: !!T.g.player.anchor, fov: T.g.camera?.fov }; });
    diz('ganhou a semi: está na final', !s.at && s.fase === 'final' && !s.a, s);
    await E(() => USA('Seu Bené do Apito', 'Campeonato'));
    diz('a final fica esperando', (await painel()).includes('GRANDE FINAL'));
    await escolhe('Jogar a final');
    const d = await E(() => { window.CENTS = T.g.wallet.cents; T.quadros(60); P.jogo.gols = [5, 2]; P.jogo.para = 0.1; T.quadros(150); return { festa: P.festaT, taca: P.taca.visible }; });
    await tela('c-taca');
    diz('campeão: levanta a taça', d.festa > 0 && d.taca, d);
    const e = await E(() => { T.quadros(60 * 9); return { at: L.ativo, t: P.titulos, tr: T.g.trofeus.ganhos.get('pelada'), d: T.g.wallet.cents - CENTS, fase: P.copa.fase, roupa: T.g.player.look.outfit?.name }; });
    diz('ganha R$ 60 e a taça, com a roupa de volta', !e.at && e.t === 1 && e.tr === 1 && e.d === 6000 && e.fase === 'campeao' && e.roupa !== 'pelada', e);
    const r = await E(() => { USA('Seu Bené do Apito', 'Campeonato'); return !document.querySelector('.panel:not(.hidden)'); });
    diz('só um campeonato por dia', r);
    const w = await E(() => { T.dia(6, 10); T.g.needs.enche(); USA('Seu Bené do Apito', 'Campeonato'); return P.hoje(); });
    await tela('c-domingo');
    diz('no outro dia abre de novo', w === null && (await painel()).includes('Unidos do Beco'));
    await escolhe('Chinelada');
    await escolhe('Jogar a semifinal');
    const q = await E(() => { T.quadros(60); P.larga(false); T.quadros(5); return { at: L.ativo, f: P.copa.fase, pl: P.copa.placar }; });
    diz('sair no meio é W.O.', !q.at && q.f === 'fora' && q.pl.startsWith('W.O.'), q);
  }

  if (partes.includes('jogo')) {
    // alguém que joga direitinho, sem mágica: corre, passa às vezes e chuta
    const r = await E(() => {
      T.dia(6, 10);
      const P = L.pelada;
      const jogos = [];
      const ini = performance.now();
      P.viu = true;
      for (const nivel of [1, 2, 2, 3, 3, 4, 5]) {
        if (performance.now() - ini > 55000) break;
        T.poe(-69.5, 0.1, 54.5, 0);
        P.entra('amistoso', 'beco', 'poeira', nivel);
        const j = P.jogo;
        let q = { x: 0, y: 0 };
        let seg = 0;
        P.move = () => q;
        let max = 0, fora = 0, n = 0;
        for (; n < 60 * 150 && !j.fim; n++) {
          const { eu, b } = j;
          const meu = j.dono === eu;
          const alvo = meu ? [17, eu.w * 0.5] : j.dono?.lado === 0 ? [b.u + 4, b.w > 0 ? -5 : 5] : [b.u, b.w];
          const d = Math.hypot(alvo[0] - eu.u, alvo[1] - eu.w) || 1;
          q = { x: (alvo[0] - eu.u) / d, y: -(alvo[1] - eu.w) / d };
          if (meu && seg <= 0 && Math.hypot(17.7 - eu.u, eu.w) < 9 && n % 20 === 0) (j.c.tela.toca('a', true), (seg = 26));
          else if (!meu && j.dono?.lado === 1 && eu.longe(b) < 1.1 && n % 15 === 0) (j.c.tela.toca('a', true), (seg = 2));
          else if (meu && seg <= 0 && n % 170 === 0) (j.c.tela.toca('b', true), j.c.tela.toca('b', false));
          if (seg > 0 && --seg <= 0) j.c.tela.toca('a', false);
          if (seg > 0 && meu) q = { x: 1, y: eu.w > 0 ? 1 : -1 };
          j.roda(1 / 60);
          max = Math.max(max, Math.abs(b.u));
          if (Math.abs(b.w) > 12.6 || Math.abs(b.u) > 19.5 || !isFinite(b.u)) fora++;
        }
        jogos.push({ nivel, gols: j.gols.join('x'), meus: j.meus, seg: Math.round(n / 60), fora });
        P.larga(true);
        T.quadros(3);
      }
      P.move = () => ({ x: 0, y: 0 });
      return jogos;
    });
    for (const q of r) console.log('   ', JSON.stringify(q));
    diz('as partidas acabam, têm gol e a bola não some', r.length >= 4 && r.every((q) => q.fora === 0 && q.seg <= 145) && r.reduce((a, q) => a + Number(q.gols[0]) + Number(q.gols[2]), 0) >= r.length, r.length);
  }

  if (partes.includes('salva')) {
    const r = await E(() => {
      const P = L.pelada;
      T.dia(6, 10);
      P.titulos = 2;
      P.viu = true;
      P.copa = { dia: T.g.clock.day, meu: 'beco', semi: 'poeira', final: 'calcada', outro: '2 × 1|Chinelada', fase: 'final', placar: '3 × 1|' };
      const s = JSON.parse(JSON.stringify(L.guarda()));
      L.volta({});
      const z = { t: P.titulos, c: P.copa };
      L.volta(s);
      const ok = { t: P.titulos, c: P.copa?.fase };
      L.volta({ pelada: { titulos: 'x', copa: { dia: 3, meu: 'nada' } }, lagoa: 7 });
      const ruim = { t: P.titulos, c: P.copa };
      L.volta(s);
      return { z, ok, ruim, pag: P.pagina().linhas.map((l) => l.titulo) };
    });
    diz('guarda e volta, aguenta jogo salvo antigo ou estragado', r.z.t === 0 && !r.z.c && r.ok.t === 2 && r.ok.c === 'final' && r.ruim.t === 0 && !r.ruim.c, r);
    diz('o caderninho mostra os quatro lugares', r.pag.length === 4, r.pag);
  }

  diz('sem erro na página', !erros.length, erros.slice(0, 3).join(' | '));
  console.log(ruins ? `${ruins} RUIM` : 'tudo certo');
  await browser.close();
  process.exit(ruins ? 1 : 0);
})();
