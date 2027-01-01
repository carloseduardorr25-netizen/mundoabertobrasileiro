# Bairro Real

Jogo de mundo aberto num bairro fictício de periferia de Fortaleza em 2004. Roda no navegador, no computador e no celular.

**Fase atual:** a cidade inteira (3 × 2 km) está pronta por fora, e a casa, a bodega, a padaria e as sete lojas da avenida têm interior (entrega 3a). A 3b tem os 29 veículos feitos em código: três bicicletas, sete motos, sete carros, sete grandes, três barcos, um jet ski e um helicóptero, todos com animação de entrar e sair. A entrega 4 pôs os letreiros em todos os serviços e lojas, e varandas, alpendres e escadas de fora nas casas; a 5, o trânsito e os ônibus na cidade inteira; a 6, os interiores e horários dos serviços, os bicos e os moradores.

- [Plano do mapa e das próximas entregas](docs/PLANO-DO-MAPA.md)
- [Pesquisa e plano do jogo](docs/PLANO-DO-JOGO.md)
- [Gerador da cidade](ferramentas/mapa/README.md) e [testes automáticos](ferramentas/testes/README.md)

## Como rodar

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra o endereço que aparecer (normalmente http://localhost:5173) e clique em **Começar**.

## Controles

| Computador | Celular | Ação |
|---|---|---|
| W A S D / setas | Dedo no lado esquerdo (analógico) | Andar (empurre até a borda para correr) |
| Shift | — | Correr |
| Espaço | Botão das duas setas | Pular / levantar |
| E | Botão amarelo | Ação principal (o nome aparece na tela, menos com a mira ligada) |
| R | Botão menor | Segunda ação |
| Q | Botão da mira | Liga e desliga o ponto no meio da tela |
| Clique / clique direito (com a mira) | Toque curto no lado direito / botão menor | Usar o que está no ponto / segunda ação |
| Mouse | Arrastar no lado direito | Girar a câmera |
| Z / C | — | Girar a câmera sem mouse |
| Rodinha | Pinça com dois dedos | Aproximar / afastar a câmera |
| I | Botão da sacola | Ver o que você tem |
| M | Tocar no minimapa | Mapa grande da cidade |
| V | Botão das asas | Voar para conhecer a cidade |
| Espaço / Shift (voando) | Seta para cima / para baixo | Mudar a altura |
| Esc | Botão dos três traços | Pausa: necessidades, contas, mira, medidor de velocidade, tela cheia, desenvolvedor (com senha) e começar de novo |
| Esc (na conversa) | Botão Sair | Sair da conversa sem passar pelas falas |
| Segurar T | — | Acelerar o tempo 40x (para testar) |
| W / S (no veículo) | Analógico para frente / para trás | Acelerar / frear e dar ré |
| A / D (no veículo) | Analógico para os lados | Virar |
| Espaço (no veículo) | Botão do freio | Freio de mão |
| Espaço / Shift (no helicóptero) | Seta para cima / para baixo | Subir / descer; o botão de usar pousa sozinho |
| E / R (no veículo) | Botões de ação | Sair / buzinar (ou campainha) |

**Controle (joystick)**: ligue no computador e aperte um botão. Alavancas andam e giram a câmera; A/X pula e escolhe, X/Quadrado usa, Y/Triângulo é a segunda opção, B/Bola dá soco e volta; gatilhos aceleram e freiam, ou miram e atiram. A lista toda está na pausa, em "Como jogar". O celular (e o controle) treme nas batidas; dá para desligar em Ajustes.

## O que já tem

- **A cidade**, de 3 × 2 km, com 15 regiões:
  - 65 km de ruas, becos e trilhas, com pontes, 13 rotatórias, morro, serra, praia e uma lagoa com ilha;
  - mais de 5 mil casas e prédios com muro, portão e quintal, e toda casa com saída para uma rua ou beco;
  - árvores, postes com fios, água com ondas e nuvens; à noite os postes iluminam a rua e as paredes;
  - **praia** com ondas que quebram e molham a areia, jangadas e guarda-sóis; **duas cachoeiras** boas para banho no meio da mata;
  - **estrada da serra** com mureta, placas e um **mirante** de onde se vê a cidade inteira, de dia e acesa à noite;
  - cada região com a cor da própria luz: laranja, branca ou amarela, e janelas com lâmpada ou TV ligada;
  - quatro qualidades de imagem em Ajustes: Econômica, Leve (a de sempre), Média (relevo no chão e nas paredes, brilho do sol, sombra mais fina, nuvens com volume e pôr do sol dourado) e Alta (mais reflexo de verdade na água, sombra nos cantos, brilho nas luzes e raios de sol);
  - **mapa grande** com os nomes das ruas e dos bairros, minimapa e **voo** para ver tudo de cima.
- **O jogo salva sozinho**, no aparelho e, quando a página está aberta no Claude, também na internet.
- **Medidor de velocidade** (liga na tela de pausa): mostra os quadros por segundo e o peso da cena no seu aparelho.
- **Tela limpa**: só minimapa, hora e dinheiro. O nome da rua, as necessidades baixas e as contas perto de vencer aparecem quando precisa; tudo junto fica na tela de pausa.
- **Mira** (opção): um ponto no meio da tela mostra para onde o personagem olha; é só pôr em cima e tocar, sem nomes na tela.
- Personagem em terceira pessoa: anda, corre, pula, sobe degraus, senta e deita.
- **Personagem novo (teste)**: em Ajustes → Personagem, troca o protagonista por um de corpo e pele realistas (MakeHuman, CC0) que anda, corre e fica parado com movimentos gravados de gente de verdade (mocap.cs.cmu.edu, apoio NSF EIA-0196217). O de sempre continua sendo o padrão, e aparece também quando ele veste outra roupa. Como é feito: `ferramentas/pessoas`.
- **Casa alugada do jogador (nº 47)**, com sala, quarto, cozinha e banheiro. Tudo funciona:
  - luz de cada cômodo no interruptor; portas que abrem e fecham (a da rua tranca);
  - sofá (com controle da TV), cadeira de balanço, cadeiras da mesa, vaso (com descarga);
  - TV de tubo com 4 canais (novela, futebol, jornal, chuvisco), rádio tocando forró,
    ventilador com 3 velocidades;
  - **cozinhar**: na panela, escolha a receita (mostra o que falta); o fogo acende sozinho, o personagem mexe com a colher de pau e mexer de novo apressa;
  - **filtro de barro** com 12 copos: seca, e enche na torneira; geladeira que abre (água gelada);
  - **banho** com roupa de banho e espuma (sem luz, a água sai fria), **escovar os dentes**, lavar o rosto e as mãos na pia;
  - **roupa**: suja com o uso, troca no cesto (ou depois do banho), lava no tanque e seca no varal em 4 horas;
  - TV com 6 canais e som com 4 estações (forró, romântica, reggae e notícia);
  - velas em quatro cantos, para quando cortarem a luz;
  - rede que balança e cama: deitar e cochilar;
  - guarda-roupa que abre (E) e troca a roupa do personagem (R).
- **Relógio do jogo**: 1 dia = 48 minutos reais. Começa na segunda, 01/03/2004, às 7h30.
  O aluguel de R$ 150 vence na segunda seguinte (08/03); a tela avisa quando falta pouco e quando atrasa.
- **Dia e noite de Fortaleza**: sol nasce ~5h30 e se põe ~17h30, céu de entardecer, estrelas,
  postes que acendem às 17h45, janelas das casas acesas à noite, grilos.
- **Dormir** na cama ou na rede: à noite até as 6h; de dia, cochilo de 2 horas.
- **Bodega do Seu Zé** (na avenida): entra andando, sem carregamento. Seu Zé atende no balcão:
  comprar com dinheiro ou **no fiado** (anotado no caderno, limite de R$ 30), pagar o fiado e conversar.
  Abre seg a sáb 6h–21h e dom 7h–12h; fechada, a porta de aço desce e dá para bater na porta.
  Se você estiver dentro na hora de fechar, ele avisa e espera você sair.
  Também tem: freezer de picolé (a tampa abre), caderno de fiado para conferir a dívida,
  rádio no forró e ventilador de teto. Fiado com mais de 7 dias sem pagar: Seu Zé não vende mais fiado até quitar.
- **Sacola** (tecla I ou botão da sacola): mostra o que você comprou; dá para comer e beber, e a mão do personagem leva a comida ou o copo à boca sem parar o jogo, até andando ou correndo.
- **Comer no lugar ou levar**: no bar, na padaria, na pizzaria e nos restaurantes você escolhe. Na mesa, alguém traz a bandeja e a cena mostra o personagem comendo (dá para pular); para levar, vai para a sacola.
- **Cabelo, barba e roupa**: nos salões e nas lojas de roupa e calçado, a mudança aparece no próprio personagem, que dá para girar, e só paga quem gostar. No salão são 9 cortes, 11 cores e 6 opções de barba, com cena curta do corte; na roupa, 45 peças soltas e provador. No guarda-roupa de casa, trocar as peças que já são suas é de graça.
- **Cozinhar em casa**: com fogo aceso, a panela faz cuscuz (flocão), cuscuz com ovo,
  café passado (café + açúcar) e baião de dois (arroz + feijão). Esqueceu no fogo? Queima.
- **Orelhão** da praça: com cartão telefônico (da bodega) dá para ligar para a mãe e para o primo.
- **Primeiro emprego: Padaria Pão Quente.** Peça emprego à Dona Fátima. Balconista de segunda a sábado,
  das 6h às 10h, de R$ 15 a R$ 30 por dia conforme o cargo + R$ 0,50 por freguês atendido.
  - Bata o ponto no relógio do fundo (veste o uniforme). No primeiro dia tem aula passo a passo. Até quatro
    fregueses pedem no balcão ao mesmo tempo, e cada pedido vira uma comanda. Pegue o pão no cesto, tire o café,
    cuide da fornada e da chapa e sirva. Demorou? O freguês vai embora.
  - No fim do turno, bata o ponto de saída e receba. Atraso, falta, sair mais cedo, largar o posto ou
    deixar muito freguês ir embora dá advertência; 3 advertências = demissão.
  - Com emprego, a cama acorda você às 5h.
  - A padaria toda funciona: banquinhos nas mesinhas (sentado dá para pedir café com leite ou abrir a sacola),
    prateleira de pacotes e vitrine de doces (paga no caixa), forno com fornada (o cesto de pão acaba!),
    geladeira de bebidas para o freguês (leite, água, achocolatado, guaraná), pia para lavar as mãos, interruptor dos ventiladores. Sujo, a Dona Fátima não deixa trabalhar.
- **Necessidades** (rodinhas embaixo do minimapa quando estão baixas; todas na tela de pausa): fome, sede, energia, higiene, calor e diversão.
  - Comida e bebida da sacola, água do filtro, água gelada e melancia da geladeira matam fome e sede.
  - Cama/rede repõem energia; chuveiro (entre debaixo dele) e pia limpam e refrescam.
  - Ventilador, sombra de árvore, ventilador de teto das lojas e picolé aliviam o calor.
  - TV, rádio, conversar e ligar do orelhão dão diversão.
  - Com fome, sede ou sono você fica mais lento; fome ou sede zerada por muito tempo = desmaio;
    energia zerada = apaga onde estiver.
- **Contas da casa** com a **Dona Socorro** (a dona da casa, vizinha do lado; fica na calçada de manhã e no fim
  da tarde, e atende na janela até as 22h):
  - **Um mês da vida são 7 dias do jogo**, para aluguel, luz e água.
  - Aluguel de R$ 150 por mês, com a Dona Socorro (o primeiro vence seg 08/03). Atrasou: multa de R$ 5 por dia; mais de 4 dias de atraso: cadeado na porta.
  - Luz (CELUZ) e água (AGUALAR): o relógio conta o que se usa na casa. O papel chega debaixo da porta no dia 06/03 e a cada 7 dias, e
    é pago na **lotérica** em até 4 dias. Atrasou: aviso; 3 dias depois, corte, com taxa de R$ 8 para religar. Sem luz: vela da bodega. Sem água: só a do filtro.
- **Veículos** (todos desenhados do zero em código, sem modelo 3D pronto). O jogo começa só com a **Magrela**; os outros são comprados nas três lojas de veículos, ganhos em missão, roubados na rua, das firmas (só no turno), do cais e da praia (aluguel) ou do modo desenvolvedor, que traz qualquer um e não o salva:
  - **Sua Magrela**, a bicicleta na calçada da casa: pedala, freia, dá uma ré curtinha, tem campainha; desce da calçada alta
    e sobe pelos degraus. Pedalar cansa e dá sede.
  - **Fusquete**: motor com som de marchas, buzina, ré, freio de mão,
    faróis e lanternas acesos à noite, luz de freio. Sobe meio-fio baixo, mas não a calçada alta; bate em parede e poste.
  - **Cinquentinha Jangada 50**: motor de 50cc, buzina, inclina nas curvas,
    chega a uns 50 km/h no asfalto, sobe meio-fio baixo (não a calçada alta) e sofre na areia.
  - **Outras de duas rodas**: Magrela 18 (18 marchas), Magrela Motor (não cansa), Popinha 100, Titânia 125, Titânia 150,
    Trovão 300 (a mais rápida, uns 95 km/h), Moto do Gás e Moto da Água (carregadas, mais lentas).
  - As rodas, os raios, o guidão, o volante e os pedais se mexem de verdade, e o personagem segura o guidão e pisa no
    pedal no lugar certo. Cada veículo tem quatro versões, da mais caprichada à mais simples, conforme a distância.
  - **Entrar e sair com animação**: no Fusquete a pessoa abre a porta, senta e bate a porta (pelos dois lados);
    na moto e na bicicleta, segura o guidão e passa a perna. Sem espaço em volta, entra direto.
  - **Porta-malas e motor do Fusquete** abrem e fecham com E (ou o botão na tela): como no carro de verdade,
    o porta-malas fica na frente e o motor atrás. Andando com a tampa aberta, ela bate e fecha.
  - **Terrenos diferentes**: asfalto é liso e rápido; calçamento trepida e segura a velocidade;
    areia derrapa e prende (até a pé você anda um pouco mais devagar); calçada é para ir devagar.
  - **Semáforos** em 26 cruzamentos, com linha de parada e faixa de pedestre. A tela mostra a
    velocidade, a cor do sinal à frente e a distância. Parar e esperar abrir é reconhecido; avançar o vermelho é contado
    (a polícia vai usar isso numa etapa futura).
  - **Trânsito na cidade inteira**: carros, motos e caminhões que param no vermelho, dão a vez na rotatória e na
    preferencial, mantêm distância do da frente, diminuem na lombada, param para você (a pé ou de veículo) e
    buzinam se você ficar no meio da pista.
- **Ônibus**: as linhas 101, 202, 303 e 400 rodam o tempo todo e param em 91 pontos. Espere no ponto, suba
  (R$ 1,50), viaje sentado, puxe a cordinha para descer ou pule a viagem até a parada que quiser.
  O botão ÔNIBUS do mapa grande mostra as linhas.
- Ao levantar de um assento encostado na parede, o personagem procura um lugar livre ao lado (não trava mais).
- **Cadeiras e bancos da rua** (calçadas, praça, ponto de ônibus): dá para sentar em todos.
- Bodega: rádio do Seu Zé (pede pra desligar), garrafão de água, sacos de arroz e feijão a granel, balança, interruptor do ventilador.
- **As sete lojas da avenida**, com dono, freguês e o que fazer. Todas abrem e fecham pelo horário (a porta de aço sobe
  e desce; se você estiver dentro na hora de fechar, a loja espera). Horários em `src/data/estabelecimentos.json`;
  donos, produtos, preços e falas em `src/data/lojas.json`:
  - **Fliperama Turbo** (Naldo): compre fichas no balcão e jogue quatro máquinas com recorde, totó, sinuca e dardos.
  - **Bar do Chico**: caldo, espetinho e bebida para comer sentado, dominó com a turma, TV com o jogo e forró.
  - **Lan House Conecta** (Júnior): compre meia hora, uma hora ou três e use em qualquer computador livre; o tempo que sobra fica guardado.
  - **Salão da Netinha**: corte, máquina, luzes, tintura, bigode e barba mudam o personagem de verdade, e o jogo salva.
  - **Farmácia Popular** (Dona Lúcia): soro, vitamina e outros, balança, pressão e água de graça.
  - **Restaurante Sabor** (Dona Raimunda): sirva-se no bufê ou peça um prato no caixa, sente e coma.
  - **Locadora Estrela** (Cíntia): alugue um filme, veja na TV de casa e devolva no prazo, senão paga multa.
- **Os serviços da cidade** abrem as portas: 110 interiores de 33 tipos, com horário, quem atende, o que comprar e o que fazer.
  Fichas em `src/data/servicos.json`, lugares em `src/world/city/servicos.json`, plantas em `src/world/servicos/plantas.ts`.
  O botão SERVIÇOS do mapa grande mostra onde ficam e o que está aberto.
- **Desgaste, oficinas e pintura**: bater e rodar cansam o motor (puxa menos, solta fumaça, para). Três oficinas consertam pelo tamanho do estrago, e a Funilaria e Pintura Arco-Íris muda a cor, que aparece no veículo antes de pagar.
- **Feira** aos sábados de manhã na Praça da Matriz, **racha** nas quadras e nos campos, postos com frentista, terminal e mirante.
- **Emprego no supermercado**: peça a vaga na gerência. Tem aula no primeiro dia, turno com estoque, prateleiras, caixa, troco e entrega, estrelas e cinco cargos.
- **Empregos de entregador** (pizza, gás, água e fretes): peça a vaga ao dono ou no quadro ao lado da porta. Tem aula, rota para montar no mapa, carga para arrumar ou conferir, caminho pintado na rua, prazo, carga que estraga com freada e batida, campainha, troco e cinco cargos em cada um.
- **Empregos de cozinha e balcão** (padaria, pizzaria, restaurante e bar): peça a vaga ao dono. Tem aula, comandas, massa para abrir, pratos para montar pela receita, ponto certo no fogo, conta para fechar, fiado, identidade para conferir, mesas para limpar e cinco cargos em cada um.
- **Bicos**: carregar, servir, repor, levar pão. Peça no balcão.
- **Rua e mão na massa**: táxi (ponto do Seu Nonato, na rua de casa), frentista, mecânico, pintor, fábrica e construção. Fale com quem está no lugar; tem aula, turno, estrelas e cinco cargos. Na obra, a casa que você levanta fica de pé.
- **Liceu do Bairro** (escola, 1 km a leste de casa): de segunda a sexta, das 6h30 às 17h. A Dona Lúcia, na secretaria, faz a matrícula e dá a farda. Seis aulas de 8:05 a 12:00, almoço até 14:00 e três horários de esporte ou clube até 16:00. Em cada aula o professor explica na lousa e depois vêm três rodadas de uma brincadeira, diferente em cada matéria. De tarde dá para jogar futebol, basquete, vôlei, natação e luta, ou ir ao Clube do Livro e ao Clube de Ciência, com explicação antes, níveis e as conversas com a Lívia e a Beatriz. O ônibus escolar passa na frente de casa às 7:55 e volta às 16:00. A caderneta (tecla H ou toque na faixa da aula) mostra o horário, a presença e as notas. A história tem 12 capítulos, do primeiro dia à formatura (siga a seta amarela), e dá para namorar a Lívia, a Beatriz e a Rita, com encontros pela cidade.
- **Crime e polícia** (primeira parte): tirar o motorista, quebrar o vidro ou abrir com chave mestra, fugir das viaturas, cena da prisão, cela com conversa, fiança ou pena, ficha e reputação. A explicação aparece antes do primeiro roubo.
- **Armas e hospital**: sete armas com som e animação próprios, munição com o Catraca na Vila do Morro, treino, polícia que atira, vida, e a cena da ambulância quando a vida acaba. Detalhes em [docs/PROPOSTA-CRIME.md](docs/PROPOSTA-CRIME.md).
- **Bonde do Mirante**: o vizinho Cadim, o chefe Corisco, a turma rival na Praça do Conjunto, nove missões (uma por dia, de dia ou de noite, com pontos de volta nas maiores), cargos, respeito e assalto às lojas por conta própria.
- **Restaurante da ilha** e **barcos** para alugar ou comprar com o Seu Zequinha, no cais da lagoa.
- **Academia Ferro Bruto**: aparelhos com ritmo para acertar, plano do dia ou do mês, corpo que muda (força, gordura, pernas e fôlego) conforme o treino e a comida, e golpes novos no soco.
- **Bichos de casa**: adote no Lar dos Bichos ou ganhe a confiança de um bicho de rua. Ração, água, banho, carinho, passeio na coleira. Nenhum bicho se machuca nem morre.
- **Pesca** com o Seu Raimundo: lagoa, píer e barco, 12 peixes, troféu em casa e campeonato de domingo.
- **Lazer de dia**: duas barracas na praia, a Lagoa da Floresta e o campeonato de pelada no campinho.
- **Noite**: racha de carro e moto na Rua dos Silos (toda noite, menos quarta e domingo), Noite do Grau, Baile do Treme-Terra aos sábados, balada no Centro às sextas e sábados, Cine Jangada com três filmes curtos e festa em casa com convidados, som e vizinho que reclama. Armas não entram no baile, na balada nem no cinema.
- **Jade, Renata e Yara**, paqueras de fora da escola: a Jade atende na barraca Caju de Ouro, a Renata treina na academia e a Yara organiza o racha (ela confere tudo: mentira aparece no outro dia, e palavra dada é para cumprir). Três conversas (uma por dia), telefone, presentes e três encontros da história com cada uma. O ciúme vale para todo mundo.
- **Moradores** na cidade inteira, com a rotina de cada região e hora. Dá para conversar e pedir informação, que fica marcada no mapa.
- **Dinheiro**: começa com R$ 37,50; fica sempre na tela, e o fiado aparece na pausa e na sacola.
- Sons gerados no próprio código (água, ventilador, TV, rádio, descarga, portas).
- **O começo do jogo, na Vila Nova:** avenida com comércio, Rua do Calçamento com calçada alta,
  campinho cercado de casas, praça, orelhão, ponto de ônibus, banca e uma escada que sobe para uma laje.

## Estrutura

```
src/core         loop, física (Rapier), teclado e mouse, relógio, som e jogo salvo
src/world        casa do jogador, bodega, padaria, lojas, céu, dia e noite, texturas desenhadas em código
src/visual/nivel.ts, ImagemAlta.ts   as qualidades Média e Alta: o capricho dos materiais, o reflexo da água e o acabamento do quadro
src/world/dentro    como os interiores são feitos: móveis, produtos, texturas e a luz calculada em cada cômodo
src/world/comercio  as sete lojas da avenida e quem fica dentro delas
src/world/servicos  os serviços da cidade: plantas, portas, horários, bicos, ilha, feira e quadras
src/imoveis          corretora, casas compradas, garagens, móveis, pintura e visitas
src/hotel            estadia, recepção, corredor, quartos e vista
src/corpo            academia, treino, corpo que muda e fôlego
src/pets             bichos de casa: adoção, lojas, cuidados e passeio
src/pesca            vara, peixes, píer, barco e campeonato
src/lazer            barracas da praia, Lagoa da Floresta e campeonato de pelada
src/trofeus          a estante de troféus de casa
src/noite            racha, grau, baile, balada, cinema e festa em casa
src/amizade          amigos, encontros marcados e as paqueras de fora da escola
src/negocios         banca, lava-jato e a administração dos quatro negócios
src/world/bichos    os bichos: formas e movimentos, onde cada um vive, carinho e cavalo de montar
src/world/moradores quem anda pela rua, a rotina de cada região e o racha
src/world/city   a cidade: lê o mapa, monta chão, ruas, casas, muros, árvores, água e luz por bloco
src/world/natureza  o mar, a praia, as cachoeiras, a mata, a serra e a cidade vista de longe
src/player       personagem (corpo, roupa e poses) e câmera; em real/, o personagem do teste, guardado para depois
src/interaction  sistema de interação e objetos usáveis da casa
src/trabalhos    os empregos novos: aula passo a passo, seta, o supermercado (loja, fregueses, caixa, entrega) e os entregadores (rota, carga, trilha, turno), a cozinha e o balcão (dados, comandas, fogo, aulas) e os ofícios de rua (`oficios`: fregueses de carro, táxi, posto, oficina, pintura, fábrica, obra)
src/escola       o Liceu por dentro (planta, prédio, móveis, placas), o horário, os alunos e funcionários com rotina, e as regras de presença, notas e auxílio (as lições e brincadeiras em aulas.ts, a tela em src/ui/Aula.ts, os esportes em esportes/, a história e o namoro em historia/, a encrenca, a fuga, as brigas e os grupos em Encrenca.ts e encrenca/, os clubes em clubes.ts, a tarde em Tarde.ts, o ônibus em OnibusEscolar.ts, falas em src/data/escola.json)
src/crime        roubo de veículos, reações, viaturas e policiais, estrelas, prisão, ficha e reputação (valores e falas em dados.ts)
src/economy      carteira, fiado, contas, emprego, necessidades e horários
src/data         dados editáveis (horários, produtos, itens e efeitos, receitas, empregos, contas, falas)
src/vehicles     os 29 veículos, o trânsito e as linhas de ônibus
src/ui           HUD, menu, minimapa, mapa grande, medidor, painéis e estilos
public/mapa      a cidade que o jogo carrega (feita por ferramentas/mapa)
ferramentas      gerador da cidade, estúdio de fotos dos veículos e testes automáticos
docs             planos, prints da revisão e o arquivo completo da cidade
```
