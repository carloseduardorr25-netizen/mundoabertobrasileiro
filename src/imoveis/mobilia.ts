import * as THREE from 'three';
import type { Action } from '../interaction/Interaction';
import { TubeTV, bedLike, clayFilter, faucet, fridge, lightSwitch, radio, seat, shower, stove, wardrobe, type RoomLight } from '../interaction/props';
import { cooking } from '../interaction/cooking';
import { MEU_JEITO, OUTFITS, ROUPAS } from '../player/CharacterModel';
import { meu } from '../visual/pecas';
import { armario } from '../economy/Armario';
import type { LojaCtx } from '../world/comercio/util';
import { abajur, armador, cadeiraDeBalanco, cama, cortina, cortinaDeBoxe, botijao, escorredor, fruteira, garrafaTermica, lavatorio, mesinha, rackDeTv, rede, sandalias, sofa, tapete, toalhaNoVarao, vasoSanitario } from '../world/dentro/casa';
import { cuba } from '../world/dentro/cozinha';
import type { Cor, Molde } from '../world/dentro/molde';
import { COMIDA, PANO, QUADRO, balcao, cadeiraMadeira, copo, lixeira, mesaMadeira, planta, prato, quadro, vassoura } from '../world/dentro/moveis';
import { contasDePapel } from '../world/casa/papel';
import { tanque, type Roupas } from '../world/casa/roupa';
import { vela } from '../world/casa/vela';
import type { Planta } from '../world/servicos/Planta';
import type { Lado, Predio } from '../world/servicos/Predio';
import type { Papel } from '../ui/Papel';
import { QUADROS_A_VENDA, type IdCasa, type Vaga } from './dados';
import type { CasaPropria, Imoveis } from './Imoveis';

const PI = Math.PI;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Para onde olha quem está encostado na parede. */
const OLHA: Record<Lado, number> = { norte: 0, sul: PI, oeste: PI / 2, leste: -PI / 2 };

const SOFAS: [Cor, Cor, Cor][] = [['#7a4b36', '#8f5a42', '#85523b'], ['#2f5f8a', '#3f78aa', '#376d9b'], ['#3a2a22', '#4a352a', '#412e25']];
const GELADEIRAS = [{}, { cor: '#c8372d', watts: 60, frutas: 6 }, { cor: '#b9bfc4', watts: 80, frutas: 10 }];
const CAMAS: { w: number; cor: Cor; colcha: number; energia: number; diversao: number; fala: string }[] = [
  { w: 1.1, cor: '#8f5c34', colcha: PANO.retalho, energia: 0, diversao: 0, fala: '' },
  { w: 1.4, cor: '#7a4424', colcha: PANO.colcha, energia: 12, diversao: 6, fala: ' Cama boa: acordou mais disposto.' },
  { w: 1.75, cor: '#4a2c1c', colcha: PANO.azul, energia: 25, diversao: 14, fala: ' Que cama! Acordou novinho em folha.' },
];

/** O que ajuda a mobiliar uma casa: cada peça é desenhada, fica sólida e funciona. Medidas da planta (ver `Planta`). */
export class Mobilia<I extends string = string> {
  private e: Record<I, { on: boolean; set(on: boolean): void }> = {} as never;

  constructor(
    readonly p: Planta,
    readonly predio: Predio<I>,
    readonly id: IdCasa,
    readonly im: Imoveis,
    /** Nulo: só visitando. */
    readonly minha: CasaPropria | null,
    readonly roupas: Roupas,
  ) {}

  private get m(): Molde {
    return this.p.m;
  }
  em(id: I, fn: () => void): void {
    this.predio.em(id, fn);
  }
  tem(q: Vaga): number {
    return this.im.movel(this.id, q);
  }

  // ------------------------------------------------------------------ chão, escada e luz

  /** O chão, as lajes e o que fecha a porta por fora. */
  casco(): void {
    const { p } = this;
    const { alas, tanque: t } = this.predio.o;
    const f = p.ctx.b.physics;
    const caixa = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => {
      if (x1 - x0 < 0.02 || z1 - z0 < 0.02) return;
      const q = p.em((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      f.addStaticBox([x1 - x0, y1 - y0, z1 - z0], [q.x, q.y, q.z]);
    };
    for (const id in alas) {
      const a = alas[id];
      const [x0, z0, x1, z1] = a.r;
      const y = a.y ?? 0;
      const g = y ? 0.2 : 0.4;
      if (t?.ala === id) {
        const [a0, b0, a1, b1] = t.r;
        caixa(x0 - 0.15, z0 - 0.15, x1 + 0.15, b0, y - g, y);
        caixa(x0 - 0.15, b1, x1 + 0.15, z1 + 0.15, y - g, y);
        caixa(x0 - 0.15, b0, a0, b1, y - g, y);
        caixa(a1, b0, x1 + 0.15, b1, y - g, y);
      } else caixa(x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, y - g, y);
      if (a.teto) caixa(x0 - 0.12, z0 - 0.12, x1 + 0.12, z1 + 0.12, y + a.H, y + a.H + 0.1);
    }
    const [pl] = p.o.porta;
    caixa(-pl / 2 - 1, 0, pl / 2 + 1, 1.6, -0.4, 0);
    caixa(-pl / 2 - 1, 1.35, pl / 2 + 1, 1.65, 0, 3);
    for (const s of [-1, 1]) caixa(s * (pl / 2 + 0.15) - 0.15, 0.1, s * (pl / 2 + 0.15) + 0.15, 1.4, 0, 3);
    p.m.mat('granito', 0, { gira: true });
  }
  /** Escada que sobe para o fundo: de z0 (embaixo) a z1 (em cima), com o patamar até z2. */
  escada(id: I, x0: number, x1: number, z0: number, z1: number, z2: number, h: number, cor: Cor, espelho: Cor): void {
    const { p } = this;
    const n = Math.round(h / 0.19);
    this.em(id, () => {
      const { m } = p;
      for (let i = 0; i < n; i++) {
        const y = ((i + 1) * h) / n;
        const [a, b] = [z0 + ((z1 - z0) * i) / n, z0 + ((z1 - z0) * (i + 1)) / n];
        p.poe((x0 + x1) / 2, (a + b) / 2, 0, () => {
          m.mat('granito', 0, { gira: true });
          m.bloco([x1 - x0, 0.03, a - b + 0.03], [0, y - 0.03, 0.015], cor, { faces: 'fcb', tapa: false });
          m.mat('azulejo');
          m.bloco([x1 - x0, h / n - 0.03, 0.02], [0, y - h / n, (a - b) / 2 - 0.01], espelho, { faces: 'f', tapa: false });
        });
      }
      p.poe((x0 + x1) / 2, (z1 + z2) / 2, 0, () => {
        m.mat('granito', 0, { gira: true });
        m.bloco([x1 - x0, 0.2, z1 - z2], [0, h - 0.2, 0], cor, { faces: 'fcb' });
      });
      m.mat('madeira', 0, { gira: true });
      const [a, b] = [p.em(x0 + 0.06, 0.95, z0), p.em(x0 + 0.06, h + 0.95, z1)];
      m.em(0, 0, 0, 0, () => m.cano([[a.x, a.y, a.z], [b.x, b.y, b.z]], 0.025, '#6f4526', 6));
      const q = (x: number, y: number, z: number) => p.em(x, y, z).toArray();
      p.ctx.b.physics.addRampa(new Float32Array([x0, x1].flatMap((x) => [...q(x, 0, z0 + 0.12), ...q(x, h, z1), ...q(x, 0, z1), ...q(x, h - 0.25, z1)])));
      const c = p.em((x0 + x1) / 2, h - 0.2, (z1 + z2) / 2);
      p.ctx.b.physics.addStaticBox([x1 - x0, 0.4, z1 - z2], [c.x, c.y, c.z]);
    });
  }
  /** Lâmpada do cômodo com o interruptor na parede: de noite já está acesa. */
  luz(id: I, lado: Lado, ao: number, y = 1.3): void {
    const { p } = this;
    const a = this.predio.o.alas[id];
    const [x0, z0, x1, z1] = a.r;
    const { sala } = this.predio.partes[id];
    const n = a.luzes[0] * a.luzes[1];
    const h = p.ctx.clock.hour;
    const semJanela = !this.predio.o.janelas.some((j) => j[0] === id) && a.teto;
    this.em(id, () => {
      const meio = p.em((x0 + x1) / 2, a.H - 0.1, (z0 + z1) / 2);
      const l = {
        on: false,
        set: (on: boolean): void => {
          if (on && p.ctx.meter && !p.ctx.meter.powered(meio)) on = false;
          l.on = on;
          sala.luz.acesa.value = on ? 1 : 0;
        },
      };
      p.ctx.meter?.add(40 * n, meio, () => l.on, () => l.set(false));
      l.set(!!semJanela || !this.minha || h >= 17.5 || h < 6);
      this.e[id] = l;
      const [x, z] = lado === 'norte' ? [ao, z0 + 0.01] : lado === 'sul' ? [ao, z1 - 0.01] : lado === 'oeste' ? [x0 + 0.01, ao] : [x1 - 0.01, ao];
      lightSwitch(p.ctx, p.em(x, y, z), OLHA[lado], l as unknown as RoomLight, a.nome.toLowerCase());
    });
  }

  // ------------------------------------------------------------------ o que se compra

  quadro(q: 'quadro1' | 'quadro2' | 'quadro3', x: number, z: number, lado: Lado, y = 1.7): void {
    const [, id] = QUADROS_A_VENDA[this.tem(q)];
    if (id < 0) return;
    const { p, m } = this;
    const [w, h] = id === QUADRO.jangada ? [0.95, 0.72] : id === QUADRO.relogio ? [0.34, 0.34] : id === QUADRO.espelho ? [0.55, 0.8] : [0.62, 0.72];
    p.poe(x, z, OLHA[lado], () => quadro(m, id, w, h), y);
  }
  /** Sofá encostado na parede e a TV do outro lado. */
  sala(sx: number, sz: number, lado: Lado, tx: number, tz: number, tlado: Lado, w = 2.0): void {
    const { p, m } = this;
    const n = this.tem('sofa');
    const ry = OLHA[lado];
    p.movel(sx, sz, ry, [w, 0.42, 0.85], () => sofa(m, w, 0.85, SOFAS[n], n === 0));
    const tv = this.tv(tx, tz, tlado);
    const daqui = () => tv?.actions().map((a) => ({ label: a.label.replace('a TV', 'a TV (controle)'), run: a.run })) ?? [];
    const assentos: THREE.Vector3[] = [];
    for (const s of [-1, 1]) {
      const [c, q] = [Math.cos(ry), Math.sin(ry)];
      const pos = p.em(sx + s * w * 0.21 * c + 0.16 * q, 0.5, sz - s * w * 0.21 * q + 0.16 * c);
      seat(p.ctx, 'Sofá', pos, ry, daqui);
      assentos.push(pos);
    }
    // sofá bom descansa quem senta
    if (!n) return;
    let antes = p.ctx.clock.minutes;
    p.cena.cada.push(() => {
      const horas = Math.max(0, p.ctx.clock.minutes - antes) / 60;
      antes = p.ctx.clock.minutes;
      if (horas < 3 && assentos.includes(p.ctx.player.anchor?.pos as THREE.Vector3)) p.ctx.needs?.add('energia', horas * (n > 1 ? 16 : 8));
    });
  }
  /** Sofá de dois lugares, sem TV na frente (o do canto da conversa). */
  sofaDeCanto(x: number, z: number, lado: Lado): void {
    const { p, m } = this;
    const n = this.tem('sofa');
    const ry = OLHA[lado];
    p.movel(x, z, ry, [1.5, 0.42, 0.85], () => sofa(m, 1.5, 0.85, SOFAS[n], n === 0));
    seat(p.ctx, 'Sofá', p.em(x + 0.16 * Math.sin(ry), 0.5, z + 0.16 * Math.cos(ry)), ry);
  }
  /** Cama de solteiro do quarto de hóspedes. */
  camaDeVisita(x: number, z: number, lado: Lado): void {
    const { p, m } = this;
    p.movel(x, z, OLHA[lado], [0.95, 0.35, 1.95], () => cama(m, 0.95, 1.95, '#8f5c34', PANO.retalho));
  }
  private tv(x: number, z: number, lado: Lado): TubeTV | null {
    const n = this.tem('tv');
    const { p, m } = this;
    const ry = OLHA[lado];
    if (n === 2) {
      p.solido(1.6, 1.3, 0.6, x, z, ry);
      return new TubeTV(p.ctx, p.em(x, 0, z), ry, true);
    }
    p.movel(x, z, ry, [1.4, 0.55, 0.45], () => rackDeTv(m, 1.4, 0.45, 0.55, '#a8703f'));
    return n ? new TubeTV(p.ctx, p.em(x, 0.55, z), ry) : null;
  }
  som(x: number, z: number, lado: Lado): void {
    const n = this.tem('som');
    const { p, m } = this;
    const ry = OLHA[lado];
    if (n === 2) {
      p.solido(1.15, 1.05, 0.36, x, z, ry);
      radio(p.ctx, p.em(x, 0, z), ry, true);
      return;
    }
    p.movel(x, z, ry, [1.0, 0.62, 0.42], () => {
      mesinha(m, 1.0, 0.42, 0.62, '#9a6438');
      if (n) return;
      m.em(0.2, 0.62, 0, 0, () => planta(m, 0.4));
      m.mat('panos', PANO.croche);
      m.quad([-0.4, 0.624, 0.15], [0.4, 0.624, 0.15], [0.4, 0.624, -0.15], [-0.4, 0.624, -0.15], '#ffffff');
    });
    if (n) radio(p.ctx, p.em(x, 0.624, z), ry);
  }
  /** Cama com a cabeceira na parede `lado`; `sai`: por que lado se levanta (ao longo da parede). */
  cama(x: number, z: number, lado: Lado, sai: 1 | -1): void {
    const { p, m } = this;
    const c = CAMAS[this.tem('cama')];
    const ry = OLHA[lado];
    p.movel(x, z, ry, [c.w, 0.35, 2.0], () => cama(m, c.w, 2.0, c.cor, c.colcha));
    const fora = c.w / 2 + 0.5;
    const [dx, dz] = lado === 'norte' || lado === 'sul' ? [sai * fora, 0] : [0, sai * fora];
    bedLike(p.ctx, 'Cama', p.em(x, 0.52, z), ry, p.em(x + dx, 0, z + dz), undefined, undefined, () => {
      if (!c.energia) return '';
      p.ctx.needs?.add('energia', c.energia);
      p.ctx.needs?.add('diversao', c.diversao);
      return c.fala;
    });
    p.poe(x + dx, z + dz, ry, () => tapete(m, 0.6, 1.0, PANO.croche));
  }
  criado(x: number, z: number, lado: Lado): void {
    const { p, m } = this;
    p.movel(x, z, OLHA[lado], [0.44, 0.52, 0.4], () => {
      mesinha(m, 0.44, 0.4, 0.52, '#8f5c34');
      abajur(m, 0.52, '#f2d9a8');
    });
    vela(p.ctx, 'quarto', p.em(x, 0.52, z + 0.1), p.em(x, 0.8, z).add(v(Math.sin(OLHA[lado]) * 0.4, 0, Math.cos(OLHA[lado]) * 0.4)));
  }
  armario(x: number, z: number, lado: Lado): void {
    const { p } = this;
    const ry = OLHA[lado];
    const pos = p.em(x, 0, z);
    wardrobe(p.ctx, pos, ry, ROUPAS, (o) => OUTFITS.includes(o) || armario.tem(o.name) || (o === MEU_JEITO && meu.montou), () =>
      (p.ctx as unknown as LojaCtx).visual.loja({ titulo: 'SEU GUARDA-ROUPA', dono: '', raiz: p.raiz, chao: pos.y, pos: pos.clone().add(v(Math.sin(ry) * 1.1, 0, Math.cos(ry) * 1.1)), yaw: ry }, undefined, true));
  }

  // ------------------------------------------------------------------ cozinha e banheiro

  /** Geladeira, pia e fogão lado a lado na parede do fundo, a partir de x (uns 2,7 m). */
  cozinha(x: number, z: number, corDoArmario: Cor = '#f0e4c8'): void {
    const { p, m } = this;
    fridge(p.ctx, p.em(x + 0.38, 0, z + 0.4), 0, GELADEIRAS[this.tem('geladeira')]);
    p.movel(x + 1.42, z + 0.3, 0, [1.3, 0.92, 0.6], () => {
      balcao(m, 1.3, 0.58, 0.92, ['compensado', '#e6d6b4'], ['granito', '#a49c90']);
      for (let i = 0; i < 3; i++) {
        m.mat('compensado');
        m.bloco([0.4, 0.66, 0.016], [-0.43 + i * 0.43, 0.14, 0.298], corDoArmario, { faces: 'fdecb', tapa: false });
      }
      m.em(0.1, 0.922, 0.09, 0, () => cuba(m, 0.44, 0.31, false));
      m.em(-0.42, 0.922, 0, 0, () => escorredor(m));
      m.mat('liso', 0, { brilho: 0.4 });
      m.torno([[0.032, 0], [0.034, 0.12], [0.014, 0.16], [0.014, 0.19]], [0.45, 0.922, -0.12], '#8fd06a', 8);
    });
    const pia = p.em(x + 1.52, 0, z + 0.4);
    faucet(p.ctx, v(pia.x, pia.y + 1.08, pia.z), 0, 'Pia da cozinha', pia.y + 0.922, 0.2);
    cooking(p.ctx, stove(p.ctx, p.em(x + 2.42, 0, z + 0.33), 0));
    p.poe(x + 1.42, z, 0, () => {
      // panelas penduradas e o pano de prato
      m.mat('madeira', 0, { gira: true });
      m.bloco([1.2, 0.03, 0.22], [0, 1.72, 0.12], '#8a5a34', { faces: 'fdecb' });
      m.mat('inox');
      for (let i = 0; i < 4; i++) m.torno([[0.07 + i * 0.008, 0], [0.09 + i * 0.008, 0.09]], [-0.42 + i * 0.27, 1.75, 0.12], '#d5dade', 10);
    });
  }
  botijao(x: number, z: number): void {
    const { p, m } = this;
    p.poe(x, z, 0, () => botijao(m, '#3a66b8'));
    p.coluna(0.18, 0.5, x, z);
  }
  filtro(x: number, z: number, lado: Lado): void {
    const { p, m } = this;
    p.movel(x, z, OLHA[lado], [0.44, 0.5, 0.44], () => mesaMadeira(m, 0.44, 0.44, 0.5, '#a56f3f'));
    clayFilter(p.ctx, p.em(x, 0.5, z), OLHA[lado]);
  }
  mesa(x: number, z: number, w: number, cadeiras: Lado[]): void {
    const { p, m } = this;
    p.movel(x, z, 0, [w, 0.78, 0.75], () => {
      mesaMadeira(m, w, 0.75, 0.775, '#8a5a34', PANO.frutas);
      m.em(-w * 0.2, 0.78, -0.12, 0.5, () => garrafaTermica(m, '#c8372d'));
      m.em(w * 0.18, 0.78, -0.12, 0, () => fruteira(m));
      copo(m, w * 0.2, 0.78, 0.2, '#efe6d0');
      prato(m, -w * 0.18, 0.782, 0.2, [COMIDA.pao]);
    });
    for (const l of cadeiras) {
      const ry = OLHA[l];
      const d = l === 'norte' || l === 'sul' ? 0.72 : w / 2 + 0.35;
      const [cx, cz] = [x - Math.sin(ry) * d, z - Math.cos(ry) * d];
      p.poe(cx, cz, ry, () => cadeiraMadeira(m, '#a56f3f'));
      seat(p.ctx, 'Cadeira', p.em(cx, 0.48, cz), ry, () => (p.ctx.openBag ? [{ label: 'Comer da sacola', run: () => p.ctx.openBag!() }] : []), 'Sentar', -0.65);
    }
    vela(p.ctx, 'cozinha', p.em(x, 0.785, z), p.em(x + w * 0.3, 0.9, z));
  }
  /** Banheiro completo: box no canto do fundo à esquerda, lavatório e vaso no fundo, tanque com varal na direita. Uns 2,8 × 3,4 m. */
  banheiro(id: I, soBanho = false): void {
    const { p } = this;
    const [x0, z0, x1, z1] = this.predio.o.alas[id].r;
    this.em(id, () => {
      const { m } = p;
      const h = p.em(x0 + 0.2, 2.15, z0 + 0.65);
      shower(p.ctx, h, p.em(0, 0, 0).y, this.roupas);
      p.poe(x0 + 0.65, z0 + 0.65, 0, () => {
        m.mat('ceramica');
        m.bloco([1.3, 0.025, 1.3], [0, 0, 0], '#dfeaf0', { faces: 'fdc', tapa: false });
        m.mat('granito');
        m.bloco([1.32, 0.07, 0.06], [0, 0, 0.68], '#d8d8d6', { faces: 'ftdc', tapa: false });
        m.bloco([0.06, 0.07, 1.42], [0.66, 0, 0], '#d8d8d6', { faces: 'fdec', tapa: false });
        m.mat('inox');
        m.disco(0.05, [-0.1, 0.028, 0.1], '#8f9598', 10);
        m.mat('liso', 0, { brilho: 0.5 });
        m.torno([[0.028, 0], [0.03, 0.13], [0.012, 0.16], [0.012, 0.18]], [0.06, 1.0, -0.6], '#3f9a5a', 8);
      });
      const c = p.em(0, 1.98, z0 + 1.36);
      m.em(0, c.y, c.z, 0, () => cortinaDeBoxe(m, p.origem.x + x0 + 0.02, p.origem.x + x0 + 0.5, p.origem.x + x0 + 1.3, 0, 1.78, PANO.azul));
      // vaso e lavatório no fundo
      const vx = x1 - 0.42;
      p.movel(vx, z0 + 0.42, 0, [0.4, 0.4, 0.5], () => vasoSanitario(m));
      const flush = (): Action[] => [{ label: 'Dar descarga', run: () => { p.ctx.audio.oneShot('flush', p.em(vx, 0.7, z0 + 0.2)); p.ctx.hud.toast('Fluuush!'); } }];
      seat(p.ctx, 'Vaso sanitário', p.em(vx, 0.46, z0 + 0.46), 0, flush);
      const lx = x1 - 1.08;
      p.movel(lx, z0 + 0.22, 0, [0.5, 0.9, 0.4], () => lavatorio(m));
      const bica = p.em(lx, 1.0, z0 + 0.2);
      faucet(p.ctx, bica, 0, 'Pia do banheiro', bica.y - 0.138, 0.12);
      p.poe(lx, z0 + 0.005, 0, () => quadro(m, QUADRO.espelho, 0.5, 0.66), 1.68);
      p.poe(x1 - 0.005, z0 + 0.95, -PI / 2, () => toalhaNoVarao(m, 0.5, 0.7, PANO.banho), 1.4);
      if (!soBanho) {
        tanque(p.ctx, this.roupas, p.em(x1 - 0.27, 0, z1 - 1.35), -PI / 2);
        this.cesto(x0 + 0.32, z0 + 1.85);
      }
      p.poe(x0 + 1.5, z0 + 1.75, 0, () => tapete(m, 0.75, 0.5, PANO.retalho));
      if (!soBanho) vela(p.ctx, 'banheiro', p.em(lx + 0.17, 0.9, z0 + 0.12), p.em(lx, 1.1, z0 + 0.7));
    });
  }
  cesto(x: number, z: number): void {
    const { p, m } = this;
    p.poe(x, z, 0.5, () => {
      m.mat('palha');
      m.torno([[0.19, 0], [0.24, 0.3], [0.25, 0.5], [0.262, 0.52], [0.24, 0.5]], [0, 0, 0], '#c99a5a', 14);
      m.mat('panos', PANO.listra, { brilho: 0 });
      m.fofo([0.42, 0.2, 0.42], [0, 0.4, 0], '#ffffff', { m: 4, quina: 2.4, tapa: false });
    });
    p.coluna(0.24, 0.52, x, z);
    p.ponto('Cesto de roupa', x, 0.7, z, 1.0, () => this.roupas.noCesto());
  }

  // ------------------------------------------------------------------ miudezas

  cortina(id: I, lado: Lado, ao: number, w: number, y: number, h: number, pano: number): void {
    const { p } = this;
    const [x0, z0, x1, z1] = this.predio.o.alas[id].r;
    const [x, z] = lado === 'norte' ? [ao, z0] : lado === 'sul' ? [ao, z1] : lado === 'oeste' ? [x0, ao] : [x1, ao];
    p.poe(x, z, OLHA[lado], () => cortina(p.m, w, h, pano, 0.62), y);
  }
  vaso(x: number, z: number, h = 0.9): void {
    const { p, m } = this;
    p.poe(x, z, x, () => planta(m, h));
    p.coluna(0.16, 0.5, x, z);
  }
  tapete(x: number, z: number, w: number, d: number, pano: number = PANO.tapete): void {
    this.p.poe(x, z, 0, () => tapete(this.m, w, d, pano));
  }
  balanco(x: number, z: number, ry: number, fio: Cor): void {
    const { p, m } = this;
    p.poe(x, z, ry, () => cadeiraDeBalanco(m, fio));
    seat(p.ctx, 'Cadeira de balanço', p.em(x, 0.46, z), ry, () => [], 'Sentar', 0.7);
  }
  miudos(x: number, z: number): void {
    const { p, m } = this;
    p.poe(x, z, 0, () => lixeira(m, '#2c63b8', 0.15, 0.36));
    p.poe(x + 0.35, z, 0, () => vassoura(m, '#c8372d', '#d9b45a'));
  }
  chinelo(x: number, z: number, ry: number): void {
    this.p.poe(x, z, ry, () => sandalias(this.m, '#d8a21b'));
  }
  /** Rede de dormir entre dois ganchos em x. */
  rede(xa: number, xb: number, z: number, pano: number = PANO.listra, postes = false): void {
    const { p, m } = this;
    const [alto, baixo] = [1.75, 0.62];
    const c = p.em((xa + xb) / 2, alto, z);
    const o = p.sala.movel([c.x, c.y, c.z], (t) => rede(t, xb - xa, alto - baixo, pano));
    p.alvo.add(o);
    for (const [x, ry] of [[xa, PI / 2], [xb, -PI / 2]] as const) {
      if (postes) {
        p.poe(x, z, 0, () => { m.mat('madeira'); m.bloco([0.14, 2.6, 0.14], [ry > 0 ? -0.08 : 0.08, 0, 0], '#6f4526'); });
        p.coluna(0.09, 2.4, x + (ry > 0 ? -0.08 : 0.08), z);
      } else p.poe(x, z, ry, () => armador(m), alto);
    }
    let t = 0;
    let deitado = false;
    let ang = 0;
    p.cena.cada.push((dt) => {
      t += dt;
      ang = Math.sin(t * 1.4) * (deitado ? 0.14 : 0.025);
      o.rotation.x = ang;
    });
    const fundo = alto - baixo - 0.05;
    bedLike(p.ctx, 'Rede', p.em((xa + xb) / 2, baixo, z), PI / 2, p.em((xa + xb) / 2, 0, z + 0.9), () => v(0, fundo * (1 - Math.cos(ang)), -fundo * Math.sin(ang)), (l) => (deitado = l));
  }
  /** Perto da porta: o chaveiro (morar, arrumar, salvar) e o papel das contas. */
  entrada(x: number, z: number, lado: Lado, salas: [string, string][], chao: [number, number], prego: [number, number], papel: Papel): void {
    const { p, m, minha } = this;
    p.poe(x, z, OLHA[lado], () => {
      m.mat('madeira', 0, { gira: true });
      m.bloco([0.34, 0.16, 0.025], [0, 1.42, 0.013], '#8a5a34', { faces: 'fdecb', tapa: false });
      m.mat('inox');
      for (let i = 0; i < 4; i++) {
        m.cano([[-0.12 + i * 0.08, 1.46, 0.025], [-0.12 + i * 0.08, 1.45, 0.05]], 0.004, '#c9ced2', 4);
        if (i < 3) m.bloco([0.022, 0.07, 0.006], [-0.12 + i * 0.08, 1.375, 0.046], ['#c9a646', '#d5d8da', '#b08a3a'][i], { tapa: false });
      }
    });
    if (!minha) return;
    p.ponto('Chaveiro', x + Math.sin(OLHA[lado]) * 0.2, 1.4, z + Math.cos(OLHA[lado]) * 0.2, 1.25, () => [{ label: 'Cuidar da casa', run: () => this.im.cuida(this.id, salas) }]);
    contasDePapel(p.ctx, { contas: minha.contas }, papel, p.em(chao[0], 0, chao[1]), p.em(prego[0], 1.62, prego[1] + 0.006));
  }
}
