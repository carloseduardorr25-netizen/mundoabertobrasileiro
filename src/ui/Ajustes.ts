import type { Dados } from '../core/Salvo';

/** `leve` é a imagem de sempre; `economica`, a mesma com menos nitidez, para aparelho fraco. */
export type Qualidade = 'economica' | 'leve' | 'media' | 'alta';
export type Vibra = 'sim' | 'nao';
export type Letra = 'normal' | 'grande' | 'maior';
export interface Escolhas {
  /** 0 a 10. */
  volume: number;
  /** Velocidade da câmera, 1 a 10 (5 é a de sempre). */
  camera: number;
  qualidade: Qualidade;
  letra: Letra;
  /** O celular (ou o controle) treme nas batidas. */
  vibra: Vibra;
}
const PADRAO: Escolhas = { volume: 8, camera: 5, qualidade: 'leve', letra: 'normal', vibra: 'sim' };
export const QUALIDADES: [Qualidade, string][] = [['economica', 'Econômica'], ['leve', 'Leve'], ['media', 'Média'], ['alta', 'Alta']];
export const LETRAS: [Letra, string][] = [['normal', 'Normal'], ['grande', 'Grande'], ['maior', 'Maior']];
export const VIBRACOES: [Vibra, string][] = [['sim', 'Ligada'], ['nao', 'Desligada']];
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
    const { qualidade, ...resto } = this.agora;
    return { ...resto, imagem: qualidade };
  }
  volta(d: Dados): void {
    const n = (v: unknown, padrao: number, de: number) => (typeof v === 'number' && v >= de && v <= 10 ? Math.round(v) : padrao);
    this.poe({
      volume: n(d.volume, PADRAO.volume, 0), camera: n(d.camera, PADRAO.camera, 1),
      // (jogo salvo antes da Média e da Alta: o "leve" de lá é a Econômica, e o resto é a Leve de agora)
      qualidade: QUALIDADES.find(([q]) => q === d.imagem)?.[0] ?? (d.qualidade === 'leve' ? 'economica' : PADRAO.qualidade), letra: LETRAS.find(([q]) => q === d.letra)?.[0] ?? PADRAO.letra, vibra: d.vibra === 'nao' ? 'nao' : 'sim',
    });
  }
}
