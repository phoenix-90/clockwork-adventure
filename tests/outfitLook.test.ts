import { Mesh, Vector3, type MeshLambertMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Character, type FacePiece, type Neck, type Outfit, type SettingsData } from '../src/core/Settings';
import { BodyMotion } from '../src/player/BodyMotion';
import { armorFit, dressPlayer, headOf, isRobot } from '../src/player/outfitLook';
import { PlayerRig, SIDES } from '../src/player/PlayerRig';
import type { ModelLibrary } from '../src/render/ModelLibrary';
import { CHARACTER_CONTROLS } from '../src/ui/settingControls';
import { isSeen, readModel } from './playerParts';

const choice = (key: string) => {
  const control = CHARACTER_CONTROLS.find((each) => each.key === key);
  if (control?.kind !== 'choice') throw new Error(`There is no choice "${key}"`);
  return control;
};
const optionsOf = <T>(key: string) => choice(key).options.map(([value]) => value as T);
const CHARACTERS = optionsOf<Character>('character');
const OUTFITS = optionsOf<Outfit>('outfit');

/** What the settings are after you choose a character. */
const as = (character: Character, more: Partial<SettingsData> = {}): SettingsData => ({ ...DEFAULT_SETTINGS, ...choice('character').also?.[character], character, ...more });

function dressed(look: SettingsData): Object3D {
  const model = readModel();
  dressPlayer(model, look);
  return model;
}

/** Everything that you can see and that is in a group whose name passes. */
function seenIn(model: Object3D, passes: (kind: string, choices: string[]) => boolean): Mesh[] {
  const found: Mesh[] = [];
  model.traverse((group) => {
    const [kind, ...choices] = group.name.split('_');
    if (group instanceof Mesh || !passes(kind, choices)) return;
    group.traverse((part) => {
      if (part instanceof Mesh && isSeen(part)) found.push(part);
    });
  });
  return found;
}
const colorOf = (part: Mesh) => `#${(part.material as MeshLambertMaterial).color.getHexString()}`;

describe('characters and clothes', () => {
  it('starts as the adventurer in the vest', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ character: 'adventurer', outfit: 'vest', neck: 'none' });
    expect(as('adventurer')).toEqual({ ...DEFAULT_SETTINGS });
  });

  it('has a head and two hands for every character, and shows no one else', () => {
    for (const character of CHARACTERS) {
      const model = dressed(as(character));
      for (const part of ['head', 'left_hand', 'right_hand']) {
        expect(seenIn(model.getObjectByName(part)!, (kind, who) => kind === 'who' && who.includes(character)).length).toBeGreaterThan(0);
      }
      expect(seenIn(model, (kind, who) => kind === 'who' && !who.includes(character))).toEqual([]);
    }
  });

  it('covers the body, the arms and the legs in every outfit, and mixes it with every character', () => {
    for (const character of CHARACTERS) {
      for (const outfit of OUTFITS) {
        const model = dressed(as(character, { outfit }));
        for (const part of ['body', 'left_arm', 'right_arm', 'left_forearm', 'right_forearm', 'left_shin', 'right_shin']) {
          expect(seenIn(model.getObjectByName(part)!, (kind, outfits) => kind === 'outfit' && outfits.includes(outfit)).length, `${outfit}: ${part}`).toBeGreaterThan(0);
        }
        expect(seenIn(model, (kind, outfits) => kind === 'outfit' && !outfits.includes(outfit))).toEqual([]);
      }
    }
  });

  it('shows the neck piece that you chose', () => {
    for (const neck of optionsOf<Neck>('neck')) {
      const model = dressed(as('adventurer', { neck }));
      expect(seenIn(model, (kind, [piece]) => kind === 'neck' && piece !== neck)).toEqual([]);
      expect(seenIn(model, (kind) => kind === 'neck').length > 0).toBe(neck !== 'none');
    }
  });

  it('shows the face piece that you chose, but not on a mask or a robot', () => {
    for (const face of optionsOf<FacePiece>('face')) {
      for (const character of CHARACTERS) {
        const seen = seenIn(dressed(as(character, { face })), (kind) => kind === 'face');
        expect(seen.length > 0, `${character}: ${face}`).toBe(face !== 'none' && ['adventurer', 'pirate'].includes(character));
      }
      expect(seenIn(dressed(as('pirate', { face })), (kind, [piece]) => kind === 'face' && piece !== face)).toEqual([]);
    }
  });

  it('hangs a watch and a medal over the clothes, however thick they are', () => {
    for (const outfit of OUTFITS) {
      const model = dressed(as('adventurer', { outfit, neck: 'medal' }));
      const [wide, deep] = armorFit(outfit).body;
      expect(model.getObjectByName('over_medal')!.scale.toArray()).toEqual([wide, 1, deep]);
    }
  });

  it('hides what stands up on a head under a hat', () => {
    const top = (character: Character, hat: SettingsData['hat']) => seenIn(dressed(as(character, { hat })), (kind, [who]) => kind === 'crown' && who === character).length > 0;
    for (const character of ['knight', 'doll', 'owl', 'lantern'] as const) {
      expect(top(character, 'none'), character).toBe(true);
      expect(top(character, 'bowler'), character).toBe(false);
    }
  });

  it('gives the jester two halves in two colors', () => {
    const body = dressed(as('jester', { outfitColor: '#112233', trousersColor: '#445566' })).getObjectByName('body')!;
    for (const [kind, color] of [['cloth', '#112233'], ['trousers', '#445566']]) {
      expect(new Set(seenIn(body, (each) => each === kind).map(colorOf))).toEqual(new Set([color]));
    }
  });

  it('only shows clothes that fit the body', () => {
    for (const [gender, other] of [['male', 'female'], ['female', 'male']] as const) {
      for (const outfit of OUTFITS) expect(seenIn(dressed(as('adventurer', { gender, outfit, neck: 'tie' })), (kind) => kind === other)).toEqual([]);
    }
  });

  it('gives each thing its own color', () => {
    const colors = { outfitColor: '#112233', trousersColor: '#445566', neckColor: '#778899', metalColor: '#aabbcc', eyeColor: '#ddeeff' };
    const kinds = { cloth: '#112233', trousers: '#445566', tint: '#778899', metal: '#aabbcc', eyes: '#ddeeff' };
    for (const outfit of OUTFITS) {
      const model = dressed(as('detective', { ...colors, outfit, neck: 'scarf' }));
      for (const [kind, color] of Object.entries(kinds)) {
        const parts = seenIn(model, (each) => each === kind);
        expect(parts.length, kind).toBeGreaterThan(0);
        expect(new Set(parts.map(colorOf))).toEqual(new Set([color]));
      }
    }
  });

  it('gives robots no hair and no beard, and hides the beard of the stranger under the mask', () => {
    const look = { hairStyle: 'long', beard: 'full' } as const;
    const robots = CHARACTERS.filter(isRobot);
    expect(robots).toEqual(['detective', 'butler', 'knight', 'stoker', 'doll', 'owl', 'lantern', 'jester']);
    for (const character of robots) expect(headOf(as(character, look))).toMatchObject({ hairStyle: 'bald', beard: 'none' });
    for (const character of ['stranger', 'doctor', 'pirate'] as const) expect(headOf(as(character, look))).toMatchObject({ hairStyle: 'long', beard: 'none' });
    expect(headOf(as('adventurer', look))).toMatchObject({ hairStyle: 'long', beard: 'full' });
  });

  it('has the hood up only while there is nothing else on the head', () => {
    const [up, down] = [dressed(as('stranger')), dressed(as('stranger', { hat: 'bowler' }))];
    const hoods = (model: Object3D) => [seenIn(model, (kind, [hat]) => kind === 'hat' && hat === 'hood').length > 0, seenIn(model, (kind) => kind === 'hood').length > 0];
    expect(hoods(up)).toEqual([true, false]);
    expect(hoods(down)).toEqual([false, true]);
    // It is a part of the coat, so it has its color.
    expect(headOf(as('stranger', { outfitColor: '#123456', hatColor: '#654321' })).hatColor).toBe('#123456');
    expect(hoods(dressed(as('adventurer')))).toEqual([false, false]);
  });

  it('only offers what makes a difference', () => {
    const offered = (look: SettingsData) => CHARACTER_CONTROLS.filter((control) => !('when' in control) || !control.when || control.when(look)).map(({ key }) => key);
    expect(offered(as('detective'))).toEqual(expect.arrayContaining(['metalColor', 'eyeColor', 'hatColor', 'neckColor']));
    for (const key of ['skinColor', 'hairStyle', 'hairColor', 'beard']) expect(offered(as('butler'))).not.toContain(key);
    for (const key of ['metalColor', 'eyeColor', 'hatColor', 'neckColor']) expect(offered(as('adventurer'))).not.toContain(key);
    expect(offered(as('stranger'))).toEqual(expect.arrayContaining(['skinColor', 'eyeColor']));
    expect(offered(as('stranger'))).not.toContain('beard');
    expect(offered(as('stranger'))).not.toContain('face');
    expect(offered(as('adventurer'))).toContain('face');
    // Only the jaw of the pirate is metal, and the curls of the doll are hair.
    expect(offered(as('pirate'))).toEqual(expect.arrayContaining(['metalColor', 'skinColor', 'face']));
    expect(offered(as('pirate'))).not.toContain('eyeColor');
    expect(offered(as('doll'))).toContain('hairColor');
    expect(offered(as('doll'))).not.toContain('hairStyle');
  });

  it('keeps the body and the hair when you choose a character', () => {
    for (const clothes of Object.values(choice('character').also!)) {
      for (const key of ['gender', 'skinColor', 'hairStyle', 'hairColor', 'beard']) expect(clothes).not.toHaveProperty(key);
    }
  });
});

describe('a long coat', () => {
  const setUp = () => {
    const rig = new PlayerRig({ create: () => readModel() } as unknown as ModelLibrary);
    return { rig, motion: new BodyMotion(rig), pieces: SIDES.flatMap((side) => ['front', 'back'].map((place) => rig.hips.getObjectByName(`${side}_coat_${place}`)!)) };
  };
  const STANDING = { right: 0, forward: 0, climbing: 0, grounded: true, crouch: 0, sliding: false, busy: true, seconds: 1 / 60 };

  it('hangs nearly straight down while you stand', () => {
    const { rig, motion, pieces } = setUp();
    for (let i = 0; i < 120; i++) {
      motion.update(STANDING, 0);
      rig.swingCoat(1 / 60, 0);
    }
    for (const { rotation } of pieces) expect(Math.abs(rotation.x)).toBeLessThan(0.12);
  });

  it('sinks onto the legs when you lie down, and no further', () => {
    const { rig, motion, pieces } = setUp();
    for (let i = 0; i < 120; i++) {
      motion.update({ ...STANDING, crouch: 1, forward: 1 }, 0);
      rig.swingCoat(1 / 60, 0, 1);
    }
    const [front, back] = pieces;
    expect(front.rotation.x).toBeLessThan(-0.05);
    expect(back.rotation.x).toBeGreaterThan(0.05);
    for (const { rotation } of pieces) expect(Math.abs(rotation.x)).toBeLessThan(0.35);
  });

  it.each([
    ['walking', { forward: 3 }], ['running', { forward: 9 }], ['backwards', { forward: -4 }], ['jumping', { grounded: false, climbing: 4 }],
    ['falling', { grounded: false, climbing: -8 }], ['sliding', { sliding: true, forward: 8 }],
  ])('keeps the legs inside while %s', (_, move) => {
    const { rig, motion } = setUp();
    for (let i = 0; i < 240; i++) {
      motion.update({ ...STANDING, ...move }, 0);
      rig.swingCoat(1 / 60, Math.abs('forward' in move ? move.forward! : 0));
      rig.group.updateMatrixWorld(true);
      for (const side of SIDES) {
        const seenFrom = (place: 'front' | 'back', joint: Object3D) => rig.hips.getObjectByName(`${side}_coat_${place}`)!.worldToLocal(joint.getWorldPosition(new Vector3()));
        const { lower, end } = rig.legs[side];
        // The cloth is about 0.24 m behind the hip and 0.21 m in front of it, and a leg is 0.1 m thick.
        for (const joint of [lower, end]) expect(seenFrom('back', joint).z).toBeLessThan(0.16);
        expect(seenFrom('front', lower).z).toBeGreaterThan(-0.13);
      }
    }
  });
});
