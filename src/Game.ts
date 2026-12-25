import { Scene, Vector3 } from 'three';
import { WEAPON_IDS, type ArsenalTuning, type WeaponId } from './combat/Arsenal';
import { Combat, type TargetsTuning } from './combat/Combat';
import { COMBAT_SOUNDS, CombatSounds, type CombatSound } from './combat/CombatSounds';
import { CombatView } from './combat/CombatView';
import { FirstPersonWeapons } from './combat/FirstPersonWeapons';
import { Health } from './combat/Health';
import { ImpactEffects } from './combat/ImpactEffects';
import { isFullPower } from './combat/SteamRifle';
import type { Wielder } from './combat/Weapon';
import { loadJson } from './core/assets';
import { confirmLeaving, fillScreen } from './core/browserKeys';
import { GameLoop } from './core/GameLoop';
import { Input, type Bindings } from './core/Input';
import { SecretCode, type SecretCodeData } from './core/SecretCode';
import { Settings } from './core/Settings';
import { SoundPlayer, type SoundTuning } from './core/SoundPlayer';
import { resolveTargets, type TargetsData } from './enemies/dummies';
import { Enemies, type EnemiesTuning } from './enemies/Enemies';
import { EnemiesView } from './enemies/EnemiesView';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { seenFrom } from './player/BodyMotion';
import { CameraRig } from './player/CameraRig';
import type { GrappleTuning } from './player/GrapplingHook';
import { PlayerController, type PlayerIntent, type PlayerTuning } from './player/PlayerController';
import { PLAYER_MODEL } from './player/characterLook';
import { PlayerModel } from './player/PlayerModel';
import { RopeView } from './player/RopeView';
import { Puzzles } from './puzzles/Puzzles';
import { PUZZLE_MODELS, PuzzlesView } from './puzzles/PuzzlesView';
import { ModelLibrary } from './render/ModelLibrary';
import { Screen } from './render/Screen';
import { TitleScene } from './title/TitleScene';
import { createCharacterPreview } from './ui/characterPreview';
import type { HookState } from './ui/Crosshair';
import { Hud } from './ui/Hud';
import { keyName } from './ui/keyName';
import { Menu } from './ui/Menu';
import { Checkpoints } from './world/Checkpoints';
import { MaterialLibrary, type MaterialsData } from './world/MaterialLibrary';
import { addRoomColliders } from './world/roomColliders';
import type { RoomData } from './world/roomData';
import { drawSilhouette, type Silhouette } from './ui/silhouette';
import { TitleScreen } from './ui/TitleScreen';
import { RoomView, type RoomLook } from './world/RoomView';
import { SafeZones } from './world/SafeZones';

interface GameFiles {
  playerTuning: PlayerTuning;
  grappleTuning: GrappleTuning;
  arsenalTuning: ArsenalTuning;
  targetsTuning: TargetsTuning;
  enemiesTuning: EnemiesTuning;
  bindings: Bindings;
  secret: SecretCodeData;
  room: RoomData;
  titleRoom: RoomLook;
  materials: MaterialLibrary;
  models: ModelLibrary;
  physics: PhysicsWorld;
  sounds: SoundPlayer<CombatSound>;
}

/** Where the rope starts in first person, relative to the camera. */
const FIRST_PERSON_ROPE_HAND = new Vector3(-0.3, -0.35, -0.5);

/** Creates all parts of the game and connects them. */
export class Game {
  readonly player: PlayerController;
  readonly health: Health;
  readonly combat: Combat;
  readonly puzzles: Puzzles;
  readonly enemies: Enemies;
  readonly cameraRig: CameraRig;
  readonly settings = new Settings(window.localStorage);

  private readonly scene = new Scene();
  private readonly rope = new RopeView();
  private readonly loop = new GameLoop(this);
  private readonly normalHealth: number;
  private readonly pitDamage: number;
  private readonly secretCode: SecretCode;
  private readonly playerModel: PlayerModel;
  private readonly firstPersonWeapons: FirstPersonWeapons;
  private readonly combatView: CombatView;
  private readonly puzzlesView: PuzzlesView;
  private readonly enemiesView: EnemiesView;
  private readonly combatSounds: CombatSounds;
  private readonly impactEffects: ImpactEffects;
  private readonly sounds: SoundPlayer<CombatSound>;
  private readonly screen: Screen;
  private readonly roomView: RoomView;
  private readonly checkpoints: Checkpoints;
  private readonly input: Input;
  private readonly hud: Hud;
  private readonly silhouettes: Record<WeaponId, Silhouette>;
  private readonly menu: Menu;
  private readonly titleScene: TitleScene;
  private readonly titleScreen: TitleScreen;

  private constructor(files: GameFiles, canvas: HTMLCanvasElement, ui: HTMLElement) {
    const { physics, room, materials, models, playerTuning } = files;
    addRoomColliders(room, physics);

    this.player = new PlayerController(playerTuning, files.grappleTuning, physics);
    this.health = new Health(playerTuning.maxHealth);
    this.normalHealth = playerTuning.maxHealth;
    this.pitDamage = playerTuning.pitDamage;
    this.combat = new Combat(physics, files.arsenalTuning, files.targetsTuning, room.targets, new SafeZones(room.safeZones));
    this.combat.battlefield.player = {
      position: this.player.position,
      takeHit: (damage, push) => {
        this.health.damage(damage);
        this.player.push(push);
      },
    };
    this.puzzles = new Puzzles(room, this.combat.battlefield);
    this.enemies = new Enemies(this.combat, files.enemiesTuning, room, playerTuning.radius * 2);
    this.checkpoints = new Checkpoints(room);

    this.cameraRig = new CameraRig(physics);
    this.roomView = new RoomView(room, materials, this.scene);
    this.combatView = new CombatView(this.combat, models, this.scene);
    this.puzzlesView = new PuzzlesView(this.puzzles, models, materials, this.scene);
    this.enemiesView = new EnemiesView(this.enemies, models, files.enemiesTuning.fireBlob.colors, this.scene);
    this.sounds = files.sounds;
    this.combatSounds = new CombatSounds(this.sounds, this.combat.arsenal.rifle, this.combat.arsenal.sword);
    this.impactEffects = new ImpactEffects(files.arsenalTuning.rifle.impact);
    this.playerModel = new PlayerModel(this.combat.arsenal, models);
    this.firstPersonWeapons = new FirstPersonWeapons(this.combat.arsenal, models);
    this.screen = new Screen(canvas);
    this.scene.add(this.playerModel.group, this.rope.group);

    this.secretCode = new SecretCode(files.secret.keys);
    this.input = new Input(
      canvas,
      files.bindings,
      (captured) => this.setPaused(!captured),
      (key) => {
        if (this.secretCode.enter(key)) this.becomeMighty(files.secret);
      },
    );
    confirmLeaving(() => this.input.isHeld('crouch'));
    const { sword, rifle } = files.arsenalTuning;
    this.silhouettes = {
      // Both point to the left. The sword is seen from its flat side, with the edge down.
      sword: drawSilhouette(models.create(sword.model), ({ x, z }) => [z, x]),
      rifle: drawSilhouette(models.create(rifle.model), ({ y, z }) => [z, -y]),
    };
    this.hud = new Hud(ui, keyName(files.bindings.reload[0]));
    this.menu = new Menu(ui, this.settings, files.bindings, createCharacterPreview(models, this.settings), {
      onPlay: () => void this.play(),
      onRestart: () => this.restart(),
      onTitle: () => this.showTitle(),
      onBack: () => {
        this.menu.close();
        this.titleScreen.covered = false;
      },
    });
    this.titleScene = new TitleScene(files.titleRoom, materials, models, files.arsenalTuning);
    this.titleScreen = new TitleScreen(ui, document.title, {
      onPlay: () => void this.play(),
      onSettings: () => {
        this.menu.open('settings');
        this.titleScreen.covered = true;
      },
    });

    this.settings.watch((values) => {
      materials.applySettings(values);
      models.applySettings(values);
      this.roomView.applySettings(values);
      this.titleScene.applySettings(values);
      this.screen.applySettings(values);
      this.hud.applySettings(values);
      this.playerModel.applySettings(values);
      this.sounds.setVolume(values.volume);
    });
    this.showTitle();
  }

  static async load(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<Game> {
    const [playerTuning, grappleTuning, arsenalTuning, targetsData, enemiesTuning, bindings, secret, room, titleRoom, materials, physics, sounds] =
      await Promise.all([
        loadJson<PlayerTuning>('data/player.json'),
        loadJson<GrappleTuning>('data/grapple.json'),
        loadJson<ArsenalTuning>('data/weapons.json'),
        loadJson<TargetsData>('data/targets.json'),
        loadJson<EnemiesTuning>('data/enemies.json'),
        loadJson<Bindings>('data/controls.json'),
        loadJson<SecretCodeData>('data/secret-code.json'),
        loadJson<RoomData>('rooms/playground.json'),
        loadJson<RoomLook>('rooms/title.json'),
        loadJson<MaterialsData>('data/materials.json').then((data) => MaterialLibrary.load(data)),
        PhysicsWorld.create(),
        loadJson<Record<CombatSound, SoundTuning>>('data/sounds.json').then((data) =>
          SoundPlayer.load(COMBAT_SOUNDS, data),
        ),
      ]);
    const targetsTuning = resolveTargets(targetsData, enemiesTuning, playerTuning.radius * 2);
    const models = await ModelLibrary.load({
      matte: Object.values(targetsTuning).flatMap(({ model }) => model ?? []),
      metal: [
        PLAYER_MODEL,
        ...WEAPON_IDS.map((id) => arsenalTuning[id].model),
        enemiesTuning.spider.model,
        enemiesTuning.drone.model,
        ...PUZZLE_MODELS,
      ],
    });
    return new Game(
      { playerTuning, grappleTuning, arsenalTuning, targetsTuning, enemiesTuning, bindings, secret, room, titleRoom, materials, models, physics, sounds },
      canvas,
      ui,
    );
  }

  start(): void {
    this.loop.start();
  }

  setPaused(paused: boolean): void {
    this.loop.paused = paused;
    if (paused) this.menu.open('pause');
    else this.menu.close();
    this.titleScreen.visible = false;
    this.hud.visible = !paused;
    // Letting go of the mouse for the menu must not fire a powered-up shot.
    this.combat.arsenal.interrupt();
    this.impactEffects.reset();
  }

  /** A new round waits behind the title until you press Play. */
  private showTitle(): void {
    this.restart();
    this.loop.paused = true;
    this.menu.close();
    this.hud.visible = false;
    this.titleScreen.visible = true;
  }

  restart(): void {
    this.checkpoints.reset();
    this.health.refill(this.normalHealth);
    this.combat.battlefield.playerDamage = null;
    this.combat.reset();
    this.puzzles.reset();
    this.enemies.reset();
    this.impactEffects.reset();
    this.player.teleport(this.checkpoints.spawn);
    this.cameraRig.face(this.checkpoints.spawnYaw);
  }

  step(dt: number): void {
    const { input, player, combat, impactEffects } = this;
    impactEffects.step(dt);
    if (impactEffects.frozen) return;
    this.handleSwitches();
    player.step(dt, this.readIntent());

    const buttons = {
      attack: input.isHeld('attack') || input.wasPressed('attack'),
      secondary: input.isHeld('secondary') || input.wasPressed('secondary'),
      reload: input.wasPressed('reload'),
    };
    this.enemies.step(dt, { chest: player.chest, velocity: player.velocity });
    this.puzzles.step(dt, player.position);
    combat.step(dt, buttons, this.wielder, player.position);

    const respawnAt = this.checkpoints.update(player.position);
    if (respawnAt) this.fallIntoPit(respawnAt);
    if (this.health.empty) this.die();
    input.endStep();
  }

  draw(loopBlend: number, frameSeconds: number): void {
    const { titleScene, screen } = this;
    if (!this.titleScreen.visible) {
      this.drawRound(loopBlend, frameSeconds);
      return;
    }
    // Movements of the mouse on the title must not turn the view later.
    this.input.takeLook();
    titleScene.update(frameSeconds, screen.aspect);
    screen.showImpactFrame('none');
    screen.draw(titleScene);
  }

  private drawRound(loopBlend: number, frameSeconds: number): void {
    const { player, cameraRig, settings, combat, firstPersonWeapons, impactEffects } = this;
    const { paused } = this.loop;
    const events = combat.events.take();
    impactEffects.handle(events);
    if (!paused) impactEffects.update(frameSeconds);
    // While frozen, stay on the latest step instead of sliding between two steps.
    const blend = impactEffects.frozen ? 1 : loopBlend;
    const seconds = paused || impactEffects.frozen ? 0 : frameSeconds;

    const { rifle } = combat.arsenal;
    const scope = { raised: rifle.scoped, zoom: rifle.tuning.scopeZoom };
    // Unpleasant for the same people as the shaking, so the same setting turns it off.
    const { degrees, time } = rifle.tuning.recoil;
    const kicks = events.some((event) => event.type === 'shot' && isFullPower(event.strength));
    if (kicks && settings.values.impactFrames) cameraRig.kick(degrees, time);
    cameraRig.settle(seconds);
    const look = this.input.takeLook();
    cameraRig.look(look.x, look.y, settings.values);
    cameraRig.follow(player.drawEyes(blend), settings.values, player.collisionBody, scope);
    if (settings.values.impactFrames && !paused) cameraRig.shake(impactEffects.shake);

    this.roomView.animate(seconds);
    firstPersonWeapons.update(seconds, cameraRig.camera.quaternion);
    this.drawPlayer(blend, seconds);

    const { camera, modelVisible } = cameraRig;
    this.combatView.update({
      events,
      blend,
      seconds,
      cameraRotation: camera.quaternion,
      realSeconds: frameSeconds,
      showStars: settings.values.impactFrames,
      muzzle: () => (modelVisible ? this.playerModel.muzzle : firstPersonWeapons.muzzle(camera)),
    });
    this.puzzlesView.update(blend, seconds);
    this.enemiesView.update(blend, seconds, camera.quaternion);
    const humming = this.enemies.drones.filter(({ alive }) => alive).map(({ position }) => position);
    this.combatSounds.update(events, camera.position, humming, !paused);

    const scoped = scope.raised >= 1;
    if (events.some((event) => event.type === 'impact' && event.hurt)) this.hud.showHit();
    if (events.some((event) => event.type === 'shot')) this.hud.showShot();
    this.hud.update({
      hook: this.hookState(),
      metresPerSecond: player.speed,
      health: this.health.current,
      maxHealth: this.health.max,
      safe: combat.battlefield.playerIsSafe,
      keyColors: this.puzzles.heldKeys.map(({ data }) => data.color),
      weaponName: combat.arsenal.current.tuning.name,
      weaponId: combat.arsenal.currentId,
      weapon: combat.arsenal.current.status,
      onEnemy: combat.arsenal.current.canHit(this.wielder),
      silhouette: this.silhouettes[combat.arsenal.currentId],
      scoped,
    });
    const weaponInView = settings.values.view === 'first' && !scoped;
    this.screen.showImpactFrame(settings.values.impactFrames ? impactEffects.frame : 'none');
    this.screen.draw({ scene: this.scene, camera }, weaponInView ? firstPersonWeapons : undefined);
  }

  private async play(): Promise<void> {
    this.sounds.wake();
    // Browsers only allow these right after a click, and full screen uses the click up.
    const captured = this.input.capture();
    if (this.settings.values.fullScreen) void fillScreen(this.input.keyboardKeys);
    if (await captured) return;
    const place = this.titleScreen.visible ? this.titleScreen : this.menu;
    place.showNotice(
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

  /** The reward for the secret code. It lasts until the round ends. */
  private becomeMighty({ health, damage }: SecretCodeData): void {
    this.health.refill(health);
    this.combat.battlefield.playerDamage = damage;
    this.hud.showMessage(`Secret code! ${health} health and ${damage} damage`);
  }

  private fallIntoPit(respawnAt: Vector3): void {
    this.health.damage(this.pitDamage);
    this.player.teleport(respawnAt);
  }

  private die(): void {
    this.restart();
    this.hud.showMessage('You were defeated. Back to the start!');
  }

  private drawPlayer(blend: number, seconds: number): void {
    const { player, cameraRig, playerModel, rope } = this;
    const { hook } = player;
    playerModel.group.visible = cameraRig.modelVisible;
    playerModel.update({
      position: player.drawPosition(blend),
      yaw: cameraRig.yaw,
      pitch: cameraRig.pitch,
      ...seenFrom(cameraRig.yaw, player.velocity.clone().setY(0).clampLength(0, player.speed)),
      climbing: player.velocity.y,
      grounded: player.grounded,
      crouch: player.drawCrouch(blend),
      sliding: player.sliding,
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

  private get wielder(): Wielder {
    const { player, cameraRig } = this;
    return { body: player.collisionBody, eyes: player.eyes, aim: cameraRig.aimRay() };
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
      slowdown: this.combat.arsenal.sword.blocking ? this.settings.values.blockSlowdown / 100 : 0,
      crouch: input.isHeld('crouch'),
      jump: input.wasPressed('jump'),
      hookFire: input.isHeld('hookFire'),
      hookReel: input.isHeld('hookReel'),
      aim: cameraRig.aimRay(),
    };
  }
}
