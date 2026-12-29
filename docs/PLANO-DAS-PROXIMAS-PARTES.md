# Próximas partes do Bairro Real

> Dezembro de 2026. O mapa está completo ([PLANO-DO-MAPA.md](PLANO-DO-MAPA.md)). Aqui fica o que vamos **ajeitar** e o que vamos **adicionar**.
> **Regra:** antes de começar cada parte, a ideia principal dela é conversada e fechada com o dono do jogo. Os itens "a decidir" são o assunto dessa conversa.
> Ordem combinada: primeiro os **empregos**, um grupo de cada vez, depois a **escola**. As outras partes ainda vão ser conversadas.

## 1. O que vamos ajeitar

| # | Defeito | O que já se sabe | Situação |
|---|---|---|---|
| A1 | Carros muito lentos na rotatória | A média de uma passagem foi de 13 para 27 km/h. O carro só freia onde a curva pede; antes o ponto mais fechado segurava a volta inteira | Pronto |
| A2 | Carros sobem na calçada do meio da rua, antes da rotatória | De 133 caminhos em cima dela para nenhum, nas 13 rotatórias. As calçadas que avançavam para dentro da roda foram para a borda, e as ruas pequenas que encostam ao lado ganharam conversão certa | Pronto |
| A3 | Barreiras invisíveis | O próprio chão e quem encosta por trás ou de lado não seguram mais o veículo; parede, muro e degrau alto continuam segurando. O caminhão passou nos cruzamentos do morro que travavam, e a moto e o caminhão passaram com trânsito ligado perto de onde foram as fotos | Pronto, falta confirmar jogando |
| A4 | Risco preto no encaixe das ruas | Era a beirada em pé da peça do cruzamento. Virou uma emenda inclinada da cor da rua | Pronto |
| A5 | Gente a pé atravessa a rotatória pelo meio | Quem anda na calçada seguia a rua em linha reta, por dentro da roda. Agora contorna pela calçada e segue pela rua seguinte; onde não há calçada, dá meia-volta | Pronto |
| A7 | Rua da Pipa um pouco pesada no celular | Quando a tela do celular enche demais, os detalhes e objetos pequenos passam a aparecer de mais perto, e voltam quando esvazia. De 317 para 284 mil triângulos | Pronto |
| A8 | Conversa sem saída | Toda conversa tem o botão Sair (ou Esc) | Pronto |
| A9 | Rodas afundando no chão | A altura das rodas segue o chão desenhado, em todos os veículos | Pronto |
| A10 | Companheiros parados na loja dos Dois Irmãos | Eles acham outro caminho; se em 20 s não houver, aparecem no destino. A missão não trava mais | Pronto |
| A11 | Paredes invisíveis | Achada a causa: não havia parede. O pé do boneco às vezes agarrava no próprio chão plano, na quina da calçada ou numa porta encostada. Corrigido e com teste próprio (`tropeco.cjs`) | Pronto |
| A12 | Quem passava na rua tomava a vez da Dona Socorro na hora de pagar o aluguel | Quem está só de passagem perde a vez para quem tem serviço | Pronto |
| A13 | Dois toques com a moto na porta da loja | Não dá mais para montar passando pela porta, nem entrar na loja montado | Pronto |
| A14 | Frete que não chegava | Não aconteceu mais: 11 rotas seguidas até o destino com a carga inteira. A causa provável eram as paredes invisíveis (A11) | Sem repetir |
| A15 | Memória crescendo em viagem longa | Na rua fica estável. As lojas deixavam peças pequenas sem devolver; corrigido e com teste próprio (`memoria.cjs`) | Pronto |
| A16 | "Tá quase fechando" na fábrica | Era verdade (sábado fecha às 11h), mas não dizia a hora. Agora o chefe diz a que horas fecha | Pronto |
| A17 | Sala escura de manhã, camisa do Cadim igual à do jogador, mão longe na porta de trás do táxi, controle de andar invisível | Corrigidos | Pronto |
| A6 | Outros defeitos que aparecerem no teste do jogo | O dono do jogo está testando | Aberto |
| A18 | Paredes invisíveis dirigindo | Duas causas. 1) O carro do trânsito que se afastava deixava a parte sólida dele parada na rua, sem desenho; agora ela é guardada embaixo do mapa. 2) Quem vinha atrás contornava o carro parado sem espaço e entrava nele, e os dois ficavam presos; agora para mais longe, dá ré se precisar, só contorna se couber, e quem ficou dentro de outro consegue sair. Teste próprio (`dirigindo.cjs`) que dirige de verdade no meio do trânsito | Pronto |

## 2. O que vamos adicionar

### Parte 9. Personagem
- Base mais realista com animações fluidas, **em teste pelo dono do jogo**, que envia o modelo quando ficar pronto.
- **Feito:** cabelo, barba e roupa por peça nos salões, nas lojas e no guarda-roupa de casa (`src/visual`).
- Depois: tela de criação (rosto, pele, corpo, nome e apelido).
- A decidir: se os moradores também usam a base nova ou uma versão mais leve dela.

### Parte 10. Crime, polícia e prisão
**Plano combinado e entregas em `PROPOSTA-CRIME.md`. Entrega 1 (polícia, estrelas, prisão, fiança, reputação e roubo de veículos) feita, esperando aprovação.** As decisões de lá valem no lugar do que está aberto abaixo e nas partes 11 e 12.
- Crimes, testemunhas, nível de procurado e viaturas.
- Preso, o personagem fica **na cela até pagar a fiança**, ou **pula a prisão e o tempo passa junto**.
- Trocar tiro com a polícia pode matar. Aí vem a **cena da ambulância**: ela chega, leva ao hospital, e ele **acorda preso depois de se recuperar**. Dali, paga a fiança ou pula o tempo.
- Ficha suja: diminui a chance de ser aceito nos empregos. **Quem rouba uma loja não é contratado nela.**
- **Blitz:** pego dirigindo e sem fugir, o carro é apreendido e o jogador o perde.
- A decidir: valor da fiança, tempo de prisão, se a ficha limpa com o tempo, e se a blitz só pega quem não tem carteira.

### Parte 11. Armas
- A decidir: quais armas, onde ficam ou com quem se compram, preço e munição.

### Parte 12. Facções
- Duas facções inventadas, em guerra. A **A** fica no morro, na favela mais perto da casa do personagem. A **B** fica em outra parte pobre da cidade.
- A decidir: nomes, cores, chefes e até onde vai cada território. Decidido: o jogador é sempre do Bonde do Mirante, da Vila do Morro; a rival é a Turma do Trilho.

### Parte 13. Estudo e empregos
**Empregos (em andamento).** O personagem tem 18 anos e começa sempre como funcionário. Comprar lojas e prédios fica para mais tarde.

Todo emprego novo tem três coisas:
- **Aula no primeiro dia:** o chefe ensina uma coisa de cada vez, com seta no lugar certo. Só avança quando a pessoa faz. Dá para pular e para rever.
- **Turno:** começo calmo, movimento crescendo, hora do aperto e resumo com o dinheiro e até 3 estrelas.
- **Evolução:** sobe de nível, ganha mais e recebe tarefas novas.

| Ordem | Grupo | Situação |
|---|---|---|
| 1 | Supermercado (o modelo dos outros) | **Feito e aprovado** |
| 2 | Entregas: pizza, gás, água e fretes (arrumar a carga, rota, não estragar, prazo) | **Feito e aprovado** |
| 3 | Cozinha e balcão: padaria melhorada, pizzaria, restaurante e bar | Pronto, falta o teste de quem joga |
| 4 | Rua e mão na massa: táxi, frentista, mecânico, pintor, fábrica e construção | Pronto e aprovado |

Os bicos pequenos que sobrarem usam o sistema do emprego mais parecido.

**Supermercado, como ficou** (vale para os dois da cidade):
- Peça a vaga na gerência, ao Seu Arnaldo. O turno dura 8 minutos de verdade e o relógio para nas telas de escolher.
- Tarefas: bater o ponto, buscar caixa no estoque, repor a prateleira certa, passar as compras no leitor, pesar fruta, dar o troco, conferir a entrega (devolver vencido, estragado e o que não foi pedido), limpar o chão e ajudar freguês a achar o produto.
- As prateleiras esvaziam de verdade. Os fregueses andam, escolhem, entram na fila, perdem a paciência e podem ir embora.
- Cargos: Novato, Repositor, Caixa, Fiscal de loja e Encarregado. A diária vai de R$ 12 a R$ 28, mais fregueses atendidos, gorjetas e prêmio pelas estrelas. Troco a mais é descontado.

**Entregas, como ficou** (quatro empregos, cada um com os seus cargos e o seu turno por dia):
- Peça a vaga ao dono ou no quadro ao lado da porta: pizza nas duas pizzarias, gás e água no depósito, frete nas duas lojas de construção. As fábricas só aceitam motorista de frete do nível 3 para cima, com o caminhão grande.
- O veículo é da firma: aparece na porta de tanque cheio e volta para o lugar dele no fim. Batida é descontada.
- Quem despacha fica na calçada. A pessoa escolhe a ordem das paradas no mapa e vê se chega no prazo. A partir do nível 2 aparecem pedidos urgentes.
- Pizza e frete: arrumar o baú ou a carroceria (pesado embaixo, frágil em cima, o que sai primeiro à mão). Gás e água: conferir cada um e deixar o ruim de lado.
- O caminho fica pintado na rua, no minimapa e no mapa grande. Freada forte, curva fechada e batida estragam a carga, mais ainda se ela ficou solta.
- Na porta: tocar a campainha, entregar, dar o troco e, no gás e na água, levar o vazio de volta. Carga destruída é recusada.
- Os bicos antigos de pizza, gás, água e frete saíram, porque viraram estes empregos.

**Cozinha e balcão, como ficou** (padaria, pizzaria, restaurante e bar, cada um com cinco cargos):
- Um sistema só para as quatro casas. Cada pedido vira uma comanda no canto da tela, com o desenho do prato e a paciência do freguês. O painel diz o próximo passo e a seta mostra onde.
- Preparo com as mãos: abrir a massa, montar pela receita, assar, cortar, encher o copo. No fogo, um relógio em cima de cada coisa: amarelo assando, verde no ponto, vermelho queimando. Queimou, vai para o lixo.
- **Padaria Pão Quente:** o horário, o ponto, as faltas e as advertências continuam iguais, e jogo salvo antigo funciona. O balcão atende até quatro pessoas ao mesmo tempo, o pão acaba (fornada no forno) e o cardápio cresce: pão na chapa, misto, tapioca e cuscuz.
- **Pizzaria** (as duas da cidade): sete sabores no forno a lenha.
- **Restaurante:** anotar na mesa, carne na chapa, montar o prato feito, servir, fechar a conta somando os preços e limpar a mesa.
- **Bar** (os sete que não são lanchonete): cerveja na torneira, drinques, espetinho na brasa, fiado com limite no caderno e identidade de quem parece novo. Vender bebida para menor dá desconto e bronca.
- As receitas ficam abertas nos dois primeiros níveis; do terceiro em diante, são de cabeça (dá para espiar).
- Os bicos antigos do bar, do restaurante e da pizzaria saíram, porque viraram estes empregos. Lanchonetes e as outras padarias continuam com bico.

**Rua e mão na massa, como ficou** (seis trabalhos, cada um com cinco cargos, aula no primeiro dia, turno e estrelas):
- **Táxi:** fala-se com o Seu Nonato, no ponto da rua de casa, ao lado do Santino. O rádio oferece corridas (distância, valor e jeito do passageiro), as setas mostram o caminho, o passageiro reclama de freada e curva brusca, e no fim tem troco. Pressa, enjoo, bagagem e turista mudam a gorjeta. Quem já tinha corridas no jogo antigo entra com experiência.
- **Frentista** (os cinco postos): os veículos chegam da rua e param na bomba. Atender, escolher o bico certo, parar no valor pedido, limpar o vidro, calibrar e receber. O que passa do valor sai do bolso.
- **Mecânico** (as três oficinas): ouvir a queixa, achar a peça ruim no motor, pegar a nova no carrinho, trocar e testar.
- **Pintor:** lixar, misturar as tintas até dar a cor pedida e pintar sem escorrer. O carro muda de cor de verdade.
- **Fábrica** (as seis): tirar o defeituoso da esteira, embalar pela nota e levar ao palete da cidade certa.
- **Construção:** três lotes vazios (perto de casa, da Pau-Brasil e da Constrular). A casa sobe serviço por serviço, do alicerce à pintura, e fica de pé para sempre.
- Os bicos de carregar na oficina, na fábrica e na loja de material saíram; no lugar entrou o emprego (a loja de material marca a obra no mapa).

**Escola (entrega 1 aprovada com correções; entrega 2, as aulas da manhã, aprovada; entrega 3, esportes e clubes, aprovada; entrega 4, aprontar, fugir, brigas e grupos, aprovada; entrega 5, história e namoro, esperando aprovação: ver `PROPOSTA-ESCOLA.md`).** O personagem tem 18 anos e termina o 3º ano do ensino médio.
- Rotina: sino, chamada, matérias diferentes por dia, recreio, merenda e saída.
- As matérias são minijogos que dão vantagem fora dela (matemática ajuda no troco, educação física no fôlego).
- Aprontar: bombinha, matar aula, pular o muro, fugir do inspetor e parar na diretoria.
- Missões só da escola por enquanto, com grupos de alunos, professores e rivais. Tudo com nomes inventados.
- Cursos e carteira de motorista vêm depois, para quem quiser.

### Parte 14. Gasolina, desgaste, oficina e pintura
**Feito e aprovado (14a): postos, gasolina e a cena do frentista.**
- Cinco postos: Oeste (o principal, 24 horas), Leste, Lagoa e dois pequenos novos (Posto Caju, entre a casa e o Centro, e Posto Palmeiras, no sul).
- Cada veículo tem o seu tanque, gasta diferente e avisa na reserva. Se acabar na rua: empurrar, pedir um galão (R$ 12) ou chamar o guincho (R$ 25). O veículo nunca some.
- O frentista vem até a janela, a pessoa escolhe R$ 5, 10, 20 ou completar e passa a cena de cinema (dá para pular). O dinheiro e a gasolina são acertados na escolha.
- Bicicleta comum, barcos e helicóptero não gastam por enquanto.

**Feito e aprovado (14b): desgaste, oficinas e pintura.**
- Rodar gasta o motor devagar (uns cinco tanques até parar) e batida gasta mais depressa. Primeiro ele puxa menos, depois solta fumaça e falha, até parar. A lataria fica suja, riscada e amassada.
- Quebrou na rua: empurrar, remendo na hora (R$ 20, só para chegar na oficina) ou guincho (R$ 30). O veículo nunca some.
- As três oficinas têm mecânico na porta: orçamento pelo estrago (tudo ou só o motor) e a cena dele abrindo o capô e consertando. A Pesadão, no sul, abre 24 horas. A Motor Forte ganhou pátio e portão largo.
- Funilaria e Pintura Arco-Íris, na Rua da Oficina: 24 cores, a cor aparece no veículo antes de pagar, cena do pintor, e a cor fica salva. Pintar também tira os riscos. Táxi, viatura, ambulância, bombeiros e escolar não se pintam.
- Barcos, helicóptero e bicicleta comum não estragam por enquanto.

**Feito, esperando aprovação: dar grau.**
- Só na Magrela da casa e na Titânia 150. Segurar o botão Grau (ou G) acima de uns 11 km/h levanta a frente; soltar ou frear baixa; segurar demais derruba.
- Falta: pôr nas outras bicicletas e motos (tabela `GRAU` em `src/vehicles/Vehicle.ts`). A polícia ainda não liga para o grau: fica para a polícia de trânsito.

### Parte 15. História
- Gira em torno da guerra da facção **A contra a B**. O protagonista entra na A.
- Personagens: quem apresenta ele à facção, quem passa a primeira missão, os vilões, os das outras missões e, talvez, uma história de **amor e crime**.
- Os caminhos (crime, trabalho, estudo e gamer) são livres: dá para fazer **todos ou nenhum**, e **um afeta o outro**.
- A decidir: o roteiro, os nomes e os finais.

### Parte 16. Clima, festa junina e acabamento
- Chuva, festa junina, mais sons e um teste longo do jogo inteiro.
