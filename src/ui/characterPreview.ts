import type { ArsenalTuning } from '../combat/Arsenal';
import type { Settings } from '../core/Settings';
import type { ArmorTuning } from '../player/armor';
import { ArmorParts } from '../player/ArmorParts';
import { BodyMotion } from '../player/BodyMotion';
import { PlayerRig } from '../player/PlayerRig';
import type { ModelLibrary } from '../render/ModelLibrary';
import type { Inventory } from '../rewards/Inventory';
import type { Wardrobe } from '../rewards/Wardrobe';
import { RestingPose } from '../title/restingPose';
import { createTurntable } from './turntable';

const STANDING = { right: 0, forward: 0, climbing: 0, grounded: true, crouch: 0, sliding: false, busy: false };

/** A picture of your character that turns around and follows the settings. */
export function createCharacterPreview(models: ModelLibrary, settings: Settings): HTMLElement {
  const rig = new PlayerRig(models);
  const motion = new BodyMotion(rig);
  settings.watch((values) => rig.applyLook(values));
  return createTurntable(rig.group, { width: 200, height: 280, distance: 4.6 }, (seconds) => {
    motion.update({ ...STANDING, seconds }, 0);
    rig.swingCoat(seconds, 0);
  });
}

/** What the character in the inventory has on. */
export interface Equipment {
  inventory: Inventory;
  wardrobe: Wardrobe;
  arsenal: ArsenalTuning;
  armor: ArmorTuning;
}

/** The same with the two weapons that you carry and the armor that you wear. */
export function createArmedPreview(models: ModelLibrary, settings: Settings, { inventory, wardrobe, arsenal, armor }: Equipment): HTMLElement {
  const rig = new PlayerRig(models);
  const pose = new RestingPose(rig, models, arsenal);
  const parts = new ArmorParts(rig, models, armor);
  settings.watch((values) => rig.applyLook(values));
  inventory.watch(({ equipped }) => {
    pose.equip(equipped);
    parts.gauntletOn = equipped.includes('gauntlet');
  });
  wardrobe.watch(({ worn }) => parts.wear(worn));
  return createTurntable(rig.group, { width: 260, height: 320, distance: 5.5 }, (seconds) => pose.update(seconds));
}
