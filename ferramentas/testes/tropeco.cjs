// Paredes invisíveis no próprio pé: o boneco de verdade (o corpo dele, e não raios) anda e corre por calçadas
// e ruas da cidade. Quadro em que ele quase não anda sem ter nada na frente = tropeço.
// uso: node tropeco.cjs [lugares espalhados pela cidade, 25] [parte/partes, 1/1]
const { chromium } = require('playwright');
const quantos = Number(process.argv[2] ?? 25);
const [parte, partes] = (process.argv[3] ?? '1/1').split('/').map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('.ov-ir');
  await p.waitForTimeout(500);
  const r = await p.evaluate(([quantos, parte, partes]) => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game, P = g.player, V = P.position.constructor, W = g.physics.world, R = g.physics.R;
    const SEM = R.QueryFilterFlags.EXCLUDE_SENSORS;
    // onde o usuário achou (calçada de casa, rua, Anel Viário) e outros espalhados pelas ruas da cidade
    const lugares = [[-5, 16], [-5.5, 22], [0, 45], [387, -597], [365, -590], [207, -570], [195, -560]];
    const vias = g.cityData.vias;
    let s = 7;
    const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < quantos; i++) {
      const v = vias[Math.floor(sorte() * vias.length)], k = Math.floor(sorte() * v.x.length);
      lugares.push([v.x[k], v.z[k]]);
    }
    const no = { move: () => ({ x: 0, y: 0, run: false }), isDown: () => false, justPressed: () => false };
    let quadros = 0, solto = 0;
    const ruins = [];
    lugares.forEach(([cx, cz], n) => {
      if (n % partes !== parte - 1) return;
      if (P.anchor) P.standUp();
      P.teleport(new V(cx, g.cityData.pisoEm(cx, cz) + 1.2, cz));
      g.city.prime(cx, cz, 60);
      for (let q = 0; q < 8; q++) {
        const a = q * 2.399, d = (q % 4) * 1.7, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, rumo = q * 1.37 + n;
        const e = g.cityData.pisoEm(x, z), h = W.castRay(new R.Ray({ x, y: e + 1.6, z }, { x: 0.001, y: -1, z: 0.001 }), 4, true, SEM, undefined, P.collider);
        P.teleport(new V(x, (h ? e + 1.6 - h.timeOfImpact : e) + 0.9, z));
        P.speed = 0;
        for (let i = 0; i < 15; i++) { P.update(1 / 60, no, 0); g.physics.step(); }
        // (nasceu apertado, embaixo de uma ponte ou dentro de um carro: não vale)
        if (!P.fits(P.position.setY(P.position.y - 0.87))) continue;
        // parado ele não afunda nem sobe
        const y0 = P.position.y;
        for (let i = 0; i < 20; i++) { P.update(1 / 60, no, 0); g.physics.step(); }
        if (Math.abs(P.position.y - y0) > 0.03) ruins.push(`parado mexeu ${(P.position.y - y0).toFixed(2)} em ${x.toFixed(1)},${z.toFixed(1)}`);
        const anda = { ...no, move: () => ({ x: 0, y: 1, run: q % 2 === 0 }) };
        const [fx, fz] = [Math.sin(rumo), Math.cos(rumo)];
        for (let i = 0; i < 50; i++) {
          P.update(1 / 60, anda, Math.atan2(-fx, -fz));
          const t = P.body.translation(), N = P.body.nextTranslation(), m = { x: N.x - t.x, z: N.z - t.z }, quer = P.speed / 60;
          if (i > 8) {
            quadros++;
            if (!P.grounded) solto++;
            if (m.x * fx + m.z * fz < quer * 0.6) {
              // tem alguma coisa na frente, da canela à cabeça?
              let tem = false;
              for (const y of [-0.7, -0.5, -0.3, 0, 0.4, 0.75]) for (const l of [-0.28, -0.14, 0, 0.14, 0.28]) {
                const k = W.castRayAndGetNormal(new R.Ray({ x: t.x - fz * l, y: t.y + y, z: t.z + fx * l }, { x: fx, y: 0, z: fz }), 0.75, true, SEM, undefined, P.collider);
                if (k && Math.abs(k.normal.y) < 0.75) tem = true;
              }
              // (teto baixo, embaixo de ponte, também segura)
              const teto = W.castRay(new R.Ray({ x: t.x + fx * 0.3, y: t.y, z: t.z + fz * 0.3 }, { x: 0, y: 1, z: 0 }), 1, true, SEM, undefined, P.collider);
              if (teto) tem = true;
              if (!tem) ruins.push([t.x.toFixed(1), t.z.toFixed(1)].join());
            }
          }
          g.physics.step();
        }
      }
    });
    return { quadros, solto, ruins };
  }, [quantos, parte, partes]);
  await b.close();
  for (const e of erros) console.log('ERRO', e);
  const onde = [...new Set(r.ruins)];
  if (onde.length) console.log('tropeçou em', onde.slice(0, 12).join(' | '));
  console.log(`${r.quadros} quadros andando, ${r.ruins.length} tropeços sem nada na frente, ${r.solto} fora do chão: ${r.ruins.length || erros.length ? 'FALHOU' : 'tudo certo'}`);
  process.exit(r.ruins.length || erros.length ? 1 : 0);
})();
