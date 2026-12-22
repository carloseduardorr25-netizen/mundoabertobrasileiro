// Fotos de estúdio dos veículos. uso: node estudio.cjs saida.png colunas larguraxaltura '[{"veiculo":"fusca","volta":30}, ...]'
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
(async () => {
  const [saida, col, tela, lista] = process.argv.slice(2);
  const [L, A] = tela.split('x').map(Number);
  const raiz = path.join(__dirname, '../..');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'estudio-'));
  execFileSync(path.join(raiz, 'node_modules/.bin/rolldown'), [path.join(__dirname, 'estudio.ts'), '--format', 'iife', '--file', path.join(tmp, 'e.js')], { cwd: raiz, stdio: ['ignore', 'ignore', 'inherit'] });
  fs.writeFileSync(path.join(tmp, 'e.html'), '<!doctype html><meta charset="utf-8"><body><script src="e.js"></script>');
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: L, height: A } });
  page.on('pageerror', (e) => console.log('ERRO', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('ERRO', m.text().slice(0, 1500)));
  await page.goto('file://' + path.join(tmp, 'e.html'));
  const fotos = [];
  for (const o of JSON.parse(lista)) {
    const r = await page.evaluate(([o, L, A]) => ({ ...window.foto(o, L, A), img: document.querySelector('canvas').toDataURL('image/png') }), [o, L, A]);
    console.log(o.veiculo, 'nivel', o.nivel ?? 0, 'triangulos', r.tri.join('+'), r.ms, 'ms');
    fotos.push(r.img);
  }
  const c = Number(col);
  const linhas = Math.ceil(fotos.length / c);
  await page.setViewportSize({ width: L * c, height: A * linhas });
  await page.setContent(`<body style="margin:0;line-height:0;width:${L * c}px">${fotos.map((f) => `<img src="${f}" width=${L} height=${A}>`).join('')}`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: saida });
  await browser.close();
  fs.rmSync(tmp, { recursive: true });
})().catch((e) => { console.log(e.message); process.exit(1); });
