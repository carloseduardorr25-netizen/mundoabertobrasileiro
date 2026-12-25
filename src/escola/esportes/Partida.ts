import * as THREE from 'three';
import type { CharacterModel, Outfit } from '../../player/CharacterModel';
import { SENTADO } from '../../player/CharacterModel';
import type { Player } from '../../player/Player';
import type { TelaDoEsporte } from '../../ui/Esporte';
import type { Planta } from '../../world/servicos/Planta';
import { ALUNOS, FARDA, roupaDoEsporte, type Gente } from '../elenco';
import type { Figura, Turma } from '../Turma';
import { Atleta } from './Atleta';
import type { BotaoDoJogo } from '../../ui/Esporte';
import { BOTOES, type Esporte } from './comoJoga';
import type { Cenario, Jogo, Resultado, SomDoJogo } from './Jogo';
import { Luta } from './Luta';
import { Natacao } from './Natacao';
import { Basquete, Futebol } from './Quadra';
import { Volei } from './Volei';

const JOGOS: Record<Esporte, new (c: Cenario) => Jogo> = { futebol: Futebol, basquete: Basquete, volei: Volei, natacao: Natacao, luta: Luta };
/** Quem entra em cada jogo, na ordem do time (a Lívia joga no esporte que o jogador escolher). */
const TIME: Record<Esporte, string[]> = {
  futebol: ['livia', 'carla', 'wesley', 'marcos', 'igor'],
  volei: ['livia', 'carla', 'aline', 'wesley', 'igor'],
  basquete: ['livia', 'wesley', 'marcos'],
  natacao: ['livia', 'renan', 'tiago', 'bruna'],
  luta: [],
};
const RIVAIS = ['fabinho', 'diego', 'tonhao'];
/** O jogador no papel de aluno: para a roupa de cada esporte. */
const EU: Gente = { id: 'voce', nome: 'Você', jeito: 'rapaz', turma: 3 };

interface Corpo {
  a: Atleta;
  f: Figura;
}

/** O que muda de uma cena para outra: o jogo, quem entra, a roupa e quem assiste. */
export interface Montagem {
  modo: string;
  nova: (c: Cenario) => Jogo;
  ids: string[];
  times: [string, string] | null;
  botoes: BotaoDoJogo[];
  roupa: (f: Figura | null, lado: 0 | 1) => Outfit | null;
  /** Quem assiste, já no lugar (medidas do jogo). */
  plateia?: (turma: Turma) => Atleta[];
  /** A bola da quadra some enquanto dura. */
  bola?: boolean;
  /** Quem sai de cena para não atrapalhar. */
  some?: (f: Figura) => boolean;
}

export function doEsporte(esporte: Esporte, nivel: number): Montagem {
  const ids = esporte === 'luta' ? [RIVAIS[Math.min(2, Math.floor((nivel - 1) / 1.5) + (Math.random() < 0.3 ? 1 : 0))]] : TIME[esporte];
  return {
    modo: esporte, ids, bola: true, botoes: BOTOES[esporte],
    nova: (c) => new JOGOS[esporte](c),
    times: esporte === 'natacao' ? null : esporte === 'luta' ? ['Você', ALUNOS.find((g) => g.id === ids[0])!.nome] : ['Nós', 'Eles'],
    roupa: (f, lado) => {
      const r = roupaDoEsporte(f?.g ?? EU, esporte);
      if (!r || esporte === 'natacao' || esporte === 'luta') return r;
      // (time é pela camisa: verde o nosso, amarelo o deles)
      return { ...r, shirt: lado ? '#f2c12e' : '#1f8f5a', stripe: lado ? '#1d3f8a' : '#ffffff', shorts: lado ? '#1d3f8a' : '#f2f2ee' };
    },
    // quem não está jogando assiste: na arquibancada da quadra ou em pé na beira do tatame
    plateia: (turma) => ALUNOS
      .filter((g) => !ids.includes(g.id) && g.id !== 'rita' && (g.id === 'livia' || (esporte === 'luta' ? turma.tardeDe(g) === 'luta' : esporte !== 'natacao' && ['futebol', 'volei', 'basquete'].includes(turma.tardeDe(g) ?? ''))))
      .map((g, i) => {
        const a = new Atleta(turma.gente.get(g.id)!, g.nome, 0, roupaDoEsporte(g, esporte));
        if (esporte === 'luta') {
          a.poe(-2.4 + i * 1.5, -4.15, 0);
          a.base = 'parado';
        } else {
          a.poe(-3.4 + i * 1.3, -6.75 - (i % 2) * 0.8, 0);
          a.chao = 0.42 + (i % 2) * 0.42 - SENTADO;
          a.base = 'senta';
        }
        return a;
      }),
    // na piscina, quem não corre sai da água
    some: (f) => esporte === 'natacao' && f.faz === 'nada',
  };
}

/** Uma partida de verdade: põe a turma em campo, comanda a câmera e devolve o resultado. */
export class Partida {
  readonly jogo: Jogo;
  private corpos: Corpo[] = [];
  private torcida: Atleta[] = [];
  /** Estava sentado (na carteira): volta para o mesmo lugar no fim. */
  private antes: Player['anchor'];
  private lente: number;
  private vestia: Outfit;
  private acabou = false;
  private pos: THREE.Vector3;

  constructor(
    readonly oQue: Montagem,
    private o: {
      p: Planta;
      turma: Turma;
      player: Player;
      camera: THREE.PerspectiveCamera;
      tela: TelaDoEsporte;
      nivel: number;
      move: () => { x: number; y: number };
      som: (s: SomDoJogo, onde: THREE.Vector3) => void;
      /** Resultado, ou nada se o jogador parou no meio. */
      fim: (r: Resultado | null) => void;
    },
  ) {
    const { p, turma, player, tela } = o;
    this.antes = player.anchor;
    this.lente = o.camera.fov;
    this.vestia = player.look.outfit ?? FARDA;
    const colegas = oQue.ids.map((id) => turma.gente.get(id)!).map((f) => ({ f, nome: f.g.nome }));
    this.jogo = oQue.nova({
      p, tela, colegas, nivel: o.nivel, move: o.move,
      roupa: oQue.roupa,
      som: (s) => {
        o.som(s, this.pos);
        if (s === 'estrela') for (const a of this.torcida) a.faz('festeja');
      },
    });
    const { jogo } = this;
    const [mx, mz] = jogo.meio;
    this.pos = p.em(mx, 1.2, mz);
    tela.abre({
      modo: oQue.modo,
      times: oQue.times,
      botoes: oQue.botoes,
      sair: () => this.para(),
    });
    turma.emJogo = !!oQue.bola;
    jogo.monta();
    for (const a of jogo.gente) if (a.f) this.junta(a, a.f);
    for (const a of oQue.plateia?.(turma) ?? []) if (a.f && !a.f.emJogo) this.torcida.push(a), this.junta(a, a.f);
    for (const f of turma.gente.values()) if (!f.emJogo && oQue.some?.(f)) f.entraNoJogo(null, false);
    player.look.setOutfit(jogo.eu.roupa ?? this.vestia);
    const pe = player.position.clone();
    player.takePose({
      kind: 'sit', pos: this.pos.clone(), yaw: Math.PI, exit: new THREE.Vector3(pe.x, p.origem.y + 0.02, pe.z),
      cena: () => ({
        poe: (root, modelo, look, dt) => {
          const { eu } = jogo;
          root.position.copy(p.em(mx + eu.u, eu.y, mz + eu.w));
          modelo.rotation.set(eu.inclina, eu.yaw, 0, 'YXZ');
          eu.posa(look, dt);
        },
        mira: () => p.em(mx + jogo.eu.u, 1.2, mz + jogo.eu.w),
      }),
    });
  }

  private junta(a: Atleta, f: Figura): void {
    f.entraNoJogo(a.roupa);
    this.corpos.push({ a, f });
  }
  get esporte(): string {
    return this.oQue.modo;
  }
  update(dt: number): void {
    if (this.acabou) return;
    const { jogo } = this;
    this.o.tela.update(dt);
    jogo.roda(dt);
    const [mx, mz] = jogo.meio;
    for (const a of this.torcida) a.passo(dt);
    for (const { a, f } of this.corpos) {
      f.x = mx + a.u;
      f.z = mz + a.w;
      const m: CharacterModel | null = f.modelo;
      if (!m) continue;
      m.group.position.copy(this.o.p.em(f.x, a.y, f.z));
      m.group.rotation.set(a.inclina, a.yaw, 0, 'YXZ');
      if (dt > 0) a.posa(m, dt);
    }
    if (jogo.fim) this.larga(jogo.fim);
  }
  camera(c: THREE.PerspectiveCamera, dt: number): void {
    if (!this.acabou) this.jogo.camera(c, dt);
  }
  /** O jogador parou no meio. */
  para(): void {
    this.larga(null);
  }
  larga(r: Resultado | null, avisa = true): void {
    if (this.acabou) return;
    this.acabou = true;
    const { player, camera, tela, turma } = this.o;
    tela.fecha();
    this.jogo.descarta();
    turma.emJogo = false;
    for (const f of turma.gente.values()) f.saiDoJogo();
    for (const { f } of this.corpos) f.retoma();
    player.look.setOutfit(this.vestia);
    player.standUp();
    if (this.antes) player.takePose(this.antes);
    camera.fov = this.lente;
    camera.updateProjectionMatrix();
    if (avisa) this.o.fim(r);
  }
}
