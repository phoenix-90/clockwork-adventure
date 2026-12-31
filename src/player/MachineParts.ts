import { MathUtils, Mesh, MeshBasicMaterial, type Color, type Object3D } from 'three';
import { SIDES } from './PlayerRig';

/** Radians per second of the long hand: while it only ticks, while everyone is slow, and while it winds up again. */
const HANDS = { rest: 0.6, running: 9, winding: -5 };
/** The short hand is this much slower. */
const SHORT_HAND = 1 / 6;
/** The pistons go up and down this far in metres, at this many beats a second: with no pressure, and with all of it. */
const PISTONS = { way: 0.045, beats: [0.7, 4.5] } as const;
/** The needle of the gauge, in radians: with no pressure, and with all of it. */
const NEEDLE = [2.1, -2.1] as const;
const LIGHT = [0.35, 1.7] as const;

const find = (model: Object3D, name: string): Object3D => {
  const part = model.getObjectByName(name);
  if (!part) throw new Error(`The armor has no "${name}"`);
  return part;
};

/** Moves the hands of the slow watch. */
export class WatchParts {
  private readonly long: Object3D;
  private readonly short: Object3D;

  constructor(model: Object3D) {
    [this.long, this.short] = ['watch_long', 'watch_short'].map((name) => find(model, name));
  }

  update(seconds: number, state: 'rest' | 'running' | 'winding'): void {
    // It looks away from you, so a hand that turns to the right has to turn like this.
    this.long.rotation.z += HANDS[state] * seconds;
    this.short.rotation.z += HANDS[state] * SHORT_HAND * seconds;
  }
}

/** Moves the pistons and the needle of the pressure engine. */
export class EngineParts {
  private readonly pistons: { part: Object3D; at: number }[];
  private readonly needle: Object3D;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private pressure = 0;
  private beat = 0;

  constructor(model: Object3D) {
    this.pistons = SIDES.map((side) => find(model, `engine_piston_${side}`)).map((part) => ({ part, at: part.position.y }));
    this.needle = find(model, 'engine_needle');
    model.traverse((child) => {
      if (child instanceof Mesh && child.material instanceof MeshBasicMaterial) this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
  }

  /** `pressure` goes from 0 to 1. */
  update(seconds: number, pressure: number): void {
    this.pressure = MathUtils.damp(this.pressure, pressure, 6, seconds);
    const share = this.pressure;
    this.beat += MathUtils.lerp(PISTONS.beats[0], PISTONS.beats[1], share) * 2 * Math.PI * seconds;
    this.pistons.forEach(({ part, at }, i) => (part.position.y = at + PISTONS.way * Math.sin(this.beat + i * Math.PI)));
    this.needle.rotation.z = MathUtils.lerp(NEEDLE[0], NEEDLE[1], share) + 0.05 * share * Math.sin(this.beat * 3);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(MathUtils.lerp(LIGHT[0], LIGHT[1], share));
  }
}

/** Radians that the wings are spread while it flies, how far they beat, and how often in a second. */
const WINGS = { spread: 1.75, beat: 0.75, beats: 5.5 };
/** On your shoulder it looks somewhere else every few seconds, up to so many radians to the side. */
const LOOKS = { seconds: 2.6, furthest: 1.3, speed: 9 };
/** The head goes down and up again when it pecks. */
const PECK = { seconds: 0.25, down: 0.8 };

/** Moves the wings and the head of the clockwork owl. */
export class OwlParts {
  private readonly wings: Object3D[];
  private readonly head: Object3D;
  private time = 0;

  constructor(model: Object3D) {
    this.wings = SIDES.map((side) => find(model, `owl_wing_${side}`));
    this.head = find(model, 'owl_head');
  }

  fly(seconds: number, peckAge: number): void {
    this.time += seconds;
    const spread = WINGS.spread + WINGS.beat * Math.sin(this.time * WINGS.beats * 2 * Math.PI);
    this.spread(spread);
    this.head.rotation.set(-PECK.down * Math.sin(Math.PI * Math.min(1, peckAge / PECK.seconds)), 0, 0);
  }

  sit(seconds: number): void {
    this.time += seconds;
    this.spread(0);
    const look = Math.floor(this.time / LOOKS.seconds);
    // Looks random, and needs no memory.
    const goal = LOOKS.furthest * Math.sin(look * 2.4) * Math.cos(look * 1.7);
    this.head.rotation.set(0, MathUtils.damp(this.head.rotation.y, goal, LOOKS.speed, seconds), 0);
  }

  private spread(angle: number): void {
    this.wings.forEach((wing, i) => (wing.rotation.z = SIDES[i] === 'left' ? -angle : angle));
  }
}

/** The wheels of the steam skates turn as fast as you slide. In metres. */
const WHEEL_RADIUS = 0.045;

export class SkateParts {
  private readonly wheels: Object3D[] = [];

  add(part: Object3D): void {
    part.traverse((child) => {
      if (child.name.startsWith('skate_axle')) this.wheels.push(child);
    });
  }

  update(seconds: number, speed: number): void {
    for (const wheel of this.wheels) wheel.rotation.x -= (speed / WHEEL_RADIUS) * seconds;
  }
}
