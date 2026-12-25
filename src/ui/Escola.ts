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
    const chave = e ? [e.titulo, e.resta, Math.round(e.f * 200), e.tarefa, e.urgente].join('|') : '';
    if (chave === this.chave) return;
    this.chave = chave;
    this.root.classList.toggle('show', !!e);
    document.body.classList.toggle('na-escola', !!e);
    if (!e) return;
    this.root.innerHTML = `<div class="turno-topo"><span class="esc-aula"></span><span>${desenho('relogio')}<em></em></span></div>
      <div class="turno-tempo"><i style="width:${Math.min(100, e.f * 100)}%"></i></div>
      <div class="turno-tarefa${e.urgente ? ' urgente' : ''}">${desenho(e.icone)}<span></span></div>`;
    this.root.querySelector('.esc-aula')!.textContent = e.titulo;
    this.root.querySelector('em')!.textContent = e.resta;
    this.root.querySelector('.turno-tarefa span')!.textContent = e.tarefa;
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
}
const MARCA: Record<string, [string, string]> = { p: ['Presente', 'bom'], a: ['Atrasado', 'medio'], f: ['Falta', 'ruim'] };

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
      <p>Dias completos: <b>${d.diasCompletos}</b></p>${feitas ? `<h3>Esportes e clubes</h3><ul class="cad-tarde">${feitas}</ul>` : ''}</section></div>
      <div class="panel-foot"><button class="cad-ok">Fechar</button></div></div>`;
    for (const q of ['.panel-close', '.cad-ok']) this.root.querySelector(q)!.addEventListener('click', () => this.fecha());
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
