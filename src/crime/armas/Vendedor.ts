import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { brl } from '../../economy/Wallet';
import { Pessoa, freguesLook } from '../../world/comercio/gente';
import { conversa } from '../../world/comercio/util';
import type { Opcao } from '../../ui/Escolha';
import type { Arsenal, Corpo } from './Arsenal';
import { ARMA, BOCA, ORDEM, PEDE, type NomeArma } from './dados';
import { ArmaFeita } from './modelos';
import { PERFIL } from './Tela';

const NOME = 'Catraca';
const LATAS = 5;
/** Metros ao longo do treino (do balcão até as latinhas) e para longe da rua. */
const LONGE = 8.2;
interface Lata {
  p: THREE.Vector3;
  v: THREE.Vector3;
  casa: THREE.Vector3;
  foi: boolean;
  g: number;
  corpo: Corpo;
}
/** Uma caixa de madeira (ou lona) com a cor em cada ponta. */
function caixa(w: number, h: number, d: number, x: number, y: number, z: number, cor: string, giro = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateY(giro);
  g.translate(x, y, z);
  const c = new THREE.Color(cor);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 0.88 + ((i * 37) % 11) * 0.02;
    a.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}

/** O Catraca, da Vila do Morro: vende as armas aos poucos, explica como se atira e tem o treino das latinhas. */
export class Vendedor {
  readonly lugar: THREE.Vector3;
  private latas: Lata[] = [];
  private malha: THREE.InstancedMesh;
  private grupo = new THREE.Group();
  private mostra: ArmaFeita[] = [];
  private volta = 0;
  private caiu = 0;
  private pronta = false;

  constructor(private a: Arsenal) {
    this.lugar = new THREE.Vector3(BOCA.x, 0, BOCA.z);
    this.malha = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.13, 12), new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 60 }), LATAS);
    this.malha.name = 'latinhas';
    this.malha.frustumCulled = false;
    ['#c2281f', '#1f57a8', '#2e8f3e', '#d9a521', '#c9ccce'].forEach((c, i) => this.malha.setColorAt(i, new THREE.Color(c)));
    const { ctx, m } = a.c;
    const { data } = m.city;
    const em = (s: number, l: number, y = 0) => {
      const [x, z] = [BOCA.x + BOCA.dx * s + BOCA.dz * l, BOCA.z + BOCA.dz * s - BOCA.dx * l];
      return new THREE.Vector3(x, data.pisoEm(x, z) + y, z);
    };
    this.lugar.copy(em(-3.3, 3.55));
    const eixo = Math.atan2(BOCA.dx, BOCA.dz);
    // a barraca: caixotes com uma tábua, quatro paus e a lona
    const b = em(-3.2, 2.2);
    const l: THREE.BufferGeometry[] = [];
    for (const s of [-0.72, 0.72]) {
      l.push(caixa(0.52, 0.72, 0.5, s, 0.36, 0, '#8a6238'));
      for (const y of [0.12, 0.36, 0.6]) l.push(caixa(0.55, 0.09, 0.53, s, y, 0, '#a3773f'));
    }
    l.push(caixa(2.15, 0.05, 0.66, 0, 0.755, 0, '#b78a50'));
    const [px, pz] = [1.25, 1.0];
    for (const x of [-px, px]) for (const z of [-pz + 0.55, pz + 0.55]) l.push(caixa(0.06, z > 0.6 ? 2.25 : 2.05, 0.06, x, z > 0.6 ? 1.125 : 1.025, z, '#6b4a2a'));
    const lona = caixa(px * 2 + 0.4, 0.03, pz * 2 + 0.5, 0, 0, 0, '#2b62a8');
    lona.rotateX(-0.1);
    lona.translate(0, 2.17, 0.55);
    l.push(lona);
    // um engradado e o caixote das latinhas lá no fim
    l.push(caixa(0.46, 0.3, 0.36, 1.62, 0.15, 0.15, '#c23a2a', 0.3));
    const barraca = new THREE.Mesh(mergeGeometries(l)!, new THREE.MeshLambertMaterial({ vertexColors: true }));
    barraca.castShadow = barraca.receiveShadow = true;
    barraca.name = 'barraca do Catraca';
    // (o balcão fica de frente para a calçada: quem compra fica do lado da rua)
    barraca.rotation.y = eixo + Math.PI / 2;
    barraca.position.copy(b);
    this.grupo.add(barraca);
    const f = em(LONGE, 0.1);
    const fim = new THREE.Mesh(mergeGeometries([caixa(1.9, 0.1, 0.34, 0, 0.86, 0, '#a3773f'), caixa(0.44, 0.82, 0.3, -0.62, 0.41, 0, '#8a6238'), caixa(0.44, 0.82, 0.3, 0.62, 0.41, 0, '#8a6238'), caixa(2.2, 1.7, 0.14, 0, 0.85, 0.75, '#7a6a58'), ...[0, 1, 2, 3, 4].map((i) => caixa(2.24, 0.04, 0.16, 0, 0.17 + i * 0.34, 0.75, '#5e5144'))])!, barraca.material);
    // a tábua no chão marca de onde se atira
    const risca = em(-0.4, 0.1);
    const marca = new THREE.Mesh(caixa(1.7, 0.05, 0.14, 0, 0.025, 0, '#d9b56a'), barraca.material);
    marca.position.copy(risca);
    marca.rotation.y = eixo;
    marca.name = 'marca do treino';
    this.grupo.add(marca);
    fim.castShadow = fim.receiveShadow = true;
    fim.name = 'treino das latinhas';
    fim.rotation.y = eixo;
    fim.position.copy(f);
    this.grupo.add(fim);
    this.grupo.add(this.malha);
    this.grupo.visible = false;
    ctx.b.scene.add(this.grupo);
    const P = ctx.b.physics;
    P.addStaticBox([2.2, 0.8, 0.7], [b.x, b.y + 0.4, b.z], barraca.rotation.y);
    P.addStaticBox([1.9, 0.92, 0.36], [f.x, f.y + 0.46, f.z], eixo);
    const tras = f.clone().add(new THREE.Vector3(Math.sin(eixo), 0, Math.cos(eixo)).multiplyScalar(0.75));
    P.addStaticBox([2.2, 1.7, 0.16], [tras.x, f.y + 0.85, tras.z], eixo);
    // à venda, em cima da tábua
    (['pistola', 'mini', 'fuzil', 'granada'] as NomeArma[]).forEach((n, i) => {
      const w = new ArmaFeita(n, true);
      const g = new THREE.Group();
      g.position.set([-0.82, -0.42, 0.38, 0.95][i], 0.795, [0.05, -0.05, 0, 0.12][i]);
      if (n === 'granada') g.position.y += 0.035;
      else w.raiz.rotation.set(0, i === 2 ? Math.PI / 2 : 0.4, Math.PI / 2);
      g.add(w.raiz);
      barraca.add(g);
      this.mostra.push(w);
    });

    for (let i = 0; i < LATAS; i++) {
      const casa = f.clone().add(new THREE.Vector3(Math.cos(eixo), 0, -Math.sin(eixo)).multiplyScalar((i - 2) * 0.36)).setY(f.y + 0.975);
      const q: Lata = { p: casa.clone(), v: new THREE.Vector3(), casa, foi: false, g: 0, corpo: { x: casa.x, y: casa.y - 0.065, z: casa.z, alto: 0.13, raio: 0.055, coisa: true, leva: (_, de) => this.acerta(q, de) } };
      this.latas.push(q);
      a.extras.push(q.corpo);
    }

    const quem = this.lugar.clone().add(new THREE.Vector3());
    const olha = Math.atan2(b.x - quem.x, b.z - quem.z);
    const look = freguesLook({ nome: NOME, jeito: 'moço' });
    look.outfit = { name: 'catraca', shirt: '#1d1f24', stripe: '#d9a521', shorts: '#4a5a72', cap: '#c2281f', estampa: 'regata', sandal: '#e9e9e4' };
    const p = new Pessoa(ctx, { get open() { return true; } }, { look: () => look, pos: quem, yaw: olha, jeito: 'atende' });
    const papo = conversa(ctx, NOME, [
      'Ó, isso aqui não é brinquedo. Aponta só pro que tu quer acertar.',
      'Quem corre atirando não acerta nada. Para, respira e mira.',
      'Os homem não sobe aqui no morro pra ouvir tiro de treino, não. Lá embaixo é outra história.',
      'Escola, igreja, hospital: ali ninguém puxa arma. É regra do morro.',
      'Acerta mais umas latinha que eu te mostro coisa melhor.',
    ]);
    const bal = b.clone().setY(b.y + 1.1);
    ctx.ix.add({ name: NOME, pos: bal, radius: 2.1, actions: () => (p.aqui && a.c.livre() && !a.c.nivel && !ctx.player.anchor ? [{ label: 'Ver as armas', run: () => this.abre() }, { label: 'Conversar', run: papo }] : p.aqui && a.c.nivel ? [{ label: 'Conversar', run: () => ctx.hud.toast('Catraca: "Com polícia na tua cola? Some daqui, tá doido?"', 3.5) }] : []) });
  }

  // ------------------------------------------------------------ vender

  private falta(n: NomeArma): string {
    const p = PEDE[n];
    if (!p) return '';
    if (!this.a.tem.has(p.antes)) return `Primeiro compre a ${ARMA[p.antes].nome}`;
    const f = p.acertos - this.a.acertos;
    return f > 0 ? `Acerte mais ${f} ${f > 1 ? 'alvos' : 'alvo'} (as latinhas valem)` : '';
  }

  abre(): void {
    const { a } = this;
    const { ctx } = a.c;
    const l: Opcao[] = [];
    for (const n of ORDEM) {
      const q = ARMA[n];
      const joga = q.jeito === 'joga';
      const tem = a.tem.has(n);
      const falta = tem ? '' : this.falta(n);
      const cheia = tem && a.balas(n) >= q.guarda + (joga ? 1 : q.pente);
      const preco = tem || joga ? q.municao : q.preco;
      l.push({
        nome: tem && !joga ? `Munição: ${q.nome}` : q.nome,
        detalhe: falta || (tem ? (cheia ? `Está cheio (${a.balas(n)})` : joga ? `${brl(preco)} cada. Você tem ${a.balas(n)}` : `${q.caixa} tiros por ${brl(preco)}. Você tem ${a.balas(n)}`) : `${q.tipo}. ${brl(preco)}${joga ? '' : `, com ${q.pente * 2} tiros`}`),
        desenho: `<svg viewBox="0 0 48 24"><path d="${PERFIL[n]}"/></svg>`,
        apagada: !!falta || cheia,
        botao: falta ? 'Fechada' : cheia ? 'Cheio' : 'Comprar',
        faz: () => {
          if (falta) return ctx.hud.toast(`Catraca: "Calma, apressado. ${falta}."`, 4);
          if (cheia) return this.abre();
          if (!ctx.wallet.pay(preco)) return ctx.hud.toast(`Catraca: "Fiado aqui dá ruim pros dois. São ${brl(preco)}."`, 4);
          ctx.audio.oneShot('gaveta', ctx.player.position);
          a.ganha(n, tem || joga ? q.caixa : q.pente * 2);
          if (tem) return this.abre();
          a.atual = n;
          if (!a.leu) return this.ensina();
          a.saca(n);
          ctx.hud.toast(`${q.nome}: ${a.c.m.celular ? 'toque no desenho da arma para trocar' : `tecla ${q.tecla}`}.${joga ? ' Segure para puxar o pino e solte para jogar.' : ''}`, 5);
        },
      });
    }
    ctx.escolha.open('CATRACA', `"O que tu precisa? É tudo de confiança." Alvos acertados: ${a.acertos}. No bolso: ${brl(ctx.wallet.cents)}.`, l);
  }

  /** A primeira arma: como tudo funciona, antes do treino. */
  private ensina(): void {
    const { a } = this;
    const cel = a.c.m.celular;
    a.leu = true;
    a.c.placar.abre({
      explica: true,
      titulo: 'COMO USAR A ARMA',
      estrelas: null,
      fala: 'Catraca: "Presta atenção, que eu só explico uma vez."',
      linhas: [
        ['Sacar e guardar', cel ? 'Toque no desenho da arma. O cadeado guarda' : 'Tecla F, ou de 1 a 7 para escolher'],
        ['Mirar', cel ? 'Botão do ponto. A vista chega mais perto' : 'Segure o botão direito do mouse'],
        ['Atirar', cel ? 'Botão da bala. Arraste o dedo nele para mirar' : 'Botão esquerdo do mouse'],
        ['Trocar o pente', cel ? 'Botão da seta em volta' : 'Tecla R'],
        ['Acertar mais', 'Fique parado e atire de pouco em pouco'],
        ['Na rua', 'Todo mundo ouve o tiro, e a polícia atira de volta'],
        ['Onde não pode', 'Escola, igreja, posto, hospital e delegacia: ela não sai da cintura'],
      ],
      botao: 'Entendi',
    }, () => {
      a.saca(a.atual);
      a.c.ctx.hud.toast('Catraca: "Agora derruba aquelas 5 latinhas ali no fim. Ninguém liga pra tiro aqui em cima."', 7);
    });
  }

  // ------------------------------------------------------------ latinhas

  private acerta(q: Lata, de: THREE.Vector3): void {
    if (q.foi) return;
    q.foi = true;
    q.corpo.raio = -9;
    q.v.copy(q.p).sub(de).setY(0).normalize().multiplyScalar(2 + Math.random() * 2);
    q.v.y = 2.4 + Math.random() * 1.6;
    this.a.acertos++;
    this.caiu++;
    this.a.c.ctx.audio.arma('lata', q.p);
    if (this.caiu < LATAS) return;
    this.volta = 2.6;
    const { hud, audio, player } = this.a.c.ctx;
    audio.oneShot('estrela', player.position);
    if (!this.a.treinou) {
      this.a.treinou = true;
      this.a.ganha('pistola', 24);
      hud.toast('Catraca: "Olha só, leva jeito! Toma 24 tiros por minha conta. Quer coisa melhor? Continua acertando."', 7);
    } else hud.toast('Todas no chão! O Catraca já põe outras.', 2.5);
  }

  update(dt: number): void {
    const c = this.a.c.m.camera.position;
    const longe = Math.hypot(c.x - BOCA.x, c.z - BOCA.z);
    const perto = longe < 85 && !this.a.c.m.interiores.dentro;
    if (this.grupo.visible !== perto) this.grupo.visible = perto;
    if (!perto) return;
    for (const w of this.mostra) w.raiz.visible = longe < 22;
    if (this.volta > 0 && (this.volta -= dt) <= 0) {
      this.caiu = 0;
      for (const q of this.latas) {
        q.foi = false;
        q.corpo.raio = 0.055;
        q.p.copy(q.casa);
        q.g = 0;
      }
      this.pronta = false;
    }
    if (this.pronta && !this.caiu) return;
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const E = new THREE.Euler();
    this.latas.forEach((q, i) => {
      if (q.foi) {
        const chao = q.casa.y - 0.94;
        if (q.p.y > chao || q.v.y > 0) {
          q.v.y -= 9.8 * dt;
          q.p.addScaledVector(q.v, dt);
          q.g += dt * 14;
          if (q.p.y < chao) {
            q.p.y = chao;
            if (q.v.y < -1.2) q.v.set(q.v.x * 0.5, -q.v.y * 0.35, q.v.z * 0.5);
            else q.v.set(0, 0, 0), (q.g = Math.PI / 2);
          }
        }
      }
      this.malha.setMatrixAt(i, M.compose(q.p, Q.setFromEuler(E.set(q.g, i, 0)), new THREE.Vector3(1, 1, 1)));
    });
    this.malha.instanceMatrix.needsUpdate = true;
    this.pronta = true;
  }
}
