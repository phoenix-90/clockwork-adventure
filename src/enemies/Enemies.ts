import type { Combat } from '../combat/Combat';
import { AssetError } from '../core/assets';
import type { HitShape } from '../physics/PhysicsWorld';
import { toVector, type RoomData } from '../world/roomData';
import { BalloonMine, type BalloonMineTuning } from './BalloonMine';
import { Drone, type DroneTuning } from './Drone';
import type { Enemy, Prey } from './Enemy';
import { FireBlob, type FireBlobTuning } from './FireBlob';
import { Harpooner, type HarpoonerTuning } from './Harpooner';
import { LavaBits } from './LavaBits';
import { Ninja, type NinjaTuning } from './Ninja';
import { Samurai, type SamuraiTuning } from './Samurai';
import { Spider, type SpiderTuning } from './Spider';

/** The format of assets/data/enemies.json. */
export interface EnemiesTuning {
  spider: SpiderTuning;
  drone: DroneTuning;
  balloonMine: BalloonMineTuning;
  harpooner: HarpoonerTuning;
  samurai: SamuraiTuning;
  ninja: NinjaTuning;
  fireBlob: FireBlobTuning;
}

export type EnemyRoom = Pick<RoomData, 'enemies' | 'enemiesReturn' | 'lava' | 'killHeight'>;

/** All enemies in the room. Has no graphics, so tests can run it directly. */
export class Enemies {
  readonly spiders: Spider[] = [];
  readonly drones: Drone[] = [];
  readonly balloonMines: BalloonMine[] = [];
  readonly harpooners: Harpooner[] = [];
  readonly samurai: Samurai[] = [];
  readonly ninjas: Ninja[] = [];
  readonly fireBlobs: FireBlob[] = [];
  readonly lavaBits: LavaBits;

  constructor(
    { battlefield, bolts }: Combat,
    tuning: EnemiesTuning,
    room: EnemyRoom,
    playerWidth: number,
    /** Called for every machine that is destroyed. */
    onDefeat: (enemy: Enemy) => void = () => {},
  ) {
    for (const { kind, at, turn, perches } of room.enemies) {
      const home = toVector(at);
      if (kind === 'spider') {
        this.spiders.push(new Spider(home, tuning.spider, battlefield, room.killHeight));
      } else if (kind === 'drone') {
        this.drones.push(new Drone(home, tuning.drone, battlefield, bolts));
      } else if (kind === 'balloonMine') {
        this.balloonMines.push(new BalloonMine(home, tuning.balloonMine, battlefield));
      } else if (kind === 'harpooner') {
        this.harpooners.push(new Harpooner(home, tuning.harpooner, battlefield));
      } else if (kind === 'samurai') {
        this.samurai.push(new Samurai(home, tuning.samurai, battlefield, turn));
      } else if (kind === 'ninja') {
        const others = perches?.map(toVector);
        this.ninjas.push(new Ninja(home, tuning.ninja, battlefield, bolts, room.killHeight, others, turn));
      } else {
        throw new AssetError(`Unknown enemy "${kind}" in the room file`);
      }
    }
    for (const enemy of this.machines) {
      enemy.returns = room.enemiesReturn ?? false;
      enemy.onDefeat = () => onDefeat(enemy);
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

  /** Everyone except the fire blobs. */
  get machines(): Enemy[] {
    return [...this.spiders, ...this.drones, ...this.balloonMines, ...this.harpooners, ...this.samurai, ...this.ninjas];
  }

  /** The machine that a hit box belongs to, for the grappling hook. */
  machineAt(hitBox: HitShape): Enemy | null {
    return this.machines.find((enemy) => enemy.hitBox === hitBox) ?? null;
  }

  /** Call before the step of `Combat`, which makes their new places visible to weapons. */
  step(dt: number, prey: Prey): void {
    for (const enemy of this.machines) enemy.step(dt, prey);
    for (const blob of this.fireBlobs) blob.step(dt, this.fireBlobs);
    this.lavaBits.step(dt);
  }

  reset(): void {
    for (const enemy of [...this.machines, ...this.fireBlobs]) enemy.reset();
    this.lavaBits.clear();
  }
}
