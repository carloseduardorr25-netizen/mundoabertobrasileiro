import type { Vector3 } from 'three';
import type { Job } from '../../economy/Jobs';
import type { Household } from '../../economy/Household';
import type { Dados, Salvo } from '../../core/Salvo';
import { meu } from '../../visual/pecas';
import { CALCADOS } from '../../player/CharacterModel';
import type { CtxServico } from './Planta';
import { Interiores, pontoDaPorta, type Cenario } from './Interiores';
import { Ficha, PLANTAS, type Jogo } from './plantas';
import { FOTO, FOTOS, PortasAbertas } from './PortasAbertas';
import { Bicos, Guia } from './Bicos';
import { AluguelDeBarcos, servicoDaIlha, VarandaDaIlha } from './Ilha';
import type { Garage } from '../../vehicles/Vehicle';
import type { BigMap } from '../../ui/BigMap';
import type { Minimap } from '../../ui/Minimap';
import type { Input } from '../../core/Input';
import { EmpregoEntregas } from '../../trabalhos/entregas/Entregas';
import { EmpregoOficios } from '../../trabalhos/oficios/Oficios';
import { EmpregoCozinha } from '../../trabalhos/cozinha/Emprego';
import { Escola } from '../../escola/Escola';
import { EmpregoMercado } from '../../trabalhos/mercado/Mercado';
import { armario } from '../../economy/Armario';
import { servicosDaCidade, type Servico } from './dados';

/** Os 141 serviços da cidade: portas, interiores e o que funciona na calçada. */
export class Servicos {
  readonly lista: Servico[];
  readonly ficha = new Ficha();
  readonly interiores: Interiores;
  /** O que `ferramentas/portas/fotografa.cjs` precisa saber para tirar as fotos das portas. */
  readonly fotos = FOTOS;
  readonly foto = FOTO;
  private abertas: PortasAbertas;
  readonly guia: Guia;
  readonly bicos: Bicos;
  readonly barcos: AluguelDeBarcos;
  /** O emprego do supermercado. */
  readonly mercado: EmpregoMercado;
  /** Os empregos de entregador: pizza, gás, água e frete. */
  readonly entregas: EmpregoEntregas;
  /** Os empregos de cozinha e balcão: padaria, pizzaria, restaurante e bar. */
  readonly cozinha: EmpregoCozinha;
  /** Rua e mão na massa: táxi, posto, oficina, pintura, fábrica e obra. */
  readonly oficios: EmpregoOficios;
  /** A vida de estudante no Liceu. */
  readonly escola: Escola;

  constructor(ctx: CtxServico & { salvo: Salvo }, household: Household, private c: Cenario, m: { garage: Garage; minimap: Minimap; bigMap: BigMap; job: Job; touch: boolean; input: Input }) {
    this.lista = servicosDaCidade(c.city.data);
    ctx.salvo.parte('servicos', this.ficha, { importante: true });
    // as roupas compradas e o calçado que está usando
    ctx.salvo.parte(
      'armario',
      {
        guarda: () => ({ ...armario.guarda(), calcado: (meu.prova?.aparencia ?? ctx.player.look.aparencia).calcado ?? null }),
        volta: (d) => {
          armario.volta(d);
          ctx.player.look.mudaAparencia({ calcado: CALCADOS.find((q) => q.cor === d.calcado)?.cor });
        },
      },
      { importante: true },
    );
    const { data } = c.city;
    this.guia = new Guia(c.scene, m);
    this.bicos = ctx.bicos = new Bicos(ctx, { data, guia: this.guia, ficha: this.ficha, lista: this.lista });
    this.mercado = ctx.mercado = new EmpregoMercado(ctx, { touch: m.touch, input: m.input, canvas: c.renderer.domElement, extra: () => (this.estudado ? 0.1 : 0) });
    ctx.salvo.parte('mercado', this.mercado, { importante: true });
    this.entregas = ctx.entregas = new EmpregoEntregas(
      ctx,
      {
        city: c.city, garage: m.garage, guia: this.guia, minimap: m.minimap, bigMap: m.bigMap, lista: this.lista, dentro: () => this.interiores.dentro,
        outro: () => (this.bicos.atual ? 'Termina primeiro o bico que tu já pegou.' : m.job.onDuty ? 'Tu tá no turno da padaria! Um emprego de cada vez.' : this.mercado.trabalhando ? 'Tu tá no turno do supermercado! Um emprego de cada vez.' : this.cozinha.trabalhando || this.oficios.trabalhando ? 'Tu já tá num turno! Um emprego de cada vez.' : ''),
      },
      { touch: m.touch, input: m.input, canvas: c.renderer.domElement, extra: () => (this.estudado ? 0.1 : 0) },
    );
    ctx.salvo.parte('entregas', this.entregas, { importante: true });
    this.cozinha = ctx.cozinha = new EmpregoCozinha(ctx, {
      touch: m.touch, input: m.input, canvas: c.renderer.domElement, extra: () => (this.estudado ? 0.1 : 0), job: m.job,
      outro: () => (this.bicos.atual ? 'Termina primeiro o bico que tu já pegou.' : m.job.onDuty ? 'Tu tá no turno da padaria! Um emprego de cada vez.' : this.mercado.trabalhando || this.entregas.trabalhando || this.oficios.trabalhando ? 'Termina primeiro o trabalho que tu já pegou.' : ''),
    });
    ctx.salvo.parte('cozinha', this.cozinha, { importante: true });
    this.oficios = ctx.oficios = new EmpregoOficios(
      ctx,
      {
        city: c.city, garage: m.garage, guia: this.guia, minimap: m.minimap, bigMap: m.bigMap, lista: this.lista, rotas: this.entregas.rotas, trilha: this.entregas.trilha, dentro: () => this.interiores.dentro,
        outro: () => (this.bicos.atual ? 'Termina primeiro o bico que tu já pegou.' : m.job.onDuty || this.mercado.trabalhando || this.entregas.trabalhando || this.cozinha.trabalhando ? 'Tu já tá num turno! Um emprego de cada vez.' : ''),
      },
      { touch: m.touch, input: m.input, canvas: c.renderer.domElement, extra: () => (this.estudado ? 0.1 : 0) },
    );
    ctx.salvo.parte('oficios', this.oficios, { importante: true });
    this.escola = ctx.escola = new Escola(ctx, { touch: m.touch, input: m.input, canvas: c.renderer.domElement, camera: c.camera });
    ctx.salvo.parte('escola', this.escola, { importante: true });
    // (quem já fazia corrida por conta própria leva a experiência para a cooperativa)
    let corridas: Dados = {};
    ctx.salvo.parte('taxi', { guarda: () => corridas, volta: (d) => this.oficios.corridasAntigas((corridas = d)) });
    this.barcos = new AluguelDeBarcos(ctx, data, m.garage);
    ctx.salvo.parte('barcos', this.barcos);
    const ilha = servicoDaIlha(this.lista);
    if (data.lagoa && ilha) new VarandaDaIlha(ctx, data.lagoa, ilha);
    const jogo: Jogo = { ficha: this.ficha, household };
    this.interiores = new Interiores(ctx, jogo, c);
    ctx.sair = (t) => this.interiores.sai(t);
    for (const s of this.lista) {
      if (!PLANTAS[s.tipo]) continue;
      for (const porta of s.portas) {
        this.interiores.liga(s, porta);
        ctx.ix.add(pontoDaPorta(s, porta, ctx, () => this.interiores.entra(s, porta)));
      }
    }
    this.abertas = new PortasAbertas(this.lista, ctx.clock);
    c.scene.add(this.abertas.malha);
  }

  /** Terminou os estudos, no Liceu ou no supletivo: ganha mais e já entra um cargo acima. */
  get estudado(): boolean {
    return this.ficha.diploma || this.escola.historia.formado;
  }

  /** Dentro de um serviço, o lugar que vale para salvar é a calçada na frente da porta. */
  calcada(): Vector3 | null {
    const { porta } = this.interiores;
    if (!this.interiores.dentro || !porta) return null;
    const { pos } = Interiores.soleira(porta);
    return pos.setY(pos.y + 0.95);
  }

  update(dt: number, horas: number): void {
    this.interiores.update(dt, horas);
    this.bicos.update(this.interiores.dentro);
    this.barcos.update();
    this.guia.update(this.c.camera.position);
    if (!this.interiores.dentro) this.abertas.update(dt, this.c.camera.position, this.c.dayNight.daylight);
  }
}
