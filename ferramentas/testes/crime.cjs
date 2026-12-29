// Crime: roubo de veículos, polícia, fuga, prisão, ficha e fama. O jogo anda sem desenhar, para ser rápido.
// uso: node crime.cjs [celular] <roubo|parados|policia|fuga|prisao|salvo|armas|tiroteio|hospital|missao> ...   (sem nomes: todos)
// pedaços, para rodar ao mesmo tempo: roubo:1 a roubo:5, parados:lugar, parados:vidro, parados:chave, parados:errar, fuga:carro, fuga:pe, policia:centro, policia:casa, policia:avenida, policia:morro, armas:compra, armas:treino, armas:granada, armas:proibido, tiroteio:policia, tiroteio:arma, missao:vizinho, missao:fuga, missao:falha, missao:assalto, missao:loja, missao:avenida, missao:sair, missao:parado, missao:mercadoria, missao:enrosca, missao:carro, missao:trilho, missao:resiste, missao:alvo, missao:dia, missao:carga, missao:cargaruim, missao:x9, missao:x9fim, missao:resgate, missao:final, hospital:casa, hospital:centro, hospital:praia, hospital:morro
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
        // (subir na cabine alta leva 4,6 s, mais o tempo de andar até a porta)
        await anda(2, () => !v.cena);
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
      await anda(20, () => !C.cena); // (a cena termina dentro da cela)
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
    const v = g.pega('unico');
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

  /** Comprar, sacar, mirar, atirar, trocar o pente, jogar granada, e onde não se puxa arma. */
  async armas() {
    const A = C.arsenal, r = {}, I = g.input;
    const B = { x: 132.7, z: -505.7, dx: 0.56, dz: -0.83 };
    const mira = (x, y, z) => { const c = g.traffic.camera.position; g.cam.yaw = Math.atan2(c.x - x, c.z - z); g.cam.pitch = Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z)); };
    const naLinha = async () => { vai(B.x - B.dx * 0.9, B.z - B.dz * 0.9, 0); g.cam.yaw = Math.atan2(-B.dx, -B.dz); g.cam.pitch = -0.05; g.cam.snap(); await anda(0.6); };
    const quer = (q) => !parte || parte === q;
    if (quer('compra')) {
      vai(B.x - B.dx * 3 + 0.83 * -1.2, B.z - B.dz * 3 + 0.56 * -1.2);
      await anda(1);
      A.vendedor.abre();
      confere(document.querySelectorAll('.opcao').length === 7, 'o vendedor mostra as sete');
      confere(document.querySelectorAll('.opcao.apagada').length === 7, 'sem ser do Bonde, tudo fechado', document.querySelectorAll('.opcao.apagada').length);
      C.bonde.entrou = true; C.bonde.feitas = 1;
      A.ganha('pistola', 12);
      A.vendedor.abre();
      confere(document.querySelectorAll('.opcao.apagada').length === 6, 'com a pistola, vende a munição dela', document.querySelectorAll('.opcao.apagada').length);
      g.wallet.cents = 100;
      document.querySelectorAll('.opcao button')[0].click();
      confere(A.balas('pistola') === 12, 'sem dinheiro não leva');
      A.vendedor.abre();
      g.wallet.cents = 1600;
      document.querySelectorAll('.opcao button')[0].click();
      confere(A.balas('pistola') === 36 && g.wallet.cents === 1000, 'comprou munição', [g.wallet.cents, A.balas('pistola')]);
      g.escolha.close();
      A.vendedor.ensina();
      confere(C.lendo, 'e a explicação de como se atira');
      document.querySelector('.placar button, .resultado button, .panel:not(.hidden) .placar-ok')?.click();
      if (C.lendo) g.menu.confirma();
      await anda(0.5);
      if (!A.sacada) A.saca();
      confere(A.sacada, 'com a arma na mão');
      A.ganha('fuzil', 60);
      A.guardaNaCintura();
      const d = JSON.parse(JSON.stringify(C.guarda()));
      A.tem.clear();
      C.volta(d);
      confere(A.tem.get('fuzil').pente === 30 && A.tem.get('pistola').guarda === 24, 'salva e volta com a munição', [...A.tem]);
      const velho = JSON.parse(JSON.stringify(C.guarda()));
      delete velho.armas;
      C.volta(velho);
      confere(!A.tem.size && A.vida.agora === 100, 'jogo salvo antigo abre sem arma e com a vida cheia');
    }
    if (quer('treino')) {
      A.ganha('pistola', 60);
      await naLinha();
      A.saca('pistola');
      await anda(0.5);
      I.press('Mouse2');
      for (let i = 0; i < 5; i++) {
        const n = A.acertos, q = A.extras[i];
        for (let t = 0; t < 6 && A.acertos === n; t++) {
          await anda(0.4, () => void mira(q.x, q.y + 0.065, q.z));
          I.press('Mouse0'); await anda(0.034); I.release('Mouse0');
          await anda(0.25, () => void mira(q.x, q.y + 0.065, q.z));
        }
      }
      I.release('Mouse2');
      confere(A.acertos === 5 && A.treinou, 'as cinco latinhas caem', A.acertos);
      confere(!C.nivel && !C.denuncias.length, 'treinar no morro não chama a polícia');
      await anda(3);
      confere(A.extras.every((q) => q.raio > 0), 'e voltam para o lugar');
      r.acertos = A.acertos;
      // cada arma atira, troca o pente e tem o próprio ritmo
      for (const n of ['pistola', 'mini', 'sub', 'fuzil', 'precisao']) {
        A.tem.delete(n); A.ganha(n, 200);
        A.saca(n);
        await anda(0.5);
        const p0 = A.tem.get(n).pente;
        I.press('Mouse0'); await anda(1.2); I.release('Mouse0');
        r[n] = p0 - A.tem.get(n).pente;
        const g0 = A.tem.get(n).guarda;
        A.trocaPente();
        await anda(4);
        confere(A.tem.get(n).pente === p0 && A.tem.get(n).guarda === g0 - r[n], `${n}: troca o pente`, [...A.tem.get(n).constructor === Object ? Object.values(A.tem.get(n)) : []]);
      }
      confere(r.pistola === 1 && r.precisao === 1 && r.mini > r.sub && r.sub > r.fuzil && r.fuzil > 5, 'cada uma no seu ritmo', r);
    }
    if (quer('granada')) {
      A.ganha('granada', 2); A.ganha('fumaca', 2);
      await naLinha();
      A.saca('granada');
      await anda(0.5);
      let foi = null;
      const e = A.explode.bind(A);
      A.explode = (p) => { foi = p.distanceTo(g.player.feet()); e(p); };
      I.press('Mouse0'); await anda(0.3); I.release('Mouse0');
      await anda(5, () => foi !== null);
      confere(foi > 7 && foi < 35, 'a granada cai longe e explode', foi);
      confere(A.balas('granada') === 1 && A.vida.agora === 100, 'gastou uma e não me feriu');
      A.explode(g.player.feet().add({ x: 2.5, y: 0, z: 0 }));
      confere(A.vida.agora < 60, 'de perto machuca', A.vida.agora);
      A.vida.enche();
      const eu = g.player.feet();
      A.lanca('fumaca', eu.clone().add({ x: 6, y: 1, z: 0 }), eu.clone().set(0, 0.1, 0));
      await anda(5);
      confere(A.nuvens.length === 1 && A.tapa(eu, { x: eu.x + 14, z: eu.z }) && !A.tapa(eu, { x: eu.x - 14, z: eu.z }), 'a fumaça esconde do outro lado', A.nuvens.length);
      await anda(14);
      confere(!A.nuvens.length, 'e acaba');
      r.longe = +foi.toFixed(1);
    }
    if (quer('proibido')) {
      A.ganha('pistola', 30);
      for (const id of [36, 34, 33]) {
        const s = C.m.servicos.find((q) => q.id === id);
        vai(s.x + 6, s.z + 6);
        await anda(0.2);
        confere(!A.saca() && !A.sacada, `perto de ${s.nome} não saca`);
      }
      vai(6, 36);
      await anda(0.3);
      confere(A.saca(), 'na rua saca');
      const s = C.m.servicos.find((q) => q.id === 36);
      vai(s.x + 6, s.z + 6);
      await anda(0.2);
      confere(!A.sacada && A.tem.has('pistola'), 'chegando perto da escola ela volta para a cintura');
      const hosp = C.m.servicos.find((q) => q.id === 33);
      g.servicos.interiores.poe(hosp, hosp.portas[0]);
      await anda(0.2);
      confere(!A.saca(), 'dentro dos prédios também não');
      g.servicos.interiores.volta();
    }
    return r;
  },

  /** Tiro na rua: o povo corre, a polícia vem e atira, um policial cai, a munição some se for preso, o motorista armado. */
  async tiroteio() {
    const A = C.arsenal, r = {};
    A.ganha('pistola', 90);
    if (parte !== 'arma') {
      vai(6, 36);
      await anda(1.5);
      const l = C.m.moradores.lista;
      const p = l.filter((q) => q.modo === 'anda').sort((a, b) => Math.hypot(a.x - 6, a.z - 36) - Math.hypot(b.x - 6, b.z - 36))[0];
      if (p) {
        A.saca('pistola');
        vai(p.x + 1, p.z + 0.6);
        const antes = g.wallet.cents;
        await anda(0.1);
        confere(C.m.moradores.aoLado(p)[0]?.label === 'Assaltar', 'com a arma na mão dá para assaltar');
        A.assalta(p);
        await anda(0.5);
        confere(A.gente.lista.length === 1 && A.gente.lista[0].como === 'assalto' && !l.includes(p), 'a pessoa levanta as mãos');
        await espera(1000);
        confere(g.wallet.cents > antes, 'e entrega o dinheiro', g.wallet.cents - antes);
        await anda(4);
        confere(!A.gente.lista[0] || A.gente.lista[0].como === 'foge', 'e corre');
        confere(C.denuncias.length || C.nivel, 'e chamam a polícia');
      }
      confere(l.every((q) => q !== undefined), 'moradores inteiros');
      A.gente.limpa();
      C.sobe(3, g.player.position);
      let tiros = 0;
      const o = A.atiraEm.bind(A);
      A.atiraEm = (...a) => { tiros++; o(...a); };
      await anda(45, () => A.vida.agora < 80 || C.cena);
      confere(tiros > 1 && A.vida.agora < 100, 'a polícia atira em quem está armado', [tiros, A.vida.agora, P.oficiais.length]);
      r.tiros = tiros;
      const q = P.oficiais[0];
      if (q) {
        const n = P.oficiais.length;
        A.noPolicial(q, 40, g.player.position);
        confere(P.oficiais.includes(q), 'um tiro não derruba');
        A.noPolicial(q, 80, g.player.position);
        confere(P.oficiais.length === n - 1 && A.gente.lista.at(-1).como === 'caido' && C.nivel >= 4, 'dois derrubam, e as estrelas sobem', C.nivel);
        await anda(1);
      }
      if (!C.cena) {
        A.vida.enche();
        C.prende();
        confere(A.tem.has('pistola') && !A.balas('pistola'), 'preso: a polícia fica com a munição', A.balas('pistola'));
        C.pulaCena?.();
      }
    }
    if (parte !== 'policia') {
      if (C.cena) C.cena.larga(), (C.cena = null);
      C.preso = 0; C.solta(); A.vida.enche(); A.gente.limpa();
      if (g.servicos.interiores.dentro) g.servicos.interiores.volta();
      vai(1076, 40);
      let c = null;
      for (let i = 0; i < 8 && !c; i++) { await anda(2); c = g.traffic.cars.filter((k) => ['unico', 'golaco', 'fusca'].includes(k.nome)).sort((a, b) => a.dist - b.dist)[0]; }
      if (c) {
        const p = c.group.position;
        vai(p.x + Math.cos(c.rumo) * 1.9, p.z - Math.sin(c.rumo) * 1.9);
        await anda(0.1);
        R.forca = 'arma';
        const v = R.tomaDe(c);
        let armou = false, feriu = 100;
        await anda(16, () => { armou ||= A.gente.lista.some((q) => q.como === 'atira'); feriu = Math.min(feriu, A.vida.agora); return armou && feriu < 100 && A.gente.lista.every((q) => q.como !== 'atira'); });
        confere(armou, 'o motorista puxa uma arma', [!!v, R.vitimas.length]);
        r.motorista = { armou, vida: feriu };
        const e = A.gente.lista[0];
        if (e) { e.leva(100, g.player.position); await anda(1.5); confere(e.como === 'caido' && e.q.raiz.position.y < g.cityData.heightAt(e.q.x, e.q.z) + 0.6, 'acertado, cai no chão'); }
      }
    }
    return r;
  },

  /** Acabou a vida: "SE LASCOU", ambulância, hospital e alta; pulando ou vendo tudo. */
  async hospital() {
    const A = C.arsenal, r = {};
    const lugares = { casa: [6, 36], centro: [579, -60], praia: [1076, 40], morro: [-300, 330] };
    for (const n of parte ? [parte] : ['casa']) {
      const pula = n !== 'casa';
      vai(...lugares[n]);
      await anda(1);
      A.ganha('pistola', 30);
      g.wallet.cents = n === 'centro' ? 500 : 5000;
      C.sobe(2, g.player.position);
      g.needs.sede = 5;
      A.fere(300, g.player.feet().add({ x: 3, y: 1, z: 2 }));
      confere(C.cena && !C.nivel && !P.viaturas.length, 'caiu: a cena começa e a polícia larga');
      const etapas = [];
      await anda(pula ? 7 : 26, () => { const e = C.cena?.etapa; if (e && e !== etapas.at(-1)) etapas.push(e); return e === 'escuro'; });
      confere(document.querySelector('.se-lascou')?.textContent.includes('SE LASCOU'), 'a tela preta existe');
      const car = C.cena.carro;
      confere(car && C.m.city.data.onCarriageway(car.x, car.z), 'a ambulância para na rua', car);
      if (pula) C.cena.pula();
      else for (let i = 0; i < 80 && C.cena; i++) { await anda(0.4); await espera(40); const e = C.cena?.etapa; if (e && e !== etapas.at(-1)) etapas.push(e); }
      if (!pula) confere(etapas.join() === 'cai,lascou,cuida,sobe,leva,entra,fecha,parte,escuro,cama,alta', 'todas as partes da cena', etapas);
      await anda(0.5);
      const I = g.servicos.interiores.dentro;
      confere(!C.cena && I && I.s.id === 33, 'acorda no hospital', [!!C.cena, I && I.s.id]);
      confere(A.vida.agora === 100 && g.wallet.cents === (n === 'centro' ? 0 : 2000) && g.needs.sede >= 59, 'curado e com a conta paga', [A.vida.agora, g.wallet.cents, g.needs.sede]);
      confere(A.balas('pistola') === 30 && !g.player.anchor, 'com as coisas dele e livre para andar');
      confere(!document.querySelector('.se-lascou') && !document.body.classList.contains('no-cinema'), 'sem sobra na tela');
      const y = g.player.position.y;
      await anda(1);
      confere(Math.abs(g.player.position.y - y) < 0.1, 'de pé no chão do hospital');
      g.servicos.interiores.volta();
      await anda(0.3);
      r[n] = etapas.length;
    }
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
    confere(!C.semEmprego({ id: 'x', x: 0, z: 0 }), 'com a ficha suja ainda se arruma emprego');
    await espera(2400);
    C.noBalcao()[0].run();
    clica('Contratar');
    confere(C.ficha === 0, 'a advogada limpa a ficha', C.ficha);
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
    confere(C.semFiado.length > 0, 'com fama ruim: sem fiado');
    // o carro roubado é apreendido
    await espera(2400);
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
  /** O vizinho, o chefe e as nove missões do Bonde do Mirante, do começo ao fim. */
  async missao() {
    const r = {}, B = C.bonde, A = C.arsenal, I = C.m.interiores;
    const quer = (q) => !parte || parte === q;
    const D = { ponto: [123.5, -501], volta: [134, -494] };
    const fecha = async () => { await espera(250); for (let k = 0; k < 3 && C.lendo; k++) { document.querySelector('.placar:not(.hidden) .placar-ok')?.click(); await anda(0.1); } };
    const pula = async (qual) => {
      // passa a conversa e escolhe a resposta que tem este texto (ou a última)
      for (let k = 0; k < 60 && B.cena; k++) {
        const op = [...document.querySelectorAll('.conversa:not(.hidden) .cv-opcoes button')];
        if (op.length) (op.find((b) => b.textContent.includes(qual)) ?? op.at(-1)).click();
        else document.querySelector('.conversa:not(.hidden) .cv-pular').click();
        await espera(20);
        await anda(0.2);
      }
      confere(!B.cena, 'a conversa acaba');
    };
    /** Na hora da missão, sem esperar o outro dia nem continuar da falha. */
    const naHora = (n) => {
      const h = ['dia', 'dia', 'noite', 'noite', 'dia', 'noite', 'dia', 'dia', 'noite'][n] === 'dia' ? 10 : 20;
      g.clock.minutes = Math.floor(g.clock.minutes / 1440) * 1440 + h * 60;
      C.relogio = g.clock.minutes;
      B.livreEm = 0; B.parou = null;
    };
    const noChefe = async (feitas) => {
      naHora(feitas);
      if (feitas) { B.ouviu = B.entrou = true; B.feitas = feitas; }
      vai(D.ponto[0] + 1.6, D.ponto[1] + 0.6, -1.9);
      await anda(1);
      confere(B.chefe, 'o Corisco está no ponto');
      B.comChefe();
      await anda(0.3);
      confere(B.cena, 'a conversa com o chefe abre');
      await pula('Tô dentro');
      await espera(2300);
      await anda(1);
      confere(B.missao, 'a missão começou');
    };
    const passo = () => (B.missao ? B.missao.i : -1);
    const ate = async (f, s, que) => { const h = () => !B.missao || f(); await anda(s, h); const ok = !!B.missao && f(); confere(ok, que, [passo(), document.querySelector('.missao b').textContent, B.recado]); if (!B.missao) throw new Error(`acabou: ${B.recado} ${!!C.preso} ${!!C.cena} ${C.nivel} ${B.feitas} ` + document.querySelector('.toast, .hud-toast')?.textContent); return ok; };
    /** Leva o carro de uma vez até perto do lugar e anda o resto. */
    const leva = async (x, z, f = 9) => {
      const v = g.garage.driving;
      if (!v) return; // (a missão já acabou e o carro ficou trancado)
      const q = C.m.rotas.perto(x, z), pt = { x: q.x, z: q.z };
      g.city.prime(pt.x, pt.z); g.physics.step();
      v.place(g.player.position.clone().set(pt.x, g.cityData.pisoEm(pt.x, pt.z) + 0.3, pt.z), 0);
      v.speed = 0; g.cam.snap();
      await anda(0.6);
    };
    const some = async () => { C.nivel = 0; C.policia.limpa(); await anda(0.2); };
    const entraNoCarro = async () => {
      confere(passo() === 0, 'primeiro passo: entrar no carro', passo());
      const v = B.carro; confere(v && Math.abs(v.position.y - g.cityData.pisoEm(v.position.x, v.position.z)) < 0.6, 'o carro está no acostamento');
      v.entra();
      await ate(() => passo() === 1, 9, 'entrou no carro');
      await ate(() => passo() === 2, 14, 'a turma entrou no carro');
      confere(B.turma.filter((q) => q.q.raiz.parent === v.group).length === B.turma.filter((q) => q.lado === 'bonde' && q.nome !== 'Corisco').length, 'cada um no seu banco');
      return v;
    };
    const mira = (x, y, z) => { const c = g.traffic.camera.position; g.cam.yaw = Math.atan2(c.x - x, c.z - z); g.cam.pitch = Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z)); };
    g.clock.minutes = Math.floor(g.clock.minutes / 1440) * 1440 + 10 * 60;
    C.relogio = g.clock.minutes;
    if (quer('vizinho')) {
      B.chamou = 0;
      vai(0, 27, -1.5);
      await anda(1.2);
      confere(B.viz, 'o vizinho está na calçada');
      confere(B.viz && B.viz.q.longe(g.player.position) < 6 && B.viz.q.y > -1 && B.viz.q.y < 1, 'perto de casa, no chão', B.viz && B.viz.q.pos);
      confere(document.querySelector('.toast, .hud-toast').textContent.includes('Cadim'), 'ele chama');
      vai(B.viz.q.x + 1.3, B.viz.q.z, -1.5);
      await anda(0.4);
      confere(g.ix.current && g.ix.current.name === 'Cadim', 'dá para conversar', g.ix.current && g.ix.current.name);
      B.comVizinho();
      await anda(0.5);
      confere(B.cena && document.body.classList.contains('no-jogo'), 'abre em tela de conversa');
      await pula('Com quem');
      confere(B.ouviu && g.bigMap.mark && Math.hypot(g.bigMap.mark.x - D.ponto[0], g.bigMap.mark.z - D.ponto[1]) < 2, 'marcou o chefe no mapa', g.bigMap.mark);
      await anda(0.5);
      confere(!g.player.anchor && g.player.root.visible !== undefined && !document.body.classList.contains('no-jogo'), 'e o jogo volta');
      // recusa a missão: entra para o Bonde, mas nada começa
      vai(D.ponto[0] + 1.6, D.ponto[1] + 0.6, -1.9);
      await anda(1.5);
      B.comChefe();
      await anda(0.3);
      await pula('Agora não');
      confere(B.entrou && !B.missao && B.cargo === 'Novato', 'entrou como Novato sem missão', [B.entrou, !!B.missao, B.cargo]);
      await anda(2);
      r.morro = B.morro.size;
      confere(B.morro.size >= 2, 'a turma está no ponto', B.morro.size);
      // salvar e voltar
      B.feitas = 2; B.respeito = 25;
      const d = JSON.parse(JSON.stringify(C.guarda()));
      B.feitas = 0; B.entrou = false;
      C.volta(d);
      confere(B.feitas === 2 && B.entrou && B.respeito === 25 && B.cargo === 'Piloto', 'salva o cargo e as missões', B.guarda());
      delete d.bonde; delete d.lojas;
      C.volta(d);
      confere(!B.entrou && !B.feitas, 'jogo antigo abre sem facção');
    }
    if (quer('fuga')) {
      await noChefe(0);
      const v = await entraNoCarro();
      await leva(566, -110);
      confere(await ate(() => passo() === 3, 3, 'chegou no mercadinho'), 'parou na porta', [v.position.x, v.position.z]);
      await ate(() => B.turma.every((q) => q.como === 'some'), 9, 'os dois entraram na loja');
      confere(passo() === 3, 'espera');
      await ate(() => passo() === 4, 30, 'voltaram e entraram no carro');
      confere(C.nivel >= 2, 'a polícia vem atrás', C.nivel);
      await leva(...D.volta);
      confere(passo() === 4 && B.missao, 'com polícia atrás não vale');
      await some();
      await leva(...D.volta);
      await anda(1);
      confere(!B.missao && B.feitas === 1 && A.tem.has('pistola') && B.cargo === 'Piloto', 'missão cumprida: pistola e cargo', [passo(), B.feitas, [...A.tem.keys()], B.recado, v.position]);
      confere(C.lendo, 'mostra o que ganhou');
      await fecha();
      confere(A.leu, 'e explica como se atira');
      await anda(4);
      confere(!B.turma.length, 'a turma foi embora', B.turma.length);
    }
    if (quer('dia')) {
      // uma missão por dia, a hora certa, o carro trancado que amanhece consertado, e o teste do modo desenvolvedor
      const fala = async () => { vai(D.ponto[0] + 1.6, D.ponto[1] + 0.6, -1.9); await anda(1); B.comChefe(); await anda(0.3); return !!B.cena; };
      const hora = (d, h) => { g.clock.minutes = (Math.floor(g.clock.minutes / 1440) + d) * 1440 + h * 60; C.relogio = g.clock.minutes; };
      const texto = () => [...document.querySelectorAll('.toast, .hud-toast')].map((q) => q.textContent).join(' ');
      B.ouviu = B.entrou = true; B.feitas = 0; B.livreEm = 0;
      hora(0, 21);
      confere(!(await fala()) && !B.missao && B.espere.quando.includes('de dia'), 'de noite não tem missão de dia', [B.espere, texto()]);
      await noChefe(0);
      const v = await entraNoCarro();
      v.dano = 0.5; v.risco = 0.4; v.litros = 5;
      v.speed = 0;
      B.cumpriu();
      await fecha();
      await anda(2);
      confere(!v.driven && !g.player.anchor, 'acabou a missão: desceu do carro');
      confere(g.garage.list.includes(v) && v.item.actions().map((q) => q.label).join() === 'Ver o carro', 'o carro fica trancado', v.item.actions().map((q) => q.label));
      v.entra === undefined || confere(Math.abs(v.dano - 0.5) < 0.05, 'e hoje continua batido', v.dano);
      confere(!(await fala()) && B.espere.fala.includes('Hoje tu já fez a tua parte'), 'no mesmo dia o chefe manda voltar amanhã', B.espere);
      hora(1, 3);
      confere(B.espere && B.espere.quando.startsWith('amanhã'), 'de madrugada ainda é o mesmo dia');
      hora(0, 10);
      confere(!B.espere, 'no outro dia abre', B.espere);
      vai(160, -470); await anda(1);
      confere(B.carro && B.carro.dano === 0 && B.carro.risco === 0 && B.carro.cheio > 0.99, 'e o carro amanhece consertado e de tanque cheio', B.carro && [B.carro.dano, B.carro.cheio]);
      const d = JSON.parse(JSON.stringify(C.guarda()));
      C.volta(d);
      confere(B.feitas === 1 && !B.carro, 'salva sem o carro da turma');
      // o teste do modo desenvolvedor não mexe no jogo
      vai(0, 27); await anda(1);
      const antes = JSON.stringify([B.feitas, g.wallet.cents, Math.floor(g.clock.minutes / 60), [...A.tem.keys()]]);
      confere(!g.dev.a.joga('resiste:0') && B.missao && B.missao.ficha.id === 'resiste' && B.feitas === 3, 'testa a missão 4 direto', [B.feitas, !!B.missao]);
      await anda(1);
      confere(g.clock.hour >= 18 && A.tem.has('sub'), 'com a hora e a arma certas', [g.clock.hour, [...A.tem.keys()]]);
      B.cumpriu();
      await fecha(); await anda(1);
      confere(document.querySelector('.escolha:not(.hidden)')?.textContent.includes('Acabar o teste'), 'no fim pergunta o que fazer');
      clica('Acabar');
      await anda(1);
      confere(JSON.stringify([B.feitas, g.wallet.cents, Math.floor(g.clock.minutes / 60), [...A.tem.keys()]]) === antes && g.player.position.z > 0, 'e o jogo volta como estava', [antes, B.feitas, g.wallet.cents, g.player.position]);
      confere(!g.dev.a.joga('escola:5'), 'abre um capítulo da escola'); await anda(1);
      confere(g.escola.historia.cap === 5 && g.escola.matriculado, 'no capítulo certo', g.escola.historia.cap);
      g.dev.a.acabaTeste(); await anda(1);
      confere(g.escola.historia.cap === 0 && !g.escola.matriculado, 'e a escola volta como estava');
    }
    if (quer('falha')) {
      await noChefe(0);
      const v = await entraNoCarro();
      await leva(566, -110);
      await ate(() => passo() === 3, 3, 'chegou');
      await anda(6);
      await leva(700, -110);
      await anda(1);
      confere(!B.missao && !B.feitas, 'largar a turma faz a missão falhar');
confere(!B.espere, 'e, sem largar o carro, tenta de novo no mesmo dia', B.espere);
      confere(!B.turma.length && !g.minimap.rota && !document.body.classList.contains('em-missao'), 'e limpa tudo da tela');
      if (g.player.anchor) g.player.standUp();
      await noChefe(0);
      confere(B.missao.i === 0 && [...C.roubados.keys()].length <= 3, 'dá para tentar de novo');
      const w = await entraNoCarro();
      w.leave(); vai(w.position.x + 90, w.position.z);
      await anda(3);
      confere(!B.missao && B.espere && B.espere.quando.startsWith('amanhã'), 'largou o carro: só tenta de novo amanhã', [!!B.missao, B.espere]);
      await noChefe(0);
      C.nivel = 2; C.prende();
      await anda(0.6);
      confere(!B.missao, 'ser preso faz falhar');
      void v;
    }
    if (quer('assalto')) {
      A.ganha('pistola', 24); A.leu = true;
      await noChefe(1);
      const v = await entraNoCarro();
      const s = C.m.servicos.find((q) => q.id === 104);
      await leva(s.portas[0].x + 1.5, s.portas[0].z - 6);
      await ate(() => passo() === 3, 3, 'chegou na loja');
      v.sai();
      await ate(() => !g.player.anchor, 4, 'desceu');
      I.poe(s, s.portas[0]);
      await ate(() => passo() === 4, 2, 'entrou');
      confere(I.dentro.s.id === 104, 'na loja certa');
      await anda(0.5);
      confere(B.turma[0].q.raiz.visible && Math.abs(B.turma[0].q.raiz.position.y - I.dentro.origem.y) < 0.3, 'o Piaba está lá dentro');
      confere(A.saca('pistola'), 'dá para sacar na loja', A.naoDa);
      await ate(() => passo() === 5, 2, 'sacou');
      const dono = I.dentro.pessoas.find((q) => q.o.jeito === 'atende');
      const p = I.dentro.em(dono.o.pos.x - I.dentro.origem.x, 0, 0);
      g.player.teleport(p.clone().set(dono.o.pos.x, I.dentro.origem.y + 1, dono.o.pos.z + 2.6));
      await anda(0.4);
      const antes = g.wallet.cents;
      await anda(10, () => { mira(dono.o.pos.x, dono.o.pos.y + 1.2, dono.o.pos.z); return passo() === 6; });
      confere(passo() === 6 && g.wallet.cents >= antes + 4000 && C.loja.alarme >= 2, 'encheu a sacola', [passo(), g.wallet.cents - antes, C.loja.fase, C.loja.enche]);
      confere(dono.manda, 'o dono está rendido');
      const pts = B.missao.r.etapas[6];
      for (let k = 0; k < 3; k++) { const q = pts.alvo(); if (!q) { confere(false, 'sem lugar da mercadoria', k); break; } g.player.teleport(p.clone().set(q.x, I.dentro.origem.y + 1, q.z)); await anda(1.8); }
      await ate(() => passo() === 7, 1, 'pegou as três');
      I.volta();
      await ate(() => passo() === 8, 2, 'saiu da loja');
      confere(C.nivel >= 2, 'a polícia vem', C.nivel);
      await ate(() => B.turma[0].noCarro, 14, 'o Piaba correu para o carro');
      v.entra();
      await anda(3);
      await some();
      await leva(...D.volta);
      await anda(1);
      confere(B.feitas === 2 && A.tem.has('mini'), 'cumpriu: ganhou a Mini Urutu', [passo(), B.feitas, B.recado]);
      await fecha();
      // no mesmo dia, a mesma loja não tem mais nada
      if (g.player.anchor) g.player.standUp();
      I.poe(s, s.portas[0]);
      await anda(0.3);
      A.saca('pistola');
      g.player.teleport(p.clone().set(dono.o.pos.x, I.dentro.origem.y + 1, dono.o.pos.z + 2.6));
      await anda(1);
      confere(C.loja.fase === 'foi' && !C.loja.alarme, 'no mesmo dia o caixa está vazio', C.loja.fase);
      I.volta();
      await anda(0.3);
    }
    /** Uma gaiola de paredes em volta de alguém. */
    const gaiola = (x, y, z) => [[1.1, 0, 0.2, 2.4], [-1.1, 0, 0.2, 2.4], [0, 1.1, 2.4, 0.2], [0, -1.1, 2.4, 0.2]].map(([dx, dz, w, d]) => g.physics.addStaticBox([w, 3, d], [x + dx, y + 1, z + dz]));
    const naLoja = async () => {
      A.ganha('pistola', 24); A.leu = true;
      await noChefe(1);
      const v = await entraNoCarro();
      const s = C.m.servicos.find((q) => q.id === 104);
      await leva(s.portas[0].x + 1.5, s.portas[0].z - 6);
      await ate(() => passo() === 3, 3, 'chegou na loja');
      v.sai();
      await ate(() => !g.player.anchor, 4, 'desceu');
      I.poe(s, s.portas[parte === 'parado' ? 1 : 0]);
      await ate(() => passo() === 4, 2, 'entrou');
      await espera(2300);
      return v;
    };
    if (quer('sair')) {
      const fim = (que) => confere(!B.cena && !g.player.anchor && !document.body.classList.contains('no-jogo') && !document.body.classList.contains('em-conversa') && !g.input.mudo, `${que}: fechou e devolveu o personagem`, [!!B.cena, !!g.player.anchor]);
      const sair = async (esc) => { await espera(350); if (esc) { tecla('Escape', true); tecla('Escape', false); } else document.querySelector('.conversa:not(.hidden) .cv-sair').click(); await anda(0.3); };
      vai(-2, 28.4, -1.5);
      await anda(1.2);
      const onde = g.player.position.clone(), lente = g.traffic.camera.fov;
      B.comVizinho(); await anda(0.3);
      const b = document.querySelector('.conversa:not(.hidden) .cv-sair').getBoundingClientRect();
      confere(b.width >= 44 && b.height >= 40 && b.right <= innerWidth && b.top >= 0, 'o botão Sair cabe na tela e no dedo', b);
      await sair();
      fim('Cadim, primeira fala');
      confere(g.player.position.distanceTo(onde) < 0.5 && Math.abs(g.traffic.camera.fov - lente) < 0.5 && B.viz.q.raiz.visible, 'no mesmo lugar, com a mesma câmera');
      confere(!B.ouviu && !g.bigMap.mark, 'sem ouvir nada, nada vale');
      B.comVizinho(); await anda(0.3);
      confere(B.cena, 'dá para conversar de novo');
      await espera(350); document.querySelector('.conversa:not(.hidden) .cv-pular').click(); await anda(4, () => document.querySelector('.conversa:not(.hidden) .cv-opcoes button')); await espera(320);
      confere(document.querySelectorAll('.conversa:not(.hidden) .cv-opcoes button').length === 3 && getComputedStyle(document.querySelector('.conversa:not(.hidden) .cv-sair')).visibility === 'visible', 'na hora de escolher o Sair continua lá');
      document.querySelectorAll('.conversa:not(.hidden) .cv-opcoes button')[1].click();
      await sair(true);
      fim('Cadim, depois de perguntar (Esc)');
      confere(B.ouviu && g.bigMap.mark, 'já sabe do morro: marcou no mapa');
      vai(D.ponto[0] + 1.6, D.ponto[1] + 0.6, -1.9); await anda(1.5);
      B.comChefe(); await sair();
      fim('Corisco');
      confere(!B.entrou && !B.missao, 'sem responder ao Corisco não entra nem começa missão', [B.entrou, !!B.missao]);
      B.comChefe(); await anda(0.3); await espera(350); for (let k = 0; k < 8 && ![...document.querySelectorAll('.conversa:not(.hidden) .cv-opcoes button')].some((q) => q.textContent.includes('Tô dentro')); k++) { document.querySelector('.conversa:not(.hidden) .cv-pular').click(); await anda(4, () => document.querySelector('.conversa:not(.hidden) .cv-opcoes button')); if (![...document.querySelectorAll('.conversa:not(.hidden) .cv-opcoes button')].some((q) => q.textContent.includes('Tô dentro'))) document.querySelector('.conversa:not(.hidden) .cv-opcoes button')?.click(); await espera(320); }
      [...document.querySelectorAll('.conversa:not(.hidden) .cv-opcoes button')].find((q) => q.textContent.includes('Tô dentro')).click();
      await sair(true);
      confere(B.missao && B.missao.ficha.id === 'fuga', 'quem já aceitou e sai não perde a resposta');
    }
    if (quer('parado')) {
      // entra pela outra porta e não faz nada: a missão anda assim mesmo
      await naLoja();
      const t = B.turma[0], onde = t.q.pos;
      confere(A.saca('pistola') && await ate(() => passo() === 5, 3, 'sacou'), 'arma na mão');
      g.cam.yaw = 0;
      let mexeu = 0;
      await ate(() => { g.cam.yaw = Math.PI; mexeu = Math.max(mexeu, t.q.pos.distanceTo(onde)); return passo() === 6; }, 45, 'de costas para o dono, a sacola enche do mesmo jeito');
      await ate(() => { mexeu = Math.max(mexeu, t.q.pos.distanceTo(onde)); return passo() === 7; }, 110, 'sem pegar nada, o Piaba pega');
      confere(mexeu > 2, 'o Piaba anda pela loja', mexeu);
      r.mexeu = +mexeu.toFixed(1);
      // quem joga parado no meio do caminho: ele dá a volta e chega sem ficar esperando
      const ch = I.dentro, para = ch.em(-2.4, 0, -2), meio = ch.em(0, 1, -1.2);
      t.naLojaVai(ch.em(2.4, 0, -1), ch.em(0, 0, 0), { v: 2.4 }); await anda(6);
      g.player.teleport(meio); await anda(0.2);
      t.naLojaVai(para, ch.em(0, 0, 0), { v: 2.4 });
      let quieto = 0, maior = 0, la = t.q.pos.clone(), chegou = 0;
      await anda(6, (k) => { if (Math.hypot(t.q.x - para.x, t.q.z - para.z) < 0.6) { chegou = k; return true; } quieto = t.q.pos.distanceTo(la) < 0.01 ? quieto + 0.05 : 0; maior = Math.max(maior, quieto); la = t.q.pos.clone(); });
      confere(chegou > 0 && maior < 0.6, 'com quem joga no caminho, o Piaba dá a volta', [chegou, maior]);
      r.volta = +chegou.toFixed(1);
      // hora de fechar no meio do assalto: ninguém põe para fora
      g.clock.minutes = Math.floor(g.clock.minutes / 1440) * 1440 + 23 * 60; C.relogio = g.clock.minutes;
      await anda(12);
      confere(I.dentro && B.missao, 'a loja não fecha no meio do assalto', [!!I.dentro, B.recado]);
      I.volta();
      await ate(() => passo() === 8, 2, 'saiu');
      // o jogo salvo aberto no meio da missão
      const j = g.salvo.foto();
      g.salvo.aplica(j);
      await anda(0.6);
      confere(!B.missao && !B.turma.length && !document.body.classList.contains('em-missao') && B.feitas === 1, 'recarregar no meio larga a missão sem sobra', [!!B.missao, B.turma.length]);
      await noChefe(1);
      confere(B.missao.i === 0, 'e ela pode começar de novo');
    }
    if (quer('mercadoria')) {
      // os lugares da mercadoria: onde quem joga estiver, sempre dá para chegar andando
      const s = C.m.servicos.find((q) => q.id === 104);
      for (const pt of s.portas) {
        I.poe(s, pt); await anda(0.2);
        const o = I.dentro;
        for (const [x, z] of [[0, -0.8], [-2.4, -3.8], [0.6, -5.8], [2.4, -2.4]]) {
          g.player.teleport(o.em(x, 1, z)); await anda(0.1);
          const l = B.cantos(o, 3);
          confere(l.length === 3 && l.every((q) => q.z > o.origem.z - 4.5), 'três lugares na frente do balcão', l);
          for (const q of l) {
            g.player.teleport(o.em(0, 1, -0.8));
            await anda(7, () => { const e = g.player.position; g.cam.yaw = Math.atan2(e.x - q.x, e.z - q.z); const d = Math.hypot(q.x - e.x, q.z - e.z); tecla('KeyW', d > 0.5); return d <= 0.5; });
            tecla('KeyW', false);
            const e = g.player.position;
            confere(Math.hypot(q.x - e.x, q.z - e.z) < 0.95, 'chega andando reto da porta', [q.x - o.origem.x, q.z - o.origem.z, e.x - o.origem.x, e.z - o.origem.z]);
          }
        }
        I.volta(); await anda(0.2);
      }
    }
    if (quer('enrosca')) {
      // o companheiro preso entre quatro paredes entra no carro do mesmo jeito
      await noChefe(0);
      const v = B.carro;
      v.entra();
      await ate(() => passo() === 1, 9, 'entrou no carro');
      const q = B.turma[0].q; gaiola(q.x, q.y, q.z);
      await ate(() => passo() === 2, 40, 'enroscado, entra no carro mesmo assim');
      await leva(566, -110);
      await ate(() => passo() === 3, 3, 'chegou');
      const w = B.turma[1].q; await anda(0.1); gaiola(w.x, w.y, w.z);
      await ate(() => passo() === 4, 60, 'a turma volta para o carro');
      // chega à porta, entra ou sai: parado longe do destino por muito tempo, reaparece fora da vista
      const e = B.nasce('Sagui', 'bonde', B.turma[1].q.modelo.look ?? { skin: '#8a5a3b', outfit: { name: 'x', shirt: '#111111', stripe: '#222222', shorts: '#333333', cap: null, sandal: '#444444' } }, v.position.x + 7, v.position.z, 0);
      gaiola(e.q.x, e.q.y, e.q.z);
      const alvo = C.m.rotas.perto(v.position.x + 40, v.position.z);
      e.vai(alvo, 4.4, 0.6);
      // (sem a polícia: quem espera parado seria preso, e a missão acabaria no meio)
      let t = 0; await anda(40, (k) => { t = k; C.nivel = 0; return e.como === 'posto'; });
      confere(e.como === 'posto' && e.q.longe(alvo) < 1.5, 'chega aonde ia, mesmo preso', [t, e.q.longe(alvo), e.como, !!C.preso]);
      r.t = Math.round(t);
    }
    if (quer('carro')) {
      // preso dirigindo com a turma dentro, vender, e o carro sumir de outro jeito: nada trava
      await noChefe(0);
      let v = await entraNoCarro();
      C.nivel = 2; C.prende();
      await anda(1);
      confere(C.preso && !B.missao && !v.driven, 'preso com a turma no carro: o jogo continua', [C.preso, !!B.missao]);
      confere(!B.turma.length, 'a turma foi embora');
      C.pulaCena(); await anda(1); await espera(300);
      g.escolha.close(); C.preso = 0; I.volta(); await espera(2300); await anda(0.3);
      if (document.body.classList.contains('parado')) g.menu.confirma();
      await noChefe(0);
      v = await entraNoCarro();
      g.clock.minutes = Math.floor(g.clock.minutes / 1440) * 1440 + 11 * 60; while (g.clock.weekday === 0) g.clock.minutes += 1440; C.relogio = g.clock.minutes;
      v.place(v.position.clone().set(-266, g.cityData.heightAt(-266, 273) + 0.05, 273), 0); v.speed = 0;
      await anda(0.4);
      const d = g.wallet.cents;
      confere(!C.noDesmanche(v) && B.missao, 'o Seu Biu não compra o carro da missão', B.recado);
      B.guardaCarro();
      await anda(1);
      confere(!B.missao && !g.player.anchor, 'o carro sumiu: a missão falha e o jogo continua', [passo(), B.recado]);
      // depois de falhar, o carro é um roubado como os outros: aí vende
      await espera(2300);
      const w = R.nasce('golaco', '#17191d', g.player.position.clone().set(-266, g.cityData.heightAt(-266, 273) + 0.1, 273), 0, false);
      w.enter(); await anda(0.3);
      C.noDesmanche(w).run(); await espera(2300); await anda(0.5);
      confere(!g.garage.list.includes(w) && g.wallet.cents > d, 'vende dirigindo e o jogo continua');
    }
    if (quer('avenida')) {
      // as nove lojas do começo, abertas para a rua, e quem contrata depois
      A.ganha('pistola', 24);
      g.job.hired = true;
      for (const l of C.m.lojas) {
        some();
        const dono = l.pessoas.find((q) => q.o.jeito === 'atende');
        const { pos } = dono.o;
        const [x, z] = [Math.max(l.v0 + 0.6, Math.min(l.v1 - 0.6, pos.x)), -10.4];
        vai(x, z + 4);
        // (procura um dia e uma hora em que ela abre)
        for (let k = 0; k < 14; k++) {
          g.clock.minutes = (Math.floor(g.clock.minutes / 1440) + (k ? k % 2 : 0)) * 1440 + (k % 2 ? 12.5 : 17) * 60;
          await anda(0.1);
          if (l.open) break;
        }
        g.player.teleport(g.player.position.clone().set(x, l.F + 1, z));
        await anda(0.2);
        confere(l.open && A.saca('pistola'), `${l.o.id}: dá para sacar`, [l.open, A.naoDa]);
        const antes = g.wallet.cents;
        await anda(9, () => { mira(pos.x, pos.y + 1.2, pos.z); return C.loja.fase === 'foi'; });
        confere(C.loja.fase === 'foi' && g.wallet.cents > antes && dono.manda, `${l.o.id}: assaltou`, [C.loja.fase, C.loja.enche, Math.hypot(pos.x - x, pos.z - z)]);
        r[l.o.id] = (g.wallet.cents - antes) / 100;
        confere(!C.nivel, `${l.o.id}: a polícia só vem depois de sair`, C.nivel);
        g.player.teleport(g.player.position.clone().set(x, 1, -5)); await anda(0.3);
        confere(C.nivel >= 2 && !dono.manda, `${l.o.id}: saiu com a polícia atrás`, C.nivel);
      }
      some();
      confere(!g.job.hired, 'quem assalta a padaria perde o emprego dela');
      confere(C.semEmprego({ id: 'padaria', x: 0, z: -9 }), 'a loja assaltada não contrata');
      confere(!C.semEmprego({ id: 104, x: 0, z: 0 }), 'outra loja contrata');
      const s0 = JSON.parse(JSON.stringify(C.guarda())); C.volta(s0);
      confere(C.semEmprego({ id: 'bodega', x: 0, z: -9 }) && C.loja.roubadas.size === 9, 'a loja lembra depois de salvar', [...C.loja.roubadas]);
      B.feitas = 5;
      const perto = C.m.servicos.filter((q) => C.semEmprego(q)).length;
      confere(perto > 0 && perto < 40, 'famoso: só perto do morro ninguém contrata', perto);
      r.pertoDoMorro = perto;
    }
    if (quer('loja')) {
      // assalto por conta própria, em vários tipos de loja
      A.ganha('pistola', 24);
      const vistos = new Set();
      for (const s of C.m.servicos) {
        if (vistos.has(s.tipo) || !s.portas.length || !['bodega', 'farmacia', 'loterica', 'eletronicos', 'calcados', 'roupas', 'salao', 'variedades', 'padaria', 'acougue', 'material', 'papelaria', 'sorveteria', 'lanhouse', 'locadora'].includes(s.tipo)) continue;
        vistos.add(s.tipo);
        some();
        vai(s.portas[0].x + Math.cos(s.portas[0].ang), s.portas[0].z + Math.sin(s.portas[0].ang));
        I.poe(s, s.portas[0]);
        await anda(0.2);
        const dono = I.dentro.pessoas.find((q) => q.o.jeito === 'atende');
        confere(dono && A.saca('pistola'), `${s.tipo}: dá para sacar`, [A.naoDa, !!dono]);
        if (!dono) continue;
        const o = I.dentro, eu = g.player.position;
        // o lugar livre mais perto do balcão
        const l = B.cantos(o, 40).sort((a, b) => a.distanceTo(dono.o.pos) - b.distanceTo(dono.o.pos))[0];
        g.player.teleport(eu.clone().set(l.x, o.origem.y + 1, l.z));
        const antes = g.wallet.cents;
        await anda(9, () => { mira(dono.o.pos.x, dono.o.pos.y + 1.2, dono.o.pos.z); return C.loja.fase === 'foi'; });
        confere(C.loja.fase === 'foi' && g.wallet.cents > antes, `${s.tipo}: assaltou`, [C.loja.fase, C.loja.enche, l.distanceTo(dono.o.pos)]);
        r[s.tipo] = (g.wallet.cents - antes) / 100;
        I.volta();
        await anda(0.2);
        confere(C.nivel >= 2, `${s.tipo}: saiu com a polícia atrás`, C.nivel);
      }
      // onde não pode
      const h = C.m.servicos.find((q) => q.tipo === 'hospital');
      await some();
      I.poe(h, h.portas[0]);
      await anda(0.2);
      confere(!A.saca('pistola'), 'no hospital continua proibido');
    }
    const atiraEm = async (q, s = 0.5) => { await anda(s, () => { mira(q.x, q.y + 1.1, q.z); }); };
    if (quer('trilho')) {
      A.ganha('pistola', 60); A.ganha('mini', 200); A.leu = true;
      await noChefe(2);
      vai(1524, 262, 1.5);
      await ate(() => passo() === 1, 3, 'encontrou a turma');
      confere(B.turma.filter((q) => q.lado === 'bonde').length >= 2, 'a turma está lá');
      A.saca('mini');
      await ate(() => passo() === 2, 2, 'começou');
      const vida = A.vida;
      let levou = 0;
      const t0 = [...B.turma];
      await anda(5);
      vai(1546, 262, 1.5);
      await anda(7);
      levou = 100 - vida.agora;
      confere(t0.some((q) => q.lado === 'trilho' && q.arma), 'eles estão armados');
      r.levou = Math.round(levou);
      r.feridos = B.turma.filter((q) => q.vida < 60 || q.caiu).length;
      confere(!C.nivel, 'na briga ninguém chama a polícia', C.nivel);
      for (let k = 0; k < 90 && passo() === 2; k++) {
        vida.enche();
        const q = B.turma.find((w) => w.lado === 'trilho' && !w.caiu);
        if (q) q.leva(40, g.player.position, true);
        await anda(0.4);
      }
      confere(passo() === 3 && C.nivel >= 1, 'venceu, e agora vem a polícia', [passo(), C.nivel]);
      await some();
      vai(...D.volta);
      await anda(0.6);
      confere(B.feitas === 3 && A.tem.has('sub') && B.cargo === 'Soldado', 'cumpriu: MP e cargo de Soldado', [passo(), B.feitas, B.cargo, B.recado]);
      await fecha();
      // de volta à praça, sem missão: aviso e depois tiro
      vai(1560, 262, 1.5);
      await anda(2);
      confere(B.praca.size >= 3 && B.raiva > 0, 'a turma rival está na praça e avisa', [B.praca.size, B.raiva, !!B.missao, C.lendo, !!C.preso, !!C.cena, !!B.cena, g.player.position, g.traffic.camera.position]);
      await anda(5);
      confere([...B.praca.values()].some((q) => q.como === 'luta' && q.arma), 'e depois atira');
    }
    if (quer('resiste')) {
      A.ganha('pistola', 60); A.ganha('sub', 200); A.leu = true;
      await noChefe(3);
      vai(129.2, -508.2, 1);
      A.saca('sub');
      await ate(() => passo() === 1, 2, 'em posição');
      await ate(() => passo() === 2, 9, 'a polícia chega');
      confere(C.nivel === 4 && P.operacao, 'quatro estrelas');
      let maior = 0, desceu = 0, t = 0;
      for (let k = 0; k < 400 && passo() === 2; k++) {
        A.vida.enche();
        maior = Math.max(maior, P.viaturas.length);
        await anda(0.5);
        t += 0.5;
        if (P.oficiais.length) desceu++;
        const o = P.oficiais.find((q) => !q.volta);
        if (o && k % 4 === 0) A.noPolicial(o, 60, g.player.position);
        if (C.cena || C.preso) break;
      }
      r.tempo = t; r.viaturas = maior;
      confere(passo() === 3 && desceu > 3, 'segurou o morro', [passo(), desceu, t, C.preso, !!C.cena]);
      confere(!C.nivel && !P.operacao, 'a polícia recua', C.nivel);
      vai(D.ponto[0] + 2, D.ponto[1]);
      await anda(0.6);
      confere(B.feitas === 4 && A.tem.has('fuzil'), 'cumpriu: AK Mandacaru', [B.feitas, B.recado]);
      await fecha();
    }
    if (quer('alvo')) {
      A.leu = true;
      await noChefe(4);
      confere(A.tem.has('precisao'), 'levou o rifle');
      const beira = async () => {
        vai(541, -58.3, 0); g.cam.yaw = Math.PI;
        await ate(() => passo() === 1, 2, 'chegou no hotel');
        await anda(0.3);
        const e = g.ix.current && g.ix.current.actions().find((q) => q.label === 'Subir ao terraço');
        confere(e, 'o elevador está na porta', g.ix.current && g.ix.current.name);
        e?.run();
        await espera(2400);
        await ate(() => passo() === 2, 3, 'subiu de elevador');
        confere(Math.abs(g.player.feet().y - 17.9) < 0.3, 'em cima da laje', g.player.feet());
        // anda de verdade até a mureta, sem cair nem atravessar
        await anda(8, () => { const p = g.player.position; g.cam.yaw = Math.atan2(p.x - 561.3, p.z + 49.4); tecla('KeyW', passo() === 2); return passo() !== 2; });
        tecla('KeyW', true); await anda(1.5); tecla('KeyW', false);
        confere(passo() === 3 && g.player.position.x < 562.4 && g.player.feet().y > 17.5, 'a mureta segura', g.player.position);
        A.saca('precisao'); A.mirouNoToque = true;
        await ate(() => passo() === 4, 3, 'olhou pela luneta');
      };
      await beira();
      const d = B.turma.find((q) => q.nome === 'Doutor Haroldo');
      await ate(() => passo() === 5, 25, 'ele chega e sobe no palanque');
      confere(d && d.q.y > g.cityData.pisoEm(d.q.x, d.q.z) + 0.4, 'o alvo está em cima do palanque', d && d.q.pos);
      confere(d && d.q.raiz.userData.sempre && d.q.raiz.visible, 'e aparece mesmo de longe');
      r.longe = d && Math.round(d.q.longe(g.player.position));
      await anda(3);
      confere(!d.caiu && passo() === 5, 'espera');
      // um tiro de verdade, pela luneta, com ele parado
      await anda(10, () => { mira(d.q.x, d.q.y + 1.15, d.q.z); return Math.hypot(d.q.a.vu, d.q.a.vw) < 0.05; });
      await anda(0.15, () => { mira(d.q.x, d.q.y + 1.15, d.q.z); });
      mira(d.q.x, d.q.y + 1.15, d.q.z);
      A.dispara('precisao');
      await anda(0.3);
      confere(d.caiu, 'acertou de longe', [d.vida, d.q.pos, g.player.position]);
      confere(passo() === 6 && C.nivel >= 3, 'e a cidade vai atrás', [passo(), C.nivel]);
      g.player.teleport(g.player.position.clone().set(552.6, 18.9, -48.4)); g.cam.yaw = Math.PI / 2; g.cam.pitch = 0; A.mirouNoToque = false; A.guarda?.(); await anda(0.6);
      const e = g.ix.current && g.ix.current.actions().find((q) => q.label === 'Descer para a rua');
      confere(e, 'dá para descer', g.ix.current && g.ix.current.name);
      e?.run();
      await espera(2400);
      await ate(() => passo() === 7, 3, 'desceu de elevador');
      confere(g.player.feet().y < 0, 'na calçada', g.player.feet());
      A.mirouNoToque = false;
      await some();
      vai(...D.volta);
      await anda(0.6);
      confere(B.feitas === 5 && A.tem.has('precisao') && B.proxima?.id === 'carga', 'cumpriu: ficou com o rifle', [B.feitas, B.recado]);
      await fecha();
      B.comChefe();
      confere(!B.cena, 'outra missão só amanhã');
      // errar: ele foge, e o rifle volta
      A.devolve('precisao'); B.feitas = 4;
      await noChefe(4);
      await beira();
      await ate(() => passo() === 5, 25, 'de novo no palanque');
      g.cam.pitch = 0.6;
      await anda(0.2);
      A.dispara('precisao');
      await anda(12);
      confere(!B.missao && !A.tem.has('precisao'), 'errou: ele escapa e o rifle volta', [passo(), [...A.tem.keys()]]);
      A.mirouNoToque = false;
    }
    const servico = (m) => g.garage.list.find((v) => v.id.startsWith(`servico-${m}`));
    /** O carro de quem joga vai atrás de `v`, uns `d` metros, pelo rastro dele. */
    const atras = async (v, d, s, fim, vez) => {
      const rastro = [];
      const eu = g.garage.driving;
      let k = 0;
      await anda(s, (t) => {
        const p = v.position, u = rastro.at(-1);
        if (!u || Math.hypot(u.x - p.x, u.z - p.z) > 1) rastro.push({ x: p.x, z: p.z, r: v.heading });
        const q = rastro[rastro.length - 1 - Math.round(d)];
        if (q && ++k % 5 === 0) { eu.place(g.player.position.clone().set(q.x, g.cityData.pisoEm(q.x, q.z) + 0.1, q.z), q.r); eu.speed = Math.min(10, v.speed); g.cam.yaw = q.r + Math.PI; }
        vez?.(t);
        return !B.missao || fim();
      });
    };
    /** Entra no veículo direto, como quem já está na porta. */
    const entra = async (v, que) => { const p = v.position; vai(p.x + Math.cos(v.heading) * 3, p.z - Math.sin(v.heading) * 3); await anda(0.3); v.entra(); await anda(8, () => v.driven && !g.player.emCena); confere(v.driven, que); };
    if (quer('carga')) {
      A.ganha('pistola', 60); A.ganha('mini', 200); A.leu = true;
      await noChefe(5);
      await entraNoCarro();
      await leva(-170, 140);
      await ate(() => passo() === 3, 6, 'parou atrás do caminhão');
      const v = servico('ht1600');
      confere(v && !v.driven, 'o caminhão existe');
      let maior = 0, t = 0, preso = 0;
      await atras(v, 38, 200, () => passo() !== 3, (q) => { t = q; maior = Math.max(maior, v.speed); if (v.speed < 0.3) preso++; });
      r.siga = Math.round(t); r.veloz = +maior.toFixed(1); r.parado = +(preso / 30).toFixed(1);
      confere(passo() === 4, 'chegou ao galpão sem ser visto', [passo(), B.recado, v.position]);
      confere(maior > 6 && maior < 14, 'velocidade de caminhão', maior);
      confere(B.parou?.ponto === 1, 'ponto de volta', B.parou);
      g.garage.driving.speed = 0; g.player.standUp(); await anda(0.5);
      vai(v.position.x - Math.sin(v.heading) * 13, v.position.z - Math.cos(v.heading) * 13, v.heading + Math.PI);
      await ate(() => passo() === 5, 4, 'perto do caminhão começa a briga');
      const vig = B.turma.filter((q) => q.lado === 'trilho'); r.vigias = vig.length;
      await anda(3);
      confere(vig.some((q) => q.como === 'luta' && q.arma), 'os vigias lutam', vig.map((q) => q.como));
      A.saca('mini'); await anda(0.3);
      confere(A.sacada, 'ali dá para puxar arma', g.player.position); A.guardaNaCintura();
      for (let k = 0; k < 60 && passo() === 5; k++) { A.vida.enche(); vig.find((q) => !q.caiu)?.leva(60, g.player.position, true); await anda(0.4); }
      await ate(() => passo() === 6, 2, 'venceu os vigias');
      confere(C.nivel >= 1, 'a polícia vem', C.nivel);
      await some();
      await entra(v, 'entrou no caminhão');
      await ate(() => passo() === 7, 2, 'agora é levar a carga');
      await some();
      await leva(...D.volta);
      await anda(1);
      confere(!B.missao && B.feitas === 6, 'cumpriu a carga', [passo(), B.feitas, B.recado, g.player.position, g.garage.list.includes(v)]);
      await fecha();
      confere(g.garage.list.includes(v) && !v.driven && v.tranca(), 'o caminhão fica parado e trancado', [g.garage.list.includes(v), g.player.position]);
      vai(0, 27); await anda(2);
      confere(!servico('ht1600'), 'e some quando você vai embora');
    }
    if (quer('cargaruim')) {
      A.ganha('mini', 200); A.leu = true;
      await noChefe(5);
      await entraNoCarro();
      await leva(-170, 140);
      await ate(() => passo() === 3, 6, 'atrás do caminhão');
      await atras(servico('ht1600'), 9, 40, () => false);
      confere(!B.missao && /desconfiou|percebeu/.test(B.recado + document.body.textContent), 'colado demais: ele desconfia', [passo(), B.recado]);
      await fecha();
      // de um ponto de volta, pelo modo desenvolvedor
      B.recado = ''; naHora(5);
      for (const k of [1, 2]) {
        await anda(1);
        let fim = null;
        B.testa('carga', k, (ok, m) => (fim = [ok, m]));
        await espera(2600); await anda(1);
        confere(passo() === (k === 1 ? 4 : 6), `volta no ponto ${k}`, [passo(), fim]);
        const v = servico('ht1600');
        confere(v && Math.hypot(v.position.x - g.player.position.x, v.position.z - g.player.position.z) < 60, 'perto do caminhão', v && [v.position, g.player.position]);
        B.falhou('fim do teste.');
        await anda(0.5);
      }
    }
    // (x9: os dois primeiros suspeitos; x9fim: do ponto de volta do terceiro até o fim)
    if (quer('x9') || quer('x9fim')) {
      await noChefe(6);
      let vistos = 0;
      const [de, fim9] = parte === 'x9' ? [0, 2] : parte === 'x9fim' ? [2, 3] : [0, 3];
      if (de) { B.comeca('x9', 2); await anda(0.5); confere(passo() === 4, 'começa do terceiro', passo()); }
      for (let n = de; n < fim9; n++) {
        await ate(() => passo() === n * 2 && B.turma.some((q) => q.lado === 'rua'), 3, `o ${n + 1}º suspeito sai`);
        const q = B.turma.filter((w) => ['Bira', 'Tico', 'Marreco'].includes(w.nome)).at(-1);
        if (n > de) { await anda(2); confere(passo() === n * 2, 'ele espera você voltar', B.recado); vai(...D.ponto); }
        const rastro = [];
        let t = 0, k = 0;
        await anda(260, (s) => {
          t = s;
          const u = rastro.at(-1);
          if (!u || Math.hypot(u.x - q.q.x, u.z - q.q.z) > 1) rastro.push({ x: q.q.x, z: q.q.z });
          const p = rastro[rastro.length - 1 - 30];
          if (p && ++k % 6 === 0) { g.player.teleport(g.player.position.clone().set(p.x, g.cityData.pisoEm(p.x, p.z) + 1, p.z)); }
          if (document.querySelector('.missao b')?.textContent.includes('olhando')) vistos++;
          return !B.missao || passo() !== n * 2;
        });
        r[q.nome] = Math.round(t);
        confere(passo() === n * 2 + 1, `seguiu o ${q.nome}`, [passo(), B.recado, q.q.pos, q.como]);
        vai(q.q.x - Math.sin(q.q.a.yaw) * 9, q.q.z - Math.cos(q.q.a.yaw) * 9);
        await ate(() => passo() === n * 2 + 2, 9, `escutou o ${q.nome}`);
      }
      confere(vistos > 20, 'eles olham para trás', vistos);
      if (fim9 < 3) return r;
      const x = B.turma.filter((w) => ['Bira', 'Tico', 'Marreco'].includes(w.nome)).at(-1);
      vai(x.q.x + 1.6, x.q.z, 0);
      await ate(() => B.cena, 2, 'a conversa com o X9 abre');
      await pula('Eu te perdoo');
      await anda(0.5);
      confere(B.x9 === 2 && passo() === 7, 'perdoou', [B.x9, passo()]);
      vai(D.ponto[0] + 2, D.ponto[1]);
      await anda(0.8);
      confere(B.feitas === 7 && B.cargo === 'Gerente', 'cumpriu: Gerente', [B.feitas, B.cargo, B.recado]);
      await fecha();
      confere(C.guarda().bonde.x9 === 2, 'a escolha fica salva');
    }
    if (quer('resgate')) {
      A.ganha('mini', 200); A.leu = true;
      await noChefe(7);
      await entraNoCarro();
      const pm = servico('viatura');
      confere(pm, 'a viatura saiu');
      await anda(1);
      confere(!B.chefe, 'o Corisco não está mais no ponto');
      confere(B.turma.filter((q) => q.q.raiz.parent === pm.group).length === 3, 'três dentro da viatura', B.turma.map((q) => [q.nome, q.como]));
      const eu = g.garage.driving;
      const poe = (d) => { const h = pm.heading, p = pm.position; const [x, z] = [p.x - Math.sin(h) * d, p.z - Math.cos(h) * d]; g.city.prime(x, z); g.physics.step(); eu.place(g.player.position.clone().set(x, g.cityData.pisoEm(x, z) + 0.1, z), h); eu.speed = pm.speed + 6; };
      poe(14);
      await ate(() => passo() === 3, 3, 'alcançou');
      let batidas = 0;
      for (let k = 0; k < 14 && passo() === 3; k++) { poe(6.5); tecla('KeyW', true); await anda(1.5, () => passo() !== 3); batidas++; }
      tecla('KeyW', false);
      r.batidas = batidas;
      confere(passo() === 4, 'a viatura parou', [passo(), B.recado]);
      confere(C.nivel >= 3, 'três estrelas', C.nivel);
      await anda(1.5);
      const p4 = pm.position; eu.place(g.player.position.clone().set(p4.x - Math.sin(pm.heading) * 9, p4.y + 0.2, p4.z - Math.cos(pm.heading) * 9), pm.heading); eu.speed = 0;
      await some();
      await ate(() => passo() === 5, 30, 'o Corisco entrou no carro');
      confere(B.parou?.ponto === 1, 'ponto de volta', B.parou);
      await some();
      const cinza = servico('unico');
      confere(cinza, 'o carro cinza está lá');
      await leva(cinza.position.x, cinza.position.z);
      eu.speed = 0; g.player.standUp(); await anda(1);
      await entra(cinza, 'entrou no carro cinza');
      await ate(() => passo() === 6, 40, 'os dois trocaram de carro');
      await some();
      await leva(...D.volta);
      await anda(1);
      confere(B.feitas === 8, 'cumpriu o resgate', [passo(), B.feitas, B.recado]);
      await fecha();
      await anda(1);
      confere(!cinza.driven && cinza.tranca(), 'o carro cinza não fica com você');
      naHora(7);
      let fim = null;
      B.testa('resgate', 1, (ok, m) => (fim = [ok, m]));
      await espera(2600); await anda(1);
      confere(passo() === 5 && B.turma.length === 2, 'volta do ponto', [passo(), fim, B.turma.length]);
    }
    if (quer('final')) {
      A.ganha('pistola', 60); A.ganha('sub', 300); A.leu = true;
      B.x9 = 2;
      await noChefe(8);
      confere(B.missao.r.etapas.length === 5, 'cinco passos');
      vai(1524, 262, 1.5);
      await anda(1);
      confere(B.turma.some((q) => q.nome === 'O perdoado'), 'quem foi perdoado veio lutar', B.turma.map((q) => q.nome));
      A.saca('sub');
      await ate(() => passo() === 1, 2, 'começou');
      vai(1546, 262, 1.5);
      for (const n of [1, 2]) {
        await anda(3);
        for (let k = 0; k < 90 && passo() === n; k++) { A.vida.enche(); B.turma.filter((w) => w.lado === 'trilho' && !w.caiu)[0]?.leva(90, g.player.position, true); await anda(0.4); }
        confere(passo() === n + 1, `venceu a leva ${n}`, passo());
      }
      const d = B.turma.find((q) => q.nome === 'Dentinho');
      confere(d, 'o Dentinho aparece');
      await anda(4);
      A.vida.enche();
      confere(d.como === 'luta' && d.arma, 'e luta');
      let tiros = 0;
      for (; tiros < 60 && passo() === 3; tiros++) { A.vida.enche(); d.leva(25, g.player.position, true); await anda(0.2); }
      r.tiros = tiros;
      confere(passo() === 4 && !d.caiu, 'ele se rende, vivo', [passo(), d.caiu, d.vida]);
      vai(d.q.x + 2, d.q.z, 0);
      await ate(() => B.cena, 3, 'a cena final abre');
      await anda(0.5);
      await pula('');
      await anda(1);
      confere(B.feitas === 9 && B.cargo === 'Braço direito' && !B.proxima, 'cumpriu: Braço direito', [passo(), B.feitas, B.cargo, B.recado]);
      await fecha();
      vai(0, 27); await anda(2);
      vai(1560, 262, 1.5); await anda(8);
      confere(B.praca.size >= 3 && [...B.praca.values()].every((q) => q.lado === 'bonde') && !B.raiva, 'a praça agora é do Bonde', [B.praca.size, B.raiva]);
      B.missao = null;
      let fim = null;
      for (const k of [1, 2]) {
        B.testa('final', k, (ok, m) => (fim = [ok, m]));
        await espera(2600); await anda(1);
        confere(passo() === k + 1 && B.turma.some((q) => q.lado === 'bonde'), `volta no ponto ${k}`, [passo(), fim]);
        B.falhou('fim do teste.');
        await anda(0.5);
      }
    }
    return r;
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
    page.on('pageerror', (e) => erros.push(`${e.message} ${(e.stack || '').split('\n').slice(1, 14).join(' | ')}`.slice(0, 400)));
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
      erros.push(e.message.replace(/http:\S*assets./g, '').slice(0, 1600));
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
