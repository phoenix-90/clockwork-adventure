import {
  BoxGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type Object3D,
} from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import type { Harpooner } from './Harpooner';

const STRIDE_PER_METRE = 3.2;
const LEG_SWING = 0.5;
const BAR_HEIGHT = 2.35;
const CRANK_SPEED = 16;
/** The arm with the anchor: hanging, lifted over the head, and after the strike. */
const ANCHOR_REST = 0.15;
export const ANCHOR_UP = 2.9;
const ANCHOR_DOWN = 0.7;
const STRIKE_SPEED = 22;
const EYE_LIGHT = [0.5, 1.6] as const;
/** The chain in the model starts here, seen from the feet. */
const REEL = new Vector3(0.41, 1.35, -0.35);
const LINK_SPACING = 0.17;
/** Enough for the longest throw. */
const MOST_LINKS = 140;
const AHEAD = new Vector3(0, 0, -1);
/** The exhaust behind the copper arm. */
const EXHAUST = new Vector3(0.29, 1.66, 0.22);
const PUFFS_PER_SECOND = 4;

/** Draws a harpooner: its walk, its two arms, and the harpoon on its chain. */
export class HarpoonerView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly body: Object3D;
  private readonly legs: Object3D[];
  private readonly gunArm: Object3D;
  private readonly anchorArm: Object3D;
  private readonly crank: Object3D;
  /** The harpoon in the gun, and the same one in the air. */
  private readonly loaded: Object3D;
  private readonly flying: Object3D;
  private readonly chain = new InstancedMesh(
    new BoxGeometry(0.09, 0.035, 0.15),
    new MeshLambertMaterial({ color: '#565257' }),
    MOST_LINKS,
  );
  private readonly eyes: MeshBasicMaterial[] = [];
  private readonly bar: HealthBar;
  private wasAlive = true;

  constructor(
    private readonly harpooner: Harpooner,
    library: ModelLibrary,
  ) {
    const { model } = harpooner.tuning;
    this.model = library.create(model);
    this.body = findPart(this.model, 'body', model);
    this.legs = ['left_leg', 'right_leg'].map((name) => findPart(this.model, name, model));
    this.gunArm = findPart(this.model, 'gun_arm', model);
    this.anchorArm = findPart(this.model, 'anchor_arm', model);
    this.crank = findPart(this.model, 'crank', model);
    this.loaded = findPart(this.model, 'harpoon', model);
    this.flying = this.loaded.clone(true);
    findPart(this.model, 'eyes', model).traverse((part) => {
      if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) this.eyes.push(part.material);
    });
    this.chain.instanceMatrix.setUsage(DynamicDrawUsage);
    this.chain.frustumCulled = false;
    this.bar = new HealthBar(harpooner.health, '#ff6a4d');
    this.parts = [this.model, this.flying, this.chain, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { harpooner, model } = this;
    if (this.wasAlive && !harpooner.alive) {
      scatterPieces(sparks, harpooner.middle, 65, 9);
      steam.burst(harpooner.middle, '#e8dccb', 30, 4);
    }
    this.wasAlive = harpooner.alive;
    model.visible = harpooner.alive;
    model.position.copy(harpooner.drawPosition(blend));
    model.quaternion.copy(harpooner.drawRotation(blend));

    this.poseLegs();
    this.poseArms(seconds);
    const light = MathUtils.lerp(...EYE_LIGHT, Math.max(harpooner.aiming, harpooner.winding));
    for (const eye of this.eyes) eye.color.setScalar(light);
    this.drawHarpoon(blend);
    flashAfterHit(model, harpooner.secondsSinceHit);
    if (harpooner.alive && Math.random() < PUFFS_PER_SECOND * seconds) {
      steam.burst(model.localToWorld(EXHAUST.clone()), '#d8cbb8', 1, 0.5);
    }

    this.bar.update(cameraRotation);
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }

  private poseLegs(): void {
    const stride = this.harpooner.walked * STRIDE_PER_METRE;
    this.legs.forEach((leg, i) => (leg.rotation.x = Math.sin(stride + i * Math.PI) * LEG_SWING));
    this.body.rotation.z = Math.sin(stride) * 0.05;
  }

  private poseArms(seconds: number): void {
    const { mood, pitch, winding } = this.harpooner;
    this.gunArm.rotation.x = pitch;
    // It leans back while it pulls, and into its strike.
    const lean = mood === 'hauling' ? 0.22 : mood === 'winding' ? 0.12 * winding : 0;
    this.body.rotation.x = MathUtils.damp(this.body.rotation.x, lean, 12, seconds);
    if (mood === 'hauling' || mood === 'returning') this.crank.rotation.x += CRANK_SPEED * seconds;
    if (mood === 'aiming') this.crank.rotation.x -= CRANK_SPEED * 0.4 * seconds;

    const { recovery } = this.harpooner.tuning.strike;
    const striking = mood === 'resting' && this.harpooner.moodAge < recovery * 0.5;
    if (mood === 'winding') this.anchorArm.rotation.x = MathUtils.lerp(ANCHOR_REST, ANCHOR_UP, winding ** 0.6);
    else {
      const goal = striking && this.anchorArm.rotation.x > ANCHOR_DOWN ? ANCHOR_DOWN : ANCHOR_REST;
      this.anchorArm.rotation.x = MathUtils.damp(this.anchorArm.rotation.x, goal, striking ? STRIKE_SPEED : 5, seconds);
    }
  }

  private drawHarpoon(blend: number): void {
    const { harpooner, chain, flying } = this;
    const tip = harpooner.alive ? harpooner.drawHarpoon(blend) : null;
    this.loaded.visible = tip === null;
    flying.visible = tip !== null;
    chain.visible = tip !== null;
    if (!tip) return;

    this.model.updateMatrixWorld();
    const reel = this.model.localToWorld(REEL.clone());
    const along = tip.clone().sub(reel);
    const length = along.length();
    const direction = along.divideScalar(length || 1);
    const facing = new Quaternion().setFromUnitVectors(AHEAD, direction);
    flying.position.copy(tip);
    flying.quaternion.copy(facing);

    const quarter = new Quaternion().setFromAxisAngle(AHEAD, Math.PI / 2);
    const turned = facing.clone().multiply(quarter);
    const matrix = new Matrix4();
    const size = new Vector3(1, 1, 1);
    chain.count = Math.min(MOST_LINKS, Math.floor(length / LINK_SPACING));
    for (let i = 0; i < chain.count; i++) {
      const place = reel.clone().addScaledVector(direction, i * LINK_SPACING);
      chain.setMatrixAt(i, matrix.compose(place, i % 2 ? facing : turned, size));
    }
    chain.instanceMatrix.needsUpdate = true;
  }
}
