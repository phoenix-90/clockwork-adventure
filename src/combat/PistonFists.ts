import { MathUtils, Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Catch } from '../player/GrapplingHook';
import { isSame, type Battlefield, type Hittable, type Landed, type Strike } from './Battlefield';
import type { SwordAttack } from './LaserSword';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface FistsTuning extends WeaponTuning {
  color: string;
  /** Every so many punches, one hits this many times as hard. */
  punch: SwordAttack & { every: number; times: number };
  uppercut: SwordAttack & {
    /** For big ones, who stay on the floor. */
    bigDamage: number;
    /** So high it throws small ones, in metres, and so long they stay up. */
    height: number;
    airTime: number;
    /** Each of your hits keeps them up for this much longer, but never longer than `most` in all. */
    perHit: number;
    most: number;
    /** Everything you hit them with up there does this many times as much damage. */
    bonus: number;
    cooldown: number;
  };
}

/** Without a punch for this long, you count from the beginning again. */
const COUNT_SECONDS = 1.2;
const RISE = { stiffness: 9, speed: 12 };
/** It stops this far below a ceiling, in metres. */
const HEADROOM = 0.7;
const FALL_DAZE = 0.5;
const UP = new Vector3(0, 1, 0);

/** An enemy that hangs in the air. */
export interface Lifted {
  victim: Hittable;
  enemy: Catch;
  /** The height that its middle goes to. */
  top: number;
  age: number;
  left: number;
}

/** Two fists with a piston behind each. An uppercut keeps small enemies in the air, where they take more damage. */
export class PistonFists implements Weapon {
  /** How far the current punch is, from 0 to 1, or null when there is none. */
  progress: number | null = null;
  /** The same for the uppercut. */
  rising: number | null = null;
  /** Which hand punches: 1 is the right one. */
  side = 1;
  /** Seconds since the latest punch and the latest uppercut began. */
  punchAge = Infinity;
  uppercutAge = Infinity;
  /** True if the latest punch is one of the strong ones. */
  strong = false;
  lifted: Lifted[] = [];
  /** Finds the enemy that a hit box belongs to. Only they can be thrown up. */
  findCatch: (hitBox: HitShape) => Catch | null = () => null;
  private count = 0;
  private wait = 0;
  private triesToRise = false;

  constructor(
    readonly tuning: FistsTuning,
    private readonly battlefield: Battlefield,
  ) {
    battlefield.boosts.push((victim) => (this.isUp(victim) ? tuning.uppercut.bonus : 1));
    battlefield.onLanded.push((hit) => this.keepUp(hit));
  }

  get status(): WeaponStatus {
    const { color, punch, uppercut } = this.tuning;
    return {
      level: (this.count % punch.every) / punch.every,
      spending: 0,
      color,
      cells: punch.every,
      amount: '',
      block: null,
      special: { kind: 'uppercut', wait: this.wait, ready: 1 - this.wait / uppercut.cooldown },
      hint: this.triesToRise ? 'cannot-uppercut' : 'none',
    };
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const quick = this.battlefield.quicken(dt);
    this.triesToRise = buttons.secondary && this.wait > 0 && this.uppercutAge > 0.8;
    if (this.rising !== null) {
      this.goUp(this.rising, dt, wielder);
      return;
    }
    if (buttons.secondary && this.wait === 0) {
      this.progress = null;
      this.rising = 0;
      this.uppercutAge = 0;
      this.wait = this.tuning.uppercut.cooldown;
      this.battlefield.events.emit({ type: 'uppercut' });
      return;
    }
    if (this.progress === null) {
      if (!buttons.attack) return;
      const { every } = this.tuning.punch;
      if (this.punchAge > COUNT_SECONDS) this.count = 0;
      this.count++;
      this.strong = this.count % every === 0;
      this.side = -this.side;
      this.progress = 0;
      this.punchAge = 0;
      this.battlefield.events.emit({ type: 'punches', strong: this.strong });
    }
    const { time, hitMoment, reach, arcDegrees, damage, knockback, times } = this.tuning.punch;
    const before = this.progress ?? 0;
    const after = before + quick / time;
    if (before < hitMoment && after >= hitMoment) {
      const share = this.strong ? times : 1;
      const strike: Strike = { damage: damage * share, knockback: knockback * share, color: this.tuning.color, kind: this.strong ? 'heavyPunch' : 'punch', move: 'punch' };
      this.battlefield.hitArc(wielder.eyes, this.direction(wielder), reach, arcDegrees, strike);
    }
    this.progress = after >= 1 ? null : after;
  }

  /** Holds up whoever is in the air. Call this in every step, also while the fists are put away. */
  tick(dt: number): void {
    this.punchAge += this.battlefield.quicken(dt);
    this.uppercutAge += dt;
    this.wait = Math.max(0, this.wait - dt);
    this.lifted = this.lifted.filter((each) => {
      const { victim, enemy, top } = each;
      each.age += dt;
      each.left -= dt;
      if (!victim.alive) return false;
      if (each.left <= 0) {
        enemy.daze(FALL_DAZE);
        return false;
      }
      const speed = MathUtils.clamp((top - victim.hitBox.center.y) * RISE.stiffness, -RISE.speed, RISE.speed);
      enemy.tow(new Vector3(0, speed, 0));
      return true;
    });
  }

  isUp(victim: Hittable): boolean {
    return this.lifted.some((each) => isSame(each.victim, victim));
  }

  canHit(wielder: Wielder): boolean {
    const { reach, arcDegrees } = this.tuning.punch;
    return this.battlefield.findInArc(wielder.eyes, this.direction(wielder), reach, arcDegrees).some(({ victim }) => !victim.disguised);
  }

  interrupt(): void {
    this.progress = null;
    this.rising = null;
    this.triesToRise = false;
  }

  reset(): void {
    this.interrupt();
    this.lifted = [];
    this.count = 0;
    this.wait = 0;
    this.punchAge = Infinity;
    this.uppercutAge = Infinity;
  }

  private goUp(before: number, dt: number, wielder: Wielder): void {
    const { battlefield } = this;
    const { time, hitMoment, reach, arcDegrees, damage, bigDamage, knockback, height, airTime } = this.tuning.uppercut;
    const after = before + dt / time;
    this.rising = after >= 1 ? null : after;
    if (before >= hitMoment || after < hitMoment) return;
    const direction = this.direction(wielder);
    let followUp = false;
    for (const { victim, point } of battlefield.findInArc(wielder.eyes, direction, reach, arcDegrees)) {
      const enemy = this.findCatch(victim.hitBox);
      const away = victim.hitBox.center.clone().sub(wielder.eyes).setY(0).normalize();
      const strike: Strike = { damage: enemy?.small ? damage : bigDamage, knockback: enemy?.small ? 0 : knockback, color: this.tuning.color, kind: 'heavyPunch', move: 'uppercut' };
      battlefield.strike(strike, point, away, victim, followUp);
      followUp = true;
      if (!enemy?.small || !victim.alive) continue;
      const { center } = victim.hitBox;
      const above = battlefield.physics.raycast(center, UP, height + HEADROOM)?.distance ?? height + HEADROOM;
      const top = Math.max(center.y, wielder.eyes.y) + Math.max(0, Math.min(height, above - HEADROOM));
      this.lifted = this.lifted.filter((each) => !isSame(each.victim, victim));
      this.lifted.push({ victim, enemy, top: Math.min(top, center.y + above - HEADROOM), age: 0, left: airTime });
    }
    if (followUp) battlefield.events.emit({ type: 'uppercutLands', point: wielder.eyes.clone().addScaledVector(direction, 1.5) });
  }

  private keepUp({ victim }: Landed): void {
    const { perHit, most } = this.tuning.uppercut;
    const each = this.lifted.find((other) => isSame(other.victim, victim));
    if (each) each.left = Math.min(each.left + perHit, Math.max(each.left, most - each.age));
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.punch.reach, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}
