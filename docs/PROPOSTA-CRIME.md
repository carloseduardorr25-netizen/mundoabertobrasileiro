# Crime, polícia e armas

Plano combinado com o dono do jogo. Tudo inventado: facções, nomes e marcas. O tom é sem glamour: crime dá dinheiro rápido e cobra caro (prisão, ficha suja, portas que se fecham).

## Decisões
- O jogador entra sempre na facção da Vila do Morro: **Bonde do Mirante**. A rival é a **Turma do Trilho**, do outro lado da cidade.
- A ficha suja se limpa **pagando a advogada** ou **cumprindo a pena**. Com a ficha limpa, dá para fazer o concurso e virar policial.
- Sangue: só efeito leve.
- Armas ficam no inventário, mas não podem ser sacadas em escola, igreja e outros lugares sensíveis que vierem depois. O resto pode ser roubado.
- Arma só se consegue na favela, em missão ou comprando.
- Quem é tirado do veículo reage de jeitos diferentes: corre, se rende, briga e, raramente, puxa uma arma.

## Entregas
1. **Polícia, procurado, prisão, fiança, reputação e roubo de veículos** (feita).
2. **Armas, mira, tiro e hospital** (feita).
3. **Vizinho, favela, facções e as cinco primeiras missões** (feita, esperando aprovação).
4. Missões grandes até o topo.
5. Concurso e carreira de policial.
6. Polícia de trânsito, blitz, multa e carro apreendido (ficou por último, a pedido).

Cada entrega começa com uma explicação clara dentro do jogo.

Hierarquia no Bonde: Novato, Piloto, Soldado, Gerente, Braço direito.

## Entrega 1

**Roubar com gente dentro.** Com o carro ou a moto parados, chegar na porta do motorista e usar "Tirar o motorista" (ou "Tomar a moto"). A porta abre, a pessoa é puxada e cai sentada no chão. Depois:
- **corre** gritando por socorro;
- **se rende**, de mãos para cima, e se afasta de costas;
- **briga**: dá socos e segura o jogador fora do carro até levar três empurrões;
- **puxa uma arma**: bem raro (menos de 3 em cada 100). Atira até cinco vezes e foge.

Com uma arma na mão do jogador, quase todos se rendem ou correm.

**Veículo estacionado.** Agora há carros e motos no meio-fio.
- Quebrar o vidro: barulho, chance de alarme e número de pancadas conforme o carro.
- Chave mestra (Seu Biu, no ferro-velho, R$ 18,00): brincadeira de travar os pinos, silenciosa. Três erros gastam a chave.

**Depois do roubo.** Ficar com o veículo (até três), mudar a cor na funilaria para ninguém reconhecer, ou vender no ferro-velho (dois por dia).

**Polícia.** Quem viu liga do orelhão e a polícia demora um pouco. São cinco estrelas; quanto mais, mais viaturas (até quatro). Elas seguem pelas ruas, desviam, encostam, e os policiais descem e correm atrás. Os pontos azuis no minimapa são as viaturas. Fora da vista, as estrelas piscam e se apagam. Com a polícia olhando, ninguém abre a porta para o jogador entrar.

**Prisão.** Ao ser pego passa uma cena de uns 20 segundos: mãos para cima, algema, o caminho até a traseira da viatura, a tampa que fecha, a viatura indo embora e o portão da cela trancando. Dá para pular; quem pula (ou fecha o jogo no meio) já está preso do mesmo jeito. O veículo roubado é apreendido.

**Cela.** Grade na frente e do lado livre, com portão, e um banco onde dá para sentar. Há sempre alguém preso sentado lá: são três pessoas, uma por dia, cada uma com suas conversas (e algumas dicas). Quem entra na delegacia em liberdade também pode puxar assunto pela grade.

| Estrelas | Fiança | Pena |
|---|---|---|
| 1 | R$ 20 | 6 horas |
| 2 | R$ 40 | 12 horas |
| 3 | R$ 70 | 24 horas |
| 4 | R$ 120 | 36 horas |
| 5 | R$ 200 | 48 horas |

Pagar a fiança solta na hora, com a ficha suja. Cumprir a pena passa o tempo e limpa a ficha. A Doutora Salete, no balcão da delegacia, também limpa: R$ 50,00 mais R$ 25,00 por prisão.

**Reputação.** De 0 a 100, começa em 50. Cai com crime e prisão e volta aos poucos, dia a dia. Baixa, ninguém vende fiado.

**Emprego.** Loja assaltada nunca mais contrata; as outras contratam. Depois da quinta missão o jogador fica famoso: perto da Vila do Morro (420 m) ninguém dá emprego, longe dali sim. A ficha suja só fecha a porta do concurso da polícia.

**Assaltos na avenida.** As nove lojas do começo, abertas para a rua, também podem ser assaltadas (`src/crime/AssaltoLoja.ts`). A polícia só vem depois que se sai. Quem trabalha na padaria e a assalta perde o emprego.

## Entrega 2: armas e hospital

**Catraca.** A barraca dele fica na beira da rua da Vila do Morro e aparece no mapa. Arma nova só se ganha em missão (entrega 3); ele vende a munição das que o jogador já tem e, com o tempo, as granadas. Depois da primeira missão vêm a explicação dos controles e o treino das cinco latinhas; ali ninguém chama a polícia.

**Controles.** Computador: F saca e guarda, 1 a 7 escolhem, botão direito mira, esquerdo atira, R troca o pente; na granada, segurar puxa o pino e soltar joga. Celular: botões da arma, de atirar (arrastar nele gira a vista), mirar, trocar o pente e guardar.

**Onde não pode.** Dentro de prédio (menos nas lojas que se pode assaltar), em serviço, e a menos de 28 m de escola, igreja, posto de saúde, hospital e delegacia. A arma continua com o jogador. Quem usa farda da escola nunca pode ser acertado nem assaltado.

**O que o tiro faz.** Assusta quem está perto e traz a polícia. Acertar alguém ou um policial sobe as estrelas. Com a arma na mão dá para assaltar quem passa. O efeito de sangue é só uma névoa e poucas gotas que somem.

**Polícia armada.** Atira em quem está armado, em quem atirou há pouco e em quem foge com quatro estrelas. Guardar a arma e parar faz com que prendam em vez de atirar. Correr, se esconder e jogar fumaça diminuem os acertos. Preso, o jogador perde a munição e as granadas, mas não as armas.

**Vida.** De 0 a 100. Depois de 9 segundos sem apanhar, volta sozinha.

**"SE LASCOU".** Sem vida: a pessoa cai, a tela fica preta com o aviso, a ambulância está na rua com dois socorristas, que a põem na maca e a levam. Ela acorda no hospital, a Dra. Socorro dá alta e os remédios custam R$ 30 (ou o que tiver). As estrelas somem e as coisas ficam. Dá para pular.

**Perseguição de carro.** As viaturas seguem quem foge dirigindo em vez de descer a pé quando o perdem de vista, desviam sem bater na esquina e chegam mais perto.

## Entrega 3: Bonde do Mirante e as primeiras missões

**Cadim, o vizinho.** Fica na calçada perto da casa, das 6h30 às 21h30. Chama quem passa, explica a favela, o crime e com quem falar, e marca o chefe no mapa. Dá para ir direto ao morro sem falar com ele.

**Corisco, o chefe.** Fica no mato do lado da barraca do Catraca. A primeira conversa põe o jogador no Bonde como Novato. As missões vêm em ordem; pode-se dizer "agora não" e voltar depois. Ele não dá missão a quem chega com a polícia atrás ou em serviço.

| Missão | O que se faz | Ganha |
|---|---|---|
| 1. Piloto de fuga | dirigir, esperar o assalto na porta, despistar a polícia e voltar ao morro | Pistola Jangada e R$ 120 |
| 2. Mão na massa | entrar na loja, apontar para o dono, pegar três mercadorias e fugir | Mini Urutu e R$ 100, mais o que levou |
| 3. Acerto na praça | enfrentar a Turma do Trilho com a turma do Bonde | MP Carcará e R$ 200 |
| 4. O morro não desce | segurar a operação da polícia na barraca | AK Mandacaru e R$ 250 |
| 5. Um tiro só | subir de elevador ao terraço do Hotel Central, acertar de longe o Doutor Haroldo, descer e fugir | Rifle Teju e R$ 400 |
| 6. Carga do Trilho | seguir o caminhão do rival sem ser visto, tirar os vigias e levar a carga ao morro | R$ 450 |
| 7. Tem X9 no morro | seguir três suspeitos a pé, escutar cada um e decidir: expulsar ou perdoar | R$ 400 |
| 8. Resgate do Corisco | parar a viatura, trocar de carro no caminho e trazer o chefe para casa | R$ 600 |
| 9. A última do Trilho | duas levas na praça e o Dentinho, que se rende; a praça passa a ser do Bonde | R$ 1.000 |

**Dia e hora.** Uma missão por dia (o dia vira às 5h). De dia, das 6h às 18h: 1, 2, 5, 7 e 8. De noite, das 18h às 5h: 3, 4, 6 e 9. Quem falha pode tentar de novo no mesmo dia, menos quando larga, perde ou quebra o carro da turma: aí só no dia seguinte. As missões 6 a 9 têm pontos de volta.

Cada passo aparece na tela com a dica de como se faz, seta, caminho no chão e ponto no mapa. Quem falha vê o motivo e tenta de novo com o Corisco. Cargos: Novato, Piloto (1 missão), Soldado (3 missões), Gerente (7 missões), Braço direito (9 missões).

**Assaltar sozinho.** Com arma, dá para assaltar qualquer loja com dono no balcão: apontar de perto até a sacola encher. O caixa esvazia até o dia seguinte. A polícia espera na saída; um tiro lá dentro piora.

**Turma do Trilho.** Fica na Praça do Conjunto, do outro lado da cidade. Quem é do Bonde recebe um aviso e, se continuar ali, leva tiro.

**Missão nova.** Uma linha em `MISSOES` (`src/crime/faccao/dados.ts`), o pedido em `PEDIDO` e o roteiro em `ROTEIRO` (`missoes.ts`; da 6ª em diante, `novas.ts`). Os pontos de volta são os `pontos` da ficha e do roteiro, com os mesmos nomes no modo desenvolvedor.

## Onde está
`src/crime/faccao/`: `dados.ts` (lugares, prêmios, cargos), `Bonde.ts` (vizinho, chefe, quem fica na rua, andamento da missão), `missoes.ts` e `novas.ts` (falas e roteiros), `Guiado.ts` (veículo dirigido pelo jogo), `Comicio.ts` (o palanque), `Membro.ts` (corpo e tiro de cada um). `src/crime/AssaltoLoja.ts` (assalto às lojas) e `src/ui/Missao.ts` (o quadro da missão).
`src/crime/`: `dados.ts` (todos os valores e falas), `Crime.ts` (estrelas, ficha, prisão), `Prisao.ts` (cena da prisão), `Policia.ts` (viaturas e policiais), `Roubo.ts` (veículos e reações), `Fechadura.ts` (chave mestra), `Alguem.ts` e `Gesto.ts` (corpo), `Cena.ts` (o comum das cenas na rua), `Hospital.ts` (cena da ambulância).
`src/crime/armas/`: `dados.ts` (preços, dano, regras), `modelos.ts` (desenho), `pose.ts` (corpo com a arma), `Arsenal.ts` (atirar, trocar, granadas), `Efeitos.ts`, `Gente.ts` (feridos, assaltados e armados), `Tela.ts`, `Vendedor.ts`, `Vida.ts`. Os sons ficam em `src/core/Audio.ts`.
A cela e quem está preso ficam em `src/world/servicos/plantas.ts` (`cela` e `PRESOS`).
Testes: `ferramentas/testes/crime.cjs`.
