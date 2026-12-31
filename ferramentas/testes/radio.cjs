// Rádio (casa e carro), notícia do que você fez e o povo que comenta conforme a fama.
// uso: node radio.cjs [casa | noticia | carro | povo]   (sem nada, tudo)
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
  // clica na opção do menu com este texto
  const escolhe = (t) => E((t) => { const l = [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].find((q) => q.textContent.includes(t)); l?.querySelector('button').click(); T.quadros(2); return !!l; }, t);
  const opcoes = () => E(() => [...document.querySelectorAll('.panel:not(.hidden) .row.opcao')].map((q) => q.querySelector('.name').textContent));
  const fecha = () => E(() => { document.querySelector('.panel:not(.hidden) .leave')?.click(); T.quadros(2); });
  // passa a cena inteira, com a primeira resposta; tira fotos no começo e no meio
  const cena = async (nome) => {
    const aberta = () => E(() => T.g.palco.aberto || T.g.escola.historia.ocupada2 || !!T.g.escola.historia.cena);
    const abriu = await aberta();
    await E(() => T.quadros(40));
    if (nome) await foto(nome);
    for (let i = 0; i < 16 && (await aberta()); i++) {
      await page.waitForTimeout(330);
      const escolha = await E(() => { const t = document.querySelector('.conversa:not(.hidden)'); const o = t?.querySelector('.cv-opcoes button'); (o ?? t?.querySelector('.cv-pular'))?.click(); T.quadros(14); return !!o; });
      if (escolha && nome) await foto(`${nome}-resposta`);
    }
    await E(() => T.quadros(90));
    return abriu && !(await aberta());
  };
  const zera = () => E(() => { const g = T.g; g.wallet.addItem('celular'); g.celular.viuAjuda = true; g.wallet.cents = 50000; g.recados.update = () => undefined; T.quadros(3); T.tel.fecha(); T.dia(3, 10); });
  const matricula = () => E(() => { const e = T.g.escola; Object.assign(e, { matriculado: true, aula: true, desde: T.g.clock.minutes, visto: T.g.clock.minutes }); });
  const PARTES = {
    async casa() {
      await E(() => { T.dia(2, 10); T.poe(-7.2, 0.47, 18.4, 0); T.quadros(4); });
      const a = await E(() => { const r = T.acao('Som', 'Ligar'); T.quadros(80); return { r, ar: T.g.radio.noAr, t: T.aviso() }; });
      confere('liga o rádio e o locutor fala', !!a.r && a.ar.length > 10 && /Rádio Verde/.test(a.t), a);
      await foto('radio-de-casa');
      const l = await E(() => { const l = []; for (let e = 0; e < 4; e++) for (let i = 0; i < 24; i++) l.push(T.g.radio.proxima(e)); return l; });
      confere('tem hora certa, propaganda e recado', l.some((q) => /Hora certa: 10 horas/.test(q)) && l.some((q) => /Bodega|Padaria|Fusquete/.test(q)) && l.some((q) => /Recado de ouvinte/.test(q)), l.filter((q) => /Hora/.test(q)).slice(0, 2).concat(new Set(l).size + ' falas'));
      confere('nenhuma falha de texto', !l.some((q) => /undefined|NaN|\{/.test(q)));
    },
    async noticia() {
      const r = await E(() => {
        const g = T.g; T.dia(2, 10); T.poe(-30, 0.47, 5, 0);
        const p = g.player.position;
        const l = {};
        for (const k of ['assalto', 'roubo', 'fuga', 'prisao', 'atropelou', 'ajudou', 'batida', 'tiro', 'diploma', 'tarefa', 'carteira', 'conserto', 'briga']) { g.radio.volta({}); g.radio.conta(k, p, 'a loja de Dona Fátima'); const antes = g.radio.proxima(3); g.clock.minutes += 15; l[k] = [/Urgente/.test(antes), g.radio.proxima(3), /Notícia rápida/.test(g.radio.proxima(0))]; }
        return l;
      });
      for (const [k, [cedo, t, fm]] of Object.entries(r)) confere(`notícia: ${k}`, !cedo && /^Urgente/.test(t) && fm && !/undefined|\{/.test(t), t);
      const g = await E(() => { const r = T.g.radio; const j = JSON.parse(JSON.stringify(r.guarda())); r.volta({}); const z = r.comentario(); r.volta(j); return { z, v: r.comentario() }; });
      confere('guarda e volta', g.z === null && !!g.v, g);
      const c = await E(() => { const g = T.g; g.radio.volta({}); g.crime.sobe(2); g.crime.ultimo.copy(g.player.position); g.crime.despista(999); g.crime.fez('roubo', g.player.position, 1); g.crime.acalma(); return g.radio.guarda().noticias.map((q) => q.que); });
      confere('fuga e roubo de verdade viram notícia', c.includes('fuga') && c.includes('roubo'), c);
    },
    async carro() {
      await E(() => { const g = T.g; T.dia(2, 16); g.radio.conta('ajudou', g.player.position); g.clock.minutes += 20; const v = g.meus.nasce('fusca', '#3a7fc0', g.player.position.clone().set(-20, 0.7, 1), Math.PI / 2); T.poe(-20, 0.47, 3.5, 0); window.V1 = v; T.quadros(10); v.enter(); T.quadros(200); });
      const d = await E(() => ({ dirige: !!T.g.garage.driving, t: T.aviso() }));
      confere('entra no carro e aprende do rádio', d.dirige && /rádio/.test(d.t), d);
      await E(() => { T.g.radioDoCarro.troca(); T.quadros(100); });
      const n = await E(() => ({ q: T.g.radioDoCarro.qual, ar: T.g.radio.noAr }));
      confere('liga e ouve a notícia sobre você', n.q === 0 && /Notícia rápida/.test(n.ar) && /camisa verde/i.test(n.ar), n);
      await foto('radio-do-carro');
      const o = await E(() => { const l = []; for (let i = 0; i < 4; i++) (T.g.radioDoCarro.troca(), l.push(T.g.radioDoCarro.qual)); T.g.radioDoCarro.troca(); T.quadros(30); return l; });
      confere('troca as quatro e desliga', o.join() === '1,2,3,-1', o);
    },
    async povo() {
      const fala = async (rep, nome) => {
        const r = await E((rep) => {
          const g = T.g; g.crime.reputacao = rep; g.radio.volta({}); T.dia(2, 9); T.poe(-60, 0.47, 5.6, 1.5);
          for (let i = 0; i < 90 && !g.baloes.todos.length; i++) { const p = g.moradores.gente.find((q) => !q.reparou && q.modo === 'anda' && Math.hypot(q.x - g.player.position.x, q.z - g.player.position.z) < 60); if (p) T.poe(p.x + Math.sin(p.rumo) * 3, p.y, p.z + Math.cos(p.rumo) * 3, p.rumo + Math.PI); T.quadros(40); }
          return g.baloes.todos;
        }, rep);
        await foto(nome);
        return r;
      };
      const b = await fala(80, 'fama-boa');
      confere('fama boa: cumprimentam', b.length > 0, b);
      await E(() => T.g.baloes.cala());
      const m = await fala(28, 'fama-ruim');
      confere('fama ruim: olham torto', m.length > 0, m);
      const n = await E(() => { T.g.baloes.cala(); T.g.crime.reputacao = 50; T.g.moradores.gente.forEach((q) => (q.reparou = false)); T.quadros(200); return T.g.baloes.todos.length; });
      confere('fama normal: ninguém repara', n === 0);
      const z = await E(() => { const g = T.g; g.crime.reputacao = 25; const l = []; const it = g.ix.list.find((i) => i.name === 'Seu Zé'); T.poe(it.pos.x, 0.47, it.pos.z + 1.2, Math.PI); for (let i = 0; i < 14; i++) { document.querySelector('.panel:not(.hidden) .leave')?.click(); T.acao('Seu Zé', 'Conversar'); [...document.querySelectorAll('.panel:not(.hidden) .row.opcao button')][0]?.click(); l.push(T.aviso()); } return [...new Set(l)]; });
      confere('dono de loja muda a conversa', z.some((q) => /mãos|Fiado\?|vai embora|escondi/.test(q)), z);
    },
  };
  for (const k of so ?? Object.keys(PARTES)) await PARTES[k]().catch((e) => confere(`${k} até o fim`, false, e.message.slice(0, 500)));
  confere('sem erros no console', !erros.length, erros.slice(0, 5).join('\n'));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
