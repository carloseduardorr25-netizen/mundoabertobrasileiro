// O grau: a frente sobe com G, equilibra apertando e soltando, desce ao soltar ou frear, e cai se passar do
// ponto. Só na Magrela e na Titânia 150. uso: node grau.cjs [pasta das fotos ou -] [celular]
const { chromium, devices } = require('playwright');
(async () => {
  const pasta = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : null;
  const celular = process.argv[3] === 'celular';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext(celular ? { ...devices['Pixel 7 landscape'] } : { viewport: { width: 720, height: 720 } });
  const p = await c.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('.ov-ir');
  await p.waitForTimeout(500);
  let ruim = 0;
  const diz = (nome, ok, x = '') => { if (!ok) ruim++; console.log(ok ? 'ok   ' : 'RUIM ', nome, x); };
  const fotos = async (id, lados) => {
    if (pasta) for (const [i, lado] of lados.entries()) {
      const f = await p.evaluate((lado) => {
        const g = window.__game, v = window.__v;
        const q = v.position; v.feito.nivela(3, false, 0); const cam = (g.cam.camera ?? g.scene.getObjectByProperty('isCamera', true)).clone(); const a = v.heading + lado;
        cam.position.set(q.x + Math.sin(a) * 3.4, q.y + 1.2, q.z + Math.cos(a) * 3.4); cam.lookAt(q.x, q.y + 1, q.z); cam.updateMatrixWorld();
        cam.aspect = g.renderer.domElement.width / g.renderer.domElement.height; cam.fov = 45; cam.updateProjectionMatrix(); g.renderer.render(g.scene, cam); return g.renderer.domElement.toDataURL('image/jpeg', 0.85);
      }, lado).catch((e) => (console.log(String(e).slice(0, 200)), ''));
      if (f) require('fs').writeFileSync(`${pasta}/${id}-${i}.jpg`, Buffer.from(f.split(',')[1], 'base64'));
    }
  };
  for (const id of ['bicicleta', 'titania150']) {
    const r = await p.evaluate((id) => {
      const g = window.__game;
      const V = g.player.position.constructor;
      const v = g.garage.list.find((q) => q.id === id);
      window.requestAnimationFrame = (f) => ((window.__volta = f), 0);
      const { via, s } = (() => { let m = null; for (const w of g.cityData.vias) { const L = w.s[w.s.length - 1]; if (!w.pedestre && w.tipo === 'avenida' && (!m || L > m.s)) m = { via: w, s: L }; } return m ?? { via: g.cityData.vias.find((w) => !w.pedestre && w.s[w.s.length - 1] > 300), s: 300 }; })();
      const q = { x: 0, z: 0, dx: 0, dz: 0 };
      const d = g.cityData;
      const lugar = () => { d.viaPoint(via, s * (id === 'bicicleta' ? 0.3 : 0.12), q); const l = Math.min(via.pista / 4, 2.2); const [x, z] = [q.x - q.dz * l, q.z + q.dx * l]; g.city.prime(x, z, 200); g.physics.step(); v.place(new V(x, d.heightAt(x, z) + 0.05, z), Math.atan2(q.dx, q.dz)); };
      const I = { teclas: new Set(), move: () => ({ x: 0, y: I.anda }), anda: 1, isDown: (k) => I.teclas.has(k) };
      const passa = (seg, cada) => { for (let i = 0; i < seg * 60; i++) { cada?.(); v.step(1 / 60, v.driven ? I : null, 1); g.physics.step(); v.syncVisual(1 / 60); g.player.syncVisual(1); } };
      window.__passa = passa; window.__I = I; window.__lugar = lugar;
      const out = {};
      lugar(); if (g.player.anchor) g.player.standUp(); v.enter(); passa(0.5);
      I.teclas.add('KeyG'); I.anda = 0; v.speed = 1; passa(0.5); out.parado = v.grau; I.teclas.clear();
      I.anda = 1; passa(3); out.v = v.speed;
      let max = 0, min = 9;
      const segura = () => { v.grau < 0.75 ? I.teclas.add('KeyG') : I.teclas.delete('KeyG'); };
      passa(1.5, segura); passa(3, () => { segura(); max = Math.max(max, v.grau); min = Math.min(min, v.grau); });
      out.equilibrio = [min, max]; out.velGrau = v.speed;
      // a roda de trás continua no chão
      const e = v.modeloId === 'bicicleta' ? [0.335, -0.515] : [0.308, -0.655];
      const w = new V(0, e[0], e[1]).applyQuaternion(v.group.quaternion).add(v.group.position);
      out.eixo = w.y - v.position.y - e[0];
      window.__v = v;
      return out;
    }, id);
    diz(`${id}: parado não sobe`, r.parado === 0);
    diz(`${id}: fica no equilíbrio`, r.equilibrio[0] > 0.45 && r.equilibrio[1] < 1.1, r.equilibrio.map((q) => q.toFixed(2)) + ` a ${(r.velGrau * 3.6).toFixed(0)} km/h`);
    diz(`${id}: roda de trás no chão`, Math.abs(r.eixo) < 0.05, r.eixo.toFixed(3));
    await fotos(id, [2.2, 0.6, 3.6]);
    const s = await p.evaluate(() => {
      const g = window.__game, v = window.__v, I = window.__I, passa = window.__passa, out = {};
      I.teclas.clear(); passa(1.6); out.solta = v.grau;
      window.__lugar(); passa(3); I.teclas.add('KeyG'); passa(1.0); out.sobe = v.grau; I.teclas.add('Space'); passa(0.8); out.freia = v.grau; I.teclas.clear();
      window.__lugar(); passa(3); I.teclas.add('KeyG'); let t = 0; while (v.driven && t < 6) { passa(1 / 60); t += 1 / 60; }
      out.cai = t; out.caiu = !v.driven && g.player.anchor?.kind === 'lie' && g.garage.driving === null; I.teclas.clear(); passa(0.4); out.deitado = v.deitado;
      return out;
    });
    diz(`${id}: soltou, desceu`, s.solta === 0);
    diz(`${id}: freio baixa`, s.freia < 0.1 && s.sobe > 0.2, `${s.sobe.toFixed(2)} para ${s.freia.toFixed(2)}`);
    diz(`${id}: segurou demais, caiu`, s.caiu && s.deitado > 0.8, `${s.cai.toFixed(1)} s`);
    await fotos(`${id}-queda`, [2.2]);
    const l = await p.evaluate(() => { window.__passa(3); const g = window.__game; return { pe: !g.player.anchor, deitado: window.__v.deitado }; });
    diz(`${id}: levantou`, l.pe && l.deitado < 0.05);
  }
  const outros = await p.evaluate(() => window.__game.garage.list.filter((v) => v.empina).map((v) => v.id));
  diz('só os dois', outros.join() === 'bicicleta,titania150', outros.join());
  if (celular) {
    await p.evaluate(() => { const g = window.__game; const v = g.garage.list.find((q) => q.id === 'titania150'); v.enter(); for (let i = 0; i < 3; i++) window.__volta(performance.now() + i * 16); });
    diz('botão Grau na tela', await p.isVisible('.tbtn-grau'));
    if (pasta) await p.screenshot({ path: `${pasta}/tela.jpg`, type: 'jpeg', timeout: 90000 }).catch((e) => console.log(String(e).slice(0, 100)));
  }
  diz('sem erros', !erros.length, erros.slice(0, 2).join(' | '));
  await b.close();
  process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('FALHOU', e.message); process.exit(1); });
