// Paredes invisíveis: raios por todas as ruas da cidade; onde a física segura tem de haver desenho.
//   node paredes.cjs            a cidade, por conta, sem navegador (uns 30 s)
//   node paredes.cjs jogo 1/2   dentro do jogo, com lojas, feira e trânsito (DIA=2 HORA=10 escolhem quando)
//   node paredes.cjs ruas golaco   dirige por todas as ruas do tamanho dele (bicicleta, titania150, golaco, ht1600)
const { roda, junta } = require('./calculo/roda-conta.cjs');
const [, , parte = 'mapa', qual = '1/1'] = process.argv;
if (parte === 'mapa') roda('paredes');
else if (parte === 'ruas') roda('ruas', process.argv.slice(3));
else (async () => {
  const { chromium } = require('playwright');
  const [k, n] = qual.split('/').map(Number);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('.ov-ir');
  await p.evaluate(([dia, hora]) => {
    const g = window.__game;
    g.renderer.render = () => {};
    // (só o bloco da vez e os vizinhos: aqui o que interessa é a física de perto)
    Object.defineProperty(g.city.opts, 'loadRadius', { get: () => 150, set() {} });
    g.clock.minutes = (dia - 1) * 1440 + hora * 60;
  }, [+(process.env.DIA ?? 1), +(process.env.HORA ?? 10)]);
  await p.addScriptTag({ content: junta('paredes-jogo', 'iife') });
  const blocos = await p.evaluate(() => window.__paredes.blocos);
  let [ruins, vistos] = [0, 0];
  const t0 = Date.now();
  for (let i = k - 1; i < blocos.length; i += n) {
    if (Date.now() - t0 > +(process.env.SEG ?? 600) * 1000) break;
    if (vistos && vistos % 20 === 0) console.log(vistos, 'blocos,', await p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)), 'MB');
    const [ch, x, z] = blocos[i];
    const r = await p.evaluate(async ([ch, x, z]) => {
      const g = window.__game, V = g.player.position.constructor;
      if (g.player.anchor) g.player.standUp();
      g.player.teleport(new V(x, g.cityData.heightAt(x, z) + 1, z));
      for (let q = 0; q < 4; q++) await new Promise((s) => requestAnimationFrame(s));
      return [window.__paredes.varre(ch), window.__paredes.fantasmas()];
    }, [ch, x, z]);
    vistos++;
    for (const a of r[0]) (ruins++, console.log(`${a.rua} ${a.x.toFixed(1)},${a.y.toFixed(1)},${a.z.toFixed(1)} a ${a.h} m do chão, ${a.n}x: ${a.oque}`));
    for (const f of r[1]) (ruins++, console.log(`corpo sem desenho em ${f}`));
  }
  if (erros.length) console.log('erros', [...new Set(erros)]);
  console.log(`${vistos} de ${Math.ceil((blocos.length - k + 1) / n)} blocos em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  console.log(ruins || erros.length ? `PROBLEMA: ${ruins}` : 'tudo certo');
  await b.close();
  process.exitCode = ruins || erros.length ? 1 : 0;
})();
