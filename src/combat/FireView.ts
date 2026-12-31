import { Group, Vector3 } from 'three';
import { Puffs } from '../render/Puffs';
import type { CombatEvent } from './events';
import type { FurnaceThrower } from './FurnaceThrower';

/** Puffs of fire in a second, for a stream of full length. */
const PUFFS_PER_SECOND = 400;
/** From the nozzle outwards. */
const COLORS = ['#ffe0a0', '#ffb04a', '#ff8428', '#ff5a1e'];
const SMOKE = '#4a423e';
const STEAM_COLORS = ['#f2ece0', '#dcd6cc'];
/** Seconds that fire takes to its end, how wide it is there, and how far it spreads to the side. In metres. */
const STREAM = { seconds: 0.42, size: 0.62, spread: 2.1 };
/** Puffs are slowed down by the air. So much faster they have to start to arrive in time. */
const HEAD_START = 1.65;
/** Flames on somebody who burns, in a second. */
const FLAMES_PER_SECOND = 22;
/** A blast of steam: puffs, and how fast and how far to the side they go. */
const BLAST = { puffs: 46, speed: 15, spread: 0.75, size: 1.5, seconds: 0.75 };

/** Draws the fire and the steam of the furnace thrower, and flames on whoever burns. */
export class FireView {
  readonly group = new Group();
  private readonly fire = new Puffs(260, 'fire');
  private readonly flames = new Puffs(120, 'fire');
  private readonly smoke = new Puffs(130, 'smoke');
  private waiting = 0;
  private flamesWaiting = 0;

  constructor(private readonly thrower: FurnaceThrower) {
    this.group.add(this.fire.mesh, this.flames.mesh, this.smoke.mesh);
  }

  /** `muzzle` tells where the nozzle is now. */
  update(events: readonly CombatEvent[], seconds: number, muzzle: () => Vector3): void {
    for (const event of events) if (event.type === 'steamBlasts') this.blast(muzzle(), event.direction);
    const { tip } = this.thrower;
    if (tip && seconds > 0) this.stream(muzzle(), tip, seconds);
    this.burn(seconds);
    for (const puffs of [this.fire, this.flames, this.smoke]) puffs.update(seconds);
  }

  private stream(from: Vector3, tip: Vector3, seconds: number): void {
    const way = tip.clone().sub(from);
    const full = this.thrower.tuning.flame.range;
    const share = Math.min(1, way.length() / full);
    const lifetime = STREAM.seconds * Math.max(0.3, share);
    this.waiting += PUFFS_PER_SECOND * seconds;
    for (; this.waiting >= 1; this.waiting--) {
      const aside = new Vector3().randomDirection().multiplyScalar(STREAM.spread * share * Math.random());
      const velocity = way.clone().add(aside).multiplyScalar((HEAD_START * (0.65 + 0.4 * Math.random())) / lifetime);
      velocity.y += 0.4;
      // Spread over the way that it makes between two pictures.
      const start = from.clone().addScaledVector(velocity, Math.random() * seconds);
      const color = COLORS[Math.min(COLORS.length - 1, Math.floor(Math.random() ** 1.3 * COLORS.length))];
      this.fire.add(start, velocity, color, STREAM.size * (0.3 + 0.7 * share) * (0.5 + Math.random()), lifetime);
      if (Math.random() < 0.03) this.smoke.add(tip.clone().add(aside), new Vector3(0, 1.8, 0), SMOKE, 0.8, 0.8);
    }
  }

  private burn(seconds: number): void {
    this.flamesWaiting += FLAMES_PER_SECOND * seconds;
    const count = Math.floor(this.flamesWaiting);
    this.flamesWaiting -= count;
    for (const { victim, left } of this.thrower.burning) {
      const { center } = victim.hitBox;
      const size = victim.hitBox.nearestPointTo(center.clone().add(new Vector3(9, 9, 9))).sub(center);
      const strength = Math.min(1, left);
      for (let i = 0; i < count; i++) {
        const spot = new Vector3().randomDirection().multiply(size).multiplyScalar(0.95).add(center);
        this.flames.add(spot, new Vector3(0, 1.6 + Math.random(), 0), COLORS[1 + Math.floor(Math.random() * 3)], (0.28 + 0.12 * size.y) * (0.5 + 0.5 * strength), 0.42);
        if (Math.random() < 0.1) this.smoke.add(spot, new Vector3(0, 2.2, 0), SMOKE, 0.5, 0.9);
      }
    }
  }

  private blast(from: Vector3, direction: Vector3): void {
    for (let i = 0; i < BLAST.puffs; i++) {
      const aside = new Vector3().randomDirection().multiplyScalar(BLAST.spread * Math.random());
      const velocity = direction.clone().add(aside).multiplyScalar(BLAST.speed * (0.35 + 0.65 * Math.random()));
      const start = from.clone().addScaledVector(direction, 0.3 + 0.5 * Math.random());
      this.smoke.add(start, velocity, STEAM_COLORS[i % 2], BLAST.size, BLAST.seconds);
    }
  }
}
