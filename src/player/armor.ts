import type { DashTuning } from './Dash';

/** Everything you can wear. The order is that of the lists in the menu. */
export const ARMOR_IDS = ['boots', 'legs'] as const;
export type ArmorId = (typeof ARMOR_IDS)[number];

export const isArmorId = (id: unknown): id is ArmorId => ARMOR_IDS.includes(id as ArmorId);

/** What is in the two armor slots. Null is an empty slot. */
export type Worn = readonly [ArmorId | null, ArmorId | null];
export const NOTHING_WORN: Worn = [null, null];

interface ArmorPiece {
  name: string;
  /** The model in assets/models. Its groups are put on the legs of the player. */
  model: string;
}

export interface BootsTuning extends ArmorPiece {
  /** Upward speed of the second jump, in m/s. */
  jumpSpeed: number;
}

export interface ArmorTuning {
  boots: BootsTuning;
  legs: ArmorPiece & DashTuning;
}
