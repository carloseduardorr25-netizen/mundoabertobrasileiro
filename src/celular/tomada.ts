import * as THREE from 'three';
import type { PropCtx } from '../interaction/props';
import type { Celular } from './Celular';
import { aparelhinho } from './naMao';

/** O carregador no criado-mudo do quarto: tijolinho na parede, fio e o aparelho deitado. */
export function tomada(ctx: PropCtx, c: Celular, pos: THREE.Vector3): { update(): void } {
  const g = new THREE.Group();
  const preto = new THREE.MeshLambertMaterial({ color: '#1b2026' });
  const fio = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.17, -0.02, -0.02], [-0.14, 0.006, 0.05], [-0.07, 0.006, 0.09], [0, 0.012, 0.075]].map((q) => new THREE.Vector3(...(q as [number, number, number])))), 14, 0.0028, 5), preto);
  const bloco = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.045).translate(-0.12, 0.015, -0.05), preto);
  const aparelho = aparelhinho();
  aparelho.rotation.set(-Math.PI / 2, 0, 0.35);
  aparelho.position.set(0.02, 0.012, 0.03);
  const luz = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.003, 0.004), new THREE.MeshBasicMaterial({ color: '#ff5a3c' }));
  luz.position.set(-0.12, 0.031, -0.035);
  g.add(fio, bloco, aparelho, luz);
  g.position.copy(pos);
  ctx.b.scene.add(g);
  ctx.ix.add({
    name: 'Carregador do celular', pos: pos.clone().add(new THREE.Vector3(0.1, 0.15, -0.1)), radius: 1.5, passagem: -0.45,
    actions: () => {
      if (!c.tem) return [];
      if (c.naTomada) return [{ label: `Pegar o celular (${Math.ceil(c.carga)}%)`, run: () => {
        c.naTomada = false;
        ctx.audio.oneShot('click', pos);
        ctx.hud.toast(c.carga > 0 ? `Celular com você. Carga: ${Math.ceil(c.carga)}%.` : 'O celular ainda está sem carga nenhuma.');
      } }];
      // (com a carga cheia não atrapalha as outras coisas do quarto)
      return c.carga >= 97 ? [] : [{ label: `Pôr o celular para carregar (${Math.ceil(c.carga)}%)`, run: () => {
        c.naTomada = true;
        ctx.audio.oneShot('click', pos);
        ctx.hud.toast(ctx.meter?.cut ? 'Na tomada, mas a luz está cortada: não vai carregar.' : 'Carregando. Enche em umas 3 horas do jogo; dormindo, amanhece cheio.', 5);
      } }];
    },
  });
  return {
    update: () => {
      const perto = ctx.player.position.distanceToSquared(pos) < 64;
      g.visible = perto && c.tem;
      aparelho.visible = c.naTomada;
      luz.visible = c.naTomada && !ctx.meter?.cut && c.carga < 100;
    },
  };
}
