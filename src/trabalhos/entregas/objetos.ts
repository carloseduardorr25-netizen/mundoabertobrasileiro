import * as THREE from 'three';
import type { CaixaDaNota } from '../../ui/Mercado';
import type { Figura } from './Carga';
import type { DefDaLinha } from './dados';

const mats = new Map<string, THREE.Material>();
const cor = (c: string): THREE.Material => {
  let m = mats.get(c);
  if (!m) mats.set(c, (m = new THREE.MeshLambertMaterial({ color: c })));
  return m;
};
function bota(g: THREE.Group, geo: THREE.BufferGeometry, c: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, cor(c));
  o.position.set(x, y, z);
  o.castShadow = true;
  g.add(o);
  return o;
}
const perfil = (p: [number, number][], seg = 14) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** O que vai nos braços até a porta. A origem é o meio do volume. */
export function volumeNaMao(fig: Figura | 'botijao' | 'garrafao', n = 1): THREE.Group {
  const g = new THREE.Group();
  g.name = 'volume da entrega';
  switch (fig) {
    case 'pizza':
    case 'caixinha':
    case 'garrafa':
    case 'lata':
      for (let i = 0; i < Math.max(1, Math.min(3, n)); i++) {
        bota(g, new THREE.BoxGeometry(0.4, 0.045, 0.4), i % 2 ? '#d2ab78' : '#c69a63', 0, -0.08 + i * 0.05);
        bota(g, new THREE.BoxGeometry(0.2, 0.004, 0.2), '#c4261d', 0, -0.055 + i * 0.05);
      }
      if (n > 1) {
        bota(g, perfil([[0, 0], [0.05, 0], [0.052, 0.2], [0.02, 0.27], [0.018, 0.31], [0, 0.31]], 10), '#2f7d3a', 0.12, -0.05 + Math.min(3, n) * 0.05, -0.05);
        bota(g, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), '#d6322a', 0.12, 0.27 + Math.min(3, n) * 0.05, -0.05);
      }
      break;
    case 'botijao': {
      const y = -0.2;
      bota(g, perfil([[0.12, 0], [0.13, 0.03], [0.168, 0.066], [0.18, 0.11], [0.18, 0.285], [0.17, 0.325], [0.1, 0.366], [0, 0.376]], 18), '#1d56a8', 0, y);
      const gola = bota(g, new THREE.CylinderGeometry(0.105, 0.105, 0.1, 16, 1, true, 0.5, 5.2), '#1d56a8', 0, y + 0.41);
      gola.material = new THREE.MeshLambertMaterial({ color: '#1d56a8', side: THREE.DoubleSide });
      bota(g, new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8), '#c9a94a', 0, y + 0.4);
      break;
    }
    case 'garrafao':
      bota(g, perfil([[0, 0.01], [0.12, 0], [0.135, 0.03], [0.135, 0.32], [0.095, 0.385], [0.031, 0.425], [0.028, 0.465]], 16), '#79bfe6', 0, -0.22);
      bota(g, new THREE.CylinderGeometry(0.033, 0.033, 0.045, 10), '#f2f4f5', 0, 0.24);
      break;
    case 'cimento':
    case 'saco':
      bota(g, new THREE.CapsuleGeometry(0.15, 0.36, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.8, 1), fig === 'cimento' ? '#b9b3a4' : '#c9a86a');
      break;
    case 'tijolo':
      for (let i = 0; i < 6; i++) bota(g, new THREE.BoxGeometry(0.2, 0.09, 0.14), i % 2 ? '#b5532c' : '#c4633a', i % 2 ? 0.105 : -0.105, -0.1 + Math.floor(i / 2) * 0.095);
      break;
    case 'telha':
      for (let i = 0; i < 4; i++) bota(g, new THREE.CylinderGeometry(0.09, 0.1, 0.46, 10, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), i % 2 ? '#c96a3c' : '#a84f28', 0, -0.08 + i * 0.03);
      break;
    case 'tinta':
      bota(g, new THREE.CylinderGeometry(0.13, 0.13, 0.3, 16), '#c9ced2');
      bota(g, new THREE.CylinderGeometry(0.132, 0.132, 0.16, 16), '#2f6fb8');
      break;
    case 'cano':
      for (let i = 0; i < 4; i++) bota(g, new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8).rotateZ(Math.PI / 2), i % 2 ? '#8a5a34' : '#a06a3e', 0, (i >> 1) * 0.06, (i % 2) * 0.06);
      break;
    case 'vidro':
      bota(g, new THREE.BoxGeometry(0.6, 0.66, 0.05), '#6b4a2c');
      bota(g, new THREE.BoxGeometry(0.5, 0.56, 0.055), '#a9d8e6');
      break;
    case 'engradado':
      bota(g, new THREE.BoxGeometry(0.42, 0.26, 0.32), '#c62828');
      for (let i = 0; i < 6; i++) bota(g, new THREE.CylinderGeometry(0.018, 0.034, 0.14, 7), '#4a2a14', -0.13 + (i % 3) * 0.13, 0.19, i < 3 ? -0.08 : 0.08);
      break;
    default: {
      const k = fig === 'caixao' ? 1.25 : 1;
      bota(g, new THREE.BoxGeometry(0.44 * k, 0.32 * k, 0.34 * k), '#b98a55');
      bota(g, new THREE.BoxGeometry(0.06, 0.325 * k, 0.345 * k), '#d9c49a');
    }
  }
  return g;
}

/** Baú térmico da moto da pizza, com o letreiro dos lados e atrás. */
export function bauDaPizza(nome: string): THREE.Group {
  const g = new THREE.Group();
  g.name = 'baú da pizza';
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const q = c.getContext('2d')!;
  q.fillStyle = '#c4261d';
  q.fillRect(0, 0, 128, 128);
  q.fillStyle = '#ffe2a8';
  q.fillRect(0, 14, 128, 5);
  q.textAlign = 'center';
  q.font = 'bold 38px sans-serif';
  q.fillText('PIZZA', 64, 66, 116);
  q.font = 'bold 15px sans-serif';
  q.fillText(nome.replace(/^pizzaria /i, '').toUpperCase(), 64, 92, 116);
  q.fillText('DISQUE ENTREGA', 64, 113, 116);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const pano = new THREE.MeshLambertMaterial({ map });
  const liso = cor('#a81f17');
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.46), [pano, pano, liso, liso, liso, pano]);
  m.position.y = 0.22;
  m.castShadow = true;
  g.add(m);
  bota(g, new THREE.BoxGeometry(0.48, 0.05, 0.48), '#8f1a13', 0, 0.45);
  bota(g, new THREE.BoxGeometry(0.4, 0.02, 0.5), '#2a2d31', 0, -0.005);
  g.userData.descarta = () => (map.dispose(), pano.dispose(), m.geometry.dispose());
  return g;
}

// ------------------------------------------------------------------ botijões e garrafões para conferir

export interface Vasilhame extends CaixaDaNota {
  /** O que há de errado, ou nada. */
  defeito: string;
}
function desenha(gas: boolean, defeito: 'lacre' | 'casco' | 'vaza' | 'agua' | 'vencido' | ''): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 104;
  c.height = 208;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  const corpo = (cor0: string, cor1: string, x: number, y: number, w: number, h: number, r: number) => {
    const d = g.createLinearGradient(x, 0, x + w, 0);
    d.addColorStop(0, cor1);
    d.addColorStop(0.35, cor0);
    d.addColorStop(1, cor1);
    g.fillStyle = d;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  if (gas) {
    corpo('#4b83d2', '#123a78', 12, 30, 28, 18, 5);
    g.fillStyle = '#fbf6e3';
    g.fillRect(17, 35, 18, 9);
    g.fillStyle = '#c9a94a';
    g.fillRect(23, 33, 6, 12);
    corpo('#3a74c6', '#123a78', 4, 44, 44, 52, 14);
    g.fillStyle = '#ffffff';
    g.font = 'bold 15px sans-serif';
    g.textAlign = 'center';
    g.fillText('GÁS', 26, 74);
    g.fillStyle = defeito === 'lacre' ? '#8a8f96' : '#ffd21f';
    if (defeito !== 'lacre') g.fillRect(21, 28, 10, 7);
    if (defeito === 'casco') {
      g.fillStyle = '#7a3f1c';
      for (const [x, y, r] of [[13, 60, 6], [18, 87, 7], [39, 83, 5], [36, 56, 4]]) g.beginPath(), g.arc(x, y, r, 0, 7), g.fill();
      g.strokeStyle = '#0c2a58';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(42, 70, 9, 2, 4.4);
      g.stroke();
    }
    if (defeito === 'vaza') {
      g.fillStyle = 'rgba(255,255,255,.95)';
      g.strokeStyle = '#8fb4d8';
      for (const [x, y, r] of [[20, 26, 5], [28, 20, 6], [34, 28, 5], [24, 12, 4], [32, 9, 3]]) g.beginPath(), g.arc(x, y, r, 0, 7), g.fill(), g.stroke();
    }
  } else {
    const ruim = defeito === 'agua';
    corpo(ruim ? '#b9c98a' : '#b7e2f7', ruim ? '#6f8a3a' : '#4f9fce', 6, 34, 40, 62, 8);
    corpo(ruim ? '#b9c98a' : '#b7e2f7', ruim ? '#6f8a3a' : '#4f9fce', 19, 14, 14, 24, 4);
    g.strokeStyle = 'rgba(20,60,90,.35)';
    g.lineWidth = 2;
    for (const y of [48, 82]) g.beginPath(), g.moveTo(7, y), g.lineTo(45, y), g.stroke();
    g.fillStyle = '#ffffff';
    g.fillRect(10, 54, 32, 22);
    g.fillStyle = '#1f6fc4';
    g.font = 'bold 9px sans-serif';
    g.textAlign = 'center';
    g.fillText('ÁGUA', 26, 64);
    g.font = '6px sans-serif';
    g.fillText('20 litros', 26, 72);
    if (ruim) {
      g.fillStyle = '#4f6a24';
      for (const [x, y] of [[12, 86], [20, 91], [30, 89], [38, 84], [15, 44], [36, 42]]) g.beginPath(), g.arc(x, y, 2.4, 0, 7), g.fill();
    }
    g.fillStyle = defeito === 'lacre' ? '#d5d9dc' : '#1f6fc4';
    g.beginPath();
    if (defeito === 'lacre') g.save(), g.translate(29, 9), g.rotate(0.5), g.roundRect(-9, -4, 18, 8, 2), g.fill(), g.restore();
    else g.roundRect(17, 7, 18, 9, 2), g.fill();
  }
  return c;
}

const sorte = <T,>(l: T[]): T => l[Math.floor(Math.random() * l.length)];

/** `bons` vasilhames para carregar, com `ruins` misturados no meio. `data(dias)`: a data de hoje mais tantos dias. */
export function sorteiaVasilhames(gas: boolean, bons: number, ruins: number, data: (dias: number) => string): Vasilhame[] {
  const um = (defeito: 'lacre' | 'casco' | 'vaza' | 'agua' | 'vencido' | ''): Vasilhame => ({
    nome: gas ? 'Botijão de 13 kg' : 'Garrafão de 20 litros',
    figura: desenha(gas, defeito),
    campos: gas ? ['Lacre', 'Teste da espuma'] : ['Validade', 'Água e tampa'],
    validade: gas ? (defeito === 'lacre' ? 'Rompido' : 'Inteiro') : data(defeito === 'vencido' ? -4 - Math.floor(Math.random() * 40) : 20 + Math.floor(Math.random() * 60)),
    estado: gas ? (defeito === 'vaza' ? 'Fazendo bolha!' : defeito === 'casco' ? 'Sem bolha, casco enferrujado' : 'Sem bolha') : defeito === 'agua' ? 'Esverdeada' : defeito === 'lacre' ? 'Limpa, tampa aberta' : 'Limpa e lacrada',
    defeito: { lacre: gas ? 'O lacre está rompido.' : 'A tampa já foi aberta.', casco: 'O casco está enferrujado.', vaza: 'Está vazando gás!', agua: 'A água está esverdeada.', vencido: 'Já passou da validade.', '': '' }[defeito],
  });
  const l = [
    ...Array.from({ length: bons }, () => um('')),
    ...Array.from({ length: ruins }, () => um(gas ? sorte(['lacre', 'casco', 'vaza'] as ('lacre' | 'casco' | 'vaza')[]) : sorte(['lacre', 'agua', 'vencido'] as ('lacre' | 'agua' | 'vencido')[]))),
  ];
  return l.sort(() => Math.random() - 0.5);
}

/** O que se diz do que chegou estragado. */
export const RECUSA: Record<DefDaLinha['linha'], string> = {
  pizza: 'Virou uma papa! Essa eu não vou pagar, não.',
  gas: 'Esse botijão tá todo amassado! Não vou botar isso na minha cozinha.',
  agua: 'O garrafão rachou, tá vazando tudo! Assim eu não quero.',
  frete: 'Quebrou quase tudo! Vou ligar pra firma reclamar.',
};
