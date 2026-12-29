// Piloto automático: o Fusca percorre as vias de carro da cidade, de ponta a ponta, só com a
// física do jogo (sem desenhar). Mede travadas, quedas, altura em relação ao chão e inclinação.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  // "todas" (ou nada) = todas as vias; "2/4" = só a segunda das quatro partes (para rodar várias ao mesmo tempo)
  const filtro = process.argv[2] && process.argv[2] !== 'todas' ? process.argv[2] : '';
  const [parte, partes] = (process.argv[3] || '1/1').split('/').map(Number);
  const res = await page.evaluate(([filtro, parte, partes]) => {
    const g = window.__game;
    const car = g.pega('fusca');
    const d = g.cityData;
    const out = [];
    const vias = d.vias.filter((v) => !v.pedestre && v.s[v.s.length - 1] > 120 && (!filtro || v.tipo === filtro || v.id === filtro)).filter((_, i) => i % partes === parte - 1);
    car.enter();
    // superfície: o tabuleiro onde há ponte, senão o chão
    const decks = d.bridges.map((b) => {
      const pts = [];
      const q = { x: 0, z: 0, dx: 0, dz: 0 };
      for (let s = b.s0; s <= b.s1; s += 0.5) { d.viaPoint(b.via, s, q); pts.push([q.x, q.z, d.deckY(b.via, s)]); }
      return { b, pts };
    });
    const surf = (x, z) => {
      let y = d.heightAt(x, z);
      for (const k of decks) {
        for (const [px, pz, py] of k.pts) if (Math.hypot(px - x, pz - z) < k.b.half + 0.3) { y = Math.max(y, py); break; }
      }
      return y;
    };
    let afundou = [];
    for (const v of vias) {
      const n = v.x.length;
      const L = v.s[n - 1];
      // começa um pouco depois da ponta, na faixa da direita
      const lane = Math.min(v.pista / 4, 2.2);
      const at = (s) => {
        let i = 0;
        while (i < n - 2 && v.s[i + 1] < s) i++;
        const t = Math.max(0, Math.min(1, (s - v.s[i]) / (v.s[i + 1] - v.s[i] || 1)));
        const x = v.x[i] + (v.x[i + 1] - v.x[i]) * t;
        const z = v.z[i] + (v.z[i + 1] - v.z[i]) * t;
        // direita de quem vai = (-dz, dx)
        return { x: x - v.dz[i] * lane, z: z + v.dx[i] * lane, h: Math.atan2(v.dx[i], v.dz[i]) };
      };
      // larga depois do anel quando a via nasce no meio de uma rotatória (a ilha tem coqueiros)
      let s0 = 6;
      while (s0 < L / 2 && d.roundabouts.some((r) => Math.hypot(at(s0).x - r.x, at(s0).z - r.z) < r.ri + 8)) s0 += 1;
      const p0 = at(s0);
      if (d.inPrototype(p0.x, p0.z, 2)) continue;
      // a avenida do protótipo tem trânsito e lombada: testada à parte
      if (v.id === 'av_sete') continue;
      g.city.prime(p0.x, p0.z);
      car.litros = car.tanque.litros;
      car.dano = car.risco = 0;
      car.place({ x: p0.x, y: d.heightAt(p0.x, p0.z) + 0.3, z: p0.z }, p0.h);
      g.physics.step();
      let s = s0;
      let stuck = 0;
      let maxStuck = 0;
      let worstDy = 0;
      let maxPitch = 0;
      let air = 0;
      let steps = 0;
      let reached = false;
      const t0 = performance.now();
      const log = [];
      const ilhas = d.roundabouts.map((r) => ({ x: r.x, z: r.z, r: r.ri }));
      const nearIsland = (x, z) => ilhas.some((il) => Math.hypot(x - il.x, z - il.z) < il.r + 9);
      const ringR = (x, z) => { const il = ilhas.find((il) => Math.hypot(x - il.x, z - il.z) < il.r + 9); return il ? il.r + 9 : 22; };
      for (let k = 0; k < 60 * Math.max(120, L / 3); k++) {
        const p = car.position;
        // avança o alvo ao longo da via: mira mais perto quando vai devagar (não corta a curva por cima da calçada)
        const look = Math.max(6, Math.min(14, 4 + 0.5 * Math.abs(car.speed)));
        while (s < L - 2) {
          const q = at(s);
          // dentro da rotatória o eixo da via passa pela ilha: conta como alcançado quando o carro está no anel
          const isl = ilhas.find((il) => Math.hypot(q.x - il.x, q.z - il.z) < il.r + 7);
          if (isl && Math.hypot(p.x - isl.x, p.z - isl.z) < isl.r + 16) { s += 1; continue; }
          if (Math.hypot(q.x - p.x, q.z - p.z) > look) break;
          s += 1;
        }
        const q = at(s);
        // rotatória: se a reta até o alvo passa pela ilha, contorna pelo lado mais curto
        for (const il of ilhas) {
          const ex = q.x - p.x, ez = q.z - p.z, l2 = ex * ex + ez * ez || 1;
          const t = Math.max(0, Math.min(1, ((il.x - p.x) * ex + (il.z - p.z) * ez) / l2));
          const cx = p.x + ex * t - il.x, cz = p.z + ez * t - il.z;
          if (Math.hypot(cx, cz) > il.r + 3) continue;
          const ac = Math.atan2(p.z - il.z, p.x - il.x);
          const aq = Math.atan2(q.z - il.z, q.x - il.x);
          let da = aq - ac;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          const a = ac + Math.sign(da || 1) * Math.min(Math.abs(da), 0.9);
          q.x = il.x + Math.cos(a) * (il.r + 6);
          q.z = il.z + Math.sin(a) * (il.r + 6);
        }
        let want = Math.atan2(q.x - p.x, q.z - p.z) - car.heading;
        want = Math.atan2(Math.sin(want), Math.cos(want));
        const steer = Math.max(-1, Math.min(1, -want * 2.2));
        const sharp = Math.abs(want) > 0.5;
        // freia antes da curva: quanto o eixo vira nos próximos 30 m
        const h0 = at(s).h;
        let turn = 0;
        for (let ds = 5; ds <= 30; ds += 5) { const dh = at(Math.min(L, s + ds)).h - h0; turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(dh), Math.cos(dh)))); }
        const vmax = turn > 1.2 ? 5 : turn > 0.6 ? 7.5 : turn > 0.3 ? 11 : 99;
        const sp = Math.abs(car.speed);
        const thr = (sharp && sp > 8) || sp > vmax + 1 ? -0.6 : sp > vmax ? 0 : 1;
        const inp = { move: () => ({ x: steer, y: thr, run: false }), isDown: () => false };
        car.step(1 / 60, inp, 1);
        g.physics.step();
        steps++;
        if (k % 5 === 0) g.city.update(p.x, p.z, p.y);
        const gy = surf(p.x, p.z);
        if (!d.inPrototype(p.x, p.z)) worstDy = Math.max(worstDy, Math.abs(p.y - gy) > 0.45 ? Math.abs(p.y - gy) : 0);
        if (filtro && (Math.abs(p.y - gy) > 0.45 || !car['grounded']) && log.length < 40) log.push(`${k} x=${p.x.toFixed(1)} z=${p.z.toFixed(1)} y=${p.y.toFixed(2)} chão=${gy.toFixed(2)} v=${car.speed.toFixed(1)} chao=${car['grounded']}`);
        maxPitch = Math.max(maxPitch, Math.abs(car['pitch']));
        const wl = d.waterLevelAt(p.x, p.z);
        if (wl !== null && p.y < wl - 0.2 && afundou.length < 10) afundou.push(`${v.nome} x=${p.x.toFixed(1)} z=${p.z.toFixed(1)} y=${p.y.toFixed(2)} água=${wl.toFixed(2)}`);
        if (!car['grounded']) air++;
        if (Math.abs(car.speed) < 0.5 && k > 120) stuck++;
        else stuck = 0;
        maxStuck = Math.max(maxStuck, stuck);
        if (stuck > 240) break;
        const end = at(L);
        if ((s >= L - 3 && Math.hypot(q.x - p.x, q.z - p.z) < 6) || (s >= L - 25 && nearIsland(end.x, end.z) && Math.hypot(end.x - p.x, end.z - p.z) < ringR(end.x, end.z))) {
          reached = true;
          break;
        }
      }
      out.push({ id: v.id, nome: v.nome, tipo: v.tipo, L: Math.round(L), ok: reached, t: +(steps / 60).toFixed(1), kmh: +((L / (steps / 60)) * 3.6).toFixed(0), preso: +(maxStuck / 60).toFixed(1), dy: +worstDy.toFixed(2), pitch: +((maxPitch * 180) / Math.PI).toFixed(1), ar: +(air / 60).toFixed(1), ms: Math.round(performance.now() - t0), fim: [Math.round(car.position.x), Math.round(car.position.z)], log });
    }
    g.player.standUp();
    out.push({ afundou });
    return out;
  }, [filtro, parte, partes]);
  const afundou = res.pop().afundou;
  console.log('afundou', afundou);
  const bad = res.filter((r) => !r.ok || r.dy > 0.6 || r.ar > 3);
  for (const r of res) console.log(JSON.stringify(r));
  console.log(`\n${res.length} vias, ${res.filter((r) => r.ok).length} completas; problemas: ${bad.length}`);
  for (const r of bad) console.log('PROBLEMA', JSON.stringify(r));
  console.log(errors);
  await browser.close();
})();
