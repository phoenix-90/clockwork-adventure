import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import type { Ninja } from './Ninja';
import { CROUCHED, DAZED, DRAWN, IN_THE_AIR, LANDED, NinjaRig, THROWN, WATCHING, type NinjaPose } from './ninjaPoses';

const BAR_HEIGHT = 2.25;
/** How bright its goggles are: at rest, and just before it throws. */
const LIGHT = [0.5, 1.7] as const;
const DAZED_LIGHT = 0.15;
const SMOKE_COLORS = ['#4b525a', '#6d757d', '#2f353b'];
const PUFF_COLOR = '#aab0b4';

/** Draws a ninja: how it crouches, throws, leaps, and is gone in a cloud of smoke. */
export class NinjaView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly rig: NinjaRig;
  private readonly lights: MeshBasicMaterial[] = [];
  private readonly bar: HealthBar;
  private wasAlive = true;
  private wasHidden = false;
  private wasInTheAir = false;
  private seconds = 0;

  constructor(
    private readonly ninja: Ninja,
    library: ModelLibrary,
  ) {
    const { model } = ninja.tuning;
    this.model = library.create(model);
    this.rig = new NinjaRig(this.model, model);
    this.model.traverse((part) => {
      if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) this.lights.push(part.material);
    });
    this.bar = new HealthBar(ninja.health, '#ff6a4d');
    this.parts = [this.model, this.bar.group];
    this.rig.pose(WATCHING, 1);
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { ninja, model } = this;
    this.seconds += seconds;
    if (this.wasAlive && !ninja.alive) {
      scatterPieces(sparks, ninja.middle, 55, 8);
      steam.burst(ninja.middle, PUFF_COLOR, 24, 3);
    }
    this.wasAlive = ninja.alive;
    this.smoke(steam);
    model.visible = ninja.alive && !ninja.hidden;
    model.position.copy(ninja.drawPosition(blend));
    model.quaternion.copy(ninja.drawRotation(blend));

    const pose = this.choosePose();
    // It breathes, so that it does not look like a statue.
    const breath = Math.sin(this.seconds * 2.2) * 0.02;
    this.rig.pose(pose, 1 - Math.exp(-pose.speed * seconds), breath);
    this.rig.fan.visible = ninja.mood === 'winding';
    this.shine();
    flashAfterHit(model, ninja.secondsSinceHit);

    this.bar.update(cameraRotation);
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
    if (ninja.hidden) this.bar.group.visible = false;
  }

  private choosePose(): NinjaPose {
    switch (this.ninja.mood) {
      case 'winding':
        return DRAWN;
      case 'throwing':
        return THROWN;
      case 'crouching':
      case 'vanishing':
      case 'appearing':
        return CROUCHED;
      case 'leaping':
        return IN_THE_AIR;
      case 'landing':
        return LANDED;
      case 'dazed':
      case 'falling':
        return DAZED;
      default:
        return WATCHING;
    }
  }

  private shine(): void {
    const { mood, winding, moodAge } = this.ninja;
    const dazed = mood === 'dazed' && Math.sin(moodAge * 40) < 0.5;
    const light = dazed ? DAZED_LIGHT : MathUtils.lerp(...LIGHT, winding);
    for (const material of this.lights) material.color.setScalar(light);
  }

  /** A cloud where it vanishes and where it appears, and dust where it leaps and lands. */
  private smoke(steam: EnemyPicture['steam']): void {
    const { ninja } = this;
    const { hidden } = ninja;
    if (ninja.alive && hidden !== this.wasHidden) {
      for (const color of SMOKE_COLORS) steam.burst(ninja.middle, color, 34, 2.6);
    }
    this.wasHidden = hidden;
    const inTheAir = ninja.mood === 'leaping';
    if (ninja.alive && inTheAir !== this.wasInTheAir) steam.burst(ninja.position, PUFF_COLOR, 7, 1.4);
    this.wasInTheAir = inTheAir;
  }
}
