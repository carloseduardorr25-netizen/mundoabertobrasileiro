/** Desenhos dos botões e das necessidades: traço branco numa folha de 24 × 24. */
const RISCOS = {
  mao: '<path d="M9 11.5V5.4a1.5 1.5 0 0 1 3 0v5m0-1.2a1.5 1.5 0 0 1 3 0v1.7m0-.7a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.8c-2 0-3.2-.8-4.3-2.5l-2.5-3.9a1.5 1.5 0 0 1 2.5-1.7L9 15V11"/>',
  sacola: '<path d="M5 8h14l-1 12.5H6z"/><path d="M9 11V6.5a3 3 0 0 1 6 0V11"/>',
  voar: '<path d="M2 12.5c3.2-5.5 7-5 10-.8 3-4.2 6.8-4.7 10 .8-4-1.8-7.2-1-10 3.5-2.8-4.5-6-5.3-10-3.5z"/>',
  pousar: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  mira: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/>',
  menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  pular: '<path d="M6 12.5l6-6 6 6M6 18.5l6-6 6 6"/>',
  subir: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  descer: '<path d="M12 4v15M6 13l6 6 6-6"/>',
  freio: '<circle cx="12" cy="12" r="6"/><path d="M10.5 15.2V8.8h2a1.9 1.9 0 0 1 0 3.8h-2M4.2 5.5a10 10 0 0 0 0 13M19.8 5.5a10 10 0 0 1 0 13"/>',
  porta: '<path d="M6.5 21V3.5h11V21M3.5 21h17M14 12v.8"/>',
  cadeado: '<path d="M6 11h12v9.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  sentar: '<path d="M7 3.5V21M7 13h10v8M7 9h2"/>',
  deitar: '<path d="M3 6v13M3 15.5h18V19M21 15.5V13a3 3 0 0 0-3-3h-7.5v5.5"/><circle cx="6.7" cy="12" r="1.5"/>',
  levantar: '<path d="M12 16.5V4.5M7 9.5l5-5 5 5M5 20.5h14"/>',
  falar: '<path d="M4 5h16v11h-8.5L7 20v-4H4z"/>',
  comprar: '<path d="M3 4.5h3l2.3 10.5h9.2l2-7.5H6.7"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="16.5" cy="19" r="1.3"/>',
  dinheiro: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.5-1-1.5-1.4-2.7-1.4-1.6 0-2.7.8-2.7 2 0 2.9 5.5 1.4 5.5 4.3 0 1.3-1.2 2.1-2.8 2.1-1.4 0-2.5-.5-2.9-1.5M12 6v12"/>',
  ligar: '<path d="M12 3.5V11M7.3 6.8a7.3 7.3 0 1 0 9.4 0"/>',
  luz: '<path d="M10 21h4M9 17.5h6v-2.6a6 6 0 1 0-6 0z"/>',
  fogo: '<path d="M12 3c.8 4 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.2 1-3.6 2.3-4.7.2 1.7.9 2.5 1.8 2.9C10.3 9 10.8 5.6 12 3z"/>',
  agua: '<path d="M12 3.5c4 4.6 6 7.6 6 10.3a6 6 0 0 1-12 0c0-2.7 2-5.7 6-10.3z"/>',
  beber: '<path d="M6 4h12l-1.6 16.5H7.6zM6.7 10.5h10.6"/>',
  comer: '<path d="M4.8 3.5v4.7a2.4 2.4 0 0 0 4.8 0V3.5M7.2 3.5V20.5M17.5 20.5v-17c-2.5 1.5-3.7 4.7-3.7 9h3.7"/>',
  roupa: '<path d="M8 4L3 7.5 5 11l2-1v10.5h10V10l2 1 2-3.5L16 4c-1.2 2-6.8 2-8 0z"/>',
  sair: '<path d="M10.5 4H5v16h5.5M10 12h10.5M16.5 8l4 4-4 4"/>',
  volante: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M10 12H3.5M14 12h6.5M12 14v6.5"/>',
  rodas: '<circle cx="5.7" cy="16" r="3.5"/><circle cx="18.3" cy="16" r="3.5"/><path d="M5.7 16l4-7H15l3.3 7M9.7 9l3 7M14 6h2.3"/>',
  tampa: '<path d="M3 20h18v-5H3zM6 15L18 5"/>',
  buzina: '<path d="M4 10v4h4l6.5 4.5v-13L8 10zM17.5 9.5a4 4 0 0 1 0 5M20 7a8 8 0 0 1 0 10"/>',
  jogar: '<path d="M7 7.5h10a5 5 0 0 1 1 9.9c-1.7.3-2.5-1.9-4-1.9h-4c-1.5 0-2.3 2.2-4 1.9a5 5 0 0 1 1-9.9zM8.5 10.3v3.2M6.9 11.9h3.2M15.3 11v.1M17.2 13v.1"/>',
  tv: '<path d="M4 7.5h16V19H4zM8 3.5l4 4 4-4"/>',
  lixo: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13.5h8L17 7"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.5 2"/>',
  telefone: '<path d="M5 4h4l1.5 5L8 10.5a11 11 0 0 0 5.5 5.5l1.5-2.5 5 1.5v4a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.6A1.5 1.5 0 0 1 5 4z"/>',
  olhar: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  energia: '<path d="M13 3L6 13.5h5.2L10.5 21 18 10.5h-5.3z"/>',
  banho: '<path d="M4.5 20.5V7.5a4 4 0 0 1 8 0M8.5 8.5h8M10 12.5v.1M13 12.5v.1M16 12.5v.1M10 16v.1M13 16v.1M16 16v.1M11.5 19.5v.1M14.5 19.5v.1"/>',
  calor: '<path d="M10 14V5.5a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0zM12 9v8"/>',
  rir: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 14a4.2 4.2 0 0 0 7.4 0M9 9.5v.1M15 9.5v.1"/>',
} as const;

export type Icone = keyof typeof RISCOS;

export const desenho = (nome: Icone): string =>
  `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RISCOS[nome]}</svg>`;

/** Qual desenho combina com uma ação (a primeira regra que serve ganha). */
const REGRAS: [RegExp, Icone][] = [
  [/^(Sair d[ao]|Descer d)/, 'sair'],
  [/^Pousar/, 'pousar'],
  [/^Subir ao heliponto/, 'subir'],
  [/Buzinar|campainha/, 'buzina'],
  [/^(Entrar n[ao] (carro|ambulância|caminhão|ônibus|carreta|pedalinho|barquinho|lancha|helicóptero)|Subir no jet ski)/, 'volante'],
  [/^(Subir na moto|Montar na)/, 'rodas'],
  [/porta-malas|capô do motor/, 'tampa'],
  [/\.\.\.|: falta |^Sem tempo|^Já está/, 'relogio'],
  [/^(Destrancar|Trancar)/, 'cadeado'],
  [/^Pagar/, 'dinheiro'],
  [/^(Conversar|Pedir|Bater na|Repetir)/, 'falar'],
  [/ponto|^Sair mais cedo|^Confirmar/, 'relogio'],
  [/^Vestir/, 'roupa'],
  [/^Jogar fora/, 'lixo'],
  [/^(Jogar|Entrar n|Ver os recordes)/, 'jogar'],
  [/^Ligar:/, 'telefone'],
  [/a TV|canal|Ver o filme/, 'tv'],
  [/(Acender|Apagar) a luz/, 'luz'],
  [/fogo|boca/, 'fogo'],
  [/chuveiro/, 'banho'],
  [/torneira|^Lavar|descarga/, 'agua'],
  [/^(Ligar|Desligar|Velocidade)/, 'ligar'],
  [/^(Deitar|Dormir|Cochilar)/, 'deitar'],
  [/^Sentar/, 'sentar'],
  [/^Levantar/, 'levantar'],
  [/^(Beber|Pegar uma água|Pegar bebida|Tirar café)/, 'beber'],
  [/sacola/, 'sacola'],
  [/^(Comer|Cozinhar|Fazer|Cortar|Se servir|Pôr uma fornada|Tirar a fornada|Tirar: )/, 'comer'],
  [/^(Comprar|Alugar|Escolher|Devolver)/, 'comprar'],
  [/^(Olhar|Folhear|Medir|Pesar|Subir na balança)/, 'olhar'],
  [/^(Abrir|Fechar|Tentar)/, 'porta'],
];

export const iconeDaAcao = (nome: string): Icone => REGRAS.find(([r]) => r.test(nome))?.[1] ?? 'mao';

/** O preço que uma ação mostra entre parênteses ("Pegar picolé (R$ 1,00)"), ou vazio. */
export const precoDaAcao = (nome: string): string => /\((R\$ [\d.,]+)\)/.exec(nome.replace(/\u00a0/g, ' '))?.[1] ?? '';
