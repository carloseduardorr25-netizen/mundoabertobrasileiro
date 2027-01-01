// Imóveis: corretora, visita com o corretor, compra, prestação, móveis, tinta, garagem, laje e visitas.
// uso: node imoveis.cjs [parte,parte]   (sem nada, tudo)   partes: as chaves de PARTES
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
          const pr = g.servicos.interiores.dentro?.predio;
          if (de && pr) for (let i = 0; i < 12; i++) pr.prepara(c);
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
  // clica na opção do menu com este texto
  const escolhe = (t) => E((t) => { const l = [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].find((q) => q.textContent.includes(t)); l?.querySelector('button').click(); T.quadros(2); return !!l; }, t);
  const opcoes = () => E(() => [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].map((q) => q.querySelector('.name').textContent));
  const fecha = () => E(() => { document.querySelector('.panel:not(.hidden) .leave')?.click(); T.quadros(2); });
  /** Entra na casa (com o corretor, ou como dono) e fotografa cada cômodo dos dois cantos. */
  const entra = (id, dono) => E(([id, dono]) => { const { imoveis: im, servicos } = T.g; if (dono && !im.minha(id)) (T.g.wallet.cents = 9e6), im.compra(T.casa(id), false); im.m.interiores.larga(); T.quadros(2); if (!dono) im.visita = id; const s = im.servico(id); T.g.city.prime(s.portas[0].x, s.portas[0].z); im.m.interiores.poe(s, s.portas[0]); if (!dono) im.visita = id; T.quadros(6); return !!servicos.interiores.dentro; }, [id, dono]);
  const comodos = async (id, quais) => {
    const alas = await E(() => { const p = T.g.servicos.interiores.dentro; return Object.entries(p.predio.o.alas).map(([k, a]) => { const [x0, z0, x1, z1] = a.r; const y = a.y ?? 0; const h = a.h ?? 2.7; const q = (x, yy, z) => { const v = p.em(x, y + yy, z); return [v.x, v.y, v.z]; }; const m = 0.18; const t = q((x0 + x1) / 2, 0.75, (z0 + z1) / 2); return { k, a: [q(x0 + m, Math.min(2.3, h - 0.3), z1 - m), t], b: [q(x1 - m, Math.min(2.3, h - 0.3), z0 + m), t], pe: q((x0 + x1) / 2, 0, (z0 + z1) / 2) }; }); });
    for (const q of alas) {
      if (quais && !quais.includes(q.k)) continue;
      await E((p) => { T.g.player.standUp(); T.g.player.teleport(new T.V(p[0], p[1] + 0.95, p[2])); T.quadros(4); }, q.pe);
      await foto(`${id}-${q.k}-a`, ...q.a, 72);
      await foto(`${id}-${q.k}-b`, ...q.b, 72);
    }
  };
  await E(() => { T.dia(1, 10); T.g.clock.speed = 0; });
  await E(() => { const im = T.g.imoveis; T.casa = (id) => { const q = im.minha(id)?.c; if (q) return q; const nova = im.nova.call({ minhas: new Map() }, id); return nova.c; }; });
  const PARTES = {
    async casas() {
      for (const id of (process.env.CASAS ?? 'quitinete,morro,quintal,praia,luxo').split(',')) {
        confere(`${id}: entra`, await entra(id, !!process.env.DONO));
        await comodos(id, process.env.SALAS?.split(','));
      }
    },
    async rua() {
      const casas = await E(() => T.g.servicos.lista.filter((s) => s.id >= 147 && s.id <= 152).map((s) => ({ id: s.id, nome: s.nome, p: s.portas[0], n: s.portas.length })));
      confere('seis portas novas', casas.length === 6 && casas.every((c) => c.n === 1), casas.map((c) => c.nome));
      for (const { id, nome, p } of casas) {
        const [c, n] = [Math.cos(p.ang), Math.sin(p.ang)];
        await E((p) => T.poe(p.x + Math.cos(p.ang) * 2, p.y - 0.3, p.z + Math.sin(p.ang) * 2, 0), p);
        await E(() => T.quadros(60));
        await foto(`rua-${id}`, [p.x + c * 13 - n * 5, p.y + 3.2, p.z + n * 13 + c * 5], [p.x, p.y + 2, p.z], 62);
        const a = await E((nome) => T.de(nome).map((q) => q.label), nome);
        confere(`${nome}: na porta`, id === 147 ? a[0] === 'Entrar' || a[0] === 'Abrir a porta' : a[0] === 'Ler a placa', a);
      }
    },
    async corretora() {
      await E(() => { const im = T.g.imoveis; T.poe(0, 0, 14); const s = im.corretora; im.m.interiores.poe(s, s.portas[0]); T.quadros(8); });
      const q = (a) => E((a) => a.map(([x, y, z]) => { const v = T.g.servicos.interiores.dentro.em(x, y, z); return [v.x, v.y, v.z]; }), a);
      let [a, b] = await q([[3.2, 2.0, -0.8], [-1.6, 1.0, -6]]);
      await foto('corretora', a, b, 66);
      [a, b] = await q([[1.2, 1.6, -3.2], [-4, 1.5, -3.9]]);
      await foto('corretora-fotos', a, b, 60);
      await E(() => { const v = T.g.servicos.interiores.dentro.em(1.6, 0.95, -4.3); T.g.player.teleport(v); T.quadros(4); T.acao('Atendente', 'casas') || T.acao('Seu Valdir', 'casas'); T.quadros(2); });
      const o = await opcoes();
      confere('o corretor mostra as cinco casas', o.length === 6, o);
      await foto('lista');
      await escolhe('Quitinete'); await foto('uma-casa');
      confere('visitar, à vista, em parcelas e mapa', (await opcoes()).length === 4, await opcoes());
      confere('leva para visitar', await escolhe('Visitar'));
      await page.waitForTimeout(900); await E(() => T.quadros(30)); await page.waitForTimeout(900);
      const v = await E(() => { T.quadros(10); return { v: T.g.imoveis.visita, d: T.g.servicos.interiores.dentro?.s.nome }; });
      confere('dentro da quitinete com o corretor', v.v === 'quitinete' && v.d === 'Quitinete do Centro', v);
      await foto('visita');
      confere('o corretor vende ali mesmo', (await E(() => (T.acao('Seu Valdir', 'Comprar'), T.quadros(2)), 0), (await opcoes()).length === 2), await opcoes());
      await escolhe('vista');
      confere('sem dinheiro não compra', await E(() => !T.g.imoveis.minha('quitinete')), await E(() => T.aviso()));
      await E(() => { T.g.wallet.cents = 60000; T.acao('Seu Valdir', 'Comprar'); T.quadros(2); });
      await escolhe('Entrada');
      const c = await E(() => { T.quadros(6); const q = T.g.imoveis.minha('quitinete'); return { d: q?.divida, din: T.g.wallet.cents, dentro: !!T.g.servicos.interiores.dentro, v: T.g.imoveis.visita }; });
      confere('comprou com entrada e dez parcelas', c.d?.faltam === 10 && c.din === 15000 && c.dentro && !c.v, c);
    },
    async compra() {
      const r = await E(() => {
        const { imoveis: im, clock, wallet, household } = T.g; wallet.cents = 9e6;
        const tinha = im.dividas().length; // (a parte da corretora já deixa uma em parcelas)
        im.compra(T.casa('morro'), true); im.compra(T.casa('luxo'), false); T.quadros(3);
        const d0 = im.dividas().length - tinha; im.mora('luxo'); T.quadros(3);
        const pausa = household.pausado; const rent0 = household.rentDue;
        T.dia(clock.day + 8, 10); T.quadros(20);
        const deve = im.deve(clock).map((q) => q.texto);
        const aluguel = household.rentDue - rent0;
        const contas = im.contas().map((c) => [c.casa, c.qual, c.bill?.value ?? c.bill]);
        const j = JSON.parse(JSON.stringify(T.g.salvo.foto()));
        T.dia(clock.day + 16, 10); T.quadros(20);
        const perdeu = !im.minha('morro'); const fica = !!im.minha('luxo');
        T.g.salvo.aplica(j); T.quadros(5);
        return { d0, pausa, aluguel, deve, contas, perdeu, fica, voltou: !!im.minha('morro') && im.moro === 'luxo' && im.minha('morro').divida.faltam === 10 };
      });
      confere('duas casas, uma em parcelas', r.d0 === 1);
      confere('morando na sua, o aluguel para', r.pausa && r.aluguel === 8, r.aluguel);
      confere('chega conta e parcela', r.deve.length >= 3, r.deve);
      confere('muito atraso perde só aquela casa', r.perdeu && r.fica);
      confere('o jogo salvo traz as casas de volta', r.voltou);
      const l = await E(() => { const s = T.g.servicos.lista.find((q) => q.tipo === 'loterica'); T.dia(8, 10); T.g.imoveis.m.interiores.larga(); T.g.imoveis.m.interiores.poe(s, s.portas[0]); T.quadros(5); return T.g.servicos.interiores.dentro.cena.itens.map((i) => i.name); });
      const abriu = await E(() => { for (const i of T.g.servicos.interiores.dentro.cena.itens) { const a = i.actions().find((q) => /conta/i.test(q.label)); if (a) { a.run(); T.quadros(2); return a.label; } } return ''; });
      const o = await opcoes();
      confere('a lotérica recebe a parcela e as contas das casas', !!abriu && o.some((q) => /parcela/i.test(q)), [abriu, o]);
      await foto('loterica');
      const faltam = () => E(() => [...T.g.imoveis.minhas.values()].reduce((q, c) => q + (c.divida?.faltam ?? 0), 0));
      const n = await faltam();
      await escolhe('arcela');
      confere('parcela paga', (await faltam()) === n - 1, await E(() => T.aviso()));
    },
    async moveis() {
      await entra('morro', true);
      const dentro = (x, y, z) => E(([x, y, z]) => { const v = T.g.servicos.interiores.dentro.em(x, y, z); return [v.x, v.y, v.z]; }, [x, y, z]);
      const vistas = async (n) => foto(n, await dentro(2.6, 2.1, -0.5), await dentro(-1.4, 0.8, -3), 74);
      await vistas('sala-antes');
      for (const [v, n] of [['sofa', 2], ['tv', 2], ['som', 2], ['cama', 2], ['geladeira', 1], ['quadro3', 2]]) {
        await E(([v, n]) => { T.g.wallet.cents = 9e6; T.g.imoveis.poeMovel('morro', v, n, 1000); }, [v, n]);
        await page.waitForTimeout(1500); await E(() => T.quadros(20));
      }
      await E(() => T.g.imoveis.poeTinta('morro', 'sala', 3)); await page.waitForTimeout(1500); await E(() => T.quadros(20));
      const m = await E(() => ({ m: T.g.imoveis.minha('morro').moveis, t: T.g.imoveis.minha('morro').tintas, d: T.g.servicos.interiores.dentro?.s.nome }));
      confere('móveis e tinta trocados, sem sair de casa', m.m.sofa === 2 && m.m.tv === 2 && m.t.sala === 3 && m.d === 'Casa do Morro', m);
      await vistas('sala-depois');
      await E(() => { T.acao('Chaveiro', 'uidar') || T.de('Chaveiro')[0]?.run(); T.quadros(2); });
      confere('chaveiro abre a casa', (await opcoes()).length >= 4, await opcoes()); await foto('chaveiro');
      await escolhe('Arrumar'); await foto('arrumar'); await fecha();
    },
    async visitas() {
      await entra('quintal', true);
      await E(() => { const { amizade } = T.g; T.dia(2, 15); amizade.lacos.socorro.v = 60; amizade.lacos.cadim.v = 60; amizade.conhece = () => true; });
      const l = await E(() => { T.g.imoveis.visitas.convida('quintal'); T.quadros(2); const q = document.querySelector('.panel:not(.hidden)'); const t = q?.textContent ?? ''; q?.querySelector('.panel-close')?.click(); T.quadros(2); return t; });
      confere('amigos podem vir', l.includes('Socorro') && l.includes('Cadim'), l);
      await E(() => T.g.imoveis.visitas.chega('quintal', 'cadim')); await page.waitForTimeout(1500); await E(() => T.quadros(20));
      const v = await E(() => { T.acao('Cadim', 'Conversar'); T.quadros(2); return { a: T.g.imoveis.visitas.atual, t: T.aviso(), v: T.g.amizade.lacos.cadim.v }; });
      confere('Cadim está na sala e comenta', v.a?.quem === 'cadim' && v.v > 60, v);
      const p = await E(() => { const q = T.g.servicos.interiores.dentro; const a = q.em(3.0, 1.7, -0.6), b = q.em(0, 1, -2.4); return [[a.x, a.y, a.z], [b.x, b.y, b.z]]; });
      await foto('visita-do-cadim', ...p, 66);
      await E(() => { T.g.servicos.interiores.volta(); T.quadros(5); });
      confere('foi embora quando você saiu', await E(() => !T.g.imoveis.visitas.atual));
    },
    async garagem() {
      await entra('luxo', true); await entra('quintal', true);
      const r = await E(() => { const { imoveis: im, garage, bike } = T.g; im.m.interiores.volta(); T.quadros(5); const p = im.garagens.portao('quintal'); const onde = im.garagens.rua.naRua(p); T.poe(onde.x, onde.y - 0.9, onde.z); bike.place(onde, 0); bike.enter(); T.quadros(4); const a = garage.extra(bike); a?.run(); return a?.label; });
      confere('de bicicleta na frente do portão', r === 'Guardar na garagem', r);
      await page.waitForTimeout(1500); await E(() => T.quadros(20));
      const g = await E(() => ({ g: T.g.bike.guardado, d: T.g.servicos.interiores.dentro?.s.nome, vis: T.g.bike.group.visible }));
      confere('guardada, e você lá dentro', g.g && g.d === 'Casa com Quintal' && g.vis, g);
      const q = await E(() => { const q = T.g.servicos.interiores.dentro; const a = q.em(6.7, 2.1, -5.9), b = q.em(4.8, 0.5, -2.2); return [[a.x, a.y, a.z], [b.x, b.y, b.z]]; });
      await foto('garagem', ...q, 72);
      const j = await E(() => { const j = JSON.parse(JSON.stringify(T.g.salvo.foto())); T.g.imoveis.garagens.limpa(); T.g.salvo.aplica(j); T.quadros(5); return { g: T.g.bike.guardado }; });
      confere('guardada também no jogo salvo', j.g, j);
      await entra('quintal', true);
      await page.waitForTimeout(1500);
      const s = await E(() => { T.acao(T.g.bike.name, 'Sair'); return T.g.servicos.interiores.dentro.cena.itens.map((i) => i.name).includes(T.g.bike.name); });
      await page.waitForTimeout(1500); await E(() => T.quadros(20));
      const f = await E(() => ({ g: T.g.bike.guardado, d: !!T.g.servicos.interiores.dentro, dirige: T.g.garage.driving === T.g.bike, y: T.g.bike.position.y, pai: T.g.bike.group.parent === T.g.scene }));
      confere('sai pedalando na rua', s && !f.g && !f.d && f.dirige && f.pai, f);
      await foto('saiu-da-garagem');
    },
    async hotel() {
      const hoteis = (process.env.HOTEIS ?? '16,74').split(',').map(Number);
      for (const id of hoteis) {
        const nome = await E((id) => { const { servicos, imoveis: im } = T.g; im.m.interiores.larga(); T.quadros(2); const s = servicos.lista.find((q) => q.id === id); T.g.city.prime(s.portas[0].x, s.portas[0].z); im.m.interiores.poe(s, s.portas[0]); T.g.hotel.atual = null; T.g.hotel.cafe = -1; T.quadros(10); return s.nome; }, id);
        if (process.env.SO !== 'usos') await comodos(`hotel${id}`, process.env.SALAS?.split(','));
        if (process.env.SO === 'fotos') continue;
        // recepção: três quartos e a chave
        await E(() => { T.dia(3, 21); T.g.wallet.cents = 30000; const v = T.g.servicos.interiores.dentro.em(-1.4, 0.95, -4.9); T.g.player.teleport(v); T.quadros(4); const p = T.g.servicos.interiores.dentro; T.acao(p.s.dono, 'quarto'); T.quadros(2); });
        const o = await opcoes();
        confere(`${nome}: três quartos no balcão`, o.length === 3, o);
        await foto(`recepcao${id}`);
        await escolhe('Suíte');
        const c = await E(() => ({ q: T.g.hotel.atual?.quarto, din: T.g.wallet.cents, a: T.aviso() }));
        confere(`${nome}: pegou a chave da suíte`, c.q === 'suite' && c.din === 22000, c);
        // elevador
        const el = await E(() => {
          const p = T.g.servicos.interiores.dentro; const eu = T.g.player;
          eu.teleport(p.em(2.8, 0.95, -9.1)); T.quadros(6);
          const b = T.acao('Painel do elevador', 'Subir'); const s = T.ate(() => eu.position.y - p.origem.y > 3.7, 12); T.quadros(120);
          return { b, s, y: +(eu.position.y - p.origem.y).toFixed(2), chao: eu.grounded };
        });
        confere(`${nome}: o elevador sobe`, el.y > 4 && el.s < 9 && el.chao, el);
        await foto(`saindo-do-elevador${id}`);
        await E(() => { T.g.player.teleport(T.g.servicos.interiores.dentro.em(-3.4, 4.65, -7.05)); T.quadros(150); });
        await foto(`corredor${id}`, ...(await E(() => { const p = T.g.servicos.interiores.dentro; const q = (x, y, z) => { const v = p.em(x, y, z); return [v.x, v.y, v.z]; }; return [q(-2.4, 5.4, -7.05), q(5, 4.7, -7.1)]; })), 60);
        const pt = await E(() => {
          const p = T.g.servicos.interiores.dentro; const eu = T.g.player; const n = p.s.id === 16 ? 3 : 2;
          eu.teleport(p.em(-8.2, 3.7 + 0.95, -6.9)); T.quadros(4);
          const alheia = T.de(`Quarto ${n}01`).map((a) => a.label);
          eu.teleport(p.em(-2.15, 3.7 + 0.95, -7.2)); T.quadros(4);
          const minha = T.de(`Quarto ${n}03`).map((a) => a.label);
          const anda = () => { eu.teleport(p.em(-2.15, 3.7 + 0.95, -7.2)); eu.facing = Math.PI; T.g.cam.yaw = 0; T.g.input.keys?.add?.('KeyW'); };
          T.acao(`Quarto ${n}03`, 'chave'); T.quadros(30);
          const ray = T.g.physics.world.castRay({ origin: p.em(-2.15, 4.7, -7.2), dir: { x: 0, y: 0, z: -1 } }, 3, true, undefined, undefined, undefined, undefined, (q) => q.handle !== eu.collider.handle)?.timeOfImpact ?? 99;
          return { alheia, minha, ray };
        });
        confere(`${nome}: só a chave certa abre`, pt.alheia[0] === 'Bater na porta' && pt.minha[0]?.startsWith('Abrir com a chave') && pt.ray > 2, pt);
        await foto(`porta-aberta${id}`);
        // na suíte: telefone, banheira e cama
        await E(() => { const p = T.g.servicos.interiores.dentro; T.g.player.teleport(p.em(-4.6, 3.7 + 0.95, -9.8)); T.quadros(100); T.acao('Telefone do quarto', 'serviço'); T.quadros(2); });
        await foto(`servico-de-quarto${id}`);
        await escolhe('Misto'); await E(() => T.quadros(320));
        const chegou = await E(() => T.aviso());
        const comeu = await E(() => { T.g.needs.fome = 30; const a = T.acao('Telefone do quarto', 'Receber'); T.quadros(8); return { a, f: T.g.comer.filmando }; });
        confere(`${nome}: serviço de quarto chega e se come na mesa`, comeu.f, [chegou, comeu]);
        await E(() => { T.ate(() => !T.g.comer.filmando, 90); });
        const banho = await E(() => { const p = T.g.servicos.interiores.dentro; T.g.needs.higiene = 10; T.g.player.standUp(); T.g.player.teleport(p.em(-5.6, 3.7 + 0.95, -8.8)); T.quadros(4); return T.acao('Banheira', 'banho'); });
        await page.waitForTimeout(2500); await E(() => T.quadros(20));
        confere(`${nome}: banheira`, !!banho && (await E(() => T.g.needs.higiene)) > 90, await E(() => T.aviso()));
        const cama = await E(() => { const p = T.g.servicos.interiores.dentro; T.g.player.teleport(p.em(-4.6, 3.7 + 0.95, -11.6)); T.quadros(4); T.g.needs.energia = 10; T.acao('Cama do hotel', 'Deitar'); T.quadros(20); return T.acao('Cama do hotel', 'Dormir'); });
        await page.waitForTimeout(3500); await E(() => T.quadros(30));
        const d = await E(() => ({ h: T.g.clock.hour, dia: T.g.clock.day, e: T.g.needs.energia, a: T.aviso(), q: T.g.hotel.em(T.g.servicos.interiores.dentro.s.id) }));
        confere(`${nome}: dormiu e acordou no quarto`, !!cama && d.dia === 4 && d.h < 7 && d.q === 'suite', d);
        await E(() => { const p = T.g.servicos.interiores.dentro; T.g.player.standUp(); T.g.player.teleport(p.em(-3.4, 3.7 + 0.95, -15.3)); T.quadros(10); });
        const vista = await E(() => { const p = T.g.servicos.interiores.dentro; const q = (x, y, z) => { const v = p.em(x, y, z); return [v.x, v.y, v.z]; }; return [q(-3.4, 5.5, -14.0), q(-2.6, 4.4, -22)]; });
        await foto(`vista${id}`, ...vista, 65);
        // café no salão
        await E(() => { const p = T.g.servicos.interiores.dentro; T.g.clock.minutes = (4 * 24 + 7) * 60; T.g.player.teleport(p.em(8.35, 0.95, -7.3)); T.quadros(60); T.g.needs.fome = 30; T.acao('Café da manhã', 'Servir'); T.quadros(150); });
        await foto(`cafe${id}`);
        const k = await E(() => { const f = T.g.comer.filmando; T.ate(() => !T.g.comer.filmando, 90); T.g.player.standUp(); T.quadros(4); T.acao('Café da manhã', 'Servir'); return { f, de: T.aviso(), fome: T.g.needs.fome }; });
        confere(`${nome}: café da manhã uma vez por dia`, k.f && k.fome > 45 && k.de.includes('já tomou'), k);
        const j = await E(() => { const j = JSON.parse(JSON.stringify(T.g.salvo.foto())); const id = T.g.servicos.interiores.dentro.s.id; T.g.hotel.atual = null; T.g.salvo.aplica(j); T.quadros(3); const volta = T.g.hotel.atual?.quarto; T.dia(4, 13); T.quadros(3); return { volta, depois: T.g.hotel.em(id) }; });
        confere(`${nome}: jogo salvo guarda a chave, e ela vence ao meio-dia`, j.volta === 'suite' && !j.depois, j);
      }
    },
    async negocios() {
      const vai = (id, x, z, h = 11) => E(([id, x, z, h]) => { const { servicos, imoveis: im } = T.g; im.m.interiores.larga(); T.dia(3, h); const s = servicos.lista.find((q) => q.id === id); T.g.city.prime(s.portas[0].x, s.portas[0].z); im.m.interiores.poe(s, s.portas[0]); T.g.player.teleport(servicos.interiores.dentro.em(x, 0.95, z)); T.quadros(30); }, [id, x, z, h]);
      const q = (a) => E((a) => a.map(([x, y, z]) => { const v = T.g.servicos.interiores.dentro.em(x, y, z); return [v.x, v.y, v.z]; }), a);
      // banca na praça
      await E(() => { T.dia(3, 10); T.poe(653.6, T.g.cityData.pisoEm(653.6, -20), -20, Math.PI / 2); T.quadros(90); });
      const y0 = await E(() => T.g.cityData.pisoEm(657, -20));
      await foto('banca', [650.8, y0 + 2.1, -15.6], [657, y0 + 1.3, -20.4], 50);
      await foto('banca-perto', [653.4, y0 + 1.7, -20.6], [657.2, y0 + 1.35, -20], 60);
      const b = await E(() => ({ v: T.de('Seu Hélio').map((a) => a.label), c: T.de('Caixa do negócio').map((a) => a.label) }));
      confere('a banca atende e está à venda', b.v[0] === 'Comprar' && b.c[0] === 'Comprar este negócio', b);
      await E(() => { T.g.wallet.cents = 1000; T.acao('Caixa do negócio', 'Comprar'); T.quadros(2); });
      confere('oferta com preço', (await opcoes())[0].includes('2.500'), await opcoes());
      await escolhe('Comprar:');
      confere('sem dinheiro não compra', !(await E(() => T.g.negocios.meus.size)), await E(() => T.aviso()));
      await E(() => { T.g.wallet.cents = 9e6; T.acao('Caixa do negócio', 'Comprar'); T.quadros(2); }); await escolhe('Comprar:');
      confere('com dinheiro, a banca é sua', await E(() => T.g.negocios.tem(154) && T.g.wallet.cents === 8750000), await E(() => T.aviso()));
      // lava-jato por dentro e por fora
      const p = await E(() => T.g.servicos.lista.find((q) => q.id === 153).portas[0]);
      await E((p) => { T.poe(p.x + Math.cos(p.ang) * 5, p.y, p.z + Math.sin(p.ang) * 5, 0); T.quadros(60); }, p);
      await foto('lavajato-rua', [p.x + 3, p.y + 3, p.z + 14], [p.x, p.y + 2.2, p.z], 55);
      await vai(153, 0, -4.2);
      await foto('lavajato', ...(await q([[5.6, 2.6, -0.8], [-1.6, 0.9, -5.4]])), 66);
      await foto('lavajato-2', ...(await q([[-5.8, 2.3, -1.0], [1, 0.9, -6]])), 66);
      await page.waitForTimeout(2300);
      const lv = await E(() => { const pt = T.g.servicos.interiores.dentro.s.portas[0]; const v = T.g.bike; v.body.setTranslation({ x: pt.x + 1, y: pt.y + 0.6, z: pt.z + 6 }, true); T.quadros(4); const a = T.acao('Biu', 'Lavar'); return a; });
      await page.waitForTimeout(2300); await E(() => T.quadros(10));
      confere('lava o veículo parado na porta', !!lv && /capô|loja|passarinho/.test(await E(() => T.aviso())), [lv, await E(() => T.aviso())]);
      // sorveteria: comprar e cuidar
      await vai(25, 2.4, -3.8);
      await foto('sorveteria', ...(await q([[-2.6, 2.1, -1.2], [2.2, 1.1, -5.6]])), 66);
      await E(() => { T.acao('Caixa do negócio', 'Comprar'); T.quadros(2); }); await escolhe('Comprar:');
      confere('sorveteria comprada por dentro', await E(() => T.g.negocios.tem(25)));
      await foto('sorveteria-minha', ...(await q([[-0.4, 1.9, -3.2], [2.6, 1.5, -6.6]])), 60);
      // os dias passam
      const d = await E(() => {
        const n = T.g.negocios.meus.get('sorveteria'); const r = Math.random; Math.random = () => 0.5;
        const { clock } = T.g; const cx = [];
        for (let i = 0; i < 3; i++) { T.dia(clock.day + 1, 11); T.quadros(3); cx.push(n.caixa); }
        const cuidado = n.fama; n.fama = 0; const a0 = n.caixa; T.dia(clock.day + 1, 11); T.quadros(3); const ruim = n.caixa - a0;
        n.fama = 1; const a1 = n.caixa; T.dia(clock.day + 1, 11); T.quadros(3); const bom = n.caixa - a1;
        T.dia(clock.day + 4, 11); T.quadros(3); const seco = n.estoque; const a2 = n.dias.at(-1);
        Math.random = r;
        return { cx, cuidado, ruim, bom, seco, a2, av: T.g.negocios.avisos().map((q) => q.texto) };
      });
      confere('o lucro cai no caixa todo dia', d.cx[0] > 0 && d.cx[1] > d.cx[0] && d.cx[2] > d.cx[1], d.cx);
      confere('com fama boa rende muito mais que abandonado', d.bom > d.ruim * 2, [d.bom, d.ruim]);
      confere('sem mercadoria quase não vende', d.seco === 0 && d.a2.entrou < 15000 && d.av.some((t) => t.startsWith('Sem mercadoria')), d);
      await vai(25, 2.4, -3.8);
      await E(() => { const n = T.g.negocios.meus.get('sorveteria'); n.problema = null; T.g.negocios.complica(n, 'quebrou'); T.acao('Caixa do negócio', 'Cuidar'); T.quadros(2); });
      const o = await opcoes();
      confere('o caixa mostra dinheiro, problema, mercadoria e contas', o.some((t) => t.startsWith('Buscar')) && o.some((t) => t.startsWith('Chamar o técnico')) && o.some((t) => t.startsWith('Repor')), o);
      await foto('cuidar');
      const antes = await E(() => [T.g.wallet.cents, T.g.negocios.meus.get('sorveteria').caixa]);
      await escolhe('Buscar');
      confere('o dinheiro vai para o bolso', await E((a) => T.g.wallet.cents === a[0] + a[1] && !T.g.negocios.meus.get('sorveteria').caixa, antes));
      await E(() => { T.acao('Caixa do negócio', 'Cuidar'); T.quadros(2); }); await escolhe('Chamar o técnico');
      await E(() => { T.acao('Caixa do negócio', 'Cuidar'); T.quadros(2); }); await escolhe('Repor');
      const c = await E(() => { const n = T.g.negocios.meus.get('sorveteria'); return { p: n.problema, e: n.estoque }; });
      confere('técnico conserta e a mercadoria volta', !c.p && c.e === 7, c);
      const f = await E(() => { const { negocios: g, clock } = T.g; const n = g.meus.get('sorveteria'); g.complica(n, 'faltou'); T.quadros(4); const some = !T.g.servicos.interiores.dentro.pessoas.find((q) => q.o.jeito === 'atende').aqui; const m = Math.random; Math.random = () => 0.9; T.dia(clock.day + 1, 11); T.quadros(3); const passou = !n.problema; g.complica(n, 'fiscal'); T.dia(clock.day + 3, 11); T.quadros(3); Math.random = m; return { some, passou, fechou: n.fechado }; });
      confere('funcionário que falta some do balcão e volta no outro dia; fiscal fecha depois de três dias', f.some && f.passou && f.fechou, f);
      await vai(25, 2.4, -3.8); await E(() => { T.acao('Caixa do negócio', 'Cuidar'); T.quadros(2); }); await escolhe('Pagar a multa');
      confere('multa paga abre de novo', !(await E(() => T.g.negocios.meus.get('sorveteria').fechado)));
      const j = await E(() => { const j = JSON.parse(JSON.stringify(T.g.salvo.foto())); T.g.negocios.meus.clear(); T.g.salvo.aplica(j); T.quadros(3); const n = T.g.negocios.meus; return { n: [...n.keys()], dias: n.get('sorveteria')?.dias.length, mapa: T.g.bigMap.servicos.filter((q) => q.nome === 'Seu negócio').length }; });
      confere('jogo salvo e mapa guardam os negócios', j.n.join() === 'banca,sorveteria' && j.dias === 7 && j.mapa === 2, j);
      // a pousada: dono dorme de graça
      await E(() => { T.g.wallet.cents = 2e6; const g = T.g.negocios; g.mostra(); T.quadros(2); });
      await escolhe('Pousada'); await escolhe('Comprar:');
      await vai(74, -2.4, -4.9);
      const h = await E(() => { const pl = T.g.servicos.interiores.dentro; T.acao(pl.s.dono, 'quarto'); T.quadros(2); return T.g.negocios.tem(74); });
      const oh = await opcoes();
      confere('dono da pousada dorme de graça', h && oh[2]?.includes('é da casa'), oh);
      await foto('pousada-minha');
    },
    async laje() {
      await entra('morro', true);
      await E(() => T.g.imoveis.sobeNaLaje()); await page.waitForTimeout(2300); await E(() => T.quadros(30));
      const r = await E(() => { const p = T.g.player.position; return { alto: T.g.imoveis.naRua.noAlto(p), y: p.y, chao: T.g.player.grounded }; });
      confere('em pé na laje', r.alto && r.chao, r);
      await foto('laje');
      // (o chão tem de ser firme na laje inteira, também nas cadeiras e na beira de olhar a cidade)
      const fura = await E(() => {
        const F = T.g.physics, R = F.R, p = T.g.player, fora = [];
        const [c, n] = [Math.cos(1.43), Math.sin(1.43)];
        for (let u = -3.6; u <= 3.6; u += 0.6) for (let v = -2.7; v <= 2.7; v += 0.6) {
          const h = F.world.castRay(new R.Ray({ x: 243.5 + c * u - n * v, y: 26, z: -292 + n * u + c * v }, { x: 0, y: -1, z: 0 }), 30, true, undefined, undefined, p.collider);
          if (!h || 26 - h.timeOfImpact < 23) fora.push([u.toFixed(1), v.toFixed(1)]);
        }
        return fora;
      });
      confere('chão firme na laje inteira', !fura.length, fura.slice(0, 5));
      await foto('laje-toda', [249.5, 27.5, -285], [243, 23.6, -292.5], 60);
      await foto('laje-da-rua', [261.5, 21, -277], [243.5, 21, -290], 50);
      await E(() => { T.g.wallet.addItem('carne'); T.g.needs.fome = 20; T.acao('Churrasqueira', 'churrasco'); }); await page.waitForTimeout(2500); await E(() => T.quadros(10));
      confere('churrasco mata a fome', (await E(() => T.g.needs.fome)) > 60, await E(() => T.aviso()));
      await E(() => T.acao('Alçapão da laje', 'Descer')); await page.waitForTimeout(1100); await E(() => T.quadros(30));
      confere('desceu para dentro de casa', await E(() => T.g.servicos.interiores.dentro?.s.nome === 'Casa do Morro'));
    },
  };
  for (const [nome, fn] of Object.entries(PARTES)) if (!so || so.includes(nome)) await fn();
  confere('sem erros', erros.length === 0, erros.slice(0, 4));
  console.log(falhas ? `${falhas} FALHARAM` : 'TUDO CERTO');
  await browser.close();
  process.exit(falhas ? 1 : 0);
})();
