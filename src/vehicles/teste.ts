import * as THREE from 'three';
import type { PropCtx } from '../interaction/props';
import type { CityData } from '../world/city/CityData';
import type { Garage, Vehicle } from './Vehicle';
import { MODELOS } from './catalogo';
import { novoVeiculo } from './novo';
import type { NomeFeito } from './oficina';

/** Cor de fábrica de cada modelo. */
export const COR_DE_FABRICA: Record<NomeFeito, string> = {
  bicicleta: '#1f5fbf', magrela18: '#1c7f4b', magrelaMotor: '#8e1b1f', cinquentinha: '#7a1414', popinha: '#1f4fa8', titania125: '#b3131b', titania150: '#a9afb5', trovao: '#16171a',
  motoGas: '#e8eaec', motoAgua: '#4aa3d6', fusca: '#c8262b', unico: '#8a1a22', golaco: '#1f5fa8', kombosa: '#b5532c', opalino: '#1f4a34', santino: '#f2b705', viatura: '#f1f0ea',
  ambulancia: '#f1f0ea', ht100: '#1d4f91', bombeiros: '#b3131a', ht1600: '#b5371f', carreta: '#6a2bc2', circular: '#1f5fae', escolar: '#f0b40e',
  pedalinho: '#2467b8', barquinho: '#1f6db0', lancha: '#c0202a', jetski: '#f2c21a', helicoptero: '#b3201e',
};

/** O veículo trazido pelo modo desenvolvedor (um por vez; não vai para o jogo salvo). */
let atual: Vehicle | null = null;

export function tiraDeTeste(garage: Garage): void {
  if (atual) garage.tira(atual);
  atual = null;
}
export function criaDeTeste(ctx: PropCtx, garage: Garage, modelo: NomeFeito, pos: THREE.Vector3, rumo: number): Vehicle {
  tiraDeTeste(garage);
  atual = novoVeiculo(ctx, { id: 'de-teste', modelo, name: MODELOS[modelo].nome, color: COR_DE_FABRICA[modelo], pos, heading: rumo });
  atual.avulso = true;
  return garage.add(atual);
}

/** Vagas em que os testes automáticos encontram cada modelo: na beira do campinho e no pátio da avenida de baixo. */
const VAGAS: Partial<Record<NomeFeito, [number, number, number]>> = {
  fusca: [2.4, 31, Math.PI], cinquentinha: [-2.6, 24.5, Math.PI],
  ...Object.fromEntries(['magrela18', 'magrelaMotor', 'popinha', 'titania125', 'titania150', 'trovao', 'motoGas', 'motoAgua'].map((m, i) => [m, [-56.1, 37.5 + i * 1.75, Math.PI / 2]])),
  ...Object.fromEntries(['unico', 'golaco', 'kombosa', 'opalino', '', 'viatura'].map((m, i) => [m, [-82.9, 37 + i * 6.7, Math.PI]])),
  ...Object.fromEntries((
    [['ambulancia', 2.6], ['ht100', 2.65], ['bombeiros', 4.2], ['ht1600', 4.3], ['carreta', 4.3], ['circular', 5.6], ['escolar', 3.7]] as const
  ).map(([m, f], i) => [m, [-99.8 + i * 6.2, 126 + f, Math.PI]])),
};

/** Para os testes automáticos: o veículo `id` da garagem, criado na vaga dele se ainda não existe. */
export function pegaParaTeste(ctx: PropCtx, garage: Garage, data: CityData, heli: { pos: THREE.Vector3; rumo: number }, id: string): Vehicle {
  const ja = garage.list.find((v) => v.id === id);
  if (ja) return ja;
  const m = id as NomeFeito;
  const [x, z, rumo] = VAGAS[m] ?? [0, 31, 0];
  const pos = m === 'helicoptero' ? heli.pos : new THREE.Vector3(x, data.heightAt(x, z), z);
  const v = novoVeiculo(ctx, { id, modelo: m, name: MODELOS[m].nome, color: COR_DE_FABRICA[m], pos, heading: m === 'helicoptero' ? heli.rumo : rumo });
  v.avulso = true;
  return garage.add(v);
}
