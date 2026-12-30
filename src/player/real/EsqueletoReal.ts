import * as THREE from 'three';
import { OSSO as O } from '../corpo';
import { Esqueleto, X, dedos, eixos, ossoDoDedo } from '../esqueleto';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const B = O.peR + 1;
const EU = new THREE.Quaternion();
const EIXO = new THREE.Vector3();
const BAIXO = new THREE.Vector3(0, -1, 0);
type T3 = [number, number, number];

/**
 * Os mesmos ossos de ajuda do corpo antigo, na mesma ordem, nos lugares do corpo do MakeHuman (`juntas`).
 * Como os movimentos gravados giram os ossos para todo lado, as dobras ficam no meio do giro inteiro.
 */
export class EsqueletoReal extends Esqueleto {
  private curva: { b: THREE.Bone; eixo: THREE.Vector3; quanto: number; lado: number }[] = [];
  private lar: THREE.Vector3[] = [];

  constructor(private corpo: THREE.Bone[], onde: (i: number) => THREE.Vector3, juntas: T3[]) {
    super(corpo, onde, 0, true);
    // cada osso vai para o lugar novo, medido a partir do pai
    const lugar = (b: THREE.Object3D): THREE.Vector3 => {
      const i = this.ossos.indexOf(b as THREE.Bone);
      return i < 0 ? onde(corpo.indexOf(b as THREE.Bone)) : new THREE.Vector3(...juntas[i]);
    };
    for (const b of this.ossos) b.position.copy(lugar(b)).sub(lugar(b.parent!));
    this.lar = this.ossos.map((b) => b.position.clone());
    const o = (i: number) => new THREE.Vector3(...juntas[i - B]);
    for (const lado of [0, 1] as const) {
      const s = lado ? 1 : -1;
      dedos(s).forEach((d, n) => {
        const dir = o(ossoDoDedo(lado, n, 1)).sub(o(ossoDoDedo(lado, n, 0))).normalize();
        const { eixo } = eixos({ ...d, dir: dir.toArray() as T3 });
        const fecha = n === 4 ? [0.35, 0.6, 0.6] : [1.25, 1.5, 0.95];
        for (let k = 0; k < 3; k++) this.curva.push({ b: this.ossos[ossoDoDedo(lado, n, k) - B], eixo, quanto: fecha[k], lado });
      });
    }
  }

  override ajusta(): void {
    const { corpo, cara, lar } = this;
    if (!lar.length) return;
    const o = (i: number) => this.ossos[i - B];
    const casa = (i: number) => lar[i - B];
    const meio = (i: number, de: number) => o(i).quaternion.slerpQuaternions(EU, corpo[de].quaternion, 0.5);
    meio(X.pescoco, O.cabeca);
    for (const lado of [0, 1]) {
      const s = lado ? 1 : -1;
      const [braco, ante] = [corpo[lado ? O.bracoR : O.bracoL], corpo[lado ? O.antebracoR : O.antebracoL]];
      const [coxa, canela, pe] = [corpo[lado ? O.coxaR : O.coxaL], corpo[lado ? O.canelaR : O.canelaL], corpo[lado ? O.peR : O.peL]];
      meio(X.ombroL + lado, lado ? O.bracoR : O.bracoL);
      meio(X.cotoveloL + lado, lado ? O.antebracoR : O.antebracoL);
      meio(X.virilhaL + lado, lado ? O.coxaR : O.coxaL);
      meio(X.joelhoL + lado, lado ? O.canelaR : O.canelaL);
      // o lado de fora do joelho e do cotovelo cresce um pouco na dobra
      const f = Math.sin(clamp(2 * Math.acos(clamp(Math.abs(canela.quaternion.w), 0, 1)), 0, 2.6) / 2);
      o(X.joelhoL + lado).position.set(canela.position.x, canela.position.y - 0.004 * f, canela.position.z + 0.012 * f);
      const e = Math.sin(clamp(2 * Math.acos(clamp(Math.abs(ante.quaternion.w), 0, 1)), 0, 2.6) / 2);
      o(X.cotoveloL + lado).position.set(ante.position.x, ante.position.y - 0.005 * e, ante.position.z - 0.009 * e);
      const sobe = Math.acos(clamp(EIXO.copy(BAIXO).applyQuaternion(braco.quaternion).dot(BAIXO), -1, 1));
      o(X.claviculaL + lado).rotation.set(0, 0, s * 0.3 * smoothstep(sobe, 0.5, 2.6));
      const g = this.vira[lado];
      o(X.maoL + lado).rotation.y = g;
      o(X.torceL + lado).rotation.y = g * 0.5;
      const sola = coxa.rotation.x + canela.rotation.x + pe.rotation.x;
      o(X.pontaL + lado).rotation.x = -clamp(sola, 0, 0.65) * 0.8;
      // rosto
      const fechado = clamp(this.pisca + Math.max(0, cara.aperta) * (1 - this.pisca), 0, 1);
      const [ox, oy] = this.olhar;
      o(X.olhoL + lado).rotation.set(-oy, ox, 0);
      o(X.cimaL + lado).rotation.x = lerp(-oy * 0.5 + Math.min(0, cara.aperta) * 0.15 + 0.05, 0.62, fechado);
      o(X.baixoL + lado).rotation.x = -0.12 * fechado - 0.05 * Math.max(0, cara.sorri) - oy * 0.15;
      const sb = casa(X.sobrancelhaL + lado);
      o(X.sobrancelhaL + lado).position.set(sb.x + s * Math.min(0, cara.testa) * 0.0025, sb.y + cara.testa * 0.005, sb.z);
      const k = casa(X.cantoL + lado);
      o(X.cantoL + lado).position.set(k.x + s * Math.max(0, cara.sorri) * 0.005, k.y + cara.sorri * 0.006 - cara.abre * 0.003, k.z - Math.max(0, cara.sorri) * 0.003);
    }
    o(X.queixo).rotation.x = cara.abre * 0.26;
    for (const c of this.curva) c.b.quaternion.setFromAxisAngle(c.eixo, c.quanto * Math.max(0.2, this.fecha[c.lado]));
  }
}
