import type { AudioManager, LoopSound } from '../core/Audio';
import { inteiro, type Dados } from '../core/Salvo';
import type { Hud } from '../ui/Hud';
import type { Vehicle } from '../vehicles/Vehicle';
import { ESTACOES } from './programa';
import type { Radio } from './Radio';

/** O rádio do carro: liga, troca de estação e desliga com um botão só (tecla B). Fica como você deixou. */
export class RadioDoCarro {
  /** Estação ligada, ou -1. */
  qual = -1;
  private sons = new Map<number, LoopSound>();
  private falta = 5;
  private carro: Vehicle | null = null;
  private ensinou = false;

  constructor(private o: { audio: AudioManager; hud: Hud; radio: Radio }) {}

  /** Este veículo tem rádio? (moto e bicicleta não têm) */
  tem(v: Vehicle | null): boolean {
    return !!v && v.kind === 'car';
  }
  troca(): void {
    if (!this.carro) return;
    this.qual = this.qual + 1 >= ESTACOES.length ? -1 : this.qual + 1;
    this.o.audio.oneShot('click', this.carro.position);
    this.toca();
    this.o.radio.cala();
    this.o.hud.toast(this.qual < 0 ? 'Rádio desligado.' : ESTACOES[this.qual].nome, 2.5);
    this.falta = 2.5;
  }
  private toca(): void {
    for (const [k, s] of this.sons) this.o.audio.setOn(s, k === this.qual && !!this.carro);
    if (this.qual < 0 || !this.carro || this.sons.has(this.qual)) return;
    const s = this.o.audio.loop(ESTACOES[this.qual].som, this.carro.position.clone(), 0.5, 26);
    this.sons.set(this.qual, s);
    this.o.audio.setOn(s, true);
  }
  update(dt: number, dirige: Vehicle | null, touch: boolean): void {
    const v = this.tem(dirige) ? dirige : null;
    if (v !== this.carro) {
      if (!v) this.o.radio.cala();
      this.carro = v;
      this.toca();
      this.falta = 4;
      if (v && !this.ensinou && !v.racha) {
        this.ensinou = true;
        this.o.hud.toast(touch ? 'Este carro tem rádio: é o botão com a nota de música.' : 'Este carro tem rádio: aperte B para ligar e trocar de estação.', 5);
      }
    }
    if (!v || this.qual < 0) return;
    this.sons.get(this.qual)?.pos.copy(v.position);
    if ((this.falta -= dt) > 0) return;
    const t = this.o.radio.proxima(this.qual);
    this.o.radio.diz(this.qual, t);
    this.falta = 15 + t.length * 0.07;
  }
  guarda(): Dados {
    return { qual: this.qual, ensinou: this.ensinou };
  }
  volta(d: Dados): void {
    this.qual = inteiro(d.qual, -1, -1, ESTACOES.length - 1);
    this.ensinou = d.ensinou === true;
    this.toca();
  }
}
