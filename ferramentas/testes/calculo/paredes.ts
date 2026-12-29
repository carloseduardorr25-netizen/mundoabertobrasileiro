// Paredes invisíveis, só com a cidade e a física, sem navegador. Quem abre é o paredes.cjs.
import { abreMundo } from './mundo';
import { Desenho } from './desenho';
import { conta, deFora, meioDoBloco, raiosDasRuas, varre, type Achado } from './varredura';

const { city, data, physics, scene } = await abreMundo(process.argv[2]);
const { casas, metros } = raiosDasRuas(city, data);
const fixos = new Desenho(null, deFora(city, scene));
const achados: Achado[] = [];
for (const [ch, l] of casas) {
  const [x, z] = meioDoBloco(data, ch);
  for (let i = 0; i < 40; i++) city.update(x, z);
  city.prime(x, z);
  physics.step();
  varre(l, city, data, physics, fixos, achados);
}
console.log(`${(metros / 1000).toFixed(1)} km de rua, ${conta.raios} raios, ${conta.batidas} batidas em coisa sólida`);
for (const a of achados) console.log(`${a.rua} ${a.x.toFixed(1)},${a.y.toFixed(1)},${a.z.toFixed(1)} a ${a.h} m do chão, ${a.n}x: ${a.oque}`);
console.log(achados.length ? `PROBLEMA: ${achados.length} paredes invisíveis` : 'tudo certo');
process.exit(achados.length ? 1 : 0);
