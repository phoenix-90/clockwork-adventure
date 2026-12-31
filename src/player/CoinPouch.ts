import { Vector3, type Object3D } from 'three';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { PlayerRig } from './PlayerRig';

/** On the left of the belt, seen from the hips, in metres. It looks to the side and a little ahead. */
const PLACE = new Vector3(-0.2, 0.05, -0.1);
const TURN = 1.05;
/** The model has this many coins that can be seen. */
const VISIBLE_COINS = 6;

/** The pouch for the coins of the revolver, on your belt. */
export class CoinPouch {
  private readonly model: Object3D;
  private readonly coins: Object3D[];

  constructor(library: ModelLibrary, name: string, rig: Pick<PlayerRig, 'hips'>) {
    this.model = library.create(name);
    this.model.position.copy(PLACE);
    this.model.rotation.y = TURN;
    this.coins = Array.from({ length: VISIBLE_COINS }, (_, i) => findPart(this.model, `coin_${i + 1}`, name));
    rig.hips.add(this.model);
    this.update(false, 0);
  }

  /** Shows as many coins as there are in it. */
  update(worn: boolean, count: number): void {
    this.model.visible = worn;
    this.coins.forEach((coin, i) => (coin.visible = i < count));
  }
}
