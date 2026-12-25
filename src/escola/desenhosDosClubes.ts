import { GIZ, escreve, risca, type G } from './lousa';

/** Vulcão de papel machê: `k` é quanto a espuma já subiu (0 a 1) de uma altura de `n`; `alvo` é a faixa. */
export function vulcao(g: G, colheres: number, medidas: number, k: number, alvo: number): void {
  const n = Math.min(colheres, medidas);
  const y = (q: number) => 104 - q * 15;
  g.fillStyle = 'rgba(255,216,102,.28)';
  g.fillRect(150, y(alvo) - 8, 260, 16);
  escreve(g, 'até aqui', 455, y(alvo), 22, GIZ.amarelo);
  // espuma
  const sobe = n * k;
  if (sobe > 0.05) {
    g.fillStyle = '#ff8a5a';
    g.beginPath();
    g.roundRect(262, y(sobe), 36, 104 - y(sobe) + 14, 14);
    g.fill();
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      const f = (i * 0.37 + k * 2) % 1;
      g.arc(280 + Math.sin(i * 2.4) * 22, y(sobe) + f * (104 - y(sobe) + 8), 8 + (i % 4) * 2, 0, 7);
      g.fillStyle = i % 3 ? '#ffa878' : '#ffe0c8';
      g.fill();
    }
  }
  g.fillStyle = '#7a4a34';
  g.beginPath();
  g.moveTo(252, 106);
  g.lineTo(308, 106);
  g.quadraticCurveTo(340, 175, 400, 218);
  g.lineTo(160, 218);
  g.quadraticCurveTo(220, 175, 252, 106);
  g.fill();
  if (sobe > 0.3) {
    g.fillStyle = '#ff8a5a';
    for (const [x, h] of [[258, 40], [276, 62], [296, 48]]) (g.beginPath(), g.roundRect(x, 102, 11, h * k, 6), g.fill());
  }
  risca(g, [[215, 180], [235, 196]], '#5a3424', 4);
  risca(g, [[330, 170], [318, 190]], '#5a3424', 4);
  // o que já foi posto
  for (let i = 0; i < colheres; i++) (g.fillStyle = '#f7f4e3', g.beginPath(), g.arc(26 + (i % 4) * 28, 60 + Math.floor(i / 4) * 28, 11, 0, 7), g.fill());
  for (let i = 0; i < medidas; i++) (g.fillStyle = '#d9b45a', g.fillRect(16 + (i % 4) * 28, 146 + Math.floor(i / 4) * 32, 20, 24));
  escreve(g, `bicarbonato: ${colheres}`, 14, 32, 22, GIZ.branco, 'left');
  escreve(g, `vinagre: ${medidas}`, 14, 128, 22, GIZ.branco, 'left');
}

/** Pontas dos fios: 1 cima, 2 direita, 4 baixo, 8 esquerda. */
export const LADO = 66;
export function circuito(g: G, casas: number[], larg: number, aceso: boolean): void {
  const alt = casas.length / larg;
  const [x0, y0] = [280 - (larg * LADO) / 2, 115 - (alt * LADO) / 2];
  const cor = aceso ? GIZ.amarelo : '#c8d0cc';
  for (let j = 0; j < alt; j++) for (let i = 0; i < larg; i++) {
    const [x, y] = [x0 + (i + 0.5) * LADO, y0 + (j + 0.5) * LADO];
    const c = casas[j * larg + i];
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.lineWidth = 2;
    g.strokeRect(x - LADO / 2 + 2, y - LADO / 2 + 2, LADO - 4, LADO - 4);
    for (const [b, dx, dy] of [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]]) if (c & b) risca(g, [[x, y], [x + (dx * LADO) / 2, y + (dy * LADO) / 2]], cor, 8);
    const meio = Math.floor(larg / 2);
    if (i === meio && j === alt - 1) {
      // a pilha
      g.fillStyle = '#d8323a';
      g.fillRect(x - 24, y - 12, 26, 24);
      g.fillStyle = '#23272b';
      g.fillRect(x + 2, y - 12, 20, 24);
      g.fillStyle = '#e8d08a';
      g.fillRect(x - 29, y - 6, 5, 12);
      escreve(g, '+', x - 11, y, 22, '#ffffff');
      escreve(g, '−', x + 12, y, 22, '#ffffff');
    } else if (i === meio && !j) {
      g.beginPath();
      g.arc(x, y, aceso ? 27 : 19, 0, 7);
      g.fillStyle = aceso ? 'rgba(255,230,120,.4)' : 'rgba(255,255,255,.12)';
      g.fill();
      g.beginPath();
      g.arc(x, y, 17, 0, 7);
      g.fillStyle = aceso ? '#fff0a0' : '#4a5a55';
      g.fill();
      g.strokeStyle = GIZ.branco;
      g.lineWidth = 3;
      g.stroke();
      risca(g, [[x - 8, y + 5], [x - 3, y - 6], [x + 3, y + 5], [x + 8, y - 6]], aceso ? '#d87a1a' : '#9aa5a0', 2.5);
    }
  }
}

/** Garrafa de cabeça para baixo com `agua` (0 a 1). */
export function garrafa(g: G, x: number, y: number, agua: number, fogo: boolean, k = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  if (fogo) {
    g.fillStyle = '#9ad4ff';
    for (let i = 0; i < 9; i++) (g.beginPath(), g.arc(Math.sin(i * 2.1) * (4 + i), 66 + i * 9, 7 - i * 0.4, 0, 7), g.fill());
  }
  const corpo = () => {
    g.beginPath();
    g.moveTo(-9, 62);
    g.lineTo(-9, 48);
    g.quadraticCurveTo(-26, 36, -26, 18);
    g.lineTo(-26, -38);
    g.quadraticCurveTo(0, -78, 26, -38);
    g.lineTo(26, 18);
    g.quadraticCurveTo(26, 36, 9, 48);
    g.lineTo(9, 62);
    g.closePath();
  };
  corpo();
  g.fillStyle = 'rgba(200,240,220,.25)';
  g.fill();
  g.save();
  corpo();
  g.clip();
  g.fillStyle = '#5fb4ff';
  g.fillRect(-30, 62 - agua * 105, 60, 110);
  g.restore();
  corpo();
  g.strokeStyle = GIZ.branco;
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = '#e8463a';
  for (const s of [-1, 1]) (g.beginPath(), g.moveTo(s * 26, 4), g.lineTo(s * 46, 44), g.lineTo(s * 24, 28), g.fill());
  g.restore();
}
/** Altura (m) que o foguete alcança: um terço de água é o melhor. */
export const alcance = (agua: number, pressao: number): number => 80 * pressao * Math.max(0, 1 - ((agua - 0.33) / 0.5) ** 2);
/** O pátio com a régua de metros, a nuvem no alvo e o foguete em `alto` (nulo: ainda no chão). */
export function foguete(g: G, agua: number, pressao: number, alvo: number, alto: number | null): void {
  const y = (m: number) => 200 - m * 2.15;
  g.fillStyle = '#3f7a50';
  g.fillRect(200, 204, 360, 26);
  for (let m = 0; m <= 80; m += 20) (risca(g, [[214, y(m)], [228, y(m)]], GIZ.branco, 3), escreve(g, `${m}`, 206, y(m), 18, GIZ.branco, 'right'));
  risca(g, [[221, y(0)], [221, y(84)]], GIZ.branco, 3);
  g.fillStyle = 'rgba(255,255,255,.9)';
  for (const [dx, r] of [[-34, 11], [-14, 15], [10, 16], [32, 11]]) (g.beginPath(), g.arc(400 + dx, y(alvo), r, 0, 7), g.fill());
  escreve(g, `${alvo} m`, 400, y(alvo), 20, '#2a4a5a');
  garrafa(g, 320, (alto === null ? y(0) : y(alto)) - 22, agua, alto !== null && alto > 1, 0.42);
  // de perto, para ver a água
  garrafa(g, 74, 88, agua, false, 1.05);
  escreve(g, `água ${Math.round(agua * 100)}%`, 74, 176, 22, GIZ.azul);
  escreve(g, `pressão ${Math.round(pressao * 100)}%`, 74, 204, 22, GIZ.amarelo);
}
