import type { Vector3 } from 'three';
import type { EnemyMind } from '../enemies/Enemy';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Health } from './Health';

/** Someone whose stats you can see: an enemy, or a practice target. */
export interface Spottable {
  readonly tuning: { readonly name: string };
  readonly alive: boolean;
  readonly hitBox: HitShape;
  readonly health: Health;
  /** The damage of its strongest attack. Practice targets have none. */
  readonly attack?: number;
  readonly mind?: EnemyMind;
  /** True while it looks like a harmless thing, so that its plate does not give it away. */
  readonly disguised?: boolean;
}

/** What you can see of the one you look at. */
export interface EnemyStats {
  name: string;
  health: number;
  maxHealth: number;
  attack: number | null;
  /** Null for practice targets, and for someone who was just destroyed. */
  mind: EnemyMind | null;
  /** From your eyes, in metres. */
  distance: number;
}

/** You can make out the stats of someone this near, in metres. As far as you can be locked on to someone. */
export const SPOT_RANGE = 45;
/** The stats stay for this long after you looked away, so that they do not flicker. */
export const LINGER_SECONDS = 1;

/** Remembers whose stats to show. */
export class Spotter {
  private spotted: Spottable | null = null;
  private unseenFor = 0;

  constructor(private readonly everyone: readonly Spottable[]) {}

  /** `focus` is the hit box that you look at now, if there is one. From the mech you see further. */
  update(seconds: number, focus: Pick<HitShape, 'center'> | null, eyes: Vector3, range = SPOT_RANGE): EnemyStats | null {
    const seen = focus && this.everyone.find(({ alive, hitBox, disguised }) => alive && !disguised && hitBox === focus);
    if (seen) {
      this.spotted = seen;
      this.unseenFor = 0;
    } else {
      this.unseenFor += seconds;
      if (this.unseenFor >= LINGER_SECONDS) this.spotted = null;
    }
    const stats = this.spotted && describe(this.spotted, eyes);
    // After a fall you can be back at a checkpoint far away.
    return stats && stats.distance <= range ? stats : null;
  }

  forget(): void {
    this.spotted = null;
  }
}

function describe({ tuning, alive, hitBox, health, attack, mind }: Spottable, eyes: Vector3): EnemyStats {
  return {
    name: tuning.name,
    health: health.current,
    maxHealth: health.max,
    attack: attack ?? null,
    mind: (alive && mind) || null,
    distance: hitBox.center.distanceTo(eyes),
  };
}
