import { Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Catch } from '../player/GrapplingHook';
import type { Battlefield, Hittable, Strike } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface LanceTuning extends WeaponTuning {
  color: string;
  /** The tip, in metres from the grip. */
  muzzle: [number, number, number];
  drill: {
    /** Damage in a second: at first, and after `climbTime` seconds on somebody. */
    damage: [number, number];
    climbTime: number;
    /** Seconds between two bites. */
    interval: number;
    reach: number;
    arcDegrees: number;
  };
  rush: {
    /** In metres, and in m/s. */
    distance: number;
    speed: number;
    /** For whoever is in the way, and for a small one that hits a wall with you behind it, or a big one that stops you. */
    damage: number;
    wallDamage: number;
    knockback: number;
    cooldown: number;
  };
}

/** What you built up is gone this many times as fast as it came. */
const COOLING = 2;
/** From your eyes, you take somebody along this far ahead, in metres. */
const CARRY_DISTANCE = 1.7;
/** You catch whoever is this close in front of you during a rush, in metres. */
const CATCH = { reach: 2.4, arcDegrees: 70 };
/** Speed that is left after a rush, in m/s. */
const END_SPEED = 7;
/** If you get less far than this share of the way in a step, something is in your way. */
const STUCK_SHARE = 0.35;
/** The enemy is at a wall when that is so close to its middle, in metres. */
const WALL_GAP = 0.9;
const DAZE = 0.8;

interface Rush {
  direction: Vector3;
  travelled: number;
  /** Where you were in the last step. */
  place: Vector3;
  steps: number;
  carried: { victim: Hittable; enemy: Catch } | null;
}

/** A drill as long as you are. The longer it stays on somebody, the faster it bites. */
export class DrillLance implements Weapon {
  /** Seconds on somebody, up to the climb time. */
  heat = 0;
  /** True while the drill turns, and while it bites. */
  drilling = false;
  biting = false;
  rush: Rush | null = null;
  /** Seconds since the latest rush began. */
  rushAge = Infinity;
  /** Finds the enemy that a hit box belongs to. Only they can be taken along. */
  findCatch: (hitBox: HitShape) => Catch | null = () => null;
  private untilBite = 0;
  private wait = 0;
  private triesToRush = false;

  constructor(
    readonly tuning: LanceTuning,
    private readonly battlefield: Battlefield,
  ) {}

  /** From 0 to 1: how far the damage has climbed. */
  get climbed(): number {
    return this.heat / this.tuning.drill.climbTime;
  }

  get status(): WeaponStatus {
    const { color, rush } = this.tuning;
    return {
      level: this.climbed,
      spending: 0,
      color,
      cells: 0,
      block: null,
      special: { kind: 'rush', wait: this.wait, ready: 1 - this.wait / rush.cooldown },
      hint: this.triesToRush ? 'cannot-rush' : 'none',
    };
  }

  /** Call this in every step, also while the lance is put away. */
  coolDown(dt: number): void {
    this.wait = Math.max(0, this.wait - dt);
    this.rushAge += dt;
    if (!this.biting) this.heat = Math.max(0, this.heat - COOLING * dt);
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    this.triesToRush = buttons.secondary && this.wait > 0 && !this.rush && this.rushAge > 0.8;
    if (!this.rush && buttons.secondary && this.wait === 0) this.begin(wielder);
    if (this.rush) {
      this.drilling = true;
      this.biting = false;
      this.goOn(this.rush, dt, wielder);
      return;
    }
    if (buttons.attack && !this.drilling) this.battlefield.events.emit({ type: 'drillStarts' });
    this.drilling = buttons.attack;
    this.biting = false;
    if (!buttons.attack) {
      this.untilBite = 0;
      return;
    }
    const quick = this.battlefield.quicken(dt);
    const target = this.findTarget(wielder);
    this.biting = target !== null;
    if (!target) return;
    this.heat = Math.min(this.tuning.drill.climbTime, this.heat + quick);
    this.untilBite -= quick;
    if (this.untilBite > 0) return;
    const { damage: [least, most], interval } = this.tuning.drill;
    this.untilBite += interval;
    const damage = (least + (most - least) * this.climbed) * interval;
    const away = target.victim.hitBox.center.clone().sub(wielder.eyes).setY(0).normalize();
    // It holds them in place, so that you can stay on them.
    const strike: Strike = { damage, knockback: 0, color: this.tuning.color, kind: 'drill', move: 'drill' };
    this.battlefield.strike(strike, target.point, away, target.victim);
  }

  canHit(wielder: Wielder): boolean {
    const target = this.findTarget(wielder);
    return target !== null && !target.victim.disguised;
  }

  interrupt(): void {
    this.drilling = false;
    this.biting = false;
    this.untilBite = 0;
    this.triesToRush = false;
    this.endRush();
  }

  /** You were put somewhere else, or something else moves you now. */
  endRush(): void {
    this.rush = null;
  }

  reset(): void {
    this.interrupt();
    this.heat = 0;
    this.wait = 0;
    this.rushAge = Infinity;
  }

  /** Whoever is closest to the crosshair, with the weak spot of a big one first. */
  private findTarget(wielder: Wielder): { victim: Hittable; point: Vector3 } | null {
    const { reach, arcDegrees } = this.tuning.drill;
    const direction = this.direction(wielder);
    const angle = ({ victim, point }: { victim: Hittable; point: Vector3 }) => point.clone().sub(wielder.eyes).angleTo(direction) - (victim.weakSpot ? 1 : 0);
    const found = this.battlefield.findInArc(wielder.eyes, direction, reach, arcDegrees);
    return found.sort((a, b) => angle(a) - angle(b))[0] ?? null;
  }

  private begin({ aim, body }: Wielder): void {
    const direction = aim.direction.clone().setY(0);
    if (direction.lengthSq() < 1e-6) return;
    this.wait = this.tuning.rush.cooldown;
    this.rushAge = 0;
    this.rush = { direction: direction.normalize(), travelled: 0, place: body.position.clone(), steps: 0, carried: null };
    this.battlefield.events.emit({ type: 'lanceRushes', point: body.position.clone() });
  }

  private goOn(rush: Rush, dt: number, wielder: Wielder): void {
    const { distance, speed, knockback, damage, wallDamage } = this.tuning.rush;
    const { direction } = rush;
    const moved = wielder.body.position.clone().sub(rush.place).dot(direction);
    rush.place.copy(wielder.body.position);
    rush.travelled += moved;
    rush.steps++;
    if (!rush.carried && this.catchSomebody(rush, wielder)) return;
    const { carried } = rush;
    if (carried?.victim.alive) {
      const { center } = carried.victim.hitBox;
      if (this.battlefield.physics.raycast(center, direction, WALL_GAP + speed * dt)) {
        this.battlefield.events.emit({ type: 'lanceSlams', point: center.clone() });
        carried.enemy.daze(DAZE);
        this.battlefield.strike(this.blow(wallDamage, 0), carried.victim.hitBox.nearestPointTo(wielder.eyes), direction, carried.victim, true);
        this.finish(wielder, 0);
        return;
      }
      const goal = wielder.eyes.clone().addScaledVector(direction, CARRY_DISTANCE);
      goal.y = center.y;
      const catchUp = goal.sub(center).divideScalar(dt).clampLength(0, speed);
      carried.enemy.tow(catchUp.addScaledVector(direction, speed));
    }
    const stuck = rush.steps > 3 && moved < speed * dt * STUCK_SHARE;
    if (rush.travelled < distance && !stuck && rush.steps * dt < (2 * distance) / speed) {
      wielder.mover.launch(direction.clone().multiplyScalar(speed));
      return;
    }
    // Without a wall it flies on.
    if (carried?.victim.alive) this.battlefield.strike(this.blow(damage, knockback), carried.victim.hitBox.nearestPointTo(wielder.eyes), direction, carried.victim, true);
    this.finish(wielder, END_SPEED);
  }

  /** Returns true if somebody big stopped you. */
  private catchSomebody(rush: Rush, wielder: Wielder): boolean {
    const { damage, wallDamage } = this.tuning.rush;
    const [found] = this.battlefield.findInArc(wielder.eyes, rush.direction, CATCH.reach, CATCH.arcDegrees).filter(({ victim }) => victim.isMachine);
    if (!found) return false;
    const { victim, point } = found;
    const enemy = this.findCatch(victim.hitBox);
    if (enemy?.small) {
      this.battlefield.strike(this.blow(damage, 0), point, rush.direction, victim);
      if (victim.alive) rush.carried = { victim, enemy };
      return false;
    }
    this.battlefield.events.emit({ type: 'lanceSlams', point: point.clone() });
    this.battlefield.strike(this.blow(wallDamage, 0), point, rush.direction, victim);
    this.finish(wielder, 0);
    return true;
  }

  private blow(damage: number, knockback: number): Strike {
    return { damage, knockback, color: this.tuning.color, kind: 'ram', move: 'lanceRush' };
  }

  private finish({ mover }: Wielder, speed: number): void {
    const direction = this.rush!.direction.clone();
    this.rush = null;
    mover.launch(direction.multiplyScalar(speed));
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.drill.reach, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}
