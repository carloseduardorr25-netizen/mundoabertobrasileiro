// Serviços da cidade: entra em cada um, confere o chão, as coisas de usar e o espaço para andar, e sai para a calçada.
// Depois (parte "caminho") a ida a pé de cada porta até a rua, e (parte "rua") a feira, o racha, o posto, o terminal,
// o horário de fechar e os moradores.
// uso: node servicos.cjs 1/6 (até 6/6, um de cada vez: dois juntos se atrapalham; uns 50 s cada) | node servicos.cjs caminho | node servicos.cjs rua
const { chromium } = require('playwright');
(async () => {
  const qual = process.argv[2] || '1/1';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message.slice(0, 200)));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(500);
  // o jogo passa a andar só quando o teste manda, sem desenhar; a tela escura não espera
  await page.evaluate(async () => {
    const g = window.__game;
    let quadro, dono;
    window.requestAnimationFrame = (q) => {
      const k = q.toString().includes('quadro');
      if (k) dono = k;
      if (k === dono) quadro = q;
      else setTimeout(() => q(performance.now()), 0);
      return 0;
    };
    for (let i = 0; i < 300 && !quadro; i++) await new Promise((r) => setTimeout(r, 100));
    g.renderer.render = () => {};
    g.needs.update = () => {};
    // (o jogo só deixa entrar ou sair de novo uns 2 s depois: o relógio do navegador adianta junto)
    const agora = performance.now.bind(performance);
    let extra = 0;
    performance.now = () => agora() + extra;
    g.hud.fade = (texto, depois) => { depois(); extra += 2500; };
    const I = g.servicos.interiores;
    for (const k of ['entra', 'sai']) {
      const faz = I[k].bind(I);
      I[k] = (...a) => { extra += 2500; faz(...a); extra += 2500; };
    }
    let t = performance.now();
    window.anda = async (n, cada) => {
      for (let i = 0; i < n; i++) {
        quadro((t += 33.3));
        cada?.(i);
        if (i % 30 === 29) await new Promise((r) => setTimeout(r, 0));
      }
    };
    window.vai = (x, z) => { const p = g.player.position.clone(); p.set(x, g.cityData.pisoEm(x, z) + 1, z); g.player.standUp(); g.player.teleport(p); };
    window.tecla = (cod, sim) => window.dispatchEvent(new KeyboardEvent(sim ? 'keydown' : 'keyup', { code: cod, key: cod }));
  });
  let ruim = 0;
  const diz = (nome, ok, x = '') => { if (!ok) ruim++; console.log(ok ? 'OK    ' : 'FALHA ', nome, typeof x === 'string' ? x : JSON.stringify(x)); };

  if (qual.includes('/')) {
    // (só importa o interior e a calçada: os carros e os moradores ficam parados, e a cidade se monta mais devagar)
    await page.evaluate(() => { const g = window.__game; g.traffic.update = g.onibus.update = g.moradores.update = () => {}; const u = g.city.update.bind(g.city); let n = 0; g.city.update = (...a) => { if (n++ % 15 === 0) u(...a); }; });
    const [parte, partes] = qual.split('/').map(Number);
    const ids = await page.evaluate(() => window.__game.servicos.lista.filter((s) => s.id > 8 && s.dados && window.__game.servicos.fotos.includes(s.tipo)).sort((a, b) => Math.floor(a.x / 250) - Math.floor(b.x / 250) || a.z - b.z).map((s) => s.id));
    // (os vizinhos juntos: assim a cidade não se remonta a cada visita)
    const meus = ids.slice(Math.round(((parte - 1) * ids.length) / partes), Math.round((parte * ids.length) / partes));
    let portas = 0;
    const tipos = new Set();
    for (const id of meus) {
      const antes = Date.now();
      const r = await page.evaluate(async (id) => {
        const g = window.__game, P = g.servicos.interiores;
        const s = g.servicos.lista.find((q) => q.id === id);
        const falhas = [];
        if (!s.portas.length) return { nome: s.nome, tipo: s.tipo, portas: 0, falhas: [`sem porta (${s.x.toFixed(0)}, ${s.z.toFixed(0)})`] };
        // de dia numa terça; se nessa hora está fechado (casa de shows), procura uma hora aberta
        let achou = false;
        for (let k = 0; k < 7 * 24 && !achou; k++) {
          g.clock.minutes = 1440 + 10 * 60 + k * 60;
          // (na balada o segurança revista antes: entra como quem já pagou)
          const b = g.noite?.balada;
          if (b && b.servico === s) b.liberou = b.noite;
          P.entra(s, s.portas[0]);
          achou = !!P.dentro;
        }
        if (!achou) return { nome: s.nome, tipo: s.tipo, portas: 0, falhas: ['nunca abre'] };
        P.volta();
        for (const [k, porta] of s.portas.entries()) {
          g.city.prime(porta.x, porta.z);
          await anda(1);
          P.entra(s, porta);
          await anda(12);
          const d = P.dentro;
          if (!d) { falhas.push(`porta ${k}: não entrou`); continue; }
          const pe = g.player.position.clone();
          if (Math.abs(g.player.feet().y - d.origem.y) > 0.12) falhas.push(`porta ${k}: pés a ${(g.player.feet().y - d.origem.y).toFixed(2)} m do piso`);
          // anda para dentro (reto ou desviando da prateleira que fica no meio)
          let foi = 0;
          for (const yaw of [0, 0.8, -0.8]) {
            g.player.teleport(pe.clone());
            g.cam.yaw = yaw;
            tecla('KeyW', true);
            await anda(18);
            tecla('KeyW', false);
            foi = Math.max(foi, Math.hypot(g.player.position.x - pe.x, g.player.position.z - pe.z));
            if (foi > 0.9) break;
          }
          if (foi < 0.9) falhas.push(`porta ${k}: só andou ${foi.toFixed(2)} m`);
          const q = g.player.position;
          if (Math.abs(q.x - d.origem.x) > d.o.W / 2 || q.z < d.origem.z - d.o.D) falhas.push(`porta ${k}: atravessou a parede`);
          // tudo que dá para usar responde
          let usa = 0;
          for (const i of d.cena.itens) for (const a of i.actions()) if (a.label) usa++;
          if (usa < 3) falhas.push(`porta ${k}: só ${usa} coisas para usar`);
          P.sai();
          await anda(12);
          if (P.dentro) falhas.push(`porta ${k}: não saiu`);
          const f = g.player.feet();
          const longe = Math.hypot(f.x - porta.x, f.z - porta.z);
          if (longe > 2.5) falhas.push(`porta ${k}: saiu a ${longe.toFixed(1)} m da porta`);
          // (na ladeira a porta tem escada, e quem sai pode já estar uns degraus abaixo)
          if (f.y < g.cityData.heightAt(f.x, f.z) - 0.15 || f.y > porta.y + 0.5) falhas.push(`porta ${k}: saiu ${(f.y - porta.y).toFixed(2)} m fora da altura`);
          // e anda para longe da porta
          const a = g.player.position.clone();
          const olha = Math.atan2(Math.cos(porta.ang), Math.sin(porta.ang));
          let melhor = 0;
          for (const lado of [0, 0.9, -0.9]) {
            g.player.teleport(a.clone());
            g.cam.yaw = olha + Math.PI + lado;
            tecla('KeyW', true);
            await anda(20);
            tecla('KeyW', false);
            melhor = Math.max(melhor, Math.hypot(g.player.position.x - a.x, g.player.position.z - a.z));
            if (melhor > 1) break;
          }
          if (melhor < 1) falhas.push(`porta ${k}: preso na calçada (${melhor.toFixed(2)} m)`);
        }
        return { nome: s.nome, tipo: s.tipo, portas: s.portas.length, falhas };
      }, id);
      portas += r.portas;
      tipos.add(r.tipo);
      if (r.falhas.length) diz(`${id} ${r.nome}`, false, r.falhas);
      if (process.env.TEMPO) console.log(id, r.nome, r.portas, 'portas', ((Date.now() - antes) / 1000).toFixed(1), 's');
    }
    console.log(`${meus.length} serviços, ${portas} portas, ${tipos.size} tipos; com problema: ${ruim}`);
  } else if (qual === 'caminho') {
    diz('da porta de cada serviço há um caminho a pé até a rua', ...(await page.evaluate(async () => {
      const g = window.__game, F = g.physics, D = g.cityData, R = [];
      const bola = new F.R.Capsule(0.45, 0.24);
      let quantos = 0;
      for (const s of g.servicos.lista) {
        if (s.id < 9 || !s.portas.length) continue;
        quantos++;
        const p = s.portas[0];
        g.city.prime(p.x, p.z);
        F.step();
        const passo = 0.35, visto = new Set(['0,0']), fila = [[0, 0, p.y]];
        const [ox, oz] = [p.x + Math.cos(p.ang) * 0.75, p.z + Math.sin(p.ang) * 0.75];
        let ok = false, n = 0;
        while (fila.length && n++ < 60000) {
          const [i, j, y] = fila.shift();
          const [x, z] = [ox + i * passo, oz + j * passo];
          const v = D.viaAt(x, z, 0);
          if (v && Math.hypot(i, j) > 2) { ok = true; break; }
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const k = `${i + a},${j + b}`;
            if (visto.has(k)) continue;
            const [x2, z2] = [x + a * passo, z + b * passo];
            // o chão ali: raio de cima do nível de agora
            const h = F.world.castRay(new F.R.Ray({ x: x2, y: y + 1.1, z: z2 }, { x: 0, y: -1, z: 0 }), 4, true, F.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, g.player.collider);
            if (!h) continue;
            const y2 = y + 1.1 - h.timeOfImpact;
            if (y2 > y + 0.42) continue;
            const t = F.world.intersectionWithShape({ x: x2, y: y2 + 1.08, z: z2 }, { x: 0, y: 0, z: 0, w: 1 }, bola, F.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, g.player.collider);
            if (t) continue;
            visto.add(k);
            fila.push([i + a, j + b, y2]);
          }
        }
        if (!ok) R.push(`${s.id} ${s.nome}`);
        if (quantos % 10 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      return [!R.length, `${quantos} serviços ${R.join(', ')}`];
    })));
  } else {
    for (const [nome, fn] of [
      ['fecha com gente dentro', async () => {
        const g = window.__game, P = g.servicos.interiores;
        const s = g.servicos.lista.find((q) => q.id === 17);
        g.clock.minutes = 2 * 1440 + 10 * 60;
        P.entra(s, s.portas[0]);
        await anda(30);
        const dentro = !!P.dentro;
        g.clock.minutes = 2 * 1440 + 23.5 * 60;
        await anda(320);
        const f = g.player.feet();
        const tenta = () => { P.entra(s, s.portas[0]); return !P.dentro; };
        return [dentro && !P.dentro && Math.hypot(f.x - s.portas[0].x, f.z - s.portas[0].z) < 2.5 && tenta(), ''];
      }],
      ['feira só no sábado', async () => {
        const g = window.__game;
        const s = g.servicos.lista.find((q) => q.tipo === 'feira');
        const conta = async (dia, h) => {
          g.clock.minutes = dia * 1440 + h * 60;
          vai(s.x + 14, s.z + 14);
          await anda(20);
          let n = 0;
          const F = g.physics;
          for (let a = -12; a <= 12; a += 1.5) for (let b = -12; b <= 12; b += 1.5) {
            const y = g.cityData.heightAt(s.x + a, s.z + b) + 0.6;
            F.world.intersectionsWithPoint({ x: s.x + a, y, z: s.z + b }, () => (n++, true));
          }
          return n;
        };
        const [sex, sab, tarde] = [await conta(4, 9), await conta(5, 9), await conta(5, 15)];
        return [sab > sex + 3 && Math.abs(tarde - sex) <= 2, { sexta: sex, sabado: sab, tarde }];
      }],
      ['racha: bola anda, sai gol, ninguém foge do campo', async () => {
        const g = window.__game, r = g.moradores.racha;
        g.clock.minutes = 2 * 1440 + 17 * 60;
        const vel = g.clock.speed;
        g.clock.speed = 0;
        const s = g.servicos.lista.find((q) => q.id === 9);
        vai(s.x, s.z + 12);
        await anda(10);
        const c = r.campo;
        if (!c) return [false, 'sem jogo'];
        let [gols, fora, andou, ant] = [0, 0, 0, null];
        const cam = g.player.position.clone();
        for (let i = 0; i < 30 * 240; i++) {
          const antes = r.placar[0] + r.placar[1];
          r.update(1 / 30, cam, 1e6, 1e6, true, 100);
          gols += Math.max(0, r.placar[0] + r.placar[1] - antes);
          for (const j of r.times) if (Math.abs(j.x) > c.comprido / 2 + 1.5 || Math.abs(j.z) > c.largo / 2 + 1.5 || !Number.isFinite(j.x)) fora++;
          if (ant) andou += Math.hypot(r.b.x - ant[0], r.b.z - ant[1]);
          ant = [r.b.x, r.b.z];
        }
        g.clock.speed = vel;
        return [gols >= 1 && gols < 40 && fora === 0 && andou > 200, { gols, fora, bola: Math.round(andou), pessoas: r.times.length }];
      }],
      ['posto e terminal atendem', async () => {
        const g = window.__game;
        const R = {};
        for (const tipo of ['posto', 'terminal', 'praca', 'mirante', 'cemiterio', 'quadra']) {
          const s = g.servicos.lista.find((q) => q.tipo === tipo);
          g.clock.minutes = 2 * 1440 + 16.5 * 60;
          const perto = g.ix.list.filter((i) => Math.hypot(i.pos.x - s.x, i.pos.z - s.z) < 45);
          R[tipo] = perto.filter((i) => i.actions().length).length;
        }
        return [Object.values(R).every((n) => n > 0), R];
      }],
      ['moradores fora do asfalto e sem parar no mesmo lugar', async () => {
        const g = window.__game, M = g.moradores;
        const R = { gente: 0, rua: 0, dentro: 0, andou: 0 };
        for (const [x, z] of [[884, 33], [-114, -160], [579, -60], [1500, 200]]) {
          g.clock.minutes = 2 * 1440 + 10 * 60;
          vai(x, z);
          await anda(20);
          const a = new Map(M.lista.map((p) => [p, [p.x, p.z]]));
          for (let k = 0; k < 10; k++) {
            await anda(24);
            for (const p of M.lista) {
              R.gente++;
              if (p.modo === 'conversa' && g.cityData.onCarriageway(p.x, p.z)) R.rua++;
              const y = p.y - g.cityData.pisoEm(p.x, p.z);
              if (Math.abs(y) > 0.35) R.dentro++;
            }
          }
          for (const [p, q] of a) if (M.lista.includes(p)) R.andou = Math.max(R.andou, Math.hypot(p.x - q[0], p.z - q[1]));
        }
        return [R.gente > 100 && R.rua === 0 && R.dentro < R.gente * 0.03 && R.andou > 4, R];
      }],
    ]) {
      const [ok, x] = await page.evaluate(fn);
      diz(nome, ok, x);
    }
  }
  console.log('erros', erros);
  console.log(ruim || erros.length ? `${ruim} com problema` : 'tudo certo');
  await browser.close();
  process.exitCode = ruim || erros.length ? 1 : 0;
})();
