import { MathUtils, Vector3, type MeshBasicMaterial, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, lightsOf, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import type { Suitcase } from './Suitcase';

const BAR_HEIGHT = 1.3;
/** How far its legs lift it, like in `tools/suitcase-shapes.mjs`. */
const LIFT = 3 / 16;
/** What is left of a leg while it is folded up. */
const FOLDED = 0.08;
const STRIDE_PER_METRE = 6;
/** How far the lid is open, in radians: ajar while it runs, before a jump, in a jump, and after it. */
const AJAR = 0.16;
const CROUCHED = 0.3;
const GAPING = 1.05;
const WIDE = 1.35;
/** While it sleeps, its lid rattles for a moment every few seconds. That is how you can tell it from the others. */
const WIGGLE = { every: 3.4, seconds: 0.55, lid: 0.075, turn: 0.035 };
const EYE_LIGHT = { hunting: 1.2, jumping: 2.6, open: 0.7 };
const DUST = '#b59a74';
const LEATHER = '#8a5630';

/** Draws a suitcase: luggage at first, then its little legs, its teeth and its tongue. */
export class SuitcaseView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly body: Object3D;
  private readonly bodyHeight: number;
  private readonly lid: Object3D;
  private readonly tongue: Object3D;
  private readonly legs: { part: Object3D; height: number; phase: number }[];
  private readonly eyes: MeshBasicMaterial[];
  private readonly bar: HealthBar;
  private wasAlive = true;
  private wasAwake = false;
  private time = Math.random() * 10;
  /** Smoothed: how far the lid is open, and how far it leans back. */
  private open = 0;
  private lean = 0;

  constructor(
    private readonly suitcase: Suitcase,
    library: ModelLibrary,
  ) {
    const { model } = suitcase.tuning;
    this.model = library.create(model);
    const part = (name: string) => findPart(this.model, name, model);
    [this.body, this.lid, this.tongue] = ['body', 'lid', 'tongue'].map(part);
    this.bodyHeight = this.body.position.y;
    // Legs across from each other move together.
    this.legs = [['front_left_leg', 0], ['back_right_leg', 0], ['front_right_leg', Math.PI], ['back_left_leg', Math.PI]].map(([name, phase]) => {
      const leg = part(name as string);
      return { part: leg, height: leg.position.y, phase: phase as number };
    });
    this.eyes = lightsOf(part('eyes'));
    this.bar = new HealthBar(suitcase.health, '#ff6a4d');
    this.parts = [this.model, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { suitcase, model, body } = this;
    const { mood, walked, crouching, awake, disguised } = suitcase;
    if (this.wasAlive && !suitcase.alive) {
      scatterPieces(sparks, suitcase.middle, 26, 7);
      steam.burst(suitcase.middle, LEATHER, 16, 3.5);
    }
    this.wasAlive = suitcase.alive;
    model.visible = suitcase.alive;
    model.position.copy(suitcase.drawPosition(blend));
    model.quaternion.copy(suitcase.drawRotation(blend));
    this.time += seconds;
    if (suitcase.alive && awake > 0 && !this.wasAwake) steam.burst(model.position.clone().add(new Vector3(0, 0.1, 0)), DUST, 14, 2);
    this.wasAwake = awake > 0;

    const { time } = this;
    const inAir = mood === 'leaping' || mood === 'falling';
    const up = MathUtils.smoothstep(awake, 0.1, 0.9);
    const stride = walked * STRIDE_PER_METRE;
    const wiggle = disguised ? wiggleAt(time) : 0;
    const wanted = mood === 'open' ? WIDE : mood === 'leaping' ? GAPING : mood === 'crouching' ? CROUCHED * crouching : awake === 1 ? AJAR + Math.max(0, Math.sin(stride * 2)) * 0.14 : 0;
    this.open = MathUtils.damp(this.open, wanted, mood === 'leaping' ? 24 : 13, seconds);
    this.lean = MathUtils.damp(this.lean, inAir ? 0.3 : 0.2 * crouching, 16, seconds);
    // The lid hinges at the back. A shut one shuts completely.
    this.lid.rotation.x = (this.open < 0.004 ? 0 : this.open) + WIGGLE.lid * Math.abs(wiggle) + (mood === 'waking' ? Math.abs(Math.sin(time * 40)) * 0.12 : 0);

    // It gets along in hops.
    const hop = mood === 'ready' ? Math.abs(Math.sin(stride)) * 0.1 : 0;
    body.position.y = this.bodyHeight - LIFT * (1 - up) - 0.06 * crouching + hop;
    body.rotation.x = this.lean + (mood === 'open' ? Math.sin(time * 6) * 0.04 : 0);
    body.rotation.z = Math.sin(stride) * 0.09 * up + Math.sin(time * 50) * 0.03 * crouching;
    body.rotation.y = WIGGLE.turn * wiggle;
    for (const { part, height, phase } of this.legs) {
      part.scale.y = MathUtils.lerp(FOLDED, 1, up);
      part.position.y = height - LIFT * (1 - up) + hop;
      part.visible = awake > 0;
      part.rotation.x = inAir ? 0.8 : Math.sin(stride + phase) * 0.8;
    }
    const out = MathUtils.smoothstep(this.open, 0.45, 1);
    this.tongue.visible = out > 0;
    this.tongue.scale.set(1, 1, Math.max(0.01, out));
    this.tongue.rotation.y = Math.sin(time * 9) * 0.12;
    const light = mood === 'open' ? EYE_LIGHT.open : MathUtils.lerp(EYE_LIGHT.hunting, EYE_LIGHT.jumping, inAir ? 1 : crouching);
    for (const eye of this.eyes) eye.color.setScalar(light * up);
    flashAfterHit(model, suitcase.secondsSinceHit);

    this.bar.update(cameraRotation);
    // The bar of one that went back to sleep would give it away.
    if (disguised) this.bar.group.visible = false;
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }
}

/** From -1 to 1. Mostly it is 0. */
function wiggleAt(time: number): number {
  const age = time % WIGGLE.every;
  return age < WIGGLE.seconds ? Math.sin((age / WIGGLE.seconds) * Math.PI) * Math.sin(age * 55) : 0;
}
