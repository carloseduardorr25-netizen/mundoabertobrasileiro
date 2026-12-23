import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import type { Garage } from '../../vehicles/Vehicle';
import type { BigMap } from '../../ui/BigMap';
import type { Minimap } from '../../ui/Minimap';
import type { CityData } from '../city/CityData';
import { MURO_REC } from '../city/muros';
import { casasComPorta } from '../city/portas';
import type { Interactable } from '../../interaction/Interaction';
import type { Opcao } from '../../ui/Escolha';
import { ocupado, sorteia } from '../comercio/util';
import type { CtxServico, Planta } from './Planta';
import type { Ficha } from './plantas';
import type { Servico } from './dados';

/** Carregar coisas dentro do serviço: [o que se faz, o que se leva, viagens, diária em centavos, jeito do volume]. */
const CARGA: Record<string, [string, string, number, number, Volume]> = {
  bodega: ['Repor as prateleiras', 'a caixa', 4, 500, 'caixa'],
  supermercado: ['Repor as gôndolas', 'a caixa', 6, 800, 'caixa'],
  padaria: ['Guardar os sacos de trigo', 'o saco de trigo', 4, 600, 'saco'],
  bar: ['Levar bebida às mesas', 'o engradado', 4, 500, 'engradado'],
  salao: ['Trocar as toalhas', 'as toalhas', 3, 400, 'pano'],
  farmacia: ['Repor os remédios', 'a caixa de remédio', 4, 550, 'caixa'],
  restaurante: ['Servir o salão', 'as panelas', 5, 600, 'caixa'],
  pizzaria: ['Levar as pizzas às mesas', 'as pizzas', 5, 650, 'pizza'],
  lanhouse: ['Trocar os monitores', 'o monitor', 3, 500, 'caixa'],
  hotel: ['Levar as malas para o quarto', 'a mala', 3, 500, 'mala'],
  roupas: ['Arrumar a mercadoria nova', 'a caixa de roupa', 4, 550, 'caixa'],
  calcados: ['Repor o estoque', 'as caixas de sapato', 4, 550, 'caixa'],
  variedades: ['Repor as prateleiras', 'a caixa', 5, 600, 'caixa'],
  papelaria: ['Guardar os livros', 'a caixa de livros', 4, 550, 'caixa'],
  eletronicos: ['Arrumar as televisões', 'a televisão', 4, 650, 'caixa'],
  sorveteria: ['Buscar o gelo', 'o saco de gelo', 4, 450, 'saco'],
  acougue: ['Descarregar a carne', 'a peça de carne', 4, 650, 'saco'],
  material: ['Carregar cimento', 'o saco de cimento', 6, 1000, 'saco'],
  locadora: ['Devolver as fitas às prateleiras', 'a pilha de fitas', 4, 450, 'caixa'],
  shows: ['Levar bebida às mesas', 'o engradado', 5, 800, 'engradado'],
  hospital: ['Levar a roupa de cama', 'os lençóis', 4, 600, 'pano'],
  ubs: ['Guardar as vacinas', 'a caixa térmica', 3, 450, 'caixa'],
  escola: ['Distribuir a merenda', 'a caixa da merenda', 4, 500, 'caixa'],
  igreja: ['Ajudar na quermesse', 'a caixa de doações', 3, 400, 'caixa'],
  evangelica: ['Arrumar o bazar', 'a caixa de doações', 3, 400, 'caixa'],
  oficina: ['Levar as peças ao mecânico', 'a peça', 4, 700, 'caixa'],
  borracharia: ['Carregar pneu', 'o pneu', 4, 600, 'pneu'],
  deposito: ['Arrumar o estoque', 'o engradado', 6, 900, 'engradado'],
  fabrica: ['Diária na expedição', 'a caixa', 8, 1400, 'caixa'],
  casa_farinha: ['Levar mandioca para a prensa', 'o saco de mandioca', 5, 700, 'saco'],
  bombeiros: ['Enrolar as mangueiras', 'a mangueira', 3, 400, 'pneu'],
};
type Volume = 'caixa' | 'saco' | 'engradado' | 'pano' | 'pizza' | 'mala' | 'pneu';

interface TipoDeEntrega {
  nome: string;
  /** O que se leva ("a pizza"). */
  oque: string;
  paradas: number;
  /** Precisa ir neste veículo (id na garagem). */
  veiculo?: string;
  /** Entrega em outros comércios, e não nas casas. */
  comercio?: boolean;
  /** Quanto paga por parada, fora a distância (centavos). */
  paga: number;
}
const ENTREGA: Record<string, TipoDeEntrega[]> = {
  padaria: [{ nome: 'Entregar pão', oque: 'o pão', paradas: 4, paga: 120 }],
  farmacia: [{ nome: 'Entregar remédio', oque: 'o remédio', paradas: 3, paga: 160 }],
  pizzaria: [{ nome: 'Entregar pizza', oque: 'a pizza', paradas: 3, paga: 200 }],
  restaurante: [{ nome: 'Entregar marmita', oque: 'a marmita', paradas: 4, paga: 140 }],
  supermercado: [{ nome: 'Entregar compras', oque: 'as compras', paradas: 3, paga: 180 }],
  bodega: [{ nome: 'Entregar compras', oque: 'as compras', paradas: 3, paga: 130 }],
  material: [{ nome: 'Frete de material', oque: 'o material', paradas: 2, paga: 700, veiculo: 'ht100', comercio: true }],
  fabrica: [{ nome: 'Frete da fábrica', oque: 'a carga', paradas: 2, paga: 1100, veiculo: 'ht1600', comercio: true }],
  deposito: [
    { nome: 'Entregar gás', oque: 'o botijão', paradas: 3, paga: 280, veiculo: 'motoGas' },
    { nome: 'Entregar água', oque: 'o garrafão', paradas: 4, paga: 200, veiculo: 'motoAgua' },
  ],
};
/** Minutos do jogo por parada para ganhar gorjeta, e até quando a entrega vale. */
const RAPIDO = 40;
const VALE = 6 * 60;

const OBRIGADO = ['Chegou bem na hora!', 'Obrigada, viu? Deus te acompanhe!', 'Eita, que rapidez!', 'Bota aqui na mesa, por favor.', 'Cuidado com o cachorro! Ele só late.', 'Quer um copo d\'água?', 'Tava esperando mesmo!'];

interface Parada {
  /** Onde o jogador fica para entregar (y do piso). */
  pos: THREE.Vector3;
  nome: string;
}

/** O ponto amarelo do trabalho: anel no chão, coluna de luz de longe e a marca nos mapas. */
export class Guia {
  readonly grupo = new THREE.Group();
  private coluna: THREE.Mesh;
  private anel: THREE.Mesh;
  alvo: THREE.Vector3 | null = null;

  constructor(
    cena: THREE.Scene,
    private mapas: { minimap: Minimap; bigMap: BigMap },
  ) {
    const cor = '#ffc72e';
    this.coluna = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 120, 10, 1, true), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.coluna.position.y = 60;
    this.anel = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.anel.position.y = 0.06;
    this.grupo.add(this.coluna, this.anel);
    this.grupo.name = 'ponto do trabalho';
    this.grupo.visible = false;
    cena.add(this.grupo);
  }

  aponta(p: THREE.Vector3 | null, raio = 1): void {
    this.alvo = p;
    this.grupo.visible = !!p;
    this.mapas.minimap.guia = this.mapas.bigMap.guia = p ? { x: p.x, z: p.z } : null;
    if (!p) return;
    this.grupo.position.copy(p);
    this.anel.scale.set(raio, 1, raio);
  }

  update(camera: THREE.Vector3): void {
    if (!this.grupo.visible) return;
    const d = Math.hypot(camera.x - this.grupo.position.x, camera.z - this.grupo.position.z);
    (this.coluna.material as THREE.MeshBasicMaterial).opacity = 0.32 * THREE.MathUtils.clamp((d - 14) / 50, 0.12, 1);
    const s = 1 + Math.sin(performance.now() / 260) * 0.06;
    (this.anel.material as THREE.MeshBasicMaterial).opacity = 0.65 + 0.3 * s * 0.9;
  }
}

/** O volume que vai nos braços. */
function volume(v: Volume): THREE.Object3D {
  const g = new THREE.Group();
  const bota = (geo: THREE.BufferGeometry, cor: string, y = 0, x = 0) => {
    const o = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: cor }));
    o.position.set(x, y, 0);
    o.castShadow = true;
    g.add(o);
  };
  if (v === 'caixa') {
    bota(new THREE.BoxGeometry(0.44, 0.3, 0.32), '#b98a55');
    bota(new THREE.BoxGeometry(0.06, 0.305, 0.325), '#d9c49a');
  } else if (v === 'saco') bota(new THREE.CapsuleGeometry(0.15, 0.36, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.8, 1), '#cfc8b4');
  else if (v === 'engradado') {
    bota(new THREE.BoxGeometry(0.42, 0.26, 0.32), '#c62828');
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.034, 0.14, 7), new THREE.MeshLambertMaterial({ color: '#4a2a14' }));
      b.position.set(-0.13 + (i % 3) * 0.13, 0.19, i < 3 ? -0.08 : 0.08);
      g.add(b);
    }
  } else if (v === 'pano') for (let i = 0; i < 4; i++) bota(new THREE.BoxGeometry(0.4, 0.055, 0.3), i % 2 ? '#e9eef0' : '#bcd6dc', -0.08 + i * 0.058);
  else if (v === 'pizza') for (let i = 0; i < 3; i++) bota(new THREE.BoxGeometry(0.38, 0.045, 0.38), i % 2 ? '#d2ab78' : '#c69a63', -0.05 + i * 0.048);
  else if (v === 'mala') {
    bota(new THREE.BoxGeometry(0.5, 0.36, 0.18), '#5a3a22');
    bota(new THREE.BoxGeometry(0.505, 0.03, 0.185), '#c9a24a', 0.05);
  } else bota(new THREE.TorusGeometry(0.22, 0.085, 8, 18), '#232326');
  return g;
}

type Trabalho =
  | { tipo: 'carga'; s: Servico; planta: Planta; def: (typeof CARGA)[string]; feitas: number; naMao: boolean; itens: Interactable[]; vol: THREE.Object3D }
  | { tipo: 'entrega'; s: Servico; def: TipoDeEntrega; paradas: Parada[]; i: number; ganho: number; desde: number; comecou: number; item: Interactable };

export interface MundoDosBicos {
  data: CityData;
  garage: Garage;
  guia: Guia;
  ficha: Ficha;
  lista: Servico[];
}

/** Os bicos: carregar coisas dentro de um serviço e fazer as entregas dele pela cidade. Um de cada vez. */
export class Bicos {
  atual: Trabalho | null = null;

  constructor(
    private ctx: CtxServico,
    private m: MundoDosBicos,
  ) {}

  /** Quanto o jogador recebe de verdade (quem tem o certificado ganha 10% a mais). */
  private valor(c: number): number {
    return Math.round((c * (this.m.ficha.diploma ? 1.1 : 1)) / 5) * 5;
  }

  /** Este serviço costuma dar trabalho? */
  tem(s: Servico): boolean {
    return !!CARGA[s.tipo] || (!!ENTREGA[s.tipo] && s.id !== 92);
  }

  /** O que o dono oferece agora. */
  opcoes(s: Servico, planta: Planta): Opcao[] {
    const { ctx } = this;
    const { ficha } = this.m;
    const hoje = ctx.clock.day;
    const out: Opcao[] = [];
    if (this.atual) {
      if (this.atual.s === s) out.push({ nome: 'Desistir do bico', detalhe: 'Sem multa, mas também sem o resto do dinheiro', cor: '#8a8f96', botao: 'Desistir', faz: () => this.larga('Tudo bem. Fica pra outro dia.') });
      return out;
    }
    const carga = CARGA[s.tipo];
    if (carga && planta.pega.length && planta.entrega.length) {
      const feito = ficha.bicos[`c${s.id}`] === hoje;
      out.push({
        nome: carga[0],
        detalhe: feito ? 'Por hoje já tá feito. Volta amanhã!' : `${carga[2]} viagens aqui dentro · ${brl(this.valor(carga[3]))}`,
        cor: '#ffc72e',
        botao: feito ? 'Feito' : 'Topar',
        faz: () => (feito ? undefined : this.carrega(s, planta)),
      });
    }
    for (const [k, def] of (ENTREGA[s.tipo] ?? []).entries()) {
      if (s.id === 92) break;
      const chave = `e${s.id}${k || ''}`;
      const feito = ficha.bicos[chave] === hoje;
      const v = def.veiculo ? this.m.garage.list.find((q) => q.id === def.veiculo) : null;
      out.push({
        nome: def.nome,
        detalhe: feito ? 'Hoje já saiu tudo. Volta amanhã!' : `${def.paradas} paradas${v ? ` com ${v.name}` : ', a pé ou do jeito que quiser'} · uns ${brl(this.valor(def.paradas * (def.paga + (def.comercio ? 400 : 120))))}`,
        cor: '#3aa6a0',
        botao: feito ? 'Feito' : 'Topar',
        faz: () => (feito ? undefined : this.entrega(s, def, chave)),
      });
    }
    return out;
  }

  // ------------------------------------------------------------ dentro da loja

  private carrega(s: Servico, planta: Planta): void {
    const def = CARGA[s.tipo];
    const { ctx } = this;
    const vol = volume(def[4]);
    vol.visible = false;
    vol.position.set(0, 1.08, 0.36);
    ctx.player.look.group.add(vol);
    const ponto = (nome: string, pos: THREE.Vector3, tem: () => boolean, label: string, run: () => void): Interactable => ({
      name: nome,
      pos: pos.clone().setY(pos.y + 0.8),
      radius: 1.25,
      actions: () => (tem() && !ocupado() && !ctx.player.anchor ? [{ label, run }] : []),
    });
    const t: Trabalho = { tipo: 'carga', s, planta, def, feitas: 0, naMao: false, itens: [], vol };
    const nomeCurto = def[1].replace(/^(a|o|as|os) /, '');
    t.itens.push(
      ...planta.pega.map((q) => ponto('Estoque', q, () => !t.naMao, `Pegar ${nomeCurto}`, () => {
        t.naMao = true;
        ctx.audio.oneShot('click', q);
        this.apontaCarga();
      })),
      ...planta.entrega.map((q, i) => ponto('Lugar certo', q, () => t.naMao && t.feitas % planta.entrega.length === i, `Pôr ${nomeCurto} no lugar`, () => {
        t.naMao = false;
        t.feitas++;
        ctx.audio.oneShot('bump', q);
        ctx.clock.advance(5);
        ctx.needs?.add('energia', -1.6);
        ctx.needs?.add('higiene', -1.2);
        if (t.feitas >= def[2]) {
          this.m.ficha.bicos[`c${s.id}`] = ctx.clock.day;
          this.recebe(this.valor(def[3]), 'Ficou uma beleza!');
        } else this.apontaCarga();
      })),
    );
    planta.cena.itens.push(...t.itens);
    this.atual = t;
    this.apontaCarga();
    ctx.hud.toast(`${s.dono}: "Pega ${def[1]} no fundo e leva pra onde tá marcado. São ${def[2]} viagens."`, 6);
  }

  private apontaCarga(): void {
    const t = this.atual;
    if (t?.tipo !== 'carga') return;
    t.vol.visible = t.naMao;
    this.ctx.player.carregando = t.naMao;
    this.m.guia.aponta(t.naMao ? t.planta.entrega[t.feitas % t.planta.entrega.length] : t.planta.pega[0], 0.5);
  }

  // ------------------------------------------------------------ pela cidade

  /** Onde dá para entregar numa casa: na porta, ou no portão quando há muro no caminho. */
  private naPorta(c: { x: number; z: number; ang: number; piso: number; porta: { x: number; z: number } }): THREE.Vector3 | null {
    const { data } = this.m;
    const [n, s] = [Math.cos(c.ang), Math.sin(c.ang)];
    let sai = 0.9;
    const bx = Math.floor((c.x + data.ox) / data.blockSize);
    const bz = Math.floor((c.z + data.oz) / data.blockSize);
    const [ox, oz] = data.blockOrigin(bx, bz);
    const muros = data.blocks.get(`${bx},${bz}`)?.props?.muros ?? [];
    for (let k = 0; k + MURO_REC <= muros.length; k += MURO_REC) {
      const [ax, az, dx, dz] = [ox + muros[k] / 10, oz + muros[k + 1] / 10, (muros[k + 2] - muros[k]) / 10, (muros[k + 3] - muros[k + 1]) / 10];
      // cruza a linha que sai da porta?
      const det = n * -dz + s * dx;
      if (Math.abs(det) < 1e-6) continue;
      const [ex, ez] = [ax - c.porta.x, az - c.porta.z];
      const t = (ex * -dz + ez * dx) / det;
      const u = (n * ez - s * ex) / det;
      if (t > 0 && t < 9 && u > -0.05 && u < 1.05) sai = Math.max(sai, t + 0.9);
    }
    const [x, z] = [c.porta.x + n * sai, c.porta.z + s * sai];
    if (data.outside(x, z, 6) || data.waterLevelAt(x, z) !== null) return null;
    // tem de ter rua ou calçada ali na frente
    let rua = false;
    for (let k = 0; k <= 7 && !rua; k++) rua = !!data.viaAt(x + n * k, z + s * k);
    if (!rua) return null;
    const chao = data.heightAt(x, z);
    if (sai < 1.2 && Math.abs(c.piso - chao) > 0.9) return null;
    return new THREE.Vector3(x, sai < 1.2 ? Math.max(c.piso, chao) : chao, z);
  }

  private entrega(s: Servico, def: TipoDeEntrega, chave: string): void {
    const { ctx } = this;
    const { data, ficha } = this.m;
    const de = s.portas[0] ?? s;
    const paradas: Parada[] = [];
    if (def.comercio) {
      const longe = this.m.lista.filter((q) => q.portas.length && q !== s && ['material', 'deposito', 'supermercado', 'oficina', 'bodega', 'fabrica', 'variedades'].includes(q.tipo));
      longe.sort((a, b) => Math.hypot(a.x - de.x, a.z - de.z) - Math.hypot(b.x - de.x, b.z - de.z));
      const perto = longe.slice(0, 10).sort(() => Math.random() - 0.5);
      for (const q of perto.slice(0, def.paradas)) {
        const p = q.portas[0];
        paradas.push({ pos: new THREE.Vector3(p.x + Math.cos(p.ang) * 1.2, p.y, p.z + Math.sin(p.ang) * 1.2), nome: q.nome });
      }
    } else {
      const R = def.veiculo ? 520 : 330;
      const casas = casasComPorta(data, de.x - R, de.z - R, de.x + R, de.z + R).filter((c) => {
        const d = Math.hypot(c.x - de.x, c.z - de.z);
        return d > 60 && d < R && c.largura < 14;
      });
      let ali = new THREE.Vector3(de.x, 0, de.z);
      for (let q = 0; q < 160 && paradas.length < def.paradas && casas.length; q++) {
        const c = casas.splice(Math.floor(Math.random() * casas.length), 1)[0];
        const d = Math.hypot(c.x - ali.x, c.z - ali.z);
        // paradas em roda, sem cruzar o bairro a cada uma
        if (d < 45 || d > (def.veiculo ? 340 : 210) * (1 + q / 90)) continue;
        const pos = this.naPorta(c);
        if (!pos) continue;
        paradas.push({ pos, nome: 'a casa marcada' });
        ali = pos;
      }
    }
    if (!paradas.length) return ctx.hud.toast(`${s.dono}: "Hoje não tem pedido de entrega, não."`);
    const item: Interactable = {
      name: 'Entrega',
      pos: new THREE.Vector3(0, -1e4, 0),
      radius: 1.9,
      actions: () => (this.atual === t && !ocupado() ? [{ label: `Entregar ${def.oque}`, run: () => this.chegou(chave) }] : []),
    };
    const t: Trabalho = { tipo: 'entrega', s, def, paradas, i: 0, ganho: 0, desde: ctx.clock.minutes, comecou: ctx.clock.minutes, item };
    ctx.ix.add(item);
    this.atual = t;
    this.apontaEntrega();
    // (mesmo desistindo no meio, a leva do dia já saiu)
    ficha.bicos[chave] = ctx.clock.day;
    const v = def.veiculo ? this.m.garage.list.find((q) => q.id === def.veiculo) : null;
    ctx.hud.toast(`${s.dono}: "${v ? `A carga já tá na ${v.name}. É só ir buscar ela no ponto amarelo.` : `Aqui, ${def.paradas} pedidos. Segue o ponto amarelo.`} Quem chega rápido ganha gorjeta!"`, 7);
  }

  private veiculoDaVez(): { x: number; z: number; y: number; name: string } | null {
    const t = this.atual;
    if (t?.tipo !== 'entrega' || !t.def.veiculo) return null;
    const { garage } = this.m;
    const v = garage.list.find((q) => q.id === t.def.veiculo);
    if (!v || garage.driving === v) return null;
    const alvo = t.paradas[t.i].pos;
    // já parou perto da entrega: o resto é a pé
    return Math.hypot(v.position.x - alvo.x, v.position.z - alvo.z) < 32 ? null : { x: v.position.x, y: v.position.y, z: v.position.z, name: v.name };
  }

  private apontaEntrega(): void {
    const t = this.atual;
    if (t?.tipo !== 'entrega') return;
    const v = this.veiculoDaVez();
    const { pos } = t.paradas[t.i];
    t.item.pos.set(pos.x, pos.y + 1, pos.z);
    this.m.guia.aponta(v ? new THREE.Vector3(v.x, this.m.data.heightAt(v.x, v.z), v.z) : pos, v ? 1.8 : 1);
  }

  private chegou(chave: string): void {
    const t = this.atual;
    const { ctx } = this;
    if (t?.tipo !== 'entrega') return;
    const v = this.veiculoDaVez();
    if (v) return ctx.hud.toast(`Cadê ${t.def.oque}? Ficou na ${v.name}. Traga ela até aqui perto.`, 4);
    const { pos, nome } = t.paradas[t.i];
    const antes = t.i ? t.paradas[t.i - 1].pos : new THREE.Vector3(t.s.portas[0]?.x ?? t.s.x, 0, t.s.portas[0]?.z ?? t.s.z);
    const d = Math.hypot(pos.x - antes.x, pos.z - antes.z);
    const levou = ctx.clock.minutes - t.desde;
    const folga = RAPIDO * (t.def.comercio ? 1.6 : 1);
    const paga = this.valor(t.def.paga + d * (t.def.comercio ? 0.9 : 0.8));
    const gorjeta = levou < folga ? this.valor((1 - levou / folga) * (t.def.comercio ? 300 : 120)) : 0;
    ctx.wallet.earn(paga + gorjeta);
    t.ganho += paga + gorjeta;
    ctx.audio.oneShot('door', pos);
    ctx.needs?.add('energia', -1);
    t.i++;
    t.desde = ctx.clock.minutes;
    const texto = `"${sorteia(OBRIGADO)}" Recebeu ${brl(paga)}${gorjeta ? ` + ${brl(gorjeta)} de gorjeta` : ''}.`;
    if (t.i >= t.paradas.length) {
      const { ganho, s } = t;
      this.larga();
      ctx.hud.toast(`${t.def.comercio ? `${nome}: ` : ''}${texto} Entregas de ${s.nome} feitas: ${brl(ganho)} no bolso!`, 7);
      return;
    }
    this.apontaEntrega();
    ctx.hud.toast(`${texto} ${t.paradas.length - t.i === 1 ? 'Falta uma!' : `Faltam ${t.paradas.length - t.i}.`}`, 4);
    void chave;
  }

  // ------------------------------------------------------------ fim

  private recebe(valor: number, fala: string): void {
    const s = this.atual!.s;
    this.ctx.wallet.earn(valor);
    this.larga();
    this.ctx.hud.toast(`${s.dono}: "${fala} Toma teus ${brl(valor)}."`, 5);
  }

  larga(fala = ''): void {
    const t = this.atual;
    if (!t) return;
    this.atual = null;
    const { player, hud, ix } = this.ctx;
    if (t.tipo === 'carga') {
      t.vol.removeFromParent();
      t.vol.traverse((o) => ((o as THREE.Mesh).geometry?.dispose(), ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose()));
      player.carregando = false;
      const { itens } = t.planta.cena;
      for (const i of t.itens) if (itens.includes(i)) itens.splice(itens.indexOf(i), 1);
    } else ix.tira(t.item);
    this.m.guia.aponta(null);
    hud.setWork(null, null, 'bico');
    if (fala) hud.toast(`${t.s.dono}: "${fala}"`, 4);
  }

  update(dentro: Planta | null): void {
    const t = this.atual;
    if (!t) return;
    const { ctx } = this;
    if (t.tipo === 'carga') {
      if (dentro !== t.planta) {
        this.larga();
        ctx.hud.toast('Você saiu no meio do bico: não recebeu nada.', 4);
        return;
      }
      ctx.player.speedMul *= t.naMao ? 0.72 : 1;
      ctx.hud.setWork([`BICO · ${t.feitas} de ${t.def[2]}`, t.def[0], t.naMao ? `Leve ${t.def[1]} até o ponto amarelo` : `Pegue ${t.def[1]} no ponto amarelo`], null, 'bico');
      return;
    }
    if (ctx.clock.minutes - t.comecou > VALE) {
      this.larga('Demorou demais, os pedidos esfriaram. Fica pra próxima.');
      return;
    }
    const v = this.veiculoDaVez();
    const alvo = this.m.guia.alvo;
    const quer = v ?? t.paradas[t.i].pos;
    if (!dentro && (!alvo || Math.hypot(alvo.x - quer.x, alvo.z - quer.z) > 2)) this.apontaEntrega();
    const p = ctx.player.position;
    const d = Math.hypot(quer.x - p.x, quer.z - p.z);
    const folga = RAPIDO * (t.def.comercio ? 1.6 : 1);
    ctx.hud.setWork(
      [`ENTREGA ${t.i + 1} de ${t.paradas.length} · ${t.s.nome}`, v ? `Pegue a ${v.name} · ${metros(d)}` : `Leve ${t.def.oque} até ${t.paradas[t.i].nome} · ${metros(d)}`],
      Math.max(0, 1 - (ctx.clock.minutes - t.desde) / folga),
      'bico',
    );
  }
}

export const metros = (d: number): string => (d >= 1000 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.max(5, Math.round(d / 5) * 5)} m`);
