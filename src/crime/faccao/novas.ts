import * as THREE from 'three';
import type { Fala, Linha } from '../../escola/historia/Cena';
import type { Vehicle } from '../../vehicles/Vehicle';
import { farda, miudo } from '../Policia';
import type { Bonde } from './Bonde';
import { cara } from './Bonde';
import { Guiado, encosta } from './Guiado';
import { pontoLivre } from './lugar';
import type { Membro } from './Membro';
import { noCarro, volta, type Etapa, type Roteiro } from './missoes';
import { BONDE, PONTO, PRACA, TRILHO, VOLTA, doBonde, doTrilho, visual } from './dados';

/** As quatro missões de quem já é de casa: a carga, o X9, o resgate e a última do Trilho. */
type P2 = { x: number; z: number };
type Nova = 'carga' | 'x9' | 'resgate' | 'final';

export const PEDIDO_NOVAS: Record<Nova, Linha<Bonde>[]> = {
  carga: [
    ['corisco', `Hoje sai um caminhão cheio da ${TRILHO} lá do Depósito do Frevo. Eu quero saber onde eles guardam.`, 'aponta'],
    ['corisco', 'Tu vai atrás dele com o Piaba. Nem colado, que o motorista desconfia, nem longe demais, que tu perde ele.'],
    ['corisco', 'Quando ele parar, tira os vigias do caminho, pega o caminhão e traz pra cá. A carga agora é nossa.', '=cruza'],
  ],
  x9: [
    ['corisco', 'Toda vez que a gente se mexe, a polícia já sabe. Tem X9 no morro, e eu desconfio de três: o Bira, o Tico e o Marreco.', '=cruza'],
    ['corisco', 'Segue um de cada vez, a pé. De vez em quando eles olham pra trás: aí tu fica longe, ou atrás de alguma coisa.', 'aponta'],
    ['corisco', 'Quando ele parar, chega perto e escuta. Achou o X9, tu decide o que fazer com ele. Sem arma, hein? Isso é assunto de casa.'],
  ],
  resgate: [
    ['corisco', 'Recebi um aviso: tem mandado no meu nome, e a viatura já está subindo o morro. Eu não vou correr na frente dos meninos.', '=cruza'],
    ['corisco', 'Eles vão me levar pra delegacia do Centro, e o caminho é comprido. Tu e o Piaba me tiram dessa antes de chegar lá.', 'aponta'],
    ['corisco', 'Bate na viatura até ela parar. Depois a gente troca de carro, porque o preto eles vão reconhecer. Eu confio em tu.'],
  ],
  final: [
    ['corisco', `Chegou a hora. A ${TRILHO} está fraca: sem carga, sem dinheiro e sem quem banque. Hoje a gente toma a praça.`, '=cruza'],
    ['corisco', 'Vem uma leva, depois outra, e no fim aparece o Dentinho, o dono de lá. Ele aguenta muito: não fica parado na frente dele.', 'aponta'],
    ['corisco', 'Leva bala de sobra. Quando ele se render, a briga acaba. Eu chego lá pra conversar com ele.'],
  ],
};

/** Quanto alguém desconfia de quem segue (0 a 1), e o aviso na tela. */
class Desconfia {
  v = 0;
  passo(dt: number, sobe: number): void {
    this.v = THREE.MathUtils.clamp(this.v + (sobe > 0 ? sobe : -0.09) * dt, 0, 1);
  }
}

export const ROTEIRO_NOVAS: Record<Nova, (b: Bonde) => Roteiro> = {
  /** 6: seguir o caminhão, tomar a carga e levar para o morro. */
  carga: (b) => {
    const { c } = b;
    const { m } = c;
    const cel = m.celular;
    const { rotas } = m;
    const DE = { x: -170, z: 140 };
    // (na estrada de terra, perto da Casa de Farinha: longe de escola, igreja e posto de saúde)
    const PARA = { x: -165, z: 726 };
    const cam = miudo(rotas.entre(rotas.perto(DE.x, DE.z), rotas.perto(PARA.x, PARA.z)))!;
    const em = (s: number) => {
      let k = 1;
      while (k < cam.pts.length - 1 && cam.l[k] < s) k++;
      const [a, q] = [cam.pts[k - 1], cam.pts[k]];
      return { x: q.x, z: q.z, rumo: Math.atan2(q.x - a.x, q.z - a.z) };
    };
    const espreita = em(6);
    const k = noCarro(b, ['Piaba']);
    const diz = (fala: string, s = 4) => c.ctx.hud.toast(`Piaba: "${fala}"`, s);
    let caminhao: Vehicle | null = null;
    let g: Guiado | null = null;
    const des = new Desconfia();
    let perdido = 0;
    let bateu = false;
    let naBriga = false;
    let piaba: Membro | null = null;
    const vigias: Membro[] = [];
    let caidos = 0;
    let aviso = 0;
    const longe = () => (caminhao ? b.longeDe(caminhao.position) : 0);
    const poe = (s: number) => {
      const q = em(s);
      caminhao = b.veiculo('ht1600', '#8f3a14', q, q.rumo);
      return caminhao;
    };
    const noGalpao = () => {
      m.transito.densidade = 0.3;
      if (!caminhao) poe(cam.comp - 4);
      piaba ??= b.nasce('Piaba', 'bonde', cara('piaba'), em(cam.comp - 34).x, em(cam.comp - 34).z, 0, 150);
    };
    const total = cel ? 3 : 4;
    return {
      pontos: [
        { etapa: 4, prepara: noGalpao, onde: em(cam.comp - 38) },
        { etapa: 6, prepara: noGalpao, onde: em(cam.comp - 16) },
      ],
      etapas: [
        ...k.etapas,
        k.fora({
          texto: 'Vá até o Depósito do Frevo', dica: 'Siga as setas amarelas. Pare onde a seta mostra, atrás do caminhão, e espere ele sair', alvo: () => espreita,
          cada: () => {
            if (!caminhao && b.longeDe(espreita) < 160) {
              g = new Guiado(c, poe(44), PARA, 10.5);
              g.para = true;
              const mot = b.nasce('Motorista', 'trilho', doTrilho(0), espreita.x, espreita.z, 0, 60);
              mot.senta(caminhao!, -1);
              vigias.push(mot);
            }
          },
          feito: () => !!caminhao && b.perto(espreita, 13) && Math.abs(k.v().speed) < 1.5,
        }),
        k.fora({
          texto: () => (des.v > 0.55 ? 'Ele está desconfiando! Diminua' : longe() > 85 ? 'Ele está fugindo da vista! Acelere' : longe() < 19 ? 'Perto demais' : 'Siga o caminhão sem ser visto'),
          dica: 'Fique entre 20 e 80 metros atrás dele. A barra mostra o quanto o motorista desconfia',
          alvo: () => caminhao!.position, alto: 4.4, semRua: true, barra: () => des.v, urgente: () => des.v > 0.55 || longe() > 85,
          comeca: () => {
            m.transito.densidade = 0.35;
            g!.para = false;
            diz('Lá vai ele! Deixa pegar distância.');
          },
          cada: (dt) => {
            g!.update(dt);
            const d = longe();
            const v = m.garage.driving;
            if (v && !bateu && encosta(v, caminhao!, 0.25)) (bateu = true), (des.v = 1);
            des.passo(dt, d < 11 ? 0.55 : d < 19 ? 0.2 : c.nivel ? 0.12 : 0);
            perdido = d > 115 ? perdido + dt : 0;
          },
          feito: () => g!.chegou,
        }),
        {
          texto: 'Chegue a pé no caminhão', dica: 'Ele parou! Deixe o carro, saque a arma e se aproxime. O Piaba vai com você', alvo: () => caminhao!.position, alto: 4.4,
          comeca: () => {
            noGalpao();
            c.calmo = true;
            g?.fim();
            b.municia('mini', 90);
            const mot = vigias[0];
            if (mot?.noCarro) mot.desce(-1);
            const p = caminhao!.position;
            const [s, co] = [Math.sin(caminhao!.heading), Math.cos(caminhao!.heading)];
            for (let i = vigias.length; i < total; i++) {
              const onde = { x: p.x + s * (7 + i * 1.6) + co * (i % 2 ? 3.4 : -3), z: p.z + co * (7 + i * 1.6) - s * (i % 2 ? 3.4 : -3) };
              const l = pontoLivre(c, onde, 0, 6, true) ?? onde;
              vigias.push(b.nasce(TRILHO, 'trilho', doTrilho(i), l.x, l.z, caminhao!.heading + Math.PI, 60));
            }
            for (const q of vigias) {
              q.aoCair = () => void caidos++;
              q.aoLevar = () => void (naBriga = true);
              q.pega('pistola');
            }
            if (k.turma[0]) piaba = k.turma[0];
            diz('Então é aqui, no fim da estrada, que eles guardam. São poucos, dá pra gente.');
          },
          cada: (dt) => {
            // (o Piaba desce quando você descer)
            if (piaba?.noCarro && !m.garage.driving) piaba.desce(0);
            if (piaba && !piaba.noCarro && piaba.como !== 'luta' && piaba.q.longe(c.ctx.player.position) > 5 && (aviso -= dt) <= 0) {
              aviso = 0.7;
              const e = c.ctx.player.position;
              piaba.vai({ x: e.x + 1.4, z: e.z + 1.2 }, 4.2, 1.2);
            }
          },
          feito: () => naBriga || (b.perto(caminhao!.position, 17) && !m.garage.driving),
        },
        {
          texto: () => `Tire os vigias do caminho: ${caidos} de ${vigias.length}`, dica: 'Use o caminhão e as paredes para se proteger', barra: () => caidos / Math.max(1, vigias.length), pontos: () => vigias.filter((q) => !q.caiu).map((q) => q.q),
          comeca: () => {
            naBriga = true;
            m.moradores?.assusta(caminhao!.position.x, caminhao!.position.z, 60);
            if (piaba?.noCarro) piaba.desce(0);
            piaba?.luta('mini');
            vigias.forEach((q, i) => !q.caiu && q.luta(i % 3 === 2 ? 'mini' : 'pistola'));
          },
          feito: () => caidos >= vigias.length,
        },
        {
          texto: 'Entre no caminhão', dica: 'A porta do motorista fica do lado esquerdo dele. O carro preto fica com o Piaba', alvo: () => caminhao!.position, alto: 4.4,
          comeca: () => {
            naBriga = true;
            c.calmo = false;
            diz('Pega o caminhão! Eu levo o carro preto. Ouviram os tiros, a polícia vem aí!', 5);
            if (piaba) b.solta(piaba);
            c.sobe(2, caminhao!.position);
          },
          feito: () => caminhao!.driven && !c.ctx.player.emCena,
        },
        { ...volta(b, VOLTA), texto: () => (m.garage.driving !== caminhao ? 'Volte para o caminhão' : c.nivel ? 'Despiste a polícia' : 'Leve a carga para a Vila do Morro'),
          dica: () => (c.nivel ? 'O caminhão é pesado: escolha ruas largas, saia da vista das viaturas e espere as estrelas apagarem' : 'Pare do lado da barraca do Catraca'),
          alvo: () => (m.garage.driving === caminhao ? VOLTA : caminhao!.position),
          feito: () => m.garage.driving === caminhao && !c.nivel && b.perto(VOLTA, 20) && Math.abs(caminhao!.speed) < 1.5 },
      ],
      vigia: () => {
        if (des.v >= 1) return bateu ? 'Você bateu no caminhão e o motorista percebeu.' : 'O motorista desconfiou e chamou os outros.';
        if (perdido > 7) return 'Você perdeu o caminhão de vista.';
        if (naBriga || piaba) {
          if (caminhao && !m.garage.list.includes(caminhao)) return 'O caminhão sumiu.';
          if (caminhao?.quebrado) return 'O caminhão quebrou no caminho.';
          return naBriga && longe() > 130 ? 'Você abandonou a carga.' : '';
        }
        return k.vigia();
      },
      larga: () => {
        m.transito.densidade = 1;
        c.calmo = false;
        g?.fim();
        if (caminhao?.driven) (caminhao.speed = 0), caminhao.leave();
      },
    };
  },

  /** 7: seguir os três suspeitos a pé e resolver com o X9. */
  x9: (b) => {
    const { c } = b;
    const { m } = c;
    const { rotas } = m;
    const { data } = m.city;
    const QUEM = [
      { id: 'bira', nome: 'Bira', para: { x: 109, z: -411 }, fala: 'Me vê um litro de leite e um pacote de fralda. Bota no fiado, que o neném tá chorando.', limpo: 'É pai de neném, só isso. Não é o Bira.' },
      { id: 'tico', nome: 'Tico', para: { x: 203, z: -402 }, fala: 'Cheguei, pastor! Hoje eu canto a segunda voz no ensaio do coral.', limpo: 'Ele canta no coral e tem vergonha de contar. Não é o Tico.' },
      { id: 'marreco', nome: 'Marreco', para: { x: 146, z: -462 }, fala: 'Bota as pedras na mesa, que hoje o dominó é meu!', limpo: 'Ele foge do serviço para jogar dominó. Não é o Marreco.' },
    ].sort(() => Math.random() - 0.5);
    /** O caminho pela beira da rua (calçada de morro tem muro, degrau e poste), com um ponto a cada 5 m. */
    const calcada = (para: P2): P2[] => {
      const r = miudo(rotas.entre(rotas.perto(PONTO.x + 8, PONTO.z + 10), rotas.perto(para.x, para.z)));
      if (!r) return [para];
      const out: P2[] = [];
      for (let k = 2; k < r.pts.length; k += 2) {
        const [a, q] = [r.pts[k - 1], r.pts[k]];
        const l = Math.hypot(q.x - a.x, q.z - a.z);
        if (l < 0.1) continue;
        const [hx, hz] = [(q.x - a.x) / l, (q.z - a.z) / l];
        let f = 1;
        while (f < 9 && data.onCarriageway(q.x - hz * f, q.z + hx * f)) f += 0.4;
        f = Math.max(0.4, f - 0.8);
        out.push({ x: q.x - hz * f, z: q.z + hx * f });
      }
      return out;
    };
    const lugar = (f: P2): [number, number] => {
      const l = pontoLivre(c, f, 1.1, 3, true) ?? { x: f.x + 1.1, z: f.z + 0.4 };
      return [l.x, l.z];
    };
    const des = new Desconfia();
    let alvo: Membro | null = null;
    let contato: Membro | null = null;
    let n = -1;
    let chegou = false;
    let olha = 0;
    let vira = 9;
    let perdido = 0;
    let t = 0;
    let resolveu = false;
    /** Ele já começou a andar (espera quem joga chegar perto). */
    let saiu = false;
    let folga = 0;
    /** Ele enxerga quem joga? */
    const ve = (): boolean => {
      const q = alvo!.q;
      const eu = c.ctx.player.position;
      const d = q.longe(eu);
      const ang = Math.atan2(eu.x - q.x, eu.z - q.z) - q.a.yaw;
      if (d > 22 || Math.cos(ang) < 0.3) return false;
      const P = c.ctx.b.physics;
      const de = new THREE.Vector3(q.x, q.y + 1.6, q.z);
      const dir = new THREE.Vector3(eu.x, eu.y + 0.3, eu.z).sub(de);
      const l = dir.length();
      return !P.world.castRay(new P.R.Ray(de, dir.divideScalar(l)), l - 0.4, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, c.ctx.player.collider, undefined, (q2) => q2.isEnabled());
    };
    const segue = (i: number): Etapa[] => {
      const s = QUEM[i];
      const x9 = i === 2;
      let rota: P2[] = [];
      let k = 0;
      let empaca = 0;
      let onde = { x: 0, z: 0 };
      const anda = () => {
        const p = rota[k++];
        if (!p) return void (chegou = true);
        alvo!.vai(p, 2, 0.7, anda);
      };
      return [
        {
          texto: () => (!saiu ? `Volte para perto da barraca: agora é o ${s.nome}` : olha > 0 ? 'Ele está olhando! Se esconda' : perdido > 1 ? 'Você está perdendo ele de vista' : `Siga o ${s.nome} sem ser visto`),
          dica: () => (saiu ? 'Vá a pé, de 10 a 40 metros atrás. Quando ele virar, fique longe ou atrás de alguma coisa' : 'Ele só sai de lá quando você estiver a uns 30 metros'),
          alvo: () => (alvo ? { x: alvo.q.x, z: alvo.q.z, y: alvo.q.y } : null), semRua: true, barra: () => des.v, urgente: () => olha > 0 || perdido > 1,
          comeca: () => {
            n = i;
            m.transito.densidade = 0.4;
            [chegou, olha, vira, perdido, t, des.v] = [false, 0, 9, 0, 0, 0];
            rota = calcada(s.para);
            const a = rota[0];
            alvo = b.nasce(s.nome, 'rua', cara(s.id), a.x, a.z, 0, 80);
            const f = rota.at(-1)!;
            if (x9) contato = b.nasce('Homem de bigode', 'rua', visual('sargento', { shirt: '#8a93a0', stripe: '#3a4252', estampa: 'botoes', shorts: '#2b2f3a', calca: true, sandal: '#141414' }, { mustache: true }), ...lugar(f), -1.2);
            saiu = false;
          },
          cada: (dt) => {
            const q = alvo!;
            const d = b.longeDe(q.q);
            if (!saiu) {
              if (d > 32) return;
              saiu = true;
              folga = 10;
              c.ctx.hud.toast(`${['Primeiro', 'Agora', 'Só falta'][i]} o ${s.nome}. Ele está saindo: deixe ele ir na frente.`, 5);
              anda();
            }
            if (!chegou && (vira -= dt) <= 0) {
              // para e olha para trás
              vira = 11 + Math.random() * 5;
              olha = 2.6;
              const r = q.q.a.yaw + Math.PI;
              q.para(r);
            }
            // (enroscou num canto: segue para o próximo ponto)
            empaca = Math.hypot(q.q.x - onde.x, q.q.z - onde.z) > 1.2 || olha > 0 ? ((onde = { x: q.q.x, z: q.q.z }), 0) : empaca + dt;
            if (empaca > 3 && !chegou) (empaca = 0), anda();
            if (olha > 0 && (olha -= dt) <= 0 && !chegou) {
              k = Math.max(0, k - 1);
              anda();
            }
            // (no começo ele passa por quem está na barraca sem desconfiar)
            des.passo(dt, (folga -= dt) > 0 ? 0 : olha > 0 && olha < 2.1 && ve() ? (d < 13 ? 0.55 : 0.24) : d < 5.5 ? 0.35 : m.garage.driving && d < 25 ? 0.25 : 0);
            perdido = d > 62 ? perdido + dt : 0;
          },
          feito: () => chegou && b.longeDe(alvo!.q) < 40,
        },
        {
          texto: 'Chegue perto e escute', dica: 'Fique parado a uns 10 metros dele até a barra encher', alvo: () => ({ x: alvo!.q.x, z: alvo!.q.z }), semRua: true, barra: () => t / 6,
          comeca: () => {
            alvo!.para(x9 ? Math.atan2(contato!.q.x - alvo!.q.x, contato!.q.z - alvo!.q.z) : alvo!.q.a.yaw);
            t = 0;
          },
          cada: (dt) => {
            if (b.longeDe(alvo!.q) > 14) return;
            if (!t) c.ctx.hud.toast(`${s.nome}: "${x9 ? 'Quinta-feira sai outra entrega, sargento. Cadê o meu dinheiro?' : s.fala}"`, 6);
            t += dt;
          },
          feito: () => t >= 6 && (x9 || (c.ctx.hud.toast(s.limpo, 5), b.solta(alvo!, s.para), true)),
        },
      ];
    };
    const X = QUEM[2];
    const etapas: Etapa[] = [
      ...segue(0), ...segue(1), ...segue(2),
      {
        texto: `É o ${X.nome}! Vá falar com ele`, dica: 'O homem da camisa cinza fugiu quando viu você. Chegue perto do X9', alvo: () => alvo!.q,
        comeca: () => {
          contato?.corre();
          alvo!.para(alvo!.q.a.yaw);
        },
        cada: () => {
          if (b.cena || resolveu || b.longeDe(alvo!.q) > 2.6 || m.garage.driving) return;
          // a conversa é no meio da rua, com a câmera olhando ao longo dela (na beirada, o muro fica em cima)
          const r = miudo(rotas.entre(rotas.perto(PONTO.x + 8, PONTO.z + 10), rotas.perto(alvo!.q.x, alvo!.q.z)));
          const [p1, p2] = r && r.pts.length > 5 ? [r.pts.at(-4)!, r.pts.at(-2)!] : [alvo!.q, alvo!.q];
          alvo!.casa = { x: p2.x, z: p2.z, rumo: Math.atan2(p2.x - p1.x, p2.z - p1.z) + Math.PI / 2 };
          const some = contato && !contato.caiu && Math.hypot(contato.q.x - p2.x, contato.q.z - p2.z) < 9 ? contato : null;
          if (some) some.q.raiz.visible = false;
          const fim = () => {
            if (some) some.q.raiz.visible = true;
            if (!b.x9) b.x9 = 1;
            resolveu = true;
            c.ctx.hud.toast(b.x9 === 2 ? `${X.nome}: "Eu não vou esquecer disso. Tu pode contar comigo."` : `${X.nome} pegou as coisas e foi embora do morro.`, 5);
          };
          b.x9 = 0;
          b.fala(alvo!, X.id, 'O X9', [
            ['eu', `Então era tu, ${X.nome}.`, '=cruza'],
            [X.id, 'Calma, calma! Eles pegaram o meu irmão. Disseram que, se eu contasse as coisas, ele saía mais cedo.', '=cabisbaixo'],
            [X.id, 'Eu nunca quis o mal de ninguém daqui. O que tu vai fazer comigo?'],
            { escolha: [
              { diz: 'Vai embora do morro. Hoje.', detalhe: 'Expulsa: a turma respeita quem não alisa (mais 10 de respeito)', faz: (q) => { q.x9 = 1; q.respeito += 10; }, linhas: [['eu', 'Pega as tuas coisas e some. Se tu voltar, não é comigo que tu vai falar.', 'aponta'], [X.id, 'Tá certo... eu entendo.', '=cabisbaixo']] },
              { diz: 'Eu te perdoo. Mas acabou.', detalhe: 'Perdoa: ele fica devendo e vai lutar do seu lado na última missão', faz: (q) => { q.x9 = 2; }, linhas: [['eu', 'A partir de hoje tu não conta nada pra ninguém. E fica me devendo essa.'], [X.id, 'Eu juro pelo meu irmão! Quando tu precisar, eu tô lá.', '=parado']] },
            ] },
          ], fim, fim);
        },
        feito: () => resolveu,
      },
      { texto: 'Volte e conte para o Corisco', dica: 'Ele está no lugar de sempre, do lado da barraca', alvo: () => PONTO, comeca: () => b.solta(alvo!, { x: alvo!.q.x + 60, z: alvo!.q.z + 40 }), feito: () => b.perto(PONTO, 4.5) && !m.garage.driving },
    ];
    return {
      etapas,
      pontos: [{ etapa: 2, prepara: () => undefined }, { etapa: 4, prepara: () => undefined }],
      vigia: () => {
        if (n < 0 || resolveu) return '';
        if (alvo && (alvo.caiu || alvo.vida < 80)) return 'Você machucou alguém do morro. Isso era assunto de conversa.';
        if (des.v >= 1) return `O ${QUEM[n].nome} percebeu que estava sendo seguido.`;
        return perdido > 9 ? `Você perdeu o ${QUEM[n].nome} de vista.` : '';
      },
      larga: () => void (m.transito.densidade = 1),
    };
  },

  /** 8: parar a viatura, trocar de carro e trazer o chefe para casa. */
  resgate: (b) => {
    const { c } = b;
    const { m } = c;
    const { rotas } = m;
    const DELEGACIA = { x: 676, z: 190 };
    const k = noCarro(b, ['Piaba']);
    const diz = (fala: string, s = 4) => c.ctx.hud.toast(`Corisco: "${fala}"`, s);
    let g: Guiado | null = null;
    let pm: Vehicle | null = null;
    let outro: Vehicle | null = null;
    let corisco: Membro | null = null;
    let piaba: Membro | null = null;
    const guardas: Membro[] = [];
    let pancadas = 0;
    let espera = 0;
    let travado = 0;
    let perdido = 0;
    let parou = false;
    let trocou = false;
    const TOTAL = 4;
    // a troca é numa rua no meio do caminho de volta
    const troca = (() => {
      const r = miudo(rotas.entre(rotas.perto(DELEGACIA.x, DELEGACIA.z), rotas.perto(VOLTA.x, VOLTA.z)))!;
      let i = 1;
      while (i < r.pts.length - 2 && r.l[i] < r.comp * 0.55) i++;
      const [a, q] = [r.pts[i - 1], r.pts[i]];
      const l = Math.hypot(q.x - a.x, q.z - a.z) || 1;
      const [hx, hz] = [(q.x - a.x) / l, (q.z - a.z) / l];
      let f = 0;
      while (f < 7 && m.city.data.onCarriageway(q.x - hz * (f + 1.1), q.z + hx * (f + 1.1))) f += 0.2;
      return { x: q.x - hz * f, z: q.z + hx * f, rumo: Math.atan2(hx, hz), perto: { x: q.x - hx * 12, z: q.z - hz * 12 } };
    })();
    const turma = () => [piaba, corisco].filter((q): q is Membro => !!q);
    return {
      pontos: [{ etapa: 5, onde: troca.perto, prepara: () => {
        const l = pontoLivre(c, troca.perto, 0.5, 6, true) ?? troca.perto;
        corisco = b.nasce('Corisco', 'bonde', cara('corisco'), l.x, l.z, 0, 200);
        piaba = b.nasce('Piaba', 'bonde', cara('piaba'), l.x + 1, l.z + 0.6, 0, 150);
        parou = true;
      } }],
      etapas: [
        ...k.etapas,
        k.fora({
          texto: 'Alcance a viatura do Corisco', dica: 'Ela está indo para a delegacia do Centro. Siga a seta e pise fundo', alvo: () => pm?.position ?? null, alto: 3.4,
          comeca: () => {
            c.calmo = true;
            piaba = k.turma[0];
            m.transito.densidade = 0.4;
            const a = { x: VOLTA.x, z: VOLTA.z };
            const r0 = rotas.perto(a.x, a.z);
            pm = b.veiculo('viatura', '#e8e5dc', r0, 0, 'É uma viatura da polícia. Melhor não.');
            g = new Guiado(c, pm, DELEGACIA, 12, a);
            g.poe(150);
            corisco = b.nasce('Corisco', 'bonde', cara('corisco'), r0.x, r0.z, 0, 200);
            corisco.senta(pm, 1);
            for (const l of [-1, 0]) {
              const q = b.nasce('Policial', 'rua', farda(), r0.x, r0.z, 0, 100);
              q.senta(pm, l);
              guardas.push(q);
            }
            c.ctx.hud.toast('Piaba: "Levaram o Corisco! Vai, vai, vai!"', 4);
          },
          feito: () => !!pm && b.longeDe(pm.position) < 24,
        }),
        k.fora({
          texto: () => `Faça a viatura parar: ${pancadas} de ${TOTAL}`, dica: 'Bata nela com o carro, de lado ou por trás, ou feche a rua na frente dela', alvo: () => pm!.position, alto: 3.4, semRua: true,
          barra: () => Math.max(pancadas / TOTAL, travado / 4), urgente: () => g!.falta < 220,
          cada: (dt) => {
            espera -= dt;
            const v = k.v();
            if (espera <= 0 && encosta(v, pm!, 0.3)) {
              const rel = Math.hypot(Math.sin(v.heading) * v.speed - Math.sin(pm!.heading) * pm!.speed, Math.cos(v.heading) * v.speed - Math.cos(pm!.heading) * pm!.speed);
              if (rel > 1.2 || Math.abs(v.speed) > 5) {
                espera = 1.3;
                pancadas++;
                pm!.risco = Math.min(1, pm!.risco + 0.25);
                pm!.dano = Math.min(0.95, pm!.dano + 0.24);
                c.ctx.audio.oneShot('bump', pm!.position);
                if (pancadas < TOTAL) c.ctx.hud.toast(['Piaba: "Isso! Mais uma!"', 'Piaba: "Tá balançando!"', 'Piaba: "Tá quase!"'][pancadas - 1], 2.5);
              }
            }
            travado = Math.abs(pm!.speed) < 0.8 && b.longeDe(pm!.position) < 12 ? travado + dt : Math.max(0, travado - dt);
          },
          feito: () => pancadas >= TOTAL || travado > 4,
        }),
        {
          texto: () => (k.v().driven ? 'Pare do lado e espere o Corisco entrar' : 'Volte para o carro'), dica: 'Ele está saindo da viatura. Fique com o carro parado', alvo: () => (k.v().driven ? corisco!.q : k.v().position), semRua: true, urgente: () => true,
          comeca: () => {
            parou = true;
            c.calmo = false;
            pm!.dano = 1;
            g!.para = true;
            guardas.forEach((q, i) => {
              q.desce(i - 1);
              q.corre();
            });
            corisco!.desce(1);
            diz('Eu sabia que tu vinha! Abre a porta!');
            c.sobe(3, pm!.position);
          },
          cada: (dt) => {
            if (k.v().driven && corisco!.q.longe(k.v().position) < 45) b.embarca(turma(), k.v(), dt);
          },
          feito: () => k.v().driven && corisco!.noCarro,
        },
        {
          texto: () => (outro?.driven ? 'Espere os dois entrarem' : 'Troque de carro'), dica: 'A polícia já conhece o carro preto. Um carro cinza está esperando no lugar da seta: pare perto, desça e entre nele', alvo: () => (outro ? outro.position : troca), urgente: () => c.nivel > 0 && c.visto,
          comeca: () => {
            m.transito.densidade = 0.6;
            outro = b.veiculo('unico', '#8b9096', troca, troca.rumo);
            diz('Esse carro já era. Tem um cinza guardado mais pra frente, vamos trocar.', 5);
          },
          cada: (dt) => {
            if (m.garage.driving === outro) return void b.embarca(turma(), outro!, dt);
            // desceu perto do carro cinza: os dois descem também e vão para ele
            if (!m.garage.driving && b.longeDe(troca) < 40) for (const [i, q] of turma().entries()) {
              if (q.noCarro) q.desce(i);
              else if (q.como === 'posto' && q.q.longe(outro!.position) > 4.5) q.vai({ x: troca.x + (i ? 2.6 : -2.6), z: troca.z + 2 }, 4.4, 1.4);
            }
          },
          feito: () => outro!.driven && turma().every((q) => q.noCarro),
        },
        volta(b, VOLTA, () => {
          trocou = true;
          m.transito.densidade = 1;
          g?.fim();
          if (c.nivel > 1) c.nivel = 1;
          diz('Pronto. Eles estão procurando um carro preto. Agora dirige na manha.', 5);
        }),
      ],
      cada: (dt) => {
        g?.update(dt);
        perdido = !parou && pm && b.longeDe(pm.position) > 260 ? perdido + dt : 0;
      },
      vigia: () => {
        if (!parou) {
          if (g && g.falta < 26) return 'A viatura chegou na delegacia com o Corisco.';
          if (perdido > 14) return 'Você perdeu a viatura.';
          return k.vigia();
        }
        const v = trocou ? outro! : m.garage.driving;
        if (trocou && (!m.garage.list.includes(outro!) || outro!.quebrado)) return 'O carro da fuga não aguentou.';
        if (corisco && b.longeDe(corisco.q) > 90) return 'Você deixou o Corisco para trás.';
        return v?.quebrado && !trocou && b.longeDe(troca) > 60 ? 'O carro da turma quebrou.' : '';
      },
      larga: (ok) => {
        m.transito.densidade = 1;
        g?.fim();
        if (outro?.driven) (outro.speed = 0), outro.leave();
        turma().forEach((q, i) => {
          if (q.noCarro) q.desce(i);
          b.solta(q, ok ? PONTO : undefined);
        });
      },
    };
  },

  /** 9: três levas na praça, o chefe rival se rende e a praça muda de dono. */
  final: (b) => {
    const { c } = b;
    const { arsenal, m } = c;
    const cel = m.celular;
    const reuniao = { x: 1520, z: 262 };
    const DE = [[1566, 252], [1574, 262], [1558, 268], [1586, 246], [1600, 270], [1604, 240], [1580, 274], [1590, 262], [1598, 254]];
    const juntos = cel ? 3 : 4;
    const nossos: Membro[] = [];
    let deles: Membro[] = [];
    let mandados = 0;
    let caidos = 0;
    let vem = 0;
    let briga = false;
    let dentinho: Membro | null = null;
    let rendeu = false;
    let acabou = false;
    let corisco: Membro | null = null;
    let conversa = 0;
    const chama = () => {
      c.calmo = true;
      m.transito.densidade = 0.3;
      if (nossos.length) return;
      const l = ['Piaba', 'Sagui', 'Bonde', ...(b.x9 === 2 ? ['X9'] : [])].slice(0, cel ? 3 : 4);
      if (b.x9 === 2 && !l.includes('X9')) l[2] = 'X9';
      l.forEach((nome, i) => nossos.push(b.nasce(nome === 'X9' ? 'O perdoado' : nome, 'bonde', nome === 'Piaba' ? cara('piaba') : doBonde(i + 1), reuniao.x - 1.5 + (i % 2) * 1.8, reuniao.z - 3 + i * 1.8, Math.PI / 2, 170)));
    };
    const manda = (forte: boolean) => {
      const [x, z] = DE[(mandados + (forte ? 3 : 0)) % DE.length];
      const q = b.nasce(TRILHO, 'trilho', doTrilho(mandados), x, z, -Math.PI / 2, forte ? 74 : 60);
      q.aoCair = () => void caidos++;
      q.luta(mandados % 3 === 2 ? (forte ? 'sub' : 'mini') : 'pistola');
      deles.push(q);
      mandados++;
    };
    const leva = (nome: string, total: number, forte: boolean, comeco: string): Etapa => ({
      texto: () => `${nome}: ${caidos} de ${total}`, dica: 'Fique atrás das árvores e dos bancos, atire de pouco em pouco e recarregue escondido', barra: () => caidos / total,
      pontos: () => deles.filter((q) => !q.caiu).map((q) => q.q),
      comeca: () => {
        chama();
        briga = true;
        [deles, mandados, caidos] = [[], 0, 0];
        b.municia('sub', 90);
        nossos.forEach((q, i) => ((q.vida = Math.max(q.vida, 120)), !q.caiu && q.luta(i ? 'pistola' : 'mini')));
        for (let i = 0; i < juntos; i++) manda(forte);
        m.moradores?.assusta(PRACA.x, PRACA.z, 70);
        c.ctx.hud.toast(comeco, 4);
      },
      cada: (dt) => {
        if (mandados < total && mandados - caidos < juntos && (vem -= dt) <= 0) {
          vem = 1.6;
          manda(forte);
        }
      },
      feito: () => caidos >= total,
    });
    return {
      pontos: [{ etapa: 2, prepara: chama, onde: reuniao }, { etapa: 3, prepara: chama, onde: reuniao }],
      etapas: [
        {
          texto: () => (b.perto(reuniao, 14) && !m.garage.driving ? 'Saque a arma' : 'Encontre a turma perto da Praça do Conjunto'),
          dica: () => (cel ? 'Desça do veículo e escolha uma arma no botão ao lado do minimapa. Quando você sacar, começa' : 'Desça do veículo e use a tecla F. Quando você sacar, começa'), alvo: () => reuniao,
          comeca: () => b.municia('sub', 150),
          cada: () => b.longeDe(reuniao) < 110 && chama(),
          feito: () => nossos.length > 0 && b.perto(reuniao, 14) && !m.garage.driving && arsenal.sacada,
        },
        leva('Primeira leva', cel ? 4 : 5, false, 'Piaba: "É agora! Pra cima deles!"'),
        leva('Segunda leva', cel ? 5 : 6, true, `${TRILHO}: "O Bonde tá na praça! Chama todo mundo!"`),
        {
          texto: 'Faça o Dentinho se render', dica: 'Ele é o de camisa laranja e calça preta, embaixo da seta. Ande de lado: ele acerta quem fica parado', alto: 2.6, semRua: true,
          alvo: () => (dentinho ? { x: dentinho.q.x, z: dentinho.q.z, y: dentinho.q.y } : null), barra: () => (dentinho ? Math.max(0, (dentinho.vida - 40) / 360) : 1),
          pontos: () => deles.filter((q) => !q.caiu).map((q) => q.q),
          comeca: () => {
            chama();
            briga = true;
            [deles, mandados, caidos] = [[], 0, 0];
            b.municia('sub', 90);
            nossos.forEach((q, i) => ((q.vida = Math.max(q.vida, 120)), !q.caiu && q.luta(i ? 'pistola' : 'mini')));
            dentinho = b.nasce('Dentinho', 'trilho', cara('dentinho'), 1590, 256, -Math.PI / 2, 400);
            const d = dentinho;
            d.aoLevar = () => {
              if (d.vida > 40) return;
              d.vida = 40;
              rendeu = true;
            };
            d.luta('fuzil');
            for (let i = 0; i < juntos - 1; i++) manda(true);
            m.moradores?.assusta(PRACA.x, PRACA.z, 70);
            c.ctx.hud.toast('Dentinho: "Vocês vieram na MINHA praça? Então vai ser comigo!"', 5);
          },
          feito: () => rendeu,
        },
        {
          texto: 'Vá até o Dentinho', dica: 'Ele se rendeu. O Corisco está chegando', alto: 2.6, alvo: () => dentinho!.q, semRua: true,
          comeca: () => {
            briga = false;
            const d = dentinho!;
            d.para(d.q.a.yaw);
            d.pega(null);
            d.rende();
            for (const q of deles) if (!q.caiu) b.solta(q);
            for (const q of nossos) if (!q.caiu) q.para(q.q.a.yaw);
            arsenal.guardaNaCintura();
            c.ctx.hud.toast('Dentinho: "Chega! Chega... eu me rendo!"', 4);
          },
          cada: (dt) => {
            const d = dentinho!;
            if (b.cena || acabou || b.longeDe(d.q) > 4 || m.garage.driving || (conversa += dt) < 0.4) return;
            corisco ??= b.nasce('Corisco', 'bonde', cara('corisco'), d.q.x + 1.5, d.q.z + 1.2, 0, 300);
            d.casa = { x: d.q.x, z: d.q.z, rumo: Math.atan2(c.ctx.player.position.x - d.q.x, c.ctx.player.position.z - d.q.z) };
            corisco.q.raiz.visible = false;
            const fim = () => {
              acabou = true;
              b.solta(d);
              corisco!.q.raiz.visible = true;
            };
            b.fala(d, 'dentinho', 'A PRAÇA MUDA DE DONO', [
              ['dentinho', 'Tá bom! Acabou... vocês ganharam. A praça é de vocês.', '=rende'],
              ['eu', 'Pega a tua turma e vai embora da cidade. Ninguém mais precisa se machucar.', 'aponta'],
              ['dentinho', 'E vai ser assim? Tu me deixa ir?', '=cabisbaixo'],
              ['corisco', 'Ouviu o que foi dito. No Bonde, a palavra dele vale como a minha.', '=cruza'],
              ['corisco', `Há uns meses tu subiu o morro sem conhecer ninguém. Hoje tu é o meu braço direito no ${BONDE}.`],
              ['corisco', 'E avisa o povo do Conjunto: aqui ninguém mais paga pra morar. A praça é das crianças de novo.', 'aponta'],
            ] as Fala[], fim, fim, ['corisco']);
          },
          feito: () => acabou,
        },
      ],
      vigia: () => (briga && b.longeDe(PRACA) > 125 ? 'Você abandonou a turma no meio da briga.' : ''),
      larga: () => {
        m.transito.densidade = 1;
        c.calmo = false;
      },
    };
  },
};
