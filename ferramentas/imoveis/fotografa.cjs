// Fotografa as cinco casas à venda por fora e desenha o mapa com alfinetes: public/mapa/imoveis.webp (3 por linha).
// Uso: com o jogo compilado e servido, URL_JOGO='http://localhost:4210/?sem-abertura' node ferramentas/imoveis/fotografa.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [L, A] = [448, 280];
// de onde se olha cada casa: quanto para fora da porta, para o lado e para cima, e a abertura
const OLHO = { 148: [13, 5, 2.4, 58], 149: [12, -5, 1.6, 55], 150: [13, -7, 2.6, 52], 151: [11, 5, 1.8, 58], 152: [12.5, 19, 3.2, 62] };
const ALVO = { 148: [0, 0, 2.6], 149: [0, 0, 2.6], 150: [0, -1.5, 1.5], 151: [0, -1.5, 1.6], 152: [0, 10, 2.4] };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: L, height: A } });
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await p.click('#hud-overlay');
  const pngs = [];
  for (const id of Object.keys(OLHO)) {
    pngs.push(await p.evaluate(async ([id, o, a, L, A]) => {
      const g = window.__game;
      g.needs.update = g.traffic.update = () => undefined;
      g.clock.minutes = 1440 + 9.5 * 60;
      g.clock.speed = 0;
      window.requestAnimationFrame = (f) => ((window.passo = f), 0);
      while (!window.passo) await new Promise((r) => setTimeout(r, 100));
      const s = g.servicos.lista.find((q) => q.id === +id);
      const q = s.portas[0];
      const [c, n] = [Math.cos(q.ang), Math.sin(q.ang)];
      const em = ([u, v, y]) => [q.x + c * u - n * v, q.y + y, q.z + n * u + c * v];
      const V = g.player.position.constructor;
      g.player.teleport(new V(...em([5, 9, 1])));
      g.city.prime(q.x, q.z);
      const real = g.renderer.render.bind(g.renderer);
      let t = performance.now();
      g.renderer.render = () => undefined;
      for (let i = 0; i < 14; i++) window.passo((t += 33));
      g.renderer.render = (cena, cam) => {
        if (cam.isPerspectiveCamera && cam.fov) {
          cam.position.set(...em(o)); cam.lookAt(...em(a)); cam.fov = o[3]; cam.aspect = L / A;
          cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        }
        g.player.root.visible = false;
        g.imoveis.naRua.placas.forEach((m) => (m.visible = false));
        real(cena, cam);
      };
      window.passo((t += 33)); window.passo((t += 1));
      const tela = document.createElement('canvas');
      [tela.width, tela.height] = [L, A];
      tela.getContext('2d').drawImage(g.renderer.domElement, 0, 0, L, A);
      g.renderer.render = real;
      return tela.toDataURL('image/png');
    }, [id, OLHO[id], ALVO[id], L, A]));
    console.log('casa', id);
  }
  const url = await p.evaluate(async ([pngs, L, A]) => {
    const g = window.__game;
    const tela = document.createElement('canvas');
    [tela.width, tela.height] = [L * 3, A * 2];
    const c = tela.getContext('2d');
    for (const [i, u] of pngs.entries()) {
      const im = new Image(); im.src = u; await im.decode();
      c.drawImage(im, (i % 3) * L, Math.floor(i / 3) * A);
    }
    // o mapa, com a corretora e as casas
    c.save(); c.translate(2 * L, A); c.beginPath(); c.rect(0, 0, L, A); c.clip();
    const pts = g.servicos.lista.filter((s) => s.id >= 147 && s.id <= 152).map((s) => ({ id: s.id, x: s.portas[0].x, z: s.portas[0].z }));
    const xs = pts.map((q) => q.x), zs = pts.map((q) => q.z);
    const [cx, cz] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
    const e = Math.min(L * 0.78 / (Math.max(...xs) - Math.min(...xs)), A * 0.72 / (Math.max(...zs) - Math.min(...zs)));
    const img = g.bigMap.base; const d = g.cityData;
    const mpp = 2; // (o mesmo de src/ui/Minimap.ts)
    c.fillStyle = '#9ccbe0'; c.fillRect(0, 0, L, A);
    c.drawImage(img, L / 2 + (-d.ox - cx) * e, A / 2 + (-d.oz - cz) * e, img.width * mpp * e, img.height * mpp * e);
    for (const q of pts) {
      const [x, y] = [L / 2 + (q.x - cx) * e, A / 2 + (q.z - cz) * e];
      c.strokeStyle = '#444'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y - 14); c.stroke();
      c.fillStyle = q.id === 147 ? '#1f4f8a' : '#d8281f'; c.beginPath(); c.arc(x + 5, y - 17, 7, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(x + 3, y - 19, 2.2, 0, 7); c.fill();
    }
    c.restore();
    return tela.toDataURL('image/webp', 0.82);
  }, [pngs, L, A]);
  const saida = path.join(__dirname, '../../public/mapa/imoveis.webp');
  fs.writeFileSync(saida, Buffer.from(url.split(',')[1], 'base64'));
  console.log('imoveis.webp', Math.round(fs.statSync(saida).size / 1024), 'KB');
  await b.close();
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 1200)); process.exit(1); });
