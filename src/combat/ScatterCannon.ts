import { MathUtils, Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { Battlefield, Hittable } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface CannonTuning extends WeaponTuning {
  color: string;
  /** Where the pellets leave the model, in metres from the grip. */
  muzzle: [number, number, number];
  /** In each barrel. */
  pellets: number;
  pellet: {
    damage: number;
    /** Speed in m/s at which each pellet pushes back what it hits. */
    knockback: number;
    /** They are at full strength up to the first distance, and weakest from the second one on. */
    fullUntil: number;
    weakFrom: number;
    /** The share of the damage and push that is left then. */
    weakest: number;
    range: number;
  };
  /** The pellets fly into a cone this wide. */
  spreadDegrees: number;
  /** Shortest time between two shots, in seconds. */
  shotInterval: number;
  reloadTime: number;
  /** Speed in m/s at which both barrels at once throw you back. */
  kick: number;
  /** How far one barrel and both throw your view up, and for how long. */
  recoil: { degrees: [one: number, both: number]; time: number };
}

export const BARRELS = 2;
/** On the floor you hop a little, or it would stop you at once. In m/s. */
const KICK_HOP = 3.5;
/** The golden angle spreads the pellets evenly. */
const TURN = Math.PI * (3 - Math.sqrt(5));

/** Many pellets at once: strong up close. Both barrels together throw you back. */
export class ScatterCannon implements Weapon {
  /** Barrels with a shell in them. */
  loaded = BARRELS;
  /** From 0 to 1 while you reload, or null. */
  reload: number | null = null;
  /** The latest shot: how many barrels, and the seconds since then. */
  lastShot = { barrels: 0, age: Infinity };
  /** Something stopped the reload, so it does not begin again by itself. */
  private reloadStopped = false;
  /** You are thrown back only once until you stand on something again. */
  private kicked = false;
  private attackWasHeld = false;
  private secondaryWasHeld = false;

  constructor(
    readonly tuning: CannonTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get status(): WeaponStatus {
    const filling = (this.reload ?? 0) * (BARRELS - this.loaded);
    return {
      level: (this.loaded + filling) / BARRELS,
      spending: 0,
      color: this.tuning.color,
      cells: BARRELS,
      amount: `${this.loaded} / ${BARRELS}`,
      block: null,
      hint: this.reload !== null ? 'reloading' : this.loaded === 0 && this.reloadStopped ? 'empty' : 'none',
    };
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const quick = this.battlefield.quicken(dt);
    this.lastShot.age += quick;
    if (wielder.mover.grounded) this.kicked = false;
    const fires = buttons.attack && !this.attackWasHeld;
    const firesBoth = buttons.secondary && !this.secondaryWasHeld;
    this.attackWasHeld = buttons.attack;
    this.secondaryWasHeld = buttons.secondary;

    const wantsToReload = buttons.reload && this.loaded < BARRELS;
    const isEmpty = this.loaded === 0 && (!this.reloadStopped || fires || firesBoth);
    const rested = this.lastShot.age >= this.tuning.shotInterval;
    if (this.reload === null && rested && (wantsToReload || isEmpty)) this.startReload();

    if ((fires || firesBoth) && rested && this.loaded > 0) this.shoot(firesBoth ? this.loaded : 1, firesBoth, wielder);
    if (this.reload !== null) this.goOnReloading(this.reload + quick / this.tuning.reloadTime);
  }

  canHit(wielder: Wielder): boolean {
    return this.battlefield.seesEnemy(wielder.eyes, this.direction(wielder), this.tuning.pellet.weakFrom);
  }

  /** A reload that was started goes on once the cannon is back in use. */
  interrupt(): void {}

  /** What is loaded already stays loaded. */
  stopReload(): void {
    if (this.reload !== null) this.reloadStopped = true;
    this.reload = null;
  }

  reset(): void {
    this.loaded = BARRELS;
    this.reload = null;
    this.reloadStopped = false;
    this.kicked = false;
    this.lastShot = { barrels: 0, age: Infinity };
  }

  private startReload(): void {
    this.reload = 0;
    this.reloadStopped = false;
    this.battlefield.events.emit({ type: 'cannonOpens' });
  }

  private goOnReloading(progress: number): void {
    this.reload = progress;
    if (progress < 1) return;
    this.reload = null;
    this.loaded = BARRELS;
    this.battlefield.events.emit({ type: 'cannonCloses' });
  }

  /** One shell that is left can still be shot while you reload. */
  private shoot(barrels: number, kicks: boolean, wielder: Wielder): void {
    this.loaded -= barrels;
    this.reload = null;
    this.reloadStopped = false;
    this.lastShot = { barrels, age: 0 };
    const direction = this.direction(wielder);
    const ends = this.scatter(wielder.eyes, direction, barrels);
    this.battlefield.events.emit({ type: 'blast', ends, barrels });
    if (kicks) this.throwBack(direction, barrels, wielder);
  }

  /** Everyone is hit only once, by all their pellets together. Returns where the pellets end. */
  private scatter(eyes: Vector3, direction: Vector3, barrels: number): Vector3[] {
    const { battlefield, tuning } = this;
    const { pellet, color } = tuning;
    const hits = new Map<Hittable, { strength: number; point: Vector3; distance: number }>();
    const walls: Vector3[] = [];
    const ends = this.directions(direction, tuning.pellets * barrels).map((way) => {
      const { point, victim, stopped } = battlefield.trace(eyes, way, pellet.range);
      if (!victim) {
        if (stopped) walls.push(point);
        return point;
      }
      const distance = point.distanceTo(eyes);
      const hit = hits.get(victim);
      const nearest = hit && hit.distance <= distance ? hit : { point, distance };
      hits.set(victim, { strength: (hit?.strength ?? 0) + this.strengthAt(distance), point: nearest.point, distance: nearest.distance });
      return point;
    });
    const move = barrels > 1 ? 'bothBarrels' : 'oneBarrel';
    let followUp = false;
    const strike = (strength: number, point: Vector3, victim?: Hittable) => {
      const { damage, knockback } = pellet;
      const hit = { damage: damage * strength, knockback: knockback * strength, color, kind: 'pellet', move } as const;
      battlefield.strike(hit, point, direction, victim, followUp);
      followUp = true;
    };
    for (const [victim, { strength, point }] of hits) strike(strength, point, victim);
    for (const wall of walls) strike(0, wall);
    return ends;
  }

  private strengthAt(distance: number): number {
    const { fullUntil, weakFrom, weakest } = this.tuning.pellet;
    return MathUtils.mapLinear(MathUtils.clamp(distance, fullUntil, weakFrom), fullUntil, weakFrom, 1, weakest);
  }

  /** Evenly spread around `direction`, but turned differently each time. */
  private directions(direction: Vector3, count: number): Vector3[] {
    const across = new Vector3(direction.z, 0, -direction.x);
    if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
    across.normalize();
    const up = direction.clone().cross(across);
    const reach = Math.tan(MathUtils.degToRad(this.tuning.spreadDegrees / 2));
    const start = Math.random() * 2 * Math.PI;
    return Array.from({ length: count }, (_, i) => {
      const away = reach * Math.sqrt(i / count);
      const angle = start + i * TURN;
      return direction
        .clone()
        .addScaledVector(across, Math.cos(angle) * away)
        .addScaledVector(up, Math.sin(angle) * away)
        .normalize();
    });
  }

  /** You get at least this speed, but it does not add up, so that a jump before it is not too high. */
  private throwBack(direction: Vector3, barrels: number, { mover }: Wielder): void {
    if (this.kicked) return;
    this.kicked = true;
    // With half the shells you fly half as high.
    const kick = this.tuning.kick * Math.sqrt(barrels / BARRELS);
    const back = direction.clone().negate();
    const velocity = mover.velocity.clone();
    velocity.addScaledVector(back, Math.max(0, kick - velocity.dot(back)));
    if (mover.grounded) velocity.y = Math.max(velocity.y, KICK_HOP);
    mover.launch(velocity);
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.pellet.range, body);
    // There is no way to somebody who stands right in you.
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}
