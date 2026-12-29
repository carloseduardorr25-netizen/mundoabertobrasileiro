// Cenas dos veículos: mãos na maçaneta, no guidão e nas tampas; tempo parado na pausa; lugar
// apertado entra direto; sair deixa a pessoa de pé em lugar livre; tampas abrem, fecham e batem andando.
// uso: node cenas.cjs entrar | tampas
const { chromium } = require('playwright');
(async () => {
  const parte = process.argv[2] || 'entrar';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 60000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(500);
  const res = await page.evaluate((parte) => {
    const g = window.__game;
    const V = g.player.position.constructor;
    const { bike, player } = g;
    const [car, moto] = [g.pega('fusca'), g.pega('cinquentinha')];
    const look = player.look;
    const out = [];
    const confere = (nome, ok, extra = '') => out.push(`${ok ? 'OK  ' : 'FALHA'} ${nome} ${extra}`);
    const mundo = (v, x, y, z) => { const p = v.position, l = v.left(), f = v.forward(); return new V(p.x + l.x * x + f.x * z, p.y + y, p.z + l.z * x + f.z * z); };
    const poe = (v, x, z) => { player.standUp(); const q = mundo(v, x, 1, z); player.teleport(q); for (let i = 0; i < 40; i++) { player.update(1 / 60, g.input, 0); g.physics.step(); } player.syncVisual(1); };
    // o tempo do jogo anda aqui, sem esperar o desenho
    const passa = (s, cada) => { for (let i = 0; i < s * 60; i++) { g.garage.step(1 / 60, g.input, 1); g.physics.step(); g.garage.syncVisual(1 / 60); player.syncVisual(1); player.root.updateMatrixWorld(true); if (cada && cada() === false) return i / 60; } return s; };
    const palma = (i) => (i ? look.elbowL : look.elbowR).localToWorld(new V(0, -0.315, 0));
    const lugar = (v, peca, p) => { const q = new V(...p); if (peca) q.applyMatrix4(v.feito.pecas[peca]); return q.applyQuaternion(v.group.quaternion).add(v.group.position); };
    const perto = (a, b) => a.distanceTo(b);
    if (parte === 'entrar') {
      for (const [nome, v] of [['bicicleta', bike], ['moto', moto], ['carro', car]]) {
        for (const s of [1, -1]) {
          poe(v, s * (v.spec.half[0] + 0.75), 0.35);
          v.entra();
          const lado = s > 0 ? 'esquerda' : 'direita ';
          if (!v.cena) { confere(`${nome} pela ${lado}`, false, 'a cena não começou'); v.leave(); continue; }
          let macaneta = 9;
          let abriu = 0;
          let salto = 0;
          let antes = null;
          const seg = passa(8, () => {
            if (!v.cena) return false;
            const p = player.root.position;
            if (antes) salto = Math.max(salto, perto(p, antes));
            antes = p.clone();
            if (v !== car) return true;
            const porta = s > 0 ? 5 : 6;
            abriu = Math.max(abriu, Math.abs(v.feito.pecas[porta].elements[2]));
            macaneta = Math.min(macaneta, perto(palma(s > 0 ? 0 : 1), lugar(v, porta, [0.695 * s, 0.885, -0.19])));
            return true;
          });
          passa(0.4);
          const a = v.feito.apoio(v.spec.seat);
          const mao = Math.max(...[0, 1].map((i) => { const [x, y, z] = a.maos[i]; return perto(palma(i), lugar(v, 0, [v.spec.seat.x + x, v.spec.seat.y + y, v.spec.seat.z + z])); }));
          confere(`${nome} pela ${lado}`, g.garage.driving === v && mao < 0.04 && salto < 0.1 && (v !== car || (abriu > 0.85 && macaneta < 0.05)), `${seg.toFixed(1)} s, mãos a ${(mao * 100).toFixed(1)} cm, maior passo ${(salto * 100).toFixed(0)} cm${v === car ? `, maçaneta a ${(macaneta * 100).toFixed(1)} cm` : ''}`);
          // no meio da saída o tempo pode parar (pausa) sem perder nada
          v.sai();
          passa(0.5);
          const h = v.cena?.t;
          g.garage.syncVisual(0);
          const parou = !!v.cena && v.cena.t === h;
          const t = passa(8, () => !!v.cena);
          const livre = player.fits(player.root.position.clone());
          confere(`  e sai`, !g.garage.driving && !player.anchor && parou && livre, `${(t + 0.5).toFixed(1)} s, ${perto(player.root.position, v.position).toFixed(2)} m do meio dele${livre ? '' : ' DENTRO DE ALGO'}`);
        }
      }
      // lugar apertado: carro encostado numa parede entra direto, sem atravessar nada
      const cabe = car.cabe;
      car.cabe = () => false;
      poe(car, 1.5, 0);
      car.entra();
      confere('lugar apertado entra direto', g.garage.driving === car && !car.cena);
      car.sai();
      confere('e sai direto', !g.garage.driving);
      car.cabe = cabe;
      // carregar um jogo salvo no meio da cena
      poe(car, 1.5, 0);
      car.entra();
      passa(0.8);
      const d = g.garage.guarda();
      g.garage.volta(d);
      confere('carregar o jogo no meio da cena', !g.garage.driving && !car.cena && !player.anchor);
      // dirigir só depois de sentar
      poe(car, 1.5, 0);
      car.entra();
      g.input.press('KeyW');
      passa(0.6);
      const parado = Math.abs(car.speed) < 1e-6;
      passa(4);
      g.input.release('KeyW');
      confere('só anda depois de sentar', parado && car.speed > 1, `${car.speed.toFixed(1)} m/s`);
    } else {
      for (const [qual, z, peca, ponta] of [['capo', 2.4, 7, [0.11, 0.535, 1.835]], ['tampa', -2.42, 8, [0.12, 0.46, -1.8]]]) {
        poe(car, 0.3, z + Math.sign(z) * 0.2);
        const alvo = car.position.clone().sub(player.root.position);
        player.facing = Math.atan2(alvo.x, alvo.z);
        g.ix.update(1 / 60, player.feet(), player.facing);
        const aviso = g.ix.current?.actions()[0]?.label;
        for (const abre of [true, false]) {
          g.ix.update(1 / 60, player.feet(), player.facing);
          g.ix.trigger(0);
          let mao = 0;
          const seg = passa(6, () => {
            const c = car.cena;
            if (!c) return false;
            // entre pegar e soltar, a mão acompanha a ponta da tampa
            if (!c.anda && c.t > 0.36 && c.t < 1.0) mao = Math.max(mao, Math.min(perto(palma(0), lugar(car, peca, [ponta[0], ponta[1], ponta[2]])), perto(palma(0), lugar(car, peca, [-ponta[0], ponta[1], ponta[2]]))));
            return true;
          });
          const q = car.tampas[qual].abre;
          confere(`${abre ? aviso : 'fecha de novo'}`, q === (abre ? 1 : 0) && !player.anchor && mao < 0.12 && player.fits(player.root.position.clone()), `${seg.toFixed(1)} s, mão a até ${(mao * 100).toFixed(1)} cm da ponta`);
        }
      }
      // andar com a tampa aberta: ela bate e fecha
      car.mexeTampa('capo', true);
      car.mexeTampa('tampa', true);
      passa(3);
      const abertas = car.tampas.capo.abre + car.tampas.tampa.abre;
      poe(car, 1.5, 0);
      car.enter();
      g.input.press('KeyW');
      passa(3);
      g.input.release('KeyW');
      confere('andando as tampas batem e fecham', abertas === 2 && car.tampas.capo.abre + car.tampas.tampa.abre === 0, `abertas antes: ${abertas}`);
      const m = car.feito;
      confere('interior só é desenhado com algo aberto', m.aberto.visible === false);
    }
    return out;
  }, parte);
  console.log(res.join('\n'));
  console.log('erros', erros);
  console.log(res.some((l) => l.startsWith('FALHA')) || erros.length ? 'TEM PROBLEMA' : 'tudo certo');
  await browser.close();
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
