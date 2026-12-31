import { MathUtils, Quaternion, Vector3 } from 'three';
import type { ArsenalTuning } from '../combat/Arsenal';
import { Combat, type TargetsTuning } from '../combat/Combat';
import { Combo } from '../combat/Combo';
import { Health } from '../combat/Health';
import { ClockworkOwl } from '../combat/ClockworkOwl';
import { MirrorPlates } from '../combat/MirrorPlates';
import { SteamTrail } from '../combat/SteamTrail';
import { Ram } from '../combat/Ram';
import { ShockBelt } from '../combat/ShockBelt';
import { NO_BUTTONS, type WeaponButtons } from '../combat/Weapon';
import type { Strength } from '../core/SecretCode';
import type { BossScene, SceneName } from '../enemies/bossScenes';
import { Enemies, type EnemiesTuning } from '../enemies/Enemies';
import { Ground } from '../mech/Ground';
import { Mech } from '../mech/Mech';
import { Trial } from '../mech/Trial';
import type { RepairProblem } from '../mech/MechArmor';
import type { MechTuning } from '../mech/tuning';
import { People } from '../people/People';
import type { Quests } from '../people/Quests';
import { Obstacles } from '../obstacles/Obstacles';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Cloak } from '../player/Cloak';
import { SlowWatch } from '../player/SlowWatch';
import { Drinking } from '../player/Drinking';
import type { GrappleTuning } from '../player/GrapplingHook';
import { PlayerController, type PlayerIntent, type PlayerTuning } from '../player/PlayerController';
import { SpareHeart } from '../player/SpareHeart';
import { Puzzles } from '../puzzles/Puzzles';
import { Drops, type RewardsTuning } from '../rewards/Drops';
import type { Progress } from '../rewards/Progress';
import { STALL_SIZE, type ShopTuning } from '../rewards/Shops';
import { Stands } from '../rewards/stands';
import { WORKBENCH_SIZE } from '../rewards/Workbench';
import { Checkpoints } from '../world/Checkpoints';
import { drownsOrBurns } from '../world/hot';
import { addRoomColliders } from '../world/roomColliders';
import { toVector, type PortalData, type RoomData, type Triple } from '../world/roomData';
import { SafeZones } from '../world/SafeZones';
import { BossFight } from './BossFight';
import { ExitDoor } from './ExitDoor';
import { Train } from './Train';

export interface LevelTuning {
  playerTuning: PlayerTuning;
  grappleTuning: GrappleTuning;
  arsenalTuning: ArsenalTuning;
  targetsTuning: TargetsTuning;
  enemiesTuning: EnemiesTuning;
  rewardsTuning: RewardsTuning;
  shopTuning: ShopTuning;
  /** Only needed for a room with an open field. */
  mechTuning?: MechTuning;
}

/** Things that you use with the key for the shop. */
export type Usable = 'shop' | 'workbench' | 'mechShop' | 'portal' | 'mech' | 'person';
/** Why you cannot drink: no potion, full health, busy with the hook, or drinking already. */
export type DrinkProblem = 'empty' | 'healthy' | 'hooked' | 'drinking';
/** Why you cannot buy a potion: you carry enough, none are left in this level, or you have too few cogs. */
export type PotionProblem = 'full' | 'soldOut' | 'poor';

/** Width, height and depth of a portal that is not turned. A part of it is in the wall. */
export const PORTAL_SIZE: Triple = [4.8, 5.4, 0.9];
/** What is solid of somebody you can talk to. */
const PERSON_SIZE = [0.6, 1.8, 0.6] as const;
/** On the rope, only swinging faster than this many m/s keeps up a combo, or you could just hang there. */
const SWINGING_SPEED = 5;
/** A key that you still press from the fight must not skip a cut scene. */
const SCENE_SECONDS_BEFORE_SKIP = 0.5;
/** At this distance from its light you want to use the exit, in metres. */
const EXIT_NEAR = 4;
/** In a cut scene the mech is at least this far away from the last boss, and this near to the middle, in metres. */
const SCENE_ROOM = 40;
const SCENE_EDGE = 105;
/** What you do in a cut scene: nothing. */
const WATCHING = { forward: 0, right: 0, sprint: false, slowdown: 0, crouch: false, jump: false, rise: false, dash: false, cloak: false, watch: false, hookFire: false, hookReel: false };

/** One room while it is played: all of its rules together. Has no graphics, so tests can run it directly. */
export class Level {
  readonly physics = new PhysicsWorld();
  readonly player: PlayerController;
  readonly health: Health;
  readonly combat: Combat;
  readonly combo: Combo;
  readonly puzzles: Puzzles;
  readonly obstacles: Obstacles;
  readonly enemies: Enemies;
  readonly drops: Drops;
  readonly checkpoints: Checkpoints;
  readonly shops: Stands;
  readonly workbenches: Stands;
  /** Where you buy weapons for the mech. */
  readonly mechShops: Stands;
  /** They take you to other places in the sandbox. */
  readonly portals: Stands<PortalData>;
  readonly drinking: Drinking;
  readonly belt: ShockBelt;
  readonly ram: Ram;
  readonly heart: SpareHeart;
  readonly cloak: Cloak;
  readonly watch: SlowWatch;
  readonly mirrors: MirrorPlates;
  readonly owl: ClockworkOwl;
  readonly steamTrail: SteamTrail;
  /** Null in levels without a boss. */
  readonly fight: BossFight | null;
  /** Null in levels that do not move. */
  readonly train: Train | null;
  /** The door to the next level. Null in rooms that go on forever. */
  readonly exit: ExitDoor | null;
  /** The giant mech that you can call. Null in rooms without an open field. */
  readonly mech: Mech | null;
  /** The fight against the clock in the colosseum. Null in rooms without an open field. */
  readonly trial: Trial | null;
  /** Those you can talk to. Null in rooms where nobody is. */
  readonly people: People | null;
  /** Seconds since the mech was destroyed. Then it gets up, and the stage of the fight begins again. */
  mechDownFor: number | null = null;
  private lastScene: SceneName | null = null;
  private potionsBought = 0;
  /** The most health without the secret code. */
  private maxHealth = 0;
  private mostPotions = 0;
  /** The place of the combo rank in the last step. */
  private lastHeight = 0;

  /** `PhysicsWorld.prepare` must have finished. */
  constructor(
    readonly room: RoomData,
    private readonly tuning: LevelTuning,
    /** Goes on from level to level, so restarting this one does not change it. */
    readonly progress: Progress,
    /** Without them nobody is there to talk to. */
    quests: Quests | null = null,
  ) {
    const { playerTuning, arsenalTuning, targetsTuning, enemiesTuning } = tuning;
    const { physics } = this;
    this.shops = new Stands(room.shops, STALL_SIZE);
    this.workbenches = new Stands(room.workbenches, WORKBENCH_SIZE);
    this.mechShops = new Stands(room.mechShops, STALL_SIZE);
    this.portals = new Stands(room.portals, PORTAL_SIZE);
    for (const box of [...this.shops.boxes, ...this.workbenches.boxes, ...this.mechShops.boxes, ...this.portals.boxes]) {
      physics.addBox(box.getCenter(new Vector3()), box.getSize(new Vector3()), new Quaternion());
    }
    addRoomColliders(room, physics);
    this.player = new PlayerController(playerTuning, tuning.grappleTuning, physics);
    this.health = new Health(playerTuning.maxHealth);
    this.drinking = new Drinking(playerTuning.potions);
    this.combat = new Combat(physics, arsenalTuning, targetsTuning, room.targets, new SafeZones(room.safeZones));
    const { player } = this;
    const strength = () => this.strength;
    this.combat.battlefield.player = {
      position: player.position,
      get strength() {
        return strength();
      },
      takeHit: (damage, push) => {
        this.hurt(damage);
        player.push(push);
      },
    };
    this.belt = new ShockBelt(playerTuning.armor.belt, this.combat.battlefield);
    this.ram = new Ram(playerTuning.armor.ram, this.combat.battlefield);
    this.heart = new SpareHeart(playerTuning.armor.heart);
    this.cloak = new Cloak(playerTuning.armor.cloak);
    this.watch = new SlowWatch(playerTuning.armor.watch);
    this.owl = new ClockworkOwl(playerTuning.armor.owl, this.combat.battlefield);
    this.steamTrail = new SteamTrail(playerTuning.armor.skates, this.combat.battlefield);
    this.mirrors = new MirrorPlates(playerTuning.armor.mirrors, this.combat.battlefield, this.combat.bolts);
    this.combat.battlefield.reflect = (damage, point, from) => player.armor.includes('mirrors') && !this.mech?.occupied && this.mirrors.reflect(damage, point, from);
    this.combat.battlefield.onHurtByEnemy = () => this.belt.feel();
    // In the mech nothing can hurt you.
    this.combat.battlefield.truce = () => this.scene !== null || (this.mech?.occupied ?? false);
    this.combo = new Combo(tuning.rewardsTuning.combo);
    this.combat.battlefield.scorer = this.combo;
    this.fight = room.arena ? new BossFight(room.arena) : null;
    this.train = room.train ? new Train(room.train, this.combat.events, stationEdgeOf(room)) : null;
    this.puzzles = new Puzzles(room, this.combat.battlefield, this.fight, this.train);
    this.obstacles = new Obstacles(room, this.combat.battlefield, this.train);
    this.drops = new Drops(tuning.rewardsTuning.drops, progress, physics, this.combat.events, room.killHeight);
    this.enemies = new Enemies(this.combat, enemiesTuning, room, playerTuning.radius * 2, ({ middle, tuning }) => {
      const { cogs, exp } = tuning.drops;
      this.drops.scatter(middle, { cogs: room.noCogs ? 0 : this.combo.cogsFor(cogs), exp });
      this.health.heal(playerTuning.healPerKill);
    }, this.obstacles.dials);
    this.fight?.setBosses(this.enemies.bosses);
    this.player.hook.findCatch = (hitBox) => this.enemies.machineAt(hitBox);
    this.combat.arsenal.findCatch = this.player.hook.findCatch;
    this.player.hook.onCatch = () => {
      // From there you could do it again and again without any danger.
      if (!this.combat.battlefield.playerIsSafe) this.combo.landed('hookPull');
    };
    this.checkpoints = new Checkpoints(room);
    const { mechTuning } = tuning;
    this.mech = room.field && mechTuning ? new Mech(mechTuning, this.combat.battlefield, new Ground(room.field, physics, mechTuning.bodyRadius)) : null;
    this.trial = room.field?.trial && this.mech ? new Trial(room.field.trial, this.combat.targets, this.combat.events) : null;
    const { mech, trial, combat } = this;
    if (mech && room.arena?.mech) {
      mech.makeVulnerable();
      combat.battlefield.giant = {
        position: mech.position,
        velocity: mech.velocity,
        get chest() {
          return mech.chest;
        },
        get down() {
          return mech.down;
        },
        takeHit: (damage, push) => this.scene === null && mech.takeHit(damage, push),
      };
    }
    this.people = quests && room.people.length > 0 ? new People(room, quests, { player, mech, trial, targets: combat.targets, events: combat.events }) : null;
    // You cannot walk through them.
    for (const { position, data } of this.people?.everyone ?? []) {
      const height = PERSON_SIZE[1] * (data.look.size ?? 1);
      physics.addBox(position.clone().setY(position.y + height / 2), new Vector3(PERSON_SIZE[0], height, PERSON_SIZE[2]), new Quaternion());
    }
    this.exit = room.exit ? new ExitDoor(room.exit, physics, this.combat.events, () => (this.fight?.won ?? true) && (this.train?.arrived ?? true)) : null;
    this.restart();
  }

  /** True once the player is in the light behind the exit door, and the boss is destroyed or the train has stopped if there is one. */
  get finished(): boolean {
    return this.exit?.isEntered(this.player.position) ?? false;
  }

  /** True at the exit of a train that nobody has stopped yet. */
  get needsBrake(): boolean {
    const { train, exit, player } = this;
    return train?.journey === 'rolling' && exit !== null && player.position.distanceTo(toVector(exit.data.at)) < EXIT_NEAR;
  }

  /** The cut scene that goes on now. Until it ends, you cannot do anything, and nothing hurts you. */
  get scene(): BossScene | null {
    // Asked for before the enemies exist.
    return this.enemies?.bosses.find(({ scene }) => scene !== null)?.scene ?? null;
  }

  skipScene(): void {
    if ((this.scene?.age ?? 0) < SCENE_SECONDS_BEFORE_SKIP) return;
    for (const boss of this.enemies.bosses) boss.skipScene();
  }

  /** What the player can use here. If both are near, it is the one that is nearer. */
  get usable(): Usable | null {
    if (this.mech?.occupied || this.people?.talk) return null;
    // The mech can be entered from further away, so whoever is next to you comes first.
    if (this.people?.near(this.player.position)) return 'person';
    if (this.mech?.canBoard(this.player.position)) return 'mech';
    if (!this.canChangeWeapons) return null;
    const stands = { shop: this.shops, workbench: this.workbenches, mechShop: this.mechShops, portal: this.portals };
    const [nearest] = (Object.keys(stands) as (keyof typeof stands)[])
      .map((kind) => ({ kind, distance: stands[kind].distanceTo(this.player.position) }))
      .sort((a, b) => a.distance - b.distance);
    return nearest.distance > this.tuning.shopTuning.reach ? null : nearest.kind;
  }

  /** True while you must not get out of the mech, because the last boss would step on you. */
  get mechIsLocked(): boolean {
    return this.room.arena?.mech !== undefined && this.fight !== null && this.fight.awake && !this.fight.won;
  }

  /** Repairs the mech in the last arena. Returns why not if that is impossible now. */
  repairMech(): RepairProblem | null {
    const { mech } = this;
    if (!mech?.armor || mech.phase !== 'piloted') return 'whole';
    const problem = mech.armor.repair();
    if (!problem) this.combat.events.emit({ type: 'mechRepairs', point: mech.chest });
    return problem;
  }

  /** Which weapons you carry and what you wear can only change where nothing can hurt you. */
  get canChangeWeapons(): boolean {
    return this.combat.battlefield.playerIsSafe;
  }

  get lost(): boolean {
    return this.health.empty;
  }

  /** Opens a potion. Returns why not if that is impossible now. */
  drink(): DrinkProblem | null {
    const { drinking, health, player } = this;
    if (drinking.active || this.mech?.occupied) return 'drinking';
    if (this.progress.potions === 0) return 'empty';
    if (health.current >= health.max) return 'healthy';
    // The hand that drinks is the one on the rope.
    if (player.hook.phase === 'attached' || player.hook.phase === 'flying') return 'hooked';
    drinking.start();
    this.combat.arsenal.lower();
    this.combat.events.emit({ type: 'drinks' });
    return null;
  }

  /** In a room without cogs, potions are free, and there are always more. */
  get potionsLeft(): number {
    return this.room.noCogs ? Infinity : this.tuning.shopTuning.potion.perLevel - this.potionsBought;
  }

  /** Why the shop does not sell you a potion now, or null if it does. */
  get potionProblem(): PotionProblem | null {
    const { playerTuning, shopTuning } = this.tuning;
    if (this.progress.potions >= playerTuning.potions.most) return 'full';
    if (this.potionsLeft <= 0) return 'soldOut';
    return this.room.noCogs || this.progress.cogs >= shopTuning.potion.price ? null : 'poor';
  }

  /** Returns why not if that is impossible now. */
  buyPotion(): PotionProblem | null {
    const problem = this.potionProblem;
    if (problem) return problem;
    if (!this.room.noCogs) this.progress.spend(this.tuning.shopTuning.potion.price);
    this.progress.potions++;
    this.potionsBought++;
    return null;
  }

  /** Gives the player this much health, damage and attack speed until the level starts again. */
  strengthen({ health, damage, attackSpeed, mechDamage }: Strength): void {
    this.health.refill(health);
    this.combat.battlefield.playerDamage = damage;
    this.combat.battlefield.attackSpeed = attackSpeed;
    this.combat.battlefield.mechDamage = mechDamage;
  }

  /** Call after an upgrade changed the tuning. Everything else reads it in every step. */
  applyUpgrade(): void {
    const { maxHealth, potions } = this.tuning.playerTuning;
    this.health.grow(maxHealth - this.maxHealth);
    this.maxHealth = maxHealth;
    // A new place for a potion comes with a potion in it.
    this.progress.potions += potions.most - this.mostPotions;
    this.mostPotions = potions.most;
  }

  restart(): void {
    this.checkpoints.reset();
    this.maxHealth = this.tuning.playerTuning.maxHealth;
    this.mostPotions = this.tuning.playerTuning.potions.most;
    this.health.refill(this.maxHealth);
    this.combat.battlefield.playerDamage = null;
    this.combat.battlefield.attackSpeed = 1;
    this.combat.battlefield.mechDamage = null;
    this.combat.reset();
    this.belt.reset();
    this.ram.reset();
    this.heart.reset();
    this.cloak.reset();
    this.watch.reset();
    this.mirrors.reset();
    this.owl.reset();
    this.steamTrail.reset();
    this.slowDown();
    this.combat.battlefield.playerIsHidden = false;
    this.combo.reset();
    this.enemies.reset();
    this.fight?.reset();
    this.train?.reset();
    this.puzzles.reset();
    this.exit?.reset();
    this.obstacles.reset();
    this.mech?.reset();
    this.trial?.reset();
    this.people?.reset();
    this.mechDownFor = null;
    this.lastScene = null;
    this.drops.clear();
    for (const { at, cogs } of this.room.cogPiles) this.drops.hide(toVector(at), cogs);
    this.drinking.stop();
    this.potionsBought = 0;
    this.player.teleport(this.checkpoints.spawn);
  }

  /** Puts you somewhere else in this room, as after a walk. A fall brings you back there. */
  arriveAt(place: Vector3): void {
    this.combat.arsenal.interrupt();
    this.combat.arsenal.letGo();
    this.player.teleport(place);
    this.checkpoints.moveTo(place);
  }

  /** Gets into the mech at whose feet you are. */
  board(): void {
    const { mech, player, combat } = this;
    if (!mech?.canBoard(player.position)) return;
    this.drinking.stop();
    combat.arsenal.interrupt();
    mech.board(player.position);
  }

  /** How fast time passes. It is only below 1 for a moment in a cut scene. */
  get pace(): number {
    return this.enemies.bosses.find(({ scene }) => scene !== null)?.sceneSpeed ?? 1;
  }

  step(realSeconds: number, wanted: PlayerIntent, buttons: WeaponButtons): void {
    const dt = realSeconds * this.pace;
    const { player, combat, mech } = this;
    const idle = this.scene !== null || (mech?.down ?? false);
    const arms = { left: buttons.attack && !idle, right: buttons.secondary && !idle };
    // In the last fight you stay on the sand, and jump.
    if (mech) mech.canFly = !this.mechIsLocked;
    mech?.step(dt, idle ? { ...wanted, ...WATCHING } : wanted, arms, player.collisionBody);
    if (mech) this.trial?.step(dt, mech);
    // The mech takes over everything that your own hands and legs do.
    const riding = mech?.occupied ?? false;
    const watching = this.scene !== null || riding || (this.people?.talk ?? null) !== null;
    const intent = watching ? { ...wanted, ...WATCHING } : wanted;
    const handsBusy = this.drinking.active || watching;
    if (mech && riding) player.teleport(mech.seat);
    else player.step(dt, handsBusy ? { ...intent, hookFire: false, hookReel: false } : intent);
    // A combo waits for you.
    if (!watching) this.combo.step(dt);
    if (this.movesQuickly) this.combo.holdOn();
    if (player.slammed) this.slam();
    if (player.doubleJumps) combat.events.emit({ type: 'doubleJumps', point: player.position.clone() });
    if (player.dash.started) combat.events.emit({ type: 'dashes', point: player.position.clone() });
    if (player.glide.opened) combat.events.emit({ type: 'wingsOpen', point: player.position.clone() });
    const attacks = this.ramOthers(dt, riding) || player.slammed || (!handsBusy && this.isAttack(buttons));
    this.hide(dt, intent.cloak ?? false, attacks, riding);
    this.stopTime(dt, intent.watch ?? false, riding);
    this.mirrors.step(dt, player.armor.includes('mirrors'));
    this.buildPressure();
    this.steamTrail.step(dt, player.armor.includes('skates') && player.sliding && player.grounded && !riding, player.position);
    this.owl.step(dt, player.armor.includes('owl') && !riding, shoulderOf(player.position, wanted.aim.direction, player.crouched));
    this.heart.step(dt);
    this.train?.step(dt, player.position, this.brakePulled);
    this.obstacles.step(dt, player);
    if (this.fight?.step(player.position, mech?.phase === 'piloted')) this.checkpoints.moveTo(this.fight.start);
    const giant = riding ? combat.battlefield.giant : null;
    this.enemies.step(dt, { chest: giant?.chest ?? player.chest, velocity: giant?.velocity ?? player.velocity, ahead: wanted.aim.direction });
    if (this.room.arena?.mech) this.directMech(dt, this.room.arena.mech);
    this.belt.step(dt, player.armor.includes('belt') && !riding, player.chest);
    player.hook.stayOnCatch();
    this.puzzles.step(dt, player.position);
    this.exit?.step(dt, player);
    this.people?.step(dt);
    const wielder = { body: player.collisionBody, eyes: player.eyes, aim: intent.aim, mover: player };
    combat.step(dt, handsBusy ? NO_BUTTONS : buttons, wielder, player.position);
    if (this.drinking.step(dt) && !this.lost) this.finishPotion();
    this.drops.step(dt, player.chest);
    // Nothing is lost by hurrying on.
    if (this.finished) this.drops.takeAll();

    const lost = this.train?.isLeftBehind(player.position) || drownsOrBurns(this.room.field?.hot ?? [], player.position);
    const respawnAt = this.checkpoints.update(player.position, !riding && lost);
    if (respawnAt) this.fallIntoPit(respawnAt);
    // A shot that you were powering up must not go off.
    if (!watching && this.scene) combat.arsenal.interrupt();
  }

  dispose(): void {
    this.physics.dispose();
  }


  /** In the last arena: the mech takes its place in the cut scenes, and gets up again when it was destroyed. */
  private directMech(dt: number, start: { at: Triple; turn: number }): void {
    const { mech } = this;
    const [boss] = this.enemies.bosses;
    if (!mech || !boss) return;
    const [place, yaw] = [toVector(start.at), MathUtils.degToRad(start.turn)];
    const scene = boss.scene;
    if (scene && scene.name !== this.lastScene && mech.phase === 'piloted') {
      this.mechDownFor = null;
      const way = mech.position.clone().sub(boss.position).setY(0);
      const { name } = scene;
      // The first and the last scene are always at the same place. In the others it only makes room.
      if (name === 'waking' || name === 'dying') mech.placeAt(place, yaw);
      else if (way.length() < SCENE_ROOM) mech.placeAt(roomFor(boss.position, way), Math.atan2(way.x, way.z));
    }
    if (this.lastScene === 'dying' && !scene && mech.phase === 'piloted') mech.endFinish(boss.position, place);
    this.lastScene = scene?.name ?? null;
    if (scene?.name === 'dying' && mech.phase === 'piloted') mech.finishOff(scene.age, boss.position, place);
    if (!mech.down) return;
    this.mechDownFor = (this.mechDownFor ?? 0) + dt;
    if (this.mechDownFor < mech.tuning.armor.downTime) return;
    this.mechDownFor = null;
    mech.getUp(place, yaw);
    boss.retry?.();
  }

  /** The kinds of movement that keep a combo from dropping. */
  private get movesQuickly(): boolean {
    const { sliding, kicksWall, hook, velocity } = this.player;
    return sliding || kicksWall || (hook.carriesYou && velocity.length() > SWINGING_SPEED);
  }

  private get brakePulled(): boolean {
    return this.puzzles.switches.some(({ name, on }) => on && name === this.room.train?.brake);
  }

  /** Asked right after a fall, before you are put back. */
  private get isOverWater(): boolean {
    const { x, y, z } = this.player.position;
    return this.room.water.some(({ at, size }) => y < at[1] && Math.abs(x - at[0]) < size[0] / 2 && Math.abs(z - at[2]) < size[1] / 2);
  }

  private finishPotion(): void {
    this.progress.potions--;
    this.health.heal(this.tuning.playerTuning.potions.heal);
    this.combat.events.emit({ type: 'healed' });
  }

  /** Everything that costs the player health goes through here. The chest plate stops a part of it. */
  private hurt(damage: number): void {
    if (this.mech?.occupied) return;
    if (this.scene) return;
    if (this.heart.protects) return;
    const { health, player, heart } = this;
    const { chest } = this.tuning.playerTuning.armor;
    health.damage(player.armor.includes('chest') ? damage * chest.damageTaken : damage);
    if (!health.empty) return;
    const rest = heart.beat(player.armor.includes('heart'));
    if (rest === null) return;
    health.revive(rest);
    this.combat.events.emit({ type: 'heartBeats', point: player.chest });
  }

  /** The ram shoulders. Swinging on the rope or sliding is not running. */
  private ramOthers(dt: number, riding: boolean): boolean {
    const { player } = this;
    const runs = !player.sliding && !player.crouched && !player.hook.carriesYou;
    const charging = player.armor.includes('ram') && !riding && (player.dash.active || runs);
    return this.ram.step(dt, charging && !this.combat.battlefield.playerIsSafe, player.chest, player.velocity);
  }

  /** The second button of the sword and of the rifle only blocks and looks. Everything else is an attack. */
  private isAttack({ attack, secondary }: WeaponButtons): boolean {
    const { currentId } = this.combat.arsenal;
    return attack || (secondary && currentId !== 'sword' && currentId !== 'rifle' && currentId !== 'umbrella');
  }

  private hide(dt: number, wanted: boolean, attacks: boolean, riding: boolean): void {
    const { cloak, player, combat } = this;
    const change = cloak.step(dt, { wanted, usable: player.armor.includes('cloak') && !riding, attacks });
    combat.battlefield.playerIsHidden = cloak.active;
    if (change === 'ready') combat.events.emit({ type: 'cloakReady' });
    else if (change) combat.events.emit({ type: change === 'closes' ? 'cloakCloses' : 'cloakOpens', point: player.chest });
  }

  /** You hit the floor on purpose. With the anvil boots, it counts how far you fell. */
  private slam(): void {
    const { player, combat } = this;
    const { slam, armor } = this.tuning.playerTuning;
    if (!player.armor.includes('anvil')) {
      combat.battlefield.slam(player.position, slam);
      return;
    }
    const { heights, damage, radius, push } = armor.anvil;
    const strength = MathUtils.clamp(MathUtils.inverseLerp(heights[0], heights[1], player.slamHeight), 0, 1);
    const grown = ([least, most]: [number, number]) => MathUtils.lerp(least, most, strength);
    combat.battlefield.slam(player.position, { damage: grown(damage), radius: grown(radius), push: grown(push) });
    combat.events.emit({ type: 'anvilLands', point: player.position.clone(), strength });
  }

  private stopTime(dt: number, wanted: boolean, riding: boolean): void {
    const { watch, player, combat } = this;
    const change = watch.step(dt, wanted, player.armor.includes('watch') && !riding);
    this.slowDown();
    if (change === 'ready') combat.events.emit({ type: 'watchReady' });
    else if (change) combat.events.emit({ type: change === 'starts' ? 'watchStarts' : 'watchEnds', point: player.chest });
  }

  /** Cut scenes keep their time. */
  private slowDown(): void {
    const { pace, bossPace } = this.tuning.playerTuning.armor.watch;
    const slow = this.watch.active && this.scene === null;
    this.enemies.pace = { others: slow ? pace : 1, bosses: slow ? bossPace : 1 };
    this.combat.bolts.enemyPace = slow ? pace : 1;
  }

  /** How many times as much damage all of your attacks do, because of what you wear. */
  private get strength(): number {
    const { armor } = this.player;
    const { gloves } = this.tuning.playerTuning.armor;
    return (armor.includes('gloves') ? gloves.damage : 1) * (1 + this.pressure);
  }

  /** The share of extra damage that the pressure engine gives you now. 0 without it. */
  get pressure(): number {
    const { engine } = this.tuning.playerTuning.armor;
    return this.player.armor.includes('engine') ? MathUtils.lerp(engine.bonus[0], engine.bonus[1], this.combo.height) : 0;
  }

  private buildPressure(): void {
    const { height } = this.combo;
    if (height > this.lastHeight && this.player.armor.includes('engine')) this.combat.events.emit({ type: 'pressureRises', point: this.player.chest, height });
    this.lastHeight = height;
  }

  private fallIntoPit(respawnAt: Vector3): void {
    this.hurt(this.tuning.playerTuning.pitDamage);
    if (this.isOverWater) this.combat.events.emit({ type: 'splashes' });
    this.player.teleport(respawnAt);
    this.combat.arsenal.letGo();
  }
}

/** A place for the mech at some distance from the boss, on the side where there is more space if it is at the edge. */
function roomFor(boss: Vector3, way: Vector3): Vector3 {
  const out = way.lengthSq() < 1 ? new Vector3(0, 0, 1) : way.clone().normalize();
  const place = boss.clone().addScaledVector(out, SCENE_ROOM);
  return place.setY(0).length() < SCENE_EDGE ? place : boss.clone().addScaledVector(boss.clone().setY(0).normalize(), -SCENE_ROOM);
}

/** The end of the station that a train gets to first. */
function stationEdgeOf({ boxes }: RoomData): number {
  return Math.max(-Infinity, ...boxes.filter(({ station }) => station).map(({ at, size }) => at[2] + size[2] / 2));
}

/** Where the clockwork owl sits, in metres: above the feet, and to the left. */
const SHOULDER = { up: 1.62, crouched: 1, left: 0.32 };

function shoulderOf(feet: Vector3, looking: Vector3, crouched: boolean): Vector3 {
  const ahead = looking.clone().setY(0).normalize();
  return feet.clone().add(new Vector3(ahead.z * SHOULDER.left, crouched ? SHOULDER.crouched : SHOULDER.up, -ahead.x * SHOULDER.left));
}
