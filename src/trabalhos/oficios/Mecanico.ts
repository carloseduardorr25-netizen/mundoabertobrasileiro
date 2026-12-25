import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import type { Interactable } from '../../interaction/Interaction';
import type { NomeFeito } from '../../vehicles/oficina';
import type { PontoDoMotor } from '../../ui/Oficios';
import { sorteia } from '../../world/comercio/util';
import { LUGARES, type Lugar } from '../../world/oficinas/Oficinas';
import type { PortaDaRua } from '../../world/servicos/dados';
import { volumeNaMao } from '../entregas/objetos';
import type { Passo } from '../Licao';
import { acima, Clientes, pelaEspera, type Cliente } from './Clientes';
import * as desenho from './desenhos';
import type { Dia, EmpregoOficios, Tarefa } from './Oficios';
import type { Vaga } from './Visitante';

interface Defeito {
  id: string;
  /** De que nível em diante aparece, e o que o dono conta. */
  nivel: number;
  queixa: string;
  peca: string;
  preco: number;
  /** Se é na roda, não precisa olhar o motor. */
  roda?: boolean;
  jogo: 'aperta' | 'estica' | 'enche' | 'cruz';
  verbo: string;
}
const DEFEITOS: Defeito[] = [
  { id: 'vela', nivel: 1, queixa: 'Ele tá falhando, engasga que nem gente com tosse!', peca: 'Vela nova', preco: 1800, jogo: 'aperta', verbo: 'Trocar a vela' },
  { id: 'agua', nivel: 1, queixa: 'Tá esquentando demais! Subiu até vapor da frente.', peca: 'Água com aditivo', preco: 1200, jogo: 'enche', verbo: 'Completar a água' },
  { id: 'filtro', nivel: 1, queixa: 'Bebe que só, e não tem força nem pra subir a ladeira.', peca: 'Filtro de ar', preco: 1500, jogo: 'aperta', verbo: 'Trocar o filtro' },
  { id: 'correia', nivel: 2, queixa: 'Quando eu ligo faz um chiado: iiiiiii! O bairro todo escuta.', peca: 'Correia', preco: 2500, jogo: 'estica', verbo: 'Trocar a correia' },
  { id: 'oleo', nivel: 2, queixa: 'Acendeu a luzinha vermelha do óleo no painel.', peca: 'Óleo do motor', preco: 2200, jogo: 'enche', verbo: 'Pôr o óleo' },
  { id: 'pneu', nivel: 2, queixa: 'Passei num prego e o pneu da frente arriou!', peca: 'Pneu', preco: 3000, roda: true, jogo: 'cruz', verbo: 'Trocar o pneu' },
  { id: 'bateria', nivel: 3, queixa: 'De manhã ele nem dá sinal. Só faz téc, téc, téc.', peca: 'Bateria', preco: 6500, jogo: 'aperta', verbo: 'Trocar a bateria' },
  { id: 'freio', nivel: 3, queixa: 'Quando eu freio, a roda da frente grita!', peca: 'Pastilha de freio', preco: 3500, roda: true, jogo: 'cruz', verbo: 'Trocar a pastilha' },
];
const PONTOS: [id: string, nome: string, x: number, y: number, bom: string, ruim: string][] = [
  ['vela', 'Vela', 46.5, 54, 'limpa e bem apertada.', 'preta de carvão! Não solta faísca.'],
  ['agua', 'Radiador', 50, 80, 'cheio até a marca.', 'seco, e soltando vapor!'],
  ['filtro', 'Filtro de ar', 81, 17, 'limpinho.', 'entupido de poeira!'],
  ['correia', 'Correia', 86, 49, 'esticada e inteira.', 'toda rachada, quase partindo!'],
  ['oleo', 'Vareta do óleo', 26, 71, 'óleo no nível e clarinho.', 'saiu quase seca, com uma borra preta!'],
  ['bateria', 'Bateria', 18, 24, 'polos limpos, carga boa.', 'polos cheios de pó branco: não segura carga!'],
];

type Fase = 'vem' | 'espera' | 'olhar' | 'peca' | 'monta' | 'testa' | 'paga' | 'pagando';
interface Doente extends Cliente {
  fase: Fase;
  d: Defeito;
  nota: number;
  chutes: number;
  itens: Interactable[];
}

/** Ponto do mundo nas medidas de uma oficina: `u` sai da porta para a rua, `v` corre para o lado. */
export const naOficina = (p: { x: number; z: number; ang: number }, u: number, v: number): [number, number] => [p.x + Math.cos(p.ang) * u - Math.sin(p.ang) * v, p.z + Math.sin(p.ang) * u + Math.cos(p.ang) * v];

/** O carrinho de ferramentas com as peças, do lado do mecânico. */
function carrinho(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'carrinho das peças';
  const bota = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c }));
    m.position.set(x, y + h / 2, z);
    m.castShadow = true;
    g.add(m);
  };
  bota(0.92, 0.7, 0.48, 0, 0.1, 0, '#b3201e');
  for (const y of [0.2, 0.4, 0.6]) bota(0.8, 0.035, 0.03, 0, y, 0.25, '#e8e4da');
  bota(0.96, 0.05, 0.52, 0, 0.8, 0, '#33383b');
  bota(0.22, 0.17, 0.3, -0.3, 0.85, 0, '#1d1f22');
  bota(0.14, 0.24, 0.14, 0, 0.85, -0.06, '#f7d23c');
  bota(0.24, 0.1, 0.24, 0.28, 0.85, 0.02, '#d9752b');
  return g;
}

/** O turno na oficina: escutar a queixa, achar o defeito, buscar a peça, trocar e testar. */
export class DiaDeMecanico implements Dia {
  private fila: Clientes<Doente>;
  private props = carrinho();
  private corpo;
  private peca: string | null = null;
  private pegaPeca = new THREE.Vector3();
  private bafo = 0;

  static novo(e: EmpregoOficios): DiaDeMecanico | null {
    const s = e.turno!.l.s!;
    const l = LUGARES.find((q) => q.id === s.id);
    if (!l || !s.portas[0]) return null;
    const d = new DiaDeMecanico(e, l, s.portas[0]);
    if (d.fila.vagas) return d;
    d.larga();
    return null;
  }

  private constructor(
    private e: EmpregoOficios,
    l: Lugar,
    porta: PortaDaRua,
  ) {
    const { data } = e.m.city;
    const { u, ao } = l.vaga;
    const vagas = (ao ? [-3, 3] : [-1.6, 1.6, -4.4, 4.4]).flatMap((w): Vaga[] => {
      const [x, z] = naOficina(porta, u + (ao ? 1 : 2.05), w);
      return ao ? [{ x, z, rumo: -porta.ang }, { x, z, rumo: -porta.ang + Math.PI }] : [{ x, z, rumo: Math.atan2(-Math.cos(porta.ang), -Math.sin(porta.ang)) }];
    });
    // o carrinho fica encostado na parede, do outro lado de quem ensina
    const [cx, cz] = naOficina(porta, 0.55, -l.casa[1]);
    const rumo = Math.atan2(Math.cos(porta.ang), Math.sin(porta.ang));
    this.props.position.set(cx, data.pisoEm(cx, cz), cz);
    this.props.rotation.y = rumo;
    e.ctx.b.scene.add(this.props);
    this.corpo = e.ctx.b.physics.addStaticBox([0.6, 0.9, 0.6], [cx, this.props.position.y + 0.45, cz]);
    const [px, pz] = naOficina(porta, 1.4, -l.casa[1]);
    this.pegaPeca.set(px, data.pisoEm(px, pz), pz);
    e.poe({ name: 'Peças', pos: this.props.position.clone().setY(this.props.position.y + 0.9), radius: 1.6, actions: () => (this.peca ? [{ label: 'Devolver a peça', run: () => this.solta() }] : [{ label: 'Pegar uma peça', run: () => this.prateleira() }]) });
    const n = () => e.nivel;
    this.fila = new Clientes<Doente>(e, vagas, !ao, {
      quantos: () => (n() >= 3 ? 2 : 1),
      intervalo: () => (n() >= 3 ? 8 : 3),
      modelos: (): [NomeFeito, number][] => [['unico', 4], ['golaco', 4], ['opalino', 3], ['fusca', 3], ...(n() >= 4 ? ([['kombosa', 2]] as [NomeFeito, number][]) : [])],
      quase: (c) => c.fase === 'testa' || c.fase === 'paga' || c.fase === 'pagando',
      novo: (c) => ({ ...c, aguenta: [170, 160, 150, 135, 125][n() - 1], fase: 'vem', d: this.sorteiaDefeito(), nota: 5, chutes: 0, itens: [] }),
      chegou: (c) => {
        c.fase = 'espera';
        c.v.desce();
        this.abre(c);
      },
      desistiu: (c) => e.perdeu(`${c.nome}: "Demora demais! Vou levar noutra oficina."`),
      foi: (c) => c.itens.forEach((i) => e.tira(i)),
    });
  }

  private sorteiaDefeito(): Defeito {
    const l = DEFEITOS.filter((d) => d.nivel <= (this.e.aula ? 1 : this.e.nivel));
    return this.e.aula ? l[0] : sorteia(l);
  }

  private abre(c: Doente): void {
    const { e } = this;
    const m = c.v.motor();
    const roda = this.naRoda(c);
    const poe = (name: string, pos: () => THREE.Vector3, radius: number, a: () => [string, () => void] | null) => {
      const i = e.poe({ name, pos: acima(pos()), radius, actions: () => {
        const q = c.indo ? null : a();
        return q ? [{ label: q[0], run: q[1] }] : [];
      } });
      c.itens.push(i);
    };
    poe(c.nome, () => c.v.janela(), 1.5, () => (c.fase === 'espera' ? ['Escutar a queixa', () => this.escuta(c)] : c.fase === 'paga' ? ['Receber', () => this.recebe(c)] : ['Repetir a queixa', () => e.ctx.hud.toast(`${c.nome}: "${c.d.queixa}"`, 5)]));
    poe(c.d.roda ? 'Roda' : 'Motor', () => (c.d.roda ? roda : m.pe), 1.4, () => {
      if (c.fase === 'olhar') return ['Procurar o defeito', () => this.procura(c)];
      if (c.fase === 'peca' && this.peca) return [this.peca === c.d.id ? c.d.verbo : 'Encaixar a peça', () => this.troca(c)];
      if (c.fase === 'testa') return ['Testar o motor', () => this.testa(c)];
      return null;
    });
  }

  private naRoda(c: Doente): THREE.Vector3 {
    return c.v.aoLado(c.v.meia[1] * 0.6, c.v.meia[0] + 0.65);
  }

  private escuta(c: Doente): void {
    c.nota -= pelaEspera(c.paciencia);
    c.paciencia = Math.min(1, c.paciencia + 0.3);
    c.fase = c.d.roda ? 'peca' : 'olhar';
    this.e.ctx.hud.toast(`${c.nome}: "${c.d.queixa}"`, 6);
  }

  // ------------------------------------------------------------------ o defeito

  private procura(c: Doente): void {
    const { e } = this;
    const m = c.v.motor();
    if (m.tampa) c.v.abre(m.tampa, 1);
    e.ctx.audio.oneShot('door', c.v.group.position);
    const pontos: PontoDoMotor[] = PONTOS.map(([id, nome, x, y, bom, ruim]) => ({ id, nome, x, y, visto: id === c.d.id ? ruim : bom, ruim: id === c.d.id }));
    e.tela.motor({ titulo: 'Ache o defeito', queixa: `${c.nome}: "${c.d.queixa}"`, pinta: (g) => desenho.motor(g, c.d.id), pontos, dica: e.aula ? c.d.id : null, som: () => e.ctx.audio.oneShot('click', e.ctx.player.position) }, (id) => {
      if (id === null || c.indo) return;
      if (id !== c.d.id) {
        c.nota -= 0.9;
        c.chutes++;
        c.paciencia -= 0.08;
        e.ctx.audio.oneShot('erro', e.ctx.player.position);
        e.ctx.hud.toast('Não era isso: essa peça estava boa. Olhe de novo!', 4);
        return;
      }
      c.fase = 'peca';
      e.ctx.audio.oneShot('bip', e.ctx.player.position);
      e.ctx.hud.toast(`Achou! Pegue no carrinho: ${c.d.peca.toLowerCase()}.`, 4);
    });
  }

  private prateleira(): void {
    const { e } = this;
    const quer = this.fila.aqui.find((c) => c.fase === 'peca');
    const l = DEFEITOS.filter((d) => d.nivel <= Math.max(2, e.nivel));
    e.tela.cartoes('Peças novas', quer && e.mostra ? `Para ${quer.nome}: ${quer.d.peca.toLowerCase()}.` : 'Qual peça vai levar?', l.map((d) => ({ nome: d.peca, detalhe: brl(d.preco), pinta: desenho.PECAS[d.id], vale: e.mostra && quer?.d === d, certa: quer?.d === d })), (i) => {
      if (i === null) return;
      this.peca = l[i].id;
      const { fig, cor } = { vela: { fig: 'caixinha', cor: '#f7f4ea' }, agua: { fig: 'galao', cor: '#5fb8d8' }, filtro: { fig: 'disco', cor: '#d9752b' }, correia: { fig: 'anel', cor: '#1d1f22' }, oleo: { fig: 'galao', cor: '#c8261c' }, pneu: { fig: 'pneu', cor: '#1d1f22' }, bateria: { fig: 'bateria', cor: '#1d1f22' }, freio: { fig: 'caixinha', cor: '#c69a63' } }[this.peca] ?? { fig: 'caixinha', cor: '#f7f4ea' };
      e.leva(pecaNaMao(fig, cor));
    });
  }
  private solta(): void {
    this.peca = null;
    this.e.leva(null);
  }

  private troca(c: Doente): void {
    const { e } = this;
    if (this.peca !== c.d.id) {
      c.nota -= 0.5;
      e.ctx.audio.oneShot('erro', e.ctx.player.position);
      e.ctx.hud.toast(`Essa peça não serve: precisa de ${c.d.peca.toLowerCase()}.`, 4);
      return;
    }
    const { d } = c;
    const n = e.nivel;
    const som = (bom: boolean) => e.ctx.audio.oneShot(bom ? 'bump' : 'erro', e.ctx.player.position);
    const fim = (q: number | null) => {
      if (q === null || c.indo) return;
      this.solta();
      c.nota -= (1 - q) * 2;
      c.fase = 'testa';
      if (d.roda) this.fecha(c), (c.fase = 'paga'), e.ctx.hud.toast(q > 0.75 ? 'Roda firme! Pode cobrar.' : 'Ficou meio torta, mas anda.', 3);
    };
    if (d.jogo === 'enche') e.tela.enche({ titulo: d.verbo, dica: 'Pare com o nível entre as duas linhas verdes: nem pouco, nem demais.', cor: d.id === 'oleo' ? '#7a4a14' : '#5fb8d8', espuma: false, vel: 0.36 + n * 0.03, som: () => e.ctx.audio.oneShot('drink', e.ctx.player.position) }, fim);
    else if (d.jogo === 'cruz') e.tela.cruz({ titulo: d.verbo, dica: 'Aperte os parafusos em cruz: um, e depois o que fica do outro lado. Assim a roda assenta reta.', n: n >= 3 ? 5 : 4, mostra: e.mostra, som }, fim);
    else e.tela.toque({ titulo: d.verbo, dica: d.jogo === 'estica' ? 'Pare no verde: a correia não pode ficar frouxa nem apertada demais.' : 'Aperte no ponto certo, sem espanar a rosca.', botao: d.jogo === 'estica' ? 'Esticar' : 'Apertar', golpes: d.jogo === 'estica' ? 2 : 3, vel: 0.68 + n * 0.07, meia: 0.105 - n * 0.006, pinta: desenho.PECAS[d.id], som }, fim);
  }

  private testa(c: Doente): void {
    const { e } = this;
    e.ctx.audio.oneShot('ignite', c.v.group.position);
    e.faz(1.6, 'Escutando o motor', () => {
      if (c.indo) return;
      this.fecha(c);
      c.fase = 'paga';
      e.ctx.hud.toast(c.nota > 3.6 ? 'Redondinho! Pode cobrar.' : 'Pegou, mas ainda tá meio esquisito. Pode cobrar.', 3);
    });
  }
  private fecha(c: Doente): void {
    const m = c.v.motor();
    if (m.tampa) c.v.abre(m.tampa, 0);
    this.e.ctx.audio.oneShot('door', c.v.group.position);
  }

  private recebe(c: Doente): void {
    const { e } = this;
    c.fase = 'pagando';
    e.cobra(c.nome, c.d.preco + 500, (erros) => {
      e.conclui({ nome: c.nome, nota: c.nota - erros * 0.7, gorjeta: c.chutes ? 0 : sorteia([50, 100, 100, 200]) * (1 + e.nivel * 0.1) });
      this.fila.vaiEmbora(c);
    });
  }

  // ------------------------------------------------------------------ o dia

  get ocupado(): boolean {
    return this.fila.aqui.some((c) => c.chegou);
  }
  private get vez(): Doente | null {
    const l = this.fila.aqui.filter((c) => c.chegou);
    if (this.peca) return l.find((c) => c.fase === 'peca' && c.d.id === this.peca) ?? l[0] ?? null;
    return l.find((c) => c.fase !== 'espera') && !l.some((c) => c.fase === 'espera' && c.paciencia < 0.35) ? l.find((c) => c.fase !== 'espera')! : (l.sort((a, b) => a.paciencia - b.paciencia)[0] ?? null);
  }

  tarefa(): Tarefa {
    const c = this.vez;
    if (!c) return { texto: this.fila.aqui.length ? 'Vem um carro chegando: saia da frente' : 'Espere o próximo carro', icone: 'olhar', alvo: { pos: this.pegaPeca, alto: 2 } };
    const p = this.e.aula ? {} : { barra: Math.max(0, c.paciencia), urgente: c.paciencia < 0.3 };
    const onde = { pos: c.d.roda ? this.naRoda(c) : c.v.motor().pe, alto: 1.9 };
    const gente = { pos: c.v.janela(), alto: 2.2 };
    switch (c.fase) {
      case 'espera': return { texto: `Escute a queixa de ${c.nome}`, icone: 'falar', ...p, alvo: gente };
      case 'olhar': return { texto: 'Procure o defeito no motor', icone: 'motor', ...p, alvo: onde };
      case 'peca': return this.peca && this.peca !== c.d.id ? { texto: 'Peça errada: devolva no carrinho', icone: 'caixote', ...p, alvo: { pos: this.pegaPeca, alto: 2 } } : this.peca ? { texto: `${c.d.verbo} de ${c.nome}`, icone: 'chave', ...p, alvo: onde } : { texto: `Pegue no carrinho: ${this.e.nivel < 4 || c.d.roda ? c.d.peca.toLowerCase() : 'a peça certa'}`, icone: 'caixote', ...p, alvo: { pos: this.pegaPeca, alto: 2 } };
      case 'testa': return { texto: 'Teste o motor', icone: 'motor', ...p, alvo: onde };
      default: return { texto: `Receba ${brl(c.d.preco + 500)} de ${c.nome}`, icone: 'dinheiro', ...p, alvo: gente };
    }
  }

  passos(): Passo[] {
    const { e } = this;
    const c = () => this.fila.todos[0] ?? null;
    const em = (...l: Fase[]) => !!c() && l.includes(c()!.fase);
    return [
      { titulo: 'Lá vem um carro', texto: 'Fique encostado na parede e deixe ele parar. O dono desce para falar com você.', feito: () => !!c()?.chegou },
      { titulo: 'Escute a queixa', texto: `Vá até o dono do carro, embaixo da seta amarela, e ${e.tecla}. O que ele conta é a pista do defeito!`, feito: () => !!c() && !em('vem', 'espera') },
      { titulo: 'Ache o defeito', texto: () => (e.tela.aberta ? 'Toque nas bolinhas e leia como está cada peça. Achou a ruim? Toque no botão verde.' : `Vá até o motor e ${e.tecla} para abrir a tampa.`), feito: () => !!c() && !em('vem', 'espera', 'olhar') },
      { titulo: 'Pegue a peça nova', texto: () => `As peças ficam no carrinho vermelho, ao lado da porta. Pegue: ${c()?.d.peca.toLowerCase() ?? 'a peça'}.`, feito: () => this.peca === c()?.d.id || em('testa', 'paga', 'pagando') },
      { titulo: 'Troque a peça', texto: () => (e.tela.aberta ? 'O ponteiro vai e volta: aperte o botão quando ele passar pelo verde.' : `Volte para o motor e ${e.tecla}.`), feito: () => em('testa', 'paga', 'pagando') },
      { titulo: 'Teste o motor', texto: `Antes de cobrar, ligue o motor e escute: ${e.tecla} ali mesmo e fique parado um instante.`, feito: () => em('paga', 'pagando') },
      { titulo: 'Receba e dê o troco', texto: () => (e.troco.aberta ? 'O troco certo aparece em verde. Toque nas notas e moedas até "Na sua mão" ficar igual, e então em Dar o troco.' : 'Volte até o dono e receba pelo conserto.'), feito: () => !this.fila.aqui.length || !!e.turno?.feitas },
    ];
  }

  update(dt: number): void {
    this.fila.update(dt, (c) => (c.fase === 'espera' ? 1 : c.fase === 'pagando' ? 0.1 : this.e.tela.aberta ? 0.3 : 0.6));
    // vapor de quem está esquentando
    if ((this.bafo -= dt) > 0) return;
    this.bafo = 0.14;
    for (const c of this.fila.aqui) {
      if (c.d.id !== 'agua' || c.fase === 'testa' || c.fase === 'paga' || c.fase === 'pagando') continue;
      const p = c.v.motor().pe.lerp(c.v.group.position, 0.35);
      p.y = c.v.group.position.y + 0.95;
      this.e.fumaca.solta(p, new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.8, (Math.random() - 0.5) * 0.3), { de: 0.15, ate: 0.8, vida: 1.6, cor: '#eef2f3', alfa: 0.34 });
    }
  }

  larga(): void {
    this.solta();
    this.fila.larga();
    this.props.removeFromParent();
    for (const m of this.props.children as THREE.Mesh[]) m.geometry.dispose(), (m.material as THREE.Material).dispose();
    this.e.ctx.b.physics.world.removeCollider(this.corpo, false);
  }
}

/** A peça nos braços. */
function pecaNaMao(fig: string, cor: string): THREE.Object3D {
  if (fig === 'caixinha') return volumeNaMao('caixinha');
  const g = new THREE.Group();
  const bota = (geo: THREE.BufferGeometry, c: string, y = 0) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c }));
    m.position.y = y;
    m.castShadow = true;
    g.add(m);
  };
  if (fig === 'galao') bota(new THREE.BoxGeometry(0.24, 0.3, 0.12), cor), bota(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 10), '#1d1f22', 0.18);
  else if (fig === 'disco') bota(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 20), cor), bota(new THREE.CylinderGeometry(0.08, 0.08, 0.104, 14), '#23282c');
  else if (fig === 'anel') bota(new THREE.TorusGeometry(0.17, 0.02, 6, 24).scale(1, 0.6, 1).rotateX(Math.PI / 2), cor);
  else if (fig === 'pneu') bota(new THREE.TorusGeometry(0.2, 0.09, 10, 24), cor), bota(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 18).rotateX(Math.PI / 2), '#c5cacc');
  else bota(new THREE.BoxGeometry(0.32, 0.2, 0.18), cor), bota(new THREE.BoxGeometry(0.325, 0.09, 0.185), '#f2c12e');
  return g;
}
