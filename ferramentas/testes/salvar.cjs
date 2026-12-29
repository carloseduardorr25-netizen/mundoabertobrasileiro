// O jogo salvo: guarda sozinho, volta igual depois de fechar a página, em outro aparelho (internet
// de mentira), com arquivo estragado, com o mapa trocado e "começar de novo".
// uso: node salvar.cjs [parte] (aparelho | veiculos | novo | internet; sem nada, todas); veiculos 1/2 faz metade
const { chromium } = require('playwright');
const URL = process.env.URL_JOGO || 'http://localhost:4173/';
const so = process.argv[2];
const [metade, metades] = (process.argv[3] ?? '1/1').split('/').map(Number);
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais ? ' · ' + mais : ''}`);
};
const erros = [];

/** Compara duas fotos das partes; devolve o que mudou além da tolerância. */
function diferencas(a, b, tol = 0.02, caminho = '') {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= tol ? [] : [`${caminho}: ${a} -> ${b}`];
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diferencas(a[k], b[k], tol, caminho ? `${caminho}.${k}` : k));
  }
  return a === b ? [] : [`${caminho}: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`];
}

async function abre(ctx, comeca = true) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto(URL);
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.waitForTimeout(300);
  if (comeca) await page.tap('.ov-ir');
  return page;
}
const celular = (browser) => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const partes = (page) => page.evaluate(() => window.__game.salvo.foto().partes);
const botao = (page) => page.evaluate(() => [...document.querySelectorAll('.overlay-box button')].filter((b) => b.offsetParent).map((b) => b.textContent));
/** Espera o jogo gravar (de 5 em 5 segundos do jogo, que demoram mais com a máquina ocupada). */
async function gravou(certo) {
  for (let i = 0; i < 60 && !(await certo()); i++) await new Promise((r) => setTimeout(r, 500));
}
const guardado = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bairro-real:jogo') || 'null'));

/** Mexe em tudo o que o jogo salva (as partes escondidas dentro dos objetos, pela porta do próprio salvo). */
async function vive(page) {
  await page.evaluate(() => {
    const g = window.__game;
    g.needs.update = () => {}; // (parado, para comparar)
    g.clock.minutes += 1440 * 2 + 95;
    g.wallet.cents = 123456;
    g.wallet.addDebt('bodega', 777, 2);
    g.wallet.items.set('arroz', 2);
    g.wallet.items.set('cuscuz', 1);
    g.needs.fome = 33.5;
    g.needs.calor = 61;
    Object.assign(g.job, { hired: true, firstDay: 3, shifts: 4, warnings: 1 });
    g.household.rentDue = 37;
    g.household.rentPaidCount = 1;
    g.household.bill = { kwh: 31.5, amount: 1850, due: 17, issued: 10 };
    g.meter.kwh = 44.4;
    g.poeMira(true);
    const p = (nome, d) => g.salvo.partes.get(nome).parte.volta(d);
    p('cartao', { unidades: 7 });
    p('lanhouse', { credito: 90 });
    p('fliperama', { jogadas: [3, 0, 1, 0], melhor: [12300, 0, 4500, 0] });
    p('cabelo', { cor: 3, corte: 'raspado', bigode: true, semBone: true });
    p('locadora', { filme: g.fita && 'cangaceiros', ate: 5, visto: true });
    p('roupa', { vestida: 2 });
    p('panela', { panela: { id: g.salvo.partes.get('panela') && 'arroz', left: 12, ready: false, over: 0 } });
    g.player.teleport(new g.player.root.position.constructor(-6.2, 1.4, 44));
    g.player.facing = 1.2;
    g.cam.yaw = 0.7;
    g.cam.pitch = -0.2;
  });
  await page.waitForTimeout(1200);
}

async function aparelho(browser) {
  const ctx = await celular(browser);
  let page = await abre(ctx, false);
  confere('jogo novo mostra "Começar" e não oferece "Começar de novo"', JSON.stringify(await botao(page)) === '["Começar","Tela cheia","Ajeitar a tela","Mira: desligada","Medidor: desligado","Desenvolvedor"]', (await botao(page)).join(' | '));
  const parado = await page.evaluate(async () => {
    const g = window.__game;
    const a = [g.clock.minutes, g.needs.fome, g.player.position.y];
    await new Promise((r) => setTimeout(r, 1500));
    return [a, [g.clock.minutes, g.needs.fome, g.player.position.y]];
  });
  confere('na tela de começo o jogo fica parado', JSON.stringify(parado[0]) === JSON.stringify(parado[1]));
  confere('nada foi guardado antes de começar', (await guardado(page)) === null);
  await page.tap('.ov-ir');
  await vive(page);
  // sem fechar nada: tem de guardar sozinho em poucos segundos
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('bairro-real:jogo') || '{}').partes?.carteira?.dinheiro === 123456, null, { timeout: 20000 }).catch(() => {});
  confere('guardou sozinho', (await guardado(page))?.partes.carteira.dinheiro === 123456);
  // sair do aplicativo: pausa e guarda na hora
  await page.evaluate(() => {
    window.__game.wallet.cents = 123400;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  confere('saiu do aplicativo: guardou na hora', (await guardado(page)).partes.carteira.dinheiro === 123400);
  confere('saiu do aplicativo: pausou', (await page.evaluate(() => window.__game.menu.aberto)) && (await botao(page)).includes('Continuar'), (await botao(page)).join(' | '));
  const antes = await partes(page);
  await page.close();

  page = await abre(ctx, false);
  confere('voltou: oferece "Continuar"', JSON.stringify(await botao(page)) === '["Continuar","Tela cheia","Ajeitar a tela","Mira: ligada","Medidor: desligado","Desenvolvedor","Começar de novo"]', await page.evaluate(() => document.querySelector('.ov-resumo').innerText.replace(/\n/g, ' | ')));
  const depois = await partes(page);
  const d = diferencas(antes, depois);
  confere('voltou igual', d.length === 0, d.join('; '));
  await page.tap('.ov-ir');
  await page.waitForTimeout(1500);
  const lugar = await page.evaluate(() => ({ p: window.__game.player.position, chao: window.__game.player.grounded, fome: window.__game.needs.fome, minutos: window.__game.clock.minutes }));
  confere('continua de pé no mesmo lugar e sem pulo no tempo', lugar.chao && Math.hypot(lugar.p.x - antes.jogador.x, lugar.p.z - antes.jogador.z) < 0.3 && Math.abs(lugar.fome - 33.5) < 1 && lugar.minutos - antes.relogio.minutos < 5, JSON.stringify(lugar));

  // o mapa mudou desde que salvou: volta para casa, sem perder o resto
  await page.close();
  page = await ctx.newPage();
  await page.addInitScript(() => {
    const j = JSON.parse(localStorage.getItem('bairro-real:jogo') || 'null');
    if (j && !sessionStorage.mexeu) {
      j.lugares = 'outro mapa';
      localStorage.setItem('bairro-real:jogo', JSON.stringify(j));
      sessionStorage.mexeu = 1;
    }
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.tap('.ov-ir');
  await page.waitForTimeout(400);
  const mudou = await page.evaluate(() => ({ casa: window.__game.meter.inside(window.__game.player.feet()), dinheiro: window.__game.wallet.cents, aviso: document.getElementById('hud-toast').textContent }));
  confere('mapa trocado: aparece em casa, com o dinheiro, e avisa', mudou.casa && mudou.dinheiro === 123400 && /bairro mudou/.test(mudou.aviso), JSON.stringify(mudou));
  await page.close();

  // guardado estragado: começa um jogo novo, sem erro
  for (const ruim of ['{"v":1,"n":', '[]', '{"v":1,"n":9,"lugares":"x","partes":{"carteira":{"dinheiro":"muito","fiado":7,"sacola":[[1,2],"x"]},"jogador":{"x":null},"veiculos":[],"casa":{"conta":5}}}']) {
    page = await ctx.newPage();
    page.on('pageerror', (e) => erros.push(e.message));
    await page.addInitScript((r) => localStorage.setItem('bairro-real:jogo', r), ruim);
    await page.goto(URL);
    await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
    await page.tap('.ov-ir');
    await page.waitForTimeout(500);
    const s = await page.evaluate(() => ({ dinheiro: window.__game.wallet.cents, y: window.__game.player.position.y, chao: window.__game.player.grounded }));
    confere(`guardado estragado (${ruim.slice(0, 14)}...)`, s.dinheiro === 3750 && s.chao, JSON.stringify(s));
    await page.close();
  }
  await ctx.close();
}

async function veiculos(browser) {
  const ctx = await celular(browser);
  // onde o jogador está, e como a página salva e volta
  const casos = [
    ['com um carro do modo desenvolvedor: volta a pé', (g, V) => { g.city.prime(300, 160); g.pega('fusca').place(new V(...g.pontoDaRua(300, 160)), 1.1); g.pega('fusca').enter(); }, (a, d) => d.jogador.veiculo === null && !d.veiculos.fusca],
    ['de bicicleta', (g) => g.bike.enter(), (a, d) => d.jogador.veiculo === 'bicicleta'],
    ['de lancha no meio da lagoa', (g, V) => { const v = g.pega('lancha'); g.city.prime(830, 580); v.place(new V(830, -9.39, 580), 1); v.enter(); }, (a, d) => d.jogador.veiculo === 'lancha' && Math.abs(d.jogador.x - 830) < 3],
    ['jogo antigo, no ar com o helicóptero que saiu: volta a pé, no chão', (g) => g.player.flyTo(560, 300, 45), (a, d) => d.jogador.veiculo === null && d.jogador.y < 30, (d) => Object.assign(d.jogador, { voando: false, veiculo: 'helicoptero' })],
    ['voando, sem o modo desenvolvedor: volta para casa', (g) => g.player.flyTo(120, -90, 45), (a, d) => a.jogador.voando === true && d.jogador.voando === false && d.jogador.y < 5],
    ['trabalhando na padaria', (g, V) => { g.job.hired = true; g.job.firstDay = 0; g.player.teleport(new V(g.padaria.store.x0 + 2, 1.4, -14)); g.job.start(g.clock); }, (a, d) => d.emprego.trabalhando === true],
    ['deitado na cama', (g) => g.ix.list.find((i) => /cama/i.test(i.name)).actions()[0].run(), () => true],
  ];
  for (const [nome, monta, ok, muda] of casos.filter((_, i) => i % metades === metade - 1)) {
    let page = await abre(ctx);
    await page.evaluate((fonte) => {
      const g = window.__game;
      g.needs.update = () => {};
      g.pontoDaRua = (x, z) => {
        const hit = g.cityData.viaAt(x, z, 60);
        return [x, g.cityData.heightAt(x, z) + 0.6, z];
      };
      new Function('g', 'V', `(${fonte})(g, V)`)(g, g.player.root.position.constructor);
    }, monta.toString());
    await page.waitForTimeout(2500);
    const antes = await page.evaluate(() => {
      const g = window.__game;
      window.dispatchEvent(new Event('pagehide'));
      return { partes: JSON.parse(localStorage.getItem('bairro-real:jogo')).partes, fps: g.job.onDuty };
    });
    if (muda)
      await page.evaluate((fonte) => {
        const tudo = JSON.parse(localStorage.getItem('bairro-real:jogo'));
        new Function('d', `(${fonte})(d)`)(tudo.partes);
        window.__game.cofre.guarda = () => {};
        localStorage.setItem('bairro-real:jogo', JSON.stringify(tudo));
      }, muda.toString());
    await page.close();
    page = await abre(ctx);
    await page.waitForTimeout(1500);
    const depois = await partes(page);
    const v = depois.jogador.veiculo;
    const quieto = v || !antes.partes.jogador.voando ? Math.hypot(depois.jogador.x - antes.partes.jogador.x, depois.jogador.z - antes.partes.jogador.z) : 0;
    const roupa = await page.evaluate(() => window.__game.player.look.outfit.name);
    const caiu = await page.evaluate(() => window.__game.player.position.y < -20 && !window.__game.garage.driving);
    confere(nome, ok(antes.partes, depois) && quieto < 0.6 && !caiu, `andou ${quieto.toFixed(2)} m; roupa ${roupa}; ${JSON.stringify(depois.jogador)}`);
    if (nome.startsWith('trab')) confere('  de uniforme', /niforme|adaria/.test(roupa), roupa);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(() => (window.__game.cofre.guarda = () => {}));
    await page.close();
  }
  await ctx.close();
}

async function novo(browser) {
  const ctx = await celular(browser);
  let page = await abre(ctx, false);
  const zero = await partes(page);
  await page.tap('.ov-ir');
  await vive(page);
  await page.evaluate(() => window.__game.pega('fusca').enter());
  await page.waitForTimeout(300);
  await page.tap('.tbtn-menu');
  await page.waitForTimeout(400);
  confere('o botão MENU pausa', await page.evaluate(() => window.__game.menu.aberto));
  await page.tap('.ov-novo');
  confere('pergunta antes de apagar', JSON.stringify(await botao(page)) === '["Apagar e começar de novo","Não, voltar"]', (await botao(page)).join(' | '));
  await page.touchscreen.tap(20, 830);
  await page.waitForTimeout(200);
  confere('com a pergunta aberta, tocar fora não faz nada', await page.evaluate(() => window.__game.menu.aberto && window.__game.wallet.cents === 123456));
  await page.tap('.ov-nao');
  confere('"Não, voltar" não apaga', (await botao(page)).includes('Continuar') && (await page.evaluate(() => window.__game.wallet.cents)) === 123456);
  await page.tap('.ov-novo');
  await page.tap('.ov-sim');
  await page.waitForTimeout(400);
  const { mira, ...agora } = await partes(page);
  delete zero.mira;
  const d = diferencas(zero, agora, 0.05);
  confere('começou de novo igual ao primeiro dia', d.length === 0, d.join('; '));
  confere('a mira é opção da pessoa: continua ligada', mira.ligada === true);
  confere('mostra "Começar"', (await botao(page))[0] === 'Começar', (await botao(page)).join(' | '));
  await page.tap('.ov-ir');
  await page.waitForTimeout(600);
  confere('e joga', await page.evaluate(() => !window.__game.menu.aberto && !window.__game.garage.driving && window.__game.player.grounded));
  await page.close();
  page = await abre(ctx, false);
  confere('depois de fechar, o jogo apagado não volta', (await page.evaluate(() => window.__game.wallet.cents)) === 3750);
  await ctx.close();
}

/** A página do Claude de mentira: o documento fica aqui no Node, como se fosse a internet. */
async function naInternet(browser, nuvem, modo = {}) {
  const ctx = await celular(browser);
  await ctx.exposeFunction('__le', () => nuvem.doc);
  await ctx.exposeFunction('__grava', (d) => {
    nuvem.doc = d;
    nuvem.gravou = (nuvem.gravou || 0) + 1;
  });
  await ctx.addInitScript((modo) => {
    let vez = 0;
    const erro = (code) => Object.assign(new Error(code), { code });
    const doc = {
      async get() {
        vez++;
        await new Promise((r) => setTimeout(r, modo.demora || 50));
        if (modo.nega) throw erro('not_granted');
        if (modo.falha && vez <= modo.falha) throw erro('unavailable');
        if (modo.memoria && vez <= modo.memoria) return { exists: false, data: () => undefined, metadata: { fromCache: true } };
        const d = await window.__le();
        return { exists: !!d, data: () => d, metadata: { fromCache: false } };
      },
      async set(d) {
        if (modo.nega) throw erro('not_granted');
        await window.__grava(JSON.parse(JSON.stringify(d)));
      },
    };
    window.claude = { use: async (n) => (n === 'db' ? { doc: (c) => ((window.__caminho = c), doc) } : { id: async () => 'pessoa-1' }) };
  }, modo);
  return ctx;
}

async function internet(browser) {
  const nuvem = { doc: null };
  let ctx = await naInternet(browser, nuvem);
  let page = await abre(ctx);
  await vive(page);
  await gravou(() => nuvem.doc?.partes.carteira.dinheiro === 123456);
  confere('foi para a internet, no lugar particular da pessoa', nuvem.doc?.partes.carteira.dinheiro === 123456, await page.evaluate(() => window.__caminho));
  const poucas = nuvem.gravou;
  await page.waitForTimeout(6000);
  confere('sem mudar nada importante, não fica gravando', nuvem.gravou - poucas <= 0, `${poucas} -> ${nuvem.gravou}`);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(300);
  await ctx.close();

  ctx = await naInternet(browser, nuvem);
  page = await abre(ctx, false);
  confere('outro aparelho: continua o jogo da internet', (await page.evaluate(() => window.__game.wallet.cents)) === 123456 && (await botao(page))[0] === 'Continuar');
  await ctx.close();

  const n = nuvem.doc.n;
  ctx = await naInternet(browser, nuvem, { falha: 1, memoria: 0 });
  page = await abre(ctx, false);
  confere('internet falhou uma vez e respondeu depois', (await page.evaluate(() => window.__game.wallet.cents)) === 123456);
  await ctx.close();

  // demora mais que a espera: o jogo abre novo, e quando o de lá chega, quem joga escolhe qual fica
  ctx = await naInternet(browser, nuvem, { demora: 45000 });
  page = await abre(ctx);
  const antes = await page.evaluate(() => window.__game.wallet.cents);
  await page.waitForTimeout(500);
  confere('internet lenta: abre sem ela e não grava por cima', antes === 3750 && nuvem.doc.n === n, `n ${n} -> ${nuvem.doc.n}`);
  await page.waitForFunction(() => window.__game.escolha.isOpen, null, { timeout: 70000 }).catch(() => {});
  confere('internet lenta: quando chega, pergunta antes de trocar', (await page.evaluate(() => window.__game.wallet.cents)) === antes);
  await page.evaluate(() => document.querySelector('.escolha .opcao button')?.click());
  confere('internet lenta: quando chega, continua do jogo salvo', (await page.evaluate(() => window.__game.wallet.cents)) === 123456, await page.evaluate(() => document.getElementById('hud-toast').textContent));
  await ctx.close();

  // só a memória do navegador respondeu "não tem": não vale, e não pode gravar por cima
  ctx = await naInternet(browser, nuvem, { memoria: 2 });
  page = await abre(ctx);
  confere('resposta da memória não vale: não apagou o de lá', nuvem.doc.n >= n && nuvem.doc.partes.carteira.dinheiro === 123456, `n ${n} -> ${nuvem.doc.n}`);
  await ctx.close();

  const outra = { doc: null };
  ctx = await naInternet(browser, outra, { nega: true });
  page = await abre(ctx);
  await vive(page);
  await gravou(async () => (await guardado(page))?.partes.carteira.dinheiro === 123456);
  confere('sem permissão da internet: guarda só no aparelho, sem erro', outra.doc === null && (await guardado(page))?.partes.carteira.dinheiro === 123456);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [nome, fn] of Object.entries({ aparelho, veiculos, novo, internet })) {
    if (so && so !== nome) continue;
    console.log(`--- ${nome}`);
    await fn(browser).catch((e) => confere(nome, false, e.stack));
  }
  console.log('erros', erros);
  console.log(falhas || erros.length ? `FALHOU: ${falhas}` : 'tudo certo');
  await browser.close();
  process.exit(falhas || erros.length ? 1 : 0);
})();
