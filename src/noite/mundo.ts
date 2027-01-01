import type * as THREE from 'three';
import type { Crime } from '../crime/Crime';
import type { ThirdPersonCamera } from '../player/ThirdPersonCamera';
import type { Rotas } from '../trabalhos/entregas/Rota';
import type { Transito } from '../vehicles/Transito';
import type { Garage, Vehicle } from '../vehicles/Vehicle';
import type { City } from '../world/city/City';
import type { CtxServico } from '../world/servicos/Planta';

/** O que as coisas da noite precisam do resto do jogo. */
export interface Mundo {
  ctx: CtxServico;
  city: City;
  garage: Garage;
  transito: Transito;
  rotas: Rotas;
  crime: Crime;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  cam: ThirdPersonCamera;
  celular: boolean;
  mapas: { minimap: { rota: { x: number; z: number }[] | null }; bigMap: { rota: { x: number; z: number }[] | null } };
  /** Direcional ou WASD, e uma tecla que acabou de descer. */
  move: () => { x: number; y: number };
  apertou: (tecla: string) => boolean;
  /** Sem missão, trabalho, painel ou cena. */
  livre: () => boolean;
  /** Este veículo é de quem joga (comprado, ganhado ou roubado)? */
  meu: (v: Vehicle) => boolean;
  /** A roupa do corpo está suja? */
  sujo: () => boolean;
  marca: (p: { x: number; z: number }, texto: string) => void;
}

/** O dia em que esta noite começou (de madrugada ainda vale a de ontem), e o dia da semana dela. */
export function noiteDe(clock: { day: number; weekday: number; hour: number }): { dia: number; semana: number; h: number } {
  return clock.hour < 12 ? { dia: clock.day - 1, semana: (clock.weekday + 6) % 7, h: clock.hour + 24 } : { dia: clock.day, semana: clock.weekday, h: clock.hour };
}
