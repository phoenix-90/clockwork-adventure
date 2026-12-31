import { MathUtils, Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { Battlefield, Strike } from './Battlefield';
import type { SwordAttack } from './LaserSword';
import { Turret, type TurretTuning } from './Turret';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface WrenchTuning extends WeaponTuning {
  color: string;
  swing: SwordAttack;
  turret: TurretTuning & {
    /** It is built this far ahead of you, in metres. */
    ahead: number;
    /** Seconds until you can build the next one, which takes the place of the old one. */
    cooldown: number;
  };
}

/** A floor this far below your feet, or a step this much higher, is still good to build on. In metres. */
const FLOOR = { below: 1.5, above: 0.5 };
/** The turret needs this much space to a wall. */
const WALL_GAP = 0.4;
/** Closer to you than this there is no space for it. */
const NEAREST = 0.7;
/** How much the floor has to point up. */
const LEVEL = 0.8;

/** A heavy hit, and a small turret that fights along with you. Hitting that winds it up again. */
export class BigWrench implements Weapon {
  /** How far the current swing is, from 0 to 1, or null when not swinging. */
  progress: number | null = null;
  swingAge = Infinity;
  /** Seconds since you built a turret. */
  buildAge = Infinity;
  turret: Turret | null = null;
  private wait = 0;
  private problem: 'cannot-build' | 'no-space' | null = null;

  constructor(
    readonly tuning: WrenchTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get status(): WeaponStatus {
    const { color, turret } = this.tuning;
    return {
      level: this.turret?.wound ?? 0,
      spending: 0,
      color,
      cells: 0,
      block: null,
      special: { kind: 'turret', wait: this.wait, ready: 1 - this.wait / turret.cooldown, left: this.turret?.secondsLeft },
      hint: this.problem ?? 'none',
    };
  }

  /** The turret goes on by itself. Call this in every step, also while the wrench is put away. */
  tick(dt: number): void {
    this.wait = Math.max(0, this.wait - dt);
    this.buildAge += dt;
    if (this.turret && !this.turret.step(dt)) this.turret = null;
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const quick = this.battlefield.quicken(dt);
    this.swingAge += quick;
    if (!buttons.secondary) this.problem = null;
    else if (this.wait === 0) this.build(wielder);
    else if (this.buildAge > 0.5) this.problem = 'cannot-build';
    if (this.progress === null && buttons.attack) {
      this.progress = 0;
      this.swingAge = 0;
      this.battlefield.events.emit({ type: 'wrenchSwings' });
    }
    if (this.progress !== null) this.swing(this.progress, quick, wielder);
  }

  canHit(wielder: Wielder): boolean {
    const { reach, arcDegrees } = this.tuning.swing;
    return this.battlefield.findInArc(wielder.eyes, this.direction(wielder), reach, arcDegrees).some(({ victim }) => !victim.disguised);
  }

  interrupt(): void {
    this.progress = null;
    this.swingAge = Infinity;
    this.problem = null;
  }

  reset(): void {
    this.interrupt();
    this.wait = 0;
    this.buildAge = Infinity;
    this.turret = null;
  }

  private swing(before: number, dt: number, wielder: Wielder): void {
    const { time, hitMoment, reach, arcDegrees, damage, knockback } = this.tuning.swing;
    const after = before + dt / time;
    if (before < hitMoment && after >= hitMoment) {
      const direction = this.direction(wielder);
      const strike: Strike = { damage, color: this.tuning.color, knockback, kind: 'wrench', move: 'wrench' };
      this.battlefield.hitArc(wielder.eyes, direction, reach, arcDegrees, strike);
      this.windUp(wielder.eyes, direction);
    }
    this.progress = after >= 1 ? null : after;
  }

  private windUp(eyes: Vector3, direction: Vector3): void {
    const { turret, tuning: { swing } } = this;
    if (!turret) return;
    const way = turret.head.sub(eyes);
    // It is low and right in front of your feet, so only the way over the floor counts.
    const near = Math.hypot(way.x, way.z) <= swing.reach && Math.abs(way.y) <= swing.reach;
    const angle = way.setY(0).angleTo(direction.clone().setY(0));
    if (!near || angle > MathUtils.degToRad(swing.arcDegrees / 2)) return;
    turret.wind();
    this.battlefield.events.emit({ type: 'turretWound', point: turret.head });
  }

  private build({ body, aim, eyes }: Wielder): void {
    const { battlefield, tuning } = this;
    const { physics } = battlefield;
    const { ahead } = tuning.turret;
    this.problem = 'no-space';
    if (battlefield.playerIsSafe) return;
    const way = aim.direction.clone().setY(0);
    if (way.lengthSq() < 1e-6) return;
    way.normalize();
    const wall = physics.raycast(eyes, way, ahead + WALL_GAP);
    const reach = wall ? wall.distance - WALL_GAP : ahead;
    if (reach < NEAREST) return;
    const above = eyes.clone().addScaledVector(way, reach);
    const highest = body.position.y + FLOOR.above;
    const floor = physics.raycast(above, new Vector3(0, -1, 0), above.y - body.position.y + FLOOR.below);
    if (!floor || floor.normal.y < LEVEL || floor.point.y > highest || battlefield.safeZones.contains(floor.point)) return;
    this.problem = null;
    this.wait = tuning.turret.cooldown;
    this.buildAge = 0;
    this.turret = new Turret(floor.point, Math.atan2(-way.x, -way.z), tuning.turret, battlefield, floor.movingBox ?? null);
    battlefield.events.emit({ type: 'turretBuilt', point: floor.point.clone() });
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.swing.reach, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}
