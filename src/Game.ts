import { Scene, Vector3 } from 'three';
import { WEAPON_IDS, type ArsenalTuning } from './combat/Arsenal';
import { Combat, type TargetsTuning } from './combat/Combat';
import { CombatView } from './combat/CombatView';
import { FirstPersonWeapons } from './combat/FirstPersonWeapons';
import { Health } from './combat/Health';
import { loadJson } from './core/assets';
import { GameLoop } from './core/GameLoop';
import { Input, type Bindings } from './core/Input';
import { Settings } from './core/Settings';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { CameraRig } from './player/CameraRig';
import type { GrappleTuning } from './player/GrapplingHook';
import { PlayerController, type PlayerIntent, type PlayerTuning } from './player/PlayerController';
import { PlayerModel } from './player/PlayerModel';
import { RopeView } from './player/RopeView';
import { ModelLibrary } from './render/ModelLibrary';
import { Screen } from './render/Screen';
import { Hud, type HookState } from './ui/Hud';
import { Menu } from './ui/Menu';
import { Checkpoints } from './world/Checkpoints';
import { MaterialLibrary, type MaterialsData } from './world/MaterialLibrary';
import { addRoomColliders } from './world/roomColliders';
import type { RoomData } from './world/roomData';
import { RoomView } from './world/RoomView';

interface GameFiles {
  playerTuning: PlayerTuning;
  grappleTuning: GrappleTuning;
  arsenalTuning: ArsenalTuning;
  targetsTuning: TargetsTuning;
  bindings: Bindings;
  room: RoomData;
  materials: MaterialLibrary;
  models: ModelLibrary;
  physics: PhysicsWorld;
}

/** Where the rope starts in first person, relative to the camera. */
const FIRST_PERSON_ROPE_HAND = new Vector3(-0.3, -0.35, -0.5);

/** Creates all parts of the game and connects them. */
export class Game {
  readonly player: PlayerController;
  readonly health: Health;
  readonly combat: Combat;
  readonly cameraRig: CameraRig;
  readonly settings = new Settings(window.localStorage);

  private readonly scene = new Scene();
  private readonly rope = new RopeView();
  private readonly loop = new GameLoop(this);
  private readonly pitDamage: number;
  private readonly playerModel: PlayerModel;
  private readonly firstPersonWeapons: FirstPersonWeapons;
  private readonly combatView: CombatView;
  private readonly screen: Screen;
  private readonly roomView: RoomView;
  private readonly checkpoints: Checkpoints;
  private readonly input: Input;
  private readonly hud: Hud;
  private readonly menu: Menu;

  private constructor(files: GameFiles, canvas: HTMLCanvasElement, ui: HTMLElement) {
    const { physics, room, materials, models, playerTuning } = files;
    addRoomColliders(room, physics);

    this.player = new PlayerController(playerTuning, files.grappleTuning, physics);
    this.health = new Health(playerTuning.maxHealth);
    this.pitDamage = playerTuning.pitDamage;
    this.combat = new Combat(physics, files.arsenalTuning, files.targetsTuning, room.targets);
    this.checkpoints = new Checkpoints(room);

    this.cameraRig = new CameraRig(physics);
    this.roomView = new RoomView(room, materials, this.scene);
    this.combatView = new CombatView(this.combat, models, this.scene);
    this.playerModel = new PlayerModel(this.combat.arsenal, models);
    this.firstPersonWeapons = new FirstPersonWeapons(this.combat.arsenal, models);
    this.screen = new Screen(canvas, this.cameraRig.camera);
    this.scene.add(this.playerModel.group, this.rope.group);

    this.input = new Input(canvas, files.bindings, (captured) => this.setPaused(!captured));
    this.hud = new Hud(ui);
    this.menu = new Menu(ui, this.settings, files.bindings, {
      onPlay: () => void this.play(),
      onRestart: () => this.restart(),
    });

    this.settings.watch((values) => {
      materials.applySettings(values);
      models.applySettings(values);
      this.roomView.applySettings(values);
      this.screen.applySettings(values);
    });
    this.restart();
    this.hud.visible = false;
  }

  static async load(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<Game> {
    const [playerTuning, grappleTuning, arsenalTuning, targetsTuning, bindings, room, materials, physics] =
      await Promise.all([
        loadJson<PlayerTuning>('data/player.json'),
        loadJson<GrappleTuning>('data/grapple.json'),
        loadJson<ArsenalTuning>('data/weapons.json'),
        loadJson<TargetsTuning>('data/targets.json'),
        loadJson<Bindings>('data/controls.json'),
        loadJson<RoomData>('rooms/playground.json'),
        loadJson<MaterialsData>('data/materials.json').then((data) => MaterialLibrary.load(data)),
        PhysicsWorld.create(),
      ]);
    const models = await ModelLibrary.load([
      'player',
      ...WEAPON_IDS.map((id) => arsenalTuning[id].model),
      ...Object.values(targetsTuning).map(({ model }) => model),
    ]);
    return new Game(
      { playerTuning, grappleTuning, arsenalTuning, targetsTuning, bindings, room, materials, models, physics },
      canvas,
      ui,
    );
  }

  start(): void {
    this.loop.start();
  }

  setPaused(paused: boolean): void {
    this.loop.paused = paused;
    this.menu.visible = paused;
    this.hud.visible = !paused;
    if (!paused) this.menu.markStarted();
  }

  restart(): void {
    this.checkpoints.reset();
    this.health.refill();
    this.combat.reset();
    this.player.teleport(this.checkpoints.spawn);
    this.cameraRig.face(this.checkpoints.spawnYaw);
  }

  step(dt: number): void {
    const { input, player, combat } = this;
    this.handleSwitches();
    player.step(dt, this.readIntent());

    const wielder = { body: player.collisionBody, eyes: player.eyes, aim: this.cameraRig.aimRay() };
    const attacking = input.isHeld('attack') || input.wasPressed('attack');
    combat.step(dt, attacking, wielder, player.position);

    const respawnAt = this.checkpoints.update(player.position);
    if (respawnAt) this.fallIntoPit(respawnAt);
    input.endStep();
  }

  draw(blend: number, frameSeconds: number): void {
    const { player, cameraRig, settings, combat, firstPersonWeapons } = this;
    const seconds = this.loop.paused ? 0 : frameSeconds;
    const look = this.input.takeLook();
    cameraRig.look(look.x, look.y, settings.values);
    cameraRig.follow(player.drawEyes(blend), settings.values, player.collisionBody);

    this.roomView.animate(seconds);
    firstPersonWeapons.update();
    this.drawPlayer(blend, seconds);

    const { camera, modelVisible } = cameraRig;
    const muzzle = () =>
      modelVisible ? this.playerModel.muzzle : firstPersonWeapons.muzzle(camera);
    if (this.combatView.update(blend, seconds, camera.quaternion, muzzle)) this.hud.showHit();

    const weapon = combat.arsenal.current;
    this.hud.update({
      hook: this.hookState(),
      metresPerSecond: player.speed,
      health: this.health.current,
      maxHealth: this.health.max,
      weaponName: weapon.tuning.name,
      weaponReadiness: weapon.readiness,
    });
    this.screen.draw(this.scene, settings.values.view === 'first' ? firstPersonWeapons : undefined);
  }

  private async play(): Promise<void> {
    if (await this.input.capture()) return;
    this.menu.showNotice(
      'The browser did not hand over the mouse. Wait a second and click again. ' +
        'If that does not help, open the game in Chrome, Edge or Firefox.',
    );
  }

  private handleSwitches(): void {
    const { input, settings } = this;
    const { arsenal } = this.combat;
    if (input.wasPressed('toggleView')) {
      settings.set('view', settings.values.view === 'first' ? 'third' : 'first');
    }
    for (const id of WEAPON_IDS) if (input.wasPressed(id)) arsenal.select(id);
    if (input.wasPressed('switchWeapon')) arsenal.selectNext();
  }

  private fallIntoPit(respawnAt: Vector3): void {
    this.health.damage(this.pitDamage);
    if (this.health.empty) this.restart();
    else this.player.teleport(respawnAt);
  }

  private drawPlayer(blend: number, seconds: number): void {
    const { player, cameraRig, playerModel, rope } = this;
    const { hook } = player;
    playerModel.group.visible = cameraRig.modelVisible;
    playerModel.update({
      position: player.drawPosition(blend),
      yaw: cameraRig.yaw,
      pitch: cameraRig.pitch,
      speed: player.speed,
      grounded: player.grounded,
      seconds,
    });
    if (hook.phase === 'stowed') {
      rope.hide();
      return;
    }
    const hookPosition = hook.drawPosition(blend);
    playerModel.reachFor(hookPosition);
    const hand = cameraRig.modelVisible
      ? playerModel.hand
      : cameraRig.camera.localToWorld(FIRST_PERSON_ROPE_HAND.clone());
    rope.show(hand, hookPosition);
  }

  private hookState(): HookState {
    const { hook } = this.player;
    if (hook.attached) return 'attached';
    if (!hook.ready) return 'busy';
    return this.player.canHook(this.cameraRig.aimRay()) ? 'ready' : 'out-of-range';
  }

  private readIntent(): PlayerIntent {
    const { input, cameraRig } = this;
    const axis = (positive: boolean, negative: boolean) => Number(positive) - Number(negative);
    return {
      forward: axis(input.isHeld('forward'), input.isHeld('back')),
      right: axis(input.isHeld('right'), input.isHeld('left')),
      yaw: cameraRig.yaw,
      sprint: input.isHeld('sprint'),
      jump: input.wasPressed('jump'),
      hookFire: input.isHeld('hookFire'),
      hookReel: input.isHeld('hookReel'),
      aim: cameraRig.aimRay(),
    };
  }
}
