{
const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = (n, d = 1) => Number(n).toLocaleString('pt-BR', {maximumFractionDigits: d});
const svg = $('mapa');
const msg = $('msg');
const info = $('info');
const W = 3000;
const H = 2000;
const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const COR_CLASSE = {pop: '#e7b7a0', med: '#e9d3a3', rica: '#cfe0b4', cen: '#d9c2dc', pub: '#c7d6ee', ind: '#d3cbbf', nat: '#cfe7d2', rur: '#e3dcae'};
const NOME_CLASSE = {pop: 'Popular', med: 'Classe média', rica: 'Rica', cen: 'Comércio e serviços', pub: 'Serviços públicos', ind: 'Indústria e oficinas', nat: 'Natureza e lazer', rur: 'Rural'};
const COR_GRUPO = {comercio: '#d04a2f', publico: '#2f6fd0', lazer: '#2f9e5b', veiculo: '#7a5230', trabalho: '#6b6b6b', marco: '#b8860b'};
const NOME_GRUPO = {comercio: 'comércio', publico: 'serviço público', lazer: 'lazer', veiculo: 'carro e moto', trabalho: 'trabalho', marco: 'marco'};
const PRIO = {marco: 0, publico: 1, lazer: 2, comercio: 3, veiculo: 4, trabalho: 4};
const COR_VIA = {
  anel: '#3a3a3a', beiramar: '#3a3a3a', av_comercial: '#3a3a3a', av_bairro: '#454545', via_industrial: '#4d4d4d',
  av_lagoa: '#454545', rua_centro: '#555', rua_arborizada: '#5b5b5b', rua_calcamento: '#7b6a58', rua_residencial: '#606060',
  rua_conjunto: '#666', estrada_terra: '#a8794d', rua_popular: '#6e6e6e', estrada_serra: '#6e6255', ladeira: '#8a8a8a',
  calcadao: '#d9c9a8', beco: '#9a9a9a', trilha: '#8b6b45',
};
const COR_PISO = {areia: '#d8c08a', escada: '#b0b0b0'};
const NOME_PISO = {asfalto: 'asfalto', asfalto_ruim: 'asfalto remendado', paralelepipedo: 'paralelepípedo', terra: 'terra', cimento: 'cimento', pedra_portuguesa: 'pedra portuguesa', areia: 'areia', escada: 'escadaria'};
const COR_MIOLO = {estacionamento: '#cfcfcf', bosque: '#a9cf98', quintais: '#d8e6c4', patio: '#d9d4cc', roca: '#c9d98f'};
const NOME_JUNCAO = {rotatoria: 'Rotatória', semaforo: 'Semáforo', preferencial: 'Cruzamento com preferencial'};
const CARDS = new Set(['vilanova', 'morro', 'esperanca', 'residencial', 'palmeiras', 'alto', 'jardim', 'centro', 'praia', 'publica', 'lagoa', 'rural', 'distrito', 'industrial', 'serra']);

let D = null;
const vb = {x: 0, y: 0, w: W, h: H};
const G = {};
const marcas = [];    // {n, r, x, z}: pontos com tamanho fixo na tela
const rotulos = [];   // {t, x, z, n, prio, rr, dy}: nomes de regiões e lugares
const pois = [];      // {t, x, z, w, prio}: nomes dos serviços, só de perto
const blocosRot = [];

const el = (tag, at, pai) => {
  const n = document.createElementNS(NS, tag);
  for (const k in at) n.setAttribute(k, at[k]);
  if (pai) pai.appendChild(n);
  return n;
};
const grupo = (id, at = {}) => (G[id] = el('g', Object.assign({id}, at), svg));
const fino = {'vector-effect': 'non-scaling-stroke'};
const marca = (n, r, x, z) => { marcas.push({n, r, x, z}); return n; };

function montar() {
  el('rect', {x: -4000, y: -4000, width: W + 8000, height: H + 8000, fill: '#8db27a'}, svg);
  const reg = grupo('c-reg');
  D.regioes.forEach((r, i) => {
    el('path', {d: r.d, fill: r.id === 'mata' ? '#8db27a' : COR_CLASSE[r.classe], 'fill-rule': 'evenodd', 'data-r': i}, reg);
  });
  const rel = grupo('c-rel', {'pointer-events': 'none', fill: 'none', stroke: '#5b3b1f'});
  for (const c of D.curvas) {
    if (c.d) el('path', Object.assign({d: c.d, 'stroke-width': c.y % 50 ? 0.8 : 1.6, 'stroke-opacity': c.y % 50 ? 0.35 : 0.55}, fino), rel);
  }
  const ag = grupo('c-agua', {'pointer-events': 'none'});
  el('path', {d: D.agua.praia, fill: '#f1d999'}, ag);
  el('path', {d: D.agua.mar, fill: '#59a7d6'}, ag);
  for (const r of D.agua.riachos) el('path', {d: r.d, fill: 'none', stroke: '#59a7d6', 'stroke-width': r.w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}, ag);
  el('path', {d: D.agua.lagoa, fill: '#59a7d6', 'fill-rule': 'evenodd'}, ag);
  el('path', {d: D.agua.ilha, fill: '#a9cf98'}, ag);
  const vd = grupo('c-verde', {'pointer-events': 'none'});
  for (const [t, d] of Object.entries(D.verdes)) el('path', {d, fill: t === 'agua' ? '#59a7d6' : '#a9cf98', 'fill-rule': 'evenodd'}, vd);
  const mi = grupo('c-mio', {'pointer-events': 'none'});
  for (const [t, d] of Object.entries(D.miolos)) el('path', {d, fill: COR_MIOLO[t] || '#ddd'}, mi);
  const lo = grupo('c-lot', {'pointer-events': 'none', fill: 'none', stroke: '#7a6a5a', 'stroke-opacity': 0.75});
  for (const d of Object.values(D.lotes)) el('path', Object.assign({d, 'stroke-width': 0.5}, fino), lo);
  const ru = grupo('c-rua', {'pointer-events': 'none', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
  for (const r of D.ruas) {
    const at = {d: r.d, stroke: COR_PISO[r.p] || COR_VIA[r.t] || '#666', 'stroke-width': D.tipos[r.t][0]};
    if (r.t === 'trilha') at['stroke-dasharray'] = '6 4';
    el('path', at, ru);
  }
  const cz = grupo('c-cruz');
  for (const [t, x, z, raio] of D.cruzamentos) {
    if (t === 'rotatoria') el('circle', Object.assign({cx: x, cy: z, r: raio, fill: '#9cc98a', stroke: '#333', 'stroke-width': 1.5, 'data-j': t}, fino), cz);
    else marca(el('circle', Object.assign({cx: x, cy: z, fill: t === 'semaforo' ? '#f2c200' : '#fff', stroke: '#222', 'stroke-width': 1, 'data-j': t}, fino), cz), t === 'semaforo' ? 4.5 : 3, x, z);
  }
  const bu = grupo('c-bus');
  for (const l of D.onibus) el('path', Object.assign({d: l.d, fill: 'none', stroke: l.cor, 'stroke-width': 3.5, 'stroke-opacity': 0.9, 'pointer-events': 'none', 'stroke-linejoin': 'round'}, fino), bu);
  for (const [x, z, ls] of D.paradas) marca(el('rect', Object.assign({fill: '#fff', stroke: '#222', 'stroke-width': 1.2, 'data-p': ls}, fino), bu), 4, x, z);
  const bl = grupo('c-blo', {'pointer-events': 'none'});
  const n = D.blocos;
  for (let i = 0; i <= n.nx; i++) el('line', Object.assign({x1: i * n.tamanho, y1: 0, x2: i * n.tamanho, y2: H, stroke: '#fff', 'stroke-width': 1.2, 'stroke-dasharray': '6 5'}, fino), bl);
  for (let j = 0; j <= n.nz; j++) el('line', Object.assign({x1: 0, y1: j * n.tamanho, x2: W, y2: j * n.tamanho, stroke: '#fff', 'stroke-width': 1.2, 'stroke-dasharray': '6 5'}, fino), bl);
  for (let i = 0; i < n.nx; i++) {
    for (let j = 0; j < n.nz; j++) {
      const t = el('text', {x: i * n.tamanho, y: j * n.tamanho, fill: '#fff', stroke: '#1b4a2b', 'dominant-baseline': 'hanging'}, bl);
      t.textContent = `${i},${j}`;
      blocosRot.push(t);
    }
  }
  const hit = grupo('c-hit', {fill: 'none', stroke: 'transparent'});
  D.ruas.forEach((r, i) => el('path', Object.assign({d: r.d, 'stroke-width': 16, 'pointer-events': 'stroke', 'data-v': i}, fino), hit));
  const pr = grupo('c-proto');
  const [x0, z0, x1, z1] = D.prototipo;
  el('rect', Object.assign({x: x0, y: z0, width: x1 - x0, height: z1 - z0, fill: 'rgba(255,207,26,.12)', stroke: '#ffcf1a', 'stroke-width': 2.5, 'stroke-dasharray': '7 5', 'data-x': 'proto'}, fino), pr);
  marca(el('circle', Object.assign({cx: D.inicio[0], cy: D.inicio[1], fill: '#ffcf1a', stroke: '#111', 'stroke-width': 2, 'data-x': 'inicio'}, fino), pr), 7, D.inicio[0], D.inicio[1]);
  const sv = grupo('c-serv');
  D.servicos.forEach((s, i) => {
    marca(el('circle', Object.assign({cx: s[0], cy: s[1], fill: COR_GRUPO[s[4]] || '#888', stroke: '#fff', 'stroke-width': 1.5, 'data-s': i}, fino), sv), s[7] ? 4.5 : 5.5, s[0], s[1]);
  });
  // nomes: o início primeiro, depois as regiões maiores, depois os lugares
  const ro = grupo('c-rot');
  const novoRot = (nome, x, z, cor, contorno, prio, rr, dy = 0) => {
    const t = el('text', {x, y: z, 'text-anchor': 'middle', fill: cor, stroke: contorno}, ro);
    if (rr) t.setAttribute('class', 'rr');
    t.textContent = nome;
    rotulos.push({t, x, z, n: nome.length, prio, rr, dy});
  };
  novoRot('Início', D.inicio[0], D.inicio[1], '#111', '#ffcf1a', -1, false, 1.75);
  D.regioes.forEach((r) => { if (r.x != null) novoRot(r.nome, r.x, r.z, '#17211b', '#fff', 1e6 - r.area, true); });
  for (const [nome, x, z] of D.extras) novoRot(nome, x, z, '#fff', '#1b4a2b', 2e6, true);
  rotulos.sort((a, b) => a.prio - b.prio);
  const sr = grupo('c-rots');
  D.servicos.forEach((s) => {
    const t = el('text', {x: s[0], y: s[1], 'text-anchor': 'middle', fill: '#17211b', stroke: '#fff'}, sr);
    t.textContent = s[3];
    pois.push({t, x: s[0], z: s[1], prio: s[7] ? -1 : (PRIO[s[4]] ?? 5), w: s[3].length * 6.3 + 6});
  });
  pois.sort((a, b) => a.prio - b.prio);
}

let k = 1;
const aspecto = () => (svg.clientHeight && svg.clientWidth ? svg.clientHeight / svg.clientWidth : H / W);

function aplicar() {
  const cw = svg.clientWidth || 600;
  const asp = aspecto();
  const ch = cw * asp;
  const cy = vb.y + vb.h / 2;
  vb.w = Math.min(Math.max(vb.w, 70), W * 1.15);
  vb.h = vb.w * asp;
  vb.y = cy - vb.h / 2;
  const mx = vb.w * 0.35;
  const my = vb.h * 0.35;
  vb.x = Math.min(Math.max(vb.x, -mx), W - vb.w + mx);
  vb.y = Math.min(Math.max(vb.y, -my), H - vb.h + my);
  svg.setAttribute('viewBox', `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`);
  k = vb.w / cw;
  if (!D) return;
  for (const m of marcas) {
    if (m.n.tagName === 'rect') {
      m.n.setAttribute('x', m.x - m.r * k); m.n.setAttribute('y', m.z - m.r * k);
      m.n.setAttribute('width', 2 * m.r * k); m.n.setAttribute('height', 2 * m.r * k);
    } else {
      m.n.setAttribute('r', m.r * k);
    }
  }
  const verBlocos = k < 2.2;
  for (const t of blocosRot) {
    t.style.display = verBlocos ? '' : 'none';
    t.setAttribute('font-size', 12 * k);
    t.setAttribute('stroke-width', 3 * k);
    t.setAttribute('dx', 6 * k);
    t.setAttribute('dy', 6 * k);
  }
  // nomes sem encostar uns nos outros; o que não cabe some até aproximar
  const caixas = [[cw - 64, 0, cw, 114]];   // os botões de zoom
  const cabe = (bx) => !caixas.some((c) => !(bx[2] < c[0] || bx[0] > c[2] || bx[3] < c[1] || bx[1] > c[3]));
  const semReg = svg.classList.contains('semreg');
  const px = cw < 560 ? 11.5 : 15;
  for (const r of rotulos) {
    if (r.rr && semReg) continue;
    const sx = (r.x - vb.x) / k;
    const sy = (r.z - vb.y) / k + r.dy * px;
    const meia = r.n * px * 0.29 + 3;
    const bx = [sx - meia, sy - px * 0.8, sx + meia, sy + px * 0.25];
    const ok = cabe(bx);
    if (ok) caixas.push(bx);
    r.t.style.display = ok ? '' : 'none';
    r.t.setAttribute('font-size', px * k);
    r.t.setAttribute('stroke-width', px * 0.23 * k);
    r.t.setAttribute('dy', r.dy * px * k);
  }
  const perto = k < 1.5 && G['c-rots'].style.display !== 'none';
  for (const p of pois) {
    if (!perto) { p.t.style.display = 'none'; continue; }
    const sx = (p.x - vb.x) / k;
    const sy = (p.z - vb.y) / k;
    const bx = [sx - p.w / 2, sy - 26, sx + p.w / 2, sy - 9];
    const dentro = bx[0] >= 2 && bx[2] <= cw - 2 && bx[1] >= 2 && sy <= ch - 2;
    if (!dentro || !cabe(bx)) { p.t.style.display = 'none'; continue; }
    caixas.push(bx);
    p.t.style.display = '';
    p.t.setAttribute('font-size', 12 * k);
    p.t.setAttribute('stroke-width', 3 * k);
    p.t.setAttribute('dy', -12 * k);
  }
}

let pedido = 0;
const pedir = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; aplicar(); }); };

function zoomEm(f, sx, sy) {
  const r = svg.getBoundingClientRect();
  const fx = (sx - r.left) / r.width;
  const fy = (sy - r.top) / r.height;
  const wx = vb.x + fx * vb.w;
  const wy = vb.y + fy * vb.h;
  const nw = Math.min(Math.max(vb.w * f, 70), W * 1.15);
  const nh = nw * vb.h / vb.w;
  vb.x = wx - fx * nw;
  vb.y = wy - fy * nh;
  vb.w = nw;
  vb.h = nh;
}

const soltarPresets = () => { for (const b of document.querySelectorAll('#pre button')) b.setAttribute('aria-pressed', 'false'); };
function irPara(txt) {
  const [x, z, w, h] = txt.split(' ').map(Number);
  const asp = aspecto();
  const ww = Math.max(w, h / asp);
  vb.w = ww;
  vb.h = ww * asp;
  vb.x = x + w / 2 - ww / 2;
  vb.y = z + h / 2 - vb.h / 2;
  for (const b of document.querySelectorAll('#pre button')) b.setAttribute('aria-pressed', String(b.dataset.vb === txt));
  pedir();
}

// arrastar, pinçar e rolar
const toques = new Map();
let moveu = 0;
svg.addEventListener('pointerdown', (ev) => {
  toques.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
  if (toques.size === 1) moveu = 0;
  try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* sem captura */ }
});
svg.addEventListener('pointermove', (ev) => {
  const ant = toques.get(ev.pointerId);
  if (!ant) return;
  const r = svg.getBoundingClientRect();
  if (toques.size === 1) {
    const dx = ev.clientX - ant.x;
    const dy = ev.clientY - ant.y;
    moveu += Math.abs(dx) + Math.abs(dy);
    vb.x -= dx / r.width * vb.w;
    vb.y -= dy / r.height * vb.h;
  } else if (toques.size === 2) {
    let outro = null;
    for (const [id, p] of toques) if (id !== ev.pointerId) outro = p;
    const d0 = Math.hypot(ant.x - outro.x, ant.y - outro.y) || 1;
    const d1 = Math.hypot(ev.clientX - outro.x, ev.clientY - outro.y) || 1;
    const c0 = [(ant.x + outro.x) / 2, (ant.y + outro.y) / 2];
    const c1 = [(ev.clientX + outro.x) / 2, (ev.clientY + outro.y) / 2];
    zoomEm(d0 / d1, c0[0], c0[1]);
    vb.x -= (c1[0] - c0[0]) / r.width * vb.w;
    vb.y -= (c1[1] - c0[1]) / r.height * vb.h;
    moveu += 100;
  }
  toques.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
  if (moveu > 8) soltarPresets();
  pedir();
});
const soltar = (ev) => toques.delete(ev.pointerId);
svg.addEventListener('pointerup', soltar);
svg.addEventListener('pointercancel', soltar);
svg.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  zoomEm(Math.exp(Math.max(-60, Math.min(60, ev.deltaY)) * 0.004), ev.clientX, ev.clientY);
  soltarPresets();
  pedir();
}, {passive: false});
const botaoZoom = (f) => {
  const r = svg.getBoundingClientRect();
  zoomEm(f, r.left + r.width / 2, r.top + r.height / 2);
  soltarPresets();
  pedir();
};
$('z-mais').addEventListener('click', () => botaoZoom(0.6));
$('z-menos').addEventListener('click', () => botaoZoom(1 / 0.6));
svg.setAttribute('tabindex', '0');
svg.addEventListener('keydown', (ev) => {
  const p = vb.w * 0.12;
  const mov = {ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p]}[ev.key];
  if (mov) { vb.x += mov[0]; vb.y += mov[1]; ev.preventDefault(); soltarPresets(); pedir(); }
  if (ev.key === '+' || ev.key === '=') { botaoZoom(0.7); ev.preventDefault(); }
  if (ev.key === '-') { botaoZoom(1 / 0.7); ev.preventDefault(); }
});

// tocar para ver o que é
function mostrar(alvo) {
  if (!alvo || !D) return;
  const a = (n) => alvo.getAttribute(n);
  let h = '';
  if (a('data-s') != null) {
    const s = D.servicos[+a('data-s')];
    const reg = D.regioes.find((r) => r.id === s[6]);
    h = `<h3>${esc(s[3])}</h3><p><span class="k">${esc(s[5])}</span> · ${esc(NOME_GRUPO[s[4]] || s[4])}${reg ? ' · ' + esc(reg.nome) : ''}${s[7] ? ' · já existe no jogo' : ''}</p>`;
  } else if (a('data-p') != null) {
    h = `<h3>Parada de ônibus</h3><p><span class="k">Linhas ${esc(a('data-p').split(' ').join(', '))}</span></p>`;
  } else if (a('data-j') != null) {
    const j = a('data-j');
    const txt = j === 'semaforo' ? 'Ciclo curto, funcionando mesmo com o jogador longe.' : j === 'rotatoria' ? 'Quem já está na rotatória passa primeiro.' : 'Quem está na via principal passa primeiro.';
    h = `<h3>${esc(NOME_JUNCAO[j] || 'Cruzamento')}</h3><p>${txt}</p>`;
  } else if (a('data-x') === 'inicio') {
    h = '<h3>Início do jogo</h3><p>A porta da casa do protagonista, na Vila Nova, perto da esquina com a Av. Sete de Setembro.</p>';
  } else if (a('data-x') === 'proto') {
    h = '<h3>O jogo de hoje</h3><p>A avenida com as lojas, a casa e o campinho entram aqui sem mudar de forma.</p>';
  } else if (a('data-v') != null) {
    const r = D.ruas[+a('data-v')];
    const t = D.tipos[r.t];
    h = `<h3>${esc(r.n)}</h3><p><span class="k">${esc(t[2])}</span> · ${fmt(t[0])} m de largura · ${t[1] ? t[1] + ' km/h' : 'só a pé'} · ${esc(NOME_PISO[r.p] || r.p)}</p>`;
  } else if (a('data-r') != null) {
    const r = D.regioes[+a('data-r')];
    if (r.id === 'mata') {
      h = '<h3>Mata</h3><p>Limite natural da cidade, com morros baixos. Só trilhas entram.</p>';
    } else {
      h = `<h3>${esc(r.nome)}</h3><p><span class="k">${esc(NOME_CLASSE[r.classe] || '')}</span> · ${fmt(r.area)} ha · ${fmt(r.lotes, 0)} lotes</p>` +
        (CARDS.has(r.id) ? `<p><a href="#r-${esc(r.id)}">Ver as casas e a rua desta região</a></p>` : '');
    }
  }
  if (h) info.innerHTML = h;
}
svg.addEventListener('click', (ev) => {
  if (moveu > 8) return;
  mostrar(document.elementFromPoint(ev.clientX, ev.clientY));
});

// camadas
const liga = (id, fn) => $(id).addEventListener('change', (ev) => { fn(ev.target.checked); pedir(); });
const ver = (g, on) => { if (G[g]) G[g].style.display = on ? '' : 'none'; };
liga('t-regioes', (on) => svg.classList.toggle('semreg', !on));
liga('t-lotes', (on) => { ver('c-lot', on); ver('c-mio', on); });
liga('t-servicos', (on) => { ver('c-serv', on); ver('c-rots', on); });
liga('t-onibus', (on) => ver('c-bus', on));
liga('t-cruz', (on) => ver('c-cruz', on));
liga('t-relevo', (on) => ver('c-rel', on));
liga('t-blocos', (on) => ver('c-blo', on));
const aplicarCamadas = () => {
  for (const id of ['t-regioes', 't-lotes', 't-servicos', 't-onibus', 't-cruz', 't-relevo', 't-blocos']) $(id).dispatchEvent(new Event('change'));
};

for (const b of document.querySelectorAll('#pre button')) b.addEventListener('click', () => irPara(b.dataset.vb));
for (const b of document.querySelectorAll('button.ver')) {
  b.addEventListener('click', () => {
    irPara(b.dataset.vb);
    $('mapa-topo').scrollIntoView({behavior: reduz ? 'auto' : 'smooth'});
  });
}

const copiar = $('copiar');
if (copiar) {
  copiar.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('lote-ex').textContent);
      copiar.textContent = 'Copiado';
    } catch (e) {
      copiar.textContent = 'Não deu para copiar';
    }
    setTimeout(() => { copiar.textContent = 'Copiar'; }, 2000);
  });
}

new ResizeObserver(() => pedir()).observe(svg);

async function carregar() {
  try {
    const resp = await fetch('dados/mapa.json');
    if (!resp.ok) throw new Error(String(resp.status));
    const total = Number(resp.headers.get('Content-Length')) || 0;
    let txt;
    const leitor = resp.body && resp.body.getReader ? resp.body.getReader() : null;
    if (leitor) {
      const partes = [];
      let rec = 0;
      for (;;) {
        const {done, value} = await leitor.read();
        if (done) break;
        partes.push(value);
        rec += value.length;
        msg.textContent = `Carregando o mapa… ${fmt(rec / 1024, 0)} KB` + (total && total >= rec ? ` de ${fmt(total / 1024, 0)} KB` : '');
      }
      const buf = new Uint8Array(rec);
      let o = 0;
      for (const p of partes) { buf.set(p, o); o += p.length; }
      txt = new TextDecoder().decode(buf);
    } else {
      txt = await resp.text();
    }
    D = JSON.parse(txt);
    montar();
    msg.remove();
    aplicarCamadas();
    aplicar();
  } catch (e) {
    msg.textContent = 'Não foi possível carregar o mapa.';
  }
}
pedir();
carregar();
}
