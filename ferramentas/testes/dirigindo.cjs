// Paredes invisíveis dirigindo, com o trânsito ligado (as outras provas usam a rua vazia ou levam o carro direto).
// uso: node dirigindo.cjs [fantasma] [dentro] [anel:1] ... (sem nomes: todos). SEG=45 é o tempo de cada volta de carro.
//   fantasma: carro do trânsito que se afasta e volta não pode deixar a caixa de bater no lugar antigo (de carro e a pé)
//   dentro:   carro do trânsito que entrou no do jogador não pode prendê-lo
//   parado:N  para no meio das avenidas: quem vem atrás contorna, e ninguém pode passar por dentro do carro do jogador
//   anel:N    dirige de verdade a partir da vaga da missão "Piloto de fuga"; toda batida tem de ter um obstáculo ali
//             (N ímpar num sentido, par no outro; FPS=15 imita um celular fraco)
const { chromium } = require('playwright');
const partes = process.argv.slice(2).length ? process.argv.slice(2) : ['fantasma', 'dentro', 'parado:1', 'anel:1', 'anel:2'];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let ruim = 0;
  for (const nome of partes) {
    const p = await (await b.newContext({ viewport: { width: 640, height: 300 }, isMobile: true, hasTouch: true })).newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(e.message.slice(0, 300)));
    await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
    await p.waitForFunction(() => window.__game, null, { timeout: 90000 });
    await p.click('#hud-overlay');
    await p.waitForTimeout(400);
    const r = await p.evaluate(async ([nome, SEG, FPS]) => {
      const g = window.__game, W = g.physics.world, D = g.cityData, T = g.traffic, V = g.player.position.constructor;
      const falhas = [], conta = {};
      const [qual, n] = nome.split(':');
      let s = (+n || 1) * 7919;
      const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
      Math.random = sorte;
      g.needs.update = () => undefined;
      g.renderer.render = () => undefined;
      g.crime.explicou = true;
      let cb = null, now = performance.now();
      window.requestAnimationFrame = (f) => ((cb = f), 1);
      const espera = (ms) => new Promise((f) => setTimeout(f, ms));
      const anda = async (t) => {
        for (let k = 0; !cb && k < 300; k++) await espera(10);
        for (let i = 0; i < Math.max(1, Math.round(t * FPS)); i++) { const f = cb; cb = null; f((now += 1000 / FPS)); if (i % 45 === 44) await espera(0); }
      };
      g.clock.minutes = 1440 + 600;
      const via = D.vias.find((q) => q.id === 'anel_0');
      let k0 = 0;
      for (let k = 0; k < via.x.length; k++) if (Math.hypot(via.x[k] - 124, via.z[k] + 489) < Math.hypot(via.x[k0] - 124, via.z[k0] + 489)) k0 = k;
      const v = g.pega('golaco');
      const poe = (k, sg, lado = 3.5) => {
        const x = via.x[k] - via.dz[k] * sg * lado, z = via.z[k] + via.dx[k] * sg * lado;
        g.city.prime(x, z);
        if (g.player.anchor) { v.speed = 0; g.player.standUp(); }
        g.player.teleport(new V(x, D.pisoEm(x, z) + 1, z));
        v.place(new V(x, D.pisoEm(x, z) + 0.2, z), Math.atan2(via.dx[k] * sg, via.dz[k] * sg));
        v.speed = 0; v.vel.set(0, 0, 0); v.dano = 0; v.litros = 30;
        g.physics.step();
        g.cam.snap();
      };
      const move = { x: 0, y: 0 };
      const de = { move: () => ({ ...move, run: true }), isDown: () => false, justPressed: () => false, wasPressed: () => false };
      const passo = v.step.bind(v);
      if (qual === 'parado') {
        const vias = D.vias.filter((q) => !q.pedestre && q.pista >= 11 && q.x.length > 30);
        const t0 = performance.now(), contornou = new Set();
        let paradas = 0, passou = 0;
        while (performance.now() - t0 < SEG * 1000) {
          const w = vias[Math.floor(sorte() * vias.length)], k = 5 + Math.floor(sorte() * (w.x.length - 12)), sg = sorte() < 0.5 ? 1 : -1;
          const L = (0.12 + sorte() * 0.3) * w.pista * sg, torto = (sorte() - 0.5) * (sorte() < 0.3 ? 1.6 : 0.3);
          const x = w.x[k] - w.dz[k] * L, z = w.z[k] + w.dx[k] * L;
          g.city.prime(x, z); g.physics.step();
          if (g.player.anchor) { v.speed = 0; g.player.standUp(); }
          g.player.teleport(new V(x, D.pisoEm(x, z) + 1, z));
          v.place(new V(x, D.pisoEm(x, z) + 0.3, z), Math.atan2(w.dx[k] * sg, w.dz[k] * sg) + torto);
          v.speed = 0; v.vel.set(0, 0, 0); v.enter(); g.cam.snap();
          await anda(0.5);
          // (quem já estava em cima do lugar escolhido não conta)
          const antes = new Set(T.cars.filter((c) => c.group.position.distanceTo(v.position) < 8));
          let pior = 0, quem = '';
          contornou.clear();
          for (let i = 0; i < 60 && performance.now() - t0 < SEG * 1000; i++) {
            await anda(0.5);
            for (const c of T.cars) {
              if (c.ignora === v) contornou.add(c);
              if (!c.ligado || antes.has(c) || c.group.position.distanceTo(v.position) > 14) continue;
              const d = -(v.collider.contactCollider(c.corpo.collider(0), 0)?.distance ?? 0);
              if (d > pior) [pior, quem] = [d, c.nome];
            }
          }
          paradas++;
          passou += contornou.size;
          if (pior > 0.1) falhas.push(`${quem} entrou ${pior.toFixed(2)} m no carro parado em ${x.toFixed(0)}, ${z.toFixed(0)}`);
        }
        if (!passou) falhas.push('ninguém contornou o carro parado');
        return { falhas, conta: { paradas, contornaram: passou } };
      }
      if (qual !== 'anel') {
        poe(k0, 1);
        await anda(1);
        const c = T.cars.find((q) => q.porte === 'carro') ?? T.cars[0];
        for (const q of T.cars) if (q !== c) q.bate(false);
        g.physics.step();
        const frente = v.forward(), lado = v.left(), p0 = v.position.clone();
        const em = (f, l) => p0.clone().addScaledVector(frente, f).addScaledVector(lado, l);
        if (qual === 'fantasma') {
          for (const jeito of ['carro', 'pe']) for (const religa of [true, false]) {
            // o do trânsito passou por ali, saiu do alcance e (às vezes) voltou, já em outro lugar
            c.group.position.copy(em(6, 0)); c.group.quaternion.copy(v.group.quaternion);
            c.bate(true); g.physics.step(); g.physics.step();
            c.bate(false); g.physics.step();
            c.group.position.copy(em(44, 0));
            if (jeito === 'carro') {
              v.place(em(2.1, 0), v.heading); g.player.standUp(); v.enter();
              for (let i = 0; i < 3; i++) g.physics.step();
              v.speed = 15; v.vel.copy(frente).multiplyScalar(15); move.y = 1;
              if (religa) c.bate(true);
              passo(1 / 60, de, 1);
              conta[`carro ${religa}`] = +v.speed.toFixed(1);
              if (v.speed < 13) falhas.push(`o carro bateu em nada (${religa ? 'religada' : 'desligada'}): 15 -> ${v.speed.toFixed(1)}`);
              v.speed = 0; v.leave();
            } else {
              v.place(em(-20, 0), v.heading); g.player.standUp();
              const q = em(3.7, 0); g.player.teleport(q.setY(D.pisoEm(q.x, q.z) + 0.9));
              for (let i = 0; i < 20; i++) { move.y = 0; g.player.update(1 / 60, de, 0); g.physics.step(); }
              const a = g.player.position.clone(); move.y = 1;
              if (religa) c.bate(true);
              for (let i = 0; i < 60; i++) { g.player.update(1 / 60, de, v.heading + Math.PI); g.physics.step(); }
              const d = g.player.position.distanceTo(a);
              conta[`pe ${religa}`] = +d.toFixed(1);
              if (d < 3) falhas.push(`a pé, bateu em nada (${religa ? 'religada' : 'desligada'}): andou ${d.toFixed(1)} m`);
            }
          }
        } else {
          // de lado, na quina, atravessado e por dentro
          let casos = 0;
          for (const [f, l, gira] of [[0.9, 0.5, 0], [1.5, 1.2, 0], [0.2, 1.3, 0.1], [-1, 1.35, 0], [2.6, 0.8, 0.5], [0, 0, 1.57], [-2.5, 0.4, 0], [3.2, 0, 0], [1, -1.3, -0.2], [0.5, 1.7, 1.2]]) {
            v.place(em(0, 0), Math.atan2(frente.x, frente.z)); v.speed = 0; v.vel.set(0, 0, 0);
            if (g.player.anchor) g.player.standUp();
            v.enter();
            c.group.position.copy(em(f, l)); c.group.quaternion.copy(v.group.quaternion).multiply(v.group.quaternion.clone().set(0, Math.sin(gira / 2), 0, Math.cos(gira / 2)));
            c.bate(true);
            g.physics.step(); g.physics.step();
            const a = v.position.clone();
            // com o outro bem dentro, sai para a frente e para trás; só encostado na frente, sai de ré
            const d = [1, -1].map((y) => {
              v.place(a, Math.atan2(frente.x, frente.z)); v.speed = 0; v.vel.set(0, 0, 0); g.physics.step();
              move.y = y;
              for (let i = 0; i < 100; i++) { passo(1 / 60, de, 1); g.physics.step(); }
              return v.position.distanceTo(a);
            });
            casos++;
            if (d[1] < 2 || (f < 3 && d[0] < 2)) falhas.push(`preso com o outro a ${f} m na frente, ${l} de lado, virado ${gira}: andou ${d.map((w) => w.toFixed(1)).join(' e ')} m (frente e ré)`);
          }
          conta.casos = casos;
        }
        return { falhas, conta };
      }
      // ---- dirigir de verdade
      const sg = +n % 2 ? 1 : -1;
      let k = k0 - sg * 30;
      poe(k, sg);
      v.enter();
      await anda(0.2);
      const t0 = performance.now(), ultimo = { x: 0, z: 0 };
      let km = 0, batidas = 0, lado = 3.5, tl = 0, preso = 0, re = 0;
      v.step = (dt, inp, f) => {
        const a = v.speed, p0 = { ...v.body.translation() };
        passo(dt, inp && de, f);
        const q = v.body.nextTranslation();
        km += Math.hypot(q.x - p0.x, q.z - p0.z) / 1000;
        if (Math.abs(a) < 3 || Math.abs(v.speed) > Math.abs(a) * 0.7) return;
        batidas++;
        const no = [];
        for (let m = 0; m < v.controller.numComputedCollisions(); m++) {
          const c = v.controller.computedCollision(m)?.collider, corpo = c?.parent();
          if (!c) continue;
          if (!corpo || corpo.isFixed()) { no.push('parado'); continue; }
          const t = c.translation();
          const dono = T.cars.find((w) => w.corpo.handle === corpo.handle)?.group.position ?? g.garage.list.find((w) => w.body.handle === corpo.handle)?.position ?? T.outros.find((w) => w.corpo?.handle === corpo.handle);
          no.push(dono && Math.hypot(dono.x - t.x, dono.z - t.z) < 3 ? 'veículo' : 'NADA');
        }
        if (!no.length || no.every((w) => w === 'NADA')) falhas.push(`bateu em nada em ${p0.x.toFixed(1)}, ${p0.z.toFixed(1)} (${a.toFixed(1)} -> ${v.speed.toFixed(1)} m/s) [${no.slice(0, 4)}]`);
      };
      while (performance.now() - t0 < SEG * 1000) {
        await anda(1 / FPS);
        const q = v.position;
        const perto = (w) => (via.x[w] - q.x) * via.dx[w] * sg + (via.z[w] - q.z) * via.dz[w] * sg;
        while (k > 2 && k < via.x.length - 3 && perto(k) < 9) k += sg;
        if (k <= 2 || k >= via.x.length - 3 || !g.garage.driving) { k = k0 - sg * 30; poe(k, sg); v.enter(); continue; }
        if ((tl -= 1 / FPS) < 0) { tl = 2 + sorte() * 3; lado = 1.8 + sorte() * 5.5; }
        const al = Math.atan2(via.x[k] - via.dz[k] * sg * lado - q.x, via.z[k] + via.dx[k] * sg * lado - q.z) - v.heading;
        const dr = Math.atan2(Math.sin(al), Math.cos(al));
        if (re > 0) { re -= 1 / FPS; move.y = -1; move.x = Math.sign(dr); continue; }
        move.x = Math.max(-1, Math.min(1, -dr * 2)); move.y = 1;
        preso = Math.abs(v.speed) < 0.6 ? preso + 1 / FPS : 0;
        if (preso > 1.2) {
          re = 1.5; preso = 0;
          // deu ré e continua no mesmo lugar: contorna o que está na frente
          if (Math.hypot(ultimo.x - q.x, ultimo.z - q.z) < 4) { k += sg * 6; poe(k, sg); v.enter(); re = 0; }
          ultimo.x = q.x; ultimo.z = q.z;
        }
      }
      return { falhas, conta: { km: +km.toFixed(1), batidas } };
    }, [nome, +(process.env.SEG ?? 45), +(process.env.FPS ?? 30)]).catch((e) => ({ falhas: [e.message.slice(0, 500)], conta: {} }));
    const bom = !r.falhas.length && !erros.length;
    if (!bom) ruim++;
    console.log(`${bom ? 'ok  ' : 'RUIM'} dirigindo ${nome} ${JSON.stringify(r.conta)}`, ...r.falhas.slice(0, 12).map((f) => `\n     - ${f}`), ...erros.map((e) => `\n     erro: ${e}`));
    await p.close();
  }
  await b.close();
  console.log(ruim ? `FALHOU: ${ruim}` : 'tudo certo');
  process.exit(ruim ? 1 : 0);
})();
