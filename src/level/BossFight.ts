import { Box3, type Vector3 } from 'three';
import type { Boss } from '../enemies/Boss';
import { centreOf, toVector, type ArenaData } from '../world/roomData';

/** The fight in an arena. It begins when you walk in, and its gates show whether it goes on. */
export class BossFight {
  begun = false;
  /** True once the bosses are awake. In an arena for the mech that is later. */
  awake = false;
  private readonly ground: Box3;
  private bosses: readonly Boss[] = [];

  constructor(private readonly data: ArenaData) {
    this.ground = new Box3().setFromCenterAndSize(centreOf(data.at, data.size[1]), toVector(data.size));
  }

  /** Where you come back to after a fall. Outside, you would stand in front of a shut gate. */
  get start(): Vector3 {
    return toVector(this.data.start);
  }

  /** True a little before the last cut scene is over, so that you see the gates open. */
  get won(): boolean {
    return this.bosses.every(({ beaten }) => beaten);
  }

  /** Nobody can leave through the way in until the boss is destroyed. */
  isOpen(gate: 'entrance' | 'exit'): boolean {
    return this.won || (gate === 'entrance' && !this.begun);
  }

  /** The doors exist before the enemies do. */
  setBosses(bosses: readonly Boss[]): void {
    this.bosses = bosses;
    this.reset();
  }

  /** True while you are in the arena without the mech, and nothing happens until you are in it. */
  get waitsForMech(): boolean {
    return this.begun && !this.awake;
  }

  /**
   * Returns true when the gate shuts behind you. The bosses wake up with a cut scene, at once or as soon as you are
   * in the mech.
   */
  step(playerFeet: Vector3, inMech = false): boolean {
    if (this.won) return false;
    const enters = !this.begun && this.ground.containsPoint(playerFeet);
    if (enters) this.begun = true;
    if (this.begun && !this.awake && (inMech || !this.data.mech)) {
      this.awake = true;
      for (const boss of this.bosses) boss.wake();
    }
    return enters;
  }

  reset(): void {
    this.begun = false;
    this.awake = false;
    for (const boss of this.bosses) boss.sleep();
  }
}
