// Dirige por todas as ruas da cidade com um veículo de cada tipo e conta onde alguma coisa segurou.
// Bicicleta nos becos e ruas estreitas, moto e carro nas do meio, caminhão nas largas. Quem abre é o ruas.cjs.
import { abreMundo, Desenho, Motorista, THREE } from './mundo';
import { deFora } from './varredura';
import { novoVeiculo } from '../../../src/vehicles/novo';
import type { NomeFeito } from '../../../src/vehicles/oficina';

const quem = (process.argv[3] ?? 'golaco') as NomeFeito;
const FAIXA: Partial<Record<NomeFeito, [number, number]>> = { bicicleta: [0, 5.5], titania150: [5.5, 7], golaco: [7, 8], ht1600: [8, 99] };
const w = await abreMundo(process.argv[2]);
const { city, data, physics } = w;
const [de, ate] = FAIXA[quem] ?? [0, 99];
// com `calcada`, sobe e desce o meio-fio em zigue-zague; ou o id de uma via só
const zigue = process.argv[4] === 'calcada';
const so = zigue ? undefined : process.argv[4];
const comp = (v: (typeof data.vias)[number]) => v.s[v.s.length - 1];
// (escada e trilha da serra não são lugar de roda)
const vias = data.vias.filter((v) => (so ? v.id === so : v.pista >= de && v.pista < ate && comp(v) > 12 && v.tipo !== 'escadaria' && v.tipo !== 'trilha' && (quem === 'bicicleta' || !v.pedestre)));
const v = novoVeiculo(w.ctx, { id: 'teste', modelo: quem, name: '', color: '#ff0000', pos: new THREE.Vector3(0, -60, 0), heading: 0 });
v.pronto();
v.driven = true;
const pt = { x: 0, z: 0, dx: 0, dz: 0 };
const fixos = new Desenho(null, deFora(city, w.scene));
const altura = (x: number, z: number) => Math.max(data.heightAt(x, z), city.pisoDesenhado(x, z));
let [km, trechos, ruins, desvios] = [0, 0, 0, 0];
type P2 = { x: number; z: number };

/** Dirige pelos pontos; devolve onde parou (null = chegou). */
function vai(pts: P2[], max: number, ini = 0): { x: number; z: number; oque: string } | null {
  const [a, b] = [pts[ini], pts[Math.min(ini + 2, pts.length - 1)]];
  for (let i = 0; i < 8; i++) city.update(a.x, a.z);
  city.prime(a.x, a.z);
  physics.step();
  // (tanque cheio e sem amassado: aqui só interessa a rua)
  v.litros = v.tanque?.litros ?? 0;
  v.dano = v.risco = 0;
  v.place(new THREE.Vector3(a.x, altura(a.x, a.z), a.z), Math.atan2(b.x - a.x, b.z - a.z));
  physics.step();
  const m = new Motorista(v, pts.slice(ini), max);
  let parado = 0;
  for (let t = 0; t < 60 * (20 + pts.length) && !m.acabou; t++) {
    const antes = v.speed;
    m.passo(1 / 60);
    physics.step();
    if (t % 6 === 0) city.update(v.position.x, v.position.z);
    parado = Math.abs(v.speed) < 0.7 ? parado + 1 : 0;
    if (antes - v.speed <= 1 && parado < 60) continue;
    const p = v.position;
    // o que está encostado nele e se dá para ver
    const d = new Desenho(city);
    const [hx, hy, hz] = v.spec.half;
    const perto: string[] = [];
    const giro = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), v.heading);
    physics.world.intersectionsWithShape({ x: p.x, y: p.y + hy + 0.15, z: p.z }, giro, new physics.R.Cuboid(hx + 0.2, hy, hz + 0.4), (c) => {
      if (c.parent() && !c.parent()!.isFixed()) return true;
      const q = c.projectPoint({ x: p.x + Math.sin(v.heading) * hz, y: p.y + 0.6, z: p.z + Math.cos(v.heading) * hz }, false)?.point;
      if (!q) return true;
      const ve = d.perto(new THREE.Vector3(q.x, q.y, q.z), 0.25) || fixos.perto(new THREE.Vector3(q.x, q.y, q.z), 0.25);
      perto.push(`tipo ${c.shape.type} em ${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)} ${ve ? 'visível' : 'INVISÍVEL'}`);
      return true;
    });
    return { x: p.x, z: p.z, oque: `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} de ${(antes * 3.6).toFixed(0)} para ${v.kmh().toFixed(0)} km/h, ${m.fora.toFixed(1)} m fora do caminho: ${perto.join('; ') || 'NADA ENCOSTADO'}` };
  }
  return m.acabou ? null : { x: v.position.x, z: v.position.z, oque: `${v.position.x.toFixed(1)},${v.position.z.toFixed(1)} demorou demais` };
}

for (const via of vias) {
  const L = comp(via);
  // (nas avenidas de duas pistas o meio é canteiro; no beco, pelo meio)
  const lado = via.pista > 14 ? via.pista / 4 : via.pista < 3 ? 0 : Math.min(via.pista / 4, 2);
  const mais = v.spec.half[2] + 1;
  // pedaços entre as rotatórias (dentro delas quem confere é o barreiras.cjs)
  const pedacos: P2[][] = [[]];
  for (let s = mais; s <= L - mais; s += via.pista < 3 ? 1 : 2) {
    data.viaPoint(via, s, pt);
    const o = zigue && s % 36 > 18 && via.calcada ? (via.pista + via.largura) / 4 : lado;
    const p = { x: pt.x - pt.dz * o, z: pt.z + pt.dx * o };
    const roda = data.roundabouts.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < r.ro + 24);
    const l = pedacos[pedacos.length - 1];
    if (!roda) l.push(p);
    else if (l.length) pedacos.push([]);
  }
  km += L / 1000;
  const max = via.pista < 3 ? 3.5 : zigue ? 6 : 14;
  for (const pts of pedacos) {
    if (pts.length < 4) continue;
    trechos++;
    let caminho = pts;
    for (let vez = 0, ini = 0; vez < 12; vez++) {
      const r = vai(caminho, max, ini);
      if (!r) break;
      // coisa que se vê no meio do beco (poste): dá para passar do lado?
      const k = pts.reduce((m, p, i) => (Math.hypot(p.x - r.x, p.z - r.z) < Math.hypot(pts[m].x - r.x, pts[m].z - r.z) ? i : m), 0);
      ini = Math.max(0, k - 5);
      const passou = !zigue && !/INVIS|NADA/.test(r.oque) && [0.5, -0.5, 0.8, -0.8, 1.1, -1.1].some((o) => {
        const novo = caminho.map((p, i) => {
          const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
          const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          const f = Math.max(0, Math.min(1, (6 - Math.abs(i - k - 1)) / 3));
          return { x: p.x + ((b.z - a.z) / l) * o * f, z: p.z - ((b.x - a.x) / l) * o * f };
        });
        if (vai(novo.slice(0, Math.min(novo.length, k + 9)), max, ini)) return false;
        caminho = novo;
        ini = Math.min(novo.length - 3, k + 5);
        return true;
      });
      if (passou && ++desvios) continue;
      ini = k + 6;
      // (na calçada há muro, poste e árvore de verdade: só conta o que não se vê, ou o próprio chão)
      const chao = !/tipo (1|10) /.test(r.oque);
      if (!zigue || /INVIS|NADA/.test(r.oque) || chao) {
        ruins++;
        console.log(`${via.id} (${via.tipo}, ${via.pista} m) ${r.oque}`);
      }
      if (ini > pts.length - 4) break;
    }
  }
}
console.log(`${quem}: ${vias.length} vias, ${km.toFixed(1)} km em ${trechos} trechos; ${desvios} desvios de poste ou árvore no meio do caminho; ${ruins} lugares que seguraram`);
process.exit(ruins ? 1 : 0);
