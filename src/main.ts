import { ImagemAlta } from './visual/ImagemAlta';
import { CEU_DE_AGORA, CEU_FINO, NIVEL } from './visual/nivel';
import * as THREE from 'three';
import { Sujeira } from './world/city/Sujeira';
import { DetalhesDaRua } from './world/city/DetalhesDaRua';
import { Physics } from './core/Physics';
import { Input } from './core/Input';
import { AudioManager } from './core/Audio';
import { GameClock } from './core/GameClock';
import { Cofre, Salvo, lista, num, type JogoSalvo } from './core/Salvo';
import { Ceu } from './world/Ceu';
import { DayNight } from './world/DayNight';
import { Builder } from './world/Builder';
import { DetailCull } from './world/DetailCull';
import { montaComeco } from './world/Comeco';
import { HOUSE, buildPlayerHouse } from './world/PlayerHouse';
import { FOOT_OFFSET, Player } from './player/Player';
import { ThirdPersonCamera } from './player/ThirdPersonCamera';
import { Interactions } from './interaction/Interaction';
import { Hud, type Aviso, type Necessidade } from './ui/Hud';
import type { Icone } from './ui/icones';
import { AjustaHud } from './ui/AjustaHud';
import { Medidor } from './ui/Medidor';
import { Menu, type Resumo } from './ui/Menu';
import { TouchControls, isTouchDevice } from './ui/TouchControls';
import { ShopPanel } from './ui/ShopPanel';
import { Wallet, brl } from './economy/Wallet';
import { buildBodega } from './world/Bodega';
import { ocupa, ocupado } from './world/comercio/util';
import { buildFliperama } from './world/comercio/Fliperama';
import { buildBar } from './world/comercio/Bar';
import { buildLanHouse } from './world/comercio/LanHouse';
import { buildSalao } from './world/comercio/Salao';
import { buildFarmacia } from './world/comercio/Farmacia';
import { buildRestaurante } from './world/comercio/Restaurante';
import { buildLocadora } from './world/comercio/Locadora';
import { Locacao } from './economy/Locacao';
import type { PlaceId } from './economy/Schedule';
import { buildPadaria } from './world/Padaria';
import { Job } from './economy/Jobs';
import { Visual } from './visual/Visual';
import { Comer } from './comer/Comer';
import { BagPanel } from './ui/BagPanel';
import { payphone } from './interaction/payphone';
import { Needs, NEED_LABELS, type NeedId } from './economy/Needs';
import { Household, PowerMeter, Relogio } from './economy/Household';
import { Papel } from './ui/Papel';
import { ligaVibra, vibra } from './core/Vibra';
import { Celular } from './celular/Celular';
import { Aparelho } from './celular/Aparelho';
import { CelularNaMao } from './celular/naMao';
import { Recados } from './celular/recados';
import { familia } from './celular/agenda';
import { tomada } from './celular/tomada';
import { SONS, TOQUES } from './celular/toques';
import { Controle } from './core/Controle';
import { buildSocorro } from './world/Neighbors';
import { seat } from './interaction/props';
import { Places } from './world/Places';
import { MODELOS } from './vehicles/catalogo';
import { Garage, FRACO, FUMACA, RESERVA, type Vehicle } from './vehicles/Vehicle';
import { novoVeiculo } from './vehicles/novo';
import { Transito } from './vehicles/Transito';
import { Onibus } from './vehicles/Onibus';
import { OnibusEscolar } from './escola/OnibusEscolar';
import { DECK } from './world/natureza/mata';
import { PIER } from './world/marcos/dados';
import type { PropCtx } from './interaction/props';
import { Radio } from './radio/Radio';
import { RadioDoCarro } from './radio/RadioDoCarro';
import { Acontecimentos } from './rua/Acontecimentos';
import { Ambulantes } from './rua/Ambulantes';
import { CarroDeSom } from './rua/CarroDeSom';
import { Promocao } from './rua/Promocao';
import { Baloes } from './rua/Baloes';
import { Amizade } from './amizade/Amizade';
import { Paqueras } from './amizade/Paqueras';
import { emPier } from './world/marcos/pier';
import { LICEU } from './world/servicos/Planta';
import { Escolha } from './ui/Escolha';
import { fabrica, nivelaFeitos, type NomeFeito } from './vehicles/oficina';
import { reflexoDoCeu } from './vehicles/oficina/pintura';
import { Colisoes } from './world/Colisoes';
import { Dev } from './ui/Dev';
import { COR_DE_FABRICA, criaDeTeste, pegaParaTeste, tiraDeTeste } from './vehicles/teste';
import { groundHeight, terrainAt, setCity, setDesenhado } from './world/Terrain';
import { CityData } from './world/city/CityData';
import { City } from './world/city/City';
import { carregaPlacas } from './world/city/placas';
import { Heliponto } from './world/city/Heliponto';
import { Terraco } from './world/city/Terraco';
import { Lagoa } from './world/city/Lagoa';
import { Cachoeiras } from './world/natureza/Cachoeiras';
import { luzesDosMarcos, marcoEm, nivelDoMar } from './world/marcos';
import { luzesDosPostos } from './world/postos/desenho';
import { Postos } from './world/postos/Postos';
import { luzesDasOficinas } from './world/oficinas/desenho';
import { LOJAS } from './world/lojas/dados';
import { luzesDasLojas } from './world/lojas/desenho';
import { Lojas } from './world/lojas/Lojas';
import { Meus } from './vehicles/Meus';
import { Oficinas } from './world/oficinas/Oficinas';
import { Cinema } from './ui/Cinema';
import { Marcos } from './world/marcos/Uso';
import { Serra } from './world/natureza/Serra';
import { Luzinhas } from './world/natureza/Luzinhas';
import { Longe } from './world/natureza/Longe';
import { Mar } from './world/natureza/Mar';
import { Praia } from './world/natureza/Praia';
import { Crime } from './crime/Crime';
import { Corpo } from './corpo/Corpo';
import { Pets } from './pets/Pets';
import { Treino } from './corpo/Treino';
import { Pesca } from './pesca/Pesca';
import { Lazer } from './lazer/Lazer';
import { luzesDoLazer } from './lazer/terreno';
import { Trofeus } from './trofeus/Trofeus';
import { Noite } from './noite/Noite';
import type { Mundo } from './noite/mundo';
import { luzesDoBaile } from './noite/baile/Baile';
import { luzesDaBalada } from './noite/balada/Balada';
import { luzesDoCinema } from './noite/cinema/Cinema';
import { luzesDoGrau } from './noite/grau/Grau';
import { LARGADA, RUA } from './noite/racha/pista';
import { luzesDoRacha } from './noite/racha/Racha';
import { luzesDoCampo } from './policia/lugar';
import { Policial } from './policia/Policial';
import { BOCA } from './crime/armas/dados';
import { Bichos } from './world/bichos/Bichos';
import { Moradores } from './world/moradores/Moradores';
import { AoAr } from './world/servicos/AoAr';
import { noMapaGrande } from './world/servicos/noMapa';
import { Servicos } from './world/servicos/Servicos';
import { Interiores } from './world/servicos/Interiores';
import { Imoveis } from './imoveis/Imoveis';
import { Negocios } from './negocios/Negocios';
import { NaRuaDosNegocios } from './negocios/banca';
import { Estadia } from './hotel/Estadia';
import { Garagens } from './imoveis/Garagens';
import { NaRua } from './imoveis/naRua';
import { LUZ, acendeAsDePerto, fechaOsDePerto, lugarFechado, luzNosObjetos } from './world/city/luz';
import { Minimap } from './ui/Minimap';
import { BigMap, type MapMark, type MapPoi } from './ui/BigMap';
import { Ajustes } from './ui/Ajustes';
import { Caderno } from './ui/Caderno';
import { Tarefas } from './historia/Tarefas';
import { Abertura } from './historia/Abertura';
import { Palco } from './historia/Palco';
import { mostraVagas, paginas, type MundoDoCaderno } from './historia/anotacoes';
import { Trilha } from './trabalhos/entregas/Trilha';
import { MISSOES, PONTO, VIZINHO } from './crime/faccao/dados';
import { CAPITULOS } from './escola/historia/capitulos';
import { nomeDaVia } from './world/city/CityData';

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** Ícone de cada loja no mapa grande. */
const NO_MAPA: Record<PlaceId, { cor: string; sigla: string }> = {
  bodega: { cor: '#e67e22', sigla: 'B' },
  padaria: { cor: '#c0392b', sigla: 'P' },
  fliperama: { cor: '#1d2b4a', sigla: 'F' },
  bar: { cor: '#7e231b', sigla: 'B' },
  lanhouse: { cor: '#24507e', sigla: 'L' },
  salao: { cor: '#c2185b', sigla: 'S' },
  farmacia: { cor: '#1e7a3b', sigla: '+' },
  restaurante: { cor: '#8a3f1c', sigla: 'R' },
  locadora: { cor: '#5a4bb0', sigla: 'V' },
};

/** Os da água, amarrados no cais da lagoa: cor, lugar (x, z) e rumo. */
const BARCOS: [NomeFeito, string, number, number, number][] = [
  ['pedalinho', '#2467b8', 740.7, 509.3, 0], ['barquinho', '#1f6db0', 744.6, 512.27, Math.PI / 2],
  ['lancha', '#c0202a', 753.4, 512.55, Math.PI / 2], ['jetski', '#f2c21a', 757.6, 509.4, 0],
];
const NECESSIDADES: [NeedId, Icone][] = [
  ['fome', 'comer'],
  ['sede', 'agua'],
  ['energia', 'energia'],
  ['higiene', 'banho'],
  ['calor', 'calor'],
  ['diversao', 'rir'],
];

async function start(): Promise<void> {
  const loading = document.createElement('div');
  loading.className = 'loading';
  loading.textContent = 'Carregando o Bairro Real...';
  document.body.appendChild(loading);

  const touch = isTouchDevice();
  // o jogo salvo é procurado enquanto o mapa carrega
  const cofre = new Cofre();
  const procura = cofre.procura();
  const physics = new Physics();
  await physics.init();
  // mapa da cidade inteira (relevo, ruas, calçadas, água)
  const [cityData] = await Promise.all([
    CityData.load(import.meta.env.BASE_URL + 'mapa/cidade.json', (f) => {
      loading.textContent = `Carregando a cidade... ${Math.round(f * 100)}%`;
    }),
    carregaPlacas().catch((err) => console.warn('as placas não carregaram:', err)),
  ]);
  setCity(cityData);
  await fabrica(touch, (f) => {
    loading.textContent = `Montando os veículos... ${Math.round(f * 100)}%`;
  });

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
  luzNosObjetos();
  const ceu = new Ceu();
  reflexoDoCeu(ceu.cores);
  Object.assign(CEU_DE_AGORA, { gTopo: ceu.cores.uTopo, gHor: ceu.cores.uHor, gSol: ceu.cores.uSol, gDir: ceu.cores.uDir, gDia: ceu.cores.uDia });
  const alcanceSombra = touch ? 34 : 48;
  const city = new City(
    cityData,
    scene,
    physics,
    {
      loadRadius: touch ? 375 : 500,
      colliderRadius: 150,
      // (cada parede sólida custa processador a todo instante: só as de perto; o carro mais rápido leva mais de 1 s até lá)
      propRadius: 50,
      shadowRadius: alcanceSombra * 1.4,
      detailRadius: touch ? 120 : 220,
      wireRadius: touch ? 110 : 160,
      signRadius: touch ? 190 : 330,
      placasLeves: touch,
    },
    ceu.cores,
  );
  setDesenhado(city);
  const builder = new Builder(scene, physics);
  const info = montaComeco(builder, city);
  const lagoa = new Lagoa(builder, city);
  const heliponto = new Heliponto(builder, city);
  const terraco = new Terraco(builder, city);
  const serra = new Serra(builder, city);
  const outrasLuzes = [...lagoa.lampadas, ...heliponto.lampadas, ...terraco.lampadas, ...serra.lampadas, ...luzesDosMarcos(cityData), ...luzesDosPostos(cityData), ...luzesDasOficinas(cityData), ...luzesDasLojas(cityData), ...luzesDoLazer(cityData), ...luzesDoRacha(cityData), ...luzesDoGrau(cityData), ...luzesDoBaile(cityData), ...luzesDaBalada(cityData), ...luzesDoCinema(cityData), ...luzesDoCampo(cityData)];
  city.iluminar(outrasLuzes);
  const luzinhas = new Luzinhas(scene, cityData, outrasLuzes, serra.vermelhas);
  const longe = new Longe(scene, cityData);
  const sujeira = new Sujeira(scene, city, touch ? 62 : 95);
  new DetalhesDaRua(scene, city, sujeira);
  const input = new Input(renderer.domElement);
  const hud = new Hud(touch);
  const audio = new AudioManager();
  const cachoeiras = new Cachoeiras(builder, city, audio);
  const mar = city.agua.costa ? new Mar(scene, cityData, city.agua.costa, city.agua.mat.uniforms, audio) : null;
  const clock = new GameClock();
  const dayNight = new DayNight(scene, renderer, ceu, audio, touch ? 1024 : 2048, alcanceSombra, fogFar, touch);

  // o jogador é criado depois da casa (o spawn fica lá dentro), mas os objetos
  // da casa precisam de uma referência a ele: usamos um "atalho" preguiçoso
  let player!: Player;
  const ix = new Interactions(physics, () => player.collider);
  const wallet = new Wallet();
  const panel = new ShopPanel();
  const escolha = new Escolha();
  const needs = new Needs();
  // banho de cachoeira: limpa e refresca
  for (const p of cachoeiras.banhos) {
    needs.addSource('higiene', p, 4.5, 240, () => true);
    needs.addSource('calor', p, 4.5, -250, () => true, true);
  }
  const meter = new PowerMeter(HOUSE);
  const hidrometro = new Relogio(HOUSE);
  const household = new Household(meter, hidrometro);
  const papel = new Papel(clock, () => vaiNaLoterica());
  const bag = new BagPanel(wallet, needs);
  const celular = new Celular({
    clock, wallet,
    temLuz: () => !meter.cut,
    som: (q) => audio.canta(SONS[q] ?? [], q === 'tecla' ? 0.6 : 1),
    toca: (n) => {
      audio.canta(TOQUES[n]?.notas ?? []);
      vibra(0.5, 500);
    },
    aviso: (t, seg) => hud.toast(t, seg),
  });
  celular.contatos = () => familia(clock);
  const aparelho = new Aparelho(celular);
  const naMao = new CelularNaMao(() => player.look);
  /** Comprou: abre sozinho com a explicação assim que a loja fechar o painel. */
  let abreCelular = false;
  wallet.ganhou = (id) => {
    celular.ganhou(id);
    if (id === 'celular') abreCelular = true;
  };
  const pegaCelular = () => {
    if (!celular.tem) return hud.toast('Você ainda não tem celular. Vende na loja de eletrônicos, por R$ 120,00.', 5);
    if (celular.naTomada) return hud.toast('O celular ficou no carregador, no criado-mudo do quarto.', 4);
    if (!celular.ligado) return hud.toast('O celular está sem bateria. Carregue no criado-mudo do quarto.', 4);
    if (player.emCena || crime?.preso) return hud.toast('Agora não dá para usar o celular.', 3);
    if (crime?.arsenal.sacada) crime.arsenal.guardaNaCintura();
    if (document.pointerLockElement) document.exitPointerLock();
    aparelho.abre();
  };
  // quem está ligando, no alto da tela
  const ligando = document.createElement('div');
  ligando.className = 'cel-ligando';
  ligando.hidden = true;
  ligando.innerHTML = `<span></span><button class="sim">Atender</button><button class="nao">Recusar</button>`;
  document.body.appendChild(ligando);
  for (const ev of ['pointerdown', 'touchstart']) ligando.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  ligando.querySelector('.sim')!.addEventListener('click', () => pegaCelular());
  ligando.querySelector('.nao')!.addEventListener('click', () => celular.recusa());
  let telaDoCelular = '';
  const mostraCelular = () => {
    const c = celular.chamada;
    const agora = `${c?.nome ?? ''}|${celular.tem}|${celular.novas}|${aparelho.isOpen}`;
    if (agora === telaDoCelular) return;
    telaDoCelular = agora;
    ligando.hidden = !c || aparelho.isOpen;
    if (c) ligando.querySelector('span')!.textContent = `${c.nome} está ligando${isTouchDevice() ? '' : ' (L atende)'}`;
    const b = document.querySelector<HTMLElement>('.tbtn-cel');
    b?.classList.toggle('hidden', !celular.tem);
    b?.classList.toggle('tocando', !!c);
    if (b) b.dataset.n = String(celular.novas);
  };
  const openBag = () => bag.open((_id, msg) => hud.toast(msg));
  const job = new Job('padaria');
  // o que o jogo salva sozinho; na volta, as partes são chamadas nesta ordem (os objetos da casa e
  // das lojas registram as deles quando são montados)
  const salvo = new Salvo(cityData.assinatura);
  salvo.parte('relogio', clock);
  salvo.parte('carteira', wallet, { importante: true });
  salvo.parte('necessidades', needs);
  salvo.parte('emprego', job, { importante: true });
  salvo.parte('luz', meter);
  salvo.parte('agua', hidrometro);
  salvo.parte('casa', household, { importante: true });
  const fita = new Locacao();
  salvo.parte('locadora', fita, { importante: true });
  let crime: Crime | undefined;
  let imoveis: Imoveis | undefined;
  const hotel = new Estadia(clock);
  let negocios: Negocios | undefined;
  let dev: Dev | undefined;
  const anyPanel = () => panel.isOpen || bag.isOpen || escolha.isOpen || bigMap.isOpen || visual.escolhendo || caderno.isOpen || papel.isOpen || aparelho.isOpen || !!dev?.isOpen || !!crime?.lendo || !!(ctx as PropCtx).policial?.lendo;
  const comer: Comer = new Comer(() => ctx);
  const visual: Visual = new Visual(() => ctx);
  const caderno = new Caderno();
  comer.aoBeber = (id) => id === 'cerveja' && (ctx as PropCtx).noite?.balada.bebe(0.17);
  bag.mostra = (id) => comer.mostra(id);
  bag.avisa = (t) => hud.toast(t);
  const ctx = {
    wallet,
    panel,
    job,
    wakeHour: () => (job.hired ? 5 : 6),
    needs,
    meter,
    agua: hidrometro,
    openBag,
    comer,
    visual,
    fita,
    salvo,
    b: builder,
    ix,
    audio,
    hud,
    clock,
    escolha,
    /** (só existe depois que a cidade está montada) */
    get crime() {
      return crime;
    },
    get imoveis() {
      return imoveis;
    },
    hotel,
    get negocios() {
      return negocios;
    },
    get player() {
      return player;
    },
  };
  const house = buildPlayerHouse(builder, ctx, household, papel);
  const bodega = buildBodega(ctx, info.lojas.bodega);
  const padaria = buildPadaria(ctx, info.lojas.padaria);
  const { lojas } = info;
  const comercio = [
    buildFliperama(ctx, lojas.fliperama),
    buildBar(ctx, lojas.bar),
    buildLanHouse(ctx, lojas.lanhouse),
    buildSalao(ctx, lojas.salao),
    buildFarmacia(ctx, lojas.farmacia),
    buildRestaurante(ctx, lojas.restaurante),
    buildLocadora(ctx, lojas.locadora),
  ];
  payphone(ctx, new THREE.Vector3(30.5, 1.45, 7.95));
  const carregador = tomada(ctx, celular, new THREE.Vector3(-10.78, HOUSE.floor + 0.52, 24.86));
  const recados = new Recados(celular, { clock, casa: household, job });
  salvo.parte('celular', celular, { importante: true });
  salvo.parte('recados', recados, { importante: true });
  job.onEvent((msg) => hud.toast(msg, 6));
  const socorro = buildSocorro(ctx, household, info.vizinha);
  household.onEvent((msg) => hud.toast(msg, 7));
  // cadeiras e bancos da rua: todos dá para sentar
  for (const st of builder.seats) seat(ctx, st.name, st.pos, st.yaw, () => [], 'Sentar', 0.6);
  // a luz dos postes não entra na casa nem nas lojas
  lugarFechado(HOUSE.x0, HOUSE.z0, HOUSE.x1, HOUSE.z1, HOUSE.floor + HOUSE.wallH);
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
        const casa = imoveis!.acordaEm();
        if (casa) interiores.poe(casa, casa.portas[0]);
        else if (!household.evicted) player.teleport(house.bed);
        hud.toast(`Um vizinho te achou desmaiado e te levou pra casa${paid ? ' (e comprou soro na farmácia: R$ 5,00)' : ''}. Coma e beba água!`, 7);
      });
    }
  });
  // o primeiro veículo é a bicicleta, na calçada de casa; o resto se consegue jogando
  const garage = new Garage();
  const bike = garage.add(novoVeiculo(ctx, { id: 'bicicleta', modelo: 'bicicleta', name: 'Sua Magrela', color: COR_DE_FABRICA.bicicleta, pos: new THREE.Vector3(-5.0, 0.45, 19.0), heading: 0 }));
  // o táxi da cooperativa, parado no ponto (só anda no turno), e os das firmas, que vêm na hora do serviço
  garage.add(novoVeiculo(ctx, { id: 'santino', modelo: 'santino', name: MODELOS.santino.nome, color: COR_DE_FABRICA.santino, pos: new THREE.Vector3(-82.9, cityData.heightAt(-82.9, 63.8), 63.8), heading: Math.PI }));
  garage.daFirma = (modelo) => novoVeiculo(ctx, { id: modelo, modelo, name: MODELOS[modelo].nome, color: COR_DE_FABRICA[modelo], pos: new THREE.Vector3(-82.9, cityData.heightAt(-82.9, 50), 50), heading: Math.PI });
  for (const it of [...heliponto.itens, ...terraco.itens]) {
    ix.add({
      name: it.titulo,
      pos: it.pos,
      radius: 1.8,
      actions: () => [{
        label: it.acao,
        run: () => {
          if (ocupado()) return;
          ocupa();
          audio.oneShot('door', it.pos);
          hud.fade(it.texto, () => {
            city.prime(it.vai.x, it.vai.z);
            physics.step();
            player.teleport(it.vai.clone().setY(it.vai.y + FOOT_OFFSET));
            player.facing = it.olha;
            cam.yaw = it.olha + Math.PI;
            cam.snap();
          });
        },
      }],
    });
  }
  for (const [modelo, color, x, z, heading] of BARCOS) garage.add(novoVeiculo(ctx, { id: modelo, modelo, name: MODELOS[modelo].nome, color, pos: new THREE.Vector3(x, cityData.waterLevelAt(x, z) ?? 0, z), heading }));
  // na beira da Praia do Sol, dos dois lados do píer
  for (const [modelo, color, u, v] of [['jetski', '#c8262b', 27, -7], ['lancha', '#1f4fa8', 31, 8]] as const) {
    const { x, z } = emPier(u, v);
    garage.add(novoVeiculo(ctx, { id: `${modelo}-praia`, modelo, name: MODELOS[modelo].nome, color, pos: new THREE.Vector3(x, cityData.waterLevelAt(x, z) ?? 0, z), heading: Math.atan2(PIER.dx, PIER.dz) }));
  }
  const traffic = new Transito(ctx, garage, city, { celular: touch, camera });
  const onibus = new Onibus(ctx, traffic, city, escolha, (nome, pos, yaw, extra) => seat(ctx, nome, pos, yaw, extra));
  onibus.onChegou = (olha) => {
    cam.yaw = olha + Math.PI;
    cam.snap();
    // a rua em volta se povoa a partir da câmera: ela já vai junto
    camera.position.copy(player.position).add(new THREE.Vector3(-Math.sin(olha) * 4, 1.5, -Math.cos(olha) * 4));
    camera.updateMatrixWorld();
  };
  const places = new Places([bodega, padaria.store, ...comercio]);
  const showMoney = () => {
    hud.setMoney(brl(wallet.cents));
  };
  wallet.onChange(showMoney);
  showMoney();
  player = new Player(physics, scene, house.spawn);
  player.facing = Math.PI; // olhando para o sofá
  const cam = new ThirdPersonCamera(camera, physics, player.collider);
  cam.yaw = 0;
  cam.pitch = -0.3;

  // peças de cenário do começo do jogo: junta por material (menos chamadas de desenho no celular)
  const baked = builder.bake(city.nearMat, renderer);
  // gente e carros longe da câmera somem (voltam ao chegar perto), e também os interiores vistos de fora
  // Celular: há esquinas da cidade (a Rua da Pipa) com triângulos demais. Quando a tela enche, os
  // detalhes e os objetos pequenos aparecem de mais perto; quando esvazia, volta tudo devagar.
  let [cheia, aliviaT] = [0, 0];
  let tetoDosDetalhes = 1;
  const alivia = (dt: number) => {
    cheia = Math.max(cheia, renderer.info.render.triangles);
    if ((aliviaT += dt) < 0.12) return;
    const k = cheia > 285e3 ? detail.aperto - 0.15 : cheia < 235e3 ? detail.aperto + 0.03 : detail.aperto;
    detail.aperto = city.aperto = THREE.MathUtils.clamp(k, 0.5, tetoDosDetalhes);
    cheia = aliviaT = 0;
  };
  const detail = new DetailCull(scene, touch ? 45 : 90, builder.comodos, 30, builder.salas, (r) => city.recorta(r));

  const touchUi = touch ? new TouchControls(input) : null;
  const minimap = new Minimap(cityData, touch);

  // ---------- mapa grande (M ou tocar no minimapa) ----------
  const bigMap = new BigMap(cityData, minimap.base, minimap.ground, touch);
  // farol vermelho no ponto marcado (dá para ver de longe, voando)
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.3, 400, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  );
  beacon.name = 'farol do mapa';
  beacon.visible = false;
  scene.add(beacon);
  // e um anel no chão (o farol some quando a câmera chega perto)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.3, 3.2, 40),
    new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }),
  );
  ring.name = 'anel do mapa';
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);
  // os serviços da cidade: portas, interiores e o que se faz lá dentro
  const servicos = new Servicos(ctx, household, { scene, renderer, camera, city, dayNight, cam, player }, { garage, minimap, bigMap, job, touch, input });
  const { mercado, entregas, cozinha, oficios, escola } = servicos;
  const { interiores } = servicos;
  const olhaPara = onibus.onChegou!;
  const escolar = (escola.onibus = new OnibusEscolar(
    ctx, traffic, escola, onibus.rotas.map((r) => r.linha.rota),
    () => {
      const liceu = servicos.lista.find((s) => s.id === LICEU)!;
      interiores.poe(liceu, liceu.portas[0]);
      return interiores.dentro!;
    },
    (onde, olha) => {
      interiores.larga();
      city.prime(onde.x, onde.z);
      physics.step();
      player.teleport(onde);
      player.facing = olha;
      player.syncVisual(1);
      olhaPara(olha);
    },
  ));
  escolar.onChegou = (yaw) => {
    cam.yaw = yaw;
    player.facing = yaw + Math.PI;
    cam.snap();
  };

  // a história da escola também sai para a cidade: píer, praia, mirante e praças
  escola.historia.mundo = {
    cena: scene,
    sai: () => interiores.volta(),
    vai: (l, quem, prepara = true) => {
      const mar = Math.atan2(-PIER.dx, -PIER.dz);
      const no = (x: number, z: number, y: number | null, ry: number) => {
        if (prepara) (city.prime(x, z), physics.step());
        return { meio: new THREE.Vector3(x, y ?? cityData.heightAt(x, z) + 0.02, z), ry, raiz: scene, longe: 4.4 };
      };
      if (l === 'pier') {
        const q = emPier(73.4, 0);
        return no(q.x, q.z, nivelDoMar(cityData) + PIER.alto, mar);
      }
      if (l === 'praia') {
        const q = emPier(-9, 15);
        return no(q.x, q.z, null, mar);
      }
      if (l === 'mirante') {
        const v = serra.vista;
        return no(v.x + (DECK.x - v.x) * 0.35, v.z + (DECK.z - v.z) * 0.35, v.y, Math.atan2(DECK.x - v.x, DECK.z - v.z));
      }
      const s = servicos.lista.find((q) => q.id === (quem === 'beatriz' ? 12 : 49))!;
      return no(s.x, s.z, null, 0);
    },
    volta: (pos) => {
      city.prime(pos.x, pos.z);
      physics.step();
      player.teleport(pos);
      cam.snap();
    },
  };

  const praia = city.agua.costa ? new Praia(ctx, city, scene, city.agua.costa) : null;

  // postos, feira, campos, praças, terminal, mirante e cemitério
  const aoAr = new AoAr(ctx, {
    data: cityData, scene, lista: servicos.lista,
    onibus: () => bigMap.onibus,
    vista: serra.vista,
    verLinhas: () => {
      bigMap.mostraOnibus();
      openMap();
    },
  });
  const mundoDaRua = {
    data: cityData, scene, garage, lista: servicos.lista, cinema: new Cinema(touch), camera,
    chega: (x: number, z: number) => {
      city.prime(x, z);
      physics.step();
      cam.snap();
    },
  };
  const postos = new Postos(ctx, mundoDaRua);
  const oficinas = new Oficinas(ctx, mundoDaRua);
  const meus = new Meus(ctx, garage, (m) => LOJAS.some((l) => l.vendas.some((q) => q.modelo === m)));
  const lojasDeVeiculos = new Lojas(ctx, { data: cityData, scene, garage, lista: servicos.lista }, meus);
  // as casas à venda, com o corretor, e as que já são do jogador
  imoveis = new Imoveis(ctx, {
    household, interiores, lista: servicos.lista, celular, papel,
    roupas: () => house.roupas,
    salvaAgora: () => salva(true),
    marca: (x, z) => {
      bigMap.mark = { x, z };
      bigMap.onMark?.(bigMap.mark);
    },
    meio: (bloco, indice) => {
      const [bx, bz] = bloco.split(',').map(Number);
      const [ox, oz] = cityData.blockOrigin(bx, bz);
      const cs = cityData.blocks.get(bloco)!.props!.casas!;
      return { x: ox + cs[indice * 18] / 10, z: oz + cs[indice * 18 + 1] / 10 };
    },
    chega: (p) => {
      city.prime(p.x, p.z);
      physics.step();
    },
    olha: (rumo) => {
      cam.yaw = rumo + Math.PI;
      cam.pitch = -0.15;
      cam.snap();
    },
  });
  const casas = imoveis;
  casas.naRua = new NaRua(ctx, casas, builder, city);
  // os negócios que dá para comprar
  negocios = new Negocios(ctx, {
    interiores, lista: servicos.lista, celular,
    salvaAgora: () => salva(true),
    marca: (x, z) => {
      bigMap.mark = { x, z };
      bigMap.onMark?.(bigMap.mark);
    },
  });
  const meusNegocios = negocios;
  const ruaDosNegocios = new NaRuaDosNegocios(meusNegocios, builder, city);
  const marcos = new Marcos(ctx, { data: cityData, scene, ficha: servicos.ficha });
  const trofeus = new Trofeus(() => ctx);
  const pesca = new Pesca(() => ctx, { data: cityData, garage, camera }, touch);
  Object.assign(ctx as PropCtx, { pesca, trofeus });
  const lazer = new Lazer(() => ctx, { data: cityData, city, camera }, touch);
  Object.assign(ctx as PropCtx, { lazer });
  lazer.pelada.cuida(aoAr.campos);
  lazer.pelada.move = () => input.direcao();
  salvo.parte('pesca', pesca, { importante: true });
  salvo.parte('trofeus', trofeus, { importante: true });
  salvo.parte('lazer', lazer, { importante: true });
  bigMap.servicos = [...noMapaGrande(servicos.lista, clock), ...marcos.noMapa, ...pesca.noMapa, ...lazer.noMapa];
  const noMapaSemCasas = [...bigMap.servicos];
  casas.mudou = meusNegocios.mudou = () => {
    casas.naRua!.refaz();
    ruaDosNegocios.refaz();
    const extras = bigMap.servicos.filter((q) => !noMapaSemCasas.includes(q) && q.nome !== 'Sua casa' && q.nome !== 'Seu negócio');
    bigMap.servicos = [...noMapaSemCasas, ...extras, ...[...casas.minhas.values()].map((q) => {
      const p = casas.servico(q.c.id).portas[0];
      return { x: p.x, z: p.z, nome: 'Sua casa', cor: '#2b8a3e', aberto: () => true, hora: () => q.c.nome };
    }), ...[...meusNegocios.meus.values()].map((q) => ({ ...meusNegocios.onde(q.r), nome: 'Seu negócio', cor: '#c77a00', aberto: () => !q.fechado, hora: () => q.r.nome }))];
  };
  const mundoDosMoradores = {
    campos: aoAr.campos,
    city, garage, transito: traffic, camera, celular: touch, servicos: servicos.lista,
    marca: (x: number, z: number) => {
      bigMap.mark = { x, z };
      bigMap.onMark?.(bigMap.mark);
    },
  };
  const moradores = new Moradores(ctx, mundoDosMoradores);
  const bichos = new Bichos(ctx, { ...mundoDosMoradores, moradores });
  const pets = new Pets(() => ctx, { bando: bichos.bando, data: cityData, interiores, garage, camera });
  Object.assign(ctx as PropCtx, { pets });
  salvo.parte('bichos-de-casa', pets, { importante: true });

  crime = new Crime(ctx, {
    city, garage, transito: traffic, rotas: entregas.rotas, cinema: mundoDaRua.cinema, camera, celular: touch, moradores, bichos, servicos: servicos.lista, lojas: places.lojas, interiores, cam, input, minimap, bigMap, tela: renderer.domElement,
    marca: (x, z) => {
      bigMap.mark = { x, z };
      bigMap.onMark?.(bigMap.mark);
    },
    ocupado: () => !!onibus.carona || !!escolar.dentro || comer.filmando || visual.filmando || postos.filmando || oficinas.filmando || job.onDuty || mercado.trabalhando || entregas.trabalhando || cozinha.trabalhando || oficios.trabalhando,
    pulou: () => (lastNeedMin = clock.minutes),
  });

  comer.liga({
    camera, cinema: mundoDaRua.cinema,
    ocupado: () => !!onibus.carona || !!escolar.dentro || visual.filmando || postos.filmando || oficinas.filmando || crime!.filmando || job.onDuty || mercado.trabalhando || entregas.trabalhando || cozinha.trabalhando || oficios.trabalhando,
    molhado: (x, z) => !interiores.dentro && (cityData.waterLevelAt(x, z) ?? -Infinity) - cityData.heightAt(x, z) > 0.35,
  });

  visual.liga({ camera, renderer, cinema: mundoDaRua.cinema, ocupado: () => !!onibus.carona || !!escolar.dentro || comer.filmando || postos.filmando || oficinas.filmando || crime!.filmando });

  bigMap.servicos.push({ x: BOCA.x, z: BOCA.z, nome: 'Barraca do Catraca (Vila do Morro)', cor: '#4a4f57', aberto: () => true, hora: () => 'Toda hora' });
  bigMap.onibus = onibus.noMapa();
  bigMap.onMark = (m) => {
    minimap.mark = m;
    beacon.visible = ring.visible = !!m;
    if (!m) return;
    const gy = cityData.heightAt(m.x, m.z);
    beacon.position.set(m.x, gy + 200, m.z);
    ring.position.set(m.x, gy + 0.12, m.z);
  };
  const openMap = (): void => {
    if (!started || anyPanel()) return;
    const drv = garage.driving;
    const pp = player.root.position;
    const pois: MapPoi[] = [
      { x: -11.5, z: 20, nome: 'Sua casa', cor: '#2e7d32' },
      ...places.lojas.map((l) => ({ x: l.o.cx, z: -14, nome: l.info.nome, ...NO_MAPA[l.o.id] })),
    ];
    // veículos parados lado a lado viram uma marca só, com a quantidade
    const filas: Vehicle[][] = [];
    for (const v of garage.list) {
      if (v === drv) continue;
      const fila = filas.find((f) => f.some((q) => Math.hypot(q.position.x - v.position.x, q.position.z - v.position.z) < (q.kind === v.kind && (v.kind === 'car' || v.kind === 'barco') ? (v.kind === 'car' ? 7.5 : 12) : 3)));
      if (fila) fila.push(v);
      else filas.push([v]);
    }
    for (const f of filas) {
      const meio = f[Math.floor(f.length / 2)].position;
      const [nome, sigla] = f.length > 1 ? [`${f.length} veículos`, String(f.length)] : [f[0].modelo.nome, f[0].modelo.sigla];
      pois.push({ x: meio.x, z: meio.z, nome, cor: '#1565c0', sigla });
    }
    // (com o helicóptero parado em cima, vale a marca dele)
    for (const h of heliponto.lugares) if (!pois.some((q) => Math.hypot(q.x - h.x, q.z - h.z) < 25)) pois.push({ ...h, cor: '#a3271b', sigla: 'H' });
    bigMap.open(pp.x, pp.z, drv ? drv.heading : player.facing, pois);
  };
  minimap.onOpen = openMap;

  // ---------- voo (para conhecer o mapa) ----------
  // lá em cima a neblina abre e a cidade carrega mais longe (volta ao normal no chão)
  const FLY_FOG = touch ? 500 : 740;
  const FLY_LOAD = touch ? 560 : 800;
  const baseLoad = city.opts.loadRadius;
  let flyK = 0;
  // de um lugar alto (mirante, topo do morro, voo) a vista abre para a cidade toda
  const VISTA = 2300;
  const PERTO_DA_VISTA = touch ? 190 : 560;
  let vistaK = 0;
  const deepWater = (x: number, z: number) => {
    const w = cityData.waterLevelAt(x, z);
    return w !== null && w - cityData.heightAt(x, z) > 1.0;
  };
  player.canLand = (x, z) => !deepWater(x, z);
  player.onLandRefused = (why) =>
    hud.toast(why === 'agua' ? 'Aqui é água funda: não dá pra pousar. Voe até a terra firme.' : 'Não tem lugar livre aqui pra pousar. Tente um pouco mais pro lado.', 3.5);
  const flyHelp = touch
    ? 'Voando! As setas da direita sobem e descem; o botão com a borda amarela pousa. O minimapa abre o mapa.'
    : 'Voando! Espaço sobe, Shift desce, V pousa. M abre o mapa.';
  const toggleFly = (): void => {
    if (interiores.dentro) {
      hud.toast('Aqui dentro não dá pra voar.', 3);
      return;
    }
    if (garage.driving) {
      hud.toast('Saia do veículo para voar.', 3);
      return;
    }
    if (crime!.nivel) {
      hud.toast('Com a polícia atrás de você não dá pra voar.', 3);
      return;
    }
    if (player.flying) {
      if (player.landing) {
        player.keepFlying();
        hud.toast('Pouso cancelado: continua voando.', 2.5);
      } else {
        player.land();
        hud.toast(touch ? 'Pousando... (a seta para cima continua no ar)' : 'Pousando... (V ou Espaço continua no ar)', 3);
      }
      return;
    }
    if (player.anchor) player.standUp();
    if (player.startFlying()) hud.toast(flyHelp, 6);
  };
  // ---------- modo desenvolvedor ----------
  const colisoes = new Colisoes(physics, scene);
  /** Põe um veículo de teste no lugar livre mais perto (barco, na água); sem modelo, só tira o que havia. */
  const trazVeiculo = (modelo: string | null): string | void => {
    if (garage.driving || onibus.carona || escolar.dentro) return 'Saia do veículo primeiro.';
    if (!modelo) return tiraDeTeste(garage);
    if (interiores.dentro || player.flying) return player.flying ? 'Pouse primeiro.' : 'Vá para a rua primeiro.';
    const m = MODELOS[modelo as keyof typeof MODELOS];
    const [hx, hy, hz] = m.spec.half;
    const eu = player.position;
    for (let r = hx + 1.6; r < (m.kind === 'barco' ? 90 : 45); r += 1.5)
      for (let i = 0; i < 16; i++) {
        const a = player.facing + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8;
        const [x, z] = [eu.x + Math.sin(a) * r, eu.z + Math.cos(a) * r];
        const agua = cityData.waterLevelAt(x, z);
        const funda = deepWater(x, z);
        if (cityData.outside(x, z, 8) || (m.kind === 'barco' ? !funda : funda)) continue;
        const via = cityData.viaAt(x, z, 1);
        // (os maiores que uma moto, na rua, que é onde cabem)
        if (hx > 0.6 && m.kind === 'car' && !via && r < 38) continue;
        const y = m.kind === 'barco' ? agua! : groundHeight(x, z);
        for (const rumo of [player.facing, player.facing + Math.PI / 2, player.facing + Math.PI / 4, player.facing - Math.PI / 4]) {
          const giro = { x: 0, y: Math.sin(rumo / 2), z: 0, w: Math.cos(rumo / 2) };
          if (physics.world.intersectionWithShape({ x, y: y + hy + 0.45, z }, giro, new physics.R.Cuboid(hx + 0.25, hy, hz + 0.25))) continue;
          criaDeTeste(ctx, garage, modelo as keyof typeof MODELOS, new THREE.Vector3(x, y, z), rumo);
          return;
        }
      }
    return m.kind === 'barco' ? 'Chegue perto da água para trazer um barco.' : 'Não achei lugar livre aqui perto. Tente numa rua mais larga.';
  };
  dev = new Dev({
    clock,
    viaja: (min) => {
      if (job.onDuty || mercado.trabalhando || entregas.trabalhando || cozinha.trabalhando || oficios.trabalhando) return 'Termine o turno antes de mudar a data.';
      if (crime!.preso || crime!.filmando || escola.escolhendo) return 'Agora não dá para mudar a data.';
      const dia = clock.day;
      clock.minutes = min;
      household.pula(clock.day - dia);
      casas.pula(clock.day - dia);
      meusNegocios.pula(clock.day - dia);
      // (o corpo não passa fome pelos dias pulados)
      lastNeedMin = min;
    },
    voa: () => toggleFly(),
    voando: () => player.flying,
    colisoes: (sim) => colisoes.liga(sim),
    veiculos: Object.entries(MODELOS).map(([id, m]) => [id, m.nome, { bike: 'Bicicletas', moto: 'Motos', car: 'Carros e caminhões', barco: 'Barcos', heli: 'Helicóptero' }[m.kind]] as [string, string, string]),
    veiculo: (modelo) => trazVeiculo(modelo),
    trapacas: (infinito, imortal) => {
      wallet.poeInfinito(infinito);
      needs.imortal = corpo.imortal = imortal;
      if (imortal) (needs.enche(), crime!.arsenal.vida.enche());
    },
    missoes: [
      ...MISSOES.flatMap((q, i) => (q.pontos ?? ['']).map((p, k): [string, string, string] => [`${q.id}:${k}`, k ? `${i + 1}. ${q.nome} · ${p}` : `${i + 1}. ${q.nome}`, 'Missões do morro'])),
      ...CAPITULOS.map((q, i): [string, string, string] => [`escola:${i}`, `${i + 1}. ${q.nome}`, 'Capítulos da escola']),
    ],
    joga: (qual) => jogaTeste(qual),
    testando: () => !!testando,
    acabaTeste: () => acabaTeste(),
    lugar: () => {
      const p = garage.driving?.position ?? player.position;
      const f = colisoes.frente;
      return `${lugarDe(p.x, p.z)} · x ${p.x.toFixed(1)} y ${p.y.toFixed(1)} z ${p.z.toFixed(1)}${f ? ` · à frente: ${f.o}, a ${f.distancia.toFixed(1)} m` : ''}`;
    },
    aviso: (t) => hud.toast(t, 5),
    mudou: () => undefined,
  });

  // ---------- a história: a cobrança do aluguel e o caderninho ----------
  const palco = new Palco({ player: () => player, camera, input, celular: touch, canvas: renderer.domElement });
  const trabalhando = () => job.onDuty || mercado.trabalhando || entregas.trabalhando || cozinha.trabalhando || oficios.trabalhando;
  /** O caminho pelas ruas até o ponto marcado, quando nenhum trabalho ou missão está usando as setas. */
  const caminho = new Trilha(cityData, entregas.rotas, { minimap, bigMap });
  caminho.malha.name = 'caminho do mapa';
  scene.add(caminho.malha);
  let guiado: MapMark | null = null;
  const guia = (dt: number): void => {
    const livre = !trabalhando() && !(ctx as PropCtx).policial?.ativo && !crime!.bonde.missao && !servicos.bicos.atual && !player.flying && !interiores.dentro && garage.driving?.kind !== 'barco' && garage.driving?.kind !== 'heli';
    const v = garage.driving;
    const p = v ? v.position : player.position;
    const olha = v ? { x: Math.sin(v.heading), z: Math.cos(v.heading) } : null;
    const alvo = livre && bigMap.mark && Math.hypot(bigMap.mark.x - p.x, bigMap.mark.z - p.z) > 25 ? bigMap.mark : null;
    if (alvo !== guiado) {
      guiado = alvo;
      if (alvo) caminho.vai(p, alvo, olha);
      else if (livre) caminho.some();
      // (outro trabalho já pôs o caminho dele nos mapas: não apaga)
      else (caminho.caminho = null), (caminho.malha.visible = false);
    }
    if (alvo) caminho.update(dt, p, olha, true);
  };
  const marcaNoMapa = (p: { x: number; z: number }, texto: string): void => {
    bigMap.mark = { x: p.x, z: p.z };
    bigMap.onMark?.(bigMap.mark);
    hud.toast(texto, 5);
  };
  /** A lotérica mais perto de onde está. */
  const vaiNaLoterica = (): void => {
    const p = garage.driving?.position ?? interiores.porta ?? player.position;
    const l = servicos.lista.filter((q) => q.tipo === 'loterica').map((q) => q.portas[0] ?? q).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    marcaNoMapa(l, 'A lotérica está no mapa. Abre de segunda a sexta das 8h às 18h, e sábado até as 13h.');
  };
  const abertura = new Abertura({
    palco, raiz: scene, audio, clock, porta: house.frontDoor, socorro,
    sala: new THREE.Vector3(HOUSE.x1 - 1.45, HOUSE.floor, 16.6),
    escolheu: (p) => {
      if (p === 'emprego') mostraVagas(anota);
      else if (p === 'estudar') {
        const s = servicos.lista.find((q) => q.id === LICEU)!;
        marcaNoMapa(s.portas[0] ?? s, 'O Liceu está no mapa: siga as setas no chão. A matrícula é com a Dona Lúcia.');
      } else if (p === 'cadim') marcaNoMapa(VIZINHO, 'O Cadim fica na calçada do lado. Ele está marcado no mapa.');
      if (p !== 'emprego' && p !== 'estudar' && p !== 'cadim') hud.toast('Está tudo anotado no caderninho. Ele fica na tela de pausa.', 6);
    },
  });
  salvo.parte('historia', abertura, { importante: true });
  pesca.marca = lazer.pelada.marca = marcaNoMapa;
  const anota: MundoDoCaderno = {
    ctx, lista: servicos.lista, casa: household, job,
    padaria: { x: info.lojas.padaria, z: -7.5 }, taxi: { x: -82.9, z: 60 }, socorro: { x: socorro.pos.x, z: socorro.pos.z },
    eu: () => garage.driving?.position ?? interiores.porta ?? player.position,
    marca: marcaNoMapa,
    contas: () => contasDeAgora(),
    papel: () => papel.abre([...household.contas, ...casas.contas()].filter((c) => c.bill?.pego)),
    loterica: () => vaiNaLoterica(),
    veiculos: () => garage.list.filter((v) => v === bike || meus.todos.has(v) || crime!.roubados.has(v)).map((v) => ({ nome: v.name, detalhe: v.driven ? 'Com você agora' : v.guardado ? `Na garagem · ${lugarDe(v.position.x, v.position.z)}` : crime!.roubados.has(v) ? `Roubado · ${lugarDe(v.position.x, v.position.z)}` : lugarDe(v.position.x, v.position.z), x: v.position.x, z: v.position.z })),
    tarefas: () => tarefas.linhas(marcaNoMapa),
    amigos: () => amizade.linhas(),
    premio: (n) => tarefas.premio(n),
    reve: () => {
      if (player.anchor || garage.driving || interiores.dentro || crime!.nivel || trabalhando() || !inHouse(player.feet())) hud.toast('Para rever, fique em pé dentro de casa.', 4);
      else abertura.abre(true);
    },
  };

  // "Voar até aqui" no mapa: aparece voando lá em cima do ponto
  bigMap.onFlyTo = (x, z) => {
    bigMap.close();
    if (crime!.nivel || crime!.preso) {
      hud.toast(crime!.preso ? 'Preso não voa.' : 'Com a polícia atrás de você não dá pra voar.', 3);
      return;
    }
    if (garage.driving) {
      hud.toast('Saia do veículo para voar até lá.', 3);
      return;
    }
    if (player.anchor) player.standUp();
    player.flyTo(x, z, 60);
    // o chão em volta já pronto quando a tela voltar
    city.prime(x, z, touch ? 260 : 330);
    cam.snap();
    cam.pitch = -0.75;
    hud.toast(touch ? 'Você voou até o ponto marcado. O botão com a borda amarela pousa.' : 'Você voou até o ponto marcado. V pousa.', 4);
  };

  // ---------- jogo salvo ----------
  let started = false;
  /** Os testes automáticos começam direto no jogo. */
  const semAbertura = location.search === '?sem-abertura';
  /** Tela de começo ou de pausa aberta: o tempo, a rua e as contas ficam parados. */
  let parado = true;
  let lastNeedMin = clock.minutes;
  let zoneT = 0;
  // último lugar seguro (no chão seco), para voltar se cair na água funda ou por um buraco
  const safeFoot = house.spawn.clone();
  const safeCar = new Map<Vehicle, { pos: THREE.Vector3; heading: number }>();
  const CALCADA = new THREE.Vector3(-5.2, 1.65, 14);
  /** Onde aparecer quando o lugar salvo não serve: no trabalho, em casa ou na calçada (despejo). */
  const abrigo = () => (job.onDuty ? new THREE.Vector3(info.lojas.padaria + 1.5, 1.2, -11) : casas.acordaEm() ? Interiores.soleira(casas.acordaEm()!.portas[0]).pos.add(new THREE.Vector3(0, FOOT_OFFSET + 0.05, 0)) : household.evicted ? CALCADA : house.spawn).clone();
  const medidor = new Medidor(renderer);
  // mira: com ela ligada, o ponto do meio da tela é o que vale para usar as coisas (sem os nomes)
  let miraLigada = false;
  const ligaMira = (sim: boolean): boolean => {
    miraLigada = sim;
    touchUi?.setMira(sim);
    return sim;
  };
  salvo.parte('mira', { guarda: () => ({ ligada: miraLigada }), volta: (d) => ligaMira(d.ligada === true) });
  const ajusta = new AjustaHud(touch);
  /** Capricho da imagem: 0 Leve (o de sempre), 1 Média, 2 Alta. */
  const poeNivel = (n: number): void => {
    if (NIVEL.agora === n) return;
    NIVEL.agora = n;
    CEU_FINO.value = n ? 1 : 0;
    // (trocar a curva de cor faz a placa de vídeo preparar tudo de novo com o capricho certo)
    renderer.toneMapping = n ? THREE.CustomToneMapping : THREE.ACESFilmicToneMapping;
    const alcance = n === 2 ? (touch ? 50 : 72) : alcanceSombra;
    dayNight.sombra([touch ? 1024 : 2048, touch ? 2048 : 3072, 4096][n], alcance, n ? 1.8 : 1);
    city.sombras.alcanca(alcance * 1.4);
    if (n === 2) imagemAlta ??= new ImagemAlta(renderer, cityData);
    else (imagemAlta?.solta(), (imagemAlta = null));
  };
  let imagemAlta: ImagemAlta | null = null;
  const ajustes = new Ajustes((e) => {
    audio.poeVolume((e.volume / 8) ** 1.6);
    cam.giro = Ajustes.giro(e.camera);
    ligaVibra(e.vibra === 'sim');
    // imagem: nitidez e de quão longe aparecem os objetos pequenos
    const nitidez = { economica: 1, leve: touch ? 1.5 : 2, media: touch ? 1.75 : 2, alta: 2 }[e.qualidade];
    const razao = Math.min(window.devicePixelRatio, nitidez);
    if (renderer.getPixelRatio() !== razao) (renderer.setPixelRatio(razao), renderer.setSize(window.innerWidth, window.innerHeight));
    tetoDosDetalhes = e.qualidade === 'economica' ? 0.7 : 1;
    poeNivel(e.qualidade === 'alta' ? 2 : e.qualidade === 'media' ? 1 : 0);
    if (!touch) detail.aperto = city.aperto = tetoDosDetalhes;
  });
  salvo.parte('tela', { guarda: () => ajusta.guarda(), volta: (d) => ajusta.volta(d) });
  salvo.parte('dev', { guarda: () => dev!.guarda(), volta: (d) => dev!.liga(d.ligado === true, d.infinito === true, d.imortal === true) });
  salvo.parte('ajustes', ajustes);
  salvo.parte('medidor', { guarda: () => ({ ligado: medidor.ligado }), volta: (d) => medidor.liga(d.ligado === true) });
  salvo.parte('roubados', crime.carros, { lugar: true });
  salvo.parte('comprados', meus, { importante: true, lugar: true });
  const tarefas = new Tarefas({ crime: crime!, palco, casa: household, meus, socorro, livre: () => !testando && !anyPanel() && !escolhendo() && !ocupado() && !crime!.placar.aberto });
  salvo.parte('tarefas', tarefas, { importante: true });
  /** O pedaço de rua livre mais perto, para deixar um veículo. */
  const naRua = (p: THREE.Vector3): THREE.Vector3 | null => {
    for (let r = 4; r < 60; r += 2) for (let i = 0; i < 16; i++) {
      const [x, z] = [p.x + Math.sin((i * Math.PI) / 8) * r, p.z + Math.cos((i * Math.PI) / 8) * r];
      const pista = cityData.inPrototype(x, z) ? Math.abs(z) < 2.6 : cityData.onCarriageway(x, z);
      if (pista && traffic.vago(x, z, 5) && garage.list.every((v) => Math.hypot(v.position.x - x, v.position.z - z) > 4)) return new THREE.Vector3(x, cityData.heightAt(x, z) + 0.5, z);
    }
    return null;
  };
  const rumoDaRua = (p: THREE.Vector3): number => {
    const h = cityData.inPrototype(p.x, p.z) ? null : cityData.viaAt(p.x, p.z);
    if (!h) return Math.PI / 2;
    const { x, z, s } = h.via;
    const i = Math.max(0, Math.min(x.length - 2, s.findIndex((q) => q > h.s) - 1));
    return Math.atan2(x[i + 1] - x[i], z[i + 1] - z[i]);
  };
  const minhas = () => garage.list.filter((v) => v === bike || meus.todos.has(v));
  casas.garagens = new Garagens(ctx, casas, {
    garage, naRua, rumo: rumoDaRua,
    meus: () => minhas(),
    prepara: (p) => {
      city.prime(p.x, p.z);
      physics.step();
    },
  });
  const mesaDeFora = servicos.lista.filter((s) => (s.tipo === 'pizzaria' || s.tipo === 'restaurante') && s.portas.length && s.id !== 0 && !s.nome.includes('Ilha')).sort((a, b) => Math.hypot(a.portas[0].x, a.portas[0].z) - Math.hypot(b.portas[0].x, b.portas[0].z))[0];
  const CAMPINHO = [16, 2, Math.PI / 2];
  const amizade = new Amizade({
    ctx, celular, palco,
    chao: (l, id, prepara) => {
      const mundo = escola.historia.mundo!;
      const em = (x: number, z: number, y: number | null, ry: number) => {
        if (prepara) (city.prime(x, z), physics.step());
        return { meio: new THREE.Vector3(x, y ?? cityData.pisoEm(x, z), z), ry, raiz: scene, longe: 4.4 };
      };
      if (l === 'jantar') {
        const p = mesaDeFora.portas[0];
        const [c, s] = [Math.cos(p.ang), Math.sin(p.ang)];
        return em(p.x + c * 1.15 - s * 2.6, p.z + s * 1.15 + c * 2.6, p.y - 0.1, Math.atan2(c, s));
      }
      if (l === 'lagoa') {
        const p = [...cityData.lagoa!.pieres].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
        return em(p.x + p.dx * p.comp * 0.5, p.z + p.dz * p.comp * 0.5, p.y, Math.atan2(-p.dx, -p.dz));
      }
      if (l === 'moto') return em(VIZINHO.x, VIZINHO.z - 5, null, Math.PI / 2);
      if (l === 'campinho') return em(-69.5 + CAMPINHO[0], 54.5 + CAMPINHO[1], null, CAMPINHO[2]);
      if (l === 'terminal') {
        const s = servicos.lista.find((q) => q.tipo === 'terminal')!;
        return em(s.x + 1, s.z + 1, null, 0);
      }
      if (l === 'cachoeira') {
        const c = cityData.cachoeiras[0];
        const p = c.chegada;
        const ry = Math.atan2(p.x - c.x, p.z - c.z);
        // (do lado de cá da placa de aviso)
        return em(p.x - Math.cos(ry) * 2.2 + Math.sin(ry), p.z + Math.sin(ry) * 2.2 + Math.cos(ry), null, ry);
      }
      if (l === 'oficina') {
        // (de lado para a porta, na calçada da oficina mais perto dos silos)
        const q = servicos.lista.filter((s) => s.tipo === 'oficina' && s.portas.length).sort((a, b) => Math.hypot(a.x - LARGADA, a.z - RUA) - Math.hypot(b.x - LARGADA, b.z - RUA))[0].portas[0];
        const [c, s] = [Math.cos(q.ang), Math.sin(q.ang)];
        return em(q.x + c * 1.7 - s * 5, q.z + s * 1.7 + c * 5, null, Math.atan2(c, s));
      }
      if (l === 'silos') return em(LARGADA - 4, RUA - 6.6, null, 0);
      if (l === 'chegada') {
        const s = servicos.lista.find((q) => q.id === 12)!;
        return em(s.x + 3, s.z - 8.5, null, 0);
      }
      const c = mundo.vai(l, id, prepara);
      // (na praça, longe das pernas da placa)
      if (l === 'praca') (c.meio.z += 6), (c.meio.y = cityData.heightAt(c.meio.x, c.meio.z) + 0.02);
      return c;
    },
    marca: marcaNoMapa,
    livre: () => !testando && !anyPanel() && !escolhendo() && !ocupado() && !crime!.bonde.missao && !crime!.preso && !trabalhando() && !(ctx as PropCtx).policial?.ativo,
    moto: () => minhas().find((v) => v.kind === 'moto') ?? null,
    traz: () => minhas().filter((v) => !v.driven).map((v) => ({ nome: v.name, detalhe: lugarDe(v.position.x, v.position.z), cor: '#d8a21b', botao: 'Traz esse', faz: () => {
      const alvo = naRua(player.position);
      if (!alvo) return hud.toast('Cadim: "Aí não chega veículo, não. Vai pra perto de uma rua!"', 5);
      hud.toast(`Cadim: "Tô indo buscar. Me espera aí!"`, 4);
      setTimeout(() => {
        if (v.driven) return;
        const p = naRua(player.position) ?? alvo;
        casas.garagens!.esquece(v);
        v.place(p, rumoDaRua(p));
        audio.oneShot('horn', p);
        hud.toast(`Cadim deixou o veículo na rua, do seu lado: ${v.name}.`, 5);
      }, 6000);
    } })),
    volta: (p) => escola.historia.mundo!.volta(p),
    roubouBodega: () => crime!.loja.roubadas.has('bodega'),
  });
  (ctx as PropCtx).amizade = amizade;
  const paqueras = new Paqueras(() => ctx, amizade, escola.historia, lazer.barracas.lista[0]);
  (ctx as PropCtx).paqueras = paqueras;
  salvo.parte('paqueras', paqueras, { importante: true });
  const mundoDaNoite: Mundo = {
    ctx, city, garage, transito: traffic, rotas: entregas.rotas, crime: crime!, camera, renderer, cam, celular: touch, mapas: { minimap, bigMap }, marca: marcaNoMapa,
    move: () => input.direcao(), apertou: (k) => input.apertou(k), sujo: () => house.roupas.suja, meu: (v) => minhas().includes(v) || crime!.roubados.has(v),
    livre: () => !testando && !anyPanel() && !escolhendo() && !ocupado() && !crime!.bonde.missao && !crime!.preso && !trabalhando() && !(ctx as PropCtx).policial?.ativo,
  };
  const noite = new Noite(mundoDaNoite);
  (ctx as PropCtx).noite = noite;
  salvo.parte('noite', noite, { importante: true });
  paqueras.noRacha(noite.racha);
  bigMap.servicos.push(...noite.noMapa);
  noMapaSemCasas.push(...noite.noMapa);
  const policial = new Policial(mundoDaNoite);
  (ctx as PropCtx).policial = policial;
  salvo.parte('policia', policial, { importante: true });
  paqueras.noCurso(policial);
  bigMap.servicos.push(policial.noMapa);
  noMapaSemCasas.push(policial.noMapa);
  const corpo = new Corpo({ player: () => player, needs, clock });
  const treino = new Treino(() => ctx, corpo, touch);
  Object.assign(ctx as PropCtx, { corpo, treino });
  salvo.parte('corpo', corpo, { importante: true });
  salvo.parte('academia', treino, { importante: true });
  const radio = new Radio({ audio, clock, player: () => player, lugar: (x, z) => {
    const n = cityData.regionAt(x, z)?.nome ?? 'Bairro Real';
    return `${/^(Vila|Praia|Lagoa|Serra|Cohab|Orla|Ilha|Área|Zona|Beira)/.test(n) ? 'na' : /^(Centro|Distrito|Conjunto|Alto|Morro|Bairro|Parque|Jardim|Residencial)/.test(n) ? 'no' : 'em'} ${n}`;
  } });
  const baloes = new Baloes(camera);
  Object.assign(ctx as PropCtx, { radio, baloes });
  const radioDoCarro = new RadioDoCarro({ audio, hud, radio });
  salvo.parte('noticias', radio);
  salvo.parte('radiodocarro', radioDoCarro);
  const promocao = new Promocao(clock, servicos.lista);
  panel.promocao = (id) => promocao.em(id);
  radio.promo = () => promocao.anuncio();
  const aRua = {
    ctx, city, transito: traffic, camera, marca: marcaNoMapa,
    livre: () => !testando && !anyPanel() && !escolhendo() && !ocupado() && !crime!.bonde.missao && !crime!.preso && !trabalhando() && !(ctx as PropCtx).policial?.ativo,
  };
  const ambulantes = new Ambulantes(aRua);
  const carroDeSom = new CarroDeSom(aRua, promocao);
  const acontecimentos = new Acontecimentos(aRua);
  salvo.parte('surpresas', acontecimentos);
  household.semMulta = () => amizade.amigo('socorro');
  celular.contatos = () => [...familia(clock), ...amizade.contatos()];
  celular.respostas = (m) => amizade.respostas(m);
  salvo.parte('amizade', amizade, { importante: true });
  crime!.loja.demite = () => void (job.hired = cozinha.carreiras.padaria.contratado = false);
  salvo.parte('veiculos', garage, { lugar: true });
  salvo.parte('imoveis', casas, { importante: true });
  salvo.parte('negocios', meusNegocios, { importante: true });
  salvo.parte('hotel', hotel, { importante: true });
  salvo.parte('combustivel', garage.tanques);
  salvo.parte('desgaste', garage.desgaste);
  salvo.parte('pintura', garage.cores);
  salvo.parte(
    'jogador',
    {
      guarda: () => {
        const drv = garage.driving;
        const p = onibus.calcada() ?? escolar.calcada() ?? servicos.calcada() ?? (drv && !drv.avulso ? drv.position : drv && (drv.kind === 'car' || drv.kind === 'moto' || drv.kind === 'bike') ? drv.position.clone().setY(drv.position.y + FOOT_OFFSET) : drv ? safeFoot : player.flying || (player.grounded && !player.anchor) ? player.position : safeFoot);
        return { x: p.x, y: p.y, z: p.z, olha: drv ? drv.heading : player.facing, camera: [cam.yaw, cam.pitch], voando: player.flying, veiculo: drv && !drv.avulso ? drv.id : null };
      },
      volta: (d) => {
        interiores.larga();
        postos.larga();
        oficinas.larga();
        if (player.flying) player.endFlight();
        player.standUp();
        const salvoEm = new THREE.Vector3(num(d.x, NaN), num(d.y, NaN), num(d.z, NaN));
        // (voo só no modo desenvolvedor: sem ele, quem salvou no ar volta para casa)
        const noAr = d.voando === true && dev!.ligado;
        // (num veículo que saiu do jogo, ou no táxi sem o turno: volta a pé, para casa)
        const dele = typeof d.veiculo === 'string' ? garage.list.find((q) => q.id === d.veiculo && q.id !== 'santino') : null;
        const valido = dele !== undefined && (d.voando !== true || noAr) && Number.isFinite(salvoEm.x + salvoEm.y + salvoEm.z) && !cityData.outside(salvoEm.x, salvoEm.z, 2);
        const v = valido ? dele : undefined;
        // o chão e as paredes em volta precisam existir para conferir se o lugar está livre
        const chega = (p: THREE.Vector3) => {
          city.prime(p.x, p.z);
          physics.step();
        };
        let onde = valido ? salvoEm : abrigo();
        chega(onde);
        const cabe = (q: THREE.Vector3) => {
          const pe = q.clone().setY(q.y - FOOT_OFFSET);
          return pe.y > groundHeight(pe.x, pe.z) - 0.4 && !deepWater(pe.x, pe.z) && player.fits(pe);
        };
        if (valido && !v && !noAr && !cabe(onde)) {
          // encostado num móvel que mudou de medida: basta dar um passo para o lado
          const perto = [0.12, 0.25, 0.4, 0.55].flatMap((r) => Array.from({ length: 12 }, (_, i) => salvoEm.clone().add(new THREE.Vector3(Math.sin((i * Math.PI) / 6) * r, 0, Math.cos((i * Math.PI) / 6) * r))));
          onde = perto.find(cabe) ?? abrigo();
          chega(onde);
        }
        player.facing = num(d.olha, Math.PI);
        if (valido && noAr) player.startFlying();
        player.teleport(onde);
        if (v) v.enter();
        const [giro, altura] = lista(d.camera);
        cam.yaw = num(giro, 0);
        cam.pitch = num(altura, -0.3, -1.45, 0.6);
        safeFoot.copy(v || player.flying ? abrigo() : onde);
      },
    },
    { lugar: true },
  );
  salvo.parte('crime', crime, { importante: true });
  salvo.marcaInicio();

  /** Depois de mudar tudo de lugar: assenta no chão, com a pose certa. */
  const assenta = (): void => {
    lastNeedMin = clock.minutes;
    safeCar.clear();
    for (let i = 0; i < 30; i++) {
      player.update(Physics.STEP, input, cam.yaw);
      physics.step();
    }
    garage.syncVisual(0);
    player.syncVisual(1);
    cam.snap();
    zoneT = 0;
  };
  /** O ponto em que o jogo está, para a tela de pausa (null: ainda não começou nenhum). */
  const resumo = (): Resumo | null =>
    started || salvo.carregado
      ? {
          quando: `${clock.dateText()} · ${clock.timeText()}`,
          dinheiro: `${brl(wallet.cents)} no bolso`,
          lugar: lugarDe(player.root.position.x, player.root.position.z),
          necessidades: asNecessidades(),
          contas: contasDeAgora(),
        }
      : null;
  const asNecessidades = (): Necessidade[] => NECESSIDADES.map(([id, icone]) => ({ id, icone, label: NEED_LABELS[id], value: needs.get(id), inverse: id === 'calor' }));
  /** Tudo que se deve e o próximo turno, para a tela de pausa. */
  const contasDeAgora = (): Aviso[] => {
    const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
    const aluguel = household.rentText(clock);
    const fiado = wallet.totalDebt();
    return [
      ...(household.pausado ? [] : [{ texto: maiuscula(aluguel.text), grave: aluguel.late }]),
      ...(household.pausado ? [] : household.contas).flatMap((c) => household.billText(clock, c) ?? []).map((q) => ({ texto: maiuscula(q.text), grave: q.late })),
      ...casas.deve(clock),
      ...(fiado > 0 ? [{ texto: `Fiado: ${brl(fiado)}`, grave: false }] : []),
      ...(job.hired ? [{ texto: `Padaria: ${job.nextShiftText(clock).toLowerCase()}`, grave: false }] : []),
      ...crime!.contas(),
    ];
  };
  const abreCaderno = (depois: (() => void) | null = null): void => caderno.abre(() => paginas(anota), depois);
  const opcoes = () => ({ medidor: medidor.ligado, mira: miraLigada });

  // ---------- jogar uma missão só para testar ----------
  /** O jogo de verdade, guardado enquanto o teste corre (nada do teste vai para o jogo salvo). */
  let testando: { foto: JogoSalvo; qual: string; fim: [boolean, string] | null } | null = null;
  const jogaTeste = (qual: string): string | void => {
    if (trabalhando() || policial.ativo) return 'Termine o turno antes de testar uma missão.';
    if (crime!.preso || crime!.filmando || escola.escolhendo || interiores.dentro || player.flying || ocupado()) return 'Agora não dá. Fique em pé na rua e tente de novo.';
    const foto = testando?.foto ?? salvo.foto();
    if (testando) continuaDe(foto);
    testando = { foto, qual, fim: null };
    if (player.anchor) player.standUp();
    const [id, n] = [qual.split(':')[0], Number(qual.split(':')[1])];
    const as = (h: number) => clock.advance((((h * 60 - clock.minuteOfDay) % 1440) + 1440) % 1440);
    const vai = (x: number, z: number) => {
      player.teleport(new THREE.Vector3(x, cityData.pisoEm(x, z) + 1, z));
      assenta();
    };
    if (id === 'escola') {
      as(11.95);
      while (clock.weekday < 1 || clock.weekday > 5) clock.advance(1440);
      escola.matriculado = escola.aula = true;
      escola.historia.testa(n);
      const p = servicos.lista.find((s) => s.id === LICEU)!.portas[0];
      vai(p.x + Math.cos(p.ang) * 2, p.z + Math.sin(p.ang) * 2);
      hud.toast(`Teste: capítulo ${n + 1}, ${CAPITULOS[n].nome}. Entre no Liceu e siga a seta na hora livre.`, 8);
    } else {
      const ficha = MISSOES.find((q) => q.id === id)!;
      as(ficha.hora === 'dia' ? 9 : 20);
      vai(PONTO.x + 1.6, PONTO.z + 0.6);
      crime!.bonde.testa(ficha.id, n, (ok, motivo) => testando && (testando.fim = [ok, motivo]));
    }
    lastNeedMin = clock.minutes;
    crime!.acalma();
  };
  const acabaTeste = (): void => {
    if (!testando) return;
    const { foto } = testando;
    testando = null;
    continuaDe(foto);
    hud.toast('Fim do teste: o seu jogo voltou como estava.', 5);
  };
  /** O teste acabou: joga de novo ou volta para o jogo de verdade. */
  const olhaTeste = (): void => {
    if (!testando) return;
    const { qual } = testando;
    if (qual.startsWith('escola:') && !testando.fim && escola.historia.cap > Number(qual.slice(7)) && !escola.escolhendo) testando.fim = [true, ''];
    if (!testando.fim || crime!.filmando || crime!.lendo || escolha.isOpen || ocupado() || interiores.dentro && !crime!.preso) return;
    const [ok, motivo] = testando.fim;
    testando.fim = null;
    if (document.pointerLockElement) document.exitPointerLock();
    escolha.open(ok ? 'TESTE: MISSÃO CUMPRIDA' : 'TESTE: A MISSÃO FALHOU', ok ? 'Deu tudo certo. E agora?' : motivo, [
      { nome: 'Jogar de novo', detalhe: 'Do mesmo ponto', botao: 'De novo', faz: () => {
        const { foto } = testando!;
        continuaDe(foto);
        const erro = jogaTeste(qual);
        if (erro) hud.toast(erro, 5);
      } },
      { nome: 'Acabar o teste', detalhe: 'O seu jogo volta como estava', botao: 'Acabar', faz: acabaTeste },
    ], acabaTeste);
  };

  let salvaT = 0;
  let ultimaNuvem = -Infinity;
  let ultimoImportante = '';
  /** Guarda no aparelho; na internet só quando mudou algo importante, de minuto em minuto ou `agora`. */
  const salva = (agora: boolean): void => {
    if (!started || testando) return;
    const j = salvo.foto();
    const importante = salvo.importante(j);
    const t = performance.now();
    const internet = agora || importante !== ultimoImportante || t - ultimaNuvem > 60_000;
    if (internet) {
      ultimaNuvem = t;
      ultimoImportante = importante;
    }
    cofre.guarda(j, internet);
  };
  cofre.naTroca(() => (testando ? testando.foto : started ? salvo.foto() : null));
  /** O que dizer quando o jogador voltar da tela de começo. */
  let aviso = '';
  /** Continua de um jogo salvo. */
  const continuaDe = (j: JogoSalvo): void => {
    panel.close();
    bag.close();
    bigMap.close();
    caderno.close();
    aparelho.close();
    salvo.aplica(j);
    ultimoImportante = salvo.importante(j);
    assenta();
    if (salvo.mudouDeLugar) aviso = 'O bairro mudou desde a última vez: você e os veículos voltaram para perto de casa. O resto continua igual.';
  };

  const menu = new Menu(touch, {
    ajustes,
    segue: () => {
      started = true;
      parado = false;
      menu.fecha();
      if (aviso) hud.toast(aviso, 7);
      aviso = '';
      audio.unlock();
      audio.silencio(false);
      if (!touch) input.lockPointer(renderer.domElement);
    },
    comecaDeNovo: () => {
      testando = null;
      const antes = opcoes();
      const eraDev = dev!.ligado;
      const tela = ajusta.guarda();
      const meus = ajustes.guarda();
      const [infinito, imortal] = [dev!.infinito, dev!.imortal];
      cofre.onChegou = (j) => salvo.depoisDe(j.n); // (o jogo antigo não volta mais)
      bigMap.clearMark();
      salvo.recomeca();
      medidor.liga(antes.medidor);
      ligaMira(antes.mira);
      ajusta.volta(tela);
      ajustes.volta(meus);
      dev!.liga(eraDev, infinito, imortal);
      assenta();
      started = true;
      salva(true);
      menu.abre(null, antes);
    },
    medidor: () => {
      medidor.liga(!medidor.ligado);
      return medidor.ligado;
    },
    mira: () => ligaMira(!miraLigada),
    caderno: () => {
      menu.confirma();
      abreCaderno();
    },
    ajeita: () => {
      ajusta.abre(!!garage.driving, () => {
        pausouEm = performance.now();
        salva(true);
      });
    },
    dev: () => {
      if (!started && !salvo.carregado) started = true;
      menu.confirma();
      dev!.abre();
    },
  });
  let pausouEm = 0;
  const pausa = (): void => {
    if (parado) return;
    parado = true;
    pausouEm = performance.now();
    salva(true);
    audio.silencio(true);
    menu.abre(resumo(), opcoes());
    if (document.pointerLockElement) document.exitPointerLock();
  };
  // saiu do jogo (outro aplicativo, outra aba, fechou): guarda na hora
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (parado) salva(true);
    else pausa();
  });
  window.addEventListener('pagehide', () => salva(true));
  // o celular tomou a placa de vídeo (outro aplicativo): pausa e, quando ela volta, o desenho é refeito
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    pausa();
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    renderer.shadowMap.needsUpdate = true;
    hud.toast('A imagem voltou. O jogo ficou pausado enquanto isso.', 4);
  });
  /** Numa tela em que se escolhe com o mouse solto (tinta, caixa do supermercado). */
  const escolhendo = () => oficinas.escolhendo || mercado.escolhendo || entregas.escolhendo || cozinha.escolhendo || oficios.escolhendo || escola.escolhendo || crime!.escolhendo || palco.aberto || treino.ativo || pesca.ativo || lazer.ativo;
  let wasLocked = false;
  document.addEventListener('pointerlockchange', () => {
    if (input.pointerLocked) {
      wasLocked = true;
      // (o clique que prendeu o mouse também abriu um painel: solta, para dar para usar o painel)
      if (anyPanel() || escolhendo()) document.exitPointerLock();
    } else if (wasLocked && !anyPanel() && !escolhendo()) pausa();
  });
  renderer.domElement.addEventListener('click', () => {
    if (!parado && !touch && !input.pointerLocked && !anyPanel() && !escolhendo()) input.lockPointer(renderer.domElement);
  });

  // a internet demorou e o jogo abriu sem ela: se lá tem um jogo mais novo, continua dele
  cofre.onChegou = (j) => {
    if (j.n <= salvo.carregado) return;
    // já está jogando: quem joga decide (trocar no meio da partida perderia o que fez)
    if (started) {
      if (parado || anyPanel() || escolhendo() || crime!.filmando) {
        setTimeout(() => cofre.onChegou?.(j), 1500);
        return;
      }
      const fica = () => salvo.depoisDe(j.n);
      escolha.open('Jogo salvo na internet', 'Achei um jogo mais novo, guardado na internet. O que você quer fazer?', [
        { nome: 'Usar o da internet', detalhe: 'Larga a partida de agora e continua daquele ponto.', botao: 'Usar', faz: () => continuaDe(j) },
        { nome: 'Ficar neste', detalhe: 'Continua a partida de agora e guarda por cima.', botao: 'Ficar', faz: fica },
      ], fica);
      return;
    }
    continuaDe(j);
    if (parado) menu.abre(resumo(), opcoes());
    hud.toast('Achei o seu jogo salvo e continuei dele.', 5);
  };

  // monta o chão e as ruas em volta (o resto entra aos poucos enquanto o jogador anda)
  loading.textContent = 'Procurando o seu jogo salvo...';
  const achado = await procura;
  loading.textContent = 'Montando as ruas...';
  await nextFrame();
  if (achado) continuaDe(achado);
  else {
    city.prime(player.position.x, player.position.z);
    assenta();
  }
  // a placa de vídeo prepara todos os desenhos agora, e não na primeira vez que cada um aparece
  // (se demorar demais, o jogo abre assim mesmo)
  loading.textContent = 'Preparando os desenhos...';
  await nextFrame();
  await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 6000))]);
  renderer.initTexture(city.signMat.map!);
  menu.abre(resumo(), opcoes());

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  loading.remove();

  const controle = new Controle(input, () => ({
    painel: parado || (anyPanel() && !crime!.lendo),
    mapa: bigMap.isOpen,
    cena: input.mudo || !!crime!.lendo,
    dirigindo: !!garage.driving,
    armado: !!crime!.arsenal.sacada,
  }), () => hud.toast('Controle ligado! Os botões estão na pausa, em "Como jogar".', 5));

  // ---------- loop ----------
  let last = performance.now();
  let acc = 0;
  let fpsFrames = 0;
  let fpsTime = 0;
  let fps = 0;
  let wasPanel = false;
  const INDOORS = new Set(['Sua casa (alugada)', ...places.lojas.map((l) => l.info.nome)]);
  let safeT = 0;
  let zoneName = '';
  let mirando = false;
  let naSombra = false;
  let rodando = 0;

  // um erro num quadro não para o jogo: fica anotado (uma vez cada) e o próximo quadro segue
  const errosVistos = new Set<string>();
  function falhou(onde: string, erro: unknown): void {
    const chave = `${onde}: ${erro instanceof Error ? erro.message : String(erro)}`;
    if (errosVistos.has(chave) || errosVistos.size > 50) return;
    errosVistos.add(chave);
    console.error(`Erro em ${onde}`, erro);
    setTimeout(() => {
      throw erro;
    });
  }
  /** Roda uma parte do jogo; se ela falhar, as outras continuam. */
  function tenta(onde: string, fn: () => void): void {
    try {
      fn();
    } catch (erro) {
      falhou(onde, erro);
    }
  }
  function desenhaRua(): void {
    if (imagemAlta) imagemAlta.desenha(scene, camera, false);
    else renderer.render(scene, camera);
  }
  function frame(now: number): void {
    requestAnimationFrame(frame);
    try {
      passo(now);
    } catch (erro) {
      falhou('quadro', erro);
      input.endFrame();
      tenta('desenho', () => renderer.render(scene, camera));
    }
  }

  function passo(now: number): void {
    const passou = (now - last) / 1000;
    last = now;
    // (o relógio nunca anda para trás: um passo negativo jogaria a câmera para o infinito)
    const real = Math.min(0.1, Math.max(0, passou));
    tenta('controle', () => controle.update(real));
    // tela de começo ou de pausa: o jogo fica parado (só o desenho continua)
    if (!parado) {
      if ((input.justPressed('Escape') || input.justPressed('Menu')) && !anyPanel()) pausa();
    } else if (ajusta.aberto) {
      if (input.justPressed('Escape')) ajusta.fecha();
    } else if (now - pausouEm > 400 && (input.justPressed('Escape') || (input.justPressed('Enter') && document.activeElement === document.body))) menu.confirma();
    const dt = parado ? 0 : real;
    // (numa cena de cinema os botões e o andar não valem)
    input.mudo = comer.filmando || visual.filmando || postos.filmando || oficinas.filmando || crime!.filmando || mercado.escolhendo || entregas.escolhendo || cozinha.escolhendo || oficios.escolhendo || escola.escolhendo || crime!.escolhendo || palco.aberto || treino.ativo || pesca.ativo || lazer.ativo;

    // ações (E / R ou botões de toque)
    // (com o painel de compra aberto o jogo não anda)
    if (parado) {
      // nada: o menu está aberto
    } else if (crime!.filmando) {
      if (['Space', 'Enter', 'Escape', 'KeyE'].some((k) => input.apertou(k))) crime!.pulaCena();
    } else if (!anyPanel()) {
      const { arsenal } = crime!;
      // (com a arma na mão o mouse atira; o R troca o pente quando não tem outra coisa para fazer)
      const clique = mirando && !arsenal.sacada;
      const segunda = (ix.current?.actions().length ?? 0) > 1;
      if (input.justPressed('KeyE') || (clique && input.justPressed('Mouse0'))) ix.trigger(0);
      else if ((segunda && input.justPressed('KeyR')) || (clique && input.justPressed('Mouse2'))) ix.trigger(1);
      arsenal.miraDeUsar = mirando;
      arsenal.comanda(!input.mudo, !segunda);
      if (input.justPressed('KeyQ')) {
        ligaMira(!miraLigada);
        hud.toast(!miraLigada ? 'Mira desligada.' : touch ? 'Mira ligada: ponha o ponto no que quer usar e toque.' : 'Mira ligada: ponha o ponto no que quer usar e clique (ou E).', 3.5);
      }
      if (input.justPressed('KeyI')) openBag();
      if (input.justPressed('KeyL')) pegaCelular();
      if (input.justPressed('KeyB')) radioDoCarro.troca();
      if (dev!.ligado && input.justPressed('KeyV')) toggleFly();
      if (dev!.ligado && input.justPressed('F2')) dev!.abre();
      if (input.justPressed('KeyM')) openMap();
      if (input.justPressed('KeyN') && !escolhendo()) abreCaderno();
      if (wasPanel && !touch && !anyPanel()) input.lockPointer(renderer.domElement);
    } else if (crime!.lendo) {
      if (['Escape', 'Enter', 'Space', 'KeyE'].some((k) => input.justPressed(k))) crime!.placar.tecla();
    } else if (input.justPressed('Escape') || (bag.isOpen && input.justPressed('KeyI')) || (caderno.isOpen && input.justPressed('KeyN')) || (aparelho.isOpen && input.justPressed('KeyL')) || (bigMap.isOpen && input.justPressed('KeyM'))) {
      panel.close();
      bag.close();
      aparelho.close();
      bigMap.close();
      caderno.close();
      papel.close();
      escolha.larga();
      dev!.fecha();
    }
    if (anyPanel() && !wasPanel && document.pointerLockElement) document.exitPointerLock();
    wasPanel = anyPanel();

    // relógio (no modo desenvolvedor dá para acelerar; segurar T também acelera)
    clock.speed = !dev!.ligado ? 1 : input.isDown('KeyT') ? 40 : dev!.velocidade;
    clock.update(dt);

    acc += dt;
    while (acc >= Physics.STEP) {
      if (!anyPanel()) {
        player.update(Physics.STEP, input, cam.yaw);
        garage.step(Physics.STEP, input, needs.speedFactor() * (corpo?.rapidez ?? 1));
      }
      physics.step();
      acc -= Physics.STEP;
    }
    physics.entre = anyPanel() || parado ? 1 : acc / Physics.STEP;
    rescue(dt);

    garage.syncVisual(dt);
    tenta('trânsito', () => traffic.update(anyPanel() || interiores.dentro ? 0 : dt));
    player.syncVisual(Math.min(1, dt * 20));
    tenta('celular', () => {
      celular.update(anyPanel() ? 0 : dt);
      recados.update();
      carregador.update();
      aparelho.update(parado ? 0 : real);
      if (abreCelular && !anyPanel() && !escolhendo() && !ocupado()) (abreCelular = false), pegaCelular();
      naMao.update(real, aparelho.isOpen && !garage.driving && !player.anchor && !player.flying && !player.montaria, aparelho.falando);
      mostraCelular();
    });
    // dirigindo: câmera atrás do veículo, mais longe no carro
    const drv = garage.driving;
    const alt = drv ? drv.altura : player.flying ? player.altitude() : 0;
    const { porta } = interiores;
    const bus = onibus.carona?.carro ?? (escolar.dentro ? escolar.carro : null);
    cam.follow = drv?.puxaCamera ? drv.heading + Math.PI : bus && !player.emCena ? bus.rumo + Math.PI : null;
    // (durante a cena de entrar ela fica perto, para dar para ver)
    cam.minDistance = bus && !player.emCena ? 9.5 : drv && !player.emCena ? (drv.kind === 'car' ? (drv.modelo.camera ?? 6.8) : drv.modelo.camera ?? (drv.kind === 'moto' ? 5.0 : 4.6)) : player.flying ? 6 : player.montaria ? 5 : 0;
    // voando: dá para afastar bem e olhar quase reto para baixo
    const noAr = player.flying || drv?.kind === 'heli';
    cam.maxDistance = noAr ? 30 : Math.max(9, cam.minDistance + (bus ? 6 : 3));
    cam.minPitch = noAr ? -1.45 : -1.2;
    cam.nasAlturas = alt > 25;
    if (touchUi) touchUi.tamanho = ajusta.andar;
    touchUi?.setMode(!!drv, player.flying ? (player.landing ? 'pousando' : 'voando') : drv?.kind === 'heli' ? 'helicoptero' : 'nao', !!drv?.empina);
    // a mira só vale andando a pé (sentado, dirigindo, voando ou com um painel aberto o ponto some)
    mirando = miraLigada && !drv && !player.flying && !player.anchor && !anyPanel() && !parado;
    const daArma = crime!.arsenal.distancia;
    player.olhar = mirando || daArma !== null ? cam.pitch : null;
    cam.perto = daArma ?? (mirando ? 3.1 : Infinity);
    ix.update(dt, player.feet(), player.facing, mirando ? { de: camera.position, dir: camera.getWorldDirection(new THREE.Vector3()) } : null);
    const alvo = player.cameraTarget();
    cam.update(real, input, drv ? drv.miraDaCamera(alvo.clone(), real) : alvo);
    if ([comer, visual, postos, oficinas, crime!].some((q) => q.camera(dt) && !q.filmando)) cam.snap();
    if (mercado.camera(camera) && !mercado.escolhendo) cam.snap();
    if (escola.camera(camera, dt)) cam.snap();
    if (palco.camera(dt)) cam.snap();
    if (treino.camera(camera, dt)) cam.snap();
    if (pesca.camera(camera, dt) || lazer.pelada.camera(camera, dt) || noite.camera(camera) || policial.camera(camera)) cam.snap();
    else if (!crime!.filmando) noite.balada.balanca(camera, real);
    if (crime!.arsenal.tremor > 0 && !crime!.filmando) {
      const f = crime!.arsenal.tremor ** 2 * 0.16;
      camera.position.x += (Math.random() - 0.5) * f;
      camera.position.y += (Math.random() - 0.5) * f;
      camera.rotation.z += (Math.random() - 0.5) * f * 0.35;
      camera.updateMatrixWorld();
    }
    city.mostra(alvo, !drv ? 1.3 : drv.kind === 'car' ? 2.4 : drv.kind === 'heli' ? 3 : 1.6);
    nivelaFeitos(camera.position, touch);
    // câmera colada no personagem (parede atrás): esconde o boneco para não tapar a visão
    player.root.visible = treino.ativo || pesca.ativo || lazer.ativo || comer.filmando || visual.filmando || camera.position.distanceTo(player.cameraTarget()) > 0.9 && !crime!.arsenal.luneta;
    audio.update(camera.position.clone().lerp(player.cameraTarget(), 0.6));

    const actions = ix.current ? ix.current.actions().slice(0, 2) : [];
    const labels = actions.map((a) => a.label);
    hud.setPonto(!mirando || crime!.arsenal.sacada ? 'nao' : labels.length ? 'alvo' : 'livre', labels[0]);
    // (com a mira os nomes não aparecem; dirigindo, o que fazer aparece só no começo e parado)
    rodando = drv && Math.abs(drv.speed) > 1 ? rodando + real : 0;
    hud.setPrompt(ix.current && !miraLigada && rodando < 3 ? ix.current.name : null, labels);
    touchUi?.setActions(labels, miraLigada || !!drv);
    if (touchUi) touchUi.toqueUsa = mirando && !crime!.arsenal.sacada && labels.length > 0;

    const p = player.root.position;
    flyK += (THREE.MathUtils.clamp(alt / 120, 0, 1) - flyK) * Math.min(1, dt * 2);
    if (flyK < 0.002) flyK = 0;
    // (o helicóptero também pesa no desenho: no celular a neblina fica um pouco mais perto)
    const alto = interiores.dentro ? 0 : THREE.MathUtils.smoothstep(camera.position.y, 23, 55);
    vistaK += (alto - vistaK) * Math.min(1, dt * 2);
    if (vistaK < 0.002) vistaK = 0;
    dayNight.vista = vistaK;
    dayNight.fogFar = (fogFar + flyK * ((touch && drv ? 455 : FLY_FOG) - fogFar)) ** (1 - vistaK) * VISTA ** vistaK;
    city.opts.loadRadius = baseLoad + flyK * ((touch && drv ? 505 : FLY_LOAD) - baseLoad);
    // (com a vista aberta, daqui para lá quem aparece é a cidade de longe)
    const troca = Math.min(1, vistaK * 12);
    city.opts.loadRadius += troca * (PERTO_DA_VISTA - city.opts.loadRadius);
    city.opts.folga = 80 - 60 * troca;
    const far = dayNight.fogFar + 40;
    if (Math.abs(camera.far - far) > 1 || (flyK === 0 && camera.far !== far)) {
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    // perto do chão: calçadas e meio-fio do bloco embaixo já sólidos para o pouso
    if (alt > 0 && alt < 40) city.solidify(p.x, p.z);
    // a sombra fica no chão embaixo de quem voa alto
    const focus = porta ? new THREE.Vector3(porta.x, porta.y, porta.z) : alt > 15 ? new THREE.Vector3(p.x, p.y - alt + 15, p.z) : p;
    dayNight.update(real, clock, focus, camera.position);
    LUZ.tempo.value = (LUZ.tempo.value + dt) % 600;
    acendeAsDePerto(camera.position);
    fechaOsDePerto(camera.position);
    city.setNight(dayNight.lampsOn ? 1 : 0, dayNight.windowsOn ? 1 : 0);
    longe.update(city.prontos, city.versao, vistaK, dayNight.windowsOn ? 1 : 0);
    luzinhas.update(camera, renderer.domElement.height, dayNight.windowsOn ? 1 : 0, Math.min((scene.fog as THREE.Fog).far, city.opts.loadRadius), !!interiores.dentro);
    // necessidades, luz e contas
    const hours = Math.max(0, clock.minutes - lastNeedMin) / 60;
    lastNeedMin = clock.minutes;
    const zoneNow = info.zones.find((z) => p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ);
    needs.update(hours, {
      feet: player.feet(),
      lying: player.anchor?.kind === 'lie',
      sitting: player.anchor?.kind === 'sit',
      indoors: !!interiores.dentro || (!!zoneNow && INDOORS.has(zoneNow.name)),
      sombra: naSombra,
      radinho: wallet.count('radinho') > 0,
      sun: Math.max(0, Math.sin((Math.PI * (clock.hour - 5.5)) / 12)),
      working: job.onDuty || mercado.trabalhando || entregas.trabalhando || cozinha.trabalhando || oficios.trabalhando,
    });
    meter.update(hours);
    hidrometro.update(hours);
    household.update(clock);
    tenta('negócios', () => (meusNegocios.update(), ruaDosNegocios.update(camera.position)));
    tenta('imóveis', () => (casas.update(hours), casas.naRua!.update(camera.position)));
    player.speedMul = needs.speedFactor() * escola.folego * (interiores.dentro ? 1 : terrainAt(p.x, p.z).walk);
    tenta('serviços', () => servicos.update(dt, hours));
    tenta('mercado', () => mercado.update(anyPanel() ? 0 : dt, camera));
    tenta('entregas', () => entregas.update(anyPanel() ? 0 : dt, camera));
    tenta('cozinha', () => cozinha.update(anyPanel() ? 0 : dt, camera));
    tenta('ofícios', () => oficios.update(anyPanel() ? 0 : dt, camera));
    tenta('escola', () => escola.update(anyPanel() ? 0 : dt, camera));
    tenta('ônibus escolar', () => escolar.update(anyPanel() ? 0 : dt));
    tenta('lojas da rua', () => aoAr.update(dt));
    tenta('postos', () => postos.update(anyPanel() ? 0 : dt, input));
    tenta('comer', () => comer.update(anyPanel() ? 0 : dt, input));
    tenta('visual', () => visual.update(dt, input));
    tenta('academia', () => {
      // correndo a pé gasta fôlego; pedalando na rua, a metade
      const pedala = !!drv?.pedala && Math.abs(drv.speed) > 2.5;
      corpo.update(anyPanel() ? 0 : dt, hours, player.flying || player.anchor ? 0 : pedala ? 0.45 : !drv && player.running && player.speed > 3 && !player.montaria ? 1 : 0);
      player.corridaMul = corpo.rapidez;
      hud.folego(garage.driving ? null : corpo.barra, corpo.semAr);
      treino.update(anyPanel() ? 0 : dt);
      pesca.update(anyPanel() ? 0 : dt);
      lazer.pelada.update(anyPanel() ? 0 : dt);
      trofeus.update();
    });
    tenta('noite', () => noite.update(anyPanel() ? 0 : dt));
    tenta('policial', () => policial.update(anyPanel() ? 0 : dt));
    tenta('oficinas', () => oficinas.update(anyPanel() ? 0 : dt, input, dayNight.daylight));
    tenta('lojas', () => lojasDeVeiculos.update(anyPanel() ? 0 : dt));
    moradores.filmando = !!escola.historia.cena;
    tenta('moradores', () => moradores.update(anyPanel() ? 0 : dt, !interiores.dentro));
    tenta('bichos', () => bichos.update(anyPanel() ? 0 : dt, !interiores.dentro));
    tenta('bichos de casa', () => pets.update(anyPanel() ? 0 : dt, hours));
    tenta('crime', () => crime!.update(anyPanel() ? 0 : dt));
    olhaTeste();
    tenta('história', () => {
      palco.update(anyPanel() ? 0 : dt);
      tarefas.update(anyPanel() ? 0 : dt);
      amizade.update(anyPanel() ? 0 : dt);
      if (!anyPanel()) paqueras.update();
      radio.update(dt);
      radioDoCarro.update(anyPanel() ? 0 : dt, garage.driving, touch);
      document.querySelector('.tbtn-radio')?.classList.toggle('hidden', !radioDoCarro.tem(garage.driving));
      const naCalcada = !interiores.dentro && !player.emCena && !player.flying && !crime!.preso;
      const passo = anyPanel() ? 0 : dt;
      if (!testando) (ambulantes.update(passo, naCalcada), carroDeSom.update(passo, naCalcada), acontecimentos.update(passo, naCalcada));
      const amb = ambulantes.atual;
      moradores.outros = amb && (amb.modo !== 'passa' || cityData.onCarriageway(amb.f.x, amb.f.z)) ? [amb.f] : [];
      baloes.update(anyPanel() ? 0 : dt, !anyPanel() && !player.emCena && !interiores.dentro);
      abertura.update(dt, !semAbertura && !anyPanel() && !escolhendo() && !ocupado() && !player.anchor && inHouse(player.feet()));
      guia(anyPanel() ? 0 : dt);
    });
    hud.setProcurado(crime!.estrelas.n, crime!.estrelas.some);
    minimap.policia = crime!.nivel ? crime!.policia.noMapa : [];
    // pedalar cansa e dá sede; dar uma volta de carro distrai
    if (drv && Math.abs(drv.speed) > 1) {
      if (drv.pedala) {
        needs.add('energia', -7 * hours);
        needs.add('sede', -5 * hours);
        needs.add('diversao', 4 * hours);
      } else needs.add('diversao', (drv.kind === 'car' ? 6 : 8) * hours);
    }
    if (drv) {
      hud.setVehicle(drv.kmh(), drv.kind === 'heli' ? { cor: '', texto: `${Math.round(alt)} m de altura` } : drv.kind === 'barco' ? null : traffic.ahead(), drv.tanque && { cheio: drv.cheio, reserva: drv.cheio <= RESERVA, motor: drv.quebrado ? 'parou' : drv.dano > FUMACA ? 'ruim' : drv.dano > FRACO ? 'fraco' : '' });
    } else if (bus) hud.setVehicle(escolar.dentro ? escolar.kmh : onibus.kmh);
    else if (player.flying) hud.setVehicle(player.speed * 3.6, { cor: '', texto: `${Math.round(alt)} m de altura` });
    else hud.setVehicle(null);
    hud.setNeeds(asNecessidades());
    house.frontDoor.blockedMsg = household.evicted && !inHouse(player.feet()) ? 'Tem um cadeado na porta! Dona Socorro só tira quando você pagar o aluguel atrasado.' : null;
    if (house.frontDoor.blockedMsg && house.frontDoor.open) house.frontDoor.close();
    hud.setClock(clock.timeText(), clock.speed > 1);
    job.update(clock);
    const turno = job.turnoPerto(clock);
    hud.setAvisos([...(turno ? [turno] : []), ...amizade.avisos(), ...escola.avisos(), ...household.avisos(clock), ...casas.avisos(clock), ...meusNegocios.avisos(), ...pets.avisos(), ...pesca.avisos()]);

    // onde estou: lugar com nome no começo do jogo, ou a rua e o bairro da cidade
    zoneT -= real;
    if (zoneT <= 0) {
      zoneT = 0.3;
      // a sombra das árvores refresca
      naSombra = !player.flying && city.naSombra(p.x, p.z);
      zoneName = interiores.dentro?.s.nome ?? lugarDe(p.x, p.z);
    }
    hud.setZone(zoneName);
    // chegou no ponto marcado: tira a marca
    const mk = bigMap.mark;
    if (mk && !player.flying && Math.hypot(p.x - mk.x, p.z - mk.z) < 12) {
      bigMap.clearMark();
      hud.toast('Você chegou no ponto marcado.', 3);
    }
    city.update(p.x, p.z, porta ? porta.y : p.y);
    if (!interiores.dentro) sujeira.update(camera.position.x, camera.position.z);
    city.agua.update(real);
    lagoa.update(camera.position);
    heliponto.update(camera.position);
    terraco.update(camera.position);
    cachoeiras.update(camera, renderer.domElement.height);
    serra.update(camera.position);
    mar?.update(camera.position, (scene.fog as THREE.Fog).far + 20);
    marcos.update(dt);
    praia?.update(camera.position, (scene.fog as THREE.Fog).far);
    minimap.update(real, p.x, p.z, cam.yaw, drv ? drv.heading : player.facing, drv ? Math.abs(drv.speed) : bus ? bus.v : player.flying ? player.speed : 0, alt);

    fpsFrames++;
    fpsTime += real;
    if (fpsTime >= 0.5) {
      fps = Math.round(fpsFrames / fpsTime);
      fpsFrames = 0;
      fpsTime = 0;
      const st = city.stats();
      const ri = renderer.info.render;
      hud.setDebug(`${fps} fps · x ${p.x.toFixed(1)} y ${p.y.toFixed(2)} z ${p.z.toFixed(1)} · ${st.blocks} blocos · ${ri.calls} draw · ${Math.round(ri.triangles / 1000)}k tri`);
    }

    if (beacon.visible) {
      const d = Math.hypot(camera.position.x - beacon.position.x, camera.position.z - beacon.position.z);
      (beacon.material as THREE.MeshBasicMaterial).opacity = 0.38 * THREE.MathUtils.clamp((d - 25) / 60, 0, 1);
    }
    if (bigMap.isOpen) {
      // o mapa cobre a tela toda: não precisa desenhar o mundo atrás
      bigMap.update(dt, input);
    } else {
      if (dev!.colisoes) {
        colisoes.update(real, drv ? drv.position.clone().setY(drv.position.y + 0.6) : player.position.clone(), drv ? drv.heading : player.facing, drv ? drv.body : player.body);
        const f = colisoes.frente;
        dev!.mostra(f ? `À frente: ${f.o} · ${f.distancia.toFixed(1)} m (toque para copiar)` : 'Nada à frente (toque para copiar o lugar)');
      }
      detail.update(real, camera.position, player.cameraTarget());
      if (touch) alivia(real);
      if (!interiores.desenha(imagemAlta)) desenhaRua();
      medidor.quadro(passou, () => ({ lugar: zoneName, x: p.x, y: p.y, z: p.z, hora: clock.timeText() }));
    }
    if (!parado && (salvaT -= real) <= 0) {
      salvaT = 5;
      salva(false);
    }
    input.endFrame();
  }

  /** Nome do lugar: a casa e as lojas do começo, ou a rua e o bairro da cidade. */
  function lugarDe(x: number, z: number): string {
    const zone = info.zones.find((q) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ);
    if (zone) return zone.name;
    const marco = marcoEm(x, z);
    if (marco) return marco;
    const hit = cityData.viaAt(x, z, 1.5);
    const reg = cityData.regionAt(x, z);
    const rua = hit ? nomeDaVia(hit.via) : '';
    return rua ? (reg ? `${rua} · ${reg.nome}` : rua) : reg ? reg.nome : 'Bairro Real';
  }

  /** Água funda ou buraco no mapa: volta para o último lugar seguro. */
  function rescue(dt: number): void {
    if (player.flying || interiores.dentro) return;
    const drv = garage.driving;
    const here = drv ? drv.position : player.position;
    const ground = cityData.heightAt(here.x, here.z);
    const water = cityData.waterLevelAt(here.x, here.z);
    const depth = water === null ? 0 : water - Math.max(ground, here.y - (drv ? 0 : 0.9));
    const lost = here.y < ground - 4;
    if (drv && !drv.afoga) return;
    if (drv) {
      if (depth > 0.75 || lost) {
        const back = safeCar.get(drv);
        if (back) drv.place(back.pos, back.heading);
        else drv.place(new THREE.Vector3(here.x, ground + 0.5, here.z), drv.heading);
        hud.toast(lost ? 'O veículo caiu num buraco. Trouxemos de volta!' : drv.pedala ? 'Água demais! Você empurrou a bicicleta de volta pra rua.' : 'O motor afogou! Um reboque trouxe de volta pra rua.', 4);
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
  (window as unknown as { __game: unknown }).__game = { policial, noite, paqueras, lazer, pesca, trofeus, pets, corpo, treino, negocios, hotel, imoveis, promocao, ambulantes, carroDeSom, acontecimentos, amizade, radio, radioDoCarro, baloes, celular, aparelho, recados, naMao, ajustes, tarefas, socorro, meus, lojasDeVeiculos, palco, abertura, caderno, ajusta, crime, comer, visual, player, cam, physics, scene, renderer, ix, input, hud, clock, dayNight, wallet, panel, bag, job, places, bodega, padaria, needs, meter, household, house, garage, bike, traffic, onibus, escolha, city, cityData, minimap, baked, detail, bigMap, beacon, salvo, cofre, menu, medidor, fita, salas: builder.salas, servicos, mercado, entregas, cozinha, oficios, escola, escolar, postos, oficinas, moradores, bichos, cachoeiras, serra, praia, mar, poeMira: ligaMira, dev, colisoes, pega: (id: string) => pegaParaTeste(ctx, garage, cityData, { pos: heliponto.vaga, rumo: heliponto.rumo }, id) };
}

start().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', `<div class="loading">Erro ao iniciar: ${String(err)}</div>`);
});
