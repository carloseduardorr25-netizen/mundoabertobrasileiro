import { Vida } from '../player/vida';
import { desenho, precoDaAcao, type Icone } from './icones';

/** Quanto tempo (s) ficam na tela as coisas que só aparecem quando mudam. */
const MOSTRA_LUGAR = 4.5;
const MOSTRA_NECESSIDADE = 5;
/** Abaixo disto (0 = péssimo, 100 = ótimo) a necessidade fica na tela até melhorar. */
const ATENCAO = 45;
const URGENTE = 20;
const BOMBA = desenho('bomba');
const MOTOR = desenho('motor');

export interface Necessidade {
  id: string;
  label: string;
  icone: Icone;
  value: number;
  /** Quanto maior, pior (calor). */
  inverse?: boolean;
}

/** Uma conta ou um turno que precisa de atenção agora. */
export interface Aviso {
  texto: string;
  grave: boolean;
}

/**
 * A tela em cima do jogo. Ficam sempre só a hora e o dinheiro (e o minimapa); o resto aparece quando
 * muda ou quando precisa de atenção: o lugar ao chegar, as necessidades baixas, as contas perto de
 * vencer. A lista completa está na tela de pausa.
 */
export class Hud {
  private el: Record<'zone' | 'debug' | 'prompt' | 'toast' | 'fade' | 'clock' | 'money' | 'avisos' | 'work' | 'needs' | 'vehicle' | 'ponto' | 'procurado', HTMLElement>;
  private toastTimer = 0;
  private lastPrompt = '';

  constructor(private touch: boolean) {
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="hud hud-top-left">
        <div class="zone" id="hud-zone"></div>
      </div>
      <div class="hud hud-needs" id="hud-needs"></div>
      <div class="hud hud-top-right">
        <div class="clock" id="hud-clock"></div>
        <div class="money" id="hud-money"></div>
        <div class="procurado" id="hud-procurado" hidden></div>
        <div class="avisos" id="hud-avisos"></div>
      </div>
      <div class="hud hud-folego" id="hud-folego" hidden><span>Fôlego</span><i><u></u></i></div>
      <div class="hud hud-ponto" id="hud-ponto"><i></i><span></span></div>
      <div class="hud hud-prompt" id="hud-prompt"></div>
      <div class="hud hud-toast" id="hud-toast"></div>
      <div class="hud hud-work" id="hud-work"></div>
      <div class="hud hud-vehicle" id="hud-vehicle"></div>
      <div class="debug" id="hud-debug"></div>
      <div class="fade" id="hud-fade"></div>`,
    );
    const e = (id: string) => document.getElementById(`hud-${id}`)!;
    this.el = {
      zone: e('zone'), debug: e('debug'), prompt: e('prompt'), toast: e('toast'), fade: e('fade'), clock: e('clock'), money: e('money'), avisos: e('avisos'), work: e('work'),
      needs: e('needs'), vehicle: e('vehicle'), ponto: e('ponto'), procurado: e('procurado'),
    };
  }

  setClock(time: string, fast: boolean): void {
    const t = fast ? `${time} »` : time;
    if (this.el.clock.textContent !== t) this.el.clock.textContent = t;
  }

  /** Estrelas de procurado (0 esconde); `some`: a polícia perdeu de vista, elas piscam. */
  setProcurado(n: number, some: boolean): void {
    const q = this.el.procurado;
    const chave = `${n}${some}`;
    if (q.dataset.n === chave) return;
    q.dataset.n = chave;
    q.hidden = !n;
    q.classList.toggle('some', some);
    q.setAttribute('aria-label', `Procurado pela polícia: ${n} de 5 estrelas`);
    q.innerHTML = [1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? 'cheia' : ''}"><path d="M12 2.6l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z"/></svg>`).join('');
  }

  /** Dinheiro no bolso. */
  setMoney(money: string): void {
    this.el.money.textContent = money;
  }

  private avisosKey = '';
  setAvisos(avisos: Aviso[]): void {
    const key = avisos.map((a) => `${a.texto}${a.grave}`).join('|');
    if (key === this.avisosKey) return;
    this.avisosKey = key;
    this.el.avisos.replaceChildren(
      ...avisos.map((a) => {
        const d = document.createElement('div');
        d.className = a.grave ? 'aviso grave' : 'aviso';
        d.textContent = a.texto;
        return d;
      }),
    );
  }

  private zoneTimer = 0;
  /** O nome do lugar aparece ao chegar e some sozinho. */
  setZone(name: string): void {
    const { zone } = this.el;
    if (zone.textContent === name) return;
    zone.textContent = name;
    zone.classList.toggle('show', !!name);
    clearTimeout(this.zoneTimer);
    this.zoneTimer = window.setTimeout(() => zone.classList.remove('show'), MOSTRA_LUGAR * 1000);
  }

  setDebug(text: string): void {
    this.el.debug.textContent = text;
  }

  /** O ponto da mira: desligado, ligado ou em cima de alguma coisa que dá para usar. */
  /** A barrinha de fôlego: só aparece enquanto gasta ou recupera. */
  folego(f: number | null, semAr: boolean): void {
    const q = (this.barraDeAr ??= document.getElementById('hud-folego')!);
    if (q.hidden !== (f === null)) q.hidden = f === null;
    if (f === null) return;
    q.classList.toggle('sem-ar', semAr);
    q.querySelector('u')!.style.width = `${Math.round(f * 100)}%`;
  }
  private barraDeAr: HTMLElement | null = null;

  setPonto(estado: 'nao' | 'livre' | 'alvo', acao = ''): void {
    const { ponto } = this.el;
    if (ponto.dataset.estado !== estado) ponto.dataset.estado = estado;
    const preco = estado === 'alvo' ? precoDaAcao(acao) : '';
    const texto = ponto.lastElementChild!;
    if (texto.textContent !== preco) texto.textContent = preco;
  }

  /** O que dá para fazer aqui (só no computador; no celular os botões mostram). */
  setPrompt(name: string | null, labels: string[]): void {
    const key = name ? name + labels.join('|') : '';
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    const { prompt } = this.el;
    if (!name || !labels.length || this.touch) {
      prompt.classList.remove('show');
      return;
    }
    prompt.replaceChildren(
      ...labels.map((l, i) => {
        const row = document.createElement('div');
        const k = document.createElement('kbd');
        k.textContent = i === 0 ? 'E' : 'R';
        row.append(k, l);
        return row;
      }),
    );
    prompt.classList.add('show');
  }

  /** Mensagem rápida no alto da tela. `seconds`: quanto tempo fica. */
  private avisoAte = 0;
  private avisoLongo = false;
  /** Recados compridos que outro aviso tapou: voltam depois dele, pelo tempo que faltava. */
  private tapados: { text: string; seconds: number }[] = [];

  toast(text: string, seconds = 3.2): void {
    if (/: "/.test(text)) Vida.disse(Math.min(seconds, 0.6 + text.length * 0.03));
    const t = performance.now();
    const falta = (this.avisoAte - t) / 1000;
    const antes = this.el.toast.textContent ?? '';
    if (this.avisoLongo && falta > 1.2 && antes !== text) {
      this.tapados.push({ text: antes, seconds: Math.max(2.5, falta) });
      if (this.tapados.length > 3) this.tapados.shift();
    }
    this.tapados = this.tapados.filter((q) => q.text !== text);
    this.avisoAte = t + seconds * 1000;
    this.avisoLongo = seconds >= 4;
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.avisoAte = 0;
      const volta = this.tapados.shift();
      if (volta) this.toast(volta.text, volta.seconds);
      else this.el.toast.classList.remove('show');
    }, seconds * 1000);
  }

  private workKey = '';
  private workDono = '';
  /** Cartão do trabalho. `dono`: quem está falando (o turno da padaria, um bico, o táxi). */
  setWork(lines: string[] | null, patience: number | null, dono = 'padaria'): void {
    if (!lines && this.workDono !== dono) return;
    this.workDono = lines ? dono : '';
    const el = this.el.work;
    const key = lines ? lines.join('|') + (patience === null ? '' : Math.round(patience * 50)) : '';
    if (key === this.workKey) return;
    this.workKey = key;
    el.classList.toggle('show', !!lines);
    document.body.classList.toggle('working', !!lines);
    el.replaceChildren();
    if (!lines) return;
    lines.forEach((l, i) => {
      const d = document.createElement('div');
      d.className = i === 0 ? 'work-head' : 'work-line';
      d.textContent = l;
      el.appendChild(d);
      if (i === 1 && patience !== null) {
        const bar = document.createElement('div');
        bar.className = 'work-bar';
        const fill = document.createElement('div');
        fill.style.width = `${Math.round(patience * 100)}%`;
        fill.className = patience < 0.3 ? 'low' : '';
        bar.appendChild(fill);
        el.appendChild(bar);
      }
    });
  }

  private needEls: Record<string, { el: HTMLElement; anel: SVGCircleElement; antes: number; ate: number }> = {};
  /** Necessidades em rodinhas: só aparece a que está baixa ou a que acabou de melhorar. */
  setNeeds(values: Necessidade[]): void {
    const agora = performance.now() / 1000;
    for (const n of values) {
      const bom = n.inverse ? 100 - n.value : n.value;
      let q = this.needEls[n.id];
      if (!q) {
        const el = document.createElement('div');
        el.className = 'need';
        el.title = n.label;
        el.innerHTML = `<svg class="anel" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14"/><circle class="cheio" cx="16" cy="16" r="14" pathLength="100"/></svg>${desenho(n.icone)}`;
        this.el.needs.appendChild(el);
        q = this.needEls[n.id] = { el, anel: el.querySelector('.cheio')!, antes: bom, ate: 0 };
      }
      if (bom > q.antes + 2) q.ate = agora + MOSTRA_NECESSIDADE;
      // (subindo aos poucos, como no banho, continua à vista; caindo, acompanha)
      if (bom > q.antes + 2 || bom < q.antes) q.antes = bom;
      const mostra = bom < ATENCAO || agora < q.ate;
      if (q.el.classList.contains('show') !== mostra) q.el.classList.toggle('show', mostra);
      if (!mostra) continue;
      const cheio = `${Math.round(bom)} 100`;
      if (q.anel.getAttribute('stroke-dasharray') !== cheio) q.anel.setAttribute('stroke-dasharray', cheio);
      const estado = bom < URGENTE ? 'ruim' : bom < ATENCAO ? 'medio' : 'bom';
      if (q.el.dataset.estado !== estado) q.el.dataset.estado = estado;
    }
  }

  /** Gasolina, velocidade e o sinal à frente (ou a altura, voando); null a pé. */
  setVehicle(speed: number | null, sinal: { cor: string; texto: string } | null = null, gasolina: { cheio: number; reserva: boolean; motor?: '' | 'fraco' | 'ruim' | 'parou' } | null = null): void {
    const el = this.el.vehicle;
    document.body.classList.toggle('driving', speed !== null);
    const g = gasolina && Math.ceil(gasolina.cheio * 50) * 2;
    const gas = gasolina ? `<span class="veh-gas${g ? (gasolina.reserva ? ' reserva' : '') : ' vazio'}" title="Gasolina">${BOMBA}<i style="--g: ${g}"></i>${gasolina.motor ? `<em class="${gasolina.motor}" title="Motor">${MOTOR}</em>` : ''}</span>` : '';
    const html =
      speed === null ? '' : `${gas}<b>${Math.round(speed)}</b><small>km/h</small>${sinal ? `<span class="veh-sinal${sinal.cor ? ` ${sinal.cor}` : ''}">${sinal.texto}</span>` : ''}`;
    if (this.vehHtml !== html) el.innerHTML = this.vehHtml = html;
  }
  private vehHtml = '';

  /** Escurece a tela, mostra um texto e volta. `espera`: quanto tempo até trocar de cena (ms). */
  fade(text: string, after: () => void, espera = 1800): void {
    this.el.fade.textContent = text;
    this.el.fade.classList.add('show');
    window.setTimeout(() => {
      after();
      this.el.fade.classList.remove('show');
    }, espera);
  }
}
