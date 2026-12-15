const { chromium } = require('playwright');
(async () => {
  const [inp, out, w] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: Number(w || 1420), height: 900 } });
  await p.goto('file://' + require('path').resolve(inp));
  await p.screenshot({ path: out, fullPage: true });
  await b.close();
})();
