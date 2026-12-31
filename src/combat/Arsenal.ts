import type { Battlefield } from './Battlefield';
import { BigWrench, type WrenchTuning } from './BigWrench';
import { BombLauncher, type BombsTuning } from './BombLauncher';
import { ChainBlade, type ChainTuning } from './ChainBlade';
import { ClockworkBow, type BowTuning } from './ClockworkBow';
import { DrillLance, type LanceTuning } from './DrillLance';
import { Gramophone, type GramophoneTuning } from './Gramophone';
import { MagnetCannon, type MagnetTuning } from './MagnetCannon';
import { PistonFists, type FistsTuning } from './PistonFists';
import { FurnaceThrower, type ThrowerTuning } from './FurnaceThrower';
import type { LaserBolts } from './LaserBolts';
import { LaserSword, type SwordTuning } from './LaserSword';
import { Revolver, type RevolverTuning } from './Revolver';
import { SawLauncher, type SawsTuning } from './SawLauncher';
import { ScatterCannon, type CannonTuning } from './ScatterCannon';
import { SteamHammer, type HammerTuning } from './SteamHammer';
import { SteamRifle, type RifleTuning } from './SteamRifle';
import { SteelUmbrella, type UmbrellaTuning } from './SteelUmbrella';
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
  saws: SawsTuning;
  chain: ChainTuning;
  revolver: RevolverTuning;
  thrower: ThrowerTuning;
  bombs: BombsTuning;
  wrench: WrenchTuning;
  bow: BowTuning;
  umbrella: UmbrellaTuning;
  lance: LanceTuning;
  magnet: MagnetTuning;
  fists: FistsTuning;
  gramophone: GramophoneTuning;
}

export const WEAPON_IDS = [
  'sword', 'rifle', 'gauntlet', 'hammer', 'cannon', 'saws', 'chain', 'revolver', 'thrower', 'bombs', 'wrench',
  'bow', 'umbrella', 'lance', 'magnet', 'fists', 'gramophone',
] as const;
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
  readonly saws: SawLauncher;
  readonly chain: ChainBlade;
  readonly revolver: Revolver;
  readonly thrower: FurnaceThrower;
  readonly bombs: BombLauncher;
  readonly wrench: BigWrench;
  readonly bow: ClockworkBow;
  readonly umbrella: SteelUmbrella;
  readonly lance: DrillLance;
  readonly magnet: MagnetCannon;
  readonly fists: PistonFists;
  readonly gramophone: Gramophone;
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
    this.rifle = new SteamRifle(tuning.rifle, battlefield, bolts);
    this.gauntlet = new TeslaGauntlet(tuning.gauntlet, battlefield);
    this.hammer = new SteamHammer(tuning.hammer, battlefield);
    this.cannon = new ScatterCannon(tuning.cannon, battlefield);
    this.saws = new SawLauncher(tuning.saws, battlefield);
    this.chain = new ChainBlade(tuning.chain, battlefield);
    this.revolver = new Revolver(tuning.revolver, battlefield);
    this.thrower = new FurnaceThrower(tuning.thrower, battlefield);
    this.bombs = new BombLauncher(tuning.bombs, battlefield);
    this.wrench = new BigWrench(tuning.wrench, battlefield);
    this.bow = new ClockworkBow(tuning.bow, battlefield);
    this.umbrella = new SteelUmbrella(tuning.umbrella, battlefield);
    this.lance = new DrillLance(tuning.lance, battlefield);
    this.magnet = new MagnetCannon(tuning.magnet, battlefield);
    this.fists = new PistonFists(tuning.fists, battlefield);
    this.gramophone = new Gramophone(tuning.gramophone, battlefield);
    const { sword, umbrella } = this;
    battlefield.guard = {
      // The umbrella stops all of a shot.
      get damageTaken() { return umbrella.open ? 0 : sword.damageTaken; },
      catches: (from, damage, isShot) => umbrella.catches(from, damage, isShot) ?? sword.catches(from),
    };
  }

  get current(): Weapon {
    return this[this.currentId];
  }

  /** True while you hold something up against attacks, which makes you slower. */
  get guarding(): boolean {
    return this.sword.blocking || this.umbrella.open;
  }

  /** Tells the weapons that move enemies which one a hit box belongs to. */
  set findCatch(find: ChainBlade['findCatch']) {
    this.chain.findCatch = find;
    this.lance.findCatch = find;
    this.magnet.findCatch = find;
    this.fists.findCatch = find;
    this.gramophone.findCatch = find;
  }

  /** You were put somewhere else, so nothing takes you or anybody else along any more. */
  letGo(): void {
    this.hammer.endLeap();
    this.chain.letGo();
    this.lance.endRush();
    this.magnet.letGo();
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
    this.chain.coolDown(dt);
    this.saws.fly(dt, wielder);
    this.revolver.fly(dt);
    this.thrower.smoulder(dt);
    this.bombs.fly(dt, wielder);
    this.wrench.tick(dt);
    this.bow.fly(dt);
    this.lance.coolDown(dt);
    this.magnet.fly(dt);
    this.fists.tick(dt);
    this.gramophone.fly(dt);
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
    this.revolver.stopReload();
  }

  reset(): void {
    for (const id of WEAPON_IDS) this[id].reset();
  }
}
