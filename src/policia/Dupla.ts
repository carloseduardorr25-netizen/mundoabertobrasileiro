import type { Rival } from '../crime/faccao/Membro';
import type { Modo } from './dados';
import type { Ocorrencia } from './Ocorrencia';

/** O que a viatura e a blitz acrescentam ao serviço. */
export interface Dupla {
  comeca(modo: Modo): void;
  acaba(): void;
  update(dt: number): void;
  /** Recolhe o que ficou na rua de serviços acabados. */
  passaSobras(dt: number): void;
  /** Por que o serviço não pode continuar (vazio: pode). */
  parou(): string;
  aliados(): Rival[];
  proxima(modo: Modo): Ocorrencia | null;
}
