import type { EnemyStats } from '../combat/Spotter';
import type { WeaponStatus } from '../combat/Weapon';
import type { SettingsData } from '../core/Settings';
import type { Usable } from '../level/Level';
import type { QuestStatus } from '../people/People';
import type { Talk } from '../people/Talk';
import { BossBar, type BossStatus } from './BossBar';
import { ComboMeter, type ComboStatus } from './ComboMeter';
import { Crosshair, type CrosshairStatus } from './Crosshair';
import { element } from './dom';
import { MechPanel, type MechStatus } from './MechPanel';
import { EnemyPlate } from './EnemyPlate';
import { QuestPanel } from './QuestPanel';
import { replay } from './replay';
import { SceneOverlay, type SceneStatus } from './SceneOverlay';
import type { Silhouette } from './silhouette';
import { createSteampunkFrame, showSpeed } from './steampunkFrame';
import { TalkBox } from './TalkBox';
import { TrialPanel, type TrialStatus } from './TrialPanel';
import { WeaponPanel } from './WeaponPanel';

export interface HudStatus extends CrosshairStatus {
  /** False while the game stands still, for example in a shop. */
  playing: boolean;
  /** Whoever you look at. */
  enemy: EnemyStats | null;
  /** A cut scene. It hides everything else. */
  scene: SceneStatus | null;
  /** The boss that you fight. */
  boss: BossStatus | null;
  /** Where the enemy is that the camera is locked on to, from 0 to 1 across and down the screen. */
  lock: { x: number; y: number } | null;
  metresPerSecond: number;
  health: number;
  maxHealth: number;
  /** 0 while there is enough health, and up to 1 the closer the player is to dying. */
  danger: number;
  /** Healing potions that you carry, and how many you can carry. */
  potions: number;
  mostPotions: number;
  /** Null without the dash legs. `charge` goes from 0 (just used) to 1. */
  dash: { charge: number; ready: boolean } | null;
  /** The same for the shock belt. */
  belt: { charge: number; ready: boolean } | null;
  /** The same for the shadow cloak. While it hides you, `charge` is what is left of that time. */
  cloak: { charge: number; ready: boolean; active: boolean } | null;
  /** The same for the slow watch. */
  watch: { charge: number; ready: boolean; active: boolean } | null;
  mirrors: { charge: number; ready: boolean } | null;
  /** Null without the pressure engine. `height` goes from 0 to 1, and `bonus` is the share of extra damage. */
  engine: { height: number; bonus: number } | null;
  /** Null without the spare heart. False once it was used in this level. */
  heart: { ready: boolean } | null;
  /** True while nothing can hurt the player. */
  safe: boolean;
  /** True while the last arena waits for the mech. */
  callsMech: boolean;
  /** What the player can use here with the key for the shop. */
  usable: Usable | null;
  cogs: number;
  /** The level of the player, not of the game. */
  level: number;
  /** Collected since the last level-up. */
  exp: number;
  expNeeded: number;
  /** One for each door key the player holds. */
  keyColors: readonly string[];
  combo: ComboStatus;
  /** The two arms of the mech while you drive it. They take the place of everything about yourself. */
  mech: MechStatus | null;
  /** The trial of the colosseum, while you are there in the mech. */
  trial: TrialStatus | null;
  /** The quests that you are at. */
  quests: readonly QuestStatus[];
  /** While you talk to somebody. */
  talk: Talk | null;
  weaponName: string;
  silhouette: Silhouette;
}

/** The actions whose keys are named somewhere on the screen. */
export type HudKey = 'reload' | 'shop' | 'drink' | 'dash' | 'cloak' | 'watch' | 'jump' | 'crouch' | 'sprint' | 'attack' | 'secondary' | 'weapon1' | 'weapon2' | 'weapon3' | 'toggleView';

/** The code is on the tablet too. It never changes, so it has no key binding. */
const CALL_MECH = 'Press ↑ ← ↓ → to call the Eva: unit zx';

/** Information on top of the game. */
export class Hud {
  private readonly root = element('div', 'hud');
  private readonly scope = element('div', 'scope');
  private readonly crosshair = new Crosshair();
  private readonly lockMark = element('div', 'lock-mark');
  private readonly hint = element('div', 'hint');
  private readonly message = element('div', 'message');
  private readonly lowHealth = element('div', 'low-health');
  private readonly pain = element('div', 'pain');
  private readonly speed = element('div', 'speed');
  private readonly keys = element('div', 'keys');
  private readonly safeLabel = element('div', 'safe-label', 'Safe zone');
  private readonly cogNumber = element('span');
  private readonly cogs = element('div', 'cogs', '', element('div', 'cog-icon'), this.cogNumber);
  private readonly levelNumber = element('span');
  private readonly expNumber = element('span', 'exp-number');
  private readonly expFill = element('div', 'fill');
  private readonly exp = element(
    'div',
    'exp',
    '',
    element('div', 'exp-line', '', this.levelNumber, this.expNumber),
    element('div', 'bar', '', this.expFill),
  );
  private readonly healing = element('div', 'healing');
  private readonly travel = element('div', 'travel');
  private readonly potionKey = element('span', 'potion-key');
  private readonly bottles = element('div', 'potion-bottles');
  private readonly potions = element('div', 'potions', '', this.potionKey, this.bottles);
  private readonly dashKey = element('span');
  private readonly dashIcon = element('div', 'dash-icon');
  private readonly dash = element('div', 'gadget', '', this.dashKey, this.dashIcon);
  private readonly beltIcon = element('div', 'belt-icon');
  private readonly belt = element('div', 'gadget', '', this.beltIcon);
  private readonly cloakKey = element('span');
  private readonly cloakIcon = element('div', 'cloak-icon');
  private readonly cloak = element('div', 'gadget', '', this.cloakKey, this.cloakIcon);
  private readonly watchKey = element('span');
  private readonly watchIcon = element('div', 'watch-icon');
  private readonly watch = element('div', 'gadget', '', this.watchKey, this.watchIcon);
  private readonly mirrorIcon = element('div', 'mirror-icon');
  private readonly mirrors = element('div', 'gadget', '', this.mirrorIcon);
  private readonly engineText = element('span');
  private readonly engineIcon = element('div', 'engine-icon');
  private readonly engine = element('div', 'gadget', '', this.engineText, this.engineIcon);
  private readonly heart = element('div', 'gadget', '', element('div', 'heart-icon'));
  private readonly shadow = element('div', 'shadow');
  private readonly slowness = element('div', 'slowness');
  private readonly healthNumber = element('span');
  private readonly healthFill = element('div', 'fill');
  private readonly enemyPlate = new EnemyPlate();
  private readonly bossBar = new BossBar();
  private readonly scene = new SceneOverlay();
  private readonly frame = createSteampunkFrame();
  private readonly comboMeter = new ComboMeter();
  private readonly weaponPanel = new WeaponPanel();
  private readonly mechPanel = new MechPanel();
  private readonly trialPanel = new TrialPanel();
  private readonly questPanel = new QuestPanel();
  private readonly talkBox = new TalkBox();
  private lastHealthShare = 0;
  private lastKeyColors = '';
  private lastCogs = 0;
  private lastLevel = 1;
  private reloadHint = '';
  private callHint = '';
  private bombsHint = '';
  private useHints: Record<Usable, string> = { shop: '', workbench: '', mechShop: '', portal: '', mech: '', person: '' };

  constructor(parent: HTMLElement) {
    this.root.append(
      this.scope,
      this.shadow,
      this.slowness,
      this.lowHealth,
      this.pain,
      this.healing,
      this.travel,
      this.enemyPlate.root,
      this.bossBar.root,
      this.frame,
      this.lockMark,
      this.crosshair.root,
      element('div', 'captions', '', this.message, this.hint),
      element(
        'div',
        'health',
        '',
        this.keys,
        this.safeLabel,
        this.cogs,
        this.exp,
        element('div', 'health-line', '', element('div', 'health-label', 'Health ', this.healthNumber), this.potions),
        element('div', 'bar', '', this.healthFill),
        element('div', 'gadgets', '', this.dash, this.belt, this.cloak, this.watch, this.mirrors, this.engine, this.heart),
      ),
      this.comboMeter.root,
      element('div', 'weapon', '', this.speed, this.weaponPanel.root),
      this.mechPanel.root,
      this.trialPanel.root,
      this.questPanel.root,
      this.talkBox.root,
      this.scene.root,
    );
    parent.append(this.root);
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.crosshair.applySettings(settings);
    this.root.dataset.border = String(settings.steampunkBorder);
  }

  /** The names of the keys for these actions, or null if there are none. `shop` also opens a workbench. */
  nameKeys({ reload: reloadKey, shop: shopKey, drink: drinkKey, dash: dashKey, cloak: cloakKey, watch: watchKey, jump: jumpKey, ...mechKeys }: Record<HudKey, string | null>): void {
    this.mechPanel.nameKeys({ leave: shopKey, repair: drinkKey, jump: jumpKey, dash: dashKey, ...mechKeys });
    this.scene.nameKey(jumpKey);
    this.talkBox.nameKeys(shopKey, mechKeys.crouch);
    this.potionKey.textContent = drinkKey ?? '';
    this.dashKey.textContent = dashKey ?? '';
    this.cloakKey.textContent = cloakKey ?? '';
    this.watchKey.textContent = watchKey ?? '';
    const noKey = 'Choose a key for the shop in the settings';
    this.useHints = {
      shop: shopKey ? `Press ${shopKey} to open the shop` : noKey,
      workbench: shopKey ? `Press ${shopKey} to use the workbench` : noKey,
      mechShop: shopKey ? `Press ${shopKey} to see the weapons for the Eva` : noKey,
      portal: shopKey ? `Press ${shopKey} to go through the portal` : 'Choose a key for the shop in the settings. It is also for the portal',
      mech: shopKey ? `Press ${shopKey} to climb into the Eva: unit zx` : 'Choose a key for the shop in the settings. It also gets you into the Eva',
      person: shopKey ? `Press ${shopKey} to talk` : 'Choose a key for the shop in the settings. It is also for talking',
    };
    this.bombsHint = mechKeys.secondary ? `All bombs are out: ${mechKeys.secondary} blows them up` : 'All bombs are out';
    this.callHint = mechKeys.secondary ? `No saws left: ${mechKeys.secondary} calls them back` : 'No saws left: they come back by themselves';
    this.reloadHint = reloadKey ? `Empty: press ${reloadKey}` : 'Empty: choose a key for reloading in the settings';
  }

  set visible(visible: boolean) {
    this.root.hidden = !visible;
    // Browsers replay animations of whatever comes back into view, but an old injury must not flash again.
    if (visible) for (const flash of [this.pain, this.healing, this.travel]) flash.classList.remove('active');
  }

  update(status: HudStatus): void {
    this.root.dataset.playing = String(status.playing);
    this.root.dataset.scene = String(status.scene !== null);
    this.root.dataset.mech = String(status.mech !== null);
    this.mechPanel.update(status.mech);
    this.trialPanel.update(status.trial);
    this.questPanel.update(status.scene ? [] : status.quests);
    this.root.dataset.talk = String(status.talk !== null);
    this.talkBox.update(status.talk);
    this.scene.update(status.scene);
    this.enemyPlate.update(status.enemy);
    this.bossBar.update(status.boss);
    this.scope.hidden = !status.scoped;
    this.crosshair.update(status);
    this.showLock(status.lock);
    this.speed.textContent = `${status.metresPerSecond.toFixed(0)} m/s`;
    showSpeed(this.frame, status.metresPerSecond);
    this.healthNumber.textContent = `${Math.ceil(status.health)}`;
    this.healthFill.style.scale = `${status.health / status.maxHealth} 1`;
    this.lowHealth.hidden = status.danger === 0;
    this.lowHealth.style.setProperty('--danger', `${status.danger}`);
    this.safeLabel.hidden = !status.safe;
    this.weaponPanel.update(status.weaponName, status.weapon, status.silhouette);
    this.comboMeter.update(status.combo);
    this.updateHint(status.weapon, status.usable, status.callsMech);
    this.updateKeys(status.keyColors);
    this.updateProgress(status);
    this.updatePotions(status);
    this.updateDash(status.dash);
    this.updateBelt(status.belt);
    this.updateCloak(status.cloak);
    this.updateWatch(status.watch);
    this.updateMirrors(status.mirrors);
    this.updateEngine(status.engine);
    this.updateHeart(status.heart);

    // As a share, because the end of the secret code is not an injury.
    const share = status.health / status.maxHealth;
    if (share < this.lastHealthShare) replay(this.pain);
    this.lastHealthShare = share;
  }

  /** Shows for a moment that an attack did damage. */
  showHit(): void {
    this.crosshair.showHit();
  }

  showShot(): void {
    this.crosshair.showShot();
  }

  /** Shows for a moment that a potion worked. */
  showHealing(): void {
    replay(this.healing);
  }

  /** Covers the picture with light that fades, after you went through a portal. */
  showTravel(): void {
    replay(this.travel);
  }

  /** Shows a text at the bottom of the screen for a few seconds. */
  showMessage(text: string): void {
    this.message.textContent = text;
    replay(this.message);
  }

  private showLock(lock: HudStatus['lock']): void {
    this.lockMark.hidden = !lock;
    if (!lock) return;
    this.lockMark.style.left = `${lock.x * 100}%`;
    this.lockMark.style.top = `${lock.y * 100}%`;
  }

  private updateProgress({ cogs, level, exp, expNeeded }: HudStatus): void {
    this.cogNumber.textContent = `${cogs}`;
    this.levelNumber.textContent = `Level ${level}`;
    this.expNumber.textContent = `${exp} / ${expNeeded} EXP`;
    this.expFill.style.scale = `${exp / expNeeded} 1`;
    if (cogs > this.lastCogs) replay(this.cogs);
    if (level > this.lastLevel) replay(this.exp);
    this.lastCogs = cogs;
    this.lastLevel = level;
  }

  /** A bottle for each potion that you can carry. Those that you drank are empty. */
  private updatePotions({ potions, mostPotions }: HudStatus): void {
    const { bottles } = this;
    this.potions.title = `${potions} of ${mostPotions} healing potions`;
    this.potions.dataset.empty = String(potions === 0);
    while (bottles.childElementCount > mostPotions) bottles.lastElementChild?.remove();
    while (bottles.childElementCount < mostPotions) bottles.append(element('div', 'potion-bottle'));
    [...bottles.children].forEach((bottle, i) => ((bottle as HTMLElement).dataset.full = String(i < potions)));
  }

  /** The icon fills up again after a dash. It stays pale in the air until you land. */
  private updateDash(dash: HudStatus['dash']): void {
    this.dash.hidden = !dash;
    if (!dash) return;
    this.dash.title = dash.ready ? 'The dash is ready' : 'The dash is not ready yet';
    this.dash.dataset.ready = String(dash.ready);
    this.dashIcon.style.setProperty('--charge', `${dash.charge}`);
  }

  private updateBelt(belt: HudStatus['belt']): void {
    this.belt.hidden = !belt;
    if (!belt) return;
    this.belt.title = belt.ready ? 'The shock belt is ready' : 'The shock belt is charging';
    this.belt.dataset.ready = String(belt.ready);
    this.beltIcon.style.setProperty('--charge', `${belt.charge}`);
  }

  /** It gets empty while you are hidden, and then fills up again. */
  private updateCloak(cloak: HudStatus['cloak']): void {
    this.cloak.hidden = !cloak;
    this.root.dataset.hidden = String(cloak?.active ?? false);
    if (!cloak) return;
    this.cloak.title = cloak.active ? 'Nobody sees you' : cloak.ready ? 'The shadow cloak is ready' : 'The shadow cloak is not ready yet';
    this.cloak.dataset.ready = String(cloak.ready || cloak.active);
    this.cloakIcon.style.setProperty('--charge', `${cloak.charge}`);
  }

  /** Like the cloak. */
  private updateWatch(watch: HudStatus['watch']): void {
    this.watch.hidden = !watch;
    this.root.dataset.slow = String(watch?.active ?? false);
    if (!watch) return;
    this.watch.title = watch.active ? 'Your enemies are slow' : watch.ready ? 'The slow watch is ready' : 'The slow watch winds up';
    this.watch.dataset.ready = String(watch.ready || watch.active);
    this.watchIcon.style.setProperty('--charge', `${watch.charge}`);
  }

  private updateMirrors(mirrors: HudStatus['mirrors']): void {
    this.mirrors.hidden = !mirrors;
    if (!mirrors) return;
    this.mirrors.title = mirrors.ready ? 'The mirror plates are ready' : 'The mirror plates are not ready yet';
    this.mirrors.dataset.ready = String(mirrors.ready);
    this.mirrorIcon.style.setProperty('--charge', `${mirrors.charge}`);
  }

  private updateEngine(engine: HudStatus['engine']): void {
    this.engine.hidden = !engine;
    if (!engine) return;
    const percent = `+${Math.round(engine.bonus * 100)}%`;
    this.engine.title = `The pressure engine: ${percent} damage`;
    this.engineText.textContent = percent;
    this.engineIcon.style.setProperty('--charge', `${0.15 + 0.85 * engine.height}`);
  }

  private updateHeart(heart: HudStatus['heart']): void {
    this.heart.hidden = !heart;
    if (!heart) return;
    this.heart.title = heart.ready ? 'The spare heart is ready' : 'The spare heart was used in this level';
    this.heart.dataset.ready = String(heart.ready);
  }

  private updateKeys(colors: readonly string[]): void {
    const joined = colors.join();
    if (joined === this.lastKeyColors) return;
    this.lastKeyColors = joined;
    const icons = colors.map((color) => {
      const icon = element('div', 'key');
      icon.style.background = color;
      return icon;
    });
    this.keys.replaceChildren(...icons);
  }

  private updateHint({ hint, block, special }: WeaponStatus, usable: Usable | null, callsMech: boolean): void {
    const wait = Math.ceil(block?.wait ?? special?.wait ?? 0);
    const texts = {
      none: '',
      reloading: 'Reloading',
      empty: this.reloadHint,
      'cannot-block': `You can block again in ${wait} s`,
      'cannot-shock': `You can shock again in ${wait} s`,
      'cannot-launch': `The rocket is ready again in ${wait} s`,
      'cannot-pull': `You can throw the blade again in ${wait} s`,
      'saws-out': this.callHint,
      'no-coins': 'No coins left: a new one comes every few seconds',
      drained: 'Out of energy: let go for a moment',
      'no-fuel': 'Out of fuel: let go for a moment',
      'cannot-blast': `The steam is ready again in ${wait} s`,
      'bombs-out': this.bombsHint,
      'cannot-build': `You can build again in ${wait} s`,
      'no-space': 'No space for a turret here',
      'cannot-tie': `You can shoot the next wire in ${wait} s`,
      'cannot-rush': `You can rush again in ${wait} s`,
      'cannot-heap': `The magnet is ready again in ${wait} s`,
      'cannot-uppercut': `You can do the next uppercut in ${wait} s`,
      'cannot-play': `You can play the next tune in ${wait} s`,
    };
    this.hint.textContent = callsMech ? CALL_MECH : usable ? this.useHints[usable] : this.root.dataset.mech === 'true' ? '' : texts[hint];
  }
}
