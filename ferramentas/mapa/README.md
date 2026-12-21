# Gerador da cidade do Bairro Real

Traça a cidade inteira (3,0 × 2,0 km) a partir da planta de referência e grava o arquivo que o jogo vai ler. O plano completo, etapa por etapa, está em [docs/PLANO-DO-MAPA.md](../../docs/PLANO-DO-MAPA.md).

O resultado é sempre o mesmo: as sementes ficam em `base.py`, e com as mesmas versões das bibliotecas os arquivos saem iguais byte a byte.

## O que precisa

- Python 3.10 ou mais novo, com shapely 2.x, numpy, contourpy e networkx:
  `pip install shapely numpy contourpy networkx`
- Só para as fotos de conferência (`rast.cjs`, `shot_html.cjs`): Node com Playwright.

Testado com shapely 2.2.0, numpy 2.5.3, contourpy 1.4.0 e networkx 3.7.

## Como rodar

De dentro desta pasta (a rodada inteira leva uns 11 segundos):

```sh
python3 etapa5.py        # ruas, quarteirões, lotes e serviços -> out/etapa5.pkl
python3 etapa7.py        # prédio de cada lote e o arquivo do jogo -> docs/mapa/
python3 numeros.py       # números do plano -> docs/mapa/numeros.json
python3 pagina.py        # camadas do mapa interativo e fachadas -> docs/plano-mapa/
python3 monta_pagina.py  # página de aprovação -> docs/plano-mapa/index.html
python3 jogo.py          # entrega 1: chão em grade de 5 m e ruas por bloco -> public/mapa/cidade.json
```

A pasta `out/` guarda os arquivos intermediários e os desenhos de conferência; ela fica fora do Git.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `base.py` | Coordenadas, escala da referência, natureza (mar, praia, lagoa, serra, riachos), regiões, vias principais e sementes |
| `ruas.py` | Traçado das ruas de cada região: grade, laços, ruas que seguem as curvas de nível, becos e escadarias |
| `rede.py` | Rede viária como grafo: acha pontas soltas e ilhas |
| `gen.py` | Junta tudo numa planta e grava SVGs de conferência |
| `quadras.py` | Quarteirões, lotes, casas de fundo e miolos de quarteirão |
| `servicos.py` | Cruzamentos, os 140 serviços, as 4 linhas de ônibus, a cobertura e o começo do jogo |
| `kits.py` | Etapa 6: regras de prédio e de rua de cada região, regra do vizinho e desenho das fachadas em SVG |
| `detalhes.py` | Etapa 6: ficha de cada região (materiais, árvores, identidade) e biblioteca de materiais |
| `etapa5.py`, `etapa6.py`, `etapa7.py` | Rodam as etapas |
| `jogo.py` | Entrega 1: o arquivo que o jogo carrega (`public/mapa/cidade.json`): relevo final com as ruas planas, tipo de chão e ruas, calçadas e água de cada bloco de 250 m |
| `numeros.py`, `pagina.py`, `monta_pagina.py` | Números e página de aprovação |
| `render.py`, `desenha5.py`, `desenha_lotes.py`, `teste_lotes.py`, `ver.py` | Desenhos de conferência |
| `entrada/etapas1a3.html` | A página das etapas 1 a 3; a página nova reaproveita essas seções |

## O que sai em docs/mapa/

Unidade: metros. Eixos: x para leste, z para sul, y para cima. O canto noroeste é (0, 0) e o sudeste é (3000, 2000).

O jogo de hoje entra sem mudar de forma: `x_jogo = X − 800` e `z_jogo = Z − 853,4`. O início é a porta da casa do protagonista, em (788,5; 873,4).

**`cidade.json`** (2,6 MB; 382 KB compactado) tem estas partes:

| Parte | O que guarda |
|---|---|
| `tipos_via` | Os 18 tipos de rua, com largura, velocidade e nome |
| `vias` | 244 trechos, com nome, tipo, largura, mãos, piso, região e pontos `[x, z, y]` |
| `cruzamentos` | 65 cruzamentos: rotatória (com raio), semáforo ou preferencial |
| `regioes`, `quadras` | Contornos das 15 regiões e dos 254 quarteirões |
| `lotes` | 5.659 lotes |
| `miolos` | Miolos de quarteirão: quintais, pátios, bosques, estacionamentos e roças |
| `servicos` | 140 serviços, com nome, tipo, grupo, posição, lotes e contorno; quem ocupa um quarteirão inteiro traz também o `quadra` |
| `onibus` | 4 linhas e 47 paradas |
| `natureza` | Mar, praia, lagoa (com o nível da água), ilha, 2 riachos, 2 cachoeiras e verdes |
| `materiais`, `kits_rua`, `kits_predio`, `paletas` | As regras da etapa 6, para o jogo montar o que falta |
| `indice_blocos` | Lotes, vias, serviços e quarteirões de cada bloco de 250 m, com chave `"i,j"` |

Cada lote traz:

- o contorno;
- a via da frente, a posição da frente e a direção em que a fachada olha;
- a largura, o fundo e a altura do chão;
- o prédio já sorteado, com classe, andares, telhado, térreo, acabamento, cores, idade, extras e semente.

Os prédios feitos à mão aparecem como `{"modelo": ...}`, e as casas do jogo atual como `{"modelo": "prototipo"}`.

Todos os contornos ficam numa grade de 0,1 m. O `etapa7.py` confere cada um e mostra quantos têm defeito; hoje são 0 de 6.213. Um contorno que se cruza faria o 3D errar a triangulação do chão.

**`relevo.bin`**: alturas do terreno em float32 little-endian, numa grade de 10 m de 301 × 201 pontos. As linhas vão de z = 0 (norte) a z = 2000; em cada linha, x vai de 0 a 3000. As alturas vão de 4,0 m a 119,5 m.

**`estatistica.json`, `numeros.json`**: contagens e medidas usadas no plano e na página.
