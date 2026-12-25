import { Box3, Quaternion, Vector3 } from 'three';
import type { ArsenalTuning } from '../combat/Arsenal';
import { Combat, type TargetsTuning } from '../combat/Combat';
import { Combo } from '../combat/Combo';
import { Health } from '../combat/Health';
import { NO_BUTTONS, type WeaponButtons } from '../combat/Weapon';
import { Enemies, type EnemiesTuning } from '../enemies/Enemies';
import { Obstacles } from '../obstacles/Obstacles';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Drinking } from '../player/Drinking';
import type { GrappleTuning } from '../player/GrapplingHook';
import { PlayerController, type PlayerIntent, type PlayerTuning } from '../player/PlayerController';
import { distanceToPlayer } from '../puzzles/playerReach';
import { Puzzles } from '../puzzles/Puzzles';
import { Drops, type RewardsTuning } from '../rewards/Drops';
import type { Progress } from '../rewards/Progress';
import { STALL_SIZE, type ShopTuning } from '../rewards/Shops';
import { Stands } from '../rewards/stands';
import { WORKBENCH_SIZE } from '../rewards/Workbench';
import { Checkpoints } from '../world/Checkpoints';
import { addRoomColliders } from '../world/roomColliders';
import { centreOf, toVector, type RoomData } from '../world/roomData';
import { SafeZones } from '../world/SafeZones';

export interface LevelTuning {
  playerTuning: PlayerTuning;
  grappleTuning: GrappleTuning;
  arsenalTuning: ArsenalTuning;
  targetsTuning: TargetsTuning;
  enemiesTuning: EnemiesTuning;
  rewardsTuning: RewardsTuning;
  shopTuning: ShopTuning;
}

/** Things that you use with the key for the shop. */
export type Usable = 'shop' | 'workbench';
/** Why you cannot drink: no potion, full health, busy with the hook, or drinking already. */
export type DrinkProblem = 'empty' | 'healthy' | 'hooked' | 'drinking';
/** Why you cannot buy a potion: you carry enough, none are left in this level, or you have too few cogs. */
export type PotionProblem = 'full' | 'soldOut' | 'poor';

/** On the rope, only swinging faster than this many m/s keeps up a combo, or you could just hang there. */
const SWINGING_SPEED = 5;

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
  readonly drinking: Drinking;
  private potionsBought = 0;
  private readonly exit: Box3 | null;
  /** The most health without the secret code. */
  private maxHealth = 0;
  private mostPotions = 0;

  /** `PhysicsWorld.prepare` must have finished. */
  constructor(
    readonly room: RoomData,
    private readonly tuning: LevelTuning,
    /** Goes on from level to level, so restarting this one does not change it. */
    readonly progress: Progress,
  ) {
    const { playerTuning, arsenalTuning, targetsTuning, enemiesTuning } = tuning;
    const { physics } = this;
    this.shops = new Stands(room.shops, STALL_SIZE);
    this.workbenches = new Stands(room.workbenches, WORKBENCH_SIZE);
    for (const box of [...this.shops.boxes, ...this.workbenches.boxes]) {
      physics.addBox(box.getCenter(new Vector3()), box.getSize(new Vector3()), new Quaternion());
    }
    addRoomColliders(room, physics);
    this.player = new PlayerController(playerTuning, tuning.grappleTuning, physics);
    this.health = new Health(playerTuning.maxHealth);
    this.drinking = new Drinking(playerTuning.potions);
    this.combat = new Combat(physics, arsenalTuning, targetsTuning, room.targets, new SafeZones(room.safeZones));
    this.combat.battlefield.player = {
      position: this.player.position,
      takeHit: (damage, push) => {
        this.health.damage(damage);
        this.player.push(push);
      },
    };
    this.combo = new Combo(tuning.rewardsTuning.combo);
    this.combat.battlefield.scorer = this.combo;
    this.puzzles = new Puzzles(room, this.combat.battlefield);
    this.obstacles = new Obstacles(room, this.combat.battlefield);
    this.drops = new Drops(tuning.rewardsTuning.drops, progress, physics, this.combat.events, room.killHeight);
    this.enemies = new Enemies(this.combat, enemiesTuning, room, playerTuning.radius * 2, ({ middle, tuning }) => {
      const { cogs, exp } = tuning.drops;
      this.drops.scatter(middle, { cogs: room.noCogs ? 0 : this.combo.cogsFor(cogs), exp });
      this.health.heal(playerTuning.healPerKill);
    });
    this.player.hook.findCatch = (hitBox) => this.enemies.machineAt(hitBox);
    this.player.hook.onCatch = () => {
      // From there you could do it again and again without any danger.
      if (!this.combat.battlefield.playerIsSafe) this.combo.landed('hookPull');
    };
    this.checkpoints = new Checkpoints(room);
    this.exit = room.exit
      ? new Box3().setFromCenterAndSize(centreOf(room.exit.at, room.exit.size[1]), toVector(room.exit.size))
      : null;
    this.restart();
  }

  /** True once the player is in the light of the exit. */
  get finished(): boolean {
    return this.exit !== null && distanceToPlayer(this.exit, this.player.position) === 0;
  }

  /** What the player can use here. If both are near, it is the one that is nearer. */
  get usable(): Usable | null {
    if (!this.canChangeWeapons) return null;
    const [shop, workbench] = [this.shops, this.workbenches].map((stands) => stands.distanceTo(this.player.position));
    if (Math.min(shop, workbench) > this.tuning.shopTuning.reach) return null;
    return shop <= workbench ? 'shop' : 'workbench';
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
    if (drinking.active) return 'drinking';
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

  /** Gives the player this much health and damage until the level starts again. */
  strengthen(health: number, damage: number): void {
    this.health.refill(health);
    this.combat.battlefield.playerDamage = damage;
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
    this.combat.reset();
    this.combo.reset();
    this.puzzles.reset();
    this.obstacles.reset();
    this.enemies.reset();
    this.drops.clear();
    this.drinking.stop();
    this.potionsBought = 0;
    this.player.teleport(this.checkpoints.spawn);
  }

  step(dt: number, intent: PlayerIntent, buttons: WeaponButtons): void {
    const { player, combat } = this;
    const handsBusy = this.drinking.active;
    player.step(dt, handsBusy ? { ...intent, hookFire: false, hookReel: false } : intent);
    this.combo.step(dt);
    if (this.movesQuickly) this.combo.holdOn();
    if (player.slammed) combat.battlefield.slam(player.position, this.tuning.playerTuning.slam);
    if (player.doubleJumps) combat.events.emit({ type: 'doubleJumps', point: player.position.clone() });
    if (player.dash.started) combat.events.emit({ type: 'dashes', point: player.position.clone() });
    this.obstacles.step(dt, player);
    this.enemies.step(dt, { chest: player.chest, velocity: player.velocity });
    player.hook.stayOnCatch();
    this.puzzles.step(dt, player.position);
    const wielder = { body: player.collisionBody, eyes: player.eyes, aim: intent.aim, mover: player };
    combat.step(dt, handsBusy ? NO_BUTTONS : buttons, wielder, player.position);
    if (this.drinking.step(dt) && !this.lost) this.finishPotion();
    this.drops.step(dt, player.chest);
    // Nothing is lost by hurrying on.
    if (this.finished) this.drops.takeAll();

    const respawnAt = this.checkpoints.update(player.position);
    if (respawnAt) this.fallIntoPit(respawnAt);
  }

  dispose(): void {
    this.physics.dispose();
  }

  /** The kinds of movement that keep a combo from dropping. */
  private get movesQuickly(): boolean {
    const { sliding, kicksWall, hook, velocity } = this.player;
    return sliding || kicksWall || (hook.carriesYou && velocity.length() > SWINGING_SPEED);
  }

  private finishPotion(): void {
    this.progress.potions--;
    this.health.heal(this.tuning.playerTuning.potions.heal);
    this.combat.events.emit({ type: 'healed' });
  }

  private fallIntoPit(respawnAt: Vector3): void {
    this.health.damage(this.tuning.playerTuning.pitDamage);
    this.player.teleport(respawnAt);
    this.combat.arsenal.hammer.endLeap();
  }
}
