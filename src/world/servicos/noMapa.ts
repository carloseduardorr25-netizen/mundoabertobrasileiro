import type { GameClock } from '../../core/GameClock';
import { nextOpening } from '../../economy/Schedule';
import type { MapServico } from '../../ui/BigMap';
import { LOJAS } from '../lojas/dados';
import { atende, type Servico } from './dados';

const COMIDA = '#d9702e';
const COMPRAS = '#2f8f3a';
const SAUDE = '#c62828';
const LAZER = '#7a3a8a';
const PUBLICO = '#2c63b8';
const OFICIO = '#7a5a2a';
const COR: Record<string, string> = {
  restaurante: COMIDA, pizzaria: COMIDA, padaria: COMIDA, sorveteria: COMIDA, bar: COMIDA, feira: COMIDA,
  bodega: COMPRAS, supermercado: COMPRAS, roupas: COMPRAS, calcados: COMPRAS, variedades: COMPRAS, papelaria: COMPRAS, banca: COMPRAS, eletronicos: COMPRAS, acougue: COMPRAS, material: COMPRAS, shopping: COMPRAS,
  farmacia: SAUDE, hospital: SAUDE, ubs: SAUDE,
  lanhouse: LAZER, locadora: LAZER, shows: LAZER, campo: LAZER, quadra: LAZER, praca: LAZER, mirante: LAZER, pedalinho: LAZER, salao: LAZER, academia: LAZER, balada: LAZER, cinema: LAZER, lar_bichos: LAZER, racao: COMPRAS, hotel: LAZER,
  terminal: PUBLICO, delegacia: PUBLICO, bombeiros: PUBLICO, escola: PUBLICO, igreja: PUBLICO, evangelica: PUBLICO, loterica: PUBLICO, corretora: PUBLICO, cemiterio: PUBLICO,
  posto: OFICIO, borracharia: OFICIO, oficina: OFICIO, pintura: OFICIO, lavajato: OFICIO, deposito: OFICIO, fabrica: OFICIO, casa_farinha: OFICIO,
  bicicletas: COMPRAS, motos: COMPRAS, carros: COMPRAS,
};

/** Os serviços para o botão SERVIÇOS do mapa grande (os que já funcionam). */
export function noMapaGrande(lista: Servico[], clock: GameClock): MapServico[] {
  return lista
    .filter((s) => COR[s.tipo] && (s.portas.length || !s.dados || s.tipo === 'posto' || s.tipo === 'pintura' || s.tipo === 'banca' || LOJAS.some((l) => l.id === s.id) || s.tipo === 'feira'))
    .map((s) => ({
      x: s.portas[0]?.x ?? s.x,
      z: s.portas[0]?.z ?? s.z,
      nome: s.nome,
      cor: COR[s.tipo],
      aberto: () => s.tipo !== 'shopping' && atende(s, clock),
      hora: () => (s.tipo === 'shopping' ? 'Em breve' : !s.horario ? 'Aberto sempre' : atende(s, clock) ? 'Aberto agora' : `Fechado. ${nextOpening(s.horario, clock)}`),
    }));
}
