// Pinta as placas da cidade numa imagem só (public/mapa/letreiros.webp) e completa o
// src/world/city/letreiros.json com o lugar de cada uma. Rode depois do letreiros.py.
//
//   NODE_PATH=$(npm root -g) node letreiros.cjs [pasta para as fotos de conferência]
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const RAIZ = path.join(__dirname, '..', '..');
const fontes = ['Lobster', 'Anton', 'Alfa', 'Titan', 'Bowlby', 'Passion', 'Marker', 'Oswald', 'Yellowtail'];

/** Roda dentro do navegador: desenha tudo e devolve a imagem e os lugares. */
async function pinta({ artes, bandeiras, toldos }) {
  await Promise.all([...document.fonts].map((f) => f.load()));
  const L = 2048;
  const FOLGA = 4;
  const rnd = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const hash = (s) => [...s].reduce((h, q) => (Math.imul(h, 31) + q.charCodeAt(0)) >>> 0, 7);
  const S = 3; // desenha 3 vezes maior e encolhe: contorno limpo

  // ---------------------------------------------------------------- desenhos
  /** Desenho simples numa caixa de 100 × 100, de pincel (cor a) com detalhe (cor b). */
  function desenho(g, nome, x, y, t, a, b) {
    g.save();
    g.translate(x, y);
    g.scale(t / 100, t / 100);
    g.lineJoin = g.lineCap = 'round';
    g.fillStyle = a;
    g.strokeStyle = a;
    g.lineWidth = 9;
    const p = (f) => { g.beginPath(); f(); g.fill(); };
    const l = (f, w = 9, c = a) => { g.beginPath(); f(); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
    const c = (px, py, r, cor = a) => { g.fillStyle = cor; p(() => g.arc(px, py, r, 0, 7)); g.fillStyle = a; };
    const r = (px, py, w, h, cor = a) => { g.fillStyle = cor; g.fillRect(px, py, w, h); g.fillStyle = a; };
    const D = {
      cruz: () => { r(36, 8, 28, 84); r(8, 36, 84, 28); },
      cruzeiro: () => { r(43, 6, 14, 88); r(20, 28, 60, 14); },
      pao: () => { p(() => g.ellipse(50, 56, 44, 25, -0.25, 0, 7)); for (const i of [-1, 0, 1]) l(() => { g.moveTo(44 + i * 24, 40 - i * 6); g.lineTo(58 + i * 24, 66 - i * 6); }, 6, b); },
      cesta: () => { p(() => { g.moveTo(8, 40); g.lineTo(92, 40); g.lineTo(80, 90); g.lineTo(20, 90); }); l(() => g.arc(50, 42, 30, Math.PI, 0), 7); for (const i of [32, 50, 68]) l(() => { g.moveTo(i, 50); g.lineTo(i, 80); }, 5, b); },
      copo: () => { p(() => { g.moveTo(22, 28); g.lineTo(68, 28); g.lineTo(64, 92); g.lineTo(26, 92); }); l(() => g.arc(68, 56, 17, -1.4, 1.4), 8); r(30, 48, 30, 36, b); for (const [q, w] of [[28, 24], [44, 16], [60, 24]]) c(q, w, 12); },
      tesoura: () => { l(() => { g.moveTo(20, 10); g.lineTo(66, 66); g.moveTo(80, 10); g.lineTo(34, 66); }, 10); l(() => g.arc(26, 77, 13, 0, 7), 8); l(() => g.arc(74, 77, 13, 0, 7), 8); },
      micro: () => { r(14, 12, 72, 52); r(22, 20, 56, 36, b); r(40, 64, 20, 10); r(10, 76, 80, 14); },
      tv: () => { r(8, 26, 84, 60); r(17, 35, 52, 42, b); c(80, 44, 4, b); c(80, 58, 4, b); l(() => { g.moveTo(34, 6); g.lineTo(50, 26); g.lineTo(68, 6); }, 5); },
      pneu: () => { c(50, 50, 43); c(50, 50, 25, b); c(50, 50, 16); c(50, 50, 6, b); },
      chaveinglesa: () => { l(() => { g.moveTo(26, 78); g.lineTo(64, 36); }, 16); l(() => g.arc(73, 26, 15, -0.2, 4.4), 12); c(24, 80, 5, b); },
      chave: () => { l(() => g.arc(28, 50, 18, 0, 7), 11); l(() => { g.moveTo(46, 50); g.lineTo(92, 50); g.moveTo(90, 50); g.lineTo(90, 68); g.moveTo(74, 50); g.lineTo(74, 64); }, 10); },
      filme: () => { r(8, 22, 84, 56); for (let i = 0; i < 6; i++) { r(13 + i * 13.5, 27, 7, 8, b); r(13 + i * 13.5, 65, 7, 8, b); } g.fillStyle = b; p(() => { g.moveTo(42, 39); g.lineTo(62, 50); g.lineTo(42, 61); }); },
      camisa: () => p(() => { g.moveTo(30, 12); g.quadraticCurveTo(50, 28, 70, 12); g.lineTo(96, 32); g.lineTo(82, 50); g.lineTo(74, 44); g.lineTo(74, 90); g.lineTo(26, 90); g.lineTo(26, 44); g.lineTo(18, 50); g.lineTo(4, 32); }),
      sapato: () => { p(() => { g.moveTo(8, 34); g.lineTo(40, 34); g.quadraticCurveTo(52, 56, 88, 58); g.quadraticCurveTo(98, 62, 95, 74); g.lineTo(8, 74); }); r(8, 77, 88, 8, b); },
      trevo: () => { for (const [q, w] of [[34, 32], [66, 32], [34, 60], [66, 60]]) c(q, w, 19); l(() => { g.moveTo(50, 50); g.quadraticCurveTo(52, 80, 66, 94); }, 7); },
      sorvete: () => { c(50, 34, 26); c(32, 46, 13); c(68, 46, 13); p(() => { g.moveTo(26, 60); g.lineTo(74, 60); g.lineTo(50, 99); }); l(() => { g.moveTo(26, 58); g.lineTo(74, 58); }, 4, b); l(() => { g.moveTo(40, 64); g.lineTo(58, 82); g.moveTo(60, 64); g.lineTo(42, 82); }, 3, b); },
      boi: () => { p(() => { g.moveTo(26, 34); g.lineTo(74, 34); g.lineTo(64, 90); g.lineTo(36, 90); }); l(() => { g.moveTo(26, 34); g.quadraticCurveTo(2, 34, 6, 10); g.moveTo(74, 34); g.quadraticCurveTo(98, 34, 94, 10); }, 9); c(38, 50, 5, b); c(62, 50, 5, b); r(40, 74, 20, 7, b); },
      frango: () => { p(() => g.ellipse(46, 60, 32, 25, 0, 0, 7)); c(74, 32, 14); g.fillStyle = b; p(() => { g.moveTo(86, 30); g.lineTo(98, 36); g.lineTo(86, 40); }); l(() => { g.moveTo(40, 84); g.lineTo(40, 96); g.moveTo(56, 84); g.lineTo(56, 96); }, 5); p(() => { g.moveTo(18, 56); g.lineTo(4, 30); g.lineTo(34, 42); }); },
      peixe: () => { p(() => g.ellipse(44, 50, 38, 22, 0, 0, 7)); p(() => { g.moveTo(74, 50); g.lineTo(97, 26); g.lineTo(97, 74); }); c(24, 44, 5, b); l(() => g.arc(30, 50, 18, -0.8, 0.8), 4, b); },
      caranguejo: () => { p(() => g.ellipse(50, 60, 30, 20, 0, 0, 7)); for (const s of [-1, 1]) { l(() => { g.moveTo(50 + s * 26, 50); g.quadraticCurveTo(50 + s * 46, 40, 50 + s * 36, 22); }, 8); c(50 + s * 34, 20, 11); for (const i of [0, 1, 2]) l(() => { g.moveTo(50 + s * 22, 66 + i * 5); g.lineTo(50 + s * 44, 72 + i * 9); }, 5); c(50 + s * 10, 42, 5); } },
      pizza: () => { p(() => { g.moveTo(8, 24); g.quadraticCurveTo(50, 2, 92, 24); g.lineTo(50, 96); }); c(38, 34, 8, b); c(62, 36, 8, b); c(50, 62, 8, b); },
      prato: () => { c(50, 52, 34); c(50, 52, 23, b); c(50, 52, 17); l(() => { g.moveTo(6, 16); g.lineTo(6, 88); g.moveTo(94, 16); g.lineTo(94, 88); }, 7); },
      livro: () => { p(() => { g.moveTo(50, 26); g.quadraticCurveTo(28, 10, 6, 20); g.lineTo(6, 82); g.quadraticCurveTo(28, 72, 50, 88); g.quadraticCurveTo(72, 72, 94, 82); g.lineTo(94, 20); g.quadraticCurveTo(72, 10, 50, 26); }); l(() => { g.moveTo(50, 28); g.lineTo(50, 84); }, 5, b); },
      cifrao: () => { c(50, 50, 44); g.fillStyle = b; g.font = '78px Bowlby'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 50, 55); },
      tijolo: () => { for (const [q, w] of [[6, 20], [52, 20], [-17, 42], [29, 42], [75, 42], [6, 64], [52, 64]]) r(Math.max(4, q), w, Math.min(96, q + 42) - Math.max(4, q), 18); },
      botijao: () => { p(() => g.roundRect(22, 30, 56, 62, 18)); r(32, 12, 36, 10); r(34, 18, 7, 16); r(59, 18, 7, 16); r(22, 58, 56, 6, b); },
      engrenagem: () => { for (let i = 0; i < 8; i++) { g.save(); g.translate(50, 50); g.rotate((i * Math.PI) / 4); g.fillRect(-9, -46, 18, 22); g.restore(); } c(50, 50, 32); c(50, 50, 14, b); },
      cama: () => { r(6, 22, 9, 64); r(85, 46, 9, 40); r(6, 60, 88, 14); p(() => g.roundRect(20, 42, 24, 16, 6)); p(() => g.roundRect(48, 44, 36, 16, 5)); },
      escudo: () => { p(() => { g.moveTo(50, 4); g.lineTo(90, 18); g.quadraticCurveTo(92, 70, 50, 97); g.quadraticCurveTo(8, 70, 10, 18); }); estrela(50, 48, 26, b); },
      fogo: () => { p(() => { g.moveTo(52, 2); g.quadraticCurveTo(92, 40, 80, 72); g.quadraticCurveTo(70, 98, 48, 96); g.quadraticCurveTo(14, 92, 20, 58); g.quadraticCurveTo(24, 40, 34, 34); g.quadraticCurveTo(36, 50, 46, 50); g.quadraticCurveTo(60, 32, 52, 2); }); g.fillStyle = b; p(() => { g.moveTo(52, 56); g.quadraticCurveTo(70, 76, 50, 90); g.quadraticCurveTo(32, 82, 52, 56); }); },
      gota: () => { p(() => { g.moveTo(50, 4); g.quadraticCurveTo(84, 50, 80, 68); g.arc(50, 66, 30, 0, Math.PI); g.quadraticCurveTo(18, 48, 50, 4); }); l(() => g.arc(50, 66, 18, 1.8, 3), 6, b); },
      onibus: () => { p(() => g.roundRect(4, 20, 92, 56, 9)); for (const i of [0, 1, 2, 3]) r(11 + i * 20, 30, 16, 18, b); c(26, 78, 11); c(74, 78, 11); c(26, 78, 5, b); c(74, 78, 5, b); },
      presente: () => { r(12, 42, 76, 50); r(6, 28, 88, 18); r(43, 28, 14, 64, b); l(() => { g.arc(36, 18, 11, 0.4, 5.6); g.moveTo(64, 28); g.arc(64, 18, 11, 2.8, 8.2); }, 6); },
      disco: () => { c(50, 50, 45); for (const q of [35, 27]) l(() => g.arc(50, 50, q, 0, 7), 2.5, b); c(50, 50, 16, b); c(50, 50, 4); },
      trigo: () => { l(() => { g.moveTo(50, 96); g.lineTo(50, 14); }, 5); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) p(() => g.ellipse(50 + s * 14, 24 + i * 17, 13, 6, s * -0.7, 0, 7)); c(50, 10, 6); },
      agulha: () => { p(() => g.roundRect(18, 14, 40, 12, 4)); p(() => g.roundRect(18, 74, 40, 12, 4)); r(24, 26, 28, 48); for (const i of [34, 44, 54, 64]) l(() => { g.moveTo(24, i); g.lineTo(52, i - 5); }, 3, b); l(() => { g.moveTo(86, 8); g.lineTo(72, 92); }, 5); },
      espeto: () => { l(() => { g.moveTo(8, 92); g.lineTo(92, 8); }, 5); for (const i of [0, 1, 2]) { g.save(); g.translate(34 + i * 18, 66 - i * 18); g.rotate(-Math.PI / 4); p(() => g.roundRect(-9, -15, 18, 30, 5)); g.restore(); } },
      pata: () => { p(() => g.ellipse(50, 66, 25, 20, 0, 0, 7)); for (const [q, w] of [[18, 44], [38, 24], [62, 24], [82, 44]]) p(() => g.ellipse(q, w, 9, 13, 0, 0, 7)); },
      bici: () => { l(() => g.arc(24, 66, 19, 0, 7), 6); l(() => g.arc(76, 66, 19, 0, 7), 6); l(() => { g.moveTo(24, 66); g.lineTo(38, 34); g.lineTo(66, 34); g.lineTo(76, 66); g.moveTo(38, 34); g.lineTo(50, 66); g.lineTo(66, 34); g.moveTo(24, 66); g.lineTo(50, 66); g.moveTo(32, 26); g.lineTo(44, 26); g.moveTo(66, 34); g.lineTo(62, 22); g.lineTo(74, 20); }, 6); },
      fruta: () => { c(34, 62, 25); c(68, 66, 22); l(() => { g.moveTo(34, 38); g.quadraticCurveTo(44, 16, 62, 12); g.moveTo(68, 44); g.quadraticCurveTo(62, 26, 62, 12); }, 5); p(() => g.ellipse(80, 16, 15, 7, 0.3, 0, 7)); },
      vidro: () => { l(() => g.rect(16, 12, 68, 76), 9); l(() => { g.moveTo(34, 60); g.lineTo(62, 28); g.moveTo(44, 72); g.lineTo(70, 44); }, 6); },
      bigorna: () => { p(() => { g.moveTo(4, 28); g.lineTo(90, 28); g.lineTo(90, 42); g.quadraticCurveTo(64, 46, 62, 62); g.lineTo(74, 80); g.lineTo(26, 80); g.lineTo(38, 62); g.quadraticCurveTo(36, 48, 4, 28); }); },
      cadeira: () => { p(() => g.roundRect(14, 34, 72, 26, 8)); p(() => g.roundRect(4, 48, 16, 32, 6)); p(() => g.roundRect(80, 48, 16, 32, 6)); r(16, 62, 68, 16); r(14, 78, 8, 10); r(78, 78, 8, 10); },
      rede: () => { l(() => { g.moveTo(6, 14); g.quadraticCurveTo(50, 96, 94, 14); }, 9); p(() => { g.moveTo(18, 32); g.quadraticCurveTo(50, 88, 82, 32); g.quadraticCurveTo(50, 58, 18, 32); }); for (let i = 0; i < 6; i++) l(() => { g.moveTo(28 + i * 9, 66 - Math.abs(i - 2.5) * 5); g.lineTo(28 + i * 9, 82 - Math.abs(i - 2.5) * 5); }, 3); },
      fone: () => { p(() => g.roundRect(30, 14, 40, 78, 9)); r(37, 24, 26, 24, b); r(58, 2, 7, 14); for (let i = 0; i < 9; i++) r(37 + (i % 3) * 9.5, 55 + Math.floor(i / 3) * 10, 6, 6, b); },
      balde: () => { p(() => { g.moveTo(14, 34); g.lineTo(86, 34); g.lineTo(74, 94); g.lineTo(26, 94); }); l(() => g.arc(50, 36, 34, Math.PI, 0), 5); r(20, 44, 60, 5, b); },
      raio: () => p(() => { g.moveTo(58, 2); g.lineTo(16, 56); g.lineTo(46, 56); g.lineTo(36, 98); g.lineTo(84, 38); g.lineTo(52, 38); }),
      folha: () => { p(() => { g.moveTo(14, 90); g.quadraticCurveTo(4, 22, 90, 10); g.quadraticCurveTo(88, 84, 14, 90); }); l(() => { g.moveTo(16, 88); g.quadraticCurveTo(44, 56, 70, 32); }, 5, b); },
      oculos: () => { l(() => g.arc(26, 54, 19, 0, 7), 8); l(() => g.arc(74, 54, 19, 0, 7), 8); l(() => { g.moveTo(45, 50); g.quadraticCurveTo(50, 44, 55, 50); g.moveTo(7, 50); g.lineTo(2, 32); g.moveTo(93, 50); g.lineTo(98, 32); }, 7); },
      relogio: () => { c(50, 50, 44); c(50, 50, 34, b); l(() => { g.moveTo(50, 26); g.lineTo(50, 50); g.lineTo(68, 60); }, 7); },
      foto: () => { p(() => g.roundRect(6, 28, 88, 58, 9)); r(32, 16, 34, 16); c(50, 57, 21, b); c(50, 57, 13); r(76, 36, 10, 8, b); },
      dente: () => p(() => { g.moveTo(20, 18); g.quadraticCurveTo(50, 28, 80, 18); g.quadraticCurveTo(98, 40, 78, 62); g.quadraticCurveTo(76, 96, 66, 94); g.quadraticCurveTo(58, 64, 50, 64); g.quadraticCurveTo(42, 64, 34, 94); g.quadraticCurveTo(24, 96, 22, 62); g.quadraticCurveTo(2, 40, 20, 18); }),
      joia: () => { p(() => { g.moveTo(24, 14); g.lineTo(76, 14); g.lineTo(96, 40); g.lineTo(50, 94); g.lineTo(4, 40); }); l(() => { g.moveTo(8, 40); g.lineTo(92, 40); g.moveTo(34, 40); g.lineTo(50, 88); g.lineTo(66, 40); }, 4, b); },
      coqueiro: () => { l(() => { g.moveTo(44, 96); g.quadraticCurveTo(60, 66, 52, 36); }, 9); for (const [q, w, e, r2] of [[52, 34, 6, 40], [52, 34, 20, 8], [52, 34, 84, 10], [52, 34, 97, 42], [52, 34, 52, 4]]) l(() => { g.moveTo(q, w); g.quadraticCurveTo((q + e) / 2, Math.min(w, r2) - 12, e, r2); }, 9); c(46, 40, 6); c(58, 42, 6); },
      barco: () => { p(() => { g.moveTo(4, 68); g.lineTo(96, 68); g.quadraticCurveTo(84, 90, 70, 90); g.lineTo(26, 90); g.quadraticCurveTo(12, 90, 4, 68); }); p(() => { g.moveTo(48, 6); g.quadraticCurveTo(96, 34, 88, 60); g.lineTo(48, 60); }); r(42, 6, 5, 62); },
      caixa: () => { r(10, 32, 80, 58); p(() => { g.moveTo(10, 28); g.lineTo(24, 12); g.lineTo(76, 12); g.lineTo(90, 28); }); r(43, 12, 14, 34, b); },
      caminhao: () => { r(2, 22, 60, 48); p(() => { g.moveTo(66, 36); g.lineTo(84, 36); g.lineTo(98, 54); g.lineTo(98, 70); g.lineTo(66, 70); }); for (const q of [20, 46, 82]) { c(q, 74, 11); c(q, 74, 5, b); } },
      halter: () => { r(20, 45, 60, 10); r(12, 26, 14, 48); r(74, 26, 14, 48); r(2, 36, 9, 28); r(89, 36, 9, 28); },
      balanca: () => { r(46, 10, 8, 78); r(28, 86, 44, 8); r(12, 18, 76, 7); for (const q of [16, 84]) { l(() => { g.moveTo(q, 22); g.lineTo(q - 14, 54); g.moveTo(q, 22); g.lineTo(q + 14, 54); }, 4); p(() => g.arc(q, 54, 16, 0, Math.PI)); } },
      brasao: () => { p(() => { g.moveTo(12, 10); g.lineTo(88, 10); g.lineTo(88, 52); g.quadraticCurveTo(84, 82, 50, 96); g.quadraticCurveTo(16, 82, 12, 52); }); g.fillStyle = b; p(() => { g.moveTo(20, 56); g.quadraticCurveTo(38, 40, 50, 56); g.quadraticCurveTo(64, 70, 80, 54); g.quadraticCurveTo(74, 80, 50, 88); g.quadraticCurveTo(26, 78, 20, 56); }); c(50, 32, 11, b); },
      bola: () => { c(50, 50, 44); l(() => g.arc(50, 50, 40, 0, 7), 3, b); g.fillStyle = b; p(() => { for (let i = 0; i < 5; i++) g.lineTo(50 + 16 * Math.sin(i * 1.2566), 50 - 16 * Math.cos(i * 1.2566)); }); for (let i = 0; i < 5; i++) l(() => { g.moveTo(50 + 16 * Math.sin(i * 1.2566), 50 - 16 * Math.cos(i * 1.2566)); g.lineTo(50 + 40 * Math.sin(i * 1.2566), 50 - 40 * Math.cos(i * 1.2566)); }, 4, b); },
      olho: () => { p(() => { g.moveTo(2, 50); g.quadraticCurveTo(50, 2, 98, 50); g.quadraticCurveTo(50, 98, 2, 50); }); c(50, 50, 18, b); c(50, 50, 9); },
    };
    function estrela(px, py, r1, cor) {
      g.fillStyle = cor;
      p(() => { for (let i = 0; i < 10; i++) g.lineTo(px + (i % 2 ? r1 * 0.42 : r1) * Math.sin(i * 0.6283), py - (i % 2 ? r1 * 0.42 : r1) * Math.cos(i * 0.6283)); });
      g.fillStyle = a;
    }
    (D[nome] || (() => {}))();
    g.restore();
  }

  // ---------------------------------------------------------------- letras
  const mede = (g, t, f) => { g.font = f(100); return g.measureText(t).width / 100; };
  /** Melhor jeito de o nome caber: uma linha ou duas. Devolve [linhas, tamanho]. */
  function cabe(g, nome, f, w, h, esp = 1.0) {
    let melhor = [[nome], Math.min(h, w / mede(g, nome, f))];
    const ps = nome.split(' ');
    for (let i = 1; i < ps.length; i++) {
      const a = ps.slice(0, i).join(' ');
      const b = ps.slice(i).join(' ');
      if (/^(de|da|do|das|dos|e|a|São|Santa|Dona|Seu)$/i.test(ps[i - 1])) continue;
      const t = Math.min(h / 2 / esp, w / Math.max(mede(g, a, f), mede(g, b, f)));
      if (t > melhor[1] * 1.12) melhor = [[a, b], t];
    }
    return melhor;
  }
  /** Escreve com sombra, contorno e cor; `treme` = mão de pintor. */
  function escreve(g, t, f, tam, cx, cy, { cor, sombra, ds = 0.07, contorno, lc = 0.12, treme = 0, r }) {
    g.font = f(tam);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const m = g.measureText(t);
    const y0 = cy + (g.measureText('H').actualBoundingBoxAscent) / 2;
    const passo = (dx, dy, faz) => {
      if (!treme) return faz(t, cx - m.width / 2 + dx, y0 + dy);
      let x = cx - m.width / 2;
      const rr = rnd(r);
      for (const q of t) {
        const w = g.measureText(q).width;
        g.save();
        g.translate(x + w / 2 + dx, y0 + dy + (rr() - 0.5) * tam * treme);
        g.rotate((rr() - 0.5) * treme);
        faz(q, -w / 2, 0);
        g.restore();
        x += w;
      }
    };
    g.lineJoin = 'round';
    if (sombra) { g.fillStyle = sombra; for (let i = 1; i <= 4; i++) passo((tam * ds * i) / 4, (tam * ds * i) / 4, (q, x, y) => g.fillText(q, x, y)); }
    if (contorno) { g.strokeStyle = contorno; g.lineWidth = tam * lc; passo(0, 0, (q, x, y) => g.strokeText(q, x, y)); }
    g.fillStyle = cor;
    passo(0, 0, (q, x, y) => g.fillText(q, x, y));
  }

  /** Sujeira e tempo: escorrido, desbotado e manchas. */
  function tempo(g, w, h, r, k) {
    for (let i = 0; i < 10 * k; i++) {
      const x = r() * w;
      const gr = g.createLinearGradient(0, 0, 0, h * (0.3 + r() * 0.7));
      gr.addColorStop(0, `rgba(60,45,30,${0.16 * r() * k})`);
      gr.addColorStop(1, 'rgba(60,45,30,0)');
      g.fillStyle = gr;
      g.fillRect(x, 0, 2 + r() * w * 0.02, h);
    }
    for (let i = 0; i < 26 * k; i++) {
      const x = r() * w;
      const y = r() * h;
      const R = h * (0.1 + r() * 0.5);
      const tom = r() < 0.5 ? '255,250,235' : '70,55,40';
      const gr = g.createRadialGradient(x, y, 0, x, y, R);
      gr.addColorStop(0, `rgba(${tom},${0.13 * r()})`);
      gr.addColorStop(1, `rgba(${tom},0)`);
      g.fillStyle = gr;
      g.fillRect(x - R, y - R, R * 2, R * 2);
    }
    const gr = g.createLinearGradient(0, h * 0.75, 0, h);
    gr.addColorStop(0, 'rgba(70,50,35,0)');
    gr.addColorStop(1, `rgba(70,50,35,${0.22 * k})`);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }

  const F = {
    titan: (t) => `${t}px Titan`, passion: (t) => `${t * 1.12}px Passion`, lobster: (t) => `${t}px Lobster`, alfa: (t) => `${t * 0.92}px Alfa`,
    bowlby: (t) => `${t * 0.9}px Bowlby`, anton: (t) => `${t * 0.95}px Anton`, oswald: (t) => `${t}px Oswald`, yellow: (t) => `${t * 1.1}px Yellowtail`, marker: (t) => `${t * 0.95}px Marker`,
  };

  function placa(a) {
    const w = (a.grande ? 512 : 320) * S;
    const h = (a.grande ? 96 : 60) * S;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    const seed = hash(a.nome + a.estilo);
    const r = rnd(seed);
    const um = (l) => l[Math.floor(r() * l.length)];
    const u = h / 60;
    let fundo;
    if (a.estilo === 'pintado') {
      // [fundo, letra, sombra, faixa, letra da faixa]
      const [bg, cor, som, faixa, lf] = um([
        ['#f4efdf', '#c8281f', '#1f3f8f', '#1f3f8f', '#fff6dc'], ['#f4efdf', '#1d4aa0', '#e0b22a', '#c8281f', '#fff6dc'], ['#f2c531', '#c8281f', '#3a1a12', '#1f3f8f', '#ffe98a'],
        ['#f2c531', '#1f3f8f', '#fff6dc', '#c8281f', '#fff6dc'], ['#2456a8', '#ffd83d', '#a81f1a', '#f4efdf', '#2456a8'], ['#1f7a45', '#fff6dc', '#0d3a20', '#f2c531', '#1f5a35'],
        ['#c8281f', '#ffe14a', '#4a0f0b', '#f4efdf', '#c8281f'], ['#58b5c4', '#c8281f', '#fff6dc', '#1f3f8f', '#fff6dc'], ['#ef8f2f', '#1f3f8f', '#fff6dc', '#1f3f8f', '#ffe98a'], ['#f4efdf', '#1f7a45', '#e0b22a', '#1f7a45', '#fff6dc'],
      ]);
      fundo = bg;
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      const f = F[um(['titan', 'passion', 'lobster', 'alfa', 'bowlby', 'lobster', 'passion'])];
      const hf = a.sub ? 14 * u : 0;
      if (hf) { g.fillStyle = faixa; g.beginPath(); g.moveTo(0, h - hf); for (let i = 0; i <= 8; i++) g.lineTo((i / 8) * w, h - hf + (r() - 0.5) * 1.6 * u); g.lineTo(w, h); g.lineTo(0, h); g.fill(); }
      const ti = 36 * u;
      const esq = r() < 0.6;
      const dois = r() < 0.35 && a.nome.length < 16;
      desenho(g, a.desenho, esq ? 7 * u : w - ti - 7 * u, (h - hf - ti) / 2, ti, cor, bg);
      if (dois) desenho(g, a.desenho, esq ? w - ti - 7 * u : 7 * u, (h - hf - ti) / 2, ti, cor, bg);
      const x0 = esq || dois ? ti + 14 * u : 8 * u;
      const x1 = !esq || dois ? w - ti - 14 * u : w - 8 * u;
      const [ls, t] = cabe(g, a.nome, f, (x1 - x0) * 0.98, (h - hf) * 0.8, 1.02);
      ls.forEach((l, i) => escreve(g, l, f, t, (x0 + x1) / 2, (h - hf) / 2 + (i - (ls.length - 1) / 2) * t * 0.98, { cor, sombra: som, ds: 0.075, treme: f === F.lobster ? 0 : 0.035, r: seed + i }));
      if (hf) escreve(g, a.sub, F.marker, Math.min(10.5 * u, (w * 0.94) / mede(g, a.sub, F.marker)), w / 2, h - hf / 2, { cor: lf });
      tempo(g, w, h, r, 1);
    } else if (a.estilo === 'acrilico') {
      const [bg, bg2, cor, cont, faixa, lf] = um([
        ['#d3221c', '#a81511', '#ffffff', '#5e0b08', '#ffd21f', '#7a100c'], ['#1c4fa8', '#123676', '#ffffff', '#0b2350', '#ffd21f', '#123676'], ['#ffd21f', '#f2b400', '#c61d18', '#ffffff', '#c61d18', '#ffffff'],
        ['#ffffff', '#e8ecef', '#1c4fa8', '#ffffff', '#c61d18', '#ffffff'], ['#12824a', '#0c5f35', '#ffffff', '#06351d', '#ffd21f', '#0c5f35'], ['#ef6a1a', '#d1500a', '#ffffff', '#7a2c02', '#ffffff', '#d1500a'],
        ['#ffffff', '#eceff1', '#c61d18', '#ffffff', '#1c4fa8', '#ffffff'], ['#6b2a86', '#4c1a62', '#ffe14a', '#2d0c3c', '#ffffff', '#4c1a62'], ['#0e8fa0', '#086c79', '#ffffff', '#04444d', '#ffd21f', '#086c79'], ['#23272b', '#111315', '#ffd21f', '#000000', '#c61d18', '#ffffff'],
      ]);
      fundo = bg;
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, bg);
      gr.addColorStop(1, bg2);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      const f = F[um(['anton', 'bowlby', 'oswald', 'passion', 'yellow', 'anton', 'titan'])];
      const hf = a.sub ? 13 * u : 0;
      if (hf) { g.fillStyle = faixa; g.fillRect(0, h - hf - 2 * u, w, hf); }
      const ti = 34 * u;
      const cy = (h - hf) / 2;
      g.fillStyle = faixa;
      g.beginPath();
      g.arc(26 * u, cy, 21 * u, 0, 7);
      g.fill();
      desenho(g, a.desenho, 26 * u - (ti * 0.8) / 2, cy - (ti * 0.8) / 2, ti * 0.8, lf, faixa);
      const x0 = 52 * u;
      const x1 = w - 9 * u;
      const cx = (x0 + x1) / 2;
      const alto = f === F.yellow ? a.nome : a.nome.toUpperCase();
      const [ls, t] = cabe(g, alto, f, (x1 - x0) * 0.97, (h - hf) * 0.82, 1.06);
      ls.forEach((l, i) => escreve(g, l, f, t, cx, cy + 1 * u + (i - (ls.length - 1) / 2) * t * 1.02, { cor, contorno: cont === '#ffffff' && bg !== '#ffd21f' ? null : cont, lc: 0.14, sombra: cont === '#ffffff' ? 'rgba(0,0,0,0.25)' : null, ds: 0.05 }));
      if (hf) escreve(g, a.sub, F.oswald, Math.min(9.6 * u, (w * 0.94) / mede(g, a.sub, F.oswald)), w / 2, h - hf / 2 - 2 * u, { cor: lf });
      // brilho do plástico e moldura de alumínio
      const br = g.createLinearGradient(0, 0, 0, h);
      br.addColorStop(0, 'rgba(255,255,255,0.28)');
      br.addColorStop(0.35, 'rgba(255,255,255,0.04)');
      br.addColorStop(1, 'rgba(0,0,0,0.1)');
      g.fillStyle = br;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#a9aeb2';
      g.lineWidth = 3 * u;
      g.strokeRect(1 * u, 1 * u, w - 2 * u, h - 2 * u);
      tempo(g, w, h, r, 0.35);
    } else if (a.estilo === 'fabrica') {
      const [bg, cor, faixa] = um([['#1b4f9c', '#ffffff', '#e8b71d'], ['#eef1f3', '#1b4f9c', '#c8281f'], ['#eef1f3', '#14633a', '#e8b71d'], ['#1b4f9c', '#ffffff', '#d9dde0'], ['#eef1f3', '#1b4f9c', '#1b4f9c'], ['#c8281f', '#ffffff', '#ffffff']]);
      fundo = bg;
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = faixa;
      g.fillRect(0, h - 7 * u, w, 4 * u);
      desenho(g, a.desenho, 8 * u, 7 * u, 40 * u, cor, bg);
      const x0 = 54 * u;
      const x1 = w - 10 * u;
      const hs = a.sub ? 11 * u : 0;
      const alto = a.nome.toUpperCase();
      const [ls, t] = cabe(g, alto, F.anton, (x1 - x0) * 0.95, (h - 8 * u - hs) * 0.86, 1.05);
      g.save();
      g.transform(1, 0, -0.1, 1, h * 0.05, 0);
      ls.forEach((l, i) => escreve(g, l, F.anton, t, (x0 + x1) / 2, (h - 8 * u - hs) / 2 + 1 * u + (i - (ls.length - 1) / 2) * t * 1.03, { cor }));
      g.restore();
      if (hs) escreve(g, a.sub.toUpperCase(), F.oswald, Math.min(8.4 * u, ((x1 - x0) * 0.95) / mede(g, a.sub.toUpperCase(), F.oswald)), (x0 + x1) / 2, h - 8 * u - hs / 2, { cor });
      tempo(g, w, h, r, 0.8);
    } else if (a.estilo === 'oficial') {
      const tom = a.desenho === 'cruz' ? ['#0f7a43', '#d3221c'] : a.desenho === 'escudo' ? ['#152f63', '#caa21c'] : a.desenho === 'fogo' ? ['#b3140f', '#f0a81c'] : a.desenho === 'balanca' || a.desenho === 'cruzeiro' ? ['#3a3f45', '#8a6b2c'] : a.desenho === 'onibus' ? ['#152f63', '#e8b71d'] : ['#17509e', '#1f8f4c'];
      fundo = '#f5f6f4';
      g.fillStyle = fundo;
      g.fillRect(0, 0, w, h);
      g.fillStyle = tom[0];
      g.fillRect(0, 0, w, 5 * u);
      g.fillRect(0, h - 5 * u, w, 5 * u);
      g.fillStyle = tom[1];
      g.fillRect(0, h - 8 * u, w, 3 * u);
      const ti = 40 * u;
      desenho(g, a.desenho, 8 * u, 8 * u, ti, a.desenho === 'cruz' ? tom[1] : tom[0], a.desenho === 'cruz' ? '#fff' : a.desenho === 'escudo' || a.desenho === 'fogo' ? tom[1] : '#f5f6f4');
      const x0 = 54 * u;
      const x1 = w - 8 * u;
      const hs = a.sub ? 11 * u : 0;
      const y0 = 5 * u;
      const y1 = h - 8 * u - hs;
      const alto = a.nome.toUpperCase();
      const [ls, t] = cabe(g, alto, F.oswald, (x1 - x0) * 0.97, (y1 - y0) * 0.86, 1.04);
      ls.forEach((l, i) => escreve(g, l, F.oswald, t, (x0 + x1) / 2, (y0 + y1) / 2 + 1 * u + (i - (ls.length - 1) / 2) * t * 1.0, { cor: tom[0] }));
      if (hs) escreve(g, a.sub, F.oswald, Math.min(8.8 * u, ((x1 - x0) * 0.95) / mede(g, a.sub, F.oswald)), (x0 + x1) / 2, y1 + hs / 2 - 1 * u, { cor: '#4a5056' });
      tempo(g, w, h, r, 0.45);
    } else if (a.estilo === 'madeira' || a.estilo === 'turismo') {
      const tur = a.estilo === 'turismo';
      fundo = tur ? '#6a3d20' : '#7a5231';
      g.fillStyle = fundo;
      g.fillRect(0, 0, w, h);
      if (!tur) {
        for (let i = 0; i < 3; i++) {
          const k = 0.86 + r() * 0.26;
          g.fillStyle = `rgb(${122 * k},${82 * k},${49 * k})`;
          g.fillRect(0, (i * h) / 3, w, h / 3);
          for (let j = 0; j < 26; j++) { g.strokeStyle = `rgba(48,28,14,${0.1 + r() * 0.2})`; g.lineWidth = u * (0.3 + r() * 0.8); const y = (i * h) / 3 + (r() * h) / 3; g.beginPath(); g.moveTo(r() * w * 0.5, y); g.bezierCurveTo(w * 0.4, y + (r() - 0.5) * 4 * u, w * 0.7, y + (r() - 0.5) * 4 * u, w * (0.6 + r() * 0.4), y); g.stroke(); }
          g.fillStyle = 'rgba(30,16,8,0.65)';
          g.fillRect(0, ((i + 1) * h) / 3 - 0.8 * u, w, 1.2 * u);
        }
      } else { g.strokeStyle = '#fff'; g.lineWidth = 1.6 * u; g.strokeRect(3 * u, 3 * u, w - 6 * u, h - 6 * u); }
      const cor = tur ? '#ffffff' : um(['#fff0c9', '#fff0c9', '#ffd95a', '#ffffff']);
      const f = tur ? F.oswald : F[um(['lobster', 'yellow', 'marker', 'lobster'])];
      desenho(g, a.desenho, 8 * u, (h - 38 * u) / 2, 38 * u, cor, fundo);
      const x0 = 52 * u;
      const x1 = w - 9 * u;
      const hs = a.sub ? 12 * u : 0;
      const [ls, t] = cabe(g, a.nome, f, (x1 - x0) * 0.97, (h - hs) * 0.78, 1.02);
      ls.forEach((l, i) => escreve(g, l, f, t, (x0 + x1) / 2, (h - hs) / 2 + 2 * u + (i - (ls.length - 1) / 2) * t * 0.98, { cor, sombra: tur ? null : 'rgba(25,12,5,0.75)', ds: 0.06 }));
      if (hs) escreve(g, a.sub, tur ? F.oswald : F.marker, Math.min(9.4 * u, ((x1 - x0) * 0.95) / mede(g, a.sub, tur ? F.oswald : F.marker)), (x0 + x1) / 2, h - hs / 2 - 3 * u, { cor });
      if (!tur) tempo(g, w, h, r, 0.5);
    } else {
      // anúncio pintado na parede: cal branca (ou amarela) com letra vermelha e azul
      const [bg, cor] = um([['#efe9d8', '#c8281f'], ['#efe9d8', '#1f3f8f'], ['#f0cf4a', '#1f3f8f'], ['#efe9d8', '#14633a'], ['#f0cf4a', '#c8281f']]);
      fundo = bg;
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      const f = a.nome.startsWith('NÃO') ? F.marker : F[um(['passion', 'titan', 'anton', 'alfa'])];
      const [ls, t] = cabe(g, a.nome, f, w * 0.92, h * 0.78, 1.05);
      ls.forEach((l, i) => escreve(g, l, f, t, w / 2, h / 2 + 1 * u + (i - (ls.length - 1) / 2) * t * 1.02, { cor: i && cor === '#c8281f' ? '#1f3f8f' : cor, treme: 0.05, r: seed + i }));
      tempo(g, w, h, r, 1.5);
    }
    return { c, w: w / S, h: h / S, fundo };
  }

  const tela = (w, h, faz) => {
    const c = document.createElement('canvas');
    c.width = w * S;
    c.height = h * S;
    const g = c.getContext('2d');
    g.scale(S, S);
    faz(g);
    return { c, w, h };
  };
  const bandeira = ([des, txt], i) => tela(96, 96, (g) => {
    const [bg, cor, fx] = [['#ffffff', '#c61d18', '#1c4fa8'], ['#ffd21f', '#1c4fa8', '#c61d18'], ['#c61d18', '#ffffff', '#ffd21f'], ['#1c4fa8', '#ffffff', '#ffd21f'], ['#ffffff', '#1c4fa8', '#c61d18']][i % 5];
    const verde = des === 'cruz';
    g.fillStyle = verde ? '#ffffff' : bg;
    g.fillRect(0, 0, 96, 96);
    desenho(g, des, 20, 7, 56, verde ? '#0f8f46' : cor, verde ? '#fff' : bg);
    g.fillStyle = verde ? '#0f8f46' : fx;
    g.fillRect(0, 68, 96, 28);
    escreve(g, txt, F.anton, Math.min(22, 84 / mede(g, txt, F.anton)), 48, 82, { cor: verde || fx !== '#ffd21f' ? '#ffffff' : '#7a100c' });
    g.strokeStyle = '#8f959a';
    g.lineWidth = 5;
    g.strokeRect(0, 0, 96, 96);
  });
  const TOLDO = [['#c8281f', '#f4efe2'], ['#1f7a45', '#f4efe2'], ['#2456a8', '#f4efe2'], ['#e0a21c', '#f4efe2'], ['#2456a8', '#e8c63a']];
  const toldo = (i) => tela(160, 40, (g) => {
    const [a, b] = TOLDO[i % TOLDO.length];
    for (let k = 0; k < 10; k++) { g.fillStyle = k % 2 ? b : a; g.fillRect(k * 16, 0, 16, 40); }
    const gr = g.createLinearGradient(0, 0, 0, 40);
    gr.addColorStop(0, 'rgba(60,40,25,0.25)');
    gr.addColorStop(0.3, 'rgba(255,255,255,0.12)');
    gr.addColorStop(1, 'rgba(60,40,25,0.12)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 160, 40);
  });
  const vertical = (txt, bg, cor) => tela(48, 256, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 48, 256);
    const t = Math.min(40, 236 / txt.length);
    [...txt].forEach((q, i) => escreve(g, q, F.anton, t, 24, 128 + (i - (txt.length - 1) / 2) * (236 / txt.length), { cor }));
    g.strokeStyle = '#e8e2c8';
    g.lineWidth = 4;
    g.strokeRect(0, 0, 48, 256);
  });
  const precos = tela(128, 192, (g) => {
    g.fillStyle = '#f4f5f3';
    g.fillRect(0, 0, 128, 192);
    [['GASOLINA', '2,09', '#c61d18'], ['ÁLCOOL', '1,29', '#0f7a43'], ['DIESEL', '1,45', '#1c4fa8']].forEach(([n, p, cor], i) => {
      g.fillStyle = cor;
      g.fillRect(0, i * 64, 128, 22);
      escreve(g, n, F.oswald, 15, 64, i * 64 + 11, { cor: '#ffffff' });
      escreve(g, p, F.anton, 34, 60, i * 64 + 43, { cor: '#1d2023' });
      escreve(g, '9', F.anton, 15, 104, i * 64 + 34, { cor: '#1d2023' });
    });
  });
  const branco = tela(16, 16, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 16); });

  // ---------------------------------------------------------------- arruma em prateleiras
  const todas = artes.map(placa);
  const ex = { bandeiras: bandeiras.map(bandeira), toldos: Array.from({ length: toldos }, (_, i) => toldo(i)), hotel: vertical('HOTEL', '#a81511', '#ffe9a8'), pousada: vertical('POUSADA', '#0e6c79', '#fff3d0'), precos, branco };
  const lista = [...todas, ...ex.bandeiras, ...ex.toldos, ex.hotel, ex.pousada, precos, branco];
  // em cada prateleira entra, da maior para a menor, tudo o que ainda cabe na largura
  let falta = [...lista].sort((a, b) => b.h - a.h || b.w - a.w);
  let y = 0;
  while (falta.length) {
    let x = 0;
    const alt = falta[0].h + FOLGA * 2;
    const sobra = [];
    let topo = null;
    for (const it of falta) {
      const lw = it.w + FOLGA * 2;
      const lh = it.h + FOLGA * 2;
      // (as baixas se empilham na mesma coluna da prateleira)
      if (topo && lw <= topo.w && topo.y + lh <= y + alt) { it.x = topo.x + FOLGA; it.y = topo.y + FOLGA; topo.y += lh; }
      else if (x + lw <= L) { it.x = x + FOLGA; it.y = y + FOLGA; topo = { x, y: y + lh, w: lw }; x += lw; }
      else sobra.push(it);
    }
    falta = sobra;
    y += alt;
  }
  const H = Math.ceil(y / 64) * 64;
  const c = document.createElement('canvas');
  c.width = L;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#999';
  g.fillRect(0, 0, L, H);
  g.imageSmoothingQuality = 'high';
  for (const it of lista) {
    // a borda se repete na folga: de longe uma placa não mistura com a do lado
    const [cw, ch] = [it.c.width, it.c.height];
    for (const [sx, sy, sw, sh, dx, dy, dw, dh] of [[0, 0, cw, 2, 0, -FOLGA, it.w, FOLGA], [0, ch - 2, cw, 2, 0, it.h, it.w, FOLGA], [0, 0, 2, ch, -FOLGA, 0, FOLGA, it.h], [cw - 2, 0, 2, ch, it.w, 0, FOLGA, it.h]])
      g.drawImage(it.c, sx, sy, sw, sh, it.x + dx, it.y + dy, dw, dh);
    g.drawImage(it.c, it.x, it.y, it.w, it.h);
  }
  const onde = (it) => [it.x, it.y, it.w, it.h];
  return {
    webp: c.toDataURL('image/webp', 0.86),
    png: c.toDataURL('image/png'),
    tam: [L, H],
    artes: todas.map((it) => [...onde(it), it.fundo]),
    extras: { bandeiras: ex.bandeiras.map(onde), toldos: ex.toldos.map(onde), hotel: onde(ex.hotel), pousada: onde(ex.pousada), precos: onde(precos), branco: onde(branco) },
  };
}

(async () => {
  const lista = JSON.parse(fs.readFileSync(path.join(__dirname, 'out/artes.json'), 'utf8'));
  const css = fontes.map((f) => `@font-face{font-family:${f};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'fontes', `${f}.woff2`)).toString('base64')})}`).join('\n');
  const nav = await chromium.launch();
  const pag = await nav.newPage();
  await pag.setContent(`<style>${css}</style>`);
  const r = await pag.evaluate(pinta, lista);
  await nav.close();
  const bin = (u) => Buffer.from(u.split(',')[1], 'base64');
  fs.writeFileSync(path.join(RAIZ, 'public/mapa/letreiros.webp'), bin(r.webp));
  if (process.argv[2]) fs.writeFileSync(path.join(process.argv[2], 'letreiros.png'), bin(r.png));
  const alvo = path.join(RAIZ, 'src/world/city/letreiros.json');
  const jogo = JSON.parse(fs.readFileSync(alvo, 'utf8'));
  Object.assign(jogo, { tam: r.tam, artes: r.artes, extras: r.extras });
  fs.writeFileSync(alvo, JSON.stringify(jogo));
  console.log(`${r.artes.length} placas em ${r.tam.join(' x ')}, imagem com ${Math.round(bin(r.webp).length / 1024)} KB, arquivo do jogo com ${Math.round(fs.statSync(alvo).size / 1024)} KB`);
})();
