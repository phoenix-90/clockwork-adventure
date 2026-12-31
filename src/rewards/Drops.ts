import { Vector3 } from 'three';
import type { ComboTuning } from '../combat/Combo';
import type { CombatEvents } from '../combat/events';
import { randomIn, type Range } from '../core/range';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { LevelsTuning, Progress } from './Progress';

/** How much an enemy leaves behind. */
export interface Loot {
  cogs: number;
  exp: number;
}

export interface DropsTuning {
  /** Speed in m/s with which they fly up out of a broken enemy. Sideways it is half of that. */
  burstSpeed: Range;
  /** They fly to a player who is this near. */
  pullRange: number;
  /** After this many seconds they fly to the player from anywhere. */
  comesAfter: number;
}

/** The format of assets/data/rewards.json. */
export interface RewardsTuning {
  /** What you have at the start of a round. */
  startingCogs: number;
  levels: LevelsTuning;
  drops: DropsTuning;
  combo: ComboTuning;
}

/** One cog, or one EXP. */
export interface Drop {
  kind: 'cog' | 'exp';
  position: Vector3;
  previousPosition: Vector3;
  velocity: Vector3;
  age: number;
  /** Lies on the floor. */
  resting: boolean;
  /** Is on its way to the player. */
  coming: boolean;
  /** Was lying around in the room from the start. It only comes to whoever finds it. */
  hidden: boolean;
}

const GRAVITY = 16;
/** Keeps their middle this far from floors and walls. */
const RADIUS = 0.22;
/** Share of the speed that is left after hitting something. */
const BOUNCE = 0.4;
/** They stay on a floor that they hit with less than this many m/s. */
const REST_SPEED = 1.5;
/** Floors are flatter than this. 1 is level, 0 is a wall. */
const FLOOR_FLATNESS = 0.6;
/** So that you see them fly out before they come to you. */
const SHOW_SECONDS = 0.6;
const COMING_SPEED = 6;
/** They get faster until they reach you, so nobody can outrun them. */
const COMING_ACCELERATION = 40;
const TAKE_DISTANCE = 0.5;
/** Hidden cogs only come to somebody who is this near, and not up from the floor below them. */
const FIND_DISTANCE = 2.6;

/** The cogs and EXP that enemies leave behind, until the player has them. */
export class Drops {
  lying: Drop[] = [];

  constructor(
    private readonly tuning: DropsTuning,
    private readonly progress: Progress,
    private readonly physics: PhysicsWorld,
    private readonly events: CombatEvents,
    /** What falls below this height comes to the player at once. */
    private readonly killHeight: number,
  ) {}

  scatter(from: Vector3, { cogs, exp }: Loot): void {
    for (let i = 0; i < cogs; i++) this.lying.push(this.throwOut('cog', from));
    for (let i = 0; i < exp; i++) this.lying.push(this.throwOut('exp', from));
  }

  /** Puts down cogs that the player has to find. */
  hide(at: Vector3, cogs: number): void {
    for (let i = 0; i < cogs; i++) {
      const drop = this.throwOut('cog', at);
      drop.velocity.multiplyScalar(0.3);
      this.lying.push({ ...drop, hidden: true });
    }
  }

  step(dt: number, chest: Vector3): void {
    for (const drop of this.lying) {
      drop.age += dt;
      drop.previousPosition.copy(drop.position);
      drop.coming ||= this.shouldCome(drop, chest);
      if (drop.coming) comeCloser(drop, chest, dt);
      else if (!drop.resting) this.fall(drop, dt);
    }
    const isTaken = ({ coming, position }: Drop) => coming && position.distanceTo(chest) <= TAKE_DISTANCE;
    const taken = this.lying.filter(isTaken);
    this.lying = this.lying.filter((drop) => !taken.includes(drop));
    for (const drop of taken) this.take(drop);
  }

  /** Gives everything that enemies left to the player at once, for when they leave the room. */
  takeAll(): void {
    const taken = this.lying.filter(({ hidden }) => !hidden);
    this.lying = [];
    for (const drop of taken) this.take(drop);
  }

  clear(): void {
    this.lying = [];
  }

  private take({ kind, position }: Drop): void {
    const { events, progress } = this;
    if (kind === 'cog') {
      progress.cogs++;
      events.emit({ type: 'cogTaken', point: position.clone() });
      return;
    }
    const leveledUp = progress.addExp(1);
    events.emit({ type: 'expTaken', point: position.clone() });
    if (leveledUp) events.emit({ type: 'levelUp' });
  }

  private throwOut(kind: Drop['kind'], from: Vector3): Drop {
    const speed = randomIn(this.tuning.burstSpeed);
    const velocity = new Vector3().randomDirection().setY(0).setLength(speed / 2);
    velocity.y = speed;
    return {
      kind,
      position: from.clone(),
      previousPosition: from.clone(),
      velocity,
      age: 0,
      resting: false,
      coming: false,
      hidden: false,
    };
  }

  private shouldCome({ age, position, hidden }: Drop, chest: Vector3): boolean {
    const { pullRange, comesAfter } = this.tuning;
    if (!hidden && (age >= comesAfter || position.y < this.killHeight)) return true;
    return age >= SHOW_SECONDS && position.distanceTo(chest) <= (hidden ? FIND_DISTANCE : pullRange);
  }

  private fall(drop: Drop, dt: number): void {
    const { position, velocity } = drop;
    velocity.y -= GRAVITY * dt;
    const distance = velocity.length() * dt;
    const direction = velocity.clone().normalize();
    const surface = this.physics.raycast(position, direction, distance + RADIUS);
    if (!surface) {
      position.addScaledVector(velocity, dt);
      return;
    }
    const { point, normal } = surface;
    // Rays that start inside of something have no normal to bounce off.
    if (surface.distance > 0) position.copy(point).addScaledVector(normal, RADIUS);
    const impact = -velocity.dot(normal);
    if (surface.distance === 0 || (normal.y > FLOOR_FLATNESS && impact < REST_SPEED)) {
      drop.resting = true;
      return;
    }
    velocity.reflect(normal).multiplyScalar(BOUNCE);
  }
}

function comeCloser(drop: Drop, chest: Vector3, dt: number): void {
  const { position, velocity } = drop;
  const toPlayer = chest.clone().sub(position);
  const towards = Math.max(COMING_SPEED, velocity.dot(toPlayer.clone().normalize()));
  const speed = towards + COMING_ACCELERATION * dt;
  velocity.copy(toPlayer).setLength(speed);
  position.addScaledVector(velocity, Math.min(dt, toPlayer.length() / speed));
}
