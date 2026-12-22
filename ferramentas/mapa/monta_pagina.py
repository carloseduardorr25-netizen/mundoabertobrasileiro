"""Monta docs/plano-mapa/index.html: etapas 4 a 7 + mapa interativo, mantendo as etapas 1 a 3 da página anterior."""
import gzip
import html
import json
import re

import detalhes
import kits

PAG = '../../docs/plano-mapa'
N = json.load(open('../../docs/mapa/numeros.json'))
KB_GZ = round(len(gzip.compress(open('../../docs/mapa/cidade.json', 'rb').read(), 9)) / 1024)
C = json.load(open('../../docs/mapa/cidade.json'))
velha = open('entrada/etapas1a3.html').read()
e = html.escape


def br(n, d=0):
    s = f'{n:,.{d}f}'.replace(',', 'X').replace('.', ',').replace('X', '.')
    return s


# ---------------------------------------------------------------- pedaços da página antiga
corpo = velha[velha.find('<body>'):]
def secao(id_):
    i = corpo.find(f'id="{id_}"')
    i = corpo.rfind('<section', 0, i)
    j = corpo.find('</section>', i) + len('</section>')
    return corpo[i:j]


fig_i = corpo.find('<figure style="margin:0">')
fig_j = corpo.find('</ul>', fig_i) + len('</ul>')
heroi_velho = corpo[fig_i:fig_j]          # figura da referência + conclusões da etapa 1
heroi_velho = heroi_velho.replace('<ul class="concl">', '<ul class="concl claro">')
script_velho = corpo[corpo.find('<script>'):corpo.find('</script>') + len('</script>')]
css_velho = velha[velha.find('<style>') + len('<style>'):velha.find('</style>')]
s_analise = secao('analise')
s_escala = secao('escala')
s_regioes = secao('regioes')
# a figura da referência entra no começo da etapa 1, numa faixa escura igual à de antes
s_analise = s_analise.replace('<div class="wrap">', '<div class="wrap">', 1)
s_analise = s_analise.replace('<h2>Etapa 1:', '<div class="ref band top">' + '<div class="hero">' + heroi_velho + '</div></div>\n<h2>Etapa 1:', 1)

# ---------------------------------------------------------------- etapa 4
NOME_TIPO = {k: v['nome'] for k, v in C['tipos_via'].items()}
LARG = {k: v['largura'] for k, v in C['tipos_via'].items()}
km_max = max(N['km_tipo'].values())
linhas_km = ''.join(
    f'<div class="row"><div class="lb">{e(NOME_TIPO[t])}<small>{br(LARG[t], 1)} m de largura</small></div>'
    f'<div class="bar"><i class="{"hi" if t in ("av_bairro", "rua_calcamento", "rua_popular", "beco") else ""}" '
    f'style="width:calc((100% - 5em) * {km / km_max:.3f})"></i>{br(km, 1)} km</div></div>'
    for t, km in N['km_tipo'].items())
km_carro = N['km_total'] - sum(N['km_tipo'].get(t, 0) for t in ('calcadao', 'beco', 'trilha', 'caminho'))

PADROES = [
    ('vilanova', 'Vila Nova', 'Grade torta de quarteirões compridos, com ruas de areia e, no miolo, becos com casas dos dois lados.', (560, 700, 520, 347)),
    ('morro', 'Vila do Morro', 'Ruas que seguem as curvas de nível, ligadas por becos, escadarias e ladeiras.', (820, 230, 700, 467)),
    ('alto', 'Bairro Alto', 'Ruas em laço que saem e voltam para as avenidas, com um lago no meio de um dos laços.', (1460, 230, 900, 600)),
    ('jardim', 'Jardim das Flores', 'Anel em volta da praça das flores, com 6 ruas em raio.', (1900, 560, 560, 373)),
    ('esperanca', 'Conjunto Esperança', 'Grade regular de conjunto habitacional, com quarteirões de 52 × 125 m.', (2150, 900, 600, 400)),
    ('centro', 'Centro', 'Grade de quarteirões entre duas avenidas comerciais, com o Calçadão da Matriz.', (1000, 760, 1000, 667)),
    ('palmeiras', 'Bairro das Palmeiras', 'Ruas curvas num oval ao longo do riacho.', (300, 1090, 760, 507)),
    ('serra', 'Serra do Mirante', 'Estrada de 850 m com 3 curvas fechadas até o mirante, e trilhas para as cachoeiras.', (330, 380, 520, 347)),
    ('rural', 'Zona Rural', 'Três estradas de terra entre chácaras e roças.', (330, 1380, 800, 533)),
    ('industrial', 'Zona Industrial', 'Grade larga de vias para caminhão, com lotes de 70 × 85 m.', (1880, 1200, 800, 533)),
]
padroes = ''.join(
    f'<li><b>{e(n)}</b>{e(t)} <button class="ver" data-vb="{x} {z} {w} {h}" type="button">Ver no mapa</button></li>'
    for _, n, t, (x, z, w, h) in PADROES)

NOME_REG = {r['id']: r['nome'] for r in C['regioes']}
ORD_LOTE = ['vilanova', 'morro', 'esperanca', 'residencial', 'palmeiras', 'centro', 'praia', 'alto', 'jardim', 'publica',
            'distrito', 'rural', 'industrial']
tab_lotes = ''.join(
    f'<tr><td>{e(NOME_REG[r])}</td><td>{br(N["lotes_regiao"][r]["n"])}'
    + (f' <small>({br(N["lotes_regiao"][r]["fundo"])} de fundo)</small>' if N['lotes_regiao'][r]['fundo'] else '')
    + f'</td><td>{br(N["lotes_regiao"][r]["frente"], 1)} × {br(N["lotes_regiao"][r]["fundo_m"], 1)} m</td>'
      f'<td>{br(N["lotes_regiao"][r]["area"])} m²</td></tr>'
    for r in ORD_LOTE)
mi = N['miolos']
cz = N['cruzamentos']

# ---------------------------------------------------------------- etapa 5
COB = [('bodega', 'Bodega ou mercadinho'), ('padaria', 'Padaria'), ('farmacia', 'Farmácia'), ('escola', 'Escola'),
       ('ubs', 'Posto de saúde'), ('praca', 'Praça ou campo'), ('onibus', 'Parada de ônibus')]
cob = ''.join(
    f'<div class="row"><div class="lb">{e(n)}<small>a até {br(N["cobertura"][k][0])} m de casa</small></div>'
    f'<div class="bar"><i class="hi" style="width:calc((100% - 4em) * {N["cobertura"][k][1] / 100:.2f})"></i>{N["cobertura"][k][1]}%</div></div>'
    for k, n in COB)
ROT_SERV = {
    'bodega': 'bodegas e mercadinhos', 'bar': 'bares', 'padaria': 'padarias', 'salao': 'salões', 'farmacia': 'farmácias',
    'lanhouse': 'lan houses', 'restaurante': 'restaurantes', 'locadora': 'locadoras', 'fliperama': 'fliperama',
    'supermercado': 'supermercados', 'roupas': 'lojas de roupa', 'calcados': 'lojas de calçados',
    'variedades': 'lojas de variedades', 'papelaria': 'papelaria', 'eletronicos': 'lojas de eletrônicos',
    'loterica': 'lotéricas', 'sorveteria': 'sorveterias', 'acougue': 'açougues', 'material': 'lojas de material de construção',
    'pizzaria': 'pizzarias', 'hotel': 'hotéis e pousadas', 'shopping': 'shopping', 'feira': 'feira livre',
    'escola': 'escolas', 'ubs': 'postos de saúde', 'hospital': 'hospital (UPA)', 'delegacia': 'delegacia',
    'bombeiros': 'bombeiros', 'igreja': 'igrejas católicas', 'evangelica': 'igrejas evangélicas', 'terminal': 'terminal de ônibus',
    'cemiterio': 'cemitério', 'praca': 'praças', 'campo': 'campos de futebol', 'quadra': 'quadras', 'shows': 'palco da lagoa',
    'posto': 'postos de combustível', 'oficina': 'oficinas', 'borracharia': 'borracharias', 'deposito': 'depósitos',
    'fabrica': 'fábricas', 'casa_farinha': 'casa de farinha', 'mirante': 'mirante', 'cachoeira': 'cachoeiras',
    'pedalinho': 'pedalinhos', 'pier': 'píer', 'cruzeiro': 'cruzeiro do morro', 'caixa_dagua': "caixa d'água",
    'casa_jogador': 'casa do protagonista',
}
GRUPOS = [('comercio', 'Comércio'), ('publico', 'Serviços públicos e igrejas'), ('lazer', 'Lazer'),
          ('veiculo', 'Carro e moto'), ('trabalho', 'Trabalho pesado'), ('marco', 'Marcos')]
por_grupo = {}
for s in C['servicos']:
    g = 'marco' if s['tipo'] == 'casa_jogador' else s['grupo']
    por_grupo.setdefault(g, {}).setdefault(s['tipo'], 0)
    por_grupo[g][s['tipo']] += 1
grupos_html = ''.join(
    f'<li><b>{e(nome)} <span>{sum(por_grupo.get(g, {}).values())}</span></b>'
    + ', '.join(f'{n} {e(ROT_SERV.get(t, t))}' for t, n in sorted(por_grupo.get(g, {}).items(), key=lambda kv: -kv[1]))
    + '</li>' for g, nome in GRUPOS if g in por_grupo)
onibus = ''.join(
    f'<tr><td><span class="lin" style="--c:{l["cor"]}">{l["codigo"]}</span></td><td>{e(l["nome"])}</td>'
    f'<td>{br(l["km"], 1)} km</td><td>{l["paradas"]}</td><td>{l["volta"]} min</td></tr>' for l in N['onibus'])
PROTO = [('Avenida (Av. Sete de Setembro)', 'z = 0', 'Z = 853,4'),
         ('Rua do Calçamento', 'x = 0', 'X = 800'),
         ('Lojas da avenida, do fliperama à bodega', 'x de −50 a +42', 'X de 750 a 842'),
         ('Casa do protagonista (esquina, lado oeste)', 'x −16,5 a −6,5', 'X 783,5 a 793,5'),
         ('Campinho de areia (centro)', 'x = −70', 'X = 730'),
         ('Semáforo da avenida com a Rua do Calçamento', '(0, 0)', '(800; 853,4)')]
proto = ''.join(f'<tr><td>{e(a)}</td><td>{e(b)}</td><td>{e(c)}</td></tr>' for a, b, c in PROTO)

# ---------------------------------------------------------------- etapa 6
CORES_BARRA = ['#b8481a', '#e08a4f', '#f2c07a', '#9bb3a0', '#5e7f8f', '#3b5566']


def barra_regra(nome, ops):
    tot = sum(p for _, p in ops) or 1
    bx = ''.join(f'<i style="width:{p / tot * 100:.1f}%;background:{CORES_BARRA[i % len(CORES_BARRA)]}" title="{e(o)} {p}%"></i>'
                 for i, (o, p) in enumerate(ops))
    tx = ' · '.join(f'<span>{e(o)} {p}%</span>' for o, p in ops)
    return f'<div class="xs"><h4>{e(nome)}</h4><div class="bx">{bx}</div><p class="sg">{tx}</p></div>'


ROT_FICHA = [('paredes', 'Paredes'), ('telhados', 'Telhados'), ('rua', 'Rua'), ('calcada', 'Calçada'),
             ('muros', 'Muros e portões'), ('poste', 'Poste e fiação'), ('verde', 'Árvores'), ('objetos', 'Na rua'),
             ('carros', 'Carros'), ('noite', 'À noite')]
COMB = {'vilanova': 'mais de 14 milhões', 'morro': 'mais de 10 milhões', 'residencial': 'mais de 12 mil',
        'palmeiras': 'mais de 12 mil', 'alto': 'mais de 3 mil', 'jardim': 'mais de 3 mil', 'esperanca': '1.800'}
def tam_svg(r):
    """largura e altura do desenho, tiradas do viewBox, para a página reservar o espaço certo"""
    import re
    txt = open(f'{PAG}/fachadas/{r}.svg').read(400)
    _, _, w, h = map(float, re.search(r'viewBox="([^"]+)"', txt).group(1).split())
    return round(w * 20), round(h * 20)


cards6 = []
for r in detalhes.ORDEM:
    f = detalhes.FICHA[r]
    regras = ''.join(barra_regra(n, ops) for n, ops in detalhes.regras(r) if n != 'Frente do lote')
    lo, hi = kits.LOTE_FRENTE[r]
    frente = f'{br(lo, 1)} a {br(hi, 1)} m' if lo != hi else f'{br(lo, 1)} m'
    dl = ''.join(f'<dt>{e(rot)}</dt><dd>{e(f[k])}</dd>' for k, rot in ROT_FICHA)
    sw = ''.join(f'<i style="background:{c}"></i>' for c in f['cores'])
    comb = f'<p class="comb">As escolhas principais dão {COMB[r]} fachadas diferentes.</p>' if r in COMB else ''
    cards6.append(f'''<article class="r6" id="r-{r}">
<header><h3>{e(f["nome"])}</h3><span class="tag">{e(f["tipo"])}</span></header>
<div class="fx"><img src="fachadas/{r}.svg" loading="lazy" alt="Frente de rua de exemplo em {e(f["nome"])}, desenhada com as regras da região" width="{tam_svg(r)[0]}" height="{tam_svg(r)[1]}"></div>
<div class="r6c">
<div><p class="cara"><span class="sw">{sw}</span>{e(f["cara"])}</p>{regras}<p class="note">Frente do lote: {frente}.</p>{comb}</div>
<dl>{dl}</dl>
</div>
</article>''')
cards6 = '\n'.join(cards6)
chips6 = ''.join(f'<a href="#r-{r}">{e(detalhes.FICHA[r]["nome"])}</a>' for r in detalhes.ORDEM)
GRUPO_MAT = [('parede', 'Paredes'), ('abertura', 'Janelas, portas e grades'), ('telhado', 'Telhados'), ('piso', 'Pisos')]
mats = ''.join(
    f'<div><h4>{e(gn)}</h4><ul class="mat">' + ''.join(
        f'<li><i style="background:{cor}"></i>{e(n)}</li>' for i, n, cor, g in detalhes.MATERIAIS if g == gk) + '</ul></div>'
    for gk, gn in GRUPO_MAT)

# ---------------------------------------------------------------- etapa 7
lote_ex = next(l for l in C['lotes'] if l['id'] == 1923)
def json_curto(v, nivel=0):
    """JSON com recuo de 2, mas listas simples numa linha só, como se escreve à mão"""
    pad = '  ' * (nivel + 1)
    if isinstance(v, dict):
        itens = [f'{pad}{json.dumps(k, ensure_ascii=False)}: {json_curto(x, nivel + 1)}' for k, x in v.items()]
        return '{\n' + ',\n'.join(itens) + '\n' + '  ' * nivel + '}'
    if isinstance(v, list) and all(not isinstance(x, dict) for x in v):
        return '[' + ', '.join(json_curto(x, nivel) for x in v) + ']'
    if isinstance(v, list):
        return '[\n' + ',\n'.join(pad + json_curto(x, nivel + 1) for x in v) + '\n' + '  ' * nivel + ']'
    return json.dumps(v, ensure_ascii=False)


lote_ex_txt = json_curto(lote_ex)
PARTES = [
    ('Ruas', f'{br(len(C["vias"]))} trechos', 'Nome, tipo, largura, mão, velocidade, piso e a altura de cada ponto'),
    ('Cruzamentos', f'{len(C["cruzamentos"])}', 'Rotatória, semáforo ou preferencial, com posição e raio'),
    ('Quarteirões', f'{br(len(C["quadras"]))}', 'Contorno de cada um'),
    ('Lotes', f'{br(len(C["lotes"]))}', 'Contorno, rua da frente, direção da rua, altura do chão e a ficha do prédio'),
    ('Miolos de quarteirão', f'{len(C["miolos"])}', 'Quintais, pátios, bosques, estacionamentos e roças'),
    ('Serviços', f'{len(C["servicos"])}', 'Nome, tipo, posição e os lotes que ocupam'),
    ('Ônibus', f'{len(C["onibus"]["linhas"])} linhas e {len(C["onibus"]["paradas"])} paradas', 'Trajeto e paradas de cada linha'),
    ('Natureza', 'mar, praia, lagoa, ilha, 2 riachos, 2 cachoeiras, praças', 'Contornos e alturas'),
    ('Regiões', f'{len(C["regioes"])}', 'Contorno, classe e cor'),
    ('Materiais e kits', f'{len(C["materiais"])} materiais, 15 kits de rua, 15 kits de prédio', 'As regras da etapa 6, para o jogo montar o que falta'),
    ('Índice dos blocos', f'{N["blocos_com_algo"]} de 96 blocos', 'Quais lotes, ruas e serviços ficam em cada bloco de 250 m'),
    ('Relevo (relevo.bin)', f'{br(301 * 201)} alturas', f'Grade de 10 m, de {br(N["relevo"][0], 1)} m a {br(N["relevo"][1], 1)} m'),
]
partes = ''.join(f'<tr><td>{e(a)}</td><td>{e(b)}</td><td>{e(c)}</td></tr>' for a, b, c in PARTES)
DESEMP = [
    ('Blocos', 'O jogo carrega só os blocos a até 375 m do jogador (500 m no computador). O resto some na neblina, que abre quando você voa alto.'),
    ('Detalhe por distância', 'Até 120 m (220 m no computador): janelas, portas, grades, muros, portões e postes. Mais longe fica a casa com a cor, o telhado e a textura da parede.'),
    ('Peças juntas', 'Casas, muros, árvores e troncos de um bloco são desenhados de uma vez. Interiores, só quando dá para ver o cômodo.'),
    ('Colisão', 'O chão a até 150 m do jogador; casas, muros, árvores e postes a até 92 m.'),
    ('Limite no celular', 'Até 150 peças desenhadas e 300 mil triângulos na tela. Os 14 lugares do começo do jogo e 40 ruas da cidade foram medidos, e nenhum passa.'),
    ('Meta', '30 quadros por segundo num celular intermediário e 60 no computador.'),
]
desemp = ''.join(f'<li><b>{e(a)}</b>{e(b)}</li>' for a, b in DESEMP)
ENTREGAS = [
    ('Terreno e ruas (pronta)', 'O relevo e todas as ruas da cidade, com pontes, rotatórias, minimapa, mapa grande e voo. As 104 ruas de carro foram percorridas de ponta a ponta.'),
    ('Lotes, casas, árvores e postes (pronta)', 'As casas da cidade inteira, com muros, portões e quintais, e toda casa com saída para uma rua ou um beco.'),
    ('O jogo atual na Vila Nova e os veículos', '3a, a próxima: casa com aluguel, bodega, padaria com trabalho e lojas dentro da Vila Nova. 3b: 28 veículos feitos do zero em código, com o táxi, os barcos e o helicóptero que levam à ilha.'),
    ('Fachadas', 'Varandas, escadas de fora e os letreiros dos serviços.'),
    ('Trânsito e ônibus', 'Rotatórias, semáforos de ciclo curto, carros que não surgem do nada e as 4 linhas de ônibus, com a opção de pular a viagem.'),
    ('Serviços e moradores', f'Portas, horários e trabalhos dos {len(C["servicos"])} serviços; moradores com rotina de cada região; tutorial da padaria.'),
    ('Natureza', 'Mar, cachoeiras e a estrada da serra; a luz de cada região à noite.'),
    ('Marcos e acabamento', 'Os marcos feitos à mão (igreja do morro, shopping, ferro-velho, píer, antena) e o polimento final.'),
]
entregas = ''.join(f'<li><b>{e(a)}</b>{e(b)}</li>' for a, b in ENTREGAS)

# ---------------------------------------------------------------- página
CSS_NOVO = r'''
.top .kf div{border-top-color:var(--sol)}
.top .kf span{color:#cfe2d3}
.hero2{display:grid;gap:16px 22px;grid-template-columns:minmax(0,1fr);grid-template-areas:"mp" "info" "ctl" "kf"}
.hero2>.mp{grid-area:mp}.hero2>.info{grid-area:info}.hero2>.ctl{grid-area:ctl}.hero2>.kf{grid-area:kf}
@media(min-width:1000px){.hero2{grid-template-columns:minmax(0,2.2fr) minmax(0,1fr);grid-template-areas:"mp info" "mp kf" "ctl kf";grid-template-rows:auto 1fr auto;align-items:start}}
@media(max-width:600px){.hero2>.mp{aspect-ratio:1/1}.hero2>.info{min-height:96px}}
.ctl .tgs{margin-top:0}
.cap{margin:10px 0 0;font-size:14px;color:#cfe2d3}
.mp{position:relative;border-radius:10px;overflow:hidden;background:#8db27a;aspect-ratio:3/2;touch-action:none;user-select:none;-webkit-user-select:none}
.mp svg{display:block;width:100%;height:100%;cursor:grab}
.mp svg:active{cursor:grabbing}
.mp .msg{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-weight:600;text-shadow:0 1px 2px #000}
.zm{position:absolute;right:10px;top:10px;display:grid;gap:6px}
.zm button{width:44px;height:44px;border-radius:8px;border:0;background:#fff;color:#17211b;font:800 24px/1 'Fira Sans Condensed',sans-serif;box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:pointer}
.zm button:focus-visible,.pre button:focus-visible,.ver:focus-visible,.copiar:focus-visible{outline:3px solid var(--sol);outline-offset:2px}
.pre{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.pre button{min-height:44px;padding:0 14px;border-radius:22px;border:1px solid rgba(255,255,255,.45);background:transparent;color:#fff;font:600 15px 'Fira Sans',sans-serif;cursor:pointer}
.pre button[aria-pressed=true]{background:var(--sol);color:#111;border-color:var(--sol)}
.info{background:rgba(255,255,255,.1);border-radius:10px;padding:14px 16px;min-height:120px}
.info h3{margin:0 0 4px;font-size:22px;color:#fff}
.info p{margin:0;color:#dcebdf}
.info .k{color:var(--sol);font-weight:600}
.side{display:grid;gap:18px}
#mapa text{font-family:'Fira Sans Condensed','Arial Narrow',sans-serif;font-weight:800;paint-order:stroke;stroke-linejoin:round;pointer-events:none}
.semreg #c-reg path{fill:#ece6d6}
.semreg #c-rot .rr{display:none}
.cards a.ir{display:inline-block;margin-top:6px;font-weight:600}
.feito{margin:22px 0 0;padding:0;list-style:none;display:grid;gap:8px 24px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
.feito li{margin:0;padding-left:28px;position:relative}
.feito li::before{content:'';position:absolute;left:4px;top:6px;width:11px;height:6px;border-left:3px solid var(--telha);border-bottom:3px solid var(--telha);transform:rotate(-45deg)}
.pad{list-style:none;padding:0;display:grid;gap:10px 24px;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr))}
.pad li{margin:0;padding:10px 0;border-bottom:1px solid var(--line)}
.pad b{display:block;font:600 19px 'Fira Sans Condensed',sans-serif}
.pad .ver{display:flex;width:max-content;margin-top:8px}
.ver{margin-top:6px;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:22px;border:1px solid var(--mar);background:transparent;color:var(--mar);font:600 15px 'Fira Sans',sans-serif;cursor:pointer}
.grp{list-style:none;padding:0;display:grid;gap:12px 28px;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr))}
.grp li{margin:0}
.grp b{display:block;font:600 19px 'Fira Sans Condensed',sans-serif}
.grp b span{color:var(--telha)}
.lin{display:inline-block;min-width:44px;text-align:center;border-radius:4px;background:var(--c);color:#fff;font-weight:700;padding:1px 6px}
.rules{display:grid;gap:12px;padding:0;list-style:none;counter-reset:r}
.rules li{margin:0;padding:14px 16px;border:1px solid var(--line);border-radius:10px}
.rules b{display:block;font:600 19px 'Fira Sans Condensed',sans-serif;margin-bottom:2px}
.chips6{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 6px}
.chips6 a{display:inline-flex;align-items:center;min-height:40px;padding:0 12px;border-radius:20px;background:var(--card);color:var(--ink);text-decoration:none;font-weight:600;font-size:15px}
.r6{margin-top:30px;padding-top:6px;border-top:1px solid var(--line)}
.r6 header{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
.r6 h3{margin:16px 0 8px;font-size:26px}
.r6 .tag{color:var(--mute);font-size:15px}
.fx{overflow-x:auto;border-radius:8px;background:#bcd9ee}
.fx img{display:block;width:100%;min-width:820px;height:auto}
.r6c{display:grid;gap:12px 32px;margin-top:14px}
@media(min-width:900px){.r6c{grid-template-columns:minmax(0,1fr) minmax(0,1.25fr)}}
.r6 dl{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px 14px;font-size:15px;line-height:1.45;align-content:start}
.r6 dt{color:var(--mute)}
.r6 dd{margin:0}
.cara{font-weight:600;margin:0 0 10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.sw{display:inline-flex;flex:none}
.sw i{display:block;width:26px;height:26px;border:1px solid rgba(0,0,0,.15)}
.sw i:first-child{border-radius:5px 0 0 5px}.sw i:last-child{border-radius:0 5px 5px 0}
.r6 .xs{margin-bottom:10px}
.comb{font-weight:600;color:var(--telha);margin:6px 0 0}
.mats{display:grid;gap:8px 28px;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))}
.mats h4{margin:12px 0 6px;font:600 18px 'Fira Sans Condensed',sans-serif}
.mat{list-style:none;padding:0;margin:0;display:grid;gap:6px}
.mat li{margin:0;display:flex;align-items:center;gap:10px;font-size:15px}
.mat i{flex:none;width:22px;height:22px;border-radius:4px;border:1px solid rgba(0,0,0,.18)}
.codigo{position:relative}
.codigo pre{background:var(--bg);border:1px solid var(--line);overflow-x:auto;border-radius:10px;padding:14px 16px;font-size:13px;line-height:1.45;margin:0}
.copiar{position:absolute;right:8px;top:8px;min-height:44px;padding:0 14px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:600 14px 'Fira Sans',sans-serif;cursor:pointer}
.ent{list-style:none;padding:0;margin:0;display:grid;gap:10px;counter-reset:e}
.ent li{margin:0;display:grid;grid-template-columns:44px minmax(0,1fr);gap:4px 14px;padding:12px 0;border-bottom:1px solid var(--line)}
.ent li::before{counter-increment:e;content:counter(e);grid-row:span 2;width:40px;height:40px;border-radius:50%;background:var(--mata);color:#fff;font:800 20px/40px 'Fira Sans Condensed',sans-serif;text-align:center}
.ent li:nth-child(3)::before{background:var(--telha)}
.ent b{font:600 19px 'Fira Sans Condensed',sans-serif}
.ref{margin:0 calc(-1 * max(5vw,16px)) 34px;border-radius:0}
.claro li{color:#dcebdf}
small{color:var(--mute)}
'''

SEARCH = ('Plano completo do mapa de um jogo de mundo aberto num bairro brasileiro de 2004: uma cidade de 3 × 2 km '
          'traçada em escala real, com ruas, quarteirões, lotes, serviços, linhas de ônibus e relevo. Tem um mapa '
          'interativo com camadas que ligam e desligam, desenhos de fachada de cada região e o plano para montar o '
          'mapa em 3D. Parecido com um documento de level design ou um plano diretor urbano.')

pagina = f'''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Plano do mapa Bairro Real</title>
<meta name="claude:search" content="{e(SEARCH)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fira+Sans+Condensed:wght@600;800&family=Fira+Sans:wght@400;600&display=swap" rel="stylesheet">
<style>{css_velho}{CSS_NOVO}</style>
</head>
<body>

<header class="band top" id="mapa-topo">
<div class="wrap">
<h1>Plano do mapa do Bairro Real</h1>
<p class="lead">As 7 etapas estão prontas no papel. A cidade inteira está traçada em escala real, num terreno de 3,0 × 2,0 km, e cada um dos {br(len(C["lotes"]))} lotes já tem a sua casa definida. As duas primeiras entregas estão prontas e revisadas: a cidade inteira já está no jogo.</p>
<div class="hero2">
<div class="mp" id="mp">
<svg id="mapa" viewBox="0 0 3000 2000" role="img" aria-label="Mapa da cidade inteira em escala, com regiões, ruas na largura real, lotes, serviços, ônibus e relevo"></svg>
<p class="msg" id="msg">Carregando o mapa…</p>
<div class="zm"><button type="button" id="z-mais" aria-label="Aproximar">+</button><button type="button" id="z-menos" aria-label="Afastar">−</button></div>
</div>
<div class="info" id="info" aria-live="polite"><h3>Toque no mapa</h3><p>O nome, o tipo e as medidas de cada rua, serviço ou região aparecem aqui.</p></div>
<div class="ctl">
<div class="tgs" id="tgs">
<label class="tg"><input type="checkbox" id="t-regioes" checked> Regiões</label>
<label class="tg"><input type="checkbox" id="t-lotes" checked> Lotes</label>
<label class="tg"><input type="checkbox" id="t-servicos" checked> Serviços</label>
<label class="tg"><input type="checkbox" id="t-onibus"> Ônibus</label>
<label class="tg"><input type="checkbox" id="t-cruz"> Cruzamentos</label>
<label class="tg"><input type="checkbox" id="t-relevo" checked> Relevo</label>
<label class="tg"><input type="checkbox" id="t-blocos"> Blocos de 250 m</label>
</div>
<div class="pre" id="pre">
<button type="button" data-vb="0 0 3000 2000" aria-pressed="true">Cidade inteira</button>
<button type="button" data-vb="650 770 280 187">Começo do jogo</button>
<button type="button" data-vb="1000 760 1000 667">Centro</button>
<button type="button" data-vb="820 230 700 467">Vila do Morro</button>
<button type="button" data-vb="1460 230 900 600">Bairro Alto</button>
<button type="button" data-vb="330 380 520 347">Serra</button>
</div>
<p class="cap">Arraste para mover; use dois dedos ou a roda do mouse para aproximar. Toque numa rua, num ponto ou numa região para ver o que é. As ruas estão na largura real, e o retângulo tracejado é o trecho que já existe no jogo.</p>
</div>
<div class="kf">
<div><b>{br(N["km_total"], 1)} km</b><span>de ruas, becos e trilhas</span></div>
<div><b>{br(len(C["lotes"]))}</b><span>lotes, cada um com sua casa</span></div>
<div><b>{len(C["servicos"])}</b><span>serviços e marcos</span></div>
<div><b>cerca de {br(N["populacao"] / 1000, 1)} mil</b><span>moradores</span></div>
</div>
</div>
</div>
</header>

<section class="band dec" id="aprovar">
<div class="wrap">
<h2>Plano aprovado: a cidade já está no jogo</h2>
<p>O terreno, as ruas, as casas, as árvores e os postes estão prontos e revisados. A próxima parte é a 3a: a casa, a bodega, a padaria e as lojas dentro da Vila Nova. Se quiser mudar alguma coisa, é só dizer o quê; o programa que traça a cidade refaz tudo em menos de um minuto.</p>
<div class="cards">
<article><h3>O traçado</h3><p>{br(N["km_total"], 1)} km de ruas, {cz.get("rotatoria", 0)} rotatórias e {cz.get("semaforo", 0)} semáforos. Todas as ruas se ligam; as únicas pontas são as duas trilhas que terminam nas cachoeiras. Para a ilha da lagoa só se vai de barco ou de helicóptero.</p><a class="ir" href="#etapa4">Ver a etapa 4</a></article>
<article><h3>O começo do jogo</h3><p>O trecho que já existe entra inteiro na Vila Nova, sem mudar de forma: a casa, a bodega, a padaria, as lojas da avenida e o campinho.</p><a class="ir" href="#prototipo">Ver onde entra</a></article>
<article><h3>As fachadas</h3><p>Cada região com suas regras de casa, rua, poste e árvore. O programa conferiu {br(N["vizinhos"])} pares de vizinhos, e só {N["fora_regra"]} ficaram fora da regra.</p><a class="ir" href="#etapa6">Ver a etapa 6</a></article>
<article><h3>A ordem da construção</h3><p>8 entregas, todas jogáveis. As duas primeiras estão prontas; a próxima é a 3a, o começo do jogo dentro da Vila Nova.</p><a class="ir" href="#entregas">Ver as entregas</a></article>
</div>
<ul class="feito">
<li>Mapa compacto, de 3,0 × 2,0 km, como você escolheu.</li>
<li>O jogo começa na Vila Nova, a área pobre, e as construções que já existem servem de base para as casas populares.</li>
<li>Nome do jogo: Bairro Real, já trocado no jogo.</li>
<li>Entraram hospital (UPA), salão, fliperama, locadora, terminal de ônibus, lotérica, cemitério e igreja evangélica.</li>
</ul>
</div>
</section>

<nav class="scroll" aria-label="Seções">
<a href="#mapa-topo">Mapa</a><a href="#aprovar">Andamento</a><a href="#etapa4">Ruas e lotes</a><a href="#etapa5">Serviços</a><a href="#etapa6">Fachadas</a><a href="#etapa7">3D</a><a href="#analise">Etapa 1</a><a href="#escala">Etapa 2</a><a href="#regioes">Etapa 3</a>
</nav>

<section class="band" id="etapa4">
<div class="wrap">
<h2>Etapa 4: {br(N["km_total"], 1)} km de ruas que levam a todo lugar, e {br(len(C["lotes"]))} lotes no tamanho de cada bairro</h2>
<div class="kf">
<div><b>{br(km_carro, 1)} km</b><span>de rua para carro; o resto é calçadão, beco, escadaria e trilha</span></div>
<div><b>{br(N["quadras"])}</b><span>quarteirões</span></div>
<div><b>{br(N["casas_de_fundo"])}</b><span>casas no miolo dos quarteirões da Vila Nova e do Morro, com a porta para um beco</span></div>
<div><b>1 rede</b><span>{br(N["nos"])} cruzamentos e pontas, todos ligados</span></div>
</div>
<div class="cols">
<div>
<h3>Quilômetros de cada tipo de rua</h3>
<p class="note">Em laranja, os tipos que já existem no jogo de hoje.</p>
<div class="rows">{linhas_km}</div>
</div>
<div>
<h3>Cada região tem um desenho de rua</h3>
<ul class="pad">{padroes}</ul>
</div>
</div>
<h3 id="lotes4">Lotes do tamanho de cada bairro</h3>
<div class="scroll"><table class="stack"><thead><tr><th>Região</th><th>Lotes</th><th>Frente × fundo típicos</th><th>Área típica</th></tr></thead><tbody>{tab_lotes}</tbody></table></div>
<p class="note">Os {len(C["miolos"])} miolos de quarteirão que sobram atrás dos lotes viram {mi.get("quintais", 0)} quintais, {mi.get("patio", 0)} pátios, {mi.get("bosque", 0)} bosques, {mi.get("estacionamento", 0)} estacionamentos e {mi.get("roca", 0)} roças.</p>
<div class="cols">
<div>
<h3>Cruzamentos</h3>
<p>{cz.get("rotatoria", 0)} rotatórias nas avenidas, {cz.get("semaforo", 0)} semáforos no Centro e nas avenidas comerciais, e {cz.get("preferencial", 0)} cruzamentos com preferencial. No jogo, os semáforos trocam num ciclo mais curto e funcionam mesmo com o jogador longe, como você pediu.</p>
</div>
<div>
<h3>Nenhuma rua sem saída</h3>
<p>O programa confere a rede inteira: toda ponta solta ganha uma ligação com a rua mais próxima. Sobraram só as duas trilhas que terminam nas cachoeiras, de propósito, porque a cachoeira é o destino.</p>
</div>
</div>
</div>
</section>

<section class="band alt2" id="etapa5">
<div class="wrap">
<h2>Etapa 5: {len(C["servicos"])} serviços perto de quem precisa, e 4 linhas de ônibus</h2>
<div class="cols">
<div>
<h3>Quanto cada casa anda até o serviço</h3>
<p class="note">Parte das casas que têm o serviço a até a distância indicada, em linha reta.</p>
<div class="rows">{cob}</div>
</div>
<div>
<h3>Os serviços</h3>
<ul class="grp">{grupos_html}</ul>
</div>
</div>
<h3>Linhas de ônibus</h3>
<div class="scroll"><table><thead><tr><th>Linha</th><th>Trajeto</th><th>Tamanho</th><th>Paradas</th><th>Volta</th></tr></thead><tbody>{onibus}</tbody></table></div>
<p class="note">A 400 roda o anel viário e a Beira-Mar e passa pelas avenidas da Vila Nova, onde o jogo começa. Uma volta inteira leva 36 minutos reais, por isso o passageiro pode pular a viagem: a tela escurece, o relógio anda o tempo do trajeto e ele desce na parada escolhida.</p>
<h3 id="prototipo">Onde o jogo atual entra</h3>
<div class="cols">
<div>
<p>Tudo o que já existe vai para a Vila Nova sem mudar de forma. Cada ponto do jogo de hoje ganha 800 m no x e 853,4 m no z:</p>
<p><b>x da cidade = x do jogo + 800 &nbsp;·&nbsp; z da cidade = z do jogo + 853,4</b></p>
<p>A avenida de hoje vira um trecho reto da Av. Sete de Setembro, e a Rua do Calçamento vai até a Av. Quinze de Novembro, 84 m ao sul.</p>
<button class="ver" type="button" data-vb="650 770 280 187">Ver no mapa</button>
</div>
<div class="scroll"><table><thead><tr><th>O que já existe</th><th>No jogo</th><th>Na cidade</th></tr></thead><tbody>{proto}</tbody></table></div>
</div>
</div>
</section>

<section class="band" id="etapa6">
<div class="wrap">
<h2>Etapa 6: cada região com suas casas, seus materiais e suas árvores</h2>
<p>Nenhuma casa é desenhada uma a uma, e nenhuma é cópia de outra com outra cor. Cada prédio sai de um sorteio com as regras da sua região, e o programa confere a casa do lado. Os desenhos abaixo saíram dessas regras, sem retoque.</p>
<ol class="rules">
<li><b>Escolhas independentes</b>Largura do lote, andares, telhado, uso do térreo, acabamento e cor de cada andar, janelas, grade, varanda, escada de fora, caixa d'água, antena, muro, portão, cobogó e pintura de muro.</li>
<li><b>Regra do vizinho</b>No máximo 2 das 4 escolhas principais iguais às da casa ao lado, e nunca a mesma cor. Em {br(N["vizinhos"])} pares de vizinhos, só {N["fora_regra"]} ficou fora.</li>
<li><b>Pesos de cada região</b>A mesma peça aparece com frequência diferente em cada lugar: laje em 55% das casas da Vila Nova e 65% do Morro; telhado de 4 águas em metade do Bairro Residencial.</li>
<li><b>Idade</b>Casas velhas ganham sujeira de baixo para cima, reboco gasto e pichação; as novas saem limpas.</li>
<li><b>Marcos feitos à mão</b>A igreja do morro, o shopping, o ferro-velho, o píer, a torre de antena, a caixa d'água da zona rural e os prédios do jogo atual não são sorteados.</li>
</ol>
<nav class="chips6" aria-label="Regiões">{chips6}</nav>
{cards6}
<h3>{len(detalhes.MATERIAIS)} materiais para a cidade inteira</h3>
<p>No 3D, a cor vai em cada peça, não na textura. Assim, poucos materiais pintam todas as casas, e o celular guarda poucas texturas.</p>
<div class="mats">{mats}</div>
</div>
</section>

<section class="band alt2" id="etapa7">
<div class="wrap">
<h2>Etapa 7: a cidade vira um arquivo que o jogo lê, em blocos de 250 m</h2>
<div class="kf">
<div><b>{br(N["kb_json"] / 1024, 1)} MB</b><span>cidade.json, ou {br(KB_GZ)} KB compactado</span></div>
<div><b>{N["kb_relevo"]} KB</b><span>relevo.bin, a grade de alturas</span></div>
<div><b>96 blocos</b><span>de 250 × 250 m; {N["blocos_com_algo"]} têm construção</span></div>
<div><b>8 entregas</b><span>todas jogáveis</span></div>
</div>
<h3>O que tem no arquivo</h3>
<div class="scroll"><table class="stack"><thead><tr><th>Parte</th><th>Quantos</th><th>O que guarda</th></tr></thead><tbody>{partes}</tbody></table></div>
<h3>Um lote como o jogo vai ler</h3>
<p>Uma casa da Vila Nova, perto da Rua do Calçamento: 6,7 m de frente, sobrado com loja embaixo, telha de barro, laranja no térreo e rosa em cima, com grade e varanda. O jogo monta a casa a partir desta ficha; a semente decide os detalhes pequenos, como a posição das janelas.</p>
<div class="codigo"><button class="copiar" type="button" id="copiar">Copiar</button><pre><code id="lote-ex">{e(lote_ex_txt)}</code></pre></div>
<div class="cols">
<div>
<h3>Como roda no celular</h3>
<ul class="rules">{desemp}</ul>
</div>
<div>
<h3>Terreno, ruas e lotes no 3D</h3>
<p>O relevo vem numa grade de 10 m, de {br(N["relevo"][0], 1)} m na praia a {br(N["relevo"][1], 1)} m no topo da serra. Na montagem:</p>
<ul>
<li>Toda rua fica plana de um lado ao outro, com rampa máxima por tipo: 6% nas avenidas e 18% na ladeira do morro.</li>
<li>Cada lote vira um platô na altura da calçada: o quintal é plano, e a base da casa e o muro descem até o terreno mais baixo.</li>
<li>O programa confere os {br(N["contornos"])} contornos de lotes, quarteirões, regiões e serviços: nenhum se cruza, então o chão sai sem buracos.</li>
<li>No morro, becos e escadarias vencem o desnível entre uma rua e outra.</li>
<li>Os {len(C["servicos"])} serviços e as casas do jogo atual vão ter porta e interior. As outras casas são de fachada, inclusive as que têm loja sorteada no térreo: dão vida à rua, mas não abrem.</li>
</ul>
</div>
</div>
<h3 id="entregas">Ordem da construção: 8 entregas, e as duas primeiras estão prontas</h3>
<ol class="ent">{entregas}</ol>
<h3>O que você pediu antes e entra junto</h3>
<ul>
<li>Semáforos trocando mais rápido, sem precisar chegar perto: na entrega de trânsito.</li>
<li>Padaria: um tutorial do trabalho e um jeito de descartar um pedido errado: na entrega de serviços.</li>
<li>Os dois veículos em que não deu para entrar: resolvido, agora se entra pelos dois lados.</li>
</ul>
</div>
</section>

{s_analise}

{s_escala}

{s_regioes}

{script_velho}
<script src="mapa.js"></script>
</body>
</html>
'''
open(f'{PAG}/index.html', 'w').write(pagina)
print('index.html', round(len(pagina.encode()) / 1024), 'KB')
