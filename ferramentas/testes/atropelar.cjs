// Atropelamento: devagar só desequilibra; médio derruba; rápido joga longe. Aluno e área da escola: nunca.
// Alguns pulam da frente, outros não. A polícia atende se alguém viu; parar e ajudar livra; a ambulância leva.
// uso: node atropelar.cjs [bate|escola|socorro]   (sem nada, faz os três)
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, extra = '') => { if (!ok) falhas++; console.log(ok ? 'ok ' : 'RUIM', nome, extra); };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const partes = process.argv[2] ? [process.argv[2]] : ['bate', 'escola', 'socorro'];
  for (const parte of partes) {
    const p = await b.newPage({ viewport: { width: 320, height: 200 } });
    const erros = []; p.on('pageerror', (e) => erros.push(e.message));
    await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
    await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
    const r = await p.evaluate(async (parte) => {
      const g = window.__game, D = g.cityData, T = g.traffic, C = g.crime, A = C.atropela, M = g.moradores, out = {};
      g.needs.enche(); g.needs.imortal = true; g.clock.minutes = 1440 + 9.5 * 60;
      const v = D.vias.filter((q) => q.pista > 9 && q.s[q.s.length - 1] > 200).sort((a, c) => c.pista - a.pista)[1];
      const n = v.s.findIndex((s) => s > 90), x = v.x[n], z = v.z[n], h = Math.atan2(v.x[n + 1] - x, v.z[n + 1] - z);
      const em = (a, l) => [x + Math.sin(h) * a + Math.cos(h) * l, z + Math.cos(h) * a - Math.sin(h) * l];
      const V = (q, y = 0.3) => g.player.position.clone().set(q[0], D.pisoEm(q[0], q[1]) + y, q[1]);
      g.city.prime(x, z); g.physics.step();
      const limpa = () => { for (const q of [...T.cars]) if (Math.hypot(q.group.position.x - x, q.group.position.z - z) < 90) T.tira(q); };
      const mira = () => { const e = em(-14, 3); T.camera.position.copy(V(e, 4)); T.camera.lookAt(V(em(20, 0), 1)); T.camera.updateMatrixWorld(); };
      g.player.teleport(V(em(-9, 5), 1)); g.physics.step();
      const passo = () => { limpa(); mira(); M.update(0.033, true); C.update(0.033); };
      const solta = () => new Promise((f) => setTimeout(f, 0));
      const nada = { move: () => ({ x: 0, y: 0, run: false }), isDown: () => false };
      const poe = (id, atras) => { const c = g.pega(id); c.batidas = []; c.place(V(em(-atras, 1.6)), h); c.enter(); c.cena = null; c.driven = true; g.physics.step(); return c; };
      for (let i = 0; i < 90; i++) { passo(); if (i % 10 === 9) await solta(); }
      const gente = (aluno) => M.lista.find((q) => (q.modo === 'anda' || q.modo === 'conversa' || q.modo === 'solto') && M.protegida(q) === aluno);
      const naFrente = (q, l = 1.9) => { const e = em(0, l); q.x = e[0]; q.z = e[1]; q.y = D.pisoEm(e[0], e[1]); q.modo = 'conversa'; q.roda = null; q.reage = undefined; };
      // corre com o carro contra a pessoa; `reage` fixa o tempo que ela demora (sem isso, é o sorteio do jogo)
      const vai = async (id, vel, q, reage, cada, de) => {
        const c = poe(id, de ?? (vel < 5 ? 5 : id === 'golaco' ? 12 : 9)); naFrente(q);
        const l0 = A.lista.length;
        for (let i = 0; i < 200 && A.lista.length === l0; i++) {
          if (reage !== undefined) { q.reage = reage; naFrente(q); q.reage = reage; }
          cada?.(); c.speed = vel; c.step(1 / 60, nada, 1); g.physics.step(); limpa(); mira(); M.update(1 / 60, true); A.update(1 / 60);
          const d = (c.position.x - x) * Math.sin(h) + (c.position.z - z) * Math.cos(h); if (d > 5) break;
        }
        const e = A.lista.length > l0 ? A.lista[A.lista.length - 1] : null; const sobra = c.speed;
        c.speed = 0; return { c, e, sobra };
      };
      const acaba = (c) => { A.limpa(); C.acalma(); c.speed = 0; if (g.garage.driving === c) c.leave(); g.player.standUp?.(); };
      const vem = async () => { for (let k = 0; k < 240; k++) { const q = gente(false); if (q) return q; passo(); if (k % 10 === 9) await solta(); } return null; };
      if (parte === 'bate') {
        for (const [nome, id, vel] of [['leve', 'golaco', 3], ['media', 'golaco', 8], ['forte', 'golaco', 17], ['moto', 'titania125', 12]]) {
          const q = await vem(); const { c, e, sobra } = await vai(id, vel, q, 99);
          if (!e) { out[nome] = null; acaba(c); continue; }
          const de = e.q.pos.clone(), d0 = [e.corpo.x || de.x, e.corpo.z || de.z]; e.fica = nome === 'forte' || nome === 'moto';
          c.place(V(em(-30, 1.6)), h); let alto = 0; const est = new Set([e.estado]);
          for (let i = 0; i < 260 && A.lista.includes(e); i++) { A.update(0.033); alto = Math.max(alto, e.corpo.y - de.y); est.add(e.estado); if (i === 70) out[nome + 'Longe'] = Math.hypot(e.corpo.x - d0[0], e.corpo.z - d0[1]); }
          out[nome] = { forca: e.forca, est: [...est], alto: +alto.toFixed(2), sobra: +sobra.toFixed(1), marcas: c.batidas.length, sumiu: !M.lista.includes(q) };
          acaba(c);
        }
        // sorteio de reflexo: de longe quase todos escapam; em cima, nem todos
        let pegos = 0, total = 0;
        for (let i = 0; i < 16; i++) { const q = await vem(); if (!q) break; total++; const { c, e } = await vai('golaco', 14, q, undefined, undefined, 28); if (e) pegos++; acaba(c); await solta(); }
        out.reflexo = { pegos, total };
      }
      if (parte === 'escola') {
        const e = g.city.data; const s = g.interiores?.servicos?.find?.((q) => q.tipo === 'escola');
        // aluno na avenida: carro a toda, várias vezes, sem nunca acertar
        const q = M.lista.find((q) => q.modo === 'anda') ?? M.lista[0]; const aluno = window.__visuais?.findIndex?.((w) => w.quem === 'escola');
        let v0 = q.visual; for (let k = 0; k < 60; k++) { q.visual = k; try { if (M.protegida(q)) break; } catch { q.visual = v0; break; } }
        out.temAluno = M.protegida(q); let pegos = 0;
        for (const vel of [3, 8, 14, 22, 30]) for (const id of ['golaco', 'titania125']) { const { c, e } = await vai(id, vel, q, vel > 20 ? undefined : 99); if (e) pegos++; acaba(c); if (!M.lista.includes(q)) { pegos++; break; } }
        out.pegos = pegos; void e; void s; q.visual = v0;
      }
      if (parte === 'socorro') {
        let q = await vem(); const viu = M.lista.find((w) => w !== q && w.modo === 'anda' && !M.protegida(w));
        const perto = (w = viu) => { const viu = w; if (!viu) return; viu.modo = 'conversa'; viu.roda = null; const e = em(3, 9); viu.x = e[0]; viu.z = e[1]; viu.y = D.pisoEm(e[0], e[1]); };
        perto(); let t = await vai('golaco', 15, q, 99, () => perto());
        out.chamou = C.nivel > 0 || C.denuncias.length > 0; out.porque = [C.calmo, C.nivel, C.denuncias.length, M.lista.includes(viu), M.lista.length, t.e?.forca, C.preso]; const v1 = t.e; v1.fica = true;
        for (let i = 0; i < 40; i++) A.update(0.033);
        // sem ajudar: a polícia vem
        // (agora ajuda)
        t.c.leave(); const m = v1.meio; g.player.teleport(V([m.x + Math.cos(h) * 1.1, m.z - Math.sin(h) * 1.1], 1)); g.physics.step(); g.player.root.position.copy(V([m.x + Math.cos(h) * 1.1, m.z - Math.sin(h) * 1.1], 0)); A.update(0.033);
        for (let i = 0; i < 90 && g.player.anchor; i++) { g.player.anchor.cena && passo(); } const ac = A.aoLado(); out.botao = ac === v1; out.no = [v1.estado, v1.fica, v1.ajudado, +v1.meio.distanceTo(g.player.feet()).toFixed(2), !!g.player.anchor]; A.ajoelha(v1);
        for (let i = 0; i < 150; i++) A.update(0.033);
        out.livre = C.nivel === 0 && !C.denuncias.length; out.solto = !g.player.anchor;
        let k = 0; const et = [];  while (k++ < 5000 && (A.socorro || k < 60)) { passo(); const s = A.socorro; if (s && et.at(-1) !== s.etapa) { et.push(s.etapa); } if (s?.etapa === 'parte' && !out.levou) out.levou = s.levou; if (k % 25 === 0) await solta(); }
        out.etapas = et; out.seg = Math.round(k * 0.033); out.sobrou = A.lista.length; out.frota = C.policia.socorro.length;
        // fugir sem ajudar: continua devendo
        q = await vem(); const w2 = M.lista.find((w) => w !== q && w.modo !== 'sentado' && !M.protegida(w)); out.w2 = !!w2;
        t = await vai('golaco', 15, q, 99, () => perto(w2)); for (let i = 0; i < 500; i++) { passo(); if (i % 25 === 0) await solta(); }
        out.foge = C.nivel || C.denuncias.length; acaba(t.c); out.fim = A.lista.length + C.policia.socorro.length;
      }
      return out;
    }, parte);
    const n = (q) => JSON.stringify(q);
    if (parte === 'bate') {
      confere('devagar: desequilibra, reclama e vai embora', r.leve?.forca === 'leve' && r.leve.est.join() === 'tonto,embora' && !r.leve.marcas, n(r.leve));
      confere('médio: cai, levanta e sai mancando', r.media?.forca === 'media' && ['voa', 'chao', 'levanta', 'manca'].every((q) => r.media.est.includes(q)) && r.media.marcas > 0, n(r.media));
      confere('rápido: jogada longe e fica caída', r.forte?.forca === 'forte' && r.forte.alto > 1 && r.forteLonge > r.mediaLonge + 1 && !r.forte.est.includes('levanta'), n([r.forte, r.mediaLonge, r.forteLonge]));
      confere('moto também derruba e perde velocidade', r.moto?.forca === 'forte' && r.moto.sobra < 11, n(r.moto));
      confere('o carro perde velocidade', r.forte?.sobra < 14.5, r.forte?.sobra);
      confere('uns escapam, outros não', r.reflexo.total > 8 && r.reflexo.pegos > 0 && r.reflexo.pegos < r.reflexo.total, n(r.reflexo));
    } else if (parte === 'escola') confere('aluno nunca é atropelado', r.temAluno && r.pegos === 0, n(r));
    else {
      confere('alguém viu: a polícia é chamada', r.chamou, n(r.porque));
      confere('dá para ajudar quem caiu', r.botao && r.solto, n([r.botao, r.solto, r.no]));
      confere('ajudar livra da polícia', r.livre);
      confere('a ambulância vem, leva e some', r.levou && !r.sobrou && !r.frota, n([r.etapas, r.seg, r.sobrou]));
      confere('fugir não livra', !!r.foge, n([r.w2, r.foge])); confere('a rua fica limpa', !r.fim);
    }
    confere('sem erros', !erros.length, erros.slice(0, 3).join(' | '));
    await p.close();
  }
  console.log(falhas ? `${falhas} RUIM` : 'tudo certo'); await b.close();
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 600)); process.exit(1); });
