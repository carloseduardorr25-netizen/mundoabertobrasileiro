import * as THREE from 'three';
import type { CharacterModel, Outfit } from '../../player/CharacterModel';
import { SENTADO } from '../../player/CharacterModel';
import type { Player } from '../../player/Player';
import type { TelaDoEsporte } from '../../ui/Esporte';
import type { Planta } from '../../world/servicos/Planta';
import { ALUNOS, FARDA, roupaDoEsporte, type Gente } from '../elenco';
import type { Figura, Turma } from '../Turma';
import { Atleta } from './Atleta';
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

/** Uma partida de verdade: põe a turma em campo, comanda a câmera e devolve o resultado. */
export class Partida {
  readonly jogo: Jogo;
  private corpos: Corpo[] = [];
  private torcida: Atleta[] = [];
  private lente: number;
  private vestia: Outfit;
  private acabou = false;
  private pos: THREE.Vector3;

  constructor(
    readonly esporte: Esporte,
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
    this.lente = o.camera.fov;
    this.vestia = player.look.outfit ?? FARDA;
    const ids = esporte === 'luta' ? [RIVAIS[Math.min(2, Math.floor((o.nivel - 1) / 1.5) + (Math.random() < 0.3 ? 1 : 0))]] : TIME[esporte];
    const colegas = ids.map((id) => turma.gente.get(id)!).map((f) => ({ f, nome: f.g.nome }));
    this.jogo = new JOGOS[esporte]({
      p, tela, colegas, nivel: o.nivel, move: o.move,
      roupa: (f, lado) => this.roupa(f, lado),
      som: (s) => {
        o.som(s, this.pos);
        if (s === 'estrela') for (const a of this.torcida) a.faz('festeja');
      },
    });
    const { jogo } = this;
    const [mx, mz] = jogo.meio;
    this.pos = p.em(mx, 1.2, mz);
    tela.abre({
      modo: esporte,
      times: esporte === 'natacao' ? null : esporte === 'luta' ? ['Você', colegas[0].nome] : ['Nós', 'Eles'],
      botoes: BOTOES[esporte],
      sair: () => this.para(),
    });
    turma.emJogo = true;
    jogo.monta();
    for (const a of jogo.gente) if (a.f) this.junta(a, a.f);
    this.plateia(ids);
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

  private roupa(f: Figura | null, lado: 0 | 1): Outfit | null {
    const r = roupaDoEsporte(f?.g ?? EU, this.esporte);
    if (!r || this.esporte === 'natacao' || this.esporte === 'luta') return r;
    // (time é pela camisa: verde o nosso, amarelo o deles)
    return { ...r, shirt: lado ? '#f2c12e' : '#1f8f5a', stripe: lado ? '#1d3f8a' : '#ffffff', shorts: lado ? '#1d3f8a' : '#f2f2ee' };
  }
  private junta(a: Atleta, f: Figura): void {
    f.entraNoJogo(a.roupa);
    this.corpos.push({ a, f });
  }
  /** Quem não está jogando assiste: na arquibancada da quadra ou em pé na beira do tatame. */
  private plateia(jogando: string[]): void {
    const { turma } = this.o;
    const { esporte } = this;
    const daqui = ALUNOS.filter((g) => !jogando.includes(g.id) && g.id !== 'rita' && (g.id === 'livia' || (esporte === 'luta' ? turma.tardeDe(g) === 'luta' : esporte !== 'natacao' && ['futebol', 'volei', 'basquete'].includes(turma.tardeDe(g) ?? ''))));
    daqui.forEach((g, i) => {
      const a = new Atleta(turma.gente.get(g.id)!, g.nome, 0, roupaDoEsporte(g, esporte));
      if (esporte === 'luta') {
        a.poe(-2.4 + i * 1.5, -4.15, 0);
        a.base = 'parado';
      } else {
        a.poe(-3.4 + i * 1.3, -6.75 - (i % 2) * 0.8, 0);
        a.chao = 0.42 + (i % 2) * 0.42 - SENTADO;
        a.base = 'senta';
      }
      this.torcida.push(a);
      this.junta(a, a.f!);
    });
    // na piscina, quem não corre sai da água
    if (esporte === 'natacao') for (const f of turma.gente.values()) if (f.faz === 'nada' && !f.emJogo) f.entraNoJogo(null, false);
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
    player.look.setOutfit(this.vestia);
    player.standUp();
    camera.fov = this.lente;
    camera.updateProjectionMatrix();
    if (avisa) this.o.fim(r);
  }
}
