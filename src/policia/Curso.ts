import * as THREE from 'three';
import { vibra } from '../core/Vibra';
import { Atleta } from '../escola/esportes/Atleta';
import type { Mundo } from '../noite/mundo';
import type { PoseAnchor } from '../player/Player';
import { Seta } from '../trabalhos/Seta';
import { TelaDoEsporte } from '../ui/Esporte';
import { novoVeiculo } from '../vehicles/novo';
import type { Vehicle } from '../vehicles/Vehicle';
import { freguesLook, Pessoa } from '../world/comercio/gente';
import { ocupa } from '../world/comercio/util';
import { ABORDA, ALTO_DA_PONTE, BARRA, Campo, CORREDOR, LARGADA_DO_CARRO, MURETA, MURETAS, PONTE, POSTES, SLALOM, TIRO, VAGA } from './Campo';
import { CAMPO, noCampo } from './lugar';
import { EXAME, FARDA_DE_ALUNO, TREINOS, type NomeDoTreino } from './dados';

const { clamp, lerp } = THREE.MathUtils;
const PI = Math.PI;
const onda = (k: number) => 0.5 - 0.5 * Math.cos(clamp(k, 0, 1) * PI * 2);
const vg = (n: number, casas = 1) => n.toFixed(casas).replace('.', ',');

interface Ponto {
  /** No zigue-zague: vale passar por este lado do cone. */
  lado?: 1 | -1;
  u: number;
  w: number;
  r: number;
  /** Só vale com os pés a esta altura. */
  alto?: number;
  dica?: string;
}
export interface Resultado {
  /** 0 = não passou; 1 a 3 estrelas. */
  nota: number;
  texto: string;
  linhas: [string, string][];
}
type Fim = (r: Resultado | null) => void;

/** A volta do exame físico, rente à cerca. */
const VOLTA: Ponto[] = [[17, -28.6], [35.6, -27], [35.9, 0], [35.4, 27.4], [0, 29.2], [-35.6, 27.4], [-36.2, 0], [-35.6, -23], [-26.5, -23.4], [-12, -23.6], [0, -26]].map(([u, w]) => ({ u, w, r: 2.6 }));
const PISTA: Ponto[] = [
  ...MURETAS.map((q) => ({ u: q.u, w: q.w, r: 2.3, alto: MURETA - 0.1, dica: 'Pule a mureta!' })),
  ...POSTES.map((q, i) => ({ u: q.u + (i % 2 ? -1.35 : 1.35), w: q.w, r: 1.05, dica: 'Passe do lado da seta' })),
  { u: 22.5, w: 23.2, r: 2, dica: 'Agora a volta: corra para a ponte' },
  { u: PONTE.u, w: PONTE.w0 + 0.3, r: 0.7, alto: 0.2, dica: 'Suba na ponte estreita' },
  { u: PONTE.u, w: (PONTE.w0 + PONTE.w1) / 2, r: 1, alto: ALTO_DA_PONTE - 0.12, dica: 'Devagar, sem cair' },
  { u: PONTE.u, w: PONTE.w1 + 0.5, r: 1, alto: ALTO_DA_PONTE - 0.12, dica: 'Devagar, sem cair' },
  { u: 29, w: -21, r: 2.4, dica: 'Só falta a reta. Corra!' },
];
const ESTRADA: Ponto[] = [
  ...SLALOM.map((q, i) => ({ u: q.u + (i % 2 ? 2.3 : -2.3), w: q.w, r: 2, lado: (i % 2 ? 1 : -1) as 1 | -1, dica: 'Zigue-zague: passe do lado da seta' })),
  { u: -22, w: 23.4, r: 3, dica: 'Curva aberta' },
  { u: CORREDOR.u, w: 16.6, r: 2.2, dica: 'Entre no corredor de cones' },
  { u: CORREDOR.u, w: 0.5, r: 1.8, dica: 'Reto, sem encostar' },
  { u: VAGA.u, w: VAGA.w, r: 0, dica: 'Pare dentro das linhas amarelas' },
];

interface Passo {
  pede: string;
  /** A primeira é a certa. */
  r: [string, string, string];
  porque: string;
  /** O que o suspeito faz quando a ordem é certa. */
  faz: 'para' | 'rende' | 'vira' | 'revista' | 'papel' | 'algema' | 'vai';
  diz: string;
}
const LICOES: { quem: string; conta: string; passos: Passo[] }[] = [
  {
    quem: 'Suspeito 1', conta: 'Ele bate com a descrição de um assalto.',
    passos: [
      { pede: 'Você está na marca. Como começa?', r: ['Polícia! Parado!', 'Puxar pelo braço', 'Pedir o RG'], porque: 'Primeiro avise quem você é, de longe.', faz: 'para', diz: 'Opa! Calma, chefe.' },
      { pede: 'As mãos dele estão no bolso.', r: ['Mãos na cabeça!', 'Ignorar', 'Dar um soco'], porque: 'As mãos precisam ficar à vista.', faz: 'rende', diz: 'Tá bom, tá bom!' },
      { pede: 'Mãos na cabeça. E agora?', r: ['Mandar virar', 'Pedir o nome', 'Guardar a arma dele'], porque: 'De costas ele não consegue te atacar.', faz: 'vira', diz: 'Virei, virei.' },
      { pede: 'De costas e com as mãos na cabeça.', r: ['Revistar', 'Liberar', 'Ver o documento'], porque: 'A revista vem antes do documento.', faz: 'revista', diz: 'Isso aí na cintura não é meu...' },
      { pede: 'Você achou uma arma na cintura.', r: ['Algemar', 'Devolver a arma', 'Mandar embora'], porque: 'Arma escondida: ele vai para a delegacia.', faz: 'algema', diz: 'Perdi, perdi.' },
    ],
  },
  {
    quem: 'Suspeito 2', conta: 'Ele saiu correndo quando viu a viatura.',
    passos: [
      { pede: 'Ele parou e olhou para você.', r: ['Polícia! Parado!', 'Atirar para o alto', 'Chegar abraçando'], porque: 'Avise de longe, sem ameaçar.', faz: 'para', diz: 'Que susto, moço!' },
      { pede: 'Ele mexe na mochila.', r: ['Mãos na cabeça!', 'Tomar a mochila', 'Esperar'], porque: 'Você ainda não sabe o que tem lá dentro.', faz: 'rende', diz: 'É só minha marmita!' },
      { pede: 'Mãos na cabeça.', r: ['Mandar virar', 'Revistar de frente', 'Algemar logo'], porque: 'Sempre de costas, e algema só com motivo.', faz: 'vira', diz: 'Pronto.' },
      { pede: 'De costas.', r: ['Revistar', 'Xingar', 'Liberar'], porque: 'Termine o que começou: reviste.', faz: 'revista', diz: 'Não falei? Arroz e ovo.' },
      { pede: 'Só tinha marmita. O que falta ver?', r: ['O documento', 'A carteira', 'A marmita'], porque: 'Confira o nome. Dinheiro dos outros não se mexe.', faz: 'papel', diz: 'Tá aqui. Eu corri porque o ônibus tava saindo.' },
      { pede: 'Documento em ordem, nada errado.', r: ['Agradecer e liberar', 'Levar preso', 'Pedir um lanche'], porque: 'Sem motivo, ninguém fica detido.', faz: 'vai', diz: 'Bom serviço, policial!' },
    ],
  },
];

/** O exame físico e os quatro treinos, no campo da polícia. */
export class Curso {
  readonly campo: Campo;
  readonly tela: TelaDoEsporte;
  private seta = new Seta();
  /** O que está em andamento, e o passo de cada quadro dele. */
  agora: NomeDoTreino | 'barra' | 'volta' | null = null;
  private passo: ((dt: number) => void) | null = null;
  private fim: Fim | null = null;
  private limpa: (() => void)[] = [];
  private t = 0;
  i = 0;
  private aluno: Pessoa;
  private corpo = new Atleta(null, 'instrutor', 0, null);
  private noPosto = false;
  carro: Vehicle | null = null;
  // barra
  private ancora: PoseAnchor | null = null;
  faixa: [number, number] = [0.4, 0.62];
  private rep = 1;
  private marca = 0;
  feitas = 0;
  erros = 0;
  private fimT = -1;
  private lente = 0;
  // tiro
  levantado: { k: number; bandido: boolean; t: number; foi: boolean } | null = null;
  private placarDoTiro = { bandidos: 0, moradores: 0, foram: 0 };
  // abordagem
  certa = 0;
  // direção
  cones = 0;
  private vale = false;

  constructor(private w: Mundo) {
    this.campo = new Campo(w);
    this.tela = new TelaDoEsporte(w.celular);
    w.ctx.b.scene.add(this.seta.grupo);
    this.seta.grupo.visible = false;
    const look = freguesLook({ nome: 'Recruta Abílio', jeito: 'rapaz' });
    look.outfit = { ...FARDA_DE_ALUNO, shirt: '#8a8f94' };
    const s = ABORDA.suspeito;
    this.corpo.yaw = PI;
    this.aluno = new Pessoa(w.ctx, { get open() { return true; } }, { look: () => look, pos: this.campo.em(s.u, 0.03, s.w), yaw: PI, jeito: 'olha', quando: () => this.noPosto });
    this.aluno.manda = (m, dt) => {
      this.corpo.passo(dt);
      this.corpo.posa(m, dt);
      const q = this.campo.em(s.u + this.corpo.u, 0.03, s.w + this.corpo.w);
      m.group.position.copy(q);
      m.group.rotation.y = this.corpo.yaw;
    };
  }
  get ativo(): boolean {
    return !!this.agora;
  }
  private get eu(): { u: number; w: number; h: number } {
    const p = this.carro && this.w.garage.driving === this.carro ? this.carro.position : this.w.ctx.player.feet();
    return { u: p.x - CAMPO.x, w: p.z - CAMPO.z, h: p.y - this.campo.y };
  }
  private som(s: 'bip' | 'bump' | 'erro' | 'estrela' | 'apito'): void {
    this.w.ctx.audio.oneShot(s, this.w.ctx.player.position);
  }

  // ------------------------------------------------------------------ começo e fim de cada um

  comeca(q: NonNullable<Curso['agora']>, fim: Fim): void {
    this.larga();
    const faz = { barra: () => this.naBarra(), volta: () => this.naVolta(), corrida: () => this.naPista(), tiro: () => this.noEstande(), abordagem: () => this.naAbordagem(), direcao: () => this.noVolante() }[q];
    ocupa(1500);
    this.w.ctx.hud.fade(q === 'barra' ? 'Barra fixa...' : q === 'volta' ? 'Corrida...' : `${TREINOS[q].nome}...`, () => {
      this.agora = q;
      this.fim = fim;
      this.t = this.i = 0;
      this.fimT = -1;
      faz();
    }, 500);
  }
  /** Solta tudo que o treino prendeu. */
  private larga(): void {
    this.agora = null;
    this.passo = null;
    this.tela.fecha();
    this.seta.aponta(null);
    for (const f of this.limpa.splice(0)) f();
  }
  private acaba(r: Resultado | null): void {
    const { fim } = this;
    this.fim = null;
    this.larga();
    fim?.(r);
  }
  /** Só para os testes. */
  encerra(nota: number): void {
    if (this.agora) this.acaba(nota ? { nota, texto: '', linhas: [] } : null);
  }
  private poe(u: number, w: number, olha: number): void {
    const { player } = this.w.ctx;
    player.standUp();
    player.teleport(this.campo.em(u, 1, w));
    player.facing = olha;
    this.w.cam.yaw = olha + PI;
    this.w.cam.pitch = -0.16;
    this.w.cam.snap();
  }
  private abre(botoes: Parameters<TelaDoEsporte['abre']>[0]['botoes'] = []): void {
    this.tela.abre({ modo: 'policia', times: null, solta: true, botoes, sair: () => this.acaba(null) });
  }
  private aponta(p: Ponto | null, alto = 2.1): void {
    this.seta.aponta(p && this.campo.em(p.u, 0.04 + (p.alto ?? 0), p.w), alto);
  }

  update(dt: number): void {
    if (!this.agora || !dt) return;
    this.tela.update(dt);
    this.seta.update(dt, this.w.camera, 14);
    // foi levado daqui (desmaiou, foi preso, saiu do campo)
    const p = this.w.ctx.player.position;
    if (!noCampo(p.x, p.z, 6) || this.w.crime.preso || this.w.crime.filmando) return this.acaba(null);
    this.passo?.(dt);
    this.tela.limpa();
  }

  // ------------------------------------------------------------------ exame: a barra

  private naBarra(): void {
    const { ctx } = this.w;
    const pos = this.campo.em(BARRA.u, 0.03, BARRA.w);
    this.feitas = this.erros = this.marca = 0;
    this.rep = 1;
    const a: PoseAnchor = { kind: 'sit', pos, yaw: 0, exit: this.campo.em(BARRA.u, 0.05, BARRA.w + 1), locked: true, cena: () => (this.ancora === a ? { poe: (r, m, l, dt) => {
      const k = onda(this.rep / 2) * (this.fimT >= 0 && this.feitas < EXAME.barras ? 0.4 : 1);
      r.position.set(pos.x, this.campo.y + lerp(BARRA.alto - 2.13, BARRA.alto - 1.62, k), pos.z - 0.06);
      m.rotation.set(0, 0, 0);
      l.aperta = [1, 1];
      l.pose('barra', dt, () => {
        l.solta();
        const y = BARRA.alto - (r.position.y - this.campo.y);
        l.legL.rotation.x = l.legR.rotation.x = 0.12 - k * 0.3;
        l.kneeL.rotation.x = l.kneeR.rotation.x = 0.35 + k * 0.5;
        l.footL.rotation.x = l.footR.rotation.x = 0.45;
        l.head.rotation.x = -0.22 + Math.sin(this.t * 31) * 0.02 * (k > 0.3 ? 1 : 0);
        l.pega([0.27, y, 0.06], [-0.27, y, 0.06]);
      });
    }, mira: () => this.campo.em(BARRA.u, 1.5, BARRA.w) } : null) };
    this.ancora = a;
    ctx.player.standUp();
    ctx.player.takePose(a);
    this.limpa.push(() => {
      this.ancora = null;
      ctx.player.look.aperta = null;
      if (ctx.player.anchor === a) ctx.player.standUp();
    });
    this.tela.abre({ modo: 'treino', times: null, sair: () => this.acaba(null), botoes: [{ id: 'a', nome: 'Subir', teclas: ['Space', 'Enter', 'KeyE'], letra: 'Espaço', grande: true }] });
    this.sorteia();
    this.tela.grita('Valendo!');
    this.passo = (dt) => this.sobe(dt);
  }
  /** Quem tem mais músculo ganha uma faixa verde maior. */
  private sorteia(): void {
    const larga = lerp(0.19, 0.34, (this.w.ctx.corpo?.musculo ?? 20) / 100);
    const a = 0.24 + Math.random() * (0.68 - larga);
    this.faixa = [a, a + larga];
  }
  private sobe(dt: number): void {
    const { tela } = this;
    this.t += dt;
    if (this.w.ctx.player.anchor !== this.ancora) return this.acaba(null);
    this.rep = Math.min(2, this.rep + dt / 0.55);
    if (this.fimT >= 0) {
      if ((this.fimT -= dt) > 0) return;
      const ok = this.feitas >= EXAME.barras;
      return this.acaba({ nota: ok ? 1 : 0, texto: ok ? 'Passou na barra!' : 'Faltou braço.', linhas: [['Barras', `${this.feitas} de ${EXAME.barras}`]] });
    }
    this.marca += dt / (0.95 - this.feitas * 0.045);
    const m = this.marca % 2;
    const f = m < 1 ? m : 2 - m;
    tela.regua({ nome: `Barra ${Math.min(EXAME.barras, this.feitas + 1)} de ${EXAME.barras}`, f, faixas: [this.faixa] });
    tela.barras([{ nome: 'Certas', f: this.feitas / EXAME.barras, cor: '#3fc06a' }, { nome: 'Erros', f: this.erros / 4, cor: '#ff6a4a' }]);
    tela.dica('Aperte Subir quando a marca passar no verde');
    if (!tela.apertou('a') || this.rep < 1.3) return;
    if (f >= this.faixa[0] - 0.015 && f <= this.faixa[1] + 0.015) {
      this.feitas++;
      this.rep = 0;
      this.som('bip');
      vibra(0.25, 40);
    } else {
      this.erros++;
      this.rep = 1;
      this.som('bump');
      tela.grita(['Escorregou!', 'Quase!', 'Respira!'][this.erros % 3], '#ff8a5a');
    }
    this.sorteia();
    if (this.feitas < EXAME.barras && this.erros < 4) return;
    tela.regua(null);
    tela.grita(this.feitas >= EXAME.barras ? 'Aprovado!' : 'Soltou a barra');
    this.fimT = 1.6;
  }
  /** Depois da câmera do jogo. Diz se largou dela agora. */
  camera(c: THREE.PerspectiveCamera): boolean {
    if (this.agora !== 'barra' || !this.ancora) {
      if (!this.lente) return false;
      c.fov = this.lente;
      this.lente = 0;
      c.updateProjectionMatrix();
      return true;
    }
    this.lente ||= c.fov;
    const g = Math.sin(this.t * 0.3) * 0.2;
    const k = c.aspect < 1 ? 1.25 : 1;
    c.position.copy(this.campo.em(BARRA.u + (1.5 + g) * k, 1.5, BARRA.w + 3.6 * k));
    c.lookAt(this.campo.em(BARRA.u, 1.62, BARRA.w));
    c.fov = c.aspect < 1 ? 70 : 50;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return false;
  }

  // ------------------------------------------------------------------ correr: a volta do exame e a pista

  private corre(l: Ponto[], seco: number, acabou: (t: number) => void, dt: number): void {
    const { tela } = this;
    const e = this.eu;
    if (this.w.garage.driving) return this.acaba(null);
    if (this.t || Math.hypot(e.u - this.de.u, e.w - this.de.w) > 0.5) this.t += dt;
    const p = l[this.i];
    const gas = this.w.ctx.corpo?.gas ?? 1;
    tela.tempo(`${vg(this.t)} s`);
    tela.barras([{ nome: 'Caminho', f: this.i / l.length, cor: '#3fc06a' }]);
    tela.dica(p.dica ?? (gas < 0.2 ? 'Sem ar! Ande um pouco para recuperar' : this.w.celular ? 'Empurre tudo para correr e siga a seta' : 'Segure Shift para correr e siga a seta'));
    if (this.t > seco) return this.acaba({ nota: 0, texto: 'O tempo acabou.', linhas: [['Limite', `${seco} s`]] });
    if (Math.hypot(e.u - p.u, e.w - p.w) > p.r || (p.alto && e.h < p.alto)) return;
    this.i++;
    this.som('bip');
    vibra(0.2, 30);
    if (this.i >= l.length) return acabou(this.t);
    this.aponta(l[this.i]);
  }
  private de = { u: 0, w: 0 };
  private larguem(u: number, w: number, olha: number, l: Ponto[]): void {
    this.poe(u, w, olha);
    this.de = { u, w };
    if (this.w.ctx.corpo) (this.w.ctx.corpo.gas = 1), (this.w.ctx.corpo.semAr = false);
    this.abre();
    this.aponta(l[0]);
    this.tela.grita('Quando quiser!');
    this.som('apito');
  }
  private naVolta(): void {
    this.larguem(3.5, -28, PI / 2, VOLTA);
    this.passo = (dt) => this.corre(VOLTA, EXAME.volta, (t) => this.acaba({ nota: 1, texto: 'Passou na corrida!', linhas: [['Tempo', `${vg(t)} s`], ['Limite', `${EXAME.volta} s`]] }), dt);
  }
  private naPista(): void {
    this.larguem(16, -21, 0, PISTA);
    this.passo = (dt) => {
      // caiu da ponte: volta para a entrada dela
      const p = PISTA[this.i];
      if (p?.alto === ALTO_DA_PONTE - 0.12 && this.eu.h < 0.1 && this.eu.w < PONTE.w0 - 1) {
        this.i = PISTA.indexOf(p) - (p.w < 6 ? 2 : 1);
        this.aponta(PISTA[this.i]);
        this.tela.grita('Caiu! De novo', '#ff8a5a');
        this.som('bump');
      }
      this.corre(PISTA, 90, (t) => this.acaba({ nota: t < 32 ? 3 : t < 44 ? 2 : 1, texto: t < 32 ? 'Voou baixo!' : t < 44 ? 'Bom tempo.' : 'Passou. Dá para melhorar.', linhas: [['Tempo', `${vg(t)} s`], ['Três estrelas', 'menos de 32 s']] }), dt);
    };
  }

  // ------------------------------------------------------------------ tiro

  private noEstande(): void {
    const { crime } = this.w;
    const { arsenal } = crime;
    this.poe(TIRO.u, TIRO.w - 0.2, 0);
    this.abre();
    arsenal.empresta('pistola', 48);
    const antes = crime.calmo;
    crime.calmo = true;
    const corpos = this.campo.paineis.flatMap((q, k) => [q.bandido, q.morador].map((p) => {
      const e = p.malha.position;
      return { x: e.x, y: e.y + 0.05, z: e.z, alto: 1.7, raio: -9, coisa: true, painel: p, leva: () => this.acertou(k, p.bandido) };
    }));
    arsenal.extras.push(...corpos);
    this.limpa.push(() => {
      crime.calmo = antes;
      arsenal.semEmprestada();
      for (const q of corpos) arsenal.extras.splice(arsenal.extras.indexOf(q), 1);
      for (const q of this.campo.paineis) q.bandido.quer = q.morador.quer = 0;
      this.levantado = null;
    });
    this.placarDoTiro = { bandidos: 0, moradores: 0, foram: 0 };
    // oito bandidos e quatro moradores, fora de ordem, sem repetir o lugar na sequência
    const fila = [1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0].map((b) => ({ b: !!b, o: Math.random() })).sort((a, b) => a.o - b.o);
    if (!fila[0].b) fila.push(fila.shift()!);
    let espera = 3.2;
    let onde = -1;
    this.passo = (dt) => {
      this.t += dt;
      const s = this.placarDoTiro;
      if (!arsenal.sacada && this.t > 0.6) arsenal.saca('pistola');
      const e = this.eu;
      if (Math.abs(e.u - TIRO.u) > 5.5 || Math.abs(e.w - TIRO.w) > 4) {
        this.poe(TIRO.u, TIRO.w - 0.2, 0);
        this.tela.grita('Volte para o balcão', '#ff8a5a');
      }
      for (const q of corpos) q.raio = q.painel.k > 0.75 && q.painel.quer ? 0.34 : -9;
      this.tela.tempo(`Painel ${Math.min(12, s.foram + 1)} de 12`);
      this.tela.barras([{ nome: 'Bandidos', f: s.bandidos / 8, cor: '#3fc06a' }, { nome: 'Moradores', f: s.moradores / 2, cor: '#ff6a4a' }]);
      this.tela.dica(this.w.celular ? 'Botão da mira para mirar, bala para atirar. Só em quem tem arma' : 'Botão direito mira, esquerdo atira. Só em quem tem arma');
      const l = this.levantado;
      if (l) {
        l.t -= dt;
        if (l.t > 0 && !l.foi) return;
        const q = this.campo.paineis[l.k];
        q.bandido.quer = q.morador.quer = 0;
        this.levantado = null;
        s.foram++;
        espera = 0.7 + Math.random() * 0.8;
        if (s.moradores >= 2) return this.acaba({ nota: 0, texto: 'Dois moradores baleados. Assim ninguém veste a farda.', linhas: [['Moradores', '2']] });
        return;
      }
      if (s.foram >= 12) {
        const n = s.bandidos;
        const nota = n < 5 ? 0 : n === 8 && !s.moradores ? 3 : n >= 6 && !s.moradores ? 2 : 1;
        return this.acaba({ nota, texto: nota === 3 ? 'Não errou um!' : nota ? 'Boa pontaria.' : 'Faltou acertar mais.', linhas: [['Bandidos', `${n} de 8`], ['Moradores', String(s.moradores)]] });
      }
      if ((espera -= dt) > 0) return;
      const b = fila[s.foram].b;
      let k = onde;
      while (k === onde) k = Math.floor(Math.random() * this.campo.paineis.length);
      onde = k;
      const q = this.campo.paineis[k];
      (b ? q.bandido : q.morador).quer = 1;
      this.levantado = { k, bandido: b, t: Math.max(2.1, 3.2 - s.foram * 0.09) + (this.w.celular ? 0.9 : 0), foi: false };
      this.som('bump');
    };
  }
  private acertou(k: number, bandido: boolean): void {
    const l = this.levantado;
    if (!l || l.k !== k || l.bandido !== bandido || l.foi) return;
    l.foi = true;
    const s = this.placarDoTiro;
    if (bandido) s.bandidos++, this.som('bip'), this.tela.grita('Acertou!', '#7ce08a');
    else s.moradores++, this.som('erro'), this.tela.grita('Era um morador!', '#ff6a4a');
  }

  // ------------------------------------------------------------------ abordagem

  private naAbordagem(): void {
    const { marca } = ABORDA;
    this.noPosto = true;
    this.limpa.push(() => (this.noPosto = false));
    this.poe(marca.u - 1.4, marca.w - 3.4, 0.35);
    this.abre([0, 1, 2].map((i) => ({ id: `o${i}`, nome: '...', teclas: [`Digit${i + 1}`], letra: String(i + 1) })));
    this.erros = 0;
    let n = 0;
    let fala = 0;
    let ordem = [0, 1, 2];
    const limpo = () => {
      Object.assign(this.corpo, { u: 0, w: 0, qu: 0, qw: 0, yaw: PI, olha: PI, base: 'parado', gesto: '' });
    };
    const embaralha = () => {
      ordem = [0, 1, 2].map((q) => ({ q, o: Math.random() })).sort((a, b) => a.o - b.o).map((q) => q.q);
      this.certa = ordem.indexOf(0);
      LICOES[n].passos[this.i].r && ordem.forEach((q, k) => this.tela.botao(`o${k}`, LICOES[n].passos[this.i].r[q]));
    };
    const sai = () => this.w.ctx.player.anchor && this.w.ctx.player.standUp();
    const some = () => [0, 1, 2].forEach((k) => this.tela.botao(`o${k}`, '', false));
    let naMarca = false;
    const abreCaso = () => {
      limpo();
      this.i = 0;
      naMarca = false;
      some();
      this.aponta({ ...marca, r: 1 });
      this.tela.grita(LICOES[n].quem, '#ffffff');
    };
    abreCaso();
    let porque = '';
    this.passo = (dt) => {
      this.t += dt;
      const caso = LICOES[n];
      const e = this.eu;
      const longe = Math.hypot(e.u - marca.u, e.w - marca.w);
      this.tela.tempo(`${caso.quem} de ${LICOES.length}`);
      this.tela.barras([{ nome: 'Feito', f: this.i / caso.passos.length, cor: '#3fc06a' }, { nome: 'Erros', f: this.erros / 5, cor: '#ff6a4a' }]);
      if (!naMarca) {
        this.tela.dica(`${caso.conta} Vá até a marca azul.`);
        if (longe > 0.8) return;
        naMarca = true;
        this.aponta(null);
        this.som('bip');
        embaralha();
        return;
      }
      if (fala > 0) {
        if ((fala -= dt) > 0) return;
        porque = '';
        this.i++;
        if (this.i < caso.passos.length) return embaralha();
        if (++n < LICOES.length) return abreCaso();
        n = LICOES.length - 1;
        const k = this.erros;
        const nota = k > 4 ? 0 : k > 2 ? 1 : k ? 2 : 3;
        return this.acaba({ nota, texto: nota === 3 ? 'Abordagem perfeita!' : nota ? 'Passou.' : 'Errou demais. Leia a ordem de novo.', linhas: [['Erros', String(k)]] });
      }
      const q = caso.passos[this.i];
      this.tela.dica(porque || q.pede);
      const k = [0, 1, 2].find((j) => this.tela.apertou(`o${j}`));
      if (k === undefined) return;
      if (ordem[k]) {
        this.erros++;
        porque = `Errado: ${q.porque}`;
        this.som('erro');
        this.tela.botao(`o${k}`, q.r[ordem[k]], false);
        if (this.erros > 4) this.acaba({ nota: 0, texto: 'Errou demais. Leia a ordem de novo.', linhas: [['Erros', String(this.erros)]] });
        return;
      }
      some();
      this.som('bip');
      fala = q.faz === 'algema' || q.faz === 'vai' ? 2.8 : 2.1;
      this.tela.dica(`${caso.quem}: "${q.diz}"`);
      const c = this.corpo;
      if (q.faz === 'para') c.faz('apita');
      else if (q.faz === 'rende') c.base = 'rende';
      else if (q.faz === 'vira') c.olha = 0;
      else if (q.faz === 'papel') (c.base = 'parado'), (c.olha = PI);
      else if (q.faz === 'algema') c.base = 'algemado';
      else if (q.faz === 'vai') (c.base = 'parado'), c.faz('cumprimenta');
      if (q.faz === 'revista' || q.faz === 'algema') {
        // chega por trás e confere
        this.revista(fala - 0.15);
      } else if (q.faz === 'papel' || q.faz === 'vai') {
        sai();
        this.w.ctx.player.teleport(this.campo.em(marca.u, 1, marca.w + 1.9));
      }
    };
  }

  /** Mãos nas costas do suspeito, apalpando de cima para baixo. */
  private revista(dura: number): void {
    const { player } = this.w.ctx;
    const pos = this.campo.em(ABORDA.suspeito.u, 0.03, ABORDA.suspeito.w - 0.62);
    let t = 0;
    const a: PoseAnchor = { kind: 'sit', pos, yaw: 0, exit: this.campo.em(ABORDA.suspeito.u, 0.05, ABORDA.suspeito.w - 1.1), locked: true, cena: () => (player.anchor === a ? { poe: (r, m, l, dt) => {
      t += dt;
      r.position.copy(pos);
      m.rotation.set(0, 0, 0);
      l.pose('revista', dt, () => {
        l.idle(t);
        const k = onda(t / 1.1);
        l.spine.rotation.x = 0.1 + k * 0.22;
        l.head.rotation.x = 0.25;
        l.pega([0.19, 1.25 - k * 0.4, 0.4], [-0.19, 1.05 + k * 0.2, 0.4]);
      });
      if (t > dura) player.standUp();
    }, mira: () => this.campo.em(ABORDA.suspeito.u, 1.5, ABORDA.suspeito.w - 0.6) } : null) };
    player.standUp();
    player.takePose(a);
    player.facing = 0;
    this.limpa.push(() => player.anchor === a && player.standUp());
  }

  // ------------------------------------------------------------------ direção

  private noVolante(): void {
    const { ctx, garage, cam } = this.w;
    this.campo.arruma();
    const v = (this.carro = novoVeiculo(ctx, { id: 'viatura-do-curso', modelo: 'viatura', name: 'Viatura do curso', color: '#e8e5dc', pos: this.campo.em(LARGADA_DO_CARRO.u, 0.08, LARGADA_DO_CARRO.w), heading: 0 }));
    v.avulso = true;
    garage.add(v);
    v.tranca = null;
    ctx.player.standUp();
    v.enter();
    v.racha = { forca: 0.8, topo: 0.5 };
    cam.yaw = PI;
    cam.pitch = -0.22;
    cam.snap();
    this.cones = 0;
    this.vale = false;
    this.limpa.push(() => {
      v.racha = null;
      if (garage.driving === v) {
        v.speed = 0;
        ctx.player.anchor!.exit = this.campo.em(-22, 0.05, -18.5);
        ctx.player.standUp();
      }
      garage.tira(v);
      this.carro = null;
      this.campo.arruma();
    });
    this.abre();
    this.aponta(ESTRADA[0]);
    this.tela.grita('Quando quiser!');
    this.passo = (dt) => this.dirige(v, dt);
  }
  private dirige(v: Vehicle, dt: number): void {
    const { tela } = this;
    if (this.w.garage.driving !== v) return this.acaba(null);
    if (this.vale || Math.abs(v.speed) > 0.4) (this.vale = true), (this.t += dt);
    const e = this.eu;
    const total = this.t + this.cones * 3;
    tela.tempo(`${vg(total)} s`);
    tela.barras([{ nome: 'Caminho', f: this.i / ESTRADA.length, cor: '#3fc06a' }, { nome: 'Cones no chão', f: this.cones / 8, cor: '#ff6a4a' }]);
    // encostou no cone: ele cai
    const q = v.caixas()[0];
    const [s, c] = [Math.sin(q.rumo), Math.cos(q.rumo)];
    for (const o of this.campo.cones) {
      if (o.cai !== null) continue;
      const [dx, dz] = [CAMPO.x + o.u - q.x, CAMPO.z + o.w - q.z];
      if (Math.abs(dx * c - dz * s) > q.hx + 0.14 || Math.abs(dx * s + dz * c) > q.hz + 0.14) continue;
      this.campo.derruba(o, v.speed >= 0 ? q.rumo : q.rumo + PI);
      this.cones++;
      this.som('bump');
      tela.grita('+3 s', '#ff8a5a');
      vibra(0.4, 80);
    }
    const p = ESTRADA[this.i];
    tela.dica(p.dica!);
    if (total > 120) return this.acaba({ nota: 0, texto: 'Demorou demais.', linhas: [['Limite', '120 s']] });
    if (p.r) {
      if (!(p.lado ? Math.abs(e.w - p.w) < 1.6 && (e.u - LARGADA_DO_CARRO.u) * p.lado > 1.1 : Math.hypot(e.u - p.u, e.w - p.w) < p.r)) return;
      this.i++;
      this.som('bip');
      this.aponta(ESTRADA[this.i]);
      return;
    }
    const torto = Math.abs(Math.sin(q.rumo));
    const dentro = Math.abs(e.u - p.u) < 0.95 && Math.abs(e.w - p.w) < 1.15 && torto < 0.25;
    if (dentro && Math.abs(v.speed) > 0.35) tela.dica('Aí mesmo. Pare!');
    if (!dentro || Math.abs(v.speed) > 0.35) return;
    const nota = total < 42 && !this.cones ? 3 : total < 62 ? 2 : 1;
    this.acaba({ nota, texto: nota === 3 ? 'Nenhum cone no chão!' : nota === 2 ? 'Bem dirigido.' : 'Passou. Com calma melhora.', linhas: [['Tempo com os cones', `${vg(total)} s`], ['Cones no chão', String(this.cones)], ['Três estrelas', 'menos de 42 s, sem cone']] });
  }
}
