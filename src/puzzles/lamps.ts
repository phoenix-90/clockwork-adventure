import { Mesh, type MeshBasicMaterial, type Object3D } from 'three';
import type { Switch } from './Switch';

export const LAMP_ON = '#4dff9a';
const BLINKS_PER_SECOND = 4;

/** Whether a lamp that shows a switch is lit. It blinks when the switch is about to turn off. */
export function isLit({ on, runningOut }: Switch, time: number): boolean {
  return on && (!runningOut || (time * BLINKS_PER_SECOND) % 1 < 0.5);
}

/** Colours all parts of an object. Its materials must not be shared with anything else. */
export function tint(object: Object3D, color: string): void {
  object.traverse((part) => {
    if (part instanceof Mesh) (part.material as MeshBasicMaterial).color.set(color);
  });
}
