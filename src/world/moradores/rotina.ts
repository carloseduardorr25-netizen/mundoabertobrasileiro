import type { Look } from '../../player/CharacterModel';
import type { Passo } from './Multidao';

/** Quem é a pessoa: decide por onde e a que horas ela aparece. */
export type Quem = 'geral' | 'idoso' | 'trabalho' | 'escola' | 'fabrica' | 'praia' | 'corrida';

export interface Visual extends Look {
  quem: Quem;
  tamanho: number;
  /** Jeito de andar. */
  passo: Passo;
}

const PELE = ['#d9a37a', '#b07a52', '#8a5a3b', '#6b4430', '#c08a5e', '#a06a44', '#5f3d27', '#e3b48c'];
const v = (quem: Quem, pele: number, hair: string, mulher: boolean, outfit: Partial<Look['outfit']>, mais: Partial<Visual> = {}): Visual => ({
  quem,
  tamanho: mulher ? 0.95 : 1,
  passo: quem === 'idoso' ? 'velho' : mulher && quem !== 'corrida' ? 'rebola' : 'anda',
  skin: PELE[pele],
  hair,
  mulher,
  outfit: { name: 'rua', shirt: '#f2f2ee', stripe: '#ffffff', shorts: '#3a3a3a', cap: null, sandal: '#3b2616', ...outfit },
  ...mais,
});
const PRETO = '#14100d';
const ESCOLA = { shirt: '#f7f7f4', stripe: '#1f4fa8', shorts: '#23314f', estampa: 'faixa', calca: true, pano: 'jeans', sandal: '#1d1d1d' } as const;
const FARDA_AZUL = { shirt: '#3f6fa3', stripe: '#dfe6ee', shorts: '#2a3550', estampa: 'botoes', calca: true, sandal: '#1d1d1d' } as const;

/** Os rostos e as roupas da rua (o racha escolhe pelo número: gente nova vai no fim). */
export const VISUAIS: Visual[] = [
  v('geral', 1, PRETO, false, { shirt: '#1f8f3a', shorts: '#2f4f86', estampa: 'time', numero: '9' }, { corte: 'degrade', corpo: 'normal', rosto: 1, passo: 'ginga' }),
  v('geral', 2, PRETO, false, { shirt: '#e98d2f', stripe: '#1d1d1d', shorts: '#4a4a4a', estampa: 'faixa', cap: '#1d3f8f' }, { corpo: 'magro', rosto: 4, barba: 'costeleta', passo: 'ginga' }),
  v('geral', 5, '#2b1a10', false, { shirt: '#1d1d1d', stripe: '#c62828', shorts: '#4a5f86', estampa: 'banda', calca: true, pano: 'jeans', sandal: '#e9e9e4' }, { corte: 'cacheado', corpo: 'magro', rosto: 3 }),
  v('geral', 3, PRETO, false, { shirt: '#f2f2ee', shorts: '#6a6f4a', estampa: 'regata', sandal: '#2c63b8' }, { belly: true, mustache: true, rosto: 2 }),
  v('geral', 0, '#2b1a10', true, { shirt: '#f28ab0', stripe: '#ffffff', shorts: '#3d5478', estampa: 'faixa', calca: true, pano: 'jeans' }, { solto: true, cabelo: 'liso', rosto: 1 }),
  v('geral', 5, PRETO, true, { shirt: '#6a3fa0', stripe: '#f2c12e', shorts: '#2f2f38', estampa: 'flores', saia: true }, { cabelo: 'coque', rosto: 5, corpo: 'normal' }),
  v('geral', 6, PRETO, true, { shirt: '#f2c12e', stripe: '#2f8f3a', shorts: '#3f5f96', estampa: 'regata', pano: 'jeans' }, { solto: true, cabelo: 'cacheado', rosto: 2 }),
  v('geral', 4, '#5a3a20', true, { shirt: '#3aa6a0', stripe: '#ffffff', shorts: '#f0ead8', estampa: 'listras', calca: true }, { belly: true, cabelo: 'rabo', rosto: 4 }),
  v('idoso', 1, '#d6d6d2', false, { shirt: '#e8dcc0', shorts: '#5a4a3a', estampa: 'botoes', cap: '#d9cba0', chapeu: 'balde', calca: true }, { mustache: true, idosa: true, corpo: 'magro', rosto: 3 }),
  v('idoso', 2, '#b8b4ae', true, { shirt: '#5f8fc4', stripe: '#f4efe2', shorts: '#5f8fc4', estampa: 'flores', saia: true }, { idosa: true, belly: true, cabelo: 'curto', rosto: 4 }),
  v('idoso', 0, '#e2e0da', true, { shirt: '#c9566b', stripe: '#ffe9c8', shorts: '#c9566b', estampa: 'flores', saia: true }, { idosa: true, cabelo: 'coque', rosto: 1, corpo: 'magro' }),
  v('trabalho', 4, PRETO, false, { shirt: '#cfe0ea', shorts: '#2b2f3a', estampa: 'botoes', calca: true, sandal: '#2a1a10' }, { corte: 'social', corpo: 'normal', rosto: 5 }),
  v('trabalho', 3, PRETO, false, { shirt: '#f2f2ee', shorts: '#3b3f4a', estampa: 'botoes', calca: true, sandal: '#1d1d1d' }, { corte: 'raspado', belly: true, rosto: 1, barba: 'cavanhaque' }),
  v('trabalho', 7, '#3a2416', true, { shirt: '#f4efe2', stripe: '#8e1b3a', shorts: '#2b2f3a', estampa: 'botoes', saia: true, sandal: '#1d1d1d' }, { solto: true, cabelo: 'chanel', rosto: 3 }),
  v('escola', 5, PRETO, false, ESCOLA, { tamanho: 0.88, corpo: 'magro', corte: 'espetado', rosto: 4, passo: 'ginga' }),
  v('escola', 0, '#2b1a10', true, ESCOLA, { tamanho: 0.86, solto: true, cabelo: 'ondulado', corpo: 'magro', rosto: 0 }),
  v('escola', 6, PRETO, true, ESCOLA, { tamanho: 0.84, cabelo: 'rabo', corpo: 'magro', rosto: 2 }),
  v('fabrica', 2, PRETO, false, { ...FARDA_AZUL, cap: '#e8eef4' }, { corpo: 'forte', rosto: 2, barba: 'cheia' }),
  v('fabrica', 4, PRETO, true, FARDA_AZUL, { cabelo: 'coque', rosto: 0, corpo: 'normal' }),
  v('praia', 2, PRETO, false, { shirt: '#8a5a3b', stripe: '#8a5a3b', shorts: '#2c9fd6', shirtless: true, pano: 'tactel' }, { corpo: 'forte', corte: 'raspado', rosto: 5, passo: 'ginga' }),
  v('praia', 4, '#6b4a2a', true, { shirt: '#ff6f59', stripe: '#ffffff', shorts: '#f4efe2', estampa: 'regata' }, { solto: true, cabelo: 'ondulado', rosto: 5 }),
  v('praia', 1, PRETO, false, { shirt: '#2c9fd6', stripe: '#ffd21f', shorts: '#e98d2f', estampa: 'surfe', cap: '#f2f2ee', chapeu: 'tras' }, { corpo: 'normal', rosto: 0 }),
  v('corrida', 7, '#3a2416', false, { shirt: '#e0443a', stripe: '#ffffff', shorts: '#1d1d1d', estampa: 'regata', tenis: true, sola: '#f2f2ee', pano: 'tactel', sandal: '#e9e9e4' }, { corpo: 'magro', corte: 'social', rosto: 1 }),
  v('corrida', 0, '#2b1a10', true, { shirt: '#2f8f9f', stripe: '#ffffff', shorts: '#26262b', estampa: 'regata', tenis: true, sola: '#f2f2ee', sandal: '#d9566b' }, { cabelo: 'rabo', corpo: 'magro', rosto: 3 }),
  v('geral', 6, PRETO, false, { shirt: '#c62828', stripe: '#f2f2ee', shorts: '#3a3f4a', estampa: 'listras', numero: '5' }, { corte: 'black', corpo: 'normal', rosto: 0, passo: 'ginga' }),
  v('geral', 1, '#7a3a1c', true, { shirt: '#2f8f5a', stripe: '#ffffff', shorts: '#3a4f7a', estampa: 'lisa', pano: 'jeans' }, { belly: true, solto: true, cabelo: 'chanel', rosto: 2 }),
  v('geral', 7, '#a8763a', false, { shirt: '#8a5ab0', stripe: '#f2c12e', shorts: '#a8946c', estampa: 'polo', pano: 'cargo' }, { corpo: 'normal', corte: 'surfista', rosto: 1 }),
  v('idoso', 5, '#9a9690', false, { shirt: '#9fb8a0', shorts: '#4a4238', estampa: 'botoes' }, { idosa: true, belly: true, corte: 'careca', rosto: 0 }),
  v('trabalho', 6, PRETO, false, { shirt: '#e8742a', stripe: '#f4f1d8', shorts: '#e8742a', estampa: 'faixa', calca: true, cap: '#e8742a', sandal: '#1d1d1d' }, { corpo: 'magro', rosto: 4, mustache: true }),
  v('trabalho', 1, PRETO, true, { shirt: '#cfe0ea', stripe: '#ffffff', shorts: '#24304a', estampa: 'botoes', calca: true, sandal: '#1d1d1d' }, { cabelo: 'coque', rosto: 4 }),
];

/** Movimento por hora do dia (0 a 1), em pontos [hora, quanto]; entre eles vai em linha reta. */
type Curva = [number, number][];
const CURVA: Record<string, Curva> = {
  pop: [[0, 0.06], [4.5, 0.05], [6, 0.7], [8, 0.75], [10, 0.5], [12, 0.6], [14, 0.4], [16, 0.75], [18, 1], [21, 0.8], [22.5, 0.3], [24, 0.06]],
  med: [[0, 0.03], [5, 0.05], [6.5, 0.6], [8, 0.5], [11, 0.35], [12.5, 0.5], [15, 0.35], [17.5, 0.8], [20, 0.55], [22, 0.12], [24, 0.03]],
  rica: [[0, 0.02], [4.8, 0.05], [5.8, 0.6], [8, 0.4], [12, 0.2], [16, 0.25], [18, 0.6], [20, 0.35], [22, 0.05], [24, 0.02]],
  cen: [[0, 0.03], [5.5, 0.08], [7.5, 0.8], [9, 1], [12, 1], [15, 0.9], [18, 0.9], [19.5, 0.35], [22, 0.12], [24, 0.03]],
  pub: [[0, 0.05], [6, 0.35], [8, 0.8], [12, 0.8], [17, 0.8], [19, 0.35], [22, 0.1], [24, 0.05]],
  ind: [[0, 0.03], [5, 0.15], [6.5, 1], [8, 0.35], [12, 0.6], [13.5, 0.3], [17, 1], [18.5, 0.4], [20, 0.08], [24, 0.03]],
  praia: [[0, 0.05], [5, 0.15], [7, 0.6], [10, 1], [15, 1], [18, 0.85], [21, 0.5], [23, 0.12], [24, 0.05]],
  lagoa: [[0, 0.02], [5, 0.3], [6.5, 1], [9, 0.45], [14, 0.3], [16.5, 0.9], [18.5, 0.7], [20, 0.25], [22, 0.05], [24, 0.02]],
  rur: [[0, 0], [5, 0.15], [8, 0.25], [12, 0.12], [17, 0.25], [19, 0.05], [24, 0]],
};

/** Que tipo de lugar é esta região. */
export function lugarDe(id: string, classe: string): string {
  if (id === 'praia' || id === 'lagoa') return id;
  return CURVA[classe] ? classe : 'rur';
}

/** Quanta gente tem na rua agora, de 0 a 1. Domingo o Centro descansa e a praia enche. */
export function movimento(lugar: string, hora: number, dia: number): number {
  const c = CURVA[lugar] ?? CURVA.rur;
  let k = c.findIndex(([h]) => h >= hora);
  if (k < 1) k = 1;
  const [[h0, q0], [h1, q1]] = [c[k - 1], c[k]];
  const q = q0 + ((q1 - q0) * (hora - h0)) / Math.max(0.01, h1 - h0);
  if (dia === 0) return Math.min(1, q * ({ cen: 0.25, ind: 0.1, pub: 0.5, praia: 1.3, lagoa: 1.3, pop: 1.1 }[lugar] ?? 0.9));
  return q;
}

/** Peso de cada jeito de pessoa neste lugar e nesta hora. */
export function pesos(lugar: string, hora: number, dia: number): Record<Quem, number> {
  const util = dia >= 1 && dia <= 5;
  const aula = util && ((hora > 6 && hora < 7.6) || (hora > 11 && hora < 13.3) || (hora > 16.8 && hora < 18.2));
  const p: Record<Quem, number> = { geral: 6, idoso: 2, trabalho: 0.6, escola: aula ? 5 : util && hora > 7 && hora < 17 ? 0.3 : 0, fabrica: 0.2, praia: 0, corrida: 0 };
  if (hora > 22 || hora < 5) p.idoso = 0;
  if (lugar === 'cen' || lugar === 'pub') p.trabalho = util ? 5 : 1;
  if (lugar === 'ind') return { ...p, geral: 1.5, idoso: 0.1, trabalho: 1, escola: 0, fabrica: 8 };
  if (lugar === 'praia') return { ...p, geral: 3, trabalho: 0, escola: 0, fabrica: 0, praia: hora > 7 && hora < 17.5 ? 9 : 1.5, corrida: hora < 8 || hora > 16.5 ? 3 : 0.2 };
  if (lugar === 'lagoa') return { ...p, trabalho: 0, fabrica: 0, corrida: hora < 9 || hora > 16 ? 6 : 1 };
  if (lugar === 'rica') return { ...p, geral: 3, trabalho: 1.5, corrida: hora < 8.5 || hora > 16.5 ? 5 : 0.3 };
  if (lugar === 'pop' && util && (hora < 7.5 || (hora > 17 && hora < 19))) p.fabrica = 1.5;
  return p;
}

/** Hora de botar a cadeira na calçada? */
export const cadeiraNaCalcada = (lugar: string, hora: number): boolean => (lugar === 'pop' && hora >= 16.8 && hora < 22) || (lugar === 'med' && hora >= 18 && hora < 21);
