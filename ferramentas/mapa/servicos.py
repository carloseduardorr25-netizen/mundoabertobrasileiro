"""Etapa 5: cruzamentos (rotatórias e semáforos), comércio e serviços, ônibus e o começo do jogo.

A regra de cada serviço é: quem usa (população perto), de quanto em quanto tempo usa
(todo dia / toda semana / às vezes), como chega (a pé, de ônibus, de carro) e que cara tem o lugar.
"""
import math
import random
from collections import defaultdict, Counter

import networkx as nx
from shapely.geometry import Point, LineString
from shapely.ops import unary_union, nearest_points, substring
from shapely.strtree import STRtree

import base
import lagoa
import rede
from base import P

ARTERIAIS = {'anel', 'beiramar', 'av_comercial', 'av_bairro', 'via_industrial', 'av_lagoa'}
CARRO = ARTERIAIS | {'rua_centro', 'rua_arborizada', 'rua_calcamento', 'rua_residencial', 'rua_conjunto',
                     'estrada_terra', 'rua_popular', 'estrada_serra', 'ladeira'}

# ------------------------------------------------------------------ catálogo
# tipo: (nome no mapa, grupo, frequência de uso, raio de atendimento a pé em m)
CATALOGO = {
    'bodega': ('Mercadinho / bodega', 'comercio', 'diario', 300),
    'supermercado': ('Supermercado', 'comercio', 'semanal', 1200),
    'padaria': ('Padaria', 'comercio', 'diario', 450),
    'acougue': ('Açougue', 'comercio', 'semanal', 700),
    'bar': ('Lanchonete / bar', 'comercio', 'diario', 400),
    'restaurante': ('Restaurante', 'comercio', 'as_vezes', 1500),
    'pizzaria': ('Pizzaria', 'comercio', 'as_vezes', 1500),
    'sorveteria': ('Sorveteria', 'comercio', 'as_vezes', 1500),
    'farmacia': ('Farmácia', 'comercio', 'semanal', 700),
    'material': ('Material de construção', 'comercio', 'as_vezes', 2000),
    'roupas': ('Loja de roupas', 'comercio', 'as_vezes', 3000),
    'calcados': ('Loja de calçados', 'comercio', 'as_vezes', 3000),
    'papelaria': ('Papelaria / livraria', 'comercio', 'as_vezes', 2000),
    'lanhouse': ('Lan house', 'comercio', 'semanal', 900),
    'eletronicos': ('Eletrônicos / assistência', 'comercio', 'as_vezes', 3000),
    'borracharia': ('Borracharia', 'veiculo', 'as_vezes', 2000),
    'oficina': ('Oficina mecânica', 'veiculo', 'as_vezes', 2000),
    'posto': ('Posto de combustível', 'veiculo', 'semanal', 2500),
    'deposito': ('Depósito de bebidas e gás', 'comercio', 'semanal', 1500),
    'shows': ('Casa de shows / barzinho', 'lazer', 'as_vezes', 4000),
    'hotel': ('Hotel / pousada', 'comercio', 'as_vezes', 5000),
    'variedades': ('Loja de variedades (1,99)', 'comercio', 'as_vezes', 3000),
    'shopping': ('Shopping', 'comercio', 'as_vezes', 5000),
    'salao': ('Salão de beleza / barbearia', 'comercio', 'semanal', 600),
    'fliperama': ('Fliperama', 'lazer', 'semanal', 1500),
    'locadora': ('Locadora de vídeo', 'lazer', 'semanal', 1200),
    'loterica': ('Lotérica', 'comercio', 'semanal', 1500),
    'escola': ('Escola', 'publico', 'diario', 800),
    'igreja': ('Igreja católica', 'publico', 'semanal', 1500),
    'evangelica': ('Igreja evangélica', 'publico', 'semanal', 800),
    'ubs': ('Posto de saúde (UBS)', 'publico', 'as_vezes', 1200),
    'hospital': ('Hospital / UPA', 'publico', 'as_vezes', 5000),
    'praca': ('Praça', 'publico', 'diario', 600),
    'campo': ('Campo de futebol', 'lazer', 'semanal', 1500),
    'quadra': ('Quadra poliesportiva', 'lazer', 'semanal', 1200),
    'feira': ('Feira livre', 'comercio', 'semanal', 3000),
    'delegacia': ('Delegacia', 'publico', 'as_vezes', 5000),
    'bombeiros': ('Posto de bombeiros', 'publico', 'as_vezes', 5000),
    'terminal': ('Terminal de ônibus', 'publico', 'diario', 5000),
    'cemiterio': ('Cemitério', 'publico', 'as_vezes', 5000),
    'fabrica': ('Fábrica / galpão', 'trabalho', 'diario', 5000),
    'mirante': ('Mirante', 'lazer', 'as_vezes', 5000),
    'cachoeira': ('Cachoeira', 'lazer', 'as_vezes', 5000),
    'barraca': ('Barraca de praia', 'lazer', 'as_vezes', 5000),
    'pier': ('Píer', 'lazer', 'as_vezes', 5000),
    'pedalinho': ('Pedalinho da lagoa', 'lazer', 'as_vezes', 5000),
    'casa_farinha': ('Casa de farinha', 'trabalho', 'as_vezes', 5000),
    'caixa_dagua': ("Caixa d'água", 'marco', 'as_vezes', 5000),
    'cruzeiro': ('Cruzeiro do morro', 'marco', 'as_vezes', 5000),
}

# ------------------------------------------------------------------ o pedaço do jogo atual
# Em x = 800 a Av. Sete de Setembro corre reta de leste a oeste em z = 853,4: é a avenida do
# protótipo. A Rua do Calçamento desce dali para o sul até a Av. Quinze.
ORIGEM_JOGO = (800.0, 853.4)
LOJAS_JOGO = [   # (tipo, nome, largura em m) — mesma ordem do protótipo, de oeste para leste
    ('fliperama', 'Fliperama Galáxia', 10), ('bar', 'Bar do Tonhão', 9), ('padaria', 'Padaria Pão Quente', 12),
    ('lanhouse', 'Lan House Conecta', 9), ('salao', 'Salão da Neide', 8), ('farmacia', 'Farmácia Popular', 10),
    ('restaurante', 'Restaurante Sabor Caseiro', 12), ('locadora', 'Locadora Cine Vídeo', 10),
    ('bodega', 'Bodega do Seu Zé', 12),
]


class Servicos:
    def __init__(self, c, qs, ls, miolos, seed=2004):
        self.c, self.qs, self.ls, self.miolos = c, qs, ls, miolos
        self.rng = random.Random(seed)
        self.todas = c['vias'] + c['locais']
        self.pois = []
        self.usados = set()
        for i, l in enumerate(ls):
            l['i'] = i
            l['uso'] = None
        self.arv_lotes = STRtree([l['geom'] for l in ls])
        ruas = [v for v in self.todas if v.tipo != 'trilha']
        self.ruas = ruas
        self.arv_ruas = STRtree([v.geom.buffer(v.w / 2 + 0.8) for v in ruas])
        for l in ls:
            idx = self.arv_ruas.query(l['geom'])
            nomes = {ruas[i].nome for i in idx if ruas[i].geom.buffer(ruas[i].w / 2 + 0.8).intersects(l['geom'])}
            l['esquina'] = len(nomes) >= 2
            l['avenida'] = l['tipo_via'] in ARTERIAIS

    # ------------------------------------------------------------ cruzamentos
    def cruzamentos(self):
        coords, ar = rede.grafo(self.todas)
        ar = rede.limpar_tocos(coords, ar)
        self.coords, self.arestas = coords, ar
        inc = defaultdict(set)
        tipos = defaultdict(set)
        for a, b, g, v in ar:
            for n in (a, b):
                inc[n].add(v.nome)
                tipos[n].add(v.tipo)
        nos_art = [n for n in inc if len(inc[n]) >= 2 and len(tipos[n] & ARTERIAIS) >= 1]
        # agrupa nós a menos de 25 m (um cruzamento de avenidas tem vários nós)
        grupos = []
        for n in nos_art:
            p = coords[n]
            for gr in grupos:
                if math.dist(gr['c'], p) < 25 and (tipos[n] & ARTERIAIS):
                    gr['nos'].append(n)
                    gr['nomes'] |= inc[n]
                    gr['tipos'] |= tipos[n]
                    k = len(gr['nos'])
                    gr['c'] = ((gr['c'][0] * (k - 1) + p[0]) / k, (gr['c'][1] * (k - 1) + p[1]) / k)
                    break
            else:
                grupos.append(dict(c=p, nos=[n], nomes=set(inc[n]), tipos=set(tipos[n])))
        rot_px = [(440, 362), (438, 548), (940, 263), (995, 470), (1000, 600), (940, 808), (56, 400),
                  (1330, 432), (520, 852), (1412, 600), (480, 612), (300, 245), (46, 455)]
        out = []
        for gr in grupos:
            n_art = len({nm for nm in gr['nomes']} & {v.nome for v in self.todas if v.tipo in ARTERIAIS})
            gr['n_art'] = n_art
        art = [g for g in grupos if g['n_art'] >= 2]
        usados = set()
        for k, px in enumerate(rot_px):
            p = P(*px)
            g = min(art, key=lambda g: math.dist(g['c'], p))
            if math.dist(g['c'], p) < 70 and id(g) not in usados:
                usados.add(id(g))
                out.append(dict(tipo='rotatoria', x=g['c'][0], z=g['c'][1], raio=14 if 'anel' in g['tipos'] else 11,
                                vias=sorted(g['nomes'])))
        for g in art:
            if id(g) in usados:
                continue
            x, z = g['c']
            no_centro = 1000 < x < 2000 and 500 < z < 1300
            out.append(dict(tipo='semaforo' if no_centro else 'preferencial', x=x, z=z, vias=sorted(g['nomes'])))
        # semáforos nas esquinas das avenidas comerciais com as ruas do Centro
        for g in grupos:
            if g['n_art'] == 1 and ('rua_centro' in g['tipos'] or 'calcadao' in g['tipos']) \
                    and 'av_comercial' in g['tipos']:
                out.append(dict(tipo='semaforo', x=g['c'][0], z=g['c'][1], vias=sorted(g['nomes'])))
        # e o do protótipo: Av. Sete x Rua do Calçamento
        x0, z0 = ORIGEM_JOGO
        g = min(grupos, key=lambda g: math.dist(g['c'], (x0, z0)))
        out.append(dict(tipo='semaforo', x=g['c'][0], z=g['c'][1], vias=sorted(g['nomes'])))
        self.juncoes = out
        return out

    # ------------------------------------------------------------ colocar um serviço
    def lotes_perto(self, x, z, raio):
        return [self.ls[i] for i in self.arv_lotes.query(Point(x, z).buffer(raio))]

    def pontuar(self, l, tipo, ancora, pref, regioes):
        if l['i'] in self.usados or l['fundo']:
            return -1e9
        if regioes and l['regiao'] not in regioes:
            return -1e9
        s = 0.0
        p = l['geom'].representative_point()
        if ancora is not None:
            s -= math.dist((p.x, p.y), ancora) / 60
        if pref == 'avenida':
            s += 6 if l['avenida'] else -4
        if pref == 'esquina':
            s += 5 if l['esquina'] else 0
            s += 1.5 if l['avenida'] else 0
        if pref == 'local':
            s += 2 if not l['avenida'] else -1
        # espaçamento: não colar dois iguais
        raio = CATALOGO[tipo][3]
        for o in self.pois:
            if o['tipo'] == tipo:
                d = math.dist((p.x, p.y), (o['x'], o['z']))
                if d < raio * 0.6:
                    s -= (raio * 0.6 - d) / 25
        return s

    def juntar(self, l0, area_min, max_lotes=8):
        """Junta lotes vizinhos de frente para a mesma rua até ter a área pedida. Só entra lote que divide um lado
        com o grupo (uns 5 m ou mais), para o serviço não sair em dois pedaços ligados por uma quina."""
        grupo = [l0]
        g = l0['geom']
        while g.area < area_min and len(grupo) < max_lotes:
            ids = {x['i'] for x in grupo}
            viz = [l for l in self.lotes_perto(*g.centroid.coords[0], 120)
                   if l['i'] not in self.usados and l['i'] not in ids and l['quadra'] == l0['quadra']
                   and not l['fundo'] and l['geom'].buffer(0.3).intersection(g).area > 1.5]   # lado comum, não só a quina
            if not viz:
                break
            viz.sort(key=lambda l: (l['via'] != l0['via'], l['geom'].distance(l0['geom'])))
            grupo.append(viz[0])
            g = unary_union([x['geom'] for x in grupo])
        return grupo, g

    def por(self, tipo, nome, regioes=None, ancora=None, pref='esquina', area=0, lote=None, extra=None):
        if lote is None:
            cands = self.ls if ancora is None else self.lotes_perto(*ancora, 450)
            if regioes:
                cands = [l for l in cands if l['regiao'] in regioes] or [l for l in self.ls if l['regiao'] in regioes]
            melhor = max(cands, key=lambda l: self.pontuar(l, tipo, ancora, pref, regioes))
        else:
            melhor = lote
        grupo, g = self.juntar(melhor, area) if area else ([melhor], melhor['geom'])
        for l in grupo:
            self.usados.add(l['i'])
            l['uso'] = tipo
        p = g.representative_point()
        poi = dict(tipo=tipo, nome=nome, x=round(p.x, 1), z=round(p.y, 1), regiao=melhor['regiao'],
                   via=melhor['nome_via'], lotes=[l['i'] for l in grupo], area=round(g.area),
                   frente=melhor['frente'], dir_rua=melhor['dir_rua'])
        if extra:
            poi.update(extra)
        self.pois.append(poi)
        return poi

    def por_quadra(self, tipo, nome, ancora, regioes, extra=None):
        """Serviço que ocupa um quarteirão inteiro (terminal, shopping, escola grande, praça...)."""
        cands = [(qi, q) for qi, q in enumerate(self.qs) if q['regiao'] in regioes
                 and not any(l['i'] in self.usados for l in self.ls if l['quadra'] == qi)]
        qi, q = min(cands, key=lambda t: t[1]['geom'].centroid.distance(Point(ancora)))
        lotes = [l for l in self.ls if l['quadra'] == qi]
        for l in lotes:
            self.usados.add(l['i'])
            l['uso'] = tipo
        p = q['geom'].representative_point()
        poi = dict(tipo=tipo, nome=nome, x=round(p.x, 1), z=round(p.y, 1), regiao=q['regiao'],
                   via=lotes[0]['nome_via'] if lotes else '', lotes=[l['i'] for l in lotes], quadra=qi,
                   area=round(q['geom'].area))
        if extra:
            poi.update(extra)
        self.pois.append(poi)
        q['uso'] = tipo
        return poi

    def marco(self, tipo, nome, x, z, extra=None):
        poi = dict(tipo=tipo, nome=nome, x=round(x, 1), z=round(z, 1), regiao='', via='', lotes=[], area=0)
        if extra:
            poi.update(extra)
        self.pois.append(poi)
        return poi

    # ------------------------------------------------------------ o começo do jogo (Vila Nova)
    def nucleo_inicial(self):
        """O protótipo entra inteiro aqui: x_jogo = X - 800, z_jogo = Z - 853,4."""
        x0, z0 = ORIGEM_JOGO
        # fileira de lojas do protótipo: calçada norte da Av. Sete, de x = -50 a +42 (frente em z = -9)
        faixa = LineString([(x0 - 50, z0 - 14), (x0 + 42, z0 - 14)]).buffer(6, cap_style='flat')
        for l in self.lotes_perto(x0, z0 - 14, 70):
            if l['geom'].intersects(faixa) and l['geom'].representative_point().y < z0:
                self.usados.add(l['i'])
                l['uso'] = 'loja_prototipo'
        x = x0 - 50
        for tipo, nome, w in LOJAS_JOGO:
            self.marco(tipo, nome, x + w / 2, z0 - 14, extra=dict(prototipo=True, largura=w, regiao='vilanova',
                                                             via='Av. Sete de Setembro'))
            x += w
        # campinho de areia: aberto para a Travessa do Campinho (nucleo.py faz o recorte dele)
        campo = next(l for l in self.ls if l.get('campo'))
        campo['uso'] = 'campo'
        self.usados.add(campo['i'])
        p = campo['geom'].representative_point()
        self.pois.append(dict(tipo='campo', nome='Campinho da Vila', x=round(p.x, 1), z=round(p.y, 1), regiao='vilanova',
                              via='Travessa do Campinho', lotes=[campo['i']], area=round(campo['geom'].area),
                              piso='areia', prototipo=True))
        # os quarteirões em volta da casa são de moradia: nenhum serviço da cidade cai neles
        from shapely.geometry import box
        for l in self.lotes_perto(x0 - 20, z0 + 50, 130):
            p = l['geom'].representative_point()
            if box(x0 - 122, z0 + 8, x0 + 35, z0 + 100).contains(p):
                self.usados.add(l['i'])
            # Rua do Calçamento: calçada alta de um lado (0,45 m) e comum do outro
            if l['via'] and l['nome_via'] == 'Rua do Calçamento' and l['frente'][1] < z0 + 94:
                l['degrau'] = 0.45 if l['frente'][0] < x0 else 0.17
        # casa do jogador: esquina da Av. Sete com a Rua do Calçamento, lado oeste (x de -16,5 a -6,5; z de 9 a 23)
        self.marco('casa_jogador', 'Casa do protagonista', x0 - 11.5, z0 + 20,
                   extra=dict(prototipo=True, regiao='vilanova', via='Rua do Calçamento'))
        self.inicio = dict(x=round(x0 - 11.5, 1), z=round(z0 + 20, 1))

    # ------------------------------------------------------------ o resto da cidade
    def distribuir(self):
        por = self.por
        # Centro: o coração do comércio
        self.por_quadra('terminal', 'Terminal do Centro', (1320, 965), {'centro'})
        self.por_quadra('praca', 'Praça da Matriz', (1430, 830), {'centro'})
        por('igreja', 'Igreja Matriz de São José', {'centro'}, (1530, 830), 'esquina', area=900)
        self.por_quadra('shopping', 'Shopping Bairro Real', (1920, 960), {'centro'})
        por('supermercado', 'Supermercado Bom Preço', {'centro'}, (1700, 800), 'avenida', area=2200)
        por('hotel', 'Hotel Central', {'centro'}, (1390, 800), 'esquina', area=700)
        for i, (t, n) in enumerate([('roupas', 'Magazine Modas'), ('roupas', 'Bazar da Moda'),
                                    ('calcados', 'Calçados Passo Certo'), ('variedades', 'Tudo por 1,99'),
                                    ('papelaria', 'Papelaria e Livraria Saber'), ('eletronicos', 'Eletrônica Sintonia'),
                                    ('farmacia', 'Farmácia do Centro'), ('loterica', 'Lotérica Sorte Grande'),
                                    ('sorveteria', 'Sorveteria Gelato'), ('restaurante', 'Restaurante Panela de Barro'),
                                    ('salao', 'Salão Estilo'), ('lanhouse', 'Lan House Centro Net'),
                                    ('calcados', 'Sapataria Central'), ('variedades', 'Bazar Variedades'),
                                    ('eletronicos', 'Assistência Técnica Ligado')]):
            por(t, n, {'centro'}, (1480 + (i % 5) * 95, 880 + (i // 5) * 25 - 25), 'esquina', area=180)
        feira = [v for v in self.todas if v.nome == 'Rua da Feira']
        if feira:
            p = feira[0].geom.interpolate(0.5, normalized=True)
            self.marco('feira', 'Feira livre (sábado)', p.x, p.y, extra=dict(via='Rua da Feira'))
        # Área Pública
        por('hospital', 'Hospital e UPA Bairro Real', {'publica'}, (1300, 1080), 'avenida', area=9000)
        por('delegacia', 'Delegacia de Polícia', {'publica'}, (1450, 1060), 'avenida', area=2500)
        por('bombeiros', 'Posto de Bombeiros', {'publica'}, (1650, 1225), 'avenida', area=2500)
        por('escola', 'Escola Estadual Liceu do Bairro', {'publica'}, (1750, 1090), 'local', area=9000)
        por('ubs', 'Posto de Saúde Central', {'publica'}, (1880, 1180), 'esquina', area=1500)
        por('quadra', 'Ginásio Poliesportivo', {'publica'}, (2075, 1100), 'local', area=5000)
        # Vila Nova (além do pedaço do protótipo)
        por('escola', 'Escola Municipal Vila Nova', {'vilanova'}, (560, 760), 'local', area=3500)
        por('ubs', 'Posto de Saúde da Vila Nova', {'vilanova'}, (930, 760), 'esquina', area=900)
        por('igreja', 'Capela de Santa Luzia', {'vilanova'}, (650, 720), 'esquina', area=500)
        por('evangelica', 'Igreja Evangélica Monte Sião', {'vilanova'}, (480, 820), 'local', area=200)
        por('evangelica', 'Templo da Fé Viva', {'vilanova'}, (900, 930), 'local', area=160)
        por('acougue', 'Açougue Boi Gordo', {'vilanova'}, (690, 860), 'avenida', area=120)
        por('material', 'Material de Construção Constrular', {'vilanova', 'distrito'}, (500, 870), 'avenida',
            area=900)
        por('borracharia', 'Borracharia do Neném', {'vilanova'}, (420, 872), 'avenida', area=150)
        por('loterica', 'Lotérica da Vila', {'vilanova'}, (980, 840), 'avenida', area=120)
        por('posto', 'Posto Oeste', {'vilanova', 'distrito'}, (375, 900), 'avenida', area=1600)
        self.por_quadra('praca', 'Praça da Vila Nova', (720, 700), {'vilanova'})
        # Vila do Morro
        por('escola', 'Escola Municipal do Morro', {'morro'}, (1250, 560), 'avenida', area=2500)
        por('igreja', 'Igreja do Cruzeiro', {'morro'}, (1380, 300), 'local', area=400)
        por('evangelica', 'Igreja Evangélica Pentecostal do Morro', {'morro'}, (1000, 450), 'local', area=150)
        por('evangelica', 'Congregação Nova Aliança', {'morro'}, (1250, 380), 'local', area=150)
        por('ubs', 'Posto de Saúde do Morro', {'morro'}, (1150, 570), 'avenida', area=700)
        # Conjunto Esperança
        self.por_quadra('praca', 'Praça do Conjunto', (2430, 1090), {'esperanca'},
                        extra=dict(tem=['quadra', 'parquinho']))
        por('escola', 'Escola Municipal Esperança', {'esperanca'}, (2300, 1180), 'local', area=3000)
        por('evangelica', 'Igreja Evangélica do Conjunto', {'esperanca'}, (2550, 1150), 'local', area=180)
        por('supermercado', 'Supermercado Esperança', {'esperanca'}, (2300, 1010), 'avenida', area=1500)
        por('lanhouse', 'Lan House Esperança', {'esperanca'}, (2400, 1060), 'esquina', area=90)
        por('acougue', 'Açougue do Conjunto', {'esperanca'}, (2250, 1100), 'esquina', area=90)
        por('posto', 'Posto Leste', {'esperanca', 'jardim'}, (2200, 1005), 'avenida', area=1500)
        # bairros médios e ricos
        por('escola', 'Colégio Particular Saber', {'residencial'}, (1500, 650), 'local', area=3000)
        por('pizzaria', 'Pizzaria Bella Napoli', {'residencial'}, (1700, 760), 'avenida', area=280)
        por('locadora', 'Locadora Vídeo Mania', {'residencial'}, (1250, 700), 'esquina', area=200)
        por('farmacia', 'Farmácia Residencial', {'residencial'}, (1600, 640), 'esquina', area=200)
        por('evangelica', 'Igreja Batista do Bairro', {'palmeiras'}, (520, 1290), 'local', area=500)
        por('escola', 'Escola Municipal das Palmeiras', {'palmeiras'}, (800, 1250), 'local', area=3000)
        por('pizzaria', 'Pizzaria Forno a Lenha', {'palmeiras'}, (950, 1160), 'avenida', area=250)
        por('quadra', 'Quadra das Palmeiras', {'palmeiras'}, (700, 1300), 'local', area=900)
        por('farmacia', 'Farmácia das Palmeiras', {'palmeiras'}, (600, 1165), 'avenida', area=200)
        por('restaurante', 'Restaurante Mar e Terra', {'jardim'}, (2400, 820), 'avenida', area=600)
        por('shows', 'Casa de Shows Forró do Sol', {'jardim', 'praia'}, (2480, 930), 'avenida', area=1800)
        # orla
        for i, z in enumerate([360, 480, 600, 720, 840]):
            por('hotel' if i in (1, 3) else ('sorveteria' if i == 2 else 'bar'),
                ['Barraca do Chico', 'Pousada Brisa do Mar', 'Sorveteria Coco Gelado', 'Pousada Sol Nascente',
                 'Barraca Pé na Areia'][i], {'praia'}, (2420, z), 'avenida', area=220)
        # distrito e zona industrial (empregos)
        for i, (t, n, a) in enumerate([('oficina', 'Oficina Mecânica Motor Forte', (450, 1080)),
                                        ('oficina', 'Retífica e Oficina São Jorge', (850, 1150)),
                                        ('deposito', 'Depósito de Gás e Bebidas Frevo', (650, 1000)),
                                        ('borracharia', 'Borracharia 24 Horas', (360, 1060)),
                                        ('material', 'Madeireira e Material Pau-Brasil', (950, 1000))]):
            por(t, n, {'distrito'}, a, 'avenida', area=1500)
        for i, (n, a) in enumerate([('Fábrica de Redes Tear do Sertão', (2000, 1350)),
                                    ('Fábrica de Castanha Caju Dourado', (2250, 1350)),
                                    ('Fábrica de Calçados Passo Firme', (2500, 1400)),
                                    ('Transportadora Rota Nordeste', (2050, 1600)),
                                    ('Galpão de Reciclagem Recicla Já', (2350, 1600)),
                                    ('Distribuidora de Bebidas Gelada', (2600, 1580))]):
            por('fabrica', n, {'industrial'}, a, 'local', area=9000)
        por('oficina', 'Oficina de Caminhões Pesadão', {'industrial'}, (2650, 1280), 'avenida', area=2500)
        por('borracharia', 'Borracharia do Caminhoneiro', {'industrial'}, (1950, 1250), 'avenida', area=600)
        por('posto', 'Posto da Lagoa', {'industrial', 'publica'}, (1960, 1240), 'avenida', area=1500)
        por('deposito', 'Depósito Atacadão do Povo', {'industrial'}, (2650, 1700), 'avenida', area=4000)
        # zona rural
        por('cemiterio', 'Cemitério da Saudade', {'rural'}, (1050, 1450), 'avenida', area=16000)
        por('casa_farinha', 'Casa de Farinha do Seu Raimundo', {'rural'}, (600, 1550), 'local', area=3000)
        self.marco('caixa_dagua', "Caixa d'água", *P(70, 770))
        por('campo', 'Campo de Várzea do Sítio', {'rural'}, (800, 1600), 'local', area=6000)
        # natureza e marcos
        self.marco('mirante', 'Mirante da Serra', *base.SERRA_TOPO)
        for k, (x, z) in base.CACHOEIRAS.items():
            self.marco('cachoeira', 'Cachoeira do Riacho' if k == 'cachoeira_oeste' else 'Cachoeira do Sangradouro',
                       x, z)
        self.marco('pedalinho', 'Cais da Lagoa', 1549.3, 1331)      # daqui saem os barcos
        self.marco('pier', 'Píer da Praia do Sol', 2640, 760)
        topo_morro = P(470, 110)
        self.marco('cruzeiro', 'Cruzeiro do Morro', *topo_morro)
        # comércio de todo dia nos bairros: o que faltar para ninguém andar mais de ~300-450 m
        self.cobrir('bodega', {'vilanova', 'morro', 'esperanca', 'palmeiras', 'residencial', 'praia'},
                    ['Mercadinho São Francisco', 'Mercadinho Dois Irmãos', 'Bodega da Dona Raimunda',
                     'Mercearia Boa Vista', 'Mercadinho Nossa Senhora', 'Bodega do Zezinho', 'Mercadinho Popular',
                     'Mercadinho Bom Jesus', 'Mercearia do Povo', 'Bodega da Esquina', 'Mercadinho Sol Nascente',
                     'Mercadinho Estrela', 'Bodega do Cícero', 'Mercadinho Primavera', 'Mercearia Santa Rita'])
        self.cobrir('padaria', {'vilanova', 'morro', 'esperanca', 'palmeiras', 'residencial', 'centro'},
                    ['Padaria Trigo de Ouro', 'Panificadora do Morro', 'Padaria Esperança', 'Padaria das Palmeiras',
                     'Panificadora Residencial', 'Padaria Central', 'Padaria Pão Nosso', 'Padaria São Pedro'])
        self.cobrir('bar', {'vilanova', 'morro', 'esperanca', 'palmeiras', 'distrito'},
                    ['Bar do Gordo', 'Bar e Lanches Encontro', 'Lanchonete Sabor da Vila', 'Bar da Curva',
                     'Bar do Peixe', 'Lanchonete Ponto Certo', 'Bar dos Amigos', 'Bar do Zé Pequeno'])
        self.cobrir('salao', {'vilanova', 'morro', 'esperanca', 'palmeiras'},
                    ['Barbearia do Careca', 'Salão Beleza Pura', 'Salão da Rose', 'Barbearia Navalha',
                     'Salão Charme'])
        self.cobrir('farmacia', {'morro', 'esperanca', 'vilanova'}, ['Farmácia do Morro', 'Farmácia Esperança',
                                                                    'Drogaria Saúde'])
        self.marco('restaurante', lagoa.RESTAURANTE['nome'], lagoa.RESTAURANTE['x'], lagoa.RESTAURANTE['z'])

    def cobrir(self, tipo, regioes, nomes):
        """Põe o serviço onde a casa mais distante do mais próximo estiver mais longe (até cobrir o raio)."""
        raio = CATALOGO[tipo][3]
        casas = [l for l in self.ls if l['regiao'] in regioes and not l['fundo']]
        amostra = casas[::4]
        k = 0
        while k < len(nomes):
            existentes = [(o['x'], o['z']) for o in self.pois if o['tipo'] == tipo]
            pior, dpior = None, -1
            for l in amostra:
                p = l['geom'].representative_point()
                d = min((math.dist((p.x, p.y), e) for e in existentes), default=1e9)
                if d > dpior:
                    pior, dpior = l, d
            if dpior * 1.25 <= raio:
                break
            p = pior['geom'].representative_point()
            self.por(tipo, nomes[k], {pior['regiao']}, (p.x, p.y), 'esquina', area=90)
            k += 1

    # ------------------------------------------------------------ ônibus
    def onibus(self):
        G = nx.Graph()
        for a, b, g, v in self.arestas:
            if v is None or v.tipo not in CARRO:
                continue
            fator = 0.8 if v.tipo in ARTERIAIS else (1.3 if v.tipo == 'rua_centro' else 4.0)
            if g.length < 4:
                fator = 1.0    # pedacinhos de cruzamento
            w = g.length * fator
            if not G.has_edge(a, b) or G[a][b]['w'] > w:
                G.add_edge(a, b, w=w, geom=g, via=v.nome)
        nos = list(G.nodes)

        def no_perto(x, z):
            return min(nos, key=lambda n: math.dist(self.coords[n], (x, z)))

        def rota(pontos):
            caminho = []
            for (x1, z1), (x2, z2) in zip(pontos, pontos[1:]):
                a, b = no_perto(x1, z1), no_perto(x2, z2)
                sp = nx.shortest_path(G, a, b, weight='w')
                caminho += sp if not caminho else sp[1:]
            pts = []
            for a, b in zip(caminho, caminho[1:]):
                g = G[a][b]['geom']
                cs = list(g.coords)
                if math.dist(cs[0], self.coords[a]) > math.dist(cs[-1], self.coords[a]):
                    cs.reverse()
                pts += cs if not pts else cs[1:]
            return LineString(pts)

        terminal = next(o for o in self.pois if o['tipo'] == 'terminal')
        T = (terminal['x'], terminal['z'])
        linhas = [
            ('101', 'Vila Nova / Centro / Praia', '#d64545',
             [P(56, 400), (800, 853), T, P(995, 470), P(1150, 465), P(1290, 424), P(1185, 70)]),
            ('202', 'Morro / Centro / Lagoa', '#2f7fd1',
             [P(300, 245), P(650, 200), T, P(650, 612), P(940, 604), P(940, 808)]),
            ('303', 'Esperança / Centro / Palmeiras', '#2f9e5b',
             [P(1412, 600), P(1110, 603), P(1110, 470), T, P(440, 470), P(438, 548), P(110, 566), P(41, 575)]),
            ('400', 'Circular do Anel', '#8a5cc7',
             [T, P(440, 470), P(46, 455), P(170, 853), P(520, 852), P(940, 808), P(1350, 856), P(1412, 600),
              P(1330, 432), P(1185, 70), P(700, 46), P(300, 245), P(56, 400), P(440, 362), T]),
        ]
        out = []
        paradas = []
        for cod, nome, cor, pts in linhas:
            l = rota(pts)
            ps = []
            L = l.length
            s = 120.0
            while s < L - 60:
                p = l.interpolate(s)
                perto = next((q for q in paradas if math.dist(q['xz'], (p.x, p.y)) < 60), None)
                if perto:
                    perto['linhas'].add(cod)
                    ps.append(perto['id'])
                else:
                    q = dict(id=len(paradas), xz=(p.x, p.y), linhas={cod})
                    paradas.append(q)
                    ps.append(q['id'])
                s += 360.0
            out.append(dict(codigo=cod, nome=nome, cor=cor, geom=l, comprimento=round(L), paradas=ps,
                            volta_min=round(L / 1000 / 22 * 60 + len(ps) * 0.5)))
        self.linhas, self.paradas = out, paradas
        return out

    # ------------------------------------------------------------ conferência
    def cobertura(self):
        casas = [l for l in self.ls if l['regiao'] in ('vilanova', 'morro', 'esperanca', 'palmeiras', 'residencial',
                                                       'alto', 'jardim', 'praia', 'centro')]
        res = {}
        alvos = {'bodega': 400, 'padaria': 500, 'farmacia': 800, 'escola': 800, 'ubs': 1200, 'praca': 600,
                 'onibus': 400}
        for tipo, lim in alvos.items():
            if tipo == 'onibus':
                pts = [q['xz'] for q in self.paradas]
            elif tipo == 'praca':
                pts = [(o['x'], o['z']) for o in self.pois if o['tipo'] in ('praca', 'campo', 'quadra')] + \
                      [g.representative_point().coords[0] for _, _, t, g in self.c['verdes'] if t == 'praca']
            else:
                pts = [(o['x'], o['z']) for o in self.pois if o['tipo'] == tipo]
            ok = 0
            for l in casas:
                p = l['geom'].representative_point()
                d = min(math.dist((p.x, p.y), q) for q in pts) * 1.25   # ruas não são linha reta
                ok += d <= lim
            res[tipo] = (lim, round(100 * ok / len(casas)))
        self.cob = res
        return res
