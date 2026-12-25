import * as THREE from 'three';
import type { Atleta } from '../esportes/Atleta';
import { Jogo, limita, sorte, type Cenario, type Olho, type Resultado } from '../esportes/Jogo';
import type { Figura } from '../Turma';

/** Bolinha de papel na aula: mira num colega, espera o professor virar para a lousa e joga. */
export class Bolinha extends Jogo {
  readonly meio: [number, number];
  private prof!: Atleta;
  private alvos: Figura[];
  private i = 0;
  /** Professor de costas (escrevendo) ou olhando a turma; `t` é quanto falta para mudar. */
  olhando = false;
  t = 2.6;
  /** Força do braço (menor que 0: parado). */
  forca = -1;
  suspeita = 0;
  acertos = 0;
  private jogadas = 0;
  private resta = 45;
  private para = 0;
  private moveu = false;
  private papel!: THREE.Mesh;
  private voo: { de: [number, number, number]; ate: [number, number, number]; t: number; dura: number; certo: boolean } | null = null;
  private seta!: THREE.Mesh;
  pego = false;

  constructor(c: Cenario, private o: { x: number; z: number; alvos: Figura[]; giz: [number, number]; fundo: number }) {
    super(c);
    this.meio = [o.x, o.z];
    this.alvos = o.alvos;
  }

  monta(): void {
    const eu = this.entra(null, 'Você', 0);
    eu.poe(0, 0, Math.PI);
    eu.base = 'carteira';
    eu.chao = -0.33;
    this.prof = this.entra(this.c.colegas[0].f, this.c.colegas[0].nome, 1);
    this.prof.poe(this.o.giz[0] - this.meio[0], this.o.giz[1] - this.meio[1], Math.PI);
    this.prof.base = 'mexe';
    const g = new THREE.IcosahedronGeometry(0.045, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * sorte(0.8, 1.2), p.getY(i) * sorte(0.8, 1.2), p.getZ(i) * sorte(0.8, 1.2));
    this.papel = this.coisa(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#fbfaf2', flatShading: true })));
    this.papel.visible = false;
    this.seta = this.coisa(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffcf3a' })));
    this.c.tela.dica('Escolha o alvo, segure Jogar e solte no verde. Só com o professor de costas!');
  }
  private get alvo(): Figura {
    return this.alvos[this.i % this.alvos.length];
  }
  /** Onde fica o verde da régua: quanto mais longe, mais força. */
  get faixa(): [number, number] {
    const d = Math.hypot(this.alvo.x - this.meio[0], this.alvo.z - this.meio[1]);
    const c = limita(0.2 + d * 0.105, 0.25, 0.85);
    const m = 0.1 - this.c.nivel * 0.012;
    return [c - m, c + m];
  }

  protected passo(dt: number): void {
    const { tela, som, nivel } = this.c;
    const { eu, prof } = this;
    this.resta = Math.max(0, this.resta - dt);
    tela.tempo(`${this.acertos} de 3 · ${Math.ceil(this.resta)} s`);
    tela.barras([{ nome: 'Desconfiança', f: this.suspeita, cor: '#ff7a5a' }]);
    if (this.para > 0) {
      if ((this.para -= dt) <= 0) this.acaba();
      return;
    }
    // o professor
    const antes = this.t;
    this.t -= dt;
    if (!this.olhando && antes > 0.6 && this.t <= 0.6) (som('click'), tela.grita('Ele vai virar!', '#ffb0a0'));
    if (this.t <= 0) {
      this.olhando = !this.olhando;
      this.t = this.olhando ? sorte(1.4, 2.6) : sorte(2.4, 4.6) - nivel * 0.2;
      prof.base = this.olhando ? 'pronto' : 'mexe';
    }
    prof.olha = this.olhando ? Math.sin(prof.t) * 0.5 : Math.PI;
    const espia = !this.olhando && this.t < 0.6;
    if (!this.voo) {
      const { x } = this.c.move();
      if (Math.abs(x) > 0.5 && this.forca < 0) {
        if (!this.moveu) (this.i = (this.i + (x > 0 ? 1 : this.alvos.length - 1)) % this.alvos.length), som('click');
        this.moveu = true;
      } else if (Math.abs(x) < 0.3) this.moveu = false;
      if (tela.apertou('b') && this.forca < 0) (this.i = (this.i + 1) % this.alvos.length), som('click');
    }
    const a = this.alvo;
    const [au, aw] = [a.x - this.meio[0], a.z - this.meio[1]];
    this.leva(this.seta, au, 1.62 + Math.sin(this.tempo * 6) * 0.05, aw);
    this.seta.visible = !this.voo;
    if (tela.apertou('a') && !this.voo) this.forca = 0;
    if (this.forca >= 0) this.forca += dt * (0.75 + nivel * 0.05);
    const f = this.forca < 0 ? 0 : 1 - Math.abs((this.forca % 2) - 1);
    eu.arma = this.forca >= 0 ? { g: 'joga', k: 1 } : null;
    tela.regua(this.voo ? null : { nome: a.g.nome, f, faixas: [this.faixa] });
    tela.brilha(this.olhando || espia ? null : 'a');
    if (tela.soltou('a') && this.forca >= 0) {
      const [de, ate] = this.faixa;
      const certo = f >= de && f <= ate;
      const erra = f < de ? 0.55 : 1.35;
      eu.faz('joga');
      this.jogadas++;
      this.forca = -1;
      this.voo = { de: [0.2, 1.15, -0.2], ate: certo ? [au, 1.18, aw] : [au * erra + sorte(-0.2, 0.2), 0.05, Math.max(aw * erra, this.o.giz[1] - this.meio[1] - 0.8)], t: 0, dura: 0.55 + Math.hypot(au, aw) * 0.05, certo };
    }
    // braço levantado ou bolinha no ar com ele olhando: desconfia
    if (this.olhando && (this.forca >= 0 || this.voo)) {
      this.suspeita += dt * (0.75 + nivel * 0.08);
      prof.olha = Math.atan2(-prof.u, -prof.w);
      if (this.suspeita >= 1) {
        this.pego = true;
        prof.base = 'aponta';
        som('erro');
        tela.grita('EU VI ISSO!', '#ffb0a0');
        tela.regua(null);
        this.para = 1.8;
        return;
      }
    } else this.suspeita = Math.max(0, this.suspeita - dt * 0.05);
    const v = this.voo;
    this.papel.visible = !!v;
    if (v) {
      v.t += dt / v.dura;
      const k = Math.min(1, v.t);
      this.leva(this.papel, v.de[0] + (v.ate[0] - v.de[0]) * k, v.de[1] + (v.ate[1] - v.de[1]) * k + Math.sin(k * Math.PI) * 0.55, v.de[2] + (v.ate[2] - v.de[2]) * k);
      this.papel.rotation.set(k * 9, k * 7, 0);
      if (k >= 1) {
        this.voo = null;
        if (v.certo) {
          a.susto();
          this.acertos++;
          som('estrela');
          tela.grita(['Na mosca!', 'Bem no cangote!', 'Que pontaria!'][Math.min(2, this.acertos - 1)], '#ffcf3a');
          this.i++;
          if (this.acertos >= 3) this.para = 1.5;
        } else tela.grita(f < 0.5 ? 'Passou do lado' : 'Errou', '#ffd0a0');
      }
    }
    if (!this.resta && !this.voo) this.para = 0.8;
  }
  protected olho(): Olho {
    return { pos: [0.55, 1.85, Math.min(1.35, this.o.fundo - this.meio[1] - 0.3)], alvo: [limita((this.alvo.x - this.meio[0]) * 0.45, -1.5, 1.5), 0.95, -3], lente: 58 };
  }
  conta(): Resultado {
    return { venceu: !this.pego && this.acertos >= 3, estrelas: this.pego ? 0 : this.acertos, linhas: [['Acertos', `${this.acertos} de 3`], ['Bolinhas jogadas', String(this.jogadas)], ['O professor', this.pego ? 'Viu tudo' : this.suspeita > 0.5 ? 'Ficou desconfiado' : 'Nem percebeu']] };
  }
}
