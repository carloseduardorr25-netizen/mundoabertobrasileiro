// Bichos de casa: adocao, racao, cuidados, passeio, bicho de rua. uso: node bichinhos.cjs [parte,parte]   URL_JOGO=http://localhost:4173/?sem-abertura
//   partes: lar cuida rua casas salva (sem parte: todas)     FOTOS=pasta grava as fotos
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const partes = (process.argv[2] ?? 'lar,cuida,rua,casas,salva').split(',');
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
  const foto = async (nome, de, para, fov = 45) => { if (!process.env.FOTOS) return; await E(([a, b, f]) => T.quadro(a, b, f), [de, para, fov]); await page.screenshot({ path: path.join(process.env.FOTOS, `${nome}.png`) }); };
  /** Foto de perto de um bicho (pela chave). */
  const retrato = async (nome, chave, d = 1.5, lado = 0.9, alto = 0.55, fov = 45) => {
    const v = await E((c) => { const v = T.g.pets.vivos.find((q) => q.chave === c || q.pet?.nome === c); return v && [v.x, v.y, v.z, v.rumo]; }, chave);
    if (v) await foto(nome, [v[0] + Math.sin(v[3] + lado) * d, v[1] + alto, v[2] + Math.cos(v[3] + lado) * d], [v[0], v[1] + 0.25, v[2]], fov);
  };
  await E(() => {
    T.dia(3, 10);
    T.g.needs.enche();
    window.ENTRA = (id) => { const s = T.g.servicos.lista.find((q) => q.id === id); T.g.servicos.interiores.poe(s, s.portas[0]); T.g.needs.enche(); T.quadros(60); };
    window.SAI = () => { if (T.g.servicos.interiores.dentro) T.g.servicos.interiores.larga(); T.quadros(5); };
    window.CASA = () => { SAI(); T.poe(-10, 0.6, 20.5, 0); T.quadros(30); };
    window.NOVO = (o = {}) => { const b = T.g.pets.chega({ tipo: 'cachorro', filhote: false, pelo: 0, genio: 'brincalhao', ...o }, o.nome ?? 'Farofa'); T.g.pets.passeio = null; return b; };
    window.VIVO = (b) => T.g.pets.vivos.find((v) => v.pet === b);
    /** Encosta no bicho e devolve as acoes da tela. */
    window.PERTO = (v, d = 1.1) => {
      for (let k = 0; k < 12; k++) {
        const a = k * 0.55, [x, z] = [v.x + Math.sin(a) * d, v.z + Math.cos(a) * d];
        T.poe(x, v.y + 0.02, z, a + Math.PI);
        T.quadros(3);
        const c = T.g.ix.current;
        if (c && (v.pet ? c.name === v.pet.nome : / de rua$/.test(c.name)) && c.actions().some((q) => /carinho|comida|Levar/.test(q.label))) return c.actions();
      }
      return [];
    };
    window.ACABA = () => { for (let k = 0; k < 900 && T.g.ix.locked; k++) T.quadros(1); T.quadros(3); };
  });

  if (partes.includes('lar')) {
    const r = await E(() => {
      ENTRA(156);
      const p = T.g.pets, o = { fila: p.fila().length, vivos: p.vivos.filter((v) => v.modo === 'cercado').length };
      o.especies = new Set(p.fila().map((e) => `${e.tipo}${e.filhote}`)).size;
      const i = T.g.ix.cena.itens.filter((q) => q.name === 'Cercado');
      o.pontos = i.length;
      const e = p.fila()[1];
      o.id = e.id;
      i[1].actions()[0].run();
      T.quadros(2);
      return o;
    });
    diz('o Lar tem seis bichos esperando, adultos e filhotes', r.fila === 6 && r.vivos === 6 && r.pontos === 6 && r.especies === 4, JSON.stringify(r));
    await escolhe('Adotar');
    const campo = await page.$('.panel:not(.hidden) .campo');
    await campo.fill('Mandioca');
    await page.keyboard.press('m');
    const mapa = await E(() => document.querySelectorAll('.panel:not(.hidden)').length);
    await escolhe('Pronto, é esse');
    const a = await E((id) => { const p = T.g.pets; T.quadros(20); return { nomes: p.meus.map((b) => b.nome), passeio: p.passeio, racao: p.coisas.racao, saiu: !p.fila().some((e) => e.id === id), aviso: T.aviso() }; }, r.id);
    diz('dá para escrever o nome, e as letras não mexem no jogo', a.nomes[0].startsWith('Mandioca') && mapa === 1, a.nomes[0]);
    diz('adotado: sai do cercado, ganha ração e vem junto', a.saiu && a.passeio === 1 && a.racao === 4, a.aviso);
    const s = await E(() => { const s = T.g.servicos.lista.find((q) => q.id === 156), q = s.portas[0]; T.g.servicos.interiores.larga(); T.poe(q.x + Math.cos(q.ang) * 3, q.y + 0.1, q.z + Math.sin(q.ang) * 3, 0); T.quadros(20); const v = T.g.pets.vivos.find((v) => v.pet); const ini = v && [v.x, v.z]; return { tem: !!v, ini, p: T.g.pets.passeio, v: T.g.pets.vivos.map((v) => v.chave), d: T.g.garage.driving?.kind, f: T.g.player.flying, a: T.aviso() }; });
    diz('na rua ele espera do lado de fora', s.tem, JSON.stringify(s));
    const cheio = await E(() => { NOVO({ nome: 'Segundo' }); ENTRA(156); T.g.ix.cena.itens.filter((q) => q.name === 'Cercado')[0].actions()[0].run(); T.quadros(2); const t = [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].map((q) => q.textContent).join('|'); return { t, cabe: T.g.pets.cabe }; });
    await escolhe('Adotar');
    diz('na casa de aluguel cabem dois', cheio.cabe === 0 && /cheia/.test(cheio.t) && (await E(() => T.g.pets.meus.length)) === 2);
    await E(() => { for (let k = 0; k < 4; k++) for (const b of document.querySelectorAll('.panel:not(.hidden) .panel-close')) b.click(); ENTRA(157); T.g.wallet.add?.(20000); T.g.pets.compra(); T.quadros(2); });
    await escolhe('Saco de ração');
    await escolhe('Bolinha');
    await escolhe('Coleira');
    await escolhe('azul');
    const c = await E(() => ({ c: T.g.pets.coisas, k: T.g.pets.coleiras, gato: T.g.pets.vivos.some((v) => v.modo === 'enfeite') }));
    diz('a Ração do Sertão vende ração, brinquedo e coleira; o gato dorme nos sacos', c.c.racao === 16 && c.c.bolinha === 1 && c.k[1] === 1 && c.gato, JSON.stringify(c));
    await E(() => { for (let k = 0; k < 4; k++) for (const b of document.querySelectorAll('.panel:not(.hidden) .panel-close')) b.click(); });
  }

  if (partes.includes('cuida')) {
    await E(() => { const p = T.g.pets; p.meus.length = 0; p.passeio = null; Object.assign(p.coisas, { racao: 20, petisco: 4, bolinha: 1, ratinho: 1, cama: 1, remedio: 1 }); window.DOG = NOVO({ nome: 'Farofa' }); window.CAT = NOVO({ nome: 'Mel', tipo: 'gato', pelo: 1, genio: 'preguicoso' }); DOG.coleira = 1; CAT.coleira = 0; p.pote = 0; CASA(); });
    const pote = await E(() => {
      const p = T.g.pets; DOG.fome = 30; const v = VIVO(DOG);
      const q = p.itemPote.pos; T.poe(q.x + 0.9, 0.5, q.z + 0.2, -1.5); T.quadros(10); const a = T.acao('Potes', 'Pôr ração'); const antes = p.pote;
      let k = 0; for (; k < 1500 && DOG.fome < 60; k++) T.quadros(1);
      return { a, antes, depois: p.pote, fome: DOG.fome, k, v: !!v, onde: [p.moradia, T.g.servicos.interiores.dentro?.s.id, T.g.player.feet().toArray(), p.vivos.map((q) => q.chave), T.g.player.flying, p.meus.map((q) => q.id)] };
    });
    diz('ração no pote: ele vem e come sozinho', pote.antes === 6 && pote.depois < 6 && pote.fome > 60, JSON.stringify(pote));
    const fome = await E(() => {
      const p = T.g.pets; p.pote = 0; const antes = p.meus.length; DOG.fome = 50; DOG.magro = 0;
      for (let h = 0; h < 96; h++) p.passa(DOG, 1);
      const o = { magro: DOG.magro, alegre: DOG.alegre, vivo: p.meus.length === antes, aviso: p.avisos()[0]?.texto };
      for (let h = 0; h < 60; h++) { DOG.fome = 80; p.passa(DOG, 1); }
      o.volta = DOG.magro;
      return o;
    });
    diz('sem comida fica magro e triste, mas não some; comendo, volta', fome.magro > 0.9 && fome.alegre < 5 && fome.vivo && fome.volta < 0.1 && /fome/.test(fome.aviso), JSON.stringify(fome));
    for (const [qual, acao, nome, campo] of [['DOG', 'carinho', 'carinho', 'alegre'], ['DOG', 'Dar petisco', 'petisco', 'alegre'], ['DOG', 'Dar banho', 'banho', 'limpo'], ['CAT', 'Dar banho', 'banho-gato', 'limpo'], ['CAT', 'Remédio', 'remedio', 'protegido']]) {
      const ini = await E(([qual, acao, campo]) => {
        const b = window[qual]; CASA(); Object.assign(b, { alegre: 40, limpo: 20, fome: 80, protegido: 0, pulga: acao === 'Remédio' });
        const v = VIVO(b); v.segue = 0; v.alvo = null; v.quer = null; v.caminho = []; v.t = 30; v.v = 0; v.x = -9.2; v.z = 16.4;
        const l = PERTO(v); window.ANTES = b[campo];
        (acao === 'carinho' ? l[0] : l[1])?.run(); T.quadros(1);
        return l.length;
      }, [qual, acao, campo]);
      if (acao !== 'carinho') await escolhe(acao);
      const meio = await E((n) => { T.quadros(n); return T.g.ix.locked !== null; }, nome.startsWith('banho') ? 110 : 45);
      if (meio) await retrato(`cena-${nome}`, qual === 'DOG' ? 'Farofa' : 'Mel', 2.3, qual === 'DOG' && !nome.startsWith('banho') ? 1.2 : 0.4, 1.0);
      const fim = await E(([q, c]) => { ACABA(); return { v: window[q][c], antes: ANTES, preso: !!T.g.ix.locked, pulga: window[q].pulga, sobra: T.g.scene?.children.length }; }, [qual, campo]);
      diz(`${nome} funciona e solta o jogador`, ini === 2 && meio && fim.v > fim.antes && !fim.preso && !fim.pulga, JSON.stringify(fim));
    }
    for (const q of ['DOG', 'CAT']) {
      const r = await E((q) => { CASA(); const b = window[q]; b.alegre = 30; const v = VIVO(b); v.segue = 0; v.alvo = null; v.quer = null; v.t = 30; PERTO(v); T.g.pets.joga(v); let k = 0; const fases = new Set(); for (; k < 1600 && T.g.pets.brinquedo; k++) { T.quadros(1); fases.add(T.g.pets.brinquedo?.fase); } return { k, alegre: b.alegre, fases: [...fases].join(), preso: !!T.g.ix.locked }; }, q);
      diz(`${q === 'DOG' ? 'busca a bolinha' : 'caça o ratinho'} e traz de volta`, r.alegre > 32 && /boca/.test(r.fases) && !r.preso, JSON.stringify(r));
    }
    const passeio = await E(() => {
      const p = T.g.pets, q = {}; CASA(); DOG.alegre = 40; p.passear(DOG); SAI(); T.poe(-20, 0.2, 2, Math.PI / 2); T.quadros(30);
      let longe = 0; for (let k = 0; k < 420; k++) { T.ate ? 0 : 0; T.poe(-20 + k * 0.045, 0.2, 2, Math.PI / 2); T.quadros(1); const v = VIVO(DOG); if (v && k > 120) longe = Math.max(longe, Math.hypot(v.x - T.g.player.feet().x, v.z - T.g.player.feet().z)); }
      q.longe = longe; q.guia = p.guia.o.visible; q.andou = p.andou; q.alegre = DOG.alegre; return q;
    });
    await foto('passeio', [-3.5, 1.7, -2.2], [-1.8, 0.7, 2], 55);
    diz('no passeio ele acompanha, de guia, e se alegra', passeio.longe < 4 && passeio.guia && passeio.andou > 12 && passeio.alegre > 40, JSON.stringify(passeio));
    const fim = await E(() => { T.g.pets.andou = 60; CASA(); T.quadros(10); return { p: T.g.pets.passeio, a: T.aviso(), n: T.g.pets.vivos.filter((v) => v.pet).length }; });
    diz('chegando em casa o passeio acaba', fim.p === null && fim.n === 2, fim.a);
  }

  if (partes.includes('rua')) {
    const r = await E(async () => {
      const p = T.g.pets; p.meus.length = 0; p.passeio = null; p.coisas.petisco = 9; SAI();
      const o = [];
      for (const q of p.constructor && ['pretinho', 'tigrada', 'malhado', 'laranja']) {
        const d = { pretinho: [-45, 103], tigrada: [19, -7], malhado: [742, 468], laranja: [1797, -80] }[q];
        T.g.city.prime(d[0], d[1]); T.poe(d[0] + 25, 8, d[1], 0); T.quadros(4);
        const v = p.vivos.find((v) => v.rua?.id === q);
        o.push([q, !!v, v && [+v.x.toFixed(1), +v.y.toFixed(2), +v.z.toFixed(1)]]);
      }
      return o;
    });
    diz('os quatro bichos de rua aparecem nos seus cantos', r.every((q) => q[1]), JSON.stringify(r));
    for (const q of r) if (process.env.FOTOS) { await E(([id, , p]) => { T.g.city.prime(p[0], p[2]); T.poe(p[0] + 2.4, p[1] + 0.1, p[2], -1.57); T.quadros(50); }, q); await retrato(`rua-${q[0]}`, `r${q[0]}`, 3, 0.7, 1.1, 50); }
    const t = await E(() => {
      const p = T.g.pets, o = []; T.g.city.prime(19, -7); T.poe(50, 8, -7, 0); T.quadros(4); T.poe(21.5, 0.3, -7, -1.57); T.quadros(30);
      for (let dia = 0; dia < 3; dia++) {
        const v = p.vivos.find((v) => v.rua?.id === 'tigrada'); v.alvo = null;
        const a = PERTO(v); a[0]?.run(); const l = [a[0]?.label];
        for (let k = 0; k < 500; k++) { T.quadros(1); if (v.gesto !== 'come') break; }
        const b = PERTO(v); l.push(b[0]?.label); b[0]?.run(); ACABA(); l.push(p.rua.tigrada.c); const c = PERTO(v); l.push(c.map((q) => q.label).join()); o.push(l);
        if (dia < 2) { T.dia(T.g.clock.day + 1, 10); T.g.needs.enche(); T.quadros(3); }
      }
      const v = p.vivos.find((v) => v.rua?.id === 'tigrada'); PERTO(v)[0]?.run(); T.quadros(2);
      return o;
    });
    await escolhe('Pronto, é esse');
    const f = await E(() => ({ n: T.g.pets.meus.length, foi: T.g.pets.rua.tigrada.foi, modo: T.g.pets.vivos.find((v) => v.pet)?.modo, resto: T.g.pets.vivos.filter((v) => v.rua?.id === 'tigrada').length }));
    diz('três dias de comida e carinho, e ele confia', t.map((q) => q[2]).join() === '1,2,3' && t[0][3] === '' && /Levar/.test(t[2][3]), JSON.stringify(t));
    diz('o de rua vira seu', f.n === 1 && f.foi && f.modo === 'passeio' && !f.resto, JSON.stringify(f));
    const m = await E(() => { const p = T.g.pets; T.g.city.prime(-45, 103); T.poe(-20, 8, 103, 0); T.quadros(4); const v = p.vivos.find((v) => v.rua?.id === 'pretinho'); const d = [v.x, v.z]; T.poe(v.x + 4, v.y + 0.1, v.z, -1.57); T.quadros(5); T.g.player.running = true; T.g.player.speed = 5; p.viveNaRua(v, v.rua, 0.02); T.quadros(60); return { medo: v.medo, longe: Math.hypot(v.x - d[0], v.z - d[1]), a: T.aviso() }; });
    diz('correndo, ele foge', m.medo > 0, JSON.stringify(m));
  }

  if (partes.includes('casas')) {
    const r = await E(() => {
      const p = T.g.pets, o = []; p.meus.length = 0; p.coisas.cama = 2; p.pote = 6;
      for (const g of ['medroso', 'brincalhao']) NOVO({ genio: g, nome: g });
      for (const c of ['socorro', 'quitinete', 'morro', 'quintal', 'praia', 'luxo']) {
        SAI(); T.g.imoveis.moro = c;
        if (c === 'socorro') CASA(); else { const s = T.g.imoveis.servico(c); T.g.servicos.interiores.poe(s, s.portas[0]); T.quadros(10); }
        // todos conseguem chegar ao pote e a caminha?
        const l = []; for (const q of ['pote', 'cama']) { let ok = 0; for (const v of p.vivos.filter((v) => v.pet)) { v.segue = 0; v.alvo = null; v.t = 0; v.quer = q; v.pet.fome = 40; let k = 0; for (; k < 700; k++) { v.segue = 0; T.quadros(1); if (v.gesto === (q === 'pote' ? 'come' : 'dorme')) break; if (!v.quer) v.quer = q; } if (k < 700) ok++; } l.push(ok); }
        const y = p.vivos.filter((v) => v.pet).map((v) => +(v.y - (T.g.servicos.interiores.dentro?.origem.y ?? 0.47)).toFixed(2));
        o.push([c, ...l, y.join('/')]);
      }
      SAI(); T.g.imoveis.moro = 'socorro';
      return o;
    });
    for (const q of r) diz(`em casa (${q[0]}): acham o pote e a caminha`, q[1] === 2 && q[2] === 2, q.join(' '));
  }

  if (partes.includes('salva')) {
    const r = await E(() => {
      const p = T.g.pets; p.meus.length = 0; const b = NOVO({ nome: 'Caju', filhote: true, tipo: 'gato', pelo: 3 }); Object.assign(b, { coleira: 2, magro: 0.4, dias: 5 }); p.pote = 3; p.coisas.racao = 7; p.rua.laranja.c = 2;
      const d = JSON.parse(JSON.stringify(p.guarda())); const antes = JSON.stringify(d); p.volta({}); const vazio = p.meus.length === 0 && p.pote === 0; p.volta(d); const igual = JSON.stringify(p.guarda()) === antes; T.quadros(3);
      for (let k = 0; k < 8; k++) p.novoDia();
      return { vazio, igual, cresceu: !p.meus[0].filhote, a: T.aviso() };
    });
    diz('guarda, volta igual, e o filhote cresce', r.vazio && r.igual && r.cresceu, JSON.stringify(r));
  }
  if (erros.length) (ruins++, console.log('ERROS', erros.slice(0, 4)));
  console.log(ruins ? `${ruins} ruins` : 'tudo certo');
  await browser.close();
  process.exit(ruins ? 1 : 0);
})().catch((e) => { console.log('caiu', e); process.exit(1); });
