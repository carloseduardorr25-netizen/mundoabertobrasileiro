// Lataria que afunda onde bateu: leve, média e forte cada vez mais fundas, do lado certo; farol quebrado
// não acende; o outro carro também amassa; o jogo salvo guarda (e o antigo, sem isso, ainda abre).
// uso: node amassar.cjs
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, extra = '') => { if (!ok) falhas++; console.log(ok ? 'ok ' : 'RUIM', nome, extra); };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  const erros = []; p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    const g = window.__game, D = g.cityData, T = g.traffic, out = {};
    const v = D.vias.filter((q) => q.pista > 9 && q.s[q.s.length - 1] > 200)[0], n = v.s.findIndex((s) => s > 80);
    const x = v.x[n], z = v.z[n], h = Math.atan2(v.x[n + 1] - x, v.z[n + 1] - z), f = [Math.sin(h), Math.cos(h)];
    g.city.prime(x, z); g.physics.step();
    const nada = { move: () => ({ x: 0, y: 0, run: false }), isDown: () => false };
    const V = (a, c, y = 0.3) => g.player.position.clone().set(a, D.pisoEm(a, c) + y, c);
    const bate = (id, vel, giro, desvio = 0) => {
      const c = g.pega(id); for (const q of [...T.cars]) if (Math.hypot(q.group.position.x - x, q.group.position.z - z) < 60) T.tira(q);
      const o = T.poeParado('golaco', '#8f979c', x, z, h + Math.PI / 2);
      c.batidas = []; c.risco = c.dano = 0;
      const re = vel < 0 ? Math.PI : 0;
      c.place(V(x - f[0] * 9 + f[1] * desvio, z - f[1] * 9 - f[0] * desvio), h + giro + re); c.enter(); c.cena = null; c.driven = true; g.physics.step();
      for (let i = 0; i < 200 && !c.batidas.length; i++) { c.speed = vel; c.step(1 / 60, nada, 1); g.physics.step(); }
      c.syncVisual(0.016);
      const cols = 68, outro = T.frota.dados[(o.vaga * cols + cols - 2) * 4 + 3];
      T.tiraParado(o); c.speed = 0; c.leave();
      const q = c.batidas[0]; const fim = { d: q?.d ?? 0, z: q?.z ?? 0, az: q?.az ?? 0, farois: c.feito.luzes.farois.length, lanternas: c.feito.luzes.lanternas.length, trinca: c.feito.pintura.batidas.uTrinca.value[0].w, risco: c.risco, outro };
      return fim;
    };
    out.leve = bate('fusca', 5, 0); out.media = bate('fusca', 10, 0); out.forte = bate('fusca', 18, 0); out.re = bate('fusca', -6.4, 0);
    out.moto = bate('titania125', 12, 0); out.bici = bate('bicicleta', 7, 0);
    // guarda e volta
    const c = g.garage.list.find((q) => !q.avulso && q.kind === 'car') ?? g.garage.list.find((q) => !q.avulso); c.batidas = [{ x: 0.4, y: 0.5, z: 1.9, d: 0.31, ax: 0, az: -1, r: 1 }]; const antes = JSON.stringify(c.batidas.map((q) => +q.d.toFixed(2)));
    const des = g.garage.desgaste, d = JSON.parse(JSON.stringify(des.guarda())); c.batidas = []; des.volta(d);
    out.salva = c.batidas.length > 0 && JSON.stringify(c.batidas.map((q) => +q.d.toFixed(2))) === antes;
    des.volta({ [c.id]: [0.3, 0.2] }); out.antigo = c.dano === 0.3 && c.risco === 0.2 && c.batidas.length === 0;
    des.volta({ [c.id]: [0.3, 0.2, [['a', null, 9e9], 3, [0, 0, 0, 1e9, 5, 5, 5]]] }); c.syncVisual(0.016); out.estragado = c.batidas.every((q) => Object.values(q).every(Number.isFinite) && q.d <= 0.5);
    des.volta({}); c.syncVisual(0.016); out.inteiro = c.feito.luzes.farois.length === 2 && c.feito.pintura.batidas.uBatA.value[0].w === 0;
    return out;
  });
  const n = (q) => JSON.stringify(q);
  confere('leve afunda pouco e o farol fica inteiro', r.leve.d > 0.04 && r.leve.d < 0.13 && r.leve.farois === 2, n(r.leve));
  confere('média afunda mais', r.media.d > r.leve.d + 0.04, n(r.media));
  confere('forte afunda muito, quebra farol, trinca o vidro e amassa o outro carro', r.forte.d > r.media.d + 0.08 && r.forte.farois < 2 && r.forte.trinca > 0 && r.forte.outro > 0.1, n(r.forte));
  confere('de ré amassa atrás', r.re.d > 0 && r.re.z < 0 && r.re.az > 0.9 && r.re.farois === 2, n(r.re));
  confere('moto quase não afunda, mas marca', r.moto.d > 0 && r.moto.d < 0.16, n(r.moto));
  confere('bicicleta marca', r.bici.d > 0 && r.bici.risco > 0, n(r.bici));
  for (const k of ['salva', 'antigo', 'estragado', 'inteiro']) confere(k, r[k]);
  confere('sem erros', !erros.length, erros.slice(0, 3).join(' | '));
  console.log(falhas ? `${falhas} RUIM` : 'tudo certo'); await b.close();
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 600)); process.exit(1); });
