import { element } from './dom';

export interface TrialStatus {
  running: boolean;
  /** Counted from 1. 0 before the first wave. */
  wave: number;
  waves: number;
  /** How many targets are left in this wave. */
  left: number;
  /** Seconds since the first wave came, and until the next one. */
  time: number;
  wait: number;
  best: number | null;
  /** The time of the last trial, and if it was the best one. */
  result: { time: number; isBest: boolean } | null;
}

/** Seconds as minutes, seconds and tenths. */
export function clock(seconds: number): string {
  const tenths = Math.floor(seconds * 10);
  const [minutes, rest] = [Math.floor(tenths / 600), tenths % 600];
  return `${minutes}:${String(Math.floor(rest / 10)).padStart(2, '0')}.${rest % 10}`;
}

/** The trial of the colosseum at the top of the screen: the wave, the time and the best time. */
export class TrialPanel {
  private readonly title = element('div', 'trial-title');
  private readonly time = element('div', 'trial-time');
  private readonly best = element('div', 'trial-best');
  readonly root = element('div', 'trial', '', this.title, this.time, this.best);

  /** Null hides it. */
  update(status: TrialStatus | null): void {
    this.root.hidden = !status;
    if (!status) return;
    this.root.dataset.running = String(status.running);
    this.title.textContent = titleOf(status);
    this.time.textContent = clock(status.running ? status.time : (status.result?.time ?? 0));
    this.time.hidden = !status.running && !status.result;
    this.best.textContent = status.best === null ? 'No best time yet' : `Best time ${clock(status.best)}`;
  }
}

function titleOf({ running, wave, waves, left, wait, result }: TrialStatus): string {
  if (!running) return result ? (result.isBest ? 'New best time!' : 'You beat all waves') : 'Step on the plate in the middle';
  if (left === 0) return `Wave ${wave + 1} of ${waves} in ${Math.max(1, Math.ceil(wait))}`;
  return `Wave ${wave} of ${waves} · ${left} left`;
}
