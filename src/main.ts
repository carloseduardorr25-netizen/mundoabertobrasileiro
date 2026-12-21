import * as THREE from 'three';
import { Physics } from './core/Physics';
import { Input } from './core/Input';
import { AudioManager } from './core/Audio';
import { GameClock } from './core/GameClock';
import { DayNight } from './world/DayNight';
import { Builder } from './world/Builder';
import { DetailCull } from './world/DetailCull';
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
import { Needs, NEED_LABELS, type NeedId } from './economy/Needs';
import { Household, PowerMeter } from './economy/Household';
import { buildSocorro } from './world/Neighbors';
import { seat } from './interaction/props';
import { Places } from './world/Places';
import { Garage, Vehicle } from './vehicles/Vehicle';
import { Traffic } from './vehicles/Traffic';
import { terrainAt, setCity } from './world/Terrain';
import { CityData } from './world/city/CityData';
import { City } from './world/city/City';
import { Minimap } from './ui/Minimap';

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

async function start(): Promise<void> {
  const loading = document.createElement('div');
  loading.className = 'loading';
  loading.textContent = 'Carregando o Bairro Real...';
  document.body.appendChild(loading);

  const touch = isTouchDevice();
  const physics = new Physics();
  await physics.init();
  // mapa da cidade inteira (relevo, ruas, calçadas, água)
  const cityData = await CityData.load(import.meta.env.BASE_URL + 'mapa/cidade.json', (f) => {
    loading.textContent = `Carregando a cidade... ${Math.round(f * 100)}%`;
  });
  setCity(cityData);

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
  // a neblina fecha antes do fim da câmera; no celular enxerga um pouco menos
  const fogFar = touch ? 330 : 460;
  const camera = new THREE.PerspectiveCamera(touch ? 68 : 62, window.innerWidth / window.innerHeight, 0.25, fogFar + 40);

  // ---------- mundo, jogador, interação ----------
  const city = new City(cityData, scene, physics, { loadRadius: touch ? 375 : 500, colliderRadius: 150 });
  const builder = new Builder(scene, physics);
  const info = buildVilaVerde(builder);
  const input = new Input(renderer.domElement);
  const hud = new Hud(touch);
  const audio = new AudioManager();
  const clock = new GameClock();
  const dayNight = new DayNight(scene, renderer, builder, audio, touch ? 1024 : 2048, touch ? 32 : 45, fogFar);

  // o jogador é criado depois da casa (o spawn fica lá dentro), mas os objetos
  // da casa precisam de uma referência a ele: usamos um "atalho" preguiçoso
  let player!: Player;
  const ix = new Interactions(physics, () => player.collider);
  const wallet = new Wallet();
  const panel = new ShopPanel();
  const needs = new Needs();
  const meter = new PowerMeter({ x0: -16.5, x1: -6.5, z0: 13, z1: 27.3 });
  const household = new Household(meter);
  const bag = new BagPanel(wallet, needs);
  const openBag = () => bag.open((_id, msg) => hud.toast(msg));
  const job = new Job('padaria');
  const anyPanel = () => panel.isOpen || bag.isOpen;
  const ctx = {
    wallet,
    panel,
    job,
    wakeHour: () => (job.hired ? 5 : 6),
    needs,
    meter,
    openBag,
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
  buildSocorro(ctx, household);
  household.onEvent((msg) => hud.toast(msg, 7));
  // cadeiras e bancos da rua: todos dá para sentar
  for (const st of builder.seats) seat(ctx, st.name, st.pos, st.yaw, () => [], 'Sentar', 0.6);
  // sombra das árvores refresca de dia
  for (const sh of builder.shades) needs.addSource('calor', sh.pos, sh.radius, -18, () => clock.hour > 8 && clock.hour < 17);
  const inHouse = (pp: THREE.Vector3) => meter.inside(pp);
  needs.onEvent((ev) => {
    if (ev.kind === 'warn') hud.toast(ev.text, 4);
    else if (ev.kind === 'sleep') {
      hud.fade('Você apagou de sono...', () => {
        player.standUp();
        clock.advance(180);
        needs.add('energia', 35);
        hud.toast('Você dormiu onde estava. Melhor dormir na cama da próxima vez!', 5);
      });
    } else if (ev.kind === 'faint') {
      hud.fade('Você desmaiou...', () => {
        player.standUp();
        clock.advance(180);
        needs.fome = Math.max(needs.fome, 35);
        needs.sede = Math.max(needs.sede, 35);
        needs.starving = 0;
        const paid = wallet.pay(500);
        if (!household.evicted) player.teleport(house.bed);
        hud.toast(`Um vizinho te achou desmaiado e te levou pra casa${paid ? ' (e comprou soro na farmácia: R$ 5,00)' : ''}. Coma e beba água!`, 7);
      });
    }
  });
  // veículos: sua bicicleta na calçada e o fusca do primo Joca na rua
  const garage = new Garage();
  const bike = garage.add(new Vehicle(ctx, { kind: 'bike', name: 'Sua bicicleta', color: '#1f5fbf', pos: new THREE.Vector3(-5.0, 0.45, 19.0), heading: 0 }));
  const car = garage.add(new Vehicle(ctx, { kind: 'car', name: 'Fusca do primo Joca', color: '#c8262b', pos: new THREE.Vector3(2.4, 0, 31), heading: Math.PI }));
  const moto = garage.add(new Vehicle(ctx, { kind: 'moto', name: 'Cinquentinha 50cc', color: '#7a1414', pos: new THREE.Vector3(-2.6, 0, 24.5), heading: Math.PI }));
  const traffic = new Traffic(ctx, garage);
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

  // peças de cenário do protótipo: junta por material (menos chamadas de desenho no celular)
  const baked = builder.bake();
  // gente, carros e móveis longe da câmera somem (voltam ao chegar perto)
  const detail = new DetailCull(scene, touch ? 45 : 90);

  const touchUi = touch ? new TouchControls(input) : null;
  const minimap = new Minimap(cityData, touch);

  // monta o chão e as ruas em volta (o resto entra aos poucos enquanto o jogador anda)
  loading.textContent = 'Montando as ruas...';
  await nextFrame();
  city.prime(player.position.x, player.position.z);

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
  let lastNeedMin = clock.minutes;
  const INDOORS = new Set(['Sua casa (alugada)', 'Bodega do Seu Zé', 'Padaria Pão Quente']);
  // último lugar seguro (no chão seco), para voltar se cair na água funda ou por um buraco
  const safeFoot = info.spawn.clone();
  const safeCar = new Map<Vehicle, { pos: THREE.Vector3; heading: number }>();
  let safeT = 0;
  let zoneT = 0;
  let zoneName = '';
  const needOrder: NeedId[] = ['fome', 'sede', 'energia', 'higiene', 'calor', 'diversao'];

  function frame(now: number): void {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    // ações (E / R ou botões de toque)
    // (com o painel de compra aberto o jogo não anda)
    if (!anyPanel()) {
      if (input.justPressed('KeyE')) ix.trigger(0);
      if (input.justPressed('KeyR')) ix.trigger(1);
      if (input.justPressed('KeyI') && started) openBag();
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
      if (!anyPanel()) {
        player.update(Physics.STEP, input, cam.yaw);
        garage.step(Physics.STEP, input, needs.speedFactor());
      }
      physics.step();
      acc -= Physics.STEP;
    }
    rescue(dt);

    garage.syncVisual(dt);
    traffic.update(anyPanel() ? 0 : dt);
    player.syncVisual(Math.min(1, dt * 20));
    // dirigindo: câmera atrás do veículo, mais longe no carro
    const drv = garage.driving;
    cam.follow = drv && Math.abs(drv.speed) > 0.5 && drv.speed > -0.5 ? drv.heading + Math.PI : null;
    cam.minDistance = drv ? (drv.kind === 'car' ? 6.8 : drv.kind === 'moto' ? 5.0 : 4.6) : 0;
    cam.ignore = drv ? drv.collider : null;
    touchUi?.setDriving(!!drv);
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
    // necessidades, luz e contas
    const hours = Math.max(0, clock.minutes - lastNeedMin) / 60;
    lastNeedMin = clock.minutes;
    const zoneNow = info.zones.find((z) => p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ);
    needs.update(hours, {
      feet: player.feet(),
      lying: player.anchor?.kind === 'lie',
      sitting: player.anchor?.kind === 'sit',
      indoors: !!zoneNow && INDOORS.has(zoneNow.name),
      sun: Math.max(0, Math.sin((Math.PI * (clock.hour - 5.5)) / 12)),
      working: job.onDuty,
    });
    meter.update(hours);
    household.update(clock);
    player.speedMul = needs.speedFactor() * terrainAt(p.x, p.z).walk;
    // pedalar cansa e dá sede; dar uma volta de carro distrai
    if (drv && Math.abs(drv.speed) > 1) {
      if (drv.kind === 'bike') {
        needs.add('energia', -7 * hours);
        needs.add('sede', -5 * hours);
        needs.add('diversao', 4 * hours);
      } else needs.add('diversao', (drv.kind === 'moto' ? 8 : 6) * hours);
    }
    if (drv) {
      const ahead = traffic.ahead();
      hud.setVehicle(`${Math.round(drv.kmh())} km/h`, [`${drv.kind === 'car' ? 'Fusca' : drv.kind === 'moto' ? 'Moto 50cc' : 'Bicicleta'} · ${drv.terrain.nome}`, ...(ahead ? [ahead] : [])], !!ahead && ahead.includes('VERMELHO'));
    } else hud.setVehicle(null);
    hud.setNeeds(needOrder.map((id) => ({ id, label: NEED_LABELS[id], value: needs.get(id), inverse: id === 'calor' })));
    house.frontDoor.blockedMsg = household.evicted && !inHouse(player.feet()) ? 'Tem um cadeado na porta! Dona Socorro só tira quando você pagar o aluguel atrasado.' : null;
    if (house.frontDoor.blockedMsg && house.frontDoor.open) house.frontDoor.close();
    const rent = household.rentText(clock);
    hud.setClock(clock.timeText(), clock.dateText(), rent.text, rent.late, clock.speed > 1);
    hud.setBill(household.billText(clock));
    job.update(clock);
    hud.setJob(job.hired ? `Padaria: ${job.nextShiftText(clock).toLowerCase()}` : null);

    // onde estou: lugar do protótipo, ou a rua e o bairro da cidade
    zoneT -= dt;
    if (zoneT <= 0) {
      zoneT = 0.3;
      const zone = info.zones.find((z) => p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ);
      if (zone) zoneName = zone.name;
      else {
        const hit = cityData.viaAt(p.x, p.z, 1.5);
        const reg = cityData.regionAt(p.x, p.z);
        zoneName = hit && hit.via.nome ? (reg ? `${hit.via.nome} · ${reg.nome}` : hit.via.nome) : reg ? reg.nome : 'Fortaleza';
      }
    }
    hud.setZone(zoneName);
    city.update(p.x, p.z);
    minimap.update(dt, p.x, p.z, cam.yaw, drv ? drv.heading : player.facing, drv ? Math.abs(drv.speed) : 0);

    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      fps = Math.round(fpsFrames / fpsTime);
      fpsFrames = 0;
      fpsTime = 0;
      const st = city.stats();
      const ri = renderer.info.render;
      hud.setDebug(`${fps} fps · x ${p.x.toFixed(1)} y ${p.y.toFixed(2)} z ${p.z.toFixed(1)} · ${st.blocks} blocos · ${ri.calls} draw · ${Math.round(ri.triangles / 1000)}k tri`);
    }

    detail.update(dt, camera.position);
    renderer.render(scene, camera);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  /** Água funda ou buraco no mapa: volta para o último lugar seguro. */
  function rescue(dt: number): void {
    const drv = garage.driving;
    const here = drv ? drv.position : player.position;
    const ground = cityData.heightAt(here.x, here.z);
    const water = cityData.waterLevelAt(here.x, here.z);
    const depth = water === null ? 0 : water - Math.max(ground, here.y - (drv ? 0 : 0.9));
    const lost = here.y < ground - 4;
    if (drv) {
      if (depth > 0.75 || lost) {
        const back = safeCar.get(drv);
        if (back) drv.place(back.pos, back.heading);
        else drv.place(new THREE.Vector3(here.x, ground + 0.5, here.z), drv.heading);
        hud.toast(lost ? 'O veículo caiu num buraco. Trouxemos de volta!' : drv.kind === 'bike' ? 'Água demais! Você empurrou a bicicleta de volta pra rua.' : 'O motor afogou! Um reboque trouxe de volta pra rua.', 4);
        return;
      }
    } else if (!player.anchor && (depth > 1.25 || lost)) {
      player.teleport(safeFoot);
      hud.toast(lost ? 'Você caiu num buraco do mapa e voltou.' : 'Água funda! Você não sabe nadar: voltou pra beira.', 4);
      return;
    }
    // guarda o lugar seguro de meio em meio segundo (no chão e fora da água)
    safeT -= dt;
    if (safeT > 0) return;
    safeT = 0.5;
    if (depth > 0.2 || here.y > ground + 2.5 && !cityData.inPrototype(here.x, here.z)) return;
    if (drv) {
      if (Math.abs(drv.speed) < 12) safeCar.set(drv, { pos: drv.position.clone(), heading: drv.heading });
    } else if (!player.anchor) safeFoot.copy(player.position).add(new THREE.Vector3(0, 0.3, 0));
  }
  requestAnimationFrame(frame);

  // acesso para testes automatizados e depuração no console
  (window as unknown as { __game: unknown }).__game = { player, cam, physics, scene, renderer, ix, input, hud, clock, dayNight, wallet, panel, bag, job, places, bodega, padaria, needs, meter, household, house, garage, bike, car, moto, traffic, city, cityData, minimap, baked, detail };
}

start().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', `<div class="loading">Erro ao iniciar: ${String(err)}</div>`);
});
