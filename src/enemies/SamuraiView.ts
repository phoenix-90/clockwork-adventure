import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import type { Samurai } from './Samurai';
import { CALM, CUT, GUARD, LUNGE, RAISED, SamuraiRig, STUNNED, type SamuraiPose } from './samuraiPoses';

const STRIDE_PER_METRE = 2.6;
const LEG_SWING = 0.5;
const BAR_HEIGHT = 2.75;
/** The arms jerk back for a moment when a hit lands on the swords. */
const JOLT_SECONDS = 0.18;
/** How bright its lights are: at rest, and just before it strikes. */
const LIGHT = [0.85, 1.8] as const;
const STUNNED_LIGHT = 0.3;
/** The mouths of the two boilers on its back. */
const BOILERS = [new Vector3(-0.28, 1.9, 0.21), new Vector3(0.28, 1.9, 0.21)];
const PUFFS_PER_SECOND = { calm: 5, winding: 26, stunned: 18 };
const STEAM_COLOR = '#d6dcd8';
const SPARK_COLOR = '#8affe4';

/** Draws a samurai: its walk, its two swords, and the steam from its back. */
export class SamuraiView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly rig: SamuraiRig;
  /** Its eye, its heart and its swords. */
  private readonly lights: MeshBasicMaterial[] = [];
  private readonly bar: HealthBar;
  private wasAlive = true;
  private wasStunned = false;
  private lastBlock = Infinity;

  constructor(
    private readonly samurai: Samurai,
    library: ModelLibrary,
  ) {
    const { model } = samurai.tuning;
    this.model = library.create(model);
    this.rig = new SamuraiRig(this.model, model);
    this.model.traverse((part) => {
      if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) this.lights.push(part.material);
    });
    this.bar = new HealthBar(samurai.health, '#ff6a4d');
    this.parts = [this.model, this.bar.group];
    this.rig.pose(CALM, 1);
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { samurai, model } = this;
    if (this.wasAlive && !samurai.alive) {
      scatterPieces(sparks, samurai.middle, 70, 9);
      steam.burst(samurai.middle, STEAM_COLOR, 34, 4);
    }
    this.wasAlive = samurai.alive;
    model.visible = samurai.alive;
    model.position.copy(samurai.drawPosition(blend));
    model.quaternion.copy(samurai.drawRotation(blend));

    const pose = this.choosePose();
    const jolt = 0.3 * Math.max(0, 1 - samurai.secondsSinceBlock / JOLT_SECONDS);
    this.rig.pose(pose, 1 - Math.exp(-pose.speed * seconds), jolt);
    this.poseLegs();
    this.shine();
    flashAfterHit(model, samurai.secondsSinceHit);
    if (samurai.alive) this.letOffSteam(seconds, steam);

    if (samurai.secondsSinceBlock < this.lastBlock && samurai.secondsSinceBlock < JOLT_SECONDS) {
      const crossing = samurai.middle.addScaledVector(samurai.facing, 0.75);
      sparks.burst(crossing.setY(crossing.y + 0.35), SPARK_COLOR, 16, 5);
    }
    this.lastBlock = samurai.secondsSinceBlock;

    this.bar.update(cameraRotation);
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }

  private choosePose(): SamuraiPose {
    const { mood, hunting } = this.samurai;
    if (mood === 'winding') return RAISED;
    if (mood === 'slashing' || mood === 'resting') return CUT;
    if (mood === 'stunned') return STUNNED;
    return hunting ? GUARD : CALM;
  }

  private poseLegs(): void {
    const stride = this.samurai.walked * STRIDE_PER_METRE;
    // In its lunge it stands with one leg ahead.
    const { mood } = this.samurai;
    const lunging = mood === 'slashing' || mood === 'resting';
    const swings = lunging ? LUNGE : [0, Math.PI].map((half) => Math.sin(stride + half) * LEG_SWING);
    this.rig.poseLegs(swings, 0.35, Math.sin(stride) * 0.04);
  }

  private shine(): void {
    const { mood, moodAge, winding } = this.samurai;
    const flicker = mood === 'stunned' && Math.sin(moodAge * 40) < 0.6;
    const light = flicker ? STUNNED_LIGHT : MathUtils.lerp(...LIGHT, mood === 'slashing' ? 1 : winding);
    for (const material of this.lights) material.color.setScalar(light);
  }

  private letOffSteam(seconds: number, steam: EnemyPicture['steam']): void {
    const { mood } = this.samurai;
    const stunned = mood === 'stunned';
    const { calm, winding } = PUFFS_PER_SECOND;
    const rate = stunned ? PUFFS_PER_SECOND.stunned : mood === 'winding' ? winding : calm;
    this.model.updateMatrixWorld();
    for (const mouth of BOILERS) {
      const point = this.model.localToWorld(mouth.clone());
      if (stunned && !this.wasStunned) steam.burst(point, STEAM_COLOR, 14, 3);
      if (Math.random() < rate * seconds) steam.burst(point, STEAM_COLOR, 1, 0.6);
    }
    this.wasStunned = stunned;
  }
}
