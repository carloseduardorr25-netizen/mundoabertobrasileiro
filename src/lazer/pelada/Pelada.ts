import * as THREE from 'three';
import { AMIGOS } from '../../amizade/amigos';
import { dados, inteiro, type Dados } from '../../core/Salvo';
import { vibra } from '../../core/Vibra';
import { brl } from '../../economy/Wallet';
import { lookDe } from '../../escola/elenco';
import { quemE } from '../../escola/historia/Cena';
import type { Atleta } from '../../escola/esportes/Atleta';
import { BOTOES } from '../../escola/esportes/comoJoga';
import type { Figura } from '../../escola/Turma';
import { CharacterModel, type Look, type Outfit } from '../../player/CharacterModel';
import type { PoseAnchor } from '../../player/Player';
import { trofeu } from '../../trofeus/Trofeus';
import type { MapServico } from '../../ui/BigMap';
import type { PaginaDoCaderno } from '../../ui/Caderno';
import { TelaDoEsporte } from '../../ui/Esporte';
import type { CityData } from '../../world/city/CityData';
import { alivia, freguesLook, Pessoa } from '../../world/comercio/gente';
import { conversa, ocupado, sorteia } from '../../world/comercio/util';
import type { Campo } from '../../world/moradores/Racha';
import { Montagem } from '../../world/servicos/Montagem';
import type { CtxServico, Planta } from '../../world/servicos/Planta';
import { Cenario, danca, letreiro } from '../pecas';
import { Cinco } from './Cinco';

const PI = Math.PI;
const texto = (v: unknown, padrao: string): string => (typeof v === 'string' ? v.slice(0, 60) : padrao);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export type IdTime = 'beco' | 'poeira' | 'calcada' | 'chinela';
interface Time {
  nome: string;
  curto: string;
  grito: string;
  camisa: string;
  faixa: string;
  calcao: string;
  gente: [string, 'rapaz' | 'moça' | 'senhor'][];
}
export const TIMES: Record<IdTime, Time> = {
  beco: { nome: 'Unidos do Beco', curto: 'Beco', grito: 'Entra no beco, só sai com gol.', camisa: '#1f8f5a', faixa: '#ffffff', calcao: '#f2f2ee', gente: [['Foguinho', 'rapaz'], ['Marlene', 'moça'], ['Pezão', 'rapaz'], ['Gato Preto', 'rapaz'], ['Nenê', 'rapaz']] },
  poeira: { nome: 'Poeira Futebol Clube', curto: 'Poeira', grito: 'Onde a bola rola, a poeira sobe.', camisa: '#f2c12e', faixa: '#1d3f8a', calcao: '#1d3f8a', gente: [['Canelinha', 'rapaz'], ['Rosa Furacão', 'moça'], ['Maguila', 'rapaz'], ['Paredão', 'rapaz'], ['Seu Dedé', 'senhor']] },
  calcada: { nome: 'Real Calçada', curto: 'Calçada', grito: 'Joga bonito até no cimento.', camisa: '#2c63b8', faixa: '#ffffff', calcao: '#ffffff', gente: [['Bigodinho', 'rapaz'], ['Keila', 'moça'], ['Tijolo', 'rapaz'], ['Mão de Alface', 'rapaz'], ['Dinho', 'rapaz']] },
  chinela: { nome: 'Chinelada Esporte', curto: 'Chinelada', grito: 'Trave de chinelo, coração de campeão.', camisa: '#d8352a', faixa: '#1d1d1d', calcao: '#1d1d1d', gente: [['Havaí', 'rapaz'], ['Jô Canhota', 'moça'], ['Birosca', 'rapaz'], ['Aranha', 'rapaz'], ['Zito', 'rapaz']] },
};
const IDS = Object.keys(TIMES) as IdTime[];
const ROUPA = (t: Time, n: number, goleiro: boolean): Outfit => ({ name: 'pelada', shirt: goleiro ? '#8a8f94' : t.camisa, stripe: goleiro ? '#1d1d1d' : t.faixa, shorts: t.calcao, cap: null, sandal: '#1d1d1d', estampa: 'time', numero: String(n), peito: t.curto.toUpperCase().slice(0, 7), tenis: true });
const PREMIO = 6000;
const ABRE = 8.5;
const FECHA = 18;
/** O dia do campeonato: quem é quem e em que pé está. */
interface Copa {
  dia: number;
  meu: IdTime;
  semi: IdTime;
  final: IdTime;
  outro: string;
  fase: 'semi' | 'final' | 'campeao' | 'fora';
  placar: string;
}
interface Corpo {
  a: Atleta;
  m: CharacterModel;
}

/** O Campeonato do Campinho: sábado e domingo, quatro times, semifinal, final e taça. */
export class Pelada {
  readonly tela: TelaDoEsporte;
  readonly noMapa: MapServico;
  private cena: Cenario;
  /** Medidas do campo: +x para o gol da direita, +z para a câmera (a rua de trás). */
  private t: Montagem;
  private planta: Planta;
  copa: Copa | null = null;
  titulos = 0;
  /** Último dia em que se jogou até o fim (um campeonato por dia). */
  private viu = false;
  jogo: Cinco | null = null;
  private tipo: 'semi' | 'final' | 'amistoso' = 'semi';
  private corpos: Corpo[] = [];
  private ancora: PoseAnchor | null = null;
  private vestia: Outfit | null = null;
  private lente = 0;
  private festaT = -1;
  private taca = trofeu('pelada');
  private papel: THREE.InstancedMesh;
  private voo: { p: THREE.Vector3; v: number; f: number }[] = [];
  private quadro: THREE.Mesh;
  private gritaria = 0;

  constructor(private c: () => CtxServico, data: CityData, private camera3: THREE.PerspectiveCamera, touch: boolean) {
    const ctx = c();
    this.tela = new TelaDoEsporte(touch);
    const y = data.heightAt(-69.5, 54.5) + 0.02;
    const t = (this.t = new Montagem(V(-69.5, y, 54.5), -PI / 2));
    this.cena = new Cenario(ctx.b.scene, ctx.ix, () => ctx.player.position, t.pos, 110, 'campeonato do campinho');
    const raiz = new THREE.Group();
    ctx.b.scene.add(raiz);
    this.planta = { raiz, em: (u: number, h: number, w: number) => t.em(u, h, w) } as unknown as Planta;
    this.quadro = letreiro(2.5, 1.7, () => undefined);
    this.arruma();
    this.papel = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.06), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 220);
    for (let i = 0; i < 220; i++) this.papel.setColorAt(i, new THREE.Color(['#f2c12e', '#d8352a', '#1f8f5a', '#2c63b8', '#ffffff', '#f28ab0'][i % 6]));
    this.papel.visible = this.papel.frustumCulled = false;
    raiz.add(this.papel);
    this.taca.visible = false;
    this.taca.scale.setScalar(1.5);
    raiz.add(this.taca);
    const p = t.em(11, 0, -14.6);
    this.noMapa = { x: p.x, z: p.z, nome: 'Campeonato de Pelada', cor: '#1f8f5a', aberto: () => this.temCopa, hora: () => 'Sábado e domingo, das 8h30 às 18h. Nos outros dias tem amistoso à tarde' };
    ctx.ix.onUpdate((dt) => this.noCampo(dt));
  }

  /** O racha de sempre para enquanto tem partida (ou quadro e torcida do campeonato) no campinho. */
  cuida(campos: Campo[]): void {
    const c = campos.find((q) => Math.hypot(q.x + 69.5, q.z - 54.5) < 5);
    if (!c) return;
    const antes = c.tem;
    c.tem = () => !this.ativo && antes();
  }
  get ativo(): boolean {
    return !!this.ancora;
  }
  get temCopa(): boolean {
    const { hour: h, weekday: d } = this.c().clock;
    return (d === 0 || d === 6) && h >= ABRE && h < FECHA;
  }
  private get temAmistoso(): boolean {
    const { hour: h, weekday: d } = this.c().clock;
    return d > 0 && d < 6 && h >= 15 && h < FECHA;
  }

  // ------------------------------------------------------------------ a beira do campo

  private arruma(): void {
    const ctx = this.c();
    const { t } = this;
    const [X, Z] = [11, -14.4];
    const fixo = new THREE.Group();
    const m = new Montagem(t.pos, t.giro);
    // a mesa do Seu Bené com a taça, e o quadro dos jogos
    m.caixa(1.5, 0.05, 0.7, X, 0.72, Z, '#f4f1e8');
    for (const a of [-0.65, 0.65]) for (const b of [-0.26, 0.26]) m.caixa(0.05, 0.72, 0.05, X + a, 0, Z + b, '#8a8f94');
    m.caixa(0.34, 0.02, 0.24, X - 0.4, 0.77, Z, '#f2c12e').bola(0.11, X + 0.45, 0.88, Z, '#f7f5ec', 1, 1);
    const tc = trofeu('pelada');
    tc.scale.setScalar(1.5);
    tc.position.copy(t.em(X, 0.77, Z));
    tc.rotation.y = t.giro;
    fixo.add(tc);
    for (const s of [-1.2, 1.2]) m.haste([X + 3 + s, 0, Z - 0.5], [X + 3 + s, 2.6, Z - 0.5], 0.05, '#7a5a3a');
    m.caixa(2.6, 1.8, 0.06, X + 3, 0.95, Z - 0.5, '#3a2a1c');
    this.quadro.position.copy(t.em(X + 3, 1.85, Z - 0.44));
    this.quadro.rotation.y = t.giro;
    fixo.add(this.quadro);
    // bandeirinhas em volta
    const cores = ['#f2c12e', '#1f8f5a', '#d8352a', '#2c63b8', '#f28ab0', '#ffffff'];
    const P: [number, number][] = [[-16.5, -13.6], [-5.5, -13.6], [5.5, -13.6], [16.5, -13.6]];
    for (const [x, z] of P) m.haste([x, -0.1, z], [x, 3.3, z], 0.045, '#8a6a44');
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 22; k++) {
        const em = (q: number): [number, number, number] => [P[i][0] + 11 * q, 3.25 - Math.sin(q * PI) * 0.6, P[i][1]];
        const [a, b] = [em(k / 22), em((k + 1) / 22)];
        m.haste(a, b, 0.008, '#e8e4da', 3);
        const me = em((k + 0.5) / 22);
        m.pano(a, b, [me[0], me[1] - 0.34, me[2] + 0.02], [me[0], me[1] - 0.34, me[2] + 0.02], cores[(k + i) % 6]);
      }
    }
    // os bancos da torcida
    for (const x of [-9, -3, 3]) { m.caixa(4.6, 0.07, 0.34, x, 0.42, -13.9, '#a97b4b'); for (const s of [-1.9, 1.9]) m.caixa(0.1, 0.42, 0.3, x + s, 0, -13.9, '#7a5a3a'); }
    fixo.add(m.malha('beira do campinho'));
    this.cena.poe(fixo);
    ctx.ix.onUpdate(() => (fixo.visible = this.temCopa || this.ativo));
    this.pintaQuadro();

    const loja = { open: true };
    const nome = 'Seu Bené do Apito';
    const ele = new Pessoa(ctx, loja, { look: () => { const q = freguesLook({ nome, jeito: 'senhor' }); return { ...q, belly: true, mustache: true, outfit: { ...q.outfit, shirt: '#1d1d1d', stripe: '#f2c12e', estampa: 'faixa', shorts: '#1d1d1d', cap: '#f2c12e' } }; }, pos: t.em(X, 0, Z + 0.9), yaw: t.giro, jeito: 'atende', quando: () => this.temCopa || this.temAmistoso || this.ativo });
    const papo = conversa(ctx, nome, ['Apito aqui desde quando a trave era dois tijolos.', 'Cartão eu não tenho. Tenho é voz.', 'A taça passou a noite na minha geladeira. Lá ninguém mexe.', 'Campinho é igual escola: todo mundo aprende a cair e levantar.']);
    ctx.ix.add({ name: nome, pos: t.em(X, 1.3, Z + 1.1), radius: 2.1, actions: () => (!ele.aqui || ocupado() || this.ativo || ctx.player.anchor || ctx.player.carregando ? [] : [{ label: this.temCopa ? 'Campeonato de pelada' : 'Jogar um amistoso', run: () => this.mesa() }, { label: 'Conversar', run: papo }]) });
    // a torcida: sentada, e de pé com o bumbo
    const JE = ['moça', 'rapaz', 'senhora', 'senhor'];
    for (let i = 0; i < 9; i++) {
      const sentado = i < 7;
      const [x, z] = sentado ? [[-10.4, -8.8, -7.3, -3.6, -2.0, 1.7, 3.6][i], -13.9] : [i === 7 ? -5.9 : 6.3, -13.2];
      const p = new Pessoa(ctx, loja, { look: () => freguesLook({ nome: `Torcida ${i}`, jeito: JE[i % 4] }), pos: t.em(x, sentado ? 0.5 : 0, z), yaw: t.giro, jeito: sentado ? 'sentado' : 'olha', quando: () => this.temCopa || this.ativo });
      let tt = i * 0.7;
      p.manda = (q, dt) => {
        tt += dt;
        const viva = this.gritaria > 0;
        if (!sentado) return viva ? danca(q, tt, i) : q.idle(tt);
        q.senta();
        const k = viva ? Math.abs(Math.sin(tt * 9)) : Math.max(0, Math.sin(tt * 0.8)) > 0.7 ? Math.abs(Math.sin(tt * 8)) * 0.3 : 0;
        q.armL.rotation.set(viva ? -2.5 - k * 0.3 : -1.1, 0, 0.35 - k * 0.3);
        q.armR.rotation.set(viva ? -2.5 - k * 0.3 : -1.1, 0, -0.35 + k * 0.3);
        q.head.rotation.y = this.jogo ? THREE.MathUtils.clamp((this.jogo.b.u - x) * 0.06, -0.9, 0.9) : Math.sin(tt * 0.4) * 0.4;
      };
    }
  }

  /** O quadro dos jogos, escrito a giz. */
  private pintaQuadro(): void {
    const tex = (this.quadro.material as THREE.MeshLambertMaterial).map as THREE.CanvasTexture;
    const q = tex.image as HTMLCanvasElement;
    const g = q.getContext('2d')!;
    const [w, h] = [q.width, q.height];
    g.fillStyle = '#21382c';
    g.fillRect(0, 0, w, h);
    g.textBaseline = 'middle';
    const diz = (s: string, x: number, y: number, tam: number, cor = '#f4f1e4', al: CanvasTextAlign = 'center', larg = w) => { g.fillStyle = cor; g.textAlign = al; g.font = `700 ${h * tam}px Georgia`; g.fillText(s, x * w, y * h, larg * 0.94); };
    diz('CAMPEONATO DO CAMPINHO', 0.5, 0.11, 0.1, '#f6d98a');
    const k = this.hoje();
    if (!k) {
      IDS.forEach((id, i) => { g.fillStyle = TIMES[id].camisa; g.fillRect(w * 0.14, h * (0.25 + i * 0.145), w * 0.06, h * 0.085); diz(TIMES[id].nome, 0.24, 0.295 + i * 0.145, 0.095, '#f4f1e4', 'left', w * 0.7); });
      diz('Inscrição: de graça · Prêmio: R$ 60 e a taça', 0.5, 0.9, 0.07, '#9ad0a8');
    } else {
      const [a, b, x, y] = [TIMES[k.meu], TIMES[k.semi], ...k.outro.split('|')] as [Time, Time, string, string];
      diz('SEMIFINAL', 0.26, 0.26, 0.075, '#9ad0a8');
      diz(k.fase === 'semi' ? `${a.curto} × ${b.curto}` : `${a.curto} ${k.placar.split('|')[0]} ${b.curto}`, 0.26, 0.38, 0.08, '#f4f1e4', 'center', w * 0.5);
      diz(k.fase === 'semi' ? 'depois: a outra chave' : `${TIMES[k.final].curto} ${x} ${y}`, 0.26, 0.52, 0.08, '#f4f1e4', 'center', w * 0.5);
      diz('FINAL', 0.76, 0.26, 0.075, '#9ad0a8');
      diz(k.fase === 'semi' ? '? × ?' : k.fase === 'fora' && !k.placar.split('|')[1] ? `${b.curto} × ${TIMES[k.final].curto}` : `${a.curto} ${k.placar.split('|')[1] || '×'} ${TIMES[k.final].curto}`, 0.76, 0.42, 0.08, '#f4f1e4', 'center', w * 0.46);
      diz(k.fase === 'campeao' ? `CAMPEÃO: ${a.nome.toUpperCase()}` : k.fase === 'fora' ? 'Sábado e domingo tem mais!' : `Seu time: ${a.nome}`, 0.5, 0.78, 0.095, '#f6d98a');
    }
    tex.needsUpdate = true;
  }
  private hoje(): Copa | null {
    return this.copa?.dia === this.c().clock.day ? this.copa : null;
  }

  // ------------------------------------------------------------------ a mesa do Seu Bené

  mesa(): void {
    const ctx = this.c();
    const k = this.hoje();
    const diz = (t: string) => `Seu Bené: "${t}"`;
    const volta = { nome: 'Agora não', botao: 'Sair', cor: '#8a8f94', faz: () => undefined };
    if ((ctx.needs?.energia ?? 100) < 14) return ctx.hud.toast(diz('Desse jeito tu cai no primeiro pique. Descansa e volta.'), 4);
    if (!this.temCopa) return ctx.escolha!.open('AMISTOSO', diz('Campeonato é sábado e domingo. Hoje vale a honra e o suor. Qual camisa tu veste?'), [...this.camisas((id) => this.entra('amistoso', id, sorteia(IDS.filter((q) => q !== id)), 1 + Math.min(3, this.titulos))), volta]);
    if (!k) return ctx.escolha!.open('CAMPEONATO DO CAMPINHO', diz(`Quatro times, semifinal e final no mesmo dia. Empatou, é gol de ouro. O campeão leva a taça e ${brl(PREMIO)}. Escolhe a tua camisa!`), [...this.camisas((id) => this.inscreve(id)), volta]);
    if (k.fase === 'semi') return ctx.escolha!.open('SEMIFINAL', diz(`${TIMES[k.meu].nome} contra ${TIMES[k.semi].nome}. A bola está no meio do campo!`), [{ nome: 'Jogar a semifinal', detalhe: TIMES[k.semi].grito, cor: TIMES[k.semi].camisa, botao: 'Jogar', faz: () => this.entra('semi', k.meu, k.semi, 2 + Math.min(2, this.titulos)) }, volta]);
    if (k.fase === 'final') return ctx.escolha!.open('GRANDE FINAL', diz(`O ${TIMES[k.final].nome} ganhou a outra semifinal por ${k.outro.replace('|', ' em cima do ')}. Agora é tudo ou nada!`), [{ nome: 'Jogar a final', detalhe: TIMES[k.final].grito, cor: TIMES[k.final].camisa, botao: 'Jogar', faz: () => this.entra('final', k.meu, k.final, 3 + Math.min(2, this.titulos)) }, volta]);
    ctx.hud.toast(diz(k.fase === 'campeao' ? 'O campeão voltou! Deixa um pouco para os outros. Amanhã ou no outro fim de semana tem mais.' : 'Perder faz parte. O campinho não sai do lugar: tem campeonato todo sábado e domingo.'), 5);
  }
  private camisas(faz: (id: IdTime) => void) {
    return IDS.map((id) => ({ nome: TIMES[id].nome, detalhe: TIMES[id].grito, cor: TIMES[id].camisa, botao: 'Vestir', faz: () => faz(id) }));
  }
  private inscreve(meu: IdTime): void {
    const [semi, a, b] = IDS.filter((q) => q !== meu).sort(() => Math.random() - 0.5);
    const n = Math.floor(Math.random() * 3);
    this.copa = { dia: this.c().clock.day, meu, semi, final: a, outro: `${n + 1 + Math.floor(Math.random() * 2)} × ${n}|${TIMES[b].curto}`, fase: 'semi', placar: '|' };
    this.pintaQuadro();
    this.mesa();
  }

  // ------------------------------------------------------------------ a partida

  entra(tipo: 'semi' | 'final' | 'amistoso', meu: IdTime, outro: IdTime, nivel: number): void {
    if (this.viu) return this.comeca(tipo, meu, outro, nivel);
    const tc = this.tela.touch;
    const [a, b] = tc ? ['o botão Chutar', 'o botão Passar'] : ['Espaço', 'E'];
    this.c().escolha!.open('COMO JOGAR', `1) São cinco contra cinco. Você tem o anel amarelo no pé e ataca para a DIREITA. ${tc ? 'Ande com o direcional.' : 'Ande com W A S D.'} 2) CHUTE: segure ${a} e solte no verde. Aponte para cima ou para baixo para mandar no canto. 3) PASSE: ${b} manda a bola para o lado que você aponta. Sem a bola, ele pede o passe. 4) TOMAR: sem a bola, chegue perto e aperte ${a}. Quem fizer 5 gols, ou estiver na frente no fim, ganha.`, [{ nome: 'Entendi, bola no meio!', cor: '#1f8f5a', botao: 'Começar', faz: () => {
      this.viu = true;
      this.comeca(tipo, meu, outro, nivel);
    } }]);
  }
  private lookDe(t: Time, i: number, goleiro: boolean, amigo?: string): Look {
    const base: Look = amigo ? lookDe(quemE(amigo)!) : freguesLook({ nome: t.gente[i][0], jeito: t.gente[i][1] });
    return { ...base, outfit: ROUPA(t, goleiro ? 1 : 2 + ((i * 3 + t.nome.length) % 9), goleiro) };
  }
  private comeca(tipo: 'semi' | 'final' | 'amistoso', meu: IdTime, outro: IdTime, nivel: number): void {
    const ctx = this.c();
    const { player } = ctx;
    const [A, B] = [TIMES[meu], TIMES[outro]];
    this.tipo = tipo;
    this.lente = this.camera3.fov;
    this.vestia = player.look.outfit ? { ...player.look.outfit } : null;
    // até dois amigos entram no seu time
    const amigos = (['cadim', 'corisco', 'catraca', 'tonhao'] as const).filter((id) => AMIGOS.includes(id) && ctx.amizade?.conhece(id)).slice(0, 2);
    const nomes = [...A.gente.slice(0, 4).map(([n], i) => (amigos[i] ? ctx.amizade!.nome(amigos[i]) : n)), ...B.gente.map(([n]) => n)];
    const colegas = nomes.map((nome) => ({ f: { g: { nome } } as unknown as Figura, nome }));
    const jogo = new Cinco({
      p: this.planta, tela: this.tela, colegas, nivel, move: () => this.move(),
      roupa: (f, lado) => (f ? null : ROUPA(lado ? B : A, 10, false)),
      som: (s) => {
        ctx.audio.oneShot(s, player.position);
        if (s === 'estrela' || s === 'erro') this.gritaria = 3.5;
        if (s === 'estrela') vibra(0.8, 400);
      },
    });
    jogo.mata = tipo !== 'amistoso';
    this.jogo = jogo;
    this.tela.abre({ modo: 'futebol', times: [A.curto, B.curto], cores: [A.camisa, B.camisa], botoes: BOTOES.futebol, sair: () => this.larga(false) });
    jogo.monta();
    let i = 0;
    for (const a of jogo.gente) {
      if (!a.f) continue;
      const k = i++;
      const lado = a.lado;
      const q = lado ? k - 4 : k;
      const m = new CharacterModel(this.lookDe(lado ? B : A, q, lado ? q === 4 : q === 3, lado ? undefined : amigos[q]));
      ctx.b.scene.add(m.group);
      this.corpos.push({ a, m });
    }
    player.look.setOutfit(jogo.eu.roupa!);
    this.toma(() => jogo.eu);
    ctx.audio.oneShot('apito', player.position);
  }
  /** O corpo do jogador fica com a partida (ou com a festa). */
  private toma(eu: () => Atleta): void {
    const { player } = this.c();
    const { t } = this;
    const pe = t.em(9, 0, -12.2);
    this.ancora = {
      kind: 'sit', pos: t.em(0, 1, 0), yaw: 0, exit: pe, locked: true,
      cena: () => (this.ancora ? {
        poe: (root, modelo, look, dt) => {
          const a = eu();
          root.position.copy(t.em(a.u, a.y, a.w));
          modelo.position.set(0, 0, 0);
          modelo.rotation.set(a.inclina, a.yaw + t.giro, 0, 'YXZ');
          if (this.festaT >= 0) this.ergue(look, this.festaT);
          else a.posa(look, dt);
        },
        mira: () => t.em(eu().u, 1.2, eu().w),
      } : null),
    };
    player.takePose(this.ancora);
  }
  move: () => { x: number; y: number } = () => ({ x: 0, y: 0 });

  update(dt: number): void {
    const { jogo, ancora } = this;
    if (!ancora || !jogo) return;
    if (this.c().player.anchor !== ancora) return this.fecha();
    if (!dt) return;
    this.tela.update(dt);
    if (this.festaT >= 0) this.festa(dt);
    else {
      jogo.roda(dt);
      if (jogo.fim) return this.larga(true);
    }
    for (const { a, m } of this.corpos) {
      m.group.position.copy(this.t.em(a.u, a.y, a.w));
      m.group.rotation.set(a.inclina, a.yaw + this.t.giro, 0, 'YXZ');
      alivia(m, m.group.position.distanceTo(this.camera3.position) * 0.6);
      a.posa(m, dt);
    }
  }
  /** Fora da partida: o campo fica livre do racha e o quadro muda com o dia. */
  private noCampo(dt: number): void {
    this.gritaria = Math.max(0, this.gritaria - dt);
    if (this.cena.distancia > 110) return;
    const chave = `${this.c().clock.day}${this.copa?.fase}`;
    if (chave !== this.chave) (this.chave = chave), this.pintaQuadro();
  }
  private chave = '';
  camera(c: THREE.PerspectiveCamera, dt: number): boolean {
    if (!this.ancora || !this.jogo) return false;
    if (this.festaT >= 0) {
      const a = PI * 0.5 - 0.7 + this.festaT * 0.16;
      const r = 5.6 - Math.min(1.4, this.festaT * 0.25);
      const { eu } = this.jogo;
      c.position.copy(this.t.em(eu.u + Math.cos(a) * r, 1.5 + this.festaT * 0.12, eu.w + Math.sin(a) * r));
      c.lookAt(this.t.em(eu.u, 1.5, eu.w));
      const f = c.aspect < 1 ? 68 : 52;
      if (c.fov !== f) (c.fov = f), c.updateProjectionMatrix();
      c.updateMatrixWorld();
    } else this.jogo.camera(c, dt);
    return true;
  }

  private larga(acabou: boolean): void {
    const ctx = this.c();
    const jogo = this.jogo;
    if (!jogo) return;
    if (this.festaT >= 0) return this.fecha();
    const [a, b] = jogo.gols;
    const ganhou = acabou && a > b;
    const { needs, hud } = ctx;
    for (const [k, n] of [['energia', -12], ['sede', -18], ['higiene', -16], ['calor', 12], ['diversao', ganhou ? 30 : 16]] as const) needs?.add(k, acabou ? n : n / 2);
    if (this.tipo === 'amistoso') {
      this.fecha();
      if (acabou) hud.toast(ganhou ? `${a} a ${b}! Seu Bené: "Joga sábado, rapaz. Isso aí é futebol de taça!"` : a === b ? `${a} a ${b}. Jogo bom é jogo suado!` : `${a} a ${b}. Hoje a bola não quis. Amanhã ela pede desculpa.`, 6);
      return;
    }
    const k = this.copa!;
    const pl = acabou ? `${a} × ${b}` : 'W.O.';
    const q = k.placar.split('|');
    k.placar = this.tipo === 'semi' ? `${pl}|` : `${q[0]}|${pl}`;
    if (!ganhou) {
      k.fase = 'fora';
      this.fecha();
      hud.toast(acabou ? `${a} a ${b}. ${this.tipo === 'final' ? 'Vice-campeão! Foi por pouco. ' : 'Eliminado na semifinal. '}Sábado e domingo tem mais.` : 'Você saiu no meio e o outro time passou por W.O.', 6);
      return;
    }
    if (this.tipo === 'semi') {
      k.fase = 'final';
      this.fecha();
      hud.toast(`${a} a ${b}! Você está na FINAL! Respire, beba uma água e fale com o Seu Bené.`, 7);
      return;
    }
    k.fase = 'campeao';
    this.titulos++;
    this.comecaFesta();
  }

  // ------------------------------------------------------------------ a festa

  private comecaFesta(): void {
    const jogo = this.jogo!;
    this.festaT = 0;
    this.gritaria = 12;
    this.taca.visible = this.papel.visible = true;
    jogo.descarta();
    this.tela.abre({ modo: 'futebol', times: null, botoes: [], sair: () => this.fecha() });
    this.tela.grita('CAMPEÕES!');
    this.c().audio.oneShot('estrela', this.c().player.position);
    const { eu } = jogo;
    eu.poe(0, 1, 0);
    let i = 0;
    for (const a of jogo.gente) {
      if (a === eu) continue;
      const k = i++;
      if (!a.lado) a.poe([-1.5, 1.5, -2.4, 2.4][k], [-0.2, -0.2, 0.7, 0.7][k], 0);
      else a.poe(-5 + (k - 4) * 2.5, -4.6, 0);
    }
    this.voo = Array.from({ length: 220 }, (_, n) => ({ p: V((Math.random() - 0.5) * 11, 2.5 + Math.random() * 7, 1 + (Math.random() - 0.5) * 9), v: 0.7 + Math.random() * 0.9, f: n }));
  }
  private ergue(look: CharacterModel, t: number): void {
    look.idle(t);
    look.hips.position.y += Math.abs(Math.sin(t * 6)) * 0.03;
    look.pega([0.13, 1.98, 0.14], [-0.13, 1.98, 0.14]);
    look.head.rotation.x = -0.3;
  }
  private festa(dt: number): void {
    const f = (this.festaT += dt);
    const jogo = this.jogo!;
    for (const a of jogo.gente) {
      if (a !== jogo.eu && a.livre) a.faz(a.lado ? 'triste' : 'festeja');
      a.passo(dt);
    }
    const { eu } = jogo;
    this.taca.position.copy(this.t.em(eu.u, 1.93, eu.w + 0.14));
    this.taca.rotation.y = this.t.giro;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    this.voo.forEach((p, i) => {
      p.p.y -= p.v * dt;
      if (p.p.y < 0.02) p.p.y = 7 + Math.random() * 2;
      m.compose(this.t.em(p.p.x + Math.sin(f * 1.7 + p.f) * 0.3, p.p.y, p.p.z), q.setFromEuler(e.set(f * 3 + p.f, f * 2.2 + p.f, 0)), V(1, 1, 1));
      this.papel.setMatrixAt(i, m);
    });
    this.papel.instanceMatrix.needsUpdate = true;
    if (f > 8.5) this.fecha();
  }

  private fecha(): void {
    const ctx = this.c();
    const { player, trofeus, wallet, hud } = ctx;
    const ganhou = this.festaT >= 0;
    this.festaT = -1;
    this.tela.fecha();
    this.jogo?.descarta();
    this.jogo = null;
    for (const { m } of this.corpos) m.descarta();
    this.corpos = [];
    this.taca.visible = this.papel.visible = false;
    if (this.vestia) player.look.setOutfit(this.vestia);
    const a = this.ancora;
    this.ancora = null;
    if (a && player.anchor === a) player.standUp();
    this.camera3.fov = this.lente;
    this.camera3.updateProjectionMatrix();
    this.pintaQuadro();
    if (!ganhou) return;
    wallet.earn(PREMIO);
    trofeus?.ganha('pelada');
    ctx.audio.oneShot('moeda', player.position);
    hud.toast(`CAMPEÃO DO CAMPINHO! ${brl(PREMIO)} no bolso, e a taça já foi para a prateleira da sua casa.`, 8);
  }

  // ------------------------------------------------------------------ o resto do jogo

  pagina(): PaginaDoCaderno {
    const k = this.hoje();
    return {
      nome: 'Lazer', recado: this.titulos ? `Campeão do campinho: ${this.titulos === 1 ? '1 vez' : `${this.titulos} vezes`}.` : 'Praia, lagoa e bola: o que fazer na folga.',
      linhas: [
        { titulo: 'Campeonato de Pelada', feito: this.titulos > 0, detalhe: k ? (k.fase === 'semi' ? 'Inscrito! Falta jogar a semifinal.' : k.fase === 'final' ? 'Você está na final! Fale com o Seu Bené.' : k.fase === 'campeao' ? 'Campeão de hoje!' : 'Hoje não deu. Tem outro no próximo sábado ou domingo.') : 'No campinho, sábado e domingo, das 8h30 às 18h. De segunda a sexta tem amistoso das 15h às 18h.', botao: 'Me leva lá', faz: () => this.marca?.(this.noMapa, 'O campinho está no mapa.') },
        ...this.lugares.map((l) => ({ titulo: l.nome, detalhe: l.conta, botao: 'Me leva lá', faz: () => this.marca?.(l, `${l.nome}: marcado no mapa.`) })),
      ],
    };
  }
  lugares: { nome: string; conta: string; x: number; z: number }[] = [];
  marca: ((p: { x: number; z: number }, texto: string) => void) | null = null;

  guarda(): Dados {
    return { titulos: this.titulos, viu: this.viu, copa: this.copa ? { ...this.copa } : null };
  }
  volta(d: Dados): void {
    if (this.ancora) this.fecha();
    this.titulos = inteiro(d.titulos, 0, 0, 9999);
    this.viu = d.viu === true;
    const k = dados(d.copa);
    const time = (v: unknown): v is IdTime => typeof v === 'string' && v in TIMES;
    const fase = (['semi', 'final', 'campeao', 'fora'] as const).find((q) => q === k.fase);
    this.copa = fase && time(k.meu) && time(k.semi) && time(k.final) ? { dia: inteiro(k.dia, -1, -1, 1e6), meu: k.meu, semi: k.semi, final: k.final, fase, outro: texto(k.outro, '1 × 0|'), placar: texto(k.placar, '|') } : null;
    this.chave = '';
  }
}
