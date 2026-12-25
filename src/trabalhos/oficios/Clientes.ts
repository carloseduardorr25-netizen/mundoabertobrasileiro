import * as THREE from 'three';
import type { NomeFeito } from '../../vehicles/oficina';
import type { Rotas } from '../entregas/Rota';
import { sorteia } from '../../world/comercio/util';
import { GENTE } from './dados';
import type { EmpregoOficios } from './Oficios';
import { acha, corQualquer, Visitante, type Acesso, type Vaga } from './Visitante';

/** Quem veio de carro: chega, espera a vez e vai embora (contente ou não). */
export interface Cliente {
  v: Visitante;
  vaga: number;
  nome: string;
  /** De 1 (acabou de chegar) a 0 (vai embora). */
  paciencia: number;
  /** Segundos que ele aguenta. */
  aguenta: number;
  indo: boolean;
  chegou: boolean;
}

/** As vagas de um lugar e quem está nelas. */
export class Clientes<C extends Cliente> {
  readonly todos: C[] = [];
  private acessos: Acesso[];
  private espera = 0.5;

  constructor(
    private e: EmpregoOficios,
    vagas: Vaga[],
    deRe: boolean,
    private o: { quantos: () => number; intervalo: () => number; modelos: () => [NomeFeito, number][]; quase?: (c: C) => boolean; novo: (c: Cliente) => C; chegou: (c: C) => void; desistiu: (c: C) => void; foi: (c: C) => void },
  ) {
    const rotas: Rotas = e.m.rotas;
    this.acessos = vagas.flatMap((v) => acha(e.ctx, e.m.city.data, rotas, [v], deRe) ?? []);
    // (só quem não atravessa parede; se todas raspam, vale a melhor)
    const limpas = this.acessos.filter((a) => a.raspa === 0);
    if (limpas.length) this.acessos = limpas;
  }

  get vagas(): number {
    return this.acessos.length;
  }
  get aqui(): C[] {
    return this.todos.filter((c) => !c.indo);
  }

  private vazia(i: number): boolean {
    if (this.todos.some((c) => c.vaga === i)) return false;
    // (alguém do bairro, ou o próprio jogador, parou ali)
    const { vaga } = this.acessos[i];
    return this.e.m.garage.list.every((v) => Math.hypot(v.position.x - vaga.x, v.position.z - vaga.z) > 3.4);
  }

  /** Chama mais um freguês, se houver vaga. */
  vem(modelo?: NomeFeito): C | null {
    const livres = this.acessos.map((_, i) => i).filter((i) => this.vazia(i));
    // um de cada vez na entrada
    if (!livres.length || this.todos.some((c) => !c.indo && !c.chegou)) return null;
    const i = sorteia(livres);
    const l = this.o.modelos();
    let r = Math.random() * l.reduce((s, q) => s + q[1], 0);
    const nome = modelo ?? (l.find(([, p]) => (r -= p) <= 0) ?? l[0])[0];
    const [quem, jeito] = sorteia(GENTE.filter(([n]) => !this.todos.some((c) => c.nome === n)));
    const { ctx, m } = this.e;
    const v = new Visitante(ctx, m.city.data, nome, corQualquer(), quem, jeito, this.acessos[i]);
    const c = this.o.novo({ v, vaga: i, nome: quem, paciencia: 1, aguenta: 100, indo: false, chegou: false });
    this.todos.push(c);
    return c;
  }

  vaiEmbora(c: C): void {
    c.indo = true;
    c.v.vaiEmbora();
    this.espera = this.o.intervalo();
  }

  /** `gasta`: quanto a paciência de cada um corre (0 = parada). */
  update(dt: number, gasta: (c: C) => number): void {
    const pe = this.e.ctx.player.anchor || this.e.m.garage.driving ? null : this.e.ctx.player.feet();
    for (const c of [...this.todos]) {
      c.v.update(dt, pe);
      if (!c.indo && !c.chegou && c.v.chegou) {
        c.chegou = true;
        this.o.chegou(c);
      }
      if (c.chegou && !c.indo && !this.e.aula) {
        c.paciencia -= (dt / c.aguenta) * gasta(c);
        if (c.paciencia <= 0) {
          this.o.desistiu(c);
          this.vaiEmbora(c);
        }
      }
      if (c.v.foi) {
        this.todos.splice(this.todos.indexOf(c), 1);
        this.o.foi(c);
        c.v.descarta();
      }
    }
    if ((this.espera -= dt) > 0 || !this.e.cabeMais) return;
    // (quem já está pagando não segura o próximo)
    if (this.aqui.filter((c) => !this.o.quase?.(c)).length < (this.e.aula ? 1 : this.o.quantos())) {
      this.espera = this.vem() ? this.o.intervalo() : 1.5;
    }
  }

  larga(): void {
    for (const c of this.todos) this.o.foi(c), c.v.descarta();
    this.todos.length = 0;
  }
}

/** Nota pela espera: quem foi atendido logo dá tudo. */
export const pelaEspera = (p: number): number => (p > 0.45 ? 0 : p > 0.25 ? 0.6 : 1.4);
/** Um ponto de usar em cima de um lugar do chão. */
export const acima = (p: THREE.Vector3, y = 1.1): THREE.Vector3 => p.clone().setY(p.y + y);
