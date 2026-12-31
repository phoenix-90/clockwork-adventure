import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import type { Arsenal } from './Arsenal';
import type { Gramophone } from './Gramophone';

/** The record in radians per second: at rest, while you shoot, and during a tune. */
const SPIN = { rest: 1.2, shots: 9, tune: 15 };
const FOREGRIP = new Vector3(0, -0.06, -0.256);
const TUNE_SECONDS = 1.8;
const PULSE_SECONDS = 0.32;
/** The horn gets this much wider with each wave. */
const SWELL = 0.13;

/** Turns the record and the crank of a gramophone, and lets its horn breathe. In first and third person. */
export class GramophoneParts {
  readonly foregrip = FOREGRIP;
  private readonly gramophone: Gramophone;
  private readonly record: Object3D;
  private readonly crank: Object3D;
  private readonly horn: Object3D;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private speed = SPIN.rest;

  constructor(model: Object3D, { gramophone }: Arsenal) {
    this.gramophone = gramophone;
    [this.record, this.crank, this.horn] = ['record', 'crank', 'horn'].map((name) => findPart(model, name, gramophone.tuning.model));
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
  }

  /** From 1 (a wave just left) to 0. */
  get pulse(): number {
    return Math.max(0, 1 - this.gramophone.shotAge / PULSE_SECONDS) ** 2;
  }

  /** From 0 to 1 and back while it plays the tune. */
  get playing(): number {
    const { tuneAge } = this.gramophone;
    return MathUtils.smoothstep(tuneAge, 0, 0.2) * (1 - MathUtils.smoothstep(tuneAge, TUNE_SECONDS - 0.3, TUNE_SECONDS));
  }

  update(seconds: number): void {
    const { gramophone, record, crank, horn } = this;
    const playing = this.playing;
    const wanted = playing > 0.1 ? SPIN.tune : gramophone.shotAge < 0.6 ? SPIN.shots : SPIN.rest;
    this.speed = MathUtils.damp(this.speed, wanted, 6, seconds);
    record.rotation.y -= this.speed * seconds;
    crank.rotation.x += this.speed * 0.7 * seconds;
    const wide = 1 + SWELL * this.pulse + (playing > 0 ? 0.07 * playing * Math.sin(gramophone.tuneAge * 18) : 0);
    horn.scale.set(wide, wide, 1 + (wide - 1) * 0.5);
    const light = 0.5 + 1.1 * Math.max(this.pulse, playing);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(light);
  }
}
