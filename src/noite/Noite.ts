import type * as THREE from 'three';
import { dados, type Dados } from '../core/Salvo';
import type { MapServico } from '../ui/BigMap';
import type { PaginaDoCaderno } from '../ui/Caderno';
import type { Mundo } from './mundo';
import { Grau } from './grau/Grau';
import { Racha } from './racha/Racha';

/** A vida da noite: o racha, a noite do grau, o baile, a balada, o cinema e a festa em casa. */
export class Noite {
  readonly racha: Racha;
  readonly grau: Grau;
  readonly noMapa: MapServico[];
  constructor(private w: Mundo) {
    this.racha = new Racha(w);
    this.grau = new Grau(w);
    this.noMapa = [this.racha.noMapa, this.grau.noMapa];
  }
  /** Uma atividade em andamento. */
  get ativo(): boolean {
    return this.racha.ativo || this.grau.ativo;
  }
  update(dt: number): void {
    this.racha.update(dt);
    this.grau.update(dt);
  }
  /** Nas notas do grau, a câmera é daqui. */
  camera(c: THREE.PerspectiveCamera): boolean {
    return this.grau.camera(c);
  }
  pagina(): PaginaDoCaderno {
    return { nome: 'Noite', recado: 'O que o bairro faz depois que o sol se põe.', linhas: [...this.racha.linhas(this.w.marca), ...this.grau.linhas(this.w.marca)] };
  }
  guarda(): Dados {
    return { racha: this.racha.guarda(), grau: this.grau.guarda() };
  }
  volta(d: Dados): void {
    this.racha.volta(dados(d.racha));
    this.grau.volta(dados(d.grau));
  }
}
