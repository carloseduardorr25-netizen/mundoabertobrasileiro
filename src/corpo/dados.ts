/** Medidas da academia do bairro e do corpo de quem joga. Dinheiro em centavos. */
export const ACADEMIA = { servico: 155, nome: 'Academia Ferro Bruto', dono: 'Mestre Haroldo', bloco: '2,3', indice: 179 };
export const DIA = 500;
export const MES = 4000;
/** O mês da academia, em dias do jogo (o mesmo mês das contas). */
export const DIAS_DO_MES = 7;

/** Como o corpo começa: nem magro nem forte. */
export const COMECO = { musculo: 20, gordura: 25, folego: 20 };
/** Quantas séries (de qualquer aparelho) o corpo aguenta num dia. */
export const SERIES = 5;

export type Aparelho = 'supino' | 'rosca' | 'esteira' | 'bicicleta' | 'saco';
export const APARELHOS: Record<Aparelho, { nome: string; acao: string; musculo: number; folego: number; gordura: number; ensina: string }> = {
  supino: { nome: 'Supino', acao: 'Fazer supino', musculo: 4.2, folego: 0.4, gordura: -0.4, ensina: 'A marca amarela vai e volta. Aperte LEVANTAR quando ela passar no verde. São 10 levantadas: quanto mais certas, mais o peito e os braços crescem.' },
  rosca: { nome: 'Rosca com barra', acao: 'Fazer rosca', musculo: 3.8, folego: 0.4, gordura: -0.4, ensina: 'A marca amarela vai e volta. Aperte PUXAR quando ela passar no verde. São 10 puxadas: quanto mais certas, mais o braço cresce.' },
  esteira: { nome: 'Esteira', acao: 'Correr na esteira', musculo: 0, folego: 4.2, gordura: -2.6, ensina: 'Aperte ESQUERDA e DIREITA, uma de cada vez, como os passos. Deixe a marca amarela no verde, sem correr demais nem parar. Dá fôlego e gasta gordura.' },
  bicicleta: { nome: 'Bicicleta parada', acao: 'Pedalar', musculo: 0.4, folego: 3.8, gordura: -3, ensina: 'Aperte ESQUERDA e DIREITA, uma de cada vez, para pedalar. Deixe a marca amarela no verde. Dá fôlego e gasta gordura.' },
  saco: { nome: 'Saco de pancada', acao: 'Treinar no saco', musculo: 1.2, folego: 1.6, gordura: -1, ensina: 'O Mestre mostra uma sequência: os botões acendem um por um. Depois é a sua vez, na mesma ordem. Acertando as três sequências, ele ensina golpes novos de rua.' },
};

/** Os golpes que o Mestre ensina, na ordem, e quantos treinos bons cada um pede. */
export const GOLPES_NOVOS = [
  { nome: 'Joelhada', treinos: 1 },
  { nome: 'Chute no peito', treinos: 3 },
  { nome: 'Chute giratório', treinos: 6 },
] as const;
