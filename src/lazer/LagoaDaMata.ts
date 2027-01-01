import * as THREE from 'three';
import { AMIGOS, type IdAmigo } from '../amizade/amigos';
import { inteiro, type Dados } from '../core/Salvo';
import type { LoopKind, LoopSound } from '../core/Audio';
import { itemName } from '../economy/Items';
import { lookDe } from '../escola/elenco';
import { quemE } from '../escola/historia/Cena';
import { seat } from '../interaction/props';
import type { CharacterModel } from '../player/CharacterModel';
import type { MapServico } from '../ui/BigMap';
import { faz } from '../world/casa/rotina';
import type { CityData } from '../world/city/CityData';
import { copa } from '../world/city/arvores';
import { LUZ } from '../world/city/luz';
import { LF } from '../world/city/malha';
import { freguesLook, Pessoa } from '../world/comercio/gente';
import { conversa, ocupado, passaTempo, sorteia } from '../world/comercio/util';
import { Montagem } from '../world/servicos/Montagem';
import type { CtxServico } from '../world/servicos/Planta';
import { Cenario, danca, dancar, lampada, letreiro, palha, Respingo, tablado, tabua, telhado, varal } from './pecas';
import { CAMINHO, CLAREIRA, LAGOA, margem, nivelDaLagoa } from './terreno';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type P3 = [number, number, number];
const { lerp, clamp, smoothstep } = THREE.MathUtils;
const MUSICAS: [LoopKind, string][] = [['festa', 'Pancadão da carreta'], ['brega', 'Brega romântico'], ['radio', 'Forró'], ['reggae', 'Reggae']];
const VENDE: [string, number][] = [['linguica', 600], ['carne', 900], ['espetinho', 300], ['castanha', 200], ['refri_lata', 180], ['agua', 120], ['cerveja', 300], ['picole', 80]];
/** Quanto tempo a turma fica depois do churrasco (min do jogo). */
const FICAM = 150;
const LUGARES: [number, number, number][] = [[-3.4, -5.6, 0.9], [1.2, -5.9, -0.7], [-4.2, -2.6, 1.9], [2.0, -2.8, -1.7]];
const PAPO: Record<IdAmigo, string[]> = {
  cadim: ['Carne boa é a que o amigo paga!', 'Bora apostar quem pula mais longe do deck?'],
  socorro: ['Trouxe a farofa. Sem farofa não é churrasco, é reunião.', 'Não entra na água de barriga cheia, hein!'],
  ze: ['Faz uns vinte anos que eu não vinha aqui. Continua linda.', 'Deixa a brasa quieta, rapaz. Brasa não gosta de pressa.'],
  tonhao: ['O paredão tá baixo. Aumenta esse negócio!', 'Comi três. Quatro, se contar o que caiu no chão.'],
  corisco: ['Aqui ninguém liga cobrando nada. Paraíso!', 'Já caí daquela corda de cara. Recomendo.'],
  catraca: ['Esse paredão tá com um falante rouco. Depois eu ajeito.', 'Se o pneu furar aqui dentro, a gente mora aqui.'],
};

/** A Lagoa da Floresta: barraquinha, churrasco com os amigos, paredão de som, deck, balanço de corda e pneus para boiar. */
export class LagoaDaMata {
  readonly cena: Cenario;
  readonly noMapa: MapServico;
  readonly t: Montagem;
  private luz = lampada();
  private leds: THREE.Mesh[] = [];
  private fogo = new THREE.Group();
  private fumaca: THREE.Mesh[] = [];
  private respingo: Respingo;
  private corda: THREE.Group;
  private pneus: { o: THREE.Mesh; x: number; z: number; f: number }[] = [];
  private agua: number;
  /** A música do paredão (nulo: desligado). */
  toca: number | null = null;
  private sons: LoopSound[];
  /** Até que minuto do jogo a turma fica, e quem veio. */
  private ate = -1;
  turma: IdAmigo[] = [];
  /** Último dia em que o churrasco aproximou os amigos. */
  private dia = -1;
  private tt = 0;

  constructor(private c: () => CtxServico, private data: CityData, private folhas: THREE.Material) {
    const ctx = c();
    const y = data.heightAt(CLAREIRA.x, CLAREIRA.z);
    const t = (this.t = new Montagem(V(CLAREIRA.x, y, CLAREIRA.z), 0));
    this.cena = new Cenario(ctx.b.scene, ctx.ix, () => ctx.player.position, V(LAGOA.x, y, LAGOA.z - 12), 190, LAGOA.nome);
    this.agua = nivelDaLagoa(data) - y;
    this.respingo = new Respingo(this.cena.raiz);
    this.barraquinha();
    this.churrasqueira();
    this.sons = this.paredao();
    this.deck();
    this.corda = this.balanco();
    this.boias();
    this.verde();
    this.entrada();
    this.cena.poe(t.malha(LAGOA.nome));
    this.cena.raiz.add(this.fogo);
    const fim = CAMINHO[CAMINHO.length - 2];
    this.noMapa = { x: fim.x, z: fim.z, nome: LAGOA.nome, cor: '#2f7f6a', aberto: () => true, hora: () => 'Sempre aberta. A barraquinha abre das 8h às 22h' };
    ctx.ix.onUpdate((dt) => this.update(dt));
  }

  private bate(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): void {
    const p = this.t.em(x, y + h / 2, z);
    this.c().b.physics.addStaticBox([w, h, d], [p.x, p.y, p.z], ry);
  }
  private poste(r: number, h: number, x: number, z: number): void {
    const p = this.t.em(x, h / 2, z);
    this.c().b.physics.addStaticCylinder(r, h, [p.x, p.y, p.z]);
  }
  private ponto(nome: string, x: number, y: number, z: number, raio: number, acoes: () => { label: string; run: () => void }[]): void {
    const { player, ix } = this.c();
    ix.add({ name: nome, pos: this.t.em(x, y, z), radius: raio, actions: () => (ocupado() || player.anchor || player.carregando ? [] : acoes()) });
  }
  private poeNoLugar(g: THREE.BufferGeometry, m: THREE.Material, nome: string): THREE.Mesh {
    const o = new THREE.Mesh(g, m);
    o.name = nome;
    o.position.copy(this.t.pos);
    o.castShadow = true;
    this.cena.poe(o);
    return o;
  }
  /** Altura do chão num ponto da clareira, a partir do meio dela. */
  private chao(x: number, z: number): number {
    return this.data.heightAt(this.t.pos.x + x, this.t.pos.z + z) - this.t.pos.y;
  }

  // ------------------------------------------------------------------ a clareira

  private barraquinha(): void {
    const ctx = this.c();
    const { t } = this;
    const [X, Z] = [-12.5, -5];
    const M = '#8a5a34';
    // virada para o meio da clareira (+x)
    for (const sz of [-2, 2]) for (const sx of [-1.5, 1.5]) t.haste([X + sx, -0.3, Z + sz], [X + sx, 2.5, Z + sz], 0.09, '#6a4a2e', 7), this.poste(0.1, 2.5, X + sx, Z + sz);
    t.caixa(0.5, 0.95, 3.9, X + 1.35, 0, Z, '#2f8f5a').caixa(0.7, 0.07, 4.2, X + 1.4, 0.95, Z, M);
    for (let i = 0; i < 9; i++) t.caixa(0.02, 0.8, 0.05, X + 1.61, 0.08, Z - 1.8 + i * 0.45, '#f2c12e');
    for (let i = 0; i < 11; i++) t.caixa(0.05, 2.2, 0.3, X - 1.5, 0, Z - 1.8 + i * 0.36, i % 2 ? '#9c7048' : '#8d6340');
    this.bate(0.6, 1, 4, X + 1.35, 0, Z);
    this.bate(0.1, 2.3, 4, X - 1.5, 0, Z);
    // geladeira de isopor, prateleira, carvão e cachos de banana
    t.caixa(0.6, 0.55, 0.9, X - 1.05, 0, Z + 1.2, '#eef2f4').caixa(0.64, 0.08, 0.94, X - 1.05, 0.55, Z + 1.2, '#dfe6ea');
    t.caixa(0.28, 0.04, 3.2, X - 1.3, 1.5, Z - 0.2, M);
    for (let i = 0; i < 9; i++) t.haste([X - 1.3, 1.54, Z - 1.6 + i * 0.34], [X - 1.3, 1.8, Z - 1.6 + i * 0.34], 0.045, ['#c9493a', '#f2c12e', '#2f8f5a', '#5a3212'][i % 4], 7);
    for (let i = 0; i < 3; i++) t.caixa(0.34, 0.42, 0.24, X + 2, 0, Z + 2.5 - i * 0.02 + i * 0.4, '#3a342e', 0.2 * i).caixa(0.2, 0.12, 0.01, X + 2, 0.18, Z + 2.63 + i * 0.4, '#f2c12e');
    for (let i = 0; i < 7; i++) t.haste([X + 1.5, 2.1 - i * 0.06, Z - 1.3], [X + 1.5 + Math.cos(i * 1.3) * 0.13, 1.98 - i * 0.06, Z - 1.3 + Math.sin(i * 1.3) * 0.13], 0.022, '#e8c02a', 5);
    this.poeNoLugar(telhado(2.5, 2.9, 0.1, 2.35, 3.7, X, Z, 0.25), palha(), 'palha da barraquinha');
    const s = letreiro(2.6, 0.62, (g, w, h) => {
      g.fillStyle = '#5a3a22';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f6d98a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `900 ${h * 0.5}px Georgia`;
      g.fillText('Barraca do Biu', w / 2, h * 0.4, w * 0.94);
      g.font = `700 ${h * 0.24}px Arial`;
      g.fillStyle = '#ffffff';
      g.fillText('CARNE · CARVÃO · GELADA', w / 2, h * 0.8, w * 0.9);
    });
    s.position.copy(t.em(X + 2.62, 2.35, Z));
    s.rotation.y = PI / 2;
    this.cena.poe(s);

    const loja = { get open() { const h = ctx.clock.hour; return h >= 8 && h < 22; } };
    const nome = 'Seu Biu da Lagoa';
    const ele = new Pessoa(ctx, loja, { look: () => { const q = freguesLook({ nome, jeito: 'senhor' }); return { ...q, outfit: { ...q.outfit, cap: '#e9d9a6', shirt: '#2f8f5a', estampa: 'botoes' } }; }, pos: t.em(X + 0.5, 0, Z), yaw: PI / 2, jeito: 'atende' });
    const papo = conversa(ctx, nome, ['Achei esta lagoa caçando um bode fugido. O bode está bem, obrigado.', 'Traz os amigos! A churrasqueira é de todo mundo.', 'Ela é rasinha, dá pé em qualquer canto.', 'De noite os vaga-lumes fazem mais festa que o paredão.']);
    const nomes = Object.fromEntries(VENDE.map(([id]) => [id, itemName(id)]));
    const abre = () => ctx.panel.open({ title: 'BARRACA DO BIU', seller: nome, greeting: 'Carne para a brasa e bebida gelada!', placeId: 'barraca_mata', products: VENDE.map(([id, preco]) => ({ id, nome: nomes[id], preco })), wallet: ctx.wallet, fiadoLimit: 0, names: nomes });
    this.ponto(nome, X + 1.9, 1.3, Z, 1.9, () => (ele.aqui ? [{ label: 'Comprar', run: abre }, { label: 'Conversar', run: papo }] : []));
    // quem veio passar o dia
    const dia = () => ctx.clock.hour >= 9 && ctx.clock.hour < 17.5;
    const sol = { open: true };
    for (const [n, jeito, x, z, yaw] of [['Lurdinha da lagoa', 'senhora', 9.2, 4.3, 0.2], ['Tico da lagoa', 'rapaz', 10.4, 4.6, -0.2]] as const) new Pessoa(ctx, sol, { look: () => freguesLook({ nome: n, jeito }), pos: t.em(x, this.chao(x, z), z), yaw, jeito: 'olha', quando: dia });
  }

  /** A churrasqueira de tijolo, os troncos de sentar e a fogueira da noite. */
  private churrasqueira(): void {
    const ctx = this.c();
    const { t } = this;
    const [X, Z] = [-1.2, -7.6];
    const T = ['#a5482e', '#b5563a', '#96402a'];
    for (let y = 0; y < 7; y++) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) t.caixa(0.3, 0.13, 0.23, X + s * 0.95, y * 0.14, Z - 0.24 + i * 0.24, T[(y + i) % 3]);
    for (let y = 0; y < 11; y++) for (let i = 0; i < 9; i++) t.caixa(0.235, 0.13, 0.12, X - 0.96 + i * 0.24, y * 0.14, Z - 0.42, T[(y * 2 + i) % 3]);
    t.caixa(2.3, 0.1, 0.95, X, 0.62, Z, '#8f8a80').caixa(1.7, 0.08, 0.6, X, 0.72, Z + 0.02, '#2a2320');
    for (let i = 0; i < 14; i++) t.bola(0.07, X - 0.7 + (i % 7) * 0.23, 0.83, Z - 0.1 + Math.floor(i / 7) * 0.24, i % 3 ? '#e0521a' : '#3a2a22', 0.7);
    for (let i = 0; i < 15; i++) t.haste([X - 0.84 + i * 0.12, 0.99, Z - 0.34], [X - 0.84 + i * 0.12, 0.99, Z + 0.42], 0.008, '#8a8f94', 4);
    t.caixa(1.1, 0.06, 0.6, X + 1.75, 0.9, Z, '#8a5a34').caixa(0.08, 0.9, 0.08, X + 2.15, 0, Z, '#6a4a2e');
    this.bate(2.4, 1.5, 1, X, 0, Z);
    this.bate(1.1, 0.95, 0.6, X + 1.75, 0, Z);
    // espetos e carne na grelha: aparecem com a turma
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: '#cfcac2', transparent: true, opacity: 0.2, depthWrite: false }));
      f.visible = false;
      this.fumaca.push(f);
      this.cena.raiz.add(f);
    }
    const tronco = (x: number, z: number, ry: number) => {
      const [c, s] = [Math.cos(ry) * 0.85, -Math.sin(ry) * 0.85];
      t.haste([x - c, 0.22, z - s], [x + c, 0.22, z + s], 0.24, '#6f4c2e', 10).haste([x + c, 0.22, z + s], [x + c * 1.012, 0.22, z + s * 1.012], 0.2, '#caa878', 10).haste([x - c, 0.22, z - s], [x - c * 1.012, 0.22, z - s * 1.012], 0.2, '#caa878', 10);
      this.bate(1.7, 0.44, 0.42, x, 0, z, ry);
    };
    // a fogueira e os três troncos em volta
    const [FX, FZ] = [-5, 2.5];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; t.bola(0.16, FX + Math.cos(a) * 0.62, 0.05, FZ + Math.sin(a) * 0.62, i % 2 ? '#8a8680' : '#76726c', 0.75); }
    for (let i = 0; i < 5; i++) { const a = i * 1.26; t.haste([FX + Math.cos(a) * 0.42, 0.04, FZ + Math.sin(a) * 0.42], [FX - Math.cos(a) * 0.05, 0.46, FZ - Math.sin(a) * 0.05], 0.05, '#4a3220', 6); }
    for (const a of [-2.5, -0.9, 2.2]) {
      const [x, z] = [FX + Math.cos(a) * 2.1, FZ + Math.sin(a) * 2.1];
      tronco(x, z, -a + PI / 2);
      const olha = Math.atan2(FX - x, FZ - z);
      seat(ctx, 'Tronco', t.em(x, 0.46, z), olha, () => (ocupado() ? [] : [{ label: 'Olhar a lagoa', run: () => passaTempo(ctx, 'Grilo, sapo e vento na mata...', 30, 14, () => 'Que sossego. Parece que a cidade nem existe.') }]));
    }
    const chama = new THREE.ConeGeometry(0.28, 0.95, 7, 1, true).translate(0, 0.47, 0);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(chama, new THREE.MeshBasicMaterial({ color: ['#ff7a1a', '#ffb02a', '#ff5a10', '#ffd860', '#ff8c20'][i], transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.position.set(Math.cos(i * 1.26) * 0.14, 0.08, Math.sin(i * 1.26) * 0.14);
      this.fogo.add(m);
    }
    this.fogo.position.copy(t.em(FX, 0, FZ));
    this.ponto('Churrasqueira', X, 1.1, Z + 0.5, 2, () => [{ label: 'Fazer churrasco com os amigos', run: () => this.churrasco() }]);
    // a turma (só aparece no churrasco)
    for (const id of AMIGOS) {
      const lugar = V();
      const p = new Pessoa(ctx, { open: true }, { look: () => lookDe(quemE(id)!), pos: lugar, yaw: 0, jeito: 'atende', quando: () => this.turma.includes(id) });
      const it = ctx.ix.add({ name: ctx.amizade?.nome(id) ?? id, pos: V(0, -500, 0), radius: 1.6, actions: () => (!p.aqui || ocupado() || ctx.player.anchor ? [] : [{ label: 'Conversar', run: () => (ctx.hud.toast(`${ctx.amizade!.nome(id)}: "${sorteia(PAPO[id])}"`, 5), ctx.needs?.add('diversao', 3)) }]) });
      let tt = Math.random() * 4;
      const jeito = Math.random() * 3;
      this.chegou.push(() => {
        const [x, z, yaw] = LUGARES[this.turma.indexOf(id)];
        lugar.copy(t.em(x, 0, z));
        p.o.yaw = yaw;
        it.name = ctx.amizade!.nome(id);
        it.pos.copy(lugar).setY(lugar.y + 1.3);
        p.modelo?.group.position.copy(lugar);
        if (p.modelo) p.modelo.group.rotation.y = yaw;
      });
      p.manda = (m: CharacterModel, dt) => {
        tt += dt;
        if (this.toca !== null && this.turma.indexOf(id) % 2 === 0) return danca(m, tt, jeito);
        m.idle(tt);
        // com o espetinho na mão
        m.armR.rotation.x = -0.9 - Math.max(0, Math.sin(tt * 0.9)) * 0.7;
        m.elbowR.rotation.x = -1.3;
      };
    }
  }
  private chegou: (() => void)[] = [];

  churrasco(): void {
    const ctx = this.c();
    const { amizade, wallet, clock, needs, hud } = ctx;
    if (this.turma.length) return hud.toast('A carne ainda está na brasa e a turma está aí. Aproveita!', 4);
    const o = (['carne', 'linguica'] as const).find((q) => wallet.count(q) > 0);
    if (!o) return hud.toast('Falta a carne! O Seu Biu vende carne e linguiça ali na barraquinha.', 5);
    const livres = AMIGOS.filter((id) => amizade?.conhece(id)).sort(() => Math.random() - 0.5).slice(0, 4);
    const deu = passaTempo(ctx, 'Você chamou a turma. O cheiro foi longe...', 60, 24, () => {
      this.turma = livres;
      this.ate = clock.minutes + FICAM;
      livres.forEach((id) => this.chegou[AMIGOS.indexOf(id)]());
      if (this.dia !== clock.day) {
        this.dia = clock.day;
        for (const id of livres) amizade!.vale(id, 4);
      }
      const quem = livres.map((id) => amizade!.nome(id));
      return `${quem.length > 1 ? `${quem.slice(0, -1).join(', ')} e ${quem.at(-1)} vieram` : `${quem[0]} veio`}! ${o === 'carne' ? 'Carne no ponto' : 'Linguiça douradinha'}. Liga o paredão!`;
    });
    if (!deu) return;
    wallet.removeItem(o);
    needs?.add('fome', o === 'carne' ? 60 : 45);
    needs?.add('sede', -8);
  }

  /** A carretinha com a parede de caixas de som. */
  private paredao(): LoopSound[] {
    const ctx = this.c();
    const { t } = this;
    const [X, Z] = [13.4, -4.5];
    // virado para o meio (-x): largura no z
    const P = '#15171a';
    t.caixa(1.7, 0.16, 5.2, X + 0.2, 0.5, Z, '#a8221a').caixa(1.72, 0.05, 5.22, X + 0.2, 0.66, Z, '#f2c12e');
    for (const s of [-1, 1]) t.haste([X + 0.2 + s * 0.86, 0.34, Z], [X + 0.2 + s * 0.98, 0.34, Z], 0.34, '#1a1a1c', 14).haste([X + 0.2 + s * 0.97, 0.34, Z], [X + 0.2 + s * 1.0, 0.34, Z], 0.19, '#c9ced2', 10);
    t.haste([X + 0.2, 0.58, Z + 2.6], [X + 0.2, 0.45, Z + 3.8], 0.05, '#3a3f45');
    t.caixa(1.3, 2.7, 5, X + 0.3, 0.71, Z, P);
    this.bate(1.9, 3.4, 5.3, X + 0.2, 0, Z);
    const F = X - 0.36;
    const cone = (y: number, z: number, r: number, cor: string) => {
      t.haste([F, y, z], [F - 0.04, y, z], r, '#4a4f55', 18).haste([F - 0.03, y, z], [F - 0.05, y, z], r * 0.86, '#202327', 18).haste([F - 0.04, y, z], [F - 0.08, y, z], r * 0.34, cor, 12);
    };
    for (const z of [-1.85, -0.62, 0.62, 1.85]) cone(1.33, Z + z, 0.55, '#a8221a'), cone(2.42, Z + z, 0.38, '#c9ced2');
    for (let i = 0; i < 8; i++) t.caixa(0.06, 0.24, 0.44, F - 0.02, 2.98, Z - 2.1 + i * 0.6, '#c9ced2').caixa(0.02, 0.14, 0.34, F - 0.06, 3.03, Z - 2.1 + i * 0.6, '#0c0d0f');
    // luzes que piscam na batida
    const led = new THREE.BoxGeometry(0.04, 0.05, 4.9);
    for (const [y, c] of [[0.76, '#ff2a4a'], [1.95, '#2ac0ff'], [2.86, '#ffd02a'], [3.38, '#5aff5a']] as const) {
      const m = new THREE.Mesh(led, new THREE.MeshBasicMaterial({ color: c }));
      m.userData.cor = new THREE.Color(c);
      m.position.copy(t.em(F - 0.02, y, Z));
      this.leds.push(m);
      this.cena.poe(m);
    }
    const s = letreiro(3.6, 0.55, (g, w, h) => {
      g.fillStyle = '#101114';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffcf2a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `italic 900 ${h * 0.7}px Arial Black, Arial`;
      g.fillText('TREME MATO', w / 2, h * 0.54, w * 0.94);
    });
    s.position.copy(t.em(F + 0.05, 3.72, Z));
    s.rotation.y = -PI / 2;
    this.cena.poe(s);
    t.caixa(0.06, 0.6, 3.65, F + 0.1, 3.42, Z, P);
    const onde = t.em(X - 0.5, 1.8, Z);
    this.ponto('Paredão Treme Mato', X - 1, 1.4, Z + 1.6, 2.4, () => [
      ...(this.toca === null ? [{ label: 'Ligar o paredão', run: () => this.liga(0) }] : [
        { label: 'Dançar', run: () => dancar(ctx, t.em(X - 3.2, 0, Z + 0.5), PI / 2, sorteia(['Até a árvore balançou!', 'O chão tremeu. Ou foi você?', 'Tem passo que não devia ter sido inventado. Foi lindo.'])) },
        { label: 'Trocar a música', run: () => this.liga((this.toca! + 1) % MUSICAS.length) },
        { label: 'Desligar', run: () => (this.toca = null) },
      ]),
    ]);
    return MUSICAS.map(([k]) => ctx.audio.loop(k, onde, 0.95, 75));
  }
  private liga(n: number): void {
    const ctx = this.c();
    this.toca = n;
    ctx.audio.oneShot('click', ctx.player.feet());
    ctx.hud.toast(`Tocando: ${MUSICAS[n][1]}.`, 3);
  }

  // ------------------------------------------------------------------ na água

  /** O deck com a tábua de pular. */
  private deck(): void {
    const ctx = this.c();
    const { t, agua } = this;
    const X = 4.5;
    const [z0, z1] = [5.4, 18];
    const g = [tablado(2.2, 0.1, z1 - z0, X, 0.02, (z0 + z1) / 2), tablado(5, 0.1, 3.2, X, 0.021, z1 - 0.4), tablado(0.5, 0.06, 2.6, X, 0.42, z1 + 1.6)];
    const geo = new THREE.BufferGeometry();
    for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]] as const) geo.setAttribute(n, new THREE.Float32BufferAttribute(g.flatMap((q) => Array.from(q.attributes[n].array)), k));
    this.poeNoLugar(geo, tabua(), 'deck');
    this.bate(2.2, 0.3, z1 - z0, X, -0.18, (z0 + z1) / 2);
    this.bate(5, 0.3, 3.2, X, -0.18, z1 - 0.4);
    for (let z = z0 + 2.4; z < z1 + 1; z += 2.6) for (const s of [-1, 1]) t.haste([X + s * 1.05, agua - 1.2, z], [X + s * 1.05, 0.42, z], 0.08, '#5f4328', 7).bola(0.09, X + s * 1.05, 0.43, z, '#e8dcc0', 0.6);
    for (const [x, z] of [[-2.4, z1 - 1.9], [2.4, z1 - 1.9], [-2.4, z1 + 1.1], [2.4, z1 + 1.1]]) t.haste([X + x, agua - 1.2, z], [X + x, 0.6, z], 0.08, '#5f4328', 7);
    t.caixa(0.5, 0.4, 0.3, X, 0.1, z1 + 0.6, '#5f4328');
    this.ponto('Trampolim', X, 1.1, z1 - 0.2, 1.9, () => [{ label: 'Pular na lagoa', run: () => this.pula(X, z1) }]);
    void ctx;
  }
  private pula(X: number, z1: number): void {
    const ctx = this.c();
    const { t, agua } = this;
    const pe = t.em(X, 0.12, z1 - 1.5);
    const corre = 0.75;
    const voa = 1.0;
    const z2 = z1 + 2.8;
    const queda = { z: z2 + 3.4 };
    const fundo = this.chao(X, queda.z);
    const sai = t.em(X, fundo + 0.05, queda.z);
    let caiu = false;
    const bomba = Math.random() < 0.5;
    faz(ctx, {
      pe, olha: 0, sai, dura: 3.4, para: '', 
      corpo: (look, q, dt) => {
        if (q < corre) {
          const k = q / corre;
          pe.copy(t.em(X, k > 0.35 ? 0.48 : 0.12 + (k / 0.35) * 0.36, lerp(z1 - 1.5, z2, k)));
          look.anda(dt * 5.4, 5.4);
        } else if (q < corre + voa) {
          const k = (q - corre) / voa;
          pe.copy(t.em(X, 0.48 + k * 3.4 - k * k * 4.9 * (1 + (0.48 + 3.4 - 4.9 - agua + 0.3) * 0.1), lerp(z2, queda.z, k)));
          if (bomba) {
            look.legL.rotation.x = look.legR.rotation.x = -2.0;
            look.kneeL.rotation.x = look.kneeR.rotation.x = 2.1;
            look.armL.rotation.x = look.armR.rotation.x = -1.2;
            look.hips.rotation.x = -k * 0.5;
          } else {
            look.armL.rotation.set(-3, 0, 0.3);
            look.armR.rotation.set(-3, 0, -0.3);
            look.legL.rotation.x = -0.3;
            look.legR.rotation.x = 0.4;
            look.kneeR.rotation.x = 0.7;
          }
        } else {
          const k = clamp((q - corre - voa) / 0.9, 0, 1);
          pe.copy(t.em(X, lerp(fundo - 0.75, fundo, smoothstep(k, 0.3, 1)), queda.z));
          look.armL.rotation.x = look.armR.rotation.x = -2.7 * k;
          look.armL.rotation.z = 0.35;
          look.armR.rotation.z = -0.35;
        }
      },
      passa: (q) => {
        if (caiu || q < corre + voa) return;
        caiu = true;
        this.caiNaAgua(t.em(X, agua, queda.z));
      },
      fim: () => this.molhou(bomba ? 'BOMBA! Molhou até quem estava na sombra.' : 'Que pulo! Nota dez, com água no nariz.'),
    });
  }
  private caiNaAgua(p: THREE.Vector3): void {
    const { audio } = this.c();
    this.respingo.solta(p);
    audio.oneShot('bump', p);
    audio.oneShot('flush', p);
  }
  private molhou(texto: string): void {
    const { needs, hud } = this.c();
    needs?.add('diversao', 12);
    needs?.add('calor', -35);
    needs?.add('higiene', 6);
    needs?.add('energia', -3);
    hud.toast(texto, 4);
  }

  /** A árvore torta com a corda amarrada no galho. */
  private balanco(): THREE.Group {
    const ctx = this.c();
    const { t, agua } = this;
    const a = -2.35;
    const m = margem(a, 1.6);
    const [x, z] = [m.x - t.pos.x, m.z - t.pos.z];
    const [dx, dz] = [-Math.cos(a), -Math.sin(a)];
    const y0 = this.chao(x, z);
    const C = ['#5f452c', '#6b4f33'];
    // tronco que se inclina para a água, e o galho comprido
    const tron: P3[] = [[x - dx * 0.9, y0 - 0.4, z - dz * 0.9], [x - dx * 0.6, y0 + 1.5, z - dz * 0.6], [x - dx * 0.1, y0 + 3.2, z - dz * 0.1], [x + dx * 0.9, y0 + 5, z + dz * 0.9], [x + dx * 2.6, y0 + 5.9, z + dz * 2.6], [x + dx * 4.2, y0 + 6.3, z + dz * 4.2]];
    for (let i = 0; i < 5; i++) t.haste(tron[i], tron[i + 1], 0.36 - i * 0.055, C[i % 2], 9), t.bola(0.35 - i * 0.055, ...tron[i + 1], C[i % 2]);
    for (let i = 0; i < 5; i++) { const q = i * 1.26; t.haste([x - dx * 0.9, y0 + 0.1, z - dz * 0.9], [x - dx * 0.9 + Math.cos(q) * 0.9, y0 - 0.15, z - dz * 0.9 + Math.sin(q) * 0.9], 0.12, C[1], 6); }
    t.haste(tron[3], [x - dz * 1.6, y0 + 6.8, z + dx * 1.6], 0.13, C[0], 7).haste(tron[3], [x + dz * 1.8 + dx, y0 + 7, z - dx * 1.8 + dz], 0.13, C[0], 7);
    // a copa com as mesmas folhas das árvores da cidade
    const lf = new LF();
    let semente = 7;
    const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 7; i++) {
      const k = i / 6;
      const q = i * 2.4;
      const [cx, cz] = [x + dx * (k * 4.2 - 0.4) + Math.cos(q) * 1.3, z + dz * (k * 4.2 - 0.4) + Math.sin(q) * 1.3];
      copa(lf, t.pos.x + cx, t.pos.y + y0 + 6.9 + (i % 3) * 0.45, t.pos.z + cz, 2.1, 1.35, new THREE.Color(['#33532b', '#3c5d31', '#436632'][i % 3]), rnd, 11);
    }
    const copaDela = new THREE.Mesh(lf.geometry()!, this.folhas);
    copaDela.name = 'copa do balanço';
    this.cena.raiz.add(copaDela);
    this.poste(0.35, 3, x - dx * 0.7, z - dz * 0.7);
    // a corda: balança em volta do nó
    const no: P3 = [x + dx * 2.4, y0 + 5.75, z + dz * 2.4];
    const g = new THREE.Group();
    const corda = new Montagem(V(), 0);
    const L = 3.5;
    for (let i = 0; i < 9; i++) corda.haste([0, -i * (L / 9), 0], [0, -(i + 1) * (L / 9), 0], 0.025, i % 2 ? '#cdb27a' : '#b89a62', 5);
    corda.bola(0.07, 0, -L, 0, '#a5844e').haste([-0.24, -L + 0.35, 0], [0.24, -L + 0.35, 0], 0.03, '#8a5a34', 6).haste([-0.05, 0.05, 0], [0.05, 0.05, 0], 0.2, '#b89a62', 10);
    g.add(corda.malha('corda'));
    g.position.copy(t.em(...no));
    const yaw = Math.atan2(dx, dz);
    g.rotation.order = 'YXZ';
    g.rotation.y = yaw;
    this.cena.raiz.add(g);
    this.ponto('Balanço de corda', x + dx * 0.9, y0 + 1.2, z + dz * 0.9, 2, () => [{ label: 'Balançar e cair na água', run: () => {
      // ângulo da corda: negativo para trás, positivo para a lagoa
      const mao = (q: number): P3 => [no[0] + dx * Math.sin(q) * (L - 0.35), no[1] - Math.cos(q) * (L - 0.35), no[2] + dz * Math.sin(q) * (L - 0.35)];
      const pe = t.em(...mao(-0.7));
      const solta = 1.65;
      const voa = 0.85;
      const m0 = mao(0.95);
      const fim = { x: m0[0] + dx * 3, z: m0[2] + dz * 3 };
      const fundo = this.chao(fim.x, fim.z);
      let caiu = false;
      faz(ctx, {
        pe, olha: yaw, sai: t.em(fim.x, fundo + 0.05, fim.z), dura: 3.6, para: '',
        corpo: (look, q) => {
          if (q < solta) {
            const ang = q < 0.5 ? lerp(-0.45, -0.75, q / 0.5) : lerp(-0.75, 0.95, smoothstep(q, 0.5, solta));
            g.rotation.x = -ang;
            const p = mao(ang);
            pe.copy(t.em(p[0] - dx * 0.16, p[1] - 1.92, p[2] - dz * 0.16));
            look.armL.rotation.set(-2.95, 0, 0.12);
            look.armR.rotation.set(-2.95, 0, -0.12);
            look.hips.rotation.x = -ang * 0.5;
            look.legL.rotation.x = -0.5 - Math.max(0, ang) * 0.7;
            look.legR.rotation.x = -0.35 - Math.max(0, ang) * 0.7;
            look.kneeL.rotation.x = look.kneeR.rotation.x = 0.7;
          } else if (q < solta + voa) {
            const k = (q - solta) / voa;
            pe.copy(t.em(lerp(m0[0], fim.x, k), lerp(m0[1] - 1.92, agua - 0.5, k * k) + k * (1 - k) * 2.4, lerp(m0[2], fim.z, k)));
            look.armL.rotation.set(-2.6 - Math.sin(k * 20) * 0.3, 0, 0.6);
            look.armR.rotation.set(-2.6 + Math.sin(k * 20) * 0.3, 0, -0.6);
            look.legL.rotation.x = -0.7 + Math.sin(k * 16) * 0.5;
            look.legR.rotation.x = -0.7 - Math.sin(k * 16) * 0.5;
            look.kneeL.rotation.x = look.kneeR.rotation.x = 0.8;
          } else {
            const k = clamp((q - solta - voa) / 0.8, 0, 1);
            pe.copy(t.em(fim.x, lerp(fundo - 0.75, fundo, smoothstep(k, 0.3, 1)), fim.z));
            look.armL.rotation.set(-2.5 * k, 0, 0.4);
            look.armR.rotation.set(-2.5 * k, 0, -0.4);
          }
        },
        passa: (q) => {
          if (caiu || q < solta + voa) return;
          caiu = true;
          this.caiNaAgua(t.em(fim.x, agua, fim.z));
        },
        fim: () => this.molhou('AAAAAH! A corda aguentou. Você, mais ou menos.'),
      });
    } }]);
    return g;
  }

  private boias(): void {
    const ctx = this.c();
    const { t, agua } = this;
    const g = new THREE.TorusGeometry(0.46, 0.19, 9, 22).rotateX(PI / 2);
    for (const [i, [x, z]] of ([[-1.5, 15.5], [-5.5, 20.5], [11, 21], [1.5, 27]] as const).entries()) {
      const o = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: ['#1c1d20', '#1c1d20', '#d8352a', '#1c1d20'][i], shininess: 50, specular: '#5a5a5a' }));
      o.castShadow = true;
      this.pneus.push({ o, x, z, f: i * 1.7 });
      this.cena.raiz.add(o);
      const pos = t.em(x, agua + 0.3, z);
      ctx.ix.add({ name: 'Pneu de boiar', pos, radius: 1.9, actions: () => (ocupado() || ctx.player.anchor ? [] : [{ label: 'Boiar no pneu', run: () => {
        const pe = V();
        const p = this.pneus[i];
        const fundo = this.chao(x + 1, z);
        faz(ctx, {
          pe, olha: 0, sai: t.em(x + 1, fundo + 0.05, z), dura: 25, para: 'Sair do pneu',
          corpo: (look) => {
            pe.copy(p.o.position).add(V(0, -0.32, 0));
            look.senta();
            look.spine.rotation.x = -0.35;
            look.legL.rotation.x = look.legR.rotation.x = -1.75;
            look.kneeL.rotation.x = look.kneeR.rotation.x = 0.35;
            look.armL.rotation.set(-0.5, 0, 0.95);
            look.armR.rotation.set(-0.5, 0, -0.95);
          },
          fim: (inteira) => this.molhou(inteira ? 'Boiou tanto que quase virou vitória-régia.' : 'Água fresquinha!'),
        });
      } }]) });
    }
  }

  /** Taboas e vitórias-régias na beira da mata, e pedras na beira da areia. */
  private verde(): void {
    const { t, agua } = this;
    for (let i = 0; i < 46; i++) {
      const a = 0.15 + ((i * 0.61803) % 1) * (PI - 0.3);
      const m = margem(a, -0.3 - (i % 4) * 0.35);
      const [x, z] = [m.x - t.pos.x, m.z - t.pos.z];
      const h = 1.1 + (i % 5) * 0.16;
      for (let k = 0; k < 3; k++) {
        const q = i + k * 2.1;
        const [px, pz] = [x + Math.cos(q) * 0.18, z + Math.sin(q) * 0.18];
        t.haste([px, agua - 0.4, pz], [px + Math.cos(q) * 0.2, agua + h * (0.75 + k * 0.1), pz + Math.sin(q) * 0.2], 0.016, k % 2 ? '#5f8f34' : '#4f7a2c', 3);
      }
      if (i % 2) t.haste([x, agua + h * 0.85, z], [x, agua + h * 1.06, z], 0.035, '#6a3f20', 6);
    }
    for (let i = 0; i < 17; i++) {
      const a = 0.3 + ((i * 0.381966) % 1) * 2.5;
      const m = margem(a, -2.2 - (i % 4) * 1.1);
      const [x, z] = [m.x - t.pos.x, m.z - t.pos.z];
      const r = 0.34 + (i % 3) * 0.13;
      t.haste([x, agua + 0.015, z], [x, agua + 0.035, z], r, i % 2 ? '#4f9a3c' : '#3f8a34', 12);
      if (i % 4 === 0) for (let k = 0; k < 6; k++) t.bola(0.055, x + Math.cos(k * 1.05) * 0.08, agua + 0.1, z + Math.sin(k * 1.05) * 0.08, k % 2 ? '#f6b8d0' : '#ffffff', 1.3);
    }
    for (let i = 0; i < 14; i++) {
      const m = margem(-0.35 + i * 0.05 - (i % 2) * 2.4, 0.9 + (i % 3) * 0.5);
      const [x, z] = [m.x - t.pos.x, m.z - t.pos.z];
      t.bola(0.28 + (i % 4) * 0.13, x, this.chao(x, z) + 0.05, z, ['#8a8680', '#9a958c', '#76726c'][i % 3], 0.65);
    }
  }

  /** Os postes da clareira com varal de luz e a placa na beira do Anel. */
  private entrada(): void {
    const { t } = this;
    const luz = new Montagem(t.pos, 0);
    const P: [number, number][] = [[-9.5, -9.5], [0, -11.5], [10.3, -8], [10, 1.2], [-9.5, -1.5]];
    for (const [x, z] of P) t.haste([x, -0.3, z], [x, 3.7, z], 0.07, '#6a4a2e', 7), this.poste(0.08, 3.7, x, z);
    for (let i = 0; i < 4; i++) varal(t, luz, [P[i][0], 3.6, P[i][1]], [P[i + 1 === 4 ? 4 : i + 1][0], 3.6, P[i + 1][1]], i === 3 ? 20 : 11, ['#ffd27a', '#ffe9a8', '#ff9a5a', '#8fe0b0'], i === 3 ? 0.7 : 0.45);
    const ml = luz.malha('lâmpadas da clareira', false);
    ml.material = this.luz;
    this.cena.poe(ml);
    const f = CAMINHO[CAMINHO.length - 1];
    const a = CAMINHO[CAMINHO.length - 2];
    const d = Math.hypot(a.x - f.x, a.z - f.z) || 1;
    const [dx, dz] = [(a.x - f.x) / d, (a.z - f.z) / d];
    const [x, z] = [f.x + dx * 17 + dz * 5.4 - t.pos.x, f.z + dz * 17 - dx * 5.4 - t.pos.z];
    const y = this.chao(x, z);
    const yaw = Math.atan2(-dx, -dz);
    const [c, s] = [Math.cos(yaw) * 1.25, -Math.sin(yaw) * 1.25];
    for (const q of [-1, 1]) t.haste([x + c * q, y - 0.4, z + s * q], [x + c * q, y + 2.5, z + s * q], 0.09, '#6a4a2e', 8), this.poste(0.1, 2.5 + y, x + c * q, z + s * q);
    const placa = letreiro(3, 1.1, (g, w, h) => {
      g.fillStyle = '#7a4f2c';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) (g.fillStyle = 'rgba(30,16,6,.35)'), g.fillRect(0, (i * h) / 4, w, 3);
      g.fillStyle = '#f6e3b0';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `900 ${h * 0.27}px Georgia`;
      g.fillText('LAGOA DA FLORESTA', w / 2, h * 0.3, w * 0.92);
      g.font = `700 ${h * 0.17}px Arial`;
      g.fillStyle = '#ffffff';
      g.fillText('Churrasqueira · banho · paredão', w / 2, h * 0.58, w * 0.9);
      g.fillText('Siga a estrada de barro', w / 2, h * 0.81, w * 0.9);
    });
    placa.position.copy(t.em(x + Math.sin(yaw) * 0.12, y + 1.9, z + Math.cos(yaw) * 0.12));
    placa.rotation.y = yaw;
    this.cena.poe(placa);
    t.caixa(3.06, 1.16, 0.07, x + Math.sin(yaw) * 0.06, y + 1.32, z + Math.cos(yaw) * 0.06, '#5a3a22', yaw);
  }

  private update(dt: number): void {
    const ctx = this.c();
    const d = this.cena.distancia;
    const perto = d < 110;
    if (!perto) this.toca = null;
    this.sons.forEach((s, i) => ctx.audio.setOn(s, perto && this.toca === i));
    if (this.turma.length && (ctx.clock.minutes > this.ate || d > 120)) this.turma = [];
    if (d > this.cena.longe || !dt) return;
    const tt = (this.tt += dt);
    this.respingo.update(dt);
    this.luz.color.setScalar(0.55 + 0.75 * LUZ.lamp.value);
    for (const q of this.pneus) {
      q.o.position.copy(this.t.em(q.x + Math.sin(tt * 0.23 + q.f) * 0.5, this.agua + 0.07 + Math.sin(tt * 1.3 + q.f) * 0.025, q.z + Math.cos(tt * 0.19 + q.f) * 0.5));
      q.o.rotation.set(Math.sin(tt * 1.1 + q.f) * 0.05, tt * 0.06 + q.f, Math.cos(tt * 0.9 + q.f) * 0.05);
    }
    // a corda volta sozinha para o prumo
    if (!ctx.player.anchor) this.corda.rotation.x += (Math.sin(tt * 1.6) * 0.03 - this.corda.rotation.x) * Math.min(1, dt * 1.5);
    const bate = Math.abs(Math.sin(tt * 6.8));
    this.leds.forEach((m, i) => (m.material as THREE.MeshBasicMaterial).color.copy(m.userData.cor as THREE.Color).multiplyScalar(this.toca === null ? 0.18 : 0.35 + 0.9 * (i % 2 ? bate : 1 - bate)));
    const h = ctx.clock.hour;
    this.fogo.visible = h >= 17.5 || h < 5;
    if (this.fogo.visible) this.fogo.children.forEach((m, i) => (m.scale.set(0.85 + Math.sin(tt * 9 + i * 2) * 0.15, 0.75 + Math.sin(tt * 13 + i * 1.7) * 0.25 + (i % 2) * 0.2, 0.85), (m.rotation.y = tt * (1 + i * 0.3))));
    this.fumaca.forEach((m, i) => {
      m.visible = this.turma.length > 0;
      if (!m.visible) return;
      const k = (tt * 0.28 + i / 3) % 1;
      m.position.copy(this.t.em(-1.2 + Math.sin(tt + i) * 0.2 + k * 0.6, 1.1 + k * 2.6, -7.6));
      m.scale.setScalar(0.6 + k * 2);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.22 * (1 - k);
    });
  }

  guarda(): Dados {
    return { churrasco: this.dia };
  }
  volta(d: Dados): void {
    this.dia = inteiro(d.churrasco, -1, -1, 1e6);
  }
}
