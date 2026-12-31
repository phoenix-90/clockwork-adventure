import type { EnemyStats } from '../combat/Spotter';
import type { EnemyMind } from '../enemies/Enemy';
import { element } from './dom';

const MINDS: Record<EnemyMind, string> = {
  calm: 'Calm',
  hunting: 'Hunting you',
  guarding: 'Guarding',
  shocked: 'Shocked',
  stunned: 'Stunned',
  charmed: 'Fights for you',
  dancing: 'Dancing',
};

/** The stats of whoever you look at, on a brass plate that opens and closes. */
export class EnemyPlate {
  private readonly name = element('span', 'enemy-name');
  private readonly mind = element('span', 'enemy-mind');
  private readonly fill = element('div', 'fill');
  private readonly health = element('span');
  private readonly attack = element('span', 'enemy-attack');
  private readonly distance = element('span', 'enemy-distance');
  readonly root = element(
    'div',
    'enemy-plate',
    '',
    element(
      'div',
      'enemy-rim',
      '',
      element(
        'div',
        'enemy-stats',
        '',
        element('div', 'enemy-line enemy-head', '', this.name, this.mind),
        element('div', 'bar', '', this.fill),
        element('div', 'enemy-line', '', this.health, this.distance),
        this.attack,
      ),
    ),
  );

  /** Null closes the plate. It keeps its texts until it is out of view. */
  update(enemy: EnemyStats | null): void {
    this.root.dataset.open = String(enemy !== null);
    if (!enemy) return;
    const { name, health, maxHealth, attack, mind, distance } = enemy;
    // The bar slides when somebody is hurt, but not from one enemy to the next.
    this.fill.style.transition = this.name.textContent === name ? '' : 'none';
    this.name.textContent = name;
    this.mind.textContent = mind ? MINDS[mind] : '';
    this.mind.dataset.mind = mind ?? '';
    this.fill.style.scale = `${health / maxHealth} 1`;
    this.health.textContent = `Health ${Math.ceil(health)} / ${maxHealth}`;
    this.distance.textContent = `${distance.toFixed(0)} m away`;
    this.attack.hidden = attack === null;
    this.attack.textContent = `Attack ${attack}`;
  }
}
