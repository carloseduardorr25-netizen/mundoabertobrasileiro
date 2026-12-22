# Bairro Real: plano do mapa

> Documento de planejamento do mapa novo, feito a partir da imagem de referência "Bairro 2000 – Mapa Completo – Versão 2.0".
> Versão 1.0, dezembro de 2026. **Aguardando aprovação: nada mudou no jogo ainda.**

O plano tem duas partes:

- **A página de aprovação**, com o mapa interativo, as fachadas e as fichas de cada região. O código dela está em [`docs/plano-mapa/`](plano-mapa/). Para abrir no computador, sirva a pasta por HTTP, por exemplo com `python3 -m http.server`, porque o mapa é carregado com `fetch`.
- **O arquivo da cidade**, que o jogo vai ler. Está em [`docs/mapa/`](mapa/), e o programa que o gera está em [`ferramentas/mapa/`](../ferramentas/mapa/README.md).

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
| Beco ou escadaria | 2,5 m | a pé | 3,52 km |
| Trilha | 1,8 m | a pé | 0,82 km |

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
| 13 | Lagoa da Messejana | Lazer, pesca e eventos | Azul-esverdeado e madeira | A ilha no meio da lagoa |
| 14 | Zona Rural | Chácaras e produção | Terra vermelha, verde e paredes caiadas | A caixa d'água |
| 15 | Zona Industrial | Fábricas e galpões | Cinza e azul de letreiro de fábrica | A chaminé |

## Etapa 4: planejamento urbano

| Item | Total |
|---|---|
| Ruas, becos e trilhas | **60,6 km**, dos quais 54,1 km são para carro |
| Quarteirões | 254 |
| Lotes | 5.659, dos quais 571 são casas de fundo de quintal na Vila Nova e no Morro |
| Rede de ruas | Uma só, com 1.016 cruzamentos e pontas. As únicas pontas soltas são as 2 trilhas que terminam nas cachoeiras, de propósito |
| Cruzamentos | 13 rotatórias, 26 semáforos e 26 preferenciais |
| Miolos de quarteirão | 158: 91 quintais, 31 pátios, 18 bosques, 9 estacionamentos e 9 roças |

**Cada região tem um desenho de rua**

| Região | Desenho |
|---|---|
| Vila Nova | Grade torta de quarteirões compridos, com ruas de areia, becos e casas de fundo no miolo |
| Vila do Morro | Ruas que seguem as curvas de nível, ligadas por becos, escadarias e ladeiras |
| Bairro Alto | Ruas em laço que saem e voltam para as avenidas, com um lago no meio de um dos laços |
| Jardim das Flores | Anel em volta da praça das flores, com 6 ruas em raio |
| Conjunto Esperança | Grade regular, com quarteirões de 52 × 125 m |
| Centro | Grade de quarteirões entre duas avenidas comerciais, com o Calçadão da Matriz |
| Bairro das Palmeiras | Ruas curvas num oval ao longo do riacho |
| Serra do Mirante | Estrada de 850 m com 3 curvas fechadas até o mirante, e trilhas para as cachoeiras |
| Zona Rural | Três estradas de terra entre chácaras e roças |
| Zona Industrial | Grade larga de vias para caminhão, com lotes de 70 × 85 m |

**Lotes do tamanho de cada bairro**

| Região | Lotes | Frente × fundo típicos | Área típica |
|---|---|---|---|
| Vila Nova | 1.404 (242 de fundo) | 6,9 × 18,0 m | 110 m² |
| Vila do Morro | 1.706 (329 de fundo) | 6,9 × 14,1 m | 74 m² |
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

**140 serviços e marcos**

| Grupo | Total | O que tem |
|---|---|---|
| Comércio | 82 | 16 bodegas e mercadinhos, 11 bares, 9 padarias, 7 salões, 5 farmácias, 3 lan houses, 3 restaurantes, 3 hotéis e pousadas, 2 supermercados, 2 lojas de roupa, 2 de calçados, 2 de variedades, 2 de eletrônicos, 2 lotéricas, 2 sorveterias, 2 açougues, 2 lojas de material de construção, 2 pizzarias, 2 depósitos, 1 shopping, 1 papelaria e 1 feira livre |
| Serviços públicos e igrejas | 26 | 6 escolas, 6 igrejas evangélicas, 3 praças, 3 igrejas católicas, 3 postos de saúde, 1 terminal de ônibus, 1 hospital (UPA), 1 delegacia, 1 quartel de bombeiros e 1 cemitério |
| Lazer | 13 | 2 locadoras, 2 campos de futebol, 2 quadras, 2 cachoeiras, 1 fliperama, 1 palco da lagoa, 1 mirante, 1 pedalinho e 1 píer |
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
| Praça ou campo | até 600 m | 90% |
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

## Etapa 6: detalhamento regional

Nenhuma casa é desenhada uma a uma, e nenhuma é cópia de outra com outra cor. Cada prédio sai de um sorteio com as regras da sua região, e o programa confere a casa do lado.

**As regras**

1. **Escolhas independentes.** Cada casa sorteia, uma por uma:
   - a largura do lote e os andares;
   - o telhado, o uso do térreo, o acabamento e a cor de cada andar;
   - janelas, grade, varanda e escada de fora;
   - caixa d'água e antena;
   - muro, portão, cobogó e pintura de muro.
2. **Regra do vizinho.** No máximo 2 das 4 escolhas principais podem ser iguais às da casa ao lado, e nunca a mesma cor. Em 3.861 pares de vizinhos, só 1 ficou fora.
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

A ficha completa de cada região (muros, postes, objetos da rua, carros e luz à noite) e os 32 materiais estão em `ferramentas/mapa/detalhes.py` e na página de aprovação.

## Etapa 7: preparação para o 3D

A cidade vira um arquivo que o jogo lê, dividido em blocos de 250 m.

| Arquivo | Tamanho | O que guarda |
|---|---|---|
| `docs/mapa/cidade.json` | 2,6 MB (382 KB compactado) | Ruas, cruzamentos, quarteirões, lotes com o prédio de cada um, serviços, ônibus, natureza, regiões, materiais, kits e índice dos blocos |
| `docs/mapa/relevo.bin` | 236 KB | Alturas em grade de 10 m (301 × 201), de 4,0 m a 119,5 m |

Ao todo são 96 blocos de 250 × 250 m, e 62 deles têm construção. O formato de cada parte está descrito em [`ferramentas/mapa/README.md`](../ferramentas/mapa/README.md).

O programa confere os 6.213 contornos de lotes, quarteirões, regiões e serviços: nenhum se cruza, então o chão sai sem buracos.

**Como roda no celular**

| Item | Como funciona |
|---|---|
| Blocos | O jogo carrega só os blocos a até 375 m do jogador (500 m no computador). O resto aparece como silhueta até a neblina |
| Detalhe por distância | Até 120 m: casa completa. Até 300 m: caixa pintada com a textura da fachada. Mais longe: o bloco inteiro num objeto só |
| Peças repetidas | Árvores, postes, carros parados, caixas d'água e antenas são desenhados de uma vez por tipo |
| Colisão | Só a até 150 m do jogador; as casas viram caixas e o chão vira uma grade de altura |
| Limite no celular | Até 150 chamadas de desenho e 300 mil triângulos na tela, 2 texturas de 2048 px, sombra só no personagem e nos carros por perto |
| Meta | 30 quadros por segundo num celular intermediário e 60 no computador |

**Terreno, ruas e lotes no 3D**

- Toda rua fica plana de um lado ao outro. A rampa máxima é de 6% nas avenidas e de 18% na ladeira do morro.
- Cada lote vira um platô na altura da calçada, com muro de arrimo onde o terreno cai mais de 1 m.
- No morro, becos e escadarias vencem o desnível entre uma rua e outra.
- Os 140 serviços e as casas do jogo atual têm porta e interior. As outras casas são de fachada.

**Ordem da construção: 8 entregas, todas jogáveis**

1. **Terreno e ruas.** O relevo e todas as ruas da cidade, com os blocos de 250 m e um minimapa. Teste: atravessar a cidade de carro no celular. *Pronta: as 104 ruas de carro com mais de 120 m foram percorridas de ponta a ponta sem cair nem travar.* Para ver a cidade antes da entrega 2, o jogo ganhou o **voo** (tecla V ou botão VOAR: Espaço/SUBIR sobe, Shift/DESCER desce, V/POUSAR pousa; lá em cima a neblina abre e a cidade carrega mais longe) e o **mapa grande** (tecla M ou tocar no minimapa: arrastar, pinça ou rodinha, nomes das ruas e dos bairros, marcar um ponto e "Voar até aqui"). *Acabamento depois das fotos do teste: as 8 ruas que cruzavam riacho viraram **pontes de asfalto** (com mureta, calçada e cabeceiras; o riacho passa por baixo) e a Rua dos Açaís, colada num cruzamento, ganhou um **bueiro**; os **encontros de rua** são uma peça só, sem o mato e a areia que apareciam no asfalto; as 13 **rotatórias** têm ilha com coqueiros, ilhas de entrada, faixa de "dê a preferência" e ficam num patamar plano, com as ruas chegando nele em rampa suave.*
2. **Lotes e casas simples.** Nenhum lote invade a rotatória (anel e calçada) nem a cabeceira de uma ponte. Todas as casas como caixas na altura e na cor certas, com árvores e postes. *Pronta: 4.954 casas e prédios (43 deles de serviços, como escola, posto, igreja e mercado), 5.386 árvores e 1.592 postes com fios. Cada casa fica num platô na altura da calçada e a base desce até o chão mais baixo embaixo dela, no lugar do muro de arrimo. Os andares, a cor, o telhado e a fachada vêm do lote e do kit da região. O gerador confere que nenhuma casa encosta em rua, calçada, rotatória, cabeceira de ponte ou água. Casas, árvores e postes têm colisão, criada aos poucos para não dar tranco. Janelas, portas e postes aparecem a até 120 m no celular (220 m no computador) e os fios a até 150 m (260 m). À noite os postes acendem com uma poça de luz no chão e parte das janelas acende. As 104 ruas de carro foram percorridas de novo, agora com as casas, sem travar. Antes desta entrega, a praia ficou só de areia da Av. Beira-Mar até o mar e 40 m mais larga.*
3. **O jogo atual na Vila Nova.** Tudo o que já funciona (casa, bodega, padaria, lojas, carros e moto) na nova posição.
4. **Fachadas.** Casas completas de perto, com janelas, portas, portões, muros e telhados; silhuetas de longe.
5. **Trânsito e ônibus.** Rotatórias, semáforos de ciclo curto e as 4 linhas de ônibus, com a opção de pular a viagem.
6. **Serviços e moradores.** Portas, horários e trabalhos dos 140 serviços; moradores com a rotina de cada região.
7. **Natureza e noite.** Mar, lagoa com ilha, riachos, cachoeiras e a estrada da serra; a luz de cada região à noite.
8. **Marcos e acabamento.** Os marcos feitos à mão e o polimento final.

---

## Pedidos anteriores que entram junto

- **Semáforos:** trocando mais rápido, sem precisar chegar perto. Entra na entrega de trânsito.
- **Padaria:** um tutorial do trabalho e um jeito de descartar um pedido errado. Entra na entrega de serviços.
- **Veículos:** os dois em que não deu para entrar (o Fusca e a moto). *Resolvido na entrega 1: só dava para entrar pela porta do motorista, e quem chega pela calçada fica do lado do carona. Agora entra pelos dois lados.*
