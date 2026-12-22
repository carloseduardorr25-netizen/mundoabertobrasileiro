// Mede onde o terreno fura as superfícies de rua (pistas, cruzamentos): para cada triângulo de
// pista dos blocos, os pontos da grade de 5 m dentro dele e quanto o chão passa da pista.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  const r = await page.evaluate(() => {
    const g = window.__game, city = g.city, d = g.cityData;
    city.prime(700, 150, 5000);
    const ROAD = new Set([0, 1, 2, 3, 4, 5]); // asfalto, asfalto ruim, paralelepípedo, cimento, terra, areia
    const spots = [];
    let tris = 0, pts = 0, bad = 0, bad10 = 0;
    for (const b of city.blocks.values()) {
      if (!b.surface) continue;
      const geo = b.surface.geometry;
      const P = geo.attributes.position.array, C = geo.attributes.color.array, I = geo.index.array;
      const L = (i) => C[i * 4 + 3]; // a camada da textura vai no quarto byte da cor
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], bb = I[t + 1], c = I[t + 2];
        if (!ROAD.has(L(a))) continue;
        // só superfícies quase horizontais (pula paredes)
        const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
        const bx = P[bb * 3], by = P[bb * 3 + 1], bz = P[bb * 3 + 2];
        const cx = P[c * 3], cy = P[c * 3 + 1], cz = P[c * 3 + 2];
        const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(det) < 1e-6) continue;
        tris++;
        const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
        const j0 = Math.ceil((x0 + d.ox) / d.step), j1 = Math.floor((x1 + d.ox) / d.step);
        const i0 = Math.ceil((z0 + d.oz) / d.step), i1 = Math.floor((z1 + d.oz) / d.step);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
          const x = j * d.step - d.ox, z = i * d.step - d.oz;
          const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
          const l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
          const l3 = 1 - l1 - l2;
          if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
          pts++;
          const yr = l1 * ay + l2 * by + l3 * cy;
          const H = d.heights[i * d.nx + j];
          const ex = H - yr;
          if (ex > 0) { bad++; if (ex > 0.1) bad10++; spots.push([+x.toFixed(1), +z.toFixed(1), +ex.toFixed(3), L(a)]); }
        }
      }
    }
    spots.sort((p, q) => q[2] - p[2]);
    // agrupa por vizinhança de 30 m
    const groups = [];
    for (const s of spots) {
      const gg = groups.find((q) => Math.hypot(q.x - s[0], q.z - s[1]) < 30);
      if (gg) { gg.n++; gg.max = Math.max(gg.max, s[2]); } else groups.push({ x: s[0], z: s[1], n: 1, max: s[2], layer: s[3] });
    }
    const via = (x, z) => { const h = d.viaAt(x, z, 1); return h ? h.via.nome + ' (' + h.via.tipo + ')' : '-'; };
    return { tris, pts, bad, bad10, groups: groups.length, top: groups.slice(0, 25).map((q) => ({ ...q, via: via(q.x, q.z), plate: d.plateAt(q.x, q.z) })) };
  });
  console.log(JSON.stringify({ tris: r.tris, pontos: r.pts, furos: r.bad, furos10cm: r.bad10, lugares: r.groups }));
  for (const t of r.top) console.log(JSON.stringify(t));
  console.log('erros', errors);
  await browser.close();
})();
