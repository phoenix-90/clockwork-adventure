import { Vector3 } from 'three';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { CrownAttack, CrownEngine } from '../src/enemies/CrownEngine';
import { Level } from '../src/level/Level';
import type { Mech, PilotIntent } from '../src/mech/Mech';
import { Progress } from '../src/rewards/Progress';
import { readAsset, readRoom } from './rooms';

type Tuning = ConstructorParameters<typeof Level>[1];
type Move = Partial<Omit<PilotIntent, 'aim'>>;

const rewardsTuning = readAsset<Tuning['rewardsTuning'] & { levels: ConstructorParameters<typeof Progress>[0] }>('data/rewards.json');
export const colosseumTuning: Tuning = {
  playerTuning: readAsset('data/player.json'),
  grappleTuning: readAsset('data/grapple.json'),
  arsenalTuning: readAsset('data/weapons.json'),
  enemiesTuning: readAsset('data/enemies.json'),
  rewardsTuning,
  shopTuning: readAsset('data/shop.json'),
  mechTuning: readAsset('data/mech.json'),
  targetsTuning: {},
};
export const colosseum = readRoom('colosseum');
const { arena } = colosseum;

/** Plays the last level without a picture. */
export class Colosseum {
  readonly progress = new Progress(rewardsTuning.levels);
  readonly level: Level;

  constructor(room = colosseum) {
    this.level = new Level(room, colosseumTuning, this.progress);
  }

  get boss(): CrownEngine {
    return this.level.enemies.crownEngines[0];
  }

  get mech(): Mech {
    return this.level.mech!;
  }

  get armor(): number {
    return this.mech.armor!.current;
  }

  step(move: Move = {}, buttons = NO_BUTTONS): void {
    const origin = this.level.player.eyes;
    const aim = { origin, direction: this.boss.middle.sub(origin).normalize() };
    const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false };
    this.level.step(STEP_SECONDS, { ...still, ...move, aim }, buttons);
  }

  /** `move` gets the seconds since the start. */
  wait(seconds: number, move: (age: number) => Move = () => ({}), buttons = NO_BUTTONS): void {
    for (let i = 0; i < seconds / STEP_SECONDS; i++) this.step(move(i * STEP_SECONDS), buttons);
  }

  waitUntil(isTrue: () => boolean, seconds: number): void {
    for (let i = 0; !isTrue(); i++) {
      if (i > seconds / STEP_SECONDS) throw new Error(`Nothing happened in ${seconds} seconds`);
      this.step();
    }
  }

  /** Walks straight ahead through the gate at the end, until the level is over. */
  waitUntilThere(): void {
    for (let i = 0; !this.level.finished; i++) {
      if (i > 900) throw new Error(`Still at ${this.level.player.position.toArray()}`);
      this.step({ forward: 1, sprint: true });
    }
  }

  walkIn(): void {
    this.level.player.teleport(new Vector3(...arena!.start));
    this.wait(0.5);
  }

  callMech(): void {
    this.mech.call(this.level.player.position, 0);
    this.waitUntil(() => this.mech.phase === 'waiting', 12);
  }

  /** Gets in. The first cut scene begins as soon as you sit. */
  climbIn(): void {
    this.level.player.teleport(this.mech.position.clone().add(new Vector3(0, 0.1, 8)));
    this.step();
    this.level.board();
    this.waitUntil(() => this.mech.phase === 'piloted', 12);
    this.step();
  }

  skipScene(): void {
    this.wait(0.6);
    this.level.skipScene();
    this.step();
  }

  startFight(): void {
    this.walkIn();
    this.callMech();
    this.climbIn();
    this.skipScene();
  }

  goToStage(stage: 2 | 3): void {
    while (this.boss.stage < stage) {
      this.boss.takeHit(1e6, new Vector3());
      this.skipScene();
    }
  }

  /** Begins an attack against the mech, which stands this far in front of the boss, and tells how much it hurts. */
  suffer(attack: CrownAttack, distance: number, seconds: number, move?: (age: number) => Move): number {
    const { boss, mech } = this;
    boss.retry();
    this.mech.getUp(boss.position.clone().addScaledVector(boss.facing, distance), Math.atan2(boss.facing.x, boss.facing.z));
    this.step();
    boss.start(attack, { chest: mech.chest, velocity: new Vector3() });
    let hurt = 0;
    for (let age = 0; age < seconds; age += STEP_SECONDS) {
      const before = this.armor;
      this.step(move?.(age));
      hurt += Math.max(0, before - this.armor);
      // Only this attack, so that chance plays no part.
      if (boss.mood === 'stalking') Reflect.set(boss, 'untilNext', 1);
    }
    return hurt;
  }
}
