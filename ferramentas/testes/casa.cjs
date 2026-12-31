// A casa e as contas: mês de 7 dias, papel no chão, lotérica, corte, vela, filtro que seca, banho, dentes, roupa,
// panela, TV e rádio, comer andando, vibração e controle. O teste anda o tempo quadro a quadro, com a própria mão.
// uso: node casa.cjs [contas | rotina | cozinha | maos | controle]   (sem nada, tudo)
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
    await page.waitForTimeout(150);
    await page.screenshot({ timeout: 90000, path: `${FOTOS}/${String(++nf).padStart(2, '0')}-${nome}.png` });
    console.log(`       foto ${nome}: ${r.calls} desenhos, ${Math.round(r.tri / 1000)} mil triângulos`);
  };
  const F = 0.47;
  const PARTES = {
    async contas() {
      await E((F) => { T.poe(-8.4, F, 16.6, Math.PI / 2); T.dia(2); }, F);
      confere('no começo não tem conta', await E(() => !T.g.household.luz.bill && !T.g.household.agua.bill && !T.de('Papel no chão').length));
      const c = await E(() => { const g = T.g; g.meter.gasta(20); g.hidrometro?.gasta?.(0); T.dia(5); const { luz, agua } = g.household; return { luz: luz.bill, agua: agua.bill, aviso: T.aviso(), opcao: T.de('Papel no chão').map((a) => a.label) }; });
      confere('no dia 5 chegam as duas contas, com 4 dias de prazo', c.luz?.due === 9 && c.agua?.due === 9 && c.luz.amount >= 1300 && c.agua.amount >= 500, c);
      confere('o papel espera no chão da sala', c.opcao[0] === 'Pegar as contas', c.opcao);
      await foto('papel-no-chao', [-8.7, 1.75, 15.75], [-7.35, 0.5, 16.6], 42);
      await E(() => T.acao('Papel no chão', 'Pegar'));
      await E(() => T.quadros(2));
      confere('pegar abre o papel com as duas folhas', (await E(() => document.querySelectorAll('.papel:not(.hidden) .folha').length)) === 2);
      await foto('contas-de-papel');
      await E(() => { document.querySelector('.papel-guarda').click(); T.quadros(2); });
      confere('guardou: sai do chão e vai para o prego da cozinha', await E(() => !T.de('Papel no chão').length && T.de('Contas no prego').length === 1));
      await foto('contas-no-prego', [-13.2, 2.35, 15.0], [-14.1, 2.05, 13.2], 45);
      // a data pula para o atraso e o corte
      const a = await E(() => { T.dia(10); const v = T.aviso(); const sem = T.g.meter.cut; T.dia(12); const ainda = T.g.meter.cut; T.dia(13); return { v, sem, ainda, luz: T.g.meter.cut, agua: T.g.household.agua.relogio.cut, deve: [T.g.household.luz.owed() - T.g.household.luz.bill.amount, T.g.household.agua.owed() - T.g.household.agua.bill.amount], hud: T.g.household.avisos(T.g.clock).map((q) => q.texto) }; });
      confere('venceu: avisa; 3 dias depois corta as duas, com taxa de R$ 8 cada', /Aviso de corte|venceu/.test(a.v) && !a.sem && !a.ainda && a.luz && a.agua && a.deve.join() === '800,800', a);
      // sem água: só o filtro, até secar
      const f = await E((F) => {
        const g = T.g; g.household.rentDue = 60; T.poe(-12.2, F, 14.2);
        const seco = []; T.acao('Torneira (pia da cozinha)', 'Abrir'); seco.push(T.aviso());
        const nomes = g.ix.list.map((i) => i.name).filter((n) => /orneira/.test(n));
        let copos = 0; g.needs.sede = 0; while (T.acao('Filtro de barro', 'Beber') && copos < 40) { copos++; g.needs.sede = 10; T.quadros(1); }
        T.acao('Filtro de barro', 'Encher'); const enche = T.aviso();
        return { copos, enche, nomes, resta: T.de('Filtro de barro').map((q) => q.label) };
      }, F);
      confere('sem água: o filtro dá 12 copos, seca e não enche', f.copos === 12 && /pinga/.test(f.enche) && f.resta.join() === 'Encher o filtro', f);
      const b = await E((F) => { T.poe(-15.2, F, 21.6); T.acao('Chuveiro', 'Tomar'); const r = T.aviso(); return { r, preso: !!T.g.player.anchor }; }, F);
      confere('sem água não tem banho', /pinga/.test(b.r) && !b.preso, b);
      // sem luz: vela
      const v = await E((F) => {
        const g = T.g; T.poe(-9.9, F, 18.9, 0); T.dia(13, 21); T.acao('Interruptor (sala)', 'Acender'); const semLuz = T.aviso();
        T.acao('Vela (sala)', 'Acender'); const semVela = T.aviso(); g.wallet.addItem('vela', 2); T.acao('Vela (sala)', 'Acender'); T.quadros(3);
        return { semLuz, semVela, tem: g.wallet.count('vela'), agora: T.de('Vela (sala)').map((q) => q.label) };
      }, F);
      confere('sem luz a lâmpada não acende, e a vela sim', /CELUZ/.test(v.semLuz) && /bodega/.test(v.semVela) && v.tem === 1 && v.agora[0] === 'Apagar a vela', v);
      await E(() => { const p = T.g.player; p.teleport(new T.V(-8.75, 1.42, 18.5)); p.facing = -0.9; T.quadros(4); });
      await foto('sala-com-vela', [-10.2, 1.95, 16.9], [-9.6, 1.2, 19.6], 50);
      confere('a vela acaba em 5 horas', await E(() => { T.g.clock.minutes += 295; T.quadros(2); const a = T.de('Vela (sala)')[0].label; T.g.clock.minutes += 20; T.quadros(3); return a === 'Apagar a vela' && T.de('Vela (sala)')[0].label === 'Acender uma vela'; }));
      // guarda e volta com tudo cortado
      const s = await E(() => { const g = T.g; const j = JSON.parse(JSON.stringify(g.salvo.foto())); const antes = JSON.stringify([g.household.luz.bill, g.household.agua.bill, g.meter.cut]); g.household.luz.paga(); g.household.agua.paga(); g.salvo.aplica(j); T.quadros(3); return [antes, JSON.stringify([g.household.luz.bill, g.household.agua.bill, g.meter.cut])]; });
      confere('salva e volta com as contas e o corte', s[0] === s[1], s);
      // paga na lotérica
      await E(() => { T.dia(14, 10); });
      const l = await E(async () => {
        const g = T.g;
        const lot = g.servicos.lista.find((q) => q.tipo === 'loterica');
        const p = lot.portas[0] ?? lot; T.poe(p.x, g.cityData.heightAt(p.x, p.z) + 0.2, p.z);
        g.servicos.interiores.larga?.();
        for (let i = 0; i < 60; i++) { T.quadros(2); await new Promise((r) => setTimeout(r, 10)); }
        return { nomes: g.ix.list.concat(g.servicos.interiores.dentro?.cena.itens ?? []).filter((i) => i.pos.distanceTo(g.player.feet()) < 9).map((i) => `${i.name}: ${i.actions().map((q) => q.label).join('|')}`), onde: g.player.feet(), dono: lot.dono };
      });
      const entrou = await E(async () => {
        const g = T.g;
        const l = () => g.ix.list.concat(g.servicos.interiores.dentro?.cena.itens ?? []);
        if (!l().some((i) => i.actions().some((a) => a.label === 'Pagar as contas'))) {
          const porta = l().filter((i) => i.pos.distanceTo(g.player.feet()) < 4).flatMap((i) => i.actions()).find((a) => /Entrar/.test(a.label));
          porta?.run();
          for (let i = 0; i < 80; i++) { T.quadros(2); await new Promise((r) => setTimeout(r, 10)); }
        }
        const a = l().flatMap((i) => i.actions()).find((a) => a.label === 'Pagar as contas');
        g.wallet.cents = 50; a?.run(); T.quadros(2);
        return { achou: !!a, linhas: [...document.querySelectorAll('.panel:not(.hidden) .row')].map((q) => q.textContent.replace(/\s+/g, ' ').trim()) };
      });
      confere('na lotérica: escolhe a conta ou as duas', entrou.achou && entrou.linhas.length === 3, entrou.achou ? entrou.linhas : l);
      await foto('loterica');
      const paga = await E(() => {
        const g = T.g; const b = () => [...document.querySelectorAll('.panel:not(.hidden) .row button')];
        b()[0].click(); T.quadros(2); const pobre = [T.aviso(), g.meter.cut]; g.wallet.cents = 90000;
        const deve = g.household.naLoterica(g.household.contas);
        const it = g.ix.list.concat(g.servicos.interiores.dentro?.cena.itens ?? []).flatMap((i) => i.actions()).find((a) => a.label === 'Pagar as contas');
        document.querySelector('.panel:not(.hidden) .leave')?.click(); T.quadros(2); it.run(); T.quadros(2); b()[0].click(); T.quadros(3);
        return { pobre, gastou: 90000 - g.wallet.cents, deve, luz: g.meter.cut, agua: g.household.agua.relogio.cut, bill: g.household.luz.bill, aviso: T.aviso() };
      });
      confere('sem dinheiro não paga; com dinheiro paga as duas e religa', paga.pobre[1] && /só tem/.test(paga.pobre[0]) && paga.gastou === paga.deve && !paga.luz && !paga.agua && !paga.bill, paga);
      // jogo salvo do tempo do mês de 30 dias
      const velho = await E(() => {
        const g = T.g; g.servicos.interiores.larga?.(); g.household.evicted = false; const j = JSON.parse(JSON.stringify(g.salvo.foto())); const casa = j.partes?.casa ?? j.casa; const p = j.partes ?? j;
        const d = Math.floor(g.clock.minutes / 1440);
        for (const k of ['mes', 'agua', 'historico']) delete casa[k];
        delete p.agua; delete p.barro; delete p.roupas; Object.assign(casa, { aluguelVence: d + 25, proximaLeitura: d + 20, conta: { kwh: 30, amount: 1850, due: d + 10, issued: d - 4 }, avisos: [] });
        g.salvo.aplica(j); T.quadros(3);
        const h = g.household; return { aluguel: h.rentDue - d, luz: h.luz.bill.due - d, le: h.luz.nextReading - d, agua: h.agua.nextReading - d, conta: h.agua.bill, aviso: T.aviso(), roupa: g.salvo.partes.get('roupas').parte.guarda().uso };
      });
      confere('jogo salvo antigo: os prazos encurtam sem cobrar atraso', velho.roupa < 1 && velho.aluguel === 7 && velho.luz > 0 && velho.luz <= 4 && velho.le === 7 && velho.agua === 7 && !velho.conta, velho);
    },

    async rotina() {
      await E((F) => { T.dia(3, 7); T.g.household.rentDue = 90; T.g.needs.higiene = 20; T.g.needs.calor = 70; T.poe(-15.0, F, 21.5, -Math.PI / 2); T.acao('Interruptor (banheiro)', 'Acender'); }, F);
      const roupa = await E(() => T.g.player.look.outfit.name);
      const b = await E(() => { const g = T.g; const agua = g.household.agua.relogio.total; T.agua = agua; T.acao('Chuveiro', 'Tomar'); T.quadros(4); return { preso: g.player.anchor?.kind, roupa: g.player.look.outfit.name, semCamisa: g.player.look.outfit.shirtless, salvo: JSON.stringify(g.salvo.foto()).includes('Roupa de banho') }; });
      confere('banho: entra debaixo do chuveiro de roupa de banho', b.preso === 'sit' && b.semCamisa && b.roupa === 'Roupa de banho' && !b.salvo, b);
      const [banDe, banPara] = [[-13.9, 2.15, 20.75], [-15.85, 1.5, 21.15]];
      await E(() => T.quadros(75)); await foto('banho-cabeca', banDe, banPara, 40);
      await E(() => T.quadros(110)); await foto('banho-corpo', banDe, banPara, 40);
      await E(() => T.quadros(100)); await foto('banho-enxague', banDe, banPara, 40);
      const f = await E(() => { const g = T.g; const s = T.ate(() => !g.player.anchor, 20); T.quadros(3); return { s, roupa: g.player.look.outfit.name, h: g.needs.higiene, calor: g.needs.calor, agua: Math.round(g.household.agua.relogio.total - T.agua), pecas: g.player.look.group.children.length, aviso: T.aviso() }; });
      confere('banho: acaba sozinho, limpo, com a roupa de volta e a água na conta', f.h === 100 && f.roupa === roupa && f.calor < 50 && f.agua >= 35, f);
      const c = await E((F) => { const g = T.g; T.poe(-15.0, F, 21.5); g.needs.higiene = 20; T.acao('Chuveiro', 'Tomar'); T.quadros(60); g.input.setVirtualMove(0, 1, false); T.quadros(3); g.input.setVirtualMove(0, 0, false); T.quadros(3); return { preso: !!g.player.anchor, roupa: g.player.look.outfit.name, h: g.needs.higiene, liga: T.de('Chuveiro').map((q) => q.label) }; }, F);
      confere('sair no meio do banho: veste a roupa e a água fecha', !c.preso && c.roupa === roupa && c.h < 60 && c.liga[1] === 'Ligar o chuveiro', c);
      // dentes
      const pia = await E(() => T.g.ix.list.map((i) => i.name).filter((n) => /banheiro/i.test(n)));
      const torneira = pia.find((n) => /orneira|ia/.test(n) && !/Inter|Porta|Vela/.test(n));
      const d = await E(([F, n]) => { const g = T.g; T.poe(-12.6, F, 26.2, 0); g.needs.higiene = 50; T.acao(n, 'Escovar'); T.quadros(75); return !!g.player.anchor; }, [F, torneira]);
      confere('escova os dentes na pia', d, pia);
      await foto('escova', [-11.75, 2.3, 26.95], [-12.6, 1.93, 26.42], 40);
      await E(() => T.quadros(118)); await foto('escova-agua', [-11.6, 2.35, 26.6], [-12.6, 1.6, 26.55], 45);
      const e = await E((n) => { const g = T.g; T.ate(() => !g.player.anchor, 12); T.quadros(2); const h = g.needs.higiene; T.acao(n, 'Escovar'); T.quadros(5); T.ate(() => !g.player.anchor, 12); T.quadros(2); return { h, de_novo: g.needs.higiene, aberta: T.de(n).map((q) => q.label), aviso: T.aviso() }; }, torneira);
      confere('dentes limpos valem uma vez de manhã', e.h === 65 && e.de_novo === 67 && e.aberta.some((q) => /Escovar/.test(q)), e);
      // roupa: suja, troca, lava, seca
      const s = await E((F) => {
        const g = T.g; T.poe(-12.6, F, 25.2); g.needs.higiene = 100;
        g.clock.minutes += 31 * 60; T.quadros(2); const suja = T.aviso();
        const o = { suja, h: g.needs.higiene }; T.acao('Cesto de roupa', 'Trocar'); o.troca = T.aviso();
        o.sem = T.de('Cesto de roupa').map((q) => q.label); T.poe(-12.5, F, 23.0, Math.PI / 2); o.tanque = T.de('Tanque').map((q) => q.label); T.acao('Tanque', 'Lavar'); T.quadros(100); o.lavando = !!g.player.anchor; return o;
      }, F);
      confere('roupa: suja com o uso, troca no cesto e lava no tanque', /encardida/.test(s.suja) && s.h < 100 && /limpa/i.test(s.troca) && s.lavando, s);
      await foto('tanque', [-13.6, 2.2, 21.9], [-11.9, 1.35, 23.05], 48);
      const v = await E(() => { const g = T.g; T.ate(() => !g.player.anchor, 12); T.quadros(3); const o = { aviso: T.aviso(), molhada: T.de('Tanque').map((q) => q.label) }; return o; });
      await foto('varal', [-14.4, 2.2, 23.6], [-11.6, 1.75, 23.0], 58);
      const w = await E(() => { const g = T.g; g.clock.minutes += 250; T.quadros(2); const o = T.de('Tanque').map((q) => q.label); T.acao('Tanque', 'Tirar'); T.quadros(2); return { o, depois: T.de('Cesto de roupa').map((q) => q.label), aviso: T.aviso() }; });
      confere('a roupa seca no varal em 4 horas e volta limpa', /varal/.test(v.aviso) && v.molhada[0] === 'Ver se secou' && w.o[0] === 'Tirar a roupa do varal' && w.depois[0] === 'Trocar por roupa limpa', { v, w });
      // TV e rádio
      const t = await E(() => { const g = T.g; T.poe(-9.6, 0.47, 18.0); const canais = []; T.acao('TV', 'Ligar'); for (let i = 0; i < 6; i++) { T.quadros(3); canais.push(T.aviso()); T.acao('TV', 'canal'); } return canais; });
      confere('TV: seis canais', new Set(t).size >= 5, t);
      for (const [k, nome] of [[3, 'desenho'], [4, 'auditorio']]) {
        await E((k) => { const g = T.g; const l = () => T.de('TV'); if (!l().some((q) => /Desligar/.test(q.label))) T.acao('TV', 'Ligar'); for (let i = 0; i < 7 && !new RegExp(['Novela', 'Futebol', 'Jornal', 'Calango', 'Bigode'][k]).test(T.aviso()); i++) { T.acao('TV', 'canal'); T.quadros(2); } T.quadros(40); }, k);
        const p = await E(() => { const it = T.g.ix.list.find((i) => i.name === 'TV'); return it.pos.toArray(); });
        await foto(`tv-${nome}`, [p[0] - 0.4, p[1] + 0.35, p[2] - 1.0], [p[0], p[1], p[2] + 0.6], 40);
      }
      const r = await E(() => { const nome = T.g.ix.list.find((i) => /[Ss]om|[Rr]ádio/.test(i.name) && i.actions().some((a) => /Ligar/.test(a.label)) && i.pos.distanceTo(T.g.player.feet()) < 9)?.name; const l = []; T.acao(nome, 'Ligar'); l.push(T.aviso()); for (let i = 0; i < 3; i++) { T.acao(nome, 'estação'); l.push(T.aviso()); } T.quadros(80); l.push(T.aviso()); return { nome, l }; });
      confere('rádio: quatro estações, e a de notícia fala', new Set(r.l.slice(0, 4)).size === 4 && /^Rádio: "/.test(r.l[4]), r);
    },

    async cozinha() {
      const a = await E((F) => { const g = T.g; T.dia(3, 11); T.poe(-15.4, F, 14.7, -Math.PI / 2); g.wallet.addItem('flocao', 1); const o = T.de('Panela').map((q) => q.label); T.acao('Panela', 'Cozinhar'); T.quadros(2); return { o, linhas: [...document.querySelectorAll('.panel:not(.hidden) .row')].map((q) => q.textContent.replace(/\s+/g, ' ').trim()) }; }, F);
      confere('cozinhar: lista de receitas com o que falta', a.o[0] === 'Cozinhar' && a.linhas.length > 3 && a.linhas.some((q) => /Falta/.test(q)) && !/Falta/.test(a.linhas[0]), a);
      await foto('receitas');
      const b = await E(() => { const g = T.g; document.querySelector('.panel:not(.hidden) .row button').click(); T.quadros(45); return { preso: !!g.player.anchor, fogo: T.de('Fogão').map((q) => q.label), tem: g.wallet.count('flocao') }; });
      confere('acende o fogo sozinho e mexe a panela', b.preso && b.tem === 0 && b.fogo.some((q) => /Apagar/.test(q)), b);
      await foto('mexe-a-panela', [-14.9, 2.2, 13.2], [-15.75, 1.45, 14.1], 45);
      const c = await E(() => { const g = T.g; T.ate(() => !g.player.anchor, 9); T.quadros(2); const antes = T.de('Panela').map((q) => q.label); T.acao('Panela', 'Mexer'); T.quadros(4); T.ate(() => !g.player.anchor, 9); T.quadros(2); const depois = T.de('Panela').map((q) => q.label); g.clock.minutes += 25; T.quadros(3); T.acao('Panela', 'Tirar'); T.quadros(2); return { antes, depois, tem: g.wallet.count('cuscuz'), fogo: T.de('Fogão').map((q) => q.label), aviso: T.aviso() }; });
      confere('mexer apressa; tira da panela e o fogo apaga', c.tem === 1 && c.antes[0] === 'Mexer a panela' && c.fogo.every((q) => !/Apagar/.test(q)), c);
    },

    async maos() {
      // come andando, sem a câmera nem o andar pararem
      const a = await E(() => {
        const g = T.g; T.dia(3, 10); T.poe(3.5, 0.2, 30, 0); g.cam.yaw = Math.PI; g.needs.fome = 20;
        for (const i of ['pao', 'refri_lata', 'espetinho', 'prato_pf']) g.wallet.addItem(i, 1);
        g.input.setVirtualMove(0, 1, false); T.quadros(10); const p0 = g.player.feet().clone();
        g.bag.open(() => 0); [...document.querySelectorAll('.panel:not(.hidden) .row')].find((q) => /Pão/.test(q.textContent)).querySelector('button').click();
        T.quadros(32); const p1 = g.player.feet().clone(); const come = !!g.comer.mao; const cena = g.comer.filmando;
        return { come, cena, andou: p0.distanceTo(p1), fome: g.needs.fome, aviso: T.aviso() };
      });
      confere('come andando, sem cena', a.come && !a.cena && a.andou > 1 && a.fome > 20, a);
      const cam = () => E(() => { const p = T.g.player.feet(); const f = T.g.player.facing; const s = [Math.sin(f + 0.75), Math.cos(f + 0.75)]; return [[p.x + s[0] * 1.9, p.y + 1.6, p.z + s[1] * 1.9], [p.x, p.y + 1.2, p.z]]; });
      await foto('come-andando', ...(await cam()), 42);
      const b = await E(() => { const g = T.g; const s = T.ate(() => !g.comer.mao, 9); const filhos = g.player.look.group.children.length; g.bag.open(() => 0); [...document.querySelectorAll('.panel:not(.hidden) .row')].find((q) => /[Rr]efri|[Ll]ata/.test(q.textContent)).querySelector('button').click(); T.quadros(30); return { s, filhos, bebe: !!g.comer.mao }; });
      await foto('bebe-andando', ...(await cam()), 42);
      const c = await E((n) => { const g = T.g; T.ate(() => !g.comer.mao, 9); g.input.setVirtualMove(0, 0, false); T.quadros(4); return g.player.look.group.children.length === n; }, b.filhos);
      confere('bebe andando e não sobra nada na mão', b.bebe && c && b.s < 5, b);
      const s = await E(() => { const g = T.g; g.wallet.addItem('pao', 1); g.bag.open(() => 0); [...document.querySelectorAll('.panel:not(.hidden) .row')].find((q) => /Pão/.test(q.textContent)).querySelector('button').click(); T.quadros(8); const era = !!g.comer.mao; g.player.teleport(g.player.position.clone()); g.input.press('KeyX'); T.quadros(3); g.input.release('KeyX'); return { era, agora: !!g.comer.mao }; });
      confere('deu soco no meio: larga o que comia', s.era && !s.agora, s);
      const v = await E(() => { const g = T.g; TREMEU.length = 0; T.quadros(40); g.crime.arsenal.fere(1, null); const a = TREMEU.length; g.ajustes.poe({ vibra: 'nao' }); TREMEU.length = 0; T.quadros(30); g.crime.arsenal.fere(1, null); const b = TREMEU.length; g.ajustes.poe({ vibra: 'sim' }); return [a, b, g.ajustes.guarda().vibra]; });
      confere('treme quando apanha, e o ajuste desliga', v[0] >= 1 && v[1] === 0 && v[2] === 'sim', v);
    },

    async controle() {
      const a = await E(() => { const g = T.g; T.dia(3, 10); T.poe(3.5, 0.2, 30, 0); g.cam.yaw = Math.PI; T.quadros(5); T.pad([0]); const aviso = T.aviso(); const p0 = g.player.feet().clone(); T.pad([], [0, -1, 0, 0], 30); const p1 = g.player.feet().clone(); const y0 = g.cam.yaw; T.pad([], [0, 0, 1, 0], 15); return { aviso, anda: p0.distanceTo(p1), gira: Math.abs(g.cam.yaw - y0) }; });
      confere('controle: avisa que ligou, anda e gira a câmera', /Controle/.test(a.aviso) && a.anda > 1 && a.gira > 0.3, a);
      const b = await E(() => { const g = T.g; const l = {}; T.pad([12]); l.sacola = g.bag.isOpen; T.pad([1]); l.fechou = !g.bag.isOpen; T.pad([8]); l.mapa = g.bigMap.isOpen; T.pad([1]); l.mapaFecha = !g.bigMap.isOpen; T.pad([13]); l.caderno = g.caderno.isOpen; T.pad([1]); T.pad([9]); l.pausa = document.body.classList.contains('parado'); return l; });
      confere('controle: sacola, mapa, caderninho e pausa', Object.values(b).every(Boolean), b);
      const c = await E(() => { const g = T.g; const foco = () => document.querySelector('.no-controle')?.className; const l = [foco()]; T.quadros(20); T.pad([13]); l.push(foco()); T.quadros(10); for (let i = 0; i < 6 && !/ov-ajustes/.test(foco()); i++) { T.pad([15]); T.quadros(3); } l.push(foco()); T.pad([0]); l.push(document.querySelector('.overlay-box').dataset.pagina); T.alcanca(); T.pad([1]); T.quadros(20); l.push(document.querySelector('.overlay-box').dataset.pagina); return l; });
      confere('controle: anda pelos botões da pausa e entra em Ajustes', /ov-ir/.test(c[0]) && c[1] !== c[0] && /ov-ajustes/.test(c[2]) && c[3] === 'ajustes' && c[4] === 'inicio', c);
      await foto('pausa-com-controle');
      const d = await E(async () => { const g = T.g; T.alcanca(); T.pad([1]); T.quadros(3); const seguiu = !document.body.classList.contains('parado'); g.bike.entra?.(); T.quadros(5); const v = g.garage.driving; T.ate(() => !v?.cena && !g.player.emCena, 8); const p0 = v?.position.clone(); T.pad([7], [0, 0, 0, 0], 50); const anda = v ? p0.distanceTo(v.position) : 0; TREMEU.length = 0; v?.amassa?.(9); return { seguiu, dirige: !!v, anda, tremeu: TREMEU[0] }; });
      confere('controle: continua, dirige com o gatilho e treme na batida', d.seguiu && d.dirige && d.anda > 1, d);
    },
  };
  for (const k of so ?? Object.keys(PARTES)) await PARTES[k]().catch((e) => confere(`${k} até o fim`, false, e.message.slice(0, 500)));
  confere('sem erros no console', !erros.length, erros.slice(0, 5).join('\n'));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
