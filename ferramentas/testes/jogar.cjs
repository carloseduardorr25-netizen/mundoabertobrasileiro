// Joga de verdade: o boneco anda, abre porta, liga as coisas, compra, trabalha na padaria, paga o
// aluguel, sobe a escada da laje e pula. Tudo pelos mesmos comandos de quem joga (andar, E e R).
// uso: node jogar.cjs [partes]   (sem nada, tudo; dá para rodar as partes juntas, ex.: node jogar.cjs bar,salao)
// partes: casa lojas trabalho rua fliperama bar lanhouse salao farmacia restaurante locadora
const { chromium } = require('playwright');
const so = process.argv[2]?.split(',');
let falhas = 0;
const erros = [];
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};

async function abre(browser) {
  // tela pequena: o jogo é o mesmo e o teste anda mais depressa
  const ctx = await browser.newContext({ viewport: { width: 422, height: 195 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.tap('#hud-overlay');
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const g = window.__game;
    const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
    const V = g.player.root.position.constructor;
    window.T = {
      g,
      dorme,
      pe: () => { const p = g.player.feet(); return [p.x, p.y, p.z].map((v) => +v.toFixed(2)); },
      /** Põe o boneco num ponto (os pés em y). */
      async poe(x, y, z) {
        g.player.standUp?.();
        g.player.teleport(new V(x, y + 0.95, z));
        g.city.prime(x, z);
        await dorme(500);
      },
      /** Anda até cada ponto, empurrando o direcional para a frente. Devolve onde parou e se chegou. */
      async anda(pontos, { corre = false, limite = 9, perto = 0.3 } = {}) {
        for (const [x, z] of pontos) {
          const fim = performance.now() + limite * 1000;
          for (;;) {
            const p = g.player.feet();
            const dx = x - p.x, dz = z - p.z;
            if (Math.hypot(dx, dz) < perto) break;
            if (performance.now() > fim) { g.input.setVirtualMove(0, 0, false); return { chegou: false, pe: T.pe(), alvo: [x, z] }; }
            g.cam.yaw = Math.atan2(-dx, -dz);
            g.input.setVirtualMove(0, 1, corre);
            await dorme(16);
          }
        }
        g.input.setVirtualMove(0, 0, false);
        await dorme(250);
        return { chegou: true, pe: T.pe() };
      },
      /** Vira para o objeto e usa a ação que tem esse texto (E, R ou a que for). */
      async usa(nome, texto) {
        const longe = (i) => Math.hypot(i.pos.x - g.player.feet().x, i.pos.z - g.player.feet().z);
        const it = g.ix.list.filter((i) => i.name === nome && longe(i) < 2.6).sort((a, b) => longe(a) - longe(b))[0];
        if (!it) return { ok: false, porque: `não achei "${nome}" por perto` };
        let viu = '';
        for (let k = 0; k < 40; k++) {
          if (!g.player.anchor) g.player.facing = Math.atan2(it.pos.x - g.player.feet().x, it.pos.z - g.player.feet().z);
          await dorme(50);
          const c = g.ix.current;
          const a = c?.actions().map((q) => q.label) ?? [];
          viu = `${c?.name ?? 'nada'} [${a.join(' | ')}]`;
          const i = c?.name === nome ? a.findIndex((l) => l.toLowerCase().includes(texto.toLowerCase())) : -1;
          if (i < 0) continue;
          if (i < 2) { const t = i ? 'KeyR' : 'KeyE'; g.input.press(t); await dorme(60); g.input.release(t); } else g.ix.trigger(i);
          await dorme(150);
          return { ok: true, fez: a[i] };
        }
        return { ok: false, porque: `na mira: ${viu}` };
      },
      /** Aperta "Sair" ou "Fechar" no painel que está aberto. */
      async fecha() {
        document.querySelector('.panel:not(.hidden) .leave')?.click();
        await dorme(200);
      },
      aviso: () => document.getElementById('hud-toast').textContent,
      /** Pula para uma hora do jogo sem gastar as necessidades (sem isso, o boneco desmaia de cansaço). */
      async hora(minutos) {
        const n = g.needs, u = n.update;
        n.update = () => {};
        g.clock.minutes = minutos;
        await dorme(250);
        n.update = u;
      },
    };
  });
  return page;
}
const texto = (r) => r.fez ?? r.porque ?? JSON.stringify(r);
const usa = (page, nome, acao) => page.evaluate(([n, a]) => T.usa(n, a), [nome, acao]);
const poe = (page, x, y, z) => page.evaluate(([x, y, z]) => T.poe(x, y, z), [x, y, z]);
const hora = (page, h, dia = 0) => page.evaluate((m) => T.hora(m), dia * 1440 + h * 60);
const aviso = (page) => page.evaluate(() => T.aviso());
const anda = (page, pontos, o) => page.evaluate(([p, o]) => T.anda(p, o), [pontos, o]);

async function casa(browser) {
  const page = await abre(browser);
  await hora(page, 18.5);
  // porta fechada segura; aberta, passa
  await poe(page, -5.2, 0.45, 16.6);
  let r = await anda(page, [[-9, 16.6]], { limite: 2 });
  confere('porta da rua fechada não deixa passar', !r.chegou && r.pe[0] > -6.6, r.pe.join(' '));
  await poe(page, -5.4, 0.45, 16.6);
  confere('abre a porta da rua', (r = await usa(page, 'Porta da rua', 'Abrir')).ok, texto(r));
  await page.waitForTimeout(900);
  r = await anda(page, [[-7.5, 16.6], [-9, 16.8], [-10.5, 17.05], [-12.4, 17.05]]);
  confere('entra andando pela sala até a cozinha', r.chegou, r.pe.join(' '));
  // cozinha: fogo, panela, filtro
  await page.evaluate(() => { __game.wallet.addItem('flocao', 1); });
  await poe(page, -15.4, 0.47, 14.7);
  confere('acende o fogão', (r = await usa(page, 'Fogão', 'Acender')).ok, texto(r));
  await poe(page, -15.95, 0.47, 14.95);
  confere('põe o cuscuz no fogo', (r = await usa(page, 'Panela', 'Fazer')).ok, texto(r));
  await hora(page, 19);
  confere('o cuscuz fica pronto', (r = await usa(page, 'Panela', 'Tirar')).ok, texto(r));
  confere('foi para a sacola', (await page.evaluate(() => __game.wallet.count('cuscuz'))) > 0);
  await poe(page, -15.4, 0.47, 14.7);
  for (let k = 0; k < 4 && (await page.evaluate(() => __game.ix.list.find((i) => i.name === 'Fogão').actions().some((a) => a.label.startsWith('Apagar')))); k++) await usa(page, 'Fogão', 'Apagar');
  const sede = await page.evaluate(() => (__game.needs.sede = 40));
  await poe(page, -12.2, 0.47, 14.6);
  confere('bebe água do filtro', (r = await usa(page, 'Filtro de barro', 'Beber')).ok, texto(r));
  await page.waitForTimeout(600);
  confere('a sede passa', (await page.evaluate(() => __game.needs.sede)) > sede + 5, Math.round(await page.evaluate(() => __game.needs.sede)));
  // sala: luz, TV, sofá
  await poe(page, -7.9, 0.47, 15.8);
  confere('acende a luz da sala', (r = await usa(page, 'Interruptor (sala)', 'Acender')).ok, texto(r));
  await poe(page, -9.6, 0.47, 18.2);
  confere('liga a TV', (r = await usa(page, 'TV', 'Ligar')).ok, texto(r));
  await poe(page, -9.8, 0.47, 14.8);
  confere('senta no sofá', (r = await usa(page, 'Sofá', 'Sentar')).ok && (await page.evaluate(() => __game.player.anchor?.kind)) === 'sit', texto(r));
  r = await anda(page, [[-9.4, 16.4]], { limite: 4 });
  confere('levanta do sofá andando', r.chegou && !(await page.evaluate(() => __game.player.anchor)), r.pe.join(' '));
  // quarto e banheiro
  r = await anda(page, [[-8.1, 19.2], [-8.1, 21.4]]);
  confere('vai da sala para o quarto', r.chegou, r.pe.join(' '));
  await poe(page, -8.6, 0.47, 25.6);
  const roupa = await page.evaluate(() => __game.player.look.outfit.name);
  confere('abre o guarda-roupa', (r = await usa(page, 'Guarda-roupa', 'Abrir')).ok, texto(r));
  confere('troca de roupa', (r = await usa(page, 'Guarda-roupa', '')).ok, `${roupa}: ${texto(r)}`);
  await poe(page, -8.9, 0.47, 25.4);
  const antes = await page.evaluate(() => { __game.needs.energia = 30; return __game.clock.minutes; });
  confere('deita na cama', (r = await usa(page, 'Cama', 'Deitar')).ok && (await page.evaluate(() => __game.player.anchor?.kind)) === 'lie', texto(r));
  confere('dorme', (r = await usa(page, 'Cama', 'Dormir')).ok, texto(r));
  await page.waitForTimeout(2500);
  const d = await page.evaluate(() => ({ m: __game.clock.minutes, e: __game.needs.energia, h: __game.clock.timeText() }));
  confere('a noite passa e o cansaço some', d.m > antes + 200 && d.e > 60, `acordou às ${d.h}, energia ${Math.round(d.e)}`);
  await poe(page, -15.1, 0.47, 21.9);
  await page.evaluate(() => { __game.needs.higiene = 30; });
  confere('liga o chuveiro', (r = await usa(page, 'Chuveiro', 'Ligar')).ok, texto(r));
  await poe(page, -15.6, 0.47, 21.4);
  await page.waitForTimeout(2500);
  const h = await page.evaluate(() => __game.needs.higiene);
  confere('fica limpo no banho', h > 34, Math.round(h));
  await page.context().close();
}

async function lojas(browser) {
  const page = await abre(browser);
  await hora(page, 9);
  // bodega: entra a pé, compra na hora e no fiado
  await poe(page, 30.7, 0.3, -5.4);
  let r = await anda(page, [[30.7, -9.6], [30.3, -12.9]]);
  confere('entra andando na bodega', r.chegou, r.pe.join(' '));
  const c0 = await page.evaluate(() => __game.wallet.cents);
  confere('fala com Seu Zé', (r = await usa(page, 'Seu Zé', 'Comprar')).ok, texto(r));
  confere('abre a lista de compras', await page.evaluate(() => __game.panel.isOpen));
  await page.evaluate(() => document.querySelector('.panel .row button[data-f="0"]').click());
  await page.evaluate(() => document.querySelector('.panel .row button[data-f="1"]:not([disabled])').click());
  const c = await page.evaluate(() => ({ c: __game.wallet.cents, d: __game.wallet.debt('bodega'), n: [...__game.wallet.items.values()].reduce((a, b) => a + b, 0) }));
  confere('compra uma coisa na hora e outra no fiado', c.c < c0 && c.d > 0 && c.n >= 2, `gastou ${(c0 - c.c) / 100}, deve ${c.d / 100}`);
  await page.evaluate(() => T.fecha());
  await poe(page, 32.6, 0.2, -10.4);
  confere('pega um picolé', (r = await usa(page, 'Freezer de picolé', 'Pegar picolé')).ok, texto(r));
  // padaria: entra a pé, compra e senta no banquinho
  await poe(page, -27.2, 0.3, -5.4);
  r = await anda(page, [[-27.2, -9.6], [-28.6, -11.2], [-29.6, -12.5], [-30.4, -12.55]]);
  confere('entra andando na padaria', r.chegou, r.pe.join(' '));
  confere('fala com Dona Fátima', (r = await usa(page, 'Dona Fátima', 'Comprar')).ok, texto(r));
  await page.evaluate(() => document.querySelector('.panel .row button[data-f="0"]').click());
  await page.evaluate(() => T.fecha());
  await poe(page, -31.2, 0.2, -11.2);
  confere('senta no banquinho', (r = await usa(page, 'Banquinho', 'Sentar')).ok && (await page.evaluate(() => __game.player.anchor?.kind)) === 'sit', texto(r));
  // sacola: come o que comprou
  await page.evaluate(() => { __game.player.standUp(); __game.needs.fome = 40; });
  await page.waitForTimeout(200);
  await page.evaluate(() => { __game.input.press('KeyI'); setTimeout(() => __game.input.release('KeyI'), 60); });
  await page.waitForTimeout(300);
  confere('abre a sacola', await page.evaluate(() => __game.bag.isOpen));
  const comeu = await page.evaluate(async () => {
    const b = [...document.querySelectorAll('.panel .row button')].find((q) => /comer/i.test(q.textContent));
    if (!b) return 'sem nada para comer: ' + [...document.querySelectorAll('.panel .row')].map((q) => q.textContent.trim().replace(/\s+/g, ' ')).join(', ');
    b.click();
    await T.dorme(200);
    return __game.needs.fome;
  });
  confere('come o pão da sacola', comeu > 41, comeu);
  await page.evaluate(() => T.fecha());
  confere('fecha a sacola', !(await page.evaluate(() => __game.bag.isOpen)));
  // orelhão na praça
  await poe(page, 30.5, 0.2, 8.9);
  await page.evaluate(() => { __game.salvo.partes.get('cartao').parte.volta({ unidades: 5 }); });
  confere('liga do orelhão', (r = await usa(page, 'Orelhão', 'Ligar')).ok, texto(r));
  // aluguel com a Dona Socorro
  await page.waitForTimeout(300);
  await hora(page, 17);
  await page.evaluate(() => { __game.wallet.cents = 20000; });
  await poe(page, -4.4, 0.45, 31.3);
  const v0 = await page.evaluate(() => __game.household.rentDue);
  confere('paga o aluguel', (r = await usa(page, 'Dona Socorro', 'Pagar')).ok, texto(r));
  const a = await page.evaluate(() => ({ c: __game.wallet.cents, v: __game.household.rentDue }));
  confere('saem R$ 150,00 e o próximo fica para o mês que vem', a.c === 5000 && a.v > v0, `sobrou ${a.c / 100}, vence no dia ${v0} -> ${a.v} · ${await aviso(page)}`);
  await page.context().close();
}

/** Entra a pé numa loja da avenida, da calçada até o ponto dado. */
async function entra(page, nome, x, dentro) {
  await poe(page, x, 0.3, -5.4);
  const r = await anda(page, [[x, -9.6], ...dentro]);
  confere(`entra andando: ${nome}`, r.chegou, r.pe.join(' '));
}
/** Espera a tela escura de "passar o tempo" acabar. */
const passou = (page) => page.waitForTimeout(3000);
const estado = (page) => page.evaluate(() => {
  const g = __game;
  return { cents: g.wallet.cents, itens: Object.fromEntries(g.wallet.items), min: g.clock.minutes, div: g.needs.diversao, fome: g.needs.fome, sede: g.needs.sede, hig: g.needs.higiene, painel: g.panel.isOpen, senta: g.player.anchor?.kind };
});
const compra = (page, id) => page.evaluate(async (id) => {
  const b = document.querySelector(`.panel:not(.hidden) .row button[data-id="${id}"]`);
  if (!b) return 'sem botão: ' + [...document.querySelectorAll('.panel:not(.hidden) .row')].map((q) => q.textContent.trim().replace(/\s+/g, ' ')).join(' | ');
  b.click();
  await T.dorme(150);
  return '';
}, id);
/** Dinheiro no bolso e as necessidades em ordem, para o teste não depender do que veio antes. */
const prepara = (page) => page.evaluate(() => { __game.wallet.cents = 20000; Object.assign(__game.needs, { fome: 50, sede: 50, energia: 90, higiene: 60, diversao: 40, calor: 30 }); });

async function fliperama(browser) {
  const page = await abre(browser);
  let r, a, b;
  await hora(page, 17, 2);
  await prepara(page);
  await entra(page, 'fliperama', -45.5, [[-45.0, -10.6], [-43.4, -10.8]]);
  confere('sem ficha, a máquina não liga', await page.evaluate(() => __game.wallet.count('ficha')) === 0);
  confere('fala com Naldo', (r = await usa(page, 'Naldo (fichas)', 'Comprar fichas')).ok, texto(r));
  a = await estado(page);
  let f = await compra(page, 'ficha5');
  await page.evaluate(() => T.fecha());
  b = await estado(page);
  confere('compra cinco fichas', !f && b.itens.ficha === 5 && b.cents < a.cents, f || `${b.itens.ficha} fichas por ${(a.cents - b.cents) / 100}`);
  await poe(page, -48.7, 0.2, -11.4);
  confere('joga Punho Turbo', (r = await usa(page, 'Punho Turbo', 'Jogar')).ok, texto(r));
  await passou(page);
  a = await estado(page);
  confere('gasta uma ficha, passa o tempo e diverte', a.itens.ficha === 4 && a.min - b.min > 9 && a.div > b.div + 5, `${await aviso(page)}`);
  await poe(page, -45.0, 0.2, -15.1);
  confere('joga sinuca', (r = await usa(page, 'Mesa de sinuca', 'Jogar')).ok, texto(r));
  await passou(page);
  await poe(page, -45.6, 0.2, -12.5);
  confere('joga totó', (r = await usa(page, 'Totó', 'Jogar')).ok, texto(r));
  await passou(page);
  confere('o totó gasta ficha', (await estado(page)).itens.ficha === 3);
  await page.context().close();
}

async function bar(browser) {
  const page = await abre(browser);
  let r, a, f;
  await hora(page, 18, 2);
  await prepara(page);
  await entra(page, 'bar', -36.6, [[-36.4, -12.4], [-35.6, -15.2]]);
  confere('fala com Chico', (r = await usa(page, 'Chico', 'Pedir')).ok, texto(r));
  f = (await compra(page, 'caldo')) || (await compra(page, 'refri_lata'));
  await page.evaluate(() => T.fecha());
  a = await estado(page);
  confere('compra caldo e refrigerante', !f && a.itens.caldo === 1 && a.itens.refri_lata === 1, f);
  await poe(page, -35.6, 0.2, -11.9);
  await poe(page, -37.9, 0.2, -10.2);
  confere('senta na cadeira do bar', (r = await usa(page, 'Cadeira do bar', 'Sentar')).ok && (await estado(page)).senta === 'sit', texto(r));
  confere('come o que comprou, sentado', (r = await usa(page, 'Cadeira do bar', 'Comer')).ok && (await page.evaluate(() => __game.bag.isOpen)), texto(r));
  f = await page.evaluate(async () => {
    const f0 = __game.needs.fome;
    const l = [...document.querySelectorAll('.panel:not(.hidden) .row')].find((q) => /caldo/i.test(q.textContent));
    l?.querySelector('button')?.click();
    await T.dorme(200);
    return __game.needs.fome - f0;
  });
  confere('o caldo mata a fome', f > 10, f);
  await page.evaluate(async () => { await T.fecha(); __game.player.standUp(); });
  await poe(page, -38.0, 0.2, -12.6);
  confere('entra no dominó', (r = await usa(page, 'Mesa de dominó', 'dominó')).ok, texto(r));
  await passou(page);
  await page.context().close();
}

async function lanhouse(browser) {
  const page = await abre(browser);
  let r, a, b, f;
  await hora(page, 15, 2);
  await prepara(page);
  await entra(page, 'lan house', -17.3, [[-16.2, -11.4], [-15.4, -15.4]]);
  confere('fala com Júnior', (r = await usa(page, 'Júnior (balcão)', 'Comprar tempo')).ok, texto(r));
  f = await compra(page, 't60');
  await page.evaluate(() => T.fecha());
  confere('compra uma hora', !f && (await page.evaluate(() => __game.salvo.foto().partes.lanhouse.credito)) === 60, f || (await aviso(page)));
  await poe(page, -19.6, 0.2, -12.2);
  confere('senta no computador', (r = await usa(page, 'Computador', 'Sentar')).ok && (await estado(page)).senta === 'sit', texto(r));
  a = await estado(page);
  confere('joga em rede', (r = await usa(page, 'Computador', 'Jogar em rede')).ok, texto(r));
  await passou(page);
  b = await estado(page);
  confere('gasta 30 minutos do tempo comprado', (await page.evaluate(() => __game.salvo.foto().partes.lanhouse.credito)) === 30 && b.min - a.min > 29 && b.div > a.div + 8, await aviso(page));
  await page.evaluate(() => __game.player.standUp());
  await page.context().close();
}

async function salao(browser) {
  const page = await abre(browser);
  let r, a, f;
  await hora(page, 14, 2);
  await prepara(page);
  await entra(page, 'salão', -8.4, [[-8.2, -13.4], [-8.9, -13.6]]);
  confere('fala com Netinha', (r = await usa(page, 'Netinha', 'Pedir')).ok, texto(r));
  f = await compra(page, 'loiro');
  await passou(page);
  a = await page.evaluate(() => ({ ...__game.player.look.aparencia, dinheiro: __game.wallet.cents, painel: __game.panel.isOpen }));
  confere('pinta o cabelo e sai sem o boné', !f && a.hair === '#cfa352' && a.semBone && a.dinheiro < 20000 && !a.painel, f || JSON.stringify(a));
  await usa(page, 'Netinha', 'Pedir');
  f = await compra(page, 'raspado');
  await passou(page);
  a = await page.evaluate(() => __game.player.look.aparencia);
  confere('corta o cabelo', !f && a.corte === 'raspado', f || JSON.stringify(a));
  await page.context().close();
}

async function farmacia(browser) {
  const page = await abre(browser);
  let r, a, f;
  await hora(page, 12, 2);
  await prepara(page);
  await entra(page, 'farmácia', 0.5, [[1.8, -11], [1.6, -14.7], [0.2, -14.8]]);
  confere('fala com Dona Lúcia', (r = await usa(page, 'Dona Lúcia', 'Comprar')).ok, texto(r));
  f = await compra(page, 'soro');
  await page.evaluate(() => T.fecha());
  confere('compra soro', !f && (await estado(page)).itens.soro === 1, f);
  await poe(page, 3.7, 0.2, -10.6);
  confere('sobe na balança', (r = await usa(page, 'Balança', 'Subir')).ok, texto(r));
  await poe(page, 3.5, 0.2, -13.1);
  confere('mede a pressão', (r = await usa(page, 'Medir a pressão', 'Medir')).ok, texto(r) + ' · ' + (await aviso(page)));
  await poe(page, 3.8, 0.2, -14.75);
  a = await estado(page);
  confere('bebe água de graça', (r = await usa(page, 'Bebedouro', 'Beber')).ok && (await estado(page)).sede > a.sede + 15, texto(r));
  await page.context().close();
}

/** Serve-se, senta e come. */
async function restaurante(browser) {
  const page = await abre(browser);
  let r, a, b, f;
  await hora(page, 12, 2);
  await prepara(page);
  await entra(page, 'restaurante', 10.9, [[9.2, -9.9], [9.2, -12.7], [8.6, -14.8]]);
  a = await estado(page);
  confere('se serve no bufê', (r = await usa(page, 'Bufê self-service', 'Se servir')).ok && (await estado(page)).cents === a.cents - 500, texto(r));
  await poe(page, 10.0, 0.2, -10.3);
  confere('senta à mesa', (r = await usa(page, 'Cadeira do restaurante', 'Sentar')).ok && (await estado(page)).senta === 'sit', texto(r));
  confere('come o prato', (r = await usa(page, 'Cadeira do restaurante', 'Comer')).ok, texto(r));
  await passou(page);
  b = await estado(page);
  confere('mata a fome', b.fome > a.fome + 20, `${a.fome.toFixed(0)} -> ${b.fome.toFixed(0)}`);
  await page.evaluate(() => __game.player.standUp());
  await poe(page, 14.2, 0.2, -15.2);
  confere('pede um prato no caixa', (r = await usa(page, 'Dona Raimunda', 'Pedir')).ok, texto(r));
  f = await page.evaluate(async () => { const b = document.querySelector('.panel:not(.hidden) .row button'); const c = __game.wallet.cents; b.click(); await T.dorme(200); return c - __game.wallet.cents; });
  confere('o prato sai pago e o painel fecha', f > 0 && !(await estado(page)).painel, `${f / 100}`);
  await page.context().close();
}

/** Aluga, vê o filme na TV de casa e devolve com multa por atraso. */
async function locadora(browser) {
  const page = await abre(browser);
  let r, a, b;
  await hora(page, 12, 2);
  await prepara(page);
  await entra(page, 'locadora', 21.3, [[23, -11.4], [23.6, -14.9]]);
  confere('fala com Cíntia', (r = await usa(page, 'Cíntia', 'Alugar')).ok, texto(r));
  await page.evaluate(async () => { document.querySelector('.panel:not(.hidden) .row button').click(); await T.dorme(200); });
  a = await page.evaluate(() => __game.fita.filme);
  confere('aluga um filme', !!a, `${a?.nome} · ${await aviso(page)}`);
  // sai a pé, com a fita na mão, e vê o filme em casa
  await poe(page, -9.4, 0.5, 19.0);
  await page.evaluate(() => { __game.needs.diversao = 30; });
  r = await usa(page, 'TV', 'Ver');
  await passou(page);
  confere('vê o filme na TV de casa', r.ok && (await estado(page)).div > 40, `${texto(r)} · ${await aviso(page)}`);
  await hora(page, 16, 6);
  await prepara(page);
  await poe(page, 23.6, 0.2, -14.9);
  a = await estado(page);
  confere('devolve o filme', (r = await usa(page, 'Cíntia', 'Devolver')).ok && (await page.evaluate(() => !__game.fita.filme)), texto(r));
  b = await estado(page);
  confere('paga a multa do atraso', b.cents < a.cents, `${(a.cents - b.cents) / 100} · ${await aviso(page)}`);
  // fechada de madrugada: ninguém atende (com gente dentro, a loja espera a pessoa sair)
  await poe(page, 21.3, 0.3, -5.4);
  await hora(page, 27, 6);
  await page.waitForTimeout(400);
  confere('fechada, ninguém atende', await page.evaluate(() => !__game.ix.list.find((i) => i.name === 'Cíntia').actions().length));
  await page.context().close();
}

async function trabalho(browser) {
  const page = await abre(browser);
  await hora(page, 9);
  await poe(page, -30.4, 0.2, -12.55);
  let r = await usa(page, 'Dona Fátima', 'Pedir emprego');
  confere('consegue o emprego na padaria', r.ok && (await page.evaluate(() => __game.job.hired)), texto(r));
  // no dia seguinte, 5h50, limpo e descansado
  await hora(page, 5.85, 1);
  await page.evaluate(() => { Object.assign(__game.needs, { higiene: 90, energia: 95, fome: 90, sede: 90, calor: 20 }); });
  await poe(page, -27.2, 0.2, -10);
  await page.waitForTimeout(500);
  await poe(page, -31, 0.2, -15.6);
  confere('bate o ponto e veste o uniforme', (r = await usa(page, 'Relógio de ponto', 'entrada')).ok && (await page.evaluate(() => __game.job.onDuty)), texto(r));
  // no primeiro turno a Dona Fátima explica o serviço e uma seta mostra cada passo
  const explicou = await page.evaluate(() => { const b = [...document.querySelectorAll('.opcao')].find((e) => /Me mostra/.test(e.textContent)); b?.querySelector('button').click(); return !!b; });
  confere('no primeiro turno vem a explicação do serviço', explicou && !(await page.evaluate(() => __game.escolha.isOpen)));
  const onde = { pao: [-28.8, -17.1], paodoce: [-27.3, -17.1], bolo: [-25.8, -17.1], cafe: [-24.2, -17.1], leite: [-24.3, -16.2] };
  const nomes = { pao: 'Cesto de pão francês', paodoce: 'Pão doce', bolo: 'Bolo de milho', cafe: 'Máquina de café', leite: 'Geladeira de leite' };
  const acoes = { pao: 'Pegar 1', paodoce: 'Pegar', bolo: 'Cortar', cafe: 'Tirar café', leite: 'Pegar saco' };
  for (let k = 1; k <= 2; k++) {
    // espera o freguês chegar ao balcão (o relógio anda, os passos dele não)
    const pedido = await page.evaluate(async () => {
      const g = __game;
      for (let i = 0; i < 300; i++) {
        const c = g.padaria.customers.find((q) => !q.leaving && q.slot === 0 && !q.path.length);
        if (c) { c.patience = c.max = 500; return { nome: c.name, itens: [...c.order] }; }
        if (!g.padaria.customers.length) g.clock.minutes += 1;
        await T.dorme(60);
      }
      return null;
    });
    if (!pedido) { confere(`freguês ${k} chega ao balcão`, false); break; }
    const pegou = [];
    for (const [id, n] of pedido.itens) {
      await poe(page, onde[id][0], 0.2, onde[id][1]);
      for (let i = 0; i < n; i++) {
        r = await usa(page, nomes[id], acoes[id]);
        if (!r.ok) pegou.push(`${id}: ${texto(r)}`);
        if (id === 'cafe') await page.waitForTimeout(2600);
      }
    }
    if (k === 1) {
      // pegou o que não era: devolve no próprio balcão, sem ir à lixeira
      await page.evaluate((id) => __game.padaria.hand.set(id, (__game.padaria.hand.get(id) ?? 0) + 3), pedido.itens[0][0]);
      const guia = await page.evaluate(async () => { await T.dorme(200); return document.querySelector('.hud-work')?.textContent ?? ''; });
      await poe(page, -26.5, 0.2, -14.4);
      r = await usa(page, 'Freguês', 'Devolver 3');
      const certo = await page.evaluate((itens) => itens.every(([i, n]) => __game.padaria.hand.get(i) === n), pedido.itens);
      confere('devolve no balcão o que pegou a mais', r.ok && certo && /não é do pedido/.test(guia), `${texto(r)} · guia: ${guia.split('➜')[1] ?? 'nenhum'}`);
    }
    const mao = await page.evaluate(() => [...__game.padaria.hand].map(([i, n]) => `${n}× ${i}`).join(', '));
    await poe(page, -26.5, 0.2, -14.4);
    r = await usa(page, 'Freguês', 'Entregar');
    const s = await page.evaluate(() => __game.job.served);
    confere(`atende o freguês ${k}`, r.ok && s === k, `${pedido.nome} pediu ${pedido.itens.map(([i, n]) => `${n}× ${i}`).join(', ')}; na mão ${mao || 'nada'}${pegou.length ? ' · ' + pegou.join('; ') : ''} · ${texto(r)}`);
  }
  // deu a hora: bate o ponto e recebe
  await hora(page, 10.05, 1);
  const c0 = await page.evaluate(() => __game.wallet.cents);
  await poe(page, -31, 0.2, -15.6);
  confere('bate o ponto na saída', (r = await usa(page, 'Relógio de ponto', 'saída')).ok && !(await page.evaluate(() => __game.job.onDuty)), texto(r));
  const g1 = await page.evaluate(() => ({ c: __game.wallet.cents, roupa: __game.player.look.outfit.name, adv: __game.job.warnings }));
  confere('recebe a diária e volta a roupa de antes', g1.c > c0 + 1000, `ganhou ${(g1.c - c0) / 100}; roupa ${g1.roupa}; advertências ${g1.adv}`);
  await page.context().close();
}

async function rua(browser) {
  const page = await abre(browser);
  await hora(page, 9);
  await page.evaluate(() => { const n = __game.needs; n.update = () => {}; Object.assign(n, { fome: 90, sede: 90, energia: 90 }); });
  // velocidade andando e correndo, e altura do pulo (relógio da física, não o do computador)
  const v = await page.evaluate(async () => {
    const g = __game, P = g.player, dt = 1 / 60;
    const passo = (n) => { for (let i = 0; i < n; i++) { P.update(dt, g.input, g.cam.yaw); g.physics.step(); } };
    await T.poe(-3, 0, 5.5);
    g.cam.yaw = -Math.PI / 2;
    const onde = () => { const p = P.body.translation(); return { x: p.x, y: p.y, z: p.z }; };
    const mede = (corre) => { g.input.setVirtualMove(0, 1, corre); passo(40); const a = onde(); passo(60); const b = onde(); g.input.setVirtualMove(0, 0, false); return Math.hypot(b.x - a.x, b.z - a.z); };
    const anda = mede(false), corre = mede(true);
    passo(60);
    const y0 = onde().y;
    g.input.press('Space'); passo(2); g.input.release('Space');
    let alto = 0, n = 0;
    do { passo(1); alto = Math.max(alto, onde().y - y0); n++; } while (!P.grounded && n < 200);
    return { anda, corre, alto, tempo: n * dt, volta: onde().y - y0 };
  });
  confere('anda e corre', v.anda > 1 && v.anda < 2.5 && v.corre > 3 && v.corre < 7, `${v.anda.toFixed(2)} e ${v.corre.toFixed(2)} m/s`);
  confere('pula e volta para o chão', v.alto > 0.5 && v.alto < 1.6 && Math.abs(v.volta) < 0.1, `${v.alto.toFixed(2)} m de altura, ${v.tempo.toFixed(2)} s no ar`);
  // da rua, pela passagem entre as casas, até a escada; por ela até a laje, e desce para a praça
  await poe(page, 2, 0.1, 28.4);
  let r = await anda(page, [[5.6, 28.4], [9, 28.4], [18.4, 28.45]], { limite: 10 });
  confere('vai da Rua do Calçamento até o pé da escada', r.chegou, r.pe.join(' '));
  r = await anda(page, [[19.4, 28.45], [23.4, 28.45], [23.2, 30.4]], { limite: 12 });
  confere('sobe a escada até a laje', r.chegou && r.pe[1] > 2.8, r.pe.join(' '));
  r = await anda(page, [[23.3, 28.5], [18.5, 28.45], [18.6, 27.6], [20.4, 26.6], [24, 24]], { limite: 12 });
  confere('desce e vai para a praça', r.chegou && r.pe[1] < 0.4, r.pe.join(' '));
  // da rua para a calçada alta pelos degraus na frente da porta
  await poe(page, 0, 0.1, 16.6);
  r = await anda(page, [[-4.8, 16.6]], { limite: 6 });
  confere('sobe os degraus da calçada alta', r.chegou && r.pe[1] > 0.3, r.pe.join(' '));
  // o carro não pode subir na calçada alta (45 cm)
  const carro = await page.evaluate(async () => {
    const g = __game, c = g.car;
    g.player.teleport(new g.player.root.position.constructor(3, 1.2, 40));
    g.city.solidify(0, 40);
    c.enter();
    let sobe = 0;
    const res = [];
    // de frente para a calçada do lado da casa, reto e de lado, com o pé embaixo
    for (const rumo of [-Math.PI / 2, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5]) {
      c.place(new g.player.root.position.constructor(1.8, 0.1, 45), rumo);
      g.physics.step();
      for (let i = 0; i < 420; i++) { c.step(1 / 60, { move: () => ({ x: 0, y: 1, run: false }), isDown: () => false }, 1); g.physics.step(); }
      const p = c.position;
      res.push(`x ${p.x.toFixed(2)} y ${p.y.toFixed(2)}`);
      sobe = Math.max(sobe, p.y);
    }
    return { sobe, res };
  });
  confere('o carro não sobe na calçada alta', carro.sobe < 0.4, carro.res.join(' | '));
  await page.context().close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [nome, fn] of Object.entries({ casa, lojas, trabalho, rua, fliperama, bar, lanhouse, salao, farmacia, restaurante, locadora })) {
    if (so && !so.includes(nome)) continue;
    console.log('---', nome);
    await fn(browser);
  }
  await browser.close();
  console.log('erros', erros);
  console.log(falhas || erros.length ? `${falhas} falhas` : 'tudo certo');
  process.exit(falhas || erros.length ? 1 : 0);
})();
