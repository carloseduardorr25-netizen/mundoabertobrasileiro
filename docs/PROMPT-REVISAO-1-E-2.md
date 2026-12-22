# Bairro Real: revisão das entregas 1 e 2 e correções antes da parte 3

Você vai continuar o **Bairro Real**, um jogo de mundo aberto no navegador, no estilo GTA San Andreas. Ele se passa num bairro fictício da periferia de Fortaleza em 2004.

Fale comigo sempre em português do Brasil, com palavras simples e sem termos técnicos. Eu testo pelo celular (Android, no app do Claude, abrindo a página do jogo) e mando prints.

## 1. Como vamos trabalhar

1. **Agora:** leia o projeto inteiro e me mande a revisão descrita na seção 8.
   - Nesta etapa você pode rodar o jogo, os testes e tirar prints.
   - Não mude código, não faça commit e não atualize a página do jogo.
2. **Quando eu responder "pode ir":**
   - Faça as correções e melhorias da revisão (com os ajustes que eu pedir na resposta).
   - Teste, faça commit e push, atualize a página do jogo e me mande prints e um relatório (seção 9).
3. **Só depois** seguimos para a parte 3: primeiro a 3a, depois a 3b (seção 7). Não comece a parte 3 sem eu pedir.

## 2. Leia tudo antes de responder

- `docs/PLANO-DO-MAPA.md`: o plano do mapa inteiro. Traz as regiões, as regras, os limites do celular e as 8 entregas.
- `ferramentas/mapa/README.md`: o gerador da cidade em Python e o formato dos arquivos.
- `ferramentas/testes/README.md`: os testes automáticos.
- O código do jogo em `src/`:
  - `main.ts`: monta o jogo e roda o laço principal.
  - `world/city/`: a cidade nova.
    - `CityData.ts` lê o mapa.
    - `City.ts` monta os blocos de 250 m: chão, ruas, calçadas, pontes, rotatórias e colisão.
    - `Buildings.ts` monta as casas, árvores, postes, fios e poças de luz.
  - `world/`: o protótipo antigo, onde está a casa do jogador: `VilaVerde.ts`, `PlayerHouse.ts`, `Bodega.ts`, `Padaria.ts`, `Storefront.ts`, `Neighbors.ts`, `Terrain.ts` e `Places.ts`. Também estão aqui `DayNight.ts` e `DetailCull.ts`.
  - `vehicles/`: `Vehicle.ts`, `Traffic.ts` e `models.ts`.
  - `ui/`: HUD, minimapa e mapa grande.
  - `player/`, `economy/`, `interaction/`, `core/` e `data/`.
- O gerador em `ferramentas/mapa/`:
  - `base.py`: natureza, regiões e vias principais.
  - `ruas.py`, `quadras.py`, `servicos.py` e `kits.py`.
  - `etapa5.py` e `etapa7.py`: geram `docs/mapa/cidade.json`.
  - `jogo.py` e `casas.py`: geram `public/mapa/cidade.json`, o arquivo que o jogo carrega.

## 3. Onde está cada coisa

- **Repositório:** `carloseduardorr25-netizen/mundoabertobrasileiro`.
  - O trabalho mais recente está no branch `ccr-5a8353fb-ukj0u8`.
  - Se a sua sessão usar outro branch, traga esse antes de começar: `git fetch origin ccr-5a8353fb-ukj0u8 && git merge --no-edit FETCH_HEAD`.
- **Tecnologia:** Vite, TypeScript, three.js 0.187 e Rapier 0.19 (física). O visual é greybox: caixas e cores, com poucas texturas.
- **Rodar e testar:**
  - `npx tsc --noEmit` e `npx vite build` conferem e montam o jogo.
  - `npx vite preview --port 4173` serve o jogo em http://localhost:4173.
  - Os testes de `ferramentas/testes/` usam o Chromium e o Playwright que já estão na máquina.
- **Gerar o mapa de novo:** `cd ferramentas/mapa && python3 jogo.py` (uns 20 s).
  - A natureza e os lotes vêm de `docs/mapa/cidade.json`, feito pelo `etapa7.py`.
  - Se mexer em `base.py` ou `quadras.py`, rode a cadeia que o README do gerador mostra e confira que o resto da cidade não mudou sem querer (as sementes são fixas).
- **Coordenadas:**
  - Na cidade, X vai de 0 a 3000 (leste) e Z de 0 a 2000 (sul).
  - No jogo: x = X − 800, z = Z − 853,4 e y = Y − 17,09.
  - Os blocos têm 250 m.
- **Página do jogo:** o artefato `4e1e7b4b-5c6f-4b3d-a288-58fae14bc6a3` (https://claude.ai/artifact/AeVkACJ1JN63ehbcdDo1Bp), que só eu vejo.
  - Para atualizar: rode `npx vite build`, chame `list_files` e depois `publish_files`.
  - Envie `index.html`, o JS novo de `dist/assets/` e `mapa/cidade.json`. Envie o CSS e os modelos só se mudarem.
  - Remova o JS antigo com `remove`.
  - Ao me contar, diga "atualizei a página", nunca "publiquei".
- **Os 3 prints que motivaram esta revisão** estão em `docs/revisao/`.

## 4. Regras que valem sempre

- **Celular primeiro:** no máximo 150 chamadas de desenho e 300 mil triângulos na tela, sem trancos ao andar, dirigir ou voar.
  - Meça com `node peso.cjs celular ...` e veja o que pesa com `node quebra.cjs ...`.
- **Não quebre o que já funciona:**
  - andar, correr e pular;
  - carro, moto e bicicleta, entrando pelos dois lados;
  - a casa alugada, a bodega, a padaria com o trabalho e as lojas;
  - as necessidades, o dinheiro e o aluguel;
  - o voo (tecla V ou botão VOAR), o mapa grande (M ou tocar no minimapa), o minimapa e o dia e a noite.
- **Antes de entregar:** `npx tsc --noEmit`, `npx vite build` e a bateria de testes:
  - `dirigir.cjs` com 104 de 104 ruas completas;
  - `furos.cjs` com 0 furos;
  - `colisao.cjs` OK;
  - `voo.cjs`, `voo-cel.cjs`, `lados.cjs celular` e `praca.cjs` sem erros.
- **Commits:** em português, sem nome de modelo, com as linhas de autoria que a sua sessão indicar. Não abra PR. Faça push no branch da sua sessão.
- **Prints:** mande prints do antes e do depois de cada correção (`vistas.cjs`, `rua.cjs`), no computador e no celular.

## 5. O que já está feito

**Entrega 1, terreno e ruas (pronta):**
- relevo da cidade inteira (3 × 2 km) com morro, serra, praia, lagoa com ilha e riachos;
- todas as ruas planas de um lado ao outro;
- 8 pontes de asfalto sobre os riachos e cruzamentos inteiros;
- 13 rotatórias com ilha, coqueiros e faixa de "dê a preferência";
- minimapa, mapa grande com os nomes das ruas e bairros, e o voo para ver a cidade de cima;
- carro, moto e bicicleta entram pelos dois lados;
- a praia é só areia da Av. Beira-Mar até o mar e ficou 40 m mais larga.

**Entrega 2, lotes e casas simples (pronta):**
- 4.954 casas e prédios, dos quais 43 são de serviços (escola, posto, igreja, mercado e outros), com 5.386 árvores e 1.592 postes com fios;
- cada casa tem a altura, a cor, o telhado e a fachada do lote e do estilo da região;
- janelas, portas e postes aparecem só de perto (120 m no celular, 220 m no computador);
- a colisão das casas, árvores e postes é criada aos poucos, para não dar tranco;
- à noite os postes acendem com uma poça de luz no chão e parte das janelas acende;
- o gerador confere que nenhuma casa encosta em rua, calçada, rotatória, cabeceira de ponte ou água.

O que **não** está feito ainda: interiores, fachadas completas, trânsito novo, ônibus, moradores e serviços funcionando. Isso está nas entregas 3 a 8 do plano.

## 6. Correções obrigatórias: os 3 prints

### Print 1: perto da casa está muito vazio e desconectado do resto

Arquivo: `docs/revisao/1-perto-da-casa.jpg`, Av. Sete de Setembro, voando a 44 m.

**O que acontece hoje:**
- A casa do jogador fica no trecho do protótipo antigo (`VilaVerde.ts` e `PlayerHouse.ts`): Rua do Calçamento, lado oeste, x de −16,5 a −6,5 e z de 13 a 27 no jogo.
- O gerador deixa essa área de fora. Em `jogo.py`, `PROTOTIPO` em coordenadas da cidade:
  - `(690, 844.4, 910, 862.4)`: a avenida;
  - `(748, 831.4, 844, 844.4)`: o comércio ao norte;
  - `(705, 862.4, 872, 946.4)`: a rua de calçamento ao sul, com as casas coloridas, a rua de areia e terrenos vazios.
- Os 71 lotes marcados `{"modelo": "prototipo"}` não ganham casa da cidade.
- Resultado: em volta da casa sobram terrenos grandes de areia vazios, e o protótipo não "costura" com as ruas, as calçadas e as casas do bairro em volta.

**O que eu quero:**
- A área perto da casa com cara de Vila Nova: ocupada, com casas, muros, árvores e postes no padrão do bairro, e um campinho só se fizer sentido.
- Ruas, calçadas e chão emendando com a cidade em volta, sem "ilha" diferente.
- Tudo que funciona no protótipo continua funcionando: a casa, a bodega, a padaria, as lojas, o trânsito da avenida e as portas.
- Pense já em como isso conversa com a parte 3a, para não fazer duas vezes.

### Print 2: a ilha da Lagoa da Messejana é pequena

Arquivo: `docs/revisao/2-ilha-da-lagoa.jpg`, voando a 86 m.

**Medidas de hoje:**
- A ilha tem uns 6.600 m², cerca de 99 × 87 m.
- O centro dela no jogo fica em x 583, z 599.
- Ela é feita em `base.py`, na função `ilha_poly()`: um círculo de 44 m mais um de 26 m. De lá vai para `etapa7.py` e depois para `jogo.py`.
- A lagoa tem uns 108.000 m² (670 × 227 m).

**O que eu quero:**
- Nessa ilha vai ter um restaurante. Aumente a ilha "só um pouco".
- Minha sugestão é algo entre 1,5 e 2 vezes a área, com espaço para o restaurante, um píer e coqueiros.
- Deixe uma boa faixa de água até a margem.
- Na revisão, me pergunte como se chega ao restaurante: passarela, barco ou pedalinho. Os Pedalinhos da Lagoa já existem na margem norte.

### Print 3: casas no meio de outras casas, sem acesso

Arquivo: `docs/revisao/3-casas-sem-acesso.jpg`, Vila Nova, voando a 49 m.

**A causa:**
- Nos bairros populares (Vila Nova e Morro), `quadras.py` enche o miolo de cada quarteirão com "casas de fundo".
- São 571 lotes: 329 no Morro e 242 na Vila Nova.
- O comentário no código diz que elas "saem por servidões e becos", mas nenhuma passagem é criada. O `casas.py` só põe a casa no lugar.

**Medições no arquivo atual:**
- 476 das 4.954 casas têm a frente dando em outra casa antes de chegar numa rua (até 40 m).
- Exemplos no jogo: (−289, −47), (410, −441), (526, −486), (535, −400), (594, −443) e (−288, 64).
- 45 pares de casas se sobrepõem em mais de 1 m².

**O que eu quero:**
- Toda casa precisa ter como entrar e sair, de um destes jeitos:
  - a frente dá para uma rua ou beco;
  - um corredor (servidão) de pelo menos 1,2 m sai da rua, com portão, e fica visível;
  - um beco atravessa o quarteirão.
- Se não der, o lote vira quintal ou terreno.
- Nenhuma casa pode ficar em cima de outra.
- Coloque uma conferência automática no gerador, como a que já existe para as ruas: 0 casas sem acesso e 0 sobrepostas.

## 7. A parte 3 dividida em duas (só no plano; não comece)

Atualize `docs/PLANO-DO-MAPA.md` com esta divisão e com o que mais a revisão mudar.

### 3a: casa, bodega, padaria e lojas

Tudo o que já funciona hoje vai para dentro da cidade nova, na Vila Nova, sem perder nada:
- a casa alugada com o aluguel;
- a bodega;
- a padaria com o trabalho;
- as lojas.

### 3b: 23 veículos

**🚗 Carros**
- Fusca
- Fiat Uno
- Kombi
- Opala 67
- Gol Bolinha
- Carro da polícia

**🏍️ Motos**
- Cinquentinha 50cc
- Honda Pop 100
- Moto 125cc
- Moto 150cc
- Moto 300cc (edição especial)

**🚲 Bicicletas**
- Bicicleta simples (inicial)
- Bicicleta padrão (melhoria)
- Bicicleta motorizada 25cc

**🚒 Emergência**
- Caminhão dos bombeiros com jato de água
- Ambulância

**🚚 Trabalho e entregas**
- Caminhão de frete HT
- Moto de entrega de gás
- Moto de entrega de água

**🚌 Transporte coletivo**
- Ônibus escolar
- Ônibus público urbano

**🎪 Veículo especial**
- Carreta Furacão 2000

Total: 23 modelos de veículos.

**O que já existe:**
- O Fusca: modelo 3D, carro do jogador.
- A Cinquentinha 50cc: modelo 3D que eu mandei, de uns 50 mil triângulos. Mantenha a qualidade dela.
- Uma bicicleta: modelo 3D.
- Um carro popular no trânsito.
- Estão em `public/models/` e `src/vehicles/models.ts`.

**O que o plano da 3b precisa dizer:**
- Como vai fazer os modelos que faltam: greybox próprio, modelos que eu mandar ou gerados por outra ferramenta.
- O que cada veículo faz no jogo. Exemplos: bombeiros apagam fogo com o jato; a ambulância atende; os ônibus param nos pontos; as motos de gás e de água são trabalho; a carreta especial tem música e gente dançando. Me pergunte o que não estiver claro.
- Como o jogador consegue cada um: inicial, compra, melhoria ou trabalho.
- Como fica leve no celular: versão simples de longe e poucos detalhes na física.

## 8. Primeira resposta: o que eu quero receber agora

Uma revisão em português, com prints quando ajudar:

1. **O projeto como você entendeu:** curto.
2. **Revisão da entrega 1:** o que está bom, os problemas com print ou medida, e as melhorias.
3. **Revisão da entrega 2:** a mesma coisa.
4. **Revisão geral:**
   - desempenho no celular;
   - organização do código e do gerador;
   - testes, riscos e o que pode dar problema nas próximas entregas.
5. **Plano para os 3 prints:** como você vai fazer cada correção.
6. **Melhorias propostas, em ordem de prioridade:** o que cada uma muda para mim no jogo e se é pequena, média ou grande.
7. **O plano revisado das entregas:** com a parte 3 dividida em 3a e 3b, e o que muda nas outras.
8. **Perguntas para mim:** poucas e objetivas.

Termine perguntando se pode ir.

### Coisas que já se sabe e que você deve conferir

- **Peso na largada:** no celular dá uns 306 mil triângulos, um pouco acima dos 300 mil. Os modelos 3D dos veículos do trânsito pesam mais ali que as casas: a medição por tipo deu 242 mil triângulos em objetos "Node_0" na avenida. Falta uma versão leve dos veículos para longe.
- **Fios:** vistos de cima no celular, viram faixas pretas grossas (prints 1 e 3). Veja a quantidade, a cor e esconder ao voar alto ou de longe.
- **Câmera:** ela desvia de tudo que tem colisão. Confira se postes e árvores puxam a câmera para perto do personagem.
- **Platôs:** o "platô com muro de arrimo" do plano foi feito como a base da casa descendo até o chão mais baixo embaixo dela. O chão dos quintais não foi aplainado.
- **Sobras:** 252 postes ficaram sem lugar livre e 361 lotes ficaram sem casa, porque foram cortados por rua, rotatória ou ponte, ou ficaram pequenos demais.
- **Postes e árvores são sólidos:** quem corta a esquina por cima da calçada bate.
- **Anel Viário perto da Vila Nova:** na borda, perto de x −212, z −194, a pista chegou a subir 0,76 m sobre o chão. Confira.
- **Serviços:** só 43 dos 140 serviços têm prédio próprio. Os outros usam o prédio comum do lote, com loja no térreo, ou são áreas abertas, como praça, campo e cemitério. Veja se dá para reconhecer cada um.
- **Pedidos antigos que continuam valendo:**
  - semáforos trocando mais rápido (entrega 5);
  - tutorial da padaria e um jeito de descartar pedido errado (entrega 6).

## 9. Depois do "pode ir"

1. Faça as correções dos 3 prints e as melhorias aprovadas das entregas 1 e 2 e do projeto.
2. Rode a bateria inteira da seção 4. Meça o celular nos mesmos pontos de antes, para comparar.
3. Faça commit e push, e atualize a página do jogo.
4. Atualize `docs/PLANO-DO-MAPA.md` (com a parte 3 dividida em 3a e 3b) e os READMEs que mudarem.
5. Me mande:
   - os prints do antes e do depois de cada correção;
   - o que mudou, em palavras simples;
   - os números do celular;
   - o que ficou para depois e por quê.
6. Pare aí e espere eu pedir a parte 3a.
