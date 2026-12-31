import type { ArmStatus } from '../mech/MechArms';
import { ARM_SIDES, type ArmSide } from '../mech/tuning';
import { element } from './dom';

export interface MechStatus {
  name: string;
  arms: Record<ArmSide, ArmStatus>;
  /** True if you look out of its head. */
  inside: boolean;
  /** False while you get in or out. */
  driven: boolean;
  flying: boolean;
  /** False while its jet pack is off. */
  canFly: boolean;
  /** The weapon for both hands, and if it holds that now. Null if you do not own it. */
  dagger: { name: string; out: boolean } | null;
  /** How much it can still take. Null where nothing can hurt it. */
  armor: ArmorStatus | null;
  /** True while you cannot get out. */
  locked: boolean;
  /** `charge` goes from 0 (just used) to 1. */
  dash: { charge: number; ready: boolean };
  /** The places that it can fly to. */
  signposts: Signpost[];
}

export interface ArmorStatus {
  current: number;
  max: number;
  repairs: number;
  mostRepairs: number;
  /** What one repair gives back. */
  share: number;
  /** Seconds since the last hit and the last repair. */
  sinceHit: number;
  sinceRepair: number;
}

/** The name of a place, on the screen where it is. `x` and `y` go from 0 to 1 across and down. */
export interface Signpost {
  name: string;
  metres: number;
  x: number;
  y: number;
}

type MechKeys = Record<'leave' | 'repair' | 'jump' | 'crouch' | 'sprint' | 'dash' | 'attack' | 'secondary' | 'weapon1' | 'weapon2' | 'weapon3' | 'toggleView', string | null>;

const NO_KEY = '(no key)';

/** What one arm of the mech holds, and when it can fire again. */
class ArmPanel {
  readonly root: HTMLElement;
  readonly fireKey = element('span', 'mech-key');
  readonly switchKey = element('span', 'mech-key');
  private readonly name = element('span', 'mech-weapon');
  private readonly other = element('span');
  private readonly fill = element('div', 'fill');
  private readonly bar = element('div', 'bar', '', this.fill);

  constructor(side: ArmSide) {
    this.root = element(
      'div',
      `mech-arm mech-${side}`,
      '',
      element('div', 'mech-line', '', this.fireKey, this.name),
      this.bar,
      element('div', 'mech-line mech-other', '', this.switchKey, this.other),
    );
  }

  update({ name, color, ready, charge, other }: ArmStatus): void {
    this.name.textContent = name;
    this.other.textContent = other ?? '';
    this.root.dataset.both = String(other === null);
    const { style, dataset } = this.root;
    style.setProperty('--power', color);
    dataset.state = charge > 0 ? 'charging' : ready < 1 ? 'busy' : 'ready';
    this.fill.style.scale = `${charge > 0 ? charge : ready} 1`;
  }
}

/** So long the bar flashes after a hit or a repair, in seconds. */
const FLASH = 0.35;
/** Below this share of its armor, the bar warns you. */
const LOW = 0.3;

/** The armor of the mech in the last arena, and the repairs that are left. */
class ArmorBar {
  readonly key = element('span', 'mech-key');
  private readonly number = element('span', 'mech-armor-number');
  private readonly fill = element('div', 'fill');
  private readonly loss = element('div', 'boss-loss');
  private readonly wrenches = element('div', 'mech-repairs');
  readonly root = element(
    'div',
    'mech-armor',
    '',
    element('div', 'mech-line', '', element('span', '', 'Armor'), this.number, this.key, this.wrenches),
    element('div', 'bar', '', this.loss, this.fill),
  );

  update(armor: ArmorStatus | null): void {
    this.root.hidden = !armor;
    if (!armor) return;
    const { current, max, repairs, mostRepairs, share, sinceHit, sinceRepair } = armor;
    this.number.textContent = `${Math.ceil(current)}`;
    this.fill.style.scale = `${current / max} 1`;
    this.loss.style.scale = `${current / max} 1`;
    this.root.dataset.state = sinceHit < FLASH ? 'hit' : sinceRepair < FLASH * 2 ? 'repaired' : current < max * LOW ? 'low' : 'fine';
    while (this.wrenches.children.length < mostRepairs) this.wrenches.append(element('span', 'mech-repair', `+${share}`));
    [...this.wrenches.children].forEach((wrench, i) => ((wrench as HTMLElement).dataset.left = String(i < repairs)));
  }
}

/** The controls of the mech: its two arms at the sides of the screen, and the frame of its cockpit. */
export class MechPanel {
  readonly root = element('div', 'mech-panel');
  private readonly arms: Record<ArmSide, ArmPanel> = { left: new ArmPanel('left'), right: new ArmPanel('right') };
  private readonly name = element('div', 'mech-name');
  private readonly keys = element('div', 'mech-keys');
  private readonly dashKey = element('span', 'mech-key');
  private readonly dashIcon = element('div', 'dash-icon');
  private readonly daggerKey = element('span', 'mech-key');
  private readonly daggerName = element('span');
  private readonly dagger = element('div', 'mech-dagger', '', this.daggerKey, this.daggerName);
  private readonly dash = element('div', 'mech-dash', '', this.dashKey, this.dashIcon, element('span', '', 'Dash'));
  private readonly armor = new ArmorBar();
  private readonly signposts = element('div', 'signposts');
  /** What the keys do on the ground, and in the air. */
  private help = { walking: '', jumping: '', flying: '', leaves: '' };
  private readonly cockpit = element('div', 'mech-cockpit', '', element('div', 'mech-visor'));

  constructor() {
    this.root.hidden = true;
    this.root.append(this.signposts, this.cockpit, this.arms.left.root, this.arms.right.root, this.armor.root, element('div', 'mech-middle', '', this.dagger, this.dash, this.name, this.keys));
  }

  nameKeys({ leave, repair, jump, crouch, sprint, dash, attack, secondary, weapon1, weapon2, weapon3, toggleView }: MechKeys): void {
    this.arms.left.fireKey.textContent = attack ?? NO_KEY;
    this.arms.right.fireKey.textContent = secondary ?? NO_KEY;
    this.arms.left.switchKey.textContent = weapon1 ?? NO_KEY;
    this.arms.right.switchKey.textContent = weapon2 ?? NO_KEY;
    this.daggerKey.textContent = weapon3 ?? NO_KEY;
    this.dashKey.textContent = dash ?? NO_KEY;
    this.armor.key.textContent = repair ?? NO_KEY;
    const walking = (jumps: string) => `${sprint ?? NO_KEY} runs · ${jump ?? NO_KEY} ${jumps} · ${toggleView ?? NO_KEY} changes the view`;
    this.help = {
      walking: walking('jumps, hold it to fly'),
      jumping: walking('jumps'),
      leaves: ` · ${leave ?? NO_KEY} gets out`,
      flying: `${jump ?? NO_KEY} up · ${crouch ?? NO_KEY} down and land · ${sprint ?? NO_KEY} faster`,
    };
  }

  update(status: MechStatus | null): void {
    this.root.hidden = !status;
    if (!status) return;
    this.root.dataset.driven = String(status.driven);
    this.cockpit.dataset.inside = String(status.inside);
    this.name.textContent = status.name;
    this.keys.textContent = status.flying ? this.help.flying : (status.canFly ? this.help.walking : this.help.jumping) + (status.locked ? '' : this.help.leaves);
    this.armor.update(status.armor);
    this.dagger.hidden = !status.dagger;
    this.daggerName.textContent = status.dagger?.out ? 'Puts the dagger away' : (status.dagger?.name ?? '');
    this.dagger.dataset.out = String(status.dagger?.out ?? false);
    this.dash.dataset.ready = String(status.dash.ready);
    this.dashIcon.style.setProperty('--charge', `${status.dash.charge}`);
    this.showSignposts(status.signposts);
    for (const side of ARM_SIDES) this.arms[side].update(status.arms[side]);
  }

  private showSignposts(posts: readonly Signpost[]): void {
    while (this.signposts.children.length < posts.length) this.signposts.append(element('div', 'signpost', '', element('span'), element('small')));
    [...this.signposts.children].forEach((child, i) => {
      const post = posts[i];
      const label = child as HTMLElement;
      // At the edges they would be cut off.
      label.hidden = !post || post.x < 0.04 || post.x > 0.96 || post.y < 0.05 || post.y > 0.8;
      if (label.hidden) return;
      label.style.left = `${post.x * 100}%`;
      label.style.top = `${post.y * 100}%`;
      label.children[0].textContent = post.name;
      label.children[1].textContent = `${Math.round(post.metres / 10) * 10} m`;
    });
  }
}
