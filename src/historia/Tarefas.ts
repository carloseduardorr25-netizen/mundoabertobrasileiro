import * as THREE from 'three';
import { lista, type Dados } from '../core/Salvo';
import type { Crime } from '../crime/Crime';
import type { Etapa, Roteiro } from '../crime/faccao/missoes';
import { cara } from '../crime/faccao/Bonde';
import type { Membro } from '../crime/faccao/Membro';
import type { Household } from '../economy/Household';
import { brl } from '../economy/Wallet';
import { DE_FORA, type Chao, type Fala, type Linhas, type Posto } from '../escola/historia/Cena';
import type { Action } from '../interaction/Interaction';
import { MODELOS } from '../vehicles/catalogo';
import type { Meus } from '../vehicles/Meus';
import type { NomeFeito } from '../vehicles/oficina';
import { casasComPorta } from '../world/city/portas';
import { LOJAS } from '../world/lojas/dados';
import type { Palco } from './Palco';
import type { Anotacao } from '../ui/Caderno';

DE_FORA.push(
  { id: 'genival', nome: 'Seu Genival', jeito: 'senhor', turma: 0, look: { skin: '#b98258', rosto: 5, corte: 'careca', mustache: true, belly: true }, roupa: { shirt: '#e9dfc4', stripe: '#7b2d26', estampa: 'botoes', shorts: '#3b3a36', calca: true, cap: null, sandal: '#2a1c14' } },
  { id: 'marreta', nome: 'Marreta', jeito: 'rapaz', turma: 0, look: { skin: '#7c5136', corpo: 'forte', rosto: 2, corte: 'raspado', mustache: true }, roupa: { shirt: '#232323', stripe: '#8a8a8a', estampa: 'regata', shorts: '#4b4f3a', calca: true, cap: null, sandal: '#1d1d1d' } },
  { id: 'bigorna', nome: 'Bigorna', jeito: 'rapaz', turma: 0, look: { skin: '#a8744c', corpo: 'gordo', rosto: 1, barba: 'cheia', belly: true }, roupa: { shirt: '#6d1f2a', stripe: '#1d1d1d', estampa: 'regata', shorts: '#2b3140', calca: true, cap: '#1d1d1d', sandal: '#1d1d1d' } },
);

/** Veículo dado de presente: quem dá, quando, a cor e onde fica esperando (na rua de casa). */
interface Premio {
  id: string;
  modelo: NomeFeito;
  cor: string;
  quem: string;
  fala: string;
  x: number;
  z: number;
  /** Depois de quantas missões do morro (0 = é da tarefa do Seu Genival). */
  missoes: number;
}
const PREMIOS: Premio[] = [
  { id: 'motor', modelo: 'magrelaMotor', cor: '#2f6fb0', quem: 'Cadim', fala: 'Tu tá andando a pé pra cima e pra baixo... toma essa Magrela Motor, que era minha!', x: -2.2, z: 44, missoes: 2 },
  { id: 'cinquentinha', modelo: 'cinquentinha', cor: '#c0392b', quem: 'Dona Socorro', fala: 'A Cinquentinha do finado agora é tua. Cuida bem dela!', x: -2.2, z: 40.5, missoes: 0 },
  { id: 'fusquete', modelo: 'fusca', cor: '#8fb8cf', quem: 'Corisco', fala: 'Quem faz o que tu fez não anda mais a pé. O Fusquete é teu, com documento e tudo.', x: -1.8, z: 50.5, missoes: 5 },
];
const valor = (m: NomeFeito): number => LOJAS.flatMap((l) => l.vendas).find((q) => q.modelo === m)?.preco ?? 0;

/** A casa que a Dona Socorro aluga para o Seu Genival. */
const CASA = { x: -189, z: -8 };
const DIVIDA = 45000;
type P2 = { x: number; z: number };

interface Mundo {
  crime: Crime;
  palco: Palco;
  casa: Household;
  meus: Meus;
  socorro: { emCena: boolean; pos: THREE.Vector3; fora: () => boolean; tarefa: () => Action | null };
  /** Está livre para um recado ou um presente (nenhuma tela aberta)? */
  livre: () => boolean;
}

/** As tarefas da vizinhança fora do morro e os veículos que se ganha de prêmio. */
export class Tarefas {
  /** Já resolveu o aluguel do Seu Genival? */
  feita = false;
  private dados = new Set<string>();
  private chama = 8;
  private espera = 2;
  private porta: P2;
  private rumo: number;
  private aceitou = false;

  constructor(private m: Mundo) {
    const c = casasComPorta(m.crime.m.city.data, CASA.x - 1.5, CASA.z - 1.5, CASA.x + 1.5, CASA.z + 1.5)[0];
    this.porta = c?.porta ?? { x: CASA.x, z: CASA.z + 4 };
    this.rumo = c ? Math.atan2(Math.cos(c.ang), Math.sin(c.ang)) : 0;
    m.socorro.tarefa = () => (this.aberta && m.livre() ? { label: 'Ajudar a Dona Socorro', run: () => this.pede() } : null);
    m.crime.bonde.brinde = (n) => {
      const p = PREMIOS.find((q) => q.missoes === n);
      return p && !this.dados.has(p.id) ? [`Presente do ${p.quem}`, this.oQue(p)] : null;
    };
  }

  /** Ela só pede ajuda a quem já pagou um aluguel. */
  private get aberta(): boolean {
    return !this.feita && this.m.casa.rentPaidCount > 0 && !this.m.crime.bonde.missao;
  }
  private oQue(p: Premio): string {
    return this.m.meus.tem(p.modelo) ? `${brl(valor(p.modelo))} (${MODELOS[p.modelo].nome} você já tem)` : `${MODELOS[p.modelo].nome}, na rua da sua casa`;
  }

  // ------------------------------------------------------------ caderninho

  premio(missoes: number): string {
    const p = PREMIOS.find((q) => q.missoes === missoes);
    return p ? `${MODELOS[p.modelo].nome}, presente do ${p.quem}` : '';
  }
  linhas(marca: (p: P2, texto: string) => void): Anotacao[] {
    const paga = this.m.casa.rentPaidCount > 0;
    return [{
      titulo: 'O aluguel do Seu Genival', feito: this.feita, trancado: !this.feita && !paga,
      detalhe: `${paga || this.feita ? 'Cobre os três meses que ele deve à Dona Socorro' : 'Pague o primeiro aluguel e a Dona Socorro chama você'}. Prêmio: ${MODELOS.cinquentinha.nome}.`,
      ...(this.aberta ? { botao: 'Me leva lá', faz: () => marca(this.m.socorro.pos, 'Fale com a Dona Socorro para começar.') } : {}),
    }];
  }

  // ------------------------------------------------------------ o aluguel do Seu Genival

  /** `rumo`: para onde a frente olha; a câmera fica desse lado. */
  private chao(x: number, z: number, rumo: number): Chao {
    const { crime } = this.m;
    return { meio: new THREE.Vector3(x, crime.m.city.data.pisoEm(x, z), z), ry: rumo, raiz: crime.ctx.b.scene, longe: 3.4 };
  }
  private conversa(titulo: string, gente: Posto[], chao: Chao, linhas: Linhas<Tarefas>, fim: () => void, sai?: () => void): void {
    this.m.crime.arsenal.guardaNaCintura();
    this.m.palco.abre<Tarefas>({ titulo, gente, linhas }, chao, this, fim, sai);
  }
  private comSocorro(titulo: string, linhas: Linhas<Tarefas>, fim: () => void, sai?: () => void): void {
    const { socorro } = this.m;
    socorro.emCena = true;
    const volta = (f?: () => void) => () => {
      socorro.emCena = false;
      f?.();
    };
    this.conversa(titulo, [{ id: 'eu', u: 0.75, w: 0 }, { id: 'socorro', u: -0.75, w: 0 }], this.chao(socorro.pos.x + 1.4, socorro.pos.z, Math.PI / 2), linhas, volta(fim), volta(sai ?? fim));
  }

  private pede(): void {
    const { crime } = this.m;
    const { hud } = crime.ctx;
    if (crime.nivel) return hud.toast('Dona Socorro: "Com a polícia atrás de tu? Resolve isso primeiro!"', 4);
    if (crime.m.ocupado()) return hud.toast('Dona Socorro: "Termina o teu serviço, depois tu vem aqui."', 4);
    this.aceitou = false;
    this.comSocorro('O ALUGUEL DO SEU GENIVAL', [
      ['socorro', 'Meu filho, tu paga direitinho, por isso eu confio em tu. Tô precisando de uma ajuda.', undefined, 'dois'],
      ['socorro', 'Eu tenho outra casa alugada, pro Seu Genival. Ele empresta dinheiro a juros pro povo todo, mas pagar o aluguel que é bom, nada!', '=cruza'],
      ['eu', 'Quanto ele deve?', '=parado'],
      ['socorro', `Três meses. ${brl(DIVIDA)}! Fui cobrar e ele botou dois capangas na porta. Pra uma senhora da minha idade!`],
      ['socorro', 'O finado meu marido deixou uma Cinquentinha parada aí atrás. Se tu trouxer meu dinheiro, ela é tua.', 'aponta'],
      { escolha: [
        { diz: 'Deixa comigo, Dona Socorro.', detalhe: `Vale a ${MODELOS.cinquentinha.nome}`, faz: (t) => void (t.aceitou = true), linhas: [['socorro', 'Mas olhe: nada de arma! É conversa, e se eles vierem pra cima, tu resolve na mão.', '=parado'] as Fala] },
        { diz: 'Agora não dá.', detalhe: 'Volte quando quiser', linhas: [['socorro', 'Tá certo. Quando der, tu me fala.', '=parado'] as Fala] },
      ] },
    ], () => {
      if (this.aceitou) crime.bonde.tarefa('O aluguel do Seu Genival', 'Cobre os três meses da Dona Socorro', this.roteiro(), 'a Dona Socorro', () => this.cumpriu());
    }, () => undefined);
  }

  private roteiro(): Roteiro {
    const { crime } = this.m;
    const { bonde, ctx } = crime;
    const [s, c] = [Math.sin(this.rumo), Math.cos(this.rumo)];
    // (f = para a rua, l = para o lado, a partir da porta)
    const em = (f: number, l: number) => ({ x: this.porta.x + s * f + c * l, z: this.porta.z + c * f - s * l });
    let ele: Membro | null = null;
    let dois: Membro[] = [];
    let fase: 'indo' | 'briga' | 'paga' = 'indo';
    let conversou = false;
    let pagou = false;
    let entregou = false;
    let abriu = false;
    let calma = 1.6;
    const nomes = ['Marreta', 'Bigorna'];
    const some = (sim: boolean) => {
      for (const q of [ele, ...dois]) if (q && !q.caiu) (q.q.raiz.visible = !sim), (q.ocupadoEmCena = sim);
    };
    const cria = () => {
      ele = bonde.nasce('Seu Genival', 'rua', cara('genival'), em(0.75, 0).x, em(0.75, 0).z, this.rumo);
      dois = ['marreta', 'bigorna'].map((id, i) => {
        const p = em(1.5, i ? 1.5 : -1.5);
        const q = bonde.nasce(nomes[i], 'rua', cara(id), p.x, p.z, this.rumo, 85);
        q.aoCair = () => ctx.hud.toast(i ? 'Bigorna: "Ai, minhas costas! Chega!"' : 'Marreta: "Tá bom, tá bom! Parei!"', 3);
        return q;
      });
    };
    const aPe = () => !crime.m.garage.driving && !ctx.player.anchor && !ctx.player.flying;
    const cena = (linhas: Linhas<Tarefas>, gente: Posto[], fim: () => void) => {
      abriu = true;
      some(true);
      const p = em(1.5, 0);
      this.conversa('', gente, this.chao(p.x, p.z, this.rumo), linhas, () => {
        some(false);
        abriu = false;
        fim();
      });
    };
    const etapas: Etapa[] = [
      {
        texto: 'Vá até a casa do Seu Genival', dica: () => (bonde.perto(em(1.5, 0), 14) && !aPe() ? 'Desça e vá até a porta' : 'Siga as setas no chão e no mapinha. É a casa rosa de dois andares'),
        alvo: () => em(2.4, 0),
        cada: () => {
          if (!ele && bonde.perto(em(1.5, 0), 60)) cria();
          if (ele && !abriu && !conversou && aPe() && bonde.perto(em(1.5, 0), 5)) cena([
            ['eu', 'Seu Genival? Vim da parte da Dona Socorro. São três meses de aluguel.', undefined, 'geral'],
            ['genival', 'Dona Socorro, é? E agora ela manda menino fazer cobrança?', '=cruza', 'dois'],
            ['eu', `São ${brl(DIVIDA)}. Paga e eu vou embora.`, '=cruza'],
            ['genival', 'Quem cobra nessa rua sou eu! Marreta, Bigorna... mostrem a saída pro rapaz.', 'aponta', 'geral'],
          ], [{ id: 'eu', u: -0.85, w: 0.1 }, { id: 'genival', u: 0.7, w: 0 }, { id: 'marreta', u: 1.5, w: -0.35, olha: -80, base: 'cruza' }, { id: 'bigorna', u: 1.7, w: 0.45, olha: -90, base: 'cruza' }], () => (conversou = true));
        },
        feito: () => conversou,
      },
      {
        texto: () => `Derrube os capangas na mão: ${dois.filter((q) => q.caiu).length} de 2`,
        dica: 'Toque no punho várias vezes seguidas para emendar os golpes. Se apertar, dê uns passos para trás',
        alto: 2.1, urgente: () => true,
        comeca: () => {
          fase = 'briga';
          dois.forEach((q) => (q.como = 'maos'));
        },
        alvo: () => dois.find((q) => !q.caiu && q.vez)?.q ?? null,
        pontos: () => dois.filter((q) => !q.caiu).map((q) => q.q),
        cada: () => {
          // um de cada vez: o outro fica rodeando
          const eu = ctx.player.feet();
          const l = dois.filter((q) => !q.caiu);
          if (!l.some((q) => q.vez)) l.sort((p, q) => p.q.longe(eu) - q.q.longe(eu)).forEach((q, i) => (q.vez = !i));
        },
        feito: () => dois.every((q) => q.caiu),
      },
      {
        texto: 'Cobre o Seu Genival', dica: 'Os capangas já eram. Chegue perto dele', alvo: () => ele?.q ?? null,
        comeca: () => (fase = 'paga'),
        cada: (dt) => {
          // (espera o último cair)
          if ((calma -= dt) > 0 || abriu || pagou || !ele || !aPe() || ele.q.longe(ctx.player.feet()) > 2.6) return;
          cena([
            ['eu', 'E agora, Seu Genival? Vai pagar ou eu bato na porta de novo?', '=cruza', 'dois'],
            ['genival', 'Calma, calma! Não precisa disso, rapaz! Tá aqui, os três meses, contadinho.', '=cabisbaixo'],
            ['genival', 'E diga à Dona Socorro que mês que vem eu pago no dia. No dia!'],
            ['eu', 'Eu digo. E ela vai conferir.', '=parado'],
          ], [{ id: 'eu', u: -0.75, w: 0 }, { id: 'genival', u: 0.75, w: 0 }], () => {
            pagou = true;
            ctx.audio.oneShot('gaveta', ctx.player.position);
          });
        },
        feito: () => pagou,
      },
      {
        texto: `Leve os ${brl(DIVIDA)} para a Dona Socorro`, dica: 'Ela está esperando na casa dela, do lado da sua', alvo: () => this.m.socorro.pos,
        comeca: () => ele && bonde.solta(ele, em(0.3, 0)),
        cada: () => {
          if (abriu || entregou || !aPe() || !bonde.perto(this.m.socorro.pos, 3)) return;
          abriu = true;
          this.comSocorro('', [
            ['eu', 'Pronto, Dona Socorro. Os três meses do Seu Genival.', undefined, 'dois'],
            ['socorro', 'Virgem Maria! Ele pagou mesmo? Nem eu acreditava!', 'acena'],
            ['socorro', 'Promessa é dívida, e eu não sou o Genival. A Cinquentinha do finado é tua. Ele ia gostar de ver ela rodando de novo.', '=parado'],
            ['eu', 'Obrigado, Dona Socorro. Vou cuidar bem dela.'],
          ], () => (entregou = true));
        },
        feito: () => entregou,
      },
    ];
    return { etapas, vigia: () => (fase === 'briga' && !bonde.perto(this.porta, 55) ? 'Você fugiu da briga.' : '') };
  }

  private cumpriu(): void {
    const { crime } = this.m;
    const p = PREMIOS[1];
    crime.ctx.radio?.conta('tarefa', crime.ctx.player.position);
    crime.fama(4);
    crime.placar.abre({
      titulo: 'TAREFA CUMPRIDA', estrelas: null, explica: true, fala: 'Dona Socorro: "Agora eu sei com quem eu posso contar nessa rua!"',
      linhas: [['Você ganhou', this.oQue(p)], ['Fica onde', 'Onde você largar. O caderninho mostra o lugar']], botao: 'Boa!',
    }, () => undefined);
    crime.ctx.audio.oneShot('estrela', crime.ctx.player.position);
    this.feita = true;
    this.espera = 1;
  }

  // ------------------------------------------------------------ cada quadro

  update(dt: number): void {
    const { crime, socorro, meus } = this.m;
    if (!this.m.livre() || crime.preso || crime.filmando) return;
    const { ctx } = crime;
    // os presentes que já merece (inclusive quem fez as missões antes de existir prêmio)
    if ((this.espera -= dt) < 0) {
      this.espera = 1;
      const p = PREMIOS.find((q) => !this.dados.has(q.id) && (q.missoes ? crime.bonde.feitas >= q.missoes : this.feita));
      if (p) {
        this.dados.add(p.id);
        this.espera = 9;
        if (meus.tem(p.modelo)) {
          ctx.wallet.earn(valor(p.modelo));
          ctx.hud.toast(`Você já tinha ${MODELOS[p.modelo].nome}: ${p.quem} deu ${brl(valor(p.modelo))} no lugar.`, 7);
        } else {
          meus.nasce(p.modelo, p.cor, new THREE.Vector3(p.x, crime.m.city.data.pisoEm(p.x, p.z) + 0.3, p.z), 0);
          ctx.hud.toast(`${p.quem}: "${p.fala}" Está na rua da sua casa.`, 8);
        }
        ctx.audio.oneShot('gaveta', ctx.player.position);
      }
    }
    if (!this.aberta || crime.nivel || crime.m.garage.driving || crime.m.interiores.dentro) return;
    const eu = ctx.player.position;
    if (socorro.fora() && Math.hypot(eu.x - socorro.pos.x, eu.z - socorro.pos.z) < 14 && (this.chama -= dt) < 0) {
      this.chama = 120;
      ctx.hud.toast('Dona Socorro: "Ei, meu filho! Chega aqui, que eu tô precisando de uma ajuda tua."', 6);
    }
  }

  guarda(): Dados {
    return { feita: this.feita, dados: [...this.dados] };
  }
  volta(d: Dados): void {
    this.feita = d.feita === true;
    this.dados = new Set(lista(d.dados).filter((q): q is string => PREMIOS.some((p) => p.id === q)));
    this.chama = 8;
    this.espera = 4;
  }
}
