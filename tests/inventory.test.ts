import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Inventory } from '../src/rewards/Inventory';

let saved: Map<string, string>;
const store = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
};
/** The same browser on another day. */
const comeBack = () => new Inventory(store);

let inventory: Inventory;
beforeEach(() => {
  saved = new Map();
  inventory = comeBack();
});

describe('inventory', () => {
  it('starts with the sword and the rifle', () => {
    expect(inventory.equipped).toEqual(['sword', 'rifle']);
    expect(inventory.weapons).toEqual(['sword', 'rifle']);
  });

  it('keeps a bought weapon and what you carry on the next visit', () => {
    inventory.add('gauntlet');
    inventory.equip(1, 'gauntlet');
    expect(comeBack().owns('gauntlet')).toBe(true);
    expect(comeBack().equipped).toEqual(['sword', 'gauntlet']);
  });

  it('does not let you equip what you do not have', () => {
    inventory.equip(0, 'gauntlet');
    expect(inventory.equipped).toEqual(['sword', 'rifle']);
  });

  it('never has the same weapon in both slots: they swap', () => {
    inventory.equip(0, 'rifle');
    expect(inventory.equipped).toEqual(['rifle', 'sword']);
    inventory.equip(1, 'rifle');
    expect(inventory.equipped).toEqual(['sword', 'rifle']);
  });

  it('takes a lent weapon back, and never saves it', () => {
    inventory.lend('gauntlet');
    inventory.equip(0, 'gauntlet');
    expect(inventory.isLent('gauntlet')).toBe(true);
    expect(comeBack().owns('gauntlet')).toBe(false);
    expect(comeBack().equipped).toEqual(['sword', 'rifle']);
    inventory.takeBack();
    expect(inventory.weapons).toEqual(['sword', 'rifle']);
    expect(inventory.equipped).toEqual(['sword', 'rifle']);
  });

  it('does not take back what was bought', () => {
    inventory.add('gauntlet');
    inventory.equip(0, 'gauntlet');
    inventory.takeBack();
    expect(inventory.equipped).toEqual(['gauntlet', 'rifle']);
  });

  it('does not let you change what you carry while it is locked, but takes loans back', () => {
    inventory.lend('hammer');
    inventory.equip(0, 'hammer');
    inventory.locked = true;
    inventory.equip(0, 'sword');
    expect(inventory.equipped).toEqual(['hammer', 'rifle']);
    inventory.takeBack();
    expect(inventory.equipped).toEqual(['sword', 'rifle']);
    inventory.equip(0, 'rifle');
    expect(inventory.equipped).toEqual(['sword', 'rifle']);
    inventory.locked = false;
    inventory.equip(0, 'rifle');
    expect(inventory.equipped).toEqual(['rifle', 'sword']);
  });

  it('tells its listeners when it is locked and unlocked', () => {
    const seen: boolean[] = [];
    inventory.watch(({ locked }) => seen.push(locked));
    inventory.locked = true;
    inventory.locked = true;
    inventory.locked = false;
    expect(seen).toEqual([false, true, false]);
  });

  it('tells its listeners about every change', () => {
    const listener = vi.fn();
    inventory.watch(listener);
    inventory.add('gauntlet');
    inventory.equip(0, 'gauntlet');
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it.each(['nonsense', 'null', '{"bought":["laser cow"],"carried":["rifle","rifle"]}', '{"carried":["gauntlet","rifle"]}'])(
    'starts afresh if %s was saved',
    (text) => {
      saved.set('inventory', text);
      expect(comeBack().weapons).toEqual(['sword', 'rifle']);
      expect(comeBack().equipped).toEqual(['sword', 'rifle']);
    },
  );

  it('still works when the browser does not save anything', () => {
    const blocked = new Inventory({
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked');
      },
    });
    blocked.add('gauntlet');
    expect(blocked.owns('gauntlet')).toBe(true);
  });
});
