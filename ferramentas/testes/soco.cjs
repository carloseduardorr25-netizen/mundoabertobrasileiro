// Soco e botão das armas: bater em quem passa (cai, levanta e vai embora; o povo chama a polícia), quem
// revida, onde não se bate, a lista das armas com a mão, e o mesmo botão dando soco e tiro. E "Ajeitar a
// tela": arrastar, aumentar, guardar no jogo salvo e voltar ao normal.
// uso: node soco.cjs [pasta para fotos]
const { chromium } = require('playwright');
(async () => {
  const pasta = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 809, height: 364 }, deviceScaleFactor: pasta ? 2 : 1, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.tap('.ov-ir');
  await p.waitForTimeout(500);
  await p.evaluate(async () => {
    const g = window.__game;
    window.requestAnimationFrame = (q) => { if (q.toString().includes('quadro')) window.F = q; else setTimeout(() => q(performance.now()), 0); return 0; };
    for (let i = 0; i < 300 && !window.F; i++) await new Promise((r) => setTimeout(r, 50));
    window.T = performance.now();
    window.desenha = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.anda = (n) => { for (let i = 0; i < n; i++) F((T += 33.3)); };
    g.needs.update = () => {};
    g.clock.minutes = (2 * 24 + 10) * 60;
    window.ruins = [];
    window.confere = (ok, nome, valor) => { if (!ok) ruins.push(`${nome}${valor === undefined ? '' : ` (${JSON.stringify(valor)})`}`); };
  });
  const E = (f, a) => p.evaluate(f, a);
  const foto = async (nome) => { if (!pasta) return; await E(() => { const g = __game; desenha(g.scene, g.traffic.camera); }); await p.screenshot({ path: `${pasta}/${nome}.png` }); };

  // ---------------------------------------------------------------- soco
  await E(() => {
    const g = __game, C = g.crime, A = C.arsenal, V = g.player.position.constructor;
    window.LUGAR = [-4, 24];
    g.city.prime(...LUGAR, 90);
    g.player.teleport(new V(LUGAR[0], g.cityData.pisoEm(...LUGAR) + 1, LUGAR[1]));
    anda(10);
    // alguém parado na frente, sempre do mesmo jeito
    window.poe = (sorte, situacao = 'assalto') => {
      A.gente.limpa();
      const f = g.player.feet(), r = g.player.facing;
      const look = { skin: '#8a5a3a', hair: '#1a1a1a', outfit: { name: 'x', shirt: '#d9d2c0', stripe: '#8a2f2f', shorts: '#3d5478', cap: null } };
      const e = A.gente.da(look, f.x + Math.sin(r) * 1.1, f.z + Math.cos(r) * 1.1, r + Math.PI, situacao);
      window.SORTE ??= Math.random;
      Math.random = sorte === null ? SORTE : () => sorte;
      return (window.QUEM = e);
    };
    g.player.facing = 0; g.cam.yaw = Math.PI + 0.9; g.cam.pitch = -0.12; g.cam.snap();
  });
  const botao = await p.locator('.tbtn-tiro').boundingBox();
  const meio = (q) => [q.x + q.width / 2, q.y + q.height / 2];
  await E(() => { poe(0.9); anda(3); });
  if ((await p.locator('.tbtn-tiro').getAttribute('aria-label')) !== 'Dar soco') erros.push('de mãos vazias o botão devia ser o do soco');
  // (de verdade, com o dedo)
  await p.touchscreen.tap(...meio(botao));
  const vida = await E(() => { anda(1); confere(__game.crime.arsenal.soco.batendo, 'o toque no botão dá soco'); const v = QUEM.vida; anda(5); return [v, QUEM.vida]; });
  await foto('soco-1');
  await E(() => { anda(2); });
  await E(([v0]) => { confere(QUEM.vida < v0, 'o soco acerta', [v0, QUEM.vida]); confere(QUEM.como === 'foge', 'com pouca coragem ele foge', QUEM.como); }, vida);
  // sequência até cair
  await E(() => {
    const I = __game.input, g = __game;
    poe(0.9);
    let n = 0;
    // (conta os socos que acertam: o dedo toca mais depressa do que a mão bate)
    for (let t = 0, v = QUEM.vida; t < 14 && QUEM.como !== 'caido'; t++) { I.press('KeyX'); anda(1); I.release('KeyX'); anda(5); if (QUEM.vida < v) (v = QUEM.vida), n++; }
    confere(QUEM.como === 'caido' && n >= 3 && n <= 7, 'cai em poucos socos', [n, QUEM.vida, QUEM.como]);
    anda(60);
  });
  await foto('soco-caiu');
  await E(() => {
    anda(220);
    confere(QUEM.como === 'foge', 'levanta e vai embora', QUEM.como);
    confere(!__game.crime.arsenal.gente.lista.some((e) => e.como === 'caido'), 'ninguém fica no chão');
    // quem revida
    const g = __game, A = g.crime.arsenal, I = g.input;
    A.vida.enche(); g.player.facing = 0;
    poe(0.1);
    I.press('KeyX'); anda(1); I.release('KeyX'); anda(12);
    confere(QUEM.como === 'briga', 'tem quem revide', QUEM.como);
    let n = 0;
    while (A.vida.agora === 100 && n++ < 150) anda(1);
    confere(A.vida.agora < 100 && A.vida.agora > 80, 'e o soco dele machuca pouco', A.vida.agora);
  });
  await foto('soco-revide');
  await E(() => {
    const g = __game, C = g.crime, A = C.arsenal, I = g.input;
    Math.random = SORTE;
    A.gente.limpa(); A.vida.enche(); C.solta?.();
    // no ar, sem ninguém: não acontece nada
    I.press('KeyX'); anda(1); I.release('KeyX'); anda(14);
    confere(!A.soco.batendo, 'o golpe acaba');
    // quem passa na calçada (os mais perto, um por um: quem está de farda da escola nunca é alvo)
    let foi = false;
    for (let t = 0; t < 10 && !foi; t++) {
      const f = g.player.feet();
      const q = [...g.moradores.lista].filter((m) => m.modo === 'anda' || m.modo === 'conversa').sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[t];
      if (!q) break;
      g.player.teleport(new g.player.position.constructor(q.x - 0.9 * Math.sin(q.rumo), q.y + 0.95, q.z - 0.9 * Math.cos(q.rumo)));
      g.player.facing = q.rumo;
      I.press('KeyX'); anda(1); I.release('KeyX');
      // (o golpe inteiro: o próximo só começa depois)
      anda(18);
      foi = A.gente.lista.length > 0;
    }
    confere(foi, 'dá para bater em quem passa na calçada', g.moradores.lista.length);
    confere(C.nivel < 3, 'soco não é tiro', C.nivel);
    A.gente.limpa(); C.denuncias.length = 0; C.nivel = 0;
    anda(30);
  });

  // ---------------------------------------------------------------- lista das armas
  const lista = async () => { await p.touchscreen.tap(...meio(await p.locator('.tbtn-arma').boundingBox())); await E(() => anda(2)); };
  await lista();
  await E(() => {
    confere(document.querySelectorAll('.armas-lista button').length === 1, 'sem arma, a lista só tem a mão');
    __game.crime.arsenal.ganha('pistola', 66); __game.crime.arsenal.ganha('fuzil', 90); __game.crime.arsenal.ganha('granada', 2); __game.crime.arsenal.ganha('mini', 90);
  });
  await lista();
  await lista();
  const linhas = await E(() => [...document.querySelectorAll('.armas-lista:not([hidden]) button')].map((q) => q.textContent.trim()));
  if (linhas.length !== 5 || !/12 \/ 54/.test(linhas[1])) erros.push(`lista: ${JSON.stringify(linhas)}`);
  await foto('armas-lista');
  await p.tap('.armas-lista button:nth-child(2)');
  await E(() => { anda(20); const A = __game.crime.arsenal; confere(A.sacada && A.atual === 'pistola', 'escolheu a pistola', [A.sacada, A.atual]); confere(document.querySelector('.armas-lista').hidden, 'a lista fecha'); });
  await foto('armas-na-mao');
  if ((await p.locator('.tbtn-tiro').getAttribute('aria-label')) !== 'Atirar') erros.push('com arma o botão devia atirar');
  await p.touchscreen.tap(...meio(await p.locator('.tbtn-tiro').boundingBox()));
  await E(() => { anda(20); const t = __game.crime.arsenal.tem.get('pistola'); confere(t.pente === 11, 'o mesmo botão atira', t.pente); confere(/11 \/ 54/.test(document.querySelector('.tbtn-tiro').textContent), 'a munição aparece no botão'); });
  await lista();
  await p.tap('.armas-lista button:nth-child(1)');
  await E(() => { anda(3); confere(!__game.crime.arsenal.sacada, 'escolher a mão guarda a arma'); confere(__game.crime.arsenal.soco.pode, 'e volta a dar soco'); __game.crime.nivel = 0; __game.crime.denuncias.length = 0; });

  // ---------------------------------------------------------------- ajeitar a tela
  await p.tap('.tbtn-menu');
  await E(() => anda(2));
  await p.tap('.ov-ajustes');
  await p.tap('.ov-ajeita');
  await foto('ajeitar-1');
  const onde = (s) => p.locator(s).boundingBox();
  const arrasta = async (s, dx, dy) => {
    const [x, y] = meio(await onde(s));
    const cdp = await ctx.newCDPSession(p), t = (type, a, c) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: a, y: c, id: 1 }] });
    await t('touchStart', x, y);
    for (let i = 1; i <= 5; i++) await t('touchMove', x + (dx * i) / 5, y + (dy * i) / 5);
    await t('touchEnd');
    await p.waitForTimeout(400); // (senão o próximo toque conta como toque duplo)
  };
  const antes = await onde('.tbtn-tiro');
  await arrasta('.tbtn-tiro', -90, -60);
  await p.tap('[data-faz=mais]'); await p.waitForTimeout(400); await p.tap('[data-faz=mais]');
  await arrasta('.stick', 60, -10);
  await arrasta('.tbtn-jump', 300, 300);
  await foto('ajeitar-2');
  const depois = await onde('.tbtn-tiro'), pulo = await onde('.tbtn-jump');
  if (Math.abs(meio(depois)[0] - meio(antes)[0] + 90) > 3 || Math.abs(depois.width / antes.width - 1.2) > 0.03) erros.push(`arrastar e aumentar: ${JSON.stringify([antes, depois])}`);
  if (pulo.x + pulo.width > 810 || pulo.y + pulo.height > 365) erros.push('deixou o botão sair da tela');
  await p.tap('[data-modo=carro]');
  await foto('ajeitar-carro');
  await p.tap('[data-faz=pronto]');
  await p.tap('.ov-voltar');
  await p.tap('.ov-ir');
  await E(() => anda(5));
  await foto('ajeitado');
  // (o botão mudado continua funcionando)
  await p.touchscreen.tap(...meio(await onde('.tbtn-tiro')));
  await E(() => {
    anda(2);
    confere(__game.crime.arsenal.soco.batendo, 'o botão no lugar novo dá soco');
    const g = __game, d = JSON.parse(JSON.stringify(g.ajusta.guarda()));
    g.ajusta.volta({});
    confere(!document.querySelector('.tbtn-tiro').classList.contains('ajustado'), 'voltar ao normal');
    g.ajusta.volta(d);
    confere(document.querySelector('.tbtn-tiro').classList.contains('ajustado') && d.cel.deitado.tiro.length === 3, 'o jogo salvo lembra', d);
    g.ajusta.volta({ cel: { deitado: { tiro: ['x', 1e9, null], nada: [1, 1, 1] }, forca: 'oi' } });
    g.ajusta.volta({});
  });
  erros.push(...(await E(() => ruins)));
  console.log(erros.length ? `FALHOU: ${erros.join(' | ')}` : 'tudo certo');
  await b.close();
  process.exit(erros.length ? 1 : 0);
})();
