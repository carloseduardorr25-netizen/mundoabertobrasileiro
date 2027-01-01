import type { Atleta } from '../../escola/esportes/Atleta';
import { limita, type Olho } from '../../escola/esportes/Jogo';
import { Futebol } from '../../escola/esportes/Quadra';

/** Quatro na linha: dois atrás e dois na frente, em partes do campo (o meu time ataca para +u). */
const POSTO: [number, number][] = [[0.3, -0.45], [0.3, 0.45], [-0.25, -0.35], [-0.25, 0.35]];

/** A pelada do campinho: cinco contra cinco no campo de areia, com gol de ouro no mata-mata. */
export class Cinco extends Futebol {
  override readonly meio: [number, number] = [0, 0];
  protected override hx = 17.7;
  protected override hz = 11.2;
  protected override trave = 2.4;
  protected override travessao = 2.05;
  protected override vel = 1.42;
  protected override limite = 5;
  protected override duracao = 110;
  protected override arrisca = 9.5;
  protected override alcance = 1.55;
  protected override pique: [number, number] = [3.45, 0.15];
  protected override garra = 0.62;
  protected override luva: [number, number] = [0.56, 0.5];
  /** No campeonato não tem empate. */
  mata = true;
  ouro = false;

  protected override escala(): void {
    for (const l of [0, 0, 0, 0, 1, 1, 1, 1, 1] as const) this.colega(this.gente.length - 1, l);
  }
  protected override formacao(lado: 0 | 1): [number, number][] {
    const { hx } = this;
    const L: [number, number][] = [[-1, 0], [-3.5, 5.5], [-9, -4.5], [-9, 4.5], [-hx + 0.5, 0], [3.6, -3], [3.6, 5], [9, -4.5], [9, 4.5], [hx - 0.5, 0]];
    if (lado) (L[0] = [-3.6, -2]), (L[5] = [0.8, 0]);
    return L;
  }
  private numero(a: Atleta): number {
    return this.gente.indexOf(a) % this.n;
  }
  /** O posto dele no campo, que anda junto com a bola. */
  private posto(a: Atleta, dir: number, frente: number): [number, number] {
    const [pu, pw] = POSTO[this.numero(a) % 4];
    return [limita(this.b.u * 0.62 + dir * (pu * 11 + frente), -this.hx + 2, this.hx - 2.5), limita(pw * this.hz + this.b.w * 0.35, -this.hz + 1, this.hz - 1)];
  }
  protected override abre(a: Atleta, dir: number): [number, number] {
    return this.posto(a, dir, 3.2);
  }
  protected override marcando(a: Atleta, dir: number): [number, number] {
    const [u, w] = this.posto(a, dir, -3.4);
    // quem está perto dele, no lugar que é dele, leva marcação
    const r = this.quem(a.lado ? 0 : 1).filter((q) => !this.goleiro(q) && q !== this.dono && Math.hypot(q.u - u, q.w - w) < 4.5);
    if (!r.length) return [u, w];
    const q = this.perto(r, { u, w });
    return [q.u - dir * 1.5, q.w * 0.9];
  }
  /** Um vai na bola; quando eu estou perto dela, os meus guardam o lugar. */
  protected override cacador(a: Atleta, time: Atleta[]): boolean {
    if (a.lado) {
      const l = [...time].sort((p, q) => p.longe(this.b) - q.longe(this.b));
      // do nível 3 em diante a marcação dobra
      return l[0] === a || (this.c.nivel >= 3 && l[1] === a && a.longe(this.b) < 4);
    }
    return this.eu.longe(this.b) > 2.2 && this.perto(time.filter((q) => q !== this.eu), this.b) === a;
  }
  private folga(q: Atleta): number {
    return Math.min(6, ...this.quem(q.lado ? 0 : 1).map((p) => p.longe(q)));
  }
  protected override irmao(a: Atleta): Atleta {
    const l = this.quem(a.lado).filter((q) => q !== a && !this.goleiro(q));
    if (!a.lado && a.pensa > 8 && a !== this.eu) return this.eu;
    const dir = a.lado ? -1 : 1;
    const v = (q: Atleta) => this.folga(q) + (q.u - a.u) * dir * 0.18 - Math.max(0, q.longe(a) - 12) * 0.5;
    return l.reduce((p, q) => (v(q) > v(p) ? q : p));
  }
  /** O passe vai para onde o jogador aponta; sem apontar, para quem está mais livre. */
  protected override paraQuem(): Atleta {
    const { x, y } = this.c.move();
    const f = Math.hypot(x, y);
    if (f < 0.3) return this.irmao(this.eu);
    const l = this.quem(0).filter((q) => q !== this.eu);
    const v = (q: Atleta) => {
      const d = q.longe(this.eu) || 1;
      return (((q.u - this.eu.u) * x - (q.w - this.eu.w) * y) / d / f) * 5 + this.folga(q) * 0.4 - d * 0.08;
    };
    return l.reduce((p, q) => (v(q) > v(p) ? q : p));
  }
  protected override termina(): boolean {
    if (!this.mata || this.gols[0] !== this.gols[1]) return true;
    if (!this.ouro) {
      this.ouro = true;
      this.c.som('bip');
      this.c.tela.grita('GOL DE OURO!');
      this.c.tela.dica('Empatou! Agora quem fizer o primeiro gol ganha.');
    }
    this.c.tela.tempo('Gol de ouro');
    return false;
  }
  protected override relogio(dt: number): void {
    if (!this.ouro) super.relogio(dt);
  }
  protected override olho(): Olho {
    // a câmera segue a bola, mas nunca perde o jogador de vista: abre quando os dois se afastam
    const { b, hx, eu } = this;
    const larg = this.emPe ? 5 : 10.5;
    const u = limita(limita(b.u * 0.9, eu.u - larg, eu.u + larg), -hx + 5, hx - 5);
    const w = (b.w + eu.w) * 0.35;
    const abre = Math.min(1, Math.max(0, Math.abs(b.u - eu.u) - (this.emPe ? 5 : 10)) / 12);
    return { pos: [u, (this.emPe ? 11 : 8.8) + abre * 2.5, 11.5 + w * 0.6 + abre * 2], alvo: [u, 0, w * 0.9 - 1.2], lente: (this.emPe ? 46 : 55) + abre * 8 };
  }
}
