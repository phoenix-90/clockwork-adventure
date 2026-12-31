import { MathUtils } from 'three';

/** The cut scenes of a boss: before the fight, when its second and its third stage begin, and its end. */
export type SceneName = 'waking' | 'breaking' | 'igniting' | 'dying';
/** Most bosses have only two stages. */
export type TwoStageScene = Exclude<SceneName, 'igniting'>;

/** A cut scene that goes on now. */
export interface BossScene {
  name: SceneName;
  /** Seconds since it began, and in all. */
  age: number;
  length: number;
}

/** From 0 to 1, starting at a moment. */
export const since = (age: number, moment: number, seconds: number): number => MathUtils.smoothstep(age, moment, moment + seconds);
