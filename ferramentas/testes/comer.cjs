// Comer e beber: na mesa (bandeja, alguém serve, come e levanta), da sacola (a mão leva à boca), pular no meio,
// toque duplo, quando a cena não pode passar. O teste anda o tempo quadro a quadro, com a própria mão.
// uso: node comer.cjs [bar | padaria | bufe | dentro | ilha | sacola]   (sem nada, tudo)
// FOTOS=pasta guarda fotos das cenas; CELULAR=1 usa a tela do celular em pé; ESCALA=2 para fotos nítidas
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const so = process.argv[2]?.split(',');
const { FOTOS, CELULAR, ESCALA } = process.env;
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: CELULAR === 'deitado' ? { width: 809, height: 317 } : CELULAR ? { width: 390, height: 780 } : { width: 844, height: 390 }, deviceScaleFactor: +(ESCALA ?? 1), isMobile: !!CELULAR, hasTouch: !!CELULAR })).newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message + (e.stack || '').split('\n').slice(1, 4).join('|')));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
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
      // (espera o último quadro de verdade entregar a vez)
      pronto: () => !!f,
      quadros(n, dt = 33) {
        g.renderer.render = () => undefined;
        for (let i = 0; i < n; i++) f((t += dt));
        g.renderer.render = desenha;
      },
      quadro() { f((t += 33)); return { calls: g.renderer.info.render.calls, tri: g.renderer.info.render.triangles }; },
      ate(ok, s = 60) {
        let k = 0;
        for (; k < s * 30 && !ok(); k++) T.quadros(1);
        return k / 30;
      },
      poe(x, y, z) { g.player.standUp(); g.player.teleport(new V(x, y + 0.95, z)); g.city.prime(x, z); T.quadros(20); },
      acao(nome, texto) {
        const pe = g.player.feet();
        const l = g.ix.list.concat(g.servicos.interiores.dentro?.cena.itens ?? []).filter((i) => (nome ? i.name === nome : i.pos.distanceTo(pe) < 14)).sort((a, b) => a.pos.distanceTo(pe) - b.pos.distanceTo(pe));
        for (const i of l) { const a = i.actions().find((q) => q.label.includes(texto)); if (a) return a.run(), a.label; }
        return '';
      },
      clica(sel) { const b = document.querySelector(`.panel:not(.hidden) ${sel}`); if (!b || b.disabled) return false; b.click(); return true; },
      come: (id) => { const l = [...document.querySelectorAll('.panel:not(.hidden) .row button')].find((b) => b.dataset.id === id); l?.click(); return l; },
      est: () => ({ cents: g.wallet.cents, itens: Object.fromEntries(g.wallet.items), fome: g.needs.fome, sede: g.needs.sede, div: g.needs.diversao, filma: g.comer.filmando, senta: g.player.anchor?.kind, painel: g.panel.isOpen || g.bag.isOpen, y: g.player.feet().y, legenda: document.querySelector('.cinema p').textContent, no: document.body.classList.contains('no-cinema') }),
      prepara() { g.wallet.cents = 20000; for (const [id, n] of [...g.wallet.items]) g.wallet.removeItem(id, n); Object.assign(g.needs, { fome: 15, sede: 15, energia: 90, higiene: 60, diversao: 40 }); },
    });
  });
  await page.waitForFunction(() => T.pronto());
  const E = (f, a) => page.evaluate(f, a);
  let nf = 0;
  const foto = async (nome) => {
    if (!FOTOS) return;
    const r = await E(() => T.quadro());
    await page.waitForTimeout(150);
    await page.screenshot({ timeout: 90000, path: `${FOTOS}/${CELULAR ? 'cel-' : ''}${String(++nf).padStart(2, '0')}-${nome}.png` });
    console.log(`       foto ${nome}: ${r.calls} desenhos, ${Math.round(r.tri / 1000)} mil triângulos`);
  };
  const hora = (h) => E((h) => { __game.clock.minutes = (2 * 24 + h) * 60; T.quadros(3); }, h);
  /** Pede na mesa, come tudo e confere a conta. */
  const naMesa = async (nome, pede, ids, { fotos = true, pula = false } = {}) => {
    await E(() => T.prepara());
    confere(`${nome}: abre o cardápio`, !!(await E(([n, a]) => T.acao(n, a), pede)));
    await E(() => T.clica('[data-modo="mesa"]'));
    const a = await E(() => T.est());
    const pos = await E((ids) => ids.map((id) => T.clica(`.row button[data-id="${id}"]`)), ids);
    if (fotos) await foto(`${nome}-cardapio`);
    const custo = await E(() => +document.querySelector('.panel:not(.hidden) .servir')?.textContent.replace(/\D/g, ''));
    confere(`${nome}: põe na bandeja sem gastar`, pos.every(Boolean) && (await E(() => __game.wallet.cents)) === a.cents, pos.join(' '));
    // (toque duplo em servir paga uma vez só)
    await E(() => { const b = document.querySelector('.panel:not(.hidden) .servir'); b.click(); b.click(); });
    let e = await E(() => T.est());
    confere(`${nome}: paga uma vez e tudo é dele`, custo > 0 && e.cents === a.cents - custo && ids.every((id) => e.itens[id] >= 1), `${a.cents} - ${custo} = ${e.cents} ${JSON.stringify(e.itens)}`);
    confere(`${nome}: a cena começa e o painel fecha`, e.filma && !e.painel && e.no);
    if (!e.filma) return;
    let t = await E(() => T.ate(() => __game.comer.cena.etapa === 'espera'));
    if (fotos) await E(() => T.quadros(20)), await foto(`${nome}-serve`);
    t += await E(() => T.ate(() => __game.comer.cena?.etapa === 'come'));
    if (pula) {
      await E((n) => T.ate(() => __game.comer.cena.fila.length < n), ids.length);
      await E(() => document.querySelector('.cinema button').click());
      await E(() => T.quadros(2));
    } else {
      if (fotos) {
        await E(() => T.quadros(10));
        await foto(`${nome}-bandeja`);
        for (let k = 0; k < ids.length; k++) {
          await E((n) => T.ate(() => !__game.comer.cena || (__game.comer.cena.fila.length === n && __game.comer.cena.gesto?.i === (__game.comer.cena.gesto.c.modo === 'talher' ? 4 : 2) && __game.comer.cena.gesto.t > 0.02)), ids.length - k);
          await foto(`${nome}-come${k}`);
        }
      }
      t += await E(() => T.ate(() => !__game.comer.filmando));
    }
    e = await E(() => (T.quadros(3), T.est()));
    confere(`${nome}: comeu tudo${pula ? ' (pulou no meio)' : ''}, uma vez`, !e.filma && !e.no && ids.every((id) => !e.itens[id]) && e.cents === a.cents - custo, JSON.stringify(e.itens));
    confere(`${nome}: mata a fome e a sede`, e.fome > 25 && (ids.length < 2 || e.sede > 20), `${e.fome.toFixed(0)} ${e.sede.toFixed(0)}${pula ? '' : ` em ${t.toFixed(0)} s`}`);
    confere(`${nome}: fica de pé no piso`, !e.senta && (await E(() => !__game.player.look.mesh.geometry.name.includes('sem mão'))) && Math.abs(e.y - a.y) < 0.25, `${a.y.toFixed(2)} -> ${e.y.toFixed(2)}`);
    if (fotos) await E(() => T.quadros(25)), await foto(`${nome}-depois`);
  };
  const dentro = (id) => E((id) => { const g = __game; g.servicos.interiores.larga(); const s = g.servicos.lista.find((q) => q.id === id); g.servicos.interiores.poe(s, s.portas[0]); T.quadros(10); return s.nome; }, id);

  const PARTES = {
    async bar() {
      await hora(18);
      await E(() => T.poe(-35.6, 0.2, -13));
      await naMesa('bar', ['Chico', 'Pedir'], ['espetinho', 'caldo', 'refri_lata']);
      // para levar: a compra de sempre, no mesmo preço
      await E(() => { T.prepara(); T.poe(-35.6, 0.2, -13); T.acao('Chico', 'Pedir'); });
      const p = await E(() => { const l = () => [...document.querySelectorAll('.panel:not(.hidden) .row')].map((r) => r.querySelector('button').dataset.id + r.textContent.match(/R\$ ?[\d,]+/)?.[0]).join(); const a = l(); T.clica('[data-modo="mesa"]'); const b = l(); T.clica('[data-modo="levar"]'); return a === b && a.length > 20; });
      confere('o preço é igual para levar e na mesa', p);
      const e = await E(() => { T.clica('.row button[data-id="espetinho"]'); T.clica('.leave'); T.quadros(2); return T.est(); });
      confere('para levar vai para a sacola', e.itens.espetinho === 1 && !e.filma && e.cents < 20000);
      const c = await E(() => { __game.crime.nivel = 1; T.acao('Chico', 'Pedir'); T.clica('[data-modo="mesa"]'); const m = document.querySelector('.panel:not(.hidden) .panel-msg').textContent; const s = !!document.querySelector('.panel:not(.hidden) .servir'); __game.crime.acalma(); T.clica('.leave'); return [m, s]; });
      confere('com a polícia atrás não senta, e diz por quê', /pol[ií]cia/i.test(c[0]) && !c[1], c[0]);
    },
    async padaria() {
      await hora(8);
      await E(() => T.poe(-26.5, 0.2, -11.6));
      await naMesa('padaria', ['Dona Fátima', 'Comprar'], ['pao', 'bolo', 'cafe_leite']);
    },
    async bufe() {
      await hora(12);
      await E(() => { T.prepara(); T.poe(8.6, 0.2, -14.8); });
      confere('bufê: se serve', !!(await E(() => T.acao('Bufê self-service', 'Se servir'))));
      await E(() => T.quadros(25));
      await foto('bufe-leva');
      const t = await E(() => T.ate(() => !__game.comer.filmando));
      const e = await E(() => T.est());
      confere('bufê: paga 5 reais, come e levanta', e.cents === 19500 && e.fome > 60 && !e.itens.prato_self && !e.senta, `${e.cents} ${e.fome.toFixed(0)} em ${t.toFixed(0)} s`);
      await naMesa('restaurante', ['Dona Raimunda', 'Pedir'], ['prato_peixe', 'suco'], { fotos: false, pula: true });
    },
    async dentro() {
      await hora(20);
      await dentro(63);
      await naMesa('pizzaria', ['', 'Pedir'], ['prato_calabresa', 'refri']);
      await hora(12);
      await dentro(26);
      await naMesa('restaurante-pf', ['', 'Pedir'], ['prato_pf', 'suco', 'agua']);
    },
    async ilha() {
      await hora(12);
      await E(() => { const c = __game.ix.list.find((i) => i.name === 'Rosinha'); T.poe(c.pos.x + 1, c.pos.y - 1.2, c.pos.z); T.quadros(30); });
      const quem = (await E(() => __game.ix.list.find((i) => i.name === 'Rosinha').actions().length)) && ['Rosinha', 'Pedir'];
      confere('ilha: alguém atende', !!quem, String(quem));
      if (quem) await naMesa('ilha', quem, ['prato_peixe', 'coco']);
    },
    async sacola() {
      await E(() => __game.servicos.interiores.larga());
      await hora(10);
      await E(() => T.poe(30.5, 0.2, 8));
      const soltos = await E(() => { const { look } = __game.player; T.corpo = look.mesh.geometry; return look.group.children.length; });
      if (FOTOS) {
        await E(() => { T.prepara(); for (const id of ['prato_pf', 'refri_lata', 'pao']) __game.wallet.addItem(id, 1); __game.bag.open(() => 0); });
        await foto('sacola');
        await E(() => T.clica('.leave'));
      }
      for (const id of ['pao', 'refri_lata', 'prato_pf', 'agua', 'espetinho', 'suco', 'sorvete', 'prato_calabresa', 'banana', 'acai', 'coco'].slice(0, +(process.env.MAO ?? 99))) {
        await E((id) => { T.prepara(); __game.wallet.addItem(id, 2); __game.bag.open((_i, m) => (T.fala = m)); }, id);
        // toque duplo: come um só
        const r = await E((id) => { const b = [...document.querySelectorAll('.panel:not(.hidden) .row')].find((q) => q.querySelector('button')).querySelector('button'); b.click(); b.click(); return { ...T.est(), n: __game.wallet.count(id) }; }, id);
        confere(`sacola: ${id} com toque duplo gasta um só e mostra a mão`, r.n === 1 && r.filma && !r.painel && r.fome + r.sede > 31, `sobrou ${r.n}`);
        await E(() => T.ate(() => { const g = __game.comer.cena.g; return g.i === (g.c.modo === 'talher' ? 4 : 2) && g.t > 0.02; }));
        await foto(`mao-${id}`);
        const dura = await E(() => __game.comer.cena.g.dura);
        await E(() => T.ate(() => !__game.comer.filmando));
        const e = await E((id) => ({ ...T.est(), n: __game.wallet.count(id), fov: __game.cam.camera.fov, soltos: __game.player.look.group.children.length, mao: __game.player.look.mesh.geometry === T.corpo }), id);
        confere(`sacola: ${id} acaba sozinha`, dura >= 2 && dura < 3.6 && e.n === 1 && !e.no && e.mao && e.soltos === soltos, `${dura.toFixed(1)} s, lente ${e.fov.toFixed(0)}, ${e.soltos} peças no corpo`);
      }
      // do lado do orelhão, virado para todo lado: nada tapa o personagem
      const tapa = await E(() => {
        const g = __game;
        const r = [];
        for (let k = 0; k < 8; k++) {
          T.prepara();
          g.player.facing = (k * Math.PI) / 4;
          g.wallet.addItem('pao', 1);
          g.bag.open(() => 0);
          const t0 = performance.now();
          T.clica('.row button');
          r.push([g.comer.lente.tapada, Math.round(performance.now() - t0)]);
          T.quadros(3);
          g.comer.cena.pula();
          T.quadros(3);
        }
        return r;
      });
      confere('sacola: a câmera acha um lado sem nada na frente', tapa.every((q) => !q[0]), JSON.stringify(tapa));
      const p = await E(() => { T.prepara(); __game.wallet.addItem('pao', 1); __game.bag.open(() => 0); T.clica('.row button'); T.quadros(12); __game.input.press('Space'); T.quadros(1); __game.input.release('Space'); T.quadros(3); return T.est(); });
      confere('sacola: pular não perde nem repete', !p.filma && !p.itens.pao && p.fome > 30, p.fome);
      const v = await E(() => { const g = __game; T.prepara(); g.bike.entra?.(); T.quadros(30); const dir = !!g.garage.driving; g.wallet.addItem('pao', 1); g.bag.open(() => 0); T.clica('.row button'); const e = T.est(); T.clica('.leave'); return { dir, ...e }; });
      confere('na bicicleta come sem cena', v.dir && !v.filma && !v.itens.pao && v.fome > 30, JSON.stringify(v));
    },
  };
  for (const k of so ?? Object.keys(PARTES)) await PARTES[k]().catch((e) => confere(`${k} até o fim`, false, e.message.slice(0, 400)));
  confere('sem erros no console', !erros.length, erros.slice(0, 5).join('\n'));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
