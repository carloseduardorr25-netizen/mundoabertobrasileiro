// Rua com movimento: feira de sábado com pechincha, vendedores ambulantes, carro de som com promoção e as cinco surpresas.
// uso: node movimento.cjs [feira | ambulantes | som | pelada | aniversario | carro | carteira | briga]   (sem nada, tudo)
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
  await E(() => {
    T.escolhe = (t) => { const l = [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].find((q) => q.textContent.includes(t)); l?.querySelector('button').click(); T.quadros(2); return !!l; };
    T.opcoes = () => [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].map((q) => q.querySelector('.name').textContent);
    T.fecha = () => { document.querySelector('.panel:not(.hidden) .leave')?.click(); T.quadros(2); };
  });
  // para a rua não inventar mais nada no meio do teste
  await E(() => { const g = T.g; g.recados.update = () => undefined; g.wallet.cents = 20000; for (const k of ['ambulantes', 'carroDeSom', 'acontecimentos']) g[k].falta = 1e9; });
  const PARTES = {
    async feira() {
      await E(() => { T.dia(5, 9); T.poe(619, T.g.cityData.heightAt(619, 8.5) + 0.1, 8.5, 1.57); T.quadros(200); });
      const g = await E(() => { const l = new Set(); for (let i = 0; i < 14; i++) { T.quadros(60); T.g.baloes.todos.forEach((q) => l.add(q)); } return [...l]; });
      confere('os feirantes gritam', g.length > 3, g);
      await foto('feira', await E(() => [603.5, T.g.cityData.heightAt(608, 8.5) + 3.4, 13.5]), await E(() => [617, T.g.cityData.heightAt(619, 8.5) + 0.8, 7.5]), 58);
      const y = await E(() => T.g.cityData.heightAt(619, 8.5));
      await foto('feira-de-cima', [614, y + 1.9, 8.4], [622, y + 1.2, 11.2], 62);
      const n = await E(() => T.g.ix.list.filter((i) => /Lindalva|Expedito|Zuleide|Raimundo|Mundica|Tarc|Melancia|Filomena|Jurandir|Naldinho|Evaristo|Carminha|Beto|Toinha/.test(i.name) && Math.hypot(i.pos.x - 619, i.pos.z - 8.5) < 25).map((i) => [i.name, +i.pos.x.toFixed(1), +i.pos.y.toFixed(1), +i.pos.z.toFixed(1)]));
      confere('são 14 barracas atendendo', n.length === 14, n.length);
      const r = [];
      for (const [nome, x, py, z] of n) r.push(await E(([nome, x, z]) => {
        T.poe(x, T.g.cityData.heightAt(x, z) + 0.05, z + (z > 8.5 ? -0.9 : 0.9), z > 8.5 ? 0 : Math.PI); T.quadros(45);
        const pech = T.acao(nome, 'Pechinchar'); const real = Math.random; Math.random = () => 0.01; T.escolhe('Pedir'); Math.random = real;
        const fala = T.aviso(); T.quadros(4);
        const compra = T.acao(nome, 'Comprar'); const preco = [...document.querySelectorAll('.panel:not(.hidden) .price')].map((q) => q.textContent); T.fecha();
        return [nome, !!pech, /20% a menos/.test(fala), !!compra, preco, !T.acao(nome, 'Pechinchar')];
      }, [nome, x, z]));
      confere('dá para pechinchar e comprar em todas', r.every((q) => q[1] && q[2] && q[3] && q[4].length && q[5]), r.map((q) => q.join(' ')));

    },
    async ambulantes() {
      await E(() => { T.dia(2, 14); T.poe(-60, 0.47, 5.6, 1.57); T.quadros(20); });
      for (const t of ['picole', 'pamonha', 'coco', 'algodao']) {
        const r = await E((t) => {
          const g = T.g; const a = g.ambulantes;
          for (let i = 0; i < 30 && !(a.atual?.tipo === t); i++) { a.nasce(t); if (!a.atual) T.quadros(20); }
          if (!a.atual) return null;
          const d0 = a.dist(); let gritou = ''; let menor = d0;
          for (let i = 0; i < 80 && a.dist() > 9; i++) { T.quadros(30); gritou ||= g.baloes.todos.join(); menor = Math.min(menor, a.dist()); if (i > 25) { const f = a.atual.f; T.poe(f.x + 7, g.cityData.pisoEm(f.x + 7, f.z), f.z, -1.57); } }
          // (nasceu numa rua do lado, longe demais para ouvir: espera o próximo grito de perto)
          for (let i = 0; i < 70 && !gritou; i++) { T.quadros(15); gritou = g.baloes.todos.join(); }
          { const f = a.atual.f; if (a.dist() > 9) T.poe(f.x + 7, g.cityData.pisoEm(f.x + 7, f.z), f.z, -1.57); T.quadros(2); }
          const chama = T.acao(a.item.name, 'Chamar'); T.quadros(400);
          const m = a.atual.modo;
          return { d0, menor, gritou, chama, m, perto: a.dist() };
        }, t);
        confere(`${t}: aparece, grita e vem quando chamam`, r && r.gritou && r.chama && r.m === 'espera' && r.perto < 2.7, r);
        await E(() => { const { f } = T.g.ambulantes.atual; T.g.player.facing = Math.atan2(f.x - T.g.player.position.x, f.z - T.g.player.position.z); T.quadros(4); });
        const v = await E(() => { const { f, m } = T.g.ambulantes.atual; const c = [m.position.x + f.x, m.position.z + f.z].map((q) => q / 2); const { l } = T.g.ambulantes.atual; const y = Math.atan2(l.dz * l.lado, -l.dx * l.lado) - 0.4 - 0.75; return [[c[0] + Math.sin(y + 0.75) * 3.6, f.a.y + 1.7, c[1] + Math.cos(y + 0.75) * 3.6], [c[0], f.a.y + 0.95, c[1]]]; });
        await foto(`ambulante-${t}`, v[0], v[1], 48);
        const c = await E(() => { const g = T.g; const q = g.wallet.cents; T.acao(g.ambulantes.item.name, 'Comprar'); const b = document.querySelector('.panel:not(.hidden) .row button'); const id = b?.dataset.id; b?.click(); T.fecha(); return { gastou: q - g.wallet.cents, id, tem: id && g.wallet.count(id) }; });
        confere(`${t}: compra`, c.gastou > 0 && c.tem > 0, c);
      }
    },
    async som() {
      const r = await E(() => {
        const g = T.g; T.dia(2, 10); T.poe(-60, 0.47, 5.6, 1.57); T.quadros(20);
        for (let i = 0; i < 40 && !g.carroDeSom.carro; i++) { g.carroDeSom.nasce(); T.quadros(10); }
        if (!g.carroDeSom.carro) return null;
        const falas = new Set(); let v = 0; let perto = 999;
        for (let i = 0; i < 90 && g.carroDeSom.carro; i++) { T.quadros(30); g.baloes.todos.forEach((q) => falas.add(q)); v = Math.max(v, g.carroDeSom.carro?.v ?? 0); perto = Math.min(perto, g.carroDeSom.carro?.group.position.distanceTo(g.player.position) ?? 999); if (falas.size > 2 && perto < 12) break; }
        return { falas: [...falas], v, perto, vivo: !!g.carroDeSom.carro };
      });
      confere('o carro de som roda e anuncia', r && r.falas.some((q) => /desconto|É na|oito da noite/.test(q)), r);
      if (r?.vivo) {
        const v = await E(() => { const { group: q } = T.g.carroDeSom.carro; const y = Math.atan2(T.g.carroDeSom.carro.hx, T.g.carroDeSom.carro.hz); const p = q.position; return [[p.x + Math.sin(y + 0.7) * 6.4, p.y + 2.6, p.z + Math.cos(y + 0.7) * 6.4], [p.x, p.y + 1.3, p.z]]; });
        await foto('carro-de-som', v[0], v[1], 50);
      }
      const p = await E(() => {
        const g = T.g; const l = [];
        for (let d = 2; d < 10; d++) { T.dia(d, 10); const h = g.promocao.hoje; l.push([h.nome, h.pct]); }
        for (let d = 2; d < 40; d++) { T.dia(d, 10); if (g.promocao.hoje.id === 'bodega') break; }
        const preco = () => { const it = g.ix.list.find((i) => i.name === 'Seu Zé'); T.poe(it.pos.x, 0.47, it.pos.z + 1.2, Math.PI); T.quadros(20); T.fecha(); T.acao('Seu Zé', 'Comprar'); const q = [...document.querySelectorAll('.panel:not(.hidden) .price')].map((e) => e.textContent); const m = document.querySelector('.panel:not(.hidden) .panel-msg')?.textContent; T.fecha(); return [q[0], m]; };
        const com = preco(); g.clock.minutes += 1440; const sem = preco(); g.clock.minutes -= 1440;
        return { l, com, sem, radio: g.radio.promo() };
      });
      confere('a promoção muda por dia e vale no preço', new Set(p.l.map((q) => q[0])).size > 4 && /Promoção de hoje/.test(p.com[1]) && p.com[0] !== p.sem[0] && !/Promoção/.test(p.sem[1]) && /Bodega/.test(p.radio), p);
    },
    async pelada() {
      const ok = await nasce('pelada', 16.5);
      confere('pelada: aparece perto de você', !!ok, ok);
      if (!ok) return;
      await E(() => T.quadros(200));
      await vista('pelada-na-rua', 8.5, 3.4, 50, 0.7);
      const r = await E(() => { const g = T.g; const c = g.acontecimentos.atual; const p = g.player; T.poe(c.l.x, g.cityData.pisoEm(c.l.x, c.l.z), c.l.z, 0); T.quadros(10); const a = T.acao('Pelada na rua', 'Entrar'); const l = new Set(); const b = c.coisas[1]; let andou = 0; let x = b.position.x; for (let i = 0; i < 400 && !c.feito; i++) { T.quadros(20); g.baloes.todos.forEach((q) => l.add(q)); andou += Math.abs(b.position.x - x); x = b.position.x; } return { a, feito: c.feito, t: T.aviso(), andou, l: [...l] }; });
      confere('pelada: entra, tem gol e acaba', !!r.a && r.feito && r.andou > 10 && r.l.some((q) => /Goool/.test(q)), r);
    },
    async aniversario() {
      const ok = await nasce('aniversario', 17);
      confere('aniversario: aparece perto de você', !!ok, ok);
      if (!ok) return;
      await vista('aniversario', 4.6, 2.0, 50);
      const r = await E(() => { const g = T.g; const c = g.acontecimentos.atual; chega(c, -0.9); const a = T.acao('Aniversário na calçada', 'Cantar'); T.quadros(30); const b = g.baloes.todos; return new Promise((ok) => setTimeout(() => ok({ a, b, bolo: g.wallet.count('bolo'), feito: c.feito, t: T.aviso() }), 5200)); });
      confere('aniversario: canta e ganha bolo', !!r.a && r.b.length > 2 && r.bolo > 0 && r.feito, r);
    },
    async carro() {
      const ok = await nasce('carro', 9);
      confere('carro: aparece perto de você', !!ok, ok);
      if (!ok) return;
      await vista('carro-quebrado', 5.6, 2.2, 52, 0.75);
      const r = await E(() => { const g = T.g; const c = g.acontecimentos.atual; chega(c, 0.4, 1.4); const d = g.wallet.cents; const a = T.acao('Carro quebrado', 'Ajudar'); T.escolhe('Empurrar'); return new Promise((ok) => setTimeout(() => { T.quadros(10); ok({ a, ganhou: g.wallet.cents - d, feito: c.feito, sumiu: !c.carro, n: g.radio.guarda().noticias?.[0]?.que }); }, 4000)); });
      confere('carro: empurra, ele pega e vira notícia', !!r.a && r.ganhou === 1000 && r.feito && r.sumiu && r.n === 'conserto', r);
    },
    async carteira() {
      const ok = await nasce('carteira', 9);
      confere('carteira: aparece perto de você', !!ok, ok);
      if (!ok) return;
      await vista('carteira-perdida', 1.5, 0.9, 42);
      const r = await E(() => { const g = T.g; const a = g.acontecimentos; const c = a.atual; chega(c, 0, 0.8); const p = T.acao('Carteira', 'Pegar'); const ops = T.opcoes(); T.escolhe('Procurar'); T.quadros(4); const q = a.carteira; if (!q) return { p, ops }; const guardado = JSON.parse(JSON.stringify(a.guarda())); a.volta(guardado); T.poe(q.x + 1.2, g.cityData.pisoEm(q.x + 1.2, q.z), q.z, -1.57); T.quadros(30); return { p, ops, q, dono: a.dono?.f.nome }; });
      confere('carteira: acha, escolhe devolver e o dono está lá', r.p && r.q && r.dono, r);
      if (r.dono) {
        const v = await E(() => { const { f } = T.g.acontecimentos.dono; f.olhaPara(T.g.player.position); T.quadros(30); return [[f.x + 1.2, f.a.y + 1.7, f.z + 3.4], [f.x + 0.5, f.a.y + 1, f.z]]; });
        await foto('dono-da-carteira', v[0], v[1], 48);
        const d = await E((nome) => { const g = T.g; const f0 = g.crime.reputacao; const c0 = g.wallet.cents; const a = T.acao(nome, 'Devolver'); T.quadros(5); return { a, fama: g.crime.reputacao - f0, dinheiro: g.wallet.cents - c0, nada: !g.acontecimentos.carteira, n: g.radio.guarda().noticias?.[0]?.que }; }, r.dono);
        confere('carteira: devolve, ganha fama e vira notícia', d.a && d.fama > 0 && d.dinheiro === 1200 && d.nada && d.n === 'carteira', d);
      }
      const ok2 = await nasce('carteira', 9);
      const f = ok2 && await E(() => { const g = T.g; const c = g.acontecimentos.atual; const [f0, d0] = [g.crime.reputacao, g.wallet.cents]; chega(c, 0, 0.8); T.acao('Carteira', 'Pegar'); T.escolhe('Ficar'); return { fama: g.crime.reputacao - f0, dinheiro: g.wallet.cents - d0 }; });
      confere('carteira: ficar com o dinheiro pega mal', f && f.fama < 0 && f.dinheiro >= 2500, f);
    },
    async briga() {
      const ok = await nasce('briga', 9);
      confere('briga: aparece perto de você', !!ok, ok);
      if (!ok) return;
      const falas = await E(() => { const l = new Set(); for (let i = 0; i < 16; i++) { T.quadros(30); T.g.baloes.todos.forEach((q) => l.add(q)); } return [...l]; });
      await vista('briga-de-vizinho', 3.9, 1.9, 48);
      const r = await E(() => { const g = T.g; const c = g.acontecimentos.atual; chega(c, -0.9); const f0 = g.crime.reputacao; const a = T.acao('Briga de vizinho', 'Apartar'); const ops = T.opcoes(); const certa = ops.map((q) => q.match(/Que tal o galo|Um varre|Devolve hoje/)?.[0]).find(Boolean); T.escolhe(certa); T.quadros(5); return { a, atual: g.ix.current?.name, d: Math.hypot(g.player.position.x - c.l.x, g.player.position.z - c.l.z), ops, certa, feito: c.feito, fama: g.crime.reputacao - f0, n: g.radio.guarda().noticias?.[0]?.que }; });
      confere('briga: discutem e você aparta', falas.length > 2 && r.a && r.certa && r.feito && r.fama > 0 && r.n === 'briga', { falas, r });
    },
  };
  await E(() => {
    // chega perto do lugar da surpresa, do lado da pista (ou onde pedir)
    window.chega = (c, at = -0.9, ao = 0) => { const l = c.l; const x = l.x + l.dx * ao - l.dz * at * l.lado; const z = l.z + l.dz * ao + l.dx * at * l.lado; T.poe(x, T.g.cityData.pisoEm(x, z), z, Math.atan2(l.x - x, l.z - z)); T.quadros(12); };
  });
  const nasce = (que, h) => E(([que, h]) => {
    const g = T.g; T.dia(2, h); g.radio.volta({}); T.poe(-60, 0.47, 5.6, 1.57); T.quadros(60); g.acontecimentos.tira();
    for (let i = 0; i < 60 && !g.acontecimentos.atual; i++) { g.player.facing = i; g.acontecimentos.nasce(que); T.quadros(6); }
    const c = g.acontecimentos.atual;
    if (!c) return null;
    const d = Math.hypot(c.l.x - g.player.position.x, c.l.z - g.player.position.z);
    // chega andando pela calçada, de longe
    T.poe(c.l.x + c.l.dx * 7, g.cityData.pisoEm(c.l.x + c.l.dx * 7, c.l.z + c.l.dz * 7), c.l.z + c.l.dz * 7, Math.atan2(-c.l.dx, -c.l.dz)); T.quadros(80);
    return { d: Math.round(d), rua: c.l.via.nome, vivo: !!g.acontecimentos.atual };
  }, [que, h]);
  const vista = async (nome, longe, alto, fov, gira = 0.45) => {
    const v = await E(([longe, alto, gira]) => { const { l } = T.g.acontecimentos.atual; const a = Math.atan2(l.dz * l.lado, -l.dx * l.lado); const y = T.g.cityData.pisoEm(l.x, l.z); const b = a + gira; return [[l.x + Math.sin(b) * longe, y + alto, l.z + Math.cos(b) * longe], [l.x, y + (longe < 3 ? 0.2 : 0.95), l.z]]; }, [longe, alto, gira]);
    await foto(nome, v[0], v[1], fov);
  };
  for (const k of so ?? Object.keys(PARTES)) await PARTES[k]().catch((e) => confere(`${k} até o fim`, false, e.message.slice(0, 500)));
  confere('sem erros no console', !erros.length, erros.slice(0, 5).join('\n'));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
