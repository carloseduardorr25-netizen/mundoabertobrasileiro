import * as THREE from 'three';
import type { Atleta } from '../esportes/Atleta';
import { Jogo, sorte, type Olho, type Resultado } from '../esportes/Jogo';

/** O armário do Tonhão, no corredor das salas (na frente dele, nas medidas da planta). */
export const ARMARIO: [number, number] = [-13.05, -12.8];

/** Trote do armário: abrir o cadeado no ouvido, encher de farinha e ver o dono abrir. */
export class Trote extends Jogo {
  readonly meio = ARMARIO;
  private dono!: Atleta;
  numero = 0;
  erros = 0;
  f = 0;
  faixa: [number, number] = [0.4, 0.6];
  private fase: 'cadeado' | 'foge' | 'vem' | 'puf' | 'fim' = 'cadeado';
  private t = 0;
  private po!: THREE.Points;
  private porta!: THREE.Mesh;
  private sopro: THREE.Vector3[] = [];

  monta(): void {
    const eu = this.entra(null, 'Você', 0);
    eu.poe(-0.05, 0, -Math.PI / 2);
    eu.olha = -Math.PI / 2;
    eu.base = 'mexe';
    this.dono = this.entra(this.c.colegas[0].f, this.c.colegas[0].nome, 1);
    this.dono.poe(0.5, 9.5, Math.PI);
    this.dono.base = 'parado';
    this.porta = this.coisa(new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.7, 0.02).translate(0.18, 0, 0), new THREE.MeshLambertMaterial({ color: '#4f8fa8' })));
    this.porta.rotation.order = 'YXZ';
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(90 * 3), 3));
    this.po = this.coisa(new THREE.Points(g, new THREE.PointsMaterial({ color: '#fffdf4', size: 0.2, transparent: true, opacity: 0.85, depthWrite: false })));
    this.po.visible = this.po.frustumCulled = false;
    this.sorteia();
    this.c.tela.dica('O cadeado tem três números. Aperte Girar quando o ponto passar no verde.');
  }
  private sorteia(): void {
    const w = 0.24 - this.numero * 0.05 - this.c.nivel * 0.012;
    const de = sorte(0.08, 0.9 - w);
    this.faixa = [de, de + w];
  }

  protected passo(dt: number): void {
    const { tela, som, nivel } = this.c;
    const { eu, dono } = this;
    this.t += dt;
    const abre = this.fase === 'puf' ? Math.min(1, this.t * 6) : 0;
    this.leva(this.porta, -0.38, 0.95, 0.18);
    this.porta.rotation.y = Math.PI / 2 - abre * 1.9;
    if (this.fase === 'cadeado') {
      this.f = 0.5 - 0.5 * Math.cos(this.t * (2.1 + this.numero * 0.6 + nivel * 0.12));
      tela.tempo(`Número ${Math.min(3, this.numero + 1)} de 3 · erros ${this.erros} de 3`);
      tela.regua({ nome: 'Escute o clique', f: this.f, faixas: [this.faixa] });
      if (!tela.apertou('a')) return;
      if (this.f >= this.faixa[0] && this.f <= this.faixa[1]) {
        this.numero++;
        som('bip');
        tela.grita('CLIQUE!', '#9af0a0');
        if (this.numero >= 3) {
          this.passa('foge');
          tela.regua(null);
          tela.botao('a', 'Girar', false);
          tela.grita('Farinha no lugar!', '#ffcf3a');
          tela.dica('Agora finja que não foi você...');
          eu.olha = null;
          eu.base = 'parado';
        } else this.sorteia();
      } else {
        this.erros++;
        som('erro');
        tela.grita('Travou!', '#ffb0a0');
        if (this.erros >= 3) (this.passa('fim'), tela.regua(null), tela.grita('Vem gente!', '#ffb0a0'));
      }
      return;
    }
    if (this.fase === 'foge') {
      const d = eu.vai(1.35, -3.1, 2.6);
      if (d < 0.2) (eu.olha = Math.PI * 0.12), this.passa('vem');
      return;
    }
    if (this.fase === 'vem') {
      const d = dono.vai(0.12, 0, 2.5);
      if (d < 0.18) {
        dono.olha = -Math.PI / 2;
        dono.base = 'mexe';
        if (this.t > 0.2 && dono.espera <= 0) {
          this.passa('puf');
          som('bump');
          dono.base = 'pronto';
          dono.faz('leva');
          dono.f?.modelo?.setOutfit({ name: 'farinha', shirt: '#fdfbf2', stripe: '#f4efe0', shorts: '#efe9da', cap: null, sandal: '#f4efe0', estampa: 'faixa', calca: true });
          tela.grita('PUF!', '#fffdf4');
          this.sopro = Array.from({ length: 90 }, () => new THREE.Vector3(sorte(0.2, 1.7), sorte(-0.5, 1.5), sorte(-1, 1)));
          this.po.visible = true;
          eu.faz('festeja');
        }
      } else dono.espera = 0.5;
      return;
    }
    if (this.fase === 'puf') {
      const a = this.po.geometry.attributes.position as THREE.BufferAttribute;
      const k = 1 - Math.exp(-this.t * 2.6);
      this.leva(this.po, -0.3, 1.2, 0);
      this.sopro.forEach((v, i) => a.setXYZ(i, v.x * k, v.y * k - this.t * this.t * 0.09, v.z * k));
      a.needsUpdate = true;
      (this.po.material as THREE.PointsMaterial).opacity = Math.max(0, 0.85 - this.t * 0.25);
      if (this.t > 1.2 && dono.base !== 'aponta') {
        dono.base = 'aponta';
        dono.olha = Math.atan2(eu.u - dono.u, eu.w - dono.w) + (this.erros > 1 ? 0 : 2);
        tela.grita(this.erros > 1 ? 'Tonhão: "FOI TU!"' : 'Tonhão: "QUEM FOI?!"', '#ff9a5a');
      }
      if (this.t > 3.4) this.acaba();
      return;
    }
    if (this.t > 1.3) this.acaba();
  }
  private passa(f: 'foge' | 'vem' | 'puf' | 'fim'): void {
    this.fase = f;
    this.t = 0;
  }
  protected olho(): Olho {
    if (this.fase === 'cadeado' || this.fase === 'fim') return { pos: [1.25, 1.65, 1.35], alvo: [-0.35, 1.2, 0], lente: 46 };
    if (this.fase === 'foge') return { pos: [0.9, 1.9, 3.2], alvo: [0.4, 1, -1.6], lente: 54 };
    return { pos: [1.3, 1.7, 2.7], alvo: [-0.05, 1.05, -0.6], lente: 54 };
  }
  conta(): Resultado {
    const ok = this.numero >= 3;
    return { venceu: ok, estrelas: ok ? 3 - Math.min(2, this.erros) : 0, linhas: [['Cadeado', ok ? 'Aberto' : 'Travou'], ['Erros', String(this.erros)], ['O dono', ok ? (this.erros > 1 ? 'Desconfia de você' : 'Não faz ideia de quem foi') : 'Achou tudo no lugar']] };
  }
}
