import { Group, Vector3 } from 'three';
import type { CombatEvent } from '../combat/events';
import { Sparks, type SparkStyle } from '../render/Sparks';
import type { ArmorParts } from './ArmorParts';

const PUFF: SparkStyle = { size: 0.15, lifetime: 0.55, gravity: -1 };
const STEAM_COLORS = ['#f2ece0', '#cfd6da'];
/** Cubes for each foot when you jump off the air, and for each metre of a dash. */
const JUMP_PUFFS = 16;
const TRAIL_PER_METRE = 3;

/** The steam of the boots and the legs. */
export class ArmorView {
  readonly group = new Group();
  private readonly steam = new Sparks(PUFF, 220);
  /** Where the trail was at the last picture, for each leg. Null while you do not dash. */
  private trail: Vector3[] | null = null;

  constructor(private readonly armor: ArmorParts) {
    this.group.add(this.steam.mesh);
  }

  /** Call after the player was drawn. */
  update(seconds: number, events: readonly CombatEvent[], dashing: boolean): void {
    if (events.some(({ type }) => type === 'doubleJumps')) {
      this.armor.vents('boots').forEach((vent, i) => this.steam.burst(vent, STEAM_COLORS[i], JUMP_PUFFS, 3));
    }
    const vents = dashing ? this.armor.vents('legs') : null;
    if (vents && this.trail) this.drawTrail(this.trail, vents);
    this.trail = vents;
    this.steam.update(seconds);
  }

  /** Evenly spread, however far you get between two pictures. */
  private drawTrail(from: readonly Vector3[], to: readonly Vector3[]): void {
    from.forEach((start, leg) => {
      const count = Math.ceil(start.distanceTo(to[leg]) * TRAIL_PER_METRE);
      for (let i = 0; i < count; i++) {
        this.steam.burst(start.clone().lerp(to[leg], i / count), STEAM_COLORS[i % STEAM_COLORS.length], 1, 0.7);
      }
    });
  }
}
