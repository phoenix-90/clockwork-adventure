import type { Vector3 } from 'three';
import type { SoundPlayer } from '../core/SoundPlayer';
import type { CombatEvent, ImpactEvent } from './events';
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
  'bought',
  'playerHurt',
  'groundSlam',
  'doubleJumps',
  'dashes',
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
  'blobJumps',
  'blobLands',
  'blobBursts',
  'switchOn',
  'switchOff',
  'keyTaken',
  'doorOpens',
  'doorCloses',
  'hammerSlams',
  'steamBlows',
  'laserFires',
  'floorCracks',
  'floorBreaks',
  'levelDone',
  'cogTaken',
  'expTaken',
  'levelUp',
  'drinks',
  'healed',
] as const;
export type CombatSound = (typeof COMBAT_SOUNDS)[number];

/** At this distance in metres, a sound is half as loud. */
const HALF_VOLUME_DISTANCE = 18;
const HUM_RANGE = 26;
/** A shot through a crowd makes many sounds at nearly the same time, which would be too loud. */
const FOLLOW_UP_VOLUME = 0.5;

interface PlacedEvent {
  point: Vector3;
  followUp?: boolean;
}

/** Lets you hear the fight. */
export class CombatSounds {
  constructor(
    private readonly player: SoundPlayer<CombatSound>,
    private readonly rifle: SteamRifle,
    private readonly sword: LaserSword,
    private readonly hammer: SteamHammer,
  ) {}

  /**
   * `active` is false while the game is paused. `humming` is where drones are flying.
   */
  update(
    events: readonly CombatEvent[],
    listener: Vector3,
    humming: readonly Vector3[],
    active: boolean,
  ): void {
    for (const event of events) this.playEvent(event, listener);

    const { rifle, sword, hammer, player } = this;
    player.loop('blocking', active && sword.blocking ? {} : null);
    const powering = active && rifle.poweringUp;
    player.loop('powerUp', powering ? { volume: 0.4 + 0.6 * rifle.strength, pitch: 0.8 + 2 * rifle.strength } : null);
    const reloading = active && rifle.reloading;
    player.loop('reloading', reloading ? { pitch: 0.8 + 0.6 * rifle.charge } : null);
    const steam = active ? hammer.steam : null;
    player.loop('steamBuilds', steam === null ? null : { volume: 0.3 + 0.7 * steam, pitch: 0.7 + 0.9 * steam });
    // Only the nearest drone is heard, and only when it is near.
    const nearest = Math.min(...humming.map((point) => point.distanceTo(listener)));
    const audible = active && nearest < HUM_RANGE;
    player.loop('droneHum', audible ? { volume: (1 - nearest / HUM_RANGE) ** 2 } : null);
  }

  /** Stops everything that goes on until it is told to stop. */
  silence(): void {
    for (const id of ['blocking', 'powerUp', 'reloading', 'steamBuilds', 'droneHum'] as const) this.player.loop(id, null);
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
      case 'blast':
        this.player.play(event.barrels > 1 ? 'cannonBoth' : 'cannonShot');
        break;
      case 'hammerSlams':
      case 'steamBlows':
      case 'laserFires':
        // They never stop either.
        this.player.play(event.type, { volume: loudness(event, listener) ** 3 });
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
        const volume = 'point' in event ? loudness(event, listener) : 1;
        this.player.play(event.type, { volume });
      }
    }
  }

  private playImpact(event: ImpactEvent, listener: Vector3): void {
    const { hurt, shotStrength, kind } = event;
    const volume = loudness(event, listener);
    // Pellets sound the same everywhere, but duller on a wall.
    if (kind === 'pellet') this.player.play('pelletHits', { volume: hurt ? volume : volume * 0.35, pitch: hurt ? 1 : 0.8 });
    else if (kind === 'hammer') this.player.play('hammerHits', { volume });
    else if (!hurt) this.player.play('laserOnWall', { volume });
    else if (shotStrength === undefined) this.player.play('swordHit', { volume });
    else this.player.play('rifleHit', { volume, pitch: 1.25 - 0.45 * shotStrength });
  }
}

function loudness({ point, followUp }: PlacedEvent, listener: Vector3): number {
  const share = followUp ? FOLLOW_UP_VOLUME : 1;
  return share / (1 + point.distanceTo(listener) / HALF_VOLUME_DISTANCE);
}
