import * as THREE from 'three';
import { POSTOS } from './dados';

/** Tudo que é pintado nos postos (nomes, preços, visores), numa folha só. */
const LADO = 1024;
type Ret = [number, number, number, number];

export const FOLHA = {
  totem: (i: number): Ret => [i * 204, 0, 200, 420],
  nome: (i: number): Ret => [(i % 2) * 512, 430 + Math.floor(i / 2) * 80, 508, 76],
  visor: (i: number): Ret => [i * 204, 680, 200, 126],
  loja: [0, 815, 508, 76] as Ret,
  lojinha: [512, 815, 400, 76] as Ret,
  gelo: [0, 900, 200, 100] as Ret,
  fumo: [204, 900, 200, 100] as Ret,
  ar: [410, 900, 400, 60] as Ret,
};
const real = (c: number) => (c / 100).toFixed(2).replace('.', ',');

export function folhaDosPostos(): THREE.CanvasTexture {
  const tela = document.createElement('canvas');
  tela.width = tela.height = LADO;
  const c = tela.getContext('2d')!;
  const caixa = ([x, y, w, h]: Ret, cor: string) => {
    c.fillStyle = cor;
    c.fillRect(x, y, w, h);
  };
  const texto = (t: string, x: number, y: number, px: number, cor: string, larg: number, alinha: CanvasTextAlign = 'center', fonte = 'Arial Black, Arial, sans-serif') => {
    c.font = `900 ${px}px ${fonte}`;
    c.textAlign = alinha;
    c.textBaseline = 'middle';
    c.fillStyle = cor;
    c.fillText(t, x, y, larg);
  };
  const gota = (x: number, y: number, r: number, cor: string, dentro: string) => {
    c.fillStyle = cor;
    c.beginPath();
    c.moveTo(x, y - r * 1.5);
    c.bezierCurveTo(x + r * 1.1, y - r * 0.2, x + r * 1.1, y + r, x, y + r);
    c.bezierCurveTo(x - r * 1.1, y + r, x - r * 1.1, y - r * 0.2, x, y - r * 1.5);
    c.fill();
    c.strokeStyle = dentro;
    c.lineWidth = r * 0.22;
    c.beginPath();
    c.arc(x, y + r * 0.12, r * 0.52, 0.3, 2.2);
    c.stroke();
  };
  POSTOS.forEach((p, i) => {
    const [x, y, w, h] = FOLHA.totem(i);
    caixa([x, y, w, h], p.cor);
    caixa([x, y + 118, w, 8], p.faixa);
    gota(x + w / 2, y + 46, 25, p.faixa, p.cor);
    texto(p.nome.replace(/^Posto (da )?/, '').toUpperCase(), x + w / 2, y + 98, 27, '#ffffff', w - 16);
    for (const [k, [nome, preco]] of ([['GASOLINA', p.gasolina], ['ÁLCOOL', p.alcool], ['DIESEL', p.diesel]] as const).entries()) {
      const q = y + 136 + k * 78;
      caixa([x + 8, q, w - 16, 70], '#111315');
      texto(nome, x + 16, q + 15, 17, '#ffffff', w - 40, 'left');
      texto(`${real(preco)}`, x + w - 16, q + 46, 42, '#ffd84a', w - 60, 'right', 'Consolas, "Courier New", monospace');
      texto('R$', x + 18, q + 48, 19, '#ffd84a', 40, 'left');
    }
    caixa([x, y + 374, w, 46], p.faixa);
    texto(p.id === 48 ? 'ABERTO 24 HORAS' : 'ÓLEO · ÁGUA · AR', x + w / 2, y + 397, 19, p.cor, w - 14);

    const [nx, ny, nw, nh] = FOLHA.nome(i);
    caixa([nx, ny, nw, nh], p.cor);
    gota(nx + 44, ny + nh / 2 + 6, 20, p.faixa, p.cor);
    texto(p.nome.toUpperCase(), nx + 84, ny + nh / 2 + 2, 48, '#ffffff', nw - 100, 'left');

    const [vx, vy, vw, vh] = FOLHA.visor(i);
    caixa([vx, vy, vw, vh], '#c9d6a8');
    visor(c, vx, vy, vw, vh, 1200 + i * 430, (1200 + i * 430) / p.gasolina, p.gasolina);
  });
  caixa(FOLHA.loja, '#f4efe2');
  texto('CONVENIÊNCIA', 254, 853, 52, '#1d4aa0', 480);
  caixa(FOLHA.lojinha, '#f4efe2');
  texto('LANCHES E ÓLEO', 712, 853, 38, '#2a2f38', 380);
  caixa(FOLHA.gelo, '#eaf6fb');
  texto('GELO', 100, 938, 52, '#2f6db5', 180);
  texto('ESCAMA E CUBO', 100, 980, 17, '#2f6db5', 180);
  caixa(FOLHA.fumo, '#ffffff');
  texto('PROIBIDO', 304, 930, 30, '#c8281e', 180);
  texto('FUMAR', 304, 968, 38, '#c8281e', 180);
  caixa(FOLHA.ar, '#1e2022');
  texto('AR E ÁGUA GRÁTIS', 610, 931, 32, '#ffd84a', 380);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Os três números da bomba: quanto deu, quantos litros e o preço do litro. */
export function visor(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, centavos: number, litros: number, preco: number): void {
  const linhas: [string, string][] = [['R$', real(centavos)], ['LITROS', litros.toFixed(2).replace('.', ',')], ['R$/LITRO', real(preco)]];
  linhas.forEach(([nome, n], i) => {
    const q = y + (h / 3) * (i + 0.5);
    if (i) {
      c.fillStyle = '#2a2f28';
      c.fillRect(x, y + (h / 3) * i - h * 0.012, w, h * 0.024);
    }
    c.textBaseline = 'middle';
    c.fillStyle = '#1b201a';
    c.textAlign = 'left';
    c.font = `700 ${h * 0.11}px Arial, sans-serif`;
    c.fillText(nome, x + w * 0.04, q);
    c.textAlign = 'right';
    c.font = `700 ${h * (i < 2 ? 0.3 : 0.24)}px Consolas, "Courier New", monospace`;
    c.fillText(n, x + w * 0.96, q);
  });
}

/** Uma placa: pedaço da folha, meio, para onde olha (rad, no chão do mundo), largura e altura. */
export type Placa = [Ret, THREE.Vector3, number, number, number];

/** Junta as placas de um posto numa malha só. */
export function malhaDasPlacas(lista: Placa[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (const [[x, y, l, a], c, ang, w, h] of lista) {
    const [nx, nz] = [Math.cos(ang), Math.sin(ang)];
    for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      pos.push(c.x + nz * w * (s - 0.5), c.y + h * (t - 0.5), c.z - nx * w * (s - 0.5));
      nor.push(nx, 0, nz);
      uv.push((x + 1 + (l - 2) * s) / LADO, 1 - (y + 1 + (a - 2) * (1 - t)) / LADO);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

