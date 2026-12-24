import type { Combat } from '../combat/Combat';
import { AssetError } from '../core/assets';
import { toVector, type RoomData } from '../world/roomData';
import { Drone, type DroneTuning } from './Drone';
import type { Prey } from './Enemy';
import { FireBlob, type FireBlobTuning } from './FireBlob';
import { LavaBits } from './LavaBits';
import { Spider, type SpiderTuning } from './Spider';

/** The format of assets/data/enemies.json. */
export interface EnemiesTuning {
  spider: SpiderTuning;
  drone: DroneTuning;
  fireBlob: FireBlobTuning;
}

export type EnemyRoom = Pick<RoomData, 'enemies' | 'lava' | 'killHeight'>;

/** All enemies in the room. Has no graphics, so tests can run it directly. */
export class Enemies {
  readonly spiders: Spider[] = [];
  readonly drones: Drone[] = [];
  readonly fireBlobs: FireBlob[] = [];
  readonly lavaBits: LavaBits;

  constructor(
    { battlefield, bolts }: Combat,
    tuning: EnemiesTuning,
    room: EnemyRoom,
    playerWidth: number,
  ) {
    for (const { kind, at } of room.enemies) {
      const home = toVector(at);
      if (kind === 'spider') {
        this.spiders.push(new Spider(home, tuning.spider, battlefield, room.killHeight));
      } else if (kind === 'drone') {
        this.drones.push(new Drone(home, tuning.drone, battlefield, bolts));
      } else {
        throw new AssetError(`Unknown enemy "${kind}" in the room file`);
      }
    }
    this.lavaBits = new LavaBits(tuning.fireBlob.bits, battlefield.physics);
    for (const { at, size, blobs } of room.lava) {
      const area = { middle: toVector(at), width: size[0], depth: size[1] };
      for (let i = 0; i < blobs; i++) {
        this.fireBlobs.push(
          new FireBlob(tuning.fireBlob, area, battlefield, this.lavaBits, playerWidth),
        );
      }
    }
    battlefield.physics.step();
  }

  /** Call before the step of `Combat`, which makes their new places visible to weapons. */
  step(dt: number, prey: Prey): void {
    for (const enemy of [...this.spiders, ...this.drones]) enemy.step(dt, prey);
    for (const blob of this.fireBlobs) blob.step(dt, this.fireBlobs);
    this.lavaBits.step(dt);
  }

  reset(): void {
    for (const enemy of [...this.spiders, ...this.drones, ...this.fireBlobs]) enemy.reset();
    this.lavaBits.clear();
  }
}
