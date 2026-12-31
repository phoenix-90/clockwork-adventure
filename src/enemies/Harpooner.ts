import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { Prey } from './Enemy';
import { Walker, type WalkerTuning } from './Walker';

export interface HarpoonerTuning extends WalkerTuning {
  harpoon: {
    damage: number;
    /** It throws when you are between these distances. */
    range: [nearest: number, furthest: number];
    /** Seconds from raising the harpoon to the throw. */
    aimTime: number;
    speed: number;
    /** Speed at which a harpoon that missed comes back. */
    returnSpeed: number;
    /** Speed at which it pulls you in. */
    haulSpeed: number;
    /** Seconds until the next throw. */
    wait: number;
  };
  /** The hit with its anchor when you are near. */
  strike: { damage: number; reach: number; windup: number; recovery: number; push: number };
}

/** `hauling` pulls you in, `winding` lifts the anchor, `resting` is the moment to hit back. */
type Mood = 'ready' | 'aiming' | 'throwing' | 'hauling' | 'returning' | 'winding' | 'resting';

/** The tip of the loaded harpoon in the model, seen from the feet. */
const HARPOON = new Vector3(0.41, 1.35, -1.1);
const SHOULDER_HEIGHT = 1.35;
const TURN_SPEED = 8;
/** It stops following you this long before the throw, so that a step aside helps. */
const LOCK_SECONDS = 0.25;
/** How far up and down it can aim, in radians. */
const AIM_PITCH = 1.1;
/** You land this far in front of it. The nearer places are for when there is no deck. */
const LANDINGS = [1.7, 1.1, 0.5];
/** How high your chest is there, seen from its feet. */
const LANDING_HEIGHT = 1.19;
/** The same as `gravity` in player.json, or the pull would end too early or too late. */
const PLAYER_GRAVITY = 24;
const HAUL_SECONDS = [0.35, 1] as const;
/** Less than this would not lift you off the floor, where friction stops you at once. */
const LEAST_LIFT = 3;
/** It walks closer than its furthest throw, so that you do not just step out of reach. */
const COMFORT = 0.8;

/** An old captain with an arm of copper. Its harpoon pulls you in, and then its anchor hits you. It never leaves its deck. */
export class Harpooner extends Walker {
  mood: Mood = 'ready';
  /** Seconds since the mood changed. */
  moodAge = 0;
  /** The tip of the harpoon while it is away. Null while it is loaded. */
  harpoon: Vector3 | null = null;
  /** How far the arm with the harpoon points up, in radians. */
  pitch = 0;

  private readonly previousHarpoon = new Vector3();
  private readonly direction = new Vector3();
  private harpoonWait = 0;
  private haulTime = 0;

  constructor(
    home: Vector3,
    override readonly tuning: HarpoonerTuning,
    battlefield: Battlefield,
  ) {
    super(home, tuning, battlefield);
    this.reset();
  }

  get attack(): number {
    return Math.max(this.tuning.harpoon.damage, this.tuning.strike.damage);
  }

  /** From 0 to 1 while it aims. */
  get aiming(): number {
    return this.mood === 'aiming' ? Math.min(1, this.moodAge / this.tuning.harpoon.aimTime) : 0;
  }

  /** From 0 to 1 while it lifts the anchor. */
  get winding(): number {
    return this.mood === 'winding' ? Math.min(1, this.moodAge / this.tuning.strike.windup) : 0;
  }

  drawHarpoon(blend: number): Vector3 | null {
    return this.harpoon && this.previousHarpoon.clone().lerp(this.harpoon, blend);
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.harpoonWait -= dt;
    if (this.harpoon) this.previousHarpoon.copy(this.harpoon);
    this.slideOn(dt);
    switch (this.mood) {
      case 'ready':
        if (this.hunting) this.stalk(dt, prey);
        else this.returnHome(dt);
        break;
      case 'aiming':
        this.aim(dt, prey);
        break;
      case 'throwing':
        this.fly(dt, prey);
        break;
      case 'hauling':
        this.haul(dt, prey);
        break;
      case 'returning':
        this.pullBack(dt);
        break;
      case 'winding':
        this.windUp(dt, prey);
        break;
      case 'resting':
        this.pitch = MathUtils.damp(this.pitch, 0, TURN_SPEED, dt);
        if (this.moodAge >= this.tuning.strike.recovery) this.become('ready');
    }
  }

  protected override stayFrozen(dt: number): void {
    super.stayFrozen(dt);
    // Its harpoon hangs still in the air.
    if (this.harpoon) this.previousHarpoon.copy(this.harpoon);
  }

  protected override goHome(): void {
    super.goHome();
    this.harpoon = null;
    this.harpoonWait = 0;
    this.pitch = 0;
    this.become('ready');
  }

  /** Whoever it has caught still flies towards it, but it lets go of them and does not strike. */
  protected override loseSight(): void {
    if (this.mood === 'aiming' || this.mood === 'winding') this.become('ready');
    else if (this.mood === 'hauling') this.become('returning');
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
  }

  private stalk(dt: number, { chest }: Prey): void {
    const { harpoon, strike } = this.tuning;
    this.turnTo(dt, chest);
    this.pitch = MathUtils.damp(this.pitch, 0, TURN_SPEED, dt);
    const inSight = this.canSee(chest);
    const distance = this.middle.distanceTo(chest);
    if (inSight && distance < strike.reach) {
      this.startStrike();
      return;
    }
    const [nearest, furthest] = harpoon.range;
    if (inSight && this.harpoonWait <= 0 && distance > nearest && distance < furthest) {
      this.become('aiming');
      this.battlefield.events.emit({ type: 'harpoonerAims', point: this.middle });
      return;
    }
    if (!inSight || distance > furthest * COMFORT || distance < nearest) this.walkTo(dt, chest);
  }

  private returnHome(dt: number): void {
    this.pitch = MathUtils.damp(this.pitch, 0, TURN_SPEED, dt);
    if (this.atHome) return;
    this.turnTo(dt, this.home);
    this.walkTo(dt, this.home);
  }

  private aim(dt: number, { chest }: Prey): void {
    const { aimTime } = this.tuning.harpoon;
    if (!this.hunting || !this.canSee(chest)) {
      this.become('ready');
      return;
    }
    if (this.moodAge < aimTime - LOCK_SECONDS) {
      this.turnTo(dt, chest);
      const shoulder = this.position.clone().setY(this.position.y + SHOULDER_HEIGHT);
      const { x, y, z } = chest.clone().sub(shoulder);
      const wanted = MathUtils.clamp(Math.atan2(y, Math.hypot(x, z)), -AIM_PITCH, AIM_PITCH);
      this.pitch = MathUtils.damp(this.pitch, wanted, TURN_SPEED * 2, dt);
      this.direction.copy(chest).sub(this.loadedHarpoon()).normalize();
    }
    if (this.moodAge >= aimTime) this.throwHarpoon();
  }

  private throwHarpoon(): void {
    this.harpoon = this.loadedHarpoon();
    this.previousHarpoon.copy(this.harpoon);
    this.become('throwing');
    this.battlefield.events.emit({ type: 'harpoonerThrows', point: this.middle });
  }

  /** Where the tip of the harpoon is before the throw. */
  private loadedHarpoon(): Vector3 {
    const arm = new Vector3(0, 0, HARPOON.z).applyAxisAngle(new Vector3(1, 0, 0), this.pitch);
    return arm.add(new Vector3(HARPOON.x, HARPOON.y, 0)).applyQuaternion(this.rotation).add(this.position);
  }

  private fly(dt: number, prey: Prey): void {
    const { harpoon, direction, battlefield } = this;
    if (!harpoon) return;
    const { speed, range, damage } = this.tuning.harpoon;
    const distance = speed * dt;
    const edge = battlefield.safeZones.findEdge(harpoon, direction, distance);
    const reach = edge ? edge.distanceTo(harpoon) : distance;
    const hit = battlefield.physics.raycast(harpoon, direction, reach, undefined, 'player');
    if (hit?.player) {
      harpoon.copy(hit.point);
      const pull = this.pullOn(prey);
      if (battlefield.hurtPlayer(damage, pull, hit.point, this.middle, true, true)) {
        battlefield.events.emit({ type: 'harpoonCatches', point: hit.point });
        this.become('hauling');
      } else {
        this.become('returning');
      }
      return;
    }
    harpoon.addScaledVector(direction, hit ? hit.distance : reach);
    const furthest = range[1] * 1.15;
    if (hit || edge || harpoon.distanceTo(this.position) > furthest) this.become('returning');
  }

  /** The change of speed that throws the player in an arc to a place in front of it. */
  private pullOn({ chest, velocity }: Prey): Vector3 {
    const away = chest.clone().sub(this.position).setY(0).normalize();
    const landing = LANDINGS.map((distance) => this.position.clone().addScaledVector(away, distance)).find(
      (spot) => this.groundAt(spot) !== null,
    );
    const target = (landing ?? this.position).clone();
    target.y += LANDING_HEIGHT;
    this.haulTime = MathUtils.clamp(chest.distanceTo(target) / this.tuning.harpoon.haulSpeed, ...HAUL_SECONDS);
    const wanted = target.sub(chest).divideScalar(this.haulTime);
    wanted.y = Math.max(LEAST_LIFT, wanted.y + (PLAYER_GRAVITY * this.haulTime) / 2);
    return wanted.sub(velocity);
  }

  private haul(dt: number, { chest }: Prey): void {
    this.turnTo(dt, chest);
    this.harpoon?.copy(chest);
    if (this.moodAge < this.haulTime) return;
    this.harpoon = null;
    this.harpoonWait = this.tuning.harpoon.wait;
    this.startStrike();
  }

  private pullBack(dt: number): void {
    const { harpoon } = this;
    const loaded = this.loadedHarpoon();
    const step = this.tuning.harpoon.returnSpeed * dt;
    if (harpoon && harpoon.distanceTo(loaded) > step) {
      harpoon.add(loaded.sub(harpoon).setLength(step));
      return;
    }
    this.harpoon = null;
    this.harpoonWait = this.tuning.harpoon.wait;
    this.become('resting');
  }

  private startStrike(): void {
    this.become('winding');
    this.battlefield.events.emit({ type: 'harpoonerStrikes', point: this.middle });
  }

  private windUp(dt: number, { chest }: Prey): void {
    this.turnTo(dt, chest);
    const { damage, reach, windup, push } = this.tuning.strike;
    if (this.moodAge < windup) return;
    this.become('resting');
    const { middle, battlefield } = this;
    if (middle.distanceTo(chest) > reach || !this.canSee(chest)) return;
    if (battlefield.safeZones.findEdge(middle, chest.clone().sub(middle).normalize(), reach)) return;
    const away = chest.clone().sub(middle).setY(0).normalize().setY(0.35).normalize();
    battlefield.hurtPlayer(damage, away.multiplyScalar(push), chest, middle);
  }

  private turnTo(dt: number, target: Vector3): void {
    this.turnBy(this.turnTowards(target) * (1 - Math.exp(-TURN_SPEED * dt)));
  }
}
