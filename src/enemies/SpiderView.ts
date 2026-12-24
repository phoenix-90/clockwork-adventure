import { MathUtils, Vector3, type Object3D, type Quaternion } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces, type Sparks } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import type { Spider } from './Spider';

const LEG_COUNT = 8;
const STRIDE_PER_METRE = 4.5;
const LEG_SWING = 0.26;
const LEG_LIFT = 0.24;
/** How far a lifted leg folds at its knee. */
const KNEE_BEND = 1.4;
/** Lifts all feet as far as the body ducks, so they stay on the ground. */
const CROUCH_LIFT = 0.24;
const UP = new Vector3(0, 1, 0);
/** Above its back, in metres. */
const BAR_HEIGHT = 1.6;
/** The valves on its back. */
const CHIMNEYS = [new Vector3(-0.11, 0.9, -0.09), new Vector3(0.11, 0.9, -0.09)];
const PUFFS_PER_SECOND = 5;
const CLOUD_PUFFS_PER_SECOND = 130;
/** Steam slows down and fades, so it starts faster than its radius needs. */
const CLOUD_SPEED_PER_METRE = 1.5;

interface Leg {
  part: Object3D;
  /** Everything below the knee. */
  shin: Object3D;
  /** Turning around this lifts the foot towards the body. */
  hinge: Vector3;
  side: number;
  phase: number;
}

/** Draws a spider: its legs, snapping jaws, leaps, and all of its steam. */
export class SpiderView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly legs: Leg[] = [];
  private readonly leftJaw: Object3D;
  private readonly rightJaw: Object3D;
  private readonly noseCog: Object3D;
  private readonly bar: HealthBar;
  private wasAlive = true;
  private bite = 0;
  private seconds = 0;

  constructor(
    private readonly spider: Spider,
    library: ModelLibrary,
  ) {
    const { model } = spider.tuning;
    this.model = library.create(model);
    for (let i = 0; i < LEG_COUNT; i++) {
      const part = findPart(this.model, `leg_${i + 1}`, model);
      const shin = findPart(part, `shin_${i + 1}`, model);
      const outwards = shin.position.clone().setY(0).normalize();
      const hinge = new Vector3().crossVectors(UP, outwards);
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? 1 : -1;
      // Neighbouring legs move in turns, so four feet are always down.
      this.legs.push({ part, shin, hinge, side, phase: (row + i) % 2 === 0 ? 0 : Math.PI });
    }
    this.leftJaw = findPart(this.model, 'left_jaw', model);
    this.rightJaw = findPart(this.model, 'right_jaw', model);
    this.noseCog = findPart(this.model, 'nose_cog', model);
    this.bar = new HealthBar(spider.health, '#ff6a4d');
    this.parts = [this.model, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam, hotCloud }: EnemyPicture): void {
    const { spider, model } = this;
    if (this.wasAlive && !spider.alive) {
      scatterPieces(sparks, spider.middle, 75, 9);
      steam.burst(spider.middle, '#e8dccb', 40, 4);
    }
    this.wasAlive = spider.alive;
    model.visible = spider.alive;

    this.seconds += seconds;
    const rotation = spider.drawRotation(blend);
    model.position.copy(spider.drawPosition(blend));
    model.quaternion.copy(rotation);
    this.poseLegs();
    this.poseBite(seconds);
    this.poseBody();
    this.noseCog.rotation.z = spider.walked * 2;
    flashAfterHit(model, spider.secondsSinceHit);
    this.placeBar(rotation, cameraRotation);
    if (spider.alive) this.puff(seconds, steam);
    if (spider.alive && spider.steaming) this.blowSteam(seconds, hotCloud);
  }

  private poseLegs(): void {
    const { walked, rearing, crouching, mood } = this.spider;
    const inAir = mood === 'leaping';
    const helpless = mood === 'falling' || mood === 'stunned';
    this.legs.forEach(({ part, shin, hinge, side, phase }, i) => {
      const stride = walked * STRIDE_PER_METRE + phase;
      const isFrontLeg = i < 2;
      let lift = Math.max(0, Math.cos(stride)) * LEG_LIFT;
      let bend = lift * KNEE_BEND;
      lift += crouching * CROUCH_LIFT + (isFrontLeg ? rearing * 0.7 : 0);
      if (inAir) {
        lift = 0.35;
        bend = -0.5;
      }
      // Lying on its back, it kicks its legs in the air.
      if (helpless) {
        lift = 0.2 + 0.25 * Math.sin(this.seconds * 14 + phase + i);
        bend = 0.7 + 0.4 * Math.sin(this.seconds * 11 + i);
      }
      part.rotation.set(0, Math.sin(stride) * LEG_SWING * side, 0);
      part.rotateOnAxis(hinge, -lift);
      shin.quaternion.setFromAxisAngle(hinge, bend);
    });
  }

  /** Rears up with open jaws, then snaps forward. */
  private poseBite(seconds: number): void {
    const { mood, rearing } = this.spider;
    if (mood === 'recovering') this.bite = MathUtils.damp(this.bite, 0, 6, seconds);
    else this.bite = mood === 'rearing' ? 1 : 0;
    const lunge = mood === 'recovering' ? this.bite : 0;
    const open = mood === 'recovering' ? 0 : rearing;

    this.model.rotateX(rearing * 0.4 - lunge * 0.15);
    this.model.translateZ(rearing * 0.25 - lunge * 0.6);
    this.leftJaw.rotation.y = 0.1 + open * 0.6;
    this.rightJaw.rotation.y = -0.1 - open * 0.6;
  }

  /** Ducks before a leap, and shakes under pressure. */
  private poseBody(): void {
    const { crouching, pressure } = this.spider;
    this.model.translateY(-0.25 * crouching);
    this.model.translateZ(0.2 * crouching);
    this.model.rotateZ(Math.sin(this.seconds * 60) * 0.05 * pressure);
  }

  private placeBar(rotation: Quaternion, cameraRotation: Quaternion): void {
    this.bar.update(cameraRotation);
    const aboveBack = new Vector3(0, BAR_HEIGHT, 0).applyQuaternion(rotation);
    this.bar.group.position.copy(this.model.position).add(aboveBack);
  }

  private puff(seconds: number, steam: Sparks): void {
    const effort = (this.spider.hunting ? 2 : 1) + 8 * this.spider.pressure;
    this.model.updateMatrixWorld();
    for (const chimney of CHIMNEYS) {
      if (Math.random() > PUFFS_PER_SECOND * effort * seconds) continue;
      steam.burst(this.model.localToWorld(chimney.clone()), '#d8cbb8', 1, 0.5);
    }
  }

  /** The hot cloud. It is as big as the area in which it hurts. */
  private blowSteam(seconds: number, hotCloud: Sparks): void {
    const { middle, tuning } = this.spider;
    const speed = tuning.steam.radius * CLOUD_SPEED_PER_METRE;
    const count = Math.floor(CLOUD_PUFFS_PER_SECOND * seconds + Math.random());
    hotCloud.burst(middle, '#f2e6d4', count, speed);
  }
}
