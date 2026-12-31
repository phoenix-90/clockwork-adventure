/**
 * The part of the mech in the last cut scene, in seconds from its start. The boss, the baron, the camera and the sounds
 * go by these times too: see DYING in crownScenes.ts.
 */
export const FINISH = {
  /** It takes the katana up slowly, and the light in its eyes comes on. */
  draws: 1.3,
  wakes: 1.55,
  /** It dashes in, and pierces the core. */
  dashes: 2.9,
  pierces: 3.55,
  /** It pulls the blade out and leaps back, then turns its back to the boss until that has blown up. */
  pulls: 6.3,
  turns: 6.95,
  turned: 7.95,
  /** It faces the wreck again while you see somebody else. */
  returns: 13,
  /** It holds the katana up to the crowd, and takes it down again. */
  raises: 16.95,
  lowers: 19.2,
  ends: 20,
  /** How far it stands from the middle of the boss, first and then, in metres. */
  gap: 15.5,
  away: 44,
};
/** Just before the hit everything is this much slower. */
const SLOW = { from: 3.16, to: 3.5, pace: 0.2, blend: 0.07 };

/** How fast time passes at a moment of the scene. 1 is normal. */
export function paceAt(age: number): number {
  const { from, to, pace, blend } = SLOW;
  const share = Math.min(Math.max((age - from) / blend, 0), 1) * Math.min(Math.max((to - age) / (blend / 2), 0), 1);
  return 1 - (1 - pace) * share;
}
