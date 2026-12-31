import type { Vector3 } from 'three';
import { Lightning } from '../render/Lightning';
import type { CombatEvent } from './events';

interface Strike {
  points: Vector3[];
  /** It starts at the first point, and not at the hand. */
  fixed?: boolean;
  shock: boolean;
  age: number;
}

/** How long lightning stays in view, in seconds. A shock stays longer, and is thicker. */
const ZAP = { seconds: 0.16, thickness: 0.045, strands: 2 };
const SHOCK = { seconds: 0.34, thickness: 0.085, strands: 4 };
/** One piece for each of these metres, and how far it strays for each metre of its length. */
const PIECE = 0.7;
const MOST_PIECES = 16;
const JAG = 0.32;
/** In metres. */
const BELT_BELOW_CHEST = 0.32;

/** Draws the lightning of the gauntlet, from the hand to one victim after the other, and that of the belt. */
export class LightningView {
  readonly lightning: Lightning;
  private strikes: Strike[] = [];
  private time = 0;

  constructor(color: string) {
    this.lightning = new Lightning(color, 700);
  }

  /** `muzzle` tells where the hand is now. */
  update(events: readonly CombatEvent[], seconds: number, muzzle: () => Vector3): void {
    for (const event of events) {
      if (event.type === 'lightning') this.strikes.push({ points: event.points, shock: event.shock, age: 0 });
      if (event.type === 'beltZaps') {
        const start = event.point.clone().setY(event.point.y - BELT_BELOW_CHEST);
        for (const end of event.ends) this.strikes.push({ points: [start, end], fixed: true, shock: true, age: 0 });
      }
    }
    this.time += seconds;
    this.lightning.begin(this.time);
    for (const strike of this.strikes) this.draw(strike, muzzle());
    this.lightning.end();
    for (const strike of this.strikes) strike.age += seconds;
    this.strikes = this.strikes.filter(({ age, shock }) => age < (shock ? SHOCK : ZAP).seconds);
  }

  private draw({ points, fixed, shock, age }: Strike, hand: Vector3): void {
    const { seconds, thickness, strands } = shock ? SHOCK : ZAP;
    const left = 1 - age / seconds;
    points.slice(1).forEach((to, i) => {
      const from = i === 0 && !fixed ? hand : points[i];
      const pieces = Math.min(MOST_PIECES, Math.max(3, Math.round(from.distanceTo(to) / PIECE)));
      for (let strand = 0; strand < strands; strand++) {
        const share = strand === 0 ? 1 : 0.45;
        this.lightning.add(from, to, { pieces, jag: JAG * (1 + strand * 0.2), thickness: thickness * share * (0.35 + 0.65 * left) });
      }
    });
  }
}
