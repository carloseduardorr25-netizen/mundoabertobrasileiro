import type { Look } from './CharacterModel';
import type { Forma } from './corpo';
import type { Pintura } from './roupa';

/** O corpo que combina com a pessoa e a roupa dela. */
export function formaDe(look: Look): Forma {
  const o = look.outfit;
  const mulher = !!look.mulher;
  return {
    mulher,
    barriga: !!look.belly,
    saia: !!o.saia,
    calca: !!o.calca && !o.saia,
    tenis: !!o.tenis,
    manga: !o.shirtless && o.estampa !== 'regata',
    cabeca: o.cap && (o.touca || !look.semBone) ? (o.touca ? 'touca' : 'bone') : mulher ? (look.solto ? 'solto' : 'coque') : 'curto',
  };
}

/** O que pintar na imagem do rosto e da roupa. */
export function pinturaDe(look: Look): Pintura {
  const o = look.outfit;
  return {
    pele: look.skin,
    cabelo: look.hair,
    corte: look.corte,
    mulher: !!look.mulher,
    bigode: !!look.mustache,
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
    chinelo: o.touca ? (o.sandal ?? '#1d1d1d') : (look.calcado ?? o.sandal ?? '#f2d21b'),
  };
}
