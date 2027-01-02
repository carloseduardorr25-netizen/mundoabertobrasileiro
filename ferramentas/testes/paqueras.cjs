// Jade (barraca Caju de Ouro), Renata (Academia Ferro Bruto) e Yara (racha): conversas, gostos, encontros, ciúme, telefone e jogo salvo.
// uso: node paqueras.cjs [conversa | jeito | encontros | ciume | salva | yara | yara-encontros | helena | helena-encontros]   (sem nada, tudo)
// FOTOS=pasta guarda fotos; CELULAR=1 usa a tela do celular deitado; ESCALA=2 para fotos nítidas
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  if (typeof mais === 'object') mais = JSON.stringify(mais);
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const so = process.argv[2]?.split(',');
(async () => {
  // (o começo é o mesmo do teste da amizade: navegador, relógio de mentira e o ajudante T)
  const src = fs.readFileSync(path.join(__dirname, 'amizade.cjs'), 'utf8');
  const ini = src.slice(src.indexOf('  const browser = await'), src.indexOf('  const PARTES = {'));
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const { FOTOS, CELULAR, ESCALA } = process.env;
  const { browser, E, foto, escolhe, opcoes, fecha, page, erros } = await new AF('chromium', 'FOTOS', 'CELULAR', 'ESCALA', 'process', `${ini}\nreturn { browser, E, foto, escolhe, opcoes, fecha, page, erros };`)(chromium, FOTOS, CELULAR, ESCALA, process);
  await E(() => {
    const g = T.g;
    g.recados.update = () => undefined;
    g.wallet.cents = 90000;
    T.dia(3, 10);
    T.h = g.escola.historia;
    T.p = g.paqueras;
    T.noBar = () => { const q = g.lazer.barracas.lista[0].t.em(3.4, 0.12, 4.4); T.poe(q.x, q.y, q.z, 0); T.quadros(40); };
    T.noCampo = () => { const q = g.policial.chaoDaHelena.meio; T.poe(q.x, q.y, q.z + 1, Math.PI); T.quadros(40); };
    T.noRacha = () => { const q = g.noite.racha.chaoDaYara.meio; T.poe(q.x, q.y, q.z + 0.3, Math.PI); T.quadros(40); };
    T.naSala = () => { const s = g.servicos.lista.find((q) => q.id === 155); if (!g.servicos.interiores.dentro) g.servicos.interiores.poe(s, s.portas[0]); T.quadros(40); const q = T.p.sala.em(1.7, 0, -1.7); g.player.teleport(new T.V(q.x, q.y + 0.95, q.z)); T.quadros(20); };
    T.sai = () => { if (g.servicos.interiores.dentro) g.servicos.interiores.larga(); T.quadros(5); };
  });
  const naCena = () => E(() => !!T.h.cena);
  /** Passa a cena respondendo sempre a opção `k`. */
  const cena = async (k = 0) => {
    const abriu = await naCena();
    const passo = 24;
    for (let i = 0; i < passo && (await naCena()); i++) {
      await page.waitForTimeout(160);
      await E((k) => { const t = document.querySelector('.conversa:not(.hidden)'); const o = t?.querySelectorAll('.cv-opcoes button'); (o?.length ? o[Math.min(k, o.length - 1)] : t?.querySelector('.cv-pular'))?.click(); T.quadros(10); }, k);
    }
    return abriu && !(await naCena());
  };
  const lousa = async () => { for (let i = 0; i < 6 && (await E(() => T.g.escola.lousa.aberta)); i++) await E(() => { [...document.querySelectorAll('button')].filter((q) => q.offsetParent && /^Entendi/.test(q.textContent)).at(-1)?.click(); T.quadros(3); }); };
  const pronta = (...ids) => E((ids) => { for (const id of ids) { T.p.papo[id] = 3; Object.assign(T.h.lacos[id], { estado: 'amiga', v: 50 }); } T.p.viu = true; }, ids);
  const fala = (id) => E((id) => { const n = { jade: 'Jade', renata: 'Renata', yara: 'Yara, a dona do racha', helena: 'Helena' }[id]; const l = T.de(n).map((q) => q.label); T.de(n).at(-1)?.run(); T.quadros(3); return l; }, id);

  const PARTES = {
    async conversa() {
      await E(() => T.noBar());
      const l = await fala('jade');
      const expl = await E(() => T.g.escola.lousa.aberta);
      confere('Jade atende e conversa; a primeira vez explica', l.length === 2 && expl, l);
      await foto('explicacao');
      await lousa();
      confere('primeira conversa', await cena(), await E(() => T.p.papo));
      await fala('jade');
      const o = await opcoes();
      confere('uma por dia, e a gorjeta já aparece', o.some((q) => q.includes('gorjeta')) && (await E(() => T.p.papo.jade)) === 1, o);
      await fecha();
      for (const d of [4, 5]) { await E((d) => { T.dia(d, 10); T.quadros(5); }, d); await fala('jade'); await escolhe('Conversar'); await cena(); }
      const r = await E(() => [T.p.papo.jade, T.h.lacos.jade.estado, T.h.podeLigar('jade'), T.g.amizade.contatos().map((q) => q.nome), T.g.escola.matriculado]);
      confere('três conversas: amiga, com telefone, sem precisar da escola', r[0] === 3 && r[1] === 'amiga' && r[2] && r[3].includes('Jade') && !r[4], r);
      await fala('jade');
      const m = await opcoes();
      confere('menu: convite da história, outro passeio, gorjeta e presente', ['Convidar', 'Outro passeio', 'gorjeta', 'presente'].every((q) => m.some((k) => k.includes(q))), m);
      await foto('menu-da-jade');
      await escolhe('Convidar');
      const c = await E(() => [T.g.amizade.marcado('jade')?.lugar, T.g.amizade.avisos(), T.g.amizade.linhas()[0].titulo]);
      confere('convite vai para o mapa e o caderninho', c[0] === 'praia' && c[2].includes('Jade'), c);
      await E(() => { T.dia(5, 16.6); T.quadros(5); });
      confere('perto da hora ela já saiu do serviço', await E(() => !T.p.aqui('jade') && !T.de('Jade').length));
      await E(() => { T.dia(6, 9); T.quadros(30); T.naSala(); });
      await fala('renata');
      confere('Renata conversa na academia', await cena(), await E(() => T.p.papo));
      confere('fora do horário ela não está', await E(() => { T.dia(6, 13); T.quadros(3); return !T.p.aqui('renata'); }));
      const pg = await E(() => T.p.linhas().map((q) => `${q.titulo}: ${q.detalhe}`));
      confere('caderninho conta as quatro', pg.length === 4 && pg[1].includes('1 de 3'), pg);
    },
    async jeito() {
      await pronta('jade', 'renata');
      await E(() => { T.dia(3, 10); T.noBar(); });
      await fala('jade'); await escolhe('gorjeta'); await escolhe('5,00');
      const a = await E(() => [T.p.cofre, T.h.lacos.jade.v, T.g.wallet.cents]);
      confere('gorjeta no caju', a[0] === 500 && a[1] === 55 && a[2] === 89500, a);
      await fala('jade');
      confere('só uma por dia', !(await opcoes()).some((q) => q.includes('gorjeta')));
      await escolhe('presente'); await foto('presentes');
      const g1 = await E(() => [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].map((q) => q.textContent));
      await escolhe('peixe frito');
      await E(() => { T.dia(4, 10); });
      await fala('jade'); await escolhe('presente');
      const g2 = await E(() => [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].map((q) => q.textContent));
      confere('presente: descobre o que ela gosta', g1.length === 4 && g1.every((q) => q.includes('Será')) && g2.some((q) => q.includes('peixe') && q.includes('não liga')), g2);
      await escolhe('mapa');
      confere('o presente certo vale mais', (await E(() => T.h.lacos.jade.v)) === 68, await E(() => T.aviso()));
      await E(() => { T.dia(5, 9); T.naSala(); });
      await fala('renata');
      const o = await opcoes();
      await escolhe('Aposta');
      const r = await E(() => { const v = T.h.lacos.renata.v; const q = T.p.aposta.aparelho; T.p.treinou(q, 0.3); const perdeu = T.h.lacos.renata.v === v && !T.p.aposta.feita; T.p.treinou(q, 0.9); return [q, perdeu, T.h.lacos.renata.v - v, T.p.ganhas, T.p.aposta.feita]; });
      confere('aposta do dia da Renata', o.some((q) => q.startsWith('Aposta')) && r[1] && r[2] === 7 && r[4], r);
      await E(() => T.sai());
    },
    async encontros() {
      await pronta('jade', 'renata');
      let dia = 3;
      for (const [id, l, h] of [['jade', 'praia', 17], ['renata', 'campinho', 16.5], ['jade', 'mirante', 17.5], ['renata', 'cachoeira', 15], ['jade', 'terminal', 16], ['renata', 'chegada', 16]]) {
        dia++;
        const r = await E(([id, l, dia, h]) => {
          const g = T.g;
          T.dia(dia, 12);
          // (marca pelo telefone, como quem joga)
          const lugares = g.amizade.lugares(id);
          g.amizade.marca(id, l);
          const c = g.amizade.m.chao(l, id, true).meio;
          T.poe(c.x + 1.5, c.y, c.z + 1.5, 0);
          T.dia(dia, h);
          T.quadros(40);
          g.ix.list.find((q) => (q.actions()[0]?.label || '').startsWith('Encontrar'))?.actions()[0].run();
          T.quadros(20);
          return [lugares[0], T.h.cena?.r.titulo];
        }, [id, l, dia, h]);
        await foto(`encontro-${l}`);
        const ok = await cena();
        const q = await E((id) => { T.quadros(40); const k = T.h.lacos[id]; return [k.enc, k.estado, k.v]; }, id);
        confere(`encontro: ${r[1]}`, r[0] === l && ok && q[0] === (['jade', 'renata'].includes(id) ? (l === 'praia' || l === 'campinho' ? 1 : l === 'mirante' || l === 'cachoeira' ? 2 : 3) : 0) && q[1] === 'namoro', q);
        if (l === 'terminal') confere('Jade viaja e volta dois dias depois', await E((d) => { const foi = T.p.viajando && !T.p.aqui('jade'); T.dia(d + 2, 9.5); T.quadros(5); const voltou = !T.p.viajando; T.p.update(); return foi && voltou && T.p.avisou; }, dia)), (dia += 2);
      }
      const marcas = await E(() => ['jade-caju', 'jade-postal', 'renata-irmao', 'renata-equipe'].map((q) => T.h.tem(q)));
      confere('a história lembra das respostas', marcas.every(Boolean), marcas);
    },
    async ciume() {
      // (os encontros deixam a Jade viajando num dia lá na frente)
      await E(() => T.p.volta({}));
      await pronta('jade', 'renata');
      await E(() => { T.h.lacos.jade.estado = T.h.lacos.renata.estado = T.h.lacos.livia.estado = 'namoro'; T.h.lacos.jade.susp = 65; T.dia(3, 10); T.noBar(); });
      await fala('jade');
      confere('Jade desconfiada pergunta', await naCena(), await E(() => T.h.cena?.r.linhas?.[0]?.[1]));
      await foto('desconfia');
      await cena(0);
      confere('mentir baixa a desconfiança, e ela guarda', await E(() => T.h.lacos.jade.susp === 30 && T.h.lacos.jade.mentiras === 1));
      await E(() => { T.h.lacos.jade.susp = 100; });
      await fala('jade');
      const t = await E(() => [T.h.cena?.r.titulo, T.h.cena?.corpos.length]);
      await E(() => T.quadros(30)); await foto('flagra');
      const ok = await cena(0);
      const r = await E(() => ['jade', 'renata', 'livia'].map((q) => T.h.lacos[q].estado));
      confere('flagrante na barraca: fica uma só', t[0] === 'Flagrante!' && t[1] === 4 && ok && r.filter((q) => q === 'namoro').length === 1 && r.filter((q) => q === 'magoada').length === 2, r);
      const d = await E(() => { const id = T.h.lacos.jade.estado === 'magoada' ? 'jade' : 'renata'; T.dia(6, 10); T.quadros(3); return id; });
      await E((d) => (d === 'jade' ? T.noBar() : T.naSala()), d);
      const l = await fala(d); const c = await cena(0);
      confere('pedir desculpa dias depois', l.at(-1) === 'Pedir desculpa' && c && (await E((d) => T.h.lacos[d].estado, d)) === 'amiga', [d, l]);
      await E(() => T.sai());
    },
    async salva() {
      await pronta('jade');
      const r = await E(() => {
        Object.assign(T.h.lacos.jade, { estado: 'namoro', v: 77, enc: 2 }); T.p.cofre = 700; T.p.volta1 = 9;
        const [a, b, c] = [T.p, T.h, T.g.amizade].map((q) => JSON.parse(JSON.stringify(q.guarda())));
        c.encontros = [{ id: 'jade', lugar: 'terminal', dia: 9, hora: 16, avisou: false }];
        T.p.volta({}); T.h.volta({}); T.g.amizade.volta({});
        const limpo = [T.p.cofre, T.p.papo.jade, T.h.lacos.jade.estado, T.h.lacos.renata.estado];
        T.p.volta(a); T.h.volta(b); T.g.amizade.volta(c);
        return [limpo, T.p.cofre, T.p.papo.jade, T.h.lacos.jade.estado, T.h.lacos.jade.v, T.p.volta1, T.g.amizade.marcado('jade')?.lugar];
      });
      confere('jogo antigo abre, e o novo volta inteiro', r[0].join() === '0,0,nada,nada' && r.slice(1).join() === '700,3,namoro,77,9,terminal', r);
      const velho = await E(() => { const d = JSON.parse(JSON.stringify(T.h.guarda())); delete d.lacos.jade; delete d.lacos.renata; delete d.sabe; d.lacos.livia.estado = 'namoro'; T.h.volta(d); return [T.h.lacos.livia.estado, T.h.lacos.jade.estado, T.h.ficha.amores.length]; });
      confere('namoro da escola continua igual', velho.join() === 'namoro,nada,3', velho);
    },
    async yara() {
      // (dia 4 = sexta; quarta e domingo não tem racha)
      await E(() => { T.dia(4, 21); T.noRacha(); });
      const l = await fala('yara');
      confere('Yara na mesa do racha: correr ou conversar, com explicação', l.join() === 'Correr no racha,Conversar' && (await E(() => T.g.escola.lousa.aberta)), l);
      await foto('yara-explicacao');
      await lousa();
      await E(() => T.quadros(20)); await foto('yara-conversa');
      // conversa 1: mente (última opção)
      confere('primeira conversa, com mentira', (await cena(2)) && (await E(() => T.p.mentira?.oque)) === 'carteira', await E(() => [T.p.mentira, T.h.lacos.yara]));
      const mesmo = await E(() => T.p.papo.yara);
      await E(() => { T.dia(5, 21); T.noRacha(); });
      const v0 = await E(() => T.h.lacos.yara.v);
      await fala('yara');
      const f = await E(() => T.h.cena?.r.linhas?.[0]?.[1] ?? '');
      await E(() => T.quadros(20)); await foto('yara-cobra');
      await cena(0);
      const r = await E(() => [T.p.mentira, T.h.lacos.yara.v, T.p.papo.yara]);
      confere('no outro dia ela descobriu e cobra; assumir vale', f.includes('Perguntei na rua inteira') && r[0] === null && r[1] === v0 + 6 && r[2] === mesmo, [f, r]);
      for (const d of [5, 7]) { await E((d) => { T.dia(d, 21.5); T.noRacha(); }, d); await fala('yara'); await escolhe('Conversar'); await cena(0); }
      confere('três conversas: telefone', await E(() => T.p.papo.yara === 3 && T.h.podeLigar('yara')), await E(() => T.p.papo));
      // a palavra da noite
      await E(() => { T.dia(8, 21); T.noRacha(); });
      await fala('yara');
      const o = await opcoes();
      await foto('yara-menu');
      await escolhe('palavra'); await foto('yara-palavra'); await escolhe('ganho uma corrida');
      const w = await E(() => { const g = T.h.lacos.yara; const v = g.v; const r = T.g.noite.racha; r.aoCorrer(false); const nada = g.v === v && !!T.p.palavra; r.aoCorrer(true); return [nada, g.v - v, T.p.cumpridas, T.p.palavra]; });
      confere('palavra dada: só vale se cumprir', o.some((q) => q.includes('palavra')) && w[0] && w[1] === 8 && w[2] === 1 && w[3] === null, [o, w]);
      await fala('yara');
      confere('uma palavra por noite', !(await opcoes()).some((q) => q.includes('palavra')));
      await fecha();
      const q = await E(() => { T.p.palavra = { noite: 8, qual: 'correr' }; const v = T.h.lacos.yara.v; T.dia(9, 12); T.quadros(5); return [T.h.lacos.yara.v - v, T.p.palavra]; });
      confere('quem não cumpre perde a confiança', q[0] === -9 && !q[1], q);
      confere('de dia, quarta e domingo ela não está', await E(() => { const r = [!T.p.aqui('yara')]; for (const d of [9, 13]) { T.dia(d, 21); T.quadros(5); r.push(!T.p.aqui('yara')); } return r.every(Boolean); }));
      // mentir sobre outra namorada: no dia seguinte, flagrante
      await pronta('jade', 'yara');
      await E(() => { T.h.lacos.jade.estado = T.h.lacos.yara.estado = 'namoro'; T.h.lacos.yara.susp = 65; T.dia(11, 21); T.noRacha(); });
      await fala('yara'); await cena(0);
      const m = await E(() => [T.p.mentira?.oque, T.h.lacos.yara.susp]);
      await E(() => { T.dia(12, 21); T.noRacha(); });
      await fala('yara');
      const t = await E(() => [T.h.cena?.r.titulo, T.h.cena?.corpos.length]);
      await E(() => T.quadros(30)); await foto('yara-flagra');
      const ok = await cena(0);
      const e = await E(() => ['jade', 'yara'].map((q) => T.h.lacos[q].estado));
      confere('mentiu sobre outra: ela confere e dá flagrante', m[0] === 'outra' && t[0] === 'Flagrante!' && ok && e.filter((q) => q === 'namoro').length <= 1 && e.includes('magoada'), [m, t, e]);
      const s = await E(() => { T.p.mentiu('pai'); T.p.palavra = { noite: 12, qual: 'correr' }; const d = JSON.parse(JSON.stringify(T.p.guarda())); T.p.volta({ papo: { jade: 2 } }); const l = [T.p.papo.yara, T.p.mentira, T.p.palavra, T.p.cumpridas]; T.p.volta(d); return [l, T.p.papo.yara, T.p.mentira.oque, T.p.palavra.qual, T.p.cumpridas]; });
      confere('salva mentira e palavra; jogo antigo abre', JSON.stringify(s[0]) === '[0,null,null,0]' && s.slice(1).join() === '3,pai,correr,1', s);
    },
    async 'yara-encontros'() {
      await pronta('yara');
      let dia = 3;
      for (const [l, h] of [['oficina', 16], ['silos', 16.5], ['mirante', 17.5]]) {
        dia++;
        const r = await E(([l, dia, h]) => {
          const g = T.g;
          T.dia(dia, 12);
          const lugares = g.amizade.lugares('yara');
          g.amizade.marca('yara', l);
          const c = g.amizade.m.chao(l, 'yara', true).meio;
          T.poe(c.x + 1.5, c.y, c.z + 1.5, 0);
          T.dia(dia, h);
          T.quadros(40);
          g.ix.list.find((q) => (q.actions()[0]?.label || '').startsWith('Encontrar'))?.actions()[0].run();
          T.quadros(20);
          return [lugares[0], T.h.cena?.r.titulo];
        }, [l, dia, h]);
        await foto(`yara-${l}`);
        const ok = await cena(l === 'silos' ? 1 : 0);
        const q = await E(() => { T.quadros(40); const k = T.h.lacos.yara; return [k.enc, k.estado, k.v, T.g.noite.racha.chance]; });
        confere(`encontro: ${r[1]}`, r[0] === l && ok && q[0] === dia - 3 && q[1] === 'namoro' && q[3] === (q[0] === 3 ? 0.08 : 0.24), q);
      }
      confere('a história lembra das respostas', await E(() => ['yara-davi', 'yara-pista', 'yara-caminhao'].every((q) => T.h.tem(q))));
    },
  };
  // (a Helena: só existe para quem se inscreveu; vira dupla; rompe com quem vai para o crime)
  PARTES.helena = async () => {
    await E(() => { T.dia(3, 10); T.noCampo(); });
    confere('sem inscrição, ela não conversa', await E(() => !T.p.aqui('helena') && !T.de('Helena').length));
    await E(() => { T.g.policial.fase = 'inscrito'; T.p.viu = true; T.quadros(30); });
    await foto('helena-campo');
    for (const d of [3, 4, 5]) {
      await E((d) => { T.dia(d, 10); T.noCampo(); }, d);
      await fala('helena');
      if (d > 3) await escolhe('Conversar');
      if (d === 3) { await E(() => T.quadros(20)); await foto('helena-conversa'); }
      await cena(0);
    }
    confere('três conversas: telefone', await E(() => T.p.papo.helena === 3 && T.h.podeLigar('helena')), await E(() => [T.p.papo, T.h.lacos.helena]));
    confere('de noite ela não está', await E(() => { T.dia(5, 21); return !T.p.aqui('helena'); }));
    // dupla na viatura
    await E(() => { T.dia(6, 10); T.g.policial.fase = 'soldado'; T.g.policial.xp = 80; T.noCampo(); });
    await fala('helena');
    const o = await opcoes();
    await foto('helena-menu');
    await escolhe('Fazer dupla');
    await fecha();
    const q = await E(() => { const p = T.g.policial; const n = p.patrulha.quem(); const v = T.h.lacos.helena.v; p.aoServir(true); return [T.p.dupla, n.nome, n.look.outfit.name, T.h.lacos.helena.v - v, T.p.juntas]; });
    confere('dupla: ela vai na viatura, de farda, e cada serviço aproxima', o.some((x) => x.includes('dupla')) && q.join() === 'true,Helena,Farda da polícia,7,1', [o, q]);
    await E(() => { const p = T.g.policial; p.plantao.limpa(); T.dia(6, 10); T.poe(690, T.g.city.data.heightAt(690, 245), 245, 0); p.plantao.comeca('viatura'); p.plantao.espera = 99; T.quadros(40); });
    confere('parceira de verdade na viatura', await E(() => !!T.g.policial.patrulha.parceiro), await E(() => T.g.policial.patrulha.parceiro?.nome));
    confere('não está no campo enquanto trabalha com você', await E(() => !T.p.aqui('helena')));
    await E(() => { const p = T.g.policial; p.plantao.limpa(); p.patrulha.blitz.quer = 'certo'; p.plantao.comeca('blitz'); T.quadros(40); const m = p.patrulha.parceiro; const o = { x: m.q.x, z: m.q.pos.z }; const r = p.patrulha.blitz.lugar.rumo + Math.PI; T.poe(o.x + Math.sin(r) * 2, T.g.city.data.pisoEm(o.x, o.z), o.z + Math.cos(r) * 2, r + Math.PI); T.g.cam.yaw = r + Math.PI + 0.9; T.g.cam.snap(); T.quadros(10); });
    await foto('helena-blitz');
    await E(() => T.g.policial.plantao.limpa());
    // crime: ela descobre e rompe
    await E(() => { T.h.lacos.helena.estado = 'namoro'; T.g.crime.ficha = 2; T.quadros(30); });
    await foto('helena-rompe');
    const r = await E(() => { [...document.querySelectorAll('button')].filter((b) => b.offsetParent && /Entendi/.test(b.textContent)).at(-1)?.click(); T.quadros(10); return [T.p.rompeu, T.h.lacos.helena.estado, T.p.dupla, T.g.policial.fase, T.g.policial.patrulha.quem().nome]; });
    confere('ficha suja: perde a farda e a namorada', r.join() === 'true,magoada,false,fora,Soldado Jonas', r);
    await E(() => { T.dia(9, 10); T.noCampo(); }); await fala('helena');
    confere('não tem conversa enquanto a ficha não limpa', !(await naCena()) && (await E(() => T.aviso())).includes('Enquanto o teu nome'), await E(() => T.aviso()));
    const s = await E(() => { const d = JSON.parse(JSON.stringify(T.p.guarda())); T.p.volta({ papo: { jade: 2 } }); const l = [T.p.papo.helena, T.p.rompeu, T.p.dupla]; T.p.volta(d); return [l.join(), T.p.papo.helena, T.p.rompeu, T.p.juntas].join(); });
    confere('salva; jogo antigo abre', s === '0,false,false,3,true,1', s);
    const l = await E(() => { T.g.crime.ficha = 0; T.g.policial.fase = 'inscrito'; T.quadros(10); return [T.p.rompeu, T.de('Helena').map((x) => x.label).join()]; });
    confere('ficha limpa e inscrição nova: dá para pedir desculpa', l.join() === 'false,Pedir desculpa', l);
    await fala('helena'); await cena(0);
    const c = await E(() => { const e = T.h.lacos.helena.estado; T.g.crime.bonde.feitas++; T.quadros(5); [...document.querySelectorAll('button')].filter((b) => b.offsetParent && /Entendi/.test(b.textContent)).at(-1)?.click(); T.quadros(10); return [e, T.p.rompeu]; });
    confere('fez as pazes; serviço do Bonde rompe de novo', c[0] === 'amiga' && c[1], c);
  };
  PARTES['helena-encontros'] = async () => {
    await pronta('helena');
    await E(() => { T.g.policial.fase = 'inscrito'; T.g.policial.bonde0 = T.g.crime.bonde.feitas; T.g.crime.ficha = 0; T.p.rompeu = false; });
    let dia = 3;
    for (const [l, h] of [['praca', 17], ['pier', 17], ['mirante', 17.5]]) {
      dia++;
      const r = await E(([l, dia, h]) => {
        const g = T.g;
        T.dia(dia, 12);
        const lugares = g.amizade.lugares('helena');
        g.amizade.marca('helena', l);
        const c = g.amizade.m.chao(l, 'helena', true).meio;
        T.poe(c.x + 1.5, c.y, c.z + 1.5, 0);
        T.dia(dia, h);
        T.quadros(40);
        g.ix.list.find((q) => (q.actions()[0]?.label || '').startsWith('Encontrar'))?.actions()[0].run();
        T.quadros(20);
        return [lugares[0], T.h.cena?.r.titulo];
      }, [l, dia, h]);
      await foto(`helena-${l}`);
      const ok = await cena(0);
      const q = await E(() => { T.quadros(40); const k = T.h.lacos.helena; return [k.enc, k.estado, k.v]; });
      confere(`encontro: ${r[1]}`, r[0] === l && ok && q[0] === dia - 3 && q[1] === 'namoro', [r, q]);
    }
    confere('a história lembra da resposta', await E(() => T.h.tem('helena-minuto')));
  };
  for (const [nome, faz] of Object.entries(PARTES)) if (!so || so.includes(nome)) await faz();
  confere('sem erros na página', !erros.length, erros);
  console.log(falhas ? `${falhas} FALHA(S)` : 'tudo certo');
  await browser.close();
  process.exit(falhas ? 1 : 0);
})();
