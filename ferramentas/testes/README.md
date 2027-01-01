# Testes automáticos do jogo

Scripts que abrem o jogo num Chromium sem tela (Playwright), mexem nele e medem. Servem para conferir cada entrega antes de mandar para o usuário.

## Como rodar

```bash
npx vite build                      # monta o jogo em dist/
npx vite preview --port 4173 &      # serve dist/ em http://localhost:4173/
cd ferramentas/testes
SAIDA=/tmp/fotos node vistas.cjs teste -150,100,60,0.6,-0.55,70
```

- Os scripts usam o `require('playwright')` e o Chromium já instalados na máquina (não precisa instalar nada).
- O WebGL roda no SwiftShader (processador), então os quadros por segundo não valem; contam as chamadas de desenho, os triângulos e os resultados.
- Jogo novo começa com a cena do aluguel. Para o teste ir direto ao jogo, use o endereço com `?sem-abertura` no fim: `URL_JOGO='http://localhost:4173/?sem-abertura' node furos.cjs`.
- Outro endereço no lugar de http://localhost:4173/: `URL_JOGO=http://localhost:4180/ node furos.cjs`.
- Não rode mais de dois ao mesmo tempo com desenho na tela: eles disputam o processador e os tempos deixam de valer.
- Os prints vão para a pasta da variável `SAIDA` (se não tiver, a pasta temporária do sistema). Não grave prints dentro do repositório.
- O jogo fica em `window.__game` (jogador, câmera, cidade, dados do mapa, carro, moto etc.), e os scripts usam isso para teleportar, voar e medir.
- Pontos são dados em coordenadas do jogo: `x,z` em metros (x = X − 800 e z = Z − 853,4 da cidade). Em vários scripts o ponto é `x,z,altura,yaw,pitch,distância da câmera`.
  - `yaw` = 0 olha para o norte (−z). Para olhar na direção (dx, dz), use `yaw = atan2(−dx, −dz)`. Por exemplo, −1,57 olha para o leste.

## Os scripts

| Script | O que faz | Como chamar | Resultado esperado hoje |
|---|---|---|---|
| `jogar.cjs` | Joga de verdade, com os mesmos comandos de quem joga: usa a casa toda, compra e deve na bodega, trabalha um turno na padaria, paga o aluguel, entra e usa as sete lojas da avenida, anda, corre, pula e sobe a escada da laje | `node jogar.cjs` ou as partes que quiser: `casa`, `lojas`, `trabalho`, `rua`, `fliperama`, `bar`, `lanhouse`, `salao`, `farmacia`, `restaurante`, `locadora` (ex.: `node jogar.cjs bar,salao`) | todos `OK` |
| `casa.cjs` | A casa e as contas: papel que chega, prazo, corte, vela, filtro que seca, pagar na lotérica, jogo salvo antigo; banho, dentes, roupa no tanque e no varal, TV e rádio; receitas; comer andando; vibração e controle | `node casa.cjs` ou as partes: `contas`, `rotina`, `cozinha`, `maos`, `controle`. `FOTOS=pasta` guarda fotos |
| `celular.cjs` | O celular de 2004: compra, crédito, bateria, ligação, mensagens, contatos e o joguinho do calango | `node celular.cjs` ou as partes: `compra`, `ligacao`, `bateria`, `calango`, `recados` |
| `amizade.cjs` | As seis amizades (conversa, presente, favor, empréstimo, saída) e os encontros do namoro, com furo e atraso | `node amizade.cjs` ou as partes: `perto`, `favores`, `saidas`, `namoro`, `furo` |
| `radio.cjs` | Rádio de casa e do carro, notícia do que você fez, hora certa, propaganda, e o povo que comenta conforme a fama | `node radio.cjs` ou as partes: `casa`, `noticia`, `carro`, `povo` |
| `movimento.cjs` | Feira com pechincha, vendedores ambulantes, carro de som com a promoção do dia e as cinco surpresas da rua | `node movimento.cjs` ou as partes: `feira`, `ambulantes`, `som`, `pelada`, `aniversario`, `carro`, `carteira`, `briga` |
| `comer.cjs` | Comer e beber: na mesa (põe na bandeja, paga uma vez mesmo com toque duplo, alguém serve, come tudo e levanta), para levar no mesmo preço, a mão com o item da sacola sem parar o jogo (parado e correndo), pular no meio, polícia atrás e na bicicleta | `node comer.cjs` ou as partes: `bar`, `padaria`, `bufe`, `dentro`, `ilha`, `sacola` (`FOTOS=pasta`, `ESCALA=2`, `CELULAR=1`) | tudo `OK` |
| `visual.cjs` | Mudar o visual: salão, barbearia, lojas de roupa e de calçado e guarda-roupa. Provar não cobra nem salva, sair volta como estava, pagar cobra uma vez, a cena acaba ou pula, jogo salvo antigo abre igual | `node visual.cjs` ou as partes: `salao`, `roupa`, `calcado`, `casa`, `antigo`, `uniforme`, `poses` (só fotos do corpo em várias poses; `FOTOS=pasta`, `ESCALA=2`, `CELULAR=1`) | tudo `OK` |
| `corponovo.cjs` | O personagem do teste, guardado para depois (sem opção nos Ajustes): sola no chão parado, andando e correndo, peso no celular, volta ao de sempre com outra roupa e com jogo salvo antigo. |
| `transito.cjs` | Anda o trânsito sem desenhar em vários lugares: ninguém atravessa ninguém, dá pulos, surge na frente da câmera ou trava para sempre | `node transito.cjs`, `node transito.cjs celular 60 0,14 579,-60` (segundos e lugares) | `tudo certo` |
| `rotatorias.cjs` | Nenhum caminho do trânsito passa por cima da calçada do meio (gota) ou do canteiro, e a passagem não fica lenta | `node rotatorias.cjs` | `tudo certo` |
| `pedestres.cjs` | Gente a pé nas rotatórias: ninguém pisa na roda, quem chega contorna pela calçada. `MAPA=arquivo.png` desenha os caminhos | `node pedestres.cjs`, `node pedestres.cjs 45` (segundos por rotatória) | `tudo certo` |
| `paredes.cjs` | Paredes invisíveis: raios por todas as ruas da cidade, na pista e na calçada; onde a física segura alguma coisa tem de haver desenho perto. Com `jogo`, a mesma coisa dentro do jogo, com lojas, feira e trânsito. Com `ruas`, dirige por todas as ruas do tamanho do veículo e conta o que segurou. Só a parte `jogo` abre navegador | `node paredes.cjs` (30 s), `node paredes.cjs jogo` (ou `1/2` e `2/2`; `DIA=6 HORA=8` escolhe quando), `node paredes.cjs ruas golaco` (com `calcada` no fim, sobe e desce o meio-fio; ou `titania150`, `ht1600` e `bicicleta`, esta uns 4 min) | `tudo certo`; em `ruas`, só casas, postes e árvores que se veem |
| `barreiras.cjs` | Dirige um veículo por todos os caminhos dos cruzamentos: nada invisível segura | `C=0,0,18,21,44 node barreiras.cjs bombeiros` (x,z e cruzamentos; sem `C`, todos), `SEG=60`, `TRANSITO=1` (com carros na rua; um cruzamento por vez, uns 2 min) | `tudo certo` |
| `dirigindo.cjs` | Paredes invisíveis dirigindo, com o trânsito andando. `fantasma`: carro do trânsito que se afasta não deixa a caixa de bater para trás (de carro e a pé). `dentro`: carro que entrou no do jogador não o prende. `parado:N`: com o carro do jogador parado na avenida, o trânsito contorna sem passar por dentro dele. `anel:N`: dirige de verdade a partir da vaga da missão "Piloto de fuga", e toda batida tem de ter um obstáculo ali | `node dirigindo.cjs fantasma dentro parado:1`, `SEG=70 FPS=15 node dirigindo.cjs anel:1` (número ímpar vai, par volta; `FPS=15` imita celular fraco) | `tudo certo` |
| `onibus.cjs` | Segue um ônibus de cada linha e faz a viagem de quem joga: esperar, subir pagando, puxar a cordinha, descer na calçada e pular a viagem | `node onibus.cjs`, `node onibus.cjs celular 100` (segundos por linha), `node onibus.cjs 150 linhas` e `node onibus.cjs 150 viagem` ao mesmo tempo (mais rápido) | `tudo certo` |
| `postos.cjs` | Postos e gasolina: gasto, reserva, tanque seco, empurrar, galão, guincho, a cena do frentista inteira e pulada, falta de dinheiro, posto fechado e salvar. A parte `veiculos` abastece cada um no tanque dele | `node postos.cjs cena` e `node postos.cjs seco` ao mesmo tempo, `node postos.cjs veiculos 1/6` até `6/6`, dois de cada vez (uns 45 s cada) | `tudo certo` |
| `oficinas.cjs` | Desgaste, oficinas e pintura: motor fraco, fumaça, quebrar, empurrar, remendo, guincho, batida, a cena do conserto inteira e pulada, cartela de cores, pintar, falta de dinheiro, oficina fechada e salvar. A parte `veiculos` conserta e pinta cada um | `node oficinas.cjs cena`, `pintura` e `rua`, dois de cada vez, `node oficinas.cjs veiculos 1/4` até `4/4`, dois de cada vez | `tudo certo` |
| `mercado.cjs` | O emprego no supermercado: a aula inteira (só avança quando a pessoa faz), um turno no nível 1 e outro no nível 4, e os erros (troco errado, sair no meio, faltar produto) | `node mercado.cjs aula`, `turno`, `turno4` ou `erros`, dois de cada vez (sem nada, todos) | `tudo certo` |
| `entregas.cjs` | Os empregos de entregador (pizza, gás, água e frete): o caminho pelas ruas, a aula inteira, um turno no nível 1 e outro no 4, um motorista calmo e um apressado seguindo o caminho, e os erros (carga solta, batida, atraso, botijão ruim, sumir no meio, salvar) | uma parte de cada vez, duas ao mesmo tempo: `node entregas.cjs rotas`, `erros`, `aula pizza,frete`, `turno gas,agua`, `dirige` | `TUDO CERTO` |
| `cozinha.cjs` | Os empregos de cozinha e balcão: a aula inteira de cada casa, um turno jogado seguindo o painel no ritmo de uma pessoa, e os erros (queimar, demorar, prato errado, sair no meio, salvar) | `node cozinha.cjs aula pizzaria`, `turno bar 1500` (casa e pontos de experiência), `erros restaurante`, dois de cada vez (uns 25 s cada) | `TUDO CERTO` |
| `oficios.cjs` | Táxi, frentista, mecânico, pintor, fábrica e obra: a aula inteira, um turno jogado seguindo o painel, e os erros (ninguém atendido, sair no meio, pular o tempo, salvar) | `node oficios.cjs aula taxi`, `node oficios.cjs turno pintor 800`, `node oficios.cjs erros obra` |
| `escola.cjs` | (Parte `sair`: fechar cada tipo de conversa no meio não vale nada, não prende e dá para repetir. Partes `historia` e `namoro`: os 12 capítulos até a formatura com escolhas boas e ruins, os nove encontros, fofoca, flagrante, desculpa e presentes. Partes `aprontar` e `grupos`: fuga, esconderijos, castigos, traquinagens, brigas jogadas por um robô, a Rita no almoço e as tarefas dos grupos.) O Liceu por dentro: anda a pé pelas 22 salas, um dia inteiro de aluno (matrícula, passo a passo, seis aulas, merenda, atividades, auxílio), as 27 lições com as brincadeiras (dá para acertar tudo e para errar tudo), os cinco esportes jogados por um robô (bom, parado e apertando tudo) em três níveis, os clubes, os times e as conversas, a viagem no ônibus escolar e o que dá errado (atraso, sair no meio, faltar dias, jogo salvo) | `node escola.cjs lugares`, `dia`, `esportes [qual...]`, `clubes`, `erros`, `aulas` ou `onibus`, dois de cada vez | `tudo certo` |
| `bichos.cjs` | Os bichos: quem aparece em cada lugar, patos e cisnes na água, pombos que voam e voltam, carro que não acerta nenhum, carinho, cavalo de montar, carros do trânsito que não atravessam a carroça e o peso no celular | `node bichos.cjs lugares`, `carros`, `carinho`, `cavalo`, `transito` e `peso` (até 1 min cada; dois de cada vez) | `tudo certo` |
| `graficos.cjs` | A qualidade da imagem (Econômica, Leve, Média e Alta) trocada com o jogo andando: casa, rua, água, noite, tela virada, jogo salvo antigo que não fica pesado sozinho, o peso de cada uma e os pombos que voam quando um morador passa no meio | `node graficos.cjs` e `node graficos.cjs celular` (1 a 2 min cada) | `tudo certo` |
| `servicos.cjs` | Entra e sai de cada serviço da cidade: chão, espaço para andar, coisas de usar e a calçada na saída. A parte `caminho` confere a ida a pé de cada porta até a rua; a parte `rua`, a hora de fechar, a feira de sábado, o racha, os postos e os moradores | `node servicos.cjs 1/6` até `6/6`, um de cada vez (uns 50 s cada; dois juntos se atrapalham), `node servicos.cjs caminho`, `node servicos.cjs rua` | `tudo certo` |
| `escadas.cjs` | O boneco sobe as escadas de fora das casas, do pé ao patamar de cima | `node escadas.cjs 200 1/4` até `4/4`, dois de cada vez (todas, uns 80 s cada), `node escadas.cjs 8` (8 de cada tipo) | `146 de 146 escadas sobem` |
| `quartos.cjs` | O jogo só desenha o pedaço de cada bloco que a câmera vê. Compara a imagem com a de desenhar tudo, ponto a ponto | `node quartos.cjs 60` (quantas vistas) | até 3 vistas `diferentes`, com no máximo uns 20 pontos: é a silhueta de quem a neblina já cobriu |
| `portas.cjs` | De dentro da casa e das lojas só é desenhado o que aparece pelas portas e janelas. Compara a imagem com e sem esse corte, em 24 olhares por cômodo | `node portas.cjs` | `tudo certo` |
| `limite.cjs` | O peso no celular contra o limite, nas 4 direções: os lugares do começo do jogo e mais ruas espalhadas pela cidade | `node limite.cjs 40` (quantas ruas), `node limite.cjs 40 1/2` (só metade), `node limite.cjs 0 1/1 16.5` (outra hora do dia), `node limite.cjs 0 1/2 18.5 2` (dia 2, com todas as lojas abertas), `LADOS=8 node limite.cjs` (8 direções em vez de 4), `ABERTO=1 node limite.cjs 0` (com o porta-malas e o motor do Fusquete abertos), `LUGARES='[["fila",-53.5,47]]' node limite.cjs 0` (só esses lugares) | `0 acima do limite` |
| `andar.cjs` | O boneco sobe a pé todos os becos, escadarias e trilhas, da ponta mais baixa à mais alta | `node andar.cjs` (todos), `node andar.cjs beco`, `node andar.cjs todos 1/3` | 128 caminhos, todos completos |
| `salvar.cjs` | O jogo salvo: volta igual depois de fechar a página, em outro aparelho, com arquivo estragado e com o mapa trocado | uma parte de cada vez: `node salvar.cjs aparelho`, `novo`, `internet`, `veiculos 1/2` e `veiculos 2/2` (sem nada, todas: uns 5 min) | `tudo certo` |
| `regras.cjs` | O jogo aberto com as mesmas regras de segurança da página do aplicativo (não pode buscar nada de fora nem `data:`): os veículos têm de chegar inteiros | `node regras.cjs` | `tudo certo` |
| `telas.cjs` | Todas as telas (começo, jogo, aviso, menu, voo, carro, bodega, compras, sacola, painéis das lojas, trabalho e mapa) num tamanho de celular: nada pode cobrir nada nem sair da tela. Sem número, usa 809×317, a área que sobra para o jogo dentro do aplicativo | `node telas.cjs`, `node telas.cjs 809 317 1 servicos` (as telas dos serviços da cidade), `node telas.cjs 844 390`, `node telas.cjs 412 800` (em pé); com `mercado` no fim, só as do emprego no supermercado; com `entregas`, só as dos entregadores; com `cozinha`, só as da cozinha | `tudo certo` |
| `mira.cjs` | A mira: chega perto de cada coisa que dá para usar, põe o ponto em cima e confere se é ela que fica escolhida, sem nome na tela; depois usa com o toque ou o clique | `node mira.cjs coisas 1/2` e `2/2` ao mesmo tempo, `node mira.cjs usar celular`, `node mira.cjs usar computador` | todas escolhidas (677 às 10h) e todos `OK` |
| `travadas.cjs` | Quantos desenhos a placa de vídeo prepara no meio do jogo (cada um trava a tela um instante). Tudo tem de ficar pronto na tela de carregar | `node travadas.cjs` | `tudo certo` |
| `camera.cjs` | Poste, árvore e carro não podem puxar a câmera; parede não pode ficar entre ela e o personagem | `node camera.cjs 60` (quantos objetos) | nenhum puxou, nenhuma parede no meio |
| `tremida.cjs` | Andando, correndo e dirigindo reto, com quadros de duração variada, a câmera não treme | `node tremida.cjs` | `tudo certo` (antes dava 0,5 a 1,3 m/s) |
| `tropeco.cjs` | Parede invisível no próprio pé: o corpo do boneco anda por calçadas e ruas e não pode travar sem nada na frente | `node tropeco.cjs 25 1/4` até `4/4` (30 s cada) | `0 tropeços` |
| `soco.cjs` | Soco (acerta, a pessoa foge, revida ou cai), lista de armas com a opção Mão, o mesmo botão atirando, e a tela de ajeitar os botões, que fica salva | `node soco.cjs [pasta para fotos]` (uns 40 s) | `tudo certo` |
| `memoria.cjs` | Voltas iguais pela cidade, por dentro das lojas ou em brigas: o que fica guardado não pode crescer a cada volta | `node memoria.cjs 4 rua`, `node memoria.cjs 5 lojas`, `node memoria.cjs 4 crime` | `tudo certo` |
| `moto-na-porta.cjs` | Dois toques com a moto na porta da loja: ninguém fica preso | `node moto-na-porta.cjs` | `tudo certo` |
| `lojas.cjs` | A loja se monta com o jogador chegando perto; pela porta de enrolar entra andando, pela de vidro ou madeira abre a porta, sem tela escura; passando rente não entra | `node lojas.cjs` ou `node lojas.cjs pasta` (com fotos) | `tudo certo` |
| `avulsos.cjs` | Consertos pequenos: dormir com dois toques, aluguel muito atrasado, aviso tapado por outro, placa de vídeo que some e volta | `node avulsos.cjs` | `tudo certo` |
| `dev.cjs` | O modo desenvolvedor: senha, data, tempo, voo, colisões e veículo de teste; e o jogo que segue depois de um erro numa parte | `SENHA=... node dev.cjs - celular` (sem `SENHA`, ativa direto) | `tudo certo` |
| `rodas.cjs` | A folga entre o pneu desenhado e a rua desenhada, em mm: todos os veículos parados e com alguém em cima (plano, ladeira, calçada, cruzamento), um de cada tipo andando, e os do trânsito. É uma conta: não abre navegador | `node rodas.cjs` (uns 45 s) | `tudo certo` |
| `grau.cjs` | O grau na Magrela e na Titânia 150: sobe, fica no equilíbrio com a roda de trás no chão, desce ao soltar e ao frear, cai se passar do ponto e levanta. Com `celular`, confere o botão | `node grau.cjs - celular` | tudo `ok` |
| `paqueras.cjs` | Jade, Renata e Yara: conversas, gostos, encontros, ciúme, telefone, a palavra e a mentira que a Yara descobre, e o salvamento (partes: `conversa jeito encontros ciume salva yara yara-encontros`) |
| `racha.cjs` | Racha da Rua dos Silos: a mesa da Yara, a arrancada com marchas, a volta no bairro de carro e de moto, a lista até o Rei, a polícia e o salvamento (partes: `mesa reta volta moto policia salvo`) |
| `noite-do-grau.cjs` | Noite do Grau: inscrição, três passadas de bicicleta e de moto, queda, placas dos jurados, prêmio, troféu e salvamento (partes: `bike moto queda salvo`) |
| `baile.cjs` | Baile do Treme-Terra: explicação, dança no ritmo (um robô aperta as setas), batalha, prêmio, troféu, arma proibida, barracas, peso e salvamento (partes: `roda batalha resto`) |
| `balada.cjs` | Clube Lua Nova: revista na porta, roupa, arma, bar, tontura, pista, camarote, confusão, expulsão, peso e salvamento (partes: `porta bar confusao resto`) |
| `cinema.cjs` | Cine Jangada: bilheteria, pipoca, ir só e acompanhado, cochicho, conversa na saída, os três filmes até o fim, peso e salvamento (partes: `compra junto acao terror comedia resto`) |
| `festa.cjs` | Festa em casa: convite, sala arrumada nas cinco casas sem ninguém em cima de ninguém, servir, conversar, dançar, vizinho, polícia, duas namoradas juntas, bagunça, peso e salvamento (partes: `convite casas rua fim`) |
| `dirigir.cjs` | O Fusca percorre sozinho todas as ruas de carro com mais de 120 m, de ponta a ponta, com a física do jogo e as casas no lugar. O motorista freia antes das curvas e larga depois da rotatória quando a rua nasce numa | `node dirigir.cjs todas 1/3`, `2/3` e `3/3` ao mesmo tempo (uns 90 s cada), `node dirigir.cjs` (todas de uma vez) ou `node dirigir.cjs av_quinze` (uma via ou um tipo) | `104 vias, 104 completas; problemas: 0` |
| `batida.cjs` | Dirige uma via e mostra a primeira batida e o que estava perto (caixas de casas, cilindros de árvores e postes) | `node batida.cjs ladeira_cruzeiro` | — |
| `amassar.cjs` | Lataria que afunda onde bateu (leve, média, forte), farol, vidro, outro carro e jogo salvo | `node amassar.cjs` | `tudo certo` |
| `atropelar.cjs` | Atropelamento devagar, médio e rápido, reflexo de quem está na rua, aluno sempre escapa, polícia, ajudar e ambulância | `node atropelar.cjs [bate\|escola\|socorro]` | `tudo certo` |
| `colisao.cjs` | O boneco anda contra 5 fachadas; não pode atravessar | `node colisao.cjs` | 5 × `OK` |
| `furos.cjs` | Procura o chão furando o asfalto ou os cruzamentos | `node furos.cjs` | `furos: 0` |
| `caixas.cjs` | Toda caixa d'água da cidade tem de estar apoiada num telhado | `node caixas.cjs` | `tudo certo` (1.299 caixas) |
| `subidas.cjs` | Onde a malha da rua teve de subir sobre o chão (maiores subidas por via) | `node subidas.cjs` | a maior tem 0,16 m |
| `peso.cjs` | Chamadas de desenho, triângulos, blocos e colisores em vários pontos, mais o tempo de montagem por parte | `node peso.cjs celular -91.4,-76.8,2,2.2,-0.12,14 0,125,2,0,-0.1,14` | celular: até 150 chamadas e 300 mil triângulos |
| `quebra.cjs` | Triângulos na tela por tipo de objeto (casas, ruas, chão, veículos…) no celular | `node quebra.cjs start 0,125,2,0,-0.1,14` | — |
| `vistas.cjs` | Prints em pontos dados (o boneco some), de dia ou de noite | `node vistas.cjs prefixo x,z,h,yaw,pitch,dist ... [--hora=21] [--celular]`; também `pontes`, `rotatorias`, `galerias` | — |
| `rua.cjs` | Prints no meio de uma rua de cada região, olhando ao longo dela | `node rua.cjs prefixo vilanova:2 morro:3 centro:1 praia:0 [--hora=21] [--celular]` | — |
| `voo.cjs` | Voo no computador: decolar, subir, pousar (terra, água, perto da casa) e o mapa grande | `node voo.cjs voo` e `node voo.cjs mapa` ao mesmo tempo (uns 90 s) | `erros []` |
| `voo-cel.cjs` | Voo e mapa no celular: botões, tocar no minimapa, pinça, marcar e voar até lá | `node voo-cel.cjs` | `erros []` |
| `volta.cjs` | Teste rápido de cada veículo numa rua só: mãos e pés no lugar, entra e sai pelos dois lados, anda, freia, dá ré e dobra para os dois lados | `node volta.cjs todos 1/4` até `4/4`, dois de cada vez (uns 2 min cada), `node volta.cjs trovao,motoGas` | todos `ok` |
| `abrir.cjs` | Abre e fecha cada porta e cada tampa de cada carro com o personagem, confere se a mão acompanha, se tudo fecha andando, as sirenes, os letreiros e a festa da Carreta | `node abrir.cjs 1/2` e `2/2` ao mesmo tempo | `tudo certo` |
| `patio.cjs` | Os sete grandes saem do terreno pelo portão, entram na avenida, param e dão ré; confere se nada prende e se o reboque da Carreta acompanha | `node patio.cjs 1/2` e `2/2` ao mesmo tempo (uns 20 s) | `tudo certo` |
| `agua-ar.cjs` | Os quatro da água perto do cais (andar, frear, ré, dobrar, encostar no cais, descer na margem) e o helicóptero (subir, parar no ar, pousar na laje, na rua e na ilha, recusar a água, não encostar a hélice) | `node agua-ar.cjs pedalinho,barquinho,helicoptero` e `node agua-ar.cjs lancha,jetski` ao mesmo tempo (uns 60 s) | `tudo certo` |
| `natureza.cjs` | Anda da trilha até embaixo das duas cachoeiras e volta, toma o banho, entra no mar até a água funda e volta, empurra a grade do mirante para todos os lados e a mureta da serra | `node natureza.cjs` (uns 30 s) | `tudo certo` |
| `marcos.cjs` | Sobe e desce a escadaria do morro, vai até a porta da igreja, toca o sino, chega no vidro do shopping, separa sucata até o limite do dia, vai e volta pelo píer, empurra os guarda-corpos e pesca | `node marcos.cjs escada`, `igreja`, `patio` e `pier`, dois ao mesmo tempo (20 s a 1 min cada) | `tudo certo` |
| `lados.cjs` | Entra e sai de cada veículo pelos dois lados, com as animações em tempo de jogo | `node lados.cjs celular`, `node lados.cjs computador car` (só um: `bike`, `car` ou `moto`) | todos `entrou: true saiu: true` |
| `cenas.cjs` | Animações dos veículos: mão na maçaneta, no guidão e nas tampas, pausa, lugar apertado, salvar no meio, sair em lugar livre, tampas que batem andando | `node cenas.cjs entrar`, `node cenas.cjs tampas` | `tudo certo` |
| `maos.cjs` | As mãos chegam ao guidão ou ao volante e os pés aos pedais, com a direção reta e virada | `node maos.cjs` | `tudo certo` |
| `carga.cjs` | Carrega o jogo e mede a cidade em volta do início | `node carga.cjs celular` | — |
| `praca.cjs` | Pouso do voo em cima da praça perto da casa e controles de subir e descer | `node praca.cjs` | `erros []` |
| `comprar.cjs` | Compra e dirige um veículo de cada nas três lojas, salva e volta, aluga barco na praia e confere que o roubado some de longe. Partes: `bicicletas,motos`, `carros`, `resto`. |
| `tarefas.cjs` | Avisos do aluguel, cadeado e pagar para voltar; a tarefa do Seu Genival, com briga só de soco; os veículos de prêmio, inclusive para quem já fez as missões. |

O `rua.cjs` aceita a região das vias no mapa (`vilanova`, `morro`, `centro`, `esperanca`, `praia`, `residencial`, `alto`, `jardim`, `palmeiras`, `lagoa`, `industrial`, `distrito`, `rural`, `serra`, `mata` ou `publica`) ou o id de uma via (por exemplo `av_quinze`). O número depois dos dois-pontos escolhe a via da lista e o seguinte, a fração do comprimento (0,5 = meio).

## Fotos de estúdio dos veículos

O [`estudio.cjs`](../veiculos/estudio.cjs) desenha só o veículo, sem abrir o jogo (uns 10 s), de qualquer lado e em qualquer das quatro versões:

```bash
node ferramentas/veiculos/estudio.cjs saida.png 2 960x600 '[{"veiculo":"fusca","volta":35,"nivel":0},{"veiculo":"bicicleta","volta":90,"nivel":1}]'
```

`volta` é o lado de onde se olha, em graus (0 = de frente); `nivel` vai de 0 (perto, no computador) a 3 (longe). Com `"modo":"verso"` as partes do avesso aparecem em rosa. Para ver aberto, junte o estado das peças, de 0 a 1: `"estado":{"portaE":1,"capo":1,"tampa":1}` (`capo` é a tampa da frente, `tampa` é a do motor).

O [`cena.cjs`](../veiculos/cena.cjs) mostra uma animação quadro a quadro, dentro do jogo, com o personagem:

```bash
node ferramentas/veiculos/cena.cjs saida.png 4 480x420 '{"v":"car","lado":1,"cena":"entra","t":[0.4,0.8,1.2,1.6],"de":[3.7,1.75,-1.6],"para":[0.75,0.82,0.1]}'
```

`v` é `car`, `moto`, `bike` ou o id do veículo (`trovao`, `motoGas`…); `lugar` é `[x, z, rumo]`, se quiser em outro ponto; `cena` é `entra`, `capo` ou `tampa`; `t` são os segundos da animação; `de` e `para` são a câmera e o alvo nas medidas do veículo (esquerda, cima, frente).
