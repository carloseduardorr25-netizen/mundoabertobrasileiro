// A câmera: poste, árvore e carro no caminho não podem puxar; parede nunca pode ficar entre ela e o
// personagem, nem aparecer cortada na frente da lente.
// uso: node camera.cjs [quantos=60]
const { chromium } = require('playwright');
const URL = process.env.URL_JOGO || 'http://localhost:4173/';
(async () => {
  const quantos = Number(process.argv[2] || 60);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 422, height: 195 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto(URL);
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  const r = await page.evaluate(async (quantos) => {
    const g = window.__game;
    const d = g.cityData;
    const R = g.physics.R;
    const V = g.player.root.position.constructor;
    const mundo = g.physics.world;
    const FINO = 0x0002;
    const saida = { puxou: [], finos: 0, vistas: 0, tapadas: [], cortadas: 0, corte: [], perto: 0 };
    // sorteio que dá sempre o mesmo resultado
    let s = 7;
    const sorte = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

    /** Põe o personagem no lugar e devolve a câmera, sem esperar quadro nenhum. */
    const olha = (x, y, z, yaw, pitch) => {
      g.player.teleport(new V(x, y + 0.88, z));
      g.player.syncVisual(1);
      g.cam.yaw = yaw;
      g.cam.pitch = pitch;
      g.cam.follow = null;
      g.cam.snap();
      const alvo = g.player.cameraTarget();
      g.cam.update(1 / 60, g.input, alvo);
      return { cam: g.cam.camera.position.clone(), alvo };
    };
    const raio = (o, p, filtro) => {
      const dir = p.clone().sub(o);
      const len = dir.length();
      dir.normalize();
      return mundo.castRay(new R.Ray(o, dir), len, true, undefined, undefined, g.player.collider, undefined, filtro);
    };
    const parede = (c) => (c.collisionGroups() >>> 16) !== FINO;

    // ---------- 1. postes e árvores bem no meio do caminho
    const alvos = [];
    for (const [key, bd] of d.blocks) {
      const p = bd.props;
      if (!p) continue;
      const [ox, oz] = d.blockOrigin(...key.split(',').map(Number));
      for (const [tipo, l] of [['poste', p.postes], ['árvore', p.arvores]]) {
        const n = Math.floor((l || []).length / 4);
        if (n > 4) {
          const k = 4 * Math.floor(sorte() * n);
          alvos.push([tipo, ox + l[k] / 10, oz + l[k + 1] / 10]);
        }
      }
    }
    alvos.sort(() => sorte() - 0.5);
    for (const [tipo, x, z] of alvos.slice(0, quantos)) {
      g.city.prime(x, z, 60);
      g.physics.step();
      const giro = sorte() * Math.PI * 2;
      const back = [Math.sin(giro), Math.cos(giro)];
      const lado = [Math.cos(giro), -Math.sin(giro)];
      // o objeto fica 2,2 m atrás, na linha da mira
      const px = x - back[0] * 2.2 - lado[0] * 0.45;
      const pz = z - back[1] * 2.2 - lado[1] * 0.45;
      const y = d.heightAt(px, pz) + 0.1;
      if (!g.player.fits(new V(px, y, pz))) continue;
      saida.finos++;
      const { cam, alvo } = olha(px, y, pz, giro, -0.02);
      const mira = alvo.clone();
      mira.y += 0.75;
      const dist = cam.distanceTo(alvo);
      if (dist > 4.5) continue;
      // chegou perto: só pode ser por causa de uma parede de verdade atrás do personagem
      // (a câmera é uma bola de 20 cm: a parede pode estar um pouco para o lado da linha)
      const bola = (ombro) =>
        mundo.castShape({ x: px + lado[0] * ombro, y: mira.y, z: pz + lado[1] * ombro }, { x: 0, y: 0, z: 0, w: 1 }, { x: back[0], y: 0.02, z: back[1] }, new R.Ball(0.22), 0, 5, false, undefined, undefined, g.player.collider, undefined, parede);
      const muro = bola(0.45) || bola(0) || raio(mira, mira.clone().add(new V(lado[0] * 0.9, 0, lado[1] * 0.9)), parede);
      if (!muro) saida.puxou.push(`${tipo} (${x.toFixed(0)}, ${z.toFixed(0)}): ${dist.toFixed(2)} m`);
    }

    // ---------- 2. junto das paredes: calçadas, becos e dentro da casa e das lojas
    const pontos = [];
    const st = (q) => [(q.x0 + q.x1) / 2, (q.zb + q.zf) / 2];
    for (const [x, z] of [[-9.2, 15.6], [-9, 22], [-14, 22], [-14.5, 16], [-15.8, 14], [-7.2, 26.5], st(g.bodega), st(g.padaria.store), [g.bodega.x0 + 0.6, g.bodega.zf - 0.8]]) pontos.push([x, z, 0.5]);
    const vias = d.vias.filter((v) => v.x.length > 3);
    while (pontos.length < quantos * 3) {
      const v = vias[Math.floor(sorte() * vias.length)];
      const i = Math.floor(sorte() * v.x.length);
      const meia = d.meiaLargura ? d.meiaLargura(v, i) : (v.hw?.[i] ?? 3);
      const off = (sorte() < 0.5 ? -1 : 1) * (meia + 0.3 + sorte() * 1.6);
      pontos.push([v.x[i] - v.dz[i] * off, v.z[i] + v.dx[i] * off]);
    }
    for (const [x, z, y0] of pontos) {
      if (d.outside(x, z, 10)) continue;
      g.city.prime(x, z, 60);
      g.physics.step();
      const y = y0 ?? d.heightAt(x, z) + 0.25;
      if (!g.player.fits(new V(x, y, z))) continue;
      for (let k = 0; k < 16; k++) {
        const yaw = (k / 16) * Math.PI * 2 + 0.13;
        for (const pitch of [-0.3, 0.1]) {
          const { cam, alvo } = olha(x, y, z, yaw, pitch);
          saida.vistas++;
          if (cam.distanceTo(alvo) < 1.2) saida.perto++;
          const cabeca = alvo.clone();
          cabeca.y += 0.55;
          if (raio(cabeca, cam, parede)) saida.tapadas.push(`(${x.toFixed(0)}, ${z.toFixed(0)}) giro ${yaw.toFixed(2)}`);
          // os quatro cantos do começo da vista: se um deles está do outro lado de uma parede, ela aparece cortada
          const c = g.cam.camera;
          c.updateMatrixWorld();
          c.updateProjectionMatrix();
          const cortou = [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([sx, sy]) => raio(cam, new V(sx, sy, -1).unproject(c), parede));
          if (cortou) {
            saida.cortadas++;
            if (saida.corte.length < 12) saida.corte.push(`(${x.toFixed(1)}, ${z.toFixed(1)}) giro ${yaw.toFixed(2)} inclina ${pitch}`);
          }
        }
      }
    }
    return saida;
  }, quantos);
  console.log(`postes e árvores no caminho: ${r.finos}; puxaram a câmera: ${r.puxou.length}`, r.puxou);
  console.log(`vistas junto de paredes: ${r.vistas}; com parede entre a câmera e a cabeça: ${r.tapadas.length}`, r.tapadas.slice(0, 10));
  console.log(`parede cortada na frente da lente: ${r.cortadas} (${((100 * r.cortadas) / r.vistas).toFixed(1)}%)`, r.corte);
  console.log(`câmera a menos de 1,2 m (o corpo some): ${((100 * r.perto) / r.vistas).toFixed(1)}%`);
  console.log('erros', erros);
  await browser.close();
  process.exit(r.puxou.length || erros.length ? 1 : 0);
})();
