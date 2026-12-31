import type { Object3D, Scene } from 'three';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import type { DoorKey } from './DoorKey';
import { DoorView } from './DoorView';
import { tint } from './lamps';
import type { Puzzles } from './Puzzles';
import { SwitchView } from './SwitchView';

/** The models that `PuzzlesView` needs. */
export const PUZZLE_MODELS = ['floor-plate', 'wall-button', 'brake-lever', 'door-key'];

/** Radians per second. */
const KEY_TURN_SPEED = 1.4;
const KEY_BOB_HEIGHT = 0.08;

/** Draws the switches, keys and doors of a room. */
export class PuzzlesView {
  private readonly switches: SwitchView[];
  private readonly doors: DoorView[];
  private readonly keys: { key: DoorKey; model: Object3D }[];
  private time = 0;

  constructor(puzzles: Puzzles, models: ModelLibrary, materials: MaterialLibrary, scene: Scene) {
    this.switches = puzzles.switches.map((each) => new SwitchView(each, models));
    this.doors = puzzles.doors.map((door) => new DoorView(door, materials));
    this.keys = puzzles.keys.map((key) => ({ key, model: createKey(key, models) }));
    for (const { model } of [...this.switches, ...this.keys]) scene.add(model);
    for (const { group } of this.doors) scene.add(group);
  }

  /** `seconds` since the last picture. 0 while nothing moves. */
  update(blend: number, seconds: number): void {
    this.time += seconds;
    for (const view of this.switches) view.update(this.time, seconds);
    for (const view of this.doors) view.update(blend, this.time);
    for (const { key, model } of this.keys) {
      model.visible = !key.taken;
      model.rotation.y = this.time * KEY_TURN_SPEED;
      model.position.y = key.data.at[1] + KEY_BOB_HEIGHT * Math.sin(this.time * 2);
    }
  }
}

function createKey({ data }: DoorKey, models: ModelLibrary): Object3D {
  const model = models.create('door-key');
  model.position.set(...data.at);
  tint(findPart(model, 'colored', 'door-key'), data.color);
  return model;
}
