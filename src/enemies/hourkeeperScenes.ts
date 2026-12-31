import type { TwoStageScene as SceneName } from './bossScenes';

/** What happens when, in seconds from the start of a scene. The camera has its own times in `SceneCamera.ts`. */
export const WAKING = {
  length: 7.4,
  /** Its eyes light up behind the mask. */
  eyes: 2.6,
  rises: 3.4,
  /** It pulls its sword out of the floor and swings it onto its shoulder. */
  draws: 4.5,
  title: 5.1,
};
export const BREAKING = {
  length: 8,
  /** It vanishes from where it was, and is back in the middle of the dial. */
  gone: 0.45,
  back: 0.9,
  /** The clock strikes midnight. */
  tolls: [1.2, 2, 2.8, 3.6],
  /** Four numbers of the dial crack, and then they fall. */
  cracks: 3.6,
  /** It raises both swords, and everything glows red. */
  burns: 5.9,
};
export const DYING = {
  length: 8.8,
  /** It staggers, and falls on its knees behind its sword. */
  kneels: 1.5,
  /** Its clockwork ticks, slower and slower. */
  ticks: [2.2, 2.7, 3.35, 4.2],
  /** It stops. Its eyes go out, and nothing moves. */
  stops: 4.9,
  /** It falls apart into cogs, and only its sword is left. */
  falls: 5.8,
  /** The gates of the arena open. */
  gates: 6.9,
  title: 7.1,
};
export const SCENE_LENGTHS: Record<SceneName, number> = { waking: WAKING.length, breaking: BREAKING.length, dying: DYING.length };
