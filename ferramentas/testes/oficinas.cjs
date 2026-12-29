// Desgaste, oficinas e pintura: motor fraco, fumaça, quebrar, empurrar, remendo, guincho, conserto (cena
// inteira e pulando), cartela de cores, pintar, dinheiro que não dá, oficina fechada e jogo salvo.
// uso: node oficinas.cjs [cena | pintura | rua | veiculos N/M] (sem nada: as três primeiras)
const { chromium } = require('playwright');
let falhas = 0;
const confere = (nome, ok, mais = '') => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK    ' : 'FALHOU'} ${nome}${mais !== '' ? ' · ' + mais : ''}`);
};
const so = process.argv[2];
const [parte, partes] = (process.argv[3] || '1/1').split('/').map(Number);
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
    window.T = {
      of: (id) => g.oficinas.todas.find((o) => o.l.id === id),
      v: (id) => g.pega(id),
      anda(s, anda = [0, 0]) {
        const input = { ...g.input, move: () => ({ x: anda[0], y: anda[1] }), isDown: () => false, justPressed: () => false, apertou: () => false };
        Object.setPrototypeOf(input, Object.getPrototypeOf(g.input));
        for (let i = 0; i < s * 60; i++) {
          for (const v of g.garage.list) if (v.driven || v.empurrando) v.step(1 / 60, input, 1);
          g.physics.step();
          g.garage.syncVisual(1 / 60);
          g.player.syncVisual(1);
          g.oficinas.update(1 / 60, input, 1);
          g.oficinas.camera(1 / 60);
        }
      },
      encosta(v, id) {
        g.oficinas.guincha(v, T.of(id));
        if (!v.driven) v.enter();
        T.anda(0.3);
      },
      acoes: (v) => v.item.actions().map((a) => a.label),
      faz(v, qual) {
        const a = v.item.actions().find((q) => q.label.startsWith(qual));
        a?.run();
        return !!a;
      },
      menu: () => [...document.querySelectorAll('.escolha .opcao')].map((q) => q.textContent),
      escolhe(texto) {
        const o = [...document.querySelectorAll('.escolha .opcao')].find((q) => q.textContent.includes(texto));
        if (!o) return false;
        o.querySelector('button').click();
        return true;
      },
      /** Um trecho reto no meio da avenida. */
      estrada(v) {
        const d = g.cityData;
        const via = d.vias.find((q) => q.id === 'av_quinze') ?? d.vias[0];
        const q = { x: 0, z: 0, dx: 0, dz: 0 };
        d.viaPoint(via, via.s[via.s.length - 1] * 0.5, q);
        g.city.prime(q.x, q.z);
        if (!v.driven) v.enter();
        v.place(new v.position.constructor(q.x, d.heightAt(q.x, q.z) + 0.1, q.z), Math.atan2(q.dx, q.dz));
      },
    };
  });
  const roda = async (f, a) => page.evaluate(f, a);

  if (!so || so === 'cena') {
    const r = await roda(() => {
      const g = __game;
      const v = T.v('fusca');
      const out = {};
      g.clock.minutes = 600;
      g.wallet.cents = 30000;
      T.encosta(v, 78);
      out.novo = T.acoes(v);
      v.dano = 0.9;
      v.risco = 0.6;
      out.acao = T.faz(v, 'Consertar');
      out.menu = T.menu();
      T.escolhe('Só o motor');
      out.meio = [v.dano, v.risco, g.wallet.cents];
      out.mudo = g.oficinas.filmando && v.preso && document.body.classList.contains('no-cinema');
      out.visto = v.visto?.dano;
      let s = 0;
      while (g.oficinas.filmando && s < 60) {
        T.anda(0.1, [0, 1]);
        s += 0.1;
      }
      out.durou = s;
      out.solto = !v.preso && !v.visto && !v.testando && v.driven && !document.body.classList.contains('no-cinema') && !v.tampas.tampa.alvo;
      // o resto, pulando no meio
      T.anda(1);
      T.faz(v, 'Consertar');
      T.escolhe('Consertar tudo');
      T.anda(7);
      const no = g.oficinas.cena?.etapa;
      document.querySelector('.cinema button').click();
      T.anda(0.1);
      out.pulou = [no, g.oficinas.filmando, v.preso, v.dano, v.risco];
      // sem dinheiro
      v.dano = 0.9;
      g.wallet.cents = 100;
      T.faz(v, 'Consertar');
      T.escolhe('Consertar tudo');
      out.liso = [g.oficinas.filmando, g.wallet.cents, v.dano];
      // horários
      out.hora = [];
      for (const [id, h] of [[78, 3], [89, 3], [79, 10]]) {
        g.clock.minutes = h * 60;
        T.encosta(v, id);
        out.hora.push(T.acoes(v)[1]);
      }
      return out;
    });
    confere('carro novo não precisa de conserto', !r.novo.some((a) => /Consertar/.test(a)), r.novo);
    confere('orçamento com as duas opções', r.acao && r.menu.length === 2, r.menu.join(' | '));
    confere('só o motor: cobra na hora e a lataria fica', r.meio[0] === 0.36 && r.meio[1] === 0.6 && r.meio[2] < 30000, r.meio);
    confere('a cena prende o carro e mostra o estrago de antes', r.mudo && r.visto === 0.9);
    confere('a cena acaba sozinha', r.durou > 12 && r.durou < 40, r.durou.toFixed(1) + ' s');
    confere('depois da cena tudo volta', r.solto);
    confere('pular no meio', r.pulou[0] && !r.pulou[1] && !r.pulou[2] && r.pulou[3] === 0 && r.pulou[4] === 0, r.pulou);
    confere('sem dinheiro não conserta', !r.liso[0] && r.liso[1] === 100 && r.liso[2] === 0.9, r.liso);
    confere('24 horas só na Pesadão', r.hora.join() === 'Oficina fechada,Consertar,Consertar', r.hora);
  }

  if (!so || so === 'pintura') {
    const r = await roda(() => {
      const g = __game;
      const v = T.v('golaco');
      const out = {};
      const tinta = () => '#' + v.feito.pintura.tinta.value.getHexString();
      g.clock.minutes = 600;
      g.wallet.cents = 20000;
      v.dano = 0.3;
      v.risco = 0.8;
      T.encosta(v, 143);
      const era = v.cor;
      T.faz(v, 'Pintar');
      T.anda(0.5);
      out.aberta = g.oficinas.cartela.aberta && !v.driven;
      const bs = () => [...document.querySelectorAll('.cartela-cores button')];
      out.cores = bs().length;
      bs()[8].click();
      out.prova = [tinta(), bs()[8].dataset.cor, v.cor === era, g.wallet.cents];
      document.querySelector('.cartela-x').click();
      T.anda(0.2);
      out.desistiu = [tinta() === era, g.oficinas.filmando, v.preso, g.wallet.cents];
      T.faz(v, 'Pintar');
      T.anda(0.2);
      const nova = bs()[12].dataset.cor;
      bs()[12].click();
      document.querySelector('.cartela-paga').click();
      out.pagou = [v.cor === nova, v.risco, g.wallet.cents, tinta() === era];
      let s = 0;
      while (g.oficinas.filmando && s < 60) {
        T.anda(0.1);
        s += 0.1;
      }
      out.durou = s;
      out.fim = [tinta() === nova, v.preso, v.visto === null, v.feito.pintura.nova.value.w > 1e3, v.dano];
      // salvo e volta
      v.avulso = false; // (o emprestado do teste não é salvo)
      const foto = JSON.parse(JSON.stringify([g.garage.cores.guarda(), g.garage.desgaste.guarda()]));
      v.pinta(era);
      v.dano = 0;
      g.garage.cores.volta(foto[0]);
      g.garage.desgaste.volta(foto[1]);
      out.salvo = [v.cor === nova, v.dano];
      g.garage.cores.volta({});
      g.garage.desgaste.volta({});
      out.outro = [v.cor === era, v.dano, ['pintura', 'desgaste'].every((q) => Object.keys(g.salvo.foto().partes).includes(q))];
      // carro de serviço não se pinta
      const t = T.v('viatura');
      t.enter();
      T.encosta(t, 143);
      out.servico = T.acoes(t);
      return out;
    });
    confere('abre a cartela com 24 cores e a pessoa sai do carro', r.aberta && r.cores === 24, r.cores);
    confere('mostra a cor antes de pagar', r.prova[0] === r.prova[1] && r.prova[2] && r.prova[3] === 20000, r.prova);
    confere('desistir volta a cor e não cobra', r.desistiu[0] && !r.desistiu[1] && !r.desistiu[2] && r.desistiu[3] === 20000, r.desistiu);
    confere('pagou: a cor já vale e os riscos somem', r.pagou[0] && r.pagou[1] === 0 && r.pagou[2] === 11000 && r.pagou[3], r.pagou);
    confere('a cena acaba com a cor nova', r.durou > 8 && r.durou < 30 && r.fim.slice(0, 1)[0] && !r.fim[1] && r.fim[2] && r.fim[3] && Math.abs(r.fim[4] - 0.3) < 0.01, `${r.durou.toFixed(1)} s ${r.fim}`);
    confere('a cor e o desgaste ficam salvos', r.salvo[0] && Math.abs(r.salvo[1] - 0.3) < 0.01 && r.outro[0] && r.outro[1] === 0 && r.outro[2], [r.salvo, r.outro].join(' / '));
    confere('viatura não se pinta', !r.servico.some((a) => /Pintar/.test(a)), r.servico);
  }

  if (so === 'veiculos') {
    // cada veículo com motor passa pelo conserto inteiro, com as mãos no motor dele, e os que podem, pela pintura
    const ids = ['fusca', 'magrelaMotor', 'cinquentinha', 'popinha', 'titania125', 'titania150', 'trovao', 'motoGas', 'motoAgua', 'unico', 'golaco', 'kombosa', 'opalino', 'santino', 'viatura', 'ambulancia', 'ht100', 'bombeiros', 'ht1600', 'carreta', 'circular', 'escolar', 'lancha', 'jetski', 'helicoptero'].filter((_, i) => i % partes === parte - 1);
    for (const id of ids) {
      const r = await roda((id) => {
        const g = __game;
        const v = T.v(id);
        const casa = [v.position.clone(), v.heading];
        const out = { mao: 9, s: 0 };
        g.clock.minutes = 600;
        g.wallet.cents = 90000;
        v.dano = 0.9;
        v.risco = 0.7;
        T.encosta(v, 89);
        out.a = T.faz(v, 'Consertar');
        T.escolhe('Consertar tudo');
        while (g.oficinas.filmando && out.s < 60) {
          T.anda(0.25);
          out.s += 0.25;
          const c = g.oficinas.cena;
          if (c?.etapa !== 'mexe' || c.t < 1) continue;
          out.mao = Math.min(out.mao, c.f.modelo.palma('direita').distanceTo(v.group.localToWorld(c.lugar.p.clone())));
        }
        T.anda(3);
        out.volta = v.driven && !v.preso && v.dano < 0.01 && v.risco < 0.01;
        T.encosta(v, 143);
        out.p = T.faz(v, 'Pintar');
        if (out.p) {
          T.anda(0.2);
          [...document.querySelectorAll('.cartela-cores button')][15].click();
          document.querySelector('.cartela-paga').click();
          out.ps = 0;
          while (g.oficinas.filmando && out.ps < 60) {
            T.anda(0.25);
            out.ps += 0.25;
          }
          out.volta &&= !v.preso && v.cor === '#93b824';
        }
        if (v.driven) {
          v.sai();
          T.anda(3);
          g.player.standUp();
        }
        v.place(...casa);
        return out;
      }, id);
      confere(id, r.a && r.s < 45 && r.mao < 0.4 && r.volta && (!r.p || r.ps < 40), `conserto ${r.s} s, mão a ${r.mao.toFixed(2)} m, ${r.p ? `pintura ${r.ps} s` : 'não se pinta'}${r.volta ? '' : ', NÃO VOLTOU'}`);
    }
  }

  if (!so || so === 'rua') {
    const r = await roda(() => {
      const g = __game;
      const v = T.v('fusca');
      const out = {};
      g.clock.minutes = 600;
      T.estrada(v);
      const d0 = v.dano;
      T.anda(8, [0, 1]);
      out.rodou = v.dano - d0;
      out.boa = v.speed;
      T.estrada(v);
      v.dano = 0.95;
      T.anda(8, [0, 1]);
      out.fraca = v.speed;
      out.fumaca = g.oficinas.fumaca.quantas;
      v.dano = 0.99999;
      T.anda(1, [0, 1]);
      out.quebrou = [v.quebrado, v.ligado];
      T.anda(14, [0, 1]);
      out.parou = v.speed;
      out.acoes = T.acoes(v);
      T.faz(v, 'Veículo quebrado');
      out.menu = T.menu();
      const de = v.position.clone();
      T.escolhe('Empurrar');
      T.anda(8, [0, 1]);
      out.empurrou = v.position.distanceTo(de);
      v.paraDeEmpurrar();
      T.anda(0.5);
      // batida: de frente num muro de mentira
      T.estrada(v);
      v.dano = v.risco = 0;
      const f = v.forward();
      const p = v.position.addScaledVector(f, 45);
      const parede = g.physics.addStaticBox([12, 4, 1], [p.x, p.y + 1, p.z], v.heading);
      T.anda(9, [0, 1]);
      out.bateu = [v.dano, v.risco];
      if (parede?.isValid) g.physics.world.removeCollider(parede, true);
      return out;
    });
    confere('rodar gasta bem devagar', r.rodou > 0 && r.rodou < 0.01, r.rodou.toFixed(5));
    confere('motor ruim anda menos', r.fraca < r.boa * 0.85 && r.fraca > r.boa * 0.4, `${(r.boa * 3.6).toFixed(0)} e ${(r.fraca * 3.6).toFixed(0)} km/h`);
    confere('motor ruim solta fumaça', r.fumaca > 3, r.fumaca);
    confere('quebrado apaga e para', r.quebrou[0] && !r.quebrou[1] && Math.abs(r.parou) < 0.4, r.parou.toFixed(2));
    confere('oferece ajuda', /quebrado/.test(r.acoes[1]) && r.menu.length === 3, r.menu.join(' | '));
    confere('dá para empurrar', r.empurrou > 2, r.empurrou.toFixed(1) + ' m');
    confere('batida estraga um pouco, sem quebrar de uma vez', r.bateu[0] > 0.02 && r.bateu[0] < 0.4 && r.bateu[1] > 0.05, r.bateu.map((q) => q.toFixed(2)));
    const pede = async (qual) => {
      await roda((qual) => {
        const v = T.v('fusca');
        v.dano = 1;
        __game.wallet.cents = 5000;
        if (!v.driven) v.enter();
        T.anda(0.2);
        T.faz(v, 'Veículo quebrado');
        T.escolhe(qual);
      }, qual);
      await page.waitForTimeout(3200);
      return roda(() => {
        const g = __game;
        const v = T.v('fusca');
        T.anda(0.5);
        return { d: v.dano, c: g.wallet.cents, a: T.acoes(v), o: g.oficinas.naOficina(v)?.l.id, bate: v.batendo };
      });
    };
    const a = await pede('Remendo');
    confere('remendo na hora', Math.abs(a.d - 0.8) < 0.001 && a.c === 3000, `${a.d.toFixed(2)}, sobraram ${a.c}`);
    const b = await pede('guincho');
    confere('guincho deixa na oficina', b.c === 2000 && b.o && b.a[1] === 'Consertar' && !b.bate, `oficina ${b.o}, ${b.a}`);
  }
  confere('sem erros', !erros.length, erros.slice(0, 3).join(' / '));
  await browser.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
