import { CORRETORA } from '../../imoveis/dados';

/**
 * Marcos da cidade (entrega 8): a igreja no alto do morro, o shopping em obra, o ferro-velho e o
 * píer. São feitos à mão e entram por cima do mapa: o arquivo da cidade continua o mesmo (o jogo
 * salvo depende dele) e o que muda nele está aqui, aplicado na hora de ler.
 */

/** Uma casa no arquivo do mapa: x, z, ângulo, largura, fundo, piso, base, altura, telhado, cumeeira, 4 cores, fachada, andares, sinais, sorteio. */
const REC = 18;
const T_DUAS = 1;
const F_GALPAO = 4;
const F_CEGA = 6;
const F_IGREJA = 8;

/** Medidas do jogo: x e z do meio do marco e para onde ele olha (rad). */
export const IGREJA = { x: 265.8, z: -491.3, ang: 1.4, alto: 2.1, bloco: '4,1', casa: 583 };
/** Fundo e largura da igreja (com a torre), e onde fica a porta, nas medidas dela. */
export const NAVE = { fundo: -8.6, frente: 1.6, meia: 3.4, torre: 2.6 };
export const SHOPPING = { x: 1137, z: 87, ang: Math.PI, w: 75, d: 46, bloco: '7,3', casa: 108 };
/** Quanto a entrada de vidro do shopping passa da frente do prédio. */
export const SAI_DA_ENTRADA = 3;
export const FERRO_VELHO = { x: -257, z: 273, x0: -291.6, x1: -222.2, z0: 240.4, z1: 305, portao: [266.4, 274.4], escritorio: { x: -282.2, z: 261, ang: Math.PI / 2, w: 8, d: 5 }, bloco: '2,4', casa: 1 };
/** O muro da avenida é um pouco torto: o z dele em cada x, e para onde ele olha. */
export const MURO_DA_AVENIDA = { z: (x: number) => 305.8 - (x + 291.7) * 0.0703, ang: Math.PI / 2 - 0.07 };
/** Do começo na areia até a ponta no mar: ponto, direção, comprimento e a altura do tablado sobre o mar. */
export const PIER = { x: 1811.5, z: -88.2, dx: 0.94, dz: -0.341, comp: 78, larg: 3.8, alto: 2.45 };

/** Casas que saem do mapa: quem lê as casas pula as de largura zero. */
const SAEM: Record<string, number[]> = { '4,1': [584, 585, 586, 587, 588] };

export interface BlocoDoMapa {
  casas?: number[];
  arvores?: number[];
  postes?: number[];
  fios?: number[];
  muros?: number[];
}

/** Um serviço que mudou de lugar com o marco: x e z nas medidas do mapa e a casa dele. */
export function servicoNoMarco(id: number, ox: number, oz: number): { x: number; z: number; bloco: string; casa: number } | null {
  if (id !== 51) return null;
  return { x: IGREJA.x + Math.cos(IGREJA.ang) * 11 + ox, z: IGREJA.z + Math.sin(IGREJA.ang) * 11 + oz, bloco: IGREJA.bloco, casa: IGREJA.casa };
}

/** Placas do gerador que ficaram em prédio que mudou (o marco põe a dele). */
export function placaSai(bloco: string, casa: number): boolean {
  return (bloco === '5,1' && casa === 534) || (bloco === CORRETORA.bloco && casa === CORRETORA.indice) || (bloco === SHOPPING.bloco && casa === SHOPPING.casa) || !!SAEM[bloco]?.includes(casa);
}

/** O marco que fica no lugar desta casa? */
export function marcoDaCasa(bloco: string, casa: number): boolean {
  return [IGREJA, SHOPPING, FERRO_VELHO].some((m) => m.bloco === bloco && m.casa === casa);
}

/** Muda no mapa as casas, os muros e os postes que dão lugar aos marcos (`ox`, `oz`, `y0`: do mapa para o jogo). */
export function aplicaMarcos(blocos: Record<string, BlocoDoMapa>, bloco: number, ox: number, oz: number, y0: number): void {
  const de = (key: string) => {
    const [bx, bz] = key.split(',').map(Number);
    return { b: blocos[key], X: (x: number) => Math.round((x + ox - bx * bloco) * 10), Z: (z: number) => Math.round((z + oz - bz * bloco) * 10), x: (v: number) => v / 10 + bx * bloco - ox, z: (v: number) => v / 10 + bz * bloco - oz };
  };
  const poe = (key: string, casa: number, m: { x: number; z: number; ang: number; w: number; d: number }, muda: (r: number[], k: number) => void) => {
    const q = de(key);
    const r = q.b?.casas;
    if (!r) return;
    const k = casa * REC;
    r[k] = q.X(m.x);
    r[k + 1] = q.Z(m.z);
    r[k + 2] = Math.round(m.ang * 1000);
    r[k + 3] = Math.round(m.w * 10);
    r[k + 4] = Math.round(m.d * 10);
    muda(r, k);
  };
  // a igreja sobe para a volta do alto do morro, com a frente da torre no lugar da porta
  const velha = blocos['5,1']?.casas;
  {
    const { x, z, ang, alto } = IGREJA;
    const meio = (NAVE.fundo + NAVE.torre) / 2;
    const chao = Math.round((37.65 + y0) * 100);
    poe(IGREJA.bloco, IGREJA.casa, { x: x + Math.cos(ang) * meio, z: z + Math.sin(ang) * meio, ang, w: NAVE.meia * 2, d: NAVE.torre - NAVE.fundo }, (r, k) => {
      if (velha) for (let i = 10; i < REC; i++) r[k + i] = velha[534 * REC + i];
      r[k + 5] = chao + alto * 100;
      r[k + 6] = chao - 40;
      r[k + 7] = 620;
      r[k + 8] = T_DUAS;
      r[k + 9] = 210;
      r[k + 14] = F_IGREJA;
      r[k + 15] = 1;
    });
    for (const [key, casas] of Object.entries(SAEM)) for (const c of casas) if (blocos[key]?.casas) blocos[key].casas![c * REC + 3] = 0;
    // o prédio antigo dela, perto do anel, vira o salão comunitário
    if (velha) {
      velha[534 * REC + 7] = 520;
      velha[534 * REC + 14] = F_GALPAO;
    }
    // muros e postes que ficavam no meio da volta
    const q = de(IGREJA.bloco);
    const dentro = (px: number, pz: number) => {
      const [ex, ez] = [px - x, pz - z];
      const [u, v] = [Math.cos(ang) * ex + Math.sin(ang) * ez, -Math.sin(ang) * ex + Math.cos(ang) * ez];
      return (u / 13.6) ** 2 + (v / 8.2) ** 2 < 1;
    };
    tira(q.b, 7, (r, k) => dentro(q.x((r[k] + r[k + 2]) / 2), q.z((r[k + 1] + r[k + 3]) / 2)));
    // os postes vão para a beira da rua, com os fios deles
    const [c, s] = [Math.cos(ang), Math.sin(ang)];
    const ps = q.b?.postes ?? [];
    for (let k = 0; k + 4 <= ps.length; k += 4) {
      const [px, pz] = [ps[k], ps[k + 1]];
      if (!dentro(q.x(px), q.z(pz))) continue;
      const [ex, ez] = [q.x(px) - x, q.z(pz) - z];
      const u = c * ex + s * ez;
      const v = Math.sign(-s * ex + c * ez) * 7.0;
      [ps[k], ps[k + 1]] = [q.X(x + c * u - s * v), q.Z(z + s * u + c * v)];
      const fs = q.b?.fios ?? [];
      for (let i = 0; i + 5 <= fs.length; i += 5) for (const j of [i, i + 2]) if (Math.hypot(fs[j] - px, fs[j + 1] - pz) < 16) [fs[j], fs[j + 1]] = [fs[j] + ps[k] - px, fs[j + 1] + ps[k + 1] - pz];
    }
  }
  // o shopping recua para caber o estacionamento na frente
  poe(SHOPPING.bloco, SHOPPING.casa, SHOPPING, () => {});
  // o ferro-velho: o escritório vai para a beira do portão e o muro abre para os caminhões
  {
    const { escritorio, portao, x0 } = FERRO_VELHO;
    poe(FERRO_VELHO.bloco, FERRO_VELHO.casa, escritorio, (r, k) => { r[k + 14] = F_CEGA; });
    const q = de(FERRO_VELHO.bloco);
    const ms = q.b?.muros;
    if (ms) {
      const novo: number[] = [];
      for (let k = 0; k + 7 <= ms.length; k += 7) {
        const [ax, az, bx, bz] = [q.x(ms[k]), q.z(ms[k + 1]), q.x(ms[k + 2]), q.z(ms[k + 3])];
        const [a, b] = [Math.min(az, bz), Math.max(az, bz)];
        if (Math.abs(ax - x0) > 1.2 || Math.abs(bx - x0) > 1.2 || b <= portao[0] || a >= portao[1]) {
          novo.push(...ms.slice(k, k + 7));
          continue;
        }
        const resto = ms.slice(k + 4, k + 7);
        if (a < portao[0] - 0.2) novo.push(ms[k], q.Z(a), ms[k + 2], q.Z(portao[0]), ...resto);
        if (b > portao[1] + 0.2) novo.push(ms[k], q.Z(portao[1]), ms[k + 2], q.Z(b), ...resto);
      }
      q.b.muros = novo;
    }
  }
}

function tira(b: BlocoDoMapa | undefined, rec: number, sai: (r: number[], k: number) => boolean): void {
  if (!b?.muros) return;
  const fica: number[] = [];
  for (let k = 0; k + rec <= b.muros.length; k += rec) if (!sai(b.muros, k)) fica.push(...b.muros.slice(k, k + rec));
  b.muros = fica;
}
