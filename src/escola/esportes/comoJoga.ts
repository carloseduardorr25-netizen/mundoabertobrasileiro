import type { BotaoDoJogo } from '../../ui/Esporte';
import type { Folha } from '../aulas';
import type { Atividade } from '../horario';
import { GIZ, bolaDeGiz, escreve, risca, seta, type G } from '../lousa';

export type Esporte = Extract<Atividade, 'futebol' | 'volei' | 'basquete' | 'natacao' | 'luta'>;
export const ESPORTES: Esporte[] = ['futebol', 'volei', 'basquete', 'natacao', 'luta'];

const B = (id: string, nome: string, teclas: string[], letra: string, grande = false): BotaoDoJogo => ({ id, nome, teclas, letra, grande });
export const BOTOES: Record<Esporte, BotaoDoJogo[]> = {
  futebol: [B('b', 'Passar', ['KeyE', 'KeyK'], 'E'), B('a', 'Chutar', ['Space', 'KeyJ'], 'Espaço', true)],
  basquete: [B('b', 'Passar', ['KeyE', 'KeyK'], 'E'), B('a', 'Arremessar', ['Space', 'KeyJ'], 'Espaço', true)],
  volei: [B('b', 'Largadinha', ['KeyE', 'KeyK'], 'E'), B('a', 'Bater', ['Space', 'KeyJ'], 'Espaço', true)],
  natacao: [B('a', 'Esquerdo', ['ArrowLeft', 'KeyA'], '←', true), B('c', 'Respirar', ['Space', 'ArrowUp'], 'Espaço'), B('b', 'Direito', ['ArrowRight', 'KeyD'], '→', true)],
  luta: [B('b', 'Defender', ['KeyE', 'KeyK'], 'E'), B('c', 'Pular', ['KeyR', 'KeyL'], 'R'), B('d', 'Abaixar', ['KeyQ', 'KeyI'], 'Q'), B('a', 'Golpe', ['Space', 'KeyJ'], 'Espaço', true)],
};

// ---- os desenhos
const roda = (g: G, x: number, y: number, r: number, cor: string, cheia = false) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.strokeStyle = g.fillStyle = cor;
  g.lineWidth = 4;
  if (cheia) g.fill();
  else g.stroke();
};
const quadra = (g: G) => {
  risca(g, [[60, 30], [500, 30], [500, 200], [60, 200], [60, 30]], GIZ.branco, 3);
  risca(g, [[280, 30], [280, 200]], GIZ.branco, 3);
};
const botao = (g: G, x: number, y: number, t: string, cor = GIZ.amarelo) => {
  g.font = '700 24px "Barlow Condensed", Arial';
  const w = g.measureText(t).width + 30;
  g.beginPath();
  g.roundRect(x - w / 2, y - 21, w, 42, 12);
  g.fillStyle = cor;
  g.fill();
  escreve(g, t, x, y + 1, 24, '#1d2f29');
};
const regua = (g: G, x: number, y: number, w: number, faixas: [number, number][], f: number) => {
  g.fillStyle = 'rgba(255,255,255,.2)';
  g.fillRect(x, y, w, 24);
  g.fillStyle = '#4fc070';
  for (const [a, b] of faixas) g.fillRect(x + a * w, y, (b - a) * w, 24);
  g.fillStyle = GIZ.amarelo;
  g.fillRect(x + f * w - 4, y - 8, 8, 40);
};

/** A explicação de cada esporte, antes de jogar: o objetivo, os botões e o truque. */
export function folhasDe(a: Esporte, touch: boolean): Folha[] {
  const anda = touch ? 'Arraste o dedo no lado esquerdo da tela para correr.' : 'Corra com W A S D ou as setas.';
  const n = (id: string) => {
    const b = BOTOES[a].find((q) => q.id === id)!;
    return touch ? `"${b.nome}"` : `${b.letra} (${b.nome})`;
  };
  if (a === 'futebol') return [
    { texto: `Você e a Lívia na linha, mais o goleiro, contra três. O gol deles é o da DIREITA. ${anda} Quem está com você tem o anel amarelo no pé.`, pinta: (g) => (quadra(g), risca(g, [[500, 85], [522, 85], [522, 145], [500, 145]], GIZ.amarelo, 5), risca(g, [[60, 85], [38, 85], [38, 145], [60, 145]], GIZ.rosa, 5), bolaDeGiz(g, 180, 118, 1), roda(g, 180, 142, 20, GIZ.amarelo), seta(g, 220, 115, 470, 115, GIZ.verde)) },
    { texto: `Segure ${n('a')} e solte: quanto mais tempo, mais forte. Pare no verde! No talo a bola sobe e sai torta. Aponte para cima ou para baixo e ela vai no canto.`, pinta: (g) => (escreve(g, 'força do chute', 280, 44, 26, GIZ.azul), regua(g, 100, 80, 360, [[0.45, 0.85]], 0.66), escreve(g, 'fraco', 120, 135, 22), escreve(g, 'no ponto', 334, 135, 22, GIZ.verde), escreve(g, 'torto', 440, 135, 22, GIZ.rosa), botao(g, 280, 188, 'Chutar')) },
    { texto: `Marcado? Use ${n('b')} e a bola vai para a Lívia. Sem a bola, chegue perto e aperte o mesmo botão do chute para TOMAR. Ganha quem fizer 3 gols ou estiver na frente no fim.`, pinta: (g) => (bolaDeGiz(g, 120, 110, 1), bolaDeGiz(g, 400, 80, 1), bolaDeGiz(g, 200, 120, 1), seta(g, 140, 96, 370, 74, GIZ.verde), escreve(g, 'marcador', 200, 170, 20, GIZ.rosa), escreve(g, 'Lívia livre', 420, 130, 22, GIZ.amarelo), botao(g, 420, 190, 'Passar'), botao(g, 270, 190, 'Tomar', GIZ.azul)) },
  ];
  if (a === 'basquete') return [
    { texto: `Dois contra dois na mesma cesta, até 11 pontos. ${anda} Um time ataca, o outro defende, e depois troca.`, pinta: (g) => (risca(g, [[60, 30], [500, 30], [500, 200], [60, 200]], GIZ.branco, 3), risca(g, [[470, 90], [470, 140]], GIZ.amarelo, 6), roda(g, 452, 115, 12, GIZ.rosa), g.beginPath(), g.arc(452, 115, 130, Math.PI * 0.68, Math.PI * 1.32), (g.strokeStyle = GIZ.branco), g.stroke(), escreve(g, 'vale 3', 200, 115, 28, GIZ.amarelo), escreve(g, 'vale 2', 380, 115, 28, GIZ.verde)) },
    { texto: `ATAQUE: segure ${n('a')} e solte quando o ponto estiver no VERDE. De perto e sem ninguém em cima, o verde fica maior.`, pinta: (g) => (regua(g, 60, 60, 200, [[0.45, 0.78]], 0.6), escreve(g, 'perto e livre', 160, 118, 24, GIZ.verde), regua(g, 310, 60, 200, [[0.68, 0.79]], 0.5), escreve(g, 'longe ou marcado', 410, 118, 24, GIZ.rosa), botao(g, 210, 180, 'Arremessar'), botao(g, 370, 180, 'Passar', GIZ.azul)) },
    { texto: `DEFESA: fique entre ele e a cesta. Quando ele parar e levantar a bola, aperte ${n('a')} para pular e dar o TOCO. Com ${n('b')} você tenta roubar.`, pinta: (g) => (bolaDeGiz(g, 180, 120, 1, 1.3), roda(g, 190, 62, 11, GIZ.rosa, true), bolaDeGiz(g, 300, 90, 1, 1.3), seta(g, 340, 150, 340, 70, GIZ.amarelo), escreve(g, 'pule agora!', 430, 100, 28, GIZ.amarelo), botao(g, 200, 200, 'Pular'), botao(g, 330, 200, 'Roubar', GIZ.azul)) },
  ];
  if (a === 'volei') return [
    { texto: 'Três contra três, até 5 pontos. A bola não pode cair do nosso lado! São três toques: RECEBE, LEVANTA e CORTA.', pinta: (g) => (risca(g, [[330, 60], [330, 200]], GIZ.branco, 6), risca(g, [[330, 60], [330, 110]], GIZ.azul, 14), bolaDeGiz(g, 100, 165, 1), bolaDeGiz(g, 200, 165, 1), bolaDeGiz(g, 290, 165, 1), escreve(g, '1 recebe', 100, 216, 20, GIZ.amarelo), escreve(g, '2 levanta', 192, 216, 20, GIZ.amarelo), escreve(g, '3 corta', 282, 216, 20, GIZ.amarelo), seta(g, 110, 120, 185, 80, GIZ.verde), seta(g, 210, 80, 280, 80, GIZ.verde), seta(g, 305, 90, 470, 170, GIZ.rosa), bolaDeGiz(g, 480, 165, 1)) },
    { texto: `Onde a bola vai cair aparece um CÍRCULO. ${anda} Entre nele e aperte ${n('a')} quando o anel de fora encostar no de dentro.`, pinta: (g) => { [[120, 58], [280, 42], [440, 27]].forEach(([x, r], i) => (roda(g, x, 100, 24, GIZ.branco), roda(g, x, 100, r, '#ff9a3a'), escreve(g, ['espere...', 'quase...', 'AGORA!'][i], x, 185, 28, i === 2 ? GIZ.amarelo : GIZ.azul))); } },
    { texto: `Na hora de CORTAR, aponte para cima ou para baixo e a bola vai para o lado que eles não estão. Se todo mundo correr para trás, ${n('b')} cai logo depois da rede.`, pinta: (g) => (quadra(g), roda(g, 250, 115, 14, GIZ.amarelo, true), seta(g, 266, 108, 460, 50, GIZ.verde), seta(g, 266, 122, 460, 180, GIZ.verde), seta(g, 262, 130, 320, 165, GIZ.rosa), bolaDeGiz(g, 420, 118, 1), escreve(g, 'largadinha', 340, 184, 22, GIZ.rosa)) },
  ];
  if (a === 'natacao') return [
    { texto: 'Quatro voltas na piscina de 18 metros, contra a turma. Quem chega primeiro leva as três estrelas. Só mergulhe depois do VAI!', pinta: (g) => { for (let i = 0; i < 4; i++) (risca(g, [[60, 40 + i * 50], [500, 40 + i * 50]], GIZ.azul, 3)); seta(g, 80, 66, 480, 66, GIZ.verde); seta(g, 480, 114, 80, 114, GIZ.verde); escreve(g, 'vai e volta, duas vezes', 280, 165, 28, GIZ.amarelo); } },
    { texto: `O ponto passeia na régua: quando chega no verde da ESQUERDA, ${n('a')}. No verde da DIREITA, ${n('b')}. No ritmo você acelera; fora dele, perde força.`, pinta: (g) => (regua(g, 100, 70, 360, [[0, 0.22], [0.78, 1]], 0.1), botao(g, 140, 150, 'Esquerdo'), botao(g, 420, 150, 'Direito'), escreve(g, 'um, dois, um, dois...', 280, 205, 26, GIZ.azul)) },
    { texto: `Olhe o FÔLEGO: antes de acabar, ${n('c')}. Perto da parede esse botão vira VIRAR: aperte na hora e você sai empurrando.`, pinta: (g) => (escreve(g, 'fôlego', 120, 52, 26, GIZ.azul), (g.fillStyle = 'rgba(255,255,255,.2)'), g.fillRect(180, 40, 260, 24), (g.fillStyle = '#ff6a4a'), g.fillRect(180, 40, 60, 24), botao(g, 310, 105, 'Respirar'), risca(g, [[500, 130], [500, 215]], GIZ.branco, 8), seta(g, 380, 160, 484, 160, GIZ.verde), seta(g, 484, 195, 340, 195, GIZ.amarelo), escreve(g, 'virada!', 290, 195, 28, GIZ.amarelo)) },
  ];
  return [
    { texto: 'Aqui é treino, com respeito: toque leve, sem machucar. Vence quem marcar 5 pontos. O segredo é olhar o que o outro PREPARA antes de bater.', pinta: (g) => (bolaDeGiz(g, 200, 130, 1, 1.9), bolaDeGiz(g, 360, 130, 1, 1.9), escreve(g, 'você', 200, 208, 24, GIZ.amarelo), escreve(g, 'rival', 360, 208, 24, GIZ.rosa)) },
    { texto: `Cada golpe tem uma resposta: SOCO você defende (${n('b')}), RASTEIRA você pula (${n('c')}) e CHUTE ALTO você abaixa (${n('d')}).`, pinta: (g) => { ([['SOCO', 'Defender', '#5fb4ff'], ['RASTEIRA', 'Pular', '#9af0a0'], ['CHUTE ALTO', 'Abaixar', '#ff9a5a']] as const).forEach(([t, b, c], i) => (escreve(g, t, 160, 45 + i * 66, 34, c), seta(g, 250, 45 + i * 66, 330, 45 + i * 66, GIZ.branco), botao(g, 420, 45 + i * 66, b, c))); } },
    { texto: `Defendeu certo? Ele fica ABERTO e aparece "AGORA!": aperte ${n('a')} e o ponto é seu. Bater à toa quase nunca entra e gasta fôlego.`, pinta: (g) => (escreve(g, 'defendeu', 110, 100, 28, GIZ.azul), seta(g, 170, 100, 220, 100, GIZ.branco), escreve(g, 'AGORA!', 300, 100, 48, GIZ.amarelo), seta(g, 370, 100, 410, 100, GIZ.branco), botao(g, 465, 100, 'Golpe'), escreve(g, 'O anel no chão muda de cor junto com o golpe', 280, 185, 24, GIZ.verde)) },
  ];
}
