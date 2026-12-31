import type { BlockStatus, CoinStatus, SpecialStatus, WeaponStatus } from '../combat/Weapon';
import { element } from './dom';
import type { Silhouette } from './silhouette';

/** Shows the weapon in your hand as a silhouette, its batteries, and when its second attack is ready. */
export class WeaponPanel {
  readonly root = element('div', 'weapon-panel');
  private readonly picture = element('div', 'silhouette');
  private readonly body = element('div', 'silhouette-body');
  private readonly light = element('div', 'silhouette-light');
  private readonly name = element('span', 'weapon-name');
  private readonly amount = element('span', 'weapon-amount');
  private readonly batteries = element('div', 'batteries');
  private readonly block = element('div', 'block', '', element('div', 'block-icon'), element('div', 'block-bar'));
  private readonly coins = element('div', 'coins');
  private shown: Silhouette | null = null;

  constructor() {
    this.picture.append(this.body, this.light);
    this.root.append(this.picture, element('div', 'weapon-line', '', this.name, this.amount), this.batteries, this.block, this.coins);
  }

  update(name: string, status: WeaponStatus, silhouette: Silhouette): void {
    const { level, spending, color, cells, block, special, hint } = status;
    this.root.style.setProperty('--power', color);
    this.name.textContent = name;
    this.show(silhouette);
    // The lights on the silhouette go out together with the ones on the weapon.
    this.light.style.opacity = String(cells > 0 ? level : 1);

    this.batteries.hidden = cells === 0;
    this.batteries.dataset.kind = status.amount || special?.kind === 'steam' ? 'shells' : 'charge';
    this.batteries.dataset.state = spending > 0 ? 'spending' : hint;
    this.amount.textContent = block && !status.amount ? describeBlock(block) : special ? describeSpecial(special, spending) : describeCharge(status);
    const second = block ?? special;
    this.block.hidden = !second;
    if (second) {
      this.block.dataset.kind = block ? 'block' : special?.kind;
      this.block.dataset.state = block?.active ? 'active' : second.wait > 0 ? 'cooling' : 'ready';
      this.block.style.setProperty('--ready', String(second.ready));
    }
    this.showCoins(status.coins);
    while (this.batteries.childElementCount > cells) this.batteries.lastElementChild?.remove();
    while (this.batteries.childElementCount < cells) this.batteries.append(createBattery());
    [...this.batteries.children].forEach((battery, i) => {
      const inside = (charge: number) => Math.min(1, Math.max(0, charge * cells - i));
      const { style } = battery as HTMLElement;
      style.setProperty('--filled', String(inside(level)));
      style.setProperty('--kept', String(inside(level - spending)));
    });
  }

  /** One for each that fits in the pouch. The next one fills up from below. */
  private showCoins(status: CoinStatus | undefined): void {
    const { coins } = this;
    coins.hidden = !status;
    if (!status) return;
    const { count, most, next } = status;
    coins.title = `${count} of ${most} coins`;
    while (coins.childElementCount > most) coins.lastElementChild?.remove();
    while (coins.childElementCount < most) coins.append(element('div', 'coin'));
    [...coins.children].forEach((coin, i) => {
      (coin as HTMLElement).dataset.full = String(i < count);
      (coin as HTMLElement).style.setProperty('--filled', String(i < count ? 1 : i === count ? next : 0));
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
function describeCharge({ level, spending, amount }: WeaponStatus): string {
  if (amount) return amount;
  return spending > 0 ? `Shot ${percent(spending)}` : percent(level);
}

function describeBlock({ active, wait }: BlockStatus): string {
  if (active) return 'Blocking';
  return wait > 0 ? `Block in ${Math.ceil(wait)} s` : 'Block ready';
}

function describeSpecial({ kind, wait, left }: SpecialStatus, steam: number): string {
  if (steam > 0) return `Steam ${percent(steam)}`;
  const seconds = `${Math.ceil(wait)} s`;
  // The name of the hammer leaves less space.
  if (kind === 'rocket') return wait > 0 ? `Rocket ${seconds}` : 'Ready';
  if (kind === 'pull') return wait > 0 ? `Throw in ${seconds}` : 'Throw ready';
  if (kind === 'steam') return wait > 0 ? `Steam ${seconds}` : 'Steam';
  if (kind === 'turret') return left !== undefined ? `Runs ${Math.ceil(left)} s` : wait > 0 ? `Turret ${seconds}` : 'Turret ready';
  if (kind === 'wire') return left !== undefined ? `Holds ${Math.ceil(left)} s` : wait > 0 ? `Wire ${seconds}` : 'Wire ready';
  if (kind === 'rush') return wait > 0 ? `Rush ${seconds}` : 'Rush ready';
  if (kind === 'heap') return wait > 0 ? `Magnet ${seconds}` : 'Magnet ready';
  if (kind === 'uppercut') return wait > 0 ? `Uppercut ${seconds}` : 'Uppercut ready';
  if (kind === 'tune') return wait > 0 ? `Tune ${seconds}` : 'Tune ready';
  return wait > 0 ? `Shock in ${seconds}` : 'Shock ready';
}

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** The liquid that stays, and the part of it that the coming shot will use. */
function createBattery(): HTMLElement {
  return element('div', 'battery', '', element('div', 'liquid'), element('div', 'liquid-spending'));
}
