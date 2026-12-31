import type { WeaponId } from '../combat/Arsenal';
import type { MechWeaponId } from '../mech/tuning';
import type { ArmorId } from '../player/armor';
import type { Triple } from '../world/roomData';

export interface WeaponForSale {
  weapon: WeaponId;
  /** In cogs. */
  price: number;
  text: string;
}

export interface ArmorForSale {
  armor: ArmorId;
  /** In cogs. */
  price: number;
  /** `{jump}` and `{dash}` stand for the player's keys. */
  text: string;
}

/** Only the stand in front of the last arena has these. */
export interface MechWeaponForSale {
  weapon: MechWeaponId;
  /** In cogs. */
  price: number;
  text: string;
}

export interface PotionForSale {
  /** In cogs. */
  price: number;
  /** You can buy this many in one level. */
  perLevel: number;
  /** `{heal}` and `{most}` stand for the numbers in player.json. */
  text: string;
}

/** The format of assets/data/shop.json. */
export interface ShopTuning {
  /** How near you have to stand to a shop or a workbench, in metres. */
  reach: number;
  weapons: WeaponForSale[];
  potion: PotionForSale;
  armor: ArmorForSale[];
  mechWeapons: MechWeaponForSale[];
}

/** Width, height and depth of what is solid of a stall that is not turned. The roof reaches further. */
export const STALL_SIZE: Triple = [2.6, 2.5, 1.25];
