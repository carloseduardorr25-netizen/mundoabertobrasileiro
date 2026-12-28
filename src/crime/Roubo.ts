import * as THREE from 'three';
import type { Action, Interactable } from '../interaction/Interaction';
import { freguesLook } from '../world/comercio/gente';
import { sorteia } from '../world/comercio/util';
import { casasComPorta } from '../world/city/portas';
import { Cena, PORTA_ABERTA, arrancado, comPuxao } from '../vehicles/embarque';
import { MODELOS } from '../vehicles/catalogo';
import type { NomeFeito } from '../vehicles/oficina';
import { novoVeiculo } from '../vehicles/novo';
import type { Carro, Parado } from '../vehicles/Transito';
import type { Vehicle } from '../vehicles/Vehicle';
import { Alguem } from './Alguem';
import type { Crime } from './Crime';
import { ALVOS, FALAS, sorteiaReacao, type Alvo, type Reacao } from './dados';
import { GestoDoJogador } from './Gesto';

/** Ninguém tira o motorista destes (cheios de gente, ou socorrendo alguém). */
const NAO_DA = new Set<NomeFeito>(['circular', 'escolar', 'ambulancia', 'bombeiros']);
/** O que aparece parado no meio-fio, e de que cores. */
const PARADOS: [NomeFeito, number, string[]][] = [
  ['unico', 24, ['#e8e3d6', '#a7abad', '#1d1f22', '#8c1c1a', '#2a4a7a']],
  ['golaco', 20, ['#e8e3d6', '#3b7a3a', '#1d1f22', '#a01818', '#a7abad']],
  ['fusca', 18, ['#c9b88f', '#2f6ea5', '#e8e5dc', '#7a9a6a', '#b8562a']],
  ['opalino', 8, ['#1d1f22', '#8c1c1a', '#c9b88f', '#6b4a2b']],
  ['kombosa', 8, ['#e8e5dc', '#2f6ea5']],
  ['titania125', 12, ['#a01818', '#1f3f8f', '#1a1a1c']],
  ['popinha', 8, ['#a01818', '#2e6b46']],
];
const COMUM: Alvo = { vidro: [2, 4], alarme: 0.2, pinos: 4 };
export const alvoDe = (n: NomeFeito): Alvo => ALVOS[n] ?? COMUM;
const moto = (n: NomeFeito) => MODELOS[n].kind === 'moto';
/** Quantos veículos roubados ficam guardados; o mais antigo a polícia recupera. */
const GUARDA = 3;

/** Quem perdeu o veículo: arrancado do banco, levanta e reage. */
class Vitima {
  private fase: 'cena' | 'chao' | 'age' = 'cena';
  private t = 0;
  private murro = 0;
  private bateu = false;
  acertou = 0;
  levou = 0;
  avisou = false;
  some = false;
  readonly pontaria: Interactable;

  constructor(
    private r: Roubo,
    readonly q: Alguem,
    private cena: Cena,
    readonly reacao: Reacao,
    private solta: () => boolean,
    private policial: boolean,
  ) {
    q.cena = (dt) => {
      const { acabou } = this.cena.passa(this.solta() ? dt : 0);
      this.cena.poe(q.raiz, q.corpo, q.modelo, dt);
      if (!acabou) return;
      const p = this.cena.chao();
      q.soltaDaCena();
      q.a.poe(p.x, p.z, this.cena.olhaAgora);
      q.a.olha = this.cena.olhaAgora;
      q.y = r.c.m.city.data.pisoEm(p.x, p.z);
      q.a.faz('cai', 0.35);
      q.mostra(0);
      this.fase = 'chao';
    };
    this.pontaria = r.c.ctx.ix.add({ name: q.nome, pos: new THREE.Vector3(0, -99, 0), radius: 1.5, actions: () => (this.brigando && r.pode() ? [{ label: 'Empurrar', run: () => r.empurra(this) }] : []) });
  }

  /** Já está de pé, reagindo. */
  get pronta(): boolean {
    return this.fase === 'age';
  }
  /** Outra parte do jogo cuida dele daqui em diante. */
  larga(): Alguem {
    this.r.c.ctx.ix.tira(this.pontaria);
    return this.q;
  }

  get brigando(): boolean {
    return this.fase === 'age' && this.reacao === 'briga' && !this.some && this.levou < 3;
  }

  update(dt: number): boolean {
    const { q, r } = this;
    const { ctx } = r.c;
    const eu = ctx.player.feet();
    this.t += dt;
    if (this.fase === 'chao' && q.a.livre) {
      this.fase = 'age';
      this.t = 0;
      if (this.policial) {
        // policial não reage como os outros: vai atrás
        ctx.ix.tira(this.pontaria);
        r.c.policia.recebe(q);
        return false;
      }
      if (this.reacao === 'arma') {
        // bem raro: ele puxa uma arma da cintura
        r.c.arsenal.gente.recebe(this.larga(), 'atira');
        return false;
      }
    }
    if (this.fase === 'age') this.age(dt, eu);
    q.update(dt);
    this.pontaria.pos.set(q.x, q.y + 1.1, q.z);
    const longe = q.longe(eu);
    const { transito } = r.c.m;
    if (this.fase === 'age' && (longe > 90 || (longe > 28 && transito.escondido(q.x, q.z)) || (this.some && longe > 20 && this.t > 12 && transito.escondido(q.x, q.z)))) {
      this.fim();
      return false;
    }
    return true;
  }

  private age(dt: number, eu: THREE.Vector3): void {
    const { q, r } = this;
    const { player } = r.c.ctx;
    const daqui = Math.atan2(q.x - eu.x, q.z - eu.z);
    const longe = q.longe(eu);
    if (this.reacao === 'rende' && !this.some) {
      // mãos para o alto, andando de costas; quando sobra espaço, vai embora
      q.a.base = 'rende';
      q.olhaPara(eu);
      if (longe < 5 && this.t > 1.4) q.corre(daqui, 1.0);
      else q.para();
      q.a.olha = daqui + Math.PI;
      if (this.t > 5 || longe > 9) this.vaiEmbora();
      return;
    }
    if (this.brigando) {
      const doCarro = r.c.m.garage.driving;
      if (longe > 14 || (doCarro && Math.abs(doCarro.speed) > 3)) return this.vaiEmbora();
      if (this.acertou >= 4) return void (q.para(), (q.a.base = 'parado'));
      q.a.base = 'guarda';
      q.olhaPara(eu);
      if (!q.a.livre) return void q.para();
      if (longe > 1.05) {
        q.vai(eu, 3.6, 0.95);
        this.murro = 0.55;
        this.bateu = false;
        return;
      }
      if (longe < 0.8) q.corre(daqui, 1.2);
      else q.para();
      this.murro -= dt;
      if (this.murro <= 0 && !this.bateu) {
        this.bateu = true;
        q.a.faz('soco');
        this.murro = -0.14;
      } else if (this.bateu && this.murro < -0.28) {
        this.bateu = false;
        this.murro = 1.05 + Math.random() * 0.5;
        if (longe < 1.3 && !player.anchor) {
          this.acertou++;
          r.apanha(this);
        }
      }
      return;
    }
    // corre: para longe de quem joga, olhando para trás de vez em quando
    q.a.base = 'parado';
    if (this.levou >= 3 && !this.some) this.vaiEmbora();
    q.corre(daqui, longe < 40 ? 5.2 : 3);
  }

  vaiEmbora(): void {
    this.some = true;
    this.t = 0;
  }
  fim(): void {
    this.r.c.ctx.ix.tira(this.pontaria);
    this.q.fim();
  }
}

/** Tirar o motorista, quebrar o vidro, abrir com a chave mestra, e os carros parados na rua. */
export class Roubo {
  readonly vitimas: Vitima[] = [];
  private puxao: { v: Vehicle; cena: Cena; ate: number; reacao: Reacao; policial: boolean } | null = null;
  private gestos: GestoDoJogador | null = null;
  private porta: { it: Interactable; c: Carro | null };
  private parado: { it: Interactable; p: Parado | null };
  private vidro = new Map<Parado, { falta: number; alarme: boolean }>();
  private alarmes = new Map<Parado | Vehicle, { t: number; som: number }>();
  private cacos: Cacos;
  private pensa = 0;
  private n = 0;
  /** Os que estão no meio-fio por nossa conta (os três do começo do jogo não saem sozinhos). */
  private meus = new Set<Parado>();
  /** Reação escolhida na marra (para testes e fotos). */
  forca: Reacao | null = null;

  constructor(readonly c: Crime) {
    const { ix } = c.ctx;
    this.cacos = new Cacos(c.ctx.b.scene);
    const p: Roubo['porta'] = (this.porta = { c: null, it: ix.add({ name: 'Motorista', pos: new THREE.Vector3(0, -99, 0), radius: 1.5, actions: () => (p.c && this.pode() ? [{ label: moto(p.c.nome) ? 'Tomar a moto' : 'Tirar o motorista', run: () => c.explica(() => p.c && this.tomaDe(p.c)) }] : []) }) });
    const e: Roubo['parado'] = (this.parado = { p: null, it: ix.add({ name: 'Carro parado', pos: new THREE.Vector3(0, -99, 0), radius: 1.5, actions: () => (e.p && this.pode() ? this.acoes(e.p) : []) }) });
  }

  pode(): boolean {
    const { player } = this.c.ctx;
    return !player.anchor && !player.carregando && !player.flying && !this.puxao && !this.gestos && this.c.livre();
  }

  // ------------------------------------------------------------ tirar o motorista

  /** O veículo do trânsito vira um veículo de verdade, com o motorista dentro, e começa a cena. */
  tomaDe(c: Carro): Vehicle | null {
    const { ctx, m } = this.c;
    if (!this.pode()) return null;
    const { nome, cor } = c;
    const onde = c.group.position.clone();
    const { rumo } = c;
    m.transito.tira(c);
    const v = this.nasce(nome, cor, onde, rumo, true);
    const { palco, roteiro } = v.roteiroDeEntrar();
    const tipo = moto(nome) ? 'moto' : roteiro.dura > 3 ? 'cabine' : 'porta';
    const t0 = PORTA_ABERTA[tipo];
    const cena = new Cena(palco, comPuxao(palco, roteiro, t0), false, { pes: ctx.player.root.position.clone(), rumo: ctx.player.facing });
    v.entraCom(cena);
    const policial = nome === 'viatura';
    const reacao = this.forca ?? sorteiaReacao(this.c.arsenal.podeAssaltar());
    const jeito = Math.random() < 0.8 ? 'moço' : 'senhor';
    const look = freguesLook({ nome: `motorista ${this.n}`, jeito });
    look.outfit = policial ? { ...look.outfit, shirt: '#59677c', stripe: '#1d2430', shorts: '#232a38', cap: '#1d2430', estampa: 'botoes', sandal: '#141414', calca: true, saia: false } : { ...look.outfit, shirt: c.roupa, stripe: c.roupa, cap: null, estampa: 'botoes', numero: undefined, calca: true, saia: false };
    const q = new Alguem(ctx, m.city.data, policial ? 'Policial' : 'Motorista', look, onde.x, onde.z, rumo, onde.y);
    const dele = new Cena(palco, arrancado(palco, v.spec.half[0], tipo === 'cabine' ? 0.7 : 0.2), false);
    const vit = new Vitima(this, q, dele, reacao, () => cena.hora >= t0 + 0.56 || !this.puxao, policial);
    q.update(0);
    this.vitimas.push(vit);
    this.puxao = { v, cena, ate: t0 + 1.2, reacao, policial };
    return v;
  }

  /** Põe na garagem um veículo que não era do jogador. */
  nasce(nome: NomeFeito, cor: string, pos: THREE.Vector3, rumo: number, quente: boolean, id?: string): Vehicle {
    const { garage } = this.c.m;
    const { roubados } = this.c;
    while (roubados.size >= GUARDA) {
      // (o carro da missão, por último)
      const livres = [...roubados.keys()].filter((q) => !q.driven);
      const velho = livres.find((q) => !this.c.bonde.usa(q)) ?? livres[0];
      if (!velho) break;
      const longe = velho.position.distanceTo(this.c.ctx.player.position) > 60;
      this.c.some(velho);
      if (longe) this.c.ctx.hud.toast(`A polícia achou o ${velho.modelo.nome} que você tinha largado.`, 4);
    }
    let k = 1;
    const qual = id ?? (() => { while (garage.list.some((q) => q.id === `roubado${k}`)) k++; return `roubado${k}`; })();
    const v = garage.add(novoVeiculo(this.c.ctx, { id: qual, modelo: nome, name: MODELOS[nome].nome, color: cor, pos, heading: rumo }));
    roubados.set(v, { quente, cor });
    this.n++;
    return v;
  }

  /** Este motorista deixa de ser cuidado aqui (levou um tiro). */
  entrega(v: Vitima): Alguem {
    this.vitimas.splice(this.vitimas.indexOf(v), 1);
    return v.larga();
  }

  // ------------------------------------------------------------ briga

  empurra(q: Vitima | null, oficial?: () => void): void {
    const { player, audio } = this.c.ctx;
    const eu = player.feet();
    const alvo = q?.q;
    const rumo = alvo ? Math.atan2(alvo.x - eu.x, alvo.z - eu.z) : player.facing;
    this.gestos = new GestoDoJogador(this.c.ctx, 'empurra', rumo, 0.5);
    oficial?.();
    if (!q || !alvo) return;
    q.levou++;
    audio.oneShot('pancada', alvo.pos);
    alvo.a.vu = Math.sin(rumo) * 5;
    alvo.a.vw = Math.cos(rumo) * 5;
    if (q.levou >= 3) {
      alvo.a.faz('cai');
      this.c.ctx.hud.toast(`Motorista: "${sorteia(['Tá bom, tá bom! Fica com o carro!', 'Isso não vai ficar assim, não!'])}"`, 3.5);
      this.c.atualizaQueixa();
    } else alvo.a.faz('leva');
  }

  /** Quem joga leva um soco: cambaleia; no quarto, cai. */
  apanha(q: Vitima): void {
    const { ctx } = this.c;
    const { player } = ctx;
    const eu = player.feet();
    const ang = Math.atan2(eu.x - q.q.x, eu.z - q.q.z);
    ctx.audio.oneShot('pancada', eu);
    ctx.needs?.add('energia', -3);
    // (murro machuca, mas não derruba ninguém de vez)
    if (this.c.arsenal.vida.agora > 22) this.c.arsenal.fere(5, q.q.pos);
    const cai = q.acertou >= 4;
    this.gestos?.larga();
    this.gestos = new GestoDoJogador(ctx, cai ? 'cai' : 'leva', ang + Math.PI, cai ? 1.5 : 0.55, () => {}, { ang, d: cai ? 0.7 : 0.45 });
    if (!cai) return;
    ctx.hud.toast('Motorista: "Fica aí no chão que a polícia já vem!"', 4);
    this.c.denuncia(q.q.pos, 4, true);
    q.vaiEmbora();
  }

  // ------------------------------------------------------------ carros parados

  private acoes(p: Parado): Action[] {
    const { wallet } = this.c.ctx;
    const chaves = wallet.count('chave_mestra');
    const l: Action[] = [];
    if (moto(p.nome)) l.push({ label: 'Ligar no tranco', run: () => this.c.explica(() => this.quebra(p)) });
    else l.push({ label: 'Quebrar o vidro', run: () => this.c.explica(() => this.quebra(p)) });
    if (chaves) l.push({ label: `Usar a chave mestra (${chaves})`, run: () => this.c.explica(() => this.destranca(p)) });
    return l;
  }

  private estado(p: Parado): { falta: number; alarme: boolean } {
    let e = this.vidro.get(p);
    const a = alvoDe(p.nome);
    if (!e) this.vidro.set(p, (e = { falta: Math.round(a.vidro[0] + Math.random() * (a.vidro[1] - a.vidro[0])), alarme: Math.random() < a.alarme }));
    return e;
  }
  /** Lugar no veículo parado (metros à esquerda, para cima e à frente). */
  private em(p: Parado, l: number, y: number, f: number): THREE.Vector3 {
    return new THREE.Vector3(l, y, f).applyMatrix4(p.m);
  }

  quebra(p: Parado): void {
    if (!this.pode()) return;
    const { ctx, m } = this.c;
    const e = this.estado(p);
    const { spec } = MODELOS[p.nome];
    const eu = ctx.player.feet();
    const lado = Math.sign((eu.x - p.onde.x) * Math.cos(p.rumo) - (eu.z - p.onde.z) * Math.sin(p.rumo)) || 1;
    const vidro = this.em(p, lado * spec.half[0] * 0.92, spec.seat.y + 0.42, spec.seat.z + 0.05);
    const rumo = Math.atan2(vidro.x - eu.x, vidro.z - eu.z);
    e.falta--;
    m.moradores?.assusta(p.onde.x, p.onde.z, 9);
    this.gestos = new GestoDoJogador(ctx, moto(p.nome) ? 'pe' : 'soco', rumo, moto(p.nome) ? 0.5 : 0.42, () => {
      if (!m.transito.estacionados.includes(p)) return;
      if (e.falta > 0) {
        ctx.audio.oneShot('pancada', vidro);
        ctx.hud.toast(e.falta > 1 ? 'O vidro nem trincou. Esse é dos fortes!' : 'O vidro trincou! Mais uma.', 2.2);
        if (e.alarme) this.dispara(p);
        this.c.denuncia(p.onde, 13);
        return;
      }
      const ehMoto = moto(p.nome);
      ctx.audio.oneShot(ehMoto ? 'ignite' : 'vidro', vidro);
      if (!ehMoto) this.cacos.voa(vidro, p.rumo, lado, m.city.data.pisoEm(vidro.x, vidro.z));
      const alarme = e.alarme;
      const v = this.leva(p);
      if (alarme) this.dispara(v);
      this.c.fez('furto', p.onde, 1);
    });
  }

  destranca(p: Parado): void {
    if (!this.pode()) return;
    const { ctx, m, tela } = this.c;
    const { pinos } = alvoDe(p.nome);
    tela.abreCom(MODELOS[p.nome].nome, pinos, !this.c.sabeAChave, (q) => ctx.audio.oneShot(q, ctx.player.position), (r) => {
      if (r === null) return;
      if (!r) {
        ctx.wallet.removeItem('chave_mestra');
        ctx.hud.toast('A chave mestra quebrou dentro da fechadura.', 4);
        if (this.estado(p).alarme) this.dispara(p);
        return;
      }
      this.c.sabeAChave = true;
      // (a chave gasta: às vezes ela não sai mais da fechadura)
      if (Math.random() < 0.34) {
        ctx.wallet.removeItem('chave_mestra');
        ctx.hud.toast('Abriu! Mas a chave mestra gastou e não presta mais.', 4);
      } else ctx.hud.toast('Abriu sem fazer barulho. Agora é sair de fininho.', 4);
      if (!m.transito.estacionados.includes(p)) return;
      this.leva(p);
      this.c.fez('furto', p.onde, 0.35);
    });
  }

  /** O carro parado vira um veículo que se dirige; quem joga entra nele. */
  private leva(p: Parado): Vehicle {
    const { m } = this.c;
    this.vidro.delete(p);
    this.alarmes.delete(p);
    this.meus.delete(p);
    m.transito.tiraParado(p);
    const v = this.nasce(p.nome, p.cor, p.onde.clone(), p.rumo, true);
    v.entra();
    return v;
  }
  private dispara(q: Parado | Vehicle): void {
    if (!this.alarmes.has(q)) this.alarmes.set(q, { t: 14, som: 0 });
    if ('pisca' in q) q.pisca = true;
  }

  /** Mantém carros parados no meio-fio das ruas em volta. */
  private povoa(): void {
    const { transito, city, garage } = this.c.m;
    const c = transito.camera.position;
    for (const p of [...this.meus]) {
      const d = Math.hypot(p.onde.x - c.x, p.onde.z - c.z);
      if (d < 230 && !(d > 130 && transito.escondido(p.onde.x, p.onde.z) && Math.random() < 0.02)) continue;
      this.meus.delete(p);
      this.vidro.delete(p);
      this.alarmes.delete(p);
      transito.tiraParado(p);
    }
    if (this.meus.size >= transito.parados) return;
    const { rede, data } = city;
    const Q = { x: 0, z: 0, hx: 0, hz: 1 };
    for (let n = 0; n < 5; n++) {
      const t = rede.trechos[Math.floor(Math.random() * rede.trechos.length)];
      const { via } = t;
      if (!via.calcada || via.pista < 5.4 || t.faixas > 1 || t.comp < 38 || /beco|ladeira|ponte/.test(via.tipo)) continue;
      const k = Math.random() < 0.5 ? 0 : 1;
      const d = 16 + Math.random() * (t.comp - 32);
      const [nome, , cores] = this.sorteiaParado();
      const { half } = MODELOS[nome].spec;
      // duas rodas na calçada, para o trânsito passar
      const fora = Math.max(via.pista / 2 + half[0] - (moto(nome) ? -0.25 : 0.42), via.pista / 4 + 1.55 + half[0]);
      if (via.largura / 2 - fora - half[0] < 0.75) continue;
      rede.em(t.id * 2 + k, d, fora, Q);
      const [x, z] = [Q.x, Q.z];
      const longe = Math.hypot(x - c.x, z - c.z);
      if (longe > 200 || !transito.escondido(x, z) || data.inPrototype(x, z) || data.outside(x, z, 10)) continue;
      const rumo = Math.atan2(Q.hx, Q.hz);
      if (rede.pontos.some((p) => Math.hypot(p.x - x, p.z - z) < 17)) continue;
      if (transito.estacionados.some((p) => p.onde.distanceTo(new THREE.Vector3(x, p.onde.y, z)) < 9) || garage.list.some((v) => Math.hypot(v.position.x - x, v.position.z - z) < 7)) continue;
      if (!this.semNada(x, z, rumo, half[0], half[2])) continue;
      const p = transito.poeParado(nome, sorteia(cores), x, z, rumo);
      if (p) this.meus.add(p);
      return;
    }
  }
  private sorteiaParado(): (typeof PARADOS)[number] {
    let r = Math.random() * PARADOS.reduce((s, q) => s + q[1], 0);
    return PARADOS.find((q) => (r -= q[1]) <= 0) ?? PARADOS[0];
  }
  /** Nem poste, nem árvore, nem porta de casa ou de serviço neste pedaço de calçada? */
  private semNada(x: number, z: number, rumo: number, hx: number, hz: number): boolean {
    const { data } = this.c.m.city;
    const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
    const dentro = (X: number, Z: number, folga: number) => {
      const [dx, dz] = [X - x, Z - z];
      return Math.abs(dx * c - dz * s) < hx + folga && Math.abs(dx * s + dz * c) < hz + folga;
    };
    for (const [key, b] of data.blocks) {
      const [ox, oz] = data.blockOrigin(...(key.split(',').map(Number) as [number, number]));
      if (x < ox - 8 || z < oz - 8 || x > ox + data.blockSize + 8 || z > oz + data.blockSize + 8) continue;
      for (const l of [b.props?.arvores ?? [], b.props?.postes ?? []]) for (let k = 0; k + 4 <= l.length; k += 4) if (dentro(ox + l[k] / 10, oz + l[k + 1] / 10, 0.45)) return false;
    }
    if (casasComPorta(data, x - 14, z - 14, x + 14, z + 14).some((h) => dentro(h.porta.x, h.porta.z, /garagem|portao/.test(h.fachada) ? 3.4 : 2))) return false;
    return !this.c.m.servicos.some((q) => q.portas.some((f) => dentro(f.x, f.z, 3)));
  }

  // ------------------------------------------------------------ cada quadro

  update(dt: number): void {
    const { ctx, m } = this.c;
    if (dt <= 0) return;
    if (this.gestos && !this.gestos.update(dt)) this.gestos = null;
    this.passaPuxao();
    for (const q of [...this.vitimas]) if (!q.update(dt)) this.vitimas.splice(this.vitimas.indexOf(q), 1);
    this.cacos.update(dt);
    for (const [q, a] of [...this.alarmes]) {
      a.t -= dt;
      a.som -= dt;
      const onde = 'onde' in q ? q.onde : q.position;
      if (a.som <= 0) (a.som = 0.5), ctx.audio.oneShot('alarme', onde);
      if (a.t > 0) continue;
      this.alarmes.delete(q);
      if ('pisca' in q) q.pisca = false;
    }
    this.pensa -= dt;
    if (this.pensa <= 0) {
      this.pensa = this.meus.size < m.transito.parados ? 0.25 : 1.5;
      this.povoa();
    }
    this.aponta();
  }

  private passaPuxao(): void {
    const p = this.puxao;
    if (!p) return;
    if (p.cena.hora < p.ate && p.v.driven) return;
    this.puxao = null;
    const { ctx } = this.c;
    if (p.policial) ctx.hud.toast('Policial: "Você roubou a viatura?! Tá todo mundo atrás de você agora!"', 4);
    else ctx.hud.toast(`Motorista: "${sorteia(FALAS[p.reacao])}"`, 4);
    ctx.audio.oneShot('pancada', p.v.position);
    this.c.fez(p.policial ? 'viatura' : 'roubo', p.v.position, 1);
    // o motorista vem para cima: quem joga fica de pé para se defender, com a porta aberta
    if ((p.reacao === 'briga' || p.reacao === 'arma') && !p.policial) p.v.largaACena();
  }

  /** Qual motorista e qual carro parado estão ao alcance agora. */
  private aponta(): void {
    const { m, ctx } = this.c;
    const eu = ctx.player.feet();
    this.porta.c = this.parado.p = null;
    this.porta.it.pos.y = this.parado.it.pos.y = -99;
    if (ctx.player.anchor || !this.c.livre()) return;
    let melhor = 2.4;
    for (const c of m.transito.cars) {
      if (NAO_DA.has(c.nome) || c.guia || c.v > 3.2 || Math.abs(c.group.position.x - eu.x) > 8 || Math.abs(c.group.position.z - eu.z) > 8) continue;
      const { half, seat } = MODELOS[c.nome].spec;
      c.group.updateMatrixWorld();
      const p = new THREE.Vector3(half[0] + 0.3, 1.1, seat.z).applyMatrix4(c.group.matrixWorld);
      const d = Math.hypot(p.x - eu.x, p.z - eu.z);
      if (d > melhor) continue;
      melhor = d;
      this.porta.c = c;
      this.porta.it.name = `${MODELOS[c.nome].nome} · com motorista`;
      this.porta.it.pos.copy(p);
    }
    melhor = 2;
    for (const e of m.transito.estacionados) {
      if (Math.abs(e.onde.x - eu.x) > 6 || Math.abs(e.onde.z - eu.z) > 6) continue;
      const { half, seat } = MODELOS[e.nome].spec;
      for (const l of [1, -1]) {
        const p = this.em(e, l * (half[0] + 0.25), 1.1, seat.z);
        const d = Math.hypot(p.x - eu.x, p.z - eu.z);
        if (d > melhor) continue;
        melhor = d;
        this.parado.p = e;
        this.parado.it.name = `${MODELOS[e.nome].nome} · trancado`;
        this.parado.it.pos.copy(p);
      }
    }
  }

  /** Este veículo vai deixar de existir. */
  esquece(v: Vehicle): void {
    this.alarmes.delete(v);
    if (this.puxao?.v === v) this.puxao = null;
  }
  /** O jogo mudou de lugar: nada do que estava acontecendo continua. */
  larga(): void {
    this.puxao = null;
    this.gestos?.larga();
    this.gestos = null;
    for (const q of this.vitimas.splice(0)) q.fim();
    this.alarmes.clear();
  }
}

const CACOS = 26;
/** Os cacos do vidro: voam, caem na rua e somem. */
class Cacos {
  private m: THREE.InstancedMesh;
  private l: { p: THREE.Vector3; v: THREE.Vector3; g: number }[] = [];
  private t = 0;
  private chao = 0;
  constructor(cena: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.03, 0, -0.02, 0.035, 0, -0.01, 0, 0, 0.04], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    this.m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#d4ecec', transparent: true, opacity: 0.75, side: THREE.DoubleSide }), CACOS);
    this.m.name = 'cacos de vidro';
    this.m.frustumCulled = false;
    this.m.visible = false;
    cena.add(this.m);
  }
  voa(de: THREE.Vector3, rumo: number, lado: number, chao: number): void {
    const [x, z] = [Math.cos(rumo) * lado, -Math.sin(rumo) * lado];
    this.l = Array.from({ length: CACOS }, () => ({ p: de.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.5)), v: new THREE.Vector3(x * Math.random() * 1.7 + (Math.random() - 0.5), Math.random() * 1.6, z * Math.random() * 1.7 + (Math.random() - 0.5)), g: Math.random() * 6 }));
    this.t = 9;
    this.chao = chao + 0.02;
    this.m.visible = true;
  }
  update(dt: number): void {
    if (this.t <= 0) return;
    if ((this.t -= dt) <= 0) return void (this.m.visible = false);
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    this.l.forEach((c, i) => {
      if (c.p.y > this.chao) {
        c.v.y -= 9.8 * dt;
        c.p.addScaledVector(c.v, dt);
        c.g += dt * 9;
      } else [c.p.y, c.g] = [this.chao, 0];
      this.m.setMatrixAt(i, M.compose(c.p, Q.setFromEuler(new THREE.Euler(c.g, i, c.g * 0.7)), new THREE.Vector3().setScalar(Math.min(1, this.t))));
    });
    this.m.instanceMatrix.needsUpdate = true;
  }
}
