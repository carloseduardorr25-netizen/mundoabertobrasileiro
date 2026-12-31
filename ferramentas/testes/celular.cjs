// O celular de 2004: comprar, crédito, agenda, ligação, mensagens, bateria e o joguinho do calango.
// uso: node celular.cjs [compra | ligacao | bateria | calango | recados]   (sem nada, tudo)
// FOTOS=pasta guarda fotos; CELULAR=1 usa a tela do celular deitado; ESCALA=2 para fotos nítidas
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  if (typeof mais === 'object') mais = JSON.stringify(mais);
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const so = process.argv[2]?.split(',');
const { FOTOS, CELULAR, ESCALA } = process.env;
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: CELULAR ? { width: 809, height: 317 } : { width: 960, height: 540 }, deviceScaleFactor: +(ESCALA ?? 1), isMobile: !!CELULAR, hasTouch: !!CELULAR })).newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message + (e.stack || '').split('\n').slice(1, 4).join('|')));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  // um controle e um motor de vibrar de mentira
  await page.addInitScript(() => {
    window.PAD = null;
    // (o mouse preso, no navegador sem tela, pausa o jogo sozinho)
    Element.prototype.requestPointerLock = () => undefined;
    window.TREMEU = [];
    navigator.getGamepads = () => [window.PAD];
    navigator.vibrate = (ms) => (window.TREMEU.push(ms), true);
  });
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const g = window.__game;
    let f = null;
    let t = performance.now();
    window.requestAnimationFrame = (q) => ((f = q), 0);
    g.needs.update = () => undefined;
    const V = g.player.position.constructor;
    const desenha = g.renderer.render.bind(g.renderer);
    const T = (window.T = {
      g, V,
      pronto: () => !!f,
      /** O relógio de mentira alcança o de verdade (a pausa espera um pouco antes de aceitar o botão). */
      alcanca() { t = Math.max(t, performance.now() + 500); T.quadros(1); },
      quadros(n, dt = 33) {
        g.renderer.render = () => undefined;
        for (let i = 0; i < n; i++) f((t += dt));
        g.renderer.render = desenha;
      },
      /** Um quadro desenhado; com `de` e `para`, visto dali. */
      quadro(de, para, fov = 45) {
        if (de) g.renderer.render = (s, c) => {
          if (c.isPerspectiveCamera && c.fov) (c.position.set(...de), c.lookAt(...para), (c.fov = fov), c.updateProjectionMatrix(), c.updateMatrixWorld());
          g.player.root.visible = true;
          desenha(s, c);
        };
        f((t += 1));
        if (de) f((t += 1));
        g.renderer.render = desenha;
        return { calls: g.renderer.info.render.calls, tri: g.renderer.info.render.triangles };
      },
      ate(ok, s = 60) { let k = 0; for (; k < s * 30 && !ok(); k++) T.quadros(1); return k / 30; },
      poe(x, y, z, olha) { g.player.standUp(); g.player.teleport(new V(x, y + 0.95, z)); g.city.prime(x, z); if (olha !== undefined) g.player.facing = olha; T.quadros(12); if (olha !== undefined) g.player.facing = olha; },
      /** As opções do objeto mais perto com esse nome. */
      de: (nome) => {
        const pe = g.player.feet();
        const it = g.ix.list.concat(g.servicos.interiores.dentro?.cena.itens ?? []).filter((i) => i.name === nome).sort((a, b) => a.pos.distanceTo(pe) - b.pos.distanceTo(pe))[0];
        return it?.actions() ?? [];
      },
      acao(nome, texto) { const a = T.de(nome).find((q) => q.label.includes(texto)); a?.run(); return a?.label ?? ''; },
      aviso: () => document.getElementById('hud-toast').textContent,
      dia(d, h = 9) { g.clock.minutes = (d * 24 + h) * 60; T.quadros(3); },
      /** Aperta botões do controle por uns quadros. */
      pad(botoes = [], eixos = [0, 0, 0, 0], quadros = 2) {
        window.PAD = { index: 0, connected: true, axes: eixos, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: botoes.includes(i), value: botoes.includes(i) ? 1 : 0 })), vibrationActuator: { playEffect: (_t, o) => (window.TREMEU.push(o), Promise.resolve()) } };
        T.quadros(quadros);
        window.PAD = { ...window.PAD, axes: [0, 0, 0, 0], buttons: window.PAD.buttons.map(() => ({ pressed: false, value: 0 })) };
        T.quadros(2);
      },
    });
  });
  await page.waitForFunction(() => T.pronto());
  const E = (f, a) => page.evaluate(f, a);
  let nf = 0;
  const foto = async (nome, de, para, fov) => {
    if (!FOTOS) return;
    const r = await E(([d, p, f]) => T.quadro(d, p, f), [de, para, fov]);
    await E((s) => (document.body.style.setProperty('--x', ''), document.querySelectorAll('.panel').forEach((p) => (p.style.visibility = s ? 'hidden' : ''))), !!de);
    await page.waitForTimeout(150);
    await page.screenshot({ timeout: 90000, path: `${FOTOS}/${String(++nf).padStart(2, '0')}-${nome}.png` });
    console.log(`       foto ${nome}: ${r.calls} desenhos, ${Math.round(r.tri / 1000)} mil triângulos`);
  };
  const F = 0.47;
  // o celular: aperta teclas e lê a tela
  await E(() => {
    T.tel = {
      le: () => T.g.aparelho.lendo,
      tecla(...t) { for (const q of t) T.g.aparelho.tecla(q); T.g.aparelho.update(0.02); return T.g.aparelho.lendo; },
      espera(s) { for (let i = 0; i < s * 20; i++) T.g.aparelho.update(0.05); return T.g.aparelho.lendo; },
      /** Anda na lista até o item com esse texto e confirma. */
      vai(texto) { const l = T.g.aparelho.lendo; const k = l.itens.findIndex((q) => q.includes(texto)); if (k < 0) return null; for (let i = l.i; i < k; i++) T.g.aparelho.tecla('baixo'); for (let i = l.i; i > k; i--) T.g.aparelho.tecla('cima'); return T.tel.tecla('ok'); },
      abre() { if (!T.g.aparelho.isOpen) T.g.aparelho.abre(); while (T.g.aparelho.lendo.titulo) T.tel.tecla('desliga'); return T.g.aparelho.lendo; },
      fecha() { T.g.aparelho.close(); T.quadros(2); },
    };
  });
  const compra = () => E(() => { T.g.wallet.addItem('celular'); T.g.celular.viuAjuda = true; T.quadros(3); T.tel.fecha(); });
  const PARTES = {
    async compra() {
      await E(() => { T.poe(-8.6, 0.47, 18, 0); T.dia(1, 10); });
      confere('sem celular não tem mensagem nem botão', await E(() => !T.g.celular.tem && !T.g.celular.mensagens.length && !(document.querySelector('.tbtn-cel') && !document.querySelector('.tbtn-cel').classList.contains('hidden'))));
      const loja = await E(() => {
        const s = T.g.servicos.lista.find((q) => q.tipo === 'eletronicos');
        return { id: s.id, nome: s.nome, produtos: s.dados.produtos.map((q) => q[0]) };
      });
      confere('a loja de eletrônicos vende o celular e crédito', ['celular', 'credito5', 'credito10', 'credito20'].every((q) => loja.produtos.includes(q)), loja);
      const c = await E(() => { const g = T.g; const antes = g.wallet.cents; g.wallet.cents = 20000; g.wallet.addItem('credito5'); const guardado = g.wallet.count('credito5'); g.wallet.addItem('celular'); T.quadros(3); return { antes, guardado, sobrou: g.wallet.count('credito5'), credito: g.celular.credito, carga: g.celular.carga, abriu: g.aparelho.isOpen, tela: g.aparelho.lendo?.titulo, oi: g.celular.mensagens.length }; });
      confere('crédito comprado antes entra quando compra o celular, com R$ 2 de brinde', c.guardado === 1 && c.sobrou === 0 && c.credito === 700, c);
      confere('abre sozinho com a explicação', c.abriu && /Ajuda 1/.test(c.tela), c);
      await foto('ajuda');
      const f = await E(() => { for (let i = 0; i < 5; i++) T.tel.tecla('ok'); T.g.clock.minutes += 1; T.quadros(2); return { t: T.tel.le(), viu: T.g.celular.viuAjuda, msg: T.g.celular.mensagens.map((m) => m.nome) }; });
      confere('a explicação passa e cai no descanso; a operadora manda as boas-vindas', f.viu && f.t.titulo === '' && f.msg.includes('Alô Verde'), f);
      await foto('descanso');
      await E(() => T.tel.tecla('ok'));
      await foto('menu');
      await E(() => { T.tel.vai('Mensagens'); T.tel.tecla('ok'); });
      confere('lê a mensagem e ela deixa de ser nova', await E(() => T.g.celular.novas === 0 && /Bem-vindo/.test(T.tel.le().texto)));
      await foto('mensagem');
      const d = await E(() => { T.tel.fecha(); return { painel: T.g.aparelho.isOpen, tiraMao: T.g.naMao.visivel }; });
      confere('fecha e guarda', !d.painel, d);
    },
    async ligacao() {
      await compra();
      await E(() => { T.poe(10, 0.1, 4, 0); T.dia(1, 15); T.tel.abre(); T.tel.tecla('volta'); });
      const l = await E(() => T.tel.le());
      confere('a agenda abre pelo botão da direita', l.titulo === 'Agenda' && l.itens.includes('Mãe'), l);
      await foto('agenda');
      const c0 = await E(() => T.g.celular.credito);
      await E(() => { T.tel.vai('Mãe'); T.quadros(20); });
      await foto('chamando');
      const r = await E(() => { const f = T.g.aparelho.falando; const t = T.tel.espera(2); return { f, t, credito: T.g.celular.credito }; });
      confere('liga, gasta R$ 0,80 e a mãe atende', r.f && r.t.titulo === 'Mãe' && c0 - r.credito === 80, r);
      await E(() => T.quadros(15));
      await foto('no-ouvido', ...(await E(() => { const p = T.g.player.feet(); const f = T.g.player.facing; return [[p.x + Math.sin(f - 0.5) * 1.2, p.y + 1.65, p.z + Math.cos(f - 0.5) * 1.2], [p.x, p.y + 1.42, p.z], 34]; })));
      const p = await E(() => { T.tel.tecla('ok'); const a = T.tel.le(); T.tel.tecla('ok'); const b = T.tel.le(); T.tel.tecla('ok'); return { a, b, c: T.tel.le(), falando: T.g.aparelho.falando }; });
      confere('dá para escolher o que dizer, ouvir a resposta e desligar', p.a.itens?.length === 3 && !!p.b.texto && p.c.titulo === 'Agenda' && !p.falando, p);
      await E(() => T.quadros(25));
      await foto('olhando-a-tela', ...(await E(() => { const p = T.g.player.feet(); const f = T.g.player.facing; return [[p.x + Math.sin(f + 0.6) * 1.6, p.y + 1.55, p.z + Math.cos(f + 0.6) * 1.6], [p.x, p.y + 1.28, p.z], 36]; })));
      const s = await E(() => { T.g.celular.credito = 50; T.tel.tecla('ok'); return T.tel.le(); });
      confere('sem crédito não liga', s.titulo === 'Sem crédito', s);
      const e = await E(() => { T.tel.fecha(); T.quadros(20); const { celular } = T.g; let perdeu = false; const ok = celular.tocaPara({ de: 'mae', nome: 'Mãe', ligacao: { falas: ['Oi, filho!'] }, perdeu: () => (perdeu = true) }); T.quadros(5); return { ok, barra: !document.querySelector('.cel-ligando').hidden, mao: T.g.naMao.visivel }; });
      confere('alguém liga: aparece no alto da tela', e.ok && e.barra && !e.mao, e);
      await foto('ligando');
      const a = await E(() => { document.querySelector('.cel-ligando .sim').click(); T.quadros(2); const t = T.tel.le(); T.tel.tecla('ok'); const q = T.tel.le(); T.tel.tecla('ok'); T.tel.fecha(); return { t, q, credito: T.g.celular.credito }; });
      confere('atende de graça', a.q.texto === 'Oi, filho!' && a.credito === 50, a);
      confere('quem não atende perde a chamada', await E(() => { let p = 0; T.g.celular.tocaPara({ de: 'x', nome: 'Joca', ligacao: { falas: ['Oi'] }, perdeu: () => p++ }); T.quadros(15 * 31); return p === 1 && !T.g.celular.chamada && document.querySelector('.cel-ligando').hidden; }));
    },
    async bateria() {
      await compra();
      const r = await E(() => { const { celular: c, clock } = T.g; c.carga = 60; T.quadros(2); const m = clock.minutes; for (let i = 0; i < 10; i++) { clock.minutes += 60; T.quadros(1); } return { horas: (clock.minutes - m) / 60, carga: c.carga }; });
      confere('a carga cai uns 2 por hora', Math.abs(60 - r.carga - 2 * r.horas) < 1.5, r);
      const z = await E(() => { const { celular: c, clock } = T.g; c.carga = 1; clock.minutes += 120; T.quadros(2); const a = c.ligado; const antes = c.mensagens.length; c.recebe('mae', 'Mãe', 'Cadê tu?'); T.g.input.press?.('KeyL'); return { a, novas: c.mensagens.length - antes, aviso: T.aviso() }; });
      confere('acabou a bateria: desliga, e a mensagem espera', !z.a && z.novas === 0, z);
      await E(() => { T.dia(2, 10); T.poe(-10.2, 0.47, 24.55, -Math.PI / 2); });
      const t = await E(() => { const op = T.acao('Carregador do celular', 'carregar'); T.quadros(2); const { celular: c, clock } = T.g; const na = c.naTomada; clock.minutes += 60; T.quadros(2); const uma = c.carga; const chegou = c.mensagens[0]?.texto; return { op, na, uma, chegou }; });
      confere('na tomada carrega e a mensagem que esperava chega', t.na && t.uma > 25 && t.chegou === 'Cadê tu?', t);
      await E(() => { T.poe(-8.6, 0.47, 24.6, -Math.PI / 2); T.quadros(4); });
      await foto('carregador', [-10.35, 1.5, 24.75], [-10.82, 0.98, 24.9], 40);
      const l = await E(() => { const { celular: c, clock, meter } = T.g; meter.setCut(true); const a = c.carga; clock.minutes += 120; T.quadros(2); const b = c.carga; meter.setCut(false); clock.minutes += 180; T.quadros(2); return { a, b, c: c.carga }; });
      confere('com a luz cortada não carrega; voltou a luz, enche', l.b < l.a && l.c > 90, l);
      confere('pega de volta', await E(() => { T.acao('Carregador do celular', 'Pegar'); return !T.g.celular.naTomada; }));
    },
    async calango() {
      await compra();
      await E(() => { T.poe(10, 0.1, 4, 0); T.tel.abre(); T.tel.tecla('ok'); T.tel.vai('Calango'); });
      await foto('calango-como');
      const j = await E(() => {
        T.tel.tecla('ok');
        const ap = T.g.aparelho;
        // joga sozinho: vai até a formiga, desviando do rabo
        for (let k = 0; k < 6000 && ap.lendo.jogo && !ap.lendo.jogo.acabou && ap.lendo.jogo.pontos < 90; k++) {
          const g = ap.lendo.jogo; const [x, y] = g.corpo[0]; const [bx, by] = g.bicho;
          const livre = ([dx, dy]) => { const a = x + dx, b = y + dy; return a >= 0 && b >= 0 && a < 18 && b < 13 && !g.corpo.some((q) => q[0] === a && q[1] === b); };
          const op = [[1, 0, 'dir'], [-1, 0, 'esq'], [0, 1, 'baixo'], [0, -1, 'cima']].filter(livre).sort((p, q) => Math.abs(x + p[0] - bx) + Math.abs(y + p[1] - by) - Math.abs(x + q[0] - bx) - Math.abs(y + q[1] - by));
          if (op[0]) ap.tecla(op[0][2]);
          ap.update(g.passo * 0.999);
        }
        return { pontos: ap.lendo.jogo.pontos, tamanho: ap.lendo.jogo.corpo.length };
      });
      confere('come formiga, faz ponto e o rabo cresce', j.pontos >= 25 && j.tamanho > 6, j);
      await foto('calango');
      const f = await E(() => { T.tel.espera(12); const g = T.tel.le().jogo; return { acabou: g.acabou, recorde: T.g.celular.recorde, p: g.pontos }; });
      confere('bateu, acabou, e o recorde fica', f.acabou && f.recorde === f.p, f);
      await foto('calango-fim');
      await E(() => { T.tel.tecla('volta'); T.tel.tecla('volta'); T.tel.fecha(); });
    },
    async recados() {
      await compra();
      const r = await E(() => {
        const g = T.g; const { celular: c, household } = g; const d = household.rentDue; c.carga = 100;
        const tem = (n) => c.mensagens.filter((m) => m.nome === n).map((m) => m.texto);
        g.clock.minutes = ((d - 2) * 24 + 10) * 60; T.quadros(2); const a = tem('Dona Socorro')[0];
        c.carga = 100; g.clock.minutes = (d * 24 + 9) * 60; T.quadros(2); const b = tem('Dona Socorro')[0];
        c.carga = 100; g.clock.minutes = ((d + 1) * 24 + 10) * 60; T.quadros(2); const e = tem('Dona Socorro');
        T.quadros(60);
        return { a, b, e: e[0], n: e.length, depois: tem('Dona Socorro').length, contas: tem('CELUZ').concat(tem('AGUALAR')) };
      });
      confere('Dona Socorro avisa antes, no dia e cobra o atraso, uma por dia', /depois de amanhã/.test(r.a) && /Hoje é dia/.test(r.b) && /Cadê o aluguel/.test(r.e) && r.n === 3 && r.depois === 3, r);
      confere('as contas chegam por mensagem', r.contas.length === 2, r.contas);
      const s = await E(() => { const g = T.g; g.celular.credito = 1230; g.celular.toque = 2; g.celular.recorde = 77; const j = g.salvo.tira ? g.salvo.tira() : g.salvo.foto?.(); return { tem: !!j, c: JSON.parse(JSON.stringify(g.celular.guarda())) }; });
      const v = await E((d) => { const c = T.g.celular; c.volta({}); const zero = c.credito; c.volta(d); return { zero, credito: c.credito, toque: c.toque, recorde: c.recorde, n: c.mensagens.length }; }, s.c);
      confere('guarda e volta (e jogo antigo sem celular não quebra)', v.zero === 0 && v.credito === 1230 && v.toque === 2 && v.recorde === 77 && v.n > 4, v);
      await E(() => { T.tel.abre(); T.tel.tecla('ok'); T.tel.vai('Mensagens'); });
      await foto('lista-de-mensagens');
      await E(() => { T.tel.abre(); T.tel.tecla('ok'); T.tel.vai('Toques'); });
      await foto('toques');
      await E(() => T.tel.fecha());
    },
  };
  for (const k of so ?? Object.keys(PARTES)) await PARTES[k]().catch((e) => confere(`${k} até o fim`, false, e.message.slice(0, 500)));
  confere('sem erros no console', !erros.length, erros.slice(0, 5).join('\n'));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
