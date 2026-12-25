import type { WeaponId } from '../combat/Arsenal';
import type { Settings } from '../core/Settings';
import { Crosshair, type CrosshairStatus } from './Crosshair';
import { element } from './dom';

const STATUS: Omit<CrosshairStatus, 'weaponId' | 'onEnemy'> = {
  hook: 'ready',
  weapon: { level: 1, spending: 0, color: '', cells: 0, block: null, hint: 'none' },
  scoped: false,
};

const EXAMPLES: [label: string, weaponId: WeaponId, onEnemy: boolean][] = [
  ['Sword', 'sword', false],
  ['Rifle', 'rifle', false],
  ['Gauntlet', 'gauntlet', false],
  ['Hammer', 'hammer', false],
  ['Cannon', 'cannon', false],
  ['You would hit', 'rifle', true],
];

/** Examples of the crosshair that follow the settings. */
export function createCrosshairPreview(settings: Settings): HTMLElement {
  const examples = EXAMPLES.map(([label, weaponId, onEnemy]) => {
    const crosshair = new Crosshair();
    settings.watch((values) => {
      crosshair.applySettings(values);
      crosshair.update({ ...STATUS, weaponId, onEnemy });
    });
    return element('div', 'crosshair-example', '', crosshair.root, element('span', '', label));
  });
  return element('div', 'crosshair-preview', '', ...examples);
}
