import * as THREE from 'three';
import type { PropCtx } from './props';
import type { Action } from './Interaction';
import { ITEMS, RECIPES, itemName } from '../economy/Items';
import { dados, num } from '../core/Salvo';

type ItemId = string;

/**
 * Panela no fogão de casa: com os ingredientes da bodega dá para fazer
 * cuscuz, café e baião de dois. Precisa de fogo aceso; o tempo de cozimento
 * é em minutos do jogo. Se esquecer no fogo depois de pronto, queima.
 */
export function cooking(ctx: PropCtx, stove: { lit: () => number; pan: THREE.Mesh }): void {
  const recipes = RECIPES;
  let cur: { id: ItemId; left: number; ready: boolean; over: number } | null = null;
  let lastMin = ctx.clock.minutes;
  ctx.salvo.parte('panela', {
    guarda: () => ({ panela: cur }),
    // (o fogo volta apagado: a comida espera na panela)
    volta: (d) => {
      const p = dados(d.panela);
      const id = recipes.find((r) => r.id === p.id)?.id;
      cur = id ? { id, left: num(p.left, 0, 0, 600), ready: p.ready === true, over: num(p.over, 0, 0, 30) } : null;
      lastMin = ctx.clock.minutes;
    },
  });

  // tampa e vapor
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.015, 16), ctx.b.mat('#b8bec4', { metalness: 0.6, roughness: 0.3 }));
  lid.position.copy(stove.pan.position).add(new THREE.Vector3(0, 0.07, 0));
  lid.visible = false;
  ctx.b.scene.add(lid);
  const steamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false });
  const steam: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), steamMat);
    s.visible = false;
    ctx.b.scene.add(s);
    steam.push(s);
  }
  const smokeMat = new THREE.MeshBasicMaterial({ color: '#333333', transparent: true, opacity: 0.5, depthWrite: false });

  ctx.ix.add({
    name: 'Panela',
    pos: stove.pan.position.clone().add(new THREE.Vector3(0, 0.1, 0)),
    radius: 1.2,
    actions: () => {
      if (cur?.ready) {
        const c = cur;
        return [
          {
            label: `Tirar: ${itemName(c.id)}`,
            run: () => {
              ctx.wallet.addItem(c.id, ITEMS[c.id].doses ?? 1);
              ctx.hud.toast(`${itemName(c.id)} foi para a sacola. Não esquece de apagar o fogo!`);
              ctx.audio.oneShot('click', stove.pan.position);
              cur = null;
            },
          },
        ];
      }
      if (cur) {
        const c = cur;
        return [
          {
            label: `${itemName(c.id)}: falta ${Math.max(1, Math.ceil(c.left))} min`,
            run: () => ctx.hud.toast(stove.lit() ? 'Cozinhando... espera um pouco (segurar T acelera o tempo).' : 'O fogo tá apagado! Acende uma boca do fogão.'),
          },
        ];
      }
      const can = recipes.filter((r) => r.usa.every((i) => ctx.wallet.count(i) > 0));
      if (!can.length) {
        return [
          {
            label: 'Cozinhar',
            run: () => ctx.hud.toast('Falta ingrediente. Na bodega tem: flocão (cuscuz), café e açúcar, arroz e feijão (baião).'),
          },
        ];
      }
      return can.slice(0, 2).map<Action>((r) => ({
        label: `Fazer ${itemName(r.id)}`,
        run: () => {
          if (!stove.lit()) {
            ctx.hud.toast('Acende o fogo primeiro (a boca da panela é a primeira).');
            return;
          }
          for (const i of r.usa) ctx.wallet.removeItem(i);
          cur = { id: r.id as ItemId, left: r.minutos, ready: false, over: 0 };
          lastMin = ctx.clock.minutes;
          ctx.hud.toast(`Fazendo ${itemName(r.id)}: fica pronto em ${r.minutos} minutos (do jogo).`);
          ctx.audio.oneShot('click', stove.pan.position);
        },
      }));
    },
  });

  let t = 0;
  let smokeLeft = 0;
  ctx.ix.onUpdate((dt) => {
    t += dt;
    const dm = Math.max(0, ctx.clock.minutes - lastMin);
    lastMin = ctx.clock.minutes;
    const fire = stove.lit() > 0;
    if (cur && fire) {
      if (!cur.ready) {
        cur.left -= dm;
        if (cur.left <= 0) {
          cur.ready = true;
          cur.over = -cur.left; // o tempo que passou além do ponto
          ctx.hud.toast(`${itemName(cur.id)} tá pronto! Tira da panela.`);
          ctx.audio.oneShot('click', stove.pan.position);
        }
      } else cur.over += dm;
      if (cur.ready && cur.over > 30) {
        ctx.hud.toast(`Queimou: ${itemName(cur.id).toLowerCase()}! Ficou no fogo tempo demais.`);
        cur = null;
        smokeLeft = 8; // fumaça preta por um tempo
      }
    }
    lid.visible = !!cur;
    smokeLeft = Math.max(0, smokeLeft - dt);
    const smoking = smokeLeft > 0;
    const show = (cur && fire) || smoking;
    steam.forEach((s, i) => {
      s.visible = !!show;
      if (!show) return;
      s.material = smoking ? smokeMat : steamMat;
      const k = ((t * 0.6 + i / steam.length) % 1 + 1) % 1;
      s.position.copy(stove.pan.position).add(new THREE.Vector3(Math.sin(i * 2.1 + t) * 0.04, 0.1 + k * 0.5, Math.cos(i * 1.7) * 0.04));
      s.scale.setScalar(0.6 + k * 1.5);
    });
  });
}
