// Peso na tela do celular contra o limite (150 desenhos e 300 mil triângulos) na cidade inteira:
// os lugares do começo do jogo, por dentro e por fora, e ruas espalhadas pelo mapa, nas 4 direções.
// uso: node limite.cjs [quantas ruas, 24] [parte/partes, 1/1] [hora, 7.5] [dia, 0] (dia 2, 18.5h: todas as lojas abertas)
// com LUGARES='[["nome",x,z],...]' mede só esses lugares
// com ABERTO=1 o carro fica com o porta-malas e o motor abertos, e entram na lista os lugares em volta dele
const { chromium } = require('playwright');
const DESENHOS = 150;
const TRIANGULOS = 300000;
const LADOS = Number(process.env.LADOS ?? 4); // para quantos lados olha em cada lugar
const LUGARES = [
  ['rua da casa', 0, 20], ['meio da rua', 0, 50], ['calçada da casa', -5, 19, 1.7], ['frente da bodega', 30, -6], ['frente da padaria', -27, -6],
  ['praça', 32, 16], ['avenida', 0, 0], ['sala', -9.5, 20, 1.75], ['quarto', -8.6, 25.5, 1.6], ['cozinha', -13.5, 15, 1.6],
  ['dentro da bodega', 30.5, -13, 1.35], ['dentro da padaria', -27, -11, 1.35], ['fundo da padaria', -27, -16, 1.35], ['campinho', -70, 55],
  ['dentro do fliperama', -45.5, -12, 1.35], ['dentro do bar', -36.2, -12.4, 1.35], ['dentro da lan house', -17.3, -11, 1.35], ['dentro do salão', -8, -13, 1.35],
  ['dentro da farmácia', 2.2, -12, 1.35], ['dentro do restaurante', 9.2, -12.6, 1.35], ['dentro da locadora', 23, -12.6, 1.35], ['calçada das lojas', -13, -6.5], ['calçada do bar', -36, -6.5],
];
(async () => {
  const ruas = Number(process.argv[2] ?? 24);
  const [parte, partes] = (process.argv[3] ?? '1/1').split('/').map(Number);
  const hora = Number(process.argv[4] ?? 7.5);
  const dia = Number(process.argv[5] ?? 0);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  // metade da área que sobra para o jogo no aplicativo com o celular deitado (809×317): mesma
  // proporção, mesmo peso, e o teste anda mais depressa
  const ctx = await browser.newContext({ viewport: { width: 404, height: 158 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.tap('#hud-overlay');
  const pontos = await page.evaluate((n) => {
    const d = window.__game.cityData;
    const v = d.vias.filter((q) => !q.pedestre && q.s[q.s.length - 1] > 120);
    return Array.from({ length: n }, (_, i) => {
      const q = v[Math.floor(((i + 0.5) / n) * v.length)];
      const k = Math.floor(q.x.length * (0.25 + 0.5 * ((i * 0.618) % 1)));
      return [`${q.nome ?? q.id}`, q.x[k], q.z[k]];
    });
  }, ruas);
  await page.evaluate(([hora, dia]) => {
    const g = window.__game;
    g.needs.update = () => {};
    // a hora fica parada: a sombra muda de tamanho com o sol, e de noite as luzes acendem
    g.clock.minutes = (dia * 24 + hora) * 60;
    g.clock.update = () => {};
    const r0 = g.renderer.render.bind(g.renderer);
    window.__pior = [0, 0];
    g.renderer.render = (s, c) => {
      r0(s, c);
      const r = g.renderer.info.render;
      window.__pior = [Math.max(window.__pior[0], r.calls), Math.max(window.__pior[1], r.triangles)];
      window.__quadros = (window.__quadros ?? 0) + 1;
    };
  }, [hora, dia]);
  const emVolta = process.env.ABERTO ? await page.evaluate(() => {
    const v = window.__game.pega('fusca');
    for (const t of Object.values(v.tampas)) t.abre = t.alvo = 1;
    const p = v.position, l = v.left(), f = v.forward();
    return [['frente do carro aberto', 0, 3.2], ['atrás do carro aberto', 0, -3.2], ['lado do carro aberto', 2.2, 0]].map(([n, x, z]) => [n, p.x + l.x * x + f.x * z, p.z + l.z * x + f.z * z]);
  }) : [];
  const todos = (process.env.LUGARES ? JSON.parse(process.env.LUGARES) : [...LUGARES, ...emVolta, ...pontos]).filter((_, i) => i % partes === parte - 1);
  const res = [];
  for (const [nome, x, z, y] of todos) {
    await page.evaluate(([x, z, y]) => {
      const g = window.__game;
      g.player.teleport({ x, y: y ?? g.cityData.heightAt(x, z) + 1.2, z });
      g.city.prime(x, z);
    }, [x, z, y]);
    await page.waitForTimeout(350);
    let pior = [0, 0, 0];
    for (const yaw of Array.from({ length: LADOS }, (_, i) => (i * 2 * Math.PI) / LADOS - (i * 2 > LADOS ? 2 * Math.PI : 0))) {
      const [n, t] = await page.evaluate(async (yaw) => {
        const g = window.__game;
        g.cam.yaw = yaw; g.cam.pitch = -0.15; g.cam.snap();
        const ate = async (n) => { const q = window.__quadros + n; while (window.__quadros < q) await new Promise((r) => setTimeout(r, 8)); };
        await new Promise((r) => setTimeout(r, 130));
        await ate(2);
        window.__pior = [0, 0];
        await ate(3);
        return window.__pior;
      }, yaw);
      pior = [Math.max(pior[0], n), Math.max(pior[1], t), t > pior[1] ? yaw : pior[2]];
    }
    res.push([nome, x, z, ...pior]);
  }
  res.sort((a, b) => b[4] - a[4]);
  for (const [nome, x, z, n, t, yaw] of res) console.log(`${n > DESENHOS || t > TRIANGULOS ? 'PASSOU ' : '       '}${nome.padEnd(30)} (${Math.round(x)}, ${Math.round(z)})`.padEnd(56), `${n} desenhos`.padEnd(14), `${Math.round(t / 1000)} mil triângulos (yaw ${yaw.toFixed(1)})`);
  const fora = res.filter((r) => r[3] > DESENHOS || r[4] > TRIANGULOS).length;
  console.log(`${res.length} lugares, ${fora} acima do limite; pior: ${Math.max(...res.map((r) => r[3]))} desenhos, ${Math.round(Math.max(...res.map((r) => r[4])) / 1000)} mil triângulos`);
  console.log('erros', erros);
  await browser.close();
})();
