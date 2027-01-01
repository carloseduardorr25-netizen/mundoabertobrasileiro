import { vibra } from '../core/Vibra';
import * as THREE from 'three';
import { BATIVEIS, fundura, junta, MARCAS, marcaEm, type Batida } from './oficina/amassado';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PropCtx } from '../interaction/props';
import type { Input } from '../core/Input';
import { FESTA_BPM, type EngineSound, type LoopSound, type SomDeSirene } from '../core/Audio';
import { GRUPO_FINO, Physics } from '../core/Physics';
import type { Action, Interactable } from '../interaction/Interaction';
import type { Player, PoseAnchor } from '../player/Player';
import type { Apoio } from '../player/CharacterModel';
import { alturaVista, groundHeight, terrainAt, versaoDoChao, type TerrainInfo } from '../world/Terrain';
import { LUZ } from '../world/city/luz';
import type { LuzesDosVeiculos } from './luzes';
import { MODELOS, twoWheels, type Modelo, type Spec, type VehicleKind } from './catalogo';
import { Cena, LUGAR, abreDeLado, abreTampa, entraNoBarco, entraNoCarro, entraNoOnibus, lugarDaPorta, lugarDoOnibus, montaNaBicicleta, montaNaMoto, montaNoJet, montaPorCima, sobeNaCabine, type Palco, type Roteiro } from './embarque';
import { Feito, type NomeFeito } from './oficina';
import { FECHADO, type Abre, type Estado, type Portas } from './oficina/ficha';
import { TANQUES, type Tanque } from './oficina/tanque';
import { Empurrao } from './Empurrao';
import { ocupado } from '../world/comercio/util';
import { Reboque } from './Reboque';
import { chaoDoPneu, molejo, plano, rodado, type Rodado } from './rodas';
import { lista, num, type Dados } from '../core/Salvo';

/**
 * Veículos que o jogador usa, da bicicleta à carreta. Arcade, no estilo dos GTA
 * antigos: corpo cinemático com o controlador de personagem do Rapier
 * (sobe meio-fio baixo, bate em parede, não capota), direção tipo
 * "bicicleta" (modelo de Ackermann simplificado) e derrapagem na areia.
 *
 * Eixos locais do veículo: +z = frente, +x = esquerda (lado do motorista).
 */

const GRAVITY = -18;
/** Um veículo já entrou isto no outro (m): ele não segura mais, senão os dois ficavam presos para sempre. */
const DENTRO = 0.35;
export const RAY_DOWN = { x: 1e-3, y: -1, z: 7e-4 };
export const RAY_DOWN_Y = 1 / Math.hypot(RAY_DOWN.x, RAY_DOWN.y, RAY_DOWN.z);
export const KMH = 3.6;
/** Abaixo desta parte do tanque o marcador fica na reserva. */
export const RESERVA = 0.12;
/** Motor gasto: a partir daqui ele puxa menos, e daqui solta fumaça e falha (em 1, para). */
export const FRACO = 0.4;
export const FUMACA = 0.65;
/**
 * Quem dá grau: ponto de equilíbrio e de queda (rad), eixo de trás (altura e z), quanto o corpo sobe e
 * recua, e o tronco e a cabeça lá em cima.
 */
const GRAU: Partial<Record<string, { ponto: number; cai: number; eixo: [number, number]; corpo: [number, number]; tronco: number; cabeca: number }>> = {
  bicicleta: { ponto: 0.8, cai: 1.2, eixo: [0.335, -0.515], corpo: [0.1, -0.16], tronco: 0.42, cabeca: 0.3 },
  titania150: { ponto: 0.9, cai: 1.3, eixo: [0.308, -0.655], corpo: [0.02, -0.1], tronco: 0.38, cabeca: 0.3 },
};
/** Já explicou o equilíbrio nesta vez que abriu o jogo. */
let avisouDoGrau = false;

/** O máximo que se empurra um carro ou uma moto (m/s). */
const EMPURRANDO = 1.7;

// ------------------------------------------------------------------ veículo

export interface VehicleOpts {
  /** Nome curto e fixo, para o jogo salvo saber qual é. */
  id: string;
  modelo: NomeFeito;
  /** Nome que aparece para o jogador. */
  name: string;
  color: string;
  pos: THREE.Vector3;
  heading: number;
}

export class Vehicle {
  readonly id: string;
  readonly modelo: Modelo;
  readonly modeloId: NomeFeito;
  readonly kind: VehicleKind;
  readonly name: string;
  readonly spec: Spec;
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  protected controller: RAPIER.KinematicCharacterController;
  readonly group = new THREE.Group();
  /** Está na garagem de uma casa: não existe na rua (ver imoveis/Garagens.ts). */
  guardado = false;
  readonly feito: Feito;
  /** Onde os pneus encostam (null na água e no ar). */
  readonly rodado: Rodado | null;
  /** Versão do chão desenhado em que ele foi assentado (parado, ele só se ajeita de novo quando ela muda). */
  private chaoVisto = -1;
  protected engine: EngineSound | null = null;
  /** Direção (rad): frente = (sen, cos). */
  heading: number;
  /** Velocidade ao longo da frente (m/s; negativo = ré). */
  speed = 0;
  /** Tem dono (barco de aluguel): o que dá para fazer com ele enquanto não é do jogador; null se já pode usar. */
  tranca: (() => Action[] | null) | null = null;
  /** Trazido pelo modo desenvolvedor ou por um teste: não vai para o jogo salvo. */
  avulso = false;
  /** Alguém do jogo está dirigindo: o volante, o acelerador e o freio de mão deste passo. */
  piloto: { x: number; y: number; hand: boolean } | null = null;
  protected vel = new THREE.Vector3();
  protected vy = 0;
  protected steer = 0;
  /** Inclinação na ladeira (rad, positivo = frente mais alta). */
  protected pitch = 0;
  /** Inclinação de lado (rad, positivo = lado esquerdo mais alto); quem tem duas rodas se equilibra. */
  protected roll = 0;
  protected grounded = true;
  /** Dando grau: quanto a frente está levantada (rad), a rapidez disso e, nas cenas, o ângulo a manter. */
  grau = 0;
  grauFixo: number | null = null;
  private vGrau = 0;
  /** Assento de quem está montado: no grau o corpo vai para trás (e, na bicicleta, fica em pé no pedal). */
  private assento = new THREE.Vector3();
  /** Caiu do grau: segundos que ainda fica no chão e quanto o veículo está deitado. */
  private caido = 0;
  private deitado = 0;
  private quemCaiu: PoseAnchor | null = null;
  protected pedal = 0;
  /** Quanto as rodas já rodaram (rad). */
  protected roda = 0;
  protected shakeT = 0;
  protected bumpCool = 0;
  braking = false;
  driven = false;
  terrain: TerrainInfo;
  readonly item: Interactable;
  protected itensDasTampas: { it: Interactable; x: number; z: number }[] = [];
  /** Giroflex e sirene (viatura, ambulância e bombeiros). */
  protected somDaSirene: SomDeSirene | null = null;
  sirene = false;
  /** Música e luzinhas da carreta (continuam ligadas para quem desce). */
  protected somDaFesta: LoopSound | null = null;
  festa = false;
  readonly reboque: Reboque | null = null;
  /** Quanto a câmera já foi para o meio do veículo (nos compridos). */
  protected mirada = 0;
  protected seatWorld = new THREE.Vector3();
  protected anchor: PoseAnchor | null = null;
  /** Cena em andamento: entrando, saindo ou mexendo numa tampa. */
  protected cena: Cena | null = null;
  protected acabou: (() => void) | null = null;
  /** Metros do meio do carro até o ponto de entrar. */
  protected meioDaPorta = 0;
  /** Porta que a cena está mexendo. */
  protected ladoDaPorta: 'portaE' | 'portaD' = 'portaE';
  /** Tampas e portas de trás: quanto cada uma está aberta agora e para onde vai. */
  readonly tampas: Record<Abre['qual'], { abre: number; alvo: number }> = { capo: { abre: 0, alvo: 0 }, tampa: { abre: 0, alvo: 0 }, atrasE: { abre: 0, alvo: 0 }, atrasD: { abre: 0, alvo: 0 } };
  protected daCena: Abre['qual'] | null = null;
  /** Cor da lataria (muda na oficina de pintura) e a que ele tinha no começo do jogo. */
  cor: string;
  readonly corDeFabrica: string;
  /** Quanto o motor já gastou (0 novo, 1 parou) e quanto a lataria está arranhada e amassada (0 a 1). */
  dano = 0;
  risco = 0;
  /** Durante o conserto: o que se vê, no lugar do que já vale. */
  visto: { dano: number; risco: number; batidas?: Batida[]; funda?: number } | null = null;
  /** Onde a lataria afundou (a lista troca a cada batida). */
  batidas: Batida[] = [];
  /** O que segurou o último passo: o colisor e para onde ele empurra. */
  private tocado: { c: RAPIER.Collider; x: number; z: number } | null = null;
  /** Mecânico testando o motor. */
  testando = false;
  /** Tanque de gasolina (quem não gasta não tem) e quantos litros há nele. */
  readonly tanque: Tanque | null;
  litros = 0;
  /** Uma ação a mais, conforme o lugar: abastecer no posto, pedir ajuda sem gasolina. */
  extra: ((v: Vehicle) => Action | null) | null = null;
  /** Parado no posto, no meio do abastecimento: não obedece. */
  preso = false;
  protected empurrao: Empurrao | null = null;
  /** Correndo no racha: quanto o motor puxa e chega a mais (1 = o normal). Enquanto isso não dá para descer. */
  racha: { forca: number; topo: number } | null = null;
  /** O ronco pedido de fora (0 a 1), esperando a largada. */
  ronco: number | null = null;
  /** Avisado quando o jogador entra ou sai. */
  onDrive: ((v: Vehicle, driving: boolean) => void) | null = null;

  constructor(
    protected ctx: PropCtx,
    o: VehicleOpts,
  ) {
    this.id = o.id;
    this.modelo = MODELOS[o.modelo];
    this.modeloId = o.modelo;
    this.cor = this.corDeFabrica = o.color;
    this.tanque = TANQUES[o.modelo] ?? null;
    const { kind } = this.modelo;
    this.kind = kind;
    this.name = o.name;
    this.spec = this.modelo.spec;
    this.heading = o.heading;
    const { physics } = ctx.b;
    const R = physics.R;
    const [hx, hy, hz] = this.spec.half;
    this.body = physics.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(o.pos.x, o.pos.y, o.pos.z).setRotation(this.quat()),
    );
    BATIVEIS.set(this.body.handle, this);
    // a origem do corpo fica no chão; o colisor flutua um palmo acima (folga):
    // a altura vem dos raios até o chão e o controlador só cuida do
    // movimento na horizontal (paredes, postes, outros carros). Degrau menor
    // que a folga (meio-fio, lombada) passa por baixo; calçada alta barra.
    const clear = this.spec.step;
    const chy = hy - clear / 2;
    const round = Math.min(0.1, hx * 0.5);
    this.collider = physics.world.createCollider(
      R.ColliderDesc.roundCuboid(hx - round, chy - round, hz - round, round).setTranslation(0, clear + chy, this.spec.centro ?? 0).setCollisionGroups(GRUPO_FINO),
      this.body,
    );
    this.controller = physics.world.createCharacterController(0.02);
    this.controller.setMaxSlopeClimbAngle((40 * Math.PI) / 180);
    this.controller.setSlideEnabled(true);

    this.feito = new Feito(this.group, o.modelo, o.color);
    this.rodado = rodado(o.modelo);
    const { portas, reboque, festa } = this.feito.ficha;
    if (portas) this.meioDaPorta = portas.corredor ? portas.corredor[0][2] : portas.tras + 0.285;
    if (reboque) {
      this.reboque = new Reboque(physics, reboque);
      this.place(o.pos, o.heading);
    }
    if (festa) this.somDaFesta = ctx.audio.loop('festa', new THREE.Vector3(), 0.75, 75);
    if (this.modelo.motor) this.engine = ctx.audio.engine(...this.modelo.motor);
    if (this.feito.ficha.sirene) this.somDaSirene = ctx.audio.sirene();
    // (na bicicleta a motor os pés descansam nos pedais parados)
    if (!this.pedala) this.pedal = Math.PI / 2;
    this.group.userData.veiculo = true;
    ctx.b.scene.add(this.group);
    this.terrain = terrainAt(o.pos.x, o.pos.z);

    const [verb, sai] = this.modelo.fala ?? (kind === 'car' ? ['Entrar no carro', 'Sair do carro'] : kind === 'moto' ? ['Subir na moto', 'Descer da moto'] : ['Montar na bicicleta', 'Descer da bicicleta']);
    this.item = ctx.ix.add({
      name: o.name,
      pos: new THREE.Vector3(),
      radius: twoWheels(kind) ? 1.3 : 1.6,
      actions: () => {
        if (this.cena || this.guardado) return [];
        if (this.driven) return this.acoesDirigindo(sai);
        if (ctx.player.anchor) return [];
        const preso = this.tranca?.();
        if (preso) return preso;
        if (!this.parado() || this.preso) return [];
        const mais = this.extra?.(this);
        return [{ label: verb, run: () => this.entra() }, ...(mais ? [mais] : [])];
      },
    });
    // tampas no mesmo lugar (motor e porta-malas da Kombosa) dividem um aviso só
    const juntas: Abre[][] = [];
    for (const q of this.feito.ficha.abre ?? []) {
      const j = juntas.find(([w]) => Math.hypot(w.lugar[0] - q.lugar[0], w.lugar[1] - q.lugar[1]) < 0.7);
      if (j) j.push(q);
      else juntas.push([q]);
    }
    this.itensDasTampas = juntas.map((l) => ({
      x: l[0].lugar[0] * 0.82,
      z: l[0].lugar[1] - (l[0].lugar[0] ? 0 : Math.sign(l[0].lugar[1]) * 0.25),
      it: ctx.ix.add({
        name: l.map((q) => q.nome).join(' e '),
        pos: new THREE.Vector3(),
        radius: l[0].lugar[0] ? 0.95 : 1.25,
        actions: () => {
          if (this.driven || this.cena || this.guardado || ctx.player.anchor || Math.abs(this.speed) > 0.1) return [];
          return l.map((q) => {
            const abre = !this.tampas[q.qual].alvo;
            return { label: `${abre ? 'Abrir' : 'Fechar'} ${q.artigo}`, run: () => this.mexeTampa(q.qual, abre) };
          });
        },
      }),
    }));
  }

  /** Já no mundo: tudo no lugar. (Fora do construtor, porque barcos e helicóptero ainda completam o deles.) */
  pronto(): void {
    this.syncVisual(0);
  }

  /** Some da rua: fica no lugar da casa onde está guardado. */
  guarda(s: { x: number; z: number }): void {
    this.guardado = true;
    this.speed = 0;
    this.group.visible = false;
    this.body.setTranslation({ x: s.x, y: -200, z: s.z }, false);
    this.body.setEnabled(false);
  }
  /** Volta a existir (quem chama põe no lugar). */
  solta(): void {
    this.guardado = false;
    this.group.visible = true;
    this.body.setEnabled(true);
  }

  /** Deixa de existir (foi vendido, apreendido): sai da rua, do som e da lista do que se usa. */
  fim(): void {
    BATIVEIS.delete(this.body.handle);
    const { ix, b, audio } = this.ctx;
    for (const it of [this.item, ...this.itensDasTampas.map((q) => q.it)]) ix.tira(it);
    this.group.removeFromParent();
    this.feito.descarta();
    audio.cala(this.engine, this.somDaSirene);
    this.engine = this.somDaSirene = null;
    b.physics.world.removeCharacterController(this.controller);
    b.physics.world.removeRigidBody(this.body);
  }

  /** O que dá para fazer dirigindo (`sai` = palavras do botão de sair). */
  protected acoesDirigindo(sai: string): Action[] {
    if (this.preso) return [];
    if (this.racha) return [{ label: 'Buzinar', run: () => this.horn() }];
    const mais = this.extra?.(this);
    if (this.empurrao) return [{ label: 'Parar de empurrar', run: () => this.paraDeEmpurrar() }, ...(mais ? [mais] : [])];
    if (mais) return [{ label: sai, run: () => this.sai() }, mais];
    return [
      { label: sai, run: () => this.sai() },
      this.somDaSirene
        ? { label: this.sirene ? 'Desligar a sirene' : 'Ligar a sirene', run: () => (this.sirene = !this.sirene) }
        : this.somDaFesta
          ? { label: this.festa ? 'Desligar a festa' : 'Ligar a festa', run: () => (this.festa = !this.festa) }
          : { label: this.pedala || this.kind === 'bike' ? 'Tocar a campainha' : 'Buzinar', run: () => this.horn() },
    ];
  }

  /** Dá para subir nele agora? */
  protected parado(): boolean {
    return true;
  }

  /** Altura do veículo acima do chão (m): só o helicóptero sai dele. */
  get altura(): number {
    return 0;
  }

  /** O motor afoga em água funda? */
  get afoga(): boolean {
    return true;
  }

  /** A câmera deve ficar atrás dele agora? */
  get puxaCamera(): boolean {
    return this.speed > 0.5;
  }

  /** Anda na força da perna (cansa e fica mais lento com fome e sono)? A bicicleta a motor sem gasolina também. */
  get pedala(): boolean {
    return !this.modelo.motor || (this.kind === 'bike' && this.parou);
  }

  /** Acabou a gasolina? */
  get seco(): boolean {
    return !!this.tanque && this.litros <= 0;
  }
  /** Parte do tanque que está cheia (0 a 1). */
  get cheio(): number {
    return this.tanque ? this.litros / this.tanque.litros : 1;
  }
  /** O motor quebrou? (só conserta quem gasta gasolina: barco e bicicleta comum não estragam) */
  get quebrado(): boolean {
    return !!this.tanque && this.dano >= 1;
  }
  /** Não anda sozinho: sem gasolina ou quebrado. */
  get parou(): boolean {
    return this.seco || this.quebrado;
  }
  /** Quanto o motor gasto ainda puxa (1 = tudo). */
  get vigor(): number {
    return this.tanque ? 1 - 0.32 * THREE.MathUtils.clamp((this.dano - FRACO) / (1 - FRACO), 0, 1) : 1;
  }
  /** O motor está ligado? */
  get ligado(): boolean {
    return this.testando || !!this.piloto || this.ronco !== null || (this.driven && !this.cena && !this.empurrao && !this.preso && !this.parou);
  }

  /** Pinta a lataria. */
  pinta(cor: string): void {
    this.cor = cor;
    this.feito.pintura.tinta.value.set(cor);
  }

  /** Estraga o motor e a lataria, e avisa quando ele fica fraco, solta fumaça ou para. */
  estraga(motor: number, lataria = 0): void {
    this.risco = Math.min(1, this.risco + lataria);
    if (!this.tanque) return;
    const antes = this.dano;
    this.dano = Math.min(1, antes + motor);
    if (!this.driven) return;
    const passou = (q: number) => antes < q && this.dano >= q;
    const { hud } = this.ctx;
    if (passou(1)) hud.toast('O motor parou de vez! Encoste e veja o que fazer.', 7);
    else if (passou(FUMACA)) hud.toast('Está saindo fumaça do motor. Leve numa oficina antes que ele pare!', 7);
    else if (passou(FRACO)) hud.toast('O motor está ficando fraco. Uma oficina resolve (no mapa, em SERVIÇOS).', 6);
  }

  /** Bateu: acha em que parte da lataria foi e afunda ali (e no outro, se for um veículo). */
  private amassa(forca: number): void {
    vibra(Math.min(1, forca / 12), 90 + Math.min(160, forca * 14));
    if (forca > 9 && this.driven) this.ctx.radio?.conta('batida', this.position);
    const { tocado: t, spec } = this;
    if (!t) return;
    const l = Math.hypot(t.x, t.z);
    if (l < 0.3) return;
    const [nx, nz] = [t.x / l, t.z / l];
    const [hx, , hz] = spec.half;
    const centro = spec.centro ?? 0;
    const p = this.body.translation();
    const [f, e] = [this.forward(), this.left()];
    // o lado que bateu: pontos na beirada dele, do que está mais perto da outra coisa
    const [df, de] = [nx * f.x + nz * f.z, nx * e.x + nz * e.z];
    const ponta = Math.abs(df) > Math.abs(de) * 0.8;
    const [meio, outro] = ponta ? [hx, hz] : [hz, hx];
    const pts: { q: number; x: number; z: number; d: number }[] = [];
    for (let k = -5; k <= 5; k++) {
      const q = (k / 5) * meio * 0.96;
      const u = ponta ? centro - Math.sign(df) * outro : centro + q;
      const v = ponta ? q : -Math.sign(de) * outro;
      const [x, z] = [p.x + f.x * u + e.x * v, p.z + f.z * u + e.z * v];
      const perto = t.c.projectPoint({ x, y: p.y + 0.55, z }, true);
      if (perto) pts.push({ q, x, z, d: Math.hypot(perto.point.x - x, perto.point.z - z) });
    }
    if (!pts.length) return;
    const min = Math.min(...pts.map((q) => q.d));
    const bate = pts.filter((q) => q.d < min + 0.14);
    const larga = bate[bate.length - 1].q - bate[0].q;
    const [x, z] = [bate.reduce((s, q) => s + q.x, 0) / bate.length, bate.reduce((s, q) => s + q.z, 0) / bate.length];
    this.batidas = junta(this.batidas, marcaEm(p.x, p.z, this.heading, spec.half, centro, x, z, nx, nz, fundura(forca, hx), hx < 0.6 ? 0 : larga, spec.eixos ? 0.8 : 0.55));
    const b = t.c.parent();
    if (b) BATIVEIS.get(b.handle)?.bateu(x, z, -nx, -nz, forca, larga);
  }

  /** Quem bateu neste foi outro veículo do jogador. */
  bateu(x: number, z: number, nx: number, nz: number, forca: number, larga: number): void {
    const p = this.body.translation();
    this.batidas = junta(this.batidas, marcaEm(p.x, p.z, this.heading, this.spec.half, this.spec.centro ?? 0, x, z, nx, nz, fundura(forca, this.spec.half[0]), larga));
    this.risco = Math.min(1, this.risco + 0.05);
  }

  /** Pegou alguém: perde velocidade e fica uma marca rasa em `onde`. */
  tranco(sobra: number, fundo: number, onde: THREE.Vector3): void {
    this.speed *= sobra;
    this.vel.multiplyScalar(sobra);
    this.shakeT = Math.max(this.shakeT, 0.25);
    if (!fundo || this.kind !== 'car') return;
    const p = this.body.translation();
    const f = this.forward().multiplyScalar(-Math.sign(this.speed) || -1);
    this.batidas = junta(this.batidas, marcaEm(p.x, p.z, this.heading, this.spec.half, this.spec.centro ?? 0, onde.x, onde.z, f.x, f.z, fundo, 0, this.spec.eixos ? 1 : 0.7));
    this.risco = Math.min(1, this.risco + fundo * 0.4);
  }
  /** Quem está em duas rodas cai com a pancada. */
  derruba(): void {
    if (this.driven && !this.cena) this.caiDoGrau();
  }

  /** Gasta o que andou, e avisa quando entra na reserva e quando acaba. */
  private gasta(dt: number, acelera: number): void {
    const { tanque: t } = this;
    if (!t || !this.ligado) return;
    const antes = this.cheio;
    const andou = (Math.abs(this.speed) * dt) / 1000;
    // rodar gasta o motor devagar, e mais depressa no chão ruim
    this.estraga((andou / t.km) * (0.2 + this.terrain.shake * 0.12));
    this.litros = Math.max(0, this.litros - (andou * t.litros * (acelera > 0.05 ? 1.1 : 0.7)) / t.km - 0.00015 * dt);
    const { hud } = this.ctx;
    const nome = t.diesel ? 'O diesel' : 'A gasolina';
    if (this.seco) hud.toast(this.kind === 'bike' ? 'A gasolina acabou: agora é no pedal!' : `${nome} acabou! Encoste e veja o que fazer.`, 6);
    else if (antes > RESERVA && this.cheio <= RESERVA) hud.toast(`${nome} entrou na reserva. Procure um posto (no mapa, em SERVIÇOS).`, 6);
  }

  protected quat(): { x: number; y: number; z: number; w: number } {
    // primeiro o rumo (y), depois a ladeira no eixo x do veículo (frente para cima = x negativo) e, por
    // último, a inclinação de lado no eixo z
    const cy = Math.cos(this.heading / 2);
    const sy = Math.sin(this.heading / 2);
    const cx = Math.cos(-this.pitch / 2);
    const sx = Math.sin(-this.pitch / 2);
    const cz = Math.cos(this.roll / 2);
    const sz = Math.sin(this.roll / 2);
    const a = { x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx };
    return { x: a.x * cz + a.y * sz, y: a.y * cz - a.x * sz, z: a.z * cz + a.w * sz, w: a.w * cz - a.z * sz };
  }

  /** Centro do veículo no chão. */
  get position(): THREE.Vector3 {
    const p = this.body.translation();
    return new THREE.Vector3(p.x, p.y, p.z);
  }

  /** Onde ele estava antes do último passo da física: o desenho fica entre os dois (ver `Physics.entre`). */
  private antes = { p: new THREE.Vector3(NaN, 0, 0), rumo: 0 };
  marca(): void {
    this.antes.p.copy(this.body.translation());
    this.antes.rumo = this.heading;
  }
  /** Lugar e rumo dele neste quadro da tela. */
  get naTela(): THREE.Vector3 {
    const p = this.position;
    const d = this.antes.p.distanceToSquared(p);
    return d < 9 ? p.lerpVectors(this.antes.p, p, this.ctx.b.physics.entre) : p;
  }
  get rumoNaTela(): number {
    const d = Math.atan2(Math.sin(this.heading - this.antes.rumo), Math.cos(this.heading - this.antes.rumo));
    return Number.isNaN(this.antes.p.x) || Math.abs(d) > 0.5 ? this.heading : this.antes.rumo + d * this.ctx.b.physics.entre;
  }

  forward(): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  /** Lado do motorista (esquerda). */
  left(): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
  }

  kmh(): number {
    return Math.abs(this.speed) * KMH;
  }

  /** Põe o veículo parado num lugar (reboque, testes). */
  place(pos: THREE.Vector3, heading: number, dobra = 0): void {
    this.heading = heading;
    this.grau = this.vGrau = 0;
    this.steer = 0;
    // já inclinado como o chão do lugar (parado ele não faz a conta de novo)
    this.pitch = this.roll = 0;
    let g = this.groundAt(pos.x, pos.z, pos.y);
    for (let i = 0; g && i < 2; i++) {
      ({ pitch: this.pitch, roll: this.roll } = g);
      g = this.groundAt(pos.x, pos.z, pos.y);
    }
    // (uns centímetros fora do chão: encosta)
    if (g && g.y > pos.y - 0.12 && g.y < pos.y + 0.2) pos = pos.clone().setY(g.y);
    this.chaoVisto = versaoDoChao();
    this.speed = 0;
    this.vel.set(0, 0, 0);
    this.vy = 0;
    this.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    this.body.setNextKinematicTranslation({ x: pos.x, y: pos.y, z: pos.z });
    this.body.setRotation(this.quat(), true);
    this.body.setNextKinematicRotation(this.quat());
    this.marca();
    if (!this.reboque) return;
    this.reboque.rumo = heading + dobra;
    this.poeReboque(pos, 1, true);
  }

  /** O que mais vale guardar no jogo salvo (volta como o último número do `place`). */
  maisUm(): number[] {
    return this.reboque ? [this.reboque.dobra(this.heading)] : [];
  }

  /** Pino do reboque, na altura do chão, com o veículo em `p`. */
  protected pino(p: { x: number; y: number; z: number }): THREE.Vector3 {
    const { pino } = this.feito.ficha.reboque!;
    return new THREE.Vector3(p.x, p.y + Math.sin(this.pitch) * pino, p.z).addScaledVector(this.forward(), pino);
  }

  protected poeReboque(p: { x: number; y: number; z: number }, dt: number, jaChegou: boolean): void {
    const r = this.reboque!;
    const pino = this.pino(p);
    const [x, z] = r.rodas(pino);
    r.inclina(pino, this.chaoEm(x, pino.y + 1.4, z), dt);
    r.poe(pino, jaChegou);
  }

  /** Vale para bater? Ele mesmo, o reboque dele, quem dirige e o que não está ali de verdade não contam. */
  protected estranho = (c: RAPIER.Collider): boolean => c.handle !== this.collider.handle && c.handle !== this.reboque?.collider.handle && !(this.anchor && c.handle === this.ctx.player.collider.handle) && Physics.deVerdade(c);

  /**
   * Virado para `rumo` o veículo entra em alguma coisa? Nos compridos a traseira varre a calçada na curva:
   * ela passa por cima do meio-fio e dos degraus baixos (até 60 cm), que não seguram o giro.
   */
  protected bate(rumo: number): boolean {
    const { physics } = this.ctx.b;
    const [hx, hy, hz] = this.spec.half;
    const baixo = Math.max(this.spec.step, 0.6);
    const chy = hy - baixo / 2;
    const era = this.heading;
    this.heading = rumo;
    const q = this.quat();
    this.heading = era;
    const onde = new THREE.Vector3(0, baixo + chy, this.spec.centro ?? 0).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)).add(this.position);
    return !!physics.world.intersectionWithShape(onde, q, new physics.R.Cuboid(hx - 0.05, chy - 0.05, hz - 0.05), physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.estranho);
  }

  /** Caixas que ele ocupa na rua (meio, rumo, meia largura e meio comprimento), para o trânsito desviar. */
  caixas(): { x: number; z: number; rumo: number; hx: number; hz: number }[] {
    const p = this.position;
    const [hx, , hz] = this.spec.half;
    const uma = (x: number, z: number, rumo: number, em: number, hx: number, hz: number) => ({ x: x + Math.sin(rumo) * em, z: z + Math.cos(rumo) * em, rumo, hx, hz });
    const out = [uma(p.x, p.z, this.heading, this.spec.centro ?? 0, hx, hz)];
    if (this.reboque) {
      const { pino, caixa } = this.feito.ficha.reboque!;
      const h = this.pino(p);
      out.push(uma(h.x, h.z, this.reboque.rumo, (caixa.z[0] + caixa.z[1]) / 2 - pino, caixa.x, (caixa.z[1] - caixa.z[0]) / 2));
    }
    return out;
  }

  horn(): void {
    this.ctx.audio.oneShot(this.modelo.buzina ?? (this.spec.eixos ? 'horn3' : this.kind === 'car' ? 'horn' : this.kind === 'moto' ? 'horn2' : 'bell'), this.position);
  }

  // ------------------------------------------------------------- sem gasolina: empurrar

  /** Dá para empurrar este veículo? (os pesados, não) */
  get empurravel(): boolean {
    return !!this.tanque && !this.spec.eixos;
  }
  get empurrando(): boolean {
    return !!this.empurrao;
  }

  /** Desce (se estiver dentro), dá a volta e começa a empurrar. */
  empurra(): void {
    const { player, hud } = this.ctx;
    if (this.cena || this.empurrao || !this.empurravel) return;
    if (this.driven) {
      this.sai();
      const fim = this.acabou as (() => void) | null;
      if (fim) this.acabou = () => {
        fim();
        this.empurra();
      };
      return;
    }
    if (player.anchor) return;
    const moto = twoWheels(this.kind);
    const tras = (this.spec.centro ?? 0) - this.spec.half[2];
    const lado = moto ? 0.5 : 0;
    const z = moto ? -0.1 : tras - 0.46;
    if (!this.cabe(moto ? 0.66 : lado, z)) {
      hud.toast('Não tem espaço para empurrar aqui.', 3);
      return;
    }
    const pes = player.root.position.clone();
    const deLado = pes.clone().sub(this.position).dot(this.left()) >= 0 ? 1 : -1;
    const corpo = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(this.group.quaternion).add(this.group.position);
    const { seat } = this.spec;
    this.empurrao = new Empurrao({
      de: pes,
      olhava: player.facing,
      volta: () => (moto && deLado > 0 ? pes : this.piso(deLado * (this.spec.half[0] + 0.6), tras - 0.5)),
      pes: () => this.piso(lado, z),
      maos: () => {
        if (!moto) return [corpo(0.3, 0.93, tras + 0.05), corpo(-0.3, 0.93, tras + 0.05)];
        const [x, y, q] = this.feito.apoio(seat).maos[0];
        return [corpo(seat.x + x, seat.y + y, seat.z + q), corpo(0.1, seat.y + 0.03, seat.z - 0.3)];
      },
      rumo: () => this.heading,
      tronco: moto ? 0.22 : 0.5,
    });
    this.speed = 0;
    this.senta();
  }

  paraDeEmpurrar(): void {
    if (!this.empurrao) return;
    this.speed = 0;
    this.vel.set(0, 0, 0);
    this.levanta(this.ctx.player.root.position.clone(), this.heading);
  }

  // ------------------------------------------------------------- entrar, sair e abrir

  /** Chão do mundo (metros à esquerda e à frente do veículo). */
  protected piso(x: number, z: number): THREE.Vector3 {
    const p = this.position;
    const f = this.forward();
    const l = this.left();
    const [wx, wz] = [p.x + l.x * x + f.x * z, p.z + l.z * x + f.z * z];
    const top = p.y + 0.9 + Math.abs(z) * Math.abs(Math.sin(this.pitch));
    return new THREE.Vector3(wx, this.chaoEm(wx, top, wz) ?? groundHeight(wx, wz), wz);
  }

  protected palco(): Palco {
    const { group, feito } = this;
    return {
      assento: this.spec.seat,
      piso: (x, z) => this.piso(x, z),
      corpo: (x, y, z, peca) => {
        const v = new THREE.Vector3(x, y, z);
        if (peca) v.applyMatrix4(feito.pecas[peca]);
        return v.applyQuaternion(group.quaternion).add(group.position);
      },
      apoio: () => feito.apoio(this.spec.seat),
      giro: () => group.quaternion.clone(),
      rumo: this.heading,
    };
  }

  /** Dá para ficar de pé neste lugar ao lado do veículo? */
  protected cabe(x: number, z: number): boolean {
    const { player, b } = this.ctx;
    const p = this.piso(x, z);
    // (na ladeira o chão da frente já é mais alto ou mais baixo que o do meio do veículo)
    if (Math.abs(p.y - this.position.y - z * Math.sin(this.pitch)) > 0.45 || !player.fits(p)) return false;
    // nada sólido entre ele e o veículo
    const o = this.position.setY(p.y + 0.9);
    const d = p.clone().setY(o.y).sub(o);
    const len = d.length();
    d.divideScalar(len);
    const R = b.physics.R;
    return !b.physics.world.castRay(new R.Ray(o, d), len, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, player.collider, undefined, this.estranho);
  }

  /** Onde a pessoa para antes de entrar (metros para o lado e para a frente). */
  protected get lugar(): readonly [number, number] {
    const { portas } = this.feito.ficha;
    if (!portas) return LUGAR[this.kind as 'moto' | 'bike'];
    return portas.corredor ? lugarDoOnibus(portas) : lugarDaPorta(portas);
  }

  /** Lados por onde dá para entrar (1 = esquerda, −1 = direita): no ônibus, só pela porta da calçada. */
  protected get lados(): readonly (1 | -1)[] {
    return this.modelo.entrada.jeito === 'onibus' ? [-1] : [1, -1];
  }

  /** Por que lado (e, nos barcos, em que altura do casco) quem está em `pes` entra. */
  protected escolheLado(pes: THREE.Vector3): 1 | -1 {
    return this.lados.length > 1 && pes.clone().sub(this.position).dot(this.left()) >= 0 ? 1 : -1;
  }

  /** Por que lado dá para sair agora (undefined = não dá). */
  protected ladoDeSair(): 1 | -1 | undefined {
    const [x, z] = this.lugar;
    return this.lados.find((q) => this.cabe(x * q, z));
  }

  /** Quis sair e não tem onde pôr os pés. */
  protected semLugar(): void {
    this.leave();
  }

  protected roteiro(s: 1 | -1): Roteiro {
    const p = this.palco();
    const e = this.modelo.entrada;
    const { portas } = this.feito.ficha;
    if (e.jeito === 'porta') return entraNoCarro(p, s, portas!);
    if (e.jeito === 'cabine') return sobeNaCabine(p, s, portas!);
    if (e.jeito === 'onibus') return entraNoOnibus(p, portas!);
    if (e.jeito === 'dentro') return montaNaMoto(p, s, e.alto);
    if (e.jeito === 'cima') return montaPorCima(p, s, e.perna);
    if (e.jeito === 'barco') return entraNoBarco(p, s, this.lugar, e.dentro[s > 0 ? 0 : 1], e.borda);
    return e.jeito === 'jet' ? montaNoJet(p, s, this.lugar, e.poco) : montaNaBicicleta(p, s);
  }

  /** Entra (ou monta) com a cena completa, pelo lado em que o jogador está. */
  entra(): void {
    const { player } = this.ctx;
    // (`ocupado`: está passando por uma porta, a tela está escura)
    if (this.driven || this.cena || player.anchor || ocupado()) return;
    const pes = player.root.position.clone();
    const s = this.escolheLado(pes);
    const [x, z] = this.lugar;
    // apertado demais para a cena: entra de uma vez
    if (!this.cabe(x * s, z)) {
      this.enter();
      return;
    }
    const rumo = player.facing;
    this.senta();
    this.ladoDaPorta = s > 0 ? 'portaE' : 'portaD';
    this.speed = 0;
    this.cena = new Cena(this.palco(), this.roteiro(s), false, { pes, rumo });
    this.acabou = null;
  }

  /** Sai (ou desce) com a cena completa: pela esquerda, ou pela direita se não couber. */
  sai(): void {
    if (this.empurrao) return this.paraDeEmpurrar();
    if (!this.driven || !this.anchor || this.cena || !this.devagar()) return;
    const s = this.ladoDeSair();
    if (!s) {
      this.semLugar();
      return;
    }
    this.speed = 0;
    this.vel.set(0, 0, 0);
    this.ladoDaPorta = s > 0 ? 'portaE' : 'portaD';
    const cena = (this.cena = new Cena(this.palco(), this.roteiro(s), true));
    this.acabou = () => this.levanta(cena.fim, cena.rumoFim);
  }

  /** Abre ou fecha uma tampa ou porta de trás. */
  mexeTampa(qual: Abre['qual'], abre: boolean): void {
    const { player, ix, audio } = this.ctx;
    const q = this.feito.ficha.abre?.find((w) => w.qual === qual);
    if (!q || this.cena) return;
    const t = this.tampas[qual];
    if (t.alvo === Number(abre)) return;
    t.alvo = Number(abre);
    // na ladeira forte a caixa do carro fica torta: um passo mais para trás
    const deLado = q.lugar[0] !== 0;
    const onde = [1, 1.05, 1.1].map((k): [number, number] => (deLado ? [q.lugar[0] * k, q.lugar[1]] : [0, q.lugar[1] * k])).find((w) => this.cabe(...w));
    if (!onde || player.anchor || player.root.position.distanceTo(this.piso(...onde)) > 2.5) {
      if (abre) audio.oneShot('click', this.position);
      return;
    }
    const pes = player.root.position.clone();
    const rumo = player.facing;
    const p = this.palco();
    const cena = new Cena(p, deLado ? abreDeLado(p, q, onde[0]) : abreTampa(p, q, onde[1]), !abre, { pes, rumo });
    const item = this.itensDasTampas.find((w) => w.it.name.includes(q.nome))!.it;
    player.takePose({
      kind: 'sit',
      pos: cena.fim.clone().setY(cena.fim.y + 0.45),
      yaw: rumo,
      exit: cena.fim,
      locked: true,
      cena: () => this.cena,
      onExit: () => {
        this.cena = null;
        this.daCena = null;
        ix.locked = null;
      },
    });
    ix.locked = item;
    this.cena = cena;
    this.daCena = qual;
    this.acabou = () => {
      player.facing = cena.rumoFim;
      player.standUp();
    };
  }

  /** A cena anda no tempo do jogo: sons, porta, tampa e o fim dela. */
  protected passaCena(dt: number): void {
    const { cena } = this;
    if (!cena) return;
    const { sons, acabou } = cena.passa(dt);
    for (const som of sons) this.ctx.audio.oneShot(som, this.position);
    if (this.daCena) this.tampas[this.daCena].abre = cena.tampa;
    if (!acabou) return;
    const fim = this.acabou;
    this.cena = this.acabou = null;
    this.daCena = null;
    fim?.();
  }

  /** Senta ao volante com uma cena já pronta (tirar o motorista e assumir o lugar dele). */
  entraCom(cena: Cena, porta: 'portaE' | 'portaD' = 'portaE'): void {
    if (this.driven || this.cena || this.ctx.player.anchor) return;
    this.senta();
    this.ladoDaPorta = porta;
    this.speed = 0;
    this.cena = cena;
    this.acabou = null;
  }
  /** Interrompe a cena de entrar: quem joga fica de pé onde está, e a porta, aberta. */
  largaACena(): void {
    if (!this.cena || !this.anchor) return;
    const { cena } = this;
    this.portaAberta = cena.porta;
    this.levanta(cena.chao(), cena.olhaAgora);
  }
  /** Porta largada aberta (0 a 1): fecha sozinha quando ele anda. */
  portaAberta = 0;
  /** O roteiro de entrar pela porta do motorista, para quem monta uma cena maior. */
  roteiroDeEntrar(): { palco: Palco; roteiro: Roteiro; portas: Portas | null } {
    return { palco: this.palco(), roteiro: this.roteiro(1), portas: this.feito.ficha.portas ?? null };
  }

  /** Vai para o volante (ou o selim) na hora, sem a cena: jogo salvo, lugar apertado. */
  enter(): void {
    if (this.driven || this.ctx.player.anchor) return;
    this.senta();
    this.ctx.audio.oneShot(this.kind === 'car' ? 'door' : 'click', this.position);
  }

  protected senta(): void {
    const ctx = this.ctx;
    this.caido = this.deitado = 0;
    this.assento.copy(this.spec.seat);
    // (sem lugar escolhido, desce onde o veículo está agora, não onde ele estava ao entrar)
    const eu = this;
    let saida: THREE.Vector3 | null = null;
    this.anchor = {
      kind: 'sit',
      pos: this.seatWorld,
      yaw: this.heading,
      get exit() { return saida ?? eu.position; },
      set exit(p) { saida = p; },
      locked: true,
      veiculo: { corpo: this.group, assento: this.assento, apoio: () => this.apoioDoPiloto() },
      cena: () => this.cena ?? this.empurrao,
      onExit: () => {
        this.cena = this.acabou = this.empurrao = null;
        this.driven = this.sirene = false;
        this.anchor = null;
        ctx.ix.locked = null;
        this.onDrive?.(this, false);
      },
    };
    this.updateSeat();
    ctx.player.takePose(this.anchor);
    ctx.ix.locked = this.item;
    this.driven = true;
    this.onDrive?.(this, true);
  }

  /** Dá para sair com o veículo nesta velocidade? */
  protected devagar(): boolean {
    const limit = twoWheels(this.kind) ? (this.kind === 'moto' ? 2.5 : 3) : 1.5;
    if (Math.abs(this.speed) <= limit) return true;
    this.ctx.hud.toast(!twoWheels(this.kind) ? `Pare ${this.modelo.fala ? '' : 'o carro '}antes de sair! (segure S ou Espaço)` : 'Freia primeiro! (S ou Espaço)', 2.5);
    return false;
  }

  /** Sai na hora, sem a cena. */
  leave(): void {
    if (!this.driven || !this.anchor || !this.devagar()) return;
    const side = (this.spec.half[0] + 0.55) * this.lados[0];
    if (this.kind === 'car') this.ctx.audio.oneShot('door', this.position);
    // (nos compridos, ao lado da porta)
    this.levanta(this.position.addScaledVector(this.left(), side).addScaledVector(this.forward(), this.spec.eixos ? this.meioDaPorta : 0), this.heading);
  }

  protected levanta(onde: THREE.Vector3, rumo: number): void {
    if (!this.anchor) return;
    this.anchor.exit = onde.clone();
    this.ctx.player.facing = rumo;
    this.ctx.player.standUp();
  }

  protected lean(): number {
    // inclina para dentro da curva (e fica de pé com a velocidade)
    return -this.steer * Math.min(1, Math.abs(this.speed) / 4) * 0.45;
  }

  /** Caiu do grau e ainda está no chão. */
  get caiu(): boolean {
    return this.caido > 0;
  }
  /** O ângulo de equilíbrio e o de cair (rad). */
  get pontoDoGrau(): { ponto: number; cai: number } {
    return GRAU[this.modeloId] ?? { ponto: 1, cai: 2 };
  }
  /** Este sabe dar grau? */
  get empina(): boolean {
    return !!GRAU[this.modeloId] && !this.cena && !this.empurrao;
  }

  /** Levanta a frente enquanto o botão está apertado; solto, ela desce; passou do ponto, cai. */
  private passaGrau(dt: number, quer: boolean, freia: boolean): void {
    const g = GRAU[this.modeloId];
    if (!g) return;
    if (this.grauFixo !== null) {
      this.vGrau = (this.grauFixo - this.grau) * 2.6;
      this.grau = Math.max(0, this.grau + this.vGrau * dt);
      return;
    }
    const pode = quer && this.driven && this.grounded && this.speed > (this.grau > 0.05 ? 1.6 : 3);
    if (!pode && this.grau <= 0) return;
    if (pode && this.grau <= 0 && !avisouDoGrau) {
      avisouDoGrau = true;
      this.ctx.hud.toast('Vá apertando e soltando para ficar no equilíbrio. Se segurar demais, cai!', 5);
    }
    // o peso puxa a frente para baixo, cada vez menos perto do ponto de equilíbrio
    const peso = 3 * Math.max(0.4, 1 - this.grau / g.ponto);
    this.vGrau += ((pode ? 5 : 0) - peso - (freia ? 7 : 0) - this.vGrau * (this.vGrau > 0 ? 5 : 2)) * dt;
    this.grau += this.vGrau * dt;
    if (this.grau <= 0) {
      if (this.vGrau < -0.7) {
        this.shakeT = 0.25;
        this.ctx.audio.oneShot('bump', this.position);
      }
      this.grau = this.vGrau = 0;
    } else if (this.grau > g.cai) this.caiDoGrau();
  }

  /** Passou do ponto: a pessoa vai de costas para o chão e o veículo deita. */
  private caiDoGrau(): void {
    const { ctx } = this;
    this.grau = this.vGrau = this.speed = 0;
    this.vel.set(0, 0, 0);
    ctx.audio.oneShot('bump', this.position);
    this.estraga(0.01, 0.05);
    const atras = this.position.addScaledVector(this.forward(), -1.5);
    this.levanta(atras, this.heading);
    this.quemCaiu = { kind: 'lie', pos: atras, yaw: this.heading, exit: atras.clone() };
    ctx.player.takePose(this.quemCaiu);
    this.caido = 1.8;
    ctx.hud.toast(this.kind === 'bike' ? 'Passou do ponto! Caiu da bicicleta.' : 'Passou do ponto! Caiu da moto.', 3);
  }

  /** Pés, mãos e tronco de quem está montado. */
  private apoioDoPiloto(): Apoio {
    const a = this.feito.apoio(this.assento);
    const g = GRAU[this.modeloId];
    if (!g || this.grau <= 0) return a;
    const k = Math.min(1, this.grau / g.ponto);
    return { ...a, tronco: a.tronco + (g.tronco - a.tronco) * k, cabeca: g.cabeca * k };
  }

  protected updateSeat(): void {
    const p = this.naTela;
    const s = this.spec.seat;
    const rumo = this.rumoNaTela;
    const f = { x: Math.sin(rumo), z: Math.cos(rumo) };
    const l = { x: f.z, z: -f.x };
    this.seatWorld.set(p.x + l.x * s.x + f.x * s.z, p.y + s.y, p.z + l.z * s.x + f.z * s.z);
    if (this.anchor) this.anchor.yaw = this.heading;
  }

  /** Dirigindo um comprido, a câmera vai aos poucos do motorista para o meio do veículo. */
  miraDaCamera(p: THREE.Vector3, dt: number): THREE.Vector3 {
    const { mira } = this.modelo;
    if (!mira) return p;
    this.mirada = THREE.MathUtils.clamp(this.mirada + (this.driven && !this.cena ? dt : -dt) * 1.6, 0, 1);
    const k = THREE.MathUtils.smoothstep(this.mirada, 0, 1);
    const { group } = this;
    return p.lerp(group.position.clone().setY(group.position.y + mira[0]).addScaledVector(this.forward(), mira[1]), k);
  }

  /** Um passo de física. `input` só quando o jogador está dirigindo. */
  step(dt: number, input: Input | null, strength = 1): void {
    const sp = this.spec;
    const pos = this.position;
    this.terrain = terrainAt(pos.x, pos.z);
    const t = this.terrain;
    this.bumpCool = Math.max(0, this.bumpCool - dt);
    let empina = false;

    let throttle = 0;
    let steerIn = 0;
    let hand = false;
    const { empurrao } = this;
    if (input && this.driven && !this.cena && !this.preso && (!empurrao || empurrao.firme)) {
      const mv = input.move();
      throttle = mv.y;
      steerIn = mv.x;
      hand = input.isDown('Space');
      empina = input.isDown('KeyG') && !empurrao;
      // sem gasolina o motor não puxa: só dá para frear (ou alguém empurra)
      if (this.parou && !empurrao && !this.pedala) throttle = throttle > 0 ? (this.speed < -0.2 ? throttle : 0) : this.speed > 0.2 ? throttle : 0;
    }
    const { piloto } = this;
    if (piloto && !this.driven) [throttle, steerIn, hand] = [piloto.y, piloto.x, piloto.hand];
    const idle = !this.driven && !piloto && this.grau === 0 && Math.abs(this.speed) < 0.01 && this.grounded && this.vel.lengthSq() < 1e-4;
    if (idle) {
      // parado, a rua em volta acabou de ser desenhada: encosta nela
      if (this.chaoVisto !== versaoDoChao()) this.place(pos, this.heading, this.reboque?.dobra(this.heading));
      return;
    }

    this.passaGrau(dt, empina, hand || throttle < -0.05);
    // com a roda da frente no ar, quase não vira
    steerIn *= 1 - 0.6 * Math.min(1, this.grau * 2);
    // velocidade ao longo da frente
    // a moto sofre na areia e no calçamento como a bicicleta, mas não cansa
    const top = empurrao ? EMPURRANDO : sp.max * (this.kind === 'car' ? t.car : t.bike) * (this.pedala ? strength : 1) * (this.kind === 'bike' && this.parou ? 0.4 : this.vigor) * (this.racha?.topo ?? 1);
    const forca = empurrao ? 1.6 : sp.accel * this.vigor * (this.racha?.forca ?? 1);
    const re = empurrao ? 0.5 : sp.reverse;
    this.braking = false;
    if (throttle > 0.05) {
      if (this.speed < -0.2) {
        this.speed = Math.min(0, this.speed + sp.brake * throttle * dt);
        this.braking = true;
      } else this.speed += forca * throttle * dt * Math.max(0.12, 1 - this.speed / top);
    } else if (throttle < -0.05) {
      if (this.speed > 0.2) {
        this.speed = Math.max(0, this.speed + sp.brake * throttle * dt);
        this.braking = true;
      } else this.speed = Math.max(-re, this.speed + forca * 0.7 * throttle * dt);
    } else {
      // rodando solto: o atrito segura (mais na areia)
      const coast = (this.kind === 'car' ? 0.9 : 0.5) + t.drag * 4;
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), coast * dt);
    }
    if (hand) {
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), sp.brake * 1.2 * dt);
      this.braking = true;
    }
    // ladeira: subindo perde força, descendo embala
    if (this.grounded) this.speed -= 7.5 * Math.sin(this.pitch) * dt;
    this.gasta(dt, throttle);
    // entrou num chão mais lento: perde velocidade aos poucos
    if (this.speed > top) this.speed = Math.max(top, this.speed - (2 + t.drag * 8) * dt);

    // direção: menos esterço em alta
    const want = steerIn * sp.steer / (1 + Math.abs(this.speed) * (this.kind === 'car' ? 0.1 : 0.1));
    this.steer += (want - this.steer) * Math.min(1, dt * 6);
    // virar à direita (steer > 0) diminui o heading
    let gira = (this.speed / sp.wheelBase) * Math.tan(this.steer) * dt * (hand && this.kind === 'car' && !sp.eixos ? 1.35 : 1);
    const reto = this.heading;
    // nos compridos a traseira varre a rua: se ela for bater, não vira
    if (sp.eixos && Math.abs(gira) > 1e-6 && this.bate(reto - gira) && !this.bate(reto)) gira = 0;
    this.heading -= gira;

    // aderência: o movimento real "persegue" a frente; na areia escorrega
    const fwd = this.forward();
    const targetVel = fwd.clone().multiplyScalar(this.speed);
    const grip = t.grip * (hand ? 0.35 : 1);
    this.vel.lerp(targetVel, Math.min(1, dt * 9 * grip));

    const desired = { x: this.vel.x * dt, y: 0, z: this.vel.z * dt };
    // (o comprido gira em volta do eixo de trás: o meio dele anda um pouco para o lado)
    const lado = gira * (sp.eixos?.[1] ?? 0);
    desired.x += Math.cos(reto) * lado;
    desired.z -= Math.sin(reto) * lado;
    this.body.setNextKinematicRotation(this.quat());
    // (colisor desativado, como o do jogador sentado, ainda aparece na consulta)
    const m = this.desliza(desired);
    if (this.reboque && this.prendeReboque(pos, m, reto)) {
      if (Math.abs(this.speed) > 3) this.ctx.audio.oneShot('bump', pos);
      this.speed = 0;
      this.vel.set(0, 0, 0);
      m.x = m.z = 0;
    }

    // bateu? (andou bem menos do que queria na horizontal)
    const want2 = desired.x * desired.x + desired.z * desired.z;
    // (passos minúsculos, saindo do zero, o Rapier arredonda para nada: ignora)
    if (want2 > 0.005 * 0.005) {
      const ratio = (m.x * desired.x + m.z * desired.z) / want2;
      if (ratio < 0.55) {
        const impact = Math.abs(this.speed) * (1 - Math.max(0, ratio));
        if (impact > 3 && this.bumpCool <= 0) {
          this.ctx.audio.oneShot('bump', pos);
          this.shakeT = 0.4;
          this.bumpCool = 0.6;
          // (os grandes aguentam mais; a moto, menos)
          if (this.driven && this.kind !== 'barco' && this.kind !== 'heli') this.amassa(impact);
          if (this.driven) this.estraga(Math.min(0.22, Math.max(0, impact - 4) * (sp.eixos ? 0.009 : 0.015)), Math.min(0.4, (impact - 3) * 0.028));
          if (this.driven && impact > 7) this.ctx.hud.toast(this.kind === 'car' ? this.modelo.fala ? 'Pancada! Esse é grande, vá devagar.' : 'Pancada! Cuidado com o carro.' : this.kind === 'moto' ? 'Eita! Quase cai da moto.' : 'Eita! Quase caiu da bicicleta.', 2);
        }
        this.speed *= Math.max(0, ratio);
        this.vel.multiplyScalar(Math.max(0, ratio));
      }
    }
    const p = this.body.translation();
    const nx = p.x + m.x;
    const nz = p.z + m.z;
    // chão: meio do veículo ou a média de frente e traseira (sobe o meio-fio de frente, inclina na ladeira)
    const g = this.groundAt(nx, nz, p.y);
    const ground = g ? g.y : null;
    let ny = p.y;
    // descendo a ladeira ele acompanha o chão; de um degrau alto (ou rápido demais) ele voa
    const snap = this.grounded ? Math.max(0.03, Math.abs(this.speed) * dt * 0.4) : 0.03;
    if (ground !== null && ground >= p.y - snap) {
      if (ground - p.y > 0.05 && Math.abs(this.speed) > 4 && this.bumpCool <= 0) {
        this.shakeT = 0.25;
        this.bumpCool = 0.3;
      }
      ny = ground;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.vy += GRAVITY * dt;
      ny = p.y + this.vy * dt;
      if (ground !== null && ny <= ground) {
        if (this.vy < -5) this.ctx.audio.oneShot('bump', pos);
        ny = ground;
        this.vy = 0;
        this.grounded = true;
      } else this.grounded = false;
    }
    const wantPitch = this.grounded && g ? g.pitch : this.pitch * 0.98;
    const wantRoll = this.grounded && g ? g.roll : this.roll * 0.98;
    this.pitch += (wantPitch - this.pitch) * Math.min(1, dt * 14);
    this.roll += (wantRoll - this.roll) * Math.min(1, dt * 14);
    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.body.setNextKinematicRotation(this.quat());
    if (this.reboque) this.poeReboque({ x: nx, y: ny, z: nz }, dt, false);
    if (this.pedala) this.pedal += (Math.abs(this.speed) > 0.2 && throttle > 0.05 ? this.speed : this.speed * 0.15) * dt * 1.8;
    // caiu por um buraco do mapa: volta para cima do chão
    const floor = groundHeight(p.x, p.z);
    if (p.y < floor - 5) {
      this.body.setTranslation({ x: p.x, y: floor + 1, z: p.z }, true);
      this.speed = 0;
      this.vy = 0;
      this.vel.set(0, 0, 0);
    }
  }

  /** Quanto dá para andar de `desejo`, parando no que está na frente (e só nele). */
  private desliza(desejo: { x: number; y: number; z: number }): RAPIER.Vector {
    const { controller, collider } = this;
    const { EXCLUDE_SENSORS } = this.ctx.b.physics.R.QueryFilterFlags;
    const quer = desejo.x * desejo.x + desejo.z * desejo.z;
    const fora = new Set<number>();
    for (;;) {
      controller.computeColliderMovement(collider, desejo, EXCLUDE_SENSORS, undefined, fora.size ? (c) => !fora.has(c.handle) && this.estranho(c) : this.estranho);
      const m = controller.computedMovement();
      if (fora.size > 5 || m.x * desejo.x + m.z * desejo.z > quer * 0.9) return m;
      const antes = fora.size;
      const segura = new Set<number>();
      for (let i = 0; i < controller.numComputedCollisions(); i++) {
        const q = controller.computedCollision(i);
        const c = q?.collider;
        if (!c) continue;
        if (this.naoSegura(c, q.normal1, desejo)) fora.add(c.handle);
        else {
          segura.add(c.handle);
          this.tocado = { c, x: q.normal1.x, z: q.normal1.z };
        }
      }
      // (o mesmo chão pode ter também um degrau alto de pé: esse segura)
      for (const h of segura) fora.delete(h);
      if (fora.size <= antes) return m;
    }
  }

  /**
   * Encostou, mas não é obstáculo: o próprio chão, onde a rua muda de inclinação embaixo de um veículo
   * comprido (a altura dele vem dos raios), e quem do trânsito encostou por trás ou de lado.
   */
  private naoSegura(c: RAPIER.Collider, normal: RAPIER.Vector, desejo: { x: number; z: number }): boolean {
    const { ShapeType } = this.ctx.b.physics.R;
    const tipo = c.shape.type;
    if (tipo === ShapeType.HeightField || tipo === ShapeType.TriMesh) return Math.abs(normal.y) > 0.77 || this.daParaSubir(c, desejo);
    const corpo = c.parent();
    if (!corpo || (tipo !== ShapeType.Cuboid && tipo !== ShapeType.RoundCuboid)) return false;
    const [o, p] = [corpo.translation(), this.body.translation()];
    const f = this.forward();
    const [dx, dz] = [o.x - p.x, o.z - p.z];
    // um entrou no outro (o trânsito encosta, a frente vira): afastando, ou já bem dentro, dá para sair
    const dentro = -(this.collider.contactCollider(c, 0)?.distance ?? 0);
    if (dentro > DENTRO || (dentro > 0.01 && dx * desejo.x + dz * desejo.z <= 0)) return true;
    if (corpo.isFixed()) return false;
    const frente = (dx * f.x + dz * f.z) * Math.sign(desejo.x * f.x + desejo.z * f.z);
    const { halfExtents: h } = c.shape as RAPIER.Cuboid;
    const [hx, , hz] = this.spec.half;
    return frente < -0.3 * (hz + h.z) || (Math.abs(dx * f.z - dz * f.x) > hx + h.x - DENTRO && frente < 0.8 * (hz + h.z));
  }

  /** O chão logo à frente é rua ou rampa que se sobe (e não parede, barranco ou degrau mais alto que a roda)? */
  private daParaSubir(c: RAPIER.Collider, desejo: { x: number; z: number }): boolean {
    const { R } = this.ctx.b.physics;
    const p = this.body.translation();
    const f = this.forward();
    const vai = Math.sign(desejo.x * f.x + desejo.z * f.z) || 1;
    const [hx, , hz] = this.spec.half;
    const ponta = hz + vai * (this.spec.centro ?? 0);
    const sobe = Math.sin(this.pitch);
    for (const l of [-0.9 * hx, 0, 0.9 * hx]) {
      const [x, z] = [p.x + f.z * l, p.z - f.x * l];
      let antes: number | null = null;
      let ini = 0;
      for (let d = ponta - 0.4; d <= ponta + 0.5; d += 0.1) {
        const y = this.chaoEm(x + f.x * vai * d, p.y + 1.6 + Math.max(0, sobe * vai * d), z + f.z * vai * d);
        if (y === null) return false;
        if (antes === null) ini = y;
        else if (y - antes > this.spec.step || y - ini > 0.8) return false;
        antes = y;
      }
      // parede mais alta que a vista de cima
      const cos = Math.cos(this.pitch);
      const reto = { x: f.x * vai * cos, y: sobe * vai, z: f.z * vai * cos };
      const bate = c.castRayAndGetNormal(new R.Ray({ x, y: p.y + this.spec.step + 0.45, z }, reto), ponta + 0.4, false);
      if (bate && Math.abs(bate.normal.y) < 0.6) return false;
    }
    return true;
  }

  /** O reboque acompanha o passo do cavalo; se ele for bater, tudo fica onde estava (devolve se prendeu). */
  protected prendeReboque(pos: THREE.Vector3, m: { x: number; z: number }, reto: number): boolean {
    const r = this.reboque!;
    const vira = this.heading;
    const para = this.pino({ x: pos.x + m.x, y: pos.y, z: pos.z + m.z });
    this.heading = reto;
    const de = this.pino(pos);
    this.heading = vira;
    const rumo = r.segue(de, para, vira);
    if (r.bate(para, rumo, this.estranho) && !r.bate(de, r.rumo, this.estranho)) {
      this.heading = reto;
      return true;
    }
    r.rumo = rumo;
    return false;
  }

  /** Altura do chão fixo embaixo de um ponto (null = buraco). */
  protected chaoEm(x: number, top: number, z: number): number | null {
    const P = this.ctx.b.physics;
    // (raio levemente inclinado: o Rapier erra o campo de alturas com raio vertical exatamente
    // em cima de uma linha da grade)
    const ray = new P.R.Ray({ x, y: top, z }, RAY_DOWN);
    const hit = P.world.castRay(ray, 4.5, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => {
      const parent = c.parent();
      return !parent || parent.isFixed();
    });
    // o chão que se vê vale sempre (a rua é desenhada acima do relevo da física)
    const gy = alturaVista(x, z, top);
    const hy = hit ? top - hit.timeOfImpact * RAY_DOWN_Y : null;
    return hy === null ? (gy <= top ? gy : null) : Math.max(hy, gy);
  }

  /** Chão fixo sob o veículo (null = buraco): altura, inclinação entre frente e traseira e de um lado ao outro. */
  protected groundAt(x: number, z: number, y: number): { y: number; pitch: number; roll: number } | null {
    const r = this.rodado;
    const f = this.forward();
    const l = this.left();
    const folga = this.spec.step + 0.25 + (r?.meia ?? 0) * Math.abs(Math.sin(this.roll));
    const em = (q: number, k: number, pneu = true) => {
      const [px, pz, sobe] = [x + f.x * k + l.x * q, z + f.z * k + l.z * q, k * Math.sin(this.pitch)];
      const teto = y + folga + Math.max(0, sobe) + 0.35 * Math.abs(sobe);
      const h = this.chaoEm(px, teto, pz);
      return h === null || !r || !pneu ? h : Math.max(h, chaoDoPneu(r, px, pz, f.x, f.z, teto, Math.tan(this.pitch), Math.tan(this.roll)));
    };
    const meio = em(0, r ? (r.frente + r.tras) / 2 : 0, false);
    if (!r) return meio === null ? null : { y: meio, pitch: 0, roll: 0 };
    // o chão embaixo de cada pneu (de um lado só no buraco: vale o do outro)
    const m = r.meia;
    const [fe, te] = [em(m, r.frente), em(m, r.tras)];
    const [fd, td] = m ? [em(-m, r.frente), em(-m, r.tras)] : [fe, te];
    const [fr, tr] = [fe ?? fd, te ?? td];
    if (fr === null || tr === null) {
      const so = fr ?? tr;
      const alto = so === null ? meio : meio === null ? so : Math.max(so, meio);
      return alto === null ? null : { y: alto, pitch: 0, roll: 0 };
    }
    const g = plano(r, fe ?? fr, fd ?? fr, te ?? tr, td ?? tr);
    // no topo da lombada ou da ladeira a barriga não encosta
    if (meio !== null) g.y += Math.max(0, meio - this.spec.step * 0.45 - (fr + tr) / 2);
    return g;
  }

  protected noite(): boolean {
    return this.ctx.clock.hour < 5.6 || this.ctx.clock.hour > 17.7;
  }

  /** Acende o farol deste veículo (de noite, se ele tiver). */
  farol(): void {
    const { farois } = this.feito.luzes;
    const on = farois.length > 0 && this.noite();
    const p = this.position;
    const f = this.forward();
    const frente = this.spec.half[2] + (this.spec.centro ?? 0);
    LUZ.farolP.value.set(p.x + f.x * frente, p.y + 0.8 + Math.sin(this.pitch) * frente, p.z + f.z * frente, on ? 0.9 + (0.6 * farois.length) / this.feito.ficha.farois.length : 0);
    LUZ.farolD.value.set(f.x, Math.sin(this.pitch) - 0.13, f.z).normalize();
  }

  /** Faróis e lanternas (só de quem está dirigindo). */
  luzes(l: LuzesDosVeiculos): void {
    if (!this.driven && !this.piloto) return;
    const on = this.noite();
    this.group.updateMatrixWorld();
    l.acende(this.group.matrixWorld, this.feito.luzes, on ? '#fff1c4' : null, this.braking ? '#ff3a24' : on ? '#8a1408' : null, this.feito.pecas);
  }

  /** Atualiza o desenho e o som (a cada quadro). */
  syncVisual(dt: number): void {
    const p = this.position;
    const t = this.terrain;
    this.shakeT = Math.max(0, this.shakeT - dt);
    // trepidação: calçamento balança; batida sacode
    const rough = t.shake * Math.min(1, Math.abs(this.speed) / 6);
    const now = performance.now() / 1000;
    const jig = rough * 0.025 * Math.sin(now * 47) + (this.shakeT > 0 ? Math.sin(now * 60) * 0.04 * this.shakeT : 0);
    this.poeDesenho(dt, now, jig);
    this.passaCena(dt);
    this.empurrao?.passa(dt);
    if (this.caido > 0 && (this.caido -= dt) <= 0) {
      const { player } = this.ctx;
      if (this.quemCaiu && player.anchor === this.quemCaiu) player.standUp();
      this.quemCaiu = null;
    }
    this.deitado += ((this.caido > 0 ? 1 : 0) - this.deitado) * Math.min(1, dt * (this.caido > 0 ? 9 : 4));
    const { cena, tampas } = this;
    // no pezinho a moto fica tombada; subindo nela, ela levanta junto com a pessoa
    const parked = twoWheels(this.kind) ? (cena ? cena.apoiado : !this.driven && Math.abs(this.speed) < 0.1 ? 1 : 0) : 0;
    this.giraDesenho(rough, now, parked);
    const g = GRAU[this.modeloId];
    if (g) {
      if (this.deitado > 0.002) this.group.rotation.z -= this.deitado * 1.25;
      if (this.grau > 0) {
        // gira em volta do eixo de trás: a roda de trás não sai do chão
        const { group } = this;
        const eixo = new THREE.Vector3(0, g.eixo[0], g.eixo[1]);
        group.position.add(eixo.clone().applyQuaternion(group.quaternion));
        group.rotation.x -= this.grau;
        group.position.sub(eixo.applyQuaternion(group.quaternion));
      }
      const k = Math.min(1, this.grau / g.ponto);
      this.assento.copy(this.spec.seat);
      this.assento.y += g.corpo[0] * k;
      this.assento.z += g.corpo[1] * k;
    }
    // as tampas mexem com a cena ou sozinhas; andando, elas batem e fecham
    for (const [nome, q] of Object.entries(tampas)) {
      if (this.driven && Math.abs(this.speed) > 1.2) q.alvo = 0;
      if (nome === this.daCena || q.abre === q.alvo) continue;
      q.abre = THREE.MathUtils.clamp(q.abre + Math.sign(q.alvo - q.abre) * dt * 2.2, 0, 1);
      if (q.abre === 0) this.ctx.audio.oneShot('door', p);
    }
    if (cena && !this.daCena) this.portaAberta = 0;
    else if (this.portaAberta && (this.driven || Math.abs(this.speed) > 0.5)) {
      this.portaAberta = 0;
      this.ctx.audio.oneShot('door', p);
    }
    const porta = cena && !this.daCena ? cena.porta : this.portaAberta;
    const dobra = this.reboque?.dobra(this.heading) ?? 0;
    this.roda = (this.roda + (this.speed * dt) / this.feito.ficha.raio) % (Math.PI * 2);
    this.feito.mexe({ ...FECHADO, ...this.estado(), vira: this.steer + this.torto, roda: this.roda, pedal: this.pedal, parado: parked, tomba: twoWheels(this.kind) ? this.group.rotation.z : 0, portaE: this.ladoDaPorta === 'portaE' ? porta : 0, portaD: this.ladoDaPorta === 'portaD' ? porta : 0, capo: tampas.capo.abre, tampa: tampas.tampa.abre, atrasE: tampas.atrasE.abre, atrasD: tampas.atrasD.abre, ...(this.reboque && { dobra, empina: this.reboque.pitch - this.pitch * Math.cos(dobra) }) });
    if (this.rodado && this.grau === 0 && this.deitado < 0.01) {
      this.group.updateMatrixWorld();
      molejo(this.rodado, this.group.matrixWorld, this.feito.pecas, (x, z, teto) => this.chaoEm(x, teto, z));
    }
    this.feito.pintura.gasto.value = this.visto?.risco ?? this.risco;
    this.feito.amassa(this.visto?.batidas ?? this.batidas, this.visto?.funda ?? 1);
    // letreiro do táxi de noite; a sirene pisca dois lampejos de cada lado
    const { ficha, acesos } = this.feito;
    if (ficha.letreiro) acesos.y = (this.driven || this.festa) && this.noite() ? 1.5 : 0;
    if (this.somDaSirene) {
      const q = (now * 1.9) % 1;
      const pisca = (w: number) => (this.sirene && w < 0.36 && (w % 0.18) < 0.11 ? 3 : 0);
      acesos.z = pisca(q);
      acesos.w = pisca((q + 0.5) % 1);
      this.somDaSirene.on = this.sirene;
      this.somDaSirene.pos.copy(p);
    }
    if (this.somDaFesta) {
      // as duas turmas de luzinhas se revezam na batida
      const q = ((now * FESTA_BPM) / 60) % 1;
      acesos.z = this.festa && q < 0.5 ? 2.6 : 0;
      acesos.w = this.festa && q >= 0.5 ? 2.6 : 0;
      this.somDaFesta.gain = Number(this.festa);
      this.somDaFesta.pos.copy(p).addScaledVector(this.forward(), -3).setY(p.y + 2);
    }
    if (this.engine) {
      this.engine.on = this.ligado;
      this.engine.pos.copy(p);
      this.engine.rpm = this.rotacao();
    }
    this.updateSeat();
    this.poeItens(p);
  }

  /** Guidão torto das batidas (só em duas rodas). */
  private get torto(): number {
    if (!twoWheels(this.kind)) return 0;
    return THREE.MathUtils.clamp(this.batidas.reduce((s, b) => s + b.d * (b.x < 0 ? -1 : 1) * 1.6, 0), -0.26, 0.26) * (this.visto?.funda ?? 1);
  }

  /** Peças que só barcos e helicóptero mexem. */
  protected estado(): Partial<Estado> {
    return {};
  }

  /** Rotação do motor, de 0 a 1: quatro marchas, ela sobe e cai a cada troca. */
  protected rotacao(): number {
    if (this.ronco !== null) return this.ronco;
    const g = (Math.abs(this.speed) / this.spec.max) * 4;
    // motor ruim falha
    if (this.dano > FUMACA && Math.sin(performance.now() / 90) + Math.sin(performance.now() / 37) > 1.1) return 0;
    return g < 0.05 ? 0 : Math.min(1, 0.2 + 0.8 * (g >= 3.999 ? 1 : g - Math.floor(g)) + this.grau * 0.35);
  }

  /** Virado como está, ele entra em alguma coisa? */
  get batendo(): boolean {
    return this.bate(this.heading);
  }

  /** Lugar do desenho neste quadro (`treme` = sacudida, m). */
  protected poeDesenho(_dt: number, _agora: number, treme: number): void {
    const p = this.naTela;
    this.group.position.set(p.x, p.y + treme, p.z);
  }

  /** Giro do desenho neste quadro. */
  protected giraDesenho(rough: number, now: number, parked: number): void {
    this.group.rotation.set(-this.pitch + rough * 0.012 * Math.sin(now * 31), this.rumoNaTela, twoWheels(this.kind) ? parked * (this.kind === 'moto' ? -0.09 : -0.14) - this.lean() * (1 - parked) : this.roll + rough * 0.015 * Math.sin(now * 23), 'YXZ');
  }

  /** Pontos de entrar e de abrir: a porta do lado em que o jogador está (quem vem da calçada chega pelo lado do carona). */
  protected poeItens(p: THREE.Vector3): void {
    const f = this.forward();
    const door = this.left().multiplyScalar(this.spec.half[0] + 0.35);
    const pl = this.ctx.player as Player | undefined;
    if (this.lados.length < 2) door.negate();
    else if (pl && (pl.position.x - p.x) * door.x + (pl.position.z - p.z) * door.z < 0) door.negate();
    this.item.pos.set(p.x + door.x, p.y + (this.kind === 'car' ? 0.9 : 0.75), p.z + door.z).addScaledVector(f, this.meioDaPorta);
    const l = this.left();
    for (const { it, x, z } of this.itensDasTampas) it.pos.copy(p).addScaledVector(l, x).addScaledVector(f, z).setY(p.y + 0.8);
  }
}

// ------------------------------------------------------------------ garagem

/** Quanto há em cada tanque num jogo novo: uns mais cheios, outros menos. */
function deFabrica(v: Vehicle): number {
  if (!v.tanque) return 0;
  let h = 7;
  for (const c of v.id) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return v.tanque.litros * (0.4 + (h % 40) / 100);
}

/** Todos os veículos do jogador. */
export class Garage {
  list: Vehicle[] = [];
  driving: Vehicle | null = null;
  /** Tira de vez um veículo que não é da casa (os do começo do jogo ficam sempre). */
  tira(v: Vehicle): void {
    const i = this.list.indexOf(v);
    if (i < 0) return;
    if (v.driven) this.driving = null;
    this.list.splice(i, 1);
    v.fim();
  }
  /** Faz o veículo de uma firma, para o turno (quem chama põe na garagem e tira no fim). */
  daFirma: ((modelo: NomeFeito) => Vehicle) | null = null;
  /** Os que vão para o jogo salvo. */
  private get salvos(): Vehicle[] {
    return this.list.filter((v) => !v.avulso);
  }
  /** O que o posto (ou a falta de gasolina) deixa fazer com um veículo agora. */
  extra: ((v: Vehicle) => Action | null) | null = null;

  add(v: Vehicle): Vehicle {
    this.list.push(v);
    v.pronto();
    v.extra = (q) => this.extra?.(q) ?? null;
    v.litros = deFabrica(v);
    v.onDrive = (veh, on) => {
      this.driving = on ? veh : this.driving === veh ? null : this.driving;
    };
    return v;
  }

  step(dt: number, input: Input, strength: number): void {
    for (const v of this.list) {
      if (v.guardado) continue;
      v.marca();
      v.step(dt, v === this.driving ? input : null, strength);
    }
  }

  syncVisual(dt: number): void {
    for (const v of this.list) if (!v.guardado) v.syncVisual(dt);
    if (this.driving) this.driving.farol();
    else LUZ.farolP.value.w = 0;
  }

  /** Onde cada veículo está parado (x, y, z e rumo; na carreta, também quanto o reboque está dobrado). */
  guarda(): Dados {
    return Object.fromEntries(
      this.salvos.map((v) => {
        const p = v.position;
        return [v.id, [p.x, p.y, p.z, v.heading, ...v.maisUm()]];
      }),
    );
  }

  /** Litros de cada tanque (parte à parte: vale mesmo quando o lugar salvo não serve mais). */
  readonly tanques = {
    guarda: (): Dados => Object.fromEntries(this.salvos.filter((v) => v.tanque).map((v) => [v.id, Math.round(v.litros * 1000) / 1000])),
    volta: (d: Dados): void => {
      for (const v of this.list) if (v.tanque) v.litros = num(d[v.id], deFabrica(v), 0, v.tanque.litros);
    },
  };

  /** Motor e lataria de cada um. */
  readonly desgaste = {
    guarda: (): Dados => Object.fromEntries(this.salvos.filter((v) => v.dano || v.risco || v.batidas.length).map((v) => [v.id, [...[v.dano, v.risco].map((q) => Math.round(q * 1e4) / 1e4), ...(v.batidas.length ? [v.batidas.map((b) => [b.x, b.y, b.z, b.d, b.ax, b.az, b.r].map((q) => Math.round(q * 1e3) / 1e3))] : [])]])),
    volta: (d: Dados): void => {
      for (const v of this.list) {
        const [a, b, marcas] = lista(d[v.id]);
        v.dano = num(a, 0, 0, 1);
        v.risco = num(b, 0, 0, 1);
        v.batidas = lista(marcas).slice(0, MARCAS).map((m) => {
          const [x, y, z, f, ax, az, r] = lista(m);
          return { x: num(x, 0, -3, 3), y: num(y, 0.5, 0, 3), z: num(z, 0, -12, 12), d: num(f, 0, 0, 0.5), ax: num(ax, 0, -1, 1), az: num(az, 1, -1, 1), r: num(r, 0.6, 0.2, 1.2) };
        });
        v.visto = null;
      }
    },
  };
  /** Quem já foi pintado. */
  readonly cores = {
    guarda: (): Dados => Object.fromEntries(this.salvos.filter((v) => v.cor !== v.corDeFabrica).map((v) => [v.id, v.cor])),
    volta: (d: Dados): void => {
      for (const v of this.list) {
        const cor = d[v.id];
        v.pinta(typeof cor === 'string' && /^#[0-9a-f]{6}$/.test(cor) ? cor : v.corDeFabrica);
      }
    },
  };

  volta(d: Dados): void {
    for (const v of this.list) {
      v.place(v.position, v.heading); // (parado: só assim dá para descer)
      v.leave();
      for (const t of Object.values(v.tampas)) t.abre = t.alvo = 0;
      v.festa = false;
      const [x, y, z, rumo, dobra] = lista(d[v.id]).map((q) => num(q, NaN));
      if (Number.isFinite(x + y + z + rumo)) v.place(new THREE.Vector3(x, y, z), rumo, Number.isFinite(dobra) ? THREE.MathUtils.clamp(dobra, -1.3, 1.3) : 0);
    }
  }
}
