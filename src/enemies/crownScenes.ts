import { FINISH } from '../mech/finish';
import type { SceneName } from './bossScenes';

/** What happens when, in seconds from the start of a scene. The camera has its own times in `SceneCamera.ts`. */
export const WAKING = {
  length: 11.4,
  /** Baron Ferrum takes off the hat, and puts it on again. */
  greets: 0.7,
  covers: 2.5,
  /** They step on the hatch, and it takes them down. */
  drops: 3.1,
  gone: 3.9,
  /** The Crown Engine comes up through the floor until it stands. */
  rises: 4.3,
  stands: 7.6,
  /** Its lights come on, and it lifts its hammer. */
  lights: 7.9,
  roars: 8.7,
  title: 8.6,
};
export const BREAKING = {
  length: 8.2,
  /** It falls on one knee. */
  kneels: 0.5,
  /** Steam comes out of every joint, until its armor flies off. */
  steams: 1.2,
  bursts: 2.7,
  /** The arms with the saws come out of its back. */
  unfolds: 3.9,
  unfolded: 5.1,
  /** Pistons shoot out of the sand around it. */
  pistons: 5.5,
  roars: 6.2,
};
export const IGNITING = {
  length: 8.6,
  staggers: 0.3,
  /** Its hammer falls out of its hand. */
  loses: 0.9,
  /** The baron kicks against the broken hatch, twice, and it flies off. */
  kicks: [1.9, 2.5],
  opens: 3.1,
  /** The core lights up. */
  ignites: 3.7,
  /** Molten brass runs over the edge of the sand. */
  floods: 5,
  flooded: 6.6,
  roars: 7,
};
export const DYING = {
  length: 20.3,
  kneels: 0.5,
  /** The katana goes through its core, and comes out again. */
  pierced: FINISH.pierces,
  freed: FINISH.pulls,
  /** The baron looks down at the blade, and then up again. */
  looksDown: 5.1,
  looksUp: 5.95,
  /** Its four chimneys go out, one after the other. */
  chimneys: [7.6, 8.2, 8.8, 9.3],
  explodes: 10,
  /** The baron shakes his fist, high above the stands. */
  shakesFist: 13.7,
  /** His hat comes down again, and lies in the sand. */
  hatFalls: 14.7,
  hatLands: 16.4,
  cheers: 17.1,
  title: 17.4,
  /** The gates of the arena open. */
  gates: 18.8,
};
export const SCENE_LENGTHS: Record<SceneName, number> = {
  waking: WAKING.length,
  breaking: BREAKING.length,
  igniting: IGNITING.length,
  dying: DYING.length,
};
