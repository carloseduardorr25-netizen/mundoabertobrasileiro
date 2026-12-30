# Protagonista novo (teste)

Monta `public/pessoas/eu.bin` (corpo, roupa e acessórios), `eu.webp` (textura) e `gestos.bin` (movimentos gravados).
No jogo: Ajustes → Personagem → "Novo (teste)". O corpo de sempre (`src/player/corpo.ts` e vizinhos) continua inteiro e é o padrão.

    FONTES=/pasta/das/fontes python3 -I textura.py
    FONTES=/pasta/das/fontes python3 -I gestos.py parado=082/82_08 anda+1.25=104/104_19 corre=009/09_03

Os arquivos saem nesta pasta (`corpo.bin`, `atlas.webp`, `gestos.bin`); copie para `public/pessoas/` com os nomes acima.

Ordem: `mh.py` lê os pacotes → `t1mix.py` mistura o rosto e o corpo → `monta.py` põe tudo nas juntas do jogo →
`pecas.py` corpo, camisa e bermuda → `extras.py` boné, chinelo, corrente, medalha, fita e brinco → `textura.py` pinta e grava.
`ossos.py` lê os movimentos; `gestos.py` corta um passo limpo, acerta a postura e grava.

## Fontes (dentro de `FONTES`, não ficam aqui)

- `npm/ara3d-data/package/`: pacote npm `ara3d-data` 1.4.0, com malha, roupas e peles do MakeHuman e da comunidade dele. CC0 1.0 (livre).
- `makehuman/`: repositório oficial do MakeHuman; só os arquivos de `makehuman/data/targets` e a íris de `makehuman/data/eyes/materials` (CC0). O código dele (AGPL) não é usado.
- `cmugit/data/`: movimentos da Carnegie Mellon em BVH (conversão cgspeed). Uso livre, também comercial; só não se pode revender os dados.
  Crédito: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
