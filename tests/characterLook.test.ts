import { readFileSync } from 'node:fs';
import { Group, Mesh, MeshLambertMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/core/Settings';
import { applyLook } from '../src/player/characterLook';
import { CHARACTER_CONTROLS } from '../src/ui/settingControls';

interface Node {
  name: string;
  mesh?: number;
  children?: number[];
}

/** The groups and boxes of the real model, without their shapes. */
function readPlayer(): Object3D {
  const file = readFileSync('assets/models/player.glb');
  const { nodes, scenes } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as {
    nodes: Node[];
    scenes: { nodes: number[] }[];
  };
  const build = (index: number): Object3D => {
    const { name, mesh, children = [] } = nodes[index];
    const part = mesh === undefined ? new Group() : new Mesh(undefined, new MeshLambertMaterial());
    part.name = name;
    if (children.length > 0) part.add(...children.map(build));
    return part;
  };
  return new Group().add(...scenes[0].nodes.map(build));
}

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
    expect(colorOf('matte_face')).toBe('5b3826');
    expect(colorOf('matte_hand')).toBe('5b3826');
    expect(colorOf('matte_moustache')).toBe('a5472a');
    expect(colorOf('matte_chest')).toBe('ffffff');
  });
});
