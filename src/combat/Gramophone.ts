import { Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Catch } from '../player/GrapplingHook';
import type { Battlefield, Strike } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface GramophoneTuning extends WeaponTuning {
  color: string;
  /** The mouth of the horn, in metres from the grip. */
  muzzle: [number, number, number];
  wave: {
    damage: number;
    knockback: number;
    speed: number;
    range: number;
    interval: number;
    /** Half its width in metres: at first, and at the end of its way. */
    radius: [number, number];
  };
  tune: {
    reach: number;
    arcDegrees: number;
    /** Seconds in which a small one fights for you, and a big one dances. */
    charm: number;
    dance: number;
    cooldown: number;
    /** The same if nobody listened. */
    missCooldown: number;
  };
}

/** A ring of sound in flight. */
export interface Wave {
  position: Vector3;
  previousPosition: Vector3;
  start: Vector3;
  direction: Vector3;
  travelled: number;
  age: number;
  struck: Set<HitShape>;
}

/** Rings of sound that go through everyone, and a tune that nobody can resist. */
export class Gramophone implements Weapon {
  waves: Wave[] = [];
  /** Seconds since the latest wave, and since the latest tune. */
  shotAge = Infinity;
  tuneAge = Infinity;
  /** Finds the enemy that a hit box belongs to. Only they listen. */
  findCatch: (hitBox: HitShape) => Catch | null = () => null;
  private wait = 0;
  private waitTime = 1;
  private triesToPlay = false;
  private secondaryWasHeld = false;

  constructor(
    readonly tuning: GramophoneTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get status(): WeaponStatus {
    return {
      level: Math.min(1, this.shotAge / this.tuning.wave.interval),
      spending: 0,
      color: this.tuning.color,
      cells: 0,
      block: null,
      special: { kind: 'tune', wait: this.wait, ready: 1 - this.wait / this.waitTime },
      hint: this.triesToPlay ? 'cannot-play' : 'none',
    };
  }

  update(_dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const pressed = buttons.secondary && !this.secondaryWasHeld;
    this.secondaryWasHeld = buttons.secondary;
    this.triesToPlay = buttons.secondary && this.wait > 0 && this.tuneAge > 0.8;
    if (pressed && this.wait === 0) this.play(wielder);
    if (!buttons.attack || this.shotAge < this.tuning.wave.interval) return;
    this.shotAge = 0;
    const { eyes } = wielder;
    this.waves.push({ position: eyes.clone(), previousPosition: eyes.clone(), start: eyes.clone(), direction: this.direction(wielder), travelled: 0, age: 0, struck: new Set() });
    this.battlefield.events.emit({ type: 'waveFlies' });
  }

  radiusOf({ travelled }: Pick<Wave, 'travelled'>): number {
    const { radius: [least, most], range } = this.tuning.wave;
    return least + (most - least) * Math.min(1, travelled / range);
  }

  /** Moves the waves. Call this in every step, also while the gramophone is put away. */
  fly(dt: number): void {
    this.shotAge += this.battlefield.quicken(dt);
    this.tuneAge += dt;
    this.wait = Math.max(0, this.wait - dt);
    const { damage, knockback, speed, range } = this.tuning.wave;
    const strike: Strike = { damage, knockback, color: this.tuning.color, kind: 'wave', move: 'soundWave' };
    this.waves = this.waves.filter((wave) => {
      const { position, previousPosition, direction, struck } = wave;
      previousPosition.copy(position);
      const { point, stopped } = this.battlefield.endOf(position, direction, speed * dt);
      this.battlefield.sweep(position, point, this.radiusOf(wave), strike, struck);
      // Switches need a hit in the middle.
      this.battlefield.hitAlong(position, direction, speed * dt, { ...strike, piercing: true }, 'enemies', struck);
      wave.travelled += position.distanceTo(point);
      wave.age += dt;
      position.copy(point);
      return !stopped && wave.travelled < range;
    });
  }

  canHit(wielder: Wielder): boolean {
    return this.battlefield.seesEnemy(wielder.eyes, this.direction(wielder), this.tuning.wave.range);
  }

  interrupt(): void {
    this.triesToPlay = false;
  }

  reset(): void {
    this.interrupt();
    this.waves = [];
    this.shotAge = Infinity;
    this.tuneAge = Infinity;
    this.wait = 0;
  }

  /** Whoever is closest to the crosshair listens. Bosses do not care for music. */
  private play(wielder: Wielder): void {
    const { reach, arcDegrees, charm, dance, cooldown, missCooldown } = this.tuning.tune;
    const { battlefield } = this;
    const direction = this.direction(wielder);
    const angle = (point: Vector3) => point.clone().sub(wielder.eyes).angleTo(direction);
    const found = battlefield.findInArc(wielder.eyes, direction, reach, arcDegrees).sort((a, b) => angle(a.point) - angle(b.point));
    let listener: Vector3 | null = null;
    for (const { victim } of found) {
      const enemy = victim.disguised ? null : this.findCatch(victim.hitBox);
      if (!enemy?.listen?.(charm, dance)) continue;
      listener = victim.hitBox.center.clone();
      break;
    }
    this.tuneAge = 0;
    this.waitTime = listener ? cooldown : missCooldown;
    this.wait = this.waitTime;
    battlefield.events.emit({ type: 'tunePlays', listener });
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.wave.range, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}
