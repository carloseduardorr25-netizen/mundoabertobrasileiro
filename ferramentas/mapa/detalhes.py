"""Etapa 6: ficha de cada região (arquitetura, materiais, verde, cara) e biblioteca de materiais para o 3D."""
import kits

ORDEM = ['vilanova', 'morro', 'esperanca', 'residencial', 'palmeiras', 'alto', 'jardim', 'centro', 'praia',
         'publica', 'lagoa', 'rural', 'distrito', 'industrial', 'serra']

# materiais compartilhados: um material serve muitas cores (a cor vai em cada peça, não na textura)
MATERIAIS = [
    # id, nome, cor de referência, grupo
    ('reboco_pintado', 'Reboco pintado', '#e9c46a', 'parede'),
    ('reboco_cru', 'Reboco sem pintura', '#b9b3a6', 'parede'),
    ('tijolo', 'Tijolo à mostra', '#c2643d', 'parede'),
    ('azulejo', 'Azulejo de fachada', '#e4edf3', 'parede'),
    ('pastilha', 'Pastilha', '#d6e3c4', 'parede'),
    ('pedra', 'Pedra de fachada', '#b9ab93', 'parede'),
    ('cobogo', 'Cobogó', '#ebe4d4', 'parede'),
    ('caiacao', 'Parede caiada', '#f2efe6', 'parede'),
    ('madeira', 'Madeira', '#a87c52', 'parede'),
    ('placa_concreto', 'Muro de placa', '#cfcac0', 'parede'),
    ('chapa', 'Chapa de aço', '#7d848b', 'parede'),
    ('vidro', 'Vidro', '#a9cfe3', 'abertura'),
    ('vidro_escuro', 'Vidro escuro', '#3d4d58', 'abertura'),
    ('ferro_pintado', 'Ferro pintado (grade, portão)', '#5c6066', 'abertura'),
    ('porta_enrolar', 'Porta de enrolar', '#8e9399', 'abertura'),
    ('telha_ceramica', 'Telha de barro', '#b5542f', 'telhado'),
    ('fibrocimento', 'Fibrocimento', '#9a9a96', 'telhado'),
    ('laje', 'Laje de concreto', '#d9d4c7', 'telhado'),
    ('telha_metalica', 'Telha metálica', '#9aa3a8', 'telhado'),
    ('asfalto', 'Asfalto', '#5d5d5d', 'piso'),
    ('asfalto_velho', 'Asfalto remendado', '#6a6863', 'piso'),
    ('paralelepipedo', 'Paralelepípedo', '#8f8a80', 'piso'),
    ('cimento', 'Cimento com frisos', '#a9a59c', 'piso'),
    ('concreto', 'Pavimento de concreto', '#b3b0a8', 'piso'),
    ('terra', 'Terra (piçarra)', '#b36b43', 'piso'),
    ('areia', 'Areia', '#e3d3a8', 'piso'),
    ('pedra_portuguesa', 'Pedra portuguesa', '#2b2b2b', 'piso'),
    ('ladrilho', 'Ladrilho hidráulico', '#c9c3b6', 'piso'),
    ('bloquete', 'Bloquete', '#c4b49a', 'piso'),
    ('lajota', 'Lajota vermelha', '#b8644a', 'piso'),
    ('grama', 'Grama', '#8fbf6a', 'piso'),
    ('agua', 'Água', '#5fa8c9', 'piso'),
]

# ficha de cada região; o resumo da arquitetura sai das regras do kits.py para os dois ficarem iguais
FICHA = {
    'vilanova': dict(
        nome='Vila Nova', tipo='Popular · onde o jogo começa',
        paredes='Reboco pintado em cores fortes, tijolo à mostra, meio a meio (térreo pintado e andar de tijolo) ou azulejo na frente; metade das casas com barrado escuro de sujeira',
        telhados='Laje com caixa d\'água azul, telha de barro ou meia-água de fibrocimento; 1 laje em cada 3 com ferro esperando o próximo andar',
        rua='Paralelepípedo nas ruas principais (a Rua do Calçamento) e areia nas travessas',
        calcada='Cada casa faz a sua: altura, piso e degrau diferentes (cimento, lajota vermelha, cerâmica)',
        muros='Casas coladas sem recuo; portão de ferro de correr pintado; grade em 85% das janelas; cobogó em algumas',
        poste='Concreto a cada 34 m, fiação embolada, gatos, rolos de cabo, pipas e tênis pendurados no fio',
        verde='Castanhola, cajueiro, coqueiro e nim, uma árvore a cada 16 a 34 m',
        objetos='Orelhão, lixeira, pinturas de muro (vereador, "disk água e gás", aluga-se)',
        carros='Fusca, Kombi, carro popular e muita moto',
        cara='Verde-água, rosa, amarelo e tijolo; letreiros pintados à mão',
        cores=['#8fd3c1', '#f2b6c6', '#f0d26b', '#c2643d', '#5fb3c7'],
        noite='Luz laranja dos postes, janelas com luz de TV; bar e lan house abertos até tarde'),
    'morro': dict(
        nome='Vila do Morro', tipo='Popular · encosta',
        paredes='Tijolo à mostra em 1 de cada 3 casas, reboco pintado ou meio a meio; andares de cima quase sempre sem reboco',
        telhados='Laje com varal e caixa d\'água em 2 de cada 3 casas; o resto meia-água ou telha',
        rua='Ladeira de cimento com frisos, becos de 1,5 a 3 m e escadarias',
        calcada='Nenhuma: a porta dá direto no beco',
        muros='Quase sem muro; portões de ferro estreitos; escada por fora para o andar de cima',
        poste='Concreto com fiação embolada e gatos',
        verde='Mangueiras e bananeiras nos quintais; plantas em lata',
        objetos='Varal na laje, pipas e tênis no fio',
        carros='Só moto (mototáxi)',
        cara='Laranja-tijolo e cinza-reboco, casas empilhadas',
        cores=['#c2643d', '#b9b3a6', '#9fc3e6', '#f0d26b', '#3f78c9'],
        noite='Um mar de luzes amarelas na encosta'),
    'esperanca': dict(
        nome='Conjunto Esperança', tipo='Popular · conjunto habitacional',
        paredes='Casa-embrião de 6 × 7 m, bege; só 1 em cada 5 continua original',
        telhados='Telha de barro; quem subiu um andar fez laje ou telhado novo',
        rua='Asfalto velho com remendos, 10 m de largura',
        calcada='Estreita, cada lote com piso próprio',
        muros='Cada morador fez o seu muro: altura, cor e grade diferentes; garagem que virou comércio',
        poste='Concreto, fiação normal',
        verde='Nim, castanhola e cajueiro plantados pelos moradores',
        objetos='Pipas, lixeira, pinturas de muro',
        carros='Fusca, carro popular, moto',
        cara='A mesma planta de casa, nunca igual',
        cores=['#efe6d2', '#c9a0dc', '#5fb3c7', '#e89a9a', '#b8d98c'],
        noite='Luz laranja; a praça central iluminada'),
    'residencial': dict(
        nome='Bairro Residencial', tipo='Classe média',
        paredes='Reboco liso em tons claros; pedra na fachada em 1 de cada 5; cobogó na varanda',
        telhados='Telhado de 4 águas, de 2 águas ou platibanda reta',
        rua='Asfalto de 12 m com quebra-molas e placa com o nome da rua',
        calcada='Cimento com faixa de grama onde ficam as árvores',
        muros='Muro baixo com grade, muro de 2 m ou só grade; portão de garagem de correr ou basculante',
        poste='Concreto com transformador',
        verde='Oitis e fícus a cada 10 a 16 m, jardim na frente',
        objetos='Placa de rua, placa de quebra-molas',
        carros='Gol, Uno, sedã',
        cara='Bege, salmão, verde-claro e telha de barro',
        cores=['#f3ead7', '#f4e2c8', '#e6efd8', '#b5542f', '#2f6b32'],
        noite='Luz amarelada, garagens fechadas, rua silenciosa'),
    'palmeiras': dict(
        nome='Bairro das Palmeiras', tipo='Classe média · mais novo',
        paredes='Casas dos anos 90, reboco claro, sobrados geminados; pedra e cobogó em poucas',
        telhados='4 águas ou 2 águas com telha aparente',
        rua='Asfalto novo com faixa no meio',
        calcada='Cimento com faixa de grama',
        muros='Muro com grade e portão de garagem',
        poste='Concreto com fiação nova e arrumada',
        verde='Palmeiras em fila a cada 9 a 12 m; passeio ao longo do riacho',
        objetos='Placa de rua',
        carros='Carro popular, sedã',
        cara='Cores claras, telha aparente e palmeiras em fila',
        cores=['#f6f1e4', '#dfe8f0', '#e9dcc0', '#b5542f', '#5a9a45'],
        noite='Luz amarelada, rua do riacho iluminada'),
    'alto': dict(
        nome='Bairro Alto', tipo='Rico',
        paredes='Reboco liso claro, pedra, madeira no andar de cima e muito vidro',
        telhados='4 águas grande, caixote moderno ou neocolonial com arcos',
        rua='Asfalto novo, ruas curvas de 15 m em laços',
        calcada='Larga, com grama',
        muros='Muro de 2,8 m com cerca elétrica, grade alta ou mureta com vidro; portão automático de 5 m; guaritas',
        poste='Concreto com fiação organizada (3 fios)',
        verde='Palmeiras-imperiais, ipês amarelos e rosa, oitis e gramado',
        objetos='Guarita de segurança',
        carros='Caminhonete, sedã',
        cara='Branco, cinza, madeira e vidro escuro; rua silenciosa',
        cores=['#fbf8f2', '#dcd6cc', '#a87c52', '#3d4d58', '#f2c22e'],
        noite='Luz branca quente, jardins iluminados, rua vazia'),
    'jardim': dict(
        nome='Jardim das Flores', tipo='Rico · perto da praia',
        paredes='Casarões dos anos 70 e 80 e prédios de 8 a 15 andares (1 lote em cada 4 perto da praia)',
        telhados='4 águas, caixote ou neocolonial; prédios com caixa d\'água no topo',
        rua='Asfalto de 15 m',
        calcada='Larga, com floreiras',
        muros='Muro alto com grade decorada; portaria de prédio',
        poste='Concreto com fiação organizada',
        verde='Ipês amarelos e rosa e oitis; praça arborizada',
        objetos='Placa de rua',
        carros='Sedã, caminhonete',
        cara='Verde-escuro, branco e flores amarelas e rosa',
        cores=['#2f6b32', '#fbf8f2', '#f2c22e', '#e68bb3', '#efe7da'],
        noite='Janelas dos prédios acesas, praça com postes'),
    'centro': dict(
        nome='Centro', tipo='Comércio e serviços',
        paredes='Reboco pintado e pastilha; sobrados antigos com platibanda e frontão',
        telhados='Loja térrea, sobrado antigo ou prédio de 4 a 8 andares',
        rua='Asfalto com faixa amarela dupla, faixa de pedestre e semáforo; um calçadão',
        calcada='Ladrilho hidráulico; sem muro, lojas abertas para a calçada',
        muros='Porta de enrolar ou vitrine, placas grandes e toldos',
        poste='Concreto com muita fiação',
        verde='Pouco: fícus na praça da matriz',
        objetos='Orelhão, banca de revista, camelô, ponto de ônibus, lixeira',
        carros='Kombi de lotação, táxi, moto',
        cara='Placas coloridas por todo lado',
        cores=['#c0392b', '#1f6fb2', '#d68910', '#27864a', '#e8d5a9'],
        noite='Luz branca, letreiros acesos; quase tudo fecha às 19h'),
    'praia': dict(
        nome='Praia do Sol', tipo='Orla',
        paredes='Casas de veraneio brancas ou coloridas e pousadas de 2 a 3 andares',
        telhados='Telha de barro com beiral largo; barracas de palha ou lona',
        rua='Avenida Beira-Mar em asfalto',
        calcada='Calçadão de pedra portuguesa em ondas',
        muros='Mureta baixa; barracas abertas',
        poste='Luminária ornamental de 2 globos, sem fios',
        verde='Coqueiros e castanholas; vegetação de duna',
        objetos='Ponto de ônibus, lixeira, jangadas na areia',
        carros='Buggy, carro popular',
        cara='Azul do mar, areia e branco',
        cores=['#5fa8c9', '#e3d3a8', '#ffffff', '#f7d06b', '#2b2b2b'],
        noite='Calçadão iluminado e barracas com luz de festa'),
    'publica': dict(
        nome='Área Pública', tipo='Serviços e instituições',
        paredes='Prédios brancos com faixa colorida de cada órgão (azul na escola, verde no posto, azul-escuro na delegacia, vermelho nos bombeiros)',
        telhados='Laje com platibanda ou telha de barro',
        rua='Asfalto com faixa de pedestre',
        calcada='Cimento com meio-fio pintado de branco',
        muros='Grade verde, muro com pintura oficial, mastros de bandeira',
        poste='Concreto, fiação normal',
        verde='Oitis e nim; praça cívica',
        objetos='Mastro, ponto de ônibus, lixeira',
        carros='Viatura, carro popular',
        cara='Prédios brancos com faixas coloridas e letreiros oficiais',
        cores=['#f4f2ec', '#1f5fa0', '#2e9e5b', '#1f3f7a', '#c0392b'],
        noite='Bem iluminada; delegacia e bombeiros acesos a noite toda'),
    'lagoa': dict(
        nome='Lagoa da Messejana', tipo='Lazer, pesca e eventos',
        paredes='Quiosques de madeira e casas antigas da margem sul com azulejo e janelas de madeira',
        telhados='Quiosques de telha em 4 águas; palco de treliça',
        rua='Avenida da Lagoa em asfalto com ciclofaixa',
        calcada='Calçadão de bloquete',
        muros='Sem muro do lado da água',
        poste='Luminária ornamental',
        verde='Carnaúbas e coqueiros; aguapés na margem',
        objetos='Lixeira, pedalinhos, píeres',
        carros='Carro popular, moto',
        cara='Azul-esverdeado e madeira',
        cores=['#5fa8c9', '#8a5a35', '#2f6b5a', '#c4b49a', '#e4edf3'],
        noite='Quiosques acesos; palco nos fins de semana'),
    'rural': dict(
        nome='Zona Rural', tipo='Chácaras e produção',
        paredes='Casas caiadas com barrado vermelho e janelas de madeira',
        telhados='Telha de barro com alpendre',
        rua='Estrada de terra (piçarra) com sulcos',
        calcada='Nenhuma: mato na beira',
        muros='Cerca de estaca e arame; porteiras',
        poste='Madeira a cada 45 m, 2 fios',
        verde='Cajueiros, mangueiras, carnaúbas e roças',
        objetos='Porteira, caixa d\'água elevada',
        carros='Picape, carroça de burro',
        cara='Terra vermelha, verde e paredes caiadas',
        cores=['#b36b43', '#f2efe6', '#4f8a3d', '#b5674a', '#3f78c9'],
        noite='Escuro, poucas lâmpadas e céu estrelado'),
    'distrito': dict(
        nome='Distrito Industrial', tipo='Oficinas e depósitos',
        paredes='Reboco gasto, chapa e muro pichado',
        telhados='Fibrocimento e telha metálica',
        rua='Asfalto remendado, buracos e manchas de óleo',
        calcada='Quebrada',
        muros='Muro pichado, portão de chapa, pátios com sucata',
        poste='Concreto, fiação normal',
        verde='Mato nos terrenos baldios',
        objetos='Pilhas de pneus',
        carros='Caminhão, picape',
        cara='Cinza e amarelo de sinalização',
        cores=['#8e9399', '#f1c40f', '#c0392b', '#6a6863', '#cfc8b8'],
        noite='Luz laranja, oficinas fechadas'),
    'industrial': dict(
        nome='Zona Industrial', tipo='Fábricas e galpões',
        paredes='Galpões de 45 a 70 m, chapa e muro de placa de concreto com arame farpado',
        telhados='Telhado metálico em arco; chaminé em 2 de cada 5 galpões',
        rua='Pavimento de concreto de 16,4 m',
        calcada='Nenhuma ou só de um lado',
        muros='Muro de placa, guarita e balança',
        poste='Poste de 12 m com refletor',
        verde='Cinturão de árvores separando dos bairros',
        objetos='Caminhões parados',
        carros='Caminhões',
        cara='Cinza e azul de letreiro de fábrica',
        cores=['#9aa3a8', '#14466e', '#cfcac0', '#a35a3c', '#b3b0a8'],
        noite='Refletores e turno da madrugada'),
    'serra': dict(
        nome='Serra do Mirante', tipo='Natural · mirante',
        paredes='Só a casa do vigia, a barraca de lanche, o mirante e a torre de antena',
        telhados='Telha de barro e fibrocimento',
        rua='Estrada estreita de asfalto velho com mureta e refletores vermelhos; trilhas de terra',
        calcada='Nenhuma',
        muros='Mureta de concreto na beira da estrada',
        poste='Madeira, 2 fios',
        verde='Mata fechada de vários verdes e pedras',
        objetos='Mirante com guarda-corpo, cachoeira',
        carros='Picape',
        cara='Verde-escuro e rocha; à noite, a luz vermelha da antena',
        cores=['#2f5d2a', '#4a7d36', '#8d8a83', '#d8d4cc', '#e74c3c'],
        noite='Muito escuro; só a luz vermelha da antena'),
}


def pct(p):
    return f'{round(p * 100)}%'


NOME_OPCAO = {
    'laje': 'laje', 'colonial': 'telha de barro', 'meia_agua': 'meia-água', 'quatro_aguas': '4 águas',
    'platibanda': 'platibanda', 'caixote': 'caixote', 'neocolonial': 'neocolonial',
    'casa': 'casa', 'casa_garagem': 'casa com garagem', 'comercio': 'comércio', 'portao': 'portão',
    'pintado': 'pintado', 'tijolo': 'tijolo', 'meio': 'meio a meio', 'azulejo': 'azulejo', 'pedra': 'pedra',
    'cobogo': 'cobogó', 'original': 'original', 'muro': 'só muro', 'garagem': 'garagem', 'andar': 'andar de cima',
    'puxadinho': 'puxadinho com comércio',
    'loja_terrea': 'loja térrea', 'sobrado_antigo': 'sobrado antigo', 'predio': 'prédio de 4 a 8 andares',
    'veraneio': 'casa de veraneio', 'pousada': 'pousada', 'barraca': 'barraca',
    'casa_alpendre': 'casa de alpendre', 'casa_farinha': 'casa de farinha', 'venda': 'venda',
    'oficina': 'oficina', 'galpao': 'galpão', 'ferro_velho': 'ferro-velho (um só)',
    'escola': 'escola', 'posto': 'posto de saúde', 'delegacia': 'delegacia', 'igreja': 'igreja',
    'bombeiros': 'bombeiros', 'quiosque': 'quiosque', 'casa_antiga': 'casa antiga', 'palco': 'palco',
    'mata': 'mata', 'barraca_serra': 'barraca de lanche', 'vigia': 'casa do vigia',
}


def regras(regiao):
    """Lista de (escolha, [(opção, %)]) a partir do kits.KITS."""
    k = kits.KITS[regiao]
    out = []
    rot = [('andares', 'Andares'), ('telhado', 'Telhado'), ('terreo', 'Térreo'), ('acabamento', 'Acabamento'),
           ('estado', 'Como o morador mudou'), ('tipo', 'Tipo de prédio')]
    for chave, nome in rot:
        if chave not in k:
            continue
        tot = sum(k[chave].values())
        ops = []
        for o, p in k[chave].items():
            rot_o = f'{o} {"andar" if o == 1 else "andares"}' if chave == 'andares' else NOME_OPCAO.get(o, o)
            ops.append((rot_o, round(100 * p / tot)))
        out.append((nome, ops))
    lo, hi = kits.LOTE_FRENTE[regiao]
    out.append(('Frente do lote', [(f'{lo:g} a {hi:g} m' if lo != hi else f'{lo:g} m', 100)]))
    return out


def combinacoes(regiao):
    """Quantas fachadas diferentes as escolhas principais dão (sem contar posição de janelas, objetos e idade)."""
    k = kits.KITS[regiao]
    n = 1
    for chave in ('andares', 'telhado', 'terreo', 'acabamento', 'estado', 'tipo'):
        if chave in k:
            n *= len(k[chave])
    cl = k['classe']
    if cl == 'popular':
        n *= len(kits.PALETA['popular']) ** 2 * 2 ** 9      # 2 cores e 9 acréscimos sim ou não
    elif cl == 'conjunto':
        n *= len(kits.PALETA['popular']) * 5 * 3             # cor, cor do muro e portão
    elif cl == 'media':
        n *= len(kits.PALETA['media']) * 4 * 2 * 2 * 2 * 3   # cor, muro, portão, varanda, árvore, cor do muro
    elif cl == 'rica':
        n *= 3 * len(kits.PALETA['rica']) * 4 * 2 * 3        # acabamento, cor, muro, palmeira, portão
    else:
        n *= max(len(v) for v in kits.PALETA.values() if v) * 4
    return n


if __name__ == '__main__':
    for r in ORDEM:
        print(r, f'{combinacoes(r):,}'.replace(',', '.'), regras(r)[:2])
