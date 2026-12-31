import { Group, Vector3 } from 'three';
import { Puffs } from '../render/Puffs';
import { HOT_METAL, Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { CombatEvent } from './events';
import type { ImpactStars } from './ImpactStars';

const FIRE = ['#ffe9b8', '#ffc15a', '#ff8a2e'];
const DUST = ['#a89a88', '#7a6e62'];
const STEAM = '#efe8dc';
/** The blast of the umbrella: puffs, and how fast and how far to the side they go. */
const BLAST = { puffs: 60, speed: 26, spread: 0.55, size: 1.1, seconds: 0.4 };
/** Puffs of steam in a second behind a rush of the lance. */
const RUSH_PUFFS = 90;

/** Draws short bursts of the newer weapons: what the umbrella gives back, and the steam and dust of the lance. */
export class BurstsView {
  readonly group = new Group();
  private readonly fire = new Puffs(160, 'fire');
  private readonly smoke = new Puffs(160, 'smoke');
  private readonly sparks = new Sparks({ ...HOT_METAL, size: 0.07, lifetime: 0.5 }, 160);
  private puffs = 0;

  constructor(
    private readonly arsenal: Arsenal,
    private readonly stars: ImpactStars,
  ) {
    this.group.add(this.fire.mesh, this.smoke.mesh, this.sparks.mesh);
  }

  /** `muzzle` tells where the end of the weapon is now. */
  update(events: readonly CombatEvent[], seconds: number, muzzle: () => Vector3): void {
    for (const event of events) {
      if (event.type === 'umbrellaBlasts') this.blast(muzzle(), event.direction, event.strength);
      if (event.type === 'lanceSlams') this.slam(event.point);
    }
    const { rush } = this.arsenal.lance;
    if (rush && seconds > 0) {
      this.puffs += RUSH_PUFFS * seconds;
      for (; this.puffs >= 1; this.puffs--) {
        const place = rush.place.clone().addScaledVector(rush.direction, -0.6 - Math.random());
        place.y += 0.3 + Math.random() * 0.9;
        this.smoke.add(place, rush.direction.clone().multiplyScalar(-4 * Math.random()), STEAM, 0.9, 0.5);
      }
    }
    for (const effect of [this.fire, this.smoke, this.sparks]) effect.update(seconds);
  }

  private blast(from: Vector3, direction: Vector3, strength: number): void {
    const share = 0.35 + 0.65 * strength;
    for (let i = 0; i < BLAST.puffs * share; i++) {
      const way = direction.clone().addScaledVector(new Vector3().randomDirection(), BLAST.spread * Math.random());
      const color = FIRE[Math.floor(Math.random() * FIRE.length)];
      this.fire.add(from, way.multiplyScalar(BLAST.speed * share * (0.3 + 0.7 * Math.random())), color, BLAST.size * share, BLAST.seconds);
    }
    this.smoke.burst(from, DUST[0], 10, 7 * share, 1.1, 0.7);
    this.sparks.burst(from, FIRE[0], Math.round(40 * share), 12, direction.clone().multiplyScalar(9));
    this.stars.place(from.clone().addScaledVector(direction, 0.4), FIRE[0], 1.1 * share, 0.07);
  }

  private slam(point: Vector3): void {
    for (const color of DUST) this.smoke.burst(point, color, 14, 7, 1.3, 0.9);
    this.sparks.burst(point, FIRE[1], 40, 10);
    this.stars.place(point, FIRE[0], 1.7, 0.09);
  }
}
