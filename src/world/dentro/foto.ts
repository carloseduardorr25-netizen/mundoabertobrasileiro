import * as THREE from 'three';
import type { Sala, Vao } from './sala';

/** Retrato do interior visto pela porta: o que aparece nela de longe, no lugar do interior de verdade. */
export interface Retrato {
  sala: Sala;
  vao: Vao;
  /** Salas que aparecem pela mesma abertura. */
  junto: Sala[];
  tela: HTMLCanvasElement;
}

/** De quantos metros da porta a foto é tirada, e de que altura. */
const LONGE = 11;
const OLHO = 1.7;

/** Fotografa os interiores com as peças já prontas, com a lâmpada acesa e a claridade do dia. */
export function fotografa(renderer: THREE.WebGLRenderer, scene: THREE.Scene, retratos: Retrato[]): void {
  if (!retratos.length) return;
  const antes = new Map(scene.children.map((o) => [o, o.visible]));
  const cor = scene.background;
  const nevoa = scene.fog;
  scene.background = new THREE.Color('#15130f');
  scene.fog = nevoa;
  for (const o of scene.children) o.visible = (o as THREE.Light).isLight === true;
  const sol = scene.children.find((o): o is THREE.DirectionalLight => (o as THREE.DirectionalLight).isDirectionalLight === true);
  const forca = sol?.intensity ?? 0;
  if (sol) sol.intensity = 0;
  const pr = renderer.getPixelRatio();
  const cam = new THREE.PerspectiveCamera();
  cam.matrixAutoUpdate = false;
  for (const { sala, vao, junto, tela } of retratos) {
    const todas = [sala, ...junto];
    const { o } = sala;
    // olhando de frente para a abertura, de fora para dentro
    const naX = vao.eixo === 'x';
    const fora = Math.sign(vao.p - (naX ? (o.x0 + o.x1) / 2 : (o.z0 + o.z1) / 2));
    const meio = (vao.a0 + vao.a1) / 2;
    cam.position.set(naX ? vao.p + fora * LONGE : meio, OLHO, naX ? meio : vao.p + fora * LONGE);
    cam.rotation.set(0, naX ? (fora > 0 ? Math.PI / 2 : -Math.PI / 2) : fora > 0 ? 0 : Math.PI, 0);
    cam.updateMatrix();
    cam.updateMatrixWorld(true);
    const hw = (vao.a1 - vao.a0) / 2;
    cam.projectionMatrix.makePerspective(-hw, hw, vao.y1 - OLHO, vao.y0 - OLHO, LONGE, LONGE + 30, cam.coordinateSystem);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const acesas = todas.map((s) => s.luz.acesa.value);
    for (const s of todas) {
      s.luz.acesa.value = 1;
      s.mostra(true, antes);
    }
    const [w, h] = [tela.width / pr, tela.height / pr];
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.setScissorTest(true);
    renderer.render(scene, cam);
    const fonte = renderer.domElement;
    tela.getContext('2d')!.drawImage(fonte, 0, fonte.height - tela.height, tela.width, tela.height, 0, 0, tela.width, tela.height);
    todas.forEach((s, i) => {
      s.luz.acesa.value = acesas[i];
      s.mostra(false, antes);
    });
  }
  renderer.setScissorTest(false);
  const t = renderer.getSize(new THREE.Vector2());
  renderer.setViewport(0, 0, t.x, t.y);
  if (sol) sol.intensity = forca;
  scene.background = cor;
  for (const [o, v] of antes) o.visible = v;
}
