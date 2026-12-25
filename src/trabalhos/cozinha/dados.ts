/** Os quatro empregos de cozinha e balcão: cardápio, receitas, carreira e ritmo. */
export type CasaId = 'padaria' | 'pizzaria' | 'restaurante' | 'bar';
export const CASAS: CasaId[] = ['padaria', 'pizzaria', 'restaurante', 'bar'];

export type Fogo = 'forno' | 'chapa' | 'brasa';
/** O que ainda falta fazer numa peça, na ordem. */
export type Passo = 'fogo' | 'corta';

export interface Prato {
  id: string;
  nome: string;
  /** Do jeito que se escreve na comanda. */
  curto: string;
  plural?: string;
  /** Preço em centavos. */
  preco: number;
  nivel: number;
  casa: CasaId;
  /** Como fica pronto: já vem pronto (`pega`), enche-se o copo, ou passa pela bancada e pelo fogo. */
  faz: 'pega' | 'enche' | 'prepara';
  /** Tem massa para abrir antes de montar. */
  abre?: boolean;
  /** Outra coisa que precisa estar pronta antes (a carne do prato feito). */
  usa?: string;
  /** Ingredientes, na ordem. */
  monta?: string[];
  fogo?: Fogo;
  /** Segundos até o ponto certo, e quantos ele dura. */
  tempo?: number;
  janela?: number;
  corta?: boolean;
  /** Só um pedaço da receita: não sai na comanda. */
  meio?: boolean;
  /** Tem álcool: só para maiores de 18. */
  alcool?: boolean;
  /** Que objeto é na mão e na mesa. */
  corpo: 'pizza' | 'prato' | 'copo' | 'taca' | 'garrafa' | 'xicara' | 'pao' | 'caixinha';
  /** Cor do líquido ou do pacote. */
  cor?: string;
}

const L: Prato[] = [
  // ---------- padaria
  { id: 'pao', nome: 'Pão francês', curto: 'pão', plural: 'pães', preco: 15, nivel: 1, casa: 'padaria', faz: 'pega', corpo: 'pao' },
  { id: 'paodoce', nome: 'Pão doce', curto: 'pão doce', plural: 'pães doces', preco: 40, nivel: 1, casa: 'padaria', faz: 'pega', corpo: 'prato' },
  { id: 'bolo', nome: 'Bolo de milho', curto: 'fatia de bolo', plural: 'fatias de bolo', preco: 100, nivel: 1, casa: 'padaria', faz: 'pega', corpo: 'prato' },
  { id: 'leite', nome: 'Leite', curto: 'saco de leite', plural: 'sacos de leite', preco: 130, nivel: 1, casa: 'padaria', faz: 'pega', corpo: 'caixinha', cor: '#f4f8ff' },
  { id: 'cafe', nome: 'Café com leite', curto: 'café com leite', plural: 'cafés com leite', preco: 60, nivel: 1, casa: 'padaria', faz: 'enche', corpo: 'xicara', cor: '#9a6a42' },
  { id: 'fornada', nome: 'Fornada de pão', curto: 'fornada', preco: 0, nivel: 1, casa: 'padaria', faz: 'prepara', fogo: 'forno', tempo: 26, janela: 24, corpo: 'pao', meio: true },
  { id: 'paochapa', nome: 'Pão na chapa', curto: 'pão na chapa', plural: 'pães na chapa', preco: 80, nivel: 2, casa: 'padaria', faz: 'prepara', fogo: 'chapa', tempo: 7, janela: 7, corpo: 'prato' },
  { id: 'misto', nome: 'Misto quente', curto: 'misto quente', plural: 'mistos quentes', preco: 150, nivel: 3, casa: 'padaria', faz: 'prepara', monta: ['manteiga', 'queijo', 'presunto'], fogo: 'chapa', tempo: 9, janela: 7, corpo: 'prato' },
  { id: 'tapioca', nome: 'Tapioca com coco', curto: 'tapioca', plural: 'tapiocas', preco: 150, nivel: 4, casa: 'padaria', faz: 'prepara', monta: ['goma', 'coco', 'queijo'], fogo: 'chapa', tempo: 8, janela: 6, corpo: 'prato' },
  { id: 'cuscuz', nome: 'Cuscuz com ovo', curto: 'cuscuz com ovo', plural: 'cuscuz com ovo', preco: 200, nivel: 5, casa: 'padaria', faz: 'prepara', monta: ['flocao', 'manteiga', 'ovo'], fogo: 'chapa', tempo: 9, janela: 6, corpo: 'prato' },
  // ---------- pizzaria
  ...([
    ['mucarela', 'Pizza de muçarela', 'muçarela', 1200, 1, ['molho', 'queijo', 'azeitona']],
    ['calabresa', 'Pizza de calabresa', 'calabresa', 1300, 1, ['molho', 'queijo', 'calabresa', 'cebola']],
    ['frangoreq', 'Pizza de frango com requeijão', 'frango c/ requeijão', 1500, 2, ['molho', 'queijo', 'frango', 'requeijao']],
    ['marguerita', 'Pizza marguerita', 'marguerita', 1400, 2, ['molho', 'queijo', 'tomate', 'manjericao']],
    ['portuguesa', 'Pizza portuguesa', 'portuguesa', 1600, 3, ['molho', 'queijo', 'presunto', 'ovo', 'cebola', 'azeitona']],
    ['sertaneja', 'Pizza de carne de sol', 'carne de sol', 1800, 4, ['molho', 'queijo', 'carnedesol', 'cebola', 'requeijao']],
    ['banana', 'Pizza de banana com canela', 'banana c/ canela', 1500, 5, ['queijo', 'banana', 'canela']],
  ] as [string, string, string, number, number, string[]][]).map(([id, nome, curto, preco, nivel, monta]): Prato => ({ id, nome, curto: `pizza ${curto}`, plural: `pizzas ${curto}`, preco, nivel, casa: 'pizzaria', faz: 'prepara', abre: true, monta, fogo: 'forno', tempo: 14, janela: 14, corta: true, corpo: 'pizza' })),
  { id: 'guarana', nome: 'Guaraná', curto: 'guaraná', plural: 'guaranás', preco: 150, nivel: 1, casa: 'pizzaria', faz: 'pega', corpo: 'garrafa', cor: '#c98a2a' },
  { id: 'laranja', nome: 'Refrigerante de laranja', curto: 'refri de laranja', plural: 'refris de laranja', preco: 150, nivel: 2, casa: 'pizzaria', faz: 'pega', corpo: 'garrafa', cor: '#f0862a' },
  // ---------- restaurante
  { id: 'frangog', nome: 'Frango grelhado', curto: 'frango', preco: 0, nivel: 1, casa: 'restaurante', faz: 'prepara', fogo: 'chapa', tempo: 10, janela: 9, corpo: 'prato', meio: true },
  { id: 'bifeg', nome: 'Bife na chapa', curto: 'bife', preco: 0, nivel: 1, casa: 'restaurante', faz: 'prepara', fogo: 'chapa', tempo: 9, janela: 8, corpo: 'prato', meio: true },
  { id: 'carneg', nome: 'Carne de sol', curto: 'carne de sol', preco: 0, nivel: 2, casa: 'restaurante', faz: 'prepara', fogo: 'chapa', tempo: 12, janela: 9, corpo: 'prato', meio: true },
  { id: 'peixeg', nome: 'Peixe frito', curto: 'peixe', preco: 0, nivel: 3, casa: 'restaurante', faz: 'prepara', fogo: 'chapa', tempo: 11, janela: 7, corpo: 'prato', meio: true },
  { id: 'pffrango', nome: 'Prato feito de frango', curto: 'PF de frango', plural: 'PFs de frango', preco: 450, nivel: 1, casa: 'restaurante', faz: 'prepara', usa: 'frangog', monta: ['arroz', 'feijao', 'salada'], corpo: 'prato' },
  { id: 'pfbife', nome: 'Prato feito de bife', curto: 'PF de bife', plural: 'PFs de bife', preco: 500, nivel: 1, casa: 'restaurante', faz: 'prepara', usa: 'bifeg', monta: ['arroz', 'feijao', 'macarrao'], corpo: 'prato' },
  { id: 'baiaocarne', nome: 'Baião com carne de sol', curto: 'baião c/ carne de sol', plural: 'baiões c/ carne de sol', preco: 700, nivel: 2, casa: 'restaurante', faz: 'prepara', usa: 'carneg', monta: ['baiao', 'farofa', 'macaxeira'], corpo: 'prato' },
  { id: 'peixada', nome: 'Peixe frito completo', curto: 'peixe completo', plural: 'peixes completos', preco: 800, nivel: 3, casa: 'restaurante', faz: 'prepara', usa: 'peixeg', monta: ['arroz', 'salada', 'farofa', 'limao'], corpo: 'prato' },
  { id: 'cavalo', nome: 'Bife a cavalo', curto: 'bife a cavalo', plural: 'bifes a cavalo', preco: 750, nivel: 4, casa: 'restaurante', faz: 'prepara', usa: 'bifeg', monta: ['arroz', 'feijao', 'batata', 'ovo'], corpo: 'prato' },
  { id: 'sertanejo', nome: 'Prato sertanejo', curto: 'prato sertanejo', plural: 'pratos sertanejos', preco: 1000, nivel: 5, casa: 'restaurante', faz: 'prepara', usa: 'carneg', monta: ['baiao', 'macaxeira', 'salada', 'ovo', 'farofa'], corpo: 'prato' },
  { id: 'caju', nome: 'Suco de caju', curto: 'suco de caju', plural: 'sucos de caju', preco: 100, nivel: 1, casa: 'restaurante', faz: 'pega', corpo: 'copo', cor: '#f2c14a' },
  { id: 'refri', nome: 'Refrigerante', curto: 'refrigerante', plural: 'refrigerantes', preco: 120, nivel: 2, casa: 'restaurante', faz: 'pega', corpo: 'garrafa', cor: '#4a2010' },
  // ---------- bar
  { id: 'cerveja', nome: 'Cerveja', curto: 'cerveja', plural: 'cervejas', preco: 200, nivel: 1, casa: 'bar', faz: 'enche', corpo: 'copo', cor: '#e8a92e', alcool: true },
  { id: 'refribar', nome: 'Refrigerante', curto: 'refrigerante', plural: 'refrigerantes', preco: 120, nivel: 1, casa: 'bar', faz: 'pega', corpo: 'garrafa', cor: '#c98a2a' },
  { id: 'espetinho', nome: 'Espetinho de carne', curto: 'espetinho', plural: 'espetinhos', preco: 150, nivel: 1, casa: 'bar', faz: 'prepara', fogo: 'brasa', tempo: 11, janela: 9, corpo: 'prato' },
  { id: 'coalho', nome: 'Queijo coalho assado', curto: 'queijo coalho', plural: 'queijos coalhos', preco: 150, nivel: 2, casa: 'bar', faz: 'prepara', fogo: 'brasa', tempo: 7, janela: 6, corpo: 'prato' },
  { id: 'caipirinha', nome: 'Caipirinha', curto: 'caipirinha', plural: 'caipirinhas', preco: 300, nivel: 2, casa: 'bar', faz: 'prepara', monta: ['limao', 'acucar', 'gelo', 'cachaca'], corpo: 'taca', cor: '#d6e6a4', alcool: true },
  { id: 'maracuja', nome: 'Batida de maracujá', curto: 'batida de maracujá', plural: 'batidas de maracujá', preco: 350, nivel: 3, casa: 'bar', faz: 'prepara', monta: ['polpa', 'acucar', 'gelo', 'cachaca'], corpo: 'taca', cor: '#f4c02a', alcool: true },
  { id: 'linguica', nome: 'Linguiça na brasa', curto: 'linguiça', plural: 'linguiças', preco: 250, nivel: 4, casa: 'bar', faz: 'prepara', fogo: 'brasa', tempo: 13, janela: 8, corpo: 'prato' },
  { id: 'coco', nome: 'Batida de coco', curto: 'batida de coco', plural: 'batidas de coco', preco: 400, nivel: 5, casa: 'bar', faz: 'prepara', monta: ['leitecoco', 'leitemoca', 'gelo', 'cachaca'], corpo: 'taca', cor: '#fbf8f0', alcool: true },
];
export const PRATOS: Record<string, Prato> = Object.fromEntries(L.map((p) => [p.id, p]));
/** O que sai na comanda desta casa neste nível. */
export const cardapio = (casa: CasaId, nivel: number): Prato[] => L.filter((p) => p.casa === casa && p.nivel <= nivel && !p.meio);
export const doFogo = (casa: CasaId, nivel: number): Prato[] => L.filter((p) => p.casa === casa && p.nivel <= nivel && p.fogo && !p.monta && !p.abre);
/** O que falta depois de sair da bancada (ou de pegar cru). */
export const falta = (p: Prato): Passo[] => [...(p.fogo ? ['fogo' as const] : []), ...(p.corta ? ['corta' as const] : [])];
/** "2 cafés com leite", "1 pizza calabresa". */
export const quantos = (id: string, n: number): string => `${n} ${n > 1 ? (PRATOS[id].plural ?? PRATOS[id].curto) : PRATOS[id].curto}`;
/** "o frango", "a pizza calabresa". */
export const oPrato = (id: string): string => `${/^(pizza|fatia|cerveja|caipirinha|batida|linguiça|tapioca|carne|fornada)/.test(PRATOS[id].curto) ? 'a' : 'o'} ${PRATOS[id].curto}`;

export const INGREDIENTES: Record<string, string> = {
  molho: 'Molho', queijo: 'Muçarela', azeitona: 'Azeitona', calabresa: 'Calabresa', cebola: 'Cebola', frango: 'Frango', requeijao: 'Requeijão', tomate: 'Tomate', manjericao: 'Manjericão', presunto: 'Presunto', ovo: 'Ovo', carnedesol: 'Carne de sol', banana: 'Banana', canela: 'Canela',
  arroz: 'Arroz', feijao: 'Feijão', salada: 'Salada', macarrao: 'Macarrão', baiao: 'Baião', farofa: 'Farofa', macaxeira: 'Macaxeira', limao: 'Limão', batata: 'Batata frita',
  acucar: 'Açúcar', gelo: 'Gelo', cachaca: 'Cachaça', polpa: 'Maracujá', leitecoco: 'Leite de coco', leitemoca: 'Leite condensado',
  manteiga: 'Manteiga', goma: 'Goma', coco: 'Coco ralado', flocao: 'Massa de cuscuz',
};
/** O que fica na bancada desta casa neste nível (sempre mais do que a receita pede). */
export function naBancada(casa: CasaId, nivel: number): string[] {
  const s = new Set<string>();
  for (const p of L) if (p.casa === casa && p.nivel <= Math.max(2, nivel)) for (const i of p.monta ?? []) s.add(i);
  return [...s];
}

// ------------------------------------------------------------------ carreira

export interface Nivel {
  nome: string;
  xp: number;
  diaria: number;
  novidade: string;
}
const XP = [0, 150, 420, 850, 1450];
const carreira = (l: [string, number, string][]): Nivel[] => l.map(([nome, diaria, novidade], i) => ({ nome, diaria, novidade, xp: XP[i] }));

export interface Casa {
  cargo: string;
  /** Como o dono apresenta o serviço. */
  convite: string;
  oque: string;
  niveis: Nivel[];
  /** Ganho por freguês (centavos). */
  porFregues: number;
  /** Segundos entre um grupo e outro na hora calma, por nível. */
  intervalo: number[];
  /** Quantas coisas cabem na mão, por nível. */
  mao: number[];
  /** Quantas vagas do fogo pode usar, por nível. */
  vagas: number[];
  /** O garçom anota na mesa? Cobra a conta? */
  anota: boolean;
  farda: { shirt: string; stripe: string; cap: string | null };
}

export const CASA: Record<CasaId, Casa> = {
  padaria: {
    cargo: 'Balconista', convite: 'Aqui o dia começa cedo, e o pão não espera ninguém.', oque: 'Atender no balcão, tirar café e cuidar da fornada',
    niveis: carreira([
      ['Balconista', 1500, ''],
      ['Balconista de confiança', 1800, 'Pão na chapa no cardápio, e cabem 2 na chapa.'],
      ['Chapeiro', 2100, 'Misto quente no cardápio, montado na bancada. As receitas agora são de cabeça.'],
      ['Padeiro', 2500, 'Tapioca com coco no cardápio e 3 vagas na chapa.'],
      ['Encarregado da padaria', 3000, 'Cuscuz com ovo, o maior salário e as manhãs mais corridas.'],
    ]),
    porFregues: 50, intervalo: [17, 15, 14, 13, 12], mao: [12, 12, 14, 14, 16], vagas: [1, 2, 2, 3, 3], anota: false,
    farda: { shirt: '#f7f7f2', stripe: '#c62828', cap: '#ffffff' },
  },
  pizzaria: {
    cargo: 'Ajudante de pizzaiolo', convite: 'Aqui é forno a lenha de verdade. Quem aprende a abrir massa nunca passa fome.', oque: 'Abrir a massa, montar, assar, cortar e servir',
    niveis: carreira([
      ['Ajudante de pizzaiolo', 1600, ''],
      ['Pizzaiolo novato', 2000, 'Marguerita e frango com requeijão no cardápio, e cabem 2 pizzas no forno.'],
      ['Pizzaiolo', 2400, 'Pizza portuguesa no cardápio, 3 coisas na mão, e as receitas agora são de cabeça.'],
      ['Pizzaiolo de mão cheia', 2900, 'Pizza de carne de sol e 3 pizzas no forno ao mesmo tempo.'],
      ['Mestre pizzaiolo', 3500, 'Pizza de banana com canela, o maior salário e as noites mais cheias.'],
    ]),
    porFregues: 60, intervalo: [50, 42, 35, 30, 26], mao: [2, 2, 3, 3, 4], vagas: [1, 2, 2, 3, 3], anota: false,
    farda: { shirt: '#f7f7f2', stripe: '#a3271b', cap: '#a3271b' },
  },
  restaurante: {
    cargo: 'Ajudante de cozinha', convite: 'Aqui a gente faz de tudo: anota, cozinha, serve e cobra. Quem é ligeiro se dá bem.', oque: 'Anotar pedidos, cozinhar, servir e fechar a conta',
    niveis: carreira([
      ['Ajudante de cozinha', 1500, ''],
      ['Atendente de salão', 1900, 'Baião com carne de sol e refrigerante no cardápio, e cabem 2 carnes na chapa.'],
      ['Cozinheiro', 2300, 'Peixe frito no cardápio, 3 coisas na mão, e as receitas agora são de cabeça.'],
      ['Cozinheiro de mão cheia', 2800, 'Bife a cavalo no cardápio e 3 vagas na chapa.'],
      ['Chefe de cozinha', 3400, 'Prato sertanejo, o maior salário e o salão sempre cheio.'],
    ]),
    porFregues: 60, intervalo: [44, 38, 33, 28, 25], mao: [2, 2, 3, 3, 4], vagas: [1, 2, 2, 3, 3], anota: true,
    farda: { shirt: '#f7f7f2', stripe: '#b5532a', cap: '#ffffff' },
  },
  bar: {
    cargo: 'Ajudante de balcão', convite: 'Bar é conversa boa, cerveja gelada e olho no caderno do fiado.', oque: 'Tirar cerveja, assar espetinho, servir e cobrar',
    niveis: carreira([
      ['Ajudante de balcão', 1400, ''],
      ['Balconista', 1800, 'Caipirinha e queijo coalho no cardápio. Desconfiou da idade? Agora é você quem confere a identidade.'],
      ['Garçom', 2200, 'Batida de maracujá, 3 coisas na bandeja, e as receitas agora são de cabeça.'],
      ['Barman', 2700, 'Linguiça na brasa e 3 vagas na churrasqueira.'],
      ['Gerente do bar', 3300, 'Batida de coco, o maior salário e o bar lotado.'],
    ]),
    porFregues: 50, intervalo: [28, 25, 22, 20, 18], mao: [2, 2, 3, 3, 4], vagas: [1, 2, 2, 3, 3], anota: true,
    farda: { shirt: '#26303a', stripe: '#f2b705', cap: null },
  },
};
export const nivelDe = (xp: number): number => XP.reduce((n, q, i) => (xp >= q ? i + 1 : n), 1);

/** Duração do turno em minutos do jogo (240 = 8 minutos de verdade). */
export const TURNO = 240;
/** Segundos que cada espera aguenta: ser atendido, a comida e a conta. */
export const ESPERA = { chama: 55, espera: 125, conta: 50 };
/** Quantos grupos o salão recebe ao mesmo tempo em cada nível (quem começa não se afoga). */
export const CHEIO = [2, 3, 3, 4, 9];
/** Pizza demora mais, e o freguês sabe disso. */
export const CALMA: Partial<Record<CasaId, number>> = { pizzaria: 1.55 };
/** A pressa de cada nível. */
export const PRESSA = [1, 1.08, 1.16, 1.25, 1.34];

export function movimento(f: number): number {
  if (f < 0.12) return 0.8;
  if (f < 0.45) return 1;
  if (f < 0.78) return 1.6;
  return f < 0.93 ? 0.85 : 0;
}
export function estrelas(media: number, atendidos: number): number {
  if (!atendidos) return 0;
  return media >= 4.1 ? 3 : media >= 3.2 ? 2 : media >= 2 ? 1 : 0;
}
