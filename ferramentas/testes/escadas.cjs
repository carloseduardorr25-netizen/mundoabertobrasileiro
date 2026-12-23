// Escadas de fora das casas (entrega 4): anda do pé até o patamar de cima e confere que chegou.
// uso: node escadas.cjs [quantas de cada tipo, 8] [parte/partes, 1/1]
const { chromium } = require('playwright');
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const R = path.join(__dirname, '../..');
const m = JSON.parse(zlib.gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(`${R}/public/mapa/cidade.json`)).mapa, 'base64')));
const D = JSON.parse(fs.readFileSync(`${R}/src/world/city/letreiros.json`));
const cada = Number(process.argv[2] ?? 8);
const [parte, partes] = (process.argv[3] ?? '1/1').split('/').map(Number);
const por = { 1: [], 2: [], 3: [] };
for (const [k, l] of Object.entries(D.blocos)) {
  const [bx, bz] = k.split(',').map(Number);
  const a = m.blocos[k].casas;
  for (let i = 0; i < l.length; i += 6) {
    if (l[i + 1] !== 6) continue;
    const r = a.slice(l[i] * 18, l[i] * 18 + 18);
    por[l[i + 2]].push({ lugar: l[i + 2], comp: l[i + 3] / 100, x: bx * 250 + r[0] / 10 - 800, z: bz * 250 + r[1] / 10 - 853.4, ang: r[2] / 1000, hu: r[4] / 20, hv: r[3] / 20 });
  }
}
const lista = Object.values(por).flatMap((q) => Array.from({ length: Math.min(cada, q.length) }, (_, i) => q[Math.floor(((i + 0.5) * q.length) / Math.min(cada, q.length))]));
// (vizinhas uma depois da outra: montar um bloco da cidade é o que mais demora)
const bloco = (e) => [Math.floor(e.x / 125), Math.floor(e.z / 125)];
lista.sort((a, b) => bloco(a)[0] - bloco(b)[0] || bloco(a)[1] - bloco(b)[1]);
const minhas = lista.slice(Math.floor(((parte - 1) * lista.length) / partes), Math.floor((parte * lista.length) / partes));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 60000 });
  await p.click('#hud-overlay');
  const res = await p.evaluate(async (lista) => {
    const g = window.__game;
    let f, dono;
    window.requestAnimationFrame = (q) => { const k = q.toString().length; if (!dono && k > 200) dono = k; if (k === dono) f = q; else setTimeout(() => q(performance.now()), 0); return 0; };
    // (numa máquina devagar o primeiro quadro demora)
    for (let i = 0; i < 300 && !f; i++) await new Promise((r) => setTimeout(r, 100));
    g.needs.update = () => {};
    g.renderer.render = () => {};
    let t = performance.now();
    const anda = (n) => { for (let i = 0; i < n; i++) f((t += 33.3)); };
    const tecla = (code, tipo) => window.dispatchEvent(new KeyboardEvent(tipo, { code, bubbles: true }));
    const out = [];
    for (const e of lista) {
      const [c, s] = [Math.cos(e.ang), Math.sin(e.ang)];
      const P = (u, v) => [e.x + c * u - s * v, e.z + s * u + c * v];
      // acha a escada pelos degraus de física: começa no degrau mais baixo e vai até o mais alto
      const [cx, cz] = P(e.lugar === 3 ? e.hu : 0, e.lugar === 1 ? e.hv : e.lugar === 2 ? -e.hv : 0);
      g.player.standUp();
      g.city.prime(cx, cz);
      const degraus = [];
      for (const q of [...g.city.blocks.values()].flatMap((w) => w.pedacos)) {
        const a = q.coll.boxes;
        for (let i = 0; i < a.length; i += 7) {
          const [du, dv] = [(a[i] - e.x) * c + (a[i + 2] - e.z) * s, -(a[i] - e.x) * s + (a[i + 2] - e.z) * c];
          const largo = e.lugar === 3 ? a[i + 3] : a[i + 5];
          if (Math.abs(largo - 0.44) > 0.004 || Math.abs(a[i + 4] - 0.48) < 0.001) continue; // (0,48 é o guarda-corpo)
          const perto = e.lugar === 3 ? Math.abs(du - e.hu - 0.46) < 0.02 && Math.abs(dv) < e.hv + 0.6 : Math.abs(dv - (e.lugar === 1 ? 1 : -1) * (e.hv + 0.46)) < 0.02 && Math.abs(du) < e.hu + 1;
          if (perto) degraus.push([a[i], a[i + 1] + a[i + 4], a[i + 2]]);
        }
      }
      degraus.sort((a, b) => a[1] - b[1]);
      if (degraus.length < 5) { out.push([e.lugar, Math.round(e.x), Math.round(e.z), 'sem escada', degraus.length]); continue; }
      const [a, z] = [degraus[0], degraus[degraus.length - 1]];
      const l = Math.hypot(z[0] - a[0], z[2] - a[2]);
      const [dx, dz] = [(z[0] - a[0]) / l, (z[2] - a[2]) / l];
      const [x0, z0] = [a[0] - dx * 0.75, a[2] - dz * 0.75];
      for (let i = 0; i < 30; i++) g.city.update(x0, z0, a[1], 0.03);
      g.physics.step();
      g.player.teleport({ x: x0, y: g.cityData.heightAt(x0, z0) + 0.9 + 0.1, z: z0 });
      g.cam.yaw = Math.atan2(dx, dz) + Math.PI;
      anda(6);
      let alto = -99;
      tecla('KeyW', 'keydown');
      for (let i = 0; i < 40 && alto < z[1] - 0.1; i++) {
        g.cam.yaw = Math.atan2(z[0] - g.player.position.x, z[2] - g.player.position.z) + Math.PI;
        anda(4);
        alto = Math.max(alto, g.player.position.y - 0.87); // (o pé fica 87 cm embaixo do meio do corpo)
      }
      tecla('KeyW', 'keyup');
      anda(3);
      const p = g.player.position;
      const andou = (p.x - a[0]) * dx + (p.z - a[2]) * dz;
      const ladoFora = Math.abs((p.x - a[0]) * dz - (p.z - a[2]) * dx);
      out.push([e.lugar, Math.round(e.x), Math.round(e.z), alto > z[1] - 0.25 ? 'subiu' : 'NÃO SUBIU', `altura ${alto.toFixed(2)} de ${z[1].toFixed(2)}`, `andou ${andou.toFixed(2)} de ${l.toFixed(2)}, saiu ${ladoFora.toFixed(2)} do meio`, `degrau de ${(l / (degraus.length - 1)).toFixed(3)}`]);
      if (out.length % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    return out;
  }, minhas);
  for (const r of res) console.log(r.join(' '));
  console.log(`${res.filter((r) => r[3] === 'subiu').length} de ${res.length} escadas sobem`, 'erros', erros);
  await b.close();
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 900)); process.exit(1); });
