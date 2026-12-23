# Gerador da cidade do Bairro Real

Traça a cidade inteira (3,0 × 2,0 km) a partir da planta de referência e grava o arquivo que o jogo carrega. O plano completo, etapa por etapa, está em [docs/PLANO-DO-MAPA.md](../../docs/PLANO-DO-MAPA.md).

O resultado é sempre o mesmo: as sementes ficam em `base.py`, e com as mesmas versões das bibliotecas os arquivos saem iguais byte a byte.

## O que precisa

- Python 3.10 ou mais novo, com shapely 2.x, numpy, scipy, contourpy e networkx:
  `pip install shapely numpy scipy contourpy networkx`
- Para pintar as placas (`letreiros.cjs`) e para as fotos de conferência (`rast.cjs`, `shot_html.cjs`): Node com Playwright.

Testado com shapely 2.2.0, numpy 2.5.3, scipy 1.18.1, contourpy 1.4.0 e networkx 3.7.

## Como rodar

De dentro desta pasta (a rodada inteira leva uns 45 segundos):

```sh
python3 etapa5.py        # ruas, quarteirões, becos, lotes e serviços -> out/etapa5.pkl (10 s)
python3 etapa7.py        # prédio de cada lote e o arquivo completo da cidade -> docs/mapa/ (3 s)
python3 jogo.py          # chão, ruas, casas, muros, árvores e postes por bloco -> public/mapa/cidade.json (30 s)
python3 numeros.py       # números do plano -> docs/mapa/numeros.json
python3 pagina.py        # camadas do mapa interativo e fachadas -> docs/plano-mapa/
python3 monta_pagina.py  # página do plano -> docs/plano-mapa/index.html
python3 letreiros.py     # placas, varandas, alpendres e escadas de cada casa -> src/world/city/letreiros.json (10 s)
python3 letreiros.py --servicos   # só a lista dos 141 serviços e onde ficam -> src/world/city/servicos.json
NODE_PATH=$(npm root -g) node letreiros.cjs   # pinta as placas -> public/mapa/letreiros.webp (10 s)
```

Os letreiros ficam fora do `cidade.json` de propósito: o jogo salvo vale enquanto o arquivo do mapa for o mesmo. O `letreiros.cjs` sempre roda depois do `letreiros.py`, porque é ele que escreve no `letreiros.json` onde cada placa ficou na imagem.

As placas de pé que não podem ficar no meio do campo ou da quadra têm lugar marcado à mão em `PLACA_FIXA`, no `letreiros.py`.

As fotos dos interiores vistos pela porta aberta (`public/mapa/portas.webp`) saem do próprio jogo: [`ferramentas/portas/fotografa.cjs`](../portas/fotografa.cjs), com o jogo compilado e servido. Rode de novo quando mudar uma planta em `src/world/servicos/plantas.ts`.

O que rodar depois de mudar cada parte:

- `letreiros.py` ou `letreiros.cjs` (nomes, jeito das placas, varandas, escadas): só os dois.
- `casas.py`, `jogo.py`, `lagoa.py` ou os muros e passagens do `nucleo.py`: o `jogo.py` e depois os dois dos letreiros.
- `base.py`, `ruas.py`, `quadras.py`, `vilas.py`, `servicos.py` ou os lotes do `nucleo.py`: tudo, na ordem acima.

O portão do terreno dos veículos grandes não vem do gerador: o jogo abre o muro ao carregar (`PORTOES` em `src/world/city/CityData.ts`), para o arquivo do mapa não mudar e o jogo salvo continuar valendo.

A pasta `out/` guarda os arquivos intermediários e os desenhos de conferência; ela fica fora do Git.

## O que ele confere sozinho

No fim do `jogo.py` estas linhas precisam dizer "nenhum" ou "nenhuma":

- **muros na pista**: nenhum muro passa por cima da rua;
- **casas invadindo rua, calçada, rotatória, ponte ou água**;
- **casas em cima de outra casa**;
- **pistas uma em cima da outra**: a rua que entra de lado numa mais larga é recortada na beira dela (`emenda_beiradas` no `jogo.py`);
- **árvores no meio de um beco, trilha ou calçadão da lagoa**;
- **casas sem saída para a rua ou beco**: de cada porta sai um caminho livre de 1,2 m até uma rua ou um beco.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `base.py` | Coordenadas, escala da referência, natureza (mar, praia, lagoa, serra, riachos), regiões, vias principais e sementes |
| `ruas.py` | Traçado das ruas de cada região: grade, laços, ruas que seguem as curvas de nível, becos e escadarias |
| `rede.py` | Rede viária como grafo: acha pontas soltas e ilhas |
| `gen.py` | Junta tudo numa planta e grava SVGs de conferência |
| `quadras.py` | Quarteirões, lotes e miolos de quarteirão |
| `vilas.py` | Os becos de 2,5 m que atravessam os quarteirões da Vila Nova e do Morro, com casas dos dois lados e a porta para o beco |
| `nucleo.py` | Os quarteirões em volta da casa do jogador: o que é do jogo (`ZONA_JOGO`), os lotes, os muros feitos à mão (`MUROS`) e as passagens sem muro (`PASSAGENS`) |
| `lagoa.py` | A ilha do restaurante, o píer, o cais e os caminhos da ilha |
| `servicos.py` | Cruzamentos, os 141 serviços, as 4 linhas de ônibus, a cobertura e o começo do jogo |
| `kits.py` | Etapa 6: regras de prédio e de rua de cada região, regra do vizinho e desenho das fachadas em SVG |
| `detalhes.py` | Etapa 6: ficha de cada região (materiais, árvores, identidade) e biblioteca de materiais |
| `etapa5.py`, `etapa6.py`, `etapa7.py` | Rodam as etapas |
| `jogo.py` | O arquivo que o jogo carrega (`public/mapa/cidade.json`): relevo final com as ruas e os quintais planos, tipo de chão, e ruas, calçadas, pontes e água de cada bloco de 250 m, mais o que o `casas.py` monta |
| `casas.py` | A casa de cada lote (platô na altura da calçada, medidas, cores, telhado e fachada), os prédios dos serviços, os muros e portões, as árvores, os postes e os fios. No fim faz as conferências acima |
| `letreiros.py` | Entrega 4: nome e lugar de cada placa, toldos, pinturas de muro, varandas, alpendres, sacadas e escadas de fora, só onde cabem, e os muros que abrem para a porta da loja e para a escada |
| `letreiros.cjs` | Pinta as placas numa imagem só, com as letras de `fontes/` (todas livres; ver `fontes/LICENCAS.txt`) |
| `transito.py` | Entrega 5: a rede por onde os carros e os ônibus andam (trechos, cruzamentos, semáforos, preferenciais, pontos e o caminho das linhas), gravada em `src/world/city/transito.json`. Lê o `cidade.json` pronto e não mexe nele |
| `numeros.py`, `pagina.py`, `monta_pagina.py` | Números e página do plano |
| `render.py`, `desenha5.py`, `desenha_lotes.py`, `teste_lotes.py`, `ver.py` | Desenhos de conferência |
| `entrada/etapas1a3.html` | A página das etapas 1 a 3; a página nova reaproveita essas seções |

## O que sai em docs/mapa/

Unidade: metros. Eixos: x para leste, z para sul, y para cima. O canto noroeste é (0, 0) e o sudeste é (3000, 2000).

No jogo, `x_jogo = X − 800`, `z_jogo = Z − 853,4` e `y_jogo = Y − 17,09`. O início é a porta da casa do protagonista, em (788,5; 873,4).

**`cidade.json`** (2,6 MB; 383 KB compactado) tem estas partes:

| Parte | O que guarda |
|---|---|
| `tipos_via` | Os 19 tipos de rua, com largura, velocidade e nome |
| `vias` | 297 trechos, com nome, tipo, largura, mãos, piso, região e pontos `[x, z, y]` |
| `cruzamentos` | 65 cruzamentos: rotatória (com raio), semáforo ou preferencial |
| `regioes`, `quadras` | Contornos das 15 regiões e dos 254 quarteirões |
| `lotes` | 5.672 lotes |
| `miolos` | Miolos de quarteirão: quintais, pátios, bosques, estacionamentos e roças |
| `servicos` | 141 serviços, com nome, tipo, grupo, posição, lotes e contorno; quem ocupa um quarteirão inteiro traz também o `quadra` |
| `onibus` | 4 linhas e 47 paradas |
| `natureza` | Mar, praia, lagoa (com o nível da água), ilha, 2 riachos, 2 cachoeiras e verdes |
| `materiais`, `kits_rua`, `kits_predio`, `paletas` | As regras da etapa 6, para o jogo montar o que falta |
| `indice_blocos` | Lotes, vias, serviços e quarteirões de cada bloco de 250 m, com chave `"i,j"` |

Cada lote traz:

- o contorno;
- a via da frente, a posição da frente e a direção em que a fachada olha;
- a largura, o fundo e a altura do chão;
- o prédio já sorteado, com classe, andares, telhado, térreo, acabamento, cores, idade, extras e semente.

Os prédios feitos à mão aparecem como `{"modelo": ...}`, e as que o próprio jogo constrói como `{"modelo": "prototipo"}`.

Todos os contornos ficam numa grade de 0,1 m. O `etapa7.py` confere cada um e mostra quantos têm defeito; hoje são 0 de 6.246. Um contorno que se cruza faria o 3D errar a triangulação do chão.

**`relevo.bin`**: alturas do terreno em float32 little-endian, numa grade de 10 m de 301 × 201 pontos. As linhas vão de z = 0 (norte) a z = 2000; em cada linha, x vai de 0 a 3000. As alturas vão de 4,0 m a 119,5 m.

**`estatistica.json`, `numeros.json`**: contagens e medidas usadas no plano e na página.

## O que sai em public/mapa/cidade.json

Um arquivo de uns 750 KB com quatro campos: `formato` (`gzip+base64`), `versao`, `chao` e `mapa`. Os dois últimos são compactados com gzip e escritos em base64, para o arquivo viajar como texto em qualquer lugar. O jogo abre os dois em `src/world/city/CityData.ts`.

- **`chao`**: a altura (cm) e o tipo de chão de cada ponto, numa grade de 5 m (601 × 401).
- **`mapa`**: um JSON com as vias, rotatórias, pontes, galerias, água, verdes e regiões, e em `blocos` o que há em cada bloco de 250 m, com chave `"i,j"`.

Se o mapa mudar, a assinatura dele muda junto. Quem já tinha jogo salvo volta para a porta de casa com os veículos no lugar do começo, e o resto do jogo continua igual.

**Casas, muros, árvores e postes.** Cada bloco traz listas de números inteiros. As posições x e z são em decímetros a partir do canto do bloco e os ângulos em milirradianos.

| Lista | Números por item |
|---|---|
| `casas` | 18: x, z, ângulo da frente, largura e fundo (dm), piso e base (cm, altura absoluta), altura das paredes (cm), telhado, altura do telhado (cm), cor, cor de cima, cor do telhado e cor das portas (índices em `casas_tab.cores`), fachada, andares, bits e semente |
| `muros` | 7: x e z das duas pontas, altura (dm), cor e tipo (reboco, tijolo, mureta com grade, portão, portão de garagem, cerca, concreto ou grade) |
| `arvores` | 4: x, z, espécie e altura (dm) |
| `postes` | 4: x, z, ângulo do braço (virado para a rua) e tipo |
| `fios` | 5: x e z de um poste, x e z do seguinte, tipo de fiação |

Os bits da casa: 1 caixa-d'água, 2 loja no térreo, 4 base de pedra, 8 janelas nos 4 lados, 16 laterais no tijolo, 32 porta do lado direito, 64 só a porta na frente (sem janela).

`casas_tab` guarda os nomes dos telhados, fachadas, espécies, postes, fiações e muros e a tabela de cores, na ordem dos índices.

**Hoje são** 5.155 casas e prédios (43 de serviços), 26.075 trechos de muro (141,5 km), 4.100 portões, 5.514 árvores, 1.619 postes e 1.259 vãos de fio.
