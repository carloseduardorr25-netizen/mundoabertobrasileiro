import * as THREE from 'three';
import { formaDe, pinturaDe } from './aparencia';
import { IMAGEM, JUNTA as J, PESCOCO_FINO, corpoSolto, type Cabelo, type Corte, type Barba, type Porte } from './corpo';
import { pinta, type Estampa } from './roupa';
import { Esqueleto } from './esqueleto';
import { Vida } from './vida';
import './classico';
import './gente';
import { Real, type Pacote } from './real/Real';

/** Roupa de uma pessoa. */
export interface Outfit {
  name: string;
  shirt: string;
  stripe: string;
  shorts: string;
  cap: string | null;
  sandal?: string;
  /** Sem camisa (o calor de Fortaleza!). */
  shirtless?: boolean;
  /** Desenho da camisa (sem isso, uma faixa no peito). */
  estampa?: Estampa;
  /** Número nas costas (camisa de time). */
  numero?: string;
  /** O que vai escrito no peito da camisa de time (sem isso, REAL). */
  peito?: string;
  /** Touca de cozinha no lugar do boné. */
  touca?: boolean;
  /** Saia ou vestido no lugar da bermuda. */
  saia?: boolean;
  /** Calça comprida e sapato fechado no lugar da bermuda e do chinelo. */
  calca?: boolean;
  /** Tênis fechado e meia no lugar do chinelo (nos esportes de quadra). */
  tenis?: boolean;
  /** Gola dobrada (polo e camisa de botão). */
  gola?: boolean;
  /** Boné com a aba para trás ou chapéu de pano, no lugar do boné de frente. */
  chapeu?: 'tras' | 'balde';
  /** O pano de baixo (sem isso, sai da estampa da camisa). */
  pano?: 'liso' | 'jeans' | 'tactel' | 'cargo' | 'florido';
  /** Solado e meia do tênis. */
  sola?: string;
  /** Montada peça por peça: o calçado é o dela, e não o que vale com qualquer roupa. */
  pecas?: boolean;
}

export interface Look {
  skin: string;
  hair: string;
  outfit: Outfit;
  /** Barriga um pouco maior (para NPCs). */
  belly?: boolean;
  /** Bigode. */
  mustache?: boolean;
  mulher?: boolean;
  /** Mais idade: marcas no rosto. */
  idosa?: boolean;
  /** Cabelo comprido solto (mulher; sem isso fica preso num coque). */
  solto?: boolean;
  /** Corte (sem isso, o cabelo normal). */
  corte?: Corte;
  /** Luzes: mechas claras em qualquer corte. */
  mechas?: boolean;
  barba?: Barba;
  /** Cor da barba e da sobrancelha quando o cabelo está pintado (sem isso, a do cabelo). */
  fio?: string;
  /** Tirou o boné (para mostrar o corte novo), mesmo com roupa de boné. */
  semBone?: boolean;
  /** Cor do calçado comprado na sapataria (vale com qualquer roupa). */
  calcado?: string;
  /** O corpo de quem joga, com dedos, rosto que mexe e sombra pintada (ver classico.ts). */
  fino?: number;
  /** Músculo e gordura de quem joga (ver corpo/Corpo.ts). */
  massa?: [number, number];
  /** Risquinho na sobrancelha. */
  risco?: boolean;
  /** O jeito do corpo (sem isso: gordo com `belly`, senão sai da pessoa). */
  corpo?: Porte['corpo'];
  /** Qual dos rostos (0 a 5; sem isso sai da pessoa: a mesma tem sempre o mesmo). */
  rosto?: number;
  /** Penteado de mulher (sem isso, sai da pessoa). */
  cabelo?: Cabelo;
}

export const OUTFITS: Outfit[] = [
  { name: 'Camisa do Verdão', shirt: '#1f8f3a', stripe: '#ffffff', shorts: '#4a6488', cap: '#b52a22', estampa: 'time', numero: '10', chapeu: 'tras', pano: 'jeans' },
  { name: 'Regata branca', shirt: '#f2f2ee', stripe: '#f2f2ee', shorts: '#3a3a3a', cap: null, estampa: 'regata' },
  { name: 'Camisa de surfe', shirt: '#2c9fd6', stripe: '#ffd21f', shorts: '#e98d2f', cap: '#1d1d1d', estampa: 'surfe' },
  { name: 'Camisa do Tubarão', shirt: '#1d3f8f', stripe: '#d62f2f', shorts: '#f2f2ee', cap: '#1d3f8f', estampa: 'listras', numero: '9' },
  { name: 'Sem camisa (calor!)', shirt: '#b07a52', stripe: '#b07a52', shorts: '#2f4f86', cap: null, shirtless: true },
];

/** Roupas à venda nas lojas do Centro: depois de compradas, ficam no guarda-roupa de casa. */
export const ROUPAS_DA_LOJA: (Outfit & { preco: number })[] = [
  { name: 'Camisa social azul', shirt: '#9cc3e6', stripe: '#ffffff', shorts: '#2b2f3a', cap: null, estampa: 'botoes', sandal: '#2a1a10', calca: true, preco: 3990 },
  { name: 'Camisa florida', shirt: '#e85a3a', stripe: '#ffd21f', shorts: '#f2ead8', cap: null, estampa: 'flores', sandal: '#3b2616', preco: 2990 },
  { name: 'Camiseta preta', shirt: '#1d1d1f', stripe: '#c62828', shorts: '#3d5478', cap: '#1d1d1f', estampa: 'faixa', sandal: '#1d1d1d', calca: true, preco: 1990 },
  { name: 'Camisa polo listrada', shirt: '#f2f2ee', stripe: '#1f6b4a', shorts: '#8a7a5a', cap: null, estampa: 'listras', sandal: '#5a3a22', preco: 3490 },
];
/** Calçados à venda (o nome e a cor). */
export const CALCADOS: { nome: string; cor: string; preco: number }[] = [
  { nome: 'Chinelo das tiras azuis', cor: '#2c63b8', preco: 790 },
  { nome: 'Sandália de couro', cor: '#5a3218', preco: 2490 },
  { nome: 'Chinelo preto', cor: '#1d1d1d', preco: 890 },
];

/** Uniforme de quem trabalha na padaria (camisa branca, avental e touca). */
export const UNIFORME_PADARIA: Outfit = { name: 'Uniforme da padaria', shirt: '#f7f7f2', stripe: '#c62828', shorts: '#2f2f2f', cap: '#ffffff', sandal: '#1d1d1d', estampa: 'avental', touca: true, calca: true };

/** A roupa montada peça por peça nas lojas (ver visual/pecas.ts). Começa igual à primeira. */
export const MEU_JEITO: Outfit = { ...OUTFITS[0], name: 'Do meu jeito', pecas: true };
/** Tudo o que é roupa de quem joga (e não uniforme): os jogos salvos guardam o nome. */
export const ROUPAS: Outfit[] = [...OUTFITS, ...ROUPAS_DA_LOJA, MEU_JEITO];

/** O que o salão e a sapataria mexem. */
export type Aparencia = Pick<Look, 'hair' | 'corte' | 'mechas' | 'barba' | 'fio' | 'mustache' | 'semBone' | 'calcado'>;

type Ponto = [number, number, number];
/**
 * Onde as mãos e os pés se apoiam (pedal, guidão, volante), em metros a partir do assento: x para o
 * lado esquerdo do veículo, y para cima, z para a frente. Primeiro o lado esquerdo (x positivo), depois o direito.
 */
export interface Apoio {
  pes: [Ponto, Ponto];
  maos: [Ponto, Ponto];
  /** Quanto o tronco vai para a frente (rad). */
  tronco: number;
  /** Quanto o tronco tomba para o lado direito (rad). */
  lado?: number;
  /** Quanto a ponta de cada pé está para baixo (rad); sem isso, o pé longe do assento se estica sozinho. */
  pontas?: [number, number];
  /** Quanto a cabeça se abaixa a mais (rad): no grau, para olhar a rua. */
  cabeca?: number;
}

/** Ponta do pé de quem está sentado: esticada quando o apoio está longe (`y` a partir do assento). */
export const pontaDoPe = (y: number): number => THREE.MathUtils.clamp((-0.62 - y) * 2.4, 0, 0.55);

/** Quanto o quadril de quem senta fica abaixo da posição em pé (o assento amassa um pouco). */
export const SENTADO = 0.8;

const COXA = J.quadril - J.joelho;
const CANELA = J.joelho - J.tornozelo;
const BRACO = J.ombro - J.cotovelo;
/** Do cotovelo ao meio da palma da mão. */
const ANTEBRACO = J.cotovelo - 0.79;
const QUADRIL_Y = 0.93;
const CINTURA_Y = 0.98;

const suave = (t: number) => t * t * (3 - 2 * t);
const Q = new THREE.Quaternion();

/**
 * Uma pessoa: uma malha só, dobrada por ossos, com rosto e roupa pintados numa imagem. Usada pelo
 * jogador e por todo mundo do bairro. A origem fica nos pés; frente para +z.
 *
 * Coxas, braços e as outras juntas giram em x: negativo leva o membro para a frente; no joelho,
 * positivo dobra a canela para trás; no cotovelo, negativo dobra o antebraço para a frente.
 */
export class CharacterModel {
  readonly group = new THREE.Group();
  readonly hips: THREE.Bone;
  readonly spine: THREE.Bone;
  readonly head: THREE.Bone;
  readonly legL: THREE.Bone;
  readonly legR: THREE.Bone;
  readonly kneeL: THREE.Bone;
  readonly kneeR: THREE.Bone;
  readonly footL: THREE.Bone;
  readonly footR: THREE.Bone;
  readonly armL: THREE.Bone;
  readonly armR: THREE.Bone;
  readonly elbowL: THREE.Bone;
  readonly elbowR: THREE.Bone;
  readonly mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private tela = document.createElement('canvas');
  private ossos: THREE.Bone[] = [];
  private lugares: THREE.Vector3[] = [];
  /** O corpo novo em teste (ver real/Real.ts), por cima do de sempre. */
  private real: Real | null = null;
  private fase = 0;
  private antes = -1;
  // passagem de uma pose para a outra
  private estado = '';
  private retrato: THREE.Quaternion[];
  private retratoY = QUADRIL_Y;
  private mistura = 1;
  /** O rosto (e as mãos de quem joga). */
  private vida!: Vida;
  /** Quanto cada mão está fechada (0 solta, 1 fechada): sem isso, sai da pose. */
  aperta: [esquerda: number, direita: number] | null = null;

  /** `nitidez` 2 dobra a imagem do rosto e da roupa (para quem fica sempre perto da câmera). */
  constructor(
    private look: Look,
    private nitidez = 1,
  ) {
    const ombro = J.ombroX - (look.mulher ? 0.02 : 0);
    const { ossos } = this;
    const { lugares } = this;
    const osso = (pai: THREE.Bone | null, base: [number, number, number], x: number, y: number, z: number): THREE.Bone => {
      const b = new THREE.Bone();
      b.position.set(x - base[0], y - base[1], z - base[2]);
      pai?.add(b);
      ossos.push(b);
      lugares.push(new THREE.Vector3(x, y, z));
      return b;
    };
    const B: [number, number, number] = [0, QUADRIL_Y, 0];
    const C: [number, number, number] = [0, CINTURA_Y, 0];
    // (na ordem de OSSO, em corpo.ts)
    this.hips = osso(null, [0, 0, 0], ...B);
    this.spine = osso(this.hips, B, ...C);
    this.head = osso(this.spine, C, 0, 1.45, -0.012);
    const braco = (s: number) => {
      const o: [number, number, number] = [s * ombro, J.ombro, 0];
      const a = osso(this.spine, C, ...o);
      return [a, osso(a, o, s * (ombro + 0.006), J.cotovelo, 0)];
    };
    [this.armL, this.elbowL] = braco(-1);
    [this.armR, this.elbowR] = braco(1);
    const perna = (s: number) => {
      const o: [number, number, number] = [s * J.pernaX, J.quadril, 0];
      const c = osso(this.hips, B, ...o);
      return [c, osso(c, o, s * J.pernaX, J.joelho, 0.004)];
    };
    [this.legL, this.kneeL] = perna(-1);
    [this.legR, this.kneeR] = perna(1);
    this.footL = osso(this.kneeL, [0, J.joelho, 0.004], 0, J.tornozelo, -0.006);
    this.footR = osso(this.kneeR, [0, J.joelho, 0.004], 0, J.tornozelo, -0.006);

    this.retrato = ossos.map(() => new THREE.Quaternion());

    this.tela.width = this.tela.height = IMAGEM * this.nitidez;
    const tex = new THREE.CanvasTexture(this.tela);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ map: tex, vertexColors: true }));
    this.mesh.name = 'pessoa';
    this.mesh.castShadow = true;
    // (tamanho fixo: não precisa recalcular a cada pose)
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.25);
    this.mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-0.45, 0, -0.3), new THREE.Vector3(0.45, 1.8, 0.35));
    this.mesh.add(this.hips);
    this.mesh.updateMatrixWorld(true);
    // quem joga tem o esqueleto completo: juntas de ajuda, dedos e rosto; os outros, só o rosto
    const mais = new Esqueleto(ossos, (i) => lugares[i], PESCOCO_FINO, !!look.fino);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton([...ossos, ...mais.ossos]));
    this.vida = new Vida(mais);
    // (as poses mexem nos 13 ossos de sempre; os outros se arrumam na hora de desenhar)
    const { mesh, vida } = this;
    mesh.updateMatrixWorld = (f) => {
      if (!look.fino) vida.sozinho(this.head);
      else Vida.alvo.set(0, 0.16, 0.06).applyMatrix4(this.head.matrixWorld);
      mais.ajusta();
      this.real?.ajusta();
      THREE.SkinnedMesh.prototype.updateMatrixWorld.call(mesh, f);
    };
    this.group.add(this.mesh);
    this.solta();
    this.setOutfit(look.outfit);
  }

  /** Como é a pessoa agora (para desenhar outra igual). */
  get jeito(): Look {
    return { ...this.look, outfit: this.outfit };
  }

  /** Roupa que está vestindo agora. */
  outfit!: Outfit;

  setOutfit(o: Outfit): void {
    this.outfit = o;
    const look = { ...this.look, outfit: o };
    this.mesh.geometry = corpoSolto(formaDe(look), this.simples);
    const c = this.tela.getContext('2d')!;
    c.setTransform(this.nitidez, 0, 0, this.nitidez, 0, 0);
    pinta(c, pinturaDe(look));
    this.mesh.material.map!.needsUpdate = true;
    this.mostra();
  }

  private simples: 0 | 1 | 2 = 0;
  /** Corpo inteiro (0) ou mais simples (1, 2), para quem está longe. */
  detalhe(n: 0 | 1 | 2): void {
    if (n === this.simples) return;
    this.simples = n;
    this.mesh.geometry = corpoSolto(formaDe({ ...this.look, outfit: this.outfit }), n);
  }

  /** Liga ou desliga a sombra desta pessoa. */
  fazSombra(sim: boolean): void {
    this.mesh.castShadow = sim;
  }

  /** Liga (ou desliga) o corpo novo em teste. */
  poeReal(p: Pacote | null): void {
    if (this.real) this.mesh.remove(this.real.mesh), this.real.mesh.skeleton.dispose(), (this.real = null);
    if (p) (this.real = new Real(p, this.ossos, this.lugares)), this.mesh.add(this.real.mesh);
    this.mostra();
  }
  /** O corpo novo só existe com a roupa e o cabelo de começo: com outra roupa, volta o de sempre. */
  private mostra(): void {
    const { corte, semBone, calcado, mechas, barba } = this.look;
    const sim = !!this.real && this.outfit.name === OUTFITS[0].name && !corte && !semBone && !calcado && !mechas && barba === 'cavanhaque';
    if (this.real) this.real.mesh.visible = sim;
    this.mesh.material.visible = !sim;
    this.mesh.castShadow = !sim;
  }
  /** O corpo novo, quando é ele que aparece. */
  private get novo(): Real | null {
    return this.real?.mesh.visible ? this.real : null;
  }

  /** O que o salão mexe: cor do cabelo, corte, barba e boné. */
  get aparencia(): Aparencia {
    const { hair, corte, mechas, barba, fio, mustache, semBone, calcado } = this.look;
    return { hair, corte, mechas, barba, fio, mustache, semBone, calcado };
  }
  mudaAparencia(p: Partial<Aparencia>): void {
    Object.assign(this.look, p);
    this.setOutfit(this.outfit);
  }

  /** O corpo encheu ou secou: a mesma roupa por cima. */
  encorpa(massa: [number, number]): void {
    const { massa: m } = this.look;
    if (m?.[0] === massa[0] && m[1] === massa[1]) return;
    // (com comida na mão, o corpo está sem a mão aberta: muda depois)
    if (this.mesh.geometry.name === 'corpo sem mão') return;
    this.look.massa = massa;
    this.mesh.geometry = corpoSolto(formaDe({ ...this.look, outfit: this.outfit }), this.simples);
  }

  /** Mexe a boca por alguns segundos, como quem fala. */
  fala(segundos: number): void {
    this.vida.falando = segundos;
    if (this.real) this.real.vida.falando = segundos;
  }

  /** Não vai mais aparecer: devolve a memória da imagem do rosto e da roupa. */
  descarta(): void {
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
    this.mesh.skeleton.dispose();
  }

  /** Troca a pele, o cabelo e o jeito (fregueses são sempre outros). */
  vira(look: Look): void {
    this.look = look;
    this.setOutfit(look.outfit);
  }

  /** Onde cada osso está agora, a partir da pose em pé: 3 linhas de 4 números por osso (para a gente da rua). */
  medeOssos(saida: Float32Array, em: number): void {
    this.group.updateMatrixWorld(true);
    const m = new THREE.Matrix4();
    this.ossos.forEach((b, i) => {
      const e = m.multiplyMatrices(b.matrixWorld, this.mesh.skeleton.boneInverses[i]).elements;
      for (let l = 0; l < 3; l++) saida.set([e[l], e[l + 4], e[l + 8], e[l + 12]], em + (i * 3 + l) * 4);
    });
  }

  // ------------------------------------------------------------- poses

  /**
   * Faz a pose de agora. Quando o `estado` muda (parou, pulou, sentou), a passagem é suave em vez
   * de um pulo de uma pose para a outra.
   */
  pose(estado: string, dt: number, faz: () => void): void {
    if (estado !== this.estado) {
      this.ossos.forEach((b, i) => this.retrato[i].copy(b.quaternion));
      this.retratoY = this.hips.position.y;
      this.mistura = this.estado ? 0 : 1;
      this.estado = estado;
    }
    faz();
    if (this.look.fino) (this.novo?.vida ?? this.vida).tick(dt, estado, this.elbowL.rotation.x, this.elbowR.rotation.x, this.aperta);
    if (this.mistura >= 1) return;
    this.mistura = Math.min(1, this.mistura + dt / (this.novo ? 0.26 : 0.17));
    const k = suave(this.mistura);
    this.ossos.forEach((b, i) => {
      Q.copy(b.quaternion);
      b.quaternion.slerpQuaternions(this.retrato[i], Q, k);
    });
    this.hips.position.y = THREE.MathUtils.lerp(this.retratoY, this.hips.position.y, k);
  }

  /** Volta para a pose em pé, braços soltos. */
  solta(): void {
    this.hips.position.set(0, QUADRIL_Y, 0);
    for (const b of [this.hips, this.spine, this.head, this.legL, this.legR, this.kneeL, this.kneeR, this.footL, this.footR, this.armL, this.armR, this.elbowL, this.elbowR]) b.rotation.set(0, 0, 0);
    this.armL.rotation.z = -0.07;
    this.armR.rotation.z = 0.07;
    this.elbowL.rotation.x = this.elbowR.rotation.x = -0.16;
  }

  /** Pose parada: respira e muda o peso de lado bem devagar. */
  idle(t: number): void {
    if (this.novo) return this.novo.parado(t);
    this.solta();
    const r = Math.sin(t * 1.6);
    this.spine.rotation.x = r * 0.008;
    this.armL.rotation.x = 0.02 + r * 0.02;
    this.armR.rotation.x = 0.02 - r * 0.02;
    this.head.rotation.y = Math.sin(t * 0.37) * 0.16;
    this.head.rotation.x = Math.sin(t * 0.53) * 0.04;
    if (!this.look.fino) return;
    // o jeito dele parado: peso numa perna, pés abertos, peito para a frente e queixo erguido
    this.legL.rotation.z = -0.075;
    this.legR.rotation.set(-0.1, 0.16, 0.085);
    this.kneeR.rotation.x = 0.16;
    this.footL.rotation.set(0, -0.2, 0.075);
    this.footR.rotation.set(-0.06, 0.26, -0.085);
    this.hips.rotation.z = 0.03;
    this.spine.rotation.z = -0.04;
    this.spine.rotation.x -= 0.03;
    this.head.rotation.x -= 0.015;
    this.head.rotation.z = 0.025;
    this.armL.rotation.z = -0.105;
    this.armR.rotation.z = 0.13;
    this.elbowL.rotation.x = -0.26;
    this.elbowR.rotation.x = -0.34;
    this.assenta();
  }

  /** Soma um giro na cabeça (e um pouco no tronco) por cima da pose: `x` para baixo, `y` para a esquerda. */
  olhaPara(x: number, y: number): void {
    if (Math.abs(x) + Math.abs(y) < 0.002) return;
    this.spine.rotation.y += y * 0.25;
    this.head.rotation.x += x;
    this.head.rotation.y += y * 0.75;
  }

  /** Metros por volta completa do passo nesta velocidade. */
  passada(v: number): number {
    if (this.novo) return this.novo.gestos.passada(v);
    const corre = THREE.MathUtils.smoothstep(v, 2.8, 4.6);
    return (1.76 * Math.sin(Math.min(0.6, 0.12 + 0.25 * v) * (1 - 0.06 * corre))) / (0.6 - 0.3 * corre);
  }
  get faseDoPasso(): number {
    return this.fase;
  }

  /** Anda sozinho no passo de 1,4 m/s (NPCs). `t` em segundos. */
  walk(t: number): void {
    const dt = this.antes < 0 ? 0 : THREE.MathUtils.clamp(t - this.antes, 0, 0.1);
    this.antes = t;
    this.anda(1.4 * dt, 1.4);
  }

  /**
   * Anda ou corre `dist` metros na velocidade `v`: o pé que está no chão recua na mesma medida em
   * que o corpo avança, então ele não escorrega.
   */
  anda(dist: number, v: number): void {
    if (this.novo) {
      this.fase = (((this.fase + dist / this.passada(v)) % 1) + 1) % 1;
      return this.novo.anda(this.fase, dist, v);
    }
    const corre = THREE.MathUtils.smoothstep(v, 2.8, 4.6);
    const amp = Math.min(0.6, 0.12 + 0.25 * v) * (1 - 0.06 * corre);
    const chao = 0.6 - 0.3 * corre;
    const ciclo = (1.76 * Math.sin(amp)) / chao;
    this.fase = (this.fase + dist / Math.max(0.2, ciclo)) % 1;
    const perna = (f: number, coxa: THREE.Bone, joelho: THREE.Bone, pe: THREE.Bone) => {
      let th: number;
      let k: number;
      let sola: number;
      if (f < chao) {
        // apoiado: do calcanhar na frente até a ponta do pé atrás
        const u = f / chao;
        th = -amp + 2 * amp * u;
        k = 0.05 + (0.16 + 0.34 * corre) * Math.sin(Math.PI * Math.min(1, u * 1.15)) + 0.3 * Math.max(0, u - 0.75) * 4 * (0.4 + corre);
        sola = u < 0.18 ? -0.28 * (1 - u / 0.18) * (1 - corre) : u > 0.6 ? ((u - 0.6) / 0.4) * (0.55 + 0.35 * corre) : 0;
      } else {
        const u = (f - chao) / (1 - chao);
        const e = suave(u);
        const k0 = 0.05 + 0.3 * (0.4 + corre);
        th = amp - 2 * amp * e - (0.22 + 0.5 * corre) * Math.sin(Math.PI * u) * 0.6;
        k = k0 * (1 - e) + 0.05 * e + (0.75 + 0.95 * corre) * Math.sin(Math.PI * Math.min(1, u * 1.12)) ** 1.4;
        sola = (0.55 + 0.35 * corre) * (1 - e) - 0.28 * (1 - corre) * e + 0.5 * Math.sin(Math.PI * u) * (0.4 + corre);
      }
      coxa.rotation.x = th;
      joelho.rotation.x = k;
      pe.rotation.x = sola - th - k;
    };
    const f = this.fase;
    perna(f, this.legL, this.kneeL, this.footL);
    perna((f + 0.5) % 1, this.legR, this.kneeR, this.footR);
    // braços contra as pernas; correndo, cotovelos dobrados
    const s = Math.cos((f / 1) * Math.PI * 2 - (0.3 - chao / 2) * 2);
    const b = amp * (0.62 + 0.5 * corre);
    this.armL.rotation.x = s * b - 0.1 * corre;
    this.armR.rotation.x = -s * b - 0.1 * corre;
    this.elbowL.rotation.x = -0.24 - 1.15 * corre - Math.max(0, -s) * 0.35;
    this.elbowR.rotation.x = -0.24 - 1.15 * corre - Math.max(0, s) * 0.35;
    this.armL.rotation.z = -0.07 - 0.05 * corre;
    this.armR.rotation.z = 0.07 + 0.05 * corre;
    // tronco: inclina para a frente e torce de leve
    this.spine.rotation.set(0.03 + 0.17 * corre, s * (0.06 + 0.1 * corre), 0);
    this.hips.rotation.set(0, -s * 0.07, 0);
    this.head.rotation.set(-0.03 - 0.1 * corre, -s * (0.02 + 0.05 * corre), 0);
    this.assenta();
    // na corrida os dois pés saem do chão
    this.hips.position.y += corre * 0.05 * Math.abs(Math.sin((f - chao / 2) * Math.PI * 2));
  }

  /** Desce ou sobe o quadril até o pé mais baixo encostar no chão. */
  private assenta(): void {
    let baixo = 0;
    for (const [c, k, p] of [[this.legL, this.kneeL, this.footL], [this.legR, this.kneeR, this.footR]]) {
      const a = c.rotation.x;
      const b = a + k.rotation.x;
      const s = b + p.rotation.x;
      const tornozelo = -COXA * Math.cos(a) - CANELA * Math.cos(b);
      const sola = Math.min(-J.tornozelo * Math.cos(s) + 0.065 * Math.sin(s), -J.tornozelo * Math.cos(s) - 0.17 * Math.sin(s));
      baixo = Math.min(baixo, tornozelo + sola);
    }
    this.hips.position.y = QUADRIL_Y - J.quadril - baixo;
  }

  /** Com um volume nos braços (por cima da pose de andar ou de parado). */
  carrega(): void {
    this.armL.rotation.set(-0.42, 0, 0.1);
    this.armR.rotation.set(-0.42, 0, -0.1);
    this.elbowL.rotation.x = this.elbowR.rotation.x = -0.98;
    this.spine.rotation.x -= 0.06;
  }

  /** No ar (pulo). */
  pula(): void {
    this.solta();
    this.legL.rotation.x = -0.75;
    this.kneeL.rotation.x = 1.15;
    this.legR.rotation.x = 0.12;
    this.kneeR.rotation.x = 0.75;
    this.footL.rotation.x = this.footR.rotation.x = 0.35;
    this.armL.rotation.set(-0.35, 0, -0.42);
    this.armR.rotation.set(-0.6, 0, 0.42);
    this.elbowL.rotation.x = this.elbowR.rotation.x = -0.95;
    this.spine.rotation.x = 0.1;
  }

  /** Sentado num banco, sofá ou cadeira, mãos nas coxas. */
  senta(): void {
    this.solta();
    this.legL.rotation.x = this.legR.rotation.x = -1.36;
    this.legL.rotation.z = -0.09;
    this.legR.rotation.z = 0.09;
    this.kneeL.rotation.x = this.kneeR.rotation.x = 1.3;
    this.footL.rotation.x = this.footR.rotation.x = 0.06;
    this.armL.rotation.x = this.armR.rotation.x = -0.1;
    this.elbowL.rotation.x = this.elbowR.rotation.x = -0.9;
    this.spine.rotation.x = -0.04;
  }

  /** Sentado dentro de um carro: o banco é baixo, e as pernas vão esticadas para a frente (senão furam o assoalho). */
  sentaNoCarro(): void {
    this.senta();
    this.legL.rotation.x = this.legR.rotation.x = -1.65;
    this.kneeL.rotation.x = this.kneeR.rotation.x = 0.3;
    this.footL.rotation.x = this.footR.rotation.x = -0.1;
  }

  /** Deitado de barriga para cima. */
  deita(): void {
    this.solta();
    this.armL.rotation.set(-0.1, 0, -0.16);
    this.armR.rotation.set(-0.1, 0, 0.16);
    this.elbowL.rotation.x = this.elbowR.rotation.x = -0.7;
    this.footL.rotation.x = this.footR.rotation.x = 0.45;
    this.legL.rotation.z = -0.06;
    this.legR.rotation.z = 0.06;
  }

  /** Voando: `f` 0 parado no ar, 1 esticado para a frente. */
  voa(f: number, t: number): void {
    this.solta();
    const s = Math.sin(t) * 0.12;
    this.legL.rotation.x = -0.3 * (1 - f) + s * (1 - f);
    this.legR.rotation.x = 0.1 * (1 - f) - s * (1 - f);
    this.kneeL.rotation.x = 0.55 * (1 - f) + 0.05;
    this.kneeR.rotation.x = 0.25 * (1 - f) + 0.05;
    this.footL.rotation.x = this.footR.rotation.x = 0.7;
    this.armL.rotation.set(THREE.MathUtils.lerp(-0.25, -2.95, f) + s * 0.4, 0, -0.4 * (1 - f));
    this.armR.rotation.set(THREE.MathUtils.lerp(-0.25, -2.95, f) - s * 0.4, 0, 0.4 * (1 - f));
    this.elbowL.rotation.x = this.elbowR.rotation.x = -0.35 * (1 - f) - 0.05;
    this.head.rotation.x = -0.75 * f;
  }

  /**
   * Leva as mãos a um lugar por cima da pose que já está feita (andando, parado). Medidas a partir dos
   * pés: x para a esquerda da pessoa, y para cima, z para a frente. `null` deixa o braço como está.
   */
  pega(esquerda: Ponto | null, direita: Ponto | null, k = 1): void {
    this.hips.updateMatrix();
    this.spine.updateMatrix();
    const volta = TRONCO.multiplyMatrices(this.hips.matrix, this.spine.matrix).invert();
    for (const [c, j, p] of [[this.armR, this.elbowR, esquerda], [this.armL, this.elbowL, direita]] as const) {
      if (!p || k <= 0) continue;
      const [q, e] = [c.quaternion.clone(), j.rotation.x];
      MAO.set(...p).applyMatrix4(volta).sub(c.position);
      alcanca(c, j, BRACO, ANTEBRACO, MAO.x, MAO.y, MAO.z, -1);
      if (k >= 1) continue;
      c.quaternion.slerpQuaternions(q, Q.copy(c.quaternion), k);
      j.rotation.x = e + (j.rotation.x - e) * k;
    }
  }
  /** Meio da palma da mão, no mundo. */
  palma(lado: 'esquerda' | 'direita'): THREE.Vector3 {
    return (lado === 'esquerda' ? this.elbowR : this.elbowL).localToWorld(new THREE.Vector3(0, -ANTEBRACO, 0));
  }

  /** Montado num veículo: pés e mãos alcançam os apoios (o quadril está `SENTADO` mais baixo). */
  monta(a: Apoio): void {
    this.solta();
    const lado = a.lado ?? 0;
    this.spine.rotation.set(a.tronco, 0, lado);
    this.head.rotation.set(-a.tronco * 0.8 + (a.cabeca ?? 0), 0, -lado * 0.6);
    // o quadril, visto do assento (os ossos `R` ficam do lado de x positivo)
    const q = J.quadril - SENTADO;
    ([[this.legR, this.kneeR, this.footR], [this.legL, this.kneeL, this.footL]] as const).forEach(([c, k, p], i) => {
      const [x, y, z] = a.pes[i];
      // o apoio é debaixo da frente do pé; o tornozelo fica acima e atrás
      const ponta = a.pontas ? a.pontas[i] : pontaDoPe(y);
      const [sen, cos] = [Math.sin(ponta), Math.cos(ponta)];
      const giro = alcanca(c, k, COXA, CANELA, x - c.position.x, y + J.tornozelo * cos + 0.09 * sen - q, z + J.tornozelo * sen - 0.09 * cos, 1);
      p.rotation.x = ponta - giro;
    });
    // os braços estão presos no tronco: o lugar da mão visto dele
    Q.copy(this.spine.quaternion).invert();
    ([[this.armR, this.elbowR], [this.armL, this.elbowL]] as const).forEach(([c, k], i) => {
      const [x, y, z] = a.maos[i];
      MAO.set(x, y - CINTURA_Y + SENTADO, z).applyQuaternion(Q);
      alcanca(c, k, BRACO, ANTEBRACO, MAO.x - c.position.x, MAO.y - J.ombro + CINTURA_Y, MAO.z, -1);
      Q.copy(this.spine.quaternion).invert();
    });
  }
}

const TRONCO = new THREE.Matrix4();
const MAO = new THREE.Vector3();
const RETO = new THREE.Vector3();
const ALVO = new THREE.Vector3();
const EIXO_X = new THREE.Vector3(1, 0, 0);
/**
 * Põe a ponta de um membro de dois ossos no lugar (x, y, z), visto da junta de cima. `s` 1 = joelho
 * (dobra para trás), -1 = cotovelo. Devolve quanto a ponta girou ao todo.
 */
function alcanca(osso: THREE.Bone, junta: THREE.Bone, l1: number, l2: number, x: number, y: number, z: number, s: 1 | -1): number {
  // primeiro de frente (sem ir para o lado), com o mesmo comprimento; depois abre até o lugar
  ALVO.set(x, y, z);
  const k = ALVO.length() / (Math.hypot(y, z) || 1);
  const [th, [a1, a2]] = dobra(l1, l2, y * k, z * k);
  const giro = -(th + s * a1);
  osso.quaternion.setFromUnitVectors(RETO.set(0, y, z).normalize(), ALVO.normalize());
  osso.quaternion.multiply(Q.setFromAxisAngle(EIXO_X, giro));
  junta.rotation.x = s * a2;
  return giro + s * a2;
}

/**
 * Dois ossos (l1, l2) alcançando o ponto (y, z) a partir da junta de cima. Devolve o ângulo do
 * ponto (0 = para baixo, positivo = para a frente) e quanto a primeira e a segunda junta dobram.
 */
function dobra(l1: number, l2: number, y: number, z: number): [number, [number, number]] {
  const d = THREE.MathUtils.clamp(Math.hypot(y, z), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.004);
  const ang = Math.atan2(z, -y);
  const a1 = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const a2 = Math.PI - Math.acos((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2));
  return [ang, [a1, a2]];
}
