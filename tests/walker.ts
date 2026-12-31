import { Vector3 } from 'three';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level } from '../src/level/Level';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerTuning } from '../src/player/PlayerController';
import type { Button } from '../src/puzzles/Switch';
import type { RewardsTuning } from '../src/rewards/Drops';
import type { MovingFloor } from '../src/obstacles/MovingFloor';
import type { Wheel } from '../src/obstacles/Wheel';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import type { EnemyPlacement, RoomData, Triple } from '../src/world/roomData';
import { flipped, type Place } from '../src/world/shuffle';
import { readAsset } from './rooms';

const rewardsTuning = readAsset<RewardsTuning>('data/rewards.json');
const tuning = {
  playerTuning: readAsset<PlayerTuning>('data/player.json'),
  grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
  rewardsTuning,
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: {},
};

type Watch = (at: Vector3) => boolean;
export interface Move {
  /** Goes to this place, which may move. Without it you stand still. */
  to?: [x: number, z: number] | (() => [x: number, z: number]);
  sprint?: boolean;
  /** Jumps whenever this is true and you stand on something. */
  jump?: Watch;
  /** Swings the sword in this direction. */
  hit?: Triple;
  crouch?: boolean;
}

/** Plays a level without a screen and without armor, to see that you can get through. */
export class Walker {
  readonly level: Level;
  /** The piece of the level that all places are seen from. At first that is the whole room. */
  private place: Omit<Place, 'name'> = { at: [0, 0, 0], flip: undefined };

  constructor(room: RoomData, enemies: EnemyPlacement[] = []) {
    this.level = new Level({ ...room, enemies, targets: [], lava: [] }, tuning, new Progress(rewardsTuning.levels));
  }

  get at(): Vector3 {
    return this.seen(this.level.player.position);
  }

  /** From now on all places are those in the file of this piece, wherever it is in the level. */
  enter(place: Omit<Place, 'name'>): void {
    this.place = place;
  }

  /** Where something of the level is, seen from the piece. */
  seen({ x, y, z }: Vector3): Vector3 {
    const { at, flip } = this.place;
    return new Vector3(...flipped([x - at[0], y - at[1], z - at[2]], flip));
  }

  private inLevel(at: Triple): Vector3 {
    return new Vector3(...flipped(at, this.place.flip)).add(new Vector3(...this.place.at));
  }

  /** What of these is nearest to a place in this piece. */
  nearest<T>(all: readonly T[], at: Triple, middle: (one: T) => Triple): T {
    const goal = this.inLevel(at);
    const distance = (one: T) => new Vector3(...middle(one)).distanceTo(goal);
    return all.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  }

  lift(...at: Triple): MovingFloor {
    return this.nearest(this.level.obstacles.lifts, at, ({ data }) => data.at);
  }

  jet(...at: Triple) {
    return this.nearest(this.level.obstacles.jets, at, ({ data }) => data.at);
  }

  /** Follows a platform for as long as you stand on it. */
  on(floor: MovingFloor): () => [x: number, z: number] {
    return () => {
      const { x, z } = this.seen(floor.center);
      return [x, z];
    };
  }

  /** Walks from place to place. */
  follow(...places: [x: number, z: number][]): void {
    for (const [x, z] of places) this.walk(x, z);
  }

  /** Waits until this is on, and then until it is off again. */
  waitOut(jet: { on: boolean }): void {
    this.go({}, 8, () => jet.on);
    this.go({}, 8, () => !jet.on);
  }

  get lostHealth(): number {
    return this.level.health.max - this.level.health.current;
  }

  dispose(): void {
    this.level.dispose();
  }

  standAt(...at: Triple): void {
    this.level.player.teleport(this.inLevel(at));
    this.go({}, 1, () => this.level.player.grounded);
  }

  step({ to, sprint = false, jump, hit, crouch = false }: Move): void {
    const { player } = this.level;
    const goal = typeof to === 'function' ? to() : to;
    const target = goal && this.inLevel([goal[0], 0, goal[1]]);
    const way = target ? new Vector3(target.x - player.position.x, 0, target.z - player.position.z) : new Vector3();
    if (way.length() > 1) way.normalize();
    const aim = { origin: player.eyes.clone(), direction: new Vector3(...flipped(hit ?? [0, 0, -1], this.place.flip)).normalize() };
    const still = { yaw: 0, slowdown: 0, crouch, hookFire: false, hookReel: false, aim };
    const intent = { ...still, forward: -way.z, right: way.x, sprint, jump: player.grounded && (jump?.(this.at) ?? false) };
    this.level.step(STEP_SECONDS, intent, hit ? { ...NO_BUTTONS, attack: true } : NO_BUTTONS);
  }

  /** Does something until `done`, or fails after `seconds`. */
  go(move: Move, seconds: number, done: Watch): void {
    for (let i = 0; i < seconds / STEP_SECONDS; i++) {
      this.step(move);
      if (done(this.at)) return;
    }
    throw new Error(`Still at ${this.at.toArray().map((value) => value.toFixed(1))} after ${seconds} seconds`);
  }

  walk(x: number, z: number, move: Move = {}, seconds = 6): void {
    this.go({ ...move, to: [x, z] }, seconds, (at) => Math.hypot(at.x - x, at.z - z) < 0.4);
  }

  /** Runs and jumps off at `edge`, seen along the way, and has to land at this height. */
  leap(x: number, z: number, height: number, jump: Watch, move: Move = {}, seconds = 3): void {
    this.go({ to: [x, z], jump, ...move }, seconds, (at) => this.level.player.grounded && Math.abs(at.y - height) < 0.2 && Math.hypot(at.x - x, at.z - z) < 1.6);
  }

  /** Runs from where you stand to a place at another height, and jumps after this many metres. */
  hop([x, y, z]: Triple, edge: number, move: Move = {}, seconds = 3): void {
    const from = this.at;
    const length = Math.hypot(x - from.x, z - from.z);
    const gone = (at: Vector3) => ((at.x - from.x) * (x - from.x) + (at.z - from.z) * (z - from.z)) / length;
    this.go({ to: this.landingOn(() => [x, y, z]), jump: (at) => gone(at) > edge, ...move }, seconds, (at) => this.level.player.grounded && Math.abs(at.y - y) < 0.12 && Math.hypot(at.x - x, at.z - z) < 2.6);
  }

  /** Jumps onto a platform that may be on the move, as soon as `edge` says so. */
  board(floor: MovingFloor, edge: Watch): void {
    const top = (): Triple => {
      const { x, y, z } = this.seen(floor.center);
      return [x, y + floor.size.y / 2, z];
    };
    const { x, z } = floor.size;
    this.go({ to: this.landingOn(top), jump: edge }, 3, (at) => {
      const [middleX, height, middleZ] = top();
      return this.level.player.grounded && Math.abs(at.y - height) < 0.15 && Math.abs(at.x - middleX) < x / 2 && Math.abs(at.z - middleZ) < z / 2;
    });
  }

  /** Steers towards a place, and in the air against the way you fly if you would fly too far, as anybody would. */
  private landingOn(goal: () => Triple): () => [x: number, z: number] {
    return () => {
      const [x, y, z] = goal();
      const { player } = this.level;
      const at = this.at;
      if (player.grounded) return [x, z];
      const { gravity } = tuning.playerTuning;
      const up = player.velocity.y;
      const seconds = (up + Math.sqrt(Math.max(0, up * up + 2 * gravity * (at.y - y)))) / gravity;
      const [vx, , vz] = flipped([player.velocity.x, 0, player.velocity.z], this.place.flip);
      // Where you come down, as seen from where you want to.
      const [missX, missZ] = [at.x + vx * seconds - x, at.z + vz * seconds - z];
      return Math.hypot(missX, missZ) < 0.3 ? [at.x, at.z] : [at.x - missX * 9, at.z - missZ * 9];
    };
  }

  /** Jumps up onto something that is this high. */
  climb(x: number, z: number, top: number): void {
    this.go({ to: this.landingOn(() => [x, top, z]), jump: ({ y }) => y < top - 0.1 }, 4, ({ y }) => this.level.player.grounded && Math.abs(y - top) < 0.12);
  }

  /** Waits until a platform gets to a place, not until it leaves it. */
  catch(floor: MovingFloor, ...at: Triple): void {
    const far = () => this.seen(floor.center).distanceTo(new Vector3(at[0], at[1] + floor.size.y / 2, at[2]));
    this.go({}, 20, () => far() > 0.8);
    this.go({}, 20, () => far() < 0.06);
  }

  /** Stays on a platform until it gets to a place. */
  ride(floor: MovingFloor, ...at: Triple): void {
    const far = () => this.seen(floor.center).distanceTo(new Vector3(at[0], at[1] + floor.size.y / 2, at[2]));
    this.go({ to: this.on(floor) }, 20, () => far() < 0.06);
  }

  /** Jumps over the low beams of a laser lantern, just before one of them would hit. */
  overBeams(...at: Triple): Watch {
    const { sweepers } = this.level.obstacles;
    const sweeper = this.nearest(sweepers, at, ({ data }) => data.at);
    const { length, beams, spin } = sweeper.data;
    return () => {
      const { position, velocity } = this.level.player;
      for (let seconds = 0.02; seconds < 0.22; seconds += 0.02) {
        const x = position.x + velocity.x * seconds - sweeper.center.x;
        const z = position.z + velocity.z * seconds - sweeper.center.z;
        const turned = sweeper.drawAngle(1) + (spin * Math.PI * seconds) / 180;
        for (let i = 0; i < beams; i++) {
          const angle = turned + (i / beams) * Math.PI * 2;
          const along = Math.min(length, Math.max(0, x * Math.cos(angle) - z * Math.sin(angle)));
          if (Math.hypot(x - Math.cos(angle) * along, z + Math.sin(angle) * along) < 0.6) return true;
        }
      }
      return false;
    };
  }

  /** Stands at the edge of the reach of a laser lantern, until one of its beams has just gone by. */
  letBeam(x: number, z: number, ...at: Triple): void {
    const near = this.overBeams(...at);
    this.walk(x, z);
    this.go({ to: [x, z] }, 0.5, (here) => Math.hypot(here.x - x, here.z - z) < 0.1);
    this.go({ to: [x, z] }, 5, near);
    this.go({ to: [x, z] }, 5, (here) => !near(here));
  }

  /** Waits until a hammer has slammed and is on its way up again. */
  letSlam(move: Move, ...at: Triple): void {
    const hammer = this.nearest(this.level.obstacles.hammers, at, (each) => each.data.at);
    const { data } = hammer;
    const up = () => hammer.drawPosition(1).y - data.at[1] - data.size[1] / 2;
    this.go(move, 8, () => up() < 0.1);
    this.go(move, 8, () => up() > data.rise * 0.8);
  }

  /** Waits beside a pendulum until it has just gone by, towards `side` of the axis that it swings along. */
  letSwing(side: 1 | -1, ...at: Triple): void {
    const pendulum = this.nearest(this.level.obstacles.pendulums, at, ({ data }) => data.at);
    const { flip } = this.place;
    const way = flip === 'turned' || (flip && pendulum.data.along === 'x') ? -side : side;
    // A cog under your feet would take you along.
    const { x, z } = this.at;
    this.go({ to: [x, z] }, 8, () => pendulum.drawAngle(0) * way < 0.1 && pendulum.drawAngle(1) * way >= 0.1);
  }

  wait(seconds: number): void {
    for (let i = 0; i < seconds / STEP_SECONDS; i++) this.step({});
  }

  /** Waits for a platform at a height of its way up, gets on, and rides over the top until it is this high again. */
  rideWheel(wheel: Wheel, boards: number, leaves: number, jump?: Watch): void {
    const { at, along, spin } = wheel.data;
    const top = (floor: MovingFloor) => this.seen(floor.center).y + floor.size.y / 2;
    const goesUp = ({ center }: MovingFloor) => (along === 'z' ? center.z - at[2] : center.x - at[0]) * spin > 0;
    let floor: MovingFloor | undefined;
    this.go({}, 8, () => {
      floor = wheel.floors.find((each) => goesUp(each) && Math.abs(top(each) - boards) < 0.12);
      return floor !== undefined;
    });
    if (jump) this.board(floor!, jump);
    this.go({ to: this.on(floor!) }, 12, () => !goesUp(floor!) && top(floor!) < leaves);
    if (this.at.y < leaves - 0.6) throw new Error(`Fell off the wheel, to ${this.at.y}`);
  }

  press(name: string): void {
    (this.level.puzzles.switches.find((each) => each.name === name) as Button).takeHit(1, new Vector3());
  }

  isOn(name: string): boolean {
    return this.level.puzzles.switches.find((each) => each.name === name)!.on;
  }
}
