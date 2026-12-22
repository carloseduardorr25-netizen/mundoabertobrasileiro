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
- Os prints vão para a pasta da variável `SAIDA` (se não tiver, a pasta temporária do sistema). Não grave prints dentro do repositório.
- O jogo fica em `window.__game` (jogador, câmera, cidade, dados do mapa, carro, moto etc.), e os scripts usam isso para teleportar, voar e medir.
- Pontos são dados em coordenadas do jogo: `x,z` em metros (x = X − 800 e z = Z − 853,4 da cidade). Em vários scripts o ponto é `x,z,altura,yaw,pitch,distância da câmera`.
  - `yaw` = 0 olha para o norte (−z). Para olhar na direção (dx, dz), use `yaw = atan2(−dx, −dz)`. Por exemplo, −1,57 olha para o leste.

## Os scripts

| Script | O que faz | Como chamar | Resultado esperado hoje |
|---|---|---|---|
| `dirigir.cjs` | O Fusca percorre sozinho todas as ruas de carro com mais de 120 m, de ponta a ponta, com a física do jogo e as casas no lugar. O motorista freia antes das curvas e larga depois da rotatória quando a rua nasce numa | `node dirigir.cjs` (todas; leva uns 20 min) ou `node dirigir.cjs av_quinze` (uma via ou um tipo) | `104 vias, 104 completas; problemas: 0` |
| `batida.cjs` | Dirige uma via e mostra a primeira batida e o que estava perto (caixas de casas, cilindros de árvores e postes) | `node batida.cjs ladeira_cruzeiro` | — |
| `colisao.cjs` | O boneco anda contra 5 fachadas; não pode atravessar | `node colisao.cjs` | 5 × `OK` |
| `furos.cjs` | Procura o chão furando o asfalto ou os cruzamentos | `node furos.cjs` | `furos: 0` |
| `subidas.cjs` | Onde a malha da rua teve de subir sobre o chão (maiores subidas por via) | `node subidas.cjs` | subidas pequenas |
| `peso.cjs` | Chamadas de desenho, triângulos, blocos e colisores em vários pontos, mais o tempo de montagem por parte | `node peso.cjs celular -91.4,-76.8,2,2.2,-0.12,14 0,125,2,0,-0.1,14` | celular: até 150 chamadas e 300 mil triângulos |
| `quebra.cjs` | Triângulos na tela por tipo de objeto (casas, ruas, chão, veículos…) no celular | `node quebra.cjs start 0,125,2,0,-0.1,14` | — |
| `vistas.cjs` | Prints em pontos dados (o boneco some), de dia ou de noite | `node vistas.cjs prefixo x,z,h,yaw,pitch,dist ... [--hora=21] [--celular]`; também `pontes`, `rotatorias`, `galerias` | — |
| `rua.cjs` | Prints no meio de uma rua de cada região, olhando ao longo dela | `node rua.cjs prefixo vilanova:2 morro:3 centro:1 praia:0 [--hora=21] [--celular]` | — |
| `voo.cjs` | Voo no computador: decolar, subir, pousar (terra, água, protótipo) e o mapa grande | `node voo.cjs` | `erros []` |
| `voo-cel.cjs` | Voo e mapa no celular: botões, tocar no minimapa, pinça, marcar e voar até lá | `node voo-cel.cjs` | `erros []` |
| `lados.cjs` | Entra e sai de cada veículo pelos dois lados | `node lados.cjs celular` | todos `entrou: true saiu: true` |
| `carga.cjs` | Carrega o jogo e mede a cidade em volta do início | `node carga.cjs celular` | — |
| `praca.cjs` | Pouso do voo em cima da praça do protótipo e controles de subir e descer | `node praca.cjs` | `erros []` |

O `rua.cjs` aceita a região das vias no mapa (`vilanova`, `morro`, `centro`, `esperanca`, `praia`, `residencial`, `alto`, `jardim`, `palmeiras`, `lagoa`, `industrial`, `distrito`, `rural`, `serra`, `mata` ou `publica`) ou o id de uma via (por exemplo `av_quinze`). O número depois dos dois-pontos escolhe a via da lista e o seguinte, a fração do comprimento (0,5 = meio).
