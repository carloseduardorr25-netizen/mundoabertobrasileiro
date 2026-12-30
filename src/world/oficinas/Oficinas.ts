import * as THREE from 'three';
import type { Input } from '../../core/Input';
import type { LoopSound } from '../../core/Audio';
import { brl } from '../../economy/Wallet';
import type { Action } from '../../interaction/Interaction';
import { Cartela } from '../../ui/Cartela';
import type { Cinema } from '../../ui/Cinema';
import { Fumaca } from '../../vehicles/Fumaca';
import { FUMACA, type Garage, type Vehicle } from '../../vehicles/Vehicle';
import type { CityData } from '../city/CityData';
import { freguesLook } from '../comercio/gente';
import { conversa, ocupa, ocupado } from '../comercio/util';
import type { Caixa } from '../postos/caminho';
import type { CtxServico } from '../servicos/Planta';
import { atende, quandoAbre, type Servico } from '../servicos/dados';
import { FARDA } from '../servicos/usos';
import { Atendente } from './Atendente';
import { Conserto, motorDe } from './Conserto';
import { MEIO, PINTURA, murosPerto, naRua, pintavel, precoDoConserto, precoDoMotor } from './dados';
import { placasDaPintura } from './desenho';
import { Pintar } from './Pintar';

const LONGE = 230;
const GENTE = 45;
/** Quebrou na rua: o remendo (só para chegar na oficina) e o guincho. */
const REMENDO = { preco: 2000, minutos: 30, dano: 0.8 };
const GUINCHO = { preco: 3000, minutos: 40 };
const FALAS_MECANICO = ['Carro é que nem gente: se não cuidar, um dia para.', 'Buraco acaba com qualquer motor, visse?', 'Tá batendo pino? Encosta aqui.', 'Se sair fumaça, nem adianta rezar. Traz pra mim.'];
const FALAS_PINTOR = ['Azul calcinha tá saindo que é uma beleza.', 'Pintura boa é três demãos e paciência.', 'Traz ele aqui que eu te mostro as cores.', 'Arranhado? Aqui some tudo.'];

/**
 * Onde cada oficina fica e onde o veículo para. `u` sai da porta para a rua, `v` corre para o lado.
 * `ao`: 0 = de frente para a porta; 1 = encostado na rua, ao comprido.
 */
export interface Lugar {
  id: number;
  nome: string;
  camisa: [string, string];
  /** Onde ele espera. */
  casa: [number, number];
  /** Área em que se atende (u0, u1, v0, v1). */
  area: [number, number, number, number];
  vaga: { u: number; ao: 0 | 1 };
}
export const LUGARES: Lugar[] = [
  { id: 78, nome: 'Tonho', camisa: ['#27476b', '#e8b01c'], casa: [1.2, 2.7], area: [0, 16, -9, 9], vaga: { u: 2.2, ao: 0 } },
  { id: 79, nome: 'Cícero', camisa: ['#5b2f2a', '#e8e4d4'], casa: [1.1, 3.4], area: [0, 13, -11, 11], vaga: { u: 8.6, ao: 1 } },
  { id: 89, nome: 'Valdemar', camisa: ['#33513b', '#e0701f'], casa: [1.1, 3.6], area: [0, 13, -13, 13], vaga: { u: 6.6, ao: 1 } },
  { id: PINTURA.id, nome: 'Lindomar', camisa: ['#eceae2', '#1f4fa8'], casa: [0.6, -0.1], area: [-7.6, 10.8, -8.4, 3.4], vaga: { u: -6.4, ao: 0 } },
];

interface Uma {
  l: Lugar;
  s: Servico;
  f: Atendente;
  x: number;
  z: number;
  ang: number;
  /** Já avisou este veículo (para não repetir a frase). */
  veio: Vehicle | null;
}

export interface MundoDasOficinas {
  data: CityData;
  scene: THREE.Scene;
  garage: Garage;
  lista: Servico[];
  cinema: Cinema;
  camera: THREE.PerspectiveCamera;
  chega: (x: number, z: number) => void;
}

/** As três oficinas e a de pintura funcionando, a fumaça do motor ruim e a ajuda para quem quebrou na rua. */
export class Oficinas {
  private todas: Uma[];
  private cena: Conserto | Pintar | null = null;
  private onde: Uma | null = null;
  private fumaca: Fumaca;
  private cartela = new Cartela();
  private ar: LoopSound;
  private placas: ReturnType<typeof placasDaPintura>;
  private lente = { fov: 0, near: 0 };
  private bafo = 0;

  constructor(
    private ctx: CtxServico,
    private m: MundoDasOficinas,
  ) {
    this.fumaca = new Fumaca(m.scene);
    this.placas = placasDaPintura(m.data);
    m.scene.add(this.placas);
    this.ar = ctx.audio.loop('shower', new THREE.Vector3(), 0.35, 14);
    this.ar.gain = 0;
    this.todas = LUGARES.flatMap((l) => {
      const s = m.lista.find((q) => q.id === l.id);
      const p = l.id === PINTURA.id ? { x: PINTURA.x, z: PINTURA.z, ang: 0 } : s?.portas[0];
      if (!s || !p) return [];
      const uma: Uma = { l, s, f: this.quem(l, p), x: p.x, z: p.z, ang: p.ang, veio: null };
      const { f } = uma;
      const papo = conversa(ctx, f.nome, l.id === PINTURA.id ? FALAS_PINTOR : FALAS_MECANICO);
      const item = ctx.ix.add({
        name: `${l.id === PINTURA.id ? 'Pintor' : 'Mecânico'} ${f.nome}`,
        pos: new THREE.Vector3(),
        radius: 1.7,
        actions: () => {
          if (this.cena || ocupado() || !f.modelo?.group.visible || ctx.player.anchor || ctx.player.carregando) return [];
          const v = this.parados(uma)[0];
          const a = v && this.acao(uma, v, true);
          return [...(a ? [a] : []), { label: 'Conversar / trabalho', run: () => ctx.oficios?.conversa(l.id === PINTURA.id ? 'pintor' : 'mecanico', { s, chefe: f.nome, onde: () => f.pos }, s.nome, papo) }];
        },
      });
      ctx.ix.onUpdate(() => item.pos.copy(f.pos).setY(f.pos.y + 1.2));
      return [uma];
    });
    // o posto continua valendo: a oficina só entra quando tem o que fazer
    const antes = m.garage.extra;
    m.garage.extra = (v) => this.extra(v) ?? antes?.(v) ?? null;
  }

  get filmando(): boolean {
    return !!this.cena;
  }

  /** Cartela de cores aberta (o mouse fica solto para escolher). */
  get escolhendo(): boolean {
    return this.cartela.aberta;
  }

  private quem(l: Lugar, p: { x: number; z: number; ang: number }): Atendente {
    const [c, s] = [Math.cos(p.ang), Math.sin(p.ang)];
    const no = (u: number, v: number): [number, number] => [p.x + c * u - s * v, p.z + s * u + c * v];
    const caixa = (u0: number, u1: number, v0: number, v1: number): Caixa => {
      const [x, z] = no((u0 + u1) / 2, (v0 + v1) / 2);
      return { x, z, rumo: -p.ang, hx: (u1 - u0) / 2, hz: (v1 - v0) / 2 };
    };
    const [g0, g1, h0, h1] = PINTURA.galpao;
    const fixas =
      l.id === PINTURA.id
        ? [caixa(g0, g0 + 0.16, h0, h1), caixa(g0, g1, h0, h0 + 0.16), caixa(g0, g1, h1 - 0.16, h1), caixa(g0, g1 - 2.6, PINTURA.meio, PINTURA.meio + 0.16), ...[h0 + 0.1, PINTURA.meio + 0.08, h1 - 0.1].map((v) => caixa(g1 - 0.14, g1 + 0.1, v - 0.12, v + 0.12))]
        : [caixa(-6, 0, -6, 6)];
    return new Atendente(
      l.nome,
      [...no(...l.casa), Math.atan2(c, s)],
      [...fixas, ...murosPerto(this.m.data, p.x, p.z, 16)],
      () => {
        const q = freguesLook({ nome: l.nome, jeito: 'senhor' });
        q.outfit = { ...q.outfit, ...FARDA(...l.camisa), cap: l.camisa[0] };
        return q;
      },
      this.m,
    );
  }

  // ------------------------------------------------------------ quem pode ser atendido

  private em(o: Uma, x: number, z: number): [number, number] {
    const [dx, dz] = [x - o.x, z - o.z];
    const [c, s] = [Math.cos(o.ang), Math.sin(o.ang)];
    return [dx * c + dz * s, -dx * s + dz * c];
  }
  private no(o: Uma, u: number, v: number): [number, number] {
    const [c, s] = [Math.cos(o.ang), Math.sin(o.ang)];
    return [o.x + c * u - s * v, o.z + s * u + c * v];
  }

  private naOficina(v: Vehicle): Uma | null {
    if (!naRua(v) || Math.abs(v.speed) > 0.35) return null;
    const c = v.position;
    return (
      this.todas.find((o) => {
        if (Math.hypot(c.x - o.x, c.z - o.z) > 20) return false;
        const [u, w] = this.em(o, c.x, c.z);
        const [u0, u1, v0, v1] = o.l.area;
        return u > u0 && u < u1 && w > v0 && w < v1;
      }) ?? null
    );
  }

  private temOQueFazer(o: Uma, v: Vehicle): boolean {
    return o.l.id === PINTURA.id ? pintavel(v) : naRua(v) && (v.dano > 0.03 || v.risco > 0.03 || v.batidas.length > 0);
  }

  private parados(o: Uma): Vehicle[] {
    const d = (v: Vehicle) => v.position.distanceTo(o.f.casa);
    return this.m.garage.list.filter((v) => this.naOficina(v) === o && this.temOQueFazer(o, v)).sort((a, b) => b.dano - a.dano || d(a) - d(b));
  }

  private acao(o: Uma, v: Vehicle, comNome = false): Action | null {
    if (!this.temOQueFazer(o, v)) return null;
    const { hud, clock } = this.ctx;
    const pinta = o.l.id === PINTURA.id;
    if (!atende(o.s, clock)) return { label: pinta ? 'Pintura fechada' : 'Oficina fechada', run: () => hud.toast(`${o.s.nome}. ${quandoAbre(o.s, clock)}${pinta ? '' : ' A Pesadão, no sul da cidade, abre 24 horas.'}`, 6) };
    const nome = comNome ? `: ${v.name}` : '';
    return pinta ? { label: `Pintar${nome}`, run: () => this.pinta(o, v) } : { label: `Consertar${nome}`, run: () => this.oferece(o, v) };
  }

  private extra(v: Vehicle): Action | null {
    if (this.cena || ocupado() || !naRua(v)) return null;
    const o = this.naOficina(v);
    const a = o && this.acao(o, v);
    if (a) return a;
    if (v.quebrado && !v.empurrando && Math.abs(v.speed) < 0.5) return { label: 'Veículo quebrado: ver o que fazer', run: () => this.socorro(v) };
    return null;
  }

  // ------------------------------------------------------------ conserto e pintura

  private oferece(o: Uma, v: Vehicle): void {
    const { ctx } = this;
    const tudo = precoDoConserto(v);
    const motor = !v.tanque ? 'A corrente está boa' : v.quebrado ? 'O motor parou de vez' : v.dano > FUMACA ? 'O motor está fumaçando' : v.dano > 0.4 ? 'O motor está fraco' : v.dano > 0.1 ? 'O motor está gasto' : 'O motor está bom';
    const funda = Math.max(0, ...v.batidas.map((b) => b.d));
    const luz = v.feito.luzes.farois.length < v.feito.ficha.farois.length ? ', com farol quebrado' : '';
    const lata = funda > 0.1 ? `a lataria está ${funda > 0.22 ? 'toda' : 'bem'} amassada${luz}` : funda > 0.04 ? `tem amassado na lataria${luz}` : v.risco > 0.6 ? 'a lataria está toda amassada' : v.risco > 0.2 ? 'a lataria está arranhada' : v.risco > 0.03 ? 'tem uns riscos' : 'a lataria está boa';
    const minutos = 20 + Math.round((v.dano + v.risco) * 4) * 5;
    const meio = precoDoMotor(v);
    ctx.escolha.open(o.s.nome, `${o.f.nome}: "Dei uma olhada: ${motor.toLowerCase()} e ${lata}." Você tem ${brl(ctx.wallet.cents)}.`, [
      { nome: `Consertar tudo: ${brl(tudo)}`, detalhe: `${v.tanque ? 'Motor e lataria novinhos' : 'Tudo alinhado e sem riscos'}, em ${minutos} minutos`, botao: 'Fazer', faz: () => this.conserta(o, v, tudo, minutos, 0, 0) },
      ...(v.dano > MEIO + 0.12 && meio < tudo * 0.8 ? [{ nome: `Só o motor: ${brl(meio)}`, detalhe: 'Volta a puxar bem, mas continua gasto e arranhado', botao: 'Fazer', faz: () => this.conserta(o, v, meio, 20, MEIO, v.risco) }] : []),
    ]);
  }

  private prepara(o: Uma, v: Vehicle): void {
    const { camera } = this.m;
    if (v.empurrando) v.paraDeEmpurrar();
    o.f.mostra(true);
    this.onde = o;
    this.lente = { fov: camera.fov, near: camera.near };
  }

  private conserta(o: Uma, v: Vehicle, centavos: number, minutos: number, dano: number, risco: number): void {
    const { ctx, m } = this;
    if (this.cena || this.naOficina(v) !== o) return;
    if (!ctx.wallet.pay(centavos)) {
      ctx.hud.toast(`${o.f.nome}: "Aí num dá, macho. Junta mais um pouquinho."`, 5);
      return;
    }
    // já fica acertado: a cena só mostra
    const antes = { dano: v.dano, risco: v.risco, batidas: v.batidas };
    v.dano = dano;
    v.risco = risco;
    if (!risco) v.batidas = [];
    this.prepara(o, v);
    this.cena = new Conserto(ctx, { v, centavos, minutos, antes }, o.f, { cinema: m.cinema, camera: m.camera, fumaca: this.fumaca });
  }

  private pinta(o: Uma, v: Vehicle): void {
    const { ctx, m } = this;
    if (this.cena || this.naOficina(v) !== o) return;
    const dentro = v.driven;
    this.prepara(o, v);
    if (dentro) {
      // sai do veículo e espera perto das tintas
      v.leave();
      const [x, z] = this.no(o, 2.2, 2.4);
      ctx.player.teleport(new THREE.Vector3(x, m.data.heightAt(x, z) + 1, z));
      ctx.player.facing = Math.atan2(v.position.x - x, v.position.z - z);
    }
    const [g0, g1, h0] = PINTURA.galpao;
    this.cena = new Pintar(ctx, v, o.f, {
      cartela: this.cartela,
      cinema: m.cinema,
      camera: m.camera,
      fumaca: this.fumaca,
      ar: this.ar,
      // encostado na cartela da parede, fora da frente da câmera
      espera: o.f.chao(...this.no(o, -6.7, -0.4)),
      livre: (p) => {
        const [u, w] = this.em(o, p.x, p.z);
        if (u < g0 + 0.45 || (u < g1 + 0.4 && (w < h0 + 0.45 || w > PINTURA.meio - 0.3))) return false;
        return m.garage.list.every((q) => q === v || q.position.distanceTo(p) > Math.max(1, q.spec.half[0] + 0.4) + (q.spec.half[2] - q.spec.half[0]) * 0.6);
      },
    });
  }

  // ------------------------------------------------------------ quebrou na rua

  private socorro(v: Vehicle): void {
    const { ctx } = this;
    const c = v.position;
    const d = (o: Uma) => Math.hypot(o.x - c.x, o.z - c.z);
    const abertas = this.todas.filter((o) => o.l.id !== PINTURA.id && atende(o.s, ctx.clock)).sort((a, b) => d(a) - d(b));
    const perto = abertas[0];
    const pagar = (preco: number, texto: string, minutos: number, fim: () => void) => () => {
      if (ocupado()) return;
      if (!ctx.wallet.pay(preco)) {
        ctx.hud.toast('O dinheiro não dá. Ele fica guardado aqui até você juntar.', 5);
        return;
      }
      ocupa();
      ctx.hud.fade(texto, () => {
        ctx.clock.advance(minutos);
        fim();
      });
    };
    const longe = perto && (d(perto) < 950 ? `${Math.round(d(perto) / 10) * 10} metros` : `${(d(perto) / 1000).toFixed(1).replace('.', ',')} km`);
    ctx.escolha.open('O motor parou', `${perto ? `A oficina aberta mais perto é a ${perto.s.nome}, a ${longe}.` : 'As oficinas estão fechadas agora.'} O veículo não some: pode deixar aqui e voltar depois.`, [
      ...(v.empurravel ? [{ nome: 'Empurrar', detalhe: 'De graça, no braço, até a oficina', botao: 'Empurrar', faz: () => v.empurra() }] : []),
      { nome: `Remendo na hora: ${brl(REMENDO.preco)}`, detalhe: `Um mecânico vem de moto em ${REMENDO.minutos} minutos. Dá só para chegar na oficina.`, botao: 'Chamar', faz: pagar(REMENDO.preco, 'Esperando o mecânico...', REMENDO.minutos, () => {
        v.dano = REMENDO.dano;
        ctx.hud.toast('Pegou! Vai com calma até a oficina, que ainda sai fumaça.', 5);
      }) },
      ...(perto ? [{ nome: `Chamar o guincho: ${brl(GUINCHO.preco)}`, detalhe: `Leva você e o veículo até a ${perto.s.nome}`, botao: 'Chamar', faz: pagar(GUINCHO.preco, 'O guincho está levando...', GUINCHO.minutos, () => this.guincha(v, perto)) }] : []),
    ]);
  }

  /** Deixa o veículo na frente da oficina, num lugar livre, com o jogador. */
  private guincha(v: Vehicle, o: Uma): void {
    const { m, ctx } = this;
    if (v.empurrando) v.paraDeEmpurrar();
    m.chega(o.x, o.z);
    const { u, ao } = o.l.vaga;
    const poe = (w: number): void => {
      const pra = ao ? v.spec.half[0] + 0.2 : v.spec.half[2] - (v.spec.centro ?? 0);
      const [x, z] = this.no(o, u + pra, w);
      const rumo = ao ? -o.ang : Math.atan2(-Math.cos(o.ang), -Math.sin(o.ang));
      v.place(new THREE.Vector3(x, m.data.heightAt(x, z) + 0.08, z), rumo);
    };
    const meio = o.l.id === PINTURA.id ? -3.1 : 0;
    const vagas = o.l.id === PINTURA.id ? [meio, meio - 1, meio + 1] : [0, -2.6, 2.6, -5.2, 5.2, -7.8, 7.8];
    poe(vagas.find((w) => (poe(w), !v.batendo)) ?? vagas[0]);
    v.syncVisual(0);
    if (!v.driven) {
      const p = o.f.naJanela(v);
      ctx.player.teleport(p.setY(p.y + 1));
    }
    ctx.hud.toast(`${o.f.nome}: "Chegou mais um! Deixa eu ver o que foi."`, 5);
  }

  // ------------------------------------------------------------ a cada quadro

  /** Fumaça saindo do motor de quem está ruim. */
  private solta(dt: number, p: THREE.Vector3): void {
    this.bafo -= dt;
    if (this.bafo > 0) return;
    this.bafo = 0.09;
    for (const v of this.m.garage.list) {
      if (v.dano < FUMACA || (!v.driven && !v.quebrado) || v.position.distanceToSquared(p) > 3600) continue;
      const k = (v.dano - FUMACA) / (1 - FUMACA);
      // quebrado e largado, só um fiapo
      if (Math.random() > (v.driven ? 0.35 + 0.65 * k : 0.22)) continue;
      const motor = motorDe(v).p;
      const de = v.group.localToWorld(motor.setY(motor.y + 0.12).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.3)));
      const vai = v.forward().multiplyScalar(v.speed * 0.45).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.9 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4));
      const g = Math.round(150 - 105 * k).toString(16).padStart(2, '0');
      this.fumaca.solta(de, vai, { de: 0.2, ate: 1 + k * 0.8, vida: 1.5 + k * 0.9, cor: `#${g}${g}${g}`, alfa: 0.26 + 0.24 * k });
    }
  }

  update(dt: number, input: Input, dia: number): void {
    const { ctx, m } = this;
    const p = ctx.player.root.position;
    const h = ctx.clock.hour;
    this.placas.visible = Math.hypot(p.x - PINTURA.x, p.z - PINTURA.z) < LONGE;
    this.placas.material.emissiveIntensity = h < 5.6 || h > 17.7 ? 0.5 : 0.04;
    this.solta(dt, p);
    this.fumaca.update(dt, dia);
    for (const o of this.todas) {
      const { f } = o;
      const cena = !!this.cena && this.onde === o;
      f.mostra(cena || (Math.hypot(p.x - o.x, p.z - o.z) < GENTE && atende(o.s, ctx.clock)));
      if (cena || !f.modelo?.group.visible) continue;
      const v = m.garage.driving;
      const aqui = v && !v.empurrando && !ctx.player.emCena && this.naOficina(v) === o && this.temOQueFazer(o, v) ? v : null;
      if (aqui) {
        const olha = () => f.olha(Math.atan2(aqui.position.x - f.pos.x, aqui.position.z - f.pos.z));
        if (o.veio !== aqui) {
          f.vai(f.naJanela(aqui));
          ctx.hud.toast(o.l.id === PINTURA.id ? `${f.nome}: "Opa! Vai mudar a cor?"` : `${f.nome}: "${aqui.quebrado || aqui.dano > FUMACA ? 'Vixe! Esse aí tá pedindo socorro.' : 'Diga aí! Quer que eu dê uma olhada?'}"`, 4);
        } else if (f.chegou) olha();
      } else if (f.chegou && f.pos.distanceTo(f.casa) > 0.3) f.descansa();
      o.veio = aqui;
      f.update(dt);
    }
    if (!this.cena) return;
    const teclas = this.cartela.aberta ? ['Escape'] : ['Space', 'Enter', 'Escape', 'KeyE'];
    if (teclas.some((k) => input.apertou(k))) this.cena.pula();
    this.cena.update(dt);
    if (this.cena.acabou) this.cena = null;
  }

  /** Durante a cena, a câmera é dela. Devolve se foi. */
  camera(dt: number): boolean {
    if (this.cena && !this.cena.acabou) {
      this.cena.camera(dt);
      return true;
    }
    if (!this.lente.fov) return false;
    const c = this.m.camera;
    c.fov = this.lente.fov;
    c.near = this.lente.near;
    c.updateProjectionMatrix();
    this.lente.fov = 0;
    return true;
  }

  /** Outro jogo vai começar (ou voltar do salvo): a cena acaba já. */
  larga(): void {
    this.cena?.pula();
    this.cena = null;
  }
}
