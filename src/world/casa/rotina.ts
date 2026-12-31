import * as THREE from 'three';
import { BOCA } from '../../comer/Gesto';
import { Mao } from '../../comer/Mao';
import type { PropCtx } from '../../interaction/props';
import type { CharacterModel, Outfit } from '../../player/CharacterModel';
import type { CenaDoCorpo } from '../../vehicles/embarque';
import { meu } from '../../visual/pecas';

const V = THREE.Vector3;
const v = (x = 0, y = 0, z = 0) => new V(x, y, z);
const suave = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);

/** Uma coisa que se faz em pé, parado no lugar, por uns segundos (banho, dentes, roupa). Andar interrompe. */
export interface Rotina {
  /** Pés e para onde olha. */
  pe: THREE.Vector3;
  olha: number;
  sai: THREE.Vector3;
  dura: number;
  /** O nome do botão para parar antes. */
  para: string;
  /** Mexe no corpo, já em pé e parado. */
  corpo: (look: CharacterModel, t: number, dt: number) => void;
  /** Um quadro do jogo (barulho, água). */
  passa?: (t: number) => void;
  /** Acabou inteira, ou parou no meio. */
  fim: (inteira: boolean) => void;
}

export function faz(ctx: PropCtx, r: Rotina): void {
  const { player } = ctx;
  let t = 0;
  let dt = 0;
  let inteira = false;
  let acabou = false;
  const cena: CenaDoCorpo = {
    poe: (root, modelo, look) => {
      root.position.copy(r.pe);
      modelo.position.set(0, 0, 0);
      modelo.rotation.set(0, r.olha, 0);
      look.pose('rotina', dt, () => look.idle(t));
      r.corpo(look, t, dt);
      dt = 0;
    },
    mira: () => r.pe.clone().setY(r.pe.y + 1.25),
  };
  const tira = ctx.ix.onUpdate((d) => {
    if (acabou || player.anchor !== ancora) return;
    dt += d;
    t += d;
    r.passa?.(t);
    if (t < r.dura) return;
    inteira = true;
    player.standUp();
  });
  const it = { name: '', pos: r.pe, actions: () => [{ label: r.para, run: () => player.standUp() }] };
  const ancora = {
    kind: 'sit' as const, pos: r.pe, yaw: r.olha, exit: r.sai, cena: () => cena,
    onExit: () => {
      acabou = true;
      tira();
      if (ctx.ix.locked === it) ctx.ix.locked = null;
      r.fim(inteira);
    },
  };
  player.takePose(ancora);
  ctx.ix.locked = it;
}

// ------------------------------------------------------------------ banho

/** Roupa de banho: bermuda de tactel e pé no chão. */
const DE_BANHO: Outfit = { name: 'Roupa de banho', shirt: '#b07a52', stripe: '#b07a52', shorts: '#1f5fae', cap: null, shirtless: true, pano: 'tactel', sandal: '#b07a52' };

const branca = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#5a6066' });
const bolha = new THREE.IcosahedronGeometry(1, 1);
/** Um punhado de espuma em volta de uma bola: `raios` nas medidas do osso ou do corpo. */
function espuma(n: number, centro: THREE.Vector3, raios: [number, number, number], de: number, ate: number, tam = 0.013): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(bolha, branca, n);
  const q = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    // (fora de ordem: com metade das bolhas já fica tudo coberto por igual)
    const j = (i * 37) % n;
    const y = de + ((j + 0.5) / n) * (ate - de);
    const a = j * 2.39996;
    const r = Math.sqrt(1 - y * y);
    q.position.set(Math.cos(a) * r * raios[0], y * raios[1], Math.sin(a) * r * raios[2]).add(centro);
    q.scale.setScalar(tam * (0.75 + ((i * 7) % 5) * 0.2));
    q.updateMatrix();
    m.setMatrixAt(i, q.matrix);
  }
  m.frustumCulled = false;
  return m;
}

/** Tomar banho: troca para a roupa de banho, ensaboa a cabeça e o corpo e enxágua. */
export function banho(ctx: PropCtx, pe: THREE.Vector3, olha: number, sai: THREE.Vector3, agua: (liga: boolean) => void, limpou: () => void): void {
  const { look } = ctx.player;
  const roupa = meu.prova?.roupa ?? look.outfit;
  look.setOutfit(DE_BANHO);
  meu.noBanho = roupa;
  const naCabeca = espuma(90, v(0, 0.17, -0.005), [0.09, 0.115, 0.106], 0.05, 1);
  const noPeito = espuma(110, v(0, 1.29, 0.012), [0.178, 0.22, 0.128], -0.85, 0.8, 0.011);
  look.head.add(naCabeca);
  look.group.add(noPeito);
  naCabeca.visible = noPeito.visible = false;
  const sabao = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.028, 0.05), new THREE.MeshLambertMaterial({ color: '#f2a8c0' }));
  look.group.add(sabao);
  agua(true);
  faz(ctx, {
    pe, olha, sai, dura: 11.5, para: 'Terminar o banho',
    corpo: (q, t) => {
      const s = Math.sin(t * 9);
      const c = Math.cos(t * 9);
      // a cabeça primeiro, depois o peito e o braço com o sabonete, e no fim o enxágue de rosto para cima
      const cabeca = suave(0.3, 0.9, t) * (1 - suave(4.0, 4.6, t));
      const corpo = suave(4.2, 4.8, t) * (1 - suave(8.0, 8.6, t));
      const enxagua = suave(8.3, 9.0, t) * (1 - suave(10.9, 11.5, t));
      q.head.rotation.set(0.24 * cabeca - 0.34 * enxagua, 0, 0.05 * s * cabeca);
      q.spine.rotation.x += 0.05 * cabeca - 0.05 * enxagua;
      if (cabeca > 0) q.pega([0.085 + 0.02 * s, 1.72 + 0.025 * c, 0.03 + 0.05 * c], [-0.085 - 0.02 * c, 1.72 + 0.025 * s, 0.03 + 0.05 * s], cabeca);
      if (corpo > 0) {
        const braco = t > 6.4;
        q.pega(braco ? [0.3, 1.16, 0.34] : [0.06 + 0.03 * s, 1.2 + 0.05 * c, 0.17], braco ? [0.24 + 0.05 * s, 1.2 - 0.03 * s, 0.31 + 0.03 * s] : [-0.05 + 0.08 * s, 1.3 + 0.09 * c, 0.175], corpo);
      }
      if (enxagua > 0) q.pega([0.085, 1.66 + 0.05 * s, 0.13], [-0.085, 1.66 + 0.05 * c, 0.13], enxagua);
      sabao.visible = corpo > 0.4;
      if (sabao.visible) sabao.position.copy(q.group.worldToLocal(q.palma('direita'))).add(v(0.02, -0.02, 0.02));
      naCabeca.visible = t > 1.4 && t < 9.4;
      naCabeca.count = Math.round(90 * Math.min(suave(1.2, 3.4, t), 1 - suave(8.4, 9.4, t)));
      noPeito.visible = t > 5 && t < 10;
      noPeito.count = Math.round(110 * Math.min(suave(4.8, 7.4, t), 1 - suave(8.8, 10, t)));
    },
    fim: (inteira) => {
      for (const m of [naCabeca, noPeito]) m.removeFromParent(), m.dispose();
      sabao.removeFromParent();
      agua(false);
      meu.noBanho = null;
      look.setOutfit(roupa);
      if (inteira) limpou();
      else ctx.hud.toast('Banho de gato! Você saiu no meio.');
    },
  });
}

// ------------------------------------------------------------------ pia

/** A escova: o cabo no eixo x, com as cerdas na ponta. */
function novaEscova(): THREE.Group {
  const g = new THREE.Group();
  const cabo = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.007, 0.011).translate(-0.085, 0, 0), new THREE.MeshLambertMaterial({ color: '#e0443a' }));
  const cerda = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.011).translate(-0.014, 0.009, 0), new THREE.MeshLambertMaterial({ color: '#f6f8fa' }));
  g.add(cabo, cerda);
  return g;
}

/** Escovar os dentes na frente do espelho: escova, espuma na boca, água no fim. */
export function escova(ctx: PropCtx, pe: THREE.Vector3, olha: number, sai: THREE.Vector3, agua: (liga: boolean) => void, pronto: () => void): void {
  const { look } = ctx.player;
  const sobe = novaEscova();
  look.group.add(sobe);
  // (a escova entra pelo lado da mão direita)
  const x = v(0.72, 0.1, -0.68).normalize();
  const z = v().crossVectors(x, v(0, 1, 0)).normalize();
  const giro = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, v().crossVectors(z, x), z));
  sobe.quaternion.copy(giro);
  sobe.position.set(-0.2, 1.1, 0.3);
  const mao = new Mao(look, { sobe, modo: 'talher' }, giro, -0.115);
  const bolhas = espuma(9, v(0, 0.094, 0.112), [0.021, 0.008, 0.006], -0.9, 0.9, 0.0055);
  look.head.add(bolhas);
  bolhas.visible = false;
  let aberta = false;
  faz(ctx, {
    pe, olha, sai, dura: 7.6, para: 'Parar',
    corpo: (q, t) => {
      const escovando = suave(0.5, 1.0, t) * (1 - suave(5.4, 5.9, t));
      const lava = suave(5.9, 6.4, t) * (1 - suave(7.1, 7.6, t));
      q.head.rotation.set(0.05 + 0.32 * lava, 0.06 * escovando, 0);
      q.spine.rotation.x += 0.03 + 0.4 * lava;
      const s = Math.sin(t * 17);
      const lado = Math.sin(t * 1.25) > 0 ? 1 : -1;
      q.group.updateWorldMatrix(true, true);
      const boca = q.group.worldToLocal(q.head.localToWorld(BOCA.clone())).add(v(0.012 * lado + 0.011 * s, -0.006, 0.003));
      sobe.position.copy(boca).lerp(v(-0.17, 1.12, 0.33), 1 - escovando);
      sobe.visible = t < 6.1;
      mao.tick(sobe.visible ? suave(0, 0.45, t) * (1 - suave(5.7, 6.1, t)) : 0);
      if (lava > 0) {
        // pega água na bica com as duas mãos e leva à boca
        const sobeu = suave(6.55, 6.85, t);
        const p = v(0, 1.0, 0.5).lerp(q.group.worldToLocal(q.head.localToWorld(v(0, 0.09, 0.15))), sobeu);
        q.pega([p.x + 0.04, p.y, p.z], [p.x - 0.04, p.y, p.z], lava);
      }
      bolhas.visible = t > 1.8 && t < 6.5;
    },
    passa: (t) => {
      const quer = t < 0.9 || t > 5.6;
      if (quer !== aberta) agua((aberta = quer));
    },
    fim: (inteira) => {
      mao.larga();
      sobe.removeFromParent();
      bolhas.removeFromParent();
      bolhas.dispose();
      agua(false);
      if (inteira) pronto();
    },
  });
}

/** Lavar o rosto ou as mãos na torneira aberta. */
export function lava(ctx: PropCtx, pe: THREE.Vector3, olha: number, sai: THREE.Vector3, que: 'rosto' | 'maos', bica: THREE.Vector3, pronto: () => void): void {
  faz(ctx, {
    pe, olha, sai, dura: que === 'rosto' ? 2.6 : 2.2, para: 'Parar',
    corpo: (q, t) => {
      const s = Math.sin(t * 13);
      const k = suave(0, 0.35, t) * (1 - suave(que === 'rosto' ? 2.2 : 1.8, que === 'rosto' ? 2.6 : 2.2, t));
      const noRosto = que === 'rosto' ? suave(0.8, 1.1, t) * (1 - suave(2.0, 2.3, t)) : 0;
      q.spine.rotation.x += (0.14 + 0.2 * noRosto) * k;
      q.head.rotation.set(0.3 * k, 0, 0);
      q.group.updateWorldMatrix(true, true);
      const b = q.group.worldToLocal(bica.clone()).add(v(0, -0.1, 0));
      const r = q.group.worldToLocal(q.head.localToWorld(v(0, 0.12, 0.15)));
      const p = b.lerp(r, noRosto);
      q.pega([p.x + 0.04, p.y + 0.02 * s, p.z], [p.x - 0.04, p.y - 0.02 * s, p.z], k);
    },
    fim: (inteira) => inteira && pronto(),
  });
}

// ------------------------------------------------------------------ tanque

/** Esfregar a roupa no tanque. */
export function esfrega(ctx: PropCtx, pe: THREE.Vector3, olha: number, sai: THREE.Vector3, cor: string, agua: (liga: boolean) => void, pronto: () => void): void {
  const { look } = ctx.player;
  const pano = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2).scale(0.13, 0.035, 0.08), new THREE.MeshLambertMaterial({ color: cor }));
  const bolhas = espuma(70, v(0, 0.9, 0.46), [0.21, 0.03, 0.14], -0.2, 1, 0.012);
  look.group.add(pano, bolhas);
  agua(true);
  faz(ctx, {
    pe, olha, sai, dura: 8, para: 'Parar',
    corpo: (q, t) => {
      const k = suave(0, 0.5, t) * (1 - suave(7.5, 8, t));
      const s = Math.sin(t * 8.5);
      q.spine.rotation.x += 0.3 * k + 0.025 * s * k;
      q.head.rotation.set(0.28 * k, 0, 0);
      const z = 0.44 + 0.075 * s;
      const y = 0.95 - 0.012 * s;
      q.pega([0.085, y, z], [-0.085, y, z], k);
      pano.position.set(0, y - 0.03, z + 0.03);
      pano.rotation.y = s * 0.25;
      pano.scale.set(1 + 0.12 * s, 1, 1 - 0.1 * s);
      bolhas.count = Math.round(70 * Math.min(1, t / 3.5));
    },
    passa: (t) => t > 7.4 && agua(false),
    fim: (inteira) => {
      for (const m of [pano, bolhas]) m.removeFromParent();
      bolhas.dispose();
      agua(false);
      if (inteira) pronto();
    },
  });
}

/** Mexer a panela com a colher de pau (o fogão fica na frente do corpo). */
export function mexe(ctx: PropCtx, pe: THREE.Vector3, olha: number, sai: THREE.Vector3, panela: THREE.Vector3, dura: number, pronto: () => void): void {
  const { look } = ctx.player;
  const sobe = new THREE.Group();
  const pau = new THREE.MeshLambertMaterial({ color: '#b98a54' });
  sobe.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.008, 0.27, 7).rotateZ(Math.PI / 2).translate(-0.135, 0, 0), pau), new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1).scale(0.032, 0.009, 0.022), pau));
  look.group.add(sobe);
  const x = v(0.16, -0.95, 0.12).normalize();
  const z = v(0, 0, 1).addScaledVector(x, -x.z).normalize();
  const giro = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, v().crossVectors(z, x), z));
  sobe.quaternion.copy(giro);
  const mao = new Mao(look, { sobe, modo: 'talher' }, giro, -0.2);
  faz(ctx, {
    pe, olha, sai, dura, para: 'Parar',
    corpo: (q, t) => {
      const k = suave(0, 0.45, t) * (1 - suave(dura - 0.45, dura, t));
      q.spine.rotation.x += 0.1 * k;
      q.head.rotation.set(0.32 * k, 0, 0);
      q.group.updateWorldMatrix(true, true);
      const p = q.group.worldToLocal(panela.clone());
      sobe.position.set(p.x + Math.cos(t * 5) * 0.05, p.y - 0.02, p.z + Math.sin(t * 5) * 0.05);
      mao.tick(k);
    },
    fim: (inteira) => {
      mao.larga();
      sobe.removeFromParent();
      if (inteira) pronto();
    },
  });
}
