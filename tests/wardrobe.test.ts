import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Wardrobe } from '../src/rewards/Wardrobe';

let saved: Map<string, string>;
const store = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
};
/** The same browser on another day. */
const comeBack = () => new Wardrobe(store);

let wardrobe: Wardrobe;
beforeEach(() => {
  saved = new Map();
  wardrobe = comeBack();
});

describe('wardrobe', () => {
  it('starts with two empty slots', () => {
    expect(wardrobe.worn).toEqual([null, null]);
    expect(wardrobe.freeSlot).toBe(0);
    expect(wardrobe.pieces).toEqual([]);
  });

  it('keeps bought armor and what you wear on the next visit', () => {
    wardrobe.add('boots');
    wardrobe.wear(1, 'boots');
    expect(comeBack().owns('boots')).toBe(true);
    expect(comeBack().worn).toEqual([null, 'boots']);
  });

  it('does not let you wear what you do not have', () => {
    wardrobe.wear(0, 'boots');
    expect(wardrobe.worn).toEqual([null, null]);
  });

  it('wears both at once, and never the same twice', () => {
    wardrobe.add('boots');
    wardrobe.add('legs');
    wardrobe.wear(0, 'boots');
    expect(wardrobe.freeSlot).toBe(1);
    wardrobe.wear(1, 'legs');
    expect(wardrobe.freeSlot).toBeNull();
    wardrobe.wear(0, 'legs');
    expect(wardrobe.worn).toEqual(['legs', 'boots']);
  });

  it('moves armor to the other slot, and takes it off', () => {
    wardrobe.add('boots');
    wardrobe.wear(0, 'boots');
    wardrobe.wear(1, 'boots');
    expect(wardrobe.worn).toEqual([null, 'boots']);
    wardrobe.takeOff('boots');
    expect(wardrobe.worn).toEqual([null, null]);
    expect(comeBack().owns('boots')).toBe(true);
  });

  it('takes lent armor back, never saves it, and leaves you what you wore', () => {
    wardrobe.add('boots');
    wardrobe.wear(0, 'boots');
    wardrobe.lend('legs');
    wardrobe.wear(1, 'legs');
    expect(comeBack().worn).toEqual(['boots', null]);
    expect(comeBack().has('legs')).toBe(false);
    wardrobe.locked = true;
    wardrobe.takeBack();
    expect(wardrobe.worn).toEqual(['boots', null]);
    expect(wardrobe.has('legs')).toBe(false);
  });

  it('does not change while it is locked', () => {
    wardrobe.add('boots');
    wardrobe.locked = true;
    wardrobe.wear(0, 'boots');
    expect(wardrobe.worn).toEqual([null, null]);
    wardrobe.locked = false;
    wardrobe.wear(0, 'boots');
    wardrobe.locked = true;
    wardrobe.takeOff('boots');
    expect(wardrobe.worn).toEqual(['boots', null]);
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
      expect(comeBack().worn).toEqual([null, null]);
      expect(comeBack().has('boots')).toBe(false);
    },
  );

  it('wears nothing twice, whatever was saved', () => {
    saved.set('armor', '{"bought":["boots"],"worn":["boots","boots"]}');
    expect(comeBack().worn).toEqual(['boots', null]);
  });
});
