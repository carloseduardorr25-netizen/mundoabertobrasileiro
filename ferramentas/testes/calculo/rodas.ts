// Folga entre os pneus desenhados e o chão desenhado. Quem abre é o rodas.cjs.
import { abreMundo, folgas, Motorista, rodas, THREE, type Roda } from './mundo';
import { MODELOS } from '../../../src/vehicles/catalogo';
import { Transito } from '../../../src/vehicles/Transito';
import { novoVeiculo } from '../../../src/vehicles/novo';
import type { NomeFeito } from '../../../src/vehicles/oficina';

const MAX = 0.01;
/** Andando: o tranco de um instante (quina, emenda da rua) pode passar do limite, até aqui. */
const TRANCO = 0.025;
const ruins: string[] = [];
const w = await abreMundo(process.argv[2]);
const { city, data, physics } = w;
const modelos = (Object.keys(MODELOS) as NomeFeito[]).filter((n) => !['barco', 'heli'].includes(MODELOS[n].kind));
const altura = (x: number, z: number, teto: number) => Math.max(data.heightAt(x, z), city.pisoDesenhado(x, z, teto));
const sorte = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);

/** Lugares: [nome, x, z, rumo, largura da rua]. */
type Lugar = [string, number, number, number, number?];
const naRua = (testa: (x: number, z: number, dx: number, dz: number) => boolean, lado: 'pista' | 'calcada', n: number, nome: string): Lugar[] => {
  const out: Lugar[] = [];
  const pt = { x: 0, z: 0, dx: 0, dz: 0 };
  for (let k = 0; k < 40000 && out.length < n; k++) {
    const v = data.vias[Math.floor(sorte() * data.vias.length)];
    if (v.pedestre || v.pista < 5 || v.s[v.s.length - 1] < 60 || (lado === 'calcada' && !v.calcada)) continue;
    const s = (nome === 'cruzamento' ? 0 : 15) + sorte() * (v.s[v.s.length - 1] - (nome === 'cruzamento' ? 0 : 30));
    if (v.bridges.some((b) => s > b.s0 - 15 && s < b.s1 + 15)) continue;
    data.viaPoint(v, s, pt);
    const o = lado === 'pista' ? v.pista / 4 : v.pista / 2 + v.calcada * 0.5;
    const [x, z] = [pt.x + pt.dz * o, pt.z - pt.dx * o];
    if (testa(x, z, pt.dx, pt.dz)) out.push([nome, x, z, Math.atan2(pt.dx, pt.dz), v.pista]);
  }
  return out;
};
const ladeira = (x: number, z: number, dx: number, dz: number) => Math.abs(data.heightAt(x + dx * 3, z + dz * 3) - data.heightAt(x - dx * 3, z - dz * 3)) / 6;
const lugares: Lugar[] = [
  ['rua de casa', 2.4, 31, Math.PI], ['rua de casa', 2.4, 60, 0], ['avenida', 30, 3, Math.PI / 2],
  ...naRua((x, z, dx, dz) => ladeira(x, z, dx, dz) < 0.01, 'pista', 4, 'plano'),
  ...naRua((x, z, dx, dz) => ladeira(x, z, dx, dz) > 0.08, 'pista', 5, 'ladeira'),
  ...naRua((x, z, dx, dz) => ladeira(x, z, dx, dz) < 0.05, 'calcada', 4, 'calçada'),
  ...naRua((x, z) => !!data.plateAt(x, z), 'pista', 5, 'cruzamento'),
];
type Pior = { min: number; max: number; onde: string };
const tabela = new Map<string, Pior>();
const conta = new Map<string, [number, number]>();
const nota = (ch: string, l: number[], onde: string) => {
  const q = tabela.get(ch) ?? { min: Infinity, max: -Infinity, onde: '' };
  const pior = Math.max(-q.min, q.max);
  q.min = Math.min(q.min, ...l);
  q.max = Math.max(q.max, ...l);
  if (Math.max(-q.min, q.max) > pior) q.onde = onde;
  tabela.set(ch, q);
  const c = conta.get(ch) ?? [0, 0];
  conta.set(ch, [c[0] + l.length, c[1] + l.filter((k) => Math.abs(k) < MAX).length]);
};
const veiculos = new Map(modelos.map((m) => [m, novoVeiculo(w.ctx, { id: m, modelo: m, name: m, color: '#ff0000', pos: new THREE.Vector3(0, -50, 0), heading: 0 })]));
const caixa = new Map<string, Roda[]>();
const roda = (m: NomeFeito, n: 0 | 1 | 2 | 3) => caixa.get(m + n) ?? caixa.set(m + n, rodas(m, n)).get(m + n)!;
for (const v of veiculos.values()) (v.pronto(), (v.litros = v.tanque?.litros ?? 0));

const mm = (q: Pior) => `${(q.min * 1000).toFixed(0).padStart(4)}..${(q.max * 1000).toFixed(0).padEnd(4)}`;

// ---------- parado: no pezinho e com alguém em cima
for (const [nome, x, z, rumo, pista = 9] of lugares) {
  city.update(x, z);
  city.prime(x, z);
  physics.step();
  for (const [m, v] of veiculos) {
    // (nas ladeiras estreitas do morro os grandes não passam)
    if (v.spec.eixos && pista < 6.5) continue;
    v.driven = false;
    v.place(new THREE.Vector3(x, altura(x, z, Infinity) + 0.02, z), rumo);
    v.step(1 / 60, null);
    for (const montado of [false, true]) {
      v.driven = montado;
      // (montado: um instante para ele assentar)
      if (montado) for (let i = 0; i < 20; i++) (v.step(1 / 60, null), physics.step());
      v.syncVisual(0);
      for (const nivel of nome === 'rua de casa' ? ([0, 1, 2] as const) : ([1] as const)) nota(`${m}|${montado ? 'montado' : 'parado'}|${nome}`, folgas(v, roda(m, nivel), altura), `${x.toFixed(0)},${z.toFixed(0)} n${nivel}`);
    }
    v.driven = false;
    v.place(new THREE.Vector3(x, -80, z), 0);
  }
}
// ---------- andando: um de cada tipo
const caminho = (id: string, de: number, ate: number, lado: number) => {
  const v = data.vias.find((q) => q.id === id)!;
  const pt = { x: 0, z: 0, dx: 0, dz: 0 };
  const out: { x: number; z: number }[] = [];
  const s1 = v.s[v.s.length - 1];
  for (let q = de; q <= Math.min(ate, s1); q += 2) (data.viaPoint(v, q, pt), out.push({ x: pt.x - pt.dz * lado, z: pt.z + pt.dx * lado }));
  return out;
};
const reta = (x0: number, z0: number, x1: number, z1: number) => Array.from({ length: 21 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / 20, z: z0 + ((z1 - z0) * i) / 20 }));
const ladeirona = data.vias.filter((v) => !v.pedestre && v.pista >= 7 && v.s[v.s.length - 1] > 100).map((v) => ({ v, sobe: Math.abs(data.heightAt(v.x[0], v.z[0]) - data.heightAt(v.x[v.x.length - 1], v.z[v.z.length - 1])) / v.s[v.s.length - 1] })).sort((a, b) => b.sobe - a.sobe)[0].v.id;
const passeios: [string, { x: number; z: number }[]][] = [
  ['calçamento', reta(1.8, 85, 1.8, 15)],
  ['lombada', reta(5, 2.8, 60, 2.8)],
  ['ladeira', caminho(ladeirona, 5, 160, 1.6)],
  ['avenida', caminho('av_quinze', 45, 160, 2)],
  ['meio-fio', reta(-75, 3, -62, 7.6)],
];
for (const m of ['bicicleta', 'titania150', 'golaco', 'ht1600'] as const) {
  const v = veiculos.get(m)!;
  for (const [nome, pts] of passeios) {
    // (o comprido não faz a curva fechada da subida na calçada)
    if (nome === 'meio-fio' && v.spec.eixos) continue;
    city.update(pts[0].x, pts[0].z);
    city.prime(pts[0].x, pts[0].z);
    physics.step();
    v.driven = true;
    v.place(new THREE.Vector3(pts[0].x, altura(pts[0].x, pts[0].z, Infinity), pts[0].z), Math.atan2(pts[2].x - pts[0].x, pts[2].z - pts[0].z));
    const mot = new Motorista(v, pts);
    const l: number[] = [];
    let t = 0;
    for (; t < 1800 && !mot.acabou; t++) {
      mot.passo(1 / 60);
      physics.step();
      if (t % 6 === 0) city.update(v.position.x, v.position.z);
      v.syncVisual(1 / 60);
      if (t % 3 === 0) {
        const f = folgas(v, roda(m, 1), altura);
        l.push(...f);
        nota(`${m}|andando|${nome}`, f, `${v.position.x.toFixed(1)},${v.position.z.toFixed(1)} a ${v.kmh().toFixed(0)} km/h`);
      }
    }
    const bom = l.filter((q) => q > -MAX && q < MAX).length / l.length;
    const q = tabela.get(`${m}|andando|${nome}`)!;
    // (subindo o meio-fio a mola chega no fim do curso por um instante)
    if (!mot.acabou || bom < (v.spec.eixos ? 0.95 : 0.985) || (nome !== 'meio-fio' && (q.min < -TRANCO || q.max > TRANCO + 0.01))) ruins.push(`${m} andando em ${nome}`);
    console.log('andando', m.padEnd(11), nome.padEnd(11), mot.acabou ? 'chegou' : 'NÃO CHEGOU', `${(t / 60).toFixed(0)} s`, 'mm', mm(tabela.get(`${m}|andando|${nome}`)!), `${(bom * 100).toFixed(1)}% com menos de 1 cm`, tabela.get(`${m}|andando|${nome}`)!.onde);
  }
  v.driven = false;
  v.place(new THREE.Vector3(0, -80, 0), 0);
}
const cols = [...new Set([...tabela.keys()].filter((k) => !k.includes('andando')).map((k) => k.split('|').slice(1).join('|')))];
console.log('folga em mm (negativo = afundado):', cols.join('  '));
for (const m of modelos) {
  const l = cols.map((c) => tabela.get(`${m}|${c}`)).filter((q) => q !== undefined);
  // (o pneu duplo dos compridos é largo: no chão torto uma beirada fica no ar)
  const mal = l.some((q) => q.min < -MAX || q.max > (MODELOS[m].spec.eixos ? 0.015 : MAX));
  if (mal) ruins.push(`${m} parado`);
  console.log((mal ? 'RUIM ' : 'ok   ') + m.padEnd(13), l.map(mm).join(' '), mal ? l.reduce((a, b) => (Math.max(-a.min, a.max) > Math.max(-b.min, b.max) ? a : b)).onde : '');
}

// ---------- o trânsito: andando, no cruzamento e estacionado
const camera = new THREE.PerspectiveCamera();
camera.position.set(0, 2, 20);
camera.updateMatrixWorld();
city.update(0, 20);
city.prime(0, 20);
const transito = new Transito(w.ctx, { list: [] } as never, city, { celular: false, camera } as never);
const quieto = { updateMatrixWorld() {} };
for (const [x, z] of [[0, 20], [-431, 122], [9, 103]]) {
  camera.position.set(x, data.heightAt(x, z) + 2, z);
  camera.updateMatrixWorld();
  city.update(x, z);
  city.prime(x, z);
  for (let t = 0; t < 1200; t++) {
    transito.update(1 / 60);
    physics.step();
    if (t % 20) continue;
    for (const c of transito.cars) {
      if (c.dist > 45) continue;
      const pecas = transito.frota.mexe(c.vaga, c.estado, c.mola);
      nota('trânsito|andando|' + (c.pecas.some((p) => p.curva && c.d >= p.ini - 3) ? 'curva' : 'reta'), folgas({ group: c.group as never, feito: { pecas } }, roda(c.nome, 2), altura), `${c.nome} ${c.group.position.x.toFixed(1)},${c.group.position.z.toFixed(1)}`);
    }
  }
}
for (const e of transito.estacionados) {
  city.update(e.onde.x, e.onde.z);
  city.prime(e.onde.x, e.onde.z);
  transito.update(1 / 60);
  nota('trânsito|parado|', folgas({ group: { ...quieto, matrixWorld: e.m } as never, feito: { pecas: transito.frota.onde(e.vaga) } }, roda(e.nome, 2), altura), `${e.nome} ${e.onde.x},${e.onde.z}`);
}
for (const [k, q] of tabela) {
  if (!k.startsWith('trânsito')) continue;
  console.log(k, 'mm', mm(q), q.onde);
  const [n, bons] = conta.get(k)!;
  console.log('  ', `${((bons / n) * 100).toFixed(1)}% de ${n} contas com menos de 1 cm`);
  if (q.min < -TRANCO || q.max > TRANCO || bons / n < 0.97) ruins.push(k);
}
console.log(ruins.length ? `PROBLEMA: ${ruins.join('; ')}` : 'tudo certo');
process.exit(ruins.length ? 1 : 0);
