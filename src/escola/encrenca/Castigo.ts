import * as THREE from 'three';
import type { Atleta } from '../esportes/Atleta';
import { Jogo, limita, sorte, type Olho, type Resultado } from '../esportes/Jogo';

const CANTO: [number, number] = [5.6, -53.6];
const MONTE: [number, number] = [3.3, -1.7];
const FOLHAS = 12;

/** Detenção: varrer as folhas do pátio de trás até o monte, com o Seu Osvaldo olhando. */
export class Castigo extends Jogo {
  readonly meio = CANTO;
  private resta = 60;
  private para = 0;
  private varreu = 0;
  private folhas: { o: THREE.Mesh; u: number; w: number; foi: boolean }[] = [];
  private vassoura!: THREE.Group;
  private fiscal!: Atleta;
  private falaT = 6;

  monta(): void {
    const eu = this.entra(null, 'Você', 0);
    eu.poe(-1.5, 1, 0.5);
    eu.base = 'mexe';
    this.fiscal = this.entra(this.c.colegas[0].f, this.c.colegas[0].nome, 1);
    this.fiscal.poe(3.9, 0.9, -1.8);
    this.fiscal.base = 'parado';
    const g = new THREE.PlaneGeometry(0.16, 0.24, 1, 2).rotateX(-Math.PI / 2);
    for (let i = 0; i < FOLHAS; i++) {
      // um montinho de folhas por vez, numa malha só
      const n = 7;
      const partes = new THREE.BufferGeometry();
      const [pos, cor]: [number[], number[]] = [[], []];
      const q = g.toNonIndexed().attributes.position;
      for (let k = 0; k < n; k++) {
        const a = Math.random() * 7;
        const [x, z] = [sorte(-0.28, 0.28), sorte(-0.28, 0.28)];
        const c = new THREE.Color(['#8a5a2a', '#b5762e', '#6f7f2e', '#a8432a'][k % 4]);
        for (let j = 0; j < q.count; j++) {
          pos.push(x + q.getX(j) * Math.cos(a) - q.getZ(j) * Math.sin(a), 0.03 + k * 0.012 + Math.abs(q.getZ(j)) * 0.2, z + q.getX(j) * Math.sin(a) + q.getZ(j) * Math.cos(a));
          cor.push(c.r, c.g, c.b);
        }
      }
      partes.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      partes.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
      const o = this.coisa(new THREE.Mesh(partes, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
      this.folhas.push({ o, u: -3.6 + (i % 4) * 1.7 + sorte(-0.3, 0.3), w: -1 + Math.floor(i / 4) * 1.35 + sorte(-0.3, 0.3), foi: false });
    }
    g.dispose();
    this.vassoura = this.coisa(new THREE.Group());
    const pau = (r: number, h: number, y: number, cor: string) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), new THREE.MeshLambertMaterial({ color: cor })); m.position.y = y; return m; };
    const pelo = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), new THREE.MeshLambertMaterial({ color: '#d9b04a' }));
    pelo.position.y = 0.08;
    this.vassoura.add(pau(0.014, 1.25, 0.75, '#c0392b'), pelo);
    const m = this.anel(1, '#ffcf3a');
    this.leva(m, MONTE[0], 0.02, MONTE[1]);
    this.c.tela.dica('Encoste a vassoura nas folhas e leve até o círculo amarelo.');
    this.c.tela.grita('DETENÇÃO', '#ffb0a0');
  }

  protected passo(dt: number): void {
    const { tela, som } = this.c;
    const { eu } = this;
    tela.tempo(`${this.varreu} de ${FOLHAS} · ${Math.ceil(this.resta)} s`);
    const { x, y } = this.c.move();
    eu.qu = this.para ? 0 : x * 2.9;
    eu.qw = this.para ? 0 : -y * 2.9;
    eu.u = limita(eu.u, -4.4, 4.2);
    eu.w = limita(eu.w, -2.3, 2.6);
    // a vassoura vai na frente do corpo e leva o que encostar
    const [s, c] = [Math.sin(eu.yaw), Math.cos(eu.yaw)];
    const [vu, vw] = [eu.u + s * 0.62, eu.w + c * 0.62];
    this.leva(this.vassoura, vu, 0, vw);
    this.vassoura.rotation.set(-0.32, eu.yaw + Math.sin(this.tempo * 9) * 0.12, 0, 'YXZ');
    for (const f of this.folhas) {
      if (!f.foi) {
        // encostou, a vassoura junta e leva na frente; parado, larga onde está
        if (Math.hypot(f.u - vu, f.w - vw) < 0.62 && Math.hypot(eu.vu, eu.vw) > 0.3) {
          const k = Math.min(1, dt * 9);
          f.u = limita(f.u + (vu + s * 0.16 - f.u) * k, -4.4, 4.3);
          f.w = limita(f.w + (vw + c * 0.16 - f.w) * k, -2.6, 2.8);
        }
        if (Math.hypot(f.u - MONTE[0], f.w - MONTE[1]) < 0.95) {
          f.foi = true;
          this.varreu++;
          som('bip');
          f.u = MONTE[0] + sorte(-0.3, 0.3);
          f.w = MONTE[1] + sorte(-0.3, 0.3);
          if (this.varreu === FOLHAS) (tela.grita('BRILHANDO!', '#9af0a0'), som('estrela'), (this.para = 1.6));
        }
      }
      this.leva(f.o, f.u, f.foi ? 0.05 + this.folhas.indexOf(f) * 0.012 : 0, f.w);
    }
    this.fiscal.olha = Math.atan2(eu.u - this.fiscal.u, eu.w - this.fiscal.w);
    if ((this.falaT -= dt) < 0 && !this.para) {
      this.falaT = 9;
      this.fiscal.base = this.fiscal.base === 'aponta' ? 'parado' : 'aponta';
      if (this.fiscal.base === 'aponta') tela.grita(['"Ali no canto também!"', '"No meu tempo a vassoura era de palha."', '"Capricha, rapaz!"'][Math.floor(Math.random() * 3)], '#fff2c0');
    }
    if (this.para) {
      if ((this.para -= dt) <= 0) this.acaba();
      return;
    }
    if ((this.resta -= dt) <= 0) this.acaba();
  }
  protected olho(): Olho {
    return { pos: [this.eu.u * 0.35, 4.2, 6.2], alvo: [this.eu.u * 0.4, 0.2, -0.2], lente: 50 };
  }
  conta(): Resultado {
    const n = this.varreu;
    return { venceu: n >= FOLHAS, estrelas: n >= FOLHAS ? 3 : n >= 8 ? 2 : n >= 4 ? 1 : 0, linhas: [['Folhas no monte', `${n} de ${FOLHAS}`]] };
  }
}

/** Foi pego: o sermão no corredor, embaixo da placa. */
export class Bronca extends Jogo {
  readonly meio: [number, number] = [-12.5, -8.7];
  private i = -1;
  private t = 0;
  constructor(c: ConstructorParameters<typeof Jogo>[0], private falas: string[]) {
    super(c);
  }
  monta(): void {
    const eu = this.entra(null, 'Você', 0);
    eu.poe(-0.5, 0, 1.4);
    eu.base = 'parado';
    const q = this.entra(this.c.colegas[0].f, this.c.colegas[0].nome, 1);
    q.poe(0.5, 0, -1.4);
    q.base = 'aponta';
  }
  protected passo(dt: number): void {
    const { tela } = this.c;
    const pula = tela.apertou('a');
    if ((this.t -= dt) > 0 && !(pula && this.i >= 0)) return;
    this.i++;
    if (this.i >= this.falas.length) return this.acaba();
    this.t = 2.5;
    tela.dica(`${this.gente[1].nome}: "${this.falas[this.i]}"`);
    if (!this.i) tela.grita('PEGO!', '#ffb0a0'), this.c.som('erro');
    if (this.i === 1) this.eu.faz('triste');
  }
  protected olho(): Olho {
    return { pos: [1.5 - this.tempo * 0.08, 1.65, -0.25 + 1.1], alvo: [-0.1, 1.2, -0.1], lente: 60 };
  }
  conta(): Resultado {
    return { venceu: false, estrelas: 0, linhas: [] };
  }
}
