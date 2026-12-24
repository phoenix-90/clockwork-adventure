import type { Vector3 } from 'three';
import type { SoundPlayer } from '../core/SoundPlayer';
import type { CombatEvent, ImpactEvent } from './events';
import type { SteamRifle } from './SteamRifle';

/** Every sound needs an entry in assets/data/sounds.json. */
export const COMBAT_SOUNDS = [
  'swing',
  'spin',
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
  'playerHurt',
  'spiderSteps',
  'spiderRears',
  'spiderBites',
  'spiderLeaps',
  'spiderLands',
  'spiderVents',
  'droneHum',
  'droneAims',
  'droneShoots',
  'blobJumps',
  'blobLands',
  'blobBursts',
  'switchOn',
  'switchOff',
  'keyTaken',
  'doorOpens',
  'doorCloses',
] as const;
export type CombatSound = (typeof COMBAT_SOUNDS)[number];

/** Shots stronger than this use the heavy sound. */
const POWER_SHOT_STRENGTH = 0.35;
/** At this distance in metres, a sound is half as loud. */
const HALF_VOLUME_DISTANCE = 18;
const HUM_RANGE = 26;

/** Lets you hear the fight. */
export class CombatSounds {
  constructor(
    private readonly player: SoundPlayer<CombatSound>,
    private readonly rifle: SteamRifle,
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

    const { rifle, player } = this;
    const powering = active && rifle.poweringUp;
    player.loop('powerUp', powering ? { volume: 0.4 + 0.6 * rifle.strength, pitch: 0.8 + 2 * rifle.strength } : null);
    const reloading = active && rifle.reloading;
    player.loop('reloading', reloading ? { pitch: 0.8 + 0.6 * rifle.charge } : null);
    // Only the nearest drone is heard, and only when it is near.
    const nearest = Math.min(...humming.map((point) => point.distanceTo(listener)));
    const audible = active && nearest < HUM_RANGE;
    player.loop('droneHum', audible ? { volume: (1 - nearest / HUM_RANGE) ** 2 } : null);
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
      case 'spiderSteps':
        this.player.play('spiderSteps', { volume: loudness(event.point, listener) ** 2 });
        break;
      case 'blobJumps':
      case 'blobLands':
      case 'blobBursts': {
        // They never stop jumping, so you only hear the ones nearby. Small ones sound higher.
        const pitch = 1.35 - 0.6 * event.radius;
        this.player.play(event.type, { volume: loudness(event.point, listener) ** 3, pitch });
        break;
      }
      default: {
        const volume = 'point' in event ? loudness(event.point, listener) : 1;
        this.player.play(event.type, { volume });
      }
    }
  }

  private playImpact({ point, hurt, shotStrength }: ImpactEvent, listener: Vector3): void {
    const volume = loudness(point, listener);
    if (!hurt) this.player.play('laserOnWall', { volume });
    else if (shotStrength === undefined) this.player.play('swordHit', { volume });
    else this.player.play('rifleHit', { volume, pitch: 1.25 - 0.45 * shotStrength });
  }
}

function loudness(point: Vector3, listener: Vector3): number {
  return 1 / (1 + point.distanceTo(listener) / HALF_VOLUME_DISTANCE);
}
