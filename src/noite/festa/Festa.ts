import * as THREE from 'three';
import type { LoopSound } from '../../core/Audio';
import { dados, inteiro, lista, type Dados } from '../../core/Salvo';
import { brl } from '../../economy/Wallet';
import { lookDe } from '../../escola/elenco';
import { quemE } from '../../escola/historia/Cena';
import { NOME, TERMINO, type Amor } from '../../escola/historia/namoro';
import { CASAS, casaDe, type IdCasa } from '../../imoveis/dados';
import { danca } from '../../lazer/pecas';
import type { Anotacao } from '../../ui/Caderno';
import type { Opcao } from '../../ui/Escolha';
import { TelaDoEsporte } from '../../ui/Esporte';
import { ocupa, ocupado, passaTempo, sorteia } from '../../world/comercio/util';
import { caixaDeSom } from '../../world/dentro/moveis';
import type { Planta } from '../../world/servicos/Planta';
import type { Passagem, Predio } from '../../world/servicos/Predio';
import { ciume, corDe, eAmor, nomeDe, quemVem, vale, type Quem } from '../companhia';
import type { Danca } from '../Danca';
import { noiteDe, type Mundo } from '../mundo';
import { CABE, COMIDAS, GOSTA, PAPO, SONS, VIZINHO, type IdComida, type IdSom } from './dados';

const PI = Math.PI;
/** Quanto dura (s) e de quantos em quantos dias dá para fazer outra. */
export const DURA = 150;
export const DESCANSO = 3;
const MULTA = 5000;
const clamp = THREE.MathUtils.clamp;

interface Rolando {
  casa: IdCasa;
  comida: IdComida;
  som: IdSom;
  gente: Quem[];
  t: number;
  anima: number;
  barulho: number;
  volume: 1 | 2 | 3;
  rodadas: number;
  /** Segundos desde a última rodada de comida. */
  fome: number;
  papos: Set<Quem>;
  queixa: boolean;
  /** O vizinho ganhou um prato: reclama menos. */
  calmo: boolean;
  policia: boolean;
  pegou: boolean;
}
/** O que fica montado na sala enquanto a festa dura. */
interface Posto { p: Planta; som: LoopSound; pista: THREE.Vector3; olha: number }

/** Um balão (ou o globo): redondo, `h` de altura, com a ponta embaixo em `pos`. */
const balao = (m: Planta['m'], r: number, h: number, pos: [number, number, number], cor: string, lados = 10) =>
  m.torno(Array.from({ length: 8 }, (_, i): [number, number] => [Math.max(0.004, Math.sin((i / 7) * PI) * r), (h * (1 - Math.cos((i / 7) * PI))) / 2]), pos, cor, lados);

/** A festa em casa: comida, som, convidados, a animação e o barulho que a rua ouve. */
export class Festa {
  atual: Rolando | null = null;
  /** Em que dia foi a última e quantas já deu. */
  ultima = -99;
  feitas = 0;
  melhor = 0;
  /** Casas que ficaram bagunçadas. */
  readonly sujas = new Set<IdCasa>();
  private viu = false;
  private posto: Posto | null = null;
  readonly tela: TelaDoEsporte;

  constructor(private w: Mundo, private danca: Danca) {
    this.tela = new TelaDoEsporte(w.celular);
  }
  private get im() {
    return this.w.ctx.imoveis!;
  }

  // ------------------------------------------------------------------ o convite

  /** A linha no chaveiro de cada casa comprada. */
  opcao(casa: IdCasa): Opcao {
    return { nome: 'Dar uma festa', detalhe: this.porque(casa) || `Até ${CABE[casa]} convidados, das 18h às 23h`, cor: '#8f3fc0', botao: 'Festa!', faz: () => this.pede(casa) };
  }
  private porque(casa: IdCasa): string {
    const { clock } = this.w.ctx;
    if (this.atual) return 'A festa já está rolando';
    if (this.sujas.has(casa)) return 'Arrume a bagunça da última festa primeiro';
    const falta = this.ultima + DESCANSO - noiteDe(clock).dia;
    if (falta > 0) return `Deixe a vizinhança descansar: daqui a ${falta} ${falta > 1 ? 'dias' : 'dia'}`;
    return clock.hour < 18 || clock.hour >= 23 ? 'Festa é das 18h às 23h' : '';
  }
  pede(casa: IdCasa): void {
    const { ctx } = this.w;
    const nao = this.porque(casa);
    if (nao) return ctx.hud.toast(`${nao}.`, 4);
    if (this.im.visitas.atual) return ctx.hud.toast(`${nomeDe(this.im.visitas.atual.quem)} já está aqui. Despeça-se primeiro, e convide de novo para a festa.`, 5);
    if (!quemVem(ctx).length) return ctx.hud.toast('Festa sem ninguém é só você e o som. Faça amizade primeiro (40 pontos já bastam).', 6);
    if (this.viu) return this.escolheComida(casa);
    ctx.escolha!.open('COMO DAR UMA FESTA BOA', 'Você escolhe a comida, o som e quem vem. Durante a festa, duas barras aparecem na tela. ANIMAÇÃO: sobe quando você serve a comida, puxa conversa e dança. BARULHO NA RUA: sobe com o som alto. Se encher, o vizinho reclama e depois a polícia bate na porta! Abaixe o som um pouco quando precisar. Festa boa deixa todo mundo mais seu amigo.', [{ nome: 'Entendi!', cor: '#2f9a55', botao: 'Ok', faz: () => {
      this.viu = true;
      this.escolheComida(casa);
    } }]);
  }
  private escolheComida(casa: IdCasa): void {
    const { ctx } = this.w;
    ctx.escolha!.open('FESTA: A COMIDA', 'O que vai ter para comer?', (Object.keys(COMIDAS) as IdComida[]).map((id): Opcao => {
      const c = COMIDAS[id];
      const da = ctx.wallet.cents >= c.preco;
      return { nome: `${c.nome} · ${brl(c.preco)}`, detalhe: da ? c.detalhe : 'O dinheiro não dá', cor: c.cor, apagada: !da, botao: 'Escolher', faz: () => this.escolheSom(casa, id) };
    }));
  }
  private escolheSom(casa: IdCasa, comida: IdComida): void {
    this.w.ctx.escolha!.open('FESTA: O SOM', 'O que vai tocar?', (Object.keys(SONS) as IdSom[]).map((id): Opcao => ({ nome: SONS[id].nome, detalhe: SONS[id].detalhe, cor: SONS[id].cor, botao: 'Escolher', faz: () => this.escolheGente(casa, comida, id, new Set()) })));
  }
  private escolheGente(casa: IdCasa, comida: IdComida, som: IdSom, vem: Set<Quem>): void {
    const cabe = CABE[casa];
    const cheia = vem.size >= cabe;
    this.w.ctx.escolha!.open('FESTA: OS CONVIDADOS', `Marque quem você quer chamar: ${vem.size} de ${cabe}.`, [
      ...(vem.size ? [{ nome: 'Começar a festa!', detalhe: [...vem].map(nomeDe).join(', '), cor: '#2f9a55', botao: 'Começar', faz: () => this.comeca(casa, comida, som, [...vem]) }] : []),
      ...quemVem(this.w.ctx).map((id): Opcao => {
        const ta = vem.has(id);
        return { nome: `${ta ? '✔ ' : ''}${nomeDe(id)}`, detalhe: GOSTA[id].includes(som) ? `Adora ${SONS[som].nome.toLowerCase()}!` : ta ? 'Vem' : 'Toque para chamar', cor: corDe(id), apagada: cheia && !ta, botao: ta ? 'Tirar' : 'Chamar', faz: () => {
          ta ? vem.delete(id) : vem.add(id);
          this.escolheGente(casa, comida, som, vem);
        } };
      }),
    ]);
  }

  comeca(casa: IdCasa, comida: IdComida, som: IdSom, gente: Quem[]): void {
    const { ctx } = this.w;
    const c = COMIDAS[comida];
    if (!ctx.wallet.pay(c.preco)) return ctx.hud.toast('Faltou dinheiro para a comida.', 3);
    ocupa();
    this.ultima = noiteDe(ctx.clock).dia;
    ctx.hud.fade('Arrumando a sala e esperando o povo chegar...', () => {
      ctx.clock.advance(60);
      this.atual = { casa, comida, som, gente, t: 0, anima: 34, barulho: 8, volume: 2, rodadas: c.rodadas, fome: 20, papos: new Set(), queixa: false, calmo: false, policia: false, pegou: false };
      const amor = gente.find(eAmor);
      if (amor) ciume(ctx, amor, 4);
      this.im.m.interiores.refazDentro();
      ctx.audio.oneShot('door', ctx.player.feet());
      this.abre();
      ctx.hud.toast(`${nomeDe(gente[0])}: "Chegou a alegria! Cadê o som?"`, 5);
    }, 900);
  }
  private abre(): void {
    this.tela.abre({ modo: 'festa', times: null, solta: true, botoes: [
      { id: 'menos', nome: 'Som −', teclas: ['Minus', 'NumpadSubtract', 'BracketLeft'], letra: '−' },
      { id: 'mais', nome: 'Som +', teclas: ['Equal', 'NumpadAdd', 'BracketRight'], letra: '+' },
    ], sair: () => this.despede() });
  }
  private despede(): void {
    if (!this.atual || !this.w.livre()) return;
    this.w.ctx.escolha!.open('ACABAR A FESTA?', 'O povo ainda está animado.', [
      { nome: 'Deixar rolar', cor: '#2f9a55', botao: 'Ficar', faz: () => undefined },
      { nome: 'Acabar agora', detalhe: 'Todo mundo vai para casa', cor: '#8a8f94', botao: 'Acabar', faz: () => this.acaba('cedo') },
    ]);
  }

  // ------------------------------------------------------------------ a sala arrumada

  /** Chamado quando a casa é montada: os enfeites, a mesa e o povo, no que sobra de chão. */
  monta(p: Planta, casa: IdCasa, r: readonly [number, number, number, number], H: number, portas: Passagem[], entrada: boolean): void {
    const a = this.atual?.casa === casa ? this.atual : null;
    const predio = p.predio as Predio<string>;
    if (!a) {
      this.posto = null;
      if (this.sujas.has(casa)) predio.em('sala', () => p.poe(0, 0, 0, () => this.bagunca(p, casa, r)));
      return;
    }
    const { ctx } = p;
    const [x0, z0, x1, z1] = r;
    const meio: [number, number] = [(x0 + x1) / 2, (z0 + z1) / 2];
    // onde não pode: perto de móvel e no caminho das portas
    const vaos = portas.filter((q) => q.a === 'sala' || q.b === 'sala').map((q) => (q.eixo === 'z' ? [(q.a0 + q.a1) / 2, q.p] : [q.p, (q.a0 + q.a1) / 2]));
    if (entrada) vaos.push([0, z1]);
    const moveis = p.moveis.map((q) => ({ ...q }));
    const livre = (x: number, z: number, w = 0.3, d = 0.3) =>
      x - w > x0 + 0.1 && x + w < x1 - 0.1 && z - d > z0 + 0.1 && z + d < z1 - 0.1 &&
      moveis.every((q) => Math.abs(x - q.x) > q.w / 2 + w || Math.abs(z - q.z) > q.d / 2 + d) && vaos.every(([a0, b0]) => Math.hypot(x - a0, z - b0) > 0.75 + Math.max(w, d) * 0.5);
    const pontos = (w: number, d: number) => {
      const l: [number, number][] = [];
      for (let x = x0 + 0.3; x < x1; x += 0.2) for (let z = z0 + 0.3; z < z1; z += 0.2) if (livre(x, z, w, d)) l.push([x, z]);
      return l;
    };
    const longe = ([x, z]: [number, number], l: [number, number][]) => Math.min(...l.map(([a0, b0]) => Math.hypot(x - a0, z - b0)), 9);
    predio.em('sala', () => {
      // (a malha é a desta sala)
      const { m } = p;
      // ---- a mesa no canto livre mais longe do meio
      const jeitos: [number, number][] = [[1.5, 0.75], [0.75, 1.5], [0.95, 0.65], [0.65, 0.95], [0.6, 0.6]];
      let mesa: [number, number, number, number] = [meio[0], meio[1], 0.6, 0.6];
      for (const [w, d] of jeitos) {
        const l = pontos(w / 2 + 0.08, d / 2 + 0.08).sort((b, c) => Math.hypot(c[0] - meio[0], c[1] - meio[1]) - Math.hypot(b[0] - meio[0], b[1] - meio[1]));
        if (!l.length) continue;
        mesa = [...l[0], w, d];
        break;
      }
      const [tx, tz, tw, td] = mesa;
      p.movel(tx, tz, 0, [tw, 0.78, td], () => this.mesa(m, a.comida, tw, td));
      moveis.push({ x: tx, z: tz, w: tw, d: td });
      p.ponto('Mesa da festa', tx, 1.0, tz, 1.5, () => (!this.vale(a) ? [] : [{ label: a.rodadas ? `Servir o povo (${a.rodadas})` : 'A comida acabou', run: () => this.serve() }]));
      // ---- a caixa de som extra no chão
      const cx = pontos(0.28, 0.26).sort((b, c) => Math.hypot(c[0] - tx, c[1] - tz) - Math.hypot(b[0] - tx, b[1] - tz)).filter((q) => q[0] < x0 + 1 || q[0] > x1 - 1 || q[1] < z0 + 1 || q[1] > z1 - 1)[0];
      if (cx) {
        p.movel(cx[0], cx[1], Math.atan2(meio[0] - cx[0], meio[1] - cx[1]), [0.44, 0.9, 0.4], () => caixaDeSom(m, 0.44, 0.9, 0.38));
        moveis.push({ x: cx[0], z: cx[1], w: 0.5, d: 0.5 });
      }
      p.poe(0, 0, 0, () => this.enfeita(p, r, H));
      // ---- o povo: um aqui, outro ali, todos virados para o meio
      const onde: [number, number][] = [];
      const centro = pontos(0.35, 0.35).sort((b, c) => Math.hypot(b[0] - meio[0], b[1] - meio[1]) - Math.hypot(c[0] - meio[0], c[1] - meio[1]))[0] ?? meio;
      const chao = pontos(0.28, 0.28);
      for (let i = 0; i < a.gente.length; i++) {
        const l = [centro, ...onde] as [number, number][];
        const q = chao.map((c) => [c, Math.min(longe(c, l), 1.45) - Math.hypot(c[0] - centro[0], c[1] - centro[1]) * 0.12] as const).sort((b, c) => c[1] - b[1])[0]?.[0] ?? centro;
        onde.push(q);
      }
      a.gente.forEach((id, i) => this.convidado(p, a, id, i, onde[i], centro));
      const som = ctx.audio.loop(SONS[a.som].kind, p.em(cx?.[0] ?? tx, 1, cx?.[1] ?? tz), 0.5, 16);
      const pista = p.em(centro[0], 0, centro[1]);
      this.posto = { p, som, pista, olha: Math.atan2(onde[0][0] - centro[0], onde[0][1] - centro[1]) };
      p.cena.cada.push(() => ctx.audio.setOn(som, this.atual === a, [0, 0.22, 0.42, 0.7][a.volume]));
      p.ponto('A pista', centro[0], 0.9, centro[1], 1.0, () => (this.vale(a) ? [{ label: 'Dançar', run: () => this.dancar() }] : []));
    });
  }
  private vale(a: Rolando): boolean {
    return this.atual === a && !ocupado() && !this.danca.ativa;
  }
  private convidado(p: Planta, a: Rolando, id: Quem, i: number, [x, z]: [number, number], [mx, mz]: [number, number]): void {
    const q = p.pessoa(() => lookDe(quemE(id)!), x, z, Math.atan2(mx - x, mz - z), 'atende', 0, () => this.atual === a && a.gente.includes(id));
    let t = i * 1.3;
    const gosta = GOSTA[id].includes(a.som);
    const ritmo = { forro: 0.95, brega: 0.68, reggae: 0.55, funk: 1.05 }[a.som];
    q.manda = (mo, dt) => {
      t += dt;
      // (som baixo: conversa; animou: dança)
      const anda = a.anima + (gosta ? 22 : 0) + a.volume * 9;
      if (anda > 46 + (i % 4) * 11) return danca(mo, t * ritmo, i * 1.7);
      mo.idle(t);
      mo.armR.rotation.set(-0.55, 0, 0.05);
      mo.elbowR.rotation.x = -1.3 - Math.max(0, Math.sin(t * 0.7)) * 0.6;
      mo.head.rotation.y = Math.sin(t * 0.5) * 0.3;
    };
    p.ponto(nomeDe(id), x, 1.3, z, 1.15, () => (!this.vale(a) || !a.gente.includes(id) ? [] : [{ label: 'Puxar conversa', run: () => this.papo(id) }]));
  }
  private mesa(m: Planta['m'], comida: IdComida, w: number, d: number): void {
    m.mat('madeira');
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.bloco([0.06, 0.74, 0.06], [x * (w / 2 - 0.06), 0, z * (d / 2 - 0.06)], '#6a4630', { tapa: false });
    m.mat('tecido');
    m.bloco([w, 0.03, d], [0, 0.74, 0], '#ffffff');
    for (const s of [-1, 1]) (m.bloco([w, 0.22, 0.01], [0, 0.54, s * d / 2], '#f4d4e4', { tapa: false }), m.bloco([0.01, 0.22, d], [s * w / 2, 0.54, 0], '#f4d4e4', { tapa: false }));
    m.mat('liso', 0, { brilho: 0.4 });
    const T = 0.77;
    const longo = w >= d;
    const P = (u: number, v: number): [number, number] => (longo ? [u * w * 0.5, v * d * 0.5] : [v * w * 0.5, u * d * 0.5]);
    const bandeja = (u: number, v: number, cor: string, n: number) => {
      const [x, z] = P(u, v);
      m.cano([[x, T, z], [x, T + 0.015, z]], 0.15, '#d9dde0', 16);
      for (let i = 0; i < n; i++) { const a = i * 2.4; const k = Math.sqrt(i / n) * 0.11; m.fofo([0.05, 0.06, 0.05], [x + Math.cos(a) * k, T + 0.015, z + Math.sin(a) * k], cor, { m: 3, tapa: false }); }
    };
    const garrafa = (u: number, v: number, cor: string) => { const [x, z] = P(u, v); m.cano([[x, T, z], [x, T + 0.22, z], [x, T + 0.3, z]], 0.045, cor, 10); m.cano([[x, T + 0.3, z], [x, T + 0.33, z]], 0.02, '#e0302a', 8); };
    if (comida === 'mesa') {
      const [x, z] = P(0, 0);
      for (const [r, y, h, c] of [[0.19, 0, 0.13, '#ffe3ee'], [0.13, 0.13, 0.12, '#ffffff']] as const) {
        m.cano([[x, T + y, z], [x, T + y + h, z]], r, c, 20);
        for (let i = 0; i < 12; i++) m.fofo([0.035, 0.03, 0.035], [x + Math.cos(i * 0.524) * r * 0.9, T + y + h - 0.01, z + Math.sin(i * 0.524) * r * 0.9], i % 2 ? '#e0508a' : '#ffffff', { m: 3, tapa: false });
      }
      m.cano([[x, T + 0.25, z], [x, T + 0.33, z]], 0.008, '#3f8fd6', 6);
      m.aceso(1, () => m.fofo([0.02, 0.035, 0.02], [x, T + 0.33, z], '#ffc24a', { m: 3, tapa: false }));
      bandeja(-0.62, 0.3, '#4a2818', 14);
      bandeja(0.62, 0.3, '#d9962a', 12);
      garrafa(-0.8, -0.55, '#3fa05a');
      garrafa(0.8, -0.55, '#3a1c14');
    } else if (comida === 'churrasco') {
      const [x, z] = P(-0.3, 0);
      m.bloco([0.5, 0.03, 0.34], [x, T, z], '#9a6a3a');
      for (let i = 0; i < 6; i++) { const zz = z - 0.13 + i * 0.05; m.cano([[x - 0.24, T + 0.05, zz], [x + 0.24, T + 0.05, zz]], 0.005, '#d8c49a', 4); for (let k = 0; k < 4; k++) m.fofo([0.06, 0.05, 0.045], [x - 0.1 + k * 0.075, T + 0.03, zz], k % 2 ? '#7a3a20' : '#8f4a2a', { m: 3, tapa: false }); }
      bandeja(0.45, 0.35, '#e0b85a', 12);
      garrafa(0.75, -0.5, '#3a1c14');
      garrafa(0.45, -0.55, '#3fa05a');
    } else {
      bandeja(-0.5, 0.1, '#d9962a', 14);
      bandeja(0.1, 0.25, '#c9802a', 12);
      garrafa(0.55, -0.4, '#3fa05a');
      garrafa(0.78, 0, '#e07a1a');
    }
    for (let i = 0; i < 4; i++) { const [x, z] = P(0.3 + i * 0.13, 0.78); m.cano([[x, T, z], [x, T + 0.08, z]], 0.028, '#f4f8fa', 8); }
  }
  /** Bandeirinhas de canto a canto, balões e o globo de espelhos. */
  private enfeita(p: Planta, [x0, z0, x1, z1]: readonly [number, number, number, number], H: number): void {
    const { m } = p;
    const cores = ['#e0452e', '#f2c12e', '#2c8fd6', '#3fb05a', '#ff8ac8', '#8f5bff'];
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const y = H - 0.16;
    m.mat('liso');
    for (const [ax, az, bx, bz] of [[x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1], [x1 - 0.1, z0 + 0.1, x0 + 0.1, z1 - 0.1], [cx, z0 + 0.1, cx, z1 - 0.1]]) {
      const n = Math.max(6, Math.round(Math.hypot(bx - ax, bz - az) / 0.34));
      const P = (k: number): [number, number, number] => [ax + (bx - ax) * k, y - Math.sin(k * PI) * 0.22, az + (bz - az) * k];
      m.cano(Array.from({ length: 9 }, (_, i) => P(i / 8)), 0.006, '#e8e2d0', 4);
      const ry = -Math.atan2(bz - az, bx - ax);
      for (let i = 0; i < n; i++) { const [x, yy, z] = P((i + 0.5) / n); m.em(x, yy - 0.2, z, ry, () => { m.bloco([0.15, 0.19, 0.006], [0, 0, 0], cores[i % 6], { tapa: false }); }); }
    }
    m.mat('liso', 0, { brilho: 0.6 });
    let n = 0;
    for (const x of [x0 + 0.35, x1 - 0.35]) for (const z of [z0 + 0.35, z1 - 0.35]) for (let i = 0; i < 3; i++) {
      const [a, b, c] = [x + Math.sin(n * 2.3) * 0.16, H - 0.62 - (i % 2) * 0.2, z + Math.cos(n * 2.3) * 0.16];
      balao(m, 0.13, 0.32, [a, b, c], cores[n++ % 6]);
      m.cano([[a, b, c], [x, b - 0.55, z]], 0.004, '#ffffff', 3);
    }
    m.mat('liso', 0, { brilho: 1 });
    m.cano([[cx, H, cz], [cx, H - 0.3, cz]], 0.008, '#c9ccd0', 4);
    balao(m, 0.17, 0.34, [cx, H - 0.62, cz], '#dfe6ee', 14);
    // os pontinhos de luz coloridos passeiam pelas paredes
    const luzes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.075, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 40);
    luzes.frustumCulled = false;
    const o = new THREE.Object3D();
    for (let i = 0; i < 40; i++) luzes.setColorAt(i, new THREE.Color(cores[i % 6]));
    p.alvo.add(luzes);
    let t = 0;
    const c = p.em(cx, 0, cz);
    const [w, d] = [(x1 - x0) / 2 - 0.04, (z1 - z0) / 2 - 0.04];
    p.cena.cada.push((dt) => {
      if (!this.atual) return void (luzes.visible = false);
      t += dt * (0.25 + this.atual.volume * 0.12);
      for (let i = 0; i < 40; i++) {
        const a = i * 2.4 + t * (i % 2 ? 1 : -0.8);
        const [s, k] = [Math.sin(a), Math.cos(a)];
        const e = Math.min(w / Math.max(0.001, Math.abs(s)), d / Math.max(0.001, Math.abs(k)));
        const parede = w / Math.max(0.001, Math.abs(s)) < d / Math.max(0.001, Math.abs(k));
        o.position.set(c.x + s * e, c.y + 0.5 + ((i * 7) % 11) * 0.19, c.z + k * e);
        o.rotation.y = parede ? PI / 2 : 0;
        o.updateMatrix();
        luzes.setMatrixAt(i, o.matrix);
      }
      luzes.instanceMatrix.needsUpdate = true;
    });
    p.aoSair.push(() => (luzes.geometry.dispose(), (luzes.material as THREE.Material).dispose()));
  }
  /** O dia seguinte: copos, balões murchos e confete no chão até alguém arrumar. */
  private bagunca(p: Planta, casa: IdCasa, [x0, z0, x1, z1]: readonly [number, number, number, number]): void {
    const { m } = p;
    const cores = ['#e0452e', '#f2c12e', '#2c8fd6', '#3fb05a', '#ff8ac8', '#8f5bff'];
    m.mat('liso');
    for (let i = 0; i < 90; i++) {
      const [x, z] = [x0 + 0.3 + ((i * 0.618) % 1) * (x1 - x0 - 0.6), z0 + 0.3 + ((i * 0.3247) % 1) * (z1 - z0 - 0.6)];
      if (i < 9) m.cano([[x, 0.03, z], [x + Math.sin(i) * 0.08, 0.03, z + Math.cos(i) * 0.08]], 0.03, '#f4f8fa', 8);
      else if (i < 14) balao(m, 0.1, 0.13, [x, 0, z], cores[i % 6]);
      else m.em(x, 0, z, i, () => { m.bloco([0.05, 0.004, 0.03], [0, 0, 0], cores[i % 6], { faces: 'c', tapa: false }); });
    }
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    p.ponto('Bagunça da festa', mx, 0.7, mz, 2.4, () => (ocupado() || !this.sujas.has(casa) ? [] : [{ label: 'Arrumar a bagunça', run: () => this.arruma(casa) }]));
  }
  arruma(casa: IdCasa): void {
    const { ctx } = this.w;
    if (!passaTempo(ctx, 'Varrendo confete até debaixo do sofá...', 30, 2, () => {
      this.sujas.delete(casa);
      this.im.m.interiores.refazDentro();
      return 'Casa limpa! Achou três moedas e um pé de chinelo que não é seu.';
    })) return;
    ctx.wallet.earn?.(75);
    ctx.needs?.add('energia', -4);
  }

  // ------------------------------------------------------------------ durante a festa

  serve(): void {
    const a = this.atual;
    const { ctx } = this.w;
    if (!a) return;
    if (!a.rodadas) return ctx.hud.toast('Acabou tudo! Sobrou só a farofa.', 3);
    if (a.fome < 14) return ctx.hud.toast('Calma, o povo ainda está mastigando!', 3);
    const c = COMIDAS[a.comida];
    a.rodadas--;
    a.fome = 0;
    a.anima = Math.min(100, a.anima + c.anima);
    ctx.needs?.add('fome', 9);
    ctx.audio.multidao(ctx.player.position, true);
    ctx.hud.toast(c.serve, 4);
  }
  papo(id: Quem): void {
    const a = this.atual;
    const { ctx } = this.w;
    if (!a) return;
    const nova = !a.papos.has(id);
    ctx.hud.toast(`${nomeDe(id)}: "${nova ? PAPO[id][0] : PAPO[id][1]}"`, 5);
    if (!nova) return;
    a.papos.add(id);
    a.anima = Math.min(100, a.anima + 6);
    ctx.needs?.add('diversao', 3);
  }
  dancar(): void {
    const a = this.atual;
    const s = this.posto;
    if (!a || !s || !this.w.livre()) return;
    this.danca.comeca({ pe: s.pista, olha: s.olha, som: s.som, nivel: a.som === 'funk' ? 2 : 1, reage: (bom) => this.w.ctx.audio.multidao(s.pista, bom), fim: (r) => {
      if (r.parou || this.atual !== a) return;
      a.anima = clamp(a.anima + Math.round(r.nota / 4) - 4, 0, 100);
      this.w.ctx.needs?.add('diversao', 8);
      this.w.ctx.needs?.add('energia', -4);
      this.w.ctx.hud.toast(r.nota >= 75 ? 'Abriram a roda para você dançar! A festa pegou fogo.' : r.nota >= 45 ? 'O povo veio dançar junto.' : 'Todo mundo riu. Mas riu COM você.', 4);
    } });
  }
  /** Mexe no volume (botão, tecla ou teste). */
  som(mais: boolean): void {
    const a = this.atual;
    if (!a) return;
    const v = clamp(a.volume + (mais ? 1 : -1), 1, 3) as 1 | 2 | 3;
    if (v === a.volume) return;
    a.volume = v;
    this.w.ctx.audio.oneShot('click', this.w.ctx.player.position);
    this.w.ctx.hud.toast(['', 'Som baixo: dá para conversar.', 'Som no ponto.', 'SOM NO TALO!'][v], 2);
  }

  update(dt: number): void {
    const a = this.atual;
    if (!a || !dt) return;
    if (this.w.crime.preso) return this.saiu();
    const { tela } = this;
    // (dançando, a tela é da dança)
    if (this.danca.ativa) {
      if (tela.aberta) tela.fecha();
    } else if (!tela.aberta) this.abre();
    if (tela.apertou('mais')) this.som(true);
    if (tela.apertou('menos')) this.som(false);
    tela.update(dt);
    tela.limpa();
    a.t += dt;
    a.fome += dt;
    const s = SONS[a.som];
    a.anima = clamp(a.anima + dt * ([0, -0.55, 0.12, 0.55][a.volume] + (a.fome > 40 ? -0.5 : 0.12) + (this.danca.ativa ? 0.3 : 0)), 0, 100);
    const tarde = this.w.ctx.clock.hour >= 22 || this.w.ctx.clock.hour < 6 ? 1.35 : 1;
    a.barulho = clamp(a.barulho + dt * ([0, -3.2, 0.5, 2.1][a.volume] * (a.volume > 1 ? s.grave * tarde * (a.calmo ? 0.5 : 1) : 1)), 0, 100);
    if (tela.aberta) {
      tela.barras([{ nome: 'Animação', f: a.anima / 100, cor: a.anima > 66 ? '#3fc06a' : a.anima > 33 ? '#ffcf3a' : '#e0452e' }, { nome: 'Barulho na rua', f: a.barulho / 100, cor: a.barulho > 60 ? '#e0452e' : a.barulho > 35 ? '#ffb03a' : '#5ab0e0' }]);
      const f = Math.max(0, DURA - a.t);
      tela.tempo(`Festa: ${Math.floor(f / 60)}:${String(Math.floor(f % 60)).padStart(2, '0')}`);
      tela.botao('mais', 'Som +', a.volume < 3);
      tela.botao('menos', 'Som −', a.volume > 1);
      tela.dica(a.fome > 34 && a.rodadas ? 'O povo está com fome: sirva a mesa!' : a.barulho > 50 ? 'O som está incomodando a rua. Abaixe um pouco!' : a.t < 12 ? 'Sirva a mesa, puxe conversa e dance na pista.' : '');
    }
    if (this.danca.ativa || !this.w.livre()) return;
    if (a.t >= DURA) return this.acaba('fim');
    if (a.barulho >= 100 && !a.policia) return this.policia(a);
    if (a.barulho >= 60 && !a.queixa) return this.queixa(a);
    const duas = a.gente.filter((id): id is Amor => eAmor(id) && !!this.w.ctx.escola?.historia.namoradas.includes(id));
    if (duas.length > 1 && a.t > 25 && !a.pegou) this.flagrante(a, duas);
  }

  private queixa(a: Rolando): void {
    const { ctx } = this.w;
    a.queixa = true;
    ctx.audio.oneShot('bump', ctx.player.position);
    const v = VIZINHO[a.casa];
    ctx.escolha!.open('TOC, TOC, TOC!', `${v}: "Boa noite. Boa noite PRA QUEM, com esse som?! Tem gente querendo dormir!" O que você faz?`, [
      { nome: '"Desculpa! Já vou abaixar."', detalhe: 'O som desce e a rua acalma', cor: '#2f9a55', botao: 'Abaixar', faz: () => {
        a.volume = 1;
        a.barulho = 30;
        ctx.hud.toast('"Obrigado pela educação. Festa boa é a que termina bem."', 4);
      } },
      { nome: '"Entra! Come alguma coisa."', detalhe: a.rodadas ? 'Gasta uma rodada da mesa' : 'A comida já acabou', cor: '#c9962a', apagada: !a.rodadas, botao: 'Oferecer', faz: () => {
        a.rodadas--;
        a.calmo = true;
        a.barulho = 38;
        ctx.hud.toast('"...Isso é coxinha? Tá bom. Mas só porque é coxinha." Agora reclama a metade.', 5);
      } },
      { nome: 'Aumentar mais ainda', detalhe: 'O povo vibra. A vizinhança, não', cor: '#b0402a', botao: 'Aumentar', faz: () => {
        a.volume = 3;
        a.anima = Math.min(100, a.anima + 10);
        a.barulho = 72;
        ctx.hud.toast('"Ah, é assim? Vou ligar para a polícia!"', 4);
      } },
    ]);
  }
  private policia(a: Rolando): void {
    const { ctx, crime } = this.w;
    a.policia = true;
    a.volume = 1;
    a.barulho = 45;
    ctx.audio.oneShot('apito', ctx.player.position);
    ctx.escolha!.open('É A POLÍCIA!', 'O som parou. O cabo está na porta: "Recebemos três ligações daqui. Três! E uma era da sua tia." O que você faz?', [
      { nome: `Pagar a multa de ${brl(MULTA)}`, detalhe: 'A festa continua, com o som baixo', cor: '#2c63b8', apagada: ctx.wallet.cents < MULTA, botao: 'Pagar', faz: () => {
        ctx.wallet.pay(MULTA);
        a.anima = Math.max(0, a.anima - 12);
        ctx.hud.toast('"Som baixinho, hein? Se eu voltar, levo a caixa de som."', 5);
      } },
      { nome: '"O senhor tem razão. Acabou a festa."', detalhe: 'Sem multa, e todo mundo para casa', cor: '#2f9a55', botao: 'Acabar', faz: () => this.acaba('policia') },
      { nome: '"Daqui ninguém me tira!"', detalhe: 'Desacato: você vira procurado', cor: '#b0402a', botao: 'Peitar', faz: () => {
        const q = this.im.servico(a.casa).portas[0];
        this.acaba('policia');
        crime.sobe(1, new THREE.Vector3(q.x, q.y, q.z));
      } },
    ]);
  }
  private flagrante(a: Rolando, [x, y]: Amor[]): void {
    const { ctx } = this.w;
    const h = ctx.escola!.historia;
    a.pegou = true;
    const fora = (...l: Amor[]) => {
      a.gente = a.gente.filter((q) => !(l as string[]).includes(q));
      a.anima = Math.max(0, a.anima - 18);
    };
    const fica = (k: Amor, o: Amor): Opcao => ({ nome: `"É com a ${NOME[k]} que eu quero ficar."`, detalhe: `${NOME[o]} vai embora`, cor: corDe(k), botao: 'Dizer', faz: () => {
      h.magoa(o);
      fora(o);
      ctx.hud.toast(`${NOME[o]}: "${TERMINO[o]}"`, 6);
    } });
    ctx.escolha!.open('O SOM PAROU', `${NOME[x]} e ${NOME[y]} se olharam. Depois olharam para você. ${NOME[x]}: "Como assim, NAMORADA dele? Eu sou a namorada dele!"`, [
      fica(x, y), fica(y, x),
      { nome: '"Errei com vocês duas. Desculpa."', detalhe: 'As duas vão embora, mas com respeito', cor: '#8a8f94', botao: 'Dizer', faz: () => {
        h.magoa(x, 12);
        h.magoa(y, 12);
        fora(x, y);
        ctx.hud.toast('As duas foram embora juntas. Pelo menos você falou a verdade.', 5);
      } },
    ]);
  }

  acaba(como: 'fim' | 'cedo' | 'policia'): void {
    const a = this.atual;
    if (!a) return;
    const { ctx, crime } = this.w;
    ocupa();
    this.tela.fecha();
    const nota = Math.round(a.anima * (como === 'fim' ? 1 : como === 'cedo' ? clamp(a.t / DURA + 0.2, 0, 1) : 0.6));
    ctx.hud.fade(como === 'policia' ? 'O povo saiu de fininho...' : 'O último foi embora abraçado com um balão...', () => {
      ctx.clock.advance(20);
      for (const id of a.gente) vale(ctx, id, clamp(Math.round((nota - 25) / 8), -2, 9) + (a.papos.has(id) ? 2 : 0));
      this.feitas++;
      this.melhor = Math.max(this.melhor, nota);
      ctx.needs?.add('diversao', 8 + Math.round(nota / 4));
      if (nota >= 75) crime.fama(2);
      this.sujas.add(a.casa);
      this.fecha();
      this.im.m.interiores.refazDentro();
      ctx.hud.toast(`Festa nota ${(nota / 10).toFixed(1).replace('.', ',')}! ${nota >= 75 ? 'O bairro vai falar dela a semana toda. Seus convidados gostam ainda mais de você.' : nota >= 45 ? 'Foi boa! Os convidados gostaram.' : sorteia(['Faltou animação. Da próxima, sirva mais e dance mais.', 'Teve gente que dormiu no sofá.'])} Agora a sala está uma bagunça.`, 8);
    }, 900);
  }
  private fecha(): void {
    this.tela.fecha();
    if (this.posto) this.w.ctx.audio.setOn(this.posto.som, false);
    this.posto = null;
    this.atual = null;
  }
  /** O dono saiu de casa no meio da festa. */
  saiu(): void {
    const a = this.atual;
    if (!a) return;
    this.fecha();
    this.sujas.add(a.casa);
    for (const id of a.gente) vale(this.w.ctx, id, -2);
    this.im.m.interiores.esquece(this.im.servico(a.casa));
    this.w.ctx.hud.toast('Você largou a própria festa! O povo comeu tudo e foi embora sem entender.', 5);
  }

  linhas(): Anotacao[] {
    if (!CASAS.some((c) => this.im.minha(c.id))) return [{ titulo: 'Festa em casa', detalhe: 'Quando você comprar uma casa, dá para dar festa nela: use o chaveiro perto da porta, das 18h às 23h.' }];
    return [{ titulo: 'Festa em casa', feito: this.melhor >= 75, detalhe: `Use o chaveiro perto da porta da sua casa, das 18h às 23h, a cada ${DESCANSO} dias. ${this.feitas ? `Festas: ${this.feitas}. Melhor nota: ${(this.melhor / 10).toFixed(1).replace('.', ',')}.` : 'Você ainda não deu nenhuma.'}${this.sujas.size ? ` Falta arrumar: ${[...this.sujas].map((c) => casaDe(c).curto).join(', ')}.` : ''}` }];
  }
  guarda(): Dados {
    return { ultima: this.ultima, feitas: this.feitas, melhor: this.melhor, sujas: [...this.sujas], viu: this.viu };
  }
  volta(d: Dados): void {
    if (this.atual) this.fecha();
    d = dados(d);
    this.ultima = inteiro(d.ultima, -99, -99);
    this.feitas = inteiro(d.feitas, 0, 0);
    this.melhor = inteiro(d.melhor, 0, 0, 100);
    this.viu = d.viu === true;
    this.sujas.clear();
    for (const q of lista(d.sujas)) if (CASAS.some((c) => c.id === q)) this.sujas.add(q as unknown as IdCasa);
  }
}
