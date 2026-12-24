import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { FireBlob } from '../src/enemies/FireBlob';
import type { EnemyPlacement, LavaData } from '../src/world/roomData';
import { Arena, enemiesTuning, PLAYER_WIDTH } from './Arena';

const tuning = enemiesTuning.fireBlob;
const FAR_AWAY = new Vector3(80, 0, 0);
const SURFACE = -3;
/** So small that the blob always comes up at the same place. */
const SPOT: LavaData = { at: [0, SURFACE, 0], size: [0, 0], blobs: 1 };
const LAKE: LavaData = { at: [0, SURFACE, 0], size: [30, 14], blobs: 6 };

let arena: Arena;

describe('fire blob', () => {
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, SURFACE - 1, 0, [200, 1, 200]);
  });

  const setUp = (lava: LavaData, enemies: EnemyPlacement[] = []) => {
    arena.setUp(enemies, {}, [lava]);
    return arena.enemies.fireBlobs[0];
  };
  const happened = (type: string) => arena.combat.events.take().filter((event) => event.type === type);
  const waitForJump = (blob: FireBlob) => {
    arena.wait(10, FAR_AWAY, () => blob.alive && blob.position.y > SURFACE + 2);
    expect(blob.alive).toBe(true);
  };

  /** Watches one blob and returns what each of its jumps looked like. */
  const watchJumps = (blob: FireBlob, seconds: number) => {
    const jumps: { size: number; height: number; drift: number; start: Vector3 }[] = [];
    let wasAlive = false;
    arena.wait(seconds, FAR_AWAY, () => {
      const { alive, position, radius } = blob;
      if (alive && !wasAlive) {
        jumps.push({ size: radius * 2, height: 0, drift: 0, start: position.clone() });
      }
      if (alive) {
        const jump = jumps[jumps.length - 1];
        jump.height = Math.max(jump.height, position.y - SURFACE);
        const drift = Math.hypot(position.x - jump.start.x, position.z - jump.start.z);
        jump.drift = Math.max(jump.drift, drift);
      }
      wasAlive = alive;
    });
    return jumps.slice(0, wasAlive ? -1 : undefined);
  };

  it('jumps straight up and falls back into the lava', () => {
    const jumps = watchJumps(setUp(LAKE), 60);
    expect(jumps.length).toBeGreaterThan(8);
    expect(Math.max(...jumps.map(({ drift }) => drift))).toBe(0);
    const events = arena.combat.events.take().map(({ type }) => type);
    expect(events).toContain('blobLands');
    expect(events).not.toContain('blobBursts');
  });

  it('has a new size and height with every jump', () => {
    const jumps = watchJumps(setUp(LAKE), 120);
    const [lowest, highest] = tuning.jumpHeight;
    jumps.forEach(({ size, height }, i) => {
      expect(size).toBeGreaterThanOrEqual(PLAYER_WIDTH * 0.5);
      expect(size).toBeLessThanOrEqual(PLAYER_WIDTH * 2);
      expect(height).toBeGreaterThan(lowest - 0.1);
      expect(height).toBeLessThan(highest + 0.1);
      if (i > 0) {
        const difference = Math.abs(height - jumps[i - 1].height);
        expect(difference).toBeGreaterThan(tuning.jumpDifference - 0.1);
      }
    });
    expect(new Set(jumps.map(({ size }) => size.toFixed(3))).size).toBeGreaterThan(jumps.length / 2);
  });

  it('bursts and hurts the player when they touch', () => {
    const blob = setUp(SPOT);
    arena.wait(10, new Vector3(), () => arena.damageTaken > 0);
    expect(arena.damageTaken).toBeGreaterThanOrEqual(tuning.playerDamage[0]);
    expect(arena.damageTaken).toBeLessThanOrEqual(tuning.playerDamage[1]);
    expect(blob.alive).toBe(false);
    expect(happened('blobBursts')).toHaveLength(1);
  });

  it.each(['drone', 'spider'] as const)('bursts and burns a %s without making it angry', (kind) => {
    // The spider stands on a small platform that leaves room for the blob at its side.
    if (kind === 'spider') arena.addBox(0, -1, 0.9, [0.8, 1, 1]);
    const blob = setUp(SPOT, [{ kind, at: kind === 'drone' ? [0, 1, 0] : [0, 0.2, 0.9] }]);
    const [enemy] = [...arena.enemies.drones, ...arena.enemies.spiders];
    arena.wait(15, FAR_AWAY, () => enemy.health.current < enemy.tuning.health);
    const damage = enemy.tuning.health - enemy.health.current;
    expect(damage).toBeGreaterThanOrEqual(tuning.enemyDamage[0]);
    expect(damage).toBeLessThanOrEqual(tuning.enemyDamage[1]);
    expect(blob.alive).toBe(false);
    arena.wait(0.1, FAR_AWAY);
    expect(enemy.hunting).toBe(false);
  });

  it('bursts when a weapon hits it', () => {
    const blob = setUp(SPOT);
    waitForJump(blob);
    const eyes = blob.position.clone().add(new Vector3(0, 0, 1.5));
    const strike = { damage: 1, color: '#fff', knockback: 0 };
    arena.combat.battlefield.hitArc(eyes, new Vector3(0, 0, -1), 2, 90, strike);
    expect(blob.alive).toBe(false);
    expect(arena.enemies.lavaBits.bits.length).toBeGreaterThanOrEqual(tuning.bits.count[0]);
  });

  it.each(['enemies', 'player'] as const)('bursts when a laser hits it that is meant for %s', (hits) => {
    const blob = setUp(SPOT);
    waitForJump(blob);
    // From above, along its path, so that it cannot jump out of the way.
    arena.combat.bolts.shoot({
      origin: blob.position.clone().add(new Vector3(0, 3, 0)),
      direction: new Vector3(0, -1, 0),
      speed: 200,
      range: 20,
      strike: { damage: 1, color: '#fff', knockback: 0 },
      hits,
    });
    arena.wait(0.05, FAR_AWAY);
    expect(blob.alive).toBe(false);
    // It is not a machine, so it does not clatter.
    expect(happened('broken')).toHaveLength(0);
  });

  it('does not stop a piercing shot, which goes on through the enemies behind it', () => {
    arena.addBox(0, -1, -8, [6, 1, 6]);
    const blob = setUp(SPOT, [
      { kind: 'drone', at: [0, 1, -4] },
      { kind: 'spider', at: [0, 0, -8] },
    ]);
    waitForJump(blob);
    const [drone] = arena.enemies.drones;
    const [spider] = arena.enemies.spiders;
    // All in one line, wherever they were.
    blob.hitBox.moveTo(new Vector3(0, 0.6, 0));
    drone.hitBox.moveTo(new Vector3(0, 0.6, -3));
    spider.hitBox.moveTo(new Vector3(0, 0.6, -6));
    arena.physics.step();

    const strike = { damage: 300, color: '#fff', knockback: 11, piercing: true };
    const start = new Vector3(0, 0.6, 5);
    arena.combat.battlefield.hitAlong(start, new Vector3(0, 0, -1), 20, strike, 'enemies');
    expect(blob.alive).toBe(false);
    expect(drone.alive).toBe(false);
    expect(spider.health.max - spider.health.current).toBe(300);
  });

  it('leaves lava bits that land on the floor and are gone after a few seconds', () => {
    const blob = setUp(SPOT);
    waitForJump(blob);
    blob.takeHit();
    const { lavaBits } = arena.enemies;
    const shower = [...lavaBits.bits];
    arena.wait(1.4, FAR_AWAY);
    expect(shower.some(({ resting }) => resting)).toBe(true);
    expect(Math.min(...shower.map(({ position }) => position.y))).toBeGreaterThan(SURFACE - 0.01);
    arena.wait(tuning.bits.lifetime[1], FAR_AWAY);
    expect(shower.filter((bit) => lavaBits.bits.includes(bit))).toHaveLength(0);
  });

  it('never jumps where something solid is above it', () => {
    arena.addBox(0, 0, 0, [6, 1, 6]);
    const blob = setUp(SPOT);
    arena.wait(15, FAR_AWAY, () => blob.alive);
    expect(blob.alive).toBe(false);
  });
});
