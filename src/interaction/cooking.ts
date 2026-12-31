import * as THREE from 'three';
import type { PropCtx } from './props';
import type { Opcao } from '../ui/Escolha';
import { mexe } from '../world/casa/rotina';
import { ITEMS, RECIPES, itemName } from '../economy/Items';
import { dados, num } from '../core/Salvo';

type ItemId = string;

/**
 * Panela no fogão de casa: com os ingredientes da bodega dá para fazer
 * cuscuz, café e baião de dois. Cozinhar acende o fogo e mexe a panela; o tempo
 * é em minutos do jogo (mexer apressa). Se esquecer no fogo depois de pronto, queima.
 */
export function cooking(ctx: PropCtx, stove: { lit: () => number; pan: THREE.Mesh; fogo: (sim: boolean) => void; pe: THREE.Vector3; olha: number }): void {
  const recipes = RECIPES;
  let cur: { id: ItemId; left: number; ready: boolean; over: number } | null = null;
  /** Quantas vezes já mexeu esta panela. */
  let mexeu = 0;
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

  const sai = stove.pe.clone().add(new THREE.Vector3(-Math.sin(stove.olha) * 0.12, 0.03, -Math.cos(stove.olha) * 0.12));
  /** Mexe com a colher de pau: fica pronto um pouco antes. */
  const mistura = (dura: number, pronto: () => void) => {
    lid.visible = false;
    mexe(ctx, stove.pe, stove.olha, sai, stove.pan.position.clone().add(new THREE.Vector3(0, 0.04, 0)), dura, pronto);
  };
  const comeca = (id: ItemId, usa: string[], minutos: number) => {
    for (const i of usa) ctx.wallet.removeItem(i);
    cur = { id, left: minutos, ready: false, over: 0 };
    mexeu = 0;
    lastMin = ctx.clock.minutes;
    stove.fogo(true);
    mistura(3.4, () => ctx.hud.toast(`${itemName(id)} no fogo: fica pronto em ${Math.max(1, Math.ceil(cur?.left ?? 0))} minutos (do jogo). Não esquece!`, 4));
  };
  const receitas = () => {
    const l = recipes.map((r): Opcao => {
      const falta = r.usa.filter((i) => !ctx.wallet.count(i));
      return {
        nome: itemName(r.id), detalhe: falta.length ? `Falta: ${falta.map((i) => itemName(i).toLowerCase()).join(' e ')}` : `${r.usa.map((i) => itemName(i).toLowerCase()).join(' e ')} · ${r.minutos} min`,
        apagada: !!falta.length, botao: falta.length ? 'Falta' : 'Fazer',
        faz: () => (falta.length ? ctx.hud.toast(`Falta ${falta.map((i) => itemName(i).toLowerCase()).join(' e ')}. A bodega e o supermercado têm quase tudo.`) : comeca(r.id, r.usa, r.minutos)),
      };
    });
    l.sort((a, b) => +!!a.apagada - +!!b.apagada);
    ctx.escolha?.open('O QUE VAI FAZER?', 'Os ingredientes saem da sua sacola.', l);
  };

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
              stove.fogo(false);
              ctx.hud.toast(`${itemName(c.id)} foi para a sacola. Fogo apagado.`);
              ctx.audio.oneShot('click', stove.pan.position);
              cur = null;
            },
          },
        ];
      }
      if (cur) {
        const c = cur;
        if (!stove.lit()) return [{ label: `Voltar ao fogo: ${itemName(c.id)}`, run: () => stove.fogo(true) }];
        return [
          ...(mexeu < 2 && c.left > 5 ? [{ label: 'Mexer a panela', run: () => {
            mexeu++;
            mistura(2.6, () => {
              if (cur === c && !c.ready) c.left = Math.max(1, c.left - 4);
              ctx.hud.toast('Mexeu bem: vai ficar pronto antes.');
            });
          } }] : []),
          { label: `${itemName(c.id)}: falta ${Math.max(1, Math.ceil(c.left))} min`, run: () => ctx.hud.toast('Cozinhando... dá para fazer outra coisa enquanto isso.') },
          { label: 'Apagar o fogo', run: () => stove.fogo(false) },
        ].slice(0, 2);
      }
      return [{ label: 'Cozinhar', run: receitas }, stove.lit() ? { label: 'Apagar o fogo', run: () => stove.fogo(false) } : { label: 'Acender o fogo', run: () => stove.fogo(true) }];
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
    lid.visible = !!cur && ctx.player.anchor?.pos !== stove.pe;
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
