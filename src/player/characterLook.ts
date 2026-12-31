import { Mesh, type MeshLambertMaterial, type Object3D } from 'three';
import type { Gender, SettingsData } from '../core/Settings';
import type { PersonHat } from '../people/peopleData';
import { findPart } from '../render/ModelLibrary';

export const PLAYER_MODEL = 'player';

/** From the middle of the body to the shoulders, in metres. */
const SHOULDERS: Record<Gender, number> = { male: 0.3375, female: 0.295 };

/** The goggles fit over hair. Without any, they are this much smaller, or the strap would float. */
const GOGGLES_ON_BALD = 0.84;

/** Every other hat covers the top of the head. */
const LEAVES_HAIR_FREE: readonly PersonHat[] = ['none', 'goggles', 'smalltophat'];

export interface CharacterLook extends Pick<SettingsData, 'gender' | 'skinColor' | 'hairColor' | 'hairStyle' | 'beard' | 'hatColor'> {
  /** The people that you can talk to have more hats than you. */
  hat: PersonHat;
}

/** Dresses the player model: shows the chosen parts, and colours skin, hair and hat. */
export function applyLook(model: Object3D, look: Readonly<CharacterLook>): void {
  const covered = !LEAVES_HAIR_FREE.includes(look.hat);
  model.traverse((part) => {
    // Boxes are made of cloth or metal. Only groups are chosen or coloured.
    if (part instanceof Mesh) return;
    const [kind, choice] = part.name.split('_');
    if (kind === 'male' || kind === 'female') part.visible = kind === look.gender;
    if (kind === 'style') part.visible = choice === look.hairStyle;
    if (kind === 'beard') part.visible = choice === look.beard;
    if (kind === 'hat') part.visible = choice === look.hat;
    if (kind === 'hat' && choice === 'goggles') part.scale.setScalar(look.hairStyle === 'bald' ? GOGGLES_ON_BALD : 1);
    if (kind === 'crown') part.visible = !covered;
    if (kind === 'tucked') part.visible = covered;
    if (kind === 'skin') paint(part, look.skinColor);
    if (kind === 'hair') paint(part, look.hairColor);
    if (kind === 'dyed') paint(part, look.hatColor);
  });
  for (const [side, name] of [[-1, 'left'], [1, 'right']] as const) {
    findPart(model, `${name}_arm`, PLAYER_MODEL).position.x = side * SHOULDERS[look.gender];
  }
}

/** Colours a group with everything in it. */
export function paint(group: Object3D, color: string): void {
  group.traverse((part) => {
    if (part instanceof Mesh) (part.material as MeshLambertMaterial).color.set(color);
  });
}
