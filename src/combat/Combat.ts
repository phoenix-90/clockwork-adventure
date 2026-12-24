import type { Vector3 } from 'three';
import { AssetError } from '../core/assets';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { TargetPlacement } from '../world/roomData';
import { SafeZones } from '../world/SafeZones';
import { Arsenal, type ArsenalTuning } from './Arsenal';
import { Battlefield } from './Battlefield';
import { CombatEvents } from './events';
import { LaserBolts } from './LaserBolts';
import { PracticeTarget, type TargetTuning } from './PracticeTarget';
import type { WeaponButtons, Wielder } from './Weapon';

/** The format of assets/data/targets.json. */
export type TargetsTuning = Record<string, TargetTuning>;

/** All fighting rules together. Has no graphics, so tests can run it directly. */
export class Combat {
  readonly events = new CombatEvents();
  readonly battlefield: Battlefield;
  readonly bolts: LaserBolts;
  readonly arsenal: Arsenal;
  readonly targets: PracticeTarget[];

  constructor(
    physics: PhysicsWorld,
    arsenalTuning: ArsenalTuning,
    targetsTuning: TargetsTuning,
    placements: TargetPlacement[],
    safeZones = new SafeZones(),
  ) {
    this.battlefield = new Battlefield(physics, this.events, safeZones);
    this.bolts = new LaserBolts(this.battlefield);
    this.arsenal = new Arsenal(arsenalTuning, this.battlefield, this.bolts);
    this.targets = placements.map((placement) => {
      const tuning = targetsTuning[placement.kind];
      if (!tuning) throw new AssetError(`Unknown target "${placement.kind}" in the room file`);
      return new PracticeTarget(placement, tuning, physics);
    });
    for (const target of this.targets) this.battlefield.add(target);
    physics.step();
  }

  step(dt: number, buttons: WeaponButtons, wielder: Wielder, playerFeet: Vector3): void {
    for (const target of this.targets) target.step(dt, playerFeet);
    this.battlefield.physics.step();
    this.bolts.step(dt);
    this.arsenal.update(dt, buttons, wielder);
  }

  reset(): void {
    this.bolts.clear();
    this.arsenal.reset();
    for (const target of this.targets) target.restore();
  }
}
