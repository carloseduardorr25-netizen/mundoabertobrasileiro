import { S, sorteio, type G } from './texturas';

/**
 * Rótulos das embalagens das prateleiras: mercearia, caixinhas de remédio e latas, e as capas de
 * filme da locadora. Todas as marcas são inventadas. O número de cada uma é o lugar dela na folha
 * (da esquerda para a direita, de cima para baixo).
 */

/** Sacos, garrafas e caixas em pé (folha `pacotes`). */
export const PACOTE = {
  arroz: 0, feijao: 1, acucar: 2, flocao: 3, cafe: 4, macarrao: 5, farinha: 6, sal: 7,
  leitepo: 8, oleo: 9, biscoito: 10, recheado: 11, sabaopo: 12, sanitaria: 13, detergente: 14, papel: 15,
  guarana: 16, cola: 17, laranja: 18, agua: 19, vinagre: 20, molho: 21, achocolatado: 22, milho: 23,
  leite: 24, xampu: 25, cachaca: 26, cerveja: 27, suco: 28, salgadinho: 29, racao: 30, vela: 31,
} as const;

interface Rotulo {
  t: string;
  s?: string;
  a: string;
  b: string;
  c: string;
  /** Desenho do meio. */
  d: 'bola' | 'sol' | 'faixa' | 'graos' | 'onda' | 'xicara' | 'espiga' | 'gota' | 'fruta' | 'estrela' | 'biscoito' | 'massa' | 'cana' | 'nada';
}

const R = (t: string, a: string, b: string, c: string, d: Rotulo['d'], s?: string): Rotulo => ({ t, a, b, c, d, s });

const PACOTES: Rotulo[] = [
  R('BIU', '#f4f1e6', '#c8281f', '#2c58a8', 'graos', 'ARROZ'), R('CAPOTE', '#7c2f1f', '#f5d65a', '#fff3d6', 'graos', 'FEIJÃO'),
  R('ALVINHO', '#eef4fa', '#1f63b5', '#d8242c', 'cana', 'AÇÚCAR'), R('PILÃOZIN', '#f6cf2c', '#c3271c', '#2c7a33', 'espiga', 'FLOCÃO'),
  R('ZÉ BENTO', '#8f1a18', '#f4e3bd', '#2a130c', 'xicara', 'CAFÉ'), R('ROSINA', '#2358ad', '#f6e7b2', '#e23a2e', 'massa', 'MACARRÃO'),
  R('TERREIRO', '#f0e2bd', '#7b4a21', '#c8842e', 'sol', 'FARINHA'), R('MARÉ', '#e9f2f8', '#174f8f', '#4aa3d8', 'onda', 'SAL'),
  R('MIMOSO', '#f7d23a', '#154f9c', '#ffffff', 'gota', 'LEITE EM PÓ'), R('SOLAR', '#f2b71e', '#c2371c', '#fff6d2', 'sol', 'ÓLEO'),
  R('CREQUE', '#c7281f', '#fff0c8', '#f3c33a', 'biscoito', 'CREAM CRACKER'), R('BOLADO', '#3a1c4f', '#f8d94a', '#e8553f', 'biscoito', 'RECHEADO'),
  R('ALVEX', '#1f5fc0', '#ffffff', '#f4c42c', 'estrela', 'SABÃO EM PÓ'), R('QBRANCO', '#f7f7f2', '#1b3f94', '#d8262e', 'gota', 'ÁGUA SANIT.'),
  R('LIMPIM', '#4fb45a', '#ffffff', '#f7e34a', 'gota', 'DETERGENTE'), R('NUVEM', '#cfe3f4', '#2f5f9e', '#ffffff', 'onda', 'PAPEL HIG.'),
  R('TUPÃ', '#1f7a35', '#f7d42c', '#c7281f', 'fruta', 'GUARANÁ'), R('KOKA-RÁ', '#3a0f0c', '#f2ead8', '#d8262e', 'faixa', 'COLA'),
  R('SUKITÃO', '#f08a1f', '#fff6e0', '#2f7a33', 'fruta', 'LARANJA'), R('SERRANA', '#bfe0f2', '#1d5d9c', '#ffffff', 'onda', 'ÁGUA'),
  R('PIMPÃO', '#e9dfc0', '#6d2338', '#6d2338', 'faixa', 'VINAGRE'), R('NONNO', '#c62a1e', '#fff2d6', '#3a8a3a', 'fruta', 'MOLHO'),
  R('TODIM', '#f3c927', '#7a2f1a', '#5a2413', 'xicara', 'ACHOCOLAT.'), R('VERDIM', '#2f8f3e', '#f6e04a', '#f7f2dc', 'espiga', 'MILHO'),
  R('MIMOSO', '#f6f8fb', '#1b5fae', '#d8262e', 'gota', 'LEITE 1L'), R('CACHO', '#d46aa0', '#ffffff', '#f6d9e6', 'onda', 'XAMPU'),
  R('JANGADÃO', '#e8d8a4', '#7c4417', '#2f6b8a', 'onda', 'AGUARDENTE'), R('SERTÃ', '#7a4a16', '#f4e7bf', '#c7281f', 'estrela', 'CERVEJA'),
  R('PINGO', '#7a3fa0', '#fbe75a', '#fbe75a', 'fruta', 'SUCO EM PÓ'), R('CROKÃO', '#e2442c', '#ffe14a', '#2f55a8', 'estrela', 'SALGADINHO'),
  R('REX', '#c98a2c', '#5a2c12', '#fff0cf', 'graos', 'RAÇÃO'), R('LUZEIRO', '#f7f3e4', '#2a5a9a', '#d8a02a', 'sol', 'VELAS'),
];

function figura(g: G, d: Rotulo['d'], x: number, y: number, r: number, cor: string, fundo: string): void {
  g.fillStyle = cor;
  g.strokeStyle = cor;
  if (d === 'bola' || d === 'fruta') {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath();
    g.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, 7);
    g.fill();
    if (d === 'fruta') {
      g.fillStyle = '#2f7a33';
      g.beginPath();
      g.ellipse(x + r * 0.4, y - r, r * 0.55, r * 0.24, -0.5, 0, 7);
      g.fill();
    }
  } else if (d === 'sol') {
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.moveTo(x, y);
      g.arc(x, y, r * 1.35, (i / 12) * 6.283, (i / 12) * 6.283 + 0.26);
      g.fill();
    }
    g.beginPath();
    g.arc(x, y, r * 0.75, 0, 7);
    g.fill();
  } else if (d === 'graos') {
    const q = sorteio(x * 7 + y);
    for (let i = 0; i < 34; i++) {
      g.save();
      g.translate(x + (q() - 0.5) * r * 2.6, y + (q() - 0.5) * r * 1.7);
      g.rotate(q() * 3);
      g.beginPath();
      g.ellipse(0, 0, 3.4, 1.8, 0, 0, 7);
      g.fill();
      g.restore();
    }
  } else if (d === 'onda') {
    g.lineWidth = 4;
    for (const k of [-0.5, 0.1, 0.7]) {
      g.beginPath();
      for (let i = 0; i <= 16; i++) g.lineTo(x - r * 1.5 + (i / 16) * r * 3, y + k * r + Math.sin(i * 0.9) * r * 0.2);
      g.stroke();
    }
  } else if (d === 'xicara') {
    g.fillRect(x - r * 0.8, y - r * 0.3, r * 1.4, r * 0.9);
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(x + r * 0.7, y + r * 0.1, r * 0.3, -1.5, 1.5);
    g.stroke();
    g.fillRect(x - r * 1.1, y + r * 0.65, r * 2, r * 0.18);
    g.lineWidth = 1.6;
    for (const k of [-0.4, 0.1]) {
      g.beginPath();
      g.moveTo(x + k * r, y - r * 0.45);
      g.quadraticCurveTo(x + k * r + 5, y - r * 0.8, x + k * r, y - r * 1.15);
      g.stroke();
    }
  } else if (d === 'espiga') {
    g.beginPath();
    g.ellipse(x, y, r * 0.5, r * 1.15, 0.3, 0, 7);
    g.fill();
    g.fillStyle = fundo;
    for (let i = 0; i < 26; i++) g.fillRect(x - r * 0.4 + (i % 4) * r * 0.24, y - r * 0.9 + Math.floor(i / 4) * r * 0.28, 1.4, 1.4);
    g.fillStyle = '#2f7a33';
    g.beginPath();
    g.ellipse(x - r * 0.5, y + r * 0.6, r * 0.3, r * 0.8, 0.8, 0, 7);
    g.fill();
  } else if (d === 'gota') {
    g.beginPath();
    g.moveTo(x, y - r * 1.2);
    g.quadraticCurveTo(x + r * 1.1, y + r * 0.2, x, y + r);
    g.quadraticCurveTo(x - r * 1.1, y + r * 0.2, x, y - r * 1.2);
    g.fill();
  } else if (d === 'estrela') {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283 - 1.57;
      const k = i % 2 ? r * 0.5 : r * 1.15;
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    g.fill();
  } else if (d === 'biscoito') {
    for (const [dx, dy] of [[-0.55, -0.25], [0.5, 0.2]]) {
      g.fillStyle = '#c98b45';
      g.beginPath();
      g.arc(x + dx * r, y + dy * r, r * 0.75, 0, 7);
      g.fill();
      g.fillStyle = '#6b3b1a';
      for (let i = 0; i < 6; i++) g.fillRect(x + dx * r + Math.cos(i) * r * 0.42, y + dy * r + Math.sin(i) * r * 0.42, 2, 2);
    }
  } else if (d === 'massa') {
    g.lineWidth = 1.6;
    g.strokeStyle = '#f0c95a';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(x - r * 0.8 + i * r * 0.2, y - r * 1.1);
      g.lineTo(x - r * 0.8 + i * r * 0.2, y + r * 1.1);
      g.stroke();
    }
  } else if (d === 'cana') {
    g.fillStyle = '#4f9a3a';
    for (const k of [-0.5, 0, 0.5]) {
      g.save();
      g.translate(x + k * r, y);
      g.rotate(k * 0.4);
      g.fillRect(-2.5, -r, 5, r * 2);
      g.restore();
    }
  } else if (d === 'faixa') {
    g.fillRect(x - r * 1.8, y - r * 0.35, r * 3.6, r * 0.7);
  }
}

/** Sombra dos lados, para o saco ou a garrafa parecer redondo. */
function volume(g: G, x: number, y: number, w: number, h: number, k = 0.3): void {
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, `rgba(20,14,10,${k})`);
  gr.addColorStop(0.18, 'rgba(20,14,10,0)');
  gr.addColorStop(0.32, `rgba(255,255,255,${k * 0.75})`);
  gr.addColorStop(0.45, 'rgba(255,255,255,0)');
  gr.addColorStop(0.8, 'rgba(20,14,10,0)');
  gr.addColorStop(1, `rgba(20,14,10,${k * 1.2})`);
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
}

function texto(g: G, t: string, x: number, y: number, larg: number, tam: number, cor: string, sombra?: string): void {
  g.font = `900 ${tam}px "Arial Black", Impact, Arial, sans-serif`;
  if (sombra) {
    g.fillStyle = sombra;
    g.fillText(t, x + 1, y + 1.2, larg);
  }
  g.fillStyle = cor;
  g.fillText(t, x, y, larg);
}

export function pintaPacotes(g: G): void {
  const [w, h] = [64, 128];
  PACOTES.forEach((p, i) => {
    const [x, y] = [(i % 8) * w, Math.floor(i / 8) * h];
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.fillStyle = p.a;
    g.fillRect(x, y, w, h);
    // faixa do nome atravessada
    g.fillStyle = p.b;
    g.beginPath();
    g.moveTo(x, y + 26);
    g.quadraticCurveTo(x + w / 2, y + 14, x + w, y + 26);
    g.lineTo(x + w, y + 54);
    g.quadraticCurveTo(x + w / 2, y + 44, x, y + 54);
    g.fill();
    texto(g, p.t, x + w / 2, y + 36, w - 8, 15, p.a);
    figura(g, p.d, x + w / 2, y + 82, 15, p.c, p.a);
    if (p.s) {
      g.font = 'bold 9px Arial, sans-serif';
      g.fillStyle = p.b;
      g.fillText(p.s, x + w / 2, y + 112, w - 8);
      g.fillText(p.s, x + w / 2, y + 12, w - 8);
    }
    volume(g, x, y, w, h, 0.26);
    // solda do saco em cima e embaixo
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.fillRect(x, y + 2, w, 1.5);
    g.fillRect(x, y + h - 4, w, 1.5);
    g.restore();
  });
}

const REMEDIOS: [string, string, string][] = [
  ['DORILEX', '#ffffff', '#e2562a'], ['TIRADOR', '#f6f8ff', '#1f5fb4'], ['GRIPALIV', '#ffffff', '#f0a11f'], ['VITA C', '#fff4d0', '#f07d1a'],
  ['ESTOMIX', '#ffffff', '#2f9a4a'], ['TOSSIM', '#f2f8ff', '#7a3fa0'], ['CALMIN', '#f7f2ff', '#5a6fc0'], ['PRESSOR', '#ffffff', '#c7281f'],
  ['BIOFORT', '#fdf6e4', '#8a2a5a'], ['AZIA-NÃO', '#ffffff', '#1f9aa8'], ['ALERGIL', '#f4fbff', '#2f7ad0'], ['CICATRIL', '#ffffff', '#d85a8a'],
  ['SORO+', '#eaf6ff', '#1c6fb4'], ['MULTIVIT', '#fff7da', '#c98a1a'], ['OSSOMAX', '#ffffff', '#5a5f66'], ['COLIRIM', '#f0faff', '#2f9ad0'],
  ['PASTEX', '#e63a2e', '#ffffff'], ['SORRISO+', '#1f63b5', '#ffffff'], ['ESCOVIL', '#2f9a6a', '#ffffff'], ['BABALU', '#f2a6c8', '#7a2350'],
  ['TALCOL', '#cfe6f6', '#2a5f94'], ['CURATIV', '#f2d9bc', '#b3462a'], ['ALGOTEX', '#e8f2fa', '#2f66a8'], ['PROTESOL', '#f6a52a', '#ffffff'],
];
const LATAS: [string, string, string][] = [
  ['SARDINHA', '#2a62b0', '#f7d23a'], ['ERVILHA', '#2f8a3a', '#ffffff'], ['EXTRATO', '#c8281f', '#ffffff'], ['LEITE COND.', '#f4f1e8', '#c8281f'],
  ['CREME', '#1f66b8', '#ffffff'], ['ATUM', '#1d3f7a', '#f2e6c0'], ['GOIABADA', '#b3262c', '#f7e2b0'], ['FERMENTO', '#c8281f', '#fff4d8'],
  ['MARGARINA', '#f7d23a', '#1f5fae'], ['MAIONESE', '#f3ead0', '#1f5fae'], ['CALDO', '#f2c22a', '#a8261c'], ['GELATINA', '#e85a9a', '#ffffff'],
  ['FÓSFORO', '#f2e2b2', '#c8281f'], ['SABONETE', '#f6c9dc', '#8a2a62'], ['SABÃO', '#3a7ac8', '#ffffff'], ['ESPONJA', '#f2d22a', '#2f8a3a'],
  ['CHICLETE', '#e8447a', '#fff27a'], ['BOMBOM', '#5a2412', '#f7c95a'], ['PIRULITO', '#7a3fb0', '#ffe24a'], ['PAÇOCA', '#d8a048', '#7a3412'],
  ['BALA MEL', '#f2b62a', '#6a2f12'], ['DROPS', '#2fa8a0', '#ffffff'], ['PIPOCA', '#d8281f', '#ffffff'], ['COCADA', '#f7f0de', '#8a4a1f'],
];

/** 24 remédios e artigos de farmácia e 24 latas e caixinhas de mercearia (folha `caixinhas`, 64 lugares). */
export const REMEDIO = 0;
export const LATA = 24;
/** Garrafas vistas de frente, em pé, uma por lugar (cachaça, vinho, conhaque...). */
export const GARRAFA = 48;

export function pintaCaixinhas(g: G): void {
  const w = 64;
  const lugar = (i: number): [number, number] => [(i % 8) * w, Math.floor(i / 8) * w];
  REMEDIOS.forEach(([t, a, b], i) => {
    const [x, y] = lugar(REMEDIO + i);
    g.fillStyle = a;
    g.fillRect(x, y, w, w);
    g.fillStyle = b;
    if (i % 3 === 0) g.fillRect(x, y + 40, w, 24);
    else if (i % 3 === 1) {
      g.beginPath();
      g.moveTo(x + 40, y);
      g.lineTo(x + w, y);
      g.lineTo(x + w, y + w);
      g.lineTo(x + 22, y + w);
      g.fill();
    } else g.fillRect(x, y, 10, w);
    // a caixa nova tem a cor clara e o nome na cor forte; as de perfumaria são o contrário
    texto(g, t, x + w / 2 + (i % 3 === 2 ? 4 : 0), y + 22, w - 10, 13, b, i % 3 === 1 ? a : undefined);
    g.font = 'bold 6.5px Arial, sans-serif';
    g.fillText(i < 16 ? `${[10, 20, 30, 12][i % 4]} COMPRIMIDOS` : 'USO DIÁRIO', x + w / 2 + (i % 3 === 2 ? 4 : 0), y + 34, w - 12);
    if (i < 16) {
      g.fillStyle = '#c8281f';
      g.fillRect(x, y + w - 9, w, 3);
    }
    g.strokeStyle = 'rgba(30,24,20,0.35)';
    g.strokeRect(x + 0.5, y + 0.5, w - 1, w - 1);
  });
  LATAS.forEach(([t, a, b], i) => {
    const [x, y] = lugar(LATA + i);
    g.fillStyle = a;
    g.fillRect(x, y, w, w);
    figura(g, (['fruta', 'estrela', 'sol', 'gota'] as const)[i % 4], x + w / 2, y + 42, 11, b, a);
    texto(g, t, x + w / 2, y + 17, w - 8, 12, b);
    volume(g, x, y, w, w, 0.28);
    g.fillStyle = 'rgba(200,204,208,0.9)';
    g.fillRect(x, y, w, 4);
    g.fillRect(x, y + w - 4, w, 4);
  });
  const vidros: [string, string, string][] = [['#6a3a12', '#f3e6c0', '#7c1f16'], ['#e8e2cf', '#2f6b8a', '#c8281f'], ['#24401f', '#efe3c2', '#5a1a24'], ['#4a1420', '#f0e0b8', '#7a1f2a'],
    ['#b86a1c', '#fff2cf', '#7c2a12'], ['#3f6f4a', '#ffffff', '#1f5f36'], ['#c9d8dc', '#1d4f94', '#d8262e'], ['#8a5a1c', '#f7e9b8', '#2a1a10']];
  for (let i = 0; i < 16; i++) {
    const [vidro, papel, letra] = vidros[i % 8];
    const [x, y] = lugar(GARRAFA + i);
    g.fillStyle = vidro;
    g.fillRect(x, y, w, w);
    g.fillStyle = papel;
    g.fillRect(x, y + 20, w, 32);
    texto(g, ['CANINHA', 'PRAIANA', 'VINHO', 'TINTO', 'CONHAQUE', 'ZIMBRO', 'VODCA', 'RUM', 'IPIOCA', 'BREJO', 'SUAVE', 'SECO', 'GENGIBRE', 'MENTA', 'ANIS', 'JATOBÁ'][i], x + w / 2, y + 31, w - 8, 12, letra);
    figura(g, (['cana', 'onda', 'fruta', 'estrela'] as const)[i % 4], x + w / 2, y + 43, 6, letra, papel);
    volume(g, x, y, w, w, 0.42);
  }
}

const FILMES: [string, string, string, string][] = [
  ['CANGACEIROS DO ESPAÇO', '#1a2350', '#f2a62a', 'nave'], ['A MULHER DE BRANCO', '#1c1c22', '#e8ecf2', 'vulto'], ['DURO DE ACORDAR', '#6a1a14', '#f6d04a', 'heroi'], ['O CASAMENTO DA MINHA EX', '#f3b7cb', '#7a2350', 'casal'],
  ['VERDÃO: O FILME', '#1b6b2e', '#ffffff', 'bola'], ['PEIXEIRA VELOZ', '#0f2a3a', '#e23a2e', 'carro'], ['SERTÃO FANTASMA', '#3a2a1c', '#d8b25a', 'vulto'], ['O CACHORRO DETETIVE', '#4aa3d8', '#fff2c0', 'bicho'],
  ['JANGADA PERDIDA', '#1f6f8f', '#f7e6b4', 'mar'], ['ROBÔ DE FERRO VELHO', '#4a4f56', '#ff9a2a', 'nave'], ['FORRÓ DO CORAÇÃO', '#b3203a', '#ffe27a', 'casal'], ['TUBARÃO DO ACARAÚ', '#0d3a5a', '#e8f2f6', 'mar'],
  ['A VOLTA DO LOBISOMEM', '#15161c', '#c8281f', 'vulto'], ['TIROTEIO EM CANINDÉ', '#8a5a2a', '#fbe9c0', 'heroi'], ['A PEQUENA SEREIA DO POÇO', '#7fd0d8', '#8a3a8a', 'mar'], ['CORRIDA MALUCA NA BR', '#f2c62a', '#1d1d22', 'carro'],
];

/** Quantas capas diferentes tem a folha `capas` (o resto repete com outra cor). */
export const CAPAS = 48;

export function pintaCapas(g: G): void {
  const w = 64;
  const h = S / 6;
  const r = sorteio(77);
  for (let i = 0; i < CAPAS; i++) {
    const [x, y] = [(i % 8) * w, Math.floor(i / 8) * h];
    const [t, a, b, d] = FILMES[i % FILMES.length];
    const giro = Math.floor(i / FILMES.length) * 130;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    if (giro) g.filter = `hue-rotate(${giro}deg)`;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, a);
    gr.addColorStop(1, '#0b0b10');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
    const cx = x + w / 2;
    const cy = y + h * 0.46;
    g.fillStyle = b;
    if (d === 'nave') {
      g.beginPath();
      g.ellipse(cx, cy, 20, 6, -0.25, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(cx + 1, cy - 4, 8, Math.PI, 0);
      g.fill();
      for (let k = 0; k < 20; k++) g.fillRect(x + r() * w, y + r() * h * 0.7, 1.2, 1.2);
    } else if (d === 'vulto') {
      g.beginPath();
      g.arc(cx, cy - 9, 7, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(cx - 5, cy - 4);
      g.quadraticCurveTo(cx - 20, cy + 18, cx - 15, cy + 26);
      g.lineTo(cx + 15, cy + 26);
      g.quadraticCurveTo(cx + 20, cy + 18, cx + 5, cy - 4);
      g.fill();
      g.fillStyle = '#000';
      g.fillRect(cx - 4, cy - 11, 2.6, 2.6);
      g.fillRect(cx + 1.6, cy - 11, 2.6, 2.6);
    } else if (d === 'heroi') {
      g.beginPath();
      g.arc(cx, cy - 8, 8, 0, 7);
      g.fill();
      g.fillRect(cx - 13, cy + 1, 26, 24);
      g.fillStyle = a;
      g.fillRect(cx - 14, cy - 14, 28, 3.4);
      g.fillRect(cx - 7, cy - 20, 14, 7);
      g.fillStyle = '#222';
      g.fillRect(cx + 10, cy + 2, 15, 3.4);
    } else if (d === 'casal') {
      for (const [dx, c] of [[-9, '#e0a27a'], [9, '#a8704c']] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.arc(cx + dx, cy - 6, 8, 0, 7);
        g.fill();
        g.fillStyle = b;
        g.fillRect(cx + dx - 9, cy + 3, 18, 22);
      }
      g.fillStyle = '#e8304a';
      g.beginPath();
      g.arc(cx - 3, cy - 21, 4, 0, 7);
      g.arc(cx + 3, cy - 21, 4, 0, 7);
      g.fill();
    } else if (d === 'bola') {
      g.beginPath();
      g.arc(cx, cy, 15, 0, 7);
      g.fill();
      g.fillStyle = '#1a1a1a';
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.arc(cx + Math.cos(k * 1.257) * 11, cy + Math.sin(k * 1.257) * 11, 3.6, 0, 7);
        g.fill();
      }
      g.beginPath();
      g.arc(cx, cy, 4.4, 0, 7);
      g.fill();
    } else if (d === 'carro') {
      g.fillRect(cx - 24, cy, 48, 10);
      g.beginPath();
      g.moveTo(cx - 14, cy);
      g.lineTo(cx - 7, cy - 9);
      g.lineTo(cx + 9, cy - 9);
      g.lineTo(cx + 17, cy);
      g.fill();
      g.fillStyle = '#111';
      for (const k of [-14, 14]) {
        g.beginPath();
        g.arc(cx + k, cy + 10, 5, 0, 7);
        g.fill();
      }
    } else if (d === 'bicho') {
      g.beginPath();
      g.ellipse(cx, cy, 15, 13, 0, 0, 7);
      g.fill();
      g.fillStyle = '#6a3a1a';
      g.beginPath();
      g.ellipse(cx - 15, cy - 1, 5, 12, 0.3, 0, 7);
      g.ellipse(cx + 15, cy - 1, 5, 12, -0.3, 0, 7);
      g.fill();
      g.fillStyle = '#111';
      for (const [dx, dy, q] of [[-5, -3, 2], [5, -3, 2], [0, 4, 3]]) {
        g.beginPath();
        g.arc(cx + dx, cy + dy, q, 0, 7);
        g.fill();
      }
    } else {
      for (let k = 0; k < 4; k++) {
        g.globalAlpha = 0.45 + k * 0.15;
        g.beginPath();
        g.moveTo(x, cy + 6 + k * 7);
        for (let q = 0; q <= 8; q++) g.lineTo(x + q * 8, cy + 6 + k * 7 + Math.sin(q * 1.3 + k) * 3);
        g.lineTo(x + w, y + h);
        g.lineTo(x, y + h);
        g.fill();
      }
      g.globalAlpha = 1;
      g.beginPath();
      g.moveTo(cx, cy - 22);
      g.lineTo(cx + 14, cy + 2);
      g.lineTo(cx, cy + 2);
      g.fill();
    }
    // o nome embaixo, em duas linhas
    const ps = t.split(' ');
    const meio = Math.ceil(ps.length / 2);
    texto(g, ps.slice(0, meio).join(' '), cx, y + h - 19, w - 6, 9, '#ffffff', '#000');
    texto(g, ps.slice(meio).join(' '), cx, y + h - 9, w - 6, 9, b, '#000');
    g.filter = 'none';
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillRect(x, y, 4, h);
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.restore();
  }
}
