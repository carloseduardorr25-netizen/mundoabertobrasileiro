"""Letreiros, varandas, toldos e escadas de fora (entrega 4).

Lê a cidade pronta (docs/mapa/cidade.json e public/mapa/cidade.json, sem mudar nenhum dos dois) e
decide, para cada prédio, o que vai na fachada: qual letreiro (os serviços pelo nome deles, as
outras lojas com nomes inventados de cada região, sem repetir na mesma rua), bandeirinha, toldo,
varanda, alpendre, escada de fora e pintura na parede. Grava:

- src/world/city/letreiros.json   o que o jogo usa
- ferramentas/mapa/out/artes.json a lista de placas para o `letreiros.cjs` pintar

Depois de rodar este, rode o `letreiros.cjs`: é ele que pinta a imagem e completa o arquivo do jogo
com o lugar de cada placa nela.
"""
import base64
import collections
import gzip
import json
import math
import os
import random
import sys

from shapely import STRtree, affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, '..', '..')
REC = 18

# ------------------------------------------------------------------ nomes das lojas comuns
# (nome, linha de baixo, desenho); tudo inventado
POPULAR = [
    ('Mercearia Dois Amigos', 'cereais · bebidas · carvão', 'cesta'), ('Bar do Ceará', 'cerveja gelada', 'copo'),
    ('Sapateiro do Biu', 'conserto na hora', 'sapato'), ('Costureira Dona Lúcia', 'bainha · zíper · fardas', 'agulha'),
    ('Frigorífico Boi Bom', 'carne de sol e linguiça', 'boi'), ('Granja Frango Dourado', 'ovos e frango abatido', 'frango'),
    ('Merendas da Tia Zefa', 'pastel · caldo · suco', 'prato'), ('Espetinho do Zeca', 'a partir das 17 h', 'espeto'),
    ('Armarinho Linha Fina', 'botões · linhas · fitas', 'agulha'), ('Casa de Ração Bicho Bom', 'ração · milho · farelo', 'pata'),
    ('Bicicletaria Pedal Forte', 'peças e consertos', 'bici'), ('Água e Gás Rapidinho', 'entrega em domicílio', 'botijao'),
    ('Verdurão da Praça', 'frutas e verduras', 'fruta'), ('Chaveiro Boa Chave', 'cópias na hora', 'chave'),
    ('Conserta-se Rádio e TV', 'orçamento sem compromisso', 'tv'), ('Vidraçaria Cristal', 'box · espelho · molduras', 'vidro'),
    ('Serralharia Ferro Bom', 'portões · grades · janelas', 'bigorna'), ('Marmitaria Sabor de Casa', 'almoço a R$ 2,50', 'prato'),
    ('Tapioca da Vovó', 'tapioca e café', 'prato'), ('Caldo de Cana Doce Mel', 'com pastel R$ 1,00', 'copo'),
    ('Móveis Usados Pechincha', 'compra · vende · troca', 'cadeira'), ('Estofados São Jorge', 'reforma de sofá', 'cadeira'),
    ('Casa das Redes', 'redes e varandas', 'rede'), ('Moto Peças Dois Tempos', 'peças e serviços', 'pneu'),
    ('Cabelos e Cia', 'corte · escova · tintura', 'tesoura'), ('Mercadinho Bom de Preço', 'aceitamos vale', 'cesta'),
    ('Peixaria Maré Cheia', 'peixe fresco todo dia', 'peixe'), ('Bar da Sinuca', 'ficha R$ 0,50', 'copo'),
    ('Cartões e Recargas', 'cartão telefônico e fichas', 'fone'), ('Fotocópias e Papel', 'plastificação · fax', 'livro'),
    ('Confecções Maré', 'moda no atacado e varejo', 'camisa'), ('Depósito de Bebidas Kariri', 'gelo · carvão · refrigerante', 'copo'),
    ('Sucata do Baixinho', 'compro ferro e alumínio', 'bigorna'), ('Tudo de Plástico', 'baldes · bacias · potes', 'balde'),
    ('Elétrica Faísca', 'fios · lâmpadas · chuveiros', 'raio'), ('Barbearia Seu Mundico', 'cabelo R$ 3 · barba R$ 2', 'tesoura'),
    ('Picolé Caseiro', 'frutas da terra', 'sorvete'), ('Ervas e Garrafadas', 'casa do raizeiro', 'folha'),
    ('Bijuterias da Lu', 'presentes e enfeites', 'presente'), ('Pamonharia do Sítio', 'pamonha e canjica', 'folha'),
]
CENTRO = [
    ('Lojas Primavera', 'cama · mesa · banho', 'camisa'), ('Ótica Boa Visão', 'óculos em 1 hora', 'oculos'),
    ('Relojoaria Ponteiro', 'conserto de relógios', 'relogio'), ('Móveis Jangada', 'em 10 vezes sem juros', 'cadeira'),
    ('Eletro Nordeste', 'som · TV · geladeira', 'tv'), ('Perfumaria Flor do Sertão', 'perfumes e cosméticos', 'folha'),
    ('Discos Som da Terra', 'CDs · fitas · discos', 'disco'), ('Brinquedos Pirulito', 'a festa da criançada', 'presente'),
    ('Colchões Bom Sono', 'fábrica própria', 'cadeira'), ('CredFácil Empréstimos', 'aposentado e pensionista', 'cifrao'),
    ('Micro Futuro Informática', 'cursos de computação', 'micro'), ('Cursinho Meta', 'vestibular 2005', 'livro'),
    ('Foto Revelação 1 Hora', 'filmes · fotos 3 x 4', 'foto'), ('Dentista Popular', 'aparelho e prótese', 'dente'),
    ('Tecidos Algodão Doce', 'o metro mais barato', 'camisa'), ('Lojas Barateira', 'preço de fábrica', 'cifrao'),
    ('Sapataria Pé Firme', 'calçados e bolsas', 'sapato'), ('Lanchonete Ponto Bom', 'sanduíches e sucos', 'copo'),
    ('Armazém São Pedro', 'atacado e varejo', 'cesta'), ('Farmácia Boa Saúde', 'manipulação', 'cruz'),
    ('Casa dos Parafusos', 'ferragens e ferramentas', 'bigorna'), ('Joalheria Pérola', 'alianças · ouro · prata', 'joia'),
    ('Celular e Cia', 'aparelhos e capinhas', 'fone'), ('Moda Jovem Onda', 'jeans e camisetas', 'camisa'),
    ('Bazar Oriental', 'utilidades e presentes', 'presente'), ('Restaurante a Quilo Tempero', 'R$ 7,90 o quilo', 'prato'),
    ('Livraria do Povo', 'novos e usados', 'livro'), ('Magazine Estrela', 'crediário próprio', 'presente'),
    ('Despachante Ligeiro', 'documentos e placas', 'livro'), ('Laboratório Análise', 'exames de sangue', 'cruz'),
    ('Tintas Arco-Íris', 'tudo para pintura', 'balde'), ('Eletrônica Transistor', 'peças e componentes', 'raio'),
    ('Lingerie Delicada', 'moda íntima', 'camisa'), ('Pastelaria Oriente', 'pastel e caldo de cana', 'prato'),
]
PRAIA = [
    ('Barraca Sol e Mar', 'petiscos e água de coco', 'coqueiro'), ('Barraca do Caranguejo', 'toda quinta-feira', 'caranguejo'),
    ('Barraca Maresia', 'peixe frito na hora', 'peixe'), ('Tapiocaria da Orla', 'doces e salgadas', 'prato'),
    ('Artesanato Renda e Labirinto', 'lembranças do Ceará', 'rede'), ('Barraca Brisa', 'banho de água doce', 'coqueiro'),
    ('Pousada Coqueiral', 'quartos com ar', 'coqueiro'), ('Pousada Jangadeiro', 'a 50 m do mar', 'barco'),
    ('Pousada Areia Branca', 'café da manhã', 'coqueiro'), ('Pousada Vento Leste', 'diárias e temporada', 'barco'),
]
INDUSTRIA = [
    ('Metalúrgica Ferro Forte', 'estruturas metálicas', 'bigorna'), ('Tecelagem Fio de Ouro', 'desde 1968', 'rede'),
    ('Cerâmica Barro Vermelho', 'telhas e tijolos', 'tijolo'), ('Embalagens Litoral', 'caixas de papelão', 'caixa'),
    ('Transportes Jangadeiro', 'cargas para todo o Brasil', 'caminhao'), ('Moinho Santa Rosa', 'farinhas e massas', 'trigo'),
    ('Gráfica Tipo Certo', 'impressos em geral', 'livro'), ('Autopeças Radial', 'distribuidora', 'pneu'),
    ('Gelo Polar', 'fábrica de gelo', 'gota'), ('Plásticos Nordeste', 'injeção e sopro', 'balde'),
    ('Serraria Pau Ferro', 'madeira e caixotes', 'tijolo'), ('Sabão Alvorada', 'indústria e comércio', 'gota'),
]
BAIRRO = [
    ('Pet Shop Patinhas', 'banho e tosa', 'pata'), ('Academia Corpo e Ação', 'musculação e ginástica', 'halter'),
    ('Curso de Inglês Sky', 'crianças e adultos', 'livro'), ('Conveniência da Esquina', 'aberto até 22 h', 'cesta'),
    ('Lavanderia Água Clara', 'lava e passa', 'gota'), ('Floricultura Jasmim', 'arranjos e buquês', 'folha'),
]
ROCA = [
    ('Venda do Seu Antônio', 'secos e molhados', 'cesta'), ('Bodega Boa Esperança', 'fumo · querosene · rapadura', 'cesta'),
    ('Queijo e Rapadura', 'direto do sítio', 'folha'),
]
PUBLICO = [
    ('Secretaria de Obras', 'Prefeitura do Bairro Real', 'brasao'), ('Secretaria da Fazenda', 'Governo do Estado', 'brasao'),
    ('Fórum do Bairro Real', 'Poder Judiciário', 'balanca'), ('Biblioteca Pública', 'Prefeitura do Bairro Real', 'livro'),
    ('Junta de Serviço Militar', 'alistamento', 'brasao'), ('Casa do Cidadão', 'RG · CPF · carteira de trabalho', 'brasao'),
    ('Centro Cultural', 'teatro · oficinas · cinema', 'brasao'), ('Ginásio Municipal', 'esporte e lazer', 'halter'),
    ('Creche Municipal Pingo de Gente', 'Prefeitura do Bairro Real', 'livro'), ('Capela da Paz', 'missa aos domingos', 'cruzeiro'),
]
PINTADAS = ['DISK ÁGUA E GÁS', 'VENDE-SE', 'ALUGA-SE', 'AULAS DE REFORÇO', 'FORRÓ SÁBADO', 'VOTE TONHO 97.123',
            'VOTE DONA CÉLIA 98.678', 'CONSERTA-SE BICICLETA', 'NÃO JOGUE LIXO']
# (os números de candidato do plano eram de partidos de verdade: aqui viram números que não existem)
TROCA = {'VOTE TONHO 15.123': 'VOTE TONHO 97.123', 'VOTE DONA CÉLIA 45.678': 'VOTE DONA CÉLIA 98.678'}

GENERICAS = {'vilanova': POPULAR, 'morro': POPULAR, 'esperanca': POPULAR, 'distrito': INDUSTRIA, 'industrial': INDUSTRIA,
             'centro': CENTRO, 'praia': PRAIA, 'palmeiras': BAIRRO, 'residencial': BAIRRO, 'jardim': BAIRRO, 'alto': BAIRRO,
             'rural': ROCA, 'publica': PUBLICO, 'lagoa': PUBLICO}

# ------------------------------------------------------------------ serviços
SUB = {
    'padaria': 'pão quente toda hora', 'bodega': 'cereais · bebidas · frios', 'bar': 'cerveja gelada e petiscos',
    'salao': 'corte · escova · unha', 'farmacia': 'remédios e perfumaria', 'restaurante': 'self-service e à la carte',
    'lanhouse': 'jogos em rede · internet · R$ 2 a hora', 'borracharia': 'conserto e calibragem', 'oficina': 'mecânica em geral',
    'locadora': 'fitas e DVDs · lançamentos', 'supermercado': 'açougue · padaria · hortifruti', 'roupas': 'moda para toda a família',
    'calcados': 'calçados e bolsas', 'variedades': 'utilidades e presentes', 'eletronicos': 'som · TV · videogame',
    'loterica': 'jogos e contas', 'sorveteria': 'sorvetes e picolés', 'acougue': 'carnes frescas todo dia',
    'material': 'cimento · tijolo · tinta', 'pizzaria': 'forno a lenha', 'deposito': 'atacado e varejo',
    'papelaria': 'livros e material escolar', 'fabrica': 'indústria cearense', 'hotel': 'apartamentos e suítes',
    'escola': 'Prefeitura do Bairro Real', 'ubs': 'Secretaria de Saúde', 'hospital': 'pronto-socorro 24 horas',
    'delegacia': 'Polícia Civil · 24 horas', 'bombeiros': 'emergência 193', 'igreja': 'missa aos domingos às 7 e às 19 h',
    'evangelica': 'cultos: quarta, sexta e domingo', 'posto': 'gasolina · álcool · diesel', 'terminal': 'linhas 01 · 02 · 03 · 04',
    'shopping': '80 lojas · cinema · praça de alimentação', 'shows': 'forró toda sexta e sábado', 'casa_farinha': 'farinha e goma',
}
DESENHO = {
    'padaria': 'pao', 'bodega': 'cesta', 'bar': 'copo', 'salao': 'tesoura', 'farmacia': 'cruz', 'restaurante': 'prato',
    'lanhouse': 'micro', 'borracharia': 'pneu', 'oficina': 'chaveinglesa', 'locadora': 'filme', 'supermercado': 'cesta',
    'roupas': 'camisa', 'calcados': 'sapato', 'variedades': 'cifrao', 'eletronicos': 'tv', 'loterica': 'trevo',
    'sorveteria': 'sorvete', 'acougue': 'boi', 'material': 'tijolo', 'pizzaria': 'pizza', 'deposito': 'botijao',
    'papelaria': 'livro', 'fabrica': 'engrenagem', 'hotel': 'cama', 'escola': 'livro', 'ubs': 'cruz', 'hospital': 'cruz',
    'delegacia': 'escudo', 'bombeiros': 'fogo', 'igreja': 'cruzeiro', 'evangelica': 'livro', 'posto': 'gota',
    'terminal': 'onibus', 'shopping': 'presente', 'shows': 'disco', 'casa_farinha': 'trigo',
}
OFICIAL = {'escola', 'ubs', 'hospital', 'delegacia', 'bombeiros', 'terminal'}
GRANDE = OFICIAL | {'shopping', 'supermercado', 'fabrica', 'shows', 'deposito', 'evangelica', 'posto', 'hotel'}
# lugares sem prédio: placa em pé na entrada (serviço -> linha de baixo, desenho)
EM_PE = {
    'praca': ('Prefeitura do Bairro Real', 'folha'), 'campo': ('futebol aos domingos', 'bola'), 'quadra': ('futsal · vôlei · basquete', 'bola'),
    'cachoeira': ('atrativo natural', 'gota'), 'mirante': ('vista da cidade', 'olho'), 'pedalinho': ('pedalinho e barco', 'barco'),
    'pier': ('Praia do Sol', 'peixe'), 'cemiterio': ('aberto das 7 às 17 h', 'cruzeiro'), 'feira': ('todo sábado', 'fruta'),
}
# placas de lado (bandeirinhas) de cada desenho
BANDEIRA = {'cruz': 'FARMÁCIA', 'pao': 'PÃO', 'tesoura': 'SALÃO', 'copo': 'BAR', 'micro': 'LAN', 'chave': 'CHAVES', 'oculos': 'ÓTICA',
            'trevo': 'LOTÉRICA', 'foto': 'FOTO', 'pneu': 'PNEUS', 'prato': 'COMIDA', 'fone': 'RECARGA', 'dente': 'DENTISTA',
            'sorvete': 'SORVETE', 'cifrao': 'CRÉDITO', 'peixe': 'PEIXE', 'relogio': 'HORA CERTA', 'filme': 'FILMES'}

TOLDOS = 5            # quantas listras diferentes o pintor faz


# placas em pé que saem do meio do campo, da quadra e da feira (entrega 6): serviço -> (x, z, ângulo)
PLACA_FIXA = {
    9: (743.0, 911.4, 0), 12: (1397.5, 873.4, math.pi), 32: (1406.5, 861.9, math.pi),
    38: (2072.0, 1116.4, math.pi / 2), 69: (690.0, 1297.9, -math.pi / 2), 96: (825.0, 1634.4, 0),
}

def clamp(v, a, b):
    return max(a, min(b, v))


def main():
    c = json.load(open(os.path.join(RAIZ, 'docs/mapa/cidade.json')))
    m = json.loads(gzip.decompress(base64.b64decode(json.load(open(os.path.join(RAIZ, 'public/mapa/cidade.json')))['mapa'])))
    tab, B = m['casas_tab'], m['bloco']
    FAC, TEL = tab['fachadas'], tab['telhados']

    # ---------------------------------------------------------------- prédios e lotes
    casas = []
    for k, b in m['blocos'].items():
        bx, bz = (int(q) for q in k.split(','))
        a = b.get('casas', [])
        for i in range(0, len(a), REC):
            r = a[i:i + REC]
            casas.append(dict(k=k, i=i // REC, x=bx * B + r[0] / 10, z=bz * B + r[1] / 10, ang=r[2] / 1000, w=r[3] / 10, d=r[4] / 10,
                              piso=r[5] / 100, base=r[6] / 100, alt=r[7] / 100, tel=TEL[r[8]], fach=FAC[r[14]], andares=r[15], bits=r[16],
                              sem=r[17]))

    def planta(h, u0, u1, v0, v1):
        """Retângulo no referencial da casa (u para a rua, v ao longo da fachada)."""
        ux, uz = math.cos(h['ang']), math.sin(h['ang'])
        return Polygon([(h['x'] + ux * u - uz * v, h['z'] + uz * u + ux * v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])

    for h in casas:
        h['poly'] = planta(h, -h['d'] / 2, h['d'] / 2, -h['w'] / 2, h['w'] / 2)
    arv_casas = STRtree([h['poly'] for h in casas])
    lotes = c['lotes']
    pol = [Polygon(l['contorno']).buffer(0) for l in lotes]
    arv = STRtree(pol)
    por_lote = collections.defaultdict(list)
    for n, h in enumerate(casas):
        dentro = arv.query(Point(h['x'], h['z']), 'within')
        h['lote'] = lotes[int(dentro[0])] if len(dentro) else None
        h['sp'] = h['lote']['predio'] if h['lote'] else {}
        h['reg'] = h['lote']['regiao'] if h['lote'] else 'vilanova'
        if h['lote']:
            por_lote[h['lote']['id']].append(n)

    # ---------------------------------------------------------------- onde não pode avançar
    pistas = []
    for v in m['vias']:
        p, x, z = [], 0, 0
        for i in range(0, len(v['pts']), 2):
            x, z = x + v['pts'][i], z + v['pts'][i + 1]
            p.append((x / 10, z / 10))
        a_pe = v['pista'] <= 0 or v['tipo'] in ('beco', 'trilha', 'calcadao')
        # na rua de carro, a pista com uma folga; no beco, o meio dele
        pistas.append(LineString(p).buffer((v['pista'] / 2 + 0.35) if not a_pe else 0.75, cap_style='flat'))
    arv_pista = STRtree(pistas)
    coisas = []
    for k, b in m['blocos'].items():
        bx, bz = (int(q) for q in k.split(','))
        for lista, r in (('arvores', 0.9), ('postes', 0.35)):
            a = b.get(lista, [])
            for i in range(0, len(a), 4):
                coisas.append(Point(bx * B + a[i] / 10, bz * B + a[i + 1] / 10).buffer(r, quad_segs=3))
    arv_coisas = STRtree(coisas)

    def toca(P, menos=-1, coisa=True):
        if len(arv_pista.query(P, 'intersects')):
            return True
        if coisa and len(arv_coisas.query(P, 'intersects')):
            return True
        return any(int(j) != menos for j in arv_casas.query(P, 'intersects'))

    # ---------------------------------------------------------------- artes
    artes, por_nome = [], {}

    def arte(nome, sub, desenho, estilo, grande=False):
        k = (nome, estilo)
        if k not in por_nome:
            por_nome[k] = len(artes)
            artes.append(dict(nome=nome, sub=sub, desenho=desenho, estilo=estilo, grande=grande))
        return por_nome[k]

    def estilo_de(reg, tipo=None):
        if tipo in OFICIAL:
            return 'oficial'
        if tipo in ('fabrica', 'deposito', 'material', 'posto'):
            return 'fabrica'
        if tipo in ('supermercado', 'shopping', 'shows', 'hotel'):
            return 'acrilico'
        if tipo in ('igreja', 'casa_farinha') or reg == 'rural':
            return 'madeira'
        if tipo == 'evangelica':
            return 'pintado'
        return {'centro': 'acrilico', 'jardim': 'acrilico', 'residencial': 'acrilico', 'palmeiras': 'acrilico', 'alto': 'acrilico',
                'praia': 'madeira', 'publica': 'oficial', 'distrito': 'fabrica', 'industrial': 'fabrica'}.get(reg, 'pintado')

    # itens de cada prédio: [nº da casa, tipo, a, b, c]
    itens = collections.defaultdict(list)
    L_PLACA, L_BANDEIRA, L_TOLDO, L_VARANDA, L_ALPENDRE, L_ESCADA, L_PINTURA, L_SACADAS = range(1, 9)

    def poe(h, tipo, a=0, b=0, cc=0, d=0):
        itens[h['k']].append([h['i'], tipo, int(a), int(b), int(cc), int(d)])

    usados = {}            # arte -> onde ela já está (para não repetir perto)

    def longe(a, h):
        return min((math.hypot(h['x'] - x, h['z'] - z) for x, z in usados.get(a, [])), default=1e9)

    def lojas_de(h):
        """Em quantas lojas a fachada se divide (as mesmas contas do Buildings.ts)."""
        w = h['w']
        if h['fach'] in ('comercio', 'vitrine') and w >= 13:
            return int(clamp(round(w / 7.5), 2, 6))
        if h['fach'] == 'predio' and h['bits'] & 2:
            return int(clamp(round(w / 7.5), 1, 6))
        return 1

    # ---------------------------------------------------------------- serviços
    # (entrega 6) a feira de sábado é na Praça da Matriz, e não no meio do cruzamento
    for s in c['servicos']:
        if s['tipo'] == 'feira':
            s['pos'], s['regiao'] = [1419.0, 861.9], 'centro'
    feito = {}
    sem_predio = []
    placas = []          # placas em pé: [x, z, ângulo, arte, tipo] (0 = duas estacas, 1 = totem do posto)
    for s in c['servicos']:
        tipo, nome = s['tipo'], s['nome']
        if s.get('prototipo') and tipo not in EM_PE:
            continue
        x, z = s['pos']
        if tipo in EM_PE:
            sem_predio.append(s)
            continue
        if tipo not in SUB or not s['lotes']:
            continue            # (o restaurante da ilha já tem o letreiro dele)
        cand = [n for l in s['lotes'] for n in por_lote.get(l, []) if n not in feito]
        if tipo not in ('casa_farinha',):
            cand = [n for n in cand if casas[n]['fach'] not in ('cega',) or tipo in ('shows', 'oficina')] or cand
        cand.sort(key=lambda n: (casas[n]['fach'] in ('casa', 'garagem', 'portao') and tipo not in ('evangelica',),
                                 math.hypot(casas[n]['x'] - x, casas[n]['z'] - z)))
        if not cand:
            perto = [int(n) for n in arv_casas.query(Point(x, z).buffer(30), 'intersects')]
            cand = sorted((n for n in perto if n not in feito and casas[n]['fach'] in ('comercio', 'vitrine', 'galpao')),
                          key=lambda n: math.hypot(casas[n]['x'] - x, casas[n]['z'] - z))
        if not cand and tipo not in OFICIAL:
            # a loja do serviço não coube no lote: fica na frente da casa mais perto
            cand = sorted((n for n in perto if n not in feito and casas[n]['fach'] in ('casa', 'garagem') and casas[n]['w'] >= 4.5),
                          key=lambda n: math.hypot(casas[n]['x'] - x, casas[n]['z'] - z))
        if not cand:
            # (o terminal fica no meio de vários lotes)
            cand = [n for n, h in enumerate(casas) if n not in feito and math.hypot(h['x'] - x, h['z'] - z) < 3]
        if not cand:
            sem_predio.append(s)
            continue
        h = casas[cand[0]]
        sub = SUB[tipo]
        if tipo == 'escola' and 'Particular' in nome:
            sub = 'da alfabetização ao 3º ano'
        if tipo == 'escola' and 'Estadual' in nome:
            sub = 'Governo do Estado'
        des = DESENHO[tipo]
        if tipo == 'fabrica':
            for q, sb, ds in (('Transportadora', 'cargas e encomendas', 'caminhao'), ('Reciclagem', 'compra de papel, lata e plástico', 'balde'),
                              ('Distribuidora', 'bebidas no atacado', 'copo'), ('Castanha', 'castanha e amêndoa de caju', 'trigo'),
                              ('Calçados', 'sandálias e tênis', 'sapato'), ('Redes', 'redes · mantas · varandas', 'rede')):
                if q in nome:
                    sub, des = sb, ds
        est = 'acrilico' if tipo == 'escola' and 'Particular' in nome else estilo_de(h['reg'], tipo)
        a = arte(nome, sub, des, est, tipo in GRANDE)
        feito[cand[0]] = (s, a)
        usados.setdefault(a, []).append((h['x'], h['z']))
        h['serv'] = tipo

    # (entrega 6) comércio que não achou prédio no lote dele fica com uma das lojas mais perto (a placa é trocada lá embaixo)
    adota = {}
    for s in [q for q in sem_predio if q['tipo'] in SUB and q['tipo'] not in EM_PE and q['tipo'] not in OFICIAL]:
        x, z = s['pos']
        perto = [n for n, h in enumerate(casas) if n not in feito and n not in adota and h['fach'] in ('comercio', 'vitrine') and h['w'] < 13
                 and math.hypot(h['x'] - x, h['z'] - z) < 160]
        if perto:
            n = min(perto, key=lambda n: math.hypot(casas[n]['x'] - x, casas[n]['z'] - z))
            adota[n] = s
            sem_predio.remove(s)
            continue
        # (sem loja por perto: uma casa térrea vira comércio)
        perto = [n for n, h in enumerate(casas) if n not in feito and h['fach'] in ('casa', 'garagem') and h['w'] >= 4.5 and h['andares'] == 1 and h['alt'] < 3.8
                 and math.hypot(h['x'] - x, h['z'] - z) < 160]
        if perto:
            n = min(perto, key=lambda n: math.hypot(casas[n]['x'] - x, casas[n]['z'] - z))
            feito[n] = (s, arte(s['nome'], SUB[s['tipo']], DESENHO[s['tipo']], estilo_de(s['regiao'], s['tipo'])))
            casas[n]['serv'] = s['tipo']
            sem_predio.remove(s)
            print('vira comércio', s['nome'], casas[n]['fach'], round(casas[n]['w'], 1), 'a', round(math.hypot(casas[n]['x'] - x, casas[n]['z'] - z)), 'm')

    # onde funciona cada serviço (entrega 6): o prédio dele (bloco e número da casa), ou só o lugar
    onde = {s['id']: (casas[n]['k'], casas[n]['i'], n) for n, s in [(n, s) for n, (s, _) in feito.items()] + list(adota.items())}
    lista = []
    for s in c['servicos']:
        k = onde.get(s['id'])
        lista.append([s['id'], s['tipo'], s['nome'], s['regiao'], round(s['pos'][0], 1), round(s['pos'][1], 1)] + ([k[0], k[1]] if k else []))
    with open(os.path.join(RAIZ, 'src/world/city/servicos.json'), 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(q, ensure_ascii=False) for q in lista) + '\n]\n')
    if '--servicos' in sys.argv:
        for s in c['servicos']:
            h = casas[onde[s['id']][2]] if s['id'] in onde else None
            print(s['id'], s['tipo'], s['nome'], h and h['reg'], '|', (h['fach'], h['tel'], h['andares'], 'bits', h['bits'], round(h['w'], 1), round(h['d'], 1), 'alt', h['alt'], 'piso', h['piso']) if h else 'sem prédio')
        return

    # ---------------------------------------------------------------- as outras lojas
    rng = random.Random(2004)
    conta = collections.Counter()
    for n in sorted(range(len(casas)), key=lambda n: (casas[n]['k'], casas[n]['i'])):
        h = casas[n]
        reg, sp, fach = h['reg'], h['sp'], h['fach']
        loja = fach in ('comercio', 'vitrine') or (fach == 'predio' and h['bits'] & 2)
        lista = GENERICAS.get(reg, POPULAR)
        if n in feito:
            un = lojas_de(h) if feito[n][0]['tipo'] not in GRANDE else 1
            minhas = [feito[n][1]]
        elif loja or fach == 'galpao' or (fach == 'predio' and reg in ('publica', 'praia')) or (reg == 'publica' and fach in ('casa', 'igreja')):
            un, minhas = lojas_de(h), []
            if reg == 'praia':
                lista = [q for q in PRAIA if q[0].startswith('Pousada')] if fach == 'predio' else [q for q in PRAIA if not q[0].startswith('Pousada')]
            if reg == 'publica':
                quer = {'igreja': ('Capela',), 'galpao': ('Ginásio',), 'casa': ('Creche',)}.get(fach)
                lista = [q for q in PUBLICO if (q[0].startswith(quer) if quer else not q[0].startswith(('Capela', 'Ginásio', 'Creche')))]
        else:
            un = 0
        for _ in range(un - len(minhas) if un else 0):
            ops = [arte(*q, estilo_de(reg)) for q in lista]
            rng.shuffle(ops)
            # a mais longe da última igual (e, no empate, a menos usada)
            a = max(ops, key=lambda a: (min(longe(a, h), 260) * (0 if a in minhas else 1), -conta[a]))
            conta[a] += 1
            usados.setdefault(a, []).append((h['x'], h['z']))
            minhas.append(a)
        if un:
            # a do serviço no meio da fachada
            if n in feito and un > 1:
                minhas.insert(un // 2, minhas.pop(0))
            # (casa que virou loja: porta de enrolar no lugar da porta e da janela)
            vira = n in feito and fach in ('casa', 'garagem') and h['serv'] not in ('evangelica', 'escola', 'ubs')
            for q, a in enumerate(minhas):
                poe(h, L_PLACA, a, q, un, vira)
        h['lojas'] = minhas if un else []

        # letreiro em pé do hotel e da pousada, visto de longe na rua
        if h.get('serv') == 'hotel' and h['andares'] >= 5:
            for ld in (1, -1):
                v = ld * (h['w'] / 2 - 0.4)
                if not toca(planta(h, h['d'] / 2 + 0.05, h['d'] / 2 + 1.8, v - 0.1, v + 0.1), n, coisa=False):
                    poe(h, L_BANDEIRA, 101 if 'Pousada' in feito[n][0]['nome'] else 100, ld)
                    break
        # bandeirinha de lado: avança 0,95 m sobre a calçada, a 3 m do chão
        if h['lojas'] and (h['andares'] >= 2 or h['alt'] >= 3.8) and fach != 'galpao' and h.get('serv') not in GRANDE:
            q = 0 if len(h['lojas']) == 1 else rng.randrange(len(h['lojas']))
            des = artes[h['lojas'][q]]['desenho']
            chance = {'centro': 0.8, 'vilanova': 0.55, 'esperanca': 0.6}.get(reg, 0.35)
            lado = rng.choice((-1, 1))
            if des in BANDEIRA and rng.random() < chance:
                for ld in (lado, -lado):
                    v = ld * (h['w'] / 2 - 0.35)
                    if not toca(planta(h, h['d'] / 2 + 0.05, h['d'] / 2 + 1.05, v - 0.1, v + 0.1), n):
                        poe(h, L_BANDEIRA, sorted(BANDEIRA).index(des), ld)
                        h['bandeira'] = ld
                        break

    # ---------------------------------------------------------------- toldos, varandas, escadas e pinturas
    total = collections.Counter()
    for n, h in enumerate(casas):
        sp, reg, fach, w, hu, hv = h['sp'], h['reg'], h['fach'], h['w'], h['d'] / 2, h['w'] / 2
        ex = set(sp.get('extras', []))
        rg = random.Random(h['sem'] * 31 + h['i'])
        lado = 1 if h['bits'] & 32 else -1
        beiral = h['tel'] in ('quatro_aguas', 'duas_aguas_lado', 'palha')
        # escada de fora: na lateral livre ou na frente, do lado contrário ao da porta
        if 'escada' in ex and h['andares'] >= 2:
            # do chão ao 2º piso: 15 degraus de 25 cm e um patamar de 90 cm
            sobe = h['alt'] / h['andares'] + (h['piso'] - h['base'] - 0.35) * 0.5
            comp = clamp(math.ceil(sobe / 0.2) * 0.25, 3.25, 5.0)
            pos = None
            for s in (1, -1):
                # sobe da frente para o fundo, encostada na parede do lado
                P = planta(h, hu - 0.3 - comp - 0.95, hu - 0.3, s * (hv + 0.03), s * (hv + 0.93))
                if h['d'] > comp + 1.6 and not toca(P, n):
                    pos = (1 if s > 0 else 2, comp)
                    break
            if pos is None and fach == 'casa' and w >= 5.4:
                # na frente: do canto livre até perto da porta (a porta fica em lado * w / 4)
                cabe = w * 0.75 - 0.62
                comp = min(comp, cabe - 0.9)
                P = planta(h, hu + 0.03, hu + 0.86, -lado * hv, lado * (w / 4 - 0.6))
                if comp >= 2.9 and not toca(planta(h, hu + 0.03, hu + 1.5, -lado * hv, lado * (w / 4 - 0.6)), n):
                    pos = (3, comp)
            if pos:
                poe(h, L_ESCADA, pos[0], round(pos[1] * 100))
                h['escada'] = pos[0]
                # onde o muro não pode passar: a escada e um passo na frente do primeiro degrau
                h['livre'] = (planta(h, hu - 0.3 - pos[1] - 1.05, hu + 0.8, (hv - 0.05) * (1 if pos[0] == 1 else -1), (hv + 1.05) * (1 if pos[0] == 1 else -1)) if pos[0] < 3
                              else planta(h, hu + 0.02, hu + 1.05, -lado * (hv + 0.1), -lado * hv + lado * (pos[1] + 0.95 + 1.0)))
                total['escada ' + ('lado' if pos[0] < 3 else 'frente')] += 1
        # varanda
        quer = 'varanda' in ex
        mansao = sp.get('classe') == 'rica' and fach == 'garagem'
        if mansao and h['andares'] >= 2 and rg.random() < 0.6:
            quer = True
        if fach == 'comercio' and h['andares'] >= 2 and not h['bits'] & 2 and not quer and rg.random() < 0.12:
            quer = True
        if quer and h['andares'] >= 2 and fach in ('casa', 'garagem', 'portao', 'comercio') and h.get('escada') != 3:
            popular = sp.get('classe') == 'popular'
            for prof in ((1.0, 0.8, 0.6) if popular else (1.6, 1.3, 1.0)):
                if not toca(planta(h, hu + 0.05, hu + prof + 0.1, -hv + 0.15, hv - 0.15), n):
                    tipo = rg.choice((0, 0, 1, 1, 2)) if popular else rg.choice((0, 0, 1, 2)) if not mansao else rg.choice((0, 3, 3))
                    if 'cobogo' in ex:
                        tipo = 2
                    if fach == 'comercio':
                        tipo = 1
                    # (a varanda de quem tem dinheiro tem colunas até o chão)
                    poe(h, L_VARANDA, tipo, round(prof * 100), 0 if popular else 1)
                    h['varanda'] = 1
                    total['varanda ' + ('popular' if popular else 'mansão' if mansao else 'média')] += 1
                    break
            else:
                total['varanda sem lugar'] += 1
        elif 'varanda' in ex and h['andares'] == 1 and fach == 'garagem' and w >= 6.4:
            for prof in (2.2, 1.8, 1.4):
                if not toca(planta(h, hu + 0.05, hu + prof + 0.5, -hv, hv), n):
                    poe(h, L_ALPENDRE, rg.choice((0, 1, 2)), round(prof * 100))
                    total['alpendre'] += 1
                    break
            else:
                total['alpendre sem lugar'] += 1
        elif reg == 'rural' and fach == 'casa' and w >= 6:
            if not toca(planta(h, hu + 0.05, hu + 2.4, -hv, hv), n):
                poe(h, L_ALPENDRE, 0, 220, 1)
                total['alpendre do sítio'] += 1
        # sacadas dos prédios: hotéis, pousadas e torres
        if fach == 'predio' and h['andares'] >= 3 and h.get('serv') not in OFICIAL and (reg in ('praia', 'jardim', 'alto') or h.get('serv') == 'hotel' or rg.random() < 0.55):
            if not toca(planta(h, hu + 0.05, hu + 1.2, -hv, hv), n, coisa=False):
                poe(h, L_SACADAS, 0 if reg == 'praia' else rg.choice((0, 1, 1)), 110)
                total['prédio com sacadas'] += 1
        # toldo da loja
        if h['lojas'] and fach == 'comercio' and ('toldo' in ex or (reg in ('centro', 'esperanca', 'residencial', 'palmeiras') and rg.random() < 0.4)):
            if not beiral or h['andares'] >= 2:
                if not toca(planta(h, hu + 0.05, hu + 1.1, -hv + 0.2, hv - 0.2), n):
                    poe(h, L_TOLDO, rg.randrange(TOLDOS))
                    total['toldo'] += 1
        # pintura na parede
        if sp.get('pintura') and fach == 'casa' and w >= 5.6 and h.get('escada') != 3:
            t = TROCA.get(sp['pintura'], sp['pintura'])
            poe(h, L_PINTURA, arte(t, '', '', 'muro'))
            total['pintura na parede'] += 1

    # ---------------------------------------------------------------- muros que abrem
    segs = []
    for k, b in m['blocos'].items():
        bx, bz = (int(q) for q in k.split(','))
        a = b.get('muros', [])
        for i in range(0, len(a), 7):
            segs.append((k, a[i:i + 4], LineString([(bx * B + a[i] / 10, bz * B + a[i + 1] / 10), (bx * B + a[i + 2] / 10, bz * B + a[i + 3] / 10)])))
    arv_segs = STRtree([q[2] for q in segs])
    corta = collections.defaultdict(dict)  # bloco -> trecho do muro -> pedaços que ficam

    def abre(j, livre):
        """Tira do trecho de muro o que passa dentro de `livre`; diz se mudou alguma coisa."""
        k, r, _ = segs[j]
        nome = ','.join(str(q) for q in r)
        fica = corta[k].get(nome, [r])
        bx, bz = (int(q) for q in k.split(','))
        novo = []
        for q in fica:
            resto = LineString([(bx * B + q[0] / 10, bz * B + q[1] / 10), (bx * B + q[2] / 10, bz * B + q[3] / 10)]).difference(livre)
            for g in getattr(resto, 'geoms', [resto]):
                if g.length >= 0.5:
                    (x0, z0), (x1, z1) = g.coords[0], g.coords[-1]
                    novo.append([round((x0 - bx * B) * 10), round((z0 - bz * B) * 10), round((x1 - bx * B) * 10), round((z1 - bz * B) * 10)])
        if novo != fica:
            corta[k][nome] = novo
            return True
        return False

    for n, h in enumerate(casas):
        # o muro (ou a grade) abre na largura da loja: a porta dela dá direto na calçada
        # (entrega 6) os serviços em galpão, prédio ou casa também abrem, só na frente da porta
        loja = h['lojas'] and (h['fach'] in ('comercio', 'vitrine') or (h['fach'] == 'predio' and h['bits'] & 2))
        servico = n in feito and feito[n][0]['tipo'] not in OFICIAL
        if loja or servico:
            hv = h['w'] / 2 if loja else min(h['w'] / 2, 4.5)
            livre = planta(h, h['d'] / 2 + 0.15, h['d'] / 2 + (14 if loja else 45), -hv - 0.1, hv + 0.1)
            lote = h['lote'] and pol[lotes.index(h['lote'])].buffer(0.6)
            vx, vz = -math.sin(h['ang']), math.cos(h['ang'])
            for j in arv_segs.query(livre, 'intersects'):
                L = segs[int(j)][2]
                (x0, z0), (x1, z1) = L.coords
                if L.length < 0.05 or abs((x1 - x0) * vx + (z1 - z0) * vz) < 0.75 * L.length:
                    continue
                if lote and L.intersection(lote).length < 0.6 * L.length:
                    continue
                total['muros abertos na frente da loja'] += abre(int(j), livre)
        # e abre só onde a escada de fora passa
        if 'livre' in h:
            for j in arv_segs.query(h['livre'], 'intersects'):
                total['muros abertos na escada'] += abre(int(j), h['livre'])

    for n, s in adota.items():
        h = casas[n]
        a = arte(s['nome'], SUB[s['tipo']], DESENHO[s['tipo']], estilo_de(s['regiao'], s['tipo']), s['tipo'] in GRANDE)
        for q in itens[h['k']]:
            if q[0] == h['i'] and q[1] == L_PLACA:
                print('troca a placa', artes[q[2]]['nome'], '->', s['nome'], h['fach'], round(h['w'], 1), 'a', round(math.hypot(h['x'] - s['pos'][0], h['z'] - s['pos'][1])), 'm')
                q[2] = a

    # ---------------------------------------------------------------- placas em pé
    vias = [LineString(p) for p in _linhas(m)]
    arv_vias = STRtree(vias)
    avisos = []
    for s in sem_predio:
        x, z = s['pos']
        if s['tipo'] == 'cachoeira':
            continue  # a placa entra junto com a cachoeira (entrega 7)
        if s['tipo'] in EM_PE:
            sub, des = EM_PE[s['tipo']]
            est = 'oficial' if s['tipo'] in ('praca', 'quadra', 'cemiterio', 'campo', 'feira') else 'turismo'
        else:
            sub, des, est = SUB.get(s['tipo'], ''), DESENHO.get(s['tipo'], ''), estilo_de(s['regiao'], s['tipo'])
        a = arte(s['nome'], sub, des, est)
        p0 = Point(x, z)
        via = vias[int(arv_vias.nearest(p0))]
        q = via.interpolate(via.project(p0))
        ang0 = math.atan2(q.y - z, q.x - x)
        achou = None
        for raio in [0, 1, 2, 3, 4, 6, 8, 10, 13, 16, 20]:
            for j in range(16 if raio else 1):
                px, pz = x + raio * math.cos(ang0 + j * math.pi / 8), z + raio * math.sin(ang0 + j * math.pi / 8)
                q = via.interpolate(via.project(Point(px, pz)))
                dv = math.hypot(q.x - px, q.y - pz)
                if dv < 2:
                    continue
                ang = math.atan2(q.y - pz, q.x - px)
                P = affinity.rotate(box(px - 0.35, pz - 1.7, px + 0.35, pz + 1.7), math.degrees(ang), origin=(px, pz))
                if not toca(P) and not _proto(m, px, pz) and not _agua(m, P):
                    achou = (px, pz, ang, dv)
                    break
            if achou:
                break
        if not achou:
            avisos.append(s['nome'])
            continue
        if s['id'] in PLACA_FIXA:
            achou = PLACA_FIXA[s['id']]
        placas.append([round(achou[0], 1), round(achou[1], 1), round(achou[2], 3), a, 0])

    # totem de preços em cada posto
    for n, (s, a) in feito.items():
        if s['tipo'] != 'posto':
            continue
        h = casas[n]
        for u, v in ((h['d'] / 2 + 1.2, h['w'] / 2 - 0.8), (h['d'] / 2 + 1.2, -h['w'] / 2 + 0.8), (h['d'] / 2 - 0.4, h['w'] / 2 + 1.4), (h['d'] / 2 - 0.4, -h['w'] / 2 - 1.4)):
            P = planta(h, u - 0.4, u + 0.4, v - 0.9, v + 0.9)
            if not toca(P, n):
                p = P.centroid
                placas.append([round(p.x, 1), round(p.y, 1), round(h['ang'], 3), a, 1])
                break
        else:
            avisos.append('totem do ' + s['nome'])

    por_bloco = collections.defaultdict(list)
    for x, z, ang, a, t in placas:
        k = f'{int(x // B)},{int(z // B)}'
        por_bloco[k] += [round((x % B) * 10), round((z % B) * 10), round(ang * 1000), a, t]
    saida = dict(
        blocos={k: [q for it in sorted(v) for q in it] for k, v in sorted(itens.items())},
        placas=dict(sorted(por_bloco.items())),
        muros={k: dict(sorted(v.items())) for k, v in sorted(corta.items())},
        bandeiras=sorted(BANDEIRA), artes=[], extras={},
    )
    os.makedirs(os.path.join(AQUI, 'out'), exist_ok=True)
    json.dump(dict(artes=artes, bandeiras=[[k, BANDEIRA[k]] for k in sorted(BANDEIRA)], toldos=TOLDOS),
              open(os.path.join(AQUI, 'out', 'artes.json'), 'w'), ensure_ascii=False, indent=1)
    alvo = os.path.join(RAIZ, 'src/world/city/letreiros.json')
    if os.path.exists(alvo):
        velho = json.load(open(alvo))
        if len(velho.get('artes', [])) == len(artes):
            saida['artes'], saida['extras'] = velho['artes'], velho['extras']
    json.dump(saida, open(alvo, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(artes), 'placas diferentes;', sum(len(h['lojas']) for h in casas), 'nas fachadas;', len(placas), 'em pé;', len(feito), 'serviços com prédio')
    print(dict(total))
    print('sem lugar para a placa:', avisos or 'nenhum')
    print('arquivo do jogo:', os.path.getsize(alvo) // 1024, 'KB')


def _linhas(m):
    for v in m['vias']:
        p, x, z = [], 0, 0
        for i in range(0, len(v['pts']), 2):
            x, z = x + v['pts'][i], z + v['pts'][i + 1]
            p.append((x / 10, z / 10))
        yield p


def _proto(m, x, z):
    return any(x0 - 1 <= x <= x1 + 1 and z0 - 1 <= z <= z1 + 1 for x0, z0, x1, z1 in m['prototipo'])


_AGUA = None


def _agua(m, P):
    """A placa cairia dentro da água?"""
    global _AGUA
    if _AGUA is None:
        ps = []
        for a in m['aguas']:
            for aneis in a['a']:
                p, x, z = [], 0, 0
                for i in range(0, len(aneis[0]), 2):
                    x, z = x + aneis[0][i], z + aneis[0][i + 1]
                    p.append((x / 10, z / 10))
                fora = Polygon(p).buffer(0)
                ps.append(fora)
        for r in m['riachos']:
            ps.append(LineString([(q[1] / 10, q[2] / 10) for q in r['pts']]).buffer(r['largura'] / 2 + 2))
        _AGUA = unary_union(ps)
    return _AGUA.intersects(P)


if __name__ == '__main__':
    main()
