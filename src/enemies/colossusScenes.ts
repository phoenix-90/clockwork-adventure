import type { TwoStageScene as SceneName } from './bossScenes';

/** What happens when, in seconds from the start of a scene. The camera has its own times in `SceneCamera.ts`. */
export const WAKING = {
  length: 7.6,
  /** Its red eye lights up. */
  eye: 3,
  /** The furnace on its back catches fire. */
  fire: 3.6,
  /** It gets up. */
  rises: 4.1,
  roars: 5.2,
};
export const BREAKING = {
  length: 6.3,
  /** Its knees hit the floor. */
  falls: 0.4,
  /** Cracks run over its body until the lava bursts out. */
  cracks: 0.9,
  bursts: 3.4,
  roars: 3.8,
};
export const DYING = {
  length: 9,
  /** It staggers back until here. Then it reaches for you with one claw. */
  reaches: 1.5,
  /** Its legs give way. The last boom in `colossus-falls.wav` comes at the same time. */
  kneels: 2.6,
  /** Its cracks get brighter and brighter. */
  glows: 3.5,
  roars: 4.2,
  /** The roar breaks off, and its eye goes out. */
  chokes: 5.2,
  explodes: 5.5,
  /** Its pieces are back on the floor. */
  lands: 6.6,
  /** The gates of the arena open. */
  gates: 7,
  title: 7.2,
};
export const SCENE_LENGTHS: Record<SceneName, number> = { waking: WAKING.length, breaking: BREAKING.length, dying: DYING.length };
