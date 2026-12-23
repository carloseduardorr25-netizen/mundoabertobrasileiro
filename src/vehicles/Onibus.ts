import * as THREE from 'three';
import type { PropCtx } from '../interaction/props';
import type { Interactable } from '../interaction/Interaction';
import type { PoseAnchor } from '../player/Player';
import type { Escolha, Opcao } from '../ui/Escolha';
import type { MapOnibus } from '../ui/BigMap';
import type { City } from '../world/city/City';
import type { Linha, Ponto, Sentido } from '../world/city/Rede';
import { brl } from '../economy/Wallet';
import { lugaresDoPonto } from '../world/city/ponto';
import { groundHeight } from '../world/Terrain';
import { Cena, desceDoOnibus, sobeDePassageiro, type Palco } from './embarque';
import { PASSAGEIRO, QUANTAS_LOTACOES } from './gente';
import { FICHAS } from './oficina';
import type { Carro, Guia, Transito } from './Transito';

/**
 * As linhas de ônibus. Todos os ônibus da cidade andam o tempo todo: longe de quem joga são só uma
 * conta (em que metro da rota cada um está); perto, viram um circular de verdade no trânsito, que
 * para em cada ponto e abre as portas. Dá para esperar no ponto, subir, viajar sentado, puxar a
 * cordinha ou pular a viagem.
 */

export const PASSAGEM = 150;
/** Velocidade média de quem está longe, já com as paradas e os sinais (m/s). */
const MEDIA = 5;
/** Distância entre um ônibus e o próximo da mesma linha (m). */
const INTERVALO = 800;
/** Metros de rota que passam em 1 minuto do relógio do jogo quando a tela escurece. */
const POR_MINUTO = 250;
/** Do eixo da frente até o poste do ponto (m): a porta da frente fica um metro antes dele. */
const PORTA = 2.55;
const PARADO = 5;
/** Banco livre do jogador e a porta de trás, em medidas do ônibus. */
const BANCO = new THREE.Vector3(0.53, 1.435, 0.26);
const PORTA_DE_TRAS = -4.31;
const PORTA_DA_FRENTE = 4.25;

const minutos = (m: number) => Math.max(1, Math.round(m / POR_MINUTO));
const emMinutos = (m: number) => `${minutos(m)} min`;

interface Parada {
  ponto: Ponto;
  /** Metro da rota em que a porta para. */
  d: number;
  /** Trecho da rota. */
  i: number;
}

/** Uma linha com as distâncias já somadas. */
class Rota {
  /** Metro da rota em que cada trecho começa. */
  readonly ini: number[] = [];
  readonly paradas: Parada[] = [];
  total = 0;

  constructor(
    readonly linha: Linha,
    readonly numero: number,
    readonly t: Transito,
  ) {
    const { rede } = t;
    linha.rota.forEach((q, k) => {
      const p = linha.rota[(k + 1) % linha.rota.length];
      const tr = rede.trechos[q >> 1];
      this.ini.push(this.total);
      this.total += tr.comp + rede.curva(q, rede.lado(q, 0, tr.comp), p, rede.lado(p, 0, 0)).comp;
    });
    for (const { i, ponto } of linha.pontos) this.paradas.push({ ponto, i, d: this.ini[i] + ponto.d });
    this.paradas.sort((a, b) => a.d - b.d);
  }

  /** Quanto falta de `de` até `ate`, seguindo a rota (m). */
  falta(de: number, ate: number): number {
    return (((ate - de) % this.total) + this.total) % this.total;
  }
  /** Para onde vai quem está neste metro da rota. */
  destino(d: number): string {
    const { ida, destino } = this.linha;
    return ida >= this.linha.rota.length || d < this.ini[ida] ? destino[0] : destino[1];
  }
  /** As paradas daqui para a frente, em ordem. */
  adiante(d: number): Parada[] {
    return [...this.paradas].sort((a, b) => this.falta(d, a.d) - this.falta(d, b.d));
  }
}

type Fase = 'anda' | 'abre' | 'parado' | 'fecha';

class Circular implements Guia {
  carro: Carro | null = null;
  fase: Fase = 'anda';
  t = 0;
  /** Quanto as portas estão abertas (0 a 1). */
  porta = 0;
  /** Próximas paradas marcadas no caminho do carro: [onde o eixo da frente para, qual]. */
  marcadas: { d: number; parada: Parada }[] = [];
  /** Último trecho da rota que entrou no caminho. */
  private k = 0;
  private marcos: { d: number; soma: number }[] = [];
  /** Quem passa direto pelo ponto (já parou nele antes de sumir de vista). */
  private pula: Parada | null = null;
  readonly lotacao = Math.floor(Math.random() * QUANTAS_LOTACOES);

  constructor(
    readonly rota: Rota,
    /** Metro da rota em que está a frente dele. */
    public d: number,
  ) {}

  /** Trecho da rota onde ele está. No meio de um cruzamento, passa para o começo da rua seguinte. */
  naRua(): number {
    const { ini, linha, t } = this.rota;
    let i = ini.length - 1;
    while (i > 0 && ini[i] > this.d) i--;
    if (this.d - ini[i] > t.rede.trechos[linha.rota[i] >> 1].comp - 1) {
      i = (i + 1) % ini.length;
      this.d = ini[i];
    }
    return i;
  }

  /** Põe na rua o circular de verdade. `parado` = já no ponto, de porta aberta. */
  aparece(parado: Parada | null = null): boolean {
    const { rota } = this;
    const { t, linha } = rota;
    if (parado) this.d = parado.d - PORTA;
    const i = this.naRua();
    const d = this.d - rota.ini[i];
    if (!parado) {
      t.rede.em(linha.rota[i], d, 2, L);
      if (!t.vago(L.x, L.z, 13)) return false;
    }
    this.k = i;
    this.marcos = [];
    this.marcadas = [];
    this.vindo = false;
    const c = t.cria('circular', linha.cor, linha.rota[i], d, this);
    if (!c) return false;
    this.carro = c;
    t.frota.itinerario(c.vaga, rota.numero);
    c.lotacao = this.lotacao;
    this.fase = 'anda';
    this.porta = 0;
    c.parada = this.marcadas[0]?.d ?? Infinity;
    if (parado) {
      c.v = 0;
      this.encosta(true);
      c.assenta(0);
      this.fase = 'parado';
      this.t = 0;
      this.porta = 1;
      this.mostraPortas();
      c.noPonto = true;
    } else c.v = Math.min(c.v, Math.sqrt(3 * Math.max(0, c.parada - d)));
    t.juntaCorpos();
    return true;
  }

  some(): void {
    if (!this.carro) return;
    this.pula = this.fase === 'anda' ? null : this.marcadas[0]?.parada ?? null;
    this.rota.t.tira(this.carro);
    this.carro = null;
  }

  // ---- o caminho (o trânsito pergunta)

  proximo(): Sentido {
    const { rota } = this.rota.linha;
    this.k = (this.k + 1) % rota.length;
    return rota[this.k];
  }
  /** Trecho da rota que está sendo planejado agora (o antes do último pedido). */
  private get agora(): number {
    const n = this.rota.linha.rota.length;
    return (this.k - 1 + n) % n;
  }
  /** Tem parada neste trecho: vai pela direita. */
  direita(): boolean {
    return this.rota.paradas.some((p) => p.i === this.agora);
  }
  entrou(c: Carro, p: { ini: number }): void {
    const i = this.agora;
    this.marcos.push({ d: p.ini, soma: this.rota.ini[i] - p.ini });
    for (const parada of this.rota.paradas) {
      if (parada.i !== i) continue;
      const d = p.ini + parada.ponto.d - PORTA;
      if (d < c.d - 0.3 || parada === this.pula) continue;
      this.marcadas.push({ d, parada });
    }
    this.pula = null;
    // encosta no meio-fio antes de cada parada e volta para a faixa depois
    if (this.marcadas.length === 1 && this.fase === 'anda') c.parada = this.marcadas[0].d;
  }

  /** Chega para o meio-fio na parada marcada. */
  private encosta(ja = false): void {
    const c = this.carro!;
    const [m] = this.marcadas;
    if (!m) return;
    const { rede } = this.rota.t;
    const tr = rede.trechos[m.parada.ponto.sentido >> 1];
    const lado = Math.max(0, tr.via.pista / 2 - 0.35 - c.meia - rede.faixa(tr, 0));
    if (lado < 0.1) return;
    if (ja) c.desvia(c.d - 12, c.d - 11, lado);
    else c.desvia(c.d, Math.max(c.d + 4, m.d - 5), lado);
  }

  /** Metro da rota onde está agora. */
  get onde(): number {
    const { carro: c, rota } = this;
    if (!c) return this.d;
    while (this.marcos.length > 1 && this.marcos[1].d <= c.d) this.marcos.shift();
    return (c.d + this.marcos[0].soma + rota.total) % rota.total;
  }
  /** A parada em que está ou a próxima. */
  get proxima(): Parada {
    return this.marcadas[0]?.parada ?? this.rota.adiante(this.onde + (this.carro ? PORTA : 0))[0];
  }

  /** Abre e fecha as portas, espera e sai. `segura` = alguém ainda está subindo ou descendo. */
  vive(dt: number, segura: boolean, som: (nome: 'door' | 'bell') => void): void {
    const c = this.carro!;
    this.d = this.onde;
    this.t += dt;
    const [m] = this.marcadas;
    if (this.fase === 'anda') {
      if (!m) return;
      c.parada = m.d;
      const falta = m.d - c.d;
      if (falta < 26 && !this.vindo) {
        this.vindo = true;
        this.encosta();
      }
      if (falta < 0.6 && c.v < 0.2) this.troca('abre', som);
      else if (falta < -1) this.vai();
    } else if (this.fase === 'abre') {
      c.noPonto = true;
      this.porta = Math.min(1, this.t / 0.9);
      if (this.t > 0.9) this.troca('parado');
    } else if (this.fase === 'parado') {
      if (segura) this.t = Math.min(this.t, PARADO - 1.2);
      if (this.t > PARADO) this.troca('fecha', som);
    } else {
      this.porta = Math.max(0, 1 - this.t / 0.9);
      if (segura) this.troca('abre', som);
      else if (this.t > 1) this.vai();
    }
    this.mostraPortas();
  }
  private vindo = false;
  private troca(f: Fase, som?: (nome: 'door') => void): void {
    this.fase = f;
    this.t = 0;
    som?.('door');
  }
  private vai(): void {
    const c = this.carro!;
    this.fase = 'anda';
    this.porta = 0;
    this.vindo = false;
    c.noPonto = false;
    this.marcadas.shift();
    c.parada = this.marcadas[0]?.d ?? Infinity;
    if (Math.abs(c.fora(c.d)) > 0.05) c.desvia(c.d + 1, c.d + 14, 0);
  }
  private mostraPortas(): void {
    this.carro!.estado.portaD = this.carro!.estado.atrasD = this.porta;
  }
}

export class Onibus {
  readonly rotas: Rota[];
  readonly frota: Circular[] = [];
  /** O ônibus em que o jogador está (subindo, viajando ou descendo). */
  carona: Circular | null = null;
  private cena: Cena | null = null;
  private anchor: PoseAnchor | null = null;
  /** Puxou a cordinha: desce na próxima parada. */
  private cordinha = false;
  private avisada: Parada | null = null;
  private portaPos = new THREE.Vector3(0, -500, 0);
  private noPonto: Circular | null = null;
  private lugar: Interactable;
  private banco: Interactable;
  private ocupado = 0;

  constructor(
    private ctx: PropCtx,
    private t: Transito,
    private city: City,
    private escolha: Escolha,
    /** Sentar no banco do ponto. */
    senta: (nome: string, pos: THREE.Vector3, yaw: number, extra: () => { label: string; run: () => void }[]) => void,
  ) {
    const numero: Record<string, number> = { 101: 1, 202: 2, 303: 3, 400: 4 };
    this.rotas = t.rede.linhas.map((l) => new Rota(l, numero[l.codigo] ?? 1, t));
    for (const r of this.rotas) {
      const n = Math.max(2, Math.round(r.total / INTERVALO));
      const fase = Math.random();
      for (let k = 0; k < n; k++) this.frota.push(new Circular(r, (((k + fase) * r.total) / n) % r.total));
    }
    t.onibus = this;
    for (const p of t.rede.pontos) {
      const { espera, banco } = lugaresDoPonto(p);
      const y = groundHeight(p.x, p.z);
      ctx.ix.add({
        name: `Ponto · ${p.nome}`,
        pos: new THREE.Vector3(espera[0], y + 1.1, espera[2]),
        radius: 1.7,
        actions: () => (this.noPonto && this.portaPos.distanceTo(ctx.player.root.position) < 7 ? [] : [{ label: 'Esperar o ônibus', run: () => this.espera(p) }]),
      });
      if (banco) senta('Banco do ponto', new THREE.Vector3(banco[0], y + banco[1], banco[2]), Math.atan2(Math.cos(p.ang), Math.sin(p.ang)), () => [{ label: 'Esperar o ônibus', run: () => this.espera(p) }]);
    }
    this.lugar = ctx.ix.add({
      name: 'Ônibus',
      pos: this.portaPos,
      radius: 2.8,
      actions: () => (this.noPonto && !this.carona ? [{ label: 'Subir (R$ 1,50)', run: () => this.sobe(this.noPonto!) }] : []),
    });
    this.banco = {
      name: 'Ônibus',
      pos: new THREE.Vector3(),
      actions: () => {
        const b = this.carona;
        if (!b || this.cena) return [];
        const descer = b.fase === 'abre' || b.fase === 'parado' ? { label: 'Descer aqui', run: () => this.desce() } : { label: this.cordinha ? 'Vai parar no próximo' : 'Puxar a cordinha', run: () => this.puxa() };
        return [descer, { label: 'Pular a viagem', run: () => this.pula() }];
      },
    };
  }

  /** Caminho das linhas, pontos e ônibus de agora para o mapa grande. */
  noMapa(): MapOnibus {
    const { rede } = this.t;
    return {
      linhas: this.rotas.map(({ linha }) => {
        const pts: number[] = [];
        const poe = () => pts.push(L.x, L.z, L.hx, L.hz);
        linha.rota.forEach((q, k) => {
          const p = linha.rota[(k + 1) % linha.rota.length];
          const c = rede.trechos[q >> 1].comp;
          for (let d = 0; d < c; d += 8) {
            rede.em(q, d, 0, L);
            poe();
          }
          rede.em(q, c, 0, L);
          poe();
          const cv = rede.curva(q, rede.lado(q, 0, c), p, rede.lado(p, 0, 0));
          // (na rotatória e nas esquinas o caminho já vem pela direita)
          const [f0, f1] = [rede.lado(q, 0, c), rede.lado(p, 0, 0)];
          for (let d = 4; d < cv.comp - 3; d += 4) {
            cv.em(d, L);
            const fora = f0 + ((f1 - f0) * d) / cv.comp;
            L.x += L.hz * fora;
            L.z -= L.hx * fora;
            poe();
          }
        });
        return { codigo: linha.codigo, cor: linha.cor, pts: new Float32Array(pts) };
      }),
      pontos: rede.pontos.map(({ x, z, nome, linhas }) => ({ x, z, nome, linhas })),
      carros: () =>
        this.frota.map((b) => {
          const p = b.carro?.group.position;
          const [x, z] = p ? [p.x, p.z] : this.ponto(b);
          return { x, z, codigo: b.rota.linha.codigo, cor: b.rota.linha.cor };
        }),
    };
  }

  // ---------------------------------------------------------------- a cada quadro

  /** Antes de os carros andarem: quem chegou perto vira ônibus de verdade; quem foi embora vira conta. */
  antes(dt: number): void {
    const { t } = this;
    const pulou = t.pulou;
    t.pulou = false;
    for (const b of this.frota) {
      const c = b.carro;
      if (c) {
        const p = c.group.position;
        if (b !== this.carona && (c.dist > t.some + 30 || (c.espera > 45 && t.escondido(p.x, p.z)))) b.some();
        continue;
      }
      // (não encosta no da frente da mesma linha)
      let vao = Infinity;
      for (const o of this.frota) if (o !== b && o.rota === b.rota) vao = Math.min(vao, b.rota.falta(b.d, o.d));
      const antes = b.d;
      b.d = (b.d + MEDIA * dt * (vao < INTERVALO * 0.5 ? 0.4 : 1)) % b.rota.total;
      const [x, z] = this.ponto(b);
      const cam = t.camera.position;
      if (Math.hypot(x - cam.x, z - cam.z) > t.some) continue;
      // já devia estar à vista: espera um lugar livre e escondido para aparecer
      if (!(pulou || t.escondido(x, z, 0)) || !b.aparece()) b.d = pulou ? b.d : antes;
    }
  }

  /** Depois de os carros andarem: portas, paradas e quem vai de carona. */
  depois(dt: number): void {
    const { player, audio, ix } = this.ctx;
    const jog = player.root.position;
    this.noPonto = null;
    let perto = 9;
    for (const b of this.frota) {
      const c = b.carro;
      if (!c) continue;
      const p = c.group.position;
      const d = Math.hypot(p.x - jog.x, p.z - jog.z);
      // quem está na calçada, do lado da porta, segura o ônibus um pouquinho
      const espera = b === this.carona ? !!this.cena : d < 9 && !this.carona && !player.anchor && b.fase !== 'anda' && this.segurou < 12;
      if (espera && b !== this.carona) this.segurou += dt;
      b.vive(dt, espera, (nome) => c.dist < 60 && audio.oneShot(nome, p));
      if ((b.fase === 'abre' || b.fase === 'parado') && d < perto) {
        perto = d;
        this.noPonto = b;
      }
    }
    if (this.noPonto) {
      const { rota } = this.noPonto;
      this.doCarro(this.noPonto.carro!, -1.62, 0, PORTA_DA_FRENTE, this.portaPos);
      this.portaPos.y = groundHeight(this.portaPos.x, this.portaPos.z) + 1.15;
      this.lugar.name = `Ônibus ${rota.linha.codigo} · ${rota.destino(this.noPonto.onde)}`;
    } else {
      this.portaPos.set(0, -500, 0);
      this.segurou = 0;
    }
    const b = this.carona;
    if (!b) return;
    this.acompanha();
    if (this.cena) {
      const { sons, acabou } = this.cena.passa(dt);
      for (const som of sons) audio.oneShot(som, jog);
      if (acabou) this.acabouCena();
      return;
    }
    ix.locked = this.banco;
    const prox = b.proxima;
    this.banco.name = `Ônibus ${b.rota.linha.codigo} · ${b.fase === 'anda' ? 'próxima parada' : 'parado em'}: ${prox.ponto.nome}`;
    if (this.cordinha && b.fase === 'parado') this.desce();
    else if (b.fase === 'anda' && this.avisada !== prox) {
      this.avisada = prox;
      this.ctx.hud.toast(`Próxima parada: ${prox.ponto.nome}.`, 3.5);
    }
  }
  private segurou = 0;

  /** Lugar (na rua) de um ônibus que ainda é só conta. */
  private ponto(b: Circular): [number, number] {
    const { ini, linha, t } = b.rota;
    let i = ini.length - 1;
    while (i > 0 && ini[i] > b.d) i--;
    t.rede.em(linha.rota[i], Math.min(b.d - ini[i], t.rede.trechos[linha.rota[i] >> 1].comp), 2, L);
    return [L.x, L.z];
  }

  private doCarro(c: Carro, x: number, y: number, z: number, o = new THREE.Vector3()): THREE.Vector3 {
    return o.set(x, y, z).applyQuaternion(c.group.quaternion).add(c.group.position);
  }

  // ---------------------------------------------------------------- esperar no ponto

  /** Linhas que passam no ponto, da que chega primeiro para a última. */
  chegadas(p: Ponto): { b: Circular; parada: Parada; falta: number }[] {
    const l: { b: Circular; parada: Parada; falta: number }[] = [];
    for (const r of this.rotas) {
      const parada = r.paradas.find((q) => q.ponto === p);
      if (!parada) continue;
      let melhor: { b: Circular; parada: Parada; falta: number } | null = null;
      for (const b of this.frota) {
        if (b.rota !== r) continue;
        const falta = r.falta(b.onde, parada.d - PORTA);
        if (!melhor || falta < melhor.falta) melhor = { b, parada, falta };
      }
      if (melhor) l.push(melhor);
    }
    return l.sort((a, b) => a.falta - b.falta);
  }

  private espera(p: Ponto): void {
    if (this.carona || performance.now() < this.ocupado) return;
    const l = this.chegadas(p);
    this.escolha.open(
      p.nome,
      `Passagem: ${brl(PASSAGEM)}. No bolso: ${brl(this.ctx.wallet.cents)}.`,
      l.map(({ b, parada, falta }): Opcao => {
        const prox = b.rota.adiante(parada.d + 1).slice(0, 3).map((q) => q.ponto.nome);
        return {
          nome: `${b.rota.linha.codigo} · ${b.rota.destino(parada.d)}`,
          detalhe: `${falta < 90 ? 'Chegando' : `Chega em ${emMinutos(falta)}`} · depois: ${prox.join(', ')}`,
          cor: b.rota.linha.cor,
          botao: 'Esperar',
          faz: () => this.chama(b, parada),
        };
      }),
    );
  }

  /** O relógio anda até o ônibus escolhido estar chegando. */
  private chama(b: Circular, parada: Parada): void {
    const { hud, clock, ix, player } = this.ctx;
    const falta = b.rota.falta(b.onde, parada.d - PORTA);
    if (falta < 90 && b.carro) {
      hud.toast(`O ${b.rota.linha.codigo} já está chegando.`, 3);
      return;
    }
    this.ocupado = performance.now() + 2200;
    hud.fade(`Esperando o ${b.rota.linha.codigo}...`, () => {
      if (player.anchor) player.standUp();
      ix.locked = null;
      const anda = Math.max(0, falta - 70);
      clock.advance(minutos(anda));
      this.passou(anda, b);
      // chega uns 70 m antes do ponto (se a rua ali estiver cheia, um pouco mais perto ou mais longe)
      for (const k of [70, 60, 80, 50, 95, 40]) {
        b.d = (parada.d - PORTA - k + b.rota.total * 2) % b.rota.total;
        b.naRua();
        const [x, z] = this.ponto(b);
        this.abreEspaco(x, z, 14);
        if (b.aparece()) break;
      }
      hud.toast(`Lá vem o ${b.rota.linha.codigo}!`, 3);
    });
  }

  /** Enquanto a tela escurece os outros ônibus também andam. */
  private passou(metros: number, menos: Circular): void {
    for (const o of this.frota) {
      if (o === menos) {
        o.some();
        continue;
      }
      if (o.carro && o.carro.dist < 60 && metros < 200) continue;
      o.some();
      o.d = (o.d + metros) % o.rota.total;
    }
  }

  /** Tira carros e outros ônibus de um pedaço da rua (só com a tela escura). */
  private abreEspaco(x: number, z: number, r: number): void {
    for (const o of this.frota) {
      const p = o.carro?.group.position;
      if (p && o !== this.carona && Math.hypot(p.x - x, p.z - z) < r) o.some();
    }
    this.t.abreEspaco(x, z, r);
  }

  // ---------------------------------------------------------------- subir, viajar e descer

  private palco(c: Carro): Palco {
    const ph = this.ctx.b.physics;
    return {
      assento: BANCO,
      piso: (x, z) => {
        const p = this.doCarro(c, x, 0, z);
        const hit = ph.world.castRay(new ph.R.Ray({ x: p.x, y: p.y + 0.9, z: p.z }, { x: 0, y: -1, z: 0 }), 3, true, ph.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.ctx.player.collider, c.corpo);
        p.y = hit && hit.timeOfImpact > 0.1 ? p.y + 0.9 - hit.timeOfImpact : groundHeight(p.x, p.z);
        return p;
      },
      corpo: (x, y, z) => this.doCarro(c, x, y, z),
      apoio: () => PASSAGEIRO,
      giro: () => c.group.quaternion.clone(),
      rumo: c.rumo,
    };
  }

  /** O corpo do jogador acompanha o ônibus. */
  private acompanha(): void {
    const c = this.carona!.carro!;
    const a = this.anchor!;
    this.doCarro(c, BANCO.x, BANCO.y, BANCO.z, a.pos);
    a.yaw = c.rumo;
    this.banco.pos.copy(a.pos);
    this.doCarro(c, -1.95, 0, PORTA_DE_TRAS, a.exit);
    a.exit.y = groundHeight(a.exit.x, a.exit.z);
    this.ctx.player.facing = a.yaw;
  }

  private entra(b: Circular): void {
    const c = b.carro!;
    this.carona = b;
    this.t.mirado = c;
    this.cordinha = false;
    this.avisada = null;
    this.anchor = {
      kind: 'sit',
      pos: new THREE.Vector3(),
      yaw: c.rumo,
      exit: new THREE.Vector3(),
      locked: true,
      veiculo: { corpo: c.group, assento: BANCO, apoio: () => PASSAGEIRO },
      cena: () => this.cena,
      onExit: () => {
        this.carona = this.cena = this.anchor = null;
        this.t.mirado = null;
        this.ctx.ix.locked = null;
      },
    };
    this.acompanha();
    this.ctx.player.takePose(this.anchor);
    this.ctx.ix.locked = this.banco;
  }

  sobe(b: Circular): void {
    const { player, wallet, hud, audio } = this.ctx;
    if (this.carona || player.anchor || !b.carro) return;
    if (!wallet.pay(PASSAGEM)) {
      hud.toast('Cobrador: "Sem o dinheiro não dá, macho. A passagem é R$ 1,50."', 4);
      return;
    }
    audio.oneShot('click', player.root.position);
    const vindo = { pes: player.root.position.clone(), rumo: player.facing };
    this.entra(b);
    const p = this.palco(b.carro);
    this.cena = new Cena(p, sobeDePassageiro(p, FICHAS.circular.portas!), false, vindo);
    this.depoisDaCena = 'viaja';
  }
  private depoisDaCena: 'viaja' | 'desce' = 'viaja';

  private acabouCena(): void {
    const { player, hud } = this.ctx;
    if (this.depoisDaCena === 'viaja') {
      this.cena = null;
      hud.toast('Você sentou. Aproveite a vista ou pule a viagem.', 4);
      return;
    }
    const nome = this.carona!.proxima.ponto.nome;
    const rumo = this.carona!.carro!.rumo - Math.PI / 2;
    this.anchor!.exit.copy(this.cena!.fim);
    this.cena = null;
    player.facing = rumo;
    player.standUp();
    hud.toast(`Você desceu: ${nome}.`, 3.5);
  }

  puxa(): void {
    if (this.cordinha || !this.carona) return;
    this.cordinha = true;
    this.ctx.audio.oneShot('bell', this.anchor!.pos);
    this.ctx.hud.toast(`Cordinha puxada: você desce em ${this.carona.proxima.ponto.nome}.`, 4);
  }

  desce(): void {
    const b = this.carona;
    if (!b?.carro || this.cena) return;
    const p = this.palco(b.carro);
    this.cena = new Cena(p, desceDoOnibus(p, FICHAS.circular.portas!, PORTA_DE_TRAS), false);
    this.depoisDaCena = 'desce';
  }

  /** Escolhe onde descer: a tela escurece e o relógio anda o tempo da viagem. */
  private pula(): void {
    const b = this.carona;
    if (!b || this.cena || performance.now() < this.ocupado) return;
    const aqui = b.onde + PORTA;
    // (o mesmo nome aparece na ida e na volta: fica só a primeira vez)
    const l = b.rota
      .adiante(aqui + (b.fase === 'anda' ? 0 : 5))
      .slice(0, -1)
      .filter((q, i, v) => v.findIndex((o) => o.ponto.nome === q.ponto.nome) === i);
    this.escolha.open(
      `${b.rota.linha.codigo} · ${b.rota.linha.nome}`,
      'Descer em qual parada?',
      l.map((q): Opcao => ({ nome: q.ponto.nome, detalhe: `${emMinutos(b.rota.falta(aqui, q.d))} de viagem`, cor: b.rota.linha.cor, botao: 'Ir até lá', faz: () => this.salta(b, q) })),
    );
  }

  private salta(b: Circular, q: Parada): void {
    const { hud, clock, player } = this.ctx;
    if (this.carona !== b || performance.now() < this.ocupado) return;
    this.ocupado = performance.now() + 2200;
    const metros = b.rota.falta(b.onde + PORTA, q.d);
    hud.fade(`Ônibus ${b.rota.linha.codigo}...`, () => {
      if (this.carona !== b) return;
      clock.advance(minutos(metros));
      player.standUp();
      this.passou(metros, b);
      this.city.prime(q.ponto.x, q.ponto.z);
      this.ctx.b.physics.step();
      this.abreEspaco(q.ponto.x, q.ponto.z, 22);
      b.aparece(q);
      // desce na calçada, do lado da porta de trás (ou no ponto, se o ônibus não coube)
      const { espera } = lugaresDoPonto(q.ponto);
      const onde = b.carro ? this.palco(b.carro).piso(-2.1, PORTA_DE_TRAS) : new THREE.Vector3(espera[0], groundHeight(espera[0], espera[2]), espera[2]);
      const pe = player.fits(onde) ? onde : new THREE.Vector3(espera[0], groundHeight(espera[0], espera[2]) + 0.1, espera[2]);
      // olha ao longo da calçada, para o ônibus não ficar na frente da câmera
      this.t.rede.em(q.ponto.sentido, q.ponto.d, 0, L);
      player.facing = Math.atan2(L.hx, L.hz);
      player.teleport(pe.setY(pe.y + 0.95));
      player.syncVisual(1);
      this.onChegou?.(player.facing);
      hud.toast(`Você chegou: ${q.ponto.nome}.`, 4);
    });
  }
  /** A câmera pula junto depois de uma viagem (recebe para onde o jogador olha). */
  onChegou: ((olha: number) => void) | null = null;

  /** Calçada da última parada (para o jogo salvo no meio da viagem). */
  calcada(): THREE.Vector3 | null {
    const b = this.carona;
    if (!b) return null;
    const l = b.rota.adiante(b.onde + PORTA);
    const { espera } = lugaresDoPonto(l[l.length - 1].ponto);
    return new THREE.Vector3(espera[0], groundHeight(espera[0], espera[2]) + 1.1, espera[2]);
  }

  /** Velocidade do ônibus de carona (km/h) para a tela. */
  get kmh(): number {
    return (this.carona?.carro?.v ?? 0) * 3.6;
  }
}

const L = { x: 0, z: 0, hx: 0, hz: 0 };
