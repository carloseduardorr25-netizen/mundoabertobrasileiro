import { dados, inteiro, type Dados } from '../core/Salvo';
import { AMIGO, AMIGOS, type IdAmigo } from '../amizade/amigos';
import { lookDe } from '../escola/elenco';
import { quemE } from '../escola/historia/Cena';
import { AMORES, COR_DO_AMOR, NOME, type Amor } from '../escola/historia/namoro';
import type { Opcao } from '../ui/Escolha';
import { ocupa, ocupado, passaTempo, sorteia } from '../world/comercio/util';
import type { CtxServico, Planta } from '../world/servicos/Planta';
import type { Predio } from '../world/servicos/Predio';
import type { IdCasa } from './dados';
import type { Imoveis } from './Imoveis';

type Quem = IdAmigo | Amor;
/** Onde a visita fica em cada casa: cômodo, x, z e para onde olha. */
const LUGAR: Record<IdCasa, [string, number, number, number]> = {
  quitinete: ['sala', 3.9, -1.7, -0.6], morro: ['sala', 0.7, -1.4, 1.4], quintal: ['sala', 0.4, -1.3, 1.2], praia: ['sala', -2.7, -4.4, -1.0], luxo: ['sala', -0.4, -2.2, -1.2],
};
/** O que cada um diz quando entra. */
const CHEGA: Record<Quem, string> = {
  cadim: 'Eita, vizinho! Subiu na vida e nem me avisou? Cadê o refri?',
  socorro: 'Com licença, meu filho. Limpei os pés, viu? Que casa abençoada!',
  ze: 'Opa! Trouxe nada não, que a bodega tá sem troco. Mas vim de coração.',
  tonhao: 'E aí! Dá pra jogar bola aqui dentro? Brincadeira. Ou não.',
  corisco: 'Casa boa. Duas saídas? Pergunto por costume.',
  catraca: 'Rapaz, isso aqui cabe umas três motos! Tô só dizendo.',
  livia: 'Então é aqui que tu te esconde? Gostei. Dá até para treinar no corredor.',
  beatriz: 'Que casa gostosa! Só estou sentindo falta de uma estante de livros.',
  jade: 'Com licença! Deixa que eu pego a água. ...Desculpa, é costume. Que casa boa!',
  renata: 'Quantos passos da porta até a cozinha? Dá para treinar! Gostei.',
  rita: 'Uau! A luz daqui daria uma pintura linda.',
};
const eAmor = (id: Quem): id is Amor => (AMORES as string[]).includes(id);

/** Amigos e namoradas visitam a casa e comentam o que tem nela. */
export class Visitas {
  atual: { casa: IdCasa; quem: Quem } | null = null;
  /** Em que dia cada um veio pela última vez. */
  private veio: Record<string, number> = {};
  private falas: string[] = [];

  constructor(
    private ctx: CtxServico,
    private im: Imoveis,
  ) {}

  private nome(id: Quem): string {
    return eAmor(id) ? NOME[id] : AMIGO[id].nome;
  }
  private vale(id: Quem, n: number): void {
    if (eAmor(id)) this.ctx.escola?.historia.vale(id, n);
    else this.ctx.amizade?.vale(id, n);
  }
  /** Quem viria hoje. */
  lista(): Quem[] {
    const { amizade, escola } = this.ctx;
    return [...AMIGOS.filter((id) => amizade?.conhece(id) && amizade.amigo(id, 40)), ...AMORES.filter((id) => escola?.historia.podeLigar(id))];
  }
  convida(casa: IdCasa): void {
    const { ctx } = this;
    if (this.atual) return ctx.hud.toast(`${this.nome(this.atual.quem)} já está aqui!`, 4);
    const h = ctx.clock.hour;
    if (h < 8 || h > 21.5) return ctx.hud.toast('Tarde demais para chamar visita. Das 8h às 21h30 o povo vem.', 5);
    const l = this.lista();
    if (!l.length) return ctx.hud.toast('Ninguém tem intimidade para vir aqui ainda. Faça amizade primeiro (40 pontos já bastam).', 6);
    ctx.escolha.open('CHAMAR VISITA', 'Um de cada vez, e cada um vem uma vez por dia.', l.map((id): Opcao => {
      const ja = this.veio[id] === ctx.clock.day;
      return { nome: this.nome(id), detalhe: ja ? 'Já veio hoje' : 'Chega em uns 20 minutos', cor: eAmor(id) ? COR_DO_AMOR[id] : AMIGO[id].cor, apagada: ja, botao: 'Chamar', faz: () => this.chega(casa, id) };
    }));
  }
  chega(casa: IdCasa, id: Quem): void {
    const { ctx } = this;
    ocupa();
    this.veio[id] = ctx.clock.day;
    ctx.hud.fade(`${this.nome(id)} está chegando...`, () => {
      ctx.clock.advance(20);
      this.atual = { casa, quem: id };
      this.falas = this.comentarios(casa);
      this.im.m.interiores.refazDentro();
      ctx.audio.oneShot('door', ctx.player.feet());
      ctx.hud.toast(`${this.nome(id)}: "${CHEGA[id]}"`, 7);
      this.vale(id, 4);
    }, 700);
  }
  /** O que se nota nesta casa, do que mais chama atenção para o que menos. */
  private comentarios(casa: IdCasa): string[] {
    const { im } = this;
    const n = (v: Parameters<Imoveis['movel']>[1]) => im.movel(casa, v);
    const l: string[] = [];
    if (n('tv') === 2) l.push('Que TV é essa? Isso é um cinema! Domingo eu venho ver o jogo.');
    else if (!n('tv')) l.push('Cadê a televisão? Tu fica olhando pra parede, é?');
    if (n('som') === 2) l.push('Essa torre de som acorda o bairro inteiro. Adorei!');
    if (n('sofa') === 2) l.push('Sofá de couro! Posso morar aqui? Só nele, eu nem incomodo.');
    else if (!n('sofa')) l.push('Esse sofá já viu muita novela, hein? Tá na hora de aposentar.');
    if (n('geladeira')) l.push('Geladeira nova! Agora só falta comida dentro.');
    if (n('cama') === 2) l.push('Vi a cama ali. Quem dorme numa daquelas não acorda pra trabalhar, não.');
    if (Object.values(im.minha(casa)?.tintas ?? {}).some((q) => q > 0)) l.push('E essa cor na parede? Ficou bonito demais, tu tem gosto!');
    l.push({ quitinete: 'Morar no Centro é bom: tudo perto. E essa janela é melhor que novela.', morro: 'A vista daqui de cima ninguém tem. Nem os ricos do Bairro Alto.', quintal: 'Essa mangueira no quintal vale mais que a casa!', praia: 'Dormir com barulho de mar... Tu tá no céu e não avisou ninguém.', luxo: 'Piscina, macho! Da próxima vez eu trago a sunga.' }[casa]);
    return l;
  }
  /** A visita na sala desta casa. */
  monta(p: Planta, casa: IdCasa): void {
    const q = this.atual;
    if (q?.casa !== casa) return;
    const [sala, x, z, ry] = LUGAR[casa];
    (p.predio as Predio<string>).em(sala, () => {
      p.pessoa(() => lookDe(quemE(q.quem)!), x, z, ry, 'atende', 0, () => this.atual === q);
      p.ponto(this.nome(q.quem), x, 1.3, z, 1.8, () => {
        if (this.atual !== q || ocupado()) return [];
        const tv = this.im.movel(casa, 'tv');
        const som = this.im.movel(casa, 'som');
        return [
          { label: 'Conversar', run: () => this.conversa(q.quem) },
          ...(tv ? [{ label: 'Ver TV juntos', run: () => this.juntos(q.quem, 'Vendo TV e rindo à toa...', 60, 18 + tv * 9, ['Esse filme eu já vi três vezes. Vi de novo.', 'Bom demais! Da próxima eu escolho o canal.']) }] : []),
          ...(som ? [{ label: 'Botar um forró', run: () => this.juntos(q.quem, 'Arrastando o pé na sala...', 40, 16 + som * 8, ['Tu dança bem! Quase não pisou no meu pé.', 'O vizinho bateu na parede. É sinal que gostou!']) }] : []),
          { label: 'Se despedir', run: () => this.vai() },
        ];
      });
    });
  }
  private conversa(id: Quem): void {
    const { ctx } = this;
    const f = this.falas.shift();
    ctx.hud.toast(`${this.nome(id)}: "${f ?? sorteia(['Tá bom demais aqui. Só vou embora se me expulsar.', 'Me conta as novidades!', 'Da próxima eu trago um bolo.'])}"`, 6);
    ctx.needs?.add('diversao', 4);
    if (f) this.vale(id, 1);
  }
  private juntos(id: Quem, texto: string, minutos: number, diversao: number, fim: string[]): void {
    if (passaTempo(this.ctx, texto, minutos, diversao, () => `${this.nome(id)}: "${sorteia(fim)}"`)) this.vale(id, 3);
  }
  private vai(): void {
    const { ctx, atual } = this;
    if (!atual) return;
    ocupa();
    ctx.hud.fade('Até a próxima!', () => {
      ctx.hud.toast(`${this.nome(atual.quem)}: "Valeu por me receber! Casa abençoada."`, 5);
      this.acabou();
      this.im.m.interiores.refazDentro();
    }, 500);
  }
  /** O jogador saiu de casa: a visita vai junto. */
  acabou(): void {
    const { atual } = this;
    if (!atual) return;
    this.atual = null;
    this.im.m.interiores.esquece(this.im.servico(atual.casa));
  }
  guarda(): Dados {
    return { ...this.veio };
  }
  volta(d: Dados): void {
    this.atual = null;
    this.veio = Object.fromEntries(Object.entries(dados(d)).map(([k, v]) => [k, inteiro(v, -1, -1)]));
  }
}
