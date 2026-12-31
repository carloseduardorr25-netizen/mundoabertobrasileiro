import * as THREE from 'three';
import type { ContaDaCasa } from '../../economy/Household';
import type { PropCtx } from '../../interaction/props';
import type { Papel } from '../../ui/Papel';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A folha dobrada: cabeçalho na cor da companhia e linhas de texto. */
function folha(cor: string): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  [c.width, c.height] = [64, 96];
  const g = c.getContext('2d')!;
  g.fillStyle = '#fbf9f0';
  g.fillRect(0, 0, 64, 96);
  g.fillStyle = cor;
  g.fillRect(0, 0, 64, 17);
  g.fillStyle = '#8b8676';
  for (let y = 25; y < 72; y += 7) g.fillRect(6, y, 30 + ((y * 7) % 22), 2);
  g.fillStyle = '#222';
  for (let x = 6; x < 58; x += 3) g.fillRect(x, 80, 1 + (x % 2), 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide });
}

/**
 * As contas de papel: chegam debaixo da porta da rua; depois de pegas ficam no prego da parede da cozinha.
 * `chao` é o meio do capacho, `prego` o lugar na parede (que olha para +z).
 */
export function contasDePapel(ctx: PropCtx, casa: { contas: ContaDaCasa[] }, papel: Papel, chao: THREE.Vector3, prego: THREE.Vector3): void {
  const uma = new THREE.PlaneGeometry(0.15, 0.225);
  const folhas = casa.contas.map((c, i) => {
    const m = folha(c.qual === 'luz' ? '#c77a00' : '#1766a6');
    const noChao = new THREE.Mesh(uma, m);
    noChao.position.copy(chao).add(v(i ? 0.1 : -0.05, 0.012 + i * 0.004, i ? 0.13 : -0.1));
    noChao.rotation.set(-Math.PI / 2, 0, i ? 0.5 : -1.1);
    const naParede = new THREE.Mesh(uma, m);
    naParede.position.copy(prego).add(v(i ? 0.035 : 0, i ? -0.03 : 0, 0.012 + i * 0.004));
    naParede.rotation.z = i ? -0.09 : 0.05;
    noChao.visible = naParede.visible = false;
    ctx.b.scene.add(noChao, naParede);
    return { c, noChao, naParede };
  });
  const noChao = () => casa.contas.filter((c) => c.bill && !c.bill.pego);
  const pegas = () => casa.contas.filter((c) => c.bill?.pego);
  ctx.ix.add({
    name: 'Papel no chão',
    pos: chao.clone().add(v(-0.25, 0.9, 0)),
    radius: 1.35,
    passagem: -0.35,
    actions: () => {
      const l = noChao();
      if (!l.length) return [];
      return [{ label: l.length > 1 ? 'Pegar as contas' : 'Pegar a conta', run: () => pega(l) }];
    },
  });
  const pega = (l: ContaDaCasa[]) => {
    for (const c of l) c.bill!.pego = true;
    ctx.audio.oneShot('click', chao);
    papel.abre(l);
  };
  ctx.ix.add({
    name: 'Contas no prego',
    pos: prego.clone().add(v(0, -0.2, 0.35)),
    radius: 1.1,
    actions: () => (pegas().length ? [{ label: 'Ver as contas', run: () => papel.abre(pegas()) }] : []),
  });
  ctx.ix.onUpdate(() => {
    for (const f of folhas) {
      f.noChao.visible = !!f.c.bill && !f.c.bill.pego;
      f.naParede.visible = !!f.c.bill?.pego;
    }
  });
}
