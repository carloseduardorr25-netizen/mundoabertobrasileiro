import type { Planta } from '../../world/servicos/Planta';
import type { Assento } from './Cliente';
import { lugarDaPlanta, type Estacao, type Posto } from './Lugar';
import type { CasaId } from './dados';

const PI = Math.PI;

/** As mesas livres do salão viram postos de atendimento, numeradas da porta para dentro. */
function mesas(p: Planta): Posto[] {
  return p.mesas
    .filter((q) => !q.ocupada)
    .sort((a, b) => b.z - a.z || a.x - b.x)
    .map((q, i) => ({
      nome: `Mesa ${i + 1}`, balcao: false, x: q.x, y: 1, z: q.z, raio: 1.5,
      // (serve-se por trás ou pela frente, longe das cadeiras de quem está sentado)
      de: { x: q.x + (q.x > 0.5 ? -0.75 : 0.75), z: q.z + 0.78 },
      assentos: [-1, 1].map((l): Assento => ({ x: q.x + l * 0.7, z: q.z, ry: (-l * PI) / 2, h: q.assento })),
      prato: [-1, 1].map((l): [number, number, number] => [q.x + l * 0.22, q.alto + 0.004, q.z]),
    }));
}

function cozinha(casa: CasaId, p: Planta, chefeEm: { x: number; z: number }, estacoes: Estacao[], postos: Posto[]): void {
  const { itens } = p.cena;
  let antes: typeof itens = [];
  p.ctx.cozinha?.liga(p, {
    casa, lugar: lugarDaPlanta(p), chefe: p.s.dono, chefeEm, estacoes, postos,
    fim: { ...chefeEm, texto: `Acabou o turno! Fale com ${p.s.dono}` },
    // no turno, só vale o que é do trabalho (e a porta)
    poe: (novos) => {
      antes = [...itens];
      itens.length = 0;
      itens.push(...novos, ...antes.filter((i) => i.name === 'Porta da rua'));
    },
    tira: () => {
      itens.length = 0;
      itens.push(...antes);
    },
  });
}

export function cozinhaDoRestaurante(p: Planta): void {
  const { D } = p.o;
  const z = -D + 0.4;
  const de = z + 0.78;
  cozinha('restaurante', p, { x: 2.75, z: -6.15 }, [
    { tipo: 'fogo', fogo: 'chapa', nome: 'Chapa', x: -1.35, y: 1.1, z: z + 0.2, raio: 1.05, de: { x: -1.35, z: de }, vagas: [[-1.72, 1.08, z + 0.02], [-1.35, 1.08, z + 0.02], [-0.98, 1.08, z + 0.02]] },
    { tipo: 'monta', nome: 'Panelas', x: -3.4, y: 1.1, z: z + 0.2, raio: 1.05, de: { x: -3.4, z: de } },
    { tipo: 'pega', nome: 'Geladeira', da: ['caju', 'refri'], x: 4.3, y: 1.1, z: z + 0.3, raio: 1.3, de: { x: 4.2, z: de + 0.1 } },
    { tipo: 'lixo', nome: 'Lixeira', x: 0.02, y: 0.6, z: z + 0.1, raio: 0.8, de: { x: 0.05, z: de } },
  ], mesas(p));
}

export function cozinhaDaPizzaria(p: Planta): void {
  const { D, W } = p.o;
  const z = -D + 0.4;
  const de = z + 0.78;
  cozinha('pizzaria', p, { x: 0.2, z: -6.0 }, [
    { tipo: 'monta', nome: 'Bancada da massa', x: 0.35, y: 1.1, z: z + 0.2, raio: 1.05, de: { x: 0.35, z: de } },
    { tipo: 'fogo', fogo: 'forno', nome: 'Forno a lenha', x: -2.7, y: 1.2, z: -D + 1.85, raio: 1.35, de: { x: -2.7, z: -D + 2.55 }, vagas: [[-2.7, 1.035, -D + 1.86], [-3.16, 1.035, -D + 1.86], [-2.24, 1.035, -D + 1.86]] },
    { tipo: 'corta', nome: 'Tábua de corte', x: 2.1, y: 1.1, z: z + 0.2, raio: 0.95, de: { x: 2.1, z: de } },
    { tipo: 'pega', nome: 'Geladeira', da: ['guarana', 'laranja'], x: W / 2 - 0.85, y: 1.1, z: -7.6, raio: 1.1, de: { x: W / 2 - 1.15, z: -7.6 } },
    { tipo: 'lixo', nome: 'Lixeira', x: -1.05, y: 0.6, z: z + 0.05, raio: 0.8, de: { x: -1.05, z: de } },
  ], mesas(p));
}

export function cozinhaDoBar(p: Planta): void {
  const { D, W } = p.o;
  const atras = -6.92;
  const bancos = [-1.6, -0.55, 0.5, 1.55].map((x, i): Posto => ({
    nome: `Balcão ${i + 1}`, balcao: true, x, y: 1.2, z: -6.15, raio: 1.05, de: { x, z: atras },
    assentos: [{ x, z: -5.45, ry: PI, h: 0.76 }], prato: [[x, 1.045, -6.02]],
  }));
  cozinha('bar', p, { x: -1.4, z: -7.3 }, [
    { tipo: 'enche', nome: 'Torneira de chope', da: ['cerveja'], x: -0.02, y: 1.25, z: -6.35, raio: 0.8, de: { x: -0.02, z: atras } },
    { tipo: 'monta', nome: 'Canto dos drinques', x: 2.1, y: 1.2, z: -6.35, raio: 0.85, de: { x: 2.05, z: atras } },
    { tipo: 'pega', nome: 'Geladeira', da: ['refribar'], x: 1.8, y: 1.1, z: -D + 0.7, raio: 1.0, de: { x: 1.8, z: -D + 1.15 } },
    { tipo: 'fogo', fogo: 'brasa', nome: 'Churrasqueira', x: W / 2 - 0.4, y: 1.0, z: -D + 1.6, raio: 1.15, de: { x: W / 2 - 1.05, z: -D + 1.6 }, vagas: [[W / 2 - 0.4, 0.935, -D + 1.6], [W / 2 - 0.4, 0.935, -D + 1.3], [W / 2 - 0.4, 0.935, -D + 1.9]] },
    { tipo: 'lixo', nome: 'Lixeira', x: 2.95, y: 0.6, z: -D + 0.3, raio: 0.75, de: { x: 2.9, z: -D + 1.0 } },
  ], [...bancos, ...mesas(p)]);
}
