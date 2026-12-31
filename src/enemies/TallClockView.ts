import { MathUtils, Vector3, type MeshBasicMaterial, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, lightsOf, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces, type Sparks } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import { ShockWavesView } from './ShockWavesView';
import type { TallClock } from './TallClock';

const BAR_HEIGHT = 3;
const RING_COLOR = '#ffd27a';
/** How far its legs lift it, like in `tools/clock-shapes.mjs`. */
const LIFT = 7 / 16;
/** What is left of a leg while it is folded up in the base. */
const FOLDED = 0.06;
const STRIDE_PER_METRE = 3.4;
const LEG_SWING = 0.5;
/** The door opens to the side, in radians. */
const DOOR_OPEN = 2;
/** Light of the dial, the eyes and the heart: asleep, awake, and right before an attack or with the door open. */
const DIAL_LIGHT = [0.42, 0.95, 1.7] as const;
const EYE_LIGHT = [0.06, 1.1, 2.4] as const;
const HEART_LIGHT = [0.35, 1.5] as const;
/** The hands of a sleeping clock tick backwards. That is how you can tell it from the others. */
const TICKS_PER_SECOND = 1.25;
const TICK = -Math.PI / 15;
const HAND_SPEED = 7;
/** The pendulum: how it swings in the trunk, and how it reaches out for you. */
const SWAY = 0.13;
const REACH_OUT = 1.42;
const SWEEP = 1.3;
const SWEEP_SECONDS = 0.17;
const STRETCH = 2.1;
/** It comes this far out of the trunk first, in metres. */
const COME_OUT = 0.3;
const STEAM = '#e8dcc4';
const DUST = '#b59a74';
const EMBER = '#ffb14a';

/** Draws a tall clock: furniture at first, then its legs, its pendulum, and the door in front of its heart. */
export class TallClockView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly body: Object3D;
  private readonly legs: Object3D[];
  private readonly heights: Map<Object3D, number>;
  private readonly door: Object3D;
  private readonly heart: Object3D;
  private readonly hourHand: Object3D;
  private readonly minuteHand: Object3D;
  private readonly pendulum: Object3D;
  private readonly bob: Object3D;
  private readonly pendulumDepth: number;
  private readonly dialLight: MeshBasicMaterial[];
  private readonly eyeLight: MeshBasicMaterial[];
  private readonly heartLight: MeshBasicMaterial[];
  private readonly bar: HealthBar;
  private readonly rings: ShockWavesView;
  private wasAlive = true;
  private lastMood: TallClock['mood'];
  private time = Math.random() * 10;
  private hands = Math.random() * 6;
  /** From 0 (in the trunk) to 1 (stretched out ahead), and to which side it points. */
  private reach = 0;
  private sweep = 0;

  constructor(
    private readonly clock: TallClock,
    library: ModelLibrary,
  ) {
    const { model } = clock.tuning;
    this.model = library.create(model);
    const part = (name: string) => findPart(this.model, name, model);
    this.body = part('body');
    this.legs = ['left_leg', 'right_leg'].map(part);
    this.heights = new Map([this.body, ...this.legs].map((each) => [each, each.position.y]));
    [this.door, this.heart, this.hourHand, this.minuteHand, this.pendulum, this.bob] = ['door', 'heart', 'hour_hand', 'minute_hand', 'pendulum', 'bob'].map(part);
    this.pendulum.rotation.order = 'YXZ';
    this.pendulumDepth = this.pendulum.position.z;
    [this.dialLight, this.eyeLight, this.heartLight] = ['dial', 'eyes', 'heart'].map((name) => lightsOf(part(name)));
    this.bar = new HealthBar(clock.health, '#ff6a4d');
    this.rings = new ShockWavesView(clock.tuning.chime, RING_COLOR);
    this.lastMood = clock.mood;
    this.parts = [this.model, this.bar.group, this.rings.mesh];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { clock, model } = this;
    if (this.wasAlive && !clock.alive) {
      scatterPieces(sparks, clock.middle, 70, 9);
      steam.burst(clock.middle, DUST, 35, 4);
    }
    this.wasAlive = clock.alive;
    model.visible = clock.alive;
    model.position.copy(clock.drawPosition(blend));
    model.quaternion.copy(clock.drawRotation(blend));
    this.time += seconds;

    this.poseBody();
    this.poseHands(seconds);
    this.posePendulum(seconds);
    const open = clock.mood === 'open' ? 1 : 0;
    this.door.rotation.y = MathUtils.damp(this.door.rotation.y, DOOR_OPEN * open, open ? 16 : 9, seconds);
    this.heart.rotation.z += (0.5 + 2.5 * open) * seconds;
    this.light(open);
    flashAfterHit(model, clock.secondsSinceHit);
    if (clock.alive) this.puff(seconds, sparks, steam);
    this.rings.update(clock.waves, blend);

    this.bar.update(cameraRotation);
    // The bar of one that went back to sleep would give it away.
    if (clock.disguised) this.bar.group.visible = false;
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }

  private poseBody(): void {
    const { body, legs, clock, time } = this;
    const { mood, walked, chiming, winding } = clock;
    const up = MathUtils.smoothstep(clock.awake, 0.1, 0.9);
    for (const part of [body, ...legs]) part.position.y = this.heights.get(part)! - LIFT * (1 - up);
    const stride = walked * STRIDE_PER_METRE;
    legs.forEach((leg, i) => {
      leg.scale.y = MathUtils.lerp(FOLDED, 1, up);
      leg.rotation.x = Math.sin(stride + i * Math.PI) * LEG_SWING * up;
    });
    const rattle = mood === 'waking' ? Math.sin(Math.PI * clock.awake) : chiming;
    body.rotation.z = Math.sin(stride) * 0.07 * up + Math.sin(time * 55) * 0.035 * rattle;
    // It leans back before it swings, and hangs forwards while its door is open.
    body.rotation.x = 0.12 * winding + 0.06 * chiming - (mood === 'open' ? 0.09 + Math.sin(time * 5) * 0.02 : 0);
  }

  private poseHands(seconds: number): void {
    const { mood } = this.clock;
    if (mood === 'asleep' || mood === 'settling') {
      this.hands = MathUtils.euclideanModulo(this.hands, 2 * Math.PI * 12);
      const angle = this.hands + Math.floor(this.time * TICKS_PER_SECOND) * TICK;
      this.minuteHand.rotation.z = angle;
      this.hourHand.rotation.z = angle / 12;
      return;
    }
    if (mood === 'chiming' || mood === 'open') {
      // Both point up at the full hour.
      for (const hand of [this.minuteHand, this.hourHand]) {
        const turns = Math.round(hand.rotation.z / (2 * Math.PI)) * 2 * Math.PI;
        hand.rotation.z = MathUtils.damp(hand.rotation.z, turns, 10, seconds);
      }
      return;
    }
    this.minuteHand.rotation.z += HAND_SPEED * seconds;
    this.hourHand.rotation.z += (HAND_SPEED / 3) * seconds;
  }

  private posePendulum(seconds: number): void {
    const { mood, moodAge, winding, tuning } = this.clock;
    const { pendulum, bob, time } = this;
    if (mood === 'winding') {
      this.reach = winding ** 0.7;
      this.sweep = SWEEP * MathUtils.smoothstep(winding, 0.2, 0.8);
    } else if (mood === 'resting' && moodAge < tuning.strike.recovery * 0.35) {
      this.reach = 1;
      this.sweep = MathUtils.lerp(SWEEP, -SWEEP, Math.min(1, moodAge / SWEEP_SECONDS));
    } else {
      this.reach = MathUtils.damp(this.reach, 0, 7, seconds);
      this.sweep = MathUtils.damp(this.sweep, 0, 9, seconds);
    }
    const stretch = MathUtils.lerp(1, STRETCH, this.reach);
    pendulum.rotation.set(REACH_OUT * this.reach, this.sweep * this.reach, Math.sin(time * Math.PI) * SWAY * (1 - this.reach));
    pendulum.position.z = this.pendulumDepth - COME_OUT * this.reach;
    pendulum.scale.y = stretch;
    bob.scale.y = 1 / stretch;
  }

  private light(open: number): void {
    const { awake, winding, chiming } = this.clock;
    const alarm = Math.max(winding, chiming);
    const glow = ([asleep, up, most]: readonly [number, number, number]) => MathUtils.lerp(MathUtils.lerp(asleep, up, awake), most, alarm);
    for (const light of this.dialLight) light.color.setScalar(glow(DIAL_LIGHT));
    for (const light of this.eyeLight) light.color.setScalar(glow(EYE_LIGHT));
    const beat = 1 + 0.25 * Math.sin(this.time * 12) * open;
    for (const light of this.heartLight) light.color.setScalar(MathUtils.lerp(...HEART_LIGHT, open) * beat);
  }

  private puff(seconds: number, sparks: Sparks, steam: Sparks): void {
    const { clock, model } = this;
    const { mood } = clock;
    const isNew = mood !== this.lastMood;
    this.lastMood = mood;
    if (isNew && mood === 'waking') steam.burst(model.position.clone().setY(model.position.y + 0.15), DUST, 22, 2);
    if (isNew && mood === 'open') {
      const front = this.door.parent!.localToWorld(new Vector3(0, 1.4, -0.5));
      steam.burst(front, STEAM, 16, 2.5);
      sparks.burst(front, EMBER, 14, 4);
    }
    if (mood === 'open' && Math.random() < 14 * seconds) {
      steam.burst(this.heart.getWorldPosition(new Vector3()), STEAM, 1, 1);
    }
  }
}
