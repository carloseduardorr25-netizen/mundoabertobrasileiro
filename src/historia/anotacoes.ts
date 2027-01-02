import type { Opcao } from '../ui/Escolha';
import type { Anotacao, PaginaDoCaderno } from '../ui/Caderno';
import type { Aviso } from '../ui/Hud';
import type { CtxServico } from '../world/servicos/Planta';
import { LICEU } from '../world/servicos/Planta';
import type { Servico } from '../world/servicos/dados';
import type { Household } from '../economy/Household';
import type { Job } from '../economy/Jobs';
import { brl } from '../economy/Wallet';
import { MISSOES, PONTO, VIZINHO } from '../crime/faccao/dados';
import { ARMA } from '../crime/armas/dados';
import { CASA, CASAS } from '../trabalhos/cozinha/dados';
import { FIRMAS, LINHAS } from '../trabalhos/entregas/dados';
import { OFICIOS, type Oficio } from '../trabalhos/oficios/dados';
import { PINTURA } from '../world/oficinas/dados';

type P2 = { x: number; z: number };
export interface MeuVeiculo extends P2 {
  nome: string;
  detalhe: string;
}
export interface MundoDoCaderno {
  ctx: CtxServico;
  lista: Servico[];
  casa: Household;
  job: Job;
  /** Meio da frente da Padaria Pão Quente, e o ponto de táxi. */
  padaria: P2;
  taxi: P2;
  socorro: P2;
  eu(): P2;
  marca(p: P2, texto: string): void;
  /** Mostra as contas de papel, e marca a lotérica mais perto. */
  papel(): void;
  loterica(): void;
  contas(): Aviso[];
  veiculos(): MeuVeiculo[];
  /** Tarefas que não são do morro (as da vizinha). */
  tarefas(): Anotacao[];
  amigos(): Anotacao[];
  /** Veículo que vem junto com a missão do morro de número `n` (1 = a primeira). */
  premio(n: number): string;
  reve(): void;
}

interface Vaga extends P2 {
  nome: string;
  onde: string;
  ganha: string;
  minha: boolean;
}

/** Onde se trabalha na cidade: o lugar mais perto de cada emprego. */
export function vagas(m: MundoDoCaderno): Vaga[] {
  const { ctx, lista } = m;
  const eu = m.eu();
  const longe = (q: P2) => Math.hypot(q.x - eu.x, q.z - eu.z);
  const perto = (ok: (s: Servico) => boolean) => lista.filter((s) => ok(s) && !ctx.crime?.semEmprego(s) && (s.portas.length || s.tipo === 'posto')).sort((a, b) => longe(a) - longe(b))[0];
  const porta = (s: Servico): P2 => s.portas[0] ?? s;
  const l: Vaga[] = [];
  const poe = (nome: string, s: Servico | undefined, ganha: string, minha: boolean, p?: P2) => s && l.push({ nome, onde: s.nome, ganha, minha, x: (p ?? porta(s)).x, z: (p ?? porta(s)).z });
  const por = (diaria: number, cada: number, oque: string) => `${brl(diaria)} por dia + ${brl(cada)} por ${oque}`;
  for (const c of CASAS) {
    const d = CASA[c];
    const ganha = por(d.niveis[0].diaria, d.porFregues, 'freguês');
    if (c === 'padaria') l.push({ nome: `${d.cargo} de padaria`, onde: 'Padaria Pão Quente', ganha, minha: m.job.hired || !!ctx.cozinha?.carreiras.padaria.contratado, ...m.padaria });
    else poe(d.cargo, perto((s) => s.tipo === c), ganha, !!ctx.cozinha?.carreiras[c].contratado);
  }
  poe('Supermercado', perto((s) => s.tipo === 'supermercado'), 'Caixa e reposição, com diária', !!ctx.mercado?.contratado);
  for (const k of Object.keys(LINHAS) as (keyof typeof LINHAS)[]) {
    const ids = FIRMAS.filter((f) => f.linha === k && !f.nivel).map((f) => f.s);
    const d = LINHAS[k];
    poe(d.emprego, perto((s) => ids.includes(s.id)), por(d.niveis[0].diaria, d.porEntrega, 'entrega'), !!ctx.entregas?.carreiras[k].contratado);
  }
  const tipo: Record<Oficio, string> = { taxi: '', pintor: '', frentista: 'posto', mecanico: 'oficina', fabrica: 'fabrica', obra: 'material' };
  for (const o of Object.keys(OFICIOS) as Oficio[]) {
    const d = OFICIOS[o];
    const ganha = por(d.cargos[0].diaria, d.porServico, d.feitos[0].toLowerCase());
    const minha = !!ctx.oficios?.carreiras[o].contratado;
    if (o === 'taxi') l.push({ nome: d.emprego, onde: 'Ponto de táxi', ganha, minha, ...m.taxi });
    else if (o === 'pintor') l.push({ nome: d.emprego, onde: 'Oficina de pintura', ganha, minha, x: PINTURA.x, z: PINTURA.z });
    else poe(d.emprego, perto((s) => s.tipo === tipo[o]), ganha, minha);
  }
  return l.sort((a, b) => Number(b.minha) - Number(a.minha) || longe(a) - longe(b));
}

/** Lista de vagas; escolher uma marca o caminho. */
export function mostraVagas(m: MundoDoCaderno): void {
  const eu = m.eu();
  const ops: Opcao[] = vagas(m).map((v) => ({
    nome: v.nome, detalhe: `${v.onde} · ${v.ganha} · a ${metros(Math.hypot(v.x - eu.x, v.z - eu.z))}`, cor: v.minha ? '#2b8a3e' : '#ffc72e', botao: v.minha ? 'Já é meu' : 'Me leva lá',
    faz: () => m.marca(v, `${v.onde} está no mapa. Fale com quem atende e peça o emprego.`),
  }));
  m.ctx.escolha.open('VAGAS NO BAIRRO', 'Um turno por dia em cada emprego. Bico pequeno dá para pedir no balcão de quase toda loja.', ops);
}
export const metros = (d: number): string => (d < 950 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`);

export function paginas(m: MundoDoCaderno): PaginaDoCaderno[] {
  const { ctx, casa } = m;
  const { clock } = ctx;
  const bonde = ctx.crime?.bonde;
  const eu = m.eu();
  const longe = (q: P2) => metros(Math.hypot(q.x - eu.x, q.z - eu.z));
  const meus = vagas(m).filter((v) => v.minha);
  const liceu = m.lista.find((s) => s.id === LICEU);
  const aluguel = casa.rentText(clock);
  const folga = casa.emDia(clock);
  const papeis = casa.contas.filter((c) => c.bill);
  const total = papeis.reduce((s, c) => s + c.owed(), 0);
  const agora: Anotacao[] = [
    {
      titulo: 'Pagar o aluguel', feito: folga, grave: aluguel.late,
      detalhe: folga ? `Pago! O próximo é dia ${clock.dateOf(casa.rentDue)}.` : `${brl(casa.rentOwed(clock))} para a Dona Socorro, ${casa.evicted ? 'para tirar o cadeado' : casa.rentDue < clock.day ? 'atrasado' : casa.rentDue === clock.day ? 'vence hoje' : `até ${clock.dateOf(casa.rentDue)}`}. Você tem ${brl(ctx.wallet.cents)}.`,
      botao: folga ? undefined : 'Me leva lá', faz: () => m.marca(m.socorro, 'A casa da Dona Socorro está no mapa.'),
    },
    ...(papeis.length ? [{
      titulo: `Pagar ${papeis.map((c) => (c.qual === 'luz' ? 'a luz' : 'a água')).join(' e ')}`, grave: papeis.some((c) => c.relogio.cut || c.bill!.due < clock.day),
      detalhe: `${brl(total)} na lotérica, até ${clock.dateOf(Math.min(...papeis.map((c) => c.bill!.due)))}. Atrasou, cortam, e tem taxa para religar.`,
      botao: 'Me leva lá', faz: () => m.loterica(),
    }] : []),
    {
      titulo: 'Arrumar um emprego ou um bico', feito: !!meus.length,
      detalhe: meus.length ? `Você trabalha em: ${meus.map((v) => v.nome.toLowerCase()).join(', ')}.` : 'Tem vaga fixa por todo o bairro, e bico no balcão das lojas.',
      botao: 'Ver vagas', faz: () => mostraVagas(m),
    },
    {
      titulo: 'Comprar um celular', feito: !!ctx.wallet.count('celular'),
      detalhe: ctx.wallet.count('celular') ? 'Você já tem. O carregador fica no criado-mudo do quarto.' : 'R$ 120,00 na loja de eletrônicos. Com ele os amigos ligam, chamam para sair, e tem joguinho.',
      botao: 'Me leva lá', faz: () => {
        const s = m.lista.filter((q) => q.tipo === 'eletronicos' && q.portas.length).sort((a, b) => Math.hypot(a.x - eu.x, a.z - eu.z) - Math.hypot(b.x - eu.x, b.z - eu.z))[0];
        if (s) m.marca(s.portas[0], `${s.nome} está no mapa. Abre de segunda a sexta das 8 às 18, e sábado até as 13.`);
      },
    },
    {
      titulo: 'Voltar a estudar no Liceu', feito: !!ctx.escola?.matriculado,
      detalhe: ctx.escola?.matriculado ? `Matrícula feita. Dias completos: ${ctx.escola.diasCompletos}. O ônibus passa em casa às 7:55.` : 'Matrícula de graça com a Dona Lúcia, de segunda a sexta. A escola paga por dia de aula.',
      botao: 'Me leva lá', faz: () => liceu && m.marca(liceu.portas[0] ?? liceu, 'O Liceu está no mapa. A matrícula é na entrada, com a Dona Lúcia.'),
    },
    bonde?.entrou || bonde?.ouviu
      ? { titulo: 'Falar com o Corisco, no morro', feito: bonde.entrou, detalhe: bonde.entrou ? `Você é do Bonde do Mirante. Cargo: ${bonde.cargo}.` : 'Ele fica do lado da barraca do Catraca, na Vila do Morro.', botao: 'Me leva lá', faz: () => m.marca(PONTO, 'O ponto do Corisco está no mapa.') }
      : { titulo: 'Falar com o Cadim, o vizinho', detalhe: 'Ele conhece o pessoal do morro. Fica na calçada, das 6:30 às 21:30. Paga bem, mas a polícia vem atrás.', botao: 'Me leva lá', faz: () => m.marca(VIZINHO, 'O Cadim está no mapa, na calçada do lado.') },
  ];
  const feitas = bonde?.feitas ?? 0;
  const espere = bonde?.entrou ? bonde.espere : null;
  const missoes: Anotacao[] = [
    ...m.tarefas(),
    ...MISSOES.map((q, i): Anotacao => {
      const mais = m.premio(i + 1);
      return {
        titulo: `${i + 1}. ${q.nome}`, feito: i < feitas, trancado: i > feitas || (!bonde?.entrou && i === feitas),
        detalhe: `${i === feitas && espere ? `Abre ${espere.quando}. ` : ''}${q.resumo}. Prêmio: ${brl(q.dinheiro)}${q.arma ? ` e ${ARMA[q.arma].nome}` : ''}${mais ? ` + ${mais}` : ''}.`,
        ...(i === feitas && bonde?.ouviu ? { botao: 'Me leva lá', faz: () => m.marca(PONTO, 'Fale com o Corisco para começar a missão.') } : {}),
      };
    }),
  ];
  const veiculos = m.veiculos();
  return [
    { nome: 'O que fazer', linhas: agora },
    { nome: 'Missões', recado: bonde?.ouviu ? '' : 'As do morro abrem depois de falar com o Cadim.', linhas: missoes },
    { nome: 'Contas', linhas: [...m.contas().map((c): Anotacao => ({ titulo: c.texto, detalhe: '', grave: c.grave })), ...(casa.contas.some((c) => c.bill?.pego) ? [{ titulo: 'As contas de papel', detalhe: 'Quanto gastou, quando vence e quanto é.', botao: 'Ver', faz: () => m.papel() }] : []), { titulo: `No bolso: ${brl(ctx.wallet.cents)}`, detalhe: '' }, { titulo: 'O dia da cobrança', detalhe: 'Ver de novo a conversa com a Dona Socorro.', botao: 'Rever', faz: () => m.reve() }] },
    ...(ctx.pesca ? [ctx.pesca.pagina()] : []),
    ...(ctx.lazer ? [ctx.lazer.pelada.pagina()] : []),
    ...(ctx.noite ? [ctx.noite.pagina()] : []),
    ...(ctx.policial ? [ctx.policial.pagina()] : []),
    { nome: 'Amigos', recado: 'Converse, dê presente e saia junto. Quem é amigo ajuda.', linhas: m.amigos() },
    {
      nome: 'Veículos', recado: 'Comprado fica onde você deixou. Roubado some se você for para longe.',
      linhas: veiculos.length ? veiculos.map((v) => ({ titulo: v.nome, detalhe: `${v.detalhe} · a ${longe(v)}`, botao: 'Me leva lá', faz: () => m.marca(v, `${v.nome}: marcado no mapa.`) })) : [{ titulo: 'Nenhum veículo ainda', detalhe: 'Tem loja de bicicleta, de moto e de carro na cidade.' }],
    },
  ];
}
