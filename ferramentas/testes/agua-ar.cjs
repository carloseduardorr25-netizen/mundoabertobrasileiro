// Teste rápido dos barcos (perto do cais da lagoa) e do helicóptero: mãos e pés nos apoios, entra e
// sai com a animação, vai para a frente, freia, dá ré e dobra para os dois lados; o barco não passa
// pelo cais nem pela margem rasa e não deixa descer no meio da água; o helicóptero sobe, fica parado
// no ar, voa, pousa na rua, na laje e na ilha, não pousa na água e não deixa sair no ar.
// uso: node agua-ar.cjs [id,id,...]
const { chromium } = require('playwright');
(async () => {
  const ids = (process.argv[2] ?? 'pedalinho,barquinho,lancha,jetski,helicoptero').split(',');
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text().slice(0, 300)));
  await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 90000 });
  await p.click('#hud-overlay');
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    const V = g.player.position.constructor;
    const mao = { x: 0, y: 0, teclas: [] };
    const input = { move: () => ({ x: mao.x, y: mao.y }), isDown: (k) => mao.teclas.includes(k), wasPressed: () => false, justPressed: () => false };
    window.T = {
      V,
      passa(v, seg, x = 0, y = 0, teclas = [], cada) {
        Object.assign(mao, { x, y, teclas });
        for (let i = 0; i < seg * 60; i++) {
          v.step(1 / 60, input, 1);
          g.physics.step();
          v.syncVisual(1 / 60);
          g.player.syncVisual(1);
          if (cada?.(i) === false) break;
        }
      },
      // alcance das mãos e dos pés, reto e virado
      alcance(v, fora) {
        const longe = (osso, ponta, q) => osso.localToWorld(new V(...ponta)).distanceTo(v.group.localToWorld(new V(...q).add(v.spec.seat))) * 100;
        const { look } = g.player;
        let pior = 0;
        for (const vira of [0, 1, -1]) {
          v.steer = vira * v.spec.steer;
          v.syncVisual(0);
          for (let i = 0; i < 60; i++) g.player.poseVisual(g.player.anchor);
          g.scene.updateMatrixWorld(true);
          const a = v.feito.apoio(v.spec.seat);
          const d = [longe(look.elbowR, [0, -0.315, 0], a.maos[0]), longe(look.elbowL, [0, -0.315, 0], a.maos[1]), longe(look.footR, [0, -0.06, 0.09], a.pes[0]), longe(look.footL, [0, -0.06, 0.09], a.pes[1])];
          if (Math.max(...d) > 3) fora.push(`apoio longe (vira ${vira}): ${d.map((q) => q.toFixed(1))} cm`);
          pior = Math.max(pior, ...d);
        }
        v.steer = 0;
        return `${pior.toFixed(1)} cm`;
      },
      pe(x, y, z) {
        g.player.standUp();
        g.player.teleport(new V(x, y + 0.9, z));
        g.player.root.position.set(x, y, z);
      },
      // entra e sai com a animação, com o jogador já no lugar
      entraESai(v, fora, onde) {
        v.entra();
        if (!v.cena) fora.push(`sem animação de entrar (${onde})`);
        T.passa(v, 5.5);
        if (!v.driven || v.cena) return void fora.push(`não entrou (${onde})`);
        v.sai();
        if (!v.cena) fora.push(`sem animação de sair (${onde})`);
        T.passa(v, 4.6);
        if (v.driven) fora.push(`não saiu (${onde})`);
      },
    };
  });
  let ruim = 0;
  for (const id of ids) {
    const r = await p.evaluate(async (id) => {
      const g = window.__game;
      const { V, passa } = T;
      const v = g.garage.list.find((q) => q.id === id);
      const casa = [v.position, v.heading];
      const fora = [];
      const dados = {};
      const graus = (a) => Math.round((a * 180) / Math.PI);
      if (v.kind === 'barco') {
        g.city.prime(749, 505, 150);
        g.physics.step();
        const cais = -8.69;
        const agua = casa[0].y;
        dados.nivel = agua.toFixed(2);
        v.enter();
        dados.alcance = T.alcance(v, fora);
        v.leave();
        // do cais, no lugar em que ele espera
        const [px, pz] = { pedalinho: [742.3, 509.3], barquinho: [744.6, 510.8], lancha: [753.4, 510.8], jetski: [756.2, 509.3] }[id];
        T.pe(px, cais, pz);
        T.entraESai(v, fora, 'cais');
        if (Math.abs(g.player.root.position.y - cais) > 0.15) fora.push(`saiu fora do cais: y ${g.player.root.position.y.toFixed(2)}`);
        // meio da lagoa: anda, freia, ré, dobra
        const poe = () => { g.player.standUp(); v.place(new V(800, agua, 530), 0); v.enter(); passa(v, 0.2); };
        poe();
        v.sai();
        if (v.cena || !v.driven) fora.push('desceu no meio da água');
        passa(v, 9, 0, 1);
        dados.kmh = v.kmh().toFixed(0);
        dados.andou = `${(v.position.z - 530).toFixed(0)} m`;
        if (v.position.z - 530 < 6) fora.push('quase não andou');
        passa(v, 5, 0, 0, ['Space']);
        if (Math.abs(v.speed) > 0.35) fora.push(`não freou: ${v.speed.toFixed(2)}`);
        const z2 = v.position.z;
        passa(v, 4, 0, -1);
        dados.re = `${(z2 - v.position.z).toFixed(1)} m`;
        if (z2 - v.position.z < 1.2) fora.push('quase não deu ré');
        for (const [nome, x] of [['direita', 1], ['esquerda', -1]]) {
          poe();
          passa(v, 3, 0, 1);
          const h = v.heading;
          let maior = 0;
          passa(v, 2.5, x, 1, [], () => (maior = Math.max(maior, Math.abs(v.group.rotation.z))));
          const vira = Math.atan2(Math.sin(h - v.heading), Math.cos(h - v.heading));
          dados[nome] = `${graus(vira)}° (deita ${graus(maior)}°)`;
          if (vira * x < 0.35) fora.push(`quase não dobrou para a ${nome}`);
        }
        // contra o cais (de frente e girando encostado) e contra a margem norte
        v.place(new V(749.3, agua, 530), Math.PI);
        v.enter();
        passa(v, 12, 0, 1);
        const bico = v.position.z - v.spec.half[2];
        dados.cais = `bico em ${bico.toFixed(2)}`;
        if (bico < 511.2) fora.push(`entrou no cais: ${bico.toFixed(2)}`);
        passa(v, 4, 1, 1);
        passa(v, 4, -1, 1);
        let dentro = 0;
        while (dentro < 0.5 && v.bate(v.heading, 0, dentro)) dentro += 0.01;
        dados.encosta = `${Math.round(dentro * 100)} cm`;
        if (dentro > 0.08) fora.push('ficou preso no cais');
        passa(v, 4, 0.3, -1);
        if (v.position.z < 512) fora.push('não saiu do cais de ré');
        // bate correndo na margem: para antes do seco, e dali dá para descer
        v.place(new V(720, agua, 520), Math.PI);
        v.enter();
        passa(v, 26, 0, 1);
        const p = v.position;
        const fundo = agua - g.cityData.heightAt(p.x, p.z);
        dados.margem = `parou com ${fundo.toFixed(2)} m de fundo`;
        if (fundo < 0) fora.push('subiu no seco');
        v.sai();
        dados.desce = v.cena ? 'desce na margem' : 'não desce na margem';
        if (!v.cena) fora.push('não desceu na margem rasa');
        passa(v, 4.6);
        const pe = g.player.root.position;
        if (pe.y < agua - 0.92) fora.push(`desceu no fundo: ${(agua - pe.y).toFixed(2)} m`);
        T.entraESai(v, fora, 'margem');
        // solto sem ninguém: para sozinho
        poe();
        passa(v, 4, 0, 1);
        v.leave();
        passa(v, 25);
        if (Math.abs(v.speed) > 0.4) fora.push(`sem ninguém não para: ${v.speed.toFixed(2)}`);
      } else {
        g.city.prime(513, 190, 150);
        g.physics.step();
        const alto = (y) => v.position.y - y;
        const y0 = casa[0].y;
        dados.laje = y0.toFixed(2);
        v.enter();
        dados.alcance = T.alcance(v, fora);
        v.leave();
        for (const lado of v.lados) {
          const q = v.position.addScaledVector(v.left(), lado * 1.9).addScaledVector(v.forward(), 0.6);
          T.pe(q.x, y0, q.z);
          T.entraESai(v, fora, lado > 0 ? 'esquerda' : 'direita');
          v.place(...casa);
        }
        v.enter();
        // frio: não sobe na hora
        passa(v, 1, 0, 0, ['Space']);
        if (alto(y0) > 0.05) fora.push('subiu com a hélice fria');
        passa(v, 6, 0, 0, ['Space']);
        dados.sobe = `${alto(y0).toFixed(0)} m em 7 s`;
        if (alto(y0) < 10) fora.push('quase não subiu');
        if (v.acoesDirigindo('Sair').some((a) => a.label === 'Sair')) fora.push('deixa sair no ar');
        // parado no ar
        passa(v, 2);
        const h = v.position;
        passa(v, 4);
        if (v.position.distanceTo(h) > 0.3) fora.push(`não fica parado no ar: ${v.position.distanceTo(h).toFixed(2)} m`);
        passa(v, 3, 1);
        dados.gira = `${graus(casa[1] - v.heading)}° em 3 s`;
        if (casa[1] - v.heading < 0.8) fora.push('quase não girou');
        passa(v, 8, 0, 1);
        dados.kmh = v.kmh().toFixed(0);
        dados.bico = `${graus(v.group.rotation.x)}°`;
        if (v.kmh() < 60) fora.push('muito lento');
        passa(v, 5, 0, -1);
        if (v.speed > 0) fora.push('não anda para trás');
        // teto
        passa(v, 25, 0, 0, ['Space']);
        dados.teto = `${v.altura.toFixed(0)} m`;
        if (v.altura > 164) fora.push('passou do teto');
        // pousa: laje, rua, ilha
        for (const [nome, x, z, chao] of [['laje', 513, 192.5, y0], ['rua', 480, 158, null], ['ilha', 580, 624, null]]) {
          g.city.prime(x, z, 120);
          g.physics.step();
          const solo = chao ?? g.cityData.heightAt(x, z);
          v.leave();
          v.place(new V(x, solo + 25, z), 1, 1);
          v.enter();
          if (v.pousado) fora.push(`${nome}: devia estar no ar`);
          v.acoesDirigindo('Sair')[0].run();
          passa(v, 25, 0, 0, [], () => !v.pousado);
          if (!v.pousado) fora.push(`${nome}: não pousou (faltam ${alto(solo).toFixed(1)} m)`);
          else if (Math.abs(alto(solo)) > 0.35) fora.push(`${nome}: pousou a ${alto(solo).toFixed(2)} m do chão`);
          passa(v, 0.5);
          v.sai();
          passa(v, 4.6);
          if (v.driven) fora.push(`${nome}: não saiu`);
          else if (Math.abs(g.player.root.position.y - v.position.y) > 0.5) fora.push(`${nome}: saiu no ar`);
          if (nome === 'laje') {
            passa(v, 7);
            dados.para = v.forca.toFixed(2);
          }
        }
        // água: não pousa
        v.leave();
        const agua = g.cityData.waterLevelAt(800, 560);
        v.place(new V(800, agua + 15, 560), 1, 1);
        v.enter();
        passa(v, 12, 0, 0, ['FlyDown']);
        dados.agua = `${(v.position.y - agua).toFixed(1)} m acima da água`;
        if (v.pousado || v.position.y < agua + 0.9) fora.push('pousou na água');
        // bate no prédio do hospital: para antes, e a hélice não entra na parede
        v.leave();
        g.city.prime(486, 190, 120);
        g.physics.step();
        v.place(new V(470, 3, 240), Math.PI, 1);
        v.enter();
        passa(v, 9, 0, 1);
        dados.parede = `parou em z ${v.position.z.toFixed(1)}`;
        if (v.position.z < 209 + 4.4) fora.push('hélice entrou no prédio');
        // salvar e voltar no ar
        const salvo = v.maisUm();
        if (salvo[0] !== 1) fora.push('não guarda que está no ar');
        v.leave();
        g.player.standUp();
        v.place(new V(560, 40, 300), 0, 1);
        v.enter();
        // (sem ninguém: pousa sozinho)
        v.leave();
        passa(v, 20);
        if (!v.pousado) fora.push('sem ninguém não pousa');
      }
      v.leave();
      g.player.standUp();
      v.place(...casa);
      return { fora, dados };
    }, id);
    if (r.fora.length) ruim++;
    console.log(id.padEnd(12), Object.entries(r.dados).map(([k, q]) => `${k} ${q}`).join('  '), r.fora.length ? `<< ${r.fora.join('; ')}` : 'ok');
  }
  console.log('erros', JSON.stringify(erros), ruim ? `FALHOU: ${ruim}` : 'tudo certo');
  await b.close();
  process.exit(ruim || erros.length ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message); process.exit(1); });
