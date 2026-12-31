import { describe, expect, it } from 'vitest';
import { KeyBinds, type Bindings } from '../src/core/KeyBinds';
import { keyName } from '../src/ui/keyName';
import { fillKeyNames } from '../src/world/signs';
import { readAsset, readRoom } from './rooms';

const DEFAULTS = readAsset<Bindings>('data/controls.json');

function memoryStore(saved?: string) {
  let item = saved ?? null;
  return { getItem: () => item, setItem: (_: string, value: string) => void (item = value) };
}

describe('key binds', () => {
  it('start with the keys of controls.json, where every key does one thing', () => {
    expect(new KeyBinds(DEFAULTS, memoryStore()).values).toEqual(DEFAULTS);
    const keys = Object.values(DEFAULTS).flat();
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('replace, add and remove keys, and remember them', () => {
    const store = memoryStore();
    const binds = new KeyBinds(DEFAULTS, store);
    binds.bind('forward', 'KeyK', 'KeyW');
    expect(binds.values.forward).toEqual(['KeyK', 'ArrowUp']);
    binds.bind('jump', 'KeyJ');
    expect(binds.values.jump).toEqual(['Space', 'KeyJ']);
    binds.unbind('jump', 'Space');
    expect(new KeyBinds(DEFAULTS, store).values).toEqual({ ...DEFAULTS, forward: ['KeyK', 'ArrowUp'], jump: ['KeyJ'] });
  });

  it('take a key away from the action that had it', () => {
    const store = memoryStore();
    const binds = new KeyBinds(DEFAULTS, store);
    expect(binds.bind('jump', 'KeyR', 'Space')).toEqual(['reload']);
    expect(binds.values.reload).toEqual([]);
    expect(new KeyBinds(DEFAULTS, store).values.reload).toEqual([]);
  });

  it('do not list a key twice', () => {
    const binds = new KeyBinds(DEFAULTS, memoryStore());
    expect(binds.bind('forward', 'ArrowUp', 'KeyW')).toEqual([]);
    expect(binds.values.forward).toEqual(['ArrowUp']);
  });

  it('refuse Esc, and the wheel for what you hold', () => {
    const binds = new KeyBinds(DEFAULTS, memoryStore());
    binds.bind('jump', 'Escape');
    binds.bind('sprint', 'WheelUp');
    expect(binds.values).toEqual(DEFAULTS);
    expect(binds.bind('jump', 'WheelUp')).toEqual(['switchWeapon']);
  });

  it('reset, and tell watchers', () => {
    const binds = new KeyBinds(DEFAULTS, memoryStore());
    const seen: string[] = [];
    binds.watch(({ jump }) => seen.push(jump.join()));
    binds.bind('jump', 'KeyJ', 'Space');
    binds.reset();
    expect(seen).toEqual(['Space', 'KeyJ', 'Space']);
    expect(binds.values).toEqual(DEFAULTS);
  });

  it('ignore damaged saved keys', () => {
    for (const saved of ['{oops', 'null', '{"jump":"KeyJ","fly":["KeyF"],"reload":[1]}']) {
      expect(new KeyBinds(DEFAULTS, memoryStore(saved)).values).toEqual(DEFAULTS);
    }
  });

  it('follow changes in controls.json, but never give a chosen key a second meaning', () => {
    const store = memoryStore();
    new KeyBinds(DEFAULTS, store).bind('jump', 'KeyJ', 'Space');
    const { values } = new KeyBinds({ ...DEFAULTS, reload: ['KeyJ', 'KeyK'], weapon1: ['Digit5'] }, store);
    expect(values).toMatchObject({ jump: ['KeyJ'], reload: ['KeyK'], weapon1: ['Digit5'] });
  });
});

describe('names of keys', () => {
  it('are readable', () => {
    expect(['KeyR', 'Digit1', 'ArrowUp', 'Numpad4', 'CapsLock', 'Space', 'F5', 'WheelDown', 'Comma'].map(keyName)).toEqual([
      'R', '1', 'Arrow up', 'Numpad 4', 'Caps lock', 'Space', 'F5', 'Wheel down', ',',
    ]);
  });

  it('are filled into signs', () => {
    expect(fillKeyNames('Hold {sprint} + {jump}', (action) => keyName(DEFAULTS[action as 'jump'][0]))).toBe('Hold Shift + Space');
  });

  it.each(['factory', 'airships', 'temple', 'sandbox', 'field', 'colosseum', 'title'])('on the signs of %s belong to real actions', (name) => {
    for (const { text } of readRoom(name).signs) {
      for (const [, action] of text.matchAll(/\{(.*?)\}/g)) expect(Object.keys(DEFAULTS)).toContain(action);
    }
  });
});
