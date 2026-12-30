import type { Look } from './CharacterModel';
import { VOLUME, type Forma } from './corpo';
import type { Pintura } from './roupa';

/** O corpo que combina com a pessoa e a roupa dela. */
export function formaDe(look: Look): Forma {
  const o = look.outfit;
  const mulher = !!look.mulher;
  return {
    mulher,
    fino: look.fino,
    nu: look.fino ? !!o.shirtless : undefined,
    rente: look.fino ? look.corte === 'raspado' || look.corte === 'trancas' : undefined,
    barriga: !!look.belly,
    saia: !!o.saia,
    calca: !!o.calca && !o.saia,
    tenis: !!o.tenis,
    manga: !o.shirtless && o.estampa !== 'regata',
    gola: !!o.gola,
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
    fino: !!look.fino,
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
    manga: !o.shirtless && o.estampa !== 'regata',
    saia: !!o.saia,
    calca: !!o.calca && !o.saia,
    bone: o.cap,
    chinelo: o.touca ? (o.sandal ?? '#1d1d1d') : ((o.pecas ? undefined : look.calcado) ?? o.sandal ?? '#f2d21b'),
  };
}
