import { CALCADOS, MEU_JEITO, OUTFITS, ROUPAS_DA_LOJA, type Aparencia, type CharacterModel, type Outfit } from '../player/CharacterModel';
import type { Barba, Corte } from '../player/corpo';
import { armario } from '../economy/Armario';
import { inteiro, lista, type Dados } from '../core/Salvo';

/** O que dá para escolher no salão e nas lojas de roupa: cada peça tem nome, preço e o que muda no corpo. */
export type Parte = 'topo' | 'baixo' | 'pe' | 'cabeca';
export type Pecas = Record<Parte, string>;
export interface Peca {
  id: string;
  nome: string;
  /** Centavos. Zero: já veio com o personagem. */
  preco: number;
  tem: Partial<Outfit>;
}

const LIMPO: Partial<Outfit> = { stripe: '#ffffff', estampa: undefined, numero: undefined, shirtless: false, gola: false };
const topo = (id: string, nome: string, preco: number, tem: Partial<Outfit>): Peca => ({ id, nome, preco, tem: { ...LIMPO, ...tem } });
const baixo = (id: string, nome: string, preco: number, shorts: string, pano: Outfit['pano'], calca = false): Peca => ({ id, nome, preco, tem: { shorts, pano, calca } });
const pe = (id: string, nome: string, preco: number, sandal: string, sola?: string): Peca => ({ id, nome, preco, tem: { sandal, sola, tenis: !!sola } });
const cabeca = (id: string, nome: string, preco: number, cap: string | null, chapeu?: Outfit['chapeu']): Peca => ({ id, nome, preco, tem: { cap, chapeu } });

export const PECAS: Record<Parte, Peca[]> = {
  topo: [
    topo('verdao', 'Camisa do Verdão', 0, { shirt: '#1f8f3a', estampa: 'time', numero: '10' }),
    topo('regata_branca', 'Regata branca', 0, { shirt: '#f2f2ee', stripe: '#f2f2ee', estampa: 'regata' }),
    topo('surfe', 'Camisa de surfe', 0, { shirt: '#2c9fd6', stripe: '#ffd21f', estampa: 'surfe' }),
    topo('tubarao', 'Camisa do Tubarão', 0, { shirt: '#1d3f8f', stripe: '#d62f2f', estampa: 'listras', numero: '9' }),
    topo('sem', 'Sem camisa', 0, { shirt: '#b07a52', stripe: '#b07a52', shirtless: true }),
    topo('polo_vermelha', 'Polo vermelha', 2490, { shirt: '#b3261e', stripe: '#1d2f5a', estampa: 'polo', gola: true }),
    topo('polo_azul', 'Polo azul-marinho', 2490, { shirt: '#1f3560', stripe: '#c9a23a', estampa: 'polo', gola: true }),
    topo('polo_branca', 'Polo branca', 2290, { shirt: '#efeee8', stripe: '#1f6b4a', estampa: 'polo', gola: true }),
    topo('xadrez', 'Camisa xadrez', 2690, { shirt: '#a8332a', stripe: '#1d2433', estampa: 'xadrez', gola: true }),
    topo('social_azul', 'Camisa social azul', 2990, { shirt: '#9cc3e6', estampa: 'botoes', gola: true }),
    topo('florida', 'Camisa florida', 2190, { shirt: '#e85a3a', stripe: '#ffd21f', estampa: 'flores', gola: true }),
    topo('banda', 'Camiseta da banda Trovão', 1790, { shirt: '#1b1b1e', stripe: '#e0a51c', estampa: 'banda' }),
    topo('preta', 'Camiseta preta', 1290, { shirt: '#1d1d1f', stripe: '#c62828', estampa: 'faixa' }),
    topo('praia', 'Camiseta da praia', 1290, { shirt: '#f0b93a', stripe: '#1f5f8f', estampa: 'lisa' }),
    topo('listrada', 'Camisa listrada', 1990, { shirt: '#f2f2ee', stripe: '#1f6b4a', estampa: 'listras', numero: '7' }),
    topo('basquete', 'Regata de basquete', 1890, { shirt: '#5a2a86', stripe: '#f2c12e', estampa: 'regata', numero: '23' }),
    topo('regata_preta', 'Regata preta', 990, { shirt: '#1d1d1f', stripe: '#1d1d1f', estampa: 'regata' }),
  ],
  baixo: [
    baixo('bermuda_azul', 'Bermuda azul de jogo', 0, '#2f4f86', 'tactel'),
    baixo('bermuda_preta', 'Bermuda cinza', 0, '#3a3a3a', 'liso'),
    baixo('tactel_laranja', 'Bermuda de surfe', 0, '#e98d2f', 'tactel'),
    baixo('tactel_branca', 'Bermuda branca', 0, '#f2f2ee', 'tactel'),
    baixo('bermuda_jeans', 'Bermuda jeans', 0, '#4a6488', 'jeans'),
    baixo('bermuda_florida', 'Bermuda florida', 1890, '#b3322a', 'florido'),
    baixo('bermuda_bege', 'Bermuda cáqui', 1990, '#a8946c', 'cargo'),
    baixo('jeans', 'Calça jeans', 3490, '#33496e', 'jeans', true),
    baixo('jeans_claro', 'Calça jeans clara', 3490, '#7f9cc0', 'jeans', true),
    baixo('calca_social', 'Calça social', 3290, '#2b2f3a', 'liso', true),
    baixo('cargo', 'Calça de bolso', 3190, '#6b6a4a', 'cargo', true),
  ],
  pe: [
    pe('chinelo', 'Chinelo amarelo', 0, '#f2d21b'),
    pe('chinelo_azul', 'Chinelo das tiras azuis', 790, '#2c63b8'),
    pe('chinelo_preto', 'Chinelo preto', 890, '#1d1d1d'),
    pe('couro', 'Sandália de couro', 2490, '#5a3218'),
    pe('tenis_branco', 'Tênis branco', 4990, '#eceae4', '#ffffff'),
    pe('tenis_preto', 'Tênis preto', 4590, '#1f1f22', '#f2f2ee'),
    pe('tenis_vermelho', 'Tênis vermelho', 5490, '#b3261e', '#f2f2ee'),
    pe('tenis_azul', 'Tênis azul de futsal', 3990, '#1f4f9a', '#f2f2ee'),
  ],
  cabeca: [
    cabeca('nada', 'Sem boné', 0, null),
    cabeca('bone_vermelho', 'Boné vermelho', 0, '#b52a22'),
    cabeca('tras_vermelho', 'Boné vermelho virado', 0, '#b52a22', 'tras'),
    cabeca('bone_preto', 'Boné preto', 0, '#1d1d1d'),
    cabeca('bone_azul', 'Boné azul', 0, '#1d3f8f'),
    cabeca('bone_branco', 'Boné branco', 990, '#efeee8'),
    cabeca('tras_preto', 'Boné preto virado', 1190, '#1b1b1e', 'tras'),
    cabeca('tras_verde', 'Boné verde virado', 1190, '#1f6b3a', 'tras'),
    cabeca('balde_bege', 'Chapéu de pano', 1490, '#c9b68a', 'balde'),
    cabeca('balde_camuflado', 'Chapéu de pano verde', 1490, '#5f6b3f', 'balde'),
  ],
};
export const NOME_DA_PARTE: Record<Parte, string> = { topo: 'Camisa', baixo: 'Bermuda e calça', pe: 'Calçado', cabeca: 'Boné' };
export const peca = (parte: Parte, id: string): Peca => PECAS[parte].find((q) => q.id === id) ?? PECAS[parte][0];

const COMECO: Pecas = { topo: 'verdao', baixo: 'bermuda_jeans', pe: 'chinelo', cabeca: 'tras_vermelho' };
/** As roupas prontas, peça por peça (as de fábrica e as que as lojas vendiam inteiras). */
const DESMONTA: Record<string, Pecas> = {
  [OUTFITS[0].name]: COMECO,
  [OUTFITS[1].name]: { topo: 'regata_branca', baixo: 'bermuda_preta', pe: 'chinelo', cabeca: 'nada' },
  [OUTFITS[2].name]: { topo: 'surfe', baixo: 'tactel_laranja', pe: 'chinelo', cabeca: 'bone_preto' },
  [OUTFITS[3].name]: { topo: 'tubarao', baixo: 'tactel_branca', pe: 'chinelo', cabeca: 'bone_azul' },
  [OUTFITS[4].name]: { topo: 'sem', baixo: 'bermuda_azul', pe: 'chinelo', cabeca: 'nada' },
  [ROUPAS_DA_LOJA[0].name]: { topo: 'social_azul', baixo: 'calca_social', pe: 'chinelo_preto', cabeca: 'nada' },
  [ROUPAS_DA_LOJA[1].name]: { topo: 'florida', baixo: 'tactel_branca', pe: 'couro', cabeca: 'nada' },
  [ROUPAS_DA_LOJA[2].name]: { topo: 'preta', baixo: 'jeans', pe: 'chinelo_preto', cabeca: 'bone_preto' },
  [ROUPAS_DA_LOJA[3].name]: { topo: 'listrada', baixo: 'bermuda_bege', pe: 'couro', cabeca: 'nada' },
};

/** O que é do jogador e o que ele veste quando monta a roupa. */
class MeuArmario {
  private compradas = new Set<string>();
  /** A roupa montada que vale (a da prova não conta enquanto não é paga). */
  pecas: Pecas = { ...COMECO };
  /** Já montou alguma vez? (só então ela aparece no guarda-roupa) */
  montou = false;
  /** Já viu como se escolhe? */
  viu = false;
  /** Enquanto se experimenta: o que estava valendo antes (é isso que vai para o jogo salvo). */
  prova: { aparencia: Aparencia; roupa: Outfit } | null = null;
  /** Tomando banho: a roupa que ele tirou (é ela que vai para o jogo salvo). */
  noBanho: Outfit | null = null;

  tem(parte: Parte, id: string): boolean {
    return !peca(parte, id).preco || this.compradas.has(id) || ROUPAS_DA_LOJA.some((o) => armario.tem(o.name) && DESMONTA[o.name][parte] === id) || (parte === 'pe' && this.calcado() === id);
  }
  /** O calçado comprado antes de existir a roupa por peças. */
  calcado: () => string | undefined = () => undefined;
  compra(id: string): void {
    this.compradas.add(id);
  }
  veste(p: Pecas): Outfit {
    Object.assign(MEU_JEITO, { calca: false, tenis: false, saia: false, touca: false });
    for (const k of Object.keys(PECAS) as Parte[]) Object.assign(MEU_JEITO, peca(k, p[k]).tem);
    return MEU_JEITO;
  }
  guarda(): Dados {
    return { compradas: [...this.compradas], pecas: { ...this.pecas }, montou: this.montou, viu: this.viu };
  }
  volta(d: Dados, look: CharacterModel): void {
    const ids = new Set(Object.values(PECAS).flatMap((l) => l.map((q) => q.id)));
    this.compradas = new Set(lista(d.compradas).map(String).filter((q) => ids.has(q)));
    const p = (d.pecas ?? {}) as Partial<Pecas>;
    for (const k of Object.keys(PECAS) as Parte[]) this.pecas[k] = peca(k, String(p[k] ?? COMECO[k])).id;
    this.montou = d.montou === true;
    this.viu = d.viu === true;
    this.veste(this.pecas);
    if (look.outfit === MEU_JEITO) look.setOutfit(MEU_JEITO);
  }
}
export const meu = new MeuArmario();

/** As peças do que está vestindo agora. */
export function pecasDe(o: Outfit, calcado?: string): Pecas {
  if (o === MEU_JEITO) return { ...meu.pecas };
  const p = { ...(DESMONTA[o.name] ?? meu.pecas) };
  const c = PECAS.pe.find((q) => q.tem.sandal === calcado && !q.tem.tenis);
  if (c && calcado) p.pe = c.id;
  return p;
}
export const corDoCalcado = (id: string): string | undefined => {
  const cor = peca('pe', id).tem.sandal;
  return CALCADOS.find((c) => c.cor === cor)?.cor;
};
/** O nome da peça de calçado desta cor. */
export const calcadoDaCor = (cor?: string): string | undefined => PECAS.pe.find((q) => q.tem.sandal === cor && !q.tem.tenis)?.id;

// ------------------------------------------------------------------ cabelo e barba

export interface OpcaoDoSalao {
  id: string;
  nome: string;
  preco: number;
  muda: Partial<Aparencia>;
}
export const NATURAL = '#1f140c';
export const CORTES_DO_SALAO: OpcaoDoSalao[] = (
  [
    ['social', 'Social', 500], ['raspado', 'Máquina baixa', 300], ['degrade', 'Degradê', 700], ['espetado', 'Espetado no gel', 700], ['moicano', 'Moicano', 800],
    ['cacheado', 'Cacheado', 700], ['black', 'Black power', 900], ['surfista', 'Surfista', 800], ['trancas', 'Trança nagô', 1500],
  ] as [Corte, string, number][]
).map(([id, nome, preco]) => ({ id, nome, preco, muda: { corte: id, semBone: true } }));
const tinta = (id: string, nome: string, preco: number, hair: string, natural = false): OpcaoDoSalao => ({ id, nome, preco, muda: { hair, mechas: false, fio: natural ? undefined : NATURAL } });
/** (as cinco primeiras cores guardam a ordem dos jogos salvos antigos) */
export const CORES_DO_SALAO: OpcaoDoSalao[] = [
  tinta('natural', 'Natural', 500, NATURAL, true),
  tinta('preto', 'Preto azulado', 1000, '#0d0a09', true),
  tinta('castanho', 'Castanho', 1000, '#4a2a17', true),
  tinta('ruivo', 'Acaju', 1000, '#6e2414'),
  tinta('loiro', 'Loiro descolorido', 1200, '#cfa352'),
  tinta('mel', 'Mel', 1000, '#8a5426'),
  tinta('platinado', 'Platinado', 1800, '#e6dfca'),
  tinta('laranja', 'Água oxigenada', 600, '#c9772a'),
  tinta('vermelho', 'Vermelho', 1500, '#a31f1c'),
  tinta('azul', 'Azul', 1500, '#2a4fa0'),
  { id: 'luzes', nome: 'Com luzes', preco: 1500, muda: { mechas: true } },
];
export const CORES = CORES_DO_SALAO.filter((q) => q.muda.hair).map((q) => q.muda.hair!);
export const BARBAS: OpcaoDoSalao[] = (
  [
    ['sem', 'Sem barba', 300, undefined, false], ['bigode', 'Bigode', 300, undefined, true], ['cavanhaque', 'Cavanhaque', 400, 'cavanhaque', false],
    ['desenhada', 'Barba desenhada', 500, 'desenhada', false], ['costeleta', 'Costeleta', 400, 'costeleta', false], ['cheia', 'Barba cheia', 500, 'cheia', false],
  ] as [string, string, number, Barba | undefined, boolean][]
).map(([id, nome, preco, barba, mustache]) => ({ id, nome, preco, muda: { barba, mustache } }));

const CORTES_VALIDOS = new Set<string>([...CORTES_DO_SALAO.map((q) => q.id), 'luzes']);
export function guardaCabelo(a: Aparencia): Dados {
  return { cor: Math.max(0, CORES.indexOf(a.hair)), corte: a.corte ?? null, bigode: !!a.mustache, semBone: !!a.semBone, mechas: !!a.mechas, barba: a.barba ?? null, fio: !!a.fio, rosto: 2 };
}
export function voltaCabelo(d: Dados): Partial<Aparencia> {
  // (jogo salvo de antes do cavanhaque de fábrica, e que nunca mexeu na barba)
  const deFabrica = d.rosto !== 2 && !d.barba && d.bigode !== true;
  return {
    hair: CORES[inteiro(d.cor, 0, 0, CORES.length - 1)],
    corte: CORTES_VALIDOS.has(String(d.corte)) ? (d.corte as Corte) : undefined,
    mustache: d.bigode === true,
    semBone: d.semBone === true,
    mechas: d.mechas === true,
    barba: ['cavanhaque', 'cheia', 'desenhada', 'costeleta'].includes(String(d.barba)) ? (d.barba as Barba) : deFabrica ? 'cavanhaque' : undefined,
    fio: d.fio === true ? NATURAL : undefined,
  };
}
/** Qual opção está no rosto agora. */
export const corteDe = (a: Aparencia) => (a.corte === 'luzes' || !a.corte ? 'social' : a.corte);
export const corDe = (a: Aparencia) => (a.mechas || a.corte === 'luzes' ? 'luzes' : (CORES_DO_SALAO.find((q) => q.muda.hair === a.hair)?.id ?? 'natural'));
export const barbaDe = (a: Aparencia) => a.barba ?? (a.mustache ? 'bigode' : 'sem');
