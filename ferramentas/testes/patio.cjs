// Os grandes saem do pátio de terra: cada um arranca de onde está parado, passa pelo portão, entra na
// avenida, anda por ela, para e dá ré. Confere se não prendem em nada, se o reboque da carreta acompanha
// (as rodas dele não andam de lado) e se o caminho todo fica no chão. Só a física, sem desenhar.
// uso: node patio.cjs [parte/partes]
const { chromium } = require('playwright');
(async () => {
  const [parte, partes] = (process.argv[2] ?? '1/1').split('/').map(Number);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('#hud-overlay');
  await p.waitForTimeout(200);
  const linhas = await p.evaluate(([parte, partes]) => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    g.needs.update = () => {};
    g.city.prime(-75, 115, 220);
    for (let i = 0; i < 5; i++) g.physics.step();
    const out = [];
    const grandes = ['ambulancia', 'ht100', 'bombeiros', 'ht1600', 'carreta', 'circular', 'escolar'].map(g.pega);
    for (const v of grandes.filter((_, i) => i % partes === parte - 1)) {
      const casa = [v.position, v.heading];
      const m = { x: 0, y: 0 };
      const input = { move: () => m, isDown: () => false, wasPressed: () => false };
      const fora = [];
      v.enter();
      let dobra = 0;
      let lado = 0;
      let tempo = 0;
      let preso = 0;
      const passo = () => {
        const r = v.reboque;
        const antes = r && r.rodas(r.body.translation());
        const rumo = r?.rumo;
        v.step(1 / 60, input, 1);
        g.physics.step();
        tempo += 1 / 60;
        if (r) {
          dobra = Math.max(dobra, Math.abs(r.dobra(v.heading)));
          const d = r.rodas(r.body.translation());
          lado = Math.max(lado, Math.abs((d[0] - antes[0]) * Math.cos(rumo) - (d[1] - antes[1]) * Math.sin(rumo)));
        }
        preso = Math.abs(v.speed) < 0.15 ? preso + 1 : 0;
      };
      const vai = (x, z, perto, ate) => {
        const t0 = tempo;
        preso = 0;
        while (tempo - t0 < ate) {
          const q = v.position;
          const d = Math.hypot(x - q.x, z - q.z);
          if (d < perto) return true;
          const a = Math.atan2(x - q.x, z - q.z) - v.heading;
          const e = Math.atan2(Math.sin(a), Math.cos(a));
          m.x = Math.max(-1, Math.min(1, -e * 2.2));
          m.y = Math.abs(v.speed) > 4.5 ? 0 : 0.8;
          passo();
          if (preso > 90) return false;
        }
        return false;
      };
      const x0 = v.position.x;
      const rota = [[-75 + (x0 + 75) * 0.35, 119.5, 3.5], [-75, 111, 2.5], [-72, 103, 3.5], [-52, 101.5, 4], [-36, 101.5, 4]];
      for (const [k, [x, z, perto]] of rota.entries()) {
        if (vai(x, z, perto, 14)) continue;
        fora.push(`parou no trecho ${k + 1} em ${v.position.x.toFixed(1)}, ${v.position.z.toFixed(1)}`);
        break;
      }
      const fim = v.position;
      if (Math.abs(fim.y - g.cityData.heightAt(fim.x, fim.z)) > 0.5) fora.push('fora do chão');
      if (lado > 0.05) fora.push(`reboque andou de lado ${(lado * 100).toFixed(1)} cm num passo`);
      // para e volta de ré, reto
      m.x = 0;
      m.y = 0;
      for (let i = 0; i < 240; i++) { m.y = v.speed > 0.2 ? -1 : 0; passo(); }
      const [a0, f0] = [v.position, v.forward()];
      m.y = -1;
      for (let i = 0; i < 150; i++) passo();
      const re = -v.position.sub(a0).dot(f0);
      if (re < 1.5) fora.push(`ré só ${re.toFixed(1)} m`);
      m.y = 0;
      v.speed = 0;
      v.leave();
      out.push(`${fora.length ? 'FALHA' : 'OK   '} ${v.id.padEnd(10)} saiu em ${tempo.toFixed(0)} s, até ${fim.x.toFixed(0)}, ${fim.z.toFixed(0)}${v.reboque ? `; reboque dobrou até ${Math.round(dobra * 57.3)}°` : ''} ${fora.join('; ')}`);
      v.place(...casa);
      g.physics.step();
    }
    return out;
  }, [parte, partes]);
  console.log(linhas.join('\n'));
  const ruins = linhas.filter((l) => l.startsWith('FALHA')).length;
  console.log('erros', JSON.stringify(erros), ruins ? `FALHOU: ${ruins}` : 'tudo certo');
  await b.close();
  process.exit(ruins || erros.length ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message); process.exit(1); });
