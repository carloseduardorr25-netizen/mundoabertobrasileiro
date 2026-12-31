/** O tremor do celular (ou do controle), quando algo bate. Fica desligado se a pessoa preferir. */
let ligada = true;
/** Controle em uso agora, se tiver. */
let controle: (() => Gamepad | null) | null = null;
/** Até quando dura o tremor de agora, e a força dele: um mais fraco não corta um mais forte. */
let ate = 0;
let forte = 0;

export function ligaVibra(sim: boolean): void {
  ligada = sim;
  if (!sim) navigator.vibrate?.(0);
}
export function vibraNoControle(pega: () => Gamepad | null): void {
  controle = pega;
}

/** Treme: `forca` de 0 a 1, por `ms`. */
export function vibra(forca: number, ms: number): void {
  if (!ligada || document.hidden) return;
  const agora = performance.now();
  if (agora < ate && forca <= forte) return;
  ate = agora + ms;
  forte = forca;
  const g = controle?.();
  if (g) {
    const { vibrationActuator: v } = g as Gamepad & { vibrationActuator?: { playEffect?(tipo: string, o: object): Promise<unknown> } };
    v?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, forca), weakMagnitude: Math.min(1, forca * 0.7) }).catch(() => {});
    return;
  }
  try {
    // o celular só sabe ligar e desligar: força menor vira toque mais curto
    navigator.vibrate?.(Math.round(ms * (0.35 + 0.65 * Math.min(1, forca))));
  } catch {
    /* o aparelho não deixa: segue sem tremer */
  }
}
