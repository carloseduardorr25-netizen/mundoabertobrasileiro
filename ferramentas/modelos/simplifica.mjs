// Usado por leves.py: diminui os triângulos com o meshoptimizer.
// node simplifica.mjs <pasta do npm> <pasta dos dados> <perto> <medio> <longe>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [npm, tmp, ...alvos] = process.argv.slice(2);
const { MeshoptSimplifier: S } = await import(pathToFileURL(path.join(npm, 'node_modules/meshoptimizer/index.js')).href);
await S.ready;
S.useExperimentalFeatures = true;
const le = (n, T) => {
  const b = fs.readFileSync(path.join(tmp, n));
  return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const grava = (n, a) => fs.writeFileSync(path.join(tmp, n), Buffer.from(a.buffer, a.byteOffset, a.byteLength));
const [perto, medio, longe] = alvos.map((n) => Number(n) * 3);

// com a imagem: a normal e a posição na imagem pesam na escolha
const p = le('p', Float32Array);
const a = le('a', Float32Array);
const i = le('i', Uint32Array);
const pesos = [0.3, 0.3, 0.3, 0.6, 0.6];
for (const [nome, alvo] of [['perto', perto], ['medio', medio]]) {
  const [r, erro] = S.simplifyWithAttributes(i, p, 3, a, 5, pesos, null, alvo, 0.05, ['Permissive']);
  grava(nome, r);
  console.log('  ', nome, r.length / 3, 'erro', erro.toFixed(4));
}
// de longe: pontos soldados, a cor pesa (vidro, farol e pneu continuam no lugar)
const [r, erro] = S.simplifyWithAttributes(le('iw', Uint32Array), le('pw', Float32Array), 3, le('cw', Float32Array), 3, [0.35, 0.35, 0.35], null, longe, 0.2, []);
grava('longe', r);
console.log('   longe', r.length / 3, 'erro', erro.toFixed(4));
