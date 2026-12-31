// Academia Ferro Bruto, corpo que muda e folego. uso: node academia.cjs [parte,parte]   URL_JOGO=http://localhost:4173/?sem-abertura
//   partes: corpo folego saco peso salva (sem parte: todas)     FOTOS=pasta grava as fotos
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const partes = (process.argv[2] ?? 'corpo,folego,saco,peso,salva').split(',');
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
  const entra = () => E(() => { const s = T.g.servicos.lista.find((q) => q.id === 155); T.g.servicos.interiores.poe(s, s.portas[0]); T.g.needs.enche(); T.quadros(80); return s; });
  await E(() => {
    T.dia(3, 10);
    /** Joga sozinho a serie aberta (`erra`: aperta fora da hora). */
    window.SERIE = (erra = false) => {
      const t = T.g.treino, q = t.e?.aparelho;
      let k = 0;
      for (; k < 5000 && t.ativo; k++) {
        if (q === 'supino' || q === 'rosca') { const m = t.marca % 2, f = m < 1 ? m : 2 - m; const ok = f > t.faixa[0] + 0.03 && f < t.faixa[1] - 0.03; t.tela.toca('a', t.rep >= 0.56 && (erra ? f < t.faixa[0] - 0.06 || f > t.faixa[1] + 0.06 : ok)); }
        else if (q === 'saco') { if (t.fase === 'faz' && t.golpe < 0) t.tela.toca('s' + [0, 1, 2, 4][(t.seq[t.i] + (erra ? 1 : 0)) % 4], true); else for (const b of ['s0', 's1', 's2', 's4']) t.tela.toca(b, false); }
        else if (k % 2) (t.tela.toca('e', false), t.tela.toca('d', false));
        else if (t.v < 0.58 && !erra) t.tela.toca(t.quer || 'e', true);
        T.quadros(1);
      }
      return k;
    };
    window.VAI = (nome) => { T.g.needs.enche(); T.quadros(75); const a = T.de(nome)[0]; a?.run(); T.quadros(2); return a?.label ?? ''; };
  });

  if (partes.includes('corpo')) {
    const r = await E(() => {
      const c = T.g.corpo, n = T.g.needs, look = T.g.player.look, o = {};
      const mede = (m, g) => { c.musculo = m; c.gordura = g; c.mostra(); T.quadros(2); const b = look.group; let alto = 0, larg = 0, frente = 0; b.traverse((q) => { if (!q.isSkinnedMesh) return; const p = q.geometry.attributes.position; for (let i = 0; i < p.count; i++) { alto = Math.max(alto, p.getY(i)); larg = Math.max(larg, Math.abs(p.getX(i))); if (Math.abs(p.getY(i) - 1.05) < 0.06) frente = Math.max(frente, p.getZ(i)); } }); return [c.fisico, larg, frente, c.peso]; };
      o.normal = mede(20, 25); o.magro = mede(5, 5); o.forte = mede(95, 12); o.gordo = mede(20, 95);
      mede(20, 25);
      n.enche(); const g0 = c.gordura; n.add('fome', 40); o.engorda = c.gordura - g0;
      c.musculo = 60; c.parado = 0; const seca = (h) => { for (let i = 0; i < h; i++) (n.enche(), T.g.clock.advance(60), T.quadros(1)); return c.musculo; };
      o.dia1 = seca(24); o.dia4 = seca(72);
      return o;
    });
    diz('os quatro corpos têm nome certo', ['normal', 'magro', 'forte', 'gordo'].every((k) => r[k][0] === k), Object.entries(r).slice(0, 4).map(([k, v]) => `${k}=${v[0]} ${v[3].toFixed(0)}kg`).join(' '));
    diz('forte é mais largo e gordo tem mais barriga', r.forte[1] > r.normal[1] + 0.01 && r.gordo[2] > r.normal[2] + 0.05 && r.magro[2] <= r.normal[2], `${r.normal[2].toFixed(3)} -> ${r.gordo[2].toFixed(3)}`);
    diz('comer engorda', r.engorda > 1, r.engorda.toFixed(2));
    diz('um dia parado não perde músculo; quatro perde devagar', r.dia1 > 59.9 && r.dia4 < 59.5 && r.dia4 > 55, `${r.dia1.toFixed(1)} ${r.dia4.toFixed(1)}`);
  }
  if (partes.includes('folego')) {
    const r = await E(() => {
      const c = T.g.corpo, o = {};
      const gasta = (f) => { c.folego = f; c.gordura = 25; c.gas = 1; c.semAr = false; let s = 0; for (; s < 120 && !c.semAr; s += 0.1) c.update(0.1, 0, 1); return s; };
      o.fraco = gasta(20); o.lento = c.rapidez; o.barra = c.barra;
      let s = 0; for (; s < 60 && c.semAr; s += 0.1) c.update(0.1, 0, 1); o.volta = s;
      o.bom = gasta(100); c.semAr = false; o.rapido = c.rapidez;
      for (let i = 0; i < 200; i++) c.update(0.1, 0, 0); o.some = c.barra;
      c.gordura = 100; o.pesado = c.rapidez; c.gordura = 25; c.folego = 20;
      c.imortal = true; c.update(1, 0, 1); o.dev = c.gas; c.imortal = false;
      return o;
    });
    diz('fôlego bom corre por mais tempo e mais rápido', r.bom > r.fraco * 1.6 && r.rapido > 1.15 && r.pesado < r.rapido, `${r.fraco.toFixed(0)} s -> ${r.bom.toFixed(0)} s, x${r.rapido.toFixed(2)}`);
    diz('sem ar corre devagar e volta a correr sozinho', r.lento < 0.75 && r.volta > 1 && r.volta < 8, `${r.volta.toFixed(1)} s`);
    diz('a barra só aparece quando usa', r.barra !== null && r.some === null);
    diz('modo desenvolvedor não cansa', r.dev === 1);
  }
  const matricula = async () => { await entra(); if (await E(() => T.g.treino.gratis)) return; await E(() => T.acao('Mestre Haroldo', 'Quero treinar')); await escolhe('primeira aula'); };
  if (partes.includes('saco')) {
    await matricula();
    diz('a primeira aula é de graça', await E(() => T.g.treino.pago && T.g.treino.gratis));
    const antes = await E(() => [T.g.corpo.golpes, T.g.crime.arsenal.soco.golpes]);
    const l = await E(() => VAI('Saco de pancada'));
    diz('explica antes de começar', await escolhe('Entendi'), l);
    await E(() => SERIE());
    diz('acertando as três sequências aprende a joelhada', await E(() => T.g.corpo.golpes === 1 && T.aviso().includes('Joelhada')), `${antes[0]} -> ${await E(() => T.g.corpo.golpes)}`);
    await E(() => (VAI('Saco de pancada'), SERIE(true)));
    diz('errando não aprende', await E(() => T.g.corpo.noSaco === 1 && T.g.corpo.series === 2));
    const s = await E(() => {
      T.g.corpo.noSaco = 6; T.g.servicos.interiores.larga(); T.poe(-60, T.g.cityData.pisoEm(-60, 101), 101, 0);
      const q = T.g.crime.arsenal.soco, vistos = [];
      for (let i = 0; i < 6; i++) { q.da(); vistos.push(q.g); for (let k = 0; k < 40 && q.g >= 0; k++) T.quadros(1); }
      return { vistos, forca: (T.g.corpo.musculo = 100, T.g.corpo.forca) };
    });
    diz('na rua os seis golpes saem em ordem', s.vistos.join() === '0,1,2,3,4,5', s.vistos.join());
    diz('forte bate mais forte', s.forca > 1.5, s.forca.toFixed(2));
  }
  if (partes.includes('peso')) {
    await matricula();
    await E(() => { T.g.corpo.series = 0; T.g.corpo.musculo = 20; T.g.corpo.gordura = 40; T.g.corpo.folego = 20; });
    for (const [nome, ganha] of [['Banco de supino', 'musculo'], ['Barra de rosca', 'musculo'], ['Esteira', 'folego'], ['Bicicleta parada', 'folego']]) {
      const a = await E((g) => T.g.corpo[g], ganha);
      const l = await E((n) => VAI(n), nome);
      await escolhe('Entendi');
      const r = await E((g) => { const sentou = !!T.g.player.anchor; const k = SERIE(); return { sentou, k, v: T.g.corpo[g], solto: !T.g.player.anchor }; }, ganha);
      diz(`${nome}: faz a série e ganha`, r.sentou && r.solto && r.v > a + 1.5, `${l} ${a.toFixed(1)} -> ${r.v.toFixed(1)}`);
    }
    await E(() => (VAI('Banco de supino'), SERIE(true)));
    const c = await E(() => { VAI('Esteira'); return { ativo: T.g.treino.ativo, aviso: T.aviso(), series: T.g.corpo.series }; });
    diz('cinco séries cansam: só amanhã', !c.ativo && c.series === 5 && /amanhã/i.test(c.aviso), c.aviso);
    const d = await E(() => { T.g.clock.advance(24 * 60); T.quadros(60); T.g.treino.diaPago = -1; const w = T.g.wallet, antes = w.cash ?? w.dinheiro; VAI('Esteira'); return { ativo: T.g.treino.ativo, aviso: T.aviso(), series: T.g.corpo.series, antes }; });
    diz('no outro dia descansou, mas tem que pagar', !d.ativo && d.series === 0 && /acerta comigo/.test(d.aviso), d.aviso);
    await E(() => { T.g.wallet.earn?.(20000); T.quadros(80); T.g.treino.mestre(); });
    diz('paga o mês', await escolhe('Pagar o mês') && await E(() => T.g.treino.pago && T.g.treino.mesAte >= T.g.clock.day + 6));
    await E(() => { T.quadros(80); T.acao('Balança', 'Subir'); });
    diz('a balança mostra o corpo', await E(() => /Músculo/.test(document.querySelector('.panel:not(.hidden)')?.innerText ?? '')));
    await escolhe('Músculo');
  }
  if (partes.includes('salva')) {
    const r = await E(() => {
      const { corpo: c, treino: t } = T.g;
      c.musculo = 77; c.gordura = 33; c.folego = 44; c.noSaco = 3; t.gratis = true; t.mesAte = 9;
      const [a, b] = [JSON.parse(JSON.stringify(c.guarda())), JSON.parse(JSON.stringify(t.guarda()))];
      c.volta({}); t.volta({}); const novo = [c.musculo, c.gordura, c.folego, c.golpes, t.gratis];
      c.volta(a); t.volta(b);
      return { novo, volta: [c.musculo, c.gordura, c.folego, c.golpes, t.mesAte] };
    });
    diz('guarda e volta', r.volta.join() === '77,33,44,2,9', r.volta.join());
    diz('jogo salvo antigo começa com o corpo normal', r.novo.join() === '20,25,20,0,false', r.novo.join());
  }
  diz('sem erros na página', !erros.length, erros.slice(0, 3).join(' | '));
  await browser.close();
  console.log(ruins ? `${ruins} problema(s)` : 'tudo certo');
  process.exit(ruins ? 1 : 0);
})();
