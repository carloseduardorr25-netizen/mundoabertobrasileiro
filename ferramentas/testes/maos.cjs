// As mãos do personagem chegam ao guidão ou ao volante, e os pés ao pedal, em cada veículo, com a
// direção reta e virada para os dois lados. Mede a distância (cm) entre a palma e o apoio.
// uso: node maos.cjs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('#hud-overlay');
  let ruim = 0;
  for (const v of ['bicicleta', 'cinquentinha', 'fusca']) {
    for (const [vira, pedal] of [[0, 0], [0.3, 1.6], [-0.3, 3.9]]) {
      await p.evaluate(([v, vira, pedal]) => {
        const g = window.__game;
        const c = g.pega(v);
        g.player.standUp();
        c.enter();
        c.step = () => {};
        c.steer = vira;
        c.pedal = pedal;
      }, [v, vira, pedal]);
      await p.waitForTimeout(200);
      const r = await p.evaluate((v) => {
        const g = window.__game;
        const V = g.player.position.constructor;
        const { look } = g.player;
        const c = g.pega(v);
        // deixa a pose assentar sem esperar o relógio
        for (let i = 0; i < 90; i++) g.player.poseVisual(g.player.anchor);
        g.scene.updateMatrixWorld(true);
        const a = c.feito.apoio(c.spec.seat);
        const longe = (osso, ponta, q) => {
          const alvo = c.group.localToWorld(new V(...q).add(c.spec.seat));
          return osso.localToWorld(new V(...ponta)).distanceTo(alvo) * 100;
        };
        // (os ossos `R` ficam do lado esquerdo do veículo, o de x positivo)
        return {
          maoE: longe(look.elbowR, [0, -0.315, 0], a.maos[0]),
          maoD: longe(look.elbowL, [0, -0.315, 0], a.maos[1]),
          peE: longe(look.footR, [0, -0.06, 0.09], a.pes[0]),
          peD: longe(look.footL, [0, -0.06, 0.09], a.pes[1]),
        };
      }, v);
      const mal = Object.values(r).some((d) => d > 3);
      if (mal) ruim++;
      console.log(v.padEnd(12), `vira ${vira}`.padEnd(10), Object.entries(r).map(([k, d]) => `${k} ${d.toFixed(1)} cm`).join('  '), mal ? '<< longe' : '');
    }
  }
  console.log('erros', JSON.stringify(erros));
  console.log(ruim || erros.length ? `${ruim} posições ruins` : 'tudo certo');
  await b.close();
  process.exit(ruim || erros.length ? 1 : 0);
})();
