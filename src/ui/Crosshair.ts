import type { WeaponId } from '../combat/Arsenal';
import type { WeaponStatus } from '../combat/Weapon';
import type { CrosshairShape, SettingsData } from '../core/Settings';
import { element } from './dom';
import { replay } from './replay';

/** 'none' means that you do not wear the grapple, and 'busy' that the hook is flying, coming back or cooling down. */
export type HookState = 'none' | 'out-of-range' | 'ready' | 'attached' | 'busy';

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
  saws: 'teeth',
  chain: 'sweep',
  revolver: 'chambers',
  thrower: 'flame',
  bombs: 'ladder',
  wrench: 'jaws',
  bow: 'arrow',
  umbrella: 'ribs',
  lance: 'spiral',
  magnet: 'horseshoe',
  fists: 'knuckles',
  gramophone: 'waves',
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
/** One for each round in the cylinder. */
const CHAMBERS = [0, 60, 120, 180, 240, 300];
/** Hooked, like the teeth of a saw. */
const TEETH = [0, 60, 120, 180, 240, 300];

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
  <g class="aim aim-teeth">${repeat(TEETH, (turn) => `<path transform="rotate(${turn})" d="M -4 -11 L 3 -16 L 3 -11.5" />`)}</g>
  <g class="aim aim-sweep"><path d="M -20 7 Q 0 -3 20 7" /><path d="M 15 9.5 L 20 7 L 17.5 2" /><path d="M -15 9.5 L -20 7 L -17.5 2" /></g>
  <g class="aim aim-chambers">${repeat(CHAMBERS, (turn) => `<circle class="circle" transform="rotate(${turn})" cy="-11.5" r="2.3" />`)}</g>
  <g class="aim aim-flame"><path d="M -7 14 Q -19 5 -12 -7 Q -10 -1 -7 -2 Q -9 -11 0 -18" /><path d="M 7 14 Q 19 5 12 -7 Q 10 -1 7 -2 Q 9 -11 0 -18" /></g>
  <g class="aim aim-ladder"><path d="M -8 0 H -15" /><path d="M 8 0 H 15" /><path d="M -6 8 H 6" /><path d="M -4 14 H 4" /><path d="M -2 20 H 2" /></g>
  <g class="aim aim-jaws"><path d="M -7 -14 L -14 -8 V 8 L -7 14" /><path d="M 7 -14 L 14 -8 V 8 L 7 14" /></g>
  <g class="aim aim-arrow"><path d="M -13 9 L -4 0 L -13 -9" /><path d="M 13 9 L 4 0 L 13 -9" /><path d="M 0 7 V 18" /></g>
  <g class="aim aim-ribs"><path d="M -16 5 A 16 16 0 0 1 16 5" /><path d="M -16 5 Q -12 0 -8 5 M 16 5 Q 12 0 8 5" /><path d="M 0 -11 V -16" /></g>
  <g class="aim aim-spiral">${repeat([0, 120, 240], (turn) => `<path transform="rotate(${turn})" d="M 6 0 Q 9 -12 -6 -15" />`)}</g>
  <g class="aim aim-horseshoe"><path d="M -11 -15 V 1 A 11 11 0 0 0 11 1 V -15" /><path d="M -14 -10 H -8 M 8 -10 H 14" /></g>
  <g class="aim aim-knuckles">${repeat(SIDES, (turn) => `<path transform="rotate(${turn + 45})" d="M -4 -9 V -13 Q -4 -16 0 -16 Q 4 -16 4 -13 V -9" />`)}</g>
  <g class="aim aim-waves">${repeat([90, 270], (turn) => `<path d="${arc(9, turn - 38, turn + 38)}" /><path d="${arc(15, turn - 34, turn + 34)}" />`)}</g>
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
