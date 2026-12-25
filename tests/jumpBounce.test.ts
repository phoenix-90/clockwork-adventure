import { describe, expect, it } from 'vitest';
import { JumpBounce } from '../src/combat/JumpBounce';

const JUMP = 9;
const GRAVITY = 24;

/** The offsets during a jump from the floor and a while after the landing. */
function jump(rate: number, speed = JUMP) {
  const bounce = new JumpBounce();
  const airTime = (2 * speed) / GRAVITY;
  const air: number[] = [];
  const landed: number[] = [];
  for (let i = 0; i < (airTime + 2) * rate; i += 1) {
    const time = i / rate;
    const flying = time < airTime;
    bounce.update(1 / rate, flying ? speed - GRAVITY * time : 0);
    (flying ? air : landed).push(bounce.offset);
  }
  return { air, landed };
}

describe('the bounce of the weapon', () => {
  it('stays still while you are on the floor', () => {
    const bounce = new JumpBounce();
    for (let i = 0; i < 60; i += 1) bounce.update(1 / 60, 0);
    expect(bounce.offset).toBeCloseTo(0);
  });

  it('stays behind when you jump, then floats up', () => {
    const { air } = jump(60);
    const lowest = Math.min(...air);
    expect(lowest).toBeLessThan(-0.04);
    expect(Math.max(...air.slice(air.indexOf(lowest)))).toBeGreaterThan(0.02);
  });

  it('sinks when you land, swings past its place and comes to rest', () => {
    const { landed } = jump(60);
    const lowest = Math.min(...landed);
    expect(lowest).toBeLessThan(-0.04);
    expect(Math.max(...landed.slice(landed.indexOf(lowest)))).toBeGreaterThan(0.01);
    expect(landed.at(-1)).toBeCloseTo(0, 3);
  });

  it('sinks deeper after a longer fall, but never out of view', () => {
    const lowest = (speed: number) => Math.min(...jump(60, speed).landed);
    expect(lowest(20)).toBeLessThan(lowest(9));
    expect(lowest(60)).toBeGreaterThan(-0.14);
  });

  it('looks the same at every frame rate', () => {
    const slow = Math.min(...jump(30).landed);
    const fast = Math.min(...jump(240).landed);
    expect(Math.abs(slow - fast)).toBeLessThan(0.02);
  });
});
