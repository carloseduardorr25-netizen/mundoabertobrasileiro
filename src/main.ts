import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Physics } from './core/Physics';
import { Input } from './core/Input';
import { Builder } from './world/Builder';
import { buildVilaVerde } from './world/VilaVerde';
import { Player } from './player/Player';
import { ThirdPersonCamera } from './player/ThirdPersonCamera';
import { Hud } from './ui/Hud';

async function start(): Promise<void> {
  const loading = document.createElement('div');
  loading.className = 'loading';
  loading.textContent = 'Carregando a Vila Verde...';
  document.body.appendChild(loading);

  const physics = new Physics();
  await physics.init();

  // ---------- render ----------
  const app = document.getElementById('app')!;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  app.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 600);

  // ---------- céu e sol (tarde em Fortaleza, por volta das 15h) ----------
  const sky = new Sky();
  sky.scale.setScalar(4000);
  const u = sky.material.uniforms;
  u.turbidity.value = 4;
  u.rayleigh.value = 1.6;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.8;
  scene.add(sky);

  // perto do Equador o sol passa quase a pino; às 15h está a ~45° no oeste
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(45), THREE.MathUtils.degToRad(-100));
  u.sunPosition.value.copy(sunDir);
  scene.fog = new THREE.Fog('#cfe3ea', 90, 260);

  const hemi = new THREE.HemisphereLight('#cfe8ff', '#c9a874', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -45;
  sc.right = 45;
  sc.top = 45;
  sc.bottom = -45;
  sc.near = 1;
  sc.far = 200;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // ---------- mundo ----------
  const builder = new Builder(scene, physics);
  const info = buildVilaVerde(builder);

  const input = new Input(renderer.domElement);
  const player = new Player(physics, scene, info.spawn);
  player.facing = 0; // olhando para o fim da rua (sul)
  const cam = new ThirdPersonCamera(camera, physics, player.collider);
  cam.yaw = Math.PI;

  const hud = new Hud();
  hud.onOverlayClick(() => renderer.domElement.requestPointerLock?.());
  document.addEventListener('pointerlockchange', () => hud.setPaused(!input.pointerLocked));

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  loading.remove();

  // ---------- loop com passo de física fixo ----------
  let last = performance.now();
  let acc = 0;
  let fpsFrames = 0;
  let fpsTime = 0;
  let fps = 0;

  function frame(now: number): void {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= Physics.STEP) {
      player.update(Physics.STEP, input, cam.yaw);
      physics.step();
      acc -= Physics.STEP;
    }
    if (player.position.y < -10) player.teleport(info.spawn);

    player.syncVisual(Math.min(1, dt * 20));
    cam.update(dt, input, player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)));

    // sombra acompanha o jogador
    const p = player.root.position;
    sun.target.position.copy(p);
    sun.position.copy(p).addScaledVector(sunDir, 100);

    const zone = info.zones.find((z) => p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ);
    hud.setZone(zone ? zone.name : 'Vila Verde');

    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      fps = Math.round(fpsFrames / fpsTime);
      fpsFrames = 0;
      fpsTime = 0;
    }
    hud.setDebug(
      `${fps} fps · x ${p.x.toFixed(1)} y ${p.y.toFixed(2)} z ${p.z.toFixed(1)} · ` +
        `${player.speed.toFixed(1)} m/s${player.running ? ' (correndo)' : ''}${player.grounded ? '' : ' · no ar'}`,
    );

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // acesso para testes automatizados e depuração no console
  (window as unknown as { __game: unknown }).__game = { player, cam, physics, scene };
}

start().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', `<div class="loading">Erro ao iniciar: ${String(err)}</div>`);
});
