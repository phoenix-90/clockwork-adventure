import { Scene, type PerspectiveCamera, type Vector3 } from 'three';
import type { WeaponId } from '../combat/Arsenal';
import { CombatSounds, type CombatSound } from '../combat/CombatSounds';
import { CombatView } from '../combat/CombatView';
import { FirstPersonWeapons } from '../combat/FirstPersonWeapons';
import { ImpactEffects } from '../combat/ImpactEffects';
import { isFullPower } from '../combat/SteamRifle';
import type { SettingsData } from '../core/Settings';
import type { SoundPlayer } from '../core/SoundPlayer';
import { EnemiesView } from '../enemies/EnemiesView';
import { ObstaclesView } from '../obstacles/ObstaclesView';
import { ArmorView } from '../player/ArmorView';
import { seenFrom } from '../player/BodyMotion';
import { CameraRig } from '../player/CameraRig';
import { drinkPose, type DrinkPose } from '../player/drinkPose';
import { Facing } from '../player/Facing';
import { LockOn, type Sight } from '../player/LockOn';
import type { PlayerTuning } from '../player/PlayerController';
import { PlayerModel } from '../player/PlayerModel';
import { RopeView } from '../player/RopeView';
import { SlamView } from '../player/SlamView';
import { PuzzlesView } from '../puzzles/PuzzlesView';
import { DropsView } from '../rewards/DropsView';
import { ShopsView } from '../rewards/ShopsView';
import { disposeScene } from '../render/disposeScene';
import type { ModelLibrary } from '../render/ModelLibrary';
import type { Screen } from '../render/Screen';
import type { HookState } from '../ui/Crosshair';
import type { Hud } from '../ui/Hud';
import type { Silhouette } from '../ui/silhouette';
import { ExitGate } from '../world/ExitGate';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { RoomView } from '../world/RoomView';
import type { Level, LevelTuning } from './Level';

/** What every level is drawn and heard with. */
export interface LevelStage {
  materials: MaterialLibrary;
  models: ModelLibrary;
  sounds: SoundPlayer<CombatSound>;
  screen: Screen;
  hud: Hud;
  silhouettes: Record<WeaponId, Silhouette>;
}

export interface LevelPicture {
  /** From 0 to 1: how far we are between the last two steps. */
  blend: number;
  frameSeconds: number;
  paused: boolean;
  /** Movement of the mouse since the last picture. */
  look: { x: number; y: number };
  settings: Readonly<SettingsData>;
}

/** Only this camera can hold on to an enemy. */
export const canLockOn = ({ view, thirdPersonCamera }: Readonly<SettingsData>): boolean =>
  view === 'third' && thirdPersonCamera === 'lockOn';

/** Your view goes down with a blow of the hammer, and up before it. In radians. */
const HAMMER_NOD = -0.022;

/** Everything you see and hear of a level. */
export class LevelView {
  readonly cameraRig: CameraRig;
  private readonly scene = new Scene();
  private readonly facing = new Facing();
  private readonly lockOn: LockOn;
  private readonly rope = new RopeView();
  private readonly slamView: SlamView;
  private readonly armorView: ArmorView;
  private readonly roomView: RoomView;
  private readonly combatView: CombatView;
  private readonly puzzlesView: PuzzlesView;
  private readonly obstaclesView: ObstaclesView;
  private readonly enemiesView: EnemiesView;
  private readonly dropsView: DropsView;
  private readonly shopsView: ShopsView;
  private readonly exitGate: ExitGate | null;
  private readonly combatSounds: CombatSounds;
  private readonly impactEffects: ImpactEffects;
  private readonly playerModel: PlayerModel;
  private readonly firstPersonWeapons: FirstPersonWeapons;
  private readonly playerTuning: PlayerTuning;

  constructor(
    private readonly level: Level,
    private readonly stage: LevelStage,
    { arsenalTuning, enemiesTuning, playerTuning, shopTuning }: LevelTuning,
  ) {
    this.playerTuning = playerTuning;
    const { materials, models, sounds } = stage;
    const { room, combat } = level;
    const { scene } = this;
    this.cameraRig = new CameraRig(level.physics);
    this.lockOn = new LockOn(level.physics, [...level.enemies.machines, ...combat.targets]);
    this.roomView = new RoomView(room, materials, scene);
    this.combatView = new CombatView(combat, models, scene);
    this.puzzlesView = new PuzzlesView(level.puzzles, models, materials, scene);
    this.obstaclesView = new ObstaclesView(level.obstacles, materials, scene);
    this.enemiesView = new EnemiesView(level.enemies, models, enemiesTuning.fireBlob.colors, scene);
    this.dropsView = new DropsView(level.drops, scene);
    this.shopsView = new ShopsView(level.shops, level.workbenches, shopTuning, arsenalTuning, playerTuning.potions.model, models, scene);
    this.exitGate = room.exit ? new ExitGate(room.exit) : null;
    if (this.exitGate) scene.add(this.exitGate.group);
    this.combatSounds = new CombatSounds(sounds, combat.arsenal.rifle, combat.arsenal.sword, combat.arsenal.hammer);
    this.impactEffects = new ImpactEffects(arsenalTuning.rifle.impact);
    this.playerModel = new PlayerModel(combat.arsenal, models, playerTuning.potions.model, playerTuning.armor);
    this.armorView = new ArmorView(this.playerModel.armor);
    this.firstPersonWeapons = new FirstPersonWeapons(combat.arsenal, models, playerTuning.potions.model);
    this.slamView = new SlamView();
    scene.add(this.playerModel.group, this.rope.group, this.slamView.group, this.armorView.group);
    this.showStart();
  }

  /** A strong hit stops everything for a moment. Call for every step, before the rules. */
  freeze(dt: number): boolean {
    this.impactEffects.step(dt);
    return this.impactEffects.frozen;
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.roomView.applySettings(settings);
    this.playerModel.applySettings(settings);
    this.firstPersonWeapons.applySettings(settings);
  }

  /** Writes the keys of the player on the signs. */
  nameKeys(nameOf: (action: string) => string): void {
    this.roomView.nameKeys(nameOf);
  }

  /** Call after the level started again. */
  showStart(): void {
    this.impactEffects.reset();
    this.lockOn.release();
    this.cameraRig.face(this.level.checkpoints.spawnYaw);
    this.facing.yaw = this.cameraRig.yaw;
  }

  /** Locks the third person camera on to an enemy, or lets go. Returns false if nobody is in view. */
  toggleLockOn(): boolean {
    return this.lockOn.toggle(this.sight(this.level.player.eyes));
  }

  stopEffects(): void {
    this.impactEffects.reset();
  }

  dispose(): void {
    this.combatSounds.silence();
    disposeScene(this.scene);
    disposeScene(this.firstPersonWeapons.scene);
  }

  draw({ blend: loopBlend, frameSeconds, paused, look, settings }: LevelPicture): void {
    const { cameraRig, firstPersonWeapons, impactEffects, lockOn } = this;
    const { player, combat, combo, puzzles, enemies, progress } = this.level;
    const { hud, screen } = this.stage;
    const events = combat.events.take();
    impactEffects.handle(events);
    // A hit in the very step that stopped the game must not leave its black and white picture behind.
    if (paused) impactEffects.reset();
    else impactEffects.update(frameSeconds);
    // While frozen, stay on the latest step instead of sliding between two steps.
    const blend = impactEffects.frozen ? 1 : loopBlend;
    const seconds = paused || impactEffects.frozen ? 0 : frameSeconds;

    const { rifle } = combat.arsenal;
    const scope = { raised: rifle.scoped, zoom: rifle.tuning.scopeZoom };
    // Unpleasant for the same people as the shaking, so the same setting turns it off.
    const { degrees, time } = rifle.tuning.recoil;
    const kicks = events.some((event) => event.type === 'shot' && isFullPower(event.strength));
    if (kicks && settings.impactFrames) cameraRig.kick(degrees, time);
    for (const event of events) {
      if (event.type !== 'blast' || !settings.impactFrames) continue;
      const { recoil } = combat.arsenal.cannon.tuning;
      cameraRig.kick(recoil.degrees[event.barrels > 1 ? 1 : 0], recoil.time);
    }
    cameraRig.settle(seconds);
    const eyes = player.drawEyes(blend);
    if (!canLockOn(settings)) lockOn.release();
    lockOn.update(seconds, this.sight(eyes), look.x);
    const target = lockOn.place(blend);
    if (target) cameraRig.track(target, eyes, lockOn.grip, seconds);
    else cameraRig.look(look.x, look.y, settings);
    cameraRig.follow(eyes, settings, player.collisionBody, scope);
    if (settings.impactFrames && !paused) cameraRig.shake(impactEffects.shake);
    if (settings.impactFrames && settings.view === 'first') cameraRig.nod(HAMMER_NOD * firstPersonWeapons.effort);

    this.roomView.animate(seconds);
    this.exitGate?.update(seconds);
    const drunk = this.level.drinking.share(blend);
    const drink = drunk === null ? null : drinkPose(drunk);
    const { hook } = player;
    const hookSeen = hook.phase === 'stowed' ? null : cameraRig.camera.worldToLocal(hook.drawPosition(blend));
    firstPersonWeapons.update(seconds, cameraRig.camera.quaternion, player.velocity.y, hookSeen, drink);
    this.drawPlayer(blend, seconds, drink, settings.view === 'third' && settings.thirdPersonCamera === 'free');

    const { camera, modelVisible } = cameraRig;
    this.combatView.update({
      events,
      blend,
      seconds,
      cameraRotation: camera.quaternion,
      realSeconds: frameSeconds,
      showStars: settings.impactFrames,
      muzzle: () => (modelVisible ? this.playerModel.muzzle : firstPersonWeapons.muzzle(camera)),
    });
    this.slamView.update(seconds, events);
    this.armorView.update(seconds, events, player.dash.active);
    this.puzzlesView.update(blend, seconds);
    this.obstaclesView.update(blend, seconds);
    this.enemiesView.update(blend, seconds, camera.quaternion);
    this.dropsView.update(blend);
    this.shopsView.update(seconds);
    const humming = enemies.drones.filter(({ alive }) => alive).map(({ position }) => position);
    this.combatSounds.update(events, camera.position, humming, !paused);

    const scoped = scope.raised >= 1;
    if (events.some((event) => event.type === 'impact' && event.hurt)) hud.showHit();
    if (events.some((event) => event.type === 'shot' || event.type === 'blast')) hud.showShot();
    if (events.some((event) => event.type === 'healed')) hud.showHealing();
    const { arsenal, battlefield } = combat;
    const wielder = { body: player.collisionBody, eyes: player.eyes, aim: cameraRig.aimRay(), mover: player };
    hud.update({
      lock: target && onScreen(target, camera),
      hook: this.hookState(),
      metresPerSecond: player.speed,
      health: this.level.health.current,
      maxHealth: this.level.health.max,
      danger: this.level.health.danger(this.playerTuning.lowHealth),
      dash: player.armor.includes('legs') ? { charge: player.dash.charge, ready: player.dash.ready } : null,
      potions: progress.potions,
      mostPotions: this.playerTuning.potions.most,
      safe: battlefield.playerIsSafe,
      usable: this.level.usable,
      cogs: progress.cogs,
      level: progress.level,
      exp: progress.exp,
      expNeeded: progress.expNeeded,
      keyColors: puzzles.heldKeys.map(({ data }) => data.color),
      combo: {
        active: combo.active,
        rank: combo.rank.name,
        height: combo.height,
        fill: combo.fill,
        dropping: combo.dropping,
        extraCogs: this.level.room.noCogs ? 0 : combo.rank.extraCogs,
      },
      weaponName: arsenal.current.tuning.name,
      weaponId: arsenal.currentId,
      weapon: arsenal.current.status,
      onEnemy: arsenal.current.canHit(wielder),
      silhouette: this.stage.silhouettes[arsenal.currentId],
      scoped,
    });
    const weaponInView = settings.view === 'first' && !scoped;
    screen.showImpactFrame(settings.impactFrames ? impactEffects.frame : 'none');
    screen.draw({ scene: this.scene, camera }, weaponInView ? firstPersonWeapons : undefined);
  }

  private sight(eyes: Vector3): Sight {
    const { yaw, pitch } = this.cameraRig;
    return { eyes, yaw, pitch };
  }

  /** `free` is true if the camera turns around the player. */
  private drawPlayer(blend: number, seconds: number, drink: DrinkPose | null, free: boolean): void {
    const { cameraRig, playerModel, rope, facing } = this;
    const { player, combat } = this.level;
    const { hook } = player;
    const { sword, rifle, gauntlet, hammer, cannon, currentId } = combat.arsenal;
    const zaps = currentId === 'gauntlet' && (gauntlet.zapping || gauntlet.strikeAge < 0.35);
    const hammers = hammer.progress !== null || hammer.steam !== null || hammer.leap !== null || hammer.landAge < 0.5;
    const blasts = currentId === 'cannon' && (cannon.lastShot.age < 0.5 || cannon.reload !== null);
    const shoots = rifle.power !== null || rifle.scoped > 0 || blasts;
    const fights = sword.progress !== null || sword.blocking || shoots || zaps || hammers;
    const busy = fights || hook.phase !== 'stowed';
    const velocity = player.velocity.clone().setY(0).clampLength(0, player.speed);
    facing.update({ viewYaw: cameraRig.yaw, free, aims: busy, velocity, seconds });
    playerModel.group.visible = cameraRig.modelVisible;
    playerModel.armor.wear(player.armor);
    playerModel.update({
      position: player.drawPosition(blend),
      yaw: facing.yaw,
      pitch: cameraRig.pitch * facing.aiming,
      ...seenFrom(facing.yaw, velocity),
      climbing: player.velocity.y,
      // A dash looks like a long jump.
      grounded: player.grounded && !player.dash.active,
      crouch: player.drawCrouch(blend),
      sliding: player.sliding,
      busy: busy || drink !== null,
      seconds,
      drink,
    });
    if (hook.phase === 'stowed') {
      rope.update(seconds, null);
      return;
    }
    const hookPosition = hook.drawPosition(blend);
    playerModel.reachFor(hookPosition);
    const hand = cameraRig.modelVisible
      ? playerModel.hand
      : this.firstPersonWeapons.ropeHand(cameraRig.camera);
    rope.update(seconds, { phase: hook.phase, from: hand, to: hookPosition, velocity: hook.velocity });
  }

  private hookState(): HookState {
    const { player } = this.level;
    if (player.hook.attached) return 'attached';
    if (!player.hook.ready || this.level.drinking.active) return 'busy';
    return player.canHook(this.cameraRig.aimRay()) ? 'ready' : 'out-of-range';
  }
}

/** Where a point in the world is on the screen, from 0 to 1 across and down. Null if it is behind you. */
function onScreen(point: Vector3, camera: PerspectiveCamera): { x: number; y: number } | null {
  const { x, y, z } = point.clone().project(camera);
  return z < 1 ? { x: (x + 1) / 2, y: (1 - y) / 2 } : null;
}
