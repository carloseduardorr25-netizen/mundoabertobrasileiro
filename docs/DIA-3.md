# Dia 3: missões do Bonde do Mirante

- **Uma missão por dia** (`Bonde.ts`, `espere`): o Corisco manda voltar amanhã. O dia vira às 5h. Cada missão é de dia ou de noite (`hora` em `dados.ts`).
- **Carro da turma**: só anda durante a missão; fora dela fica trancado. No dia seguinte volta consertado e com gasolina. Largar, perder ou quebrar o carro faz a missão falhar, e só dá para tentar de novo no outro dia.
- **Um tiro só**: agora no terraço do Hotel Central (`src/world/city/Terraco.ts`), com elevador, luneta e comício (`Comicio.ts`).
- **Quatro missões novas** (`novas.ts`): Carga do Trilho, Tem X9 no morro, Resgate do Corisco e A última do Trilho. Depois da última, a Praça do Conjunto é do Bonde.
- **A escolha do X9** fica salva: quem foi perdoado luta do lado do jogador na última missão.
- **Pontos de volta**: quem falha pode continuar de onde parou.
- **Modo desenvolvedor**: escolher missão, ponto de volta ou capítulo da escola. No teste nada fica valendo.
- **Peso no celular** (medido nas quatro missões novas): até 83 desenhos e 275 mil triângulos.
