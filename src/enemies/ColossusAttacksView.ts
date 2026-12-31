import type { Object3D } from 'three';
import { STEP_SECONDS } from '../core/GameLoop';
import type { ModelLibrary } from '../render/ModelLibrary';
import type { Sparks } from '../render/Sparks';
import type { Colossus } from './Colossus';
import { FloorMark } from './FloorMark';
import { coalAt, type Coal } from './LavaField';
import { ShockWavesView } from './ShockWavesView';

const WAVE_COLOR = '#ffab4a';
const MARK_COLOR = '#ff5a1e';
const LANDING_COLORS = ['#ffe08a', '#ff7a2a', '#ff5a1e'];

/** One coal that flies, and the circle on the floor where it will land. */
interface CoalView {
  model: Object3D;
  mark: FloorMark;
}

/** Draws what the colossus sends out: waves along the floor, and burning coals. */
export class ColossusAttacksView {
  readonly parts: Object3D[];
  private readonly waves: ShockWavesView;
  private readonly coals: CoalView[];
  private flying: Coal[] = [];

  constructor(
    private readonly boss: Colossus,
    library: ModelLibrary,
    private readonly fire: Sparks,
  ) {
    const { coalModel, coals, wave } = boss.tuning;
    this.waves = new ShockWavesView(wave, WAVE_COLOR);
    this.coals = Array.from({ length: coals.count }, (_, i) => ({ model: library.create(coalModel), mark: new FloorMark(coals.radius, MARK_COLOR, i) }));
    this.parts = [this.waves.mesh, ...this.coals.flatMap(({ model, mark }) => [model, mark.group])];
  }

  update(blend: number, time: number): void {
    this.waves.update(this.boss.waves, blend);
    this.drawCoals(blend, time);
  }

  private drawCoals(blend: number, time: number): void {
    const { boss, coals, fire } = this;
    for (const coal of this.flying) {
      if (boss.coals.includes(coal)) continue;
      // It landed, unless the boss was destroyed or the level started again.
      if (coal.age >= coal.flightTime) LANDING_COLORS.forEach((color) => fire.burst(coal.to, color, 6, 6));
    }
    this.flying = [...boss.coals];
    coals.forEach(({ model, mark }, i) => {
      const coal = boss.coals[i];
      model.visible = coal !== undefined;
      mark.show(coal?.to ?? null, coal && coal.age / coal.flightTime);
      if (!coal) return;
      model.position.copy(coalAt(coal, (blend - 1) * STEP_SECONDS));
      model.rotation.set(time * 5 + i, time * 3, 0);
    });
  }
}
