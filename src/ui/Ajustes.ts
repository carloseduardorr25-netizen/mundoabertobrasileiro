import type { Dados } from '../core/Salvo';

export type Qualidade = 'leve' | 'normal' | 'alta';
export type Letra = 'normal' | 'grande' | 'maior';
/** O corpo do protagonista: o de sempre ou o novo, em teste. */
export type Corpo = 'atual' | 'novo';
export interface Escolhas {
  /** 0 a 10. */
  volume: number;
  /** Velocidade da câmera, 1 a 10 (5 é a de sempre). */
  camera: number;
  qualidade: Qualidade;
  letra: Letra;
  corpo: Corpo;
}
const PADRAO: Escolhas = { volume: 8, camera: 5, qualidade: 'normal', letra: 'normal', corpo: 'atual' };
export const QUALIDADES: [Qualidade, string][] = [['leve', 'Leve'], ['normal', 'Normal'], ['alta', 'Alta']];
export const LETRAS: [Letra, string][] = [['normal', 'Normal'], ['grande', 'Grande'], ['maior', 'Maior']];
export const CORPOS: [Corpo, string][] = [['atual', 'Atual'], ['novo', 'Novo (teste)']];
const TAMANHO: Record<Letra, number> = { normal: 1, grande: 1.14, maior: 1.28 };

/** O que cada um escolhe na tela de pausa: volume, câmera, imagem e letra. Fica no jogo salvo. */
export class Ajustes {
  agora: Escolhas = { ...PADRAO };

  constructor(private aplica: (e: Escolhas) => void) {}

  poe(e: Partial<Escolhas>): void {
    Object.assign(this.agora, e);
    document.documentElement.style.setProperty('--letras', String(TAMANHO[this.agora.letra]));
    this.aplica(this.agora);
  }
  /** Quanto a câmera gira a mais ou a menos do que o normal. */
  static giro(camera: number): number {
    return camera <= 5 ? 0.3 + (camera - 1) * 0.175 : 1 + (camera - 5) * 0.3;
  }

  guarda(): Dados {
    return { ...this.agora };
  }
  volta(d: Dados): void {
    const n = (v: unknown, padrao: number, de: number) => (typeof v === 'number' && v >= de && v <= 10 ? Math.round(v) : padrao);
    this.poe({
      volume: n(d.volume, PADRAO.volume, 0), camera: n(d.camera, PADRAO.camera, 1),
      qualidade: QUALIDADES.find(([q]) => q === d.qualidade)?.[0] ?? PADRAO.qualidade, letra: LETRAS.find(([q]) => q === d.letra)?.[0] ?? PADRAO.letra,
      corpo: d.corpo === 'novo' ? 'novo' : PADRAO.corpo,
    });
  }
}
