import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces, type Sparks } from '../render/Sparks';
import type { Diver } from './Diver';
import type { EnemyPicture } from './EnemiesView';

const STRIDE_PER_METRE = 3;
const LEG_SWING = 0.45;
const BAR_HEIGHT = 2.5;
/** The arm with the anchor: hanging, lifted over the head, and after the swing. */
const ANCHOR_REST = 0.12;
const ANCHOR_UP = 2.8;
const ANCHOR_DOWN = 0.75;
const STRIKE_SPEED = 22;
/** Light of the windows: at rest, and right before an attack. */
const WINDOW_LIGHT = [0.45, 1.8] as const;
/** The tops of both tanks. */
const VALVES = [-1, 1].map((side) => new Vector3(side * 0.16, 1.56, 0.38));
const NOZZLE = new Vector3(0.5, 1.3, -1);
const WATER = '#bfeaf2';
const FOAM = '#f2fbff';
/** Bubbles in a second: while it only waits, and right before it comes out. */
const BUBBLES = [3, 45] as const;
const DRIPS_PER_SECOND = 26;
const DRIP_SECONDS = 4;

/** Draws a diver: its walk, its arms, the light in its helmet, and the water around it. */
export class DiverView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly body: Object3D;
  private readonly legs: Object3D[];
  private readonly hoseArm: Object3D;
  private readonly anchorArm: Object3D;
  private readonly windows: MeshBasicMaterial[] = [];
  private readonly bar: HealthBar;
  private wasAlive = true;
  private lastMood: Diver['mood'];
  /** Water runs off it for a while after it came out. */
  private wetFor = 0;

  constructor(
    private readonly diver: Diver,
    library: ModelLibrary,
  ) {
    const { model } = diver.tuning;
    this.model = library.create(model);
    this.body = findPart(this.model, 'body', model);
    this.legs = ['left_leg', 'right_leg'].map((name) => findPart(this.model, name, model));
    this.hoseArm = findPart(this.model, 'hose_arm', model);
    this.anchorArm = findPart(this.model, 'anchor_arm', model);
    findPart(this.model, 'windows', model).traverse((part) => {
      if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) this.windows.push(part.material);
    });
    this.bar = new HealthBar(diver.health, '#ff6a4d');
    this.lastMood = diver.mood;
    this.parts = [this.model, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { diver, model } = this;
    if (this.wasAlive && !diver.alive) {
      scatterPieces(sparks, diver.middle, 65, 9);
      steam.burst(diver.middle, WATER, 40, 4);
    }
    this.wasAlive = diver.alive;
    const visible = diver.alive && !diver.hidden;
    model.visible = visible;
    model.position.copy(diver.drawPosition(blend));
    model.quaternion.copy(diver.drawRotation(blend));

    this.poseLegs();
    this.poseArms(seconds);
    const light = MathUtils.lerp(...WINDOW_LIGHT, Math.max(diver.charging, diver.winding));
    for (const window of this.windows) window.color.setScalar(light);
    flashAfterHit(model, diver.secondsSinceHit);
    if (diver.alive) this.drawWater(seconds, sparks, steam);

    this.bar.update(cameraRotation);
    if (!visible) this.bar.group.visible = false;
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }

  private poseLegs(): void {
    const { mood, walked, moodAge } = this.diver;
    // It treads while it climbs.
    const climbing = mood === 'climbing' || mood === 'sinking';
    const stride = climbing ? moodAge * 9 : walked * STRIDE_PER_METRE;
    this.legs.forEach((leg, i) => (leg.rotation.x = Math.sin(stride + i * Math.PI) * LEG_SWING));
    // A heavy waddle.
    this.body.rotation.z = Math.sin(stride) * 0.08;
  }

  private poseArms(seconds: number): void {
    const { mood, moodAge, pitch, winding, charging, tuning } = this.diver;
    const recoil = mood === 'refilling' ? Math.max(0, 1 - moodAge / 0.35) ** 2 : 0;
    this.hoseArm.rotation.x = pitch + recoil * 0.35;
    // It leans back while the pressure rises, and hangs its head while the tanks refill.
    const lean = mood === 'refilling' ? -0.2 : 0.14 * Math.max(winding, charging);
    this.body.rotation.x = MathUtils.damp(this.body.rotation.x, lean, 8, seconds);

    const striking = mood === 'resting' && moodAge < tuning.strike.recovery * 0.5;
    if (mood === 'winding') this.anchorArm.rotation.x = MathUtils.lerp(ANCHOR_REST, ANCHOR_UP, winding ** 0.6);
    else {
      const goal = striking && this.anchorArm.rotation.x > ANCHOR_DOWN ? ANCHOR_DOWN : ANCHOR_REST;
      this.anchorArm.rotation.x = MathUtils.damp(this.anchorArm.rotation.x, goal, striking ? STRIKE_SPEED : 5, seconds);
    }
  }

  private drawWater(seconds: number, drops: Sparks, steam: Sparks): void {
    const { diver, model } = this;
    const { mood, hides } = diver;
    const isNew = mood !== this.lastMood;
    this.lastMood = mood;
    this.wetFor -= seconds;

    if (hides && diver.hidden) {
      const share = mood === 'bubbling' ? Math.min(1, diver.moodAge / diver.tuning.climb.warning) : 0;
      if (Math.random() < MathUtils.lerp(...BUBBLES, share ** 0.5) * seconds) {
        const [angle, reach] = [Math.random() * 2 * Math.PI, Math.random() * (0.3 + 0.4 * share)];
        const spot = hides.clone().add(new Vector3(Math.cos(angle) * reach, 0.05, Math.sin(angle) * reach));
        steam.burst(spot, FOAM, 1 + Math.round(share * 2), 0.5 + share);
      }
      return;
    }
    if (isNew && hides && mood === 'climbing') {
      drops.burst(hides, WATER, 60, 5, new Vector3(0, 5, 0));
      steam.burst(hides, FOAM, 25, 2.5);
      this.wetFor = DRIP_SECONDS;
    }
    if (isNew && mood === 'refilling') {
      model.updateMatrixWorld();
      drops.burst(model.localToWorld(NOZZLE.clone()), WATER, 35, 3, diver.facing.multiplyScalar(6));
    }
    if (this.wetFor > 0 && Math.random() < (DRIPS_PER_SECOND * this.wetFor * seconds) / DRIP_SECONDS) {
      const side = new Vector3().randomDirection().multiplyScalar(0.45);
      drops.burst(diver.middle.add(side), WATER, 1, 0.4);
    }
    // The tanks hiss before the blast, and even more while they refill.
    const puffs = mood === 'refilling' ? 30 : 14 * diver.charging;
    if (Math.random() < puffs * seconds) {
      const valve = VALVES[Math.random() < 0.5 ? 0 : 1];
      steam.burst(model.localToWorld(valve.clone()), '#dfeceb', 1, 1.2);
    }
  }
}
