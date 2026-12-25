import type { FichaDaHistoria } from '../escola/historia/Historia';
import { ATIVIDADES, DIAS, GRADE, MANHA, MATERIAS, TARDE, hora, type Atividade, type Materia } from '../escola/horario';
import { nomeDaSala } from '../escola/planta';
import { desenho, type Icone } from './icones';
import { segura } from './Trabalho';

export interface NaFaixa {
  titulo: string;
  resta: string;
  /** Quanto da fase já passou (0 a 1). */
  f: number;
  tarefa: string;
  icone: Icone;
  urgente: boolean;
  /** De olho no jogador: 0 a 3 alertas. */
  alerta?: number;
}

/** Faixa no alto da tela enquanto se está na escola: a aula de agora, o que falta e para onde ir. */
export class FaixaDaEscola {
  private root = document.createElement('div');
  private chave = '';

  constructor(abre: () => void) {
    this.root.className = 'turno da-escola';
    this.root.setAttribute('role', 'button');
    document.body.appendChild(this.root);
    segura(this.root);
    this.root.addEventListener('click', abre);
  }

  mostra(e: NaFaixa | null): void {
    const chave = e ? [e.titulo, e.resta, Math.round(e.f * 200), e.tarefa, e.urgente, e.alerta].join('|') : '';
    if (chave === this.chave) return;
    this.chave = chave;
    this.root.classList.toggle('show', !!e);
    document.body.classList.toggle('na-escola', !!e);
    if (!e) return;
    this.root.innerHTML = `<div class="turno-topo"><span class="esc-aula"></span>${e.alerta ? `<span class="esc-alerta">${'!'.repeat(e.alerta)}</span>` : ''}<span>${desenho('relogio')}<em></em></span></div>
      <div class="turno-tempo"><i style="width:${Math.min(100, e.f * 100)}%"></i></div>
      <div class="turno-tarefa${e.urgente ? ' urgente' : ''}">${desenho(e.icone)}<span></span></div>`;
    this.root.querySelector('.esc-aula')!.textContent = e.titulo;
    this.root.querySelector('em')!.textContent = e.resta;
    this.root.querySelector('.turno-tarefa span')!.textContent = e.tarefa;
  }
}

export interface NaFuga {
  titulo: string;
  dica: string;
  vendo: boolean;
  folego: number;
  cansado: boolean;
  /** Quanto falta para desistirem (1: sumiu). */
  some: number;
  nivel: number;
}
/** No lugar da faixa, durante a fuga: quem está vendo, o fôlego e quanto falta para sumir. */
export class TelaDaFuga {
  private root = document.createElement('div');
  private aberta = false;

  constructor() {
    this.root.className = 'turno fuga';
    this.root.innerHTML = `<div class="turno-topo"><b></b><span class="esc-alerta"></span></div><p></p><div class="fuga-barra"><span>Fôlego</span><i><u></u></i></div><div class="fuga-barra some"><span>Sumindo</span><i><u></u></i></div>`;
    document.body.appendChild(this.root);
  }
  mostra(e: NaFuga | null): void {
    if (this.aberta !== !!e) {
      this.aberta = !!e;
      this.root.classList.toggle('show', !!e);
      document.body.classList.toggle('fugindo', !!e);
    }
    if (!e) return;
    const escreve = (q: string, t: string) => { const o = this.root.querySelector(q)!; if (o.textContent !== t) o.textContent = t; };
    escreve('b', e.titulo);
    escreve('p', e.cansado ? 'Sem fôlego! Ande um pouco' : e.dica);
    escreve('.esc-alerta', '!'.repeat(Math.max(1, e.nivel)));
    this.root.classList.toggle('vendo', e.vendo);
    const [a, b] = this.root.querySelectorAll<HTMLElement>('u');
    a.style.width = `${e.folego * 100}%`;
    a.style.background = e.cansado ? '#ff7a5a' : '#5fd07a';
    b.style.width = `${e.some * 100}%`;
  }
}

export type Presenca = 'p' | 'a' | 'f' | null;
export interface NaCaderneta {
  dia: number;
  minuto: number;
  /** Presença de hoje nas seis aulas e o que fez nas três da tarde. */
  hoje: Presenca[];
  tarde: (Atividade | null)[];
  notas: Record<Materia, { certas: number; feitas: number; presencas: number; atrasos: number; faltas: number }>;
  atividades: Record<Atividade, number>;
  diasCompletos: number;
  /** Nome do nível em cada atividade, e o time e o clube do jogador. */
  niveis: Record<Atividade, string>;
  partes: (Atividade | null)[];
  /** Os cinco grupos: respeito e tarefa. */
  grupos: { nome: string; cor: string; nivel: string; f: number; tarefa: string }[];
  historia: FichaDaHistoria;
}
const MARCA: Record<string, [string, string]> = { p: ['Presente', 'bom'], a: ['Atrasado', 'medio'], f: ['Falta', 'ruim'] };

const minhaHistoria = (h: FichaDaHistoria): string =>
  `<section class="cad-historia"><p class="agora"><b>${h.titulo}</b>${h.agora}</p><h3>Coração</h3><ul>${h.amores.map((a) => `<li><b>${a.nome}<em>${a.estado}</em></b><span class="cad-barra"><u style="width:${a.f * 100}%;background:${a.cor}"></u></span>${a.susp ? `<span>Desconfiança: ${Math.round(a.susp * 100)}%</span><span class="cad-barra"><u style="width:${a.susp * 100}%;background:#c0392b"></u></span>` : ''}<span>${a.detalhe}</span></li>`).join('')}</ul>${h.feitos.length ? `<h3>O que já aconteceu</h3><ul>${h.feitos.map((f) => `<li><b>${f.nome}</b><span>${f.resumo}</span></li>`).join('')}</ul>` : ''}</section>`;

/** A caderneta do aluno: o horário de hoje e o boletim. */
export class Caderneta {
  aberta = false;
  private root = document.createElement('div');
  private fim: (() => void) | null = null;
  private desde = 0;

  constructor() {
    this.root.className = 'panel caderneta hidden';
    document.body.appendChild(this.root);
    segura(this.root);
  }

  abre(d: NaCaderneta, fim: () => void): void {
    this.aberta = true;
    this.desde = performance.now();
    this.fim = fim;
    const util = d.dia >= 1 && d.dia <= 5;
    const linha = (de: number, ate: number, nome: string, sala: string, cor: string, marca: string) =>
      `<li class="${d.minuto >= de && d.minuto < ate ? 'agora' : d.minuto >= ate ? 'foi' : ''}"><time>${hora(de)}</time><i style="background:${cor}"></i><b>${nome}</b><span>${sala}</span>${marca}</li>`;
    const manha = util
      ? GRADE[d.dia].map((m, i) => {
          const p = d.hoje[i];
          return linha(MANHA[i][0], MANHA[i][1], MATERIAS[m].nome, nomeDaSala(MATERIAS[m].sala), MATERIAS[m].cor, p ? `<em class="${MARCA[p][1]}">${MARCA[p][0]}</em>` : '');
        }).join('')
      : '';
    const tarde = util
      ? TARDE.map(([a, b], i) => {
          const q = d.tarde[i];
          return linha(a, b, q ? ATIVIDADES[q].nome : 'Esporte ou clube', q ? 'Feito' : 'Você escolhe', q ? '#2f9a55' : '#8a8f96', '');
        }).join('')
      : '';
    const notas = (Object.keys(MATERIAS) as Materia[])
      .map((m) => {
        const n = d.notas[m];
        const nota = n.feitas ? (n.certas / n.feitas) * 10 : null;
        return `<tr><th><i style="background:${MATERIAS[m].cor}"></i>${MATERIAS[m].nome}</th><td class="${nota === null ? '' : nota >= 7 ? 'bom' : nota >= 5 ? 'medio' : 'ruim'}">${nota === null ? '–' : nota.toFixed(1).replace('.', ',')}</td><td>${n.presencas}</td><td>${n.atrasos}</td><td>${n.faltas}</td></tr>`;
      })
      .join('');
    const feitas = (Object.keys(ATIVIDADES) as Atividade[])
      .filter((a) => d.atividades[a])
      .map((a) => `<li><i style="background:${d.partes.includes(a) ? '#2f9a55' : '#b9b3a2'}"></i><b>${ATIVIDADES[a].nome}</b><span>${d.niveis[a]} · ${d.atividades[a]} ${d.atividades[a] > 1 ? 'vezes' : 'vez'}</span>${d.partes.includes(a) ? `<em class="bom">${ATIVIDADES[a].esporte ? 'Seu time' : 'Seu clube'}</em>` : ''}</li>`)
      .join('');
    this.root.innerHTML = `<div class="panel-box"><div class="panel-head"><div class="panel-title">CADERNETA DO LICEU</div><button class="panel-close" aria-label="Fechar">✕</button></div>
      <div class="cad-corpo"><section><h3>${DIAS[d.dia]}</h3>${util ? `<ol>${manha}<li class="almoco${d.minuto >= 720 && d.minuto < 840 ? ' agora' : ''}"><time>12:00</time><i style="background:#e0a030"></i><b>Almoço</b><span>Cantina</span></li>${tarde}</ol>` : '<p>Hoje não tem aula. De segunda a sexta, a primeira começa às 8:05.</p>'}</section>
      <section><h3>Boletim</h3><table><thead><tr><th>Matéria</th><td>Nota</td><td title="Presenças">Pres.</td><td title="Atrasos">Atr.</td><td title="Faltas">Falt.</td></tr></thead><tbody>${notas}</tbody></table>
      <p>Dias completos: <b>${d.diasCompletos}</b></p>${feitas ? `<h3>Esportes e clubes</h3><ul class="cad-tarde">${feitas}</ul>` : ''}</section>
      <section class="cad-grupos"><h3>Grupos da escola</h3><ul>${d.grupos.map((g) => `<li><b><i style="background:${g.cor}"></i>${g.nome}</b><em>${g.nivel}</em><span class="cad-barra"><u style="width:${g.f * 100}%;background:${g.cor}"></u></span><span>${g.tarefa}</span></li>`).join('')}</ul></section>${minhaHistoria(d.historia)}</div>
      <div class="panel-foot"><button class="cad-troca">Grupos da escola</button><button class="cad-ok">Fechar</button></div></div>`;
    for (const q of ['.panel-close', '.cad-ok']) this.root.querySelector(q)!.addEventListener('click', () => this.fecha());
    // o horário e o boletim numa página, os grupos na outra
    const corpo = this.root.querySelector('.cad-corpo')!;
    const troca = this.root.querySelector<HTMLButtonElement>('.cad-troca')!;
    const paginas = ['', 'nos-grupos', 'na-historia'];
    let n = 0;
    troca.addEventListener('click', () => {
      n = (n + 1) % 3;
      corpo.className = `cad-corpo ${paginas[n]}`;
      corpo.scrollTop = 0;
      troca.textContent = ['Grupos da escola', 'Minha história', 'Horário e boletim'][n];
    });
    this.root.classList.remove('hidden');
  }

  tecla(): void {
    if (performance.now() - this.desde > 400) this.fecha();
  }
  fecha(): void {
    if (!this.aberta) return;
    this.aberta = false;
    this.root.classList.add('hidden');
    const f = this.fim;
    this.fim = null;
    f?.();
  }
}
