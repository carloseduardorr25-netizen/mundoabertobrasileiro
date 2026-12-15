"""Etapa 6: kits de construção por região e regras de variação (sem cópia com outra cor).

Cada prédio sai de escolhas independentes: largura do lote, andares, telhado, uso do térreo,
acabamento de cada andar, aberturas e acréscimos (garagem, varanda, escada de fora, toldo,
caixa d'água, antena, muro, portão, cobogó, pintura de muro). Dois vizinhos não podem repetir
mais de 2 das 4 escolhas principais (andares, telhado, acabamento, térreo) nem a mesma cor.

A rua de cada região também tem seu kit: piso, calçada, poste e fiação, árvores e objetos.

O desenho de fachada (SVG, vista de frente, 1 unidade = 1 m) serve para conferir as regras antes do 3D.
"""
import math
import random

# ------------------------------------------------------------------ paletas
PALETA = {
    'popular': ['#7fbf8e', '#5fb3c7', '#e89a9a', '#f0d26b', '#ef9d5a', '#b8d98c', '#9fc3e6', '#f4efe2',
                '#c9a0dc', '#f2b6c6', '#8fd3c1', '#e9c46a'],
    'conjunto_original': ['#efe6d2'],
    'media': ['#f3ead7', '#f6f1e4', '#e9dcc0', '#dfe8f0', '#e6efd8', '#f4e2c8', '#eadfd6'],
    'rica': ['#fbf8f2', '#efe7da', '#e8dccb', '#f4efe6', '#dcd6cc'],
    'centro': ['#e8d5a9', '#c9d7e0', '#e7c0a8', '#d6e3c4', '#f0e0b0', '#d8c8e0', '#bcd3d0'],
    'praia': ['#ffffff', '#8fd3e8', '#f7d06b', '#f29e8e', '#a7e0c4'],
    'rural': ['#f2efe6', '#e9e1cf', '#d9c3a1', '#e8d27a', '#bcd3e0', '#e9c0b8', '#cfe0c0'],
    'lagoa': ['#f3e3c3', '#e7d2b0', '#d9e7dc', '#f6efe2', '#cfe0ea'],
}
TELHA = '#b5542f'
TELHA_ESC = '#8e3f22'
FIBRO = '#9a9a96'
VIDRO = '#a9cfe3'
FERRO = '#5c6066'
MADEIRA = '#8a5a35'
TIJOLO = '#c2643d'
CAIXA = '#3f78c9'

# ------------------------------------------------------------------ regras por região
KITS = {
    'vilanova': dict(classe='popular', andares={1: .5, 2: .35, 3: .12, 4: .03},
                     telhado={'laje': .55, 'colonial': .25, 'meia_agua': .2},
                     terreo={'casa': .6, 'casa_garagem': .15, 'comercio': .2, 'portao': .05},
                     acabamento={'pintado': .58, 'tijolo': .2, 'meio': .14, 'azulejo': .08}, recuo=(0, 0)),
    'morro': dict(classe='popular', andares={1: .35, 2: .4, 3: .2, 4: .05},
                  telhado={'laje': .65, 'colonial': .1, 'meia_agua': .25},
                  terreo={'casa': .72, 'comercio': .15, 'portao': .13},
                  acabamento={'pintado': .42, 'tijolo': .35, 'meio': .2, 'azulejo': .03}, recuo=(0, 0)),
    'esperanca': dict(classe='conjunto', andares={1: .8, 2: .2},
                      estado={'original': .2, 'muro': .3, 'garagem': .2, 'andar': .15, 'puxadinho': .15},
                      recuo=(3, 3)),
    'residencial': dict(classe='media', andares={1: .55, 2: .45},
                        telhado={'quatro_aguas': .5, 'colonial': .3, 'platibanda': .2},
                        acabamento={'pintado': .65, 'pedra': .2, 'cobogo': .15}, recuo=(3, 5)),
    'palmeiras': dict(classe='media', andares={1: .6, 2: .4},
                      telhado={'quatro_aguas': .45, 'colonial': .4, 'platibanda': .15},
                      acabamento={'pintado': .75, 'pedra': .15, 'cobogo': .1}, recuo=(3, 5)),
    'alto': dict(classe='rica', andares={1: .2, 2: .6, 3: .2},
                 telhado={'quatro_aguas': .45, 'caixote': .35, 'neocolonial': .2}, recuo=(6, 10)),
    'jardim': dict(classe='rica', andares={1: .3, 2: .55, 3: .15},
                   telhado={'quatro_aguas': .5, 'caixote': .3, 'neocolonial': .2}, recuo=(6, 9)),
    'centro': dict(classe='centro', tipo={'loja_terrea': .4, 'sobrado_antigo': .3, 'predio': .3}),
    'praia': dict(classe='praia', tipo={'veraneio': .45, 'pousada': .35, 'barraca': .2}),
    'rural': dict(classe='rural', tipo={'casa_alpendre': .6, 'casa_farinha': .2, 'venda': .2}),
    'distrito': dict(classe='industrial', tipo={'oficina': .5, 'galpao': .25, 'ferro_velho': .25}),
    'industrial': dict(classe='industrial', tipo={'galpao': .8, 'oficina': .2}),
    'publica': dict(classe='publica', tipo={'reparticao': .5, 'creche': .2, 'ginasio': .15, 'igreja': .15}),
    'lagoa': dict(classe='lagoa', tipo={'quiosque': .45, 'casa_antiga': .4, 'palco': .15}),
    'serra': dict(classe='serra', tipo={'mata': .7, 'barraca_serra': .15, 'vigia': .15}),
}
LOTE_FRENTE = {'vilanova': (5, 8), 'morro': (4.5, 7.5), 'esperanca': (9, 9), 'residencial': (10, 12),
               'palmeiras': (10, 12.5), 'alto': (20, 30), 'jardim': (20, 28), 'centro': (8, 15), 'praia': (10, 16),
               'rural': (30, 45), 'distrito': (22, 40), 'industrial': (45, 70), 'publica': (34, 52),
               'lagoa': (12, 20), 'serra': (18, 30)}

# ------------------------------------------------------------------ kit da rua por região
# piso da pista, tipo de calçada, poste, fiação, árvores (espécie, peso), espaço entre árvores (m),
# objetos de rua, carros parados e cor da luz à noite
RUA = {
    'vilanova': dict(piso='calcamento', calcada='alta', poste='concreto', fios='embolado',
                     arvores=[('castanhola', .45), ('cajueiro', .2), ('coqueiro', .2), ('nim', .15)], arv_cada=(16, 34),
                     objetos=['pipa', 'orelhao', 'tenis', 'lixeira'], carros=['besouro', 'moto', 'kombi', 'compacto'],
                     luz='#ffb45a'),
    'morro': dict(piso='cimento', calcada='nenhuma', poste='concreto', fios='embolado',
                  arvores=[('mangueira', .35), ('bananeira', .65)], arv_cada=(22, 40),
                  objetos=['pipa', 'tenis', 'varal'], carros=['moto'], luz='#ffb45a'),
    'esperanca': dict(piso='asfalto_velho', calcada='por_lote', poste='concreto', fios='normal',
                      arvores=[('nim', .5), ('castanhola', .3), ('cajueiro', .2)], arv_cada=(18, 36),
                      objetos=['pipa', 'lixeira'], carros=['besouro', 'compacto', 'moto'], luz='#ffb45a'),
    'residencial': dict(piso='asfalto', calcada='grama', poste='concreto_trafo', fios='normal',
                        arvores=[('oiti', .6), ('ficus', .4)], arv_cada=(10, 16),
                        objetos=['placa_rua', 'quebra_molas'], carros=['compacto', 'sedan'], luz='#ffc56e'),
    'palmeiras': dict(piso='asfalto_novo', calcada='grama', poste='concreto', fios='nova',
                      arvores=[('palmeira', .7), ('oiti', .3)], arv_cada=(9, 12),
                      objetos=['placa_rua'], carros=['compacto', 'sedan'], luz='#ffc56e'),
    'alto': dict(piso='asfalto_novo', calcada='larga', poste='concreto', fios='organizada',
                 arvores=[('palmeira_imperial', .4), ('ipe_amarelo', .2), ('ipe_rosa', .15), ('oiti', .25)], arv_cada=(12, 18),
                 objetos=['guarita'], carros=['suv', 'sedan'], luz='#fff1cf'),
    'jardim': dict(piso='asfalto', calcada='floreira', poste='concreto', fios='organizada',
                   arvores=[('ipe_amarelo', .35), ('ipe_rosa', .25), ('oiti', .4)], arv_cada=(10, 16),
                   objetos=['placa_rua'], carros=['sedan', 'suv'], luz='#fff1cf'),
    'centro': dict(piso='asfalto_faixa', calcada='ladrilho', poste='concreto', fios='embolado',
                   arvores=[('ficus', 1.0)], arv_cada=(45, 70),
                   objetos=['orelhao', 'banca', 'camelo', 'ponto', 'lixeira'], carros=['kombi', 'moto', 'taxi'],
                   luz='#dfe9ff'),
    'praia': dict(piso='asfalto', calcada='pedra_portuguesa', poste='ornamental', fios='nenhum',
                  arvores=[('coqueiro', .6), ('castanhola', .4)], arv_cada=(14, 22),
                  objetos=['ponto', 'lixeira'], carros=['buggy', 'compacto'], luz='#dfe9ff'),
    'rural': dict(piso='terra', calcada='mato', poste='madeira', fios='rural',
                  arvores=[('cajueiro', .45), ('mangueira', .3), ('carnauba', .25)], arv_cada=(18, 34),
                  objetos=['porteira'], carros=['picape', 'carroca'], luz='#ffd08a'),
    'distrito': dict(piso='asfalto_remendado', calcada='quebrada', poste='concreto', fios='normal',
                     arvores=[('mato', 1.0)], arv_cada=(14, 26),
                     objetos=['pneus'], carros=['caminhao', 'picape'], luz='#ffb45a'),
    'industrial': dict(piso='concreto', calcada='nenhuma', poste='refletor', fios='alta',
                       arvores=[('nim', 1.0)], arv_cada=(30, 50),
                       objetos=[], carros=['caminhao'], luz='#ffb45a'),
    'publica': dict(piso='asfalto_faixa', calcada='meio_fio_pintado', poste='concreto', fios='normal',
                    arvores=[('oiti', .5), ('nim', .5)], arv_cada=(14, 22),
                    objetos=['ponto', 'lixeira'], carros=['viatura', 'compacto'], luz='#dfe9ff'),
    'lagoa': dict(piso='asfalto', calcada='bloquete', poste='ornamental', fios='nenhum',
                  arvores=[('carnauba', .5), ('coqueiro', .5)], arv_cada=(12, 20),
                  objetos=['lixeira'], carros=['compacto', 'moto'], luz='#fff1cf'),
    'serra': dict(piso='asfalto_velho', calcada='mureta', poste='madeira', fios='rural',
                  arvores=[], arv_cada=(99, 99), objetos=[], carros=['picape'], luz='#ffd08a'),
}

# pinturas de muro de 2004 (tudo inventado)
PINTURAS = ['DISK ÁGUA E GÁS', 'VENDE-SE', 'ALUGA-SE', 'AULAS DE REFORÇO', 'FORRÓ SÁBADO',
            'VOTE TONHO 15.123', 'VOTE DONA CÉLIA 45.678', 'CONSERTA-SE BICICLETA', 'NÃO JOGUE LIXO']


_USADOS = set()


def nome(lista, rng):
    """Escolhe um nome de placa que ainda não apareceu nesta rua."""
    livres = [n for n in lista if n not in _USADOS] or list(lista)
    n = rng.choice(livres)
    _USADOS.add(n)
    return n


# tipos que aparecem uma vez só por rua (marcos e serviços públicos)
UNICOS = {'ferro_velho', 'palco', 'igreja', 'bombeiros', 'delegacia', 'escola', 'posto', 'vigia', 'barraca_serra',
          'venda', 'casa_farinha', 'ginasio', 'creche'}


def sorteio(rng, pesos):
    r = rng.random() * sum(pesos.values())
    for k, p in pesos.items():
        r -= p
        if r <= 0:
            return k
    return k


# o que cada classe compara com o vizinho: no máximo 2 destas escolhas iguais, e nunca a mesma cor
CAMPOS_VIZINHO = {
    'popular': ('andares', 'telhado', 'acabamento', 'terreo'),
    'conjunto': ('estado', 'andares', 'cor_muro', 'telhado'),
    'media': ('andares', 'telhado', 'acabamento', 'muro'),
    'rica': ('andares', 'telhado', 'acabamento', 'muro'),
}
CAMPOS_VIZINHO['industrial'] = ('tipo', 'forma', 'chamine')
CAMPOS_VIZINHO['rural'] = ('tipo', 'alpendre', 'cor_janela')
CAMPOS_PADRAO = ('tipo', 'andares', 'acabamento')


def respeita(s, vizinho):
    """A regra dos vizinhos: no máximo 2 das escolhas principais iguais, e nunca a mesma cor."""
    if vizinho is None or vizinho.get('classe') != s.get('classe'):
        return True
    campos = CAMPOS_VIZINHO.get(s['classe'], CAMPOS_PADRAO)
    iguais = sum(s.get(c) == vizinho.get(c) for c in campos)
    return iguais <= 2 and s.get('cor') != vizinho.get('cor')


def gerar(regiao, frente, rng, vizinho=None, esquina=False, excluir=(), forcar=None, torre_ok=True):
    k = KITS[regiao]
    cl = k['classe']
    for _ in range(12):
        s = dict(regiao=regiao, classe=cl, frente=frente)
        if cl in ('popular', 'media', 'rica', 'conjunto'):
            s['andares'] = sorteio(rng, k['andares'])
        if cl == 'popular':
            s['telhado'] = sorteio(rng, k['telhado'])
            s['terreo'] = 'comercio' if (esquina and rng.random() < .5) else sorteio(rng, k['terreo'])
            s['acabamento'] = sorteio(rng, k['acabamento'])
            s['cor'] = rng.choice(PALETA['popular'])
            s['cor2'] = rng.choice(PALETA['popular'])
            s['grade'] = rng.random() < .85
            s['escada'] = s['andares'] >= 2 and rng.random() < .3
            s['varanda'] = s['andares'] >= 2 and rng.random() < .3
            s['ferragem'] = s['telhado'] == 'laje' and rng.random() < .35
            s['antena'] = rng.random() < .5
            s['barrado'] = rng.random() < .5
            s['pichacao'] = rng.random() < .2
            s['cobogo'] = s['terreo'] == 'casa' and rng.random() < .15
            s['pintura'] = nome(PINTURAS, rng) if (s['terreo'] in ('casa', 'portao') and rng.random() < .14) else ''
            s['toldo'] = s['terreo'] == 'comercio' and rng.random() < .5
            s['varal'] = s['telhado'] == 'laje' and rng.random() < .3
            s['idade'] = rng.choice(['nova', 'ok', 'velha', 'velha'])
        elif cl == 'conjunto':
            s['estado'] = sorteio(rng, k['estado'])
            s['andares'] = 2 if s['estado'] == 'andar' else 1
            s['cor'] = PALETA['conjunto_original'][0] if s['estado'] == 'original' else rng.choice(PALETA['popular'])
            s['telhado'] = 'colonial' if s['estado'] != 'andar' else rng.choice(['laje', 'colonial'])
            s['terreo'] = {'puxadinho': 'comercio', 'garagem': 'casa_garagem'}.get(s['estado'], 'casa')
            s['acabamento'] = 'pintado'
            s['pintura'] = nome(PINTURAS, rng) if (s['estado'] == 'muro' and rng.random() < .35) else ''
            s['idade'] = rng.choice(['ok', 'velha'])
            s['cor_muro'] = 'sem_muro' if s['estado'] == 'original' else \
                rng.choice(['#e8e2d4', '#d9e4ea', '#f0dcd0', '#f3e1a6', '#cfe3d4', '#e6c7c7'])
            s['portao_cor'] = rng.choice([FERRO, '#7d2e2e', '#2e4d7d', '#2e6b45'])
            s['grade_muro'] = rng.random() < .5
        elif cl == 'media':
            s['telhado'] = sorteio(rng, k['telhado'])
            s['acabamento'] = sorteio(rng, k['acabamento'])
            s['cor'] = rng.choice(PALETA['media'])
            s['recuo'] = rng.uniform(*k['recuo'])
            s['muro'] = rng.choice(['baixo_grade', 'alto', 'baixo_grade', 'grade'])
            s['portao'] = rng.choice(['correr', 'basculante'])
            s['varanda'] = rng.random() < .45
            s['terreo'] = 'casa_garagem'
            s['arvore'] = rng.random() < .35
        elif cl == 'rica':
            s['telhado'] = sorteio(rng, k['telhado'])
            s['acabamento'] = rng.choice(['pintado', 'pintado', 'pedra', 'madeira'])
            s['cor'] = rng.choice(PALETA['rica'])
            s['muro'] = rng.choice(['alto_cerca', 'alto_cerca', 'grade_alta', 'vidro'])
            s['terreo'] = 'mansao'
            s['palmeira'] = rng.random() < .4
            s['torre'] = regiao == 'jardim' and torre_ok and rng.random() < .25
            if s['torre']:
                s['andares'] = rng.randint(8, 15)
        else:
            pesos = {t: p for t, p in k['tipo'].items() if t not in excluir} or k['tipo']
            s['tipo'] = sorteio(rng, pesos)
            pal = {'centro': 'centro', 'praia': 'praia', 'rural': 'rural', 'industrial': 'media',
                   'publica': 'media', 'lagoa': 'lagoa', 'serra': 'rural'}[cl]
            s['cor'] = rng.choice(PALETA[pal])
            s['andares'] = {'loja_terrea': rng.choice([1, 1, 2]), 'sobrado_antigo': rng.choice([2, 2, 3]),
                            'predio': rng.randint(4, 8), 'pousada': rng.choice([2, 3]), 'escola': 2,
                            'delegacia': rng.choice([1, 2])}.get(s['tipo'], 1)
            s['telhado'] = s['tipo']
            s['terreo'] = 'comercio' if cl == 'centro' else s['tipo']
            s['acabamento'] = rng.choice(['pintado', 'pastilha']) if s['tipo'] == 'predio' else 'pintado'
            if cl == 'industrial':
                s['forma'] = rng.choice(['arco', 'duas_aguas', 'shed']) if s['tipo'] == 'galpao' else 'reta'
                s['chamine'] = s['tipo'] == 'galpao' and rng.random() < .4
            if cl == 'rural':
                s['alpendre'] = rng.choice(['frente', 'frente', 'lado', 'sem'])
                s['cor_janela'] = rng.choice(['#3f7a6a', '#6b4a2b', '#2e4d7d', '#8e2f2f', '#d68910'])
            if cl == 'publica':
                s['faixa'] = rng.choice(['#1f5fa0', '#2e9e5b', '#c0392b', '#d68910', '#1f3f7a'])
        if forcar:
            s.update(forcar)
        if respeita(s, vizinho):
            return s
    return s


# ------------------------------------------------------------------ desenho (vista de frente)
def _r(x, y, w, h, fill, extra=''):
    return f'<rect x="{x:.2f}" y="{y:.2f}" width="{max(w, 0):.2f}" height="{max(h, 0):.2f}" fill="{fill}"{extra}/>'


def _poly(pts, fill, extra=''):
    return f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in pts)}" fill="{fill}"{extra}/>'


def _l(x1, y1, x2, y2, cor, w=0.06):
    return f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="{cor}" stroke-width="{w}"/>'


def _c(x, y, r, fill, extra=''):
    return f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{fill}"{extra}/>'


def _e(x, y, rx, ry, fill, extra=''):
    return f'<ellipse cx="{x:.2f}" cy="{y:.2f}" rx="{rx:.2f}" ry="{ry:.2f}" fill="{fill}"{extra}/>'


def _t(x, y, txt, tam, cor='#fff', peso=700, anc='middle'):
    return (f'<text x="{x:.2f}" y="{y:.2f}" font-size="{tam:.2f}" text-anchor="{anc}" '
            f'font-family="Fira Sans Condensed, Arial Narrow, sans-serif" font-weight="{peso}" fill="{cor}">{txt}</text>')


def janela(x, y, w, h, grade=False, cor_moldura='#f4f1ea'):
    s = [_r(x - 0.08, y - 0.08, w + 0.16, h + 0.16, cor_moldura), _r(x, y, w, h, VIDRO)]
    s.append(_l(x + w / 2, y, x + w / 2, y + h, '#6d8796', 0.05))
    if grade:
        s.append(_r(x, y, w, h, 'url(#gradej)'))
    return s


def porta(x, w=0.9, h=2.1, cor=MADEIRA):
    return [_r(x, -h, w, h, cor), _r(x + w * 0.62, -h * 0.55, 0.08, 0.08, '#d8c27a')]


def portao_garagem(x, w, h, tipo='correr', cor=FERRO):
    return [_r(x, -h, w, h, cor), _r(x, -h, w, h, 'url(#bascul)' if tipo == 'basculante' else 'url(#correr)')]


def porta_enrolar(x, w, h):
    return [_r(x, -h, w, h, 'url(#enrolar)')]


def placa(x, y, w, h, texto, fundo, letra='#fff'):
    tam = min(h * 0.62, w / max(4, len(texto)) * 1.7)
    return [_r(x, y, w, h, fundo, ' stroke="#333" stroke-width="0.04"'), _t(x + w / 2, y + h * 0.72, texto, tam, letra)]


def pintura_muro(x, y, w, texto, rng):
    cor = rng.choice(['#c0392b', '#1f4e9c', '#1d7a3a', '#222'])
    tam = min(0.55, w / max(6, len(texto)) * 1.75)
    return [_t(x + w / 2, y, texto, tam, cor, 800)]


def toldo(x, y, w, cor):
    s = [_poly([(x - 0.2, y), (x + w + 0.2, y), (x + w + 0.5, y + 0.8), (x - 0.5, y + 0.8)], cor)]
    for i in range(0, int(w / 0.5) + 1, 2):
        xx = x - 0.2 + i * 0.5
        s.append(_poly([(xx, y), (xx + 0.5, y), (xx + 0.55, y + 0.8), (xx + 0.05, y + 0.8)], '#ffffff', ' opacity=".55"'))
    return s


def caixa_dagua(x, y):
    return [_r(x, y - 1.1, 1.3, 1.1, CAIXA, ' rx="0.25"'), _r(x - 0.08, y - 1.25, 1.46, 0.22, '#2f5ea3', ' rx="0.1"')]


def antena(x, y):
    return [_l(x, y, x, y - 2.2, '#555', 0.05), _l(x - 0.6, y - 1.8, x + 0.6, y - 1.8, '#555', 0.04),
            _l(x - 0.45, y - 2.05, x + 0.45, y - 2.05, '#555', 0.04)]


def varal(x, y, w, rng):
    s = [_l(x, y, x, y - 1.6, '#777', 0.05), _l(x + w, y, x + w, y - 1.6, '#777', 0.05),
         _l(x, y - 1.5, x + w, y - 1.5, '#777', 0.025)]
    xx = x + 0.2
    while xx < x + w - 0.6:
        cw = rng.uniform(0.35, 0.7)
        s.append(_r(xx, y - 1.5, cw, rng.uniform(0.45, 0.8), rng.choice(['#e74c3c', '#f1c40f', '#3498db', '#fff', '#9b59b6', '#2ecc71'])))
        xx += cw + rng.uniform(0.1, 0.3)
    return s


def tijolos(x, y, w, h):
    return [_r(x, y, w, h, 'url(#tij)')]


def sujeira(x, w, h):
    return [_r(x, -h, w, h, 'url(#suj)')]


# ------------------------------------------------------------------ árvores (base no chão em y = b)
def arvore(x, h=5.0, r=1.8, cor='#5d9b4a', b=0.0):
    return [_r(x - 0.15, b - h * 0.55, 0.3, h * 0.55, '#7a5636'),
            _c(x, b - h + r * 0.6, r, cor), _c(x - r * 0.6, b - h + r * 1.1, r * 0.75, cor),
            _c(x + r * 0.6, b - h + r * 1.1, r * 0.75, cor)]


def coqueiro(x, h=8.0, b=0.0):
    s = [f'<path d="M{x:.2f} {b:.2f} Q{x + 0.8:.2f} {b - h / 2:.2f} {x + 0.3:.2f} {b - h:.2f}" stroke="#8d6e4c" '
         f'stroke-width="0.35" fill="none"/>']
    for a in (-160, -125, -90, -55, -20):
        r = math.radians(a)
        s.append(f'<path d="M{x + 0.3:.2f} {b - h:.2f} Q{x + 0.3 + 1.6 * math.cos(r):.2f} {b - h + 1.6 * math.sin(r) - 0.6:.2f} '
                 f'{x + 0.3 + 2.6 * math.cos(r):.2f} {b - h + 2.6 * math.sin(r) + 1.0:.2f}" stroke="#4f8f3a" '
                 f'stroke-width="0.32" fill="none"/>')
    s.append(_c(x + 0.3, b - h + 0.3, 0.28, '#7a5a2a'))
    return s


def especie(nome, x, b, rng):
    """Silhueta de cada espécie; devolve (elementos, altura)."""
    if nome == 'castanhola':
        h = rng.uniform(6.5, 9.0)
        s = [_r(x - 0.18, b - h * 0.9, 0.36, h * 0.9, '#6e5236')]
        for k, (fy, fw) in enumerate(((0.42, 3.6), (0.6, 3.0), (0.76, 2.3), (0.9, 1.5))):
            s.append(_e(x, b - h * fy, fw, 0.55, '#4e8f3f' if k % 2 == 0 else '#5c9c47'))
        for _ in range(4):
            s.append(_c(x + rng.uniform(-2.8, 2.8), b - h * rng.uniform(0.4, 0.8), 0.18, '#c0603a'))
        return s, h
    if nome == 'oiti':
        h = rng.uniform(6.0, 8.0)
        r = h * 0.33
        s = [_r(x - 0.2, b - h * 0.45, 0.4, h * 0.45, '#5e4630'), _e(x, b - h + r * 1.05, r * 1.15, r, '#2f6b32'),
             _e(x - r * 0.55, b - h + r * 1.35, r * 0.7, r * 0.6, '#3a7a3a'), _e(x + r * 0.6, b - h + r * 1.4, r * 0.65, r * 0.55, '#285e2b')]
        return s, h
    if nome == 'ficus':
        h = rng.uniform(5.0, 6.5)
        return [_r(x - 0.17, b - h * 0.5, 0.34, h * 0.5, '#6b5640'), _e(x, b - h * 0.68, 2.0, h * 0.32, '#3d7d39')], h
    if nome == 'nim':
        h = rng.uniform(6.0, 8.5)
        s = [_l(x, b, x, b - h * 0.55, '#6e5a44', 0.28), _l(x, b - h * 0.45, x - 1.0, b - h * 0.75, '#6e5a44', 0.14),
             _l(x, b - h * 0.5, x + 1.1, b - h * 0.78, '#6e5a44', 0.14)]
        for _ in range(9):
            s.append(_c(x + rng.uniform(-2.0, 2.0), b - h * rng.uniform(0.62, 0.95), rng.uniform(0.6, 0.95), '#6aa84f',
                        ' opacity=".9"'))
        return s, h
    if nome in ('ipe_amarelo', 'ipe_rosa'):
        h = rng.uniform(7.0, 10.0)
        flor = '#f2c22e' if nome == 'ipe_amarelo' else '#e68bb3'
        s = [_l(x, b, x, b - h * 0.5, '#5d4a39', 0.3), _l(x, b - h * 0.45, x - 1.4, b - h * 0.8, '#5d4a39', 0.16),
             _l(x, b - h * 0.5, x + 1.5, b - h * 0.82, '#5d4a39', 0.16), _l(x, b - h * 0.5, x + 0.2, b - h * 0.95, '#5d4a39', 0.14)]
        for _ in range(14):
            s.append(_c(x + rng.uniform(-2.4, 2.4), b - h * rng.uniform(0.66, 0.98), rng.uniform(0.5, 0.85), flor))
        for _ in range(3):
            s.append(_c(x + rng.uniform(-2.0, 2.0), b - h * rng.uniform(0.66, 0.9), 0.45, '#7aa35a'))
        return s, h
    if nome == 'palmeira_imperial':
        h = rng.uniform(14.0, 17.0)
        s = [_poly([(x - 0.3, b), (x + 0.3, b), (x + 0.2, b - h + 2.4), (x - 0.2, b - h + 2.4)], '#cfcac0'),
             _r(x - 0.24, b - h + 0.6, 0.48, 1.8, '#7da35a')]
        for a in (-170, -140, -110, -70, -40, -10):
            r = math.radians(a)
            s.append(f'<path d="M{x:.2f} {b - h + 0.6:.2f} q{1.6 * math.cos(r):.2f} {1.6 * math.sin(r) - 0.4:.2f} '
                     f'{3.0 * math.cos(r):.2f} {2.2 * math.sin(r) + 1.4:.2f}" stroke="#4d8a3a" stroke-width="0.3" fill="none"/>')
        return s, h
    if nome == 'palmeira':
        h = rng.uniform(6.0, 7.5)
        s = [_r(x - 0.16, b - h, 0.32, h, '#a99a83')]
        for a in (-165, -130, -95, -60, -20):
            r = math.radians(a)
            s.append(f'<path d="M{x:.2f} {b - h:.2f} q{1.1 * math.cos(r):.2f} {1.1 * math.sin(r) - 0.3:.2f} '
                     f'{2.0 * math.cos(r):.2f} {1.6 * math.sin(r) + 0.9:.2f}" stroke="#5a9a45" stroke-width="0.26" fill="none"/>')
        return s, h
    if nome == 'coqueiro':
        h = rng.uniform(8.0, 11.0)
        return coqueiro(x, h, b), h
    if nome == 'cajueiro':
        h = rng.uniform(4.5, 6.0)
        s = [f'<path d="M{x:.2f} {b:.2f} q-0.6 -1.2 0.2 -2.2 t-0.3 -1.2" stroke="#6b4f35" stroke-width="0.4" fill="none"/>',
             _e(x, b - h * 0.68, 3.4, h * 0.3, '#4f8a3d'), _e(x - 1.8, b - h * 0.6, 1.8, h * 0.22, '#5b9646'),
             _e(x + 1.9, b - h * 0.62, 1.7, h * 0.2, '#467d36')]
        for _ in range(4):
            s.append(_c(x + rng.uniform(-2.5, 2.5), b - h * rng.uniform(0.45, 0.6), 0.14, '#e05a2b'))
        return s, h
    if nome == 'mangueira':
        h = rng.uniform(9.0, 12.0)
        s = [_r(x - 0.3, b - h * 0.45, 0.6, h * 0.45, '#5a4430'), _e(x, b - h * 0.62, 4.2, h * 0.38, '#2c5e2a'),
             _e(x - 2.2, b - h * 0.5, 2.2, h * 0.2, '#336b30'), _e(x + 2.4, b - h * 0.52, 2.0, h * 0.2, '#285626')]
        return s, h
    if nome == 'carnauba':
        h = rng.uniform(8.0, 11.0)
        s = [_r(x - 0.17, b - h, 0.34, h, '#8a7a62')]
        for i in range(int(h / 0.5)):
            s.append(_l(x - 0.17, b - i * 0.5, x + 0.17, b - i * 0.5, '#6f614c', 0.04))
        for a in range(-180, 1, 20):
            r = math.radians(a)
            s.append(_l(x, b - h, x + 1.8 * math.cos(r), b - h + 1.8 * math.sin(r), '#6f8f4a', 0.14))
        s.append(_c(x, b - h, 0.5, '#5e7f3d'))
        return s, h + 1.8
    if nome == 'bananeira':
        h = rng.uniform(3.5, 4.5)
        s = [_r(x - 0.14, b - h * 0.6, 0.28, h * 0.6, '#8aa05a')]
        for a in (-150, -115, -65, -30):
            r = math.radians(a)
            cx, cy = x + 1.0 * math.cos(r), b - h * 0.6 + 1.0 * math.sin(r)
            s.append(f'<ellipse cx="{cx:.2f}" cy="{cy:.2f}" rx="1.2" ry="0.32" fill="#7fb04a" '
                     f'transform="rotate({a:.0f} {cx:.2f} {cy:.2f})"/>')
        return s, h
    if nome == 'mato':
        h = rng.uniform(0.8, 1.4)
        return [_e(x + rng.uniform(-1, 1), b - h * 0.5, rng.uniform(0.8, 1.6), h * 0.55, rng.choice(['#7a9a4a', '#8aa65a', '#6d8c40']))
                for _ in range(3)], h
    return arvore(x, 5, 1.8, '#5d9b4a', b), 5


# ------------------------------------------------------------------ postes e fios
def poste(x, tipo, b, rng):
    """Devolve (elementos, pontos onde os fios se prendem, altura)."""
    if tipo == 'madeira':
        h = 7.0
        s = [_poly([(x - 0.13, b), (x + 0.13, b), (x + 0.15, b - h), (x - 0.05, b - h)], '#7a5a3a'),
             _r(x - 0.6, b - h + 0.35, 1.2, 0.1, '#6b4e33')]
        return s, [(x - 0.5, b - h + 0.3), (x + 0.5, b - h + 0.3)], h
    if tipo == 'ornamental':
        h = 4.6
        s = [_r(x - 0.08, b - h, 0.16, h, '#2b2f33'), _r(x - 0.18, b - 0.6, 0.36, 0.6, '#2b2f33'),
             _l(x - 0.7, b - h + 0.2, x + 0.7, b - h + 0.2, '#2b2f33', 0.07),
             _c(x - 0.7, b - h + 0.5, 0.26, '#f4f1e2'), _c(x + 0.7, b - h + 0.5, 0.26, '#f4f1e2')]
        return s, [], h
    if tipo == 'refletor':
        h = 12.0
        s = [_poly([(x - 0.2, b), (x + 0.2, b), (x + 0.1, b - h), (x - 0.1, b - h)], '#a9a59b'),
             _r(x - 0.5, b - h - 0.2, 1.0, 0.55, '#555a60'), _r(x - 0.42, b - h + 0.2, 0.84, 0.12, '#fff7d6'),
             _r(x - 1.0, b - h + 1.2, 2.0, 0.12, '#8c8880')]
        return s, [(x - 0.85, b - h + 1.0), (x + 0.85, b - h + 1.0), (x, b - 7.5)], h
    h = 9.5
    s = [_poly([(x - 0.16, b), (x + 0.16, b), (x + 0.08, b - h), (x - 0.08, b - h)], '#a9a59b'),
         _r(x - 0.95, b - h + 0.5, 1.9, 0.13, '#8c8880')]
    for dx in (-0.78, 0, 0.78):
        s.append(_r(x + dx - 0.05, b - h + 0.3, 0.1, 0.2, '#d9d4c4'))
    s.append(f'<path d="M{x:.2f} {b - 7.2:.2f} q0.9 -0.5 1.6 -0.35" stroke="#7d7a73" stroke-width="0.09" fill="none"/>')
    s.append(_r(x + 1.35, b - 7.62, 0.55, 0.22, '#6d6a64', ' rx="0.08"'))
    if tipo == 'concreto_trafo' or rng.random() < .3:
        s.append(_r(x + 0.12, b - 6.9, 0.55, 0.95, '#7f8a8f', ' rx="0.12"'))
    return s, [(x - 0.78, b - h + 0.3), (x, b - h + 0.3), (x + 0.78, b - h + 0.3), (x, b - 6.0), (x, b - 5.2)], h


def fio(p, q, flecha, cor='#262626', w=0.035):
    mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + flecha * 2
    return f'<path d="M{p[0]:.2f} {p[1]:.2f} Q{mx:.2f} {my:.2f} {q[0]:.2f} {q[1]:.2f}" stroke="{cor}" stroke-width="{w}" fill="none"/>'


def fiacao(postes, tipo, rng, objetos):
    s = []
    if tipo == 'nenhum' or len(postes) < 2:
        return s
    for (xa, pa), (xb, pb) in zip(postes, postes[1:]):
        n = min(len(pa), len(pb))
        if tipo == 'organizada':
            n = min(n, 3)
        if tipo == 'rural':
            n = min(n, 2)
        for i in range(n):
            s.append(fio(pa[i], pb[i], 0.35 + (0.25 if i >= 3 else 0)))
        if tipo in ('embolado',):
            for _ in range(rng.randint(3, 6)):
                ya, yb = rng.uniform(-6.4, -4.6), rng.uniform(-6.4, -4.6)
                s.append(fio((xa, ya), (xb, yb), rng.uniform(0.4, 1.1), '#1e1e1e', 0.03))
            # rolo de cabo e "gato" descendo para uma casa
            s.append(f'<circle cx="{xa + 0.35:.2f}" cy="-4.6" r="0.35" fill="none" stroke="#1e1e1e" stroke-width="0.05"/>')
            xg = xa + rng.uniform(3, (xb - xa) * 0.6)
            s.append(fio((xa, -5.6), (xg, -3.0), 0.2, '#1e1e1e', 0.03))
        mx = (xa + xb) / 2 + rng.uniform(-4, 4)
        if 'pipa' in objetos and rng.random() < .55:
            y = -8.6 + 0.6
            s.append(_poly([(mx, y - 0.5), (mx + 0.35, y), (mx, y + 0.45), (mx - 0.35, y)],
                           rng.choice(['#e74c3c', '#f1c40f', '#3498db', '#2ecc71'])))
            s.append(f'<path d="M{mx:.2f} {y + 0.45:.2f} q0.3 0.6 -0.1 1.2 t0.1 1.1" stroke="#333" stroke-width="0.03" fill="none"/>')
        if 'tenis' in objetos and rng.random() < .3:
            y = -5.4
            s.append(_l(mx + 1.5, y, mx + 1.5, y + 0.5, '#333', 0.02))
            s.append(_r(mx + 1.3, y + 0.5, 0.42, 0.2, '#f5f5f5', ' rx="0.06"'))
    return s


# ------------------------------------------------------------------ objetos de rua (base em y = b)
def objeto(nome, x, b, rng):
    if nome == 'orelhao':
        return [_r(x - 0.05, b - 1.9, 0.1, 1.9, '#666'),
                f'<path d="M{x - 0.45:.2f} {b - 1.1:.2f} q0 -1.0 0.45 -1.05 q0.45 0.05 0.45 1.05 z" fill="#f08a1c"/>',
                _r(x - 0.18, b - 1.35, 0.36, 0.3, '#333')], 2.2
    if nome == 'banca':
        return [_r(x - 1.3, b - 2.5, 2.6, 2.5, '#2e7d4f'), _r(x - 1.45, b - 2.7, 2.9, 0.25, '#25643f'),
                _r(x - 1.1, b - 2.2, 2.2, 1.3, '#f4f1e2')] + \
               [_r(x - 1.05 + i * 0.37, b - 2.15, 0.3, 0.42, rng.choice(['#e74c3c', '#3498db', '#f1c40f', '#9b59b6']))
                for i in range(6)] + [_t(x, b - 2.48, 'REVISTAS', 0.22)], 2.7
    if nome == 'camelo':
        return [_r(x - 1.0, b - 0.9, 2.0, 0.1, '#7a5636'), _r(x - 0.9, b - 0.8, 0.08, 0.8, '#7a5636'),
                _r(x + 0.82, b - 0.8, 0.08, 0.8, '#7a5636')] + \
               [_r(x - 0.95 + i * 0.32, b - 1.15, 0.26, 0.25, rng.choice(['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#111']))
                for i in range(6)] + \
               [_l(x, b - 0.9, x, b - 2.6, '#555', 0.05),
                f'<path d="M{x - 1.3:.2f} {b - 2.3:.2f} Q{x:.2f} {b - 3.1:.2f} {x + 1.3:.2f} {b - 2.3:.2f} Z" fill="#d84a3a"/>'], 3.0
    if nome == 'ponto':
        return [_r(x - 1.6, b - 2.6, 0.1, 2.6, '#555'), _r(x + 1.5, b - 2.6, 0.1, 2.6, '#555'),
                _r(x - 1.8, b - 2.8, 3.6, 0.22, '#3d6f9e'), _r(x - 1.4, b - 0.55, 2.8, 0.12, '#7a5636'),
                _r(x - 1.55, b - 2.2, 0.08, 1.5, VIDRO), _r(x + 1.9, b - 2.9, 0.08, 2.9, '#555'),
                _r(x + 1.65, b - 3.3, 0.6, 0.45, '#1f5fa0'), _t(x + 1.95, b - 2.98, 'BUS', 0.22)], 3.3
    if nome == 'lixeira':
        return [_r(x - 0.04, b - 1.0, 0.08, 1.0, '#555'), _r(x - 0.25, b - 1.15, 0.5, 0.45, '#e67e22', ' rx="0.06"')], 1.2
    if nome == 'placa_rua':
        return [_r(x - 0.04, b - 2.7, 0.08, 2.7, '#666'), _r(x - 0.8, b - 2.95, 1.6, 0.38, '#1f4e9c'),
                _t(x, b - 2.68, 'RUA DAS ACÁCIAS', 0.2)], 3.0
    if nome == 'quebra_molas':
        return [_r(x - 0.04, b - 2.3, 0.08, 2.3, '#666'),
                _poly([(x, b - 2.9), (x + 0.35, b - 2.55), (x, b - 2.2), (x - 0.35, b - 2.55)], '#f1c40f',
                      ' stroke="#222" stroke-width="0.04"')], 3.0
    if nome == 'guarita':
        return [_r(x - 0.9, b - 2.5, 1.8, 2.5, '#e9e4da'), _r(x - 1.05, b - 2.75, 2.1, 0.25, '#9aa0a6'),
                _r(x - 0.6, b - 2.0, 1.2, 0.8, '#3d4d58'), _t(x, b - 0.6, 'SEGURANÇA', 0.2, '#333')], 2.8
    if nome == 'porteira':
        return [_r(x - 1.6, b - 1.4, 0.18, 1.4, '#7a5636'), _r(x + 1.45, b - 1.4, 0.18, 1.4, '#7a5636')] + \
               [_l(x - 1.45, b - 0.3 - i * 0.28, x + 1.45, b - 0.3 - i * 0.28, '#8a6a4a', 0.1) for i in range(4)] + \
               [_l(x - 1.45, b - 0.3, x + 1.45, b - 1.14, '#8a6a4a', 0.1)], 1.5
    if nome == 'pneus':
        return [_c(x + i * 0.75, b - 0.35, 0.35, '#222') for i in range(3)] + [_c(x + 0.37, b - 0.95, 0.35, '#2b2b2b')], 1.3
    return [], 0


def carro(tipo, x, b, rng):
    cor = rng.choice(['#c0392b', '#2c3e50', '#f4f4f4', '#7f8c8d', '#1f6fb2', '#d4ac0d', '#2e7d4f', '#8e44ad'])
    roda = lambda xx: [_c(xx, b - 0.3, 0.3, '#1b1b1b'), _c(xx, b - 0.3, 0.12, '#999')]
    if tipo == 'moto':
        return [_l(x, b - 0.3, x + 1.3, b - 0.3, '#333', 0.08), _r(x + 0.2, b - 0.9, 0.9, 0.3, cor, ' rx="0.12"'),
                _l(x + 1.2, b - 0.9, x + 1.35, b - 1.15, '#333', 0.06)] + roda(x) + roda(x + 1.35), 1.6
    if tipo == 'carroca':
        return [_r(x, b - 1.1, 2.2, 0.5, '#8a6a4a'), _c(x + 1.1, b - 0.55, 0.55, '#5a4430', ' fill-opacity=".9"'),
                _l(x + 2.2, b - 0.9, x + 3.2, b - 1.0, '#6b4e33', 0.08),
                _e(x + 3.9, b - 1.25, 0.75, 0.4, '#7d6b5a'), _r(x + 3.3, b - 1.0, 0.12, 1.0, '#7d6b5a'),
                _r(x + 4.3, b - 1.0, 0.12, 1.0, '#7d6b5a'), _e(x + 4.7, b - 1.55, 0.25, 0.32, '#7d6b5a')], 5.0
    if tipo == 'besouro':
        return [f'<path d="M{x:.2f} {b - 0.35:.2f} Q{x + 0.1:.2f} {b - 1.0:.2f} {x + 0.9:.2f} {b - 1.15:.2f} '
                f'Q{x + 1.9:.2f} {b - 1.75:.2f} {x + 2.9:.2f} {b - 1.1:.2f} Q{x + 3.9:.2f} {b - 1.0:.2f} {x + 3.95:.2f} {b - 0.35:.2f} Z" fill="{cor}"/>',
                _r(x + 1.4, b - 1.42, 1.0, 0.32, VIDRO, ' rx="0.1"')] + roda(x + 0.85) + roda(x + 3.1), 4.0
    if tipo == 'kombi':
        return [_r(x, b - 1.9, 4.3, 1.6, cor, ' rx="0.35"'), _r(x, b - 1.0, 4.3, 0.7, '#f4f4f4', ' rx="0.2"'),
                _r(x + 0.3, b - 1.7, 3.7, 0.5, VIDRO)] + roda(x + 0.9) + roda(x + 3.4), 4.3
    if tipo in ('compacto', 'taxi', 'viatura'):
        cor = {'taxi': '#f4f4f4', 'viatura': '#f4f4f4'}.get(tipo, cor)
        s = [_poly([(x, b - 0.35), (x, b - 0.95), (x + 0.8, b - 1.05), (x + 1.4, b - 1.5), (x + 2.9, b - 1.5),
                    (x + 3.5, b - 0.95), (x + 3.7, b - 0.35)], cor), _r(x + 1.5, b - 1.42, 1.3, 0.38, VIDRO)]
        if tipo == 'taxi':
            s.append(_r(x + 1.75, b - 1.75, 0.8, 0.25, '#e74c3c'))
        if tipo == 'viatura':
            s += [_r(x + 0.1, b - 0.85, 3.5, 0.18, '#1f3f7a'), _r(x + 1.7, b - 1.72, 0.9, 0.22, '#e74c3c')]
        return s + roda(x + 0.75) + roda(x + 2.95), 3.7
    if tipo == 'sedan':
        return [_poly([(x, b - 0.35), (x, b - 0.95), (x + 1.1, b - 1.05), (x + 1.6, b - 1.5), (x + 3.0, b - 1.5),
                       (x + 3.6, b - 1.05), (x + 4.4, b - 0.95), (x + 4.4, b - 0.35)], cor),
                _r(x + 1.7, b - 1.42, 1.25, 0.38, VIDRO)] + roda(x + 0.9) + roda(x + 3.5), 4.4
    if tipo == 'suv':
        return [_poly([(x, b - 0.4), (x, b - 1.1), (x + 0.6, b - 1.2), (x + 1.1, b - 1.85), (x + 3.7, b - 1.85),
                       (x + 4.2, b - 1.2), (x + 4.6, b - 1.1), (x + 4.6, b - 0.4)], rng.choice(['#2c3e50', '#111', '#7f8c8d', '#f4f4f4'])),
                _r(x + 1.25, b - 1.75, 2.3, 0.45, '#3d4d58')] + roda(x + 0.95) + roda(x + 3.7), 4.6
    if tipo == 'buggy':
        return [_poly([(x, b - 0.4), (x + 0.3, b - 1.0), (x + 2.8, b - 1.0), (x + 3.2, b - 0.4)], rng.choice(['#f1c40f', '#e67e22', '#e74c3c'])),
                _l(x + 1.0, b - 1.0, x + 1.4, b - 1.8, '#333', 0.08), _l(x + 2.4, b - 1.0, x + 2.2, b - 1.8, '#333', 0.08),
                _l(x + 1.4, b - 1.8, x + 2.2, b - 1.8, '#333', 0.08)] + roda(x + 0.6) + roda(x + 2.6), 3.3
    if tipo == 'picape':
        return [_poly([(x, b - 0.35), (x, b - 1.05), (x + 1.8, b - 1.05), (x + 2.2, b - 1.7), (x + 3.5, b - 1.7),
                       (x + 3.9, b - 1.05), (x + 4.5, b - 1.0), (x + 4.5, b - 0.35)], cor),
                _r(x + 2.35, b - 1.6, 1.0, 0.4, VIDRO)] + roda(x + 0.9) + roda(x + 3.6), 4.5
    if tipo == 'caminhao':
        return [_r(x, b - 3.1, 5.4, 2.6, rng.choice(['#e8e3d6', '#d35400', '#2e6b9e'])),
                _r(x + 5.5, b - 2.5, 1.9, 2.0, rng.choice(['#c0392b', '#1f6fb2', '#f4f4f4'])),
                _r(x + 6.2, b - 2.3, 1.0, 0.7, VIDRO), _r(x, b - 0.6, 7.4, 0.25, '#333')] + \
               roda(x + 1.0) + roda(x + 2.0) + roda(x + 6.4), 7.4
    return [], 0


# ------------------------------------------------------------------ chão: calçada e pista
def chao(regiao, largura, lotes, rng):
    k = RUA[regiao]
    s = []
    L = largura + 2
    calc, piso = k['calcada'], k['piso']
    # calçada (faixa de 0 a 1,1)
    if calc in ('alta', 'por_lote'):
        for x0, w in lotes:
            cor = rng.choice(['#cfc8bb', '#c9c1b2', '#b8644a', '#d8d2c4', '#a99f8f', '#c7b299'])
            dh = rng.uniform(-0.25, 0.1) if calc == 'alta' else rng.uniform(-0.1, 0.05)
            s.append(_r(x0, dh, w, 1.1 - dh, cor))
            s.append(_r(x0, dh, 0.08, 1.1 - dh, '#00000022'))
        s.append(_r(-1, 1.1, L, 0.36 if calc == 'alta' else 0.2, '#9b958a'))
    elif calc == 'nenhuma':
        s.append(_r(-1, 0, L, 1.3, '#b4afa5'))
        for i in range(int(L / 1.8)):
            s.append(_l(-1 + i * 1.8, 0, -1 + i * 1.8, 1.3, '#9d988e', 0.04))
    elif calc in ('grama', 'larga'):
        s.append(_r(-1, 0, L, 0.6, '#d6d0c3' if calc == 'grama' else '#e1dcd2'))
        s.append(_r(-1, 0.6, L, 0.5, '#8fbf6a' if calc == 'grama' else '#79b25a'))
        s.append(_r(-1, 1.1, L, 0.18, '#a49d90'))
    elif calc == 'floreira':
        s.append(_r(-1, 0, L, 1.1, '#ddd6c8'))
        for i in range(int(L / 7)):
            xx = 2 + i * 7
            s += [_r(xx, 0.35, 1.6, 0.55, '#b5674a'), _e(xx + 0.4, 0.3, 0.4, 0.28, '#e65a8a'), _e(xx + 1.1, 0.3, 0.45, 0.3, '#f2c22e')]
        s.append(_r(-1, 1.1, L, 0.18, '#a49d90'))
    elif calc == 'ladrilho':
        s.append(_r(-1, 0, L, 1.1, 'url(#ladrilho)'))
        s.append(_r(-1, 1.1, L, 0.18, '#a49d90'))
    elif calc == 'pedra_portuguesa':
        s.append(_r(-1, 0, L, 1.1, 'url(#ondas)'))
        s.append(_r(-1, 1.1, L, 0.18, '#a49d90'))
    elif calc == 'bloquete':
        s.append(_r(-1, 0, L, 1.1, 'url(#bloq)'))
        s.append(_r(-1, 1.1, L, 0.18, '#a49d90'))
    elif calc == 'mato':
        s.append(_r(-1, 0, L, 1.3, '#9dbb6a'))
        for i in range(int(L / 1.1)):
            s.append(_e(-1 + i * 1.1 + rng.uniform(0, .6), 0.1, rng.uniform(0.3, 0.7), 0.25, '#86a855'))
    elif calc == 'quebrada':
        s.append(_r(-1, 0, L, 1.1, '#c4bdb0'))
        for _ in range(int(L / 6)):
            xx = rng.uniform(0, largura)
            s.append(f'<path d="M{xx:.2f} 0 l0.4 0.4 l-0.3 0.35 l0.5 0.35" stroke="#8e877b" stroke-width="0.05" fill="none"/>')
            s.append(_e(rng.uniform(0, largura), rng.uniform(0.3, 0.8), rng.uniform(0.4, 1.0), 0.15, '#00000020'))
        s.append(_r(-1, 1.1, L, 0.18, '#a49d90'))
    elif calc == 'meio_fio_pintado':
        s.append(_r(-1, 0, L, 1.1, '#d3cdc0'))
        s.append(_r(-1, 1.1, L, 0.18, '#f4f4f0'))
    elif calc == 'mureta':
        s.append(_r(-1, 0, L, 0.7, '#7d9a55'))
        s.append(_r(-1, 0.7, L, 0.6, '#d8d4cc'))
        for i in range(int(L / 4)):
            s.append(_r(-1 + i * 4, 0.82, 0.3, 0.12, '#e74c3c'))
    # pista
    y0 = 1.28 if calc not in ('alta',) else 1.46
    if calc in ('nenhuma', 'mato', 'mureta'):
        y0 = 1.3
    alt = 3.28 - y0 + 0.4
    cores = {'calcamento': 'url(#paralelo)', 'cimento': '#a9a59c', 'asfalto_velho': '#6a6863', 'asfalto': '#5d5d5d',
             'asfalto_novo': '#4a4c4f', 'asfalto_faixa': '#575757', 'asfalto_remendado': '#666460',
             'concreto': '#b3b0a8', 'terra': '#b36b43', 'areia': '#e3d3a8'}
    s.append(_r(-1, y0, L, alt, cores[piso]))
    if piso == 'cimento':
        for i in range(int(L / 3)):
            s.append(_l(-1 + i * 3, y0, -1 + i * 3, y0 + alt, '#8f8a80', 0.05))
        for i in range(int(L / 0.6)):
            s.append(_l(-1 + i * 0.6, y0 + 0.2, -1 + i * 0.6 + 0.3, y0 + 0.2, '#99948a', 0.03))
    if piso in ('asfalto_velho', 'asfalto_remendado'):
        n = int(L / (6 if piso == 'asfalto_remendado' else 12))
        for _ in range(n):
            s.append(_r(rng.uniform(0, largura), y0 + rng.uniform(0.2, 1.4), rng.uniform(0.8, 2.6), rng.uniform(0.3, 0.6),
                        rng.choice(['#525050', '#7a7873', '#4a4846'])))
        if piso == 'asfalto_remendado':
            for _ in range(int(L / 9)):
                s.append(_e(rng.uniform(0, largura), y0 + rng.uniform(0.4, 1.6), rng.uniform(0.3, 0.7), 0.16, '#2e2c2a'))
    if piso == 'asfalto_novo':
        for i in range(int(L / 6)):
            s.append(_r(-1 + i * 6, y0 + alt * 0.62, 3, 0.1, '#f4f4f0'))
    if piso == 'asfalto_faixa':
        s.append(_r(-1, y0 + alt * 0.62, L, 0.08, '#f1c40f'))
        s.append(_r(-1, y0 + alt * 0.62 + 0.14, L, 0.08, '#f1c40f'))
        xf = largura * 0.55
        for i in range(7):
            s.append(_r(xf + i * 0.9, y0 + 0.1, 0.5, alt - 0.2, '#f4f4f0'))
    if piso == 'terra':
        for k_ in (0.35, 0.65):
            s.append(_r(-1, y0 + alt * k_, L, 0.12, '#9c5a37'))
    if piso == 'concreto':
        for i in range(int(L / 5)):
            s.append(_l(-1 + i * 5, y0, -1 + i * 5, y0 + alt, '#9a978f', 0.05))
    return s, y0


# ------------------------------------------------------------------ prédios
def predio_svg(s, x0, rng):
    """Desenha um prédio a partir da especificação. x0 = começo do lote; chão em y = 0.
    Guarda em s['_topo'] a altura do ponto mais alto (m)."""
    out = []
    W = s['frente']
    cl = s['classe']
    topo = 3.0
    nome_loja = nome(['MERCADINHO', 'BAR', 'SALÃO', 'LANCHES', 'VARIEDADES', 'AÇAÍ', 'GÁS', 'BAZAR', 'XEROX',
                      'CONSERTOS', 'BOMBONIERE', 'ARMARINHO', 'SORVETES', 'BOTECO', 'COSTUREIRA'], rng) \
        if cl in ('popular', 'conjunto') else ''

    if cl in ('popular', 'conjunto'):
        h_and = 2.75
        x = x0
        w = W
        if cl == 'conjunto':
            # casa-embrião de 6 m de frente no meio do lote, que cada morador foi mudando
            w = 6.0 if s['estado'] in ('original', 'muro') else W - 0.6
            x = x0 + (W - w) / 2
        H = s['andares'] * h_and
        for a in range(s['andares']):
            y = -(a + 1) * h_and
            if s['acabamento'] == 'tijolo' or (s['acabamento'] == 'meio' and a >= 1):
                out += tijolos(x, y, w, h_and)
            else:
                out.append(_r(x, y, w, h_and, s['cor'] if a == 0 else s.get('cor2', s['cor'])))
                if s['acabamento'] == 'azulejo' and a == 0:
                    out.append(_r(x, y + 0.2, w, h_and - 0.2, 'url(#azulejo)'))
            # aberturas do andar
            if a == 0:
                t = s['terreo']
                if t == 'comercio':
                    out += porta_enrolar(x + 0.4, w - 0.8, 2.6)
                    out += placa(x + 0.2, -3.45 if s['andares'] > 1 else -3.4, w - 0.4, 0.75, nome_loja,
                                 rng.choice(['#c0392b', '#1f6fb2', '#27864a', '#d68910', '#7d3c98']))
                    if s.get('toldo'):
                        out += toldo(x + 0.3, -2.7, w - 0.6, rng.choice(['#c0392b', '#2e86c1', '#28a745']))
                elif t == 'casa_garagem' and w >= 5.5:
                    out += portao_garagem(x + 0.4, 2.8, 2.2, rng.choice(['correr', 'basculante']),
                                          rng.choice([FERRO, '#7d2e2e', '#2e4d7d', '#2e6b45']))
                    out += porta(x + w - 1.4)
                elif t == 'portao':
                    out += portao_garagem(x + 0.3, w - 0.6, 2.3, 'correr', rng.choice(['#7d2e2e', '#2e4d7d', FERRO]))
                else:
                    out += porta(x + 0.5, cor=rng.choice([MADEIRA, FERRO, '#2e6b45', '#7d2e2e']))
                    if w > 3:
                        if s.get('cobogo'):
                            out.append(_r(x + 1.9, -2.3, min(1.6, w - 2.4), 1.7, 'url(#cobogo)'))
                        else:
                            out += janela(x + 1.9, -1.95, min(1.5, w - 2.6), 1.1, s.get('grade', True))
                if s.get('barrado'):
                    out.append(_r(x, -0.8, w, 0.8, '#000', ' opacity=".12"'))
                if s.get('pintura') and cl == 'popular':
                    out += pintura_muro(x, -2.35, w, s['pintura'], rng)
            else:
                n = 1 if w < 6 else 2
                for k in range(n):
                    wj = 1.2
                    xj = x + (k + 0.5) * w / n - wj / 2
                    if s['acabamento'] == 'tijolo' and rng.random() < .3 and a == s['andares'] - 1:
                        out.append(_r(xj, y + 0.7, wj, 1.1, '#3b3b3b'))     # vão ainda sem janela
                    else:
                        out += janela(xj, y + 0.7, wj, 1.1, s.get('grade', False))
            if a == 1 and s.get('varanda'):
                out.append(_r(x + 0.3, y + h_and - 1.0, w - 0.6, 0.08, '#555'))
                out.append(_r(x + 0.3, y + h_and - 1.0, w - 0.6, 1.0, 'url(#grade)'))
        # telhado
        topo = H
        if s['telhado'] == 'laje':
            out.append(_r(x, -H - 0.45, w, 0.45, '#d9d4c7'))
            if s.get('ferragem'):
                for i in range(4):
                    xx = x + 0.3 + i * (w - 0.6) / 3
                    out.append(_l(xx, -H - 0.45, xx, -H - 1.4, '#6b4b3a', 0.05))
            out += caixa_dagua(x + w - 1.8, -H - 0.45)
            if s.get('varal') and w > 4.5:
                out += varal(x + 0.4, -H - 0.45, min(3.0, w - 2.6), rng)
            topo = H + 1.7
        elif s['telhado'] == 'colonial':
            out.append(_poly([(x - 0.35, -H), (x + w + 0.35, -H), (x + w - 0.6, -H - 1.4), (x + 0.6, -H - 1.4)], TELHA))
            for i in range(1, 5):
                yy = -H - 1.4 * i / 5
                out.append(_l(x - 0.35 + 0.19 * i, yy, x + w + 0.35 - 0.19 * i, yy, TELHA_ESC, 0.05))
            topo = H + 1.4
        else:   # meia-água de fibrocimento
            out.append(_poly([(x - 0.2, -H), (x + w + 0.2, -H), (x + w + 0.2, -H - 0.35), (x - 0.2, -H - 0.9)], FIBRO))
            topo = H + 0.9
        if s.get('escada'):
            out.append(_poly([(x + w - 0.1, 0), (x + w + 0.0, 0), (x + w - 0.0, -h_and), (x + w - 1.0, -h_and)],
                             '#bdb7aa'))
        if s.get('antena'):
            out += antena(x + 0.8, -H - (0.45 if s['telhado'] == 'laje' else 1.4))
            topo = max(topo, H + 2.7)
        if cl == 'conjunto' and s['estado'] in ('muro', 'garagem', 'puxadinho', 'andar'):
            out.append(_r(x0, -1.6, W, 1.6, s.get('cor_muro', '#e8e2d4')))
            if s.get('grade_muro'):
                out.append(_r(x0, -1.6, W, 0.35, 'url(#grade)'))
            out += portao_garagem(x0 + 0.5, 2.8, 1.6, 'correr', s.get('portao_cor', FERRO))
            if s.get('pintura'):
                out += pintura_muro(x0 + 3.4, -0.75, W - 3.6, s['pintura'], rng)
        if s.get('pichacao'):
            out.append(f'<path d="M{x + 0.4:.2f} -1.2 q0.3 -0.5 0.6 0 t0.6 0 t0.6 0" stroke="#222" stroke-width="0.08" fill="none"/>')
        if s.get('idade') == 'velha':
            out += sujeira(x, w, H)
    elif cl == 'media':
        x = x0 + 1.0
        w = W - 2.0
        h_and = 2.9
        H = s['andares'] * h_and
        for a in range(s['andares']):
            y = -(a + 1) * h_and
            out.append(_r(x, y, w, h_and, s['cor']))
            if s['acabamento'] == 'pedra' and a == 0:
                out.append(_r(x, y, w * 0.35, h_and, 'url(#pedra)'))
            if s['acabamento'] == 'cobogo' and a == 0:
                out.append(_r(x + 0.2, y + 0.3, w * 0.3, h_and - 0.3, 'url(#cobogo)'))
            out += janela(x + w * 0.55, y + 0.8, min(2.2, w * 0.35), 1.3, a == 0)
            if a == 0:
                out += porta(x + w * 0.4, 1.0, 2.2, '#7a5236')
        if s.get('varanda'):
            out.append(_r(x + w * 0.38, -2.9, w * 0.6, 0.25, '#d8cfbf'))
            for xc in (x + w * 0.4, x + w * 0.96):
                out.append(_r(xc, -2.65, 0.22, 2.65, '#efe8da'))
        if s['telhado'] == 'quatro_aguas':
            out.append(_poly([(x - 0.6, -H), (x + w + 0.6, -H), (x + w - 1.6, -H - 2.0), (x + 1.6, -H - 2.0)], TELHA))
            topo = H + 2.0
        elif s['telhado'] == 'colonial':
            out.append(_poly([(x - 0.6, -H), (x + w / 2, -H - 2.4), (x + w + 0.6, -H)], TELHA))
            topo = H + 2.4
        else:
            out.append(_r(x, -H - 0.8, w, 0.8, s['cor'], ' stroke="#c9bfae" stroke-width="0.05"'))
            topo = H + 0.8
        # muro, portão e jardim na frente (recuo)
        muro_h = 1.0 if s['muro'] in ('baixo_grade', 'grade') else 2.0
        cor_m = rng.choice(['#e8e0cf', '#d8d0c0', s['cor']])
        out.append(_r(x0, -muro_h, W, muro_h, cor_m))
        if s['muro'] in ('baixo_grade', 'grade'):
            out.append(_r(x0, -2.0, W, 2.0 - muro_h, 'url(#grade)'))
            out.append(_l(x0, -2.0, x0 + W, -2.0, FERRO, 0.06))
        out += portao_garagem(x0 + 0.6, 3.0, 2.1, s['portao'], rng.choice([FERRO, '#4b3a2a', '#2e4d7d']))
        if s.get('arvore'):
            e, h = especie(rng.choice(['bananeira', 'ficus', 'cajueiro']), x0 + W - 1.8, -0.2, rng)
            out += e
            topo = max(topo, h)
    elif cl == 'rica':
        x = x0 + 2.5
        w = W - 5
        if s.get('torre'):
            h_and = 3.0
            H = s['andares'] * h_and
            out.append(_r(x + w * 0.15, -H, w * 0.7, H, s['cor']))
            for a in range(s['andares']):
                y = -(a + 1) * h_and
                for k in range(3):
                    out += janela(x + w * 0.15 + 0.6 + k * (w * 0.7 - 1.2) / 3, y + 0.6, (w * 0.7 - 1.2) / 3 - 0.6, 1.6)
                out.append(_r(x + w * 0.15 - 0.3, y + h_and - 0.12, w * 0.7 + 0.6, 0.12, '#c8c0b2'))
            out.append(_r(x + w * 0.4, -H - 2.0, w * 0.2, 2.0, '#d8d2c6'))
            topo = H + 2.0
        else:
            h_and = 3.1
            H = s['andares'] * h_and
            for a in range(s['andares']):
                y = -(a + 1) * h_and
                ww = w if a == 0 else w * (0.85 if s['telhado'] != 'caixote' else 1.0)
                xx = x + (w - ww) / 2
                cor = s['cor'] if s['acabamento'] != 'madeira' or a == 0 else '#a87c52'
                out.append(_r(xx, y, ww, h_and, cor))
                if s['acabamento'] == 'pedra' and a == 0:
                    out.append(_r(xx, y, ww * 0.3, h_and, 'url(#pedra)'))
                n = 3 if ww > 12 else 2
                for k in range(n):
                    out += janela(xx + 0.8 + k * (ww - 1.6) / n, y + 0.5, (ww - 1.6) / n - 0.7, 2.0)
                if a == 1 and s['telhado'] == 'caixote':
                    out.append(_r(xx + 0.4, y + h_and - 1.1, ww * 0.5, 1.1, '#cfe3ec', ' opacity=".75"'))
            if s['telhado'] == 'quatro_aguas':
                out.append(_poly([(x - 0.8, -H), (x + w + 0.8, -H), (x + w - 3.0, -H - 2.8), (x + 3.0, -H - 2.8)], TELHA))
                topo = H + 2.8
            elif s['telhado'] == 'neocolonial':
                out.append(_poly([(x - 0.8, -H), (x + w * 0.5, -H - 3.0), (x + w + 0.8, -H)], TELHA))
                for k in range(3):
                    xc = x + 1.5 + k * (w - 3) / 2.5
                    out.append(f'<path d="M{xc:.2f} 0 v-2.0 a0.9 0.9 0 0 1 1.8 0 v2.0" fill="#f1ebdf" stroke="#cfc4b0" stroke-width="0.06"/>')
                topo = H + 3.0
            else:
                out.append(_r(x - 0.3, -H - 0.35, w + 0.6, 0.35, '#e9e4da'))
                topo = H + 0.35
        if s['muro'] == 'vidro':
            # mureta baixa com painel de vidro em cima
            out.append(_r(x0, -1.2, W, 1.2, rng.choice(['#efe9de', '#e2d9c9', '#d9d3c8'])))
            out.append(_r(x0, -2.6, W, 1.4, '#cfe3ec', ' opacity=".55"'))
            for i in range(int(W / 1.5) + 1):
                out.append(_l(x0 + i * 1.5, -2.6, x0 + i * 1.5, -1.2, '#9fb6c2', 0.04))
        else:
            muro_h = 2.8
            out.append(_r(x0, -muro_h, W, muro_h, rng.choice(['#efe9de', '#e2d9c9', '#d9d3c8'])))
            if s['muro'] == 'alto_cerca':
                for k in range(4):
                    out.append(_l(x0, -muro_h - 0.15 - k * 0.15, x0 + W, -muro_h - 0.15 - k * 0.15, '#666', 0.025))
                for i in range(0, int(W / 2.5) + 1):
                    out.append(_l(x0 + i * 2.5, -muro_h, x0 + i * 2.5, -muro_h - 0.65, '#666', 0.04))
            else:
                out.append(_r(x0, -muro_h - 0.6, W, 0.6, 'url(#grade)'))
        out += portao_garagem(x0 + 1.5, 5.0, 2.6, 'correr', rng.choice(['#3a3a3a', '#5a4632', '#6b6b6b']))
        if s.get('palmeira'):
            out += coqueiro(x0 + W - 2.5, 9.0)
            topo = max(topo, 10.6)
    elif cl == 'centro':
        h_and = 3.2 if s['tipo'] != 'predio' else 3.0
        H = s['andares'] * h_and + 0.6
        x, w = x0, W
        out.append(_r(x, -H, w, H, s['cor']))
        if s['acabamento'] == 'pastilha':
            out.append(_r(x, -H, w, H, 'url(#pastilha)'))
        for a in range(1, s['andares']):
            y = -(a + 1) * h_and
            n = max(1, int(w / 3.2))
            for k in range(n):
                out += janela(x + 0.6 + k * (w - 1.2) / n, y + 0.7, (w - 1.2) / n - 0.8, 1.5)
        out += porta_enrolar(x + 0.5, w - 1.0, 2.8) if rng.random() < .5 else \
            [_r(x + 0.5, -2.8, w - 1.0, 2.8, VIDRO), _r(x + w / 2 - 0.5, -2.4, 1.0, 2.4, '#3f4d57')]
        out += placa(x + 0.3, -3.9, w - 0.6, 0.9, nome(['MODAS', 'CALÇADOS', 'ÓTICA', 'BAZAR', 'RELOJOARIA',
                                                         'FARMÁCIA', 'CELULAR', 'LIVRARIA', 'TECIDOS', 'TUDO 1,99',
                                                         'ELETRO', 'PERFUMARIA', 'PAPELARIA', 'JOALHERIA',
                                                         'CAMA MESA BANHO', 'BRINQUEDOS'], rng),
                     rng.choice(['#c0392b', '#1f6fb2', '#27864a', '#d68910', '#7d3c98', '#111']))
        topo = H
        if s['tipo'] == 'sobrado_antigo':
            out.append(_r(x, -H - 0.9, w, 0.9, s['cor'], ' stroke="#b9a98a" stroke-width="0.08"'))
            out.append(_poly([(x + w / 2 - 1.4, -H - 0.9), (x + w / 2, -H - 1.9), (x + w / 2 + 1.4, -H - 0.9)], s['cor'],
                             ' stroke="#b9a98a" stroke-width="0.08"'))
            for k in range(3):
                out.append(_l(x + 0.2, -H - 0.2 - k * 0.22, x + w - 0.2, -H - 0.2 - k * 0.22, '#b9a98a', 0.05))
            topo = H + 1.9
        if s['tipo'] == 'predio':
            out += caixa_dagua(x + w - 2.0, -H)
            topo = H + 1.3
        if rng.random() < .4:
            out += toldo(x + 0.6, -3.0, w - 1.2, rng.choice(['#2e86c1', '#c0392b', '#28a745', '#f1c40f']))
    elif cl == 'praia':
        if s['tipo'] == 'barraca':
            out.append(_poly([(x0 + 0.5, -3.2), (x0 + W / 2, -5.0), (x0 + W - 0.5, -3.2)], '#c9a35b'))
            for xx in (x0 + 1, x0 + W - 1.2):
                out.append(_r(xx, -3.2, 0.2, 3.2, '#8a6a3a'))
            out += placa(x0 + 1.5, -3.2, W - 3, 0.6, nome(['BARRACA DO TONHO', 'BARRACA SOL E MAR', 'CARANGUEJO DA PRAIA', 'BARRACA ARRASTÃO'], rng), '#1f6fb2')
            for k in range(3):
                out.append(_r(x0 + 1.5 + k * (W - 3) / 3, -0.75, 1.0, 0.75, '#f5f5f5'))
            topo = 5.0
        else:
            h_and = 2.9
            n = s['andares'] if s['tipo'] == 'pousada' else 1
            H = n * h_and
            out.append(_r(x0 + 1, -H, W - 2, H, s['cor']))
            for a in range(n):
                y = -(a + 1) * h_and
                for k in range(2 if W < 13 else 3):
                    out += janela(x0 + 2 + k * (W - 4) / (2 if W < 13 else 3), y + 0.8, 1.3, 1.3)
                if a > 0:
                    out.append(_r(x0 + 1, y + h_and - 1.0, W - 2, 0.08, '#fff'))
            out.append(_poly([(x0 + 0.3, -H), (x0 + W - 0.3, -H), (x0 + W - 1.8, -H - 1.8), (x0 + 1.8, -H - 1.8)], TELHA))
            out.append(_r(x0, -1.0, W, 1.0, '#f4efe4'))
            if s['tipo'] == 'pousada':
                out += placa(x0 + 2, -H + 0.2, W - 4, 0.6, 'POUSADA', '#0f6f8f')
            topo = H + 1.8
    elif cl == 'rural':
        if s['tipo'] == 'casa_farinha':
            out.append(_poly([(x0 + 1, -3.6), (x0 + W / 2, -5.6), (x0 + W - 1, -3.6)], TELHA))
            for k in range(5):
                out.append(_r(x0 + 1.2 + k * (W - 2.6) / 4, -3.6, 0.25, 3.6, '#7a5636'))
            out.append(_r(x0 + W / 2 - 2.5, -1.0, 5.0, 1.0, '#9b8b78'))
            out.append(_r(x0 + W / 2 + 3.5, -2.2, 1.6, 2.2, '#c9c2b2'))
            topo = 5.6
        else:
            w = min(12.0, W - 8)
            x = x0 + 3
            out.append(_r(x, -3.0, w, 3.0, s['cor']))
            out.append(_r(x, -0.6, w, 0.6, '#b5674a'))
            out += porta(x + w / 2 - 0.45, 0.9, 2.1, '#6b4a2b')
            for xx in (x + 1.0, x + w - 2.2):
                out.append(_r(xx, -2.1, 1.2, 1.1, s.get('cor_janela', '#3f7a6a')))
            alp = s.get('alpendre', 'frente')
            if alp == 'frente':
                out.append(_poly([(x - 2.0, -2.5), (x + w + 2.0, -2.5), (x + w - 1.5, -4.9), (x + 1.5, -4.9)], TELHA))
                for xx in (x - 1.6, x + w + 1.4):
                    out.append(_r(xx, -2.5, 0.22, 2.5, '#8a6a4a'))
            elif alp == 'lado':
                out.append(_poly([(x - 0.4, -3.0), (x + w + 0.4, -3.0), (x + w / 2, -4.9)], TELHA))
                out.append(_poly([(x + w, -2.6), (x + w + 4.0, -2.3), (x + w + 4.0, -2.6), (x + w, -3.0)], TELHA))
                out.append(_r(x + w + 3.7, -2.4, 0.22, 2.4, '#8a6a4a'))
            else:
                out.append(_poly([(x - 0.4, -3.0), (x + w + 0.4, -3.0), (x + w - 1.0, -4.6), (x + 1.0, -4.6)], TELHA))
            if s['tipo'] == 'venda':
                out += placa(x + 0.5, -2.95, w - 1, 0.5, 'VENDA DO CHICO', '#7a3b1f')
                out.append(_r(x + w + 0.3, -1.0, 1.4, 1.0, '#6b4a2b'))
            # caixa d'água elevada de quem tem
            if rng.random() < .5:
                xc = x0 + W - 4.0
                out += [_l(xc, 0, xc, -5.0, '#777', 0.1), _l(xc + 1.6, 0, xc + 1.6, -5.0, '#777', 0.1),
                        _l(xc, -2.5, xc + 1.6, -2.5, '#777', 0.06), _r(xc - 0.1, -6.3, 1.8, 1.3, CAIXA, ' rx="0.2"')]
            topo = 6.3
        for i in range(int(W / 2.5)):
            out.append(_l(x0 + i * 2.5, 0, x0 + i * 2.5, -1.2, '#7a5636', 0.12))
        out.append(_l(x0, -0.9, x0 + W, -0.9, '#888', 0.04))
        out.append(_l(x0, -0.5, x0 + W, -0.5, '#888', 0.04))
    elif cl == 'industrial':
        if s['tipo'] == 'galpao':
            H = 9.0
            out.append(_r(x0 + 1, -H, W - 2, H, rng.choice(['#d9d6cf', '#cfd6dc', '#e2ddd0'])))
            forma = s.get('forma', 'arco')
            if forma == 'arco':
                out.append(f'<path d="M{x0 + 0.6:.2f} {-H:.2f} Q{x0 + W / 2:.2f} {-H - 4.0:.2f} {x0 + W - 0.6:.2f} {-H:.2f} Z" fill="#9aa3a8"/>')
            elif forma == 'duas_aguas':
                out.append(_poly([(x0 + 0.4, -H), (x0 + W / 2, -H - 3.4), (x0 + W - 0.4, -H)], '#a3aaae'))
            else:   # shed: dentes de serra com a face de vidro virada para o sul
                n = max(3, int(W / 9))
                for i in range(n):
                    xa = x0 + 1 + i * (W - 2) / n
                    xb = xa + (W - 2) / n
                    out.append(_poly([(xa, -H), (xb, -H), (xb, -H - 2.6), (xa + 0.2, -H)], '#9aa3a8'))
                    out.append(_r(xb - 0.25, -H - 2.6, 0.25, 2.6, VIDRO))
            out.append(_r(x0 + W / 2 - 3, -5.5, 6, 5.5, '#7b848b'))
            out.append(_r(x0 + W / 2 - 3, -5.5, 6, 5.5, 'url(#enrolar)'))
            out += placa(x0 + 3, -H + 0.8, W - 6, 1.3, nome(['REDES TEAR', 'CASTANHA CAJU', 'TRANSPORTES',
                                                             'RECICLAGEM', 'CALÇADOS NORDESTE', 'DISTRIBUIDORA DE BEBIDAS',
                                                             'MATERIAL DE CONSTRUÇÃO'], rng), '#14466e')
            topo = H + 4.0
            if s.get('chamine'):
                out.append(_r(x0 + W - 5, -H - 9, 1.4, H + 9, '#a35a3c'))
                out += [_r(x0 + W - 5, -H - 8.4 + i * 1.6, 1.4, 0.25, '#f4f4f0') for i in range(2)]
                topo = H + 9
            # muro de placa com arame farpado na frente
            out.append(_r(x0, -2.2, W / 2 - 4, 2.2, 'url(#placa)'))
            out.append(_r(x0 + W / 2 + 4, -2.2, W / 2 - 4, 2.2, 'url(#placa)'))
        elif s['tipo'] == 'ferro_velho':
            # pátio com sucata, muro pichado e portão de chapa
            out.append(_r(x0 + W * 0.55, -4.0, W * 0.42, 4.0, '#c9c2b4'))
            out.append(_poly([(x0 + W * 0.53, -4.0), (x0 + W * 0.99, -4.0), (x0 + W * 0.99, -4.6), (x0 + W * 0.53, -4.9)], FIBRO))
            for _ in range(9):
                xx = x0 + rng.uniform(1, W * 0.5)
                out.append(_r(xx, -rng.uniform(1.6, 3.4), rng.uniform(1.0, 3.0), 3.4, rng.choice(['#8a5a3a', '#7d7d7d', '#a0522d', '#5f6b73'])))
            out.append(_r(x0, -2.4, W, 2.4, '#d1cbbd'))
            out += pintura_muro(x0, -1.2, W * 0.5, 'FERRO-VELHO DO BIU · COMPRA-SE SUCATA', rng)
            out.append(f'<path d="M{x0 + W * 0.6:.2f} -1.5 q0.5 -0.8 1 0 t1 0 t1 0 t1 0" stroke="#2a2a2a" stroke-width="0.12" fill="none"/>')
            out += portao_garagem(x0 + W * 0.52 - 2.5, 5.0, 2.4, 'correr', '#6b5040')
            topo = 4.9
        else:
            # oficina: prédio de 12–20 m e o resto do lote é pátio com muro e portão de chapa
            wb = min(W - 2, rng.uniform(12, 20))
            H = 5.0
            out.append(_r(x0 + 1, -H, wb, H, s['cor']))
            out.append(_poly([(x0 + 0.5, -H), (x0 + wb + 1.5, -H), (x0 + wb + 1.5, -H - 0.6), (x0 + 0.5, -H - 1.4)], FIBRO))
            vao = min(wb - 3, rng.uniform(5.5, 8.0))
            out.append(_r(x0 + 2, -4.0, vao, 4.0, '#2f2f2f'))
            out += placa(x0 + 2, -H + 0.1, wb - 2, 0.8, nome(['OFICINA', 'BORRACHARIA', 'SERRALHERIA',
                                                              'AUTO PEÇAS', 'MECÂNICA', 'RETÍFICA', 'VIDRAÇARIA'], rng), '#c0392b')
            for k in range(3):
                out.append(_c(x0 + 3 + k * 1.3, -0.6, 0.6, '#222'))
            if W - wb > 6:
                xp = x0 + wb + 1.5
                out.append(_r(xp, -2.4, W - wb - 1.5, 2.4, rng.choice(['#cfc8b8', '#bdb6a6', '#d8d2c2'])))
                out += portao_garagem(xp + 1.0, min(4.5, W - wb - 3.5), 2.4, 'correr', '#6b5040')
            topo = H + 1.4
    elif cl == 'publica':
        t = s['tipo']
        if t == 'reparticao':
            n = rng.choice([2, 3])
            H = n * 3.1
            out.append(_r(x0 + 3, -H, W - 6, H, rng.choice(['#f4f2ec', '#efe9dc', '#f1f1ef'])))
            out.append(_r(x0 + 3, -H, W - 6, 0.5, s.get('faixa', '#1f5fa0')))
            out.append(_r(x0 + 3, -0.6, W - 6, 0.6, s.get('faixa', '#1f5fa0'), ' opacity=".5"'))
            for a in range(n):
                for k in range(int((W - 8) / 2.6)):
                    out += janela(x0 + 4 + k * 2.6, -(a + 1) * 3.1 + 0.8, 1.6, 1.3, a == 0)
            out.append(_r(x0 + W / 2 - 1.6, -2.6, 3.2, 2.6, VIDRO))
            out += placa(x0 + W / 2 - 6, -H + 0.6, 12, 0.55, nome(['SECRETARIA MUNICIPAL', 'CORREIOS', 'BIBLIOTECA PÚBLICA',
                                                                'FÓRUM', 'ASSOCIAÇÃO DOS MORADORES', 'POSTO DO INSS'], rng),
                         s.get('faixa', '#1f5fa0'))
            out += mastro(x0 + 1.2, rng)
            topo = max(H, 8.6)
        elif t == 'creche':
            H = 3.2
            out.append(_r(x0 + 3, -H, W - 6, H, '#fdf3d8'))
            for k in range(int((W - 6) / 2.0)):
                out.append(_r(x0 + 3 + k * 2.0, -0.9, 2.0, 0.9, ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71'][k % 4]))
            for k in range(int((W - 8) / 3.0)):
                out += janela(x0 + 4 + k * 3.0, -2.5, 1.6, 1.1, True)
            out.append(_poly([(x0 + 2.4, -H), (x0 + W - 2.4, -H), (x0 + W - 4, -H - 1.4), (x0 + 4, -H - 1.4)], TELHA))
            out += placa(x0 + W / 2 - 5, -H + 0.1, 10, 0.55, 'CRECHE MUNICIPAL', '#d68910')
            out.append(_r(x0, -1.6, W, 1.6, 'url(#grade_verde)'))
            topo = H + 1.4
        elif t == 'ginasio':
            H = 8.0
            out.append(_r(x0 + 2, -H, W - 4, H, '#e9e4d8'))
            out.append(f'<path d="M{x0 + 1.6:.2f} {-H:.2f} Q{x0 + W / 2:.2f} {-H - 5.0:.2f} {x0 + W - 1.6:.2f} {-H:.2f} Z" fill="#9aa3a8"/>')
            for k in range(3):
                out.append(_r(x0 + 2, -H + 1.0 + k * 0.5, W - 4, 0.25, ['#2e9e5b', '#f1c40f', '#1f5fa0'][k]))
            out.append(_r(x0 + 2, -H + 2.8, W - 4, 1.2, 'url(#cobogo)'))
            out += placa(x0 + W / 2 - 7, -H + 4.4, 14, 0.7, 'GINÁSIO POLIESPORTIVO', '#1f5fa0')
            out += portao_garagem(x0 + W / 2 - 2.5, 5.0, 3.0, 'correr', '#2e7d4f')
            topo = H + 5.0
        elif t == 'escola':
            H = 2 * 3.0
            out.append(_r(x0 + 2, -H, W - 4, H, '#f4f2ec'))
            out.append(_r(x0 + 2, -3.2, W - 4, 0.45, '#1f5fa0'))
            for a in range(2):
                for k in range(int((W - 6) / 3.2)):
                    out += janela(x0 + 3 + k * 3.2, -(a + 1) * 3.0 + 0.8, 2.2, 1.3, a == 0)
            out.append(_r(x0 + 2, -H - 0.6, W - 4, 0.6, '#e5e1d6'))
            out += placa(x0 + W / 2 - 7, -H - 0.55, 14, 0.5, 'ESCOLA ESTADUAL PROF. ANTÔNIO SALES', '#1f5fa0')
            out.append(_r(x0, -2.2, W, 2.2, 'url(#grade_verde)'))
            out.append(_r(x0, -0.5, W, 0.5, '#e9e5da'))
            out += portao_garagem(x0 + W / 2 - 2, 4, 2.2, 'correr', '#2e7d4f')
            out += mastro(x0 + 1.0, rng)
            topo = 8.6
        elif t == 'posto':
            H = 3.4
            out.append(_r(x0 + 3, -H, W - 6, H, '#ffffff'))
            out.append(_r(x0 + 3, -1.1, W - 6, 0.35, '#2e9e5b'))
            for k in range(int((W - 8) / 3.0)):
                out += janela(x0 + 4 + k * 3.0, -2.6, 1.8, 1.1, True)
            out.append(_poly([(x0 + 2.4, -H), (x0 + W - 2.4, -H), (x0 + W - 4, -H - 1.3), (x0 + 4, -H - 1.3)], TELHA))
            out += placa(x0 + W / 2 - 5, -H + 0.15, 10, 0.55, 'POSTO DE SAÚDE', '#2e9e5b')
            out.append(_poly([(x0 + W / 2 - 4, 0), (x0 + W / 2 + 2, 0), (x0 + W / 2 + 2, -0.5)], '#cfc9bd'))
            topo = H + 1.3
        elif t == 'delegacia':
            n = s['andares']
            H = n * 3.1
            out.append(_r(x0 + 3, -H, W - 6, H, '#f1f1ef'))
            out.append(_r(x0 + 3, -H, W - 6, 0.6, '#1f3f7a'))
            for a in range(n):
                for k in range(int((W - 8) / 3.0)):
                    out += janela(x0 + 4 + k * 3.0, -(a + 1) * 3.1 + 0.8, 1.6, 1.2, True)
            out += placa(x0 + W / 2 - 5.5, -H + 0.05, 11, 0.5, 'DELEGACIA DE POLÍCIA', '#1f3f7a')
            out.append(_r(x0, -2.0, W, 2.0, 'url(#grade)'))
            out += mastro(x0 + 1.2, rng)
            topo = max(H, 8.6)
        elif t == 'bombeiros':
            H = 6.0
            out.append(_r(x0 + 2, -H, W - 8, H, '#f3efe7'))
            for k in range(3):
                out.append(_r(x0 + 3 + k * 4.6, -4.4, 3.8, 4.4, '#c0392b'))
                out.append(_r(x0 + 3 + k * 4.6, -4.4, 3.8, 4.4, 'url(#bascul)'))
            out.append(_r(x0 + W - 6, -14, 3.0, 14, '#e8e2d6'))
            for k in range(4):
                out += janela(x0 + W - 5.4, -13 + k * 3.0, 1.8, 1.0)
            out += placa(x0 + 3, -H + 0.3, W - 11, 0.7, 'CORPO DE BOMBEIROS', '#c0392b')
            topo = 14
        else:   # igreja
            out.append(_r(x0 + W / 2 - 7, -8.0, 14, 8.0, '#f5f1e6'))
            out.append(_poly([(x0 + W / 2 - 7.6, -8.0), (x0 + W / 2, -11.0), (x0 + W / 2 + 7.6, -8.0)], TELHA))
            out.append(_r(x0 + W / 2 - 1.8, -15.0, 3.6, 15.0, '#f5f1e6'))
            out.append(_poly([(x0 + W / 2 - 2.1, -15.0), (x0 + W / 2, -17.5), (x0 + W / 2 + 2.1, -15.0)], '#d4cdbd'))
            out.append(_r(x0 + W / 2 - 0.08, -19.0, 0.16, 1.6, '#444'))
            out.append(_r(x0 + W / 2 - 0.5, -18.6, 1.0, 0.14, '#444'))
            out.append(f'<path d="M{x0 + W / 2 - 1.2:.2f} 0 v-3.2 a1.2 1.2 0 0 1 2.4 0 v3.2" fill="{MADEIRA}"/>')
            out.append(_c(x0 + W / 2, -12.5, 0.7, '#e7c873'))
            for xx in (x0 + W / 2 - 5, x0 + W / 2 + 3.6):
                out.append(f'<path d="M{xx:.2f} -3.0 v-2.4 a0.7 0.7 0 0 1 1.4 0 v2.4 z" fill="{VIDRO}"/>')
            out.append(_r(x0, -1.0, W, 1.0, 'url(#grade)'))
            topo = 19.0
    elif cl == 'lagoa':
        t = s['tipo']
        if t == 'quiosque':
            xc = x0 + W / 2
            out.append(_poly([(xc - 4.2, -3.2), (xc, -5.4), (xc + 4.2, -3.2)], '#b07a48'))
            out.append(_poly([(xc - 4.2, -3.2), (xc + 4.2, -3.2), (xc + 4.0, -2.95), (xc - 4.0, -2.95)], '#8a5a35'))
            for xx in (xc - 3.6, xc - 1.2, xc + 1.0, xc + 3.4):
                out.append(_r(xx, -2.95, 0.2, 2.95, '#8a6a3a'))
            out.append(_r(xc - 3.2, -1.1, 6.4, 1.1, '#c9a477'))
            out += placa(xc - 2.6, -3.75, 5.2, 0.45, nome(['QUIOSQUE DA LAGOA', 'PEIXE FRITO', 'ÁGUA DE COCO', 'TAPIOCARIA'], rng), '#0f6f8f')
            for k in range(2):
                out += [_r(xc - 2.0 + k * 3.0, -0.75, 1.0, 0.06, '#fff'), _r(xc - 1.55 + k * 3.0, -0.75, 0.1, 0.75, '#fff')]
            topo = 5.4
        elif t == 'palco':
            out.append(_r(x0 + 1, -1.4, W - 2, 1.4, '#3a3a3a'))
            for xx in (x0 + 1.2, x0 + W - 1.6):
                out.append(_r(xx, -7.0, 0.4, 5.6, 'url(#trelica)'))
            out.append(_r(x0 + 1.2, -7.2, W - 2.4, 0.5, 'url(#trelica)'))
            out.append(_r(x0 + 2, -6.6, W - 4, 0.6, '#e74c3c'))
            out += placa(x0 + 2, -6.6, W - 4, 0.6, 'FESTA NA LAGOA · SÁBADO', '#c0392b')
            for xx in (x0 + 1.9, x0 + W - 3.0):
                out.append(_r(xx, -3.2, 1.1, 1.8, '#1b1b1b'))
            topo = 7.2
        else:   # casa antiga da margem sul: alpendre, platibanda e azulejo
            H = 4.2
            x, w = x0 + 0.8, W - 1.6
            out.append(_r(x, -H, w, H, s['cor']))
            out.append(_r(x, -1.4, w, 1.4, 'url(#azulejo)'))
            out.append(_r(x - 0.1, -H - 0.9, w + 0.2, 0.9, s['cor'], ' stroke="#b9a98a" stroke-width="0.06"'))
            for k in range(int(w / 2.6)):
                xx = x + 0.6 + k * 2.6
                out.append(_r(xx, -3.4, 1.2, 2.4, '#2f6b5a'))
                out.append(_r(xx + 0.59, -3.4, 0.03, 2.4, '#1f4a3e'))
            topo = H + 0.9
    elif cl == 'serra':
        t = s['tipo']
        # mata de fundo: copas de vários verdes
        for _ in range(int(W / 1.6)):
            xx = x0 + rng.uniform(0, W)
            hh = rng.uniform(7, 14)
            out.append(_r(xx - 0.15, -hh * 0.6, 0.3, hh * 0.6, '#5a4430'))
            out.append(_e(xx, -hh + 1.6, rng.uniform(1.6, 2.8), rng.uniform(1.5, 2.4),
                          rng.choice(['#2f5d2a', '#3b6e2e', '#2a5230', '#4a7d36', '#355f2c'])))
        for _ in range(int(W / 6)):
            xx = x0 + rng.uniform(0, W)
            out.append(_e(xx, -0.5, rng.uniform(0.8, 1.6), rng.uniform(0.5, 0.9), rng.choice(['#8d8a83', '#7a776f', '#a09d95'])))
        topo = 14.0
        if t == 'barraca_serra':
            xc = x0 + W / 2
            out.append(_r(xc - 3, -2.6, 6, 2.6, '#c9a477'))
            out.append(_poly([(xc - 3.6, -2.6), (xc + 3.6, -2.6), (xc + 3.0, -3.6), (xc - 3.0, -3.6)], FIBRO))
            out += placa(xc - 2.6, -2.45, 5.2, 0.5, 'LANCHE DO MIRANTE', '#7a3b1f')
            out.append(_r(xc - 2.4, -1.9, 4.8, 1.0, '#8a6a3a'))
        elif t == 'vigia':
            xc = x0 + W / 2
            out.append(_r(xc - 2.6, -3.0, 5.2, 3.0, '#ece6d8'))
            out.append(_poly([(xc - 3.2, -3.0), (xc, -4.6), (xc + 3.2, -3.0)], TELHA))
            out += porta(xc - 0.45, 0.9, 2.1, '#6b4a2b')
            out += [_r(xc - 2.0, -2.2, 0.9, 0.9, '#3f7a6a'), _r(xc + 1.1, -2.2, 0.9, 0.9, '#3f7a6a')]
    s['_topo'] = topo
    return out


def mastro(x, rng):
    return [_r(x - 0.05, -8.4, 0.1, 8.4, '#bbb'), _r(x + 0.05, -8.3, 1.8, 1.2, '#1d8f4e'),
            _poly([(x + 0.25, -7.7), (x + 0.95, -8.15), (x + 1.65, -7.7), (x + 0.95, -7.25)], '#f2cf2e'),
            _c(x + 0.95, -7.7, 0.26, '#1f3f9a')]


DEFS = '''<defs>
<linearGradient id="suj" x1="0" y1="1" x2="0" y2="0">
<stop offset="0" stop-color="#3a3326" stop-opacity=".28"/><stop offset=".35" stop-color="#3a3326" stop-opacity=".06"/>
<stop offset="1" stop-color="#3a3326" stop-opacity="0"/></linearGradient>
<pattern id="pastilha" width="0.3" height="0.3" patternUnits="userSpaceOnUse">
<rect width="0.3" height="0.3" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="0.03"/></pattern>
<pattern id="tij" width="0.48" height="0.4" patternUnits="userSpaceOnUse">
<rect width="0.48" height="0.4" fill="#c2643d"/>
<path d="M0 0H0.48M0 0.2H0.48M0.01 0V0.2M0.25 0V0.2M0.13 0.2V0.4M0.37 0.2V0.4" stroke="#9e4c2c" stroke-width="0.025"/></pattern>
<pattern id="grade" width="0.15" height="1" patternUnits="userSpaceOnUse"><rect width="0.03" height="1" fill="#5c6066"/></pattern>
<pattern id="grade_verde" width="0.15" height="1" patternUnits="userSpaceOnUse"><rect width="0.035" height="1" fill="#2e7d4f"/></pattern>
<pattern id="gradej" width="0.14" height="1" patternUnits="userSpaceOnUse"><rect width="0.035" height="1" fill="#5c6066"/></pattern>
<pattern id="enrolar" width="1" height="0.12" patternUnits="userSpaceOnUse"><rect width="1" height="0.12" fill="#8e9399"/>
<rect width="1" height="0.025" fill="#70757b"/></pattern>
<pattern id="correr" width="0.12" height="1" patternUnits="userSpaceOnUse"><rect width="0.03" height="1" fill="#000" fill-opacity=".3"/></pattern>
<pattern id="bascul" width="1" height="0.3" patternUnits="userSpaceOnUse"><rect width="1" height="0.04" fill="#000" fill-opacity=".3"/></pattern>
<pattern id="cobogo" width="0.4" height="0.4" patternUnits="userSpaceOnUse"><rect width="0.4" height="0.4" fill="#ebe4d4"/>
<circle cx="0.2" cy="0.2" r="0.13" fill="#55524b"/><rect x="0.17" y="0" width="0.06" height="0.4" fill="#ebe4d4"/>
<rect x="0" y="0.17" width="0.4" height="0.06" fill="#ebe4d4"/></pattern>
<pattern id="azulejo" width="0.3" height="0.3" patternUnits="userSpaceOnUse"><rect width="0.3" height="0.3" fill="#e4edf3"/>
<path d="M0 0H0.3V0.3" stroke="#9db8cf" stroke-width="0.02" fill="none"/><circle cx="0.15" cy="0.15" r="0.06" fill="#6f95b8"/></pattern>
<pattern id="pedra" width="0.9" height="0.5" patternUnits="userSpaceOnUse"><rect width="0.9" height="0.5" fill="#b9ab93"/>
<path d="M0 0.25H0.9M0.3 0V0.25M0.7 0.25V0.5" stroke="#968a74" stroke-width="0.04"/></pattern>
<pattern id="paralelo" width="0.6" height="0.32" patternUnits="userSpaceOnUse"><rect width="0.6" height="0.32" fill="#8f8a80"/>
<rect x="0.02" y="0.02" width="0.26" height="0.13" rx="0.04" fill="#a29c91"/><rect x="0.32" y="0.02" width="0.26" height="0.13" rx="0.04" fill="#9a958a"/>
<rect x="0.17" y="0.18" width="0.26" height="0.12" rx="0.04" fill="#a7a196"/></pattern>
<pattern id="ladrilho" width="0.4" height="0.4" patternUnits="userSpaceOnUse"><rect width="0.4" height="0.4" fill="#c9c3b6"/>
<path d="M0 0H0.4M0 0V0.4" stroke="#aaa496" stroke-width="0.03"/><rect x="0.13" y="0.13" width="0.14" height="0.14" fill="#b8b1a2"/></pattern>
<pattern id="ondas" width="2.4" height="1.1" patternUnits="userSpaceOnUse"><rect width="2.4" height="1.1" fill="#f2efe8"/>
<path d="M0 0.55 Q0.6 0.15 1.2 0.55 T2.4 0.55 V1.1 H0 Z" fill="#2b2b2b"/></pattern>
<pattern id="bloq" width="0.5" height="0.25" patternUnits="userSpaceOnUse"><rect width="0.5" height="0.25" fill="#c4b49a"/>
<path d="M0 0H0.5M0.25 0V0.25" stroke="#a8977c" stroke-width="0.03"/></pattern>
<pattern id="placa" width="2" height="0.5" patternUnits="userSpaceOnUse"><rect width="2" height="0.5" fill="#cfcac0"/>
<path d="M0 0H2M0.04 0V0.5" stroke="#aaa59a" stroke-width="0.05"/></pattern>
<pattern id="trelica" width="0.4" height="0.4" patternUnits="userSpaceOnUse"><rect width="0.4" height="0.4" fill="none"/>
<path d="M0 0L0.4 0.4M0.4 0L0 0.4M0 0H0.4" stroke="#999" stroke-width="0.04"/></pattern>
</defs>'''


def rua_svg(regiao, largura=90.0, seed=1, ceu=True, sequencia=None):
    """Uma frente de rua com os prédios gerados pelas regras da região e o kit de rua da região."""
    rng = random.Random(seed)
    _USADOS.clear()
    usados = set()
    k = RUA[regiao]
    x = 0.0
    elems = []
    lotes = []
    viz = None
    lo, hi = LOTE_FRENTE[regiao]
    topo = 6.0
    while x < largura - lo * 0.6:
        w = min(rng.uniform(lo, hi), largura - x)
        if w < lo * 0.6:
            break
        forcar = None
        if sequencia and len(lotes) < len(sequencia):
            forcar = {'tipo': sequencia[len(lotes)], 'telhado': sequencia[len(lotes)], 'terreo': sequencia[len(lotes)]}
        s = gerar(regiao, round(w, 1), rng, viz, esquina=(x == 0), excluir=usados, forcar=forcar)
        if s.get('tipo') in UNICOS:
            usados.add(s['tipo'])
        elems += predio_svg(s, x, rng)
        topo = max(topo, s['_topo'])
        lotes.append((x, w))
        viz = s
        x += w
    # chão (calçada e pista) por cima dos pés dos prédios
    base, y_pista = chao(regiao, largura, lotes, rng)
    frente = []
    b = 0.85 if k['calcada'] not in ('nenhuma', 'mato', 'mureta') else 0.3
    # árvores da calçada
    if k['arvores']:
        xx = rng.uniform(2, 8)
        nomes = [n for n, _ in k['arvores']]
        pesos = {n: p for n, p in k['arvores']}
        while xx < largura - 2:
            e, h = especie(sorteio(rng, pesos), xx, b, rng)
            frente += e
            topo = max(topo, h - b)
            xx += rng.uniform(*k['arv_cada'])
    # postes e fiação
    tipo_p = k['poste']
    passo = {'madeira': 45, 'ornamental': 22, 'refletor': 40}.get(tipo_p, 34)
    pts = []
    xx = rng.uniform(3, 8)
    while xx < largura:
        e, presos, h = poste(xx, tipo_p, b, rng)
        frente += e
        pts.append((xx, presos))
        topo = max(topo, h)
        xx += passo + rng.uniform(-4, 4)
    frente += fiacao(pts, k['fios'], rng, k['objetos'])
    # objetos de rua
    obj = [o for o in k['objetos'] if o not in ('pipa', 'tenis', 'varal')]
    for i, o in enumerate(obj):
        xo = largura * (i + 0.6) / (len(obj) + 0.4) + rng.uniform(-3, 3)
        e, h = objeto(o, xo, b, rng)
        frente += e
        topo = max(topo, h)
    # carros parados na pista
    if k['carros']:
        n = max(1, int(largura / 30))
        for i in range(n):
            xo = largura * (i + 0.3) / n + rng.uniform(-4, 4)
            e, _ = carro(rng.choice(k['carros']), xo, 3.0, rng)
            frente += e
    H = max(9.0, topo + 1)
    vb = f'-1 {-H:.1f} {largura + 2:.1f} {H + 3.7:.1f}'
    fundo = f'<rect x="-1" y="{-H - 1:.1f}" width="{largura + 2:.1f}" height="{H + 1:.1f}" fill="#bcd9ee"/>' if ceu else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img">{DEFS}{fundo}'
            + ''.join(elems) + ''.join(base) + ''.join(frente) + '</svg>')
