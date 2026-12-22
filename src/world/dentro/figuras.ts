import { sorteio, type G } from './texturas';

/** Folhas de figuras de 4 × 4 quadros (128 pontos cada): telas, painéis de máquinas, comida, panos e quadros de parede. */
export const TELA = {
  nave: 0, luta: 1, corrida: 2, blocos: 3, mesa: 4, tiro: 5, papo: 6, site: 7,
  futebol: 8, novela: 9, visor: 10, apagada: 11, juke: 12, relogio: 13, micro: 14, forno: 15,
} as const;
export const PAINEL = {
  luta: 0, nave: 1, corrida: 2, blocos: 3, lateral: 4, comando: 5, juke: 6, picole: 7,
  teclado: 8, gabinete: 9, geladeira: 10, dardo: 11, fogao: 12, grade: 13, caixaDeSom: 14, moeda: 15,
} as const;
export const COMIDA = {
  arroz: 0, feijao: 1, baiao: 2, macarrao: 3, salada: 4, vinagrete: 5, carne: 6, frango: 7,
  farofa: 8, peixe: 9, pao: 10, boloChoc: 11, boloMilho: 12, pudim: 13, paoDoce: 14, frita: 15,
} as const;
export const PANO = {
  chita: 0, xadrez: 1, croche: 2, retalho: 3, listra: 4, banho: 5, cortina: 6, lencol: 7,
  colcha: 8, estofado: 9, tapete: 10, jeans: 11, camisa: 12, azul: 13, frutas: 14, esteira: 15,
} as const;
export const QUADRO = {
  calendario: 0, verdao: 1, forro: 2, espelho: 3, jangada: 4, familia: 5, santo: 6, precos: 7,
  cortes: 8, saude: 9, lancamento: 10, fumar: 11, relogio: 12, cardapio: 13, jogo: 14, alvara: 15,
} as const;

const W = 128;

/** Desenha cada quadro no seu lugar, com a origem no canto dele. */
function folha(g: G, quadros: ((g: G) => void)[]): void {
  quadros.forEach((f, i) => {
    g.save();
    g.beginPath();
    g.rect((i % 4) * W, Math.floor(i / 4) * W, W, W);
    g.clip();
    g.translate((i % 4) * W, Math.floor(i / 4) * W);
    f(g);
    g.restore();
  });
}

const ret = (g: G, cor: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = cor;
  g.fillRect(x, y, w, h);
};
const bola = (g: G, cor: string, x: number, y: number, rx: number, ry = rx, giro = 0) => {
  g.fillStyle = cor;
  g.beginPath();
  g.ellipse(x, y, rx, ry, giro, 0, 7);
  g.fill();
};
const diz = (g: G, t: string, x: number, y: number, tam: number, cor: string, larg = 120, fonte = '900', sombra = '') => {
  g.font = `${fonte} ${tam}px "Arial Black", Impact, Arial, sans-serif`;
  if (sombra) {
    g.fillStyle = sombra;
    g.fillText(t, x + 1.5, y + 1.8, larg);
  }
  g.fillStyle = cor;
  g.fillText(t, x, y, larg);
};
const desce = (g: G, a: string, b: string, y0 = 0, y1 = W) => {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  g.fillStyle = gr;
  g.fillRect(0, y0, W, y1 - y0);
};
/** Riscos do tubo de imagem e o canto escuro. */
const tubo = (g: G) => {
  g.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < W; y += 3) g.fillRect(0, y, W, 1);
  const gr = g.createRadialGradient(64, 60, 40, 64, 64, 92);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,0.65)');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, W);
};

export function pintaTelas(g: G): void {
  const janela = (titulo: string, f: () => void) => {
    desce(g, '#3a78c8', '#8fbbe8');
    bola(g, '#5a9a3a', 30, 140, 70, 34);
    bola(g, '#6faa48', 100, 146, 70, 36);
    ret(g, '#1f55c4', 0, 118, W, 10);
    ret(g, '#3f9a3a', 0, 118, 24, 10);
    ret(g, '#d6d2c6', 12, 8, 106, 102);
    ret(g, '#1d57c8', 12, 8, 106, 9);
    ret(g, '#d8402c', 108, 9, 8, 7);
    diz(g, titulo, 54, 13, 7, '#ffffff', 80, 'bold');
    f();
  };
  folha(g, [
    () => {
      ret(g, '#05060f', 0, 0, W, W);
      const r = sorteio(5);
      for (let i = 0; i < 90; i++) ret(g, ['#fff', '#8fb4ff', '#ffd98a'][i % 3], r() * W, r() * W, 1.4, 1.4);
      for (let i = 0; i < 12; i++) {
        const [x, y] = [18 + (i % 4) * 28, 24 + Math.floor(i / 4) * 17];
        ret(g, ['#ff4f5e', '#5effa0', '#ffd23f'][Math.floor(i / 4)], x, y, 14, 8);
        ret(g, '#05060f', x + 3, y + 2, 2, 3);
        ret(g, '#05060f', x + 9, y + 2, 2, 3);
        ret(g, '#fff', x - 2, y + 7, 3, 4);
        ret(g, '#fff', x + 13, y + 7, 3, 4);
      }
      ret(g, '#5ad2ff', 58, 104, 14, 8);
      ret(g, '#5ad2ff', 63, 98, 4, 8);
      ret(g, '#fff45a', 64, 78, 2, 16);
      diz(g, '1UP 012400', 40, 8, 9, '#ffffff');
      tubo(g);
    },
    () => {
      desce(g, '#f08a3a', '#6a2a5a', 0, 88);
      bola(g, '#ffe27a', 96, 34, 13);
      ret(g, '#4a2a3a', 0, 62, W, 26);
      ret(g, '#a8743a', 0, 86, W, 42);
      const luta = (x: number, s: number, c: string, pele: string) => {
        bola(g, pele, x, 48, 7);
        ret(g, '#1a1a1a', x - 7, 40, 14, 4);
        ret(g, c, x - 9, 55, 18, 24);
        ret(g, pele, x + s * 7, 57, s * 20, 6);
        ret(g, c, x - 9, 78, 7, 24);
        ret(g, c, x + 3, 78, 7, 24);
        ret(g, '#3a2314', x - 10, 101, 9, 5);
        ret(g, '#3a2314', x + 2, 101, 9, 5);
      };
      luta(42, 1, '#f4f2ea', '#c98a5a');
      luta(88, -1, '#c8281f', '#8a5434');
      ret(g, '#111', 6, 8, 50, 8);
      ret(g, '#111', 72, 8, 50, 8);
      ret(g, '#ffd23f', 7, 9, 38, 6);
      ret(g, '#ffd23f', 92, 9, 29, 6);
      diz(g, '67', 64, 13, 11, '#ffffff');
      tubo(g);
    },
    () => {
      desce(g, '#5ab4f0', '#d6ecf6', 0, 56);
      ret(g, '#c98f4a', 0, 56, W, 72);
      bola(g, '#7a9a4a', 24, 58, 30, 12);
      bola(g, '#8aa854', 104, 58, 34, 14);
      g.fillStyle = '#4a4a4e';
      g.beginPath();
      g.moveTo(58, 56);
      g.lineTo(70, 56);
      g.lineTo(140, 128);
      g.lineTo(-12, 128);
      g.fill();
      for (let i = 0; i < 6; i++) ret(g, '#f6f2e0', 64 - i * 0.7, 60 + i * i * 2.2, 1 + i * 1.3, 3 + i * 1.6);
      ret(g, '#d8281f', 44, 96, 40, 17);
      ret(g, '#2a1a1a', 50, 88, 28, 10);
      ret(g, '#ffe27a', 46, 101, 8, 4);
      ret(g, '#ffe27a', 74, 101, 8, 4);
      ret(g, '#111', 44, 112, 9, 7);
      ret(g, '#111', 75, 112, 9, 7);
      diz(g, '186 KM/H', 96, 12, 11, '#ffffff', 60, '900', '#000');
      tubo(g);
    },
    () => {
      ret(g, '#0b1030', 0, 0, W, W);
      ret(g, '#1a2050', 34, 6, 60, 118);
      const r = sorteio(9);
      const c = ['#ff4f5e', '#ffd23f', '#5effa0', '#5ad2ff', '#c07aff', '#ff9a3f'];
      for (let y = 0; y < 10; y++) for (let x = 0; x < 6; x++) {
        if (y < 3 ? !(x === 2 || (x === 3 && y === 2)) : r() < 0.12 + (6 - y) * 0.1) continue;
        ret(g, c[Math.floor(r() * 6)], 35 + x * 9.8, 25 + y * 9.8, 8.8, 8.8);
        ret(g, 'rgba(255,255,255,0.4)', 35 + x * 9.8, 25 + y * 9.8, 8.8, 2);
      }
      diz(g, 'LINHAS', 17, 30, 8, '#fff', 30);
      diz(g, '148', 17, 42, 12, '#ffd23f', 30);
      tubo(g);
    },
    () => janela('Meu Computador', () => {
      ret(g, '#ffffff', 14, 26, 102, 82);
      for (let i = 0; i < 6; i++) {
        ret(g, ['#f0c23a', '#5a9ad8', '#8ab84a'][i % 3], 24 + (i % 3) * 32, 34 + Math.floor(i / 3) * 34, 16, 13);
        ret(g, '#9a9a9a', 22 + (i % 3) * 32, 52 + Math.floor(i / 3) * 34, 20, 2);
      }
    }),
    () => {
      desce(g, '#b89a6a', '#d8c49a', 0, 60);
      ret(g, '#9a7c50', 0, 60, W, 68);
      ret(g, '#a88a5a', 0, 18, 34, 60);
      ret(g, '#8a6c44', 92, 8, 36, 74);
      ret(g, '#3a2c1c', 98, 30, 18, 50);
      ret(g, '#6b7a4a', 60, 46, 8, 20);
      bola(g, '#c89a72', 64, 42, 4);
      g.fillStyle = '#23262b';
      g.beginPath();
      g.moveTo(76, 128);
      g.lineTo(70, 92);
      g.lineTo(78, 88);
      g.lineTo(106, 128);
      g.fill();
      ret(g, '#4a5058', 70, 86, 6, 12);
      ret(g, '#38ff5a', 63, 50, 2, 8);
      ret(g, '#38ff5a', 63, 64, 2, 8);
      ret(g, '#38ff5a', 53, 60, 8, 2);
      ret(g, '#38ff5a', 67, 60, 8, 2);
      diz(g, '+ 100', 20, 120, 10, '#ffc83a', 40);
      diz(g, '30 | 90', 106, 120, 10, '#ffc83a', 40);
    },
    () => janela('Bate-papo - Sala Fortaleza', () => {
      ret(g, '#fffdf2', 14, 20, 74, 72);
      ret(g, '#ffffff', 90, 20, 26, 72);
      const r = sorteio(4);
      for (let i = 0; i < 9; i++) {
        ret(g, ['#c8281f', '#1f5fb4', '#2f8a3a'][i % 3], 17, 24 + i * 7.4, 13, 3);
        ret(g, '#6a6a6a', 32, 24 + i * 7.4, 16 + r() * 36, 3);
        ret(g, '#8a8a8a', 93, 24 + i * 7.4, 10 + r() * 10, 3);
      }
      ret(g, '#ffffff', 14, 96, 84, 11);
      ret(g, '#3f9a3a', 101, 96, 15, 11);
    }),
    () => janela('Rede dos Amigos', () => {
      ret(g, '#eef4fb', 14, 20, 102, 88);
      ret(g, '#c0508a', 14, 20, 102, 12);
      diz(g, 'rede dos amigos', 50, 26, 8, '#ffffff', 80, 'bold');
      ret(g, '#d8a07a', 18, 36, 26, 28);
      ret(g, '#3a2414', 18, 36, 26, 9);
      for (let i = 0; i < 6; i++) ret(g, ['#e8b48c', '#8a5a3b', '#c98a5a'][i % 3], 78 + (i % 3) * 13, 36 + Math.floor(i / 3) * 14, 10, 11);
      for (let i = 0; i < 6; i++) ret(g, '#8fa6c4', 18, 70 + i * 6, 40 + ((i * 17) % 40), 2.6);
    }),
    () => {
      desce(g, '#2f8f3f', '#3aa04a');
      for (let i = 0; i < 8; i += 2) ret(g, 'rgba(255,255,255,0.06)', i * 16, 0, 16, W);
      g.strokeStyle = '#eaf6e4';
      g.lineWidth = 2;
      g.strokeRect(6, 20, 116, 98);
      g.beginPath();
      g.moveTo(64, 20);
      g.lineTo(64, 118);
      g.stroke();
      g.beginPath();
      g.arc(64, 69, 16, 0, 7);
      g.stroke();
      const r = sorteio(12);
      for (let i = 0; i < 14; i++) {
        const [x, y] = [14 + r() * 98, 28 + r() * 80];
        ret(g, i % 2 ? '#ffffff' : '#0f5a24', x, y, 5, 8);
        ret(g, '#6a4028', x + 1, y - 3, 3, 3);
      }
      ret(g, '#101418', 0, 0, W, 13);
      diz(g, "VER 1 x 0 TUB  37'", 64, 7, 9, '#ffd21f');
      tubo(g);
    },
    () => {
      desce(g, '#7a5444', '#4a3028');
      ret(g, '#c9b08a', 76, 14, 40, 34);
      for (const [x, c, p, h] of [[42, '#b03a5a', '#d8a37c', '#2b1a10'], [92, '#2f4f7a', '#b07a52', '#1a120c']] as const) {
        bola(g, h, x, 52, 18, 20);
        bola(g, p, x, 58, 13, 16);
        ret(g, c, x - 24, 80, 48, 48);
      }
      ret(g, 'rgba(0,0,0,0.6)', 0, 106, W, 22);
      diz(g, 'Eu posso explicar...', 64, 117, 9, '#ffffff', 116, 'bold');
      tubo(g);
    },
    () => {
      ret(g, '#1c2420', 0, 0, W, W);
      ret(g, '#0d2a18', 6, 34, 116, 60);
      g.font = 'bold 44px "Courier New", monospace';
      g.fillStyle = '#5affa0';
      g.fillText('0,00', 66, 66, 108);
    },
    () => {
      const gr = g.createLinearGradient(0, 0, W, W);
      gr.addColorStop(0, '#59636a');
      gr.addColorStop(0.35, '#23292d');
      gr.addColorStop(0.5, '#3a4449');
      gr.addColorStop(1, '#101416');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, W);
    },
    () => {
      desce(g, '#2a0f3a', '#7a1f5a');
      for (let i = 0; i < 8; i++) {
        ret(g, i === 3 ? '#ffe27a' : '#e8dcf2', 10, 22 + i * 12, 70 - ((i * 13) % 26), 6);
        ret(g, '#ff7ab0', 100, 22 + i * 12, 16, 6);
      }
      diz(g, 'FORRÓ 2004', 64, 11, 11, '#ffe27a');
    },
    () => {
      ret(g, '#b3261e', 0, 0, W, W);
      bola(g, '#7a1a14', 64, 64, 63);
      bola(g, '#f7f4ea', 64, 64, 55);
      for (let i = 1; i <= 12; i++) {
        const a = (i / 12) * 6.283 - 1.571;
        g.font = 'bold 15px Arial';
        g.fillStyle = '#1a1a1a';
        g.fillText(String(i), 64 + Math.cos(a) * 43, 65 + Math.sin(a) * 43);
      }
      diz(g, 'QUARTZO', 64, 84, 7, '#7a1a14');
    },
    () => {
      ret(g, '#dcdad2', 0, 0, W, W);
      ret(g, '#22262a', 6, 14, 84, 100);
      const gr = g.createLinearGradient(6, 14, 90, 114);
      gr.addColorStop(0, 'rgba(255,255,255,0.28)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(6, 14, 84, 100);
      ret(g, '#0d2a18', 95, 18, 28, 14);
      diz(g, '12:30', 109, 26, 9, '#5affa0', 26);
      for (let i = 0; i < 12; i++) ret(g, '#a9a69c', 95 + (i % 3) * 10, 40 + Math.floor(i / 3) * 12, 8, 9);
      ret(g, '#c2bfb4', 95, 96, 28, 16);
    },
    () => {
      ret(g, '#8d9296', 0, 0, W, W);
      ret(g, '#1c1612', 10, 18, 108, 92);
      const gr = g.createRadialGradient(64, 84, 6, 64, 78, 62);
      gr.addColorStop(0, '#ff9a3a');
      gr.addColorStop(0.5, '#a03c10');
      gr.addColorStop(1, '#1c1612');
      g.fillStyle = gr;
      g.fillRect(14, 22, 100, 84);
      for (let y = 0; y < 3; y++) {
        ret(g, '#5a5450', 14, 44 + y * 24, 100, 2);
        for (let x = 0; x < 6; x++) bola(g, '#d99a4a', 24 + x * 16, 40 + y * 24, 7, 4.4);
      }
    },
  ]);
}

export function pintaPaineis(g: G): void {
  const marquise = (t: string, a: string, b: string, c: string) => () => {
    const gr = g.createLinearGradient(0, 0, W, W);
    gr.addColorStop(0, a);
    gr.addColorStop(1, b);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, W);
    g.fillStyle = c;
    g.globalAlpha = 0.25;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(64, 64);
      g.arc(64, 64, 100, i * 0.7, i * 0.7 + 0.3);
      g.fill();
    }
    g.globalAlpha = 1;
    const [p, q] = t.split(' ');
    diz(g, p, 64, q ? 44 : 64, 34, c, 118, '900', '#000');
    if (q) diz(g, q, 64, 88, 34, '#ffffff', 118, '900', '#000');
  };
  folha(g, [
    marquise('PUNHO TURBO', '#c8281f', '#5a0f3a', '#ffd23f'),
    marquise('GALÁXIA 2000', '#10194a', '#3a1f8a', '#5ad2ff'),
    marquise('RALI SERTÃO', '#e8842a', '#7a2a12', '#fff27a'),
    marquise('CAI-BLOCO', '#12803a', '#0b2f5a', '#ffd23f'),
    () => {
      desce(g, '#1b2140', '#0c0f20');
      const raio = (cor: string, dx: number) => {
        g.fillStyle = cor;
        g.beginPath();
        for (const [x, y] of [[70, 0], [30, 66], [58, 66], [36, 128], [100, 48], [70, 48], [96, 0]]) g.lineTo(x + dx, y);
        g.fill();
      };
      raio('#c8281f', 8);
      raio('#ffd23f', 0);
    },
    () => {
      ret(g, '#1a1c22', 0, 0, W, W);
      ret(g, '#2a2f3c', 4, 4, 120, 120);
      for (const x of [22, 86]) {
        bola(g, '#0c0d10', x, 66, 13);
        bola(g, '#c8281f', x, 62, 8);
        bola(g, 'rgba(255,255,255,0.5)', x - 2.5, 59, 2.4);
        for (let i = 0; i < 4; i++) {
          const [bx, by] = [x + 20 + (i % 2) * 13, 54 + Math.floor(i / 2) * 18];
          bola(g, '#0c0d10', bx, by, 6.6);
          bola(g, ['#ffd23f', '#3a8ae8', '#2fb45a', '#e8447a'][i], bx, by, 5);
        }
      }
      diz(g, 'JOGADOR 1        JOGADOR 2', 64, 100, 8, '#c8ccd8', 116, 'bold');
    },
    () => {
      desce(g, '#5a1f12', '#2a0d08');
      g.strokeStyle = '#ffb43a';
      g.lineWidth = 7;
      g.strokeRect(9, 9, 110, 122);
      g.strokeStyle = '#ff5a8a';
      g.lineWidth = 3;
      g.strokeRect(16, 16, 96, 112);
      ret(g, '#2a0f3a', 24, 24, 80, 40);
      for (let i = 0; i < 6; i++) ret(g, '#e8dcf2', 29, 28 + i * 6, 40 - ((i * 11) % 18), 3);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) ret(g, '#f7f2dc', 25 + i * 10, 70 + j * 9, 8, 6);
      ret(g, '#1a1210', 24, 92, 80, 36);
      for (let i = 0; i < 9; i++) ret(g, '#c9a04a', 28 + i * 8.6, 94, 2, 32);
    },
    () => {
      desce(g, '#2f7ac8', '#174f9a');
      diz(g, 'PICOLÉ', 64, 34, 27, '#ffffff', 112, '900', '#0d2f5a');
      diz(g, 'SERTÃO GELADO', 64, 56, 12, '#ffe27a', 112);
      for (const [x, c] of [[26, '#f2a62a'], [52, '#e8447a'], [78, '#7a4a2a'], [104, '#5ac86a']] as const) {
        ret(g, '#e8d2a0', x - 2, 104, 4, 18);
        g.fillStyle = c;
        g.beginPath();
        g.roundRect(x - 9, 70, 18, 36, 8);
        g.fill();
        ret(g, 'rgba(255,255,255,0.35)', x - 6, 76, 3, 24);
      }
    },
    () => {
      ret(g, '#cfccc0', 0, 0, W, W);
      for (let y = 0; y < 5; y++) for (let x = 0; x < 14; x++) {
        if (y === 4 && x > 2 && x < 9) continue;
        ret(g, '#8f8c82', 5 + x * 8.5, 14 + y * 21, 7.6, 18.5);
        ret(g, '#f1efe6', 5 + x * 8.5, 13 + y * 21, 7, 16);
      }
      ret(g, '#8f8c82', 30.5, 98, 50, 18.5);
      ret(g, '#f1efe6', 30.5, 97, 49.4, 16);
    },
    () => {
      ret(g, '#d6d2c4', 0, 0, W, W);
      ret(g, '#b9b5a6', 0, 0, 5, W);
      for (const y of [10, 32]) {
        ret(g, '#a9a596', 16, y, 96, 17);
        ret(g, '#e2dfd2', 17, y + 1, 94, 14);
        ret(g, '#5a5a5a', 98, y + 11, 8, 3);
      }
      ret(g, '#8a8778', 30, 56, 68, 7);
      bola(g, '#8a8778', 64, 82, 7);
      bola(g, '#f2efe4', 64, 82, 5);
      ret(g, '#3aff5a', 84, 80, 4, 4);
      for (let i = 0; i < 6; i++) ret(g, '#8a8778', 24, 100 + i * 4, 80, 1.6);
    },
    () => {
      desce(g, '#c8281f', '#8a1410');
      diz(g, 'GELADINHO', 64, 44, 21, '#ffffff', 116, '900', '#5a0a08');
      for (let i = 0; i < 6; i++) {
        g.save();
        g.translate(16 + i * 19, 88);
        g.strokeStyle = '#dff2ff';
        g.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          g.rotate(1.047);
          g.beginPath();
          g.moveTo(-8, 0);
          g.lineTo(8, 0);
          g.stroke();
        }
        g.restore();
      }
    },
    () => {
      ret(g, '#6a4a2e', 0, 0, W, W);
      bola(g, '#16161a', 64, 64, 61);
      for (let k = 0; k < 20; k++) {
        for (const [r0, r1, a, b] of [[20, 48, '#f0e6c8', '#1d1d20'], [48, 52, '#c8281f', '#1f7a3a'], [31, 35, '#c8281f', '#1f7a3a']] as const) {
          g.fillStyle = k % 2 ? a : b;
          g.beginPath();
          g.arc(64, 64, r1, (k / 20) * 6.283, ((k + 1) / 20) * 6.283);
          g.arc(64, 64, r0, ((k + 1) / 20) * 6.283, (k / 20) * 6.283, true);
          g.fill();
        }
        if (k === 0) continue;
      }
      for (let k = 0; k < 20; k++) {
        g.fillStyle = k % 2 ? '#f0e6c8' : '#1d1d20';
        g.beginPath();
        g.moveTo(64, 64);
        g.arc(64, 64, 31, (k / 20) * 6.283, ((k + 1) / 20) * 6.283);
        g.fill();
      }
      bola(g, '#1f7a3a', 64, 64, 6);
      bola(g, '#c8281f', 64, 64, 3);
    },
    () => {
      ret(g, '#f1efe8', 0, 0, W, W);
      ret(g, '#d5d2c8', 0, 0, W, 22);
      for (let i = 0; i < 5; i++) {
        bola(g, '#2a2a2c', 18 + i * 23, 11, 7);
        ret(g, '#d8d8d8', 17 + i * 23, 5, 2, 6);
      }
      ret(g, '#b9bcbe', 12, 30, 104, 6);
      ret(g, '#1c1d20', 12, 42, 104, 70);
      const gr = g.createLinearGradient(12, 42, 116, 112);
      gr.addColorStop(0, 'rgba(255,255,255,0.3)');
      gr.addColorStop(0.4, 'rgba(255,255,255,0.02)');
      gr.addColorStop(0.6, 'rgba(255,255,255,0.12)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(12, 42, 104, 70);
      ret(g, '#8a7a5a', 0, 122, W, 6);
    },
    () => {
      ret(g, '#e8e5da', 0, 0, W, W);
      for (let i = 0; i < 16; i++) {
        ret(g, '#6a6862', 6, 6 + i * 7.6, 116, 3.4);
        ret(g, '#ffffff', 6, 9.6 + i * 7.6, 116, 1.4);
      }
    },
    () => {
      ret(g, '#1c1c1f', 0, 0, W, W);
      bola(g, '#0a0a0c', 64, 76, 46);
      bola(g, '#2c2c31', 64, 76, 42);
      bola(g, '#17171a', 64, 76, 30);
      bola(g, '#3a3a40', 64, 76, 13);
      bola(g, '#0a0a0c', 64, 16, 13);
      bola(g, '#b9bcc2', 64, 16, 6);
      g.strokeStyle = 'rgba(255,255,255,0.12)';
      g.strokeRect(2, 2, 124, 124);
    },
    () => {
      ret(g, '#20232b', 0, 0, W, W);
      ret(g, '#3a3f4a', 20, 14, 88, 88);
      g.strokeStyle = '#6a7080';
      g.strokeRect(20, 14, 88, 88);
      for (const x of [42, 86]) {
        ret(g, '#0a0b0e', x - 12, 30, 24, 40);
        ret(g, '#ff8a2a', x - 9, 34, 18, 12);
        ret(g, '#d8d8d8', x - 1.5, 52, 3, 12);
      }
      diz(g, 'FICHA', 64, 86, 13, '#ffd23f');
    },
  ]);
}

export function pintaComida(g: G): void {
  const semente = { n: 1 };
  const enche = (fundo: string, n: number, f: (r: () => number, i: number) => void) => () => {
    ret(g, fundo, 0, 0, W, W);
    const r = sorteio(semente.n++ * 31);
    for (let i = 0; i < n; i++) f(r, i);
  };
  const gomo = (r: () => number, cores: string[], a: number, b: number) => {
    const [x, y, t] = [r() * W, r() * W, r() * 3.2];
    bola(g, 'rgba(40,24,10,0.35)', x + 0.8, y + 1.2, a, b, t);
    bola(g, cores[Math.floor(r() * cores.length)], x, y, a, b, t);
  };
  folha(g, [
    enche('#ddd6c4', 1500, (r) => gomo(r, ['#ffffff', '#f7f3e8', '#efe9da', '#fbf8ef'], 3.6, 1.3)),
    enche('#4a2416', 420, (r) => gomo(r, ['#6a3320', '#7a3c26', '#552818', '#8a4a30'], 4.6, 3.1)),
    enche('#b08a68', 1100, (r, i) => (i % 7 === 0 ? gomo(r, ['#6a3a24', '#7a462c'], 3.8, 2.8) : i % 31 === 0 ? gomo(r, ['#f6e6a8', '#4f8a3a'], 4.6, 4) : gomo(r, ['#d9bb98', '#e6cdae', '#c9a47e'], 3.4, 1.4))),
    enche('#d8a24a', 260, (r) => {
      g.strokeStyle = ['#f3cf7a', '#ecc060', '#f8dc96', '#d8662a'][Math.floor(r() * 4)];
      g.lineWidth = 2.6;
      g.beginPath();
      const [x, y] = [r() * W, r() * W];
      g.arc(x, y, 8 + r() * 26, r() * 6, r() * 6 + 1.6);
      g.stroke();
    }),
    enche('#3f7a2c', 300, (r, i) => {
      if (i % 9 === 0) gomo(r, ['#d8402c', '#e8553a'], 6, 5);
      else gomo(r, ['#5fa83e', '#7cc054', '#4a8f32', '#9ad070'], 5 + r() * 7, 3 + r() * 3);
    }),
    enche('#c8553a', 420, (r, i) => gomo(r, i % 4 === 0 ? ['#4f9a3a', '#6ab04a'] : i % 4 === 1 ? ['#f2e6ec', '#e0c6d8'] : ['#e0452e', '#d23a26', '#ee6a4a'], 3.6, 3)),
    enche('#5a2c18', 34, (r) => {
      gomo(r, ['#7a3f22', '#6b341c', '#8a4c2a'], 14 + r() * 8, 9 + r() * 5);
      const [x, y] = [r() * W, r() * W];
      ret(g, 'rgba(30,14,6,0.5)', x, y, 16, 2);
      ret(g, 'rgba(230,160,110,0.35)', x, y - 3, 12, 1.6);
    }),
    enche('#a8642a', 30, (r) => {
      gomo(r, ['#c98236', '#d8943f', '#b87028'], 16 + r() * 8, 11 + r() * 5);
      bola(g, 'rgba(255,220,150,0.4)', r() * W, r() * W, 5, 2.6, r() * 3);
      bola(g, 'rgba(80,36,10,0.35)', r() * W, r() * W, 6, 3.6, r() * 3);
    }),
    enche('#d9a54e', 1500, (r, i) => gomo(r, i % 60 === 0 ? ['#8a4a24', '#4f8a3a'] : ['#ecc16a', '#d99a3e', '#f3d28a', '#c98a34'], 1.8, 1.4)),
    enche('#c98f4a', 16, (r) => {
      gomo(r, ['#d8a35a', '#c08440'], 26, 11);
      bola(g, 'rgba(255,236,200,0.5)', r() * W, r() * W, 10, 3, r() * 3);
    }),
    () => {
      // casca de pão francês, com a pestana no meio
      desce(g, '#c98332', '#a9601f');
      const r = sorteio(77);
      for (let i = 0; i < 260; i++) bola(g, ['rgba(255,220,150,0.16)', 'rgba(110,52,14,0.14)'][i % 2], r() * W, r() * W, 3 + r() * 8, 2 + r() * 4, r() * 3);
      bola(g, '#f2d49a', 64, 64, 50, 11);
      bola(g, '#e2b468', 64, 67, 47, 7);
    },
    () => {
      desce(g, '#3a1a0c', '#2a1208');
      const r = sorteio(78);
      for (let i = 0; i < 300; i++) ret(g, ['#6a3a1c', '#4a2410', '#8a5630'][i % 3], r() * W, r() * W, 6 + r() * 6, 1.6);
      for (let i = 0; i < 26; i++) bola(g, 'rgba(255,230,200,0.22)', r() * W, r() * W, 6, 1.6, r());
    },
    enche('#eab53a', 900, (r) => gomo(r, ['#f6cc5a', '#f0bd42', '#dca02c', '#fbdc82'], 2.2, 1.8)),
    () => {
      desce(g, '#a8561a', '#f0c872', 0, 70);
      ret(g, '#f3d084', 0, 70, W, 58);
      const r = sorteio(79);
      for (let i = 0; i < 70; i++) bola(g, 'rgba(170,104,36,0.3)', r() * W, 40 + r() * 88, 2.2, 1.6);
      bola(g, 'rgba(255,236,190,0.6)', 40, 16, 26, 4);
    },
    () => {
      desce(g, '#c07a2c', '#a4601e');
      const r = sorteio(80);
      bola(g, '#f6dc7a', 64, 64, 46, 22);
      for (let i = 0; i < 240; i++) ret(g, ['#fffaf0', '#f4ead2'][i % 2], r() * W, r() * W, 5 * r() + 2, 1.5);
    },
    enche('#b87a24', 130, (r) => {
      g.save();
      g.translate(r() * W, r() * W);
      g.rotate(r() * 3.2);
      ret(g, 'rgba(60,32,6,0.4)', -11, -2, 23, 6);
      ret(g, ['#f0c24a', '#e6b03a', '#f7d470'][Math.floor(r() * 3)], -12, -3.4, 23, 5.6);
      g.restore();
    }),
  ]);
}

export function pintaPanos(g: G): void {
  const flores = (fundo: string, n: number, cores: string[], t: number, semente: number, folhaCor = '#2f7a3a') => () => {
    ret(g, fundo, 0, 0, W, W);
    const r = sorteio(semente);
    for (let i = 0; i < n; i++) {
      const [x, y] = [r() * W, r() * W];
      const k = t * (0.6 + r() * 0.7);
      bola(g, folhaCor, x + k, y + k * 0.8, k * 0.95, k * 0.4, 0.7);
      bola(g, folhaCor, x - k, y - k * 0.6, k * 0.9, k * 0.38, 0.7);
      const c = cores[Math.floor(r() * cores.length)];
      for (let p = 0; p < 5; p++) bola(g, c, x + Math.cos(p * 1.257) * k * 0.62, y + Math.sin(p * 1.257) * k * 0.62, k * 0.5);
      bola(g, '#ffd84a', x, y, k * 0.3);
    }
    trama();
  };
  /** Fios do pano, por cima do desenho. */
  const trama = () => {
    g.fillStyle = 'rgba(0,0,0,0.07)';
    for (let i = 0; i < W; i += 3) {
      g.fillRect(0, i, W, 1);
      g.fillRect(i, 0, 1, W);
    }
  };
  const xadrez = (fundo: string, cor: string, t: number) => () => {
    ret(g, fundo, 0, 0, W, W);
    g.fillStyle = cor;
    g.globalAlpha = 0.55;
    for (let i = 0; i < W; i += t * 2) {
      g.fillRect(i, 0, t, W);
      g.fillRect(0, i, W, t);
    }
    g.globalAlpha = 1;
    trama();
  };
  const listras = (cs: string[], t: number) => () => {
    for (let i = 0; i * t < W; i++) ret(g, cs[i % cs.length], 0, i * t, W, t);
    trama();
  };
  folha(g, [
    flores('#c8283a', 26, ['#f7e27a', '#ffffff', '#f28ab0'], 12, 3),
    xadrez('#f7f3ea', '#c8281f', 8),
    () => {
      ret(g, '#f4efe2', 0, 0, W, W);
      g.strokeStyle = 'rgba(120,104,80,0.55)';
      g.lineWidth = 1.4;
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) for (const r of [4, 8, 12]) {
        g.beginPath();
        g.arc(12 + x * 26, 12 + y * 26, r, 0, 7);
        g.stroke();
      }
    },
    () => {
      const r = sorteio(6);
      for (let i = 0; i < 26; i++) ret(g, ['#c8453c', '#3f66b8', '#e6c64a', '#f1efe8', '#3f8a4a', '#7a4a8a'][Math.floor(r() * 6)], 0, i * 5, W, 5);
      for (let i = 0; i < 700; i++) ret(g, ['rgba(0,0,0,0.14)', 'rgba(255,255,255,0.2)'][i % 2], r() * W, r() * W, 3, 2);
    },
    listras(['#d62f2f', '#f2c12e', '#2f8f3a', '#f2efe6', '#2c63b8', '#f2efe6'], 6),
    () => {
      ret(g, '#5a9ac8', 0, 0, W, W);
      const r = sorteio(8);
      for (let i = 0; i < 2600; i++) ret(g, ['rgba(255,255,255,0.16)', 'rgba(20,50,80,0.14)'][i % 2], r() * W, r() * W, 2, 2);
      ret(g, '#e8f2f8', 0, 98, W, 8);
      ret(g, '#e8f2f8', 0, 110, W, 3);
    },
    flores('#f3e2b4', 22, ['#d9722a', '#c8372d', '#e8b03a'], 10, 5, '#5a8a4a'),
    flores('#cfe0f0', 30, ['#5a7ac8', '#ffffff', '#8aa6dc'], 9, 7, '#6a9a7a'),
    () => {
      const cs = ['#c8453c', '#e6c64a', '#3f66b8', '#3f8a4a', '#e8a0b8', '#f1e6cc', '#7a4a8a', '#d9822a'];
      const r = sorteio(10);
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
        const c = cs[Math.floor(r() * cs.length)];
        ret(g, c, x * 26, y * 26, 26, 26);
        const b = cs[Math.floor(r() * cs.length)];
        for (let k = 0; k < 6; k++) bola(g, b, x * 26 + r() * 26, y * 26 + r() * 26, 2.4);
        g.strokeStyle = 'rgba(255,255,255,0.55)';
        g.setLineDash([3, 3]);
        g.strokeRect(x * 26 + 1.5, y * 26 + 1.5, 23, 23);
      }
      g.setLineDash([]);
      trama();
    },
    () => {
      ret(g, '#a8763f', 0, 0, W, W);
      const r = sorteio(13);
      for (let i = 0; i < 40; i++) bola(g, ['rgba(236,200,140,0.35)', 'rgba(90,50,20,0.3)'][i % 2], r() * W, r() * W, 8, 4, r() * 3);
      for (let i = 0; i < 1600; i++) ret(g, ['rgba(255,240,210,0.12)', 'rgba(50,26,10,0.16)'][i % 2], r() * W, r() * W, 2.4, 1.4);
    },
    () => {
      ret(g, '#7a2430', 0, 0, W, W);
      g.strokeStyle = '#e6c98a';
      g.lineWidth = 4;
      g.strokeRect(8, 8, 112, 112);
      g.lineWidth = 1.5;
      g.strokeRect(15, 15, 98, 98);
      for (const [x, y, r] of [[64, 64, 26], [32, 32, 9], [96, 32, 9], [32, 96, 9], [96, 96, 9]]) {
        bola(g, '#e6c98a', x, y, r, r * 0.8);
        bola(g, '#24426a', x, y, r * 0.76, r * 0.58);
        bola(g, '#c8563a', x, y, r * 0.4, r * 0.3);
      }
      trama();
    },
    () => {
      ret(g, '#3a5a8a', 0, 0, W, W);
      const r = sorteio(15);
      for (let i = 0; i < 2400; i++) ret(g, ['rgba(220,232,250,0.16)', 'rgba(10,20,44,0.2)'][i % 2], r() * W, r() * W, 1.4, 4);
    },
    () => {
      ret(g, '#1f8f3a', 0, 0, W, W);
      ret(g, '#ffffff', 0, 40, W, 10);
      diz(g, '10', 64, 86, 48, '#ffffff');
      trama();
    },
    xadrez('#eef4fa', '#2c63b8', 8),
    () => {
      ret(g, '#fdf6e0', 0, 0, W, W);
      const r = sorteio(18);
      for (let i = 0; i < 16; i++) {
        const [x, y] = [r() * W, r() * W];
        const c = ['#e23a2e', '#f2a62a', '#7a3fa0', '#f7d23a'][i % 4];
        bola(g, c, x, y, 9);
        bola(g, 'rgba(255,255,255,0.5)', x - 3, y - 3, 2.6);
        bola(g, '#3a8a3a', x + 4, y - 9, 6, 2.6, -0.6);
      }
      g.strokeStyle = 'rgba(200,60,50,0.35)';
      g.lineWidth = 1;
      for (let i = 0; i < W; i += 16) {
        g.strokeRect(i, -2, 0.1, W + 4);
        g.strokeRect(-2, i, W + 4, 0.1);
      }
    },
    () => {
      ret(g, '#c9ae78', 0, 0, W, W);
      for (let i = 0; i < W; i += 4) {
        ret(g, 'rgba(90,64,30,0.35)', 0, i, W, 1.2);
        ret(g, 'rgba(255,240,206,0.3)', 0, i + 1.4, W, 1);
      }
      for (let i = 0; i < W; i += 32) ret(g, 'rgba(110,60,30,0.5)', i, 0, 3, W);
    },
  ]);
}

export function pintaQuadros(g: G): void {
  const moldura = (cor: string, t: number) => {
    ret(g, cor, 0, 0, W, t);
    ret(g, cor, 0, W - t, W, t);
    ret(g, cor, 0, 0, t, W);
    ret(g, cor, W - t, 0, t, W);
    ret(g, 'rgba(255,255,255,0.35)', 0, 0, W, 1.6);
    ret(g, 'rgba(0,0,0,0.35)', t, t, W - t * 2, 1.6);
  };
  folha(g, [
    () => {
      ret(g, '#fbf6e8', 0, 0, W, W);
      desce(g, '#1f7ac0', '#8fd0ea', 0, 44);
      bola(g, '#f2dfae', 64, 56, 90, 16);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(60, 8);
      g.lineTo(82, 36);
      g.lineTo(60, 36);
      g.fill();
      ret(g, '#7a4a24', 46, 36, 36, 4);
      ret(g, '#c62828', 0, 44, W, 17);
      diz(g, 'MERCANTIL SÃO JOSÉ', 64, 53, 10, '#ffd21f', 120);
      diz(g, 'MARÇO 2004', 64, 69, 9, '#222222', 100);
      g.font = 'bold 8px Arial';
      for (let d = 1; d <= 31; d++) {
        g.fillStyle = d % 7 === 0 ? '#c62828' : '#333333';
        g.fillText(String(d), 12 + (d % 7) * 17, 80 + Math.floor(d / 7) * 10);
      }
    },
    () => {
      desce(g, '#1b7d2b', '#0a3a14');
      for (const x of [22, 50, 78, 106]) for (const y of [60, 84]) {
        bola(g, '#b07a52', x, y - 10, 6);
        ret(g, '#1f9a3a', x - 9, y - 4, 18, 20);
        ret(g, '#ffffff', x - 9, y + 2, 18, 4);
      }
      diz(g, 'VERDÃO', 64, 20, 27, '#ffffff', 118, '900', '#06240c');
      diz(g, 'CAMPEÃO 2003', 64, 114, 14, '#ffd21f', 118);
    },
    () => {
      desce(g, '#c2185b', '#3a0a3a');
      bola(g, '#ffd21f', 64, 58, 32);
      ret(g, '#7a1f2a', 46, 44, 36, 28);
      for (let i = 0; i < 7; i++) ret(g, i % 2 ? '#111111' : '#f7f2e4', 48 + i * 4.8, 46, 4.4, 24);
      diz(g, 'BRASA VIVA', 64, 16, 21, '#ffffff', 120, '900', '#3a0a2a');
      diz(g, 'FORRÓ NO CLUBE', 64, 102, 13, '#ffe27a', 120);
      diz(g, 'SÁBADO 22H', 64, 118, 11, '#ffffff', 120);
    },
    () => {
      const gr = g.createLinearGradient(0, 0, W, W);
      gr.addColorStop(0, '#f2f8fa');
      gr.addColorStop(0.3, '#a9c0c8');
      gr.addColorStop(0.42, '#dfecf0');
      gr.addColorStop(0.6, '#93abb4');
      gr.addColorStop(1, '#c4d6dc');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, W);
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.beginPath();
      g.moveTo(20, 0);
      g.lineTo(52, 0);
      g.lineTo(0, 76);
      g.lineTo(0, 30);
      g.fill();
    },
    () => {
      desce(g, '#f2a65a', '#f7dba0', 0, 70);
      bola(g, '#fff0b8', 88, 52, 12);
      ret(g, '#2f7f9a', 0, 70, W, 34);
      ret(g, '#e0c48a', 0, 100, W, 28);
      g.fillStyle = '#f7f2e4';
      g.beginPath();
      g.moveTo(48, 22);
      g.quadraticCurveTo(78, 48, 72, 74);
      g.lineTo(48, 74);
      g.fill();
      ret(g, '#5a3418', 30, 74, 52, 6);
      ret(g, '#5a3418', 46, 18, 2.6, 58);
      moldura('#7a5028', 9);
    },
    () => {
      ret(g, '#cdbb9a', 0, 0, W, W);
      for (const [x, y, k, p, c, h] of [[44, 46, 1, '#b98a62', '#5a4a6a', '#2a1a10'], [84, 44, 1, '#c89a72', '#8a4a4a', '#3a2414'], [64, 74, 0.72, '#c08c64', '#4a7a5a', '#1f140c']] as const) {
        bola(g, h, x, y - 3 * k, 15 * k, 16 * k);
        bola(g, p, x, y + 2 * k, 12 * k, 14 * k);
        bola(g, c, x, y + 38 * k, 24 * k, 24 * k);
      }
      g.fillStyle = 'rgba(150,110,60,0.25)';
      g.fillRect(0, 0, W, W);
      moldura('#b3893f', 11);
    },
    () => {
      desce(g, '#3a6ab0', '#a8c8e8');
      for (let i = 0; i < 16; i++) {
        g.fillStyle = 'rgba(255,240,180,0.4)';
        g.beginPath();
        g.moveTo(64, 44);
        g.arc(64, 44, 60, i * 0.393, i * 0.393 + 0.16);
        g.fill();
      }
      bola(g, '#ffe48a', 64, 42, 22);
      bola(g, '#1f3f8a', 64, 78, 32, 48);
      bola(g, '#f4eede', 64, 86, 16, 44);
      bola(g, '#d8a880', 64, 42, 11, 13);
      moldura('#c9a24a', 8);
    },
    () => {
      ret(g, '#fff7fb', 0, 0, W, W);
      ret(g, '#c2185b', 0, 0, W, 24);
      diz(g, 'PREÇOS', 64, 13, 16, '#ffffff');
      const l: [string, string][] = [['CORTE', '5,00'], ['ESCOVA', '8,00'], ['LUZES', '15,00'], ['TINTURA', '10,00'], ['BARBA', '3,00'], ['UNHAS', '4,00']];
      l.forEach(([a, b], i) => {
        g.textAlign = 'left';
        diz(g, a, 8, 36 + i * 16, 11, '#5a1a3a', 70, 'bold');
        g.textAlign = 'right';
        diz(g, b, 120, 36 + i * 16, 11, '#5a1a3a', 44, 'bold');
      });
      g.textAlign = 'center';
    },
    () => {
      ret(g, '#eef2f4', 0, 0, W, W);
      const pele = ['#d8a37c', '#b07a52', '#8a5a3b', '#c98a5a', '#a06a44', '#e0b088'];
      for (let i = 0; i < 6; i++) {
        const [x, y] = [24 + (i % 3) * 40, 40 + Math.floor(i / 3) * 54];
        bola(g, ['#1a120c', '#6a3a1a', '#d8b05a', '#2a1a10', '#8a2a1a', '#111111'][i], x, y - 5, i % 2 ? 17 : 14, i % 2 ? 20 : 13);
        bola(g, pele[i], x, y, 11, 13);
        ret(g, ['#3f66b8', '#c8453c', '#3f8a4a'][i % 3], x - 14, y + 13, 28, 9);
      }
      diz(g, 'CORTES DA MODA', 64, 9, 11, '#c2185b');
    },
    () => {
      ret(g, '#fffbe8', 0, 0, W, W);
      ret(g, '#c8281f', 0, 0, W, 30);
      diz(g, 'DENGUE MATA', 64, 16, 16, '#ffffff');
      bola(g, '#2a2a2a', 64, 66, 16, 6, 0.5);
      g.strokeStyle = '#2a2a2a';
      g.lineWidth = 1.8;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.moveTo(58 + i * 3, 66);
        g.quadraticCurveTo(40 + i * 10, 48, 34 + i * 12, 88);
        g.stroke();
      }
      diz(g, 'TAMPE A CAIXA', 64, 104, 12, '#1f4f9a');
      diz(g, 'D’ÁGUA', 64, 118, 12, '#1f4f9a');
    },
    () => {
      desce(g, '#101a3a', '#c85a1a');
      bola(g, '#f8d06a', 64, 96, 40, 30);
      bola(g, '#0a0a12', 64, 62, 10, 11);
      ret(g, '#0a0a12', 46, 48, 36, 5);
      ret(g, '#0a0a12', 54, 40, 20, 10);
      g.fillStyle = '#0a0a12';
      g.beginPath();
      g.moveTo(50, 74);
      g.lineTo(78, 74);
      g.lineTo(90, 128);
      g.lineTo(38, 128);
      g.fill();
      diz(g, 'CANGACEIROS', 64, 13, 16, '#ffd23f', 120, '900', '#000');
      diz(g, 'DO ESPAÇO', 64, 29, 14, '#ffffff', 120, '900', '#000');
      diz(g, 'JÁ NA LOCADORA', 64, 119, 10, '#ffffff', 120, 'bold', '#000');
    },
    () => {
      ret(g, '#ffffff', 0, 0, W, W);
      bola(g, '#c8281f', 64, 52, 42);
      bola(g, '#ffffff', 64, 52, 33);
      ret(g, '#1a1a1a', 40, 47, 40, 9);
      ret(g, '#e88a3a', 80, 47, 8, 9);
      g.save();
      g.translate(64, 52);
      g.rotate(0.785);
      ret(g, '#c8281f', -38, -5, 76, 10);
      g.restore();
      diz(g, 'PROIBIDO FUMAR', 64, 112, 13, '#1a1a1a');
    },
    () => {
      ret(g, '#e8e2d2', 0, 0, W, W);
      bola(g, '#1d1d20', 64, 64, 60);
      bola(g, '#fbf9f0', 64, 64, 53);
      for (let i = 1; i <= 12; i++) {
        const a = (i / 12) * 6.283 - 1.571;
        g.font = 'bold 15px Arial';
        g.fillStyle = '#1a1a1a';
        g.fillText(String(i), 64 + Math.cos(a) * 42, 65 + Math.sin(a) * 42);
      }
    },
    () => {
      ret(g, '#23302a', 0, 0, W, W);
      const r = sorteio(33);
      for (let i = 0; i < 60; i++) bola(g, 'rgba(255,255,255,0.03)', r() * W, r() * W, 20, 8, r());
      diz(g, 'HOJE TEM', 64, 18, 17, '#ffe9a8');
      const l: [string, string][] = [['BAIÃO C/ CARNE', '3,50'], ['PANELADA', '4,00'], ['PEIXE FRITO', '4,50'], ['FRANGO', '3,50'], ['SUCO', '0,80']];
      l.forEach(([a, b], i) => {
        g.textAlign = 'left';
        diz(g, a, 9, 40 + i * 17, 10, '#f4f7f2', 74, 'bold');
        g.textAlign = 'right';
        diz(g, b, 119, 40 + i * 17, 11, '#ffd98a', 32, 'bold');
      });
      g.textAlign = 'center';
      moldura('#8a5d34', 5);
    },
    () => {
      desce(g, '#0e1a2a', '#3a5a2a');
      bola(g, '#c89a72', 64, 52, 14, 17);
      ret(g, '#3a4a2c', 44, 34, 40, 14);
      ret(g, '#3a4a2c', 36, 70, 56, 40);
      g.save();
      g.translate(64, 90);
      g.rotate(-0.35);
      ret(g, '#14161a', -46, -4, 92, 9);
      ret(g, '#14161a', -6, 4, 9, 18);
      g.restore();
      diz(g, 'TIRO CERTO', 64, 16, 18, '#ff9a2a', 120, '900', '#000');
      diz(g, 'JOGUE EM REDE', 64, 118, 12, '#ffffff', 120, 'bold', '#000');
    },
    () => {
      ret(g, '#fbf7ea', 0, 0, W, W);
      g.strokeStyle = '#8a7a4a';
      g.lineWidth = 3;
      g.strokeRect(8, 8, 112, 112);
      diz(g, 'ALVARÁ 2004', 64, 26, 13, '#2a4a2a');
      for (let i = 0; i < 7; i++) ret(g, '#9a9686', 20, 42 + i * 8, 88 - ((i * 13) % 30), 2.4);
      bola(g, '#c8281f', 94, 104, 9);
      moldura('#3a2a1a', 5);
    },
  ]);
}
