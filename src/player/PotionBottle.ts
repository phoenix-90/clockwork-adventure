import type { Object3D } from 'three';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { DrinkPose } from './drinkPose';

/** The cork flies this far, in metres, and turns this much, in radians. */
const CORK_FLIGHT = 0.16;
const CORK_TURN = 5;

/** The potion in your hand. The origin of the model is where the hand holds it, and its neck is up. */
export class PotionBottle {
  readonly model: Object3D;
  private readonly drink: Object3D;
  private readonly cork: Object3D;
  private readonly corkHeight: number;

  constructor(library: ModelLibrary, name: string) {
    this.model = library.create(name);
    this.drink = findPart(this.model, 'drink', name);
    this.cork = findPart(this.model, 'cork', name);
    this.corkHeight = this.cork.position.y;
    this.model.visible = false;
  }

  /** Pass null while you are not drinking. */
  update(pose: DrinkPose | null): void {
    this.model.visible = pose?.fetched ?? false;
    if (!pose) return;
    const { opened, drained } = pose;
    this.drink.visible = drained < 1;
    this.drink.scale.y = Math.max(1 - drained, 0.001);
    this.cork.visible = opened < 1;
    this.cork.position.y = this.corkHeight + CORK_FLIGHT * opened;
    this.cork.rotation.z = CORK_TURN * opened;
  }
}
