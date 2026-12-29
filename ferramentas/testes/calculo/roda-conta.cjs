// Junta uma das contas desta pasta num arquivo só e roda no Node, sem navegador.
const { execFileSync, spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

module.exports = (nome) => {
  const raiz = join(__dirname, '../../..');
  const pasta = mkdtempSync(join(tmpdir(), 'conta-'));
  const saida = join(pasta, nome + '.mjs');
  try {
    execFileSync(join(raiz, 'node_modules/.bin/rolldown'), [join(__dirname, nome + '.ts'), '--platform', 'node', '--format', 'esm', '--file', saida], { cwd: raiz, stdio: ['ignore', 'ignore', 'inherit'] });
    process.exitCode = spawnSync(process.execPath, [saida, raiz, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1;
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
};
