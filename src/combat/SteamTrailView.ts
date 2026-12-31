import { Group, Vector3 } from 'three';
import { Puffs } from '../render/Puffs';
import type { SteamTrail } from './SteamTrail';

const COLORS = ['#f6efe2', '#e2ddd2', '#ffc79a'];
/** Puffs of each cloud in a second. */
const PUFFS_PER_SECOND = 18;
const PUFF = { size: 0.85, seconds: 0.75, spread: 0.6, rises: 0.9 };

/** Draws the hot steam behind the skates. */
export class SteamTrailView {
  readonly group = new Group();
  private readonly puffs = new Puffs(700, 'smoke');
  private waiting = 0;

  constructor(private readonly trail: SteamTrail) {
    this.group.add(this.puffs.mesh);
  }

  update(seconds: number): void {
    this.waiting += PUFFS_PER_SECOND * seconds;
    const count = Math.floor(this.waiting);
    this.waiting -= count;
    for (const { position, left } of this.trail.clouds) {
      for (let i = 0; i < count; i++) {
        const aside = new Vector3().randomDirection().multiplyScalar(PUFF.spread);
        aside.y *= 0.4;
        const velocity = new Vector3(aside.x * 0.5, PUFF.rises * (0.5 + Math.random()), aside.z * 0.5);
        this.puffs.add(aside.add(position), velocity, COLORS[Math.floor(Math.random() * COLORS.length)], PUFF.size * (0.5 + 0.5 * Math.min(1, left)), PUFF.seconds);
      }
    }
    this.puffs.update(seconds);
  }
}
