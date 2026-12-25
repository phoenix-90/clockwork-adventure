import { Mesh, type MeshLambertMaterial, type Object3D } from 'three';
import type { Gender, SettingsData } from '../core/Settings';
import { findPart } from '../render/ModelLibrary';

export const PLAYER_MODEL = 'player';

/** From the middle of the body to the shoulders, in metres. */
const SHOULDERS: Record<Gender, number> = { male: 0.3375, female: 0.295 };
const LEG_WIDTH: Record<Gender, number> = { male: 1, female: 0.92 };

export type CharacterLook = Pick<
  SettingsData,
  'gender' | 'skinColor' | 'hairColor' | 'hairStyle' | 'beard'
>;

/** Dresses the player model: shows the chosen parts, and colours skin and hair. */
export function applyLook(model: Object3D, look: Readonly<CharacterLook>): void {
  model.traverse((part) => {
    // Boxes are made of cloth or metal. Only groups are chosen or coloured.
    if (part instanceof Mesh) return;
    const [kind, choice] = part.name.split('_');
    if (kind === 'male' || kind === 'female') part.visible = kind === look.gender;
    if (kind === 'style') part.visible = choice === look.hairStyle;
    if (kind === 'beard') part.visible = choice === look.beard;
    if (kind === 'skin') paint(part, look.skinColor);
    if (kind === 'hair') paint(part, look.hairColor);
  });
  for (const [side, name] of [[-1, 'left'], [1, 'right']] as const) {
    findPart(model, `${name}_arm`, PLAYER_MODEL).position.x = side * SHOULDERS[look.gender];
    findPart(model, `${name}_leg`, PLAYER_MODEL).scale.x = LEG_WIDTH[look.gender];
  }
}

function paint(group: Object3D, color: string): void {
  group.traverse((part) => {
    if (part instanceof Mesh) (part.material as MeshLambertMaterial).color.set(color);
  });
}
