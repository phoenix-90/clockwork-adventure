import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import type { Mouse } from './Mouse';

const BAR_HEIGHT = 1.15;
const STRIDE_PER_METRE = 7;
const LEG_SWING = 0.75;
/** How far the key turns while the spring goes from full to empty, in radians. */
const KEY_TURNS = 9;
/** While it winds up, the key jumps from click to click. */
const CLICKS = 14;
const EYE_LIGHT = { empty: 0.12, calm: 0.7, hunting: 1.1, jumping: 2.4 };
const SPARK = '#ffd27a';

/** Draws a mouse: legs that whirr, a key that runs down and winds up again, and a chain that drags behind it. */
export class MouseView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly body: Object3D;
  private readonly bodyHeight: number;
  private readonly head: Object3D;
  private readonly key: Object3D;
  private readonly tail: Object3D;
  private readonly tailTip: Object3D;
  private readonly legs: { part: Object3D; phase: number; front: boolean }[];
  private readonly eyes: MeshBasicMaterial[] = [];
  private readonly bar: HealthBar;
  private wasAlive = true;
  private wasEmpty = false;
  private time = Math.random() * 10;
  /** From 0 (on its feet) to 1 (slumped down). */
  private slump = 0;
  private lean = 0;

  constructor(
    private readonly mouse: Mouse,
    library: ModelLibrary,
  ) {
    const { model } = mouse.tuning;
    this.model = library.create(model);
    const part = (name: string) => findPart(this.model, name, model);
    [this.body, this.head, this.key, this.tail, this.tailTip] = ['body', 'head', 'rotor_key', 'tail', 'tail_tip'].map(part);
    this.bodyHeight = this.body.position.y;
    // Legs across from each other move together.
    this.legs = [['front_left_leg', 0], ['back_right_leg', 0], ['front_right_leg', Math.PI], ['back_left_leg', Math.PI]].map(([name, phase]) => ({
      part: part(name as string),
      phase: phase as number,
      front: (name as string).startsWith('front'),
    }));
    part('eyes').traverse((each) => {
      if (each instanceof Mesh && each.material instanceof MeshBasicMaterial) this.eyes.push(each.material);
    });
    this.bar = new HealthBar(mouse.health, '#ff6a4d');
    this.parts = [this.model, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { mouse, model } = this;
    const { mood, walked, crouching, tension } = mouse;
    if (this.wasAlive && !mouse.alive) {
      scatterPieces(sparks, mouse.middle, 30, 7);
      steam.burst(mouse.middle, '#e6dcc4', 10, 2.5);
    }
    this.wasAlive = mouse.alive;
    model.visible = mouse.alive;
    model.position.copy(mouse.drawPosition(blend));
    model.quaternion.copy(mouse.drawRotation(blend));
    this.time += seconds;

    const empty = mood === 'rewinding';
    if (mouse.alive && empty && !this.wasEmpty) sparks.burst(mouse.middle.add(new Vector3(0, 0.35, 0)), SPARK, 8, 2);
    this.wasEmpty = empty;
    const inAir = mood === 'leaping' || mood === 'falling';
    // It gets up again shortly before it runs on.
    this.slump = MathUtils.damp(this.slump, empty && tension < 0.85 ? 1 : 0, 12, seconds);
    this.lean = MathUtils.damp(this.lean, inAir ? 0.35 : -0.16 * crouching, 16, seconds);

    const stride = walked * STRIDE_PER_METRE;
    const { body, head, tail, tailTip, time, slump } = this;
    body.position.y = this.bodyHeight - 0.09 * slump - 0.07 * crouching + Math.abs(Math.sin(stride)) * 0.03;
    body.rotation.x = this.lean;
    body.rotation.z = Math.sin(stride) * 0.05 + (empty ? Math.sin(time * 60) * 0.02 : 0);
    for (const { part, phase, front } of this.legs) {
      part.rotation.x = inAir ? (front ? 1 : -1) : Math.sin(stride + phase) * LEG_SWING * (1 - slump);
    }
    const sniff = mouse.mind === 'calm' ? Math.sin(time * 9) * 0.06 * Math.max(0, Math.sin(time * 1.3)) : 0;
    head.rotation.x = sniff - 0.4 * slump;
    head.rotation.y = mouse.mind === 'calm' ? Math.sin(time * 0.9) * 0.35 : 0;
    tail.rotation.y = Math.sin(time * 5 + stride * 0.4) * 0.3 * (1 - slump);
    tailTip.rotation.y = Math.sin(time * 5 + stride * 0.4 - 1) * 0.45 * (1 - slump);

    const turned = empty ? Math.floor(tension * CLICKS) / CLICKS : tension;
    this.key.rotation.y = turned * KEY_TURNS;
    const { calm, hunting, jumping } = EYE_LIGHT;
    const awake = mouse.hunting ? MathUtils.lerp(hunting, jumping, inAir ? 1 : crouching) : calm;
    for (const eye of this.eyes) eye.color.setScalar(MathUtils.lerp(awake, EYE_LIGHT.empty, slump));
    flashAfterHit(model, mouse.secondsSinceHit);

    this.bar.update(cameraRotation);
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }
}
