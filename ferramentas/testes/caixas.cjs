// Toda caixa d'água da cidade tem de estar apoiada num telhado. Acha as tampas azuis na malha das
// casas e mede a distância até o que existe logo abaixo de cada uma (a caixa tem 0,95 m).
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 320, height: 200 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.city.prime(700, 150, 5000);
    const lin = (h) => { const c = h / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const oito = (h) => Math.floor(Math.sqrt(lin(h) / 2) * 255 + 0.5);
    const TAMPA = [0x45, 0x83, 0xc9].map(oito);
    const LADO = [0x2f, 0x6d, 0xb5].map(oito);
    const H = 0.95, CEL = 4;
    let total = 0;
    const soltas = [];
    g.scene.traverse((m) => {
      if (!m.isMesh || !m.name.startsWith('casas ') || m.name.startsWith('casas de longe')) return;
      const P = m.geometry.attributes.position.array, C = m.geometry.attributes.color.array, I = m.geometry.index.array;
      const ehCor = (i, c) => Math.abs(C[i * 4] - c[0]) < 2 && Math.abs(C[i * 4 + 1] - c[1]) < 2 && Math.abs(C[i * 4 + 2] - c[2]) < 2;
      const tampas = new Map(), grade = new Map();
      for (let t = 0; t < I.length; t += 3) {
        const v = [I[t], I[t + 1], I[t + 2]];
        if (v.every((i) => ehCor(i, TAMPA))) {
          // os 4 triângulos da tampa saem do mesmo vértice: o centro é a média dos 6 cantos
          const k = `${P[v[0] * 3].toFixed(2)},${P[v[0] * 3 + 2].toFixed(2)}`;
          const q = tampas.get(k) || { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y: P[v[0] * 3 + 1] };
          for (const i of v) { q.x0 = Math.min(q.x0, P[i * 3]); q.x1 = Math.max(q.x1, P[i * 3]); q.z0 = Math.min(q.z0, P[i * 3 + 2]); q.z1 = Math.max(q.z1, P[i * 3 + 2]); }
          tampas.set(k, q);
          continue;
        }
        if (ehCor(v[0], LADO)) continue;
        const xs = v.map((i) => P[i * 3]), zs = v.map((i) => P[i * 3 + 2]);
        if (Math.abs((xs[1] - xs[0]) * (zs[2] - zs[0]) - (xs[2] - xs[0]) * (zs[1] - zs[0])) < 1e-3) continue;
        for (let a = Math.floor(Math.min(...xs) / CEL); a <= Math.floor(Math.max(...xs) / CEL); a++)
          for (let b = Math.floor(Math.min(...zs) / CEL); b <= Math.floor(Math.max(...zs) / CEL); b++) {
            const k = a * 100003 + b;
            if (!grade.has(k)) grade.set(k, []);
            grade.get(k).push(v);
          }
      }
      for (const q of tampas.values()) {
        total++;
        const x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2;
        let chao = -Infinity;
        for (const [a, b, c] of grade.get(Math.floor(x / CEL) * 100003 + Math.floor(z / CEL)) || []) {
          const ax = P[a * 3], az = P[a * 3 + 2], bx = P[b * 3], bz = P[b * 3 + 2], cx = P[c * 3], cz = P[c * 3 + 2];
          const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
          const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
          if (l1 < -1e-3 || l2 < -1e-3 || l1 + l2 > 1.001) continue;
          const y = l1 * P[a * 3 + 1] + l2 * P[b * 3 + 1] + (1 - l1 - l2) * P[c * 3 + 1];
          if (y <= q.y + 0.01 && y > chao) chao = y;
        }
        const vao = q.y - H - chao;
        if (Math.abs(vao) > 0.08) soltas.push([+x.toFixed(1), +q.y.toFixed(1), +z.toFixed(1), +vao.toFixed(2)]);
      }
    });
    return { total, soltas };
  });
  console.log(`${r.total} caixas d'água, ${r.soltas.length} fora do telhado`);
  for (const s of r.soltas.slice(0, 12)) console.log(`  x ${s[0]}, y ${s[1]}, z ${s[2]}: ${s[3]} m no ar`);
  console.log('erros', errors);
  console.log(r.total > 500 && !r.soltas.length && !errors.length ? 'tudo certo' : 'FALHOU');
  await browser.close();
  process.exit(r.total > 500 && !r.soltas.length && !errors.length ? 0 : 1);
})();
