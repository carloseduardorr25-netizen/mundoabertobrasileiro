import * as THREE from 'three';
import type { Crime } from '../../crime/Crime';
import { seat, type PropCtx } from '../../interaction/props';
import type { Action } from '../../interaction/Interaction';
import type { MapServico } from '../../ui/BigMap';
import type { CityData } from '../city/CityData';
import { freguesLook, Pessoa } from '../comercio/gente';
import { conversa, ocupado, passaTempo, sorteia } from '../comercio/util';
import { FARDA } from '../servicos/usos';
import { FERRO_VELHO, IGREJA, MURO_DA_AVENIDA, NAVE, PIER, SHOPPING } from './dados';
import { arcosDoEscadao, contaDegraus } from './escadao';
import { PATIO as DO_FERRO } from './ferroVelho';
import { nivelDoMar, piso } from './index';
import { BANCOS, BANCOS_DA_PONTA, emPier } from './pier';
import { FRENTE, PATIO as DO_SHOPPING } from './shopping';

/** Até que distância as placas dos marcos são desenhadas. */
const LONGE = 240;
/** Quantas vezes por dia o Biu paga a separação e o peixe ainda morde. */
const POR_DIA = 3;

const T = { shopping: 0, tapume: 1, avenida: 2, portao: 3, pier: 4, papel: 5, precos: 6, peixe: 7, escada: 8 } as const;
/** Pedaço de cada placa na folha pintada: x, y, largura e altura. */
const FOLHA: [number, number, number, number][] = [
  [0, 0, 1024, 170], [0, 174, 1024, 76], [0, 254, 1024, 66], [0, 324, 1024, 126],
  [0, 454, 800, 122], [0, 580, 330, 226], [336, 580, 330, 270], [672, 580, 340, 120], [672, 706, 340, 100],
];
const LADO = 1024;

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface MundoDosMarcos {
  data: CityData;
  scene: THREE.Scene;
  /** O que já foi feito hoje (vai no jogo salvo). */
  ficha: { bicos: Record<string, number> };
}

/** O que há para ler, fazer e com quem falar nos marcos: igreja, shopping, ferro-velho e píer. */
export class Marcos {
  /** Mais nomes para o botão SERVIÇOS do mapa grande. */
  readonly noMapa: MapServico[];
  private malhas: { m: THREE.Mesh; x: number; z: number }[] = [];
  private relogio = 0;
  private hora = -1;
  private batidas = 0;
  private espera = 0;
  private sino: THREE.Vector3;

  constructor(
    private ctx: PropCtx & { crime?: Crime },
    private m: MundoDosMarcos,
  ) {
    const mat = new THREE.MeshLambertMaterial({ map: folha(contaDegraus(m.data)) });
    this.sino = V3(IGREJA.x, piso(m.data, IGREJA) + 13, IGREJA.z);
    this.igreja(mat);
    this.shopping(mat);
    this.ferroVelho(mat);
    this.pier(mat);
    this.noMapa = [{ x: FERRO_VELHO.x0 - 1.5, z: FERRO_VELHO.z - 2.6, nome: 'Ferro-Velho do Biu', cor: '#7a5a2a', aberto: () => this.biuTa(), hora: () => (this.biuTa() ? 'Aberto agora' : 'Fechado. Abre às 7h, de segunda a sábado') }];
    this.confere();
  }

  // ------------------------------------------------------------ ajudantes

  private ponto(name: string, pos: THREE.Vector3, radius: number, actions: () => Action[]): void {
    this.ctx.ix.add({ name, pos, radius, actions: () => (ocupado() || this.ctx.player.carregando ? [] : actions()) });
  }

  private gente(nome: string, jeito: string, pos: THREE.Vector3, yaw: number, roupa: object, quando: () => boolean, falas: string[], mais: () => Action[] = () => []): void {
    const p = new Pessoa(this.ctx, { get open() { return quando(); } }, {
      look: () => {
        const l = freguesLook({ nome, jeito });
        l.outfit = { ...l.outfit, ...roupa };
        return l;
      },
      pos, yaw, jeito: 'atende',
    });
    const papo = conversa(this.ctx, nome, falas);
    this.ponto(nome, V3(pos.x + Math.sin(yaw) * 0.5, pos.y + 1.3, pos.z + Math.cos(yaw) * 0.5), 2, () => (p.aqui ? [...mais(), { label: 'Conversar', run: papo }] : []));
  }

  /** Placas pintadas, todas na mesma folha: [qual, meio, para onde olha (rad), largura, altura]. */
  private placas(nome: string, mat: THREE.Material, lista: [number, THREE.Vector3, number, number, number][]): void {
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    for (const [q, c, ang, w, h] of lista) {
      const [nx, nz] = [Math.cos(ang), Math.sin(ang)];
      const [x, y, l, a] = FOLHA[q];
      const canto = (s: number, t: number) => {
        pos.push(c.x + nz * w * (s - 0.5), c.y + h * (t - 0.5), c.z - nx * w * (s - 0.5));
        nor.push(nx, 0, nz);
        uv.push((x + 1 + (l - 2) * s) / LADO, 1 - (y + 1 + (a - 2) * (1 - t)) / LADO);
      };
      for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) canto(s, t);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.name = nome;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    this.m.scene.add(m);
    const c = g.boundingSphere!.center;
    this.malhas.push({ m, x: c.x, z: c.z });
  }

  /** Quantas vezes já foi feito hoje. */
  private vezes(chave: string): number {
    const n = this.m.ficha.bicos[chave] ?? 0;
    return Math.floor(n / 10) === this.ctx.clock.day ? n % 10 : 0;
  }
  private conta(chave: string): void {
    this.m.ficha.bicos[chave] = this.ctx.clock.day * 10 + this.vezes(chave) + 1;
  }

  // ------------------------------------------------------------ cada marco

  private igreja(mat: THREE.Material): void {
    const { ctx, m } = this;
    const { x, z, ang } = IGREJA;
    const Y = piso(m.data, IGREJA);
    const em = (u: number, v: number, y: number) => V3(x + Math.cos(ang) * u - Math.sin(ang) * v, Y + y, z + Math.sin(ang) * u + Math.cos(ang) * v);
    this.placas('placas da escadaria', mat, arcosDoEscadao(m.data).flatMap((a) => [0, Math.PI].map((g) => [T.escada, V3(a.x + Math.cos(a.ang + g) * 0.06, a.y, a.z + Math.sin(a.ang + g) * 0.06), a.ang + g, a.larg + 0.2, 0.7] as [number, THREE.Vector3, number, number, number])));
    // os bancos de alvenaria do adro, de costas para o guarda-corpo
    for (const s of [-1, 1]) for (const u of [-2, -0.4]) seat(ctx, 'Banco da igreja', em(u, s * 5.95, 0.45), Math.atan2(Math.sin(ang) * s, -Math.cos(ang) * s), () => []);
    this.ponto('Corda do sino', em(NAVE.frente + 0.5, 2.35, 1.3), 1.5, () => [{
      label: 'Puxar a corda do sino',
      run: () => {
        if (this.batidas) return;
        this.batidas = 3;
        ctx.needs?.add('diversao', 4);
        ctx.hud.toast(sorteia(['O morro inteiro escutou!', 'Uma senhora na janela: "Já é hora da missa, meu filho?"', 'Os pombos saíram voando da torre.']), 5);
      },
    }]);
    this.ponto('Cruzeiro', em(6.4, -3.6, 1.3), 1.9, () => [{ label: 'Fazer uma oração', run: () => void passaTempo(ctx, 'Em silêncio...', 10, 5, () => { ctx.needs?.add('calor', -8); return sorteia(['Um vento bom passou. Ficou mais leve.', 'Alguém deixou uma vela acesa.', 'Dá para ouvir a cidade inteira daqui.']); }) }]);
    this.ponto('Vista do morro', em(5.2, 4.7, 1.2), 1.7, () => [{
      label: 'Olhar a vista',
      run: () => void passaTempo(ctx, 'Olhando os telhados lá embaixo...', 15, 14, () => sorteia(['Dá para ver a grua do shopping daqui.', 'Os telhados vão sumindo até o mar.', 'Uma pipa passou voando na altura do sino.'])),
    }]);
  }

  private shopping(mat: THREE.Material): void {
    const { x, z, ang } = SHOPPING;
    const Y = piso(this.m.data, SHOPPING);
    const em = (u: number, v: number, y: number) => V3(x + Math.cos(ang) * u - Math.sin(ang) * v, y, z + Math.sin(ang) * u + Math.cos(ang) * v);
    const chao = (p: THREE.Vector3) => p.setY(this.m.data.heightAt(p.x, p.z) + 0.05);
    const tapume = em(FRENTE + 5.29, 25.8, 0);
    this.placas('placas do shopping', mat, [
      [T.shopping, em(FRENTE + 0.3, -25, Y + 8.05), ang, 21.6, 3.6],
      [T.tapume, tapume.setY(this.m.data.heightAt(tapume.x, tapume.z) + 1.32), ang, 22.5, 1.67],
      [T.papel, em(FRENTE + 3.03, 0, Y + 1.85), ang, 1.6, 1.1],
    ]);
    this.gente('Seu Nivaldo', 'senhor', chao(em(DO_SHOPPING.u1 - 3, 15.7, 0)), Math.atan2(Math.cos(ang), Math.sin(ang)) + 0.5, { ...FARDA('#8fa8c4', '#1f2f55'), cap: '#1f2f55' }, () => true, [
      'Tão dizendo que inaugura em dezembro. De que ano, ninguém fala.',
      'Vai ter escada rolante! Minha neta nunca andou numa.',
      'O cinema vai ter três salas, com ar-condicionado e tudo.',
      'Todo dia alguém me pergunta se já pode entrar. Pode não, macho.',
      'De noite só eu e a grua. Ela range que parece assombração.',
      'O dono disse que o povo da Vila vai ter emprego garantido. Tomara.',
    ]);
  }

  private biuTa(): boolean {
    const { hour, weekday } = this.ctx.clock;
    return weekday !== 0 && hour >= 7 && hour < 18;
  }

  private ferroVelho(mat: THREE.Material): void {
    const { ctx, m } = this;
    const C = FERRO_VELHO;
    const y = m.data.heightAt(C.x, C.z);
    const Y = piso(m.data, C);
    const meio = (C.portao[0] + C.portao[1]) / 2;
    this.placas('placas do ferro-velho', mat, [
      [T.portao, V3(C.x0 - 0.12, y + 4.25, meio), Math.PI, 7.7, 0.95],
      [T.portao, V3(C.x0 + 0.12, y + 4.25, meio), 0, 7.7, 0.95],
      [T.avenida, V3(-252, m.data.heightAt(-252, MURO_DA_AVENIDA.z(-252) + 0.5) + 1.3, MURO_DA_AVENIDA.z(-252) + 0.14), MURO_DA_AVENIDA.ang, 25, 1.6],
      [T.precos, V3(C.escritorio.x - 3.0, Y + 1.7, C.escritorio.z + C.escritorio.d / 2 + 0.05), Math.PI / 2, 1.35, 1.1],
    ]);
    const [du, dv] = DO_FERRO.dono;
    this.gente('Seu Biu', 'senhor', V3(C.x + du, Y, C.z + dv), 0, { shirt: '#5f6f7f', estampa: 'regata', shorts: '#3a3a3a', cap: '#8a2f22' }, () => this.biuTa(), [
      'Aqui nada se perde, macho. Tudo vira outra coisa.',
      'Aquele Fusquete ali? Era do delegado. Pergunta não.',
      'Cobre tá valendo mais que carne. Pode acreditar.',
      'Esse guindaste é mais velho que eu e nunca faltou um dia.',
      'Quem compra peça nova é rico. Pobre compra de mim.',
      'Se achar um rádio que preste no monte, é meu!',
      'Cuidado com os ferros, menino. E com o cachorro... quando ele acordar.',
    ], () => ctx.crime?.doBiu() ?? []);
    const [mu, mv] = DO_FERRO.monte;
    this.ponto('Monte de sucata', V3(C.x + mu - 5.2, y + 1, C.z + mv - 1.8), 2.4, () => {
      if (!this.biuTa()) return [];
      if (this.vezes('sucata') >= POR_DIA) return [{ label: 'Por hoje já separou tudo', run: () => ctx.hud.toast('Seu Biu: "Por hoje tá bom demais. Amanhã chega caminhão novo!"') }];
      return [{
        label: 'Separar sucata (1 hora)',
        run: () => void passaTempo(ctx, 'Separando ferro, cobre e alumínio...', 60, -3, () => {
          const [kg, cobre] = [14 + Math.floor(Math.random() * 16), Math.random() < 0.3];
          const ganho = Math.round((kg * 22 + (cobre ? 250 : 0)) / 10) * 10;
          this.conta('sucata');
          ctx.wallet.earn(ganho);
          ctx.needs?.add('energia', -8);
          ctx.needs?.add('higiene', -12);
          return `${kg} kg na balança${cobre ? ' e um rolo de cobre' : ''}: o Seu Biu pagou R$ ${(ganho / 100).toFixed(2).replace('.', ',')}.`;
        }),
      }];
    });
    const [bu, bv] = DO_FERRO.balanca;
    this.ponto('Balança', V3(C.x + bu + 3.75, y + 1.4, C.z + bv - 1.7), 1.7, () => [{ label: 'Olhar o ponteiro', run: () => ctx.hud.toast(sorteia(['O ponteiro treme e para nos 60 e poucos quilos. Será?', 'A balança marca meia tonelada sem ninguém em cima.', 'Tem um bilhete colado: "não mexa, tá regulada (mais ou menos)".']), 5) }]);
  }

  private pier(mat: THREE.Material): void {
    const { ctx, m } = this;
    const Y = nivelDoMar(m.data) + PIER.alto;
    const ang = Math.atan2(PIER.dz, PIER.dx);
    const em = (u: number, v: number, y: number) => { const p = emPier(u, v); return V3(p.x, Y + y, p.z); };
    this.placas('placas do píer', mat, [
      [T.pier, em(0.05, 0, 3.01), ang + Math.PI, 3.7, 0.565],
      [T.pier, em(0.35, 0, 3.01), ang, 3.7, 0.565],
      [T.peixe, em(66.9, 0, 2.3), ang + Math.PI, 1.9, 0.67],
    ]);
    const olha = (a: number) => Math.atan2(Math.cos(a), Math.sin(a));
    for (const [u, s] of BANCOS) for (const l of [-0.42, 0.42]) seat(ctx, 'Banco do píer', em(u + l, s * (PIER.larg / 2 - 0.5), 0.47), olha(ang - s * (Math.PI / 2)), () => []);
    for (const [u, v] of BANCOS_DA_PONTA) for (const l of [-0.42, 0.42]) seat(ctx, 'Banco do píer', em(u, v + l, 0.47), olha(ang), () => []);
    const cedo = () => ctx.clock.hour >= 5 && ctx.clock.hour < 20;
    this.gente('Seu Tião', 'senhor', em(75.6, 0.9, 0), olha(ang + Math.PI) + 0.4, { shirt: '#d8cfae', estampa: 'botoes', shorts: '#4a5a6a', cap: '#c9a85a' }, cedo, [
      'Peixe gosta de silêncio. Já mulher gosta de peixe.',
      'De manhãzinha é que o robalo encosta.',
      'Eu ajudei a bater essas estacas em oitenta e dois.',
      'Quando a maré tá seca dá pra ver o casco de um barco velho ali.',
      'Se pegar alguma coisa eu compro. Vendo assado na barraca.',
      'Sentiu o cheiro? Isso é maresia. Enferruja até pensamento.',
    ]);
    this.ponto('Vara de pesca', em(PIER.comp - 0.6, -1.6, 1.05), 1.8, () => {
      if (this.vezes('pesca') >= POR_DIA) return [{ label: 'O peixe parou de morder', run: () => ctx.hud.toast('A linha não dá nem um puxão. Amanhã tem mais.') }];
      return [{
        label: 'Pescar (40 minutos)',
        run: () => void passaTempo(ctx, 'Esperando o peixe morder...', 40, 14, () => {
          this.conta('pesca');
          ctx.needs?.add('calor', cedo() ? 4 : -4);
          const s = Math.random();
          if (s < 0.4) return sorteia(['Nada. Só levou a isca.', 'Puxou forte... era um pneu.', 'O peixe olhou, pensou e foi embora.']);
          const [peixe, vale] = s < 0.75 ? ['uma tainha', 250] : s < 0.95 ? ['um robalo bonito', 480] : ['uma cioba enorme', 900];
          if (!cedo()) return `Pegou ${peixe}! Sem ninguém para comprar, devolveu para o mar.`;
          ctx.wallet.earn(vale);
          return `Pegou ${peixe}! O Seu Tião comprou por R$ ${(vale / 100).toFixed(2).replace('.', ',')}.`;
        }),
      }];
    });
    this.ponto('Ponta do píer', em(PIER.comp - 0.5, 2.0, 1.05), 1.6, () => [{
      label: 'Olhar o mar',
      run: () => void passaTempo(ctx, 'Olhando o mar...', 20, 16, () => sorteia(['Uma jangada passou lá longe, só a vela aparecendo.', 'As ondas batem nas estacas, uma atrás da outra.', 'Dá vontade de nunca mais voltar.', 'Um cardume passou bem embaixo do tablado.'])),
    }]);
  }

  // ------------------------------------------------------------ cada quadro

  private confere(): void {
    const { x, z } = this.ctx.player.position;
    for (const l of this.malhas) l.m.visible = Math.hypot(l.x - x, l.z - z) < LONGE;
  }

  update(dt: number): void {
    // o sino: ave-maria às 6, ao meio-dia e às 18 horas
    const h = Math.floor(this.ctx.clock.hour);
    if (h !== this.hora) {
      if (this.hora >= 0 && (h === 6 || h === 12 || h === 18)) this.batidas = 6;
      this.hora = h;
    }
    this.espera -= dt;
    if (this.batidas && this.espera <= 0) {
      this.batidas--;
      this.espera = 1.7;
      this.ctx.audio.oneShot('sino', this.sino);
    }
    this.relogio -= dt;
    if (this.relogio > 0) return;
    this.relogio = 0.5;
    this.confere();
  }
}

/** A folha com todas as placas, pintada à mão no estilo de cada lugar. */
function folha(degraus: number): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  const g = c.getContext('2d')!;
  const FORTE = '"Arial Black", "Roboto Black", Arial, sans-serif';
  const SOLTA = 'italic 900';
  const texto = (t: string, x: number, y: number, tam: number, cor: string, max: number, fonte = `900 ${tam}px ${FORTE}`, borda = '') => {
    g.font = fonte;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (borda) {
      g.lineJoin = 'round';
      g.strokeStyle = borda;
      g.lineWidth = tam * 0.16;
      g.strokeText(t, x, y, max);
    }
    g.fillStyle = cor;
    g.fillText(t, x, y, max);
  };
  const fundo = (q: number, cor: string) => {
    const [x, y, w, h] = FOLHA[q];
    g.fillStyle = cor;
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    return [x, y, w, h];
  };
  /** Tinta gasta: riscos e falhas claras por cima. */
  const gasta = (q: number, cor: string, n: number) => {
    const [x, y, w, h] = FOLHA[q];
    let s = q * 97 + 13;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.fillStyle = cor;
    for (let i = 0; i < n; i++) g.fillRect(x + r() * (w - 14), y + r() * (h - 4), 1 + r() * 9, 1 + r() * 2.4);
  };
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, LADO, LADO);

  // o painel da ala pronta
  let [x, y, w, h] = fundo(T.shopping, '#f6c400');
  g.fillStyle = '#c3281f';
  g.beginPath();
  g.moveTo(x, y); g.lineTo(x + 560, y); g.lineTo(x + 500, y + h); g.lineTo(x, y + h);
  g.fill();
  texto('EM BREVE', x + 262, y + h / 2 + 4, 104, '#ffffff', 470, `${SOLTA} 104px ${FORTE}`, '#7a120c');
  texto('80 LOJAS · CINEMA', x + 786, y + 50, 46, '#7a120c', 440);
  texto('PRAÇA DE ALIMENTAÇÃO', x + 772, y + 98, 38, '#2a2a2a', 460);
  texto('venha trabalhar com a gente!', x + 764, y + 142, 27, '#2a2a2a', 440, `italic 700 27px Arial`);

  // o tapume pintado pelas crianças da escola
  [x, y, w, h] = fundo(T.tapume, '#d2574a');
  const flor = (fx: number, fy: number, cor: string) => {
    g.fillStyle = cor;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(fx + Math.cos(i * 1.256) * 8, fy + Math.sin(i * 1.256) * 8, 6, 0, 7); g.fill(); }
    g.fillStyle = '#ffe98a';
    g.beginPath(); g.arc(fx, fy, 5, 0, 7); g.fill();
  };
  g.fillStyle = '#f7d23a';
  g.beginPath(); g.arc(x + 60, y + 36, 24, 0, 7); g.fill();
  for (let i = 0; i < 6; i++) {
    const [px, q] = [x + 130 + i * 44, 30 + ((i * 17) % 22)];
    g.fillStyle = ['#3f86c4', '#e9b130', '#4aa564', '#f2efe4', '#8a5aa8', '#e8862e'][i];
    g.fillRect(px, y + h - q, 36, q);
    g.fillStyle = '#7a2f22';
    g.beginPath(); g.moveTo(px - 4, y + h - q); g.lineTo(px + 18, y + h - q - 16); g.lineTo(px + 40, y + h - q); g.fill();
  }
  texto('AQUI NASCE O SHOPPING DO POVO', x + 660, y + 30, 32, '#ffffff', 540);
  texto('desculpe o transtorno, estamos em obra', x + 660, y + 59, 20, '#ffe9b0', 480, 'italic 700 20px Arial');
  flor(x + 960, y + 36, '#f28ab0');
  flor(x + 996, y + 52, '#8ad0f0');
  gasta(T.tapume, 'rgba(120,50,40,0.45)', 130);

  // o muro da avenida, pintado à mão
  [x, y, w, h] = fundo(T.avenida, '#f0ead8');
  g.fillStyle = '#1f4f96';
  g.fillRect(x, y, 470, h);
  texto('FERRO-VELHO DO BIU', x + 235, y + h / 2 + 2, 38, '#ffd83a', 440);
  texto('COMPRA-SE SUCATA, COBRE, ALUMÍNIO E BATERIA', x + 746, y + 22, 24, '#b3261c', 530);
  texto('entrada pela Rua da Oficina →', x + 746, y + 49, 20, '#1f4f96', 480, 'italic 700 20px Arial');
  gasta(T.avenida, 'rgba(190,180,160,0.6)', 260);

  // a chapa do portão
  [x, y, w, h] = fundo(T.portao, '#d8a51c');
  g.strokeStyle = '#2a2119';
  g.lineWidth = 7;
  g.strokeRect(x + 9, y + 9, w - 18, h - 18);
  texto('FERRO-VELHO DO BIU', x + w / 2, y + 52, 66, '#2a2119', 900);
  texto('PEÇAS USADAS · COMPRO E VENDO · DESDE 1979', x + w / 2, y + 100, 25, '#8a1f16', 860);
  gasta(T.portao, 'rgba(120,62,26,0.75)', 210);

  // a tábua do píer
  [x, y, w, h] = fundo(T.pier, '#2f77ad');
  g.strokeStyle = '#f4efe0';
  g.lineWidth = 6;
  g.strokeRect(x + 9, y + 9, w - 18, h - 18);
  texto('PÍER DA PRAIA DO SOL', x + w / 2, y + h / 2 + 4, 58, '#ffffff', 730);

  // o papel no vidro
  [x, y, w, h] = fundo(T.papel, '#fbf8ee');
  g.fillStyle = '#c3281f';
  g.fillRect(x, y, w, 74);
  texto('EM BREVE', x + w / 2, y + 40, 46, '#ffffff', 300);
  texto('Grande inauguração', x + w / 2, y + 108, 28, '#2a2a2a', 300, '700 28px Arial');
  texto('do Shopping Bairro Real', x + w / 2, y + 142, 24, '#2a2a2a', 300, '700 24px Arial');
  texto('Currículos: na guarita', x + w / 2, y + 190, 24, '#1f4f96', 300, 'italic 700 24px Arial');

  // a lousa de preços do ferro-velho
  [x, y, w, h] = fundo(T.precos, '#24312a');
  g.strokeStyle = '#8a6a42';
  g.lineWidth = 10;
  g.strokeRect(x + 5, y + 5, w - 10, h - 10);
  texto('PREÇO DO QUILO', x + w / 2, y + 40, 28, '#ffe98a', 290);
  [['Ferro', '0,22'], ['Lata', '2,40'], ['Alumínio', '2,90'], ['Cobre', '6,50'], ['Bateria', '0,80']].forEach(([a, b], i) => {
    g.font = '700 27px Arial';
    g.fillStyle = '#f2f2ea';
    g.textAlign = 'left';
    g.fillText(a, x + 30, y + 86 + i * 36);
    g.textAlign = 'right';
    g.fillText(b, x + w - 30, y + 86 + i * 36);
  });

  // a plaquinha do quiosque
  [x, y, w, h] = fundo(T.peixe, '#f3ead2');
  g.strokeStyle = '#2f77ad';
  g.lineWidth = 6;
  g.strokeRect(x + 6, y + 6, w - 12, h - 12);
  texto('PEIXE FRESCO', x + w / 2, y + 48, 38, '#b3261c', 300);
  texto('fale com o Seu Tião', x + w / 2, y + 88, 25, '#1f4f96', 290, 'italic 700 25px Arial');

  // o arco da escadaria
  [x, y, w, h] = fundo(T.escada, '#2f64a8');
  g.strokeStyle = '#ffffff';
  g.lineWidth = 4;
  g.strokeRect(x + 6, y + 6, w - 12, h - 12);
  texto('IGREJA DO CRUZEIRO ↑', x + w / 2, y + 38, 28, '#ffffff', 310);
  texto(`${degraus} degraus e muita fé`, x + w / 2, y + 72, 24, '#ffe98a', 300, 'italic 700 24px Arial');

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
