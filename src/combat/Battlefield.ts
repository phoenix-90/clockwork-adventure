import { MathUtils, Vector3 } from 'three';
import type { HitShape, PhysicsWorld } from '../physics/PhysicsWorld';
import type { SafeZones } from '../world/SafeZones';
import type { CombatEvents } from './events';

/** Who or what caused a hit. Enemies only get angry at the player. */
export type Attacker = 'player' | 'lava';

export interface Victim {
  /** `push` is the speed and direction it is knocked back with. */
  takeHit(damage: number, push: Vector3, attacker?: Attacker): void;
}

/** Anything that weapons can damage: enemies, practice targets and fire blobs. */
export interface Hittable extends Victim {
  readonly hitBox: HitShape;
  readonly alive: boolean;
  /** Machines fall apart with a clatter. */
  readonly isMachine: boolean;
}

/** The player, as enemies see them. */
export interface PlayerVictim extends Victim {
  /** Position of the feet. */
  readonly position: Vector3;
}

/** Something that the player holds up against attacks. */
export interface Guard {
  /** The most that an attack it stops still hurts. */
  readonly damageTaken: number;
  /** Stops an attack that comes from a point, and returns where. Null if it lets it through. */
  catches(from: Vector3): Vector3 | null;
}

/** What an attack does to whatever it hits. */
export interface Strike {
  damage: number;
  color: string;
  /** Knockback speed in m/s. */
  knockback: number;
  /** Only for rifle shots: from 0 (quick shot) to 1 (full power). */
  shotStrength?: number;
  /** Goes through everyone it hits, at full strength, until something solid stops it. */
  piercing?: boolean;
}

/** Knows everything that can be hit, and passes on the damage. */
export class Battlefield {
  /** Who the enemies fight. */
  player: PlayerVictim | null = null;
  guard: Guard | null = null;
  /** If set, everything the player hits takes this much damage, whatever the weapon. */
  playerDamage: number | null = null;
  private readonly hittables = new Map<HitShape, Hittable>();

  constructor(
    readonly physics: PhysicsWorld,
    readonly events: CombatEvents,
    readonly safeZones: SafeZones,
  ) {}

  get playerIsSafe(): boolean {
    return this.player !== null && this.safeZones.contains(this.player.position);
  }

  add(hittable: Hittable): void {
    this.hittables.set(hittable.hitBox, hittable);
  }

  /**
   * Hits the first thing on a line, or everyone up to the first wall if the strike is piercing.
   * Returns where the line was stopped, if it was. The edge of a safe zone stops it like a wall.
   * `struck` remembers who the same attack went through, so that nobody is hit twice.
   */
  hitAlong(
    origin: Vector3,
    direction: Vector3,
    distance: number,
    strike: Strike,
    hits: 'enemies' | 'player',
    struck = new Set<HitShape>(),
  ): Vector3 | null {
    const edge = this.safeZones.findEdge(origin, direction, distance);
    const reach = edge ? edge.distanceTo(origin) : distance;
    // Rays still see whoever died in this step.
    const canBeHit = (hitBox: HitShape) =>
      !struck.has(hitBox) && this.hittables.get(hitBox)?.alive !== false;
    const findNext = () => this.physics.raycast(origin, direction, reach, undefined, hits, canBeHit);
    const byPlayer = hits === 'enemies';

    for (let hit = findNext(); hit; hit = findNext()) {
      const victim = hit.hitBox && this.hittables.get(hit.hitBox);
      if (hit.player) {
        const push = direction.clone().multiplyScalar(strike.knockback);
        this.hurtPlayer(strike.damage, push, hit.point, hit.point.clone().sub(direction));
      } else {
        this.land(strike, hit.point, direction, victim, byPlayer, struck.size > 0);
      }
      if (!victim || !strike.piercing) return hit.point;
      struck.add(victim.hitBox);
    }
    if (edge) this.land(strike, edge, direction, undefined, byPlayer, struck.size > 0);
    return edge;
  }

  /** True if the first thing on a line is someone who can be hit. */
  seesEnemy(origin: Vector3, direction: Vector3, distance: number): boolean {
    const edge = this.safeZones.findEdge(origin, direction, distance);
    const reach = edge ? edge.distanceTo(origin) : distance;
    const isAlive = (hitBox: HitShape) => this.hittables.get(hitBox)?.alive !== false;
    const hit = this.physics.raycast(origin, direction, reach, undefined, 'enemies', isAlive);
    return hit?.hitBox !== undefined && this.hittables.has(hit.hitBox);
  }

  /** Hits everyone that `findInArc` finds. */
  hitArc(
    origin: Vector3,
    direction: Vector3,
    reach: number,
    arcDegrees: number,
    strike: Strike,
  ): void {
    for (const { victim, point } of this.findInArc(origin, direction, reach, arcDegrees)) {
      // Never up or down, which would lift drones out of reach and press spiders into the floor.
      const away = victim.hitBox.center.clone().sub(origin).setY(0).normalize();
      this.land(strike, point, away, victim);
    }
  }

  /** Everyone around `direction` who is not behind a wall or the edge of a safe zone, and where to hit them. */
  findInArc(
    origin: Vector3,
    direction: Vector3,
    reach: number,
    arcDegrees: number,
  ): { victim: Hittable; point: Vector3 }[] {
    const found: { victim: Hittable; point: Vector3 }[] = [];
    const maxAngle = MathUtils.degToRad(arcDegrees / 2);
    for (const [hitBox, victim] of this.hittables) {
      if (!victim.alive) continue;
      const ahead = origin.clone().addScaledVector(direction, hitBox.center.distanceTo(origin));
      const farPoint = hitBox.nearestPointTo(ahead);
      const nearPoint = hitBox.nearestPointTo(origin);
      // On something wide, one can be too far away and the other too far to the side.
      const between = farPoint.clone().lerp(nearPoint, 0.5);
      const point = [farPoint, between, nearPoint].find((spot) => {
        const toSpot = spot.clone().sub(origin);
        return toSpot.length() <= reach && toSpot.angleTo(direction) <= maxAngle;
      });
      if (!point) continue;

      const distance = point.distanceTo(origin);
      const toPoint = point.clone().sub(origin).normalize();
      if (this.physics.raycast(origin, toPoint, distance)) continue;
      if (this.safeZones.findEdge(origin, toPoint, distance)) continue;
      found.push({ victim, point });
    }
    return found;
  }

  /**
   * Everything that attacks the player goes through here. Does nothing in a safe zone. An attack
   * hurts at `point` and comes `from` the attacker. A block stops its push and most of its damage.
   */
  hurtPlayer(damage: number, push: Vector3, point: Vector3, from: Vector3): void {
    if (this.playerIsSafe) return;
    const caughtAt = this.guard?.catches(from);
    if (this.guard && caughtAt) {
      this.player?.takeHit(Math.min(damage, this.guard.damageTaken), new Vector3());
      this.events.emit({ type: 'blocked', point: caughtAt });
      return;
    }
    this.player?.takeHit(damage, push);
    this.events.emit({ type: 'playerHurt', point: point.clone() });
  }

  /** Damage from fire, which is nobody's attack. */
  burn(hitBox: HitShape, damage: number, push: Vector3): void {
    const victim = this.hittables.get(hitBox);
    if (!victim?.alive) return;
    victim.takeHit(damage, push, 'lava');
    this.reportIfBroken(victim);
  }

  private land(
    strike: Strike,
    point: Vector3,
    direction: Vector3,
    victim?: Hittable,
    byPlayer = true,
    followUp = false,
  ): void {
    const { damage, color, knockback, shotStrength } = strike;
    const hurt = byPlayer && victim !== undefined;
    this.events.emit({ type: 'impact', point, color, hurt, shotStrength, followUp });
    if (!victim) return;
    const dealt = byPlayer ? (this.playerDamage ?? damage) : damage;
    victim.takeHit(dealt, direction.clone().multiplyScalar(knockback));
    this.reportIfBroken(victim, followUp);
  }

  private reportIfBroken({ alive, isMachine, hitBox }: Hittable, followUp = false): void {
    if (alive || !isMachine) return;
    this.events.emit({ type: 'broken', point: hitBox.center.clone(), followUp });
  }
}
