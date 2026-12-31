import type * as THREE from 'three';
import { cadeiraGiratoria, computador, geladeiraComVidro, recepcao } from './reuso';
import { fogao, geladeira, lavatorio, sofa, tapete, vasoSanitario, bebedouro, coifa, panela } from './reuso';
import { balcao, cadeiraMadeira, copo, estante, lixeira, mesaMadeira, planta, quadro, tamborete, PANO, QUADRO } from '../world/dentro/moveis';
import { armarios, arquivo, carteira, escrivaninha, longarina, lousa } from '../world/dentro/servicos';
import type { Cor } from '../world/dentro/molde';
import type { Tipo } from '../world/servicos/plantas';
import type { Planta } from '../world/servicos/Planta';
import { letreiros, type Letreiro } from './letreiros';
import { dono, fala } from '../world/servicos/usos';
import { ALAS, FRENTE, FUNDO, LARGO, PASSAGENS, PLANO, TANQUE, type Id } from './planta';
import { Predio } from '../world/servicos/Predio';
import { DIAS, GRADE, MANHA, MATERIAS, hora } from './horario';
import {
  arco, arquibancada, arvore, bancadaDeLab, bancoDePatio, bandejaDaMerenda, bebedouroComprido, beiral, blocoDeSaida, cavalete, cesta, estanteDeLivros, globo, grade, linha, mastro, mesaDeRefeitorio, microscopio, saco,
  tatame, trave, latao, cacamba, bicicletario,
} from './moveis';

const PI = Math.PI;

/** Um lugar onde alguém fica: carteira, banco da cantina, ponto do pátio, raia da piscina... */
export interface Lugar {
  ala: Id;
  x: number;
  z: number;
  /** Para onde olha. */
  ry: number;
  /** Altura do assento (0: em pé). */
  h: number;
  /** Quem está usando (um aluno, ou nulo). */
  quem: object | null;
  /** O ponto do assento no mundo (só nos de sentar). */
  pos?: THREE.Vector3;
}

/** O que a escola tem de útil para quem anda nela. */
export interface Mobilia {
  predio: Predio;
  lugares: Record<Id, Lugar[]>;
  /** Pontos em pé, por sala, para conversar no intervalo. */
  rodas: Lugar[];
  /** Onde o professor fica em cada sala de aula. */
  mestre: Partial<Record<Id, Lugar>>;
}

const mobilias = new WeakMap<Planta, Mobilia>();
export const mobiliaDe = (p: Planta | null): Mobilia | null => (p && mobilias.get(p)) ?? null;

export const liceu: Tipo = {
  medida: () => ({ W: LARGO, D: FUNDO, frente: FRENTE, H: 9, predio: true, piso: ['granilite', '#ffffff'], paredes: [], teto: ['forro', '#ffffff'], luzes: [], lampada: '#f6faff', fresco: true }),
  monta: (p) => {
    const predio = new Predio<Id>(p, PLANO);
    const placas: Letreiro[] = [];
    const M: Mobilia = { predio, lugares: Object.fromEntries(Object.keys(ALAS).map((k) => [k, []])) as unknown as Mobilia['lugares'], rodas: [], mestre: {} };
    mobilias.set(p, M);
    chao(p);
    const placa = (linhas: string[], w: number, h: number, x: number, y: number, z: number, ry: number, fundo = '#2f5f8a', letra = '#ffffff', pinta?: Letreiro['pinta']) => void placas.push({ linhas, w, h, pos: p.em(x, y, z), ry, fundo, letra, pinta });
    const lugar = (ala: Id, x: number, z: number, ry: number, h: number): Lugar => {
      const l: Lugar = { ala, x, z, ry, h, quem: null };
      M.lugares[ala].push(l);
      return l;
    };
    /** Um lugar de sentar para o jogador e para os alunos. */
    const assento = (nome: string, ala: Id, x: number, z: number, ry: number, h: number, sai = 0.68): Lugar => {
      const l = lugar(ala, x, z, ry, h);
      l.pos = p.assento(nome, x, h + 0.01, z, ry, () => p.ctx.escola?.sentado(l) ?? [], 'Sentar', sai);
      const it = p.cena.itens[p.cena.itens.length - 1];
      const antes = it.actions;
      it.actions = () => (l.quem ? [] : antes());
      return l;
    };
    const S: Sinal = { p, placa, lugar, assento, M };
    predio.em('frente', () => frente(S));
    predio.em('quintal', () => quintal(S));
    predio.em('hall', () => hall(S));
    for (const id of ['corS', 'corN', 'corO', 'corL'] as const) predio.em(id, () => corredor(S, id));
    predio.em('patio', () => patio(S));
    predio.em('diretoria', () => diretoria(S));
    predio.em('professores', () => professores(S));
    predio.em('sala1', () => aula(S, 'sala1', -1, [['NÓS VAMOS,', 'VÓS IDES'], ['SCHOOL', 'BOOK · WATER']]));
    predio.em('sala2', () => aula(S, 'sala2', -1, [['x = −b ± √Δ', '2a'], ['TABUADA', 'É VIDA']]));
    predio.em('sala3', () => {
      aula(S, 'sala3', -1, [['CEARÁ', 'TERRA DA LUZ']]);
      p.poe(-20.7, -23.2, 0, () => globo(p.m), 0.757);
    });
    predio.em('sala4', () => artes(S));
    predio.em('lab', () => laboratorio(S));
    predio.em('biblioteca', () => biblioteca(S));
    predio.em('banheiro', () => banheiro(S, 1));
    predio.em('banheiroF', () => banheiro(S, -1));
    predio.em('cantina', () => cantina(S));
    predio.em('quadra', () => quadra(S));
    predio.em('luta', () => luta(S));
    predio.em('piscina', () => piscina(S));
    // o nome em cima de cada porta, do lado do corredor
    for (const q of PASSAGENS) {
      if (q.a === 'patio' || q.a === 'hall' || q.a === 'frente' || ['corO', 'corL', 'corN'].includes(q.b)) continue;
      const [nome, resto] = ALAS[q.b].nome.toUpperCase().split(' · ');
      const w = Math.max(1.5, Math.max(nome.length, (resto ?? '').length) * 0.105);
      const meio = (q.a0 + q.a1) / 2;
      const [, z0, x1] = ALAS[q.a].r;
      const y = q.h + 0.32;
      const linhas = resto ? [nome, resto] : [nome];
      const h = resto ? 0.46 : 0.34;
      if (q.eixo === 'x') placa(linhas, w, h, x1 > 0 && q.p > 0 ? q.p - 0.12 : q.p + 0.12, y, meio, q.p > 0 ? -PI / 2 : PI / 2);
      else if (Math.abs(q.p - z0) < 0.3) placa(linhas, w, h, meio, y, q.p + 0.12, 0);
      else placa(linhas, w, h, meio, y, q.p - 0.12, PI);
    }
    const malha = letreiros(placas);
    p.raiz.add(malha);
    p.ctx.escola?.montou(p);
  },
};

interface Sinal {
  p: Planta;
  placa: (linhas: string[], w: number, h: number, x: number, y: number, z: number, ry: number, fundo?: string, letra?: string, pinta?: Letreiro['pinta']) => void;
  lugar: (ala: Id, x: number, z: number, ry: number, h: number) => Lugar;
  assento: (nome: string, ala: Id, x: number, z: number, ry: number, h: number, sai?: number) => Lugar;
  M: Mobilia;
}

/** Chão e tetos sólidos (o teto segura a câmera; no pátio ela pode subir mais). */
function chao(p: Planta): void {
  const f = p.ctx.b.physics;
  const caixa = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const q = p.em(x, y, z);
    f.addStaticBox([w, h, d], [q.x, q.y, q.z]);
  };
  caixa(LARGO, 0.4, FUNDO + FRENTE + 4, 0, -0.2, (FRENTE - FUNDO) / 2 + 1);
  for (const id in ALAS) {
    const a = ALAS[id as Id];
    const [x0, z0, x1, z1] = a.r;
    caixa(x1 - x0 + 0.2, 0.3, z1 - z0 + 0.2, (x0 + x1) / 2, (a.teto ? a.H : a.H + 1.2) + 0.15, (z0 + z1) / 2);
  }
  // do lado de fora da porta da rua ninguém passa
  const [pl] = p.o.porta;
  caixa(pl + 2, 4, 0.3, 0, 2, FRENTE + 1.5);
  for (const s of [-1, 1]) caixa(0.3, 4, 1.4, s * (pl / 2 + 0.15), 2, FRENTE + 0.8);
}

// ------------------------------------------------------------------ entrada, corredores e pátio

function hall({ p, placa, assento }: Sinal): void {
  const { m } = p;
  p.movel(-3.9, -3.3, PI / 2, [3.4, 1.1, 0.7], () => recepcao(m, 3.4, '#3f8f76', '#e6e0d0'));
  p.movel(-6.55, -2.2, PI / 2, [0.48, 1.32, 0.6], () => arquivo(m));
  p.movel(-6.55, -2.75, PI / 2, [0.48, 1.32, 0.6], () => arquivo(m, '#8a9a94'));
  p.movel(-6.5, -4.5, PI / 2, [1.4, 1.9, 0.4], () => {
    estante(m, 1.4, 0.4, 1.9, [0.1, 0.55, 1.0, 1.45], 'compensado', '#a9784a');
    m.mat('liso', 0, { brilho: 0.15 });
    for (let a = 0; a < 4; a++) for (let i = 0; i < 9; i++) m.bloco([0.09, 0.3, 0.26], [-0.55 + i * 0.13, 0.125 + a * 0.45, 0], ['#c0392b', '#2c63b8', '#2f8f3a', '#e0a030'][(a + i * 2) % 4], { faces: 'fdec', tapa: false });
  });
  const quem = dono(p, -5.0, -3.3, { shirt: '#e8dcc0', stripe: '#3f8f76', estampa: 'flores', saia: true, shorts: '#3a4a5a' }, PI / 2);
  fala(p, -3.5, -3.3, () => (quem.aqui ? (p.ctx.escola?.secretaria() ?? []) : []), 2.0);
  p.pega.push(p.em(-6.8, 0, -36.8));
  p.entrega.push(p.em(-3.6, 0, -30.2), p.em(5.4, 0, -5.4));
  p.solido(0.12, 1.1, 1.6, -3.9, -5.8);
  p.poe(-3.9, -5.8, PI / 2, () => { m.mat('compensado'); m.bloco([1.6, 1.0, 0.06], [0, 0, 0], '#3f8f76'); });
  // o botão do sino: ninguém mexe... em tese
  p.poe(-3.42, -6.86, 0, () => { m.mat('liso', 0, { brilho: 0.4 }); m.bloco([0.2, 0.26, 0.07], [0, 1.3, 0], '#d8d2c4'); m.cilindro(0.055, 0.06, 0.07, [0, 1.4, 0.05], '#c0392b', { lados: 14 }); });
  placa(['SINO · NÃO MEXA'], 0.72, 0.15, -3.42, 1.72, -6.88, 0, '#c0392b');
  placa(['SECRETARIA'], 1.9, 0.36, -5.4, 2.6, -6.88, 0);
  // quem espera e os troféus
  p.movel(6.55, -1.7, -PI / 2, [2.2, 0.45, 0.5], () => longarina(m, 4, '#2f6fa8'));
  for (let i = 0; i < 4; i++) assento('Cadeira', 'hall', 6.55, -1.7 + (i - 1.5) * 0.55, -PI / 2, 0.45);
  p.movel(6.6, -4.6, -PI / 2, [2.2, 2, 0.5], () => {
    m.mat('compensado');
    m.bloco([2.2, 0.7, 0.5], [0, 0, 0], '#7a4a28');
    m.bloco([2.2, 0.08, 0.5], [0, 1.94, 0], '#7a4a28', { faces: 'ftdecb' });
    for (const s of [-1, 1]) m.bloco([0.05, 1.24, 0.5], [s * 1.075, 0.7, 0], '#7a4a28');
    m.quad([-1.1, 0.7, -0.24], [1.1, 0.7, -0.24], [1.1, 1.94, -0.24], [-1.1, 1.94, -0.24], '#c9b48a');
    m.mat('liso', 0, { brilho: 0.8 });
    for (let a = 0; a < 2; a++) for (let i = 0; i < 6; i++) {
      const h = 0.2 + ((i * 3 + a) % 4) * 0.07;
      m.torno([[0.055, 0], [0.05, 0.05], [0.015, 0.07], [0.02, h * 0.5], [0.07, h * 0.75], [0.075, h], [0.06, h]], [-0.85 + i * 0.34, 0.72 + a * 0.6, 0], (i + a) % 3 ? '#e0b23a' : '#cfd5d8', 10);
    }
    m.mat('inox');
    m.bloco([2.1, 0.012, 0.42], [0, 1.3, 0], '#dfe8ea', { faces: 'fcb', tapa: false });
  });
  p.vidro.mat('liso', 0, { brilho: 0.9 });
  p.poeV(6.6, -4.6, -PI / 2, () => p.vidro.quad([-1.05, 0.72, 0.24], [1.05, 0.72, 0.24], [1.05, 1.92, 0.24], [-1.05, 1.92, 0.24], '#ffffff'));
  placa(['CAMPEÃO DOS JOGOS ESCOLARES', '1978 · 1991 · 2002'], 1.9, 0.36, 6.88, 2.3, -4.6, -PI / 2, '#7a1f1a', '#f2d27a');
  p.poe(2.4, -0.5, 0, () => planta(m, 0.9));
  p.poe(-2.4, -0.5, 0, () => planta(m, 0.8));
  placa(['LICEU DO BAIRRO', 'ESCOLA ESTADUAL · DESDE 1952'], 4.6, 0.6, 0, 3.12, -6.88, 0, '#1f4f3f', '#f7f1d0');
  mural({ placa } as Sinal, 4.95, 1.72, -6.88, 0);
  placa(['VISITANTES:', 'FALE NA SECRETARIA'], 1.5, 0.5, -5.4, 1.9, -6.88, 0, '#f7f1d0', '#1f2a1a');
}

/** O quadro com o horário da semana. */
function mural({ placa }: Sinal, x: number, y: number, z: number, ry: number): void {
  placa([], 2.9, 1.7, x, y, z, ry, '#f7f3e2', '#1d1f22', (g, w, h) => {
    g.fillStyle = '#1f4f3f';
    g.fillRect(0, 0, w, 0.26);
    g.fillStyle = '#ffffff';
    g.font = '800 0.17px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('HORÁRIO DO 3º ANO', w / 2, 0.14);
    const c = (w - 0.5) / 5;
    for (let d = 1; d <= 5; d++) {
      g.fillStyle = '#1d1f22';
      g.font = '800 0.11px Arial';
      g.fillText(DIAS[d], 0.45 + (d - 0.5) * c, 0.35);
      GRADE[d].forEach((q, i) => {
        g.fillStyle = MATERIAS[q].cor;
        g.fillRect(0.46 + (d - 1) * c, 0.44 + i * 0.165, c - 0.02, 0.15);
        g.fillStyle = '#ffffff';
        g.font = '700 0.085px Arial';
        g.fillText(MATERIAS[q].nome, 0.45 + (d - 0.5) * c, 0.52 + i * 0.165, c - 0.05);
      });
    }
    g.fillStyle = '#1d1f22';
    g.font = '700 0.095px Arial';
    MANHA.forEach(([a], i) => g.fillText(hora(a), 0.23, 0.52 + i * 0.165));
    g.fillStyle = '#e0a030';
    g.fillRect(0.02, 1.45, w - 0.04, 0.1);
    g.fillStyle = '#1d1f22';
    g.font = '700 0.08px Arial';
    g.fillText('12:00 às 14:00  ALMOÇO NA CANTINA', w / 2, 1.505);
    g.fillText('14:05 às 16:00  ESPORTES E CLUBES (escolha o seu)', w / 2, 1.62);
    void h;
  });
}

const COR_DO_ARMARIO: Cor = '#4f8fa8';
function corredor(s: Sinal, id: Id): void {
  const { p, placa, M } = s;
  const { m } = p;
  const linha_ = (x: number, z: number, ry: number, n: number) => p.movel(x, z, ry, [n * 0.38, 1.85, 0.45], () => armarios(m, n, COR_DO_ARMARIO));
  const roda = (x: number, z: number, ry: number) => M.rodas.push({ ala: id, x, z, ry, h: 0, quem: null });
  if (id === 'corS') {
    linha_(-6.4, -7.33, PI, 14);
    linha_(6.4, -7.33, PI, 14);
    roda(-6.6, -8.1, PI);
    roda(6.2, -8.1, PI);
    roda(7.1, -8.3, -PI / 2);
    placa(['NÃO CORRA', 'NO CORREDOR!'], 1.1, 0.5, -12.6, 1.8, -7.12, PI, '#f2c12e', '#1d1d1f');
    placa(['RESPEITO', 'É LEI AQUI'], 1.1, 0.5, 12.6, 1.8, -7.12, PI, '#7a1f1a');
  } else if (id === 'corO') {
    linha_(-13.67, -12.8, PI / 2, 12);
    linha_(-13.67, -19.9, PI / 2, 12);
    roda(-12.9, -12.2, -PI / 2);
    roda(-12.9, -20.3, -PI / 2);
    roda(-12.2, -20.9, -PI / 4);
  } else if (id === 'corL') {
    linha_(13.67, -12.8, -PI / 2, 12);
    linha_(13.67, -23.4, -PI / 2, 12);
    roda(12.9, -13.2, PI / 2);
    roda(12.9, -23.2, PI / 2);
  } else {
    p.movel(-6.2, -28.69, 0, [2.5, 1.2, 0.42], () => bebedouroComprido(m, 5));
    placa(['ÁGUA GELADA'], 1.2, 0.26, -6.2, 1.75, -28.88, 0);
    placa(['FEIRA DE CIÊNCIAS', 'INSCREVA SUA EQUIPE'], 1.5, 0.95, 4.2, 1.75, -28.88, 0, '#2f9a8a', '#ffffff');
    placa(['JOGOS DO LICEU 2004', 'FUTEBOL · VÔLEI · BASQUETE', 'NATAÇÃO · LUTA'], 1.8, 0.95, 6.2, 1.75, -28.88, 0, '#e0813a', '#1d1d1f');
    placa(['BAILE DE FORMATURA', 'EM DEZEMBRO'], 1.3, 0.95, 8.1, 1.75, -28.88, 0, '#5a2f6a', '#f2d27a');
    roda(4.6, -27.9, PI);
    roda(-8.2, -27.6, PI / 2);
    p.ponto('Bebedouro', -6.2, 1, -28.4, 1.4, () => [{ label: 'Beber água', run: () => { p.ctx.needs?.add('sede', 30); p.ctx.audio.oneShot('drink', p.em(-6.2, 1, -28.4)); p.ctx.hud.toast('Água geladinha!', 2.5); } }]);
  }
}

function patio({ p, assento, M, lugar }: Sinal): void {
  const { m } = p;
  // os beirais dos quatro corredores
  p.poe(0, -10.1, PI, () => beiral(m, 21.9), 3.14);
  p.poe(0, -25.9, 0, () => beiral(m, 21.9), 3.14);
  p.poe(-10.9, -18, PI / 2, () => beiral(m, 15.1), 3.14);
  p.poe(10.9, -18, -PI / 2, () => beiral(m, 15.1), 3.14);
  // canteiro redondo com a árvore e o banco em volta
  const canteiro = (x: number, z: number, r: number, alt: number, copa: number, s: number) => {
    p.poe(x, z, 0, () => {
      m.mat('granito');
      m.torno([[r, 0], [r, 0.42], [r - 0.38, 0.44], [r - 0.4, 0.34], [0.01, 0.34]], [0, 0, 0], '#d8d2c4', 20);
      m.mat('tecido');
      m.disco(r - 0.4, [0, 0.36, 0], '#6a4a30', 14);
      for (let i = 0; i < 9; i++) m.fofo([0.4, 0.3, 0.4], [Math.sin(i * 0.698) * (r - 0.75), 0.33, Math.cos(i * 0.698) * (r - 0.75)], i % 3 ? '#4f8f3a' : '#d0508a', { m: 2, quina: 2.4, tapa: false });
      m.em(0, 0.3, 0, 0, () => arvore(m, alt, copa, s));
    });
    p.coluna(r, 0.43, x, z);
    p.coluna(0.3, 3, x, z);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + 0.3;
      assento('Banco da árvore', 'patio', x + Math.sin(a) * (r - 0.16), z + Math.cos(a) * (r - 0.16), a, 0.45, 0.6);
    }
  };
  canteiro(0, -18.2, 1.75, 4.6, 2.9, 0.4);
  canteiro(-7, -22.4, 1.1, 3.6, 1.7, 1.9);
  canteiro(7, -14, 1.1, 3.7, 1.7, 3.1);
  for (const [x, z, ry] of [[-6.2, -12.4, 0], [6.4, -23.6, PI], [-9, -16.2, PI / 2], [9, -19.6, -PI / 2]] as const) {
    p.movel(x, z, ry, [2, 0.45, 0.45], () => bancoDePatio(m, 2));
    for (const s of [-0.5, 0.5]) assento('Banco', 'patio', x + Math.cos(ry) * s, z - Math.sin(ry) * s, ry, 0.46);
  }
  [['#1f8f3a', '#f2d21b', '#1d3f8f'], ['#1f8f3a', '#f2d21b', '#ffffff'], ['#f2f2ee', '#3f8f76', '#f2c12e']].forEach((c, i) => {
    p.poe(3.4 + i * 1.1, -24.6, 0, () => { m.mat('granito'); m.bloco([0.5, 0.18, 0.5], [0, 0, 0], '#d8d2c4'); mastro(m, 5.4 + (i === 0 ? 0.4 : 0), c as [Cor, Cor, Cor]); });
    p.coluna(0.22, 1.5, 3.4 + i * 1.1, -24.6);
  });
  p.poe(-10.2, -10.8, 0, () => lixeira(m, '#c0392b', 0.2, 0.6));
  p.poe(-9.7, -10.8, 0, () => lixeira(m, '#2c63b8', 0.2, 0.6));
  // amarelinha pintada no chão
  p.poe(-3.6, -13.2, 0.3, () => {
    m.mat('tinta');
    for (let i = 0; i < 8; i++) for (const s of i % 3 === 2 ? [-1, 1] : [0]) {
      const [x, z] = [s * 0.24, -i * 0.46];
      linha(m, x - 0.22, z, x + 0.22, z, '#ffffff', 0.04);
      linha(m, x - 0.22, z - 0.44, x + 0.22, z - 0.44, '#ffffff', 0.04);
      linha(m, x - 0.22, z, x - 0.22, z - 0.44, '#f2c12e', 0.04);
      linha(m, x + 0.22, z, x + 0.22, z - 0.44, '#f2c12e', 0.04);
    }
  });
  // onde a turma faz roda no recreio
  for (const [cx, cz, n] of [[3.6, -12.4, 3], [-3.4, -23.6, 4], [8.6, -16.8, 2], [-8.6, -13.8, 2], [3.9, -20.8, 3]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI + cx;
      M.rodas.push({ ala: 'patio', x: cx + Math.sin(a) * 0.62, z: cz + Math.cos(a) * 0.62, ry: a + PI, h: 0, quem: null });
    }
  }
  void lugar;
}

// ------------------------------------------------------------------ diretoria e professores

function diretoria({ p, assento, placa, M }: Sinal): void {
  const { m } = p;
  p.poe(-10.7, -2.6, 0, () => tapete(m, 3.2, 2.2, PANO_TAPETE));
  p.movel(-10.7, -2.0, PI, [1.9, 0.76, 0.75], () => escrivaninha(m, 1.9, '#7a4a28'));
  p.poe(-10.7, -1.15, PI, () => cadeiraGiratoria(m, '#5a2320'));
  M.mestre.diretoria = { ala: 'diretoria', x: -11.6, z: -1.2, ry: PI, h: 0, quem: null };
  for (const x of [-11.3, -10.1]) {
    p.poe(x, -3.6, 0, () => cadeiraMadeira(m, '#7a4a28', false));
    p.coluna(0.2, 0.44, x, -3.6);
    assento('Cadeira da diretoria', 'diretoria', x, -3.6, 0, 0.46, -0.66);
  }
  p.movel(-7.6, -3.6, -PI / 2, [1.9, 0.45, 0.85], () => sofa(m, 1.9, 0.85));
  assento('Sofá', 'diretoria', -7.75, -3.2, -PI / 2, 0.48, 0.75);
  p.movel(-13.6, -1.2, PI / 2, [0.48, 1.32, 0.6], () => arquivo(m));
  p.movel(-13.6, -1.8, PI / 2, [0.48, 1.32, 0.6], () => arquivo(m));
  p.movel(-13.66, -4.4, PI / 2, [2.2, 2.1, 0.32], () => estanteDeLivros(m, 2.2, 2.1, false, 5));
  p.poe(-8.0, -0.5, 0, () => planta(m, 1.0));
  p.poe(-13.3, -0.4, PI, () => mastro(m, 2.3, ['#1f8f3a', '#f2d21b', '#1d3f8f']));
  placa(['DIRETORA', 'MARTA AZEVEDO'], 1.0, 0.36, -8.4, 2.1, -0.02, PI, '#7a4a28', '#f7f1d0');
  p.poe(-7.12, -5.6, -PI / 2, () => quadro(m, QUADRO.relogio, 0.42, 0.42), 2.2);
  p.poe(-13.88, -2.9, PI / 2, () => quadro(m, QUADRO.jangada, 0.9, 0.68), 1.75);
}
const PANO_TAPETE = PANO.xadrez ?? 0;

function professores({ p, assento, placa }: Sinal): void {
  const { m } = p;
  p.movel(10.4, -3.2, 0, [2.8, 0.75, 1.15], () => {
    mesaMadeira(m, 2.8, 1.15, 0.75, '#a9784a');
    m.mat('liso');
    for (let i = 0; i < 7; i++) m.em(-1.1 + i * 0.36, 0.757, ((i * 3) % 4) * 0.2 - 0.3, i * 0.7, () => m.bloco([0.21, 0.012 + (i % 3) * 0.02, 0.29], [0, 0, 0], ['#fbfaf4', '#c8d8e8', '#e8dcc0'][i % 3], { faces: 'ftdec', tapa: false }));
    copo(m, 0.4, 0.75, 0.3, '#3a1a0c');
  });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const [x, z, ry] = [10.4 + (i - 1) * 0.9, -3.2 + s * 0.95, s > 0 ? PI : 0];
    p.poe(x, z, ry, () => cadeiraMadeira(m, '#8a5f38'));
    p.coluna(0.2, 0.44, x, z);
    assento('Cadeira', 'professores', x, z, ry, 0.46, -0.66);
  }
  p.movel(13.67, -3.4, -PI / 2, [10 * 0.38, 1.85, 0.45], () => armarios(m, 10, '#8a9a94'));
  p.movel(7.5, -1.6, PI / 2, [1.4, 0.76, 0.7], () => { escrivaninha(m, 1.4, '#c9a878'); m.em(-0.1, 0, 0, 0, () => computador(m, 0, 0.757, null)); });
  p.poe(8.3, -1.6, -PI / 2, () => cadeiraGiratoria(m, '#2c3e58'));
  p.movel(7.4, -4.4, PI / 2, [0.32, 1.36, 0.32], () => bebedouro(m));
  p.movel(12.9, -0.45, PI, [1.2, 0.85, 0.5], () => {
    balcao(m, 1.2, 0.5, 0.85, ['compensado', '#a9784a'], ['granito', '#d8d2c4']);
    m.mat('liso', 0, { brilho: 0.5 });
    m.cilindro(0.07, 0.06, 0.28, [-0.3, 0.85, 0], '#c0392b', { lados: 10, tapa: false });
    for (let i = 0; i < 4; i++) m.cilindro(0.03, 0.025, 0.06, [0.05 + i * 0.1, 0.85, 0.05], '#ffffff', { lados: 8, tapa: false });
  });
  placa(['REUNIÃO DE PAIS', 'SEXTA, 18 H'], 1.1, 0.7, 12.4, 1.9, -6.88, 0, '#f7f1d0', '#1f2a1a');
  p.poe(8.4, -6.88, 0, () => quadro(m, QUADRO.calendario, 0.5, 0.65), 1.8);
}

// ------------------------------------------------------------------ salas de aula

/** Sala comum: lousa no fundo, 16 carteiras, a mesa de quem ensina do lado da janela (`j`). */
function aula(s: Sinal, id: Id, j: 1 | -1, cartazes: string[][]): void {
  const { p, assento, placa, M } = s;
  const { m } = p;
  const [x0, z0, x1, z1] = ALAS[id].r;
  const cx = (x0 + x1) / 2;
  p.poe(cx + j * 0.3, z0 + 0.01, 0, () => lousa(m, 4.6, 1.25), 1.75);
  p.movel(cx + j * 2.9, z0 + 1.5, 0, [1.4, 0.76, 0.7], () => escrivaninha(m, 1.4, '#c9a878'));
  p.poe(cx + j * 2.9, z0 + 0.75, 0, () => cadeiraMadeira(m, '#a9784a', false));
  M.mestre[id] = { ala: id, x: cx + j * 0.9, z: z0 + 1.0, ry: 0, h: 0, quem: null };
  const nome = id === 'sala3' ? 1.28 : 1.36;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const [x, z] = [cx + (c - 1.5) * 1.75, z0 + 3.3 + r * nome];
    p.poe(x, z, PI, () => carteira(m, (r + c) % 2 ? '#c9a878' : '#b98a52'));
    p.solido(0.6, 0.74, 0.42, x, z - 0.6);
    p.coluna(0.2, 0.44, x, z);
    m.mat('liso');
    if ((r * 3 + c) % 3 !== 1) p.poe(x, z - 0.6, 0.2 * ((c % 3) - 1), () => m.bloco([0.2, 0.018, 0.27], [0, 0.736, 0], ['#2c63b8', '#c0392b', '#2f8f3a', '#fbfaf4'][(r + c * 3) % 4], { faces: 'ftdec', tapa: false }));
    assento('Carteira', id, x, z, PI, 0.46, -0.6);
  }
  p.ventilador(cx - 1.9, (z0 + z1) / 2 - 0.4);
  p.ventilador(cx + 1.9, (z0 + z1) / 2 - 0.4);
  p.poe(cx - j * 4.0, z0 + 1.9, 0, () => lixeira(m, '#2c63b8'));
  const parede = j < 0 ? x1 - 0.02 : x0 + 0.02;
  cartazes.forEach((t, i) => placa(t, 1.5, 0.85, parede, 1.95, z1 - 1.5 - i * 1.9, (j * PI) / 2, ['#f7f1d0', '#dfeaf0'][i % 2], '#1f2a4a'));
  p.poe(j < 0 ? x1 - 0.01 : x0 + 0.01, z0 + 2.3, (j * PI) / 2, () => quadro(m, QUADRO.relogio, 0.4, 0.4), 2.45);
}

function artes({ p, assento, placa, M }: Sinal): void {
  const { m } = p;
  const [x0, z0, x1, z1] = ALAS.sala4.r;
  const cx = (x0 + x1) / 2;
  p.poe(cx - 0.3, z0 + 0.01, 0, () => lousa(m, 3.6, 1.25), 1.75);
  p.movel(cx + 2.9, z0 + 1.3, 0, [1.4, 0.76, 0.7], () => escrivaninha(m, 1.4, '#c9a878'));
  M.mestre.sala4 = { ala: 'sala4', x: cx - 0.6, z: z0 + 1.0, ry: 0, h: 0, quem: null };
  const TINTA = ['#c0392b', '#2c63b8', '#f2c12e', '#2f8f3a', '#a0629a', '#e0813a'];
  for (const tx of [-1.95, 1.75]) for (const tz of [3.2, 5.9]) {
    const [x, z] = [cx + tx, z0 + tz];
    p.movel(x, z, 0, [1.3, 0.74, 1.9], () => {
      mesaMadeira(m, 1.3, 1.9, 0.74, '#d8c49a');
      m.mat('liso', 0, { brilho: 0.3 });
      for (let i = 0; i < 5; i++) m.cilindro(0.04, 0.035, 0.09, [Math.sin(i * 1.3) * 0.16, 0.74, -0.3 + i * 0.15], TINTA[(i + Math.round(tz)) % 6], { lados: 8, tapa: false });
      for (const s of [-1, 1]) for (const q of [-1, 1]) m.em(s * 0.38, 0.742, q * 0.5, s * 0.1, () => { m.bloco([0.3, 0.006, 0.4], [0, 0, 0], '#fdfcf6', { faces: 'c', tapa: false }); m.bloco([0.18, 0.004, 0.1], [0, 0.007, 0.05 * q], TINTA[(q + s + 2 + Math.round(tx)) % 6 < 0 ? 0 : (q + s + 2 + Math.round(tx + 3)) % 6], { faces: 'c', tapa: false }); });
    });
    for (const s of [-1, 1]) for (const q of [-1, 1]) {
      const [ax, az, ry] = [x + s * 0.93, z + q * 0.5, s > 0 ? -PI / 2 : PI / 2];
      p.poe(ax, az, 0, () => tamborete(m, 0.46, ['madeira', '#b98a52'], '#5a3a22', 0.17));
      p.coluna(0.17, 0.44, ax, az);
      assento('Banquinho', 'sala4', ax, az, ry, 0.47, -0.55);
    }
  }
  [['#2c63b8', '#5aa9e0', '#f2c12e'], ['#2f8f3a', '#e0813a', '#c0392b']].forEach((c, i) => {
    p.poe(x1 - 0.7, z0 + 3.4 + i * 2.9, -PI / 2, () => cavalete(m, c));
    p.coluna(0.3, 1.2, x1 - 0.7, z0 + 3.4 + i * 2.9);
  });
  // o varal com os trabalhos da turma
  for (let i = 0; i < 6; i++) placa([], 0.62, 0.8, x0 + 1.2 + i * 1.25, 1.95, z1 - 0.02, PI, '#fdfcf6', '#1d1d1f', (g, w, h) => {
    // xilogravura de cordel: sol, mandacaru, jangada, casa, peixe e estrela
    g.fillStyle = TINTA[i];
    g.fillRect(0.05, 0.05, w - 0.1, h - 0.1);
    g.fillStyle = '#1d1d1f';
    g.beginPath();
    if (i % 3 === 0) { g.arc(0.31, 0.3, 0.12, 0, 7); g.rect(0.1, 0.55, 0.42, 0.06); g.rect(0.28, 0.5, 0.06, 0.2); }
    else if (i % 3 === 1) { g.moveTo(0.31, 0.12); g.lineTo(0.5, 0.5); g.lineTo(0.31, 0.5); g.rect(0.12, 0.55, 0.4, 0.07); }
    else { g.rect(0.27, 0.15, 0.08, 0.55); g.rect(0.13, 0.3, 0.07, 0.2); g.rect(0.13, 0.45, 0.16, 0.06); g.rect(0.42, 0.24, 0.07, 0.2); g.rect(0.33, 0.4, 0.16, 0.06); }
    g.fill();
  });
  p.ventilador(cx - 0.1, (z0 + z1) / 2);
}

function laboratorio({ p, assento, placa, M }: Sinal): void {
  const { m } = p;
  const [x0, z0, x1, z1] = ALAS.lab.r;
  const cx = (x0 + x1) / 2;
  p.poe(cx - 0.3, z0 + 0.01, 0, () => lousa(m, 3.6, 1.25), 1.85);
  p.movel(cx + 2.7, z0 + 1.35, 0, [1.7, 0.89, 0.75], () => bancadaDeLab(m, 1.7, 0.75, 2));
  M.mestre.lab = { ala: 'lab', x: cx - 0.6, z: z0 + 1.0, ry: 0, h: 0, quem: null };
  [[-2.1, 3.0], [2.1, 3.0], [-2.1, 5.7], [2.1, 5.7]].forEach(([dx, dz], i) => {
    const [x, z] = [cx + dx, z0 + dz];
    p.movel(x, z, 0, [2.9, 0.89, 0.95], () => bancadaDeLab(m, 2.9, 0.95, i));
    p.poe(x + 0.55, z, 0.4, () => microscopio(m), 0.89);
    for (let k = 0; k < 3; k++) {
      const ax = x + (k - 1) * 0.85;
      p.poe(ax, z + 0.82, 0, () => tamborete(m, 0.6, ['liso', '#2f6fa8'], '#5a6a72', 0.17));
      p.coluna(0.17, 0.44, ax, z + 0.82);
      assento('Banquinho', 'lab', ax, z + 0.82, PI, 0.61, -0.6);
    }
  });
  p.movel(x0 + 2.2, z1 - 0.22, PI, [3.4, 2.1, 0.4], () => {
    const ys = [0.1, 0.55, 1.0, 1.45];
    estante(m, 3.4, 0.4, 2.1, ys, 'compensado', '#c9a878');
    m.mat('liso', 0, { brilho: 0.7 });
    ys.forEach((y, a) => { for (let i = 0; i < 15; i++) m.cilindro(0.055, 0.05, 0.16 + ((i + a) % 3) * 0.05, [-1.5 + i * 0.215, y + 0.025, 0], ['#8ac4e0', '#c8e0a8', '#e8c47a', '#d8a0b8', '#f2f2ee'][(i * 2 + a) % 5], { lados: 8, tapa: false }); });
  });
  placa(['USE SEMPRE', 'ÓCULOS E JALECO'], 1.5, 0.6, x0 + 0.02, 2.2, z1 - 3.0, PI / 2, '#f2c12e', '#1d1d1f');
  placa(['H  He  Li  Be  B  C  N  O', 'F  Ne  Na  Mg  Al  Si  P  S', 'Fe  Cu  Zn  Ag  Au  Hg  Pb'], 2.4, 1.0, cx + 2.2, 1.9, z1 - 0.02, PI, '#dfeaf0', '#1f3f6a');
}

function biblioteca({ p, assento, placa, M }: Sinal): void {
  const { m } = p;
  const [x0, z0, x1] = ALAS.biblioteca.r;
  p.movel(18.5, z0 + 0.17, 0, [8.2, 2.3, 0.3], () => estanteDeLivros(m, 8.2, 2.3, false, 1));
  p.movel(20.3, -23.2, 0, [4.4, 1.9, 0.56], () => estanteDeLivros(m, 4.4, 1.9, true, 2));
  // a roda de leitura do Clube do Livro
  p.poe(16.1, -22.4, 0, () => tapete(m, 2.7, 2.9, PANO_TAPETE));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * PI + 0.3;
    const [x, z] = [16.1 + Math.sin(a) * 1.05, -22.4 + Math.cos(a) * 1.05];
    p.poe(x, z, a, () => { m.mat('tecido'); m.fofo([0.56, 0.42, 0.56], [0, 0, 0], ['#c0392b', '#2c63b8', '#e0a030', '#2f8f3a', '#a0629a', '#e0813a'][i], { m: 4, quina: 3 }); });
    p.coluna(0.24, 0.3, x, z);
    assento('Pufe', 'biblioteca', x, z, a + PI, 0.42, -0.6);
  }
  for (const [x, z] of [[20.6, -20.7], [20.6, -18.6]]) {
    p.movel(x, z, 0, [2.0, 0.75, 0.95], () => {
      mesaMadeira(m, 2.0, 0.95, 0.75, '#8a5f38');
      m.mat('liso');
      for (let i = 0; i < 3; i++) m.em(-0.6 + i * 0.6, 0.757, ((i * 2) % 3) * 0.16 - 0.16, i, () => m.bloco([0.17, 0.035, 0.24], [0, 0, 0], ['#7a1f1a', '#1f3f6a', '#c79a3a'][i], { faces: 'ftdec', tapa: false }));
    });
    for (const s of [-1, 1]) for (const q of [-0.5, 0.5]) {
      const [ax, az, ry] = [x + q, z + s * 0.78, s > 0 ? PI : 0];
      p.poe(ax, az, ry, () => cadeiraMadeira(m, '#8a5f38'));
      p.coluna(0.2, 0.44, ax, az);
      assento('Cadeira', 'biblioteca', ax, az, ry, 0.46, -0.6);
    }
  }
  p.movel(16.2, -18.0, PI, [1.9, 1.1, 0.7], () => recepcao(m, 1.9, '#7a4a3a', '#d8c49a'));
  M.mestre.biblioteca = { ala: 'biblioteca', x: 16.2, z: -17.45, ry: PI, h: 0, quem: null };
  placa(['SILÊNCIO,', 'POR FAVOR'], 1.4, 0.56, x0 + 0.02, 2.0, -18.1, PI / 2, '#7a1f1a');
  placa(['CLUBE DO LIVRO', 'TODA TARDE NA RODA'], 1.8, 0.6, x0 + 0.02, 2.0, -22.6, PI / 2, '#c79a3a', '#1d1d1f');
  p.poe(x1 - 0.5, -17.6, 0, () => planta(m, 1.0));
}

/** Os dois banheiros são iguais, um de cada lado: `l` 1 é o masculino (oeste), -1 o feminino (leste). */
function banheiro({ p, placa }: Sinal, l: 1 | -1): void {
  const { m } = p;
  const [cor, porta] = l > 0 ? ['#4a7fb0', '#5f93c0'] : ['#b0508a', '#c56a9e'];
  for (let i = 0; i < 5; i++) {
    const x = l * (-22.3 + i * 1.15);
    p.poe(x, -25.75, PI, () => vasoSanitario(m));
    p.solido(0.4, 0.8, 0.6, x, -25.5);
    p.movel(x + l * 0.575, -25.85, 0, [0.05, 2.0, 1.5], () => { m.mat('liso', 0, { brilho: 0.2 }); m.bloco([0.05, 1.8, 1.5], [0, 0.2, 0], cor); });
    // a portinha entreaberta
    p.poe(x - l * 0.45, -26.6, l * (-0.9 + (i % 2) * 0.5), () => { m.mat('liso', 0, { brilho: 0.2 }); m.em(l * 0.4, 0.2, 0, 0, () => m.bloco([0.8, 1.7, 0.03], [0, 0, 0], porta, { faces: 'ftdecb', tapa: false })); });
  }
  for (let i = 0; i < 4; i++) {
    const x = l * (-21.8 + i * 1.5);
    p.poe(x, -28.6, 0, () => lavatorio(m));
    p.solido(0.5, 0.86, 0.5, x, -28.6);
    p.poe(x, -28.88, 0, () => quadro(m, QUADRO.espelho, 0.5, 0.65), 1.5);
  }
  p.poe(l * -14.5, -25.5, 0, () => lixeira(m, '#8a8f96', 0.18, 0.5));
  const xp = l * -19.5;
  p.ponto('Pia', xp, 1, -28.2, 2.6, () => [{ label: 'Lavar o rosto', run: () => { p.ctx.needs?.add('higiene', 6); p.ctx.needs?.add('calor', -12); p.ctx.audio.oneShot('drink', p.em(xp, 1, -28.4)); p.ctx.hud.toast('Que água boa! Refrescou.', 2.5); } }]);
  placa(['LAVE AS MÃOS'], 1.3, 0.3, xp, 2.35, -28.88, 0, cor);
}

// ------------------------------------------------------------------ os pátios da frente e de trás

/** Onde o ônibus escolar para, no pátio da frente (x, z), com a frente para a escola. */
export const VAGA_DO_ONIBUS: [number, number] = [-13, 8.4];

/** Do portão da rua até a porta: o caminho, os canteiros, as bicicletas e a vaga do ônibus escolar. */
function frente({ p, placa, assento, M }: Sinal): void {
  const { m } = p;
  const roda = (cx: number, cz: number, n: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI + cx; M.rodas.push({ ala: 'frente', x: cx + Math.sin(a) * 0.62, z: cz + Math.cos(a) * 0.62, ry: a + PI, h: 0, quem: null }); } };
  // o caminho de ladrilho até a porta
  p.poe(0, 8.1, 0, () => {
    m.mat('ceramica', 0, { brilho: 0.2 });
    for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) {
      const [x, z] = [-1.8 + j * 1.2, 7.8 - i * 1.56];
      m.quad([x, 0.006, z], [x + 1.2, 0.006, z], [x + 1.2, 0.006, z - 1.56], [x, 0.006, z - 1.56], (i + j) % 2 ? '#a8553c' : '#d8c8a4');
    }
  });
  // a marquise da porta, com as colunas
  p.poe(0, 1.4, 0, () => {
    m.mat('tinta');
    m.bloco([6.4, 0.22, 2.4], [0, 3.0, 0], '#f4efdc');
    m.bloco([6.5, 0.3, 0.06], [0, 2.96, 1.22], '#3f8f76');
  });
  for (const s of [-1, 1]) {
    p.poe(s * 2.9, 2.3, 0, () => { m.mat('tinta'); m.bloco([0.3, 3, 0.3], [0, 0, 0], '#f4efdc'); m.bloco([0.32, 1.1, 0.32], [0, 0, 0], '#3f8f76', { tapa: false }); });
    p.solido(0.3, 3, 0.3, s * 2.9, 2.3);
  }
  placa(['LICEU DO BAIRRO'], 6.2, 0.62, 0, 3.66, 0.22, 0, '#1f4f3f', '#f2d27a');
  placa(['SEJAM BEM-VINDOS', 'ANO LETIVO DE 2004'], 2.2, 0.5, -4.6, 2.2, 0.22, 0, '#f2c12e', '#1d3f2f');
  placa(['ENTRADA DOS ALUNOS', 'O SINO TOCA ÀS 8:00'], 2.2, 0.5, 4.6, 2.2, 0.22, 0, '#2f5f8a');
  // canteiros compridos com árvore, dos dois lados do caminho
  for (const s of [-1, 1]) {
    const [x, z] = [s * 5.2, 8.2];
    p.poe(x, z, 0, () => {
      m.mat('granito');
      m.bloco([3.2, 0.42, 6.2], [0, 0, 0], '#d8d2c4', { faces: 'ftdec' });
      m.mat('tecido');
      m.bloco([2.8, 0.02, 5.8], [0, 0.42, 0], '#5a8f3e', { faces: 'c', tapa: false });
      for (let i = 0; i < 12; i++) m.fofo([0.5, 0.36, 0.5], [((i % 2) * 2 - 1) * 1.05, 0.4, -2.5 + Math.floor(i / 2)], i % 3 ? '#4f8f3a' : ['#d0508a', '#e0a030', '#c0392b', '#e8e0f0'][i / 3], { m: 2, quina: 2.4, tapa: false });
      m.em(0, 0.38, 0, 0, () => arvore(m, 4.4, 2.3, s + 2));
    });
    p.solido(3.2, 0.42, 6.2, x, z);
    p.coluna(0.3, 3, x, z);
    for (const q of [-1.8, 0, 1.8]) assento('Beira do canteiro', 'frente', x - s * 1.46, z + q, (-s * PI) / 2, 0.44, 0.6);
  }
  p.movel(11.6, 1.0, 0, [4.2, 1.0, 1.5], () => bicicletario(m, 9));
  for (const [x, z, ry] of [[9.4, 6.2, PI / 2], [9.4, 10.4, PI / 2], [16.6, 8.4, -PI / 2], [-8, 15.3, PI]] as const) {
    p.movel(x, z, ry, [2, 0.45, 0.45], () => bancoDePatio(m, 2));
    for (const s of [-0.5, 0.5]) assento('Banco', 'frente', x + Math.cos(ry) * s, z - Math.sin(ry) * s, ry, 0.46);
  }
  // a vaga do ônibus escolar e o portão grande
  p.poe(-13, 8.4, 0, () => {
    m.mat('tinta');
    for (const [x0, z0, x1, z1] of [[-1.8, -5, -1.8, 5.4], [1.8, -5, 1.8, 5.4], [-1.8, -5, 1.8, -5]] as const) linha(m, x0, z0, x1, z1, '#f2c12e', 0.12);
  });
  // (quem anda pela escola sempre dá a volta na vaga)
  p.moveis.push({ x: VAGA_DO_ONIBUS[0], z: VAGA_DO_ONIBUS[1], w: 2.4, d: 7.6 });
  p.poe(-13, 15.96, PI, () => {
    m.mat('liso', 0, { brilho: 0.2 });
    for (const s of [-1, 1]) m.bloco([2.1, 2.7, 0.06], [s * 1.06, 0.05, 0], '#2f6f58', { faces: 'ftdec', tapa: false });
    for (let i = 0; i < 9; i++) m.bloco([0.05, 2.6, 0.05], [-2 + i * 0.5, 0.1, 0.05], '#3f8f76', { faces: 'ftde', tapa: false });
  });
  placa(['ÔNIBUS ESCOLAR', 'PARADA DOS ALUNOS'], 1.7, 0.46, -13, 3.2, 15.98, PI, '#f2c12e', '#1d1d1f');
  placa(['ESTUDAR É UM DIREITO.', 'CUIDE DA SUA ESCOLA.'], 3.4, 0.7, 7.5, 2.4, 15.98, PI, '#1f4f3f', '#f7f1d0');
  p.poe(2.4, 15.4, 0, () => lixeira(m, '#2f8f3a', 0.22, 0.65));
  p.poe(-2.4, 3.6, 0, () => lixeira(m, '#c0392b', 0.22, 0.65));
  roda(12.6, 6.6, 3);
  roda(13, 11.4, 4);
  roda(-8.4, 4.2, 3);
  roda(-8.8, 11.8, 3);
}

/** Atrás da escola: onde a turma se junta antes do sino. Caçambas, latões e carteiras velhas dão esconderijo. */
function quintal({ p, placa, assento, M }: Sinal): void {
  const { m } = p;
  const roda = (cx: number, cz: number, n: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI + cx; M.rodas.push({ ala: 'quintal', x: cx + Math.sin(a) * 0.62, z: cz + Math.cos(a) * 0.62, ry: a + PI, h: 0, quem: null }); } };
  // (a primeira ponta de banco é o canto quieto da Rita)
  for (const [x, z, ry] of [[-13.3, -58.6, PI / 2], [-4.6, -61.4, 0], [3.2, -61.4, 0], [0, -46.8, PI]] as const) {
    p.movel(x, z, ry, [2, 0.45, 0.45], () => bancoDePatio(m, 2));
    for (const s of [-0.5, 0.5]) assento('Banco', 'quintal', x + Math.cos(ry) * s, z - Math.sin(ry) * s, ry, 0.46);
  }
  // a mangueira grande no meio
  p.poe(-1, -54, 0, () => {
    m.mat('granito');
    m.torno([[1.5, 0], [1.5, 0.4], [1.15, 0.42], [1.13, 0.32], [0.01, 0.32]], [0, 0, 0], '#c9c0ae', 18);
    m.mat('tecido');
    m.disco(1.13, [0, 0.34, 0], '#6a4a30', 14);
    m.em(0, 0.28, 0, 0, () => arvore(m, 4.8, 3.2, 5.3));
  });
  p.coluna(1.5, 0.41, -1, -54);
  p.coluna(0.32, 3, -1, -54);
  for (let i = 0; i < 5; i++) { const a = i * 1.257; assento('Banco da mangueira', 'quintal', -1 + Math.sin(a) * 1.35, -54 + Math.cos(a) * 1.35, a, 0.43, 0.6); }
  // o canto do lixo
  for (const [x, z, c] of [[11.6, -60.9, '#2f6f45'], [8.9, -60.9, '#2f6f45'], [-11.6, -48.2, '#35587a']] as const) p.movel(x, z, z < -60 ? 0 : PI, [2, 1.2, 1.1], () => cacamba(m, c));
  for (const [x, z, c] of [[6.9, -61.3, '#3a6fa0'], [6.2, -60.7, '#7a5a3a'], [13.3, -58.9, '#3a6fa0'], [-13.4, -51.4, '#7a5a3a'], [-12.7, -51.5, '#6a7075'], [7.4, -46.8, '#6a7075'], [6.7, -46.8, '#3a6fa0']] as const) {
    p.poe(x, z, x, () => latao(m, c, x > 0));
    p.coluna(0.3, 0.95, x, z);
  }
  // carteiras quebradas empilhadas num canto
  for (const [x, z, ry, y] of [[-11.9, -61, 0.3, 0], [-10.7, -61.2, -0.2, 0], [-11.3, -61.1, 0.8, 0.76]] as const) p.poe(x, z, ry, () => carteira(m, '#c9a26a'), y);
  p.solido(2.6, 1.5, 1.2, -11.3, -61);
  // trave de tijolo riscada na parede e o muro grafitado
  placa([], 3.2, 2.1, 13.86, 1.1, -53.5, -PI / 2, '#d9cba6', '#ffffff', (g, w, h) => { g.strokeStyle = '#ffffff'; g.lineWidth = 0.1; g.strokeRect(0.1, 0.1, w - 0.2, h); });
  placa([], 8.4, 2.3, 0, 1.45, -61.96, 0, '#2f9a8a', '#ffffff', (g, w, h) => {
    const cores = ['#e0813a', '#f2c12e', '#d0508a', '#2c63b8', '#8a4fb0', '#1f8f5a'];
    for (let i = 0; i < 16; i++) { g.fillStyle = cores[i % 6]; g.beginPath(); g.arc(((i * 0.618) % 1) * w, ((i * 0.37) % 1) * h, 0.25 + (i % 4) * 0.16, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = '900 1.05px Arial'; g.strokeStyle = '#1d1d1f'; g.lineWidth = 0.22; g.strokeText('LICEU É NÓIS', w / 2, h / 2); g.fillStyle = '#fff6d8'; g.fillText('LICEU É NÓIS', w / 2, h / 2);
  });
  placa(['PROIBIDO JOGAR LIXO', 'FORA DA CAÇAMBA'], 1.8, 0.46, 10.2, 2.4, -61.96, 0, '#c0392b');
  roda(-6.6, -50, 4);
  roda(6, -51, 4);
  roda(-7, -57.4, 3);
  roda(7.6, -56.4, 4);
  roda(2.6, -49.4, 2);
}

// ------------------------------------------------------------------ cantina

function cantina({ p, assento, placa, M }: Sinal): void {
  const { m, vidro } = p;
  for (const [i, z] of [-31.4, -34.7].entries()) for (const s of [-1, 1]) {
    const x = s * 4.45;
    p.poe(x, z, 0, () => mesaDeRefeitorio(m, 5, (i + (s > 0 ? 1 : 0)) % 2 ? '#e0a030' : '#3f8f76'));
    p.solido(5, 0.74, 0.72, x, z);
    for (const q of [-1, 1]) {
      p.solido(5, 0.44, 0.28, x, z + q * 0.66);
      for (let k = 0; k < 5; k++) assento('Banco da cantina', 'cantina', x + (k - 2) * 0.95, z + q * 0.66, q > 0 ? PI : 0, 0.46, -0.45);
    }
  }
  // o balcão da merenda, de parede a parede
  p.movel(-1.6, -37.6, 0, [14.6, 1.0, 0.8], () => {
    balcao(m, 14.6, 0.8, 0.95, ['azulejo', '#ffffff'], ['inox', '#dfe3e6'], { friso: '#e0a030' });
    m.mat('inox');
    for (let i = 0; i < 6; i++) {
      const x = -2.6 + i * 0.62;
      m.bloco([0.54, 0.03, 0.46], [x, 0.95, -0.05], '#b9c0c4', { faces: 'ftdec', tapa: false });
      m.mat('tecido');
      m.fofo([0.46, 0.06, 0.38], [x, 0.965, -0.05], ['#8a5a2a', '#f4efe0', '#6a3a22', '#5f9a3a', '#e0813a', '#d8b06a'][i], { m: 3, tapa: false });
      m.mat('inox');
    }
    for (let i = 0; i < 3; i++) m.em(1.7 + i * 0.5, 0.95, 0.05, 0.1 * i, () => bandejaDaMerenda(m));
  });
  p.poeV(-3.7, -37.35, 0, () => { vidro.mat('liso', 0, { brilho: 0.9 }); vidro.quad([-2.5, 1.0, 0], [1.8, 1.0, 0], [1.8, 1.45, -0.12], [-2.5, 1.45, -0.12], '#ffffff'); });
  p.solido(3.2, 2, 0.8, 7.3, -37.6);
  p.poeV(7.3, -37.55, 0, () => geladeiraComVidro(m, vidro, 1.6, 0.7, 1.95, p.s.id));
  p.poe(6.1, -37.55, 0, () => { m.mat('compensado'); m.bloco([0.75, 2, 0.6], [0, 0, 0], '#e0a030'); });
  p.poe(8.5, -37.55, 0, () => { m.mat('compensado'); m.bloco([0.75, 2, 0.6], [0, 0, 0], '#e0a030'); });
  // cozinha
  for (const x of [-5, -3.6]) p.movel(x, -41.5, 0, [0.6, 0.9, 0.6], () => { fogao(m); panela(m, 0, 0.93, 0, 0.2, 0.26); });
  p.poe(-4.3, -41.5, 0, () => coifa(m, 2.6, 0.9, 3.7));
  p.movel(-0.4, -41.55, 0, [3.6, 0.9, 0.62], () => {
    balcao(m, 3.6, 0.62, 0.88, ['azulejo', '#ffffff'], ['granito', '#4a4f55']);
    for (let i = 0; i < 4; i++) panela(m, -1.3 + i * 0.62, 0.88, 0, 0.17, 0.2 + (i % 2) * 0.08, '#cfd4d8');
  });
  p.movel(3.2, -41.5, 0, [0.7, 1.7, 0.7], () => geladeira(m));
  p.movel(4.3, -41.5, 0, [0.7, 1.7, 0.7], () => geladeira(m));
  M.mestre.cantina = { ala: 'cantina', x: -3.6, z: -38.6, ry: 0, h: 0, quem: null };
  placa(['CARDÁPIO DA MERENDA', 'SEG  BAIÃO COM CARNE MOÍDA', 'TER  FRANGO COM ARROZ', 'QUA  MACARRONADA', 'QUI  FEIJÃO, ARROZ E OVO', 'SEX  PEIXADA'], 2.6, 1.5, 3.4, 2.5, -41.98, 0, '#1f5a3f', '#f4efdc');
  placa(['PEGUE SUA BANDEJA AQUI'], 3.6, 0.36, 0.2, 3.1, -41.98, 0, '#e0a030', '#1d1d1f');
  p.poe(-8.4, -29.6, 0, () => lixeira(m, '#2f8f3a', 0.24, 0.7));
  p.poe(8.4, -29.6, 0, () => lixeira(m, '#c0392b', 0.24, 0.7));
  for (const x of [-4.4, 4.4]) p.ventilador(x, -32);
}

// ------------------------------------------------------------------ esportes

function quadra({ p, placa, lugar }: Sinal): void {
  const { m } = p;
  const [cx, cz] = [-22.5, -37.3];
  const [hx, hz] = [10.2, 5.4];
  p.poe(cx, cz, 0, () => {
    m.mat('tinta', 0, { brilho: 0.25 });
    const b = '#f4f4ee';
    // o miolo de outra cor
    for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) m.quad([-hx + (i * hx) / 6, 0.003, -hz + ((j + 1) * hz) / 3], [-hx + ((i + 1) * hx) / 6, 0.003, -hz + ((j + 1) * hz) / 3], [-hx + ((i + 1) * hx) / 6, 0.003, -hz + (j * hz) / 3], [-hx + (i * hx) / 6, 0.003, -hz + (j * hz) / 3], '#c4683f');
    for (const s of [-1, 1]) {
      linha(m, -hx, s * hz, hx, s * hz, b, 0.08);
      linha(m, s * hx, -hz, s * hx, hz, b, 0.08);
      arco(m, s * hx, 0, 4, s > 0 ? PI : 0, s > 0 ? 2 * PI : PI, b, 0.08);
      // garrafão do basquete
      linha(m, s * hx, 1.6, s * (hx - 4.4), 1.2, '#f2d21b');
      linha(m, s * hx, -1.6, s * (hx - 4.4), -1.2, '#f2d21b');
      linha(m, s * (hx - 4.4), -1.2, s * (hx - 4.4), 1.2, '#f2d21b');
      // vôlei
      linha(m, s * 6.5, -4.2, s * 6.5, 4.2, '#5fc4e0');
      linha(m, -6.5, s * 4.2, 6.5, s * 4.2, '#5fc4e0');
      linha(m, s * 2.2, -4.2, s * 2.2, 4.2, '#5fc4e0');
    }
    linha(m, 0, -hz, 0, hz, b, 0.08);
    arco(m, 0, 0, 1.6, 0, 2 * PI, b, 0.08);
  });
  for (const s of [-1, 1]) {
    p.poe(cx + s * hx, cz, (-s * PI) / 2, () => trave(m));
    p.solido(1, 2, 0.1, cx + s * (hx + 0.5), cz - 1.5);
    p.solido(1, 2, 0.1, cx + s * (hx + 0.5), cz + 1.5);
    p.solido(0.1, 2, 3, cx + s * (hx + 1), cz);
    p.poe(cx + s * (hx + 0.35), cz, (-s * PI) / 2, () => cesta(m));
  }
  p.movel(cx, -44.75, 0, [21, 0.5, 2.4], () => arquibancada(m, 21, 3, ['#f2c12e', '#3f8f76', '#e9e4d6']));
  p.solido(21, 1.26, 0.8, cx, -45.6);
  p.solido(21, 0.84, 1.6, cx, -45.2);
  // estrutura do telhado
  p.poe(cx, -37.55, 0, () => {
    m.mat('liso');
    for (let i = 0; i < 5; i++) {
      const x = -11.6 + i * 5.8;
      m.cano([[x, 6.9, -8.4], [x, 7.35, 0], [x, 6.9, 8.4]], 0.07, '#7f8a90', 6);
      m.cano([[x, 6.3, -8.4], [x, 6.6, 0], [x, 6.3, 8.4]], 0.05, '#7f8a90', 5);
      for (let k = 0; k < 8; k++) m.cano([[x, 6.35 + (4 - Math.abs(k - 4)) * 0.07, -8 + k * 2], [x, 6.95 + (4 - Math.abs(k - 3)) * 0.1, -7 + k * 2]], 0.03, '#7f8a90', 4);
    }
  });
  placa(['GINÁSIO DO LICEU'], 6, 0.7, cx, 3.3, -29.12, PI, '#1f4f3f', '#f2d21b');
  placa([], 1.8, 0.95, -9.12, 3.4, -37.3, -PI / 2, '#16181b', '#ff5a3a', (g, w, h) => { g.fillStyle = '#ffffff'; g.font = '700 0.16px Arial'; g.textAlign = 'center'; g.fillText('CASA     VISITA', w / 2, 0.24); g.fillStyle = '#ff5a3a'; g.font = '800 0.5px monospace'; g.fillText('02:01', w / 2, h - 0.2); });
  // onde cada um joga
  const L: [number, number][] = [[-8.6, 0], [-4.5, -2.6], [-4.2, 2.8], [-1.4, 0.4], [1.8, -2.2], [4.6, 2.4], [5.2, -1], [8.7, 0.2]];
  for (const [x, z] of L) lugar('quadra', cx + x, cz + z, x < 0 ? PI / 2 : -PI / 2, 0);
}

function luta({ p, placa, lugar }: Sinal): void {
  const { m } = p;
  p.poe(-30.6, -23.9, 0, () => tatame(m, 8, 7, '#2c63b8', '#c0392b'));
  for (const [i, z] of [-26.8, -24.6, -22.4].entries()) {
    p.poe(-24.5, z, 0, () => saco(m, 3.55, ['#7a1f1a', '#1d1d1f', '#7a1f1a'][i]));
    p.coluna(0.22, 1.9, -24.5, z);
  }
  p.movel(-26, -19.35, 0, [4, 0.45, 0.4], () => { m.mat('madeira', 0, { gira: true }); m.bloco([4, 0.06, 0.36], [0, 0.4, 0], '#9a5f34', { faces: 'ftdecb' }); for (const x of [-1.7, 0, 1.7]) m.bloco([0.08, 0.4, 0.3], [x, 0, 0], '#7a4a28'); });
  // berimbau, pandeiro e luvas na parede
  p.poe(-27.5, -19.02, PI, () => {
    m.mat('madeira');
    m.cano([[-0.5, 1.3, 0.05], [-0.28, 1.9, 0.05], [0.15, 2.5, 0.05]], 0.016, '#a87a4e', 5);
    m.mat('liso');
    m.cano([[-0.5, 1.3, 0.06], [0.15, 2.5, 0.06]], 0.003, '#dfe3e6', 3);
    m.torno([[0.02, 0], [0.09, 0.03], [0.1, 0.1], [0.06, 0.16]], [-0.36, 1.45, 0.12], '#b5803a', 9);
    m.cilindro(0.14, 0.14, 0.05, [0.7, 1.8, 0.05], '#e8d8b0', { lados: 14, tapa: false });
  });
  placa(['CARATÊ E CAPOEIRA', 'DISCIPLINA · RESPEITO · CORAGEM'], 3.6, 0.7, -30.6, 2.8, -19.02, PI, '#1d1d1f', '#f2d21b');
  for (const [x, z, ry] of [[-31.6, -25.2, PI / 2], [-29.9, -25.2, -PI / 2], [-31.4, -22.4, PI / 2], [-29.7, -22.4, -PI / 2], [-25.2, -24.6, PI / 2], [-28, -21.2, PI]] as const) lugar('luta', x, z, ry, 0);
}

function piscina({ p, placa, lugar, M }: Sinal): void {
  const { m, vidro } = p;
  const [x0, z0, x1, z1] = TANQUE.r;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  p.poe(cx, cz, 0, () => {
    const F = -TANQUE.fundo;
    const azul = '#7fd0ea';
    m.mat('azulejo', 0, { brilho: 0.5 });
    const N = 12;
    for (let i = 0; i < N; i++) {
      const [a, b] = [-w / 2 + (i * w) / N, -w / 2 + ((i + 1) * w) / N];
      for (let j = 0; j < 5; j++) m.quad([a, F, -d / 2 + ((j + 1) * d) / 5], [b, F, -d / 2 + ((j + 1) * d) / 5], [b, F, -d / 2 + (j * d) / 5], [a, F, -d / 2 + (j * d) / 5], azul);
      m.quad([a, F, -d / 2], [b, F, -d / 2], [b, 0, -d / 2], [a, 0, -d / 2], azul);
      m.quad([b, F, d / 2], [a, F, d / 2], [a, 0, d / 2], [b, 0, d / 2], azul);
    }
    m.quad([-w / 2, F, d / 2], [-w / 2, F, -d / 2], [-w / 2, 0, -d / 2], [-w / 2, 0, d / 2], azul);
    m.quad([w / 2, F, -d / 2], [w / 2, F, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], azul);
    // faixas no fundo, borda e raias
    m.mat('liso');
    const r = d / TANQUE.raias;
    for (let i = 0; i < TANQUE.raias; i++) {
      const z = -d / 2 + (i + 0.5) * r;
      m.quad([-w / 2 + 1.4, F + 0.01, z + 0.13], [w / 2 - 1.4, F + 0.01, z + 0.13], [w / 2 - 1.4, F + 0.01, z - 0.13], [-w / 2 + 1.4, F + 0.01, z - 0.13], '#1f4f8a');
      if (i) {
        const zz = -d / 2 + i * r;
        for (let k = 0; k < 18; k++) m.cano([[-w / 2 + (k * w) / 18, -TANQUE.agua + 0.02, zz], [-w / 2 + ((k + 1) * w) / 18, -TANQUE.agua + 0.02, zz]], 0.05, k % 2 ? '#e8463a' : '#f6f6f2', 5);
      }
    }
    m.mat('granito', 0, { gira: true });
    for (const s of [-1, 1]) {
      m.bloco([w + 0.7, 0.05, 0.35], [0, 0, s * (d / 2 + 0.175)], '#e9e4d6', { faces: 'ftdec', tapa: false });
      m.bloco([0.35, 0.05, d], [s * (w / 2 + 0.175), 0, 0], '#e9e4d6', { faces: 'ftdec', tapa: false });
    }
  });
  p.poeV(cx, cz, 0, () => {
    vidro.mat('liso', 0, { brilho: 0.85 });
    const y = -TANQUE.agua;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) vidro.quad([-w / 2 + (i * w) / 9, y, -d / 2 + ((j + 1) * d) / 5], [-w / 2 + ((i + 1) * w) / 9, y, -d / 2 + ((j + 1) * d) / 5], [-w / 2 + ((i + 1) * w) / 9, y, -d / 2 + (j * d) / 5], [-w / 2 + (i * w) / 9, y, -d / 2 + (j * d) / 5], '#2f9ad0');
  });
  for (let i = 0; i < TANQUE.raias; i++) {
    const z = z0 + ((i + 0.5) * d) / TANQUE.raias;
    p.movel(x0 - 0.55, z, PI / 2, [0.55, 0.42, 0.5], () => blocoDeSaida(m));
    placa([String(i + 1)], 0.3, 0.3, x0 - 0.82, 0.2, z, -PI / 2, '#f0f2ee', '#1f4f8a');
    lugar('piscina', x0 + 2 + ((i * 5) % 7) * 1.7, z, PI / 2, 0);
  }
  // a grade em volta, com o portão fechado: na água só com o professor
  const [gx0, gz0, gx1, gz1] = [x0 - 1.3, z0 - 0.8, x1 + 0.8, z1 + 0.9];
  for (const z of [gz0, gz1]) p.movel((gx0 + gx1) / 2, z, 0, [gx1 - gx0, 1, 0.06], () => grade(m, gx1 - gx0, '#f4f6f4'));
  for (const x of [gx0, gx1]) p.movel(x, (gz0 + gz1) / 2, PI / 2, [gz1 - gz0, 1, 0.06], () => grade(m, gz1 - gz0, '#f4f6f4'));
  placa(['SÓ ENTRE NA ÁGUA', 'COM O PROFESSOR'], 1.5, 0.5, cx, 1.9, -29.12, PI, '#c0392b');
  placa(['PISCINA DO LICEU', '18 METROS'], 3, 0.6, cx, 2.7, -29.12, PI, '#1f4f8a');
  M.mestre.piscina = { ala: 'piscina', x: 14.6, z: -31.2, ry: PI, h: 0, quem: null };
  for (const x of [18, 24, 30]) p.movel(x, -29.5, PI, [2.4, 0.45, 0.45], () => bancoDePatio(m, 2.4));
  for (const x of [32.6, 33.6]) p.poe(x, -29.12, PI, () => { m.mat('inox'); m.cano([[0, 0.9, 0.06], [0, 2.2, 0.06], [0, 2.25, 0.35]], 0.02, '#cfd5d8', 6); m.cilindro(0.09, 0.03, 0.05, [0, 2.2, 0.36], '#cfd5d8', { lados: 10, fundo: true, tapa: false }); });
}

