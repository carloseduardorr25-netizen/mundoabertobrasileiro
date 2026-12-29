// Abre o jogo com as mesmas regras de segurança da página do aplicativo Claude (nada de fora, nada de
// buscar `data:`) e confere se nada é barrado: os modelos dos veículos têm de chegar inteiros.
// uso: node regras.cjs
const { chromium } = require('playwright');
const REGRAS = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "connect-src 'self' blob:",
  "worker-src 'self' blob:",
  "form-action 'self'",
  "frame-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  'sandbox allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups',
].join('; ');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 667, height: 317 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message.slice(0, 120)));
  page.on('console', (m) => { if (m.type() === 'error' || /não carregou/.test(m.text())) erros.push(m.text().slice(0, 120)); });
  const url = process.env.URL_JOGO || 'http://localhost:4173/';
  await page.route(url, async (r) => {
    const resp = await r.fetch();
    await r.fulfill({ response: resp, headers: { ...resp.headers(), 'content-security-policy': REGRAS } });
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.tap('#hud-overlay');
  const chegou = (nome) => page.waitForFunction((n) => {
    let ok = false;
    window.__game.scene.traverse((o) => { if (o.name === n && o.isMesh && o.material.map?.image?.width > 0 && o.geometry.index.count > 3000) ok = true; });
    return ok;
  }, nome, { timeout: 40000 }).then(() => true, () => false);
  const falta = [];
  await page.evaluate(() => ['fusca', 'cinquentinha'].forEach((n) => window.__game.pega(n))); // (só a bicicleta mora na rua)
  for (const nome of ['fusca', 'cinquentinha', 'bicicleta']) {
    const ok = await chegou(nome);
    console.log(`${nome}: ${ok ? 'modelo inteiro' : 'NÃO CHEGOU'}`);
    if (!ok) falta.push(nome);
  }
  // o trânsito é uma malha só para todos os carros: tem de ter carros na rua e a pintura pronta
  const frota = await page.waitForFunction(() => {
    const t = window.__game.traffic;
    let pintura = 0;
    window.__game.scene.traverse((o) => { if (o.isBatchedMesh && o.material.map?.image?.width > 0) pintura++; });
    return t.cars.length > 3 && pintura > 0;
  }, null, { timeout: 40000 }).then(() => true, () => false);
  console.log(`trânsito: ${frota ? 'carros na rua e pintura pronta' : 'NÃO CHEGOU'}`);
  if (!frota) falta.push('trânsito');
  // (por último, porque esta busca de prova também vira erro)
  const n = erros.length;
  const valendo = await page.evaluate(() => fetch('data:text/plain,oi').then(() => false, () => true));
  erros.length = n;
  console.log('regras valendo:', valendo);
  console.log('erros', erros);
  const certo = valendo && !falta.length && !erros.length;
  console.log(certo ? 'tudo certo' : 'FALHOU');
  await browser.close();
  process.exit(certo ? 0 : 1);
})();
