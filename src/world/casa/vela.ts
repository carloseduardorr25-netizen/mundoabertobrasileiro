import * as THREE from 'three';
import type { PropCtx } from '../../interaction/props';
import { LuzDeDentro } from '../city/luz';

/** Quantas horas do jogo dura uma vela. */
const DURA = 5;

/** Um pires com vela: só serve quando a luz está cortada. */
export function vela(ctx: PropCtx, onde: string, pos: THREE.Vector3, usa: THREE.Vector3): void {
  const g = new THREE.Group();
  const cera = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.13, 9).translate(0, 0.075, 0), new THREE.MeshLambertMaterial({ color: '#f6efdc' }));
  const pires = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.036, 0.012, 14).translate(0, 0.006, 0), new THREE.MeshLambertMaterial({ color: '#e9eef0' }));
  const chama = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8).scale(1, 2.3, 1), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
  const miolo = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8).scale(1, 1.6, 1), new THREE.MeshBasicMaterial({ color: '#ff9a2e', transparent: true, opacity: 0.22, depthWrite: false }));
  g.add(cera, pires, chama, miolo);
  g.position.copy(pos);
  g.visible = false;
  ctx.b.scene.add(g);
  const luz = new LuzDeDentro('#ffb257', 0, 6.5, 1.6);
  luz.position.copy(pos).add(new THREE.Vector3(0, 0.3, 0));
  let resta = 0;
  let t = pos.x * 7;
  let antes = ctx.clock.minutes;
  const apaga = () => {
    resta = 0;
    luz.intensity = 0;
  };
  ctx.ix.add({
    name: `Vela (${onde})`,
    pos: usa,
    radius: 1.2,
    // (no escuro ela vem antes do que está desligado do lado)
    passagem: -0.5,
    actions: () => {
      if (resta > 0) return [{ label: 'Apagar a vela', run: apaga }];
      if (!ctx.meter?.cut) return [];
      const n = ctx.wallet.count('vela');
      return [{
        label: 'Acender uma vela',
        run: () => {
          if (!n) return ctx.hud.toast('Você não tem vela. Vende na bodega.');
          ctx.wallet.removeItem('vela');
          resta = DURA;
          ctx.audio.oneShot('ignite', pos);
          ctx.hud.toast(`Vela acesa. Dura umas ${DURA} horas.`);
        },
      }];
    },
  });
  ctx.ix.onUpdate((dt) => {
    const horas = Math.max(0, ctx.clock.minutes - antes) / 60;
    antes = ctx.clock.minutes;
    if (resta <= 0) return void (g.visible = false);
    resta -= horas;
    t += dt;
    g.visible = true;
    if (resta <= 0) return apaga();
    cera.scale.y = 0.25 + 0.75 * (resta / DURA);
    const topo = 0.01 + 0.13 * cera.scale.y + 0.028;
    const treme = Math.sin(t * 11) * 0.5 + Math.sin(t * 23.7) * 0.5;
    chama.position.set(treme * 0.0015, topo, 0);
    chama.scale.y = 1 + treme * 0.1;
    miolo.position.y = topo;
    luz.intensity = 3.4 + treme * 0.35;
  });
}
