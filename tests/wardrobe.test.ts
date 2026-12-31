import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Wardrobe } from '../src/rewards/Wardrobe';

let saved: Map<string, string>;
const store = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
};
/** The same browser on another day. */
const comeBack = () => new Wardrobe(store);
beforeEach(() => {
  saved = new Map();
});

describe('the grapple', () => {
  /** Until it was sold in the shops, everybody had it from the start. */
  const saveFromBefore = (bought: string[], worn: (string | null)[]) => saved.set('armor', JSON.stringify({ bought, worn }));

  it('is not yours from the start, and all slots are empty', () => {
    expect(comeBack().has('grapple')).toBe(false);
    expect(comeBack().worn).toEqual([null, null, null]);
    comeBack().wear(0, 'grapple');
    expect(comeBack().worn).toEqual([null, null, null]);
  });

  it.each([
    [['grapple'], ['grapple', null], [null, null, null]],
    [['grapple', 'boots'], ['grapple', 'boots'], [null, 'boots', null]],
    [['grapple', 'boots', 'legs'], ['legs', 'boots'], ['legs', 'boots', null]],
    [['boots'], ['boots', null], ['boots', null, null]],
  ])('is taken out of a save from before, and nothing else: %j, %j', (bought, worn, now) => {
    saveFromBefore(bought, worn);
    expect(comeBack().worn).toEqual(now);
    expect(comeBack().owns('grapple')).toBe(false);
    for (const id of bought) if (id !== 'grapple') expect(comeBack().owns(id as 'boots')).toBe(true);
  });

  it('is taken out only once: bought, it stays yours', () => {
    saveFromBefore(['grapple', 'boots'], ['grapple', 'boots']);
    const wardrobe = comeBack();
    wardrobe.add('grapple');
    wardrobe.wear(0, 'grapple');
    expect(comeBack().owns('grapple')).toBe(true);
    expect(comeBack().worn).toEqual(['grapple', 'boots', null]);
    comeBack().takeOff('grapple');
    expect(comeBack().owns('grapple')).toBe(true);
    expect(comeBack().worn).toEqual([null, 'boots', null]);
  });
});

describe('wardrobe', () => {
  let wardrobe: Wardrobe;
  beforeEach(() => {
    wardrobe = comeBack();
  });

  it('can have three empty slots', () => {
    expect(wardrobe.worn).toEqual([null, null, null]);
    expect(wardrobe.freeSlot).toBe(0);
    expect(wardrobe.pieces).toEqual([]);
  });

  it('keeps bought armor and what you wear on the next visit', () => {
    wardrobe.add('boots');
    wardrobe.wear(1, 'boots');
    expect(comeBack().owns('boots')).toBe(true);
    expect(comeBack().worn).toEqual([null, 'boots', null]);
  });

  it('does not let you wear what you do not have', () => {
    wardrobe.wear(0, 'boots');
    expect(wardrobe.worn).toEqual([null, null, null]);
  });

  it('wears three at once, and never the same twice', () => {
    for (const id of ['boots', 'legs', 'wings', 'belt'] as const) wardrobe.add(id);
    wardrobe.wear(0, 'boots');
    expect(wardrobe.freeSlot).toBe(1);
    wardrobe.wear(1, 'legs');
    expect(wardrobe.freeSlot).toBe(2);
    wardrobe.wear(2, 'wings');
    expect(wardrobe.freeSlot).toBeNull();
    expect(comeBack().pieces).toEqual(['boots', 'legs', 'wings']);
    wardrobe.wear(0, 'wings');
    expect(wardrobe.worn).toEqual(['wings', 'legs', 'boots']);
    wardrobe.wear(1, 'belt');
    expect(wardrobe.worn).toEqual(['wings', 'belt', 'boots']);
    wardrobe.takeOff('belt');
    expect(wardrobe.freeSlot).toBe(1);
  });

  it('keeps what you wore when there were only two slots, and leaves the third one empty', () => {
    saved.set('armor', '{"version":2,"bought":["grapple","boots"],"worn":["grapple","boots"]}');
    expect(comeBack().worn).toEqual(['grapple', 'boots', null]);
    expect(comeBack().freeSlot).toBe(2);
  });

  it('moves armor to the other slot, and takes it off', () => {
    wardrobe.add('boots');
    wardrobe.wear(0, 'boots');
    wardrobe.wear(1, 'boots');
    expect(wardrobe.worn).toEqual([null, 'boots', null]);
    wardrobe.takeOff('boots');
    expect(wardrobe.worn).toEqual([null, null, null]);
    expect(comeBack().owns('boots')).toBe(true);
  });

  it('takes lent armor back, never saves it, and leaves you what you wore', () => {
    wardrobe.add('boots');
    wardrobe.wear(0, 'boots');
    wardrobe.lend('legs');
    wardrobe.wear(1, 'legs');
    expect(comeBack().worn).toEqual(['boots', null, null]);
    expect(comeBack().has('legs')).toBe(false);
    wardrobe.locked = true;
    wardrobe.takeBack();
    expect(wardrobe.worn).toEqual(['boots', null, null]);
    expect(wardrobe.has('legs')).toBe(false);
  });

  it('does not change while it is locked', () => {
    wardrobe.add('boots');
    wardrobe.locked = true;
    wardrobe.wear(0, 'boots');
    expect(wardrobe.worn).toEqual([null, null, null]);
    wardrobe.locked = false;
    wardrobe.wear(0, 'boots');
    wardrobe.locked = true;
    wardrobe.takeOff('boots');
    expect(wardrobe.worn).toEqual(['boots', null, null]);
  });

  it('tells its listeners about every change', () => {
    const listener = vi.fn();
    wardrobe.watch(listener);
    wardrobe.add('boots');
    wardrobe.wear(0, 'boots');
    wardrobe.takeOff('boots');
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it.each(['nonsense', 'null', '{"bought":["laser cow"],"worn":["laser cow"]}', '{"worn":["boots","legs"]}', '{"bought":"boots","worn":3}'])(
    'starts afresh if %s was saved',
    (text) => {
      saved.set('armor', text);
      expect(comeBack().worn).toEqual([null, null, null]);
      expect(comeBack().has('boots')).toBe(false);
    },
  );

  it('wears nothing twice, whatever was saved', () => {
    saved.set('armor', '{"version":2,"bought":["grapple","boots"],"worn":["boots","boots"]}');
    expect(comeBack().worn).toEqual(['boots', null, null]);
  });
});
