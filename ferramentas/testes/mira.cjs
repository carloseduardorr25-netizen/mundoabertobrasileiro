// A mira (o ponto no meio da tela): chega perto de cada coisa que dá para usar, põe o ponto em cima
// dela e confere se é ela que fica escolhida, e se nenhum nome aparece. Depois usa de verdade: com um
// toque na tela (celular) ou com o clique (computador).
// uso: node mira.cjs coisas [parte/partes]   ou   node mira.cjs usar [celular | computador]
const { chromium } = require('playwright');
(async () => {
  const [o = 'coisas', qual = o === 'coisas' ? '1/1' : 'celular'] = process.argv.slice(2);
  const cel = o === 'coisas' || qual === 'celular';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext(cel ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 400, height: 225 } });
  const page = await ctx.newPage();
  const erros = [];
  let ruins = 0;
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text().slice(0, 200)); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  if (cel) await page.tap('#hud-overlay'); else await page.click('#hud-overlay');
  const E = (f, a) => page.evaluate(f, a);
  const confere = (nome, ok, extra = '') => { if (!ok) ruins++; console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${extra === '' ? '' : ` — ${typeof extra === 'string' ? extra : JSON.stringify(extra)}`}`); };
  await E(() => {
    const g = window.__game;
    g.needs.update = () => {};
    g.clock.minutes = (2 * 24 + 10) * 60;
    window.__quadro = () => new Promise((r) => requestAnimationFrame(() => r()));
    /** Gira a câmera até o ponto do meio da tela cair em `pos`. */
    window.__mira = async (pos, vezes = 6) => {
      for (let i = 0; i < vezes; i++) {
        const c = g.cam.camera.position, dx = pos.x - c.x, dy = pos.y - c.y, dz = pos.z - c.z;
        g.cam.yaw = Math.atan2(-dx, -dz);
        g.cam.pitch = Math.max(-1.2, Math.min(0.6, Math.atan2(dy, Math.hypot(dx, dz))));
        g.cam.snap();
        await window.__quadro();
      }
      await window.__quadro();
    };
  });

  if (o === 'coisas') {
    const [parte, partes] = qual.split('/').map(Number);
    await E(() => { const g = window.__game; g.renderer.render = () => {}; g.poeMira(true); g.job.hired = true; });
    const nomes = await E(() => window.__game.ix.list.map((i) => i.name));
    let vistas = 0;
    for (let i = parte - 1; i < nomes.length; i += partes) {
      const r = await E(async (i) => {
        const g = window.__game, it = g.ix.list[i], V = g.player.position.constructor;
        if (g.player.anchor) g.player.standUp();
        if (it.pos.y < -1000) return { fora: true }; // (guardado: aparece quando tem bicho em casa)
        if (/motorista/i.test(it.name)) return { fora: true }; // (anda junto com o trânsito: ver crime.cjs)
        if (it.actions().length === 0 && !/Fusquete|Cinquentinha|Magrela|Motor|Porta-malas|Bicicleta|Pedalinho|Barquinho|Lancha|Jet ski|Helicóptero/i.test(it.name)) return { fora: true };
        const raio = it.radius ?? 1.3, tentou = [];
        g.city.prime(it.pos.x, it.pos.z);
        g.physics.step();
        // (nos barcos, o ponto acompanha quem está no cais)
        if (/Pedalinho|Barquinho|Lancha|Jet ski/.test(it.name)) {
          g.player.teleport(new V(749.3, -7.7, 509.3));
          await window.__quadro();
          await window.__quadro();
        }
        for (const d of [0.75, 1.0, 1.25, raio]) {
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4, x = it.pos.x + Math.sin(a) * d, z = it.pos.z + Math.cos(a) * d;
            // o chão embaixo do lugar (nem em cima da mesa, nem dentro da parede)
            const R = g.physics.R, h = g.physics.world.castRay(new R.Ray({ x, y: it.pos.y + 0.9, z }, { x: 0, y: -1, z: 0 }), 4, true, undefined, undefined, g.player.collider);
            if (!h || h.timeOfImpact < 0.2) continue;
            const y = it.pos.y + 0.9 - h.timeOfImpact;
            if (it.pos.y - y < -0.6 || it.pos.y - y > 2.4) continue;
            const p = new V(x, y + 0.95, z);
            const cheio = g.physics.world.intersectionWithShape(p, { x: 0, y: 0, z: 0, w: 1 }, new R.Capsule(0.5, 0.24), undefined, undefined, g.player.collider);
            if (cheio) continue;
            g.player.teleport(p);
            await window.__quadro();
            await window.__mira(it.pos);
            const f = g.player.feet();
            if (Math.hypot(f.x - it.pos.x, f.z - it.pos.z) > raio + 0.2) continue;
            const c = g.ix.current;
            if (c === it) {
              const a1 = document.querySelector('.tbtn-a1');
              return { ok: true, d, tentou: tentou.length, ponto: document.getElementById('hud-ponto').dataset.estado, nome: document.querySelector('.hud-prompt.show') ? 'aviso com nome' : a1.classList.contains('hidden') ? 'sem botão' : a1.textContent.trim() };
            }
            tentou.push(c ? c.name : '-');
          }
        }
        return { ok: false, tentou };
      }, i);
      if (r.fora) continue;
      vistas++;
      if (r.ok && r.ponto === 'alvo' && r.nome === '') { if (r.tentou) console.log(`       ${nomes[i]}: só na ${r.tentou + 1}ª tentativa`); continue; }
      confere(`${i} ${nomes[i]}`, false, r);
    }
    console.log(`${vistas} coisas olhadas, ${vistas - ruins} escolhidas pela mira e sem nome na tela`);
  } else {
    const est = () => E(() => { const g = window.__game; return { ponto: document.getElementById('hud-ponto').dataset.estado, alvo: g.ix.current?.name ?? null, aviso: !!document.querySelector('.hud-prompt.show') }; });
    // no meio da rua, sem nada perto
    await E(() => { const g = window.__game; g.player.teleport({ x: 0.5, y: 1.2, z: 12 }); g.cam.yaw = 0; g.cam.pitch = -0.2; });
    await page.waitForTimeout(700);
    confere('desligada: sem ponto', (await est()).ponto === 'nao');
    if (cel) await page.tap('.tbtn-mira'); else await page.keyboard.press('KeyQ');
    await page.waitForTimeout(400);
    confere('ligada pelo botão (Q): ponto livre', (await est()).ponto === 'livre', await est());
    // carro: o ponto na porta escolhe entrar; no porta-malas da frente, abrir
    const vai = (lado, frente, y, alvo) => E(async ([lado, frente, y, alvo]) => {
      const g = window.__game, v = g.pega('fusca'), p = v.position, l = v.left(), f = v.forward();
      g.player.teleport({ x: p.x + l.x * lado + f.x * frente, y: p.y + 1.1, z: p.z + l.z * lado + f.z * frente });
      await window.__quadro(); await window.__quadro();
      await window.__mira({ x: p.x + l.x * alvo[0] + f.x * alvo[1], y: p.y + y, z: p.z + l.z * alvo[0] + f.z * alvo[1] }, 10);
      return [g.ix.current?.name ?? null, g.ix.current?.actions()[0]?.label ?? null];
    }, [lado, frente, y, alvo]);
    const usa = () => (cel ? page.touchscreen.tap(560, 150) : page.mouse.click(200, 112));
    const porta = await vai(1.7, 0.2, 0.9, [0.7, 0.1]);
    confere('mirando na porta do carro', porta[1] === 'Entrar no carro', porta);
    const lata = await vai(0.9, 2.9, 0.75, [0, 1.8]);
    confere('mirando na frente do carro', lata[1] === 'Abrir o porta-malas', lata);
    confere('sem nome na tela', !(await est()).aviso && (cel ? (await E(() => document.querySelector('.tbtn-a1').textContent.trim())) === '' : true));
    await usa();
    confere(cel ? 'um toque abriu o porta-malas' : 'um clique abriu o porta-malas', await page.waitForFunction(() => { const c = window.__game.pega('fusca'); return c.tampas.capo.alvo && !c.cena; }, null, { timeout: 30000 }).then(() => true, () => false));
    // arrastar o dedo (ou o mouse) só gira a câmera
    const antes = await E(() => [window.__game.cam.yaw, window.__game.pega('fusca').tampas.capo.alvo]);
    if (cel) {
      const cdp = await ctx.newCDPSession(page), t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 150, id: 1 }] });
      await t('touchStart', 560); for (let x = 566; x < 590; x += 6) await t('touchMove', x); await t('touchEnd');
      await page.waitForTimeout(500);
      const depois = await E(() => [window.__game.cam.yaw, window.__game.pega('fusca').tampas.capo.alvo]);
      confere('arrastar só gira a câmera', depois[1] === antes[1] && Math.abs(depois[0] - antes[0]) > 0.01, [antes, depois]);
    }
    // entra no carro mirando na porta: o ponto some, e o toque na tela não faz sair
    const volta = await vai(1.7, 0.2, 0.9, [0.7, 0.1]);
    if (volta[1] !== 'Entrar no carro') confere('de volta na porta', false, volta);
    await usa();
    confere('usar na porta: entrou', await page.waitForFunction(() => { const g = window.__game; return g.garage.driving === g.pega('fusca') && !g.pega('fusca').cena; }, null, { timeout: 30000 }).then(() => true, () => false));
    await page.waitForTimeout(400);
    confere('dirigindo: sem ponto', (await est()).ponto === 'nao');
    await usa();
    await page.waitForTimeout(600);
    confere('dirigindo: tocar na tela não faz nada', await E(() => { const g = window.__game; return g.garage.driving === g.pega('fusca') && !g.pega('fusca').cena; }));
    // parado, olhando para os lados: o corpo e a cabeça acompanham o ponto
    await E(() => { const g = window.__game; g.pega('fusca').leave(); g.player.teleport({ x: 0.5, y: 1.2, z: 12 }); });
    for (const yaw of [0, 1.6, 3.1, -1.5]) {
      await E((y) => { const g = window.__game; g.cam.yaw = y; g.cam.pitch = -0.2; }, yaw);
      // (a máquina de teste é lenta: espera virar em vez de contar segundos)
      const falta = () => { const g = window.__game, d = g.cam.yaw + Math.PI - g.player.facing; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
      await page.waitForTimeout(400);
      await page.waitForFunction(`(${falta})() < 0.65`, null, { timeout: 8000 }).catch(() => {});
      const d = await E(falta);
      confere(`olha para onde a câmera olha (${yaw})`, d < 0.65, +d.toFixed(2));
    }
    // fica guardada no jogo salvo, e "começar de novo" não desliga
    confere('vai no jogo salvo', await E(() => JSON.stringify(window.__game.salvo.foto()).includes('"mira":{"ligada":true}')));
    await E(() => window.__game.input.press('Menu'));
    await page.waitForTimeout(400);
    await page.click('.ov-ajustes');
    confere('tela de pausa mostra', (await page.textContent('.ov-mira')) === 'Mira: ligada');
    if (cel) await page.tap('.ov-mira'); else await page.click('.ov-mira');
    confere('desliga na tela de pausa', (await page.textContent('.ov-mira')) === 'Mira: desligada');
    await page.click('.ov-voltar');
    if (cel) await page.tap('.ov-ir'); else await page.click('.ov-ir');
    await page.waitForTimeout(400);
    confere('desligada: o ponto some', (await est()).ponto === 'nao');
  }
  console.log('erros', erros);
  await browser.close();
  process.exit(ruins || erros.length ? 1 : 0);
})().catch((e) => { console.log('PROBLEMA', e.message); process.exit(1); });
