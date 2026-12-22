import * as THREE from 'three';
import { Carroceria } from '../vehicles/models';
import type { Builder } from './Builder';
import type { City } from './city/City';
import { COL, cor } from './city/malha';
import { casasComPorta, type CasaComPorta } from './city/portas';
import { H_ALTA, chaoDoTrecho } from './city/trecho';
import { FRENTE, Lojas, type Loja } from './lojas';
import { muralTexture } from './textures';

/**
 * O começo do jogo, na Vila Nova:
 *  - Av. Sete de Setembro (leste-oeste) com o comércio do lado norte.
 *  - Rua do Calçamento descendo para o sul, com a calçada alta, até a Av. Quinze.
 *  - A praça, a casa com escada para a laje e o campinho de areia.
 *
 * As casas em volta, os postes, os fios, as árvores e os muros vêm do mapa, como no resto da cidade
 * (ferramentas/mapa/nucleo.py). Aqui o chão é plano na altura 0.
 *
 * Eixos: x = leste, z = sul, y = cima. Unidade: metros.
 */

export interface WorldInfo {
  lojas: Lojas;
  /** Centro (x) do lote da bodega, frente em z = -9. */
  bodegaX: number;
  padariaX: number;
  /** Casa da Dona Socorro: a vizinha do lado de baixo da casa do jogador. */
  vizinha: CasaComPorta | null;
  /** Áreas com nome, para mostrar onde o jogador está. */
  zones: { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
}

const LOJAS: (Loja | { id: 'padaria'; largura: number })[] = [
  { id: 'fliperama', nome: 'FLIPERAMA TURBO', sub: 'FICHAS • SINUCA', cor: '#4a78b4', barra: '#1d2b4a', bg: '#111', fg: '#ffd21f', largura: 9, dentro: 'telas' },
  { id: 'bar', nome: 'BAR DO CHICO', sub: 'CERVEJA GELADA • FORRÓ', cor: '#d9584a', barra: '#7e231b', bg: '#f6e9c4', fg: '#b3261e', largura: 8, dentro: 'mesas' },
  { id: 'padaria', largura: 10 },
  { id: 'lanhouse', nome: 'LAN HOUSE CONECTA', sub: 'INTERNET • JOGOS • R$ 1,50/H', cor: '#9accde', barra: '#24507e', bg: '#0f2f66', fg: '#ffffff', largura: 9, andar: true, dentro: 'telas' },
  { id: 'salao', nome: 'SALÃO DA NETINHA', sub: 'CORTE • ESCOVA • LUZES', cor: '#e3adc6', barra: '#a24a78', bg: '#ffffff', fg: '#c2185b', largura: 8, dentro: 'espelhos' },
  { id: 'farmacia', nome: 'FARMÁCIA POPULAR', cor: '#efeadc', barra: '#1e7a3b', bg: '#1e7a3b', fg: '#ffffff', largura: 9, dentro: 'prateleiras' },
  { id: 'restaurante', nome: 'RESTAURANTE SABOR', sub: 'SELF-SERVICE • PF • BAIÃO DE DOIS', cor: '#e59a5e', barra: '#8a3f1c', bg: '#fff3d6', fg: '#2f6a1f', largura: 11, andar: true, dentro: 'mesas' },
  { id: 'locadora', nome: 'LOCADORA ESTRELA', sub: 'FITAS • DVD • LANÇAMENTOS', cor: '#7f7cc0', barra: '#2f2c70', bg: '#ffd400', fg: '#1d1a6b', largura: 9, dentro: 'prateleiras' },
];

export function montaComeco(b: Builder, city: City): WorldInfo {
  // ---------- comércio do lado norte da avenida ----------
  let x = -50;
  let padariaX = 0;
  const lojas: { loja: Loja; cx: number }[] = [];
  for (const l of LOJAS) {
    const cx = x + l.largura / 2;
    // a padaria e a bodega (na esquina leste) têm interior: ver Padaria.ts e Bodega.ts
    if (l.id === 'padaria') padariaX = cx;
    else lojas.push({ loja: l as Loja, cx });
    x += l.largura + 0.4;
  }
  const bodegaX = x + 4.5;

  // ---------- chão: avenida, Rua do Calçamento, calçadas e praça ----------
  // degraus da calçada alta na frente da casa do jogador (porta em z = 16,6) e de cada vizinho
  const oeste = casasComPorta(city.data, -18, 27, -6.6, 93).sort((p, q) => p.z - q.z);
  const portas = [{ z: 16.6 }, ...oeste.filter((c) => c.porta.x > -7.2).map((c) => c.porta)];
  const chao = new THREE.Mesh(chaoDoTrecho(b.physics, portas), city.surfaceMat);
  chao.receiveShadow = true;
  chao.matrixAutoUpdate = false;
  chao.name = 'chão do começo';
  b.scene.add(chao);

  casaDaEscada(b);
  praca(b);
  campinho(b, city);

  // muro do quintal com as propagandas pintadas, de frente para a avenida
  b.plane(5, 1.25, [-14.4, 1.15, 9.2 - 0.12], muralTexture('#e8e1d1', 'DISK GÁS 3222-1010', '#c81e1e'), undefined, Math.PI);
  b.plane(5, 1.25, [-9.2, 1.15, 9.2 - 0.12], muralTexture('#e8e1d1', 'VOTE TONHÃO 15.123', '#0b6b2a'), undefined, Math.PI);

  // cadeiras na calçada da casa do jogador
  b.plasticChair(-5.4, H_ALTA, 21.8, Math.PI / 2, '#2c63b8');
  b.plasticChair(-5.4, H_ALTA, 22.7, Math.PI / 2 + 0.3, '#d23a2e');

  carroParado(b, -2.6, 58, Math.PI, '#e8e3d6');
  b.kombiParada(-12, -4.5, Math.PI / 2, '#2a5aa8');
  carroParado(b, 18, 4.3, -Math.PI / 2, '#3b7a3a');

  return {
    lojas: new Lojas(b, lojas),
    bodegaX,
    padariaX,
    vizinha: oeste[0] ?? null,
    zones: [
      { name: 'Sua casa (alugada)', minX: -16.5, maxX: -6.5, minZ: 13, maxZ: 27.3 },
      { name: 'Bodega do Seu Zé', minX: bodegaX - 4, maxX: bodegaX + 4, minZ: -19, maxZ: FRENTE },
      { name: 'Padaria Pão Quente', minX: padariaX - 5, maxX: padariaX + 5, minZ: -19, maxZ: FRENTE },
      { name: 'Av. Sete de Setembro', minX: -110, maxX: 110, minZ: -20, maxZ: 9 },
      { name: 'Praça', minX: 20, maxX: 44, minZ: 9, maxZ: 27 },
      { name: 'Rua do Calçamento', minX: -6.5, maxX: 6.5, minZ: 9, maxZ: 93 },
      { name: 'Campinho', minX: -84, maxX: -56, minZ: 34, maxZ: 76 },
    ],
  };
}

/**
 * Escada de concreto até a laje da casa que dá para a praça (o corpo da casa vem do mapa). O pé fica
 * num vão aberto para a praça e para a passagem que vem da Rua do Calçamento; no alto, ela acaba
 * antes da porta da casa (x = 24,5).
 */
function casaDaEscada(b: Builder): void {
  const k = b.kit;
  const hx = 22;
  const hz = 34;
  const h = 3;
  const degraus = 18;
  const espelho = h / degraus;
  const pisada = 0.25;
  const x0 = hx - 2.9;
  const z = hz - 5.55;
  const claro = cor('#c9c3b7');
  for (let s = 0; s < degraus; s++) {
    const y = espelho * (s + 1);
    k.caixa('concreto', [pisada, y, 1.1], [x0 + (s + 0.5) * pisada, 0, z], s % 2 ? COL.concreto : claro);
  }
  const fim = x0 + degraus * pisada;
  // patamar no alto, de onde se entra na laje
  k.caixa('concreto', [0.35, h, 1.1], [fim + 0.175, 0, z], COL.concreto);
  k.caixa('concreto', [0.08, 1, 1.1], [fim + 0.31, h, z], COL.concreto);
  // corrimão de cano
  const zc = hz - 6.06;
  k.haste('liso', [x0, 0.95, zc], [fim, h + 0.95, zc], 0.025, COL.ferro);
  for (let s = 0; s <= degraus; s += 3) k.haste('liso', [x0 + s * pisada, s * espelho, zc], [x0 + s * pisada, s * espelho + 0.95, zc], 0.018, COL.ferro);
  // parapeito da laje, com a abertura no alto da escada (x de 22,3 a 24)
  const casa = cor('#c7b8a4');
  k.caixa('reboco_velho', [5.3, 0.7, 0.15], [hx - 2.35, h, hz - 4.92], casa);
  k.caixa('reboco_velho', [10, 0.7, 0.15], [hx, h, hz + 4.92], casa);
  k.caixa('reboco_velho', [0.15, 0.7, 10], [hx + 4.92, h, hz], casa);
  k.caixa('reboco_velho', [0.15, 0.7, 10], [hx - 4.92, h, hz], casa);
  k.caixa('reboco_velho', [3, 0.7, 0.15], [hx + 3.5, h, hz - 4.92], casa);
  // varal com as roupas
  for (const dx of [-3, 2]) k.haste('liso', [hx + dx, h, hz + 2], [hx + dx, h + 1.6, hz + 2], 0.03, COL.ferro);
  k.haste('liso', [hx - 3, h + 1.56, hz + 2], [hx + 2, h + 1.56, hz + 2], 0.008, COL.ferro);
  const roupas = ['#c8453c', '#3f66b8', '#e6c64a', '#f1efe8', '#3f8a4a'];
  roupas.forEach((c, i) => k.caixa('liso', [0.6, 0.7, 0.02], [hx - 2.4 + i * 0.95, h + 0.86, hz + 2], cor(c), { colide: false }));
}

/** Bancos, banca de revista, orelhão e o ponto de ônibus (o piso, os canteiros e as árvores já estão no chão e no mapa). */
function praca(b: Builder): void {
  const k = b.kit;
  const Y = 0.15;
  for (const [bx, bz, ang] of [
    [28, 23, Math.PI / 2],
    [36, 13, Math.PI / 2],
    [23, 19.5, 0],
    [41, 17.5, Math.PI],
  ]) {
    k.caixa('concreto', [2, 0.09, 0.5], [bx, Y + 0.45, bz], COL.concreto, { ang, baixo: true });
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    for (const d of [-0.75, 0.75]) k.caixa('concreto', [0.14, 0.45, 0.42], [bx - s * d, Y, bz + c * d], COL.concretoEscuro, { ang });
    for (const d of [-0.5, 0.5]) b.seats.push({ name: 'Banco da praça', pos: new THREE.Vector3(bx - s * d, Y + 0.54, bz + c * d), yaw: Math.PI / 2 - ang });
  }
  b.payphone(22, 8.2, Math.PI);
  b.busStop(52, 8.3, Math.PI);
  // banca de revista: caixa de chapa verde com a tampa aberta para a praça
  const verde = cor('#2f7f4a');
  const escuro = cor('#1f5a33');
  const [cx, cz] = [42, 12];
  k.caixa('portao', [3, 2.5, 2.2], [cx, Y, cz], verde, { topo: ['liso', escuro] });
  k.caixa('liso', [3.4, 0.1, 2.9], [cx, Y + 2.5, cz + 0.2], escuro, { colide: false, baixo: true });
  k.parede('liso', '+z', cz + 1.12, cx - 1.35, cx + 1.35, Y + 0.85, Y + 1.75, cor('#171a18'));
  k.caixa('liso', [2.8, 0.06, 0.5], [cx, Y + 0.8, cz + 1.3], cor('#8a5d3b'), { colide: false, baixo: true });
  b.plane(2.7, 0.88, [cx, Y + 1.3, cz + 1.13], revistas());
  b.plane(3, 0.75, [cx, Y + 2.12, cz + 1.12], muralTexture('#2f7f4a', 'BANCA DO ZECA', '#ffffff'));
}

/** Capas de revista e gibis penduradas na banca. */
function revistas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 84;
  const g = c.getContext('2d')!;
  g.fillStyle = '#23170f';
  g.fillRect(0, 0, 256, 84);
  const cores = ['#d23a2e', '#f2c12e', '#2f8f3a', '#2c63b8', '#f28ab0', '#e98d2f', '#6a3fa0', '#f4efe2'];
  let s = 17;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let l = 0; l < 3; l++) {
    for (let i = 0; i < 13; i++) {
      const x = 3 + i * 19.5;
      const y = 3 + l * 27;
      g.fillStyle = cores[Math.floor(rnd() * cores.length)];
      g.fillRect(x, y, 17, 24);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fillRect(x + 2, y + 2, 13, 4);
      g.fillStyle = 'rgba(40,20,20,0.55)';
      g.beginPath();
      g.arc(x + 8.5, y + 14, 4 + rnd() * 2, 0, 7);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Traves e as linhas de cal do campinho (a areia do chão vem do mapa). */
function campinho(b: Builder, city: City): void {
  const k = b.kit;
  const [cx, cz] = [-69.5, 54.5];
  const [hx, hz] = [12, 18];
  const cal = cor('#f6f2e6');
  const y = (x: number, z: number) => city.data.heightAt(x, z) + 0.02;
  const linha = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 4));
    const dx = (x1 - x0) / n;
    const dz = (z1 - z0) / n;
    const l = Math.hypot(dx, dz);
    const [px, pz] = [(-dz / l) * 0.06, (dx / l) * 0.06];
    for (let i = 0; i < n; i++) {
      const [ax, az, ex, ez] = [x0 + dx * i, z0 + dz * i, x0 + dx * (i + 1), z0 + dz * (i + 1)];
      // a cal some em alguns pedaços: o pessoal joga ali todo dia
      if ((i * 7 + Math.round(x0 + z0)) % 5 === 0 && n > 3) continue;
      k.pb.mat('concreto');
      k.pb.quad([ax + px, y(ax, az), az + pz], [ax - px, y(ax, az), az - pz], [ex - px, y(ex, ez), ez - pz], [ex + px, y(ex, ez), ez + pz], cal, 0, [0, 1, 0]);
    }
  };
  linha(cx - hx, cz - hz, cx + hx, cz - hz);
  linha(cx - hx, cz + hz, cx + hx, cz + hz);
  linha(cx - hx, cz - hz, cx - hx, cz + hz);
  linha(cx + hx, cz - hz, cx + hx, cz + hz);
  linha(cx - hx, cz, cx + hx, cz);
  const trave = cor('#eceae2');
  for (const gz of [cz - hz, cz + hz]) {
    const fundo = Math.sign(gz - cz) * 1.1;
    const g = y(cx, gz) - 0.02;
    for (const dx of [-2.5, 2.5]) {
      k.haste('liso', [cx + dx, g, gz], [cx + dx, g + 2.1, gz], 0.045, trave);
      k.haste('liso', [cx + dx, g + 2.1, gz], [cx + dx, g + 0.05, gz + fundo], 0.02, trave);
      b.physics.addStaticCylinder(0.06, 2.1, [cx + dx, g + 1.05, gz]);
    }
    k.haste('liso', [cx - 2.545, g + 2.1, gz], [cx + 2.545, g + 2.1, gz], 0.045, trave);
  }
}

/** Carro popular estacionado (o mesmo desenho dos que passam na avenida). */
function carroParado(b: Builder, x: number, z: number, rotY: number, cor: string): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  new Carroceria(g, 'carro_popular', cor);
  b.scene.add(g);
  b.physics.addStaticBox([1.6, 0.8, 3.7], [x, 0.65, z], rotY);
  b.physics.addStaticBox([1.35, 0.6, 2.2], [x - Math.sin(rotY) * 0.35, 1.35, z - Math.cos(rotY) * 0.35], rotY);
}
