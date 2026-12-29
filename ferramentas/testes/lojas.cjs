// Entrar e sair das lojas sem tela escura: a loja se monta quando o jogador chega perto; pela porta de
// enrolar ele entra andando, e pela de vidro ou madeira, abrindo a porta. Andando rente à loja, não entra.
// uso: node lojas.cjs [pasta para fotos]
const { chromium } = require('playwright');
(async () => {
  const pasta = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: pasta ? { width: 844, height: 390 } : { width: 320, height: 180 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('.ov-ir');
  await p.waitForTimeout(400);
  await p.evaluate(async () => {
    const g = window.__game;
    window.requestAnimationFrame = (q) => { if (q.toString().includes('quadro')) window.F = q; else setTimeout(() => q(performance.now()), 0); return 0; };
    for (let i = 0; i < 300 && !window.F; i++) await new Promise((r) => setTimeout(r, 50));
    g.needs.update = () => {};
    g.clock.minutes = (2 * 24 + 10) * 60;
    window.T = performance.now();
    window.desenha = g.renderer.render.bind(g.renderer);
    // (de verdade a tela só importa nas fotos)
    g.renderer.render = () => {};
    window.fades = 0;
    const f = g.hud.fade.bind(g.hud);
    g.hud.fade = (...a) => { window.fades++; f(...a); };
    window.anda = (n) => { let pior = 0; for (let i = 0; i < n; i++) { const t = performance.now(); F((T += 33.3)); pior = Math.max(pior, performance.now() - t); } return Math.round(pior); };
  });
  const tipos = ['roupas', 'farmacia', 'locadora', 'padaria', 'hotel', 'oficina', 'supermercado'];
  let ruim = 0;
  for (const tipo of tipos) {
    const r = await p.evaluate(async (tipo) => {
      const g = window.__game, I = g.servicos.interiores, V = g.player.position.constructor;
      const s = g.servicos.lista.find((q) => q.tipo === tipo && q.portas.length), d = s.portas[0];
      const [c, n] = [Math.cos(d.ang), Math.sin(d.ang)];
      const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const poe = (fora, lado, olhaX, olhaZ) => {
        const [x, z] = [d.x + c * fora - n * lado, d.z + n * fora + c * lado];
        g.city.prime(x, z, 80);
        g.player.teleport(new V(x, d.y + 1, z));
        g.cam.yaw = Math.atan2(-olhaX, -olhaZ);
        g.cam.pitch = -0.2;
        g.cam.snap();
      };
      const fora = [];
      const enrolar = d.vao === 'enrolar';
      I.larga();
      // passa rente, de lado: não entra
      poe(0.9, -3, -n, c);
      anda(5);
      g.input.press('KeyW');
      anda(45);
      if (I.dentro) fora.push('entrou só passando');
      g.input.release('KeyW');
      // de frente
      poe(4.2, 0, -c, -n);
      const montando = anda(20);
      const pronta = I.prontos.some((q) => q.s === s);
      if (!pronta) fora.push('não ficou pronta');
      await espera(400);
      g.input.press('KeyW');
      const lento = [];
      let k = 0;
      const tenta = () => (enrolar ? null : (g.ix.current?.name === s.nome ? g.ix.trigger(0) : null));
      for (; k < 90 && !I.dentro; k++) { lento.push(anda(1)); tenta(); }
      if (!I.dentro) fora.push(`não entrou (parou a ${Math.hypot(g.player.position.x - d.x, g.player.position.z - d.z).toFixed(2)} m)`);
      const entrou = !!I.dentro;
      lento.push(anda(1));
      const yaw = I.dentro ? g.cam.yaw : 0;
      if (Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))) > 0.35) fora.push(`câmera virou ${yaw.toFixed(2)}`);
      anda(8);
      g.input.release('KeyW');
      const foto = entrou;
      if (entrou) desenhaTudo();
      function desenhaTudo() { g.renderer.render = window.desenha; anda(1); g.renderer.render = () => {}; }
      window.volta = async () => {
        if (!I.dentro) return fora;
        await espera(400);
        g.cam.yaw = Math.PI;
        g.cam.snap();
        g.input.press('KeyW');
        if (enrolar) { for (let i = 0; i < 90 && I.dentro; i++) anda(1); } else I.sai();
        anda(6);
        g.input.release('KeyW');
        if (I.dentro) fora.push('não saiu');
        const l = Math.hypot(g.player.position.x - d.x, g.player.position.z - d.z);
        if (l > 4 || l < 0.3) fora.push(`saiu a ${l.toFixed(1)} m da porta`);
        await espera(400);
        anda(4);
        if (I.dentro) fora.push('voltou para dentro sozinho');
        if (window.fades) fora.push('escureceu a tela');
        desenhaTudo();
        return fora;
      };
      return { foto, montando, passo: Math.max(...lento), vao: d.vao };
    }, tipo);
    if (pasta) await p.screenshot({ path: `${pasta}/${tipo}-dentro.png` });
    const fora = await p.evaluate(() => window.volta());
    if (pasta) await p.screenshot({ path: `${pasta}/${tipo}-saiu.png` });
    if (fora.length) ruim++;
    console.log(`${tipo} (${r.vao}): montar ${r.montando} ms no pior quadro, entrar ${r.passo} ms · ${fora.length ? 'RUIM ' + fora.join('; ') : 'ok'}`);
  }
  await b.close();
  for (const e of erros) console.log('ERRO', e);
  console.log(ruim || erros.length ? 'FALHOU' : 'tudo certo');
  process.exit(ruim || erros.length ? 1 : 0);
})();
