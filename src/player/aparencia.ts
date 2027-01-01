import type { Look } from './CharacterModel';
import { VOLUME, type Cabelo, type Forma, type Porte } from './corpo';
import type { Pintura } from './roupa';

/** Um número que é sempre o mesmo para a mesma pessoa (a roupa pode mudar). */
function semente(l: Look): number {
  let h = 17;
  for (const c of `${l.skin}${l.hair}${l.mulher ? 1 : 0}${l.corte ?? ''}${l.barba ?? ''}${l.solto ? 1 : 0}${l.idosa ? 1 : 0}`) h = (h * 33 + c.charCodeAt(0)) % 99991;
  return h;
}
const SOLTO: Cabelo[] = ['liso', 'ondulado', 'cacheado', 'chanel'];
/** O jeito do corpo, do rosto e do cabelo desta pessoa. */
export function porteDe(l: Look): Porte {
  const s = semente(l);
  const cabelo = l.mulher ? (l.cabelo ?? (l.solto ? SOLTO[s % 4] : l.idosa ? (['coque', 'curto', 'chanel'] as const)[s % 3] : s % 2 ? 'rabo' : 'coque')) : undefined;
  return {
    corpo: l.corpo ?? (l.belly ? 'gordo' : l.mulher || l.idosa ? (s % 5 === 0 ? 'magro' : 'normal') : (['normal', 'magro', 'normal', 'forte'] as const)[s % 4]),
    rosto: l.rosto ?? (s >> 2) % 6,
    velho: !!l.idosa,
    cabelo,
  };
}

/** O corpo que combina com a pessoa e a roupa dela. */
export function formaDe(look: Look): Forma {
  const o = look.outfit;
  const mulher = !!look.mulher;
  const gente = look.fino ? undefined : porteDe(look);
  return {
    mulher,
    fino: look.fino,
    massa: look.fino && look.massa ? [...look.massa] : undefined,
    gente,
    nu: !!o.shirtless,
    rente: look.corte === 'raspado' || look.corte === 'trancas' || look.corte === 'careca',
    barriga: !!look.belly,
    saia: !!o.saia,
    calca: !!o.calca && !o.saia,
    curta: mulher && !look.idosa && !o.calca && !o.saia,
    tenis: !!o.tenis,
    manga: !o.shirtless && o.estampa !== 'regata',
    gola: !!o.gola || (!!gente && !o.shirtless && (o.estampa === 'botoes' || o.estampa === 'polo')),
    aberto: !!o.pecas && !!o.calca && !o.tenis,
    meia: !!o.sola,
    barba: look.barba === 'cheia' || look.barba === 'cavanhaque' ? look.barba : undefined,
    corte: (!o.cap || (look.semBone && !o.touca)) && !mulher && look.corte && VOLUME.has(look.corte) ? look.corte : undefined,
    cabeca: o.cap && (o.touca || !look.semBone) ? (o.touca ? 'touca' : (o.chapeu ?? 'bone')) : mulher ? (look.solto ? 'solto' : 'coque') : 'curto',
  };
}

/** O que pintar na imagem do rosto e da roupa. */
export function pinturaDe(look: Look): Pintura {
  const o = look.outfit;
  return {
    pele: look.skin,
    eu: !!look.fino,
    jeito: look.fino ? 0 : semente(look),
    risco: !!look.risco,
    cabelo: look.hair,
    corte: look.corte,
    mechas: look.mechas || look.corte === 'luzes',
    barba: look.barba,
    fio: look.fio,
    mulher: !!look.mulher,
    bigode: !!look.mustache || look.barba === 'cheia' || look.barba === 'cavanhaque',
    pano: o.pano,
    sola: o.sola,
    idosa: !!look.idosa,
    camisa: o.shirt,
    detalhe: o.stripe,
    baixo: o.shorts,
    estampa: o.shirtless ? 'pele' : (o.estampa ?? 'faixa'),
    numero: o.numero ?? '',
    peito: o.peito ?? 'REAL',
    manga: !o.shirtless && o.estampa !== 'regata',
    saia: !!o.saia,
    comprida: !!look.idosa,
    curta: !!look.mulher && !look.idosa && !o.calca && !o.saia,
    calca: !!o.calca && !o.saia,
    fechado: !!o.tenis || (!!o.calca && !o.saia && !(o.pecas && !o.tenis)),
    bone: o.cap,
    chinelo: o.touca ? (o.sandal ?? '#1d1d1d') : ((o.pecas ? undefined : look.calcado) ?? o.sandal ?? '#f2d21b'),
  };
}
