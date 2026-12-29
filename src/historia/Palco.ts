import type * as THREE from 'three';
import { Cena, type Chao, type Roteiro } from '../escola/historia/Cena';
import { TelaDaConversa } from '../ui/Conversa';
import type { Player } from '../player/Player';
import type { Input } from '../core/Input';

/** Uma conversa em tela de cinema de cada vez, em qualquer lugar da cidade ou de casa (abertura, tarefas da vizinha). */
export class Palco {
  private cena: Cena<never> | null = null;
  private tela: TelaDaConversa;
  private prendeu = false;

  constructor(private o: { player: () => Player; camera: THREE.PerspectiveCamera; input: Input; celular: boolean; canvas: HTMLElement }) {
    this.tela = new TelaDaConversa(o.celular);
  }

  get aberto(): boolean {
    return !!this.cena;
  }

  /** `sai` recebe se quem joga já tinha respondido alguma coisa antes de fechar. */
  abre<H>(roteiro: Roteiro<H>, chao: Chao, h: H, fim: () => void, sai: (respondeu: boolean) => void = () => fim()): boolean {
    if (this.cena) return false;
    const { o } = this;
    this.prendeu = o.input.pointerLocked;
    if (document.pointerLockElement) document.exitPointerLock();
    const fecha = () => {
      this.cena = null;
      if (this.prendeu && !o.celular) o.input.lockPointer(o.canvas);
    };
    this.cena = new Cena<H>(roteiro, chao, h, {
      player: o.player(), camera: o.camera, tela: this.tela, turma: null, origem: null,
      fim: () => (fecha(), fim()),
      sai: (r) => (fecha(), sai(r)),
    }) as unknown as Cena<never>;
    return true;
  }

  /** Fecha sem avisar ninguém (outro jogo salvo vai abrir). */
  larga(): void {
    this.cena?.larga(false);
    this.cena = null;
  }

  update(dt: number): void {
    this.cena?.update(dt);
  }
  /** Devolve se a câmera está nesta conversa. */
  camera(dt: number): boolean {
    if (!this.cena) return false;
    this.cena.camera(this.o.camera, dt);
    return !!this.cena;
  }
}
