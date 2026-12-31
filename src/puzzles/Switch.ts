import { MathUtils, Vector3 } from 'three';
import type { Attacker, Battlefield, Hittable } from '../combat/Battlefield';
import type { CombatEvents } from '../combat/events';
import type { HitBox } from '../physics/PhysicsWorld';
import { toRotation, toVector, type SwitchData } from '../world/roomData';

/** A switch warns for this many seconds before it turns itself off. */
const WARNING_SECONDS = 2;

const PLATE_WIDTH = 1.6;
/** Feet count as standing on a plate when they are this far below or above its underside. */
const PLATE_HEIGHTS = [-0.1, 0.3] as const;

/** Width, height and depth of a button that faces +Z. */
const BUTTON_SIZE = new Vector3(0.8, 0.8, 0.32);
/** Keeps the hit box off the wall, or the wall would block the sword from reaching its back. */
const GAP_TO_WALL = 0.05;
/** Width and depth of a lever, and its height. */
const LEVER_SIZE = new Vector3(1.3, 2.1, 1.3);

/** Something that is on or off. If it has a time, it turns itself off. */
export abstract class Switch {
  readonly name: string;
  on = false;
  private readonly staysOn: number;
  private timeLeft = 0;

  constructor(
    readonly data: SwitchData,
    private readonly events: CombatEvents,
  ) {
    this.name = data.name;
    this.staysOn = data.staysOn ?? Infinity;
  }

  /** True while its time is nearly up. */
  get runningOut(): boolean {
    return this.on && this.timeLeft < Math.min(this.staysOn, WARNING_SECONDS);
  }

  abstract step(dt: number, playerFeet: Vector3): void;

  reset(): void {
    this.on = false;
  }

  /** Its time starts again if it is on already. */
  protected turnOn(): void {
    this.timeLeft = this.staysOn;
    if (this.on) return;
    this.on = true;
    this.events.emit({ type: 'switchOn', point: toVector(this.data.at) });
  }

  protected countDown(dt: number): void {
    if (!this.on) return;
    this.timeLeft -= dt;
    if (this.timeLeft > 0) return;
    this.on = false;
    this.events.emit({ type: 'switchOff', point: toVector(this.data.at) });
  }
}

/** Is on while the player stands on it. */
export class Plate extends Switch {
  step(dt: number, playerFeet: Vector3): void {
    if (this.isUnder(playerFeet)) this.turnOn();
    else this.countDown(dt);
  }

  private isUnder(feet: Vector3): boolean {
    const { at, turn = 0 } = this.data;
    const { x, y, z } = feet.clone().sub(toVector(at)).applyQuaternion(toRotation([0, -turn, 0]));
    const [lowest, highest] = PLATE_HEIGHTS;
    return Math.max(Math.abs(x), Math.abs(z)) <= PLATE_WIDTH / 2 && y >= lowest && y <= highest;
  }
}

/** Is turned on by any hit from the player's weapons. */
abstract class Hit extends Switch implements Hittable {
  readonly alive = true;
  readonly isMachine = false;
  readonly ignoresSlams = true;
  readonly hitBox: HitBox;

  constructor(data: SwitchData, battlefield: Battlefield, size: Vector3, middle: Vector3) {
    super(data, battlefield.events);
    this.hitBox = battlefield.physics.addHitBox(size);
    this.hitBox.moveTo(middle);
    battlefield.add(this);
  }

  step(dt: number): void {
    this.countDown(dt);
  }

  takeHit(_damage: number, _push: Vector3, attacker: Attacker = 'player'): void {
    if (attacker === 'player') this.turnOn();
  }
}

/** It is on a wall. */
export class Button extends Hit {
  readonly feelsBombs = true;

  constructor(data: SwitchData, battlefield: Battlefield) {
    const { at, turn = 0 } = data;
    // Hit boxes cannot be turned, so a button that faces sideways swaps width and depth.
    const angle = MathUtils.degToRad(turn);
    const facing = new Vector3(Math.sin(angle), 0, Math.cos(angle));
    const size = BUTTON_SIZE.clone();
    if (Math.abs(facing.x) > Math.abs(facing.z)) size.set(size.z, size.y, size.x);
    super(data, battlefield, size, toVector(at).addScaledVector(facing, GAP_TO_WALL + BUTTON_SIZE.z / 2));
  }
}

/** A big lever that stands on the floor. */
export class Lever extends Hit {
  constructor(data: SwitchData, battlefield: Battlefield) {
    super(data, battlefield, LEVER_SIZE, toVector(data.at).setY(data.at[1] + LEVER_SIZE.y / 2));
  }
}
