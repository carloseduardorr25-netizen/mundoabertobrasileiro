// A vista treme? Anda, corre e dirige com quadros de duração variada, como num celular de verdade, e mede
// quanto a velocidade da câmera muda de um quadro para o outro (andando reto, ela não devia mudar).
// uso: node tremida.cjs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('.ov-ir');
  await p.waitForTimeout(400);
  const r = await p.evaluate(async () => {
    const g = window.__game, V = g.player.position.constructor, cam = g.cam.camera;
    let F;
    window.requestAnimationFrame = (q) => { if (q.toString().includes('quadro')) F = q; else setTimeout(() => q(performance.now()), 0); return 0; };
    for (let i = 0; i < 300 && !F; i++) await new Promise((ok) => setTimeout(ok, 50));
    g.renderer.render = () => {};
    g.needs.update = () => {};
    let t = performance.now() + 50;
    const passos = [16.7, 16.7, 22, 11, 16.7, 33, 16.7, 8, 25, 16.7];
    const mede = (nome, x, z, y, yaw, corre, n, carro) => {
      if (g.player.anchor) g.player.standUp();
      if (carro) {
        const v = g.pega(carro);
        if (g.player.anchor) g.player.standUp();
        v.place(new V(x, y, z), yaw + Math.PI);
        g.city.prime(x, z, 150);
        v.enter();
        v.cena = null;
      } else {
        g.player.teleport(new V(x, y + 1, z));
        g.city.prime(x, z, 150);
      }
      g.cam.yaw = yaw;
      g.cam.pitch = -0.25;
      g.cam.snap();
      for (let i = 0; i < (carro ? 150 : 20); i++) F((t += 16.7));
      g.input.press('KeyW');
      if (corre) g.input.press('ShiftLeft');
      for (let i = 0; i < 40; i++) F((t += 16.7));
      let ant = null, va = null, soma = 0, k = 0;
      const p0 = g.player.cameraTarget();
      for (let i = 0; i < n; i++) {
        const dt = passos[i % 10];
        F((t += dt));
        const q = cam.position.clone();
        if (ant) {
          const v = q.clone().sub(ant).multiplyScalar(1000 / dt);
          if (va) { soma += v.clone().sub(va).length(); k++; }
          va = v;
        }
        ant = q;
      }
      g.input.release('KeyW');
      g.input.release('ShiftLeft');
      for (let i = 0; i < 10; i++) F((t += 16.7));
      return { nome, treme: soma / k, andou: g.player.cameraTarget().distanceTo(p0) };
    };
    return [
      mede('rua correndo', 0, 20, 0.1, Math.PI, true, 150),
      mede('rua andando', 0, 20, 0.1, Math.PI, false, 150),
      mede('calçada de casa', -5.6, 42, 0.5, 0, true, 130),
      mede('Anel Viário', 365, -590, 28, Math.PI / 2 + 0.1, true, 150),
      mede('dirigindo', 60, 1.6, 0.2, Math.PI / 2, false, 150, 'fusca'),
    ];
  });
  await b.close();
  let ruim = 0;
  for (const q of r) {
    const ok = q.treme < 0.2 && q.andou > 3;
    if (!ok) ruim++;
    console.log(`${q.nome}: ${q.treme.toFixed(2)} m/s de tremida (limite 0,20), andou ${q.andou.toFixed(0)} m ${ok ? 'ok' : 'RUIM'}`);
  }
  for (const e of erros) console.log('ERRO', e);
  console.log(ruim || erros.length ? 'FALHOU' : 'tudo certo');
  process.exit(ruim || erros.length ? 1 : 0);
})();
