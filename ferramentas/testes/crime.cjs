// Crime: roubo de veículos, polícia, fuga, prisão, ficha e fama. O jogo anda sem desenhar, para ser rápido.
// uso: node crime.cjs [celular] <roubo|parados|policia|fuga|prisao|salvo> ...   (sem nomes: todos)
// pedaços, para rodar ao mesmo tempo: roubo:1 a roubo:5, parados:lugar, parados:vidro, parados:chave, parados:errar, fuga:carro, fuga:pe, policia:centro, policia:casa, policia:avenida, policia:morro
const { chromium } = require('playwright');

const PARTES = {
  /** Tira o motorista de cada tipo de veículo, com cada reação. */
  async roubo() {
    const r = {};
    const lugar = [[579, -60], [1076, 40], [307, 140]];
    const pega = async (f) => {
      for (let k = 0; k < 3; k++) {
        vai(...lugar[k]);
        for (let i = 0; i < 8; i++) {
          await anda(2);
          const c = g.traffic.cars.filter(f).sort((a, b) => a.dist - b.dist)[0];
          if (c && c.dist < 150) return c;
        }
      }
      return null;
    };
    const casos = [['corre', (c) => c.nome === 'unico' || c.nome === 'golaco'], ['briga', (c) => c.nome === 'fusca' || c.nome === 'kombosa' || c.nome === 'opalino'], ['rende', (c) => c.porte === 'moto'], ['corre', (c) => c.nome === 'ht100' || c.nome === 'ht1600'], ['corre', (c) => c.nome === 'viatura']];
    for (const [reacao, f] of parte ? [casos[parte - 1]] : casos) {
      C.solta(); C.preso = 0; R.larga(); if (g.player.anchor) g.player.standUp();
      let c = await pega(f);
      if (!c && f({ nome: 'viatura' })) { c = g.traffic.cars[0]; const q = c.pecas[0].q; const d = c.d; g.traffic.tira(c); c = g.traffic.cria('viatura', '#e8e5dc', q, 10); void d; await anda(0.2); }
      if (!c) { r[`sem veículo para ${reacao}`] = 1; continue; }
      const { nome } = c, p = c.group.position, l = [Math.cos(c.rumo), -Math.sin(c.rumo)];
      vai(p.x + l[0] * 1.9, p.z + l[1] * 1.9, 0);
      await anda(0.1);
      const cars = g.traffic.cars.length;
      R.forca = reacao;
      const v = R.tomaDe(c);
      if (!v) { r[`${nome} não deixou`] = 1; continue; }
      const y = v.position.y;
      await anda(3.2);
      const w = R.vitimas[0];
      if (nome === 'viatura') {
        confere(C.nivel >= 3 && v.driven, 'roubar a viatura dá 3 estrelas', [C.nivel, v.driven]);
        await anda(2);
        confere(P.oficiais.length + (C.cena || C.preso ? 1 : 0) > 0, 'o policial tirado do carro vai atrás', P.oficiais.length);
      } else if (reacao === 'briga') {
        confere(!v.driven && !g.player.anchor && v.portaAberta > 0.8, `${nome}: quem briga faz descer, com a porta aberta`, [v.driven, v.portaAberta]);
        await anda(1.2);
        confere(w && w.brigando && w.q.longe(g.player.feet()) < 1.6, 'o motorista vem para cima', w && w.q.longe(g.player.feet()));
        await anda(3);
        const bateu = w.acertou;
        confere(bateu > 0, 'e acerta quem não se defende', bateu);
        for (let i = 0; i < 3; i++) { for (let k = 0; k < 40 && !R.pode(); k++) await anda(0.1); R.empurra(w); await anda(0.9); }
        await anda(1);
        confere(!w.brigando && w.levou === 3, 'três empurrões e ele desiste', w.levou);
        v.entra();
        await anda(3);
        confere(v.driven && !v.cena && !v.portaAberta, 'depois dá para entrar no carro', [v.driven, !!v.cena, v.portaAberta]);
      } else {
        await anda(1.4);
        confere(v.driven && !v.cena, `${nome}: assumiu o volante`, [v.driven, !!v.cena]);
        confere(w && w.q.raiz.position.y > p.y - 0.5, 'o motorista ficou em cima da rua');
        const d = w ? w.q.longe(v.position) : 99;
        await anda(2);
        if (reacao === 'corre') confere(!w || w.q.longe(v.position) > d + 4, 'e saiu correndo', w && [d, w.q.longe(v.position)]);
        else confere(w && w.q.longe(v.position) > 1.4, 'e se afastou de mãos para cima', w && w.q.longe(v.position));
      }
      confere(Math.abs(v.position.y - y) < 0.4 && C.roubados.has(v), `${nome}: parado no lugar certo`);
      confere(C.denuncias.length > 0 || C.nivel > 0, 'a vítima chamou a polícia', [C.denuncias.length, C.nivel]);
      r[nome] = reacao;
      // e anda
      if (v.driven) { const a = v.position.clone(); tecla('KeyW', true); await anda(2.5); tecla('KeyW', false); confere(v.position.distanceTo(a) > 3 || Math.abs(v.speed) < 0.3, `${nome}: anda`, v.position.distanceTo(a)); v.speed = 0; }
      confere(C.roubados.size <= 3, 'guarda no máximo três');
      void cars;
    }
    return r;
  },

  /** Carros no meio-fio: lugar certo, vidro, alarme e chave mestra. */
  async parados() {
    const r = { vistos: 0, tentativas: [] };
    const quer = (q) => !parte || parte === q;
    if (quer('lugar')) for (const [x, z] of [[579, -60], [1076, 40], [307, 140], [0, 60]]) {
      vai(x, z);
      await anda(10);
      const l = g.traffic.estacionados;
      r.vistos += l.length;
      for (const p of l) {
        const via = g.cityData.viaAt(p.onde.x, p.onde.z, 1);
        confere(p.onde.y > g.cityData.heightAt(p.onde.x, p.onde.z) - 0.1, 'carro parado em cima da rua');
        if (via && Math.abs(via.d) < via.via.pista / 2 - 0.9 && !g.cityData.inPrototype(p.onde.x, p.onde.z)) confere(false, `parado no meio da pista: ${p.nome}`, [p.onde.x, p.onde.z, via.d, via.via.pista]);
      }
    }
    if (quer('lugar')) confere(r.vistos >= 12, 'há carros parados nas ruas', r.vistos);
    // quebra o vidro de um, abre outro com a chave
    const chega = async () => {
      const p = [...R.meus].find((q) => q.nome !== 'titania125' && q.nome !== 'popinha') ?? [...R.meus][0];
      const l = [Math.cos(p.rumo), -Math.sin(p.rumo)];
      vai(p.onde.x + l[0] * 1.6, p.onde.z + l[1] * 1.6, 0);
      g.player.facing = Math.atan2(-l[0], -l[1]);
      await anda(0.4);
      return p;
    };
    if (quer('vidro')) {
    vai(579, -60);
    await anda(10);
    const p = await chega();
    confere(R.parado.p === p, 'dá para mexer no carro parado', g.ix.current && g.ix.current.name);
    let n = 0;
    while (g.traffic.estacionados.includes(p) && n < 9) { R.quebra(p); n++; await anda(0.6); }
    confere(!g.traffic.estacionados.includes(p) && n >= 1 && n <= 6, `vidro do ${p.nome} em ${n} pancadas`);
    await anda(3.6);
    confere(g.garage.driving && C.roubados.has(g.garage.driving), 'entrou no carro do vidro quebrado');
    r.tentativas.push([p.nome, n]);
    g.garage.driving.leave();
    C.solta();
    }
    if (quer('chave')) {
    vai(579, -60);
    await anda(10);
    g.wallet.addItem('chave_mestra', 2);
    const q = await chega();
    R.destranca(q);
    confere(C.tela.aberta && C.escolhendo, 'abriu a tela da fechadura');
    for (let i = 0; i < 1500 && C.tela.aberta; i++) { await anda(1 / 30); C.tela.acertaPino(); }
    confere(!C.tela.aberta, 'a fechadura abre acertando os pinos');
    await anda(3.6);
    confere(g.garage.driving && C.roubados.has(g.garage.driving) && C.sabeAChave, 'entrou sem quebrar nada', q.nome);
    g.garage.driving.leave();
    C.solta();
    }
    if (quer('errar')) {
    // errar três vezes gasta a chave
    vai(579, -60);
    await anda(10);
    const s = await chega();
    g.wallet.addItem('chave_mestra');
    const antes = g.wallet.count('chave_mestra');
    R.destranca(s);
    for (let i = 0; i < 300 && C.tela.aberta; i++) { await anda(1 / 30); if (i % 12 === 0 && Math.abs(C.tela.onde.h() - C.tela.onde.alvo) > 0.2) C.tela.bate?.(true); }
    confere(!C.tela.aberta && g.wallet.count('chave_mestra') === antes - 1 && g.traffic.estacionados.includes(s), 'errando, a chave quebra e o carro fica fechado', [antes, g.wallet.count('chave_mestra')]);
    }
    return r;
  },

  /** A viatura acha quem está a pé em vários lugares, e prende. */
  async policia() {
    const r = {};
    for (const [nome, x, z] of [['centro', 579, -60], ['casa', 0, 14], ['avenida', 1076, 40], ['morro', -300, 330]].filter((q) => !parte || q[0] === parte)) {
      C.solta(); C.preso = 0;
      const onde = C.m.rotas.perto(x, z);
      vai(onde.x, onde.z);
      await anda(1);
      C.sobe(1, g.player.position);
      let preso = 0, pulo = 0;
      const antes = new Map();
      await anda(60, (t) => {
        for (const v of P.viaturas) {
          const o = antes.get(v);
          if (o && Math.hypot(v.x - o[0], v.z - o[1]) > 1.1) pulo++;
          antes.set(v, [v.x, v.z]);
          if (Math.abs(v.y - g.cityData.heightAt(v.x, v.z)) > 0.9) pulo++;
        }
        if (C.cena || C.preso) { preso = t; return true; }
        // (sumiu da vista: aqui interessa ela chegar)
        C.sumido = Math.min(C.sumido, 5);
      });
      confere(preso > 0, `${nome}: a polícia chegou e prendeu`, [P.viaturas.map((v) => [Math.round(v.longe(g.player.position)), v.v, v.desceu]), P.oficiais.length]);
      confere(!pulo, `${nome}: viatura sem dar pulo`, pulo);
      r[nome] = Math.round(preso);
      for (let k = 0; k < 120 && !g.servicos.interiores.dentro; k++) { await espera(40); await anda(0.25); }
      await anda(0.5);
      confere(C.preso > 0 && g.servicos.interiores.dentro, `${nome}: foi para a cela`);
      C.preso = 0;
      g.escolha.close();
      g.servicos.interiores.volta();
      await espera(100);
    }
    return r;
  },

  /** Fugir: dirigindo pela rede de ruas com três estrelas, e escondido até as estrelas apagarem. */
  async fuga() {
    const r = {};
    if (parte !== 'pe') {
    const v = g.garage.list.find((q) => q.id === 'unico');
    vai(579, -60);
    await anda(2);
    const rot = C.m.rotas;
    const a = rot.perto(579, -60);
    v.place(g.player.position.clone().set(a.x, g.cityData.heightAt(a.x, a.z) + 0.1, a.z), 0);
    v.enter();
    v.litros = 40;
    C.sobe(3, v.position);
    // quem joga anda pelas ruas a 13 m/s, como um bom motorista
    const c = rot.entre(a, rot.perto(1450, 900), null);
    let s = 0, k = 0, maxV = 0, perto = 1e9, parou = 0, dentro = 0;
    await anda(40, () => {
      if (C.cena || C.preso) return true;
      s += 13 / 30;
      // (PASSOS=1: onde anda cada viatura)
      if (Math.round(s * 30) % 780 < 13) console.log('PASSO', Math.round(s / 13), C.visto, P.viaturas.map((w) => `${Math.round(w.longe(v.position))}m ${w.v.toFixed(0)} ${w.parada.toFixed(0)}${w.embora ? ' embora' : ''}`).join(' | '));
      while (k < c.pts.length - 2 && c.l[k + 1] < s) k++;
      if (k >= c.pts.length - 2) return true;
      const [p, q] = [c.pts[k], c.pts[k + 1]], f = Math.min(1, (s - c.l[k]) / (c.l[k + 1] - c.l[k]));
      const [x, z] = [p.x + (q.x - p.x) * f, p.z + (q.z - p.z) * f];
      v.place(v.position.clone().set(x, g.cityData.heightAt(x, z) + 0.05, z), Math.atan2(q.x - p.x, q.z - p.z));
      v.speed = 13;
      maxV = Math.max(maxV, P.viaturas.length);
      for (const w of P.viaturas) { perto = Math.min(perto, w.longe(v.position)); if (w.v > 3) parou++; }
      if (P.viaturas.some((w) => w.longe(v.position) < 40)) dentro++;
    });
    r.perseguido = { viaturas: maxV, perto: +perto.toFixed(1), segundosNaCola: Math.round(dentro / 30), nivel: C.nivel, preso: !!C.preso };
    confere(maxV >= 2 && maxV <= 4 && perto < 20 && parou > 100, 'as viaturas perseguem o carro', r.perseguido);
    confere(!C.preso && !C.cena, 'correndo, não é pego');
    v.speed = 0; v.leave();
    }
    if (parte === 'carro') return r;
    // escondido: longe de todo mundo
    C.nivel = 2; C.sumido = 0; P.limpa();
    vai(-300, 330);
    C.ultimo.set(1076, 0, 40);
    let some = 0;
    await anda(60, (t) => { if (!C.nivel) { some = t; return true; } });
    confere(some > 15 && some < 40, 'escondido, as estrelas apagam', some);
    r.despistou = Math.round(some);
    // ligaram do orelhão: a polícia vem depois
    const p = g.player.position.clone();
    C.denuncia(p, 8, true);
    let veio = 0;
    await anda(20, (t) => { if (C.nivel) { veio = t; return true; } });
    confere(veio > 3 && veio < 14, 'a ligação demora e a polícia vem', veio);
    // porta fechada com a polícia olhando
    C.visto = true;
    confere(C.barra().length > 0, 'com a polícia olhando ninguém abre a porta');
    C.solta();
    confere(!C.barra(), 'e depois abre');
    confere(!P.viaturas.length && !P.oficiais.length, 'a rua volta ao normal');
    return r;
  },

  /** Cela, fiança, pena, advogada e o que a ficha fecha. */
  async prisao() {
    const I = g.servicos.interiores;
    g.wallet.cents = 100000;
    C.praCela(3);
    await anda(0.5);
    const p0 = g.player.position.clone();
    tecla('KeyW', true); await anda(2); tecla('KeyW', false); tecla('KeyD', true); await anda(2); tecla('KeyD', false);
    confere(g.player.position.distanceTo(p0) < 3, 'as grades seguram', g.player.position.distanceTo(p0));
    await anda(2);
    confere(g.escolha.isOpen, 'o escrivão pergunta o que fazer');
    confere(document.querySelectorAll('.opcao').length === 3, 'três escolhas na cela');
    const f = C.fianca;
    clica('Pagar');
    await espera(1100); await anda(0.3);
    confere(!C.preso && C.ficha === 1 && g.wallet.cents === 100000 - f && !I.dentro, 'pagou a fiança: na rua, com a ficha suja', [C.preso, C.ficha, g.wallet.cents]);
    confere(C.semEmprego.length > 0, 'com a ficha suja não há emprego novo');
    await espera(1500);
    C.noBalcao()[0].run();
    clica('Contratar');
    confere(C.ficha === 0 && !C.semEmprego, 'a advogada limpa a ficha', C.ficha);
    // cumprir a pena
    C.ficha = 2;
    const m = g.clock.minutes;
    g.needs.fome = 90;
    C.praCela(2);
    await anda(2.2);
    clica('Cumprir');
    await espera(1100); await anda(0.3);
    confere(!C.preso && C.ficha === 0 && g.clock.minutes - m > 700 && g.needs.fome >= 40, 'cumpriu 12 horas: ficha limpa', [C.ficha, g.clock.minutes - m, g.needs.fome]);
    C.reputacao = 20;
    confere(C.semFiado.length > 0 && C.semEmprego.length > 0, 'com fama ruim: sem fiado e sem emprego');
    // o carro roubado é apreendido
    await espera(1500);
    // (o clique do teste é mais rápido do que o de gente: soltar o mouse pausou o jogo)
    const volta = () => document.body.classList.contains('parado') && g.menu.confirma();
    volta();
    vai(579, -60);
    const v = R.nasce('fusca', '#c9b88f', g.player.position.clone(), 0, true);
    v.enter();
    C.nivel = 1;
    C.prende();
    confere(C.filmando && C.preso === 1 && !g.escolha.isOpen && !C.lendo, 'a cena da prisão começa, e já está preso', [C.preso, g.escolha.isOpen, C.lendo]);
    const etapas = new Set();
    let sozinho = 0, junto = null, porta = 0;
    for (let k = 0; k < 900 && C.filmando; k++) {
      await anda(0.034);
      const q = C.cena;
      if (!q) break;
      etapas.add(q.etapa);
      if (q.etapa === 'leva' || q.etapa === 'entra') porta = Math.max(porta, q.tampa);
      if (q.etapa === 'fecha') junto = q.pes().distanceTo(q.grupo.position);
      if (!g.input.mudo) sozinho++;
      if (q.etapa === 'escuro') await espera(40);
    }
    confere([...etapas].join() === 'rende,algema,leva,entra,fecha,parte,escuro,cela', 'mãos para cima, algema, viatura, escuro e cela', [...etapas]);
    confere(porta === 1 && junto < 2, 'vai no porta-malas da viatura', [porta, junto]);
    confere(sozinho < 3, 'na cena os botões não mexem em nada', sozinho);
    confere(I.dentro && !g.player.anchor && !document.body.classList.contains('no-cinema') && g.scene.children.every((o) => o.name !== 'viatura da prisão'), 'acaba solto dentro da cela, sem sobrar nada na rua');
    confere(C.preso === 1 && !g.garage.list.includes(v) && !C.roubados.size, 'o carro roubado foi apreendido', [C.preso, C.roubados.size]);
    // a cela: gente presa, com quem dá para falar, e banco para sentar
    g.escolha.close(); C.menuEm = 0;
    const p = I.dentro, { W, D } = p.o;
    const poe = async (x, z, f) => { g.player.teleport(p.em(x, 0.9, z)); g.player.facing = f; await anda(0.4); };
    await poe(W / 2 - 0.8, -D + 1.2, Math.PI);
    const diz = () => document.querySelector('.hud-toast').textContent;
    confere(g.ix.current && g.ix.current.name === 'Preso', 'dá para falar com quem está preso', g.ix.current && g.ix.current.name);
    const falas = new Set();
    for (let k = 0; k < 7; k++) { p.cena.itens.find((i) => i.name === 'Preso').actions()[0].run(); falas.add(diz()); }
    confere(falas.size === 7, 'e ele tem o que contar', [...falas]);
    confere(p.pessoas.filter((q) => q.modelo && q.modelo.group.visible && Math.abs(q.o.pos.z - p.em(0, 0, -D + 0.3).z) < 0.1).length === 1, 'sempre uma pessoa só no banco');
    for (const b of p.cena.itens.filter((i) => i.name === 'Banco da cela')) {
      await poe(W / 2 - 2.0, -D + 1.6, Math.PI);
      b.actions()[0].run(); await anda(0.5);
      confere(g.player.anchor && g.player.anchor.kind === 'sit', 'senta no banco da cela');
      tecla('KeyW', true); await anda(0.4); tecla('KeyW', false);
      const q = g.player.position;
      confere(!g.player.anchor && Math.abs(q.x - p.em(W / 2 - 1.5, 0, 0).x) < 1.5 && q.z < p.em(0, 0, -D + 2.8).z, 'levanta e continua dentro da cela', [q.x, q.z]);
    }
    // de novo, pulando a cena em vários pontos
    for (const t of [0.3, 5, 9.3]) {
      C.preso = 0; I.volta(); await espera(2300); volta(); vai(579, -60); await anda(0.2);
      C.nivel = 2; C.prende(); await anda(t);
      C.pulaCena(); await anda(0.3);
      confere(!C.filmando && I.dentro && C.preso === 2 && !g.player.anchor && g.garage.list, `pula a cena aos ${t} s e já está na cela`, [C.filmando, C.preso]);
    }
    g.escolha.close();
    C.preso = 0; I.volta();
    return { fianca: f };
  },

  /** Salvar com carro roubado, desmanche, e salvar preso. */
  async salvo() {
    vai(579, -60);
    const inicio = g.garage.list.length;
    const v = R.nasce('golaco', '#a01818', g.player.position.clone().add({ x: 3, y: -0.8, z: 0 }), 1, true);
    await anda(0.5);
    v.pinta('#112233');
    C.ficha = 2; C.reputacao = 33;
    const j = g.salvo.foto();
    const onde = v.position.clone();
    C.some(v);
    C.ficha = 0;
    g.salvo.aplica(j);
    const w = g.garage.list.find((q) => q.id === v.id);
    confere(w && w !== v && w.modeloId === 'golaco' && w.cor === '#112233' && w.position.distanceTo(onde) < 0.5, 'o carro roubado volta com cor e lugar', w && [w.modeloId, w.cor, w.position.distanceTo(onde)]);
    confere(C.ficha === 2 && C.reputacao === 33, 'a ficha e a fama voltam');
    await anda(0.3);
    confere(!C.roubados.get(w).quente, 'pintado de outra cor, ninguém reconhece');
    // desmanche
    g.clock.minutes = 1440 + 600;
    await anda(0.2);
    vai(-262, 273);
    w.place(g.player.position.clone().set(-266, g.cityData.heightAt(-266, 273) + 0.05, 273), 0);
    await anda(0.3);
    const a = C.noDesmanche(w);
    confere(a && /Vender/.test(a.label), 'o desmanche compra', a && a.label);
    const antes = g.wallet.cents;
    await espera(300);
    a.run();
    await espera(2100);
    confere(g.wallet.cents > antes && !g.garage.list.includes(w), 'vendeu', (g.wallet.cents - antes) / 100);
    // salvo na cela: volta para a cela
    C.praCela(2);
    await anda(0.3);
    const q = g.salvo.foto();
    C.preso = 0; g.servicos.interiores.volta();
    await espera(2300);
    g.salvo.aplica(q);
    await anda(0.5);
    confere(C.preso === 2 && g.servicos.interiores.dentro, 'quem salvou preso continua preso', C.preso);
    // salvou no meio da cena da prisão: abre já na cela, sem a cena
    C.preso = 0; g.escolha.close(); g.servicos.interiores.volta();
    await espera(2300);
    vai(579, -60);
    C.nivel = 3; C.prende();
    await anda(5);
    const meio = g.salvo.foto();
    g.salvo.aplica(meio);
    await anda(0.5);
    confere(C.preso === 3 && !C.filmando && g.servicos.interiores.dentro && !document.body.classList.contains('no-cinema'), 'salvo no meio da cena: abre na cela', [C.preso, C.filmando]);
    // jogo antigo, sem a parte do crime
    delete q.partes.crime; delete q.partes.roubados;
    g.salvo.aplica(q);
    await anda(0.5);
    confere(!C.preso && !C.ficha && C.reputacao === 50 && g.garage.list.length === inicio, 'jogo salvo antigo abre limpo', [C.preso, C.ficha, C.reputacao, g.garage.list.length, inicio]);
    return {};
  },
};

(async () => {
  const args = process.argv.slice(2);
  const cel = args[0] === 'celular';
  if (cel) args.shift();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let ruim = 0;
  for (const q of args.length ? args : Object.keys(PARTES)) {
    const [nome, parte = ''] = q.split(':');
    const page = await (await browser.newContext({ viewport: { width: 640, height: 300 }, isMobile: cel, hasTouch: cel })).newPage();
    const erros = [];
    // PASSOS=1 mostra cada conferência com o tempo
    let t0 = Date.now();
    if (process.env.PASSOS) page.on('console', (m) => m.text().startsWith('PASSO') && console.log(((Date.now() - t0) / 1000).toFixed(1), m.text()));
    page.on('pageerror', (e) => erros.push(`${e.message} ${(e.stack || '').split('\n').slice(1, 4).join(' | ')}`.slice(0, 400)));
    await page.goto(process.env.URL_JOGO || 'http://localhost:4173/');
    await page.waitForFunction(() => window.__game, null, { timeout: 90000 });
    await page.click('#hud-overlay');
    await page.waitForTimeout(400);
    t0 = Date.now();
    await page.evaluate(() => {
      const g = (window.g = window.__game);
      Object.assign(window, { C: g.crime, R: g.crime.roubo, P: g.crime.policia, falhas: [] });
      C.explicou = true;
      g.needs.update = () => undefined;
      g.renderer.render = () => undefined;
      let cb = null, now = performance.now();
      window.requestAnimationFrame = (f) => ((cb = f), 1);
      window.espera = (ms) => new Promise((s) => setTimeout(s, ms));
      window.anda = async (s, cada) => {
        for (let k = 0; !cb && k < 300; k++) await espera(10);
        for (let i = 0; i < Math.round(s * 30); i++) {
          if (!cb) throw new Error('o jogo parou');
          const f = cb;
          cb = null;
          f((now += 33.34));
          if (cada?.(i / 30)) return;
          if (i % 45 === 0) await espera(0);
        }
      };
      window.vai = (x, z, yaw = 0) => {
        if (g.player.anchor) g.player.standUp();
        g.city.prime(x, z);
        g.physics.step();
        g.player.teleport(g.player.position.clone().set(x, g.cityData.pisoEm(x, z) + 1, z));
        g.player.facing = yaw;
      };
      window.confere = (ok, que, mais) => { console.log('PASSO', ok ? 'ok' : 'RUIM', que); if (!ok) falhas.push(`${que}${mais === undefined ? '' : ` ${JSON.stringify(mais)}`}`); };
      window.tecla = (code, desce) => window.dispatchEvent(new KeyboardEvent(desce ? 'keydown' : 'keyup', { code, bubbles: true }));
      window.clica = (t) => { const b = [...document.querySelectorAll('.opcao button')].find((q) => q.textContent === t); confere(b, `botão ${t}`); b?.click(); };
    });
    let r;
    try {
      r = await page.evaluate(`(async () => { const f = { ${PARTES[nome].toString()} }; return f.${nome}(); })()`.replace('(async () => {', `(async () => { const parte = '${parte}';`));
    } catch (e) {
      erros.push(e.message.slice(0, 500));
    }
    const falhas = await page.evaluate(() => falhas);
    const bom = !falhas.length && !erros.length;
    if (!bom) ruim++;
    console.log(`${bom ? 'ok  ' : 'RUIM'} crime ${q} (${((Date.now() - t0) / 1000).toFixed(0)} s)`, JSON.stringify(r), ...falhas.map((f) => `\n     - ${f}`), ...erros.map((f) => `\n     erro: ${f}`));
    await page.close();
  }
  await browser.close();
  process.exit(ruim ? 1 : 0);
})();
