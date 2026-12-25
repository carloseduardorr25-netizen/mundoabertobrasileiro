import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import type { LoopSound } from '../../core/Audio';
import type { Input } from '../../core/Input';
import type { Action } from '../../interaction/Interaction';
import type { Cinema } from '../../ui/Cinema';
import type { Garage, Vehicle } from '../../vehicles/Vehicle';
import type { CityData } from '../city/CityData';
import { conversa, ocupa, ocupado } from '../comercio/util';
import type { CtxServico } from '../servicos/Planta';
import { atende, type Servico } from '../servicos/dados';
import { Abastecer } from './Abastecer';
import { TOTEM_ALTO, pisoDaLoja } from './desenho';
import { Frentista } from './Frentista';
import { BOMBA, BOMBAS, ILHA, POSTOS, TETO, doMundo, noPosto, type Posto } from './dados';
import { chave, guardados, type Bico } from './mangueira';
import { FOLHA, folhaDosPostos, malhaDasPlacas, type Placa } from './pintura';

/** Até onde as placas e as mangueiras são desenhadas, e até onde o frentista aparece. */
const LONGE = 230;
const PERTO = 60;
const GENTE = 45;
/** Sem gasolina na rua: o galão (litros e preço) e o guincho. */
const GALAO = { litros: 5, preco: 1200, minutos: 20 };
const GUINCHO = { preco: 2500, minutos: 35 };
const FALAS = ['A gasolina tá pela hora da morte!', 'Quer que olhe a água e o óleo?', 'Encosta aí do lado da bomba que eu já vou.', 'Hoje passou foi carro aqui, viu?', 'Pneu murcho gasta mais. O ar é de graça!'];

interface Um {
  p: Posto;
  s: Servico;
  f: Frentista;
  placas: THREE.Mesh;
  mangueiras: THREE.Mesh | null;
  ilhaY: number[];
  usando: string | null;
}

export interface MundoDosPostos {
  data: CityData;
  scene: THREE.Scene;
  garage: Garage;
  lista: Servico[];
  cinema: Cinema;
  camera: THREE.PerspectiveCamera;
  /** Deixa a cidade pronta em volta de um lugar (guincho). */
  chega: (x: number, z: number) => void;
}

/** Os cinco postos funcionando: frentistas, abastecimento e a ajuda para quem ficou sem gasolina. */
export class Postos {
  private postos: Um[];
  private cena: Abastecer | null = null;
  private motor: LoopSound;
  private mat: THREE.MeshLambertMaterial;
  private veio: Vehicle | null = null;
  private lente = { fov: 0, near: 0 };

  constructor(
    private ctx: CtxServico,
    private m: MundoDosPostos,
  ) {
    const mapa = folhaDosPostos();
    this.mat = new THREE.MeshLambertMaterial({ map: mapa, emissiveMap: mapa, emissive: '#ffffff', emissiveIntensity: 0 });
    this.motor = ctx.audio.loop('fan', new THREE.Vector3(), 0.5, 16);
    this.motor.gain = 0;
    this.postos = POSTOS.flatMap((p, i) => {
      const s = m.lista.find((q) => q.id === p.id);
      if (!s) return [];
      const um: Um = { p, s, f: new Frentista(p, m), placas: this.placas(p, i), mangueiras: null, ilhaY: p.ilhas.map((v) => m.data.heightAt(...noPosto(p, 0, v)) + ILHA.alto), usando: null };
      const pos = um.f.pos;
      const papo = conversa(ctx, um.f.nome, FALAS);
      const item = ctx.ix.add({
        name: `Frentista ${um.f.nome}`,
        pos: new THREE.Vector3(),
        radius: 1.7,
        actions: () => {
          if (this.cena || ocupado() || !um.f.modelo?.group.visible || ctx.player.anchor || ctx.player.carregando) return [];
          const v = this.parados(um)[0];
          return [...(v ? [this.acaoDeAbastecer(um, v)] : []), { label: 'Conversar / trabalho', run: () => ctx.oficios?.conversa('frentista', { s, chefe: um.f.nome, onde: () => um.f.pos }, p.nome, papo) }];
        },
      });
      ctx.ix.onUpdate(() => item.pos.copy(pos).setY(pos.y + 1.2));
      return [um];
    });
    m.garage.extra = (v) => this.extra(v);
  }

  /** Há uma cena de cinema passando? */
  get filmando(): boolean {
    return !!this.cena;
  }

  // ------------------------------------------------------------ desenho

  private placas(p: Posto, i: number): THREE.Mesh {
    const { data } = this.m;
    const L: Placa[] = [];
    const poe = (r: Placa[0], u: number, v: number, y: number, giro: number, w: number, h: number) => {
      const [x, z] = noPosto(p, u, v);
      L.push([r, new THREE.Vector3(x, y, z), p.ang + giro, w, h]);
    };
    const chao = (u: number, v: number) => data.heightAt(...noPosto(p, u, v));
    const PI = Math.PI;
    // totem, dos dois lados
    const [tu, tv] = p.totem;
    const ty = chao(tu, tv);
    for (const s of [0, PI]) poe(FOLHA.totem(i), tu + Math.cos(s) * 0.14, tv, ty + (1.95 + TOTEM_ALTO) / 2, s, 1.9, TOTEM_ALTO - 2);
    // o nome na testeira, nos quatro lados
    const Y = chao(0, 0) + TETO.alto + 0.24 + (TETO.testeira - 0.24) / 2;
    const h = TETO.testeira - 0.3;
    for (const s of [0, PI]) poe(FOLHA.nome(i), Math.cos(s) * (p.d / 2 + 0.012), 0, Y, s, h * 6.7, h);
    for (const s of [1, -1]) poe(FOLHA.nome(i), 0, s * (p.w / 2 + 0.012), Y, (s * PI) / 2, h * 6.7, h);
    // visores e o aviso de não fumar em cada bomba
    for (const v0 of p.ilhas) for (const q of BOMBAS) for (const s of [0, PI]) {
      const y = chao(0, v0) + ILHA.alto;
      poe(FOLHA.visor(i), Math.cos(s) * (BOMBA.u - 0.016), v0 + q, y + 1.22, s, 0.54, 0.34);
      poe(FOLHA.fumo, Math.cos(s) * (BOMBA.u + 0.018), v0 + q + 0.22, y + 0.79, s, 0.24, 0.12);
    }
    const { loja } = p;
    const ly = pisoDaLoja(data, p);
    const lu = loja.u + loja.d / 2;
    if (loja.grande) {
      poe(FOLHA.loja, lu + 0.365, loja.v, ly + 3.1 + 0.16, 0, 2.14, 0.32);
      poe(FOLHA.gelo, lu + 0.83, loja.v - loja.w / 2 + 1.15, ly + 0.55, 0, 1.06, 0.5);
    } else poe(FOLHA.lojinha, lu + 0.365, loja.v, ly + 2.75 + 0.16, 0, 1.68, 0.32);
    const [au, av] = p.ar;
    poe(FOLHA.ar, au + 0.13, av - 0.48, chao(au, av) + 0.86, 0, 0.27, 0.05);
    const mesh = new THREE.Mesh(malhaDasPlacas(L), this.mat);
    mesh.name = 'placas do posto';
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = true;
    this.m.scene.add(mesh);
    return mesh;
  }

  private refazMangueiras(um: Um, menos: string | null): void {
    um.mangueiras?.removeFromParent();
    um.mangueiras?.geometry.dispose();
    um.usando = menos;
    um.mangueiras = guardados(um.p, um.ilhaY, menos);
    this.m.scene.add(um.mangueiras);
  }

  // ------------------------------------------------------------ quem pode abastecer

  /** Lugar do tanque no mundo. */
  private tanque(v: Vehicle): THREE.Vector3 {
    return new THREE.Vector3(...v.tanque!.p).applyAxisAngle(new THREE.Vector3(0, 1, 0), v.heading).add(v.position);
  }

  /** O posto em que este veículo está parado, ao alcance de uma bomba. */
  private noPosto(v: Vehicle): { um: Um; bico: Bico } | null {
    if (!v.tanque || Math.abs(v.speed) > 0.35) return null;
    const c = v.position;
    for (const um of this.postos) {
      const { p } = um;
      if (Math.hypot(c.x - p.x, c.z - p.z) > 24) continue;
      const t = this.tanque(v);
      const [u, w] = doMundo(p, t.x, t.z);
      const [cu] = doMundo(p, c.x, c.z);
      let melhor: Bico | null = null;
      let perto = 5.4;
      for (const [ilha, v0] of p.ilhas.entries()) for (const [bomba, q] of BOMBAS.entries()) {
        const d = Math.hypot(u, w - v0 - q);
        if (d < perto) {
          perto = d;
          melhor = { ilha, bomba, lado: cu >= 0 ? 1 : -1 };
        }
      }
      if (melhor) return { um, bico: melhor };
    }
    return null;
  }

  private parados(um: Um): Vehicle[] {
    return this.m.garage.list.filter((v) => this.noPosto(v)?.um === um).sort((a, b) => a.cheio - b.cheio);
  }

  private aberto(um: Um): boolean {
    return atende(um.s, this.ctx.clock);
  }

  private acaoDeAbastecer(um: Um, v: Vehicle): Action {
    const { hud } = this.ctx;
    if (!this.aberto(um)) return { label: 'Posto fechado', run: () => hud.toast('O posto está fechado agora. O Posto Oeste abre 24 horas.', 5) };
    if (v.cheio > 0.985) return { label: 'Tanque cheio', run: () => hud.toast(`${um.f.nome}: "Esse aí tá cheio até a tampa!"`, 4) };
    return { label: 'Abastecer', run: () => this.oferece(um, v) };
  }

  private extra(v: Vehicle): Action | null {
    if (this.cena || !v.tanque || ocupado()) return null;
    const aqui = this.noPosto(v);
    if (aqui) return this.acaoDeAbastecer(aqui.um, v);
    if (v.seco && !v.empurrando && Math.abs(v.speed) < 0.5) return { label: 'Sem gasolina: ver o que fazer', run: () => this.socorro(v) };
    return null;
  }

  private oferece(um: Um, v: Vehicle): void {
    const { ctx } = this;
    const t = v.tanque!;
    const preco = t.diesel ? um.p.diesel : um.p.gasolina;
    const falta = t.litros - v.litros;
    const cheio = Math.max(5, Math.round((falta * preco) / 5) * 5);
    const l = (n: number) => `${n.toFixed(1).replace('.', ',')} L`;
    const opcoes = [500, 1000, 2000].filter((c) => c < cheio - 20).map((c) => ({ nome: brl(c), detalhe: `${l(c / preco)} de ${t.diesel ? 'diesel' : 'gasolina'}`, botao: 'Pôr', faz: () => this.comeca(um, v, c, c / preco, preco) }));
    ctx.escolha.open(`${um.p.nome} · ${t.diesel ? 'diesel' : 'gasolina'} ${brl(preco)} o litro`, `${um.f.nome}: "Quanto vai ser?" Tem ${l(v.litros)} no tanque e cabem ${l(t.litros)}. Você tem ${brl(ctx.wallet.cents)}.`, [
      ...opcoes,
      { nome: `Completar: ${brl(cheio)}`, detalhe: `${l(falta)}, até a tampa`, botao: 'Pôr', faz: () => this.comeca(um, v, cheio, falta, preco) },
    ]);
  }

  private comeca(um: Um, v: Vehicle, centavos: number, litros: number, preco: number): void {
    const { ctx, m } = this;
    const aqui = this.noPosto(v);
    if (this.cena || !aqui) return;
    if (!ctx.wallet.pay(centavos)) {
      ctx.hud.toast(`${um.f.nome}: "Aí não dá, tá faltando dinheiro. Põe um pouco menos."`, 5);
      return;
    }
    // já fica acertado: a cena só mostra
    v.litros = Math.min(v.tanque!.litros, v.litros + litros);
    if (v.empurrando) v.paraDeEmpurrar();
    um.f.mostra(true);
    this.lente = { fov: m.camera.fov, near: m.camera.near };
    this.cena = new Abastecer(ctx, { posto: um.p, v, bico: aqui.bico, litros, preco, centavos }, um.f, {
      cinema: m.cinema,
      camera: m.camera,
      motor: this.motor,
      ilhaY: um.ilhaY[aqui.bico.ilha],
      usaBico: (b) => this.refazMangueiras(um, b && chave(b)),
    });
  }

  // ------------------------------------------------------------ sem gasolina na rua

  private socorro(v: Vehicle): void {
    const { ctx } = this;
    const t = v.tanque!;
    const perto = this.maisPerto(v);
    const d = Math.hypot(perto.p.x - v.position.x, perto.p.z - v.position.z);
    const por = Math.min(GALAO.litros, t.litros * 0.7);
    const galao = Math.round((GALAO.preco * (0.45 + 0.55 * (por / GALAO.litros))) / 50) * 50;
    const pagar = (preco: number, texto: string, minutos: number, fim: () => void) => () => {
      if (ocupado()) return;
      if (!ctx.wallet.pay(preco)) {
        ctx.hud.toast('O dinheiro não dá. O jeito é empurrar até o posto.', 5);
        return;
      }
      ocupa();
      ctx.hud.fade(texto, () => {
        ctx.clock.advance(minutos);
        fim();
      });
    };
    ctx.escolha.open('Acabou a gasolina', `O posto mais perto é o ${perto.p.nome}, a ${d < 950 ? `${Math.round(d / 10) * 10} metros` : `${(d / 1000).toFixed(1).replace('.', ',')} km`}. O veículo não some: pode deixar aqui e voltar depois.`, [
      ...(v.empurravel ? [{ nome: 'Empurrar', detalhe: 'De graça, no braço. Encoste do lado da bomba.', botao: 'Empurrar', faz: () => v.empurra() }] : []),
      { nome: `Pedir um galão: ${brl(galao)}`, detalhe: `Um rapaz traz ${por.toFixed(0)} litros em ${GALAO.minutos} minutos`, botao: 'Pedir', faz: pagar(galao, 'Esperando o galão...', GALAO.minutos, () => {
        v.litros = Math.min(t.litros, v.litros + por);
        ctx.hud.toast('Chegou o galão! Dá para rodar até o posto.', 5);
      }) },
      { nome: `Chamar o guincho: ${brl(GUINCHO.preco)}`, detalhe: `Leva você e o veículo até o ${perto.p.nome}`, botao: 'Chamar', faz: pagar(GUINCHO.preco, 'O guincho está levando...', GUINCHO.minutos, () => this.guincha(v, perto)) },
    ]);
  }

  private maisPerto(v: Vehicle): Um {
    const c = v.position;
    const d = (u: Um) => Math.hypot(u.p.x - c.x, u.p.z - c.z);
    return this.postos.filter((u) => this.aberto(u)).sort((a, b) => d(a) - d(b))[0] ?? this.postos[0];
  }

  /** Deixa o veículo encostado numa bomba livre, com o jogador. */
  private guincha(v: Vehicle, um: Um): void {
    const { m, ctx } = this;
    const { p } = um;
    if (v.empurrando) v.paraDeEmpurrar();
    m.chega(p.x, p.z);
    const u = ILHA.u + 0.7 + v.spec.half[0];
    const vagas = p.ilhas.flatMap((v0) => [1, -1].map((s): [number, number] => [s * u, v0]));
    const livre = vagas.find(([a, b]) => {
      return m.garage.list.every((q) => {
        const [qu, qv] = doMundo(p, q.position.x, q.position.z);
        const atravessado = Math.abs(Math.sin(q.heading + p.ang)) > 0.5;
        const [hu, hv] = atravessado ? [q.spec.half[2], q.spec.half[0]] : [q.spec.half[0], q.spec.half[2]];
        return q === v || Math.abs(qu - a) > hu + v.spec.half[0] + 0.3 || Math.abs(qv - b) > hv + v.spec.half[2] + 0.4;
      });
    }) ?? vagas[0];
    const [x, z] = noPosto(p, ...livre);
    // (com o tanque para o lado da bomba)
    const rumo = -p.ang + (Math.sign(v.tanque!.p[0] || -1) * livre[0] > 0 ? 0 : Math.PI);
    v.place(new THREE.Vector3(x, m.data.heightAt(x, z) + 0.06, z), rumo);
    v.syncVisual(0);
    if (!v.driven) ctx.player.teleport(um.f.naJanela(v).setY(m.data.heightAt(x, z) + 1));
    ctx.hud.toast(`${um.f.nome}: "Encostou! Quanto vai ser?"`, 5);
  }

  // ------------------------------------------------------------ a cada quadro

  update(dt: number, input: Input): void {
    const { ctx, m } = this;
    const p = ctx.player.root.position;
    const h = ctx.clock.hour;
    this.mat.emissiveIntensity = h < 5.6 || h > 17.7 ? 0.55 : 0.06;
    let veio: Vehicle | null = null;
    for (const um of this.postos) {
      const d = Math.hypot(p.x - um.p.x, p.z - um.p.z);
      um.placas.visible = d < LONGE;
      if (d < PERTO && !um.mangueiras) this.refazMangueiras(um, null);
      if (um.mangueiras) um.mangueiras.visible = d < PERTO;
      const cena = this.cena?.p.posto === um.p;
      um.f.mostra(cena || (d < GENTE && this.aberto(um)));
      if (cena || !um.f.modelo?.group.visible) continue;
      // parou do lado da bomba: ele vem até a janela
      const v = m.garage.driving;
      const chegou = v && !v.empurrando && !ctx.player.emCena && this.noPosto(v)?.um === um ? v : null;
      if (chegou) {
        veio = chegou;
        if (this.veio !== chegou) {
          um.f.vai(um.f.naJanela(chegou));
          if (chegou.cheio < 0.985) ctx.hud.toast(`${um.f.nome}: "${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}! Vai abastecer?"`, 4);
        } else if (um.f.chegou) um.f.olha(Math.atan2(chegou.position.x - um.f.pos.x, chegou.position.z - um.f.pos.z));
      } else if (this.veio && um.f.chegou && um.f.pos.distanceTo(um.f.casa) > 0.3) um.f.descansa();
      else if (um.f.chegou && um.f.pos.distanceTo(um.f.casa) > 0.3) um.f.descansa();
      um.f.update(dt);
    }
    this.veio = veio;
    if (!this.cena) return;
    if (['Space', 'Enter', 'Escape', 'KeyE'].some((k) => input.apertou(k))) this.cena.pula();
    this.cena.update(dt);
    if (this.cena.acabou) this.cena = null;
  }

  /** Durante a cena, a câmera é dela. Devolve se foi. */
  camera(dt: number): boolean {
    if (this.cena) {
      this.cena.camera(dt);
      return true;
    }
    if (this.lente.fov) {
      const c = this.m.camera;
      c.fov = this.lente.fov;
      c.near = this.lente.near;
      c.updateProjectionMatrix();
      this.lente.fov = 0;
      return true;
    }
    return false;
  }

  /** Outro jogo vai começar (ou voltar do salvo): a cena acaba já. */
  larga(): void {
    this.cena?.pula();
    this.cena = null;
  }
}
