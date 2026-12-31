// Fotografa o interior de cada tipo de serviço, visto da porta, e junta tudo em public/mapa/portas.webp.
// Uso: com o jogo compilado e servido (npx vite preview --port 4173), node ferramentas/portas/fotografa.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const abre = async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 340, height: 340 }, deviceScaleFactor: 1 })).newPage();
  p.on('pageerror', (e) => console.log('ERRO', e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('#hud-overlay');
  const info = await p.evaluate(async () => {
    const g = window.__game;
    g.clock.minutes = 1440 + 10 * 60;
    g.clock.speed = 0;
    // o jogo para: só as fotos usam a placa de vídeo
    window.requestAnimationFrame = () => 0;
    await new Promise((r) => setTimeout(r, 300));
    g.player.root.visible = false;
    g.servicos.interiores.fotografa = () => {};
    return { fotos: g.servicos.fotos, foto: g.servicos.foto };
  });
  return { b, p, info };
};
const tira = (p, tipo) =>
  p.evaluate((tipo) => {
    const g = window.__game;
    const { foto } = g.servicos;
    const L = foto.lado;
    const tela = document.createElement('canvas');
    tela.width = tela.height = L;
    const ctx = tela.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const I = g.servicos.interiores;
    const olho = I.c.camera;
    const cam = olho.clone();
    const real = g.renderer.render.bind(g.renderer);
    const s = g.servicos.lista.find((q) => q.tipo === tipo && q.portas.length);
    I.poe(s, { ...g.servicos.lista.find((q) => q.tipo === 'acougue').portas[0], largura: 99, altura: 99 }); // (vão largo: o batente não entra na foto)
    const P = I.dentro;
    for (let k = 0; k < 20; k++) for (const f of P.cena.cada) f(0.05);
    const a = P.origem;
    cam.fov = (2 * Math.atan(foto.abre) * 180) / Math.PI;
    cam.aspect = 1;
    cam.near = 0.3;
    cam.position.set(a.x, a.y + foto.olho, a.z + foto.recuo);
    cam.rotation.set(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    P.raiz.children.filter((o) => o.name === 'rua pela porta').forEach((o) => (o.visible = false));
    g.renderer.render = (cena) => { g.detail.update?.(1, cam.position, cam.position); real(cena, cam); };
    I.desenha();
    g.renderer.render = real;
    const f = g.renderer.domElement;
    if (P.e < 0) { ctx.translate(L, 0); ctx.scale(-1, 1); }
    ctx.drawImage(f, 0, 0, f.width, f.height, 0, 0, L, L);
    return tela.toDataURL('image/png');
  }, tipo);
// só alguns tipos: node fotografa.cjs bodega bar (o resto continua como está na imagem)
const so = process.argv.slice(2);
(async () => {
  // dois navegadores, metade dos lugares cada um
  const v = await Promise.all([abre(), abre()]);
  const { fotos, foto } = v[0].info;
  const pngs = [];
  const saida = path.join(__dirname, '../../public/mapa/portas.webp');
  const quais = fotos.map((_, i) => i).filter((i) => !so.length || so.includes(fotos[i]));
  await Promise.all(v.map(async ({ p }, k) => {
    for (const i of quais.filter((_, q) => q % 2 === k)) {
      const t = Date.now();
      pngs[i] = await tira(p, fotos[i]);
      console.log(fotos[i], (Date.now() - t) / 1000 + 's');
    }
  }));
  const folha = await v[0].b.newPage();
  const url = await folha.evaluate(async ([pngs, foto, antes, n]) => {
    const tela = document.createElement('canvas');
    tela.width = foto.lado * foto.colunas;
    tela.height = foto.lado * Math.ceil(n / foto.colunas);
    const ctx = tela.getContext('2d');
    if (antes) {
      const im = new Image();
      im.src = antes;
      await im.decode();
      ctx.drawImage(im, 0, 0);
    }
    for (const [i, u] of pngs.entries()) {
      if (!u) continue;
      const im = new Image();
      im.src = u;
      await im.decode();
      ctx.drawImage(im, (i % foto.colunas) * foto.lado, Math.floor(i / foto.colunas) * foto.lado);
    }
    return tela.toDataURL('image/webp', 0.8);
  }, [pngs, foto, so.length ? `data:image/webp;base64,${fs.readFileSync(saida, 'base64')}` : null, fotos.length]);
  fs.writeFileSync(saida, Buffer.from(url.split(',')[1], 'base64'));
  console.log('portas.webp', Math.round(fs.statSync(saida).size / 1024), 'KB');
  await Promise.all(v.map(({ b }) => b.close()));
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 1500)); process.exit(1); });
