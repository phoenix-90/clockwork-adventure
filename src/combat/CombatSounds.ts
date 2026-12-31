import type { Vector3 } from 'three';
import type { SoundPlayer } from '../core/SoundPlayer';
import type { DrillLance } from './DrillLance';
import type { MagnetCannon } from './MagnetCannon';
import type { CombatEvent, ImpactEvent } from './events';
import type { FurnaceThrower } from './FurnaceThrower';
import type { LaserSword } from './LaserSword';
import type { SteamHammer } from './SteamHammer';
import { POWER_SHOT_STRENGTH, type SteamRifle } from './SteamRifle';

/** Every sound needs an entry in assets/data/sounds.json. */
export const COMBAT_SOUNDS = [
  'swing',
  'blocking',
  'blocked',
  'swordHit',
  'shot',
  'powerShot',
  'rifleHit',
  'laserOnWall',
  'broken',
  'empty',
  'reloading',
  'reloaded',
  'powerUp',
  'weaponDrawn',
  'zap',
  'shock',
  'hammerSwings',
  'hammerHits',
  'steamBuilds',
  'rocketStarts',
  'rocketLands',
  'cannonShot',
  'cannonBoth',
  'cannonOpens',
  'cannonCloses',
  'pelletHits',
  'sawFlies',
  'sawHits',
  'sawBounces',
  'sawsCalled',
  'sawCaught',
  'chainSwings',
  'chainThrown',
  'chainPulls',
  'chainHits',
  'revolverShot',
  'revolverOpens',
  'revolverCloses',
  'bulletHits',
  'flames',
  'steamBlasts',
  'bombFlies',
  'bombSticks',
  'bombsLit',
  'bombExplodes',
  'wrenchSwings',
  'wrenchHits',
  'turretBuilt',
  'turretWound',
  'turretStops',
  'turretShoots',
  'bowDraws',
  'arrowFlies',
  'arrowHits',
  'wireTies',
  'wireBreaks',
  'umbrellaStabs',
  'umbrellaOpens',
  'umbrellaCloses',
  'umbrellaBlasts',
  'drillStarts',
  'drilling',
  'lanceRushes',
  'lanceSlams',
  'magnetGrabs',
  'magnetThrows',
  'magnetCrashes',
  'magnetHeaps',
  'magnetHums',
  'scrapFlies',
  'scrapHits',
  'punches',
  'punchHits',
  'heavyPunchHits',
  'uppercut',
  'uppercutLands',
  'waveFlies',
  'waveHits',
  'tunePlays',
  'coinThrown',
  'coinHit',
  'coinLands',
  'bought',
  'playerHurt',
  'groundSlam',
  'doubleJumps',
  'dashes',
  'wingsOpen',
  'gliding',
  'beltZaps',
  'beltReady',
  'ramHits',
  'heartBeats',
  'cloakCloses',
  'cloakOpens',
  'cloakReady',
  'watchStarts',
  'watchTicks',
  'watchEnds',
  'watchReady',
  'mirrorsFlash',
  'mirrorsReady',
  'pressureRises',
  'owlFlies',
  'owlPecks',
  'owlLands',
  'skating',
  'anvilLands',
  'spiderSteps',
  'spiderRears',
  'spiderBites',
  'spiderLeaps',
  'spiderLands',
  'spiderVents',
  'droneHum',
  'droneAims',
  'droneShoots',
  'mineTicks',
  'mineExplodes',
  'harpoonerAims',
  'harpoonerThrows',
  'harpoonCatches',
  'harpoonerStrikes',
  'samuraiRaises',
  'samuraiSlashes',
  'samuraiBlocks',
  'samuraiStunned',
  'ninjaDraws',
  'ninjaThrows',
  'ninjaLeaps',
  'ninjaVanishes',
  'diverBubbles',
  'diverClimbs',
  'diverHisses',
  'diverBlasts',
  'diverStrikes',
  'gullScreeches',
  'gullDives',
  'gullSticks',
  'tallClockWakes',
  'tallClockSwings',
  'tallClockChimes',
  'tallClockTolls',
  'tallClockHeart',
  'mouseSqueaks',
  'mouseBites',
  'mouseRunsDown',
  'inspectorSnaps',
  'inspectorPulls',
  'inspectorWhistles',
  'inspectorStunned',
  'suitcaseWakes',
  'suitcaseCreaks',
  'suitcaseBites',
  'suitcaseOpens',
  'suitcaseHurts',
  'trainRolls',
  'trainDeparts',
  'trainBrakes',
  'signalRings',
  'colossusSteps',
  'colossusRaises',
  'colossusRoars',
  'colossusSmashes',
  'colossusPounds',
  'colossusBreathes',
  'colossusCrashes',
  'colossusThrows',
  'colossusFalls',
  'colossusLights',
  'colossusCracks',
  'colossusLeaps',
  'colossusLands',
  'colossusExplodes',
  'hourkeeperSteps',
  'hourkeeperDraws',
  'hourkeeperCuts',
  'hourkeeperThrusts',
  'hourkeeperSticks',
  'hourkeeperSweeps',
  'hourkeeperWinds',
  'hourkeeperChimes',
  'hourkeeperOpens',
  'hourkeeperCalls',
  'hourStrikes',
  'hourkeeperVanishes',
  'hourkeeperAppears',
  'hourkeeperThrows',
  'hourkeeperCatches',
  'hourkeeperTurnsHands',
  'hourkeeperLights',
  'hourkeeperShouts',
  'hourkeeperStaggers',
  'hourkeeperStops',
  'hourkeeperFalls',
  'midnightTolls',
  'dialBreaks',
  'hourkeeperTicks',
  'lavaBursts',
  'geyserBlows',
  'coalLands',
  'blobJumps',
  'blobLands',
  'blobBursts',
  'mechFalls',
  'mechLands',
  'mechSteps',
  'mechWakes',
  'mechOpens',
  'mechJumps',
  'mechIgnites',
  'mechDashes',
  'mechBounces',
  'mechSplashes',
  'mechJets',
  'trialStarts',
  'trialWave',
  'trialWon',
  'trialEnds',
  'rain',
  'sandWind',
  'pilotClanks',
  'mechSwitches',
  'missileFlies',
  'missileExplodes',
  'mechSwings',
  'mechCuts',
  'mechSlices',
  'realityHushes',
  'realityCuts',
  'realitySnaps',
  'railCharges',
  'railFires',
  'mechLaser',
  'mechHurt',
  'mechBreaks',
  'mechRepairs',
  'crownSteps',
  'crownWinds',
  'crownCharges',
  'crownCrashes',
  'crownSmashes',
  'crownSwings',
  'crownFires',
  'crownShellLands',
  'crownThrows',
  'crownClangs',
  'crownLeaps',
  'crownLands',
  'crownSlashes',
  'crownBeams',
  'crownOpens',
  'crownRises',
  'crownLights',
  'crownRoars',
  'crownSteams',
  'crownBursts',
  'crownIgnites',
  'crownPierced',
  'crownChokes',
  'crownExplodes',
  'pistonsRise',
  'crowdCheers',
  'switchOn',
  'switchOff',
  'keyTaken',
  'doorOpens',
  'doorCloses',
  'hammerSlams',
  'pendulumPasses',
  'clockTicks',
  'splashes',
  'steamBlows',
  'laserFires',
  'floorCracks',
  'floorBreaks',
  'levelDone',
  'portal',
  'cogTaken',
  'expTaken',
  'levelUp',
  'drinks',
  'healed',
  'personTalks',
  'questStarts',
  'questStep',
  'questDone',
] as const;
export type CombatSound = (typeof COMBAT_SOUNDS)[number];

/** At this distance in metres, a sound is half as loud. */
const HALF_VOLUME_DISTANCE = 18;
/** The mech is much louder. You also hear it from far behind, where its camera is. */
const MECH_HALF_VOLUME_DISTANCE = 75;
const isFromMech = (type: CombatEvent['type']) => /^(mech|missile|rail|reality|trial|crown|pistons|crowd)/.test(type);
const HUM_RANGE = 26;
/** A shot through a crowd makes many sounds at nearly the same time, which would be too loud. */
const FOLLOW_UP_VOLUME = 0.5;
/** The last roar of the boss breaks off, between `roars` and `chokes` in `colossusScenes.ts`. */
const LAST_ROAR_SECONDS = 1;

interface PlacedEvent {
  point: Vector3;
  followUp?: boolean;
}

/** While reality is about to be cut, everything else is this much quieter. */
const HUSH = 0.92;

/** Lets you hear the fight. */
export class CombatSounds {
  constructor(
    private readonly player: SoundPlayer<CombatSound>,
    private readonly rifle: SteamRifle,
    private readonly sword: LaserSword,
    private readonly hammer: SteamHammer,
    private readonly thrower: FurnaceThrower,
    private readonly lance: DrillLance,
    private readonly magnet: MagnetCannon,
  ) {}

  /**
   * `active` is false while the game is paused. `humming` is where drones are flying, and `laser` where the mech
   * burns something.
   */
  update(
    events: readonly CombatEvent[],
    listener: Vector3,
    humming: readonly Vector3[],
    active: boolean,
    laser: Vector3 | null = null,
    jets: { point: Vector3; thrust: number } | null = null,
    /** From 0 to 1: how quiet everything is. */
    hush = 0,
  ): void {
    this.player.quieten(active ? HUSH * hush : 0);
    for (const event of events) this.playEvent(event, listener);

    const { rifle, sword, hammer, player } = this;
    player.loop('blocking', active && sword.blocking ? {} : null);
    const powering = active && rifle.poweringUp;
    player.loop('powerUp', powering ? { volume: 0.4 + 0.6 * rifle.strength, pitch: 0.8 + 2 * rifle.strength } : null);
    const reloading = active && rifle.reloading;
    player.loop('reloading', reloading ? { pitch: 0.8 + 0.6 * rifle.charge } : null);
    const steam = active ? hammer.steam : null;
    player.loop('steamBuilds', steam === null ? null : { volume: 0.3 + 0.7 * steam, pitch: 0.7 + 0.9 * steam });
    player.loop('flames', active && this.thrower.flaming ? { pitch: 0.85 + 0.25 * this.thrower.fuel } : null);
    const { drilling, biting, climbed } = this.lance;
    // It growls while it bites, and gets higher the longer it does.
    player.loop('drilling', active && drilling ? { volume: biting ? 1 : 0.55, pitch: (biting ? 0.8 : 1.15) + 0.6 * climbed } : null);
    player.loop('magnetHums', active && this.magnet.held ? {} : null);
    player.loop('mechLaser', active && laser ? { volume: loudness({ point: laser }, listener, MECH_HALF_VOLUME_DISTANCE) } : null);
    const roar = jets && { volume: jets.thrust * loudness(jets, listener, MECH_HALF_VOLUME_DISTANCE), pitch: 0.75 + 0.45 * jets.thrust };
    player.loop('mechJets', active ? roar : null);
    // Only the nearest drone is heard, and only when it is near.
    const nearest = Math.min(...humming.map((point) => point.distanceTo(listener)));
    const audible = active && nearest < HUM_RANGE;
    player.loop('droneHum', audible ? { volume: (1 - nearest / HUM_RANGE) ** 2 } : null);
  }

  /** The storm in the harbor, and the wind over the sand. From 0 to 1. */
  weather(rain: number, sand: number): void {
    this.player.loop('rain', rain > 0.02 ? { volume: rain } : null);
    this.player.loop('sandWind', sand > 0.02 ? { volume: sand } : null);
  }

  /** The wind in the glider wings, at your speed in m/s. Null while they are folded. */
  glide(speed: number | null): void {
    this.player.loop('gliding', speed === null ? null : { volume: Math.min(1, 0.45 + speed / 30), pitch: 0.85 + speed / 60 });
  }

  /** The steam skates roll at this speed, or not at all. */
  skate(speed: number | null): void {
    this.player.loop('skating', speed === null ? null : { volume: Math.min(1, 0.35 + speed / 28), pitch: 0.75 + speed / 45 });
  }

  /** The slow watch ticks while it runs. */
  slowTime(runs: boolean): void {
    this.player.loop('watchTicks', runs ? {} : null);
  }

  /** The wheels of a train, from 0 (it stands still) to 1 (as fast as it gets). */
  rolls(pace: number): void {
    this.player.loop('trainRolls', pace > 0.01 ? { volume: Math.min(1, 0.25 + 0.75 * pace), pitch: 0.45 + 0.55 * pace } : null);
  }

  /** Stops everything that goes on until it is told to stop. */
  silence(): void {
    for (const id of ['blocking', 'powerUp', 'reloading', 'steamBuilds', 'flames', 'gliding', 'watchTicks', 'skating', 'drilling', 'magnetHums', 'droneHum', 'mechLaser', 'mechJets', 'rain', 'sandWind', 'trainRolls'] as const) this.player.loop(id, null);
  }

  private playEvent(event: CombatEvent, listener: Vector3): void {
    switch (event.type) {
      case 'impact':
        this.playImpact(event, listener);
        break;
      case 'shot': {
        const strong = event.strength > POWER_SHOT_STRENGTH;
        this.player.play(strong ? 'powerShot' : 'shot', { pitch: 1.1 - 0.2 * event.strength });
        break;
      }
      case 'lightning':
        this.player.play(event.shock ? 'shock' : 'zap');
        break;
      case 'arrowFlies':
        this.player.play('arrowFlies', { volume: 0.55 + 0.45 * event.strength, pitch: event.wire ? 1.3 : 0.9 + 0.2 * event.strength });
        break;
      case 'umbrellaBlasts':
        this.player.play('umbrellaBlasts', { volume: 0.6 + 0.4 * event.strength, pitch: 1.2 - 0.25 * event.strength });
        break;
      case 'punches':
        this.player.play('punches', event.strong ? { volume: 1, pitch: 0.78 } : { volume: 0.7 });
        break;
      case 'tunePlays':
        // If nobody listens, it stops early.
        this.player.play('tunePlays', event.listener ? {} : { volume: 0.7, seconds: 0.5 });
        break;
      case 'anvilLands':
        this.player.play('anvilLands', { volume: 0.35 + 0.65 * event.strength, pitch: 1.2 - 0.4 * event.strength });
        break;
      case 'pressureRises':
        this.player.play('pressureRises', { volume: 0.6 + 0.4 * event.height, pitch: 0.85 + 0.35 * event.height });
        break;
      case 'bulletFlies':
        this.player.play('revolverShot');
        break;
      case 'coinHit':
        // Each coin of the same bullet rings higher.
        this.player.play('coinHit', { volume: Math.max(0.6, loudness(event, listener)), pitch: 1 + 0.16 * (event.count - 1) });
        break;
      case 'blast':
        this.player.play(event.barrels > 1 ? 'cannonBoth' : 'cannonShot');
        break;
      case 'hammerSlams':
      case 'pendulumPasses':
      case 'clockTicks':
      case 'steamBlows':
      case 'laserFires':
        // They never stop either.
        this.player.play(event.type, { volume: loudness(event, listener) ** 3 });
        break;
      case 'mechSplashes':
        this.player.play('mechSplashes', { volume: Math.min(1, 0.4 + 0.24 * event.size) * loudness(event, listener, MECH_HALF_VOLUME_DISTANCE), pitch: 1.15 - 0.14 * event.size });
        break;
      case 'personTalks':
        this.player.play('personTalks', { volume: loudness(event, listener), pitch: event.pitch });
        break;
      case 'colossusLastRoar':
        this.player.play('colossusRoars', { volume: loudness(event, listener), seconds: LAST_ROAR_SECONDS });
        break;
      case 'spiderSteps':
        this.player.play('spiderSteps', { volume: loudness(event, listener) ** 2 });
        break;
      case 'blobJumps':
      case 'blobLands':
      case 'blobBursts': {
        // They never stop jumping, so you only hear the ones nearby. Small ones sound higher.
        const pitch = 1.35 - 0.6 * event.radius;
        this.player.play(event.type, { volume: loudness(event, listener) ** 3, pitch });
        break;
      }
      default: {
        const distance = isFromMech(event.type) ? MECH_HALF_VOLUME_DISTANCE : HALF_VOLUME_DISTANCE;
        const volume = 'point' in event ? loudness(event, listener, distance) : 1;
        this.player.play(event.type, { volume, aloud: event.type.startsWith('reality') });
      }
    }
  }

  private playImpact(event: ImpactEvent, listener: Vector3): void {
    const { hurt, shotStrength, kind } = event;
    const volume = loudness(event, listener);
    // The weapons of the mech have their own sounds, however many they hit.
    if (kind === 'mech') return;
    // Fire, bombs and ramming have a sound of their own, too.
    if (kind === 'fire' || kind === 'steam' || kind === 'bomb' || kind === 'ram' || kind === 'wire' || kind === 'drill') return;
    // Pellets sound the same everywhere, but duller on a wall.
    if (kind === 'pellet') this.player.play('pelletHits', { volume: hurt ? volume : volume * 0.35, pitch: hurt ? 1 : 0.8 });
    else if (kind === 'bullet') this.player.play(hurt ? 'bulletHits' : 'pelletHits', { volume: hurt ? volume : volume * 0.5 });
    else if (kind === 'hammer') this.player.play('hammerHits', { volume });
    else if (kind === 'wrench') this.player.play('wrenchHits', { volume });
    else if (kind === 'scrap') this.player.play('scrapHits', { volume: hurt ? volume : volume * 0.5 });
    else if (kind === 'punch') this.player.play('punchHits', { volume });
    else if (kind === 'heavyPunch') this.player.play('heavyPunchHits', { volume });
    else if (kind === 'wave') this.player.play('waveHits', { volume: hurt ? volume : volume * 0.3 });
    else if (kind === 'arrow') this.player.play('arrowHits', { volume: hurt ? volume : volume * 0.6, pitch: hurt ? 1 : 1.25 });
    else if (kind === 'saw') this.player.play(hurt ? 'sawHits' : 'sawBounces', { volume });
    else if (kind === 'chain' && hurt) this.player.play('chainHits', { volume });
    else if (!hurt) this.player.play('laserOnWall', { volume });
    else if (shotStrength === undefined) this.player.play('swordHit', { volume });
    else this.player.play('rifleHit', { volume, pitch: 1.25 - 0.45 * shotStrength });
  }
}

function loudness({ point, followUp }: PlacedEvent, listener: Vector3, halfVolumeDistance = HALF_VOLUME_DISTANCE): number {
  const share = followUp ? FOLLOW_UP_VOLUME : 1;
  return share / (1 + point.distanceTo(listener) / halfVolumeDistance);
}
