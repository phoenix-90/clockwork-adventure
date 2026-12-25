import { MathUtils, Vector3 } from 'three';
import type { HitShape, PhysicsWorld } from '../physics/PhysicsWorld';
import type { SafeZones } from '../world/SafeZones';
import type { CombatEvents, ImpactKind } from './events';

/** Who or what caused a hit. Enemies only get angry at the player. */
export type Attacker = 'player' | 'lava';

/** The kinds of attack that the player has. */
export type Move =
  | 'sword'
  | 'quickShot'
  | 'powerShot'
  | 'zap'
  | 'shock'
  | 'smash'
  | 'rocket'
  | 'oneBarrel'
  | 'bothBarrels'
  | 'groundSlam'
  | 'hookPull';

/** Judges how the player fights. */
export interface Scorer {
  /** An attack of the player got through to an enemy. */
  landed(move: Move): void;
  /** An attack got through to the player. */
  hurt(): void;
}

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
  /** Switches need a hit of their own. Shaking the floor does nothing to them. */
  readonly ignoresSlams?: boolean;
  /** Stops it for some seconds, unless it stops a hit that pushes this way. Only enemies do that. */
  shock?(freeze: Freeze, push: Vector3): void;
  /** True if it would stop a hit that pushes this way, so that it does nothing. */
  wardsOff?(push: Vector3): boolean;
}

/** For how many seconds a shock stops an enemy. */
export interface Freeze {
  small: number;
  big: number;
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
  freeze?: Freeze;
  /** Some attacks look and sound different where they hit. */
  kind?: ImpactKind;
  /** Which attack of the player this is. */
  move?: Move;
}

/** An explosion. The damage counts for its middle, and gets less towards its edge. */
export interface Blast {
  /** For the player. */
  damage: number;
  enemyDamage: number;
  radius: number;
  /** Speed in m/s. */
  push: number;
}

/** What a ground slam does to everyone near its middle. It gets less towards its edge. */
export interface Slam {
  damage: number;
  radius: number;
  /** Speed in m/s. */
  push: number;
}

/** What is left of the damage and push at the edge of an explosion. */
const BLAST_EDGE = 0.4;
/** From the feet of the player to the middle of the body. */
const PLAYER_MIDDLE = 0.9;
/** A slam spreads this far above the floor, so that bumps in the floor do not stop it. */
const SLAM_HEIGHT = 0.3;
const SLAM_COLOR = '#ffc987';

/** Knows everything that can be hit, and passes on the damage. */
export class Battlefield {
  /** Who the enemies fight. */
  player: PlayerVictim | null = null;
  guard: Guard | null = null;
  scorer: Scorer | null = null;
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
    return this.trace(origin, direction, distance).victim !== null;
  }

  /** Where a line ends, and who is there, without hitting them. `stopped` is false after its full length. */
  trace(origin: Vector3, direction: Vector3, distance: number): { point: Vector3; victim: Hittable | null; stopped: boolean } {
    const edge = this.safeZones.findEdge(origin, direction, distance);
    const reach = edge ? edge.distanceTo(origin) : distance;
    const isAlive = (hitBox: HitShape) => this.hittables.get(hitBox)?.alive !== false;
    const hit = this.physics.raycast(origin, direction, reach, undefined, 'enemies', isAlive);
    const point = hit?.point ?? edge;
    const victim = (hit?.hitBox && this.hittables.get(hit.hitBox)) ?? null;
    return { point: point ?? origin.clone().addScaledVector(direction, distance), victim, stopped: point !== null };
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

  /** The nearest machine around a point that lightning can jump to, if there is one. */
  findNext(from: Vector3, reach: number, struck: ReadonlySet<Hittable>): Hittable | null {
    let nearest: Hittable | null = null;
    let shortest = reach;
    for (const [hitBox, victim] of this.hittables) {
      if (!victim.alive || !victim.isMachine || struck.has(victim)) continue;
      const way = hitBox.center.clone().sub(from);
      const distance = way.length();
      if (distance > shortest) continue;
      way.normalize();
      if (this.physics.raycast(from, way, distance) || this.safeZones.findEdge(from, way, distance)) continue;
      nearest = victim;
      shortest = distance;
    }
    return nearest;
  }

  /** Where a line ends: at something solid, at the edge of a safe zone, or after its full length. */
  endOf(origin: Vector3, direction: Vector3, distance: number): { point: Vector3; stopped: boolean } {
    const edge = this.safeZones.findEdge(origin, direction, distance);
    const wall = this.physics.raycast(origin, direction, edge ? edge.distanceTo(origin) : distance);
    const point = wall?.point ?? edge;
    return { point: point ?? origin.clone().addScaledVector(direction, distance), stopped: point !== null };
  }

  /** Hits somebody, or a wall if there is no victim. `followUp` is true if the same attack hit before. */
  strike(strike: Strike, point: Vector3, direction: Vector3, victim?: Hittable, followUp = false): void {
    this.land(strike, point, direction, victim, true, followUp);
  }

  /**
   * Everything that attacks the player goes through here. Does nothing in a safe zone. An attack
   * hurts at `point` and comes `from` the attacker. A block stops its push and most of its damage.
   * Returns false if it was blocked or did nothing.
   */
  hurtPlayer(damage: number, push: Vector3, point: Vector3, from: Vector3): boolean {
    if (this.playerIsSafe) return false;
    const caughtAt = this.guard?.catches(from);
    if (this.guard && caughtAt) {
      this.player?.takeHit(Math.min(damage, this.guard.damageTaken), new Vector3());
      this.events.emit({ type: 'blocked', point: caughtAt });
      return false;
    }
    this.player?.takeHit(damage, push);
    this.scorer?.hurt();
    this.events.emit({ type: 'playerHurt', point: point.clone() });
    return true;
  }

  /** Hurts everyone in reach who is not behind something solid or the edge of a safe zone. */
  explode(center: Vector3, { damage, enemyDamage, radius, push }: Blast): void {
    /** How strongly it hits a point, and where to it pushes. Null if it does not get there. */
    const reach = (point: Vector3) => {
      const share = this.shareAt(point, center, radius);
      if (share === 0) return null;
      const away = point.clone().sub(center).normalize();
      away.setY(Math.max(away.y, 0.35)).normalize();
      return { share, push: away.multiplyScalar(push * share) };
    };
    for (const hitBox of this.hittables.keys()) {
      const hit = reach(hitBox.nearestPointTo(center));
      if (hit) this.burn(hitBox, enemyDamage * hit.share, hit.push);
    }
    if (!this.player) return;
    const middle = this.player.position.clone();
    middle.y += PLAYER_MIDDLE;
    const hit = reach(middle);
    if (hit) this.hurtPlayer(damage * hit.share, hit.push, middle, center);
  }

  /** The player hits the floor, alone or with the hammer. Hurts enemies nearby, and pushes them away. */
  slam(feet: Vector3, { damage, radius, push }: Slam, type: 'groundSlam' | 'rocketLands' = 'groundSlam'): void {
    this.events.emit({ type, point: feet.clone(), radius });
    const kind = type === 'rocketLands' ? 'hammer' : undefined;
    const move = type === 'rocketLands' ? 'rocket' : 'groundSlam';
    const center = feet.clone();
    center.y += SLAM_HEIGHT;
    let followUp = false;
    for (const [hitBox, victim] of this.hittables) {
      if (!victim.alive || victim.ignoresSlams) continue;
      const point = hitBox.nearestPointTo(center);
      const share = this.shareAt(point, center, radius);
      if (share === 0) continue;
      // Along the floor, as with the sword.
      const away = hitBox.center.clone().sub(center).setY(0).normalize();
      const strike = { damage: damage * share, color: SLAM_COLOR, knockback: push * share, kind, move } as const;
      this.land(strike, point, away, victim, true, followUp);
      followUp = true;
    }
  }

  /** What is left of a blast at a point: 1 in its middle, and 0 where it does not get to. */
  private shareAt(point: Vector3, center: Vector3, radius: number): number {
    const distance = point.distanceTo(center);
    if (distance > radius) return 0;
    const away = point.clone().sub(center).normalize();
    if (distance > 0 && this.physics.raycast(center, away, distance)) return 0;
    if (distance > 0 && this.safeZones.findEdge(center, away, distance)) return 0;
    return 1 - (1 - BLAST_EDGE) * (distance / radius);
  }

  /** Damage from fire and explosions, which are nobody's attack. */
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
    const { damage, color, knockback, shotStrength, freeze, kind, move } = strike;
    const hurt = byPlayer && victim !== undefined;
    this.events.emit({ type: 'impact', point, color, hurt, shotStrength, followUp, kind });
    if (!victim) return;
    const dealt = byPlayer ? (this.playerDamage ?? damage) : damage;
    const push = direction.clone().multiplyScalar(knockback);
    const counts = move !== undefined && byPlayer && victim.isMachine && victim.alive && !victim.wardsOff?.(push);
    if (freeze) victim.shock?.(freeze, push);
    victim.takeHit(dealt, push);
    // Afterwards, so that whoever this destroys counts for the rank that the player sees.
    if (counts) this.scorer?.landed(move);
    this.reportIfBroken(victim, followUp);
  }

  private reportIfBroken({ alive, isMachine, hitBox }: Hittable, followUp = false): void {
    if (alive || !isMachine) return;
    this.events.emit({ type: 'broken', point: hitBox.center.clone(), followUp });
  }
}
