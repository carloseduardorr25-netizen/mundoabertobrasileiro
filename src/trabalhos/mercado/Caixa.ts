import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import type { AudioManager } from '../../core/Audio';
import type { Input } from '../../core/Input';
import { sorteia } from '../../world/comercio/util';
import { TelaDoCaixa } from '../../ui/Mercado';
import { CAIXAS, FRUTAS, PRODUTOS } from './dados';
import type { Compra, Fregues } from './Fregueses';
import type { Loja } from './Loja';

/** Altura do tampo. */
const TAMPO = 0.895;
/** Lugares ao longo do balcão, a partir do meio dele (o + é o fundo da loja, onde o freguês põe as compras). */
const LEITOR = -0.17;
const COMECO = 0.22;
const SACOLA = -1.05;
const BALANCA = -0.95;
/** Quantas compras cabem na esteira. */
const NA_ESTEIRA = 6;

interface Item {
  c: Compra;
  malha: THREE.Mesh;
  /** Onde está e para onde vai: ao longo do balcão, de través e a altura. */
  de: THREE.Vector3;
  para: THREE.Vector3;
  t: number;
  dura: number;
  fase: 'esteira' | 'leitor' | 'balanca' | 'sacola' | 'pronto';
}

export interface DonoDoCaixa {
  /** Diz o troco certo na tela? */
  mostraTroco: () => boolean;
  /** Acabou de atender: o que faltou no caixa (centavos) e a gorjeta. */
  atendeu: (f: Fregues, faltou: number, gorjeta: number) => void;
  saiu: () => void;
}

/** O valor que o freguês entrega para pagar `total` (centavos). */
export function pagamento(total: number, r = Math.random): number {
  const notas = [100, 200, 500, 1000, 2000, 5000].filter((v) => v >= total);
  const junto = [100, 500, 1000].map((v) => Math.ceil(total / v) * v);
  const op = [...new Set([...junto, ...notas.slice(0, 2)])].filter((v) => v > total || r() < 0.15);
  return op.length ? op[Math.floor(r() * op.length)] : Math.ceil((total + 5) / 1000) * 1000;
}

/** O jogador no caixa 2: passar os produtos, pesar as frutas e dar o troco. */
export class Caixa {
  readonly tela: TelaDoCaixa;
  ativo = false;
  fregues: Fregues | null = null;
  etapa: 'vazio' | 'passa' | 'pesa' | 'troco' | 'fim' = 'vazio';
  total = 0;
  recebido = 0;
  /** Produtos passados e trocos dados desde sempre (para o tutorial). */
  passados = 0;
  trocos = 0;
  private itens: Item[] = [];
  private nota: { nome: string; valor: number }[] = [];
  private quilos = 0;
  private erros = 0;
  private espera = 0;
  private rapidez = 0;
  private fimT = 0;
  private raio = new THREE.Raycaster();
  private camera: THREE.PerspectiveCamera | null = null;
  private lente = { fov: 0, near: 0 };
  private mira = new THREE.Vector3();

  constructor(
    private loja: Loja,
    private audio: AudioManager,
    private dono: DonoDoCaixa,
    touch: boolean,
  ) {
    this.tela = new TelaDoCaixa({ toca: (x, y) => this.toca(x, y), fruta: (k) => this.escolheFruta(k), troco: (v) => this.daTroco(v), sai: () => this.sai() }, touch);
    this.toque = touch;
  }
  private toque: boolean;

  /** Um ponto do balcão (ao longo, de través, altura) no mundo. */
  private ponto(v: THREE.Vector3): THREE.Vector3 {
    return this.loja.p.em(CAIXAS.x[1] + v.y, TAMPO + v.z, CAIXAS.z - v.x);
  }
  private get som(): THREE.Vector3 {
    return this.ponto(new THREE.Vector3(LEITOR, 0, 0));
  }

  entra(): void {
    if (this.ativo) return;
    this.ativo = true;
    this.tela.abre();
    this.tela.visor([], 0);
    this.tela.fala('', '');
    this.tela.paciencia(null);
    this.audio.oneShot('click', this.som);
  }

  sai(): void {
    if (!this.ativo) return;
    this.ativo = false;
    this.larga();
    this.tela.fecha();
    this.dono.saiu();
  }

  /** O freguês volta para a frente da fila com as compras dele. */
  private larga(): void {
    if (this.fregues && this.etapa !== 'fim') {
      this.fregues.estado = 'fila';
      this.fregues.chateia(0.6);
    }
    this.limpa();
  }

  private limpa(): void {
    for (const i of this.itens) i.malha.removeFromParent();
    this.itens = [];
    this.fregues = null;
    this.etapa = 'vazio';
    this.tela.frutas(null);
    this.tela.fechaGaveta();
    this.tela.paciencia(null);
  }

  /** Começa a atender quem chegou na frente do caixa. */
  chama(f: Fregues): void {
    this.fregues = f;
    f.estado = 'caixa';
    this.etapa = 'passa';
    this.total = 0;
    this.nota = [];
    this.erros = 0;
    this.rapidez = 0;
    this.espera = 0;
    this.itens = f.compras.map((c) => {
      const base = c.tipo === 'produto' ? this.loja.soltos[c.i] : this.loja.frutas[c.i];
      const malha = new THREE.Mesh(base.geometry, base.material);
      malha.name = 'compra';
      const v = new THREE.Vector3(1.7, 0.4, 0.1);
      return { c, malha, de: v.clone(), para: v.clone(), t: 1, dura: 0.4, fase: 'esteira' as const };
    });
    this.arruma();
    for (const i of this.itens.slice(0, NA_ESTEIRA)) this.loja.p.raiz.add(i.malha);
    this.tela.visor([], 0);
    this.tela.fala(f.nome, sorteia(['Boa tarde!', 'Oi, tudo bem?', 'Pode passar, por favor.', 'Só isso mesmo hoje.', 'Rapidinho, viu?']));
  }

  /** Os que estão na esteira andam para perto do leitor. */
  private arruma(): void {
    const fila = this.itens.filter((i) => i.fase === 'esteira');
    fila.forEach((i, k) => {
      const alvo = new THREE.Vector3(COMECO + Math.min(k, NA_ESTEIRA) * 0.17, (k % 2 ? 0.07 : -0.05) + 0.04, 0);
      if (k < NA_ESTEIRA && !i.malha.parent) this.loja.p.raiz.add(i.malha);
      this.leva(i, alvo, 0.35 + k * 0.03);
    });
  }

  private leva(i: Item, para: THREE.Vector3, dura: number): void {
    i.de.lerpVectors(i.de, i.para, suave(i.t));
    i.para.copy(para);
    i.t = 0;
    i.dura = dura;
  }

  private toca(x: number, y: number): void {
    if (this.etapa !== 'passa' || !this.camera) return;
    this.raio.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const fila = this.itens.filter((i) => i.fase === 'esteira' && i.malha.parent);
    // (o dedo é grande: vale o produto mais perto do toque)
    let perto: Item | null = null;
    let menor = 0.2;
    for (const i of fila) {
      const d = this.raio.ray.distanceToPoint(i.malha.position.clone().setY(i.malha.position.y + 0.12));
      if (d < menor) [perto, menor] = [i, d];
    }
    if (perto) this.passa(perto);
  }

  /** Passa um produto (o da frente, se não disser qual). */
  passa(i = this.itens.find((q) => q.fase === 'esteira')): void {
    if (!i || this.etapa !== 'passa' || this.itens.some((q) => q.fase === 'leitor' && q.t < 0.5)) return;
    if (i.c.tipo === 'fruta') {
      i.fase = 'balanca';
      this.leva(i, new THREE.Vector3(BALANCA, -0.2, 0.09), 0.45);
      this.etapa = 'pesa';
      this.quilos = 0.4 + Math.round(Math.random() * 28) * 0.05;
      this.tela.frutas(FRUTAS, `${this.quilos.toFixed(2).replace('.', ',')} kg`);
      this.audio.oneShot('click', this.som);
      this.tela.dica('');
    } else {
      i.fase = 'leitor';
      this.leva(i, new THREE.Vector3(LEITOR, 0.0, 0.07), 0.2);
    }
    this.arruma();
  }

  escolheFruta(k: number): void {
    const i = this.itens.find((q) => q.fase === 'balanca');
    if (this.etapa !== 'pesa' || !i) return;
    if (k !== i.c.i) {
      this.audio.oneShot('erro', this.som);
      this.fregues?.chateia(0.4);
      this.tela.fala(this.fregues?.nome ?? '', `Isso não é ${FRUTAS[k].nome.toLowerCase()}, não!`);
      return;
    }
    this.tela.frutas(null);
    this.soma(FRUTAS[k].nome, Math.max(5, Math.round((this.quilos * FRUTAS[k].quilo) / 5) * 5));
    this.etapa = 'passa';
    i.fase = 'sacola';
    this.leva(i, new THREE.Vector3(SACOLA, 0.2, 0), 0.4);
  }

  private soma(nome: string, valor: number): void {
    this.passados++;
    this.nota.push({ nome, valor });
    this.total += valor;
    this.audio.oneShot('bip', this.som);
    this.tela.visor(this.nota, this.total);
  }

  private cobra(): void {
    this.etapa = 'troco';
    this.recebido = pagamento(this.total);
    this.tela.fala(this.fregues!.nome, this.recebido === this.total ? 'Tá aqui, certinho!' : sorteia(['Tem troco?', 'Tá aqui, ó.', 'Só tenho essa.']));
    this.audio.oneShot('gaveta', this.som);
    this.tela.troco(this.total, this.recebido, this.dono.mostraTroco());
  }

  daTroco(valor: number): void {
    const f = this.fregues;
    if (this.etapa !== 'troco' || !f) return;
    const certo = this.recebido - this.total;
    if (valor < certo && this.erros < 2) {
      this.erros++;
      f.chateia(0.7);
      this.audio.oneShot('erro', this.som);
      this.tela.fala(f.nome, `Tá faltando ${brl(certo - valor)}, viu?`);
      return;
    }
    this.trocos++;
    this.tela.fechaGaveta();
    this.audio.oneShot('moeda', this.som);
    const depressa = this.rapidez < 9 + this.nota.length * 2.2;
    const gorjeta = !this.erros && depressa && f.humor > 3.5 && Math.random() < 0.55 ? sorteia([10, 25, 25, 50]) : 0;
    this.tela.fala(f.nome, valor > certo ? 'Eita... obrigado, viu?' : gorjeta ? 'Que rapidez! Fica com esse trocado.' : f.humor > 3 ? sorteia(['Obrigado! Bom trabalho.', 'Valeu!', 'Deus te abençoe!', 'Até amanhã!']) : 'Hum. Tá bom.');
    this.etapa = 'fim';
    this.fimT = 1.1;
    f.compras = [];
    this.dono.atendeu(f, Math.max(0, valor - certo), gorjeta);
  }

  /** `mudo`: um quadro está por cima. */
  update(dt: number, input: Input): void {
    if (!this.ativo) return;
    if (input.apertou('Escape') || input.apertou('KeyF')) return this.sai();
    if (input.apertou('KeyE') || input.apertou('Space')) this.passa();
    if (input.apertou('Enter')) this.tela.entrega();
    for (const i of this.itens) {
      if (i.t < 1) i.t = Math.min(1, i.t + dt / i.dura);
      const v = new THREE.Vector3().lerpVectors(i.de, i.para, suave(i.t));
      i.malha.position.copy(this.ponto(v));
      if (i.t >= 1 && i.fase === 'leitor') {
        const p = PRODUTOS[i.c.i];
        this.soma(p.nome, p.preco);
        i.fase = 'sacola';
        this.leva(i, new THREE.Vector3(SACOLA, 0.18, 0), 0.32);
      } else if (i.t >= 1 && i.fase === 'sacola') {
        i.fase = 'pronto';
        i.malha.removeFromParent();
      }
    }
    const f = this.fregues;
    if (!f) {
      this.tela.dica('Ninguém na fila. Aproveite para repor as prateleiras!');
      return;
    }
    this.rapidez += dt;
    if (this.etapa === 'passa') {
      this.tela.dica(this.toque ? 'Toque nos produtos para passar no leitor' : 'Clique nos produtos (ou aperte E) para passar no leitor');
      if (this.itens.every((i) => i.fase === 'pronto' || i.fase === 'sacola')) {
        if ((this.espera += dt) > 0.4) this.cobra();
      } else this.espera = 0;
    }
    this.tela.paciencia(this.etapa === 'fim' ? null : f.paciencia);
    if (this.etapa === 'fim' && (this.fimT -= dt) <= 0) {
      this.limpa();
      this.tela.visor([], 0);
      this.tela.fala('', '');
    }
  }

  /** O olhar de quem está no caixa. Devolve se a câmera é dele. */
  olha(c: THREE.PerspectiveCamera): boolean {
    this.camera = c;
    if (!this.ativo) {
      if (!this.lente.fov) return false;
      c.fov = this.lente.fov;
      c.near = this.lente.near;
      this.lente.fov = 0;
      c.updateProjectionMatrix();
      return true;
    }
    if (!this.lente.fov) this.lente = { fov: c.fov, near: c.near };
    const { p } = this.loja;
    const emPe = c.aspect < 1;
    c.position.copy(p.em(CAIXAS.x[1] - (emPe ? 1.25 : 1.02), 1.72, CAIXAS.z - 0.22));
    // (pesando, olha para a balança; no troco, para quem está pagando)
    const alvo = this.etapa === 'pesa' ? [0.5, 0.92, emPe ? 0.6 : 0.3] : this.etapa === 'troco' ? [0.75, emPe ? 0.75 : 0.98, 0.1] : [0.55, 0.96, -0.12];
    this.mira.lerp(new THREE.Vector3(...alvo), this.mira.y ? 0.14 : 1);
    c.lookAt(p.em(CAIXAS.x[1] + this.mira.x, this.mira.y, CAIXAS.z + this.mira.z));
    c.fov = emPe ? 82 : 62;
    c.near = 0.08;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return true;
  }

  descarta(): void {
    this.sai();
    this.tela.descarta();
  }
}

const suave = (t: number): number => t * t * (3 - 2 * t);
