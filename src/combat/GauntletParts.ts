import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D, type Quaternion } from 'three';
import { Lightning } from '../render/Lightning';
import { findPart } from '../render/ModelLibrary';
import type { ArsenalTuning } from './Arsenal';
import { coilLight, type TeslaGauntlet } from './TeslaGauntlet';
import { Unfolding } from './Unfolding';

/** Seconds until the coil is up to speed. Only for show, like with the other weapons. */
const UNFOLD_SECONDS = 0.7;
const LIGHTS = [0.15, 0.8] as const;
/** Turns of the coil in radians per second: at rest, and while lightning comes out. */
const SPIN = { rest: 2.2, strike: 24 };
const SPIN_CHANGE = 5;
/** How bright it is before it lights up. */
const DIM = 0.12;
/** Between the coil on the arm and the fingers, in metres. The first is seen from the elbow, the others from the wrist. */
const COIL_HEAD = new Vector3(0.24, -0.094, 0);
const FINGERTIPS = [-0.05, -0.017, 0.017, 0.05].map((z) => new Vector3(-0.01, -0.145, z));
const CRACKLE = { pieces: 4, jag: 0.018, thickness: 0.0045 };
/** The share of the time in which you see sparks between the fingers. */
const CRACKLE_SHARE = 0.4;

type GauntletState = Pick<TeslaGauntlet, 'energy' | 'strikeAge' | 'zapping'>;
const RESTING: GauntletState = { energy: 0.7, strikeAge: Infinity, zapping: false };

/** Moves and lights up a gauntlet model: the coil spins, and lightning plays around the fingers. */
export class GauntletParts {
  readonly unfolding = new Unfolding(UNFOLD_SECONDS);
  private readonly coil: Object3D;
  private readonly hand: Object3D;
  private readonly muzzlePlace: Vector3;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly crackle: Lightning;
  private spin = 0;
  private time = 0;

  /** Without a `state` it is only looked at, for example in the shop. */
  constructor(
    private readonly model: Object3D,
    { model: name, color, muzzle }: ArsenalTuning['gauntlet'],
    private readonly state: GauntletState = RESTING,
  ) {
    this.coil = findPart(model, 'coil', name);
    this.hand = findPart(model, 'hand', name);
    this.muzzlePlace = new Vector3(...muzzle);
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    this.crackle = new Lightning(color, 40);
    model.add(this.crackle.mesh);
  }

  /** Where lightning comes out, in world space. */
  get muzzle(): Vector3 {
    return this.hand.localToWorld(this.muzzlePlace.clone());
  }

  /** The plates on the hand turn with the hand. */
  followHand(turn: Quaternion): void {
    this.hand.quaternion.copy(turn);
  }

  update(seconds: number, inHand = true): void {
    const { state, unfolding } = this;
    this.time += seconds;
    unfolding.update(seconds, inHand, state.zapping);
    const strikes = state.zapping || state.strikeAge < 0.2;
    const wanted = (strikes ? SPIN.strike : SPIN.rest) * unfolding.progress;
    this.spin = MathUtils.damp(this.spin, wanted, SPIN_CHANGE, seconds);
    this.coil.rotation.y += this.spin * seconds;
    const brightness = MathUtils.lerp(DIM, coilLight(state), unfolding.share(LIGHTS));
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(brightness);
    this.drawCrackle(strikes);
  }

  private drawCrackle(strikes: boolean): void {
    const { crackle, hand, time } = this;
    crackle.begin(time);
    const shown = this.unfolding.progress === 1 && (strikes || Math.sin(time * 5.3) + Math.sin(time * 8.9) > 2 - 4 * CRACKLE_SHARE);
    if (shown) {
      hand.updateMatrix();
      const tips = FINGERTIPS.map((tip) => tip.clone().applyMatrix4(hand.matrix));
      for (let i = 1; i < tips.length; i++) crackle.add(tips[i - 1], tips[i], CRACKLE);
      if (strikes || Math.sin(time * 13) > 0.3) crackle.add(COIL_HEAD, tips[1 + (Math.floor(time * 6) % 2)], { ...CRACKLE, jag: 0.03 });
    }
    crackle.end();
  }

  /** The model that it moves. */
  get group(): Object3D {
    return this.model;
  }
}
