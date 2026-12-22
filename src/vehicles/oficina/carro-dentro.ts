import { type Kit, P, PLASTICO, type Projeto } from './carro';
import { type V3, linha, macio, passos } from './conta';
import type { Forja, Tinta } from './forja';
import type { Recorte } from './lataria';
import { ACO, CROMO, PRETO } from './roda';

/** Interior dos carros de chapa: forro, assoalho, bancos, painel, volante e câmbio (só aparece de perto). */

const TAPETE: Tinta = { cor: '#1b1a19', rug: 0.95 };

/** Onde fica a parede entre o motor e os pés. */
export const corta = (p: Projeto): number => Math.max(p.assento[2] + 0.92, p.painel.z + 0.24);

/** Banco com o quadril de quem senta em (x, y, z). */
export function banco(f: Forja, p: Projeto, [x, y, z]: V3, larg: number, cabecas: number[] = []): void {
  const { banco: b, meio, estampa } = p.cores;
  const alto = p.encosto.alto;
  f.tinta(b);
  f.em([x, y - 0.09, z + 0.07], [-0.1, 0, 0], () => f.caixa(larg, 0.16, 0.5, 0.05));
  f.em([x, y + alto / 2 - 0.05, z - 0.14 - alto * 0.13], [-0.26, 0, 0], () => f.caixa(larg * 0.98, alto, 0.13, 0.05, 2));
  f.tinta(meio);
  f.em([x, y - 0.09, z + 0.07], [-0.1, 0, 0], () => f.em([0, 0.0815, 0], [-Math.PI / 2, 0, 0], () => f.adesivo([0, 0, 0], larg * 0.8, 0.4, [0, 0, 1], [0, 1, 0], estampa ?? 'banco')));
  f.em([x, y + alto / 2 - 0.05, z - 0.14 - alto * 0.13], [-0.26, 0, 0], () => f.adesivo([0, 0.01, 0.0665], larg * 0.78, alto * 0.82, [0, 0, 1], [0, 1, 0], estampa ?? 'banco'));
  f.tinta(b);
  for (const q of cabecas) {
    f.em([x + q, y + alto + 0.02, z - 0.17 - alto * 0.255], [-0.2, 0, 0], () => f.caixa(0.25, 0.15, 0.09, 0.035, 2));
    f.tinta(ACO);
    for (const s of [-0.06, 0.06]) f.tubo([[x + q + s, y + alto - 0.1, z - 0.15 - alto * 0.24], [x + q + s, y + alto, z - 0.165 - alto * 0.25]], 0.006, 5);
    f.tinta(b);
  }
}

/** Volante com a coluna de direção. */
export function fazVolante(f: Forja, q: Projeto['volante'], antigo: boolean): void {
  const { p: v, giro, raio } = q;
  f.peca = P.volante;
  f.em(v, [Math.PI + giro, 0, 0], () => {
    f.tinta(q.tinta ?? { cor: '#141414', rug: 0.45 });
    f.tubo(passos(22).slice(0, -1).map((t) => [Math.cos(t * Math.PI * 2) * raio, Math.sin(t * Math.PI * 2) * raio, 0] as V3), antigo ? 0.011 : 0.014, 5, { fecha: true });
    if (antigo) {
      f.tinta(CROMO);
      for (const s of [-1, 1]) f.tubo(linha([[s * raio * 0.97, -0.02, 0], [s * raio * 0.5, 0.004, 0.028], [s * 0.02, 0.012, 0.04]], 5), 0.007, 5);
      f.tinta(PRETO);
      f.bola([0, 0.01, 0.035], [0.042, 0.042, 0.02], 10, 4);
    } else {
      f.tinta(PLASTICO);
      for (const s of [-1, 1]) f.em([s * raio * 0.55, -0.012, 0.018], [0, s * 0.16, 0], () => f.caixa(raio * 0.86, 0.045, 0.016, 0.006));
      f.em([0, -raio * 0.52, 0.016], [0.16, 0, 0], () => f.caixa(0.07, raio * 0.8, 0.016, 0.006));
      f.em([0, -0.005, 0.03], [0, 0, 0], () => f.caixa(0.15, 0.1, 0.035, 0.014, 1));
    }
  });
  f.peca = 0;
  f.tinta(PRETO);
  const eixo = 0.36;
  f.tubo([[v[0], v[1], v[2] + 0.02], [v[0], v[1] - eixo * Math.sin(giro) * 0.9, v[2] + eixo * Math.cos(giro)]], 0.024, 8);
}

export function dentroDoCarro(k: Kit, cortesLado: Recorte[], cortesJanela: Recorte[]): void {
  const { f, c, p } = k;
  const desde = f.pontos;
  const { forro } = p.cores;
  const [uA, uC] = c.cabine;
  // o forro é a mesma chapa, um dedo para dentro
  const zm = (c.janelas.em(0, 0)[2] + c.janelas.em(1, 0)[2]) / 2;
  const cinta = c.lado.em((uA + uC) / 2, 0)[1];
  const alto0 = p.medidas.teto[0][0];
  const some = ([x, y, z]: V3): V3 => [x * 0.96, y - 0.026 * macio(cinta, alto0, y), zm + (z - zm) * 0.984];
  const L = c.lado.levada(some);
  const J = c.janelas.levada(some);
  const T = c.teto.levada(some);
  const escuro: Tinta = p.cores.lateral ?? { cor: p.cores.banco.cor, rug: 0.8 };
  const portas = cortesLado.slice(p.tampa ? 2 : 1);
  const nJ = cortesJanela.length - portas.length;

  // forro: laterais, colunas e teto
  f.dosDois(() => {
    f.tinta(forro);
    const jan = J.chapa(f, J.tu, J.tv, cortesJanela, { vira: true });
    f.tinta(escuro);
    const nu = [uA, ...L.tu.filter((q) => q > uA + 0.01 && q < uC - 0.01), uC];
    const lad = L.chapa(f, nu, L.tv, portas, { vira: true });
    [P.portaE, P.atrasE].forEach((peca, i) => {
      if (!portas[i]) return;
      f.peca = peca;
      f.tinta(forro);
      J.solda(f, jan[nJ + i], { afasta: -0.004, vira: true });
      f.tinta(escuro);
      L.solda(f, lad[i], { afasta: -0.013, vira: true });
      f.peca = 0;
    });
    f.tinta(forro);
    T.chapa(f, T.tu, T.tv, [], { vira: true });
  }, k.espelho);

  // assoalho, parede do motor e o fundo
  const zA = corta(p);
  const meia = L.em(L.acha('lado', [p.assento[2], 0.5], [0, 1, 0, 1]).u, 1)[0] - 0.03;
  const ultimo = p.atrasBanco[p.atrasBanco.length - 1] ?? [p.assento[2], p.assento[1]];
  const zT = c.mala ? ultimo[0] - 0.35 : L.em(1, 0.5)[2] + 0.06;
  f.tinta(TAPETE);
  f.em([0, p.piso - 0.015, (zA + zT) / 2], [0, 0, 0], () => f.caixa(meia * 2, 0.03, zA - zT, 0.005));
  if (c.capo) f.em([0, p.piso + 0.06, p.assento[2] + 0.1], [0, 0, 0], () => f.caixa(0.22, 0.13, 1.3, 0.05));
  const altoA = p.painel.y - p.piso;
  f.em([0, p.piso + altoA / 2, zA - 0.02], [-0.12, 0, 0], () => f.caixa(meia * 2, altoA, 0.04, 0.01));
  if (c.mala) {
    // tampão atrás do banco
    const y = L.em(uC, 0)[1] - 0.05;
    const z0 = ultimo[0] - 0.34;
    const z1 = L.em(uC, 0)[2] + 0.03;
    f.tinta(escuro);
    f.em([0, y, (z0 + z1) / 2], [0, 0, 0], () => f.caixa(meia * 1.72, 0.03, Math.abs(z0 - z1) + 0.1, 0.01));
    f.em([0, (y + p.piso) / 2, z0 + 0.05], [-0.15, 0, 0], () => f.caixa(meia * 1.8, y - p.piso, 0.03, 0.01));
  } else {
    // forro da tampa e do canto da traseira (ou a parede de trás da cabine)
    f.dosDois(() => {
      f.tinta(escuro);
      const t = c.tras;
      if (!p.tampa || p.tampa.folhas) {
        // (o vidro de trás é pequeno: a chapa em volta dele também tem forro)
        f.peca = p.tampa ? P.tampa : 0;
        c.vigia.chapa(f, c.vigia.tu, c.vigia.tv, [{ vista: 'malha', cont: k.vigia, onde: [0, 1, 0, 1] }], { afasta: -0.02, vira: true });
        f.peca = 0;
      }
      if (!p.tampa) {
        t.chapa(f, t.tu, t.tv, [], { afasta: -0.03, vira: true });
        return;
      }
      const cont: Recorte = { vista: 'frente', cont: [[-0.4, 9], [-0.4, p.tampa.ate], [p.tampa.meia, p.tampa.ate], [p.tampa.meia, 9]], onde: [0, 1, 0, 1] };
      const [tampa] = t.chapa(f, t.tu, t.tv, [cont], { afasta: -0.03, vira: true });
      f.peca = P.tampa;
      t.solda(f, tampa, { afasta: -0.035, vira: true });
      f.peca = 0;
    }, k.espelho);
  }

  // painel
  const { y, z, tinta, estilo } = p.painel;
  const w = p.painel.meia * 2;
  const vx = p.volante.p[0];
  const macia = estilo === 'antigo' ? 0.03 : estilo === 'redondo' ? 0.07 : 0.035;
  f.tinta(tinta);
  f.em([0, y - 0.1, z + 0.14], [0, 0, 0], () => f.caixa(w, 0.2, 0.28, macia, 2));
  f.em([0, y - 0.28, z + 0.2], [0.25, 0, 0], () => f.caixa(w * 0.98, 0.22, 0.12, 0.02));
  f.tinta(PRETO);
  // tampo do painel, que acompanha a curva do vidro
  f.superficie(passos(8, -1, 1), [0, 1], (t, q) => {
    const b = c.parabrisa.em(0.03, Math.abs(t) * 0.97);
    return [Math.sign(t) * Math.min(b[0] * 0.96, w / 2) * (Math.abs(t) < 1e-3 ? 0 : 1), y - 0.004, (z + 0.24) * (1 - q) + Math.max(z + 0.25, b[2] - 0.035) * q];
  }, { vira: true });
  if (estilo === 'antigo') {
    // faixa cromada com os três relógios redondos
    f.tinta(CROMO);
    f.em([0, y - 0.155, z - 0.002], [0, 0, 0], () => f.caixa(w * 0.94, 0.008, 0.008, 0.002));
    f.tinta(PRETO);
    f.em([vx, y - 0.075, z - 0.002], [0.05, 0, 0], () => f.caixa(0.42, 0.12, 0.02, 0.01));
    for (const [x, r, fig] of [[vx, 0.055, 'velocimetro'], [vx + 0.13, 0.038, 'relogio'], [vx - 0.13, 0.038, 'relogio']] as const) {
      f.tinta(CROMO);
      f.em([x, y - 0.075, z - 0.014], [0, Math.PI / 2, 0], () => f.torno([[r + 0.006, -0.01], [r + 0.006, 0.006], [r, 0.007], [r - 0.002, 0.001]], 18));
      f.tinta({ cor: '#ffffff', rug: 0.35 });
      f.em([x, y - 0.075, z - 0.0155], [0, Math.PI, 0], () => f.disco(r, 18, fig));
    }
  } else {
    f.em([vx, y + 0.02, z + 0.085], [0, 0, 0], () => f.caixa(0.4, 0.09, 0.2, estilo === 'redondo' ? 0.04 : 0.02, 2));
    f.tinta({ cor: '#ffffff', rug: 0.35 });
    f.adesivo([vx, y - 0.012, z - 0.0165], 0.34, 0.1, [0, 0.12, -1], [0, 1, 0], 'painelCarro');
    // saídas de ar
    f.tinta(PRETO);
    for (const x of [w / 2 - 0.09, -w / 2 + 0.09, -0.01]) {
      f.em([x, y - 0.06, z - 0.003], [0, 0, 0], () => f.caixa(0.13, 0.065, 0.014, 0.004));
      f.tinta({ cor: '#4b4d50', rug: 0.6 });
      for (const q of [-0.018, 0, 0.018]) f.em([x, y - 0.06 + q, z - 0.011], [0.4, 0, 0], () => f.caixa(0.115, 0.004, 0.012, 0));
      f.tinta(PRETO);
    }
  }
  // rádio, botões e porta-luvas
  f.tinta(PRETO);
  f.em([-0.01, y - 0.155, z - 0.004], [0, 0, 0], () => f.caixa(0.185, 0.055, 0.02, 0.004));
  f.tinta({ cor: '#7fae8c', rug: 0.3 });
  f.adesivo([-0.01, y - 0.152, z - 0.0146], 0.085, 0.022, [0, 0, -1], [0, 1, 0], 'liso');
  f.tinta(ACO);
  for (const x of [0.066, -0.086]) f.em([x, y - 0.155, z - 0.014], [0, Math.PI, 0], () => f.disco(0.012, 8, undefined, 0.012));
  f.tinta({ cor: tinta.cor, rug: 0.8, lataria: tinta.lataria });
  f.em([-w * 0.29, y - 0.17, z - 0.002], [0, 0, 0], () => f.caixa(w * 0.27, 0.075, 0.012, 0.006));

  // bancos
  const larg = Math.min(0.5, meia * 0.72);
  const cab = p.encosto.cabeca ? [0] : [];
  if (p.nomes?.atras && p.atras?.corre) {
    // cabine da Kombosa: banco inteiriço
    banco(f, p, [0, p.assento[1], p.assento[2]], meia * 1.7, [p.assento[0], -p.assento[0]]);
    f.tinta(TAPETE);
    f.em([0, (p.assento[1] + p.piso) / 2 - 0.08, p.assento[2] + 0.02], [0, 0, 0], () => f.caixa(meia * 1.8, Math.max(0.05, p.assento[1] - p.piso - 0.16), 0.44, 0.02));
  } else {
    for (const s of [1, -1]) banco(f, p, [p.assento[0] * s, p.assento[1], p.assento[2]], larg, cab);
    f.tinta(ACO);
    for (const s of [1, -1]) for (const q of [-0.18, 0.18]) f.em([p.assento[0] * s + q, (p.assento[1] - 0.15 + p.piso) / 2, p.assento[2] + 0.07], [0, 0, 0], () => f.caixa(0.03, Math.max(0.03, p.assento[1] - 0.17 - p.piso), 0.42, 0.005));
  }
  for (const [zb, yb] of p.atrasBanco) {
    banco(f, p, [0, yb, zb], meia * 1.72, p.encosto.cabeca ? [meia * 0.45, -meia * 0.45] : []);
    f.tinta(TAPETE);
    f.em([0, (yb + p.piso) / 2 - 0.08, zb + 0.04], [0, 0, 0], () => f.caixa(meia * 1.74, Math.max(0.03, yb - p.piso - 0.16), 0.42, 0.02));
  }

  // pedais, câmbio, freio de mão e espelho
  const { assento: a } = p;
  f.tinta({ cor: '#3a3a3b', rug: 0.7 });
  for (const x of [-0.14, -0.02, 0.11]) f.em([a[0] + x, p.piso + 0.08, zA - 0.17], [-0.7, 0, 0], () => f.caixa(0.06, 0.09, 0.012, 0.004));
  f.tinta(ACO);
  const zc = a[2] + 0.42;
  const yc = p.piso + 0.12;
  const alto = Math.max(0.24, a[1] + 0.22 - yc);
  f.tubo(linha([[0, yc, zc], [0, yc + alto * 0.5, zc - 0.02], [0, yc + alto, zc - 0.09]], 5), 0.007, 6);
  f.tubo([[0, yc, a[2] + 0.06], [0, yc + 0.07, a[2] + 0.25]], 0.011, 6);
  f.tinta(PRETO);
  f.bola([0, yc + alto + 0.018, zc - 0.095], [0.022, 0.028, 0.022], 8, 5);
  f.em([0, yc - 0.01, zc], [0, 0, 0], () => f.caixa(0.12, 0.05, 0.14, 0.02));
  f.em([0, yc + 0.075, a[2] + 0.27], [-0.35, 0, 0], () => f.caixa(0.028, 0.03, 0.1, 0.01));
  const e = c.parabrisa.em(0.86, 0);
  f.em([0, e[1] - 0.05, e[2] - 0.1], [0.1, 0, 0], () => f.caixa(0.22, 0.055, 0.02, 0.009, 1));
  f.tubo([[0, e[1] - 0.05, e[2] - 0.09], [0, e[1], e[2] - 0.03]], 0.006, 5);
  f.tinta({ cor: '#cfd9de', metal: 1, rug: 0.05 });
  f.em([0, e[1] - 0.05, e[2] - 0.1], [0.1, 0, 0], () => f.adesivo([0, 0, -0.0106], 0.2, 0.042, [0, 0, -1], [0, 1, 0], 'liso'));
  // quebra-sóis
  f.tinta(forro);
  const t = T.em(0.09, 0.6);
  for (const s of [1, -1]) f.em([t[0] * s, t[1] - 0.025, t[2]], [0.26, 0, 0], () => f.caixa(0.3, 0.014, 0.14, 0.006));

  fazVolante(f, p.volante, estilo === 'antigo');

  // dentro do carro é mais escuro, ainda mais perto do chão
  const teto = p.medidas.teto[0][0];
  f.sombreia((q, _, peca) => (peca === P.portaE || peca === P.portaD ? 0.85 : 0.42 + 0.34 * macio(p.piso + 0.1, teto - 0.2, q[1])), desde);
}
