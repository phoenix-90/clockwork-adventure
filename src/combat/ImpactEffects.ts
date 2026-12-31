import { Vector3 } from 'three';
import type { CombatEvent } from './events';
import { atStrength, type RifleTuning } from './SteamRifle';

/** Which special picture is shown: black on white, white on black, or the normal one. */
export type ImpactFrame = 'none' | 'light' | 'dark';

const SHAKE_FADE_PER_SECOND = 9;
const SLAM_SHAKE = 0.5;
/** The rocket hammer lands, one of its blows hits somebody, and the cannon fires one or two barrels. */
const ROCKET_SHAKE = 1;
const HAMMER_SHAKE = 0.45;
const BLAST_SHAKE = [0.2, 0.5];
/** A bomb goes off, right next to you or this many metres away. The wrench hits somebody. */
const BOMB_SHAKE = { near: 0.7, range: 25 };
const WRENCH_SHAKE = 0.25;
const WRENCH_FREEZE = 0.035;
const STEAM_SHAKE = 0.3;
/** The umbrella gives back everything it can store, the lance hits a wall, and the drill bites. */
const UMBRELLA_SHAKE = 0.6;
const LANCE_SHAKE = 0.65;
const DRILL_SHAKE = 0.1;
/** A strong punch or an uppercut lands, and an enemy that you threw hits something. */
const PUNCH_SHAKE = 0.22;
const PUNCH_FREEZE = 0.03;
const CRASH_SHAKE = 0.45;
/** The revolver, and a bullet of it that bounces off a coin. */
const BULLET_SHAKE = { shot: 0.12, bounced: 0.28 };
/** A boss hits the floor, or shakes it. Further away than this many metres you hardly feel it. */
const BOSS_SHAKES: Partial<Record<CombatEvent['type'], number>> = {
  colossusSteps: 0.12,
  colossusSmashes: 0.7,
  colossusPounds: 0.9,
  colossusCrashes: 1,
  colossusRoars: 0.5,
  colossusFalls: 1,
  colossusCracks: 0.4,
  colossusLands: 1,
  colossusLastRoar: 0.5,
  // The camera is far away then.
  colossusExplodes: 2,
  lavaBursts: 0.8,
  geyserBlows: 0.3,
  coalLands: 0.25,
  hourkeeperCuts: 0.15,
  hourkeeperThrusts: 0.3,
  hourkeeperSticks: 0.7,
  hourkeeperSweeps: 0.25,
  hourkeeperChimes: 0.5,
  hourStrikes: 0.6,
  hourkeeperAppears: 0.25,
  hourkeeperTurnsHands: 0.3,
  hourkeeperShouts: 0.35,
  hourkeeperStaggers: 0.7,
  hourkeeperFalls: 0.6,
  midnightTolls: 0.5,
  dialBreaks: 1,
};
const BOSS_SHAKE_RANGE = 45;
/** The same for the mech, which is even heavier. */
const MECH_SHAKES: Partial<Record<CombatEvent['type'], number>> = {
  mechLands: 1,
  mechSteps: 0.17,
  mechJumps: 0.35,
  mechIgnites: 0.3,
  mechDashes: 0.5,
  mechBounces: 0.4,
  mechWakes: 0.2,
  missileExplodes: 0.3,
  mechCuts: 0.6,
  realityCuts: 0.25,
  realitySnaps: 1,
  railFires: 0.8,
  crownPierced: 1,
  crownExplodes: 1,
};
const MECH_SHAKE_RANGE = 150;
/** The katana goes through the last boss: everything stops, and the picture flashes. In seconds. */
const FINAL_BLOW = { freeze: 0.14, frame: 0.2 };
/** Seconds that everything stops when the hammer hits. */
const HAMMER_FREEZE = 0.06;

/**
 * Makes heavy hits feel heavy. For the rifle the game freezes, flashes black and white, and shakes. A shot that
 * goes through several victims only does so for the first. One freeze after another would feel
 * like stuttering. The others keep the shaking going.
 */
export class ImpactEffects {
  /** From 0 (calm) to 1 (strongest). */
  shake = 0;
  private freezeLeft = 0;
  private frameLeft = 0;
  private frameTime = 0;

  constructor(private readonly tuning: RifleTuning['impact']) {}

  /** While true, nothing in the game moves. */
  get frozen(): boolean {
    return this.freezeLeft > 0;
  }

  get frame(): ImpactFrame {
    if (this.frameLeft <= 0) return 'none';
    return this.frameLeft > this.frameTime / 2 ? 'light' : 'dark';
  }

  handle(events: readonly CombatEvent[], eyes = new Vector3()): void {
    for (const event of events) {
      const felt = BOSS_SHAKES[event.type];
      if (felt && 'point' in event) this.shakeBy(felt * Math.max(0, 1 - event.point.distanceTo(eyes) / BOSS_SHAKE_RANGE));
      const quake = MECH_SHAKES[event.type];
      if (quake && 'point' in event) this.shakeBy(quake * Math.max(0, 1 - event.point.distanceTo(eyes) / MECH_SHAKE_RANGE));
      if (event.type === 'crownPierced') {
        this.freezeLeft = Math.max(this.freezeLeft, FINAL_BLOW.freeze);
        this.frameTime = this.frameLeft = FINAL_BLOW.frame;
      }
      if (event.type === 'groundSlam') this.shakeBy(SLAM_SHAKE);
      if (event.type === 'anvilLands') this.shakeBy(SLAM_SHAKE * (1 + 2 * event.strength));
      if (event.type === 'rocketLands') this.shakeBy(ROCKET_SHAKE);
      if (event.type === 'blast') this.shakeBy(BLAST_SHAKE[event.barrels - 1]);
      if (event.type === 'bulletFlies') this.shakeBy(event.coins > 0 ? BULLET_SHAKE.bounced : BULLET_SHAKE.shot);
      if (event.type === 'bombExplodes') this.shakeBy(BOMB_SHAKE.near * Math.max(0, 1 - event.point.distanceTo(eyes) / BOMB_SHAKE.range));
      if (event.type === 'steamBlasts') this.shakeBy(STEAM_SHAKE);
      if (event.type === 'umbrellaBlasts') this.shakeBy(UMBRELLA_SHAKE * (0.4 + 0.6 * event.strength));
      if (event.type === 'lanceSlams') this.shakeBy(LANCE_SHAKE);
      if (event.type === 'magnetCrashes') this.shakeBy(CRASH_SHAKE);
      if (event.type !== 'impact' || !event.hurt) continue;
      if (event.kind === 'drill') this.shakeBy(DRILL_SHAKE);
      if (event.kind === 'wrench' || event.kind === 'ram') {
        this.shakeBy(WRENCH_SHAKE);
        this.freezeLeft = Math.max(this.freezeLeft, WRENCH_FREEZE);
      }
      if (event.kind === 'heavyPunch') {
        this.shakeBy(PUNCH_SHAKE);
        this.freezeLeft = Math.max(this.freezeLeft, PUNCH_FREEZE);
      }
      if (event.kind === 'hammer') {
        this.shakeBy(HAMMER_SHAKE);
        this.freezeLeft = Math.max(this.freezeLeft, HAMMER_FREEZE);
      }
      if (event.shotStrength === undefined) continue;
      const strength = event.shotStrength;
      this.shakeBy(atStrength(this.tuning.shake, strength));
      if (event.followUp) continue;
      this.freezeLeft = atStrength(this.tuning.freezeTime, strength);
      this.frameTime = atStrength(this.tuning.frameTime, strength);
      this.frameLeft = this.frameTime;
    }
  }

  private shakeBy(amount: number): void {
    this.shake = Math.max(this.shake, Math.min(1, amount));
  }

  /** Call for every game step, also while frozen. */
  step(dt: number): void {
    this.freezeLeft = Math.max(0, this.freezeLeft - dt);
  }

  /** Call for every picture, with real time. */
  update(seconds: number): void {
    this.frameLeft = Math.max(0, this.frameLeft - seconds);
    this.shake *= Math.exp(-SHAKE_FADE_PER_SECOND * seconds);
  }

  reset(): void {
    this.shake = 0;
    this.freezeLeft = 0;
    this.frameLeft = 0;
  }
}
