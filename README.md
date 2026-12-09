# Mundo Aberto Brasileiro: Vila Verde

Jogo de mundo aberto num bairro fictício de periferia de Fortaleza em 2004.
Fase atual: **protótipo em HTML** (greybox), etapa 1 concluída.

- [Pesquisa e plano do jogo](docs/PLANO-DO-JOGO.md)

## Como rodar

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra o endereço que aparecer (normalmente http://localhost:5173) e clique na tela.

## Controles

| Tecla | Ação |
|---|---|
| W A S D / setas | Andar |
| Shift | Correr |
| Espaço | Pular |
| Mouse | Girar a câmera (clique na tela para prender o mouse) |
| Q / E | Girar a câmera sem mouse |
| Rodinha | Aproximar / afastar a câmera |
| Esc | Soltar o mouse |

## O que já tem

- Personagem em terceira pessoa: anda, corre, pula, sobe degraus de até 35 cm sozinho.
- Câmera por cima do ombro que não atravessa paredes.
- Trecho da Vila Verde: avenida com comércio (fliperama, bar, padaria, lan house, salão,
  farmácia, restaurante, locadora, bodega), rua de calçamento com casas e calçada alta,
  rua de areia, campinho, praça, orelhão, ponto de ônibus, banca, postes com fios,
  coqueiros e uma casa com escada externa até a laje.

## Estrutura

```
src/core      loop, física (Rapier), teclado e mouse
src/world     montagem do cenário e texturas desenhadas em código
src/player    personagem e câmera
src/ui        HUD e estilos
```
