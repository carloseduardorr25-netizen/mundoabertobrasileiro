import { ACADEMIA } from '../../corpo/dados';
import { BALADA, CINEMA } from '../../noite/dados';
import { LAR, RACAO } from '../../pets/dados';
import { BANCA, LAVAJATO } from '../../negocios/dados';
import { CASAS, CORRETORA, casaDoServico } from '../../imoveis/dados';
import { LOJAS } from '../lojas/dados';
import { PINTURA } from '../oficinas/dados';
import type { GameClock } from '../../core/GameClock';
import { hoursText, isOpenNow, nextOpening, type PlaceHours } from '../../economy/Schedule';
import type { CityData } from '../city/CityData';
import { fachadasDoBloco, grande } from '../city/placas';
import { sorteio } from '../dentro/texturas';
import { SAI_DA_ENTRADA, servicoNoMarco } from '../marcos/dados';
import casas from '../city/servicos.json';
import { POSTOS, postoDoServico } from '../postos/dados';
import textos from '../../data/servicos.json';

/** Jeito de quem atende (ver `freguesLook`). */
export type JeitoDeGente = 'senhor' | 'senhora' | 'moça' | 'moço';

/** Uma porta por onde se entra: o vão pintado na fachada e onde se fica na frente dele. */
export interface PortaDaRua {
  /** Meio do vão, rente à parede, na altura do piso. */
  x: number;
  y: number;
  z: number;
  /** Para onde a porta olha (rad, no plano: `cos`, `sin`). */
  ang: number;
  largura: number;
  altura: number;
  /** Tipo do vão pintado: porta de enrolar (aberta mostra a loja), vidro ou folha de madeira. */
  vao: 'enrolar' | 'vidro' | 'folha';
}

type Faixa = { dias: number[]; faixas: number[][] };
export type ProdutoCurto = [id: string, preco: number];
export type PratoCurto = [id: string, nome: string, preco: number, fome: number, sede: number, diversao: number];
export interface DadosDoTipo {
  horarios: Faixa[];
  falas: string[];
  produtos?: ProdutoCurto[];
  pratos?: PratoCurto[];
  quartos?: [id: string, nome: string, preco: number][];
  looks?: number[];
}

export interface Servico {
  id: number;
  tipo: string;
  nome: string;
  regiao: string;
  /** Lugar no mapa (o do sinal, para quem não tem prédio). */
  x: number;
  z: number;
  portas: PortaDaRua[];
  /** Medidas do prédio (largura da frente e fundo), quando há. */
  predio: { largura: number; fundo: number; andares: number } | null;
  /** Nulo: lugar aberto, sem hora (praça, mirante). */
  horario: PlaceHours | null;
  dados: DadosDoTipo | null;
  dono: string;
  jeito: JeitoDeGente;
  semente: number;
}

const T = textos as unknown as {
  tipos: Record<string, DadosDoTipo>;
  mudam: Record<string, { horarios?: Faixa[]; dono?: string; jeito?: JeitoDeGente }>;
  donos: Record<JeitoDeGente, string[]>;
};

/** Quem costuma atender em cada tipo de lugar. */
const JEITO: Record<string, JeitoDeGente[]> = {
  bodega: ['senhor', 'senhora'], supermercado: ['moça'], padaria: ['senhora', 'moça'], bar: ['senhor', 'moço'], salao: ['moça', 'moço'], farmacia: ['moça', 'senhora'],
  restaurante: ['senhora'], pizzaria: ['moço'], lanhouse: ['moço'], hotel: ['moça'], roupas: ['moça'], calcados: ['moça', 'moço'], variedades: ['moça'], papelaria: ['senhora'],
  eletronicos: ['moço'], corretora: ['senhor'], banca: ['senhor'], lavajato: ['moço'], academia: ['senhor'], balada: ['moço'], cinema: ['senhora'], lar_bichos: ['senhora'], racao: ['senhor'], loterica: ['moça'], sorveteria: ['moça'], acougue: ['senhor', 'moço'], material: ['senhor'], locadora: ['moço'], shows: ['moço'], hospital: ['moça'], ubs: ['moça', 'senhora'],
  delegacia: ['senhor'], bombeiros: ['moço'], escola: ['senhora'], igreja: ['senhor'], evangelica: ['senhor'], borracharia: ['senhor', 'moço'], oficina: ['senhor'], posto: ['moço'],
  deposito: ['moço'], fabrica: ['senhor'], casa_farinha: ['senhor'], feira: ['senhora'],
};
/** Nome de quem atende onde o costume é chamar pelo cargo. */
const CARGO: Record<string, string> = {
  corretora: CORRETORA.corretor, banca: BANCA.dono, lavajato: 'Biu', academia: ACADEMIA.dono, balada: BALADA.dono, cinema: CINEMA.dono, lar_bichos: LAR.dona, racao: RACAO.dono,
  hospital: 'Recepcionista', ubs: 'Enfermeira', delegacia: 'Plantonista', bombeiros: 'Sargento Lima', escola: 'Professora Graça', igreja: 'Padre Alberto', evangelica: 'Pastor Elias', shows: 'Porteiro', fabrica: 'Encarregado', posto: 'Frentista',
};

const REC = 18;
// (os mesmos números de Buildings.ts)
const F_CASA = 0;
const F_GARAGEM = 1;
const F_COMERCIO = 2;
const F_GALPAO = 4;
const F_PREDIO = 5;
const F_CEGA = 6;
const F_VITRINE = 7;
const F_IGREJA = 8;
const F_POSTO = 9;
const T_DUAS = 1;
const T_MEIA = 4;

/** Os vãos da fachada de uma casa por onde se entra no serviço (`inteira`: a loja toma o prédio todo, com todas as portas): [lado do meio, largura, altura, tipo] (a conta de Buildings.ts). */
function vaos(r: number[], k: number, placas: number[], vira: boolean, inteira = false): [number, number, number, PortaDaRua['vao']][] {
  const w = r[k + 3] / 10;
  const alt = r[k + 7] / 100;
  const telhado = r[k + 8];
  const rh = r[k + 9] / 100;
  const fach = vira ? F_COMERCIO : r[k + 14];
  const andares = Math.max(1, r[k + 15]);
  const bits = r[k + 16];
  const lado = bits & 32 ? 1 : -1;
  const n = placas.length;
  // (com várias lojas na mesma fachada, a do serviço é a do meio)
  const minha = (-0.5 + ((n >> 1) + 0.5) / Math.max(1, n)) * w;
  if (fach === F_COMERCIO) {
    const h = n && andares === 1 && alt < 3.6 && !grande(placas[0]) && (telhado === T_DUAS || (telhado === T_MEIA && rh < 0.5)) ? 2.15 : 2.7;
    if (n > 1 && inteira) return placas.map((_, i) => [(-0.5 + (i + 0.5) / n) * w, Math.min(3.6, w / n - 0.9), h, 'enrolar'] as [number, number, number, 'enrolar']);
    if (n > 1) return [[minha, Math.min(3.6, w / n - 0.9), h, 'enrolar']];
    if (w >= 8) return [lado, -lado].map((s) => [(s * w) / 4, Math.min(3.2, w / 2 - 0.6), h, 'enrolar'] as [number, number, number, 'enrolar']);
    return [[0, Math.min(3.6, w - 1), h, 'enrolar']];
  }
  if (fach === F_VITRINE) return [[n > 1 ? minha : 0, 1.9, 2.4, 'vidro']];
  if (fach === F_PREDIO) {
    if (bits & 2) {
      const q = Math.max(1, Math.floor(w / 4));
      const quais = Array.from({ length: q }, (_, i) => -w / 2 + (i + 0.5) * (w / q)).sort((a, b) => Math.abs(a - minha) - Math.abs(b - minha));
      return quais.slice(0, n > 1 ? 1 : 2).map((v) => [v, Math.min(3.2, w / q - 0.6), 2.7, 'enrolar'] as [number, number, number, 'enrolar']);
    }
    const meia = w > 30 ? 2.2 : w > 12 ? 1.2 : 0.7;
    return [[0, Math.min(2.2, meia * 2), 2.3, 'vidro']];
  }
  if (fach === F_GALPAO) return [[0, Math.min(w * 0.45, 5.5), Math.min(alt - 1.2, 5), 'enrolar']];
  if (fach === F_CEGA) return [[0, Math.min(1.4, w * 0.4), 2.2, 'folha']];
  if (fach === F_IGREJA) return [[0, 1.6, 3, 'folha']];
  if (fach === F_CASA) return [[w >= 4.2 ? lado * w * 0.25 : 0, 0.9, 2.1, 'folha']];
  if (fach === F_GARAGEM) return w >= 5.5 ? [[-lado * (w / 2 - 1.3), 0.9, 2.1, 'folha']] : [[lado * (w / 2 - 0.4 - Math.min(2.8, w - 1.6) / 2), Math.min(2.8, w - 1.6), 2.2, 'enrolar']];
  return [];
}

/** O restaurante da ilha da lagoa: só se chega de barco ou de helicóptero. */
export const ILHA = 140;

/** Os 147 serviços da cidade (dois postos, a oficina de pintura e as três lojas de veículos entraram depois do mapa), com a porta de cada um. */
export function servicosDaCidade(data: CityData): Servico[] {
  const novos = POSTOS.filter((p) => p.id > ILHA).map((p): [number, string, string, string, number, number, string?, number?] => [p.id, 'posto', p.nome, p.regiao, 0, 0]);
  novos.push([PINTURA.id, 'pintura', PINTURA.nome, PINTURA.regiao, PINTURA.x + PINTURA.piso[1] + data.ox, PINTURA.z + data.oz]);
  for (const l of LOJAS) novos.push([l.id, l.tipo, l.nome, l.regiao, l.x + Math.cos(l.ang) * 4 + data.ox, l.z + Math.sin(l.ang) * 4 + data.oz]);
  novos.push([CORRETORA.servico, 'corretora', CORRETORA.nome, 'centro', 0, 0, CORRETORA.bloco, CORRETORA.indice]);
  novos.push([LAVAJATO.servico, 'lavajato', LAVAJATO.nome, 'vilanova', 0, 0, LAVAJATO.bloco, LAVAJATO.indice], [BANCA.servico, 'banca', BANCA.nome, 'centro', BANCA.x + data.ox, BANCA.z + data.oz]);
  novos.push([ACADEMIA.servico, 'academia', ACADEMIA.nome, 'vilanova', 0, 0, ACADEMIA.bloco, ACADEMIA.indice]);
  novos.push([LAR.servico, 'lar_bichos', LAR.nome, 'vilanova', 0, 0, LAR.bloco, LAR.indice], [RACAO.servico, 'racao', RACAO.nome, 'vilanova', 0, 0, RACAO.bloco, RACAO.indice]);
  novos.push([BALADA.servico, 'balada', BALADA.nome, 'centro', 0, 0, BALADA.bloco, BALADA.indice]);
  novos.push([CINEMA.servico, 'cinema', CINEMA.nome, 'centro', 0, 0, CINEMA.bloco, CINEMA.indice]);
  for (const c of CASAS) novos.push([c.servico, 'moradia', c.nome, c.regiao, 0, 0, c.bloco, c.indice]);
  return [...(casas as [number, string, string, string, number, number, string?, number?][]), ...novos].map(([id, tipo, nome, regiao, X0, Z0, bloco0, indice0]) => {
    // (a igreja do morro subiu para o alto: ver marcos/dados.ts)
    const marco = servicoNoMarco(id, data.ox, data.oz);
    const [X, Z, bloco, indice] = marco ? [marco.x, marco.z, marco.bloco, marco.casa] : [X0, Z0, bloco0, indice0];
    const r = sorteio(id * 7919 + 13);
    const portas: PortaDaRua[] = [];
    let predio: Servico['predio'] = null;
    const cs = bloco !== undefined ? data.blocks.get(bloco)?.props?.casas : undefined;
    if (bloco !== undefined && indice !== undefined && cs && cs[indice * REC + 14] !== F_POSTO) {
      const k = indice * REC;
      const [ox, oz] = data.blockOrigin(...(bloco.split(',').map(Number) as [number, number]));
      const [x, z, ang] = [ox + cs[k] / 10, oz + cs[k + 1] / 10, cs[k + 2] / 1000];
      const [w, d] = [cs[k + 3] / 10, cs[k + 4] / 10];
      const na = fachadasDoBloco(bloco).get(indice);
      predio = { largura: w, fundo: d, andares: Math.max(1, cs[k + 15]) };
      const [c, s] = [Math.cos(ang), Math.sin(ang)];
      const minha = casaDoServico(id)?.porta;
      for (const [v, largura, altura, vao] of minha ? [[minha.v, minha.largura, minha.altura, 'folha'] as [number, number, number, 'folha']] : vaos(cs, k, na?.placas ?? [], !!na?.vira, ['academia', 'lar_bichos', 'racao', 'balada', 'cinema'].includes(tipo))) {
        // (a entrada de vidro do shopping sai para a frente do prédio)
        const f = d / 2 + (tipo === 'shopping' ? SAI_DA_ENTRADA : 0);
        portas.push({ x: x + c * f - s * v, y: cs[k + 5] / 100 - data.y0, z: z + s * f + c * v, ang, largura, altura, vao });
      }
    }
    const ilha = id === ILHA ? data.lagoa?.restaurante : null;
    if (ilha) {
      predio = { largura: ilha.d, fundo: ilha.w, andares: 1 };
      portas.push({ x: ilha.x + ilha.w / 2, y: ilha.y, z: ilha.z, ang: 0, largura: 2.2, altura: 2.3, vao: 'folha' });
    }
    const dados = T.tipos[tipo] ?? null;
    const muda = T.mudam[id] ?? {};
    const jeitos = JEITO[tipo] ?? ['senhor'];
    const jeito = muda.jeito ?? (muda.dono ? (/^Dona/.test(muda.dono) ? 'senhora' : /^Seu/.test(muda.dono) ? 'senhor' : 'moço') : jeitos[Math.floor(r() * jeitos.length)]);
    return {
      id, tipo, nome, regiao,
      x: postoDoServico(id)?.x ?? (X || !portas[0] ? X - data.ox : portas[0].x),
      z: postoDoServico(id)?.z ?? (X || !portas[0] ? Z - data.oz : portas[0].z),
      portas,
      predio,
      horario: dados ? { nome, horarios: muda.horarios ?? dados.horarios } : null,
      dados,
      dono: muda.dono ?? LOJAS.find((l) => l.id === id)?.vendedor ?? CARGO[tipo] ?? T.donos[jeito][Math.floor(r() * T.donos[jeito].length)],
      jeito,
      semente: id * 104729 + 71,
    };
  });
}

/** Funcionando agora? (praça e mirante, sempre) */
export const atende = (s: Servico, clock: GameClock): boolean => !s.horario || isOpenNow(s.horario, clock);

export const quandoAbre = (s: Servico, clock: GameClock): string => (s.horario ? `Fechado. ${nextOpening(s.horario, clock)}. (${hoursText(s.horario)})` : '');
