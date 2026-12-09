# Mundo Aberto Brasileiro: Vila Verde

Jogo de mundo aberto num bairro fictício de periferia de Fortaleza em 2004.
Fase atual: **protótipo em HTML** (greybox), etapa 2 concluída. Funciona no computador e no celular.

- [Pesquisa e plano do jogo](docs/PLANO-DO-JOGO.md)

## Como rodar

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra o endereço que aparecer (normalmente http://localhost:5173) e clique na tela.

## Controles

| Computador | Celular | Ação |
|---|---|---|
| W A S D / setas | Dedo no lado esquerdo (analógico) | Andar (empurre até a borda para correr) |
| Shift | — | Correr |
| Espaço | Botão PULAR | Pular / levantar |
| E | Botão amarelo | Ação principal (o nome aparece na tela) |
| R | Botão menor | Segunda ação |
| Mouse | Arrastar no lado direito | Girar a câmera |
| Z / C | — | Girar a câmera sem mouse |
| Rodinha | Pinça com dois dedos | Aproximar / afastar a câmera |

## O que já tem

- Personagem em terceira pessoa: anda, corre, pula, sobe degraus, senta e deita.
- **Casa alugada do jogador (nº 47)**, com sala, quarto, cozinha e banheiro. Tudo funciona:
  - luz de cada cômodo no interruptor; portas que abrem e fecham (a da rua tranca);
  - sofá (com controle da TV), cadeira de balanço, cadeiras da mesa, vaso (com descarga);
  - TV de tubo com 4 canais (novela, futebol, jornal, chuvisco), rádio tocando forró,
    ventilador com 3 velocidades;
  - fogão com 4 bocas, geladeira que abre (água gelada), filtro de barro, pias e chuveiro com água;
  - rede que balança e cama: deitar e cochilar.
- Sons gerados no próprio código (água, ventilador, TV, rádio, descarga, portas).
- Trecho da Vila Verde: avenida com comércio, rua de calçamento com casas e calçada alta,
  rua de areia, campinho, praça, orelhão, ponto de ônibus, banca, postes e coqueiros.

## Estrutura

```
src/core      loop, física (Rapier), teclado e mouse
src/world     montagem do cenário e texturas desenhadas em código
src/player    personagem (poses sentado/deitado) e câmera
src/interaction  sistema de interação e objetos usáveis da casa
src/ui        HUD e estilos
```
