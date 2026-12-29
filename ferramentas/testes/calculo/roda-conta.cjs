// Junta uma das contas desta pasta num arquivo só, para rodar no Node (`roda`) ou na página (`junta`).
const { execFileSync, spawnSync } = require('node:child_process');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const raiz = join(__dirname, '../../..');
const compila = (nome, formato, usa) => {
  const pasta = mkdtempSync(join(tmpdir(), 'conta-'));
  const saida = join(pasta, nome + '.mjs');
  try {
    execFileSync(join(raiz, 'node_modules/.bin/rolldown'), [join(__dirname, nome + '.ts'), '--platform', formato === 'esm' ? 'node' : 'browser', '--format', formato, '--file', saida], { cwd: raiz, stdio: ['ignore', 'ignore', 'inherit'] });
    return usa(saida);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
};
exports.junta = (nome, formato) => compila(nome, formato, (f) => readFileSync(f, 'utf8'));
exports.roda = (nome, args = process.argv.slice(2)) => {
  process.exitCode = compila(nome, 'esm', (f) => spawnSync(process.execPath, [f, raiz, ...args], { stdio: 'inherit' })).status ?? 1;
};
