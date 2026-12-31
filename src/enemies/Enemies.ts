import { Vector3 } from 'three';
import type { Battlefield, Hittable } from '../combat/Battlefield';
import type { Combat } from '../combat/Combat';
import { AssetError } from '../core/assets';
import type { HitShape } from '../physics/PhysicsWorld';
import { toVector, type RoomData } from '../world/roomData';
import { BalloonMine, type BalloonMineTuning } from './BalloonMine';
import { Colossus, type ColossusTuning } from './Colossus';
import { CrownEngine, type CrownEngineTuning } from './CrownEngine';
import { Diver, type DiverTuning } from './Diver';
import { Drone, type DroneTuning } from './Drone';
import type { Boss } from './Boss';
import type { Enemy, Prey } from './Enemy';
import { FireBlob, type FireBlobTuning } from './FireBlob';
import type { Dial } from '../obstacles/Dial';
import { Gull, type GullTuning } from './Gull';
import { Harpooner, type HarpoonerTuning } from './Harpooner';
import { Hourkeeper, type HourkeeperTuning } from './Hourkeeper';
import { Inspector, type InspectorTuning } from './Inspector';
import { LavaBits } from './LavaBits';
import { Mouse, type MouseTuning } from './Mouse';
import { Ninja, type NinjaTuning } from './Ninja';
import { Samurai, type SamuraiTuning } from './Samurai';
import { Spider, type SpiderTuning } from './Spider';
import { Suitcase, type SuitcaseTuning } from './Suitcase';
import { TallClock, type TallClockTuning } from './TallClock';

/** The format of assets/data/enemies.json. */
export interface EnemiesTuning {
  spider: SpiderTuning;
  drone: DroneTuning;
  balloonMine: BalloonMineTuning;
  harpooner: HarpoonerTuning;
  samurai: SamuraiTuning;
  ninja: NinjaTuning;
  diver: DiverTuning;
  gull: GullTuning;
  tallClock: TallClockTuning;
  mouse: MouseTuning;
  inspector: InspectorTuning;
  suitcase: SuitcaseTuning;
  colossus: ColossusTuning;
  hourkeeper: HourkeeperTuning;
  crownEngine: CrownEngineTuning;
  fireBlob: FireBlobTuning;
}

/** An enemy that fights for you looks for others within this distance, in metres, and hits them this many times as hard as you. */
const ALLY_REACH = 25;
const ALLY_POWER = 4;

export type EnemyRoom = Pick<RoomData, 'enemies' | 'enemiesReturn' | 'lava' | 'killHeight'>;

/** All enemies in the room. Has no graphics, so tests can run it directly. */
export class Enemies {
  readonly spiders: Spider[] = [];
  readonly drones: Drone[] = [];
  readonly balloonMines: BalloonMine[] = [];
  readonly harpooners: Harpooner[] = [];
  readonly samurai: Samurai[] = [];
  readonly ninjas: Ninja[] = [];
  readonly divers: Diver[] = [];
  readonly gulls: Gull[] = [];
  readonly tallClocks: TallClock[] = [];
  readonly mice: Mouse[] = [];
  readonly inspectors: Inspector[] = [];
  readonly suitcases: Suitcase[] = [];
  readonly colossi: Colossus[] = [];
  readonly hourkeepers: Hourkeeper[] = [];
  readonly crownEngines: CrownEngine[] = [];
  readonly fireBlobs: FireBlob[] = [];
  readonly lavaBits: LavaBits;
  /** How fast everyone is, as a share. The slow watch changes it, and bosses feel it less. */
  pace = { others: 1, bosses: 1 };
  private readonly battlefield: Battlefield;

  constructor(
    { battlefield, bolts }: Combat,
    tuning: EnemiesTuning,
    room: EnemyRoom,
    playerWidth: number,
    /** Called for every machine that is destroyed. */
    onDefeat: (enemy: Enemy) => void = () => {},
    /** Clocks on the floor. A boss that stands on one uses it. */
    dials: readonly Dial[] = [],
  ) {
    this.battlefield = battlefield;
    for (const { kind, at, turn, perches, hides } of room.enemies) {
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
      } else if (kind === 'diver') {
        const water = hides ? toVector(hides) : null;
        this.divers.push(new Diver(home, tuning.diver, battlefield, bolts, water, turn));
      } else if (kind === 'gull') {
        this.gulls.push(new Gull(home, tuning.gull, battlefield));
      } else if (kind === 'tallClock') {
        this.tallClocks.push(new TallClock(home, tuning.tallClock, battlefield, turn));
      } else if (kind === 'mouse') {
        this.mice.push(new Mouse(home, tuning.mouse, battlefield, room.killHeight, turn));
      } else if (kind === 'inspector') {
        this.inspectors.push(new Inspector(home, tuning.inspector, battlefield, turn, () => this.machines));
      } else if (kind === 'suitcase') {
        this.suitcases.push(new Suitcase(home, tuning.suitcase, battlefield, room.killHeight, turn));
      } else if (kind === 'colossus') {
        this.colossi.push(new Colossus(home, tuning.colossus, battlefield, turn));
      } else if (kind === 'hourkeeper') {
        const dial = dials.find(({ center, outer }) => Math.hypot(center.x - home.x, center.z - home.z) < outer) ?? null;
        this.hourkeepers.push(new Hourkeeper(home, tuning.hourkeeper, battlefield, turn, dial));
      } else if (kind === 'crownEngine') {
        this.crownEngines.push(new CrownEngine(home, tuning.crownEngine, battlefield, turn));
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

  /** Those that have a cut scene, and often an arena. */
  get bosses(): Boss[] {
    return [...this.colossi, ...this.hourkeepers, ...this.crownEngines];
  }

  /** Everyone except the fire blobs. */
  get machines(): Enemy[] {
    const { spiders, drones, balloonMines, harpooners, samurai, ninjas, divers, gulls, tallClocks, mice, inspectors, suitcases, bosses } = this;
    return [
      ...spiders, ...drones, ...balloonMines, ...harpooners, ...samurai, ...ninjas, ...divers, ...gulls, ...tallClocks, ...mice,
      ...inspectors, ...suitcases, ...bosses,
    ];
  }

  /** The machine that a hit box belongs to, for the grappling hook. */
  machineAt(hitBox: HitShape): Enemy | null {
    return this.machines.find((enemy) => enemy.owns(hitBox)) ?? null;
  }

  /** Call before the step of `Combat`, which makes their new places visible to weapons. */
  step(dt: number, prey: Prey): void {
    for (const enemy of this.machines) this.move(enemy, dt, prey);
    const slow = dt * this.pace.others;
    for (const blob of this.fireBlobs) blob.step(slow, this.fireBlobs);
    this.lavaBits.step(slow);
  }

  private move(enemy: Enemy, dt: number, prey: Prey): void {
    if (!enemy.charmed) {
      // Whoever you pull or throw comes along as fast as ever.
      const free = enemy.towed || !enemy.alive;
      enemy.step(free ? dt : dt * (enemy.isBoss ? this.pace.bosses : this.pace.others), prey);
      return;
    }
    const rival = this.rivalOf(enemy);
    enemy.hasRival = rival !== null;
    this.battlefield.ally = rival && { hitBox: enemy.hitBox, power: ALLY_POWER, rival };
    enemy.step(dt, rival ? { chest: rival.middle, velocity: new Vector3() } : prey);
    this.battlefield.ally = null;
  }

  /** Whom an enemy that fights for you goes for: the nearest one, and rather one that it can see. */
  private rivalOf(enemy: Enemy): Enemy | null {
    const { middle } = enemy;
    const worth = (other: Enemy) => {
      const distance = other.middle.distanceTo(middle);
      return distance + (this.battlefield.endOf(middle, other.middle.sub(middle).normalize(), distance).stopped ? ALLY_REACH : 0);
    };
    const others = this.machines.filter((other) => other !== enemy && other.alive && !other.charmed && !(other as Hittable).disguised && other.middle.distanceTo(middle) < ALLY_REACH);
    return others.sort((a, b) => worth(a) - worth(b))[0] ?? null;
  }

  reset(): void {
    for (const enemy of [...this.machines, ...this.fireBlobs]) enemy.reset();
    this.lavaBits.clear();
  }
}
