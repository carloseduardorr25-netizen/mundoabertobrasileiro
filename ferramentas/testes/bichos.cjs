// Os bichos: quem aparece em cada lugar, ninguém é atropelado, carinho, cavalo de montar, pombos que voam,
// cachorro atrás de moto, patos e cisnes na água e o peso no celular.
// uso: node bichos.cjs [lugares|carros|carinho|cavalo|transito|peso]   (URL_JOGO, padrão http://localhost:4173/?sem-abertura)
const { chromium } = require('playwright');
const URL_ = process.env.URL_JOGO || 'http://localhost:4173/?sem-abertura';
const so = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const cel = so === 'peso';
  const p = await (await b.newContext({ viewport: cel ? { width: 780, height: 360 } : { width: 240, height: 160 }, hasTouch: cel, isMobile: cel })).newPage();
  const erros = []; p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => m.type() === 'error' && erros.push(m.text().slice(0, 300)));
  let mal = 0; const diz = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'ERRO', n, x); if (!ok) mal++; };
  await p.goto(URL_);
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('#hud-overlay'); await p.waitForTimeout(200);
  await p.evaluate(async () => {
    const g = window.__game, W = window; let f, preso; g.needs.update = () => {};
    // o jogo anda por passos daqui, sem desenhar
    window.requestAnimationFrame = (q) => { if (q === f || (!preso && (!f || q.toString().length > f.toString().length))) f = q; else setTimeout(() => q(performance.now()), 0); return 0; };
    for (let i = 0; i < 100 && !(f && f.toString().length > 200); i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 300)); preso = true; g.player.standUp();
    W.real = g.renderer.render.bind(g.renderer); g.renderer.render = () => {}; let t = performance.now(); performance.now = () => t;
    W.V3 = (x, y, z) => g.player.position.clone().set(x, y, z); W.passo = (n = 1) => { for (let i = 0; i < n; i++) f((t += 1000 / 30)); };
    W.mv = { x: 0, y: 0, run: false }; g.input.move = () => W.mv;
    W.vai = (x, z, h = 9) => { g.clock.minutes = 1440 * 2 + h * 60; g.player.standUp(); g.city.prime(x, z); g.physics.step(); g.player.teleport(V3(x, g.cityData.pisoEm(x, z) + 1, z)); W.mv = { x: 0, y: 0, run: false }; passo(12); };
    W.tem = () => { const c = {}; for (const b of g.bichos.lista) c[b.especie] = (c[b.especie] ?? 0) + 1; return c; };
    W.perto = (e) => { const P = g.player.feet(); return g.bichos.lista.filter((b) => e.includes(b.especie)).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; };
  });
  const vez = async (nome, faz) => { if (!so || so === nome) await faz(); };

  await vez('lugares', async () => {
    const r = await p.evaluate(() => {
      const o = {}, g = __game, D = g.cityData;
      const L = { gado: [-188, 556, ['vaca', 'zebu', 'bezerro']], cabras: [20, 684, ['cabra', 'cabrito']], quintal: [-212, 566, ['galinha', 'galo', 'pintinho']], jumento: [60, 768, ['jumento', 'jumentinho', 'selado']], lagoa: [749, 484, ['pato', 'patinho', 'cisne', 'cisnezinho']], praca: [634, 6, ['pombo']], praia: [1700, -60, ['caranguejo', 'gaivota']], ferroVelho: [-257, 262, ['cachorro', 'urubu']], bairro: [-11, 30, ['cachorro', 'gato', 'pardal|bemtevi']] };
      for (const [k, [x, z, quer]] of Object.entries(L)) {
        vai(x, z); passo(60); const t = tem();
        o[k] = { falta: quer.filter((q) => !q.split('|').some((e) => t[e])), t };
        if (k === 'lagoa') { passo(300); o.nadam = g.bichos.lista.filter((b) => b.g.jeito === 'nada').map((b) => D.waterLevelAt(b.x, b.z) - D.heightAt(b.x, b.z) - (0)).map((q) => +q.toFixed(2)); o.naAltura = g.bichos.lista.filter((b) => b.g.jeito === 'nada').every((b) => { const w = D.waterLevelAt(b.x, b.z) - b.y; return w > 0 && w < 0.25; }); }
        if (k === 'praca') { const q = g.bichos.lista.filter((b) => b.especie === 'pombo'); const c = q[0]; g.player.teleport(V3(c.x + 1, c.y + 1, c.z)); passo(25); const no = c.g.bichos.filter((b) => b.y - D.heightAt(b.x, b.z) > 1.5).length; const la = new Set(); for (let k = 0; k < 70; k++) { passo(10); for (const b of c.g.bichos) if (!b.rota && Math.abs(b.y - D.pisoEm(b.x, b.z)) < 0.6) la.add(b); } o.pombos = { no, de: c.g.bichos.length, voltou: la.size }; }
      }
      // gente a cavalo e carroça: na zona rural, depois de um tempo
      vai(-190, 620); passo(60); o.estrada = 0; for (let i = 0; i < 4 && !o.estrada; i++) { passo(60); o.estrada = g.bichos.lista.filter((b) => b.g.jeito === 'estrada').length; }
      const e = g.bichos.lista.find((b) => b.g.jeito === 'estrada'); if (e) { const [x, z] = [e.x, e.z]; passo(120); o.andou = Math.hypot(e.x - x, e.z - z); }
      return o;
    });
    const { nadam, naAltura, pombos, estrada, andou, ...lug } = r;
    for (const [k, q] of Object.entries(lug)) diz(`${k}: todos aparecem`, !q.falta.length, q.falta.length ? `faltou ${q.falta} ${JSON.stringify(q.t)}` : JSON.stringify(q.t));
    diz('patos e cisnes sempre em água com fundo', nadam.length > 5 && nadam.every((q) => q > 0.2) && naAltura, nadam.join(' '));
    diz('pombos levantam voo e pousam de novo', pombos.no >= pombos.de - 1 && pombos.voltou >= pombos.de - 1, JSON.stringify(pombos));
    diz('cavaleiro ou carroça anda pela rua', estrada > 0 && andou > 2, `${estrada}, ${andou?.toFixed(1)} m`);
  });

  await vez('carros', async () => {
    const r = await p.evaluate(() => {
      const g = __game, D = g.cityData, o = { pior: 9, quem: '', perto: 0 };
      const v = g.pega('fusca'), dentro = () => { for (const b of g.bichos.lista) {
        if (b.rota || b.y - v.position.y > 1.6 || b.g.jeito === 'ceu' || b.especie === 'carroca' || b.especie === 'puxador' || b.g.jeito === 'muro') continue; const f = v.forward(); const [dx, dz] = [b.x - v.position.x, b.z - v.position.z]; const fr = Math.abs(dx * f.x + dz * f.z - (v.spec.centro ?? 0)) - v.spec.half[2], la = Math.abs(dx * f.z - dz * f.x) - v.spec.half[0]; const d = Math.max(fr, la); if (d < 3) o.perto++; if (d < o.pior) { o.pior = d; o.quem = `${b.especie} ${b.gesto} a ${(v.speed * 3.6) | 0} km/h`; } } };
      // atravessa o pasto, o quintal e a frente da bodega bem em cima de cada um
      for (const [x, z] of [[-188, 556], [-212, 560], [20, 684], [33, -6]]) {
        vai(x, z); passo(20);
        for (let k = 0; k < 4; k++) {
          const l = g.bichos.lista.filter((b) => ['pasto', 'cao', 'gato', 'bando'].includes(b.g.jeito) && Math.hypot(b.x - x, b.z - z) < 40); const b = l[Math.floor((k * 7) % l.length)]; if (!b) break;
          const a = k * 1.9; const [sx, sz] = [b.x - Math.sin(a) * 16, b.z - Math.cos(a) * 16];
          v.place(V3(sx, D.heightAt(sx, sz) + 0.4, sz), a); if (!v.driven) { v.enter(); v.cena = null; v.driven = true; } passo(1);
          const vel = [9, 14, 18, 22][k]; for (let i = 0; i < 45; i++) { const w = v.position.clone(); if (i < 34) v.speed = vel; passo(); o.max = Math.max(o.max ?? 0, v.speed); if (Math.hypot(v.position.x - w.x, v.position.z - w.z) < 9) dentro(); }
        }
        v.exit?.(); passo(30);
      }
      return o;
    });
    diz('nenhum bicho encosta no carro', r.pior > -0.12 && r.perto > 25 && r.max > 15, `até ${(r.max * 3.6).toFixed(0)} km/h; mais perto ${r.pior.toFixed(2)} m (${r.quem}); ${r.perto} vezes por perto`);
    const m = await p.evaluate(() => {
      const g = __game; vai(33, -6, 9); let c = perto(['cachorro']); for (let k = 0; k < 8 && !g.cityData.viaAt(c.x, c.z); k++) { passo(60); c = perto(['cachorro']); } const mo = g.pega('titania150'); const n = g.cityData.viaAt(c.x, c.z);
      const via = n.via; let i = 0; while (via.s[i + 1] < Math.max(4, n.s - 22)) i++; const h = Math.atan2(via.x[i + 1] - via.x[i], via.z[i + 1] - via.z[i]);
      mo.place(V3(via.x[i] - Math.cos(h) * 1.5, g.cityData.heightAt(via.x[i], via.z[i]) + 0.4, via.z[i] + Math.sin(h) * 1.5), h); mo.enter(); passo(80); let max = 0; const [x, z] = [c.x, c.z];
      mv = { x: 0, y: 1, run: false }; for (let k = 0; k < 150; k++) { passo(); if (c.persegue > 0) max = Math.max(max, Math.hypot(c.x - x, c.z - z)); } mo.exit?.(); mv = { x: 0, y: 0 }; passo(30); return { max, v: mo.speed };
    });
    diz('o vira-lata corre atrás da moto', m.max > 3, `${m.max.toFixed(1)} m`);
  });

  await vez('carinho', async () => {
    const r = await p.evaluate(() => {
      const g = __game, o = {};
      for (const [n, x, z, e] of [['cachorro', 33, -6, ['cachorro']], ['jumento', 60, 768, ['jumento']], ['cavalo', -20, 596, ['cavalo']]]) {
        vai(x, z); passo(20); const c = perto(e); if (!c) { o[n] = 'não apareceu'; continue; }
        c.alvo = null; c.t = 99; const a = c.rumo + (n === 'cachorro' ? 0 : 1.57); const [px, pz] = [c.x + Math.sin(a) * 1.35, c.z + Math.cos(a) * 1.35];
        g.player.teleport(V3(px, g.cityData.pisoEm(px, pz) + 0.95, pz)); g.player.facing = Math.atan2(c.x - px, c.z - pz); passo(3);
        const ac = g.ix.current?.actions().map((q) => q.label) ?? []; const i = ac.indexOf('Fazer carinho'); if (i < 0) { o[n] = 'sem a opção: ' + ac; continue; }
        g.ix.trigger(i); passo(30); const cena = !!g.player.anchor; passo(75); const f = g.player.feet();
        o[n] = cena && !g.player.anchor && !g.ix.locked && Math.hypot(f.x - px, f.z - pz) < 1.6 ? 'ok' : JSON.stringify([cena, !!g.player.anchor, !!g.ix.locked, Math.hypot(f.x - px, f.z - pz)]);
        if (n === 'cachorro') { g.player.teleport(V3(px + 9, g.cityData.pisoEm(px + 9, pz) + 1, pz)); passo(150); const q = g.player.feet(); o.segue = Math.hypot(c.x - q.x, c.z - q.z); }
      }
      return o;
    });
    for (const n of ['cachorro', 'jumento', 'cavalo']) diz(`carinho no ${n}`, r[n] === 'ok', r[n]);
    diz('o cachorro acompanha quem fez carinho', r.segue < 4, `${r.segue?.toFixed(1)} m`);
  });

  await vez('cavalo', async () => {
    const r = await p.evaluate(() => {
      const g = __game, P = g.player, o = {}; const D = g.cityData;
      const monta = () => { const c = perto(['selado']); P.teleport(V3(c.x + 1.2, D.pisoEm(c.x + 1.2, c.z) + 1, c.z)); P.facing = Math.atan2(-1.2, 0); passo(3); const i = g.ix.current?.actions().findIndex((q) => q.label === 'Montar') ?? -1; if (i < 0) return null; g.ix.trigger(i); passo(40); return c; };
      vai(-20, 596); passo(20); let c = monta(); o.montou = !!c && !!P.montaria; if (!c) return o;
      o.alto = P.root.position.y - c.y; g.cam.yaw = 0; const de = P.position; mv = { x: 0, y: 1, run: true }; let max = 0; for (let i = 0; i < 100; i++) { passo(); max = Math.max(max, P.speed); } o.max = max; o.junto = Math.hypot(P.position.x - c.x, P.position.z - c.z); o.andou = Math.hypot(P.position.x - de.x, P.position.z - de.z);
      // de frente para a parede de uma casa: o focinho para antes
      mv = { x: 0, y: 0, run: false }; passo(80); o.parou = P.speed; o.acoes = g.ix.current?.actions().map((q) => q.label);
      g.ix.trigger(0); passo(5); o.desceu = !P.montaria && !g.ix.locked && Math.hypot(P.position.x - c.x, P.position.z - c.z); passo(30); const f = P.feet(); o.pes = Math.abs(f.y - D.pisoEm(f.x, f.z));
      // montado e o jogo leva embora: nada fica preso
      c = monta(); o.denovo = !!c; g.city.prime(0, 30); P.teleport(V3(0, D.pisoEm(0, 30) + 1, 30)); passo(20); o.largou = !P.montaria && !g.ix.locked;
      // anda a pé depois
      const q = P.position; mv = { x: 0, y: 1, run: false }; passo(40); o.pe = Math.hypot(P.position.x - q.x, P.position.z - q.z); return o;
    });
    diz('monta no cavalo', r.montou && r.alto > 0.3 && r.alto < 0.8, `quadril ${r.alto?.toFixed(2)} m acima`);
    diz('galopa', r.max > 7 && r.max < 10.5 && r.andou > 6 && r.junto < 0.6, `${(r.max * 3.6)?.toFixed(0)} km/h, ${r.andou?.toFixed(0)} m`);
    diz('para e desce do lado', r.parou < 0.2 && r.desceu > 0.5 && r.desceu < 2.2 && r.pes < 0.3, `${r.acoes} ${r.desceu?.toFixed?.(2)}`);
    diz('sair do lugar montado não prende ninguém', r.denovo && r.largou && r.pe > 1, `andou ${r.pe?.toFixed(1)} m`);
  });

  await vez('transito', async () => {
    const r = await p.evaluate(() => {
      const g = __game, o = { pior: 9, perto: 0, quem: '', carros: 0 };
      for (const [vez, [x, z]] of [[-190, 620], [-120, -150], [-190, 620], [-120, -150], [-190, 620], [-120, -150]].entries()) {
        if (vez > 1 && o.perto > 10) break; // só insiste enquanto nenhum carro cruzou com eles
        vai(x, z); for (let i = 0; i < 5 && !g.bichos.lista.some((b) => b.g.jeito === 'estrada'); i++) passo(40);
        for (let i = 0; i < 500; i++) {
          passo(); const l = g.bichos.lista.filter((b) => b.g.jeito === 'estrada');
          if (l[0] && i % 60 === 0) g.player.teleport(V3(l[0].x + 14, g.cityData.pisoEm(l[0].x + 14, l[0].z) + 1, l[0].z));
          for (const c of g.traffic.cars) for (const b of l) { const [dx, dz] = [b.x - c.group.position.x, b.z - c.group.position.z]; const f = dx * c.hx + dz * c.hz; const d = Math.max(f > 0 ? f - c.frente : -f - c.tras, Math.abs(dx * c.hz - dz * c.hx) - c.meia); if (d < 6) o.perto++; if (d < o.pior) { o.pior = d; o.quem = b.especie; } }
          o.carros = Math.max(o.carros, g.traffic.cars.length);
        }
      }
      return o;
    });
    diz('os carros não atravessam a carroça nem o cavalo', r.pior > 0.15 && r.perto > 10, JSON.stringify(r));
  });

  if (so === 'peso') await vez('peso', async () => { // (só vale na tela do celular: rode com "peso")
    for (const [n, x, z] of [['bodega', 20, -2], ['pasto', -188, 560], ['lagoa', 740, 480], ['praça da Matriz', 634, 6], ['praia', 1700, -60]]) {
      const r = await p.evaluate(([x, z]) => { const g = __game; vai(x, z, 9); passo(40); let max = [0, 0]; for (let k = 0; k < 4; k++) { g.cam.yaw = k * 1.57; passo(3); g.renderer.render = (s, c) => { real(s, c); const i = g.renderer.info.render; max = [Math.max(max[0], i.calls), Math.max(max[1], i.triangles)]; }; passo(); g.renderer.render = () => {}; } return [...max, g.bichos.lista.length]; }, [x, z]);
      diz(`peso no celular: ${n}`, r[0] <= 150 && r[1] <= 300000, `${r[0]} desenhos, ${r[1]} triângulos, ${r[2]} bichos`);
    }
  });
  diz('sem erros na página', !erros.length, erros.slice(0, 3).join(' | '));
  console.log(mal ? `${mal} ERRO(S)` : 'tudo certo'); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 900)); process.exit(1); });
