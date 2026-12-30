import { freguesLook } from '../world/comercio/gente';
import type { Look, Outfit } from '../player/CharacterModel';
import type { Atividade } from './horario';

/** A farda do Liceu: camisa branca com faixa verde e calça jeans. */
export const FARDA: Outfit = { name: 'Farda do Liceu', shirt: '#f7f7f2', stripe: '#1f8f5a', shorts: '#2f4a78', cap: null, sandal: '#e9ecee', estampa: 'faixa', calca: true, pano: 'jeans' };

export interface Gente {
  id: string;
  nome: string;
  jeito: 'moça' | 'rapaz' | 'senhora' | 'senhor';
  /** Turma: 3 é a do jogador, 2 é a outra; 0 trabalha na escola. */
  turma: 0 | 2 | 3;
  look?: Partial<Look>;
  roupa?: Partial<Outfit>;
  oculos?: boolean;
  /** O que faz de tarde (nada: fica no pátio). */
  tarde?: Atividade;
  /** Tem falas só dela em escola.json. */
  falas?: boolean;
}

const social = (camisa: string, faixa = '#ffffff', saia = false): Partial<Outfit> => ({ shirt: camisa, stripe: faixa, estampa: 'botoes', shorts: '#2b2f3a', cap: null, sandal: '#2a1a10', calca: !saia, saia });

/** Todos têm 18 anos ou mais: é a turma do último ano e a do supletivo da manhã. */
export const ALUNOS: Gente[] = [
  { id: 'livia', nome: 'Lívia', jeito: 'moça', turma: 3, tarde: 'volei', falas: true, look: { skin: '#a06a44', hair: '#17110d', solto: true, cabelo: 'ondulado', corpo: 'normal', rosto: 5, belly: false } },
  { id: 'beatriz', nome: 'Beatriz', jeito: 'moça', turma: 3, tarde: 'livro', falas: true, look: { skin: '#dba77f', hair: '#7a3a1a', solto: true, cabelo: 'cacheado', corpo: 'magro', rosto: 0, belly: false }, roupa: { saia: true, calca: false, shorts: '#26406e' } },
  { id: 'rita', nome: 'Rita', jeito: 'moça', turma: 3, falas: true, oculos: true, look: { skin: '#b9845a', hair: '#2b1a10', solto: false, cabelo: 'rabo', rosto: 4, belly: true }, roupa: { shorts: '#5a5348' } },
  { id: 'tonhao', nome: 'Tonhão', jeito: 'rapaz', turma: 3, tarde: 'luta', falas: true, look: { skin: '#8a5a3b', hair: '#0f0c0a', corpo: 'forte', rosto: 2, belly: false, corte: 'raspado' }, roupa: { shorts: '#1d1d1f' } },
  { id: 'dudu', nome: 'Dudu', jeito: 'rapaz', turma: 3, tarde: 'ciencia', falas: true, look: { skin: '#6b4430', hair: '#0f0c0a', corpo: 'magro', rosto: 4, corte: 'cacheado', belly: false }, roupa: { cap: '#1f8f5a' } },
  { id: 'carla', nome: 'Carla', jeito: 'moça', turma: 3, tarde: 'volei' },
  { id: 'wesley', nome: 'Wesley', jeito: 'rapaz', turma: 3, tarde: 'futebol' },
  { id: 'jessica', nome: 'Jéssica', jeito: 'moça', turma: 3, tarde: 'livro' },
  { id: 'renan', nome: 'Renan', jeito: 'rapaz', turma: 3, tarde: 'natacao', look: { corte: 'luzes' } },
  { id: 'patricia', nome: 'Patrícia', jeito: 'moça', turma: 3, tarde: 'ciencia', oculos: true },
  { id: 'fabinho', nome: 'Fabinho', jeito: 'rapaz', turma: 3, tarde: 'luta', look: { belly: false } },
  { id: 'marcos', nome: 'Marcos', jeito: 'rapaz', turma: 2, tarde: 'futebol' },
  { id: 'aline', nome: 'Aline', jeito: 'moça', turma: 2, tarde: 'volei' },
  { id: 'tiago', nome: 'Tiago', jeito: 'rapaz', turma: 2, tarde: 'natacao' },
  { id: 'bruna', nome: 'Bruna', jeito: 'moça', turma: 2, tarde: 'natacao', look: { solto: false, cabelo: 'rabo', rosto: 3 } },
  { id: 'diego', nome: 'Diego', jeito: 'rapaz', turma: 2, tarde: 'luta' },
  { id: 'keila', nome: 'Keila', jeito: 'moça', turma: 2, tarde: 'livro' },
  { id: 'igor', nome: 'Igor', jeito: 'rapaz', turma: 2, tarde: 'futebol' },
  { id: 'simone', nome: 'Simone', jeito: 'moça', turma: 2, tarde: 'ciencia' },
];

/** Quem trabalha na escola (os professores das matérias vêm de `horario.ts`, pelo nome). */
export const FUNCIONARIOS: Gente[] = [
  { id: 'graca', nome: 'Professora Graça', jeito: 'senhora', turma: 0, oculos: true, roupa: { shirt: '#c25a7a', saia: true, estampa: 'flores', shorts: '#c25a7a' } },
  { id: 'silvia', nome: 'Professora Sílvia', jeito: 'moça', turma: 0, roupa: social('#2f9a8a') },
  { id: 'aderbal', nome: 'Professor Aderbal', jeito: 'senhor', turma: 0, look: { mustache: true, belly: true }, roupa: social('#e8dcc0', '#8a5a2a') },
  { id: 'tarcisio', nome: 'Professor Tarcísio', jeito: 'senhor', turma: 0, look: { mustache: false }, roupa: social('#9cc3e6') },
  { id: 'ivone', nome: 'Professora Ivone', jeito: 'senhora', turma: 0, roupa: social('#7a9a4a', '#ffffff', true) },
  { id: 'violeta', nome: 'Professora Violeta', jeito: 'moça', turma: 0, look: { hair: '#7a2f4a', solto: true }, roupa: { shirt: '#8a4aa0', stripe: '#f2c12e', estampa: 'flores', saia: true, shorts: '#4a2f6a' } },
  { id: 'nilo', nome: 'Professor Nilo', jeito: 'senhor', turma: 0, oculos: true, roupa: { shirt: '#ffffff', stripe: '#4a95a0', estampa: 'botoes', shorts: '#f1f3f1', cap: null, calca: true, sandal: '#2a1a10' } },
  { id: 'otacilio', nome: 'Professor Otacílio', jeito: 'senhor', turma: 0, look: { corte: 'raspado' }, roupa: social('#cfd4e8', '#5a5aa8') },
  { id: 'rosana', nome: 'Professora Rosana', jeito: 'moça', turma: 0, roupa: { shirt: '#ffffff', stripe: '#3f8f4a', estampa: 'botoes', shorts: '#2f4a3a', calca: true, saia: false } },
  { id: 'marta', nome: 'Diretora Marta', jeito: 'senhora', turma: 0, look: { hair: '#4a4642', solto: false, cabelo: 'coque', rosto: 3 }, roupa: social('#7a1f2a', '#f2d27a', true) },
  { id: 'osvaldo', nome: 'Seu Osvaldo', jeito: 'senhor', turma: 0, look: { mustache: true, belly: true, corte: 'raspado' }, roupa: { shirt: '#5a6a72', stripe: '#ffffff', estampa: 'botoes', shorts: '#23272b', cap: '#23272b', calca: true, sandal: '#1d1d1d' } },
  { id: 'neide', nome: 'Dona Neide', jeito: 'senhora', turma: 0, look: { belly: true }, roupa: { shirt: '#f7f7f2', stripe: '#e0a030', estampa: 'avental', touca: true, cap: '#ffffff', shorts: '#2f6fa8', saia: true } },
  { id: 'celia', nome: 'Dona Célia', jeito: 'senhora', turma: 0, oculos: true, roupa: { shirt: '#d8c49a', stripe: '#7a4a3a', estampa: 'flores', saia: true, shorts: '#7a4a3a' } },
  { id: 'valdir', nome: 'Professor Valdir', jeito: 'rapaz', turma: 0, look: { skin: '#8a5a3b', corpo: 'forte', rosto: 1, barba: 'cavanhaque' }, roupa: { shirt: '#f2c12e', stripe: '#1f4f3f', estampa: 'faixa', shorts: '#1f4f3f', cap: '#1f4f3f', saia: false, sandal: '#ffffff' } },
  { id: 'lena', nome: 'Professora Lena', jeito: 'moça', turma: 0, look: { solto: false, cabelo: 'rabo', corpo: 'magro', rosto: 5 }, roupa: { shirt: '#2f86c0', stripe: '#ffffff', estampa: 'regata', shorts: '#1f4f8a', saia: false } },
  { id: 'bezerra', nome: 'Mestre Bezerra', jeito: 'senhor', turma: 0, look: { skin: '#6b4430', corte: 'careca', corpo: 'forte', rosto: 1, barba: 'cavanhaque', mustache: false, belly: false }, roupa: { shirt: '#ffffff', stripe: '#1d1d1f', estampa: 'faixa', shorts: '#ffffff', calca: true, cap: null } },
];

/** Quem recebe os alunos em cada atividade da tarde. */
export const MESTRES: Record<Atividade, string> = { futebol: 'valdir', volei: 'valdir', basquete: 'valdir', natacao: 'lena', luta: 'bezerra', livro: 'celia', ciencia: 'nilo' };

export function lookDe(g: Gente): Look {
  const l = freguesLook({ nome: g.nome, jeito: g.jeito });
  Object.assign(l, g.look);
  l.outfit = g.turma ? { ...FARDA, ...g.roupa } : { ...l.outfit, cap: null, saia: false, ...g.roupa, name: g.nome };
  return l;
}
/** A roupa do esporte: camisa sem manga da quadra, calção de banho ou quimono. */
export function roupaDoEsporte(g: Gente, a: Atividade): Outfit | null {
  const mulher = g.jeito === 'moça';
  const base = { name: 'esporte', cap: null, sandal: '#f2f2ee' };
  if (a === 'futebol' || a === 'volei' || a === 'basquete') return { ...base, tenis: true, shirt: g.turma === 3 ? '#1f8f5a' : '#f2c12e', stripe: '#ffffff', shorts: '#f2f2ee', estampa: 'time', numero: String(2 + (g.nome.length * 3 + g.id.charCodeAt(1)) % 17) };
  if (a === 'natacao') return mulher ? { ...base, shirt: '#1f4f8a', stripe: '#ffffff', shorts: '#1f4f8a', estampa: 'regata' } : { ...base, shirt: '#b07a52', stripe: '#b07a52', shorts: '#1f4f8a', shirtless: true };
  if (a === 'luta') return { ...base, shirt: '#fbfbf7', stripe: g.id === 'tonhao' ? '#1d1d1f' : '#e0a030', shorts: '#fbfbf7', calca: true, estampa: 'faixa' };
  return null;
}
