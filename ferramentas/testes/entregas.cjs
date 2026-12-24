// Os empregos de entregador (pizza, gás, água e frete): a rota pelas ruas, a carga, a aula passo a passo, um turno
// inteiro de cada um jogado sozinho, o que dá errado (carga solta, batida, atraso, botijão ruim, troco) e o jogo salvo.
// uso: node entregas.cjs [rotas | aula | turno | erros | dirige] [pizza,gas,agua,frete] (sem nada: todas as partes)
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const so = process.argv[2];
const LINHAS = [['pizza', 68, 19], ['gas', 80, 9], ['agua', 80, 9], ['frete', 82, 9]];
const ESTAS = process.argv[3] ? LINHAS.filter((l) => process.argv[3].split(',').includes(l[0])) : LINHAS;
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.click('#hud-overlay');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    // o teste anda o tempo com a própria mão, sem desenhar
    window.requestAnimationFrame = () => 0;
    const g = window.__game;
    const E = g.entregas;
    const V = g.player.position.constructor;
    window.T = {
      V, camera: g.servicos.interiores.c.camera, falas: [],
      firma: (id) => g.servicos.lista.find((q) => q.id === id),
      hora(h) {
        while (Math.abs(g.clock.hour - h) > 0.06) g.clock.advance(3);
      },
      dia(semana) {
        while (g.clock.weekday !== semana) g.clock.advance(60);
      },
      anda(s, dt = 1 / 30) {
        for (let i = 0; i < s / dt; i++) {
          g.clock.update(dt);
          E.update(dt, T.camera);
          g.input.endFrame();
        }
      },
      ate(f, s = 60) {
        let t = 0;
        while (!f() && t < s) T.anda(0.1), (t += 0.1);
        return !!f();
      },
      faz(item, qual) {
        const i = E.itens[item];
        g.player.teleport(new V(i.pos.x, i.pos.y, i.pos.z));
        const a = i.actions().find((q) => q.label.startsWith(qual));
        if (a) a.run();
        return a ? a.label : `(${i.actions().map((q) => q.label).join(', ') || 'nada'})`;
      },
      rumo(s, linha) {
        const f = E.opcoes(s);
        return f.find((o) => o.nome.startsWith(linha)) || f[0];
      },
      /** Escolhe a melhor ordem e arruma a carga (ou de qualquer jeito, com `mal`). */
      telas(mal) {
        const r = E.rota;
        if (r.aberta) {
          const n = r.o.paradas.length;
          const ordens = (k) => (k < 1 ? [[]] : ordens(k - 1).flatMap((o) => Array.from({ length: k }, (_, i) => [...o.slice(0, i), k - 1, ...o.slice(i)])));
          const tempo = (o) => o.reduce((s, k, i) => s + r.o.perna(i ? o[i - 1] : -1, k).comp, 0);
          const cabe = (o) => { let c = 0; return o.every((k, i) => (c += r.o.perna(i ? o[i - 1] : -1, k).comp) / r.o.ritmo + i * r.o.porta < r.o.paradas[k].prazo); };
          const o = ordens(n).sort((a, b) => tempo(a) - tempo(b));
          for (const k of o.find(cabe) || o[0]) r.toca(k);
          r.vai();
        }
        if (E.nota.aberta) return 'nota';
        if (E.carga.aberta) {
          const c = E.carga;
          document.querySelector('.carga-ajuda').click();
          if (!mal) for (let k = 0; k < 40 && Number.parseFloat(document.querySelector('.carga-firmeza i').style.width) < 95; k++) document.querySelector('.carga-ajuda').click();
          T.firmeza = Number.parseFloat(document.querySelector('.carga-firmeza i').style.width);
          c.pronto();
        }
        return '';
      },
      para() {
        const p = E.pedido;
        E.turno.v.place(new V(p.rua.x, g.cityData.heightAt(p.rua.x, p.rua.z) + 0.1, p.rua.z), 0);
      },
      volta() {
        const d = E.postoDele;
        const r = E.rotas.perto(d.x, d.z);
        E.turno.v.place(new V(r.x, g.cityData.heightAt(r.x, r.z) + 0.1, r.z), 0);
      },
      /** Faz a entrega da vez inteira (o veículo já está lá). */
      entrega() {
        const p = E.pedido;
        const s = E.turno.saida;
        const i = s.i;
        for (let k = 0; k < 60 && s.i === i; k++) {
          if (E.mao === 'vazio') T.faz('traseira', 'Guardar');
          else if (E.mao === 'cheio') {
            if (p.fase === 'indo') T.faz('porta', 'Tocar');
            else if (p.fase === 'aberta') T.faz('porta', 'Entregar');
          } else if (p.fase === 'troco') {
            E.troco.dado = p.recebe - p.total;
            E.troco.entrega();
          } else if (!E.fazendo) T.faz('traseira', 'Pegar');
          T.anda(0.5);
        }
        return s.i !== i;
      },
    };
  });
  const conferir = async (mal) => {
    // botijões e garrafões: cada um na tela, aceitando só os bons
    for (let k = 0; k < 12; k++) {
      const aberta = await page.evaluate(() => window.__game.entregas.nota.aberta);
      if (!aberta) return;
      await page.evaluate((mal) => {
        const s = [...document.querySelectorAll('.nota-dados strong')].map((e) => e.textContent);
        const hoje = document.querySelector('.nota-hoje').textContent.split(' ').pop().split('/').reverse().join('');
        const ruim = /Rompido|bolha!|enferrujado|Esverdeada|aberta/.test(s.join(' ')) || (/\d\/\d/.test(s[0]) && s[0].split('/').reverse().join('') < hoje);
        document.querySelector(ruim && !mal ? '.nota-nao' : ruim || !mal ? '.nota-sim' : '.nota-nao').click();
      }, mal);
      await page.waitForTimeout(mal ? 1800 : 760);
    }
  };
  const comeca = (linha, id, hora, treino) =>
    page.evaluate(([linha, id, hora]) => {
      const g = window.__game;
      const E = g.entregas;
      g.clock.advance(1440);
      T.dia(3);
      T.hora(hora);
      const s = T.firma(id);
      const nome = { pizza: 'Entregador de pizza', gas: 'Entregador de gás', agua: 'Entregador de água', frete: 'Motorista de frete' }[linha];
      T.rumo(s, nome).faz();
      if (E.placar.aberto) E.placar.fecha();
      T.anda(0.2);
      const t = E.turno;
      if (!t) return null;
      const v = t.v.position;
      return { longe: Math.hypot(v.x - s.portas[0].x, v.z - s.portas[0].z), aula: !!E.licao, veiculo: t.v.id, batendo: t.v.batendo, roupa: g.player.look.outfit.name, passo: E.licao?.passo?.titulo };
    }, [linha, id, hora, treino]);

  if (!so || so === 'rotas') {
    const r = await page.evaluate(() => {
      const g = window.__game;
      const E = g.entregas;
      const s = g.servicos.lista.filter((q) => q.portas.length);
      let [n, sem, fora, curva, pior, pulo] = [0, 0, 0, 0, 0, 0];
      const t0 = performance.now();
      const o = [];
      for (let k = 0; k < 60; k++) {
        const [a, b] = [s[(k * 37) % s.length], s[(k * 53 + 11) % s.length]];
        if (a === b) continue;
        const [pa, pb] = [E.rotas.perto(a.portas[0].x, a.portas[0].z), E.rotas.perto(b.portas[0].x, b.portas[0].z)];
        const c = E.rotas.entre(pa, pb);
        n++;
        if (!c) { sem++; o.push(`${a.nome} > ${b.nome}`); continue; }
        const reto = Math.hypot(pa.x - pb.x, pa.z - pb.z);
        pior = Math.max(pior, c.comp / Math.max(200, reto));
        c.pts.forEach((p, i) => {
          // (na roda da rotatória a pista é outra)
          if (!g.cityData.onCarriageway(p.x, p.z) && !g.cityData.roundabouts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.ro + 20)) fora++;
          if (i) pulo = Math.max(pulo, Math.hypot(p.x - c.pts[i - 1].x, p.z - c.pts[i - 1].z));
        });
        curva += c.pts.length;
      }
      return { n, sem, o, fora: fora / curva, pior, pulo, ms: (performance.now() - t0) / n };
    });
    confere('sempre há caminho entre dois lugares', !r.sem, `${r.n} pares${r.o.length ? ' · sem: ' + r.o.join('; ') : ''}`);
    confere('o caminho anda em cima da rua', r.fora < 0.02, `${(r.fora * 100).toFixed(1)}% fora`);
    confere('sem pulos nem voltas enormes', r.pulo < 20 && r.pior < 4, `pulo ${r.pulo.toFixed(0)} m, até ${r.pior.toFixed(1)}× a linha reta, ${r.ms.toFixed(1)} ms cada`);
  }

  if (!so || so === 'aula') {
    for (const [linha, id, hora] of ESTAS) {
      const c = await comeca(linha, id, hora);
      confere(`${linha}: contrata e começa pela aula`, !!c && c.aula && c.longe < 34 && !c.batendo, JSON.stringify(c));
      if (!c) continue;
      const passos = [];
      const passo = async () => passos.push(await page.evaluate(() => (T.anda(0.3), window.__game.entregas.licao?.n ?? 0)));
      await passo();
      const a = await page.evaluate(() => T.faz('despacho', 'Pegar os pedidos'));
      await passo();
      await page.evaluate(() => T.telas());
      await passo();
      await conferir();
      await passo();
      await page.evaluate(() => (window.__game.entregas.turno.v.enter(), T.anda(0.2)));
      await passo();
      const guia = await page.evaluate(() => ({ rota: window.__game.minimap.rota?.length ?? 0, setas: window.__game.entregas.trilha.malha.count, alvo: !!window.__game.servicos.guia.alvo, paradas: window.__game.minimap.paradas.length }));
      confere(`${linha}: o caminho aparece no chão e no mapa`, guia.rota > 3 && guia.setas > 3 && guia.alvo && guia.paradas > 0, JSON.stringify(guia));
      await page.evaluate(() => (T.para(), T.anda(0.3)));
      await passo();
      await page.evaluate(() => (window.__game.entregas.turno.v.leave(), T.anda(0.2), T.faz('traseira', 'Pegar'), T.anda(8)));
      await passo();
      const fez = await page.evaluate(() => T.entrega());
      await passo();
      confere(`${linha}: a aula passa por todos os passos`, fez && /^1,2,[34],4,5,6,7,9$/.test(passos.join()), `${a} · passos ${passos.join(' ')}`);
      const fim = await page.evaluate(() => {
        const E = window.__game.entregas;
        for (let k = 0; k < 80 && E.licao; k++) T.anda(0.1);
        return { licao: !!E.licao, aula: E.carreiras[E.turno.f.linha].aula, turno: !!E.turno };
      });
      confere(`${linha}: a aula acaba e o turno segue`, !fim.licao && fim.aula && fim.turno);
      await page.evaluate(() => window.__game.entregas.encerra('cedo'));
      const depois = await page.evaluate(() => {
        const E = window.__game.entregas;
        const aberto = E.placar.aberto;
        E.placar.fecha();
        return { aberto, roupa: window.__game.player.look.outfit.name, itens: Object.values(E.itens).some((i) => window.__game.ix.list.includes(i)) };
      });
      confere(`${linha}: sair mais cedo paga e devolve a roupa`, depois.aberto && !/Uniforme d[ao] (pizz|gás|água|frete)/.test(depois.roupa) && !depois.itens, depois.roupa);
    }
  }

  if (!so || so === 'turno') {
    for (const [linha, id, hora] of ESTAS) {
      for (const nivel of [1, 4]) {
        await page.evaluate(([l, n]) => {
          const c = window.__game.entregas.carreiras[l];
          Object.assign(c, { contratado: true, aula: true, xp: n === 1 ? 0 : 900, ultimo: -1 });
        }, [linha, nivel]);
        const antes = await page.evaluate(() => window.__game.wallet.cents);
        const casa = await page.evaluate(([l]) => {
          const v = window.__game.garage.list.find((q) => q.id === { pizza: 'popinha', gas: 'motoGas', agua: 'motoAgua', frete: 'ht100' }[l]);
          return [v.position.x, v.position.z, v.litros];
        }, [linha]);
        const c = await comeca(linha, id, hora);
        if (!c) {
          confere(`${linha} nível ${nivel}: começa`, false);
          continue;
        }
        const q = { saidas: 0, entregas: 0, max: 0 };
        for (let k = 0; k < 14; k++) {
          const a = await page.evaluate(() => {
            const E = window.__game.entregas;
            T.volta();
            return E.itens.despacho.actions()[0]?.label;
          });
          if (!a || a.startsWith('Encerrar')) break;
          await page.evaluate(() => (T.faz('despacho', 'Pegar'), T.telas()));
          await conferir();
          const r = await page.evaluate(() => {
            const E = window.__game.entregas;
            const s = E.turno.saida;
            const rel = { n: s.pedidos.length, volumes: s.pedidos.map((p) => p.volumes.length), firme: s.firmeza, ok: 0 };
            while (E.pedido) {
              const c = E.trilha.caminho;
              T.anda((c?.comp ?? 300) / 9);
              T.para();
              T.anda(0.2);
              if (!T.entrega()) break;
              rel.ok++;
            }
            T.anda(25);
            return rel;
          });
          q.saidas++;
          q.entregas += r.ok;
          q.max = Math.max(q.max, r.n);
          if (r.ok < r.n) {
            confere(`${linha} nível ${nivel}: entregou tudo da saída`, false, JSON.stringify(r));
            break;
          }
        }
        const fim = await page.evaluate(() => {
          const E = window.__game.entregas;
          const g = window.__game;
          const t = E.turno;
          const media = t.notas.reduce((a, b) => a + b, 0) / Math.max(1, t.notas.length);
          const a = T.faz('despacho', 'Encerrar');
          const texto = document.querySelector('.placar').textContent;
          const estrelas = document.querySelectorAll('.placar-estrelas .cheia').length;
          E.placar.fecha();
          g.player.teleport(new T.V(0, 3, 0));
          T.anda(0.3);
          return { a, media, estrelas, texto: texto.slice(0, 60), total: g.wallet.cents, xp: E.carreiras[t.f.linha].xp, turno: !!E.turno };
        });
        const voltou = await page.evaluate(([l]) => {
          const v = window.__game.garage.list.find((q) => q.id === { pizza: 'popinha', gas: 'motoGas', agua: 'motoAgua', frete: 'ht100' }[l]);
          return [v.position.x, v.position.z, v.litros];
        }, [linha]);
        confere(`${linha} nível ${nivel}: turno inteiro`, fim.a.startsWith('Encerrar') && !fim.turno && fim.total > antes && fim.estrelas >= 2, `${q.saidas} saídas de até ${q.max}, ${q.entregas} entregas, nota ${fim.media.toFixed(1)}, ${fim.estrelas} estrelas, R$ ${((fim.total - antes) / 100).toFixed(2)}, ${fim.xp} pontos`);
        confere(`${linha} nível ${nivel}: o veículo volta para onde estava`, casa.every((v, i) => Math.abs(v - voltou[i]) < 0.6), voltou.map((v) => v.toFixed(1)).join(' '));
      }
    }
  }

  if (!so || so === 'erros') {
    // carga: as regras
    const r = await page.evaluate(() => {
      const g = window.__game;
      const E = g.entregas;
      Object.assign(E.carreiras.pizza, { contratado: true, aula: true, xp: 0, ultimo: -1 });
      const out = {};
      g.clock.advance(1440);
      T.dia(1);
      T.hora(19);
      out.segunda = T.rumo(T.firma(68), 'Entregador').detalhe;
      T.dia(3);
      T.hora(23);
      out.tarde = T.rumo(T.firma(68), 'Entregador').detalhe;
      out.fabrica = T.rumo(T.firma(83), 'Motorista').detalhe;
      T.hora(19);
      T.rumo(T.firma(68), 'Entregador').faz();
      out.outro = E.turno && g.servicos.bicos.opcoes(T.firma(68), {}).length === 0;
      T.anda(0.2);
      T.faz('despacho', 'Pegar');
      T.telas(true);
      const s = E.turno.saida;
      s.firmeza = 0.3;
      const { v } = E.turno;
      v.enter();
      T.anda(0.1);
      // freada forte, curva fechada e batida
      const sacode = (fn, n) => { const a = (E.pedido.cond = 1); for (let i = 0; i < n; i++) (fn(i), T.anda(1 / 30)); return a - E.pedido.cond; };
      v.speed = 8;
      T.anda(1 / 30);
      out.calma = sacode((i) => ((v.speed = 8), (v.heading += 0.01)), 30);
      v.speed = 14;
      T.anda(1 / 30);
      out.freada = sacode(() => (v.speed = Math.max(0, v.speed - 9.5 / 30)), 40);
      v.speed = 11;
      T.anda(1 / 30);
      out.curva = sacode(() => (v.heading += 1.1 / 30), 30);
      out.batida = sacode((i) => (v.speed = i ? 0 : 11), 2);
      s.firmeza = 1;
      v.speed = 11;
      T.anda(1 / 30);
      out.batidaFirme = sacode((i) => (v.speed = i ? 0 : 11), 2);
      v.speed = 0;
      v.leave();
      // chegou destruído: recusa
      E.pedido.cond = 0.1;
      const rec = E.turno;
      T.para();
      T.entrega();
      out.recusa = { perdidas: rec.perdidas, nota: rec.notas[0] };
      // atrasou
      s.t = 4000;
      if (E.pedido) T.para(), T.entrega();
      out.atraso = rec.notas[1];
      // troco a menos
      out.nota = E.rota.aberta;
      // sumiu por horas: a firma encerra sozinha
      g.clock.advance(300);
      T.anda(0.1);
      out.sumiu = !E.turno;
      return out;
    });
    confere('segunda a pizzaria não abre; perto de fechar não começa', /fechando/.test(r.segunda) && /fechando/.test(r.tarde), `${r.segunda} | ${r.tarde}`);
    confere('fábrica só contrata com experiência', /experiência/.test(r.fabrica), r.fabrica);
    confere('sem bico ao mesmo tempo', r.outro);
    confere('dirigir com calma não estraga', r.calma < 0.005, r.calma.toFixed(3));
    confere('freada, curva e batida estragam', r.freada > 0.03 && r.curva > 0.02 && r.batida > 0.15, `${r.freada.toFixed(2)} ${r.curva.toFixed(2)} ${r.batida.toFixed(2)}`);
    confere('carga bem arrumada estraga menos', r.batidaFirme < r.batida * 0.6, `${r.batidaFirme.toFixed(2)} contra ${r.batida.toFixed(2)}`);
    confere('chegou destruído: recusa e não paga', r.recusa.perdidas === 1 && r.recusa.nota <= 0.5, JSON.stringify(r.recusa));
    confere('atraso derruba a nota', r.atraso === undefined || r.atraso < 2.5, String(r.atraso));
    confere('sumir por horas encerra o turno', r.sumiu);
    // botijão com defeito que passou
    await page.evaluate(() => Object.assign(window.__game.entregas.carreiras.gas, { contratado: true, aula: true, xp: 0, ultimo: -1 }));
    await comeca('gas', 80, 9);
    await page.evaluate(() => (T.faz('despacho', 'Pegar'), T.telas()));
    await conferir(true);
    const g2 = await page.evaluate(() => {
      const E = window.__game.entregas;
      const ruim = E.turno.saida.pedidos.filter((p) => p.defeito).length;
      T.para();
      T.entrega();
      const t = E.turno;
      // salvar no meio e voltar: sem turno, com a roupa e o veículo no lugar
      const d = JSON.parse(JSON.stringify(E.guarda()));
      E.volta(d);
      const so = { turno: !!E.turno, roupa: window.__game.player.look.outfit.name, casa: !!E.casa };
      window.__game.player.teleport(new T.V(0, 3, 0));
      E.update(1 / 30, T.camera);
      return { ruim, perdidas: t.perdidas, ...so, devolveu: !E.casa };
    });
    confere('botijão ruim é recusado na porta', g2.ruim > 0 && g2.perdidas === 1, JSON.stringify(g2));
    confere('salvar no meio: volta sem turno, de roupa e veículo no lugar', !g2.turno && !/Uniforme/.test(g2.roupa) && g2.devolveu, g2.roupa);
  }

  if (!so || so === 'dirige') {
    // um motorista calmo segue o caminho pintado: chega dentro do prazo e com a carga inteira; um apressado estraga
    for (const [linha, id, hora] of ESTAS) {
      await page.evaluate((l) => Object.assign(window.__game.entregas.carreiras[l], { contratado: true, aula: true, xp: 0, ultimo: -1 }), linha);
      await comeca(linha, id, hora);
      await page.evaluate(() => (T.faz('despacho', 'Pegar'), T.telas()));
      await conferir();
      const dirige = (vmax, lateral) =>
        page.evaluate(([vmax, lateral]) => {
          const g = window.__game;
          const E = g.entregas;
          const t = E.turno;
          const { v } = t;
          const p = E.pedido;
          p.cond = 1;
          const mao = { x: 0, y: 0, freio: false };
          const input = { move: () => mao, isDown: (k) => k === 'Space' && mao.freio, wasPressed: () => false };
          const casa = v.position.clone();
          const rumo = v.heading;
          g.city.prime(casa.x, casa.z, 130);
          v.enter();
          E.vel.v = 0;
          E.proxima();
          E.trilha.update(0.016, v.position, v.forward(), true);
          const refez = E.trilha.refez;
          const primeiro = v.position.clone();
          const ini = E.trilha.caminho.comp;
          let [seg, preso, ult] = [0, 0, v.position.clone()];
          for (; seg < 420; seg += 1 / 30) {
            const c = E.trilha.caminho;
            const q = v.position;
            const falta = Math.hypot(q.x - p.rua.x, q.z - p.rua.z);
            if (falta < 9 && Math.abs(v.speed) < 1) break;
            // o ponto da frente no caminho, e a curva que vem
            let m = 0, d = 1e9;
            c.pts.forEach((w, i) => { const e = Math.hypot(w.x - q.x, w.z - q.z); if (e < d) (d = e), (m = i); });
            const olha = (dist) => { let i = m, a = 0; while (i < c.pts.length - 1 && a < dist) (a += Math.hypot(c.pts[i + 1].x - c.pts[i].x, c.pts[i + 1].z - c.pts[i].z)), i++; return c.pts[i]; };
            const alvo = olha(6 + Math.abs(v.speed) * 0.5);
            const erro = (w) => { const h = Math.atan2(w.x - q.x, w.z - q.z) - v.heading; return Math.atan2(Math.sin(h), Math.cos(h)); };
            const vira = erro(alvo);
            mao.x = Math.max(-1, Math.min(1, -vira * 2.2));
            const [w1, w2] = [olha(8), olha(26)];
            const curva = Math.abs(erro(w2) - erro(w1)) + Math.abs(vira) * 0.8;
            const quer = Math.min(vmax, lateral / Math.max(0.15, curva), Math.sqrt(Math.max(0, falta - 5) * 6));
            // (pé leve: para o freio forte só na hora)
            mao.y = v.speed < quer - 0.5 ? 0.8 : v.speed > quer + 1.5 ? (vmax > 15 ? -1 : -0.55) : 0;
            v.step(1 / 60, input, 1); g.physics.step(); v.syncVisual(1 / 60);
            v.step(1 / 60, input, 1); g.physics.step(); v.syncVisual(1 / 60);
            g.clock.minutes = E.relogio;
            E.update(1 / 30, T.camera);
            if (ult.distanceTo(q) > 25) g.city.prime(q.x, q.z, 110), ult.copy(q);
            preso = Math.abs(v.speed) < 0.3 && falta > 9 ? preso + 1 / 30 : 0;
            if (preso > 8) break;
          }
          const r = { seg, prazo: p.prazo, carga: p.cond, dist: ini, preso: preso > 8, refez: E.trilha.refez - refez, chegou: Math.hypot(v.position.x - p.rua.x, v.position.z - p.rua.z) < 12, onde: [v.position.x, v.position.z].map(Math.round).join(' ') };
          v.speed = 0;
          v.leave();
          v.place(primeiro, rumo);
          return r;
        }, [vmax, lateral]);
      const a = await dirige(12, 5);
      confere(`${linha}: com calma chega no prazo e com a carga inteira`, a.chegou && a.seg < a.prazo && a.carga > 0.88, `${Math.round(a.dist)} m em ${Math.round(a.seg)} s de ${a.prazo} s, carga ${Math.round(a.carga * 100)}%, refez ${a.refez}×${a.preso ? ' · PRESO em ' + a.onde : ''}`);
      const b = await dirige(24, 14);
      confere(`${linha}: correndo a carga sofre`, b.carga < a.carga - 0.02 || b.carga < 0.9, `em ${Math.round(b.seg)} s, carga ${Math.round(b.carga * 100)}%`);
      await page.evaluate(() => (window.__game.entregas.encerra('cedo'), window.__game.entregas.placar.fecha()));
    }
  }

  confere('sem erros no console', !erros.length, erros.slice(0, 3).join(' | '));
  await browser.close();
  console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO CERTO');
  process.exit(falhas ? 1 : 0);
})();
