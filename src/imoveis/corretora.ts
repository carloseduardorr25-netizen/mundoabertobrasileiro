import * as THREE from 'three';
import { brl } from '../economy/Wallet';
import { arCondicionado, bebedouro, cadeiraGiratoria, computador } from '../world/dentro/comercio';
import { QUADRO, TELA, planta, quadro } from '../world/dentro/moveis';
import { arquivo, escrivaninha, longarina, quadroDeChaves } from '../world/dentro/servicos';
import type { Tipo } from '../world/servicos/plantas';
import { fala } from '../world/servicos/usos';
import { lookDoCorretor } from './Corretor';
import { CASAS, CORRETORA } from './dados';

const PI = Math.PI;
/** Fotos das cinco casas e o mapa, 3 por linha (feitas por `ferramentas/imoveis/fotografa.cjs`). */
const COLUNAS = 3;
let folha: THREE.Texture | null = null;
const fotos = (): THREE.Texture => {
  folha ??= new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}mapa/imoveis.webp`);
  folha.colorSpace = THREE.SRGBColorSpace;
  return folha;
};

/** A corretora de imóveis: as fotos das casas na parede, o mapa e a mesa do corretor. */
export const corretora: Tipo = {
  medida: () => ({ W: 8, D: 8, H: 3.1, piso: ['ceramica', '#e6ded0'], paredes: [{ ate: 1.0, mat: 'tinta', cor: '#1f4f8a' }, { ate: 1.06, mat: 'tinta', cor: '#ffd84a' }, { mat: 'tinta', cor: '#f6f4ec' }], teto: ['forro', '#ffffff'], luzes: [[-2, -2], [2, -2], [-2, -6], [2, -6]], lampada: '#fff8ec', forca: 4.8, fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const im = p.ctx.imoveis!;
    // a mesa do corretor, com as cadeiras dos fregueses
    p.movel(1.2, -5.6, 0, [1.7, 0.75, 0.7], () => {
      escrivaninha(m, 1.7, '#7a4a28');
      m.em(-0.55, 0, 0, PI, () => computador(m, TELA.mesa, 0.755, null));
      m.mat('liso', 0, { brilho: 0.4 });
      m.bloco([0.3, 0.012, 0.21], [0.28, 0.755, 0.05], '#fbfaf4', { tapa: false });
      m.bloco([0.12, 0.05, 0.08], [0.68, 0.755, -0.1], '#c8372d', { tapa: false });
      // a casinha de maquete
      m.bloco([0.16, 0.1, 0.12], [0.62, 0.755, 0.18], '#f2e6c8');
      m.mat('ceramica');
      m.quad([0.53, 0.855, 0.25], [0.71, 0.855, 0.25], [0.71, 0.92, 0.18], [0.53, 0.92, 0.18], '#c4562f');
      m.quad([0.71, 0.855, 0.11], [0.53, 0.855, 0.11], [0.53, 0.92, 0.18], [0.71, 0.92, 0.18], '#c4562f');
    });
    p.poe(1.2, -6.4, 0, () => cadeiraGiratoria(m, '#24406a'));
    for (const x of [0.75, 1.65]) {
      p.poe(x, -4.75, PI, () => cadeiraGiratoria(m, '#5a5f66'));
      p.assento('Cadeira', x, 0.47, -4.75, PI, () => [{ label: 'Ver as casas', run: () => im.mostra() }]);
    }
    p.pessoa(lookDoCorretor, 2.35, -6.0, -0.35, 'atende');
    fala(p, 1.9, -5.4, () => [{ label: 'Ver as casas à venda', run: () => im.mostra() }], 2.1);

    // a parede das casas: foto, nome e preço
    const [cw, ch] = [1.18, 0.74];
    CASAS.forEach((c, i) => {
      const z = -1.05 - i * 1.36;
      const moldura = () => {
        m.mat('madeira', 0, { gira: true });
        m.bloco([cw + 0.1, ch + 0.1, 0.03], [0, -ch / 2 - 0.05, 0.015], '#6f4526', { faces: 'ftdeb', tapa: false });
      };
      p.poe(-W / 2, z, PI / 2, moldura, 1.85);
      foto(i, -W / 2 + 0.034, 1.85, z, PI / 2);
      const q = im.minha(c.id);
      p.placa([c.nome.toUpperCase(), q ? 'VENDIDA' : brl(c.preco)], 1.12, 0.33, -W / 2 + 0.02, 1.26, z, PI / 2, q ? '#b3201c' : '#ffffff', q ? '#ffffff' : '#1f4f8a');
      p.ponto(c.nome, -W / 2 + 0.2, 1.5, z, 1.0, () => [{ label: 'Ver esta casa', run: () => im.uma(c) }]);
    });
    /** Um pedaço da folha de fotos na parede. */
    function foto(i: number, x: number, y: number, z: number, ry: number, w = cw, h = ch): void {
      const geo = new THREE.PlaneGeometry(w, h);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % COLUNAS) + uv.getX(k)) / COLUNAS, 1 - (Math.floor(i / COLUNAS) + 1 - uv.getY(k)) / 2);
      const q = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: fotos() }));
      q.position.copy(p.em(x, y, z));
      q.rotation.y = ry;
      q.name = 'foto na parede';
      p.alvo.add(q);
    }
    // o mapa grande no fundo, com um alfinete em cada casa
    p.poe(-1.5, -D, 0, () => { m.mat('madeira', 0, { gira: true }); m.bloco([2.5, 1.62, 0.03], [0, -0.81, 0.015], '#6f4526', { faces: 'ftdeb', tapa: false }); }, 1.85);
    foto(5, -1.5, 1.85, -D + 0.034, 0, 2.4, 1.5);
    p.ponto('Mapa das casas', -1.5, 1.6, -D + 0.3, 1.5, () => [{ label: 'Olhar o mapa', run: () => im.mostra() }]);
    p.placa([CORRETORA.nome.toUpperCase(), 'A SUA CASA ESTÁ AQUI'], 2.4, 0.5, 1.9, 2.35, -D + 0.012, 0, '#1f4f8a', '#ffd84a');

    p.movel(3.7, -7.5, -PI / 2, [0.48, 1.32, 0.6], () => arquivo(m));
    p.poe(W / 2 - 0.01, -5.9, -PI / 2, () => quadroDeChaves(m), 1.55);
    p.movel(3.45, -1.7, -PI / 2, [1.7, 0.42, 0.5], () => longarina(m, 3, '#24406a'));
    for (const z of [-2.25, -1.7, -1.15]) p.assento('Cadeira de espera', 3.45, 0.44, z, -PI / 2, () => []);
    p.movel(3.68, -3.3, -PI / 2, [0.34, 1.0, 0.34], () => bebedouro(m));
    p.poe(W / 2 - 0.01, -3.9, -PI / 2, () => arCondicionado(m), 2.2);
    p.poe(W / 2 - 0.01, -1.7, -PI / 2, () => quadro(m, QUADRO.alvara, 0.5, 0.62), 1.75);
    for (const [x, z] of [[-3.6, -7.55], [3.6, -0.5]]) { p.poe(x, z, x, () => planta(m, 1.1)); p.coluna(0.2, 0.6, x, z); }
    p.pega.push(p.em(0.4, 0, -3.2));
    p.entrega.push(p.em(-1.6, 0, -4.0));
  },
};
