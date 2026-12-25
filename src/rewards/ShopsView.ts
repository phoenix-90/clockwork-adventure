import { Group, MathUtils, MeshStandardMaterial, type Object3D, type Scene } from 'three';
import type { ArsenalTuning, WeaponId } from '../combat/Arsenal';
import { GauntletParts } from '../combat/GauntletParts';
import { createGlove } from '../player/glove';
import type { ModelLibrary } from '../render/ModelLibrary';
import type { StandData } from '../world/roomData';
import type { ShopTuning } from './Shops';
import type { Stands } from './stands';

export const SHOP_MODEL = 'shop-stall';
export const WORKBENCH_MODEL = 'workbench';

/** The top of the counter, and the space between two weapons on it, in metres. */
const COUNTER = { height: 1.04, z: -0.4 };
const SPACE = 0.58;
/** The gauntlet stands on its open end, with the fingers up, on a wooden hand. */
const STAND = 0.03;
const WOODEN_HAND = new MeshStandardMaterial({ color: '#8a5a34', roughness: 0.8 });
/** Larger than in your hand, so that you can see it from afar. */
const SIZE = 1.35;
/** These are long. They stand on their front end, and are smaller. `front` is its distance from the grip, in metres. */
const STANDING: Partial<Record<WeaponId, { size: number; front: number }>> = {
  hammer: { size: 0.62, front: 1.08 },
  cannon: { size: 0.7, front: 0.81 },
};
/** From the foot of a potion to its origin, in metres. */
const POTION_FOOT = 0.064;
/** Radians per second. */
const TURN_SPEED = 0.7;

/** Draws the workbenches, and the stalls with what is for sale on their counters. */
export class ShopsView {
  private readonly goods: Object3D[] = [];
  private readonly gauntlets: GauntletParts[] = [];

  constructor(shops: Stands, workbenches: Stands, { weapons }: ShopTuning, arsenal: ArsenalTuning, potion: string, models: ModelLibrary, scene: Scene) {
    const place = (name: string, { at, turn = 0 }: StandData) => {
      const stand = models.createStill(name);
      stand.position.set(...at);
      stand.rotation.y = MathUtils.degToRad(turn);
      scene.add(stand);
      return stand;
    };
    for (const each of workbenches.places) place(WORKBENCH_MODEL, each);
    for (const each of shops.places) {
      const stall = place(SHOP_MODEL, each);
      const putOnCounter = (model: Object3D, i: number, size = SIZE) => {
        model.scale.setScalar(size);
        const spot = new Group();
        spot.add(model);
        // From left to right, as on the cards. The stall looks at you, so its left is your right.
        spot.position.set((weapons.length / 2 - i) * SPACE, COUNTER.height + STAND, COUNTER.z);
        this.goods.push(spot);
        stall.add(spot);
      };
      weapons.forEach(({ weapon }, i) => {
        const bare = models.create(arsenal[weapon].model);
        const model = weapon === 'gauntlet' ? createGlove(models, bare, WOODEN_HAND) : bare;
        if (weapon === 'gauntlet') this.gauntlets.push(new GauntletParts(bare, arsenal.gauntlet));
        // Weapons are made to point away from you or down the arm. Here they stand upright.
        const { size = SIZE, front = 0 } = STANDING[weapon] ?? {};
        model.rotation.x = weapon === 'gauntlet' ? Math.PI : -Math.PI / 2;
        model.position.y = front * size;
        putOnCounter(model, i, size);
      });
      const bottle = models.create(potion);
      bottle.position.y = POTION_FOOT * SIZE;
      putOnCounter(bottle, weapons.length);
    }
  }

  update(seconds: number): void {
    for (const thing of this.goods) thing.rotation.y += TURN_SPEED * seconds;
    for (const gauntlet of this.gauntlets) gauntlet.update(seconds);
  }
}
