// Dois toques com a moto na porta da loja (entrar na loja e montar, nas duas ordens): ninguém fica preso.
// uso: node moto-na-porta.cjs
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:200,height:100}});const er=[];p.on('pageerror',e=>er.push(e.message));
await p.goto(process.env.URL_JOGO || 'http://localhost:4173/');await p.waitForFunction(()=>window.__game&&document.getElementById('hud-overlay'),null,{timeout:90000});await p.click('#hud-overlay');await p.waitForTimeout(300);
const r = await p.evaluate(async()=>{const g=__game,V=g.player.position.constructor,I=g.servicos.interiores;let T=performance.now();
window.requestAnimationFrame=q=>{if(q.toString().includes('quadro'))window.F=q;else setTimeout(()=>q(performance.now()),0);return 0};for(let i=0;i<300&&!window.F;i++)await new Promise(r=>setTimeout(r,50));
const anda=n=>{for(let i=0;i<n;i++)F(T+=33.3)};const dorme=ms=>new Promise(r=>setTimeout(r,ms));g.needs.update=()=>{};g.clock.minutes=(2*24+10)*60;const o={};
const s=g.servicos.lista.find(q=>q.tipo==='roupas'&&q.portas.length),d=s.portas[0];const m=g.garage.list.find(v=>v.kind==='moto'||v.id==='cinquentinha')??g.pega('cinquentinha');
const lado=(k,l)=>new V(d.x+Math.cos(d.ang)*k-Math.sin(d.ang)*l,d.y+1,d.z+Math.sin(d.ang)*k+Math.cos(d.ang)*l);
const prep=()=>{g.player.teleport(lado(1.2,0));g.city.prime(d.x,d.z);m.place(lado(1.6,1.3).setY(d.y+.1),0);anda(20)};
// loja primeiro, moto no segundo toque
prep();I.entra(s,d);m.entra();anda(30);o.lojaMoto=[!!I.dentro,m.driven,!!g.player.anchor];
await dorme(500);I.sai();await dorme(500);anda(5);o.saiu=[!!I.dentro,!!g.player.anchor];
// moto primeiro, loja no segundo toque
await dorme(500);prep();m.entra();const ia=!!m.cena||m.driven;I.entra(s,d);anda(60);o.motoLoja=[ia,!!I.dentro,m.driven,!!g.player.anchor];
if(I.dentro){await dorme(500);I.sai();await dorme(500)}else m.sai();anda(80);o.livre=!g.player.anchor&&!I.dentro&&!m.driven;return o});
const ok = r.lojaMoto[0] && !r.lojaMoto[1] && !r.lojaMoto[2] && !r.saiu[0] && !r.saiu[1] && r.livre && !er.length;
console.log(JSON.stringify(r), er);
console.log(ok ? 'tudo certo' : 'FALHOU');
await b.close();
process.exit(ok ? 0 : 1);
})()
