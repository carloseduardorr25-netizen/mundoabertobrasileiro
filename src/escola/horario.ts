import type { Id } from './planta';

export type Materia = 'portugues' | 'matematica' | 'historia' | 'geografia' | 'quimica' | 'fisica' | 'biologia' | 'ingles' | 'artes';
export type Atividade = 'futebol' | 'volei' | 'basquete' | 'natacao' | 'luta' | 'livro' | 'ciencia';

export const MATERIAS: Record<Materia, { nome: string; sala: Id; prof: string; mulher: boolean; cor: string }> = {
  portugues: { nome: 'Português', sala: 'sala1', prof: 'Professora Graça', mulher: true, cor: '#4a7fb0' },
  ingles: { nome: 'Inglês', sala: 'sala1', prof: 'Professora Sílvia', mulher: true, cor: '#2f9a8a' },
  matematica: { nome: 'Matemática', sala: 'sala2', prof: 'Professor Aderbal', mulher: false, cor: '#b5653c' },
  historia: { nome: 'História', sala: 'sala3', prof: 'Professor Tarcísio', mulher: false, cor: '#8a6a2a' },
  geografia: { nome: 'Geografia', sala: 'sala3', prof: 'Professora Ivone', mulher: true, cor: '#5f8f3a' },
  artes: { nome: 'Artes', sala: 'sala4', prof: 'Professora Violeta', mulher: true, cor: '#a0629a' },
  quimica: { nome: 'Química', sala: 'lab', prof: 'Professor Nilo', mulher: false, cor: '#4a95a0' },
  fisica: { nome: 'Física', sala: 'lab', prof: 'Professor Otacílio', mulher: false, cor: '#5a5aa8' },
  biologia: { nome: 'Biologia', sala: 'lab', prof: 'Professora Rosana', mulher: true, cor: '#3f8f4a' },
};
export const NOMES_DAS_MATERIAS = Object.keys(MATERIAS) as Materia[];

export const ATIVIDADES: Record<Atividade, { nome: string; sala: Id; esporte: boolean; faz: string }> = {
  futebol: { nome: 'Futebol', sala: 'quadra', esporte: true, faz: 'Jogar futebol' },
  volei: { nome: 'Vôlei', sala: 'quadra', esporte: true, faz: 'Jogar vôlei' },
  basquete: { nome: 'Basquete', sala: 'quadra', esporte: true, faz: 'Jogar basquete' },
  natacao: { nome: 'Natação', sala: 'piscina', esporte: true, faz: 'Treinar natação' },
  luta: { nome: 'Luta (caratê e capoeira)', sala: 'luta', esporte: true, faz: 'Treinar luta' },
  livro: { nome: 'Clube do Livro', sala: 'biblioteca', esporte: false, faz: 'Participar do Clube do Livro' },
  ciencia: { nome: 'Clube de Ciência', sala: 'lab', esporte: false, faz: 'Participar do Clube de Ciência' },
};

/** As seis aulas da manhã, de segunda (1) a sexta (5). Duas seguidas são sempre em salas diferentes. */
export const GRADE: Record<number, Materia[]> = {
  1: ['matematica', 'portugues', 'historia', 'biologia', 'ingles', 'geografia'],
  2: ['portugues', 'quimica', 'matematica', 'artes', 'fisica', 'historia'],
  3: ['geografia', 'matematica', 'portugues', 'biologia', 'ingles', 'quimica'],
  4: ['fisica', 'historia', 'matematica', 'portugues', 'geografia', 'artes'],
  5: ['ingles', 'biologia', 'matematica', 'quimica', 'portugues', 'artes'],
};

const m = (h: number, min: number) => h * 60 + min;
/** Começo e fim de cada aula, em minutos do dia: 35 minutos, com 5 de intervalo. */
export const MANHA: [number, number][] = Array.from({ length: 6 }, (_, i) => [m(8, 5) + i * 40, m(8, 40) + i * 40]);
export const TARDE: [number, number][] = Array.from({ length: 3 }, (_, i) => [m(14, 5) + i * 40, m(14, 40) + i * 40]);
export const SINO = m(8, 0);
export const ALMOCO: [number, number] = [m(12, 0), m(14, 0)];
export const SAIDA = m(16, 0);
/** Quem senta depois disso chegou atrasado (minutos da aula). */
export const TOLERANCIA = 10;

export type Fase = 'fora' | 'cedo' | 'chamada' | 'aula' | 'intervalo' | 'almoco' | 'atividade' | 'troca' | 'saida';
export interface Agora {
  fase: Fase;
  /** Qual aula da manhã ou atividade da tarde (a de agora, ou a próxima no intervalo). */
  n: number;
  /** Quando esta fase começou e acaba, em minutos do dia. */
  de: number;
  ate: number;
}

/** O que está acontecendo na escola nesta hora. */
export function agora(diaDaSemana: number, minuto: number): Agora {
  const a = (fase: Fase, n: number, de: number, ate: number): Agora => ({ fase, n, de, ate });
  if (diaDaSemana < 1 || diaDaSemana > 5 || minuto < m(6, 30) || minuto >= m(17, 0)) return a('fora', 0, 0, 0);
  if (minuto < SINO) return a('cedo', 0, m(6, 30), SINO);
  if (minuto < MANHA[0][0]) return a('chamada', 0, SINO, MANHA[0][0]);
  for (let i = 0; i < 6; i++) {
    if (minuto < MANHA[i][1]) return minuto < MANHA[i][0] ? a('intervalo', i, MANHA[i - 1][1], MANHA[i][0]) : a('aula', i, ...MANHA[i]);
  }
  if (minuto < ALMOCO[1]) return a('almoco', 0, ...ALMOCO);
  for (let i = 0; i < 3; i++) {
    if (minuto < TARDE[i][1]) return minuto < TARDE[i][0] ? a('troca', i, i ? TARDE[i - 1][1] : ALMOCO[1], TARDE[i][0]) : a('atividade', i, ...TARDE[i]);
  }
  return a('saida', 0, SAIDA, m(17, 0));
}

export const hora = (min: number): string => `${Math.floor(min / 60)}:${String(Math.floor(min % 60)).padStart(2, '0')}`;
export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
