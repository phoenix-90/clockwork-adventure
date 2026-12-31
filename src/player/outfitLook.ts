import { Mesh, type Object3D } from 'three';
import type { Character, Outfit, SettingsData } from '../core/Settings';
import { applyLook, paint, type CharacterLook } from './characterLook';

/** Everything that you can choose about your own character. */
export type PlayerLook = Pick<
  SettingsData,
  | 'character' | 'metalColor' | 'eyeColor' | 'outfit' | 'outfitColor' | 'trousersColor' | 'neck' | 'neckColor'
  | 'gender' | 'skinColor' | 'hairStyle' | 'hairColor' | 'beard' | 'hat' | 'hatColor' | 'face'
>;

const ROBOTS: readonly Character[] = ['detective', 'butler', 'knight', 'stoker', 'doll', 'owl', 'lantern', 'jester'];
/** Their heads are as wide as one with hair, so goggles stay as large. */
const WIDE_HEADS: readonly Character[] = ['knight', 'stoker', 'doll', 'owl', 'lantern'];
/** Their faces are free, for glasses and masks. */
const BARE_FACES: readonly Character[] = ['adventurer', 'pirate'];
/** Thick clothes are wider than the vest, so what you wear over them is too: sideways, and to the front and the back. */
const THICK: Partial<Record<Outfit, ArmorFit>> = {
  trench: { body: [1.13, 1.24], arms: 1.14 },
  tailcoat: { body: [1.1, 1.2], arms: 1 },
  jacket: { body: [1.13, 1.24], arms: 1.14 },
  hooded: { body: [1.13, 1.24], arms: 1.14 },
  plate: { body: [1.2, 1.36], arms: 1.2 },
  overalls: { body: [1.07, 1.14], arms: 1 },
  gown: { body: [1.07, 1.14], arms: 1.08 },
  robe: { body: [1.2, 1.32], arms: 1.2 },
  captain: { body: [1.14, 1.27], arms: 1.16 },
  explorer: { body: [1.05, 1.12], arms: 1 },
  tweed: { body: [1.13, 1.24], arms: 1.08 },
  raincoat: { body: [1.2, 1.34], arms: 1.2 },
  jester: { body: [1.07, 1.14], arms: 1.08 },
};
const SLIM: ArmorFit = { body: [1, 1], arms: 1 };

/** How many times wider armor has to be than on the vest. */
export interface ArmorFit {
  body: readonly [wide: number, deep: number];
  arms: number;
}

export const isRobot = (character: Character): boolean => ROBOTS.includes(character);

export const hasBareFace = (character: Character): boolean => BARE_FACES.includes(character);

export const armorFit = (outfit: Outfit): ArmorFit => THICK[outfit] ?? SLIM;

/** What is on the head, as the people in the open field have it. The hood is up when nothing else is. */
export function headOf(look: Readonly<PlayerLook>): CharacterLook {
  const hooded = look.outfit === 'hooded' && look.hat === 'none';
  return {
    gender: look.gender,
    skinColor: look.skinColor,
    hairColor: look.hairColor,
    hairStyle: isRobot(look.character) ? 'bald' : look.hairStyle,
    // Everybody else has a chin of metal, or a mask over it.
    beard: look.character === 'adventurer' ? look.beard : 'none',
    hat: hooded ? 'hood' : look.hat,
    hatColor: hooded ? look.outfitColor : look.hatColor,
  };
}

/** Dresses the player model: shows the character and the clothes that you chose, and colours them. */
export function dressPlayer(model: Object3D, look: Readonly<PlayerLook>): void {
  const head = headOf(look);
  const [wide, deep] = armorFit(look.outfit).body;
  applyLook(model, head);
  const colors: Record<string, string> = {
    cloth: look.outfitColor,
    trousers: look.trousersColor,
    tint: look.neckColor,
    metal: look.metalColor,
    eyes: look.eyeColor,
  };
  model.traverse((part) => {
    if (part instanceof Mesh) return;
    const [kind, ...choices] = part.name.split('_');
    if (kind === 'who') part.visible = choices.includes(look.character);
    if (kind === 'outfit') part.visible = choices.includes(look.outfit);
    if (kind === 'neck') part.visible = choices.includes(look.neck);
    if (kind === 'face') part.visible = hasBareFace(look.character) && choices.includes(look.face);
    // What hangs on the chest lies on the clothes.
    if (kind === 'over') part.scale.set(wide, 1, deep);
    if (kind === 'hat' && WIDE_HEADS.includes(look.character)) part.scale.setScalar(1);
    if (kind === 'hood') part.visible = head.hat !== 'hood';
    if (kind in colors) paint(part, colors[kind]);
  });
}
