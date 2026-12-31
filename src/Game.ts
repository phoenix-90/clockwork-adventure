import { SLOTS, WEAPON_IDS, type ArsenalTuning, type WeaponId } from './combat/Arsenal';
import type { TargetsTuning } from './combat/Combat';
import { COMBAT_SOUNDS, type CombatSound } from './combat/CombatSounds';
import { loadJson } from './core/assets';
import { confirmLeaving, fillScreen } from './core/browserKeys';
import { GameLoop } from './core/GameLoop';
import { Input } from './core/Input';
import { KeyBinds, type Action, type Bindings } from './core/KeyBinds';
import { SecretCode, type SecretCodeData } from './core/SecretCode';
import { Settings } from './core/Settings';
import { SoundPlayer, type SoundTuning } from './core/SoundPlayer';
import { resolveTargets, type TargetsData } from './enemies/dummies';
import type { EnemiesTuning } from './enemies/Enemies';
import { Level, type DrinkProblem, type LevelTuning } from './level/Level';
import { canLockOn, LevelView, type LevelStage } from './level/LevelView';
import { Hangar } from './mech/Hangar';
import type { Mech } from './mech/Mech';
import type { RepairProblem } from './mech/MechArmor';
import { TrialRecord } from './mech/TrialRecord';
import { MECH_WEAPON_IDS, type MechTuning, type MechWeaponId } from './mech/tuning';
import { createMechWeapon } from './mech/weaponModels';
import { PhysicsWorld } from './physics/PhysicsWorld';
import type { PeopleData } from './people/peopleData';
import { QUEST_COG_MODEL } from './people/PeopleView';
import { PERSON_MODEL } from './people/PersonModel';
import { Quests } from './people/Quests';
import { ARMOR_IDS, ARMOR_SLOTS, type ArmorId } from './player/armor';
import { PLAYER_MODEL } from './player/characterLook';
import type { GrappleTuning } from './player/GrapplingHook';
import type { PlayerIntent, PlayerTuning } from './player/PlayerController';
import { PUZZLE_MODELS } from './puzzles/PuzzlesView';
import type { RewardsTuning } from './rewards/Drops';
import { Inventory } from './rewards/Inventory';
import { Progress } from './rewards/Progress';
import type { ShopTuning } from './rewards/Shops';
import { SHOP_MODEL, WORKBENCH_MODEL } from './rewards/ShopsView';
import { TunedNumbers } from './rewards/TunedNumbers';
import { helpsWith, Upgrades, type UpgradesData } from './rewards/Upgrades';
import { Wardrobe } from './rewards/Wardrobe';
import { Workbench, type ForeverUpgrade, type WorkbenchData } from './rewards/Workbench';
import { ModelLibrary } from './render/ModelLibrary';
import { Screen } from './render/Screen';
import { TitleScene } from './title/TitleScene';
import { ARMOR_ICONS } from './ui/armorIcons';
import { createArmedPreview, createCharacterPreview } from './ui/characterPreview';
import { DeathScreen } from './ui/DeathScreen';
import { Hud } from './ui/Hud';
import { GLOVE_ICON } from './ui/gloveIcon';
import { createInventoryPanel } from './ui/InventoryPanel';
import { keyName } from './ui/keyName';
import { Menu } from './ui/Menu';
import { ShopScreen, type ShopOffer, type ShopTab } from './ui/ShopScreen';
import { drawSilhouette, type Silhouette } from './ui/silhouette';
import { levelIcon } from './ui/levelIcons';
import { TitleScreen } from './ui/TitleScreen';
import { UpgradeChoice } from './ui/UpgradeChoice';
import { WorkbenchScreen, type WorkbenchOffer } from './ui/WorkbenchScreen';
import { MaterialLibrary, type MaterialsData } from './world/MaterialLibrary';
import { Levels, loadLevel } from './world/Levels';
import { completeRoom, joinField, practiseIn, toVector, type DestinationData, type FieldFile, type PracticeFile, type RoomData, type RoomFile } from './world/roomData';
import { fillKeyNames } from './world/signs';

/** The format of assets/data/levels.json. The names are files in assets/rooms. */
interface LevelsData {
  /** One after the other. The door at the end of each leads to the next. */
  levels: string[];
  sandbox: string;
  /** The open field next to the sandbox. */
  field: string;
  /** The last arena, which belongs to the sandbox too but is a room of its own. */
  practice: string;
}

/** What you read if you cannot drink. */
const DRINK_PROBLEMS: Record<Exclude<DrinkProblem, 'drinking'>, string> = {
  empty: 'No potions left. The shop has more',
  healthy: 'Your health is full',
  hooked: 'Let go of the hook to drink',
};

/** What you read if the mech cannot be repaired. While it is destroyed, there is nothing to say. */
const REPAIR_PROBLEMS: Record<Exclude<RepairProblem, 'down'>, string> = {
  whole: 'The armor is whole',
  used: 'No repairs left in this fight',
};

const WON = 'You made it through all levels!';
/** Above the door at the end of the last level. */
const THE_END = 'The End';

interface GameFiles extends Required<LevelTuning> {
  bindings: Bindings;
  secret: SecretCodeData;
  upgradesData: UpgradesData;
  workbenchData: WorkbenchData;
  peopleData: PeopleData;
  levels: Levels;
  /** The names of their files. */
  levelNames: readonly string[];
  sandbox: RoomData;
  /** A portal in the sandbox leads there, and its exit back to the sandbox. */
  practice: RoomData;
  titleRoom: RoomData;
  materials: MaterialLibrary;
  models: ModelLibrary;
  sounds: SoundPlayer<CombatSound>;
}

/** Creates all parts of the game, connects them, and decides which level is played. */
export class Game {
  readonly settings = new Settings(window.localStorage);
  readonly keyBinds: KeyBinds;
  /** What is played now. Null behind the title screen. */
  level: Level | null = null;
  view: LevelView | null = null;

  private readonly loop = new GameLoop(this);
  private readonly secretCode: SecretCode;
  /** The keys that call the mech. */
  private readonly mechCode: SecretCode;
  /** True from the secret code until the round ends. */
  private mighty = false;
  /** True after the last level, during the last visit to the workbench. */
  private won = false;
  /** Cogs and EXP of this round. */
  private readonly progress: Progress;
  private readonly upgrades: Upgrades;
  /** Your weapons. They stay when a round ends. */
  private readonly inventory = new Inventory(window.localStorage);
  private readonly trialRecord = new TrialRecord(window.localStorage);
  /** Your armor. It stays as well. */
  private readonly wardrobe = new Wardrobe(window.localStorage);
  /** The weapons of the mech. They stay too. */
  private readonly hangar = new Hangar(window.localStorage);
  /** The upgrades that stay when a round ends. */
  private readonly workbench: Workbench;
  /** The side quests, and what you got for them. That stays too. */
  private readonly quests: Quests;
  private readonly silhouettes: Record<WeaponId, Silhouette>;
  private readonly mechSilhouettes: Record<MechWeaponId, Silhouette>;
  private readonly potionSilhouette: Silhouette;
  private readonly stage: LevelStage;
  private readonly screen: Screen;
  private readonly input: Input;
  private readonly hud: Hud;
  private readonly upgradeChoice: UpgradeChoice;
  private readonly shopScreen: ShopScreen;
  private readonly workbenchScreen: WorkbenchScreen;
  private shopTab: ShopTab = 'weapons';
  /** While the shop asks for a slot: puts the new thing in it, and returns what to say about that. */
  private putInSlot: ((card: number) => string) | null = null;
  /** True while the cards are places that a portal leads to. */
  private choosesPlace = false;
  private readonly menu: Menu;
  private readonly titleScene: TitleScene;
  private readonly titleScreen: TitleScreen;
  private readonly deathScreen: DeathScreen;

  private constructor(
    private readonly files: GameFiles,
    canvas: HTMLCanvasElement,
    ui: HTMLElement,
  ) {
    const { materials, models, sounds, bindings, arsenalTuning } = files;
    this.keyBinds = new KeyBinds(bindings, window.localStorage);
    this.screen = new Screen(canvas);
    const { playerTuning: player, grappleTuning: grapple, rewardsTuning: rewards } = files;
    const numbers = new TunedNumbers({ player, grapple, weapons: arsenalTuning, rewards });
    this.workbench = new Workbench(files.workbenchData, numbers, window.localStorage);
    this.quests = new Quests(files.peopleData, window.localStorage);
    const changesOf = (ids: string[]) => ids.flatMap((id) => this.quests.questOf(id).keepsake.changes);
    numbers.prepare('assets/data/people.json', changesOf(this.quests.ids));
    this.quests.watch(({ keepsakes }) => {
      numbers.changeByKeepsakes(keepsakes.flatMap(({ changes }) => changes));
      this.level?.applyUpgrade();
    });
    this.progress = new Progress(rewards.levels, () => ({ potions: player.potions.most, cogs: rewards.startingCogs }));
    this.upgrades = new Upgrades(files.upgradesData, numbers, this.progress, (upgrade) => helpsWith(upgrade, this.inventory.equipped, this.wardrobe.pieces));
    this.secretCode = new SecretCode(files.secret.keys);
    this.mechCode = new SecretCode(files.mechTuning.keys);
    this.input = new Input(
      canvas,
      this.keyBinds,
      (captured) => {
        // Esc ends the last visit to the workbench. There is nothing left to go on with.
        if (!captured && this.won) {
          this.showTitle(WON);
          return;
        }
        // After the last level and after dying, a screen comes first, and then the mouse is let go.
        if (captured || !(this.titleScreen.visible || this.deathScreen.visible)) this.setPaused(!captured);
      },
      (key) => {
        if (this.upgradeChoice.visible) this.chooseUpgrade(key);
        else if (this.shopScreen.visible) this.useShop(key);
        else if (this.workbenchScreen.visible) this.useWorkbench(key);
        else this.enterCodes(key);
      },
      () => {
        if (!this.shopScreen.visible) return false;
        this.clickInShop();
        return true;
      },
    );
    confirmLeaving(() => this.input.shortcutHeld);
    this.hud = new Hud(ui);
    this.upgradeChoice = new UpgradeChoice(ui);
    this.shopScreen = new ShopScreen(ui);
    this.workbenchScreen = new WorkbenchScreen(ui);
    this.silhouettes = drawSilhouettes(models, arsenalTuning);
    this.mechSilhouettes = drawMechSilhouettes(models, files.mechTuning.model);
    this.potionSilhouette = drawSilhouette(models.create(player.potions.model), ({ x, y }) => [-x, -y]);
    this.stage = {
      materials,
      models,
      sounds,
      screen: this.screen,
      hud: this.hud,
      silhouettes: this.silhouettes,
    };
    const pages = {
      characterPreview: createCharacterPreview(models, this.settings),
      inventory: createInventoryPanel(this.inventory, this.wardrobe, this.quests, this.keyBinds, {
        arsenal: arsenalTuning,
        armor: player.armor,
        shop: files.shopTuning,
        silhouettes: this.silhouettes,
        character: createArmedPreview(models, this.settings, {
          inventory: this.inventory,
          wardrobe: this.wardrobe,
          arsenal: arsenalTuning,
          armor: player.armor,
        }),
      }),
    };
    this.menu = new Menu(ui, this.settings, this.keyBinds, pages, {
      onPlay: () => void this.captureMouse(),
      onRestart: () => this.restart(),
      onTitle: () => this.showTitle(),
      onBack: () => {
        this.menu.close();
        this.titleScreen.covered = false;
      },
    });
    this.titleScene = new TitleScene(files.titleRoom, materials, models, arsenalTuning, player.armor);
    this.titleScreen = new TitleScreen(ui, document.title, {
      onPlay: () => void this.play(),
      onSandbox: () => void this.play(files.sandbox),
      onSettings: () => {
        this.menu.open('settings');
        this.titleScreen.covered = true;
      },
    });
    this.deathScreen = new DeathScreen(ui, {
      onRetry: () => this.retry(),
      onTitle: () => this.showTitle(),
    });

    this.settings.watch((values) => {
      materials.applySettings(values);
      models.applySettings(values);
      this.titleScene.applySettings(values);
      this.view?.applySettings(values);
      this.screen.applySettings(values);
      this.hud.applySettings(values);
      sounds.setVolume(values.volume);
    });
    this.keyBinds.watch(() => this.nameKeys());
    this.inventory.watch(({ equipped }) => {
      this.titleScene.equip(equipped);
      this.level?.combat.arsenal.carry(equipped);
    });
    this.hangar.watch(({ weapons }) => this.level?.mech?.arms.carry(weapons));
    this.wardrobe.watch(({ worn, pieces }) => {
      this.titleScene.wear(worn);
      if (this.level) this.level.player.armor = pieces;
    });
    this.showTitle();
  }

  static async load(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<Game> {
    const [playerTuning, grappleTuning, arsenalTuning, targetsData, enemiesTuning, rewardsTuning, shopTuning, upgradesData, workbenchData, peopleData, mechTuning, bindings, secret, rooms, titleRoom, materials, sounds] =
      await Promise.all([
        loadJson<PlayerTuning>('data/player.json'),
        loadJson<GrappleTuning>('data/grapple.json'),
        loadJson<ArsenalTuning>('data/weapons.json'),
        loadJson<TargetsData>('data/targets.json'),
        loadJson<EnemiesTuning>('data/enemies.json'),
        loadJson<RewardsTuning>('data/rewards.json'),
        loadJson<ShopTuning>('data/shop.json'),
        loadJson<UpgradesData>('data/upgrades.json'),
        loadJson<WorkbenchData>('data/workbench.json'),
        loadJson<PeopleData>('data/people.json'),
        loadJson<MechTuning>('data/mech.json'),
        loadJson<Bindings>('data/controls.json'),
        loadJson<SecretCodeData>('data/secret-code.json'),
        loadRooms(),
        loadRoom('title'),
        loadJson<MaterialsData>('data/materials.json').then((data) => MaterialLibrary.load(data)),
        loadJson<Record<CombatSound, SoundTuning>>('data/sounds.json').then((data) =>
          SoundPlayer.load(COMBAT_SOUNDS, data),
        ),
        PhysicsWorld.prepare(),
      ]);
    const targetsTuning: TargetsTuning = resolveTargets(targetsData, enemiesTuning, playerTuning.radius * 2);
    const models = await ModelLibrary.load({
      matte: Object.values(targetsTuning).flatMap(({ model }) => model ?? []),
      metal: [
        PLAYER_MODEL,
        PERSON_MODEL,
        QUEST_COG_MODEL,
        playerTuning.potions.model,
        ...WEAPON_IDS.map((id) => arsenalTuning[id].model),
        arsenalTuning.revolver.coin.model,
        arsenalTuning.wrench.turret.model,
        arsenalTuning.revolver.coin.pouch,
        ...ARMOR_IDS.map((id) => playerTuning.armor[id].model),
        enemiesTuning.spider.model,
        enemiesTuning.drone.model,
        enemiesTuning.balloonMine.model,
        enemiesTuning.harpooner.model,
        enemiesTuning.samurai.model,
        enemiesTuning.ninja.model,
        enemiesTuning.diver.model,
        enemiesTuning.gull.model,
        enemiesTuning.tallClock.model,
        enemiesTuning.mouse.model,
        enemiesTuning.inspector.model,
        enemiesTuning.suitcase.model,
        enemiesTuning.colossus.model,
        enemiesTuning.colossus.coalModel,
        enemiesTuning.hourkeeper.model,
        enemiesTuning.crownEngine.model,
        enemiesTuning.crownEngine.pistonModel,
        enemiesTuning.crownEngine.shellModel,
        enemiesTuning.crownEngine.hatModel,
        mechTuning.model,
        mechTuning.missileModel,
        ...PUZZLE_MODELS,
        SHOP_MODEL,
        WORKBENCH_MODEL,
      ],
    });
    return new Game(
      { playerTuning, grappleTuning, arsenalTuning, targetsTuning, enemiesTuning, rewardsTuning, shopTuning, upgradesData, workbenchData, peopleData, mechTuning, bindings, secret, ...rooms, titleRoom, materials, models, sounds },
      canvas,
      ui,
    );
  }

  start(): void {
    this.loop.start();
  }

  setPaused(paused: boolean): void {
    this.loop.paused = paused;
    this.shopScreen.hide();
    this.workbenchScreen.hide();
    if (paused) {
      this.upgradeChoice.hide();
      this.lockInventory();
      this.menu.showUpgrades(this.upgrades.all);
      this.menu.open('pause');
    } else {
      this.menu.close();
    }
    this.titleScreen.visible = false;
    this.deathScreen.visible = false;
    this.hud.visible = !paused;
    // Letting go of the mouse for the menu must not fire a powered-up shot.
    this.level?.combat.arsenal.interrupt();
    this.view?.stopEffects();
    if (!paused) this.offerUpgrade();
  }

  /** In a level you can only change what you carry in a safe zone. On the title screen always. */
  private lockInventory(): void {
    const locked = this.level !== null && !this.level.canChangeWeapons;
    this.inventory.locked = locked;
    this.wardrobe.locked = locked;
  }

  /** Builds a level and puts you at its start. */
  enter(room: RoomData): void {
    const weapon = this.level?.combat.arsenal.currentId;
    this.leaveLevel();
    // In the open field and the practice room you can try out all weapons of the mech.
    if (room.noCogs) this.hangar.lendAll();
    else this.takeBackLoans();
    this.level = new Level(room, this.files, this.progress, this.quests);
    if (this.level.trial) this.level.trial.record = this.trialRecord;
    this.view = new LevelView(this.level, this.stage, this.files, this.exitNameOf(room));
    this.view.applySettings(this.settings.values);
    this.nameKeys();
    this.level.mech?.arms.carry(this.hangar.weapons);
    this.level.player.armor = this.wardrobe.pieces;
    const { arsenal } = this.level.combat;
    const { equipped } = this.inventory;
    arsenal.carried = equipped;
    arsenal.currentId = weapon && equipped.includes(weapon) ? weapon : equipped[0];
    if (this.mighty) this.strengthenPlayer();
    this.hud.showMessage(this.titleOf(room));
  }

  /** Ends the round and starts a new one in the same level. */
  restart(): void {
    this.endRound(this.level?.room);
    this.level?.restart();
    this.lockInventory();
    this.view?.showStart();
  }

  step(dt: number): void {
    const { input, level, view } = this;
    if (!level || !view || view.freeze(dt)) return;
    this.handleSwitches(level, view);
    const watching = level.scene !== null;
    const skips = watching && input.wasPressed('jump');
    if (input.wasPressed('drink') && !watching && !level.people?.talk && !level.mech?.occupied) this.drink(level);
    if (input.wasPressed('drink') && !watching && level.mech?.armor && level.mech.phase === 'piloted') this.repairMech(level);
    if (input.wasPressed('shop') && !watching && level.mech?.phase === 'piloted') this.leaveMech(level, level.mech);
    const { people } = level;
    const talks = people?.talk ?? null;
    const [goesOn, refuses] = [input.wasPressed('shop') || input.wasPressed('jump'), input.wasPressed('crouch')];
    const uses = input.wasPressed('shop') && !watching ? level.usable : null;
    const wasDown = level.mech?.down ?? false;
    level.step(dt, this.readIntent(view), {
      attack: input.isHeld('attack') || input.wasPressed('attack'),
      secondary: input.isHeld('secondary') || input.wasPressed('secondary'),
      reload: input.wasPressed('reload'),
    });
    input.endStep();
    if (level.mech?.down && !wasDown) this.hud.showMessage(`${level.mech.tuning.name} is broken! This part of the fight begins again`);
    // Only now, or the same key would also make you jump.
    if (skips) level.skipScene();
    if (talks && goesOn) people?.goOn();
    else if (talks && refuses) people?.refuse();
    if (level.lost) {
      this.showDeath();
      return;
    }
    if (level.finished) this.goThroughExit(level.room);
    this.offerUpgrade();
    if (!uses || this.upgradeChoice.visible || this.loop.paused) return;
    if (uses === 'shop') this.openShop();
    else if (uses === 'mechShop') this.openShop('mech');
    else if (uses === 'workbench') this.openWorkbench();
    else if (uses === 'person') level.people?.start();
    else if (uses === 'portal') this.usePortal(level);
    else level.board();
  }

  draw(blend: number, frameSeconds: number): void {
    const { titleScene, screen, view } = this;
    // Movements of the mouse on the title must not turn the view later.
    const moved = this.input.takeLook();
    const choosing = [this.upgradeChoice, this.shopScreen, this.workbenchScreen].some(({ visible }) => visible);
    const look = choosing ? { x: 0, y: 0 } : moved;
    this.shopScreen.movePointer(moved.x, moved.y);
    if (view && !this.titleScreen.visible) {
      view.draw({ blend, frameSeconds, paused: this.loop.paused, look, settings: this.settings.values });
      return;
    }
    titleScene.update(frameSeconds, screen.aspect);
    screen.showImpactFrame('none');
    screen.draw(titleScene);
  }

  private drink(level: Level): void {
    const problem = level.drink();
    if (problem && problem !== 'drinking') this.hud.showMessage(DRINK_PROBLEMS[problem]);
  }

  private repairMech(level: Level): void {
    const problem = level.repairMech();
    if (problem === 'down') return;
    this.hud.showMessage(problem ? REPAIR_PROBLEMS[problem] : 'Armor repaired');
  }

  /** Stops the game and shows the upgrades of a level-up, if there is one that was not used yet. */
  private offerUpgrade(): void {
    const { upgrades, upgradeChoice } = this;
    // At the end of the last level there is nothing left to use it for.
    if (!this.level || this.level.scene || this.won || upgrades.offer.length === 0) return;
    this.loop.paused = true;
    this.view?.stopEffects();
    const cards = upgrades.offer.map((upgrade) => ({ upgrade, count: upgrades.countOf(upgrade) }));
    upgradeChoice.show(cards);
  }

  private chooseUpgrade(key: string): void {
    const card = this.upgradeChoice.cardFor(key);
    const upgrade = card === null ? null : this.upgrades.choose(card);
    if (!upgrade) return;
    this.level?.applyUpgrade();
    this.upgradeChoice.hide();
    this.hud.showMessage(upgrade.name);
    // The same keys switch weapons.
    this.input.endStep();
    this.loop.paused = false;
    this.offerUpgrade();
  }

  /** In the sandbox everything is lent for free, because there are no cogs to earn. */
  private get lends(): boolean {
    return this.level?.room.noCogs ?? false;
  }

  private takeBackLoans(): void {
    this.inventory.takeBack();
    this.wardrobe.takeBack();
    this.workbench.takeBack();
    this.hangar.takeBack();
  }

  /** Stops the game and shows what is for sale. */
  private openShop(tab: ShopTab = 'weapons'): void {
    this.stopForChoice();
    this.showOffers(tab);
  }

  private usePortal(level: Level): void {
    const to = level.portals.nearestTo(level.player.position)?.to;
    const place = to && this.destinations.find((each) => each.level === to);
    if (place) {
      this.travel(place);
      return;
    }
    this.stopForChoice();
    this.putInSlot = null;
    this.choosesPlace = true;
    const { rooms } = this.files.levels;
    const places = this.destinations.map((destination) => {
      const [label, name] = this.titleOf(rooms[this.files.levelNames.indexOf(destination.level)]).split(': ');
      return { label, name, text: destination.text, picture: levelIcon(destination.level), here: this.isHere(destination) };
    });
    this.shopScreen.showPlaces(places, this.shopKey);
  }

  private get destinations(): readonly DestinationData[] {
    return this.files.sandbox.destinations;
  }

  /** In the hallway you can always go to a door again. */
  private isHere({ at }: DestinationData): boolean {
    return !at && this.level?.room === this.files.practice;
  }

  /** Takes you to a sample of a level, also from the practice room back to the sandbox. */
  private travel(place: DestinationData): void {
    const { sandbox, practice, sounds } = this.files;
    const room = place.at ? sandbox : practice;
    if (this.level?.room !== room) this.enter(room);
    if (place.at) {
      this.level?.arriveAt(toVector(place.at));
      this.view?.face(((place.facing ?? 0) * Math.PI) / 180);
      this.hud.showMessage(this.titleOf(this.files.levels.rooms[this.files.levelNames.indexOf(place.level)]));
    }
    sounds.play('portal');
    this.hud.showTravel();
  }

  private stopForChoice(): void {
    this.loop.paused = true;
    this.lockInventory();
    this.view?.stopEffects();
    this.level?.combat.arsenal.interrupt();
  }

  private openWorkbench(): void {
    this.stopForChoice();
    const { won, shopKey, progress } = this;
    const rule = this.lends ? 'You only borrow it in the sandbox.' : 'You keep it forever, even after you die.';
    const texts = won
      ? { heading: WON, hint: `Your last chance to use your cogs. Press a number to build something, or ${shopKey} to finish.` }
      : { heading: 'Workbench', hint: `Press a number to build something. ${rule} ${shopKey} goes back.` };
    this.workbenchScreen.show(texts, this.workbenchOffers, progress.cogs);
  }

  private get workbenchOffers(): WorkbenchOffer[] {
    const { workbench, progress } = this;
    return workbench.upgrades.map((upgrade) => {
      const price = workbench.priceOf(upgrade);
      const state = price === null ? 'complete' : this.lends ? 'free' : progress.cogs >= price ? 'buy' : 'poor';
      const footers = { complete: 'Finished', free: 'Free to try', buy: `${price} cogs`, poor: `${price} cogs` };
      const { name, text, prices } = upgrade;
      return { name, for: upgrade.for, text, count: workbench.countOf(upgrade), most: prices.length, state, footer: footers[state] };
    });
  }

  private useWorkbench(key: string): void {
    const { workbenchScreen, workbench } = this;
    if (!workbenchScreen.listens) return;
    if (this.keyBinds.values.shop.includes(key)) {
      this.closeWorkbench();
      return;
    }
    const card = workbenchScreen.cardFor(key);
    if (card !== null) this.build(workbench.upgrades[card]);
  }

  private build(upgrade: ForeverUpgrade): void {
    const { workbench, workbenchScreen, progress, files } = this;
    const price = workbench.priceOf(upgrade) ?? 0;
    const problem = this.lends ? workbench.tryOut(upgrade) : workbench.build(upgrade, progress);
    if (problem) {
      workbenchScreen.showNotice(problem === 'complete' ? `${upgrade.name} is finished.` : this.tooFewCogs(price));
      return;
    }
    files.sounds.play('bought');
    this.level?.applyUpgrade();
    workbenchScreen.update(this.workbenchOffers, progress.cogs);
    workbenchScreen.showNotice(`${upgrade.name}: ${workbench.countOf(upgrade)} of ${upgrade.prices.length} built.`);
  }

  private closeWorkbench(): void {
    if (this.won) {
      this.showTitle(WON);
      document.exitPointerLock();
      return;
    }
    this.workbenchScreen.hide();
    this.goOnPlaying();
  }

  private showOffers(tab: ShopTab): void {
    this.shopTab = tab;
    this.putInSlot = null;
    this.choosesPlace = false;
    const keys = { close: this.shopKey, left: this.keyFor('left') ?? 'Left', right: this.keyFor('right') ?? 'Right' };
    this.shopScreen.showOffers(tab, this.offers, this.progress.cogs, keys);
  }

  private get offers(): ShopOffer[] {
    const offers = { weapons: () => this.weaponOffers, armor: () => this.armorOffers, mech: () => this.mechOffers };
    return offers[this.shopTab]();
  }

  private get mechOffers(): ShopOffer[] {
    const { files, hangar, progress, mechSilhouettes } = this;
    return files.shopTuning.mechWeapons.map(({ weapon, price, text }) => {
      const state = hangar.weapons.has(weapon) ? 'owned' : this.lends ? 'free' : progress.cogs >= price ? 'buy' : 'poor';
      const costs = { owned: 'On the Eva', free: 'Free', buy: `${price} cogs`, poor: `${price} cogs` };
      return { kind: 'Weapon', name: files.mechTuning.weapons[weapon].name, text, picture: mechSilhouettes[weapon], state, cost: costs[state] };
    });
  }

  private get armorOffers(): ShopOffer[] {
    const { files, wardrobe, progress } = this;
    return files.shopTuning.armor.map(({ armor, price, text }) => {
      const worn = wardrobe.pieces.includes(armor);
      const yours = wardrobe.owns(armor) || worn;
      const state = yours ? 'owned' : this.lends ? 'free' : progress.cogs >= price ? 'buy' : 'poor';
      const costs = { owned: worn ? 'You wear it' : 'Yours', free: 'Free', buy: `${price} cogs`, poor: `${price} cogs` };
      const about = fillKeyNames(text, (action) => this.keyFor(action) ?? '(no key)');
      return {
        kind: 'Armor',
        name: files.playerTuning.armor[armor].name,
        text: yours && !worn ? `${about} Choose it to put it on.` : about,
        picture: ARMOR_ICONS[armor],
        state,
        cost: costs[state],
      };
    });
  }

  /** The weapons, and then the potion. */
  private get weaponOffers(): ShopOffer[] {
    const { files, inventory, progress, silhouettes } = this;
    const weapons = files.shopTuning.weapons.map(({ weapon, price, text }): ShopOffer => {
      const state = inventory.owns(weapon) ? 'owned' : this.lends ? 'free' : progress.cogs >= price ? 'buy' : 'poor';
      const costs = { owned: 'Yours', free: 'Free', buy: `${price} cogs`, poor: `${price} cogs` };
      const about = state === 'owned' ? `${text} Choose it to equip it.` : text;
      return { kind: 'Weapon', name: files.arsenalTuning[weapon].name, text: about, picture: silhouettes[weapon], state, cost: costs[state] };
    });
    return this.level ? [...weapons, this.potionOffer(this.level)] : weapons;
  }

  private potionOffer(level: Level): ShopOffer {
    const { price, text } = this.files.shopTuning.potion;
    const { heal, most } = this.files.playerTuning.potions;
    const { potionsLeft, potionProblem } = level;
    const free = potionsLeft === Infinity;
    const about = text.replace('{heal}', `${heal}`).replace('{most}', `${most}`);
    const left = free ? '' : ` You can buy ${potionsLeft} more in this level.`;
    const cost = free ? 'Free' : `${price} cogs`;
    return {
      kind: 'Potion',
      name: 'Healing potion',
      text: `${about} You have ${this.progress.potions}.${left}`,
      picture: this.potionSilhouette,
      state: potionProblem === 'poor' ? 'poor' : potionProblem ? 'soldOut' : free ? 'free' : 'buy',
      cost: potionProblem === 'soldOut' ? 'Sold out' : cost,
    };
  }

  private buyPotion(level: Level): void {
    const { shopScreen, progress, files } = this;
    const problem = level.buyPotion();
    if (problem) {
      const { price, perLevel } = files.shopTuning.potion;
      const notices = {
        full: `You cannot carry more than ${files.playerTuning.potions.most} potions.`,
        soldOut: `You bought ${perLevel} in this level. The next shop has more.`,
        poor: this.tooFewCogs(price),
      };
      shopScreen.showNotice(notices[problem]);
      return;
    }
    files.sounds.play('bought');
    shopScreen.updateOffers(this.offers, progress.cogs);
    shopScreen.showNotice(`You have ${progress.potions} of ${files.playerTuning.potions.most} potions now.`);
  }

  private tooFewCogs(price: number): string {
    const need = `You need ${price - this.progress.cogs} more cogs.`;
    return this.won ? need : `${need} Every enemy drops some.`;
  }

  private useShop(key: string): void {
    if (!this.shopScreen.listens) return;
    if (this.keyBinds.values.shop.includes(key)) {
      this.closeShop();
      return;
    }
    if (!this.choosesPlace) this.openTab(this.tabBehind(key));
  }

  private openTab(tab: ShopTab | null): void {
    if (tab && this.shopTab !== 'mech' && tab !== this.shopTab && !this.putInSlot) this.showOffers(tab);
  }

  /** Chooses what the pointer is on. */
  private clickInShop(): void {
    const { shopScreen, inventory, wardrobe, putInSlot } = this;
    if (!shopScreen.listens) return;
    const card = shopScreen.pointedCard;
    if (card === null) {
      this.openTab(shopScreen.pointedTab);
      return;
    }
    if (this.choosesPlace) {
      const place = this.destinations[card];
      if (this.isHere(place)) {
        shopScreen.showNotice('You are here already.');
        return;
      }
      this.closeShop();
      this.travel(place);
      return;
    }
    if (putInSlot) {
      const message = putInSlot(card);
      this.closeShop();
      this.hud.showMessage(message);
      return;
    }
    if (this.shopTab === 'mech') {
      this.buyForMech(card);
      return;
    }
    if (this.shopTab === 'armor') {
      const { armor, price } = this.files.shopTuning.armor[card];
      if (wardrobe.has(armor) || this.acquire(wardrobe, armor, price)) this.putOn(armor);
      return;
    }
    const { weapons } = this.files.shopTuning;
    if (card >= weapons.length) {
      if (this.level) this.buyPotion(this.level);
      return;
    }
    const { weapon, price } = weapons[card];
    if (!inventory.weapons.includes(weapon) && !this.acquire(inventory, weapon, price)) return;
    if (inventory.equipped.includes(weapon)) shopScreen.showNotice('You already carry it.');
    else this.askForSlot(weapon);
  }

  private buyForMech(card: number): void {
    const { hangar, shopScreen, files } = this;
    const { weapon, price } = files.shopTuning.mechWeapons[card];
    const { name } = files.mechTuning.weapons[weapon];
    if (hangar.weapons.has(weapon)) {
      shopScreen.showNotice(`The Eva already has it: ${name}.`);
      return;
    }
    if (!this.acquire(hangar, weapon, price)) return;
    shopScreen.updateOffers(this.offers, this.progress.cogs);
    shopScreen.showNotice(`${name}: on the Eva now.`);
  }

  /** The movement keys to the left and right change the tab. The arrow keys always do. */
  private tabBehind(key: string): ShopTab | null {
    const { left, right } = this.keyBinds.values;
    if (key === 'ArrowLeft' || left.includes(key)) return 'weapons';
    return key === 'ArrowRight' || right.includes(key) ? 'armor' : null;
  }

  /** Buys or borrows a weapon or armor. Returns false if you cannot pay. */
  private acquire<T>(owner: { add(id: T): void; lend(id: T): void }, id: T, price: number): boolean {
    if (this.lends) {
      owner.lend(id);
    } else if (this.progress.spend(price)) {
      owner.add(id);
    } else {
      this.shopScreen.showNotice(this.tooFewCogs(price));
      return false;
    }
    this.files.sounds.play('bought');
    return true;
  }

  private askForSlot(weapon: WeaponId): void {
    const { inventory, silhouettes, files: { arsenalTuning } } = this;
    const { name } = arsenalTuning[weapon];
    this.putInSlot = (card) => {
      inventory.equip(SLOTS[card], weapon);
      this.level?.combat.arsenal.select(weapon);
      return `${name} equipped`;
    };
    const slots = inventory.equipped.map((id) => ({ name: arsenalTuning[id].name, picture: silhouettes[id] }));
    this.shopScreen.showSlots({ name, hint: `You carry two weapons. Click the one to swap. ${this.shopKey} leaves it in your inventory for now.`, slots });
  }

  /** Armor goes in a free slot. Without one, you choose what it replaces. */
  private putOn(armor: ArmorId): void {
    const { wardrobe, shopScreen, files: { playerTuning } } = this;
    const { name } = playerTuning.armor[armor];
    if (wardrobe.pieces.includes(armor)) {
      shopScreen.showNotice('You already wear it.');
      return;
    }
    const { freeSlot } = wardrobe;
    if (freeSlot !== null) {
      wardrobe.wear(freeSlot, armor);
      shopScreen.updateOffers(this.offers, this.progress.cogs);
      shopScreen.showNotice(`${name}: in armor slot ${freeSlot + 1} now.`);
      return;
    }
    this.putInSlot = (card) => {
      wardrobe.wear(ARMOR_SLOTS[card], armor);
      return `${name} put on`;
    };
    const slots = wardrobe.pieces.map((id) => ({ name: playerTuning.armor[id].name, picture: ARMOR_ICONS[id] }));
    shopScreen.showSlots({ name, hint: `You wear three pieces of armor. Click the one to swap. ${this.shopKey} leaves it in your inventory for now.`, slots });
  }

  private closeShop(): void {
    this.shopScreen.hide();
    this.putInSlot = null;
    this.goOnPlaying();
  }

  private goOnPlaying(): void {
    // The same keys switch weapons and open the shop.
    this.input.endStep();
    this.loop.paused = false;
  }

  private get shopKey(): string {
    return this.keyFor('shop') ?? 'Esc';
  }

  /** The name of the first key for an action, or null if it has none. */
  private keyFor(action: string): string | null {
    const [key] = this.keyBinds.values[action as Action] ?? [];
    return key ? keyName(key) : null;
  }

  /** Takes away everything that lasts for one round. The next one is in `room`. */
  private endRound(room?: RoomData): void {
    this.mighty = false;
    this.upgrades.reset();
    this.progress.reset();
    if (room?.noCogs) this.progress.cogs = 0;
    this.upgradeChoice.hide();
  }

  private showTitle(notice = ''): void {
    this.loop.paused = true;
    this.mighty = false;
    this.won = false;
    this.leaveLevel();
    this.lockInventory();
    this.takeBackLoans();
    this.shopScreen.hide();
    this.workbenchScreen.hide();
    this.menu.close();
    this.deathScreen.visible = false;
    this.hud.visible = false;
    this.titleScreen.visible = true;
    this.titleScreen.showNotice(notice);
  }

  /** Stops the level where you died. It stays in view behind the death screen. */
  private showDeath(): void {
    this.loop.paused = true;
    this.hud.visible = false;
    this.deathScreen.visible = true;
    document.exitPointerLock();
  }

  private leaveLevel(): void {
    this.view?.dispose();
    this.level?.dispose();
    this.view = null;
    this.level = null;
  }

  private goThroughExit(from: RoomData): void {
    const { sounds } = this.files;
    const next = this.levelAfter(from);
    sounds.play('levelDone');
    if (next) {
      this.enter(next);
      return;
    }
    if (!this.workbench.complete) {
      // The cogs of the last level could not be spent anywhere else.
      this.won = true;
      this.hud.visible = false;
      this.openWorkbench();
      return;
    }
    this.showTitle(WON);
    document.exitPointerLock();
  }

  /** Texts in the game name the keys that the player chose, the first one of each action. */
  private nameKeys(): void {
    this.hud.nameKeys({
      reload: this.keyFor('reload'),
      shop: this.keyFor('shop'),
      drink: this.keyFor('drink'),
      dash: this.keyFor('dash'),
      cloak: this.keyFor('cloak'),
      watch: this.keyFor('watch'),
      jump: this.keyFor('jump'),
      crouch: this.keyFor('crouch'),
      sprint: this.keyFor('sprint'),
      attack: this.keyFor('attack'),
      secondary: this.keyFor('secondary'),
      weapon1: this.keyFor('weapon1'),
      weapon2: this.keyFor('weapon2'),
      weapon3: this.keyFor('weapon3'),
      toggleView: this.keyFor('toggleView'),
    });
    this.view?.nameKeys((action) => this.keyFor(action) ?? '(no key)');
  }

  private titleOf(room: RoomData): string {
    const index = this.files.levels.rooms.indexOf(room);
    return index < 0 ? room.name : `Level ${index + 1}: ${room.name}`;
  }

  private levelAfter(room: RoomData): RoomData | undefined {
    if (room === this.files.practice) return this.files.sandbox;
    const { rooms } = this.files.levels;
    return rooms[rooms.indexOf(room) + 1];
  }

  /** The level that the door at the end of a room leads to. */
  private exitNameOf(room: RoomData): string {
    const next = this.levelAfter(room);
    return next ? this.titleOf(next) : THE_END;
  }

  /** After dying: the sandbox and its practice room start again as the sandbox, and a run through the levels at the first one. */
  private retry(): void {
    void this.play(this.lends ? this.files.sandbox : undefined);
  }

  /** Starts a new round, in the sandbox or in the first level. The levels get other rooms. */
  private async play(sandbox?: RoomData): Promise<void> {
    // Browsers only hand over the mouse right after a click, so ask before building the level.
    const captured = this.captureMouse();
    this.takeBackLoans();
    const { levels } = this.files;
    if (!sandbox) levels.shuffle();
    const room = sandbox ?? levels.rooms[0];
    this.endRound(room);
    this.enter(room);
    // Behind the death screen the level stays, because there is no other picture for it.
    if (!(await captured) && this.titleScreen.visible) this.leaveLevel();
  }

  /** Goes on playing as soon as the browser hands over the mouse. Returns false if it does not. */
  private async captureMouse(): Promise<boolean> {
    this.files.sounds.wake();
    // Browsers only allow these right after a click, and full screen uses the click up.
    const captured = this.input.capture();
    if (this.settings.values.fullScreen) void fillScreen(this.input.keyboardKeys);
    if (await captured) return true;
    const place = [this.titleScreen, this.deathScreen].find(({ visible }) => visible) ?? this.menu;
    place.showNotice(
      'The browser did not hand over the mouse. Wait a second and click again. ' +
        'If that does not help, open the game in Chrome, Edge or Firefox.',
    );
    return false;
  }

  private handleSwitches({ combat, drinking, mech }: Level, view: LevelView): void {
    const { input, settings } = this;
    const { arsenal } = combat;
    // Your hands are busy with a potion.
    const canSwitch = !drinking.active;
    if (input.wasPressed('toggleView')) {
      settings.set('view', settings.values.view === 'first' ? 'third' : 'first');
    }
    if (mech?.occupied) {
      if (input.wasPressed('weapon1')) mech.switchWeapon('left');
      if (input.wasPressed('weapon2')) mech.switchWeapon('right');
      if (input.wasPressed('weapon3')) mech.toggleDagger();
      return;
    }
    if (input.wasPressed('lockOn')) this.lockOn(view);
    if (canSwitch && input.wasPressed('weapon1')) arsenal.select(arsenal.carried[0]);
    if (canSwitch && input.wasPressed('weapon2')) arsenal.select(arsenal.carried[1]);
    if (canSwitch && input.wasPressed('switchWeapon')) arsenal.selectNext();
  }

  private lockOn(view: LevelView): void {
    if (!canLockOn(this.settings.values)) {
      this.hud.showMessage('Locking on needs third person with the lock-on camera (see the settings)');
    } else if (!view.toggleLockOn()) {
      this.hud.showMessage('Nobody in view to lock on to');
    }
  }

  /** Both codes hear every key. */
  private enterCodes(key: string): void {
    const mighty = this.secretCode.enter(key);
    const called = this.mechCode.enter(key);
    if (mighty) this.becomeMighty();
    if (called) this.callMech();
  }

  /** Only the sandbox and the last arena have a place where the mech can land. */
  private callMech(): void {
    const { level, view } = this;
    if (!level?.mech || !view || this.loop.paused) return;
    const { name } = level.mech.tuning;
    const answer = level.mech.call(level.player.position, view.cameraRig.yaw);
    if (answer === 'near') this.hud.showMessage(`${name} is coming. Look up!`);
    if (answer === 'field' && level.room.arena) this.hud.showMessage(`${name} needs more space. Go out on the sand first`);
    else if (answer === 'field') this.hud.showMessage(`${name} lands in the open field. The big doorway at the start leads there`);
  }

  private leaveMech(level: Level, mech: Mech): void {
    if (level.mechIsLocked) this.hud.showMessage('You cannot get out in the middle of the fight');
    else if (!mech.leave()) this.hud.showMessage('You can only get out on dry ground');
  }

  /** The reward for the secret code. It lasts until the round ends. */
  private becomeMighty(): void {
    const { health, damage, attackSpeed, mechDamage } = this.files.secret;
    this.mighty = true;
    this.strengthenPlayer();
    this.hud.showMessage(`Secret code! ${health} health, ${damage} damage and ${Math.round((attackSpeed - 1) * 100)}% more attack speed, and ${mechDamage} damage with the mech`);
  }

  private strengthenPlayer(): void {
    this.level?.strengthen(this.files.secret);
  }

  private readIntent({ cameraRig }: LevelView): PlayerIntent {
    const { input } = this;
    const blocking = this.level?.combat.arsenal.guarding ?? false;
    const axis = (positive: boolean, negative: boolean) => Number(positive) - Number(negative);
    return {
      forward: axis(input.isHeld('forward'), input.isHeld('back')),
      right: axis(input.isHeld('right'), input.isHeld('left')),
      yaw: cameraRig.yaw,
      sprint: input.isHeld('sprint'),
      slowdown: blocking ? this.settings.values.blockSlowdown / 100 : 0,
      crouch: input.isHeld('crouch'),
      jump: input.wasPressed('jump'),
      rise: input.isHeld('jump'),
      dash: input.wasPressed('dash'),
      cloak: input.wasPressed('cloak'),
      watch: input.wasPressed('watch'),
      hookFire: input.isHeld('hookFire'),
      hookReel: input.isHeld('hookReel'),
      aim: cameraRig.aimRay(),
    };
  }
}

/** They hang down like the arms. In the pictures they point to the left. */
function drawMechSilhouettes(models: ModelLibrary, mech: string): Record<MechWeaponId, Silhouette> {
  const draw = (id: MechWeaponId) => [id, drawSilhouette(createMechWeapon(models, mech, id), ({ y, z }) => [y, -z])] as const;
  return Object.fromEntries(MECH_WEAPON_IDS.map(draw)) as Record<MechWeaponId, Silhouette>;
}

async function loadRoom(name: string): Promise<RoomData> {
  return completeRoom(await loadJson<RoomFile>(`rooms/${name}.json`));
}

async function loadRooms(): Promise<Pick<GameFiles, 'levels' | 'levelNames' | 'sandbox' | 'practice'>> {
  const names = await loadJson<LevelsData>('data/levels.json');
  const [field, practice, sandbox, ...levels] = await Promise.all([
    loadJson<FieldFile>(`rooms/${names.field}.json`),
    loadJson<PracticeFile>(`rooms/${names.practice}.json`),
    loadRoom(names.sandbox),
    ...names.levels.map((name) => loadLevel(name, (path) => loadJson(`rooms/${path}.json`))),
  ]);
  const arena = completeRoom(levels[names.levels.indexOf(practice.of)].room);
  return { levels: new Levels(levels), levelNames: names.levels, sandbox: joinField(sandbox, field), practice: practiseIn(arena, practice) };
}

/** Seen from above: the sword and the chain show their flat side, and the saw launcher its round saw. */
const FLAT: readonly WeaponId[] = ['sword', 'saws', 'chain'];

/** All point to the left. */
function drawSilhouettes(models: ModelLibrary, arsenal: ArsenalTuning): Record<WeaponId, Silhouette> {
  const draw = (id: WeaponId): Silhouette => {
    if (id === 'gauntlet') return GLOVE_ICON;
    const flat = FLAT.includes(id);
    return drawSilhouette(models.create(arsenal[id].model), ({ x, y, z }) => [z, flat ? x : -y]);
  };
  return Object.fromEntries(WEAPON_IDS.map((id) => [id, draw(id)])) as Record<WeaponId, Silhouette>;
}
