import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Physics } from './core/Physics';
import { Input } from './core/Input';
import { AudioManager } from './core/Audio';
import { Builder } from './world/Builder';
import { buildVilaVerde } from './world/VilaVerde';
import { buildPlayerHouse } from './world/PlayerHouse';
import { Player } from './player/Player';
import { ThirdPersonCamera } from './player/ThirdPersonCamera';
import { Interactions } from './interaction/Interaction';
import { Hud } from './ui/Hud';
import { TouchControls, isTouchDevice } from './ui/TouchControls';

async function start(): Promise<void> {
  const loading = document.createElement('div');
  loading.className = 'loading';
  loading.textContent = 'Carregando a Vila Verde...';
  document.body.appendChild(loading);

  const touch = isTouchDevice();
  const physics = new Physics();
  await physics.init();

  // ---------- render (mais leve no celular) ----------
  const app = document.getElementById('app')!;
  const renderer = new THREE.WebGLRenderer({ antialias: !touch, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, touch ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  app.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(touch ? 68 : 62, window.innerWidth / window.innerHeight, 0.1, 600);

  // ---------- céu e sol (tarde em Fortaleza, por volta das 15h) ----------
  const sky = new Sky();
  sky.scale.setScalar(4000);
  const u = sky.material.uniforms;
  u.turbidity.value = 4;
  u.rayleigh.value = 1.6;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.8;
  scene.add(sky);
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(45), THREE.MathUtils.degToRad(-100));
  u.sunPosition.value.copy(sunDir);
  scene.fog = new THREE.Fog('#cfe3ea', touch ? 70 : 90, touch ? 200 : 260);

  const hemi = new THREE.HemisphereLight('#cfe8ff', '#c9a874', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
  sun.castShadow = true;
  const shadowRes = touch ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowRes, shadowRes);
  const sc = sun.shadow.camera;
  const span = touch ? 32 : 45;
  sc.left = -span;
  sc.right = span;
  sc.top = span;
  sc.bottom = -span;
  sc.near = 1;
  sc.far = 200;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // ---------- mundo, jogador, interação ----------
  const builder = new Builder(scene, physics);
  const info = buildVilaVerde(builder);
  const input = new Input(renderer.domElement);
  const hud = new Hud(touch);
  const audio = new AudioManager();

  // o jogador é criado depois da casa (o spawn fica lá dentro), mas os objetos
  // da casa precisam de uma referência a ele: usamos um "atalho" preguiçoso
  let player!: Player;
  const ix = new Interactions(physics, () => player.collider);
  const ctx = {
    b: builder,
    ix,
    audio,
    hud,
    get player() {
      return player;
    },
  };
  const house = buildPlayerHouse(builder, ctx);
  player = new Player(physics, scene, house.spawn);
  player.facing = Math.PI; // olhando para o sofá
  const cam = new ThirdPersonCamera(camera, physics, player.collider);
  cam.yaw = 0;
  cam.pitch = -0.3;

  const touchUi = touch ? new TouchControls(input) : null;

  let started = false;
  hud.onOverlayClick(() => {
    started = true;
    hud.setPaused(false);
    audio.unlock();
    if (!touch) input.lockPointer(renderer.domElement);
  });
  let wasLocked = false;
  document.addEventListener('pointerlockchange', () => {
    if (input.pointerLocked) wasLocked = true;
    else if (wasLocked && started) hud.setPaused(true);
  });
  renderer.domElement.addEventListener('click', () => {
    if (started && !touch && !input.pointerLocked) input.lockPointer(renderer.domElement);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  loading.remove();

  // ---------- loop ----------
  let last = performance.now();
  let acc = 0;
  let fpsFrames = 0;
  let fpsTime = 0;
  let fps = 0;

  function frame(now: number): void {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    // ações (E / R ou botões de toque)
    if (input.justPressed('KeyE')) ix.trigger(0);
    if (input.justPressed('KeyR')) ix.trigger(1);

    acc += dt;
    while (acc >= Physics.STEP) {
      player.update(Physics.STEP, input, cam.yaw);
      physics.step();
      acc -= Physics.STEP;
    }
    if (player.position.y < -10) player.teleport(info.spawn);

    player.syncVisual(Math.min(1, dt * 20));
    ix.update(dt, player.feet(), player.facing);
    cam.update(dt, input, player.cameraTarget());
    // câmera colada no personagem (parede atrás): esconde o boneco para não tapar a visão
    player.root.visible = camera.position.distanceTo(player.cameraTarget()) > 0.9;
    audio.update(camera.position.clone().lerp(player.cameraTarget(), 0.6));

    const actions = ix.current ? ix.current.actions().slice(0, 2) : [];
    const labels = actions.map((a) => a.label);
    hud.setPrompt(ix.current ? ix.current.name : null, labels);
    touchUi?.setActions(labels);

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
      hud.setDebug(`${fps} fps · x ${p.x.toFixed(1)} y ${p.y.toFixed(2)} z ${p.z.toFixed(1)}`);
    }

    renderer.render(scene, camera);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // acesso para testes automatizados e depuração no console
  (window as unknown as { __game: unknown }).__game = { player, cam, physics, scene, ix, input, hud };
}

start().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', `<div class="loading">Erro ao iniciar: ${String(err)}</div>`);
});
