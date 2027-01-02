// Amizade e namoro pelo celular: conversa, presente, favor, empréstimo, encontro marcado, furo e flagra.
// uso: node amizade.cjs [perto | favores | saidas | namoro | furo]   (sem nada, tudo)
// FOTOS=pasta guarda fotos; CELULAR=1 usa a tela do celular deitado; ESCALA=2 para fotos nítidas
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  if (typeof mais === 'object') mais = JSON.stringify(mais);
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const so = process.argv[2]?.split(',');
const { FOTOS, CELULAR, ESCALA } = process.env;
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: CELULAR ? { width: 809, height: 317 } : { width: 960, height: 540 }, deviceScaleFactor: +(ESCALA ?? 1), isMobile: !!CELULAR, hasTouch: !!CELULAR })).newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message + (e.stack || '').split('\n').slice(1, 4).join('|')));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  // um controle e um motor de vibrar de mentira
  await page.addInitScript(() => {
    window.PAD = null;
    // (o mouse preso, no navegador sem tela, pausa o jogo sozinho)
    Element.prototype.requestPointerLock = () => undefined;
    window.TREMEU = [];
    navigator.getGamepads = () => [window.PAD];
    navigator.vibrate = (ms) => (window.TREMEU.push(ms), true);
  });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const g = window.__game;
    let f = null;
    let t = performance.now();
    window.requestAnimationFrame = (q) => ((f = q), 0);
    g.needs.update = () => undefined;
    const V = g.player.position.constructor;
    const desenha = g.renderer.render.bind(g.renderer);
    const T = (window.T = {
      g, V,
      pronto: () => !!f,
      /** O relógio de mentira alcança o de verdade (a pausa espera um pouco antes de aceitar o botão). */
      alcanca() { t = Math.max(t, performance.now() + 500); T.quadros(1); },
      quadros(n, dt = 33) {
        g.renderer.render = () => undefined;
        for (let i = 0; i < n; i++) f((t += dt));
        g.renderer.render = desenha;
      },
      /** Um quadro desenhado; com `de` e `para`, visto dali. */
      quadro(de, para, fov = 45) {
        if (de) g.renderer.render = (s, c) => {
          if (c.isPerspectiveCamera && c.fov) (c.position.set(...de), c.lookAt(...para), (c.fov = fov), c.updateProjectionMatrix(), c.updateMatrixWorld());
          g.player.root.visible = true;
          desenha(s, c);
        };
        f((t += 1));
        if (de) f((t += 1));
        g.renderer.render = desenha;
        return { calls: g.renderer.info.render.calls, tri: g.renderer.info.render.triangles };
      },
      ate(ok, s = 60) { let k = 0; for (; k < s * 30 && !ok(); k++) T.quadros(1); return k / 30; },
      poe(x, y, z, olha) { g.player.standUp(); g.player.teleport(new V(x, y + 0.95, z)); g.city.prime(x, z); if (olha !== undefined) g.player.facing = olha; T.quadros(12); if (olha !== undefined) g.player.facing = olha; },
      /** As opções do objeto mais perto com esse nome. */
      de: (nome) => {
        const pe = g.player.feet();
        const it = g.ix.list.concat(g.servicos.interiores.dentro?.cena.itens ?? []).filter((i) => i.name === nome).sort((a, b) => a.pos.distanceTo(pe) - b.pos.distanceTo(pe))[0];
        return it?.actions() ?? [];
      },
      acao(nome, texto) { const a = T.de(nome).find((q) => q.label.includes(texto)); a?.run(); return a?.label ?? ''; },
      aviso: () => document.getElementById('hud-toast').textContent,
      dia(d, h = 9) { g.clock.minutes = (d * 24 + h) * 60; T.quadros(3); },
      /** Aperta botões do controle por uns quadros. */
      pad(botoes = [], eixos = [0, 0, 0, 0], quadros = 2) {
        window.PAD = { index: 0, connected: true, axes: eixos, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: botoes.includes(i), value: botoes.includes(i) ? 1 : 0 })), vibrationActuator: { playEffect: (_t, o) => (window.TREMEU.push(o), Promise.resolve()) } };
        T.quadros(quadros);
        window.PAD = { ...window.PAD, axes: [0, 0, 0, 0], buttons: window.PAD.buttons.map(() => ({ pressed: false, value: 0 })) };
        T.quadros(2);
      },
    });
  });
  await page.waitForFunction(() => T.pronto());
  const E = (f, a) => page.evaluate(f, a);
  let nf = 0;
  const foto = async (nome, de, para, fov) => {
    if (!FOTOS) return;
    const r = await E(([d, p, f]) => T.quadro(d, p, f), [de, para, fov]);
    await E((s) => (document.body.style.setProperty('--x', ''), document.querySelectorAll('.panel').forEach((p) => (p.style.visibility = s ? 'hidden' : ''))), !!de);
    await page.waitForTimeout(150);
    await page.screenshot({ timeout: 90000, path: `${FOTOS}/${String(++nf).padStart(2, '0')}-${nome}.png` });
    console.log(`       foto ${nome}: ${r.calls} desenhos, ${Math.round(r.tri / 1000)} mil triângulos`);
  };
  const F = 0.47;
  // o celular: aperta teclas e lê a tela
  await E(() => {
    T.tel = {
      le: () => T.g.aparelho.lendo,
      tecla(...t) { for (const q of t) T.g.aparelho.tecla(q); T.g.aparelho.update(0.02); return T.g.aparelho.lendo; },
      espera(s) { for (let i = 0; i < s * 20; i++) T.g.aparelho.update(0.05); return T.g.aparelho.lendo; },
      /** Anda na lista até o item com esse texto e confirma. */
      vai(texto) { const l = T.g.aparelho.lendo; const k = l.itens.findIndex((q) => q.includes(texto)); if (k < 0) return null; for (let i = l.i; i < k; i++) T.g.aparelho.tecla('baixo'); for (let i = l.i; i > k; i--) T.g.aparelho.tecla('cima'); return T.tel.tecla('ok'); },
      abre() { if (!T.g.aparelho.isOpen) T.g.aparelho.abre(); while (T.g.aparelho.lendo.titulo) T.tel.tecla('desliga'); return T.g.aparelho.lendo; },
      fecha() { T.g.aparelho.close(); T.quadros(2); },
    };
  });
  // clica na opção do menu com este texto
  const escolhe = (t) => E((t) => { const l = [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].find((q) => q.textContent.includes(t)); l?.querySelector('button').click(); T.quadros(2); return !!l; }, t);
  const opcoes = () => E(() => [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].map((q) => q.querySelector('.name').textContent));
  const fecha = () => E(() => { document.querySelector('.panel:not(.hidden) .leave')?.click(); T.quadros(2); });
  // passa a cena inteira, com a primeira resposta; tira fotos no começo e no meio
  const cena = async (nome) => {
    const aberta = () => E(() => T.g.palco.aberto || T.g.escola.historia.ocupada2 || !!T.g.escola.historia.cena);
    const abriu = await aberta();
    await E(() => T.quadros(40));
    if (nome) await foto(nome);
    for (let i = 0; i < 16 && (await aberta()); i++) {
      await page.waitForTimeout(330);
      const escolha = await E(() => { const t = document.querySelector('.conversa:not(.hidden)'); const o = t?.querySelector('.cv-opcoes button'); (o ?? t?.querySelector('.cv-pular'))?.click(); T.quadros(14); return !!o; });
      if (escolha && nome) await foto(`${nome}-resposta`);
    }
    await E(() => T.quadros(90));
    return abriu && !(await aberta());
  };
  const zera = () => E(() => { const g = T.g; g.wallet.addItem('celular'); g.celular.viuAjuda = true; g.wallet.cents = 50000; g.recados.update = () => undefined; T.quadros(3); T.tel.fecha(); T.dia(3, 10); });
  const matricula = () => E(() => { const e = T.g.escola; Object.assign(e, { matriculado: true, aula: true, desde: T.g.clock.minutes, visto: T.g.clock.minutes }); });
  const PARTES = {
    async perto() {
      await zera();
      await E(() => { const s = T.g.socorro.pos; T.poe(s.x + 1.6, T.g.cityData.pisoEm(s.x + 1.6, s.z) - 0.5, s.z, -1.5); });
      const a = await E(() => { T.acao('Dona Socorro', 'Conversar'); T.quadros(2); return T.g.amizade.lacos.socorro.v; });
      const o = await opcoes();
      confere('Dona Socorro: prosa, presente e saída', o.length >= 3 && a === 28, o);
      await foto('menu-de-amigo');
      await escolhe('conversa fora');
      confere('conversar aproxima, uma vez por dia', (await E(() => T.g.amizade.lacos.socorro.v)) === 31, await E(() => T.aviso()));
      await E(() => { T.acao('Dona Socorro', 'Conversar'); T.quadros(1); }); await escolhe('conversa fora');
      confere('de novo no mesmo dia não conta', (await E(() => T.g.amizade.lacos.socorro.v)) === 31);
      await E(() => { T.g.wallet.addItem('bolo'); T.g.wallet.addItem('cerveja'); T.acao('Dona Socorro', 'Conversar'); T.quadros(1); });
      await escolhe('presente'); await foto('presente');
      await escolhe('olo');
      confere('presente que adora vale 10', (await E(() => T.g.amizade.lacos.socorro.v)) === 41, await E(() => T.aviso()));
      await E(() => { T.acao('Dona Socorro', 'Conversar'); T.quadros(1); });
      const o2 = await opcoes(); await fecha();
      confere('só um presente por dia; já empresta dinheiro', !o2.some((q) => q.includes('presente')) && o2.some((q) => q.includes('emprestado')), o2);
      await E(() => { T.poe(-3.4, 0.47, 26.6, 0); T.dia(3, 11); });
      await E(() => { T.g.crime.bonde.ouviu = false; });
      const c = await E(() => { T.g.crime.bonde.ouviu = true; T.quadros(10); T.acao('Cadim', 'Conversar'); T.quadros(2); return T.g.amizade.conhece('cadim'); });
      confere('Cadim vira amigo depois da primeira conversa', c && (await opcoes()).length >= 3, await opcoes()); await fecha();
      const pg = await E(() => T.g.amizade.linhas().map((q) => q.titulo + (q.trancado ? ' (trancado)' : '')));
      confere('caderninho lista os seis e as quatro de fora da escola', pg.length === 10, pg);
    },
    async favores() {
      await zera();
      const p = await E(() => { const a = T.g.amizade; const l = a.lacos; const antes = [a.preco('ze', 1000), a.preco('catraca', 1000)]; l.ze.v = l.catraca.v = l.socorro.v = l.cadim.v = l.corisco.v = l.tonhao.v = 85; for (const q of Object.values(l)) (q.conhece = true), (q.falou = 3); return { antes, ze: a.preco('ze', 1000), cat: a.preco('catraca', 1000) }; });
      confere('desconto de amigo na bodega e na munição', p.antes.join() === '1000,1000' && p.ze === 900 && p.cat === 850, p);
      const m = await E(() => { const h = T.g.household; const r = h.rentDue; h.rentDue = T.g.clock.day - 3; const com = h.rentOwed(T.g.clock); T.g.amizade.lacos.socorro.v = 20; const sem = h.rentOwed(T.g.clock); h.rentDue = r; T.g.amizade.lacos.socorro.v = 85; return { com, sem }; });
      confere('Dona Socorro perdoa a multa', m.com < m.sem, m);
      await E(() => { T.poe(-3.4, 0.47, 26, 0); T.g.needs.fome = 20; T.g.amizade.menu('socorro', () => undefined); T.quadros(1); });
      await escolhe('pratinho'); confere('prato de comida', /galinha/.test(await E(() => T.aviso())), await E(() => T.aviso()));
      await E(() => { T.g.crime.sobe(2); T.g.amizade.menu('corisco', () => undefined); T.quadros(1); });
      const n = await E(() => T.g.crime.nivel); await escolhe('polícia');
      confere('Corisco tira uma estrela', (await E(() => T.g.crime.nivel)) === n - 1); await E(() => T.g.crime.acalma());
      const d = await E(() => { const v = T.g.garage.list[0]; T.poe(-30, 0.47, 5, 0); const o = T.g.amizade.m.traz(); return { n: o.length, nome: o[0]?.nome }; });
      confere('Cadim tem veículo para buscar', d.n > 0, d);
      if (d.n) {
        await E((nome) => { T.g.amizade.menu('cadim', () => undefined); T.quadros(1); }, d.nome); await escolhe('Traz'); await escolhe(d.nome);
        await page.waitForTimeout(6300);
        const l = await E((nome) => { T.quadros(20); const v = T.g.garage.list.find((q) => q.name === nome); const p = T.g.player.position; return { d: Math.hypot(v.position.x - p.x, v.position.z - p.z), z: v.position.z, msg: T.aviso() }; }, d.nome);
        confere('o veículo aparece na rua, do lado', l.d < 25 && Math.abs(l.z) < 4, l);
      }
      await E(() => { T.g.amizade.menu('ze', () => undefined); T.quadros(1); }); const c0 = await E(() => T.g.wallet.cents);
      await escolhe('emprestado'); const c1 = await E(() => T.g.wallet.cents);
      confere('empréstimo sem juros', c1 - c0 === 3000);
      await E(() => { T.g.amizade.menu('ze', () => undefined); T.quadros(1); }); await escolhe('Pagar');
      confere('paga e fica bem', (await E(() => T.g.wallet.cents)) === c0 && (await E(() => T.g.amizade.lacos.ze.deve)) === 0);
      const g = await E(() => { const a = T.g.amizade; const j = JSON.parse(JSON.stringify(a.guarda())); a.volta({}); const zero = a.lacos.ze.v; a.volta(j); return { zero, v: a.lacos.ze.v }; });
      confere('guarda e volta; jogo antigo começa do zero', g.zero === 28 && g.v >= 85, g);
    },
    async saidas() {
      await zera();
      await E(() => { for (const q of Object.values(T.g.amizade.lacos)) (q.conhece = true), (q.v = 40); T.g.crime.bonde.ouviu = T.g.crime.bonde.entrou = true; });
      const l = [['cadim', 'praia'], ['socorro', 'praca'], ['socorro', 'lagoa'], ['ze', 'jantar'], ['tonhao', 'praia'], ['corisco', 'mirante'], ['catraca', 'lagoa']];
      let d = 4;
      for (const [id, lugar] of l.filter((q) => !process.env.SO || process.env.SO.includes(q[1]))) {
        await E(([id, lugar, d]) => { T.dia(d, 12); const a = T.g.amizade; a.marca(id, lugar); const e = a.marcado(id); T.g.clock.minutes = (d * 24 + e.hora) * 60; const c = a.m.chao(lugar, id, true); T.poe(c.meio.x + Math.sin(c.ry) * 3, c.meio.y, c.meio.z + Math.cos(c.ry) * 3, c.ry + Math.PI); T.quadros(30); }, [id, lugar, d]);
        const e = await E(([id]) => { const n = T.g.amizade.nome(id); const y = T.g.player.feet().y - T.g.amizade.gente?.pos.y; return { esta: !!T.g.amizade.gente, rotulo: T.de(n).map((q) => q.label), y: +y?.toFixed(2) }; }, [id]);
        if (d === 4) await foto(`espera-${id}`);
        const r = await E(([id]) => { const v = T.g.amizade.lacos[id].v; T.acao(T.g.amizade.nome(id), T.g.amizade.nome(id)); T.quadros(4); return v; }, [id]);
        const ok = await cena(`${id}-${lugar}`);
        const v = await E(([id]) => T.g.amizade.lacos[id].v, [id]);
        confere(`${id} em ${lugar}: espera, conversa e aproxima`, e.esta && ok && v > r + 8, { ...e, ok, de: r, para: v });
        d++;
      }
    },
    async namoro() {
      await zera(); await matricula();
      await E(() => { const h = T.g.escola.historia; h.cap = 99; for (const q of ['livia', 'beatriz', 'rita']) T.g.escola.daTarde.cenas[q] = 3; T.g.escola.encrenca.rita.cena = 3; for (const id of ['livia', 'beatriz', 'rita']) Object.assign(h.lacos[id], { estado: 'namoro', v: 80, conversas: 9, saidas: 3 }); });
      const c = await E(() => ({ nomes: T.g.celular.contatos().map((q) => q.nome), pode: ['livia', 'beatriz', 'rita'].map((q) => T.g.escola.historia.podeLigar(q)) }));
      confere('as três entram na agenda', c.pode.every(Boolean) && ['Lívia', 'Beatriz', 'Rita'].every((n) => c.nomes.some((q) => q.includes(n))), c);
      await E(() => { T.g.meus.nasce('titania125', '#a01818', T.g.player.position.clone().set(-20, 0.6, 1), 0); T.dia(6, 13); T.g.amizade.chama('livia'); T.tel.abre(); T.tel.tecla('ok'); T.tel.vai('Mensagens'); T.tel.tecla('ok'); });
      await foto('convite'); await E(() => T.tel.fecha());
      const m = await E(() => { const a = T.g.amizade; const m = T.g.celular.mensagens.find((q) => q.pede?.startsWith('sair') && /livia/.test(JSON.stringify(q))); const r = T.g.celular.respostas(m); const t = r[0].faz(); return { t, n: r.length, e: a.marcado('livia') }; });
      confere('responde o convite e fica marcado', m.n === 2 && !!m.e, m);
      await E(() => { T.g.amizade.encontros = []; });
      let d = 7;
      for (const [id, lugar] of [['livia', 'praia'], ['beatriz', 'lagoa'], ['rita', 'jantar'], ['livia', 'moto'], ['beatriz', 'jantar']]) {
        await E(([id, lugar, d]) => { T.dia(d, 12); const a = T.g.amizade; a.marca(id, lugar); const e = a.marcado(id); T.g.clock.minutes = (d * 24 + e.hora) * 60; const c = a.m.chao(lugar, id, true); T.poe(c.meio.x + Math.sin(c.ry) * 3, c.meio.y, c.meio.z + Math.cos(c.ry) * 3, c.ry + Math.PI); if (lugar === 'moto') a.m.moto().place(T.g.player.position.clone().add({ x: 2, y: 0, z: 0 }), 0); T.quadros(30); }, [id, lugar, d]);
        const s = await E(([id]) => { const n = T.g.amizade.nome(id); const outra = id === 'rita' ? 'livia' : 'rita'; const l = T.g.escola.historia.lacos; l.livia.susp = l.beatriz.susp = l.rita.susp = 0; const r = T.acao(n, n); T.quadros(4); return { r, outra, cents: T.g.wallet.cents }; }, [id]);
        if (lugar === 'moto') { for (let i = 0; i < 12; i++) { await page.waitForTimeout(200); await E(() => T.quadros(5)); } }
        const ok = await cena(`${id}-${lugar}`);
        for (let i = 0; i < 8; i++) { await page.waitForTimeout(200); await E(() => T.quadros(5)); }
        const r = await E(([id, o]) => { const l = T.g.escola.historia.lacos; return { v: l[id].v, saiu: l[id].saiu, susp: l[o].susp, preso: !!T.g.amizade.cena, p: T.g.player.position.toArray().map(Math.round) }; }, [id, s.outra]);
        confere(`${id} em ${lugar}`, ok && r.saiu === d && r.susp > 0 && !r.preso, { ...s, ...r });
        d++;
      }
      // duas na mesma hora e no mesmo lugar
      await E((d) => { T.dia(d, 12); const a = T.g.amizade; a.marca('livia', 'praia'); a.marca('rita', 'praia'); T.g.clock.minutes = (d * 24 + 17) * 60; const c = a.m.chao('praia', 'livia', true); T.poe(c.meio.x + Math.sin(c.ry) * 3, c.meio.y, c.meio.z + Math.cos(c.ry) * 3, c.ry + Math.PI); T.quadros(30); const n = a.nome(a.gente.e.id); T.acao(n, n); T.quadros(4); }, d);
      const fl = await cena('flagra-na-praia');
      confere('duas no mesmo lugar: flagra', fl && (await E(() => ['livia', 'rita'].filter((q) => T.g.escola.historia.lacos[q].estado === 'magoada').length)) >= 1 && !(await E(() => T.g.escola.historia.fora)));
    },
    async furo() {
      await zera();
      await E(() => { const a = T.g.amizade; for (const q of Object.values(a.lacos)) (q.conhece = true), (q.v = 50), (q.falou = 3); T.g.crime.bonde.ouviu = true; T.poe(-8.6, 0.47, 18, 0); a.marca('cadim', 'praia'); });
      const av = await E(() => { T.dia(3, 16.1); T.quadros(40); return { a: T.g.amizade.avisos().map((q) => q.texto), t: T.aviso() }; });
      confere('avisa uma hora antes', /Lembrete|Cadim/.test(av.t) && av.a.length === 1, av); await foto('lembrete');
      const f = await E(() => { T.dia(3, 18.6); T.quadros(40); return { v: T.g.amizade.lacos.cadim.v, n: T.g.amizade.encontros.length, m: T.g.celular.mensagens.map((q) => q.nome + ': ' + q.texto) }; });
      confere('deu bolo: amizade cai e chega mensagem', f.v === 38 && !f.n && f.m.some((q) => q.startsWith('Cadim')), f);
      const s = await E(() => { T.dia(12, 9); T.quadros(40); return T.g.amizade.lacos.ze.v; });
      confere('sumiu mais de três dias: esfria devagar', s < 50 && s >= 20, s);
      const b = await E(() => { const v = T.g.amizade.lacos.ze.v; T.g.crime.loja.roubadas.add('bodega'); T.quadros(40); return [v, T.g.amizade.lacos.ze.v]; });
      confere('assaltou a bodega: Seu Zé não esquece', b[1] === Math.max(0, b[0] - 40), b);
    },
  };
  for (const k of so ?? Object.keys(PARTES)) await PARTES[k]().catch((e) => confere(`${k} até o fim`, false, e.message.slice(0, 500)));
  confere('sem erros no console', !erros.length, erros.slice(0, 5).join('\n'));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
