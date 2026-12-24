// Ônibus: segue um carro de cada linha por alguns minutos (para nos pontos certos? trava?) e depois faz a viagem
// de quem joga: esperar no ponto, subir pagando, puxar a cordinha, descer na calçada e pular a viagem.
// uso: node onibus.cjs [celular] [segundos por linha=150] [linhas|viagem]   (sem a parte: as duas)
const { chromium } = require('playwright');
(async () => {
  const args = process.argv.slice(2);
  const cel = args[0] === 'celular';
  if (cel) args.shift();
  const seg = Number(args[0] || 150);
  const parte = args[1] ?? 'tudo';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 }, isMobile: cel, hasTouch: cel })).newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message.slice(0, 200)));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(500);
  // o jogo passa a andar só quando o teste manda, sem desenhar
  await page.evaluate(async () => {
    const g = window.__game;
    let quadro, dono;
    window.requestAnimationFrame = (q) => {
      const k = q.toString().length;
      if (!dono && k > 200) dono = k;
      if (k === dono) quadro = q;
      else setTimeout(() => q(performance.now()), 0);
      return 0;
    };
    for (let i = 0; i < 300 && !quadro; i++) await new Promise((r) => setTimeout(r, 100));
    g.renderer.render = () => {};
    g.needs.update = () => {};
    let t = performance.now();
    window.anda = async (s, ate) => {
      for (let i = 0; i < s * 30; i++) {
        quadro((t += 33.3));
        if (i % 30 === 0) await new Promise((r) => setTimeout(r, 0));
        if (ate?.()) return true;
      }
      return !ate;
    };
  });
  let ruim = 0;
  const diz = (nome, ok, x) => { console.log(nome, ok ? 'ok' : 'FALHOU', JSON.stringify(x)); if (!ok) ruim++; };
  for (let k = 0; k < (parte === 'viagem' ? 0 : 5); k++) {
    const r = await page.evaluate(async ([k, seg]) => {
      const g = window.__game, o = g.onibus, t = g.traffic, cam = t.camera;
      const rota = o.rotas[k];
      const bus = o.frota.find((b) => b.rota === rota);
      const poe = () => {
        const p = bus.carro?.group.position;
        const [x, z] = p ? [p.x, p.z] : o.ponto(bus);
        cam.position.set(x, g.cityData.heightAt(x, z) + 5, z);
        cam.updateMatrixWorld();
      };
      g.player.teleport(g.player.position.clone().set(0, 400, 0));
      bus.some();
      // começa um pouco antes de um ponto qualquer (no fim da linha há mais de 1 km sem ponto)
      const inicio = rota.paradas[Math.floor(Math.random() * rota.paradas.length)];
      bus.d = (inicio.d - 60 + rota.total) % rota.total;
      poe();
      t.povoa();
      // (com um carro bem ali ele não cabe: tenta um pouco antes, como o jogo faz)
      for (let n = 0; n < 12 && !bus.carro; n++) { bus.d = (inicio.d - 60 - n * 9 + rota.total) % rota.total; poe(); bus.naRua(); const [x, z] = o.ponto(bus); o.abreEspaco(x, z, 16); bus.aparece(); }
      const R = { linha: rota.linha.codigo, metros: 0, paradas: 0, longe: 0, travou: 0, sumiu: 0 };
      let [ant, fase, parado] = [null, 'anda', 0];
      for (let i = 0; i < seg * 30; i++) {
        poe();
        t.update(1 / 30);
        const c = bus.carro;
        if (!c) { R.sumiu++; ant = null; continue; }
        const q = c.group.position;
        if (ant) R.metros += Math.hypot(q.x - ant[0], q.z - ant[1]);
        ant = [q.x, q.z];
        if (bus.fase !== fase && (fase = bus.fase) === 'abre') {
          R.paradas++;
          const porta = c.group.localToWorld(q.clone().set(-1.25, 0, 4.25));
          const p = bus.proxima.ponto;
          R.longe = Math.max(R.longe, +Math.hypot(porta.x - p.x, porta.z - p.z).toFixed(2));
        }
        parado = c.v < 0.2 && bus.fase === 'anda' ? parado + 1 / 30 : 0;
        R.travou = Math.max(R.travou, Math.round(parado));
      }
      R.metros = Math.round(R.metros);
      return R;
    }, [k, seg]);
    diz('linha', r.paradas > 0 && r.longe < 2.5 && r.travou < 60 && r.metros > seg * 2 && r.sumiu < 60, r);
  }
  // carro estacionado na frente e outro parado colado atrás: o ônibus tem de trocar de faixa e passar
  const f = parte === 'viagem' ? null : await page.evaluate(async () => {
    const g = window.__game, o = g.onibus, t = g.traffic, cam = t.camera;
    const bus = o.frota.find((b) => b.rota === o.rotas[0]);
    for (const b of o.frota) b.some();
    for (const c of [...t.cars]) t.tira(c);
    const p = bus.rota.paradas.find((q) => q.ponto.nome === 'Bodega do Seu Zé' && q.ponto.z > 0);
    cam.position.set(p.ponto.x, 5, p.ponto.z);
    cam.updateMatrixWorld();
    t.juntaCorpos();
    // (o ponto fica em x = 24 e o estacionado, em x = 67)
    bus.d = p.d + 3;
    bus.naRua();
    bus.aparece();
    const c = bus.carro;
    if (!c) return {};
    c.v = 0;
    const q = c.peca(c.d).q;
    const atras = t.cria('unico', '#ffffff', q, c.d - c.tras - 2.6, null);
    if (atras) atras.v = 0;
    const de = c.group.position.clone();
    let s = 0;
    for (; s < 60 && c.group.position.x - de.x < 55; s += 1 / 30) {
      // devagar, com o de trás colado, como numa fila
      c.v = Math.min(c.v, 4);
      t.update(1 / 30);
    }
    return { atras: !!atras, andou: Math.round(c.group.position.x - de.x), segundos: Math.round(s) };
  });
  if (f) diz('estacionado', f.atras && f.andou > 50, f);
  // a viagem de quem joga
  const v = parte === 'linhas' ? null : await page.evaluate(async () => {
    const g = window.__game, o = g.onibus, R = {};
    const p = g.traffic.rede.pontos.find((q) => q.nome === 'Bodega do Seu Zé' && q.linhas.includes('101'));
    const y = (x, z) => g.cityData.heightAt(x, z);
    g.city.prime(p.x, p.z);
    g.physics.step();
    const lugar = g.ix.list.find((i) => i.name === `Ponto · ${p.nome}` && Math.hypot(i.pos.x - p.x, i.pos.z - p.z) < 3).pos;
    g.player.teleport(g.player.position.clone().set(lugar.x, y(lugar.x, lugar.z) + 1.2, lugar.z));
    await anda(1);
    R.ponto = [g.ix.current?.name, g.ix.current?.actions().map((a) => a.label)];
    const bolso = g.wallet.cents;
    g.ix.current?.actions()[0].run();
    R.painel = g.escolha.isOpen;
    document.querySelector('.escolha .row button').click();
    await new Promise((r) => setTimeout(r, 2200));
    R.vem = [!!o.frota.find((b) => b.carro && b.carro.dist < 110), g.escolha.isOpen, document.getElementById('hud-toast')?.innerText];
    R.chegou = await anda(60, () => /Subir/.test(g.ix.current?.actions()[0]?.label ?? ''));
    g.ix.trigger(0);
    R.subiu = !!o.carona;
    R.pagou = bolso - g.wallet.cents;
    R.sentou = await anda(14, () => !g.player.emCena && o.carona);
    R.saiu = await anda(20, () => o.carona?.fase === 'anda' && o.kmh > 3);
    g.ix.trigger(0);
    R.desceu = await anda(240, () => !o.carona);
    await anda(1);
    const f = g.player.feet();
    const via = g.cityData.viaAt(f.x, f.z, 12);
    R.naCalcada = !!via && via.d > via.via.pista / 2 - 0.2;
    R.altura = +(f.y - y(f.x, f.z)).toFixed(2);
    R.livre = !g.player.anchor && !g.ix.locked;
    // sobe de novo no mesmo ônibus e pula para a quarta parada da lista
    const b = o.noPonto;
    if (b) o.sobe(b);
    await anda(14, () => !g.player.emCena);
    const h = g.clock.minutes;
    g.ix.current?.actions()[1]?.run();
    const alvo = document.querySelectorAll('.escolha .row .name')[3]?.firstChild.nextSibling.textContent;
    document.querySelectorAll('.escolha .row button')[3]?.click();
    await new Promise((r) => setTimeout(r, 2200));
    await anda(1);
    const q = g.player.feet();
    const perto = g.traffic.rede.pontos.filter((s) => s.nome === alvo).map((s) => Math.hypot(s.x - q.x, s.z - q.z));
    R.pulou = [alvo, Math.round(Math.min(...perto)), Math.round(g.clock.minutes - h), o.noPonto?.fase];
    R.livre2 = !g.player.anchor && !g.ix.locked;
    return R;
  });
  if (v) diz('viagem', v.painel && v.chegou && v.subiu && v.pagou === 150 && v.sentou && v.saiu && v.desceu && v.naCalcada && Math.abs(v.altura) < 0.5 && v.livre && v.pulou[1] < 16 && v.livre2, v);
  console.log('erros', erros);
  console.log(ruim || erros.length ? 'FALHOU' : 'tudo certo');
  await browser.close();
  process.exit(ruim || erros.length ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 900)); process.exit(1); });
