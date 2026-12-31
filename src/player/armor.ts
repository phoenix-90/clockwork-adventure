import type { ShockBeltTuning } from '../combat/ShockBelt';
import type { RamTuning } from '../combat/Ram';
import type { CloakTuning } from './Cloak';
import type { OwlTuning } from '../combat/ClockworkOwl';
import type { MirrorTuning } from '../combat/MirrorPlates';
import type { SteamTrailTuning } from '../combat/SteamTrail';
import type { DashTuning } from './Dash';
import type { GlideTuning } from './Glide';
import type { SlowWatchTuning } from './SlowWatch';
import type { SpareHeartTuning } from './SpareHeart';

/** Everything you can wear. The order is that of the lists in the menu. */
export const ARMOR_IDS = ['grapple', 'boots', 'legs', 'gloves', 'chest', 'wings', 'belt', 'ram', 'heart', 'cloak', 'watch', 'mirrors', 'engine', 'owl', 'skates', 'anvil'] as const;
export type ArmorId = (typeof ARMOR_IDS)[number];

export const isArmorId = (id: unknown): id is ArmorId => ARMOR_IDS.includes(id as ArmorId);

/** What is in the three armor slots. Null is an empty slot. */
export type Worn = readonly [ArmorId | null, ArmorId | null, ArmorId | null];
export type ArmorSlot = 0 | 1 | 2;
export const ARMOR_SLOTS: readonly ArmorSlot[] = [0, 1, 2];
export const NOTHING_WORN: Worn = [null, null, null];

interface ArmorPiece {
  name: string;
  /** The model in assets/models. Its groups are put on the body of the player. */
  model: string;
}

export interface BootsTuning extends ArmorPiece {
  /** Upward speed of the second jump, in m/s. */
  jumpSpeed: number;
}

export interface GlovesTuning extends ArmorPiece {
  /** All damage that you do is multiplied by this. */
  damage: number;
}

export interface ChestTuning extends ArmorPiece {
  /** The share of all damage that still gets through to you. */
  damageTaken: number;
}

export interface EngineTuning extends ArmorPiece {
  /** All damage that you do gets larger by this share: at the lowest combo rank, and at the highest one. */
  bonus: [number, number];
}

export interface SkatesTuning extends ArmorPiece, SteamTrailTuning {
  /** A slide lasts this many times as long. */
  slide: number;
}

/** A ground slam from the first height, and from the last one or higher. In metres, and the push in m/s. */
export interface AnvilTuning extends ArmorPiece {
  heights: [number, number];
  damage: [number, number];
  radius: [number, number];
  push: [number, number];
}

export interface ArmorTuning {
  /** How it flies and pulls is in grapple.json. */
  grapple: ArmorPiece;
  boots: BootsTuning;
  legs: ArmorPiece & DashTuning;
  gloves: GlovesTuning;
  chest: ChestTuning;
  wings: ArmorPiece & GlideTuning;
  belt: ArmorPiece & ShockBeltTuning;
  ram: ArmorPiece & RamTuning;
  heart: ArmorPiece & SpareHeartTuning;
  cloak: ArmorPiece & CloakTuning;
  watch: ArmorPiece & SlowWatchTuning;
  mirrors: ArmorPiece & MirrorTuning;
  engine: EngineTuning;
  owl: ArmorPiece & OwlTuning;
  skates: SkatesTuning;
  anvil: AnvilTuning;
}
