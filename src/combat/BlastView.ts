import { Group, Vector3 } from 'three';
import { makeGlow } from '../render/glow';
import { Lightning } from '../render/Lightning';
import { HOT_METAL, Sparks, type SparkStyle } from '../render/Sparks';
import type { CombatEvent } from './events';

interface Blast {
  from: Vector3;
  ends: Vector3[];
  age: number;
}

/** How fast you see pellets fly, in m/s, and how long the streak behind each of them is. */
const SPEED = 170;
const STREAK = 2.4;
const PELLET = { jag: 0, thickness: 0.035, pieces: 1 };
const LONGEST = 0.35;
const SMOKE: SparkStyle = { size: 0.14, lifetime: 0.7, gravity: -0.9 };
const SMOKE_COLORS = ['#d9d0c2', '#9c9286'];
const FIRE_COLOR = '#ffb45c';

/** Draws the shots of the cannon: a streak for each pellet, fire and smoke. */
export class BlastView {
  readonly group = new Group();
  private readonly streaks: Lightning;
  private readonly smoke = new Sparks(SMOKE, 120);
  private readonly fire = new Sparks({ ...HOT_METAL, size: 0.06, lifetime: 0.22 }, 120);
  private blasts: Blast[] = [];

  constructor(color: string) {
    this.streaks = new Lightning(color, 80);
    this.group.add(this.streaks.mesh, this.smoke.mesh, makeGlow(this.fire.mesh));
  }

  /** `muzzle` tells where the end of the barrels is now. */
  update(events: readonly CombatEvent[], seconds: number, muzzle: () => Vector3): void {
    for (const event of events) if (event.type === 'blast') this.start(event.ends, event.barrels, muzzle());
    this.streaks.begin(0);
    for (const { from, ends, age } of this.blasts) {
      for (const end of ends) {
        const length = end.distanceTo(from);
        const front = Math.min(length, age * SPEED + STREAK);
        const back = age * SPEED;
        if (back < length) this.streaks.add(from.clone().lerp(end, back / length), from.clone().lerp(end, front / length), PELLET);
      }
    }
    this.streaks.end();
    for (const blast of this.blasts) blast.age += seconds;
    this.blasts = this.blasts.filter(({ age }) => age < LONGEST);
    this.smoke.update(seconds);
    this.fire.update(seconds);
  }

  private start(ends: Vector3[], barrels: number, from: Vector3): void {
    this.blasts.push({ from, ends, age: 0 });
    const ahead = ends[0].clone().sub(from).normalize();
    // A little ahead, so that the smoke is not in your eyes.
    for (const distance of [0.25, 0.6, 1]) {
      const place = from.clone().addScaledVector(ahead, distance);
      this.fire.burst(place, FIRE_COLOR, 9 * barrels, 3.5);
      this.smoke.burst(place, SMOKE_COLORS[Math.round(distance) % 2], 4 * barrels, 1.3);
    }
  }
}
