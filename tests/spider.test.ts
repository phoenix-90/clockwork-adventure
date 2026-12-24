import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
import type { Spider, SpiderMood, SpiderTuning } from '../src/enemies/Spider';
import { DANGER_HEIGHT, Arena, arsenal, CHEST, enemiesTuning } from './Arena';

const { spider: tuning } = enemiesTuning;
/** Only walks and bites, so that single abilities can be tested. */
const SIMPLE: Partial<SpiderTuning> = {
  wallPreference: 0,
  leap: { ...tuning.leap, range: [0, 0] },
  steam: { ...tuning.steam, patience: Infinity },
};
const SWING = { ...NO_BUTTONS, attack: true };
const SPIN = { ...NO_BUTTONS, secondary: true };
const STRONG_HIT = new Vector3(0, 0, -tuning.knockOffPush);

let arena: Arena;
beforeEach(async () => {
  arena = await Arena.create();
});

function addSpider(at: [number, number, number], changes: Partial<SpiderTuning> = SIMPLE): Spider {
  arena.setUp([{ kind: 'spider', at }], { spider: { ...tuning, ...changes } });
  return arena.enemies.spiders[0];
}

/** Makes it hunt even without seeing the player. */
const anger = (spider: Spider) => spider.takeHit(0, new Vector3());

/** Waits until it is in a mood. Fails if that takes too long. */
function waitFor(spider: Spider, mood: SpiderMood, seconds: number, player = new Vector3()): void {
  arena.wait(seconds, player, () => spider.mood === mood);
  expect(spider.mood).toBe(mood);
}

const addFloor = () => arena.addBox(0, -1, 0, [100, 1, 100]);
/** Two platforms with a deadly gap between them, from z = -near to z = -far. */
function addPit(near: number, far: number): void {
  arena.addBox(0, -10, 0, [40, 1, 100]);
  arena.addBox(0, -10, 10 - near, [40, 10, 20]);
  arena.addBox(0, -10, -far - 10, [40, 10, 20]);
}

describe('steam spider: biting', () => {
  it('is tanky', () => {
    expect(tuning.health).toBeGreaterThan(arsenal.rifle.damage[1]);
  });

  it('comes to the player and bites', () => {
    addFloor();
    const spider = addSpider([0, 0, -12]);
    waitFor(spider, 'recovering', 12 / tuning.speed + tuning.bite.windup);
    expect(arena.damageTaken).toBe(tuning.bite.damage);
    expect(spider.middle.distanceTo(CHEST)).toBeGreaterThan(1);
  });

  it('misses if you step away while it rears up', () => {
    addFloor();
    const spider = addSpider([0, 0, -8]);
    waitFor(spider, 'rearing', 4);
    arena.wait(tuning.bite.windup + 0.1, new Vector3(0, 0, 4));
    expect(spider.mood).toBe('recovering');
    expect(arena.damageTaken).toBe(0);
  });

  it('backs off after a bite, and circles before the next one', () => {
    addFloor();
    const spider = addSpider([0, 0, -6]);
    waitFor(spider, 'retreating', 4);
    waitFor(spider, 'circling', tuning.retreatTime + 0.2);
    expect(spider.middle.distanceTo(CHEST)).toBeGreaterThan(tuning.bite.reach + 1);
    const start = spider.position.clone();
    waitFor(spider, 'stalking', tuning.circleTime[1] + 0.2);
    expect(spider.position.distanceTo(start)).toBeGreaterThan(1);
    waitFor(spider, 'rearing', 3);
  });
});

describe('steam spider: climbing', () => {
  beforeEach(addFloor);

  it('climbs over a wall that is in the way', () => {
    arena.addBox(0, 0, -6, [60, 4, 1]);
    const spider = addSpider([0, 0, -12]);
    let highest = 0;
    let steepest = 1;
    anger(spider); // It cannot see over the wall.
    arena.wait(9, new Vector3(), () => {
      highest = Math.max(highest, spider.position.y);
      steepest = Math.min(steepest, spider.up.y);
    });
    expect(highest).toBeGreaterThan(3.8);
    expect(steepest).toBeLessThan(0.1);
    expect(arena.damageTaken).toBeGreaterThan(0);
  });

  it('climbs up to a player on a tower', () => {
    arena.addBox(0, 0, 0, [6, 8, 6]);
    const spider = addSpider([0, 0, -10]);
    anger(spider);
    arena.wait(8, new Vector3(0, 8, 0));
    expect(arena.damageTaken).toBeGreaterThan(0);
  });

  it('finds a way up to a player on a balcony above it', () => {
    arena.addBox(0, 0, -8.5, [100, 20, 1]);
    arena.addBox(0, 7, -6, [20, 0.6, 4]);
    const spider = addSpider([0, 0, -2]);
    anger(spider);
    arena.wait(5, new Vector3(1.4, 7.6, -5));
    anger(spider);
    arena.wait(5, new Vector3(1.4, 7.6, -6));
    expect(arena.damageTaken).toBeGreaterThan(0);
  });

  it('gets out from under a balcony that it reached along a post', () => {
    arena.addBox(0, 0, -8.5, [100, 20, 1]);
    arena.addBox(0, 7, -6, [20, 0.6, 4]);
    arena.addBox(-9, 0, -7, [1, 7, 1]);
    arena.addBox(9, 0, -7, [1, 7, 1]);
    const spider = addSpider([-9, 0, 0]);
    anger(spider);
    arena.wait(5, new Vector3(9, 7.6, -7));
    anger(spider);
    arena.wait(6, new Vector3(9, 7.6, -7));
    expect(arena.damageTaken).toBeGreaterThan(0);
  });

  it('walks around thin posts', () => {
    arena.addBox(0, 0, -6, [0.6, 9, 0.6]);
    const spider = addSpider([0, 0, -12]);
    anger(spider);
    let highest = 0;
    arena.wait(5, new Vector3(), () => {
      highest = Math.max(highest, spider.position.y);
    });
    expect(highest).toBeLessThan(0.1);
    expect(arena.damageTaken).toBeGreaterThan(0);
  });

  it('comes along a wall when it likes walls', () => {
    arena.addBox(6.5, 0, 0, [1, 20, 60]);
    const spider = addSpider([0, 0, -12], { ...SIMPLE, wallPreference: 1 });
    arena.wait(40, new Vector3(), () => spider.up.y < 0.1);
    expect(spider.up.y).toBeLessThan(0.1);
  });
});

describe('steam spider: ambush', () => {
  beforeEach(addFloor);

  it('waits on a wall until you come close', () => {
    arena.addBox(0, 0, -8.5, [40, 20, 1]);
    const spider = addSpider([0, 6, -7.5], {});
    arena.wait(2, new Vector3(0, 0, tuning.noticeRange));
    expect(spider.mood).toBe('lurking');
    expect(spider.position.y).toBeCloseTo(6, 0);
    expect(spider.up.z).toBeCloseTo(1);
    waitFor(spider, 'leaping', 2);
  });

  it('drops from a ceiling', () => {
    arena.addBox(0, 9, 0, [40, 1, 40]);
    const spider = addSpider([0, 8.8, 0], {});
    expect(spider.up.y).toBeCloseTo(-1);
    waitFor(spider, 'leaping', 2, new Vector3(3, 0, 0));
    waitFor(spider, 'recovering', 2, new Vector3(3, 0, 0));
    expect(arena.damageTaken).toBe(tuning.leap.damage);
    arena.wait(0.3, new Vector3(3, 0, 0));
    expect(spider.up.y).toBeGreaterThan(0.9);
  });

  it('goes back to its wall when you are gone', () => {
    arena.addBox(0, 0, -8.5, [40, 20, 1]);
    const spider = addSpider([0, 6, -7.5]);
    waitFor(spider, 'rearing', 6);
    arena.wait(12, new Vector3(0, 0, tuning.leash + 5));
    expect(spider.mood).toBe('lurking');
    expect(spider.position.distanceTo(new Vector3(0, 6, -8))).toBeLessThan(0.5);
  });
});

describe('steam spider: leaping', () => {
  beforeEach(addFloor);

  it('hits a player who stands still', () => {
    const spider = addSpider([0, 0, -9], {});
    waitFor(spider, 'leaping', 1);
    waitFor(spider, 'recovering', 2);
    expect(arena.damageTaken).toBe(tuning.leap.damage);
  });

  it('misses a player who steps aside', () => {
    const spider = addSpider([0, 0, -9], {});
    waitFor(spider, 'leaping', 1);
    waitFor(spider, 'recovering', 2, new Vector3(3, 0, 0));
    expect(arena.damageTaken).toBe(0);
  });

  it('does not leap through walls', () => {
    arena.addBox(0, 0, -4, [100, 30, 1]);
    const spider = addSpider([0, 0, -9], {});
    anger(spider);
    let leaps = 0;
    arena.wait(1, new Vector3(), () => {
      if (spider.mood === 'leaping') leaps++;
    });
    expect(leaps).toBe(0);
  });
});

describe('steam spider: steam', () => {
  const steamOnly = { bite: { ...tuning.bite, reach: 0 }, leap: SIMPLE.leap, wallPreference: 0 };
  beforeEach(addFloor);

  /** The player keeps standing next to it, wherever it goes. */
  const stayClose = (spider: Spider, seconds: number, until: () => boolean = () => false) => {
    for (let t = 0; t < seconds && !until(); t += 0.05) {
      arena.wait(0.05, spider.position.clone().add(new Vector3(0, 0, 2)).setY(0));
    }
  };

  it('blows hot steam when you stay close for too long', () => {
    const spider = addSpider([0, 0, -2], steamOnly);
    stayClose(spider, tuning.steam.patience - 0.3);
    expect(spider.mood).not.toBe('venting');
    stayClose(spider, 1, () => spider.mood === 'venting');
    expect(spider.mood).toBe('venting');
    expect(arena.damageTaken).toBe(0);
    stayClose(spider, tuning.steam.windup + tuning.steam.time);
    expect(arena.damageTaken).toBeGreaterThanOrEqual(tuning.steam.damage * 4);
  });

  it('does not hurt you if you leave in time', () => {
    const spider = addSpider([0, 0, -2], steamOnly);
    stayClose(spider, 4, () => spider.mood === 'venting');
    const away = spider.position.clone().add(new Vector3(0, 0, tuning.steam.radius + 1));
    arena.wait(tuning.steam.windup + tuning.steam.time, away.setY(0));
    expect(arena.damageTaken).toBe(0);
  });
});

describe('steam spider: pits', () => {
  it('jumps over a narrow pit', () => {
    addPit(3, 8);
    const spider = addSpider([0, 0, -14]);
    anger(spider);
    waitFor(spider, 'leaping', 4);
    waitFor(spider, 'recovering', 2);
    expect(spider.alive).toBe(true);
    expect(spider.position.z).toBeGreaterThan(-3);
  });

  it('crosses a wide pit along the side wall', () => {
    addPit(3, 17);
    arena.addBox(20.5, -10, 0, [1, 30, 100]);
    const spider = addSpider([8, 0, -22]);
    anger(spider);
    let lowest = 0;
    arena.wait(15, new Vector3(8, 0, 2), () => {
      anger(spider);
      lowest = Math.min(lowest, spider.position.y);
    });
    expect(spider.position.z).toBeGreaterThan(-3);
    expect(lowest).toBeGreaterThan(-0.1);
    expect(arena.damageTaken).toBeGreaterThan(0);
  });

  it('stops at a wide pit without walls', () => {
    addPit(3, 17);
    const spider = addSpider([0, 0, -22]);
    let lowest = 0;
    arena.wait(8, new Vector3(0, 0, 3), () => {
      anger(spider);
      lowest = Math.min(lowest, spider.position.y);
    });
    expect(lowest).toBeGreaterThan(-0.1);
    expect(spider.position.z).toBeCloseTo(-17, 0);
    expect(arena.damageTaken).toBe(0);
  });
});

describe('steam spider: losing its grip', () => {
  it('falls off a wall after a strong hit and is helpless for a moment', () => {
    addFloor();
    arena.addBox(0, 0, -8.5, [40, 20, 1]);
    const spider = addSpider([0, 6, -7.5], {});
    spider.takeHit(100, STRONG_HIT);
    expect(spider.mood).toBe('falling');
    waitFor(spider, 'stunned', 2);
    arena.wait(tuning.stunTime - 0.2);
    expect(spider.mood).toBe('stunned');
    expect(spider.up.y).toBeLessThan(-0.9);
    expect(spider.position.y).toBeCloseTo(1.2, 1);
    expect(arena.damageTaken).toBe(0);
    waitFor(spider, 'leaping', 5); // It is back on its feet, and angry.
  });

  it('keeps its grip after a weak hit, and on the floor', () => {
    addFloor();
    arena.addBox(0, 0, -8.5, [40, 20, 1]);
    const climber = addSpider([0, 6, -7.5], {});
    climber.takeHit(60, STRONG_HIT.clone().multiplyScalar(0.7));
    expect(climber.mood).toBe('lurking');
    const walker = addSpider([0, 0, 0], {});
    walker.takeHit(100, STRONG_HIT);
    expect(walker.mood).toBe('lurking');
  });

  /** Shoots a spider on the floor, and returns how far it slides back. */
  function slideAfter(push: number): number {
    const spider = addSpider([0, 0, -30], {});
    spider.takeHit(1, new Vector3(0, 0, -push));
    const start = spider.position.z;
    let furthest = 0;
    arena.wait(1, new Vector3(0, 0, 60), () => {
      furthest = Math.max(furthest, start - spider.position.z);
    });
    return furthest;
  }

  it('slides back on the floor, further after a more powered-up shot', () => {
    addFloor();
    const [quick, full] = arsenal.rifle.knockback;
    const slides = [quick, (quick + full) / 2, full].map(slideAfter);
    expect(slides[0]).toBeGreaterThan(0.1);
    expect(slides[1]).toBeGreaterThan(slides[0] + 0.3);
    expect(slides[2]).toBeGreaterThan(slides[1] + 0.3);
    expect(slides[2]).toBeLessThan(3);
  });

  it('is slowed down by a weak hit in the middle of a leap', () => {
    const landingSpot = (push: number) => {
      addFloor();
      const spider = addSpider([0, 0, -8], {});
      const player = new Vector3();
      anger(spider);
      waitFor(spider, 'leaping', 5, player);
      spider.takeHit(1, new Vector3(0, 0, -push));
      arena.wait(1.5, player, () => spider.mood !== 'leaping');
      return spider.position.z;
    };
    expect(landingSpot(arsenal.rifle.knockback[0])).toBeLessThan(landingSpot(0) - 0.5);
  });

  it('does not slide through walls', () => {
    addFloor();
    arena.addBox(0, 0, -31.5, [40, 5, 1]);
    expect(slideAfter(arsenal.rifle.knockback[1])).toBeLessThan(1);
  });

  it('breaks when it falls into a deadly pit', () => {
    addPit(3, 17);
    arena.addBox(20.5, -10, 0, [1, 30, 100]);
    const spider = addSpider([19.5, 5, -10], {});
    expect(spider.position.y).toBeGreaterThan(DANGER_HEIGHT);
    spider.takeHit(100, STRONG_HIT);
    arena.wait(3);
    expect(spider.alive).toBe(false);
  });
});

describe('steam spider: against the sword', () => {
  const { swing, spin } = arsenal.sword;
  beforeEach(addFloor);

  it('is pushed back, further by a spin', () => {
    const pushedBy = (buttons: typeof SWING, seconds: number) => {
      const spider = addSpider([0, 0, -2]);
      arena.wait(seconds, new Vector3(), undefined, buttons);
      expect(spider.position.y).toBeCloseTo(0);
      return -2 - spider.position.z;
    };
    const swung = pushedBy(SWING, swing.time);
    expect(swung).toBeGreaterThan(0.1);
    expect(pushedBy(SPIN, spin.time)).toBeGreaterThan(swung + 0.4);
  });

  it('is thrown out of biting range by a spin', () => {
    const spider = addSpider([0, 0, -6]);
    waitFor(spider, 'rearing', 3);
    arena.wait(spin.time + 0.1, new Vector3(), undefined, SPIN);
    expect(spider.middle.distanceTo(CHEST)).toBeGreaterThan(tuning.bite.reach + 0.1);
  });

  it('is knocked out of a leap by a well-timed spin', () => {
    const spider = addSpider([0, 0, -9], {});
    waitFor(spider, 'leaping', 1);
    arena.wait(1, new Vector3(), () => spider.middle.distanceTo(CHEST) < 5);
    arena.wait(1, new Vector3(), () => spider.mood !== 'leaping', SPIN);
    expect(spider.mood).toBe('falling');
    expect(arena.damageTaken).toBe(0);
  });

  it('keeps fighting back when you never stop swinging', () => {
    // Without circling it stays in front of the blade.
    const inFront = { ...SIMPLE, circleTime: [0, 0] as [number, number], health: 1e6 };
    const damageWhile = (buttons: typeof SWING) => {
      addSpider([0, 0, -6], inFront);
      arena.wait(30, new Vector3(), undefined, buttons);
      return arena.damageTaken;
    };
    const unhindered = damageWhile(NO_BUTTONS);
    expect(damageWhile(SWING)).toBeGreaterThan(unhindered / 2);
  });
});

it('leaves you alone when you are far from its home', () => {
  arena.addBox(0, -1, 0, [200, 1, 200]);
  const spider = addSpider([0, 0, -12]);
  arena.wait(1);
  expect(spider.hunting).toBe(true);
  arena.wait(1, new Vector3(0, 0, tuning.leash));
  expect(spider.hunting).toBe(false);
});
