import * as THREE from 'three';
import { Physics } from './core/Physics';
import { Input } from './core/Input';
import { AudioManager } from './core/Audio';
import { GameClock } from './core/GameClock';
import { DayNight } from './world/DayNight';
import { Builder } from './world/Builder';
import { buildVilaVerde } from './world/VilaVerde';
import { buildPlayerHouse } from './world/PlayerHouse';
import { Player } from './player/Player';
import { ThirdPersonCamera } from './player/ThirdPersonCamera';
import { Interactions } from './interaction/Interaction';
import { Hud } from './ui/Hud';
import { TouchControls, isTouchDevice } from './ui/TouchControls';
import { ShopPanel } from './ui/ShopPanel';
import { Wallet, brl } from './economy/Wallet';
import { buildBodega } from './world/Bodega';
import { buildPadaria } from './world/Padaria';
import { Job } from './economy/Jobs';
import { BagPanel } from './ui/BagPanel';
import { payphone } from './interaction/payphone';
import { Places } from './world/Places';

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

  // ---------- mundo, jogador, interação ----------
  const builder = new Builder(scene, physics);
  const info = buildVilaVerde(builder);
  const input = new Input(renderer.domElement);
  const hud = new Hud(touch);
  const audio = new AudioManager();
  const clock = new GameClock();
  const dayNight = new DayNight(scene, renderer, builder, audio, touch ? 1024 : 2048, touch ? 32 : 45);

  // o jogador é criado depois da casa (o spawn fica lá dentro), mas os objetos
  // da casa precisam de uma referência a ele: usamos um "atalho" preguiçoso
  let player!: Player;
  const ix = new Interactions(physics, () => player.collider);
  const wallet = new Wallet();
  const panel = new ShopPanel();
  const bag = new BagPanel(wallet);
  const job = new Job('padaria');
  const anyPanel = () => panel.isOpen || bag.isOpen;
  const ctx = {
    wallet,
    panel,
    job,
    wakeHour: () => (job.hired ? 5 : 6),
    b: builder,
    ix,
    audio,
    hud,
    clock,
    get player() {
      return player;
    },
  };
  const house = buildPlayerHouse(builder, ctx);
  const bodega = buildBodega(ctx, info.bodegaX);
  const padaria = buildPadaria(ctx, info.padariaX);
  payphone(ctx, new THREE.Vector3(22, 1.45, 7.95));
  job.onEvent((msg) => hud.toast(msg, 6));
  const places = new Places(info.shopFronts);
  const showMoney = () => {
    const d = wallet.totalDebt();
    hud.setMoney(brl(wallet.cents), d > 0 ? `Fiado: ${brl(d)}` : null);
  };
  wallet.onChange(showMoney);
  showMoney();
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
    else if (wasLocked && started && !anyPanel()) hud.setPaused(true);
  });
  renderer.domElement.addEventListener('click', () => {
    if (started && !touch && !input.pointerLocked && !anyPanel()) input.lockPointer(renderer.domElement);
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
  let wasPanel = false;

  function frame(now: number): void {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    // ações (E / R ou botões de toque)
    // (com o painel de compra aberto o jogo não anda)
    if (!anyPanel()) {
      if (input.justPressed('KeyE')) ix.trigger(0);
      if (input.justPressed('KeyR')) ix.trigger(1);
      if (input.justPressed('KeyI') && started) bag.open((_id, msg) => hud.toast(msg));
      if (wasPanel && !touch && !anyPanel()) input.lockPointer(renderer.domElement);
    } else if (input.justPressed('Escape') || (bag.isOpen && input.justPressed('KeyI'))) {
      panel.close();
      bag.close();
    }
    if (anyPanel() && !wasPanel && document.pointerLockElement) document.exitPointerLock();
    wasPanel = anyPanel();

    // relógio (segurar T acelera 40x, para testar)
    clock.speed = input.isDown('KeyT') ? 40 : 1;
    clock.update(dt);

    acc += dt;
    while (acc >= Physics.STEP) {
      if (!anyPanel()) player.update(Physics.STEP, input, cam.yaw);
      physics.step();
      acc -= Physics.STEP;
    }
    if (player.position.y < -10) player.teleport(info.spawn);

    player.syncVisual(Math.min(1, dt * 20));
    ix.update(dt, player.feet(), player.facing);
    places.update(dt, clock);
    cam.update(dt, input, player.cameraTarget());
    // câmera colada no personagem (parede atrás): esconde o boneco para não tapar a visão
    player.root.visible = camera.position.distanceTo(player.cameraTarget()) > 0.9;
    audio.update(camera.position.clone().lerp(player.cameraTarget(), 0.6));

    const actions = ix.current ? ix.current.actions().slice(0, 2) : [];
    const labels = actions.map((a) => a.label);
    hud.setPrompt(ix.current ? ix.current.name : null, labels);
    touchUi?.setActions(labels);

    const p = player.root.position;
    dayNight.update(clock, p, camera.position);
    const rent = clock.rentText();
    hud.setClock(clock.timeText(), clock.dateText(), rent.text, rent.late, clock.speed > 1);
    job.update(clock);
    hud.setJob(job.hired ? `Padaria: ${job.nextShiftText(clock).toLowerCase()}` : null);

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
  (window as unknown as { __game: unknown }).__game = { player, cam, physics, scene, ix, input, hud, clock, dayNight, wallet, panel, bag, job, places, bodega, padaria };
}

start().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', `<div class="loading">Erro ao iniciar: ${String(err)}</div>`);
});
