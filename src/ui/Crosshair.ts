import type { WeaponId } from '../combat/Arsenal';
import type { WeaponStatus } from '../combat/Weapon';
import type { CrosshairShape, SettingsData } from '../core/Settings';
import { element } from './dom';
import { replay } from './replay';

/** 'busy' means the hook is flying, coming back or cooling down. */
export type HookState = 'out-of-range' | 'ready' | 'attached' | 'busy';

export interface CrosshairStatus {
  hook: HookState;
  weaponId: WeaponId;
  weapon: WeaponStatus;
  /** True if an attack now would hit someone. */
  onEnemy: boolean;
  /** True while looking through the scope. */
  scoped: boolean;
}

const SHAPES: Record<WeaponId, CrosshairShape> = {
  rifle: 'lines',
  sword: 'arcs',
  gauntlet: 'circle',
  hammer: 'wedge',
  cannon: 'ring',
};

/** An arc around the middle, between two angles in degrees. 0 is up, and it goes clockwise. */
function arc(radius: number, from: number, to: number): string {
  const point = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return `${(Math.sin(angle) * radius).toFixed(2)} ${(-Math.cos(angle) * radius).toFixed(2)}`;
  };
  return `M ${point(from)} A ${radius} ${radius} 0 0 1 ${point(to)}`;
}

const repeat = (turns: number[], draw: (turn: number) => string) => turns.map(draw).join('');
const SIDES = [0, 90, 180, 270];
const CORNERS = [45, 135, 225, 315];
/** One for each pellet of a barrel. */
const PELLETS = [0, 45, 90, 135, 180, 225, 270, 315];

/** The style sheet decides which of these are visible, and moves and colours them. */
const DRAWING = `
<svg viewBox="-40 -40 80 80">
  <g class="power">
    ${repeat(SIDES, (turn) => `<path class="power-track" d="${arc(25, turn + 5, turn + 85)}" />`)}
    ${repeat(SIDES, (turn) => `<path class="power-fill" pathLength="1" d="${arc(25, turn + 5, turn + 85)}" />`)}
  </g>
  <g class="hook">
    ${repeat(CORNERS, (turn) => `<path style="--turn: ${turn}deg" d="M -3.5 3.5 L 0 0 L 3.5 3.5" />`)}
  </g>
  <g class="aim aim-lines">${repeat(SIDES, (turn) => `<path style="--turn: ${turn}deg" d="M 0 0 V -7" />`)}</g>
  <g class="aim aim-arcs"><path d="${arc(13, 50, 130)}" /><path d="${arc(13, 230, 310)}" /></g>
  <g class="aim aim-circle"><circle class="circle" r="11" /></g>
  <g class="aim aim-wedge"><path d="M -14 3 L -8 11 H 8 L 14 3" /><path d="M 0 11 V 16" /></g>
  <g class="aim aim-ring">${repeat(PELLETS, (turn) => `<path d="${arc(15, turn - 7, turn + 7)}" />`)}</g>
  <circle class="dot" r="1.8" />
  <g class="hit">${repeat(CORNERS, (turn) => `<path style="--turn: ${turn}deg" d="M 0 0 V -8" />`)}</g>
</svg>`;

/** Shows where you aim, what the hook and the weapon can do there, and the power of a shot. */
export class Crosshair {
  readonly root = element('div', 'crosshair');
  private readonly aims: Element[];
  private readonly hit: Element;
  private readonly powerParts: SVGPathElement[];
  private shape: SettingsData['crosshairShape'] = 'weapon';

  constructor() {
    this.root.innerHTML = DRAWING;
    this.aims = [...this.root.querySelectorAll('.aim')];
    this.hit = this.root.querySelector('.hit')!;
    this.powerParts = [...this.root.querySelectorAll<SVGPathElement>('.power-fill')];
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.shape = settings.crosshairShape;
    this.root.dataset.corners = String(settings.crosshairHook);
    const { style } = this.root;
    style.setProperty('--size', String(settings.crosshairSize / 100));
    style.setProperty('--thickness', String(settings.crosshairThickness / 100));
    style.setProperty('--opacity', String(settings.crosshairOpacity / 100));
    style.setProperty('--color', settings.crosshairColor);
    style.setProperty('--hit-color', settings.crosshairHitColor);
  }

  update({ hook, weaponId, weapon, onEnemy, scoped }: CrosshairStatus): void {
    const { spending, color, hint } = weapon;
    const { dataset, style } = this.root;
    dataset.hook = hook;
    dataset.shape = this.shape === 'weapon' ? SHAPES[weaponId] : this.shape;
    dataset.enemy = String(onEnemy);
    dataset.scoped = String(scoped);
    dataset.usable = String(hint !== 'empty' && hint !== 'reloading' && hint !== 'drained');
    dataset.powering = String(spending > 0);
    style.setProperty('--power', color);
    style.setProperty('--spending', String(spending));
    // One part for each battery that the shot uses.
    this.powerParts.forEach((part, i) => {
      const filled = Math.min(1, Math.max(0, spending * this.powerParts.length - i));
      part.style.strokeDashoffset = String(1 - filled);
    });
  }

  /** Shows for a moment that an attack did damage. */
  showHit(): void {
    replay(this.hit);
  }

  /** The marks jump apart when a gun fires. */
  showShot(): void {
    this.aims.forEach(replay);
  }
}
