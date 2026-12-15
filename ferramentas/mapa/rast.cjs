// node rast.cjs entrada.svg saida.png [largura]
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [inp, out, wArg] = process.argv.slice(2);
  const w = Number(wArg || 1500);
  const svg = fs.readFileSync(inp, 'utf8');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: w, height: Math.round(w * 2 / 3) } });
  await p.setContent(`<html><body style="margin:0">${svg.replace(/width="\d+" height="\d+"/, `width="${w}" height="${Math.round(w * 2 / 3)}"`)}</body></html>`);
  await p.screenshot({ path: out });
  await b.close();
})();
