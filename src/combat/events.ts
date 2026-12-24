import type { Vector3 } from 'three';

/** Things that happen in a fight and that can be seen or heard. */
export type CombatEvent =
  | { type: 'swing' | 'spin' | 'empty' | 'reloaded' | 'weaponDrawn' }
  /** `strength` goes from 0 (quick shot) to 1 (full power). */
  | { type: 'shot'; strength: number }
  | {
      type:
        | 'broken'
        | 'playerHurt'
        | 'spiderSteps'
        | 'spiderRears'
        | 'spiderBites'
        | 'spiderLeaps'
        | 'spiderLands'
        | 'spiderVents'
        | 'droneAims'
        | 'droneShoots';
      point: Vector3;
    }
  | ImpactEvent;

export interface ImpactEvent {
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
