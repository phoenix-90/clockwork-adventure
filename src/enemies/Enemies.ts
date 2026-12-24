import type { Combat } from '../combat/Combat';
import { AssetError } from '../core/assets';
import { toVector, type EnemyPlacement } from '../world/roomData';
import { Drone, type DroneTuning } from './Drone';
import type { Prey } from './Enemy';
import { Spider, type SpiderTuning } from './Spider';

/** The format of assets/data/enemies.json. */
export interface EnemiesTuning {
  spider: SpiderTuning;
  drone: DroneTuning;
}

/** All enemies in the room. Has no graphics, so tests can run it directly. */
export class Enemies {
  readonly spiders: Spider[] = [];
  readonly drones: Drone[] = [];

  constructor(
    { battlefield, bolts }: Combat,
    tuning: EnemiesTuning,
    placements: EnemyPlacement[],
    /** Ground lower than this is deadly, so spiders do not climb down to it. */
    dangerHeight: number,
  ) {
    for (const { kind, at } of placements) {
      const home = toVector(at);
      if (kind === 'spider') {
        this.spiders.push(new Spider(home, tuning.spider, battlefield, dangerHeight));
      } else if (kind === 'drone') {
        this.drones.push(new Drone(home, tuning.drone, battlefield, bolts));
      } else {
        throw new AssetError(`Unknown enemy "${kind}" in the room file`);
      }
    }
    battlefield.physics.step();
  }

  /** Call before the step of `Combat`, which makes their new places visible to weapons. */
  step(dt: number, prey: Prey): void {
    for (const enemy of [...this.spiders, ...this.drones]) enemy.step(dt, prey);
  }

  reset(): void {
    for (const enemy of [...this.spiders, ...this.drones]) enemy.reset();
  }
}
