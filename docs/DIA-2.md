# Dia 2: o começo do jogo, lojas de veículos, prêmios e emprego

- **Cena do aluguel** (`src/historia/Abertura.ts`): Dona Socorro cobra R$ 150,00, com 7 dias de prazo. A resposta marca o caminho no mapa. Dá para rever pelo caderninho. Jogo salvo de antes não mostra a cena.
- **Aluguel** (`src/economy/Household.ts`): aviso com 3 dias, 1 dia, no vencimento e no cadeado (10 dias de atraso). Pagando, a porta abre de novo; o jogo não acaba.
- **Caderninho** (`src/ui/Caderno.ts`, `src/historia/anotacoes.ts`): o que fazer, missões com prêmio, contas e veículos.
- **Lojas de veículos** (`src/world/lojas`): Pedal do Bairro, Duas Rodas Motos e Garagem Asa Branca, no Distrito Industrial. Preços em `dados.ts`. O comprado fica onde foi deixado; o roubado largado some a 160 m. Barco é só de aluguel, no cais e na praia.
- **Tarefa do Seu Genival e prêmios** (`src/historia/Tarefas.ts`): abre depois do primeiro aluguel pago. Prêmio: Cinquentinha. Magrela Motor depois da 2ª missão do morro e Fusquete depois da 5ª. Quem já tem o veículo recebe o valor em dinheiro; quem já fez as missões recebe ao abrir o jogo.
- **Escola**: R$ 1,50 por aula assistida e R$ 6,00 a mais no dia completo (R$ 15,00). Com o diploma, 10% a mais e já se entra um cargo acima em qualquer emprego.
- **Modo desenvolvedor**: dinheiro infinito (o dinheiro de verdade fica guardado) e imortal (sem dano, fome, sede, sono).
