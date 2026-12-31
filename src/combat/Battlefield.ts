import { Line3, MathUtils, Vector3 } from 'three';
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
  | 'saw'
  | 'sawReturn'
  | 'chain'
  | 'chainPull'
  | 'revolver'
  | 'ricochet'
  | 'flame'
  | 'steam'
  | 'bomb'
  | 'wrench'
  | 'turret'
  | 'arrow'
  | 'fullArrow'
  | 'stab'
  | 'umbrellaBlast'
  | 'drill'
  | 'lanceRush'
  | 'magnetThrow'
  | 'scrap'
  | 'punch'
  | 'uppercut'
  | 'soundWave'
  | 'mirror'
  | 'steamTrail'
  | 'ram'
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
  /** Buttons ignore slams, but the blast of a bomb presses them. Levers need a direct hit. */
  readonly feelsBombs?: boolean;
  /** Big enemies have several hit boxes, which all name the same owner here. One attack hits only one of them. */
  readonly partOf?: object;
  /** An attack that reaches several parts of the same enemy prefers this one. */
  readonly weakSpot?: boolean;
  /** True while it looks like a harmless thing, so that the crosshair does not give it away. */
  readonly disguised?: boolean;
  /** False for big enemies, which only stumble when you ram them. */
  readonly small?: boolean;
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
  /** The damage of all their attacks is multiplied by this. 1 if it is left out. */
  readonly strength?: number;
}

/** The mech, as somebody sees it who is as big. Whoever fights it looks by themself whether they hit it. */
export interface GiantVictim {
  /** Position of its feet. */
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly chest: Vector3;
  /** True while it lies there, destroyed. */
  readonly down: boolean;
  /** Returns false if it does nothing now. */
  takeHit(damage: number, push: Vector3): boolean;
}

/** Something that the player holds up against attacks. */
export interface Guard {
  /** The most that an attack it stops still hurts. */
  readonly damageTaken: number;
  /** Stops an attack that comes from a point, and returns where. Null if it lets it through. Some only stop shots. */
  catches(from: Vector3, damage: number, isShot: boolean): Vector3 | null;
}

/** What an attack does to whatever it hits. */
export interface Strike {
  damage: number;
  color: string;
  /** Knockback speed in m/s. */
  knockback: number;
  /** Lifts the player off the floor at this speed, so that the knockback carries further. */
  lift?: number;
  /** Only for rifle shots: from 0 (quick shot) to 1 (full power). */
  shotStrength?: number;
  /** Goes through everyone it hits, at full strength, until something solid stops it. */
  piercing?: boolean;
  freeze?: Freeze;
  /** Some attacks look and sound different where they hit. */
  kind?: ImpactKind;
  /** Which attack of the player this is. */
  move?: Move;
  /** The mech strikes, and not your own hands: gloves do not help it, and the secret code has a damage of its own for it. */
  byMech?: boolean;
  /** The damage is already worked out, so gloves and the like do not count a second time. */
  exact?: boolean;
}

/** What the player did to a machine. */
export interface Landed {
  victim: Hittable;
  /** The damage that arrived. */
  dealt: number;
  strike: Strike;
  point: Vector3;
}

/** An enemy that fights for you. Whatever it would do to you, it does to another enemy. */
export interface Ally {
  readonly hitBox: HitShape;
  /** Its attacks do this many times as much damage, because enemies can take more than you. */
  readonly power: number;
  /** Who it fights. */
  readonly rival: Hittable;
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
export const ALLY_COLOR = '#ff9bd6';

/** True for the same victim, and for two parts of the same big enemy. */
export function isSame(a: Hittable, b: Hittable): boolean {
  return a === b || (a.partOf !== undefined && a.partOf === b.partOf);
}

/** From one point towards another, along the floor. */
function levelWay(from: Vector3, to: Vector3): Vector3 {
  return to.clone().sub(from).setY(0).normalize();
}

/** Keeps only the best hit on each big enemy. Everyone else has only one anyway. */
function oncePerEnemy<T extends { victim: Hittable }>(hits: T[], worth: (hit: T) => number): T[] {
  return hits.filter((hit, i) =>
    hits.every((other, j) => {
      if (i === j || !isSame(hit.victim, other.victim)) return true;
      const more = worth(hit) - worth(other);
      return more > 0 || (more === 0 && i < j);
    }),
  );
}

/** Knows everything that can be hit, and passes on the damage. */
export class Battlefield {
  /** Who the enemies fight. */
  player: PlayerVictim | null = null;
  /** Who the last boss fights. */
  giant: GiantVictim | null = null;
  guard: Guard | null = null;
  scorer: Scorer | null = null;
  /** Told each time an enemy hurts the player, and not when they block it. */
  onHurtByEnemy: (() => void) | null = null;
  /** Everyone here is told what the player hits. A blade that stops it does not count. */
  readonly onLanded: ((hit: Landed) => void)[] = [];
  /** Everyone here can make a hit on somebody stronger or weaker. They tell how many times as much damage it does. */
  readonly boosts: ((victim: Hittable) => number)[] = [];
  /** Set only while an enemy that fights for you makes its move. */
  ally: Ally | null = null;
  /** Asked about each shot that would hurt the player. True means that it was sent back. */
  reflect: ((damage: number, point: Vector3, from: Vector3) => boolean) | null = null;
  /** While this is true, nothing hurts the player, such as in a cut scene. */
  truce: () => boolean = () => false;
  /** If set, everything the player hits on foot takes this much damage, whatever the weapon. */
  playerDamage: number | null = null;
  /** How many times as fast the player attacks and reloads on foot. Blocks, special attacks and whatever flies keep their time. */
  attackSpeed = 1;
  /** If set, everything the mech hits takes this much damage, whatever the weapon. */
  mechDamage: number | null = null;
  /** True while the shadow cloak hides the player from everyone but the bosses. */
  playerIsHidden = false;
  private readonly hittables = new Map<HitShape, Hittable>();

  constructor(
    readonly physics: PhysicsWorld,
    readonly events: CombatEvents,
    readonly safeZones: SafeZones,
  ) {}

  /** The seconds that a step counts for swings, shots and reloads of the player. */
  quicken(dt: number): number {
    return dt * this.attackSpeed;
  }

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
        push.y += strike.lift ?? 0;
        this.hurtPlayer(strike.damage, push, hit.point, hit.point.clone().sub(direction), true, true);
      } else {
        this.land(strike, hit.point, direction, victim, byPlayer, struck.size > 0);
      }
      if (!victim || !strike.piercing) return hit.point;
      this.remember(victim, struck);
    }
    if (edge) this.land(strike, edge, direction, undefined, byPlayer, struck.size > 0);
    return edge;
  }

  /**
   * Hits everyone whom something wide touches on a short way. Nobody behind something solid is hit, and switches
   * need a hit in the middle, as with `hitAlong`. `struck` works like there.
   */
  sweep(from: Vector3, to: Vector3, radius: number, strike: Strike, struck: Set<HitShape>): void {
    const way = new Line3(from, to);
    const direction = way.delta(new Vector3()).normalize();
    const found = [...this.hittables].flatMap(([hitBox, victim]) => {
      if (!victim.alive || victim.ignoresSlams || struck.has(hitBox)) return [];
      const beside = way.closestPointToPoint(hitBox.center, true, new Vector3());
      const point = hitBox.nearestPointTo(beside);
      const middle = way.closestPointToPoint(point, true, new Vector3());
      const out = point.clone().sub(middle);
      const distance = out.length();
      if (distance > radius) return [];
      out.normalize();
      if (distance > 0 && (this.physics.raycast(middle, out, distance) || this.safeZones.findEdge(middle, out, distance))) return [];
      return [{ victim, point, distance }];
    });
    for (const { victim, point } of oncePerEnemy(found, ({ victim: { weakSpot }, distance }) => (weakSpot ? radius : 0) - distance)) {
      this.land(strike, point, direction, victim, true, struck.size > 0);
      this.remember(victim, struck);
    }
  }

  /** One attack hits every part of a big enemy only once. */
  private remember(victim: Hittable, struck: Set<HitShape>): void {
    for (const [hitBox, other] of this.hittables) if (isSame(other, victim)) struck.add(hitBox);
  }

  /** Who a hit box belongs to. */
  hittableOf(hitBox: HitShape): Hittable | undefined {
    return this.hittables.get(hitBox);
  }

  /** False for the hit box of somebody who was destroyed. */
  isAlive(hitBox: HitShape): boolean {
    return this.hittables.get(hitBox)?.alive !== false;
  }

  livingHitBoxes(): HitShape[] {
    return [...this.hittables].flatMap(([hitBox, { alive }]) => (alive ? [hitBox] : []));
  }

  /** True if the first thing on a line is someone who can be hit. */
  seesEnemy(origin: Vector3, direction: Vector3, distance: number): boolean {
    const { victim } = this.trace(origin, direction, distance);
    return victim !== null && !victim.disguised;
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
    const worth = ({ victim, point }: (typeof found)[number]) => (victim.weakSpot ? 1000 : 0) - point.distanceTo(origin);
    return oncePerEnemy(found, worth);
  }

  /** The nearest machine around a point that lightning can jump to, if there is one. */
  findNext(from: Vector3, reach: number, struck: ReadonlySet<Hittable>): Hittable | null {
    let nearest: Hittable | null = null;
    let shortest = reach;
    for (const [hitBox, victim] of this.hittables) {
      if (!victim.alive || !victim.isMachine || [...struck].some((other) => isSame(other, victim))) continue;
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

  /**
   * The nearest machine that can be seen from a point, and where to hit it. Of a big one the weak spot counts, if it
   * can be seen as well. Whoever is in disguise is left out, so that it does not give them away.
   */
  findNearest(from: Vector3, reach: number): { victim: Hittable; point: Vector3 } | null {
    const seen = [...this.hittables].flatMap(([hitBox, victim]) => {
      if (!victim.alive || !victim.isMachine || victim.disguised) return [];
      // What is nearest can be hidden behind something low, such as the edge of a floor.
      const point = [hitBox.nearestPointTo(from), hitBox.center.clone()].find((spot) => {
        const distance = spot.distanceTo(from);
        return distance <= reach && !this.endOf(from, spot.clone().sub(from).normalize(), distance).stopped;
      });
      return point ? [{ victim, point, distance: point.distanceTo(from) }] : [];
    });
    const [nearest] = seen.sort((a, b) => a.distance - b.distance);
    if (!nearest) return null;
    return seen.find(({ victim }) => victim.weakSpot && isSame(victim, nearest.victim)) ?? nearest;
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
   * Returns false if it was blocked or did nothing. Hammers, jets and the like are not `byEnemy`. Whatever flies
   * at the player from afar `isShot`.
   */
  hurtPlayer(damage: number, push: Vector3, point: Vector3, from: Vector3, byEnemy = true, isShot = false): boolean {
    if (this.ally) {
      const { rival, power } = this.ally;
      this.land({ damage: damage * power, knockback: push.length() / 2, color: ALLY_COLOR, exact: true }, point, push.clone().normalize(), rival);
      return true;
    }
    if (this.playerIsSafe || this.truce()) return false;
    const caughtAt = this.guard?.catches(from, damage, isShot);
    if (this.guard && caughtAt) {
      const left = Math.min(damage, this.guard.damageTaken);
      if (left > 0) this.player?.takeHit(left, new Vector3());
      this.events.emit({ type: 'blocked', point: caughtAt });
      return false;
    }
    if (isShot && this.reflect?.(damage, point, from)) return false;
    this.player?.takeHit(damage, push);
    this.scorer?.hurt();
    this.events.emit({ type: 'playerHurt', point: point.clone() });
    if (byEnemy) this.onHurtByEnemy?.();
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
    const hits = [...this.hittables].flatMap(([hitBox, victim]) => {
      const hit = reach(hitBox.nearestPointTo(center));
      return hit ? [{ ...hit, hitBox, victim }] : [];
    });
    for (const { hitBox, share, push: away } of oncePerEnemy(hits, (hit) => hit.share)) {
      this.burn(hitBox, enemyDamage * share, away);
    }
    // A mine that fights for you spares you.
    if (!this.player || this.ally) return;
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
    const reached = [...this.hittables].flatMap(([hitBox, victim]) => {
      if (!victim.alive || victim.ignoresSlams) return [];
      const point = hitBox.nearestPointTo(center);
      const share = this.shareAt(point, center, radius);
      return share > 0 ? [{ hitBox, victim, point, share }] : [];
    });
    for (const { hitBox, victim, point, share } of oncePerEnemy(reached, (hit) => hit.share)) {
      // Along the floor, as with the sword.
      const away = hitBox.center.clone().sub(center).setY(0).normalize();
      const strike = { damage: damage * share, color: SLAM_COLOR, knockback: push * share, kind, move } as const;
      this.land(strike, point, away, victim, true, followUp);
      followUp = true;
    }
  }

  /**
   * Hits everyone that `reach` finds. It tells where, how much of the strike arrives, and which way it pushes.
   * Returns how many there were.
   */
  strikeWhere(strike: Strike, reach: (victim: Hittable) => { point: Vector3; share: number; away: Vector3 } | null): number {
    return this.hitWhere(strike, reach).length;
  }

  /** Hits everyone near a point at full strength who is not behind something solid. Returns where. */
  zapAround(center: Vector3, radius: number, strike: Strike): Vector3[] {
    return this.hitWhere(strike, ({ hitBox }) => {
      const point = hitBox.nearestPointTo(center);
      return this.shareAt(point, center, radius) > 0 ? { point, share: 1, away: levelWay(center, hitBox.center) } : null;
    });
  }

  private hitWhere(strike: Strike, reach: (victim: Hittable) => { point: Vector3; share: number; away: Vector3 } | null): Vector3[] {
    const found = [...this.hittables.values()].flatMap((victim) => {
      const feelsIt = !victim.ignoresSlams || (strike.kind === 'bomb' && victim.feelsBombs);
      const hit = victim.alive && feelsIt ? reach(victim) : null;
      return hit ? [{ ...hit, victim }] : [];
    });
    const hits = oncePerEnemy(found, ({ share, victim }) => share + (victim.weakSpot ? 1 : 0));
    hits.forEach(({ victim, point, share, away }, i) => {
      this.land({ ...strike, damage: strike.damage * share, knockback: strike.knockback * share }, point, away, victim, true, i > 0);
    });
    return hits.map(({ point }) => point);
  }

  /** Hits everyone near a point who is not behind something solid. It gets less towards the edge. */
  strikeAround(center: Vector3, radius: number, strike: Strike): number {
    return this.strikeWhere(strike, ({ hitBox }) => {
      const point = hitBox.nearestPointTo(center);
      const share = this.shareAt(point, center, radius);
      return share > 0 ? { point, share, away: levelWay(center, hitBox.center) } : null;
    });
  }

  /** What is left of a blast at a point: 1 in its middle, and 0 where it does not get to. */
  shareAt(point: Vector3, center: Vector3, radius: number): number {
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
    const { damage, color, knockback, shotStrength, freeze, kind, move, byMech, exact } = strike;
    const hurt = byPlayer && victim !== undefined;
    this.events.emit({ type: 'impact', point, color, hurt, shotStrength, followUp, kind });
    if (!victim) return;
    const own = this.playerDamage ?? damage * (this.player?.strength ?? 1);
    const boost = byPlayer && !exact && !byMech ? this.boosts.reduce((times, tell) => times * tell(victim), 1) : 1;
    const dealt = !byPlayer || exact ? damage : byMech ? (this.mechDamage ?? damage) : own * boost;
    const push = direction.clone().multiplyScalar(knockback);
    const arrives = byPlayer && victim.isMachine && victim.alive && !victim.wardsOff?.(push);
    if (freeze) victim.shock?.(freeze, push);
    victim.takeHit(dealt, push);
    // Afterwards, so that whoever this destroys counts for the rank that the player sees.
    if (arrives && move !== undefined) this.scorer?.landed(move);
    if (arrives) for (const tell of this.onLanded) tell({ victim, dealt, strike, point });
    this.reportIfBroken(victim, followUp);
  }

  private reportIfBroken({ alive, isMachine, hitBox }: Hittable, followUp = false): void {
    if (alive || !isMachine) return;
    this.events.emit({ type: 'broken', point: hitBox.center.clone(), followUp });
  }
}
