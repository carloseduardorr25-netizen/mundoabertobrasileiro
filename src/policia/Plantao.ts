import * as THREE from 'three';
import type { Rival } from '../crime/faccao/Membro';
import type { Mundo } from '../noite/mundo';
import { brl } from '../economy/Wallet';
import { Trilha } from '../trabalhos/entregas/Trilha';
import { Seta } from '../trabalhos/Seta';
import type { Outfit } from '../player/CharacterModel';
import { PainelDoTurno } from '../ui/Trabalho';
import { ocupado, sorteia } from '../world/comercio/util';
import type { Dupla } from './Dupla';
import { cargoDe, CARGOS, FARDA_DA_PM, POR_OCORRENCIA, QUANTAS, XP_POR_ESTRELA, type Modo } from './dados';
import { achaLugar, Assalto, Rixa, Suspeito, type Comando, type Ocorrencia } from './Ocorrencia';

/** O que um serviço de polícia rendeu. */
export interface Rendeu {
  modo: Modo;
  notas: number[];
  ganho: number;
  xp: number;
  motivo: string;
}

/** De farda e em serviço: o rádio chama, a seta mostra, e cada ocorrência resolvida vira estrela e dinheiro. Cuida também dos assaltos que aparecem na folga. */
export class Plantao implements Comando {
  modo: Modo | null = null;
  atual: Ocorrencia | null = null;
  /** O socorro que apareceu fora do serviço. */
  folga: Ocorrencia | null = null;
  /** Ocorrências acabadas que ainda têm gente na rua. */
  private velhas: Ocorrencia[] = [];
  readonly notas: number[] = [];
  /** Próxima ocorrência em (s). */
  espera = 0;
  /** Próximo socorro na folga em (s). */
  daqui = 200;
  private adv = 0;
  private roupa: Outfit | null = null;
  private painel = new PainelDoTurno();
  readonly seta = new Seta();
  readonly trilha: Trilha;
  private ultima = '';
  /** Para os testes: que ocorrência vem agora. */
  quer: string | null = null;
  private caiu = false;
  private lugarEm = 0;
  /** Viatura, parceiro, chamados e blitz. */
  dupla: Dupla | null = null;

  constructor(
    readonly w: Mundo,
    private o: { xp: () => number; adverte: (motivo: string, emServico: boolean) => void; fim: (r: Rendeu) => void; salva: (ok: boolean, nota: number) => void; pode: () => boolean },
  ) {
    const { crime, ctx } = w;
    this.trilha = new Trilha(w.city.data, w.rotas, w.mapas);
    this.trilha.malha.name = 'caminho da polícia';
    ctx.b.scene.add(this.trilha.malha, this.seta.grupo);
    const antes = crime.arsenal.outros;
    crime.arsenal.outros = () => [...(antes?.() ?? []), ...this.todas().flatMap((q) => q.corpos())];
  }
  get cargo(): number {
    return cargoDe(this.o.xp());
  }
  get ativo(): boolean {
    return !!this.modo;
  }
  /** A roupa que estava por baixo da farda. */
  get antes(): string {
    return this.roupa?.name ?? '';
  }
  private todas(): Ocorrencia[] {
    return [...(this.atual ? [this.atual] : []), ...(this.folga ? [this.folga] : []), ...this.velhas];
  }
  /** Alguém armado ameaça por perto: o tiro é legítima defesa. */
  get ameaca(): boolean {
    return this.calor > 0 || this.todas().some((q) => q.ameaca);
  }
  private calor = 0;
  aliados(): Rival[] {
    return this.dupla?.aliados() ?? [];
  }
  adverte(motivo: string): void {
    this.adv++;
    this.o.adverte(motivo, this.ativo);
  }

  // ------------------------------------------------------------------ o serviço

  comeca(modo: Modo): void {
    const { ctx, crime } = this.w;
    if (this.modo) return;
    this.folga?.larga();
    this.folga = null;
    this.modo = modo;
    this.notas.length = 0;
    this.adv = 0;
    this.caiu = false;
    this.espera = 4;
    this.roupa = ctx.player.look.outfit;
    ctx.player.look.setOutfit(FARDA_DA_PM);
    crime.arsenal.empresta('pistola', 48);
    this.dupla?.comeca(modo);
  }
  /** Acaba o serviço. `motivo` vazio = cumpriu tudo. */
  acaba(motivo = ''): void {
    const { modo } = this;
    if (!modo) return;
    const { ctx, crime } = this.w;
    this.modo = null;
    if (this.atual) this.atual.larga();
    this.atual = null;
    this.some();
    this.dupla?.acaba();
    crime.arsenal.semEmprestada();
    if (this.roupa) ctx.player.look.setOutfit(this.roupa);
    this.roupa = null;
    const total = QUANTAS[modo];
    const k = this.notas.length / total;
    const estrelas = this.notas.reduce((a, b) => a + b, 0);
    const boas = this.notas.filter((n) => n > 1).length;
    const ganho = Math.max(0, Math.round((CARGOS[this.cargo].diaria * k + boas * POR_OCORRENCIA) * (1 - this.adv * 0.25)));
    this.o.fim({ modo, notas: [...this.notas], ganho, xp: estrelas * XP_POR_ESTRELA, motivo });
  }
  private some(): void {
    this.painel.mostra(null);
    this.seta.aponta(null);
    this.trilha.some();
  }

  /** A próxima ocorrência da ronda, sem repetir a última. */
  private proxima(): Ocorrencia | null {
    const p = achaLugar(this.w, 75, 170) ?? achaLugar(this.w, 45, 320);
    if (!p) return null;
    const ops: [string, () => Ocorrencia][] = [
      ['bolsa', () => new Assalto(this, p, false)], ['arma', () => new Assalto(this, p, true)], ['suspeito', () => new Suspeito(this, p)], ['rixa', () => new Rixa(this, p)],
    ];
    // (a primeira da ronda é sempre sem arma: dá tempo de aprender)
    const l = ops.filter(([n]) => n !== this.ultima && !(n === 'arma' && !this.notas.length));
    const [n, faz] = ops.find(([q]) => q === this.quer) ?? sorteia(l);
    this.ultima = n;
    return faz();
  }
  chama(q: Ocorrencia): void {
    const { ctx } = this.w;
    this.atual = q;
    ctx.audio.oneShot('bip', ctx.player.position);
    ctx.hud.toast(`Rádio: "${q.radio}"`, 7);
    this.trilha.vai(this.w.garage.driving?.position ?? ctx.player.position, q.onde);
    this.lugarEm = 2;
  }

  private passoDoServico(dt: number): void {
    const { ctx, crime, garage, camera } = this.w;
    const modo = this.modo!;
    const total = QUANTAS[modo];
    if (crime.arsenal.vida.caiu) this.caiu = true;
    else if (this.caiu && !crime.filmando && !crime.lendo) return this.acaba('Você se feriu em serviço. Descanse e volte quando estiver bem.');
    this.dupla?.update(dt);
    const fim = this.dupla?.parou();
    if (fim) return this.acaba(fim);
    let q = this.atual;
    if (q?.fim) {
      this.notas.push(q.nota);
      ctx.audio.oneShot(q.fim === 'ok' ? 'estrela' : 'erro', ctx.player.position);
      ctx.hud.toast(`${q.fim === 'ok' ? 'Ocorrência resolvida' : 'Não deu certo'}: ${q.final}`, 6);
      if (q.fim === 'ok') crime.fama(1);
      this.velhas.push(q);
      this.atual = q = null;
      this.trilha.some();
      this.espera = this.notas.length >= total ? 4.5 : modo === 'blitz' ? 3 : 7;
    }
    if (!q) {
      this.espera -= dt;
      if (this.espera <= 0 && !ocupado() && !this.w.crime.m.interiores.dentro) {
        if (this.notas.length >= total) return this.acaba();
        const nova = this.dupla?.proxima(modo) ?? (modo === 'ronda' ? this.proxima() : null);
        if (nova) this.chama(nova);
        else this.espera = 2;
      }
    }
    q = this.atual;
    const alvo = q?.alvo ?? null;
    const p = garage.driving?.position ?? ctx.player.position;
    const d = alvo ? Math.hypot(alvo.x - p.x, alvo.z - p.z) : 0;
    if (alvo) {
      // (o suspeito andou: o caminho acompanha)
      if ((this.lugarEm -= dt) < 0) {
        this.lugarEm = 4;
        if (d > 45) this.trilha.vai(p, alvo);
        else this.trilha.some();
      }
      this.seta.aponta(new THREE.Vector3(alvo.x, this.w.city.data.pisoEm(alvo.x, alvo.z), alvo.z), garage.driving ? 2.9 : 2.3);
    } else this.seta.aponta(null);
    const v = garage.driving;
    this.trilha.update(dt, p, v ? { x: Math.sin(v.heading), z: Math.cos(v.heading) } : null, !!this.trilha.caminho);
    this.seta.update(dt, camera, 14);
    const notas = this.notas;
    this.painel.mostra({
      f: notas.length / total, resta: `${notas.length} de ${total}`, nota: notas.length ? (notas.reduce((a, b) => a + b, 0) / notas.length / 3) * 5 : null, fila: 0,
      feitas: CARGOS[this.cargo].nome, ganho: brl(Math.round((CARGOS[this.cargo].diaria * notas.length) / total) + notas.filter((n) => n > 1).length * POR_OCORRENCIA),
      tarefa: q ? `${q.nome}: ${q.nasceu ? q.texto : `vá até o local (${Math.round(d)} m)`}` : notas.length >= total ? 'Serviço cumprido!' : modo === 'blitz' ? 'Aguarde o próximo veículo' : 'Em ronda. Aguarde o rádio', icone: q ? 'falar' : 'olhar', urgente: !!q?.urgente, barra: q?.barra ?? null,
    });
  }

  // ------------------------------------------------------------------ de folga

  /** De vez em quando, perto de quem está de folga, alguém é assaltado. Ajuda quem quiser. */
  chamaNaFolga(armado = Math.random() < 0.45): boolean {
    const { ctx, crime } = this.w;
    const p = achaLugar(this.w, 24, 48);
    if (!p) return false;
    this.folga = new Assalto(this, p, armado, 60);
    if (armado && !crime.arsenal.sacada) crime.arsenal.empresta('pistola', 24);
    ctx.audio.oneShot('apito', ctx.player.position);
    ctx.hud.toast(armado ? 'Alguém gritou por socorro! É um assalto ARMADO. Sua arma de serviço está com você.' : 'Alguém gritou "pega ladrão"! Ele está sem arma: se quiser ajudar, vá na mão.', 7);
    return true;
  }
  private passoDaFolga(dt: number): void {
    const q = this.folga;
    const { crime, ctx, camera } = this.w;
    if (!q) {
      if (!this.o.pode() || !this.w.livre() || crime.m.interiores.dentro || ctx.player.flying || crime.nivel) return;
      if ((this.daqui -= dt) < 0) this.daqui = this.chamaNaFolga() ? 300 + Math.random() * 240 : 20;
      return;
    }
    const e = ctx.player.position;
    const a = q.alvo;
    if (a) this.seta.aponta(new THREE.Vector3(a.x, this.w.city.data.pisoEm(a.x, a.z), a.z), 2.3);
    this.seta.update(dt, camera, 14);
    const largou = !q.fim && (q.t > 75 && !q.ameaca || (a && Math.hypot(a.x - e.x, a.z - e.z) > 95));
    if (!q.fim && !largou && !crime.arsenal.vida.caiu) return;
    this.seta.aponta(null);
    this.folga = null;
    if (q.fim) this.velhas.push(q);
    else q.larga();
    crime.arsenal.semEmprestada();
    if (q.fim) {
      ctx.hud.toast(`${q.final}${q.fim === 'ok' ? ' Mesmo de folga, você ajudou!' : ''}`, 6);
      this.o.salva(q.fim === 'ok', q.nota);
    }
  }

  update(dt: number): void {
    if (dt <= 0) return;
    const antes = this.todas().some((q) => q.ameaca);
    for (const q of this.todas()) q.update(dt);
    this.calor = antes ? 4 : Math.max(0, this.calor - dt);
    for (const q of [...this.velhas]) if (q.sumiu) (q.larga(), this.velhas.splice(this.velhas.indexOf(q), 1));
    this.dupla?.passaSobras(dt);
    if (this.modo) this.passoDoServico(dt);
    else this.passoDaFolga(dt);
  }
  /** Desfaz tudo (perdeu a farda, carregou outro jogo). */
  limpa(): void {
    this.modo = null;
    for (const q of this.todas()) q.larga();
    this.atual = this.folga = null;
    this.velhas = [];
    this.dupla?.acaba();
    this.w.crime.arsenal.semEmprestada();
    if (this.roupa) this.w.ctx.player.look.setOutfit(this.roupa);
    this.roupa = null;
    this.some();
  }
}
