import * as THREE from 'three';
import { Jogo, limita, sorte, type Olho, type Resultado } from '../esportes/Jogo';
import type { Atleta, Gesto } from '../esportes/Atleta';

/** Espaço livre no pátio de trás, onde as brigas acontecem. */
export const ARENA: [number, number] = [5.6, -53.6];
const RODA = 2.9;
const PERTO = 1.35;

/** A cueca esticada: branca de coração, das costas de quem levou até a mão de quem puxa. */
function cueca(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fbfbf7';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#e0405a';
  for (const [x, y] of [[16, 18], [48, 18], [32, 46], [0, 46], [64, 46]]) {
    g.beginPath();
    g.moveTo(x, y + 8);
    g.bezierCurveTo(x - 13, y - 3, x - 5, y - 10, x, y - 3);
    g.bezierCurveTo(x + 5, y - 10, x + 13, y - 3, x, y + 8);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  // um pano que afina para cima, com o elástico na ponta
  const q = new THREE.PlaneGeometry(0.34, 1, 6, 6).translate(0, 0.5, 0);
  const p = q.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const x = p.getX(i) * (1 - 0.35 * Math.sin(y * Math.PI));
    p.setXYZ(i, x, y, 0.06 * Math.cos((x / 0.17) * 1.5));
  }
  q.computeVertexNormals();
  const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
  m.visible = false;
  return m;
}

/** Briga de escola, sem arma e sem sangue: empurra, defende e, com o outro tonto, o famoso cuecão. */
export class Briga extends Jogo {
  readonly meio = ARENA;
  private vez = 0;
  private rivais: Atleta[] = [];
  /** Quanta marra cada um ainda tem (0 a 1). */
  animo = 1;
  deles = 1;
  tonto = 0;
  private vem: { g: Gesto; t: number; aviso: number } | null = null;
  private espera = 1.4;
  private golpes = 0;
  private golpeT = 0;
  private parado = 1.3;
  /** O cuecão em andamento: quem puxa, quanto já esticou. */
  puxao: { meu: boolean; f: number; t: number } | null = null;
  private pano!: THREE.Mesh;
  private estrelas!: THREE.Points;
  private chao!: THREE.Mesh;
  private escapou = false;
  private cuecoes = 0;
  private defesas = 0;
  private resta = 75;
  ganhou: boolean | null = null;
  private troca = false;

  private get rival(): Atleta {
    return this.rivais[this.vez];
  }

  monta(): void {
    const eu = this.entra(null, 'Você', 0);
    eu.poe(-1.1, 0, Math.PI / 2);
    this.c.colegas.forEach((q, i) => {
      const a = this.entra(q.f, q.nome, 1);
      a.poe(i ? 2.7 : 1.1, i ? -2.3 : 0, -Math.PI / 2);
      a.base = i ? 'parado' : 'guarda';
      this.rivais.push(a);
    });
    eu.base = 'guarda';
    this.pano = this.coisa(cueca());
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(15), 3));
    this.estrelas = this.coisa(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffd23a', size: 0.13 })));
    this.estrelas.visible = this.estrelas.frustumCulled = false;
    this.chao = this.anel(0.5, '#ffcf3a');
    this.c.tela.grita('BRIGA! BRIGA!', '#ff9a5a');
    this.c.tela.dica('Quando ele levantar o braço, segure Defender. Depois bata!');
  }

  protected passo(dt: number): void {
    const { tela, som, nivel } = this.c;
    const { eu, rival } = this;
    tela.barras([{ nome: 'Você', f: this.animo, cor: '#5fd07a' }, { nome: rival.nome, f: this.deles, cor: '#ff8a5a' }]);
    this.leva(this.chao, eu.u, 0.02, eu.w);
    this.poeEstrelas();
    if (this.parado > 0) {
      eu.qu = eu.qw = rival.qu = rival.qw = 0;
      this.parado -= dt;
      this.poePano();
      if (this.parado <= 0 && this.ganhou !== null) this.acaba();
      else if (this.parado <= 0 && this.troca) (this.troca = false), this.proximo();
      return;
    }
    if (this.puxao) return this.puxa(dt);
    this.resta -= dt;
    tela.tempo(this.resta > 25 ? 'Pátio de trás' : `Seu Osvaldo chega em ${Math.ceil(Math.max(0, this.resta))} s`);
    if (this.resta <= 0) {
      tela.grita('LÁ VEM ELE!', '#ffb0a0');
      this.ganhou = false;
      this.parado = 1;
      return;
    }
    const d = eu.longe(rival);
    const olha = Math.atan2(rival.u - eu.u, rival.w - eu.w);
    eu.olha = olha;
    rival.olha = olha + Math.PI;
    const defende = tela.segurando('b') && !this.golpeT;
    const { x, y } = this.c.move();
    eu.qu = x * (defende ? 0.8 : 2.3);
    eu.qw = -y * (defende ? 0.8 : 2.3);
    if (defende && eu.gesto !== 'leva') (eu.gesto = 'bloqueia'), (eu.gt = 0.16);
    if (d < 0.75) {
      const k = (0.75 - d) / (d || 1);
      eu.u -= (rival.u - eu.u) * k;
      eu.w -= (rival.w - eu.w) * k;
    }
    for (const a of [eu, rival]) {
      const r = Math.hypot(a.u, a.w);
      if (r > RODA) (a.u *= RODA / r), (a.w *= RODA / r);
    }
    this.golpeT = Math.max(0, this.golpeT - dt);
    tela.botao('c', this.tonto > 0 ? 'CUECÃO!' : 'Cuecão', this.tonto > 0);
    if (this.tonto > 0) {
      rival.base = 'tonto';
      rival.qu = rival.qw = 0;
      this.tonto -= dt;
      tela.brilha('c');
      tela.dica('Ele está tonto! Chegue perto e aperte CUECÃO.');
      if (this.tonto <= 0) {
        rival.base = 'guarda';
        this.deles = 0.35;
        tela.brilha(null);
        tela.grita('Ele acordou!', '#ffd0a0');
      } else if (tela.apertou('c')) {
        if (d > PERTO + 0.25) tela.grita('Chegue mais perto', '#ffd0a0');
        else this.agarra(true);
      }
      return;
    }
    tela.brilha(this.vem && this.vem.t > this.vem.aviso * 0.25 && nivel < 4 ? 'b' : null);
    if (tela.apertou('a') && !this.golpeT && !defende) this.bate(d);
    if (this.tonto > 0 || this.parado > 0) return;
    // o que ele faz: chega perto, avisa e bate
    const k = this.vem ? (d > 1.1 ? 0.9 : 0) : d > 1.5 ? 1 : d < 1 ? -0.8 : 0;
    const [du, dw] = [(eu.u - rival.u) / (d || 1), (eu.w - rival.w) / (d || 1)];
    const v = (1.5 + nivel * 0.15) * k;
    const lado = Math.sin(rival.t * 0.8) * 0.5;
    if (rival.gesto === 'leva' || rival.gesto === 'cai') rival.qu = rival.qw = 0;
    else (rival.qu = du * v - dw * lado), (rival.qw = dw * v + du * lado);
    if (!this.vem) {
      if ((this.espera -= dt) > 0 || d > 1.8 || !rival.livre) return;
      this.vem = { g: Math.random() < 0.65 ? 'soco' : 'martelo', t: 0, aviso: 1.0 - nivel * 0.08 };
      som('click');
    }
    const g = this.vem;
    g.t += dt;
    rival.arma = { g: g.g, k: Math.min(1, g.t / (g.aviso * 0.55)) };
    if (g.t < g.aviso) return;
    this.vem = null;
    rival.arma = null;
    rival.faz(g.g === 'soco' ? 'empurra' : 'martelo');
    this.espera = sorte(0.7, 1.7) - nivel * 0.08;
    if (d > PERTO + 0.2) return tela.grita('Errou!', '#9af0a0');
    if (defende) {
      this.defesas++;
      som('bump');
      eu.vu -= du * -1.2;
      this.espera += 0.55;
      return tela.grita('Defendeu! Bata agora!', '#9af0a0');
    }
    som('bump');
    eu.faz('leva');
    eu.vu += du * 3;
    eu.vw += dw * 3;
    this.animo -= 0.16 + nivel * 0.016;
    tela.grita(['Eita!', 'Ai!', 'Opa!'][Math.floor(Math.random() * 3)], '#ffb0a0');
    if (this.animo <= 0) this.agarra(false);
  }

  private bate(d: number): void {
    const { tela, som, nivel } = this.c;
    const { eu, rival } = this;
    const g = (['soco', 'soco', 'empurra'] as const)[this.golpes % 3];
    eu.faz(g);
    this.golpeT = g === 'empurra' ? 0.62 : 0.36;
    if (d > PERTO) return void (this.golpes = 0);
    // de guarda ele segura quase tudo; logo depois de errar ou de bater, não
    const guarda = !this.vem && this.espera < 0.75 && Math.random() < 0.3 + nivel * 0.07;
    if (guarda) {
      rival.faz('bloqueia');
      this.espera = Math.min(this.espera, 0.3);
      this.golpes = 0;
      return tela.grita('Ele defendeu', '#ffd0a0');
    }
    this.golpes++;
    som('bump');
    rival.faz(g === 'empurra' ? 'cai' : 'leva');
    const k = g === 'empurra' ? 4.5 : 2;
    rival.vu += ((rival.u - eu.u) / (d || 1)) * k;
    rival.vw += ((rival.w - eu.w) / (d || 1)) * k;
    this.vem = null;
    rival.arma = null;
    this.espera = Math.max(this.espera, g === 'empurra' ? 1.5 : 0.35);
    this.deles -= (g === 'empurra' ? 0.2 : 0.12) * (1.15 - nivel * 0.08);
    if (g === 'empurra') tela.grita('Empurrão!', '#ffcf3a');
    if (this.deles > 0) return;
    this.deles = 0;
    this.tonto = 5;
    rival.faz('');
    tela.grita('TONTO! É AGORA!', '#ffcf3a');
  }

  /** Alguém agarrou o elástico: agora é apertar sem parar. */
  private agarra(meu: boolean): void {
    const { tela } = this.c;
    const [q, v] = meu ? [this.eu, this.rival] : [this.rival, this.eu];
    this.puxao = { meu, f: meu ? 0.12 : 0.35, t: 0 };
    this.vem = null;
    this.tonto = 0;
    for (const a of this.gente) if (a === q || a === v) (a.gesto = ''), (a.arma = null), (a.qu = a.qw = a.vu = a.vw = 0);
    q.base = 'puxa';
    v.base = 'pendura';
    // de lado para a câmera: quem puxa fica atrás de quem leva
    const s = q.u <= v.u ? 1 : -1;
    v.yaw = v.olha = q.yaw = q.olha = (s * Math.PI) / 2;
    q.u = v.u - s * 1.02;
    q.w = v.w;
    tela.brilha('a');
    tela.botao('a', meu ? 'Puxar!' : 'Escapar!');
    tela.botao('b', 'Defender', false);
    tela.botao('c', 'Cuecão', false);
    tela.grita(meu ? 'CUECÃO!' : 'ELE TE PEGOU!', meu ? '#ffcf3a' : '#ffb0a0');
    tela.dica(meu ? 'Aperte Puxar sem parar até esticar tudo!' : 'Aperte Escapar sem parar antes que ele estique tudo!');
  }
  private puxa(dt: number): void {
    const { tela, som, nivel } = this.c;
    const p = this.puxao!;
    const { eu, rival } = this;
    p.t += dt;
    if (p.meu) p.f += (tela.apertou('a') ? 0.085 : 0) - dt * (0.12 + nivel * 0.02);
    else p.f += dt * (0.2 + nivel * 0.03) - (tela.apertou('a') ? 0.06 : 0);
    if (tela.apertou('a')) som('click');
    tela.regua({ nome: p.meu ? 'Estica!' : 'Não deixe esticar!', f: p.f, faixas: [p.meu ? [0.9, 1] : [0, 0.06]] });
    const v = p.meu ? rival : eu;
    v.y = Math.max(0, p.f) * 0.34;
    this.poePano();
    if (p.f >= 1) {
      tela.regua(null);
      tela.brilha(null);
      som('estrela');
      this.cuecoes += p.meu ? 1 : 0;
      tela.grita(p.meu ? 'CUECÃO PERFEITO!' : 'LEVOU O CUECÃO!', p.meu ? '#ffcf3a' : '#ffb0a0');
      this.parado = 2.1;
      if (p.meu && this.vez + 1 < this.rivais.length) return void (this.troca = true);
      this.ganhou = p.meu;
      return;
    }
    if (p.f > 0 && p.t < 9) return;
    // escapuliu
    tela.regua(null);
    tela.grita(p.meu ? 'Ele escapou!' : 'Você escapou!', p.meu ? '#ffd0a0' : '#9af0a0');
    this.solta();
    if (p.meu) this.deles = 0.3;
    else {
      // (na segunda vez o elástico já está frouxo)
      this.animo = this.escapou ? 0.2 : 0.45;
      this.escapou = true;
      rival.faz('cai');
      this.espera = 1.8;
    }
  }
  /** Larga o cuecão e volta para a guarda. */
  solta(): void {
    const { tela } = this.c;
    this.puxao = null;
    this.pano.visible = false;
    for (const a of [this.eu, this.rival]) (a.base = 'guarda'), (a.y = 0);
    tela.brilha(null);
    tela.regua(null);
    tela.botao('a', 'Bater');
    tela.botao('b', 'Defender');
    tela.dica('Quando ele levantar o braço, segure Defender. Depois bata!');
  }
  /** O próximo da turma dele entra na roda. */
  proximo(): void {
    this.solta();
    const foi = this.rival;
    foi.base = 'parado';
    foi.poe(-2.6, -2.5, 0.6);
    this.vez++;
    this.deles = 1;
    this.animo = Math.min(1, this.animo + 0.3);
    this.rival.base = 'guarda';
    this.espera = 1.6;
    this.c.tela.grita(`${this.rival.nome} entrou!`, '#ff9a5a');
  }
  private poePano(): void {
    const p = this.puxao;
    this.pano.visible = !!p;
    if (!p) return;
    const [q, v] = p.meu ? [this.eu, this.rival] : [this.rival, this.eu];
    const s = Math.sign(v.u - q.u) || 1;
    const de = new THREE.Vector3(v.u - s * 0.13, v.y + 0.92, v.w + 0.06);
    const ate = new THREE.Vector3(q.u + s * 0.42, 1.18 + Math.max(0, Math.min(1, p.f)) * 0.42, q.w + 0.06);
    const d = ate.clone().sub(de);
    this.leva(this.pano, de.x, de.y, de.z);
    this.pano.scale.set(1, d.length(), 1);
    this.pano.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    // (meio de lado: assim a câmera vê os corações)
    this.pano.rotateY(s * 0.45);
  }
  private poeEstrelas(): void {
    const v = this.tonto > 0 ? this.rival : null;
    this.estrelas.visible = !!v;
    if (!v) return;
    this.leva(this.estrelas, v.u, 1.78, v.w);
    const a = this.estrelas.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 5; i++) a.setXYZ(i, Math.sin(this.tempo * 4 + i * 1.257) * 0.24, Math.sin(this.tempo * 7 + i) * 0.04, Math.cos(this.tempo * 4 + i * 1.257) * 0.24);
    a.needsUpdate = true;
  }
  protected olho(): Olho {
    const { eu, rival } = this;
    const [u, w] = [(eu.u + rival.u) / 2, (eu.w + rival.w) / 2];
    if (this.puxao) return { pos: [u + 0.5, 1.7, w + 2.9], alvo: [u, 1.05, w], lente: 46 };
    return { pos: [u * 0.6, 2.35, limita(w + 4.4, 3.2, 6)], alvo: [u, 0.85, w], lente: 50 };
  }
  conta(): Resultado {
    const g = this.ganhou === true;
    return { venceu: g, estrelas: g ? (this.animo > 0.55 ? 3 : 2) : this.resta <= 0 ? 1 : 0, linhas: [['Cuecões que você deu', String(this.cuecoes)], ['Golpes defendidos', String(this.defesas)], ['Quem perdeu', g ? this.rivais.map((q) => q.nome).join(' e ') : this.resta <= 0 ? 'Ninguém: o inspetor chegou' : 'Você (e a sua cueca)']] };
  }
}
