// Postos e gasolina: gasto, reserva, tanque seco, empurrar, galão, guincho, abastecer (cena inteira e
// pulando), dinheiro que não dá, posto fechado e jogo salvo.
// uso: node postos.cjs [cena | seco | veiculos N/M] (sem nada: cena e seco)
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
      posto: (id) => g.postos.postos.find((u) => u.p.id === id),
      v: (id) => g.pega(id),
      /** Anda `s` segundos do jogo com um botão apertado (ou nenhum). */
      anda(s, anda = [0, 0]) {
        const input = { ...g.input, move: () => ({ x: anda[0], y: anda[1] }), isDown: () => false, justPressed: () => false, apertou: () => false };
        Object.setPrototypeOf(input, Object.getPrototypeOf(g.input));
        for (let i = 0; i < s * 60; i++) {
          for (const v of g.garage.list) if (v.driven || v.empurrando) v.step(1 / 60, input, 1);
          g.physics.step();
          g.garage.syncVisual(1 / 60);
          g.player.syncVisual(1);
          g.postos.update(1 / 60, input);
          g.postos.camera(1 / 60);
        }
      },
      encosta(v, id) {
        g.postos.guincha(v, T.posto(id));
        if (!v.driven) v.enter();
        T.anda(0.3);
      },
      acoes: (v) => v.item.actions().map((a) => a.label),
      escolhe(texto) {
        const o = [...document.querySelectorAll('.escolha .opcao')].find((q) => q.textContent.includes(texto));
        if (!o) return false;
        o.querySelector('button').click();
        return true;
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
      g.wallet.cents = 5000;
      v.litros = 10;
      T.encosta(v, 48);
      out.acoes = T.acoes(v);
      v.item.actions()[1].run();
      out.menu = [...document.querySelectorAll('.escolha .opcao')].map((q) => q.textContent);
      T.escolhe('20,00');
      out.cobrou = [g.wallet.cents, v.litros];
      out.mudo = g.postos.filmando && v.preso && document.body.classList.contains('no-cinema');
      const antes = v.position.clone();
      let s = 0;
      while (g.postos.filmando && s < 60) {
        T.anda(1 / 60, [0, 1]);
        s += 1 / 60;
        if (g.postos.filmando) out.andou = Math.hypot(v.position.x - antes.x, v.position.z - antes.z);
      }
      out.durou = s;
      out.solto = !v.preso && !document.body.classList.contains('no-cinema') && v.driven;
      out.depois = [g.wallet.cents, v.litros];
      // de novo, pulando no meio
      T.anda(1);
      v.item.actions()[1].run();
      T.escolhe('5,00');
      T.anda(6);
      const no = g.postos.cena?.etapa;
      document.querySelector('.cinema button').click();
      T.anda(0.1);
      out.pulou = [no, g.postos.filmando, v.preso, g.wallet.cents];
      // sem dinheiro
      g.wallet.cents = 100;
      const l = v.litros;
      v.item.actions()[1].run();
      T.escolhe('10,00');
      out.semDinheiro = [g.postos.filmando, g.wallet.cents, v.litros - l];
      // cheio
      v.litros = v.tanque.litros;
      out.cheio = T.acoes(v);
      return out;
    });
    confere('parado na bomba dá para abastecer', r.acoes[1] === 'Abastecer', r.acoes);
    confere('as quatro opções', r.menu.length === 4 && r.menu[3].includes('Completar'), r.menu.length);
    confere('cobra e enche na hora da escolha', r.cobrou[0] === 3000 && Math.abs(r.cobrou[1] - 10 - 2000 / 210) < 0.1, r.cobrou);
    confere('a cena prende o carro e esconde a tela', r.mudo);
    confere('a cena acaba sozinha', r.durou > 12 && r.durou < 35, r.durou.toFixed(1) + ' s');
    confere('o carro não sai do lugar na cena', r.andou < 0.05, r.andou);
    confere('depois da cena tudo volta', r.solto && r.depois[0] === 3000);
    confere('pular no meio da cena', r.pulou[0] && !r.pulou[1] && !r.pulou[2] && r.pulou[3] === 2500, r.pulou);
    confere('sem dinheiro não abastece', !r.semDinheiro[0] && r.semDinheiro[1] === 100 && r.semDinheiro[2] === 0, r.semDinheiro);
    confere('tanque cheio avisa', r.cheio[1] === 'Tanque cheio', r.cheio);
    const f = await roda(() => {
      const g = __game;
      const out = { fechado: [] };
      const v = g.garage.driving;
      v.litros = 5;
      for (const [id, h] of [[48, 3], [142, 3], [142, 10]]) {
        g.clock.minutes = h * 60;
        T.encosta(v, id);
        out.fechado.push(T.acoes(v)[1]);
      }
      return out;
    });
    confere('24 horas só no Oeste', f.fechado.join() === 'Abastecer,Posto fechado,Abastecer', f.fechado);
  }

  if (so === 'veiculos') {
    // cada veículo com tanque passa pela cena inteira, com o bico na boca do tanque dele
    const ids = ['fusca', 'magrelaMotor', 'cinquentinha', 'popinha', 'titania125', 'titania150', 'trovao', 'motoGas', 'motoAgua', 'unico', 'golaco', 'kombosa', 'opalino', 'santino', 'viatura', 'ambulancia', 'ht100', 'bombeiros', 'ht1600', 'carreta', 'circular', 'escolar', 'lancha', 'jetski', 'helicoptero'].filter((_, i) => i % partes === parte - 1);
    for (const id of ids) {
      const r = await roda((id) => {
        const g = __game;
        const v = T.v(id);
        const casa = [v.position.clone(), v.heading];
        g.clock.minutes = 600;
        g.wallet.cents = 90000;
        v.litros = v.tanque.litros * 0.2;
        T.encosta(v, 48);
        const a = v.item.actions()[1];
        a.run();
        T.escolhe('Completar');
        let s = 0;
        let mao = 9;
        let bico = 9;
        while (g.postos.filmando && s < 60) {
          T.anda(0.25);
          s += 0.25;
          const c = g.postos.cena;
          if (c?.etapa !== 'enche') continue;
          bico = c.uso.bico.position.distanceTo(c.boca);
          mao = Math.min(mao, c.f.modelo.palma('direita').distanceTo(c.boca));
        }
        const out = { a: a.label, s, bico, mao, cheio: v.cheio, volta: v.driven && !v.preso };
        T.anda(3);
        out.volta = v.driven && !v.preso;
        v.sai();
        T.anda(3);
        g.player.standUp();
        v.place(...casa);
        return out;
      }, id);
      confere(id, r.a === 'Abastecer' && r.s < 45 && r.bico < 0.01 && r.mao < 0.4 && r.cheio > 0.99 && r.volta, `${r.s} s, mão a ${r.mao.toFixed(2)} m${r.volta ? '' : ', NÃO VOLTOU'}`);
    }
  }

  if (!so || so === 'seco') {
    const r = await roda(() => {
      const g = __game;
      const out = {};
      const v = T.v('fusca');
      const V = v.position.constructor;
      // um trecho reto da avenida perto do posto
      const d = g.cityData;
      const via = d.vias.find((q) => q.id === 'av_quinze') ?? d.vias[0];
      const q = { x: 0, z: 0, dx: 0, dz: 0 };
      d.viaPoint(via, via.s[via.s.length - 1] * 0.5, q);
      g.city.prime(q.x, q.z);
      v.enter();
      v.place(new V(q.x, d.heightAt(q.x, q.z) + 0.1, q.z), Math.atan2(q.dx, q.dz));
      v.litros = v.tanque.litros * 0.125;
      const l0 = v.litros;
      T.anda(6, [0, 1]);
      out.gastou = l0 - v.litros;
      out.rodou = v.speed;
      v.litros = 0.0001;
      T.anda(1, [0, 1]);
      out.seco = [v.seco, v.ligado];
      T.anda(14, [0, 1]);
      out.parou = v.speed;
      out.acoes = T.acoes(v);
      v.item.actions()[1].run();
      out.menu = [...document.querySelectorAll('.escolha .opcao')].map((o) => o.textContent.slice(0, 30));
      const de = v.position.clone();
      T.escolhe('Empurrar');
      T.anda(3);
      out.empurrando = v.empurrando;
      T.anda(5, [0, 1]);
      out.empurrou = v.position.distanceTo(de);
      out.parar = T.acoes(v)[0];
      v.paraDeEmpurrar();
      T.anda(0.5);
      out.livre = !v.empurrando && !g.player.anchor;
      return out;
    });
    confere('andando gasta', r.gastou > 0 && r.gastou < 1, r.gastou.toFixed(3) + ' L');
    confere('sem gasolina o motor apaga e o carro para', r.seco[0] && !r.seco[1] && Math.abs(r.parou) < 0.4, r.parou.toFixed(2));
    confere('oferece ajuda', /Sem gasolina/.test(r.acoes[1]) && r.menu.length === 3, r.menu.join(' | '));
    confere('empurra na direção', r.empurrando && r.empurrou > 2, r.empurrou.toFixed(1) + ' m');
    confere('para de empurrar', r.parar === 'Parar de empurrar' && r.livre);
    const pede = async (qual) => {
      await roda((qual) => {
        const v = T.v('fusca');
        v.litros = 0;
        __game.wallet.cents = 5000;
        if (!v.driven) v.enter();
        T.anda(0.2);
        v.item.actions()[1].run();
        T.escolhe(qual);
      }, qual);
      await page.waitForTimeout(3200);
      return roda(() => {
        const g = __game;
        const v = T.v('fusca');
        T.anda(0.5);
        return { l: v.litros, c: g.wallet.cents, a: T.acoes(v), d: Math.min(...g.postos.postos.map((u) => Math.hypot(u.p.x - v.position.x, u.p.z - v.position.z))) };
      });
    };
    const g1 = await pede('galão');
    confere('galão', g1.l > 4.5 && g1.c === 3800, `${g1.l.toFixed(1)} L, sobraram ${g1.c}`);
    const g2 = await pede('guincho');
    confere('guincho deixa na bomba', g2.c === 2500 && g2.d < 12 && g2.a[1] === 'Abastecer', `${g2.d.toFixed(1)} m do posto`);
    const s = await roda(() => {
      const g = __game;
      const v = T.v('fusca');
      v.avulso = false; // (o emprestado do teste não é salvo)
      v.litros = 7.5;
      const foto = JSON.parse(JSON.stringify(g.garage.tanques.guarda()));
      v.litros = 1;
      g.garage.tanques.volta(foto);
      const volta = v.litros;
      g.garage.tanques.volta({});
      return [volta, v.litros, g.garage.list.filter((q) => q.tanque && q.seco).length, Object.keys(g.salvo.foto().partes).includes('combustivel')];
    });
    confere('o tanque fica salvo (e o jogo antigo ganha gasolina)', s[0] === 7.5 && s[1] > 5 && s[2] === 0 && s[3], s);
  }
  confere('sem erros', !erros.length, erros.slice(0, 3).join(' / '));
  await browser.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
