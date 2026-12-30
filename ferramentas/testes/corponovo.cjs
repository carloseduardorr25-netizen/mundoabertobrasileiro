// O personagem novo (teste) nos Ajustes: liga, anda, corre, troca de roupa, volta ao de sempre e fica guardado.
// uso: node corponovo.cjs   (URL_JOGO, padrão http://localhost:4182/?sem-abertura)
const { chromium } = require('playwright');
const URL_ = process.env.URL_JOGO || 'http://localhost:4182/?sem-abertura';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true })).newPage();
  const erros = []; p.on('pageerror', (e) => erros.push(e.message));
  let mal = 0; const diz = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'ERRO', n, x); if (!ok) mal++; };
  const pronto = () => p.waitForFunction(() => window.__game && document.getElementById('hud-overlay'), null, { timeout: 60000 });
  await p.goto(URL_); await pronto();
  diz('começa com o de sempre', await p.evaluate(() => !__game.player.look.real && __game.ajustes.agora.corpo === 'atual'));
  await p.evaluate(() => document.querySelector('.ov-ajustes').click());
  await p.click('.aj-linha[data-de=corpo] button[data-v=novo]');
  await p.waitForFunction(() => __game.player.look.real?.mesh.visible, null, { timeout: 30000 });
  diz('o botão dos Ajustes liga o novo', true);
  const r = await p.evaluate(async () => {
    const g = __game, L = g.player.look, V = L.mesh.position.clone(); const o = {};
    // pé mais baixo no chão, passo a passo, e troca macia de um jeito para o outro
    L.group.updateMatrixWorld(true); const m = L.real.mesh; const P = m.geometry.attributes.position;
    const baixo = () => { m.skeleton.bones[0].parent.updateWorldMatrix(true, true); m.updateMatrixWorld(true); m.skeleton.update(); let y = 9; for (let i = 0; i < P.count; i += 1) { if (P.getY(i) > 0.03) continue; V.fromBufferAttribute(P, i); m.applyBoneTransform(i, V); y = Math.min(y, V.y); } return y; };
    const pose = L.pose; const solto = g.player.syncVisual; const anda = (v, t) => { const l = []; for (let i = 0; i < t; i++) { pose.call(L, 'anda', 1 / 30, () => L.anda(v / 30, v)); if (i > 15) l.push(baixo()); } return [Math.min(...l), Math.max(...l)]; };
    o.passo = anda(1.6, 60); o.corre = anda(6, 45); for (let i = 0; i < 20; i++) pose.call(L, 'parado', 1 / 30, () => L.idle(i / 30)); o.parado = baixo();
    o.tri = m.geometry.index.count / 3; o.foto = m.material.map.image.width;
    const casa = L.outfit; L.setOutfit({ ...casa, name: 'outra' }); o.outra = [m.visible, L.mesh.material.visible]; L.setOutfit(casa); o.volta = [m.visible, L.mesh.material.visible];
    return o;
  });
  diz('andando a sola fica no chão', Math.abs(r.passo[0]) < 0.035 && Math.abs(r.passo[1]) < 0.035, r.passo.map((x) => x.toFixed(3)).join(' a '));
  diz('correndo não afunda', r.corre[0] > -0.05, r.corre.map((x) => x.toFixed(3)).join(' a '));
  diz('parado com a sola no chão', Math.abs(r.parado) < 0.03, r.parado.toFixed(3));
  diz('leve no celular', r.tri < 12000 && r.foto === 1024, `${r.tri} triângulos, imagem de ${r.foto}`);
  diz('outra roupa usa o corpo de sempre, e a de começo volta', !r.outra[0] && r.outra[1] && r.volta[0] && !r.volta[1]);
  const salvo = await p.evaluate(() => JSON.parse(JSON.stringify(__game.salvo.foto())));
  diz('a escolha vai para o jogo salvo', JSON.stringify(salvo).includes('"corpo":"novo"'));
  await p.evaluate(() => __game.ajustes.poe({ corpo: 'atual' }));
  diz('volta para o de sempre', await p.evaluate(() => !__game.player.look.real && __game.player.look.mesh.material.visible));
  await p.evaluate((j) => __game.salvo.aplica(j), salvo);
  diz('o jogo salvo traz o novo de volta', await p.waitForFunction(() => __game.player.look.real?.mesh.visible, null, { timeout: 15000 }).then(() => true, () => false));
  diz('sem erros na página', !erros.length, erros.slice(0, 3).join(' | '));
  console.log(mal ? `${mal} ERRO(S)` : 'tudo certo'); await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message.slice(0, 600)); process.exit(1); });
