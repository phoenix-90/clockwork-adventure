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
] as const;
export type CombatSound = (typeof COMBAT_SOUNDS)[number];

/** Shots stronger than this use the heavy sound. */
const POWER_SHOT_STRENGTH = 0.35;
/** At this distance in metres, a sound is half as loud. */
const HALF_VOLUME_DISTANCE = 18;

/** Lets you hear the fight. */
export class CombatSounds {
  constructor(
    private readonly player: SoundPlayer<CombatSound>,
    private readonly rifle: SteamRifle,
  ) {}

  /** `active` is false while the game is paused. */
  update(events: readonly CombatEvent[], listener: Vector3, active: boolean): void {
    for (const event of events) this.playEvent(event, listener);

    const { rifle, player } = this;
    const powering = active && rifle.poweringUp;
    player.loop('powerUp', powering ? { volume: 0.4 + 0.6 * rifle.strength, pitch: 0.8 + 2 * rifle.strength } : null);
    const reloading = active && rifle.reloading;
    player.loop('reloading', reloading ? { pitch: 0.8 + 0.6 * rifle.charge } : null);
  }

  private playEvent(event: CombatEvent, listener: Vector3): void {
    switch (event.type) {
      case 'impact':
        this.playImpact(event, listener);
        break;
      case 'broken':
        this.player.play('broken', { volume: loudness(event.point, listener) });
        break;
      case 'shot': {
        const strong = event.strength > POWER_SHOT_STRENGTH;
        this.player.play(strong ? 'powerShot' : 'shot', { pitch: 1.1 - 0.2 * event.strength });
        break;
      }
      default:
        this.player.play(event.type);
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
