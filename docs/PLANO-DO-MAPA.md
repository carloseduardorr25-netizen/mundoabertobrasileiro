# Bairro Real: plano do mapa

> Documento de planejamento do mapa novo, feito a partir da imagem de referência "Bairro 2000 – Mapa Completo – Versão 2.0".
> Versão 2.0, dezembro de 2026. **Plano aprovado. As 8 entregas estão prontas e aprovadas.**

O plano tem duas partes:

- **A página do plano**, com o mapa interativo, as fachadas e as fichas de cada região. O código dela está em [`docs/plano-mapa/`](plano-mapa/). Para abrir no computador, sirva a pasta por HTTP, por exemplo com `python3 -m http.server`, porque o mapa é carregado com `fetch`.
- **O arquivo da cidade**, de onde sai o mapa do jogo. Está em [`docs/mapa/`](mapa/), e o programa que o gera está em [`ferramentas/mapa/`](../ferramentas/mapa/README.md).

**Regra principal:** um mapa que pareça uma cidade brasileira de verdade, e não um conjunto de cenários repetidos.

---

## Decisões

| Tema | Decisão |
|---|---|
| Tamanho | **Compacto: 3,0 × 2,0 km**, com a área urbana de cerca de 2,4 × 1,5 km dentro de um anel viário |
| Começo do jogo | **Vila Nova**, a área pobre. O que já existe no jogo entra lá sem mudar de forma e serve de base para as casas populares |
| Nome do jogo | **Bairro Real** |
| Lugares novos | Hospital (UPA), salão, fliperama, locadora, terminal de ônibus, lotérica, cemitério e igreja evangélica |
| Escala | **1 unidade = 1 m**. Eixos: x para leste, z para sul, y para cima |
| Visual | **O mais realista possível**, dentro do limite do celular |
| Ilha da lagoa | **Sem passarela.** Chega-se de pedalinho, barquinho, lancha ou helicóptero, que entram junto com os veículos (3b) |
| Veículos | **Feitos do zero em código** na 3b, com **nomes parecidos, mas inventados**. Já são assim o Fusquete e as dez de duas rodas; o modelo 3D dos carros da avenida fica só até o Unico |
| Caminhões | Dois: um pequeno, tipo HR, e um grande |

---

## Etapa 1: análise da referência

A imagem é uma boa **planta de zoneamento**, mas não é um desenho em escala.

**O que ela acerta**

- O zoneamento é de cidade brasileira de verdade:
  - os ricos ficam perto da praia e da lagoa;
  - os populares, perto da serra e das indústrias;
  - o Centro fica no meio;
  - a indústria pesada fica na borda, com saída para o anel.
- Nenhuma rua termina na borda: um anel viário fechado, as avenidas e as rotatórias ligam tudo.
- Há limites naturais em todos os lados:
  - mata ao norte, a oeste e ao sul;
  - serra a noroeste;
  - mar a leste;
  - cachoeiras a oeste e ao sul.
- Os bairros têm tecidos diferentes:
  - grade regular (Residencial, Centro);
  - ruas curvas (Bairro Alto, Jardim das Flores);
  - malha densa e irregular (Vila do Morro, Vila Nova);
  - lotes enormes (indústrias) e chácaras.

**Problemas encontrados**

- **A barra de escala não é linear.** Os trechos de 250 m têm cerca de 48 px; os de 500 m, cerca de 55 px.
- **A caixa de informações não bate com o desenho.** Com 5,2 × 3,6 km, cada pixel teria 3,7 m, e uma casa desenhada teria 55 m de frente. As "44 construções" são os tipos da legenda, não a quantidade de prédios.
- **O campo e a quadra têm o mesmo tamanho** na imagem. No real, o campo tem 100 × 64 m e a quadra, 40 × 20 m.
- **Casas e prédios são ícones**, grandes demais para as ruas. Por isso a escala foi medida pelos quarteirões.
- **A Vila do Morro não tem ruas.** Ela ganhou uma ladeira, becos e escadarias.
- **Faltavam lugares na legenda.** Eles entraram pela decisão sobre lugares novos.

## Etapa 2: escala real

- **Leitura da imagem:** 1 px ≈ 1,74 m, medindo pelos quarteirões. A conversão está em `base.py`: `X = 300 + (px − 25) × 1,727` e `Z = 250 + (py − 40) × 1,754`.
- **Território:** 3,0 × 2,0 km, com mata, serra e mar em volta. A área urbana fica dentro do anel.
- **Medidas:** larguras de rua de padrões brasileiros, com faixa de 3,0 a 3,7 m e calçada com pelo menos 1,20 m livres pela NBR 9050.
- **Lotes:** seguem a Lei 6.766/1979, com mínimo de 125 m² e 5 m de frente. Nas áreas de autoconstrução de 2004 isso nem sempre era respeitado, e o mapa mostra isso.

**Tipos de rua** (largura total, de muro a muro):

| Tipo | Largura | Velocidade | No mapa |
|---|---|---|---|
| Av. Beira-Mar | 30,6 m | 50 km/h | 0,85 km |
| Avenida comercial | 28,0 m | 50 km/h | 2,16 km |
| Anel viário | 26,0 m | 60 km/h | 5,88 km |
| Avenida de bairro | 18,0 m | 40 km/h | 6,33 km |
| Via industrial | 16,4 m | 40 km/h | 4,29 km |
| Rua do Centro | 16,0 m | 30 km/h | 2,66 km |
| Avenida da Lagoa | 15,5 m | 40 km/h | 1,35 km |
| Rua arborizada de alto padrão | 15,0 m | 30 km/h | 6,73 km |
| Rua de calçamento | 13,0 m | 30 km/h | 1,70 km |
| Rua residencial | 12,0 m | 30 km/h | 9,99 km |
| Rua de conjunto | 10,0 m | 30 km/h | 3,15 km |
| Estrada de terra | 8,0 m | 30 km/h | 1,32 km |
| Calçadão (só pedestres) | 8,0 m | a pé | 2,19 km |
| Rua popular estreita | 7,5 m | 20 km/h | 2,81 km |
| Estrada da serra | 7,0 m | 30 km/h | 0,98 km |
| Ladeira do morro | 5,3 m | 20 km/h | 3,87 km |
| Caminho calçado (ilha da lagoa) | 3,4 m | a pé | 0,08 km |
| Beco ou escadaria | 2,5 m | a pé | 7,84 km |
| Trilha | 1,8 m | a pé | 1,10 km |

**Alturas e detalhes**

| Elemento | Medida |
|---|---|
| Meio-fio | 0,15 m (já no jogo) |
| Calçada alta de rua popular | 0,30 a 0,60 m, com degraus (o jogo usa 0,45 m) |
| Degrau | 0,17 m de altura × 0,30 m de piso |
| Andar de casa | 2,8 a 3,0 m |
| Térreo comercial | 4,0 a 4,5 m |
| Muro | 1,5 a 2,0 m (popular); 2,0 a 2,2 m (médio); 2,5 a 3,0 m com cerca elétrica (rico) |
| Poste | 9 a 11 m de altura, a cada 30 a 40 m |
| Galpão | 8 a 12 m de altura |

## Etapa 3: 15 regiões

Cada região tem rua, casa, muro, poste, árvore e comércio próprios, e um marco que se reconhece de longe.

| # | Região | Tipo | Cara | Marco |
|---|---|---|---|---|
| 1 | Serra do Mirante | Natural, mirante | Verde-escuro e rocha; à noite, a luz vermelha da antena | A antena, visível de todo o mapa |
| 2 | Vila do Morro | Popular, encosta | Laranja-tijolo e cinza-reboco, casas empilhadas | A escadaria principal com a igreja no topo |
| 3 | Bairro Alto | Rico | Branco, cinza, madeira e vidro escuro; rua silenciosa | O lago com as mansões em volta |
| 4 | Praia do Sol | Orla | Azul do mar, areia e branco | O píer |
| 5 | Vila Nova | Popular, onde o jogo começa | Verde-água, rosa, amarelo e tijolo; letreiros pintados à mão | A avenida comercial que já está no jogo |
| 6 | Bairro Residencial | Classe média | Bege, salmão, verde-claro e telha de barro | A praça com parquinho |
| 7 | Jardim das Flores | Rico, perto da praia | Verde-escuro, branco e flores amarelas e rosa | Os prédios altos da beira-mar |
| 8 | Centro | Comércio e serviços | Placas coloridas por todo lado | O shopping |
| 9 | Distrito Industrial | Oficinas e depósitos | Cinza e amarelo de sinalização | O ferro-velho |
| 10 | Área Pública | Serviços e instituições | Prédios brancos com faixas coloridas e letreiros oficiais | O campo de futebol |
| 11 | Conjunto Esperança | Popular, conjunto habitacional | A mesma planta de casa, nunca igual | A praça central do conjunto |
| 12 | Bairro das Palmeiras | Classe média, mais novo | Cores claras, telha aparente e palmeiras em fila | O riacho com a ponte |
| 13 | Lagoa da Messejana | Lazer, pesca e eventos | Azul-esverdeado e madeira | A ilha com o restaurante no meio da lagoa |
| 14 | Zona Rural | Chácaras e produção | Terra vermelha, verde e paredes caiadas | A caixa d'água |
| 15 | Zona Industrial | Fábricas e galpões | Cinza e azul de letreiro de fábrica | A chaminé |

## Etapa 4: planejamento urbano

| Item | Total |
|---|---|
| Ruas, becos e trilhas | **65,3 km**, dos quais 54,1 km são para carro |
| Quarteirões | 254 |
| Lotes | 5.672, dos quais 596 ficam no miolo dos quarteirões da Vila Nova e do Morro, com a frente para um beco |
| Rede de ruas | Uma só: dá para ir de qualquer rua, beco ou trilha a qualquer outra. As pontas sem saída são as 2 trilhas que terminam nas cachoeiras, o beco que acaba na praça e o cais. Só os caminhos da ilha ficam fora da rede, de propósito |
| Cruzamentos | 13 rotatórias, 26 semáforos e 26 preferenciais |
| Miolos de quarteirão | 179: 112 quintais, 31 pátios, 18 bosques, 9 estacionamentos e 9 roças |

**Cada região tem um desenho de rua**

| Região | Desenho |
|---|---|
| Vila Nova | Grade torta de quarteirões compridos, com ruas de areia e, no miolo, becos de 2,5 m com casas dos dois lados |
| Vila do Morro | Ruas que seguem as curvas de nível, ligadas por becos, escadarias e ladeiras |
| Bairro Alto | Ruas em laço que saem e voltam para as avenidas, com um lago no meio de um dos laços |
| Jardim das Flores | Anel em volta da praça das flores, com 6 ruas em raio |
| Conjunto Esperança | Grade regular, com quarteirões de 52 × 125 m |
| Centro | Grade de quarteirões entre duas avenidas comerciais, com o Calçadão da Matriz |
| Bairro das Palmeiras | Ruas curvas num oval ao longo do riacho |
| Serra do Mirante | Estrada de 850 m com 3 curvas fechadas até o mirante, e trilhas para as cachoeiras |
| Zona Rural | Três estradas de terra entre chácaras e roças |
| Zona Industrial | Grade larga de vias para caminhão, com lotes de 70 × 85 m |

**Toda casa tem por onde entrar e sair**

- Nos bairros populares, o miolo largo do quarteirão ganha um ou mais becos que o atravessam de rua a rua. As casas de dentro ficam dos dois lados, com a porta para o beco.
- Miolo estreito demais vira quintal murado.
- O gerador confere tudo no fim. Hoje dá **zero casa sem saída para a rua ou beco** e **zero casa em cima de outra**; antes da revisão eram 476 e 45.

**Lotes do tamanho de cada bairro**

| Região | Lotes | Frente × fundo típicos | Área típica |
|---|---|---|---|
| Vila Nova | 1.379 (229 no miolo) | 6,8 × 18,0 m | 108 m² |
| Vila do Morro | 1.744 (367 no miolo) | 6,8 × 14,0 m | 73 m² |
| Conjunto Esperança | 527 | 9,2 × 20,0 m | 182 m² |
| Bairro Residencial | 584 | 10,8 × 27,0 m | 265 m² |
| Bairro das Palmeiras | 472 | 11,7 × 21,9 m | 238 m² |
| Centro | 343 | 11,4 × 38,0 m | 407 m² |
| Praia do Sol | 88 | 12,6 × 20,2 m | 238 m² |
| Bairro Alto | 189 | 28,7 × 40,1 m | 921 m² |
| Jardim das Flores | 175 | 26,6 × 35,7 m | 761 m² |
| Área Pública | 64 | 64,5 × 53,4 m | 3.353 m² |
| Distrito Industrial | 23 | 71,3 × 70,0 m | 4.060 m² |
| Zona Rural | 38 | 76,2 × 67,2 m | 3.931 m² |
| Zona Industrial | 46 | 71,5 × 86,5 m | 6.000 m² |

## Etapa 5: distribuição das construções

**141 serviços e marcos**

| Grupo | Total | O que tem |
|---|---|---|
| Comércio | 83 | 16 bodegas e mercadinhos, 11 bares, 9 padarias, 7 salões, 5 farmácias, 4 restaurantes (um na ilha da lagoa), 3 lan houses, 3 hotéis e pousadas, 2 supermercados, 2 lojas de roupa, 2 de calçados, 2 de variedades, 2 de eletrônicos, 2 lotéricas, 2 sorveterias, 2 açougues, 2 lojas de material de construção, 2 pizzarias, 2 depósitos, 1 shopping, 1 papelaria e 1 feira livre |
| Serviços públicos e igrejas | 26 | 6 escolas, 6 igrejas evangélicas, 3 praças, 3 igrejas católicas, 3 postos de saúde, 1 terminal de ônibus, 1 hospital (UPA), 1 delegacia, 1 quartel de bombeiros e 1 cemitério |
| Lazer | 13 | 2 locadoras, 2 campos de futebol, 2 quadras, 2 cachoeiras, 1 fliperama, 1 palco da lagoa, 1 mirante, 1 cais com pedalinhos e 1 píer na praia |
| Carro e moto | 9 | 3 borracharias, 3 postos de combustível e 3 oficinas |
| Trabalho pesado | 7 | 6 fábricas e 1 casa de farinha |
| Marcos | 3 | A casa do protagonista, a caixa d'água e o cruzeiro do morro |

**Quanto cada casa anda até o serviço** (em linha reta):

| Serviço | Distância | Casas atendidas |
|---|---|---|
| Bodega ou mercadinho | até 400 m | 99% |
| Padaria | até 500 m | 98% |
| Farmácia | até 800 m | 98% |
| Escola | até 800 m | 99% |
| Posto de saúde | até 1.200 m | 100% |
| Praça ou campo | até 600 m | 89% |
| Parada de ônibus | até 400 m | 98% |

**Linhas de ônibus** (47 paradas no total)

| Linha | Trajeto | Tamanho | Paradas | Volta |
|---|---|---|---|---|
| 101 | Vila Nova / Centro / Praia | 3,1 km | 9 | 13 min |
| 202 | Morro / Centro / Lagoa | 2,5 km | 7 | 10 min |
| 303 | Esperança / Centro / Palmeiras | 3,4 km | 9 | 14 min |
| 400 | Circular do Anel | 8,8 km | 24 | 36 min |

Uma volta da 400 leva 36 minutos reais. Por isso o passageiro pode pular a viagem: a tela escurece, o relógio anda o tempo do trajeto e ele desce na parada escolhida.

**Onde o jogo atual entra.** Tudo o que já existe vai para a Vila Nova sem mudar de forma: `X = x_jogo + 800` e `Z = z_jogo + 853,4`.

| O que já existe | No jogo | Na cidade |
|---|---|---|
| Avenida (Av. Sete de Setembro) | z = 0 | Z = 853,4 |
| Rua do Calçamento | x = 0 | X = 800 |
| Lojas da avenida, do fliperama à bodega | x de −50 a +42 | X de 750 a 842 |
| Casa do protagonista (esquina, lado oeste) | x de −16,5 a −6,5 | X de 783,5 a 793,5 |
| Campinho de areia (centro) | x = −70 | X = 730 |
| Semáforo da avenida com a Rua do Calçamento | (0, 0) | (800; 853,4) |

O início do jogo é a porta da casa do protagonista, em (788,5; 873,4).

**A ilha da lagoa.** Tem 136 × 110 m (uns 11.700 m²), com o restaurante por fora, os caminhos, coqueiros e um píer. Na margem norte fica o Cais da Lagoa, de onde vão sair os barcos. Sobram pelo menos 38 m de água até a margem.

## Etapa 6: detalhamento regional

Nenhuma casa é desenhada uma a uma, e nenhuma é cópia de outra com outra cor. Cada prédio sai de um sorteio com as regras da sua região, e o programa confere a casa do lado.

**As regras**

1. **Escolhas independentes.** Cada casa sorteia, uma por uma:
   - a largura do lote e os andares;
   - o telhado, o uso do térreo, o acabamento e a cor de cada andar;
   - janelas, grade, varanda e escada de fora;
   - caixa d'água e antena;
   - muro, portão, cobogó e pintura de muro.
2. **Regra do vizinho.** No máximo 2 das 4 escolhas principais podem ser iguais às da casa ao lado, e nunca a mesma cor. Em 3.920 pares de vizinhos, só 2 ficaram fora.
3. **Pesos de cada região.** A mesma peça aparece com frequência diferente em cada lugar. A laje está em 55% das casas da Vila Nova e em 65% do Morro.
4. **Idade.** Casas velhas ganham sujeira de baixo para cima, reboco gasto e pichação; as novas saem limpas.
5. **Marcos feitos à mão.** Estes não são sorteados:
   - a igreja do morro, o shopping, o ferro-velho e o píer;
   - a torre de antena e a caixa d'água da zona rural;
   - os prédios do jogo atual.

**Ficha de cada região**

| Região | Paredes | Telhados | Rua e calçada | Árvores |
|---|---|---|---|---|
| Vila Nova | Reboco em cores fortes, tijolo à mostra, meio a meio ou azulejo; barrado de sujeira em metade | Laje com caixa d'água azul, telha de barro ou meia-água; 1 laje em 3 com ferro esperando o próximo andar | Paralelepípedo nas principais e areia nas travessas; cada casa faz a sua calçada | Castanhola, cajueiro, coqueiro e nim |
| Vila do Morro | Tijolo à mostra em 1 de cada 3; andares de cima quase sempre sem reboco | Laje com varal e caixa d'água em 2 de cada 3 | Ladeira de cimento com frisos, becos e escadarias; sem calçada | Mangueira e bananeira nos quintais; plantas em lata |
| Conjunto Esperança | Casa-embrião de 6 × 7 m, bege; só 1 em 5 continua original | Telha de barro; quem subiu fez laje ou telhado novo | Asfalto velho com remendos, 10 m; calçada estreita | Nim, castanhola e cajueiro dos moradores |
| Bairro Residencial | Reboco liso em tons claros; pedra em 1 de cada 5; cobogó na varanda | 4 águas, 2 águas ou platibanda | Asfalto de 12 m com quebra-molas; calçada com faixa de grama | Oitis e fícus a cada 10 a 16 m |
| Bairro das Palmeiras | Casas dos anos 90, sobrados geminados | 4 ou 2 águas com telha aparente | Asfalto novo com faixa no meio | Palmeiras em fila; passeio no riacho |
| Bairro Alto | Reboco liso claro, pedra, madeira e muito vidro | 4 águas grande, caixote moderno ou neocolonial | Ruas curvas de 15 m; calçada larga com grama | Palmeiras-imperiais, ipês e gramado |
| Jardim das Flores | Casarões dos anos 70 e 80 e prédios de 8 a 15 andares perto da praia | 4 águas, caixote ou neocolonial | Asfalto de 15 m; calçada com floreiras | Ipês amarelos e rosa, oitis |
| Centro | Reboco pintado e pastilha; sobrados antigos com platibanda | Loja térrea, sobrado antigo ou prédio de 4 a 8 andares | Faixa amarela dupla, semáforo e um calçadão; ladrilho hidráulico | Fícus na praça da matriz |
| Praia do Sol | Casas de veraneio e pousadas de 2 ou 3 andares | Telha com beiral largo; barracas de palha | Beira-Mar com calçadão de pedra portuguesa em ondas | Coqueiros, castanholas e duna |
| Área Pública | Prédios brancos com a faixa de cor de cada órgão | Laje com platibanda ou telha de barro | Faixa de pedestre; meio-fio pintado de branco | Oitis e nim; praça cívica |
| Lagoa da Messejana | Quiosques de madeira e casas antigas com azulejo | Quiosques de 4 águas; palco de treliça | Av. da Lagoa com ciclofaixa; calçadão de bloquete | Carnaúbas, coqueiros e aguapés |
| Zona Rural | Casas caiadas com barrado vermelho | Telha de barro com alpendre | Estrada de piçarra com sulcos; mato na beira | Cajueiros, mangueiras, carnaúbas e roças |
| Distrito Industrial | Reboco gasto, chapa e muro pichado | Fibrocimento e telha metálica | Asfalto remendado com óleo; calçada quebrada | Mato nos terrenos baldios |
| Zona Industrial | Galpões de 45 a 70 m e muro de placa | Metálico em arco; chaminé em 2 de cada 5 | Concreto de 16,4 m | Cinturão de árvores |
| Serra do Mirante | Casa do vigia, barraca, mirante e antena | Telha de barro e fibrocimento | Asfalto velho com mureta e refletores; trilhas | Mata fechada e pedras |

A ficha completa de cada região (muros, postes, objetos da rua, carros e luz à noite) e os 32 materiais estão em `ferramentas/mapa/detalhes.py` e na página do plano.

## Etapa 7: preparação para o 3D

A cidade vira um arquivo dividido em blocos de 250 m.

| Arquivo | Tamanho | O que guarda |
|---|---|---|
| `docs/mapa/cidade.json` | 2,6 MB (383 KB compactado) | Ruas, cruzamentos, quarteirões, lotes com o prédio de cada um, serviços, ônibus, natureza, regiões, materiais, kits e índice dos blocos |
| `docs/mapa/relevo.bin` | 236 KB | Alturas em grade de 10 m (301 × 201), de 4,0 m a 119,5 m |
| `public/mapa/cidade.json` | 751 KB | O que o jogo carrega: chão, ruas, casas, muros, árvores, postes e fios de cada bloco, já compactados |

Ao todo são 96 blocos de 250 × 250 m, e 62 deles têm construção. O formato de cada parte está descrito em [`ferramentas/mapa/README.md`](../ferramentas/mapa/README.md).

O programa confere os 6.246 contornos de lotes, quarteirões, regiões e serviços: nenhum se cruza, então o chão sai sem buracos.

**Como roda no celular**

| Item | Como funciona |
|---|---|
| Blocos | O jogo carrega só os blocos a até 375 m do jogador (500 m no computador). O resto some na neblina. Voando alto, a neblina abre e a cidade carrega mais longe |
| Detalhe por distância | Até 120 m (220 m no computador): janelas, portas, grades, muros, portões e postes. Fios até 110 m (160 m). Mais longe fica a casa com a cor, o telhado e a textura da parede |
| Peças juntas | Casas, muros, árvores e troncos de um bloco são desenhados de uma vez. Gente, móveis e lojas do começo também |
| Interiores | Só são desenhados quando dá para ver o cômodo |
| Veículos | Quatro versões de cada um: o desenho inteiro só bem de perto e três mais leves conforme a câmera se afasta |
| Colisão | Chão a até 150 m do jogador; casas, muros, árvores e postes a até 92 m |
| Sombra | Do sol, a até 34 m no celular (48 m no computador) |
| Luz da noite | Um mapa de luz da cidade inteira no lugar de lâmpadas de verdade |
| Sem travadinhas | Tudo o que a placa de vídeo precisa preparar fica pronto na tela de carregar. Nada é preparado no meio do jogo, nem ao anoitecer |
| Dentro do aplicativo | A página não deixa o jogo buscar nada de fora. Tudo vem em arquivos dela mesma, e o teste `regras.cjs` abre o jogo com as mesmas regras |
| Telas pequenas | Num celular deitado, dentro do aplicativo sobram uns 809 × 317 pontos para o jogo. O teste `telas.cjs` confere que nada se cobre nesse e em outros tamanhos |
| Limite no celular | Até **150 peças desenhadas e 300 mil triângulos** na tela |
| Meta | 30 quadros por segundo num celular intermediário e 60 no computador. O medidor do MENU mostra a velocidade real |

**Peso medido no modo celular** (o pior de 4 direções)

| Lugar | Antes da revisão | Agora |
|---|---|---|
| Rua da casa | 390 peças / 618 mil | 95 / 248 mil |
| Calçada da casa | 408 / 643 mil | 118 / 271 mil |
| Dentro da casa | 432 / 598 mil | 124 / 243 mil |
| Frente da bodega | 451 / 629 mil | 118 / 269 mil |
| Frente da padaria | 407 / 630 mil | 109 / 282 mil |
| Dentro da padaria | 365 / 586 mil | 114 / 285 mil |
| Praça | 365 / 637 mil | 99 / 262 mil |
| Avenida | 374 / 571 mil | 86 / 269 mil |
| Outra rua da Vila Nova | 145 / 333 mil | 74 / 277 mil |
| Beira da lagoa | 78 / 211 mil | 56 / 151 mil |

O teste `limite.cjs` mede mais 40 ruas espalhadas pela cidade, e nenhuma passa do limite.

**Terreno, ruas e lotes no 3D**

- Toda rua fica plana de um lado ao outro. A rampa máxima é de 6% nas avenidas e de 18% na ladeira do morro.
- Cada lote vira um platô na altura da calçada: o quintal é plano, e a base da casa e o muro descem até o terreno mais baixo.
- Nas ladeiras e nos becos inclinados, a porta fica na altura do chão em frente a ela.
- No morro, becos e escadarias vencem o desnível entre uma rua e outra.
- Os 141 serviços e as casas do jogo atual vão ter porta e interior. As outras casas são de fachada.

## Ordem da construção: 8 entregas, todas jogáveis

| Entrega | O que é | Situação |
|---|---|---|
| 1 | Terreno e ruas | Pronta e revisada |
| 2 | Lotes, casas, árvores e postes | Pronta e revisada |
| 3a | Casa, bodega, padaria e lojas dentro da Vila Nova | Pronta |
| 3b | 29 veículos feitos em código | Pronta e aprovada |
| 4 | Varandas, letreiros e escadas de fora | Pronta e aprovada |
| 5 | Trânsito e ônibus | Pronta e aprovada |
| 6 | Serviços e moradores | Pronta e aprovada |
| 7 | Natureza | Pronta e aprovada |
| 8 | Marcos e acabamento | Pronta e aprovada |

### 1. Terreno e ruas (pronta)

- **O que tem:** o relevo e todas as ruas da cidade, em blocos de 250 m, com minimapa.
- **Teste:** as 104 ruas de carro com mais de 120 m foram percorridas de ponta a ponta sem cair nem travar.
- **Voo** (tecla V ou botão das asas): Espaço ou a seta para cima sobe, Shift ou a seta para baixo desce, V ou o mesmo botão pousa.
- **Mapa grande** (tecla M ou tocar no minimapa): arrastar, pinça ou rodinha, nomes das ruas e dos bairros, marcar um ponto e "Voar até aqui".
- **Pontes:** as 8 ruas que cruzam riacho passam por **pontes de asfalto** com mureta e calçada, e o riacho corre por baixo. A Rua dos Açaís ganhou um **bueiro**.
- **Encontros de rua:** são uma peça só, sem mato nem areia no asfalto.
- **Rotatórias:** as 13 têm ilha com coqueiros, ilhas de entrada e faixa de "dê a preferência", num patamar plano.
- **Praia:** só areia da Av. Beira-Mar até o mar, e 40 m mais larga.

### 2. Lotes, casas, árvores e postes (pronta)

- **O que tem:** 5.155 casas e prédios (43 deles de serviços, como escola, posto, igreja e mercado), 5.514 árvores, 1.619 postes com fios, 141 km de muro e 4.100 portões.
- **De onde vem cada casa:** andares, cor, telhado e fachada saem do lote e do kit da região.
- **O gerador confere** que nenhuma casa ou muro encosta em rua, calçada, rotatória, cabeceira de ponte ou água, que nenhuma árvore fica no meio de um beco, trilha ou do calçadão da lagoa, e que nenhuma pista passa por cima de outra.
- **Colisão:** casas, muros, árvores e postes são sólidos, e a colisão é criada aos poucos para não dar tranco.

### Revisão das entregas 1 e 2 (pronta)

**Os 3 prints**

1. **Perto da casa.** Os terrenos vazios viraram bairro: casas, muros, árvores, postes e becos, com o campinho no meio e a Travessa do Campinho aberta. A casa, a bodega e a padaria não saíram do lugar.
2. **Ilha da lagoa.** Passou de 99 × 87 m para 136 × 110 m (quase o dobro da área), com margem lisa, coqueiros, píer e o restaurante por fora. A margem norte ganhou o cais.
3. **Casas sem acesso.** Os miolos ganharam becos, e toda casa tem saída.

**Os 3 ajustes depois da revisão** (fotos do jogo no computador)

1. **Calçadão da lagoa.** As árvores saíram de cima do calçadão e foram para o gramado, dos dois lados; na avenida da lagoa ficaram encostadas no meio-fio. As árvores de quintal que tapavam becos também saíram.
2. **Caixas d'água.** Nos prédios altos 90 caixas ficavam soltas no ar, ao lado da casa de máquinas. Agora todas ficam apoiadas na laje.
3. **Rua da Caixa d'Água Velha (Vila do Morro).** O cimento dela e o asfalto do Anel ficavam um em cima do outro e apareciam picotados. Onde uma rua ou beco entra de lado numa mais larga, a mais estreita agora termina certinha na beira da outra, na cidade toda.

**As melhorias**

| Melhoria | O que mudou |
|---|---|
| Peso perto da casa | Caiu para menos da metade (tabela da etapa 7) |
| Casas | Reboco, tijolo, telha, laje, grade, portão, muro e sujeira; porta na altura da rua nas ladeiras |
| Luz e céu | Nuvens, sombra menos preta e poste iluminando a parede |
| Árvores | Copas com folhas; coqueiro, carnaúba e bananeira com palha de verdade. Somem quando tapam o personagem |
| Salvar sozinho | Guarda dinheiro, emprego, aluguel, sacola, necessidades, veículos, lugar e hora, no aparelho e na internet |
| Câmera | Não gruda mais em poste, árvore nem gente |
| Fios | Finos, e somem de longe |
| Água | Ondas e reflexo na lagoa, nos riachos e no mar |
| Chão | Sem o degrau de 76 cm no Anel, quintais planos, ruas sem tombar de lado; o carro inclina com o chão |
| Menu e medidor | Botão MENU (ou Esc) com pausa, salvar e medidor da velocidade do jogo |
| Textos | Saíram "protótipo" e "Vila Verde" |

### 3a. O jogo atual dentro da Vila Nova (pronta)

Tudo o que já funciona passa a fazer parte da cidade, sem perder nada: a casa alugada com o aluguel, a bodega, a padaria com o trabalho e as lojas. O lugar de cada uma não muda.

O que foi feito:

| Parte | Como ficou |
|---|---|
| Casa, bodega e padaria | Mesmo lugar, mesmas funções. Piso, paredes, móveis e produtos refeitos, com a luz da lâmpada e da porta calculada em cada canto |
| Sete lojas da avenida | Antes, um desenho atrás da porta. Agora se entra andando, com dono, fregueses e uso: fliperama, bar, lan house, salão, farmácia, restaurante e locadora |
| Da rua | Pela porta aberta se vê o interior de verdade; de longe, uma foto dele. Os letreiros não somem mais quando vistos de lado |
| Mapa grande | Ícone e nome de todas as lojas |
| Jogo salvo | Corte de cabelo, filme alugado, tempo da lan house e recordes do fliperama |
| Peso no celular | De dentro, só é desenhada a parte da rua que aparece pelas portas e janelas (uns 40% a menos nas lojas) |

Ficam para depois: jogar de verdade nas máquinas e nos computadores, e emprego nessas lojas.

### 3b. Os 29 veículos

A lista de 23 tinha 22 nomes. Com um caminhão a mais, os 3 barcos, o helicóptero, o táxi e o jet ski, são 29.

| # | Veículo | Nome no jogo (ideia) | O que faz | Como consegue |
|---|---|---|---|---|
| 1 | Bicicleta simples | Magrela | Passeio | Inicial |
| 2 | Bicicleta padrão | Magrela 18 | Passeio, mais rápida | Melhoria |
| 3 | Bicicleta motorizada 25cc | Magrela Motor | Passeio sem cansar | Melhoria |
| 4 | Cinquentinha 50cc | Cinquentinha | Passeio | Compra |
| 5 | Pop 100 | Popinha 100 | Passeio | Compra |
| 6 | Moto 125cc | Titânia 125 | Passeio e entregas | Compra |
| 7 | Moto 150cc | Titânia 150 | Passeio e entregas | Compra |
| 8 | Moto 300cc, edição especial | Trovão 300 | Passeio | Compra rara |
| 9 | Fusca | Fusquete 1300 | Passeio | Compra |
| 10 | Uno | Unico 1.0 | Passeio | Compra |
| 11 | Kombi | Kombosa | Leva carga e gente | Compra |
| 12 | Opala 67 | Opalino 67 | Passeio | Compra |
| 13 | Gol Bolinha | Golaço Bolinha | Passeio | Compra |
| 14 | Carro da polícia | Viatura | Patrulha a cidade | Não se compra |
| 15 | Caminhão dos bombeiros | Bombeiros | Apaga fogo com o jato de água | Trabalho |
| 16 | Ambulância | Ambulância | Socorre | Trabalho |
| 17 | Caminhão pequeno, tipo HR | HT 100 | Frete e mudança | Trabalho |
| 18 | Caminhão grande | HT 1600 | Frete pesado | Trabalho |
| 19 | Moto do gás | Moto do Gás | Entrega de botijão | Trabalho |
| 20 | Moto da água | Moto da Água | Entrega de garrafão | Trabalho |
| 21 | Ônibus escolar | Escolar | Leva os alunos | Trabalho |
| 22 | Ônibus urbano | Circular | Linha com paradas | Trabalho ou passagem |
| 23 | Carreta Furacão 2000 | Carreta Vendaval 2000 | Música e gente dançando | Evento especial |
| 24 | Pedalinho | Pedalinho Cisne | Lagoa e ilha | Aluguel no cais |
| 25 | Barquinho | Barquinho | Lagoa e ilha | Aluguel no cais |
| 26 | Lancha | Lancha Foquinha | Lagoa e ilha, mais rápida | Compra ou aluguel |
| 27 | Helicóptero | Helicóptero Esquilinho | Voa pela cidade e pousa na rua, em laje e na ilha | No alto do hospital |
| 28 | Táxi amarelo e branco dos anos 2000 (sedã tipo Santana) | Táxi Santino | Leva passageiros com o taxímetro; também dá para pegar um e ser levado | Trabalho ou passagem |
| 29 | Jet ski | Jet ski Siri-Dú | Lagoa e ilha, o mais ligeiro da água | Aluguel no cais |

Os nomes, os preços e o jeito de conseguir são ideias: dá para mudar tudo antes de fazer cada um.

**Em que ordem saem**

| Grupo | Veículos | Situação |
|---|---|---|
| Teste | Magrela, Cinquentinha, Fusquete | Aprovados |
| 1. Duas rodas | Magrela 18, Magrela Motor, Popinha 100, Titânia 125, Titânia 150, Trovão 300, Moto do Gás, Moto da Água | Aprovadas |
| 2. Carros | Unico, Kombosa, Opalino 67, Golaço Bolinha, Táxi Santino, Viatura | Aprovados |
| 3. Grandes | Ambulância, Bombeiros, HT 100, HT 1600, Escolar, Circular, Carreta Vendaval | Aprovados |
| 4. Água e ar | Pedalinho, Barquinho, Lancha, Jet ski, Helicóptero | Prontos e aprovados |

Nesta etapa eles ficam prontos para dirigir e abrir. Os trabalhos (táxi, entregas, bombeiros) vêm depois, agora que os 29 estão prontos.

**Grupo 1: onde estão e o que mudou**

- As oito esperam em fila na beira do campinho, de frente para a travessa, e aparecem no mapa grande.
- Cada uma tem velocidade, freio, som e jeito de subir próprios: na Popinha a perna passa por dentro; nas Titânias e na Trovão, por cima do banco; na do Gás e na da Água, entre o tanque e a carga.
- A Magrela Motor não cansa e tem farol.
- Com muitos veículos juntos, só os mais perto ganham o desenho caprichado, para não pesar no celular.
- O teste rápido (`volta.cjs`) confere cada veículo numa rua só: entrar e sair pelos dois lados, andar, frear, dar ré e dobrar.

**Grupo 2: onde estão e o que mudou**

- Os seis esperam em fila do outro lado do campinho, longe das motos para não pesar, e aparecem no mapa grande.
- Em todos dá para abrir a porta do motorista, o motor e o porta-malas. A Kombosa tem porta de correr e motor atrás; o Santino e a Viatura têm portas de trás.
- O letreiro do Táxi Santino acende de noite, com alguém dirigindo. Na Viatura, a buzina vira a sirene, que liga e desliga; ela para quando se sai do carro.
- Andando, o que ficou aberto bate e fecha.
- A lataria sai de um molde só (`carroceria.ts` e `carro.ts`): cada carro é uma tabela de medidas mais os detalhes dele. Os do grupo 3 começam daí.
- No celular, a sombra dos veículos usa uma forma simplificada, e de longe o desenho é mais leve. No campinho, com os 14 veículos parados, o pior ponto medido dá 114 desenhos e 300 mil triângulos, bem no limite: por isso o grupo 3 fica em outro lugar.
- O `abrir.cjs` abre e fecha cada porta e cada tampa e confere a sirene e o letreiro.

**Grupo 3: onde estão e o que mudou**

- Os sete esperam no terreno de terra murado da Av. Quinze de Novembro, uns 100 m ao sul da casa. O muro ganhou um portão de 12 m, que fica aberto, e eles aparecem no mapa grande.
- Nos caminhões o personagem sobe pelo estribo. No Escolar e no Circular ele entra pela porta da frente e anda até o volante.
- O que abre: capô ou tampa do motor em todos, menos no HT 100 e no Bombeiros; portas de trás e porta de correr na Ambulância; as duas portas do baú no HT 100; as portas de trás da cabine e a tampa da bomba no Bombeiros; a tampa da carroceria no HT 1600; a porta de trás no Circular.
- Ambulância e Bombeiros têm sirene com luz. Na Carreta, a buzina vira a festa: música e luzinhas, que continuam com o motorista fora.
- O reboque da Carreta dobra no pino, segue o cavalo e bate no que encontra. O jogo guarda a dobra dele.
- A câmera se afasta conforme o tamanho do veículo.
- No celular, com os sete parados, o pior ponto medido no terreno dá 95 desenhos e 286 mil triângulos.
- O `patio.cjs` tira cada um do terreno pelo portão, entra na avenida e dá ré.
- Ainda não há gente dançando na Carreta, alunos no Escolar nem jato de água: vêm com os trabalhos e eventos.

**Grupo 4: onde estão e o que mudou**

- Os quatro da água esperam amarrados na ponta do Cais da Lagoa, na margem norte da Lagoa da Messejana. Dali dá para ir até o Píer da Ilha, onde fica o restaurante.
- Na água o barco escorrega na curva, demora a parar, balança e levanta o bico ao correr. Deixa rastro de espuma, e cada um tem a sua velocidade: pedalinho 8 km/h, barquinho 22, lancha 60 e jet ski 68.
- O pedalinho anda na força da perna (cansa e dá sede). Nos outros, o motor de popa ou o jato vira com o guidão, o cabo ou o volante.
- Para descer é preciso encostar no cais, no píer ou na margem rasa. O barco não sobe no seco.
- O helicóptero espera no heliponto do alto do hospital, na Av. Quinze de Novembro. Um elevador na calçada leva até a laje e traz de volta. O segundo heliponto fica no gramado da ilha.
- Para voar: a hélice leva uns 4 segundos para pegar força; Espaço sobe, Shift desce, e sem mexer em nada ele fica parado no ar. O botão de usar vira Pousar, e ele desce sozinho. Pousa na rua, em laje, no campo e na ilha; na água e em chão torto, não. Só dá para sair no chão.
- O helicóptero para antes de encostar a hélice numa parede, sobe até 160 m e, de noite, ilumina o chão embaixo dele.
- O jogo salva dentro do barco e no ar, e volta do mesmo jeito.
- No celular, o pior ponto medido no cais dá 116 desenhos e 256 mil triângulos; voando sobre o bairro mais cheio, 83 desenhos e 288 mil.
- O `agua-ar.cjs` testa os cinco. O aluguel e a compra dos barcos entraram na entrega 6.

**Teste de estilo (aprovado): Magrela, Cinquentinha e Fusquete**

| Veículo | O que tem |
|---|---|
| Fusquete 1300 | Lataria curva com vincos e frestas, bancos, painel, volante, pedais, para-choque cromado, calota e placa |
| Cinquentinha Jangada 50 | Escudo creme, motor com aletas, corrente, escapamento, molas, raios, cavalete, espelhos e selim costurado |
| Magrela | Quadro de tubo curvo, raios, corrente, catraca, pedais, selim de molas, bagageiro e campainha |

- As partes que se mexem (rodas, guidão, volante, pedais, para-lama da frente) giram de verdade, e o personagem alcança o apoio certo com as mãos e os pés.
- A pintura reflete o céu da hora e escurece embaixo e nas frestas.
- Cada um é desenhado em uma ou duas partes, seja qual for o detalhe, para não pesar no celular.

| Triângulos | Computador, de perto | Celular, de perto | Longe |
|---|---|---|---|
| Fusquete | 34 mil (49 mil com algo aberto) | 19 mil (26 mil com algo aberto) | 2,4 mil |
| Cinquentinha | 18 mil (antes 50 mil) | 10 mil | 1,6 mil |
| Magrela | 11 mil | 6 mil | 1,2 mil |

**Animações e tampas (aprovadas)**

| O quê | Como é |
|---|---|
| Entrar no carro | Vai até a porta, puxa a maçaneta, abre, põe o pé dentro, abaixa a cabeça, senta, pega no puxador e bate a porta (2,4 s). Pela porta do carona, passa para o banco do motorista (3 s) |
| Montar na moto | Segura o guidão, passa a perna entre o escudo e o selim, senta e recolhe o cavalete (1,6 s) |
| Montar na bicicleta | Segura o guidão, passa a perna por trás do selim, senta e recolhe o descanso (1,7 s) |
| Sair | O mesmo caminho ao contrário, um pouco mais depressa |
| Porta-malas do Fusquete (na frente) | Abre com a mão na tampa. Dentro: estepe, tanque de gasolina, caixa de ferramentas, galão de água, macaco, triângulo e flanela |
| Motor do Fusquete (atrás) | Abre com a mão na tampa. Dentro: motor 1300 com ventoinha, dínamo, correia, filtro de ar, carburador, bobina, distribuidor e mangueiras |

- Quem está no lugar apertado, sem espaço para a porta ou para as pernas, entra e sai direto, sem animação.
- O veículo só anda depois que a pessoa senta. Andando com uma tampa aberta, ela bate e fecha.
- O que só aparece com algo aberto (batentes, porta-malas e motor) só é desenhado nessa hora.
- Os outros 25 veículos usam o mesmo sistema: cada ficha diz onde ficam as portas, as tampas e os apoios.

**Como vai ser feito**

- Todos são **desenhados do zero em código**, sem usar os modelos 3D enviados antes.
- Primeiro saíram o Fusca, a Cinquentinha e a bicicleta simples, para aprovar o estilo, e depois as animações. Antes dos outros 25 vem a tela mais limpa com a mira (abaixo), e eles só começam depois que ela for aprovada.
- Cada veículo é uma ficha: medidas, peças, cores, motor, lugares e uso. Um só código monta e dirige todos (`src/vehicles/oficina/`).
- Cada um tem uma versão detalhada de perto, uma simples de longe e física leve. A meta é de uns 10 mil triângulos no celular.
- Barcos só andam na água; o helicóptero usa os controles do voo.
- O táxi é um sedã quadrado amarelo com faixa branca, luminoso "TÁXI" no teto, taxímetro no painel e placa vermelha de aluguel, como nas cidades brasileiras dos anos 2000. O nome é inventado.

**Tela mais limpa e mira (aprovadas)**

| O quê | Antes | Agora |
|---|---|---|
| Sempre na tela | Nome do jogo, rua, hora, data, dinheiro, aluguel, luz, emprego, 6 barras e botões com texto | Minimapa, hora e dinheiro (no celular, mais os botões, só com desenho) |
| Nome da rua ou do lugar | Sempre | Aparece ao chegar e some em 4,5 s |
| Fome, sede, energia, higiene, calor e diversão | 6 barras sempre | Uma rodinha para o que está baixo ou acabou de melhorar |
| Aluguel, luz e emprego | Sempre | Só faltando 2 dias, no dia ou atrasado; o turno, 2 horas antes |
| Dirigindo | Caixa com nome, piso e aviso do sinal | Velocidade, cor do sinal e distância |
| Tela de pausa | Dia, dinheiro e lugar | Também as 6 necessidades, todas as contas e o próximo turno |

- **Mira** (botão ao lado do minimapa, tecla Q ou tela de pausa): põe um ponto no meio da tela, para onde o personagem olha. Nenhum nome aparece.
- Com o ponto em cima de algo que dá para usar, ele vira um círculo amarelo. Aí é só tocar na tela (ou clicar, ou E). A segunda ação fica no botão menor (ou clique direito, ou R).
- Com a mira ligada, a câmera chega mais perto, a cabeça acompanha o ponto e o corpo vira junto.
- O jogo guarda se a mira está ligada.

### 4. Varandas e letreiros (pronta e aprovada)

**Letreiros**

- São **250 placas diferentes**, em mais de 1.400 fachadas: os 112 serviços com prédio e quase todas as lojas da cidade. Os nomes são inventados e mudam conforme o bairro; nenhum se repete perto do outro.
- Cada tipo de lugar tem um jeito: loja popular pintada, loja do Centro iluminada, fábrica de chapa, serviço público com placa oficial, madeira e corda na praia.
- **De longe dá para reconhecer:** hospital (cruz vermelha, faixa verde), delegacia (escudo, faixa azul-escura), escolas (faixa azul), postos de saúde, bombeiros (galpão vermelho com três portões), hotéis com letreiro em pé, terminal, shopping, igrejas e postos com a tabela de preços de 2004.
- Os prédios públicos ganharam porta de vidro com marquise, janelas no térreo e a faixa da cor do serviço em volta.
- Nas ruas: 17 placas em pé (praças, campos, cemitério, feira, píer), placas de lado, 167 toldos e 174 pinturas de muro ("Não jogue lixo", candidatos inventados).
- De noite as placas acendem.
- Os muros que tapavam a porta de uma loja saíram.

**Varandas e escadas de fora**

| O quê | Quantas | Onde |
|---|---|---|
| Varanda no 2º piso | 662 | Todos os bairros: grade, mureta, cobogó ou vidro, conforme a casa |
| Alpendre com telhadinho | 189 | Palmeiras, Residencial e sítios da Zona Rural |
| Escada de fora | 146 | Vila Nova e Morro; **dá para subir em todas** |
| Prédio com sacadas | 85 | Centro e praia |

- O gerador só põe uma varanda ou escada onde ela cabe: não passa por cima da rua, de outra casa, de árvore nem de poste. O muro abre onde a escada passa.

**Peso no celular**

- O jogo agora só desenha o pedaço de cada bloco que a câmera vê (`src/world/city/quartos.ts`). A imagem é a mesma, ponto a ponto, e o lugar mais pesado a pé caiu de 288 para 244 mil triângulos, já com as placas e varandas. Voando baixo em cima do Morro, caiu de 357 para 274 mil. O limite é 300 mil.

As portas, os horários e os trabalhos dos serviços entram na entrega 6. As placas das cachoeiras entraram com elas, na entrega 7.

### 5. Trânsito e ônibus (pronta e aprovada)

**Semáforos**

- São 26 cruzamentos com semáforo, 94 postes no total, com faixa de pedestre e linha de parada. As luzes acendem de verdade.
- O ciclo inteiro leva **23 segundos** (antes, 43) e troca sozinho, sem ninguém precisar chegar perto.

**Trânsito**

- Os carros agora andam na **cidade inteira**, não só na avenida do começo: param no vermelho, dão a vez na rotatória e na preferencial, trocam de faixa, diminuem na curva e na lombada e passam ao lado de quem está parado.
- São 14 veículos diferentes, contando o ônibus, todos feitos em código, com motorista dentro. As motos levam piloto de capacete.
- Avenida tem muito movimento; ladeira e rua de terra, quase nenhum. Caminhão e escolar só andam de dia, e de madrugada passa pouca gente.
- Eles aparecem e somem longe ou escondidos atrás das casas, nunca na frente de quem joga.
- Continuam parando para o jogador, a pé ou dirigindo, e buzinam quando alguém fica no meio da pista.

**Ônibus**

| Linha | Trajeto | Cor |
|---|---|---|
| 101 | Vila Nova / Centro / Praia | Vermelha |
| 202 | Morro / Centro / Lagoa | Azul |
| 303 | Esperança / Centro / Palmeiras | Verde |
| 400 | Circular do Anel, nos dois sentidos | Roxa |

- São 45 ônibus rodando o tempo todo. Cada um mostra o número e o trajeto no letreiro, leva passageiros e para em todos os pontos.
- São 91 pontos (um de cada lado da rua), com placa e, onde cabe, abrigo com banco.
- **Esperar:** no ponto, *Esperar o ônibus* mostra as linhas dali e quanto falta para cada uma. Ao escolher, a tela escurece, o relógio anda e o ônibus chega.
- **Subir:** a passagem custa R$ 1,50. O personagem sobe os degraus, passa a catraca e senta.
- **Viajar:** dá para ir olhando a cidade, puxar a cordinha para descer no próximo ponto ou **pular a viagem** escolhendo a parada. O relógio anda o tempo do trajeto.
- **Mapa grande:** o botão ÔNIBUS mostra as 4 linhas, os pontos com nome e onde está cada ônibus.

### 6. Serviços e moradores (pronta e aprovada)

**Portas e interiores**

- Os serviços com prédio na rua agora **abrem**: são 110 interiores novos, além das nove lojas do começo do jogo. Pela porta aberta já se vê a loja por dentro; a loja se monta sozinha quando o jogador chega perto, e ele entra sem tela escura: **andando**, onde a porta de enrolar está levantada, ou com *Abrir a porta*, onde ela é de vidro ou madeira. Para sair é do mesmo jeito.
- São 33 tipos, cada um com a sua planta: mercadinho, supermercado, padaria, bar, salão, farmácia, restaurante, pizzaria, lan house, hotel, roupas, calçados, 1,99, papelaria, eletrônica, sorveteria, açougue, material de construção, locadora, lotérica, casa de shows, hospital, posto de saúde, escola, igreja, igreja evangélica, delegacia, bombeiros, oficina, borracharia, depósito e gás, fábrica e casa de farinha. O tamanho, as cores e a arrumação mudam de uma para outra.
- Cada um tem **horário** de semana e de domingo. Fechado, a porta desce e a tela diz quando abre. Quem está dentro é avisado e, na hora de fechar, sai para a calçada.
- Dá para comprar, comer sentado, dormir no hotel, cortar o cabelo, se tratar, jogar na lotérica e conversar com quem atende. Jogar nas máquinas e nos computadores dessas lojas fica para depois; as da Vila Nova continuam funcionando.

**Ao ar livre**

- **Feira** aos sábados, das 5h às 13h, na Praça da Matriz: oito barracas (frutas, verduras, queijo e castanha, pastel com caldo de cana, redes, panelas), com feirantes e freguesia. Nos outros dias a praça fica livre.
- **Quadras e campos** com gols, cestas e linhas pintadas: tem racha de seis pessoas nas horas em que o povo joga, e o jogador também chuta a bola.
- **Postos** com bombas e frentista, **terminal** com plataformas e bancos, praças com bancos, mirante, cemitério.
- O botão **SERVIÇOS** do mapa grande mostra tudo, colorido por tipo e cinza quando está fechado. Tocar num ponto diz o nome, se está aberto e a distância.

**Trabalhos e bicos**

- Em quase todo serviço dá para pedir um **bico** no balcão: carregar caixas, servir o salão, repor prateleira. Paga de R$ 4 a R$ 14, um por dia em cada lugar.
- **Entregas** de pão, remédio, pizza, marmita, compras, gás, água e frete. O gás e a água vão na moto certa; o frete, no caminhão. A distância e a rapidez aumentam o pagamento.
- **Táxi:** dirigindo o Santino, tem gente dando com a mão na calçada. Paga a corrida e, sem batida, a gorjeta.
- **Padaria Pão Quente:** Dona Fátima explica o trabalho passo a passo no primeiro dia, e dá para pedir de novo. O que está na mão volta para o lugar com um toque.

**Ilha e barcos**

- O **restaurante da ilha** serve peixe, camarão e baião, no salão ou nas mesas da varanda.
- Seu Zequinha **aluga e vende** os quatro barcos no cais, das 6h às 22h. O aluguel vale por três horas do jogo.

| Barco | Aluguel | Compra |
|---|---|---|
| Pedalinho | R$ 3 | R$ 180 |
| Barquinho | R$ 4 | R$ 260 |
| Jet ski | R$ 12 | R$ 1.800 |
| Lancha | R$ 15 | R$ 3.200 |

**Moradores**

- Tem gente na cidade inteira, com a rotina de cada região: estudante de farda, quem trabalha na fábrica, banhista na praia, agricultor no sítio, quem faz caminhada na lagoa.
- Andam pela calçada, esperam o carro passar para atravessar, param para conversar e desviam de quem vem. À noitinha as famílias põem a cadeira na calçada, nos bairros populares e residenciais.
- Dá para **conversar** e **pedir informação**: a pessoa diz onde comer, comprar, se tratar ou dormir, e marca no mapa.
- De madrugada a rua fica quase vazia. São até 14 pessoas por perto no celular e 28 no computador.

### 7. Natureza (pronta e aprovada)

**Mar e praia**

- As **ondas** vêm de fora, crescem no raso, quebram em espuma e sobem na areia, que fica molhada e brilhando quando a água volta. Nenhuma é igual à outra, e o barulho vem do pedaço de praia mais perto.
- O mar agora vai até o horizonte, verde-claro no raso e azul no fundo.
- Na areia tem **jangadas** puxadas para cima da maré, com vela aberta ou enrolada, e **guarda-sóis** com cadeiras onde dá para sentar.

**Cachoeiras**

- São duas, a da serra (oeste) e a do sul, com paredão de pedra, queda d'água, névoa, poço e placa com o nome. Dá para **tomar banho** embaixo da queda.
- O caminho até elas passa por dentro da **mata fechada**, com árvores altas, samambaias, cipós e pedras.

**Estrada da serra e mirante**

- A estrada sobe com **mureta** e olho de gato do lado do precipício, corte de pedra do lado do morro e placas nas curvas.
- No alto fica o **mirante**: deque de madeira com bancos e luneta, *Olhar a vista* e a barraca da Dona Neuza (pastel, caldo de cana, coco e tapioca, das 8h às 21h).
- Atrás dele estão a **antena** vermelha e branca, com luzes que piscam à noite, e a casa do vigia.

**A cidade de longe**

- Do mirante, do alto do morro ou voando se vê a **cidade inteira**, com casas, prédios, ruas, lagoa e mar. No chão, a neblina continua como era.
- A neblina agora conta a distância igual para todos os lados: girando a câmera, nada aparece nem some nos cantos da tela.
- Só as paredes perto do personagem ficam sólidas: a física gasta um terço do que gastava, e o celular agradece.
- À noite ela vira um **mar de luzes**: cada poste, janela e lâmpada da antena aparece no lugar certo.

**A luz de cada região**

- Cada bairro tem a cor e a força da própria luz: laranja forte nos bairros populares, branca no Centro e na praia, amarela e fraca no sítio. Na mata não há poste aceso.
- As janelas mudam de casa para casa: lâmpada amarela, luz branca ou o azul da TV piscando. As portas têm lâmpada, e as barracas de palha, um varal de luzes coloridas.

### 8. Marcos e acabamento (pronta e aprovada)

Quatro lugares feitos à mão, em código, com gente e coisas para fazer. A antena ficou pronta na entrega 7. O nome do lugar aparece na tela, e a torre da igreja e a grua do shopping se veem de longe.

**Igreja do morro e a escadaria**

- A Igreja do Cruzeiro fica no **alto da Vila do Morro**, num adro de pedra com escada, bancos, cruzeiro, lanternas e bandeirinhas. Tem torre com sino, relógio (parado há anos) e vitral. Dá para entrar, assistir à missa, rezar no cruzeiro, olhar a vista e **puxar a corda do sino**, que também toca sozinho às 6h, ao meio-dia e às 18h.
- Da avenida até lá em cima, os três becos viraram uma **escadaria pintada** de 128 degraus, com arco no pé de cada um.
- O prédio antigo da igreja, no pé do morro, virou o salão comunitário.

**Shopping "Em breve", no Centro**

- Entrada de vidro com cobertura em arco, uma ala pronta e a outra **em obra**: concreto, tijolo, andaime, tapume pintado e a **grua** de 40 m.
- Na frente, o estacionamento com vagas, postes altos e a guarita do Seu Nivaldo. Por enquanto só dá para ler o cartaz e conversar.

**Ferro-Velho do Biu, no Distrito Industrial**

- Portão de chapa, escritório, balança de caminhão, carcaças empilhadas, montes de sucata, pneus, um ônibus velho e o **guindaste de garra** com um carro pendurado.
- De segunda a sábado, das 7h às 18h, dá para **separar sucata**: uma hora de trabalho, até três vezes por dia, por R$ 3 a R$ 9.

**Píer da Praia do Sol**

- 78 m de tablado de madeira sobre o mar, com lampiões, bancos, boias e um quiosque na ponta. Dá para sentar, olhar o mar, conversar com o Seu Tião e **pescar** (até três vezes por dia). Ele compra o peixe até as 20h.

**Trânsito**

- Resolvido o ponto achado na entrega 7: perto do Centro uma fila travava por mais de meio minuto. Quem perdia o verde perdia também a vez; agora ele passa primeiro no verde seguinte, e o cruzamento largo não espera mais quem já está saindo dele.
- Perto de uma rotatória, um pedaço de rua bem curto fazia o carro dar um pulo de meio metro para o lado. Agora a faixa abre aos poucos.

**Como funciona por dentro**

- O arquivo da cidade (`public/mapa/cidade.json`) não mudou, porque o jogo salvo depende dele. Os marcos são postos por cima, na hora de carregar, por `src/world/marcos/dados.ts`. Eles são desenhados junto com as casas do bloco, então não pesam mais no celular.

---

## Pedidos anteriores que entram junto

- **Semáforos:** trocando mais rápido, sem precisar chegar perto. *Resolvido na entrega 5.*
- **Padaria:** um tutorial do trabalho e um jeito simples de descartar um pedido errado. *Resolvido na entrega 6.*
- **Veículos em que não dava para entrar** (o Fusca e a moto). *Resolvido na entrega 1: só dava para entrar pela porta do motorista, e quem chega pela calçada fica do lado do carona. Agora entra pelos dois lados.*
