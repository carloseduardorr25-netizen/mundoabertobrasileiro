import * as THREE from 'three';
import { pintaCapas, pintaCaixinhas, pintaPacotes } from './embalagens';
import { pintaComida, pintaPaineis, pintaPanos, pintaQuadros, pintaTelas } from './figuras';

/**
 * Texturas de dentro das casas e das lojas (piso, azulejo, madeira, embalagens, telas...), todas
 * numa imagem em camadas: um cômodo inteiro, com os móveis e os produtos, sai numa chamada de desenho.
 */
export const CAMADA = {
  liso: 0, tinta: 1, azulejo: 2, ceramica: 3, caquinho: 4, granilite: 5, vermelhao: 6, madeira: 7, granito: 8, inox: 9,
  tecido: 10, hidraulico: 11, forro: 12, compensado: 13, palha: 14, borracha: 15,
  // daqui para baixo, folhas de figuras: cada peça usa um quadradinho
  pacotes: 16, caixinhas: 17, capas: 18, telas: 19, paineis: 20, comida: 21, panos: 22, quadros: 23,
} as const;
export type Material = keyof typeof CAMADA;

/** Metros por repetição (0 = folha de figuras). */
export const PASSO: Record<Material, number> = {
  liso: 1, tinta: 2.6, azulejo: 1.2, ceramica: 1.6, caquinho: 1.4, granilite: 1.5, vermelhao: 3, madeira: 1.1, granito: 0.9, inox: 1,
  tecido: 0.45, hidraulico: 0.8, forro: 1.6, compensado: 1.3, palha: 0.4, borracha: 1,
  pacotes: 0, caixinhas: 0, capas: 0, telas: 0, paineis: 0, comida: 0, panos: 0, quadros: 0,
};

/** Quantas colunas e linhas de figuras tem cada folha. */
export const GRADE: Partial<Record<Material, [number, number]>> = {
  pacotes: [8, 4], caixinhas: [8, 8], capas: [8, 6], telas: [4, 4], paineis: [4, 4], comida: [4, 4], panos: [4, 4], quadros: [4, 4],
};

export const S = 512;
export type G = CanvasRenderingContext2D;

export function sorteio(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chama `f` também do outro lado quando a mancha passa da beirada (a textura não tem emenda). */
function volta(x: number, y: number, r: number, f: (x: number, y: number) => void): void {
  for (const dx of [-S, 0, S]) {
    for (const dy of [-S, 0, S]) {
      if (x + dx + r < 0 || x + dx - r > S || y + dy + r < 0 || y + dy - r > S) continue;
      f(x + dx, y + dy);
    }
  }
}

function manchas(g: G, n: number, rgb: string, alfa: number, r0: number, r1: number, semente: number): void {
  const r = sorteio(semente);
  for (let i = 0; i < n; i++) {
    const raio = r0 + r() * (r1 - r0);
    const a = alfa * (0.4 + 0.6 * r());
    volta(r() * S, r() * S, raio, (x, y) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, raio);
      gr.addColorStop(0, `rgba(${rgb},${a})`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(x - raio, y - raio, raio * 2, raio * 2);
    });
  }
}

function pontos(g: G, n: number, cores: string[], semente: number, t = 1.6): void {
  const r = sorteio(semente);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cores[Math.floor(r() * cores.length)];
    g.fillRect(r() * S, r() * S, t * (0.5 + r()), t * (0.5 + r()));
  }
}

/** Veios compridos (madeira, metal escovado). `deitado`: ao longo de x. */
function veios(g: G, n: number, cores: string[], semente: number, l0: number, l1: number, esp: number, deitado = false): void {
  const r = sorteio(semente);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cores[Math.floor(r() * cores.length)];
    const a = r() * S;
    const b = r() * S;
    const l = l0 + r() * (l1 - l0);
    const e = esp * (0.4 + r());
    for (const d of [0, -S]) deitado ? g.fillRect(b + d, a, l, e) : g.fillRect(a, b + d, e, l);
  }
}

/** Placas quadradas com rejunte e um tom diferente em cada uma. */
function placas(g: G, n: number, junta: number, rejunte: string, cor: (r: () => number) => string, semente: number, brilho = 0.35): void {
  const r = sorteio(semente);
  g.fillStyle = rejunte;
  g.fillRect(0, 0, S, S);
  const t = S / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const [px, py, w] = [x * t + junta / 2, y * t + junta / 2, t - junta];
      g.fillStyle = cor(r);
      g.fillRect(px, py, w, w);
      // quina clara em cima e escura embaixo: a placa parece ter espessura
      g.fillStyle = `rgba(255,255,255,${brilho})`;
      g.fillRect(px, py, w, 1.4);
      g.fillRect(px, py, 1.4, w);
      g.fillStyle = 'rgba(40,34,28,0.22)';
      g.fillRect(px, py + w - 1.4, w, 1.4);
      g.fillRect(px + w - 1.4, py, 1.4, w);
    }
  }
}

const cinza = (v: number) => `rgb(${v},${v},${v})`;

const PINTA: Record<Material, (g: G) => void> = {
  liso: (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, S, S);
    manchas(g, 14, '120,110,95', 0.035, 60, 160, 1);
  },
  tinta: (g) => {
    // parede de dentro: rolo de tinta, umas manchas de mão e uma trinca fina
    g.fillStyle = '#f7f5f1';
    g.fillRect(0, 0, S, S);
    manchas(g, 22, '255,255,255', 0.5, 40, 130, 11);
    manchas(g, 20, '130,112,88', 0.075, 40, 150, 12);
    pontos(g, 16000, ['rgba(255,255,255,0.28)', 'rgba(90,76,58,0.05)', 'rgba(90,76,58,0.07)'], 13, 2);
    const r = sorteio(14);
    g.strokeStyle = 'rgba(90,76,60,0.2)';
    g.lineWidth = 0.9;
    for (let i = 0; i < 2; i++) {
      let [x, y] = [r() * S, r() * S];
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 9; k++) g.lineTo((x += (r() - 0.5) * 26), (y += 6 + r() * 18));
      g.stroke();
    }
    for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(90,78,62,0.05)';
      g.fillRect(r() * S, r() * S, 1 + r() * 60, 1.5);
    }
  },
  azulejo: (g) => {
    placas(g, 8, 3.2, '#cfcdc4', (r) => cinza(236 + Math.floor(r() * 16)), 21);
    // reflexo da janela em cada azulejo
    const t = S / 8;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const gr = g.createLinearGradient(x * t, y * t, x * t + t, y * t + t);
        gr.addColorStop(0, 'rgba(255,255,255,0.55)');
        gr.addColorStop(0.45, 'rgba(255,255,255,0)');
        gr.addColorStop(1, 'rgba(120,130,130,0.12)');
        g.fillStyle = gr;
        g.fillRect(x * t + 2, y * t + 2, t - 4, t - 4);
      }
    }
    manchas(g, 10, '120,104,80', 0.07, 30, 90, 22);
    pontos(g, 500, ['rgba(110,96,74,0.18)'], 23, 2);
  },
  ceramica: (g) => {
    placas(g, 4, 3.4, '#b9b0a1', (r) => {
      const v = 226 + Math.floor(r() * 18);
      return `rgb(${v},${v - 5},${v - 13})`;
    }, 31, 0.3);
    manchas(g, 60, '150,120,84', 0.12, 8, 40, 32);
    manchas(g, 40, '255,250,240', 0.22, 8, 40, 33);
    pontos(g, 5000, ['rgba(120,96,66,0.10)', 'rgba(255,255,255,0.14)'], 34, 2);
    // rejunte encardido por cima de tudo
    g.fillStyle = 'rgba(96,82,66,0.26)';
    for (let i = 0; i < 4; i++) {
      g.fillRect(i * 128 - 1.2, 0, 2.6, S);
      g.fillRect(0, i * 128 - 1.2, S, 2.6);
    }
  },
  caquinho: (g) => {
    // cacos de cerâmica assentados um a um, com o rejunte de cimento
    g.fillStyle = '#b9aea0';
    g.fillRect(0, 0, S, S);
    pontos(g, 5000, ['rgba(90,78,66,0.25)', 'rgba(240,232,220,0.25)'], 41, 2);
    const N = 17;
    const t = S / N;
    const r = sorteio(42);
    const nos: [number, number][] = Array.from({ length: N * N }, () => [(r() - 0.5) * 0.62, (r() - 0.5) * 0.62]);
    const no = (x: number, y: number): [number, number] => {
      const [dx, dy] = nos[((y + N) % N) * N + ((x + N) % N)];
      return [(x + dx) * t, (y + dy) * t];
    };
    const tons = ['#9c4433', '#a54b38', '#93402f', '#ad5640', '#8a3a2c', '#a14a3b', '#b35f47'];
    const caco = (p: [number, number][], cor: string) => {
      const cx = p.reduce((s, q) => s + q[0], 0) / p.length;
      const cy = p.reduce((s, q) => s + q[1], 0) / p.length;
      const q = p.map(([x, y]) => {
        const d = Math.hypot(x - cx, y - cy) || 1;
        const k = Math.max(0.3, (d - 2.2) / d);
        return [cx + (x - cx) * k, cy + (y - cy) * k];
      });
      const pinta = (dx: number, dy: number, c: string) => {
        g.fillStyle = c;
        g.beginPath();
        q.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)));
        g.closePath();
        g.fill();
      };
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          if (cx + ox < -40 || cx + ox > S + 40 || cy + oy < -40 || cy + oy > S + 40) continue;
          pinta(ox + 0.9, oy + 1.1, 'rgba(50,30,22,0.45)');
          pinta(ox, oy, cor);
          pinta(ox - 0.5, oy - 0.6, 'rgba(255,214,190,0.07)');
        }
      }
    };
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const [a, b, c, d] = [no(x, y), no(x + 1, y), no(x + 1, y + 1), no(x, y + 1)];
        const cor = () => (r() < 0.05 ? (r() < 0.55 ? '#d9c79c' : '#33302e') : tons[Math.floor(r() * tons.length)]);
        if (r() < 0.45) {
          if (r() < 0.5) {
            caco([a, b, c], cor());
            caco([a, c, d], cor());
          } else {
            caco([a, b, d], cor());
            caco([b, c, d], cor());
          }
        } else caco([a, b, c, d], cor());
      }
    }
    manchas(g, 16, '40,28,20', 0.16, 30, 110, 43);
    manchas(g, 10, '230,210,190', 0.1, 30, 90, 44);
  },
  granilite: (g) => {
    g.fillStyle = '#d3cdbf';
    g.fillRect(0, 0, S, S);
    const r = sorteio(51);
    const cs = ['#f1ede2', '#f7f4ea', '#8c8679', '#6b655b', '#b8a07c', '#a4a096', '#3f3b36', '#e6ddc8'];
    for (let i = 0; i < 9000; i++) {
      const t = 0.8 + r() * r() * 3.1;
      const c = cs[Math.floor(r() * cs.length)];
      const giro = r() * 6.28;
      volta(r() * S, r() * S, t, (x, y) => {
        g.fillStyle = c;
        g.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = giro + (k / 5) * 6.283;
          const d = t * (0.55 + 0.45 * ((k * 0.618) % 1));
          g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8);
        }
        g.fill();
      });
    }
    manchas(g, 12, '90,80,64', 0.09, 60, 160, 52);
    // junta de dilatação
    g.fillStyle = 'rgba(70,62,50,0.75)';
    g.fillRect(0, 0, S, 2.2);
    g.fillRect(0, 0, 2.2, S);
  },
  vermelhao: (g) => {
    // cimento queimado encerado
    g.fillStyle = '#e9e4dc';
    g.fillRect(0, 0, S, S);
    manchas(g, 60, '255,255,255', 0.3, 30, 120, 61);
    manchas(g, 60, '80,60,46', 0.14, 30, 130, 62);
    pontos(g, 5000, ['rgba(60,44,34,0.10)', 'rgba(255,255,255,0.10)'], 63, 2.2);
    const r = sorteio(64);
    g.lineWidth = 0.9;
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = r() < 0.5 ? 'rgba(60,44,34,0.16)' : 'rgba(255,255,255,0.2)';
      g.beginPath();
      const [x, y] = [r() * S, r() * S];
      g.arc(x, y, 20 + r() * 90, r() * 6, r() * 6 + 0.9);
      g.stroke();
    }
  },
  madeira: (g) => {
    // tábuas em pé, com o veio e a emenda
    const r = sorteio(71);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const v = 212 + r() * 34;
      const [x, w] = [(i * S) / n, S / n];
      g.fillStyle = `rgb(${v},${v * 0.965},${v * 0.92})`;
      g.fillRect(x, 0, w, S);
      for (let k = 0; k < 46; k++) {
        g.strokeStyle = r() < 0.7 ? `rgba(70,42,22,${0.08 + r() * 0.16})` : 'rgba(255,240,215,0.22)';
        g.lineWidth = 0.7 + r() * 1.6;
        const px = x + r() * w;
        const onda = 2 + r() * 5;
        g.beginPath();
        for (let y = 0; y <= S; y += 32) g.lineTo(px + Math.sin((y / S) * Math.PI * 2 + k) * onda, y);
        g.save();
        g.rect(x, 0, w, S);
        g.stroke();
        g.restore();
      }
      if (r() < 0.8) {
        // nó da madeira
        const [nx, ny] = [x + w * (0.3 + 0.4 * r()), r() * S];
        for (let k = 5; k > 0; k--) {
          g.strokeStyle = `rgba(66,38,20,${0.32 - k * 0.04})`;
          g.lineWidth = 1.4;
          g.beginPath();
          g.ellipse(nx, ny, k * 2.6, k * 7, 0, 0, 7);
          g.stroke();
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const x = (i * S) / n;
      g.fillStyle = 'rgba(38,22,12,0.6)';
      g.fillRect(x - 1, 0, 2.2, S);
      g.fillStyle = 'rgba(255,240,220,0.25)';
      g.fillRect(x + 1.4, 0, 1.4, S);
    }
  },
  granito: (g) => {
    g.fillStyle = '#c4bfb6';
    g.fillRect(0, 0, S, S);
    manchas(g, 80, '60,54,48', 0.22, 10, 50, 81);
    manchas(g, 60, '255,252,244', 0.3, 10, 46, 82);
    pontos(g, 9000, ['rgba(30,28,26,0.55)', 'rgba(255,253,246,0.55)', 'rgba(130,110,90,0.5)', 'rgba(90,86,82,0.5)'], 83, 4.2);
    pontos(g, 5000, ['rgba(20,18,16,0.5)', 'rgba(255,255,255,0.5)'], 84, 2.2);
  },
  inox: (g) => {
    g.fillStyle = '#d8dbdd';
    g.fillRect(0, 0, S, S);
    veios(g, 2600, ['rgba(255,255,255,0.22)', 'rgba(70,76,82,0.12)', 'rgba(110,116,122,0.14)'], 91, 40, 300, 1.2, true);
    manchas(g, 10, '60,66,72', 0.12, 50, 150, 92);
    manchas(g, 8, '255,255,255', 0.25, 50, 140, 93);
  },
  tecido: (g) => {
    g.fillStyle = '#efece6';
    g.fillRect(0, 0, S, S);
    const t = 8;
    const r = sorteio(101);
    for (let y = 0; y < S; y += t) {
      for (let x = 0; x < S; x += t) {
        const v = ((x / t + y / t) & 1) === 0;
        const k = 0.86 + r() * 0.16;
        g.fillStyle = `rgba(${v ? '60,50,40' : '255,252,244'},${(v ? 0.2 : 0.3) * k})`;
        g.fillRect(x + (v ? 0 : 1), y + (v ? 1 : 0), t - 1, t - 1);
        g.fillStyle = 'rgba(40,32,24,0.18)';
        if (v) g.fillRect(x, y + t - 1.6, t, 1.6);
        else g.fillRect(x + t - 1.6, y, 1.6, t);
      }
    }
    manchas(g, 20, '90,76,58', 0.08, 40, 130, 102);
  },
  hidraulico: (g) => {
    // ladrilho hidráulico: estrela de quatro pontas e cantos em curva
    const n = 4;
    const t = S / n;
    const r = sorteio(111);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        g.save();
        g.translate(x * t, y * t);
        g.beginPath();
        g.rect(0, 0, t, t);
        g.clip();
        const k = 0.93 + r() * 0.1;
        g.fillStyle = `rgb(${232 * k},${221 * k},${196 * k})`;
        g.fillRect(0, 0, t, t);
        g.fillStyle = '#8f3f31';
        for (const [cx, cy] of [[0, 0], [t, 0], [0, t], [t, t]]) {
          g.beginPath();
          g.arc(cx, cy, t * 0.34, 0, 7);
          g.fill();
        }
        g.fillStyle = `rgb(${232 * k},${221 * k},${196 * k})`;
        for (const [cx, cy] of [[0, 0], [t, 0], [0, t], [t, t]]) {
          g.beginPath();
          g.arc(cx, cy, t * 0.2, 0, 7);
          g.fill();
        }
        g.fillStyle = '#4d5a58';
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 6.283;
          const d = t * (i % 2 ? 0.1 : 0.36);
          g.lineTo(t / 2 + Math.cos(a) * d, t / 2 + Math.sin(a) * d);
        }
        g.fill();
        g.restore();
      }
    }
    g.fillStyle = 'rgba(60,52,44,0.55)';
    for (let i = 0; i < n; i++) {
      g.fillRect(i * t - 0.8, 0, 1.8, S);
      g.fillRect(0, i * t - 0.8, S, 1.8);
    }
    manchas(g, 26, '70,58,44', 0.14, 30, 110, 112);
    manchas(g, 14, '250,240,220', 0.16, 20, 80, 113);
    pontos(g, 3000, ['rgba(60,48,36,0.14)', 'rgba(255,248,232,0.16)'], 114, 2.2);
  },
  forro: (g) => {
    // forro de PVC em réguas
    g.fillStyle = '#f6f5f0';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 8; i++) {
      const x = i * 64;
      const gr = g.createLinearGradient(x, 0, x + 64, 0);
      gr.addColorStop(0, 'rgba(120,112,98,0.55)');
      gr.addColorStop(0.05, 'rgba(120,112,98,0.05)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.4)');
      gr.addColorStop(0.95, 'rgba(120,112,98,0.05)');
      gr.addColorStop(1, 'rgba(120,112,98,0.35)');
      g.fillStyle = gr;
      g.fillRect(x, 0, 64, S);
    }
    manchas(g, 8, '140,118,80', 0.09, 40, 120, 121);
  },
  compensado: (g) => {
    // laminado liso (fórmica, MDF): veio fraco e comprido
    g.fillStyle = '#efe9e0';
    g.fillRect(0, 0, S, S);
    veios(g, 1500, ['rgba(120,84,52,0.10)', 'rgba(255,246,232,0.16)', 'rgba(90,60,36,0.08)'], 131, 120, 420, 1.8);
    manchas(g, 14, '110,84,60', 0.07, 60, 160, 132);
  },
  palha: (g) => {
    // palhinha e vime trançado
    g.fillStyle = '#7a6448';
    g.fillRect(0, 0, S, S);
    const t = 32;
    for (let y = 0; y < S; y += t) {
      for (let x = 0; x < S; x += t) {
        const deitado = ((x + y) / t) % 2 === 0;
        for (let k = 0; k < 4; k++) {
          const v = 176 + ((x * 7 + y * 13 + k * 31) % 60);
          g.fillStyle = `rgb(${v},${v * 0.86},${v * 0.62})`;
          if (deitado) g.fillRect(x, y + k * 8 + 1, t, 6);
          else g.fillRect(x + k * 8 + 1, y, 6, t);
        }
      }
    }
  },
  borracha: (g) => {
    g.fillStyle = '#e8e8e8';
    g.fillRect(0, 0, S, S);
    pontos(g, 12000, ['rgba(0,0,0,0.10)', 'rgba(255,255,255,0.25)'], 151, 2.4);
  },
  pacotes: pintaPacotes,
  caixinhas: pintaCaixinhas,
  capas: pintaCapas,
  telas: pintaTelas,
  paineis: pintaPaineis,
  comida: pintaComida,
  panos: pintaPanos,
  quadros: pintaQuadros,
};

let pronta: THREE.DataArrayTexture | null = null;

export function texturaDeDentro(): THREE.DataArrayTexture {
  if (pronta) return pronta;
  const nomes = Object.keys(CAMADA) as Material[];
  const dados = new Uint8Array(S * S * 4 * nomes.length);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (const n of nomes) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.save();
    PINTA[n](g);
    g.restore();
    const img = g.getImageData(0, 0, S, S).data;
    // (a primeira linha da imagem é a de cima; a da textura é a de baixo)
    for (let y = 0; y < S; y++) dados.set(img.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), (CAMADA[n] * S * S + y * S) * 4);
  }
  const t = new THREE.DataArrayTexture(dados, S, S, nomes.length);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  pronta = t;
  return t;
}
