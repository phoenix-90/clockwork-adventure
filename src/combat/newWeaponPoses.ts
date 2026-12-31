import { MathUtils, type Object3D } from 'three';
import { heldAt, mixHeld, turnOf, type HeldPose } from '../render/heldPose';
import type { BowParts } from './BowParts';
import type { ClockworkBow } from './ClockworkBow';
import type { GramophoneParts } from './GramophoneParts';
import type { LanceParts } from './LanceParts';
import type { MagnetParts } from './MagnetParts';
import type { UmbrellaParts } from './UmbrellaParts';
import { recoilAt } from './recoil';

// How the newer weapons are held in first person, seen from the eyes. The first ones are in `FirstPersonWeapons.ts`.

/** The bow lies tilted, so that you can see past it: at rest, drawn, and while you take it out. */
const BOW = { rest: heldAt(0.08, -0.36, -0.82, 0.05, 0.06, -1.15), drawn: heldAt(0.05, -0.23, -0.86, 0.02, 0.02, -0.78), shown: heldAt(0.12, -0.34, -0.8, 0.3, 0.5, -1.4) };
const BOW_KICK_SECONDS = 0.3;
/** The umbrella: at rest, stretched out, open beside your view, and while you take it out. */
const UMBRELLA = {
  rest: heldAt(0.36, -0.4, -0.62, 0.34, 0.22),
  thrust: heldAt(0.27, -0.38, -0.94, 0.2, 0.14),
  open: heldAt(0.68, -0.6, -0.72, 0.1, 0.02),
  shown: heldAt(0.26, -0.36, -0.7, 0.9, 0.5),
};
/** The lance: at rest, in use, and while you take it out. */
const LANCE = { rest: heldAt(0.46, -0.56, -0.62, 0.2, 0.27, 0.04), busy: heldAt(0.41, -0.5, -0.7, 0.24, 0.27), shown: heldAt(0.26, -0.42, -0.8, 0.45, 0.6, 0.15) };
const LANCE_SHIVER = 0.012;
/** The magnet cannon: at rest, while it pulls, and while you take it out. */
const MAGNET = { rest: heldAt(0.38, -0.43, -0.5, 0.1, 0.12), busy: heldAt(0.33, -0.39, -0.54, 0.14, 0.14), shown: heldAt(0.22, -0.34, -0.66, 0.4, 0.7, 0.2) };
/** The gramophone: at rest, while it plays a tune, and while you take it out. */
const GRAMOPHONE = { rest: heldAt(0.47, -0.62, -0.64, 0.05, 0.16), busy: heldAt(0.41, -0.57, -0.68, 0.14, 0.2), shown: heldAt(0.26, -0.5, -0.74, 0.1, 0.9) };

const place = (model: Object3D, pose: HeldPose) => {
  model.position.copy(pose.place);
  model.quaternion.copy(turnOf(pose));
};
/** It is shown from the side while you take it out. */
const taken = (pose: HeldPose, shown: HeldPose, drawn: number) => mixHeld(shown, pose, MathUtils.smoothstep(drawn, 0.5, 1));
const shiver = (size: number) => (Math.random() - 0.5) * size;

export function poseBow(model: Object3D, { shotAge }: ClockworkBow, { drawn: pulled }: BowParts, drawn: number): void {
  place(model, taken(mixHeld(BOW.rest, BOW.drawn, MathUtils.smoothstep(pulled, 0, 0.35)), BOW.shown, drawn));
  const kick = recoilAt(shotAge, BOW_KICK_SECONDS);
  model.position.z -= 0.06 * kick;
  model.position.x += shiver(0.003 * pulled);
  model.position.y += shiver(0.003 * pulled);
}

export function poseUmbrella(model: Object3D, { thrust, open, jolt, kick }: UmbrellaParts, drawn: number): void {
  place(model, taken(mixHeld(mixHeld(UMBRELLA.rest, UMBRELLA.thrust, thrust), UMBRELLA.open, open), UMBRELLA.shown, drawn));
  model.position.z += 0.07 * jolt + 0.16 * kick;
  model.rotateX(0.05 * jolt + 0.18 * kick);
}

export function poseMagnet(model: Object3D, { power, jolt }: MagnetParts, drawn: number): void {
  place(model, taken(mixHeld(MAGNET.rest, MAGNET.busy, power), MAGNET.shown, drawn));
  model.position.x += shiver(0.005 * power);
  model.position.y += shiver(0.005 * power);
  model.position.z += 0.09 * jolt;
  model.rotateX(0.09 * jolt);
}

/** Each fist has a place of its own, seen from the eyes. */
export function poseFists(model: Object3D): void {
  model.position.set(0, 0, 0);
}

export function poseGramophone(model: Object3D, { pulse, playing }: GramophoneParts, drawn: number): void {
  place(model, taken(mixHeld(GRAMOPHONE.rest, GRAMOPHONE.busy, playing), GRAMOPHONE.shown, drawn));
  model.position.z += 0.05 * pulse;
  model.rotateX(0.05 * pulse);
}

export function poseLance(model: Object3D, { turning, biting, rushing }: LanceParts, drawn: number): void {
  place(model, taken(mixHeld(LANCE.rest, LANCE.busy, Math.max(turning, rushing)), LANCE.shown, drawn));
  const size = LANCE_SHIVER * (0.35 * turning + biting);
  model.position.x += shiver(size);
  model.position.y += shiver(size);
  model.position.z += 0.05 * biting - 0.12 * rushing;
}
