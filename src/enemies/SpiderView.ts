import { MathUtils, Vector3, type Object3D, type Quaternion } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces, type Sparks } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import type { Spider } from './Spider';

const LEG_COUNT = 8;
const STRIDE_PER_METRE = 4.5;
const LEG_SWING = 0.32;
const LEG_LIFT = 0.35;
/** Above its back, in metres. */
const BAR_HEIGHT = 1.9;
const CHIMNEYS = [new Vector3(-0.19, 1.4, 0.75), new Vector3(0.19, 1.4, 0.75)];
const PUFFS_PER_SECOND = 5;

/** Draws a spider: walking legs, snapping jaws, and steam from its chimneys. */
export class SpiderView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly legs: { part: Object3D; side: number; phase: number }[] = [];
  private readonly leftJaw: Object3D;
  private readonly rightJaw: Object3D;
  private readonly backCog: Object3D;
  private readonly bar: HealthBar;
  private wasAlive = true;
  private bite = 0;

  constructor(
    private readonly spider: Spider,
    library: ModelLibrary,
  ) {
    const { model } = spider.tuning;
    this.model = library.create(model);
    for (let i = 0; i < LEG_COUNT; i++) {
      const part = findPart(this.model, `leg_${i + 1}`, model);
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? 1 : -1;
      // Neighbouring legs move in turns, so four feet are always down.
      this.legs.push({ part, side, phase: (row + i) % 2 === 0 ? 0 : Math.PI });
    }
    this.leftJaw = findPart(this.model, 'left_jaw', model);
    this.rightJaw = findPart(this.model, 'right_jaw', model);
    this.backCog = findPart(this.model, 'back_cog', model);
    this.bar = new HealthBar(spider.health, '#ff6a4d');
    this.parts = [this.model, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { spider, model } = this;
    if (this.wasAlive && !spider.alive) {
      scatterPieces(sparks, spider.middle, 75, 9);
      steam.burst(spider.middle, '#e8dccb', 40, 4);
    }
    this.wasAlive = spider.alive;
    model.visible = spider.alive;

    const rotation = spider.drawRotation(blend);
    model.position.copy(spider.drawPosition(blend));
    model.quaternion.copy(rotation);
    this.poseLegs();
    this.poseBite(seconds);
    this.backCog.rotation.y = spider.walked * 1.5;
    flashAfterHit(model, spider.secondsSinceHit);
    this.placeBar(rotation, cameraRotation);
    if (spider.alive) this.puff(seconds, steam);
  }

  private poseLegs(): void {
    const { walked, rearing } = this.spider;
    this.legs.forEach(({ part, side, phase }, i) => {
      const stride = walked * STRIDE_PER_METRE + phase;
      const isFrontLeg = i < 2;
      const raised = isFrontLeg ? rearing * 0.9 : 0;
      part.rotation.y = Math.sin(stride) * LEG_SWING * side;
      part.rotation.z = (Math.max(0, Math.cos(stride)) * LEG_LIFT + raised) * side;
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

  private placeBar(rotation: Quaternion, cameraRotation: Quaternion): void {
    this.bar.update(cameraRotation);
    const aboveBack = new Vector3(0, BAR_HEIGHT, 0).applyQuaternion(rotation);
    this.bar.group.position.copy(this.model.position).add(aboveBack);
  }

  private puff(seconds: number, steam: Sparks): void {
    const effort = this.spider.hunting ? 2 : 1;
    this.model.updateMatrixWorld();
    for (const chimney of CHIMNEYS) {
      if (Math.random() > PUFFS_PER_SECOND * effort * seconds) continue;
      steam.burst(this.model.localToWorld(chimney.clone()), '#d8cbb8', 1, 0.5);
    }
  }
}
