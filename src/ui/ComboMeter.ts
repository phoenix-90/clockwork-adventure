import { element } from './dom';
import { replay } from './replay';

export interface ComboStatus {
  /** False hides the meter. */
  active: boolean;
  /** The letter of the rank. */
  rank: string;
  /** The place of the rank, from 0 for the lowest one to 1 for the highest one. */
  height: number;
  /** How far it is to the next rank, from 0 to 1. */
  fill: number;
  /** Nothing was hit for too long. */
  dropping: boolean;
  /** Share of extra cogs that enemies drop. */
  extraCogs: number;
}

/** From the lowest rank to the highest one, like the power colours of the rifle. */
const COLORS = ['#bfa57d', '#58b4ff', '#8a6bff', '#ff5fd2', '#ffd24a'];

/** How well you fight: a letter, and a bar that shows how far it is to the next one. */
export class ComboMeter {
  private readonly letter = element('div', 'combo-letter');
  private readonly fill = element('div', 'fill');
  private readonly bonusNumber = element('span');
  private readonly bonus = element('div', 'combo-bonus', '', this.bonusNumber, element('div', 'cog-icon'));
  readonly root = element('div', 'combo', '', this.letter, element('div', 'bar', '', this.fill), this.bonus);
  private lastHeight = 0;

  update({ active, rank, height, fill, dropping, extraCogs }: ComboStatus): void {
    this.root.hidden = !active;
    this.letter.textContent = rank;
    this.fill.style.scale = `${fill} 1`;
    this.root.style.setProperty('--rank', COLORS[Math.round(height * (COLORS.length - 1))]);
    this.root.dataset.dropping = String(dropping);
    this.bonusNumber.textContent = `+${Math.round(extraCogs * 100)}%`;
    // It keeps its space, or the letter would jump up and down.
    this.bonus.style.visibility = extraCogs > 0 ? '' : 'hidden';
    if (height > this.lastHeight) replay(this.letter);
    this.lastHeight = height;
  }
}
