import * as THREE from 'three';
import type { Dados } from '../core/Salvo';
import type { GameClock } from '../core/GameClock';
import type { AudioManager } from '../core/Audio';
import type { Fala, Linhas } from '../escola/historia/Cena';
import type { Palco } from './Palco';

/** O que quem joga escolheu fazer primeiro. */
export type Plano = 'emprego' | 'estudar' | 'cadim' | 'depois';

interface Mundo {
  palco: Palco;
  raiz: THREE.Object3D;
  audio: AudioManager;
  clock: GameClock;
  /** A porta da rua da casa. */
  porta: { readonly open: boolean; toggle(): void; close(): void };
  /** Meio da sala, na frente da porta, no piso. */
  sala: THREE.Vector3;
  /** Dona Socorro sai da cadeira dela enquanto está aqui. */
  socorro: { emCena: boolean };
  escolheu(p: Plano): void;
}

/** O começo da história: Dona Socorro bate na porta para cobrar o aluguel. */
export class Abertura {
  vista = false;
  plano: Plano = 'depois';
  private espera = 0;

  constructor(private m: Mundo) {}

  /** `revendo`: pelo caderninho, sem mudar nada do jogo. */
  abre(revendo = false): void {
    const { m } = this;
    let escolha: Plano = 'depois';
    const fim = () => {
      m.socorro.emCena = false;
      m.porta.close();
      if (revendo) return;
      this.vista = true;
      this.plano = escolha;
      m.escolheu(escolha);
    };
    const chegou = (_: Abertura, c: { move(id: string, o: { u?: number; vai?: boolean }): void }) => {
      m.socorro.emCena = true;
      if (!m.porta.open) m.porta.toggle();
      c.move('socorro', { u: 2.3 });
      c.move('socorro', { u: 0.72, vai: true });
    };
    const resposta = (p: Plano, diz: string, detalhe: string, ...linhas: Fala[]) => ({ diz, detalhe, faz: () => void (escolha = p), linhas: [...linhas, ['socorro', 'Sete dias, viu? Eu conto nos dedos. Fica com Deus.', 'acena'] as Fala] });
    const linhas: Linhas<Abertura> = [
      { faz: () => m.audio.oneShot('pancada', m.sala) },
      ['', 'Segunda-feira, 1º de março de 2004. Toc, toc, toc! Alguém bate na porta.', undefined, 'geral'],
      ['eu', 'Já vai, já vai!'],
      { faz: chegou },
      ['socorro', 'Bom dia, meu filho! Hoje eu vim falar do aluguel. São cento e cinquenta reais.', undefined, 'dois'],
      ['eu', 'Dona Socorro... eu perdi o emprego. Só tenho trinta e sete reais e cinquenta centavos.', '=cabisbaixo'],
      ['socorro', 'Trinta e sete? Isso não paga nem a porta que eu bati!', '=cruza'],
      ['eu', 'Eu tô tentando ganhar dinheiro honesto, mas tá difícil. E ainda tenho que voltar a estudar. Não sei o que eu faço.'],
      ['socorro', 'Serviço tem, é só procurar. É bico na rua, é emprego fixo, é entrega... o bairro tá cheio de placa.', '=parado'],
      ['socorro', 'E o Liceu paga uma ajuda por dia pra aluno não largar os estudos. Tu estuda e ainda ganha.'],
      ['eu', 'E se nem assim der?', '=parado'],
      ['socorro', 'Aí tu fala com o Cadim, aqui do lado. Ele te bota pra trabalhar no morro. Eu não me importo de onde vem, só quero meu dinheiro.', 'aponta'],
      ['socorro', 'Tu tem sete dias. Passou disso, corre multa. E se enrolar demais, é cadeado na porta e tu na rua.', '=cruza'],
      ['', 'O que você vai fazer?', undefined, 'dois'],
      {
        escolha: [
          resposta('emprego', 'Vou arrumar um emprego.', 'Mostra as vagas e o caminho', ['socorro', 'Assim que eu gosto! Começa pela padaria da Dona Fátima, na avenida. Ela tá precisando de gente.', '=parado']),
          resposta('estudar', 'Vou voltar a estudar.', 'Mostra o caminho do Liceu', ['socorro', 'Tua mãe ia ficar orgulhosa. Faz a matrícula com a Dona Lúcia, que é de graça. O ônibus escolar passa aqui na porta às 7:55.', '=parado']),
          resposta('cadim', 'Vou falar com o Cadim.', 'Mostra onde ele fica', ['socorro', 'Ele fica aí na calçada do lado. Só não me traga polícia pra minha porta!', '=parado']),
          resposta('depois', 'Depois eu penso nisso.', 'Fica tudo anotado no caderninho', ['socorro', 'Pensa andando, meu filho, que aluguel não espera.', '=parado']),
        ],
      },
    ];
    const abriu = m.palco.abre<Abertura>({ titulo: 'O ALUGUEL', gente: [{ id: 'eu', u: -0.72, w: 0, olha: 90 }], linhas }, { meio: m.sala, ry: 0, raiz: m.raiz, longe: 2.7 }, this, fim);
    if (!abriu) m.socorro.emCena = false;
  }

  /** Jogo novo: a batida na porta vem um instante depois de começar. */
  update(dt: number, pode: boolean): void {
    if (this.vista || !pode) return void (this.espera = 0);
    if ((this.espera += dt) > 0.6) (this.espera = 0), this.abre();
  }

  guarda(): Dados {
    return { vista: this.vista, plano: this.plano };
  }
  volta(d: Dados): void {
    this.m.palco.larga();
    this.m.socorro.emCena = false;
    // (jogo salvo de antes desta cena: quem já está jogando não volta para o começo)
    this.vista = d.vista !== false;
    this.plano = (['emprego', 'estudar', 'cadim'] as const).find((p) => p === d.plano) ?? 'depois';
    this.espera = 0;
  }
}
