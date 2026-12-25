import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, Settings } from '../src/core/Settings';
import type { MaterialsData } from '../src/world/MaterialLibrary';
import type { RoomData } from '../src/world/roomData';

function memoryStore(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

describe('settings', () => {
  it('remembers changes', () => {
    const store = memoryStore();
    new Settings(store).set('view', 'third');
    expect(new Settings(store).values.view).toBe('third');
  });

  it('ignores damaged and outdated saved values', () => {
    const wrongType = memoryStore({ settings: '{"shadows":"yes","oldSetting":1}' });
    expect(new Settings(wrongType).values).toEqual(DEFAULT_SETTINGS);
    expect(new Settings(memoryStore({ settings: '{oops' })).values).toEqual(DEFAULT_SETTINGS);
  });

  it('tells watchers about changes', () => {
    const settings = new Settings(memoryStore());
    const seen: number[] = [];
    settings.watch((values) => seen.push(values.resolution));
    settings.set('resolution', 144);
    expect(seen).toEqual([DEFAULT_SETTINGS.resolution, 144]);
    // Several at once are one change.
    settings.change({ resolution: 240, gender: 'female' });
    expect(seen).toEqual([DEFAULT_SETTINGS.resolution, 144, 240]);
    expect(settings.values.gender).toBe('female');
  });
});

describe('playground file', () => {
  it('only uses materials that exist', () => {
    const read = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
    const room = read<RoomData>('rooms/playground.json');
    const known = Object.keys(read<MaterialsData>('data/materials.json'));
    for (const part of [...room.boxes, ...room.cylinders, ...room.cogs]) {
      expect(known).toContain(part.material);
    }
  });
});
