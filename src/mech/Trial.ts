import type { CombatEvents } from '../combat/events';
import type { PracticeTarget } from '../combat/PracticeTarget';
import { toVector, type TrialData } from '../world/roomData';
import type { Mech } from './Mech';

/** Waiting for the mech, before the first wave, in the middle of one, or before the next one. */
export type TrialPhase = 'idle' | 'starting' | 'fighting' | 'between';

/** Remembers the best time, in seconds. */
export interface BestTime {
  best: number | null;
}

const START_SECONDS = 3;
const PAUSE_SECONDS = 1.6;
/** The mech stands on the plate if it is no higher or lower than this. */
const PLATE_HEIGHT = 3;

/** The trial of the colosseum: waves of targets against the clock. The mech starts it by standing on the plate. */
export class Trial {
  phase: TrialPhase = 'idle';
  /** Counted from 1. */
  wave = 0;
  readonly waves: number;
  /** Seconds since the first wave came. */
  time = 0;
  /** Seconds until the next wave. */
  wait = 0;
  /** How it ended the last time, until it starts again. */
  result: { time: number; isBest: boolean } | null = null;
  /** Replaced by one that is kept between visits. */
  record: BestTime = { best: null };
  /** The mech has to step off the plate before it can start it again. */
  private armed = true;
  private readonly targets: PracticeTarget[];

  constructor(
    readonly data: TrialData,
    targets: readonly PracticeTarget[],
    private readonly events: CombatEvents,
  ) {
    this.targets = targets.filter(({ placement }) => placement.wave !== undefined);
    this.waves = Math.max(0, ...this.targets.map(({ placement }) => placement.wave ?? 0));
  }

  get running(): boolean {
    return this.phase !== 'idle';
  }

  /** How many targets of this wave are left. */
  get left(): number {
    return this.phase === 'fighting' ? this.ofWave.filter(({ alive }) => alive).length : 0;
  }

  step(dt: number, mech: Mech): void {
    const { plate, reach } = this.data;
    const distance = Math.hypot(mech.position.x - plate.at[0], mech.position.z - plate.at[2]);
    const driven = mech.phase === 'piloted';
    const pressed = driven && mech.grounded && distance < plate.radius && Math.abs(mech.position.y - plate.at[1]) < PLATE_HEIGHT;
    if (!this.running) {
      if (pressed && this.armed) this.start();
      this.armed = !pressed;
      return;
    }
    if (!driven || distance > reach) {
      this.stop();
      this.emit('trialEnds');
      return;
    }
    if (this.wave > 0) this.time += dt;
    if (this.phase === 'fighting') {
      if (this.left === 0) this.finishWave();
      return;
    }
    this.wait -= dt;
    if (this.wait <= 0) this.nextWave();
  }

  /** Everything is as if it had never begun, only the best time stays. */
  reset(): void {
    this.stop();
    this.result = null;
    this.armed = true;
  }

  private get ofWave(): PracticeTarget[] {
    return this.targets.filter(({ placement }) => placement.wave === this.wave);
  }

  private start(): void {
    this.phase = 'starting';
    this.wait = START_SECONDS;
    this.wave = 0;
    this.time = 0;
    this.result = null;
    this.emit('trialStarts');
  }

  private nextWave(): void {
    this.phase = 'fighting';
    this.wave++;
    for (const target of this.ofWave) target.appear();
    this.emit('trialWave');
  }

  private finishWave(): void {
    if (this.wave < this.waves) {
      this.phase = 'between';
      this.wait = PAUSE_SECONDS;
      return;
    }
    const { time, record } = this;
    const isBest = record.best === null || time < record.best;
    if (isBest) record.best = time;
    this.stop();
    // It does not begin again at once if the mech happens to stand on the plate.
    this.armed = false;
    this.result = { time, isBest };
    this.emit('trialWon');
  }

  private stop(): void {
    this.phase = 'idle';
    this.wave = 0;
    this.time = 0;
    this.wait = 0;
    for (const target of this.targets) target.dismiss();
  }

  private emit(type: 'trialStarts' | 'trialWave' | 'trialWon' | 'trialEnds'): void {
    this.events.emit({ type, point: toVector(this.data.plate.at) });
  }
}
