import { Color, MathUtils, Vector3, type MeshBasicMaterial, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, lightsOf, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces, type Sparks } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import type { Inspector } from './Inspector';

const BAR_HEIGHT = 3;
const STRIDE_PER_METRE = 3;
const LEG_SWING = 0.55;
/** The light of its lantern. Brighter than white makes its halo larger. */
const CALM = new Color(0.62, 0.5, 0.34);
const HUNTING = new Color(1.15, 0.9, 0.55);
const ALARM = new Color(2.8, 0.16, 0.08);
const DARK = new Color(0.12, 0.1, 0.09);
/** The pliers: how far each jaw opens, and how the arm lifts and thrusts them, in radians. */
const JAW_OPEN = 0.62;
const ARM_BACK = 0.5;
const ARM_AHEAD = -0.75;
const SNAP_SECONDS = 0.1;
/** The left arm reaches up for the chain of the whistle, and pulls it. */
const REACH_UP = 2.5;
const PULL = 0.35;
const STEAM = '#f0ece0';
const DUST = '#b59a74';
const EMBER = '#ffb14a';

/** Draws a ticket inspector: its stride, its pliers, and a lantern that turns red before the whistle blows. */
export class InspectorView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly body: Object3D;
  private readonly bodyHeight: number;
  private readonly head: Object3D;
  private readonly legs: Object3D[];
  private readonly leftArm: Object3D;
  private readonly rightArm: Object3D;
  private readonly upperJaw: Object3D;
  private readonly lowerJaw: Object3D;
  private readonly whistle: Object3D;
  private readonly lantern: MeshBasicMaterial[];
  private readonly glow = CALM.clone();
  private readonly bar: HealthBar;
  private wasAlive = true;
  private lastMood: Inspector['mood'];
  private time = Math.random() * 10;
  /** Smoothed: how far the jaws are open, how the arms are lifted, and how far it hangs forwards. */
  private open = 0;
  private arm = 0;
  private reach = 0;
  private slump = 0;

  constructor(
    private readonly inspector: Inspector,
    library: ModelLibrary,
  ) {
    const { model } = inspector.tuning;
    this.model = library.create(model);
    const part = (name: string) => findPart(this.model, name, model);
    [this.body, this.head, this.leftArm, this.rightArm, this.upperJaw, this.lowerJaw, this.whistle] = ['body', 'head', 'left_arm', 'right_arm', 'upper_jaw', 'lower_jaw', 'whistle'].map(part);
    this.bodyHeight = this.body.position.y;
    this.legs = ['left_leg', 'right_leg'].map(part);
    this.lantern = lightsOf(part('lantern'));
    this.bar = new HealthBar(inspector.health, '#ff6a4d');
    this.lastMood = inspector.mood;
    this.parts = [this.model, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { inspector, model } = this;
    if (this.wasAlive && !inspector.alive) {
      scatterPieces(sparks, inspector.middle, 70, 9);
      steam.burst(inspector.middle, DUST, 35, 4);
    }
    this.wasAlive = inspector.alive;
    model.visible = inspector.alive;
    model.position.copy(inspector.drawPosition(blend));
    model.quaternion.copy(inspector.drawRotation(blend));
    this.time += seconds;

    this.poseBody(seconds);
    this.posePliers(seconds);
    this.light(seconds);
    flashAfterHit(model, inspector.secondsSinceHit);
    if (inspector.alive) this.puff(seconds, sparks, steam);
    this.bar.update(cameraRotation);
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }

  private poseBody(seconds: number): void {
    const { inspector, body, head, legs, time } = this;
    const { mood, walked, whistling } = inspector;
    const stunned = mood === 'stunned';
    this.slump = MathUtils.damp(this.slump, stunned ? 1 : 0, stunned ? 12 : 6, seconds);
    const stride = walked * STRIDE_PER_METRE;
    legs.forEach((leg, i) => void (leg.rotation.x = Math.sin(stride + i * Math.PI) * LEG_SWING));
    body.position.y = this.bodyHeight + Math.abs(Math.cos(stride)) * 0.04 - 0.05 * this.slump;
    body.rotation.x = -0.42 * this.slump + 0.05 * whistling;
    body.rotation.z = Math.sin(stride) * 0.04 + Math.sin(time * 60) * 0.018 * whistling;
    head.rotation.x = -0.5 * this.slump;
    // It looks around while nobody is there, and its head swings loosely while it is stunned.
    head.rotation.y = inspector.mind === 'calm' ? Math.sin(time * 0.7) * 0.55 : 0;
    head.rotation.z = Math.sin(time * 7) * 0.28 * this.slump;

    const pulls = mood === 'whistling' || mood === 'blowing';
    this.reach = MathUtils.damp(this.reach, pulls ? 1 : 0, 9, seconds);
    this.leftArm.rotation.x = Math.sin(stride) * 0.35 * (1 - this.reach) + (REACH_UP - (mood === 'blowing' ? PULL : 0)) * this.reach - 0.25 * this.slump;
    this.whistle.scale.y = mood === 'blowing' ? 1 + Math.sin(time * 70) * 0.04 : 1;
  }

  private posePliers(seconds: number): void {
    const { mood, moodAge, winding, walked } = this.inspector;
    if (mood === 'winding') {
      this.open = MathUtils.smoothstep(winding, 0, 0.7);
      this.arm = ARM_BACK * MathUtils.smoothstep(winding, 0, 0.6);
    } else if (mood === 'resting' && moodAge < 0.35) {
      const share = Math.min(1, moodAge / SNAP_SECONDS);
      this.open = 1 - share;
      this.arm = MathUtils.lerp(ARM_BACK, ARM_AHEAD, share);
    } else {
      // It clacks them now and then.
      const clack = mood === 'ready' ? Math.max(0, Math.sin(this.time * 2.3)) ** 12 * 0.5 : 0;
      this.open = MathUtils.damp(this.open, clack, 14, seconds);
      this.arm = MathUtils.damp(this.arm, -Math.sin(walked * STRIDE_PER_METRE) * 0.12 + 0.35 * this.slump, 7, seconds);
    }
    this.upperJaw.rotation.x = JAW_OPEN * this.open;
    this.lowerJaw.rotation.x = -JAW_OPEN * this.open;
    this.rightArm.rotation.x = this.arm;
  }

  private light(seconds: number): void {
    const { inspector, glow, time } = this;
    const { mood, hunting } = inspector;
    if (mood === 'whistling' || mood === 'blowing') glow.copy(ALARM).multiplyScalar(0.72 + 0.28 * Math.sin(time * 22));
    else if (mood === 'stunned') glow.copy(DARK).lerp(HUNTING, Math.random() < 0.12 ? 0.8 : 0);
    else glow.lerp(hunting ? HUNTING : CALM, 1 - Math.exp(-7 * seconds));
    for (const light of this.lantern) light.color.copy(glow);
  }

  private puff(seconds: number, sparks: Sparks, steam: Sparks): void {
    const { mood } = this.inspector;
    const isNew = mood !== this.lastMood;
    this.lastMood = mood;
    const top = () => this.whistle.localToWorld(new Vector3(0, 0.4, 0));
    if (isNew && mood === 'blowing') steam.burst(top(), STEAM, 26, 4.5);
    if (mood === 'blowing' && Math.random() < 60 * seconds) steam.burst(top(), STEAM, 2, 3.5);
    if (mood === 'whistling' && Math.random() < 18 * seconds) steam.burst(top(), STEAM, 1, 1);
    if (isNew && mood === 'stunned') sparks.burst(this.head.getWorldPosition(new Vector3()).add(new Vector3(0, 0.3, 0)), EMBER, 26, 5);
    if (mood === 'stunned' && Math.random() < 9 * seconds) sparks.burst(top(), EMBER, 2, 2);
  }
}
