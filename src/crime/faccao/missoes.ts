import * as THREE from 'three';
import type { Fala, Linha, Linhas } from '../../escola/historia/Cena';
import type { Vehicle } from '../../vehicles/Vehicle';
import type { Bonde } from './Bonde';
import { cara } from './Bonde';
import { BOCA } from '../armas/dados';
import { BEIRA, ELEVADOR, ELEVADOR_NO_ALTO, LAJE_DO_HOTEL } from '../../world/city/Terraco';
import { Comicio, PALANQUE } from './Comicio';
import { BONDE, PONTO, PRACA, TRILHO, VOLTA, doBonde, doTrilho, visual, type NomeMissao } from './dados';
import { ChaoDaLoja } from './lugar';
import { PEDIDO_NOVAS, ROTEIRO_NOVAS } from './novas';
import type { Membro } from './Membro';

type P2 = { x: number; z: number };
type Texto = string | (() => string);
/** Um passo da missão: o que fazer, como se faz, para onde ir e quando está feito. */
export interface Etapa {
  texto: Texto;
  dica?: Texto;
  alvo?: () => (P2 & { y?: number }) | null;
  /** Gente para mostrar no mapinha (os rivais). */
  pontos?: () => P2[];
  /** Altura da seta (m), e se o caminho não é pela rua. */
  alto?: number;
  semRua?: boolean;
  comeca?: () => void;
  cada?: (dt: number) => void;
  feito: () => boolean;
  barra?: () => number | null;
  urgente?: () => boolean;
}
export interface Roteiro {
  etapas: Etapa[];
  /** Por que falhou (vazio = vai bem). */
  vigia?: () => string;
  cada?: (dt: number) => void;
  larga?: (cumpriu: boolean) => void;
  /** Pontos de volta, na ordem de `pontos` da ficha: em que passo é, e o que arrumar para começar dele. */
  pontos?: { etapa: number; prepara: () => void; onde?: P2 }[];
}

// ------------------------------------------------------------------ conversas

/** O vizinho explica como a favela funciona e com quem falar. */
export const falaDoVizinho = (b: Bonde): Linhas<Bonde> => {
  const perguntas: Linha<Bonde> = {
    escolha: [
      { diz: 'Como funciona a favela?', linhas: [
        ['cadim', `Quem manda na Vila do Morro é o ${BONDE}. Azul é a cor deles. Lá em cima ninguém entra sem os olheiros verem.`, 'aponta'],
        ['cadim', `Do outro lado da cidade, na Praça do Conjunto, é a ${TRILHO}. Laranja. Os dois lados não se bicam.`],
      ] },
      { diz: 'E o que se faz lá?', linhas: [
        ['cadim', 'Dirigir pra fuga, entrar em loja, segurar o morro... Cada serviço paga, e quem cumpre ganha arma melhor e sobe de cargo.'],
        ['cadim', 'Só não esquece: a polícia atira de volta, e quem é preso perde a munição. É dinheiro rápido, mas custa caro.', '=cruza'],
      ] },
      { diz: 'Com quem eu falo?', linhas: [['cadim', 'Com o Corisco. Ele fica no mato do lado da barraca do Catraca. Diz que foi o Cadim que mandou.', 'aponta']] },
    ],
  };
  if (b.entrou) return [['cadim', b.feitas ? `Ouvi falar de tu lá no morro. ${b.cargo}, foi? Se cuida, vizinho.` : 'E aí, já foi falar com o Corisco? Ele não gosta de esperar.']];
  return [
    ...(b.ouviu ? [['cadim', 'Voltou, foi? Pergunta aí.'] as Fala] : ([
      ['cadim', 'Ei, vizinho! Tu é o que chegou agora na rua, né? Eu sou o Cadim, moro aqui do lado.', 'acena'],
      ['cadim', 'O aluguel tá apertado, eu sei. Trabalho honesto tem, e tem o outro caminho também. Se quiser saber do morro, eu te conto.'],
    ] as Fala[])),
    perguntas,
    ['cadim', 'Quer saber mais alguma coisa?'],
    perguntas,
    ['cadim', 'Vou marcar o lugar no teu mapa. Vai se tu quiser. E eu não te disse nada, hein?', '=cruza'],
  ];
};

export const falaDoChefe = (b: Bonde): Linha<Bonde>[] => {
  if (!b.entrou) return [
    ['corisco', b.ouviu ? 'Então tu é o vizinho do Cadim. Ele falou de tu.' : 'Quem é tu? Subiu o morro sozinho, foi? Tem coragem.', '=cruza'],
    ['corisco', `Eu sou o Corisco, e isso aqui é o ${BONDE}. Quem entra começa de Novato. Cumpriu, sobe. Vacilou, desce.`],
    ['eu', 'E o que eu preciso fazer?'],
  ];
  return [['corisco', b.feitas ? `Olha ele aí, o meu ${b.cargo}!` : 'Pensou direito no que eu te falei?', b.feitas ? 'acena' : '']];
};

/** O que o chefe pede em cada missão. */
export const PEDIDO: Record<NomeMissao, Linha<Bonde>[]> = {
  fuga: [
    ['corisco', 'Primeiro serviço é simples: tu só dirige. Leva o Piaba e o Sagui até um mercadinho e espera na porta.', 'aponta'],
    ['corisco', 'Eles entram, fazem o deles e voltam correndo. Aí é contigo: some com a polícia e traz todo mundo de volta pro morro.'],
    ['corisco', 'Fez direito, a primeira arma é tua.'],
  ],
  assalto: [
    ['corisco', 'Dirigir tu sabe. Agora eu quero ver tu lá dentro.'],
    ['corisco', 'Mercadinho Dois Irmãos. O Piaba segura a porta, e tu aponta pro dono até ele encher a sacola. Depois pega o que tiver de valor.', 'aponta'],
    ['corisco', 'Sem atirar em ninguém. E não demora: cada minuto lá dentro é mais polícia na rua.'],
  ],
  trilho: [
    ['corisco', `A ${TRILHO} andou subindo o nosso morro de noite. Isso não fica assim.`, '=cruza'],
    ['corisco', 'Minha turma tá esperando perto da Praça do Conjunto. Vai lá, junta com eles e bota aquele povo pra correr.'],
    ['corisco', 'Usa árvore e banco pra se proteger. Quem fica parado no aberto não volta.'],
  ],
  resiste: [
    ['corisco', 'Um passarinho me contou: hoje a polícia sobe. Operação grande, várias viaturas.'],
    ['corisco', 'A gente segura aqui, do lado da barraca. Fica atrás de alguma coisa, atira de pouco em pouco e não corre pra longe.', 'aponta'],
    ['corisco', 'Toma umas granadas de fumaça. Na fumaça eles não enxergam.'],
  ],
  alvo: [
    ['corisco', `Descobri quem banca a ${TRILHO}: um candidato, o Doutor Haroldo Fontes. Terno branco, dois seguranças, se acha dono da cidade.`, '=cruza'],
    ['corisco', 'Hoje tem comício dele na Praça da Matriz. De perto ninguém chega. Mas o terraço do Hotel Central, no sétimo andar, fica bem de frente.', 'aponta'],
    ['corisco', 'Sobe de elevador, se ajeita na beira e espera ele falar. É um tiro só: errou, ele some. Acertou, desce rápido, que a cidade inteira vai atrás de tu.'],
  ],
  ...PEDIDO_NOVAS,
};

// ------------------------------------------------------------------ roteiros

/** Voltar para o morro, sem ninguém atrás. */
export const volta = (b: Bonde, onde: P2, comeca?: () => void, cada?: (dt: number) => void): Etapa => ({
  texto: () => (b.c.nivel ? 'Despiste a polícia' : 'Volte para a Vila do Morro'),
  dica: () => (b.c.nivel ? 'Saia da vista das viaturas (os pontos azuis no mapinha) até as estrelas apagarem' : 'Pare do lado da barraca do Catraca'),
  alvo: () => onde,
  comeca, cada,
  urgente: () => b.c.nivel > 0 && b.c.visto,
  feito: () => !b.c.nivel && b.perto(onde, 16) && Math.abs(b.c.m.garage.driving?.speed ?? 0) < 1.5,
});
/** O carro no acostamento e quem vai junto. */
export function noCarro(b: Bonde, nomes: string[]): { v: () => Vehicle; tem: () => boolean; turma: Membro[]; etapas: Etapa[]; fora: (e: Etapa) => Etapa; vigia: () => string } {
  let v: Vehicle | null = null;
  const turma: Membro[] = [];
  /** Já pegou o carro; há quanto tempo está longe dele (s); já foi avisado. */
  let pegou = false;
  let saiu = 0;
  let avisou = false;
  const c0 = b.c.ctx;
  /** O carro ainda existe? (Preso, a polícia leva; e só dá para saber onde está o que existe.) */
  const tem = () => !!v && b.c.m.garage.list.includes(v);
  const etapas: Etapa[] = [
    {
      texto: 'Entre no carro preto',
      dica: 'Ele está no acostamento, do lado da barraca. Chegue na porta do motorista e use o botão de entrar',
      alvo: () => v!.position,
      comeca: () => {
        v = b.poeCarro('golaco', '#17191d');
        nomes.forEach((n, i) => turma.push(b.nasce(n, 'bonde', n === 'Piaba' ? cara('piaba') : doBonde(i + 2), PONTO.x - 2.2 + i * 1.3, PONTO.z + 6.4 + i * 0.3, 0.3)));
      },
      feito: () => v!.driven && !c0.player.emCena,
    },
    { texto: nomes.length > 1 ? 'Espere a turma entrar' : `Espere o ${nomes[0]} entrar`, dica: 'Fique com o carro parado', cada: (dt) => void b.embarca(turma, v!, dt), feito: () => turma.every((q) => q.noCarro) },
  ];
  return {
    v: () => v!, tem, turma, etapas,
    // fora do carro, primeiro volta para ele
    fora: (e) => ({ ...e, texto: () => (v!.driven ? (typeof e.texto === 'function' ? e.texto() : e.texto) : 'Volte para o carro'), alvo: () => (v!.driven ? (e.alvo?.() ?? null) : v!.position), feito: () => v!.driven && e.feito() }),
    vigia: () => {
      if (!v) return '';
      const ruim = () => {
        if (!tem()) return 'O carro da turma sumiu.';
        if (v!.quebrado) return 'O carro da turma quebrou.';
        pegou ||= v!.driven;
        if (!pegou || v!.driven || b.c.m.interiores.dentro) return void (saiu = 0), '';
        const d = b.longeDe(v!.position);
        if (d > 38 && !avisou) b.c.ctx.hud.toast('Não largue o carro da turma por aí! Volte para ele.', 4);
        avisou = d > 30;
        // (um instante de tolerância: passar pela porta de uma loja muda a pessoa de lugar)
        saiu = d > 70 ? saiu + 1 : 0;
        return saiu > 20 ? 'Você largou o carro da turma.' : '';
      };
      const r = ruim();
      b.outroDia = !!r;
      return r;
    },
  };
}

const MERCADINHO = 110;
const DOIS_IRMAOS = 104;

export const ROTEIRO: Record<NomeMissao, (b: Bonde) => Roteiro> = {
  /** 1: dirigir, esperar o assalto, fugir e voltar. */
  fuga: (b) => {
    const { c } = b;
    const s = c.m.servicos.find((q) => q.id === MERCADINHO)!;
    const p = s.portas[0];
    const porta = { x: p.x + Math.cos(p.ang) * 0.9, z: p.z + Math.sin(p.ang) * 0.9 };
    const rua = { x: p.x + Math.cos(p.ang) * 5.4, z: p.z + Math.sin(p.ang) * 5.4 };
    const k = noCarro(b, ['Piaba', 'Sagui']);
    let t = 0;
    let feitos = 0;
    let voltando = false;
    const lado = () => new THREE.Vector3(porta.x, p.y + 1.2, porta.z);
    return {
      etapas: [
        ...k.etapas,
        k.fora({ texto: `Leve a turma ao ${s.nome}`, dica: 'Siga as setas amarelas no chão e no mapinha. Pare na frente da porta', alvo: () => rua, feito: () => b.perto(rua, 11) && Math.abs(k.v().speed) < 1 }),
        {
          texto: () => (voltando ? 'Eles estão voltando!' : 'Espere a turma na porta'),
          dica: () => (voltando ? 'Não ande antes de todo mundo entrar' : 'Fique no carro. Dá tempo de virar ele para a saída, sem sair de perto'),
          urgente: () => voltando,
          barra: () => (voltando ? null : t / 20),
          comeca: () => {
            k.turma.forEach((q, i) => {
              q.desce(i);
              q.pega('pistola');
              q.vai(porta, 4.8, 0.9, () => q.mostra(false));
            });
          },
          cada: (dt) => {
            t += dt;
            const { audio, hud } = c.ctx;
            if (feitos === 0 && t > 8) {
              feitos++;
              audio.tiro('pistola', lado());
              c.m.moradores?.assusta(porta.x, porta.z, 22);
              hud.toast('Um tiro lá dentro! O povo da rua correu.', 3);
            }
            if (feitos === 1 && t > 14) {
              feitos++;
              audio.oneShot('alarme', lado());
              hud.toast('O alarme tocou. Liga o motor!', 3);
            }
            if (t > 20 && !voltando) {
              voltando = true;
              k.turma.forEach((q, i) => q.mostra(true, { x: porta.x + i * 0.8 - 0.4, z: porta.z, rumo: Math.atan2(Math.cos(p.ang), Math.sin(p.ang)) }));
              hud.toast('Piaba: "Bora, bora, bora! Pisa!"', 3);
            }
            if (voltando) b.embarca(k.turma, k.v(), dt);
          },
          feito: () => voltando && k.v().driven && k.turma.every((q) => q.noCarro),
        },
        k.fora(volta(b, VOLTA, () => {
          c.sobe(2, lado());
          c.policia.apressa();
        })),
      ],
      vigia: () => k.vigia() || (t > 0 && !k.turma.every((q) => q.noCarro) && b.longeDe(porta) > 60 ? 'Você deixou a turma para trás.' : ''),
      larga: (ok) => k.turma.forEach((q, i) => {
        if (q.noCarro) q.desce(i);
        b.solta(q, ok ? PONTO : undefined);
      }),
    };
  },

  /** 2: entrar na loja e assaltar com as próprias mãos. */
  assalto: (b) => {
    const { c } = b;
    const { loja, arsenal, m } = c;
    const cel = m.celular;
    const s = m.servicos.find((q) => q.id === DOIS_IRMAOS)!;
    let p = s.portas[0];
    const em = (d: number) => ({ x: p.x + Math.cos(p.ang) * d, z: p.z + Math.sin(p.ang) * d });
    const rua = em(6);
    const k = noCarro(b, ['Piaba']);
    const piaba = () => k.turma[0];
    const diz = (fala: string) => c.ctx.hud.toast(`Piaba: "${fala}"`, 3.5);
    let pontos: THREE.Vector3[] = [];
    let n = 0;
    let parado = 0;
    let entrou = false;
    /** O que ainda falta pegar antes de sair. */
    let falta = 'dinheiro';
    let embarca = false;
    /** Há quanto tempo está neste passo sem adiantar nada (s), e o que o Piaba já fez nele. */
    let demora = 0;
    let fez = 0;
    const dentro = () => m.interiores.dentro?.s.id === s.id;
    /** O posto do Piaba, do lado da porta: vigia a rua e vira para o dono quando é hora. */
    const noPosto = (o: { mira?: boolean; v?: number } = {}) => {
      const q = m.interiores.dentro!;
      const dono = q.pessoas.find((w) => w.o.jeito === 'atende')?.o.pos ?? q.em(0, 0, -5);
      piaba().naLojaVai(q.em(q.o.W / 2 - 1.1, 0, -1.0), o.mira ? dono : q.em(0, 0, 0.6), o);
    };
    const pega = () => {
      parado = demora = 0;
      n++;
      c.ctx.audio.oneShot('moeda', c.ctx.player.feet());
      c.ctx.wallet.earn(1500);
    };
    return {
      etapas: [
        { ...k.etapas[0], comeca: () => {
          k.etapas[0].comeca!();
          loja.libera(s.id);
          b.municia('pistola', 24);
          b.ateAbrir(s, () => undefined);
        } },
        k.etapas[1],
        k.fora({ texto: `Vá até o ${s.nome}`, dica: 'Siga as setas amarelas. Pare o carro na porta: você vai precisar dele na saída', alvo: () => rua, feito: () => b.perto(rua, 13) && Math.abs(k.v().speed) < 1 }),
        {
          texto: () => (c.barra() ? 'Despiste a polícia' : 'Entre na loja'),
          dica: () => (c.barra() ? 'Com a polícia na sua cola ninguém abre a porta. Suma da vista e volte' : 'Saia do carro e entre pela porta. O Piaba vai com você'), alvo: () => em(0.6),
          comeca: () => {
            // (demorou no caminho e a loja está fechando: espera ela abrir de novo)
            b.ateAbrir(s, () => undefined, 60);
            piaba().desce(0);
            piaba().vai(em(0.9), 4.6, 0.9, () => piaba().mostra(false));
          },
          feito: dentro,
        },
        {
          texto: 'Saque a pistola', dica: () => (arsenal.sacada ? 'Essa aí não serve para apontar: troque de arma' : cel ? 'Toque no botão das armas, ao lado do minimapa, e escolha a pistola' : 'Tecla F (ou os números de 1 a 7)'),
          comeca: () => {
            entrou = true;
            p = m.interiores.porta!;
            const q = m.interiores.dentro!;
            piaba().entraNaLoja(ChaoDaLoja.de(c, q), q.em(0.9, 0, -0.5));
            noPosto();
            diz('Eu seguro a porta. Vai lá, saca!');
          },
          feito: () => loja.armado || loja.fase !== 'quieta',
        },
        {
          texto: 'Aponte para o dono da loja', dica: () => (loja.aponta ? 'Continue apontando até a sacola encher' : 'Ele está embaixo da seta: vire para ele com a arma na mão'), barra: () => loja.enche, alto: 2.3,
          alvo: () => loja.lugarDoDono,
          comeca: () => {
            demora = 0;
            noPosto({ mira: true });
          },
          cada: (dt) => {
            // (parou e nada acontece: o Piaba resolve)
            demora = loja.aponta ? 0 : demora + dt;
            if (demora > 14 && fez < 1) (fez = 1), diz('Aponta pro homem! Vira pra ele!');
            if (demora > 26) loja.ajuda(dt);
          },
          feito: () => loja.fase === 'foi' && !!(falta = 'mercadorias'),
        },
        {
          texto: () => `Pegue as mercadorias: ${n} de ${Math.min(3, pontos.length)}`, dica: 'Vá até a seta amarela e fique parado um instante', barra: () => parado / 1.4, alto: 1.7,
          alvo: () => pontos[n] ?? null,
          comeca: () => {
            demora = fez = 0;
            const q = m.interiores.dentro!;
            pontos = b.cantos(q, 3);
            // ele também não fica parado: vai na prateleira do outro lado
            const l = b.cantos(q, 5).at(-1);
            if (l) piaba().naLojaVai(l, { x: q.em(0, 0, 0).x + Math.sign(l.x - q.origem.x || 1) * q.o.W, z: l.z }, { mexe: true, v: 2.4 });
          },
          cada: (dt) => {
            const q = pontos[n];
            const eu = c.ctx.player.feet();
            if (!q) return;
            demora += dt;
            // (quem não acha o lugar não fica preso na loja: o Piaba pega essa)
            if (demora > 24 && !fez) {
              fez = 1;
              piaba().naLojaVai(q, { x: q.x, z: q.z - 1 }, { mexe: true, v: 2.6, fim: () => {
                if (pontos[n] !== q) return void (fez = 0);
                pega();
                fez = 0;
                diz(n < pontos.length ? 'Deixa que essa eu pego. Bora, falta mais!' : 'Peguei a última. Bora!');
              } });
            }
            parado = Math.hypot(eu.x - q.x, eu.z - q.z) < 0.95 ? parado + dt : 0;
            if (parado >= 1.4) pega();
          },
          feito: () => n >= Math.min(3, pontos.length),
        },
        {
          texto: 'Saia da loja', dica: 'A porta fica atrás de você. Lá fora a polícia já foi chamada', urgente: () => true, alvo: () => m.interiores.dentro?.em(0, 0, -0.5) ?? null, alto: 2,
          comeca: () => {
            falta = '';
            noPosto({ v: 3 });
            diz('Já deu, já deu! Pra porta!');
          },
          feito: () => !dentro(),
        },
        volta(b, VOLTA, () => {
          piaba().saiDeDentro();
          piaba().mostra(true, { ...em(1.2), rumo: Math.atan2(Math.cos(p.ang), Math.sin(p.ang)) });
          embarca = k.tem() && b.longeDe(k.v().position) < 40;
          diz(embarca ? 'Vambora, vambora! Pro carro!' : 'Eu vou por outro lado! Te vejo no morro!');
          if (!embarca) b.solta(piaba());
        }, (dt) => {
          if (!embarca || piaba().noCarro) return;
          // (o carro sumiu, ou foi embora sem ele: cada um por si)
          if (k.tem() && piaba().q.longe(k.v().position) < 70) return void b.embarca(k.turma, k.v(), dt);
          embarca = false;
          b.solta(piaba());
        }),
      ],
      vigia: () => k.vigia() || (entrou && falta && !dentro() ? `Vocês saíram sem ${falta === 'dinheiro' ? 'o dinheiro' : 'as mercadorias'}.` : ''),
      larga: (ok) => k.turma.forEach((q) => {
        if (q.noCarro) q.desce(0);
        // (falhou lá dentro: ele sai pela porta, e não some no ar)
        if (q.saiDeDentro()) q.mostra(true, { ...em(1.2), rumo: 0 });
        b.solta(q, ok ? PONTO : undefined);
      }),
    };
  },

  /** 3: o confronto na praça da turma rival. */
  trilho: (b) => {
    const { c } = b;
    const { arsenal, m } = c;
    const cel = m.celular;
    const reuniao = { x: 1520, z: 262 };
    const total = cel ? 7 : 9;
    const aoMesmoTempo = cel ? 3 : 4;
    const DE = [[1566, 252], [1574, 262], [1558, 268], [1586, 246], [1600, 270], [1604, 240], [1580, 274], [1590, 262], [1598, 254]];
    const nossos: Membro[] = [];
    const deles: Membro[] = [];
    let caidos = 0;
    let vem = 0;
    let briga = false;
    const manda = () => {
      const [x, z] = DE[deles.length % DE.length];
      const q = b.nasce(TRILHO, 'trilho', doTrilho(deles.length), x, z, -Math.PI / 2, 62);
      q.aoCair = () => void caidos++;
      q.luta(deles.length % 3 === 2 ? 'mini' : 'pistola');
      deles.push(q);
    };
    return {
      etapas: [
        {
          texto: 'Encontre a turma perto da Praça do Conjunto', dica: 'É do outro lado da cidade: vá de carro ou de moto. Pare antes da praça e desça', alvo: () => reuniao,
          comeca: () => b.municia('mini', 120),
          cada: () => {
            if (nossos.length || b.longeDe(reuniao) > 110) return;
            for (let i = 0; i < (cel ? 2 : 3); i++) nossos.push(b.nasce(['Piaba', 'Sagui', 'Bonde'][i], 'bonde', i ? doBonde(i + 1) : cara('piaba'), reuniao.x - 1.5 + (i % 2) * 1.8, reuniao.z - 2 + i * 1.9, Math.PI / 2, 130));
          },
          feito: () => nossos.length > 0 && b.perto(reuniao, 12) && !m.garage.driving,
        },
        {
          texto: 'Saque a arma', dica: cel ? 'Toque no botão das armas, ao lado do minimapa. O Piaba avança quando você sacar' : 'Tecla F. O Piaba avança quando você sacar',
          comeca: () => {
            c.calmo = true;
            for (let i = 0; i < aoMesmoTempo; i++) manda();
            deles.forEach((q) => (q.como = 'posto'));
          },
          feito: () => arsenal.sacada || arsenal.vida.agora < 90,
        },
        {
          texto: () => `Bote a ${TRILHO} para correr: ${caidos} de ${total}`, dica: 'Fique atrás das árvores, pare para atirar e recarregue escondido', barra: () => caidos / total,
          pontos: () => deles.filter((q) => !q.caiu).map((q) => q.q),
          comeca: () => {
            briga = true;
            nossos.forEach((q, i) => q.luta(i ? 'pistola' : 'mini'));
            deles.forEach((q) => (q.como = 'luta'));
          },
          cada: (dt) => {
            const vivos = deles.length - caidos;
            if (deles.length < total && vivos < aoMesmoTempo && (vem -= dt) <= 0) {
              vem = 1.6;
              manda();
            }
          },
          feito: () => caidos >= total,
        },
        volta(b, VOLTA, () => {
          briga = false;
          c.calmo = false;
          for (const q of nossos) b.solta(q);
          c.ctx.hud.toast('Piaba: "Ganhamos! Ouve a sirene... cada um pro seu lado!"', 4);
          c.sobe(2);
        }),
      ],
      vigia: () => (briga && b.longeDe(PRACA) > 125 ? 'Você abandonou a turma no meio da briga.' : ''),
    };
  },

  /** 4: segurar a operação da polícia no morro. */
  resiste: (b) => {
    const { c } = b;
    const { arsenal, policia, m } = c;
    const cel = m.celular;
    const total = cel ? 6 : 8;
    const lugar = { x: BOCA.x - 3.5, z: BOCA.z - 2.5 };
    const PO = [{ x: 121, z: -500 }, { x: 126, z: -512 }, { x: 123, z: -491 }];
    let caidos = 0;
    let t = 0;
    let longe = 0;
    let op = false;
    return {
      etapas: [
        {
          texto: 'Tome posição perto da barraca', dica: 'Tenha a arma na mão e alguma coisa sólida na sua frente', alvo: () => lugar,
          comeca: () => {
            // (a rua fica quase vazia: ninguém passa no meio de uma operação)
            m.transito.densidade = 0.2;
            b.municia('sub', 120);
            arsenal.ganha('fumaca', 2);
            PO.slice(0, cel ? 2 : 3).forEach((q, i) => b.nasce(['Piaba', 'Sagui', 'Bonde'][i], 'bonde', i ? doBonde(i + 1) : cara('piaba'), q.x, q.z, Math.PI / 2, 160).luta(i ? 'pistola' : 'sub'));
          },
          feito: () => b.perto(lugar, 7) && !m.garage.driving && arsenal.sacada,
        },
        {
          texto: 'A polícia está subindo!', dica: () => (cel ? 'Troque de arma tocando no desenho dela. A granada de fumaça esconde você' : 'Tecla 6: granada de fumaça, para se esconder'), urgente: () => true, barra: () => t / 7,
          comeca: () => {
            c.ctx.audio.oneShot('apito', c.ctx.player.position);
            c.ctx.hud.toast('Olheiro: "Eles tão vindo! São muitos!"', 4);
          },
          cada: (dt) => void (t += dt),
          feito: () => t > 7,
        },
        {
          texto: () => `Segure o morro: ${caidos} de ${total}`, dica: 'Não se afaste da barraca. Ferido? Fique escondido até a vida voltar', barra: () => caidos / total,
          comeca: () => {
            op = true;
            policia.operacao = true;
            c.fixo = 4;
            arsenal.aoCair = () => void caidos++;
            c.sobe(4, c.ctx.player.position);
          },
          cada: (dt) => (longe = b.longeDe(BOCA) > 75 ? longe + dt : 0),
          feito: () => caidos >= total,
        },
        {
          texto: 'Eles recuaram! Fale com o Corisco', dica: 'Ele está no lugar de sempre, do lado da barraca', alvo: () => PONTO,
          comeca: () => {
            op = false;
            policia.operacao = false;
            arsenal.aoCair = null;
            c.acalma();
            c.ctx.hud.toast('Rádio da polícia: "Recua, recua! Todas as viaturas, recuar!"', 5);
          },
          feito: () => b.perto(PONTO, 4.5) && !m.garage.driving,
        },
      ],
      vigia: () => (op && longe > 7 ? 'Você largou o morro no meio da operação.' : ''),
      larga: (ok) => {
        m.transito.densidade = 1;
        if (op) c.acalma();
        for (const q of [...b.turma]) b.solta(q, ok ? PONTO : undefined);
      },
    };
  },

  /** 5: um tiro de longe. */
  alvo: (b) => {
    const { c } = b;
    const { arsenal, m } = c;
    const cel = m.celular;
    const pl = PALANQUE;
    /** De onde ele vem, o canto do tablado, e os dois lugares em que ele para e fala. */
    const CHEGA = { x: 652, z: -47.5 };
    const SOBE = { x: 637.4, z: -49.8 };
    const FALA = [{ x: 637.2, z: -54.4 }, { x: 637.2, z: -52.2 }];
    const TEMPO = 100;
    const noAlto = () => c.ctx.player.position.y > LAJE_DO_HOTEL - 2 && b.perto(ELEVADOR_NO_ALTO, 24);
    let emprestado = false;
    let doutor: Membro | null = null;
    const guardas: Membro[] = [];
    const povo: Membro[] = [];
    let subiu = false;
    let chegou = false;
    let t = 0;
    let anda = 4;
    let vai = 0;
    let fugiu = 0;
    let caiu = false;
    let naMira = false;
    const seAssusta = () => {
      if (fugiu || caiu || !doutor) return;
      fugiu = 0.01;
      for (const q of [doutor, ...guardas, ...povo]) q.corre();
      c.ctx.hud.toast('Ele percebeu e está correndo!', 3);
    };
    const vira = (q: Membro) => () => (q.casa.rumo = -Math.PI / 2);
    return {
      etapas: [
        {
          texto: 'Vá até o Hotel Central, no Centro', dica: 'O rifle está com você. O elevador do terraço fica do lado do hotel, na avenida', alvo: () => ELEVADOR,
          comeca: () => {
            emprestado = !arsenal.tem.has('precisao');
            if (arsenal.balas('precisao') < 5) arsenal.ganha('precisao', 5);
          },
          feito: () => (b.perto(ELEVADOR, 5) && !m.garage.driving) || noAlto(),
        },
        { texto: 'Suba de elevador até o terraço', dica: 'Chegue na porta de aço, embaixo da placa TERRAÇO, e use o botão de subir', alvo: () => ELEVADOR, semRua: true, feito: noAlto },
        {
          texto: 'Vá até a beira do prédio', dica: 'A mureta da frente dá para a Praça da Matriz. O palanque está do lado esquerdo', alvo: () => ({ ...BEIRA, y: LAJE_DO_HOTEL }), semRua: true, alto: 1.9,
          comeca: () => {
            subiu = true;
            // (com a avenida cheia, a fila de carros tapa o alvo)
            m.transito.densidade = 0.12;
            const palco = new Comicio(c);
            b.monta(pl, () => palco.fim());
            const gente: [number, number][] = [[629.8, -55.6], [630.6, -52.6], [628.4, -54], [631.4, -57], [627.6, -51.4], [629.4, -49.8]];
            for (const [i, [x, z]] of gente.slice(0, cel ? 3 : 6).entries()) {
              const q = b.nasce('Eleitor', 'rua', visual(`comicio ${i}`, { shirt: ['#d8c23a', '#f1ede2', '#3f7d5a', '#a83a3a', '#e8a0b4', '#4a6fa8'][i], stripe: '#f4f1e8', estampa: i % 2 ? 'botoes' : 'faixa', shorts: '#3a4150', calca: i % 2 > 0 }), x, z, Math.PI / 2);
              q.q.raiz.userData.sempre = true;
              povo.push(q);
            }
          },
          feito: () => noAlto() && b.perto(BEIRA, 2.4),
        },
        {
          texto: 'Pegue o Rifle Teju e olhe pela luneta', dica: cel ? 'Escolha o rifle no botão das armas, ao lado do minimapa. Depois, o botão do ponto' : 'Tecla 5 para sacar e botão direito do mouse para mirar',
          alvo: () => ({ x: pl.x, z: pl.z, y: m.city.data.pisoEm(pl.x, pl.z) }), alto: 5.2, semRua: true,
          comeca: () => {
            naMira = true;
            arsenal.aumento = 2.2;
            c.calmo = true;
          },
          feito: () => arsenal.luneta,
        },
        {
          texto: 'Se prepare: o Doutor Haroldo está chegando', dica: 'Mantenha a mira no palanque e espere. Ele é o de terno branco, e vem com os seguranças', semRua: true, alto: 2.5,
          alvo: () => (doutor ? { x: doutor.q.x, z: doutor.q.z, y: doutor.q.y } : null),
          comeca: () => {
            doutor = b.nasce('Doutor Haroldo', 'alvo', visual('doutor haroldo', { shirt: '#f3f1ea', stripe: '#8a1f2a', estampa: 'botoes', shorts: '#efece2', calca: true, sandal: '#3a2416' }, { belly: true, mustache: true, hair: '#9a9690' }), CHEGA.x, CHEGA.z, -Math.PI / 2, 60);
            const d = doutor;
            d.aoCair = () => (caiu = true);
            d.aoLevar = () => !caiu && seAssusta();
            d.vai(SOBE, 1.9, 0.4, () => d.vai(FALA[0], 1.5, 0.3, () => ((chegou = true), vira(d)())));
            for (let i = 0; i < (cel ? 1 : 2); i++) {
              const g = b.nasce('Segurança', 'alvo', visual(`seguranca ${i}`, { shirt: '#1b1d22', stripe: '#0f1013', estampa: 'botoes', shorts: '#15171b', calca: true, sandal: '#101010' }), CHEGA.x + 1.4, CHEGA.z + (i ? 1.2 : -1), -Math.PI / 2);
              g.vai({ x: pl.x - (i ? 4 : 2.6), z: pl.z + (i ? -3.6 : 3.9) }, 1.9, 0.4, vira(g));
              guardas.push(g);
            }
          },
          feito: () => chegou || caiu || fugiu > 0,
        },
        {
          texto: 'Acerte o homem de terno branco', dica: 'Ele está embaixo da seta. Espere ele parar, segure a respiração e atire. É um tiro só', alto: 2.5, semRua: true,
          alvo: () => (doutor ? { x: doutor.q.x, z: doutor.q.z, y: doutor.q.y } : null),
          barra: () => 1 - t / TEMPO,
          urgente: () => fugiu > 0 || t > TEMPO * 0.75,
          cada: (dt) => {
            t += dt;
            // fala um pouco, anda até o outro lado do palanque e fala de novo
            if (!fugiu && (anda -= dt) <= 0 && doutor && !doutor.caiu) {
              anda = 6 + Math.random() * 3;
              doutor.vai(FALA[(vai = 1 - vai)], 1.2, 0.3, vira(doutor));
            }
          },
          feito: () => caiu,
        },
        {
          texto: 'Desça de elevador, rápido', dica: 'A polícia foi chamada. Volte para a porta de aço no meio do terraço', alvo: () => ({ ...ELEVADOR_NO_ALTO, y: LAJE_DO_HOTEL }), semRua: true, alto: 1.9, urgente: () => true,
          comeca: () => {
            naMira = false;
            arsenal.aumento = 1;
            m.transito.densidade = 1;
            c.calmo = false;
            for (const q of [...guardas, ...povo]) q.corre();
            c.ctx.hud.toast('Foi ele! Agora a cidade inteira está atrás de você.', 4);
            c.sobe(3, c.ctx.player.position);
          },
          feito: () => !noAlto(),
        },
        volta(b, VOLTA),
      ],
      cada: (dt) => {
        if (fugiu) fugiu += dt;
        // o tiro que errou passa zunindo
        else if (doutor && arsenal.desdeOTiro > 0.35 && arsenal.desdeOTiro < 1 && !caiu) seAssusta();
      },
      vigia: () => {
        if (!subiu || caiu) return '';
        if (t > TEMPO) return 'O comício acabou e o Doutor Haroldo foi embora.';
        if (fugiu > 9) return 'O Doutor Haroldo escapou.';
        if (!noAlto()) return naMira ? 'Você saiu do terraço antes da hora.' : '';
        return '';
      },
      larga: (ok) => {
        m.transito.densidade = 1;
        if (!ok && emprestado) arsenal.devolve('precisao');
      },
    };
  },
  ...ROTEIRO_NOVAS,
};
