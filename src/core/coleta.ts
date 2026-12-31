/**
 * O que um interior liga no resto do jogo (som contínuo, luz, vento do ventilador, aparelho no
 * relógio de luz) precisa sair junto com ele. Enquanto o interior se monta, cada um diz aqui como sai.
 */
let fila: (() => void)[] | null = null;

/** Tudo que `fn` ligar deixa em `lista` o jeito de desligar. */
export function colhendo<T>(lista: (() => void)[], fn: () => T): T {
  const antes = fila;
  fila = lista;
  try {
    return fn();
  } finally {
    fila = antes;
  }
}

/** Entrou nesta lista do jogo: sai dela quando o interior for desmontado. */
export function saiDepois<T>(lista: T[], item: T, mais?: () => void): void {
  fila?.push(() => {
    const i = lista.indexOf(item);
    if (i >= 0) lista.splice(i, 1);
    mais?.();
  });
}
