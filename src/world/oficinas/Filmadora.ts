import * as THREE from 'three';
import { CAMERA_VE } from '../../core/Physics';
import { twoWheels } from '../../vehicles/catalogo';
import type { Vehicle } from '../../vehicles/Vehicle';
import type { CtxServico } from '../servicos/Planta';
import type { Atendente } from './Atendente';

type V = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CIMA = v3(0, 1, 0);

/** Uma tomada: para onde olha e onde a câmera fica. */
interface Tomada {
  alvo: () => V;
  de: V;
  /** A câmera chega mais perto devagar. */
  avanca: number;
  t: number;
  fov: number;
}

/** A câmera das cenas de cinema (posto, oficina, pintura). */
export class Filmadora {
  private tomada: Tomada | null = null;
  private olho = v3();

  constructor(
    private ctx: CtxServico,
    private lente: THREE.PerspectiveCamera,
    private v: Vehicle,
    private f: Atendente,
  ) {}

  /** Escolhe, entre as direções, a primeira de onde se vê o alvo sem nada na frente. */
  filma(alvo: () => V, de: V[], dist: number, alto: number, avanca: number, fov = 42): void {
    const a = alvo();
    const { physics } = this.ctx.b;
    const R = physics.R;
    let melhor: V | null = null;
    let quanto = 0;
    const dele = this.v.collider.handle;
    // (o motor fica dentro da caixa do carro: aí a câmera olha de fora, pelo lado em que ele aparece)
    const noCarro = !twoWheels(this.v.kind) && this.noCarro(a, 0);
    const dentro = twoWheels(this.v.kind) || noCarro ? dele : -1;
    for (const giro of [0, 0.45, -0.45, 0.95, -0.95]) for (const q of de) {
      const d = q.clone().setY(0).normalize().applyAxisAngle(CIMA, giro).multiplyScalar(dist).setY(alto - 0.2);
      const len = d.length();
      d.divideScalar(len);
      const o = a.clone().addScaledVector(d, 0.2);
      const bate = physics.world.castRay(new R.Ray(o, d), len, false, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && c.handle !== dentro);
      const ve = physics.world.castRay(new R.Ray(o, d), len, false, undefined, CAMERA_VE);
      let livre = Math.min(bate ? bate.timeOfImpact : len, ve ? ve.timeOfImpact : len);
      // nada grande tapando um dos lados do quadro
      if (livre >= len) for (const s of [-1, 1]) {
        const fim = o.clone().addScaledVector(d, len);
        const w = a.clone().add(v3(-d.z, 0, d.x).multiplyScalar(s * len * 0.3)).sub(fim);
        const l = w.length() * 0.85;
        if (physics.world.castRay(new R.Ray(fim, w.normalize()), l, false, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && c.handle !== dentro && c.handle !== this.v.collider.handle)) livre -= 0.4;
      }
      if (noCarro) {
        const sai = physics.world.castRay(new R.Ray(o, d), len, false, undefined, undefined, undefined, undefined, (c) => c.handle === dele);
        livre -= Math.max(0, (sai ? sai.timeOfImpact : 0) - 0.75) * 1.5;
        if (this.noCarro(o.clone().addScaledVector(d, len), 0.2)) livre = 0.01;
      }
      if (livre <= quanto + 0.05) continue;
      quanto = livre;
      melhor = o.addScaledVector(d, livre >= len ? len : Math.max(0.1, livre - 0.25));
      if (livre >= len) break;
    }
    const g = this.f.chao(melhor!.x, melhor!.z).y + 0.35;
    melhor!.y = Math.max(melhor!.y, g);
    this.tomada = { alvo, de: melhor!, avanca, t: 0, fov };
  }

  private noCarro(p: V, folga: number): boolean {
    const [hx, , hz] = this.v.spec.half;
    const q = this.v.group.worldToLocal(p.clone());
    return Math.abs(q.x) < hx + folga && Math.abs(q.z - (this.v.spec.centro ?? 0)) < hz + folga && q.y < this.v.spec.half[1] * 2 + folga;
  }

  /** Põe a câmera do jogo no lugar desta tomada (depois que ela já andou com o jogador). */
  camera(dt: number): void {
    const q = this.tomada;
    if (!q) return;
    const c = this.lente;
    const nova = q.t === 0;
    q.t += dt;
    const a = q.alvo();
    if (nova) this.olho.copy(a);
    else this.olho.lerp(a, Math.min(1, dt * 5));
    c.position.copy(q.de).lerp(this.olho, Math.min(0.3, q.avanca * q.t * 0.35));
    c.lookAt(this.olho);
    // (na tela em pé do celular a vista abre um pouco para caber a mesma cena)
    const fov = q.fov * (c.aspect < 1 ? 1.35 : 1);
    if (Math.abs(c.fov - fov) > 0.01 || c.near !== 0.08) {
      c.fov = fov;
      c.near = 0.08;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }
}
