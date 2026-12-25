import type { WeaponStatus } from '../combat/Weapon';
import { element } from './dom';
import type { Silhouette } from './silhouette';

/** Shows the weapon in your hand as a silhouette, and its batteries if it has any. */
export class WeaponPanel {
  readonly root = element('div', 'weapon-panel');
  private readonly picture = element('div', 'silhouette');
  private readonly body = element('div', 'silhouette-body');
  private readonly light = element('div', 'silhouette-light');
  private readonly name = element('span', 'weapon-name');
  private readonly amount = element('span', 'weapon-amount');
  private readonly batteries = element('div', 'batteries');
  private shown: Silhouette | null = null;

  constructor() {
    this.picture.append(this.body, this.light);
    this.root.append(this.picture, element('div', 'weapon-line', '', this.name, this.amount), this.batteries);
  }

  update(name: string, status: WeaponStatus, silhouette: Silhouette): void {
    const { level, spending, color, cells, hint } = status;
    this.root.style.setProperty('--power', color);
    this.name.textContent = name;
    this.show(silhouette);
    // The lights on the silhouette go out together with the ones on the weapon.
    this.light.style.opacity = String(cells > 0 ? level : 1);

    this.batteries.hidden = cells === 0;
    this.batteries.dataset.state = spending > 0 ? 'spending' : hint;
    this.amount.textContent = cells === 0 ? '' : describe(status);
    while (this.batteries.childElementCount < cells) this.batteries.append(createBattery());
    [...this.batteries.children].forEach((battery, i) => {
      const inside = (charge: number) => Math.min(1, Math.max(0, charge * cells - i));
      const { style } = battery as HTMLElement;
      style.setProperty('--filled', String(inside(level)));
      style.setProperty('--kept', String(inside(level - spending)));
    });
  }

  private show(silhouette: Silhouette): void {
    if (silhouette === this.shown) return;
    this.shown = silhouette;
    this.picture.style.aspectRatio = String(silhouette.aspect);
    this.body.style.maskImage = `url(${silhouette.body})`;
    this.light.style.maskImage = `url(${silhouette.light})`;
  }
}

/** How much the coming shot uses, or else how much there is. */
function describe({ level, spending }: WeaponStatus): string {
  const percent = (share: number) => `${Math.round(share * 100)}%`;
  return spending > 0 ? `Shot ${percent(spending)}` : percent(level);
}

/** The liquid that stays, and the part of it that the coming shot will use. */
function createBattery(): HTMLElement {
  return element('div', 'battery', '', element('div', 'liquid'), element('div', 'liquid-spending'));
}
