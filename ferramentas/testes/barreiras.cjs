// Barreiras invisíveis: dirige um veículo de verdade por todos os caminhos dos cruzamentos dados e mostra onde ele
// parou e em que encostou. Muro, poste e carro estacionado são de verdade; "chao" ou tipo 6 (calçada) não deviam segurar.
// uso: SEG=60 C=0,0,18,21,44 node barreiras.cjs bombeiros [primeiro]   (C = x,z e os cruzamentos; sem eles, todos)
// TRANSITO=1: com os carros da rua andando; só conta como erro parar por causa de um carro que não está na frente.
const { chromium } = require('playwright');
const [, , id = 'bombeiros', ini = '0'] = process.argv;
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await page.click('#hud-overlay', { timeout: 60000 });
  const total = await page.evaluate(([c, transito]) => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    const { nos } = g.city.rede;
    if (!transito) for (const k of g.traffic.cars) k.corpo.setEnabled(false);
    const [x, z, ...ids] = c.length ? c : [0, 0];
    window.NOS = (ids.length ? ids.map((i) => nos[i]) : nos.filter((n) => n.bracos.length > 1)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    return window.NOS.length;
  }, [(process.env.C ?? '').split(',').filter(Boolean).map(Number), !!process.env.TRANSITO]);
  const t0 = Date.now();
  let [i, passos, noChao] = [+ini, 0, 0];
  for (; i < total && Date.now() - t0 < +(process.env.SEG ?? 60) * 1000; i++) {
    const r = await page.evaluate(([i, id, transito]) => {
      const g = window.__game, rede = g.city.rede, no = window.NOS[i], W = g.physics.world, V = g.player.position.constructor;
      g.city.update(no.x, no.z, 2);
      g.city.prime(no.x, no.z, 10);
      if (transito) {
        const cam = g.traffic.camera;
        cam.position.set(no.x, g.cityData.heightAt(no.x, no.z) + 3, no.z);
        cam.updateMatrixWorld();
        for (let k = 0; k < 60; k++) g.traffic.update(1 / 30);
      }
      W.step();
      const v = g.garage.list.find((q) => q.id === id);
      const nada = { move: () => ({ x: 0, y: 0 }), isDown: () => false, wasPressed: () => false };
      const l = { x: 0, z: 0, hx: 0, hz: 0 };
      const R = { passos: 0, presos: [] };
      for (const a of no.bracos) for (const e of no.bracos) {
        const de = a.trecho * 2 + (a.fim ? 1 : 0), para = rede.saida(e);
        if (a === e || rede.fim(de) !== no.id) continue;
        const T = rede.trechos[a.trecho], U = rede.trechos[e.trecho];
        const c = rede.curva(de, rede.lado(de, 0, T.comp), para, rede.lado(para, 0, 0));
        if (c.sai > 0.05) continue;
        const pts = [];
        for (let d = Math.max(0, T.comp - 14); d < T.comp; d += 0.5) { rede.em(de, d, rede.lado(de, 0, d), l); pts.push([l.x, l.z]); }
        for (let d = 0; d < c.comp; d += 0.5) { c.em(d, l); pts.push([l.x, l.z]); }
        for (let d = 0; d < Math.min(14, U.comp); d += 0.5) { rede.em(para, d, rede.lado(para, 0, d), l); pts.push([l.x, l.z]); }
        if (pts.length < 8) continue;
        v.place(new V(pts[0][0], g.cityData.heightAt(...pts[0]) + 0.12, pts[0][1]), Math.atan2(pts[4][0] - pts[0][0], pts[4][1] - pts[0][1]));
        W.propagateModifiedBodyPositionsToColliders();
        const vel = Math.min(9, Math.max(4, c.max));
        for (let f = 0, k = 0; f < 900; f++) {
          const q = v.body.translation();
          while (k < pts.length - 3 && Math.hypot(pts[k][0] - q.x, pts[k][1] - q.z) < 2.5) k++;
          if (k >= pts.length - 3) break;
          const h = Math.atan2(pts[k][0] - q.x, pts[k][1] - q.z) - v.heading;
          v.heading += Math.max(-0.06, Math.min(0.06, Math.atan2(Math.sin(h), Math.cos(h))));
          // (com trânsito, segue a fila: só anda quando não há ninguém na frente)
          const h0 = v.heading;
          const livre = !transito || !g.traffic.corpos.some((b) => {
            if (b.dono === v) return false;
            const [dx, dz] = [b.x - q.x, b.z - q.z];
            const s = dx * Math.sin(h0) + dz * Math.cos(h0);
            return s > 0 && s < v.spec.half[2] + b.r + 3 && Math.abs(dx * Math.cos(h0) - dz * Math.sin(h0)) < v.spec.half[0] + b.r + 0.3;
          });
          v.driven = transito;
          if (transito) g.traffic.update(1 / 60);
          if (!livre) { v.speed = 0; continue; }
          v.speed = vel;
          v.step(1 / 60, nada, 1);
          v.body.setTranslation(v.body.nextTranslation(), true);
          v.body.setRotation(v.body.nextRotation(), true);
          W.propagateModifiedBodyPositionsToColliders();
          R.passos++;
          if (v.speed > vel * 0.6) continue;
          const em = [];
          for (let m = 0; m < v.controller.numComputedCollisions(); m++) {
            const { collider } = v.controller.computedCollision(m);
            em.push(collider.handle === g.city.heightfield.handle ? 'chao' : collider.parent()?.isKinematic() ? 'transito' : collider.shape.type);
          }
          R.presos.push({ no: no.id, de: T.via.id, para: U.via.id, x: +q.x.toFixed(1), z: +q.z.toFixed(1), em });
          break;
        }
      }
      return R;
    }, [i, id, !!process.env.TRANSITO]);
    passos += r.passos;
    for (const q of r.presos) {
      console.log(JSON.stringify(q));
      if (q.em.length && q.em.every((t) => t === 'chao' || t === 6 || t === 'transito')) noChao++;
    }
  }
  console.log(`${id}: cruzamentos ${ini} a ${i - 1} de ${total}, ${passos} passos`);
  console.log(noChao ? `FALHOU: ${noChao} presos sem obstáculo` : 'tudo certo');
  await browser.close();
  process.exit(noChao ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message); process.exit(1); });
