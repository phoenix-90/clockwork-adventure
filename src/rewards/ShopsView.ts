import { Box3, Group, MathUtils, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import type { ArsenalTuning, WeaponId } from '../combat/Arsenal';
import { GauntletParts } from '../combat/GauntletParts';
import type { MechTuning } from '../mech/tuning';
import { createMechWeapon, createUnarmedMech } from '../mech/weaponModels';
import { createGlove } from '../player/glove';
import type { ModelLibrary } from '../render/ModelLibrary';
import type { StandData } from '../world/roomData';
import type { ShopTuning } from './Shops';
import type { Stands } from './stands';

export const SHOP_MODEL = 'shop-stall';
export const WORKBENCH_MODEL = 'workbench';

/** The top of the counter, and the space between two weapons of the mech on it, in metres. */
const COUNTER = { height: 1.04, z: -0.4 };
const SPACE = 0.37;
/** There are many weapons for your hands, so every second one stands further back. In metres. */
const ROWS = { width: 2.16, front: -0.54, back: -0.25 };
/** The gauntlet stands on its open end, with the fingers up, on a wooden hand. */
const STAND = 0.03;
const WOODEN_HAND = new MeshStandardMaterial({ color: '#8a5a34', roughness: 0.8 });
/** Larger than in your hand, so that you can see it from afar. */
const SIZE = 1.2;
/** These are long. They stand on their front end, and are smaller. `front` is its distance from the grip, in metres. An
 * `upright` one stands as you hold it. */
const STANDING: Partial<Record<WeaponId, { size: number; front: number; upright?: boolean }>> = {
  hammer: { size: 0.62, front: 1.08 },
  cannon: { size: 0.7, front: 0.81 },
  saws: { size: 0.72, front: 0.81 },
  chain: { size: 0.8, front: 1.05 },
  revolver: { size: 0.85, front: 0.72 },
  thrower: { size: 0.62, front: 0.92 },
  bombs: { size: 0.66, front: 0.79 },
  wrench: { size: 0.68, front: 1.09 },
  bow: { size: 0.72, front: 0.62, upright: true },
  umbrella: { size: 0.62, front: 1.25 },
  lance: { size: 0.52, front: 1.25 },
  magnet: { size: 0.66, front: 0.89 },
  fists: { size: 0.7, front: 0.45, upright: true },
  gramophone: { size: 0.7, front: 0.5, upright: true },
};
/** Small copies of the weapons of the mech, this high in metres, and a statue of it on the roof. */
const MINIATURE = 0.72;
const STATUE = { size: 0.052, at: [0, 2.62, 0] as const };
/** From the foot of a potion to its origin, in metres. */
const POTION_FOOT = 0.064;
/** Radians per second. */
const TURN_SPEED = 0.7;

/** Draws the workbenches, and the stalls with what is for sale on their counters. */
export class ShopsView {
  private readonly goods: Object3D[] = [];
  private readonly gauntlets: GauntletParts[] = [];

  constructor(shops: Stands, workbenches: Stands, mechShops: Stands, { weapons, mechWeapons }: ShopTuning, mech: MechTuning | undefined, arsenal: ArsenalTuning, potion: string, models: ModelLibrary, home: Object3D) {
    const place = (name: string, { at, turn = 0 }: StandData) => {
      const stand = models.createStill(name);
      stand.position.set(...at);
      stand.rotation.y = MathUtils.degToRad(turn);
      home.add(stand);
      return stand;
    };
    for (const each of mech ? mechShops.places : []) {
      const stall = place(SHOP_MODEL, each);
      const statue = createUnarmedMech(models, mech!.model);
      statue.scale.setScalar(STATUE.size);
      statue.position.set(...STATUE.at);
      // It looks at whoever comes, over the counter.
      stall.add(statue);
      mechWeapons.forEach(({ weapon }, i) => {
        const model = createMechWeapon(models, mech!.model, weapon);
        // With the tip up.
        model.rotation.x = Math.PI;
        const { min, max } = new Box3().setFromObject(model);
        const size = MINIATURE / (max.y - min.y);
        const middle = min.clone().add(max).divideScalar(2);
        model.scale.setScalar(size);
        model.position.copy(new Vector3(-middle.x, -min.y, -middle.z).multiplyScalar(size));
        const spot = new Group().add(model);
        spot.position.set(((mechWeapons.length - 1) / 2 - i) * SPACE * 1.15, COUNTER.height + STAND, COUNTER.z);
        this.goods.push(spot);
        stall.add(spot);
      });
    }
    for (const each of workbenches.places) place(WORKBENCH_MODEL, each);
    for (const each of shops.places) {
      const stall = place(SHOP_MODEL, each);
      const putOnCounter = (model: Object3D, i: number, size = SIZE) => {
        model.scale.setScalar(size);
        const spot = new Group();
        spot.add(model);
        // From left to right, as on the cards. The stall looks at you, so its left is your right.
        spot.position.set((0.5 - i / weapons.length) * ROWS.width, COUNTER.height + STAND, i % 2 === 0 ? ROWS.front : ROWS.back);
        this.goods.push(spot);
        stall.add(spot);
      };
      weapons.forEach(({ weapon }, i) => {
        const bare = models.create(arsenal[weapon].model);
        const model = weapon === 'gauntlet' ? createGlove(models, bare, WOODEN_HAND) : bare;
        if (weapon === 'gauntlet') this.gauntlets.push(new GauntletParts(bare, arsenal.gauntlet));
        // Weapons are made to point away from you or down the arm. Here they stand upright.
        const { size = SIZE, front = 0, upright = false } = STANDING[weapon] ?? {};
        model.rotation.x = weapon === 'gauntlet' ? Math.PI : upright ? 0 : -Math.PI / 2;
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
