export const inteiroEntre = (a: number, b: number): number => a + Math.floor(Math.random() * (b - a + 1));
export function embaralha<T>(l: T[]): T[] {
  const o = [...l];
  for (let i = o.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [o[i], o[k]] = [o[k], o[i]];
  }
  return o;
}
/** `n` coisas diferentes, sorteadas. */
export const tira = <T>(l: T[], n: number): T[] => embaralha(l).slice(0, n);
