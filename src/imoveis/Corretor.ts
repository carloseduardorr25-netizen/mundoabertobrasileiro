import * as THREE from 'three';
import { brl } from '../economy/Wallet';
import { freguesLook } from '../world/comercio/gente';
import { ocupado } from '../world/comercio/util';
import type { Look } from '../player/CharacterModel';
import type { Planta } from '../world/servicos/Planta';
import { FARDA } from '../world/servicos/usos';
import { comodoEm } from './casas';
import { CORRETORA, casaDe, type IdCasa } from './dados';
import type { Imoveis } from './Imoveis';

/** Sempre a mesma cara, na loja e na visita. */
export function lookDoCorretor(): Look {
  const l = freguesLook({ nome: `${CORRETORA.corretor} ${CORRETORA.servico}`, jeito: 'senhor' });
  l.outfit = { ...l.outfit, cap: null, ...FARDA('#e6eef4', '#24406a') };
  return l;
}

/** A que distância ele vem atrás (m) e o passo mais ligeiro dele (m/s). */
const ATRAS = 1.45;
const PASSO = 4.2;

/** O corretor na visita: anda atrás do jogador pelo caminho que ele fez e conta o que tem em cada cômodo. */
export class Corretor {
  private rastro: THREE.Vector3[] = [];
  private viu = new Set<string>();
  private t = 0;
  private espera = 0;

  constructor(
    private p: Planta,
    private im: Imoveis,
    private id: IdCasa,
  ) {
    const { ctx } = p;
    const quem = p.pessoa(lookDoCorretor, 0, -2.1, 0, 'olha');
    const { pos } = quem.o;
    const item = p.ponto(CORRETORA.corretor, 0, 1.3, -2.1, 1.7, () => (ocupado() ? [] : [
      { label: 'Comprar esta casa', run: () => this.vende() },
      { label: 'Perguntar dos gastos', run: () => this.gastos() },
      { label: 'Voltar para a corretora', run: () => im.voltaDaVisita() },
    ]));
    quem.manda = (m, dt) => {
      this.t += dt;
      const eu = ctx.player.feet();
      const fim = this.rastro.at(-1);
      if (!fim || fim.distanceTo(eu) > 0.3) this.rastro.push(eu.clone());
      // (foi levado para outro lado da casa: ele aparece atrás)
      if (this.rastro.length > 1 && pos.distanceTo(eu) > 9) (pos.copy(this.rastro.at(-1)!), (this.rastro = []));
      const longe = Math.hypot(eu.x - pos.x, eu.z - pos.z) + Math.abs(eu.y - pos.y);
      let anda = longe > ATRAS ? Math.min(PASSO, 1.2 + (longe - ATRAS) * 1.6) * dt : 0;
      let rumo = Math.atan2(eu.x - pos.x, eu.z - pos.z);
      const andou = anda;
      while (anda > 0 && this.rastro.length) {
        const q = this.rastro[0];
        const d = pos.distanceTo(q);
        if (d <= anda + 0.02) {
          pos.copy(this.rastro.shift()!);
          anda -= d;
          continue;
        }
        rumo = Math.atan2(q.x - pos.x, q.z - pos.z);
        pos.lerp(q, anda / d);
        anda = 0;
      }
      if (this.rastro.length > 200) this.rastro.splice(0, 60);
      if (andou) m.anda(andou, andou / Math.max(dt, 1e-3));
      else m.idle(this.t);
      m.group.position.copy(pos);
      const gira = THREE.MathUtils.euclideanModulo(rumo - m.group.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      m.group.rotation.y += gira * Math.min(1, dt * 8);
      item.pos.set(pos.x, pos.y + 1.3, pos.z);
      if ((this.espera -= dt) > 0) return;
      const c = comodoEm(p, eu.x, eu.y, eu.z);
      if (!c || this.viu.has(c.id) || !c.fala || ocupado()) return;
      this.viu.add(c.id);
      this.espera = 4;
      ctx.hud.toast(`${CORRETORA.corretor}: "${c.fala}"`, 6);
    };
  }
  private vende(): void {
    const { ctx } = this.p;
    const c = casaDe(this.id);
    ctx.escolha.open(c.nome.toUpperCase(), `${CORRETORA.corretor}: "E aí, fechamos? ${brl(c.preco)}." Você tem ${brl(ctx.wallet.cents)}.`, this.im.jeitosDeComprar(c));
  }
  private gastos(): void {
    const c = casaDe(this.id);
    this.p.ctx.hud.toast(`${CORRETORA.corretor}: "Aqui a luz e a água vêm ${c.preco > 500000 ? 'altas, que a casa é grande' : c.preco > 300000 ? 'na média' : 'baixinhas'}. ${c.vagas ? `Tem garagem para ${c.vagas > 1 ? `${c.vagas} veículos` : 'um veículo'}.` : 'Garagem não tem, mas a rua é tranquila.'}"`, 7);
  }
}
