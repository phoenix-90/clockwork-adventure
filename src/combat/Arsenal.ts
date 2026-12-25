import type { Battlefield } from './Battlefield';
import type { LaserBolts } from './LaserBolts';
import { LaserSword, type SwordTuning } from './LaserSword';
import { ScatterCannon, type CannonTuning } from './ScatterCannon';
import { SteamHammer, type HammerTuning } from './SteamHammer';
import { SteamRifle, type RifleTuning } from './SteamRifle';
import { TeslaGauntlet, type GauntletTuning } from './TeslaGauntlet';
import { NO_BUTTONS, type Weapon, type WeaponButtons, type Wielder } from './Weapon';

/** The format of assets/data/weapons.json. */
export interface ArsenalTuning {
  /** Seconds before a drawn weapon can attack. */
  switchTime: number;
  sword: SwordTuning;
  rifle: RifleTuning;
  gauntlet: GauntletTuning;
  hammer: HammerTuning;
  cannon: CannonTuning;
}

export const WEAPON_IDS = ['sword', 'rifle', 'gauntlet', 'hammer', 'cannon'] as const;
export type WeaponId = (typeof WEAPON_IDS)[number];
export const isWeaponId = (value: unknown): value is WeaponId => WEAPON_IDS.some((id) => id === value);

/** The weapons in the two slots. */
export type Carried = readonly [WeaponId, WeaponId];
export type Slot = 0 | 1;
export const SLOTS: readonly Slot[] = [0, 1];
/** What everybody has from the start. */
export const STARTING_WEAPONS: Carried = ['sword', 'rifle'];

/** All weapons of the player, the two they carry, and which one is in hand. */
export class Arsenal {
  readonly sword: LaserSword;
  readonly rifle: SteamRifle;
  readonly gauntlet: TeslaGauntlet;
  readonly hammer: SteamHammer;
  readonly cannon: ScatterCannon;
  carried: Carried = STARTING_WEAPONS;
  currentId: WeaponId = 'sword';
  /** From 0 (just grabbed) to 1 (held up and usable). */
  drawn = 1;

  constructor(
    readonly tuning: ArsenalTuning,
    private readonly battlefield: Battlefield,
    bolts: LaserBolts,
  ) {
    this.sword = new LaserSword(tuning.sword, battlefield);
    battlefield.guard = this.sword;
    this.rifle = new SteamRifle(tuning.rifle, battlefield, bolts);
    this.gauntlet = new TeslaGauntlet(tuning.gauntlet, battlefield);
    this.hammer = new SteamHammer(tuning.hammer, battlefield);
    this.cannon = new ScatterCannon(tuning.cannon, battlefield);
  }

  get current(): Weapon {
    return this[this.currentId];
  }

  /** Changes what is in the slots. If the weapon in hand is gone, you draw the one that took its place. */
  carry(carried: Carried): void {
    const slot = this.carried.indexOf(this.currentId) === 1 ? 1 : 0;
    this.carried = carried;
    if (!carried.includes(this.currentId)) this.select(carried[slot]);
  }

  /** Draws one of the two weapons that you carry. */
  select(id: WeaponId): void {
    if (id === this.currentId || !this.carried.includes(id)) return;
    this.interrupt();
    this.currentId = id;
    this.drawn = 0;
    this.battlefield.events.emit({ type: 'weaponDrawn' });
  }

  selectNext(): void {
    const [first, second] = this.carried;
    this.select(this.currentId === first ? second : first);
  }

  update(dt: number, buttons: WeaponButtons, wielder: Wielder): void {
    this.drawn = Math.min(1, this.drawn + dt / this.tuning.switchTime);
    this.sword.coolDown(dt);
    this.gauntlet.coolDown(dt);
    this.hammer.coolDown(dt);
    this.current.update(dt, this.drawn >= 1 ? buttons : NO_BUTTONS, wielder);
  }

  /** Stops the current attack, without shooting. */
  interrupt(): void {
    this.current.interrupt();
  }

  /** Your hands are needed for something else. A reload has to be started again. */
  lower(): void {
    this.interrupt();
    this.rifle.stopReload();
    this.cannon.stopReload();
  }

  reset(): void {
    for (const id of WEAPON_IDS) this[id].reset();
  }
}
