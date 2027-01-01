import { Scene, Vector3, type PerspectiveCamera } from 'three';
import type { WeaponId } from '../combat/Arsenal';
import { CombatSounds, type CombatSound } from '../combat/CombatSounds';
import { CombatView } from '../combat/CombatView';
import { FirstPersonWeapons } from '../combat/FirstPersonWeapons';
import { ImpactEffects } from '../combat/ImpactEffects';
import { Spotter, SPOT_RANGE } from '../combat/Spotter';
import { isFullPower } from '../combat/SteamRifle';
import type { SettingsData } from '../core/Settings';
import type { SoundPlayer } from '../core/SoundPlayer';
import { EnemiesView } from '../enemies/EnemiesView';
import type { MechArms } from '../mech/MechArms';
import type { MechTuning } from '../mech/tuning';
import { MechView } from '../mech/MechView';
import { TrialView } from '../mech/TrialView';
import { PilotCamera } from '../mech/PilotCamera';
import type { Stunt } from '../mech/PilotPath';
import { warpAt } from '../mech/warp';
import { realityCutAt } from '../render/realityCut';
import type { HitShape } from '../physics/PhysicsWorld';
import { crosshairHit } from '../physics/aim';
import { ObstaclesView } from '../obstacles/ObstaclesView';
import { ArmorView } from '../player/ArmorView';
import { seenFrom } from '../player/BodyMotion';
import { CameraRig } from '../player/CameraRig';
import { drinkPose, type DrinkPose } from '../player/drinkPose';
import { Facing } from '../player/Facing';
import { LockOn, type Sight } from '../player/LockOn';
import type { PlayerTuning } from '../player/PlayerController';
import { PlayerModel } from '../player/PlayerModel';
import { PeopleView } from '../people/PeopleView';
import { RopeView } from '../player/RopeView';
import { OwlView } from '../combat/OwlView';
import { SteamTrailView } from '../combat/SteamTrailView';
import { SlamView } from '../player/SlamView';
import { PuzzlesView } from '../puzzles/PuzzlesView';
import { DropsView } from '../rewards/DropsView';
import { ShopsView } from '../rewards/ShopsView';
import { disposeScene } from '../render/disposeScene';
import { Ghost } from '../render/Ghost';
import type { ModelLibrary } from '../render/ModelLibrary';
import type { Screen } from '../render/Screen';
import { SpeedWarp } from '../render/speedWarp';
import type { HookState } from '../ui/Crosshair';
import type { BossStatus } from '../ui/BossBar';
import type { Hud } from '../ui/Hud';
import type { MechStatus, Signpost } from '../ui/MechPanel';
import type { TrialStatus } from '../ui/TrialPanel';
import type { Silhouette } from '../ui/silhouette';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { CrowdView } from '../world/CrowdView';
import { FieldView } from '../world/FieldView';
import { RoomView } from '../world/RoomView';
import type { Boss } from '../enemies/Boss';
import type { BossScene } from '../enemies/bossScenes';
import type { SceneStatus } from '../ui/SceneOverlay';
import { ExitDoorView } from './ExitDoorView';
import type { Level, LevelTuning } from './Level';
import { PortalView } from './PortalView';
import { TrainView } from './TrainView';
import { SceneCamera, type CameraPlace } from './SceneCamera';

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

/** How far the view of the mech jumps when it is hit, or when the last boss hits the ground this near. Degrees, seconds, metres. */
const MECH_SHAKES = { hurt: 2.2, near: 1.2, reach: 70, seconds: 0.4 };
/** Your view goes down with a blow of the hammer, and up before it. In radians. */
const HAMMER_NOD = -0.022;
/** How far the bomb launcher and the steam of the thrower throw the view up. */
const BOMB_KICK = { degrees: 1.6, seconds: 0.25 };
const STEAM_KICK = { degrees: 1.8, seconds: 0.35 };
/** The shoulders of the mech are nearer to its eyes than this, in metres. */
const SHOULDERS = 6;
/** You look a bit down from the mech when you get in. In radians. */
const MECH_PITCH = -0.12;

/** The one you talk to is a bit above the middle of the screen, because the text is below. In radians. */
const TALK_PITCH = -0.13;

/** The names of the places float this far above their ground, in metres. */
const SIGNPOST_HEIGHT = 45;
/** Lower than this below a place, you are not in it. Only the sky islands have something below them. */
const UNDER_PLACE = 45;
/** The names of places that are behind each other go above each other. As shares of the screen. */
const SIGNPOST_SIZE = { wide: 0.13, high: 0.065 };

/** Everything you see and hear of a level. */
export class LevelView {
  readonly cameraRig: CameraRig;
  private readonly sceneCamera: SceneCamera;
  private readonly pilotCamera: PilotCamera;
  private readonly scene = new Scene();
  private readonly facing = new Facing();
  private readonly lockOn: LockOn;
  private readonly spotter: Spotter;
  private readonly rope = new RopeView();
  private readonly slamView: SlamView;
  private readonly owlView: OwlView;
  private readonly steamTrailView: SteamTrailView;
  /** Whatever the shadow cloak makes see-through. */
  private readonly ghosts: Ghost[];
  private readonly armorView: ArmorView;
  private readonly roomView: RoomView;
  private readonly combatView: CombatView;
  private readonly puzzlesView: PuzzlesView;
  private readonly obstaclesView: ObstaclesView;
  private readonly enemiesView: EnemiesView;
  private readonly dropsView: DropsView;
  private readonly shopsView: ShopsView;
  private readonly portalView: PortalView;
  /** Null in levels that do not move. */
  private readonly trainView: TrainView | null;
  /** You were already told at the exit that a train does not stop by itself. */
  private toldToBrake = false;
  private readonly exitDoor: ExitDoorView | null;
  /** Both are null in rooms without an open field. */
  private readonly field: FieldView | null;
  private readonly mechView: MechView | null;
  /** Only the last arena has spectators. */
  private readonly crowd: CrowdView | null;
  private readonly trialView: TrialView | null;
  private readonly peopleView: PeopleView | null;
  private readonly combatSounds: CombatSounds;
  private readonly impactEffects: ImpactEffects;
  private readonly playerModel: PlayerModel;
  private readonly firstPersonWeapons: FirstPersonWeapons;
  private readonly playerTuning: PlayerTuning;
  /** The place around the open field where you are, by its name. */
  private place: string | null = null;
  /** Smoothed: how fast the mech feels, from 0 to 1. */
  private readonly speedWarp = new SpeedWarp();

  constructor(
    private readonly level: Level,
    private readonly stage: LevelStage,
    { arsenalTuning, enemiesTuning, playerTuning, shopTuning, mechTuning }: LevelTuning,
    /** What is written above the door at the end. */
    exitName: string,
  ) {
    this.playerTuning = playerTuning;
    const { materials, models, sounds } = stage;
    const { room, combat } = level;
    const { scene } = this;
    this.cameraRig = new CameraRig(level.physics);
    this.sceneCamera = new SceneCamera(level.physics);
    this.pilotCamera = new PilotCamera(level.physics);
    const everyone = [...level.enemies.machines, ...combat.targets];
    this.lockOn = new LockOn(level.physics, everyone);
    this.spotter = new Spotter(everyone);
    this.roomView = new RoomView(room, materials, scene);
    this.combatView = new CombatView(combat, models, scene);
    this.puzzlesView = new PuzzlesView(level.puzzles, models, materials, scene);
    this.obstaclesView = new ObstaclesView(level.obstacles, materials, scene);
    this.enemiesView = new EnemiesView(level.enemies, models, enemiesTuning.fireBlob.colors, scene);
    this.dropsView = new DropsView(level.drops, scene);
    this.shopsView = new ShopsView(level.shops, level.workbenches, level.mechShops, shopTuning, mechTuning, arsenalTuning, playerTuning.potions.model, models, level.train ? this.roomView.platform : scene);
    this.portalView = new PortalView(room.portals, materials);
    scene.add(this.portalView.group);
    this.trainView = level.train && new TrainView(level.train, materials);
    if (this.trainView) scene.add(this.trainView.group);
    this.exitDoor = level.exit && new ExitDoorView(level.exit, exitName, materials);
    if (this.exitDoor) scene.add(this.exitDoor.group);
    this.field = room.field ? new FieldView(room.field, room.trees, materials) : null;
    this.mechView = level.mech && new MechView(level.mech, models);
    this.crowd = room.crowd ? new CrowdView(room.crowd) : null;
    if (this.crowd) scene.add(this.crowd.mesh);
    this.trialView = level.trial && new TrialView(level.trial, materials);
    this.peopleView = level.people && new PeopleView(level.people, room.questThings, models, materials);
    for (const view of [this.field, this.mechView, this.trialView, this.peopleView]) if (view) scene.add(view.group);
    this.combatSounds = new CombatSounds(sounds, combat.arsenal.rifle, combat.arsenal.sword, combat.arsenal.hammer, combat.arsenal.thrower, combat.arsenal.lance, combat.arsenal.magnet);
    this.impactEffects = new ImpactEffects(arsenalTuning.rifle.impact);
    this.playerModel = new PlayerModel(combat.arsenal, models, playerTuning.potions.model, playerTuning.armor);
    this.armorView = new ArmorView(this.playerModel.armor);
    this.firstPersonWeapons = new FirstPersonWeapons(combat.arsenal, models, playerTuning.potions.model, playerTuning.armor);
    this.slamView = new SlamView();
    this.owlView = new OwlView(level.owl, models, playerTuning.armor.owl.model);
    this.steamTrailView = new SteamTrailView(level.steamTrail);
    this.ghosts = [new Ghost([this.playerModel.group]), new Ghost([this.firstPersonWeapons.scene])];
    scene.add(this.playerModel.group, this.rope.group, this.slamView.group, this.armorView.group, this.owlView.group, this.steamTrailView.group);
    this.showStart();
  }

  /** A strong hit stops everything for a moment. Call for every step, before the rules. */
  freeze(dt: number): boolean {
    this.impactEffects.step(dt);
    return this.impactEffects.frozen;
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.roomView.applySettings(settings);
    this.trainView?.applySettings(settings);
    this.playerModel.applySettings(settings);
    this.firstPersonWeapons.applySettings(settings);
  }

  /** Writes the keys of the player on the signs. */
  nameKeys(nameOf: (action: string) => string): void {
    this.roomView.nameKeys(nameOf);
  }

  /** Call after the level started again. */
  showStart(): void {
    this.field?.reset();
    this.face(this.level.checkpoints.spawnYaw);
  }

  /** Call when you are suddenly somewhere else. `yaw` is where you look, in radians. */
  face(yaw: number): void {
    this.impactEffects.reset();
    this.lockOn.release();
    this.spotter.forget();
    this.cameraRig.face(yaw);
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

  draw({ blend: loopBlend, frameSeconds, paused, look: moved, settings }: LevelPicture): void {
    const { cameraRig, firstPersonWeapons, impactEffects, lockOn } = this;
    const { player, combat, combo, puzzles, enemies, progress, mech } = this.level;
    const { hud, screen } = this.stage;
    const events = combat.events.take();
    const { scene } = this.level;
    const stunt = mech?.stunt(blendOf(loopBlend, impactEffects.frozen)) ?? null;
    const talk = this.level.people?.talk ?? null;
    const look = scene || stunt || talk ? { x: 0, y: 0 } : moved;
    impactEffects.handle(events, scene ? cameraRig.camera.position : player.eyes);
    // A hit in the very step that stopped the game must not leave its black and white picture behind.
    if (paused) impactEffects.reset();
    else impactEffects.update(frameSeconds);
    // While frozen, stay on the latest step instead of sliding between two steps.
    const blend = blendOf(loopBlend, impactEffects.frozen);
    const seconds = paused || impactEffects.frozen ? 0 : frameSeconds * this.level.pace;

    const { rifle } = combat.arsenal;
    const scope = { raised: rifle.scoped, zoom: rifle.tuning.scopeZoom };
    // Unpleasant for the same people as the shaking, so the same setting turns it off.
    const { degrees, time } = rifle.tuning.recoil;
    const kicks = events.some((event) => event.type === 'shot' && isFullPower(event.strength));
    if (kicks && settings.impactFrames) cameraRig.kick(degrees, time);
    for (const event of settings.impactFrames ? events : []) {
      const { cannon, revolver } = combat.arsenal;
      if (event.type === 'blast') cameraRig.kick(cannon.tuning.recoil.degrees[event.barrels > 1 ? 1 : 0], cannon.tuning.recoil.time);
      if (event.type === 'bulletFlies') cameraRig.kick(revolver.tuning.recoil.degrees, revolver.tuning.recoil.time);
      if (event.type === 'bombFlies') cameraRig.kick(BOMB_KICK.degrees, BOMB_KICK.seconds);
      if (event.type === 'umbrellaBlasts') cameraRig.kick(STEAM_KICK.degrees * (0.5 + event.strength), STEAM_KICK.seconds);
      if (event.type === 'arrowFlies') cameraRig.kick(0.9 * event.strength, 0.25);
      if (event.type === 'scrapFlies') cameraRig.kick(0.7, 0.22);
      if (event.type === 'magnetThrows' || event.type === 'uppercut') cameraRig.kick(1.6, 0.3);
      if (event.type === 'steamBlasts') cameraRig.kick(STEAM_KICK.degrees, STEAM_KICK.seconds);
    }
    for (const event of settings.impactFrames ? events : []) {
      if (event.type === 'mechHurt' || event.type === 'mechBreaks') cameraRig.kick(MECH_SHAKES.hurt, MECH_SHAKES.seconds);
      else if (event.type === 'crownSmashes' && mech && mech.position.distanceTo(event.point) < MECH_SHAKES.reach) cameraRig.kick(MECH_SHAKES.near, MECH_SHAKES.seconds);
    }
    cameraRig.settle(seconds);
    const eyes = player.drawEyes(blend);
    const ride = mech?.ride(blend) ?? null;
    const riding = mech?.occupied ?? false;
    if (!canLockOn(settings) || riding) lockOn.release();
    lockOn.update(seconds, this.sight(eyes), look.x);
    const target = lockOn.place(blend);
    if (target) cameraRig.track(target, eyes, lockOn.grip, seconds);
    else cameraRig.look(look.x, look.y, settings);
    if (talk) {
      const way = talk.person.face.sub(eyes);
      cameraRig.turnTo(Math.atan2(-way.x, -way.z), Math.atan2(way.y, Math.hypot(way.x, way.z)) + TALK_PITCH, seconds);
    }
    // While you get in or out, the view turns to where the mech looks.
    if (mech && stunt) cameraRig.turnTo(mech.yaw, MECH_PITCH, seconds);
    cameraRig.follow(eyes, settings, player.collisionBody, scope);
    if (mech) {
      const { dash, speed, tuning, phase } = mech;
      if (settings.impactFrames) this.speedWarp.update(phase === 'piloted' ? warpAt(speed, tuning.warp) : 0, dash.active, seconds);
      else this.speedWarp.clear();
      cameraRig.board(ride && { eyes: ride, offset: tuning.camera, ground: mech.floor, rush: this.speedWarp.amount }, settings, player.collisionBody);
    }
    const shot = mech && this.pilotCamera.film(mech, stunt, blend);
    if (settings.impactFrames && !paused) cameraRig.shake(impactEffects.shake);
    if (settings.impactFrames && settings.view === 'first') cameraRig.nod(HAMMER_NOD * firstPersonWeapons.effort);
    const filmed = scene && this.film(scene, blend, eyes, settings.impactFrames && !paused);
    if (!scene) this.sceneCamera.rest();
    if (shot) cameraRig.film(shot, eyes, settings.impactFrames && !paused ? impactEffects.shake : 0);

    this.roomView.animate(seconds);
    this.roomView.lightLamps(cameraRig.camera.position);
    // A cut scene shows the whole mech, until the camera is so near on its way back that it would fly through the shoulders.
    const returned = !filmed || (ride !== null && filmed.back > 0 && cameraRig.camera.position.distanceTo(ride) < SHOULDERS);
    const inside = ride !== null && settings.view === 'first' && returned && (shot === null || shot.back > 0.97);
    this.mechView?.update({ events, blend, seconds, player: eyes, inside });
    if (this.field) {
      const from = ride ?? eyes;
      this.roomView.goOutside(from, cameraRig.aimRay().direction, ride && mech ? mech.floor : eyes.y - 2);
      this.nameThePlace(from);
      const walks = mech && mech.phase !== 'away' && mech.position.y < mech.floor + 6;
      this.field.update(seconds, cameraRig.camera.position, walks ? mech.position : null, events);
      const audible = Number(!paused);
      this.combatSounds.weather(this.field.weatherOf('rain') * audible, this.field.weatherOf('sand') * audible);
    }
    this.trialView?.update(seconds);
    this.crowd?.update(events, seconds);
    this.peopleView?.update(seconds, cameraRig.camera.position);
    for (const event of events) if (event.type === 'questStep') hud.showMessage(event.text);
    if (events.some(({ type }) => type === 'trialEnds')) hud.showMessage('The trial is over. Step on the plate to try again');
    this.exitDoor?.update(blend);
    this.drawTrain(blend, paused);
    const drunk = this.level.drinking.share(blend);
    const drink = drunk === null ? null : drinkPose(drunk);
    const { hook } = player;
    const hookSeen = hook.phase === 'stowed' ? null : cameraRig.camera.worldToLocal(hook.drawPosition(blend));
    firstPersonWeapons.wear(player.armor);
    firstPersonWeapons.update(seconds, cameraRig.camera.quaternion, player.velocity.y, hookSeen, drink);
    this.drawPlayer(blend, seconds, drink, settings.view === 'third' && settings.thirdPersonCamera === 'free', stunt);

    const { camera, modelVisible } = cameraRig;
    this.combatView.update({
      events,
      blend,
      seconds,
      cameraRotation: camera.quaternion,
      realSeconds: frameSeconds,
      showStars: settings.impactFrames,
      muzzle: () => (modelVisible ? this.playerModel.muzzle : firstPersonWeapons.muzzle(camera)),
      coinHand: () => (modelVisible ? this.playerModel.coinHand : firstPersonWeapons.coinHand(camera)),
    });
    this.slamView.update(seconds, events);
    this.owlView.update(events, blend, seconds);
    this.steamTrailView.update(seconds);
    this.armorView.update(seconds, events, { dashing: player.dash.active, gliding: player.glide.active, beltCharged: this.level.belt.ready, heartReady: !this.level.heart.used, mirrorsReady: this.level.mirrors.ready, watch: this.level.watch.active ? 'running' : this.level.watch.ready ? 'rest' : 'winding', pressure: combo.height, owlAway: this.level.owl.away, slide: player.sliding ? player.speed : 0, speed: player.velocity.clone().setY(0).length() });
    for (const ghost of this.ghosts) ghost.update(seconds, this.level.cloak.active);
    this.combatSounds.skate(!paused && player.sliding && player.grounded && player.armor.includes('skates') ? player.speed : null);
    this.combatSounds.slowTime(!paused && this.level.watch.active);
    this.combatSounds.glide(!paused && player.glide.active ? player.speed : null);
    this.puzzlesView.update(blend, seconds);
    this.obstaclesView.update(blend, seconds);
    this.enemiesView.update(blend, seconds, camera, this.roomView.sight);
    this.dropsView.update(blend);
    this.shopsView.update(seconds);
    this.portalView.update(seconds);
    const humming = enemies.drones.filter(({ alive }) => alive).map(({ position }) => position);
    const jets = mech && mech.thrust > 0.02 ? { point: mech.position, thrust: mech.thrust } : null;
    this.combatSounds.update(events, camera.position, humming, !paused, mech?.arms.beam ? mech.arms.beam.from : null, jets, Math.max(mech ? quietAt(mech.arms, mech.tuning) : 0, 1 - this.level.pace));

    const scoped = scope.raised >= 1;
    if (events.some((event) => event.type === 'impact' && event.hurt)) hud.showHit();
    if (events.some((event) => event.type === 'shot' || event.type === 'blast' || event.type === 'sawFlies' || event.type === 'bulletFlies' || event.type === 'bombFlies' || event.type === 'steamBlasts' || event.type === 'arrowFlies' || event.type === 'umbrellaBlasts' || event.type === 'scrapFlies' || event.type === 'magnetThrows' || event.type === 'waveFlies')) hud.showShot();
    if (events.some((event) => event.type === 'healed' || event.type === 'heartBeats')) hud.showHealing();
    const { arsenal, battlefield } = combat;
    const focus = this.lookedAt();
    const wielder = { body: player.collisionBody, eyes: player.eyes, aim: cameraRig.aimRay(), mover: player };
    hud.update({
      playing: !paused,
      enemy: this.spotter.update(seconds, focus, player.eyes, riding ? mech?.tuning.range : undefined),
      scene: scene && this.sceneStatus(scene),
      boss: this.bossStatus(),
      lock: target && onScreen(target, camera),
      hook: this.hookState(),
      metresPerSecond: riding && mech ? mech.speed : player.speed,
      health: this.level.health.current,
      maxHealth: this.level.health.max,
      danger: this.level.health.danger(this.playerTuning.lowHealth),
      dash: player.armor.includes('legs') ? { charge: player.dash.charge, ready: player.dash.ready } : null,
      belt: player.armor.includes('belt') ? { charge: this.level.belt.charge, ready: this.level.belt.ready } : null,
      cloak: player.armor.includes('cloak') ? { charge: this.level.cloak.charge, ready: this.level.cloak.ready, active: this.level.cloak.active } : null,
      watch: player.armor.includes('watch') ? { charge: this.level.watch.charge, ready: this.level.watch.ready, active: this.level.watch.active } : null,
      mirrors: player.armor.includes('mirrors') ? { charge: this.level.mirrors.charge, ready: this.level.mirrors.ready } : null,
      engine: player.armor.includes('engine') ? { height: combo.height, bonus: this.level.pressure } : null,
      heart: player.armor.includes('heart') ? { ready: !this.level.heart.used } : null,
      potions: progress.potions,
      mostPotions: this.playerTuning.potions.most,
      safe: battlefield.playerIsSafe,
      usable: this.level.usable,
      callsMech: (this.level.fight?.waitsForMech ?? false) && mech?.phase === 'away',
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
      // The wide ring is easiest to see in front of the sky.
      weaponId: riding ? 'cannon' : arsenal.currentId,
      weapon: arsenal.current.status,
      onEnemy: riding ? focus !== null : arsenal.current.canHit(wielder),
      mech: this.mechStatus(inside),
      trial: this.trialStatus(),
      quests: this.level.people?.active ?? [],
      talk,
      silhouette: this.stage.silhouettes[arsenal.currentId],
      scoped,
    });
    const weaponInView = settings.view === 'first' && !scoped && !scene && !riding;
    screen.showImpactFrame(settings.impactFrames ? impactEffects.frame : 'none');
    const warp = mech?.phase === 'piloted' ? this.speedWarp.seenFrom(camera, mech.velocity) : null;
    // Unpleasant for the same people as impact frames. They only see the line in the world.
    const cut = mech && settings.impactFrames ? realityCutAt(mech.arms.hush, mech.arms.rift, mech.tuning.weapons.dagger.reality.snap, camera) : null;
    screen.draw({ scene: this.scene, camera }, weaponInView ? firstPersonWeapons : undefined, warp, cut);
  }

  private drawTrain(blend: number, paused: boolean): void {
    const { train, needsBrake } = this.level;
    if (!train) return;
    this.trainView?.update(blend, this.cameraRig.camera.position.z);
    this.roomView.passBy(train.drawTravelled(blend), train.drawRemaining(blend));
    this.combatSounds.rolls(paused ? 0 : train.pace);
    if (needsBrake && !this.toldToBrake) this.stage.hud.showMessage('Pull the big brake to stop the train');
    this.toldToBrake = needsBrake;
  }

  private film(scene: BossScene, blend: number, eyes: Vector3, shakes: boolean): CameraPlace | null {
    const { cameraRig, level } = this;
    const boss = level.enemies.bosses.find((each) => each.scene !== null);
    if (!boss) return null;
    const bossAt = boss.drawPosition(blend);
    // When the scene is over, you look at the boss.
    const { x, z } = bossAt.clone().sub(eyes);
    cameraRig.face(Math.atan2(-x, -z));
    const exit = level.puzzles.doors.find(({ data }) => data.arena === 'exit')?.data.at;
    const { mech } = level;
    const you = mech?.occupied ? mech.drawPosition(blend) : level.player.drawPosition(blend);
    const place = this.sceneCamera.film(scene, boss, bossAt, you, exit ? new Vector3(...exit) : null);
    cameraRig.film(place, eyes, shakes ? Math.max(this.impactEffects.shake, boss.quake ?? 0) : 0);
    return place;
  }

  private sceneStatus({ name, age, length }: BossScene): SceneStatus {
    const boss = this.level.enemies.bosses.find((each) => each.scene !== null);
    if (!boss || age >= length - 0.5) return { title: null };
    if (name === 'waking' && age >= boss.titles.name) return { title: boss.tuning.name };
    return { title: name === 'dying' && age >= boss.titles.end ? `${boss.tuning.name} destroyed` : null };
  }

  private sight(eyes: Vector3): Sight {
    const { yaw, pitch } = this.cameraRig;
    return { eyes, yaw, pitch };
  }

  /** `free` is true if the camera turns around the player. */
  private drawPlayer(blend: number, seconds: number, drink: DrinkPose | null, free: boolean, stunt: Stunt | null): void {
    const { cameraRig, playerModel, rope, facing } = this;
    const { player, combat } = this.level;
    const { hook } = player;
    const { sword, rifle, gauntlet, hammer, cannon, saws, chain, revolver, thrower, bombs, wrench, bow, umbrella, lance, magnet, fists, gramophone, currentId } = combat.arsenal;
    const zaps = currentId === 'gauntlet' && (gauntlet.zapping || gauntlet.strikeAge < 0.35);
    const hammers = hammer.progress !== null || hammer.steam !== null || hammer.leap !== null || hammer.landAge < 0.5;
    const blasts = currentId === 'cannon' && (cannon.lastShot.age < 0.5 || cannon.reload !== null);
    const shootsSaws = currentId === 'saws' && saws.shotAge < 0.6;
    const usesRevolver = currentId === 'revolver' && (Math.min(revolver.shotAge, revolver.throwAge) < 0.7 || revolver.reload !== null);
    const shoots = rifle.power !== null || rifle.scoped > 0 || blasts || shootsSaws || usesRevolver;
    const burns = currentId === 'thrower' && (thrower.flaming || thrower.steamAge < 0.6);
    const bombsAway = currentId === 'bombs' && Math.min(bombs.shotAge, bombs.signalAge) < 0.6;
    const works = currentId === 'wrench' && (wrench.progress !== null || wrench.buildAge < 0.7);
    const drawsBow = currentId === 'bow' && (bow.drawing || bow.shotAge < 0.6);
    const usesUmbrella = currentId === 'umbrella' && (umbrella.open || umbrella.progress !== null || umbrella.blastAge < 0.5);
    const drills = currentId === 'lance' && (lance.drilling || lance.rushAge < 0.8);
    const pulls = currentId === 'magnet' && (magnet.held !== null || Math.min(magnet.shotAge, magnet.heapAge) < 0.7);
    const boxes = currentId === 'fists' && Math.min(fists.punchAge, fists.uppercutAge) < 0.8;
    const plays = currentId === 'gramophone' && (gramophone.shotAge < 0.6 || gramophone.tuneAge < 1.8);
    const fights = pulls || boxes || plays || drawsBow || usesUmbrella || drills || sword.progress !== null || sword.blocking || shoots || zaps || hammers || chain.isOut || burns || bombsAway || works;
    const busy = fights || hook.phase !== 'stowed';
    const velocity = player.velocity.clone().setY(0).clampLength(0, player.speed);
    facing.update({ viewYaw: cameraRig.yaw, free, aims: busy, velocity, seconds });
    if (stunt) facing.yaw = stunt.yaw;
    playerModel.group.visible = cameraRig.modelVisible && !this.level.mech?.hidesPilot;
    playerModel.armor.wear(player.armor);
    playerModel.armor.hookIsOut = hook.phase !== 'stowed';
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
      stunt,
    });
    if (hook.phase === 'stowed') {
      rope.update(seconds, null);
      return;
    }
    const hookPosition = hook.drawPosition(blend);
    playerModel.reachFor(hookPosition);
    const from = cameraRig.modelVisible
      ? playerModel.armor.ropeStart
      : this.firstPersonWeapons.ropeStart(cameraRig.camera);
    rope.update(seconds, { phase: hook.phase, from, to: hookPosition, velocity: hook.velocity });
  }

  /** The hit box of whoever you are locked on to, or else of whatever is under the crosshair. */
  private lookedAt(): Pick<HitShape, 'center'> | null {
    const { lockOn, cameraRig, level } = this;
    if (lockOn.target) return lockOn.target.hitBox;
    const { player, enemies, combat } = level;
    const isAlive = (hitBox: HitShape) => (enemies.machineAt(hitBox) ?? combat.targets.find((target) => target.hitBox === hitBox))?.alive !== false;
    const { mech } = level;
    const [from, range] = mech?.occupied ? [mech.chest, mech.tuning.range] : [player.eyes, SPOT_RANGE];
    const seen = crosshairHit(level.physics, cameraRig.aimRay(), from, range, player.collisionBody, 'enemies', isAlive)?.hitBox;
    // Every part of a big enemy counts as the whole one.
    return (seen && enemies.machineAt(seen)?.hitBox) ?? seen ?? null;
  }

  private mechStatus(inside: boolean): MechStatus | null {
    const { mech } = this.level;
    if (!mech?.occupied) return null;
    const { arms, tuning, phase, flying, dash } = mech;
    const driven = phase === 'piloted';
    return { name: tuning.name, arms: { left: arms.status('left'), right: arms.status('right') }, inside, driven, flying, canFly: mech.canFly, dagger: arms.hasDagger ? { name: tuning.weapons.dagger.name, out: arms.daggerOut } : null,
      armor: mech.armor && { current: mech.armor.current, max: mech.armor.max, repairs: mech.armor.repairs, mostRepairs: mech.armor.tuning.repairs, share: mech.armor.tuning.repair, sinceHit: mech.armor.sinceHit, sinceRepair: mech.armor.sinceRepair },
      locked: this.level.mechIsLocked, dash: { charge: dash.charge, ready: dash.ready }, signposts: driven ? this.signposts(mech.position) : [] };
  }

  private trialStatus(): TrialStatus | null {
    const { trial, mech } = this.level;
    if (!trial || mech?.phase !== 'piloted') return null;
    const { data, running, wave, waves, left, time, wait, result, record } = trial;
    const [x, , z] = data.plate.at;
    if (!running && Math.hypot(mech.position.x - x, mech.position.z - z) > data.reach) return null;
    return { running, wave, waves, left, time, wait, best: record.best, result };
  }

  /** Where the places around the open field are on the screen, as long as you are not in them. */
  private signposts(from: Vector3): Signpost[] {
    const { field } = this.level.room;
    if (!field) return [];
    const home = { name: 'The open field', at: field.at, radius: field.size[0] * 0.55 };
    const posts = [home, ...field.places].flatMap(({ name, at, radius }) => {
      const distance = Math.hypot(at[0] - from.x, at[2] - from.z);
      const place = distance > radius && onScreen(new Vector3(at[0], at[1] + SIGNPOST_HEIGHT, at[2]), this.cameraRig.camera);
      return place ? [{ name, metres: distance, ...place }] : [];
    });
    return apart(posts);
  }

  /** Says where you are when you get there. */
  private nameThePlace(from: Vector3): void {
    const here = this.level.room.field?.places.find(({ at, radius }) => Math.hypot(at[0] - from.x, at[2] - from.z) < radius && from.y > at[1] - UNDER_PLACE);
    const name = here?.name ?? null;
    if (name && name !== this.place) this.stage.hud.showMessage(name);
    this.place = name;
  }

  private bossStatus(): BossStatus | null {
    const boss = this.level.enemies.bosses.find(({ alive, hunting }) => alive && hunting);
    if (!boss) return null;
    const { health, tuning, secondStage, breaksAt, breaksAgainAt, mind } = boss as Boss;
    return {
      name: tuning.name,
      health: health.current,
      maxHealth: health.max,
      marks: breaksAgainAt === undefined ? [breaksAt] : [breaksAt, breaksAgainAt],
      brokenOpen: secondStage,
      stunned: mind === 'stunned',
    };
  }

  private hookState(): HookState {
    const { player } = this.level;
    if (!player.wearsHook) return 'none';
    if (player.hook.attached) return 'attached';
    if (!player.hook.ready || this.level.drinking.active) return 'busy';
    return player.canHook(this.cameraRig.aimRay()) ? 'ready' : 'out-of-range';
  }
}

/** From 0 to 1: how quiet it is before and while reality is cut. */
function quietAt({ hush, rift }: Pick<MechArms, 'hush' | 'rift'>, { weapons }: MechTuning): number {
  return rift && rift.age < weapons.dagger.reality.snap ? 1 : hush ** 0.5;
}

const blendOf = (blend: number, frozen: boolean) => (frozen ? 1 : blend);

/** Moves the names of far places up, so that they do not cover those of near ones. */
function apart(posts: Signpost[]): Signpost[] {
  const placed: Signpost[] = [];
  for (const post of posts.sort((a, b) => a.metres - b.metres)) {
    const covers = (other: Signpost) => Math.abs(other.x - post.x) < SIGNPOST_SIZE.wide && Math.abs(other.y - post.y) < SIGNPOST_SIZE.high * 0.99;
    for (let other = placed.find(covers); other; other = placed.find(covers)) post.y = other.y - SIGNPOST_SIZE.high;
    placed.push(post);
  }
  return placed;
}

/** Where a point in the world is on the screen, from 0 to 1 across and down. Null if it is behind you. */
function onScreen(point: Vector3, camera: PerspectiveCamera): { x: number; y: number } | null {
  const { x, y, z } = point.clone().project(camera);
  return z < 1 ? { x: (x + 1) / 2, y: (1 - y) / 2 } : null;
}
