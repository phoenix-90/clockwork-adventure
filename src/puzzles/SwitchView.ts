import { MathUtils, type Object3D } from 'three';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { isLit, LAMP_ON, tint } from './lamps';
import type { Switch } from './Switch';

const LAMP_OFF = '#ff5a1f';
/** How quickly the moving part follows. Higher is faster. */
const PRESS_SPEED = 18;

/** The model of each kind of switch, and which part of it moves how far when it is on. */
const LOOKS = {
  plate: { model: 'floor-plate', part: 'top', axis: 'y', distance: -0.05 },
  button: { model: 'wall-button', part: 'knob', axis: 'z', distance: 0.1 },
} as const;

/** Draws a plate or a button. Its lamp is green while it is on. */
export class SwitchView {
  readonly model: Object3D;
  private readonly lamp: Object3D;
  private readonly movingPart: Object3D;
  private readonly restingPlace: number;

  constructor(
    private readonly source: Switch,
    library: ModelLibrary,
  ) {
    const { at, turn = 0, kind } = source.data;
    const { model, part, axis } = LOOKS[kind];
    this.model = library.create(model);
    this.model.position.set(...at);
    // Models look towards -Z, but at 0 degrees a button faces +Z.
    this.model.rotation.y = Math.PI + MathUtils.degToRad(turn);
    this.lamp = findPart(this.model, 'lamp', model);
    this.movingPart = findPart(this.model, part, model);
    this.restingPlace = this.movingPart.position[axis];
  }

  update(time: number, seconds: number): void {
    const { source, movingPart } = this;
    const { axis, distance } = LOOKS[source.data.kind];
    tint(this.lamp, isLit(source, time) ? LAMP_ON : LAMP_OFF);
    const goal = this.restingPlace + (source.on ? distance : 0);
    movingPart.position[axis] = MathUtils.damp(movingPart.position[axis], goal, PRESS_SPEED, seconds);
  }
}
