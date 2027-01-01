import type * as THREE from 'three';
import { dados, type Dados } from '../core/Salvo';
import type { MapServico } from '../ui/BigMap';
import type { PaginaDoCaderno } from '../ui/Caderno';
import type { Servico } from '../world/servicos/dados';
import type { Mundo } from './mundo';
import { Baile } from './baile/Baile';
import { Balada } from './balada/Balada';
import { Cinema } from './cinema/Cinema';
import { Danca } from './Danca';
import { Festa } from './festa/Festa';
import { Grau } from './grau/Grau';
import { Racha } from './racha/Racha';

/** A vida da noite: o racha, a noite do grau, o baile, a balada, o cinema e a festa em casa. */
export class Noite {
  readonly racha: Racha;
  readonly grau: Grau;
  readonly danca: Danca;
  readonly baile: Baile;
  readonly balada: Balada;
  readonly cinema: Cinema;
  readonly festa: Festa;
  readonly noMapa: MapServico[];
  constructor(private w: Mundo) {
    this.racha = new Racha(w);
    this.grau = new Grau(w);
    this.danca = new Danca(() => w.ctx, w.celular);
    this.baile = new Baile(w, this.danca);
    this.balada = new Balada(w, this.danca);
    this.cinema = new Cinema(w);
    this.festa = new Festa(w, this.danca);
    this.noMapa = [this.racha.noMapa, this.grau.noMapa, this.baile.noMapa];
  }
  /** Uma atividade em andamento. */
  get ativo(): boolean {
    return this.racha.ativo || this.grau.ativo || this.danca.ativa || this.cinema.ativo;
  }
  update(dt: number): void {
    this.racha.update(dt);
    this.grau.update(dt);
    this.danca.update(dt);
    this.balada.update(dt);
    this.cinema.update(dt);
    this.festa.update(dt);
  }
  /** Por que a arma não sai da cintura aqui (vazio = nada contra). */
  get semArma(): string {
    return this.baile.dentro ? 'No baile não se puxa arma: aqui é paz e dança. Ela continua com você.' : '';
  }
  /** Por que não dá para entrar neste lugar (vazio = pode). */
  tranca(s: Servico): string {
    return this.balada.tranca(s);
  }
  /** Nas notas do grau e na dança, a câmera é daqui. */
  camera(c: THREE.PerspectiveCamera): boolean {
    return this.danca.camera(c) || this.cinema.camera(c) || this.grau.camera(c);
  }
  pagina(): PaginaDoCaderno {
    return { nome: 'Noite', recado: 'O que o bairro faz depois que o sol se põe.', linhas: [...this.racha.linhas(this.w.marca), ...this.grau.linhas(this.w.marca), ...this.baile.linhas(this.w.marca), ...this.balada.linhas(this.w.marca), ...this.cinema.linhas(this.w.marca), ...this.festa.linhas()] };
  }
  guarda(): Dados {
    return { racha: this.racha.guarda(), grau: this.grau.guarda(), baile: this.baile.guarda(), balada: this.balada.guarda(), cinema: this.cinema.guarda(), festa: this.festa.guarda() };
  }
  volta(d: Dados): void {
    this.racha.volta(dados(d.racha));
    this.grau.volta(dados(d.grau));
    this.baile.volta(dados(d.baile));
    this.balada.volta(dados(d.balada));
    this.cinema.volta(dados(d.cinema));
    this.festa.volta(dados(d.festa));
  }
}
