import type { Battlefield } from './Battlefield';
import type { LaserBolts } from './LaserBolts';
import { LaserSword, type SwordTuning } from './LaserSword';
import { SteamRifle, type RifleTuning } from './SteamRifle';
import { NO_BUTTONS, type Weapon, type WeaponButtons, type Wielder } from './Weapon';

/** The format of assets/data/weapons.json. */
export interface ArsenalTuning {
  /** Seconds before a drawn weapon can attack. */
  switchTime: number;
  sword: SwordTuning;
  rifle: RifleTuning;
}

export const WEAPON_IDS = ['sword', 'rifle'] as const;
export type WeaponId = (typeof WEAPON_IDS)[number];

/** The weapons the player carries, and which one is in hand. */
export class Arsenal {
  readonly sword: LaserSword;
  readonly rifle: SteamRifle;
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
  }

  get current(): Weapon {
    return this[this.currentId];
  }

  select(id: WeaponId): void {
    if (id === this.currentId) return;
    this.interrupt();
    this.currentId = id;
    this.drawn = 0;
    this.battlefield.events.emit({ type: 'weaponDrawn' });
  }

  selectNext(): void {
    const next = (WEAPON_IDS.indexOf(this.currentId) + 1) % WEAPON_IDS.length;
    this.select(WEAPON_IDS[next]);
  }

  update(dt: number, buttons: WeaponButtons, wielder: Wielder): void {
    this.drawn = Math.min(1, this.drawn + dt / this.tuning.switchTime);
    this.sword.coolDown(dt);
    this.current.update(dt, this.drawn >= 1 ? buttons : NO_BUTTONS, wielder);
  }

  /** Stops the current attack, without shooting. */
  interrupt(): void {
    this.current.interrupt();
  }

  reset(): void {
    for (const id of WEAPON_IDS) this[id].reset();
  }
}
