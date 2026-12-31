import * as THREE from 'three';
import type { Look } from '../player/CharacterModel';
import { ocupado } from '../world/comercio/util';
import type { Cor } from '../world/dentro/molde';
import type { Planta } from '../world/servicos/Planta';

const PI = Math.PI;

/** Uma porta que se mexe: a folha é uma peça da sala e a colisão liga quando ela fecha. */
function trava(p: Planta, w: number, h: number, x: number, z: number): (fechada: boolean) => void {
  const q = p.em(x, h / 2, z);
  const c = p.ctx.b.physics.addStaticBox([w, h, 0.1], [q.x, q.y, q.z]);
  return (fechada) => void (c.isEnabled() !== fechada && c.setEnabled(fechada));
}

/** Porta de quarto, com número e olho mágico. Fecha sozinha depois que o jogador passa. */
export class PortaDeQuarto {
  aberta = false;
  private k = 0;

  constructor(p: Planta, o: { x0: number; x1: number; z: number; h: number; y: number; dentro: 1 | -1; cor: Cor; numero: string; nome: string; naSala: (fn: () => void) => void; chave: () => boolean; barrou: () => void }) {
    const { ctx } = p;
    const w = o.x1 - o.x0;
    const canto = p.em(o.x0 + 0.05, 0.015, o.z);
    // cada lado da porta recebe a luz da sala para onde olha
    const lado = (f: 1 | -1) => {
      const malha = p.sala.movel([canto.x, canto.y, canto.z], (m) => {
        m.mat('madeira');
        m.bloco([w - 0.1, o.h - 0.07, 0.025], [(w - 0.1) / 2, 0, f * 0.0125], o.cor, { faces: f > 0 ? 'fdec' : 'tdec' });
        m.mat('liso', 0, { brilho: 0.5 });
        for (const y of [0.18, 1.12]) m.bloco([w - 0.36, 0.76, 0.01], [(w - 0.1) / 2, y, f * 0.028], o.cor, { tapa: false });
        m.bloco([0.13, 0.025, 0.05], [w - 0.24, 1.0, f * 0.05], '#d9b45a', { tapa: false });
      });
      p.alvo.add(malha);
      return malha;
    };
    const folha = lado(-o.dentro as 1 | -1);
    let atras: THREE.Mesh | undefined;
    o.naSala(() => (atras = lado(o.dentro)));
    const placa = numero(o.numero);
    placa.position.set((w - 0.1) / 2, 1.62, -o.dentro * 0.04);
    if (o.dentro > 0) placa.rotation.y = PI;
    folha.add(placa);
    const fecha = trava(p, w, o.h, (o.x0 + o.x1) / 2, o.z);
    const meio = p.em((o.x0 + o.x1) / 2, 1, o.z);
    const dentro = () => (ctx.player.position.z - meio.z) * o.dentro > 0;
    p.ponto(o.nome, (o.x0 + o.x1) / 2, 1.1, o.z, 1.35, () => {
      if (this.aberta || ocupado()) return [];
      return [{ label: dentro() ? 'Abrir a porta' : o.chave() ? `Abrir com a chave ${o.numero}` : 'Bater na porta', run: () => {
        if (!dentro() && !o.chave()) return o.barrou();
        this.aberta = true;
        ctx.audio.oneShot('door', meio);
      } }];
    });
    p.cena.cada.push((dt) => {
      if (this.aberta && ctx.player.position.distanceTo(meio) > 2.6) {
        this.aberta = false;
        ctx.audio.oneShot('door', meio);
      }
      this.k = THREE.MathUtils.clamp(this.k + (this.aberta ? dt : -dt) * 2.6, 0, 1);
      atras!.rotation.y = folha.rotation.y = -o.dentro * 1.5 * this.k * this.k * (3 - 2 * this.k);
      fecha(!this.aberta && this.k < 0.1);
    });
  }
}

/** Plaquinha de latão com o número do quarto. */
function numero(texto: string): THREE.Mesh {
  const c = document.createElement('canvas');
  [c.width, c.height] = [128, 64];
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9b45a';
  g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#7a5a1e';
  g.lineWidth = 5;
  g.strokeRect(4, 4, 120, 56);
  g.fillStyle = '#2a1c0c';
  g.font = 'bold 44px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(texto, 64, 35);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), new THREE.MeshLambertMaterial({ map }));
}
export const placaDeNumero = (p: Planta, texto: string, x: number, y: number, z: number, ry: number): void => {
  const m = numero(texto);
  m.position.copy(p.em(x, y, z));
  m.rotation.y = ry;
  p.alvo.add(m);
};

const VAI = 3.4;
/** O elevador: duas cabines iguais, uma em cada andar; no meio da viagem quem está dentro passa de uma para a outra. */
export class Elevador {
  /** Andar onde a cabine está: 0 embaixo, 1 em cima. */
  andar = 0;
  private portas: ((k: number) => void)[] = [];
  /** Quanto a porta está aberta. */
  private k = 1;
  private viagem = 0;
  private levou = false;
  private espera = 0;
  private telas: { g: CanvasRenderingContext2D; t: THREE.CanvasTexture }[] = [];
  private escrito = '';

  constructor(
    private p: Planta,
    /** Vão da porta no x, o plano dela e a cabine (x0, z0, x1, z1). */
    private o: { x0: number; x1: number; z: number; h: number; Y: number; cabine: [number, number, number, number]; nomes: [string, string]; letras: [string, string]; cor: Cor; sobe: (dy: number) => void },
  ) {
    p.cena.cada.push((dt) => this.update(dt));
  }

  /** As peças de um andar (chamar com a sala da frente e a da cabine já escolhidas). */
  monta(andar: 0 | 1, naFrente: (fn: () => void) => void, naCabine: (fn: () => void) => void): void {
    const { p, o } = this;
    const [x, w] = [(o.x0 + o.x1) / 2, o.x1 - o.x0];
    const folhasDe = (d: 1 | -1) =>
      [-1, 1].map((s) => {
        const q = p.em(x + (s * w) / 4, 0.01, o.z);
        const f = p.sala.movel([q.x, q.y, q.z], (t) => {
          t.mat('inox');
          t.bloco([w / 2 + 0.01, o.h - 0.02, 0.025], [0, 0, d * 0.0125], '#c9ced2', { faces: d > 0 ? 'fde' : 'tde' });
          t.mat('liso', 0, { brilho: 0.5 });
          t.bloco([0.02, o.h - 0.1, 0.004], [-s * (w / 4 - 0.02), 0.03, d * 0.028], '#7f868a', { tapa: false });
        });
        p.alvo.add(f);
        return { f, s, x: q.x };
      });
    const folhas: ReturnType<typeof folhasDe> = [];
    naFrente(() => {
      const { m } = p;
      folhas.push(...folhasDe(1));
      const fecha = trava(p, w, o.h, x, o.z);
      this.portas[andar] = (k) => {
        for (const { f, s, x: em } of folhas) {
          f.position.x = em + s * k * (w / 2 - 0.02);
          f.scale.x = 1 - k * 0.72;
        }
        fecha(k < 0.4);
      };
      // moldura, botão e o número do andar em cima da porta
      p.poe(x, o.z + 0.1, 0, () => {
        m.mat('granito', 0, { gira: true });
        for (const s of [-1, 1]) m.bloco([0.16, o.h + 0.16, 0.05], [s * (w / 2 + 0.08), 0, 0.02], o.cor, { faces: 'ftdec', tapa: false });
        m.bloco([w, 0.16, 0.05], [0, o.h, 0.02], o.cor, { faces: 'fb', tapa: false });
        m.mat('inox');
        m.bloco([0.09, 0.16, 0.02], [w / 2 + 0.32, 1.05, 0.01], '#d9dde0', { tapa: false });
        m.mat('liso', 0, { brilho: 0.4 });
        m.em(w / 2 + 0.32, 1.13, 0.034, 0, () => m.disco(0.022, [0, 0, 0], '#f2a02a', 10), PI / 2);
      });
      this.tela(x, o.h + 0.32, o.z + 0.125, 0);
      p.ponto('Elevador', x + w / 2 + 0.32, 1.1, o.z + 0.2, 1.1, () => (this.viagem || (this.andar === andar && this.k > 0.5) ? [] : [{ label: 'Chamar o elevador', run: () => this.vai() }]));
    });
    naCabine(() => {
      folhas.push(...folhasDe(-1));
      const [x0, z0, x1, z1] = o.cabine;
      const { m } = p;
      p.poe((x0 + x1) / 2, z0, 0, () => {
        // espelho, corrimão e painel
        m.mat('quadros', 3, { brilho: 0.6 });
        m.quad([-(x1 - x0) / 2 + 0.12, 1.0, 0.015], [(x1 - x0) / 2 - 0.12, 1.0, 0.015], [(x1 - x0) / 2 - 0.12, 2.0, 0.015], [-(x1 - x0) / 2 + 0.12, 2.0, 0.015], '#ffffff');
        m.mat('inox');
        m.cano([[-(x1 - x0) / 2 + 0.1, 0.9, 0.07], [(x1 - x0) / 2 - 0.1, 0.9, 0.07]], 0.018, '#d9b45a', 6);
      });
      p.poe(x1 - 0.005, (z0 + z1) / 2 + 0.25, -PI / 2, () => {
        m.mat('inox');
        m.bloco([0.24, 0.62, 0.02], [0, 0.95, 0.01], '#d9dde0', { tapa: false });
        m.mat('liso', 0, { brilho: 0.4 });
        for (let i = 0; i < 6; i++) m.em((i % 2 ? 1 : -1) * 0.05, 1.05 + Math.floor(i / 2) * 0.11, 0.026, 0, () => m.disco(0.026, [0, 0, 0], i === andar ? '#f2a02a' : '#f4f1e6', 10), PI / 2);
      });
      this.tela(x1 - 0.03, 1.48, (z0 + z1) / 2 + 0.25, -PI / 2);
      p.ponto('Painel do elevador', x1 - 0.2, 1.2, (z0 + z1) / 2 + 0.1, 1.25, () => (this.viagem || ocupado() ? [] : [{ label: andar ? `Descer: ${o.nomes[0]}` : `Subir: ${o.nomes[1]}`, run: () => this.vai() }]));
    });
  }
  private tela(x: number, y: number, z: number, ry: number): void {
    const c = document.createElement('canvas');
    [c.width, c.height] = [64, 32];
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshBasicMaterial({ map: t }));
    m.position.copy(this.p.em(x, y, z));
    m.rotation.y = ry;
    this.p.alvo.add(m);
    this.telas.push({ g: c.getContext('2d')!, t });
  }

  /** Fecha a porta e vai para o outro andar. */
  vai(): void {
    if (this.viagem) return;
    this.viagem = VAI;
    this.levou = false;
    this.p.ctx.audio.oneShot('bip', this.p.ctx.player.feet());
  }
  private naCabine(): boolean {
    const [x0, z0, x1, z1] = this.o.cabine;
    const { origem } = this.p;
    const q = this.p.ctx.player.position;
    const [x, y, z] = [q.x - origem.x, q.y - origem.y, q.z - origem.z];
    return x > x0 - 0.1 && x < x1 + 0.1 && z > z0 - 0.1 && z < z1 + 0.05 && (y > this.o.Y) === (this.andar === 1);
  }
  private noVao(): boolean {
    const { origem } = this.p;
    const q = this.p.ctx.player.position;
    return Math.abs(q.z - origem.z - this.o.z) < 0.34 && q.x - origem.x > this.o.x0 && q.x - origem.x < this.o.x1;
  }

  private update(dt: number): void {
    const { audio, player } = this.p.ctx;
    const quer = this.viagem ? 0 : 1;
    if (quer || !this.noVao()) this.k = THREE.MathUtils.clamp(this.k + (quer ? dt : -dt) * 1.5, 0, 1);
    if (this.viagem && this.k === 0) {
      this.viagem -= dt;
      if (!this.levou && this.viagem < VAI / 2) {
        this.levou = true;
        if (this.naCabine()) this.o.sobe(this.andar ? -this.o.Y : this.o.Y);
        this.andar = 1 - this.andar;
      }
      if (this.viagem <= 0) {
        this.viagem = 0;
        audio.oneShot('sino', player.feet());
      }
    }
    // sem ninguém por perto a cabine volta para o andar de quem está esperando
    const cima = player.position.y - this.p.origem.y > this.o.Y;
    this.espera = cima !== (this.andar === 1) ? this.espera + dt : 0;
    if (this.espera > 12) (this.espera = 0), this.vai();
    this.portas.forEach((f, i) => f(i === this.andar ? this.k * this.k * (3 - 2 * this.k) : 0));
    const texto = `${this.viagem && this.k === 0 ? (this.andar !== (this.levou ? 1 : 0) ? '▲' : '▼') : ''}${this.o.letras[this.andar]}`;
    if (texto === this.escrito) return;
    this.escrito = texto;
    for (const { g, t } of this.telas) {
      g.fillStyle = '#180804';
      g.fillRect(0, 0, 64, 32);
      g.fillStyle = '#ff6a2a';
      g.font = 'bold 26px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(texto, 32, 18);
      t.needsUpdate = true;
    }
  }
}

/** Alguém que anda de um lugar para outro dentro do hotel, some numa porta e volta depois. */
export class Andante {
  private i = 0;
  private espera: number;
  private t = 0;
  private falou = 0;
  constructor(
    p: Planta,
    o: { nome: string; look: () => Look; caminho: [x: number, z: number][]; Y: number; some: [number, number]; quando: () => boolean; falas: string[]; comeca: number },
  ) {
    this.espera = o.comeca;
    const pontos = o.caminho.map(([x, z]) => p.em(x, 0, z));
    let vai = true;
    const quem = p.pessoa(o.look, o.caminho[0][0], o.caminho[0][1], 0, 'olha', 0, () => o.quando() && this.espera <= 0);
    const { pos } = quem.o;
    let n = 0;
    const item = p.ponto(o.nome, o.caminho[0][0], 1.3, o.caminho[0][1], 1.4, () => (this.espera > 0 || !o.quando() || ocupado() ? [] : [{ label: 'Cumprimentar', run: () => { p.ctx.hud.toast(`${o.nome}: "${o.falas[n++ % o.falas.length]}"`, 4); p.ctx.needs?.add('diversao', 2); this.falou = 2.5; } }]));
    p.cena.cada.push((dt) => void (this.espera > 0 && o.quando() && (this.espera -= dt)));
    quem.manda = (m, dt) => {
      this.t += dt;
      const eu = p.ctx.player.feet();
      const alvo = pontos[this.i];
      const [dx, dz] = [alvo.x - pos.x, alvo.z - pos.z];
      const d = Math.hypot(dx, dz);
      const [ex, ez] = [eu.x - pos.x, eu.z - pos.z];
      const perto = Math.hypot(ex, ez);
      // dá passagem a quem vem na frente
      const barra = perto < 1.0 && (ex * dx + ez * dz) / Math.max(0.01, perto * d) > 0.3;
      this.falou = Math.max(0, this.falou - dt);
      const rumo = this.falou || barra ? Math.atan2(ex, ez) : Math.atan2(dx, dz);
      if (this.falou || barra) m.idle(this.t);
      else if (d < 0.08) {
        const fim = vai ? this.i === pontos.length - 1 : this.i === 0;
        if (fim) (vai = !vai), (this.espera = o.some[0] + Math.random() * (o.some[1] - o.some[0]));
        this.i += vai ? 1 : -1;
      } else {
        const a = Math.min(d, 1.15 * dt);
        pos.x += (dx / d) * a;
        pos.z += (dz / d) * a;
        m.anda(a, 1.15);
      }
      m.group.position.copy(pos);
      const gira = THREE.MathUtils.euclideanModulo(rumo - m.group.rotation.y + PI, PI * 2) - PI;
      m.group.rotation.y += gira * Math.min(1, dt * 8);
      item.pos.set(pos.x, pos.y + 1.3, pos.z);
    };
  }
}
