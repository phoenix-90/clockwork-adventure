import { Mesh, type MeshLambertMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, Settings, type HairStyle, type Hat } from '../src/core/Settings';
import { applyLook } from '../src/player/characterLook';
import { CHARACTER_CONTROLS } from '../src/ui/settingControls';
import { readModel } from './playerParts';

const readPlayer = () => readModel();

/** Names of all groups that start with a word and can be seen. */
function shown(model: Object3D, kind: string): string[] {
  const names: string[] = [];
  model.traverse((part) => {
    if (!(part instanceof Mesh) && part.visible && part.name.split('_')[0] === kind) names.push(part.name);
  });
  return names;
}

const optionsOf = (key: string) =>
  CHARACTER_CONTROLS.flatMap((control) =>
    control.kind === 'choice' && control.key === key ? control.options.map(([value]) => value as string) : [],
  );

describe('the look of the player', () => {
  it('has a part in the model for every hair style and beard in the settings', () => {
    const model = readPlayer();
    for (const hairStyle of optionsOf('hairStyle')) {
      applyLook(model, { ...DEFAULT_SETTINGS, hairStyle: hairStyle as 'long' });
      expect(shown(model, 'style')).toEqual(hairStyle === 'bald' ? [] : [`style_${hairStyle}`]);
    }
    for (const beard of optionsOf('beard')) {
      applyLook(model, { ...DEFAULT_SETTINGS, beard: beard as 'full' });
      expect(shown(model, 'beard')).toEqual(beard === 'none' ? [] : [`beard_${beard}`]);
    }
  });

  it('has a part in the model for every hat in the settings, and starts without one', () => {
    const model = readPlayer();
    expect(DEFAULT_SETTINGS.hat).toBe('none');
    expect(optionsOf('hat')).toHaveLength(17);
    for (const hat of optionsOf('hat')) {
      applyLook(model, { ...DEFAULT_SETTINGS, hat: hat as Hat });
      expect(shown(model, 'hat')).toEqual(hat === 'none' ? [] : [`hat_${hat}`]);
    }
  });

  it('hides hair that would stick through a hat, for every hair style', () => {
    const model = readPlayer();
    const inStyle = (kind: string, style: string) => shown(model, kind).includes(`${kind}_${style}`);
    for (const hairStyle of optionsOf('hairStyle') as HairStyle[]) {
      for (const hat of optionsOf('hat') as Hat[]) {
        applyLook(model, { ...DEFAULT_SETTINGS, hairStyle, hat });
        expect(shown(model, 'style')).toEqual(hairStyle === 'bald' ? [] : [`style_${hairStyle}`]);
        const covered = !['none', 'goggles', 'smalltophat'].includes(hat);
        expect(inStyle('crown', hairStyle)).toBe(hairStyle !== 'bald' && !covered);
        // Swept hair has nothing that takes its place.
        expect(inStyle('tucked', hairStyle)).toBe(['long', 'ponytail', 'curly'].includes(hairStyle) && covered);
      }
    }
  });

  it('makes the goggles smaller on a bald head only', () => {
    const model = readPlayer();
    const size = (hairStyle: HairStyle) => {
      applyLook(model, { ...DEFAULT_SETTINGS, hairStyle, hat: 'goggles' });
      return model.getObjectByName('hat_goggles')!.scale.x;
    };
    expect(size('bald')).toBeLessThan(1);
    expect(size('curly')).toBe(1);
  });

  it('colours the cloth of every hat, and leaves the hair and the brass alone', () => {
    const model = readPlayer();
    applyLook(model, { ...DEFAULT_SETTINGS, hairColor: '#a5472a', hatColor: '#2f4a38' });
    for (const hat of optionsOf('hat').filter((id) => id !== 'none')) {
      const colors = (group: string) => {
        const found = new Set<string>();
        for (const part of model.getObjectByName(group)!.children) {
          if (part instanceof Mesh) found.add((part.material as MeshLambertMaterial).color.getHexString());
        }
        return [...found];
      };
      expect(colors(`dyed_${hat}`)).toEqual(['2f4a38']);
      expect(colors(`hat_${hat}`).filter((color) => color !== 'ffffff')).toEqual([]);
    }
    expect(((model.getObjectByName('matte_moustache') as Mesh).material as MeshLambertMaterial).color.getHexString()).toBe('a5472a');
  });

  it('keeps the hat when the gender changes, and remembers it', () => {
    const gender = CHARACTER_CONTROLS.find(({ key }) => key === 'gender')!;
    const along = 'also' in gender ? Object.values(gender.also ?? {}) : [];
    expect(along).toHaveLength(2);
    for (const others of along) expect(others).not.toHaveProperty('hat');

    const saved = new Map<string, string>();
    const store = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) };
    new Settings(store).change({ hat: 'bowler', hatColor: '#6e2a26' });
    expect(new Settings(store).values).toMatchObject({ hat: 'bowler', hatColor: '#6e2a26' });
  });

  it('shows the parts of one gender', () => {
    const model = readPlayer();
    applyLook(model, { ...DEFAULT_SETTINGS, gender: 'female' });
    expect(shown(model, 'male')).toEqual([]);
    expect(shown(model, 'female')).toContain('female');
    applyLook(model, { ...DEFAULT_SETTINGS, gender: 'male' });
    expect(shown(model, 'female')).toEqual([]);
    expect(shown(model, 'male')).toContain('male');
  });

  it('colours skin and hair, and nothing else', () => {
    const model = readPlayer();
    applyLook(model, { ...DEFAULT_SETTINGS, skinColor: '#5b3826', hairColor: '#a5472a' });
    const colorOf = (name: string) =>
      ((model.getObjectByName(name) as Mesh).material as MeshLambertMaterial).color.getHexString();
    expect(colorOf('matte_head')).toBe('5b3826');
    expect(colorOf('matte_palm')).toBe('5b3826');
    expect(colorOf('matte_moustache')).toBe('a5472a');
    expect(colorOf('matte_chest')).toBe('ffffff');
  });
});
