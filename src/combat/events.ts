import type { Vector3 } from 'three';

/** Things that happen in a fight and that can be seen or heard. */
export type CombatEvent =
  | { type: 'swing' | 'empty' | 'reloaded' | 'weaponDrawn' }
  /** `strength` goes from 0 (quick shot) to 1 (full power). */
  | { type: 'shot'; strength: number }
  | {
      type:
        | 'playerHurt'
        | 'blocked'
        | 'spiderSteps'
        | 'spiderRears'
        | 'spiderBites'
        | 'spiderLeaps'
        | 'spiderLands'
        | 'spiderVents'
        | 'droneAims'
        | 'droneShoots'
        | 'switchOn'
        | 'switchOff'
        | 'keyTaken'
        | 'doorOpens'
        | 'doorCloses';
      point: Vector3;
    }
  | BrokenEvent
  | BlobEvent
  | ImpactEvent;

/** A machine falls apart. */
export interface BrokenEvent extends MaybeFollowUp {
  type: 'broken';
  point: Vector3;
}

interface MaybeFollowUp {
  /** True if the same shot went through somebody else before, so this is not its first hit. */
  followUp?: boolean;
}

/** A fire blob leaves the lava, falls back into it, or bursts. */
export interface BlobEvent {
  type: 'blobJumps' | 'blobLands' | 'blobBursts';
  point: Vector3;
  radius: number;
}

export interface ImpactEvent extends MaybeFollowUp {
  type: 'impact';
  point: Vector3;
  color: string;
  /** False for walls and floors. Hits on the player are `playerHurt` instead. */
  hurt: boolean;
  /** Only for rifle shots: from 0 (quick shot) to 1 (full power). */
  shotStrength?: number;
}

/** Collects events until the next picture is drawn. */
export class CombatEvents {
  private events: CombatEvent[] = [];

  emit(event: CombatEvent): void {
    this.events.push(event);
  }

  /** Returns what happened since the last call. */
  take(): CombatEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }
}
