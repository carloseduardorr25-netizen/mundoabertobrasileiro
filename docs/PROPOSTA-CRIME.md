# Crime, polícia e armas

Plano combinado com o dono do jogo. Tudo inventado: facções, nomes e marcas. O tom é sem glamour: crime dá dinheiro rápido e cobra caro (prisão, ficha suja, portas que se fecham).

## Decisões
- O jogador entra sempre na facção da Vila do Morro: **Bonde do Mirante**. A rival é a **Turma do Trilho**, do outro lado da cidade.
- A ficha suja se limpa **pagando a advogada** ou **cumprindo a pena**. Com a ficha limpa, dá para fazer o concurso e virar policial.
- Sangue: só efeito leve.
- Armas ficam no inventário, mas não podem ser sacadas em escola, igreja e outros lugares sensíveis que vierem depois. O resto pode ser roubado.
- Arma só se consegue na favela, em missão ou comprando.
- Quem é tirado do veículo reage de jeitos diferentes: corre, se rende, briga e, raramente, puxa uma arma (essa só entra junto com as armas).

## Entregas
1. **Polícia, procurado, prisão, fiança, reputação e roubo de veículos** (feita, esperando aprovação).
2. Polícia de trânsito, blitz, multa e carro apreendido.
3. Armas, mira, tiro e hospital.
4. Vizinho, favela, facções e primeiras missões.
5. Missões grandes até o topo.
6. Concurso e carreira de policial.

Cada entrega começa com uma explicação clara dentro do jogo.

Hierarquia no Bonde: Novato, Piloto, Soldado, Gerente, Braço direito.

## Entrega 1

**Roubar com gente dentro.** Com o carro ou a moto parados, chegar na porta do motorista e usar "Tirar o motorista" (ou "Tomar a moto"). A porta abre, a pessoa é puxada e cai sentada no chão. Depois:
- **corre** gritando por socorro;
- **se rende**, de mãos para cima, e se afasta de costas;
- **briga**: dá socos e segura o jogador fora do carro até levar três empurrões;
- **puxa uma arma**: pronto no código e desligado até a entrega 3 (`ARMAS` em `src/crime/dados.ts`).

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

**Reputação.** De 0 a 100, começa em 50. Cai com crime e prisão e volta aos poucos, dia a dia. Baixa, ninguém vende fiado; mais baixa ainda, ou com a ficha suja, ninguém dá emprego novo.

## Onde está
`src/crime/`: `dados.ts` (todos os valores e falas), `Crime.ts` (estrelas, ficha, prisão), `Prisao.ts` (cena da prisão), `Policia.ts` (viaturas e policiais), `Roubo.ts` (veículos e reações), `Fechadura.ts` (chave mestra), `Alguem.ts` e `Gesto.ts` (corpo).
A cela e quem está preso ficam em `src/world/servicos/plantas.ts` (`cela` e `PRESOS`).
Testes: `ferramentas/testes/crime.cjs`.
